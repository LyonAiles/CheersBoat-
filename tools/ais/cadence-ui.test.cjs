const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"><div id="mapGps">GPS ±5 m</div><button id="other">Destination</button></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,clock=Date.now();w.Date.now=()=>clock;w.localStorage.setItem('nautic-ais-enabled','true');w.EventSource=class{constructor(){source=this}close(){}};
 w.localStorage.setItem('nautic-ais-smooth','false');
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.85,lon:2.3,t:clock}}));
 source.onmessage({data:JSON.stringify({type:'welcome'})});
 let lon=2.299;const send=()=>{lon+=.001;source.onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:48.85,lon,time:new Date(clock).toISOString(),message:{Valid:true,Sog:0}})});};
 send();await new Promise(r=>setTimeout(r,300));assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('en mesure'));
 clock+=10000;send();clock+=10000;send();await new Promise(r=>setTimeout(r,300));
 const status=w.document.getElementById('aisTrafficStatus');assert.equal(status.textContent,'AIS · 15 km · 1 pos. · 1 mouv. · ≈ 10 s');
 const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
 w.document.getElementById('mapWrap').getBoundingClientRect=()=>rect(10,20,320,220);
 w.document.getElementById('mapGps').getBoundingClientRect=()=>rect(20,30,68,22);
 status.getBoundingClientRect=()=>rect(18,162,112,18);
 const other=w.document.getElementById('other');other.getBoundingClientRect=()=>rect(220,30,60,30);
 w.dispatchEvent(new w.Event('resize'));assert.equal(status.style.top,'36px');assert.equal(status.style.left,'10px');
 other.getBoundingClientRect=()=>rect(20,60,90,25);
 w.dispatchEvent(new w.Event('resize'));assert.equal(status.style.bottom,'62px');assert.equal(status.style.top,'auto','retain previous location when the preferred slot is occupied');
 other.hidden=true;w.dispatchEvent(new w.Event('resize'));assert.equal(status.style.top,'36px','return under GPS when space becomes free');
 assert.ok(status.getAttribute('style').includes('--nautic-map-control'),'follows the standard map transparency');
 console.log('PASS AIS banner shows measuring state then real mean reception interval');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
