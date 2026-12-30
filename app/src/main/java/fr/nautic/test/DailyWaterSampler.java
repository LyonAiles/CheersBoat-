package fr.nautic.test;

import android.app.*;
import android.content.*;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.*;
import org.json.*;
import java.util.*;

/** One in-process coordinator across the dashboard and foreground watch service. */
final class DailyWaterSampler {
 private static final Handler MAIN=new Handler(Looper.getMainLooper());
 private static Context app;private static SonarPhoneLink link,measuring;
 private static boolean foreground,background,posted,sending;
 private static JSONObject fix;private static long anchorTime,lastFixTime,lastSend,inactiveSince,nativeFixAt,nextGpsRequest;
 private static LocationManager samplerGps;
 private static double anchorLat,anchorLon;
 private static long dayStart=-1,windowStart=-1;private static int phase;
 private static double offset;private static String day,scheduledTime;
 private static volatile String status="En attente du relevé";
 private static final ArrayList<Double> windows=new ArrayList<>();
 private static final TreeMap<Integer,ArrayList<Double>> seconds=new TreeMap<>();
 private static android.content.SharedPreferences prefs(Context c){return c.getSharedPreferences("nautic_daily_water",Context.MODE_PRIVATE);}
 private static JSONObject settings(Context c){try{return new JSONObject(c.getSharedPreferences("nautic_settings",Context.MODE_PRIVATE).getString("nautic-extensions","{}"));}catch(Exception e){return new JSONObject();}}
 static String readingTime(JSONObject s){
  String value=s.optString("dailyWaterTime","18:00");
  return value.matches("(?:[01]\\d|2[0-3]):[0-5]\\d")?value:"18:00";
 }
 private static String disabledReason(Context c){
  JSONObject s=settings(c),location=s.optJSONObject("boatLocation");
  if(!s.optBoolean("dailyWaterEnabled",false))return "Relevé automatique désactivé";
  if(!Double.isFinite(s.optDouble("dailyWaterOffsetCm",Double.NaN)))return "Correction de hauteur manquante";
  if(location!=null&&!"chatillon".equals(location.optString("mode","chatillon")))return "Bief de Châtillon non sélectionné";
  if(!c.getSharedPreferences("nautic_sonarphone",Context.MODE_PRIVATE).getBoolean("knownSounder",false))return "Sondeur non repéré";
  return "";
 }
 static boolean enabled(Context c){return disabledReason(c).isEmpty();}
 static String status(){return status;}
 private static void report(String value){if(!value.equals(status)){status=value;if(app!=null){prefs(app).edit().putString("lastStatus",value).apply();OperationLog.add(app,297,"DAILY_WATER",value);}}}
 private static void fail(String reason){report(reason);abort();}
 static void foreground(Context c,SonarPhoneLink sonar){app=c.getApplicationContext();foreground=true;if(sonar!=null)link=sonar;ensureTick();}
 static void paused(){foreground=false;}
 static void background(Context c,SonarPhoneLink sonar){app=c.getApplicationContext();background=true;if(sonar!=null)link=sonar;ensureTick();}
 static void stopped(){background=false;}
 static void fix(JSONObject value){if(value!=null)MAIN.post(()->{if(System.currentTimeMillis()-nativeFixAt>20000)observe(value);});}
 // The WebView may deliver GPS fixes irregularly at rest. Use the existing
 // Android location permission for the scheduled measurement only, not all day.
 private static final LocationListener GPS=new LocationListener(){
  @Override public void onLocationChanged(Location location){
   if(samplerGps==null||location==null||!location.hasAccuracy())return;
   long now=System.currentTimeMillis();if(now-location.getTime()>20000||location.getTime()>now+5000)return;
   try{nativeFixAt=now;observe(new JSONObject().put("lat",location.getLatitude()).put("lon",location.getLongitude()).put("acc",location.getAccuracy()).put("t",location.getTime()).put("speed",location.hasSpeed()?location.getSpeed():JSONObject.NULL));}catch(Exception ignored){}
  }
  @Override public void onProviderEnabled(String provider){}
  @Override public void onProviderDisabled(String provider){}
  @Override public void onStatusChanged(String provider,int state,Bundle extras){}
 };
 private static void sampleGps(boolean needed,long now){
  // In standby WatchService already requests fresh GPS fixes every two seconds.
  if(!needed||!foreground){if(samplerGps!=null){try{samplerGps.removeUpdates(GPS);}catch(Exception ignored){}samplerGps=null;nativeFixAt=0;}return;}
  if(samplerGps!=null||now<nextGpsRequest)return;nextGpsRequest=now+30000;
  try{LocationManager manager=(LocationManager)app.getSystemService(Context.LOCATION_SERVICE);if(manager!=null&&app.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)==android.content.pm.PackageManager.PERMISSION_GRANTED&&manager.isProviderEnabled(LocationManager.GPS_PROVIDER)){manager.requestLocationUpdates(LocationManager.GPS_PROVIDER,2000,0,GPS,MAIN.getLooper());samplerGps=manager;}}catch(RuntimeException ignored){}
 }
 private static void observe(JSONObject value){
  long t=value.optLong("sourceTime",value.optLong("t",0)),now=System.currentTimeMillis();
  double lat=value.optDouble("lat",Double.NaN),lon=value.optDouble("lon",Double.NaN),acc=value.optDouble("acc",Double.NaN),speed=value.optDouble("speed",Double.NaN);
  if(t<=lastFixTime)return;long previous=lastFixTime;lastFixTime=t;fix=value;
  if(now-t>20000||t>now+5000||!Double.isFinite(acc)||acc>20||acc<0||(Double.isFinite(speed)?speed<0||speed>.35:acc>10)||!Double.isFinite(lat)||!Double.isFinite(lon)||distance(lat,lon,47.5911,2.7521)>300){
   anchorTime=0;if(dayStart>=0)fail("GPS ou arrêt non confirmé");return;
  }
  if(anchorTime==0||t-previous>20000||distance(lat,lon,anchorLat,anchorLon)>15){anchorTime=t;anchorLat=lat;anchorLon=lon;if(dayStart>=0)fail("GPS ou arrêt non confirmé");}
 }
 private static double distance(double lat,double lon,double lat2,double lon2){float[] result=new float[1];Location.distanceBetween(lat,lon,lat2,lon2,result);return result[0];}
 private static String stationaryReason(long now){
  if(fix==null||now-lastFixTime>20000||now<lastFixTime-5000)return "GPS récent indisponible";
  double lat=fix.optDouble("lat",Double.NaN),lon=fix.optDouble("lon",Double.NaN);
  if(Double.isFinite(lat)&&Double.isFinite(lon)&&distance(lat,lon,47.5911,2.7521)>300)return "Hors zone du bief de Châtillon";
  return "GPS ou arrêt non confirmé";
 }
 private static boolean stationary(long now){return fix!=null&&anchorTime>0&&lastFixTime-anchorTime>=30000&&now-lastFixTime<=20000&&now>=lastFixTime-5000;}
 private static void ensureTick(){if(!posted){posted=true;MAIN.post(TICK);}}
 private static final Runnable TICK=new Runnable(){public void run(){
  try{tick();}catch(Exception e){fail("Relevé interrompu");}
  if(foreground||background){inactiveSince=0;MAIN.postDelayed(this,1000);}else{if(inactiveSince==0)inactiveSince=System.currentTimeMillis();if(System.currentTimeMillis()-inactiveSince<5000)MAIN.postDelayed(this,1000);else{sampleGps(false,System.currentTimeMillis());abort();posted=false;inactiveSince=0;anchorTime=0;}}
 }};
 private static void tick(){
  if(!foreground&&!background){sampleGps(false,System.currentTimeMillis());return;}
  if(app==null)return;String disabled=disabledReason(app);if(!disabled.isEmpty()){sampleGps(false,System.currentTimeMillis());fail(disabled);return;}
  long now=System.currentTimeMillis();
  Calendar local=Calendar.getInstance(TimeZone.getTimeZone("Europe/Paris"));local.setTimeInMillis(now);
  String today=String.format(Locale.ROOT,"%04d-%02d-%02d",local.get(Calendar.YEAR),local.get(Calendar.MONTH)+1,local.get(Calendar.DAY_OF_MONTH));
  String configuredTime=readingTime(settings(app));
  Calendar target=(Calendar)local.clone();target.set(Calendar.HOUR_OF_DAY,Integer.parseInt(configuredTime.substring(0,2)));target.set(Calendar.MINUTE,Integer.parseInt(configuredTime.substring(3,5)));target.set(Calendar.SECOND,0);target.set(Calendar.MILLISECOND,0);long start=target.getTimeInMillis();
  boolean attempted=DailyWaterSchedule.alreadyAttempted(today,configuredTime,prefs(app).getString("attemptedSlot",""));
  sampleGps(dayStart>=0||!attempted&&now>=start-120000L&&now<=start+DailyWaterSchedule.START_GRACE,now);
  sendPending(now);
  if(dayStart<0){
   // A previous failed test at another user-selected time is not a daily lockout.
   if(!prefs(app).getString("pendingDay","").isEmpty()){report("Relevé en attente de transmission");return;}
   if(DailyWaterSchedule.alreadyAttempted(today,configuredTime,prefs(app).getString("attemptedSlot",""))){if("En attente du relevé".equals(status))report(prefs(app).getString("lastStatus","Relevé déjà tenté à cette heure"));return;}
   if(now<start){report("En attente du relevé");return;}
   if(!DailyWaterSchedule.inStartWindow(now,start)){if("En attente du relevé".equals(status))report("Créneau de relevé manqué");return;}
   if(!stationary(now)){report(stationaryReason(now));return;}
   if(!SonarPhoneLink.compatibleWifiAvailable(app)){report("Wi-Fi du sondeur indisponible");return;}
   offset=settings(app).optDouble("dailyWaterOffsetCm",Double.NaN);scheduledTime=configuredTime;
   prefs(app).edit().putString("attemptedSlot",DailyWaterSchedule.slot(today,configuredTime)).apply();day=today;dayStart=now;phase=0;windows.clear();
  }
  if(!configuredTime.equals(scheduledTime)||Double.compare(offset,settings(app).optDouble("dailyWaterOffsetCm",Double.NaN))!=0){fail("Paramètres modifiés");return;}
  if(!stationary(now)){fail(stationaryReason(now));return;}
  if(!SonarPhoneLink.compatibleWifiAvailable(app)){fail("Wi-Fi du sondeur indisponible");return;}
  long next=DailyWaterSchedule.phaseTime(dayStart,phase);
  if(windowStart<0){
   if(now<next)return;
   if(now>next+DailyWaterSchedule.PHASE_GRACE){fail("Créneau de relevé manqué");return;}
   if(link==null)link=new SonarPhoneLink(app,null,false);
   measuring=link;windowStart=now;seconds.clear();report("Mesure "+(phase+1)+"/3");
   final long begin=windowStart;
   measuring.dailyStart(raw->MAIN.post(()->collect(raw,begin)));
  }else if(now-windowStart>=30000){
   stopWindow();ArrayList<Double> medians=new ArrayList<>();
   for(ArrayList<Double> second:seconds.values())medians.add(WaterSampleMath.median(second));
   double stable=WaterSampleMath.stableWindow(medians);
   if(!Double.isFinite(stable)){fail("Mesure insuffisante ou instable");return;}
   windows.add(stable);phase++;if(phase<3)report("En attente de la mesure suivante");
   if(phase==3){
    double height=WaterSampleMath.corrected(windows,offset);
    if(Double.isFinite(height)){prefs(app).edit().putString("pendingDay",day).putString("pendingHeight",Double.toString(height)).apply();report("Relevé en attente de transmission");sendPending(now);}
    else report("Mesure insuffisante ou instable");
    abort();
   }
  }
 }
 private static void collect(String raw,long begin){
  if(windowStart!=begin||dayStart<0)return;
  try{
   JSONObject event=new JSONObject(raw);JSONArray samples=event.optJSONArray("samples");if(samples==null)return;
   for(int i=0;i<samples.length();i++){
    JSONObject s=samples.getJSONObject(i);long t=s.optLong("time",0);double depth=s.optDouble("depth",Double.NaN);
    if(t<begin||t>=begin+30000||!Double.isFinite(depth)||depth<=0||depth>30)continue;
    int second=(int)((t-begin)/1000);ArrayList<Double> bucket=seconds.computeIfAbsent(second,k->new ArrayList<>());if(bucket.size()<100)bucket.add(depth);
   }
  }catch(Exception ignored){}
 }
 private static void stopWindow(){if(measuring!=null)measuring.dailyStop();measuring=null;windowStart=-1;}
 private static void abort(){stopWindow();dayStart=-1;windows.clear();seconds.clear();}
 private static void sendPending(long now){
  if(sending||now-lastSend<60000)return;
  String date=prefs(app).getString("pendingDay",""),value=prefs(app).getString("pendingHeight","");
  if(date.isEmpty()||value.isEmpty())return;lastSend=now;sending=true;
  final Context context=app;
  new Thread(()->{
   WaterLevelDialog.PublishResult result=WaterLevelDialog.PublishResult.UNCONFIRMED;
   try{result=WaterLevelDialog.publishSonar(date,Double.parseDouble(value));}catch(Exception ignored){}
   final WaterLevelDialog.PublishResult outcome=result;
   MAIN.post(()->{sending=false;
    if(outcome!=WaterLevelDialog.PublishResult.UNCONFIRMED){
     prefs(context).edit().remove("pendingDay").remove("pendingHeight").apply();
     if(outcome==WaterLevelDialog.PublishResult.CONFIRMED){report("Relevé transmis et vérifié");notice(context,date,Double.parseDouble(value));}
     else report("Hauteur déjà renseignée");
    }
   });
  },"nautic-daily-sonar-upload").start();
 }
 private static void notice(Context context,String date,double value){
  NotificationManager nm=context.getSystemService(NotificationManager.class);if(nm==null)return;
  if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel("nautic_water_daily","Hauteur d’eau quotidienne",NotificationManager.IMPORTANCE_DEFAULT));
  PendingIntent open=PendingIntent.getActivity(context,1451,new Intent(context,BoatActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(context,"nautic_water_daily"):new Notification.Builder(context);
  try{nm.notify(1451,b.setSmallIcon(android.R.drawable.ic_menu_compass).setContentTitle("Mon bateau · hauteur d’eau").setContentText(String.format(Locale.FRANCE,"Relevé sondeur vérifié : %.3f m · %s",value,date)).setContentIntent(open).setAutoCancel(true).build());}catch(SecurityException ignored){}
 }
}
