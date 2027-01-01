using System;
using System.IO;
using System.Runtime.InteropServices;

namespace KiloIntl
{
    internal static class ShortcutTests
    {
        static void Check(bool result, string check)
        {
            if (!result) throw new Exception(check);
        }

        static void Link(string path, string target, string args)
        {
            dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            dynamic link = shell.CreateShortcut(path);
            try {
                link.TargetPath = target;
                link.Arguments = args;
                link.Save();
            } finally {
                Marshal.FinalReleaseComObject(link);
                Marshal.FinalReleaseComObject(shell);
            }
        }

        static string Target(string path)
        {
            dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            dynamic link = shell.CreateShortcut(path);
            try { return link.TargetPath; }
            finally {
                Marshal.FinalReleaseComObject(link);
                Marshal.FinalReleaseComObject(shell);
            }
        }

        [STAThread]
        static int Main()
        {
            try { Run(); return 0; }
            catch(Exception ex) {
                Console.Error.WriteLine(ex.GetType().FullName + " " + ex.HResult.ToString("X") + " " + ex.Message);
                if (ex.InnerException!=null) Console.Error.WriteLine(ex.InnerException.GetType().FullName+" "+ex.InnerException.Message);
                return 1;
            }
        }
        static void Run()
        {
            string root = AppDomain.CurrentDomain.BaseDirectory;
            string desktop = Directory.CreateDirectory(Path.Combine(root, "Desktop")).FullName;
            string menu = Directory.CreateDirectory(Path.Combine(root, "Programs")).FullName;
            string source = Directory.CreateDirectory(Path.Combine(root, "app-1.0.4")).FullName;
            string a = Directory.CreateDirectory(Path.Combine(root, "中文 A")).FullName;
            string b = Directory.CreateDirectory(Path.Combine(root, "中文 B")).FullName;
            string exeA = Path.Combine(a, "Kilo-Intl.exe"), exeB = Path.Combine(b, "Kilo-Intl.exe");
            string stub = Path.Combine(root, "kilo-desktop.exe"), direct = Path.Combine(source, "kilo-desktop.exe");
            foreach (string file in new string[]{exeA, exeB, stub, direct}) File.WriteAllText(file, "");
            string zh = Path.Combine(desktop, "Kilo Multilingual.lnk"), en = Path.Combine(desktop, "Kilo.lnk");
            string start = Path.Combine(menu, "Kilo Desktop Multilingual.lnk");
            var shortcuts = new Shortcuts(desktop, menu);
            Link(en, stub, "");
            Check(shortcuts.Apply(source, a, false, false) == "" && !File.Exists(zh) && Target(start) == exeA, "menu only");
            Check(shortcuts.Apply(source, a, true, false) == "" && Target(zh) == exeA && Target(en) == stub, "defaults");
            string upgradeResult = shortcuts.Apply(source, b, true, true);
            Check(String.IsNullOrEmpty(upgradeResult), "upgrade warning / "+upgradeResult);
            Check(Target(zh) == exeB && Target(start) == exeB, "upgrade mismatch "+Target(zh)+" / "+Target(start));
            Check(!File.Exists(en) && File.Exists(stub), "remove only Squirrel link");
            Link(en, direct, "");
            Check(shortcuts.Apply(source, b, true, true) == "" && !File.Exists(en) && File.Exists(direct), "direct link");
            Link(en, direct, "--custom");
            Check(shortcuts.Apply(source, b, true, true) != "" && File.Exists(en), "keep arguments");
            Link(en, exeA, "");
            Check(shortcuts.Apply(source, b, true, true) != "" && Target(en) == exeA, "keep unrelated target");
            File.Delete(zh);
            Link(zh, exeA, "");
            Link(en, stub, "");
            Check(shortcuts.Apply(source, b, true, true) != "" && Target(zh) == exeA && File.Exists(en), "preserve manual link");
            var missing = new Shortcuts(Path.Combine(root, "missing"), menu);
            Check(missing.Apply(source, a, true, false) != "" && Target(start) == exeA, "desktop unavailable");
            Check(Directory.GetFiles(desktop, "*.lnk").Length == 2 && Directory.GetFiles(menu).Length == 1, "no duplicates");
        }
    }
}
