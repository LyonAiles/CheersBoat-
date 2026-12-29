/* Session-only scene experiments. Geographic/navigation data are never changed. */
(function(root){
 'use strict';
 const keys=['terrain','buildings','atmosphere','water','sun','shadows','vegetation','wake'];
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const defaultLevels=Object.freeze({terrain:100,atmosphere:0,water:10});
 function state(){const values=Object.fromEntries(keys.map(k=>[k,k!=='atmosphere']));let master=false,auto=false,moving=false;return {values,get master(){return master;},get auto(){return auto;},get moving(){return moving;},get suspended(){return master&&auto&&moving;},set(k,v){if(keys.includes(k))values[k]=!!v;else if(k==='auto')auto=!!v;else if(k==='master')master=!!v;},motion(v){moving=!!v;},enabled(k){return master&&!this.suspended&&values[k]===true;}};}
 // Approximate solar position in local east/north/up coordinates, then rotate
 // into the model's local +Z bow/+X port axes. Night retains a small fill light.
 function sunVector(date,lat,lon,course=0){
  const r=Math.PI/180,year=date.getUTCFullYear(),day=(date-Date.UTC(year,0,1))/86400000+1,hour=date.getUTCHours()+date.getUTCMinutes()/60;
  const g=2*Math.PI/365*(day-1+(hour-12)/24),decl=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)),ha=(hour*15+lon+eq/4-180)*r,phi=lat*r,a=course*r;
  const east=-Math.cos(decl)*Math.sin(ha),north=Math.cos(phi)*Math.sin(decl)-Math.sin(phi)*Math.cos(decl)*Math.cos(ha),up=Math.sin(phi)*Math.sin(decl)+Math.cos(phi)*Math.cos(decl)*Math.cos(ha);
  return {direction:[-east*Math.cos(a)+north*Math.sin(a),Math.max(.05,up),east*Math.sin(a)+north*Math.cos(a)],intensity:clamp(.18+Math.max(0,up)*.82,.18,1)};
 }
 if(typeof module!=='undefined'){module.exports={state,sunVector,keys,defaultLevels};return;}
 const doc=root.document,wrap=doc?.getElementById('mapWrap');if(!wrap)return;
 const s=state(),id=k=>'nauticScene'+k[0].toUpperCase()+k.slice(1),tr=x=>root.NauticCatalog?.uiText(x)??x;
 const captions={terrain:'Relief 3D',buildings:'Bâtiments 3D',atmosphere:'Brume / horizon',water:'Eau animée',sun:'Lumière solaire',shadows:'Ombres des bateaux',vegetation:'Berges / végétation',wake:'Sillage visuel',auto:'Alléger hors GPS'};
 let engine=null,original=null,restoreTimer=0,waterTimer=0,applying=false,terrainFailed=false,phase=0,open=false,flight=false,move=false;
 const levels={...defaultLevels};
 const master=doc.createElement('button');master.id='nauticSceneMaster';master.type='button';master.textContent='3D';master.setAttribute('aria-pressed','false');
 const box=doc.createElement('div');box.id='nauticScenePalette';box.hidden=true;
 const toggle=doc.createElement('button');toggle.id='nauticScenePaletteToggle';toggle.type='button';toggle.setAttribute('aria-expanded','false');
 const panel=doc.createElement('div');panel.id='nauticScenePanel';panel.hidden=true;
 const buttons=new Map(),ranges=new Map();
 for(const k of [...keys,'auto']){
  const row=doc.createElement('div');row.className='nautic-scene-row';const b=doc.createElement('button');b.type='button';b.id=id(k);b.setAttribute('aria-pressed','false');
  b.onclick=()=>{s.set(k,!((k==='auto')?s.auto:s.values[k]));if(k==='terrain')terrainFailed=false;apply();};buttons.set(k,b);row.append(b);
  if(k in levels){const range=doc.createElement('input');range.type='range';range.min=k==='terrain'?50:0;range.max=k==='terrain'?200:100;range.step=5;range.value=levels[k];range.id=id(k)+'Level';const out=doc.createElement('output');out.textContent=range.value+' %';range.oninput=()=>{levels[k]=Number(range.value);out.textContent=range.value+' %';apply();};row.append(range,out);ranges.set(k,range);}
  panel.append(row);
 }
 const status=doc.createElement('small');status.id='nauticSceneStatus';status.setAttribute('role','status');panel.append(status);box.append(toggle,panel);wrap.append(box);
 function labels(){master.title=tr('Vue 3D');master.setAttribute('aria-label',master.title);toggle.textContent=tr('Palette 3D');for(const [k,b]of buttons)b.textContent=tr(captions[k]);for(const [k,r]of ranges)r.setAttribute('aria-label',tr(captions[k]));}
 master.onclick=e=>{e.stopPropagation();s.set('master',!s.master);terrainFailed=false;if(!s.master){open=false;panel.hidden=true;toggle.setAttribute('aria-expanded','false');}apply();};
 toggle.onclick=()=>{if(!s.master)return;open=!open;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));};labels();root.addEventListener('nautic-language-change',labels);
 const safe=fn=>{try{return fn();}catch(_){return false;}};
 const layerId=k=>'nautic-scene-'+k,dem='nautic-terrain-dem',texture='nautic-scene-wave-texture';
 const findLayer=(layers,source,type)=>layers.find(l=>l['source-layer']===source&&l.type===type&&!/^nautic[-_]/.test(l.id));
 const visible=(id,on)=>{if(engine?.getLayer(id))safe(()=>engine.setLayoutProperty(id,'visibility',on?'visible':'none'));};
 function addLayer(k,base,type,paint,extra={}){
  const lid=layerId(k);if(engine.getLayer(lid))return true;if(!base)return false;
  const l={id:lid,type,source:base.source,...(base['source-layer']?{'source-layer':base['source-layer']}:{ }),...(base.filter?{filter:base.filter}:{}),minzoom:11,layout:{visibility:'none'},paint,...extra};
  // Place effects just after the source layer (below roads and chart overlays).
  const layers=engine.getStyle().layers,i=layers.findIndex(x=>x.id===base.id),before=layers[i+1]?.id;
  return safe(()=>{engine.addLayer(l,before);return true;});
 }
 function image(){
  const n=64,data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=4*(y*n+x),v=Math.sin(y*Math.PI/8+Math.sin(x*Math.PI/16+phase)*1.5+phase),a=Math.max(0,v-.55)*115;data[i]=204;data[i+1]=237;data[i+2]=245;data[i+3]=Math.round(a);}
  return {width:n,height:n,data};
 }
 function waterTick(){if(!engine||!s.enabled('water')||doc.hidden)return;phase+=.3;safe(()=>engine.updateImage(texture,image()));}
 function apply(){
  if(applying)return;applying=true;
  try{
   master.setAttribute('aria-pressed',String(s.master));box.hidden=!engine||!s.master;
   for(const [k,b]of buttons){const on=k==='auto'?s.auto:s.values[k];b.setAttribute('aria-pressed',String(on));b.dataset.suspended=String(k!=='auto'&&on&&s.suspended);}
   status.textContent=tr(s.suspended?'3D suspendue pendant le déplacement':terrainFailed?'Relief indisponible · réessayer':'Réglages temporaires');
   doc.documentElement.classList.toggle('nautic-scene-suspended',s.suspended);doc.documentElement.classList.toggle('nautic-scene-shadows',s.enabled('shadows'));
   if(!engine||!original)return;
   const layers=original.layers,building=findLayer(layers,'building','fill'),water=findLayer(layers,'water','fill'),green=findLayer(layers,'landcover','fill')||findLayer(layers,'landuse','fill');
   for(const l of original.extrusions)visible(l.id,s.enabled('buildings')&&(l.layout?.visibility!=='none'||!original.hadVisibleBuildings));
   if(s.enabled('buildings')&&!original.extrusions.length)addLayer('buildings',building,'fill-extrusion',{'fill-extrusion-color':'#b8b2a1','fill-extrusion-height':['max',0,['to-number',['coalesce',['get','render_height'],['get','height'],7],7]],'fill-extrusion-base':['max',0,['to-number',['coalesce',['get','render_min_height'],0],0]],'fill-extrusion-opacity':.8},{minzoom:14});
   visible(layerId('buildings'),s.enabled('buildings'));
   const terrain=s.enabled('terrain')&&!terrainFailed;
   if(terrain&&engine.setTerrain){safe(()=>{if(!engine.getSource(dem))engine.addSource(dem,{type:'raster-dem',url:'https://tiles.mapterhorn.com/tilejson.json',tileSize:512,encoding:'terrarium',attribution:'<a href="https://mapterhorn.com/attribution">Mapterhorn</a>'});const current=engine.getTerrain?.();if(current?.source!==dem||current.exaggeration!==levels.terrain/100)engine.setTerrain({source:dem,exaggeration:levels.terrain/100});});}
   else if(engine.getTerrain?.()?.source===dem)safe(()=>engine.setTerrain(null));
   if((!s.master||!s.values.terrain)&&engine.getSource(dem)&&engine.getTerrain?.()?.source!==dem)safe(()=>engine.removeSource(dem));
   if(engine.setSky){const sky=s.enabled('atmosphere')?{'sky-color':'#326d93','horizon-color':'#b9d1db','fog-color':'#a0b7bc','sky-horizon-blend':.65,'horizon-fog-blend':levels.atmosphere/100,'fog-ground-blend':levels.atmosphere/100,'atmosphere-blend':.5}:original.sky;
    const sig=JSON.stringify(sky);if(sig!==original.skySig){safe(()=>engine.setSky(sky));original.skySig=sig;}}
   if(s.enabled('vegetation')){addLayer('vegetation',green,'fill',{'fill-color':'#477b43','fill-opacity':.22},{filter:['in',['coalesce',['get','class'],''],['literal',['wood','forest','grass','park','scrub']]]});addLayer('banks',water,'line',{'line-color':'#748d65','line-width':['interpolate',['linear'],['zoom'],11,.5,16,2],'line-opacity':.65});}
   visible(layerId('vegetation'),s.enabled('vegetation'));visible(layerId('banks'),s.enabled('vegetation'));
   if(s.enabled('water')&&water){if(!engine.hasImage?.(texture))safe(()=>engine.addImage(texture,image()));addLayer('water',water,'fill',{'fill-pattern':texture,'fill-opacity':levels.water/100});if(engine.getLayer(layerId('water')))safe(()=>engine.setPaintProperty(layerId('water'),'fill-opacity',levels.water/100));if(!waterTimer)waterTimer=setInterval(waterTick,250);}
   else{clearInterval(waterTimer);waterTimer=0;}visible(layerId('water'),s.enabled('water'));
   root.dispatchEvent(new Event('nautic-scene-change'));engine.triggerRepaint?.();
  }finally{applying=false;}
 }
 function motion(next){if(move===next)return;const was=s.suspended;move=next;s.motion(move||flight);if(was!==s.suspended)apply();}
 function attach(map){
  clearTimeout(restoreTimer);clearInterval(waterTimer);waterTimer=0;engine=map;move=false;flight=!!root.nauticFlightPriority;s.motion(flight);terrainFailed=false;
  const style=map.getStyle(),layers=JSON.parse(JSON.stringify(style.layers||[])),extrusions=layers.filter(l=>l.type==='fill-extrusion'&&!/^nautic[-_]/.test(l.id));original={layers:layers.slice(),extrusions,hadVisibleBuildings:extrusions.some(l=>l.layout?.visibility!=='none'),sky:style.sky,skySig:JSON.stringify(style.sky)};
  const control={onAdd(){const group=doc.createElement('div');group.className='maplibregl-ctrl maplibregl-ctrl-group nautic-scene-master-control';group.append(master);return group;},onRemove(){master.parentElement?.remove();}};
  if(map.addControl)map.addControl(control,'bottom-right');else wrap.append(master);
  box.hidden=!s.master;map.on('movestart',e=>{if(map!==engine||applying||e.nauticGPS===true)return;clearTimeout(restoreTimer);motion(true);});
  map.on('moveend',e=>{if(map!==engine||applying||e.nauticGPS===true)return;clearTimeout(restoreTimer);restoreTimer=setTimeout(()=>{if(engine===map&&!map.isMoving?.())motion(false);},260);});
  map.on('error',e=>{if(map!==engine||e.sourceId!==dem&&e.source?.id!==dem&&e.tile?.sourceId!==dem)return;terrainFailed=true;setTimeout(()=>{if(map===engine)apply();},0);});
  map.on('remove',()=>{if(map!==engine)return;clearTimeout(restoreTimer);clearInterval(waterTimer);waterTimer=0;engine=null;original=null;box.hidden=true;master.remove();move=false;flight=false;s.motion(false);doc.documentElement.classList.remove('nautic-scene-suspended','nautic-scene-shadows');});apply();
 }
 root.addEventListener('nauticflightpriority',()=>{const was=s.suspended;flight=!!root.nauticFlightPriority;s.motion(move||flight);if(was!==s.suspended)apply();});
 root.NauticScene3D={attach,enabled:k=>s.enabled(k),suspended:()=>s.suspended,sunVector};
})(typeof window!=='undefined'?window:globalThis);
