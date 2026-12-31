using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;

namespace KiloZh
{
    // Called on the UI's STA thread only after the verified install has been committed.
    internal sealed class Shortcuts
    {
        private const string Description = "Kilo Desktop 简体中文版 1.0.3";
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
            if (!Directory.Exists(folder)) throw new DirectoryNotFoundException("找不到快捷方式目录。");
            string path = Path.Combine(folder, name + ".lnk");
            if (Directory.Exists(path) || (File.Exists(path) &&
                (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0))
                throw new IOException("已保留同名目录或链接。");
            return path;
        }

        private static bool Same(string a, string b)
        {
            return String.Equals(a, b, StringComparison.OrdinalIgnoreCase);
        }

        private static void Write(dynamic shell, string folder, string name, string install)
        {
            string path = LinkPath(folder, name);
            string exe = Path.Combine(install, "Kilo-ZH.exe");
            if (!File.Exists(exe)) throw new FileNotFoundException("未找到中文版程序。");
            bool update = File.Exists(path);
            if (update) {
                dynamic old = shell.CreateShortcut(path);
                try {
                    if (!Same(Path.GetFileName((string)old.TargetPath), "Kilo-ZH.exe") ||
                        old.Description != Description || !String.IsNullOrEmpty((string)old.Arguments))
                        throw new IOException("同名快捷方式不属于本安装器，已保留。");
                } finally { Marshal.FinalReleaseComObject(old); }
            }

            string temp = Path.Combine(folder, ".kzh-" + Guid.NewGuid().ToString("N") + ".lnk");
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
                if (update) File.Replace(temp, path, null);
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
                bool launcher = Same(Path.GetFileName(folder), "app-1.0.3") &&
                    Same(target, Path.Combine(Path.GetDirectoryName(folder), "kilo-desktop.exe"));
                if ((!direct && !launcher) || !String.IsNullOrEmpty((string)link.Arguments))
                    throw new IOException("无法确认是官方默认快捷方式，已保留。");
            } finally { Marshal.FinalReleaseComObject(link); }
            File.Delete(path);
        }

        internal string Apply(string source, string install, bool createDesktop, bool removeEnglish)
        {
            var warnings = new List<string>();
            object shell = null;
            try {
                shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell", true));
                try { Write(shell, programs, "Kilo Desktop 中文版", install); }
                catch (Exception e) { warnings.Add("开始菜单：" + e.Message); }
                if (createDesktop) {
                    try { Write(shell, desktop, "Kilo 中文版", install); }
                    catch (Exception e) { warnings.Add("中文桌面快捷方式：" + e.Message); }
                }
                if (removeEnglish && warnings.Count == 0) {
                    try { RemoveOriginal(shell, desktop, source); }
                    catch (Exception e) { warnings.Add("英文桌面快捷方式：" + e.Message); }
                } else if (removeEnglish) warnings.Add("已跳过移除英文桌面快捷方式。");
            } catch (Exception e) { warnings.Add(e.Message); }
            finally { if (shell != null) Marshal.FinalReleaseComObject(shell); }
            return String.Join(Environment.NewLine, warnings);
        }
    }
}
