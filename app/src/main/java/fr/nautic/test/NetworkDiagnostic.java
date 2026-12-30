package fr.nautic.test;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiManager;
import android.os.Build;
import org.json.JSONObject;

/** Read-only snapshot. Never changes the default network or requests a connection. */
final class NetworkDiagnostic {
 static String snapshot(Context context) {
  JSONObject result=new JSONObject();
  try {
   int sdk=Build.VERSION.SDK_INT, target=context.getApplicationInfo().targetSdkVersion;
   String support="unknown";
   if(sdk>=31){
    WifiManager wifi=(WifiManager)context.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
    if(wifi!=null)try{support=wifi.isStaConcurrencyForLocalOnlyConnectionsSupported()?"yes":"no";}catch(RuntimeException ignored){}
   }
   result.put("dualWifi",support).put("sdk",sdk).put("target",target);
   ConnectivityManager cm=(ConnectivityManager)context.getSystemService(Context.CONNECTIVITY_SERVICE);
   if(cm==null)return result.toString();
   int wifiCount=0;boolean wifiInternet=false,mobileInternet=false;
   for(Network net:cm.getAllNetworks()){
    NetworkCapabilities caps=cm.getNetworkCapabilities(net);
    if(caps==null||caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN))continue;
    boolean validated=caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)&&caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
    if(caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)){wifiCount++;wifiInternet|=validated;}
    if(caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR))mobileInternet|=validated;
   }
   result.put("sonarWifi",DualWifiSonar.status()).put("primaryWifi",DualWifiSonar.primaryPresent(context)).put("wifiCount",wifiCount).put("wifiInternet",wifiInternet).put("mobileInternet",mobileInternet);
  }catch(Exception ignored){}
  return result.toString();
 }
}
