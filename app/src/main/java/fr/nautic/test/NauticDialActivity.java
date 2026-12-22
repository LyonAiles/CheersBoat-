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
public final class NauticDialActivity extends Activity {
 private EditText number;private LinearLayout dial;private NauticPhonePanel calls;
 private boolean showingCalls,observing;
 private final Runnable callObserver=()->{if(showingCalls){NauticInCallService s=NauticInCallService.instance();if(s==null||s.dashboardCall()==null)finish();}};
 private static final int CALL_PERMISSION=411;
 private String tr(String fr,String en,String nl){return NauticLanguage.text(this,fr,en,nl);}
 private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  LinearLayout page=new LinearLayout(this);page.setOrientation(LinearLayout.VERTICAL);page.setPadding(dp(12),dp(18),dp(12),dp(12));page.setBackgroundColor(0xff092738);setContentView(page);
  calls=new NauticPhonePanel(this,false);page.addView(calls,new LinearLayout.LayoutParams(-1,-2));
  dial=new LinearLayout(this);dial.setOrientation(LinearLayout.VERTICAL);page.addView(dial);
  number=new EditText(this);number.setSingleLine(true);number.setTextColor(0xffe6f6fc);number.setTextSize(24);number.setInputType(android.text.InputType.TYPE_CLASS_PHONE);number.setHint(tr("Numéro","Number","Nummer"));dial.addView(number);
  for(String set:new String[]{"123","456","789","*0#+"}){LinearLayout row=new LinearLayout(this);dial.addView(row);for(char c:set.toCharArray()){Button b=new Button(this);b.setText(String.valueOf(c));row.addView(b,new LinearLayout.LayoutParams(0,dp(48),1));b.setOnClickListener(v->number.append(String.valueOf(c)));}}
  Button call=new Button(this);call.setText(tr("Appeler","Call","Bellen"));dial.addView(call);call.setOnClickListener(v->place());
  Button close=new Button(this);close.setText(tr("Retour","Back","Terug"));page.addView(close);close.setOnClickListener(v->finish());
  apply(getIntent());
 }
 @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);apply(intent);}
 private void apply(Intent i){
  boolean forCall="fr.nautic.SHOW_CALLS".equals(i.getAction());showingCalls=forCall;dial.setVisibility(forCall?View.GONE:View.VISIBLE);
  if(Build.VERSION.SDK_INT>=27){setShowWhenLocked(forCall);setTurnScreenOn(forCall);}else if(forCall)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED|WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED|WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
  if(!forCall&&i.getData()!=null&&"tel".equals(i.getData().getScheme()))number.setText(i.getData().getSchemeSpecificPart());if(forCall&&observing)callObserver.run();
 }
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
