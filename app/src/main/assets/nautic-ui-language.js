/* Local, reviewed UI strings. No external translation and no mutation of user data.
   Object names and their help remain in NauticCatalog. This lexicon covers
   the actual shorter labels, menu sentences and live status prefixes. */
(function(root){
 const catalog=root.NauticCatalog,doc=root.document;if(!catalog||!doc)return;

 // Catalogue translations fill the unambiguous exact object names, explicit UI
 // entries override them when an actual button or field uses a different label.
 const dictionaries=Object.fromEntries(Object.keys(catalog.languages).filter(lang=>lang!=='fr').map(lang=>[lang,new Map()]));
 for(const row of catalog.records)for(const [lang,map] of Object.entries(dictionaries)){const fr=row.translations.fr?.name,translated=row.translations[lang]?.name;if(fr&&translated)map.set(fr.trim(),translated.trim());}
 for(const row of catalog.uiRecords||[])for(const [lang,map] of Object.entries(dictionaries)){const fr=row.translations.fr,translated=row.translations[lang];if(fr&&translated)map.set(fr.trim(),translated.trim());}
 // Added chart information is switchable; printed raster labels are not.
 const rasterStrings=[
  ['Les boutons inférieurs commandent les informations ajoutées ; les inscriptions imprimées dans les fonds classiques restent visibles.','Lower buttons control added information; labels printed into classic backgrounds remain visible.','De onderste knoppen regelen de toegevoegde informatie; labels in klassieke kaartbeelden blijven zichtbaar.','I pulsanti inferiori controllano le informazioni aggiunte; le scritte incorporate nelle mappe classiche restano visibili.','Los botones inferiores controlan la información añadida; los rótulos impresos en los mapas clásicos siguen visibles.','Die unteren Tasten steuern zusätzliche Informationen; fest in klassische Kartenbilder eingebundene Beschriftungen bleiben sichtbar.'],
  ['Fond de carte indisponible · fond vectoriel conservé','Chart background unavailable · vector map retained','Kaartachtergrond niet beschikbaar · vectorkaart behouden','Sfondo cartografico non disponibile · mappa vettoriale mantenuta','Fondo de mapa no disponible · se conserva el mapa vectorial','Kartenhintergrund nicht verfügbar · Vektorkarte bleibt erhalten']
 ];
 for(const [fr,...values] of rasterStrings)for(const [i,lang] of ['en','nl','it','es','de'].entries())dictionaries[lang]?.set(fr,values[i]);
 const compassStrings=[
  ['Cap GPS · déplacement','GPS course · moving','GPS-koers · onderweg','Rotta GPS · in movimento','Rumbo GPS · en movimiento','GPS-Kurs · in Bewegung'],
  ['Capteur magnétique indisponible','Magnetic sensor unavailable','Magnetische sensor niet beschikbaar','Sensore magnetico non disponibile','Sensor magnético no disponible','Magnetsensor nicht verfügbar'],
  ['Capteur magnétique non fiable','Magnetic sensor unreliable','Magnetische sensor onbetrouwbaar','Sensore magnetico inaffidabile','Sensor magnético no fiable','Magnetsensor unzuverlässig'],
  ['Capteur magnétique sans réponse','Magnetic sensor not responding','Magnetische sensor reageert niet','Sensore magnetico senza risposta','Sensor magnético sin respuesta','Magnetsensor antwortet nicht'],
  ['Recherche du capteur magnétique','Searching for magnetic sensor','Magnetische sensor zoeken','Ricerca del sensore magnetico','Buscando sensor magnético','Magnetsensor wird gesucht']
 ];
 for(const [fr,...values] of compassStrings)for(const [i,lang] of ['en','nl','it','es','de'].entries())dictionaries[lang]?.set(fr,values[i]);
 const templates=(catalog.uiPatterns||[]).map(row=>({...row,regex:new RegExp(row.pattern,row.flags)}));
 const tr=(fr,en,nl)=>{const translated=catalog.uiText?.(fr);return translated&&translated!==fr?translated:catalog.language()==='en'?en:catalog.language()==='nl'?nl:fr;};
 function translate(value,lang=catalog.language(),context=''){
  if(!dictionaries[lang]||typeof value!=='string'||!value.trim())return value;
  const lead=value.match(/^\s*/)[0],tail=value.match(/\s*$/)[0];const body=value.trim();
  const map=dictionaries[lang];
  let converted=map.get(body);
  if(converted===undefined&&body.endsWith(' :')){const base=body.slice(0,-2);const label=map.get(base);if(label!==undefined)converted=label+' :';}
  if(converted===undefined){
   let result=body;
   for(const row of templates)if((row.context===context||row.context==='*')&&typeof row.translations[lang]==='string')result=result.replace(row.regex,row.translations[lang]);
   if(result!==body)converted=result;
  }
  let result=converted===undefined?value:lead+converted+tail;
  if(lang==='en'&&root.NauticUnits){
   if(context==='weatherTime')result=result.replace(/(Wind\s+)(\d+(?:[.,]\d+)?)(?=\s*·)/,(_,prefix,n)=>prefix+Math.round(root.NauticUnits.value(Number(n.replace(',','.')),'km/h',true)));
   if(['weatherTime','weatherLabel','aisTrafficStatus','mapGps','connection'].includes(context))result=root.NauticUnits.text(result,true);
  }
  return result;
 }
 const source=new WeakMap(),attrs=new WeakMap();
 // Live readouts are rendered directly in the requested language. Their
 // French source is kept separately so the observer never has to replace
 // a freshly written French frame 50 ms later.
 function setReadout(target,value){
  if(!target)return;
  const original=String(value),el=target.nodeType===3?target.parentElement:target;
  if(!el)return;
  let node=target.nodeType===3?target:el.childNodes.length===1&&el.firstChild.nodeType===3?el.firstChild:null;
  const next=translate(original,catalog.language(),el.id);
  if(!node){el.textContent=next;node=el.firstChild;if(!node)return;}
  source.set(node,{original,last:next});
  if(node.data!==next)node.data=next;
 }

 function textNode(node){
  const parent=node.parentElement;if(!parent||parent.closest('script,style,textarea,input,svg,canvas,[contenteditable],td:not([data-i18n]),[data-no-i18n],#settingLanguage,[data-work],[data-sign],#aisDetailFields,#aisDetailList,#savedRoutesList,#settingNetworkReport'))return;
  // Only short UI captions / known dynamic readouts; user names and form
  // values are not interpreted as translatable prose.
  const standard=parent.closest('title,button,[role=button],label,option,summary,h1,h2,h3,h4,th,p,small,strong,output,legend,dt,[data-i18n],#connection,#mapFallback,#mapGps,#windDirection,#weatherTime,#weatherLabel,#aisTrafficStatus,#nauticTidalStatus,#trematageState,#nauticDestination,#sondeurTitle,#sonarPhoneStatus,#settingAisTrafficState');
  // Match reviewed captions in UI containers; never translate arbitrary
  // free text or values. Previously translated nodes must be reversible.
  if(!standard&&(!parent.matches('div,span,li,dd,a')||!parent.closest('#dialog,#sonarDeviceDialog,#nauticWeatherPopup,.leaflet-popup-content,.maplibregl-popup-content,#app .layout > .left,#app .gauges,#app .layout > .right,#nauticEditBanner,#missionGuidance,#mapWrap > :not(#map):not(#nauticVectorMap)')||!source.has(node)&&!Object.values(dictionaries).some(map=>map.has(node.data.trim()))))return;
  const prev=source.get(node);const original=prev&&node.data===prev.last?prev.original:node.data;
  const next=translate(original,catalog.language(),parent.closest('[data-i18n-context]')?.dataset.i18nContext||parent.id);
  if(next!==node.data){source.set(node,{original,last:next});node.data=next;}
 }
 function attrNode(el){
  if(el.nodeType!==1)return;
  for(const name of ['title','aria-label','placeholder']){
   const value=el.getAttribute(name);if(!value)continue;
   const history=attrs.get(el)||{},prev=history[name];
   const original=prev&&value===prev.last?prev.original:value;
   let next=translate(original,catalog.language(),el.id);
   // Stable dashboard icon labels are translated using their registered object.
   if(next===original&&catalog.language()!=='fr'&&name!=='placeholder'&&el.id&&catalog.lookup(el.id)&&el.closest('#app')&&!el.closest('#mapWrap')){
    next=catalog.text(el.id)||original;
   }
   if(next!==value){history[name]={original,last:next};attrs.set(el,history);el.setAttribute(name,next);}
  }
 }
 function scan(node){
  if(node.nodeType===3){textNode(node);return;}
  if(node.nodeType!==1)return;
  if(node.matches('script,style,textarea,canvas,.nautic-ais-popup,[contenteditable],td:not([data-i18n]),[data-no-i18n],#settingLanguage,[data-work],[data-sign],#aisDetailFields,#aisDetailList,#savedRoutesList,#settingNetworkReport'))return;
  attrNode(node);if(node.matches('svg'))return;
  for(const child of node.childNodes)scan(child);
 }
 // Observe only the UI that contains labels, never the entire body or chart.
 const selector='head > title,#nauticEditBanner,#missionGuidance,#bakerySearchStatus,#app header #nauticHeaderControls,#app footer,#nauticMapToolbar,#nauticMapReadouts,#mapWrap > button,#mapWrap > [role=button],#mapWrap > .mapWidget,#mapWrap > #nauticDestinationStatus,.leaflet-popup-content,.maplibregl-popup-content,#app .layout > .left,#app .gauges,#app .layout > .right,#connection,#mapFallback,#mapGps,#windDirection,#nauticDestination,#aisTrafficStatus,#nauticTidalStatus,#nauticTidalArrows,#nauticWaterwayStatus,.sondeur-tools,#sondeurSettings,.sondeur-replay,#dialog,#sonarDeviceDialog,#nauticWeatherPopup';
 let observed=new WeakSet(),observer,discovery,discovered=new WeakSet(),timer=0,fullRefresh=false;
 const pending=new Set(),limit=200;
 function translateAll(){for(const e of doc.querySelectorAll(selector))scan(e);}
 function schedule(){
  if(timer||catalog.language()==='fr')return;
  // Yield to input, rendering and GPS/AIS callbacks before translating again.
  timer=root.setTimeout(()=>{
   timer=0;if(catalog.language()==='fr')return;
   if(fullRefresh){fullRefresh=false;translateAll();}
   else for(const node of pending)if(node.isConnected)scan(node);
   pending.clear();
   // Discard our own synchronous DOM writes, not another observer's updates.
   observer.takeRecords();
  },50);
 }
 function enqueue(node){
  if(fullRefresh)return;
  pending.add(node);
  if(pending.size>limit){pending.clear();fullRefresh=true;}
 }
 function watch(){
  if(catalog.language()==='fr')return;
  // Discover newly attached controls and popups without watching canvas or
  // marker subtrees. A shallow observer triggers one bounded UI refresh.
  for(const node of doc.querySelectorAll('body,#mapWrap,#nauticVectorMap,.leaflet-popup-pane,#app header')){
   if(!discovered.has(node)){discovered.add(node);discovery.observe(node,{childList:true});}
  }
  for(const e of doc.querySelectorAll(selector)){
   if(!observed.has(e)){observed.add(e);observer.observe(e,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder']});enqueue(e);}
  }
  if(pending.size||fullRefresh)schedule();
 }
 function stopWatching(){
  observer.disconnect();discovery?.disconnect();discovered=new WeakSet();observed=new WeakSet();
  if(timer)root.clearTimeout(timer);timer=0;pending.clear();fullRefresh=false;
 }
 function addFlags(){
  const brand=doc.querySelector('#app header .brand');if(!brand||doc.getElementById('nauticLanguageFlags'))return;
  const flags=doc.createElement('span');flags.id='nauticLanguageFlags';flags.setAttribute('role','group');flags.setAttribute('aria-label',tr('Langue','Language','Taal'));
  for(const [id,lang,flag] of [['nauticLanguageFrench','fr','🇫🇷'],['nauticLanguageEnglish','en','🇬🇧'],['nauticLanguageDutch','nl','🇳🇱'],['nauticLanguageItalian','it','🇮🇹'],['nauticLanguageSpanish','es','🇪🇸'],['nauticLanguageGerman','de','🇩🇪']]){
   const b=doc.createElement('button');b.type='button';b.id=id;b.dataset.language=lang;b.textContent=flag;
   b.onclick=()=>catalog.setLanguage(lang);flags.append(b);
  }
  const italic=brand.querySelector('i');if(italic)italic.after(flags);else brand.prepend(flags);
  placeFlags();updateFlags();
 }
 function placeFlags(){
  const flags=doc.getElementById('nauticLanguageFlags'),app=doc.getElementById('app'),brand=app?.querySelector('header .brand');
  if(!flags||!brand)return;
  if(root.NauticAdaptiveLayout){root.NauticAdaptiveLayout.schedule();return;}
  if(doc.documentElement.classList.contains('nautic-flags-above')){
   if(flags.parentElement!==app)app.append(flags);
  }else if(root.NauticAdaptiveLayout){
   const header=brand.closest('header');if(header&&flags.parentElement!==header)header.append(flags);
  }else if(flags.parentElement!==brand){
   const italic=brand.querySelector('i');if(italic)italic.after(flags);else brand.prepend(flags);
  }
 }
 function updateFlags(){
  const flags=doc.getElementById('nauticLanguageFlags');if(!flags)return;
  flags.setAttribute('aria-label',tr('Langue','Language','Taal'));
  for(const b of flags.querySelectorAll('button')){
   const lang=b.dataset.language;b.setAttribute('aria-pressed',String(catalog.language()===lang));
   const label=lang==='nl'?tr('Néerlandais','Dutch','Nederlands'):catalog.text(b.id);b.title=label;b.setAttribute('aria-label',label);
  }
 }
 function initialise(){
  addFlags();root.addEventListener('nautic-screen-insets-change',placeFlags);root.addEventListener('nauticmapidle',()=>{if(observer)watch();});
  try{root.NauticAndroid?.writeSetting?.('nautic-language',catalog.language());}catch(_){}
  discovery=new root.MutationObserver(changes=>{
   if(catalog.language()==='fr')return;
   for(const change of changes)for(const child of change.addedNodes){
    if(child.nodeType!==1)continue;
    if(child.matches(selector)||child.querySelector(selector)||child.matches('#mapWrap,#nauticVectorMap,.leaflet-popup-pane,.maplibregl-popup,.leaflet-popup')){watch();return;}
   }
  });
  observer=new root.MutationObserver(changes=>{
   if(catalog.language()==='fr')return;
   for(const change of changes){
    if(fullRefresh)break;
    if(change.type==='characterData'||change.type==='attributes')enqueue(change.target);
    else for(const child of change.addedNodes)enqueue(child);
   }
   if(pending.size||fullRefresh)schedule();
  });
  // French is the original UI language. No observation or translation at
  // startup in French; restore only previously translated labels on a switch.
  if(catalog.language()!=='fr'){translateAll();watch();}
  root.addEventListener('nautic-language-change',()=>{
   stopWatching();updateFlags();translateAll();watch();
   const lang=doc.getElementById('settingLanguage');if(lang)lang.value=catalog.language();
  });
 }
 root.NauticUI=Object.freeze({translate,setReadout,refresh:()=>{if(observer&&catalog.language()!=='fr')watch();}});
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',initialise,{once:true});else initialise();
})(window);
