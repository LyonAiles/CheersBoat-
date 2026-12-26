package fr.nautic.test;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.view.PixelCopy;
import android.view.Window;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashSet;

/** A single, optional snapshot of CheersBoat's own window. Never a background screen recording. */
final class SavScreenshot {
 private static final String DIRECTORY="sav-captures";
 private static final long RETENTION_MS=7L*24*60*60*1000;
 private static final int MAX_SIDE=1920;
 interface Result {void ready(Bitmap image);}

 static void discard(Bitmap image){if(image!=null&&!image.isRecycled())image.recycle();}

 /** Request the current composed frame before removing the SAV markers or opening a dialog.
     PixelCopy includes hardware-rendered content; avoid a misleading partial canvas on failure. */
 static void capture(Activity activity,Window window,Result callback){
  if(Build.VERSION.SDK_INT<26||window==null||activity.isFinishing()||activity.isDestroyed()){
   callback.ready(null);return;
  }
  int width=window.getDecorView().getWidth(),height=window.getDecorView().getHeight();
  if(width<=0||height<=0){callback.ready(null);return;}
  double ratio=Math.min(1.0,MAX_SIDE/(double)Math.max(width,height));
  final Bitmap image;
  try{image=Bitmap.createBitmap(Math.max(1,(int)Math.round(width*ratio)),Math.max(1,(int)Math.round(height*ratio)),Bitmap.Config.ARGB_8888);}
  catch(RuntimeException|OutOfMemoryError unavailable){callback.ready(null);return;}
  Handler handler=new Handler(Looper.getMainLooper());
  final boolean[] finished={false};
  // Keep the one-shot UI responsive even if a hardware surface fails to return a frame.
  Runnable timeout=()->{if(!finished[0]){finished[0]=true;callback.ready(null);}};
  handler.postDelayed(timeout,700);
  try{
   PixelCopy.request(window,image,result->{
    handler.removeCallbacks(timeout);
    if(finished[0]){discard(image);return;}
    finished[0]=true;
    if(result==PixelCopy.SUCCESS)callback.ready(image);
    else{discard(image);callback.ready(null);}
   },handler);
  }catch(RuntimeException unavailable){
   handler.removeCallbacks(timeout);
   if(!finished[0]){finished[0]=true;discard(image);callback.ready(null);}
  }
 }

 private static File directory(Activity a){return new File(a.getCacheDir(),DIRECTORY);}
 static void prune(Activity a){
  File[] files=directory(a).listFiles();if(files==null)return;
  long cutoff=System.currentTimeMillis()-RETENTION_MS;
  for(File f:files)if(f.isFile()&&(f.getName().startsWith("Nautic-SAV-")||f.getName().startsWith("CheersBoat-SAV-"))&&f.lastModified()<cutoff)f.delete();
 }

 /** A file is created only after the user checks the attachment option and prepares the mail.
     The shared provider exposes only the dedicated cache subdirectory via a temporary read grant. */
 static void prepareMail(Activity activity,int number,String recipient,String subject,String body,Bitmap image)throws IOException{
  if(image==null||image.isRecycled())throw new IOException("Capture indisponible");
  prune(activity);File dir=directory(activity);
  if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException("Dossier inaccessible");
  File file=File.createTempFile("CheersBoat-SAV-"+number+"-", ".png",dir);
  boolean handedOff=false;
  try{
   try(FileOutputStream out=new FileOutputStream(file)){
    if(!image.compress(Bitmap.CompressFormat.PNG,100,out))throw new IOException("Capture inaccessible");
   }
   Uri uri=FileProvider.getUriForFile(activity,activity.getPackageName()+".sondeur-files",file);
   Intent base=new Intent(Intent.ACTION_SEND).setType("image/png");
   base.putExtra(Intent.EXTRA_EMAIL,new String[]{recipient});
   base.putExtra(Intent.EXTRA_SUBJECT,subject);base.putExtra(Intent.EXTRA_TEXT,body);
   base.putExtra(Intent.EXTRA_STREAM,uri);
   base.setClipData(ClipData.newRawUri("Capture CheersBoat",uri));
   base.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

   // ACTION_SENDTO handles plain mail reliably but attachments require ACTION_SEND.
   // Offer only packages that also declare mailto support, not unrelated share/social targets.
   PackageManager pm=activity.getPackageManager();
   Intent mailto=new Intent(Intent.ACTION_SENDTO,Uri.parse("mailto:"));
   LinkedHashSet<String> packages=new LinkedHashSet<>();
   for(ResolveInfo info:pm.queryIntentActivities(mailto,PackageManager.MATCH_DEFAULT_ONLY))
    if(info.activityInfo!=null)packages.add(info.activityInfo.packageName);
   ArrayList<Intent> choices=new ArrayList<>();
   for(String pkg:packages){
    Intent candidate=new Intent(base).setPackage(pkg);
    if(candidate.resolveActivity(pm)==null)candidate.setType("message/rfc822");
    if(candidate.resolveActivity(pm)!=null)choices.add(candidate);
   }
   if(choices.isEmpty())throw new IOException("Aucune application mail compatible avec les pièces jointes");
   Intent open=choices.get(0);
   if(choices.size()>1){
    Intent chooser=Intent.createChooser(open,"Préparer le mail");
    chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS,choices.subList(1,choices.size()).toArray(new Intent[0]));
    chooser.setClipData(base.getClipData());chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    open=chooser;
   }
   activity.startActivity(open);handedOff=true;
  }finally{if(!handedOff)file.delete();}
 }
 private SavScreenshot(){}
}
