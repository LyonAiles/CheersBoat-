package fr.nautic.test;

import android.app.Activity;
import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.SystemClock;
import android.view.Surface;
import org.json.JSONObject;

/** Magnetic device heading, independent of GPS and map camera. Foreground only. */
final class DeviceCompass implements SensorEventListener {
 interface Sink { void send(String sample); }
 private final Activity activity;
 private final Sink sink;
 private final SensorManager manager;
 private Sensor rotation, accelerometer, magnetometer;
 private final float[] matrix=new float[9],gravity=new float[3],magnetic=new float[3];
 private boolean running,haveGravity,haveMagnetic,vertical;
 private int magneticAccuracy=SensorManager.SENSOR_STATUS_UNRELIABLE;
 private long lastSent;
 DeviceCompass(Activity activity,Sink sink){
  this.activity=activity;this.sink=sink;
  manager=(SensorManager)activity.getSystemService(Context.SENSOR_SERVICE);
 }
 void start(){
  if(running)return;
  running=true;haveGravity=haveMagnetic=vertical=false;lastSent=0;
  if(manager==null){send("unavailable",null,false);return;}
  rotation=manager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
  if(rotation==null)rotation=manager.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
  if(rotation!=null&&manager.registerListener(this,rotation,SensorManager.SENSOR_DELAY_UI))return;
  rotation=null;accelerometer=manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
  magnetometer=manager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
  magneticAccuracy=SensorManager.SENSOR_STATUS_UNRELIABLE;
  if(accelerometer!=null&&magnetometer!=null&&manager.registerListener(this,accelerometer,SensorManager.SENSOR_DELAY_UI)&&manager.registerListener(this,magnetometer,SensorManager.SENSOR_DELAY_UI))return;
  manager.unregisterListener(this);send("unavailable",null,false);
 }
 void stop(){
  running=false;if(manager!=null)manager.unregisterListener(this);
  send("unavailable",null,false);
 }
 @Override public void onAccuracyChanged(Sensor sensor,int accuracy){
  if(sensor.getType()==Sensor.TYPE_MAGNETIC_FIELD)magneticAccuracy=accuracy;
 }
 @Override public void onSensorChanged(SensorEvent event){
  if(!running)return;
  int type=event.sensor.getType(),accuracy=event.accuracy;
  if(rotation!=null){
   if(event.sensor!=rotation)return;
   SensorManager.getRotationMatrixFromVector(matrix,event.values);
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
  if(accuracy==SensorManager.SENSOR_STATUS_UNRELIABLE){send("unreliable",null,false);return;}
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
  send(accuracy==SensorManager.SENSOR_STATUS_ACCURACY_LOW?"low":"ok",degrees,vertical);
 }
 private void send(String status,Double heading,boolean vertical){
  try{sink.send(new JSONObject().put("status",status).put("heading",heading==null?JSONObject.NULL:heading).put("vertical",vertical).toString());}catch(Exception ignored){}
 }
}
