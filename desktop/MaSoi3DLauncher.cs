using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

namespace MaSoi3DDesktop
{
    public class LauncherForm : Form
    {
        private Process _serverProcess;
        private Process _tunnelProcess;
        private readonly object _tunnelLock = new object();
        private volatile bool _isClosing = false;

        private int _port = 3001;
        private string _localUrl = "http://localhost:3001";
        private string _lanUrl = "http://localhost:3001";
        private string _publicUrl = "";

        private Label _statusLabel;
        private Label _tunnelStatusLabel;
        private TextBox _publicUrlBox;
        private Button _copyPublicBtn;
        private Button _openAppBtn;
        private Button _retryTunnelBtn;
        private Button _openExtraBtn;
        private Button _copyLanBtn;
        private Button _exitBtn;

        private static readonly Regex CloudflareUrlRegex = new Regex(
            @"https://[a-zA-Z0-9-]+\.trycloudflare\.com",
            RegexOptions.Compiled | RegexOptions.IgnoreCase
        );

        private static readonly Regex LocalhostRunUrlRegex = new Regex(
            @"https://[a-zA-Z0-9-]+\.lhr\.life",
            RegexOptions.Compiled | RegexOptions.IgnoreCase
        );

        public LauncherForm()
        {
            Text = "Ma Sói 3D Online — 1-Click Auto Online Launcher";
            ClientSize = new Size(500, 445);
            FormBorderStyle = FormBorderStyle.FixedSingle;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(15, 23, 42);
            ForeColor = Color.FromArgb(241, 245, 249);
            Font = new Font("Segoe UI", 9.5f);

            var title = new Label();
            title.Text = "MA SÓI 3D ONLINE — ĐÊM LỬA TRẠI";
            title.Font = new Font("Segoe UI", 13.5f, FontStyle.Bold);
            title.ForeColor = Color.FromArgb(251, 191, 36);
            title.Location = new Point(22, 16);
            title.Size = new Size(456, 30);
            Controls.Add(title);

            _statusLabel = new Label();
            _statusLabel.Text = "Đang khởi động máy chủ cục bộ...";
            _statusLabel.ForeColor = Color.FromArgb(148, 163, 184);
            _statusLabel.Location = new Point(22, 50);
            _statusLabel.Size = new Size(456, 22);
            Controls.Add(_statusLabel);

            _tunnelStatusLabel = new Label();
            _tunnelStatusLabel.Text = "Link Online: đang chờ máy chủ khởi động...";
            _tunnelStatusLabel.ForeColor = Color.FromArgb(56, 189, 248);
            _tunnelStatusLabel.Location = new Point(22, 76);
            _tunnelStatusLabel.Size = new Size(456, 22);
            Controls.Add(_tunnelStatusLabel);

            _publicUrlBox = new TextBox();
            _publicUrlBox.ReadOnly = true;
            _publicUrlBox.Text = "Đang tự động tạo link mời bạn bè...";
            _publicUrlBox.BackColor = Color.FromArgb(2, 6, 23);
            _publicUrlBox.ForeColor = Color.FromArgb(52, 211, 153);
            _publicUrlBox.BorderStyle = BorderStyle.FixedSingle;
            _publicUrlBox.Font = new Font("Consolas", 9.5f, FontStyle.Bold);
            _publicUrlBox.Location = new Point(22, 104);
            _publicUrlBox.Size = new Size(456, 28);
            Controls.Add(_publicUrlBox);

            _copyPublicBtn = CreateButton("Chép Link Online gửi tất cả mọi người", 22, 142, 456, 44, Color.FromArgb(16, 185, 129), Color.FromArgb(15, 23, 42));
            _copyPublicBtn.Enabled = false;
            _copyPublicBtn.Click += delegate
            {
                if (!string.IsNullOrEmpty(_publicUrl))
                {
                    CopyToClipboardSafe(_publicUrl);
                    _tunnelStatusLabel.ForeColor = Color.FromArgb(52, 211, 153);
                    _tunnelStatusLabel.Text = "Đã sao chép Link Online! Bấm Ctrl+V gửi bạn bè ngay.";
                }
            };
            Controls.Add(_copyPublicBtn);

            _openAppBtn = CreateButton("Mở Game (Cửa sổ Ứng dụng)", 22, 198, 260, 40, Color.FromArgb(245, 158, 11), Color.FromArgb(15, 23, 42));
            _openAppBtn.Enabled = false;
            _openAppBtn.Click += delegate { OpenGameWindow(true); };
            Controls.Add(_openAppBtn);

            _retryTunnelBtn = CreateButton("Tạo lại Link Online", 292, 198, 186, 40, Color.FromArgb(51, 65, 85), Color.White);
            _retryTunnelBtn.Enabled = false;
            _retryTunnelBtn.Click += delegate { StartTunnelAsync(); };
            Controls.Add(_retryTunnelBtn);

            _openExtraBtn = CreateButton("Mở thêm Cửa sổ (Test)", 22, 248, 222, 36, Color.FromArgb(51, 65, 85), Color.White);
            _openExtraBtn.Enabled = false;
            _openExtraBtn.Click += delegate { OpenGameWindow(false); };
            Controls.Add(_openExtraBtn);

            _copyLanBtn = CreateButton("Chép Link LAN (Wi-Fi)", 256, 248, 222, 36, Color.FromArgb(30, 64, 175), Color.White);
            _copyLanBtn.Enabled = false;
            _copyLanBtn.Click += delegate
            {
                CopyToClipboardSafe(_lanUrl);
                _statusLabel.Text = "Đã sao chép Link LAN: " + _lanUrl;
            };
            Controls.Add(_copyLanBtn);

            _exitBtn = CreateButton("Thoát & Tắt Server + Tunnel", 22, 296, 456, 38, Color.FromArgb(159, 18, 57), Color.White);
            _exitBtn.Click += delegate { Close(); };
            Controls.Add(_exitBtn);

            var hint = new Label();
            hint.Text = "Mở lên là game tự bật, tự tạo Link Online & tự copy sẵn vào Clipboard (chỉ cần Ctrl+V gửi bạn bè).\r\nTrong phòng chờ bấm 'Link mời Online' sẽ tự kèm mã phòng.\r\nĐóng cửa sổ này sẽ tự động tắt sạch cả Server lẫn Tunnel.";
            hint.ForeColor = Color.FromArgb(148, 163, 184);
            hint.Font = new Font("Segoe UI", 8.5f);
            hint.Location = new Point(22, 348);
            hint.Size = new Size(456, 80);
            Controls.Add(hint);

            Shown += delegate { StartServerAsync(); };
        }

