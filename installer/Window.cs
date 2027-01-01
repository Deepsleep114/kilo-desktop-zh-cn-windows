using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace KiloIntl
{
    internal sealed class SetupWindow : Form
    {
        const string Download = "https://github.com/Kilo-Org/kilo-desktop/releases/download/v1.0.4/" + Engine.PackageFile;
        static readonly Color Ink=Color.FromArgb(29,33,33), Soft=Color.FromArgb(82,92,93), Edge=Color.FromArgb(219,225,224);
        static readonly Color Accent=Color.FromArgb(194,231,55);
        readonly Font normal,small,strong,title;
        readonly Dictionary<Control,string> labels=new Dictionary<Control,string>();
        readonly Shortcuts shortcuts;
        readonly TextBox source,target;
        readonly ComboBox language;
        readonly Button browse,package,choose,primary,secondary;
        readonly CheckBox desktop,remove;
        readonly Label status,percent,note;
        readonly LinkLabel download;
        readonly ProgressBar bar;
        readonly Timer timer=new Timer{Interval=100};
        readonly float scale;
        volatile Tuple<int,string> pending;
        bool installing,installed,applying;
        string installedAt;
        public SetupWindow():this(Shortcuts.CurrentUser()) {}
        internal SetupWindow(Shortcuts links)
        {
            shortcuts=links;
            Text="Kilo Desktop Multilingual";
            BackColor=Color.White;
            ForeColor=Ink;
            Font=normal=new Font("Segoe UI",10);
            small=new Font("Segoe UI",9.5f);
            strong=new Font("Segoe UI",10,FontStyle.Bold);
            title=new Font("Segoe UI",17,FontStyle.Bold);
            StartPosition=FormStartPosition.CenterScreen;
            FormBorderStyle=FormBorderStyle.FixedSingle;
            AutoScaleMode=AutoScaleMode.None;
            MaximizeBox=false;
            AutoScroll=true;
            using(var g=CreateGraphics())scale=g.DpiX/96f;
            SuspendLayout();
            ClientSize=new Size(U(750),U(584));
            AutoScrollMinSize=new Size(U(731),U(578));
            Caption(null,28,12,555,42,title,Ink).Text=Text;
            Caption(null,555,19,165,32,small,Soft,true).Text="1.0.4   /   Windows x64";
            Caption("intro",30,55,690,31,normal,Soft);
            Divider(101);
            Caption("language",30,114,290,34,strong,Ink);
            language=new ComboBox{DropDownStyle=ComboBoxStyle.DropDownList,Bounds=Box(430,119,290,31),IntegralHeight=false,DropDownHeight=U(320)};
            Controls.Add(language);
            language.SelectedIndexChanged+=delegate{
                if(!applying && language.SelectedIndex>=0) Localize(language.SelectedIndex);
            };
            Caption("source",30,161,385,27,strong,Ink);
            download=new LinkLabel{Bounds=Box(415,161,305,27),TextAlign=ContentAlignment.MiddleRight,LinkBehavior=LinkBehavior.HoverUnderline,
                ForeColor=Soft,LinkColor=Color.FromArgb(26,88,115),Font=small,ActiveLinkColor=Ink,UseMnemonic=false};
            Bind(download,"download");
            download.LinkClicked+=delegate{Open(Download,true);};
            source=Field(196,461,Engine.DefaultSource);
            browse=Button("folder",500,192,108,34,false);
            package=Button("file",616,192,104,34,false);
            browse.Click+=delegate{Browse(false);};
            package.Click+=delegate{
                using(var box=new OpenFileDialog{Title=T("source"),Filter="Kilo Desktop 1.0.4 (*.nupkg)|*.nupkg",CheckFileExists=true,Multiselect=false,RestoreDirectory=true}) {
                    if(box.ShowDialog(this)==DialogResult.OK) source.Text=box.FileName;
                }
            };
            Caption("target",30,239,690,27,strong,Ink);
            target=Field(274,578,Engine.DefaultTarget);
            choose=Button("folder",616,270,104,34,false);
            choose.Click+=delegate{Browse(true);};
            Caption("targetHelp",30,309,690,27,small,Soft);
            desktop=Option("desktop",345,true);
            remove=Option("remove",376,false);
            source.TextChanged+=delegate{CheckSource();};
            status=Caption("ready",30,421,630,32,normal,Ink);
            percent=Caption(null,660,421,60,32,small,Soft,true);
            percent.Text="0%";
            bar=new ProgressBar{Bounds=Box(30,461,690,9)};
            Controls.Add(bar);
            Divider(495);
            note=Caption("hint",30,511,345,55,small,Soft);
            secondary=Button("cancel",384,519,161,41,false);
            primary=Button("install",555,519,165,41,true);
            secondary.Click+=delegate{if(installed)Open(installedAt,true);else Close();};
            primary.Click+=Run;
            AcceptButton=primary;
            CancelButton=secondary;
            timer.Tick+=delegate{var p=pending;if(p!=null)Progress(p.Item1,p.Item2);};
            FormClosing+=delegate(object sender,FormClosingEventArgs e){if(installing && e.CloseReason==CloseReason.UserClosing)e.Cancel=true;};
            Localize(0);
            CheckSource();
            ResumeLayout(true);
            ActiveControl=language;
        }
        static string T(string key){return Strings.Get(key);}
        int U(int x){return (int)Math.Round(scale*x);}
        Rectangle Box(int x,int y,int w,int h){return new Rectangle(U(x),U(y),U(w),U(h));}
        void Bind(Control c,string key){Controls.Add(c);if(key!=null)labels.Add(c,key);}
        Label Caption(string key,int x,int y,int w,int h,Font f,Color ink,bool right=false){
            var c=new Label{Bounds=Box(x,y,w,h),Font=f,ForeColor=ink,TextAlign=right?ContentAlignment.MiddleRight:ContentAlignment.MiddleLeft,UseMnemonic=false,AutoEllipsis=true};
            Bind(c,key);
            return c;
        }
        void Divider(int y){Controls.Add(new Panel{BackColor=Edge,Bounds=Box(30,y,690,1)});}
        TextBox Field(int y,int width,string path){
            var c=new TextBox{Text=path,Bounds=Box(30,y,width,28),Font=normal,ForeColor=Ink};
            Controls.Add(c);
            return c;
        }
        Button Button(string key,int x,int y,int width,int height,bool accent){
            var c=new Button{Bounds=Box(x,y,width,height),Font=accent?strong:normal,Cursor=Cursors.Hand,FlatStyle=FlatStyle.Flat,
                BackColor=accent?Accent:Color.White,UseVisualStyleBackColor=false,UseMnemonic=false};
            c.FlatAppearance.BorderColor=accent?Accent:Edge;
            c.FlatAppearance.MouseOverBackColor=accent?Color.FromArgb(211,242,90):Color.FromArgb(242,246,244);
            Bind(c,key);return c;
        }
        CheckBox Option(string key,int y,bool value){
            var c=new CheckBox{Checked=value,Bounds=Box(30,y,690,28),Cursor=Cursors.Hand,UseMnemonic=false};
            Bind(c,key);return c;
        }
        internal void Localize(int index) {
            applying=true;
            try {
                Strings.Select(Strings.Codes[index]);
                foreach(var pair in labels)pair.Key.Text=T(pair.Value);
                language.BeginUpdate();
                language.Items.Clear();
                for(int i=0;i<Strings.Codes.Length;i++)language.Items.Add(Strings.Label(i));
                language.SelectedIndex=index;
                language.EndUpdate();
                language.AccessibleName=T("language");
                source.AccessibleName=T("source");
                target.AccessibleName=T("target");
                status.ForeColor=Ink;
            } finally {applying=false;}
        }
        void CheckSource(){
            bool hasDir=!installing && !installed && Directory.Exists(source.Text.Trim().Trim('"'));
            if(!hasDir && !installing && !installed)remove.Checked=false;
            remove.Enabled=hasDir;
        }
        void Browse(bool destination){
            using(var box=new FolderBrowserDialog()) {
                box.Description=T(destination?"targetHelp":"source");
                box.ShowNewFolderButton=destination;
                var field=destination?target:source;
                string leaf=Path.GetFileName(Engine.DefaultTarget);
                try{
                    string current=Engine.LocalPath(field.Text);
                    if(destination){leaf=Path.GetFileName(current);current=Path.GetDirectoryName(current);}
                    if(Directory.Exists(current)) box.SelectedPath=current;
                }catch(ArgumentException){}catch(IOException){}catch(NotSupportedException){}catch(InvalidDataException){}
                if(box.ShowDialog(this)!=DialogResult.OK)return;
                string value=box.SelectedPath;
                if(destination) value=Path.Combine(value,leaf);
                else if(Directory.Exists(Path.Combine(value,"app-1.0.4"))) value=Path.Combine(value,"app-1.0.4");
                field.Text=value;
                field.Select(field.TextLength,0);
                field.ScrollToCaret();
            }
        }
        void Progress(int p,string message){bar.Value=p;percent.Text=p+"%";status.Text=message;}
        void EnableFields(bool value){
            source.ReadOnly=target.ReadOnly=!value;
            language.Enabled=browse.Enabled=package.Enabled=download.Enabled=choose.Enabled=desktop.Enabled=value;
            remove.Enabled=value && Directory.Exists(source.Text);
            primary.Enabled=secondary.Enabled=value;
        }
        async void Run(object sender, EventArgs e){
            if(installing)return;
            if(installed){Open(Path.Combine(installedAt,"Kilo-Intl.exe"),false);return;}
            try{
                string src=Engine.LocalPath(source.Text),dst=Engine.LocalPath(target.Text);
                if(!Directory.Exists(src)&&!File.Exists(src))throw new InvalidDataException(T("invalid"));
                installing=true;
                EnableFields(false);
                note.Text=T("working");
                status.ForeColor=Ink;
                Progress(0,T("verify"));
                pending=null;
                timer.Start();
                await Task.Run(delegate{Engine.Install(src,dst,delegate(int p,string s){pending=Tuple.Create(p,s);});});
                timer.Stop();
                installed=true;installedAt=dst;
                primary.Enabled=secondary.Enabled=true;
                primary.Text=T("start");secondary.Text=T("open");
                CancelButton=null;AcceptButton=null;
                status.ForeColor=Color.FromArgb(17,112,67);
                Progress(100,T("finish"));
                note.Text="Kilo-Intl.exe";
                primary.Focus();
                string alert;
                try{alert=shortcuts.Apply(src,dst,desktop.Checked,remove.Checked&&Directory.Exists(src));}
                catch(Exception error){alert=error.Message;}
                if(!String.IsNullOrEmpty(alert)){
                    status.Text=T("links");
                    status.ForeColor=Color.FromArgb(147,85,20);
                    MessageBox.Show(this,T("links")+Environment.NewLine+alert,Text,MessageBoxButtons.OK,MessageBoxIcon.Warning);
                }
            }catch(Exception error){
                timer.Stop(); EnableFields(true);
                note.Text=T("hint");status.ForeColor=Color.FromArgb(170,50,38);
                Progress(0,T("failed"));
                MessageBox.Show(this,error.Message,T("failed"),MessageBoxButtons.OK,MessageBoxIcon.Warning);
            }finally{installing=false;}
        }
        void Open(string path,bool shell){
            try{
                var info=new ProcessStartInfo(path){UseShellExecute=shell};
                if(!shell)info.WorkingDirectory=installedAt;
                using(Process launched=Process.Start(info)){}
                if(!shell)Close();
            }catch(Exception error){MessageBox.Show(this,error.Message,Text,MessageBoxButtons.OK,MessageBoxIcon.Warning);}
        }
        protected override void Dispose(bool disposing){
            if(disposing){timer.Dispose();small.Dispose();strong.Dispose();title.Dispose();normal.Dispose();}
            base.Dispose(disposing);
        }
    }
}
