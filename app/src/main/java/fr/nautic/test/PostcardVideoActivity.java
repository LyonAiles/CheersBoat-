package fr.nautic.test;
import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.view.Gravity;
import android.widget.*;
import java.io.File;
public final class PostcardVideoActivity extends Activity {
 @Override protected void onCreate(Bundle b){
  super.onCreate(b);File f=PostcardVideoStore.get(this).file(getIntent().getStringExtra("id"));if(f==null||!f.isFile()){finish();return;}
  LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);layout.setBackgroundColor(Color.BLACK);
  Button close=new Button(this);close.setText("✕");close.setOnClickListener(v->finish());layout.addView(close,new LinearLayout.LayoutParams(-1,-2));
  VideoView video=new VideoView(this);FrameLayout holder=new FrameLayout(this);FrameLayout.LayoutParams params=new FrameLayout.LayoutParams(-1,-1,Gravity.CENTER);holder.addView(video,params);layout.addView(holder,new LinearLayout.LayoutParams(-1,0,1));setContentView(layout);
  MediaController controller=new MediaController(this);controller.setAnchorView(video);video.setMediaController(controller);video.setVideoPath(f.getAbsolutePath());video.setOnPreparedListener(p->video.start());
  video.setOnErrorListener((p,what,extra)->{Toast.makeText(this,NauticLanguage.text(this,"MP4 illisible"),Toast.LENGTH_LONG).show();return true;});
 }
}
