const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const code=fs.readFileSync('app/src/main/assets/nautic-welcome.js','utf8');
function fixture(){
 const dom=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,calls=[];let timeout;
 w.setTimeout=(fn,ms)=>{assert.equal(ms,15000);timeout=fn;return 1};w.clearTimeout=()=>{};
 w.nauticPrepareStartupMap=()=>calls.push('map');w.nauticDashboardResume=()=>calls.push('cameras');
 w.addEventListener('nauticstartupmap',()=>calls.push('visible'));
 w.eval(code);
 return {dom,w,calls,expire:()=>timeout(),preload:()=>w.document.dispatchEvent(new w.Event('DOMContentLoaded')),cls:()=>w.document.documentElement.classList};
}
let f=fixture();assert.equal(f.w.nauticStartupPending,true);assert.equal(f.w.nauticStartupCameraPending,true);
assert.match(f.w.document.getElementById('nauticStartupIntro').textContent,/⚓ CheersBoat/);
assert.ok(f.cls().contains('nautic-resume-attention'));
f.preload();assert.equal(f.w.nauticStartupPending,false);assert.deepEqual(f.calls,['map']);assert.ok(f.cls().contains('nautic-startup'));
f.w.nauticStartupChartState('ready');assert.ok(!f.cls().contains('nautic-startup'),'ready map appears immediately');
assert.equal(f.w.document.getElementById('nauticStartupIntro'),null);
assert.equal(f.w.nauticStartupCameraPending,true);assert.deepEqual(f.calls,['map','visible']);
assert.ok(f.cls().contains('nautic-resume-attention'),'loading completion never acknowledges 1045');f.w.nauticAcknowledgeResume();assert.ok(f.cls().contains('nautic-resume-acknowledged'));assert.ok(!f.cls().contains('nautic-resume-attention'));
f.w.nauticReleaseStartup();assert.deepEqual(f.calls,['map','visible','cameras']);f.dom.window.close();
f=fixture();f.preload();f.expire();assert.ok(f.w.document.getElementById('nauticStartupIntro'),'logo stays after 15 seconds if chart is not ready');
assert.equal(f.w.document.getElementById('nauticStartupLoading').textContent,'Chargement de la carte…');assert.ok(f.cls().contains('nautic-startup'));
f.w.nauticStartupChartState('failed');assert.equal(f.w.document.getElementById('nauticStartupLoading').textContent,'Carte indisponible');assert.ok(f.cls().contains('nautic-startup'));assert.ok(f.w.document.getElementById('nauticStartupIntro'));
f.w.nauticStartupChartState('loading');f.w.nauticStartupChartState('ready');assert.ok(!f.cls().contains('nautic-startup'));assert.deepEqual(f.calls,['map','visible']);f.dom.window.close();
f=fixture();f.w.nauticReleaseStartup();assert.deepEqual(f.calls,['map','cameras']);assert.ok(f.cls().contains('nautic-startup'));assert.ok(f.w.document.getElementById('nauticStartupIntro'),'click cannot reveal incomplete map');f.w.nauticStartupChartState('ready');assert.deepEqual(f.calls,['map','cameras','visible']);f.expire();assert.deepEqual(f.calls,['map','cameras','visible']);f.dom.window.close();
// Explicit no chart remains a welcome state even after a previous ready map.
f=fixture();f.preload();f.w.nauticStartupChartState('none');assert.ok(f.cls().contains('nautic-welcome-only'));assert.ok(!f.cls().contains('nautic-startup'));assert.ok(f.w.document.getElementById('nauticStartupIntro'));let raceOpened=0;f.w.nauticOpenRace=()=>raceOpened++;f.w.document.getElementById('nauticRaceOpen').click();assert.equal(raceOpened,1);assert.equal(f.w.nauticStartupCameraPending,true);
f.w.nauticStartupChartState('loading');assert.ok(f.cls().contains('nautic-startup'));assert.ok(f.w.nauticStartupChartHidden);f.w.nauticStartupChartState('ready');assert.equal(f.w.document.getElementById('nauticStartupIntro'),null);
f.w.nauticStartupChartState('none');assert.ok(f.w.document.getElementById('nauticStartupIntro'),'no chart restores the welcome');
f.w.nauticStartupChartState('loading');f.w.nauticStartupChartState('failed');assert.ok(f.w.document.getElementById('nauticStartupIntro'));f.w.nauticStartupChartState('ready');assert.equal(f.w.document.getElementById('nauticStartupIntro'),null);f.dom.window.close();
const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');
assert.match(css,/html\.nautic-resume-attention #nauticNavigationResume\{animation:/);
assert.match(css,/html\.nautic-resume-acknowledged/);
const vector=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
assert.match(vector,/engine\.isStyleLoaded\?\.\(\)!==true\|\|engine\.areTilesLoaded\?\.\(\)!==true/);
console.log('PASS logo remains until readiness even after 15 seconds, hidden chart preload, loading failure, independent camera activation, 1045 until click');
const vm=require('node:vm');
const ext=fs.readFileSync('app/src/main/assets/nautic-extensions.js','utf8');
const layers=[],states=[];
const noChart={state:{mapEngine:'none',lastMapEngine:'vector',map:'osm'},layerDefs:{osm:{}},navigationMapEngine:v=>v,window:{nauticApplyNavigation(s){assert.equal(s.mapEngine,'none');}},persist(){assert.fail('explicit none must not be overwritten');}};
vm.runInNewContext(ext.slice(ext.indexOf('window.nauticPrepareStartupMap='),ext.indexOf('// Explicit navigation restart:')),noChart);noChart.window.nauticPrepareStartupMap();
assert.match(css,/html\.nautic-startup #mapWrap > :not\(#nauticStartupIntro,#nauticMapToolbar\) \*\{visibility:hidden!important\}/);
assert.doesNotMatch(css,/html\.nautic-startup[^{}]+#mapZoomIn[^{}]+\{[^}]*visibility:visible/);
class TileLayer{
 constructor(){this.busy=true;this.events={};layers.push(this);}
 on(names,fn){for(const name of names.split(' '))(this.events[name]??=[]).push(fn);return this;}
 emit(name,event={}){for(const fn of this.events[name]??[])fn(event);}
 isLoading(){return this.busy}
 addTo(){return this;}
}
const ctx={window:{L:{TileLayer,tileLayer:()=>new TileLayer()},nauticStartupChartState:s=>states.push(s)},L:{TileLayer,tileLayer:()=>new TileLayer()},map:{invalidateSize(){},eachLayer(){}},layoutNavigationMap(){},layerDefs:{sea:{label:'Mer',url:'test'}},state:{mapEngine:'legacy'},persist(){},rotateMap(){},document:{querySelector(){return null}},chosenLayer:null};
vm.createContext(ctx);vm.runInContext(ext.slice(ext.indexOf('function setLayer(id){'),ext.indexOf('window.nauticChartSelection=')),ctx);
ctx.setLayer('sea');assert.deepEqual(states,['loading']);layers[0].busy=false;layers[0].emit('load');assert.deepEqual(states,['loading'],'both raster layers must be loaded');
const bad={};layers[1].emit('tileerror',{tile:bad});layers[1].busy=false;layers[1].emit('load');assert.equal(states.at(-1),'failed');
layers[1].emit('tileload',{tile:bad});layers[1].emit('load');assert.equal(states.at(-1),'ready');
console.log('PASS raster chart waits for every layer and reports incomplete tiles');

// No unplaced or undated data overlay, even on a ready chart.
const html=fs.readFileSync('app/src/main/assets/index.html','utf8');
assert.match(html,/id="mapBoat" hidden/);assert.match(html,/id="windWidget" class="mapWidget" hidden/);
assert.match(css,/html\.nautic-startup #mapWrap :is\(#mapBoat,#windWidget,#nauticCompassRose,#nauticTidalArrows,[^}]+visibility:hidden!important/);
const boat={hidden:true,style:{setProperty(k,v){this[k]=v}},dataset:{}};
const pos={lat:47,lon:-1,t:Date.now(),acc:5};const B={window:{nauticStartupChartHidden:true},wrap:{clientWidth:300,clientHeight:450,classList:{contains:()=>false}},$:()=>boat,stableFix:pos,latest:pos,active:true,vector:{getCenter:()=>({lat:47,lng:-1}),getBearing:()=>0,project:()=>({x:100,y:120})},chartDistance:(a,b)=>Math.hypot(a.lat-b.lat,a.lon-b.lon)*111000,heading:90,validPoint:p=>!!p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)};
vm.createContext(B);vm.runInContext(vector.slice(vector.indexOf(' function positionBoat(){'),vector.indexOf('\n window.nauticPositionBoat=')),B);
B.positionBoat();assert.equal(boat.hidden,true);B.window.nauticStartupChartHidden=false;B.latest=null;B.positionBoat();assert.equal(boat.hidden,true);B.latest=pos;B.positionBoat();assert.equal(boat.hidden,false);assert.equal(boat.style.left,'150px');assert.equal(boat.style.top,'300px');
B.window.nauticMapFreePan=true;B.vector.project=()=>({x:-10,y:100});B.positionBoat();assert.equal(boat.hidden,true);B.vector.project=()=>({x:90,y:100});B.positionBoat();assert.equal(boat.hidden,false);assert.equal(boat.style.left,'90px');B.vector.getCenter=()=>({lat:-34,lng:151});B.positionBoat();assert.equal(boat.hidden,true,'distant GPS marker must not be projected onto race');B.vector.getCenter=()=>({lat:47,lng:-1});B.latest={...pos,t:Date.now()-31000};B.positionBoat();assert.equal(boat.hidden,true);
const app=fs.readFileSync('app/src/main/assets/app.js','utf8'),wind={hidden:true},arrow={style:{}},C={window:{nauticStartupChartHidden:true},$:id=>({windWidget:wind,windArrow:arrow,mapBoat:boat}[id]),weather:null,weatherAt:Date.now(),WIND_PERIOD:300000,lastCompassBearing:20,weatherLocation:pos,latest:pos,navigationFixValid:B.validPoint,distanceM:()=>0};
vm.createContext(C);vm.runInContext(app.slice(app.indexOf('function updateWindOverlay(){'),app.indexOf("window.addEventListener('nauticstartupmap',updateWindOverlay)")),C);
boat.hidden=false;C.updateWindOverlay();assert.equal(wind.hidden,true);C.weather={wind_speed_10m:5,wind_direction_10m:90};C.updateWindOverlay();assert.equal(wind.hidden,true);C.window.nauticStartupChartHidden=false;C.updateWindOverlay();assert.equal(wind.hidden,false);assert.equal(arrow.style.transform,'rotate(250deg)');C.weather.wind_direction_10m=null;C.updateWindOverlay();assert.equal(wind.hidden,true);C.weather.wind_direction_10m=90;C.weatherAt-=600001;C.updateWindOverlay();assert.equal(wind.hidden,true);C.weatherAt=Date.now();boat.hidden=true;C.updateWindOverlay();assert.equal(wind.hidden,true);
console.log('PASS boat and wind remain hidden until chart, fix, position and weather are valid, and hide when invalid');
