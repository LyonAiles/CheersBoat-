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
const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');
assert.match(css,/html\.nautic-resume-attention #nauticNavigationResume\{animation:/);
assert.match(css,/html\.nautic-resume-acknowledged/);
const vector=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
assert.match(vector,/engine\.isStyleLoaded\?\.\(\)!==true\|\|engine\.areTilesLoaded\?\.\(\)!==true/);
console.log('PASS logo remains until readiness even after 15 seconds, hidden chart preload, loading failure, independent camera activation, 1045 until click');
const vm=require('node:vm');
const ext=fs.readFileSync('app/src/main/assets/nautic-extensions.js','utf8');
const layers=[],states=[];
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
