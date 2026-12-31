using System;
using System.Reflection;
using System.Windows.Forms;
[assembly:AssemblyTitle("Kilo Desktop 简体中文补丁（非官方）")]
[assembly:AssemblyDescription("Kilo Desktop Windows x64 简体中文增量安装器")]
[assembly:AssemblyProduct("Kilo Desktop zh-CN for Windows")]
[assembly:AssemblyVersion("1.0.3.1")]
[assembly:AssemblyFileVersion("1.0.3.1")]
namespace KiloZh
{
    internal static class Program
    {
        [STAThread]
        static int Main(string[] args)
        {
            if (args.Length == 0)
            {
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new SetupWindow());
                return 0;
            }
            if (args.Length != 3 || args[0] != "--install") return 2;
            try
            {
                Engine.Install(args[1], args[2], (p, text) => Console.WriteLine(p + "% " + text));
                return 0;
            }
            catch (Exception error)
            {
                Console.Error.WriteLine(error.Message);
                return 1;
            }
        }
    }
}
