package fr.nautic.test;

import org.json.JSONObject;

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
    connection.setRequestProperty("Prefer", "return=representation");
    try (java.io.OutputStream out = connection.getOutputStream()) {
     out.write(payload.toString().getBytes(StandardCharsets.UTF_8));
    }
   }
   int status = connection.getResponseCode();
   if (status < 200 || status >= 300) throw new java.io.IOException("HTTP " + status);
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

 // The server decides in one transaction. Only the exact visible automatic
 // reading counts as a success; a nonzero manual observation is never replaced.
 enum PublishResult { CONFIRMED, ARCHIVED, ALREADY_FILLED, UNCONFIRMED }
 static PublishResult publishSonar(String date,double value) throws Exception {
  if(!date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")||!Double.isFinite(value)||value<=0||value>5)return PublishResult.UNCONFIRMED;
  String result=request("/rpc/completer_hauteur_sondeur",new JSONObject().put("p_date",date).put("p_hauteur",value)).trim();
  if("\"confirmed\"".equals(result))return PublishResult.CONFIRMED;
  if("\"already_filled\"".equals(result))return PublishResult.ALREADY_FILLED;
  return PublishResult.UNCONFIRMED;
 }
 // New acquisitions carry their actual observation time, not the upload time.
 static PublishResult publishTimedSonar(long observedAt,double value) throws Exception {
  if(observedAt<=0||!Double.isFinite(value)||value<=0||value>5)return PublishResult.UNCONFIRMED;
  java.text.SimpleDateFormat format=new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSSXXX",java.util.Locale.ROOT);format.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
  String instant=format.format(new java.util.Date(observedAt));
  String result=request("/rpc/enregistrer_hauteur_sondeur",new JSONObject().put("p_mesure_at",instant).put("p_hauteur",value)).trim();
  if("\"confirmed\"".equals(result))return PublishResult.CONFIRMED;
  if("\"archived\"".equals(result))return PublishResult.ARCHIVED;
  return PublishResult.UNCONFIRMED;
 }
}
