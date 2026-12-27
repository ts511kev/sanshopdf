// SanshoPDF.exe: a window around the viewer page, shown with the WebView2 runtime that is
// part of Windows 11. The page and the WebView2 SDK's DLLs are embedded in the program.
//
// Compiled with the C# compiler that comes with Windows, which knows C# 5 only:
// no string interpolation, no "?.", no expression-bodied members.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class Program
{
    /** Settings, the WebView2 profile and the unpacked loader DLL. */
    public static readonly string DataDir = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SanshoPDF");

    [STAThread]
    static void Main(string[] args)
    {
        AppDomain.CurrentDomain.AssemblyResolve += LoadEmbedded;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Run(args);
    }

    // Apart from Main, so that the WebView2 classes are looked up after LoadEmbedded is set.
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Run(string[] args)
    {
        Application.Run(new ViewerWindows(args));
    }

    static Assembly LoadEmbedded(object sender, ResolveEventArgs e)
    {
        byte[] dll = Resource(new AssemblyName(e.Name).Name + ".dll");
        return dll == null ? null : Assembly.Load(dll);
    }

    public static byte[] Resource(string name)
    {
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        {
            if (s == null) return null;
            var bytes = new byte[s.Length];
            for (int n = 0; n < bytes.Length; ) n += s.Read(bytes, n, bytes.Length - n);
            return bytes;
        }
    }

    public static string Text(string ja, string en)
    {
        return CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ja" ? ja : en;
    }
}

/** One window per PDF; the program ends with its last window. */
class ViewerWindows : ApplicationContext
{
    int open;

    public ViewerWindows(string[] args)
    {
        if (args.Length == 0) Show(new ViewerWindow(this, null));
        foreach (string path in args) Show(new ViewerWindow(this, path));
    }

    public void Show(ViewerWindow w)
    {
        open++;
        w.FormClosed += delegate { if (--open == 0) ExitThread(); };
        w.Show();
    }
}

class ViewerWindow : Form
{
    // Never looked up: requests to it are answered from the program (.example is reserved).
    const string Origin = "https://sanshopdf.example/";
    static readonly string SizeFile = Path.Combine(Program.DataDir, "window.txt");
    static Task<CoreWebView2Environment> environment;
    static byte[] page;

    readonly ViewerWindows windows;
    readonly string path;
    readonly bool child;
    readonly WebView2 view = new WebView2();
    bool closing;

    /** `path` is the PDF to open, or null for an empty window. */
    public ViewerWindow(ViewerWindows windows, string path) : this(windows, path, false) { }

    ViewerWindow(ViewerWindows windows, string path, bool child)
    {
        this.windows = windows;
        this.child = child;
        try { this.path = path == null ? null : Path.GetFullPath(path); }
        catch (Exception) { this.path = path; } // reported as missing below

        Text = "SanshoPDF";
        Icon = new Icon(new MemoryStream(Program.Resource("icon.ico")));
        StartPosition = FormStartPosition.WindowsDefaultLocation;
        RestoreSize();
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
        if (!child) Shown += async delegate { await Start(); };
    }

