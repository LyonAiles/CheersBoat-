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
  setPadding(dp(2),dp(2),dp(2),dp(2));setVisibility(GONE);
 }
 private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 private String tr(String fr,String en,String nl){return NauticLanguage.text(host,fr,en,nl);}
 @Override protected void onAttachedToWindow(){super.onAttachedToWindow();if(!attached){attached=true;NauticInCallService.subscribe(observer);}}
 @Override protected void onDetachedFromWindow(){if(attached){NauticInCallService.unsubscribe(observer);attached=false;}super.onDetachedFromWindow();}
 private Button button(LinearLayout row,String label,int color,Runnable click){
  Button b=new Button(host);b.setText(label);NauticPhoneTheme.style(b,color,compact?12:16);
  LinearLayout.LayoutParams lp=new LayoutParams(0,dp(compact?48:62),1);lp.setMargins(dp(4),dp(4),dp(4),dp(4));row.addView(b,lp);b.setOnClickListener(v->click.run());return b;
 }
 private TextView text(String value){return NauticPhoneTheme.label(host,value,compact?12:24,NauticPhoneTheme.TEXT);}
 private void refresh(){
  NauticInCallService service=NauticInCallService.instance();removeAllViews();
  if(service==null||service.snapshot().isEmpty()){setVisibility(GONE);return;}
  if(compact&&dashboardControlsAvailable&&service.dashboardCall()!=null){setVisibility(GONE);return;}
  setVisibility(VISIBLE);
  for(Map.Entry<Integer,Call> entry:service.snapshot().entrySet()){
   final int id=entry.getKey();Call c=entry.getValue();if(!NauticInCallService.live(c))continue;
   LinearLayout card=new LinearLayout(host);card.setOrientation(VERTICAL);card.setPadding(dp(12),dp(18),dp(12),dp(16));card.setBackground(NauticPhoneTheme.surface(host,NauticPhoneTheme.PANEL,0xff478aa0,24));LinearLayout.LayoutParams cardParams=new LayoutParams(-1,-2);cardParams.bottomMargin=dp(12);addView(card,cardParams);
   String number=NauticInCallService.correspondent(c);TextView status=NauticPhoneTheme.label(host,NauticInCallService.status(host,c),16,NauticInCallService.ringing(c)?0xff93ebc4:NauticPhoneTheme.CYAN);card.addView(status);
   if(!number.isEmpty()){TextView caller=text(number);caller.setTypeface(android.graphics.Typeface.DEFAULT,android.graphics.Typeface.BOLD);card.addView(caller);}
   if(c.getState()==Call.STATE_ACTIVE&&c.getDetails()!=null&&c.getDetails().getConnectTimeMillis()>0){
    Chronometer timer=new Chronometer(host);timer.setTextColor(NauticPhoneTheme.CYAN);timer.setTextSize(30);timer.setTypeface(android.graphics.Typeface.MONOSPACE);timer.setGravity(Gravity.CENTER);timer.setBase(SystemClock.elapsedRealtime()-Math.max(0,System.currentTimeMillis()-c.getDetails().getConnectTimeMillis()));timer.start();card.addView(timer);
   }
   LinearLayout row=new LinearLayout(host);row.setGravity(Gravity.CENTER);card.addView(row,new LayoutParams(-1,-2));
   if(NauticInCallService.ringing(c)){button(row,tr("Décrocher","Answer","Opnemen"),NauticPhoneTheme.GREEN,()->service.command(id,"answer"));button(row,tr("Refuser","Decline","Weigeren"),NauticPhoneTheme.RED,()->service.command(id,"reject"));}
   else{
    CallAudioState audio=service.getCallAudioState();
    button(row,audio!=null&&audio.getRoute()==CallAudioState.ROUTE_SPEAKER?tr("HP : ON","Speaker: ON","Luidspreker: AAN"):tr("Haut-parleur","Speaker","Luidspreker"),NauticPhoneTheme.BLUE,service::speaker);
    button(row,audio!=null&&audio.isMuted()?tr("Micro coupé","Muted","Gedempt"):tr("Micro","Mic","Microfoon"),NauticPhoneTheme.BLUE,service::mute);
    LinearLayout end=new LinearLayout(host);card.addView(end,new LayoutParams(-1,-2));
    Button hangup=button(end,tr("☎  Raccrocher","☎  Hang up","☎  Ophangen"),NauticPhoneTheme.RED,()->service.command(id,"hangup"));hangup.setTextSize(20);
    if(c.getState()==Call.STATE_ACTIVE||c.getState()==Call.STATE_HOLDING){
     LinearLayout extra=new LinearLayout(host);card.addView(extra,new LayoutParams(-1,-2));
     if(c.getDetails()!=null&&(c.getDetails().can(Call.Details.CAPABILITY_HOLD)||c.getState()==Call.STATE_HOLDING))button(extra,c.getState()==Call.STATE_HOLDING?tr("Reprendre","Resume","Hervatten"):tr("Attente","Hold","Wacht"),NauticPhoneTheme.BLUE,()->service.command(id,"hold"));
     if(c.getState()==Call.STATE_ACTIVE)button(extra,tr("Clavier","Keypad","Toetsen"),NauticPhoneTheme.BLUE,()->keypad(c));
    }
   }
  }
  if(getChildCount()==0)setVisibility(GONE);
 }
 private void keypad(Call call){
  LinearLayout grid=new LinearLayout(host);grid.setOrientation(VERTICAL);grid.setPadding(dp(8),dp(8),dp(8),dp(8));grid.setBackground(NauticPhoneTheme.surface(host,NauticPhoneTheme.PANEL,0xff478aa0,16));
  for(String digits:new String[]{"123","456","789","*0#"}){LinearLayout row=new LinearLayout(host);grid.addView(row);for(char digit:digits.toCharArray()){
   Button b=button(row,String.valueOf(digit),NauticPhoneTheme.BLUE,()->{if(call.getState()==Call.STATE_ACTIVE){call.playDtmfTone(digit);new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(call::stopDtmfTone,160);}});
  }}
  AlertDialog dialog=new AlertDialog.Builder(host).setTitle(tr("Clavier","Keypad","Toetsen")).setView(grid).setPositiveButton(tr("Fermer","Close","Sluiten"),null).create();dialog.setOnDismissListener(d->call.stopDtmfTone());dialog.show();if(dialog.getWindow()!=null)dialog.getWindow().setBackgroundDrawable(NauticPhoneTheme.surface(host,NauticPhoneTheme.INK,0xff478aa0,16));dialog.getButton(AlertDialog.BUTTON_POSITIVE).setTextColor(NauticPhoneTheme.CYAN);
 }
}
