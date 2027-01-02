const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const code=fs.readFileSync('app/src/main/assets/nautic-scene-3d.js','utf8'),core=require('../../app/src/main/assets/nautic-scene-3d.js');
(async()=>{
 const s=core.state();assert.equal(s.master,false);assert.equal(s.values.atmosphere,false);assert.equal(s.values.shadows,false);assert.equal(s.values.wake,false);assert.equal(s.values.terrain,true);assert.deepEqual(core.defaultLevels,{terrain:100,atmosphere:0,water:10});assert.ok(core.keys.every(k=>!s.enabled(k)));s.set('master',true);for(const key of core.keys)s.set(key,true);
 assert.equal(core.frameWindow(Array(30).fill(60)).slow,true);assert.equal(core.frameWindow(Array(110).fill(16)).slow,false);assert.equal(core.frameWindow([16,1800]).slow,false);
 s.limit(true);assert.ok(core.keys.every(k=>!s.enabled(k)));assert.equal(s.suspended,true);s.limit(false);assert.ok(core.keys.every(k=>s.enabled(k)));
 s.motion(true);assert.ok(core.keys.every(k=>s.enabled(k)));s.set('auto',true);assert.ok(core.keys.every(k=>!s.enabled(k)));s.motion(false);assert.ok(core.keys.every(k=>s.enabled(k)));
 const day=core.sunVector(new Date('2026-06-22T12:00:00Z'),47,0,90),night=core.sunVector(new Date('2026-06-22T00:00:00Z'),47,0,90);assert.ok(day.intensity>night.intensity);assert.ok(day.direction.every(Number.isFinite));
 const utc0=new Date('2026-12-29T00:00:00Z'),utc12=new Date('2026-12-29T12:00:00Z'),fr={lat:47.4,lng:.7},au={lat:-33.86,lng:151.2};
 assert.equal(core.providerFor(core.satelliteDefaults,fr,14),'ign');assert.equal(core.providerFor(core.satelliteDefaults,fr,5),'esri');assert.equal(core.providerFor(core.satelliteDefaults,au,14),'esri');assert.equal(core.providerFor({...core.satelliteDefaults,provider:'esri'},fr,14),'esri');
 assert.ok(core.darknessAt(core.satelliteDefaults,fr,utc0)>.7);assert.equal(core.darknessAt(core.satelliteDefaults,au,utc0),0);assert.equal(core.darknessAt(core.satelliteDefaults,fr,utc12),0);
 try{
  global.nauticDayNightMode=()=> 'liberty';assert.equal(core.darknessAt(core.satelliteDefaults,fr,utc0),0,'manual day must override the geographic night');
  global.nauticDayNightMode=()=> 'dark';assert.ok(core.darknessAt(core.satelliteDefaults,fr,utc12)>.7,'manual night must override daylight');
  assert.equal(core.darknessAt({...core.satelliteDefaults,solarMode:'manual',hour:12},fr,utc0),0,'explicit satellite time remains independent');
 }finally{delete global.nauticDayNightMode;}
 assert.equal(core.satelliteDate({...core.satelliteDefaults,solarMode:'manual',hour:6.5},utc0).toISOString(),'2026-12-29T06:30:00.000Z');
 assert.ok(core.satellitePaint(core.satelliteDefaults,.75)['raster-brightness-max']<.3);
 const raw={...core.satelliteDefaults,provider:'raw',brightness:25,contrast:70,opacity:50,solarMode:'manual',hour:0};assert.equal(core.providerFor(raw,fr,14),'esri');assert.equal(core.darknessAt(raw,fr,utc0),0);assert.deepEqual(core.satellitePaint(raw,.75),core.satellitePaint(core.satelliteDefaults,0));
 const dom=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://nautic.test'}),w=dom.window,d=w.document;
 try{
  w.eval(code);
  const events=new Map(),layers=[{id:'water',type:'fill',source:'tiles','source-layer':'water'},{id:'forest',type:'fill',source:'tiles','source-layer':'landcover'},{id:'building',type:'fill',source:'tiles','source-layer':'building'}],sources=new Map(),images=new Set();let terrain=null,sky=null;
  const engine={getStyle:()=>({layers}),getLayer:id=>layers.find(l=>l.id===id),addLayer:(l,before)=>{const i=layers.findIndex(x=>x.id===before);if(i<0)layers.push(l);else layers.splice(i,0,l)},setLayoutProperty:(id,k,v)=>{const l=engine.getLayer(id);l.layout={...l.layout,[k]:v}},setPaintProperty:(id,k,v)=>{const l=engine.getLayer(id);l.paint={...l.paint,[k]:v}},getSource:id=>sources.get(id),addSource:(id,src)=>sources.set(id,src),removeSource:id=>sources.delete(id),getTerrain:()=>terrain,setTerrain:t=>terrain=t,setSky:v=>sky=v,hasImage:id=>images.has(id),addImage:id=>images.add(id),updateImage(){},on:(name,fn)=>events.set(name,fn),isMoving:()=>false,triggerRepaint(){}};
  w.NauticScene3D.attach(engine);assert.equal(d.getElementById('nauticScenePalette').hidden,true);assert.ok(d.getElementById('nauticSceneMaster'));assert.equal(terrain,null);d.getElementById('nauticSceneMaster').click();assert.equal(d.getElementById('nauticScenePalette').hidden,false);d.getElementById('nauticScenePaletteToggle').click();assert.equal(d.getElementById('nauticScenePanel').hidden,false);
  assert.equal(d.getElementById('nauticSceneTerrainLevel').value,'100');assert.equal(d.getElementById('nauticSceneAtmosphereLevel').value,'0');assert.equal(d.getElementById('nauticSceneWaterLevel').value,'10');for(const key of core.keys)assert.equal(d.getElementById('nauticScene'+key[0].toUpperCase()+key.slice(1)).getAttribute('aria-pressed'),String(!['atmosphere','shadows','wake'].includes(key)));d.getElementById('nauticSceneAtmosphere').click();
  assert.ok(terrain&&sky&&engine.getLayer('nautic-scene-buildings')&&engine.getLayer('nautic-scene-water')&&engine.getLayer('nautic-scene-vegetation'));
  d.getElementById('nauticSceneAuto').click();
  events.get('movestart')({nauticGPS:true});assert.equal(w.NauticScene3D.suspended(),false);assert.ok(terrain);
  events.get('movestart')({});assert.equal(w.NauticScene3D.suspended(),true);assert.equal(terrain,null);assert.equal(engine.getLayer('nautic-scene-water').layout.visibility,'none');
  events.get('moveend')({});await new Promise(r=>setTimeout(r,300));assert.equal(w.NauticScene3D.suspended(),false);assert.ok(terrain);
  d.getElementById('nauticSceneMaster').click();assert.equal(d.getElementById('nauticScenePalette').hidden,true);assert.equal(terrain,null);assert.equal(engine.getLayer('nautic-scene-water').layout.visibility,'none');d.getElementById('nauticSceneMaster').click();assert.equal(d.getElementById('nauticScenePanel').hidden,true);assert.ok(terrain);
  events.get('remove')();assert.equal(d.getElementById('nauticScenePalette').hidden,true);
  // Build a fresh satellite engine with representative OpenMapTiles layers.
  // Actual raster properties, ordering and recovery are exercised rather than
  // merely checking slider HTML.
  const base=[
   {id:'water',type:'fill',source:'tiles','source-layer':'water'},
   {id:'land',type:'fill',source:'tiles','source-layer':'landcover'},
   {id:'building',type:'fill',source:'tiles','source-layer':'building'},
   {id:'city',type:'symbol',source:'tiles','source-layer':'place',layout:{'text-field':['get','name']}},
   {id:'roads',type:'symbol',source:'tiles','source-layer':'transportation_name',layout:{'text-field':['get','name']}},
   {id:'poi',type:'symbol',source:'tiles','source-layer':'poi',layout:{'text-field':['get','name']}},
   {id:'railway',type:'line',source:'tiles','source-layer':'transportation'},
   {id:'canal',type:'line',source:'tiles','source-layer':'waterway'},
   {id:'canal-name',type:'symbol',source:'tiles','source-layer':'waterway',layout:{'text-field':['get','name']}}
  ];
  const satEvents=new Map(),satSources=new Map(),satImages=new Set();let savedPitch=0;
  let satTerrain=null;
  const sat={...engine,getStyle:()=>({layers:base}),getLayer:id=>base.find(l=>l.id===id),getSource:id=>satSources.get(id),addSource:(id,src)=>satSources.set(id,src),removeSource:id=>satSources.delete(id),addLayer:(l,before)=>{const i=base.findIndex(x=>x.id===before);if(i<0)base.push(l);else base.splice(i,0,l)},moveLayer(id){const i=base.findIndex(l=>l.id===id);base.push(base.splice(i,1)[0]);},setLayoutProperty(id,k,v){const l=this.getLayer(id);l.layout={...l.layout,[k]:v};},setPaintProperty(id,k,v){const l=this.getLayer(id);l.paint={...l.paint,[k]:v};},getTerrain:()=>satTerrain,setTerrain:t=>satTerrain=t,hasImage:id=>satImages.has(id),addImage:id=>satImages.add(id),on:(k,f)=>satEvents.set(k,f),getPitch:()=>savedPitch};
  const rasterLayers=JSON.parse(JSON.stringify(base)),rasterSources=new Map();
  const raster={getStyle:()=>({layers:rasterLayers}),addSource:(id,src)=>rasterSources.set(id,src),addLayer:l=>rasterLayers.push(l),moveLayer(id){rasterLayers.push(rasterLayers.splice(rasterLayers.findIndex(l=>l.id===id),1)[0]);}};
  assert.equal(core.prepareRaster(raster,{url:'https://{s}.example.test/{z}/{x}/{y}.png',maxZoom:18,attr:'test'},'sea'),true);
  assert.match(rasterSources.get('nautic-raster-source').tiles[0],/https:\/\/a\.example/);
  assert.ok(rasterSources.has('nautic-raster-seamarks'));
  for(const id of ['roads','city','poi','railway'])assert.ok(rasterLayers.findIndex(l=>l.id==='nautic-raster-seamarks')<rasterLayers.findIndex(l=>l.id===id));
  assert.ok(rasterLayers.findIndex(l=>l.id==='water')<rasterLayers.findIndex(l=>l.id==='nautic-raster-chart'));
  assert.equal(w.NauticScene3D.prepareSatellite(sat),true);
  assert.equal(satSources.get('nautic-satellite-imagery').type,'raster');
  assert.match(satSources.get('nautic-satellite-imagery').tiles[0],/World_Imagery/);
  assert.ok(base.findIndex(l=>l.id==='nautic-satellite')<base.findIndex(l=>l.id==='city'));
  for(const id of ['roads','poi','railway'])assert.ok(base.findIndex(l=>l.id==='nautic-satellite')<base.findIndex(l=>l.id===id),id+' visible above imagery');
  assert.notEqual(sat.getLayer('roads').layout.visibility,'none');
  sat.addLayer({id:'nautic-solar-night',type:'fill'});sat.addLayer({id:'nautic-route',type:'line'});
  w.NauticScene3D.attach(sat);d.getElementById('nauticScenePaletteToggle').click();
  assert.equal(d.getElementById('nauticSatelliteControls').hidden,false);
  assert.ok(base.findIndex(l=>l.id==='nautic-scene-buildings')>base.findIndex(l=>l.id==='nautic-satellite'));
  assert.ok(base.findIndex(l=>l.id==='nautic-scene-buildings')<base.findIndex(l=>l.id==='nautic-route'));
  assert.equal(sat.getLayer('nautic-scene-vegetation'),undefined,'satellite uses actual vegetation, not a vector fill');
  assert.ok(sat.getLayer('nautic-scene-banks'),'optional shoreline remains available');
  const adjust=(id,value)=>{const input=d.getElementById('nauticSatellite'+id);input.value=value;input.oninput();};
  adjust('Brightness',25);adjust('Contrast',-40);adjust('Saturation',50);adjust('Opacity',65);
  const paint=sat.getLayer('nautic-satellite').paint;
  assert.equal(paint['raster-brightness-min'],.25);assert.equal(paint['raster-brightness-max'],1);assert.equal(paint['raster-contrast'],-.4);assert.equal(paint['raster-saturation'],.5);assert.equal(paint['raster-opacity'],.65);
  let pitchPersisted=false;w.nauticSetChartPitch=(v,save)=>{savedPitch=v;pitchPersisted=save===true;};adjust('Pitch',75);assert.equal(savedPitch,75);assert.equal(pitchPersisted,false);d.getElementById('nauticSatellitePitch').onchange();assert.equal(pitchPersisted,true);
  const places=d.getElementById('nauticSatellitePlaces');places.click();assert.equal(sat.getLayer('city').layout.visibility,'none');places.click();assert.equal(sat.getLayer('city').layout.visibility,'visible');
  const waterways=d.getElementById('nauticSatelliteWaterways');waterways.click();assert.equal(sat.getLayer('canal').layout.visibility,'none');waterways.click();assert.equal(sat.getLayer('canal').layout.visibility,'visible');
  d.getElementById('nauticSatelliteReset').click();assert.equal(sat.getLayer('nautic-satellite').paint['raster-opacity'],1);assert.equal(sat.getLayer('nautic-satellite').paint['raster-contrast'],0);
  let centre={lat:47.39,lng:.69};sat.getCenter=()=>centre;sat.getZoom=()=>14;
  satEvents.get('moveend')({nauticGPS:true});
  assert.equal(sat.getLayer('nautic-satellite-ign').layout.visibility,'visible');assert.equal(sat.getLayer('nautic-satellite').layout.visibility,'none');assert.match(satSources.get('nautic-satellite-ign-imagery').tiles[0],/ORTHOIMAGERY.ORTHOPHOTOS/);
  const mode=d.getElementById('nauticSatelliteSolarMode');mode.value='manual';mode.onchange();adjust('Hour',0);
  assert.ok(sat.getLayer('nautic-satellite-ign').paint['raster-brightness-max']<.4);
  assert.match(w.NauticScene3D.imageryAttribution(sat),/IGN/);
  centre={lat:-33.86,lng:151.2};satEvents.get('moveend')({nauticGPS:true});
  assert.equal(sat.getLayer('nautic-satellite').layout.visibility,'visible');assert.equal(sat.getLayer('nautic-satellite-ign').layout.visibility,'none');assert.ok(sat.getLayer('nautic-satellite').paint['raster-brightness-max']>.9);
  centre={lat:47.39,lng:.69};satEvents.get('moveend')({nauticGPS:true});satEvents.get('error')({sourceId:'nautic-satellite-ign-imagery'});assert.equal(sat.getLayer('nautic-satellite').layout.visibility,'visible');assert.match(w.NauticScene3D.imageryAttribution(sat),/Esri/);
  mode.value='day';mode.onchange();assert.equal(sat.getLayer('nautic-satellite').paint['raster-brightness-max'],1);
  adjust('Brightness',-30);adjust('Contrast',55);const source=d.getElementById('nauticSatelliteProvider');source.value='raw';source.onchange();assert.equal(sat.getLayer('nautic-satellite').paint['raster-brightness-max'],1);assert.equal(sat.getLayer('nautic-satellite').paint['raster-contrast'],0);assert.equal(d.getElementById('nauticSatelliteBrightness').disabled,true);assert.equal(mode.disabled,true);assert.equal(w.NauticScene3D.satelliteLighting(sat).mode,'day');assert.match(d.getElementById('nauticSatelliteSourceStatus').textContent,/sans correction/);
  source.value='esri';source.onchange();assert.equal(sat.getLayer('nautic-satellite').paint['raster-brightness-max'],.7);assert.equal(sat.getLayer('nautic-satellite').paint['raster-contrast'],.55);assert.equal(d.getElementById('nauticSatelliteBrightness').disabled,false);assert.equal(mode.disabled,false);
  d.getElementById('nauticSceneMaster').click();assert.equal(satTerrain,null);assert.ok(sat.getLayer('nautic-satellite'),'imagery survives 3D toggle');
  satEvents.get('remove')();

 }finally{dom.window.close();}
 console.log('PASS scene palette: independent effects, GPS excluded, manual motion suspension and restoration');
})().catch(e=>{console.error(e);process.exitCode=1;});
