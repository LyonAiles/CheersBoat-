const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,clock=Date.parse('2026-12-13T10:00:00Z');w.Date.now=()=>clock;w.localStorage.setItem('nautic-ais-enabled','true');w.localStorage.setItem('nautic-ais-smooth','false');w.EventSource=class{constructor(){source=this}close(){}};let mapPoints=[];w.nauticVectorAIS=(geo,points)=>{mapPoints=points;return true};w.modal=(title,html)=>{w.document.getElementById('dialogContent').innerHTML=html};
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-trails.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.855,lon:2.33,t:clock,speed:0,acc:5}}));
 const send=(id,lon,type='PositionReport')=>source.onmessage({data:JSON.stringify({type:'event',mmsi:id,msg_type:type,lat:48.85,lon,time:new Date(clock-20000).toISOString(),message:{Valid:true,Sog:5,Cog:90,Name:'<img src=x onerror=alert(1)>'},source:'test'})});
 send(227123456,2.3);clock+=10000;send(227123456,2.301);await new Promise(r=>setTimeout(r,300));w.document.getElementById('aisTrafficStatus').click();
 const rows=()=>w.document.querySelectorAll('#aisReceptionRows tr');assert.equal(rows().length,1);assert.equal(rows()[0].children[1].textContent,'11:00:10');assert.equal(rows()[0].children[2].textContent,'73 m','no first-observation journal entry');
 rows()[0].querySelector('button').click();assert.ok(w.document.getElementById('aisReceptionDetail').textContent.includes('227123456'));assert.equal(w.document.querySelectorAll('img').length,0);
 clock+=10000;send(227123456,2.30105);send(227123456,2.30105,'ShipStaticData');await new Promise(r=>setTimeout(r,550));assert.equal(JSON.parse(w.localStorage.getItem('nautic-ais-journal')).entries.length,1,'small move, duplicate and metadata omitted');
 clock+=10000;send(227123455,2.3);clock+=10000;send(227123455,2.301);await new Promise(r=>setTimeout(r,550));assert.equal(rows().length,1,'boat below movement threshold leaves the list');assert.equal(rows()[0].children[1].textContent,'11:00:40','newest reception first');
 clock+=10000;send(227123456,2.30205);await new Promise(r=>setTimeout(r,550));assert.equal(rows().length,2);assert.equal(rows()[0].children[1].textContent,'11:00:50');assert.equal(rows()[1].children[1].textContent,'11:00:40','one latest entry per boat');let focused;w.nauticFocusMapPoint=p=>{focused=p;return true};rows()[0].click();assert.equal(focused.mmsi,'227123456');assert.equal(focused.lon,2.30205,'focus latest actual position');
 clock+=360000;w.dispatchEvent(new w.Event('nauticaisready'));await new Promise(r=>setTimeout(r,300));assert.ok(mapPoints.some(p=>p.id==='227123456'&&!p.ghost),'last received boat survives five minutes and stale phone GPS');assert.equal(w.document.getElementById('aisTrafficStatus').hidden,true,'945 stays hidden when only old positions remain');
 clock+=1800000;w.dispatchEvent(new w.Event('nauticaisready'));await new Promise(r=>setTimeout(r,300));assert.equal(w.document.querySelectorAll('#aisReceptionRows button').length,0,'expired vessels leave the open list too');assert.equal(w.document.getElementById('aisTrafficStatus').hidden,true,'945 hides when the last available position expires');
 w.document.getElementById('aisReceptionClear').click();await new Promise(r=>setTimeout(r,550));assert.equal(JSON.parse(w.localStorage.getItem('nautic-ais-journal')).entries.length,0);
 console.log('PASS latest-per-vessel journal, expiry synchronization, no first/small/static entries, measured metres and persistence');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
