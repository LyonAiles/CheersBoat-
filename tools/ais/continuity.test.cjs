const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
for(const ownLon of [2.33,2.28]){
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,frame,clock=Date.now(),next=0,predictions=0,paints=0;const raf=new Map();w.Date.now=()=>clock;w.requestAnimationFrame=fn=>{raf.set(++next,fn);return next};w.cancelAnimationFrame=id=>raf.delete(id);w.localStorage.setItem('nautic-ais-enabled','true');w.EventSource=class{constructor(){source=this}close(){}};w.nauticVectorAIS=(geo,points)=>{frame={geo:{...geo,features:geo.features.filter(f=>!f.properties.rear)},points};paints++;return true};
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-trails.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 const predict=w.NauticAISMotion.predict;w.NauticAISMotion.predict=(...args)=>{predictions++;return predict(...args)};
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.855,lon:ownLon,t:clock,speed:0,acc:5}}));
 const send=(lon,time)=>source.onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:48.85,lon,time:new Date(time).toISOString(),message:{Valid:true,Sog:5,Cog:90},source:'test'})});
 send(2.299,clock-40000);send(2.3,clock-20000);clock+=4000;await new Promise(r=>setTimeout(r,300));assert.equal(frame.geo.features.length,1);const before=clock,oldGhost=frame.points.find(p=>p.ghost),oldLead=w.NauticAISCore.distance(frame.points.find(p=>!p.ghost),oldGhost);send(2.301,clock-10000);await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.find(p=>!p.ghost).lon,2.3,'visual catch-up starts at the last drawn origin');
 const count=predictions,startPaint=paints,C=w.NauticAISCore,M=w.NauticAISMotion;
 let prior=oldLead+.1;
 const check=()=>{const boat=frame.points.find(p=>!p.ghost),ghost=frame.points.find(p=>p.ghost),line=frame.geo.features[0];assert.ok(ghost,'ghost survives reception/catch-up');const gap=C.distance(boat,ghost);assert.ok(gap<=prior+.01,'ghost lead shrinks monotonically');assert.ok(M.angle(M.bearing(boat,ghost),90)<1,'ghost stays in front of moving hull');assert.deepEqual([...line.geometry.coordinates[0]],[boat.lon,boat.lat]);assert.deepEqual([...line.geometry.coordinates.at(-1)],[ghost.lon,ghost.lat]);prior=gap;return gap;};
 check();
 for(let i=0;i<50;i++){clock+=10;const batch=[...raf.values()];raf.clear();batch.forEach(fn=>fn(clock));check();if(i===9){const lon=frame.points.find(p=>!p.ghost).lon;assert.ok(lon>2.3&&lon<2.301);}}
 assert.equal(frame.points.find(p=>!p.ghost).lon,2.301);assert.ok(Math.abs(check()-5)<.01,'catch-up ends with the ghost immediately ahead of the actual boat');assert.ok(frame.points.find(p=>p.ghost).reset);assert.equal(raf.size,0,'no permanent animation loop');assert.equal(predictions,count,'animation reuses route computations');assert.ok(paints-startPaint<=11,'bounded at twenty frames per second');
 clock+=500;w.nauticAISForeground(true);await new Promise(r=>setTimeout(r,300));assert.ok(Math.abs(check()-5)<.01,'near ghost stays anchored for the remainder of the visual quiet interval');
 w.nauticAISForeground(false);const stored=JSON.parse(w.localStorage.getItem('nautic-ais-journal'));assert.equal(stored.entries.at(-1).lon,2.301,'received/logged coordinates never interpolate');clock=before+4000;w.nauticAISForeground(true);await new Promise(r=>setTimeout(r,300));assert.ok(frame.points.find(p=>p.ghost),'normal forecast resumes after reset interval');assert.ok(!frame.points.find(p=>p.ghost).reset);
 // Second catch-up: a short new step leaves the old ghost far ahead. It must still return.
 const first=frame.points.find(p=>!p.ghost),far=frame.points.find(p=>p.ghost);assert.ok(C.distance(first,far)>35);
 clock+=1000;send(2.3012,clock);await new Promise(r=>setTimeout(r,300));
 prior=C.distance(first,far)+.1;check();for(let i=0;i<50;i++){clock+=10;const batch=[...raf.values()];raf.clear();batch.forEach(fn=>fn(clock));check();}
 assert.equal(frame.points.find(p=>!p.ghost).lon,2.3012);assert.ok(Math.abs(check()-5)<.01,'old ghost returns even when formerly far in front of the new report');assert.equal(raf.size,0);
 clock+=1000;send(2.3012,clock);await new Promise(r=>setTimeout(r,300));assert.ok(!frame.points.find(p=>p.ghost),'a stopped boat has no reset ghost');
 console.log('PASS ghost lead contracts to 5m, linked trace, stop cleanup, finite smooth catch-up, exact final point, original data/journal integrity, cached routes and bounded idle CPU');
}finally{dom.window.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1});
