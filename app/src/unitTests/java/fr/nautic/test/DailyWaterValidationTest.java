package fr.nautic.test;
import org.junit.Test;
import static org.junit.Assert.*;
public class DailyWaterValidationTest {
 private static final long START=1000000L;
 private static double north(double metres){return Math.toDegrees(metres/6371000.0);}
 private DailyWaterValidation validSetup(){
  DailyWaterValidation v=new DailyWaterValidation();v.configuration(true,0);v.beginGps(START);return v;
 }
 @Test public void stableGpsAtAnyLocationAllowsPublicationWithoutSpeedOrAccuracy(){
  DailyWaterValidation v=validSetup();
  // First position may arrive late; no preflight point or speed is required.
  assertTrue(v.gpsPoint(START+8000,48.5,4.0));
  assertTrue(v.gpsPoint(START+16000,48.5+north(19.9),4.0));
  assertTrue(v.gpsPoint(START+29000,48.5+north(-10),4.0));
  v.finishGps();assertTrue(v.valid());
 }
 @Test public void displacementBeyondTwentyMetresIsLatchedEvenAfterReturning(){
  DailyWaterValidation v=validSetup();
  v.gpsPoint(START+1000,48.5,4.0);
  v.gpsPoint(START+10000,48.5+north(15),4.0);
  v.gpsPoint(START+20000,48.5+north(20.1),4.0);
  v.gpsPoint(START+29000,48.5,4.0);
  v.finishGps();assertFalse(v.valid());assertEquals(1,v.reasons().size());
  assertTrue(v.reasons().contains("Déplacement GPS supérieur à 20 m"));
 }
 @Test public void duplicateOldInvalidOrOutsideWindowFixesCannotConfirmImmobility(){
  DailyWaterValidation v=validSetup();
  assertFalse(v.gpsPoint(START-1,48.5,4.0));
  assertTrue(v.gpsPoint(START+1000,48.5,4.0));
  assertFalse(v.gpsPoint(START+1000,48.5,4.0));
  assertFalse(v.gpsPoint(START+1200,Double.NaN,4.0));
  assertFalse(v.gpsPoint(START+30001,48.5,4.0));
  v.finishGps();assertFalse(v.valid());
  assertTrue(v.reasons().contains("Positions GPS insuffisantes pour vérifier l’immobilité"));
 }
 @Test public void secondFreshPositionCanConfirmImmobilityEvenAtSameCoordinates(){
  DailyWaterValidation v=validSetup();v.gpsPoint(START+1000,0,0);v.gpsPoint(START+29999,0,0);v.finishGps();assertTrue(v.valid());
 }
 @Test public void configurationGuardsRemainIndependentOfGps(){
  DailyWaterValidation v=validSetup();v.configuration(false,Double.NaN);
  v.gpsPoint(START+1000,48.5,4.0);v.gpsPoint(START+29000,48.5,4.0);v.finishGps();
  assertFalse(v.valid());assertEquals(2,v.reasons().size());
  v.clear();assertTrue(v.valid());v.configuration(true,501);assertFalse(v.valid());
 }
}
