const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,snapshot,frame;w.localStorage.setItem('nautic-ais-enabled','true');w.EventSource=class{constructor(){source=this}close(){}};
 w.fetch=async(url,options)=>{snapshot={url,options};return {ok:true,json:async()=>({features:[{id:226010040,geometry:{type:'Point',coordinates:[2.34458,48.85722]},properties:{msg_type:'PositionReport',seen:new Date(Date.now()-10000).toISOString(),sog:8.1,cog:288.6,name:'TEST',source:'test'}}]})}};
 w.nauticVectorAIS=(geo,points)=>{frame={geo:{...geo,features:geo.features.filter(f=>!f.properties.rear)},points};return true};
 w.localStorage.setItem('nautic-ais-smooth','false');
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.87,lon:2.396,t:Date.now(),speed:0,acc:10}}));source.onmessage({data:JSON.stringify({type:'welcome'})});
 await new Promise(r=>setTimeout(r,300));assert.ok(snapshot.url.includes('max_age=30m'));assert.equal(snapshot.options.cache,'no-store');assert.ok(frame.points.find(p=>p.id==='226010040'),'silent SSE can display a recent real cached position');
 assert.equal(w.document.getElementById('aisTrafficStatus').hidden,true,'945 stays hidden for an isolated snapshot with no confirmed movement');assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('0 déplacement(s) confirmé(s)'));assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('en mesure'),'snapshot does not invent a live refresh interval');
 w.document.getElementById('dialogContent').innerHTML='<div id="settingNetworkReport"></div>';await new Promise(r=>setTimeout(r,0));const input=w.document.getElementById('settingAisTraffic');input.checked=false;input.dispatchEvent(new w.Event('change'));await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.length,0);
 console.log('PASS startup snapshot fallback during silent SSE, honest timestamps/cadence and disable cleanup');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
