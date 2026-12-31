package fr.nautic.test;
import android.app.*;
import android.content.*;
/** Exact local measurement alarm; the obsolete synthetic 20:00 refresh is disabled. */
public class WaterDailyReceiver extends BroadcastReceiver {
 private static final String SONAR_SLOT="fr.nautic.test.SONAR_SLOT";
 private static PendingIntent sonarIntent(Context c){return PendingIntent.getBroadcast(c,1452,new Intent(c,WaterDailyReceiver.class).setAction(SONAR_SLOT),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 static void scheduleSonar(Context c,long at){
  AlarmManager alarm=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);if(alarm==null)return;
  PendingIntent p=sonarIntent(c);alarm.cancel(p);if(at<=System.currentTimeMillis())return;
  try{alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,p);}catch(SecurityException unavailable){alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,p);}
 }
 static void cancelSonar(Context c){AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);if(a!=null)a.cancel(sonarIntent(c));}
 static void cancelLegacy(Context c){
  AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);if(a!=null)a.cancel(PendingIntent.getBroadcast(c,1450,new Intent(c,WaterDailyReceiver.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
 }
 public void onReceive(Context c,Intent intent){if(intent!=null&&SONAR_SLOT.equals(intent.getAction())){PendingResult pending=goAsync();DailyWaterSampler.clockAlarm(c,pending::finish);}}
}
