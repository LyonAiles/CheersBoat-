require('./medallions.test.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="app"><button id="mapLayers">Carte</button><button id="sonarPhoneControls">Commandes</button><span id="nauticVersion">Version</span><div class="leaflet-marker-icon" role="button" id="temporaryMarker"></div><button data-work="work-1" id="temporaryWork">Ouvrage</button><div id="mapWrap"></div><div class="camCard" id="cam1Card"><div id="cam1Body"></div></div></div>',{url:'https://nautic.test/'});
try {
 const w=dom.window,$=id=>w.document.getElementById(id);
 const source=fs.readFileSync('app/src/main/assets/nautic-dashboard.js','utf8');
 const c={window:w,document:w.document,$,call:()=>'{"objectNumbers":true}',bridge:null,localStorage:w.localStorage,getComputedStyle:w.getComputedStyle.bind(w)};
 vm.createContext(c);vm.runInContext(fs.readFileSync('app/src/main/assets/nautic-object-numbers.js','utf8'),c);
 const registry=w.NauticObjectNumbers,values=Object.values(registry);assert.equal(new Set(values).size,values.length,'permanent numbers are unique');
 assert.equal(registry.sondeurToggle,297);assert.equal(registry.gpsMapRefresh,714);assert.equal(registry.sondeurDepth,942);
 vm.runInContext('const extraNumbers={};'+source.slice(source.indexOf(' const birthNumbers='),source.indexOf(' window.nauticNumberDashboard=')),c);
 c.numberButtons();const born=$('sonarPhoneControls').dataset.objectNumber;assert.equal(born,String(registry.sonarPhoneControls));assert.equal($('nauticVersion').dataset.objectNumber,String(registry.nauticVersion),'non-button permanent objects are numbered as well');
 assert(!$('temporaryMarker').dataset.objectNumber);assert(!$('temporaryWork').dataset.objectNumber);
 const anonymous=w.document.createElement('button');$('app').prepend(anonymous);c.numberButtons();assert.equal($('sonarPhoneControls').dataset.objectNumber,born);assert(!anonymous.dataset.objectNumber,'anonymous objects never get a birth number at runtime');
 vm.runInContext(source.slice(source.indexOf(' window.nauticCameraVideoState='),source.indexOf(' const birthNumbers=')),c);
 w.nauticCameraVideoState(JSON.stringify({id:'cam1Body',unavailable:true}));assert($('cam1Card').classList.contains('nautic-camera-unavailable'));
 w.nauticCameraVideoState(JSON.stringify({id:'cam1Body',unavailable:false}));assert(!$('cam1Card').classList.contains('nautic-camera-unavailable'));
 const extensions=fs.readFileSync('app/src/main/assets/nautic-extensions.js','utf8');c.mapWrap=$('mapWrap');c.navigationMapEngine=v=>v||'none';c.state={lastMapEngine:'legacy'};
 vm.runInContext(extensions.slice(extensions.indexOf('window.nauticChartSelection='),extensions.indexOf('window.nauticChartSelection(state.mapEngine);')),c);
 w.nauticChartSelection('none');assert($('mapWrap').classList.contains('nautic-no-chart'));assert.equal(c.state.lastMapEngine,'legacy','hiding the chart retains the last engine');
 const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');
 const noChart=css.match(/#mapWrap\.nautic-no-chart :is\(([^)]+)\)/)[1];
 assert(noChart.split(',').includes('#compass'),'52 hidden without a chart');
 assert(!noChart.split(',').includes('#mapLayers'),'53 remains accessible without a chart');
 assert(css.includes('#mapWrap.nautic-no-chart #compass {display:none!important}'),'compass remains hidden without a chart');
 assert(css.includes('#mapWrap.nautic-no-chart #mapLayers{display:grid!important'),'53 remains available to restore a chart');

 w.nauticChartSelection('vector');assert(!$('mapWrap').classList.contains('nautic-no-chart'));assert.equal(c.state.lastMapEngine,'vector','selecting a chart remembers the engine for navigation resume');
 // An old alert cannot bring back the closed camera; only preview resources are released.
 const events=[],view=$('cam1Body');
 view.innerHTML='<img src="https://nautic.test/live"><canvas class="camera-still"></canvas>';
 view.dataset.previewUrl='https://nautic.test/live';
 Object.assign(c,{lastPresentedAlert:0,alertTrace:{number:44,time:1},alertViewPending:true,alertWaitReason:'PANEL',cancelAxisHold:()=>{},drag:{},dragged:true,axisPressed:true,restoreMedallion:()=>{},mapCamera:{hidden:false},speedCard:{setAttribute:(...args)=>events.push(args)},navigationQuietViews:false,previewViews:['cam1Body'],mapViews:[],retryHttp:new Set(['cam1Body']),clearHttpStill:v=>v.querySelector('.camera-still')?.remove(),refreshMapViews:()=>{},previews:force=>events.push(force),alarmUntil:123,lastAlert42:12});
 vm.runInContext(source.slice(source.indexOf('window.nauticCloseNavigationCameras='),source.indexOf('function updateHttpPreview(')),c);
 w.nauticCloseNavigationCameras(true);
 assert.equal(c.mapCamera.hidden,true);assert.equal(c.alertViewPending,false);assert.equal(c.navigationQuietViews,true);
 assert.equal(c.alarmUntil,123);assert.equal(c.lastAlert42,12);assert.ok(c.lastPresentedAlert>1);
 assert.equal(view.querySelector('img'),null);assert.equal(view.querySelector('canvas'),null);assert.equal(view.dataset.previewUrl,undefined);
 assert.ok(events.includes(true));
 w.nauticCloseNavigationCameras(false);assert.equal(c.navigationQuietViews,false);
 console.log('PASS 1045 closes image previews without resetting alert state');
 console.log('PASS: permanent object numbers, unnumbered temporary works, camera failure/recovery and explicit chart visibility');
} finally {dom.window.close();}
