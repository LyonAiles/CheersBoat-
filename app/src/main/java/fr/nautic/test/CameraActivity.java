package fr.nautic.test;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.GestureDetector;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.rtsp.RtspMediaSource;
import androidx.media3.ui.PlayerView;

/** TC47 dual-view RTSP, entirely local. Tapping a view restarts it; tapping inset swaps views. */
public class CameraActivity extends Activity {
 private final ExoPlayer[] players=new ExoPlayer[2];
 private final PlayerView[] views=new PlayerView[2];
 private final FrameLayout[] cameraFrames=new FrameLayout[2];
 private final int[] retries=new int[2];
 private final boolean[] frames=new boolean[2];
 private FrameLayout root;
 private TextView status;
 private String baseUrl;
 private boolean swapped=false;
 private boolean settingsOnly=false;
 private boolean discovering=false;
 private int cameraIndex=1;
 private CameraControls controls;
 private android.content.BroadcastReceiver trematageReceiver;
 private final boolean[] audioEnabled=new boolean[2];
 private final String[] videoSizes={"",""};
 private boolean mobileOnly=false,singleCamera=false;
 private boolean lensVisible(int lens){return (!mobileOnly||lens==1)&&(!singleCamera||lens==0);}
 String lensName(int lens){
  if(singleCamera){
   String path=configuredPath(lens);
   if("/stream6".equals(path)||"/stream7".equals(path))return "Objectif orientable";
   return "Caméra "+(40+cameraIndex);
  }
  return lens==0?"Objectif fixe":"Objectif orientable";
 }
 private String configuredPath(int lens){
  if(!singleCamera)return lens==0?"/stream1":"/stream6";
  String path=Uri.parse(baseUrl).getEncodedPath();
  return path==null||path.isEmpty()?"/stream1":path;
 }
 private String qualityKey(int lens){return "quality."+cameraIndex+(lens==1||"/stream6".equals(configuredPath(lens))||"/stream7".equals(configuredPath(lens))?".mobile":".fixed");}
 private boolean lightStream(int lens){
  String path=configuredPath(lens);
  return getSharedPreferences(PREF,MODE_PRIVATE).getBoolean(qualityKey(lens),"/stream2".equals(path)||"/stream7".equals(path));
 }
 void addPlaybackControls(LinearLayout target){
  for(int lens=0;lens<2;lens++){
   if(!lensVisible(lens))continue;
   final int selected=lens;
   if(CameraStreamPolicy.hasTapoQualityPair(configuredPath(lens))){
    Button quality=new Button(this);quality.setText(lensName(lens)+" · Qualité vidéo");target.addView(quality);
    quality.setOnClickListener(v->new AlertDialog.Builder(this).setTitle(lensName(selected)+" · Qualité vidéo")
     .setSingleChoiceItems(new String[]{"Haute définition","Flux allégé"},lightStream(selected)?1:0,(dialog,index)->{
      dialog.dismiss();
      if(lightStream(selected)==(index==1))return;
      getSharedPreferences(PREF,MODE_PRIVATE).edit().putBoolean(qualityKey(selected),index==1).apply();
      restart(selected,true);
     }).setNegativeButton(NauticLanguage.text(CameraActivity.this,"Fermer"),null).show());
   }
   Button audio=new Button(this);
   Runnable label=()->audio.setText(lensName(selected)+(audioEnabled[selected]?" · Couper le son":" · Activer le son"));
   label.run();target.addView(audio);
   audio.setOnClickListener(v->{audioEnabled[selected]=!audioEnabled[selected];if(players[selected]!=null)players[selected].setVolume(audioEnabled[selected]?1f:0f);label.run();});
  }
  Button technical=new Button(this);technical.setText(NauticLanguage.text(CameraActivity.this,"Résolution reçue"));target.addView(technical);
  technical.setOnClickListener(v->{
   StringBuilder report=new StringBuilder();
   for(int lens=0;lens<2;lens++)if(lensVisible(lens)){
    if(report.length()>0)report.append("\n");
    report.append(lensName(lens)).append(" · ").append(videoSizes[lens].isEmpty()?"en attente du flux":videoSizes[lens]);
   }
   new AlertDialog.Builder(this).setTitle(NauticLanguage.text(CameraActivity.this,"Résolution reçue")).setMessage(report.toString()).setPositiveButton(NauticLanguage.text(CameraActivity.this,"Fermer"),null).show();
  });
  Button tapo=new Button(this);tapo.setText(NauticLanguage.text(CameraActivity.this,"Ouvrir l’application Tapo"));target.addView(tapo);
  tapo.setOnClickListener(v->{
   Intent app=getPackageManager().getLaunchIntentForPackage("com.tplink.iot");
   if(app!=null)startActivity(app);
   else android.widget.Toast.makeText(this,NauticLanguage.text(CameraActivity.this,"Application Tapo indisponible"),android.widget.Toast.LENGTH_SHORT).show();
  });
 }
 private final org.json.JSONObject scanStatuses=new org.json.JSONObject();
 private java.util.concurrent.ExecutorService scanPool;
 private Thread scanCoordinator;
 private volatile int scanGeneration;
 private boolean scanInterrupted,autoSearchUsed,activityStopped;
 private final boolean[] failed={false,false};
 private ExoPlayer previewPlayer;
 private PlayerView previewView;
 private AlertDialog previewDialog;
 private CameraNetworkDiscovery discoveryNetwork;
 private static final String PREF="nautic_camera_private";
 private int dp(float n){return (int)(n*getResources().getDisplayMetrics().density+0.5f);}
 private GradientDrawable bubble(){GradientDrawable d=new GradientDrawable();d.setColor(0x77000000);d.setCornerRadius(dp(24));return d;}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,WindowManager.LayoutParams.FLAG_FULLSCREEN);
  baseUrl=getIntent().getStringExtra("url");
  settingsOnly=getIntent().getBooleanExtra("settings",false);
  mobileOnly=getIntent().getBooleanExtra("mobileOnly",false);singleCamera=getIntent().getBooleanExtra("singleCamera",false);
  cameraIndex=Math.max(1,Math.min(3,getIntent().getIntExtra("cameraIndex",1)));
  boolean discover=getIntent().getBooleanExtra("discover",false);
  if(settingsOnly){configure();return;}
  if(!discover&&(baseUrl==null||!baseUrl.startsWith("rtsp://"))){finish();return;}
  root=new FrameLayout(this);root.setBackgroundColor(Color.BLACK);setContentView(root);
  if(!discover&&credential("username").isEmpty()&&!getSharedPreferences(PREF,MODE_PRIVATE).contains("username"+cameraIndex)){configure();return;}
  openCamera();
 }
 private void openCamera(){
  if(getIntent().getBooleanExtra("discover",false))showDiscovery();
  else buildViews();
 }
 private String credential(String key){
  android.content.SharedPreferences prefs=getSharedPreferences(PREF,MODE_PRIVATE);
  return prefs.getString(key+cameraIndex,prefs.getString(key,""));
 }
 private void configure(){
  LinearLayout form=new LinearLayout(this);form.setPadding(dp(24),dp(8),dp(24),0);form.setOrientation(LinearLayout.VERTICAL);
  EditText user=new EditText(this);user.setSingleLine(true);user.setHint(NauticLanguage.text(CameraActivity.this,"Identifiant du compte caméra"));
  user.setText(credential("username"));form.addView(user);
  EditText pass=new EditText(this);pass.setSingleLine(true);pass.setHint(NauticLanguage.text(CameraActivity.this,"Mot de passe caméra"));
  pass.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);pass.setText(credential("password"));form.addView(pass);
  new AlertDialog.Builder(this).setTitle("Identifiants locaux — caméra "+cameraIndex).setView(form)
   .setPositiveButton(NauticLanguage.text(CameraActivity.this,"Enregistrer"),(d,w)->{
    String u=user.getText().toString().trim(),p=pass.getText().toString();
    if(!u.isEmpty()){
     android.content.SharedPreferences old=getSharedPreferences(PREF,MODE_PRIVATE);
     old.edit().putString("username"+cameraIndex,u).putString("password"+cameraIndex,p.isEmpty()?credential("password"):p).apply();
    }
    if(settingsOnly)finish();else openCamera();
   }).setNegativeButton(NauticLanguage.text(CameraActivity.this,"Annuler"),(d,w)->{if(settingsOnly||views[0]==null)finish();}).show();
 }
 private String stream(int lens){
  Uri uri=Uri.parse(baseUrl);
  String username=credential("username");
  String password=credential("password");
  String auth=username.isEmpty()?"":Uri.encode(username)+":"+Uri.encode(password)+"@";
  String path=CameraStreamPolicy.viewingQuality(configuredPath(lens),lightStream(lens));
  return "rtsp://"+auth+uri.getHost()+(uri.getPort()>0?":"+uri.getPort():"")+path+
   (singleCamera&&uri.getEncodedQuery()!=null?"?"+uri.getEncodedQuery():"");
 }
 private PlayerView makeView(int lens){
  PlayerView pv=new PlayerView(this);pv.setUseController(false);pv.setKeepScreenOn(true);
  pv.setBackgroundColor(Color.TRANSPARENT);pv.setShutterBackgroundColor(Color.TRANSPARENT);
  pv.setResizeMode(androidx.media3.ui.AspectRatioFrameLayout.RESIZE_MODE_FIT);
  FrameLayout frame=new FrameLayout(this){
   @Override public boolean onInterceptTouchEvent(MotionEvent event){return true;}
  };
  frame.setBackgroundColor(Color.TRANSPARENT);
  frame.setClipChildren(true);frame.setClipToPadding(true);
  frame.addView(pv,new FrameLayout.LayoutParams(-1,-1));
  final float[] zoom={1f},lastX={0f},lastY={0f},downX={0f},downY={0f};
  final boolean[] pinching={false},dragging={false},held={false};
  final int slop=android.view.ViewConfiguration.get(this).getScaledTouchSlop();
  Runnable clamp=()->{
   float maxX=Math.max(0f,(zoom[0]-1f)*pv.getWidth()/2f);
   float maxY=Math.max(0f,(zoom[0]-1f)*pv.getHeight()/2f);
   pv.setTranslationX(Math.max(-maxX,Math.min(maxX,pv.getTranslationX())));
   pv.setTranslationY(Math.max(-maxY,Math.min(maxY,pv.getTranslationY())));
  };
  Runnable resetZoom=()->{
   zoom[0]=1f;pv.setScaleX(1f);pv.setScaleY(1f);
   pv.setTranslationX(0f);pv.setTranslationY(0f);
  };
  Runnable focus=()->{
   if(pinching[0]||dragging[0]||isFinishing())return;
   held[0]=true;
   float oldZoom=zoom[0];
   float pointX=(downX[0]-pv.getWidth()/2f-pv.getTranslationX())/oldZoom;
   float pointY=(downY[0]-pv.getHeight()/2f-pv.getTranslationY())/oldZoom;
   zoom[0]=4f;pv.setScaleX(zoom[0]);pv.setScaleY(zoom[0]);
   pv.setTranslationX(-pointX*zoom[0]);pv.setTranslationY(-pointY*zoom[0]);clamp.run();
  };
  ScaleGestureDetector scale=new ScaleGestureDetector(this,new ScaleGestureDetector.SimpleOnScaleGestureListener(){
   @Override public boolean onScaleBegin(ScaleGestureDetector d){
    frame.removeCallbacks(focus);pinching[0]=true;dragging[0]=false;return true;
   }
   @Override public boolean onScale(ScaleGestureDetector d){
    zoom[0]=Math.max(1f,Math.min(4f,zoom[0]*d.getScaleFactor()));
    pv.setScaleX(zoom[0]);pv.setScaleY(zoom[0]);clamp.run();return true;
   }
  });
  GestureDetector taps=new GestureDetector(this,new GestureDetector.SimpleOnGestureListener(){
   @Override public boolean onDown(MotionEvent e){return true;}
   @Override public boolean onDoubleTap(MotionEvent e){restart(lens,true);return true;}
   @Override public boolean onSingleTapConfirmed(MotionEvent e){
    if(zoom[0]>1.01f){resetZoom.run();return true;}
    if(!mobileOnly&&!singleCamera&&getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE
       &&((swapped?0:1)==lens)){swapped=!swapped;buildViews();}
    return true;
   }
  });
  taps.setIsLongpressEnabled(false);
  // Gestures use the untransformed frame so a zoom keeps touch coordinates stable.
  frame.setOnTouchListener((v,event)->{
   scale.onTouchEvent(event);
   switch(event.getActionMasked()){
    case MotionEvent.ACTION_DOWN:
     downX[0]=lastX[0]=event.getX();downY[0]=lastY[0]=event.getY();
     dragging[0]=false;pinching[0]=false;held[0]=false;
     frame.postDelayed(focus,1050);taps.onTouchEvent(event);break;
    case MotionEvent.ACTION_POINTER_DOWN:
     frame.removeCallbacks(focus);pinching[0]=true;break;
    case MotionEvent.ACTION_MOVE:
     if(event.getPointerCount()>1)break;
     if(Math.hypot(event.getX()-downX[0],event.getY()-downY[0])>slop){
      dragging[0]=true;frame.removeCallbacks(focus);
     }
     if(zoom[0]>1.01f&&dragging[0]&&!pinching[0]&&!held[0]){
      pv.setTranslationX(pv.getTranslationX()+event.getX()-lastX[0]);
      pv.setTranslationY(pv.getTranslationY()+event.getY()-lastY[0]);clamp.run();
     }
     lastX[0]=event.getX();lastY[0]=event.getY();break;
    case MotionEvent.ACTION_UP:
    case MotionEvent.ACTION_CANCEL:
     frame.removeCallbacks(focus);
     if(event.getActionMasked()==MotionEvent.ACTION_UP&&!dragging[0]&&!pinching[0]&&!held[0])taps.onTouchEvent(event);
     else{
      MotionEvent cancel=MotionEvent.obtain(event);cancel.setAction(MotionEvent.ACTION_CANCEL);
      taps.onTouchEvent(cancel);cancel.recycle();
     }
     break;
   }
   return true;
  });
  pv.setClickable(false);pv.setFocusable(false);
  cameraFrames[lens]=frame;
  views[lens]=pv;return pv;
 }
 private void buildViews(){
  release();root.removeAllViews();
  makeView(0);makeView(1);
  boolean landscape=getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;
  if(mobileOnly){root.addView(cameraFrames[1],new FrameLayout.LayoutParams(-1,-1));}
  else if(singleCamera){root.addView(cameraFrames[0],new FrameLayout.LayoutParams(-1,-1));}
  else if(landscape){
   int large=swapped?1:0,small=1-large;
   root.addView(cameraFrames[large],new FrameLayout.LayoutParams(-1,-1));
   FrameLayout.LayoutParams inset=new FrameLayout.LayoutParams(dp(180),dp(110),Gravity.RIGHT|Gravity.BOTTOM);
   inset.setMargins(0,0,dp(12),dp(12));root.addView(cameraFrames[small],inset);
   // Single tap on the inset swaps lenses; double tap refreshes either stream.
  }else{
   LinearLayout stack=new LinearLayout(this);stack.setOrientation(LinearLayout.VERTICAL);
   root.addView(stack,new FrameLayout.LayoutParams(-1,-1));
   stack.addView(cameraFrames[0],new LinearLayout.LayoutParams(-1,0,1));
   stack.addView(cameraFrames[1],new LinearLayout.LayoutParams(-1,0,1));
  }
  TextView close=new TextView(this);close.setText("✕");close.setTextColor(Color.WHITE);close.setTextSize(23);
  close.setGravity(Gravity.CENTER);close.setBackground(bubble());
  FrameLayout.LayoutParams cp=new FrameLayout.LayoutParams(dp(42),dp(42),Gravity.RIGHT|Gravity.TOP);
  cp.setMargins(0,dp(8),dp(10),0);root.addView(close,cp);close.setOnClickListener(v->finish());
  status=new TextView(this);status.setTextColor(Color.WHITE);status.setTextSize(12);
  status.setPadding(dp(8),dp(4),dp(8),dp(4));status.setBackground(bubble());
  FrameLayout.LayoutParams sp=new FrameLayout.LayoutParams(-2,-2,Gravity.LEFT|Gravity.TOP);
  sp.setMargins(dp(8),dp(10),dp(55),0);root.addView(status,sp);
  TextView commands=new TextView(this);commands.setText(NauticLanguage.text(CameraActivity.this,"⚙ Outils caméra"));commands.setTextColor(Color.WHITE);
  commands.setPadding(dp(12),dp(10),dp(12),dp(10));commands.setBackground(bubble());
  FrameLayout.LayoutParams commandsLayout=new FrameLayout.LayoutParams(-2,-2,Gravity.LEFT|Gravity.BOTTOM);
  commandsLayout.setMargins(dp(8),0,dp(8),dp(8));root.addView(commands,commandsLayout);
  TextView find=new TextView(this);find.setText("IP 🔎");find.setContentDescription(NauticLanguage.text(this,"Rechercher l’adresse IP"));find.setTextColor(Color.WHITE);
  find.setPadding(dp(12),dp(10),dp(12),dp(10));find.setBackground(bubble());
  FrameLayout.LayoutParams findLayout=new FrameLayout.LayoutParams(-2,-2,Gravity.RIGHT|Gravity.BOTTOM);
  findLayout.setMargins(dp(8),0,dp(8),dp(8));root.addView(find,findLayout);find.setOnClickListener(v->showDiscovery());
  commands.setOnClickListener(v->{
   if(controls!=null)controls.close();
   controls=new CameraControls(this,Uri.parse(baseUrl).getHost(),credential("username"),credential("password"),cameraIndex);controls.show();
  });
  for(int i=0;i<2;i++)if(lensVisible(i)){retries[i]=0;restart(i,true);}
  if(getIntent().getBooleanExtra("autoControls",false)){getIntent().removeExtra("autoControls");commands.post(()->commands.performClick());}
 }
 private void restart(int lens,boolean reset){
  if(reset)retries[lens]=0;
  frames[lens]=false;failed[lens]=false;videoSizes[lens]="";
  if(players[lens]!=null){ExoPlayer oldPlayer=players[lens];players[lens]=null;views[lens].setPlayer(null);oldPlayer.release();}
  try{
   DefaultRenderersFactory renderers=new DefaultRenderersFactory(this).setEnableDecoderFallback(true);
   ExoPlayer p=new ExoPlayer.Builder(this,renderers).build();players[lens]=p;
   p.setVolume(audioEnabled[lens]?1f:0f);
   views[lens].setPlayer(p);
   final int index=lens;
   p.addListener(new Player.Listener(){
    @Override public void onVideoSizeChanged(androidx.media3.common.VideoSize size){
     if(players[index]==p&&size.width>0&&size.height>0)videoSizes[index]=size.width+" × "+size.height;
    }
    @Override public void onRenderedFirstFrame(){if(players[index]!=p)return;frames[index]=true;failed[index]=false;status.setText(NauticLanguage.text(CameraActivity.this,"Vidéo locale"));}
    @Override public void onPlayerError(PlaybackException e){
     if(players[index]!=p||activityStopped)return;
     if(!frames[index]&&retries[index]<1){
      retries[index]++;
      status.setText("Relance objectif "+(index==0?"fixe":"orientable")+"…");
      root.postDelayed(()->{if(!isFinishing()&&players[index]==p)restart(index,false);},1200);
     }else{status.setText("Objectif "+(index==0?"fixe":"orientable")+" : "+e.getErrorCodeName());
      if(players[index]==p&&!frames[index]){failed[index]=true;maybeRediscover();}
     }
    }
   });
   Uri playbackUri=Uri.parse(stream(lens));
   RtspMediaSource.Factory source=CameraNetworkDiscovery.rtspFactory(this,playbackUri);
   p.setMediaSource(source.createMediaSource(MediaItem.fromUri(playbackUri)));
   p.prepare();p.play();
   root.postDelayed(()->{if(!activityStopped&&!discovering&&players[index]==p&&!frames[index]){failed[index]=true;maybeRediscover();}},15000);
  }catch(Exception e){status.setText("RTSP : "+e.getClass().getSimpleName());failed[lens]=true;maybeRediscover();}
 }
 private String tr(String key){return NauticLanguage.text(this,key);}
 private boolean allVisibleFailed(){for(int lens=0;lens<2;lens++)if(lensVisible(lens)&&(!failed[lens]||frames[lens]))return false;return true;}
 private void maybeRediscover(){
  if(activityStopped||autoSearchUsed||discovering||!allVisibleFailed())return;
  autoSearchUsed=true;
  final Uri old=Uri.parse(baseUrl);
  new Thread(()->{
   try{
    CameraNetworkDiscovery wifi=CameraNetworkDiscovery.wifi(this);if(wifi==null)return;
    // A reachable RTSP port points to credentials/format rather than a changed IP.
    String host=old.getHost();if(!wifi.range.contains(host)){try{CameraNetworkRange.number(host);}catch(IllegalArgumentException e){return;}}
    else if(wifi.probe(host,old.getPort()>0?old.getPort():554)==1)return;
    runOnUiThread(()->{if(!isFinishing()&&!isDestroyed()&&!activityStopped&&!discovering&&allVisibleFailed())showDiscovery();});
   }catch(Exception ignored){}
  }).start();
 }
 private org.json.JSONObject cameraConfig(){
  try{return new org.json.JSONObject(getSharedPreferences("nautic_settings",MODE_PRIVATE).getString("nautic-v04","{}"));}
  catch(Exception ignored){return new org.json.JSONObject();}
 }
 private void stopScan(){
  scanGeneration++;
  if(scanCoordinator!=null){scanCoordinator.interrupt();scanCoordinator=null;}
  if(scanPool!=null){scanPool.shutdownNow();scanPool=null;}
 }
 private boolean currentScan(int generation){return generation==scanGeneration&&discovering&&!isFinishing()&&!isDestroyed();}
 private void showDiscovery(){
  if(discovering&&!scanInterrupted)return;
  stopScan();scanInterrupted=false;discovering=true;release();releasePreview();root.removeAllViews();
  LinearLayout column=new LinearLayout(this);column.setOrientation(LinearLayout.VERTICAL);
  column.setPadding(dp(12),dp(12),dp(12),dp(8));column.setBackgroundColor(0xff091c2b);
  root.addView(column,new FrameLayout.LayoutParams(-1,-1));
  TextView heading=new TextView(this);heading.setText(tr("Recherche de services — Wi-Fi local"));heading.setTextColor(Color.WHITE);heading.setTextSize(18);column.addView(heading);
  TextView progress=new TextView(this);progress.setText(tr("Recherche sur le réseau Wi-Fi…"));progress.setTextColor(Color.WHITE);progress.setPadding(0,dp(8),0,dp(8));column.addView(progress);
  LinearLayout results=new LinearLayout(this);results.setOrientation(LinearLayout.VERTICAL);
  android.widget.ScrollView scroll=new android.widget.ScrollView(this);scroll.addView(results);column.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
  Button retry=new Button(this);retry.setText(tr("Relancer la recherche"));column.addView(retry);retry.setOnClickListener(v->{scanInterrupted=true;showDiscovery();});
  Button close=new Button(this);close.setText(tr("Fermer"));column.addView(close);close.setOnClickListener(v->finish());
  try{discoveryNetwork=CameraNetworkDiscovery.wifi(this);}catch(IllegalArgumentException ex){progress.setText(tr("Réseau Wi-Fi trop étendu ou non pris en charge."));return;}
  catch(Exception ex){discoveryNetwork=null;}
  if(discoveryNetwork==null){progress.setText(tr("Wi-Fi local indisponible"));return;}
  final CameraNetworkDiscovery network=discoveryNetwork;
  org.json.JSONObject cfg=cameraConfig();java.util.List<String> known=new java.util.ArrayList<>();
  java.util.List<Integer> ports=new java.util.ArrayList<>();ports.add(554);
  for(int i=1;i<=3;i++){
   Uri old=Uri.parse(cfg.optString("cam"+i,""));if(old.getHost()!=null)known.add(old.getHost());
   int port=old.getPort();if(port>0&&port<=65535&&!ports.contains(port))ports.add(port);
  }
  if(baseUrl!=null){Uri old=Uri.parse(baseUrl);if(old.getHost()!=null)known.add(0,old.getHost());int port=old.getPort();if(port>0&&port<=65535&&!ports.contains(port))ports.add(port);}
  final java.util.List<String> hosts=network.range.hosts(known);
  java.util.Iterator<String> previous=scanStatuses.keys();while(previous.hasNext()){previous.next();previous.remove();}
  org.json.JSONArray report=new org.json.JSONArray();for(String host:hosts){report.put(host);try{scanStatuses.put(host,"pending");}catch(Exception ignored){}}
  getSharedPreferences("nautic_settings",MODE_PRIVATE).edit().putString("nautic-network-last",report.toString()).putString("nautic-network-status",scanStatuses.toString()).apply();
  final int generation=scanGeneration,total=hosts.size();final boolean equipment=getIntent().getBooleanExtra("chooseCamera",false);
  final java.util.concurrent.ExecutorService pool=java.util.concurrent.Executors.newFixedThreadPool(16);scanPool=pool;
  final java.util.concurrent.CompletionService<CameraNetworkDiscovery.Result> completion=new java.util.concurrent.ExecutorCompletionService<>(pool);
  progress.setText(tr("Adresses analysées")+" : 0/"+total);
  scanCoordinator=new Thread(()->{
   try{
    for(String host:hosts)completion.submit(()->network.scan(host,ports,equipment));
    java.util.List<CameraNetworkDiscovery.Result> batch=new java.util.ArrayList<>();int found=0;
    for(int count=1;count<=total;count++){
     CameraNetworkDiscovery.Result result=completion.take().get();batch.add(result);if(result.port>0)found++;
     if(result.port>0||count%8==0||count==total){
      final java.util.List<CameraNetworkDiscovery.Result> updates=new java.util.ArrayList<>(batch);batch.clear();final int done=count,candidates=found;
      runOnUiThread(()->{
       if(!currentScan(generation))return;
       for(CameraNetworkDiscovery.Result entry:updates){try{scanStatuses.put(entry.host,entry.status);}catch(Exception ignored){}
        if(entry.port>0){Button item=new Button(this);item.setText(entry.host+":"+entry.port+" · "+tr("Vidéo à vérifier"));results.addView(item);item.setOnClickListener(v->chooseCandidate(entry.host,entry.port));}
        else if(equipment&&"unknown".equals(entry.status)){TextView item=new TextView(this);item.setTextColor(0xffb9d9ee);item.setText("🔌 "+entry.host);results.addView(item);}
       }
       persistScan();progress.setText(tr("Adresses analysées")+" : "+done+"/"+total+" · "+tr("Caméras possibles")+" : "+candidates);
       if(done==total&&candidates==0)progress.append("\n"+tr("Aucune caméra RTSP accessible. Vérifie le point d’accès et le réseau des caméras."));
      });
     }
    }
   }catch(InterruptedException ignored){Thread.currentThread().interrupt();}
   catch(Exception error){runOnUiThread(()->{if(currentScan(generation))progress.setText(tr("Recherche interrompue"));});}
   finally{pool.shutdownNow();}
  });scanCoordinator.start();
 }
 private void persistScan(){getSharedPreferences("nautic_settings",MODE_PRIVATE).edit().putString("nautic-network-status",scanStatuses.toString()).apply();}
 private void chooseCandidate(String host,int port){
  if(getIntent().getBooleanExtra("chooseCamera",false)){
   new AlertDialog.Builder(this).setTitle(host+":"+port).setItems(new String[]{tr("Caméra 1 — Roof"),tr("Caméra 2 — Côté"),tr("Caméra 3 — Fond")},(d,which)->verifyCandidate(host,port,which+1)).setNegativeButton(tr("Annuler"),null).show();
  }else verifyCandidate(host,port,cameraIndex);
 }
 private void verifyCandidate(String host,int port,int slot){
  releasePreview();
  android.content.SharedPreferences privatePrefs=getSharedPreferences(PREF,MODE_PRIVATE);
  Uri old=Uri.parse(cameraConfig().optString("cam"+slot,baseUrl==null?"":baseUrl));
  String oldPath=old.getEncodedPath();if(oldPath==null||oldPath.isEmpty())oldPath="/stream1";
  if(old.getEncodedQuery()!=null)oldPath+="?"+old.getEncodedQuery();
  LinearLayout form=new LinearLayout(this);form.setOrientation(LinearLayout.VERTICAL);form.setPadding(dp(16),dp(4),dp(16),0);
  EditText user=new EditText(this);user.setSingleLine(true);user.setHint(tr("Identifiant du compte caméra"));user.setText(privatePrefs.getString("username"+slot,privatePrefs.getString("username","")));form.addView(user);
  EditText pass=new EditText(this);pass.setSingleLine(true);pass.setHint(tr("Mot de passe caméra"));pass.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);pass.setText(privatePrefs.getString("password"+slot,privatePrefs.getString("password","")));form.addView(pass);
  EditText path=new EditText(this);path.setSingleLine(true);path.setHint(tr("Chemin RTSP"));path.setText(oldPath);form.addView(path);
  PlayerView view=new PlayerView(this);view.setUseController(false);form.addView(view,new LinearLayout.LayoutParams(-1,dp(130)));
  TextView info=new TextView(this);info.setText(tr("Vérifie l’image avant de mémoriser l’adresse."));form.addView(info);
  Button test=new Button(this);test.setText(tr("Tester la vidéo"));form.addView(test);
  android.widget.ScrollView scroll=new android.widget.ScrollView(this);scroll.addView(form);
  AlertDialog dialog=new AlertDialog.Builder(this).setTitle(host+":"+port+" — "+tr("Caméra")+" "+slot).setView(scroll).setPositiveButton(tr("Mémoriser et ouvrir"),null).setNegativeButton(tr("Annuler"),null).create();
  previewDialog=dialog;dialog.setOnDismissListener(d->{if(previewDialog==dialog){previewDialog=null;releasePreview();}});dialog.show();
  Button save=dialog.getButton(AlertDialog.BUTTON_POSITIVE);save.setEnabled(false);
  final String[] verified={null,null,null};
  android.text.TextWatcher invalidate=new android.text.TextWatcher(){public void beforeTextChanged(CharSequence s,int start,int count,int after){}public void onTextChanged(CharSequence s,int start,int before,int count){save.setEnabled(false);verified[0]=null;releasePreview();}public void afterTextChanged(android.text.Editable e){}};
  user.addTextChangedListener(invalidate);pass.addTextChangedListener(invalidate);path.addTextChangedListener(invalidate);
  test.setOnClickListener(v->{
   releasePreview();save.setEnabled(false);verified[0]=null;
   String u=user.getText().toString().trim(),pw=pass.getText().toString(),suffix=path.getText().toString().trim();
   if(!suffix.startsWith("/")||suffix.contains("#")||suffix.contains(" ")){info.setText(tr("Chemin RTSP invalide"));return;}
   try{CameraNetworkDiscovery now=CameraNetworkDiscovery.wifi(this);if(now==null||!now.network.equals(discoveryNetwork.network)||!now.range.contains(host)){info.setText(tr("Wi-Fi modifié : relance la recherche."));return;}}catch(Exception error){info.setText(tr("Wi-Fi modifié : relance la recherche."));return;}
   String address="rtsp://"+host+":"+port+suffix;
   String uri="rtsp://"+(u.isEmpty()?"":Uri.encode(u)+":"+Uri.encode(pw)+"@")+host+":"+port+suffix;
   info.setText(tr("Vérification de la vidéo…"));
   try{
    ExoPlayer player=new ExoPlayer.Builder(this).build();previewPlayer=player;previewView=view;view.setPlayer(player);player.setVolume(0);
    player.addListener(new Player.Listener(){
     @Override public void onRenderedFirstFrame(){if(previewPlayer!=player)return;verified[0]=address;verified[1]=u;verified[2]=pw;info.setText(tr("Vidéo vérifiée"));save.setEnabled(true);try{scanStatuses.put(host,"camera");persistScan();}catch(Exception ignored){}}
     @Override public void onPlayerError(PlaybackException e){if(previewPlayer!=player)return;save.setEnabled(false);verified[0]=null;info.setText(tr("Vidéo inaccessible : vérifie les identifiants et le chemin RTSP."));releasePreview();}
    });
    player.setMediaSource(CameraNetworkDiscovery.rtspFactory(this,Uri.parse(uri)).createMediaSource(MediaItem.fromUri(uri)));player.prepare();player.play();
    view.postDelayed(()->{if(previewPlayer==player&&verified[0]==null){info.setText(tr("Vidéo inaccessible : vérifie les identifiants et le chemin RTSP."));releasePreview();}},10000);
   }catch(Exception error){releasePreview();info.setText(tr("Vidéo inaccessible : vérifie les identifiants et le chemin RTSP."));}
  });
  save.setOnClickListener(v->{if(verified[0]!=null){String url=verified[0],u=verified[1],pw=verified[2];if(saveDiscoveredCamera(slot,url,u,pw)){dialog.dismiss();}}});
 }
 private boolean saveDiscoveredCamera(int slot,String url,String user,String password){
  try{
   android.content.SharedPreferences prefs=getSharedPreferences("nautic_settings",MODE_PRIVATE);
   org.json.JSONObject cfg=cameraConfig();cfg.put("cam"+slot,url);
   if(!prefs.edit().putString("nautic-v04",cfg.toString()).commit())throw new IllegalStateException();
   getSharedPreferences(PREF,MODE_PRIVATE).edit().putString("username"+slot,user).putString("password"+slot,password).apply();
   cameraIndex=slot;baseUrl=url;autoSearchUsed=true;discovering=false;stopScan();releasePreview();
   // Preserve the established dual-view rule used by MainActivity.
   boolean dual=slot==1;try{dual=dual||java.util.Objects.equals(Uri.parse(url).getHost(),Uri.parse(TrematageAccess.address(this,TrematageAccess.index(this))).getHost());}catch(Exception ignored){}
   singleCamera=!dual||!CameraStreamPolicy.hasTapoQualityPair(Uri.parse(url).getPath());mobileOnly=false;buildViews();return true;
  }catch(Exception e){android.widget.Toast.makeText(this,tr("Sauvegarde impossible"),android.widget.Toast.LENGTH_LONG).show();return false;}
 }
 private void releasePreview(){if(previewPlayer!=null){ExoPlayer player=previewPlayer;previewPlayer=null;if(previewView!=null){previewView.setPlayer(null);previewView=null;}player.release();}}
 private void release(){for(int i=0;i<2;i++)if(players[i]!=null){ExoPlayer player=players[i];players[i]=null;views[i].setPlayer(null);player.release();}}
 @Override public void onConfigurationChanged(Configuration config){super.onConfigurationChanged(config);if(controls!=null)controls.close();if(!settingsOnly&&!discovering&&root!=null&&views[0]!=null)buildViews();}
 @Override protected void onStart(){super.onStart();activityStopped=false;trematageReceiver=TrematageAlerts.attach(this);int lens=mobileOnly?1:0;if(discovering&&scanInterrupted)showDiscovery();else if(root!=null&&!settingsOnly&&!discovering&&views[lens]!=null&&players[lens]==null)buildViews();}
 @Override protected void onStop(){activityStopped=true;if(trematageReceiver!=null){unregisterReceiver(trematageReceiver);trematageReceiver=null;}if(controls!=null)controls.close();release();if(discovering){scanInterrupted=true;stopScan();}if(previewDialog!=null)previewDialog.dismiss();releasePreview();super.onStop();}
 @Override public void onWindowFocusChanged(boolean hasFocus){
  super.onWindowFocusChanged(hasFocus);if(hasFocus)NauticFullscreen.apply(this);
 }

}
