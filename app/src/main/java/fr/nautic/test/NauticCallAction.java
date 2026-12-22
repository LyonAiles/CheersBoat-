package fr.nautic.test;
import android.content.*;
/** Internal notification actions are tied to the exact live call. */
public final class NauticCallAction extends BroadcastReceiver {
 @Override public void onReceive(Context context,Intent intent){
  NauticInCallService service=NauticInCallService.instance();
  if(service!=null&&intent.getAction()!=null)service.command(intent.getIntExtra("callId",-1),intent.getAction());
 }
}
