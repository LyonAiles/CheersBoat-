package fr.nautic.test;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.net.TrafficStats;
import android.os.Debug;
import android.os.Process;
import android.os.SystemClock;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ScheduledThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/** Local, bounded diagnostic. No wake lock, service, network request or UI-thread sampling. */
final class ResourceMonitor {
 private static final long HOUR=3600000L, RETENTION=7*24*HOUR;
 private static final int BUCKETS=48;
 private static final ScheduledThreadPoolExecutor worker=new ScheduledThreadPoolExecutor(1,r->{
  Thread t=new Thread(r,"CheersBoat-resources");t.setPriority(Thread.MIN_PRIORITY);return t;
 });
 static {worker.setRemoveOnCancelPolicy(true);}
 private static Context app;
 private static boolean foreground,watch;
 private static int seconds=60;
 private static ScheduledFuture<?> next;
 private static long baseTime,baseCpu,baseNet,prunedAt;
 private static Store store;
 interface ReportCallback {void accept(String value);}
 private ResourceMonitor(){}
 static void foreground(Context c,boolean active){worker.execute(()->{app=c.getApplicationContext();foreground=active;reconcile();});}
 static void watch(Context c,boolean active){worker.execute(()->{app=c.getApplicationContext();watch=active;reconcile();});}
 static void settingsChanged(){worker.execute(ResourceMonitor::reconcile);}
 private static JSONObject settings(Context c){
  try{return new JSONObject(c.getSharedPreferences("nautic_settings",Context.MODE_PRIVATE).getString("nautic-extensions","{}"));}
  catch(Exception ignored){return new JSONObject();}
 }
 private static int frequency(JSONObject s){
  int value=s.optInt("resourceSampleSeconds",60);
  return value==0||value==30||value==60||value==300?value:60;
 }
 private static int hours(JSONObject s){int h=s.optInt("resourceReportHours",24);return h==1||h==24||h==168?h:24;}
 private static long network(){
  try{long rx=TrafficStats.getUidRxBytes(Process.myUid()),tx=TrafficStats.getUidTxBytes(Process.myUid());return rx<0||tx<0?-1:rx+tx;}catch(RuntimeException unavailable){return -1;}
 }
 private static void baseline(){baseTime=SystemClock.elapsedRealtime();baseCpu=Process.getElapsedCpuTime();baseNet=network();}
 private static void reconcile(){
  if(app==null)return;
  int wanted=frequency(settings(app));boolean active=(foreground||watch)&&wanted!=0;
  if(next!=null&&(!active||wanted!=seconds)){next.cancel(false);next=null;}
  seconds=wanted;
  if(active&&next==null){
   baseline();
   // A first measurement captures startup without querying PSS on the UI thread.
   next=worker.scheduleWithFixedDelay(ResourceMonitor::sample,15,seconds,TimeUnit.SECONDS);
  }else if(!active&&store!=null){store.close();store=null;}
 }
 private static SQLiteDatabase db(Context c){
  if(store==null)store=new Store(c.getApplicationContext());
  return store.getWritableDatabase();
 }
 private static void sample(){
  try{
   long now=System.currentTimeMillis(),elapsed=SystemClock.elapsedRealtime(),cpu=Process.getElapsedCpuTime(),net=network();
   long duration=elapsed-baseTime,delta=cpu-baseCpu,bytes=baseNet>=0&&net>=baseNet?net-baseNet:-1;
   baseTime=elapsed;baseCpu=cpu;baseNet=net;
   // Do not attribute a suspended interval to continuous active use.
   if(duration<1000||duration>seconds*2000L+15000L||delta<0)return;
   long pss=Debug.getPss();
   ContentValues entry=new ContentValues();
   entry.put("ts",now);entry.put("cpu",100.0*delta/duration);
   if(pss>0)entry.put("ram",pss/1024.0);else entry.putNull("ram");
   if(bytes>=0)entry.put("net",bytes);else entry.putNull("net");
   SQLiteDatabase d=db(app);d.insert("reading",null,entry);
   if(prunedAt==0||now-prunedAt>=HOUR||now<prunedAt){d.delete("reading","ts < ? OR ts > ?",new String[]{Long.toString(now-RETENTION),Long.toString(now)});prunedAt=now;}
  }catch(Exception e){android.util.Log.w("ResourceMonitor","Sample unavailable",e);}
 }
 static void report(Context c,int request,ReportCallback callback){
  Context context=c.getApplicationContext();
  worker.execute(()->{
   JSONObject result=new JSONObject();
   try{
    JSONObject s=settings(context);long end=System.currentTimeMillis();
    int h=hours(s);
    String cadence=s.optString("resourceReportCadence","always");
    long last=context.getSharedPreferences("nautic_resources",Context.MODE_PRIVATE).getLong("lastShown",0);
    long delay="daily".equals(cadence)?24*HOUR:"weekly".equals(cadence)?RETENTION:0;
    boolean show=frequency(s)!=0&&!"never".equals(cadence)&&(last>end||end-last>=delay);
    result.put("request",request).put("show",show).put("hours",h);
    if(show){
     long start=end-h*HOUR,step=(end-start+BUCKETS-1)/BUCKETS;
     JSONArray points=new JSONArray();long bytes=0;boolean networkKnown=false;int count=0;
     try(Cursor rows=db(context).rawQuery("SELECT MIN(47,CAST((ts-?)/? AS INTEGER)),AVG(cpu),AVG(ram),SUM(net),COUNT(*) FROM reading WHERE ts>=? AND ts<=? GROUP BY 1 ORDER BY 1",
         new String[]{Long.toString(start),Long.toString(step),Long.toString(start),Long.toString(end)})){
      while(rows.moveToNext()){
       points.put(new JSONArray().put(rows.getInt(0)).put(rows.isNull(1)?JSONObject.NULL:rows.getDouble(1)).put(rows.isNull(2)?JSONObject.NULL:rows.getDouble(2)));
       if(!rows.isNull(3)){networkKnown=true;bytes+=rows.getLong(3);}count+=rows.getInt(4);
      }
     }
     result.put("points",points).put("count",count).put("bytes",networkKnown?bytes:JSONObject.NULL);
    }
   }catch(Exception unavailable){
    android.util.Log.w("ResourceMonitor","Report unavailable",unavailable);
    try{result.put("request",request).put("show",true).put("error",true);}catch(Exception ignored){}
   }finally{
    if(!foreground&&!watch&&store!=null){store.close();store=null;}
   }
   callback.accept(result.toString());
  });
 }
 static void shown(Context c){Context context=c.getApplicationContext();worker.execute(()->context.getSharedPreferences("nautic_resources",Context.MODE_PRIVATE).edit().putLong("lastShown",System.currentTimeMillis()).apply());}
 private static final class Store extends SQLiteOpenHelper {
  Store(Context c){super(c,"nautic_resources.db",null,1);}
  @Override public void onCreate(SQLiteDatabase d){d.execSQL("CREATE TABLE reading (ts INTEGER NOT NULL, cpu REAL, ram REAL, net INTEGER)");d.execSQL("CREATE INDEX reading_time ON reading(ts)");}
  @Override public void onUpgrade(SQLiteDatabase d,int oldVersion,int newVersion){}
 }
}
