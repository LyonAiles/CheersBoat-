package fr.nautic.test;

final class CameraStreamPolicy {
 static String otherLens(String path){
  if("/stream1".equals(path))return "/stream6";
  if("/stream2".equals(path))return "/stream7";
  if("/stream6".equals(path))return "/stream1";
  if("/stream7".equals(path))return "/stream2";
  return null;
 }
 static boolean hasTapoQualityPair(String path){
  return "/stream1".equals(path)||"/stream2".equals(path)||"/stream6".equals(path)||"/stream7".equals(path);
 }
 static String viewingQuality(String path,boolean light){
  if(!hasTapoQualityPair(path))return path;
  return "/stream6".equals(path)||"/stream7".equals(path)?(light?"/stream7":"/stream6"):(light?"/stream2":"/stream1");
 }
 /** Initial discovery uses the same lightweight Tapo stream as dashboard previews. */
 static String discoveryPreview(String path){
  if(path==null||path.isEmpty())return "/stream2";
  int query=path.indexOf('?');String base=query<0?path:path.substring(0,query),suffix=query<0?"":path.substring(query);
  return preview(base,false,hasTapoQualityPair(base))+suffix;
 }
 /** Retry only the complementary quality of the same lens; leave other camera paths alone. */
 static String alternateQuality(String path){
  if(path==null)return null;int query=path.indexOf('?');String base=query<0?path:path.substring(0,query),suffix=query<0?"":path.substring(query);
  if(!hasTapoQualityPair(base))return null;
  return viewingQuality(base,!"/stream2".equals(base)&&!"/stream7".equals(base))+suffix;
 }
 static String preview(String path,boolean mobile,boolean tapo){
  if(mobile)return "/stream7";
  if(tapo&&"/stream1".equals(path))return "/stream2";
  if(tapo&&"/stream6".equals(path))return "/stream7";
  return path==null||path.isEmpty()?"/stream1":path;
 }
}
