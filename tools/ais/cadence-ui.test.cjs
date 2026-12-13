const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,clock=Date.now();w.Date.now=()=>clock;w.localStorage.setItem('nautic-ais-enabled','true');w.EventSource=class{constructor(){source=this}close(){}};
 w.localStorage.setItem('nautic-ais-smooth','false');
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.85,lon:2.3,t:clock}}));
 source.onmessage({data:JSON.stringify({type:'welcome'})});
 let lon=2.299;const send=()=>{lon+=.001;source.onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:48.85,lon,time:new Date(clock).toISOString(),message:{Valid:true,Sog:0}})});};
 send();await new Promise(r=>setTimeout(r,300));assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('en attente de déplacement'));
 clock+=10000;send();clock+=10000;send();await new Promise(r=>setTimeout(r,300));
 assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('Entre relevés ≈ 73 m'));
 console.log('PASS AIS banner shows measuring state then real mean reception interval');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
