package fr.nautic.test;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Robust processing of physical sonar observations; never used for navigation/sonar safety alarms. */
final class WaterSampleMath {
 static double median(List<Double> values){
  if(values.isEmpty())return Double.NaN;
  ArrayList<Double> sorted=new ArrayList<>(values);Collections.sort(sorted);
  int n=sorted.size();return n%2==0?(sorted.get(n/2-1)+sorted.get(n/2))/2:sorted.get(n/2);
 }
 static double stableWindow(List<Double> perSecond){
  if(perSecond.size()<15)return Double.NaN;
  ArrayList<Double> sorted=new ArrayList<>(perSecond);Collections.sort(sorted);int n=sorted.size();
  if(sorted.get((int)Math.floor((n-1)*.9))-sorted.get((int)Math.floor((n-1)*.1))>.10)return Double.NaN;
  return median(sorted);
 }
 static double corrected(List<Double> windows,double cm){
  if(windows.size()!=3||!Double.isFinite(cm))return Double.NaN;
  for(double value:windows)if(!Double.isFinite(value)||value<=0)return Double.NaN;
  if(Collections.max(windows)-Collections.min(windows)>.08)return Double.NaN;
  double value=median(windows)+cm/100.0;
  return value>0&&value<=5?Math.round(value*1000)/1000.0:Double.NaN;
 }
}
