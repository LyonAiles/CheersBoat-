const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const assets='app/src/main/assets/',java='app/src/main/java/fr/nautic/test/';
const dashboard=fs.readFileSync(assets+'nautic-dashboard.js','utf8');
const left={hidden:false},right={hidden:false},button={hidden:true,attributes:{},setAttribute(key,value){this.attributes[key]=value;}};
let mask=0;
const context={URL,bridge:{cameraInitializedMask(){}},call:()=>mask,feeds:{left:{camera:1},right:{camera:3}},
 leftMedallion:'left',rightMedallion:'right',swappedMedallion:null,medallionsRequested:false,centralVideoReady:true,
 $:id=>id==='left'?left:right,medallionTool:button,mapCamera:{hidden:false,classList:{contains:()=>false}},cameraConfig:()=>({})};
vm.createContext(context);
vm.runInContext(dashboard.slice(dashboard.indexOf(' function initializedCameraMask('),dashboard.indexOf(' const lensPath=')),context);
function check(expectLeft,expectRight,expectButton){
 context.refreshMedallions();
 assert.deepEqual([!left.hidden,!right.hidden,!button.hidden],[expectLeft,expectRight,expectButton]);
}
check(false,false,false);
mask=1;check(false,false,true);
context.medallionsRequested=true;check(true,false,true);
mask=4;check(false,true,true);
mask=5;check(true,true,true);
context.centralVideoReady=false;check(false,false,false);context.centralVideoReady=true;check(true,true,true);
mask=2;check(false,false,false);
mask=0;check(false,false,false);
mask=1;context.mapCamera.hidden=true;check(false,false,false);
context.mapCamera.hidden=false;context.refreshMedallions(true);assert(left.hidden&&right.hidden&&button.hidden);
context.swappedMedallion='left';context.feeds.left={camera:2};check(false,false,true);
context.bridge={};assert.equal(context.initializedCameraMask({cam1:'rtsp://192.168.1.3:554/stream1',cam2:'',cam3:'not an address',cameraSimulation42:true}),1);
assert.equal(context.initializedCameraMask({cam3:'http://192.168.1.4/video'}),4);
const extensions=fs.readFileSync(assets+'nautic-extensions.js','utf8');
assert(!extensions.includes("['mapCameraMedallions',"));
const main=fs.readFileSync(java+'MainActivity.java','utf8');assert.match(main,/cameraInitializedMask\(\).*?TrematageAccess.address/s);assert.match(main,/prefs.contains\("username"\+index\)/);
const native=fs.readFileSync(java+'DashboardCameras.java','utf8');
assert.match(native,/isMapView\(id\)&&!centralReady\?0f/);assert.match(native,/centralVideoReady\(true\)/);assert.match(native,/centralVideoReady\(false\)/);
assert.match(native,/centralSource!=null&&centralSource.rendered&&!centralSource.failed/);
assert.match(dashboard,/state.token!==centralRequestToken/);
console.log('PASS: medallions on demand; independently initialized slots; no simulated cameras or global setting.');
