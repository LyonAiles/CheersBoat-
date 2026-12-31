package fr.nautic.test;

/** Station keeping is determined exclusively from recent actual GPS positions. */
final class StationaryGpsGate {
 static final long DWELL_MS=20000, MAX_GAP_MS=30000, FRESH_MS=20000;
 private long since=-1,last=-1;
 private double anchorLat,anchorLon,lat,lon;
 void clear(){since=last=-1;}
 boolean fix(long observed,double latitude,double longitude,long now){
  if(observed<=0||observed<=last||observed>now+1000||now-observed>FRESH_MS||
     !Double.isFinite(latitude)||!Double.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)return false;
  if(last<0||observed-last>MAX_GAP_MS||!near(anchorLat,anchorLon,latitude,longitude)){
   since=observed;anchorLat=latitude;anchorLon=longitude;
  }
  last=observed;lat=latitude;lon=longitude;return true;
 }
 boolean stationary(long now){return last>=0&&now>=last-1000&&now-last<=FRESH_MS&&last-since>=DWELL_MS;}
 boolean fresh(long now){return last>=0&&now>=last-1000&&now-last<=FRESH_MS;}
 double latitude(){return lat;}
 double longitude(){return lon;}
 static boolean near(double lat,double lon,double lat2,double lon2){
  return Double.isFinite(lat)&&Double.isFinite(lon)&&Double.isFinite(lat2)&&Double.isFinite(lon2)&&
   DailyWaterValidation.distanceMetres(lat,lon,lat2,lon2)<=DailyWaterValidation.MAX_DISPLACEMENT_METRES;
 }
}
