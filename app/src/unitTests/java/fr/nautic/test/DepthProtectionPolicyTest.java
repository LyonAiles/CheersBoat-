package fr.nautic.test;
import org.junit.Test;
import static org.junit.Assert.*;

public class DepthProtectionPolicyTest {
 @Test public void actualDepthForcesTheExactBandsEvenWithTheOptionOff(){
  assertFalse(DepthProtectionPolicy.enabled(false,Double.NaN));
  assertTrue(DepthProtectionPolicy.enabled(true,Double.NaN));
  assertFalse(DepthProtectionPolicy.enabled(false,2.50));
  assertTrue(DepthProtectionPolicy.enabled(false,2.499));
  assertFalse(DepthProtectionPolicy.rapid(2.0));
  assertTrue(DepthProtectionPolicy.rapid(1.999));
  assertFalse(DepthProtectionPolicy.rapid(0));
 }
 @Test public void consecutiveQualifyingDropsEscalateAndStabilizationResets(){
  assertEquals(DepthProtectionPolicy.Trend.NOTICE,DepthProtectionPolicy.trend(2.00,1.98,false,2));
  assertEquals(DepthProtectionPolicy.Trend.ALARM,DepthProtectionPolicy.trend(1.98,1.96,true,2));
  assertEquals(DepthProtectionPolicy.Trend.NONE,DepthProtectionPolicy.trend(1.96,1.951,true,2));
  assertEquals(DepthProtectionPolicy.Trend.NOTICE,DepthProtectionPolicy.trend(1.951,1.93,false,2));
  assertEquals(DepthProtectionPolicy.Trend.NONE,DepthProtectionPolicy.trend(1.93,2.00,true,2));
  assertEquals(DepthProtectionPolicy.Trend.NONE,DepthProtectionPolicy.trend(2,1.981,false,2));
  assertEquals(DepthProtectionPolicy.Trend.NOTICE,DepthProtectionPolicy.trend(2,1.98,false,1));
  assertEquals(DepthProtectionPolicy.Trend.NONE,DepthProtectionPolicy.trend(2,1.98,false,3));
  assertEquals(DepthProtectionPolicy.Trend.NONE,DepthProtectionPolicy.trend(Double.NaN,1.40,true,2));
 }
 @Test public void manualDepthMustBeActuallyStableAcrossEightContinuousSeconds(){
  DepthProtectionPolicy.ManualWindow w=new DepthProtectionPolicy.ManualWindow();long t=100000;
  for(int i=0;i<8;i++)assertTrue(Double.isNaN(w.add(t+i*1000,1.70)));
  assertEquals(1.70,w.add(t+8000,1.70),.001);
  w.clear();for(int i=0;i<8;i++)w.add(t+i*2000,1.70);
  assertTrue(Double.isNaN(w.add(t+16000,1.70)));
  w.clear();for(int i=0;i<8;i++)w.add(t+i*1000,Double.NaN);
  assertTrue(Double.isNaN(w.add(t+8000,1.70)));
 }
}
