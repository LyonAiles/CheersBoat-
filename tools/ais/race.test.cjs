const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const path='app/src/main/assets/nautic-race.js',R=require('../../'+path),now=Date.parse('2026-12-26T08:00:00Z');
const feature=(id,seen,msg_type='StandardClassBPositionReport',xy=[151.5,-34])=>({id,geometry:{type:'Point',coordinates:xy},properties:{mmsi:id,seen,msg_type,sog:4.5,cog:120}});
const response={type:'FeatureCollection',features:[
 feature(503180620,'2026-12-26T07:59:00Z'),feature(503204210,'2026-12-26T06:00:00Z','StaticDataReport'),
 feature(503075540,'2026-12-10T00:00:00Z'),feature(503097760,'2026-12-26T08:10:00Z'),
 feature(503118290,'2026-12-26T07:00:00Z','PositionReport',[190,5]),feature(999999999,'2026-12-26T07:00:00Z')
]};
assert.equal(R.fleet.length,5);assert.match(R.url,/mmsi=503180620,503204210,503097760,503118290,503075540$/);
const parsed=R.read(response,now);assert.equal(parsed.size,3);assert.equal(parsed.get('503180620').lat,-34);assert.equal(parsed.get('503180620').lon,151.5);assert.equal(parsed.get('503204210').dated,false);
assert.equal(R.appearance(parsed.get('503180620'),now).opacity,1);assert.equal(R.appearance(parsed.get('503204210'),now).opacity,.45);assert.equal(R.appearance(parsed.get('503075540'),now).visible,false);assert.throws(()=>R.read({}));
assert.equal(R.retryDelay({headers:{get:()=>null}},now),600000);assert.equal(R.retryDelay({headers:{get:()=>1200}},now),1200000);
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://test.local/'});const w=dom.window,d=w.document;
w.Date.now=()=>now;
w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'));};
let calls=0,aborted=false,markers=[],fits=[],removed=0;
const map={setView(){return this;},fitBounds(points){fits.push(points);return this;},getZoom(){return 5;},invalidateSize(){},remove(){removed++;}};
const layer={addTo(){return this;},clearLayers(){markers=[];}};
w.L={map:()=>map,tileLayer:()=>({on(){return this;},addTo(){return this;}}),layerGroup:()=>layer,divIcon:x=>x,marker:(point,opts)=>({addTo(){markers.push({point,opts});return this;},bindPopup(){return this;},openPopup(){}}),polyline:()=>({addTo(){}})};

w.fetch=async (url,{signal})=>{assert.equal(url,R.url);calls++;signal.addEventListener('abort',()=>aborted=true);return {ok:true,status:200,json:async()=>response};};
w.eval(fs.readFileSync(path,'utf8'));assert.equal(calls,0,'no race request at startup');
w.nauticOpenRace();await new Promise(r=>setImmediate(r));assert.equal(calls,1);assert.ok(d.getElementById('nauticRaceDialog').open);assert.equal(d.querySelectorAll('.nautic-race-row').length,5);
assert.match(d.querySelector('.nautic-race-list').textContent,/Horodatage de position incertain/);assert.match(d.querySelector('.nautic-race-list').textContent,/Position ancienne/);assert.equal(markers.length,2,'stale coordinates do not appear on the race map');assert.equal(fits.length,1);assert.equal(fits[0].length,1,'uncertain timestamps cannot set the initial fleet bounds');
w.nauticRaceForeground(false);w.nauticRaceForeground(true);assert.equal(calls,1,'no extra request before interval');
d.querySelector('#nauticRaceDialog .dialogTop button').click();assert.equal(d.getElementById('nauticRaceDialog'),null);assert.equal(removed,1);
w.nauticOpenRace();assert.equal(calls,1,'close/reopen cannot bypass cadence');d.querySelector('#nauticRaceDialog .dialogTop button').click();
w.Date.now=()=>now+R.poll+1;w.fetch=async()=>{calls++;return {ok:false,status:429,headers:{get:()=>1200}};};w.nauticOpenRace();await new Promise(r=>setImmediate(r));assert.equal(calls,2);assert.match(d.querySelector('.nautic-race-status').textContent,/429/);d.querySelector('#nauticRaceDialog .dialogTop button').click();
w.Date.now=()=>now+R.poll+600001;w.nauticOpenRace();assert.equal(calls,2,'Retry-After is respected across reopen');d.querySelector('#nauticRaceDialog .dialogTop button').click();dom.window.close();
console.log('PASS five targeted MMSIs, honest timestamp handling, stale/malformed fixes, lazy fetch, foreground, close and backoff');
})().catch(e=>{console.error(e);process.exitCode=1;});
