const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{JSDOM}=require('jsdom');
const path='app/src/main/assets/nautic-race.js',R=require('../../'+path),now=Date.parse('2026-12-26T08:00:00Z');
const candidate={id:'test-race',title:'Test Race',source:'https://example.org/race',start:'2026-12-26',end:'2027-01-10',score:92};
assert.ok(R.catalogue({version:1,races:[candidate]},now).some(r=>r.id==='test-race'&&!r.fleet));
assert.equal(R.validateRace({...candidate,source:'javascript:alert(1)'}),null);
assert.equal(R.validateRace({...candidate,fleet:[{name:'A'},{name:'B'}],areas:[[0,0,45,45]],course:[[0,0],[1,1]]}).fleet,undefined);
assert.equal(R.validateRace({...candidate,fleet:[{name:'A'},{name:'B'}],areas:[[0,0,2,2]],course:[[0,0],[1,1]]}).fleet.length,2);
const official={version:1,race:'sydney-hobart-2026',source:'https://www.rolexsydneyhobart.com/race/2026/results/',asOf:new Date(now-60000).toISOString(),id:'0123456789abcdef0123456789abcdef',leaders:['A','B','C'],retired:['D']};
assert.match(R.newsBulletin(official,official.race,'fr',now).message,/A mène devant B et C.*D/);
assert.equal(R.newsBulletin(official,'other-race','fr',now),null);
assert.equal(R.newsBulletin(official,official.race,'fr',now+7*3600000),null);
assert.equal(R.newsBulletin({...official,leaders:['A','B','B']},official.race,'fr',now),null);
assert.equal(R.newsBulletin({...official,source:'https://example.org/'},official.race,'fr',now),null);
assert.ok(!R.newsBulletin({...official,retired:[]},official.race,'fr',now).message.includes('Abandons'));
const tracker={...official,boats:[{name:'First Light',rank:1,lat:-40,lon:149,speed:10,course:180},{name:'Wild Thing 100',rank:2,lat:-39.99,lon:149.01},{name:'Alive',rank:3,lat:-37,lon:151},{name:'Mako',retired:true}],retired:['Mako']};
const officialRows=R.officialFleet(tracker,tracker.race,now);
assert.equal(officialRows.size,4);assert.equal(officialRows.get('FIRSTLIGHT').speed,18.52);assert.equal(officialRows.get('MAKO').position,false);assert.equal(R.officialFleet({...tracker,asOf:'2025-01-01'},tracker.race,now),null);
const head=R.headOfRace([...officialRows.values()].map(b=>({...b,raceVisible:b.position,estimatedRank:b.rank})));
assert.deepEqual(head.map(b=>b.name),['First Light','Wild Thing 100']);
const outlier={raceVisible:true,estimatedRank:1,lat:48.2,lon:-1.6};
assert.equal(R.headOfRace([outlier,...head.map(b=>({...b,raceVisible:true,estimatedRank:b.rank}))])[0].name,'First Light');
assert.deepEqual(R.headOfRace([outlier]),[]);
const finalRows=R.officialFleet({...tracker,boats:tracker.boats.map((b,i)=>i===0?{...b,finished:true,finishRank:1}:b)},tracker.race,now);
const oldResults=R.officialFleet({...tracker,boats:tracker.boats.map((b,i)=>i===0?{...b,finished:true,finishRank:1}:b)},tracker.race,now+30*86400000);
assert.ok(oldResults.get('FIRSTLIGHT').finished);assert.equal(oldResults.get('FIRSTLIGHT').position,false);assert.equal(oldResults.has('WILDTHING100'),false);
assert.equal(finalRows.get('FIRSTLIGHT').finished,true);assert.equal(finalRows.get('FIRSTLIGHT').finishRank,1);assert.equal(finalRows.get('FIRSTLIGHT').position,false);
assert.equal(finalRows.get('FIRSTLIGHT').lastPosition,null,'undated standings do not supply boat coordinates');
const datedFinal=R.officialFleet({...tracker,boats:[{...tracker.boats[0],finished:true,finishRank:1,positionAsOf:new Date(now-120000).toISOString()}]},tracker.race,now);
assert.deepEqual(datedFinal.get('FIRSTLIGHT').lastPosition,{lat:-40,lon:149,time:now-120000});
assert.equal(datedFinal.get('FIRSTLIGHT').position,false);
const archived={...head[0],raceVisible:true,raceDated:true,raceArchived:true,estimatedRank:1};
assert.deepEqual(R.headOfRace([archived]),[]);
assert.equal(R.estimatedRanks([archived],now).size,0);

