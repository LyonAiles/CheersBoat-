package fr.nautic.test;

import android.content.Context;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.File;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import okhttp3.Cache;
import okhttp3.HttpUrl;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;

/** A private, bounded HTTP cache for resources actually requested by the map.
 * HTTP expiry/revalidation and no-store remain authoritative. No bulk download,
 * no cache of live AIS, routes, GPS, cameras or account data. */
final class MapResourceCache {
 private static volatile OkHttpClient client;
 private static final long LIMIT=64L*1024*1024;
 private final Context app;
 private final ChartArchive archive;
 private final AtomicLong requests=new AtomicLong(),cacheHits=new AtomicLong(),network=new AtomicLong(),failures=new AtomicLong(),headerTimeMs=new AtomicLong();
 String stats(){try{return new org.json.JSONObject().put("requests",requests.get()).put("cache",cacheHits.get()).put("network",network.get()).put("errors",failures.get()).put("headerMs",headerTimeMs.get()).toString();}catch(Exception e){return "{}";}}
 MapResourceCache(Context context){app=context.getApplicationContext();archive=new ChartArchive(app);}
 String startArchive(String spec){return archive.start(client(),spec);}
 String listArchives(){return archive.list();}
 private OkHttpClient client(){
  OkHttpClient existing=client;if(existing!=null)return existing;
  synchronized(MapResourceCache.class){
   if(client==null)client=new OkHttpClient.Builder()
    .cache(new Cache(new File(app.getCacheDir(),"chart-http-v1"),LIMIT))
    .connectTimeout(6,TimeUnit.SECONDS).readTimeout(10,TimeUnit.SECONDS)
    .callTimeout(15,TimeUnit.SECONDS).build();
   return client;
  }
 }
 static boolean allowed(HttpUrl url){
  if(url==null||!url.isHttps()||url.port()!=443||!url.username().isEmpty()||!url.password().isEmpty())return false;
  String host=url.host(),path=url.encodedPath().toLowerCase(Locale.ROOT);
  if(host.equals("tiles.openfreemap.org"))return true;
  if(host.equals("tiles.mapterhorn.com"))return true;
  if(host.equals("data.geopf.fr"))return path.equals("/wmts")&&"ORTHOIMAGERY.ORTHOPHOTOS".equals(url.queryParameter("LAYER"))&&"GetTile".equals(url.queryParameter("REQUEST"));
  return host.equals("server.arcgisonline.com")&&path.startsWith("/arcgis/rest/services/world_imagery/mapserver/tile/");
 }
 WebResourceResponse intercept(WebResourceRequest request){
  if(request==null||request.isForMainFrame()||!"GET".equals(request.getMethod()))return null;
  HttpUrl url=HttpUrl.parse(request.getUrl().toString());if(url!=null&&ChartArchive.HOST.equals(url.host()))return archive.intercept(url);if(!allowed(url))return null;
  Response response=null;long started=0;
  try{
   Request.Builder builder=new Request.Builder().url(url);
   for(Map.Entry<String,String> h:request.getRequestHeaders().entrySet()){
    String key=h.getKey().toLowerCase(Locale.ROOT);
    // Never intercept personalised or partial data.
    if(key.equals("authorization")||key.equals("cookie")||key.equals("range"))return null;
    if(key.equals("accept")||key.equals("origin")||key.equals("referer")||key.equals("user-agent")||key.equals("cache-control")||key.equals("pragma"))builder.header(h.getKey(),h.getValue());
   }
   if(ChartArchive.allowed(url))builder.header("User-Agent",ChartArchive.AGENT);
   started=android.os.SystemClock.elapsedRealtime();requests.incrementAndGet();
   response=client().newCall(builder.build()).execute();
   if(response.cacheResponse()!=null)cacheHits.incrementAndGet();
   if(response.networkResponse()!=null)network.incrementAndGet();
   if(!response.isSuccessful())failures.incrementAndGet();
   if(response.body()==null||response.code()>=300&&response.code()<400){response.close();return null;}
   String type=response.header("Content-Type","application/octet-stream");String mime=type.split(";",2)[0].trim();
   Map<String,String> headers=new LinkedHashMap<>();
   for(String name:response.headers().names()){
    if(name.equalsIgnoreCase("Set-Cookie")||name.equalsIgnoreCase("Transfer-Encoding")||name.equalsIgnoreCase("Connection"))continue;
    headers.put(name,response.header(name));
   }
   final Response owned=response;
   InputStream data=new FilterInputStream(response.body().byteStream()){
    @Override public void close()throws IOException{try{super.close();}finally{owned.close();}}
   };
   return new WebResourceResponse(mime,null,response.code(),response.message().isEmpty()?"HTTP "+response.code():response.message(),headers,data);
  }catch(Exception e){if(started!=0)failures.incrementAndGet();if(response!=null)response.close();return null;}finally{if(started!=0)headerTimeMs.addAndGet(Math.max(0,android.os.SystemClock.elapsedRealtime()-started));}
 }
}