        private Button CreateButton(string text, int x, int y, int w, int h, Color bg, Color fg)
        {
            var btn = new Button();
            btn.Text = text;
            btn.Location = new Point(x, y);
            btn.Size = new Size(w, h);
            btn.FlatStyle = FlatStyle.Flat;
            btn.FlatAppearance.BorderSize = 0;
            btn.BackColor = bg;
            btn.ForeColor = fg;
            btn.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            btn.Cursor = Cursors.Hand;
            return btn;
        }

        private void StartServerAsync()
        {
            ThreadPool.QueueUserWorkItem(delegate
            {
                try
                {
                    string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                    string serverEntry = Path.Combine(baseDir, "server", "dist", "index.js");
                    if (!File.Exists(serverEntry))
                    {
                        UpdateUiError("Không tìm thấy server\\dist\\index.js trong thư mục dự án!");
                        return;
                    }

                    _port = FindFreePort(3001, 3020);
                    _localUrl = "http://localhost:" + _port;
                    string lanIp = GetLocalLanIp();
                    _lanUrl = "http://" + lanIp + ":" + _port;

                    var psi = new ProcessStartInfo();
                    psi.FileName = "node";
                    psi.Arguments = "\"" + serverEntry + "\"";
                    psi.WorkingDirectory = Path.Combine(baseDir, "server");
                    psi.UseShellExecute = false;
                    psi.CreateNoWindow = true;
                    psi.EnvironmentVariables["PORT"] = _port.ToString();

                    _serverProcess = Process.Start(psi);

                    bool ready = WaitForServerHealth(_port, 10000);
                    if (!ready)
                    {
                        UpdateUiError("Server khởi động quá lâu. Hãy kiểm tra Node.js đã cài chưa.");
                        return;
                    }

                    if (_isClosing) return;

                    BeginInvoke((MethodInvoker)delegate
                    {
                        _statusLabel.ForeColor = Color.FromArgb(52, 211, 153);
                        _statusLabel.Text = "Máy chủ đang chạy: " + _localUrl + "  |  LAN: " + _lanUrl;
                        _openAppBtn.Enabled = true;
                        _openExtraBtn.Enabled = true;
                        _copyLanBtn.Enabled = true;
                        _retryTunnelBtn.Enabled = true;
                        OpenGameWindow(true);
                    });

                    StartTunnelAsync();
                }
                catch (Exception ex)
                {
                    UpdateUiError("Lỗi khởi động: " + ex.Message);
                }
            });
        }

