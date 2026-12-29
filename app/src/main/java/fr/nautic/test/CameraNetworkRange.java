package fr.nautic.test;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;

/** IPv4 host plan for a connected Wi-Fi network; never expands beyond that network. */
final class CameraNetworkRange {
 static final int MAX_HOSTS=1022;
 final long local,first,last;
 CameraNetworkRange(String address,int prefix){
  local=number(address);
  if(prefix<22||prefix>30)throw new IllegalArgumentException("Unsupported Wi-Fi prefix");
  long mask=(0xffffffffL<<(32-prefix))&0xffffffffL;
  first=(local&mask)+1;last=(local|(~mask&0xffffffffL))-1;
  if(local<first||local>last||last-first+1>MAX_HOSTS)throw new IllegalArgumentException("Invalid Wi-Fi range");
 }
 boolean contains(String host){try{long n=number(host);return n>=first&&n<=last&&n!=local;}catch(IllegalArgumentException e){return false;}}
 List<String> hosts(List<String> known){
  LinkedHashSet<String> out=new LinkedHashSet<>();
  for(String host:known)if(contains(host))out.add(address(number(host)));
  for(long n=first;n<=last;n++)if(n!=local)out.add(address(n));
  return new ArrayList<>(out);
 }
 static long number(String address){
  if(address==null)throw new IllegalArgumentException("Missing address");
  String[] parts=address.split("\\.",-1);if(parts.length!=4)throw new IllegalArgumentException("Not IPv4");
  long n=0;for(String p:parts){if(!p.matches("[0-9]{1,3}"))throw new IllegalArgumentException("Not IPv4");int b=Integer.parseInt(p);if(b>255)throw new IllegalArgumentException("Not IPv4");n=(n<<8)|b;}return n;
 }
 static String address(long n){return ((n>>24)&255)+"."+((n>>16)&255)+"."+((n>>8)&255)+"."+(n&255);}
}
