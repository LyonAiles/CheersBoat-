const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window,streams=[],features=[];w.map={};w.L={layerGroup:()=>({addTo(){return this},clearLayers(){features.length=0}}),circleMarker:(p)=>({bindPopup(){return this},addTo(){features.push(p)}})};
 w.EventSource=class{constructor(url){this.url=url;streams.push(this)}close(){this.closed=true}};
 for(const name of ['nautic-ais-core.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 assert.equal(streams.length,0,'default off');
 w.document.getElementById('dialogContent').innerHTML='<div id="settingNetworkReport"></div>';
 await new Promise(r=>setTimeout(r,0));
 const control=w.document.getElementById('settingAisTraffic');assert.ok(control);
 control.checked=true;control.dispatchEvent(new w.Event('change'));assert.equal(streams.length,0,'GPS required');
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:47.59,lon:2.75,t:Date.now()}}));assert.equal(streams.length,1);
 streams[0].onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:47.59,lon:2.75,time:new Date().toISOString(),message:{Valid:true},source:'test'})});
 await new Promise(r=>setTimeout(r,300));assert.equal(features.length,1);
 w.document.getElementById('mapWrap').classList.add('nautic-no-chart');await new Promise(r=>setTimeout(r,300));assert.equal(features.length,0,'hidden without chart');
 w.nauticAISForeground(false);assert.equal(streams[0].closed,true,'stream closed in background');
 w.nauticAISForeground(true);assert.equal(streams.length,2);
 control.checked=false;control.dispatchEvent(new w.Event('change'));assert.equal(streams[1].closed,true,'disable closes stream');
 console.log('PASS AIS opt-in, GPS requirement, marker rendering, no-chart hiding and background lifecycle');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
