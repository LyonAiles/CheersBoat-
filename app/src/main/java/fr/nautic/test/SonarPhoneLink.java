package fr.nautic.test;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.SystemClock;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import org.json.JSONObject;
import org.json.JSONArray;

/** SP200A adapter with a background service consumer. Bind this UDP socket to Wi-Fi, never the whole app. */
final class SonarPhoneLink {
 interface Listener {void event(String json);}
 private final Context context;private volatile Listener listener;private volatile Listener backgroundListener;private volatile Listener dailyListener;
 void listener(Listener l){listener=l;}
 void backgroundListener(Listener l){backgroundListener=l;}
 private void deliver(String value){
  Listener daily=dailyListener;if(daily!=null)daily.event(value);
  Listener l=backgroundListener!=null?backgroundListener:listener;
  // Daily-only samples are visible on the dashboard but are not navigation alarms.
  if(l!=null&&(backgroundListener==null||daily==null||prefs().getBoolean("enabled",false)))l.event(value);
 }
 synchronized void dailyStart(Listener observer){dailyListener=observer;try{deliver(payload(null,worker==null?"SEARCH":lastState).toString());}catch(Exception ignored){}start();}
 synchronized void dailyStop(){dailyListener=null;if(!prefs().getBoolean("enabled",false)){stop();emit(null,"OFF");}else snapshot();}
 private volatile SonarFrameBatch directDelivery;
 private volatile DatagramSocket socket;private volatile Thread worker;
 private int lastDepthWhole=-1,lastDepthFraction,lastDepthUnit;private long lastDepthEdgeLog;
 private volatile boolean recognized;
 private volatile String lastState="";private long packets,invalid,lastUi,delivered,rateAt,rateCount;private double receivedHz;
 SonarPhoneLink(Context c,Listener l){this(c,l,true);}
 SonarPhoneLink(Context c,Listener l,boolean resetSession){context=c.getApplicationContext();listener=l;
  if(resetSession)prefs().edit().putBoolean("enabled",false).apply(); // A new app session always starts stopped.
  if(!prefs().getBoolean("directDeliveryV1",false))prefs().edit().putInt("displayHz",0).putBoolean("directDeliveryV1",true).apply();
 }
 private android.content.SharedPreferences prefs(){return context.getSharedPreferences("nautic_sonarphone",Context.MODE_PRIVATE);}
 synchronized void start(){
  if(worker!=null||(!prefs().getBoolean("enabled",false)&&dailyListener==null))return;
  rateAt=0;receivedHz=0;lastState="";
  final DepthProtectionPolicy.ManualWindow manualWindow=new DepthProtectionPolicy.ManualWindow();
  directDelivery=new SonarFrameBatch(samples->{
   if(worker==null)return;
   delivered+=samples.size();
   if(dailyListener==null&&prefs().getBoolean("enabled",false)){
    for(SonarFrameBatch.Sample sample:samples){
     double depth=manualWindow.add(sample.time,sample.reading.hasEcho?sample.reading.rangeMetres:Double.NaN);
     if(DepthProtectionPolicy.real(depth))DailyWaterSampler.manualDepth(context,depth,sample.time);
    }
   }else manualWindow.clear();
   try{
    JSONObject o=payload(samples.get(samples.size()-1).reading,lastState);JSONArray values=new JSONArray();
    for(SonarFrameBatch.Sample sample:samples)values.put(new JSONObject().put("depth",sample.reading.hasEcho?sample.reading.rangeMetres:JSONObject.NULL).put("time",sample.time));
    o.put("samples",values).put("deliveryDropped",directDelivery==null?0:directDelivery.dropped());deliver(o.toString());
   }catch(Exception ignored){}
  });
  worker=new Thread(this::run,"nautic-sonarphone");worker.start();
 }
 synchronized void stop(){if(directDelivery!=null){directDelivery.close();directDelivery=null;}Thread t=worker;worker=null;if(t!=null)t.interrupt();DatagramSocket s=socket;if(s!=null)s.close();if(prefs().getBoolean("enabled",false))state("PAUSED");}
 synchronized void configure(boolean enabled,int beam){
  // The navigation/display switch does not own the independent scheduled
  // measurement. In particular starting the fictitious WebView demo must not
  // stop a real daily acquisition or change its beam halfway through a window.
  int requestedBeam=beam==2?2:8;
  if(dailyListener!=null&&(!enabled||requestedBeam==prefs().getInt("beam",8))){
   prefs().edit().putBoolean("enabled",enabled).apply();
   start();
   if(enabled)snapshot();
   return;
  }
  stop();recognized=false;prefs().edit().putBoolean("enabled",enabled).putInt("beam",requestedBeam).apply();
  if(enabled)start();else state("OFF");
 }
 void options(String json){try{
  JSONObject o=new JSONObject(json);int beam=o.getInt("beam"),min=o.getInt("minimum"),max=o.getInt("maximum"),hz=o.getInt("displayHz"),depthScale=o.optInt("depthScale",10);
  if((beam!=8&&beam!=2)||(hz!=0&&hz!=1&&hz!=2&&hz!=5&&hz!=10&&hz!=20))throw new IllegalArgumentException();
  if(depthScale!=10&&depthScale!=100)throw new IllegalArgumentException();
  SonarPhoneProtocol.request(new byte[6],beam,min,max); // Same bounds as the encoder.
  stop();prefs().edit().putInt("beam",beam).putInt("minimum",min).putInt("maximum",max).putInt("displayHz",hz).putInt("depthScale",depthScale).apply();
  state(prefs().getBoolean("enabled",false)?"SEARCH":"OFF");snapshot();start();
 }catch(Exception invalid){state("OPTIONS");}}
 void snapshot(){emit(null,lastState.isEmpty()?(prefs().getBoolean("enabled",false)||dailyListener!=null?"SEARCH":"OFF"):lastState);}
 // A missing eligible Wi-Fi network is a definite negative for this UDP adapter.
 // If Android cannot inspect networks, keep trying discovery instead of assuming absence.
 static boolean compatibleWifiAvailable(Context c){try{return wifi(c)!=null;}catch(RuntimeException unavailable){return true;}}
 boolean responseRecognized(){return recognized&&prefs().getBoolean("enabled",false);}
 private synchronized boolean recognize(Thread owner){if(!current(owner))return false;recognized=true;return true;}
 private static Network wifi(Context context){
  Network leased=DualWifiSonar.network();if(leased!=null)return leased;
  if(DualWifiSonar.pending())return null;
  ConnectivityManager cm=(ConnectivityManager)context.getSystemService(Context.CONNECTIVITY_SERVICE);
  if(cm==null)return null;Network fallback=null,routed=null;
  for(Network n:cm.getAllNetworks()){
   NetworkCapabilities caps=cm.getNetworkCapabilities(n);
   if(caps==null||!caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)||caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN))continue;
   LinkProperties props=cm.getLinkProperties(n);
   // A hotspot may route 192.168.1.1 via its own gateway from a different
   // subnet. Prefer a directly attached sounder, but allow that Wi-Fi route
   // to be probed too. Only an actual SP200A protocol frame qualifies.
   if(!DualWifiSonar.eligible(props)){
    if(props!=null&&(routed==null||n.equals(cm.getActiveNetwork())))routed=n;
    continue;
   }
   if(!caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED))return n;
   if(fallback==null)fallback=n;
  }
  return fallback!=null?fallback:routed;
 }
 private void state(String value){
  if(!value.equals(lastState)){lastState=value;OperationLog.add(context,297,"SONAR",value);if(!value.equals("LIVE")&&!value.equals("NO_ECHO"))emit(null,value);}
 }
 private JSONObject payload(SonarPhoneProtocol.Reading r,String state)throws org.json.JSONException{
  boolean manual=prefs().getBoolean("enabled",false),daily=dailyListener!=null;
  JSONObject o=new JSONObject().put("source","sonarphone").put("state",state).put("enabled",manual||daily).put("daily",daily).put("manualEnabled",manual)
   .put("beam",prefs().getInt("beam",8)).put("packets",packets).put("invalid",invalid)
   .put("minimum",prefs().getInt("minimum",0)).put("maximum",prefs().getInt("maximum",0))
   .put("depthScale",prefs().getInt("depthScale",10)).put("displayHz",0).put("receivedHz",Math.round(receivedHz*10)/10.0).put("delivered",delivered);
  if(r!=null)o.put("sample",true).put("depth",r.hasEcho?r.rangeMetres:JSONObject.NULL).put("battery",r.battery).put("temperature",r.temperature).put("rawUnits",r.units).put("rawWhole",r.whole).put("rawFraction",r.fraction);
  return o;
 }
 private void emit(SonarPhoneProtocol.Reading r,String state){try{deliver(payload(r,state).toString());}catch(Exception ignored){}}
 private boolean current(Thread t){return worker==t&&!t.isInterrupted();}
 private void run(){
  Thread self=Thread.currentThread();
  while(current(self)){
   DatagramSocket s=null;
   try{
    Network network=wifi(context);if(network==null){state("WIFI");Thread.sleep(1500);continue;}
    s=new DatagramSocket(null);socket=s;if(!current(self))break;
    network.bindSocket(s);s.bind(new java.net.InetSocketAddress(0));s.connect(InetAddress.getByName("192.168.1.1"),SonarPhoneProtocol.PORT);s.setSoTimeout(750);
    byte[] bytes=new byte[2048],mac=null;long requestAt=0,lastData=0,opened=SystemClock.elapsedRealtime();boolean discoveryLogged=false,requestLogged=false;
    state("SEARCH");
    while(current(self)){
     long now=SystemClock.elapsedRealtime();
     if(lastData>0&&now-lastData>3500)state("LOST");
     if(now-(lastData>0?lastData:opened)>8000)break;
     if(now-requestAt>=(mac==null?1500:10000)){
      byte[] out=mac==null?SonarPhoneProtocol.discover():SonarPhoneProtocol.request(mac,prefs().getInt("beam",8),prefs().getInt("minimum",0),prefs().getInt("maximum",0));
      s.send(new DatagramPacket(out,out.length));requestAt=now;
      if(dailyListener!=null&&mac==null&&!discoveryLogged){discoveryLogged=true;OperationLog.add(context,297,"DAILY_SENSOR","UDP_DISCOVERY_SENT");}
      if(dailyListener!=null&&mac!=null&&!requestLogged){requestLogged=true;OperationLog.add(context,297,"DAILY_SENSOR","UDP_MEASUREMENT_SENT");}
     }
     DatagramPacket p=new DatagramPacket(bytes,bytes.length);
     try{s.receive(p);}catch(java.net.SocketTimeoutException timeout){
      now=SystemClock.elapsedRealtime();
      if(lastData>0&&now-lastData>3500)state("LOST");
      if(now-(lastData>0?lastData:opened)>8000)break;
      continue;
     }
     if(!current(self))break;
     int len=p.getLength();now=SystemClock.elapsedRealtime();
     if(SonarPhoneProtocol.header(bytes,len,"BUSY")){if(recognize(self))state("BUSY");continue;}
     if(SonarPhoneProtocol.header(bytes,len,"REDYFX")){
      if(!recognize(self))break;
      mac=SonarPhoneProtocol.master(bytes,len);
      if(mac==null){state("MASTER");continue;}
      requestAt=0;state("WAIT");continue;
     }
     SonarPhoneProtocol.Reading reading=SonarPhoneProtocol.reading(bytes,len,prefs().getInt("depthScale",10));
     if(reading==null){
      invalid++;
      // The address 192.168.1.1 is shared by ordinary Wi-Fi routers.
      // An unrelated UDP packet is not proof of the presence of a sounder.
      if(SonarPhoneProtocol.header(bytes,len,"REDYFC")&&recognize(self))state("FORMAT");
      continue;
     }
     if(!recognize(self))break;
     if(reading.hasEcho){
      if(!prefs().getBoolean("knownSounder",false))prefs().edit().putBoolean("knownSounder",true).apply();
      if(lastDepthWhole>=0&&lastDepthUnit==reading.units&&lastDepthWhole!=reading.whole&&now-lastDepthEdgeLog>=10000){
       OperationLog.add(context,297,"DEPTH_EDGE","u="+reading.units+" "+lastDepthWhole+":"+lastDepthFraction+">"+reading.whole+":"+reading.fraction);lastDepthEdgeLog=now;
      }
      lastDepthWhole=reading.whole;lastDepthFraction=reading.fraction;lastDepthUnit=reading.units;
     }
     packets++;lastData=now;
     if(rateAt==0){rateAt=now;rateCount=packets;}
     if(now-rateAt>=1000){receivedHz=(packets-rateCount)*1000.0/(now-rateAt);rateAt=now;rateCount=packets;}
     state(reading.hasEcho?"LIVE":"NO_ECHO");
     // Every decoded frame is relayed, including repeated depths and absent echoes.
     SonarFrameBatch queue=directDelivery;if(current(self)&&queue!=null)queue.add(reading,System.currentTimeMillis());
    }
   }catch(InterruptedException stopped){self.interrupt();}
   catch(Exception failure){if(current(self))state("RETRY");}
   finally{if(s!=null)s.close();if(socket==s)socket=null;}
   if(current(self))try{Thread.sleep(1500);}catch(InterruptedException stopped){self.interrupt();}
  }
 }
}
