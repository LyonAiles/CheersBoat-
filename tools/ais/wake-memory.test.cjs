const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,frame,clock=Date.now();w.Date.now=()=>clock;w.localStorage.setItem('nautic-ais-enabled','true');w.localStorage.setItem('nautic-ais-smooth','false');w.EventSource=class{constructor(){source=this}close(){}};w.nauticVectorAIS=(geo,points)=>{frame={geo,points};return true};
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-trails.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 const gps=()=>w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.855,lon:2.33,t:clock,speed:0,acc:5}}));gps();source.onmessage({data:JSON.stringify({type:'welcome'})});const send=(lon,speed=5)=>source.onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:48.85,lon,time:new Date(clock-10000).toISOString(),message:{Valid:true,Sog:speed,Cog:90},source:'test'})});
 send(2.3);clock+=10000;send(2.301);clock+=4000;gps();await new Promise(r=>setTimeout(r,300));const rear=frame.geo.features.filter(f=>f.properties.rear);assert.ok(rear.length);const fade=rear[0].properties.fade;
 clock+=10000;send(2.301,0);await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.find(p=>!p.ghost).color,'#768188');const stopped=frame.geo.features.filter(f=>f.properties.rear);assert.ok(stopped.length,'known wake temporarily survives a stationary update');assert.ok(stopped[0].properties.fade<fade,'surviving trace continues to fade, not restart');
 assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('Rafraîch. moy.'));assert.ok(!w.document.getElementById('aisTrafficStatus').textContent.includes('Entre relevés'));assert.ok(!frame.points.find(p=>!p.ghost).label.includes('Entre relevés'),'displacement commentary removed from compact card');
 clock+=61000;gps();await new Promise(r=>setTimeout(r,300));assert.equal(frame.geo.features.filter(f=>f.properties.rear).length,0,'trace expires on the original reception clock');
 console.log('PASS independent temporary wake, fading through stationary receptions, expiry, temporal status 945 and per-boat displacement');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
