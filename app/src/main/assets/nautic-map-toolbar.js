/* Move the real chart controls, preserving their IDs, callbacks and SAV links. */
(()=>{
 const root=window,doc=document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 const bar=doc.createElement('nav');bar.id='nauticMapToolbar';bar.setAttribute('aria-label','Carte');
 const create=(id,action)=>{const b=doc.createElement('button');b.type='button';b.id=id;b.onclick=action;return b;};
 const sonar=doc.getElementById('sondeurToggle')||create('sondeurToggle',()=>{});
 // Draw the transducer and its expanding acoustic beam, independent of fonts.
 sonar.innerHTML='<svg viewBox="0 0 32 32" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h24l-4 5H8L4 5Z" fill="currentColor" fill-opacity=".26"/><path d="M13 10h6v4h-6zM13 14 5 28M19 14l8 14M10 19q6 4 12 0M8 23q8 6 16 0M6 27q10 8 20 0"/></svg>';
 sonar.setAttribute('aria-controls','nauticSondeur');sonar.setAttribute('aria-expanded','false');
 const ais=create('nauticMapAIS',()=>{if(typeof root.nauticOpenAISJournal==='function')root.nauticOpenAISJournal();else doc.getElementById('aisTrafficStatus')?.click();});
 const north=doc.getElementById('compass');
 const rotation=north?.querySelector('svg')?.style.transform||north?.style.transform||'';
 if(north){
  north.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="none" stroke="#afdce8" stroke-width="1.1"/><path d="M16 3v3M16 26v3M3 16h3M26 16h3" stroke="#e3f7fd" stroke-width="1.1"/><path d="M16 5 10 17 16 15 22 17Z" fill="#f17475" stroke="#fff" stroke-width=".7"/><path d="M16 27 10 17 16 15 22 17Z" fill="#8ad2e4" stroke="#fff" stroke-width=".7"/></svg>';
  north.querySelector('svg').style.transform=rotation;north.style.transform='';
 }
 const glyph=paths=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" stroke="#e3f7fd" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';
 const reserve=()=>{const b=doc.createElement('button');b.type='button';b.disabled=true;return b;};
 const resume=create('nauticNavigationResume',()=>{root.nauticAcknowledgeResume?.();root.nauticResumeNavigation?.();});
 const dayNight=create('nauticMapDayNight',()=>root.nauticToggleDayNight?.());
 const controls=[
  ['compass','Boussole','',north],
  ['sondeurToggle','Sonde','',sonar],
  ['nauticDestination','Destination',glyph('<path d="M25 12c0 6-9 15-9 15S7 18 7 12a9 9 0 1 1 18 0Z"/><circle cx="16" cy="12" r="3"/>'),doc.getElementById('nauticDestination')],
  ['mapLayers','Cartes',glyph('<path d="m3 8 8-4 10 4 8-4v20l-8 4-10-4-8 4ZM11 4v20M21 8v20"/>'),doc.getElementById('mapLayers')],
  ['nauticMapAIS','AIS',glyph('<path d="M5 22h22l-5 5H10ZM12 22v-6h8v6M16 16v-4M11 8a7 7 0 0 1 10 0M7 4a13 13 0 0 1 18 0"/><circle cx="16" cy="10" r="1" fill="#e3f7fd"/>'),ais],
  ['mapShops','Services',glyph('<path d="M5 14v14h22V14M3 14l3-9h20l3 9M3 14q3 6 6 0 3 6 7 0 4 6 7 0 3 6 6 0M13 28V18h6v10M8 5l-2 9M13 5l-1 9M19 5l1 9M24 5l2 9"/>'),doc.getElementById('mapShops')],
  ['nauticMapDayNight','Jour/nuit',glyph('<path d="M16 3v26M12 5l-1 3M5 8l3 2M3 16h3M5 24l3-2M12 27l-1-3M12 10a6 6 0 0 0 0 12M25 5a12 12 0 0 1-6 22 10 10 0 0 0 6-22Z"/>'),dayNight],
  ['nauticNavigationResume','Reprise',glyph('<path d="M26 11A11 11 0 1 0 26 23M26 5v6h-6"/><path d="m16 9 5 13-5-3-5 3Z"/>'),resume]
 ];
 const labels=[];
 for(const [id,name,symbol,button] of controls){
  if(!button)continue;
  const slot=doc.createElement('div');slot.className='chart-toolbar-slot';
  const label=doc.createElement('small');label.className='chart-toolbar-caption';label.setAttribute('aria-hidden','true');
  button.classList.add('chart-toolbar-button');if(symbol)button.style.setProperty('--chart-icon-image','url("data:image/svg+xml,'+encodeURIComponent(symbol)+'")');
  slot.append(button,label);bar.append(slot);
  slot.addEventListener('click',e=>{if(!button.disabled&&!button.hidden&&!button.contains(e.target)&&!e.target.closest('.nautic-object-tag'))button.click();});
  labels.push({button,label,name,id});
 }
 wrap.insertBefore(bar,wrap.firstChild);wrap.classList.add('nautic-chart-toolbar');
 // Native scheduled measurement stays independent of the display/demo switch.
 const dailyLabel=doc.createElement('small');dailyLabel.id='dailySonarProgress';dailyLabel.hidden=true;
 dailyLabel.setAttribute('role','status');dailyLabel.setAttribute('aria-live','polite');
 sonar.parentElement?.append(dailyLabel);sonar.setAttribute('aria-describedby',dailyLabel.id);
 let wasDailyActive=false,resultUntil=0;
 const updateDaily=()=>{
  let active=false,detail='',measured=0;
  try{
   active=root.NauticAndroid?.dailyWaterActive?.()===true;
   detail=root.NauticAndroid?.dailyWaterStatus?.()||'';
   measured=root.NauticAndroid?.dailyWaterMeasuredSeconds?.()||0;
  }catch(_){}
  if(wasDailyActive&&!active)resultUntil=detail?Date.now()+60000:0;
  if(active)resultUntil=0;
  wasDailyActive=active;
  sonar.classList.toggle('daily-sonar-active',active);
  const recent=!active&&Date.now()<resultUntil&&!!detail;
  dailyLabel.hidden=!active&&!recent;
  dailyLabel.dataset.result=recent?'true':'false';
  const tx=value=>root.NauticCatalog?.uiText(value)||value;
  const message=active?tx('Relevé quotidien en cours')+(detail&&detail!=='Relevé quotidien en cours'?' · '+tx(detail):'')+(measured?' · '+measured+'/30 s':''):recent?tx(detail):'';
  if(dailyLabel.textContent!==message)dailyLabel.textContent=message;
  dailyLabel.title=message;
 };
 if(typeof root.NauticAndroid?.dailyWaterActive==='function'){
  updateDaily();root.setInterval(updateDaily,1000);doc.addEventListener('visibilitychange',updateDaily);
 }

 const tr=fr=>root.NauticCatalog?.uiText(fr)??fr;
 // The quick switches are display gates, not changes to the detailed navigation
 // preferences. In particular, hiding a sounder alert never stops the sounder.
 const layersKey='nautic-map-quick-layers',layerKeys=['works','alerts','names','shops','transports','other'];
 let saved={};try{saved=JSON.parse(root.NauticAndroid?.readSetting?.(layersKey)||root.localStorage.getItem(layersKey)||'{}')||{};}catch(_){}
 // A new miscellaneous POI group must start hidden, including upgrades from 0.4.468.
 const enabled=Object.fromEntries(layerKeys.map(key=>[key,key==='other'?saved[key]===true:saved[key]!==false]));
 const originalStyles=new WeakMap();
 const commercial=['shop','shops','retail','shopping','commercial','marketplace','supermarket','convenience','grocery','greengrocer','deli','bakery','pastry','butcher','seafood','cheese','department_store','mall','clothes','clothing','shoes','fashion','beauty','hairdresser','florist','gift','books','electronics','hardware','furniture','alcohol_shop','wine','beverages','kiosk','restaurant','fast_food','food_court','cafe','bar','pub','ice_cream'];
 const membership=(keys,values)=>['any',...keys.map(key=>['in',['coalesce',['get',key],''],['literal',values]])];
 const merchant=membership(['class','subclass','shop','amenity'],commercial);
 const parking=membership(['class','subclass','amenity','landuse','building','service'],['parking','parking_entrance','parking_space','parking_garage','parking_aisle','bicycle_parking','motorcycle_parking','park_and_ride']);
 // Land and public transport only: nautical ferries, routes and Nautic overlays stay visible.
 const transport=membership(['class','subclass','railway','public_transport','amenity','aerialway'],['rail','railway','railway_station','train','train_station','transit','light_rail','subway','subway_entrance','tram','tram_stop','monorail','narrow_gauge','funicular','bus','bus_stop','bus_station','busway','public_transport','platform','stop_position','cable_car','gondola','aerialway','airport','aerodrome']);
 // Normalize old OpenMapTiles filters before combining them with expressions.
 function expression(filter){
  if(!Array.isArray(filter))return filter;
  const [op,key,...rest]=filter,property=key==='$type'?['geometry-type']:key==='$id'?['id']:['get',key];
  if(['all','any','none'].includes(op)){const list=filter.slice(1).map(expression);return op==='none'?['!',['any',...list]]:[op,...list];}
  if(typeof key==='string'&&['==','!=','<','<=','>','>='].includes(op))return [op,property,...rest];
  if(typeof key==='string'&&['in','!in'].includes(op)){const item=['in',property,['literal',rest]];return op==='!in'?['!',item]:item;}
  if(op==='!has'&&typeof key==='string')return ['!',['has',key]];
  return filter;
 }
 // The original style belongs to each MapLibre engine. Always rebuild the
 // filter from that original rather than stacking filters from earlier clicks.
 const token=(value,words)=>new RegExp('(^|[-_])(?:'+words+')(?:$|[-_])','i').test(value);
 function apply(engine){
  if(!engine?.getStyle||!engine.setLayoutProperty||!engine.setFilter)return;
  if(engine.getLayer?.('nautic-raster-seamarks'))engine.setLayoutProperty('nautic-raster-seamarks','visibility',enabled.works?'visible':'none');
  let records=originalStyles.get(engine);if(!records){records=new Map();originalStyles.set(engine,records);}
  for(const layer of engine.getStyle()?.layers||[]){
   if(/^nautic[-_]/i.test(layer.id))continue;
   const source=String(layer['source-layer']||''),id=layer.id,symbol=layer.type==='symbol';
   const poi=token(source,'poi|shop|retail|commerce')||token(id,'poi|shop|shops|retail|commerce')||((symbol||layer.type==='circle')&&(token(source,'point[-_]of[-_]interest|amenity|tourism')||token(id,'point[-_]of[-_]interest|amenity|tourism')));
   const dedicatedShop=token(source,'shop|retail|commerce')||token(id,'shop|shops|shopping|retail|commerce|bakery|supermarket|restaurant|grocery');
   const dedicatedParking=token(source,'parking')||token(id,'parking|parking_entrance|parking_space|parking_aisle|park_and_ride');
   const parkingScope=poi||dedicatedParking||(['fill','fill-extrusion'].includes(layer.type)&&['landuse','landcover','building','transportation'].includes(source));
   const streetLabels=symbol&&(source==='transportation_name'||token(source,'road_name|street_name|highway_name')||token(id,'highway[-_]name|street[-_]name|road[-_]name|highway[-_]ref|road[-_]shield|highway[-_]shield'));
   const dedicatedTransit=source==='aerodrome_label'||source==='aeroway'||token(source,'railway|transit|public_transport')||token(id,'rail|railway|transit|tram|subway|bus|cablecar|cable_car|airport|aerodrome');
   const transportScope=dedicatedTransit||poi||['transportation','transportation_name','landuse'].includes(source);
   let record=records.get(id);
   if(!record){record={text:layer.layout?.['text-field'],opacity:layer.paint?.['text-opacity'],filter:layer.filter,signature:'[]',namesOff:false};records.set(id,record);}
   // A road name may have an icon/shield as well as a text-field. Excluding
   // every feature in its label layer removes both, without touching roads.
   const blocks=[];
   if(parkingScope)blocks.push(dedicatedParking?['literal',false]:['!',parking]);
   if(!enabled.shops&&(poi||dedicatedShop))blocks.push(dedicatedShop?['literal',false]:['!',merchant]);
   if(!enabled.transports&&transportScope)blocks.push(dedicatedTransit?['literal',false]:['!',transport]);
   // Shared POI layers contain arbitrary categories (bins, hotels, banks,
   // churches, schools, etc.). When miscellaneous POIs are off, admit ONLY
   // members of groups the user has left on, even if a future tag is unknown.
   if(poi&&!dedicatedShop&&!dedicatedTransit&&!enabled.other){
    const visible=[...(enabled.shops?[merchant]:[]),...(enabled.transports?[transport]:[])];
    blocks.push(visible.length?['any',...visible]:['literal',false]);
   }
   if(!enabled.names&&(streetLabels||symbol&&source==='place'))blocks.push(['literal',false]);
   const signature=JSON.stringify(blocks);
   if(signature!==record.signature){
    const filters=[...(record.filter?[expression(record.filter)]:[]),...blocks];
    try{engine.setFilter(id,blocks.length?(filters.length===1?filters[0]:['all',...filters]):record.filter??null);record.signature=signature;}catch(_){}
   }
   // Text opacity backs up the layout change so cached glyphs cannot survive.
   // Preserve unrelated symbol pictograms and the independent commerce layer.
   if(symbol&&(!poi||streetLabels)&&record.text!==undefined&&record.namesOff===enabled.names){
    let changed=false;
    try{engine.setLayoutProperty(id,'text-field',enabled.names?record.text:'');changed=true;}catch(_){}
    try{if(engine.setPaintProperty){engine.setPaintProperty(id,'text-opacity',enabled.names?(record.opacity??1):0);changed=true;}}catch(_){}
    if(changed)record.namesOff=!enabled.names;
   }
  }
 }
 const lower=doc.createElement('nav');lower.id='nauticMapLowerToolbar';lower.hidden=true;
 const colors=['#255b81','#a15149','#74623c','#247768','#714c77','#426b3e','#49657f','#665c80'];
 const quick=[
  ['works','mapQuickWorks','Ouvrages et panneaux fluviaux',glyph('<path d="M3 8h26M5 8v14m22-14v14M5 12l11 8 11-8M3 26q4-3 8 0t8 0t10 0"/><path d="M16 3v6"/>')],
  ['alerts','mapQuickSounderAlerts','Points d’alerte du sondeur',glyph('<path d="M4 5h24M16 5v4M7 25l9-15 9 15zM16 16v4"/><circle cx="16" cy="23" r=".7"/>')],
  ['names','mapQuickNames','Noms et lieux',glyph('<path d="M14 4h16v13H19l-5 5v-5M18 8h8M18 12h5M10 6a6 6 0 0 0-7 6c0 5 7 11 7 11s7-6 7-11"/><circle cx="10" cy="12" r="2"/>')],
  ['shops','mapQuickShops','Commerces',glyph('<path d="M2 5h5l4 15h15l4-11H8M10 24h17"/><circle cx="13" cy="27" r="2"/><circle cx="25" cy="27" r="2"/>')],
  ['transports','mapQuickTransports','Trains et transports',glyph('<rect x="7" y="3" width="18" height="22" rx="4"/><path d="M7 16h18M16 3v13M10 25l-4 5m16-5 4 5M10 29h12"/><circle cx="11" cy="21" r="1"/><circle cx="21" cy="21" r="1"/>')],
  ['other','mapQuickOtherPOI','Autres points d’intérêt',glyph('<path d="M25 11c0 6-9 16-9 16S7 17 7 11a9 9 0 0 1 18 0Z"/><circle cx="16" cy="11" r="2"/><path d="M4 28h24"/>')],
  [null,'mapQuickPitchUp','Augmenter l’inclinaison',glyph('<path d="M3 25 29 18M6 17 26 11M20 3v10M15 8h10"/>'),5],
  [null,'mapQuickPitchDown','Diminuer l’inclinaison',glyph('<path d="M3 25 29 18M6 17 26 11M15 8h10"/>'),-5]
 ];
 function syncQuick(){
  for(const entry of quick){if(!entry||!entry[0])continue;const [key,id]=entry;const b=doc.getElementById(id);if(b){b.setAttribute('aria-pressed',String(enabled[key]));b.disabled=['names','shops','transports','other'].includes(key)&&['classic','none'].includes(wrap.dataset.nauticQuickChart);}wrap.classList.toggle('nautic-hide-'+key,!enabled[key]);}
 }
 root.NauticChartLayers={enabled:key=>enabled[key]!==false,apply,set(key,value){
  if(!layerKeys.includes(key))return;
  enabled[key]=value===true;
  try{root.localStorage.setItem(layersKey,JSON.stringify(enabled));root.NauticAndroid?.writeSetting?.(layersKey,JSON.stringify(enabled));}catch(_){}
  syncQuick();root.dispatchEvent(new CustomEvent('nautic-chart-layers',{detail:key}));
 }};
 for(const [i,color] of colors.entries()){
  const entry=quick[i],b=entry?create(entry[1],()=>entry[4]?root.nauticAdjustMapPitch?.(entry[4]):root.NauticChartLayers.set(entry[0],!enabled[entry[0]])):reserve();
  b.style.setProperty('--lower-slot-color',color);
  if(entry)b.innerHTML=entry[3];else b.textContent='+';
  lower.append(b);
 }
 wrap.after(lower);
 // Permanent toolbar: old false preferences cannot hide it after an update.
 function showLower(){lower.hidden=false;wrap.classList.add('nautic-lower-toolbar-visible');doc.getElementById('app')?.classList.add('nautic-lower-toolbar-active');}
 root.nauticLowerToolbarEnabled=()=>true;
 root.nauticSetLowerToolbar=()=>{showLower();height();};
 showLower();syncQuick();
 root.dispatchEvent(new CustomEvent('nautic-chart-layers',{detail:'all'}));
 function language(){lower.setAttribute('aria-label',root.NauticCatalog?.text('mapLowerToolbar','name')||'Menu inférieur de la carte');[...lower.children].forEach((b,i)=>{const entry=quick[i];const name=entry?(root.NauticCatalog?.text(entry[1],'name')||entry[2]):tr('En attente')+' '+(i+1);b.title=name;b.setAttribute('aria-label',name);});bar.setAttribute('aria-label',tr('Carte'));for(const {button,label,name,id} of labels){label.textContent=tr(id==='nauticMapDayNight'?({'auto':'Auto','liberty':'Jour','dark':'Nuit'}[root.nauticDayNightMode?.()]||name):id==='sondeurToggle'&&root.nauticSondeurSourceMode?.()==='demo'?'Démo':name);if(id==='nauticMapDayNight'){button.title=tr('Jour/nuit')+' · '+label.textContent;button.setAttribute('aria-label',button.title);}if(id==='nauticNavigationResume'){button.title=root.NauticCatalog?.text(id,'name')||tr('Reprise');button.setAttribute('aria-label',button.title);}else if(id==='sondeurToggle'){button.setAttribute('aria-label',root.nauticSondeurSourceMode?.()==='demo'?tr('Démonstration sans sonde'):tr('Sonde'));}else if(!id||id==='nauticMapAIS')button.setAttribute('aria-label',tr(name));}}
 function sync(){sonar.hidden=false;sonar.disabled=root.nauticSondeurEnabled===false;sonar.setAttribute('aria-expanded',String(wrap.classList.contains('sondeur-deployed')));language();}
 function height(){const h=bar.offsetHeight;if(h>0){wrap.style.setProperty('--sondeur-toolbar-height',h+'px');const half=Math.round(h/2)+'px';wrap.style.setProperty('--nautic-lower-toolbar-height',half);lower.style.setProperty('--nautic-lower-toolbar-height',half);}}
 root.addEventListener('nautic-sondeur-menu',sync);root.addEventListener('nautic-language-change',language);
 root.addEventListener('nautic-palette-mode',language);
 root.addEventListener('nautic-chart-mode',syncQuick);
 root.addEventListener('resize',height);if(typeof ResizeObserver==='function')new ResizeObserver(height).observe(bar);
 // Keep chart readouts in a shared bottom stack instead of separately competing for space.
 const readouts=doc.createElement('div');readouts.id='nauticMapReadouts';
 for(const id of ['nauticCompassSource','bakerySearchStatus','nauticTidalStatus','nauticCoastalTide','aisTrafficStatus','nauticPkStatus','mapGps']){
  const el=doc.getElementById(id);if(el)readouts.append(el);
 }
 wrap.append(readouts);
 const readoutHeight=()=>wrap.style.setProperty('--nautic-readout-height',readouts.offsetHeight+'px');
 if(typeof ResizeObserver==='function')new ResizeObserver(readoutHeight).observe(readouts);
 root.addEventListener('resize',readoutHeight);readoutHeight();
 language();sync();height();
})();
