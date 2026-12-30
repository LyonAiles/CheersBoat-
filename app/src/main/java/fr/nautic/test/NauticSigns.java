package fr.nautic.test;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

final class NauticSigns {
 private static final String[] ENDPOINTS={
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter"
 };

 static JSONArray lookup(double south,double west,double north,double east) throws IOException {
  if(!(south>=-90&&north<=90&&west>=-180&&east<=180&&south<north&&west<east
    &&north-south<=1.41&&east-west<=2.11))throw new IOException("zone hors limites");
  String area="("+south+","+west+","+north+","+east+")";
  String query="[out:json][timeout:18];(nwr[\"seamark:type\"=\"notice\"]"+area
    +";nwr[~\"^seamark:notice:([0-9]+:)?category$\"~\".+\"]"+area+";);out center;";
  return lookupQuery(query);
 }

 // Bakery requests have their own schedule. Actual server rate limits remain shared per endpoint.
 private static final java.util.concurrent.ConcurrentHashMap<String,Long> endpointRetryAt=new java.util.concurrent.ConcurrentHashMap<>();
 private static final Object bakeryLock=new Object();
 private static volatile long bakeryRetryAt=0;
 static long shopsRetryAt(){return bakeryRetryAt;}
 static JSONArray lookupNearbyBakeries(double lat,double lon) throws IOException {return lookupNearbyShops(lat,lon,1000,true,false);}
 static JSONArray lookupNearbyShops(double lat,double lon,int radius,boolean bakeries,boolean food) throws IOException {
  return lookupNearbyServices(lat,lon,radius,bakeries,food,"");
 }
 static JSONArray lookupNearbyServices(double lat,double lon,int radius,boolean bakeries,boolean food,String extras) throws IOException {
  Set<String> selected=new LinkedHashSet<>();
  if(extras!=null&&extras.length()<=80)for(String type:extras.split(","))if(java.util.Arrays.asList("pharmacy","restaurant","fuel","atm").contains(type))selected.add(type);
  if(radius<100||radius>5500||(!bakeries&&!food&&selected.isEmpty()))throw new IOException("recherche hors limites");
  if(!Double.isFinite(lat)||!Double.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw new IOException("position invalide");
  synchronized(bakeryLock){
   long now=System.currentTimeMillis();if(now<bakeryRetryAt)throw new IOException("pause serveur boulangeries");
   // A small rectangle is indexed directly by Overpass and is cheaper
   // than an around-filter over all candidate ways. Client filters by distance.
   double dy=radius/110000.0,dx=dy/Math.max(.001,Math.cos(Math.toRadians(Math.min(89.999,Math.abs(lat)+dy))));
   String area=lat-dy>=-90&&lat+dy<=90&&lon-dx>=-180&&lon+dx<=180
    ?"("+(lat-dy)+","+(lon-dx)+","+(lat+dy)+","+(lon+dx)+")"
    :"(around:"+radius+","+lat+","+lon+")";
   StringBuilder query=new StringBuilder("[out:json][timeout:18];(");
   if(bakeries)query.append("nwr[\"shop\"~\"^(bakery|pastry)$\"]").append(area).append(";nwr[\"cuisine\"~\"(^|;)(bakery|patisserie)(;|$)\"]").append(area).append(";");
   if(food)query.append("nwr[\"shop\"~\"^(supermarket|convenience|grocery|greengrocer|deli)$\"]").append(area).append(";nwr[\"amenity\"=\"marketplace\"]").append(area).append(";");
   for(String type:selected){
    String filter;
    switch(type){
     case "pharmacy":filter="[\"amenity\"=\"pharmacy\"]";break;
     case "restaurant":filter="[\"amenity\"~\"^(restaurant|fast_food|cafe)$\"]";break;
     case "fuel":filter="[\"amenity\"=\"fuel\"]";break;
     case "atm":filter="[\"amenity\"=\"atm\"]";break;
     default:continue;
    }
    query.append("nwr").append(filter).append(area).append(";");
   }
   query.append(");out center tags;");
   byte[] payload=("data="+URLEncoder.encode(query.toString(),"UTF-8")).getBytes(StandardCharsets.UTF_8);
   Set<String> errors=new LinkedHashSet<>();long earliest=Long.MAX_VALUE;
   for(String endpoint:ENDPOINTS){
    long due=endpointRetryAt.getOrDefault(endpoint,0L);if(due>System.currentTimeMillis()){earliest=Math.min(earliest,due);errors.add("pause serveur");continue;}
    try{JSONArray result=request(endpoint,payload);bakeryRetryAt=System.currentTimeMillis()+30000;return result;}
    catch(Exception error){errors.add(error instanceof SocketTimeoutException?"délai réseau dépassé":error.getMessage()==null?"connexion impossible":error.getMessage());long retry=endpointRetryAt.getOrDefault(endpoint,0L);if(retry>System.currentTimeMillis())earliest=Math.min(earliest,retry);}
   }
   long failedAt=System.currentTimeMillis();
   boolean allPaused=true;for(String endpoint:ENDPOINTS)if(endpointRetryAt.getOrDefault(endpoint,0L)<=failedAt){allPaused=false;break;}
   bakeryRetryAt=Math.max(failedAt+60000,allPaused&&earliest!=Long.MAX_VALUE?earliest:0);
   throw new IOException(android.text.TextUtils.join(" / ",errors));
  }
 }
 static volatile long retryAt=0;
 private static int failures=0;
 static synchronized JSONArray lookupQuery(String query) throws IOException {
  if(System.currentTimeMillis()<retryAt)throw new IOException("pause serveur jusqu’à "+new java.text.SimpleDateFormat("HH:mm:ss",java.util.Locale.FRANCE).format(new java.util.Date(retryAt)));
  if(query==null||query.length()>16000||!query.startsWith("[out:json]"))throw new IOException("requête invalide");
  byte[] payload=("data="+URLEncoder.encode(query,"UTF-8")).getBytes(StandardCharsets.UTF_8);
  Set<String> errors=new LinkedHashSet<>();
  for(String endpoint:ENDPOINTS){
   try{JSONArray result=request(endpoint,payload);failures=0;retryAt=System.currentTimeMillis()+5000;return result;}
   catch(SocketTimeoutException error){errors.add("délai réseau dépassé");}
   catch(Exception error){
    if(error.getMessage()!=null&&error.getMessage().startsWith("HTTP 429")){
     failures=Math.min(5,failures+1);retryAt=Math.max(retryAt,System.currentTimeMillis()+Math.min(1800000,60000L*(1L<<failures)));
     throw new IOException("HTTP 429 · pause serveur, reprise ultérieure");
    }
    errors.add(error instanceof IOException&&error.getMessage()!=null
     &&error.getMessage().startsWith("HTTP ")?error.getMessage():"connexion ou réponse invalide");}
  }
  retryAt=System.currentTimeMillis()+60000;
  throw new IOException(android.text.TextUtils.join(" / ",errors));
 }

 private static JSONArray request(String endpoint,byte[] payload) throws Exception {
  long due=endpointRetryAt.getOrDefault(endpoint,0L);if(due>System.currentTimeMillis())throw new IOException("pause serveur");
  HttpURLConnection connection=(HttpURLConnection)new URL(endpoint).openConnection();
  try{
   connection.setConnectTimeout(7000);
   connection.setReadTimeout(22000);
   connection.setInstanceFollowRedirects(false);
   connection.setRequestMethod("POST");
   connection.setRequestProperty("Content-Type","application/x-www-form-urlencoded");
   connection.setRequestProperty("Accept","application/json");
   connection.setRequestProperty("User-Agent","CheersBoat Android (OpenStreetMap navigation)");
   connection.setDoOutput(true);
   connection.setFixedLengthStreamingMode(payload.length);
   try(OutputStream output=connection.getOutputStream()){output.write(payload);}
   int status=connection.getResponseCode();
   if(status==429){
    long endpointDue=System.currentTimeMillis()+120000;
    String retry=connection.getHeaderField("Retry-After");
    try{retryAt=Math.max(retryAt,System.currentTimeMillis()+Long.parseLong(retry)*1000L);}catch(Exception ignored){
     try{retryAt=Math.max(retryAt,new java.text.SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss zzz",java.util.Locale.US).parse(retry).getTime());}catch(Exception ignoredDate){}
    }
    String retryHeader=connection.getHeaderField("Retry-After");
    try{endpointDue=Math.max(endpointDue,System.currentTimeMillis()+Long.parseLong(retryHeader)*1000L);}catch(Exception ignored){try{endpointDue=Math.max(endpointDue,new java.text.SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss zzz",java.util.Locale.US).parse(retryHeader).getTime());}catch(Exception ignoredDate){}}
    endpointRetryAt.put(endpoint,endpointDue);
   }
   if(status!=200)throw new IOException("HTTP "+status);
   try(InputStream input=connection.getInputStream();ByteArrayOutputStream body=new ByteArrayOutputStream()){
    byte[] buffer=new byte[8192];
    for(int n;(n=input.read(buffer))!=-1;){
     if(body.size()+n>2_000_000)throw new IOException("réponse trop volumineuse");
     body.write(buffer,0,n);
    }
    JSONObject data=new JSONObject(new String(body.toByteArray(),StandardCharsets.UTF_8));
    if(data.has("remark"))throw new IOException("réponse incomplète");
    return data.getJSONArray("elements");
   }
  }finally{connection.disconnect();}
 }
}
