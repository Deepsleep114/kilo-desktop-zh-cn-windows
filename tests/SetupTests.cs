using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Reflection;

// Build as a separate test executable. This type never ships in the installer.
namespace KiloIntl
{
    internal static class BuildInfo { internal const string ZipHash="unused"; }
    internal static class SetupTests {
        static void Check(bool b,string why) {if(!b)throw new Exception(why);}
        [STAThread] static void Main(string[] args) {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Check(Strings.Match("zh-Hant-HK")=="zh-TW","Chinese variant");
            Check(Strings.Match("zh-Hans-SG")=="zh-CN","Chinese simplified");
            Check(Strings.Match("es-MX")=="es-ES","Spanish region");
            Check(Strings.Match("pt-PT")=="pt-BR","Portuguese");
            Check(Strings.Match("sv-SE")=="en-US","English fallback");
            Check(Strings.Match("ru-RU")=="ru-RU","Russian");
            bool refused=false;
            try{Strings.Select("unsupported");}catch(ArgumentException){refused=true;}
            Check(refused,"unsupported locale");
            foreach(string f in new string[]{@"C:\",@"\\host\src","relative","C:relative",".",@"C:\folder:stream"}){
                refused=false;try{Engine.LocalPath(f);}catch(Exception){refused=true;}
                Check(refused,"unsafe path "+f);
            }
            using(var window=new SetupWindow(new Shortcuts("unused","unused"))) {
                foreach(Control control in window.Controls) {
                    var box=control as TextBox;
                    if(box!=null)box.Text = box.Text.EndsWith("app-1.0.4") ? @"C:\Apps\KiloDesktop\app-1.0.4" : Path.Combine(@"C:\Apps", Path.GetFileName(Engine.DefaultTarget));
                }
                window.StartPosition=FormStartPosition.Manual;
                window.Location=new Point(-12000,-12000);
                window.ShowInTaskbar=false;
                window.Show();
                Application.DoEvents();
                for(int i=0;i<Strings.Codes.Length;i++) {
                    window.Localize(i); Application.DoEvents();
                    string id=Strings.Codes[i];
                    Check(Strings.Selected==id,"switch language");
                    int buttons=0,boxes=0,combos=0;
                    foreach(Control c in window.Controls) {
                        if(c is Button)buttons++;
                        if(c is CheckBox)boxes++;
                        if(c is ComboBox){
                            var combo=(ComboBox)c;combos++;
                            Check(combo.Items.Count==11 && combo.SelectedIndex==i,"selector");
                        }
                        if(c is Label||c is Button||c is CheckBox) {
                            Check(!String.IsNullOrWhiteSpace(c.Text),"empty UI: "+id);
                            int padding=c is CheckBox?28:c is Button?12:0;
                            var flags=TextFormatFlags.NoPrefix|TextFormatFlags.WordBreak|TextFormatFlags.NoPadding;
                            var size=TextRenderer.MeasureText(c.Text,c.Font,new Size(c.Width-padding,2000),flags);
                            if(size.Height>c.Height+1 || size.Width>c.Width-padding+1)
                              throw new Exception("clipped "+id+" "+c.Text+" "+size+" vs "+c.Size);
                        }
                    }
                    Check(buttons==5 && boxes==2 && combos==1,"missing controls");
                    if(args.Length>0 && i!=0) {
                        Directory.CreateDirectory(args[0]);
                        using(var bmp=new Bitmap(window.Width,window.Height)) {
                            window.DrawToBitmap(bmp,new Rectangle(Point.Empty,window.Size));
                            bmp.Save(Path.Combine(args[0],id+".png"));
                        }
                    }
                }
            }
        }
    }
}
