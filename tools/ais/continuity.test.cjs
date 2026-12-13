const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,frame,clock=Date.now(),next=0,predictions=0,paints=0;const raf=new Map();w.Date.now=()=>clock;w.requestAnimationFrame=fn=>{raf.set(++next,fn);return next};w.cancelAnimationFrame=id=>raf.delete(id);w.localStorage.setItem('nautic-ais-enabled','true');w.EventSource=class{constructor(){source=this}close(){}};w.nauticVectorAIS=(geo,points)=>{frame={geo:{...geo,features:geo.features.filter(f=>!f.properties.rear)},points};paints++;return true};
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-trails.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 const predict=w.NauticAISMotion.predict;w.NauticAISMotion.predict=(...args)=>{predictions++;return predict(...args)};
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.855,lon:2.33,t:clock,speed:0,acc:5}}));
 const send=(lon,time)=>source.onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:48.85,lon,time:new Date(time).toISOString(),message:{Valid:true,Sog:5,Cog:90},source:'test'})});
 send(2.299,clock-40000);send(2.3,clock-20000);clock+=4000;await new Promise(r=>setTimeout(r,300));assert.equal(frame.geo.features.length,1);const before=clock;send(2.301,clock-10000);await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.find(p=>!p.ghost).lon,2.3,'visual catch-up starts at the last drawn origin');
 const count=predictions,startPaint=paints;
 for(let i=0;i<50;i++){clock+=10;const batch=[...raf.values()];raf.clear();batch.forEach(fn=>fn(clock));if(i===9){const lon=frame.points.find(p=>!p.ghost).lon;assert.ok(lon>2.3&&lon<2.301);}}
 assert.equal(frame.points.find(p=>!p.ghost).lon,2.301);assert.equal(frame.geo.features.length,0);assert.ok(!frame.points.find(p=>p.ghost));assert.equal(raf.size,0,'no permanent animation loop');assert.equal(predictions,count,'animation reuses route computations');assert.ok(paints-startPaint<=11,'bounded at twenty frames per second');
 w.nauticAISForeground(false);const stored=JSON.parse(w.localStorage.getItem('nautic-ais-journal'));assert.equal(stored.entries.at(-1).lon,2.301,'received/logged coordinates never interpolate');clock=before+4000;w.nauticAISForeground(true);await new Promise(r=>setTimeout(r,300));assert.ok(frame.points.find(p=>p.ghost),'normal forecast resumes after reset interval');
 console.log('PASS finite smooth catch-up, shrinking trail, exact final point, original data/journal integrity, cached routes and bounded idle CPU');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
