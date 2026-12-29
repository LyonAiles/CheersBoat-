package fr.nautic.test;
import org.junit.Test;
import static org.junit.Assert.*;
public class CameraRtspFailureTest {
 @Test public void detectsAuthenticationAndMissingPathInNestedCauses(){
  assertEquals(401,CameraRtspFailure.status(new Exception("wrapper",new Exception("DESCRIBE 401 Unauthorized"))));
  assertEquals(403,CameraRtspFailure.status(new Exception("RTSP/1.0 403 Forbidden")));
  assertEquals(404,CameraRtspFailure.status(new Exception("DESCRIBE failed: 404 Not Found")));
  assertTrue(CameraRtspFailure.authentication(401));assertFalse(CameraRtspFailure.authentication(404));
 }
 @Test public void doesNotInterpretAnAddressOrPasswordAsStatus(){
  assertEquals(0,CameraRtspFailure.status(new Exception("rtsp://user:401@192.168.1.4:554/stream1")));
  assertEquals(0,CameraRtspFailure.status(new Exception("timeout")));
 }
}
