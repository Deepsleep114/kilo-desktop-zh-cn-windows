using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace KiloIntl
{
    internal static class Engine
    {
        static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        internal const string PackageFile = "c6f20614-KiloDesktop-1.0.4-full.nupkg";
        internal const string PackageHash = "2c9aaffdd9abf7a288be78ad45b84e83904b91568844e5bfcd6251f6521af069";
        internal const string SourceHash = "da40d7f5ca126d2087a04211f9ff7df76b0c85e8ba9498ba4774c5b6981e6ad3";
        internal const long SourceSize = 382410857;
        internal static string DefaultSource { get {
            string adjacent=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,PackageFile);
            return File.Exists(adjacent) ? adjacent : Path.Combine(Local, "KiloDesktop", "app-1.0.4");
        } }
        internal static string DefaultTarget { get { return Path.Combine(Local, "Programs", "Kilo-Intl-1.0.4-r2"); } }
        static string InvalidSource { get {return Strings.Get("invalid");} }
        static string BadPackage { get {return Strings.Get("corrupt");} }

        static string Hash(Stream stream)
        {
            using (SHA256 h = SHA256.Create())
                return BitConverter.ToString(h.ComputeHash(stream)).Replace("-", "").ToLowerInvariant();
        }
        static string HashFile(string file) { using (Stream src = File.OpenRead(file)) return Hash(src); }
        static void Check(bool ok, string message) { if (!ok) throw new InvalidDataException(message); }

        static string Inside(string root, string item)
        {
            Check(!String.IsNullOrEmpty(item) && !Path.IsPathRooted(item) && item.IndexOf(':') < 0, BadPackage);
            string full = Path.GetFullPath(Path.Combine(root, item));
            Check(full.StartsWith(root + "\\", StringComparison.OrdinalIgnoreCase), BadPackage);
            return full;
        }

        static ZipArchiveEntry Entry(ZipArchive zip, string name)
        {
            var f = zip.GetEntry(name);
            Check(f != null, BadPackage);
            return f;
        }
        static string ReadText(ZipArchive zip, string name)
        {
            using (var reader = new StreamReader(Entry(zip,name).Open(), Encoding.UTF8))
                return reader.ReadToEnd();
        }
        static string[] Rows(ZipArchive zip, string name)
        {
            return ReadText(zip,name).Split(new char[]{'\n','\r'}, StringSplitOptions.RemoveEmptyEntries);
        }

        // Input is the verified official archive. Only this app's packaged KZH1 stream is accepted.
        internal static void Rebuild(Stream original, Stream patch, Stream output, long expected)
        {
            using (var r = new BinaryReader(patch, Encoding.UTF8, true))
            {
                Check(r.ReadUInt32() == 0x31485a4b, BadPackage);
                var buffer = new byte[131072];
                long written = 0;
                for (;;)
                {
                    int op = r.ReadByte();
                    if (op == 0) break;
                    Check(op == 1 || op == 2, BadPackage);
                    long offset = op == 1 ? r.ReadUInt32() : 0;
                    long len = r.ReadUInt32();
                    Check(len > 0 && len <= expected - written, BadPackage);
                    Stream src = patch;
                    if (op == 1)
                    {
                        Check(offset + len <= original.Length, BadPackage);
                        if (offset != original.Position) original.Position = offset;
                        src = original;
                    }
                    while (len > 0)
                    {
                        int n = src.Read(buffer, 0, (int)Math.Min(len, buffer.Length));
                        Check(n > 0, BadPackage);
                        output.Write(buffer,0,n);
                        written += n;
                        len -= n;
                    }
                }
                Check(written == expected && patch.ReadByte() == -1, BadPackage);
            }
        }

        static void Runtime(ZipArchive zip, string dest)
        {
            foreach (string row in Rows(zip, "runtime.tsv"))
            {
                var parts = row.Split('\t');
                Check(parts.Length == 2, BadPackage);
                string output = Inside(dest, parts[1]);
                Directory.CreateDirectory(Path.GetDirectoryName(output));
                using (Stream input = Entry(zip,"runtime/" + parts[1]).Open())
                using (var file = new FileStream(output, FileMode.CreateNew, FileAccess.Write))
                    input.CopyTo(file);
                Check(HashFile(output) == parts[0], BadPackage);
            }
        }

        static void CopyResources(string src, string dest, string[] rows, Action<int,string> progress)
        {
            int count = 0;
            try {
                Parallel.ForEach(rows, new ParallelOptions{MaxDegreeOfParallelism = 6}, delegate(string row) {
                    string[] parts = row.Split('\t');
                    Check(parts.Length == 2 && parts[1].StartsWith("resources/",StringComparison.Ordinal), BadPackage);
                    string input = Inside(src,parts[1]), output = Inside(dest,parts[1]);
                    Check(File.Exists(input) && (File.GetAttributes(input) & FileAttributes.ReparsePoint) == 0, InvalidSource);
                    Directory.CreateDirectory(Path.GetDirectoryName(output));
                    File.Copy(input, output, false);
                    Check(HashFile(output) == parts[0], InvalidSource + Environment.NewLine + parts[1]);
                    int done = Interlocked.Increment(ref count);
                    if (done % 100 == 0) progress(40 + 58*done/rows.Length, Strings.Get("copy") + "  " + done + " / " + rows.Length);
                });
            } catch (AggregateException e) { throw new IOException(e.Flatten().InnerExceptions[0].Message, e); }
        }
        internal static string LocalPath(string input)
        {
            string raw = Environment.ExpandEnvironmentVariables(input.Trim().Trim('"'));
            Check(raw.Length>3 && Char.IsLetter(raw[0]) && raw[1]==':' && (raw[2]=='\\' || raw[2]=='/'), Strings.Get("path"));
            string full = Path.GetFullPath(raw).TrimEnd('\\','/');
            Check(full.Length>3 && full.IndexOf(':',2)<0,Strings.Get("path"));
            return full;
        }
        // The package is verified as a whole before reading any entry. Only allowlisted
        // resource paths from the signed-off build inventory can leave the archive.
        static void CopyPackage(ZipArchive package, string stage, string[] rows, Action<int,string> progress)
        {
            int done=0;
            foreach(string row in rows) {
                string[] parts=row.Split('\t');
                Check(parts.Length==2 && parts[1].StartsWith("resources/",StringComparison.Ordinal),BadPackage);
                string dest=Inside(stage,parts[1]);
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                using(var data=Entry(package,"lib/net45/"+parts[1]).Open())
                using(var output=new FileStream(dest,FileMode.CreateNew,FileAccess.Write))
                    data.CopyTo(output);
                Check(HashFile(dest)==parts[0],InvalidSource);
                if(++done%100==0) progress(40+58*done/rows.Length,Strings.Get("copy")+"  "+done+" / "+rows.Length);
            }
        }

        static void Apply(Stream original, ZipArchive zip, string[] header, string stage, Action<int,string> progress) {
            Check(original.Length==SourceSize && Hash(original)==SourceHash, InvalidSource);
            progress(12,Strings.Get("runtime"));
            Runtime(zip,stage);
            progress(25,Strings.Get("apply"));
            Directory.CreateDirectory(Inside(stage,"resources"));
            string archive=Inside(stage,"resources/app.asar");
            using (var patch=Entry(zip,"app.delta").Open())
            using (var output=new FileStream(archive,FileMode.CreateNew,FileAccess.Write,FileShare.None,131072))
                Rebuild(original,patch,output,Int64.Parse(header[2]));
            Check(HashFile(archive)==header[1],BadPackage);
            progress(40,Strings.Get("copy"));
        }

        internal static void Install(string source,string target,Action<int,string> progress) {
            source=LocalPath(source);
            target=LocalPath(target);
            Check(!Directory.Exists(target)&&!File.Exists(target)&&!target.StartsWith(source+"\\",StringComparison.OrdinalIgnoreCase),Strings.Get("path"));
            bool packaged=File.Exists(source);
            string input=packaged ? source : Inside(source,"resources/app.asar");
            Check(File.Exists(input) && (File.GetAttributes(input)&FileAttributes.ReparsePoint)==0,InvalidSource);
            progress(2,Strings.Get("verify"));
            using(var src=new FileStream(input,FileMode.Open,FileAccess.Read,FileShare.Read,131072)) {
                if(packaged){
                    Check(src.Length==439768561 && Hash(src)==PackageHash,InvalidSource);
                    src.Position=0;
                } else Check(src.Length==SourceSize,InvalidSource);
                progress(7,Strings.Get("patch"));
                using(var bundle=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip")) {
                    Check(bundle!=null && Hash(bundle)==BuildInfo.ZipHash,BadPackage);
                    bundle.Position=0;
                    using(var zip=new ZipArchive(bundle,ZipArchiveMode.Read)) {
                        string[] header=ReadText(zip,"archive.tsv").Trim().Split('\t');
                        Check(header.Length==5 && header[0]==SourceHash,BadPackage);
                        using(var f=Entry(zip,"copy.tsv").Open()) Check(Hash(f)==header[4],BadPackage);
                        using(var f=Entry(zip,"app.delta").Open()) Check(Hash(f)==header[3],BadPackage);
                        string parent=Path.GetDirectoryName(target);
                        string stage=Path.Combine(parent,".kintl-"+Guid.NewGuid().ToString("N").Substring(0,14));
                        Check(!Directory.Exists(stage)&&!File.Exists(stage),Strings.Get("path"));
                        string[] rows=Rows(zip,"copy.tsv");
                        Check(rows.Length==11497,BadPackage);
                        foreach(string row in rows) {
                            int n=row.Substring(row.IndexOf('\t')+1).Length;
                            Check(Math.Max(target.Length,stage.Length)+1+n<249,Strings.Get("long"));
                        }
                        Directory.CreateDirectory(stage);
                        try {
                            if(packaged){
                                using(var package=new ZipArchive(src,ZipArchiveMode.Read,true)) {
                                    var entry=Entry(package,"lib/net45/resources/app.asar");
                                    Check(entry.Length==SourceSize,InvalidSource);
                                    using(var original=new FileStream(Inside(stage,"source.tmp"),FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None,131072,FileOptions.DeleteOnClose)) {
                                        using(var f=entry.Open()) f.CopyTo(original);
                                        original.Position=0;
                                        Apply(original,zip,header,stage,progress);
                                    }
                                    CopyPackage(package,stage,rows,progress);
                                }
                            } else {
                                Apply(src,zip,header,stage,progress);
                                CopyResources(source,stage,rows,progress);
                            }
                            using(var file=new StreamWriter(new FileStream(Inside(stage,"initial-language.txt"),FileMode.CreateNew,FileAccess.Write),new UTF8Encoding(false)))
                                file.WriteLine(Strings.Selected);
                            Directory.Move(stage,target);
                        }
                        catch {
                            if(Directory.Exists(stage) && Path.GetDirectoryName(stage)==parent &&
                               Path.GetFileName(stage).StartsWith(".kintl-",StringComparison.Ordinal) &&
                               (File.GetAttributes(stage)&FileAttributes.ReparsePoint)==0)
                                try {Directory.Delete(stage,true);} catch(IOException){} catch(UnauthorizedAccessException){}
                            throw;
                        }
                    }
                }
            }
            progress(100,Strings.Get("finish"));
        }
    }
}
