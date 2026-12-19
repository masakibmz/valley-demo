// Bellbrook · standalone offline launcher for Windows. No installer or admin privileges.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
[assembly: AssemblyTitle("铃溪谷")]
[assembly: AssemblyDescription("铃溪谷 · 微缩造景")]
[assembly: AssemblyProduct("Bellbrook")]
[assembly: AssemblyVersion("1.0.0.0")]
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

    internal static string Arguments(string html, string profile) {
        var url = new Uri(Path.GetFullPath(html)).AbsoluteUri;
        return "--user-data-dir=\"" + profile + "\" --no-first-run --no-default-browser-check " +
               "--force-high-performance-gpu --use-angle=d3d11 --start-maximized --app=\"" + url + "\"";
    }

    [STAThread]
    private static int Main() {
        try {
            var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Bellbrook");
            Directory.CreateDirectory(folder);
            var html = Path.Combine(folder,"Valley.html");
            using (var resource = Assembly.GetExecutingAssembly().GetManifestResourceStream("Valley.html")) {
                if (resource == null) throw new InvalidDataException("没有找到山谷资源。");
                using (var output = new FileStream(html, FileMode.Create, FileAccess.Write, FileShare.Read)) {
                    resource.CopyTo(output);
                }
            }
            var browser = Browser();
            if (browser == null) {
                Process.Start(new ProcessStartInfo(html) { UseShellExecute=true });
            } else {
                var profile=Path.Combine(folder,"Browser");
                Process.Start(new ProcessStartInfo(browser, Arguments(html,profile)) { UseShellExecute=false });
            }
            return 0;
        } catch(Exception ex) {
            MessageBox.Show("无法打开铃溪谷。也可以直接用新版 Chrome 或 Edge 打开随附的铃溪谷.html。\n\n"+ex.Message,
                            "铃溪谷",MessageBoxButtons.OK,MessageBoxIcon.Information);
            return 1;
        }
    }
}
