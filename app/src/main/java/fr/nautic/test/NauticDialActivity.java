package fr.nautic.test;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.telecom.TelecomManager;
import android.view.*;
import android.widget.*;

/** ACTION_DIAL is always a confirmation screen, never a call on launch. */
public class NauticDialActivity extends Activity {
 private EditText number;private LinearLayout dial;private NauticPhonePanel calls;
 private boolean showingCalls,observing;
 private PhoneVoiceController phoneVoice;
 private CallTouchGuard callTouchGuard;
 private TextView voiceStatus;
 private final Runnable callObserver=()->{if(showingCalls){NauticInCallService s=NauticInCallService.instance();if(s==null||s.dashboardCall()==null)closePhoneScreen();}};
 private static final int CALL_PERMISSION=411;
 private String tr(String fr,String en,String nl){return NauticLanguage.text(this,fr,en,nl);}
 private int dp(int n){return NauticPhoneTheme.dp(this,n);}
 private void closePhoneScreen(){if(this instanceof NauticCallScreenActivity&&isTaskRoot())finishAndRemoveTask();else finish();}
 private Button dialButton(String text,int color){Button b=new Button(this);b.setText(text);NauticPhoneTheme.style(b,color,18);return b;}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);callTouchGuard=new CallTouchGuard(this,event->super.dispatchTouchEvent(event));
  getWindow().setStatusBarColor(NauticPhoneTheme.INK);getWindow().setNavigationBarColor(NauticPhoneTheme.INK);
  getWindow().getDecorView().setSystemUiVisibility(0);
  ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.setBackground(NauticPhoneTheme.background());setContentView(scroll);
  FrameLayout frame=new FrameLayout(this);scroll.addView(frame,new ScrollView.LayoutParams(-1,-2));
  LinearLayout page=new LinearLayout(this);page.setOrientation(LinearLayout.VERTICAL);page.setPadding(dp(16),dp(26),dp(16),dp(22));
  int width=Math.min(getResources().getDisplayMetrics().widthPixels,dp(460));
  FrameLayout.LayoutParams pageParams=new FrameLayout.LayoutParams(width,-2,Gravity.TOP|Gravity.CENTER_HORIZONTAL);frame.addView(page,pageParams);
  TextView brand=NauticPhoneTheme.label(this,"⚓  CheersBoat",24,NauticPhoneTheme.CYAN);brand.setTypeface(android.graphics.Typeface.SERIF,android.graphics.Typeface.BOLD_ITALIC);brand.setPadding(0,0,0,dp(18));page.addView(brand);
  calls=new NauticPhonePanel(this,false);page.addView(calls,new LinearLayout.LayoutParams(-1,-2));
  if(this instanceof NauticCallScreenActivity){
   voiceStatus=NauticPhoneTheme.label(this,"",14,NauticPhoneTheme.MUTED);
   voiceStatus.setVisibility(View.GONE);page.addView(voiceStatus);
   phoneVoice=new PhoneVoiceController(this,null,(enabled,status)->{voiceStatus.setVisibility(enabled?View.VISIBLE:View.GONE);voiceStatus.setText(NauticLanguage.text(this,status));});
  }
  dial=new LinearLayout(this);dial.setOrientation(LinearLayout.VERTICAL);dial.setPadding(dp(12),dp(12),dp(12),dp(12));dial.setBackground(NauticPhoneTheme.surface(this,NauticPhoneTheme.PANEL,0xff478aa0,22));page.addView(dial);
  number=new EditText(this);number.setSingleLine(true);number.setTextColor(NauticPhoneTheme.TEXT);number.setHintTextColor(NauticPhoneTheme.MUTED);number.setTextSize(24);number.setInputType(android.text.InputType.TYPE_CLASS_PHONE);number.setHint(tr("Numéro","Number","Nummer"));number.setBackground(NauticPhoneTheme.surface(this,NauticPhoneTheme.INK,0xff478aa0,14));number.setPadding(dp(12),dp(10),dp(12),dp(10));dial.addView(number);
  for(String set:new String[]{"123","456","789","*0#+"}){LinearLayout row=new LinearLayout(this);dial.addView(row);for(char c:set.toCharArray()){Button b=dialButton(String.valueOf(c),NauticPhoneTheme.BLUE);LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(50),1);lp.setMargins(dp(3),dp(3),dp(3),dp(3));row.addView(b,lp);b.setOnClickListener(v->number.append(String.valueOf(c)));}}
  Button call=dialButton(tr("Appeler","Call","Bellen"),NauticPhoneTheme.GREEN);dial.addView(call,new LinearLayout.LayoutParams(-1,dp(58)));call.setOnClickListener(v->place());
  Button close=dialButton(tr("Réduire","Minimize","Minimaliseren"),NauticPhoneTheme.INK);LinearLayout.LayoutParams closeParams=new LinearLayout.LayoutParams(-1,dp(48));closeParams.topMargin=dp(12);page.addView(close,closeParams);close.setOnClickListener(v->closePhoneScreen());
  apply(getIntent());
 }
 @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);apply(intent);}
 private void apply(Intent i){
  boolean forCall=this instanceof NauticCallScreenActivity;showingCalls=forCall;dial.setVisibility(forCall?View.GONE:View.VISIBLE);
  if(Build.VERSION.SDK_INT>=27){setShowWhenLocked(forCall);setTurnScreenOn(forCall);}else if(forCall)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED|WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED|WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
  if(!forCall&&i.getData()!=null&&"tel".equals(i.getData().getScheme()))number.setText(i.getData().getSchemeSpecificPart());if(forCall&&observing)callObserver.run();
 }
 @Override protected void onResume(){super.onResume();if(callTouchGuard!=null)callTouchGuard.resume();if(phoneVoice!=null)phoneVoice.resume();}
 @Override protected void onPause(){if(callTouchGuard!=null)callTouchGuard.pause();if(phoneVoice!=null)phoneVoice.pause();super.onPause();}
 @Override protected void onDestroy(){if(callTouchGuard!=null)callTouchGuard.pause();if(phoneVoice!=null)phoneVoice.close();super.onDestroy();}
 @Override public boolean dispatchTouchEvent(android.view.MotionEvent event){return callTouchGuard!=null&&callTouchGuard.consume(event)||super.dispatchTouchEvent(event);}
 @Override public void onWindowFocusChanged(boolean focused){super.onWindowFocusChanged(focused);if(phoneVoice!=null)phoneVoice.focus(focused);}
 @Override protected void onStart(){super.onStart();if(!observing){observing=true;NauticInCallService.subscribe(callObserver);}}
 @Override protected void onStop(){if(observing){observing=false;NauticInCallService.unsubscribe(callObserver);}super.onStop();}
 private void place(){
  String value=number.getText().toString().trim().replaceAll("[ .()\\-]","");
  if(!value.matches("[+]?[0-9]{2,15}")){Toast.makeText(this,tr("Numéro invalide","Invalid number","Ongeldig nummer"),Toast.LENGTH_SHORT).show();return;}
  if(checkSelfPermission(Manifest.permission.CALL_PHONE)!=PackageManager.PERMISSION_GRANTED){requestPermissions(new String[]{Manifest.permission.CALL_PHONE},CALL_PERMISSION);return;}
  try{TelecomManager manager=getSystemService(TelecomManager.class);if(manager==null)throw new IllegalStateException();manager.placeCall(Uri.fromParts("tel",value,null),new Bundle());if(getIntent().getBooleanExtra("returnToDashboard",false))finish();else dial.setVisibility(View.GONE);}
  catch(Exception e){Toast.makeText(this,tr("Appel indisponible","Call unavailable","Oproep niet beschikbaar"),Toast.LENGTH_LONG).show();}
 }
}
