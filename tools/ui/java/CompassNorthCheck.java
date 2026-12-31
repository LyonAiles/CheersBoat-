package fr.nautic.test;
public final class CompassNorthCheck {
 public static void main(String[] args){
  if(CompassNorth.trueHeading(358,4)!=2||CompassNorth.trueHeading(2,-4)!=358||CompassNorth.trueHeading(90,0)!=90)throw new AssertionError("declination wrap");
  if(CompassNorth.disturbed(50,49)||!CompassNorth.disturbed(90,49)||!CompassNorth.disturbed(9,49)||!CompassNorth.disturbed(120,49)||CompassNorth.disturbed(50,Double.NaN))throw new AssertionError("field strength");
  if(!"ok".equals(CompassNorth.quality(false,3,Double.NaN))||!"low".equals(CompassNorth.quality(false,1,-1))||!"low".equals(CompassNorth.quality(false,3,Math.toRadians(15)))||!"unreliable".equals(CompassNorth.quality(false,3,Math.toRadians(30)))||!"unreliable".equals(CompassNorth.quality(false,0,Double.NaN))||!"disturbed".equals(CompassNorth.quality(true,3,0)))throw new AssertionError("sensor quality is independent of heading");
  System.out.println("PASS magnetic declination, disturbance thresholds and independent sensor quality");
 }
}
