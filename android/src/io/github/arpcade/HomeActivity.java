package io.github.arpcade;

import android.app.Activity;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;

/* ARPCADE MODE: a handheld that starts, and wakes, in ARPCADE.
   It exists only in the owner's build (build.sh leaves it out of the store and plain ones), it is switched off in the manifest, and it is switched on only
   on a gaming handheld where a computer has written the setting:
       adb shell settings put global arpcade_mode <package of a second game, or 1>
   ARPCADE is then opened once, and this screen made the home screen (cmd package set-home-activity). It draws nothing and only decides where Home goes:
     the device starts, or Home from anywhere else      ARPCADE
     Home while ARPCADE is in front                     the second game (without one: Android's home screen)
     Home twice, or QUIT in ARPCADE's menu              Android's own home screen, with every app and Settings
     the screen sleeps on Android's home screen         it wakes in ARPCADE
     the screen sleeps in any other game or app         it wakes right there, in that game
   To know which of the last two it is, ARPCADE asks Android what was last in front, which the computer allows once:
       adb shell appops set io.github.arpcade GET_USAGE_STATS allow
   Without it nothing is ever put in front of what was there.
   The way back: settings delete global arpcade_mode. The next Home opens Android's home screen and this one switches itself off. */
public class HomeActivity extends Activity {
    static final String KEY = "arpcade_mode";
    static volatile long leftAt = -60000, quitAt = -60000;   // when ARPCADE was last in front, and when QUIT was last picked (MainActivity writes both)
    private static long homeAt = -60000;
    private static boolean watching = false;

    private static String mode(Context c) { try { String v = Settings.Global.getString(c.getContentResolver(), KEY); return v == null || v.equals("0") ? "" : v.trim(); } catch (Exception e) { return ""; } }
    /* called at every launch of the game: this screen is available exactly where it was asked for */
    static void sync(Context c, boolean allowed) {
        PackageManager pm = c.getPackageManager(); ComponentName me = new ComponentName(c, HomeActivity.class);
        int want = allowed && !mode(c).isEmpty() ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DEFAULT;
        try { if (pm.getComponentEnabledSetting(me) != want) pm.setComponentEnabledSetting(me, want, PackageManager.DONT_KILL_APP); } catch (IllegalArgumentException e) { }   // (a build without this screen)
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (watching) return; watching = true; final Context app = getApplicationContext();
        // the screen goes dark on Android's home screen: an open ARPCADE is put in front, so that is what it wakes to (Android lets the home app do this).
        // One that is not open starts with the light: a page loaded in the dark has no size yet. Another game in front is left alone
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON);
        app.registerReceiver(new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) { if (!mode(app).isEmpty() && MainActivity.alive == Intent.ACTION_SCREEN_OFF.equals(i.getAction()) && onHomeScreen(app)) game(app); }
        }, f);
    }
    /* was a home screen the last thing in front? Not knowing counts as no */
    private static boolean onHomeScreen(Context c) {
        String top = null;
        try { long t = System.currentTimeMillis(); UsageEvents es = ((UsageStatsManager) c.getSystemService(Context.USAGE_STATS_SERVICE)).queryEvents(t - 86400000L, t); UsageEvents.Event e = new UsageEvents.Event();
            while (es != null && es.getNextEvent(e)) if (e.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND) top = e.getPackageName(); } catch (Exception e) { Log.w("ARPCADE", "home: " + e); }
        if (top == null || top.equals(c.getPackageName())) return false;   // (ARPCADE itself in front needs no help)
        for (ResolveInfo r : c.getPackageManager().queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)) if (r.priority >= 0 && r.activityInfo.packageName.equals(top)) return true;
        return false;
    }
    @Override protected void onResume() {
        super.onResume();
        long now = SystemClock.uptimeMillis(), before = homeAt; homeAt = now;
        String other = mode(this);
        if (other.isEmpty()) { android(); sync(this, false); return; }
        if (now - quitAt < 3000 || now - before < 1200 || failing()) { android(); return; }
        if (now - leftAt > 1200) { game(this); return; }
        Intent i = getPackageManager().getLaunchIntentForPackage(other);
        if (i == null || !go(this, i)) android();
    }
    /* if ARPCADE could not stay open (three starts from here within half a minute of each other), Android's home screen comes instead: never a loop */
    private boolean failing() {
        if (MainActivity.alive) return false;
        SharedPreferences p = getSharedPreferences("home", MODE_PRIVATE); long t = System.currentTimeMillis(), last = p.getLong("t", 0); int n = t - last >= 0 && t - last < 30000 ? p.getInt("n", 0) + 1 : 1;
        p.edit().putLong("t", t).putInt("n", n).commit(); return n > 3;
    }
    private static boolean go(Context c, Intent i) { try { c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION)); return true; } catch (Exception e) { Log.w("ARPCADE", "home: " + e); return false; } }
    private static void game(Context c) { go(c, new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setClass(c, MainActivity.class)); }
    private void android() {   // the device's own home screen
        Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME); ResolveInfo best = null;
        for (ResolveInfo r : getPackageManager().queryIntentActivities(home, 0)) { if (r.activityInfo.packageName.equals(getPackageName()) || r.priority < 0) continue;
            if (best == null || r.activityInfo.packageName.equals("com.android.launcher3")) best = r; }
        if (best == null || !go(this, home.setClassName(best.activityInfo.packageName, best.activityInfo.name))) go(this, new Intent(Settings.ACTION_SETTINGS));
    }
}
