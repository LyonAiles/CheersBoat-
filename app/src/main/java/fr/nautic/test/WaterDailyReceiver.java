package fr.nautic.test;
import android.app.*;
import android.content.*;
import android.os.*;
import java.util.*;
/** Refreshes the server's existing daily mode; never uploads an uninstalled sonar reading. */
public class WaterDailyReceiver extends BroadcastReceiver {
 private static final String SONAR_SLOT="fr.nautic.test.SONAR_SLOT";
 private static PendingIntent sonarIntent(Context c){return PendingIntent.getBroadcast(c,1452,new Intent(c,WaterDailyReceiver.class).setAction(SONAR_SLOT),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 // Separate from the server's 20:00 refresh. The in-process timer remains
 // authoritative if Android does not grant exact alarms.
 static void scheduleSonar(Context c,long at){
  AlarmManager alarm=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);if(alarm==null)return;
  PendingIntent p=sonarIntent(c);alarm.cancel(p);if(at<=System.currentTimeMillis())return;
  try{alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,p);}catch(SecurityException unavailable){alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,p);}
 }
 static void cancelSonar(Context c){AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);if(a!=null)a.cancel(sonarIntent(c));}
 static void schedule(Context c,boolean retry){
  Calendar next=Calendar.getInstance(TimeZone.getTimeZone("Europe/Paris"));next.set(Calendar.HOUR_OF_DAY,20);next.set(Calendar.MINUTE,0);next.set(Calendar.SECOND,0);next.set(Calendar.MILLISECOND,0);long evening=next.getTimeInMillis();boolean overdue=evening<=System.currentTimeMillis()&&WatchService.prefs(c).getLong("dailySuccess",0)<evening;if(evening<=System.currentTimeMillis())next.add(Calendar.DATE,1);
  long at=retry?System.currentTimeMillis()+900000:overdue?System.currentTimeMillis()+5000:next.getTimeInMillis();AlarmManager alarm=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);PendingIntent p=PendingIntent.getBroadcast(c,1450,new Intent(c,WaterDailyReceiver.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,p);
 }
 public void onReceive(Context c,Intent intent){if(intent!=null&&SONAR_SLOT.equals(intent.getAction())){DailyWaterSampler.clockAlarm();return;}PendingResult result=goAsync();new Thread(()->{try{WaterLevelDialog.refreshDaily();WatchService.prefs(c).edit().putLong("dailySuccess",System.currentTimeMillis()).apply();schedule(c,false);}catch(Exception e){WatchService.prefs(c).edit().putString("dailyError","Actualisation différée").apply();schedule(c,true);}finally{result.finish();}},"nautic-daily-water").start();}
}
