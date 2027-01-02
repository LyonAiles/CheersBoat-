package fr.nautic.test;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.content.pm.PackageManager;
import android.content.pm.ActivityInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Bundle;
import android.provider.ContactsContract;
import android.provider.CallLog;
import org.json.JSONArray;
import org.json.JSONObject;
import android.database.Cursor;
import android.util.Base64;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.view.WindowManager;
import android.widget.Toast;
import android.provider.Settings;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.graphics.PixelFormat;
import android.widget.TextView;
import android.widget.LinearLayout;
import android.widget.EditText;
import android.widget.ListView;
import android.widget.ArrayAdapter;
import android.graphics.drawable.GradientDrawable;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

public class MainActivity extends Activity {
 private static final int PICK_PHONE=201, PICK_IMAGE=202, MOVE_CAPTURE=203, BROWSE_CAPTURES=204, GPS=100, CAMERA=101, CALLS=103, FAVORITE_CALL=104, CONTACT_CALL=105;
 private String captureToMove;
 private WebView web;
 private boolean phoneObserverAttached,phoneActivityResumed;
 private PhoneVoiceController phoneVoice;
 private LogbookSpeechController logbookSpeech;
 private CallTouchGuard callTouchGuard;
 private void voiceState(boolean enabled,String status){
  if(web==null||isDestroyed())return;
  try{js("nauticPhoneVoiceState",new JSONObject().put("enabled",enabled).put("status",NauticLanguage.text(this,status)).toString());}catch(Exception ignored){}
 }
 private void voiceCrewCall(){
  try{
   JSONObject settings=new JSONObject(getSharedPreferences("nautic_settings",MODE_PRIVATE).getString("nautic-extensions","{}"));
   String number=settings.optString("favoritePhone","");
   if(number.isEmpty()){toast("Renseigne le numéro du mousse dans Téléphone → ⚙.");return;}
   if("sip".equals(settings.optString("callMode"))){toast("Commande vocale disponible pour les appels téléphoniques Android uniquement.");return;}
   new Bridge().favoriteCall(number,settings.optBoolean("favoriteSpeaker",true));
  }catch(Exception e){toast("Téléphone indisponible");}
 }
 private final Runnable phoneObserver=this::refreshDashboardPhone;
 private void refreshDashboardPhone(){
  if(web==null||isDestroyed())return;
  NauticInCallService service=NauticInCallService.instance();
  java.util.Map.Entry<Integer,android.telecom.Call> entry=service==null?null:service.dashboardCall();
  JSONObject data=new JSONObject();
  try{if(entry!=null){data.put("id",entry.getKey());android.telecom.Call c=entry.getValue();data.put("ringing",NauticInCallService.ringing(c));data.put("number",NauticInCallService.number(c));data.put("name",NauticInCallService.contactName(c));data.put("connected",c.getDetails()!=null?c.getDetails().getConnectTimeMillis():0);}}catch(Exception ignored){}
  js("nauticDashboardPhoneState",data.toString());
 }
 private DeviceCompass deviceCompass;
 private android.widget.FrameLayout dashboardLayer,savMarkerLayer;
 private DashboardCameras dashboardCameras;
 private final java.util.concurrent.ExecutorService dashboardCommands=java.util.concurrent.Executors.newSingleThreadExecutor();
 private final java.util.concurrent.atomic.AtomicBoolean trematageBusy=new java.util.concurrent.atomic.AtomicBoolean();
 private boolean dashboardVisible=false,mapManipulating=false,dashboardAnimationPriority=false;
 private RaceCommentary raceCommentary;
 private final NauticUpdates updates=new NauticUpdates(this);
 void dashboardClick(String id,boolean held){interactionSound(held?"hold":"click");js(held?"nauticDashboardHold":"nauticDashboardClick",id);}
 private android.media.ToneGenerator interactionTone;
 void interactionSound(String kind){runOnUiThread(()->{
  try{
   if(interactionTone==null)interactionTone=new android.media.ToneGenerator(android.media.AudioManager.STREAM_MUSIC,65);
   int tone="double".equals(kind)?android.media.ToneGenerator.TONE_PROP_ACK:
    "slide".equals(kind)?android.media.ToneGenerator.TONE_PROP_BEEP:
    "hold".equals(kind)?android.media.ToneGenerator.TONE_PROP_PROMPT:android.media.ToneGenerator.TONE_DTMF_5;
   interactionTone.startTone(tone,"double".equals(kind)?120:"hold".equals(kind)?90:40);
  }catch(RuntimeException ignored){}
 });}
 private TimerPerformance timerPerformance;
 private volatile SonarPhoneLink sonarPhone;
 private TextView batteryGauge,locatedObjectBadge;
 private boolean savSelectionActive,savDashboard,savCapturePending;
 private android.widget.ProgressBar batteryLevel;
 private android.content.BroadcastReceiver batteryReceiver;
 private volatile String dashboardInsetsJson="{\"top\":0,\"left\":0,\"right\":0,\"bottom\":0,\"batteryAbove\":false}";
 private void updateDashboardInsets(android.widget.FrameLayout dashboard,View batteryBox,androidx.core.view.WindowInsetsCompat insets){
  int width=dashboard.getWidth();if(width<=0||insets==null)return;
  float density=getResources().getDisplayMetrics().density;
  androidx.core.graphics.Insets cutout=insets.getInsetsIgnoringVisibility(androidx.core.view.WindowInsetsCompat.Type.displayCutout());
  int top=cutout.top,left=cutout.left,right=cutout.right,bottom=cutout.bottom;
  int height=Math.round(14*density),margin=Math.round(3*density),batteryWidth=Math.round(68*density);
  // Reserve the rightmost portion of the cutout strip for Android's privacy
  // indicator. Move the gauge left of any physical camera/notch it intersects.
  int batteryRight=right+margin,batteryTop=top+Math.round(density);
  boolean above=false;
  androidx.core.view.DisplayCutoutCompat displayCutout=insets.getDisplayCutout();
  java.util.List<android.graphics.Rect> bounds=displayCutout==null?java.util.Collections.emptyList():displayCutout.getBoundingRects();
  if(width>left+right+batteryWidth+Math.round(40*density)){
   int y=margin,end=width-right-Math.round(40*density);
   boolean moved;
   do{
    moved=false;
    for(android.graphics.Rect r:bounds){
     if(r.top<y+height+margin&&r.bottom>y-margin&&r.left<end+margin&&r.right>end-batteryWidth-margin){
      int next=r.left-margin;if(next<end){end=next;moved=true;}
     }
    }
   }while(moved&&end-batteryWidth>=left+margin);
   if(end-batteryWidth>=left+margin){above=true;batteryRight=width-end;batteryTop=y;}
  }
  // The left side of the same strip can hold the six language flags, but only
  // if their entire touch rectangles fit outside the camera and battery.
  int flagWidth=Math.round(165*density),flagHeight=Math.round(22*density);
  int flagX=left+Math.round(17*density),flagY=Math.max(0,(top-flagHeight)/2-Math.round(2*density)),lift=0;
  boolean flagsAbove=false;
  if(above&&top>=flagHeight+2*margin){
   int limit=width-batteryRight-batteryWidth-margin;
   boolean moved;
   do{
    moved=false;
    for(android.graphics.Rect r:bounds){
     if(r.top<flagY+flagHeight+margin&&r.bottom>flagY-margin&&r.right>flagX-margin&&r.left<flagX+flagWidth+margin){
      int next=r.right+margin;if(next>flagX){flagX=next;moved=true;}
     }
    }
   }while(moved&&flagX+flagWidth<=limit);
   flagsAbove=flagX+flagWidth<=limit;
   if(flagsAbove){
    // Lift only the background/outer header by the remaining safe gap.
    // Its central controls stay below the physical cutout.
    int unused=top-Math.max(flagY+flagHeight,batteryTop+height)-Math.round(density);
    lift=Math.min(Math.round(6*density),Math.max(0,unused));
   }
  }
  android.widget.FrameLayout.LayoutParams lp=(android.widget.FrameLayout.LayoutParams)batteryBox.getLayoutParams();
  if(lp.rightMargin!=batteryRight||lp.topMargin!=batteryTop){
   lp.rightMargin=batteryRight;lp.topMargin=batteryTop;batteryBox.setLayoutParams(lp);
  }
  // Actual camera rectangle, rather than considering the entire top strip blocked.
  int notchLeft=width,notchRight=0,notchBottom=0;
  for(android.graphics.Rect r:bounds)if(r.top<top&&r.bottom>0){notchLeft=Math.min(notchLeft,r.left);notchRight=Math.max(notchRight,r.right);notchBottom=Math.max(notchBottom,r.bottom);}
  if(notchRight<=notchLeft){notchLeft=width/2;notchRight=notchLeft;notchBottom=0;}
  // CSS pixels are density-independent at the dashboard's viewport scale.
  String json="{\"top\":"+(int)Math.ceil(top/density)+",\"left\":"+(int)Math.ceil(left/density)+",\"right\":"+(int)Math.ceil(right/density)+",\"bottom\":"+(int)Math.ceil(bottom/density)+",\"batteryAbove\":"+above+",\"notchLeft\":"+(int)Math.floor(notchLeft/density)+",\"notchRight\":"+(int)Math.ceil(notchRight/density)+",\"notchBottom\":"+(int)Math.ceil(notchBottom/density)+",\"batteryLeft\":"+(int)Math.floor((width-batteryRight-batteryWidth)/density)+",\"batteryRight\":"+(int)Math.ceil((width-batteryRight)/density)+",\"batteryTop\":"+(int)Math.floor(batteryTop/density)+",\"batteryBottom\":"+(int)Math.ceil((batteryTop+height)/density)+",\"flagsAbove\":"+flagsAbove+",\"flagsX\":"+(int)Math.ceil(flagX/density)+",\"flagsY\":"+(int)Math.ceil(flagY/density)+",\"headerLift\":"+(int)Math.floor(lift/density)+"}";
  if(!json.equals(dashboardInsetsJson)){dashboardInsetsJson=json;js("nauticScreenInsets",json);}
 }
 private void showBattery(Intent status){
  if(status==null||batteryGauge==null)return;
  int level=status.getIntExtra(android.os.BatteryManager.EXTRA_LEVEL,-1),scale=status.getIntExtra(android.os.BatteryManager.EXTRA_SCALE,0);
  if(level<0||scale<=0){batteryGauge.setVisibility(View.GONE);return;}
  int percent=Math.round(100f*level/scale);
  boolean plugged=status.getIntExtra(android.os.BatteryManager.EXTRA_PLUGGED,0)!=0;
  batteryGauge.setVisibility(View.VISIBLE);
  batteryLevel.setProgress(percent);
  batteryLevel.setProgressTintList(android.content.res.ColorStateList.valueOf(percent<=15?0xffff7676:0xff65dfaa));
  batteryGauge.setText(percent+" %");
  batteryGauge.setTextColor(percent<=15?0xffff7676:0xffe6f5ff);
  batteryGauge.setContentDescription("Batterie de l’appareil : "+percent+" pour cent"+(plugged?", branché":""));
 }
 private void setSavMode(boolean active,boolean dashboard){
  savSelectionActive=active;savDashboard=dashboard;
  if(savMarkerLayer!=null){
   if(!active||!dashboard){savMarkerLayer.removeAllViews();savMarkerLayer.setVisibility(View.GONE);}
   else savMarkerLayer.setVisibility(View.VISIBLE);
  }
 }
 /** Top-level touch targets above both WebView and the native camera textures.
     The empty layer is not clickable, so gestures elsewhere reach the dashboard. */
 private void updateSavMarkers(String json){
  if(!savSelectionActive||!savDashboard||savCapturePending||savMarkerLayer==null)return;
  try{
   JSONObject data=new JSONObject(json);double cssWidth=data.getDouble("width");
   if(cssWidth<=0||web.getWidth()<=0)return;
   double scale=web.getWidth()/cssWidth;org.json.JSONArray markers=data.getJSONArray("markers");
   float density=getResources().getDisplayMetrics().density;
   savMarkerLayer.removeAllViews();
   for(int i=0;i<markers.length();i++){
    JSONObject marker=markers.getJSONObject(i);
    String id=marker.getString("id");int number=marker.getInt("number");String description=marker.optString("description",id);
    int w=Math.max(1,(int)Math.round(marker.getDouble("w")*scale)),h=Math.max(1,(int)Math.round(marker.getDouble("h")*scale));
    android.widget.FrameLayout hit=new android.widget.FrameLayout(this);
    hit.setClickable(true);hit.setFocusable(true);hit.setContentDescription("SAV "+number+" : "+description);
    TextView label=new TextView(this);label.setText(Integer.toString(number));label.setTextSize(10);label.setGravity(Gravity.CENTER);label.setTextColor(0xff15202a);label.setTypeface(null,android.graphics.Typeface.BOLD);label.setIncludeFontPadding(false);label.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
    android.graphics.drawable.GradientDrawable bg=new android.graphics.drawable.GradientDrawable();bg.setColor(0xf2ffe24b);bg.setStroke(Math.max(1,(int)density),0xbf6a5400);bg.setCornerRadius(4*density);label.setBackground(bg);
    int labelW=Math.min(w,Math.round((number>=100?26:24)*density)),labelH=Math.min(h,Math.round(22*density));
    hit.addView(label,new android.widget.FrameLayout.LayoutParams(labelW,labelH,Gravity.CENTER));
    hit.setOnClickListener(v->{if(savSelectionActive&&savDashboard)beginSavFeedback(number,id,description);});
    android.widget.FrameLayout.LayoutParams lp=new android.widget.FrameLayout.LayoutParams(w,h);lp.leftMargin=(int)Math.round(marker.getDouble("x")*scale);lp.topMargin=(int)Math.round(marker.getDouble("y")*scale);
    savMarkerLayer.addView(hit,lp);
   }
   savMarkerLayer.setVisibility(View.VISIBLE);savMarkerLayer.bringToFront();
  }catch(Exception ignored){}
 }
 /** A temporary, clickable locator above the native camera views. */
 private void clearLocatedObject(){
  if(locatedObjectBadge!=null){dashboardLayer.removeView(locatedObjectBadge);locatedObjectBadge=null;}
 }
 private void showLocatedObjectBadge(int number,double x,double y,double cssWidth){
  if(dashboardLayer==null||web==null||cssWidth<=0||web.getWidth()<=0)return;
  clearLocatedObject();
  double scale=web.getWidth()/cssWidth;
  int w=Math.max(1,(int)Math.round(40*scale)),h=Math.max(1,(int)Math.round(36*scale));
  TextView label=new TextView(this);label.setText(Integer.toString(number));label.setGravity(Gravity.CENTER);label.setTextSize(12);label.setTextColor(0xff15202a);label.setTypeface(null,android.graphics.Typeface.BOLD);label.setBackgroundColor(0xe8ffe24b);label.setClickable(true);label.setFocusable(true);label.setOnClickListener(v->js("nauticChooseLocatedObject",Integer.toString(number)));
  android.widget.FrameLayout.LayoutParams lp=new android.widget.FrameLayout.LayoutParams(w,h);
  lp.leftMargin=Math.max(0,Math.min(dashboardLayer.getWidth()-w,(int)Math.round(x*scale)));lp.topMargin=Math.max(0,Math.min(dashboardLayer.getHeight()-h,(int)Math.round(y*scale)));
  locatedObjectBadge=label;dashboardLayer.addView(label,lp);label.bringToFront();
  label.postDelayed(()->{if(locatedObjectBadge==label)clearLocatedObject();},20000);
 }
 private void clearSavMode(){setSavMode(false,false);js("nauticHideSavNumbers","");}
 private void beginSavFeedback(int number,String key,String description){
  if(savCapturePending||isFinishing()||isDestroyed())return;
  savCapturePending=true;
  SavScreenshot.capture(this,getWindow(),image->{
   savCapturePending=false;
   if(isFinishing()||isDestroyed()){SavScreenshot.discard(image);return;}
   // The actual frame has been copied (or the bounded attempt failed), now hide all numbers.
   clearSavMode();clearLocatedObject();js("nauticCancelLocatedObject","");if(number==54||number==945)js("nauticCloseAISPopups","");
   SavFeedback.show(this,number,key,description,null,image);
  });
 }

