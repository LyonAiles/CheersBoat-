package fr.nautic.test;

import android.app.*;
import android.content.*;
import android.os.*;
import android.telecom.*;
import java.util.*;

/** Optional Android default dialler. Telecom, not CheersBoat, owns the actual call. */
public final class NauticInCallService extends InCallService {
 private static final String CHANNEL="nautic_phone_calls";
 private static final String ONGOING_CHANNEL="nautic_phone_ongoing_visible";
 private static boolean dashboardForeground;
 static void dashboardForeground(boolean visible){if(dashboardForeground==visible)return;dashboardForeground=visible;if(current!=null)current.refresh();}
 private static final int NOTICE_BASE=18200;
 private static NauticInCallService current;
 private static final Set<Runnable> listeners=new LinkedHashSet<>();
 private static int sequence=0;
 private final LinkedHashMap<Integer,Call> calls=new LinkedHashMap<>();
 private final Map<Call,Call.Callback> callbacks=new HashMap<>();
 private final Map<Integer,String> noticeStates=new HashMap<>();
 private final Map<Call,String> cachedNames=new WeakHashMap<>();
 static void subscribe(Runnable listener){listeners.add(listener);listener.run();}
 static void unsubscribe(Runnable listener){listeners.remove(listener);}
 static NauticInCallService instance(){return current;}
 Map<Integer,Call> snapshot(){return new LinkedHashMap<>(calls);}
 // Prioritize an incoming call, then an active conversation, then any other live call.
 private static int dashboardPriority(Call c){
  if(ringing(c))return 3;
  if(c.getState()==Call.STATE_ACTIVE)return 2;
  if(c.getState()==Call.STATE_HOLDING)return 0;
  return 1;
 }
 Map.Entry<Integer,Call> dashboardCall(){
  Map.Entry<Integer,Call> result=null;
  for(Map.Entry<Integer,Call> e:calls.entrySet()){
   if(!live(e.getValue()))continue;
   if(result==null||dashboardPriority(e.getValue())>dashboardPriority(result.getValue()))result=e;
  }
  return result;
 }
 void dashboardCommand(int id,String action){
  Map.Entry<Integer,Call> selected=dashboardCall();
  if(selected==null||selected.getKey()!=id)return;
  Call c=selected.getValue();
  if("answer".equals(action)||"reject".equals(action)||"hangup".equals(action))command(id,action);
  else if("speaker".equals(action)&&!ringing(c))speaker();
 }

