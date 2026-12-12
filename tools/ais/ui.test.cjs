const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window,streams=[],features=[];w.map={};w.L={
  divIcon:x=>x,polyline:()=>({addTo(){}}),
  layerGroup:()=>({addTo(){return this},clearLayers(){},removeLayer(m){const i=features.indexOf(m);if(i>=0)features.splice(i,1)}}),
  marker:p=>({p,bindPopup(){return this},addTo(){features.push(this);return this},setLatLng(q){this.p=q;return this},setIcon(){return this},setPopupContent(){return this}})
 };
 w.EventSource=class{constructor(url){this.url=url;streams.push(this)}close(){this.closed=true}};
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 assert.equal(streams.length,0,'default off');
 w.document.getElementById('dialogContent').innerHTML='<div id="settingNetworkReport"></div>';
 await new Promise(r=>setTimeout(r,0));
 const control=w.document.getElementById('settingAisTraffic');assert.ok(control);assert.ok(w.document.getElementById('settingAisGhosts').checked);assert.equal(w.document.getElementById('settingAisEta').checked,false);
 control.checked=true;control.dispatchEvent(new w.Event('change'));assert.equal(streams.length,0,'GPS required');
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:47.59,lon:2.75,t:Date.now()}}));assert.equal(streams.length,1);
 streams[0].onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:47.59,lon:2.75,time:new Date().toISOString(),message:{Valid:true},source:'test'})});
 await new Promise(r=>setTimeout(r,300));assert.equal(features.length,1);
 const original=features[0];
 streams[0].onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:47.5901,lon:2.75,time:new Date().toISOString(),message:{Valid:true},source:'test'})});
 await new Promise(r=>setTimeout(r,300));assert.equal(features[0],original,'marker and open popup survive refresh');

 w.document.getElementById('mapWrap').classList.add('nautic-no-chart');await new Promise(r=>setTimeout(r,300));assert.equal(features.length,0,'hidden without chart');
 w.nauticAISForeground(false);assert.equal(streams[0].closed,true,'stream closed in background');
 w.nauticAISForeground(true);assert.equal(streams.length,2);
 control.checked=false;control.dispatchEvent(new w.Event('change'));assert.equal(streams[1].closed,true,'disable closes stream');
 console.log('PASS AIS opt-in, GPS requirement, marker rendering, no-chart hiding and background lifecycle');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
