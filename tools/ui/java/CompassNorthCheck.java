package fr.nautic.test;
public final class CompassNorthCheck {
 public static void main(String[] args){
  if(CompassNorth.trueHeading(358,4)!=2||CompassNorth.trueHeading(2,-4)!=358||CompassNorth.trueHeading(90,0)!=90)throw new AssertionError("declination wrap");
  if(CompassNorth.disturbed(50,49)||!CompassNorth.disturbed(90,49)||!CompassNorth.disturbed(9,49)||!CompassNorth.disturbed(120,49)||CompassNorth.disturbed(50,Double.NaN))throw new AssertionError("field strength");
  System.out.println("PASS magnetic declination and magnetic disturbance thresholds");
 }
}
