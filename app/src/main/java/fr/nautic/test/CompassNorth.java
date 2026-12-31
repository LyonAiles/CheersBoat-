package fr.nautic.test;
/** Small pure helper: magnetic declination is east-positive. */
final class CompassNorth {
 private CompassNorth(){}
 static double trueHeading(double magnetic,double declination){
  return ((magnetic+declination)%360+360)%360;
 }
 // Android reports 0 = unreliable, 1 = low, 2 = medium, 3 = high.
 // Rotation-vector uncertainty is radians, or negative/NaN if unavailable.
 static String quality(boolean fieldDisturbed,int accuracy,double uncertainty){
  if(fieldDisturbed)return "disturbed";
  if(accuracy<=0)return "unreliable";
  if(Double.isFinite(uncertainty)&&uncertainty>=0){
   if(uncertainty>Math.toRadians(25))return "unreliable";
   if(uncertainty>Math.toRadians(12))return "low";
  }
  return accuracy==1?"low":"ok";
 }
 static boolean disturbed(double microtesla,double expected){
  if(Double.isNaN(microtesla)||Double.isInfinite(microtesla))return true;
  if(microtesla<15||microtesla>90)return true;
  if(Double.isNaN(expected)||Double.isInfinite(expected)||expected<=0)return false;
  return Math.abs(microtesla-expected)>Math.max(15,expected*.30);
 }
}
