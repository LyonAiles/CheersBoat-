const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const java='app/src/main/java/fr/nautic/test/';
const activity=fs.readFileSync(java+'CameraActivity.java','utf8'),network=fs.readFileSync(java+'CameraNetworkDiscovery.java','utf8'),range=fs.readFileSync(java+'CameraNetworkRange.java','utf8'),extensions=fs.readFileSync('app/src/main/assets/nautic-extensions.js','utf8');
assert(!activity.includes('n=101;n<=132'));assert(!extensions.includes('Recherche de 32 adresses'));
assert.match(network,/getLinkAddresses\(\)/);assert.match(network,/link\.getPrefixLength\(\)/);assert.match(network,/network\.getSocketFactory\(\)/);assert.match(network,/range\.contains\(host\)/);
assert.match(range,/n<=last/);assert.match(range,/n!=local/);assert.match(range,/prefix<22\|\|prefix>30/);
assert.match(activity,/newFixedThreadPool\(16\)/);assert.match(activity,/currentScan\(generation\)/);assert.match(activity,/scanPool\.shutdownNow\(\)/);
assert.match(activity,/save\.setEnabled\(false\)/);assert.match(activity,/onRenderedFirstFrame\(\).*verified\[0\]=address/);assert.match(activity,/if\(verified\[0\]!=null\)/);assert(!activity.includes('test.performClick()'));
assert.match(activity,/CameraStreamPolicy\.discoveryPreview/);assert.match(activity,/CameraStreamPolicy\.alternateQuality/);assert.match(activity,/!CameraRtspFailure\.authentication\(response\)/);assert.match(activity,/setTimeoutMs\(CameraTransportPolicy\.AUTO.equals\(actualMode\)\?8000:15000\)/);assert.match(activity,/CameraTransportPolicy\.retryTransport/);assert.match(network,/if\(!CameraTransportPolicy\.defaultRoute\(wifiIsDefault\)\)factory.setSocketFactory/);assert.match(activity,/CameraNetworkDiscovery\.rememberTransport/);assert.match(activity,/20000\)/);assert.match(activity,/quality\."\+slot/);
assert.match(activity,/allVisibleFailed\(\)/);assert.match(activity,/wifi\.probe\(host,old\.getPort\(\)>0\?old\.getPort\(\):554\)==1/);
for(const f of ['CameraActivity.java','CameraMosaicActivity.java','DashboardCameras.java'])assert.match(fs.readFileSync(java+f,'utf8'),/CameraNetworkDiscovery\.rtspFactory/);
// An open RTSP stream must not wipe the independent ONVIF account; every video surface respects the verified anonymous flag.
for(const f of ['CameraActivity.java','CameraMosaicActivity.java','DashboardCameras.java'])assert.match(fs.readFileSync(java+f,'utf8'),/getBoolean\("rtspAnonymous"\+/);
assert.match(activity,/user.isEmpty\(\)\?credentialForSlot\("username",slot\):user/);
assert.match(activity,/remove\("rtspAnonymous"\+cameraIndex\)/);
const root={};root.window=root;vm.runInNewContext(fs.readFileSync('app/src/main/assets/nautic-object-numbers.js','utf8'),root);
const captions=new Map(root.NauticCatalog.uiRecords.map(row=>[row.translations.fr,row.translations]));for(const m of activity.matchAll(/\btr\("([^"]+)"\)/g)){const tr=captions.get(m[1]);assert(tr,'Missing caption: '+m[1]);for(const l of ['fr','en','nl','it','es','de'])assert(tr[l],m[1]+' '+l);}
console.log('PASS: Wi-Fi subnet scope, bounded scan, cancellation, explicit frame verification, Wi-Fi playback routing and six-language captions.');
