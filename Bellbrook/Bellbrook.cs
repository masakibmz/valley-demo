// Bellbrook · standalone offline launcher for Windows. No installer or admin privileges.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
[assembly: AssemblyTitle("铃溪谷")]
[assembly: AssemblyDescription("铃溪谷 · 微缩造景")]
[assembly: AssemblyProduct("Bellbrook")]
[assembly: AssemblyVersion("2.0.0.0")]
internal static class Bellbrook {
    private static string Browser() {
        var locations = new [] {
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)
        };
        foreach (var name in new [] { @"Google\Chrome\Application\chrome.exe", @"Microsoft\Edge\Application\msedge.exe" }) {
            foreach (var folder in locations) {
                if (String.IsNullOrEmpty(folder)) continue;
                var file = Path.Combine(folder,name);
                if (File.Exists(file)) return file;
            }
        }
        return null;
    }

    private static string Options(string profile) {
        return "--user-data-dir=\"" + profile + "\" --no-first-run --no-default-browser-check " +
               "--disable-background-networking --disable-sync --disable-component-update --no-pings " +
               "--force-high-performance-gpu --use-angle=d3d11 ";
    }

    internal static string Arguments(string html, string profile) {
        var url = new Uri(Path.GetFullPath(html)).AbsoluteUri;
        return Options(profile) + "--start-maximized --app=\"" + url + "\"";
    }

    // Exercise the packaged resource, browser discovery and local file URL
    // without writing to the player's profile. The caller supplies a NEW directory.
    private static int Check(string browser, string folder, string html) {
        if (browser == null) return 3;
        var snapshot = Path.Combine(folder, "Bellbrook.png");
        var args = Options(Path.Combine(folder, "Browser")) +
            "--headless=new --enable-gpu --window-size=1600,900 --virtual-time-budget=2100 " +
            "--screenshot=\"" + snapshot + "\" \"" + new Uri(html).AbsoluteUri + "\"";
        var start = new ProcessStartInfo(browser, args) {
            UseShellExecute = false, CreateNoWindow = true, WindowStyle = ProcessWindowStyle.Hidden
        };
        using (var proc = Process.Start(start)) {
            if (proc == null) return 4;
            if (!proc.WaitForExit(90000)) { proc.Kill(); return 5; }
            if (proc.ExitCode != 0 || !File.Exists(snapshot) ||
                new FileInfo(snapshot).Length < 100000) return 6;
        }
        return 0;
    }

    [STAThread]
    private static int Main(string[] args) {
        var check = args.Length > 0 && args[0] == "--check";
        try {
            var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Bellbrook");
            if (check) {
                if (args.Length != 2) return 2;
                folder = Path.GetFullPath(args[1]);
                if (Directory.Exists(folder) || File.Exists(folder)) return 2;
            }
            Directory.CreateDirectory(folder);
            var html = Path.Combine(folder,"Valley.html");
            using (var resource = Assembly.GetExecutingAssembly().GetManifestResourceStream("Valley.html")) {
                if (resource == null) throw new InvalidDataException("没有找到山谷资源。");
                using (var output = new FileStream(html, FileMode.Create, FileAccess.Write, FileShare.Read)) {
                    resource.CopyTo(output);
                }
            }
            var browser = Browser();
            if (check) return Check(browser, folder, html);
            if (browser == null) {
                Process.Start(new ProcessStartInfo(html) { UseShellExecute=true });
            } else {
                var profile=Path.Combine(folder,"Browser");
                Process.Start(new ProcessStartInfo(browser, Arguments(html,profile)) { UseShellExecute=false });
            }
            return 0;
        } catch(Exception ex) {
            if (check) return 1;
            MessageBox.Show("无法打开铃溪谷。也可以直接用新版 Chrome 或 Edge 打开随附的铃溪谷.html。\n\n"+ex.Message,
                            "铃溪谷",MessageBoxButtons.OK,MessageBoxIcon.Information);
            return 1;
        }
    }
}
