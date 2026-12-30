package fr.nautic.test;

import android.app.Activity;
import android.content.Context;
import android.hardware.Sensor;
import android.hardware.GeomagneticField;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.SystemClock;
import android.os.Handler;
import android.os.Looper;
import android.view.Surface;
import org.json.JSONObject;

/** Magnetic device heading, independent of GPS and map camera. Foreground only. */
final class DeviceCompass implements SensorEventListener {
 interface Sink { void send(String sample); }
 private final Activity activity;
 private final Sink sink;
 private final SensorManager manager;
 private Sensor rotation, accelerometer, magnetometer;
 private final Handler handler=new Handler(Looper.getMainLooper());
 private final int[] candidates={Sensor.TYPE_ROTATION_VECTOR,Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR};
 private int selected=-1;
 private long lastGood,lastEvent,selectedAt;
 private final Runnable watchdog=new Runnable(){@Override public void run(){
  if(!running)return;
  long now=SystemClock.elapsedRealtime();
  if(selected<0)send("unavailable",null,false);
  else if(disturbed(now))send("disturbed",null,false);
  else if(now-selectedAt>=5000&&(lastGood==0||now-lastGood>5000)){
   // A registered vector sensor is not proof that it actually delivers a
   // reliable absolute heading. Try the alternate sensor, then raw sensors.
   int previous=selected;
   if(hasCandidate(previous+1)){
    if(!select(previous+1))select(previous);
   }else send(lastEvent==0||now-lastEvent>5000?"silent":disturbed(now)?"disturbed":"unreliable",null,false);
  }
  handler.postDelayed(this,5000);
 }};
 private final float[] matrix=new float[9],gravity=new float[3],magnetic=new float[3];
 private boolean running,haveGravity,haveMagnetic,vertical;
 private int magneticAccuracy=SensorManager.SENSOR_STATUS_UNRELIABLE;
 private long lastSent;
 private GeomagneticField earthField;
 private double fieldLat,fieldLon,fieldStrengthMicrotesla=Double.NaN;
 private long fieldUpdated,fieldMeasured;
 // Uses the existing GPS fix only. Nothing is dispatched over the network.
 void updateLocation(double lat,double lon,double altitude,double accuracy,long time){
  long now=System.currentTimeMillis();
  if(!Double.isFinite(lat)||!Double.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||!Double.isFinite(accuracy)||accuracy<0||accuracy>100||time<now-60000||time>now+5000)return;
  if(earthField!=null&&now-fieldUpdated<86400000&&Math.abs(lat-fieldLat)<.05&&Math.abs(lon-fieldLon)<.05)return;
  try{
   earthField=new GeomagneticField((float)lat,(float)lon,(float)(Double.isFinite(altitude)&&Math.abs(altitude)<10000?altitude:0),now);
   fieldLat=lat;fieldLon=lon;fieldUpdated=now;
  }catch(RuntimeException ignored){}
 }
 private boolean disturbed(long now){
  if(!Double.isFinite(fieldStrengthMicrotesla)||now-fieldMeasured>3000)return false;
  return CompassNorth.disturbed(fieldStrengthMicrotesla,earthField==null?Double.NaN:earthField.getFieldStrength()/1000.0);
 }