 private long lastTouchSignal;
 @Override public boolean dispatchTouchEvent(MotionEvent event){
  if(callTouchGuard!=null&&callTouchGuard.consume(event))return true;
  long now=android.os.SystemClock.uptimeMillis();
  if(web!=null&&(event.getActionMasked()!=MotionEvent.ACTION_MOVE||now-lastTouchSignal>200)){
   lastTouchSignal=now;js("nauticUserActivity",Integer.toString(event.getActionMasked()));
  }
  return super.dispatchTouchEvent(event);
 }
 void dashboardTransparency(float value,boolean save){js("nauticDashboardTransparencyGesture",value+":"+save);}
 void alertViewPresented(String trace){js("nauticAlertViewPresented",trace);}
 void updateMapCameraAlpha(float alpha){js("nauticMapCameraAlpha",Float.toString(alpha));}
 void refreshDashboardVideos(){js("nauticDashboardResume","");}
 void mapCentralVideoState(int camera,int lens,int token,boolean ready){try{js("nauticMapCentralState",new JSONObject().put("camera",camera).put("lens",lens).put("token",token).put("ready",ready).toString());}catch(Exception ignored){}}
 void cameraVideoState(String id,boolean unavailable){try{js("nauticCameraVideoState",new JSONObject().put("id",id).put("unavailable",unavailable).toString());}catch(Exception ignored){}}
 void dashboardAlert(int number,String message){try{
  android.content.SharedPreferences p=number==42?Camera42Access.prefs(this):TrematageAccess.prefs(this);
  js("nauticCameraAlert",new org.json.JSONObject().put("number",number).put("message",message).put("time",p.getLong("lastAlertTime",System.currentTimeMillis())).toString());
 }catch(Exception ignored){}}
 private PermissionRequest pendingCamera;
 private NotesPad notesPad;
 private long startupActivityAt;
 private MapResourceCache chartResourceCache;
 private android.content.BroadcastReceiver trematageReceiver;
 @Override protected void onStart(){super.onStart();trematageReceiver=TrematageAlerts.attach(this);}
 @Override protected void onPause(){updates.pause();if(callTouchGuard!=null)callTouchGuard.pause();if(phoneVoice!=null)phoneVoice.pause();if(logbookSpeech!=null)logbookSpeech.pause();if(raceCommentary!=null)raceCommentary.stop();phoneActivityResumed=false;NauticInCallService.dashboardForeground(false);if(deviceCompass!=null)deviceCompass.stop();AisMovementSound.stop();WatchService.background(this,sonarPhone);DailyWaterSampler.paused();ResourceMonitor.foreground(this,false);js("nauticAISForeground","false");js("nauticTidalForeground","false");mapManipulating=false;dashboardVisible=false;if(dashboardCameras!=null)dashboardCameras.suspend();js("nauticWaterForeground","false");super.onPause();}
 @Override protected void onStop(){dashboardVisible=false;if(trematageReceiver!=null){unregisterReceiver(trematageReceiver);trematageReceiver=null;}super.onStop();}
 @Override public void onCreate(Bundle state){
  startupActivityAt=android.os.SystemClock.elapsedRealtime();
  super.onCreate(state);
  phoneVoice=new PhoneVoiceController(this,this::voiceCrewCall,this::voiceState);
  logbookSpeech=new LogbookSpeechController(this,(token,status,text)->{
   if(web==null||isDestroyed())return;
   try{js("nauticLogbookDictated",new JSONObject().put("token",token).put("state",status).put("text",text).toString());}catch(Exception ignored){}
  },held->{if(phoneVoice!=null)phoneVoice.exclusive(held);});
  callTouchGuard=new CallTouchGuard(this,event->super.dispatchTouchEvent(event));
  WatchService.clearLegacyAlerts(this);
  SavScreenshot.prune(this);
  OperationLog.add(this,0,"APP","OPEN");
  if(state!=null)captureToMove=state.getString("captureToMove");
  if(RemoteTwinService.prefs(this).getBoolean("enabled",false))RemoteTwinService.apply(this);
  notesPad=new NotesPad(this,()->{dashboardVisible=true;js("nauticDashboardResume","");},()->js("nauticShowSavIndex",""),()->clearSavMode());
  getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,WindowManager.LayoutParams.FLAG_FULLSCREEN);
  NauticFullscreen.applyDashboard(this);
  web=new WebView(this);web.setBackgroundColor(android.graphics.Color.rgb(7,29,47));
  WebSettings s=web.getSettings();
  s.setUserAgentString(s.getUserAgentString()+" NauticAIS/1 (https://github.com/LyonAiles/CheersBoat-)");s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(true);
  s.setGeolocationEnabled(true);s.setMediaPlaybackRequiresUserGesture(false);
  web.addJavascriptInterface(new Bridge(),"NauticAndroid");
  final MapResourceCache chartCache=new MapResourceCache(this);chartResourceCache=chartCache;
  web.setWebViewClient(new WebViewClient(){
   @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){return chartCache.intercept(req);}
   @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
    return external(req.getUrl());
   }
   @Override public boolean shouldOverrideUrlLoading(WebView view,String url){return external(Uri.parse(url));}
   private boolean external(Uri uri){
    String scheme=uri.getScheme();
    if("tel".equals(scheme)||"sms".equals(scheme)||"smsto".equals(scheme)){
     try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(Exception e){toast("Application téléphone ou SMS introuvable");}
     return true;
    }
    if("file".equals(scheme)||"about".equals(scheme)||"data".equals(scheme))return false;
    // Do not expose JavaScript bridge to remote sites inside this WebView.
    try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(Exception e){toast("Lien inaccessible");}
    return true;
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback cb){
    cb.invoke(origin,checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED,false);
   }
   @Override public void onPermissionRequest(PermissionRequest req){runOnUiThread(()->{
    boolean video=false;
    for(String r:req.getResources())if(PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r))video=true;
    if(!video){req.deny();return;}
    if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)
     req.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
    else{pendingCamera=req;requestPermissions(new String[]{Manifest.permission.CAMERA},CAMERA);}
   });}
   @Override public void onPermissionRequestCanceled(PermissionRequest req){if(pendingCamera==req)pendingCamera=null;}
  });
  android.widget.FrameLayout dashboard=new android.widget.FrameLayout(this);dashboard.addView(web,new android.widget.FrameLayout.LayoutParams(-1,-1));
  dashboardLayer=new android.widget.FrameLayout(this);dashboard.addView(dashboardLayer,new android.widget.FrameLayout.LayoutParams(-1,-1));
  float density=getResources().getDisplayMetrics().density;
  batteryGauge=new TextView(this);batteryGauge.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP,10);batteryGauge.setIncludeFontPadding(false);batteryGauge.setSingleLine(true);batteryGauge.setPadding((int)(4*density),0,(int)(3*density),0);
  android.widget.LinearLayout batteryBox=new android.widget.LinearLayout(this);
  batteryBox.setGravity(Gravity.CENTER_VERTICAL);batteryBox.setPadding(0,0,0,0);batteryBox.setBackgroundColor(android.graphics.Color.TRANSPARENT);
  batteryLevel=new android.widget.ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
  batteryLevel.setMax(100);batteryLevel.setIndeterminate(false);
  batteryBox.addView(batteryLevel,new android.widget.LinearLayout.LayoutParams((int)(24*density),(int)(6*density)));
  batteryBox.addView(batteryGauge);
  android.widget.FrameLayout.LayoutParams batteryLayout=new android.widget.FrameLayout.LayoutParams(-2,Math.round(14*density),Gravity.TOP|Gravity.RIGHT);
  batteryLayout.rightMargin=(int)(3*density);batteryLayout.topMargin=(int)density;
  dashboard.addView(batteryBox,batteryLayout);
  savMarkerLayer=new android.widget.FrameLayout(this);savMarkerLayer.setClickable(false);savMarkerLayer.setFocusable(false);savMarkerLayer.setVisibility(View.GONE);
  dashboard.addView(savMarkerLayer,new android.widget.FrameLayout.LayoutParams(-1,-1));
  batteryReceiver=new android.content.BroadcastReceiver(){@Override public void onReceive(android.content.Context context,Intent intent){showBattery(intent);}};
  showBattery(registerReceiver(batteryReceiver,new android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED)));
  // Keep the WebView, all camera layers and SAV markers in the same full
  // window coordinate system. Insets are applied to the HTML layout instead.
  androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(dashboard,(view,insets)->{
   updateDashboardInsets(dashboard,batteryBox,insets);return insets;
  });
  dashboard.addOnLayoutChangeListener((view,l,t,r,b,ol,ot,or,ob)->{
   if(r-l!=or-ol||b-t!=ob-ot)updateDashboardInsets(dashboard,batteryBox,androidx.core.view.ViewCompat.getRootWindowInsets(dashboard));
  });
  setContentView(dashboard);
  androidx.core.view.ViewCompat.requestApplyInsets(dashboard);
  timerPerformance=new TimerPerformance(this);
  if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED)
   requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},GPS);
  web.loadUrl("file:///android_asset/index.html");
 }
 private void showSonarDualWifi(){
  if(!DualWifiSonar.supported(this)){
   new AlertDialog.Builder(this).setTitle("Double Wi-Fi indisponible")
    .setMessage("Android ne déclare pas la prise en charge de deux connexions Wi-Fi simultanées pour les applications. Tu peux te connecter directement au Wi-Fi SonarPhone.")
    .setNegativeButton("Retour",null).setPositiveButton("Réglages Wi-Fi",(d,w)->startActivity(new Intent(android.provider.Settings.ACTION_WIFI_SETTINGS))).show();
   js("nauticSonarDualWifiResult","UNSUPPORTED");return;
  }
  if(DualWifiSonar.active()){
   boolean connected=DualWifiSonar.network()!=null;
   new AlertDialog.Builder(this).setTitle("Double Wi-Fi").setMessage(connected?"Le Wi-Fi de la sonde est distinct du point d’accès.":"Android attend la connexion au sondeur.")
    .setNegativeButton("Arrêter le second Wi-Fi",(d,w)->{DualWifiSonar.release();js("nauticSonarDualWifiResult","DISCONNECTED");})
    .setPositiveButton(connected?"Tester le sondeur":"Retour",(d,w)->js("nauticSonarDualWifiResult",connected?"CONNECTED":"PENDING")).show();return;
  }
  if(DualWifiSonar.internetWifi(this)==null){toast("Connecte d’abord le téléphone au point d’accès Wi-Fi.");js("nauticSonarDualWifiResult","PRIMARY_REQUIRED");return;}
  if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED){
   toast("Autorise la localisation précise, puis réessaie.");requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},GPS);js("nauticSonarDualWifiResult","PERMISSION");return;
  }
  android.location.LocationManager location=(android.location.LocationManager)getSystemService(LOCATION_SERVICE);
  if(location!=null&&android.os.Build.VERSION.SDK_INT>=28&&!location.isLocationEnabled()){
   new AlertDialog.Builder(this).setTitle("Localisation désactivée").setMessage("Android demande que la localisation soit activée pour sélectionner le Wi-Fi.")
    .setNegativeButton("Retour",null).setPositiveButton("Activer la localisation",(d,w)->startActivity(new Intent(android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS))).show();
   js("nauticSonarDualWifiResult","LOCATION_OFF");return;
  }
  LinearLayout fields=new LinearLayout(this);fields.setOrientation(LinearLayout.VERTICAL);int dp=(int)(16*getResources().getDisplayMetrics().density);fields.setPadding(dp,dp,dp,0);
  TextView info=new TextView(this);info.setText("Le point d’accès reste connecté. Indique le Wi-Fi de la sonde.");fields.addView(info);
  EditText ssid=new EditText(this);ssid.setSingleLine(true);ssid.setHint("Nom du Wi-Fi SonarPhone");ssid.setText(getSharedPreferences("nautic_dual_wifi",MODE_PRIVATE).getString("ssid",""));fields.addView(ssid);
  EditText password=new EditText(this);password.setSingleLine(true);password.setHint("Mot de passe Wi-Fi (vide si réseau ouvert)");password.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);fields.addView(password);
  android.widget.CheckBox show=new android.widget.CheckBox(this);show.setText("Afficher le mot de passe");show.setOnCheckedChangeListener((b,on)->{password.setTransformationMethod(on?null:android.text.method.PasswordTransformationMethod.getInstance());password.setSelection(password.length());});fields.addView(show);
  AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Internet + sondeur").setView(fields).setNegativeButton("Annuler",(d,w)->js("nauticSonarDualWifiResult","CANCEL")).setPositiveButton("Connecter",null).create();
  dialog.setOnCancelListener(d->js("nauticSonarDualWifiResult","CANCEL"));dialog.show();
  dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
   String name=ssid.getText().toString(),pass=password.getText().toString();
   if(name.trim().isEmpty()||name.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>32){ssid.setError("Nom Wi-Fi invalide");return;}
   if(!pass.isEmpty()&&(pass.length()<8||pass.length()>63)){password.setError("8 à 63 caractères");return;}
   getSharedPreferences("nautic_dual_wifi",MODE_PRIVATE).edit().putString("ssid",name).apply();
   dialog.dismiss();
   js("nauticSonarDualWifiResult","PENDING");
   DualWifiSonar.start(this,name,pass,state->{if(isDestroyed())return;js("nauticSonarDualWifiResult",state);if(!"CONNECTED".equals(state)&&!"OFF".equals(state))OperationLog.add(MainActivity.this,297,"DUAL_WIFI",state);});
  });
 }
 private void toast(String s){runOnUiThread(()->Toast.makeText(this,NauticLanguage.text(this,s),Toast.LENGTH_LONG).show());}
 private void js(String name,String value){
  String escaped=org.json.JSONObject.quote(value==null?"":value);
  runOnUiThread(()->web.evaluateJavascript("window."+name+" && window."+name+"("+escaped+")",null));
 }
 private PostcardFrameCache postcardReplayCache;
 void postcardPhotoCaptured(String file,long capturedAt){
  try{JSONObject data=new JSONObject();data.put("file",file);data.put("t",capturedAt);js("nauticPostcardPhotoCaptured",data.toString());}catch(Exception ignored){}
 }
 private boolean cameraOrientationPending;
 private void requestCameraOrientation(int index,String direction){
  if(cameraOrientationPending)return;
  cameraOrientationPending=true;
  toast("Orientation · "+direction+"…");
  dashboardCommands.execute(()->{
   String failure=null;
   try{CameraAxis.move(this,index,direction);}
   catch(Exception error){failure=error.getMessage()==null?"Commande ONVIF impossible.":error.getMessage();}
   String result=failure;
   runOnUiThread(()->{
    cameraOrientationPending=false;
    if(isDestroyed()||isFinishing())return;
    if(result==null)toast("Position demandée · "+direction);
    else new AlertDialog.Builder(this).setTitle(NauticLanguage.text(MainActivity.this,"Orientation de la caméra"))
      .setMessage(result).setPositiveButton(NauticLanguage.text(MainActivity.this,"Fermer"),null).show();
   });
  });
 }
 private void showCameraOrientations(int index){
  if(cameraOrientationPending||isFinishing())return;
  android.widget.LinearLayout menu=new android.widget.LinearLayout(this);
  menu.setOrientation(android.widget.LinearLayout.VERTICAL);
  int padding=Math.round(12*getResources().getDisplayMetrics().density);
  menu.setPadding(padding,padding,padding,padding);
  AlertDialog dialog=new AlertDialog.Builder(this).setTitle(NauticLanguage.text(MainActivity.this,"Orientation de la caméra")).setView(menu).create();
  addOrientationRow(menu,dialog,index,new String[]{"","▲",""},new String[]{"","PROUE",""});
  addOrientationRow(menu,dialog,index,new String[]{"◀","BASE","▶"},new String[]{"BÂBORD","BASE","TRIBORD"});
  addOrientationRow(menu,dialog,index,new String[]{"","▼",""},new String[]{"","TREMATAGE",""});
  try{
   if(CameraAxis.hasReturn(this,index))addOrientationRow(menu,dialog,index,
     new String[]{"Retour précédent"},new String[]{"RETOUR"});
  }catch(Exception ignored){}
  dialog.show();
 }
 private void addOrientationRow(android.widget.LinearLayout menu,AlertDialog dialog,int index,String[] labels,String[] directions){
  android.widget.LinearLayout row=new android.widget.LinearLayout(this);
  for(int i=0;i<labels.length;i++){
   String direction=directions[i];
   if(direction.isEmpty()){
    row.addView(new android.widget.Space(this),new android.widget.LinearLayout.LayoutParams(0,0,1));
    continue;
   }
   android.widget.Button button=new android.widget.Button(this);
   button.setText(labels[i]);
   button.setContentDescription(direction.equals("TREMATAGE")?"Trématage":direction);
   button.setOnClickListener(view->{dialog.dismiss();requestCameraOrientation(index,direction);});
   row.addView(button,new android.widget.LinearLayout.LayoutParams(0,-2,1));
  }
  menu.addView(row);
 }
 private void composeSondeurMail(String recipient, String subject, String body, Bitmap image) {
  js("nauticSondeurCaptureDone", "");
  try {
   Intent intent = new Intent(Intent.ACTION_SEND);
   intent.setType("message/rfc822");
   intent.putExtra(Intent.EXTRA_EMAIL, new String[]{recipient});
   intent.putExtra(Intent.EXTRA_SUBJECT, subject);
   intent.putExtra(Intent.EXTRA_TEXT, body);
   if (image != null) {
    java.io.File dir = new java.io.File(getCacheDir(), "sondeur-maps");
    if (!dir.isDirectory() && !dir.mkdirs()) throw new java.io.IOException("Carte inaccessible");
    java.io.File file = java.io.File.createTempFile("carte-alerte-5-km-", ".png", dir);
    try (java.io.FileOutputStream out = new java.io.FileOutputStream(file)) {
     if (!image.compress(Bitmap.CompressFormat.PNG, 100, out)) throw new java.io.IOException("Carte inaccessible");
    }
    Uri uri = androidx.core.content.FileProvider.getUriForFile(this, getPackageName() + ".sondeur-files", file);
    intent.putExtra(Intent.EXTRA_STREAM, uri);
    intent.setClipData(android.content.ClipData.newRawUri("Carte de l’alerte", uri));
    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
   } else {
    toast("Capture indisponible, brouillon ouvert sans carte");
   }
   startActivity(Intent.createChooser(intent, "Préparer le courriel"));
  } catch (Exception e) {
   toast("Impossible de préparer le courriel");
  } finally {
   if (image != null) image.recycle();
  }
 }

 private void captureSondeurMap(String recipient, String subject, String body, double x, double y, double width, double height, double scale) {
  int[] position = new int[2];
  web.getLocationInWindow(position);
  android.graphics.Rect area = new android.graphics.Rect(
      position[0] + (int)Math.round(x * scale), position[1] + (int)Math.round(y * scale),
      position[0] + (int)Math.round((x + width) * scale), position[1] + (int)Math.round((y + height) * scale));
  if (!area.intersect(position[0], position[1], position[0] + web.getWidth(), position[1] + web.getHeight())) {
   composeSondeurMail(recipient, subject, body, null);
   return;
  }
  Bitmap image = Bitmap.createBitmap(area.width(), area.height(), Bitmap.Config.ARGB_8888);
  if (android.os.Build.VERSION.SDK_INT >= 26) {
   try {
    android.view.PixelCopy.request(getWindow(), area, image, result -> {
     if (result == android.view.PixelCopy.SUCCESS) composeSondeurMail(recipient, subject, body, image);
     else { image.recycle(); composeSondeurMail(recipient, subject, body, null); }
    }, new android.os.Handler(getMainLooper()));
    return;
   } catch (IllegalArgumentException ignored) {}
  }
  android.graphics.Canvas canvas = new android.graphics.Canvas(image);
  canvas.translate(position[0] - area.left, position[1] - area.top);
  web.draw(canvas);
  composeSondeurMail(recipient, subject, body, image);
 }

 public class Bridge {
  @JavascriptInterface public long startupActivityElapsed(){return Math.max(0,android.os.SystemClock.elapsedRealtime()-startupActivityAt);}
  @JavascriptInterface public String startChartArchive(String spec){return chartResourceCache==null?"Stockage indisponible.":chartResourceCache.startArchive(spec);}
  @JavascriptInterface public String listChartArchives(){return chartResourceCache==null?"[]":chartResourceCache.listArchives();}
  // The WebView's online flag may not follow the real default Internet route
  // (notably when a local sonar Wi-Fi coexists with mobile data).
  @JavascriptInterface public int chartInternetRoute(){
   try{
    android.net.ConnectivityManager cm=(android.net.ConnectivityManager)getSystemService(android.content.Context.CONNECTIVITY_SERVICE);
    if(cm==null)return -1;
    android.net.Network route=cm.getActiveNetwork();
    if(route==null)return 0;
    android.net.NetworkCapabilities caps=cm.getNetworkCapabilities(route);
    return caps==null?-1:caps.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET)?1:0;
   }catch(Exception unavailable){return -1;}
  }
  @JavascriptInterface public String startupChartCacheStats(){return chartResourceCache==null?"{}":chartResourceCache.stats();}
  // Called only by the explicit Copy all button in the startup report.
  @JavascriptInterface public boolean copyStartupDiagnostic(String text){
   if(text==null||text.isEmpty()||text.length()>200000)return false;
   try{
    android.content.ClipboardManager clipboard=(android.content.ClipboardManager)getSystemService(android.content.Context.CLIPBOARD_SERVICE);
    if(clipboard==null)return false;
    clipboard.setPrimaryClip(android.content.ClipData.newPlainText("Diagnostic CheersBoat",text));
    return true;
   }catch(Exception e){return false;}
  }
  @JavascriptInterface public void compassLocation(double lat,double lon,double altitude,double accuracy,long time){
   runOnUiThread(()->{if(deviceCompass!=null)deviceCompass.updateLocation(lat,lon,altitude,accuracy,time);});
  }
  @JavascriptInterface public String readScreenInsets(){return dashboardInsetsJson;}
  // Whitelist of bundled models only; no arbitrary file access or new permissions.
  @JavascriptInterface public String readNauticCargoGLB(){return readNauticVesselGLB("cargo_fluvial");}
  @JavascriptInterface public String readNauticVesselGLB(String name){
   if(name==null)return "";
   switch(name){
    case "cheers":case "cargo_fluvial":case "cargo_lod":
    case "passager":case "passager_lod":case "plaisance":case "plaisance_lod":
    case "voilier":case "voilier_lod":case "peche":case "peche_lod":
    case "militaire":case "militaire_lod":case "remorqueur":case "remorqueur_lod":case "service":case "service_lod":case "drague":case "drague_lod":case "catamaran":case "catamaran_lod":case "citerne":case "citerne_lod":case "pousseur":case "pousseur_lod":case "croisiere":case "croisiere_lod":case "secours":case "secours_lod":case "bac":case "bac_lod":break;
    default:return "";
   }
   try(InputStream in=getAssets().open("models/"+name+".glb");ByteArrayOutputStream out=new ByteArrayOutputStream()){
    byte[] buffer=new byte[16384];int n;while((n=in.read(buffer))!=-1)out.write(buffer,0,n);
    return Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
   }catch(Exception ignored){return "";}
  }
  @JavascriptInterface public void watchConfigure(String json){try{JSONObject o=new JSONObject(json);WatchService.prefs(MainActivity.this).edit().putString("config",o.toString()).apply();DailyWaterSampler.fix(o.optJSONObject("fix"));}catch(Exception ignored){}}
  @JavascriptInterface public void watchGpsFix(String json){try{DailyWaterSampler.fix(new JSONObject(json));}catch(Exception ignored){}}
  @JavascriptInterface public String watchFix(){return WatchService.prefs(MainActivity.this).getString("fix","null");}
  @JavascriptInterface public String watchReplay(){return WatchService.prefs(MainActivity.this).getString("events","[]");}
  @JavascriptInterface public boolean watchPendingAlert(){boolean pending=WatchService.prefs(MainActivity.this).getBoolean("redPending",false);WatchService.prefs(MainActivity.this).edit().putBoolean("redPending",false).apply();return pending;}
  @JavascriptInterface public boolean watchStopped(){return WatchService.prefs(MainActivity.this).getBoolean("stoppedByUser",false);}
  @JavascriptInterface public void watchAllow(){WatchService.prefs(MainActivity.this).edit().putBoolean("allowed",true).putBoolean("stoppedByUser",false).apply();}

  @JavascriptInterface public void sonarPhoneReady(){runOnUiThread(()->{if(sonarPhone==null)sonarPhone=WatchService.takeSonar();if(sonarPhone==null)sonarPhone=new SonarPhoneLink(MainActivity.this,null);sonarPhone.listener(value->{if(!isDestroyed())js("nauticSonarPhoneEvent",value);});sonarPhone.snapshot();if(phoneActivityResumed)DailyWaterSampler.foreground(MainActivity.this,sonarPhone);});}
  @JavascriptInterface public void sonarPhoneOptions(String options){runOnUiThread(()->{if(sonarPhone!=null)sonarPhone.options(options);});}
  @JavascriptInterface public void requestNetworkDiagnostic(){
   new Thread(()->{String snapshot=NetworkDiagnostic.snapshot(getApplicationContext());if(!isDestroyed())js("nauticNetworkDiagnostic",snapshot);},"cheersboat-network-diagnostic").start();
  }
  @JavascriptInterface public String dailyWaterStatus(){return DailyWaterSampler.status(MainActivity.this);}
  @JavascriptInterface public boolean dailyWaterActive(){return DailyWaterSampler.active();}
  @JavascriptInterface public void publishPendingWater(){DailyWaterSampler.publishPendingNow(MainActivity.this);}
  @JavascriptInterface public void cancelDailyWaterForNavigation(){DailyWaterSampler.cancelForNavigation(MainActivity.this);}
  @JavascriptInterface public String dailyWaterProtectionInfo(){return DailyWaterSampler.protectionInfo(MainActivity.this);}
  @JavascriptInterface public int dailyWaterMeasuredSeconds(){return DailyWaterSampler.measuredSeconds();}
  @JavascriptInterface public String dailyWaterPermissions(){
   try{
    android.app.NotificationManager nm=getSystemService(android.app.NotificationManager.class);
    boolean notices=nm!=null&&(android.os.Build.VERSION.SDK_INT<24||nm.areNotificationsEnabled());
    if(notices&&android.os.Build.VERSION.SDK_INT>=26){android.app.NotificationChannel channel=nm.getNotificationChannel("nautic_water_daily");if(channel!=null&&channel.getImportance()==android.app.NotificationManager.IMPORTANCE_NONE)notices=false;}
    return new JSONObject().put("exact",WaterDailyReceiver.exactAllowed(MainActivity.this)).put("notifications",notices).toString();
   }catch(Exception e){return "{}";}
  }
  @JavascriptInterface public void dailyWaterAlarmPermission(){runOnUiThread(()->{
   if(android.os.Build.VERSION.SDK_INT<31||WaterDailyReceiver.exactAllowed(MainActivity.this))return;
   try{startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));}
   catch(ActivityNotFoundException e){startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));}
  });}
  @JavascriptInterface public void dailyWaterNotificationPermission(){runOnUiThread(()->{
   if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
    android.content.SharedPreferences asked=getSharedPreferences("nautic_daily_water",MODE_PRIVATE);
    if(!asked.getBoolean("askedNotifications",false)||shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)){
     asked.edit().putBoolean("askedNotifications",true).apply();
     requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},106);return;
    }
   }
   Intent settings=new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName()));
   if(android.os.Build.VERSION.SDK_INT>=26){
    android.app.NotificationManager nm=getSystemService(android.app.NotificationManager.class);
    android.app.NotificationChannel channel=nm==null?null:nm.getNotificationChannel("nautic_water_daily");
    if(nm!=null&&nm.areNotificationsEnabled()&&channel!=null&&channel.getImportance()==android.app.NotificationManager.IMPORTANCE_NONE)
     settings=new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()).putExtra(Settings.EXTRA_CHANNEL_ID,"nautic_water_daily");
    else settings=new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName());
   }
   try{startActivity(settings);}catch(ActivityNotFoundException unavailable){startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));}
  });}

  @JavascriptInterface public boolean sonarDualWifiShouldOffer(){return DualWifiSonar.shouldOffer(MainActivity.this);}
  @JavascriptInterface public boolean sonarDualWifiSupported(){return DualWifiSonar.supported(MainActivity.this);}
  @JavascriptInterface public String sonarDualWifiStatus(){return DualWifiSonar.status();}
  @JavascriptInterface public void openSonarDualWifi(){runOnUiThread(()->showSonarDualWifi());}
  @JavascriptInterface public void cancelSonarDualWifi(){runOnUiThread(()->{DualWifiSonar.release();js("nauticSonarDualWifiResult","CANCEL");});}
  @JavascriptInterface public boolean sonarPhoneWifiAvailable(){return SonarPhoneLink.compatibleWifiAvailable(MainActivity.this);}
  @JavascriptInterface public boolean sonarPhoneResponseRecognized(){SonarPhoneLink link=sonarPhone;return link!=null&&link.responseRecognized();}
  @JavascriptInterface public void sonarPhoneConnect(boolean enabled,int beam){runOnUiThread(()->{if(sonarPhone!=null)sonarPhone.configure(enabled,beam);});}
  @JavascriptInterface public void composeSondeurMail(String recipient, String subject, String body, double x, double y, double width, double height, double scale) {
   runOnUiThread(() -> captureSondeurMap(recipient, subject, body, x, y, width, height, scale));
  }
  @JavascriptInterface public void setSavMarkers(String json){runOnUiThread(()->updateSavMarkers(json));}
  @JavascriptInterface public void setSavSelectionActive(boolean active,boolean dashboard){runOnUiThread(()->setSavMode(active,dashboard));}
  @JavascriptInterface public void readCatalogueExplanation(String title,String explanation){runOnUiThread(()->SavFeedback.readExplanation(MainActivity.this,title,explanation));}
  @JavascriptInterface public void openSavFeedback(int number,String key,String description){runOnUiThread(()->SavFeedback.show(MainActivity.this,number,key,description,null));}
  @JavascriptInterface public void showLocatedObject(int number,double x,double y,double cssWidth){runOnUiThread(()->showLocatedObjectBadge(number,x,y,cssWidth));}
  @JavascriptInterface public void hideLocatedObject(){runOnUiThread(()->clearLocatedObject());}
  @JavascriptInterface public void objectLocationMessage(String message){toast(message);}
  @JavascriptInterface public void locateNativeObject(String id){runOnUiThread(()->{
   if("nativeNotesCarry".equals(id)){
    dashboardVisible=false;if(dashboardCameras!=null){dashboardCameras.close();dashboardCameras=null;}notesPad.show(false,true);
   }else if("batteryIndicator".equals(id)&&batteryGauge!=null&&batteryGauge.isShown()){
    int[] at=new int[2],base=new int[2];batteryGauge.getLocationOnScreen(at);dashboardLayer.getLocationOnScreen(base);
    showLocatedObjectBadge(12,at[0]-base[0]-40*getResources().getDisplayMetrics().density,at[1]-base[1],web.getWidth());
   }else toast("Objet indisponible dans la situation actuelle.");
  });}
  @JavascriptInterface public void openSavIndex(String json){runOnUiThread(()->{
   try{
    if(isFinishing()||isDestroyed())return;clearSavMode();
    JSONArray rows=new JSONArray(json);
    java.util.LinkedHashMap<String,JSONObject> entries=new java.util.LinkedHashMap<>();
    for(int i=0;i<rows.length();i++){
     JSONObject row=rows.getJSONObject(i);
     entries.put(row.getInt("number")+" · "+row.optString("name",row.getString("description")),row);
    }
    LinearLayout page=new LinearLayout(MainActivity.this);page.setOrientation(LinearLayout.VERTICAL);
    EditText search=new EditText(MainActivity.this);search.setSingleLine(true);search.setHint(NauticLanguage.text(MainActivity.this,"Numéro ou fonction","Number or function","Nummer of functie"));
    page.addView(search,new LinearLayout.LayoutParams(-1,-2));
    ListView list=new ListView(MainActivity.this);
    ArrayAdapter<String> adapter=new ArrayAdapter<>(MainActivity.this,android.R.layout.simple_list_item_1,new java.util.ArrayList<>(entries.keySet()));
    list.setAdapter(adapter);page.addView(list,new LinearLayout.LayoutParams(-1,0,1));
    AlertDialog index=new AlertDialog.Builder(MainActivity.this).setTitle(NauticLanguage.text(MainActivity.this,"Liste des fonctions SAV","Support function list","Lijst met supportfuncties")).setView(page).setNegativeButton(NauticLanguage.text(MainActivity.this,"Fermer","Close","Sluiten"),null).create();
    search.addTextChangedListener(new android.text.TextWatcher(){
     public void beforeTextChanged(CharSequence s,int start,int count,int after){}
     public void onTextChanged(CharSequence s,int start,int before,int count){adapter.getFilter().filter(s);}
     public void afterTextChanged(android.text.Editable e){}
    });
    list.setOnItemClickListener((parent,view,position,id)->{
     JSONObject row=entries.get(adapter.getItem(position));if(row==null)return;
     index.dismiss();js("nauticLocateObject",row.optString("id"));
    });
    index.show();if(index.getWindow()!=null){index.getWindow().setLayout(-1,Math.min(getResources().getDisplayMetrics().heightPixels*4/5,Math.round(600*getResources().getDisplayMetrics().density)));index.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE|WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN);}
   }catch(Exception e){toast("Liste SAV indisponible");}
  });}
  @JavascriptInterface public void captureSavFeedback(int number,String key,String description){runOnUiThread(()->beginSavFeedback(number,key,description));}
  @JavascriptInterface public void openNotes(){runOnUiThread(()->{dashboardVisible=false;if(dashboardCameras!=null){dashboardCameras.close();dashboardCameras=null;}notesPad.show(savSelectionActive);});}
  @JavascriptInterface public void animationPriority(boolean active){runOnUiThread(()->{dashboardAnimationPriority=active;if(dashboardCameras!=null)dashboardCameras.priorityForAnimation(active);});}
  @JavascriptInterface public void mapInteraction(boolean active){runOnUiThread(()->{mapManipulating=active;if(dashboardCameras!=null)dashboardCameras.pauseForMap(active);});}
  @JavascriptInterface public void tidalWaterways(int request,double lat,double lon,boolean loire){
   if(!Double.isFinite(lat)||!Double.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return;
   // A coarse cell centre only: no exact GPS transmitted. Respect existing shared Overpass backoff.
   String area="(around:3500,"+Math.round(lat*100.0)/100.0+","+Math.round(lon*100.0)/100.0+")";
   String query="[out:json][timeout:18];(way[waterway][tidal=yes]"+area+";way[waterway=tidal_channel]"+area+";"+(loire?"way[waterway=river][name~\"Loire\",i]"+area+";":"")+");out body geom;";
   new Thread(()->{try{JSONObject result=new JSONObject().put("request",request);try{result.put("elements",NauticSigns.lookupQuery(query));}catch(Exception ignored){}if(!isDestroyed())js("nauticTidalWaterwaysResult",result.toString());}catch(Exception ignored){}},"nautic-tidal-waterways").start();
  }
  @JavascriptInterface public void coastalTide(int request,String port){
   new Thread(()->{try{if(!isDestroyed()){JSONObject data=TidalCurrentData.coastal(request,port);if(!isDestroyed())js("nauticCoastalTideResult",data.toString());}}catch(Exception ignored){}},"nautic-coastal-tide").start();
  }
  @JavascriptInterface public void tidalCurrentNantes(int request,boolean includeTides){
   new Thread(()->{try{if(!isDestroyed()){JSONObject data=TidalCurrentData.load(request,includeTides);if(!isDestroyed())js("nauticTidalCurrentResult",data.toString());}}catch(Exception ignored){}},"nautic-tidal-current").start();
  }
  @JavascriptInterface public void searchMapCity(String name,int request){
   new Thread(()->{
    org.json.JSONObject result=new org.json.JSONObject();
    try{
     result.put("request",request);
     // The complete compact postal reference lives in the APK; only unknown
     // names or a missing asset fall back to the existing online search.
     LocalCityCatalogue.Result local=null;
     try{local=LocalCityCatalogue.search(getAssets().open(LocalCityCatalogue.ASSET),name);}catch(Exception ignored){}
     if(local!=null&&!local.cities.isEmpty()){
      org.json.JSONArray cities=new org.json.JSONArray();
      for(LocalCityCatalogue.City city:local.cities)cities.put(new org.json.JSONObject().put("nom",city.name).put("codeDepartement",city.department).put("centre",new org.json.JSONObject().put("coordinates",new org.json.JSONArray().put(city.lon).put(city.lat))));
      result.put("cities",cities).put("local",true).put("catalogDate",local.date);
     }else{
      try{result.put("cities",new org.json.JSONArray(NauticNotices.searchCity(name)));}
      catch(Exception e){if(local!=null)result.put("cities",new org.json.JSONArray()).put("local",true).put("catalogDate",local.date);else result.put("failed",true);}
     }
     if(!isDestroyed())js("nauticCitySearchResult",result.toString());
    }catch(org.json.JSONException ignored){}
   },"nautic-map-city").start();
  }
  @JavascriptInterface public void navigationDataStats(){
   new Thread(()->{
    try{if(!isDestroyed())js("nauticNavigationStats",NavigationStore.get(MainActivity.this).stats().toString());}
    catch(Exception error){if(!isDestroyed())js("nauticNavigationStats","{}");}
   },"nautic-data-counter").start();
  }
  @JavascriptInterface public void importNavigationMemory(String regions){
   new Thread(()->{
    try{
     if(regions!=null&&regions.length()<8000000)NavigationStore.get(MainActivity.this).importRegions(new org.json.JSONArray(regions));
     navigationDataStats();
    }catch(Exception ignored){}
   },"nautic-import-memory").start();
  }
  @JavascriptInterface public String readNavigationTile(String key){
   try{org.json.JSONObject entry=NavigationStore.get(MainActivity.this).read(key);return entry==null?"":entry.toString();}
   catch(Exception error){return "";}
  }
  @JavascriptInterface public void syncNavigationTile(int request,String key,String query,boolean force){
   new Thread(()->{
    try{
     org.json.JSONObject result=new org.json.JSONObject().put("request",request);
     try{
      if(!key.matches("(?:fr|pk)-[0-9]+-[0-9]+"))throw new java.io.IOException("zone invalide");
      android.content.SharedPreferences syncPrefs=getSharedPreferences("nautic_settings",MODE_PRIVATE);
      NauticSigns.retryAt=Math.max(NauticSigns.retryAt,syncPrefs.getLong("nautic-data-retry-at",0));
      NavigationStore store=NavigationStore.get(MainActivity.this);
      org.json.JSONObject entry=store.read(key);long now=System.currentTimeMillis();String source="locale";
      if(force||entry==null||!entry.optBoolean("complete",true)||now-entry.optLong("updated",0)>7L*86400000){
       String base=getSharedPreferences("nautic_settings",MODE_PRIVATE).getString("nautic-data-base-url","");
       org.json.JSONObject shared=null;
       try{shared=NavigationStore.shared(base,key);}catch(Exception ignored){}
       if(shared!=null&&now-shared.optLong("updated",0)<=7L*86400000){entry=shared;source="base réseau";}
       else{entry=new org.json.JSONObject().put("id",key).put("updated",now).put("complete",true).put("elements",NauticSigns.lookupQuery(query));source="recherche externe";}
       store.save(key,entry);
      }
      result.put("entry",entry).put("source",source);
      syncPrefs.edit().putLong("nautic-data-retry-at",NauticSigns.retryAt).apply();
     }catch(Exception error){
      getSharedPreferences("nautic_settings",MODE_PRIVATE).edit().putLong("nautic-data-retry-at",NauticSigns.retryAt).apply();
      result.put("retryAt",NauticSigns.retryAt).put("error",error.getMessage()==null?"mise à jour interrompue":error.getMessage());
     }
     if(!isDestroyed())js("nauticNavigationTileResult",result.toString());
    }catch(org.json.JSONException ignored){}
   },"nautic-local-data").start();
  }
  @JavascriptInterface public void searchMapWorks(int request,String query){
   new Thread(()->{
    try{
     org.json.JSONObject result=new org.json.JSONObject().put("request",request);
     try{result.put("elements",NauticSigns.lookupQuery(query));}
     catch(java.io.IOException error){result.put("error",error.getMessage()).put("retryAt",NauticSigns.retryAt);}
     if(!isDestroyed())js("nauticMapWorksResult",result.toString());
    }catch(org.json.JSONException ignored){}
   },"nautic-map-works").start();
  }
  @JavascriptInterface public void searchMapBakeries(int request,double lat,double lon){searchMapShops(request,lat,lon,1000,true,false);}
  @JavascriptInterface public void searchMapShops(int request,double lat,double lon,int radius,boolean bakeries,boolean food){searchMapServices(request,lat,lon,radius,bakeries,food,"");}
  @JavascriptInterface public void searchMapServices(int request,double lat,double lon,int radius,boolean bakeries,boolean food,String extras){
   new Thread(()->{
    try{
     org.json.JSONObject result=new org.json.JSONObject().put("request",request);
     try{
      org.json.JSONArray found=NauticSigns.lookupNearbyServices(lat,lon,radius,bakeries,food,extras);result.put("elements",found);OperationLog.add(MainActivity.this,975,"BAKERY_OK",String.valueOf(found.length()));
     }catch(java.io.IOException error){result.put("error",error.getMessage()).put("retryAt",NauticSigns.shopsRetryAt());OperationLog.add(MainActivity.this,975,"BAKERY_FAIL",error.getMessage());}
     if(!isDestroyed())js("nauticBakeriesResult",result.toString());
    }catch(org.json.JSONException ignored){}
   },"nautic-bakeries").start();
  }
  @JavascriptInterface public void shopProximityNotice(String message){runOnUiThread(()->{
   if(message==null||message.isEmpty()||!dashboardVisible||isFinishing()||isDestroyed())return;
   try{
    android.app.NotificationManager nm=getSystemService(android.app.NotificationManager.class);if(nm==null)return;
    String channel="nautic_shop_proximity";
    if(android.os.Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new android.app.NotificationChannel(channel,"Services à proximité",android.app.NotificationManager.IMPORTANCE_DEFAULT));
    android.app.PendingIntent open=android.app.PendingIntent.getActivity(MainActivity.this,1466,new Intent(MainActivity.this,MainActivity.class),android.app.PendingIntent.FLAG_UPDATE_CURRENT|android.app.PendingIntent.FLAG_IMMUTABLE);
    android.app.Notification.Builder b=android.os.Build.VERSION.SDK_INT>=26?new android.app.Notification.Builder(MainActivity.this,channel):new android.app.Notification.Builder(MainActivity.this);
    String text=message.length()>400?message.substring(0,400):message;
    nm.notify(1466,b.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("Services à proximité").setContentText(text).setStyle(new android.app.Notification.BigTextStyle().bigText(text)).setContentIntent(open).setAutoCancel(true).build());
   }catch(Exception ignored){}
  });}
  @JavascriptInterface public void searchMapSigns(int request,double south,double west,double north,double east){
   new Thread(()->{
    try{
     org.json.JSONObject result=new org.json.JSONObject().put("request",request);
     try{result.put("elements",NauticSigns.lookup(south,west,north,east));}
     catch(java.io.IOException error){result.put("error",error.getMessage()).put("retryAt",NauticSigns.retryAt);}
     if(!isDestroyed())js("nauticMapSignsResult",result.toString());
    }catch(org.json.JSONException ignored){}
   },"nautic-map-signs").start();
  }
  // Permanent, static sign cells share the navigation SQLite store, not WebView storage.
  @JavascriptInterface public void searchMapSignTile(int request,String key,double south,double west,double north,double east,boolean force){
   new Thread(()->{
    try{
     org.json.JSONObject result=new org.json.JSONObject().put("request",request);
     try{
      if(!key.matches("sign-[0-9]+-[0-9]+")||north-south>.051||east-west>.076)throw new java.io.IOException("zone invalide");
      android.content.SharedPreferences syncPrefs=getSharedPreferences("nautic_settings",MODE_PRIVATE);
      NauticSigns.retryAt=Math.max(NauticSigns.retryAt,syncPrefs.getLong("nautic-data-retry-at",0));
      NavigationStore store=NavigationStore.get(MainActivity.this);
      org.json.JSONObject entry=store.read(key);
      if(force||entry==null||!entry.optBoolean("complete",false)){
       org.json.JSONArray elements=NauticSigns.lookup(south,west,north,east);
       entry=new org.json.JSONObject().put("id",key).put("updated",System.currentTimeMillis()).put("complete",true).put("elements",elements);
       store.save(key,entry);
      }
      result.put("elements",entry.getJSONArray("elements")).put("updated",entry.getLong("updated"));
     }catch(Exception error){result.put("error",error.getMessage()==null?"enregistrement local impossible":error.getMessage()).put("retryAt",NauticSigns.retryAt);}
     getSharedPreferences("nautic_settings",MODE_PRIVATE).edit().putLong("nautic-data-retry-at",NauticSigns.retryAt).apply();
     if(!isDestroyed())js("nauticMapSignsResult",result.toString());
    }catch(org.json.JSONException ignored){}
   },"nautic-sign-tile").start();
  }
  @JavascriptInterface public void checkRouteImpacts(String routes){
   new Thread(()->{
    try{if(!isDestroyed())js("nauticRouteImpacts",NauticNotices.lookupImpacts(routes));}
    catch(Exception e){if(!isDestroyed())js("nauticRouteImpacts","");}
   },"nautic-euris-impacts").start();
  }
  @JavascriptInterface public void checkNavigationNotices(){
   new Thread(()->{
    try{if(!isDestroyed())js("nauticNavigationNotices",NauticNotices.lookup());}
    catch(Exception e){if(!isDestroyed())js("nauticNavigationNotices","");}
   },"nautic-vnf-notices").start();
  }
  @JavascriptInterface public void dashboardOpacity(float value,float base){runOnUiThread(()->{
   if(dashboardCameras!=null)dashboardCameras.setDashboardOpacity(value,base);
  });}
  @JavascriptInterface public String timerPerformanceSample(boolean reset){return timerPerformance==null?"{}":timerPerformance.sample(reset);}
  @JavascriptInterface public void timerPerformanceResult(String result){runOnUiThread(()->{
   if(!isFinishing()&&!isDestroyed())new AlertDialog.Builder(MainActivity.this).setTitle(NauticLanguage.text(MainActivity.this,"Mesure des effets du timer")).setMessage(result).setPositiveButton(NauticLanguage.text(MainActivity.this,"Fermer"),null).show();
  });}
  @JavascriptInterface public void communityShareStart(String profile){runOnUiThread(()->{if(!phoneActivityResumed||isFinishing()||isDestroyed()){js("nauticCommunityStartResult","Diffusion indisponible");return;}js("nauticCommunityStartResult",CommunityShareService.start(MainActivity.this,profile));});}
  @JavascriptInterface public String communityShareState(){return CommunityShareService.snapshot();}
  @JavascriptInterface public void communityNotificationSettings(){runOnUiThread(()->{try{Intent i=new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName());if(android.os.Build.VERSION.SDK_INT>=26)startActivity(i);else startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,android.net.Uri.parse("package:"+getPackageName())));}catch(Exception ignored){}});}
  @JavascriptInterface public void communityShareStop(){runOnUiThread(()->CommunityShareService.stop(MainActivity.this));}
  @JavascriptInterface public void logOperation(int object,String code,String detail){
   if((object==42||object==44||object==46)&&code.matches("ALERT|SKIP|SELECT|WAIT|SEND"))OperationLog.add(MainActivity.this,object,code,detail);
  }
  @JavascriptInterface public void openOperationLog(){runOnUiThread(()->OperationLog.open(MainActivity.this));}
  @JavascriptInterface public void speakRaceComment(String race,String id,String message,String lang){runOnUiThread(()->{if(!dashboardVisible||isFinishing()||isDestroyed())return;if(raceCommentary==null)raceCommentary=new RaceCommentary(MainActivity.this);raceCommentary.say(race,id,message,lang,()->dashboardVisible&&!isFinishing()&&!isDestroyed());});}
  @JavascriptInterface public void stopRaceComment(){runOnUiThread(()->{if(raceCommentary!=null)raceCommentary.stop();});}
  @JavascriptInterface public void aisSafetyAttention(){runOnUiThread(()->{if(raceCommentary!=null)raceCommentary.stop();});if(dashboardVisible&&!isFinishing()&&!isDestroyed())CameraAlertSounds.playIfIdle(MainActivity.this,"44");}
  @JavascriptInterface public void aisMovementAttention(){if(dashboardVisible&&!isFinishing()&&!isDestroyed())AisMovementSound.play(MainActivity.this);}
  @JavascriptInterface public void commandSound(){interactionSound("click");}
  @JavascriptInterface public void gestureSound(String kind){interactionSound(kind);}
  @JavascriptInterface public void dashboardPreviews(String json){runOnUiThread(()->{
   if(mapManipulating||!dashboardVisible||(notesPad!=null&&notesPad.isShowing())){OperationLog.deferred(MainActivity.this,json,mapManipulating?"MAP":!dashboardVisible?"PAUSE":"NOTES");return;}if(dashboardCameras==null){dashboardCameras=new DashboardCameras(MainActivity.this,dashboardLayer);dashboardCameras.priorityForAnimation(dashboardAnimationPriority);}dashboardCameras.update(json);
  });}
  @JavascriptInterface public void openRemoteTwin(){runOnUiThread(()->RemoteTwinSettings.open(MainActivity.this));}
  @JavascriptInterface public void previewAlertSound(String sound){CameraAlertSounds.play(MainActivity.this,"42",sound);}
  @JavascriptInterface public String camera42Status(){return Camera42Access.status(MainActivity.this);}
  @JavascriptInterface public void toggleCamera42(){runOnUiThread(()->{
   try{
    String address=TrematageAccess.address(MainActivity.this,2);
    if(Camera42Access.prefs(MainActivity.this).getBoolean("active",false)||(dashboardCameras!=null&&dashboardCameras.hasLiveCamera42(address))){
     js("nauticCamera42Result",Camera42Access.toggle(MainActivity.this));return;
    }
    Intent request=new Intent(MainActivity.this,CameraActivity.class).putExtra("cameraIndex",2).putExtra("discover",true).putExtra("watchAfterVerify",true);
    startActivity(request);js("nauticCamera42Result","");
   }catch(Exception e){js("nauticCamera42Result",e.getMessage());}
  });}
  @JavascriptInterface public String trematageStatus(){try{
   return new org.json.JSONObject(TrematageAccess.status(MainActivity.this)).put("busy",trematageBusy.get()).toString();
  }catch(Exception e){return "{}";}}
  @JavascriptInterface public boolean hasLatestCameraVideo(){return DashboardRecording.latest(MainActivity.this)!=null;}
  @JavascriptInterface public void cameraCapture(String action){
   runOnUiThread(()->{if(dashboardVisible&&dashboardCameras!=null)dashboardCameras.captureAction(action);});
  }
  @JavascriptInterface public void openCameraOrientations(int index){
   if(index>=1&&index<=3)runOnUiThread(()->showCameraOrientations(index));
  }
  @JavascriptInterface public boolean trematageCameraConfigured(){try{return TrematageAccess.address(MainActivity.this,TrematageAccess.index(MainActivity.this)).startsWith("rtsp://");}catch(Exception e){return false;}}
  @JavascriptInterface public void toggleTrematage(){if(!trematageCameraConfigured()){runOnUiThread(()->{js("nauticTrematageResult","");discoverForCamera(TrematageAccess.index(MainActivity.this));});return;}runTrematage(false);}
  private void runTrematage(boolean recover){
   if(!trematageBusy.compareAndSet(false,true)){js("nauticTrematageResult","Une commande Trématage est déjà en cours");return;}
   OperationLog.add(MainActivity.this,44,"PTZ","REQ");
   dashboardCommands.execute(()->{
    try{String result=TrematageAccess.toggle(MainActivity.this,recover);OperationLog.add(MainActivity.this,44,"PTZ","OK");js("nauticTrematageResult",result);}
    catch(TrematageAccess.RecoveryRequired e){OperationLog.add(MainActivity.this,44,"PTZ","RECOVERY");
     js("nauticTrematageResult","Ancien état Trématage · retour BASE à confirmer");
     runOnUiThread(()->{if(!isFinishing()&&!isDestroyed())new AlertDialog.Builder(MainActivity.this)
       .setTitle(NauticLanguage.text(MainActivity.this,"44 · Récupérer Trématage")).setMessage(e.getMessage())
       .setPositiveButton(NauticLanguage.text(MainActivity.this,"620 · Retour BASE"),(dialog,which)->runTrematage(true))
       .setNegativeButton(NauticLanguage.text(MainActivity.this,"621 · Annuler"),null).show();});
    }catch(Exception e){OperationLog.add(MainActivity.this,44,"PTZ","FAIL "+e.getClass().getSimpleName());String message="Trématage impossible · "+(e.getMessage()==null?e.getClass().getSimpleName():e.getMessage());toast(message);js("nauticTrematageResult",message);}
    finally{trematageBusy.set(false);}
   });
  }
  @JavascriptInterface public void openTrematageCamera(){runOnUiThread(()->{try{
   int index=TrematageAccess.index(MainActivity.this);String address=TrematageAccess.address(MainActivity.this,index);
   if(!address.startsWith("rtsp://")){discoverForCamera(index);return;}
   Intent i=new Intent(MainActivity.this,CameraActivity.class);i.putExtra("url",address);i.putExtra("cameraIndex",index);i.putExtra("mobileOnly",true);i.putExtra("autoControls",true);startActivity(i);
  }catch(Exception e){toast("Caméra mobile indisponible");}});}
  // SharedPreferences est indépendant du stockage WebView (file://).
  // Only an existing local camera JPG, bounded thumbnail; no network or arbitrary path.
  @JavascriptInterface public String postcardVideoBegin(int km,int frames){return PostcardVideoStore.get(MainActivity.this).begin(km,frames);}
  @JavascriptInterface public boolean postcardVideoWrite(String id,int index,String data){return id!=null&&PostcardVideoStore.get(MainActivity.this).write(id,index,data);}
  @JavascriptInterface public boolean postcardVideoFinish(String id,String name,String scenario){return id!=null&&PostcardVideoStore.get(MainActivity.this).finish(id,name,scenario);}
  @JavascriptInterface public void postcardVideoAbort(String id){PostcardVideoStore.get(MainActivity.this).abort(id);}
  @JavascriptInterface public String postcardVideoStatus(){return PostcardVideoStore.get(MainActivity.this).state();}
  @JavascriptInterface public String postcardVideoList(){return PostcardVideoStore.get(MainActivity.this).list();}
  @JavascriptInterface public void postcardVideoOpen(String id){java.io.File f=PostcardVideoStore.get(MainActivity.this).file(id);if(f!=null&&f.isFile())runOnUiThread(()->startActivity(new Intent(MainActivity.this,PostcardVideoActivity.class).putExtra("id",id)));}
  @JavascriptInterface public void postcardDictate(){runOnUiThread(()->{
   try{Intent intent=new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);intent.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL,android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);intent.putExtra(android.speech.RecognizerIntent.EXTRA_PREFER_OFFLINE,true);startActivityForResult(intent,205);}
   catch(Exception e){toast(NauticLanguage.text(MainActivity.this,"Dictée indisponible"));}
  });}
  @JavascriptInterface public void logbookDictate(String token,String language,boolean allowStandard){runOnUiThread(()->{
   if(logbookSpeech==null)return;
   try{android.view.View focus=getCurrentFocus();if(focus!=null)((android.view.inputmethod.InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(focus.getWindowToken(),0);}catch(RuntimeException ignored){}
   logbookSpeech.start(token,language,allowStandard);
  });}
  @JavascriptInterface public void logbookDictationStop(String token){runOnUiThread(()->{if(logbookSpeech!=null)logbookSpeech.stop(token);});}
  @JavascriptInterface public void logbookDictationCancel(String token){runOnUiThread(()->{if(logbookSpeech!=null)logbookSpeech.cancel(token);});}
  @JavascriptInterface public String postcardSamplePhoto(String path){
   if(!"bateau.jpg".equals(path)&&!"mon-bateau/img/rencontre-au-port.jpg".equals(path))return "";
   try(InputStream in=getAssets().open(path)){Bitmap b=BitmapFactory.decodeStream(in);if(b==null)return "";int w=b.getWidth(),h=b.getHeight();float scale=Math.min(1f,360f/Math.max(w,h));Bitmap thumb=Bitmap.createScaledBitmap(b,Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),true);if(thumb!=b)b.recycle();ByteArrayOutputStream out=new ByteArrayOutputStream();thumb.compress(Bitmap.CompressFormat.JPEG,80,out);thumb.recycle();return "data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);}catch(Exception e){return "";}
  }
  @JavascriptInterface public String postcardFrameBegin(){
   if(postcardReplayCache==null)postcardReplayCache=new PostcardFrameCache(MainActivity.this);
   return postcardReplayCache.begin();
  }
  @JavascriptInterface public String postcardFrameWrite(String token,int index,String data){
   return postcardReplayCache==null?"":postcardReplayCache.write(token,index,data);
  }
  @JavascriptInterface public void postcardFrameEnd(String token){
   if(postcardReplayCache!=null)postcardReplayCache.end(token);
  }
  // Inventory only existing local captures; no file decoding, network or GPS lookup.
  @JavascriptInterface public String journalCaptureCounts(){
   JSONObject result=new JSONObject();
   try{
    java.text.SimpleDateFormat day=new java.text.SimpleDateFormat("yyyy-MM-dd",java.util.Locale.ROOT);
    java.util.regex.Pattern pattern=java.util.regex.Pattern.compile("(?:Nautic|CheersBoat)-([0-9]+)(?:-(?:fixe|mobile))?\\.(jpg|mp4)");
    for(java.io.File file:DashboardRecording.captures(MainActivity.this)){
     java.util.regex.Matcher m=pattern.matcher(file.getName());if(!m.matches())continue;
     long stamp;try{stamp=Long.parseLong(m.group(1));}catch(NumberFormatException e){continue;}
     if(stamp<946684800000L||stamp>System.currentTimeMillis()+86400000L)continue;
     String date=day.format(new java.util.Date(stamp)),kind="jpg".equals(m.group(2))?"photos":"videos";
     JSONObject row=result.optJSONObject(date);if(row==null){row=new JSONObject();result.put(date,row);}
     row.put(kind,row.optInt(kind)+1);
    }
    return result.toString();
   }catch(Exception e){return "";}
  }
  // Read only the chosen day, from the same whitelisted local captures.
  // A single worker and replacement queue prevent rapid page turns from
  // starting concurrent video decoders. No previews are fetched remotely.
  private volatile String journalPreviewToken="";
  private final java.util.concurrent.ThreadPoolExecutor journalPreviewWorker=new java.util.concurrent.ThreadPoolExecutor(0,1,15,java.util.concurrent.TimeUnit.SECONDS,new java.util.concurrent.ArrayBlockingQueue<Runnable>(1),new java.util.concurrent.ThreadPoolExecutor.DiscardOldestPolicy());
  @JavascriptInterface public void journalDayPreview(String token,String date,boolean gps,double lat1,double lon1,double lat2,double lon2){
   if(token==null||!token.matches("[0-9]{1,16}-[0-9]{1,10}")||date==null||!date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))return;
   journalPreviewToken=token;
   journalPreviewWorker.execute(()->{
    if(!token.equals(journalPreviewToken)||isDestroyed())return;
    JSONObject result=new JSONObject();try{
     result.put("token",token);org.json.JSONArray media=new org.json.JSONArray();result.put("media",media);
     if(gps)try{
      LocalCityCatalogue.City[] cities=LocalCityCatalogue.nearest(getAssets().open(LocalCityCatalogue.ASSET),lat1,lon1,lat2,lon2);
      if(cities[0]!=null)result.put("departure",cities[0].name);if(cities[1]!=null)result.put("arrival",cities[1].name);
     }catch(Exception ignored){}
     java.text.SimpleDateFormat day=new java.text.SimpleDateFormat("yyyy-MM-dd",java.util.Locale.ROOT);
     java.util.regex.Pattern pattern=java.util.regex.Pattern.compile("(?:Nautic|CheersBoat)-([0-9]+)(?:-(?:fixe|mobile))?\\.(jpg|mp4)");
     int photos=0,videos=0;
     for(java.io.File file:DashboardRecording.captures(MainActivity.this)){
      if(!token.equals(journalPreviewToken)||isDestroyed())return;
      java.util.regex.Matcher m=pattern.matcher(file.getName());if(!m.matches())continue;
      long stamp;try{stamp=Long.parseLong(m.group(1));}catch(NumberFormatException e){continue;}
      if(!date.equals(day.format(new java.util.Date(stamp))))continue;
      boolean video="mp4".equals(m.group(2));if(video?videos>=3:photos>=3)continue;
      if(video)videos++;else photos++;String image=journalThumbnail(file,video);
      if(!image.isEmpty())media.put(new JSONObject().put("kind",video?"video":"photo").put("image",image));
      if(photos>=3&&videos>=3)break;
     }
     if(token.equals(journalPreviewToken)&&!isDestroyed())js("nauticJournalDayPreview",result.toString());
    }catch(Exception ignored){}
   });
  }
  private String journalThumbnail(java.io.File file,boolean video){
   Bitmap bitmap=null,small=null;try{
    if(video){bitmap=android.media.ThumbnailUtils.createVideoThumbnail(file.getAbsolutePath(),android.provider.MediaStore.Video.Thumbnails.MINI_KIND);}
    else{BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;BitmapFactory.decodeFile(file.getAbsolutePath(),bounds);
     if(bounds.outWidth<=0||bounds.outHeight<=0)return "";
     BitmapFactory.Options opts=new BitmapFactory.Options();opts.inSampleSize=Math.max(1,Integer.highestOneBit(Math.max(bounds.outWidth,bounds.outHeight)/128));bitmap=BitmapFactory.decodeFile(file.getAbsolutePath(),opts);
    }
    if(bitmap==null)return "";int w=bitmap.getWidth(),h=bitmap.getHeight();float scale=Math.min(1f,128f/Math.max(w,h));
    small=Bitmap.createScaledBitmap(bitmap,Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),true);
    java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();if(!small.compress(Bitmap.CompressFormat.JPEG,65,out))return "";
    return "data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
   }catch(Exception e){return "";}finally{if(small!=null&&small!=bitmap)small.recycle();if(bitmap!=null)bitmap.recycle();}
  }
  @JavascriptInterface public String postcardPhotoThumbnail(String name){
   if(name==null||!name.matches("CheersBoat-[0-9]+-(fixe|mobile)\\.jpg"))return "";
   java.io.File file=DashboardRecording.findCapture(MainActivity.this,name);
   if(file==null)return "";
   Bitmap bitmap=null;
   try{
    BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;BitmapFactory.decodeFile(file.getAbsolutePath(),bounds);
    if(bounds.outWidth<=0||bounds.outHeight<=0)return "";
    BitmapFactory.Options opts=new BitmapFactory.Options();opts.inSampleSize=Math.max(1,Integer.highestOneBit(Math.max(bounds.outWidth,bounds.outHeight)/480));
    bitmap=BitmapFactory.decodeFile(file.getAbsolutePath(),opts);if(bitmap==null)return "";
    java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();if(!bitmap.compress(Bitmap.CompressFormat.JPEG,72,out))return "";
    return "data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
   }catch(Exception e){return "";}finally{if(bitmap!=null)bitmap.recycle();}
  }
  @JavascriptInterface public String readSetting(String key){
   return getSharedPreferences("nautic_settings",MODE_PRIVATE).getString(key,"");
  }
  @JavascriptInterface public boolean writeSetting(String key,String value){
   boolean saved=getSharedPreferences("nautic_settings",MODE_PRIVATE).edit().putString(key,value).commit();
   if(saved&&"nautic-extensions".equals(key)){DailyWaterSampler.settingsChanged();ResourceMonitor.settingsChanged();}
   return saved;
  }
  @JavascriptInterface public void requestResourceReport(int request){ResourceMonitor.report(MainActivity.this,request,value->runOnUiThread(()->{if(!isDestroyed()&&web!=null)js("nauticResourceReport",value);}));}
  @JavascriptInterface public void resourceReportShown(){ResourceMonitor.shown(MainActivity.this);}
  @JavascriptInterface public String versionName(){
   try{return getPackageManager().getPackageInfo(getPackageName(),0).versionName;}
   catch(Exception e){return "?";}
  }
  @JavascriptInterface public void inviteFriend(){runOnUiThread(()->{
   String subject="CheersBoat — et si on naviguait ensemble ?";
   String body="Bonjour !\n\nJe te fais découvrir CheersBoat, un compagnon de navigation fluviale et maritime pour Android.\n\n"
      +"• Cartes, position GPS et itinéraires : prépare tes escales.\n"
      +"• AIS et partage de position communautaire (ne remplacent pas la veille ni l’AIS VHF).\n"
      +"• Caméras et sondeur compatibles : garde un œil sur le bateau et la profondeur.\n"
      +"• Météo, journal de bord, suivi de régates et commerces proches.\n\n"
      +"Téléchargement de la version Android signée :\nhttps://github.com/LyonAiles/CheersBoat-/releases/latest/download/app-release.apk\n\n"
      +"Installation : ouvre ce lien officiel, télécharge le fichier APK puis ouvre-le. Android peut demander d’autoriser cette source d’installation car l’application n’est pas distribuée par Google Play. Ne l’autorise que pour cette installation si tu fais confiance à la source, puis retire cette autorisation. Ne désactive pas Play Protect ; en cas d’alerte de sécurité ou de blocage, n’installe pas le fichier.\n\n"
      +"À bientôt sur l’eau !\nCheersBoat";
   java.util.ArrayList<Uri> photos=new java.util.ArrayList<>();
   try{
    java.io.File dir=new java.io.File(getCacheDir(),"invite-photos");
    if(!dir.isDirectory()&&!dir.mkdirs())throw new java.io.IOException();
    String[] assets={"voile-turquoise.jpg","sondeur-eau.jpg"};
    for(String name:assets){
     java.io.File file=new java.io.File(dir,name);
     try(InputStream in=getAssets().open(name);java.io.FileOutputStream out=new java.io.FileOutputStream(file)){
      byte[] buffer=new byte[8192];int count;while((count=in.read(buffer))!=-1)out.write(buffer,0,count);
     }
     photos.add(androidx.core.content.FileProvider.getUriForFile(MainActivity.this,getPackageName()+".sondeur-files",file));
    }
   }catch(Exception ignored){photos.clear();}
   try{
    Intent intent=new Intent(photos.isEmpty()?Intent.ACTION_SEND:Intent.ACTION_SEND_MULTIPLE);
    intent.setType("message/rfc822");intent.putExtra(Intent.EXTRA_SUBJECT,subject);
    intent.putExtra(Intent.EXTRA_TEXT,body+(photos.isEmpty()?"":"\n\nPhotos d’illustration."));
    if(!photos.isEmpty()){
     intent.putParcelableArrayListExtra(Intent.EXTRA_STREAM,photos);
     android.content.ClipData clip=android.content.ClipData.newRawUri("Illustrations CheersBoat",photos.get(0));
     for(int n=1;n<photos.size();n++)clip.addItem(new android.content.ClipData.Item(photos.get(n)));
     intent.setClipData(clip);intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    }
    startActivity(Intent.createChooser(intent,"Proposer CheersBoat à un ami"));
   }catch(Exception e){toast("Aucune application de messagerie disponible");}
  });}
  @JavascriptInterface public void minimizeApp(){runOnUiThread(()->moveTaskToBack(true));}
  @JavascriptInterface public boolean phoneRoleActive(){
   try{android.telecom.TelecomManager t=getSystemService(android.telecom.TelecomManager.class);return t!=null&&getPackageName().equals(t.getDefaultDialerPackage());}catch(Exception e){return false;}
  }
  @JavascriptInterface public void requestPhoneRole(){runOnUiThread(()->{
   try{
    if(phoneRoleActive()){startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS));return;}
    if(android.os.Build.VERSION.SDK_INT>=29){android.app.role.RoleManager roles=getSystemService(android.app.role.RoleManager.class);if(roles==null||!roles.isRoleAvailable(android.app.role.RoleManager.ROLE_DIALER))throw new IllegalStateException();startActivityForResult(roles.createRequestRoleIntent(android.app.role.RoleManager.ROLE_DIALER),412);}
    else{Intent change=new Intent(android.telecom.TelecomManager.ACTION_CHANGE_DEFAULT_DIALER);change.putExtra(android.telecom.TelecomManager.EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME,getPackageName());startActivityForResult(change,412);}
   }catch(Exception e){toast("Application téléphonique indisponible");}
  });}
  @JavascriptInterface public boolean phoneVoiceEnabled(){return PhoneVoiceController.enabled(MainActivity.this);}
  @JavascriptInterface public String phoneVoiceStatus(){return phoneVoice==null?"":NauticLanguage.text(MainActivity.this,phoneVoice.status());}
  @JavascriptInterface public void setPhoneVoiceEnabled(boolean enabled){runOnUiThread(()->{if(phoneVoice!=null)phoneVoice.enable(enabled);});}
  @JavascriptInterface public void dashboardPhoneReady(){runOnUiThread(()->{
   if(phoneVoice!=null)voiceState(PhoneVoiceController.enabled(MainActivity.this),phoneVoice.status());
   if(!phoneObserverAttached){phoneObserverAttached=true;NauticInCallService.subscribe(phoneObserver);}else refreshDashboardPhone();
   NauticInCallService.dashboardForeground(phoneActivityResumed);
  });}
  @JavascriptInterface public void dashboardPhoneAction(int id,String action){runOnUiThread(()->{
   NauticInCallService service=NauticInCallService.instance();if(service!=null)service.dashboardCommand(id,action);refreshDashboardPhone();
  });}
  // The SOS test setting has no effect on regular calls from 35.
  private void placeOrdinaryCall(String number,boolean speaker,int requestCode){
   if(number==null||!number.matches("[+]?[0-9]{7,15}")){toast("Numéro de téléphone invalide.");return;}
   if(android.telephony.PhoneNumberUtils.isEmergencyNumber(number)){toast("Pour joindre les secours, utilise le bouton SOS (31).");return;}
   if(!phoneRoleActive()){toast("Sélectionne CheersBoat comme composeur par défaut (35 → ⚙).");return;}
   if(checkSelfPermission(Manifest.permission.CALL_PHONE)!=PackageManager.PERMISSION_GRANTED){
    requestPermissions(new String[]{Manifest.permission.CALL_PHONE},requestCode);return;
   }
   try{
    android.telecom.TelecomManager t=getSystemService(android.telecom.TelecomManager.class);
    if(t==null){toast("Téléphone indisponible");return;}
    if(t.isInCall())return;
    Bundle extras=new Bundle();extras.putBoolean(android.telecom.TelecomManager.EXTRA_START_CALL_WITH_SPEAKERPHONE,speaker);
    t.placeCall(Uri.fromParts("tel",number,null),extras);
   }catch(Exception e){toast("Téléphone indisponible");}
  }
  @JavascriptInterface public void directContactCall(String number,boolean speaker){runOnUiThread(()->{
   JSONObject settings;
   try{settings=new JSONObject(getSharedPreferences("nautic_settings",MODE_PRIVATE).getString("nautic-extensions","{}"));}catch(Exception e){return;}
   if("sip".equals(settings.optString("callMode")))return;
   placeOrdinaryCall(number,speaker,CONTACT_CALL);
  });}
  @JavascriptInterface public void favoriteFeedback(){runOnUiThread(()->{
   interactionSound("hold");
   try{android.os.Vibrator vibrator=(android.os.Vibrator)getSystemService(VIBRATOR_SERVICE);if(vibrator!=null&&vibrator.hasVibrator()){if(android.os.Build.VERSION.SDK_INT>=26)vibrator.vibrate(android.os.VibrationEffect.createOneShot(85,android.os.VibrationEffect.DEFAULT_AMPLITUDE));else vibrator.vibrate(85);}}catch(Exception ignored){}
  });}
  @JavascriptInterface public void favoriteCall(String number,boolean speaker){runOnUiThread(()->{
   // Only the saved ordinary favourite can start a direct call.
   JSONObject settings;
   try{settings=new JSONObject(getSharedPreferences("nautic_settings",MODE_PRIVATE).getString("nautic-extensions","{}"));}catch(Exception invalid){return;}
   if(number==null||!number.equals(settings.optString("favoritePhone"))||"sip".equals(settings.optString("callMode")))return;
   placeOrdinaryCall(number,speaker&&settings.optBoolean("favoriteSpeaker",true),FAVORITE_CALL);
  });}
  @JavascriptInterface public void call(String number){runOnUiThread(()->{
   try{Intent intent=new Intent(Intent.ACTION_DIAL,Uri.fromParts("tel",number,null));if(phoneRoleActive())intent.setClass(MainActivity.this,NauticDialActivity.class).putExtra("returnToDashboard",true);startActivity(intent);}
   catch(Exception e){toast("Téléphone indisponible");}
  });}
  @JavascriptInterface public void dialSip(String number,String domain){runOnUiThread(()->{
   if(number==null||!number.matches("[+]?[0-9]+")||domain==null||
      !domain.matches("(?i)[a-z0-9-]+(?:[.][a-z0-9-]+)+(?::[0-9]{1,5})?")){
    toast("Numéro ou domaine SIP invalide");
    return;
   }
   try{startActivity(new Intent(Intent.ACTION_DIAL,Uri.fromParts("sip",number+"@"+domain,null)));}
   catch(android.content.ActivityNotFoundException e){toast("Aucune application ne prend en charge les appels SIP");}
  });}
  @JavascriptInterface public void sms(String number,String message){runOnUiThread(()->{
   try{Intent i=new Intent(Intent.ACTION_SENDTO,Uri.parse("smsto:"+Uri.encode(number)));
    i.putExtra("sms_body",message);startActivity(i);
   }catch(Exception e){toast("Messagerie SMS indisponible");}
  });}
  @JavascriptInterface public void pickContact(){runOnUiThread(()->{
   try{Intent i=new Intent(Intent.ACTION_PICK,ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
    startActivityForResult(i,PICK_PHONE);
   }catch(Exception e){toast("Sélecteur de contacts indisponible");}
  });}
  @JavascriptInterface public void pickImage(){runOnUiThread(()->{
   try{Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.setType("image/*");i.addCategory(Intent.CATEGORY_OPENABLE);
    startActivityForResult(i,PICK_IMAGE);
   }catch(Exception e){toast("Galerie indisponible");}
  });}
  @JavascriptInterface public void recentPhoneCalls(){runOnUiThread(()->{
   if(checkSelfPermission(Manifest.permission.READ_CALL_LOG)!=PackageManager.PERMISSION_GRANTED){
    requestPermissions(new String[]{Manifest.permission.READ_CALL_LOG},CALLS);return;
   }
   sendRecentCalls();
  });}
  @JavascriptInterface public void cameraActivities(String pkg){runOnUiThread(()->{
   try{
    if(pkg==null||pkg.trim().isEmpty()){js("nauticCameraActivities","[]");return;}
    JSONArray out=new JSONArray();
    android.content.pm.PackageInfo info=getPackageManager().getPackageInfo(pkg,PackageManager.GET_ACTIVITIES);
    if(info.activities!=null)for(ActivityInfo a:info.activities){
     if(!a.exported)continue;
     JSONObject item=new JSONObject();
     item.put("name",a.name);
     item.put("label",a.loadLabel(getPackageManager()).toString());
     out.put(item);
    }
    js("nauticCameraActivities",out.toString());
   }catch(Exception e){js("nauticCameraActivities","[]");toast("Activités accessibles introuvables");}
  });}
  @JavascriptInterface public void launchCameraActivity(String pkg,String activity){runOnUiThread(()->{
   try{
    android.content.pm.PackageInfo info=getPackageManager().getPackageInfo(pkg,PackageManager.GET_ACTIVITIES);
    boolean allowed=false;
    if(info.activities!=null)for(ActivityInfo a:info.activities)if(a.exported&&a.name.equals(activity))allowed=true;
    if(!allowed){toast("Activité non accessible");return;}
    Intent i=new Intent(Intent.ACTION_MAIN);i.setClassName(pkg,activity);startActivity(i);
   }catch(Exception e){toast("Cette activité refuse le lancement direct");}
  });}
  @JavascriptInterface public void openCameraApp(String packageName,String deepLink){runOnUiThread(()->{
   try{
    if(deepLink!=null&&!deepLink.trim().isEmpty()){
     Intent intent=new Intent(Intent.ACTION_VIEW,Uri.parse(deepLink));
     if(packageName!=null&&!packageName.trim().isEmpty())intent.setPackage(packageName);
     startActivity(intent);return;
    }
    if(packageName==null||packageName.trim().isEmpty()){toast("Identifiant de l’application manquant");return;}
    Intent launch=getPackageManager().getLaunchIntentForPackage(packageName);
    if(launch==null){toast("Application caméra non trouvée");return;}
    startActivity(launch);
   }catch(Exception e){toast("Impossible d’ouvrir l’application caméra");}
  });}
  @JavascriptInterface public void openTapo(){runOnUiThread(()->{
   try{
    Intent launch=getPackageManager().getLaunchIntentForPackage("com.tplink.iot");
    if(launch==null){
     Intent i=new Intent(Intent.ACTION_VIEW,Uri.parse("tapo://"));
     startActivity(i);
    }else startActivity(launch);
   }catch(Exception e){toast("Ouvre Tapo pour choisir la double vue");}
  });}
  @JavascriptInterface public void openWaterLevel(){runOnUiThread(()->{
   Intent i=new Intent(MainActivity.this,BoatActivity.class);i.putExtra("manualWater",true);startActivity(i);
  });}
  @JavascriptInterface public void openBoat(){runOnUiThread(()->{
   Intent i=new Intent(MainActivity.this,BoatActivity.class);startActivity(i);
  });}
  @JavascriptInterface public void scanLocalDevices(){runOnUiThread(()->{
   Intent i=new Intent(MainActivity.this,CameraActivity.class);
   i.putExtra("discover",true);i.putExtra("chooseCamera",true);startActivity(i);
  });}
  @JavascriptInterface public void configureRtsp(int index){runOnUiThread(()->{
   Intent i=new Intent(MainActivity.this,CameraActivity.class);i.putExtra("settings",true);i.putExtra("cameraIndex",index);startActivity(i);
  });}
  /** Real per-slot setup, no simulated camera or password exposed to the WebView. */
  @JavascriptInterface public int cameraInitializedMask(){
   int mask=0;android.content.SharedPreferences prefs=getSharedPreferences("nautic_camera_private",MODE_PRIVATE);
   for(int index=1;index<=3;index++)try{
    Uri uri=Uri.parse(TrematageAccess.address(MainActivity.this,index));String scheme=uri.getScheme();
    if(uri.getHost()==null||scheme==null)continue;
    if("http".equalsIgnoreCase(scheme)||"https".equalsIgnoreCase(scheme)){mask|=1<<(index-1);continue;}
    if(!"rtsp".equalsIgnoreCase(scheme))continue;
    String username=prefs.getString("username"+index,prefs.getString("username",""));
    String password=prefs.getString("password"+index,prefs.getString("password",""));
    if((!username.isEmpty()&&!password.isEmpty())||(username.isEmpty()&&prefs.contains("username"+index)))mask|=1<<(index-1);
   }catch(Exception ignored){}
   return mask;
  }
  @JavascriptInterface public void openCameraMosaic(){runOnUiThread(()->startActivity(new Intent(MainActivity.this,CameraMosaicActivity.class)));}
  @JavascriptInterface public void openDashboardCamera(int index){runOnUiThread(()->{try{if(index<1||index>3)return;int sourceIndex=index;String address=TrematageAccess.address(MainActivity.this,sourceIndex);if(address==null||!address.startsWith("rtsp://")){discoverForCamera(sourceIndex);return;}Intent i=new Intent(MainActivity.this,CameraActivity.class);i.putExtra("url",address);i.putExtra("cameraIndex",sourceIndex);i.putExtra("singleCamera",true);startActivity(i);}catch(Exception e){toast("Caméra indisponible");}});}
  @JavascriptInterface public void openRtspForCamera(String address,int index){runOnUiThread(()->{
   if(address==null||!address.startsWith("rtsp://")){discoverForCamera(index);return;}
   Intent i=new Intent(MainActivity.this,CameraActivity.class);
   i.putExtra("url",address);i.putExtra("cameraIndex",index);
   boolean dual=index==1;try{dual=dual||java.util.Objects.equals(Uri.parse(address).getHost(),Uri.parse(TrematageAccess.address(MainActivity.this,TrematageAccess.index(MainActivity.this))).getHost());}catch(Exception ignored){}
   i.putExtra("singleCamera",!dual);startActivity(i);
  });}
  @JavascriptInterface public void discoverForCamera(int index){runOnUiThread(()->{
   Intent i=new Intent(MainActivity.this,CameraActivity.class);
   i.putExtra("discover",true);i.putExtra("cameraIndex",index);startActivity(i);
  });}
  @JavascriptInterface public void openRtsp(String address){runOnUiThread(()->{
   if(!address.toLowerCase().startsWith("rtsp://")){toast("Adresse RTSP invalide");return;}
   Intent i=new Intent(MainActivity.this,CameraActivity.class);i.putExtra("url",address);startActivity(i);
  });}
 }
 @Override protected void onResume(){
  super.onResume();if(callTouchGuard!=null)callTouchGuard.resume();ResourceMonitor.foreground(this,true);phoneActivityResumed=true;NauticInCallService.dashboardForeground(phoneObserverAttached);if(deviceCompass==null)deviceCompass=new DeviceCompass(this,sample->js("nauticDeviceHeading",sample));deviceCompass.start();DailyWaterSampler.foreground(this,sonarPhone);WatchService.foreground(this);WaterDailyReceiver.cancelLegacy(this);js("nauticAISForeground","true");js("nauticTidalForeground","true");js("nauticWatchReplay",WatchService.prefs(this).getString("events","[]"));if(sonarPhone!=null){sonarPhone.snapshot();sonarPhone.start();}dashboardVisible=true;js("nauticWaterForeground","true");
  if(dashboardCameras!=null)dashboardCameras.resume();
  js("nauticDashboardResume","");js("nauticPhoneRoleRefresh","");refreshDashboardPhone();
  updates.resume();if(phoneVoice!=null)phoneVoice.resume();if(logbookSpeech!=null)logbookSpeech.resume();
  String saved=getSharedPreferences("nautic_settings",MODE_PRIVATE).getString("nautic-v04","");
  if(!saved.isEmpty())js("nauticCameraAddressSync",saved);
 }
 private void sendRecentCalls(){
  JSONArray out=new JSONArray();
  try(Cursor c=getContentResolver().query(CallLog.Calls.CONTENT_URI,
   new String[]{CallLog.Calls.NUMBER,CallLog.Calls.CACHED_NAME,CallLog.Calls.TYPE},
   CallLog.Calls.TYPE+"=?",new String[]{String.valueOf(CallLog.Calls.OUTGOING_TYPE)},CallLog.Calls.DATE+" DESC")){
   if(c!=null){java.util.HashSet<String> seen=new java.util.HashSet<>();
    while(c.moveToNext()&&out.length()<200){
     String number=c.getString(0),name=c.getString(1);
     if(number==null||number.trim().isEmpty()||!seen.add(number))continue;
     JSONObject item=new JSONObject();item.put("number",number);
     item.put("label",name==null||name.trim().isEmpty()?number:name);
     out.put(item);
    }
   }
  }catch(Exception e){toast("Historique des appels inaccessible");}
  js("nauticPhoneCallHistory",out.toString());
 }
 void openCaptureDirectory(){
  Intent picker=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
   .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/jpeg","video/mp4"});
  if(android.os.Build.VERSION.SDK_INT>=26)picker.putExtra(android.provider.DocumentsContract.EXTRA_INITIAL_URI,
   CaptureDocuments.directoryUri(this));
  try{startActivityForResult(picker,BROWSE_CAPTURES);}
  catch(ActivityNotFoundException e){toast("Application Fichiers indisponible");}
 }
 void chooseCaptureDestination(String name){
  Intent picker=new Intent(Intent.ACTION_CREATE_DOCUMENT)
   .addCategory(Intent.CATEGORY_OPENABLE)
   .setType(name.endsWith(".jpg")?"image/jpeg":"video/mp4")
   .putExtra(Intent.EXTRA_TITLE,name);
  captureToMove=name;
  try{startActivityForResult(picker,MOVE_CAPTURE);}
  catch(ActivityNotFoundException e){captureToMove=null;toast("Sélecteur de fichiers indisponible");}
 }
 @Override protected void onSaveInstanceState(Bundle state){
  super.onSaveInstanceState(state);
  state.putString("captureToMove",captureToMove);
 }
 private void moveCapture(String name,Uri destination){
  java.io.File source=DashboardRecording.findCapture(this,name);
  if(source==null){toast("Capture introuvable");return;}
  try{
   try(InputStream input=new java.io.FileInputStream(source);
       java.io.OutputStream output=getContentResolver().openOutputStream(destination,"wt")){
    if(output==null)throw new java.io.IOException("Destination inaccessible");
    byte[] buffer=new byte[65536];
    long copied=0;
    int read;
    while((read=input.read(buffer))!=-1){output.write(buffer,0,read);copied+=read;}
    if(copied!=source.length()||copied==0)throw new java.io.IOException("Copie incomplète");
   }
  }catch(java.io.IOException|RuntimeException e){
   try{android.provider.DocumentsContract.deleteDocument(getContentResolver(),destination);}
   catch(Exception ignored){}
   toast("Déplacement impossible · original conservé");
   return;
  }
  boolean moved=source.delete();
  toast(moved?"Capture déplacée":"Capture copiée · original conservé");
 }
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request==205){if(result==RESULT_OK&&data!=null){java.util.ArrayList<String> words=data.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS);if(words!=null&&!words.isEmpty())js("nauticPostcardDictated",words.get(0));}return;}
  if(request==BROWSE_CAPTURES){
   if(result==RESULT_OK&&data!=null&&data.getData()!=null){
    Uri uri=data.getData();
    try{
     Intent view=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,getContentResolver().getType(uri))
      .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
     startActivity(view);
    }catch(ActivityNotFoundException|SecurityException e){toast("Aucune application pour ouvrir ce fichier");}
   }
   return;
  }
  if(request==MOVE_CAPTURE){
   String name=captureToMove;
   captureToMove=null;
   if(name!=null&&result==RESULT_OK&&data!=null&&data.getData()!=null){
    Uri destination=data.getData();
    dashboardCommands.execute(()->moveCapture(name,destination));
   }
   return;
  }
  if(notesPad!=null&&notesPad.result(request,result,data))return;
  if(result!=RESULT_OK||data==null||data.getData()==null)return;
  if(request==PICK_PHONE){
   try(Cursor c=getContentResolver().query(data.getData(),new String[]{ContactsContract.CommonDataKinds.Phone.NUMBER},null,null,null)){
    if(c!=null&&c.moveToFirst())js("nauticSelectedContact",c.getString(0));
   }catch(Exception e){toast("Lecture du contact impossible");}
  }
  if(request==PICK_IMAGE){
   try(InputStream in=getContentResolver().openInputStream(data.getData())){
    BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;
    BitmapFactory.decodeStream(in,null,o);
    int sample=1;while(Math.max(o.outWidth/sample,o.outHeight/sample)>1400)sample*=2;
    try(InputStream in2=getContentResolver().openInputStream(data.getData())){
     BitmapFactory.Options opts=new BitmapFactory.Options();opts.inSampleSize=sample;
     Bitmap b=BitmapFactory.decodeStream(in2,null,opts);
     if(b==null){toast("Image illisible");return;}
     ByteArrayOutputStream out=new ByteArrayOutputStream();b.compress(Bitmap.CompressFormat.JPEG,75,out);b.recycle();
     js("nauticSelectedImage","data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP));
    }
   }catch(Exception e){toast("Impossible de charger l’image");}
  }
 }
 @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
  super.onRequestPermissionsResult(code,permissions,results);
  if(code==LogbookSpeechController.MICROPHONE_PERMISSION&&logbookSpeech!=null){logbookSpeech.permissionResult(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED);return;}
  if(code==PhoneVoiceController.MICROPHONE_PERMISSION&&phoneVoice!=null){phoneVoice.permissionResult(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED);return;}
  if(code==GPS&&web!=null)web.reload();
  if(code==FAVORITE_CALL){
   if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)Toast.makeText(this,NauticLanguage.text(this,"Appui long à nouveau pour appeler le favori","Hold again to call the favourite","Houd opnieuw ingedrukt om de favoriet te bellen"),Toast.LENGTH_LONG).show();
   else Toast.makeText(this,NauticLanguage.text(this,"Autorisation d’appel refusée","Call permission denied","Beltoestemming geweigerd"),Toast.LENGTH_LONG).show();
  }
  if(code==CONTACT_CALL){
   if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)toast("Appuie à nouveau sur Appeler dans le 35.");
   else toast("Autorisation d’appel refusée");
  }
  if(code==CALLS){if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)sendRecentCalls();else js("nauticPhoneCallHistory","[]");}
  if(code==CAMERA&&pendingCamera!=null){PermissionRequest r=pendingCamera;pendingCamera=null;
   if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)
    r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});else r.deny();}
 }
 @Override public void onBackPressed(){if(dashboardCameras!=null&&dashboardCameras.dismissPlayback())return;if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onDestroy(){if(callTouchGuard!=null)callTouchGuard.pause();if(logbookSpeech!=null)logbookSpeech.close();if(phoneVoice!=null)phoneVoice.close();if(postcardReplayCache!=null)postcardReplayCache.close();if(raceCommentary!=null)raceCommentary.stop();if(phoneObserverAttached)NauticInCallService.unsubscribe(phoneObserver);if(phoneActivityResumed)NauticInCallService.dashboardForeground(false);if(deviceCompass!=null)deviceCompass.stop();AisMovementSound.stop();if(sonarPhone!=null&&!WatchService.owns(sonarPhone))sonarPhone.stop();if(!WatchService.running())DualWifiSonar.release();if(batteryReceiver!=null)unregisterReceiver(batteryReceiver);if(interactionTone!=null){interactionTone.release();interactionTone=null;}if(notesPad!=null)notesPad.destroy();dashboardCommands.shutdown();if(dashboardCameras!=null)dashboardCameras.close();if(pendingCamera!=null)pendingCamera.deny();if(web!=null)web.destroy();super.onDestroy();}
 @Override public void onWindowFocusChanged(boolean hasFocus){
  super.onWindowFocusChanged(hasFocus);if(phoneVoice!=null)phoneVoice.focus(hasFocus);if(logbookSpeech!=null)logbookSpeech.focus(hasFocus);if(hasFocus)NauticFullscreen.applyDashboard(this);
 }

}
