package fr.nautic.test;
import org.junit.Test;
import static org.junit.Assert.*;
import java.net.*;
import java.io.IOException;
public class DailyWaterFailureTest {
 @Test public void diagnosedSensorStates(){
  assertEquals("Sondeur introuvable sur le Wi-Fi",DailyWaterFailure.sensor("SEARCH"));
  assertEquals("Aucun écho exploitable",DailyWaterFailure.sensor("NO_ECHO"));
  assertEquals("Sondeur occupé",DailyWaterFailure.sensor("BUSY"));
  assertEquals("Aucune mesure réelle du sondeur",DailyWaterFailure.sensor(""));
 }
 @Test public void diagnosedTransmissionFailures(){
  assertTrue(DailyWaterFailure.transmission(new UnknownHostException()).contains("DNS"));
  assertTrue(DailyWaterFailure.transmission(new SocketTimeoutException()).contains("Délai"));
  assertTrue(DailyWaterFailure.transmission(new IOException("HTTP 503")).contains("503"));
  assertFalse(DailyWaterFailure.transmission(new IOException("private URL")).contains("private"));
 }
}
