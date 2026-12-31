package fr.nautic.test;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;

/** Reject publication, never the physical acquisition, when a condition is unverified. */
final class DailyWaterValidation {
 static final double MAX_DISPLACEMENT_METRES=20.0;
 private final LinkedHashSet<String> reasons=new LinkedHashSet<>();
 private long gpsStart=-1,lastGpsTime=-1;
 private int gpsPoints;
 private double anchorLat,anchorLon;
 void clear(){reasons.clear();gpsStart=lastGpsTime=-1;gpsPoints=0;}
 void reject(String reason){if(reason!=null&&!reason.isEmpty())reasons.add(reason);}
 void configuration(boolean biefSelected,double offset){
  if(!biefSelected)reject("Bief de Châtillon non sélectionné");
  if(!Double.isFinite(offset)||Math.abs(offset)>500)reject("Correction de hauteur manquante ou invalide");
 }
 // The first actual point of the single window is the reference. Never use
 // speed, reported accuracy, an absolute location or a pre-window dwell.
 void beginGps(long started){gpsStart=started;lastGpsTime=-1;gpsPoints=0;}
 boolean gpsPoint(long time,double lat,double lon){
  if(gpsStart<0||time<gpsStart||time>gpsStart+DailyWaterSchedule.WINDOW||
      time<=lastGpsTime||!Double.isFinite(lat)||!Double.isFinite(lon)||
      Math.abs(lat)>90||Math.abs(lon)>180)return false;
  lastGpsTime=time;
  if(gpsPoints++==0){anchorLat=lat;anchorLon=lon;}
  else if(distanceMetres(anchorLat,anchorLon,lat,lon)>MAX_DISPLACEMENT_METRES)
   reject("Déplacement GPS supérieur à 20 m");
  return true;
 }
 void finishGps(){if(gpsPoints<2)reject("Positions GPS insuffisantes pour vérifier l’immobilité");}
 static double distanceMetres(double lat,double lon,double lat2,double lon2){
  double dlat=Math.toRadians(lat2-lat),dlon=Math.toRadians(lon2-lon);
  double a=Math.pow(Math.sin(dlat/2),2)+Math.cos(Math.toRadians(lat))*Math.cos(Math.toRadians(lat2))*Math.pow(Math.sin(dlon/2),2);
  return 6371000.0*2*Math.asin(Math.sqrt(Math.min(1.0,Math.max(0.0,a))));
 }
 boolean valid(){return reasons.isEmpty();}
 List<String> reasons(){return new ArrayList<>(reasons);}
}
