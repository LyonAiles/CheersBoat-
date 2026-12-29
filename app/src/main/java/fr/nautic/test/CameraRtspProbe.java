package fr.nautic.test;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.regex.*;
import javax.net.SocketFactory;

/** Independent, bounded RTSP DESCRIBE check. Never returns headers, credentials or SDP. */
final class CameraRtspProbe {
 private static final Pattern PARAM=Pattern.compile("([A-Za-z0-9_-]+)\\s*=\\s*(?:\"((?:\\\\.|[^\"])*)\"|([^,\\s]+))");
 private static final Pattern STATUS=Pattern.compile("^RTSP/1\\.0\\s+(\\d{3})(?:\\s|$)");
 static final class Result {
  final int initial,authenticated;final String scheme;
  Result(int initial,int authenticated,String scheme){this.initial=initial;this.authenticated=authenticated;this.scheme=scheme;}
  String summary(){return "DESCRIBE "+(initial==0?"—":initial)+(scheme.isEmpty()?"":" · "+scheme)+(authenticated==0?"":" → "+authenticated);}
 }
 private static final class Reply {
  int status,length;final List<String> challenges=new ArrayList<>();
 }
 static Result check(SocketFactory factory,String host,int port,String path,String user,String password){
  if(path==null||!path.startsWith("/")||path.indexOf('\r')>=0||path.indexOf('\n')>=0||path.indexOf(' ')>=0)return new Result(0,0,"");
  String target="rtsp://"+host+":"+port+path;
  int initial=0;String scheme="";
  try(Socket socket=factory.createSocket()){
   socket.connect(new InetSocketAddress(host,port),2000);socket.setSoTimeout(2500);
   InputStream in=new BufferedInputStream(socket.getInputStream());OutputStream out=socket.getOutputStream();
   Reply first=describe(in,out,target,1,null);initial=first.status;
   if(initial!=401||user.isEmpty()||password.isEmpty())return new Result(initial,0,"");
   String authorization=null;
   // Prefer Digest when both schemes are offered. Do not retry more than once.
   for(String challenge:first.challenges)if(challenge.regionMatches(true,0,"Digest ",0,7)){
    authorization=authorization(challenge,target,user,password);scheme=authorization==null?"Digest?":"Digest";if(authorization!=null)break;
   }
   if(scheme.isEmpty())for(String challenge:first.challenges)if(challenge.regionMatches(true,0,"Basic",0,5)){
    authorization=authorization(challenge,target,user,password);scheme="Basic";break;
   }
   if(authorization==null)return new Result(initial,0,scheme.isEmpty()?"?":scheme);
   Reply second=describe(in,out,target,2,authorization);return new Result(initial,second.status,scheme);
  }catch(Exception ignored){return new Result(initial,0,scheme);}
 }
 private static Reply describe(InputStream in,OutputStream out,String target,int seq,String auth)throws IOException{
  String request="DESCRIBE "+target+" RTSP/1.0\r\nCSeq: "+seq+"\r\nAccept: application/sdp\r\n"+(auth==null?"":"Authorization: "+auth+"\r\n")+"\r\n";
  out.write(request.getBytes(StandardCharsets.UTF_8));out.flush();
  Reply r=new Reply();Matcher m=STATUS.matcher(line(in));if(!m.find())throw new IOException();r.status=Integer.parseInt(m.group(1));
  for(int n=0;n<64;n++){
   String line=line(in);if(line.isEmpty())break;
   int colon=line.indexOf(':');if(colon<0)continue;String name=line.substring(0,colon).trim(),value=line.substring(colon+1).trim();
   if("WWW-Authenticate".equalsIgnoreCase(name))r.challenges.add(value);
   if("Content-Length".equalsIgnoreCase(name))r.length=Integer.parseInt(value);
  }
  if(r.length<0||r.length>65536)throw new IOException();
  // Only a challenge response is reused, and its body must be drained before the next request.
  if(r.status==401)for(int n=0;n<r.length;n++)if(in.read()<0)throw new EOFException();
  return r;
 }
 private static String line(InputStream in)throws IOException{
  ByteArrayOutputStream b=new ByteArrayOutputStream();
  for(int n=0;n<8192;n++){int c=in.read();if(c<0)throw new EOFException();if(c=='\n')return new String(b.toByteArray(),StandardCharsets.UTF_8);if(c!='\r')b.write(c);}
  throw new IOException();
 }
 static String authorization(String challenge,String uri,String user,String password)throws Exception{
  if(challenge.regionMatches(true,0,"Basic",0,5))return "Basic "+base64((user+":"+password).getBytes(StandardCharsets.UTF_8));
  if(!challenge.regionMatches(true,0,"Digest ",0,7))return null;
  Map<String,String> p=new HashMap<>();Matcher m=PARAM.matcher(challenge.substring(7));
  while(m.find())p.put(m.group(1).toLowerCase(Locale.ROOT),m.group(2)==null?m.group(3):m.group(2));
  String realm=p.get("realm"),nonce=p.get("nonce"),algorithm=p.containsKey("algorithm")?p.get("algorithm"):"MD5";
  if(realm==null||nonce==null)return null;
  boolean sess=algorithm.toLowerCase(Locale.ROOT).endsWith("-sess");String hash=sess?algorithm.substring(0,algorithm.length()-5):algorithm;
  if(!"MD5".equalsIgnoreCase(hash)&&!"SHA-256".equalsIgnoreCase(hash))return null;
  String qop=p.get("qop");if(qop!=null&&!Arrays.asList(qop.toLowerCase(Locale.ROOT).replace(" ","").split(",")).contains("auth"))return null;
  String cnonce=UUID.randomUUID().toString().replace("-",""),nc="00000001";
  String a1=hex(hash,user+":"+realm+":"+password);if(sess)a1=hex(hash,a1+":"+nonce+":"+cnonce);
  String a2=hex(hash,"DESCRIBE:"+uri),response=hex(hash,a1+":"+nonce+":"+(qop==null?"":nc+":"+cnonce+":auth:")+a2);
  return "Digest username="+quote(user)+", realm="+quote(realm)+", nonce="+quote(nonce)+", uri="+quote(uri)+", response="+quote(response)+", algorithm="+algorithm+(qop==null?(sess?", cnonce="+quote(cnonce):""):", qop=auth, nc="+nc+", cnonce="+quote(cnonce))+(p.containsKey("opaque")?", opaque="+quote(p.get("opaque")):"");
 }
 private static String quote(String s){return "\""+s.replace("\\","\\\\").replace("\"","\\\"").replace("\r","").replace("\n","")+"\"";}
 private static String hex(String algorithm,String s)throws Exception{StringBuilder out=new StringBuilder();for(byte b:MessageDigest.getInstance(algorithm).digest(s.getBytes(StandardCharsets.UTF_8)))out.append(String.format(Locale.ROOT,"%02x",b&255));return out.toString();}
 private static String base64(byte[] in){String abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";StringBuilder out=new StringBuilder();for(int i=0;i<in.length;i+=3){int a=in[i]&255,b=i+1<in.length?in[i+1]&255:0,c=i+2<in.length?in[i+2]&255:0;out.append(abc.charAt(a>>2)).append(abc.charAt(((a&3)<<4)|(b>>4))).append(i+1<in.length?abc.charAt(((b&15)<<2)|(c>>6)):'=').append(i+2<in.length?abc.charAt(c&63):'=');}return out.toString();}
}
