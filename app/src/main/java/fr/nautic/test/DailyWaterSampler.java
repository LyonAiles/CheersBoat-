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
 private static boolean foreground,background,sending;
 private static JSONObject fix;private static long anchorTime,lastFixTime,lastSend,inactiveSince,nativeFixAt,nextGpsRequest,nextCheckAt,armedAt;
 private static LocationManager samplerGps;
 private static double anchorLat,anchorLon;private static long movingSince;
 private static boolean lastExactAllowed;
 private static long dayStart=-1,windowStart=-1,windowElapsed;
 private static final int MIN_STABLE_SECONDS=8;
 private static volatile int measuredSeconds;
 private static double offset;private static String day,scheduledTime,sensorState="";
 private static volatile String status="En attente du relevé";
 private static volatile boolean dailyActive;
 private static String dueSlot="",dueDay="";
 private static final DailyWaterValidation validation=new DailyWaterValidation();
 private static final Runnable WINDOW_END=()->ensureTick();
 private static final TreeMap<Integer,ArrayList<Double>> seconds=new TreeMap<>();
 private static android.content.SharedPreferences prefs(Context c){return c.getSharedPreferences("nautic_daily_water",Context.MODE_PRIVATE);}
 private static JSONObject settings(Context c){try{return new JSONObject(c.getSharedPreferences("nautic_settings",Context.MODE_PRIVATE).getString("nautic-extensions","{}"));}catch(Exception e){return new JSONObject();}}
 static String readingTime(JSONObject s){
  String value=s.optString("dailyWaterTime","18:00");
  return value.matches("(?:[01]\\d|2[0-3]):[0-5]\\d")?value:"18:00";
 }
 // The only switch that can prevent a new physical attempt is the user's
 // explicit daily enable setting. GPS, zone and correction govern publication.
 static boolean enabled(Context c){return settings(c).optBoolean("dailyWaterEnabled",false);}
 private static boolean selectedBief(JSONObject s){JSONObject loc=s.optJSONObject("boatLocation");return loc==null||"chatillon".equals(loc.optString("mode","chatillon"));}
 static String status(){return status;}
 static int measuredSeconds(){return measuredSeconds;}
 static boolean active(){return dailyActive;}
 static boolean isForeground(){return foreground;}
 static void settingsChanged(){MAIN.post(()->{if(foreground||background)ensureTick();});}
 static void clockAlarm(Context context,Runnable finished){
  app=context.getApplicationContext();
  OperationLog.add(app,297,"DAILY_CLOCK","ALARM_RECEIVED");
  if(!foreground&&!background&&enabled(app)&&!WatchService.running())WatchService.backgroundClock(app,link);
  if(foreground||background){OperationLog.add(app,297,"DAILY_CLOCK","ALARM");ensureTick();finished.run();}
  else if(enabled(app)){
   // The alarm may awaken a process whose standby was lost; never pretend
   // the acquisition ran. Give the service a moment to establish itself.
   MAIN.postDelayed(()->{try{if(!foreground&&!background&&enabled(app)){
    String date=localDay(System.currentTimeMillis()),time=readingTime(settings(app));
    if(!DailyWaterSchedule.alreadyAttempted(date,time,prefs(app).getString("attemptedSlot",""))){
     dueDay=date;dueSlot=DailyWaterSchedule.slot(date,time);dailyActive=true;fail("Veille Android indisponible");
     Calendar tomorrow=Calendar.getInstance(TimeZone.getTimeZone("Europe/Paris"));tomorrow.add(Calendar.DATE,1);tomorrow.set(Calendar.HOUR_OF_DAY,Integer.parseInt(time.substring(0,2)));tomorrow.set(Calendar.MINUTE,Integer.parseInt(time.substring(3,5)));tomorrow.set(Calendar.SECOND,0);tomorrow.set(Calendar.MILLISECOND,0);armDate(tomorrow.getTimeInMillis());
    }
   }}finally{finished.run();}},5000);
  }else finished.run();
 }
 static void rearmFromSystem(Context context){
  app=context.getApplicationContext();
  if(!enabled(app)||!WatchService.prefs(app).getBoolean("allowed",true)){armDate(0);return;}
  long now=System.currentTimeMillis();String date=localDay(now),time=readingTime(settings(app));
  Calendar target=Calendar.getInstance(TimeZone.getTimeZone("Europe/Paris"));target.set(Calendar.HOUR_OF_DAY,Integer.parseInt(time.substring(0,2)));target.set(Calendar.MINUTE,Integer.parseInt(time.substring(3,5)));target.set(Calendar.SECOND,0);target.set(Calendar.MILLISECOND,0);
  long at=target.getTimeInMillis();
  if(DailyWaterSchedule.alreadyAttempted(date,time,prefs(app).getString("attemptedSlot",""))||now>at+DailyWaterSchedule.START_GRACE){target.add(Calendar.DATE,1);at=target.getTimeInMillis();}
  else if(now>=at)at=now+1000;
  armedAt=0;armDate(at);
 }
 private static void armDate(long at){
  if(app==null)return;
  boolean exactAllowed=WaterDailyReceiver.exactAllowed(app);
  if(armedAt==at&&lastExactAllowed==exactAllowed)return;
  armedAt=at;lastExactAllowed=exactAllowed;
  try{
   if(at>0){String mode=WaterDailyReceiver.scheduleSonar(app,at);OperationLog.add(app,297,"DAILY_CLOCK","ARM "+mode+" "+at);}
   else WaterDailyReceiver.cancelSonar(app);
  }catch(RuntimeException failure){OperationLog.add(app,297,"DAILY_CLOCK","ARM_FAILED "+failure.getClass().getSimpleName());}
 }
 private static void report(String value){if(!value.equals(status)){status=value;if(app!=null){prefs(app).edit().putString("lastStatus",value).apply();OperationLog.add(app,297,"DAILY_WATER",value);}}}
 private static void fail(String reason){
  report(reason);
  if(dailyActive&&app!=null&&!dueSlot.isEmpty()){
   prefs(app).edit().putString("attemptedSlot",dueSlot).putString("lastStatus",reason).remove("inProgressSlot").apply();
   notice(app,dueDay,Double.NaN,"Échec du relevé : "+reason);
  }
  abort();
 }
 private static String localDay(long now){
  Calendar c=Calendar.getInstance(TimeZone.getTimeZone("Europe/Paris"));c.setTimeInMillis(now);
  return String.format(Locale.ROOT,"%04d-%02d-%02d",c.get(Calendar.YEAR),c.get(Calendar.MONTH)+1,c.get(Calendar.DAY_OF_MONTH));
 }
 private static void due(String slot,String date){
  if(slot.equals(dueSlot)&&dailyActive)return;
  dueSlot=slot;dueDay=date;dailyActive=true;
  prefs(app).edit().putString("inProgressSlot",slot).apply();report("Relevé quotidien en cours");
 }
 static void foreground(Context c,SonarPhoneLink sonar){app=c.getApplicationContext();foreground=true;if(sonar!=null)link=sonar;ensureTick();}
 static void paused(){foreground=false;ensureTick();}
 static void background(Context c,SonarPhoneLink sonar){app=c.getApplicationContext();background=true;if(sonar!=null)link=sonar;ensureTick();}
 static void stopped(){background=false;if(foreground)ensureTick();}
 static void fix(JSONObject value){if(value!=null)MAIN.post(()->{if(System.currentTimeMillis()-nativeFixAt>20000)observe(value);});}
 // The WebView may deliver GPS fixes irregularly at rest. Use the existing
 // Android location permission for the scheduled measurement only, not all day.
 private static final LocationListener GPS=new LocationListener(){
  @Override public void onLocationChanged(Location location){
   if(samplerGps==null||location==null||!location.hasAccuracy())return;
   long now=System.currentTimeMillis();if(now-location.getTime()>20000||location.getTime()>now+5000)return;
   try{if(location.getAccuracy()<=20)nativeFixAt=now;observe(new JSONObject().put("lat",location.getLatitude()).put("lon",location.getLongitude()).put("acc",location.getAccuracy()).put("t",location.getTime()).put("speed",location.hasSpeed()?location.getSpeed():JSONObject.NULL));}catch(Exception ignored){}
  }
  @Override public void onProviderEnabled(String provider){}
  @Override public void onProviderDisabled(String provider){}
  @Override public void onStatusChanged(String provider,int state,Bundle extras){}
 };
 private static void sampleGps(boolean needed,long now){
  // The AIS watch already has GPS; a sonar-only standby uses GPS on demand.
  if(!needed||(!foreground&&!background)||(!foreground&&WatchService.hasAisGps())){if(samplerGps!=null){try{samplerGps.removeUpdates(GPS);}catch(Exception ignored){}samplerGps=null;nativeFixAt=0;}return;}
  if(samplerGps!=null||now<nextGpsRequest)return;nextGpsRequest=now+30000;
  try{LocationManager manager=(LocationManager)app.getSystemService(Context.LOCATION_SERVICE);if(manager!=null&&app.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)==android.content.pm.PackageManager.PERMISSION_GRANTED&&manager.isProviderEnabled(LocationManager.GPS_PROVIDER)){manager.requestLocationUpdates(LocationManager.GPS_PROVIDER,2000,0,GPS,MAIN.getLooper());samplerGps=manager;}}catch(RuntimeException ignored){}
 }
 private static void observe(JSONObject value){
  long t=value.optLong("sourceTime",value.optLong("t",0)),now=System.currentTimeMillis();
  double lat=value.optDouble("lat",Double.NaN),lon=value.optDouble("lon",Double.NaN),acc=value.optDouble("acc",Double.NaN),speed=value.optDouble("speed",Double.NaN);
  if(t<=lastFixTime||now-t>30000||t>now+5000||!Double.isFinite(acc)||acc>20||acc<0||
     !Double.isFinite(lat)||!Double.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||
     ((!Double.isFinite(speed)||speed<0)&&acc>10))return;
  long previous=lastFixTime;lastFixTime=t;fix=value;
  // A single noisy speed or position update at the dock is not proof of movement.
  boolean moving=Double.isFinite(speed)&&speed>=0&&speed>.5;
  if(moving){if(movingSince==0)movingSince=t;}else movingSince=0;
  if(dayStart>=0&&!inBief())validation.reject("Hors zone du bief de Châtillon");
  if(anchorTime==0||t-previous>30000||distance(lat,lon,anchorLat,anchorLon)>30||
      movingSince>0&&t-movingSince>=10000){
   anchorTime=t;anchorLat=lat;anchorLon=lon;if(dayStart>=0)validation.reject("GPS ou arrêt non confirmé");
  }

 }
 private static double distance(double lat,double lon,double lat2,double lon2){float[] result=new float[1];Location.distanceBetween(lat,lon,lat2,lon2,result);return result[0];}
 private static boolean freshGps(long now){return fix!=null&&now-lastFixTime<=30000&&now>=lastFixTime-5000;}
 private static boolean stationary(long now){return fix!=null&&anchorTime>0&&movingSince==0&&lastFixTime-anchorTime>=30000&&now-lastFixTime<=30000&&now>=lastFixTime-5000;}
 private static boolean inBief(){return fix!=null&&distance(fix.optDouble("lat",Double.NaN),fix.optDouble("lon",Double.NaN),47.5911,2.7521)<=300;}
 private static void ensureTick(){MAIN.removeCallbacks(TICK);MAIN.post(TICK);}
 private static final Runnable TICK=new Runnable(){public void run(){
  nextCheckAt=System.currentTimeMillis()+30000;
  try{tick();}catch(Exception e){fail("Relevé interrompu");}
  if(foreground||background){inactiveSince=0;MAIN.postDelayed(this,Math.max(250,Math.min(30000,nextCheckAt-System.currentTimeMillis())));}else{if(inactiveSince==0)inactiveSince=System.currentTimeMillis();if(System.currentTimeMillis()-inactiveSince<5000)MAIN.postDelayed(this,1000);else{sampleGps(false,System.currentTimeMillis());if(dailyActive)fail("Veille Android interrompue");else abort();inactiveSince=0;anchorTime=0;}}
 }};
 private static void tick(){
  if(!foreground&&!background){sampleGps(false,System.currentTimeMillis());if(app!=null&&(!enabled(app)||!WatchService.prefs(app).getBoolean("allowed",true)))armDate(0);return;}
  if(app==null)return;if(!enabled(app)){sampleGps(false,System.currentTimeMillis());armDate(0);fail("Relevé automatique désactivé");return;}
  long now=System.currentTimeMillis();
  Calendar local=Calendar.getInstance(TimeZone.getTimeZone("Europe/Paris"));local.setTimeInMillis(now);
  String today=localDay(now);
  String configuredTime=readingTime(settings(app));
  Calendar target=(Calendar)local.clone();target.set(Calendar.HOUR_OF_DAY,Integer.parseInt(configuredTime.substring(0,2)));target.set(Calendar.MINUTE,Integer.parseInt(configuredTime.substring(3,5)));target.set(Calendar.SECOND,0);target.set(Calendar.MILLISECOND,0);long start=target.getTimeInMillis();
  boolean attempted=DailyWaterSchedule.alreadyAttempted(today,configuredTime,prefs(app).getString("attemptedSlot",""));
  // Schedule preflight against the actual local date/time, independent of WebView.
  // Once near the slot, keep one small timer until the single physical window ends.
  nextCheckAt=DailyWaterSchedule.nextCheck(now,start,attempted,dayStart>=0);
  if(!attempted&&now<start)armDate(start);
  else if(attempted||now>start+DailyWaterSchedule.START_GRACE){Calendar tomorrow=(Calendar)target.clone();tomorrow.add(Calendar.DATE,1);armDate(tomorrow.getTimeInMillis());}
  else armDate(0);
  sampleGps(dayStart>=0||!attempted&&now>=start-120000L&&now<=start+DailyWaterSchedule.START_GRACE,now);
  sendPending(now);
  if(dayStart<0){
   // A previous failed test at another user-selected time is not a daily lockout.
   String slot=DailyWaterSchedule.slot(today,configuredTime);
   if(dailyActive&&!slot.equals(dueSlot))fail("Paramètres modifiés");
   if(DailyWaterSchedule.alreadyAttempted(today,configuredTime,prefs(app).getString("attemptedSlot",""))){
    // A previous process may have died between recording the attempt and finishing it.
    if(slot.equals(prefs(app).getString("inProgressSlot",""))){due(slot,today);fail("Relevé interrompu par Android");}
    else if("En attente du relevé".equals(status))report(prefs(app).getString("lastStatus","Relevé déjà tenté à cette heure"));
    if(!sending)WatchService.finishClockOnly();return;
   }
   if(now<start){report("En attente du relevé");if(!sending)WatchService.finishClockOnly();return;}
   if(!DailyWaterSchedule.inStartWindow(now,start)){
    String reason="Créneau de relevé manqué";
    due(slot,today);fail(reason);return;
   }
   due(slot,today);
   if(!slot.equals(prefs(app).getString("clockSlot",""))){prefs(app).edit().putString("clockSlot",slot).apply();OperationLog.add(app,297,"DAILY_CLOCK","DUE "+slot);}
   offset=settings(app).optDouble("dailyWaterOffsetCm",Double.NaN);scheduledTime=configuredTime;
   prefs(app).edit().putString("attemptedSlot",DailyWaterSchedule.slot(today,configuredTime)).apply();day=today;dayStart=now;measuredSeconds=0;validation.clear();
   OperationLog.add(app,297,"DAILY_CLOCK","ACQUISITION_START "+slot);
   Calendar tomorrow=(Calendar)target.clone();tomorrow.add(Calendar.DATE,1);armDate(tomorrow.getTimeInMillis());
  }
  if(!configuredTime.equals(scheduledTime)){fail("Heure du relevé modifiée");return;}
  JSONObject currentSettings=settings(app);
  double currentOffset=currentSettings.optDouble("dailyWaterOffsetCm",Double.NaN);
  validation.configuration(selectedBief(currentSettings),currentOffset);
  if(Double.compare(offset,currentOffset)!=0)validation.reject("Correction de hauteur modifiée");
  // Latch invalid observations without interrupting the physical window.
  validation.gps(freshGps(now),inBief(),stationary(now),false);
  if(windowStart<0){
   validation.gps(freshGps(now),inBief(),stationary(now),true);
   if(link==null)link=new SonarPhoneLink(app,null,false);
   measuring=link;windowStart=now;windowElapsed=SystemClock.elapsedRealtime();seconds.clear();sensorState="";measuredSeconds=0;
   report("Recherche du SP200A…");
   final long begin=windowStart;
   OperationLog.add(app,297,"DAILY_SENSOR","START 15s");
   measuring.dailyStart(raw->MAIN.post(()->collect(raw,begin)));
   MAIN.removeCallbacks(WINDOW_END);MAIN.postDelayed(WINDOW_END,DailyWaterSchedule.WINDOW);
  }else if(DailyWaterSchedule.windowFinished(windowElapsed,SystemClock.elapsedRealtime())){
   stopWindow();ArrayList<Double> medians=new ArrayList<>();
   for(ArrayList<Double> second:seconds.values())medians.add(WaterSampleMath.median(second));
   double stable=WaterSampleMath.stableWindow(medians,MIN_STABLE_SECONDS);
   validation.gps(freshGps(now),inBief(),stationary(now),true);
   // Save diagnostics separately from the height; a failure is never a water level.
   try{
    JSONArray rawWindows=new JSONArray().put(Double.isFinite(stable)?stable:JSONObject.NULL);
    prefs(app).edit().putString("lastAttemptDay",day).putString("lastAttemptWindows",rawWindows.toString()).putInt("lastAttemptSeconds",medians.size()).apply();
   }catch(Exception ignored){}
   double height=WaterSampleMath.correctedSingle(stable,offset);
   ArrayList<String> failures=new ArrayList<>();
   if(!Double.isFinite(stable)){
    if(medians.isEmpty())failures.add(DailyWaterFailure.sensor(sensorState));
    else if(medians.size()<MIN_STABLE_SECONDS)failures.add("Mesure insuffisante ("+medians.size()+"/"+MIN_STABLE_SECONDS+" s)");
    else failures.add("Mesure instable");
   }
   failures.addAll(validation.reasons());
   if(!Double.isFinite(height)&&failures.isEmpty())failures.add("Hauteur corrigée invalide");
   OperationLog.add(app,297,"DAILY_SENSOR","END 15s · "+medians.size()+" s · "+sensorState);
   if(!failures.isEmpty()||!Double.isFinite(height)){
    String reason=failures.isEmpty()?"Hauteur corrigée invalide":android.text.TextUtils.join(" ; ",failures);
    if(Double.isFinite(stable))reason+=String.format(Locale.FRANCE," · profondeur mesurée %.3f m (non publiée)",stable);
    fail(reason);return;
   }
   prefs(app).edit().putString("lastLocalDay",day).putString("lastLocalHeight",Double.toString(height)).apply();
   queueReading(day,height);report("Relevé en attente de transmission");
   sendPending(now);
   prefs(app).edit().remove("inProgressSlot").apply();abort();
  }
 }
 private static void collect(String raw,long begin){
  if(windowStart!=begin||dayStart<0)return;
  try{
   JSONObject event=new JSONObject(raw);if(!"sonarphone".equals(event.optString("source")))return;String state=event.optString("state",sensorState);
   if(!state.equals(sensorState)){
    sensorState=state;
    report("LIVE".equals(state)?"SP200A · réception active":"SEARCH".equals(state)?"Recherche du SP200A…":DailyWaterFailure.sensor(state));
   }
   JSONArray samples=event.optJSONArray("samples");if(samples==null)return;
   for(int i=0;i<samples.length();i++){
    JSONObject s=samples.getJSONObject(i);long t=s.optLong("time",0);double depth=s.optDouble("depth",Double.NaN);
    if(t<begin||t>=begin+DailyWaterSchedule.WINDOW||!Double.isFinite(depth)||depth<=0||depth>30)continue;
    int second=(int)((t-begin)/1000);ArrayList<Double> bucket=seconds.computeIfAbsent(second,k->new ArrayList<>());if(bucket.size()<100)bucket.add(depth);measuredSeconds=seconds.size();
   }
  }catch(Exception ignored){}
 }
 private static void stopWindow(){MAIN.removeCallbacks(WINDOW_END);if(measuring!=null)measuring.dailyStop();measuring=null;windowStart=-1;}
 private static void abort(){stopWindow();dayStart=-1;dailyActive=false;dueSlot="";dueDay="";seconds.clear();validation.clear();if(!sending)WatchService.finishClockOnly();}
 private static JSONObject pending(){
  try{
   JSONObject queue=new JSONObject(prefs(app).getString("pendingReadings","{}"));
   String oldDate=prefs(app).getString("pendingDay",""),oldHeight=prefs(app).getString("pendingHeight","");
   if(!oldDate.isEmpty()&&!oldHeight.isEmpty()){
    if(!queue.has(oldDate))queue.put(oldDate,Double.parseDouble(oldHeight));
    prefs(app).edit().putString("pendingReadings",queue.toString()).remove("pendingDay").remove("pendingHeight").apply();
   }
   return queue;
  }catch(Exception e){return new JSONObject();}
 }
 private static void queueReading(String date,double height){
  try{JSONObject queue=pending();queue.put(date,height);prefs(app).edit().putString("pendingReadings",queue.toString()).apply();}catch(Exception ignored){}
 }
 private static void sendPending(long now){
  if(sending||now-lastSend<60000)return;
  JSONObject queue=pending();ArrayList<String> dates=new ArrayList<>();for(Iterator<String> it=queue.keys();it.hasNext();)dates.add(it.next());
  if(dates.isEmpty())return;Collections.sort(dates);
  String date=dates.get(0);double value=queue.optDouble(date,Double.NaN);if(!Double.isFinite(value))return;lastSend=now;sending=true;
  final Context context=app;
  new Thread(()->{
   WaterLevelDialog.PublishResult result=WaterLevelDialog.PublishResult.UNCONFIRMED;
   String error="Réponse serveur non confirmée";
   try{result=WaterLevelDialog.publishSonar(date,value);}catch(Exception failure){error=DailyWaterFailure.transmission(failure);}
   final WaterLevelDialog.PublishResult outcome=result;final String reason=error;
   MAIN.post(()->{sending=false;
    if(outcome!=WaterLevelDialog.PublishResult.UNCONFIRMED){
     JSONObject remaining=pending();
     if(Double.compare(remaining.optDouble(date,Double.NaN),value)==0){remaining.remove(date);prefs(context).edit().putString("pendingReadings",remaining.toString()).apply();}
     prefs(context).edit().remove("uploadFailure:"+date).apply();
     if(outcome==WaterLevelDialog.PublishResult.CONFIRMED){
      if(dayStart<0&&!dailyActive)report("Relevé transmis et vérifié");
      notice(context,date,value,"Relevé sondeur vérifié");
     }else{
      if(dayStart<0&&!dailyActive)report("Hauteur déjà renseignée");
      notice(context,date,value,"Relevé non transmis : hauteur déjà renseignée");
     }
    }else{
     String message="Échec de transmission : "+reason+" · mesure conservée, nouvel essai automatique";
     if(!message.equals(prefs(context).getString("uploadFailure:"+date,""))){
      prefs(context).edit().putString("uploadFailure:"+date,message).apply();
      notice(context,date,value,message);
     }
     if(dayStart<0&&!dailyActive)report(message);
    }
    if(dayStart<0&&!dailyActive)WatchService.finishClockOnly();
   });
  },"nautic-daily-sonar-upload").start();
 }
 private static void notice(Context context,String date,double value,String label){
  NotificationManager nm=context.getSystemService(NotificationManager.class);if(nm==null)return;
  if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel("nautic_water_daily","Hauteur d’eau quotidienne",NotificationManager.IMPORTANCE_DEFAULT));
  PendingIntent open=PendingIntent.getActivity(context,1451,new Intent(context,BoatActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(context,"nautic_water_daily"):new Notification.Builder(context);
  String message=Double.isFinite(value)?String.format(Locale.FRANCE,"%s · %.3f m · %s",label,value,date):label+" · "+date;
  try{nm.notify(1451,b.setSmallIcon(android.R.drawable.ic_menu_compass).setContentTitle("Mon bateau · hauteur d’eau").setContentText(message).setStyle(new Notification.BigTextStyle().bigText(message)).setContentIntent(open).setAutoCancel(true).build());}catch(SecurityException ignored){OperationLog.add(context,297,"DAILY_NOTIFICATION","Permission refusée");}
 }
}
