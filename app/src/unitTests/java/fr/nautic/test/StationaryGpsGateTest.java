package fr.nautic.test;
import org.junit.Test;
import static org.junit.Assert.*;
public class StationaryGpsGateTest {
 private static final long T=1000000;
 private static double north(double m){return Math.toDegrees(m/6371000.0);}
 private void fix(StationaryGpsGate g,long elapsed,double metres){assertTrue(g.fix(T+elapsed,48+north(metres),2,T+elapsed));}
 @Test public void twoOrMoreFreshActualPointsMustSpanTwentySeconds(){
  StationaryGpsGate g=new StationaryGpsGate();fix(g,0,0);fix(g,10000,15);
  assertFalse(g.stationary(T+10000));fix(g,20000,19.9);assertTrue(g.stationary(T+20000));
  assertFalse(g.stationary(T+41000)); // no current GPS
 }
 @Test public void movementRestartsDwellAndReturnDoesNotImmediatelyConfirm(){
  StationaryGpsGate g=new StationaryGpsGate();fix(g,0,0);fix(g,10000,0);fix(g,20000,0);
  assertTrue(g.stationary(T+20000));fix(g,21000,20.1);assertFalse(g.stationary(T+21000));
  fix(g,22000,0);assertFalse(g.stationary(T+22000));fix(g,32000,0);fix(g,42000,0);assertTrue(g.stationary(T+42000));
 }
 @Test public void staleFutureDuplicateAndGapCannotConfirmImmobility(){
  StationaryGpsGate g=new StationaryGpsGate();fix(g,0,0);
  assertFalse(g.fix(T,48,2,T+10000));assertFalse(g.fix(T+20000,48,2,T+45000));
  assertFalse(g.fix(T+20000,48,2,T+1000));fix(g,31000,0);assertFalse(g.stationary(T+31000));
  fix(g,41000,0);fix(g,51000,0);assertTrue(g.stationary(T+51000));
 }
 @Test public void changeOfMooringResetsComparableArea(){
  assertTrue(StationaryGpsGate.near(48,2,48+north(19.9),2));
  assertFalse(StationaryGpsGate.near(48,2,48+north(20.1),2));
  assertFalse(StationaryGpsGate.near(Double.NaN,2,48,2));
 }
}
