const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,frame,commands=0;let now=Date.now();w.Date.now=()=>now;w.localStorage.setItem('nautic-ais-enabled','true');w.localStorage.setItem('nautic-ais-show-old','true');w.localStorage.setItem('nautic-ais-trematage','true');w.EventSource=class{constructor(){source=this}close(){}};
 w.nauticAISTrematage=()=>{commands++;return true};w.nauticVectorAIS=(geo,points)=>{frame={geo:{...geo,features:geo.features.filter(f=>!f.properties.rear)},points};return true};
 w.localStorage.setItem('nautic-ais-smooth','false');
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.855,lon:2.33,t:now,speed:0,head:90,acc:5}}));source.onmessage({data:JSON.stringify({type:'welcome'})});
 source.onmessage({data:JSON.stringify({type:'event',mmsi:226010040,msg_type:'PositionReport',lat:48.85,lon:2.299,time:new Date(now-1230000).toISOString(),message:{Valid:true,Sog:5,Cog:90},source:'test'})});
 source.onmessage({data:JSON.stringify({type:'event',mmsi:226010040,msg_type:'PositionReport',lat:48.85,lon:2.30,time:new Date(now-1200000).toISOString(),message:{Valid:true,Sog:5,Cog:90},source:'test'})});now+=4000;
 await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.length,2,'twenty-minute position supports an explicitly estimated ghost');assert.equal(frame.geo.features.length,1);assert.equal(frame.geo.features[0].properties.approximate,true);assert.ok(frame.points.find(p=>p.ghost).html(0).includes('≈'));assert.ok(frame.points.find(p=>!p.ghost).label.split('\n').length<=6,'old-data prose stays out of compact vessel card');
 const status=w.document.getElementById('aisTrafficStatus').textContent;assert.ok(status.includes('0 déplacement(s) confirmé(s)'));assert.ok(status.includes('1 ancien(s)'));assert.equal(commands,0);
 w.document.getElementById('dialogContent').innerHTML='<div id="settingNetworkReport"></div>';await new Promise(r=>setTimeout(r,0));const slider=w.document.getElementById('settingAisGhostMinutes');assert.equal(slider.value,'30');slider.value='5';slider.dispatchEvent(new w.Event('input'));await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.length,0,'shorter lifetime removes outdated origin and ghost together');slider.value='60';slider.dispatchEvent(new w.Event('input'));await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.length,2);assert.equal(w.localStorage.getItem('nautic-ais-ghost-minutes'),'60');
 console.log('PASS prolonged onshore ghost without a graph, linked origin/trail, old-data labels, persistent duration slider and no stale auto action');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
