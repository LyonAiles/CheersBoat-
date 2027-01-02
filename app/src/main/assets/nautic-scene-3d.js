/* Session-only scene experiments. Geographic/navigation data are never changed. */
(function(root){
 'use strict';
 const keys=['terrain','buildings','atmosphere','water','sun','shadows','vegetation','wake'];
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const defaultLevels=Object.freeze({terrain:100,atmosphere:0,water:10});
 // Use the same Esri imagery as the classic chart, but in the existing WebGL
 // map. The original vector layers stay beneath it as a tile/error fallback.
 const satelliteId='nautic-satellite',satelliteSource='nautic-satellite-imagery',ignId='nautic-satellite-ign',ignSource='nautic-satellite-ign-imagery';
 const satelliteDefaults=Object.freeze({brightness:0,contrast:0,saturation:0,opacity:100,places:true,waterways:true,provider:'auto',solarMode:'auto',hour:12,darkness:75,lights:true});
 const satelliteViews=new WeakMap(),satelliteSettings={...satelliteDefaults};
 function satellitePaint(v,dark=0){
  // The original satellite image is a direct visual reference; never alter
  // the saved adjustments when switching into or out of this comparison.
  if(v.provider==='raw'){v=satelliteDefaults;dark=0;}
  const n=(x,lo,hi)=>clamp(Number(x)||0,lo,hi)/100,b=n(v.brightness,-100,100),fade=1-clamp(dark,0,.95);
  return {'raster-opacity':n(v.opacity,0,100),'raster-brightness-min':Math.max(0,b)*fade,'raster-brightness-max':Math.min(1,1+b)*fade,'raster-contrast':n(v.contrast,-100,100),'raster-saturation':clamp(n(v.saturation,-100,100)-dark*.45,-1,1),'raster-fade-duration':200};
 }
 // Conservative mainland/Corsica selection. Not a legal boundary: Esri
 // remains the worldwide source and the automatic fallback if IGN fails.
 const france=[[-5.2,48.7],[-2.2,49.8],[1.7,51.15],[4.4,49.9],[8.25,49.05],[7.5,47.55],[6.05,46.25],[7.65,43.65],[5.9,42.85],[3.1,42.35],[.25,42.55],[-1.85,43.25],[-1.2,46.3],[-3.1,47.6],[-5.2,48.0]];
 function inFrance(c){
  const x=((Number(c?.lng??c?.lon)+180)%360+360)%360-180,y=Number(c?.lat);if(!Number.isFinite(x)||!Number.isFinite(y))return false;
  if(x>=8.45&&x<=9.62&&y>=41.3&&y<=43.05)return true;
  let inside=false;for(let i=0,j=france.length-1;i<france.length;j=i++){const a=france[i],b=france[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;
 }
 function providerFor(v,c,zoom){return v.provider!=='esri'&&v.provider!=='raw'&&Number(zoom)>=10&&inFrance(c)?'ign':'esri';}
 function satelliteDate(v=satelliteSettings,now=new Date()){
  if(v.solarMode!=='manual')return now;
  const midnight=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
  return new Date(midnight+clamp(Number(v.hour)||0,0,24)*3600000);
 }
 function forcedSatelliteDayNight(v){
  if(v.provider==='raw'||v.solarMode!=='auto')return null;
  const mode=root.nauticDayNightMode?.();
  return ['liberty','bright','positron'].includes(mode)?'day':['dark','fiord'].includes(mode)?'night':null;
 }
 function darknessAt(v,c,now=new Date()){
  if(v.provider==='raw'||v.solarMode==='day'||!Number.isFinite(c?.lat)||!Number.isFinite(c?.lng??c?.lon))return 0;
  const forced=forcedSatelliteDayNight(v);if(forced==='day')return 0;if(forced==='night')return clamp(Number(v.darkness)||0,0,90)/100;
  const altitude=sunVector(satelliteDate(v,now),c.lat,c.lng??c.lon).altitude,twilight=clamp((5-altitude)/17,0,1);
  return twilight*twilight*(3-2*twilight)*clamp(Number(v.darkness)||0,0,90)/100;
 }
 function selectSatellite(map,view,v){
  let wanted=providerFor(v,map.getCenter?.(),map.getZoom?.());
  if(wanted==='ign'&&Date.now()<(view.retryAt||0))wanted='esri';
  if(wanted==='ign'&&!map.getLayer(ignId)){
   try{map.addSource(ignSource,{type:'raster',tiles:['https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'],tileSize:256,maxzoom:19,attribution:'© IGN – Géoplateforme'});
    map.addLayer({id:ignId,type:'raster',source:ignSource,paint:satellitePaint(v)},satelliteId);
   }catch(_){view.retryAt=Date.now()+120000;wanted='esri';try{if(map.getSource(ignSource)&&!map.getLayer(ignId))map.removeSource(ignSource);}catch(_){}}
  }
  if(view.provider!==wanted){
   map.setLayoutProperty(satelliteId,'visibility',wanted==='esri'?'visible':'none');
   if(map.getLayer(ignId))map.setLayoutProperty(ignId,'visibility',wanted==='ign'?'visible':'none');
   view.provider=wanted;view.paintSig=null;
  }
 }
 function updateSatelliteLight(map,view,v,now=new Date()){
  const z=map.getZoom?.()??12,d=darknessAt(v,map.getCenter?.(),now),local=clamp((z-4)/2,0,1);
  view.dark=Math.round(d*100)/100;view.localDark=Math.round(d*local*100)/100;
  const paint=satellitePaint(v,view.localDark),sig=JSON.stringify(paint)+'/'+view.provider;
  if(view.paintSig!==sig){const lid=view.provider==='ign'?ignId:satelliteId;for(const [k,val]of Object.entries(paint))map.setPaintProperty(lid,k,val);view.paintSig=sig;}
  // Architectural lighting is synthetic, not a record of illuminated windows.
  for(const l of [...view.buildings,...(map.getLayer('nautic-scene-buildings')?[{id:'nautic-scene-buildings',paint:{'fill-extrusion-color':'#b8b2a1'}}]:[])]){
   if(!map.getLayer(l.id))continue;
   const dark=view.localDark,base=l.paint?.['fill-extrusion-color']??'#b8b2a1',glow=v.lights&&dark>.1,shade=dark>.08?(glow?'#9c8565':'#3c4656'):base,key=JSON.stringify(shade);view.buildingColors??=new Map();
   if(view.buildingColors.get(l.id)!==key){map.setPaintProperty(l.id,'fill-extrusion-color',shade);view.buildingColors.set(l.id,key);}
  }
 }
 function satelliteError(map,event,v=satelliteSettings){
  const view=satelliteViews.get(map),source=event.sourceId||event.source?.id||event.tile?.sourceId;if(!view)return false;
  if(source===ignSource&&view.provider==='ign'){view.retryAt=Date.now()+120000;selectSatellite(map,view,v);updateSatelliteLight(map,view,v);return true;}
  if(source===satelliteSource&&view.provider==='esri'){view.failed=true;return true;}return false;
 }
 function satelliteRole(layer){
  const source=layer['source-layer']||'',id=layer.id||'';
  if(layer.type==='fill-extrusion')return 'buildings';
  if(source==='waterway'&&(layer.type==='line'||layer.type==='symbol')||layer.type==='symbol'&&(source==='water_name'||/waterway|water.name|river.name/i.test(id)))return 'waterways';
  if(layer.type==='symbol'&&(source==='place'||/place|settlement|city|town|village/i.test(id))&&layer.layout?.['text-field'])return 'places';
  return null;
 }
 // Keep the quick-toolbar label and POI layers above any raster imagery.
 function chartOverlay(l){
  const key=(l['source-layer']||'')+' '+l.id;
  return l.type==='symbol'||l.type==='circle'&&/poi|shop|amenity|tourism|transit|railway/i.test(key)||
   l.type==='line'&&/(?:^|[ _-])(?:rail|railway|transit|tram|subway|bus|cablecar|airport|aeroway)(?:$|[ _-])/i.test(key);
 }
 function prepareRaster(map,def,id){
  if(!def?.url)return false;
  const base=(map.getStyle()?.layers||[]).slice(),source='nautic-raster-source',layer='nautic-raster-chart',marks='nautic-raster-seamarks';
  try{
   map.addSource(source,{type:'raster',tiles:[def.url.replace('{s}','a')],tileSize:256,maxzoom:def.maxZoom,attribution:def.attr});
   map.addLayer({id:layer,type:'raster',source});
   if(id==='sea'){
    map.addSource(marks,{type:'raster',tiles:['https://t1.openseamap.org/seamark/{z}/{x}/{y}.png'],tileSize:256,maxzoom:18,attribution:'© OpenSeaMap'});
    map.addLayer({id:marks,type:'raster',source:marks});
   }
   for(const l of base)if(chartOverlay(l))map.moveLayer(l.id);
   return true;
  }catch(_){
   try{for(const key of [marks,layer])if(map.getLayer(key))map.removeLayer(key);for(const key of [marks,source])if(map.getSource(key))map.removeSource(key);for(const l of base)map.moveLayer(l.id);}catch(_){}
   return false;
  }
 }
 function applySatellite(map,v=satelliteSettings){
  const view=satelliteViews.get(map);if(!view||!map.getLayer(satelliteId))return false;
  selectSatellite(map,view,v);updateSatelliteLight(map,view,v);
  for(const group of ['places','waterways'])for(const l of view[group]){const enabled=group==='places'&&root.NauticChartLayers?root.NauticChartLayers.enabled('names'):v[group];map.setLayoutProperty(l.id,'visibility',enabled&&l.layout?.visibility!=='none'?'visible':'none');}
  return true;
 }
 function prepareSatellite(map,v=satelliteSettings){
  if(!map||satelliteViews.has(map))return !!map&&satelliteViews.has(map);
  const base=JSON.parse(JSON.stringify(map.getStyle()?.layers||[])),view={places:[],waterways:[],buildings:[],failed:false};
  try{
   map.addSource(satelliteSource,{type:'raster',tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:19,attribution:'Imagery © Esri'});
   map.addLayer({id:satelliteId,type:'raster',source:satelliteSource,paint:satellitePaint(v)});
   for(const l of base){const role=satelliteRole(l);if(role)view[role].push(l);}
   // Only the toolbar's vector information and the independently controlled
   // waterways/buildings belong above the photograph; keep original visibility.
   for(const l of base)if(satelliteRole(l)||chartOverlay(l)){map.moveLayer(l.id);if(l.type==='symbol'&&l.layout?.['text-field']){map.setPaintProperty(l.id,'text-color','#f1f8fd');map.setPaintProperty(l.id,'text-halo-color','#15303c');map.setPaintProperty(l.id,'text-halo-width',1.25);}}
   satelliteViews.set(map,view);applySatellite(map,v);
   // No extra rendering context, throttled local solar interpolation during motion.
   let last=0;map.on?.('move',()=>{const now=Date.now();if(now-last<200)return;last=now;try{updateSatelliteLight(map,view,v);}catch(_){}});
   map.on?.('moveend',()=>{try{applySatellite(map,v);}catch(_){}});
   map.on?.('error',e=>{try{satelliteError(map,e,v);}catch(_){}});return true;
  }catch(_){
   try{if(map.getLayer(ignId))map.removeLayer(ignId);if(map.getSource(ignSource))map.removeSource(ignSource);if(map.getLayer(satelliteId))map.removeLayer(satelliteId);if(map.getSource(satelliteSource))map.removeSource(satelliteSource);
    for(const l of base){map.moveLayer(l.id);if(l.type==='symbol')map.setLayoutProperty(l.id,'visibility',l.layout?.visibility||'visible');}}catch(_){}
   satelliteViews.delete(map);return false;
  }
 }

 function state(){const values=Object.fromEntries(keys.map(k=>[k,!['atmosphere','shadows','wake'].includes(k)]));let master=false,auto=false,moving=false,limited=false;return {values,get limited(){return limited;},limit(v){limited=!!v;},get master(){return master;},get auto(){return auto;},get moving(){return moving;},get suspended(){return limited||master&&auto&&moving;},set(k,v){if(keys.includes(k))values[k]=!!v;else if(k==='auto')auto=!!v;else if(k==='master')master=!!v;},motion(v){moving=!!v;},enabled(k){return master&&!this.suspended&&values[k]===true;}};}
 // A visible foreground frame window is an estimate, not a hardware benchmark.
 // Ignore single spikes: require both low mean cadence and recurring long frames.
 function frameWindow(intervals){const elapsed=intervals.reduce((sum,n)=>sum+n,0),fps=elapsed>0?intervals.length*1000/elapsed:0,long=intervals.filter(n=>n>50).length;return {fps,slow:intervals.length>=5&&elapsed>=1500&&fps<18&&long/intervals.length>=.4};}
 // Approximate solar position in local east/north/up coordinates, then rotate
 // into the model's local +Z bow/+X port axes. Night retains a small fill light.
 function sunVector(date,lat,lon,course=0){
  const r=Math.PI/180,year=date.getUTCFullYear(),day=(date-Date.UTC(year,0,1))/86400000+1,hour=date.getUTCHours()+date.getUTCMinutes()/60;
  const g=2*Math.PI/365*(day-1+(hour-12)/24),decl=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)),ha=(hour*15+lon+eq/4-180)*r,phi=lat*r,a=course*r;
  const east=-Math.cos(decl)*Math.sin(ha),north=Math.cos(phi)*Math.sin(decl)-Math.sin(phi)*Math.cos(decl)*Math.cos(ha),up=Math.sin(phi)*Math.sin(decl)+Math.cos(phi)*Math.cos(decl)*Math.cos(ha);
  return {direction:[-east*Math.cos(a)+north*Math.sin(a),Math.max(.05,up),east*Math.sin(a)+north*Math.cos(a)],intensity:clamp(.18+Math.max(0,up)*.82,.18,1),altitude:Math.asin(clamp(up,-1,1))/r};
 }
 if(typeof module!=='undefined'){module.exports={state,frameWindow,sunVector,keys,defaultLevels,satellitePaint,satelliteRole,chartOverlay,prepareRaster,prepareSatellite,applySatellite,satelliteDefaults,providerFor,inFrance,satelliteDate,darknessAt,satelliteError};return;}
 const doc=root.document,wrap=doc?.getElementById('mapWrap');if(!wrap)return;
 const s=state(),id=k=>'nauticScene'+k[0].toUpperCase()+k.slice(1),tr=x=>root.NauticCatalog?.uiText(x)??x;
 const captions={terrain:'Relief 3D',buildings:'Bâtiments 3D',atmosphere:'Brume / horizon',water:'Eau animée',sun:'Lumière solaire',shadows:'Ombres des bateaux',vegetation:'Berges / végétation',wake:'Sillage visuel',auto:'Alléger hors GPS'};
 let engine=null,original=null,restoreTimer=0,waterTimer=0,solarTimer=0,applying=false,terrainFailed=false,phase=0,open=false,flight=false,move=false;
 let performanceTimer=0,performanceFrame=0,slowWindows=0,lastMeasuredFps=null;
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
 const satPanel=doc.createElement('section');satPanel.id='nauticSatelliteControls';satPanel.hidden=true;
 const satTitle=doc.createElement('strong');satPanel.append(satTitle);
 const satRanges=new Map(),satButtons=new Map();
 const satLabels={pitch:['Inclinaison','Tilt','Kanteling','Inclinazione','Inclinación','Neigung'],brightness:['Luminosité','Brightness','Helderheid','Luminosità','Luminosidad','Helligkeit'],contrast:['Contraste','Contrast','Contrast','Contrasto','Contraste','Kontrast'],saturation:['Saturation','Saturation','Verzadiging','Saturazione','Saturación','Sättigung'],opacity:['Opacité satellite','Satellite opacity','Satellietdekking','Opacità satellite','Opacidad satélite','Satelliten-Deckkraft'],places:['Villes et villages','Towns and villages','Steden en dorpen','Città e villaggi','Ciudades y pueblos','Orte und Dörfer'],waterways:['Voies navigables','Waterways','Vaarwegen','Vie navigabili','Vías navegables','Wasserstraßen'],darkness:['Obscurité','Darkness','Duisternis','Oscurità','Oscuridad','Dunkelheit'],hour:['Heure UTC simulée','Simulated UTC hour','Gesimuleerde UTC-tijd','Ora UTC simulata','Hora UTC simulada','Simulierte UTC-Zeit'],lights:['Lumières simulées','Simulated lighting','Gesimuleerde verlichting','Luci simulate','Luces simuladas','Simulierte Beleuchtung']};
 const localLabel=(key)=>{const lang=root.NauticCatalog?.language?.()||'fr';return satLabels[key][lang==='es'?4:lang==='de'?5:lang==='it'?3:lang==='en'?1:lang==='nl'?2:0];};
 for(const k of ['pitch','brightness','contrast','saturation','opacity','darkness','hour']){
  const row=doc.createElement('label');row.className='nautic-scene-row nautic-satellite-range';const name=doc.createElement('span'),range=doc.createElement('input'),out=doc.createElement('output');
  range.type='range';range.id='nauticSatellite'+k[0].toUpperCase()+k.slice(1);range.min=['opacity','pitch','darkness','hour'].includes(k)?0:-100;range.max=k==='pitch'?80:k==='darkness'?90:k==='hour'?24:100;range.step=k==='hour'?.5:5;range.value=k==='pitch'?0:satelliteSettings[k];out.textContent=range.value+(k==='pitch'?'°':k==='hour'?' h':' %');
  range.oninput=()=>{const v=Number(range.value);out.textContent=v+(k==='pitch'?'°':k==='hour'?' h':' %');if(k==='pitch')root.nauticSetChartPitch?.(v);else{satelliteSettings[k]=v;if(k==='hour'){satelliteSettings.solarMode='manual';solarMode.value='manual';}refreshSatellite();}};if(k==='pitch')range.onchange=()=>root.nauticSetChartPitch?.(Number(range.value),true);row.append(name,range,out);satPanel.append(row);satRanges.set(k,{range,out,name});
 }
 for(const k of ['places','waterways','lights']){const row=doc.createElement('div');row.className='nautic-scene-row';const b=doc.createElement('button');b.type='button';b.id='nauticSatellite'+k[0].toUpperCase()+k.slice(1);b.setAttribute('aria-pressed','true');b.onclick=()=>{if(k==='places'&&root.NauticChartLayers){root.NauticChartLayers.set('names',!root.NauticChartLayers.enabled('names'));syncSatControls();return;}satelliteSettings[k]=!satelliteSettings[k];b.setAttribute('aria-pressed',String(satelliteSettings[k]));refreshSatellite();};row.append(b);satPanel.append(row);satButtons.set(k,b);}
 function optionSelect(id,values){const l=doc.createElement('label');l.className='nautic-scene-row nautic-satellite-range';const name=doc.createElement('span'),select=doc.createElement('select');select.id=id;for(const v of values){const o=doc.createElement('option');o.value=v;l.append(name,select);select.append(o);}satPanel.insertBefore(l,satPanel.children[1]||null);return {name,select};}
 const providerUI=optionSelect('nauticSatelliteProvider',['auto','ign','esri','raw']),solarUI=optionSelect('nauticSatelliteSolarMode',['auto','manual','day']),solarMode=solarUI.select;
 const sourceStatus=doc.createElement('small');sourceStatus.id='nauticSatelliteSourceStatus';satPanel.append(sourceStatus);
 providerUI.select.onchange=()=>{satelliteSettings.provider=providerUI.select.value;const view=satelliteViews.get(engine);if(view)view.retryAt=0;syncSatControls();refreshSatellite();};
 solarUI.select.onchange=()=>{satelliteSettings.solarMode=solarUI.select.value;refreshSatellite();};
 function refreshSatellite(notify=true){
  if(!engine||!satelliteViews.has(engine))return;
  safe(()=>applySatellite(engine));const view=satelliteViews.get(engine),source=view.provider==='ign'?'IGN':'Esri',lang=root.NauticCatalog?.language?.()||'fr',utc=satelliteDate().toISOString().slice(11,16);
  sourceStatus.textContent=satelliteSettings.provider==='raw'?(lang==='es'?'Satélite · Esri sin correcciones':lang==='de'?'Satellit · Esri unverändert':lang==='it'?'Satellite · Esri senza correzioni':lang==='en'?'Satellite · unmodified Esri':lang==='nl'?'Satelliet · onbewerkt Esri':'Satellite · Esri sans correction'):source+(Date.now()<(view.retryAt||0)?(lang==='es'?' (reserva)':lang==='de'?' (Ersatz)':lang==='it'?' (riserva)':' (secours)'):'')+' · '+utc+' UTC · '+(view.dark>.05?(lang==='es'?'Noche / crepúsculo':lang==='de'?'Nacht / Dämmerung':lang==='it'?'Notte / crepuscolo':lang==='en'?'Night / twilight':lang==='nl'?'Nacht / schemering':'Nuit / crépuscule'):(lang==='es'?'Día':lang==='de'?'Tag':lang==='it'?'Giorno':lang==='en'?'Day':lang==='nl'?'Dag':'Jour'));
  if(notify){root.dispatchEvent(new Event('nautic-satellite-light'));engine.triggerRepaint?.();}
 }
 const satReset=doc.createElement('button');satReset.type='button';satReset.id='nauticSatelliteReset';satReset.onclick=()=>{Object.assign(satelliteSettings,satelliteDefaults);syncSatControls();refreshSatellite();};satPanel.append(satReset);panel.append(satPanel);
 function syncSatControls(){
  satPanel.hidden=!engine||!satelliteViews.has(engine);
  const lang=root.NauticCatalog?.language?.()||'fr',i=lang==='es'?4:lang==='de'?5:lang==='it'?3:lang==='en'?1:lang==='nl'?2:0;
  providerUI.name.textContent=['Source des images','Imagery source','Beeldbron','Fonte delle immagini','Fuente de imágenes','Bildquelle'][i];solarUI.name.textContent=['Jour / nuit','Day / night','Dag / nacht','Giorno / notte','Día / noche','Tag / Nacht'][i];
  const choices={auto:['Automatique','Automatic','Automatisch','Automatico','Automático','Automatisch'],ign:['IGN France','IGN France','IGN Frankrijk','IGN Francia','IGN Francia','IGN Frankreich'],esri:['Esri monde · effets','Esri worldwide · effects','Esri wereldwijd · effecten','Esri mondiale · effetti','Esri mundial · efectos','Esri weltweit · Effekte'],raw:['Satellite · Esri brut','Satellite · raw Esri','Satelliet · onbewerkt Esri','Satellite · Esri originale','Satélite · Esri original','Satellit · Esri unverändert'],manual:['Heure simulée','Simulated time','Gesimuleerde tijd','Ora simulata','Hora simulada','Simulierte Zeit'],day:['Jour forcé','Always day','Altijd dag','Sempre giorno','Siempre día','Immer Tag']};
  for(const ui of [providerUI,solarUI]){ui.select.setAttribute('aria-label',ui.name.textContent);for(const o of ui.select.options)o.textContent=choices[o.value][i];}
  providerUI.select.value=satelliteSettings.provider;solarMode.value=satelliteSettings.solarMode;const raw=satelliteSettings.provider==='raw';solarMode.disabled=raw;
  satTitle.textContent=lang==='es'?'Imágenes de satélite':lang==='de'?'Satellitenbilder':lang==='it'?'Immagini satellitari':lang==='en'?'Satellite imagery':lang==='nl'?'Satellietbeelden':'Images satellite';satReset.textContent=lang==='es'?'Restablecer imágenes':lang==='de'?'Bilder zurücksetzen':lang==='it'?'Ripristina immagini':lang==='en'?'Reset imagery':lang==='nl'?'Beeld herstellen':'Réinitialiser les images';
  for(const [k,{range,out,name}]of satRanges){name.textContent=localLabel(k);range.setAttribute('aria-label',name.textContent);range.disabled=raw&&k!=='pitch';range.value=k==='pitch'?Math.round(engine?.getPitch?.()||0):raw?satelliteDefaults[k]:satelliteSettings[k];out.textContent=range.value+(k==='pitch'?'°':k==='hour'?' h':' %');}
  for(const [k,b]of satButtons){b.textContent=localLabel(k);b.disabled=raw&&k==='lights';b.setAttribute('aria-pressed',String(raw&&k==='lights'?false:k==='places'&&root.NauticChartLayers?root.NauticChartLayers.enabled('names'):satelliteSettings[k]));}
 }
 const status=doc.createElement('small');status.id='nauticSceneStatus';status.setAttribute('role','status');panel.append(status);box.append(toggle,panel);wrap.append(box);
 function labels(){master.title=tr('Vue 3D');master.setAttribute('aria-label',master.title);toggle.textContent=tr('Palette 3D');for(const [k,b]of buttons)b.textContent=tr(captions[k]);for(const [k,r]of ranges)r.setAttribute('aria-label',tr(captions[k]));syncSatControls();}
 master.onclick=e=>{e.stopPropagation();if(s.limited){s.limit(false);slowWindows=0;lastMeasuredFps=null;apply();return;}s.set('master',!s.master);terrainFailed=false;if(!s.master){open=false;panel.hidden=true;toggle.setAttribute('aria-expanded','false');}apply();};
 toggle.onclick=()=>{if(!s.master)return;open=!open;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));if(open)syncSatControls();};labels();root.addEventListener('nautic-language-change',labels);
 const safe=fn=>{try{return fn();}catch(_){return false;}};
 const layerId=k=>'nautic-scene-'+k,dem='nautic-terrain-dem',texture='nautic-scene-wave-texture';
 const findLayer=(layers,source,type)=>layers.find(l=>l['source-layer']===source&&l.type===type&&!/^nautic[-_]/.test(l.id));
 const visible=(id,on)=>{if(engine?.getLayer(id))safe(()=>engine.setLayoutProperty(id,'visibility',on?'visible':'none'));};
 function addLayer(k,base,type,paint,extra={}){
  const lid=layerId(k);if(engine.getLayer(lid))return true;if(!base)return false;
  const l={id:lid,type,source:base.source,...(base['source-layer']?{'source-layer':base['source-layer']}:{ }),...(base.filter?{filter:base.filter}:{}),minzoom:11,layout:{visibility:'none'},paint,...extra};
  // Place effects just after the source layer (below roads and chart overlays).
  const layers=engine.getStyle().layers,i=layers.findIndex(x=>x.id===base.id),satellite=satelliteViews.get(engine),before=satellite?(satellite.buildings[0]?.id||satellite.waterways[0]?.id||satellite.places[0]?.id||layers.find(x=>x.id==='nautic-solar-night')?.id):layers[i+1]?.id;
  return safe(()=>{engine.addLayer(l,before);return true;});
 }
 function image(){
  const n=64,data=new Uint8Array(n*n*4),nocturnal=satelliteViews.get(engine)?.localDark||0;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=4*(y*n+x),v=Math.sin(y*Math.PI/8+Math.sin(x*Math.PI/16+phase)*1.5+phase),a=Math.max(0,v-.55)*115;data[i]=Math.round(204-65*nocturnal);data[i+1]=Math.round(237-45*nocturnal);data[i+2]=245;data[i+3]=Math.round(a);}
  return {width:n,height:n,data};
 }
 function waterTick(){if(!engine||!s.enabled('water')||doc.hidden)return;phase+=.3;safe(()=>engine.updateImage(texture,image()));}
 function apply(){
  if(applying)return;applying=true;
  try{
   master.setAttribute('aria-pressed',String(s.master&&!s.limited));master.textContent=s.limited?'3D · éco':'3D';master.title=s.limited?'Effets 3D suspendus ('+Math.round(lastMeasuredFps||0)+' images/s estimées). Toucher pour réessayer.':tr('Vue 3D');master.setAttribute('aria-label',master.title);box.hidden=!engine||!s.master;
   for(const [k,b]of buttons){const on=k==='auto'?s.auto:s.values[k];b.setAttribute('aria-pressed',String(on));b.dataset.suspended=String(k!=='auto'&&on&&s.suspended);}
   status.textContent=tr(s.limited?'3D et modèles allégés · fluidité mesurée faible · toucher 3D pour réessayer':s.suspended?'3D suspendue pendant le déplacement':satelliteViews.get(engine)?.failed?'Images satellite indisponibles · fond vectoriel conservé':terrainFailed?'Relief indisponible · réessayer':'Réglages temporaires');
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
   // Natural vegetation is already in the satellite image. Only the optional
   // bank outline, not painted land polygons, belongs above the photograph.
   const vegetation=s.enabled('vegetation'),paintVegetation=vegetation&&!satelliteViews.has(engine);
   if(paintVegetation)addLayer('vegetation',green,'fill',{'fill-color':'#477b43','fill-opacity':.22},{filter:['in',['coalesce',['get','class'],''],['literal',['wood','forest','grass','park','scrub']]]});
   if(vegetation)addLayer('banks',water,'line',{'line-color':'#748d65','line-width':['interpolate',['linear'],['zoom'],11,.5,16,2],'line-opacity':.65});
   visible(layerId('vegetation'),paintVegetation);visible(layerId('banks'),vegetation);
   const animatedWater=s.enabled('water')&&!root.nauticWaterOnly?.waterActive?.();
   if(animatedWater&&water){if(!engine.hasImage?.(texture))safe(()=>engine.addImage(texture,image()));addLayer('water',water,'fill',{'fill-pattern':texture,'fill-opacity':levels.water/100});if(engine.getLayer(layerId('water')))safe(()=>engine.setPaintProperty(layerId('water'),'fill-opacity',levels.water/100));if(!waterTimer)waterTimer=setInterval(waterTick,250);}
   else{clearInterval(waterTimer);waterTimer=0;}visible(layerId('water'),animatedWater);
   refreshSatellite(false);root.dispatchEvent(new Event('nautic-scene-change'));engine.triggerRepaint?.();
  }finally{applying=false;}
 }
 function motion(next){if(move===next)return;const was=s.suspended;move=next;s.motion(move||flight);if(was!==s.suspended)apply();}
 function stopPerformance(){clearInterval(performanceTimer);performanceTimer=0;if(performanceFrame)root.cancelAnimationFrame?.(performanceFrame);performanceFrame=0;slowWindows=0;}
 function watchPerformance(map){
  stopPerformance();
  if(!root.requestAnimationFrame)return;
  const eligible=()=>engine===map&&!doc.hidden&&!root.nauticStartupChartHidden&&!flight&&!move&&!map.isMoving?.()&&map.areTilesLoaded?.()!==false&&!s.limited;
  performanceTimer=setInterval(()=>{
   if(!eligible()||performanceFrame){slowWindows=0;return;}
   let first=null,last=null;const intervals=[];
   const sample=at=>{
    performanceFrame=0;if(!eligible()){slowWindows=0;return;}
    if(first===null)first=at;
    if(last!==null&&at>last)intervals.push(at-last);
    last=at;
    if(at-first<1800){performanceFrame=root.requestAnimationFrame(sample);return;}
    const measurement=frameWindow(intervals);lastMeasuredFps=measurement.fps;
    slowWindows=measurement.slow?slowWindows+1:0;
    if(slowWindows>=2){s.limit(true);apply();}
   };
   performanceFrame=root.requestAnimationFrame(sample);
  },8000);
 }
 function attach(map){
  clearTimeout(restoreTimer);clearInterval(waterTimer);clearInterval(solarTimer);waterTimer=0;engine=map;watchPerformance(map);move=false;flight=!!root.nauticFlightPriority;s.motion(flight);terrainFailed=false;
  const style=map.getStyle(),layers=JSON.parse(JSON.stringify(style.layers||[])),extrusions=layers.filter(l=>l.type==='fill-extrusion'&&!/^nautic[-_]/.test(l.id));original={layers:layers.slice(),extrusions,hadVisibleBuildings:extrusions.some(l=>l.layout?.visibility!=='none'),sky:style.sky,skySig:JSON.stringify(style.sky)};
  const control={onAdd(){const group=doc.createElement('div');group.className='maplibregl-ctrl maplibregl-ctrl-group nautic-scene-master-control';group.append(master);return group;},onRemove(){master.parentElement?.remove();}};
  if(map.addControl)map.addControl(control,'bottom-right');else wrap.append(master);
  box.hidden=!s.master;syncSatControls();if(satelliteViews.has(map)){refreshSatellite();solarTimer=setInterval(()=>{if(engine===map&&!doc.hidden)refreshSatellite();},60000);}map.on('pitchend',()=>{if(engine===map)syncSatControls();});map.on('movestart',e=>{if(map!==engine||applying||e.nauticGPS===true)return;clearTimeout(restoreTimer);motion(true);});
  map.on('moveend',e=>{if(map===engine)refreshSatellite(false);if(map!==engine||applying||e.nauticGPS===true)return;clearTimeout(restoreTimer);restoreTimer=setTimeout(()=>{if(engine===map&&!map.isMoving?.())motion(false);},260);});
  map.on('sourcedata',e=>{if(map===engine&&e.sourceId===satelliteSource&&e.isSourceLoaded&&satelliteViews.get(map)?.failed){satelliteViews.get(map).failed=false;status.textContent=tr('Réglages temporaires');}});map.on('error',e=>{if(map===engine&&satelliteViews.has(map)&&(satelliteError(map,e)||e.sourceId===ignSource)){refreshSatellite(false);if(satelliteViews.get(map)?.failed)status.textContent='Images satellite indisponibles · fond vectoriel conservé';}if(map!==engine||e.sourceId!==dem&&e.source?.id!==dem&&e.tile?.sourceId!==dem)return;terrainFailed=true;setTimeout(()=>{if(map===engine)apply();},0);});
  map.on('remove',()=>{if(map!==engine)return;stopPerformance();clearTimeout(restoreTimer);clearInterval(waterTimer);clearInterval(solarTimer);waterTimer=solarTimer=0;engine=null;original=null;box.hidden=true;syncSatControls();master.remove();move=false;flight=false;s.motion(false);doc.documentElement.classList.remove('nautic-scene-suspended','nautic-scene-shadows');});apply();
 }
 let lastPaletteMode=null;root.addEventListener('nautic-palette-mode',e=>{if(lastPaletteMode===e.detail)return;lastPaletteMode=e.detail;if(engine&&satelliteViews.has(engine))refreshSatellite(false);});
 root.addEventListener('nautic-chart-layers',()=>{if(engine&&satelliteViews.has(engine)){refreshSatellite(false);syncSatControls();}});
 root.addEventListener('nautic-water-transparency-change',()=>{if(engine&&s.master&&s.values.water)apply();});
 root.addEventListener('nauticflightpriority',()=>{const was=s.suspended;flight=!!root.nauticFlightPriority;s.motion(move||flight);if(was!==s.suspended)apply();});
 root.NauticScene3D={attach,prepareSatellite,prepareRaster,enabled:k=>s.enabled(k),suspended:()=>s.suspended,sunVector,
  satelliteLighting:map=>satelliteViews.has(map)?{time:satelliteDate().getTime(),mode:satelliteSettings.provider==='raw'||forcedSatelliteDayNight(satelliteSettings)?'day':satelliteSettings.solarMode,darkness:satelliteSettings.darkness}:null,
  imageryAttribution:map=>satelliteViews.get(map)?.provider==='ign'?'Photographies aériennes © IGN – Géoplateforme':'Imagery © Esri',
  previewDaylight:()=>{if(!engine||!satelliteViews.has(engine))return null;if(satelliteSettings.provider==='raw'||satelliteSettings.solarMode==='day')return true;const c=engine.getCenter?.();return c&&Number.isFinite(c.lat)?sunVector(satelliteDate(),c.lat,c.lng).altitude>=-.833:null;},
  previewDate:()=>engine&&satelliteViews.has(engine)&&satelliteSettings.provider!=='raw'&&satelliteSettings.solarMode==='manual'?satelliteDate():null,
  modelSun(lat,lon,course){if(!engine||!satelliteViews.has(engine))return s.enabled('sun')?sunVector(new Date(),lat,lon,course):null;const date=satelliteDate(),sun=sunVector(date,lat,lon,course),dark=darknessAt(satelliteSettings,{lat,lon});return satelliteSettings.provider==='raw'||satelliteSettings.solarMode==='day'?null:{...sun,glow:satelliteSettings.lights?dark:0};}
 };
})(typeof window!=='undefined'?window:globalThis);
