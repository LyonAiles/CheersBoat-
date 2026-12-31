package fr.nautic.test;
import org.junit.Test;
import static org.junit.Assert.*;
public class DailyWaterValidationTest {
 @Test public void validConditionsPermitPublication(){
  DailyWaterValidation v=new DailyWaterValidation();
  v.configuration(true,0);
  for(int phase=0;phase<3;phase++)v.gps(true,true,true,true);
  assertTrue(v.valid());
 }
 @Test public void missingGpsDoesNotBecomeAValidHeightWhenGpsLaterReturns(){
  DailyWaterValidation v=new DailyWaterValidation();
  v.configuration(true,0);v.gps(false,false,false,true);
  v.gps(true,true,true,true);v.gps(true,true,true,true);
  assertFalse(v.valid());assertTrue(v.reasons().contains("GPS récent indisponible"));
 }
 @Test public void missingOrInvalidCorrectionAndWrongBiefAreIndependent(){
  DailyWaterValidation v=new DailyWaterValidation();
  v.configuration(false,Double.NaN);v.gps(true,false,true,true);
  assertFalse(v.valid());assertEquals(3,v.reasons().size());
  v.configuration(true,0);v.gps(true,true,true,true);
  assertEquals(3,v.reasons().size());v.clear();assertTrue(v.valid());
  v.configuration(true,501);assertFalse(v.valid());
 }
 @Test public void motionAndZoneRejectionIsLatchedAndDeduplicated(){
  DailyWaterValidation v=new DailyWaterValidation();
  v.configuration(true,10);v.gps(true,true,true,true);
  v.gps(true,true,false,true);v.gps(true,false,false,true);
  v.gps(true,true,true,true);assertFalse(v.valid());assertEquals(2,v.reasons().size());
 }
}
