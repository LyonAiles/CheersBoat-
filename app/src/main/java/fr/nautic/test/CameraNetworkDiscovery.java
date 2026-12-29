package fr.nautic.test;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import java.net.Inet4Address;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.ArrayList;
import java.util.List;

/** Bind probes to the actual Wi-Fi link, even when cellular is the default Internet route. */
final class CameraNetworkDiscovery {
 final Network network;
 final CameraNetworkRange range;
 private CameraNetworkDiscovery(Network network,CameraNetworkRange range){this.network=network;this.range=range;}
 static CameraNetworkDiscovery wifi(Context context){
  ConnectivityManager cm=(ConnectivityManager)context.getSystemService(Context.CONNECTIVITY_SERVICE);
  if(cm==null)return null;
  List<Network> networks=new ArrayList<>();
  Network active=cm.getActiveNetwork();if(active!=null)networks.add(active);
  for(Network network:cm.getAllNetworks())if(!networks.contains(network))networks.add(network);
  boolean unsupported=false;
  for(Network network:networks){
   NetworkCapabilities caps=cm.getNetworkCapabilities(network);
   if(caps==null||!caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)||caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN))continue;
   LinkProperties props=cm.getLinkProperties(network);if(props==null)continue;
   for(LinkAddress link:props.getLinkAddresses())if(link.getAddress() instanceof Inet4Address){
    try{return new CameraNetworkDiscovery(network,new CameraNetworkRange(link.getAddress().getHostAddress(),link.getPrefixLength()));}
    catch(IllegalArgumentException ignored){unsupported=true;}
   }
  }
  if(unsupported)throw new IllegalArgumentException("Unsupported Wi-Fi prefix");
  return null;
 }
 /** Avoid binding a second socket factory when Android already routes through this Wi-Fi.
  * Network binding is still mandatory when mobile data is the default route. */
 boolean isDefault(Context context){
  ConnectivityManager cm=(ConnectivityManager)context.getSystemService(Context.CONNECTIVITY_SERVICE);
  return cm!=null&&network.equals(cm.getActiveNetwork());
 }
 private static String transportKey(android.net.Uri uri){return "transport."+uri.getHost()+":"+(uri.getPort()>0?uri.getPort():554);}
 static String transport(Context context,android.net.Uri uri){return context.getSharedPreferences("nautic_camera_private",Context.MODE_PRIVATE).getString(transportKey(uri),CameraTransportPolicy.TCP);}
 static void rememberTransport(Context context,android.net.Uri uri,String mode){context.getSharedPreferences("nautic_camera_private",Context.MODE_PRIVATE).edit().putString(transportKey(uri),mode).apply();}
 static androidx.media3.exoplayer.rtsp.RtspMediaSource.Factory rtspFactory(Context context,android.net.Uri uri){return rtspFactory(context,uri,transport(context,uri));}
 static androidx.media3.exoplayer.rtsp.RtspMediaSource.Factory rtspFactory(Context context,android.net.Uri uri,String mode){
  androidx.media3.exoplayer.rtsp.RtspMediaSource.Factory factory=new androidx.media3.exoplayer.rtsp.RtspMediaSource.Factory().setForceUseRtpTcp(true);
  try{CameraNetworkDiscovery local=wifi(context);if(local!=null&&local.range.contains(uri.getHost())){
   boolean wifiIsDefault=local.isDefault(context);
   factory.setForceUseRtpTcp(CameraTransportPolicy.forceTcp(mode,wifiIsDefault));
   if(!CameraTransportPolicy.defaultRoute(wifiIsDefault))factory.setSocketFactory(local.network.getSocketFactory());
  }}catch(Exception ignored){}
  return factory;
 }
 /** 1 = open, 0 = refused (host responded), -1 = no response. */
 int probe(String host,int port){
  if(!range.contains(host)||Thread.currentThread().isInterrupted())return -1;
  try(Socket socket=network.getSocketFactory().createSocket()){
   socket.connect(new InetSocketAddress(host,port),450);return 1;
  }catch(Exception e){
   for(Throwable cause=e;cause!=null;cause=cause.getCause())if(cause instanceof android.system.ErrnoException&&((android.system.ErrnoException)cause).errno==android.system.OsConstants.ECONNREFUSED)return 0;
   String message=e.getMessage();return message!=null&&(message.contains("ECONNREFUSED")||message.contains("Connection refused"))?0:-1;
  }
 }
 static final class Result{
  final String host,status;final int port;
  Result(String host,String status,int port){this.host=host;this.status=status;this.port=port;}
 }
 Result scan(String host,List<Integer> ports,boolean equipment){
  boolean responding=false;
  for(int port:ports){int result=probe(host,port);if(result==1)return new Result(host,"rtsp",port);if(result==0)responding=true;}
  if(equipment&&!responding)for(int port:new int[]{6668,6667,80,443}){int result=probe(host,port);if(result>=0){responding=true;break;}}
  return new Result(host,responding?"unknown":"offline",0);
 }
}
