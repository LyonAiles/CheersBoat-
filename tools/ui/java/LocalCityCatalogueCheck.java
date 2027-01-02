package fr.nautic.test;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
final class LocalCityCatalogueCheck {
 static final String DATA="# La Poste | Licence Ouverte 2.0 | import 2027-01-01 | test\n"
 +"45051\t45\tBRIARE\t47.64\t2.74\tbriare\t45250\n"
 +"42218\t42\tSAINT-ÉTIENNE\t45.44\t4.38\tsaint etienne\t42000\n"
 +"44200\t44\tSAINT-ÉTIENNE-DE-MONTLUC\t47.27\t-1.78\tsaint etienne de montluc\t44360\n";
 static LocalCityCatalogue.Result search(String q)throws Exception{return LocalCityCatalogue.search(new ByteArrayInputStream(DATA.getBytes(StandardCharsets.UTF_8)),q);}
 public static void main(String[] args)throws Exception{
  if(search("saint étienne").cities.size()!=2||!search("saint étienne").cities.get(0).code.equals("42218"))throw new AssertionError("normalized exact search");
  if(!search("45250").cities.get(0).name.equals("BRIARE")||!search("BRIA").date.equals("2027-01-01"))throw new AssertionError("postcode and prefix");
  if(!search("absente").cities.isEmpty())throw new AssertionError("unknown");
  LocalCityCatalogue.City[] pair=LocalCityCatalogue.nearest(new ByteArrayInputStream(DATA.getBytes(StandardCharsets.UTF_8)),47.64,2.74,0,0);
  if(pair[0]==null||!pair[0].name.equals("BRIARE")||pair[1]!=null)throw new AssertionError("bounded nearest local centre");
  System.out.println("PASS on-demand city catalogue search");
 }
}
