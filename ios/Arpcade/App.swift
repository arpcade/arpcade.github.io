// ARPCADE on iPhone and iPad. The game is the same files the website and the Android app use, carried inside this app
// (no internet needed), kept up to date from the website by itself (LiveUpdate), and shown in a web view. A connected controller's buttons and sticks are handed straight to the game.
import UIKit
import WebKit
import AVFoundation
import GameController

/* DEVELOPMENT BUILDS ONLY (Zac 12-16: the finished app is like Cosmic Creatures — it sends and receives nothing; fixes come as new builds through
   the store). A store build is made with ARP_LIVE_UPDATE=NO: then `enabled` is false, nothing below ever runs, and the app never opens a connection.
   LIVE UPDATES (Zac 12-15: "as long as you can keep updating the app as we keep working without it plugged in"). Every launch the app
   quietly asks the website for its release list (sw.js: VERSION + FILES). If it is a newer version, every file is downloaded into a fresh
   folder; only when ALL of them arrived is that folder swapped in, and the next launch plays it. No internet, a slow line or a half
   download: nothing changes, the app keeps playing what it has (and the copy built into the app is always there underneath). */
enum LiveUpdate {
    static let enabled = (Bundle.main.infoDictionary?["ArpLiveUpdate"] as? String) == "YES"
    static let site = URL(string: "https://arpcade.github.io/")!
    static var docs: URL { FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("arpcade", isDirectory: true) }
    static var live: URL { docs.appendingPathComponent("www", isDirectory: true) }
    /// the folder the game plays from: the downloaded release if one is complete, else the copy inside the app
    /// "arpcade-2.24.5" / "2.24.5" → [2, 24, 5], so two versions can be compared
    static func parts(_ v: String) -> [Int] { v.replacingOccurrences(of: "arpcade-", with: "").split(separator: ".").map { Int($0) ?? 0 } }
    static var root: URL {
        if !enabled { return Bundle.main.resourceURL!.appendingPathComponent("www").standardizedFileURL }   // a store build plays only what is inside it
        let fm = FileManager.default, have = UserDefaults.standard.string(forKey: "liveVersion") ?? "", built = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0"
        // the downloaded copy is used only if it is newer than the one built into the app (a fresh install never loses to an old download)
        // (Build 78) STRICTLY newer, as on Android: the same number used to count, so a download of release N went on hiding the files of an app N installed after it
        if fm.fileExists(atPath: live.appendingPathComponent("index.html").path) && fm.fileExists(atPath: live.appendingPathComponent("js/main.js").path)
            && parts(built).lexicographicallyPrecedes(parts(have)) { return live.standardizedFileURL }
        return Bundle.main.resourceURL!.appendingPathComponent("www").standardizedFileURL
    }
    static var busy = false
    /// fetch a newer release if there is one; `ready` runs (on the main thread) once a complete new release is in place
    static func check(ready: (() -> Void)? = nil) {
        if !enabled || busy { return }; busy = true
        var req = URLRequest(url: site.appendingPathComponent("sw.js")); req.cachePolicy = .reloadIgnoringLocalCacheData; req.timeoutInterval = 15
        URLSession.shared.dataTask(with: req) { data, resp, _ in
            guard let data, (resp as? HTTPURLResponse)?.statusCode == 200, let text = String(data: data, encoding: .utf8),
                  let version = text.firstMatch(#"VERSION = '([^']+)'"#), let list = text.firstMatch(#"FILES = \[([^\]]+)\]"#) else { busy = false; return }
            let built = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0"
            if UserDefaults.standard.string(forKey: "liveVersion") == version { if !parts(built).lexicographicallyPrecedes(parts(version)) { try? FileManager.default.removeItem(at: live) }; busy = false; return }   // (Build 78) a download this build has caught up with is cleared away
            // the website holds the release already built into this app (a fresh install): nothing to fetch (the Nova stalled mid-intro doing it, 12-16)
            if !parts(built).lexicographicallyPrecedes(parts(version)) { UserDefaults.standard.set(version, forKey: "liveVersion"); try? FileManager.default.removeItem(at: live); busy = false; return }
            let files = list.matches(#"'([^']+)'"#).filter { $0 != "./" }
            // a file name is plain letters, digits, dots, dashes and folders — nothing that could climb out of the folder it is saved into
            guard files.allSatisfy({ $0.range(of: #"^[A-Za-z0-9._/-]+$"#, options: .regularExpression) != nil && !$0.contains("..") && !$0.hasPrefix("/") }) else { busy = false; return }
            let fm = FileManager.default
            // stage folders left behind by a download that was cut short are cleared away; the downloaded copy is not sent to iCloud backups (it can always be fetched again)
            if let old = try? fm.contentsOfDirectory(at: docs, includingPropertiesForKeys: nil) { for u in old where u.lastPathComponent.hasPrefix("stage-") { try? fm.removeItem(at: u) } }
            let stage = docs.appendingPathComponent("stage-\(UUID().uuidString)", isDirectory: true)
            try? fm.createDirectory(at: stage, withIntermediateDirectories: true)
            var home = docs; var keepLocal = URLResourceValues(); keepLocal.isExcludedFromBackup = true; try? home.setResourceValues(keepLocal)
            let group = DispatchGroup(), lock = NSLock(); var ok = true
            for f in files {
                group.enter()
                var r = URLRequest(url: site.appendingPathComponent(f)); r.cachePolicy = .reloadIgnoringLocalCacheData; r.timeoutInterval = 60
                URLSession.shared.dataTask(with: r) { d, rs, _ in
                    defer { group.leave() }
                    guard let d, (rs as? HTTPURLResponse)?.statusCode == 200 else { lock.lock(); ok = false; lock.unlock(); return }
                    let dest = stage.appendingPathComponent(f); try? fm.createDirectory(at: dest.deletingLastPathComponent(), withIntermediateDirectories: true)
                    if (try? d.write(to: dest)) == nil { lock.lock(); ok = false; lock.unlock() }
                }.resume()
            }
            group.notify(queue: .global()) {
                defer { busy = false }
                // complete, and the game file IS the release that was announced (a site caught between two releases is not saved as either)
                let game = (try? String(contentsOf: stage.appendingPathComponent("js/main.js"), encoding: .utf8)) ?? ""
                guard ok, fm.fileExists(atPath: stage.appendingPathComponent("index.html").path), game.contains("VERSION = '\(version.replacingOccurrences(of: "arpcade-", with: ""))'") else { try? fm.removeItem(at: stage); return }
                try? fm.removeItem(at: live); if (try? fm.moveItem(at: stage, to: live)) != nil { UserDefaults.standard.set(version, forKey: "liveVersion"); DispatchQueue.main.async { ready?() } }
            }
        }.resume()
    }
}
extension String {
    func firstMatch(_ p: String) -> String? { matches(p).first }
    func matches(_ p: String) -> [String] {
        guard let re = try? NSRegularExpression(pattern: p) else { return [] }
        return re.matches(in: self, range: NSRange(startIndex..., in: self)).compactMap { m in m.numberOfRanges > 1 ? Range(m.range(at: 1), in: self).map { String(self[$0]) } : nil }
    }
}

/// Serves the game's files from inside the app under one fixed address, so its saved settings always belong to the same place.
final class BundleFiles: NSObject, WKURLSchemeHandler {
    private var root: URL { LiveUpdate.root }   // looked up on every request, so a release that lands while the app is open is served at once
    private static let types = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "json": "application/json",
                                "webmanifest": "application/manifest+json", "svg": "image/svg+xml", "png": "image/png", "jpg": "image/jpeg"]
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { task.didFailWithError(URLError(.badURL)); return }
        let path = (url.path.isEmpty || url.path == "/") ? "/index.html" : url.path
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.path), let data = try? Data(contentsOf: file) else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
        let type = BundleFiles.types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        let head = ["Content-Type": type, "Content-Length": String(data.count), "Cache-Control": "no-cache"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: head)!)
        task.didReceive(data); task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class GameViewController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    private var web: WKWebView!
    private var held = [ObjectIdentifier: [Int: Bool]](), sent = [Int: Bool]()   // which pad positions each controller holds, and what the game was last told, so only changes are sent
    /* (Build 78) one table for every controller let one controller let go of another's buttons (a second pad's drift released a held punch), and a lost
       controller's button stayed down while the other pad rested. Now the game hears a button down while ANY controller holds it, and the sticks of
       the controller leaned furthest; a controller that leaves lets go of everything (as on Android). After that, a button still down on the pad that
       stayed is pressed again at its next change */
    private var sticks = [ObjectIdentifier: [Float]](), sentSticks = [Float]()
    private var hasPad: Bool { !GCController.controllers().isEmpty }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    /* (Build 65: the view is something you select, and a phone starts on the drawn handheld): on a phone the
       view is picked, never tilted — THE HANDHELD holds the phone upright, VISUAL's FULL SCREEN holds it on its side (the horizontal mode, its controls
       either side of the screen). The game says which is showing (arpView). An iPad turns any way. */
    private var viewFull = false
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        UIDevice.current.userInterfaceIdiom == .pad ? .all : viewFull ? .landscape : .portrait
    }

    /* EXPORT: the game sends its files (an audio loop, a MIDI file) as base64; they are written to a temporary folder and offered through the
       share sheet — AirDrop, Files, Mail, any app that takes audio. */
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "arpView" {   // the game's view changed: THE HANDHELD (upright) or FULL SCREEN (on its side)
            let full = (message.body as? String) == "full"; if full == viewFull { return }; viewFull = full
            if #available(iOS 16.0, *) { setNeedsUpdateOfSupportedInterfaceOrientations() } else { UIViewController.attemptRotationToDeviceOrientation() }
            return }
        guard message.name == "arpExport", let body = message.body as? [String: Any], let files = body["files"] as? [[String: Any]] else { return }
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("arpcade-export", isDirectory: true)
        try? FileManager.default.removeItem(at: dir); try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        var urls = [URL]()
        for f in files { guard let name = f["name"] as? String, let b64 = f["b64"] as? String, let data = Data(base64Encoded: b64) else { continue }
            let url = dir.appendingPathComponent((name as NSString).lastPathComponent); if (try? data.write(to: url)) != nil { urls.append(url) } }
        guard !urls.isEmpty else { return }
        let sheet = UIActivityViewController(activityItems: urls, applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        present(sheet, animated: true)
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)   // an instrument plays even with the ring switch off
        try? AVAudioSession.sharedInstance().setActive(true)
        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []                              // sound starts from a button press, no screen tap needed
        cfg.setURLSchemeHandler(BundleFiles(), forURLScheme: "arpcade")
        // (Build 69) the owner's build (LOCK IN passes ARP_OWNER=YES) tells the game before it loads, from here and not from the web files that update from the site; never without live updates, which a store build never has
        if LiveUpdate.enabled && (Bundle.main.infoDictionary?["ArpOwner"] as? String) == "YES" { cfg.userContentController.addUserScript(WKUserScript(source: "window.ARP_OWNER = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
        cfg.userContentController.add(self, name: "arpExport")                          // EXPORT hands its files to the share sheet
        cfg.userContentController.add(self, name: "arpView")                            // (Build 65) which view is showing: upright, or on its side
        web = WKWebView(frame: view.bounds, configuration: cfg)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false; web.backgroundColor = .black; web.scrollView.backgroundColor = .black
        web.scrollView.bounces = false; web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }                       // test builds only: lets Safari on the Mac look inside
        #endif
        web.navigationDelegate = self
        view.addSubview(web)
        web.load(URLRequest(url: URL(string: "arpcade://app/index.html?ios")!))
        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(padsChanged), name: .GCControllerDidConnect, object: nil)
        nc.addObserver(self, selector: #selector(padLost), name: .GCControllerDidDisconnect, object: nil)
        nc.addObserver(self, selector: #selector(away), name: UIApplication.willResignActiveNotification, object: nil)   // (Build 65) silent the moment it starts to leave
        nc.addObserver(self, selector: #selector(back), name: UIApplication.didBecomeActiveNotification, object: nil)
        nc.addObserver(self, selector: #selector(checkForUpdate), name: UIApplication.willEnterForegroundNotification, object: nil)   // back from the background: look again
        checkForUpdate()
        padsChanged()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { padsChanged() }
    /* A new release has landed (2.24.5, Zac 12-15: "I did close the app all the way and reopen it and I didn't notice the updates"): if the game is
       still on its title (nothing is playing), it reloads into the new one straight away; if it is playing, the new one waits for the next open. */
    @objc private func checkForUpdate() { LiveUpdate.check { [weak self] in self?.reloadIfIdle() } }
    // (only while it waits for the first press or rests on the title — never in the middle of the launch animation, never while playing)
    private func reloadIfIdle() { web.evaluateJavaScript("(!window.ARP||!ARP.game)?'idle':(ARP.game.S.screen==='boot'&&ARP.game.S.boot.phase==='wait'?'idle':'busy')") { [weak self] r, _ in if (r as? String) == "idle" { self?.web.reload() } } }
    // the game never leaves its own files: any other address is simply not opened
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) { decisionHandler(navigationAction.request.url?.scheme == "arpcade" ? .allow : .cancel) }

    private func js(_ code: String) { web.evaluateJavaScript("window.ARP&&ARP.native&&" + code, completionHandler: nil) }
    @objc private func letGo() { held.removeAll(); sent.removeAll(); sticks.removeAll(); sentSticks = []; js("ARP.native.reset()") }      // nothing stays held while the app is in the background
    @objc private func padLost() { letGo(); padsChanged() }   // (Build 78) a controller left: everything is let go
    /* (Build 65, Zac 12-18: "closing the app still ends with a big square tone buzz") the game goes silent the moment the app starts to leave the
       screen, before iOS freezes it with the last sound still in the speaker; and comes back up if it never left (Control Center, a banner) */
    @objc private func away() { held.removeAll(); sent.removeAll(); sticks.removeAll(); sentSticks = []; js("(ARP.native.away?ARP.native.away():ARP.native.reset())") }
    @objc private func back() { js("ARP.native.back&&ARP.native.back()") }

    /// One button position (the same numbering the web's standard gamepad uses) went down or up.
    private func button(_ c: ObjectIdentifier, _ i: Int, _ on: Bool) { held[c, default: [:]][i] = on; let any = held.values.contains { $0[i] == true }; if sent[i] != any { sent[i] = any; js("ARP.native.button(\(i),\(any))") } }
    /// (Build 78) a controller's sticks: each stick as the controller that leans it furthest
    private func lean(_ c: ObjectIdentifier, _ v: [Float]) { sticks[c] = v; let all = Array(sticks.values), far = { (a: Int) in all.max { hypot($0[a], $0[a + 1]) < hypot($1[a], $1[a + 1]) } ?? v }, l = far(0), r = far(2), m = [l[0], l[1], r[2], r[3]]
        if m != sentSticks { sentSticks = m; js("ARP.native.axes(\(m[0]),\(m[1]),\(m[2]),\(m[3]))") } }

    @objc private func padsChanged() {
        if #available(iOS 16.0, *) { setNeedsUpdateOfSupportedInterfaceOrientations() }
        // with a controller: the screen alone, like a console — unless VISUAL was picked by hand in the menu (Build 62: the game decides, ARP.game.padView)
        web.evaluateJavaScript("window.ARP&&ARP.game&&ARP.game.padView?ARP.game.padView(\(hasPad)):document.body.classList.toggle('full', \(hasPad))", completionHandler: nil)
        if !hasPad { letGo(); return }
        for c in GCController.controllers() {
            guard let p = c.extendedGamepad else { continue }
            /* (Build 62) the game is told what the controller is and where its A is printed — Apple numbers buttonA by its LETTER for every brand,
               so the letters are always right; this only names it on MENU › BUTTONS */
            let cat = c.productCategory.lowercased(), print = (cat.contains("xbox") || cat.contains("dualshock") || cat.contains("dualsense")) ? "bottom" : (cat.contains("switch") || cat.contains("joy-con") || cat.contains("nintendo")) ? "right" : ""
            let name = String((c.vendorName ?? c.productCategory).unicodeScalars.filter { CharacterSet.alphanumerics.contains($0) || $0 == " " || $0 == "-" }).prefix(40)
            js("ARP.native.pad&&ARP.native.pad('\(print)','\(name)')")
            let id = ObjectIdentifier(c)   // (Build 78) whose buttons these are
            p.valueChangedHandler = { [weak self] pad, _ in
                guard let s = self else { return }
                s.button(id, 0, pad.buttonA.isPressed); s.button(id, 1, pad.buttonB.isPressed); s.button(id, 2, pad.buttonX.isPressed); s.button(id, 3, pad.buttonY.isPressed)
                s.button(id, 4, pad.leftShoulder.isPressed); s.button(id, 5, pad.rightShoulder.isPressed)
                s.button(id, 6, pad.leftTrigger.value > 0.5); s.button(id, 7, pad.rightTrigger.value > 0.5)
                s.button(id, 8, pad.buttonOptions?.isPressed ?? false); s.button(id, 9, pad.buttonMenu.isPressed)
                s.button(id, 12, pad.dpad.up.isPressed); s.button(id, 13, pad.dpad.down.isPressed); s.button(id, 14, pad.dpad.left.isPressed); s.button(id, 15, pad.dpad.right.isPressed)
                s.button(id, 16, (pad.buttonHome?.isPressed ?? false) || ((pad as? GCXboxGamepad)?.buttonShare?.isPressed ?? false) || ((pad as? GCDualSenseGamepad)?.touchpadButton.isPressed ?? false) || ((pad as? GCDualShockGamepad)?.touchpadButton?.isPressed ?? false))
                s.button(id, 10, pad.leftThumbstickButton?.isPressed ?? false); s.button(id, 11, pad.rightThumbstickButton?.isPressed ?? false)   // (Build 62) a stick click rolls the randomizer when no rack is held
                let l = pad.leftThumbstick, r = pad.rightThumbstick   // the game expects "down" as positive, like the web does
                s.lean(id, [l.xAxis.value, -l.yAxis.value, r.xAxis.value, -r.yAxis.value])
            }
        }
    }
}

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        application.isIdleTimerDisabled = true                                          // an instrument mustn't dim while it plays
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = GameViewController(); w.backgroundColor = .black; w.makeKeyAndVisible(); window = w
        return true
    }
}
