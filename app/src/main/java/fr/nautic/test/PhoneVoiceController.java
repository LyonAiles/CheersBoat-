package fr.nautic.test;

import android.Manifest;
import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.telecom.Call;
import android.telecom.TelecomManager;
import java.util.ArrayList;
import java.util.Map;

/** Opt-in, foreground-only local command recognition. No audio or transcript is saved. */
final class PhoneVoiceController {
 interface Status {void update(boolean enabled,String status);}
 static final int MICROPHONE_PERMISSION=106;
 private final Activity host;
 private final Runnable callCrew;
 private final Status statusListener;
 private final Handler handler=new Handler(Looper.getMainLooper());
 private SpeechRecognizer recognizer;
 private boolean resumed,focused,listening,terminal,exclusive;
 private long lastCommand;
 private int generation,errors;
 private volatile String status="Commandes vocales désactivées";
 private final Runnable next=this::listen;
 private final Runnable watchdog=()->{if(listening){dispose();publish("Microphone indisponible · nouvel essai");schedule(4000);}};
 PhoneVoiceController(Activity host,Runnable callCrew,Status listener){
  this.host=host;this.callCrew=callCrew;this.statusListener=listener;
 }
 static boolean enabled(Context c){return c.getSharedPreferences("nautic_phone_voice",Context.MODE_PRIVATE).getBoolean("enabled",false);}
 private void setEnabled(boolean enabled){host.getSharedPreferences("nautic_phone_voice",Context.MODE_PRIVATE).edit().putBoolean("enabled",enabled).apply();}
 String status(){return status;}
 private boolean available(){try{return Build.VERSION.SDK_INT>=31&&SpeechRecognizer.isOnDeviceRecognitionAvailable(host);}catch(RuntimeException ignored){return false;}}
 private boolean permitted(){return host.checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED;}
 private boolean active(){
  if(exclusive||!resumed||!focused||host.isFinishing()||host.isDestroyed()||!enabled(host)||!permitted())return false;
  KeyguardManager lock=host.getSystemService(KeyguardManager.class);
  return lock==null||!lock.isDeviceLocked();
 }
 private void publish(String message){
  status=message;
  if(statusListener!=null)statusListener.update(enabled(host),message);
 }
 void enable(boolean requested){
  stop();
  if(!requested){setEnabled(false);publish("Commandes vocales désactivées");return;}
  if(!available()){
   setEnabled(false);publish("Reconnaissance vocale locale indisponible sur cet appareil");return;
  }
  setEnabled(true);terminal=false;errors=0;
  if(!permitted()){publish("Autorisation du microphone nécessaire");host.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},MICROPHONE_PERMISSION);return;}
  publish("Commandes vocales activées");schedule(650);
 }
 void permissionResult(boolean granted){
  if(!enabled(host))return;
  if(!granted){setEnabled(false);stop();publish("Autorisation du microphone refusée");return;}
  terminal=false;errors=0;publish("Commandes vocales activées");schedule(650);
 }
 void resume(){
  resumed=true;focused=host.hasWindowFocus();terminal=false;errors=0;
  if(enabled(host)&&!permitted()){setEnabled(false);publish("Autorisation du microphone nécessaire");}
  else if(enabled(host)){publish("Commandes vocales activées");schedule(800);}
  else publish("Commandes vocales désactivées");
 }
 void focus(boolean hasFocus){
  focused=hasFocus;
  if(!hasFocus){stop();if(enabled(host))publish("Écoute suspendue");}
  else if(active()&&!terminal&&!listening)schedule(500);
 }
 // Hand the microphone to a user-initiated journal dictation without
 // disabling or changing the saved telephone voice-command preference.
 void exclusive(boolean held){
  if(exclusive==held)return;exclusive=held;
  if(held){stop();if(enabled(host))publish("Écoute suspendue");}
  else if(active()&&!terminal){publish("Commandes vocales activées");schedule(650);}
 }
 void pause(){resumed=false;stop();if(enabled(host))publish("Écoute suspendue");}
 void close(){resumed=false;stop();}
 private void schedule(long delay){
  handler.removeCallbacks(next);
  if(active()&&!terminal)handler.postDelayed(next,delay);
 }
 private void stop(){handler.removeCallbacksAndMessages(null);dispose();}
 private void dispose(){
  listening=false;generation++;handler.removeCallbacks(watchdog);
  if(recognizer!=null){SpeechRecognizer old=recognizer;recognizer=null;try{old.cancel();}catch(RuntimeException ignored){}try{old.destroy();}catch(RuntimeException ignored){}}
 }
 private boolean onCall(){
  try{TelecomManager t=host.getSystemService(TelecomManager.class);return t!=null&&t.isInCall();}
  catch(RuntimeException ignored){return NauticInCallService.instance()!=null&&NauticInCallService.instance().dashboardCall()!=null;}
 }
 private void listen(){
  if(!active()||terminal||listening)return;
  try{
   if(!available()){
    terminal=true;publish("Reconnaissance vocale locale indisponible sur cet appareil");return;
   }
   if(recognizer==null){
    recognizer=SpeechRecognizer.createOnDeviceSpeechRecognizer(host);
    final int token=++generation;
    recognizer.setRecognitionListener(new RecognitionListener(){
     private boolean valid(){return token==generation&&listening&&active();}
     @Override public void onReadyForSpeech(Bundle p){if(valid())publish(onCall()?"Écoute demandée pendant l’appel":"À l’écoute des commandes");}
     @Override public void onBeginningOfSpeech(){}
     @Override public void onRmsChanged(float rms){}
     @Override public void onBufferReceived(byte[] bytes){}
     @Override public void onEndOfSpeech(){}
     @Override public void onPartialResults(Bundle b){}
     @Override public void onEvent(int type,Bundle b){}
     @Override public void onResults(Bundle b){
      if(!valid())return;listening=false;handler.removeCallbacks(watchdog);errors=0;
      ArrayList<String> words=b==null?null:b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
      float[] confidence=b==null?null:b.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES);
      if(words!=null&&!words.isEmpty()&&(confidence==null||confidence.length==0||confidence[0]<0||confidence[0]>=.55f))handle(PhoneVoicePhrase.parse(words.get(0)));
      schedule(1200);
     }
     @Override public void onError(int error){
      if(!valid())return;listening=false;handler.removeCallbacks(watchdog);
      if(error==SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS||error==SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED||error==SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE){
       terminal=true;dispose();publish(error==SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS?"Autorisation du microphone nécessaire":"Reconnaissance française locale indisponible");return;
      }
      if(error==SpeechRecognizer.ERROR_NO_MATCH||error==SpeechRecognizer.ERROR_SPEECH_TIMEOUT){
       if(onCall())publish("Microphone en appel non garanti · raccrochage manuel disponible");
       schedule(onCall()?3500:1500);return;
      }
      dispose();errors=Math.min(5,errors+1);
      publish(onCall()?"Microphone en appel indisponible · raccrochage manuel disponible":"Microphone indisponible · nouvel essai");
      schedule(Math.min(15000,2000L*errors));
     }
    });
   }
   Intent command=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
    .putExtra(RecognizerIntent.EXTRA_LANGUAGE,"fr-FR").putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true)
    .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,false);
   listening=true;recognizer.startListening(command);handler.postDelayed(watchdog,25000);
  }catch(RuntimeException e){dispose();errors=Math.min(5,errors+1);publish("Reconnaissance vocale indisponible · nouvel essai");schedule(Math.min(15000,2500L*errors));}
 }
 private void handle(PhoneVoicePhrase.Command command){
  if(command==PhoneVoicePhrase.Command.NONE||!active())return;
  long now=SystemClock.elapsedRealtime();
  if(lastCommand!=0&&now-lastCommand<3000)return;
  if(command==PhoneVoicePhrase.Command.CALL_CREW){
   if(callCrew==null||onCall())return;
   lastCommand=now;publish("Commande reconnue : appel au mousse");callCrew.run();
  }else if(command==PhoneVoicePhrase.Command.HANG_UP){
   NauticInCallService service=NauticInCallService.instance();
   Map.Entry<Integer,Call> selected=service==null?null:service.dashboardCall();
   if(selected==null||NauticInCallService.ringing(selected.getValue()))return;
   lastCommand=now;publish("Commande reconnue : raccrochage");service.dashboardCommand(selected.getKey(),"hangup");
  }
 }
}
