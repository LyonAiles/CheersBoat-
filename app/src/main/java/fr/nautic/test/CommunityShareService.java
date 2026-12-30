package fr.nautic.test;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.concurrent.*;
import java.util.Locale;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.TimeZone;

/** Explicitly initiated, notification-visible CB publication. No automatic restart or position history. */
public final class CommunityShareService extends Service implements LocationListener {
 private static final String STOP="fr.nautic.test.COMMUNITY_STOP", CHANNEL="cheersboat_community_share";
 private static final int NOTICE=1462;
 private static volatile CommunityShareService active;
 private static volatile boolean requested;
 private static volatile String status="Désactivé",lastOwn="",lastId="";
 private final Handler main=new Handler(Looper.getMainLooper());
 private final ExecutorService worker=Executors.newSingleThreadExecutor();
 private volatile boolean stopped,busy;
 private LocationManager gps; private volatile Location fix;
 private String token,key; private JSONObject profile;
 private static final String URL="https://smpadeitwacgcodkgllz.supabase.co/functions/v1/cheersboat-community";

 static synchronized String start(Activity a,String json){
  if(requested||active!=null)return "Diffusion indisponible";
  if(a.isFinishing()||a.isDestroyed())return "Diffusion indisponible";
  if(a.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED)return "En attente du GPS";
  NotificationManager nm=a.getSystemService(NotificationManager.class);
  if(nm==null)return "Notifications indisponibles";
  if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Partage de position CheersBoat",NotificationManager.IMPORTANCE_LOW));
  if(!notificationsAvailable(a))return "Notifications indisponibles";
  try{
   JSONObject p=new JSONObject(json);if(p.optString("name").trim().isEmpty())return "Diffusion indisponible";
   requested=true;status="En attente du GPS";lastOwn="";lastId="";
   Intent i=new Intent(a,CommunityShareService.class).putExtra("profile",p.toString());
   if(Build.VERSION.SDK_INT>=26)a.startForegroundService(i);else a.startService(i);
   return "";
  }catch(Exception e){requested=false;status="Diffusion indisponible";return status;}
 }
 static synchronized void stop(Context c){
  requested=false;status="Désactivé";lastOwn="";
  CommunityShareService s=active;if(s!=null)s.stopNow();else c.stopService(new Intent(c,CommunityShareService.class));
 }
 static String snapshot(){
  JSONObject out=new JSONObject();try{out.put("active",requested);out.put("status",status);out.put("id",lastId);if(!lastOwn.isEmpty())out.put("row",new JSONObject(lastOwn));}catch(Exception ignored){}
  return out.toString();
 }
 private static boolean notificationsAvailable(Context c){
  NotificationManager nm=c.getSystemService(NotificationManager.class);if(nm==null)return false;
  if(Build.VERSION.SDK_INT>=24&&!nm.areNotificationsEnabled())return false;
  if(Build.VERSION.SDK_INT>=26){NotificationChannel ch=nm.getNotificationChannel(CHANNEL);if(ch==null||ch.getImportance()==NotificationManager.IMPORTANCE_NONE)return false;}
  return true;
 }
 @Override public IBinder onBind(Intent intent){return null;}
 @Override public int onStartCommand(Intent intent,int flags,int id){
  if(intent!=null&&STOP.equals(intent.getAction())){stop(this);return START_NOT_STICKY;}
  if(!requested||intent==null){stopSelf();return START_NOT_STICKY;}
  if(active==this&&token!=null)return START_NOT_STICKY;
  active=this;
  try{
   if(!notificationsAvailable(this))throw new SecurityException();
   startForeground(NOTICE,notice("Partage de position · GPS en attente"));
   profile=new JSONObject(intent.getStringExtra("profile"));
   try(InputStream in=getAssets().open("nautic-community-config.js");ByteArrayOutputStream out=new ByteArrayOutputStream()){
    byte[] buf=new byte[2048];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);
    String config=out.toString("UTF-8");JSONObject v=new JSONObject(config.substring(config.indexOf('{'),config.lastIndexOf('}')+1));
    if(!URL.equals(v.getString("url")))throw new SecurityException();key=v.getString("key");
   }
   byte[] b=new byte[32];new SecureRandom().nextBytes(b);StringBuilder hex=new StringBuilder();for(byte x:b)hex.append(String.format(Locale.ROOT,"%02x",x&255));token=hex.toString();StringBuilder hash=new StringBuilder();for(byte x:java.security.MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)))hash.append(String.format(Locale.ROOT,"%02x",x&255));lastId=hash.toString();
   gps=(LocationManager)getSystemService(LOCATION_SERVICE);
   if(gps==null||checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED)throw new SecurityException();
   for(String p:new String[]{LocationManager.GPS_PROVIDER,LocationManager.NETWORK_PROVIDER})try{if(gps.isProviderEnabled(p)){gps.requestLocationUpdates(p,2000,0,this);Location l=gps.getLastKnownLocation(p);if(fresh(l)&&(fix==null||l.getTime()>fix.getTime()))fix=l;}}catch(Exception ignored){}
   main.post(tick);
  }catch(Exception e){status="Diffusion indisponible";requested=false;stopNow();}
  return START_NOT_STICKY;
 }
 private Notification notice(String text){
  PendingIntent open=PendingIntent.getActivity(this,1462,new Intent(this,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  PendingIntent stop=PendingIntent.getService(this,1463,new Intent(this,CommunityShareService.class).setAction(STOP),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
  return b.setSmallIcon(android.R.drawable.ic_menu_compass).setContentTitle("CheersBoat · "+NauticLanguage.text(this,"Partage")).setContentText(text).setContentIntent(open).setOngoing(true).setOnlyAlertOnce(true).setPriority(Notification.PRIORITY_LOW).addAction(android.R.drawable.ic_menu_close_clear_cancel,NauticLanguage.text(this,"Arrêter le partage"),stop).build();
 }
 private void noticeStatus(){if(stopped)return;NotificationManager nm=getSystemService(NotificationManager.class);if(nm!=null)nm.notify(NOTICE,notice(NauticLanguage.text(this,status)));}
 private static boolean fresh(Location l){if(l==null||!l.hasAccuracy())return false;long age=System.currentTimeMillis()-l.getTime();return age>=-5000&&age<=30000&&Math.abs(l.getLatitude())<=85&&Math.abs(l.getLongitude())<=180&&l.getAccuracy()>=0&&l.getAccuracy()<=50;}
 @Override public void onLocationChanged(Location l){if(fresh(l)&&(fix==null||!fresh(fix)||l.getTime()>=fix.getTime()))fix=new Location(l);}
 @Override public void onProviderEnabled(String p){}
 @Override public void onProviderDisabled(String p){}
 @Override public void onStatusChanged(String p,int s,Bundle b){}
 private final Runnable tick=new Runnable(){public void run(){
  if(stopped||!requested)return;
  if(!notificationsAvailable(CommunityShareService.this)){status="Notifications indisponibles";requested=false;stopNow();return;}
  if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED){status="En attente du GPS";requested=false;stopNow();return;}
  Location l=fix;
  if(!busy&&fresh(l)){busy=true;worker.execute(()->publish(l));}
  else if(!fresh(l)){status="En attente du GPS";lastOwn="";noticeStatus();}
  main.postDelayed(this,15000);
 }};
 private static Object number(double value,double min,double max){return Double.isNaN(value)||Double.isInfinite(value)||value<min||value>max?JSONObject.NULL:value;}
 private void publish(Location l){
  try{
   if(stopped||!requested||!fresh(l))return;
   JSONObject boat=new JSONObject();
   for(String k:new String[]{"name","destination","length","beam","status"})boat.put(k,profile.opt(k)==null?JSONObject.NULL:profile.opt(k));
   boat.put("lat",l.getLatitude()).put("lon",l.getLongitude()).put("accuracy",l.getAccuracy()).put("fixTime",l.getTime())
    .put("speed",l.hasSpeed()?number(l.getSpeed()*3.6,0,100):JSONObject.NULL).put("course",l.hasBearing()?number(l.getBearing(),0,359.999999):JSONObject.NULL);
   JSONObject result=request(new JSONObject().put("action","publish").put("token",token).put("boat",boat));
   String id=result.optString("id");if(!result.optBoolean("ok")||!id.equals(lastId))throw new IOException();
   if(stopped||!requested)return;
   SimpleDateFormat iso=new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",Locale.ROOT);iso.setTimeZone(TimeZone.getTimeZone("UTC"));
   synchronized(CommunityShareService.class){if(stopped||!requested||active!=this)return;lastId=id;lastOwn=new JSONObject().put("id",id).put("boat",boat).put("updated_at",iso.format(new Date())).toString();status="Position partagée";}
  }catch(Exception e){if(!stopped&&requested){status="Diffusion indisponible";lastOwn="";}}
  finally{busy=false;main.post(this::noticeStatus);}
 }
 private JSONObject request(JSONObject body)throws Exception{
  HttpURLConnection c=(HttpURLConnection)new java.net.URL(URL).openConnection();
  try{c.setInstanceFollowRedirects(false);c.setConnectTimeout(5000);c.setReadTimeout(5000);c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("apikey",key);c.setRequestProperty("Authorization","Bearer "+key);try(OutputStream out=c.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}
   if(c.getResponseCode()!=200)throw new IOException();try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[1024];int n;while((n=in.read(b))!=-1){if(out.size()+n>8192)throw new IOException();out.write(b,0,n);}return new JSONObject(out.toString("UTF-8"));}
  }finally{c.disconnect();}
 }
 private void stopNow(){if(stopped)return;stopped=true;main.removeCallbacks(tick);if(gps!=null)gps.removeUpdates(this);lastOwn="";stopForeground(true);stopSelf();}
 @Override public void onTaskRemoved(Intent root){stop(this);super.onTaskRemoved(root);}
 @Override public void onDestroy(){
  stopped=true;requested=false;main.removeCallbacks(tick);if(gps!=null)gps.removeUpdates(this);lastOwn="";
  // Serialize the tombstone behind the current request. If offline, the relay expires the last position in 90s.
  if(token!=null&&key!=null)worker.execute(()->{try{request(new JSONObject().put("action","stop").put("token",token));}catch(Exception ignored){}});
  worker.shutdown();if(active==this)active=null;stopForeground(true);super.onDestroy();
 }
}
