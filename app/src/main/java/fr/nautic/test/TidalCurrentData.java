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
 private static String read(String address,int max) throws IOException {
  HttpURLConnection c=(HttpURLConnection)new URL(address).openConnection();
  c.setConnectTimeout(12000);c.setReadTimeout(15000);c.setInstanceFollowRedirects(false);
  c.setRequestProperty("User-Agent","Nautic/1.0 (+https://github.com/LyonAiles/CheersBoat-)");
  try {if(c.getResponseCode()!=200)throw new IOException("HTTP "+c.getResponseCode());
   try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
    byte[] buf=new byte[8192];int count;while((count=in.read(buf))!=-1){if(out.size()+count>max)throw new IOException("response too large");out.write(buf,0,count);}return new String(out.toByteArray(),StandardCharsets.UTF_8);
   }
  }finally{c.disconnect();}
 }
 // Pass only the relevant table and fields through the WebView bridge, not an entire page.
 private static String compactTable(String html){
  Matcher tables=Pattern.compile("(?is)<table\\b[^>]*>.*?</table\\s*>").matcher(html);
  while(tables.find()){String table=tables.group(),lower=table.toLowerCase(Locale.ROOT);
   if(!lower.contains("nantes")||!lower.contains("cordemais")||!Pattern.compile("saint.nazaire",Pattern.CASE_INSENSITIVE).matcher(table).find())continue;
   return table.replaceAll("(?is)<(table|tr|th|td)\\b[^>]*>","<$1>").replaceAll("(?is)<(?!/?(?:table|tr|th|td)\\b)[^>]+>"," ");
  }
  return "";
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
  try{if(includeTides)result.put("html",compactTable(read(PORT,1500000)));}catch(Exception ignored){}
  try{result.put("flow",compactFlow(read(FLOW,2500000)));}catch(Exception ignored){}
  return result;
 }
 private TidalCurrentData(){}
}
