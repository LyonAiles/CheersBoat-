const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const code=fs.readFileSync('app/src/main/assets/nautic-welcome.js','utf8');
function fixture(native,minimum=0){
 const dom=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://cheersboat.test'});
 const w=dom.window,calls=[];if(native)w.NauticAndroid=native;
 if(minimum!==null)w.localStorage.setItem('cheersboat-welcome-minimum-v1',String(minimum));
 let seq=0,now=0;Object.defineProperty(w.performance,'now',{value:()=>now});
 const timers=new Map();w.requestAnimationFrame=()=>assert.fail('no welcome animation loop');
 w.setTimeout=(fn,ms)=>{const id=++seq;timers.set(id,{fn,ms,at:now+ms});return id};w.clearTimeout=id=>timers.delete(id);const fire=id=>{const task=timers.get(id);if(task){timers.delete(id);task.fn();}};
 w.nauticPrepareStartupMap=()=>calls.push('map');w.nauticDashboardResume=()=>calls.push('cameras');
 w.addEventListener('nauticstartupmap',()=>calls.push('visible'));
 w.eval(code);
 return {dom,w,calls,advance:ms=>{const target=now+ms;while(true){const next=[...timers].filter(([,t])=>t.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;fire(next[0]);}now=target;},runDelay:ms=>{for(const [id,t] of [...timers])if(t.ms===ms)fire(id);},preload:()=>w.document.dispatchEvent(new w.Event('DOMContentLoaded')),cls:()=>w.document.documentElement.classList};
}
let f=fixture();assert.equal(f.w.nauticStartupPending,true);assert.equal(f.w.nauticStartupCameraPending,true);
assert.match(f.w.document.querySelector('.nautic-welcome-brand').textContent,/⚓ CheersBoat/);assert.ok(f.w.document.querySelector('#nauticWelcomeMap .nautic-welcome-race-mark'));assert.equal(f.w.document.querySelector('#nauticWelcomeMap .nautic-welcome-race-label').textContent,'Carte');
assert.ok(f.w.document.getElementById('nauticWelcomeRaces'));assert.equal(f.w.document.getElementById('nauticRaceOpen'),null);
assert.ok(f.cls().contains('nautic-resume-attention'));
f.preload();assert.equal(f.w.nauticStartupPending,false);assert.deepEqual(f.calls,['map']);assert.ok(f.cls().contains('nautic-startup'));
assert.equal(f.w.document.getElementById('nauticWelcomeProgress'),null,'no progress bar during diagnostic test');
let invites=0;f.w.NauticAndroid={inviteFriend:()=>invites++};f.w.document.getElementById('nauticWelcomeShare').click();assert.equal(invites,1);const share=f.w.document.getElementById('nauticWelcomeShare');assert.equal(share.parentElement.className,'nautic-welcome-brand');assert.equal(share.querySelector('img').getAttribute('src'),'models/voilier_welcome.webp');assert.equal(share.parentElement.firstElementChild,share);assert.equal(share.querySelector('source').getAttribute('srcset'),'models/voilier_profile.png');assert.ok(fs.statSync('app/src/main/assets/models/voilier_welcome.webp').size<200000);assert.match(share.textContent,/Partager l’application/);f.runDelay(15000);assert.ok(f.cls().contains('nautic-startup'),'incomplete map cannot be revealed by the former timer');
f.w.nauticStartupChartState('ready');assert.equal(f.w.document.getElementById('nauticStartupIntro'),null,'ready map opens immediately, without a timer or tap');
assert.equal(f.w.nauticStartupCameraPending,true);assert.deepEqual(f.calls,['map','visible']);f.runDelay(1200);assert.equal(f.w.nauticStartupCameraPending,false);f.runDelay(1200);f.runDelay(0);assert.deepEqual(f.calls,['map','visible','cameras']);
assert.ok(f.cls().contains('nautic-resume-attention'),'loading completion never acknowledges 1045');f.w.nauticAcknowledgeResume();assert.ok(f.cls().contains('nautic-resume-acknowledged'));
f.w.nauticOpenWelcome();assert.ok(f.w.document.getElementById('nauticStartupIntro'));assert.equal(f.w.nauticStartupChartHidden,true);f.runDelay(15000);assert.ok(f.w.document.getElementById('nauticStartupIntro'),'explicit welcome stays open');f.w.nauticReleaseStartup();assert.equal(f.w.document.getElementById('nauticStartupIntro'),null);assert.deepEqual(f.calls,['map','visible','cameras','visible']);f.dom.window.close();
f=fixture();f.preload();f.runDelay(15000);assert.ok(f.w.document.getElementById('nauticStartupIntro'),'stay on the loading cover until actual readiness');
assert.equal(f.w.document.getElementById('nauticStartupLoading').textContent,'Chargement de la carte…');
f.w.nauticStartupChartState('failed');assert.equal(f.w.nauticStartupCameraPending,false,'cameras are independent of chart failure');assert.equal(f.w.document.getElementById('nauticStartupLoading').textContent,'Carte indisponible');
f.w.nauticStartupChartState('loading');f.w.nauticStartupChartState('ready');assert.ok(!f.cls().contains('nautic-startup'));assert.deepEqual(f.calls,['map','visible']);f.runDelay(1200);f.runDelay(0);assert.deepEqual(f.calls,['map','visible','cameras']);f.dom.window.close();
f=fixture();f.w.nauticReleaseStartup();assert.deepEqual(f.calls,['map']);assert.ok(f.cls().contains('nautic-startup'));assert.ok(f.w.document.getElementById('nauticStartupIntro'),'click cannot reveal incomplete map');f.w.nauticStartupChartState('ready');assert.deepEqual(f.calls,['map','visible']);f.runDelay(1200);f.runDelay(0);assert.deepEqual(f.calls,['map','visible','cameras']);f.dom.window.close();
f=fixture();f.preload();f.w.nauticStartupChartState('none');assert.ok(f.cls().contains('nautic-welcome-only'));assert.ok(!f.cls().contains('nautic-startup'));assert.ok(f.w.document.getElementById('nauticStartupIntro'));let returned=0;f.w.nauticWelcomeReturnMap=()=>{returned++;f.w.nauticStartupChartState('loading');};f.runDelay(15000);assert.equal(returned,0,'explicit no-chart preference remains in force');f.w.nauticReleaseStartup();assert.equal(returned,1);
f.w.nauticStartupChartState('ready');assert.equal(f.w.document.getElementById('nauticStartupIntro'),null);
f.w.nauticOpenWelcome();f.w.nauticWelcomeRaceChosen();assert.equal(f.w.document.getElementById('nauticStartupIntro'),null);
f.w.nauticStartupChartState('none');assert.ok(f.w.document.getElementById('nauticStartupIntro'),'no chart restores the welcome');f.w.nauticStartupChartState('loading');f.w.nauticWelcomeRaceChosen();f.w.nauticStartupChartState('ready');assert.equal(f.w.document.getElementById('nauticStartupIntro'),null);f.dom.window.close();
// A missing map readiness event is bounded; a failed retry offers an explicit action.
f=fixture();f.preload();let attempts=0;f.w.nauticRetryStartupMap=()=>{attempts++;};f.runDelay(15000);assert.equal(f.w.document.getElementById('nauticStartupLoading').textContent,'Chargement de la carte…');f.runDelay(35000);
assert.equal(f.w.document.getElementById('nauticStartupLoading').textContent,'Carte indisponible');
assert.equal(f.w.document.getElementById('nauticWelcomeRetry').hidden,false);f.w.nauticStartupChartState('failed');f.runDelay(1000);assert.equal(attempts,0);
f.runDelay(35000);f.runDelay(1000);assert.equal(attempts,0,'no automatic retry');assert.equal(f.w.nauticStartupChartHidden,true);
f.w.document.getElementById('nauticWelcomeRetry').click();assert.equal(attempts,1);f.w.nauticStartupChartState('ready');assert.equal(f.w.document.getElementById('nauticStartupIntro'),null);f.dom.window.close();
f=fixture();f.preload();f.w.console.warn=()=>{};f.w.nauticDashboardResume=()=>{throw new Error('test camera startup failure');};f.w.nauticStartupChartState('ready');f.runDelay(1200);f.runDelay(0);assert.equal(f.w.document.getElementById('nauticStartupIntro'),null,'camera failure cannot strand a ready chart');f.dom.window.close();
// A single rotating status reflects pending operations, never accumulated.
f=fixture();const stage=id=>f.w.document.getElementById('nauticStartup'+id).textContent;
const row=()=>f.w.document.getElementById('nauticWelcomeLoadingRow');
assert.equal(stage('Loading'),'Chargement de la carte…');
assert.equal(f.w.document.getElementById('nauticStartupStages'),null);
f.advance(1250);assert.match(stage('Loading'),/GPS : recherche/);
f.advance(1250);assert.match(stage('Loading'),/AIS : initialisation/);
f.advance(1250);assert.match(stage('Loading'),/Météo : attente GPS/);
f.w.nauticStartupStage('gps','ready');f.w.nauticStartupStage('ais','active');f.w.nauticStartupStage('weather','ready');
assert.equal(stage('Loading'),'Chargement de la carte…');
f.advance(2500);assert.equal(stage('Loading'),'Chargement de la carte…');
f.w.nauticStartupChartState('ready');assert.equal(f.w.document.getElementById('nauticStartupIntro'),null);
f.runDelay(1200);f.runDelay(0);f.w.nauticOpenWelcome();assert.equal(stage('Loading'),'');assert.equal(row().hidden,true);assert.equal(f.w.document.getElementById('nauticWelcomeMap').closest('.nautic-welcome-gallery').hidden,false);f.dom.window.close();
console.log('PASS single alternating real pending status, hidden once loaded');
// Default 10 seconds is measured from the displayed cover, not added to loading.
f=fixture(undefined,null);f.preload();
assert.equal(f.w.document.getElementById('nauticWelcomeMinimum'),null);
f.advance(4000);f.w.nauticStartupChartState('ready');
assert.equal(stage('Loading'),'');assert.equal(row().hidden,true);assert.equal(f.w.nauticStartupChartHidden,true);
f.advance(5999);assert.equal(f.w.nauticStartupChartHidden,true);
f.advance(1);assert.equal(f.w.nauticStartupChartHidden,false);
f.advance(1200);assert.deepEqual(f.calls,['map','visible','cameras']);
f.dom.window.close();
// Slower initialization does not receive another ten seconds.
f=fixture(undefined,null);f.preload();f.advance(12000);
assert.equal(f.w.nauticStartupChartHidden,true);f.w.nauticStartupChartState('ready');
assert.equal(f.w.nauticStartupChartHidden,false);f.dom.window.close();
// A manual choice immediately reveals a ready chart and cancels the reading timer.
f=fixture(undefined,null);f.preload();f.advance(3000);f.w.nauticStartupChartState('ready');
f.w.document.getElementById('nauticWelcomeMap').click();
assert.equal(f.w.nauticStartupChartHidden,false);f.advance(10000);assert.deepEqual(f.calls,['map','visible','cameras']);f.dom.window.close();
f=fixture(undefined,null);f.preload();f.advance(1000);f.w.nauticStartupChartState('ready');f.w.nauticWelcomeRaceChosen();
assert.equal(f.w.nauticStartupChartHidden,false);f.dom.window.close();
// The previous saved duration is preserved with no selector on the cover.
f=fixture(undefined,5);f.preload();f.advance(3000);f.w.nauticStartupChartState('ready');
assert.equal(f.w.document.getElementById('nauticWelcomeMinimum'),null);
assert.equal(f.w.localStorage.getItem('cheersboat-welcome-minimum-v1'),'5');
f.advance(1999);assert.equal(f.w.nauticStartupChartHidden,true);
f.advance(1);assert.equal(f.w.nauticStartupChartHidden,false);
f.w.nauticOpenWelcome();f.advance(30000);assert.equal(f.w.nauticStartupChartHidden,true);f.dom.window.close();
// Errors reveal immediately despite an existing minimum duration.
f=fixture(undefined,30);f.preload();f.advance(1000);f.w.nauticStartupChartState('failed');
assert.equal(f.w.document.getElementById('nauticWelcomeRetry').hidden,false);assert.equal(f.w.nauticStartupCameraPending,false);f.dom.window.close();
console.log('PASS optional welcome minimum, loading overlaps the pause, manual choices and errors bypass it, local preference saved');
// No resource panel or asynchronous resource report is requested on opening,
 // including on explicitly reopening the welcome.
let requested=[],shown=0;
f=fixture({requestResourceReport:id=>requested.push(id),resourceReportShown:()=>shown++});
assert.equal(f.w.document.getElementById('nauticWelcomeResources'),null);
assert.deepEqual(requested,[]);
f.preload();f.w.nauticStartupChartState('ready');f.w.nauticOpenWelcome();
assert.equal(f.w.document.getElementById('nauticWelcomeResources'),null);
f.w.dispatchEvent(new f.w.Event('nautic-language-change'));
assert.deepEqual(requested,[]);assert.equal(shown,0);
f.dom.window.close();
console.log('PASS no resource panel or resource query on welcome and manual reopening');
(async()=>{const sav=fixture();const app=sav.w.document.createElement('div');app.id='app';app.className='nautic-sav-reveal';sav.w.document.body.append(app);sav.preload();sav.w.nauticStartupChartState('ready');assert.ok(sav.w.document.getElementById('nauticStartupIntro'),'do not interrupt a SAV capture');app.classList.remove('nautic-sav-reveal');await Promise.resolve();assert.equal(sav.w.document.getElementById('nauticStartupIntro'),null);sav.dom.window.close();console.log('PASS automatic readiness waits only for an active SAV capture and resumes when it ends');})().catch(error=>{console.error(error);process.exitCode=1;});
const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');
assert.match(css,/nautic-welcome-brand\{position:relative;flex:1 1 auto/);assert.match(css,/nautic-welcome-race\{[^}]*background:transparent/);
assert.match(css,/html\.nautic-resume-attention #nauticNavigationResume\{animation:/);
assert.match(css,/html\.nautic-resume-acknowledged/);
const vector=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
assert.match(vector,/engine\.isStyleLoaded\?\.\(\)!==true\|\|engine\.areTilesLoaded\?\.\(\)!==true/);
console.log('PASS immediate ready chart, explicit race choice, manual reopening, loading status, 1045 until click');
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
B.wrap.getBoundingClientRect=()=>({left:0,top:0});B.host=B.wrap;B.ownMooring=null;B.ownMooringVisual=null;
vm.createContext(B);vm.runInContext(vector.slice(vector.indexOf(' function own3DProfile()'),vector.indexOf(' function syncOwn3D('))+vector.slice(vector.indexOf(' function refreshOwnMooring(){'),vector.indexOf('\n window.nauticPositionBoat=')),B);
B.positionBoat();assert.equal(boat.hidden,true);B.window.nauticStartupChartHidden=false;B.latest=null;B.positionBoat();assert.equal(boat.hidden,true);B.latest=pos;B.positionBoat();assert.equal(boat.hidden,false);assert.equal(boat.style.left,'150px');assert.equal(boat.style.top,'300px');
B.window.nauticMapFreePan=true;B.vector.project=()=>({x:-10,y:100});B.positionBoat();assert.equal(boat.hidden,true);B.vector.project=()=>({x:90,y:100});B.positionBoat();assert.equal(boat.hidden,false);assert.equal(boat.style.left,'90px');B.vector.getCenter=()=>({lat:-34,lng:151});B.positionBoat();assert.equal(boat.hidden,true,'distant GPS marker must not be projected onto race');B.vector.getCenter=()=>({lat:47,lng:-1});B.latest={...pos,t:Date.now()-31000};B.positionBoat();assert.equal(boat.hidden,true);
B.latest={...pos,t:Date.now(),acc:700};B.stableFix=null;B.positionBoat();assert.equal(boat.hidden,false);assert.equal(boat.dataset.uncertain,'true');assert.equal(boat.style.left,'90px');
B.latest=pos;B.stableFix=pos;B.positionBoat();assert.equal(boat.dataset.uncertain,undefined);assert.equal(boat.hidden,false);

const app=fs.readFileSync('app/src/main/assets/app.js','utf8'),wind={hidden:true},arrow={style:{}},C={window:{nauticStartupChartHidden:true},$:id=>({windWidget:wind,windArrow:arrow,mapBoat:boat}[id]),weather:null,weatherAt:Date.now(),WIND_PERIOD:300000,lastCompassBearing:20,weatherLocation:pos,latest:pos,navigationFixValid:B.validPoint,distanceM:()=>0};
vm.createContext(C);vm.runInContext(app.slice(app.indexOf('function updateWindOverlay(){'),app.indexOf("window.addEventListener('nauticstartupmap',updateWindOverlay)")),C);
boat.hidden=false;C.updateWindOverlay();assert.equal(wind.hidden,true);C.weather={wind_speed_10m:5,wind_direction_10m:90};C.updateWindOverlay();assert.equal(wind.hidden,true);C.window.nauticStartupChartHidden=false;C.updateWindOverlay();assert.equal(wind.hidden,false);assert.equal(arrow.style.transform,'rotate(250deg)');C.weather.wind_direction_10m=null;C.updateWindOverlay();assert.equal(wind.hidden,true);C.weather.wind_direction_10m=90;C.weatherAt-=600001;C.updateWindOverlay();assert.equal(wind.hidden,true);C.weatherAt=Date.now();boat.hidden=true;C.updateWindOverlay();assert.equal(wind.hidden,true);
console.log('PASS boat and wind remain hidden until chart, fix, position and weather are valid, and hide when invalid');

// The cached chart centre is separate from GPS and races. Invalid entries are ignored.
const readCameraContext={localStorage:{getItem:k=>readCameraContext.saved,setItem:(k,v)=>{readCameraContext.saved=v;}},mapPitch:65,heading:20,active:true,vector:{getCenter:()=>({lat:47.59,lng:2.75}),getZoom:()=>16},stableFix:{lat:47.59,lon:2.75},latest:null,window:{nauticStartupChartHidden:false},chartFlightActive:false,mainPostcardSession:null,validPoint:p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon),Date:{now:()=>10000}};
vm.createContext(readCameraContext);vm.runInContext(vector.slice(vector.indexOf(" const startupViewKey="),vector.indexOf(" async function start(view=null,forceLocal=false,forceOnline=false)")),readCameraContext);
assert.equal(readCameraContext.rememberedChartView(),null);readCameraContext.rememberChartView();assert.equal(readCameraContext.rememberedChartView().center.lat,47.59);assert.equal(readCameraContext.rememberedChartView().zoom,16);
readCameraContext.saved='{"lat":999,"lon":2,"zoom":16}';assert.equal(readCameraContext.rememberedChartView(),null);
console.log('PASS remembered chart view is bounded and separate from live GPS');

// Clicking Map after coming home from a race must exit its context.
f=fixture();f.preload();f.w.nauticStartupChartState('ready');f.w.nauticOpenWelcome();let raceReturns=0;
f.w.nauticReturnFromRace=()=>{raceReturns++;return true;};
f.w.document.getElementById('nauticWelcomeMap').click();assert.equal(raceReturns,1);
f.dom.window.close();console.log('PASS welcome Map exits race context');
