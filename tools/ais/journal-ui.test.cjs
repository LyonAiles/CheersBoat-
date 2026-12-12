const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,frame,clock=Date.parse('2026-12-12T19:00:00Z');w.Date.now=()=>clock;w.localStorage.setItem('nautic-ais-enabled','true');w.EventSource=class{constructor(){source=this}close(){}};w.nauticVectorAIS=(geo,points)=>{frame={geo,points};return true};w.modal=(title,html)=>{w.document.getElementById('dialogContent').innerHTML=html};
 w.localStorage.setItem('nautic-ais-smooth','false');
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-trails.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.855,lon:2.33,t:clock,speed:0,acc:5}}));
 const send=(lon,type='PositionReport')=>source.onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:type,lat:48.85,lon,time:new Date(clock-20000).toISOString(),message:{Valid:true,Sog:5,Cog:90,Name:'<img src=x onerror=alert(1)>'},source:'test'})});
 send(2.3);clock+=10000;send(2.301);await new Promise(r=>setTimeout(r,300));
 w.document.getElementById('dialogContent').innerHTML='<div id="settingNetworkReport"></div>';await new Promise(r=>setTimeout(r,0));assert.ok(w.document.getElementById('settingAisReceptionLog'));w.document.getElementById('settingAisReceptionLog').click();
 const rows=()=>w.document.querySelectorAll('#aisReceptionRows tr');assert.equal(rows().length,1);assert.equal(rows()[0].children[1].textContent,'20:00:10');assert.equal(rows()[0].children[2].textContent,'73 m');
 const expected=w.document.createElement('span');expected.style.color=frame.points.find(p=>p.id==='227123456').color;assert.equal(rows()[0].querySelector('button').style.color,expected.style.color);rows()[0].querySelector('button').click();assert.ok(w.document.getElementById('aisReceptionDetail').textContent.includes('227123456'));assert.equal(w.document.querySelectorAll('img').length,0,'untrusted vessel names are text only');
 send(2.301);send(2.301,'ShipStaticData');await new Promise(r=>setTimeout(r,550));assert.equal(rows().length,1,'duplicates and metadata omitted');
 clock+=10000;send(2.301);await new Promise(r=>setTimeout(r,550));assert.equal(rows()[0].children[2].textContent,'0 m');assert.equal(JSON.parse(w.localStorage.getItem('nautic-ais-journal')).entries.length,3);
 const firstRow=rows()[0];clock+=10000;source.onmessage({data:JSON.stringify({type:'event',mmsi:227123455,msg_type:'PositionReport',lat:48.85,lon:2.302,time:new Date(clock-20000).toISOString(),message:{Valid:true,Sog:0,Cog:90},source:'test'})});await new Promise(r=>setTimeout(r,550));assert.equal(rows().length,2);assert.equal(rows()[0],firstRow);assert.equal(rows()[0].dataset.mmsi,'227123456');assert.equal(rows()[1].dataset.mmsi,'227123455','arrival order, not identity sort');clock+=10000;send(2.301);await new Promise(r=>setTimeout(r,550));assert.equal(rows()[0],firstRow,'same DOM row and colour position across refresh');assert.equal(rows()[0].children[1].textContent,'20:00:40');
 w.document.getElementById('aisReceptionClear').click();await new Promise(r=>setTimeout(r,550));assert.equal(JSON.parse(w.localStorage.getItem('nautic-ais-journal')).entries.length,0);assert.ok(JSON.parse(w.localStorage.getItem('nautic-ais-journal')).colors.length>0,'clearing log keeps identity colours');
 w.document.getElementById('aisTrafficStatus').click();assert.ok(w.document.getElementById('aisReceptionRows'),'status opens journal too');
 console.log('PASS compact journal access, exact reception clock, actual movement, map/log colour identity, metadata/ghost exclusion, persistence, safe names and clear');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
