const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window,streams=[],snapshots=[];let simulated=Date.now();w.Date.now=()=>simulated;w.localStorage.setItem('nautic-ais-enabled','true');w.localStorage.setItem('nautic-ais-show-old','true');w.localStorage.setItem('nautic-ais-eta','true');
 w.EventSource=class{constructor(){streams.push(this)}close(){}};
 const edge={from:'a',to:'b',a:{lat:48.85,lon:2.30},b:{lat:48.85,lon:2.36},length:4400};
 w.NauticWaterways={parse:()=>({edges:[edge]})};w.nauticAISNetwork=()=>({elements:[],local:null});
 w.nauticVectorAIS=(geo,points)=>{snapshots.push({geo:{...geo,features:geo.features.filter(f=>!f.properties.rear)},points});return true};
 w.localStorage.setItem('nautic-ais-smooth','false');
 for(const name of ['nautic-ais-core.js','nautic-ais-motion.js','nautic-ais-journal.js','nautic-ais.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 const hit=w.document.createElement('div');hit.className='nautic-ais-map-marker';w.document.body.append(hit);const style=w.getComputedStyle(hit);assert.equal(style.width,'28px');assert.equal(style.height,'32px');assert.equal(style.justifyContent,'center');assert.equal(style.alignItems,'center');hit.remove();
 let calculations=0;const predict=w.NauticAISMotion.predict;w.NauticAISMotion.predict=(...args)=>{calculations++;return predict(...args)};
 const gps=speed=>w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.855,lon:2.33,t:Date.now(),speed,head:90,acc:5}}));gps(0);
 const send=(mmsi,lon,speed,course,time=Date.now()-20000)=>streams[0].onmessage({data:JSON.stringify({type:'event',mmsi,msg_type:'PositionReport',lat:48.85,lon,time:new Date(time).toISOString(),message:{Valid:true,Sog:speed,Cog:course},source:'test'})});
 send(227123456,2.299,5,90,Date.now()-40000);send(227123457,2.300,5,90,Date.now()-40000);send(227123456,2.30,5,90);send(227123457,2.301,5,90);send(227123458,2.311,5,270,Date.now()-40000);send(227123458,2.31,5,270);send(227123459,2.31,0,90);simulated+=4000;
 await new Promise(r=>setTimeout(r,300));
 let frame=snapshots.at(-1);assert.equal(frame.points.length,7);assert.equal(frame.geo.features.length,3);assert.equal(calculations,3,'both approaching and departing moving boats run projection calculations');
 const colors=[];
 for(const line of frame.geo.features){const id=line.properties.mmsi,origin=frame.points.find(p=>p.id===id),ghost=frame.points.find(p=>p.id===id+'-ghost');
  assert.ok(origin&&ghost,'a ghost always has its received origin and connecting line');assert.equal(origin.color,ghost.color);const svgSize=(p,z)=>p.html(0,null,z).match(/<svg width="(\d+)" height="(\d+)"/).slice(1);assert.deepEqual(svgSize(origin,19),svgSize(ghost,19),'real and estimated hulls scale identically');assert.ok(Number(svgSize(origin,19)[1])>Number(svgSize(origin,10)[1]));assert.equal(origin.color,line.properties.color);colors.push(origin.color);
  assert.equal(line.geometry.coordinates[0][0],origin.lon);assert.equal(line.geometry.coordinates.at(-1)[0],ghost.lon);
  assert.ok(origin.html(0).includes('width="14" height="18"'));assert.ok(!origin.html(0).includes('stroke-width="2"'));assert.ok(!origin.html(0).includes('drop-shadow'));
  assert.equal(origin.html(0).includes(' min'),id!=='227123458','ETA is reserved for approaching boats');assert.ok(origin.label.split('\n').length<=6,'vessel card remains concise');assert.equal(ghost.label,'TRAJET ESTIMÉ\n'+origin.label);assert.ok(!origin.label.split('\n').includes('Normal'),'ordinary vessel popups omit Normal');
 }
 assert.notEqual(colors[0],colors[1],'distinct identity colour per approaching vessel');
 assert.ok(frame.points.find(p=>p.id==='227123458-ghost'));assert.ok(frame.points.find(p=>p.id==='227123458').label.includes('S’éloigne'));assert.ok(!frame.points.find(p=>p.id==='227123459-ghost'));
 const confirmed=frame.points.find(p=>p.id==='227123456');assert.equal(confirmed.lon,2.30,'received position never moves with the ghost');
 // A new report resets the prediction age without losing the confirmed marker.
 send(227123456,2.302,5,90,Date.now());await new Promise(r=>setTimeout(r,300));frame=snapshots.at(-1);assert.ok(frame.points.find(p=>p.id==='227123456'));assert.ok(!frame.points.find(p=>p.id==='227123456-ghost'));
 const before=calculations;gps(6);await new Promise(r=>setTimeout(r,300));frame=snapshots.at(-1);assert.equal(frame.geo.features.length,2);assert.equal(frame.points.length,6);assert.ok(calculations>before,'relative separation does not remove a moving ghost');assert.ok(frame.points.every(p=>!p.html(0).includes(' min')),'no ETA for departing boats');
 send(227123460,2.341,5,270,Date.now()-660000);send(227123460,2.34,5,270,Date.now()-600000);simulated+=4000;await new Promise(r=>setTimeout(r,300));frame=snapshots.at(-1);
 const oldOrigin=frame.points.find(p=>p.id==='227123460'),oldGhost=frame.points.find(p=>p.id==='227123460-ghost');assert.ok(oldOrigin&&oldGhost);assert.ok(oldOrigin.html(0).includes('style="opacity:0.85"'),'old moving origin retains configured opacity');assert.ok(!oldGhost.html(0).includes('style="opacity:0.85"'),'only its ghost fades');
 console.log('PASS compact borderless AIS, unique shared identity colours, paired origin/ghost/trail, onshore filtering, departing ghosts, independent relative motion and new-report continuity');
}finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
