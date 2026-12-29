package fr.nautic.test;

import org.junit.Test;
import java.util.Arrays;
import java.util.List;
import static org.junit.Assert.*;

public class CameraNetworkRangeTest {
 @Test public void hotspotIncludesAllUsableHostsOutsideOldWindow(){
  CameraNetworkRange range=new CameraNetworkRange("192.168.43.20",24);
  List<String> hosts=range.hosts(Arrays.asList("192.168.43.243","192.168.254.243","192.168.43.243"));
  assertEquals(253,hosts.size());assertEquals("192.168.43.243",hosts.get(0));
  assertTrue(hosts.contains("192.168.43.2"));assertTrue(hosts.contains("192.168.43.254"));
  assertFalse(hosts.contains("192.168.43.20"));assertFalse(hosts.contains("192.168.43.255"));assertFalse(hosts.contains("192.168.254.243"));
 }
 @Test public void actualPrefixMayCrossOctet(){
  CameraNetworkRange range=new CameraNetworkRange("172.20.11.2",23);
  List<String> hosts=range.hosts(Arrays.asList("172.20.10.255","172.20.11.255","172.20.9.4"));
  assertEquals(509,hosts.size());assertEquals("172.20.10.255",hosts.get(0));
  assertTrue(hosts.contains("172.20.11.0"));assertFalse(hosts.contains("172.20.10.0"));assertFalse(hosts.contains("172.20.11.255"));
 }
 @Test public void smallNetwork(){assertEquals(Arrays.asList("10.0.0.2"),new CameraNetworkRange("10.0.0.1",30).hosts(Arrays.asList("10.0.0.3")));}
 @Test(expected=IllegalArgumentException.class) public void broadNetworkRejected(){new CameraNetworkRange("10.10.4.3",16);}
 @Test public void invalidOrRemoteHostsRejected(){CameraNetworkRange range=new CameraNetworkRange("192.168.1.25",24);for(String s:Arrays.asList("invalid","192.168.1.256","192.168.2.9","192.168.1.0","192.168.1.255",null))assertFalse(range.contains(s));}
}
