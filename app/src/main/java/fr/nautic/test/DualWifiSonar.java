package fr.nautic.test;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.LinkProperties;
import android.net.wifi.WifiManager;
import android.net.wifi.WifiNetworkSpecifier;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

/** An opt-in local-only Wi-Fi lease. Never changes the app/system default route. */
final class DualWifiSonar {
 interface Listener {void result(String state);}
 private static final Handler MAIN=new Handler(Looper.getMainLooper());
 private static volatile Network secondary,primary;
 private static volatile ConnectivityManager.NetworkCallback request;
 private static volatile String status="OFF";
 private static ConnectivityManager manager;
 private static Listener listener;
 private static Runnable watchdog,monitor;
 static boolean supported(Context c){
  if(Build.VERSION.SDK_INT<31||c.getApplicationInfo().targetSdkVersion<31)return false;
  try{WifiManager w=(WifiManager)c.getApplicationContext().getSystemService(Context.WIFI_SERVICE);return w!=null&&w.isStaConcurrencyForLocalOnlyConnectionsSupported();}catch(RuntimeException e){return false;}
 }
 private static ConnectivityManager connectivity(Context c){return (ConnectivityManager)c.getSystemService(Context.CONNECTIVITY_SERVICE);}
 // The primary may be a phone hotspot which Android has not yet validated.
 static Network internetWifi(Context c){
  try{ConnectivityManager cm=connectivity(c);if(cm==null)return null;
   Network fallback=null;
   for(Network n:cm.getAllNetworks()){NetworkCapabilities cap=cm.getNetworkCapabilities(n);
    if(cap==null||n.equals(secondary)||!cap.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)||cap.hasTransport(NetworkCapabilities.TRANSPORT_VPN))continue;
    if(cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)&&cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED))return n;
    // Do not mistake the existing direct SonarPhone link for an Internet hotspot.
    if(!eligible(cm.getLinkProperties(n))&&(fallback==null||n.equals(cm.getActiveNetwork())))fallback=n;
   }return fallback;
  }catch(RuntimeException e){return null;}
 }
 static boolean shouldOffer(Context c){return supported(c)&&request==null&&internetWifi(c)!=null;}
 static boolean pending(){return request!=null&&secondary==null;}
 static boolean active(){return request!=null;}
 static Network network(){return secondary;}
 static String status(){return status;}
 static boolean primaryPresent(Context c){try{return primary!=null&&connectivity(c).getNetworkCapabilities(primary)!=null;}catch(RuntimeException e){return false;}}
 static boolean eligible(LinkProperties props){
  if(props==null)return false;
  final int sonar=0xc0a80101;
  for(android.net.LinkAddress a:props.getLinkAddresses()){
   byte[] ip=a.getAddress().getAddress();int prefix=a.getPrefixLength();
   if(ip.length!=4||prefix<8||prefix>32)continue;
   int value=((ip[0]&255)<<24)|((ip[1]&255)<<16)|((ip[2]&255)<<8)|(ip[3]&255);
   int mask=-1<<(32-prefix);
   if(value!=sonar&&(value&mask)==(sonar&mask))return true;
  }return false;
 }
 static void start(Context c,String ssid,String pass,Listener result){
  if(!supported(c)){result.result("UNSUPPORTED");return;}
  if(request!=null){result.result(secondary!=null?"CONNECTED":"PENDING");return;}
  Context app=c.getApplicationContext();Network main=internetWifi(app);
  if(main==null){result.result("PRIMARY_REQUIRED");return;}
  try{
   WifiNetworkSpecifier.Builder spec=new WifiNetworkSpecifier.Builder().setSsid(ssid);
   if(!pass.isEmpty())spec.setWpa2Passphrase(pass);
   NetworkRequest wanted=new NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
    .removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).setNetworkSpecifier(spec.build()).build();
   manager=connectivity(app);if(manager==null){result.result("FAILED");return;}
   primary=main;listener=result;status="PENDING";
   ConnectivityManager.NetworkCallback callback=new ConnectivityManager.NetworkCallback(){
    private void verify(Network net,LinkProperties properties){
     if(request!=this||secondary!=null)return;
     // Wait for Android's actual link properties, not just the association event.
     if(net.equals(primary)||!primaryPresent(app)){finish("PRIMARY_LOST");return;}
     if(!eligible(properties)){status="WAIT_ADDRESS";return;}
     secondary=net;status="CONNECTED";if(watchdog!=null)MAIN.removeCallbacks(watchdog);
     final ConnectivityManager.NetworkCallback owner=this;
     monitor=new Runnable(){int missing;public void run(){
      if(request!=owner)return;
      if(primaryPresent(app))missing=0;else missing++;
      if(missing>=2){finish("PRIMARY_LOST");return;}MAIN.postDelayed(this,5000);
     }
     };MAIN.postDelayed(monitor,5000);
     OperationLog.add(app,297,"DUAL_WIFI","CONNECTED");Listener l=listener;if(l!=null)l.result("CONNECTED");
    }
    @Override public void onAvailable(Network net){MAIN.post(()->verify(net,manager==null?null:manager.getLinkProperties(net)));}
    @Override public void onLinkPropertiesChanged(Network net,LinkProperties lp){MAIN.post(()->verify(net,lp));}
    @Override public void onUnavailable(){MAIN.post(()->{if(request==this)finish("FAILED");});}
    @Override public void onLost(Network net){MAIN.post(()->{if(request==this)finish("LOST");});}
   };
   request=callback;
   watchdog=()->{if(request==callback&&secondary==null)finish("WAIT_ADDRESS".equals(status)?"ADDRESS_MISSING":"TIMEOUT");};
   MAIN.postDelayed(watchdog,45000);
   manager.requestNetwork(wanted,callback);
  }catch(IllegalArgumentException e){if(request==null&&listener==null){status="INVALID";result.result("INVALID");}else finish("INVALID");}
   catch(SecurityException e){if(request==null&&listener==null){status="PERMISSION";result.result("PERMISSION");}else finish("PERMISSION");}
   catch(RuntimeException e){if(request==null&&listener==null){status="FAILED";result.result("FAILED");}else finish("FAILED");}
 }
 private static void finish(String state){
  Listener l=listener;listener=null;ConnectivityManager.NetworkCallback old=request;request=null;secondary=null;primary=null;status=state;
  if(watchdog!=null)MAIN.removeCallbacks(watchdog);watchdog=null;if(monitor!=null)MAIN.removeCallbacks(monitor);monitor=null;
  if(manager!=null&&old!=null)try{manager.unregisterNetworkCallback(old);}catch(RuntimeException ignored){}
  manager=null;if(l!=null)l.result(state);
 }
 static void release(){finish("OFF");}
}
