package io.github.arpcade;

import android.app.Activity;
import android.os.Bundle;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.util.Log;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.content.SharedPreferences;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/* ARPCADE on Android handhelds: the game runs from the files inside this app (no internet needed), kept up to date from the website by
   itself (see LIVE UPDATES below).
   The handheld's buttons and sticks are passed straight to the game, so it never depends on the browser's gamepad support. */
public class MainActivity extends Activity {
    private WebView web;
    /* A PHONE IS THE HANDHELD (the app looks exactly as the website does on a phone). A device with its own buttons
       (a gaming handheld) shows the game's screen alone, as before. A device without them — a phone — shows the drawn handheld, upright,
       its buttons under your thumbs, exactly as the website does on a phone; connect a controller and it turns into the screen alone, like a console. */
    private boolean phone = false, padNow = false;
    private boolean hasPad() {
        for (int id : InputDevice.getDeviceIds()) { InputDevice d = InputDevice.getDevice(id); if (d == null || d.isVirtual()) continue; int s = d.getSources();
            boolean pad = (s & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD, stick = (s & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
            if ((pad || stick) && d.hasKeys(KeyEvent.KEYCODE_BUTTON_A)[0]) return true; }   // (it must really have face buttons: some phones list a sensor as a "joystick")
        return false;
    }
    private boolean hasBuiltInPad() {   // (Build 62) the device's own controls, not a pad that happens to be connected
        for (int id : InputDevice.getDeviceIds()) { InputDevice d = InputDevice.getDevice(id); if (d == null || d.isVirtual()) continue; int s = d.getSources();
            if ((s & InputDevice.SOURCE_GAMEPAD) != InputDevice.SOURCE_GAMEPAD || !d.hasKeys(KeyEvent.KEYCODE_BUTTON_A)[0]) continue;
            if (android.os.Build.VERSION.SDK_INT < 29 || !d.isExternal()) return true; }
        return false;
    }
    /* (Build 62 fix: no drawn handheld on a real one) a gaming handheld often wires its own controls in over USB, so Android calls
       them EXTERNAL (on one such device they show up as an external wireless controller). So a device is a handheld when its controls are built in,
       OR when it has a controller and its maker or model is a known gaming handheld. A phone with a controller still starts as the drawn handheld. */
    private static final java.util.regex.Pattern HANDHELD = java.util.regex.Pattern.compile("retroid|moorechip|\\bayn\\b|odin|anbernic|mangmi|air ?x|ayaneo|\\bgpd\\b|g cloud|razer edge|powkiddy|trimui|\\bthor\\b|miyoo|\\brg[ _]?(\\d{2,3}|cube|ds\\b|slide|rotate|vita)");   // (Build 83) an Anbernic can name its maker "QUALCOMM" and its brand "qti": known by its model, RG 47G1
    private boolean isHandheld() { String id = (android.os.Build.MANUFACTURER + " " + android.os.Build.BRAND + " " + android.os.Build.MODEL + " " + android.os.Build.DEVICE + " " + android.os.Build.PRODUCT).toLowerCase(java.util.Locale.ROOT);
        return hasBuiltInPad() || (hasPad() && HANDHELD.matcher(id).find()); }
    private void applyPad() {   // a controller came or went (phones only): the screen alone and on its side with one, the handheld upright without
        boolean pad = hasPad(); if (!phone || pad == padNow || web == null) return; padNow = pad;
        orient();
        web.evaluateJavascript("window.ARP&&ARP.game&&ARP.game.padView?ARP.game.padView(" + pad + "):document.body.classList.toggle('full'," + pad + ")", null); if (!pad) js("ARP.native.reset()");   // (Build 62) unless VISUAL was picked by hand
    }
    /* A STORE BUILD NEEDS NO CONNECTION (Zac 12-16: like Cosmic Creatures — nothing sent, nothing received; fixes come as new builds through the store).
       ./build.sh store leaves the internet permission out of the app altogether, so the system itself guarantees it; LIVE UPDATES below then never run. */
    private boolean ownerOn() { return Owner.ON && (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0 && live(); }   // (Build 69) a store build is neither inspectable nor connected: it can never be the owner's
    private boolean handheldBuild() { return (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0 && live(); }   // (Build 78) the owner's or the plain build: inspectable and connected, as no store build is
    private boolean live() { return getPackageManager().checkPermission(android.Manifest.permission.INTERNET, getPackageName()) == android.content.pm.PackageManager.PERMISSION_GRANTED; }
    /* (Build 65: the view is something you select, and a phone starts on the drawn handheld): on a phone the
       view is picked, never tilted — THE HANDHELD holds the phone upright, VISUAL's FULL SCREEN holds it on its side (the horizontal mode, its controls
       either side of the screen, or a controller). The game says which view is showing (ArpNative.view); a gaming handheld keeps its landscape. */
    private boolean viewFull = false;
    private void orient() { if (!phone) return; setRequestedOrientation(viewFull ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT); }
    private float hatX = 0, hatY = 0;
    private boolean trigL = false, trigR = false;
    /* WHICH AXES ARE THE RIGHT STICK (Build 67 audit). By the system's own convention a pad sends its right stick on Z / RZ and its triggers on
       LTRIGGER / RTRIGGER or BRAKE / GAS. A pad the system has no layout for can arrive the other way round: the right stick on RX / RY and the
       triggers on Z / RZ, resting at -1. Read as a stick, that is a stick held hard in one corner: it took over every held rack. So a pad that has
       all four of those axes and no trigger axis of its own is judged by the first clear look at it: Z and RZ both at the bottom of their travel =
       the triggers (the stick is RX / RY); both near the middle = the stick. Until one of the two is seen, its right stick rests.
       Every pad with a trigger axis of its own, or without RX / RY, is read exactly as before. 1 = stick on Z / RZ · 2 = on RX / RY · 0 = not judged yet */
    private final android.util.SparseIntArray stickOn = new android.util.SparseIntArray();
    static int judgeStick(boolean hasZRz, boolean hasRxRy, boolean hasTrigger, float z, float rz) {
        if (!hasZRz || !hasRxRy || hasTrigger) return 1;
        return z <= -.85f && rz <= -.85f ? 2 : Math.abs(z) < .5f && Math.abs(rz) < .5f ? 1 : 0;
    }
    private static boolean hasAxis(InputDevice d, int axis) { return d.getMotionRange(axis) != null; }
    private int rightStick(MotionEvent e) {
        int id = e.getDeviceId(), k = stickOn.get(id, 0); if (k != 0) return k; InputDevice d = e.getDevice(); if (d == null) return 1;
        k = judgeStick(hasAxis(d, MotionEvent.AXIS_Z) && hasAxis(d, MotionEvent.AXIS_RZ), hasAxis(d, MotionEvent.AXIS_RX) && hasAxis(d, MotionEvent.AXIS_RY),
            hasAxis(d, MotionEvent.AXIS_LTRIGGER) || hasAxis(d, MotionEvent.AXIS_RTRIGGER) || hasAxis(d, MotionEvent.AXIS_BRAKE) || hasAxis(d, MotionEvent.AXIS_GAS),
            e.getAxisValue(MotionEvent.AXIS_Z), e.getAxisValue(MotionEvent.AXIS_RZ));
        if (k != 0) { stickOn.put(id, k); if (k == 2) Log.i("ARPCADE", "pad " + id + ": right stick on RX / RY, triggers on Z / RZ"); }
        return k;
    }
    /* EVERY HANDHELD BY ITS OWN LETTERS (Build 62, the deep dive: Arpcade-private/research_notes/ARPCADE controller mapping/handhelds_and_phones.md).
       Android means BUTTON_A = the BOTTOM face button — but Retroid, AYN and Anbernic ship in their own mode, where the button PRINTED A sends
       BUTTON_A (on a Nintendo-printed device, the right one). Each device is sorted once: does it number by place or by letter, and where is its A
       printed. A by-letter device is turned back into places here, and the game is told where A is printed (ARP.native.pad), so its LAYOUT is
       right by itself. The devices' own Xbox / Nintendo switch (Settings.System flip_button_layout, abxy_mode) is read and watched. */
    private final android.util.SparseBooleanArray sorted = new android.util.SparseBooleanArray(), byLetter = new android.util.SparseBooleanArray();
    private final android.util.SparseArray<String> printOf = new android.util.SparseArray<>(), nameOf = new android.util.SparseArray<>(), showOf = new android.util.SparseArray<>();
    private int lastPad = Integer.MIN_VALUE;
    private int sysInt(String k) { try { return android.provider.Settings.System.getInt(getContentResolver(), k, -1); } catch (Exception e) { return -1; } }
    private void sortPad(int id) {
        sorted.put(id, true); InputDevice d = InputDevice.getDevice(id); boolean letter = false; String print = "", n = "";
        if (d != null) {
            n = d.getName() == null ? "" : d.getName(); String mm = (android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL).toLowerCase(java.util.Locale.ROOT);
            int v = d.getVendorId(), p = d.getProductId();
            boolean moore = (v == 0x2022 || v == 0x2020) && (n.contains("Retroid") || n.contains("Odin") || n.contains("Retro Station") || n.equals("Xbox Wireless Controller") || n.equals("X-Box Controller"));
            /* (Build 65, measured on the Retroid Pocket Nova 12-18 with getevent — Zac pressed A, B, X, Y: they sent BTN_B, BTN_A, BTN_Y, BTN_X. The pad
               was "Xbox Wireless Controller" 2022:3002, Retroid's Xbox mode, which sends BY POSITION — as the research says (flip_button_layout 1 = Xbox).
               Build 63 had read 12-17's test the other way round and swapped A↔B, X↔Y. The pad re-enumerates in each mode, and Retroid can set the mode
               per app, so its OWN identity decides: Xbox name / 3002 / 0112 = by position · Retroid / Odin name / 3001 / 0111 = by printed letter; the
               switch only when the pad's name can't tell.) */
            if (moore) { int flip = sysInt("flip_button_layout"); boolean xboxId = p == 0x3002 || p == 0x0112 || n.startsWith("Xbox") || n.startsWith("X-Box"), retroId = p == 0x3001 || p == 0x0111 || n.contains("Retroid") || n.contains("Odin") || n.contains("Retro Station");
                boolean xbox = xboxId || (!retroId && flip == 1);   // Retroid / AYN built-in controls
                letter = !xbox; print = mm.matches(".*(odin ?2 ?mini|odin ?3 ?portal).*") ? "bottom" : "right"; }
            else if (v == 0x484b) { letter = sysInt("abxy_mode") != 1; print = "right"; }                                       // Anbernic
            else if (v == 0x057e) print = "right";                                                                                // Nintendo pads (numbered by place)
            else if (v == 0x045e || v == 0x054c || v == 0x358a || v == 0x27f8 || v == 0x3537 || !mm.contains("mangmi") && v != 0 && !n.toLowerCase(java.util.Locale.ROOT).matches(".*(switch|nintendo|joy-?con|pro controller).*") && java.util.Arrays.asList(0x046d, 0x28de, 0x18d1, 0x1949, 0x1532, 0x0b05, 0x1038, 0x0e6f, 0x20d6, 0x24c6, 0x0f0d, 0x0738, 0x10f5).contains(v)) print = "bottom";                  // Microsoft, Sony, Backbone, Razer, GameSir
            else if (mm.contains("mangmi")) { print = "right"; letter = v == 0x4001 || n.startsWith("AIR"); }                     // Mangmi (AIR Y measured 12-19 with getevent: printed A B X Y send BTN_SOUTH EAST NORTH WEST from "AIR X Controller" 4001:0428 = BY LETTER, A printed on the right; its "Xbox Wireless Controller" 2020:0112 twin takes the Retroid branch above, by position)
            else if (mm.contains("logitech") || mm.contains("razer")) print = "bottom";                                          // G Cloud, Edge
        }
        /* (Build 83, Zac 12-29: "it says Air X controller, but I'm on the Air Y handheld") a handheld's own controls go by the handheld's name: the AIR Y's call themselves "AIR X Controller", the Nova's "Xbox Wireless Controller" */
        boolean own = d != null && isHandheld() && (n.startsWith("AIR") || d.getVendorId() == 0x2022 || d.getVendorId() == 0x2020 || d.getVendorId() == 0x484b || android.os.Build.VERSION.SDK_INT >= 29 && !d.isExternal());
        String mk = android.os.Build.MANUFACTURER == null ? "" : d != null && d.getVendorId() == 0x484b ? "Anbernic" : android.os.Build.MANUFACTURER.replace('_', ' ').trim(), md = android.os.Build.MODEL == null ? "" : android.os.Build.MODEL.replace('_', ' ').trim();
        String show = !own || md.isEmpty() ? "" : mk.equalsIgnoreCase("moorechip") || md.toLowerCase(java.util.Locale.ROOT).startsWith(mk.toLowerCase(java.util.Locale.ROOT)) ? md : mk + " " + md;
        showOf.put(id, show.replaceAll("[^A-Za-z0-9 ._:()-]", ""));
        byLetter.put(id, letter && print.equals("right")); printOf.put(id, print); nameOf.put(id, n.replaceAll("[^A-Za-z0-9 ._:()-]", ""));
        Log.i("ARPCADE", "pad " + n + " byLetter=" + letter + " print=" + print);
    }

    /* (Build 79, Zac 12-26: "turn off whatever settings make that warning come on ever") Android's RECOMMENDED VOLUME notice returns after twenty hours of loud headphones, counted in one system value
       and read when the device starts. On a handheld where the permission was granted by hand (adb shell pm grant) that count is put back to its start whenever Android writes it. A store build has no such
       permission and this does nothing. */
    private android.database.ContentObserver volumeCount;
    private void quietVolumeNotice() {
        if (volumeCount != null || checkSelfPermission("android.permission.WRITE_SECURE_SETTINGS") != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        final String k = "unsafe_volume_music_active_ms"; final android.content.ContentResolver r = getApplicationContext().getContentResolver();
        try { android.provider.Settings.Secure.putInt(r, k, 1);
            volumeCount = new android.database.ContentObserver(new android.os.Handler(android.os.Looper.getMainLooper())) { @Override public void onChange(boolean self) { try { android.provider.Settings.Secure.putInt(r, k, 1); } catch (Exception e) { } } };
            r.registerContentObserver(android.provider.Settings.Secure.getUriFor(k), false, volumeCount);
        } catch (Exception e) { volumeCount = null; Log.i("ARPCADE", "volume count left alone: " + e); } }
    /* (Build 86, the Anbernic, 12-30: the sound broke up while beats were being picked) the screen went from 60 to 120 pictures a second at every press and back again a moment later, 23 times in the 85 seconds
       before, and the sound's load rose from a third to two thirds with it. The game draws 60: a screen that has a 60 at the size it is on is asked to stay there. Asked for only; a device may say no */
    void steadyScreen() { try { android.view.Display d = getWindowManager().getDefaultDisplay(); android.view.Display.Mode now = d.getMode(); if (now == null) return;
        for (android.view.Display.Mode m : d.getSupportedModes()) if (m.getPhysicalWidth() == now.getPhysicalWidth() && m.getPhysicalHeight() == now.getPhysicalHeight() && Math.abs(m.getRefreshRate() - 60f) < 1.5f) {
            WindowManager.LayoutParams p = getWindow().getAttributes(); p.preferredDisplayModeId = m.getModeId(); getWindow().setAttributes(p); return; } } catch (Throwable t) { } }
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        quietVolumeNotice();
        // (a test build can be started as a phone on any device, to check that layout: adb shell am start -n io.github.arpcade/.MainActivity --ez phone true)
        final boolean testPhone = (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0 && getIntent() != null && getIntent().getBooleanExtra("phone", false);
        phone = testPhone || !isHandheld(); padNow = !phone;
        setRequestedOrientation(phone ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        steadyScreen();
        // test builds (./build.sh) let the Mac inspect and time the game on the device; store builds (./build.sh store) switch that off by themselves
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        web = new WebView(this); pageAt = android.os.SystemClock.uptimeMillis();
        web.setBackgroundColor(0xFF000000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                    // settings are saved between sessions
        s.setMediaPlaybackRequiresUserGesture(false);    // sound starts from a button press, no screen tap needed
        s.setAllowFileAccess(true);
        web.addJavascriptInterface(new Bridge(), "ArpNative");
        // the game's own messages (diagnostics, errors) go to the device log in TEST builds only (adb logcat -s ARPCADE); a store build logs nothing
        final boolean debuggable = (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) { if (debuggable) Log.i("ARPCADE", m.message() + (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR ? " @" + m.sourceId() + ":" + m.lineNumber() : "")); return true; }
        });
        /* the game's files: the newest complete release downloaded from the website if there is one, else the copy inside the app. The address
           stays file:///android_asset/www/ either way, so saved settings and saves always belong to the same place. */
        final File live = new File(getFilesDir(), "www"), liveMain = new File(live, "js/main.js"); final boolean liveOn = live();
        // (looked up on every request: a release that lands while the app is open is served at once)
        web.setWebViewClient(new WebViewClient() {
            // the game never leaves its own files: any other address is simply not opened (the bridge to this app is for our pages alone)
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !r.getUrl().toString().startsWith("file:///android_asset/www/"); }
            @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) { final boolean soon = android.os.SystemClock.uptimeMillis() - pageAt < 10000; Log.i("ARPCADE", "the page's process is gone" + (soon ? ", ten seconds after it opened: closing" : front ? ": starting again" : ": a fresh page at the return"));
                closePage(); if (soon) finishAndRemoveTask(); else if (front) recreate(); return true; }   // (Build 77) see THE PAGE'S OWN PROCESS TAKEN AWAY
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString(), pre = "file:///android_asset/www/";
                if (!liveOn || !liveMain.exists() || !u.startsWith(pre) || !liveIsNewer()) return null;   // the downloaded copy only if it is newer than the one built in
                String rel = u.substring(pre.length()); int q = rel.indexOf('?'); if (q >= 0) rel = rel.substring(0, q); int h = rel.indexOf('#'); if (h >= 0) rel = rel.substring(0, h);
                File f = new File(live, rel);
                try { if (!f.getCanonicalPath().startsWith(live.getCanonicalPath()) || !f.isFile()) return null; return new WebResourceResponse(mime(rel), "utf-8", new FileInputStream(f)); } catch (Exception e) { return null; }
            }
        });
        new Thread(this::liveUpdate).start();
        web.setFocusable(false);                         // keys come to the activity, which forwards them
        setContentView(web);
        hideBars();
        web.setOnSystemUiVisibilityChangeListener(v -> { if ((v & View.SYSTEM_UI_FLAG_FULLSCREEN) == 0 && web != null) web.postDelayed(this::hideBars, 300); });   // (Build 77) the system showed its bars by itself (a wake): away with them again
        // a handheld: the screen alone (?nova). a phone: the drawn handheld fitted to the screen (the same page mode the iPhone app uses, ?ios)
        web.loadUrl("file:///android_asset/www/index.html?" + (phone ? "native&ios" : "nova&native"));
        ((android.hardware.input.InputManager) getSystemService(INPUT_SERVICE)).registerInputDeviceListener(padWatch = new android.hardware.input.InputManager.InputDeviceListener() {
            @Override public void onInputDeviceAdded(int id) { sorted.delete(id); applyPad(); }
            @Override public void onInputDeviceRemoved(int id) { sorted.delete(id); letGo(); applyPad(); }
            @Override public void onInputDeviceChanged(int id) { sorted.delete(id); lastPad = Integer.MIN_VALUE; applyPad(); }
        }, null);
        final android.database.ContentObserver flip = flipWatch = new android.database.ContentObserver(new android.os.Handler(android.os.Looper.getMainLooper())) {
            @Override public void onChange(boolean self) { sorted.clear(); lastPad = Integer.MIN_VALUE; for (int i = 0; i < 4; i++) js("ARP.native.button(" + i + ",false)"); }   // the player flipped the device's Xbox / Nintendo switch
        };
        for (String k : new String[]{"flip_button_layout", "abxy_mode"}) try { getContentResolver().registerContentObserver(android.provider.Settings.System.getUriFor(k), false, flip); } catch (Exception e) { Log.i("ARPCADE", "no " + k); }
        alive = true; HomeActivity.sync(this, handheldBuild() && isHandheld());   // ARPCADE MODE (HomeActivity): only a handheld build (the owner's or plain, never a store build), only on a handheld, only where it was asked for
        web.postDelayed(this::applyPad, 2500);   // (Build 62) a phone launched with a controller already connected: console mode once the page is up
    }

    /* LIVE UPDATES (Zac 12-15: update the Nova "without it plugged in"). Each launch, in the background: read the website's release list
       (sw.js: VERSION + FILES); if it is newer than what this app last fetched, download every file into a fresh folder and swap it in
       only when ALL arrived. The next launch plays it. No internet or a half download: nothing changes. */
    private boolean liveIsNewer() { try { String have = getSharedPreferences("live", MODE_PRIVATE).getString("version", "").replace("arpcade-", ""), built = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        return newer(have, built); } catch (Exception e) { return false; } }   // (Build 78) STRICTLY newer. The same number used to count as newer, so a download of release N went on hiding the files of an app N installed after it: a build put on the handheld for testing silently played the older files, and the owner's page never loaded
    private static String mime(String f) {
        f = f.toLowerCase();
        if (f.endsWith(".html")) return "text/html"; if (f.endsWith(".js")) return "text/javascript"; if (f.endsWith(".json") || f.endsWith(".webmanifest")) return "application/json";
        if (f.endsWith(".svg")) return "image/svg+xml"; if (f.endsWith(".png")) return "image/png"; if (f.endsWith(".jpg")) return "image/jpeg"; return "application/octet-stream";
    }
    private static byte[] fetch(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection(); c.setUseCaches(false); c.setConnectTimeout(15000); c.setReadTimeout(60000);
        try { if (c.getResponseCode() != 200) throw new Exception("http " + c.getResponseCode()); InputStream in = c.getInputStream(); ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); return o.toByteArray(); }
        finally { c.disconnect(); }
    }
    private static void wipe(File f) { if (f == null || !f.exists()) return; File[] k = f.listFiles(); if (k != null) for (File x : k) wipe(x); f.delete(); }
    private final java.util.concurrent.atomic.AtomicBoolean checking = new java.util.concurrent.atomic.AtomicBoolean(false); private volatile long lastCheck = 0;
    private static boolean newer(String x, String y) { String[] a = x.split("\\."), b = y.split("\\."); for (int i = 0; i < Math.max(a.length, b.length); i++) { int p = i < a.length && !a[i].isEmpty() ? Integer.parseInt(a[i]) : 0, q = i < b.length && !b[i].isEmpty() ? Integer.parseInt(b[i]) : 0; if (p != q) return p > q; } return false; }
    private void liveUpdate() {
        android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND);   // the download never competes with the drawing or the sound
        if (!live()) return;   // a store build: no connection, ever
        if (System.currentTimeMillis() - lastCheck < 30000 || !checking.compareAndSet(false, true)) return; lastCheck = System.currentTimeMillis();   // one check at a time (the launch and the return to the foreground both ask)
        try {
            String site = "https://arpcade.github.io/", sw = new String(fetch(site + "sw.js?t=" + System.currentTimeMillis()), "UTF-8");
            Matcher mv = Pattern.compile("VERSION = '([^']+)'").matcher(sw), mf = Pattern.compile("FILES = \\[([^\\]]+)\\]").matcher(sw);
            if (!mv.find() || !mf.find()) return;
            String version = mv.group(1); SharedPreferences p = getSharedPreferences("live", MODE_PRIVATE);
            if (version.equals(p.getString("version", ""))) { if (!liveIsNewer()) wipe(new File(getFilesDir(), "www")); return; }   // (Build 78) a download this build has caught up with is no longer played: cleared away
            // the website holds the release already built into this app (a fresh install): nothing to fetch — downloading it anyway cost the Nova
            // a 131 ms stall and an audio dropout in the middle of the launch animation (12-16, 2.39.0), and the reload after it restarted the intro
            try { String built = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; if (!newer(version.replace("arpcade-", ""), built)) { p.edit().putString("version", version).apply(); wipe(new File(getFilesDir(), "www")); return; } } catch (Exception e) { }
            List<String> files = new ArrayList<>(); Matcher m = Pattern.compile("'([^']+)'").matcher(mf.group(1)); while (m.find()) if (!m.group(1).equals("./")) files.add(m.group(1));
            // a file name is plain letters, digits, dots, dashes and folders — nothing that could climb out of the folder it is saved into
            for (String f : files) if (!f.matches("[A-Za-z0-9._/-]+") || f.contains("..") || f.startsWith("/")) { Log.i("ARPCADE", "live update skipped: odd file name"); return; }
            File stage = new File(getFilesDir(), "stage"); wipe(stage);
            for (String f : files) { byte[] d = fetch(site + f + "?t=" + System.currentTimeMillis()); File out = new File(stage, f); out.getParentFile().mkdirs(); FileOutputStream o = new FileOutputStream(out); o.write(d); o.close();
                // the game file must BE the release that was announced (a site caught between two releases is not saved as either)
                if (f.equals("js/main.js") && !new String(d, "UTF-8").contains("VERSION = '" + version.replace("arpcade-", "") + "'")) { wipe(stage); Log.i("ARPCADE", "live update skipped: files and version disagree"); return; } }
            if (!new File(stage, "js/main.js").exists() || !new File(stage, "index.html").exists()) { wipe(stage); return; }
            File live = new File(getFilesDir(), "www"); new File(live, "js/main.js").delete(); wipe(live);   // (the game file goes first: a half-removed folder is never played — the copy inside the app is)
            if (stage.renameTo(live)) { p.edit().putString("version", version).apply(); Log.i("ARPCADE", "live update ready: " + version);
                // still waiting for the first press? reload into the new release now; otherwise it waits for the next open
                // (only while it still waits for the first press — never once the launch animation has started, never on the title, never while playing)
                runOnUiThread(() -> { if (web != null) web.evaluateJavascript("(!window.ARP||!ARP.game)?'idle':(ARP.game.S.screen==='boot'&&ARP.game.S.boot.phase==='wait'?'idle':'busy')", v -> { if ("\"idle\"".equals(v) && web != null) web.reload(); }); }); }   // (Build 77) a download that ends after QUIT finds no page and leaves it at that
        } catch (Exception e) { Log.i("ARPCADE", "live update skipped: " + e); }
        finally { checking.set(false); }
    }

