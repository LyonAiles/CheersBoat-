package fr.nautic.test;

/** RTSP signalling stays on TCP; AUTO lets Media3 try RTP/UDP and fall back to RTP/TCP. */
final class CameraTransportPolicy {
 static final String TCP="TCP",AUTO="UDP/TCP";
 static boolean defaultRoute(boolean wifiIsDefault){return wifiIsDefault;}
 static boolean forceTcp(String preference,boolean wifiIsDefault){return !wifiIsDefault||!AUTO.equals(preference);}
 static boolean retryTransport(String mode,boolean wifiIsDefault,int response,String code){
  return TCP.equals(mode)&&wifiIsDefault&&(response==0||response==461)&&!CameraRtspFailure.authentication(response)&&!code.contains("DECOD");
 }
}
