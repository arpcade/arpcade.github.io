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
    /* A PHONE IS THE HANDHELD (Zac 12-16: "I want the app to look exactly like my GitHub page, so it is a Game Boy"). A device with its own buttons
       (the Nova, a Retroid, a KONKR) shows the game's screen alone, as before. A device without them — a phone — shows the drawn handheld, upright,
       its buttons under your thumbs, exactly as the website does on a phone; connect a controller and it turns into the screen alone, like a console. */
    private boolean phone = false, padNow = false;
    private boolean hasPad() {
        for (int id : InputDevice.getDeviceIds()) { InputDevice d = InputDevice.getDevice(id); if (d == null || d.isVirtual()) continue; int s = d.getSources();
            boolean pad = (s & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD, stick = (s & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
            if ((pad || stick) && d.hasKeys(KeyEvent.KEYCODE_BUTTON_A)[0]) return true; }   // (it must really have face buttons: some phones list a sensor as a "joystick")
        return false;
    }
    private void applyPad() {   // a controller came or went (phones only): the screen alone and on its side with one, the handheld upright without
        boolean pad = hasPad(); if (!phone || pad == padNow || web == null) return; padNow = pad;
        setRequestedOrientation(pad ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        web.evaluateJavascript("document.body.classList.toggle('full'," + pad + ")", null); if (!pad) js("ARP.native.reset()");
    }
    /* A STORE BUILD NEEDS NO CONNECTION (Zac 12-16: like Cosmic Creatures — nothing sent, nothing received; fixes come as new builds through the store).
       ./build.sh store leaves the internet permission out of the app altogether, so the system itself guarantees it; LIVE UPDATES below then never run. */
    private boolean live() { return getPackageManager().checkPermission(android.Manifest.permission.INTERNET, getPackageName()) == android.content.pm.PackageManager.PERMISSION_GRANTED; }
    private float hatX = 0, hatY = 0;
    private boolean trigL = false, trigR = false;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        // (a test build can be started as a phone on any device, to check that layout: adb shell am start -n io.github.arpcade/.MainActivity --ez phone true)
        final boolean testPhone = (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0 && getIntent() != null && getIntent().getBooleanExtra("phone", false);
        padNow = hasPad() && !testPhone; phone = !padNow;
        setRequestedOrientation(phone ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // test builds (./build.sh) let the Mac inspect and time the game on the device; store builds (./build.sh store) switch that off by themselves
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        web = new WebView(this);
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
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString(), pre = "file:///android_asset/www/";
                if (!liveOn || !liveMain.exists() || !u.startsWith(pre) || !liveIsNewer()) return null;   // the downloaded copy only if it is at least as new as the one built in
                String rel = u.substring(pre.length()); int q = rel.indexOf('?'); if (q >= 0) rel = rel.substring(0, q); int h = rel.indexOf('#'); if (h >= 0) rel = rel.substring(0, h);
                File f = new File(live, rel);
                try { if (!f.getCanonicalPath().startsWith(live.getCanonicalPath()) || !f.isFile()) return null; return new WebResourceResponse(mime(rel), "utf-8", new FileInputStream(f)); } catch (Exception e) { return null; }
            }
        });
        new Thread(this::liveUpdate).start();
        web.setFocusable(false);                         // keys come to the activity, which forwards them
        setContentView(web);
        hideBars();
        // a handheld: the screen alone (?nova). a phone: the drawn handheld fitted to the screen (the same page mode the iPhone app uses, ?ios)
        web.loadUrl("file:///android_asset/www/index.html?" + (phone ? "native&ios" : "nova&native"));
        ((android.hardware.input.InputManager) getSystemService(INPUT_SERVICE)).registerInputDeviceListener(new android.hardware.input.InputManager.InputDeviceListener() {
            @Override public void onInputDeviceAdded(int id) { applyPad(); }
            @Override public void onInputDeviceRemoved(int id) { applyPad(); }
            @Override public void onInputDeviceChanged(int id) { applyPad(); }
        }, null);
    }

    /* LIVE UPDATES (Zac 12-15: update the Nova "without it plugged in"). Each launch, in the background: read the website's release list
       (sw.js: VERSION + FILES); if it is newer than what this app last fetched, download every file into a fresh folder and swap it in
       only when ALL arrived. The next launch plays it. No internet or a half download: nothing changes. */
    private boolean liveIsNewer() { try { String have = getSharedPreferences("live", MODE_PRIVATE).getString("version", "").replace("arpcade-", ""), built = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        String[] a = have.split("\\."), b = built.split("\\."); for (int i = 0; i < Math.max(a.length, b.length); i++) { int x = i < a.length && !a[i].isEmpty() ? Integer.parseInt(a[i]) : 0, y = i < b.length ? Integer.parseInt(b[i]) : 0; if (x != y) return x > y; } return true; } catch (Exception e) { return true; } }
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
            if (version.equals(p.getString("version", ""))) return;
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
                runOnUiThread(() -> web.evaluateJavascript("(!window.ARP||!ARP.game)?'idle':(ARP.game.S.screen==='boot'&&ARP.game.S.boot.phase==='wait'?'idle':'busy')", v -> { if ("\"idle\"".equals(v)) web.reload(); })); }
        } catch (Exception e) { Log.i("ARPCADE", "live update skipped: " + e); }
        finally { checking.set(false); }
    }

    private void hideBars() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(); }
    @Override protected void onPause() { super.onPause(); js("ARP.native.reset()"); hatX = 0; hatY = 0; trigL = false; trigR = false; web.onPause(); }   // nothing stays held while the game is in the background
    @Override protected void onResume() { super.onResume(); web.onResume(); hideBars(); new Thread(this::liveUpdate).start(); }   // back from the background: look for a new release again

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
            // the Nova's M1 / M2 back buttons (Zac 12-15: "make those the randomizers") — back buttons on handhelds send one of these
            case KeyEvent.KEYCODE_BUTTON_C: case KeyEvent.KEYCODE_BUTTON_Z: case KeyEvent.KEYCODE_BUTTON_1: case KeyEvent.KEYCODE_BUTTON_2: return 16;
            default: return -1;
        }
    }
    private void js(String code) { web.evaluateJavascript("window.ARP&&ARP.native&&" + code, null); }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int s = slot(e.getKeyCode());
        if (s < 0) {
            /* a handheld's extra buttons (the KONKR Pocket BLOCK's AYA, 1, 2, = …): ARPCADE keeps them and does nothing with them, so no press
               ever throws the player out of the game. Each one is written to the game log the first time, so it can be given a job later. */
            if (KeyEvent.isGamepadButton(e.getKeyCode())) {
                if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) { Log.i("ARPCADE", "unmapped button " + e.getKeyCode() + " " + KeyEvent.keyCodeToString(e.getKeyCode()));
                    web.evaluateJavascript("window.ARP&&ARP.log&&ARP.log('button (unmapped)','" + KeyEvent.keyCodeToString(e.getKeyCode()) + "')", null); }
                return true;
            }
            return super.dispatchKeyEvent(e);
        }
        if (e.getRepeatCount() > 0) return true;           // the game does its own key repeat
        int a = e.getAction();
        if (a == KeyEvent.ACTION_DOWN) js("ARP.native.button(" + s + ",true)");
        else if (a == KeyEvent.ACTION_UP) js("ARP.native.button(" + s + ",false)");
        return true;
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if ((e.getSource() & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK && e.getAction() == MotionEvent.ACTION_MOVE) {
            js("ARP.native.axes(" + e.getAxisValue(MotionEvent.AXIS_X) + "," + e.getAxisValue(MotionEvent.AXIS_Y) + ","
                + e.getAxisValue(MotionEvent.AXIS_Z) + "," + e.getAxisValue(MotionEvent.AXIS_RZ) + ")");
            // some handhelds report the d-pad as a hat axis instead of keys
            float hx = e.getAxisValue(MotionEvent.AXIS_HAT_X), hy = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
            if (hx != hatX) { if (hatX < -.5f) js("ARP.native.button(14,false)"); if (hatX > .5f) js("ARP.native.button(15,false)");
                if (hx < -.5f) js("ARP.native.button(14,true)"); if (hx > .5f) js("ARP.native.button(15,true)"); hatX = hx; }
            if (hy != hatY) { if (hatY < -.5f) js("ARP.native.button(12,false)"); if (hatY > .5f) js("ARP.native.button(13,false)");
                if (hy < -.5f) js("ARP.native.button(12,true)"); if (hy > .5f) js("ARP.native.button(13,true)"); hatY = hy; }
            // some pads send the back triggers only as analog axes (no key press): past 60% is a press, back under 30% is a release
            float lt = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE)), rt = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS));
            if (!trigL && lt > .6f) { trigL = true; js("ARP.native.button(6,true)"); } else if (trigL && lt < .3f) { trigL = false; js("ARP.native.button(6,false)"); }
            if (!trigR && rt > .6f) { trigR = true; js("ARP.native.button(7,true)"); } else if (trigR && rt < .3f) { trigR = false; js("ARP.native.button(7,false)"); }
            return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }

    class Bridge {
        @JavascriptInterface public void quit() { runOnUiThread(() -> finishAndRemoveTask()); }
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
                return "ok";
            } catch (Exception e) { Log.w("ARPCADE", "export failed: " + e); return "fail"; }
        }
    }
}
