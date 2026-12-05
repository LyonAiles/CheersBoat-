package fr.nautic.test;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.view.Window;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

/** Edge swipe temporarily restores Android navigation; no permanent navigation lock. */
final class NauticFullscreen {
 static void apply(Activity activity){
  Window window=activity.getWindow();
  window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
  window.setStatusBarColor(Color.TRANSPARENT);window.setNavigationBarColor(Color.TRANSPARENT);
  if(Build.VERSION.SDK_INT>=29){window.setNavigationBarContrastEnforced(false);window.setStatusBarContrastEnforced(false);}
  WindowCompat.setDecorFitsSystemWindows(window,false);
  WindowInsetsControllerCompat controller=WindowCompat.getInsetsController(window,window.getDecorView());
  controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
  controller.hide(WindowInsetsCompat.Type.systemBars());
 }
}
