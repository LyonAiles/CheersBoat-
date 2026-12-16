package fr.nautic.test;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.text.InputType;
import android.util.Patterns;
import android.view.Gravity;
import android.widget.*;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Explicitly composed support feedback. No background collection or transmission. */
final class SavFeedback {
 private static final String EMAIL_KEY="nautic-sav-email";
 private static final String[] CATEGORIES={"Anomalie","Suggestion","Amélioration","Question","Satisfaction"};
 private static final String[] RATINGS={"Non renseignée","1 — Très insatisfait","2 — Insatisfait","3 — Moyen","4 — Satisfait","5 — Très satisfait"};
 private static int dp(Activity a,int n){return Math.round(n*a.getResources().getDisplayMetrics().density);}
 private static void label(Activity a,LinearLayout p,String text){TextView v=new TextView(a);v.setText(text);v.setTextSize(14);v.setPadding(0,dp(a,10),0,dp(a,2));p.addView(v);}
 private static Spinner spinner(Activity a,LinearLayout p,String[] values){
  Spinner v=new Spinner(a);ArrayAdapter<String> adapter=new ArrayAdapter<>(a,android.R.layout.simple_spinner_item,values);adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);v.setAdapter(adapter);p.addView(v,new LinearLayout.LayoutParams(-1,-2));return v;
 }
 static void show(Activity activity,int number,String key,String description,String note){
  SharedPreferences prefs=activity.getSharedPreferences("nautic_settings",Context.MODE_PRIVATE);
  LinearLayout page=new LinearLayout(activity);page.setOrientation(LinearLayout.VERTICAL);page.setPadding(dp(activity,20),dp(activity,6),dp(activity,20),dp(activity,12));
  ScrollView scroll=new ScrollView(activity);scroll.addView(page);
  label(activity,page,description+" · "+number);
  label(activity,page,"Adresse du SAV");
  EditText address=new EditText(activity);address.setSingleLine(true);address.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);address.setText(prefs.getString(EMAIL_KEY,""));address.setHint("Adresse dédiée à Nautic");page.addView(address);
  label(activity,page,"Nature du retour");Spinner category=spinner(activity,page,CATEGORIES);
  label(activity,page,"Commentaire libre");
  EditText comment=new EditText(activity);comment.setMinLines(3);comment.setGravity(Gravity.TOP);comment.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_MULTI_LINE|InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);comment.setHint("Ce qui se passe, ce qui serait utile…");if(note!=null)comment.setText(note);page.addView(comment,new LinearLayout.LayoutParams(-1,-2));
  label(activity,page,"Satisfaction pour cette fonction (facultatif)");Spinner functionRating=spinner(activity,page,RATINGS);
  label(activity,page,"Satisfaction générale (facultatif)");Spinner generalRating=spinner(activity,page,RATINGS);
  label(activity,page,"Ton commentaire, les notes éventuellement incluses, la version et le numéro sont préparés dans ton application mail. Vérifie le message avant de l’envoyer. Aucun relevé GPS, mot de passe ni image n’est ajouté automatiquement.");
  AlertDialog dialog=new AlertDialog.Builder(activity).setTitle("SAV Nautic · "+number).setView(scroll).setNegativeButton("Annuler",null).setPositiveButton("Préparer le mail",null).create();
  dialog.setOnShowListener(d->dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
   String recipient=address.getText().toString().trim();if(!Patterns.EMAIL_ADDRESS.matcher(recipient).matches()){address.setError("Adresse mail valide requise");address.requestFocus();return;}
   String kind=String.valueOf(category.getSelectedItem()),version="inconnue";try{version=activity.getPackageManager().getPackageInfo(activity.getPackageName(),0).versionName;}catch(Exception ignored){}
   String message=comment.getText().toString();
   if(message.trim().isEmpty()&&functionRating.getSelectedItemPosition()==0&&generalRating.getSelectedItemPosition()==0){comment.setError("Saisir un commentaire ou une note");return;}
   String subject="[Nautic SAV] #"+number+" · "+kind+" · "+version;
   String body="NAUTIC SAV\nDate : "+new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssZ",Locale.ROOT).format(new Date())+"\nVersion : "+version+"\nFonction : "+number+" / "+key+"\nDescription : "+description+"\nType : "+kind+"\nSatisfaction fonction : "+rating(functionRating)+"\nSatisfaction générale : "+rating(generalRating)+"\n\nCommentaire :\n"+message;
   try{
    Intent mail=new Intent(Intent.ACTION_SENDTO,Uri.parse("mailto:"+Uri.encode(recipient,"@")+"?subject="+Uri.encode(subject)+"&body="+Uri.encode(body)));
    mail.putExtra(Intent.EXTRA_SUBJECT,subject);mail.putExtra(Intent.EXTRA_TEXT,body);
    activity.startActivity(mail);prefs.edit().putString(EMAIL_KEY,recipient).apply();dialog.dismiss();
   }catch(Exception e){Toast.makeText(activity,"Application mail indisponible. Le contenu reste ici.",Toast.LENGTH_LONG).show();}
  }));
  dialog.show();
 }
 private static String rating(Spinner s){int i=s.getSelectedItemPosition();return i>0?Integer.toString(i)+"/5":"Non renseignée";}
}