    static async Task<CoreWebView2Environment> CreateEnvironment()
    {
        // The loader is native code and has to be a file; one folder per version of it.
        byte[] dll = Program.Resource("WebView2Loader.dll");
        string dir = Path.Combine(Program.DataDir, "loader-" + typeof(CoreWebView2).Assembly.GetName().Version);
        string file = Path.Combine(dir, "WebView2Loader.dll");
        if (!File.Exists(file) || new FileInfo(file).Length != dll.Length)
        {
            Directory.CreateDirectory(dir);
            File.WriteAllBytes(file, dll);
        }
        CoreWebView2Environment.SetLoaderDllFolderPath(dir);
        // Crash reports stay on this computer instead of going to Microsoft.
        var options = new CoreWebView2EnvironmentOptions { IsCustomCrashReportingEnabled = true };
        return await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.DataDir, "WebView2"), options);
    }

    /** Makes the window ready. False if it had to be closed. */
    async Task<bool> Prepare()
    {
        string problem;
        try
        {
            if (environment == null) environment = CreateEnvironment();
            await view.EnsureCoreWebView2Async(await environment);
            Connect(view.CoreWebView2);
            return true;
        }
        catch (WebView2RuntimeNotFoundException)
        {
            problem = Program.Text(
                "表示に必要な Microsoft Edge WebView2 ランタイムが見つかりません。Microsoft のサイトから入手できます。",
                "The Microsoft Edge WebView2 Runtime, which SanshoPDF needs, was not found. It is available from Microsoft's website.");
        }
        catch (Exception e)
        {
            if (IsDisposed) return false; // closed while starting
            problem = Program.Text("起動できませんでした。", "SanshoPDF could not start.") + "\n\n" + e.Message;
        }
        MessageBox.Show(this, problem, "SanshoPDF", MessageBoxButtons.OK, MessageBoxIcon.Error);
        closing = true;
        Close();
        return false;
    }

    async Task Start()
    {
        if (path != null && !File.Exists(path))
        {
            MessageBox.Show(this, Program.Text("ファイルが見つかりません。", "The file was not found.") + "\n\n" + path,
                "SanshoPDF", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        if (await Prepare()) view.CoreWebView2.Navigate(Origin);
    }

    void Connect(CoreWebView2 core)
    {
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;
        core.Settings.IsPasswordAutosaveEnabled = false;
        // SmartScreen would send addresses to Microsoft; only the page in this program is ever shown.
        core.Settings.IsReputationCheckingRequired = false;

        core.AddWebResourceRequestedFilter(Origin + "*", CoreWebView2WebResourceContext.All);
        core.WebResourceRequested += Serve;
        core.WebMessageReceived += delegate(object s, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (IsOwn(e.Source) && e.TryGetWebMessageAsString() == "ready") SendFile();
        };
        core.DocumentTitleChanged += delegate
        {
            string title = core.DocumentTitle;
            Text = title == "" || title == "SanshoPDF" || title.StartsWith(Origin.Substring(8)) ? "SanshoPDF" : title + " - SanshoPDF";
        };
        core.NewWindowRequested += OpenWindow;
        core.WindowCloseRequested += delegate { Close(); };
        core.NavigationStarting += delegate(object s, CoreWebView2NavigationStartingEventArgs e)
        {
            if (IsOwn(e.Uri) || e.Uri == "about:blank") return;
            e.Cancel = true;
            OpenOutside(e.Uri);
        };
        core.PermissionRequested += delegate(object s, CoreWebView2PermissionRequestedEventArgs e)
        {
            // Files the reader opened or dropped here, when saving to them.
            if (IsOwn(e.Uri) && e.PermissionKind == CoreWebView2PermissionKind.FileReadWrite)
                e.State = CoreWebView2PermissionState.Allow;
        };
        core.ContextMenuRequested += TrimMenu;
    }

    static bool IsOwn(string uri)
    {
        return uri.StartsWith(Origin, StringComparison.OrdinalIgnoreCase);
    }

    void Serve(object sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        CoreWebView2Environment env = view.CoreWebView2.Environment;
        if (new Uri(e.Request.Uri).AbsolutePath != "/")
        {
            e.Response = env.CreateWebResourceResponse(null, 404, "Not Found", "");
            return;
        }
        if (page == null) page = Program.Resource("page.html");
        e.Response = env.CreateWebResourceResponse(new MemoryStream(page), 200, "OK",
            "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
    }

    /** Gives the page the PDF as a handle it may read and write without asking. */
    void SendFile()
    {
        if (path == null || !File.Exists(path)) return;
        CoreWebView2 core = view.CoreWebView2;
        object handle = core.Environment.CreateWebFileSystemFileHandle(path, CoreWebView2FileSystemHandlePermission.ReadWrite);
        core.PostWebMessageAsJson("{\"type\":\"open\"}", new List<object> { handle });
    }

    /** Previews opened in a window of their own; other addresses go to the browser. */
    async void OpenWindow(object sender, CoreWebView2NewWindowRequestedEventArgs e)
    {
        e.Handled = true;
        if (!IsOwn(e.Uri))
        {
            OpenOutside(e.Uri);
            return;
        }
        CoreWebView2Deferral deferral = e.GetDeferral();
        try
        {
            var w = new ViewerWindow(windows, null, true);
            if (e.WindowFeatures.HasSize)
            {
                double scale = DeviceDpi / 96.0;
                w.WindowState = FormWindowState.Normal;
                w.ClientSize = new Size((int)(e.WindowFeatures.Width * scale), (int)(e.WindowFeatures.Height * scale));
            }
            windows.Show(w);
            if (await w.Prepare()) e.NewWindow = w.view.CoreWebView2;
        }
        finally { deferral.Complete(); }
    }

    static void OpenOutside(string uri)
    {
        // Links in a PDF: only what a browser or mail program handles, never files or programs.
        Uri u;
        if (!Uri.TryCreate(uri, UriKind.Absolute, out u)) return;
        if (u.Scheme != "http" && u.Scheme != "https" && u.Scheme != "mailto") return;
        try { Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); }
        catch (System.ComponentModel.Win32Exception) { } // no program for it, or cancelled
    }

    /** Keeps the editing entries of the browser's menu; the rest is about web pages. */
    static void TrimMenu(object sender, CoreWebView2ContextMenuRequestedEventArgs e)
    {
        var keep = new HashSet<string> { "undo", "redo", "cut", "copy", "paste", "pasteAndMatchStyle", "selectAll", "copyLinkLocation" };
        IList<CoreWebView2ContextMenuItem> items = e.MenuItems;
        for (int i = items.Count - 1; i >= 0; i--)
            if (!keep.Contains(items[i].Name)) items.RemoveAt(i);
        if (items.Count == 0) e.Handled = true;
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        base.OnFormClosing(e);
        if (closing || e.CloseReason == CloseReason.WindowsShutDown || view.CoreWebView2 == null)
        {
            SaveSize();
            return;
        }
        e.Cancel = true;
        AskAndClose();
    }

    async void AskAndClose()
    {
        // A page that does not answer is asked about too.
        Task<string> unsaved = view.CoreWebView2.ExecuteScriptAsync("globalThis.__spUnsaved?.() === true");
        bool answered = await Task.WhenAny(unsaved, Task.Delay(3000)) == unsaved;
        if (IsDisposed || closing) return;
        if (!answered || unsaved.IsFaulted || unsaved.Result != "false")
        {
            DialogResult r = MessageBox.Show(this,
                Program.Text("保存していない注釈があるかもしれません。保存せずに閉じますか？", "There may be unsaved annotations. Close without saving?"),
                "SanshoPDF", MessageBoxButtons.OKCancel, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2);
            if (r != DialogResult.OK || IsDisposed) return;
        }
        closing = true;
        Close();
    }

    // The size of the last closed window is used for the next one: "width height maximized",
    // in units of 1/96 inch.
    void RestoreSize()
    {
        double scale = DeviceDpi / 96.0;
        int w = 1100, h = 850;
        bool max = false;
        try
        {
            string[] v = File.ReadAllText(SizeFile).Split(' ');
            w = int.Parse(v[0], CultureInfo.InvariantCulture);
            h = int.Parse(v[1], CultureInfo.InvariantCulture);
            max = v[2] == "1";
        }
        catch (Exception) { } // first start, or an unreadable file
        Rectangle area = Screen.PrimaryScreen.WorkingArea;
        Size = new Size(Math.Min(Math.Max((int)(w * scale), 400), area.Width), Math.Min(Math.Max((int)(h * scale), 300), area.Height));
        if (max && !child) WindowState = FormWindowState.Maximized;
    }

    void SaveSize()
    {
        if (child) return;
        double scale = DeviceDpi / 96.0;
        Size s = WindowState == FormWindowState.Normal ? Size : RestoreBounds.Size;
        try
        {
            Directory.CreateDirectory(Program.DataDir);
            File.WriteAllText(SizeFile, string.Format(CultureInfo.InvariantCulture, "{0} {1} {2}",
                (int)(s.Width / scale), (int)(s.Height / scale), WindowState == FormWindowState.Maximized ? 1 : 0));
        }
        catch (Exception) { } // not worth a message
    }

    [StructLayout(LayoutKind.Sequential)]
    struct Rect { public int Left, Top, Right, Bottom; }

    protected override void WndProc(ref Message m)
    {
        const int WM_DPICHANGED = 0x02E0;
        if (m.Msg == WM_DPICHANGED)
        {
            // Moved to a screen with another scale: take the size Windows suggests.
            var r = (Rect)Marshal.PtrToStructure(m.LParam, typeof(Rect));
            Bounds = Rectangle.FromLTRB(r.Left, r.Top, r.Right, r.Bottom);
        }
        base.WndProc(ref m);
    }
}
