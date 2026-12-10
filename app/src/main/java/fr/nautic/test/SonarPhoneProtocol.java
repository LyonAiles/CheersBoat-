package fr.nautic.test;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/** SP200A UDP wire format. See tools/sonarphone/README.md. No Android dependency. */
final class SonarPhoneProtocol {
 static final int PORT=5000, FRAME_LENGTH=796;
 static int u(byte[] b,int at){return b[at]&255;}
 static int word(byte[] b,int at){return u(b,at)|(u(b,at+1)<<8);}
 static boolean header(byte[] b,int length,String type){
  return length>=6+type.length()&&length<=b.length&&u(b,0)==255&&u(b,1)==0&&u(b,2)==255&&u(b,3)==0
   &&word(b,4)==length&&type.equals(new String(b,6,type.length(),StandardCharsets.US_ASCII));
 }
 static byte[] discover(){byte[] b=new byte[29];b[0]=70;b[1]=88;b[2]=21;b[19]=(byte)179;return b;}
 static byte[] master(byte[] b,int length){
  if(length!=32||!header(b,length,"REDYFX"))return null;
  byte[] mac=Arrays.copyOfRange(b,26,32);
  boolean unset=true;for(byte v:mac)if((v&255)!=17)unset=false;
  return unset?null:mac;
 }
 static byte[] request(byte[] mac,int beam){return request(mac,beam,0,0);}
 static byte[] request(byte[] mac,int beam,int minimum,int maximum){
  if(minimum<0||maximum<0||maximum>73||(maximum==0?minimum!=0:minimum>=maximum))throw new IllegalArgumentException("SP200A range");
  if(mac==null||mac.length!=6||(beam!=8&&beam!=2))throw new IllegalArgumentException("SP200A configuration");
  byte[] b=new byte[29];b[0]=70;b[1]=67;b[2]=21;b[4]=(byte)244;b[5]=2;
  // Range in metres; maximum zero selects auto range. Pairing is unchanged.
  b[6]=(byte)minimum;b[7]=(byte)(minimum>>8);b[8]=(byte)maximum;b[9]=(byte)(maximum>>8);
  b[13]=(byte)beam;System.arraycopy(mac,0,b,21,6);
  int sum=0;for(int i=0;i<19;i++)sum+=u(b,i);b[19]=(byte)sum;b[20]=(byte)(sum>>8);return b;
 }
 static final class Reading {
  final double rangeMetres,battery;final int beam,temperature,units,whole,fraction;final boolean hasEcho;
  Reading(double range,boolean echo,int beam,int temperature,double battery,int units,int whole,int fraction){this.rangeMetres=range;this.hasEcho=echo;this.beam=beam;this.temperature=temperature;this.battery=battery;this.units=units;this.whole=whole;this.fraction=fraction;}
 }
 static Reading reading(byte[] b,int length){return reading(b,length,10);}
 static Reading reading(byte[] b,int length,int fractionScale){
  if(fractionScale!=10&&fractionScale!=100)return null;
  if(length!=FRAME_LENGTH||!header(b,length,"REDYFC")||u(b,21)>1||u(b,25)>99||u(b,31)>99||(u(b,32)!=8&&u(b,32)!=2))return null;
  if(u(b,25)>=fractionScale)return null;
  // The byte at 25 is a fractional field, not a decimal string. Known
  // implementations disagree on tenths/hundredths; never infer from its value.
  double value=(word(b,23)*fractionScale+u(b,25))/(double)fractionScale;
  if(u(b,21)==1)value*=.3048;
  // Zero / implausible depths never become a valid zero-depth measurement.
  boolean echo=value>=.6&&value<=73.2;
  return new Reading(value,echo,u(b,32),u(b,26),u(b,30)+u(b,31)/100.0,u(b,21),word(b,23),u(b,25));
 }
}
