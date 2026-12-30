package fr.nautic.test;
/** Small pure helper: magnetic declination is east-positive. */
final class CompassNorth {
 private CompassNorth(){}
 static double trueHeading(double magnetic,double declination){
  return ((magnetic+declination)%360+360)%360;
 }
 static boolean disturbed(double microtesla,double expected){
  if(Double.isNaN(microtesla)||Double.isInfinite(microtesla))return true;
  if(microtesla<15||microtesla>90)return true;
  if(Double.isNaN(expected)||Double.isInfinite(expected)||expected<=0)return false;
  return Math.abs(microtesla-expected)>Math.max(15,expected*.30);
 }
}
