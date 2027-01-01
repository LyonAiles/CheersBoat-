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
  return stableWindow(perSecond,15);
 }
 static double stableWindow(List<Double> perSecond,int minimumSeconds){
  if(minimumSeconds<2||perSecond.size()<minimumSeconds)return Double.NaN;
  ArrayList<Double> sorted=new ArrayList<>(perSecond);Collections.sort(sorted);int n=sorted.size();
  if(sorted.get((int)Math.floor((n-1)*.9))-sorted.get((int)Math.floor((n-1)*.1))>.10)return Double.NaN;
  return median(sorted);
 }
 // Inter-window consistency uses physical readings in integer millimetres.
 // A 2 cm default (configurable protection threshold, bounded 1–5 cm).
 static boolean coherent(double previous,double current,double thresholdCm){
  if(!Double.isFinite(previous)||previous<=0||!Double.isFinite(current)||current<=0)return false;
  double tolerance=Double.isFinite(thresholdCm)?Math.max(1,Math.min(5,thresholdCm)):2;
  return Math.abs(Math.round(previous*1000)-Math.round(current*1000))<=Math.round(tolerance*10);
 }
 static double corrected(List<Double> windows,double cm){
  if(windows.size()!=3||!Double.isFinite(cm))return Double.NaN;
  for(double value:windows)if(!Double.isFinite(value)||value<=0)return Double.NaN;
  if(Collections.max(windows)-Collections.min(windows)>.08)return Double.NaN;
  return correctedSingle(median(windows),cm);
 }
 static double correctedSingle(double measured,double cm){
  if(!Double.isFinite(measured)||measured<=0||!Double.isFinite(cm))return Double.NaN;
  double value=measured+cm/100.0;
  return value>0&&value<=5?Math.round(value*1000)/1000.0:Double.NaN;
 }
}
