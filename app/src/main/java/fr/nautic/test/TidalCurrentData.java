package fr.nautic.test;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;
import org.json.JSONArray;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.Locale;

/** Fixed public endpoints; never sends boat GPS, and never loads remote HTML into the dashboard. */
final class TidalCurrentData {
 private static final String PORT="https://www.nantes.port.fr/fr/le-port-en-direct/horaires-des-marees";
 private static final String FLOW="https://hubeau.eaufrance.fr/api/v2/hydrometrie/observations_tr?code_entite=M530001010&grandeur_hydro=Q&size=300&sort=desc";
 private static String read(String address,int max) throws IOException {return read(address,max,0);}
 private static String read(String address,int max,int redirects) throws IOException {
  URL source=new URL(address);HttpURLConnection c=(HttpURLConnection)source.openConnection();
  c.setConnectTimeout(12000);c.setReadTimeout(15000);c.setInstanceFollowRedirects(false);
  c.setRequestProperty("User-Agent","CheersBoat/1.0 (+https://github.com/LyonAiles/CheersBoat-)");
  try {int status=c.getResponseCode();
   if(status==301||status==302||status==303||status==307||status==308){
    String location=c.getHeaderField("Location");if(location==null||redirects>=2)throw new IOException("redirect");
    URL next=new URL(source,location);
    boolean portHost=("www.nantes.port.fr".equals(source.getHost())||"nantes.port.fr".equals(source.getHost()))&&("www.nantes.port.fr".equals(next.getHost())||"nantes.port.fr".equals(next.getHost()));
    if(!"https".equals(next.getProtocol())||!(source.getHost().equals(next.getHost())||portHost))throw new IOException("unapproved redirect");
    return read(next.toString(),max,redirects+1);
   }
   if(status!=200)throw new IOException("HTTP "+status);
   try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
    byte[] buf=new byte[8192];int count;while((count=in.read(buf))!=-1){if(out.size()+count>max)throw new IOException("response too large");out.write(buf,0,count);}return new String(out.toByteArray(),StandardCharsets.UTF_8);
   }
  }finally{c.disconnect();}
 }
 // Pass only the relevant table and fields through the WebView bridge, not an entire page.
 private static String compactTable(String html){
  Matcher tables=Pattern.compile("(?is)<table\\b[^>]*>.*?</table\\s*>").matcher(html);
  StringBuilder matching=new StringBuilder();
  while(tables.find()){String table=tables.group(),lower=table.toLowerCase(Locale.ROOT);
   if(!lower.contains("nantes")||!lower.contains("cordemais")||!Pattern.compile("saint.nazaire",Pattern.CASE_INSENSITIVE).matcher(table).find())continue;
   matching.append(table.replaceAll("(?is)<(table|tr|th|td)\\b[^>]*>","<$1>").replaceAll("(?is)<(?!/?(?:table|tr|th|td)\\b)[^>]+>"," "));
  }
  return matching.toString();
 }
 private static JSONObject compactFlow(String payload)throws Exception{
  JSONArray data=new JSONObject(payload).optJSONArray("data"),out=new JSONArray();
  if(data!=null)for(int i=0;i<data.length();i++){JSONObject source=data.optJSONObject(i);if(source==null)continue;JSONObject row=new JSONObject();
   for(String key:new String[]{"date_obs","grandeur_hydro","code_station","resultat_obs","libelle_qualification_obs"})if(source.has(key))row.put(key,source.get(key));
   out.put(row);
  }
  return new JSONObject().put("data",out);
 }
 static JSONObject load(int request,boolean includeTides) throws Exception {
  JSONObject result=new JSONObject().put("request",request);
  try{if(includeTides){String html=compactTable(read(PORT,1500000));if(html.isEmpty())result.put("tideStatus","table_missing");else result.put("html",html).put("tideStatus","ok");}}catch(Exception ignored){result.put("tideStatus","unavailable");}
  try{result.put("flow",compactFlow(read(FLOW,2500000)));}catch(Exception ignored){}
  return result;
 }
 // Public SHOM table; only a fixed port identifier, never GPS coordinates.
 static JSONObject coastal(int request,String port) throws Exception {
  JSONObject result=new JSONObject().put("request",request).put("port",port);
  if(!java.util.Arrays.asList("SAINT-NAZAIRE","POINTE_DE_SAINT-GILDAS","LE_CROISIC","L_HERBAUDIERE","BREST","SAINT-MALO","LA_ROCHELLE-PALLICE","DUNKERQUE","CALAIS","LE_HAVRE","PORT_COMMERCE_LORIENT","ROYAN","ARCACHON_EYRAC","SETE","MARSEILLE","TOULON").contains(port))return result;
  java.text.SimpleDateFormat day=new java.text.SimpleDateFormat("yyyy-MM-dd",Locale.ROOT);
  day.setTimeZone(java.util.TimeZone.getTimeZone("Europe/Paris"));
  String date=day.format(new java.util.Date(System.currentTimeMillis()-86400000L));
  try{
   String html=read("https://maree.shom.fr/harbor/"+port+"/hlt?date="+date+"&utc=standard",1500000);
   // Remove all active content, URLs and attributes before crossing the bridge.
   html=html.replaceAll("(?is)<(script|style|iframe|object)\\b[^>]*>.*?</\\1\\s*>"," ")
    .replaceAll("(?is)<(table|caption|thead|tbody|tr|th|td|h[1-6]|div|p)\\b[^>]*>","<$1>")
    .replaceAll("(?is)<(?!/?(?:table|caption|thead|tbody|tr|th|td|h[1-6]|div|p)\\b)[^>]+>"," ");
   result.put("html",html);
  }catch(Exception ignored){}
  return result;
 }
 private TidalCurrentData(){}
}
