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
 /** The dashboard alone can draw in the cutout strip; other native screens
     keep their existing safe presentation. */
 static void applyDashboard(Activity activity){
  if(Build.VERSION.SDK_INT>=28){
   Window window=activity.getWindow();
   WindowManager.LayoutParams params=window.getAttributes();
   if(params.layoutInDisplayCutoutMode!=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES){
    params.layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
    window.setAttributes(params);
   }
  }
  apply(activity);
 }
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
