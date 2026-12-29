package fr.nautic.test;
import org.junit.Test;
import static org.junit.Assert.*;
public class CameraTransportPolicyTest {
 @Test public void keepLocalWifiBoundWhenMobileIsDefault(){
  assertFalse(CameraTransportPolicy.defaultRoute(false));assertTrue(CameraTransportPolicy.defaultRoute(true));
  assertTrue(CameraTransportPolicy.forceTcp(CameraTransportPolicy.AUTO,false));
  assertFalse(CameraTransportPolicy.forceTcp(CameraTransportPolicy.AUTO,true));
  assertTrue(CameraTransportPolicy.forceTcp(CameraTransportPolicy.TCP,true));
 }
 @Test public void onlyRetryAppropriateTransportFailures(){
  assertTrue(CameraTransportPolicy.retryTransport(CameraTransportPolicy.TCP,true,461,"ERROR_CODE_IO_UNSPECIFIED"));
  assertTrue(CameraTransportPolicy.retryTransport(CameraTransportPolicy.TCP,true,0,"TIMEOUT"));
  assertFalse(CameraTransportPolicy.retryTransport(CameraTransportPolicy.TCP,true,401,"ERROR_CODE_IO_UNSPECIFIED"));
  assertFalse(CameraTransportPolicy.retryTransport(CameraTransportPolicy.TCP,true,404,"ERROR_CODE_IO_UNSPECIFIED"));
  assertFalse(CameraTransportPolicy.retryTransport(CameraTransportPolicy.TCP,true,0,"ERROR_CODE_DECODING_FAILED"));
  assertFalse(CameraTransportPolicy.retryTransport(CameraTransportPolicy.TCP,false,0,"TIMEOUT"));
  assertFalse(CameraTransportPolicy.retryTransport(CameraTransportPolicy.AUTO,true,0,"TIMEOUT"));
 }
}
