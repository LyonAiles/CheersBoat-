package fr.nautic.test;
import android.app.*;
import android.content.*;
import android.os.Build;
/** Exact local measurement alarm; the obsolete synthetic 20:00 refresh is disabled. */
public class WaterDailyReceiver extends BroadcastReceiver {
 private static final String SONAR_SLOT="fr.nautic.test.SONAR_SLOT";
 private static PendingIntent sonarIntent(Context c){return PendingIntent.getBroadcast(c,1452,new Intent(c,WaterDailyReceiver.class).setAction(SONAR_SLOT),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 static boolean exactAllowed(Context c){
  AlarmManager alarm=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
  return alarm!=null&&(Build.VERSION.SDK_INT<31||alarm.canScheduleExactAlarms());
 }
 static String scheduleSonar(Context c,long at){
  AlarmManager alarm=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);if(alarm==null)return "UNAVAILABLE";
  PendingIntent p=sonarIntent(c);alarm.cancel(p);if(at<=System.currentTimeMillis())return "PAST";
  try{alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,p);return "EXACT";}catch(SecurityException unavailable){alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,p);return "APPROXIMATE";}
 }
 static void cancelSonar(Context c){AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);if(a!=null)a.cancel(sonarIntent(c));}
 static void cancelLegacy(Context c){
  AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);if(a!=null)a.cancel(PendingIntent.getBroadcast(c,1450,new Intent(c,WaterDailyReceiver.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
 }
 public void onReceive(Context c,Intent intent){
  if(intent==null)return;String action=intent.getAction();
  if(SONAR_SLOT.equals(action)){PendingResult pending=goAsync();DailyWaterSampler.clockAlarm(c,pending::finish);}
  else if(Intent.ACTION_BOOT_COMPLETED.equals(action)||Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)||AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED.equals(action))DailyWaterSampler.rearmFromSystem(c);
 }
}
