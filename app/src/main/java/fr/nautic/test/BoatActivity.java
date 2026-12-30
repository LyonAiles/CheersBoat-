package fr.nautic.test;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import java.util.Collections;
import android.net.Uri;
import android.Manifest;
import android.content.pm.PackageManager;
import org.json.JSONObject;

/** Bundled page keeps the existing HTTPS origin and its local measurements. */
public class BoatActivity extends Activity {
 private static final String HOST="cerulean-mochi-747b13.netlify.app";
 private WebView web;
 private GeolocationPermissions.Callback locationCallback;
 private String locationOrigin;
 @Override public void onCreate(Bundle state){super.onCreate(state);
  getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,WindowManager.LayoutParams.FLAG_FULLSCREEN);
  web=new WebView(this);WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setGeolocationEnabled(true);
  // The bundled page changed; never mix a cached document with a new script.
  s.setCacheMode(WebSettings.LOAD_NO_CACHE);
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
    Uri uri=request.getUrl();if(!HOST.equals(uri.getHost())||!"GET".equals(request.getMethod()))return null;
    String path=uri.getPath();if(path==null||path.equals("/"))path="/index.html";
    if(!path.equals("/index.html")&&!path.equals("/js/app.js")&&!path.equals("/css/style.css")&&!path.matches("/img/[a-zA-Z0-9_-]+\\.jpg"))return null;
    try{
     String mime=path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":path.endsWith(".jpg")?"image/jpeg":"text/html";
     WebResourceResponse response=new WebResourceResponse(mime,path.endsWith(".jpg")?null:"UTF-8",getAssets().open("mon-bateau"+path));
     response.setResponseHeaders(Collections.singletonMap("Cache-Control","no-store"));return response;
    }catch(java.io.IOException missing){return null;}
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback callback){
    if(!HOST.equals(Uri.parse(origin).getHost())){callback.invoke(origin,false,false);return;}
    if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED||checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED){callback.invoke(origin,true,false);return;}
    locationCallback=callback;locationOrigin=origin;
    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},701);
   }
   @Override public void onGeolocationPermissionsHidePrompt(){locationCallback=null;locationOrigin=null;}
  });
  // Native entry is present above the page even if the WebView, site or
  // JavaScript fails. Its shared destination is explicit in the dialog.
  LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);
  Button manual=new Button(this);manual.setText(NauticLanguage.text(this,"Saisir un relevé de hauteur d’eau"));
  manual.setOnClickListener(v->WaterLevelDialog.open(this,()->{
   if(web!=null&&!isFinishing()&&!isDestroyed())web.reload();
  }));
  layout.addView(manual,new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,LinearLayout.LayoutParams.WRAP_CONTENT));
  layout.addView(web,new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,0,1f));
  setContentView(layout);
  Uri.Builder address=new Uri.Builder().scheme("https").authority(HOST).path("/");
  try{
   JSONObject settings=new JSONObject(getSharedPreferences("nautic_settings",MODE_PRIVATE).getString("nautic-extensions","{}"));
   JSONObject position=settings.optJSONObject("boatLocation");String mode=position==null?"chatillon":position.optString("mode","chatillon");
   if(!mode.equals("gps")&&!mode.equals("saved"))mode="chatillon";
   address.appendQueryParameter("mode",mode);
   if(mode.equals("saved")&&!position.isNull("lat")&&!position.isNull("lon")){
    double lat=position.optDouble("lat",Double.NaN),lon=position.optDouble("lon",Double.NaN);
    if(!Double.isNaN(lat)&&!Double.isNaN(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180){address.appendQueryParameter("lat",Double.toString(lat));address.appendQueryParameter("lon",Double.toString(lon));}
   }
  }catch(Exception ignored){address.appendQueryParameter("mode","chatillon");}
  address.appendQueryParameter("assetVersion","manual-3");
  web.loadUrl(address.build().toString());
 }
 @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){super.onRequestPermissionsResult(code,permissions,results);
  if(code==701&&locationCallback!=null){boolean allowed=false;for(int result:results)if(result==PackageManager.PERMISSION_GRANTED)allowed=true;locationCallback.invoke(locationOrigin,allowed,false);locationCallback=null;locationOrigin=null;}
 }
 @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onDestroy(){locationCallback=null;web.destroy();super.onDestroy();}
 @Override public void onWindowFocusChanged(boolean hasFocus){
  super.onWindowFocusChanged(hasFocus);if(hasFocus)NauticFullscreen.apply(this);
 }

}
