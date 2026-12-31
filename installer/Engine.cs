using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace KiloZh
{
    internal static class Engine
    {
        static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        internal static string DefaultSource { get { return Path.Combine(Local, "KiloDesktop", "app-1.0.3"); } }
        internal static string DefaultTarget { get { return Path.Combine(Local, "Programs", "Kilo-ZH-1.0.3-zh.1"); } }
        const string SourceHash = "138aefab7be3ff66b72afa785ccc3770aa97c9e3ae78d49c7e20e809a8cb7794";
        const string InvalidSource = "原版资源与官方 Kilo Desktop 1.0.3 Windows x64 不匹配。请选择该版本的原始安装目录。";
        const string BadPackage = "补丁数据不完整，请从发布页重新下载安装器并核验 SHA-256。";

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
                    if (done % 100 == 0) progress(40 + 58*done/rows.Length, "复制并核验原版资源  " + done + " / " + rows.Length);
                });
            } catch (AggregateException e) { throw new IOException(e.Flatten().InnerExceptions[0].Message, e); }
        }
        static string LocalDirectory(string input)
        {
            string full = Path.GetFullPath(input);
            Check(full.Length > 3 && full[1] == ':' && full[2] == '\\', "请选择本机磁盘上的文件夹，不能使用盘符根目录。");
            return full.TrimEnd('\\');
        }

        internal static void Install(string source, string target, Action<int,string> progress)
        {
            source = LocalDirectory(source);
            target = LocalDirectory(target);
            Check(!Directory.Exists(target) && !File.Exists(target), "目标已存在。请为中文版指定新的目录。");
            Check(!target.StartsWith(source+"\\", StringComparison.OrdinalIgnoreCase), "请在原版文件夹之外安装中文版。");
            string input = Inside(source, "resources/app.asar");
            Check(File.Exists(input) && new FileInfo(input).Length == 384926347, InvalidSource);
            progress(2, "核验官方 1.0.3 资源…");
            using (var original = new FileStream(input, FileMode.Open, FileAccess.Read, FileShare.Read, 131072))
            {
                Check(Hash(original) == SourceHash, InvalidSource);
                progress(7,"检查安装器数据…");
                using (var bundle = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
                {
                    Check(bundle != null && Hash(bundle) == BuildInfo.ZipHash, BadPackage);
                    bundle.Position = 0;
                    using (var zip = new ZipArchive(bundle, ZipArchiveMode.Read))
                    {
                        string[] header = ReadText(zip,"archive.tsv").Trim().Split('\t');
                        Check(header.Length == 5 && header[0] == SourceHash, BadPackage);
                        using(var f = Entry(zip,"copy.tsv").Open()) Check(Hash(f) == header[4], BadPackage);
                        using(var f = Entry(zip,"app.delta").Open()) Check(Hash(f) == header[3], BadPackage);
                        string parent = Path.GetDirectoryName(target);
                        string stage = Path.Combine(parent, ".kzh-" + Guid.NewGuid().ToString("N").Substring(0,14));
                        Check(!Directory.Exists(stage) && !File.Exists(stage), "无法建立临时目录。请重试。");
                        string[] rows = Rows(zip,"copy.tsv");
                        foreach(string row in rows)
                        {
                            int n = row.Substring(row.IndexOf('\t') + 1).Length;
                            Check(Math.Max(target.Length, stage.Length)+1+n < 249, "安装路径太长。请改用较短的本地目录。");
                        }
                        Directory.CreateDirectory(stage);
                        try
                        {
                            progress(12,"准备独立的中文运行环境…");
                            Runtime(zip,stage);
                            progress(25,"合成简体中文界面…");
                            Directory.CreateDirectory(Inside(stage,"resources"));
                            string archive = Inside(stage,"resources/app.asar");
                            using (var patch = Entry(zip,"app.delta").Open())
                            using (var output = new FileStream(archive, FileMode.CreateNew, FileAccess.Write, FileShare.None, 131072))
                                Rebuild(original,patch,output,Int64.Parse(header[2]));
                            Check(HashFile(archive) == header[1], BadPackage);
                            progress(40,"核验依赖文件…");
                            CopyResources(source,stage,rows,progress);
                            // Rename only after all checks. Never replace an existing installation.
                            Directory.Move(stage,target);
                        }
                        catch
                        {
                            // Only this process's unique staging directory can be removed here.
                            if (Directory.Exists(stage) && Path.GetDirectoryName(stage)==parent &&
                                Path.GetFileName(stage).StartsWith(".kzh-",StringComparison.Ordinal) &&
                                (File.GetAttributes(stage) & FileAttributes.ReparsePoint)==0)
                                try { Directory.Delete(stage,true); } catch (IOException) {} catch (UnauthorizedAccessException) {}
                            throw;
                        }
                    }
                }
            }
            progress(100,"安装完成");
        }
    }
}
