package fr.nautic.test;

import android.content.Intent;
import android.os.Bundle;

/** Private call screen. A notification Answer action opens it before answering. */
public final class NauticCallScreenActivity extends NauticDialActivity {
 @Override public void onCreate(Bundle state){super.onCreate(state);if(state==null)answer(getIntent());}
 @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);answer(intent);}
 private void answer(Intent intent){
  if(intent==null||!"fr.nautic.ANSWER_CALL".equals(intent.getAction()))return;
  NauticInCallService service=NauticInCallService.instance();
  if(service!=null)service.command(intent.getIntExtra("callId",-1),"answer");
 }
}
