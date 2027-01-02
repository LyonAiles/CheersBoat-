package fr.nautic.test;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import java.util.ArrayList;

/** One explicit, foreground-only journal dictation. No microphone audio is
 * stored by CheersBoat; only the final text is returned to the original page. */
final class LogbookSpeechController {
 static final int MICROPHONE_PERMISSION=107;
 interface Listener {void update(String token,String state,String text);}
 interface Microphone {void exclusive(boolean held);}
 private final Activity host;
 private final Listener listener;
 private final Microphone microphone;
 private final Handler handler=new Handler(Looper.getMainLooper());
 private SpeechRecognizer recognizer;
 private String token,language;
 private boolean standard,resumed,pendingPermission,stopping;
 private final Runnable timeout=()->finish("timeout","");
 LogbookSpeechController(Activity host,Listener listener,Microphone microphone){this.host=host;this.listener=listener;this.microphone=microphone;}
 private boolean permitted(){return host.checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED;}
 private boolean localAvailable(){try{return Build.VERSION.SDK_INT>=31&&SpeechRecognizer.isOnDeviceRecognitionAvailable(host);}catch(RuntimeException e){return false;}}
 private boolean standardAvailable(){try{return SpeechRecognizer.isRecognitionAvailable(host);}catch(RuntimeException e){return false;}}
 private String locale(String lang){switch(lang==null?"":lang){case "en":return "en-GB";case "nl":return "nl-NL";case "it":return "it-IT";case "es":return "es-ES";case "de":return "de-DE";default:return "fr-FR";}}
 private void emit(String state,String text){if(token!=null)listener.update(token,state,text);}
 void start(String request,String lang,boolean allowStandard){
  if(request==null||request.length()>100||request.isEmpty())return;
  if(token!=null||!resumed||host.isFinishing()||host.isDestroyed()){listener.update(request,"busy","");return;}
  if(!allowStandard&&!localAvailable()){listener.update(request,"local-unavailable","");return;}
  if(allowStandard&&!standardAvailable()){listener.update(request,"unavailable","");return;}
  token=request;language=locale(lang);standard=allowStandard;stopping=false;microphone.exclusive(true);
  if(!permitted()){pendingPermission=true;emit("permission","");try{host.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},MICROPHONE_PERMISSION);}catch(RuntimeException e){finish("denied","");}return;}
  begin();
 }
 void permissionResult(boolean granted){
  if(!pendingPermission||token==null)return;pendingPermission=false;
  if(!granted){finish("denied","");return;}
  if(resumed)begin();
 }
 void resume(){resumed=true;if(token!=null&&!pendingPermission&&recognizer==null&&permitted())begin();}
 void focus(boolean hasFocus){if(!hasFocus&&token!=null&&!pendingPermission)finish("cancelled","");}
 void pause(){resumed=false;if(token!=null&&!pendingPermission)finish("cancelled","");}
 void close(){resumed=false;if(token!=null)finish("cancelled","");}
 void stop(String request){
  if(token==null||!token.equals(request))return;
  if(recognizer==null){finish("cancelled","");return;}
  if(stopping)return;stopping=true;emit("processing","");handler.removeCallbacks(timeout);handler.postDelayed(timeout,7000);
  try{recognizer.stopListening();}catch(RuntimeException e){finish("error","");}
 }
 void cancel(String request){if(token!=null&&token.equals(request))finish("cancelled","");}
 private String words(Bundle b){ArrayList<String> a=b==null?null:b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);return a==null||a.isEmpty()||a.get(0)==null?"":a.get(0);}
 private void begin(){
  if(token==null||!resumed||pendingPermission||!permitted()||recognizer!=null)return;
  final String request=token;
  try{
   recognizer=standard?SpeechRecognizer.createSpeechRecognizer(host):SpeechRecognizer.createOnDeviceSpeechRecognizer(host);
   recognizer.setRecognitionListener(new RecognitionListener(){
    private boolean valid(){return request.equals(token)&&resumed;}
    @Override public void onReadyForSpeech(Bundle p){if(valid()&&!stopping)emit("listening","");}
    @Override public void onBeginningOfSpeech(){}
    @Override public void onRmsChanged(float rms){}
    @Override public void onBufferReceived(byte[] audio){}
    @Override public void onEndOfSpeech(){if(valid()){stopping=true;emit("processing","");handler.removeCallbacks(timeout);handler.postDelayed(timeout,7000);}}
    @Override public void onPartialResults(Bundle b){if(valid()&&!stopping)emit("partial",words(b));}
    @Override public void onResults(Bundle b){if(valid()){String text=words(b);finish(text.trim().isEmpty()?"no-match":"result",text);}}
    @Override public void onError(int error){
     if(!valid())return;
     String state;
     switch(error){
      case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE:state=standard?"unavailable":"local-unavailable";break;
      case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:state="denied";break;
      case SpeechRecognizer.ERROR_NO_MATCH:case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:state="no-match";break;
      case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:case SpeechRecognizer.ERROR_AUDIO:state="busy";break;
      case SpeechRecognizer.ERROR_NETWORK:case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:state=standard?"network":"local-unavailable";break;
      default:state=standard?"error":"local-unavailable";break;
     }finish(state,"");
    }
    @Override public void onEvent(int type,Bundle b){}
   });
   Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
    .putExtra(RecognizerIntent.EXTRA_LANGUAGE,language)
    .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true)
    .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,true)
    .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
   emit("starting","");recognizer.startListening(intent);handler.postDelayed(timeout,35000);
  }catch(RuntimeException e){finish(standard?"error":"local-unavailable","");}
 }
 private void finish(String state,String text){
  final String request=token;token=null;pendingPermission=false;stopping=false;handler.removeCallbacks(timeout);
  SpeechRecognizer old=recognizer;recognizer=null;
  if(old!=null){try{old.cancel();}catch(RuntimeException ignored){}try{old.destroy();}catch(RuntimeException ignored){}}
  if(request!=null){microphone.exclusive(false);listener.update(request,state,text);}
 }
}
