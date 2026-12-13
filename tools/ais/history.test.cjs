const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,frame,clock=Date.now();w.Date.now=()=>clock;w.localStorage.setItem('nautic-ais-enabled','true');w.EventSource=class{constructor(){source=this}close(){}};w.nauticVectorAIS=(geo,points)=>{frame={geo:{...geo,features:geo.features.filter(f=>!f.properties.rear)},points};return true};
 w.localStorage.setItem('nautic-ais-smooth','false');
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 const gps=()=>w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.855,lon:2.33,t:clock,speed:0,acc:5}}));gps();source.onmessage({data:JSON.stringify({type:'welcome'})});source.onmessage({data:JSON.stringify({type:'event',mmsi:226010040,msg_type:'PositionReport',lat:48.85,lon:2.299,time:new Date(clock-1230000).toISOString(),message:{Valid:true,Sog:5,Cog:90},source:'test'})});source.onmessage({data:JSON.stringify({type:'event',mmsi:226010040,msg_type:'PositionReport',lat:48.85,lon:2.30,time:new Date(clock-1200000).toISOString(),message:{Valid:true,Sog:5,Cog:90},source:'test'})});clock+=4000;
 await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.length,0,'historical points and ghosts hidden by default');
 w.document.getElementById('dialogContent').innerHTML='<div id="settingNetworkReport"></div>';await new Promise(r=>setTimeout(r,0));const toggle=w.document.getElementById('settingAisShowOld');assert.equal(toggle.checked,false);toggle.checked=true;toggle.dispatchEvent(new w.Event('change'));await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.length,2,'opt-in recovers retained original and ghost');
 const origin=frame.points.find(p=>!p.ghost),ghost=frame.points.find(p=>p.ghost);assert.ok(w.NauticAISCore.distance(origin,ghost)<=100.01,'old report cannot generate kilometres of straight projection');
 clock+=120000;gps();await new Promise(r=>setTimeout(r,300));const later=frame.points.find(p=>p.ghost);assert.equal(later.lon,ghost.lon);assert.equal(later.lat,ghost.lat,'capped ghost stays visible without advancing farther');
 toggle.checked=false;toggle.dispatchEvent(new w.Event('change'));await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.length,0);assert.equal(w.localStorage.getItem('nautic-ais-show-old'),'false');
 console.log('PASS historical opt-in, preserved records, bounded straight-line extension, frozen long-lived ghost and persistent display toggle');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
