const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;let source,snapshot,frame,streamCount=0,wideRequests=[],wideCycle=0,alerts=0,clock=Date.now();w.Date.now=()=>clock;w.modal=(title,body)=>{w.document.getElementById('dialogContent').innerHTML=body};w.NauticAndroid={aisMovementAttention:()=>alerts++,aisSafetyAttention:()=>alerts++};w.localStorage.setItem('nautic-ais-enabled','true');w.EventSource=class{constructor(url){source=this;this.url=url;streamCount++}close(){}};
 w.fetch=async(url,options)=>{
 if(url.includes('kind=vessel')){
  wideRequests.push({url,options});
  const data=(id,lat,lon)=>({id,geometry:{type:'Point',coordinates:[lon,lat]},properties:{msg_type:'PositionReport',seen:new Date(clock-10000).toISOString(),sog:8,cog:90,name:'DISTANT',type:70,source:'test'}});
  const features=[data(226010041,48.87,2.95+(wideCycle===2?0:wideCycle)*.001),data(226010042,48.87,3.73+wideCycle*.001),data(226010043,48.87,4.2),data(226010044,48.87,2.396),data(226010045,48.87,8.3+wideCycle*.001),data(226010046,52.8,8.3),...Array.from({length:170},(_,i)=>data(226020000+i,48.87,3.745+i*.00001))];
  const b=new URL(url).searchParams.get('bbox').split(',').map(Number);return {ok:true,json:async()=>({features:features.filter(f=>{const [x,y]=f.geometry.coordinates;return y>=b[0]&&y<=b[2]&&x>=b[1]&&x<=b[3];})})};
 }
 snapshot={url,options};return {ok:true,json:async()=>({features:[{id:226010040,geometry:{type:'Point',coordinates:[2.34458,48.85722]},properties:{msg_type:'PositionReport',seen:new Date(clock-10000).toISOString(),sog:8.1,cog:288.6,name:'TEST',source:'test'}}]})}};
 w.nauticVectorAIS=(geo,points)=>{frame={geo:{...geo,features:geo.features.filter(f=>!f.properties.rear)},points};return true};
 w.localStorage.setItem('nautic-ais-smooth','false');
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-journal.js','nautic-ais-behavior.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.87,lon:2.396,t:clock,speed:0,acc:10}}));source.onmessage({data:JSON.stringify({type:'welcome'})});
 await new Promise(r=>setTimeout(r,300));assert.ok(snapshot.url.includes('max_age=30m'));assert.equal(snapshot.options.cache,'no-store');assert.ok(frame.points.find(p=>p.id==='226010040'),'silent SSE can display a recent real cached position');
 const first=frame.points.find(p=>p.id==='226010040'),firstGhost=frame.points.find(p=>p.id==='226010040-ghost');
 assert.ok(firstGhost,'fresh provider position with declared movement has an estimated ghost');assert.notEqual(first.color,'#768188');assert.equal(firstGhost.color,first.color);assert.ok(first.label.includes('Mouvement déclaré'));assert.ok(frame.geo.features.some(f=>f.properties.mmsi===first.id&&f.properties.approximate));
 assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('1 décl.'));
 assert.equal(w.document.getElementById('aisTrafficStatus').hidden,false,'945 remains accessible to adjust the monitoring radius');assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('0 mouv.'));assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('en mesure'),'snapshot does not invent a live refresh interval');
 // The AIS popup remains accessible even when only one position has arrived.
 const localSse=source.url;w.document.getElementById('aisTrafficStatus').click();
 assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('1 pos.'),'single received position counted even without confirmed movement');assert.equal(w.document.querySelectorAll('#aisReceptionRows tr').length,1,'first position is listed before movement is confirmed');
 const slider=w.document.getElementById('aisRadius');assert.ok(slider);assert.equal(slider.min,'10');assert.equal(slider.max,'10000');assert.equal(slider.value,'10');
 slider.value='100';slider.dispatchEvent(new w.Event('input'));assert.equal(w.document.getElementById('aisRadiusValue').textContent,'100 km');assert.equal(wideRequests.length,0,'no network while dragging');
 slider.dispatchEvent(new w.Event('change'));await new Promise(r=>setTimeout(r,850));
 assert.equal(w.localStorage.getItem('nautic-ais-radius-km'),'100');assert.equal(streamCount,1,'local safety stream not replaced');assert.equal(source.url,localSse);
 assert.equal(wideRequests.length,1);assert.equal(frame.points.filter(p=>!p.ghost&&(p.id.startsWith('22602')||p.id==='226010041'||p.id==='226010042')).length,160,'wide display is bounded without removing the local boat');assert.ok(w.document.getElementById('aisRadiusInfo').textContent.includes('160'));assert.ok(frame.points.find(p=>p.id==='226010041'));assert.ok(frame.points.find(p=>p.id==='226010042'),'boat at almost 100 km visible');
 assert.ok(frame.points.find(p=>p.id==='226010041-ghost'),'wide first snapshot shows provisional ghost');assert.equal(alerts,0);assert.ok(w.document.getElementById('aisTrafficStatus').textContent.includes('0 mouv.'));
 assert.ok(!frame.points.find(p=>p.id==='226010043'),'outside the circular radius excluded');assert.ok(!frame.points.find(p=>p.id==='226010044'),'distant cache cannot overwrite local coverage');
 // Fetch a second measured position through a renewed radius selection.
 clock+=66000;wideCycle++;slider.value='95';slider.dispatchEvent(new w.Event('change'));await new Promise(r=>setTimeout(r,850));assert.equal(wideRequests.length,2);clock+=4000;w.dispatchEvent(new w.Event('nauticaisready'));await new Promise(r=>setTimeout(r,350));
 assert.ok(frame.points.find(p=>p.id==='226010041-ghost'),'distant measured moving vessel has its ghost');assert.ok(frame.geo.features.some(f=>f.properties.mmsi==='226010041'),'distant trace retained');
 assert.ok(!w.nauticAISWatchSeed().some(p=>p.mmsi==='226010041'),'distant traffic not included in background safety seed');assert.equal(alerts,0,'no unnecessary distant alerts');
 // The 500 km circular zone is fetched sector by sector with a bounded marker budget.
 const nativeTimeout=w.setTimeout.bind(w);w.setTimeout=(fn,ms,...args)=>ms===5000?nativeTimeout(()=>{clock+=5000;fn(...args);},20):nativeTimeout(fn,ms,...args);
 clock+=66000;wideCycle++;slider.value='500';slider.dispatchEvent(new w.Event('input'));slider.dispatchEvent(new w.Event('change'));await new Promise(r=>setTimeout(r,1050));
 const sectors=wideRequests.slice(2);assert.ok(sectors.length>=2,'500 km consultation divides the area into multiple requests');
 for(const q of sectors){const b=new URL(q.url).searchParams.get('bbox').split(',').map(Number);assert.ok((b[2]-b[0])*(b[3]-b[1])<=45.00001,'each sector is well below the provider area limit');}
 assert.ok(frame.points.find(p=>p.id==='226010045'),'far vessel survives the bounded marker budget at large radius');
 assert.ok(!frame.points.find(p=>p.id==='226010046'),'corner outside the 500 km circle excluded');
 assert.ok(frame.points.filter(p=>!p.ghost&&p.id!=='226010040').length<=160,'wide marker cap retained');
 assert.equal(streamCount,1,'local safety stream is untouched');assert.ok(frame.points.find(p=>p.id==='226010041')?.label.match(/Demi-tour|Bac \?/),'distant observed reversal analyzed without expanding the local safety stream');
 let overview=null;w.nauticAISOverview=area=>{overview=area;return true;};
 const beforeHuge=wideRequests.length;
 slider.value='10000';slider.dispatchEvent(new w.Event('input'));slider.dispatchEvent(new w.Event('change'));
 await new Promise(r=>setTimeout(r,800));
 assert.equal(w.localStorage.getItem('nautic-ais-radius-km'),'10000');
 assert.equal(overview.radius,10000,'continental view delegated to chart tiles');
 assert.equal(wideRequests.length,beforeHuge,'huge radius does not query giant areas');
 assert.equal(streamCount,1,'local safety stream kept');
  const requestsBeforeHide=wideRequests.length;
 slider.value='10';slider.dispatchEvent(new w.Event('change'));await new Promise(r=>setTimeout(r,350));assert.ok(!frame.points.find(p=>p.id==='226010041'||p.id==='226010041-ghost'),'reducing radius removes vessel and ghost immediately');
 slider.value='100';slider.dispatchEvent(new w.Event('change'));w.nauticAISForeground(false);await new Promise(r=>setTimeout(r,600));assert.equal(wideRequests.length,requestsBeforeHide,'no broad refresh in background even with pending slider request');
 w.nauticAISForeground(true);
 w.document.getElementById('dialogContent').innerHTML='<div id="aisLocalOptions"></div>';await new Promise(r=>setTimeout(r,0));const input=w.document.getElementById('settingAisTraffic');input.checked=false;input.dispatchEvent(new w.Event('change'));await new Promise(r=>setTimeout(r,300));assert.equal(frame.points.length,0);
 console.log('PASS startup snapshot fallback during silent SSE, honest timestamps/cadence and disable cleanup');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
