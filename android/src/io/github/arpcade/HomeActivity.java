package io.github.arpcade;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;

/* ARPCADE MODE: a handheld that starts in ARPCADE, and comes back to it with Home.
   It exists in the handheld builds, the owner's and plain (build.sh leaves it out of a store build; Build 78: plain is the handheld lent to a player), it is switched off in the manifest, and it is switched on only
   on a gaming handheld where a computer has written the setting:
       adb shell settings put global arpcade_mode <package of a second game, or 1>
   ARPCADE is then opened once, and this screen made the home screen (cmd package set-home-activity). It draws nothing and only decides where Home goes:
     the device starts, or Home from anywhere else      ARPCADE
     Home while ARPCADE is in front                     the second game (without one: Android's home screen)
     Home twice, or QUIT in ARPCADE's menu              Android's own home screen, with every app and Settings
     the screen sleeps and wakes                        right where it was, in every game and app (Android lets no app open itself in the dark)
   The way back: settings delete global arpcade_mode. The next Home opens Android's home screen and this one switches itself off. */
public class HomeActivity extends Activity {
    static final String KEY = "arpcade_mode";
    static volatile long leftAt = -60000, quitAt = -60000;   // when ARPCADE was last in front, and when QUIT was last picked (MainActivity writes both)
    private static long homeAt = -60000;

    private static String mode(Context c) { try { String v = Settings.Global.getString(c.getContentResolver(), KEY); return v == null || v.equals("0") ? "" : v.trim(); } catch (Exception e) { return ""; } }
    /* called at every launch of the game: this screen is available exactly where it was asked for */
    static void sync(Context c, boolean allowed) {
        PackageManager pm = c.getPackageManager(); ComponentName me = new ComponentName(c, HomeActivity.class);
        int want = allowed && !mode(c).isEmpty() ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DEFAULT;
        try { if (pm.getComponentEnabledSetting(me) != want) pm.setComponentEnabledSetting(me, want, PackageManager.DONT_KILL_APP); } catch (IllegalArgumentException e) { }   // (a build without this screen)
    }

    @Override protected void onResume() {
        super.onResume();
        long now = SystemClock.uptimeMillis(), before = homeAt; homeAt = now;
        String other = mode(this);
        if (other.isEmpty()) { android(); sync(this, false); return; }
        boolean gone = swiped();
        if (gone || now - quitAt < 3000 || now - before < 1200 || failing()) { android(); return; }
        if (now - leftAt > 1200) { game(this); return; }
        Intent i = getPackageManager().getLaunchIntentForPackage(other);
        if (i == null || !go(this, i)) android();
    }
    /* (Build 78, Zac 12-25: "a swipe leaves it closed") ARPCADE swiped away in the recent-apps screen (or CLEAR ALL) opened again at once: Android goes
       home, more than 1.2 s after ARPCADE left the front, and the swipe takes the process (leftAt and quitAt with it), so this screen took it for Home from
       anywhere else. Now the moment ARPCADE leaves the front stays on disk until it is back in front or this screen next shows; if ARPCADE's task is gone
       by then, it was closed from recent apps: Android's own home screen, as after QUIT. (A moment from before the device restarted does not count.) */
    static void left(Context c, boolean out) { try { SharedPreferences.Editor e = c.getSharedPreferences("home", MODE_PRIVATE).edit(); if (out) e.putLong("out", SystemClock.elapsedRealtime()).putInt("boot", boot(c)); else e.remove("out"); e.apply(); } catch (Exception x) { } }
    private static int boot(Context c) { return Settings.Global.getInt(c.getContentResolver(), Settings.Global.BOOT_COUNT, -1); }
    private boolean swiped() {
        SharedPreferences p = getSharedPreferences("home", MODE_PRIVATE); long out = p.getLong("out", -1); int b = p.getInt("boot", -2); p.edit().remove("out").commit();
        if (out < 0 || out > SystemClock.elapsedRealtime() || b != boot(this)) return false;
        try { for (android.app.ActivityManager.AppTask t : ((android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE)).getAppTasks()) {
            try { ComponentName k = t.getTaskInfo().baseIntent.getComponent(); if (k != null && k.getClassName().equals(MainActivity.class.getName())) return false; } catch (Exception x) { } } }
        catch (Exception x) { return false; }   // (not knowing: as before)
        return true;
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
