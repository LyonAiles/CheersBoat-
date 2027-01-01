package fr.nautic.test;
import org.junit.Test;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import static org.junit.Assert.*;
public class WaterSampleMathTest {
 @Test public void stableMedianRejectsOutliersAndAppliesCorrectionOnlyOnce(){
  List<Double> values=new ArrayList<>();for(int i=0;i<28;i++)values.add(1.7+(i%3)*.01);values.add(4.0);values.add(.2);
  assertEquals(1.71,WaterSampleMath.stableWindow(values),.01);
  assertEquals(2.01,WaterSampleMath.corrected(Arrays.asList(1.70,1.71,1.72),30),.0001);
  assertEquals(1.51,WaterSampleMath.corrected(Arrays.asList(1.70,1.71,1.72),-20),.0001);
 }
 @Test public void singleThirtySecondWindowNeedsEightRealStableSeconds(){
  List<Double> eight=Arrays.asList(1.70,1.71,1.70,1.71,1.70,1.71,1.70,1.71);
  assertEquals(1.705,WaterSampleMath.stableWindow(eight,8),.001);
  assertEquals(1.955,WaterSampleMath.correctedSingle(WaterSampleMath.stableWindow(eight,8),25),.001);
  assertTrue(Double.isNaN(WaterSampleMath.stableWindow(eight.subList(0,7),8)));
  assertTrue(Double.isNaN(WaterSampleMath.stableWindow(Arrays.asList(1.0,1.1,1.2,1.3,1.4,1.5,1.6,1.7),8)));
  assertTrue(Double.isNaN(WaterSampleMath.correctedSingle(Double.NaN,25)));
 }
 @Test public void incompleteOrMovingOrUnstableNeverProducesMeasurement(){
  assertTrue(Double.isNaN(WaterSampleMath.stableWindow(Arrays.asList(1.7,1.7))));
  List<Double> moving=new ArrayList<>();for(int i=0;i<30;i++)moving.add(1.5+i*.02);
  assertTrue(Double.isNaN(WaterSampleMath.stableWindow(moving)));
  assertTrue(Double.isNaN(WaterSampleMath.corrected(Arrays.asList(1.7,1.9,1.7),25)));
  assertTrue(Double.isNaN(WaterSampleMath.corrected(Arrays.asList(1.7,1.7),25)));
  assertTrue(Double.isNaN(WaterSampleMath.corrected(Arrays.asList(4.9,4.9,4.9),25)));
 }
 @Test public void coherenceComparesIndependentWindowsInMillimetres(){
  assertTrue(WaterSampleMath.coherent(2.10,2.08,2));
  assertTrue(WaterSampleMath.coherent(2.10,2.12,2));
  assertFalse(WaterSampleMath.coherent(2.10,2.07,2));
  assertFalse(WaterSampleMath.coherent(Double.NaN,2.10,2));
  assertFalse(WaterSampleMath.coherent(2.10,Double.NaN,2));
  assertTrue(WaterSampleMath.coherent(2.10,2.11,.1));
  assertFalse(WaterSampleMath.coherent(2.10,2.16,100));
 }
}
