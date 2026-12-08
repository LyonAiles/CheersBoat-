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

/** Foreground-only SP200A adapter. Bind this UDP socket to Wi-Fi, never the whole app. */
final class SonarPhoneLink {
 interface Listener {void event(String json);}
 private final Context context;private final Listener listener;
 private volatile DatagramSocket socket;private volatile Thread worker;
 private volatile String lastState="";private long packets,invalid,lastUi,delivered,rateAt,rateCount;private double receivedHz;
 SonarPhoneLink(Context c,Listener l){context=c.getApplicationContext();listener=l;}
 private android.content.SharedPreferences prefs(){return context.getSharedPreferences("nautic_sonarphone",Context.MODE_PRIVATE);}
 synchronized void start(){
  if(worker!=null||!prefs().getBoolean("enabled",false))return;
  rateAt=0;receivedHz=0;
  worker=new Thread(this::run,"nautic-sonarphone");worker.start();
 }
 synchronized void stop(){Thread t=worker;worker=null;if(t!=null)t.interrupt();DatagramSocket s=socket;if(s!=null)s.close();if(prefs().getBoolean("enabled",false))state("PAUSED");}
 void configure(boolean enabled,int beam){
  stop();prefs().edit().putBoolean("enabled",enabled).putInt("beam",beam==2?2:8).apply();
  if(enabled)start();else state("OFF");
 }
 void options(String json){try{
  JSONObject o=new JSONObject(json);int beam=o.getInt("beam"),min=o.getInt("minimum"),max=o.getInt("maximum"),hz=o.getInt("displayHz");
  if((beam!=8&&beam!=2)||(hz!=1&&hz!=2&&hz!=5&&hz!=10&&hz!=20))throw new IllegalArgumentException();
  SonarPhoneProtocol.request(new byte[6],beam,min,max); // Same bounds as the encoder.
  stop();prefs().edit().putInt("beam",beam).putInt("minimum",min).putInt("maximum",max).putInt("displayHz",hz).apply();
  state(prefs().getBoolean("enabled",false)?"SEARCH":"OFF");snapshot();start();
 }catch(Exception invalid){state("OPTIONS");}}
 void snapshot(){emit(null,lastState.isEmpty()?(prefs().getBoolean("enabled",false)?"SEARCH":"OFF"):lastState);}
 private Network wifi(){
  ConnectivityManager cm=(ConnectivityManager)context.getSystemService(Context.CONNECTIVITY_SERVICE);
  for(Network n:cm.getAllNetworks()){
   NetworkCapabilities caps=cm.getNetworkCapabilities(n);LinkProperties props=cm.getLinkProperties(n);
   if(caps==null||!caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)||props==null)continue;
   for(LinkAddress a:props.getLinkAddresses()){
    byte[] ip=a.getAddress().getAddress();int prefix=a.getPrefixLength();
    if(ip.length==4&&prefix>=24&&prefix<=30&&(ip[0]&255)==192&&(ip[1]&255)==168&&(ip[2]&255)==1){
     int mask=(255<<(32-prefix))&255;if(((ip[3]&255)&mask)==(1&mask))return n;
    }
   }
  }return null;
 }
 private void state(String value){
  if(!value.equals(lastState)){lastState=value;OperationLog.add(context,297,"SONAR",value);emit(null,value);}
 }
 private void emit(SonarPhoneProtocol.Reading r,String state){try{
  JSONObject o=new JSONObject().put("state",state).put("enabled",prefs().getBoolean("enabled",false))
   .put("beam",prefs().getInt("beam",8)).put("packets",packets).put("invalid",invalid)
   .put("minimum",prefs().getInt("minimum",0)).put("maximum",prefs().getInt("maximum",0))
   .put("displayHz",prefs().getInt("displayHz",5)).put("receivedHz",Math.round(receivedHz*10)/10.0).put("delivered",delivered);
  if(r!=null)o.put("sample",true).put("depth",r.hasEcho?r.rangeMetres:JSONObject.NULL).put("battery",r.battery).put("temperature",r.temperature);
  listener.event(o.toString());
 }catch(Exception ignored){}}
 private boolean current(Thread t){return worker==t&&!t.isInterrupted();}
 private void run(){
  Thread self=Thread.currentThread();
  while(current(self)){
   DatagramSocket s=null;
   try{
    Network network=wifi();if(network==null){state("WIFI");Thread.sleep(1500);continue;}
    s=new DatagramSocket(null);socket=s;if(!current(self))break;
    network.bindSocket(s);s.bind(new java.net.InetSocketAddress(0));s.connect(InetAddress.getByName("192.168.1.1"),SonarPhoneProtocol.PORT);s.setSoTimeout(750);
    byte[] bytes=new byte[2048],mac=null;long requestAt=0,lastData=0,opened=SystemClock.elapsedRealtime();
    state("SEARCH");
    while(current(self)){
     long now=SystemClock.elapsedRealtime();
     if(lastData>0&&now-lastData>3500)state("LOST");
     if(now-(lastData>0?lastData:opened)>8000)break;
     if(now-requestAt>=(mac==null?1500:10000)){
      byte[] out=mac==null?SonarPhoneProtocol.discover():SonarPhoneProtocol.request(mac,prefs().getInt("beam",8),prefs().getInt("minimum",0),prefs().getInt("maximum",0));
      s.send(new DatagramPacket(out,out.length));requestAt=now;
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
     if(SonarPhoneProtocol.header(bytes,len,"BUSY"))continue;
     if(SonarPhoneProtocol.header(bytes,len,"REDYFX")){
      mac=SonarPhoneProtocol.master(bytes,len);
      if(mac==null){state("MASTER");continue;}
      requestAt=0;state("WAIT");continue;
     }
     SonarPhoneProtocol.Reading reading=SonarPhoneProtocol.reading(bytes,len);
     if(reading==null){invalid++;if(invalid==1)state("FORMAT");continue;}
     packets++;lastData=now;
     if(rateAt==0){rateAt=now;rateCount=packets;}
     if(now-rateAt>=1000){receivedHz=(packets-rateCount)*1000.0/(now-rateAt);rateAt=now;rateCount=packets;}
     state(reading.hasEcho?"LIVE":"NO_ECHO");
     // Bounded WebView traffic; raw sensor reception continues at full cadence.
     if(now-lastUi>=1000/prefs().getInt("displayHz",5)){lastUi=now;delivered++;emit(reading,lastState);}
    }
   }catch(InterruptedException stopped){self.interrupt();}
   catch(Exception failure){if(current(self))state("RETRY");}
   finally{if(s!=null)s.close();if(socket==s)socket=null;}
   if(current(self))try{Thread.sleep(1500);}catch(InterruptedException stopped){self.interrupt();}
  }
 }
}
