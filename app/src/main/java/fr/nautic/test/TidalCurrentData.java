package fr.nautic.test;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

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
 static JSONObject load(int request,boolean includeTides) throws Exception {
  JSONObject result=new JSONObject().put("request",request);
  try{if(includeTides)result.put("html",read(PORT,1500000));}catch(Exception ignored){}
  try{result.put("flow",new JSONObject(read(FLOW,2500000)));}catch(Exception ignored){}
  return result;
 }
 private TidalCurrentData(){}
}
