const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,frame,clock=Date.now();w.Date.now=()=>clock;w.localStorage.setItem('nautic-ais-enabled','true');w.EventSource=class{constructor(){source=this}close(){}};w.nauticVectorAIS=(geo,points)=>{frame={geo:{...geo,features:geo.features.filter(f=>!f.properties.rear)},points};return true};
 w.localStorage.setItem('nautic-ais-smooth','false');
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-trails.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.855,lon:2.33,t:clock,speed:0,acc:5}}));
 source.onmessage({data:JSON.stringify({type:'welcome'})});
 const send=(id,lon,time,type='PositionReport')=>source.onmessage({data:JSON.stringify({type:'event',mmsi:id,msg_type:type,lat:48.85,lon,time:new Date(time).toISOString(),message:{Valid:true,Sog:5,Cog:90},source:'test'})});
 send(227123456,2.299,clock-45000);send(227123457,2.301,clock-45000);send(227123456,2.30,clock-25000);send(227123457,2.302,clock-25000);clock+=4000;await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.length,4);assert.equal(frame.geo.features.length,2);
 const time=clock-10000;send(227123456,2.301,time);await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.find(p=>p.id==='227123456').lon,2.301,'received boat immediately takes its new location');assert.ok(!frame.points.find(p=>p.id==='227123456-ghost'));assert.equal(frame.geo.features.length,1);assert.equal(frame.geo.features[0].properties.mmsi,'227123457','other boats keep their projections');
 clock+=2000;w.nauticAISForeground(true);await new Promise(r=>setTimeout(r,300));assert.ok(!frame.points.find(p=>p.id==='227123456-ghost'),'delayed source timestamp cannot bypass the quiet period');
 clock+=2000;w.nauticAISForeground(true);await new Promise(r=>setTimeout(r,300));assert.ok(frame.points.find(p=>p.id==='227123456-ghost'));assert.equal(frame.geo.features.find(f=>f.properties.mmsi==='227123456').geometry.coordinates[0][0],2.301,'new trace starts at the updated origin');
 send(227123456,2.301,time);await new Promise(r=>setTimeout(r,300));assert.ok(frame.points.find(p=>p.id==='227123456-ghost'),'duplicate does not restart pause');send(227123456,2.301,clock,'ShipStaticData');await new Promise(r=>setTimeout(r,300));assert.ok(frame.points.find(p=>p.id==='227123456-ghost'),'static metadata does not restart pause');
 // Position reports every two seconds, each ~5 m, are a coherent movement
 // even though no individual report reaches the journal's 10 m threshold.
 const count=()=>w.document.getElementById('aisTrafficStatus').textContent.match(/(\d+) déplacement/)[1],counter=count();
 send(227123460,2.295,clock);clock+=2000;send(227123460,2.29507,clock);clock+=2000;send(227123460,2.29514,clock);clock+=1000;w.nauticAISForeground(true);await new Promise(r=>setTimeout(r,300));
 let fast=frame.points.find(p=>p.id==='227123460-ghost');assert.ok(fast,'rapid coherent sub-threshold reports restore the ghost before the next report');assert.equal(fast.color,frame.points.find(p=>p.id==='227123460').color);assert.equal(count(),counter,'visual continuity does not increment the journal counter');
 clock+=1000;send(227123460,2.29521,clock);clock+=1000;w.nauticAISForeground(true);await new Promise(r=>setTimeout(r,300));assert.ok(frame.points.find(p=>p.id==='227123460-ghost'),'another short interval does not suppress the ghost indefinitely');
 clock+=1000;send(227123460,2.29521,clock);await new Promise(r=>setTimeout(r,300));assert.ok(!frame.points.find(p=>p.id==='227123460-ghost'),'no movement in the latest report removes the projection');
 console.log('PASS real-position update, three-second origin-only interval, delayed timestamps, independent targets, new trace origin and duplicate/static handling');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
