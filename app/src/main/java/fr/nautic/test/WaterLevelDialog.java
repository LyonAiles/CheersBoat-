package fr.nautic.test;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.text.InputType;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Toast;
import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONObject;

import org.json.JSONArray;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

final class WaterLevelDialog {
 private static final String API = "https://smpadeitwacgcodkgllz.supabase.co/rest/v1";
 // Public client key already used by Mon bateau.
 private static final String KEY = "sb_publishable_CvLa1V9I_xF94OUwk5QY2w_Q2tA-m8P";

 private static String request(String path, JSONObject payload) throws Exception {
  HttpURLConnection connection = (HttpURLConnection) new URL(API + path).openConnection();
  connection.setConnectTimeout(10000);
  connection.setReadTimeout(10000);
  connection.setInstanceFollowRedirects(false);
  connection.setUseCaches(false);
  connection.setRequestProperty("apikey", KEY);
  try {
   if (payload != null) {
    connection.setRequestMethod("POST");
    connection.setDoOutput(true);
    connection.setRequestProperty("Content-Type", "application/json");
    connection.setRequestProperty("Prefer", "return=minimal");
    try (java.io.OutputStream out = connection.getOutputStream()) {
     out.write(payload.toString().getBytes(StandardCharsets.UTF_8));
    }
   }
   int status = connection.getResponseCode();
   if (status < 200 || status >= 300) throw new java.io.IOException("HTTP " + status);
   if (payload != null) return "";
   try (BufferedReader reader = new BufferedReader(new InputStreamReader(connection.getInputStream(), StandardCharsets.UTF_8))) {
    StringBuilder body = new StringBuilder();
    String line;
    while ((line = reader.readLine()) != null) body.append(line);
    return body.toString();
   }
  } finally {
   connection.disconnect();
  }
 }

 static void refreshDaily() throws Exception {request("/rpc/actualiser_niveau_bateau",new JSONObject());}
 // Idempotent daily upload; a separate source preserves manual corrections.
 static boolean publishSonar(String date,double value) throws Exception {
  if(!date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")||!Double.isFinite(value)||value<=0||value>5)return false;
  String path="/releves_bief_saisies?select=hauteur&source=eq.sondeur&date=eq."+date;
  JSONArray existing=new JSONArray(request(path,null));
  if(existing.length()==0){
   try{request("/releves_bief_saisies",new JSONObject().put("date",date).put("hauteur",value).put("source","sondeur"));}
   catch(Exception ambiguous){/* Verify even if connection was lost after commit. */}
   existing=new JSONArray(request(path,null));
  }
  for(int i=0;i<existing.length();i++)if(Math.abs(existing.getJSONObject(i).getDouble("hauteur")-value)<.000001)return true;
  return false;
 }


 static void open(Activity activity) {open(activity,null);}

 static void open(Activity activity,Runnable onSaved) {
  Calendar date = Calendar.getInstance(TimeZone.getTimeZone("Europe/Paris"));
  LinearLayout fields = new LinearLayout(activity);
  fields.setOrientation(LinearLayout.VERTICAL);
  Button dateButton = new Button(activity);
  dateButton.setText(dateLabel(date));
  dateButton.setOnClickListener(v -> new DatePickerDialog(activity, (picker, year, month, day) -> {
   date.set(year, month, day);
   dateButton.setText(dateLabel(date));
  }, date.get(Calendar.YEAR), date.get(Calendar.MONTH), date.get(Calendar.DAY_OF_MONTH)).show());
  android.widget.TextView scope=new android.widget.TextView(activity);
  scope.setText("Bief de Châtillon-sur-Loire · relevé partagé");
  fields.addView(scope);
  fields.addView(dateButton);

  EditText height = new EditText(activity);
  height.setHint(NauticLanguage.text(activity,"Hauteur en mètres, ex. 1,590"));
  height.setSingleLine(true);
  height.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
  fields.addView(height);

  AlertDialog dialog = new AlertDialog.Builder(activity)
    .setTitle(NauticLanguage.text(activity,"Relevé de hauteur d’eau"))
    .setView(fields)
    .setNegativeButton(NauticLanguage.text(activity,"Annuler"), null)
    .setPositiveButton(NauticLanguage.text(activity,"Enregistrer le relevé"), null)
    .create();
  final boolean[] awaitingVerification={false};
  dialog.setOnShowListener(d -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
   String value = height.getText().toString().trim().replace(',', '.');
   if (!value.matches("[0-9]+(\\.[0-9]+)?") || Double.parseDouble(value) > 5) {
    height.setError(NauticLanguage.text(activity,"Saisis une hauteur entre 0 et 5 m"));
    return;
   }
   String selectedDate = dateLabel(date);
   Button save = dialog.getButton(AlertDialog.BUTTON_POSITIVE);
   save.setEnabled(false);
   height.setEnabled(false);dateButton.setEnabled(false);
   dialog.getButton(AlertDialog.BUTTON_NEGATIVE).setEnabled(false);
   dialog.setCancelable(false);
   new Thread(() -> {
    String message;
    boolean sent = awaitingVerification[0];
    boolean confirmed = false;
    try {
     JSONObject payload = new JSONObject().put("date", selectedDate).put("hauteur", Double.parseDouble(value));
     if(!sent){request("/releves_bief_saisies", payload);sent = true;}
     JSONArray rows = new JSONArray(request("/releves_bief_partages?select=hauteur&date=eq." + selectedDate, null));
     for (int i = 0; i < rows.length(); i++) {
      if (Math.abs(rows.getJSONObject(i).getDouble("hauteur") - Double.parseDouble(value)) < 0.000001) confirmed = true;
     }
     message = confirmed ? "Relevé enregistré et vérifié" : "Envoi accepté. Vérification du relevé indisponible.";
    } catch (Exception e) {
     message = sent ? "Envoi accepté. Vérification du relevé indisponible."
       : "Enregistrement non confirmé. Vérifie la connexion et le relevé avant de réessayer.";
    }
    final String result = message;
    final boolean accepted = sent;
    final boolean verified = confirmed;
    activity.runOnUiThread(() -> {
     if (activity.isFinishing() || activity.isDestroyed()) return;
     Toast.makeText(activity, result, Toast.LENGTH_LONG).show();
     if (verified) {
      dialog.dismiss();
      if(onSaved!=null)onSaved.run();
     } else {
      awaitingVerification[0]=accepted;
      if(accepted){save.setText(NauticLanguage.text(activity,"Vérifier"));}
      else{height.setEnabled(true);dateButton.setEnabled(true);}

      save.setEnabled(true);
      dialog.getButton(AlertDialog.BUTTON_NEGATIVE).setEnabled(true);
      dialog.setCancelable(true);
     }
    });
   }, "nautic-water-level").start();
  }));
  dialog.show();
 }

 private static String dateLabel(Calendar date) {
  return String.format(Locale.ROOT, "%04d-%02d-%02d", date.get(Calendar.YEAR),
    date.get(Calendar.MONTH) + 1, date.get(Calendar.DAY_OF_MONTH));
 }

}
