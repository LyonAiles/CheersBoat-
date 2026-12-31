package fr.nautic.test;

import java.util.ArrayList;
import java.util.ArrayDeque;

/** Adaptive monitoring uses only genuine, stable, uncorrected depth readings. */
final class DepthProtectionPolicy {
 static final double FORCE_BELOW=2.5, RAPID_BELOW=2.0, DEFAULT_DROP_CM=2.0;
 enum Trend {NONE,NOTICE,ALARM}
 static boolean real(double depth){return Double.isFinite(depth)&&depth>0&&depth<=73.2;}
 static boolean enabled(boolean option,double depth){return option||real(depth)&&depth<FORCE_BELOW;}
 static boolean rapid(double depth){return real(depth)&&depth<RAPID_BELOW;}
 static int band(double depth){return rapid(depth)?2:real(depth)&&depth<FORCE_BELOW?1:0;}
 static double dropCm(double value){return Double.isFinite(value)&&value>=.1&&value<=100?value:DEFAULT_DROP_CM;}
 static Trend trend(double previous,double current,boolean wasFalling,double thresholdCm){
  if(!real(previous)||!real(current))return Trend.NONE;
  // Compare integer millimetres, avoiding floating-point errors at exactly 2 cm.
  long decreaseMm=Math.round(previous*1000)-Math.round(current*1000);
  if(decreaseMm<Math.round(dropCm(thresholdCm)*10))return Trend.NONE;
  return wasFalling?Trend.ALARM:Trend.NOTICE;
 }
 /** Small sounder-only window: consecutive seconds, no simulated or stale frames. */
 static final class ManualWindow {
  private long currentSecond=-1,lastResultSecond=-1;
  private final ArrayList<Double> bucket=new ArrayList<>();
  private final ArrayDeque<Double> medians=new ArrayDeque<>();
  void clear(){currentSecond=lastResultSecond=-1;bucket.clear();medians.clear();}
  double add(long time,double depth){
   if(time<=0)return Double.NaN;
   long second=time/1000;double result=Double.NaN;
   if(currentSecond>=0&&second<currentSecond)return result;
   if(currentSecond!=second){
    if(currentSecond>=0&&second==currentSecond+1&&!bucket.isEmpty()){
     medians.addLast(WaterSampleMath.median(bucket));
     while(medians.size()>8)medians.removeFirst();
     if(medians.size()==8&&(lastResultSecond<0||second-lastResultSecond>=8)){
      result=WaterSampleMath.stableWindow(new ArrayList<>(medians),8);
      if(real(result))lastResultSecond=second;
     }
    }else medians.clear();
    currentSecond=second;bucket.clear();
   }
   if(real(depth)&&bucket.size()<100)bucket.add(depth);
   return result;
  }
 }
}
