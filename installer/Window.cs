using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace KiloZh
{
    internal sealed class SetupWindow : Form
    {
        private const string OfficialRelease = "https://github.com/Kilo-Org/kilo-desktop/releases/tag/v1.0.3";
        private static readonly Color Ink = Color.FromArgb(26, 39, 59);
        private static readonly Color Muted = Color.FromArgb(80, 99, 123);
        private static readonly Color Accent = Color.FromArgb(22, 82, 172);
        private static readonly Color Edge = Color.FromArgb(204, 214, 227);
        private readonly TextBox source, target;
        private readonly CheckBox createDesktop, removeEnglish;
        private readonly Shortcuts shortcuts;
        private readonly Button browseSource, browseTarget, secondary, primary;
        private readonly Label status, percent, hint, note;
        private readonly LinkLabel download;
        private readonly ProgressBar bar;
        private readonly Timer ticker = new Timer { Interval = 100 };
        private readonly float dpiScale;
        private bool installing, installed;
        private string installedAt;
        private volatile Tuple<int, string> latest;
        private readonly Font sectionFont, titleFont, detailFont;

        public SetupWindow() : this(Shortcuts.CurrentUser()) { }

        internal SetupWindow(Shortcuts shortcuts)
        {
            this.shortcuts = shortcuts;
            Text = "Kilo Desktop 简体中文补丁";
            BackColor = Color.White;
            ForeColor = Ink;
            Font = new Font("Microsoft YaHei UI", 9.5f);
            sectionFont = new Font(Font.FontFamily, 10f, FontStyle.Bold);
            titleFont = new Font(Font.FontFamily, 17f, FontStyle.Bold);
            detailFont = new Font(Font.FontFamily, 9f);
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.FixedSingle;
            MaximizeBox = false;
            AutoScaleMode = AutoScaleMode.None;
            // Use a single coordinate space at the process's effective system DPI.
            using (Graphics g = CreateGraphics()) dpiScale = g.DpiX / 96f;
            ClientSize = new Size(U(644), U(500));
            AutoScroll = true;
            SuspendLayout();

            Caption("Kilo Desktop 简体中文", 28, 15, 385, 41, titleFont, Ink);
            Label version = Caption("1.0.3    /    Windows x64", 422, 22, 194, 27, detailFont, Accent);
            version.TextAlign = ContentAlignment.MiddleRight;
            Caption("非官方汉化补丁。将中文版安装到独立目录，保留英文原版。", 28, 57, 588, 24, Font, Muted);
            Divider(94);

            Caption("Kilo Desktop 1.0.3 原版目录", 28, 109, 380, 25, sectionFont, Ink);
            source = PathField(143, Engine.DefaultSource);
            browseSource = MakeButton("浏览…", 522, 139, 94, 32, false);
            browseSource.Click += delegate { Browse(false); };
            download = new LinkLabel {
                Text = "获取官方原版", TextAlign = ContentAlignment.MiddleRight,
                LinkBehavior = LinkBehavior.HoverUnderline, Font = detailFont,
                LinkColor = Accent, ActiveLinkColor = Ink, Bounds = Box(428, 109, 188, 25)
            };
            download.LinkClicked += delegate { Open(OfficialRelease, true); };
            Controls.Add(download);

            Caption("中文版安装目录", 28, 185, 588, 25, sectionFont, Ink);
            target = PathField(219, Engine.DefaultTarget);
            browseTarget = MakeButton("浏览…", 522, 215, 94, 32, false);
            browseTarget.Click += delegate { Browse(true); };
            hint = Caption("请选择尚不存在的新目录。浏览时选择上级目录，安装器会补上文件夹名。", 28, 251, 588, 23, detailFont, Muted);

            createDesktop = Option("在桌面创建「Kilo 中文版」快捷方式", 282, true);
            removeEnglish = Option("移除官方英文版的桌面快捷方式（保留原版程序）", 310, false);

            status = Caption("准备就绪，安装前将校验原版文件。", 28, 351, 522, 25, Font, Ink);
            percent = Caption("0%", 550, 351, 66, 25, detailFont, Muted);
            percent.TextAlign = ContentAlignment.MiddleRight;
            bar = new ProgressBar { Bounds = Box(28, 383, 588, 10), Style = ProgressBarStyle.Continuous };
            Controls.Add(bar);
            Divider(425);

            note = Caption("无需管理员权限", 28, 445, 288, 34, detailFont, Muted);
            secondary = MakeButton("取消", 336, 444, 124, 37, false);
            primary = MakeButton("安装中文版", 472, 444, 144, 37, true);
            secondary.Click += delegate { if (installed) Open(installedAt, true); else Close(); };
            primary.Click += InstallOrLaunch;
            AcceptButton = primary;
            CancelButton = secondary;
            ticker.Tick += delegate {
                var update = latest;
                if (update == null) return;
                bar.Value = update.Item1;
                percent.Text = update.Item1 + "%";
                status.Text = update.Item2;
            };
            FormClosing += delegate(object sender, FormClosingEventArgs e) {
                if (installing && e.CloseReason == CloseReason.UserClosing) e.Cancel = true;
            };
            ResumeLayout(true);
            ActiveControl = primary;
        }

        private int U(int value) { return (int)Math.Round(value * dpiScale); }
        private Rectangle Box(int x, int y, int width, int height)
        {
            return new Rectangle(U(x), U(y), U(width), U(height));
        }

        private Label Caption(string text, int x, int y, int width, int height, Font font, Color color)
        {
            var label = new Label {
                Text = text, ForeColor = color, Font = font, Bounds = Box(x, y, width, height),
                TextAlign = ContentAlignment.MiddleLeft, UseMnemonic = false, AutoEllipsis = true
            };
            Controls.Add(label);
            return label;
        }

        private void Divider(int y)
        {
            Controls.Add(new Panel { BackColor = Edge, Bounds = Box(0, y, 644, 1) });
        }

        private CheckBox Option(string text, int y, bool selected)
        {
            var option = new CheckBox {
                Text = text, Checked = selected, Bounds = Box(28, y, 588, 26),
                UseVisualStyleBackColor = true, Cursor = Cursors.Hand
            };
            Controls.Add(option);
            return option;
        }

        private TextBox PathField(int y, string path)
        {
            var field = new TextBox { Text = path, Bounds = Box(28, y, 482, 25), ForeColor = Ink };
            Controls.Add(field);
            return field;
        }

        private Button MakeButton(string text, int x, int y, int width, int height, bool filled)
        {
            var button = new Button {
                Text = text, Bounds = Box(x, y, width, height), FlatStyle = FlatStyle.Flat,
                BackColor = filled ? Accent : Color.White, ForeColor = filled ? Color.White : Ink,
                UseVisualStyleBackColor = false, Cursor = Cursors.Hand
            };
            button.FlatAppearance.BorderColor = filled ? Accent : Edge;
            button.FlatAppearance.MouseOverBackColor = filled ? Color.FromArgb(12, 64, 149) : Color.FromArgb(241, 246, 253);
            Controls.Add(button);
            return button;
        }

        private static string AbsolutePath(string input)
        {
            string path = Environment.ExpandEnvironmentVariables(input.Trim().Trim('"'));
            if (!Path.IsPathRooted(path) || (path.Length > 1 && path[1] == ':' &&
                (path.Length < 3 || (path[2] != '\\' && path[2] != '/'))))
                throw new ArgumentException("请填写完整的文件夹路径。");
            return Path.GetFullPath(path);
        }

        private void Browse(bool destination)
        {
            using (var picker = new FolderBrowserDialog()) {
                picker.Description = destination ? "选择上级目录，将在其中创建中文版文件夹" : "选择包含 resources 文件夹的 Kilo Desktop 1.0.3 原版目录";
                picker.ShowNewFolderButton = destination;
                var field = destination ? target : source;
                string fallback = Path.GetFileName(Engine.DefaultTarget.TrimEnd('\\', '/'));
                string leaf = fallback;
                try {
                    string current = AbsolutePath(field.Text);
                    if (destination) {
                        string name = Path.GetFileName(current.TrimEnd('\\', '/'));
                        if (!String.IsNullOrEmpty(name)) leaf = name;
                        current = Path.GetDirectoryName(current);
                    }
                    if (Directory.Exists(current)) picker.SelectedPath = current;
                } catch (ArgumentException) { } catch (NotSupportedException) { } catch (PathTooLongException) { }
                if (picker.ShowDialog(this) != DialogResult.OK) return;
                string choice = picker.SelectedPath;
                if (destination) choice = Path.Combine(choice, leaf);
                else if (Directory.Exists(Path.Combine(choice, "app-1.0.3"))) choice = Path.Combine(choice, "app-1.0.3");
                field.Text = choice;
                field.Select(field.TextLength, 0);
                field.ScrollToCaret();
            }
        }

        private async void InstallOrLaunch(object sender, EventArgs e)
        {
            if (installing) return;
            if (installed) { Open(Path.Combine(installedAt, "Kilo-ZH.exe"), false); return; }
            try {
                string src = AbsolutePath(source.Text);
                string dst = AbsolutePath(target.Text);
                if (!Directory.Exists(src)) throw new DirectoryNotFoundException("未找到原版目录。请先安装官方 Windows x64 版 1.0.3，或浏览到已有的原版目录。");
                if (Directory.Exists(dst) || File.Exists(dst)) throw new IOException("目标路径已存在。为保护原有文件，请改用新的文件夹名称。");
                installing = true;
                SetReady(false);
                note.Text = "正在安装，请勿关闭";
                status.ForeColor = Ink;
                status.Text = "正在校验原版文件…";
                bar.Value = 0;
                percent.Text = "0%";
                latest = null;
                ticker.Start();
                await Task.Run(delegate {
                    Engine.Install(src, dst, delegate(int value, string message) {
                        latest = Tuple.Create(Math.Max(0, Math.Min(value, 100)), message ?? "正在安装…");
                    });
                });
                ticker.Stop();
                installedAt = dst;
                installed = true;
                primary.Enabled = secondary.Enabled = true;
                primary.Text = "启动中文版";
                secondary.Text = "打开安装目录";
                CancelButton = null;
                AcceptButton = null;
                primary.Focus();
                status.Text = "安装完成。";
                status.ForeColor = Color.FromArgb(20, 117, 79);
                note.Text = "原版保留在原位置";
                hint.Text = "中文版的启动程序为 Kilo-ZH.exe。";
                percent.Text = "100%";
                bar.Value = 100;

                // Optional shell integration must never roll back a verified installation.
                string warning;
                try {
                    warning = shortcuts.Apply(src, dst, createDesktop.Checked, removeEnglish.Checked);
                } catch (Exception ex) { warning = ex.Message; }
                if (String.IsNullOrEmpty(warning)) {
                    status.Text = createDesktop.Checked
                        ? "安装完成。下次请双击桌面上的「Kilo 中文版」。"
                        : "安装完成。可从开始菜单打开「Kilo Desktop 中文版」。";
                } else {
                    status.Text = "安装完成。部分快捷方式未能设置，可直接启动中文版。";
                    status.ForeColor = Color.FromArgb(142, 81, 12);
                    MessageBox.Show(this, warning + Environment.NewLine + "中文版已安装，可直接运行 Kilo-ZH.exe。",
                        "快捷方式提示", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                }
            } catch (Exception error) {
                ticker.Stop();
                SetReady(true);
                status.ForeColor = Color.FromArgb(179, 45, 49);
                status.Text = "未完成安装。请检查路径和原版文件后重试。";
                note.Text = "无需管理员权限";
                bar.Value = 0;
                percent.Text = "0%";
                MessageBox.Show(this, error.Message, "安装未完成", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            } finally {
                installing = false;
            }
        }

        private void SetReady(bool ready)
        {
            source.ReadOnly = target.ReadOnly = !ready;
            createDesktop.Enabled = removeEnglish.Enabled = ready;
            download.Enabled = browseSource.Enabled = browseTarget.Enabled = secondary.Enabled = primary.Enabled = ready;
        }

        private void Open(string path, bool useShell)
        {
            try {
                var info = new ProcessStartInfo(path) { UseShellExecute = useShell };
                if (!useShell) info.WorkingDirectory = installedAt;
                using (Process child = Process.Start(info)) { }
                if (!useShell) Close();
            } catch (Exception error) {
                MessageBox.Show(this, error.Message, "无法打开", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) {
                ticker.Dispose();
                sectionFont.Dispose();
                titleFont.Dispose();
                detailFont.Dispose();
            }
            base.Dispose(disposing);
        }
    }
}
