package fr.nautic.test;

import android.app.*;
import android.content.*;
import android.location.Location;
import android.os.*;
import org.json.*;
import java.util.*;

/** One in-process coordinator across the dashboard and foreground watch service. */
final class DailyWaterSampler {
 private static final Handler MAIN=new Handler(Looper.getMainLooper());
 private static Context app;private static SonarPhoneLink link,measuring;
 private static boolean foreground,background,posted,sending;
 private static JSONObject fix;private static long anchorTime,lastFixTime,lastSend,inactiveSince;
 private static double anchorLat,anchorLon;
 private static long dayStart=-1,windowStart=-1;private static int phase;
 private static double offset;private static String day,scheduledTime;
 private static final ArrayList<Double> windows=new ArrayList<>();
 private static final TreeMap<Integer,ArrayList<Double>> seconds=new TreeMap<>();
 private static android.content.SharedPreferences prefs(Context c){return c.getSharedPreferences("nautic_daily_water",Context.MODE_PRIVATE);}
 private static JSONObject settings(Context c){try{return new JSONObject(c.getSharedPreferences("nautic_settings",Context.MODE_PRIVATE).getString("nautic-extensions","{}"));}catch(Exception e){return new JSONObject();}}
 static String readingTime(JSONObject s){
  String value=s.optString("dailyWaterTime","18:00");
  return value.matches("(?:[01]\\d|2[0-3]):[0-5]\\d")?value:"18:00";
 }
 static boolean enabled(Context c){
  JSONObject s=settings(c),location=s.optJSONObject("boatLocation");
  return s.optBoolean("dailyWaterEnabled",false)&&Double.isFinite(s.optDouble("dailyWaterOffsetCm",Double.NaN))&&(location==null||"chatillon".equals(location.optString("mode","chatillon")))&&c.getSharedPreferences("nautic_sonarphone",Context.MODE_PRIVATE).getBoolean("knownSounder",false);
 }
 static void foreground(Context c,SonarPhoneLink sonar){app=c.getApplicationContext();foreground=true;if(sonar!=null)link=sonar;ensureTick();}
 static void paused(){foreground=false;}
 static void background(Context c,SonarPhoneLink sonar){app=c.getApplicationContext();background=true;if(sonar!=null)link=sonar;ensureTick();}
 static void stopped(){background=false;}
 static void fix(JSONObject value){if(value!=null)MAIN.post(()->observe(value));}
 private static void observe(JSONObject value){
  long t=value.optLong("sourceTime",value.optLong("t",0)),now=System.currentTimeMillis();
  double lat=value.optDouble("lat",Double.NaN),lon=value.optDouble("lon",Double.NaN),acc=value.optDouble("acc",Double.NaN),speed=value.optDouble("speed",Double.NaN);
  if(t<=lastFixTime)return;long previous=lastFixTime;lastFixTime=t;fix=value;
  if(now-t>20000||t>now+5000||!Double.isFinite(acc)||acc>20||acc<0||(Double.isFinite(speed)?speed<0||speed>.35:acc>10)||!Double.isFinite(lat)||!Double.isFinite(lon)||distance(lat,lon,47.5911,2.7521)>300){
   anchorTime=0;if(dayStart>=0)abort();return;
  }
  if(anchorTime==0||t-previous>20000||distance(lat,lon,anchorLat,anchorLon)>15){anchorTime=t;anchorLat=lat;anchorLon=lon;if(dayStart>=0)abort();}
 }
 private static double distance(double lat,double lon,double lat2,double lon2){float[] result=new float[1];Location.distanceBetween(lat,lon,lat2,lon2,result);return result[0];}
 private static boolean stationary(long now){return fix!=null&&anchorTime>0&&lastFixTime-anchorTime>=30000&&now-lastFixTime<=20000&&now>=lastFixTime-5000;}
 private static void ensureTick(){if(!posted){posted=true;MAIN.post(TICK);}}
 private static final Runnable TICK=new Runnable(){public void run(){
  try{tick();}catch(Exception e){abort();}
  if(foreground||background){inactiveSince=0;MAIN.postDelayed(this,1000);}else{if(inactiveSince==0)inactiveSince=System.currentTimeMillis();if(System.currentTimeMillis()-inactiveSince<5000)MAIN.postDelayed(this,1000);else{abort();posted=false;inactiveSince=0;anchorTime=0;}}
 }};
 private static void tick(){
  if(!foreground&&!background)return;
  if(app==null||!enabled(app)){abort();return;}
  long now=System.currentTimeMillis();
  Calendar local=Calendar.getInstance(TimeZone.getTimeZone("Europe/Paris"));local.setTimeInMillis(now);
  String today=String.format(Locale.ROOT,"%04d-%02d-%02d",local.get(Calendar.YEAR),local.get(Calendar.MONTH)+1,local.get(Calendar.DAY_OF_MONTH));
  String configuredTime=readingTime(settings(app));
  Calendar target=(Calendar)local.clone();target.set(Calendar.HOUR_OF_DAY,Integer.parseInt(configuredTime.substring(0,2)));target.set(Calendar.MINUTE,Integer.parseInt(configuredTime.substring(3,5)));target.set(Calendar.SECOND,0);target.set(Calendar.MILLISECOND,0);long start=target.getTimeInMillis();
  sendPending(now);
  if(dayStart<0){
   if(now<start||now+630000>=nextMidnight(local)||today.equals(prefs(app).getString("attempted",""))||!stationary(now)||!SonarPhoneLink.compatibleWifiAvailable(app)||!prefs(app).getString("pendingDay","").isEmpty())return;
   offset=settings(app).optDouble("dailyWaterOffsetCm",Double.NaN);scheduledTime=configuredTime;
   prefs(app).edit().putString("attempted",today).apply();day=today;dayStart=now;phase=0;windows.clear();
  }
  if(!configuredTime.equals(scheduledTime)||!stationary(now)||!SonarPhoneLink.compatibleWifiAvailable(app)||Double.compare(offset,settings(app).optDouble("dailyWaterOffsetCm",Double.NaN))!=0){abort();return;}
  long next=dayStart+phase*300000L;
  if(windowStart<0){
   if(now<next)return;
   if(now>next+5000){abort();return;}
   if(link==null)link=new SonarPhoneLink(app,null,false);
   measuring=link;windowStart=now;seconds.clear();
   final long begin=windowStart;
   measuring.dailyStart(raw->MAIN.post(()->collect(raw,begin)));
  }else if(now-windowStart>=30000){
   stopWindow();ArrayList<Double> medians=new ArrayList<>();
   for(ArrayList<Double> second:seconds.values())medians.add(WaterSampleMath.median(second));
   double stable=WaterSampleMath.stableWindow(medians);
   if(!Double.isFinite(stable)){abort();return;}
   windows.add(stable);phase++;
   if(phase==3){
    double height=WaterSampleMath.corrected(windows,offset);
    if(Double.isFinite(height)){prefs(app).edit().putString("pendingDay",day).putString("pendingHeight",Double.toString(height)).apply();sendPending(now);}
    abort();
   }
  }
 }
 private static long nextMidnight(Calendar local){Calendar next=(Calendar)local.clone();next.add(Calendar.DAY_OF_MONTH,1);next.set(Calendar.HOUR_OF_DAY,0);next.set(Calendar.MINUTE,0);next.set(Calendar.SECOND,0);next.set(Calendar.MILLISECOND,0);return next.getTimeInMillis();}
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
     if(outcome==WaterLevelDialog.PublishResult.CONFIRMED)notice(context,date,Double.parseDouble(value));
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
