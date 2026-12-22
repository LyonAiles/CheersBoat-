/* Move the real chart controls, preserving their IDs, callbacks and SAV links. */
(()=>{
 const root=window,doc=document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 const bar=doc.createElement('nav');bar.id='nauticMapToolbar';bar.setAttribute('aria-label','Carte');
 const create=(id,action)=>{const b=doc.createElement('button');b.type='button';b.id=id;b.onclick=action;return b;};
 const sonar=create('nauticSonarMenu',()=>root.nauticSondeurMenu?.(!root.nauticSondeurMenu?.()));
 // Draw the transducer and its expanding acoustic beam, independent of fonts.
 sonar.innerHTML='<svg viewBox="0 0 32 32" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h24l-4 5H8L4 5Z" fill="currentColor" fill-opacity=".26"/><path d="M13 10h6v4h-6zM13 14 5 28M19 14l8 14M10 19q6 4 12 0M8 23q8 6 16 0M6 27q10 8 20 0"/></svg>';
 const realSonde=doc.getElementById('sondeurToggle');
 if(realSonde)realSonde.style.setProperty('--sonde-icon','url("data:image/svg+xml,'+encodeURIComponent(sonar.innerHTML.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replaceAll('currentColor','#e3f7fd'))+'")');
 sonar.setAttribute('aria-controls','nauticSondeur');sonar.setAttribute('aria-expanded','false');
 const ais=create('nauticMapAIS',()=>doc.getElementById('aisTrafficStatus')?.click());
 const north=doc.getElementById('compass');
 const rotation=north?.querySelector('svg')?.style.transform||north?.style.transform||'';
 if(north){
  north.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="none" stroke="#afdce8" stroke-width="1.1"/><path d="M16 3v3M16 26v3M3 16h3M26 16h3" stroke="#e3f7fd" stroke-width="1.1"/><path d="M16 5 10 17 16 15 22 17Z" fill="#f17475" stroke="#fff" stroke-width=".7"/><path d="M16 27 10 17 16 15 22 17Z" fill="#8ad2e4" stroke="#fff" stroke-width=".7"/></svg>';
  north.querySelector('svg').style.transform=rotation;north.style.transform='';
 }
 const glyph=paths=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" stroke="#e3f7fd" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';
 const reserve=()=>{const b=doc.createElement('button');b.type='button';b.disabled=true;return b;};
 const spare=glyph('<rect x="5" y="5" width="22" height="22" rx="4" stroke-dasharray="3 3"/><path d="M12 16h8M16 12v8"/>');
 const dayNight=create('nauticMapDayNight',()=>root.nauticToggleDayNight?.());
 const controls=[
  ['compass','Boussole','',north],
  ['nauticSonarMenu','Sonde','',sonar],
  ['nauticDestination','Destination',glyph('<path d="M25 12c0 6-9 15-9 15S7 18 7 12a9 9 0 1 1 18 0Z"/><circle cx="16" cy="12" r="3"/>'),doc.getElementById('nauticDestination')],
  ['mapLayers','Cartes',glyph('<path d="m3 8 8-4 10 4 8-4v20l-8 4-10-4-8 4ZM11 4v20M21 8v20"/>'),doc.getElementById('mapLayers')],
  ['nauticMapAIS','AIS',glyph('<path d="M5 22h22l-5 5H10ZM12 22v-6h8v6M16 16v-4M11 8a7 7 0 0 1 10 0M7 4a13 13 0 0 1 18 0"/><circle cx="16" cy="10" r="1" fill="#e3f7fd"/>'),ais],
  ['mapShops','Services',glyph('<path d="M5 14v14h22V14M3 14l3-9h20l3 9M3 14q3 6 6 0 3 6 7 0 4 6 7 0 3 6 6 0M13 28V18h6v10M8 5l-2 9M13 5l-1 9M19 5l1 9M24 5l2 9"/>'),doc.getElementById('mapShops')],
  ['nauticMapDayNight','Jour/nuit',glyph('<path d="M16 3v26M12 5l-1 3M5 8l3 2M3 16h3M5 24l3-2M12 27l-1-3M12 10a6 6 0 0 0 0 12M25 5a12 12 0 0 1-6 22 10 10 0 0 0 6-22Z"/>'),dayNight],
  ['', 'En attente',spare,reserve()]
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
 const tr=fr=>root.NauticCatalog?.uiText(fr)??fr;
 // The lower row shares the map's grid track but occupies its own space.
 // Reserved buttons are deliberately inert until a future function is assigned.
 const lower=doc.createElement('nav');lower.id='nauticMapLowerToolbar';lower.hidden=true;
 const colors=['#255b81','#247768','#74623c','#714c77','#815450','#426b3e','#49657f','#665c80'];
 for(const [i,color] of colors.entries()){
  const b=reserve();b.style.setProperty('--lower-slot-color',color);
  b.textContent='+';b.setAttribute('aria-label',tr('En attente')+' '+(i+1));lower.append(b);
 }
 wrap.after(lower);
 const prefKey='nautic-map-lower-toolbar';
 let lowerEnabled=false;try{lowerEnabled=(root.NauticAndroid?.readSetting?.(prefKey)||root.localStorage.getItem(prefKey))==='true';}catch(_){}
 function showLower(){lower.hidden=!lowerEnabled;wrap.classList.toggle('nautic-lower-toolbar-visible',lowerEnabled);}
 root.nauticLowerToolbarEnabled=()=>lowerEnabled;
 root.nauticSetLowerToolbar=value=>{lowerEnabled=value===true;try{root.localStorage.setItem(prefKey,String(lowerEnabled));root.NauticAndroid?.writeSetting?.(prefKey,String(lowerEnabled));}catch(_){}showLower();height();};
 showLower();
 function language(){lower.setAttribute('aria-label',root.NauticCatalog?.text('mapLowerToolbar','name')||'Menu inférieur de la carte');[...lower.children].forEach((b,i)=>b.setAttribute('aria-label',tr('En attente')+' '+(i+1)));bar.setAttribute('aria-label',tr('Carte'));for(const {button,label,name,id} of labels){label.textContent=tr(id==='nauticMapDayNight'?({'auto':'Auto','liberty':'Jour','dark':'Nuit'}[root.nauticDayNightMode?.()]||name):name);if(id==='nauticMapDayNight'){button.title=tr('Jour/nuit')+' · '+label.textContent;button.setAttribute('aria-label',button.title);}if(!id||id==='nauticSonarMenu'||id==='nauticMapAIS')button.setAttribute('aria-label',tr(name));}}
 function sync(){sonar.hidden=root.nauticSondeurEnabled===false;sonar.setAttribute('aria-expanded',String(root.nauticSondeurMenu?.()===true));}
 function height(){const h=bar.offsetHeight;if(h>0){wrap.style.setProperty('--sondeur-toolbar-height',h+'px');const half=Math.round(h/2)+'px';wrap.style.setProperty('--nautic-lower-toolbar-height',half);lower.style.setProperty('--nautic-lower-toolbar-height',half);}}
 root.addEventListener('nautic-sondeur-menu',sync);root.addEventListener('nautic-language-change',language);
 root.addEventListener('nautic-palette-mode',language);
 root.addEventListener('resize',height);if(typeof ResizeObserver==='function')new ResizeObserver(height).observe(bar);
 // Keep chart readouts in a shared bottom stack instead of separately competing for space.
 const readouts=doc.createElement('div');readouts.id='nauticMapReadouts';
 for(const id of ['nauticTidalStatus','aisTrafficStatus','mapGps']){
  const el=doc.getElementById(id);if(el)readouts.append(el);
 }
 wrap.append(readouts);
 language();sync();height();
})();
