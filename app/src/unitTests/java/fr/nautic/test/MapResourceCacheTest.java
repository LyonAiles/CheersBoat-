package fr.nautic.test;
import okhttp3.HttpUrl;
import org.junit.Test;
import static org.junit.Assert.*;
public class MapResourceCacheTest {
 @Test public void restrictToPublicChartResources(){
  assertTrue(MapResourceCache.allowed(HttpUrl.parse("https://tiles.openfreemap.org/styles/liberty")));
  assertTrue(MapResourceCache.allowed(HttpUrl.parse("https://tiles.mapterhorn.com/tilejson.json")));
  assertTrue(MapResourceCache.allowed(HttpUrl.parse("https://data.geopf.fr/wmts?LAYER=ORTHOIMAGERY.ORTHOPHOTOS&REQUEST=GetTile")));
  assertTrue(MapResourceCache.allowed(HttpUrl.parse("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/16/123/456")));
  assertFalse(MapResourceCache.allowed(HttpUrl.parse("https://tiles.openfreemap.org.evil.test/styles/liberty")));
  assertFalse(MapResourceCache.allowed(HttpUrl.parse("http://tiles.openfreemap.org/styles/liberty")));
  assertFalse(MapResourceCache.allowed(HttpUrl.parse("https://user:pass@tiles.openfreemap.org/styles/liberty")));
  assertFalse(MapResourceCache.allowed(HttpUrl.parse("https://data.geopf.fr/geocodage/search?q=test")));
  assertFalse(MapResourceCache.allowed(HttpUrl.parse("https://192.168.1.1/camera")));
 }
}
