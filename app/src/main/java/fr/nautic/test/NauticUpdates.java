package fr.nautic.test;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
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

 static void check(Activity activity) {
  new Thread(() -> {
   HttpURLConnection connection = null;
   try {
    int installed = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionCode;
    connection = (HttpURLConnection)new URL("https://api.github.com/repos/" + REPO + "/releases?per_page=10").openConnection();
    connection.setConnectTimeout(5000);
    connection.setReadTimeout(5000);
    connection.setInstanceFollowRedirects(false);
    connection.setRequestProperty("Accept", "application/vnd.github+json");
    if (connection.getResponseCode() != 200) return;

    JSONArray releases;
    try (InputStream input = connection.getInputStream()) {
     ByteArrayOutputStream output = new ByteArrayOutputStream();
     byte[] buffer = new byte[4096];
     for (int length; (length = input.read(buffer)) != -1; ) {
      if (output.size() + length > 262144) return;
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
    if (latest == installed) return;

    String version = "0.4." + latest;
    String download=RELEASES+"download/nautic-"+version+"/"+latestAsset;
    String releasePage=RELEASES+"tag/nautic-"+version;
    activity.runOnUiThread(() -> {
     if (activity.isFinishing() || activity.isDestroyed()) return;
     new AlertDialog.Builder(activity)
       .setTitle("CheersBoat " + version + " disponible")
       .setMessage(NauticLanguage.text(activity,"Télécharge le nouvel APK nommé avec sa version, puis ouvre ce nouveau fichier pour mettre à jour CheersBoat. Ne désinstalle pas l’application. Si le téléchargement direct échoue, utilise la page de la version."))
       .setNegativeButton(NauticLanguage.text(activity,"Plus tard"), null)
       .setNeutralButton(NauticLanguage.text(activity,"Page de la version"),(dialog,button)->open(activity,releasePage))
       .setPositiveButton(NauticLanguage.text(activity,"Télécharger"), (dialog, button) -> {
        try {
         activity.startActivity(new Intent(Intent.ACTION_VIEW,
           Uri.parse(download)));
        } catch (android.content.ActivityNotFoundException e) {
         android.widget.Toast.makeText(activity, NauticLanguage.text(activity,"Navigateur indisponible"), android.widget.Toast.LENGTH_LONG).show();
        }
       }).show();
    });
   } catch (Exception ignored) {
    // Startup remains available offline.
   } finally {
    if (connection != null) connection.disconnect();
   }
  }, "nautic-update-check").start();
 }
 private static void open(Activity activity,String url){
  try{activity.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}
  catch(android.content.ActivityNotFoundException e){android.widget.Toast.makeText(activity,NauticLanguage.text(activity,"Navigateur indisponible"),android.widget.Toast.LENGTH_LONG).show();}
 }
}
