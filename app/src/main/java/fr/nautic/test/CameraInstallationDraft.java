package fr.nautic.test;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONObject;

/** A per-camera interrupted installation, encrypted locally with an Android Keystore key.
 * It is never used for ordinary streaming until a real frame has been confirmed. */
final class CameraInstallationDraft {
 static final int INSTALL=1,ACCOUNT=2,CREDENTIALS=3,WIFI=4;
 private static final String ALIAS="cheersboat.camera.installation.v1", PREF="nautic_camera_installation";
 int step=INSTALL,port=554;
 boolean noAuth=false;
 String user="",password="",host="",path="",wifiName="",mode=CameraTransportPolicy.TCP;
 boolean accountReady(){return noAuth||(!user.trim().isEmpty()&&!password.isEmpty());}
 void confirmInstallation(){step=ACCOUNT;}
 void confirmAccount(boolean anonymous){noAuth=anonymous;step=anonymous?WIFI:CREDENTIALS;}
 boolean confirmCredentials(){if(!accountReady())return false;step=WIFI;return true;}
 private static SecretKey key()throws Exception{
  KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
  java.security.Key existing=store.getKey(ALIAS,null);if(existing instanceof SecretKey)return (SecretKey)existing;
  KeyGenerator generator=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
  generator.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());return generator.generateKey();
 }
 private static SharedPreferences prefs(Context context){return context.getSharedPreferences(PREF,Context.MODE_PRIVATE);}
 static CameraInstallationDraft load(Context context,int slot){
  String sealed=prefs(context).getString("draft."+slot,"");if(sealed.isEmpty())return null;
  try{
   String[] fields=sealed.split(":",2);Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(fields[0],Base64.NO_WRAP)));
   cipher.updateAAD(("camera:"+slot).getBytes(StandardCharsets.UTF_8));
   JSONObject data=new JSONObject(new String(cipher.doFinal(Base64.decode(fields[1],Base64.NO_WRAP)),StandardCharsets.UTF_8));
   CameraInstallationDraft d=new CameraInstallationDraft();d.step=Math.max(INSTALL,Math.min(WIFI,data.optInt("step",INSTALL)));d.noAuth=data.optBoolean("noAuth",false);
   d.user=data.optString("user","");d.password=data.optString("password","");d.host=data.optString("host","");d.port=data.optInt("port",554);d.path=data.optString("path","");d.mode=data.optString("mode",CameraTransportPolicy.TCP);
   d.wifiName=data.optString("wifiName","");
   // Recent setup builds used different step numbers and wrote attempted RTSP paths into drafts.
   // Preserve the actual account inputs, but migrate unconfirmed attempt metadata to the known workflow.
   if(data.has("nameConfirmed")){
    d.step=d.user.trim().isEmpty()?ACCOUNT:CREDENTIALS;d.noAuth=false;
    d.path="";d.host="";d.port=554;d.mode=CameraTransportPolicy.TCP;
   }
   if(d.step==WIFI&&!d.accountReady())d.step=CREDENTIALS;
   return d;
  }catch(Exception ignored){return null;}
 }
 boolean save(Context context,int slot){
  try{
   JSONObject data=new JSONObject().put("step",step).put("wifiName",wifiName).put("noAuth",noAuth).put("user",user).put("password",password).put("host",host).put("port",port).put("path",path).put("mode",mode);
   Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key());cipher.updateAAD(("camera:"+slot).getBytes(StandardCharsets.UTF_8));
   byte[] encrypted=cipher.doFinal(data.toString().getBytes(StandardCharsets.UTF_8));String sealed=Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(encrypted,Base64.NO_WRAP);
   return prefs(context).edit().putString("draft."+slot,sealed).commit();
  }catch(Exception ignored){return false;}
 }
 static void clear(Context context,int slot){prefs(context).edit().remove("draft."+slot).apply();}
}
