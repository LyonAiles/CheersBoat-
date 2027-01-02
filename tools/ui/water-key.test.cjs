const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),C=require('../../app/src/main/assets/nautic-water-key.js');
const dom=new JSDOM('<div id="nauticVectorMap"><canvas class="maplibregl-canvas"></canvas></div>',{runScripts:'outside-only',url:'https://nautic.test/'});
try{
 const w=dom.window,host=w.document.getElementById('nauticVectorMap'),layers=[{id:'water',type:'fill','source-layer':'water',paint:{'fill-color':'#abc','fill-opacity':.8}},{id:'land',type:'fill','source-layer':'landcover',paint:{'fill-color':'#efe'}},{id:'nautic-route',type:'line',paint:{'line-color':'#20bce9'}},{id:'water-pattern',type:'fill','source-layer':'water',paint:{'fill-pattern':'wave'}}],calls=[];
 const map={getStyle:()=>({layers}),getLayer:id=>layers.find(l=>l.id===id),setPaintProperty:(id,k,v)=>{calls.push([id,k,v]);}};
 w.eval(fs.readFileSync('app/src/main/assets/nautic-water-key.js','utf8'));const api=w.nauticWaterOnly;
 assert.equal(api.getTransparency(),60,'default selective water opacity');
 assert.equal(api.attach(map,host,'liberty',true),false,'filter suspended on globe flight');assert.equal(calls.length,0);assert.equal(api.isOverview(),true);
 api.setOverview(false);assert.equal(api.isOverview(),false);assert.equal(api.active(),true,'nearby chart restores water transparency');
 assert.equal(api.setTransparency(60),true);assert.ok(host.classList.contains('nautic-water-only'));assert.deepEqual(calls,[['water','fill-color',C.KEY],['water','fill-opacity',1],['water-pattern','fill-pattern',null],['water-pattern','fill-color',C.KEY],['water-pattern','fill-opacity',1]]);
 const mat=w.document.querySelector('feColorMatrix');assert.equal(mat.getAttribute('values'),C.alphaValues(.4));assert.equal(api.getTransparency(),60);w.document.documentElement.style.setProperty('--nautic-chart-opacity','1');assert.equal(mat.getAttribute('values'),C.alphaValues(.4),'general chart opacity does not change water setting');api.setTransparency(100);assert.equal(mat.getAttribute('values'),C.alphaValues(0));assert.equal(w.document.querySelector('feComposite').getAttribute('operator'),'out');
 assert.equal(C.tableFor(C.RGB[0]).split(' ').filter(x=>x==='1').length,3);assert.equal(C.isWater(layers[1]),false);
 api.setTransparency(0);assert.equal(host.classList.contains('nautic-water-only'),false);assert.ok(calls.some(c=>c[0]==='water'&&c[1]==='fill-color'&&c[2]==='#abc'));assert.ok(calls.some(c=>c[0]==='water-pattern'&&c[1]==='fill-pattern'&&c[2]==='wave'));
 assert.equal(api.getTransparency(),0);api.detach(map);assert.equal(api.attach(map,host),false,'zero persisted after reattach');
 const light={id:'land-background',type:'background',paint:{'background-color':'#f1efe5'}},building={id:'building',type:'fill','source-layer':'building',paint:{'fill-color':'#eee'}};
 layers.push(light,building);
 assert.equal(C.groupFor(layers[1]),'green');assert.equal(C.groupFor(light),'light');assert.equal(C.groupFor(building),null);
 assert.equal(C.groupFor({id:'park',type:'fill','source-layer':'park',paint:{'fill-color':'hsl(105, 34%, 78%)'}}),'green');
 assert.equal(api.setTransparency(25,'green'),true);assert.equal(api.setTransparency(40,'light'),true);assert.equal(api.setTransparency(50),true);
 assert.equal(w.document.querySelectorAll('feColorMatrix').length,3);
 assert.equal(api.getTransparency('green'),25);assert.equal(api.getTransparency('light'),40);assert.equal(api.getTransparency(),50);
 api.setTransparency(0,'green');assert.equal(w.document.querySelectorAll('feColorMatrix').length,2);assert.equal(api.getTransparency(),50);assert.equal(api.getTransparency('light'),40);
 assert.ok(host.classList.contains('nautic-water-only'));assert.ok(!calls.some(c=>c[0]==='building'));
 api.detach(map);assert.equal(host.classList.contains('nautic-water-only'),false);assert.equal(api.attach(map,host),true);assert.equal(w.document.querySelectorAll('feColorMatrix').length,2);
 api.setOverview(true);assert.equal(api.isOverview(),true);assert.equal(host.classList.contains('nautic-water-only'),false,'no SVG mask during high altitude flight');assert.equal(api.getTransparency(),50);
 api.setOverview(false);assert.equal(host.classList.contains('nautic-water-only'),true,'detailed view restores remembered settings');


 // Individual palette colours preserve the underlying expression structure,
 // never modify Nautic overlays, and remain independent across styles.
 api.detach(map);
 api.setTransparency(0);api.setTransparency(0,'light');
 const paintLayers=[
  {id:'base',type:'background',paint:{'background-color':'#abc'}},
  {id:'roads',type:'line',paint:{'line-color':['match',['get','type'],'#abc','#123','#abc'],'line-opacity':.8}},
  {id:'labels',type:'symbol',paint:{'text-color':'rgba(170,187,204,0.5)','text-halo-color':'#fff'}},
  {id:'nautic-route',type:'line',paint:{'line-color':'#abc'}}];
 const chart={getStyle:()=>({layers:paintLayers}),getLayer:id=>paintLayers.find(l=>l.id===id),setPaintProperty:(id,k,v)=>calls.push([id,k,v])};
 const colors=C.paletteEntries(paintLayers);assert.deepEqual(colors.map(c=>c.key),['#112233','#aabbcc','#ffffff']);
 assert.deepEqual(C.applyColors(paintLayers[1].paint['line-color'],{'#aabbcc':50}),['match',['get','type'],'#abc','#123','rgba(170,187,204,0.50000)']);
 assert.equal(C.applyColors(paintLayers[2].paint['text-color'],{'#aabbcc':50}),'rgba(170,187,204,0.25000)');
 assert.equal(C.applyColors(['rgb',170,187,204],{'#aabbcc':100}),'rgba(170,187,204,0.00000)');
 api.attach(chart,host,'liberty');calls.length=0;
 assert.equal(api.setColorTransparency('liberty','#aabbcc',50),true);
 assert.equal(api.paletteColors('liberty').find(c=>c.key==='#aabbcc').percent,50);
 assert.ok(calls.some(c=>c[0]==='base'&&c[2]==='rgba(170,187,204,0.50000)'));
 assert.ok(!calls.some(c=>c[0]==='nautic-route'||c[1]==='line-opacity'));
 api.detach(chart);api.attach(chart,host,'dark');
 assert.equal(api.paletteColors('dark').find(c=>c.key==='#aabbcc').percent,0);
 api.setColorTransparency('dark','#aabbcc',25);
 api.detach(chart);api.attach(chart,host,'liberty');
 assert.equal(api.paletteColors('liberty').find(c=>c.key==='#aabbcc').percent,50);
 api.resetColors('liberty');assert.equal(api.paletteColors('liberty').find(c=>c.key==='#aabbcc').percent,0);
 api.detach(chart);api.attach(chart,host,'dark');
 assert.equal(api.paletteColors('dark').find(c=>c.key==='#aabbcc').percent,25);
 api.detach(chart);
 const nightLayers=[{id:'night',type:'background',paint:{'background-color':'#0c0c0c'}}];
 const night={getStyle:()=>({layers:nightLayers}),getLayer:id=>nightLayers.find(l=>l.id===id),setPaintProperty:(id,k,v)=>calls.push([id,k,v])};
 api.attach(night,host,'dark');assert.equal(api.paletteColors('dark')[0].percent,30);
 assert.ok(calls.some(c=>c[0]==='night'&&c[2]==='rgba(12,12,12,0.70000)'));
 api.setColorTransparency('dark','#0c0c0c',0);
 api.detach(night);api.attach(night,host,'dark');assert.equal(api.paletteColors('dark')[0].percent,0);
 api.resetColors('dark');assert.equal(api.paletteColors('dark')[0].percent,30);
 api.detach(night);api.attach(night,host,'liberty');assert.equal(api.paletteColors('liberty')[0].percent,0);
 api.detach(night);
 const darkWater=[{id:'ocean',type:'fill','source-layer':'water',paint:{'fill-color':'#304050'}},{id:'river',type:'line','source-layer':'waterway',paint:{'line-color':'#283848'}},{id:'land',type:'fill','source-layer':'landcover',paint:{'fill-color':'#304050'}}];
 const dk={getStyle:()=>({layers:darkWater}),getLayer:id=>darkWater.find(l=>l.id===id),setPaintProperty:(id,k,v)=>calls.push([id,k,v])};
 api.attach(dk,host,'dark');api.setColorTransparency('dark','#304050',25);calls.length=0;api.setTransparency(60);assert.ok(calls.some(c=>c[0]==='ocean'&&c[1]==='fill-color'&&c[2]===C.KEY));assert.ok(calls.some(c=>c[0]==='river'&&c[1]==='line-color'&&c[2]===C.KEY));assert.ok(!calls.some(c=>c[0]==='land'));
 api.setSolarShadow(.35);assert.equal(w.document.querySelectorAll('feColorMatrix').length,2);assert.ok(w.document.querySelector('feComponentTransfer[result="waterNightChannels"]'));api.setTransparency(75);assert.equal(w.document.querySelector('feColorMatrix[result="waterNightMask"]').getAttribute('values'),C.alphaValues(.25));api.setSolarShadow(0);assert.equal(w.document.querySelectorAll('feColorMatrix').length,1);api.detach(dk);
 // A map mock with real layer mutations, so palette changes, raster
 // stacking and removal are checked together.
 function mutableMap(layers){
  return {getStyle:()=>({layers}),getLayer:id=>layers.find(l=>l.id===id),
   setPaintProperty(id,p,v){const l=this.getLayer(id);l.paint??={};if(v===null)delete l.paint[p];else l.paint[p]=v;},
   addLayer(l,before){assert.ok(!this.getLayer(l.id));const index=before?layers.findIndex(x=>x.id===before):layers.length;assert.ok(index>=0);layers.splice(index,0,l);},
   removeLayer(id){const index=layers.findIndex(x=>x.id===id);assert.ok(index>=0);layers.splice(index,1);}};
 }
 const offline=require('../../app/src/main/assets/nautic-offline-map.js');
 const local=offline.style({},'liberty'),world=offline.overviewStyle({},'liberty');
 const localLayers=[...local.layers,...world.layers],localMap=mutableMap(localLayers);
 api.setTransparency(90);api.attach(localMap,host,'liberty');
 assert.equal(api.getTransparency(),90);
 for(const l of localLayers.filter(C.isWater))assert.equal(l.paint[l.type+'-color'],C.KEY,l.id);
 assert.notEqual(localMap.getLayer('local-land').paint['fill-color'],C.KEY);
 const fade=localMap.getLayer('nautic-world-background').paint['background-opacity'];
 assert.deepEqual(fade,['interpolate',['linear'],['zoom'],4.5,1,6,0]);
 assert.equal(api.updateWaterPaint(localMap,'nautic-world-background','background-color','#122b3b'),true);
 assert.equal(localMap.getLayer('nautic-world-background').paint['background-color'],C.KEY);
 assert.equal(w.document.querySelector('feColorMatrix').getAttribute('values'),C.alphaValues(1-90/100));
 api.setTransparency(0);assert.equal(localMap.getLayer('nautic-world-background').paint['background-color'],'#122b3b');
 api.setTransparency(90);api.detach(localMap);
 assert.equal(localMap.getLayer('local-lakes').paint['fill-color'],'#a8cbdc');

 for(const imageId of ['nautic-raster-chart','nautic-satellite','nautic-satellite-ign']){
  const imageLayers=[
   {id:'forest',type:'fill',source:'vector','source-layer':'landcover',filter:['==',['get','class'],'wood'],paint:{'fill-color':'#304050'}},
   {id:'residential',type:'fill',source:'vector','source-layer':'landuse',paint:{'fill-color':'#303030'}},
   {id:'land',type:'fill',source:'vector','source-layer':'landcover',paint:{'fill-color':'#304050'}},
   {id:'lake',type:'fill',source:'vector','source-layer':'water',filter:['==',['get','class'],'lake'],paint:{'fill-color':'#304050'}},
   {id:'stream',type:'line',source:'vector','source-layer':'waterway',paint:{'line-color':'#4689ab','line-width':2}},
   {id:imageId,type:'raster',source:'image'},
   {id:'nautic-raster-seamarks',type:'raster',source:'marks'},
   {id:'labels',type:'symbol',source:'vector'},
   {id:'river-label-line',type:'line',source:'vector','source-layer':'waterway',paint:{'line-color':'#46789a'}}
  ],raster=mutableMap(imageLayers);
  assert.equal(api.attach(raster,host,'dark'),true);
  assert.equal(api.getTransparency(),90,'same value in every palette and imagery');
  const ids=imageLayers.map(l=>l.id),lakeId='nautic-water-image-mask-lake',streamId='nautic-water-image-mask-stream';
  assert.ok(ids.indexOf(lakeId)>ids.indexOf(imageId)&&ids.indexOf(streamId)<ids.indexOf('nautic-raster-seamarks'));
  assert.equal(raster.getLayer(lakeId).paint['fill-color'],C.KEY);
  assert.equal(raster.getLayer(streamId).paint['line-color'],C.KEY);
  assert.equal(raster.getLayer('river-label-line').paint['line-color'],C.KEY);
  assert.equal(JSON.stringify(raster.getLayer(lakeId).filter),JSON.stringify(['==',['get','class'],'lake']));
  assert.equal(raster.getLayer('land').paint['fill-color'],'#304050');assert.equal(raster.getLayer('lake').paint['fill-color'],'#304050');
  api.setTransparency(30,'green');api.setTransparency(40,'light');
  const aerial=imageId.startsWith('nautic-satellite');
  assert.equal(api.getTransparency('green'),30,'keep saved setting even on aerial imagery');
  if(aerial)assert.equal(raster.getLayer('nautic-green-image-mask-forest'),undefined,'no artificial vegetation over either satellite provider');
  else assert.equal(raster.getLayer('nautic-green-image-mask-forest').paint['fill-color'],C.groups.green.key);
  assert.equal(raster.getLayer('nautic-light-image-mask-residential').paint['fill-color'],C.groups.light.key);
  api.setSolarShadow(.35);assert.equal(!!w.document.querySelector('feColorMatrix[result="greenNightMask"]'),!aerial);assert.ok(w.document.querySelector('feColorMatrix[result="lightNightMask"]'));api.setSolarShadow(0);
  const stack=imageLayers.map(l=>l.id);
  assert.ok(stack.indexOf(imageId)<stack.indexOf('nautic-light-image-mask-residential'));
  if(!aerial){assert.ok(stack.indexOf('nautic-light-image-mask-residential')<stack.indexOf('nautic-green-image-mask-forest'));assert.ok(stack.indexOf('nautic-green-image-mask-forest')<stack.indexOf(lakeId));}
  else {assert.ok(stack.indexOf('nautic-light-image-mask-residential')<stack.indexOf(lakeId));api.detach(raster);api.attach(raster,host,'dark');assert.equal(raster.getLayer('nautic-green-image-mask-forest'),undefined,'saved green preference must not draw after style reload');}
  api.setTransparency(0,'green');api.setTransparency(0,'light');

  api.setOverview(true);assert.ok(!raster.getLayer(lakeId));assert.equal(api.getTransparency(),90);api.setOverview(false);assert.ok(raster.getLayer(lakeId));
  api.setTransparency(0);assert.ok(!raster.getLayer(lakeId));assert.equal(raster.getLayer('river-label-line').paint['line-color'],'#46789a');api.setTransparency(90);api.detach(raster);assert.ok(!raster.getLayer(lakeId));
 }
 const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');
 assert.match(css,/nautic-satellite-chart\.nautic-water-only \.maplibregl-canvas\{filter:url\(#nauticWaterColorKey\)\}/);
 console.log('PASS common slider on local ocean, lakes, rivers, global palette, raster charts and satellite; marks restored at 0%');
 const vm=require('node:vm'),source=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
 const phases=[],shades=[],flightCtx={window:{nauticFlightPriority:true,nauticWaterOnly:{setOverview:v=>phases.push(v),setSolarShadow:v=>shades.push(v)}},solarNightConfig:()=>({enabled:true,strength:.5})};
 vm.createContext(flightCtx);vm.runInContext(source.slice(source.indexOf(' function syncWaterShadow('),source.indexOf(' function syncGlobeOverlays()')),flightCtx);
 for(const zoom of [19,12,6,5.9,4,1.55,4,6,19])flightCtx.syncWaterShadow({getZoom:()=>zoom,isMoving:()=>true});
 flightCtx.window.nauticFlightPriority=false;flightCtx.syncWaterShadow({getZoom:()=>1.55,isMoving:()=>true});flightCtx.syncWaterShadow({getZoom:()=>1.55,isMoving:()=>false});
 assert.deepEqual(phases,[],'no transparency suspension during flight or manual globe movement');
 assert.equal(shades[0],0);assert.ok(shades[5]>.4);assert.equal(shades[8],0);
 assert.ok(source.includes('nauticWaterOnly?.attach(vector,host,vectorPalette);'));
 const I=require('../../app/src/main/assets/nautic-work-icons.js');
 assert.equal(I.size(10),14);assert.ok(I.size(19)>=35);assert.ok(I.size(22)>=I.size(20));assert.ok(I.size(24)>=I.size(22));assert.ok(I.size(19,200)>I.size(19,120));
 console.log('PASS larger signs and uninterrupted water transparency at every flight altitude');
 console.log('PASS water opacity independent of chart opacity, persistent 0–100%, restoration, water-only fill eligibility');
}finally{dom.window.close();}
