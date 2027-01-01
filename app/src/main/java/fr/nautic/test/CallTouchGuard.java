package fr.nautic.test;

import android.app.Activity;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.telecom.Call;
import android.telecom.CallAudioState;
import android.view.MotionEvent;

/** Local protection only: no screen shutdown, no change to calls, GPS or background watches. */
final class CallTouchGuard implements SensorEventListener {
 private final SensorManager sensors;
 interface Dispatch {void send(MotionEvent event);}
 private final Dispatch dispatcher;
 private final Runnable observer=this::refresh;
 private Sensor proximity;
 private boolean resumed,registered,near,discardGesture;
 private MotionEvent lastPassed;
 CallTouchGuard(Activity host,Dispatch dispatcher){
  this.dispatcher=dispatcher;sensors=host.getSystemService(SensorManager.class);
  if(sensors!=null)proximity=sensors.getDefaultSensor(Sensor.TYPE_PROXIMITY);
 }
 void resume(){if(resumed)return;resumed=true;NauticInCallService.subscribe(observer);}
 void pause(){if(resumed){resumed=false;NauticInCallService.unsubscribe(observer);}stopSensor();cancelGesture();discardGesture=false;}
 private boolean earCall(){
  if(!resumed||proximity==null)return false;
  try{
   NauticInCallService service=NauticInCallService.instance();if(service==null)return false;
   CallAudioState route=service.getCallAudioState();
   if(route==null||route.getRoute()!=CallAudioState.ROUTE_EARPIECE)return false;
   for(Call c:service.snapshot().values()){
    int state=c.getState();
    if(state==Call.STATE_ACTIVE||state==Call.STATE_DIALING||state==Call.STATE_CONNECTING)return true;
   }
  }catch(RuntimeException ignored){}
  return false;
 }
 private void refresh(){
  if(!earCall()){stopSensor();return;}
  if(!registered)try{registered=sensors.registerListener(this,proximity,SensorManager.SENSOR_DELAY_NORMAL);}catch(RuntimeException ignored){registered=false;}
 }
 private void stopSensor(){
  near=false;
  if(registered){registered=false;try{sensors.unregisterListener(this,proximity);}catch(RuntimeException ignored){}}
 }
 private void cancelGesture(){
  if(lastPassed==null)return;
  MotionEvent cancel=MotionEvent.obtain(lastPassed);cancel.setAction(MotionEvent.ACTION_CANCEL);
  lastPassed.recycle();lastPassed=null;discardGesture=true;
  try{dispatcher.send(cancel);}finally{cancel.recycle();}
 }
 @Override public void onSensorChanged(SensorEvent event){
  if(!registered||!earCall()||event.values.length==0)return;
  float distance=event.values[0],max=proximity.getMaximumRange();
  boolean covered=!Float.isNaN(distance)&&!Float.isInfinite(distance)&&distance>=0&&distance<max&&distance<5f;
  if(covered&&!near){near=true;cancelGesture();}else if(!covered)near=false;
 }
 @Override public void onAccuracyChanged(Sensor sensor,int accuracy){}
 boolean consume(MotionEvent event){
  int action=event.getActionMasked();
  if(action==MotionEvent.ACTION_DOWN){
   discardGesture=near;
   if(lastPassed!=null){lastPassed.recycle();lastPassed=null;}
  }
  if(near||discardGesture){
   if(action==MotionEvent.ACTION_UP||action==MotionEvent.ACTION_CANCEL)discardGesture=false;
   return true;
  }
  if(registered&&(action==MotionEvent.ACTION_DOWN||lastPassed!=null)){
   if(lastPassed!=null){lastPassed.recycle();lastPassed=null;}
   if(action!=MotionEvent.ACTION_UP&&action!=MotionEvent.ACTION_CANCEL)lastPassed=MotionEvent.obtain(event);
  }else if(lastPassed!=null){lastPassed.recycle();lastPassed=null;}
  return false;
 }
}