 private String tr(String fr,String en,String nl){return NauticLanguage.text(this,fr,en,nl);}
 static String number(Call call){
  if(call==null||call.getDetails()==null||call.getDetails().getHandle()==null)return "";
  return call.getDetails().getHandle().getSchemeSpecificPart();
 }
 // Respect Telecom caller-ID presentation. Use names already supplied by
 // Android; never request contacts access or send the number to a service.
 static String contactName(Call call){
  if(call==null||call.getDetails()==null)return "";
  Call.Details details=call.getDetails();
  if(details.getHandlePresentation()!=TelecomManager.PRESENTATION_ALLOWED)return "";
  if(Build.VERSION.SDK_INT>=30)try{CharSequence name=details.getContactDisplayName();if(name!=null&&!name.toString().trim().isEmpty())return name.toString().trim();}catch(RuntimeException ignored){}
  String name=details.getCallerDisplayName();
  if(details.getCallerDisplayNamePresentation()==TelecomManager.PRESENTATION_ALLOWED&&name!=null&&!name.trim().isEmpty())return name.trim();
  return current==null?"":current.cachedName(call);
 }
 private String cachedName(Call call){
  if(cachedNames.containsKey(call))return cachedNames.get(call);
  String result="",number=number(call);
  if(!number.isEmpty()&&checkSelfPermission(android.Manifest.permission.READ_CALL_LOG)==android.content.pm.PackageManager.PERMISSION_GRANTED){
   try(android.database.Cursor cursor=getContentResolver().query(android.provider.CallLog.Calls.CONTENT_URI,
    new String[]{android.provider.CallLog.Calls.CACHED_NAME},android.provider.CallLog.Calls.NUMBER+"=? AND "+android.provider.CallLog.Calls.CACHED_NAME+" IS NOT NULL",new String[]{number},android.provider.CallLog.Calls.DATE+" DESC")){
    if(cursor!=null&&cursor.moveToFirst()&&cursor.getString(0)!=null)result=cursor.getString(0).trim();
   }catch(RuntimeException ignored){}
  }
  cachedNames.put(call,result);return result;
 }
 static String correspondent(Call call){String name=contactName(call);return name.isEmpty()?number(call):name;}
 static boolean ringing(Call c){return c.getState()==Call.STATE_RINGING;}
 static boolean live(Call c){return c.getState()!=Call.STATE_DISCONNECTED&&c.getState()!=Call.STATE_DISCONNECTING;}
 static String status(Context ctx,Call c){
  switch(c.getState()){
   case Call.STATE_RINGING:return NauticLanguage.text(ctx,"Appel entrant","Incoming call","Inkomende oproep");
   case Call.STATE_ACTIVE:return NauticLanguage.text(ctx,"En communication","In call","In gesprek");
   case Call.STATE_HOLDING:return NauticLanguage.text(ctx,"En attente","On hold","In de wacht");
   case Call.STATE_DISCONNECTED:return NauticLanguage.text(ctx,"Appel terminé","Call ended","Oproep beëindigd");
   case Call.STATE_DISCONNECTING:return NauticLanguage.text(ctx,"Fin de l’appel","Ending call","Oproep beëindigen");
   default:return NauticLanguage.text(ctx,"Connexion…","Connecting…","Verbinden…");
  }
 }
 @Override public void onCreate(){super.onCreate();current=this;}
 @Override public void onCallAdded(Call call){
  super.onCallAdded(call);current=this;int id=++sequence;calls.put(id,call);
  Call.Callback callback=new Call.Callback(){
   @Override public void onStateChanged(Call c,int state){refresh();}
   @Override public void onDetailsChanged(Call c,Call.Details d){refresh();}
  };
  callbacks.put(call,callback);call.registerCallback(callback,new Handler(Looper.getMainLooper()));refresh();
 }
 @Override public void onCallRemoved(Call call){
  Call.Callback callback=callbacks.remove(call);if(callback!=null)call.unregisterCallback(callback);
  Integer id=null;for(Map.Entry<Integer,Call> entry:calls.entrySet())if(entry.getValue()==call){id=entry.getKey();break;}
  cachedNames.remove(call);if(id!=null){calls.remove(id);noticeStates.remove(id);getSystemService(NotificationManager.class).cancel(NOTICE_BASE+id);}
  refresh();super.onCallRemoved(call);
 }
 @Override public void onCallAudioStateChanged(CallAudioState state){super.onCallAudioStateChanged(state);notifyListeners();}
 private void notifyListeners(){for(Runnable listener:new ArrayList<>(listeners))try{listener.run();}catch(RuntimeException ignored){}}
 private void refresh(){
  for(Map.Entry<Integer,Call> e:calls.entrySet()){
   int id=e.getKey();String state=e.getValue().getState()+"|"+correspondent(e.getValue());
   if(dashboardForeground||!live(e.getValue())){getSystemService(NotificationManager.class).cancel(NOTICE_BASE+id);noticeStates.remove(id);continue;}
   if(!Objects.equals(noticeStates.get(id),state)){if(noticeStates.containsKey(id))getSystemService(NotificationManager.class).cancel(NOTICE_BASE+id);noticeStates.put(id,state);notifyCall(id,e.getValue());}
  }
  notifyListeners();
 }
 private PendingIntent action(int id,String action){
  Intent i=new Intent(this,NauticCallAction.class).setAction(action).putExtra("callId",id);
  return PendingIntent.getBroadcast(this,NOTICE_BASE+id*8+("answer".equals(action)?1:"reject".equals(action)?2:3),i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
 }
 private void notifyCall(int id,Call call){
  NotificationManager nm=getSystemService(NotificationManager.class);if(nm==null)return;
  boolean incoming=ringing(call);
  String channelId=incoming?CHANNEL:ONGOING_CHANNEL;
  if(Build.VERSION.SDK_INT>=26){NotificationChannel channel=new NotificationChannel(channelId,incoming?tr("Appels CheersBoat","CheersBoat calls","CheersBoat-oproepen"):tr("Communication en cours","Ongoing call","Lopend gesprek"),NotificationManager.IMPORTANCE_HIGH);channel.setSound(null,null);channel.enableVibration(false);nm.createNotificationChannel(channel);}
  Intent show=new Intent(this,NauticCallScreenActivity.class).setAction("fr.nautic.SHOW_CALLS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent open=PendingIntent.getActivity(this,NOTICE_BASE+id,show,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  Intent answerScreen=new Intent(this,NauticCallScreenActivity.class).setAction("fr.nautic.ANSWER_CALL").putExtra("callId",id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent answer=PendingIntent.getActivity(this,NOTICE_BASE+id*8+1,answerScreen,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,channelId):new Notification.Builder(this);
  b.setSmallIcon(android.R.drawable.sym_call_incoming).setContentTitle(status(this,call)).setContentText(correspondent(call).isEmpty()?tr("Ouvrir les commandes d’appel","Open call controls","Open belbediening"):correspondent(call)).setContentIntent(open).setOngoing(true).setCategory(Notification.CATEGORY_CALL).setVisibility(Notification.VISIBILITY_PRIVATE).setOnlyAlertOnce(true).setPriority(incoming?Notification.PRIORITY_MAX:Notification.PRIORITY_HIGH);
  if(incoming)b.setFullScreenIntent(open,true);
  if(Build.VERSION.SDK_INT>=31){
   String caller=correspondent(call);Person person=new Person.Builder().setName(caller.isEmpty()?tr("Appel téléphonique","Phone call","Telefoongesprek"):caller).setImportant(true).build();
   b.setStyle(incoming?Notification.CallStyle.forIncomingCall(person,action(id,"reject"),answer):Notification.CallStyle.forOngoingCall(person,action(id,"hangup")));
  }else if(incoming){b.addAction(android.R.drawable.sym_call_incoming,tr("Décrocher","Answer","Opnemen"),answer);b.addAction(android.R.drawable.sym_call_missed,tr("Refuser","Decline","Weigeren"),action(id,"reject"));}
  else b.addAction(android.R.drawable.ic_menu_close_clear_cancel,tr("Raccrocher","Hang up","Ophangen"),action(id,"hangup"));
  try{nm.notify(NOTICE_BASE+id,b.build());}catch(RuntimeException ignored){}
 }
 void command(int id,String action){
  Call c=calls.get(id);if(c==null||!live(c))return;
  try{
   switch(action){
    case "answer":if(ringing(c))c.answer(VideoProfile.STATE_AUDIO_ONLY);break;
    case "reject":if(ringing(c))c.reject(false,null);break;
    case "hangup":if(!ringing(c))c.disconnect();break;
    case "hold":if(c.getState()==Call.STATE_ACTIVE&&c.getDetails().can(Call.Details.CAPABILITY_HOLD))c.hold();else if(c.getState()==Call.STATE_HOLDING)c.unhold();break;
   }
  }catch(RuntimeException ignored){}
 }
 void mute(){CallAudioState audio=getCallAudioState();if(audio!=null)setMuted(!audio.isMuted());}
 @Override public void onDestroy(){
  for(Map.Entry<Call,Call.Callback> e:callbacks.entrySet())e.getKey().unregisterCallback(e.getValue());
  for(Integer id:calls.keySet())getSystemService(NotificationManager.class).cancel(NOTICE_BASE+id);
  calls.clear();callbacks.clear();noticeStates.clear();if(current==this)current=null;notifyListeners();super.onDestroy();
 }
 void speaker(){
  CallAudioState audio=getCallAudioState();if(audio==null)return;
  if(audio.getRoute()==CallAudioState.ROUTE_SPEAKER){int mask=audio.getSupportedRouteMask(),route=(mask&CallAudioState.ROUTE_WIRED_HEADSET)!=0?CallAudioState.ROUTE_WIRED_HEADSET:(mask&CallAudioState.ROUTE_EARPIECE)!=0?CallAudioState.ROUTE_EARPIECE:(mask&CallAudioState.ROUTE_BLUETOOTH)!=0?CallAudioState.ROUTE_BLUETOOTH:0;if(route!=0)setAudioRoute(route);}
  else if((audio.getSupportedRouteMask()&CallAudioState.ROUTE_SPEAKER)!=0)setAudioRoute(CallAudioState.ROUTE_SPEAKER);
 }
}