    private void hideBars() { if (web == null) return;
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        /* (Build 77) after the handheld slept and woke, Android's status icons and its navigation pill stayed drawn over the game: the system shows its bars
           again AFTER the return, and the flags above, asked for a second time, are the same flags and change nothing. So from Android 11 the bars are also hidden
           through the system's own controller, the return asks again a moment later (onResume), and so does every time the system shows them by itself (onCreate) */
        if (android.os.Build.VERSION.SDK_INT >= 30) { android.view.WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) { c.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(android.view.WindowInsets.Type.systemBars()); } }
    }
    /* (Build 77) AFTER A SLEEP the system holds its bars up although this window already asked for them to be hidden, so asking again is no request at all (measured on
       the MANGMI AIR Y: the battery stood over the preset's name and the pill under STEP until the app was opened again). After a real sleep the bars are asked FOR once
       and hidden right after, a change the system has to act on */
    private boolean slept = false;
    private void hideBarsHard() { if (web == null) return;
        if (android.os.Build.VERSION.SDK_INT >= 30) { android.view.WindowInsetsController c = getWindow().getInsetsController(); if (c != null) c.show(android.view.WindowInsets.Type.systemBars()); }
        else web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        web.postDelayed(this::hideBars, 60); }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(); else letGo(); }
    /* (Build 77) NOTHING STAYS HELD. When a controller drops out, or a system panel takes the window's focus, Android sends key-ups for the held buttons but no
       closing move for a stick, a hat d-pad or an analog trigger: the last lean stayed (SWIRL leaning by itself, an arrow repeating in the menu, a punch held on) until
       the next movement of any pad. Both moments now let go of everything, as the pause always has (onPause) */
    private void letGo() { hatX = 0; hatY = 0; trigL = false; trigR = false; axDev = -1; js("ARP.native.reset()"); }
    static boolean alive = false;   // a game is open in this process
    /* (Build 77) QUIT ENDS THE GAME. Android keeps this app's process after QUIT, and the page went on living in it: its timers ran, its sound system stayed
       allocated, and the next open started a second game beside it (one more with every QUIT). Now what onCreate set up is taken down here: both watchers are
       let go and the page is closed. Everything that talks to the page asks first whether it is still there */
    private android.hardware.input.InputManager.InputDeviceListener padWatch; private android.database.ContentObserver flipWatch;
    private void closePage() { final WebView w = web; web = null;
        if (w != null) try { if (w.getParent() instanceof android.view.ViewGroup) ((android.view.ViewGroup) w.getParent()).removeView(w); w.destroy(); } catch (Exception e) { } }
    @Override protected void onDestroy() { if (volumeCount != null) { getApplicationContext().getContentResolver().unregisterContentObserver(volumeCount); volumeCount = null; } alive = false;
        try { if (padWatch != null) ((android.hardware.input.InputManager) getSystemService(INPUT_SERVICE)).unregisterInputDeviceListener(padWatch); } catch (Exception e) { }
        try { if (flipWatch != null) getContentResolver().unregisterContentObserver(flipWatch); } catch (Exception e) { }
        closePage();
        super.onDestroy(); }
    /* (Build 77) THE PAGE'S OWN PROCESS TAKEN AWAY. When memory runs out Android can end the process that draws the page; unanswered, that ended the whole app
       (ARPCADE vanished). Now the dead page is closed and the game starts again on a fresh one (the settings are saved every two seconds): at once when the game is in
       front, at the return when it is in the background (nothing is loaded while the device is short of memory). A page that dies within ten seconds of opening
       closes the game instead: never a loop. (Android 8 and up; before that the system has no such message) */
    private long pageAt = 0; private boolean front = false;
    /* (Build 73) was it a CABLE that woke the device? What it is plugged into is read when the game goes away and when it comes back: if a cable has arrived meanwhile, the
       music stays stopped (Zac 12-22: plugging in his handheld woke it, and the music began again while the device was busy: "big crunchy glitch sounds"). */
    private int plugAway = -1;
    private int plugged() { try { android.content.Intent i = registerReceiver(null, new android.content.IntentFilter(android.content.Intent.ACTION_BATTERY_CHANGED));
        return i == null ? -1 : i.getIntExtra(android.os.BatteryManager.EXTRA_PLUGGED, -1); } catch (Exception e) { return -1; } }
    @Override protected void onPause() { super.onPause(); plugAway = plugged(); HomeActivity.leftAt = android.os.SystemClock.uptimeMillis(); HomeActivity.left(this, true); try { slept = !((android.os.PowerManager) getSystemService(POWER_SERVICE)).isInteractive(); } catch (Exception e) { } js("(ARP.native.away?ARP.native.away():ARP.native.reset())");   // (Build 65) silent at once, nothing held
        hatX = 0; hatY = 0; trigL = false; trigR = false; axDev = -1; front = false; if (web != null) web.onPause(); }   // nothing stays held while the game is in the background
    @Override protected void onResume() { super.onResume(); if (web == null) { recreate(); return; } front = true; HomeActivity.left(this, false); web.onResume(); boolean cable = plugAway == 0 && plugged() > 0; plugAway = -1; js("ARP.native.back&&ARP.native.back(" + (cable ? "'cable'" : "") + ")"); hideBars(); web.postDelayed(slept ? this::hideBarsHard : this::hideBars, 400); slept = false; web.postDelayed(this::hideBars, 1500); new Thread(this::liveUpdate).start(); }   // back from the background: look for a new release again

    /* Android button codes → the game's standard pad positions (0 bottom, 1 right, 2 left, 3 top face buttons). */
    private static int slot(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_BUTTON_A: return 0;
            case KeyEvent.KEYCODE_BUTTON_B: return 1;
            case KeyEvent.KEYCODE_BUTTON_X: return 2;
            case KeyEvent.KEYCODE_BUTTON_Y: return 3;
            case KeyEvent.KEYCODE_BUTTON_L1: return 4;
            case KeyEvent.KEYCODE_BUTTON_R1: return 5;
            case KeyEvent.KEYCODE_BUTTON_L2: return 6;
            case KeyEvent.KEYCODE_BUTTON_R2: return 7;
            case KeyEvent.KEYCODE_BUTTON_SELECT: return 8;
            case KeyEvent.KEYCODE_BUTTON_START: return 9;
            case KeyEvent.KEYCODE_BACK: return 9;            // Back opens the menu instead of leaving the game
            case KeyEvent.KEYCODE_DPAD_UP: return 12;
            case KeyEvent.KEYCODE_DPAD_DOWN: return 13;
            case KeyEvent.KEYCODE_DPAD_LEFT: return 14;
            case KeyEvent.KEYCODE_DPAD_RIGHT: return 15;
            case KeyEvent.KEYCODE_BUTTON_MODE: return 16;
            case KeyEvent.KEYCODE_BUTTON_THUMBL: return 10;   // (Build 62) the stick clicks: the game rolls the randomizer on them while no rack is held
            case KeyEvent.KEYCODE_BUTTON_THUMBR: return 11;
            // the Nova's M1 / M2 back buttons (Zac 12-15: "make those the randomizers") — back buttons on handhelds send one of these
            case KeyEvent.KEYCODE_BUTTON_C: case KeyEvent.KEYCODE_BUTTON_Z: case KeyEvent.KEYCODE_BUTTON_1: case KeyEvent.KEYCODE_BUTTON_2: return 16;
            // (Build 79, Zac 12-26) any other extra button is the randomizer too: an Xbox controller's Share is "record", the others are numbered
            case KeyEvent.KEYCODE_MEDIA_RECORD: return 16;
            case KeyEvent.KEYCODE_BUTTON_3: case KeyEvent.KEYCODE_BUTTON_4: case KeyEvent.KEYCODE_BUTTON_5: case KeyEvent.KEYCODE_BUTTON_6: case KeyEvent.KEYCODE_BUTTON_7: case KeyEvent.KEYCODE_BUTTON_8: return 16;
            default: return -1;
        }
    }
    private void js(String code) { if (web == null) return; web.evaluateJavascript("window.ARP&&ARP.native&&" + code, null); }

    /* (Build 72) THE VOLUME KEYS ARE HANDLED HERE. Left to the system, every press opens its volume panel over the game: work for the processor that, on a handheld busy with
       something else, starved the sound. The volume moves the same step; the game says it in its own line. Where the system has something to say itself (a fixed
       volume, the warning before headphones go loud) the key goes to the system as before */
    private boolean volumeKey(KeyEvent e) {
        int k = e.getKeyCode(); if (k != KeyEvent.KEYCODE_VOLUME_UP && k != KeyEvent.KEYCODE_VOLUME_DOWN) return false;
        android.media.AudioManager am = (android.media.AudioManager) getSystemService(AUDIO_SERVICE); int st = android.media.AudioManager.STREAM_MUSIC;
        if (am == null || am.isVolumeFixed()) return false;
        if (e.getAction() != KeyEvent.ACTION_DOWN) return !volSystem;
        boolean up = k == KeyEvent.KEYCODE_VOLUME_UP; int max = am.getStreamMaxVolume(st), was = am.getStreamVolume(st);
        try { am.adjustStreamVolume(st, up ? android.media.AudioManager.ADJUST_RAISE : android.media.AudioManager.ADJUST_LOWER, 0); } catch (SecurityException x) { volSystem = true; return false; }   // (do not disturb can refuse it)
        int now = am.getStreamVolume(st); volSystem = up && now == was && was < max; if (volSystem) return false;
        js("ARP.native.volume&&ARP.native.volume(" + Math.round(now * 100f / Math.max(1, max)) + ")"); return true;
    }
    private boolean volSystem = false;   // this press went to the system, so its release does too

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if (volumeKey(e)) return true;
        int s = slot(e.getKeyCode());
        /* (Build 83, Zac 12-29: "when I press the center Anbernic button, it does a start function, not a randomizer function") an Anbernic's centre button sends BACK from its
           own controls (key 158): there it is the randomizer. A Back swipe, or B handed back by the system, comes from elsewhere and still opens the menu */
        if (e.getKeyCode() == KeyEvent.KEYCODE_BACK && e.getScanCode() == 158 && (e.getFlags() & KeyEvent.FLAG_FALLBACK) == 0 && e.getDevice() != null && e.getDevice().getVendorId() == 0x484b) s = 16;
        if (s < 0) {
            /* a handheld's extra buttons (the KONKR Pocket BLOCK's AYA, 1, 2, = …): ARPCADE keeps them and does nothing with them, so no press
               ever throws the player out of the game. Each one is written to the game log the first time, so it can be given a job later. */
            if (KeyEvent.isGamepadButton(e.getKeyCode())) {
                if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) { Log.i("ARPCADE", "unmapped button " + e.getKeyCode() + " " + KeyEvent.keyCodeToString(e.getKeyCode()));
                    if (web != null) web.evaluateJavascript("window.ARP&&ARP.log&&ARP.log('button (unmapped)','" + KeyEvent.keyCodeToString(e.getKeyCode()) + "')", null); }
                return true;
            }
            return super.dispatchKeyEvent(e);
        }
        if (e.getRepeatCount() > 0) return true;           // the game does its own key repeat
        int dev = e.getDeviceId();
        if (e.getDevice() != null && !e.getDevice().isVirtual()) {   // (Build 62) a by-letter device is turned back into places; the game learns where this device prints A. (Build 77) Never a virtual device: a Back swipe was announced as the controller, and the layout changed until the next real press
            if (!sorted.get(dev, false)) sortPad(dev);
            if (s <= 3 && byLetter.get(dev, false)) s = new int[]{1, 0, 3, 2}[s];
            if (dev != lastPad) { lastPad = dev; js("ARP.native.pad&&ARP.native.pad('" + printOf.get(dev, "") + "','" + nameOf.get(dev, "") + "','" + showOf.get(dev, "") + "')"); }
        }
        int a = e.getAction();
        if (a == KeyEvent.ACTION_DOWN) js("ARP.native.button(" + s + ",true)");
        else if (a == KeyEvent.ACTION_UP) js("ARP.native.button(" + s + ",false)");
        return true;
    }

    private float axX, axY, axZ, axW; private int axDev = -1;
    private static int dev(MotionEvent e) { return e.getDeviceId(); }
    private static float still(float v) { return Math.abs(v) < .06f ? 0f : Math.round(v * 40f) / 40f; }   // (in fortieths; the game's own dead zone is .18)
    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if ((e.getSource() & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK && e.getAction() == MotionEvent.ACTION_MOVE) {
            final int rs = rightStick(e);
            /* (Build 86) the game hears of a stick when it has really moved: every trembling of a thumb was a new line of script for the page, up to 120 a second, beside the sound */
            float ax = still(e.getAxisValue(MotionEvent.AXIS_X)), ay = still(e.getAxisValue(MotionEvent.AXIS_Y)), az = still(rs == 1 ? e.getAxisValue(MotionEvent.AXIS_Z) : rs == 2 ? e.getAxisValue(MotionEvent.AXIS_RX) : 0f), aw = still(rs == 1 ? e.getAxisValue(MotionEvent.AXIS_RZ) : rs == 2 ? e.getAxisValue(MotionEvent.AXIS_RY) : 0f);
            if (dev(e) != axDev || ax != axX || ay != axY || az != axZ || aw != axW) { axDev = dev(e); axX = ax; axY = ay; axZ = az; axW = aw; js("ARP.native.axes(" + ax + "," + ay + "," + az + "," + aw + ")"); }
            // some handhelds report the d-pad as a hat axis instead of keys
            float hx = e.getAxisValue(MotionEvent.AXIS_HAT_X), hy = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
            if (hx != hatX) { if (hatX < -.5f) js("ARP.native.button(14,false)"); if (hatX > .5f) js("ARP.native.button(15,false)");
                if (hx < -.5f) js("ARP.native.button(14,true)"); if (hx > .5f) js("ARP.native.button(15,true)"); hatX = hx; }
            if (hy != hatY) { if (hatY < -.5f) js("ARP.native.button(12,false)"); if (hatY > .5f) js("ARP.native.button(13,false)");
                if (hy < -.5f) js("ARP.native.button(12,true)"); if (hy > .5f) js("ARP.native.button(13,true)"); hatY = hy; }
            // some pads send the back triggers only as analog axes (no key press): past 60% is a press, back under 30% is a release
            float lt = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE)), rt = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS));
            if (rs == 2) { lt = Math.max(lt, (e.getAxisValue(MotionEvent.AXIS_Z) + 1) / 2); rt = Math.max(rt, (e.getAxisValue(MotionEvent.AXIS_RZ) + 1) / 2); }   // (Build 67 audit) such a pad's triggers: -1 at rest = 0, fully pulled = 1
            if (!trigL && lt > .6f) { trigL = true; js("ARP.native.button(6,true)"); } else if (trigL && lt < .3f) { trigL = false; js("ARP.native.button(6,false)"); }
            if (!trigR && rt > .6f) { trigR = true; js("ARP.native.button(7,true)"); } else if (trigR && rt < .3f) { trigR = false; js("ARP.native.button(7,false)"); }
            return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }

    class Bridge {
        @JavascriptInterface public void quit() { runOnUiThread(() -> { HomeActivity.quitAt = android.os.SystemClock.uptimeMillis(); finishAndRemoveTask(); }); }
        /* (Build 83) CHECK FOR UPDATES: hands the website's address to the device's own browser. The app makes no connection itself, and what follows the # stays in that browser */
        @JavascriptInterface public boolean updates() { return Updates.ON; }
        @JavascriptInterface public boolean getUpdate() {
            if (!Updates.ON) return false;
            try { String v = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
                startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("https://arpcade.github.io/#update=" + v)).addCategory(android.content.Intent.CATEGORY_BROWSABLE).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)); return true;
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public boolean owner() { return ownerOn(); }   // (Build 69) the owner's tools: only an owner build (build.sh with no word), which is always a test build with its connection
        @JavascriptInterface public void view(String v) { final boolean f = "full".equals(v); runOnUiThread(() -> { if (f != viewFull) { viewFull = f; orient(); } }); }   // (Build 65) THE HANDHELD or FULL SCREEN
        /* EXPORT: a file made in the game (an audio loop, a MIDI file) is written to Downloads/ARPCADE, where the Files app and any computer the device
           is plugged into can see it. Android 10 and up need no permission for this; older systems get it in the app's own folder. */
        @JavascriptInterface public String save(String name, String mime, String b64) {
            try {
                byte[] data = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
                if (android.os.Build.VERSION.SDK_INT >= 29) {
                    android.content.ContentValues v = new android.content.ContentValues();
                    v.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name);
                    v.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, mime);
                    v.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOWNLOADS + "/ARPCADE");
                    android.net.Uri uri = getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) return "fail";
                    try (java.io.OutputStream o = getContentResolver().openOutputStream(uri)) { o.write(data); }
                    return "ok";
                }
                java.io.File dir = new java.io.File(getExternalFilesDir(null), "exports"); dir.mkdirs();
                try (java.io.FileOutputStream o = new java.io.FileOutputStream(new java.io.File(dir, new java.io.File(name).getName()))) { o.write(data); }   // (the bare file name: it can only land in this folder)
                return "ok-app";   // (Build 67 audit) not Downloads: the game is told, so it names the true place instead of SAVED TO DOWNLOADS
            } catch (Throwable e) { Log.w("ARPCADE", "export failed: " + e); return "fail"; }   // (Build 78) Throwable: running out of memory on the biggest file (BARS 16 at a slow tempo) says COULD NOT SAVE instead of closing the app
        }
    }
}
