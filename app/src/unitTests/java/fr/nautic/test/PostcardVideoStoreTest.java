package fr.nautic.test;
import org.junit.Test;
import static org.junit.Assert.*;
public class PostcardVideoStoreTest {
 @Test public void yuvBlackWhiteAndRed(){
  byte[] y=new byte[4],u=new byte[1],v=new byte[1];
  PostcardVideoStore.convert(new int[]{0xff000000,0xffffffff,0xffff0000,0xff00ff00},2,2,y,u,v);
  assertEquals(16,y[0]&255);assertEquals(235,y[1]&255);assertEquals(82,y[2]&255);assertEquals(144,y[3]&255);
  assertEquals(128,u[0]&255);assertEquals(128,v[0]&255);
 }
}
