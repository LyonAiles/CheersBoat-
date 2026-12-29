const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const code=fs.readFileSync('app/src/main/assets/nautic-scene-3d.js','utf8'),core=require('../../app/src/main/assets/nautic-scene-3d.js');
(async()=>{
 const s=core.state();assert.equal(s.master,false);assert.equal(s.values.atmosphere,false);assert.equal(s.values.terrain,true);assert.deepEqual(core.defaultLevels,{terrain:100,atmosphere:0,water:10});assert.ok(core.keys.every(k=>!s.enabled(k)));s.set('master',true);for(const key of core.keys)s.set(key,true);
 s.motion(true);assert.ok(core.keys.every(k=>s.enabled(k)));s.set('auto',true);assert.ok(core.keys.every(k=>!s.enabled(k)));s.motion(false);assert.ok(core.keys.every(k=>s.enabled(k)));
 const day=core.sunVector(new Date('2026-06-22T12:00:00Z'),47,0,90),night=core.sunVector(new Date('2026-06-22T00:00:00Z'),47,0,90);assert.ok(day.intensity>night.intensity);assert.ok(day.direction.every(Number.isFinite));
 const dom=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://nautic.test'}),w=dom.window,d=w.document;
 try{
  w.eval(code);
  const events=new Map(),layers=[{id:'water',type:'fill',source:'tiles','source-layer':'water'},{id:'forest',type:'fill',source:'tiles','source-layer':'landcover'},{id:'building',type:'fill',source:'tiles','source-layer':'building'}],sources=new Map(),images=new Set();let terrain=null,sky=null;
  const engine={getStyle:()=>({layers}),getLayer:id=>layers.find(l=>l.id===id),addLayer:(l,before)=>{const i=layers.findIndex(x=>x.id===before);if(i<0)layers.push(l);else layers.splice(i,0,l)},setLayoutProperty:(id,k,v)=>{const l=engine.getLayer(id);l.layout={...l.layout,[k]:v}},setPaintProperty:(id,k,v)=>{const l=engine.getLayer(id);l.paint={...l.paint,[k]:v}},getSource:id=>sources.get(id),addSource:(id,src)=>sources.set(id,src),removeSource:id=>sources.delete(id),getTerrain:()=>terrain,setTerrain:t=>terrain=t,setSky:v=>sky=v,hasImage:id=>images.has(id),addImage:id=>images.add(id),updateImage(){},on:(name,fn)=>events.set(name,fn),isMoving:()=>false,triggerRepaint(){}};
  w.NauticScene3D.attach(engine);assert.equal(d.getElementById('nauticScenePalette').hidden,true);assert.ok(d.getElementById('nauticSceneMaster'));assert.equal(terrain,null);d.getElementById('nauticSceneMaster').click();assert.equal(d.getElementById('nauticScenePalette').hidden,false);d.getElementById('nauticScenePaletteToggle').click();assert.equal(d.getElementById('nauticScenePanel').hidden,false);
  assert.equal(d.getElementById('nauticSceneTerrainLevel').value,'100');assert.equal(d.getElementById('nauticSceneAtmosphereLevel').value,'0');assert.equal(d.getElementById('nauticSceneWaterLevel').value,'10');for(const key of core.keys)assert.equal(d.getElementById('nauticScene'+key[0].toUpperCase()+key.slice(1)).getAttribute('aria-pressed'),String(key!=='atmosphere'));d.getElementById('nauticSceneAtmosphere').click();
  assert.ok(terrain&&sky&&engine.getLayer('nautic-scene-buildings')&&engine.getLayer('nautic-scene-water')&&engine.getLayer('nautic-scene-vegetation'));
  d.getElementById('nauticSceneAuto').click();
  events.get('movestart')({nauticGPS:true});assert.equal(w.NauticScene3D.suspended(),false);assert.ok(terrain);
  events.get('movestart')({});assert.equal(w.NauticScene3D.suspended(),true);assert.equal(terrain,null);assert.equal(engine.getLayer('nautic-scene-water').layout.visibility,'none');
  events.get('moveend')({});await new Promise(r=>setTimeout(r,300));assert.equal(w.NauticScene3D.suspended(),false);assert.ok(terrain);
  d.getElementById('nauticSceneMaster').click();assert.equal(d.getElementById('nauticScenePalette').hidden,true);assert.equal(terrain,null);assert.equal(engine.getLayer('nautic-scene-water').layout.visibility,'none');d.getElementById('nauticSceneMaster').click();assert.equal(d.getElementById('nauticScenePanel').hidden,true);assert.ok(terrain);
  events.get('remove')();assert.equal(d.getElementById('nauticScenePalette').hidden,true);
 }finally{dom.window.close();}
 console.log('PASS scene palette: independent effects, GPS excluded, manual motion suspension and restoration');
})().catch(e=>{console.error(e);process.exitCode=1;});
