const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window,streams=[],features=[];w.map={};w.L={
  divIcon:x=>x,polyline:()=>({addTo(){}}),
  layerGroup:()=>({addTo(){return this},clearLayers(){},removeLayer(m){const i=features.indexOf(m);if(i>=0)features.splice(i,1)}}),
  marker:p=>({p,bindPopup(content,options){this.content=content;this.options=options;return this},on(name,fn){this[name]=fn;return this},closePopup(){this.closedPopup=true;return this},addTo(){features.push(this);return this},setLatLng(q){this.p=q;return this},setIcon(){return this},setPopupContent(content){this.content=content;return this}})
 };
 w.EventSource=class{constructor(url){this.url=url;streams.push(this)}close(){this.closed=true}};
 w.localStorage.setItem('nautic-ais-smooth','false');
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 assert.equal(streams.length,0,'default off');assert.equal(w.document.getElementById('aisTrafficStatus').hidden,true,'945 starts hidden');
 w.document.getElementById('dialogContent').innerHTML='<div id="settingNetworkReport"></div>';
 await new Promise(r=>setTimeout(r,0));assert.ok(w.document.getElementById('settingAisLocalShortcut'));assert.equal(w.document.getElementById('settingAisTraffic'),null,'global settings contain shortcut only');
 w.modal=(title,body)=>{w.document.getElementById('dialogContent').innerHTML=body;};
 w.document.getElementById('settingAisLocalShortcut').click();assert.ok(!w.document.getElementById('aisLocalOptions').hidden);assert.ok(w.document.getElementById('aisJournalView').hidden);
 await new Promise(r=>setTimeout(r,0));
 const control=w.document.getElementById('settingAisTraffic');assert.ok(control);assert.ok(w.document.getElementById('settingAisGhosts').checked);assert.equal(w.document.getElementById('settingAisEta').checked,false);assert.equal(w.document.getElementById('settingAisTrematage').checked,false);assert.equal(w.document.getElementById('settingAisTrematageMinutes').value,'3');assert.equal(w.document.getElementById('settingAisGhostMinutes').value,'30');
 const delay=w.document.getElementById('settingAisTrematageMinutes');delay.value='5.5';delay.dispatchEvent(new w.Event('input'));assert.equal(w.localStorage.getItem('nautic-ais-trematage-minutes'),'5.5');
 control.checked=true;control.dispatchEvent(new w.Event('change'));assert.equal(streams.length,0,'GPS required');
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:47.59,lon:2.75,t:Date.now()}}));assert.equal(streams.length,1);assert.equal(w.document.getElementById('aisTrafficStatus').hidden,false,'945 remains accessible to adjust the monitoring radius');
 streams[0].onmessage({data:JSON.stringify({type:'welcome'})});await new Promise(r=>setTimeout(r,300));assert.equal(w.document.getElementById('aisTrafficStatus').hidden,false,'945 remains accessible to adjust the monitoring radius');
 w.nauticStartupChartHidden=true;
 streams[0].onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:47.59,lon:2.75,time:new Date().toISOString(),message:{Valid:true},source:'test'})});
 await new Promise(r=>setTimeout(r,300));assert.equal(features.length,0,'startup reception must not paint hidden AIS markers');assert.equal(streams[0].closed,undefined,'live reception is preserved');
 w.nauticStartupChartHidden=false;w.dispatchEvent(new w.Event('nauticstartupmap'));
 await new Promise(r=>setTimeout(r,300));assert.equal(features.length,1,'first received vessel shown on reveal');
 assert.equal(features[0].options.closeButton,false);assert.equal(features[0].options.className,'nautic-ais-vessel-popup');const popup=w.document.createElement('div');popup.append(features[0].content);features[0].popupopen({popup:{getElement:()=>popup}});popup.firstChild.click();assert.equal(features[0].closedPopup,true,'tap anywhere on a Leaflet AIS popup to dismiss it');
 assert.equal(w.document.getElementById('aisTrafficStatus').hidden,false,'945 remains accessible to adjust the monitoring radius');streams[0].onerror();await new Promise(r=>setTimeout(r,300));assert.equal(w.document.getElementById('aisTrafficStatus').hidden,false,'945 remains accessible to adjust the monitoring radius');
 const original=features[0];
 streams[0].onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:47.5901,lon:2.75,time:new Date().toISOString(),message:{Valid:true},source:'test'})});
 await new Promise(r=>setTimeout(r,300));assert.equal(features[0],original,'marker and open popup survive refresh');assert.equal(w.document.getElementById('aisTrafficStatus').hidden,false,'945 appears with a confirmed journal movement');

 w.document.getElementById('mapWrap').classList.add('nautic-no-chart');await new Promise(r=>setTimeout(r,300));assert.equal(features.length,0,'hidden without chart');
 let commands=0;w.nauticAISTrematage=()=>{commands++;return true};
 const edge={from:'a',to:'b',a:{lat:47.59,lon:2.75},b:{lat:47.59,lon:2.77},length:1500};
 w.NauticWaterways={parse:()=>({edges:[edge]})};w.nauticAISNetwork=()=>({elements:[],local:null});
 const auto=w.document.getElementById('settingAisTrematage');auto.checked=true;auto.dispatchEvent(new w.Event('change'));
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:47.59,lon:2.755,t:Date.now(),speed:1,head:90,acc:5}}));
 let drift=2.75;const report=()=>{drift+=.0002;streams[0].onmessage({data:JSON.stringify({type:'event',mmsi:227123456,msg_type:'PositionReport',lat:47.59,lon:drift,time:new Date().toISOString(),message:{Valid:true,Sog:5,Cog:90},source:'test'})});};
 report();await new Promise(r=>setTimeout(r,300));assert.equal(commands,0);
 report();await new Promise(r=>setTimeout(r,300));assert.equal(commands,1,'auto works with ETA off and chart hidden');
 report();await new Promise(r=>setTimeout(r,300));assert.equal(commands,1,'no repeated automatic command');
 w.nauticAISForeground(false);assert.equal(streams[0].closed,true,'stream closed in background');
 w.nauticAISForeground(true);assert.equal(streams.length,2);
 control.checked=false;control.dispatchEvent(new w.Event('change'));assert.equal(streams[1].closed,true,'disable closes stream');
 console.log('PASS AIS opt-in, GPS requirement, marker rendering, no-chart hiding and background lifecycle');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
