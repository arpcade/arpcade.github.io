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

/* ARPCADE on Android handhelds: the game runs from the files inside this app (no internet needed).
   The handheld's buttons and sticks are passed straight to the game, so it never depends on the browser's gamepad support. */
public class MainActivity extends Activity {
    private WebView web;
    private float hatX = 0, hatY = 0;
    private boolean trigL = false, trigR = false;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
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
        // the game's own messages (diagnostics, errors) go to the device log: adb logcat -s ARPCADE
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) { Log.i("ARPCADE", m.message() + (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR ? " @" + m.sourceId() + ":" + m.lineNumber() : "")); return true; }
        });
        web.setFocusable(false);                         // keys come to the activity, which forwards them
        setContentView(web);
        hideBars();
        web.loadUrl("file:///android_asset/www/index.html?nova&native");
    }

    private void hideBars() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(); }
    @Override protected void onPause() { super.onPause(); js("ARP.native.reset()"); hatX = 0; hatY = 0; trigL = false; trigR = false; web.onPause(); }   // nothing stays held while the game is in the background
    @Override protected void onResume() { super.onResume(); web.onResume(); hideBars(); }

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
            default: return -1;
        }
    }
    private void js(String code) { web.evaluateJavascript("window.ARP&&ARP.native&&" + code, null); }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int s = slot(e.getKeyCode());
        if (s < 0) return super.dispatchKeyEvent(e);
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
                try (java.io.FileOutputStream o = new java.io.FileOutputStream(new java.io.File(dir, name))) { o.write(data); }
                return "ok";
            } catch (Exception e) { Log.w("ARPCADE", "export failed: " + e); return "fail"; }
        }
    }
}
