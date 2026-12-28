package fr.nautic.test;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.Image;
import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.UUID;

/** App-private, silent H.264 postcards. JPEG staging is disposable, not journal history. */
final class PostcardVideoStore {
 private static final String PREFIX="data:image/jpeg;base64,";
 private static final int FPS=21, BITRATE=2_000_000;
 private static final long RESERVE=100L*1024*1024;
 private final File root,work;
 private String token,status="idle"; private File stage; private int written,encoded,frameCount=501,km=5; private String failure="";
 private static PostcardVideoStore instance;
 static synchronized PostcardVideoStore get(Context c){if(instance==null)instance=new PostcardVideoStore(c.getApplicationContext());return instance;}
 private PostcardVideoStore(Context c){
  root=new File(c.getFilesDir(),"postcard-mp4");work=new File(c.getCacheDir(),"postcard-video-work");root.mkdirs();work.mkdirs();
  File[] old=work.listFiles();if(old!=null)for(File f:old)if(valid(f.getName()))clean(f);
  File[] partial=root.listFiles();if(partial!=null)for(File f:partial)if(f.getName().matches("[a-f0-9-]{36}\\.part"))f.delete();
  // Only legacy disposable postcard JPEGs, never the log, photos or routes.
  File oldCache=new File(c.getCacheDir(),"postcard-replay");File[] dirs=oldCache.listFiles();if(dirs!=null)for(File f:dirs)if(valid(f.getName()))clean(f);
 }
 private static boolean valid(String s){return s!=null&&s.matches("[a-f0-9-]{36}");}
 synchronized String begin(int distance,int frames){
  if(distance<5||distance>25||frames<distance*100+1||frames>distance*100+43)return "";
  if("encoding".equals(status))return "";
  if(stage!=null)clean(stage);
  km=distance;frameCount=frames;token=UUID.randomUUID().toString();stage=new File(work,token);written=encoded=0;failure="";
  if(!stage.mkdirs()||stage.getUsableSpace()<RESERVE){clean(stage);stage=null;status="error";failure="space";return "";}
  status="capturing";return token;
 }
 synchronized boolean write(String id,int index,String data){
  if(!"capturing".equals(status)||id==null||!id.equals(token)||stage==null||index!=written||index>=frameCount||data==null||!data.startsWith(PREFIX)||data.length()>720000)return false;
  File f=new File(stage,index+".jpg");
  try{
   byte[] jpg=Base64.decode(data.substring(PREFIX.length()),Base64.DEFAULT);
   if(jpg.length<4||jpg.length>512000||jpg[0]!=(byte)255||jpg[1]!=(byte)216||stage.getUsableSpace()<RESERVE+jpg.length)throw new IOException("space or image");
   try(FileOutputStream out=new FileOutputStream(f)){out.write(jpg);}written++;return true;
  }catch(Exception e){f.delete();failure="storage";return false;}
 }
 synchronized void abort(String id){if(id!=null&&id.equals(token)&&"capturing".equals(status)){clean(stage);stage=null;status="idle";}}
 synchronized boolean finish(String id,String name,String description){
  if(!"capturing".equals(status)||id==null||!id.equals(token)||written!=frameCount||stage==null)return false;
  File input=stage;stage=null;status="encoding";encoded=0;long created=System.currentTimeMillis();
  String title=name==null?"":name.substring(0,Math.min(160,name.length()));
  new Thread(()->{
   File tmp=new File(root,id+".part"),target=new File(root,id+".mp4"),meta=new File(root,id+".json"),metaTmp=new File(root,id+".json.part");
   try{
    encode(input,tmp,frameCount);
    JSONObject row=new JSONObject();row.put("id",id);row.put("name",title);row.put("date",created);row.put("km",km);row.put("seconds",frameCount/(double)FPS);row.put("scenario",description==null?"":description.substring(0,Math.min(600,description.length())));row.put("bytes",tmp.length());
    if(!tmp.renameTo(target))throw new IOException("rename");
    try(FileOutputStream out=new FileOutputStream(metaTmp)){out.write(row.toString().getBytes(StandardCharsets.UTF_8));}
    if(!metaTmp.renameTo(meta))throw new IOException("metadata");
    synchronized(this){status="done";}
   }catch(Exception e){tmp.delete();target.delete();meta.delete();metaTmp.delete();synchronized(this){status="error";failure=e.getClass().getSimpleName();}}
   finally{clean(input);}
  },"CheersBoat postcard H264").start();
  return true;
 }
 synchronized String state(){try{JSONObject o=new JSONObject();o.put("status",status);o.put("id",token==null?"":token);o.put("frames",encoded);o.put("total",frameCount);o.put("error",failure);return o.toString();}catch(Exception e){return "{}";}}
 File file(String id){return valid(id)?new File(root,id+".mp4"):null;}
 synchronized String list(){
  JSONArray rows=new JSONArray();File[] files=root.listFiles((d,n)->n.endsWith(".json")&&valid(n.substring(0,n.length()-5)));
  if(files==null)return "[]";Arrays.sort(files,(a,b)->Long.compare(b.lastModified(),a.lastModified()));
  for(File f:files)try(FileInputStream in=new FileInputStream(f)){
   if(f.length()>8192)continue;byte[] b=new byte[(int)f.length()];new DataInputStream(in).readFully(b);JSONObject row=new JSONObject(new String(b,StandardCharsets.UTF_8));File video=file(row.getString("id"));if(video!=null&&video.isFile()&&video.length()>0)rows.put(row);
  }catch(Exception ignored){}
  return rows.toString();
 }
 private static void clean(File dir){if(dir==null)return;File[] f=dir.listFiles();if(f!=null)for(File x:f)if(x.isFile()&&x.getName().matches("[0-9]+\\.jpg"))x.delete();dir.delete();}
 private void encode(File input,File output,int count)throws Exception{
  BitmapFactory.Options size=new BitmapFactory.Options();size.inJustDecodeBounds=true;BitmapFactory.decodeFile(new File(input,"0.jpg").getPath(),size);
  if(size.outWidth<=0||size.outHeight<=0)throw new IOException("frame dimensions");
  double scale=Math.min(1,720.0/Math.max(size.outWidth,size.outHeight));final int w=Math.max(16,((int)(size.outWidth*scale)/16)*16),h=Math.max(16,((int)(size.outHeight*scale)/16)*16);
  MediaCodec codec=null;MediaMuxer muxer=null;boolean muxed=false;
  try{
   codec=MediaCodec.createEncoderByType("video/avc");
   int color=MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible;
   int[] formats=codec.getCodecInfo().getCapabilitiesForType("video/avc").colorFormats;
   boolean flexible=false;for(int f:formats)if(f==color)flexible=true;
   if(!flexible){color=0;for(int f:formats)if(f==MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Planar||f==MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420SemiPlanar){color=f;break;}if(color==0)throw new IOException("YUV format");}
   MediaFormat fmt=MediaFormat.createVideoFormat("video/avc",w,h);fmt.setInteger(MediaFormat.KEY_COLOR_FORMAT,color);fmt.setInteger(MediaFormat.KEY_BIT_RATE,BITRATE);fmt.setInteger(MediaFormat.KEY_FRAME_RATE,FPS);fmt.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL,2);
   codec.configure(fmt,null,null,MediaCodec.CONFIGURE_FLAG_ENCODE);codec.start();
   muxer=new MediaMuxer(output.getPath(),MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
   MediaCodec.BufferInfo info=new MediaCodec.BufferInfo();int track=-1,next=0;boolean eosIn=false,eosOut=false;long progress=System.currentTimeMillis();
   int[] pixels=new int[w*h];byte[] y=new byte[w*h],u=new byte[w*h/4],v=new byte[w*h/4];
   while(!eosOut){
    if(System.currentTimeMillis()-progress>20000)throw new IOException("codec timeout");
    if(!eosIn){
     int index=codec.dequeueInputBuffer(10000);
     if(index>=0){
      if(next==count){codec.queueInputBuffer(index,0,0,(long)next*1000000/FPS,MediaCodec.BUFFER_FLAG_END_OF_STREAM);eosIn=true;}
      else{
       Bitmap b=BitmapFactory.decodeFile(new File(input,next+".jpg").getPath());
       if(b==null)throw new IOException("missing frame");
       Bitmap resized=Bitmap.createScaledBitmap(b,w,h,true);if(resized!=b)b.recycle();
       resized.getPixels(pixels,0,w,0,0,w,h);resized.recycle();convert(pixels,w,h,y,u,v);
       Image image=null;if(color==MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)image=codec.getInputImage(index);
       if(image!=null){Image.Plane[] planes=image.getPlanes();putPlane(planes[0],y,w,h);putPlane(planes[1],u,w/2,h/2);putPlane(planes[2],v,w/2,h/2);}
       else{
        if(color==MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)throw new IOException("encoder image unsupported");
        ByteBuffer buffer=codec.getInputBuffer(index);if(buffer==null)throw new IOException("encoder buffer");buffer.clear();buffer.put(y);
        if(color==MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Planar){buffer.put(u);buffer.put(v);}else for(int i=0;i<u.length;i++){buffer.put(u[i]);buffer.put(v[i]);}
       }
       codec.queueInputBuffer(index,0,w*h*3/2,(long)next*1000000/FPS,0);next++;synchronized(this){encoded=next;}
      }
      progress=System.currentTimeMillis();
     }
    }
    int out=codec.dequeueOutputBuffer(info,10000);
    if(out==MediaCodec.INFO_OUTPUT_FORMAT_CHANGED){if(muxed)throw new IOException("format changed");track=muxer.addTrack(codec.getOutputFormat());muxer.start();muxed=true;progress=System.currentTimeMillis();}
    else if(out>=0){
     ByteBuffer buffer=codec.getOutputBuffer(out);
     if((info.flags&MediaCodec.BUFFER_FLAG_CODEC_CONFIG)==0&&info.size>0){if(!muxed||buffer==null)throw new IOException("muxer not ready");buffer.position(info.offset);buffer.limit(info.offset+info.size);muxer.writeSampleData(track,buffer,info);}
     eosOut=(info.flags&MediaCodec.BUFFER_FLAG_END_OF_STREAM)!=0;codec.releaseOutputBuffer(out,false);progress=System.currentTimeMillis();
    }
   }
   if(!muxed)throw new IOException("missing video");muxer.stop();muxed=false;
  }finally{if(codec!=null){try{codec.stop();}catch(Exception ignored){}codec.release();}if(muxer!=null){if(muxed)try{muxer.stop();}catch(Exception ignored){}muxer.release();}}
 }
 private static int clamp(int x){return Math.max(0,Math.min(255,x));}
 static void convert(int[] p,int w,int h,byte[] y,byte[] u,byte[] v){
  for(int row=0;row<h;row++)for(int col=0;col<w;col++){int n=row*w+col,c=p[n],r=(c>>16)&255,g=(c>>8)&255,b=c&255;y[n]=(byte)clamp(((66*r+129*g+25*b+128)>>8)+16);
   if((row&1)==0&&(col&1)==0){int k=row/2*(w/2)+col/2;u[k]=(byte)clamp(((-38*r-74*g+112*b+128)>>8)+128);v[k]=(byte)clamp(((112*r-94*g-18*b+128)>>8)+128);}
  }
 }
 private static void putPlane(Image.Plane plane,byte[] data,int w,int h){ByteBuffer b=plane.getBuffer();int base=b.position(),stride=plane.getRowStride(),pixel=plane.getPixelStride();for(int y=0;y<h;y++){if(pixel==1){b.position(base+y*stride);b.put(data,y*w,w);}else for(int x=0;x<w;x++)b.put(base+y*stride+x*pixel,data[y*w+x]);}}
}