        private void StartTunnelAsync()
        {
            ThreadPool.QueueUserWorkItem(delegate
            {
                if (_isClosing) return;

                StopTunnelProcess();
                _publicUrl = "";
                PostPublicUrlToServer(_port, "");

                SafeUi(delegate
                {
                    _copyPublicBtn.Enabled = false;
                    _retryTunnelBtn.Enabled = false;
                    _tunnelStatusLabel.ForeColor = Color.FromArgb(56, 189, 248);
                    _tunnelStatusLabel.Text = "Đang tạo Link Online công khai (Cloudflare Tunnel)...";
                    _publicUrlBox.Text = "Đang kết nối Cloudflare Tunnel...";
                });

                string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                string cfExe = Path.Combine(baseDir, "tools", "cloudflared.exe");
                if (!File.Exists(cfExe))
                {
                    cfExe = "cloudflared";
                }

                string foundUrl = null;

                // Try Cloudflare Quick Tunnel (up to 2 attempts in case of transient 429)
                for (int attempt = 1; attempt <= 2 && string.IsNullOrEmpty(foundUrl) && !_isClosing; attempt++)
                {
                    if (attempt > 1)
                    {
                        SafeUi(delegate
                        {
                            _tunnelStatusLabel.Text = "Cloudflare đang bận, thử lại lần 2...";
                        });
                        Thread.Sleep(2500);
                    }

                    string cfArgs = "tunnel --url http://127.0.0.1:" + _port + " --no-autoupdate";
                    foundUrl = LaunchTunnelAndCaptureUrl(cfExe, cfArgs, CloudflareUrlRegex, 14000);
                }

                // Automatic fallback to localhost.run via built-in Windows OpenSSH
                if (string.IsNullOrEmpty(foundUrl) && !_isClosing)
                {
                    SafeUi(delegate
                    {
                        _tunnelStatusLabel.ForeColor = Color.FromArgb(251, 191, 36);
                        _tunnelStatusLabel.Text = "Cloudflare đang giới hạn 429 — tự chuyển sang localhost.run...";
                        _publicUrlBox.Text = "Đang kết nối localhost.run...";
                    });

                    string sshArgs = "-o StrictHostKeyChecking=no -o UserKnownHostsFile=NUL -o ServerAliveInterval=30 -o ExitOnForwardFailure=yes -R 80:127.0.0.1:" + _port + " nokey@localhost.run";
                    foundUrl = LaunchTunnelAndCaptureUrl("ssh", sshArgs, LocalhostRunUrlRegex, 14000);
                }

                if (_isClosing) return;

                if (!string.IsNullOrEmpty(foundUrl))
                {
                    _publicUrl = foundUrl;
                    PostPublicUrlToServer(_port, foundUrl);

                    SafeUi(delegate
                    {
                        _publicUrlBox.Text = foundUrl;
                        _copyPublicBtn.Enabled = true;
                        _retryTunnelBtn.Enabled = true;
                        CopyToClipboardSafe(foundUrl);
                        _tunnelStatusLabel.ForeColor = Color.FromArgb(52, 211, 153);
                        _tunnelStatusLabel.Text = "Đã tự copy Link Online! Chỉ cần bấm Ctrl+V gửi cho tất cả mọi người!";
                    });
                }
                else
                {
                    SafeUi(delegate
                    {
                        _retryTunnelBtn.Enabled = true;
                        _tunnelStatusLabel.ForeColor = Color.FromArgb(251, 113, 133);
                        _tunnelStatusLabel.Text = "Chưa tạo được Link Online. Hãy bấm 'Tạo lại Link Online' hoặc dùng Link LAN.";
                        _publicUrlBox.Text = _lanUrl;
                    });
                }
            });
        }

        private string LaunchTunnelAndCaptureUrl(string fileName, string arguments, Regex urlRegex, int timeoutMs)
        {
            StopTunnelProcess();
            var urlReadyEvent = new ManualResetEvent(false);
            string capturedUrl = null;
            Process proc = null;

            try
            {
                var psi = new ProcessStartInfo();
                psi.FileName = fileName;
                psi.Arguments = arguments;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;

                proc = new Process();
                proc.StartInfo = psi;
                proc.EnableRaisingEvents = true;

                DataReceivedEventHandler lineHandler = delegate(object s, DataReceivedEventArgs e)
                {
                    if (string.IsNullOrEmpty(e.Data)) return;
                    if (capturedUrl == null)
                    {
                        Match m = urlRegex.Match(e.Data);
                        if (m.Success)
                        {
                            capturedUrl = m.Value;
                            try { urlReadyEvent.Set(); } catch { }
                        }
                    }
                };

                proc.OutputDataReceived += lineHandler;
                proc.ErrorDataReceived += lineHandler;
                proc.Exited += delegate
                {
                    try { urlReadyEvent.Set(); } catch { }
                };

                if (!proc.Start())
                {
                    return null;
                }

                lock (_tunnelLock)
                {
                    _tunnelProcess = proc;
                }

                proc.BeginOutputReadLine();
                proc.BeginErrorReadLine();

                urlReadyEvent.WaitOne(timeoutMs);

                if (string.IsNullOrEmpty(capturedUrl))
                {
                    StopTunnelProcess();
                    return null;
                }

                return capturedUrl;
            }
            catch
            {
                StopTunnelProcess();
                return null;
            }
            finally
            {
                try { urlReadyEvent.Close(); } catch { }
            }
        }

