const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const path='app/src/main/assets/nautic-race.js',R=require('../../'+path),now=Date.parse('2026-12-26T08:00:00Z');
const feature=(id,seen,msg_type='StandardClassBPositionReport',xy=[151.5,-34])=>({id,geometry:{type:'Point',coordinates:xy},properties:{mmsi:id,seen,msg_type,sog:4.5,cog:120}});
const response={type:'FeatureCollection',features:[
 feature(503180620,'2026-12-26T07:59:00Z'),feature(503204210,'2026-12-26T06:00:00Z','StaticDataReport'),
 feature(503075540,'2026-12-10T00:00:00Z'),feature(503097760,'2026-12-26T08:10:00Z'),
 feature(503118290,'2026-12-26T07:00:00Z','PositionReport',[190,5]),feature(999999999,'2026-12-26T07:00:00Z')
]};
assert.equal(R.fleet.length,91);assert.match(R.url,/mmsi=503180620,503204210,503097760,503118290,503075540$/);
const named=feature(503999111,'2026-12-26T07:59:00Z');named.properties.name='ALIVE';const outsider=feature(503999112,'2026-12-26T07:59:00Z');outsider.properties.name='Not Racing';assert.equal(R.read({type:'FeatureCollection',features:[named,outsider]},now).size,1);const parsed=R.read(response,now);assert.equal(parsed.size,3);assert.equal(parsed.get('503180620').lat,-34);assert.equal(parsed.get('503180620').lon,151.5);assert.equal(parsed.get('503204210').dated,false);
assert.equal(R.appearance(parsed.get('503180620'),now).opacity,1);assert.equal(R.appearance(parsed.get('503204210'),now).opacity,.45);assert.equal(R.appearance(parsed.get('503075540'),now).visible,false);assert.throws(()=>R.read({}));
assert.equal(R.retryDelay({headers:{get:()=>null}},now),600000);assert.equal(R.retryDelay({headers:{get:()=>1200}},now),1200000);
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><dialog id="dialog"><div class="dialogTop"><h2>AIS</h2><button id="dialogClose">×</button></div><div id="dialogContent"></div></dialog>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://test.local/'});const w=dom.window,d=w.document;
try{
w.Date.now=()=>now;
const dialog=d.getElementById('dialog');dialog.close=()=>dialog.removeAttribute('open');w.modal=(_,html)=>{d.querySelector('.dialogTop #aisLocalSettings')?.remove();d.getElementById('dialogContent').innerHTML=html;dialog.setAttribute('open','');};
let calls=0,fits=[],prepared=0,restored=0,frame,overview,focused;
w.nauticPrepareRaceChart=()=>prepared++;w.nauticRestoreRaceChart=()=>restored++;w.nauticFitRaceFleet=points=>{fits.push(points);return true;};
w.nauticVectorAIS=(geo,points)=>{frame={geo,points};return true};w.nauticAISOverview=area=>overview=area;w.nauticFocusAISVessel=p=>{focused=p;return true};
response.features[0].properties.type=36;response.features[0].properties.length=12;response.features[0].properties.beam=4;
w.fetch=async (url)=>{assert.ok([R.url,...R.areaUrls].includes(url));calls++;return {ok:true,status:200,json:async()=>url===R.url?response:{type:'FeatureCollection',features:url===R.areaUrls[0]?[named]:[]}};};
for(const n of ['nautic-ais-core','nautic-ais-motion','nautic-ais-journal','nautic-cargo-3d','nautic-ais','nautic-race'])w.eval(fs.readFileSync('app/src/main/assets/'+n+'.js','utf8'));
const wait=()=>new Promise(r=>setTimeout(r,350));
assert.equal(calls,0,'no race request at startup');w.nauticOpenRace();await wait();
assert.equal(calls,3);assert.equal(prepared,1);assert.equal(w.NauticRace.active(),true);assert.equal(d.getElementById('nauticRaceDialog'),null);
assert.equal(frame.points.filter(p=>!p.ghost).length,3,'stale coordinates do not appear');const sail=frame.points.find(p=>p.id==='503180620');assert.equal(sail.cargo3D.family,'voilier');assert.match(sail.label,/First Light/);
assert.ok(frame.points.some(p=>p.id==='503180620-ghost'));assert.ok(!frame.points.some(p=>p.id==='503204210-ghost'));assert.ok(!frame.points.some(p=>p.id==='503075540'));assert.equal(overview,null);assert.equal(w.nauticAISWatchSeed().length,0);
assert.equal(fits.length,1);assert.equal(fits[0].length,R.course.length,'whole course visible even without a received position');assert.match(frame.points.find(p=>p.id==='503999111').html(0,null,16,true),/models\/voilier_profile.png/);
d.getElementById('aisTrafficStatus').click();assert.match(d.getElementById('aisReceptionRows').textContent,/Horodatage de position incertain/);assert.match(d.getElementById('aisReceptionRows').textContent,/Position ancienne/);assert.match(d.getElementById('aisReceptionRows').textContent,/Wild Thing 100/);assert.equal(d.getElementById('aisReceptionRows').children.length,91);assert.match(d.getElementById('aisListScope').textContent,/4\/91/);
d.querySelector('[data-mmsi="503180620"]').click();assert.equal(focused.mmsi,'503180620');assert.equal(dialog.open,false);
w.nauticRaceForeground(false);w.nauticRaceForeground(true);assert.equal(calls,3,'no extra request before interval');
w.nauticAISResumeNavigation();await wait();assert.equal(w.NauticRace.active(),false);assert.equal(restored,1);assert.equal(frame.points.length,0);
w.nauticOpenRace();assert.equal(calls,3,'close/reopen cannot bypass cadence');w.nauticCloseRace();
w.Date.now=()=>now+R.poll+1;w.fetch=async()=>{calls++;return {ok:false,status:429,headers:{get:()=>1200}};};w.nauticOpenRace();await wait();assert.equal(calls,4);assert.match(w.NauticRace.phase(),/429/);w.nauticCloseRace();
w.Date.now=()=>now+R.poll+600001;w.nauticOpenRace();assert.equal(calls,4,'Retry-After is respected across reopen');w.nauticCloseRace();
console.log('PASS race integrated into AIS chart, card, sailboat 3D, ghost, journal, GPS isolation and backoff');
}finally{dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
