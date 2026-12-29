package fr.nautic.test;

import org.junit.Test;
import static org.junit.Assert.*;
import java.net.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import javax.net.SocketFactory;

public class CameraRtspProbeTest {
 @Test public void buildsBasicAndDigestWithoutReportingSecrets() throws Exception {
  String uri="rtsp://192.168.1.8:554/stream1";
  assertEquals("Basic YWxpY2U6c2VjcmV0",CameraRtspProbe.authorization("Basic realm=\"camera\"",uri,"alice","secret"));
  String digest=CameraRtspProbe.authorization("Digest realm=\"camera\", nonce=\"nonce\"",uri,"alice","secret");
  assertTrue(digest.contains("response=\"d5f9f4cdfd25ecbf5b884422cc0c184c\""));
  assertNull(CameraRtspProbe.authorization("Digest realm=\"camera\", nonce=\"nonce\", qop=\"auth-int\"",uri,"alice","secret"));
 }
 @Test public void distinguishesCameraRefusalFromAcceptedDescribe() throws Exception {
  try(ServerSocket server=new ServerSocket(0,1,InetAddress.getByName("127.0.0.1"))){
   Thread remote=new Thread(()->{
    try(Socket s=server.accept()){
     s.setSoTimeout(3000);BufferedReader in=new BufferedReader(new InputStreamReader(s.getInputStream(),StandardCharsets.UTF_8));OutputStream out=s.getOutputStream();
     while(!in.readLine().isEmpty()){}
     out.write("RTSP/1.0 401 Unauthorized\r\nCSeq: 1\r\nWWW-Authenticate: Basic realm=\"camera\"\r\nContent-Length: 0\r\n\r\n".getBytes(StandardCharsets.UTF_8));out.flush();
     boolean valid=false;String line;while((line=in.readLine())!=null&&!line.isEmpty())if(line.equals("Authorization: Basic YWxpY2U6c2VjcmV0"))valid=true;
     out.write(("RTSP/1.0 "+(valid?"200 OK":"401 Unauthorized")+"\r\nCSeq: 2\r\nContent-Length: 0\r\n\r\n").getBytes(StandardCharsets.UTF_8));out.flush();
    }catch(Exception ignored){}
   });remote.setDaemon(true);remote.start();
   CameraRtspProbe.Result result=CameraRtspProbe.check(SocketFactory.getDefault(),"127.0.0.1",server.getLocalPort(),"/stream1","alice","secret");
   assertEquals(401,result.initial);assertEquals(200,result.authenticated);assertEquals("DESCRIBE 401 · Basic → 200",result.summary());assertFalse(result.summary().contains("secret"));remote.join(1000);
  }
 }
}
