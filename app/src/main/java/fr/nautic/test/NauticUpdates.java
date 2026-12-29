package fr.nautic.test;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import org.json.JSONArray;
import org.json.JSONObject;

import java.net.HttpURLConnection;
import java.net.URL;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

final class NauticUpdates {
 private static final String REPO = "LyonAiles/CheersBoat-";
 private static final String RELEASES = "https://github.com/" + REPO + "/releases/";

 private final Handler handler = new Handler(Looper.getMainLooper());
 private boolean foreground, checking;
 private int retries;
 private long lastSuccess = -60000, lastPrompt = -60000;
 private AlertDialog prompt;
 private final Runnable retry = () -> check();
 private final Activity activity;
 NauticUpdates(Activity activity) { this.activity = activity; }
 void resume() {
  foreground = true;
  retries = 0;
  check();
 }
 void pause() {
  foreground = false;
  handler.removeCallbacks(retry);
 }
 private void check() {
  long now = SystemClock.elapsedRealtime();
  if (!foreground || checking || activity.isFinishing() || activity.isDestroyed() ||
      (prompt != null && prompt.isShowing()) || now-lastSuccess < 15000 || now-lastPrompt < 60000) return;
  checking = true;
  new Thread(() -> {
   Release update = null;
   boolean success = false;
   try {
    int installed = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionCode;
    try {
     update = fromApi(installed);
    } catch (Exception apiError) {
     // GitHub's anonymous REST quota is shared by devices on a mobile IP.
     // The canonical public release redirect is an independent fallback.
     update = fromReleaseRedirect(installed);
    }
    success = true;
   } catch (Exception error) {
    android.util.Log.w("NauticUpdates", "Version check unavailable; will retry", error);
   }
   final boolean checked = success;
   final Release result = update;
   handler.post(() -> {
    checking = false;
    if (!foreground || activity.isFinishing() || activity.isDestroyed()) return;
    if (!checked) {
     if (retries++ < 2) handler.postDelayed(retry, 15000);
     return;
    }
    lastSuccess = SystemClock.elapsedRealtime();
    if (result != null) show(result);
   });
  }, "nautic-update-check").start();
 }
 private static final class Release {
  final int version;
  final String asset;
  Release(int version, String asset) { this.version=version; this.asset=asset; }
 }
 private static HttpURLConnection connect(String address) throws Exception {
  HttpURLConnection c = (HttpURLConnection)new URL(address).openConnection();
  c.setConnectTimeout(8000);
  c.setReadTimeout(8000);
  c.setInstanceFollowRedirects(false);
  c.setUseCaches(false);
  c.setRequestProperty("User-Agent", "CheersBoat-Android");
  return c;
 }
 private static Release fromApi(int installed) throws Exception {
  HttpURLConnection connection = connect("https://api.github.com/repos/" + REPO + "/releases?per_page=10");
  try {
    connection.setRequestProperty("Accept", "application/vnd.github+json");
    if (connection.getResponseCode() != 200) throw new java.io.IOException("Release API HTTP " + connection.getResponseCode());
    JSONArray releases;
    try (InputStream input = connection.getInputStream()) {
     ByteArrayOutputStream output = new ByteArrayOutputStream();
     byte[] buffer = new byte[4096];
     for (int length; (length = input.read(buffer)) != -1; ) {
      if (output.size() + length > 1048576) throw new java.io.IOException("Release list too large");
      output.write(buffer, 0, length);
     }
     releases = new JSONArray(new String(output.toByteArray(), StandardCharsets.UTF_8));
    }

    int latest = installed;
    String latestAsset = "app-release.apk";
    for (int i = 0; i < releases.length(); i++) {
     JSONObject release = releases.getJSONObject(i);
     String tag = release.optString("tag_name");
     if (release.optBoolean("draft") || release.optBoolean("prerelease") ||
         !tag.matches("nautic-0[.]4[.][0-9]{1,9}")) continue;
     int version = Integer.parseInt(tag.substring("nautic-0.4.".length()));
     JSONArray assets = release.getJSONArray("assets");
     String named="CheersBoat-0.4."+version+".apk",legacy="Nautic-0.4."+version+".apk",available=null;
     for (int j = 0; j < assets.length(); j++) {
      JSONObject asset=assets.getJSONObject(j);
      if(!"uploaded".equals(asset.optString("state"))||asset.optLong("size",0)<=0)continue;
      String name=asset.optString("name");
      if(named.equals(name)){available=name;break;}
      if(legacy.equals(name))available=name;
      else if(available==null&&"app-release.apk".equals(name))available=name;
     }
     if(available!=null&&version>latest){latest=version;latestAsset=available;}

    }
    return latest > installed ? new Release(latest, latestAsset) : null;
  } finally { connection.disconnect(); }
 }
 private static Release fromReleaseRedirect(int installed) throws Exception {
  HttpURLConnection c = connect(RELEASES+"latest");
  int version;
  try {
   int code=c.getResponseCode();
   if (code<300 || code>=400) throw new java.io.IOException("Latest release HTTP "+code);
   String location=c.getHeaderField("Location");
   if (location==null) throw new java.io.IOException("No release redirect");
   URL target=new URL(new URL(RELEASES),location);
   String path=target.getPath(),prefix="/"+REPO+"/releases/tag/nautic-0.4.";
   if (!"https".equals(target.getProtocol()) || !"github.com".equalsIgnoreCase(target.getHost()) ||
       !path.startsWith(prefix) || !path.substring(prefix.length()).matches("[0-9]{1,9}"))
    throw new java.io.IOException("Unexpected release redirect");
   version=Integer.parseInt(path.substring(prefix.length()));
  } finally { c.disconnect(); }
  if (version<=installed) return null;
  for (String asset : new String[]{"CheersBoat-0.4."+version+".apk","Nautic-0.4."+version+".apk","app-release.apk"}) {
   HttpURLConnection probe=connect(RELEASES+"download/nautic-0.4."+version+"/"+asset);
   try {
    probe.setRequestMethod("HEAD");
    int code=probe.getResponseCode();
    if (code==200 || code==302 || code==303 || code==307 || code==308) return new Release(version,asset);
   } finally { probe.disconnect(); }
  }
  throw new java.io.IOException("Release APK not yet available");
 }
 private void show(Release release) {
    lastPrompt=SystemClock.elapsedRealtime();
    String version = "0.4." + release.version;
    String download=RELEASES+"download/nautic-"+version+"/"+release.asset;
    String releasePage=RELEASES+"tag/nautic-"+version;
    prompt=new AlertDialog.Builder(activity)
       .setTitle("CheersBoat " + version + " disponible")
       .setMessage(NauticLanguage.text(activity,"Télécharge le nouvel APK nommé avec sa version, puis ouvre ce nouveau fichier pour mettre à jour CheersBoat. Ne désinstalle pas l’application. Si le téléchargement direct échoue, utilise la page de la version."))
       .setNegativeButton(NauticLanguage.text(activity,"Plus tard"), null)
       .setNeutralButton(NauticLanguage.text(activity,"Page de la version"),(dialog,button)->open(activity,releasePage))
       .setPositiveButton(NauticLanguage.text(activity,"Télécharger"), (dialog, button)->open(activity,download)).show();
 }
 private static void open(Activity activity,String url){
  try{activity.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}
  catch(android.content.ActivityNotFoundException e){android.widget.Toast.makeText(activity,NauticLanguage.text(activity,"Navigateur indisponible"),android.widget.Toast.LENGTH_LONG).show();}
 }
}
