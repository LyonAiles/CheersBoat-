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
 private static long lastSend,inactiveSince,nativeFixAt,nextGpsRequest,nextCheckAt,armedAt;
 private static LocationManager samplerGps;
 private static boolean lastExactAllowed;
 private static String lastSendKey="";
 private static long dayStart=-1,windowStart=-1,windowElapsed,stationDeadline;
 private static double stationLat=Double.NaN,stationLon=Double.NaN;
 private static final StationaryGpsGate station=new StationaryGpsGate();
 private static final int MIN_STABLE_SECONDS=8;
 private static volatile int measuredSeconds;
 private static double offset;private static String day,scheduledTime,sensorState="";
 private static volatile String status="En attente du relevé";
 private static volatile boolean dailyActive;
 private static String dueSlot="",dueDay="";
 private static final DailyWaterValidation validation=new DailyWaterValidation(),publicationValidation=new DailyWaterValidation();
 private static final Runnable WINDOW_END=()->ensureTick();
 private static final TreeMap<Integer,ArrayList<Double>> seconds=new TreeMap<>();
 private static android.content.SharedPreferences prefs(Context c){return c.getSharedPreferences("nautic_daily_water",Context.MODE_PRIVATE);}
 private static JSONObject settings(Context c){try{return new JSONObject(c.getSharedPreferences("nautic_settings",Context.MODE_PRIVATE).getString("nautic-extensions","{}"));}catch(Exception e){return new JSONObject();}}
 static String readingTime(JSONObject s){
  String value=s.optString("dailyWaterTime","18:00");
  return value.matches("(?:[01]\\d|2[0-3]):[0-5]\\d")?value:"18:00";
 }
 // The last real depth survives restarts; migrate only physical readings,
 // never the corrected water level or historical estimates.
 static double lastDepth(Context c){
  android.content.SharedPreferences p=prefs(c);
  try{
   if(p.contains("lastRealDepth"))return Double.parseDouble(p.getString("lastRealDepth","NaN"));
   JSONArray old=new JSONArray(p.getString("lastAttemptWindows","[]"));
   double depth=old.optDouble(0,Double.NaN);
   android.content.SharedPreferences.Editor edit=p.edit().putString("lastRealDepth",DepthProtectionPolicy.real(depth)?Double.toString(depth):"NaN");
   if(DepthProtectionPolicy.real(depth)){
    String date=p.getString("lastAttemptDay",""),previousStatus=p.getString("lastStatus","");
    double saved=Double.NaN;try{saved=Double.parseDouble(p.getString("lastLocalHeight","NaN"));}catch(Exception ignored){}
    double corrected=WaterSampleMath.correctedSingle(depth,settings(c).optDouble("dailyWaterOffsetCm",Double.NaN));
    if(!date.isEmpty()&&date.equals(p.getString("lastLocalDay",""))&&
        (previousStatus.equals("Relevé transmis et vérifié")||previousStatus.equals("Relevé en attente de transmission")||Math.abs(saved-corrected)<=.001))
     edit.putString("lastTrendDepth",Double.toString(depth));
   }
   edit.apply();return depth;
  }catch(Exception ignored){}

  return Double.NaN;
 }
 static boolean enabled(Context c){return DepthProtectionPolicy.enabled(settings(c).optBoolean("dailyWaterEnabled",false),lastDepth(c));}
 private static boolean rapid(Context c){return DepthProtectionPolicy.rapid(lastDepth(c));}
 private static double threshold(Context c){return DepthProtectionPolicy.dropCm(settings(c).optDouble("dailyWaterDropCm",DepthProtectionPolicy.DEFAULT_DROP_CM));}
 private static boolean retryPending(Context c){
  return prefs(c).getLong("retryAt",0)>0&&readingTime(settings(c)).equals(prefs(c).getString("retryFor",""));
 }
 private static void clearRetry(Context c){
  prefs(c).edit().remove("retryAt").remove("retryFor").remove("retryCandidate").remove("retryLat").remove("retryLon").apply();
 }
 private static DailyWaterSchedule.Slot planned(Context c,long now){
  android.content.SharedPreferences p=prefs(c);String configured=readingTime(settings(c)),attempted=p.getString("attemptedSlot","");
  DailyWaterSchedule.Slot normal=DailyWaterSchedule.plan(now,configured,rapid(c),attempted);
  if(!retryPending(c)){if(p.contains("retryAt"))clearRetry(c);return normal;}
  long retry=p.getLong("retryAt",0);
  // If Android missed a retry, schedule a new actual acquisition, not a
  // fabricated backdated reading. Do not alter an in-progress attempt.
  if(dayStart<0&&now-retry>DailyWaterSchedule.START_GRACE){retry=DailyWaterSchedule.retryAt(now);p.edit().putLong("retryAt",retry).apply();}
  return DailyWaterSchedule.withRetry(normal,retry,configured,attempted);
 }
 private static double savedDouble(android.content.SharedPreferences p,String key){
  try{return Double.parseDouble(p.getString(key,"NaN"));}catch(Exception ignored){return Double.NaN;}
 }
 private static boolean previousAtStation(android.content.SharedPreferences p,String latKey,String lonKey){
  return StationaryGpsGate.near(savedDouble(p,latKey),savedDouble(p,lonKey),stationLat,stationLon);
 }
 // Independent of the safety alarms: a suspect jump must be confirmed by
 // another stable physical window at the same mooring before publication.
 private static double comparisonDepth(){
  android.content.SharedPreferences p=prefs(app);
  if(retryPending(app))return previousAtStation(p,"retryLat","retryLon")?savedDouble(p,"retryCandidate"):Double.NaN;
  return previousAtStation(p,"lastTrendLat","lastTrendLon")?savedDouble(p,"lastTrendDepth"):Double.NaN;
 }
 private static boolean coherentWindow(double depth,double reference){
  return !DepthProtectionPolicy.real(reference)?!retryPending(app):WaterSampleMath.coherent(reference,depth,threshold(app));
 }
 private static void retryLater(long now,String reason,double candidate){
  android.content.SharedPreferences.Editor e=prefs(app).edit().putLong("retryAt",DailyWaterSchedule.retryAt(now))
   .putString("retryFor",readingTime(settings(app))).putString("retryCandidate",Double.toString(candidate))
   .putString("retryLat",Double.toString(stationLat)).putString("retryLon",Double.toString(stationLon))
   .putString("attemptedSlot",dueSlot).remove("inProgressSlot");
  String result=reason+" · nouvel essai prévu";
  e.putString("lastScheduledAttemptResult",result).apply();report(result);
  OperationLog.add(app,297,"DAILY_SENSOR","RETRY "+result);
  abort();scheduleNext(now);
 }
 private static void scheduleNext(long now){
  if(app==null)return;
  if(!enabled(app)||!foreground&&!background&&!WatchService.prefs(app).getBoolean("allowed",true)){armDate(0);return;}
  DailyWaterSchedule.Slot slot=planned(app,now);armDate(slot.at>now?slot.at:now+1000);
 }
 static String protectionInfo(Context c){
  JSONObject info=new JSONObject();try{
   double depth=lastDepth(c);boolean active=enabled(c);android.content.SharedPreferences p=prefs(c);
   info.put("depth",DepthProtectionPolicy.real(depth)?depth:JSONObject.NULL)
    .put("depthAt",p.getLong("lastRealDepthAt",0))
    .put("lastAttemptAt",p.getLong("lastScheduledAttemptAt",0))
    .put("lastAttemptResult",!dailyActive&&!p.getString("inProgressSlot","").isEmpty()?"Relevé interrompu par Android":p.getString("lastScheduledAttemptResult",""))
    .put("lastValidatedAt",p.getLong("lastCoherentAt",p.getLong("lastTrendAt",0)))
    .put("backgroundAllowed",WatchService.prefs(c).getBoolean("allowed",true))
    .put("enabled",active).put("forced",DepthProtectionPolicy.band(depth)>0).put("rapid",rapid(c))
    .put("nextAt",active?planned(c,System.currentTimeMillis()).at:0).put("thresholdCm",threshold(c));
  }catch(Exception ignored){}return info.toString();
 }
 static void manualDepth(Context context,double depth,long observed){
  if(!DepthProtectionPolicy.real(depth))return;
  MAIN.post(()->{
   long now=System.currentTimeMillis();if(dayStart>=0||observed>now+1000||now-observed>30000)return;
   Context c=context.getApplicationContext();if(app==null)app=c;
   if(observed<=prefs(c).getLong("lastRealDepthAt",0))return;
   int before=DepthProtectionPolicy.band(lastDepth(c));
   prefs(c).edit().putString("lastRealDepth",Double.toString(depth)).putLong("lastRealDepthAt",observed).apply();
   if(before!=DepthProtectionPolicy.band(depth)){scheduleNext(now);if(foreground||background)ensureTick();}
  });
 }
 private static boolean selectedBief(JSONObject s){JSONObject loc=s.optJSONObject("boatLocation");return loc==null||"chatillon".equals(loc.optString("mode","chatillon"));}
 static String status(Context c){if(dailyActive)return status;android.content.SharedPreferences p=prefs(c);return !p.getString("inProgressSlot","").isEmpty()?"Relevé interrompu par Android":p.getString("lastStatus",status);}
 static int measuredSeconds(){return measuredSeconds;}
 static boolean active(){return dailyActive;}
 // Explicit navigation resume cancels the present optional reading/retry only.
 // Preserve accepted measurements, queued publication, and future safety slots.
 static void cancelForNavigation(Context context){
  MAIN.post(()->{
   app=context.getApplicationContext();
   if(!dailyActive)return;
   android.content.SharedPreferences.Editor edit=prefs(app).edit().remove("inProgressSlot")
    .putString("lastScheduledAttemptResult","Relevé interrompu par Reprise");
   if(dailyActive&&!dueSlot.isEmpty())edit.putString("attemptedSlot",dueSlot);
   if(retryPending(app))edit.putLong("retryAt",DailyWaterSchedule.retryAt(System.currentTimeMillis()));
   edit.apply();report("Relevé interrompu par Reprise");abort();
   scheduleNext(System.currentTimeMillis());
  });
 }

 static boolean isForeground(){return foreground;}
 static void settingsChanged(){MAIN.post(()->{if(foreground||background)ensureTick();});}
 static void clockAlarm(Context context,Runnable finished){
  app=context.getApplicationContext();
  OperationLog.add(app,297,"DAILY_CLOCK","ALARM_RECEIVED");
  long now=System.currentTimeMillis(),alarmAt=prefs(app).getLong("armedTarget",0);
  if(!enabled(app)||!foreground&&!background&&!WatchService.prefs(app).getBoolean("allowed",true)){armDate(0);finished.run();return;}
  // Distinguish an actually missed programmed alarm from merely opening the
  // application between two surveillance slots.
  if(alarmAt>0&&now-alarmAt>DailyWaterSchedule.START_GRACE&&retryPending(app)&&alarmAt==prefs(app).getLong("retryAt",0)){
   prefs(app).edit().putLong("retryAt",DailyWaterSchedule.retryAt(now)).apply();scheduleNext(now);finished.run();return;
  }
  if(alarmAt>0&&now-alarmAt>DailyWaterSchedule.START_GRACE){
   DailyWaterSchedule.Slot missed=DailyWaterSchedule.plan(alarmAt,readingTime(settings(app)),rapid(app),"");
   if(dayStart<0&&!missed.key.equals(prefs(app).getString("attemptedSlot",""))){
    due(missed.key,missed.day);fail("Créneau de relevé manqué");finished.run();return;
   }
  }
  final DailyWaterSchedule.Slot expected=planned(app,now);
  if(!foreground&&!background&&!WatchService.running())WatchService.backgroundClock(app,link);
  if(foreground||background){OperationLog.add(app,297,"DAILY_CLOCK","ALARM");ensureTick();finished.run();}
  else{
   MAIN.postDelayed(()->{try{
    if(!foreground&&!background&&enabled(app)&&expected.at<=System.currentTimeMillis()&&
       !expected.key.equals(prefs(app).getString("attemptedSlot",""))){
     due(expected.key,expected.day);fail("Veille Android indisponible");
    }else if(!foreground&&!background)scheduleNext(System.currentTimeMillis());
   }finally{finished.run();}},5000);
  }
 }
 static void rearmFromSystem(Context context){
  app=context.getApplicationContext();armedAt=-1;
  if(!enabled(app)||!WatchService.prefs(app).getBoolean("allowed",true)){armDate(0);return;}
  scheduleNext(System.currentTimeMillis());
 }
 private static void armDate(long at){
  if(app==null)return;
  boolean exactAllowed=WaterDailyReceiver.exactAllowed(app);
  if(armedAt==at&&lastExactAllowed==exactAllowed)return;
  armedAt=at;lastExactAllowed=exactAllowed;
  prefs(app).edit().putLong("armedTarget",at).apply();
  try{
   if(at>0){String mode=WaterDailyReceiver.scheduleSonar(app,at);OperationLog.add(app,297,"DAILY_CLOCK","ARM "+mode+" "+at);}
   else WaterDailyReceiver.cancelSonar(app);
  }catch(RuntimeException failure){OperationLog.add(app,297,"DAILY_CLOCK","ARM_FAILED "+failure.getClass().getSimpleName());}
 }
 private static void report(String value){if(!value.equals(status)){status=value;if(app!=null){prefs(app).edit().putString("lastStatus",value).apply();OperationLog.add(app,297,"DAILY_WATER",value);}}}
 private static void fail(String reason){
  if(dailyActive&&app!=null&&!dueSlot.isEmpty()&&enabled(app)&&retryPending(app)&&!reason.equals("Heure du relevé modifiée")){
   retryLater(System.currentTimeMillis(),reason,Double.NaN);return;
  }
  report(reason);
  if(dailyActive&&app!=null&&!dueSlot.isEmpty()){
   prefs(app).edit().putString("attemptedSlot",dueSlot).putString("lastStatus",reason).putString("lastScheduledAttemptResult",reason).remove("inProgressSlot").apply();
   notice(app,dueDay,Double.NaN,"Échec du relevé : "+reason);
  }
  scheduleNext(System.currentTimeMillis());abort();
 }
 private static void due(String slot,String date){
  if(slot.equals(dueSlot)&&dailyActive)return;
  dueSlot=slot;dueDay=date;dailyActive=true;
  android.content.SharedPreferences p=prefs(app);
  android.content.SharedPreferences.Editor attempt=p.edit().putString("inProgressSlot",slot).putString("lastScheduledAttemptResult","Relevé quotidien en cours");
  if(!slot.equals(p.getString("lastScheduledAttemptSlot","")))attempt.putString("lastScheduledAttemptSlot",slot).putLong("lastScheduledAttemptAt",System.currentTimeMillis());
  attempt.apply();report("Relevé quotidien en cours");
 }
 static void foreground(Context c,SonarPhoneLink sonar){app=c.getApplicationContext();foreground=true;if(sonar!=null)link=sonar;ensureTick();}
 static void paused(){foreground=false;ensureTick();}
 static void background(Context c,SonarPhoneLink sonar){app=c.getApplicationContext();background=true;if(sonar!=null)link=sonar;ensureTick();}
 static void stopped(){background=false;if(foreground)ensureTick();}
 static void fix(JSONObject value){if(value!=null)MAIN.post(()->{if(System.currentTimeMillis()-nativeFixAt>StationaryGpsGate.FRESH_MS)position(value.optLong("sourceTime",value.optLong("t",0)),value.optDouble("lat",Double.NaN),value.optDouble("lon",Double.NaN));});}
 private static boolean position(long time,double lat,double lon){
  boolean accepted=station.fix(time,lat,lon,System.currentTimeMillis());
  if(!accepted)return false;
  if(windowStart>=0){
   validation.gpsPoint(time,lat,lon);
   if(!StationaryGpsGate.near(stationLat,stationLon,lat,lon)||!validation.valid())fail("Déplacement GPS supérieur à 20 m");
  }
  return true;
 }
 // Forward native positions independently of accuracy or speed filters used
 // by navigation. Native GPS is preferred over WebView fixes when available.
 static void nativePosition(Location location){
  if(location==null)return;
  final long time=location.getTime();final double lat=location.getLatitude(),lon=location.getLongitude();
  MAIN.post(()->{if(position(time,lat,lon))nativeFixAt=System.currentTimeMillis();});
 }
 // The WebView may deliver GPS fixes irregularly at rest. Use the existing
 // Android location permission for the scheduled measurement only, not all day.
 private static final LocationListener GPS=new LocationListener(){
  @Override public void onLocationChanged(Location location){
   if(samplerGps!=null)nativePosition(location);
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
 private static void ensureTick(){MAIN.removeCallbacks(TICK);MAIN.post(TICK);}
 private static final Runnable TICK=new Runnable(){public void run(){
  nextCheckAt=System.currentTimeMillis()+30000;
  try{tick();}catch(Exception e){fail("Relevé interrompu");}
  if(foreground||background){inactiveSince=0;MAIN.postDelayed(this,Math.max(250,Math.min(30000,nextCheckAt-System.currentTimeMillis())));}else{if(inactiveSince==0)inactiveSince=System.currentTimeMillis();if(System.currentTimeMillis()-inactiveSince<5000)MAIN.postDelayed(this,1000);else{sampleGps(false,System.currentTimeMillis());if(dailyActive)fail("Veille Android interrompue");else abort();inactiveSince=0;}}
 }};
 private static void tick(){
  if(!foreground&&!background){sampleGps(false,System.currentTimeMillis());if(app!=null&&(!enabled(app)||!WatchService.prefs(app).getBoolean("allowed",true)))armDate(0);return;}
  if(app==null)return;
  long now=System.currentTimeMillis();sendPending(now);
  if(!enabled(app)){clearRetry(app);sampleGps(false,now);armDate(0);if(dailyActive)fail("Relevé automatique désactivé");else if(!sending)WatchService.finishClockOnly();return;}
  String configuredTime=readingTime(settings(app));
  if(dayStart<0){
   // A previous process may have died after storing the slot.
   String interrupted=prefs(app).getString("inProgressSlot","");
   if(!interrupted.isEmpty()){
    due(interrupted,interrupted.split("@",2)[0]);fail("Relevé interrompu par Android");return;
   }
   DailyWaterSchedule.Slot slot=planned(app,now);long start=slot.at;
   boolean attempted=slot.key.equals(prefs(app).getString("attemptedSlot",""));
   nextCheckAt=DailyWaterSchedule.nextCheck(now,start,attempted,false);
   sampleGps(!attempted&&now>=start-120000L&&now<=start+DailyWaterSchedule.START_GRACE,now);
   if(now<start){armDate(start);if(!sending)WatchService.finishClockOnly();return;}
   if(attempted){scheduleNext(now);if(!sending)WatchService.finishClockOnly();return;}
   if(!DailyWaterSchedule.inStartWindow(now,start)){
    due(slot.key,slot.day);fail("Créneau de relevé manqué");return;
   }
   due(slot.key,slot.day);
   if(!slot.key.equals(prefs(app).getString("clockSlot",""))){prefs(app).edit().putString("clockSlot",slot.key).apply();OperationLog.add(app,297,"DAILY_CLOCK","DUE "+slot.key);}
   offset=settings(app).optDouble("dailyWaterOffsetCm",Double.NaN);scheduledTime=configuredTime;
   prefs(app).edit().putString("attemptedSlot",slot.key).apply();day=slot.day;dayStart=now;stationDeadline=start+DailyWaterSchedule.START_GRACE;measuredSeconds=0;validation.clear();publicationValidation.clear();
   OperationLog.add(app,297,"DAILY_CLOCK","ACQUISITION_START "+slot.key);
   scheduleNext(now);
  }else{nextCheckAt=now+1000;sampleGps(true,now);}
  if(!configuredTime.equals(scheduledTime)){fail("Heure du relevé modifiée");return;}
  JSONObject currentSettings=settings(app);
  double currentOffset=currentSettings.optDouble("dailyWaterOffsetCm",Double.NaN);
  publicationValidation.configuration(selectedBief(currentSettings),currentOffset);
  if(Double.compare(offset,currentOffset)!=0)publicationValidation.reject("Correction de hauteur modifiée");
  if(windowStart<0){
   // No automatic sounding, even at shallow depths, until recent GPS points
   // establish a stationary boat. A missed stationary window is not a reading.
   if(now>stationDeadline||!station.stationary(now)){
    if(now>=stationDeadline){fail(station.fresh(now)?"Relevé ignoré : bateau en mouvement ou immobilité non confirmée":"Relevé ignoré : GPS indisponible");return;}
    report("Vérification de l’immobilité GPS…");nextCheckAt=now+1000;return;
   }
   stationLat=station.latitude();stationLon=station.longitude();
   if(link==null)link=new SonarPhoneLink(app,null,false);
   measuring=link;windowStart=now;windowElapsed=SystemClock.elapsedRealtime();validation.beginGps(windowStart);seconds.clear();sensorState="";measuredSeconds=0;
   report("Recherche du SP200A…");
   final long begin=windowStart;
   OperationLog.add(app,297,"DAILY_SENSOR","START 30s");
   measuring.dailyStart(raw->MAIN.post(()->collect(raw,begin)));
   MAIN.removeCallbacks(WINDOW_END);MAIN.postDelayed(WINDOW_END,DailyWaterSchedule.WINDOW);
  }else if(DailyWaterSchedule.windowFinished(windowElapsed,SystemClock.elapsedRealtime())){
   stopWindow();ArrayList<Double> medians=new ArrayList<>();
   for(ArrayList<Double> second:seconds.values())medians.add(WaterSampleMath.median(second));
   double stable=WaterSampleMath.stableWindow(medians,MIN_STABLE_SECONDS);
   validation.finishGps();
   if(!station.fresh(now))validation.reject("GPS indisponible en fin de relevé");
   // Save diagnostics separately from the height; a failure is never a water level.
   try{
    JSONArray rawWindows=new JSONArray().put(Double.isFinite(stable)?stable:JSONObject.NULL);
    prefs(app).edit().putString("lastAttemptDay",day).putString("lastAttemptWindows",rawWindows.toString()).putInt("lastAttemptSeconds",medians.size()).apply();
   }catch(Exception ignored){}
   ArrayList<String> failures=new ArrayList<>();
   if(!Double.isFinite(stable)){
    if(medians.isEmpty())failures.add(DailyWaterFailure.sensor(sensorState));
    else if(medians.size()<MIN_STABLE_SECONDS)failures.add("Mesure insuffisante ("+medians.size()+"/"+MIN_STABLE_SECONDS+" s)");
    else failures.add("Mesure instable");
   }
   failures.addAll(validation.reasons());
   OperationLog.add(app,297,"DAILY_SENSOR","END 30s · "+medians.size()+" s · "+sensorState);
   if(!failures.isEmpty()||!DepthProtectionPolicy.real(stable)){
    String reason=failures.isEmpty()?"Mesure instable":android.text.TextUtils.join(" ; ",failures);
    if(Double.isFinite(stable))reason+=String.format(Locale.FRANCE," · profondeur mesurée %.3f m (non publiée)",stable);
    if(validation.valid()&&!Double.isFinite(stable)&&(!medians.isEmpty()||retryPending(app))){
     retryLater(now,reason,Double.NaN);return;
    }
    fail(reason);return;
   }
   double reference=comparisonDepth();boolean coherent=coherentWindow(stable,reference);
   if(!prefs(app).contains("lastCoherentAt"))prefs(app).edit().putLong("lastCoherentAt",prefs(app).getLong("lastTrendAt",0)).apply();
   // A good real echo still drives protective depth and alarms immediately,
   // even if the inter-window comparison requires a confirmation.
   recordProtectionDepth(stable,now);
   if(!coherent){
    String reason=DepthProtectionPolicy.real(reference)?String.format(Locale.FRANCE,"Écart entre relevés : %+.1f cm · confirmation nécessaire",(stable-reference)*100):"Mesure stable à confirmer";
    retryLater(now,reason,stable);return;
   }
   clearRetry(app);
   prefs(app).edit().putLong("lastCoherentAt",now).apply();
   scheduleNext(now); // New actual depth can shorten or lengthen the next interval.
   double height=WaterSampleMath.correctedSingle(stable,offset);
   // Every validated reading feeds the selected bief, with its actual acquisition timestamp.
   if(selectedBief(currentSettings)){
    failures.addAll(publicationValidation.reasons());
    if(!Double.isFinite(height)&&failures.isEmpty())failures.add("Hauteur corrigée invalide");
    if(!failures.isEmpty()||!Double.isFinite(height)){
     String reason=(failures.isEmpty()?"Hauteur corrigée invalide":android.text.TextUtils.join(" ; ",failures))+
      String.format(Locale.FRANCE," · profondeur mesurée %.3f m (non publiée)",stable);
     fail(reason);return;
    }
    String measuredDay=measurementDate(now);
    prefs(app).edit().putString("lastLocalDay",measuredDay).putString("lastLocalHeight",Double.toString(height)).putLong("lastLocalAt",now).apply();
    queueReading(now,height);report("Relevé en attente de transmission");sendPending(now);
   }else{
    String message=String.format(Locale.FRANCE,"Profondeur relevée : %.3f m",stable);report(message);
    notice(app,day,stable,"Relevé de surveillance enregistré");
   }
   prefs(app).edit().putString("lastScheduledAttemptResult","Mesure réelle validée").remove("inProgressSlot").apply();abort();

  }
 }
 private static void recordProtectionDepth(double depth,long now){
  android.content.SharedPreferences p=prefs(app);
  double previous=Double.NaN;try{previous=Double.parseDouble(p.getString("lastTrendDepth","NaN"));}catch(Exception ignored){}
  // Do not compare two different moorings or inherit a trend from a moving boat.
  double previousLat=Double.NaN,previousLon=Double.NaN;
  try{previousLat=Double.parseDouble(p.getString("lastTrendLat","NaN"));previousLon=Double.parseDouble(p.getString("lastTrendLon","NaN"));}catch(Exception ignored){}
  boolean samePlace=StationaryGpsGate.near(previousLat,previousLon,stationLat,stationLon);
  DepthProtectionPolicy.Trend trend=samePlace?DepthProtectionPolicy.trend(previous,depth,p.getBoolean("depthFalling",false),threshold(app)):DepthProtectionPolicy.Trend.NONE;
  p.edit().putString("lastRealDepth",Double.toString(depth)).putLong("lastRealDepthAt",now)
   .putString("previousTrendDepth",Double.toString(samePlace?previous:Double.NaN)).putString("lastTrendDepth",Double.toString(depth)).putLong("lastTrendAt",now)
   .putString("lastTrendLat",Double.toString(stationLat)).putString("lastTrendLon",Double.toString(stationLon))
   .putBoolean("depthFalling",trend!=DepthProtectionPolicy.Trend.NONE).apply();
  if(trend!=DepthProtectionPolicy.Trend.NONE)depthWarning(previous,depth,trend==DepthProtectionPolicy.Trend.ALARM);
 }
 private static void depthWarning(double previous,double depth,boolean alarm){
  if(app==null)return;
  NotificationManager nm=app.getSystemService(NotificationManager.class);if(nm==null)return;
  String channel=alarm?"nautic_depth_drop_alarm":"nautic_depth_drop_notice";
  android.net.Uri sound=android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_ALARM);
  if(Build.VERSION.SDK_INT>=26){
   NotificationChannel c=new NotificationChannel(channel,alarm?"Alarme de baisse de profondeur":"Baisse de profondeur",alarm?NotificationManager.IMPORTANCE_HIGH:NotificationManager.IMPORTANCE_DEFAULT);
   if(alarm){c.setSound(sound,new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_ALARM).build());c.enableVibration(true);}
   nm.createNotificationChannel(c);
  }
  PendingIntent open=PendingIntent.getActivity(app,1453,new Intent(app,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  String message=String.format(Locale.FRANCE,"%.3f m → %.3f m (−%.1f cm)",previous,depth,(previous-depth)*100);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(app,channel):new Notification.Builder(app);
  if(alarm&&Build.VERSION.SDK_INT<26)b.setSound(sound,new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_ALARM).build()).setPriority(Notification.PRIORITY_HIGH);
  try{nm.notify(alarm?1454:1453,b.setSmallIcon(android.R.drawable.ic_dialog_alert)
   .setContentTitle(NauticLanguage.text(app,alarm?"Alarme : la profondeur continue de baisser":"Profondeur en baisse"))
   .setContentText(message).setStyle(new Notification.BigTextStyle().bigText(message)).setContentIntent(open).setAutoCancel(true).build());}
  catch(SecurityException ignored){OperationLog.add(app,297,"DEPTH_PROTECTION","Notification non autorisée");}
  OperationLog.add(app,297,"DEPTH_PROTECTION",(alarm?"ALARM ":"NOTICE ")+message);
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
 private static void abort(){stopWindow();dayStart=-1;stationLat=stationLon=Double.NaN;dailyActive=false;dueSlot="";dueDay="";seconds.clear();validation.clear();publicationValidation.clear();if(!sending)WatchService.finishClockOnly();}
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
 private static JSONObject timedPending(){
  try{return new JSONObject(prefs(app).getString("pendingTimedReadings","{}"));}catch(Exception ignored){return new JSONObject();}
 }
 private static String measurementDate(long time){
  java.text.SimpleDateFormat format=new java.text.SimpleDateFormat("yyyy-MM-dd",Locale.ROOT);
  format.setTimeZone(TimeZone.getTimeZone("Europe/Paris"));return format.format(new Date(time));
 }
 private static String measurementLabel(long time){
  java.text.SimpleDateFormat format=new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm",Locale.ROOT);
  format.setTimeZone(TimeZone.getTimeZone("Europe/Paris"));return format.format(new Date(time));
 }
 private static void queueReading(long observedAt,double height){
  try{JSONObject queue=timedPending();queue.put(Long.toString(observedAt),height);prefs(app).edit().putString("pendingTimedReadings",queue.toString()).apply();}catch(Exception ignored){}
 }
 static void publishPendingNow(Context context){
  MAIN.post(()->{app=context.getApplicationContext();if(sending)return;
   // An explicit click retries the already validated queue; it never
   // converts a single live echo, a simulation or a moving fix into a reading.
   lastSend=0;sendPending(System.currentTimeMillis());
  });
 }
 private static void sendPending(long now){
  if(sending)return;
  // Prioritize the newest real reading so the screens are updated promptly.
  // Older queued observations remain in history, and cannot replace newer ones.
  JSONObject timed=timedPending(),legacy=pending();
  ArrayList<Long> observations=new ArrayList<>();
  for(Iterator<String> it=timed.keys();it.hasNext();)try{observations.add(Long.parseLong(it.next()));}catch(Exception ignored){}
  observations.sort(Collections.reverseOrder());
  final boolean isTimed=!observations.isEmpty();
  final long observedAt;final String key,date,label;final double value;
  if(isTimed){
   observedAt=observations.get(0);key=Long.toString(observedAt);date=measurementDate(observedAt);label=measurementLabel(observedAt);value=timed.optDouble(key,Double.NaN);
  }else{
   ArrayList<String> dates=new ArrayList<>();for(Iterator<String> it=legacy.keys();it.hasNext();)dates.add(it.next());
   if(dates.isEmpty())return;Collections.sort(dates);observedAt=0;key=dates.get(0);date=key;label=key;value=legacy.optDouble(key,Double.NaN);
  }
  if(!Double.isFinite(value)||key.equals(lastSendKey)&&now-lastSend<60000)return;
  lastSendKey=key;lastSend=now;sending=true;
  final Context context=app;
  new Thread(()->{
   WaterLevelDialog.PublishResult result=WaterLevelDialog.PublishResult.UNCONFIRMED;
   String error="Réponse serveur non confirmée";
   try{result=isTimed?WaterLevelDialog.publishTimedSonar(observedAt,value):WaterLevelDialog.publishSonar(date,value);}catch(Exception failure){error=DailyWaterFailure.transmission(failure);}
   final WaterLevelDialog.PublishResult outcome=result;final String reason=error;
   MAIN.post(()->{sending=false;
    boolean latest=isTimed?observedAt>=prefs(context).getLong("lastLocalAt",0):prefs(context).getLong("lastLocalAt",0)==0;
    if(outcome!=WaterLevelDialog.PublishResult.UNCONFIRMED){
     JSONObject remaining=isTimed?timedPending():pending();
     if(Double.compare(remaining.optDouble(key,Double.NaN),value)==0){remaining.remove(key);prefs(context).edit().putString(isTimed?"pendingTimedReadings":"pendingReadings",remaining.toString()).apply();}
     prefs(context).edit().remove("uploadFailure:"+key).apply();
     if(latest){
      if(outcome==WaterLevelDialog.PublishResult.CONFIRMED){
       if(dayStart<0&&!dailyActive)report("Relevé transmis et vérifié");
       notice(context,label,value,"Relevé sondeur vérifié");
      }else if(outcome==WaterLevelDialog.PublishResult.ARCHIVED){
       if(dayStart<0&&!dailyActive)report("Relevé conservé · une mesure plus récente est affichée");
       notice(context,label,value,"Relevé enregistré dans l’historique");
      }else{
       if(dayStart<0&&!dailyActive)report("Hauteur déjà renseignée");
       notice(context,label,value,"Relevé non transmis : hauteur déjà renseignée");
      }
     }
     sendPending(System.currentTimeMillis());
    }else{
     String message="Échec de transmission : "+reason+" · mesure conservée, nouvel essai automatique";
     if(!message.equals(prefs(context).getString("uploadFailure:"+key,""))){
      prefs(context).edit().putString("uploadFailure:"+key,message).apply();
      notice(context,label,value,message);
     }
     if(latest&&dayStart<0&&!dailyActive)report(message);
     // A newer reading may have arrived while this older upload was running.
     sendPending(System.currentTimeMillis());
    }
    if(!sending&&dayStart<0&&!dailyActive)WatchService.finishClockOnly();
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
