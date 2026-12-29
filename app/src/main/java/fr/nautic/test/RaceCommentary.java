package fr.nautic.test;

import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;

/** A short, opt-in race bulletin. No background speech or queued repeats. */
final class RaceCommentary {
 interface Visible { boolean get(); }
 private final Context context;
 private final SharedPreferences heard;
 private final Handler handler=new Handler(Looper.getMainLooper());
 private TextToSpeech voice;
 private int generation;
 private boolean busy;
 RaceCommentary(Context context){this.context=context.getApplicationContext();heard=this.context.getSharedPreferences("cheersboat_race_news",Context.MODE_PRIVATE);}
 void stop(){generation++;busy=false;handler.removeCallbacksAndMessages(null);if(voice!=null){TextToSpeech old=voice;voice=null;try{old.stop();old.shutdown();}catch(Exception ignored){}}}
 void say(String race,String id,String message,String lang,Visible visible){
  if(busy||!visible.get()||race==null||!race.matches("[a-z0-9-]{1,100}")||id==null||!id.matches("[0-9a-f]{32}")||message==null||message.trim().isEmpty()||message.length()>450||heard.getString(race,"").equals(id))return;
  busy=true;final int token=++generation;
  handler.postDelayed(()->{if(token==generation)stop();},45000);
  try{voice=new TextToSpeech(context,status->handler.post(()->{
   if(token!=generation||voice==null)return;
   if(status!=TextToSpeech.SUCCESS||!visible.get()){stop();return;}
   Locale locale="es".equals(lang)?new Locale("es"):"de".equals(lang)?Locale.GERMAN:"it".equals(lang)?Locale.ITALIAN:"en".equals(lang)?Locale.ENGLISH:"nl".equals(lang)?new Locale("nl"):Locale.FRENCH;
   try{
    if(voice.setLanguage(locale)<TextToSpeech.LANG_AVAILABLE){stop();return;}
    voice.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
    voice.setOnUtteranceProgressListener(new UtteranceProgressListener(){
     @Override public void onStart(String utterance){if(id.equals(utterance))heard.edit().putString(race,id).apply();}
     @Override public void onDone(String utterance){handler.post(()->{if(token==generation)stop();});}
     @Override public void onError(String utterance){handler.post(()->{if(token==generation)stop();});}
    });
    if(voice.speak(message,TextToSpeech.QUEUE_FLUSH,null,id)==TextToSpeech.ERROR)stop();
   }catch(Exception e){stop();}
  }));}catch(Exception e){stop();}
 }
}
