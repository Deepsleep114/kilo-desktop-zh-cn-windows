using System;
using System.Reflection;
using System.Windows.Forms;
[assembly:AssemblyTitle("Kilo Desktop Multilingual (Community)")]
[assembly:AssemblyDescription("Kilo Desktop Multilingual Setup for Windows x64")]
[assembly:AssemblyProduct("Kilo Desktop Multilingual")]
[assembly:AssemblyVersion("1.0.4.2")]
[assembly:AssemblyFileVersion("1.0.4.2")]
namespace KiloIntl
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
            if ((args.Length != 3 && args.Length != 4) || args[0] != "--install") return 2;
            try
            {
                // A winexe launched with redirected pipes has no console code page to set.
                // Write UTF-8 directly to the available handles instead.
                var utf8 = new System.Text.UTF8Encoding(false);
                Console.SetOut(new System.IO.StreamWriter(Console.OpenStandardOutput(), utf8) { AutoFlush = true });
                Console.SetError(new System.IO.StreamWriter(Console.OpenStandardError(), utf8) { AutoFlush = true });
                if (args.Length == 4) {
                    if (Array.IndexOf(Strings.Codes,args[3]) < 0) return 2;
                    Strings.Select(args[3]);
                }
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
