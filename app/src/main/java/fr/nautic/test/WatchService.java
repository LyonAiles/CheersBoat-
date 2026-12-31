package fr.nautic.test;

import android.app.*;
import android.content.*;
import android.location.*;
import android.os.*;
import android.webkit.*;
import java.net.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/** A user-started, notification-visible watch. Does no map or camera rendering. */
public class WatchService extends Service implements LocationListener {
 private static volatile WatchService active;private static SonarPhoneLink sharedSonar;private static volatile boolean requested;
 private static final String STOP="fr.nautic.test.STOP_WATCH",CLOCK_ONLY="clockOnly";private static final int NOTICE=1401;
 private PowerManager.WakeLock wake;private WebView engine;private boolean ready,stopped,clockOnly;private JSONObject config=new JSONObject(),fix;private LocationManager gps;
 private final Handler main=new Handler(Looper.getMainLooper());private ExecutorService network;private volatile HttpURLConnection connection;private volatile boolean ais;private volatile long generation;private JSONObject subscribed;
 private long started,lastPacket,lastGps,lastSonar,flushAt;private String aisState="arrêté",sonarState="arrêtée";private final ArrayList<JSONObject> events=new ArrayList<>();private final HashMap<String,Long> alerts=new HashMap<>();
 private android.media.MediaPlayer sonarSound;private long sonarSoundAt;
 static android.content.SharedPreferences prefs(Context c){return c.getSharedPreferences("nautic_watch",MODE_PRIVATE);}
 static boolean running(){return requested||active!=null;}
 static boolean owns(SonarPhoneLink s){return requested&&sharedSonar==s;}
 // The foreground-service notice is mandatory; it must never become an alert
 // about missing information. Only observed/specific safety events can alert.
 static boolean eventAlert(String kind){return "safety".equals(kind)||"movement".equals(kind)||"depth".equals(kind)||"tow".equals(kind);}
 static void clearLegacyAlerts(Context context){
  NotificationManager manager=context.getSystemService(NotificationManager.class);
  if(manager!=null)for(String kind:new String[]{"loss","gps-loss","sonar-loss","approach"})manager.cancel(1410+Math.abs(kind.hashCode()%100));
 }
 static void background(Context c,SonarPhoneLink link){background(c,link,false);}
 static void backgroundClock(Context c,SonarPhoneLink link){background(c,link,true);}
 private static void background(Context c,SonarPhoneLink link,boolean clockOnly){
  if(!prefs(c).getBoolean("allowed",true))return;
  boolean useAis=false;try{useAis=new JSONObject(prefs(c).getString("config","{}")).optBoolean("ais");}catch(Exception ignored){}
  boolean useSonar=link!=null&&c.getSharedPreferences("nautic_sonarphone",MODE_PRIVATE).getBoolean("enabled",false);
  if(!useAis&&!useSonar&&!DailyWaterSampler.enabled(c))return;requested=true;sharedSonar=link;
  Intent i=new Intent(c,WatchService.class).putExtra(CLOCK_ONLY,clockOnly);try{if(Build.VERSION.SDK_INT>=26)c.startForegroundService(i);else c.startService(i);}catch(RuntimeException refused){requested=false;OperationLog.add(c,297,"WATCH","START_REFUSED");}
 }
 static void finishClockOnly(){WatchService s=active;if(s!=null&&s.clockOnly)s.stopSelf();}
 static SonarPhoneLink takeSonar(){return sharedSonar;}
 static boolean hasAisGps(){WatchService s=active;return s!=null&&s.ais&&s.gps!=null;}
 static void foreground(Context c){WatchService s=active;if(s!=null){s.save();s.stopSelf();}else c.stopService(new Intent(c,WatchService.class));}
 public IBinder onBind(Intent i){return null;}
 public void onCreate(){super.onCreate();active=this;started=System.currentTimeMillis();try{JSONArray saved=new JSONArray(prefs(this).getString("events","[]"));for(int i=Math.max(0,saved.length()-500);i<saved.length();i++)events.add(saved.getJSONObject(i));}catch(Exception ignored){}network=Executors.newSingleThreadExecutor();}
 public int onStartCommand(Intent intent,int flags,int id){
  if(intent==null&&!prefs(this).getBoolean("allowed",true)){stopSelf();return START_NOT_STICKY;}
  if(intent!=null&&STOP.equals(intent.getAction())){prefs(this).edit().putBoolean("allowed",false).putBoolean("stoppedByUser",true).apply();if(sharedSonar!=null)sharedSonar.configure(false,8);stopSelf();return START_NOT_STICKY;}
  if(Build.VERSION.SDK_INT>=26){NotificationManager nm=getSystemService(NotificationManager.class);nm.createNotificationChannel(new NotificationChannel("nautic_watch","Veilles CheersBoat",NotificationManager.IMPORTANCE_LOW));nm.createNotificationChannel(new NotificationChannel("nautic_watch_alert","Alertes des veilles CheersBoat",NotificationManager.IMPORTANCE_HIGH));}
  clearLegacyAlerts(this);
  clockOnly=intent!=null&&intent.getBooleanExtra(CLOCK_ONLY,false);
  // A cold alarm must not demand the while-in-use location permission to
  // open an external Wi-Fi device. Normal user-started watches keep location.
  try{
   Notification notice=notification(clockOnly?"Relevé quotidien du sondeur":"Toucher pour ouvrir CheersBoat");
   if(Build.VERSION.SDK_INT>=29)startForeground(NOTICE,notice,clockOnly?android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE:android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
   else startForeground(NOTICE,notice);
  }catch(RuntimeException refused){OperationLog.add(this,297,"WATCH","FOREGROUND_REFUSED "+refused.getClass().getSimpleName());stopSelf();return START_NOT_STICKY;}
  ResourceMonitor.watch(this,true);main.removeCallbacks(clockTimeout);if(clockOnly)main.postDelayed(clockTimeout,90*1000L);
  try{config=new JSONObject(prefs(this).getString("config","{}"));fix=config.optJSONObject("fix");}catch(Exception ignored){}
  requested=true;if(wake==null){wake=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"Nautic:veilles");wake.acquire();}
  if(sharedSonar==null&&(getSharedPreferences("nautic_sonarphone",MODE_PRIVATE).getBoolean("enabled",false)||DailyWaterSampler.enabled(this)))sharedSonar=new SonarPhoneLink(this,null,false);
  DailyWaterSampler.background(this,sharedSonar);DailyWaterSampler.fix(fix);ais=!clockOnly&&config.optBoolean("ais");if(sharedSonar!=null){sharedSonar.backgroundListener(this::sonar);if(!clockOnly)sharedSonar.start();sonarState="recherche";}
  if(ais&&engine==null){engine=new WebView(this);engine.getSettings().setJavaScriptEnabled(true);engine.getSettings().setAllowFileAccess(true);engine.addJavascriptInterface(new Bridge(),"WatchBridge");engine.setWebViewClient(new WebViewClient(){public void onPageFinished(WebView v,String url){ready=true;call("nauticWatchConfigure",config);if(fix!=null)call("nauticWatchFix",fix);connect();}});engine.loadUrl("file:///android_asset/nautic-watch.html");}
  try{gps=(LocationManager)getSystemService(LOCATION_SERVICE);if(ais&&checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)==android.content.pm.PackageManager.PERMISSION_GRANTED){for(String provider:new String[]{LocationManager.GPS_PROVIDER,LocationManager.NETWORK_PROVIDER})if(gps.isProviderEnabled(provider))gps.requestLocationUpdates(provider,2000,0,this);}}catch(Exception e){lastGps=0;}
  main.removeCallbacks(health);main.post(health);return clockOnly?START_NOT_STICKY:START_STICKY;
 }
 private Notification notification(String text){
  PendingIntent open=PendingIntent.getActivity(this,1401,new Intent(this,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  PendingIntent stop=PendingIntent.getService(this,1402,new Intent(this,WatchService.class).setAction(STOP),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,"nautic_watch"):new Notification.Builder(this);
  return b.setSmallIcon(android.R.drawable.ic_menu_compass).setContentTitle(NauticLanguage.text(WatchService.this,"CheersBoat · veilles")).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(open).setOnlyAlertOnce(true).setPriority(Notification.PRIORITY_LOW).setOngoing(true).addAction(android.R.drawable.ic_menu_close_clear_cancel,"Arrêter les veilles GPS/AIS/sonde",stop).build();
 }
 private final Runnable clockTimeout=()->{if(clockOnly)stopSelf();};
 private final Runnable health=new Runnable(){public void run(){if(stopped)return;long now=System.currentTimeMillis();String status=(ais?"AIS : "+(now-started>90000&&now-lastPacket>90000?"aucun message récent":aisState)+" · GPS : "+(fix!=null&&now-fix.optLong("t")<60000?"actif":"ancien / indisponible"):"")+(sharedSonar!=null&&getSharedPreferences("nautic_sonarphone",MODE_PRIVATE).getBoolean("enabled",false)?" · Sonde : "+sonarState:"");// Diagnostic state is stored locally, not pushed through Android notifications.
   if(!status.equals(prefs(WatchService.this).getString("watchStatus","")))prefs(WatchService.this).edit().putString("watchStatus",status).apply();
   save();main.postDelayed(this,15000);
  }};
 private void call(String name,JSONObject value){main.post(()->{if(!stopped&&ready&&engine!=null)engine.evaluateJavascript("window."+name+"&&window."+name+"("+value+")",null);});}
 public void onLocationChanged(Location location){try{if(LocationManager.GPS_PROVIDER.equals(location.getProvider()))DailyWaterSampler.nativePosition(location);long time=location.getTime();if(System.currentTimeMillis()-time>60000||time>System.currentTimeMillis()+30000||!location.hasAccuracy()||location.getAccuracy()>100)return;
  JSONObject next=new JSONObject().put("lat",location.getLatitude()).put("lon",location.getLongitude()).put("acc",location.getAccuracy()).put("t",time).put("speed",location.hasSpeed()?location.getSpeed():JSONObject.NULL).put("head",location.hasBearing()?location.getBearing():JSONObject.NULL);
  if(fix!=null&&time>fix.optLong("t")&&distance(fix,next)>500+(time-fix.optLong("t"))/1000.0*150)return;boolean move=subscribed==null||distance(subscribed,next)>500;fix=next;lastGps=time;prefs(this).edit().putString("fix",next.toString()).apply();call("nauticWatchFix",next);if(move)connect();
 }catch(Exception ignored){}}
 public void onProviderEnabled(String p){}public void onProviderDisabled(String p){}public void onStatusChanged(String p,int s,Bundle b){}
 private static double distance(JSONObject a,JSONObject b){float[] result=new float[1];Location.distanceBetween(a.optDouble("lat"),a.optDouble("lon"),b.optDouble("lat"),b.optDouble("lon"),result);return result[0];}
 private void connect(){if(!ais||fix==null||!ready||stopped)return;final long token=++generation;HttpURLConnection old=connection;if(old!=null)old.disconnect();final JSONObject centre=fix;subscribed=centre;
  network.execute(()->{int failures=0;while(!stopped&&ais&&generation==token){HttpURLConnection c=null;try{
   double lat=centre.getDouble("lat"),lon=centre.getDouble("lon"),dy=11000.0/6371000*180/Math.PI,dx=dy/Math.cos(Math.toRadians(lat));if(Math.abs(lat)>85)throw new IOException("GPS hors couverture");
   c=(HttpURLConnection)new URL("https://ais.openwaters.io/v1/stream?bbox="+(lat-dy)+","+(lon-dx)+","+(lat+dy)+","+(lon+dx)+"&snapshot=1").openConnection();connection=c;c.setConnectTimeout(10000);c.setReadTimeout(45000);c.setRequestProperty("User-Agent","NauticWatch/1 (https://github.com/LyonAiles/CheersBoat-)");c.setRequestProperty("Accept","text/event-stream");c.setInstanceFollowRedirects(false);
   if(c.getResponseCode()!=200)throw new IOException("HTTP "+c.getResponseCode());aisState="connecté · attente de positions";try(BufferedReader in=new BufferedReader(new InputStreamReader(c.getInputStream(),java.nio.charset.StandardCharsets.UTF_8))){String line;while(!stopped&&token==generation&&(line=in.readLine())!=null){if(line.length()>65536)throw new IOException("Message trop volumineux");if(!line.startsWith("data:"))continue;JSONObject e=new JSONObject(line.substring(5).trim());if("event".equals(e.optString("type"))){lastPacket=System.currentTimeMillis();aisState="réception active";call("nauticWatchPacket",e);}}}failures=0;
  }catch(Exception e){aisState="reconnexion";}finally{if(c!=null)c.disconnect();}if(stopped||generation!=token)break;try{Thread.sleep(Math.min(30000,2000L*(++failures)));}catch(InterruptedException e){break;}}
  });
 }
 private void sonar(String json){if(stopped)return;try{JSONObject o=new JSONObject(json);sonarState=o.optString("state");if(o.optBoolean("sample")||o.has("samples"))lastSonar=System.currentTimeMillis();if(!o.isNull("depth")&&o.has("depth")){double depth=o.getDouble("depth");JSONObject limits=config.optJSONObject("sonar");double caution=limits==null?2:limits.optDouble("caution",2),critical=limits==null?1.5:limits.optDouble("critical",limits.optDouble("alert",1.5));if(depth<critical)sonarAlarm(true,depth);else if(depth<caution)sonarAlarm(false,depth);}}catch(Exception ignored){}}
 private void sonarAlarm(boolean critical,double depth){main.post(()->{long now=System.currentTimeMillis();if(sonarSound!=null||now-sonarSoundAt<46000)return;sonarSoundAt=now;alert("depth","Sonde · "+(critical?"alerte":"prudence")+" · "+String.format(java.util.Locale.FRANCE,"%.2f m",depth),"");try{android.media.MediaPlayer p=new android.media.MediaPlayer();sonarSound=p;android.content.res.AssetFileDescriptor fd=getAssets().openFd(critical?"alertefond.mp3":"prudencefond2.mp3");p.setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_ALARM).build());p.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());fd.close();p.setOnCompletionListener(x->{x.release();if(sonarSound==x)sonarSound=null;});p.setOnErrorListener((x,a,b)->{x.release();if(sonarSound==x)sonarSound=null;return true;});p.prepare();p.start();}catch(Exception e){if(sonarSound!=null)sonarSound.release();sonarSound=null;}});}
 private synchronized void record(String json){try{JSONObject e=new JSONObject(json);events.add(e);while(events.size()>500)events.remove(0);if(System.currentTimeMillis()-flushAt>10000)save();}catch(Exception ignored){}}
 private synchronized void save(){prefs(this).edit().putString("events",new JSONArray(events).toString()).apply();flushAt=System.currentTimeMillis();}
 private void alert(String kind,String text,String data){if(!eventAlert(kind))return;main.post(()->{if(stopped)return;long now=System.currentTimeMillis(),cooldown=kind.equals("safety")?5000:60000;if(now-alerts.getOrDefault(kind,0L)<cooldown)return;alerts.put(kind,now);
  if(kind.equals("safety")){prefs(this).edit().putBoolean("redPending",true).apply();CameraAlertSounds.playIfIdle(this,"44");}else if(kind.equals("tow"))CameraAlertSounds.playIfIdle(this,"44");else if(kind.equals("movement"))AisMovementSound.play(this);
  PendingIntent open=PendingIntent.getActivity(this,1401,new Intent(this,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,"nautic_watch_alert"):new Notification.Builder(this);getSystemService(NotificationManager.class).notify(1410+Math.abs(kind.hashCode()%100),b.setSmallIcon(android.R.drawable.ic_dialog_alert).setContentTitle(text).setContentText(kind.equals("tow")?data:"Toucher pour ouvrir CheersBoat").setStyle(kind.equals("tow")?new Notification.BigTextStyle().bigText(data):new Notification.BigTextStyle().bigText("Toucher pour ouvrir CheersBoat")).setContentIntent(open).setAutoCancel(true).build());OperationLog.add(this,31,"WATCH",kind);
 });}
 public class Bridge {@JavascriptInterface public void record(String json){WatchService.this.record(json);}@JavascriptInterface public void alert(String kind,String text,String data){WatchService.this.alert(kind,text,data);}}
 public void onDestroy(){ResourceMonitor.watch(this,false);DailyWaterSampler.stopped();if(!DailyWaterSampler.isForeground())DualWifiSonar.release();stopped=true;generation++;if(connection!=null)connection.disconnect();if(network!=null)network.shutdownNow();main.removeCallbacks(health);main.removeCallbacks(clockTimeout);if(gps!=null)gps.removeUpdates(this);if(wake!=null&&wake.isHeld())wake.release();if(sharedSonar!=null){sharedSonar.backgroundListener(null);if(clockOnly&&!DailyWaterSampler.isForeground())sharedSonar.stop();}if(sonarSound!=null){sonarSound.release();sonarSound=null;}save();if(engine!=null){engine.removeJavascriptInterface("WatchBridge");engine.destroy();engine=null;}requested=false;active=null;stopForeground(true);super.onDestroy();}
}