        private void StopTunnelProcess()
        {
            lock (_tunnelLock)
            {
                KillProcessSafe(_tunnelProcess);
                _tunnelProcess = null;
            }
        }

        private static void PostPublicUrlToServer(int port, string url)
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + port + "/api/public-url");
                req.Method = "POST";
                req.ContentType = "application/json";
                req.Timeout = 2000;
                string payload = string.IsNullOrEmpty(url)
                    ? "{\"publicUrl\":null}"
                    : "{\"publicUrl\":\"" + url.Replace("\"", "") + "\"}";
                byte[] bytes = Encoding.UTF8.GetBytes(payload);
                req.ContentLength = bytes.Length;
                using (Stream st = req.GetRequestStream())
                {
                    st.Write(bytes, 0, bytes.Length);
                }
                using (var resp = (HttpWebResponse)req.GetResponse())
                {
                    // OK
                }
            }
            catch
            {
                // Non-fatal
            }
        }

        private void SafeUi(MethodInvoker action)
        {
            if (_isClosing || IsDisposed || !IsHandleCreated) return;
            try
            {
                BeginInvoke(action);
            }
            catch
            {
                // Ignore if form closed during invoke
            }
        }

        private static void CopyToClipboardSafe(string text)
        {
            try
            {
                Clipboard.SetText(text);
            }
            catch
            {
                // Clipboard can be briefly locked by another app
            }
        }

        private void UpdateUiError(string msg)
        {
            SafeUi(delegate
            {
                _statusLabel.ForeColor = Color.FromArgb(251, 113, 133);
                _statusLabel.Text = msg;
            });
        }

        private void OpenGameWindow(bool appMode)
        {
            try
            {
                if (appMode)
                {
                    string edge = FindBrowserExe(new[]
                    {
                        @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                        @"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
                        @"C:\Program Files\Google\Chrome\Application\chrome.exe",
                        @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
                    });

                    if (!string.IsNullOrEmpty(edge))
                    {
                        Process.Start(edge, "--app=" + _localUrl + " --window-size=1280,800");
                        return;
                    }
                }
                Process.Start(new ProcessStartInfo { FileName = _localUrl, UseShellExecute = true });
            }
            catch (Exception ex)
            {
                MessageBox.Show("Không thể mở cửa sổ game: " + ex.Message, "Ma Sói 3D", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        private static string FindBrowserExe(string[] paths)
        {
            foreach (string p in paths)
            {
                if (File.Exists(p)) return p;
            }
            return null;
        }

        private static int FindFreePort(int startPort, int endPort)
        {
            for (int p = startPort; p <= endPort; p++)
            {
                TcpListener listener = null;
                try
                {
                    listener = new TcpListener(IPAddress.Loopback, p);
                    listener.Start();
                    return p;
                }
                catch
                {
                    // Port busy, try next
                }
                finally
                {
                    if (listener != null) listener.Stop();
                }
            }
            return startPort;
        }

        private static bool WaitForServerHealth(int port, int timeoutMs)
        {
            var sw = Stopwatch.StartNew();
            string url = "http://127.0.0.1:" + port + "/health";
            while (sw.ElapsedMilliseconds < timeoutMs)
            {
                try
                {
                    var req = (HttpWebRequest)WebRequest.Create(url);
                    req.Timeout = 800;
                    using (var resp = (HttpWebResponse)req.GetResponse())
                    {
                        if (resp.StatusCode == HttpStatusCode.OK) return true;
                    }
                }
                catch
                {
                    Thread.Sleep(200);
                }
            }
            return false;
        }

        private static string GetLocalLanIp()
        {
            try
            {
                foreach (NetworkInterface ni in NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (ni.OperationalStatus != OperationalStatus.Up) continue;
                    if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
                    foreach (UnicastIPAddressInformation ip in ni.GetIPProperties().UnicastAddresses)
                    {
                        if (ip.Address.AddressFamily == AddressFamily.InterNetwork)
                        {
                            string s = ip.Address.ToString();
                            if (!s.StartsWith("169.254.")) return s;
                        }
                    }
                }
            }
            catch
            {
                // Fallback
            }
            return "127.0.0.1";
        }

        private static void KillProcessSafe(Process proc)
        {
            if (proc == null) return;
            try
            {
                if (!proc.HasExited)
                {
                    proc.Kill();
                    proc.WaitForExit(1500);
                }
            }
            catch
            {
                // Ignore cleanup errors
            }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            _isClosing = true;
            StopTunnelProcess();
            KillProcessSafe(_serverProcess);
            base.OnFormClosing(e);
        }

        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new LauncherForm());
        }
    }
}
