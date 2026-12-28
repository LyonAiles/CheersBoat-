package fr.nautic.test;

import android.content.Context;
import android.net.Uri;
import android.util.Base64;
import java.io.File;
import java.io.FileOutputStream;
import java.util.UUID;

/** One disposable, private chart replay. Never stores original camera photos. */
final class PostcardFrameCache {
 private static final long MAX_BYTES=1024L*1024*1024, RESERVE=100L*1024*1024;
 private final File root;
 private File session;
 private String token;
 private long bytes;
 PostcardFrameCache(Context context){root=new File(context.getCacheDir(),"postcard-replay");}
 synchronized String begin(){
  close();
  // Remove only abandoned replay sessions from interrupted app runs.
  File[] previous=root.listFiles();
  if(previous!=null)for(File dir:previous)if(dir.getName().matches("[a-f0-9-]{36}"))deleteSession(dir);
  token=UUID.randomUUID().toString();session=new File(root,token);bytes=0;
  if(!session.mkdirs()||session.getUsableSpace()<RESERVE){close();return "";}
  return token;
 }
 synchronized String write(String id,int index,String data){
  if(token==null||!token.equals(id)||session==null||index<0||index>7501||data==null||!data.startsWith("data:image/jpeg;base64,")||data.length()>720000)return "";
  File file=new File(session,index+".jpg");
  if(file.exists())return "";
  try{
   byte[] image=Base64.decode(data.substring(23),Base64.DEFAULT);
   if(image.length<4||image.length>512000||image[0]!=(byte)0xff||image[1]!=(byte)0xd8||bytes+image.length>MAX_BYTES||session.getUsableSpace()<RESERVE+image.length)return "";
   try(FileOutputStream output=new FileOutputStream(file)){output.write(image);}
   bytes+=image.length;return Uri.fromFile(file).toString();
  }catch(Exception e){file.delete();return "";}
 }
 synchronized void end(String id){if(token!=null&&token.equals(id))close();}
 synchronized void close(){if(session!=null)deleteSession(session);session=null;token=null;bytes=0;}
 private static void deleteSession(File dir){
  File[] files=dir.listFiles();
  if(files!=null)for(File f:files)if(f.isFile()&&f.getName().matches("[0-9]+\\.jpg"))f.delete();
  dir.delete();
 }
}