 DeviceCompass(Activity activity,Sink sink){
  this.activity=activity;this.sink=sink;
  manager=(SensorManager)activity.getSystemService(Context.SENSOR_SERVICE);
 }
 private boolean hasCandidate(int from){
  if(manager==null)return false;
  for(int i=from;i<candidates.length;i++)if(manager.getDefaultSensor(candidates[i])!=null)return true;
  return from<=candidates.length&&manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)!=null&&manager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD)!=null;
 }
 private boolean select(int from){
  if(manager==null)return false;
  manager.unregisterListener(this);rotation=null;selected=-1;
  haveGravity=haveMagnetic=vertical=false;lastGood=lastEvent=lastSent=fieldMeasured=0;fieldStrengthMicrotesla=Double.NaN;selectedAt=SystemClock.elapsedRealtime();
  for(int i=from;i<candidates.length;i++){
   Sensor candidate=manager.getDefaultSensor(candidates[i]);
   if(candidate!=null&&manager.registerListener(this,candidate,SensorManager.SENSOR_DELAY_UI)){rotation=candidate;selected=i;break;}
  }
  if(selected<0&&from<=candidates.length){
   accelerometer=manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
   magnetometer=manager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
   magneticAccuracy=SensorManager.SENSOR_STATUS_UNRELIABLE;
   if(accelerometer!=null&&magnetometer!=null&&manager.registerListener(this,accelerometer,SensorManager.SENSOR_DELAY_UI)&&manager.registerListener(this,magnetometer,SensorManager.SENSOR_DELAY_UI))selected=candidates.length;
  }
  if(rotation!=null){
   // A good fused heading can still be biased on a steel hull. Sample the
   // magnetic field independently while using the selected rotation sensor.
   magnetometer=manager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
   if(magnetometer!=null)manager.registerListener(this,magnetometer,SensorManager.SENSOR_DELAY_NORMAL);
  }
  if(selected<0)manager.unregisterListener(this);
  send(selected<0?"unavailable":"waiting",null,false);
  return selected>=0;
 }
 void start(){
  if(running)return;
  running=true;selected=-1;
  if(manager==null)send("unavailable",null,false);else select(0);
  // Repeat missing-sensor status once the WebView has finished loading.
  handler.removeCallbacks(watchdog);handler.postDelayed(watchdog,5000);
 }
 void stop(){
  running=false;handler.removeCallbacks(watchdog);if(manager!=null)manager.unregisterListener(this);
  send("waiting",null,false);
 }
 @Override public void onAccuracyChanged(Sensor sensor,int accuracy){
  if(sensor.getType()==Sensor.TYPE_MAGNETIC_FIELD)magneticAccuracy=accuracy;
 }
 @Override public void onSensorChanged(SensorEvent event){
  if(!running)return;
  int type=event.sensor.getType(),accuracy=event.accuracy;
  long measured=SystemClock.elapsedRealtime();
  if(type==Sensor.TYPE_MAGNETIC_FIELD&&event.values.length>=3){
   fieldStrengthMicrotesla=Math.sqrt((double)event.values[0]*event.values[0]+(double)event.values[1]*event.values[1]+(double)event.values[2]*event.values[2]);
   fieldMeasured=measured;
   if(rotation!=null)return;
  }
  lastEvent=measured;
  if(rotation!=null){
   if(event.sensor!=rotation||event.values.length<3)return;
   try{SensorManager.getRotationMatrixFromVector(matrix,event.values);}catch(RuntimeException invalid){return;}
  }else{
   if(event.values.length<3)return;
   if(type==Sensor.TYPE_ACCELEROMETER){System.arraycopy(event.values,0,gravity,0,3);haveGravity=true;}
   else if(type==Sensor.TYPE_MAGNETIC_FIELD){System.arraycopy(event.values,0,magnetic,0,3);haveMagnetic=true;magneticAccuracy=event.accuracy;}
   if(!haveGravity||!haveMagnetic||!SensorManager.getRotationMatrix(matrix,null,gravity,magnetic))return;
   accuracy=magneticAccuracy;
  }
  long now=SystemClock.elapsedRealtime();
  if(now-lastSent<200)return;
  lastSent=now;
  if(disturbed(now)){send("disturbed",null,false);return;}
  if(accuracy<=SensorManager.SENSOR_STATUS_UNRELIABLE){send("unreliable",null,false);return;}
  if(rotation!=null&&type==Sensor.TYPE_ROTATION_VECTOR&&event.values.length>=5){
   float uncertainty=event.values[4];
   if(!Float.isNaN(uncertainty)&&!Float.isInfinite(uncertainty)&&uncertainty>=0){
    if(uncertainty>Math.toRadians(25)){send("unreliable",null,false);return;}
    if(uncertainty>Math.toRadians(12))accuracy=SensorManager.SENSOR_STATUS_ACCURACY_LOW;
   }
  }
  // Screen top in world east/north axes. If held upright, use the rear
  // camera axis instead: the direction in which the user points the phone.
  int display=activity.getWindowManager().getDefaultDisplay().getRotation();
  int axis=(display==Surface.ROTATION_90||display==Surface.ROTATION_270)?0:1;
  int sign=(display==Surface.ROTATION_90||display==Surface.ROTATION_180)?-1:1;
  double east=sign*matrix[axis],north=sign*matrix[3+axis];
  double horizontal=Math.hypot(east,north);
  vertical=vertical?horizontal<.55:horizontal<.35;
  if(vertical){east=-matrix[2];north=-matrix[5];}
  if(Math.hypot(east,north)<.15){send("unreliable",null,false);return;}
  double degrees=(Math.toDegrees(Math.atan2(east,north))+360)%360;
  if(!Double.isFinite(degrees)){send("unreliable",null,false);return;}
  if(earthField!=null)degrees=CompassNorth.trueHeading(degrees,earthField.getDeclination());
  lastGood=now;
  send(accuracy==SensorManager.SENSOR_STATUS_ACCURACY_LOW?"low":"ok",degrees,vertical);
 }
 private void send(String status,Double heading,boolean vertical){
  try{sink.send(new JSONObject().put("status",status).put("heading",heading==null?JSONObject.NULL:heading).put("vertical",vertical).put("trueNorth",earthField!=null).toString());}catch(Exception ignored){}
 }
}
