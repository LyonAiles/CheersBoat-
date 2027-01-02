package fr.nautic.test;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/** Read the compact bundled La Poste reference only on demand, off the UI thread. */
final class LocalCityCatalogue {
 static final String ASSET="offline-cities/fr-communes.tsv";
 static final class City {
  final String code,department,name;final double lat,lon;final int score;
  City(String[] a,int score){code=a[0];department=a[1];name=a[2];lat=Double.parseDouble(a[3]);lon=Double.parseDouble(a[4]);this.score=score;}
 }
 static final class Result {
  final String date;final List<City> cities;
  Result(String date,List<City> cities){this.date=date;this.cities=cities;}
 }
 static String fold(String value){
  String low=value.toLowerCase(Locale.ROOT).replace("œ","oe").replace("æ","ae");
  return Normalizer.normalize(low,Normalizer.Form.NFKD).replaceAll("\\p{M}+","").replaceAll("[^a-z0-9]+"," ").trim();
 }
 private static int score(String query,String normalized,String code,String postcodes){
  if(query.equals(normalized)||query.equalsIgnoreCase(code))return 0;
  if(query.matches("[0-9]{5}")){for(String p:postcodes.split(","))if(query.equals(p))return 1;return -1;}
  if(normalized.startsWith(query+" "))return 1;
  if(normalized.startsWith(query))return 2;
  if((" "+normalized+" ").contains(" "+query+" "))return 3;
  return normalized.contains(query)?4:-1;
 }
 static Result search(InputStream stream,String raw)throws IOException{
  String query=fold(raw==null?"":raw);
  List<City> matches=new ArrayList<>();String date="";
  try(BufferedReader reader=new BufferedReader(new InputStreamReader(stream,StandardCharsets.UTF_8))){
   String header=reader.readLine();if(header==null||!header.startsWith("# La Poste | Licence Ouverte 2.0 | import "))throw new IOException("Référentiel local invalide");
   String[] meta=header.split(" \\| ");if(meta.length>=3&&meta[2].matches("import [0-9]{4}-[0-9]{2}-[0-9]{2}"))date=meta[2].substring(7);
   if(query.length()<2||query.length()>100)return new Result(date,matches);
   final Comparator<City> order=Comparator.comparingInt((City city)->city.score).thenComparing(city->city.name).thenComparing(city->city.code);
   for(String line;(line=reader.readLine())!=null;){
    String[] a=line.split("\\t",-1);if(a.length!=7)continue;int rank=score(query,a[5],a[0],a[6]);if(rank<0)continue;
    try{City city=new City(a,rank);if(!Double.isFinite(city.lat)||!Double.isFinite(city.lon)||Math.abs(city.lat)>90||Math.abs(city.lon)>180)continue;
     matches.add(city);matches.sort(order);if(matches.size()>8)matches.remove(matches.size()-1);
    }catch(NumberFormatException ignored){}
   }
  }
  return new Result(date,matches);
 }
 /** Nearest postal commune centre, not an administrative boundary claim.
  * One local pass for both endpoints. Leave remote or invalid points unknown. */
 static City[] nearest(InputStream stream,double... coordinates)throws IOException{
  if(coordinates.length%2!=0||coordinates.length>4)throw new IllegalArgumentException("coordinates");
  City[] result=new City[coordinates.length/2];double[] best=new double[result.length];
  java.util.Arrays.fill(best,8.0);
  try(BufferedReader reader=new BufferedReader(new InputStreamReader(stream,StandardCharsets.UTF_8))){
   String header=reader.readLine();if(header==null||!header.startsWith("# La Poste | Licence Ouverte 2.0 | import "))throw new IOException("Référentiel local invalide");
   for(String line;(line=reader.readLine())!=null;){
    String[] a=line.split("\t",-1);if(a.length!=7)continue;
    try{City city=new City(a,0);if(!Double.isFinite(city.lat)||!Double.isFinite(city.lon)||Math.abs(city.lat)>90||Math.abs(city.lon)>180)continue;
     for(int i=0;i<result.length;i++){double lat=coordinates[2*i],lon=coordinates[2*i+1];if(!Double.isFinite(lat)||!Double.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)continue;
      double dy=Math.toRadians(city.lat-lat),dx=Math.toRadians(city.lon-lon),h=Math.pow(Math.sin(dy/2),2)+Math.cos(Math.toRadians(lat))*Math.cos(Math.toRadians(city.lat))*Math.pow(Math.sin(dx/2),2);
      double km=12742*Math.asin(Math.min(1,Math.sqrt(Math.max(0,h))));if(km<best[i]){best[i]=km;result[i]=city;}
     }
    }catch(NumberFormatException ignored){}
   }
  }return result;
 }
}
