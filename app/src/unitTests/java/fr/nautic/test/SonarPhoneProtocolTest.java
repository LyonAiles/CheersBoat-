package fr.nautic.test;

import org.junit.Test;
import static org.junit.Assert.*;

public class SonarPhoneProtocolTest {
 static byte[] frame(String type,int length){
  byte[] b=new byte[length];b[0]=(byte)255;b[2]=(byte)255;b[4]=(byte)length;b[5]=(byte)(length>>8);
  byte[] t=type.getBytes(java.nio.charset.StandardCharsets.US_ASCII);System.arraycopy(t,0,b,6,t.length);return b;
 }
 static byte[] reading(){byte[] b=frame("REDYFC",796);b[23]=1;b[25]=90;b[30]=12;b[31]=65;b[32]=8;return b;}
 @Test public void decodesMetresAndFeet(){
  byte[] b=reading();SonarPhoneProtocol.Reading r=SonarPhoneProtocol.reading(b,b.length);
  assertNotNull(r);assertTrue(r.hasEcho);assertEquals(1.9,r.rangeMetres,.00001);assertEquals(12.65,r.battery,.00001);
  b[21]=1;b[23]=10;b[25]=50;
  assertEquals(3.2004,SonarPhoneProtocol.reading(b,b.length).rangeMetres,.00001);
 }
 @Test public void zeroAndOutOfRangeAreMissing(){
  byte[] b=reading();b[23]=0;b[25]=0;assertFalse(SonarPhoneProtocol.reading(b,b.length).hasEcho);
  b[23]=(byte)255;assertFalse(SonarPhoneProtocol.reading(b,b.length).hasEcho);
 }
 @Test public void rejectsTruncatedAndUnknownPackets(){
  byte[] b=reading();for(int size=0;size<796;size++)assertNull(SonarPhoneProtocol.reading(b,size));
  b[25]=100;assertNull(SonarPhoneProtocol.reading(b,796));b[25]=90;
  b[21]=2;assertNull(SonarPhoneProtocol.reading(b,796));b[21]=0;
  b[0]=0;assertNull(SonarPhoneProtocol.reading(b,796));b[0]=(byte)255;
  b[4]=0;assertNull(SonarPhoneProtocol.reading(b,796));
 }
 @Test public void discoveryMasterAndRequest(){
  byte[] fx=SonarPhoneProtocol.discover();assertEquals(29,fx.length);assertEquals(179,SonarPhoneProtocol.word(fx,19));
  byte[] reply=frame("REDYFX",32);java.util.Arrays.fill(reply,26,32,(byte)17);assertNull(SonarPhoneProtocol.master(reply,32));
  for(int i=0;i<6;i++)reply[26+i]=(byte)(30+i);
  byte[] mac=SonarPhoneProtocol.master(reply,32);assertNotNull(mac);
  byte[] request=SonarPhoneProtocol.request(mac,8);assertArrayEquals(mac,java.util.Arrays.copyOfRange(request,21,27));
  int sum=0;for(int i=0;i<19;i++)sum+=SonarPhoneProtocol.u(request,i);
  assertEquals(sum,SonarPhoneProtocol.word(request,19));assertEquals(8,request[13]);assertEquals(0,request[11]);assertEquals(0,request[8]);
 }
 @Test public void manualRangeAndBounds(){
  byte[] request=SonarPhoneProtocol.request(new byte[6],2,1,12);
  assertEquals(1,SonarPhoneProtocol.word(request,6));assertEquals(12,SonarPhoneProtocol.word(request,8));assertEquals(2,request[13]);
  int sum=0;for(int i=0;i<19;i++)sum+=SonarPhoneProtocol.u(request,i);assertEquals(sum,SonarPhoneProtocol.word(request,19));
  for(int[] bounds:new int[][]{{1,0},{-1,12},{12,12},{0,74}}){
   boolean rejected=false;try{SonarPhoneProtocol.request(new byte[6],8,bounds[0],bounds[1]);}catch(IllegalArgumentException expected){rejected=true;}assertTrue(rejected);
  }
 }
}
