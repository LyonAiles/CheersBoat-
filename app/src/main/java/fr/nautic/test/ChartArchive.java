package fr.nautic.test;

import android.content.Context;
import android.util.AtomicFile;
import android.webkit.WebResourceResponse;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import okhttp3.*;
import org.json.*;

/** User-initiated offline OpenFreeMap packs. Separate from the evictable HTTP cache. */
final class ChartArchive {
 static final String HOST="cheersboat-offline.invalid";
 static final String AGENT="CheersBoat/Android";
 static final int RESOURCE_LIMIT=3000;
 static final long BYTE_LIMIT=50_000_000L;
 private final File root;
 private static volatile boolean busy;
 ChartArchive(Context context){root=new File(context.getFilesDir(),"chart-archive-v1");}
 static boolean allowed(HttpUrl url){return MapResourceCache.allowed(url)&&"tiles.openfreemap.org".equals(url.host());}
 private static String hash(String url)throws Exception{
  byte[] digest=MessageDigest.getInstance("SHA-256").digest(url.getBytes(StandardCharsets.UTF_8));
  StringBuilder out=new StringBuilder();for(byte b:digest)out.append(String.format(Locale.ROOT,"%02x",b&255));return out.toString();
 }
 private static synchronized JSONObject read(File file)throws Exception{
  return new JSONObject(new String(new AtomicFile(file).readFully(),StandardCharsets.UTF_8));
 }
 private static synchronized void write(File file,JSONObject json)throws Exception{
  AtomicFile atomic=new AtomicFile(file);FileOutputStream stream=atomic.startWrite();
  try{stream.write(json.toString().getBytes(StandardCharsets.UTF_8));atomic.finishWrite(stream);}
  catch(Exception e){atomic.failWrite(stream);throw e;}
 }
 private static boolean finite(double value){return !Double.isNaN(value)&&!Double.isInfinite(value);}
 private static boolean validId(String id){return id!=null&&id.matches("[0-9a-f-]{36}");}
 String start(OkHttpClient client,String raw){synchronized(ChartArchive.class){
  try{
   if(busy)return "Un enregistrement est déjà en cours.";
   if(raw==null||raw.length()>6_000_000)return "Sélection trop grande.";
   JSONObject spec=new JSONObject(raw),view=spec.getJSONObject("view");JSONArray entries=spec.getJSONArray("urls");
   if(entries.length()==0||entries.length()>RESOURCE_LIMIT)return "Sélection vide ou trop grande (3 000 ressources maximum).";
   LinkedHashSet<String> urls=new LinkedHashSet<>();
   for(int i=0;i<entries.length();i++){HttpUrl url=HttpUrl.parse(entries.getString(i));if(!allowed(url))return "Fournisseur non autorisé.";urls.add(url.toString());}
   double lat=view.getDouble("lat"),lon=view.getDouble("lon"),zoom=view.getDouble("zoom"),bearing=view.getDouble("bearing"),pitch=view.getDouble("pitch");
   if(!finite(lat)||Math.abs(lat)>90||!finite(lon)||!finite(zoom)||zoom<0||zoom>24||!finite(bearing)||!finite(pitch)||pitch<0||pitch>85||!view.getString("palette").matches("liberty|bright|positron|dark|fiord"))return "Vue invalide.";
   String id=UUID.randomUUID().toString();File dir=new File(root,id);
   if(!dir.mkdirs())return "Stockage local indisponible.";
   JSONObject manifest=new JSONObject().put("id",id).put("date",System.currentTimeMillis()).put("view",view).put("expected",urls.size()).put("count",0).put("processed",0).put("bytes",0).put("status","downloading");
   write(new File(dir,"manifest.json"),manifest);busy=true;
   new Thread(()->download(client,dir,manifest,urls),"CheersBoat-chart-archive").start();
   return "OK";
  }catch(Exception e){busy=false;return "Impossible de préparer l’enregistrement.";}
 }}
 private void download(OkHttpClient shared,File dir,JSONObject manifest,Set<String> urls){
  int count=0,processed=0;long bytes=0,consumed=0;
  try{
   OkHttpClient client=shared.newBuilder().followRedirects(false).followSslRedirects(false).build();
   for(String url:urls){
    if(consumed>=BYTE_LIMIT)break;
    String key=hash(url);File temp=new File(dir,key+".part"),body=new File(dir,key+".bin");
    try(Response response=client.newCall(new Request.Builder().url(url).header("User-Agent",AGENT).build()).execute()){
     if(!response.isSuccessful()||response.code()!=200||response.body()==null||response.cacheControl().noStore()||response.body().contentLength()>BYTE_LIMIT-consumed)continue;
     long size=0;boolean complete=true;
     try(InputStream input=response.body().byteStream();FileOutputStream output=new FileOutputStream(temp)){
      byte[] buffer=new byte[16384];int n;
      while(consumed<BYTE_LIMIT&&(n=input.read(buffer,0,(int)Math.min(buffer.length,BYTE_LIMIT-consumed)))!=-1){consumed+=n;output.write(buffer,0,n);size+=n;}
      if(consumed==BYTE_LIMIT&&response.body().contentLength()!=size)complete=false;
      output.getFD().sync();
     }
     if(!complete||!temp.renameTo(body))continue;
     JSONObject info=new JSONObject().put("url",url).put("type",response.header("Content-Type","application/octet-stream")).put("encoding",response.header("Content-Encoding",""));
     try{write(new File(dir,key+".json"),info);}catch(Exception e){body.delete();throw e;}count++;bytes+=size;
    }catch(Exception ignored){}finally{temp.delete();processed++;try{manifest.put("count",count).put("processed",processed).put("bytes",bytes);write(new File(dir,"manifest.json"),manifest);}catch(Exception ignored){}}
   }
  }catch(Exception ignored){}finally{
   try{manifest.put("status",count==urls.size()?"complete":"partial").put("count",count).put("processed",processed).put("bytes",bytes);write(new File(dir,"manifest.json"),manifest);}catch(Exception ignored){}
   busy=false;
  }
 }
 String list(){
  JSONArray result=new JSONArray();File[] dirs=root.listFiles();
  if(dirs!=null){Arrays.sort(dirs,(a,b)->Long.compare(b.lastModified(),a.lastModified()));for(File dir:dirs)try{
   if(!validId(dir.getName()))continue;JSONObject manifest=read(new File(dir,"manifest.json"));
   if(!busy&&"downloading".equals(manifest.optString("status")))manifest.put("status","partial");
   result.put(manifest);
  }catch(Exception ignored){}}
  return result.toString();
 }
 WebResourceResponse intercept(HttpUrl request){
  try{
   String id=request.queryParameter("pack"),original=request.queryParameter("url");HttpUrl url=original==null?null:HttpUrl.parse(original);
   if(!validId(id)||!allowed(url))return missing();
   File dir=new File(root,id);String key=hash(url.toString());JSONObject info=read(new File(dir,key+".json"));
   if(!url.toString().equals(info.getString("url")))return missing();
   Map<String,String> headers=new LinkedHashMap<>();headers.put("Access-Control-Allow-Origin","*");headers.put("Cache-Control","no-store");String encoding=info.optString("encoding");if(!encoding.isEmpty())headers.put("Content-Encoding",encoding);
   return new WebResourceResponse(info.getString("type").split(";",2)[0],null,200,"OK",headers,new FileInputStream(new File(dir,key+".bin")));
  }catch(Exception e){return missing();}
 }
 private static WebResourceResponse missing(){
  Map<String,String> headers=new HashMap<>();headers.put("Access-Control-Allow-Origin","*");headers.put("Cache-Control","no-store");
  return new WebResourceResponse("text/plain","UTF-8",404,"Not found in offline pack",headers,new ByteArrayInputStream(new byte[0]));
 }
}
