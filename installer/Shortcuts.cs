using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;

namespace KiloIntl
{
    // Called on the UI's STA thread only after the verified install has been committed.
    internal sealed class Shortcuts
    {
        private const string Description = "Kilo Desktop Multilingual 1.0.4";
        private readonly string desktop, programs;
        internal Shortcuts(string desktop, string programs)
        {
            this.desktop = desktop;
            this.programs = programs;
        }

        internal static Shortcuts CurrentUser()
        {
            return new Shortcuts(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
                Environment.GetFolderPath(Environment.SpecialFolder.Programs));
        }

        private static string LinkPath(string folder, string name)
        {
            if (!Directory.Exists(folder)) throw new DirectoryNotFoundException(Strings.Get("path"));
            string path = Path.Combine(folder, name + ".lnk");
            if (Directory.Exists(path) || (File.Exists(path) &&
                (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0))
                throw new IOException(Strings.Get("protected"));
            return path;
        }

        private static bool Same(string a, string b)
        {
            return String.Equals(a, b, StringComparison.OrdinalIgnoreCase);
        }

        private static void CheckOwner(dynamic shell, string path)
        {
            if (!File.Exists(path) || (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
                throw new IOException(Strings.Get("protected"));
            dynamic old = shell.CreateShortcut(path);
            try {
                if (!Same(Path.GetFileName((string)old.TargetPath), "Kilo-Intl.exe") ||
                    old.Description != Description || !String.IsNullOrEmpty((string)old.Arguments))
                    throw new IOException(Strings.Get("protected"));
            } finally { Marshal.FinalReleaseComObject(old); }
        }

        private static void ReplaceOwned(dynamic shell, string temp, string path)
        {
            // The shell can briefly hold a freshly updated .lnk open. On each
            // retry, re-open the link and recheck its ownership before replacing it.
            for (int i = 0; ; i++) {
                CheckOwner(shell, path);
                try { File.Replace(temp, path, null); return; }
                catch (IOException error) {
                    int code = error.HResult & 65535;
                    if (i >= 5 || (code != 32 && code != 33 && code != 1175 && code != 1176)) throw;
                    System.Threading.Thread.Sleep(40 << i);
                }
            }
        }

        private static void Write(dynamic shell, string folder, string name, string install)
        {
            string path = LinkPath(folder, name);
            string exe = Path.Combine(install, "Kilo-Intl.exe");
            if (!File.Exists(exe)) throw new FileNotFoundException("Kilo-Intl.exe");
            bool update = File.Exists(path);
            string temp = Path.Combine(folder, ".kintl-" + Guid.NewGuid().ToString("N") + ".lnk");
            try {
                dynamic link = shell.CreateShortcut(temp);
                try {
                    link.TargetPath = exe;
                    link.WorkingDirectory = install;
                    link.Description = Description;
                    string icon = Path.Combine(install, "resources", "icon.ico");
                    link.IconLocation = (File.Exists(icon) ? icon : exe) + ",0";
                    link.Save();
                } finally { Marshal.FinalReleaseComObject(link); }
                if (update) ReplaceOwned(shell, temp, path);
                else File.Move(temp, path);
            } finally { if (File.Exists(temp)) File.Delete(temp); }
        }

        private static void RemoveOriginal(dynamic shell, string desktop, string source)
        {
            string path = LinkPath(desktop, "Kilo");
            if (!File.Exists(path)) return;
            dynamic link = shell.CreateShortcut(path);
            try {
                // Squirrel may target either the root launcher or the versioned executable.
                string target = link.TargetPath;
                string folder = source.TrimEnd('\\', '/');
                bool direct = Same(target, Path.Combine(folder, "kilo-desktop.exe"));
                bool launcher = Same(Path.GetFileName(folder), "app-1.0.4") &&
                    Same(target, Path.Combine(Path.GetDirectoryName(folder), "kilo-desktop.exe"));
                if ((!direct && !launcher) || !String.IsNullOrEmpty((string)link.Arguments))
                    throw new IOException(Strings.Get("protected"));
            } finally { Marshal.FinalReleaseComObject(link); }
            File.Delete(path);
        }

        internal string Apply(string source, string install, bool createDesktop, bool removeEnglish)
        {
            var warnings = new List<string>();
            object shell = null;
            try {
                shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell", true));
                try { Write(shell, programs, "Kilo Desktop Multilingual", install); }
                catch (Exception e) { warnings.Add("Kilo Desktop Multilingual.lnk — " + e.Message); }
                if (createDesktop) {
                    try { Write(shell, desktop, "Kilo Multilingual", install); }
                    catch (Exception e) { warnings.Add("Kilo Multilingual.lnk — " + e.Message); }
                }
                if (removeEnglish && warnings.Count == 0) {
                    try { RemoveOriginal(shell, desktop, source); }
                    catch (Exception e) { warnings.Add("Kilo.lnk — " + e.Message); }
                }
            } catch (Exception e) { warnings.Add(e.Message); }
            finally { if (shell != null) Marshal.FinalReleaseComObject(shell); }
            return String.Join(Environment.NewLine, warnings);
        }
    }
}
