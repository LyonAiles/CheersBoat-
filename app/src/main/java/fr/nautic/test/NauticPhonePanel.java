package fr.nautic.test;

import android.app.*;
import android.content.*;
import android.telecom.*;
import android.os.SystemClock;
import android.view.*;
import android.widget.*;
import java.util.Map;

/** Shared live controls: dashboard banner or standalone incoming-call screen. */
final class NauticPhonePanel extends LinearLayout {
 private final Activity host;
 private final Runnable observer=this::refresh;
 private final boolean compact;
 private boolean attached,dashboardControlsAvailable;
 void dashboardControlsAvailable(){dashboardControlsAvailable=true;refresh();}
 NauticPhonePanel(Activity host,boolean compact){
  super(host);this.host=host;this.compact=compact;setOrientation(VERTICAL);
  setPadding(dp(7),dp(4),dp(7),dp(4));setBackgroundColor(0xf2113748);setVisibility(GONE);
 }
 private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 private String tr(String fr,String en,String nl){return NauticLanguage.text(host,fr,en,nl);}
 @Override protected void onAttachedToWindow(){super.onAttachedToWindow();if(!attached){attached=true;NauticInCallService.subscribe(observer);}}
 @Override protected void onDetachedFromWindow(){if(attached){NauticInCallService.unsubscribe(observer);attached=false;}super.onDetachedFromWindow();}
 private Button button(LinearLayout row,String label,int color,Runnable click){
  Button b=new Button(host);b.setText(label);b.setTextSize(compact?11:18);b.setAllCaps(false);b.setTextColor(0xfff0f9fc);b.setBackgroundColor(color);b.setMinHeight(dp(44));b.setMinimumHeight(dp(44));LinearLayout.LayoutParams lp=new LayoutParams(0,dp(compact?46:62),1);lp.setMargins(dp(2),dp(2),dp(2),dp(2));row.addView(b,lp);b.setOnClickListener(v->click.run());return b;
 }
 private TextView text(String value){TextView t=new TextView(host);t.setText(value);t.setTextColor(0xffe6f4f8);t.setTextSize(compact?12:22);t.setGravity(Gravity.CENTER);return t;}
 private void refresh(){
  NauticInCallService service=NauticInCallService.instance();removeAllViews();
  if(service==null||service.snapshot().isEmpty()){setVisibility(GONE);return;}
  if(compact&&dashboardControlsAvailable&&service.dashboardCall()!=null){setVisibility(GONE);return;}
  setVisibility(VISIBLE);
  for(Map.Entry<Integer,Call> entry:service.snapshot().entrySet()){
   final int id=entry.getKey();Call c=entry.getValue();if(!NauticInCallService.live(c))continue;
   String number=NauticInCallService.number(c);addView(text(NauticInCallService.status(host,c)+(number.isEmpty()?"":" · "+number)));
   if(c.getState()==Call.STATE_ACTIVE&&c.getDetails()!=null&&c.getDetails().getConnectTimeMillis()>0){
    Chronometer timer=new Chronometer(host);timer.setTextColor(0xffe6f4f8);timer.setGravity(Gravity.CENTER);timer.setBase(SystemClock.elapsedRealtime()-Math.max(0,System.currentTimeMillis()-c.getDetails().getConnectTimeMillis()));timer.start();addView(timer);
   }
   LinearLayout row=new LinearLayout(host);row.setGravity(Gravity.CENTER);addView(row,new LayoutParams(-1,-2));
   if(NauticInCallService.ringing(c)){button(row,tr("Décrocher","Answer","Opnemen"),0xff18765e,()->service.command(id,"answer"));button(row,tr("Refuser","Decline","Weigeren"),0xff9e3037,()->service.command(id,"reject"));}
   else{
    CallAudioState audio=service.getCallAudioState();
    button(row,audio!=null&&audio.getRoute()==CallAudioState.ROUTE_SPEAKER?tr("HP : ON","Speaker: ON","Luidspreker: AAN"):tr("Haut-parleur","Speaker","Luidspreker"),0xff215c70,service::speaker);
    button(row,audio!=null&&audio.isMuted()?tr("Micro coupé","Muted","Gedempt"):tr("Micro","Mic","Microfoon"),0xff215c70,service::mute);
    LinearLayout end=new LinearLayout(host);addView(end,new LayoutParams(-1,-2));
    button(end,tr("Raccrocher","Hang up","Ophangen"),0xffa82f37,()->service.command(id,"hangup"));
    if(c.getState()==Call.STATE_ACTIVE||c.getState()==Call.STATE_HOLDING){
     LinearLayout extra=new LinearLayout(host);addView(extra,new LayoutParams(-1,-2));
     if(c.getDetails()!=null&&(c.getDetails().can(Call.Details.CAPABILITY_HOLD)||c.getState()==Call.STATE_HOLDING))button(extra,c.getState()==Call.STATE_HOLDING?tr("Reprendre","Resume","Hervatten"):tr("Attente","Hold","Wacht"),0xff215c70,()->service.command(id,"hold"));
     if(c.getState()==Call.STATE_ACTIVE)button(extra,tr("Clavier","Keypad","Toetsen"),0xff215c70,()->keypad(c));
    }
   }
  }
  if(getChildCount()==0)setVisibility(GONE);
 }
 private void keypad(Call call){
  LinearLayout grid=new LinearLayout(host);grid.setOrientation(VERTICAL);
  for(String digits:new String[]{"123","456","789","*0#"}){LinearLayout row=new LinearLayout(host);grid.addView(row);for(char digit:digits.toCharArray()){
   Button b=button(row,String.valueOf(digit),0xff215c70,()->{if(call.getState()==Call.STATE_ACTIVE){call.playDtmfTone(digit);new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(call::stopDtmfTone,160);}});
  }}
  AlertDialog dialog=new AlertDialog.Builder(host).setTitle(tr("Clavier","Keypad","Toetsen")).setView(grid).setPositiveButton(tr("Fermer","Close","Sluiten"),null).create();dialog.setOnDismissListener(d->call.stopDtmfTone());dialog.show();
 }
}
