package fr.nautic.test;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

/** A short, quiet cue, independent of camera/sonar alarm playback. */
final class AisMovementSound {
 private static final Handler handler=new Handler(Looper.getMainLooper());
 private static MediaPlayer player;
 private static long lastPlayed=-60000;
 private static void release(MediaPlayer current){if(player==current)player=null;try{current.release();}catch(Exception ignored){}}
 static void play(Context context){final Context app=context.getApplicationContext();handler.post(()->{
  long now=SystemClock.elapsedRealtime();if(player!=null||now-lastPlayed<60000)return;
  MediaPlayer current=new MediaPlayer();player=current;
  try(AssetFileDescriptor fd=app.getResources().openRawResourceFd(R.raw.camera42_ding)){
   current.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
   current.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());current.setVolume(.25f,.25f);current.setLooping(false);
   current.setOnPreparedListener(p->{if(player==p){lastPlayed=SystemClock.elapsedRealtime();p.start();OperationLog.add(app,945,"AIS_MOVE_SOUND","DING");}});
   current.setOnCompletionListener(AisMovementSound::release);current.setOnErrorListener((p,what,extra)->{release(p);return true;});current.prepareAsync();
   handler.postDelayed(()->{if(player==current)release(current);},3000);
  }catch(Exception ignored){release(current);}
 });}
 static void stop(){handler.post(()->{if(player!=null)release(player);});}
}
