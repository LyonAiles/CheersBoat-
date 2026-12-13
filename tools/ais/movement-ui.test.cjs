const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,frame,clock=Date.now(),clearance=50;w.Date.now=()=>clock;w.localStorage.setItem('nautic-ais-enabled','true');w.localStorage.setItem('nautic-ais-smooth','false');w.EventSource=class{constructor(){source=this}close(){}};w.nauticVectorAIS=(geo,points)=>{frame={geo,points};return true};w.nauticAISWaterContext=()=>clearance;
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-trails.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.855,lon:2.33,t:clock,speed:0,acc:5}}));source.onmessage({data:JSON.stringify({type:'welcome'})});const send=(lon,course=90)=>source.onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:48.85,lon,time:new Date(clock-10000).toISOString(),message:{Valid:true,Sog:.5,Cog:course},source:'test'})});
 send(2.3);await new Promise(r=>setTimeout(r,300));assert.equal(frame.points[0].color,'#768188');assert.ok(!frame.points[0].html(0).includes('border-radius:50%'),'first position is not claimed to be immobile');
 clock+=10000;send(2.30005);await new Promise(r=>setTimeout(r,300));assert.equal(frame.points[0].color,'#768188');assert.equal(frame.geo.features.length,0);assert.ok(frame.points[0].html(0).includes('border-radius:50%'),'stationary/small movement away from mapped banks gets a neutral circle');
 clock+=10000;send(2.30105);clock+=4000;w.nauticAISForeground(true);await new Promise(r=>setTimeout(r,300));assert.notEqual(frame.points.find(p=>!p.ghost).color,'#768188');assert.ok(frame.geo.features.some(f=>f.properties.rear));assert.ok(frame.geo.features.filter(f=>f.properties.rear).every(f=>f.properties.fade<.2));assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('Rafraîch. moy.'));assert.ok(frame.points.find(p=>!p.ghost).label.includes('73 m'));
 clearance=5;clock+=10000;send(2.30115);await new Promise(r=>setTimeout(r,300));assert.ok(!frame.points.find(p=>!p.ghost).html(0).includes('border-radius:50%'),'near-bank stillness is not circled');
 w.document.getElementById('dialogContent').innerHTML='<div id="settingNetworkReport"></div>';await new Promise(r=>setTimeout(r,0));const slider=w.document.getElementById('settingAisMinimumMove');assert.equal(slider.value,'10');slider.value='100';slider.dispatchEvent(new w.Event('input'));assert.equal(w.localStorage.getItem('nautic-ais-minimum-move'),'100');
 console.log('PASS neutral first/stationary targets, 10 m option, distance summary, fading rear trails and mapped midstream circle gating');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