const retained=R.officialFleet({...tracker,asOf:new Date(now+7*3600000).toISOString(),boats:[{...tracker.boats[0],positionAsOf:new Date(now).toISOString()}]},tracker.race,now+7*3600000);
assert.equal(retained.get('FIRSTLIGHT').time,now);
assert.equal(R.officialFleet(tracker,tracker.race,now+7*3600000).get('FIRSTLIGHT').time,officialRows.get('FIRSTLIGHT').time);
// A zero-position feed must not be interpreted as a finished race.
{
 const src=fs.readFileSync(path,'utf8'),official=new Map(),entrants=[{name:'A'},{name:'B'}];
 const ctx={roster:()=>entrants,official,normalize:s=>s,phase:'Aucune position reçue',Date:{now:()=>now}};
 vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf(' function racePhase()'),src.indexOf(' function notify(force=false)')),ctx);
 assert.equal(ctx.racePhase(),'Aucune position reçue');
 official.set('A',{finished:true});assert.equal(ctx.racePhase(),'Aucune position reçue');
 official.set('B',{position:true,time:now});assert.equal(ctx.racePhase(),'Positions officielles et AIS');
 official.set('B',{retired:true});assert.equal(ctx.racePhase(),'Course terminée');
}
const feature=(id,seen,msg_type='StandardClassBPositionReport',xy=[151.5,-34])=>({id,geometry:{type:'Point',coordinates:xy},properties:{mmsi:id,seen,msg_type,sog:4.5,cog:120}});
const response={type:'FeatureCollection',features:[
 feature(503180620,'2026-12-26T07:59:00Z'),feature(503204210,'2026-12-26T06:00:00Z','StaticDataReport'),
 feature(503075540,'2026-12-10T00:00:00Z'),feature(503097760,'2026-12-26T08:10:00Z'),
 feature(503118290,'2026-12-26T07:00:00Z','PositionReport',[190,5]),feature(999999999,'2026-12-26T07:00:00Z')
]};
assert.equal(R.fleet.length,91);assert.match(R.directBatch(['503999111'],5).url,/mmsi=503999111,/);assert.match(R.url,/mmsi=503180620,503204210,503097760,503118290,503075540$/);
const named=feature(503999111,'2026-12-26T07:59:00Z');named.properties.name='ALIVE';const outsider=feature(503999112,'2026-12-26T07:59:00Z');outsider.properties.name='Not Racing';assert.equal(R.read({type:'FeatureCollection',features:[named,outsider]},now).size,1);const parsed=R.read(response,now);assert.equal(parsed.size,3);assert.equal(parsed.get('503180620').lat,-34);assert.equal(parsed.get('503180620').lon,151.5);assert.equal(parsed.get('503204210').dated,false);
assert.equal(R.appearance(parsed.get('503180620'),now).opacity,1);assert.equal(R.appearance(parsed.get('503204210'),now).opacity,.8);assert.equal(R.appearance(parsed.get('503075540'),now).visible,false);assert.throws(()=>R.read({}));
const order=R.estimatedRanks([{mmsi:'1',lat:-34,lon:151.5,time:now,raceDated:true},{mmsi:'2',lat:-40,lon:149,time:now,raceDated:true},{mmsi:'3',lat:-37,lon:150,time:now,raceDated:true},{mmsi:'4',lat:0,lon:0,time:now,raceDated:true},{mmsi:'5',lat:-42,lon:148,time:now-86400000,raceDated:true}],now);
assert.equal(order.get('2'),1);assert.equal(order.get('3'),2);assert.equal(order.get('1'),3);assert.ok(!order.has('4')&&!order.has('5'));assert.ok(R.raceProgress({lat:-43.08,lon:147.43}).remaining<R.raceProgress({lat:-34,lon:151.5}).remaining);
const samples=[{time:now-600000,lat:-34,lon:151.4},{time:now-300000,lat:-34,lon:151.42},{time:now,lat:-34,lon:151.44}];
assert.equal(R.reportCadence([...samples,samples[2]]),300);assert.equal(R.reportCadence([samples[0]]),null);
assert.equal(R.predictionLifetime(360),360);assert.equal(R.predictionLifetime(60),120);assert.equal(R.predictionLifetime(null),300);assert.equal(R.predictionLifetime(900,600),600);
assert.equal(R.trackSegments(samples,now)[0].length,3);assert.equal(R.trackSegments([...samples,{time:now+60000,lat:0,lon:0}],now+60000)[0].length,3);
assert.equal(R.retryDelay({headers:{get:()=>null}},now),600000);assert.equal(R.retryDelay({headers:{get:()=>1200}},now),1200000);
(async()=>{
const dom=new JSDOM('<div id="mapWrap"><div id="nauticWelcomeRaces"></div><button id="mapRaceRecenter">⌂</button></div><dialog id="dialog"><div class="dialogTop"><h2>AIS</h2><button id="dialogClose">×</button></div><div id="dialogContent"></div></dialog>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://test.local/'});const w=dom.window,d=w.document;
try{
w.Date.now=()=>now;
const dialog=d.getElementById('dialog');dialog.close=()=>dialog.removeAttribute('open');w.modal=(_,html)=>{d.querySelector('.dialogTop #aisLocalSettings')?.remove();d.getElementById('dialogContent').innerHTML=html;dialog.setAttribute('open','');};
let calls=0,catalogCalls=0,chosen=0,fits=[],land,prepared=0,restored=0,frame,overview,focused;
w.nauticWelcomeRaceChosen=()=>chosen++;w.nauticPrepareRaceChart=()=>prepared++;w.nauticRestoreRaceChart=()=>restored++;w.nauticFitRaceFleet=(points,centre,onLand)=>{fits.push(points);land=onLand;return true;};
w.nauticVectorAIS=(geo,points)=>{frame={geo,points};return true};w.nauticAISOverview=area=>overview=area;w.nauticFocusAISVessel=p=>{focused=p;return true};
response.features[0].properties.type=36;response.features[0].properties.length=12;response.features[0].properties.beam=4;
w.fetch=async (url)=>{if(url.includes("race-catalog/news.json"))return {ok:false,status:404};if(url.includes("race-catalog/catalog.json")){catalogCalls++;return {ok:true,json:async()=>({version:1,races:[candidate]})};}assert.ok([R.url,...R.areaUrls].includes(url));calls++;return {ok:true,status:200,json:async()=>url===R.url?response:{type:'FeatureCollection',features:url===R.areaUrls[0]?[named]:[]}};};
for(const n of ['nautic-ais-core','nautic-ais-motion','nautic-ais-journal','nautic-cargo-3d','nautic-ais','nautic-race'])w.eval(fs.readFileSync('app/src/main/assets/'+n+'.js','utf8'));
assert.ok(w.NauticRace.catalogue().some(r=>r.id==='rorc-caribbean-600-2027'),'calendar embedded before any network response');
assert.ok(w.NauticRace.catalogue().find(r=>r.id==='rorc-ima-transatlantic-race-2027').fleet.length===25);
const wait=()=>new Promise(r=>setTimeout(r,350));
await wait();assert.equal(catalogCalls,1);assert.equal(d.getElementById('nauticRaceDialog'),null);
const btn=d.querySelector('[data-race-id="sydney-hobart-2026"]'),img=btn.querySelector('img');assert.equal(img.src,R.logo);assert.equal(img.hidden,true);img.onload();assert.equal(img.hidden,false);img.onerror();assert.equal(img.hidden,true);assert.equal(d.querySelector('#mapRaceRecenter img'),null);assert.equal(d.querySelector('[data-race-id="test-race"]').disabled,true);
assert.equal(calls,0,'no AIS request at startup');btn.click();await wait();assert.equal(chosen,1);
assert.equal(calls,3);assert.equal(prepared,1);assert.equal(w.NauticRace.active(),true);assert.equal(d.getElementById('nauticRaceDialog'),null);
assert.equal(frame.points.filter(p=>!p.ghost).length,3,'stale coordinates do not appear');const sail=frame.points.find(p=>p.id==='503180620');assert.equal(sail.cargo3D.family,'voilier');assert.equal(frame.points.filter(p=>p.raceLeader).length,3);assert.ok(frame.points.filter(p=>p.raceLeader).every(p=>/^≈[123] /.test(p.raceLeader)&&!p.ghost));assert.equal(w.NauticRace.rows().filter(p=>p.estimatedRank!==null).length,3);assert.match(sail.label,/^[123]°\nFirst Light\n12 × 4 m$/);assert.equal(w.NauticRace.leaderCards(),false);land();assert.equal(w.NauticRace.leaderCards(),true);assert.ok(w.NauticCargo3D.eligible(frame.points.find(p=>p.id==='503204210')));assert.ok(w.NauticCargo3D.eligible(frame.points.find(p=>p.id==='503180620-ghost')));
assert.ok(frame.points.some(p=>p.id==='503180620-ghost'));assert.ok(!frame.points.some(p=>p.id==='503204210-ghost'));assert.ok(!frame.points.some(p=>p.id==='503075540'));assert.equal(overview,null);assert.equal(w.nauticAISWatchSeed().length,0);
assert.equal(fits.length,1);assert.equal(fits[0].length,3,'fleet heart chosen after actual received positions');assert.match(frame.points.find(p=>p.id==='503999111').html(0,null,16,true),/models\/voilier_profile.png/);
d.getElementById('aisTrafficStatus').click();assert.equal(d.getElementById('aisRaceLogo').src,R.logo);assert.equal(d.getElementById('nauticRaceFromAIS'),null);assert.doesNotMatch(d.getElementById('aisReceptionRows').textContent,/Dernière position connue|Position ancienne/);assert.match(d.getElementById('aisReceptionRows').textContent,/First Light · 12 × 4 m/);assert.match(d.getElementById('aisReceptionRows').textContent,/Wild Thing 100/);assert.equal(d.getElementById('aisReceptionRows').children.length,91);assert.match(d.getElementById('aisListScope').textContent,/3\/91/);
d.querySelector('[data-mmsi="503180620"]').click();assert.equal(focused.mmsi,'503180620');assert.equal(dialog.open,false);
w.nauticRaceForeground(false);w.nauticRaceForeground(true);assert.equal(calls,3,'no extra request before interval');
w.nauticAISResumeNavigation();await wait();assert.equal(w.NauticRace.active(),false);assert.equal(w.NauticRace.leaderCards(),false);assert.equal(restored,1);assert.equal(frame.points.length,0);assert.equal(w.NauticRace.tracking(),true,'return to navigation leaves the race collecting');
assert.equal(w.NauticRace.observations('503180620').length,1);
w.nauticOpenRace();assert.equal(calls,3,'close/reopen cannot bypass cadence');w.nauticCloseRace();
// The session remains active without its map. Re-entering the foreground
// refreshes the fleet without switching the main chart or focus.
w.Date.now=()=>now+R.poll+1;const refreshed=feature(503180620,'2026-12-26T08:01:00Z','StandardClassBPositionReport',[151.51,-34]);w.fetch=async(url)=>{if(url.includes("news.json"))return {ok:false,status:404};calls++;return {ok:true,status:200,json:async()=>({type:'FeatureCollection',features:[refreshed]})};};w.nauticRaceForeground(true);await wait();assert.equal(calls,6);assert.equal(w.NauticRace.active(),false);assert.equal(w.NauticRace.observations('503180620').length,2);assert.equal(frame.points.length,0);
w.nauticOpenRace();await wait();assert.ok(frame.geo.features.some(f=>f.properties.raceTrace==='measured'));assert.ok(frame.geo.features.some(f=>f.properties.raceTrace==='estimated'));const beforeTravel=restored;w.nauticLeaveRaceForTravel();assert.equal(restored,beforeTravel);assert.equal(w.NauticRace.active(),false);assert.equal(w.NauticRace.tracking(),true);assert.equal(frame.points.length,0);assert.ok(!frame.geo.features.some(f=>f.properties.raceTrace));
w.Date.now=()=>now+R.poll*2+2;w.fetch=async(url)=>{if(url.includes("news.json"))return {ok:false,status:404};calls++;return {ok:false,status:429,headers:{get:()=>1200}};};w.nauticOpenRace();await wait();assert.equal(calls,7);assert.match(w.NauticRace.phase(),/429/);w.nauticCloseRace();
w.Date.now=()=>now+R.poll*2+600002;w.nauticOpenRace();assert.equal(calls,7,'Retry-After is respected across reopen');w.nauticStopRace();assert.equal(w.NauticRace.tracking(),false);w.Date.now=()=>now+R.poll*2+1800002;w.nauticRaceForeground(true);assert.equal(calls,7,'no request after explicit stop');
// A second WebView restores actual cached observations, not guessed ones.
const cacheKey='cheersboat-race-fixes-v1:sydney-hobart-2026',cache=w.localStorage.getItem(cacheKey);assert.ok(cache);
const restarted=new JSDOM('',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://test.local/'});const v=restarted.window;
try{
 v.Date.now=()=>now+2*86400000;v.localStorage.setItem(cacheKey,cache);v.nauticFitRaceFleet=()=>true;
 v.fetch=async()=>({ok:false,status:503});
 for(const n of ['nautic-ais-core','nautic-race'])v.eval(fs.readFileSync('app/src/main/assets/'+n+'.js','utf8'));
 v.nauticOpenRace();const cached=v.NauticRace.rows().find(r=>r.mmsi==='503180620');
 assert.ok(cached&&cached.raceVisible&&cached.raceDated);assert.equal(cached.raceOpacity,.38);assert.equal(cached.estimatedRank,null);assert.equal(cached.lon,151.51);
 v.NauticRace.dismissLeader('503180620');assert.equal(v.NauticRace.leaderDismissed('503180620'),true);
 v.nauticCloseRace();v.nauticOpenRace();assert.equal(v.NauticRace.leaderDismissed('503180620'),false);
 v.nauticStopRace();
}finally{restarted.window.close();}
// A fresh official snapshot covers vessels beyond the AIS receiver.
const trackerDom=new JSDOM('',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://test.local/'});const tv=trackerDom.window;
try{
 tv.Date.now=()=>now;let headCentre,framed;tv.nauticFitRaceFleet=(points,centre)=>{headCentre=centre;framed=points;return true};
 tv.fetch=async url=>({ok:true,status:200,json:async()=>url.includes('news.json')?tracker:url.includes('catalog.json')?{version:1,races:[]}:response});
 for(const n of ['nautic-ais-core','nautic-race'])tv.eval(fs.readFileSync('app/src/main/assets/'+n+'.js','utf8'));
 tv.nauticOpenRace();await wait();const combined=tv.NauticRace.rows();
 assert.equal(combined.filter(b=>b.name==='First Light').length,1);assert.equal(combined.find(b=>b.name==='First Light').officialRank,1);
 assert.ok(combined.find(b=>b.name==='Wild Thing 100').raceVisible);assert.ok(!combined.some(b=>b.name==='Mako'));
 assert.ok(framed.some(p=>p.name==='Alive'),'wide fleet framing includes the distant third boat');assert.equal(headCentre.lat,-40);assert.equal(headCentre.lon,149);assert.equal(tv.NauticRace.retired('Mako'),true);
 tv.nauticStopRace();
}finally{trackerDom.window.close();}
// The dated embedded classification is available even offline, and redirection
// goes to the last waypoint rather than the departure (not fabricated AIS).
const finishDom=new JSDOM('',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://test.local/'});const fv=finishDom.window;
try{
 fv.Date.now=()=>Date.parse('2027-01-01T10:00:00Z');let centre,points;
 fv.nauticFitRaceFleet=(p,c)=>{points=p;centre=c;return true};
 fv.fetch=async()=>({ok:false,status:503});
 for(const n of ['nautic-ais-core','nautic-race'])fv.eval(fs.readFileSync('app/src/main/assets/'+n+'.js','utf8'));
 fv.nauticOpenRace();await wait();
 assert.equal(fv.NauticRace.finishers().length,81);assert.equal(fv.NauticRace.finishers()[0].name,'Tribeca LOYAL');
 assert.equal(centre.lat,-42.89);assert.equal(centre.lon,147.34);assert.equal(points.length,1);
 assert.equal(fv.NauticRace.rows().length,0,'official classification never creates imaginary AIS tracks');
 assert.notEqual(fv.NauticRace.phase(),'Course terminée','one competitor still lacks a final status');
 fv.nauticStopRace();
}finally{finishDom.window.close();}
console.log('PASS race integrated into AIS chart, card, sailboat 3D, ghost, journal, GPS isolation and backoff');
}finally{dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
