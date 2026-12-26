package fr.nautic.test;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.os.*;
import android.text.*;
import android.view.*;
import android.view.inputmethod.InputMethodManager;
import android.widget.*;
import java.io.*;

/** Local draft, saved on edits and close. Export clears it only after successful file closure. */
final class NotesPad {
 static final int SAVE_FILE=231, SAV_MAIL=232, DICTATION=233;
 private final Activity activity;private final Runnable dismissed,showNumbers,hideNumbers;
 private final android.content.SharedPreferences prefs;
 private Dialog dialog;private EditText editor;
 NotesPad(Activity activity,Runnable dismissed,Runnable showNumbers,Runnable hideNumbers){this.activity=activity;this.dismissed=dismissed;this.showNumbers=showNumbers;this.hideNumbers=hideNumbers;prefs=activity.getSharedPreferences("nautic_notes",0);}
 boolean isShowing(){return dialog!=null&&dialog.isShowing();}
 private String tr(String fr,String en,String nl){return NauticLanguage.text(activity,fr,en,nl);}
 private int dp(int n){return (int)(n*activity.getResources().getDisplayMetrics().density+.5f);}
 private void save(){if(editor!=null)prefs.edit().putString("draft",editor.getText().toString()).commit();}
 void show(boolean savActive){show(savActive,false);}
 void show(boolean savActive,boolean locating){
  if(isShowing())return;
  dialog=new Dialog(activity);dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
  LinearLayout page=new LinearLayout(activity);page.setOrientation(LinearLayout.VERTICAL);page.setPadding(dp(12),dp(10),dp(12),dp(10));page.setBackgroundColor(0xff082438);
  LinearLayout bar=new LinearLayout(activity);bar.setGravity(Gravity.CENTER_VERTICAL);
  TextView title=new TextView(activity);title.setText(tr("Bloc-notes","Notepad","Notitieblok"));title.setTextColor(Color.WHITE);title.setTextSize(21);bar.addView(title,new LinearLayout.LayoutParams(0,-2,1));
  Button close=new Button(activity);close.setText("✕");close.setContentDescription(tr("Mémoriser et fermer","Save and close","Opslaan en sluiten"));close.setOnClickListener(v->dialog.dismiss());bar.addView(close,new LinearLayout.LayoutParams(dp(56),dp(48)));page.addView(bar);
  editor=new EditText(activity);editor.setTextColor(Color.WHITE);editor.setHintTextColor(0xffa4c2d5);editor.setHint(tr("Écrire une note…","Write a note…","Schrijf een notitie…"));editor.setGravity(Gravity.TOP);editor.setTextSize(18);editor.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_MULTI_LINE|InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);editor.setHorizontallyScrolling(false);editor.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_EXTRACT_UI);
  editor.setText(prefs.getString("draft",""));editor.setSelection(editor.length());
  editor.addTextChangedListener(new TextWatcher(){public void beforeTextChanged(CharSequence s,int start,int count,int after){}public void onTextChanged(CharSequence s,int start,int before,int count){prefs.edit().putString("draft",s.toString()).apply();}public void afterTextChanged(Editable e){}});
  page.addView(editor,new LinearLayout.LayoutParams(-1,0,1));
  Button voice=new Button(activity);voice.setText(tr("🎙 Dicter une note","🎙 Dictate a note","🎙 Dicteer een notitie"));voice.setAllCaps(false);voice.setContentDescription(tr("Dicter une note avec la reconnaissance vocale Android","Dictate a note with Android speech recognition","Dicteer een notitie met Android-spraakherkenning"));voice.setOnClickListener(v->dictate());page.addView(voice,new LinearLayout.LayoutParams(-1,-2));
  Button carry=new Button(activity);
  carry.setText(tr("Emporter","Copy and clear","Kopiëren en wissen"));
  carry.setContentDescription(tr("Emporter tout le texte du bloc-notes","Copy all notepad text and clear it","Kopieer alle tekst en wis het notitieblok"));
  carry.setOnClickListener(v->carryNotes());
  if(savActive||locating){
   LinearLayout carryRow=new LinearLayout(activity);carryRow.setGravity(Gravity.CENTER_VERTICAL);
   carryRow.addView(carry,new LinearLayout.LayoutParams(0,-2,1));
   Button number=new Button(activity);number.setText("391");number.setTextSize(11);number.setTextColor(0xff071d2f);number.setBackgroundColor(0x99ffe24b);number.setPadding(0,0,0,0);number.setMinWidth(0);number.setMinimumWidth(0);number.setContentDescription(NauticLanguage.text(activity,"SAV 391 : Emporter le contenu du bloc-notes"));
   LinearLayout.LayoutParams badge=new LinearLayout.LayoutParams(dp(42),dp(36));badge.leftMargin=dp(4);carryRow.addView(number,badge);
   final boolean[] capturing={false};
   if(locating)number.postDelayed(()->{if(!capturing[0])carryRow.removeView(number);},20000);
   number.setOnClickListener(v->{
    if(capturing[0])return;
    capturing[0]=true;Dialog current=dialog;
    SavScreenshot.capture(activity,current.getWindow(),image->{
     if(!current.isShowing()||activity.isFinishing()||activity.isDestroyed()){SavScreenshot.discard(image);return;}
     save();hideNumbers.run();current.dismiss();SavFeedback.show(activity,391,"nativeNotesCarry","Emporter le contenu du bloc-notes",null,image);
    });
   });
   page.addView(carryRow,new LinearLayout.LayoutParams(-1,-2));
  }else page.addView(carry,new LinearLayout.LayoutParams(-1,-2));
  Button feedback=new Button(activity);feedback.setText(tr("✉  Envoyer au SAV","✉  Send to support","✉  Naar support verzenden"));feedback.setAllCaps(false);feedback.setTextColor(Color.WHITE);feedback.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xff176c8a));feedback.setOnClickListener(v->{save();String note=editor.getText().toString();SavFeedback.show(activity,39,"notesCard","Bloc-notes et SAV général",note,null,SAV_MAIL);});page.addView(feedback,new LinearLayout.LayoutParams(-1,-2));
  Button numbers=new Button(activity);numbers.setText(tr("Liste des fonctions SAV","Support function list","Lijst met supportfuncties"));numbers.setAllCaps(false);numbers.setOnClickListener(v->{save();dialog.dismiss();showNumbers.run();});page.addView(numbers,new LinearLayout.LayoutParams(-1,-2));
  dialog.setContentView(page);dialog.setOnDismissListener(d->{save();((InputMethodManager)activity.getSystemService(Context.INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(editor.getWindowToken(),0);dismissed.run();});
  dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE|(locating?WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN:WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE));dialog.show();dialog.getWindow().setLayout(-1,-1);
  if(!locating){editor.requestFocus();editor.postDelayed(()->{if(isShowing())((InputMethodManager)activity.getSystemService(Context.INPUT_METHOD_SERVICE)).showSoftInput(editor,InputMethodManager.SHOW_IMPLICIT);},180);}
 }
 private void dictate(){
  save();
  Intent request=new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
   .putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL,android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
   .putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE,activity.getSharedPreferences("nautic_settings",Context.MODE_PRIVATE).getString("nautic-language","fr"))
   .putExtra(android.speech.RecognizerIntent.EXTRA_PREFER_OFFLINE,true)
   .putExtra(android.speech.RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS,2500L)
   .putExtra(android.speech.RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS,1800L)
   .putExtra(android.speech.RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS,3500L)
   .putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT,"Dicte ta note CheersBoat");
  try{activity.startActivityForResult(request,DICTATION);}
  catch(ActivityNotFoundException|SecurityException ex){Toast.makeText(activity,NauticLanguage.text(activity,"Reconnaissance vocale indisponible sur cet appareil"),Toast.LENGTH_LONG).show();}
 }
 private void carryNotes(){
  String text=editor.getText().toString();
  if(text.isEmpty()){
   Toast.makeText(activity,NauticLanguage.text(activity,"Le bloc-notes est vide"),Toast.LENGTH_SHORT).show();
   return;
  }
  try{
   android.content.ClipboardManager clipboard=(android.content.ClipboardManager)activity.getSystemService(Context.CLIPBOARD_SERVICE);
   if(clipboard==null)throw new IllegalStateException("Presse-papiers indisponible");
   clipboard.setPrimaryClip(ClipData.newPlainText("Bloc-notes CheersBoat",text));
   if(!prefs.edit().putString("draft","").commit())throw new IOException("Brouillon non mémorisé");
   editor.setText("");
   Toast.makeText(activity,NauticLanguage.text(activity,"Texte emporté dans le presse-papiers"),Toast.LENGTH_SHORT).show();
  }catch(Exception e){
   Toast.makeText(activity,NauticLanguage.text(activity,"Impossible d’emporter le texte. Note conservée."),Toast.LENGTH_LONG).show();
  }
 }
 boolean result(int request,int result,Intent data){
  if(request==DICTATION){
   if(result==Activity.RESULT_OK&&data!=null){
    java.util.ArrayList<String> words=data.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS);
    if(words!=null&&!words.isEmpty()&&words.get(0)!=null&&!words.get(0).trim().isEmpty()){
     String speech=words.get(0).trim().replaceAll("(?iu)[ \t]*\\b(?:nouveau paragraphe|new paragraph|nieuwe alinea)\\b[ \t]*", "\n\n").replaceAll("(?iu)[ \t]*\\b(?:à la ligne|new line|nieuwe regel)\\b[ \t]*", "\n");
     if(isShowing()&&editor!=null){int start=Math.max(0,editor.getSelectionEnd());start=Math.min(start,editor.length());String prefix=start>0&&!Character.isWhitespace(editor.getText().charAt(start-1))?" ":"";editor.getText().insert(start,prefix+speech);editor.setSelection(start+prefix.length()+speech.length());save();}
     else{String prior=prefs.getString("draft","");prefs.edit().putString("draft",prior+(prior.isEmpty()?"":"\n")+speech).apply();}
    }
   }return true;
  }
  if(request==SAV_MAIL){
   // ACTION_SENDTO does not give a reliable confirmation that Gmail really sent the mail.
   // Preserve the draft on cancellation or loss of the external app.
   if(isShowing())new AlertDialog.Builder(activity).setTitle(NauticLanguage.text(activity,"Mail envoyé ?")).setMessage(NauticLanguage.text(activity,"Vider le bloc-notes et le fermer ?"))
    .setNegativeButton(NauticLanguage.text(activity,"Conserver"),null).setPositiveButton(NauticLanguage.text(activity,"Vider et fermer"),(d,w)->{
     if(!isShowing())return;
     if(!prefs.edit().putString("draft","").commit()){Toast.makeText(activity,NauticLanguage.text(activity,"Note conservée"),Toast.LENGTH_SHORT).show();return;}
     editor.setText("");dialog.dismiss();
    }).show();
   return true;
  }
  if(request!=SAVE_FILE)return false;
  if(result!=Activity.RESULT_OK||data==null||data.getData()==null){prefs.edit().remove("pendingExport").apply();return true;}
  String snapshot=prefs.getString("pendingExport",null);if(snapshot==null)return true;
  try{
   NotesDocument.export(activity.getContentResolver().openOutputStream(data.getData(),"wt"),snapshot,new NotesDocument.Store(){public String read(){return prefs.getString("draft","");}public void save(String value)throws IOException{if(!prefs.edit().putString("draft",value).commit())throw new IOException("Notes non mémorisées");}});
   prefs.edit().remove("pendingExport").apply();if(editor!=null)editor.setText(prefs.getString("draft",""));if(isShowing())dialog.dismiss();Toast.makeText(activity,NauticLanguage.text(activity,"Fichier enregistré"),Toast.LENGTH_LONG).show();
  }catch(Exception e){prefs.edit().remove("pendingExport").apply();Toast.makeText(activity,NauticLanguage.text(activity,"Échec de l’enregistrement : notes conservées"),Toast.LENGTH_LONG).show();}
  return true;
 }
 void destroy(){save();if(isShowing()){dialog.setOnDismissListener(null);dialog.dismiss();}}
}
