package fr.nautic.test;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.widget.*;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Function help comes first; feedback and ratings are optional, explicitly sent by the user. */
final class SavFeedback {
 private static final String SAV_EMAIL="nauticrescue@gmail.com";
 private static final String[] CATEGORIES={"Anomalie","Suggestion","Amélioration","Question","Satisfaction"};
 private static int dp(Activity a,int n){return Math.round(n*a.getResources().getDisplayMetrics().density);}
 private static TextView label(Activity a,LinearLayout p,String text,int size,boolean bold){
  TextView v=new TextView(a);v.setText(NauticLanguage.text(a,text));v.setTextSize(size);if(bold)v.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
  v.setPadding(0,dp(a,5),0,dp(a,2));p.addView(v);return v;
 }
 private static GradientDrawable background(Activity a,int color,int stroke){
  GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(a,8));d.setStroke(dp(a,1),stroke);return d;
 }
 private static final class CategoryChoice {
  final Activity activity;final TextView[] chips=new TextView[CATEGORIES.length];int selected=-1;
  CategoryChoice(Activity a,LinearLayout page){activity=a;
   for(int start=0;start<CATEGORIES.length;start+=3){
    LinearLayout row=new LinearLayout(a);row.setGravity(Gravity.CENTER_VERTICAL);row.setOrientation(LinearLayout.HORIZONTAL);
    for(int i=start;i<Math.min(start+3,CATEGORIES.length);i++){
     final int choice=i;TextView chip=new TextView(a);chips[i]=chip;chip.setText(NauticLanguage.text(a,CATEGORIES[i]));chip.setTextSize(12);chip.setGravity(Gravity.CENTER);chip.setMinHeight(dp(a,34));chip.setPadding(dp(a,3),dp(a,3),dp(a,3),dp(a,3));chip.setFocusable(true);chip.setClickable(true);
     LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,1);lp.setMargins(dp(a,2),dp(a,2),dp(a,2),dp(a,2));row.addView(chip,lp);chip.setOnClickListener(v->{selected=selected==choice?-1:choice;refresh();});
    }
    // Keep the second row in the same three columns as the first.
    for(int i=Math.min(start+3,CATEGORIES.length);i<start+3;i++){
     Space spacer=new Space(a);LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(a,34),1);lp.setMargins(dp(a,2),dp(a,2),dp(a,2),dp(a,2));row.addView(spacer,lp);
    }
    page.addView(row,new LinearLayout.LayoutParams(-1,-2));
   }
   refresh();
  }
  void refresh(){for(int i=0;i<chips.length;i++){
   boolean active=i==selected;TextView chip=chips[i];chip.setSelected(active);chip.setTextColor(active?Color.WHITE:0xff243949);
   chip.setBackground(background(activity,active?0xff16758c:0xffeaf0f3,active?0xff16758c:0xffb5c6cf));
   chip.setContentDescription(NauticLanguage.text(activity,CATEGORIES[i])+(active?NauticLanguage.text(activity,", sélectionné"):""));
  }}
  String kind(boolean onlyRating){return selected>=0?CATEGORIES[selected]:(onlyRating?"Satisfaction":"Commentaire");}
 }
 /** Five compact touch targets; a second tap on the selected star clears the optional rating. */
 private static final class StarRating {
  final TextView[] stars=new TextView[5];int value=0;final String name;
  StarRating(Activity a,LinearLayout page,String title){
   name=title;LinearLayout group=new LinearLayout(a);group.setOrientation(LinearLayout.HORIZONTAL);group.setGravity(Gravity.CENTER_VERTICAL);
   TextView titleView=new TextView(a);titleView.setText(NauticLanguage.text(a,title));titleView.setTextSize(13);group.addView(titleView,new LinearLayout.LayoutParams(0,-2,1));
   LinearLayout row=new LinearLayout(a);row.setGravity(Gravity.CENTER_VERTICAL);
   for(int i=0;i<5;i++){
    final int score=i+1;TextView star=new TextView(a);stars[i]=star;star.setTextSize(22);star.setGravity(Gravity.CENTER);star.setFocusable(true);star.setClickable(true);
    row.addView(star,new LinearLayout.LayoutParams(dp(a,36),dp(a,32)));star.setOnClickListener(v->{value=value==score?0:score;refresh();});
   }
   group.addView(row,new LinearLayout.LayoutParams(-2,-2));page.addView(group,new LinearLayout.LayoutParams(-1,-2));
   refresh();
  }
  void refresh(){for(int i=0;i<stars.length;i++){boolean filled=i<value;TextView star=stars[i];star.setText(filled?"★":"☆");star.setTextColor(filled?0xffffde52:0xffb2c8d6);star.setSelected(filled);star.setContentDescription(name+" : "+(i+1)+" étoile"+(i==0?"":"s")+" sur 5"+(i+1==value?", sélectionnée":""));}}
  String encoded(){return value==0?"Non renseignée":value+"/5";}
 }
 /** Preferences are per SAV number; note help is a single explicit reading, never the note itself. */
 private static final class HelpReading {
  private static final String READ_KEY="sav-help-read-aloud-";
  private static final long MANUAL_DELAY=3000,VOICE_START_TIMEOUT=20000;
  final Activity activity;final SharedPreferences prefs;final Button button;final TextView status;final String help,preferenceKey;final Runnable expand;final boolean oneShot;
  final Handler handler=new Handler(Looper.getMainLooper());
  TextToSpeech speech;boolean enabled,closed;int generation;
  HelpReading(Activity activity,Button button,TextView status,String help,Runnable expand,int number,boolean oneShot){
   this.activity=activity;this.button=button;this.status=status;this.help=help;this.expand=expand;this.oneShot=oneShot;preferenceKey=READ_KEY+number;
   prefs=activity.getSharedPreferences("nautic_settings",Context.MODE_PRIVATE);
   enabled=!oneShot&&prefs.getBoolean(preferenceKey,true);updateButton();
   button.setOnClickListener(v->{
    enabled=!enabled;if(!oneShot)prefs.edit().putBoolean(preferenceKey,enabled).apply();updateButton();
    if(enabled)start();else{stop();clearMessage();expand.run();}
   });
  }
  void updateButton(){button.setText(NauticLanguage.text(activity,enabled?"Ne plus lire":"Lire"));button.setSelected(enabled);}
  void begin(){if(oneShot)expand.run();else if(enabled)start();else handler.postDelayed(expand,MANUAL_DELAY);}
  private void message(String text){status.setText(NauticLanguage.text(activity,text));status.setVisibility(View.VISIBLE);}
  private void clearMessage(){status.setVisibility(View.GONE);}
  private void stop(){
   generation++;handler.removeCallbacksAndMessages(null);
   if(speech!=null){TextToSpeech old=speech;speech=null;try{old.stop();}catch(Exception ignored){}try{old.shutdown();}catch(Exception ignored){}}
  }
  private boolean current(int token){return !closed&&enabled&&token==generation;}
  private void resetOneShot(){if(oneShot){enabled=false;updateButton();}}
  private void finish(int token){if(current(token)){stop();resetOneShot();expand.run();}}
  private void fail(int token,String reason){
   if(!current(token))return;
   stop();resetOneShot();message(reason);expand.run();
  }
  void start(){
   stop();if(closed)return;clearMessage();
   final int token=generation;
   final String unavailable="Synthèse vocale indisponible. Vérifie les paramètres vocaux Android.";
   // A cold Android engine may need many seconds. After three seconds the
   // report is available, but we keep the pending reading alive independently.
   final Runnable reveal=()->{if(current(token)){message("Initialisation de la voix…");expand.run();}};
   final Runnable voiceTimeout=()->fail(token,unavailable);
   handler.postDelayed(reveal,MANUAL_DELAY);
   handler.postDelayed(voiceTimeout,VOICE_START_TIMEOUT);
   try{
    speech=new TextToSpeech(activity.getApplicationContext(),initStatus->handler.post(()->{
     if(!current(token)||speech==null)return;
     if(initStatus!=TextToSpeech.SUCCESS){fail(token,unavailable);return;}
     String lang=prefs.getString("nautic-language","fr");
     Locale locale="es".equals(lang)?new Locale("es"):"de".equals(lang)?Locale.GERMAN:"it".equals(lang)?Locale.ITALIAN:"en".equals(lang)?Locale.ENGLISH:"nl".equals(lang)?new Locale("nl"):Locale.FRENCH;
     try{
      if(speech.setLanguage(locale)<TextToSpeech.LANG_AVAILABLE){
       fail(token,"Voix non disponible dans cette langue. Vérifie les données vocales Android.");return;
      }
      speech.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
      speech.setSpeechRate(1f);
      final String utterance="nautic-sav-help-"+token;
      speech.setOnUtteranceProgressListener(new UtteranceProgressListener(){
       @Override public void onStart(String id){handler.post(()->{
        if(!current(token)||!utterance.equals(id))return;
        handler.removeCallbacks(reveal);handler.removeCallbacks(voiceTimeout);
        clearMessage();
        AudioManager audio=(AudioManager)activity.getSystemService(Context.AUDIO_SERVICE);
        if(audio!=null&&audio.getStreamVolume(AudioManager.STREAM_MUSIC)==0)message("Le volume multimédia est à zéro.");
        // Missing completion callback must not trap the popup or leave speech running.
        handler.postDelayed(voiceTimeout,Math.min(120000L,Math.max(15000L,help.length()*180L)));
       });}
       @Override public void onDone(String id){if(utterance.equals(id))handler.post(()->finish(token));}
       @Override public void onError(String id){if(utterance.equals(id))handler.post(()->fail(token,unavailable));}
      });
      Bundle params=new Bundle();params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME,1f);
      if(speech.speak(help,TextToSpeech.QUEUE_FLUSH,params,utterance)==TextToSpeech.ERROR)fail(token,unavailable);
     }catch(Exception ignored){fail(token,unavailable);}
    }));
   }catch(Exception ignored){fail(token,unavailable);}
  }
  void close(){closed=true;stop();}
 }
 /** Read only an explicitly selected catalogue explanation. No SAV form or note
  * content is passed here, and the per-number automatic preference is untouched. */
 static void readExplanation(Activity activity,String title,String explanation){
  if(explanation==null||explanation.trim().isEmpty()||explanation.length()>4000)return;
  LinearLayout page=new LinearLayout(activity);page.setOrientation(LinearLayout.VERTICAL);page.setPadding(dp(activity,16),dp(activity,10),dp(activity,16),dp(activity,8));page.setBackgroundColor(0xff082438);
  LinearLayout top=new LinearLayout(activity);top.setGravity(Gravity.CENTER_VERTICAL);page.addView(top);
  TextView name=new TextView(activity);name.setText(title);name.setTextColor(Color.WHITE);name.setTypeface(Typeface.DEFAULT,Typeface.BOLD);top.addView(name,new LinearLayout.LayoutParams(0,-2,1));
  Button read=new Button(activity);read.setAllCaps(false);top.addView(read);
  ScrollView scroll=new ScrollView(activity);page.addView(scroll,new LinearLayout.LayoutParams(-1,-2));TextView text=new TextView(activity);text.setText(explanation);text.setTextColor(0xffffdf54);text.setTextSize(15);scroll.addView(text);
  TextView status=new TextView(activity);status.setTextColor(0xffffdf54);status.setVisibility(View.GONE);page.addView(status);
  AlertDialog dialog=new AlertDialog.Builder(activity).setView(page).setPositiveButton(NauticLanguage.text(activity,"Fermer"),null).create();
  HelpReading reading=new HelpReading(activity,read,status,explanation,()->{},0,true);
  dialog.setOnDismissListener(d->reading.close());dialog.setOnShowListener(d->read.performClick());dialog.show();
 }
 private static String functionHelp(String key,String description){
  switch(key){
   case "gpsCard": return "Contact rapide des services d’urgence. Choisis le service à joindre et prépare, si nécessaire, un message avec ta localisation.";
   case "notesCard": return "Rédige et conserve tes notes sur cet appareil. Tu peux emporter le texte ou transmettre son contenu au SAV. La liste des fonctions permet de signaler un problème précis.";
   case "nativeNotesCarry": return "Copie le texte dans le presse-papiers pour l’utiliser ailleurs, puis vide le bloc-notes.";
   case "batteryIndicator": return "Affiche le niveau de charge de la batterie de l’appareil Android.";
   case "nauticSettingsButton": return "Personnalise CheersBoat : carte, position, équipements, affichage, alertes et réglages de navigation.";
   default: return description==null||description.trim().isEmpty()?"Fonction CheersBoat":description;
  }
 }
 static void show(Activity activity,int number,String key,String description,String note){
  show(activity,number,key,description,note,null,-1);
 }
 static void show(Activity activity,int number,String key,String description,String note,Bitmap capture){
  show(activity,number,key,description,note,capture,-1);
 }
 static void show(Activity activity,int number,String key,String description,String note,Bitmap capture,int mailRequest){
  if(activity.isFinishing()||activity.isDestroyed()){SavScreenshot.discard(capture);return;}
  // Notes are private. Their fixed help is available on request; never speak the note.
  final boolean notesFeedback=number==39||number==391||"notesCard".equals(key)||"nativeNotesCarry".equals(key)||note!=null;

  LinearLayout panel=new LinearLayout(activity);panel.setOrientation(LinearLayout.VERTICAL);panel.setPadding(dp(activity,16),0,dp(activity,16),dp(activity,4));
  panel.setFocusableInTouchMode(true);
  LinearLayout page=new LinearLayout(activity);page.setOrientation(LinearLayout.VERTICAL);page.setPadding(0,dp(activity,2),0,dp(activity,2));
  ScrollView scroll=new ScrollView(activity);scroll.setFillViewport(true);scroll.addView(page,new ScrollView.LayoutParams(-1,-2));
  panel.addView(scroll,new LinearLayout.LayoutParams(-1,-2));
  // Number in the title for orientation; recipient remains only in the mail metadata.
  String help=functionHelp(key,description);
  TextView helpView=label(activity,page,help,15,true);helpView.setTextColor(0xffffdf54);helpView.setGravity(Gravity.START);
  Button readButton=new Button(activity);readButton.setAllCaps(false);readButton.setTextSize(11);readButton.setMinHeight(dp(activity,34));readButton.setMinimumHeight(0);readButton.setMinWidth(0);readButton.setMinimumWidth(0);readButton.setPadding(dp(activity,6),0,dp(activity,6),0);
  TextView readingStatus=new TextView(activity);readingStatus.setTextSize(12);readingStatus.setTextColor(0xffffdf54);readingStatus.setVisibility(View.GONE);
  page.addView(readingStatus,new LinearLayout.LayoutParams(-1,-2));
  LinearLayout feedback=new LinearLayout(activity);feedback.setOrientation(LinearLayout.VERTICAL);feedback.setVisibility(View.GONE);
  page.addView(feedback,new LinearLayout.LayoutParams(-1,-2));
  label(activity,feedback,"Ton retour",13,true);
  CategoryChoice category=new CategoryChoice(activity,feedback);
  EditText comment=new EditText(activity);
  comment.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_MULTI_LINE|InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
  comment.setGravity(Gravity.TOP|Gravity.START);comment.setTextSize(14);comment.setTextColor(0xff15202a);comment.setHintTextColor(0xff657783);
  comment.setBackground(background(activity,Color.WHITE,0xffb5c6cf));comment.setPadding(dp(activity,10),dp(activity,8),dp(activity,10),dp(activity,8));
  comment.setHint(NauticLanguage.text(activity,"Commentaire (facultatif)"));comment.setVerticalScrollBarEnabled(true);comment.setHorizontallyScrolling(false);
  if(note!=null)comment.setText(note);
  LinearLayout.LayoutParams commentLayout=new LinearLayout.LayoutParams(-1,dp(activity,88));commentLayout.setMargins(0,dp(activity,4),0,dp(activity,2));feedback.addView(comment,commentLayout);
  // The snapshot is local and only in memory until the user expressly asks to attach it.
  final Switch attachCapture=new Switch(activity);
  attachCapture.setText(NauticLanguage.text(activity,"Joindre la capture d’écran"));attachCapture.setTextSize(13);attachCapture.setChecked(false);
  if(capture!=null&&!capture.isRecycled()){
   LinearLayout attachmentRow=new LinearLayout(activity);attachmentRow.setOrientation(LinearLayout.HORIZONTAL);attachmentRow.setGravity(Gravity.CENTER_VERTICAL);
   attachmentRow.addView(attachCapture,new LinearLayout.LayoutParams(0,dp(activity,38),1));
   Button preview=new Button(activity);preview.setText(NauticLanguage.text(activity,"Voir"));preview.setTextSize(12);preview.setAllCaps(false);preview.setMinHeight(0);preview.setMinimumHeight(0);preview.setPadding(dp(activity,8),0,dp(activity,8),0);preview.setContentDescription(NauticLanguage.text(activity,"Vérifier la capture d’écran avant l’envoi"));
   attachmentRow.addView(preview,new LinearLayout.LayoutParams(dp(activity,66),dp(activity,36)));feedback.addView(attachmentRow,new LinearLayout.LayoutParams(-1,-2));
   preview.setOnClickListener(v->{
    if(capture.isRecycled())return;
    ImageView image=new ImageView(activity);image.setImageBitmap(capture);image.setAdjustViewBounds(true);image.setScaleType(ImageView.ScaleType.FIT_CENTER);
    image.setContentDescription(NauticLanguage.text(activity,"Capture de CheersBoat au moment du choix SAV"));
    image.setMaxHeight(Math.max(dp(activity,100),activity.getResources().getDisplayMetrics().heightPixels-dp(activity,150)));
    new AlertDialog.Builder(activity).setTitle("Capture SAV · "+number).setView(image).setPositiveButton(NauticLanguage.text(activity,"Fermer"),null).show();
   });
  }
  // One scrolling body keeps every control reachable when Android shows the keyboard.
  LinearLayout ratings=new LinearLayout(activity);ratings.setOrientation(LinearLayout.VERTICAL);
  android.view.View separator=new android.view.View(activity);separator.setBackgroundColor(0xff53636e);
  ratings.addView(separator,new LinearLayout.LayoutParams(-1,dp(activity,1)));
  label(activity,ratings,"Satisfaction (facultatif)",13,true);
  StarRating functionRating=new StarRating(activity,ratings,"Fonction");StarRating generalRating=new StarRating(activity,ratings,"Générale");
  ratings.setVisibility(View.GONE);
  page.addView(ratings,new LinearLayout.LayoutParams(-1,-2));
  TextView title=new TextView(activity);title.setText("SAV CheersBoat · "+number);title.setTextSize(20);title.setTypeface(Typeface.DEFAULT,Typeface.BOLD);title.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);title.setPadding(dp(activity,16),dp(activity,12),dp(activity,16),dp(activity,6));
  LinearLayout titleRow=new LinearLayout(activity);titleRow.setOrientation(LinearLayout.HORIZONTAL);titleRow.setGravity(Gravity.CENTER_VERTICAL);titleRow.setPadding(0,0,dp(activity,10),0);titleRow.addView(title,new LinearLayout.LayoutParams(0,-2,1));titleRow.addView(readButton,new LinearLayout.LayoutParams(-2,dp(activity,38)));
  AlertDialog dialog=new AlertDialog.Builder(activity).setCustomTitle(titleRow).setView(panel).setNegativeButton(NauticLanguage.text(activity,"Fermer"),null).setPositiveButton(NauticLanguage.text(activity,"Préparer le mail"),null).create();
  Runnable expand=()->{
   if(!dialog.isShowing()||feedback.getVisibility()==View.VISIBLE)return;
   feedback.setVisibility(View.VISIBLE);ratings.setVisibility(View.VISIBLE);
   scroll.setLayoutParams(new LinearLayout.LayoutParams(-1,0,1));
   dialog.getButton(AlertDialog.BUTTON_POSITIVE).setVisibility(View.VISIBLE);
   Window window=dialog.getWindow();
   if(window!=null){
    int available=activity.getResources().getDisplayMetrics().heightPixels-dp(activity,16);
    window.setLayout(window.getAttributes().width,Math.min(dp(activity,520),Math.max(dp(activity,200),available)));
   }
  };
  HelpReading reading=new HelpReading(activity,readButton,readingStatus,helpView.getText().toString(),expand,number,notesFeedback);
  dialog.setOnDismissListener(d->{reading.close();SavScreenshot.discard(capture);});
  dialog.setOnShowListener(d->{
   Window window=dialog.getWindow();
   if(window!=null){
    window.setGravity(Gravity.TOP|Gravity.CENTER_HORIZONTAL);
    // Initially fit only the help. Expansion restores the existing fixed form size.
    window.setLayout(window.getAttributes().width,WindowManager.LayoutParams.WRAP_CONTENT);
    window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE|WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN);
   }
   panel.requestFocus();
   if(!notesFeedback)dialog.getButton(AlertDialog.BUTTON_POSITIVE).setVisibility(View.GONE);
   reading.begin();
   dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
    String recipient=SAV_EMAIL;String version="inconnue";try{version=activity.getPackageManager().getPackageInfo(activity.getPackageName(),0).versionName;}catch(Exception ignored){}
    String message=comment.getText().toString();
    boolean withCapture=capture!=null&&!capture.isRecycled()&&attachCapture.isChecked();
    if(message.trim().isEmpty()&&functionRating.value==0&&generalRating.value==0&&!withCapture){comment.setError(NauticLanguage.text(activity,capture==null?"Saisir un commentaire ou une satisfaction":"Saisir un commentaire, une satisfaction ou joindre une capture"));return;}
    String kind=category.kind(message.trim().isEmpty()&&!withCapture);
    String subject="[CheersBoat SAV] #"+number+" · "+kind+" · "+version;
    String body="CHEERSBOAT SAV\nDate : "+new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssZ",Locale.ROOT).format(new Date())+"\nVersion : "+version+"\nFonction : "+number+" / "+key+"\nDescription : "+description+"\nType : "+kind+"\nSatisfaction fonction : "+functionRating.encoded()+"\nSatisfaction générale : "+generalRating.encoded()+"\n\nCommentaire :\n"+message;
    try{
     if(withCapture){
      SavScreenshot.prepareMail(activity,number,recipient,subject,body,capture);dialog.dismiss();return;
     }
     Intent mail=new Intent(Intent.ACTION_SENDTO,Uri.parse("mailto:"+Uri.encode(recipient,"@")+"?subject="+Uri.encode(subject)+"&body="+Uri.encode(body)));
     mail.putExtra(Intent.EXTRA_SUBJECT,subject);mail.putExtra(Intent.EXTRA_TEXT,body);
     if(mailRequest>=0)activity.startActivityForResult(mail,mailRequest);else activity.startActivity(mail);dialog.dismiss();
    }catch(Exception e){Toast.makeText(activity,NauticLanguage.text(activity,withCapture?"Impossible de joindre la capture. Le contenu reste ici ; tu peux décocher la capture.":"Application mail indisponible. Le contenu reste ici."),Toast.LENGTH_LONG).show();}
   });
  });
  dialog.show();
 }
}
