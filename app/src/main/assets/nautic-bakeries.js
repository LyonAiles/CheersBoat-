/* Nearby real OSM bakeries. Temporary map objects deliberately have no object ID. */
(()=>{
 const wrap=document.getElementById('mapWrap'),C=window.NauticAISCore;if(!wrap||!C)return;
 let fix=null,center=null,queriedAt=0,loadedAt=0,loadedRadius=0,pending=null,items=[],foreground=true,enabled=false,generation=0;
 const overviewRadius=650,defaultRadius=1200,maxLookupRadius=2000,queryMargin=300;
 let overviewPending=false,radius=defaultRadius,overviewTargets=[],overviewRoutes=new Map(),overviewFit='',selectedShopKey='';
 const foodTypes=['supermarket','convenience','grocery','greengrocer','deli','marketplace'];
 const categories={bakery:'Boulangerie',food:'Alimentation',pharmacy:'Pharmacie',restaurant:'Restaurant',fuel:'Carburant',atm:'Distributeur de billets'};
 const icons={bakery:'🥐',food:'🛒',pharmacy:'✚',restaurant:'🍴',fuel:'⛽',atm:'€'};
 // Conservative local interpretation of ordinary OSM opening_hours. Unknown
 // syntax or holiday/seasonal exceptions must never be treated as open.
 function openingState(raw,now=new Date(Date.now())){
  const value=String(raw||'').trim();if(!value)return null;
  if(value==='24/7')return true;if(/^(off|closed)$/i.test(value))return false;
  const days=['Su','Mo','Tu','We','Th','Fr','Sa'],today=now.getDay(),previous=(today+6)%7,minute=now.getHours()*60+now.getMinutes();
  if(!Number.isFinite(minute))return null;
  let open=false,closedToday=false;
  for(const rule of value.split(';')){
   const m=rule.trim().match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)(?:,(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)?\s*(off|closed|\d{2}:\d{2}-\d{2}:\d{2}(?:,\s*\d{2}:\d{2}-\d{2}:\d{2})*)$/);
   if(!m)return null;
   const mask=new Set();if(!m[1])days.forEach((_,i)=>mask.add(i));else for(const range of m[1].split(',')){
    const [a,b=a]=range.split('-'),start=days.indexOf(a),end=days.indexOf(b);for(let i=start;;i=(i+1)%7){mask.add(i);if(i===end)break;}
   }
   if(m[2]==='off'||m[2]==='closed'){if(mask.has(today))closedToday=true;continue;}
   for(const time of m[2].split(',')){
    const [a,b]=time.trim().split('-'),parse=v=>{const [h,min]=v.split(':').map(Number);return h<=24&&min<60&&(h<24||min===0)?h*60+min:NaN;},start=parse(a),end=parse(b);
    if(!Number.isFinite(start+end)||start>=1440||start===end)return null;
    if(start<end&&mask.has(today)&&minute>=start&&minute<end)open=true;
    else if(start>end&&(mask.has(today)&&minute>=start||mask.has(previous)&&minute<end))open=true;
   }
  }
  return closedToday?false:open;
 }
 window.NauticShopHours={openingState};
 let hoursMinute=-1;const hoursCache=new Map();
 function currentOpening(hours){
  const minute=Math.floor(Date.now()/60000);if(hoursMinute!==minute){hoursCache.clear();hoursMinute=minute;}
  const value=String(hours||'');if(!hoursCache.has(value)){if(hoursCache.size>=500)hoursCache.clear();hoursCache.set(value,openingState(value));}return hoursCache.get(value);
 }
 const kind=e=>{const t=e.tags||{};if(foodTypes.includes(t.shop)||t.amenity==='marketplace')return 'food';if(t.amenity==='pharmacy'||t.shop==='chemist')return 'pharmacy';if(t.amenity==='fuel')return 'fuel';if(t.amenity==='atm')return 'atm';if(['bakery','pastry'].includes(t.shop)||/(^|;)(bakery|patisserie)(;|$)/.test(t.cuisine||''))return 'bakery';if(['restaurant','fast_food','cafe'].includes(t.amenity))return 'restaurant';return 'bakery';};
 const watchKey='nautic-shop-watch',defaults={enabled:false,radius:2000,types:['bakery','food']};
 function normalizeWatch(value){return {enabled:value?.enabled===true,radius:Math.min(5000,Math.max(500,Number(value?.radius)||2000)),types:Array.isArray(value?.types)?[...new Set(value.types.filter(t=>Object.hasOwn(categories,t)))]:defaults.types.slice()};}
 let watch=defaults;try{watch=normalizeWatch(JSON.parse(window.NauticAndroid?.readSetting?.(watchKey)||localStorage.getItem(watchKey)||'{}'));}catch(_){}
 // Keep preferences, but never activate the proximity watch from a saved session.
 watch={...watch,enabled:false};
 const startupBlocked=()=>window.nauticStartupChartHidden===true||window.nauticStartupPending===true;
 const watchActive=()=>watch.enabled&&watch.types.length>0;
 const freshFix=()=>{const t=fix?.sourceTime??fix?.t,n=Date.now();return C.valid(fix)&&Number.isFinite(t)&&n-t>=-5000&&n-t<=30000&&Number.isFinite(fix.acc)&&fix.acc>=0&&fix.acc<=100;};
 const watchShown=()=>watchActive()&&!startupBlocked()&&foreground&&!document.hidden;
 let retryAt=0,searchFailures=0,loadedGroups='',watchSearchOrigin=null,watchTargets=[],watchRoutes=new Map(),routeSequence=0,announced=new Map(),bannerSignature='';
 const banner=document.createElement('aside');banner.className='nautic-shop-alert';banner.hidden=true;banner.setAttribute('role','status');
 banner.style.cssText='position:absolute;left:8px;right:8px;bottom:12px;z-index:550;display:grid;gap:3px;padding:4px;border-radius:6px;background:#10374688;color:#fff;max-height:30%;overflow:auto';
 const bannerStyle=document.createElement('style');bannerStyle.textContent='.nautic-shop-alert[hidden]{display:none!important} #mapShops[data-watch="true"]{box-shadow:inset 0 -3px #8cebc3!important}';document.head.append(bannerStyle);wrap.append(banner);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:499;overflow:hidden';svg.setAttribute('aria-hidden','true');wrap.append(svg);
 const colours={bakery:'#ffc96c',food:'#79e6a3',pharmacy:'#f3a6a6',restaurant:'#8bdde9',fuel:'#e6abff',atm:'#c4d2ff'};
 const metres=d=>d>=1000?(d/1000).toFixed(1).replace('.',',')+' km':Math.round(d)+' m';
 function syncWatch(save=true){control.dataset.watch=String(watchActive());control.title=watchActive()?'Commerces · veille active · appui long pour régler':'Commerces à proximité · appui long pour régler la veille';control.setAttribute('aria-pressed',String(enabled));if(!save)return;try{localStorage.setItem(watchKey,JSON.stringify(watch));window.NauticAndroid?.writeSetting?.(watchKey,JSON.stringify(watch));}catch(_){}}
 function clearRoutes(){for(const r of watchRoutes.values())r.controller?.abort();watchRoutes.clear();watchTargets=[];bannerSignature='';banner.hidden=true;svg.replaceChildren();}
 function configure(value){const next=normalizeWatch(value),changed=next.radius!==watch.radius||next.types.join(',')!==watch.types.join(',')||next.enabled!==watch.enabled;watch=next;if(changed){watchSearchOrigin=null;clearRoutes();announced.clear();}syncWatch();if(!watchActive()){if(!enabled&&pending){generation++;pending.abort();pending=null;}}else if(changed&&!pending){center=null;loadedGroups='';}if(changed&&watchActive()&&!freshFix())window.NauticAndroid?.objectLocationMessage?.('En attente du GPS');render();checkWatch();search();}
 function openWatch(){window.modal?.('Veille des services',`<label class="settingRow"><input id="shopWatchOn" type="checkbox" ${watch.enabled?'checked':''}> M’avertir à proximité</label><label>Distance à vol d’oiseau (km)<input id="shopWatchRadius" type="number" min="0.5" max="5" step="0.5" value="${watch.radius/1000}"></label>${Object.entries(categories).map(([k,v])=>`<label class="settingRow"><input type="checkbox" data-shop-watch-kind="${k}" ${watch.types.includes(k)?'checked':''}> ${v}</label>`).join('')}<p class="muted">Une recherche à l’arrêt ; actualisation en déplacement. Trajets à pied proposés par Internet (OpenStreetMap / OSRM), accès depuis le bateau à confirmer.</p><button id="shopWatchSave" type="button">Enregistrer</button>`);const save=document.getElementById('shopWatchSave');if(save)save.onclick=()=>{const km=Number(document.getElementById('shopWatchRadius').value);if(!Number.isFinite(km)||km<.5||km>5){document.getElementById('shopWatchRadius').reportValidity?.();return;}const selected=[...document.querySelectorAll('[data-shop-watch-kind]:checked')].map(e=>e.dataset.shopWatchKind);configure({enabled:document.getElementById('shopWatchOn').checked&&selected.length>0,radius:km*1000,types:selected});document.getElementById('dialog')?.close();};}
 function drawRoutes(){
  if((!shown()&&!watchShown())||shown()&&selectedShopKey||wrap.classList.contains('nautic-no-chart')||!freshFix()){svg.replaceChildren();return;}
  const paths=[];
  const targets=shown()?overviewTargets:watchTargets,cache=shown()?overviewRoutes:watchRoutes;
  for(const item of targets){const r=cache.get(item.kind);if(!r?.route||r.key!==item.key||C.distance(r.origin,fix)>150)continue;
   const coordinates=[r.route.segments[0].a,...r.route.segments.map(s=>s.b)],points=coordinates.map(p=>window.nauticMapPOIProject?.(p));
   if(points.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))continue;
   const path=document.createElementNS(svg.namespaceURI,'polyline');path.setAttribute('points',points.map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' '));path.setAttribute('fill','none');path.setAttribute('stroke',colours[item.kind]);path.setAttribute('stroke-width','4');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');paths.push(path);
  }
  svg.replaceChildren(...paths);
 }
 function showTargets(){
  if(enabled||!watchShown()||!watchTargets.length){banner.hidden=true;return;}
  const fragment=document.createDocumentFragment(),texts=[];
  for(const item of watchTargets){const r=watchRoutes.get(item.kind),button=document.createElement('button');button.type='button';button.style.cssText='text-align:left;white-space:normal;min-height:40px;border-left:4px solid '+colours[item.kind];const distance=C.distance(fix,item);
   const coverage=item.source==='carte'?' · carte (partiel)':'';
   const detail=r?.key===item.key?(r.route&&C.distance(r.origin,fix)<=150?' · à pied '+metres(r.route.total):r.pending?' · trajet…':r.failed?' · accès à confirmer':''):'';
   button.textContent=icons[item.kind]+' '+item.name+' · '+metres(distance)+' à vol d’oiseau'+coverage+detail;
   button.onclick=()=>window.nauticMissionCroissant?.open(item);fragment.append(button);texts.push(item.key+'|'+button.textContent);
  }
  const signature=texts.join('\n');if(signature!==bannerSignature){bannerSignature=signature;banner.replaceChildren(fragment);}banner.hidden=false;
 }
 function updateRoutes(targets=watchTargets,cache=watchRoutes,overview=false){
  for(const [type,r] of cache){if(!targets.some(p=>p.kind===type&&p.key===r.key)){r.controller?.abort();cache.delete(type);}}
  const now=Date.now();
  for(const item of targets){
   const old=cache.get(item.kind);
   if(old?.key===item.key&&(old.pending||C.distance(old.origin,fix)<100||now-old.at<30000))continue;
   if(!window.nauticPreviewWalkRoute)continue;
   old?.controller?.abort();const controller=new AbortController(),origin={...fix},record={key:item.key,origin,at:now,pending:true,controller,sequence:++routeSequence};
   cache.set(item.kind,record);
   const timer=setTimeout(()=>controller.abort(),15000);
   Promise.resolve(window.nauticPreviewWalkRoute(origin,item,controller.signal)).then(route=>{if(cache.get(item.kind)!==record)return;record.route=route;}).catch(()=>{if(cache.get(item.kind)===record)record.failed=true;}).finally(()=>{clearTimeout(timer);if(cache.get(item.kind)===record){record.pending=false;record.controller=null;if(overview)fitOverview();else showTargets();drawRoutes();}});
  }
 }
 function clearOverview(){
  for(const r of overviewRoutes.values())r.controller?.abort();overviewRoutes.clear();overviewTargets=[];overviewFit='';
  const key=selectedShopKey;selectedShopKey='';if(key)window.nauticLandRoute?.stopShop?.(key);
 }
 function fitOverview(){
  if(!shown()||!freshFix()||!overviewTargets.length||selectedShopKey)return;
  if(overviewTargets.some(p=>overviewRoutes.get(p.kind)?.pending))return;
  const signature=overviewTargets.map(p=>p.key).join('|');if(signature===overviewFit)return;
  const routes=overviewTargets.map(p=>overviewRoutes.get(p.kind)?.route).filter(r=>r?.segments?.length);
  if(window.nauticFitShopRoutes?.(fix,overviewTargets,routes)===true)overviewFit=signature;
 }
 function updateOverview(candidates){
  if(!shown()||!freshFix()){overviewTargets=[];drawRoutes();return;}
  const nearest=new Map();
  for(const item of candidates){
   if(!['bakery','food'].includes(item.kind)||currentOpening(item.hours)!==true)continue;
   const distance=C.distance(fix,item);if(distance>maxLookupRadius)continue;
   const old=nearest.get(item.kind);if(!old||distance<old.distance)nearest.set(item.kind,{...item,distance});
  }
  overviewTargets=[...nearest.values()].sort((a,b)=>a.kind.localeCompare(b.kind));
  if(!selectedShopKey){updateRoutes(overviewTargets,overviewRoutes,true);fitOverview();}drawRoutes();
 }
 function watchCovered(){return !!(center&&C.valid(fix)&&watch.types.every(t=>loadedGroups.split(',').includes(t))&&C.distance(center,fix)+watch.radius<=loadedRadius);}
 function checkWatch(){
  if(!watchShown()||!freshFix()){banner.hidden=true;drawRoutes();return;}
  const now=Date.now(),nearest=new Map(),notices=[];
  const covered=watchCovered(),known=items.filter(item=>loadedGroups.split(',').includes(item.kind));
  // Loaded vector POIs are real data, but do not claim exhaustive coverage.
  // Show them while the nearby server is unavailable or still searching.
  const tileKnown=covered?[]:(window.nauticMapBakeries?.()||[]).filter(item=>!known.some(p=>p.kind===item.kind&&C.distance(p,item)<20));
  for(const item of [...known,...tileKnown]){if(!watch.types.includes(item.kind))continue;const distance=C.distance(fix,item);if(distance>watch.radius)continue;const old=nearest.get(item.kind);if(!old||distance<old.distance)nearest.set(item.kind,{...item,distance});}
  watchTargets=[...nearest.values()].sort((a,b)=>a.distance-b.distance);
  for(const [key,record] of announced){if(C.distance(fix,record)>watch.radius+300&&now-record.at>1800000)announced.delete(key);}
  for(const item of watchTargets){if(!announced.has(item.key)&&![...announced.values()].some(p=>p.kind===item.kind&&p.name===item.name&&C.distance(p,item)<20)){notices.push(item);announced.set(item.key,{...item,at:now});}}
  while(announced.size>1000)announced.delete(announced.keys().next().value);
  if(notices.length){const message=notices.map(item=>icons[item.kind]+' '+item.name+' · '+metres(item.distance)).join(' • ')+' à vol d’oiseau';try{window.NauticAndroid?.shopProximityNotice?.(message);}catch(_){}}
  updateRoutes();showTargets();drawRoutes();
 }
 const layer=document.createElement('div');layer.className='nautic-bakeries';layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;isolation:isolate;z-index:500';wrap.append(layer);
 const note=document.createElement('small');note.id='bakerySearchStatus';note.className='nautic-bakery-status';note.style.cssText='max-width:100%;font-size:10px;color:#d4eef5;background:#103746cc;padding:2px 5px;border-radius:4px;pointer-events:none';note.hidden=true;wrap.append(note);let searchState='';
 const emptyTiles=[];
 const tileItems=()=>enabled?(window.nauticMapBakeries?.()||emptyTiles):emptyTiles;
 const control=document.createElement('button');control.id='mapShops';control.type='button';control.textContent='🛒';control.title='Commerces à proximité';control.setAttribute('aria-label','Afficher ou masquer les commerces');control.setAttribute('aria-pressed','false');control.hidden=wrap.classList.contains('nautic-no-chart');wrap.append(control);
 window.nauticShops={openWatch,configureWatch:configure,watchSettings:()=>({...watch,types:watch.types.slice()}),setEnabled(value,{recenter=true}={}){
  const next=value===true;if(next===enabled)return;
  enabled=next;overviewPending=next;
  if(!watchActive()){generation++;if(pending){pending.abort();pending=null;searchState='Commerces · attente de nouvelle recherche';}}
  control.setAttribute('aria-pressed',String(enabled));
  if(enabled){banner.hidden=true;tryOverview();render();search();}
  else{clearOverview();for(const marker of markers.values())marker.remove();markers.clear();render();drawRoutes();window.nauticShopsAreaView?.(false);if(recenter)window.nauticReturnShopGps?.();if(watchActive())search();}
 }};
 let hold=0,held=false;
 control.addEventListener('pointerdown',e=>{if(e.button!==0)return;held=false;hold=setTimeout(()=>{held=true;openWatch();},650);});
 for(const type of ['pointerup','pointercancel','pointerleave'])control.addEventListener(type,()=>clearTimeout(hold));
 control.addEventListener('contextmenu',e=>{e.preventDefault();clearTimeout(hold);if(!held){held=true;openWatch();}});
 control.onclick=()=>{if(held){held=false;return;}window.nauticShops.setEnabled(!enabled);};
 syncWatch(false);
 function tryOverview(){
  if(!overviewPending||!shown()||!C.valid(fix))return;
  if(window.nauticFitShopsArea?.(fix,overviewRadius)===true)overviewPending=false;
 }
 const markers=new Map(),esc=v=>String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 // 976 alone controls Nautic's nearby commerce markers; 1040 only filters the base style.
 function shown(){return enabled&&!startupBlocked()&&foreground&&!document.hidden&&!wrap.classList.contains('nautic-no-chart');}
 let candidateItems=null,candidateTiles=null,candidates=[];
 function render(){
  layer.hidden=!shown();if(!shown()){note.hidden=!(watchShown()&&(!watchTargets.length)&&searchState);note.textContent=searchState;return;}
  if(!C.valid(fix)){note.hidden=false;note.textContent='En attente du GPS';return;}
  const visibleRadius=window.nauticShopViewportRadius?.(fix);
  radius=Number.isFinite(visibleRadius)&&visibleRadius>0?Math.max(100,Math.min(5000,Math.ceil(visibleRadius))):defaultRadius;
  const near=tileItems();
  if(candidateItems!==items||candidateTiles!==near){
   candidateItems=items;candidateTiles=near;candidates=[];
   for(const item of [...items,...near])if((!item.kind||['bakery','food'].includes(item.kind))&&!candidates.some(p=>(p.kind||'bakery')===(item.kind||'bakery')&&(C.distance(p,item)<5||(p.name===item.name&&C.distance(p,item)<20))))candidates.push(item);
  }
  updateOverview(candidates);
  const hasBakery=candidates.some(p=>C.distance(fix,p)<=radius);
  const missing=freshFix()&&center&&loadedGroups.split(',').includes('bakery')&&loadedGroups.split(',').includes('food')?['bakery','food'].filter(k=>!overviewTargets.some(p=>p.kind===k)):[];
  const missingText=missing.length?'Horaires ouverts non confirmés : '+missing.map(k=>categories[k]).join(' · '):'';
  note.hidden=!missingText&&(hasBakery||!searchState);note.textContent=missingText||searchState;
  const bounds=wrap.getBoundingClientRect(),controls=[...wrap.querySelectorAll('button,a,[role="button"],.maplibregl-ctrl-attrib,.leaflet-control-attribution')].filter(n=>!n.closest('.nautic-bakeries,.maplibregl-marker,.leaflet-marker-pane,.nautic-work-marker')).map(n=>n.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0).map(r=>({left:r.left-bounds.left-8,right:r.right-bounds.left+8,top:r.top-bounds.top-8,bottom:r.bottom-bounds.top+8}));
  const keep=new Set();for(const item of candidates){const distance=C.distance(fix,item);if(distance>radius)continue;
   const q=window.nauticMapPOIProject?.(item);if(!q||!Number.isFinite(q.x)||!Number.isFinite(q.y))continue;
   keep.add(item.key);let button=markers.get(item.key);if(!button){button=document.createElement('button');button.type='button';button.className='nautic-bakery'+(item.kind==='food'?' nautic-grocery-pin':'');button.style.cssText='position:absolute;pointer-events:auto;background:transparent;border:0;padding:2px 3px;min-width:28px;min-height:28px;max-width:min(210px,60%);font-size:11px;font-weight:600;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#fff;text-shadow:0 1px 3px #000,0 0 3px #000,0 0 3px #000;transform:translate(-50%,-100%);transform-origin:50% 100%';markers.set(item.key,button);layer.append(button);}
   const kindName=item.kind==='food'?'food':'bakery',opening=currentOpening(item.hours),nearest=overviewTargets.some(p=>p.key===item.key),label=icons[kindName]+' '+item.name+' · '+metres(distance)+(opening===true?' · '+(nearest?'Ouvert · le plus proche':'Ouvert'):opening===false?' · Fermé':'');
   if(button.textContent!==label)button.textContent=label;button.dataset.open=String(opening);button.classList.toggle('nautic-shop-nearest',nearest);button.style.color=nearest?'#a1ffc3':'#fff';
   button.title=item.name+' · '+Math.round(distance)+' m'+(opening===true?' · ouvert selon les horaires indiqués'+(nearest?' · le plus proche parmi les commerces trouvés':''):opening===false?' · fermé selon les horaires indiqués':' · horaires inconnus');button.setAttribute('aria-label',button.title);
   button.onclick=()=>{if(!shown())return;if(window.nauticLandRoute?.start){selectedShopKey=item.key;drawRoutes();Promise.resolve(window.nauticLandRoute.start({...item,mode:'foot'})).then(ok=>{if(!ok&&selectedShopKey===item.key){selectedShopKey='';overviewFit='';render();}}).catch(()=>{if(selectedShopKey===item.key){selectedShopKey='';render();}});}else window.nauticMissionCroissant?.open(item);};
   button.style.left=q.x+'px';button.style.top=q.y+'px';const scale=window.nauticMapPOIScale?.(item)??.8,half=Math.min(105,Math.max(14,label.length*3.1))*scale,pinHeight=28*scale,occluded=controls.some(r=>q.x+half>r.left&&q.x-half<r.right&&q.y>r.top&&q.y-pinHeight<r.bottom);button.style.transform='translate(-50%,-100%) scale('+scale.toFixed(3)+')';button.style.visibility=occluded?'hidden':'visible';button.style.pointerEvents=occluded?'none':'auto';

  }
  for(const [key,button]of markers)if(!keep.has(key)){button.remove();markers.delete(key);}
 }
 let nativeRequest=null,requestSequence=0;
 window.nauticBakeriesResult=raw=>{let data;try{data=typeof raw==='string'?JSON.parse(raw):raw;}catch(_){return;}if(!nativeRequest||data.request!==nativeRequest.id)return;const waiting=nativeRequest;nativeRequest=null;if(data.error){const error=Error(data.error);error.retryAt=Number(data.retryAt)||0;waiting.reject(error);}else waiting.resolve({elements:data.elements});};
 async function lookup(origin,signal,requestRadius,groups){
  const bakeries=groups.includes('bakery'),food=groups.includes('food'),extra=groups.filter(t=>!['bakery','food'].includes(t));
  if(window.NauticAndroid?.searchMapServices||window.NauticAndroid?.searchMapShops||window.NauticAndroid?.searchMapBakeries)return new Promise((resolve,reject)=>{const id=++requestSequence;nativeRequest={id,resolve,reject};signal.addEventListener('abort',()=>{if(nativeRequest?.id===id){nativeRequest=null;reject(Error('Délai de recherche dépassé'));}},{once:true});try{if(extra.length&&window.NauticAndroid.searchMapServices)window.NauticAndroid.searchMapServices(id,origin.lat,origin.lon,requestRadius,bakeries,food,extra.join(','));else if(window.NauticAndroid.searchMapShops)window.NauticAndroid.searchMapShops(id,origin.lat,origin.lon,requestRadius,bakeries,food);else window.NauticAndroid.searchMapBakeries(id,origin.lat,origin.lon);}catch(error){nativeRequest=null;reject(error);}});
  const dy=requestRadius/110000,dx=dy/Math.max(.001,Math.cos(Math.min(89.999,Math.abs(origin.lat)+dy)*Math.PI/180));
  const area=origin.lat-dy>=-90&&origin.lat+dy<=90&&origin.lon-dx>=-180&&origin.lon+dx<=180?'('+[origin.lat-dy,origin.lon-dx,origin.lat+dy,origin.lon+dx].join(',')+')':'(around:'+requestRadius+','+origin.lat+','+origin.lon+')',parts=[];
  if(bakeries)parts.push('nwr["shop"~"^(bakery|pastry)$"]'+area+';nwr["cuisine"~"(^|;)(bakery|patisserie)(;|$)"]'+area+';');
  if(food)parts.push('nwr["shop"~"^(supermarket|convenience|grocery|greengrocer|deli)$"]'+area+';nwr["amenity"="marketplace"]'+area+';');
  for(const t of extra){const filter={pharmacy:'["amenity"="pharmacy"]',restaurant:'["amenity"~"^(restaurant|fast_food|cafe)$"]',fuel:'["amenity"="fuel"]',atm:'["amenity"="atm"]'}[t];if(filter)parts.push('nwr'+filter+area+';');}
  const query='[out:json][timeout:12];('+parts.join('')+');out center tags;';
  for(const endpoint of ['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter']){const attempt=new AbortController(),abort=()=>attempt.abort(),timer=setTimeout(abort,8000);signal.addEventListener('abort',abort,{once:true});try{const response=await fetch(endpoint+'?data='+encodeURIComponent(query),{signal:attempt.signal});if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(!Array.isArray(data.elements)||data.remark)throw Error('Réponse incomplète');return data;}catch(error){if(signal.aborted)throw error;}finally{clearTimeout(timer);signal.removeEventListener('abort',abort);}}
  throw Error('Recherche des boulangeries indisponible');
 }
 async function search(){
  const mapActive=shown()&&C.valid(fix),watching=watchShown()&&freshFix();
  if((!mapActive&&!watching)||pending)return;
  if(watching&&!mapActive&&watchSearchOrigin&&C.distance(watchSearchOrigin,fix)<100)return;
  const groups=[...new Set([...(mapActive?['bakery','food']:[]),...(watching?watch.types:[])])].sort(),signature=groups.join(',');
  const now=Date.now(),targetRadius=Math.max(mapActive?maxLookupRadius:0,watching?watch.radius:0),requestRadius=Math.ceil(targetRadius+queryMargin);
  if(now<retryAt||now-queriedAt<30000)return;
  if(center&&groups.every(t=>loadedGroups.split(',').includes(t))&&C.distance(center,fix)+targetRadius<=loadedRadius&&now-loadedAt<600000){if(watching&&!watchSearchOrigin)watchSearchOrigin={...fix};return;}
  const initialWatchSearch=watching&&!watchSearchOrigin;const token=++generation;searchState='Commerces · recherche…';render();queriedAt=now;const origin={...fix};const controller=new AbortController();pending=controller;const timer=setTimeout(()=>controller.abort(),(window.NauticAndroid?.searchMapServices||window.NauticAndroid?.searchMapShops||window.NauticAndroid?.searchMapBakeries)?70000:20000);
  try{
   const data=await lookup(origin,controller.signal,requestRadius,groups);if(token!==generation||(!enabled&&!watchActive()))return;if(!Array.isArray(data.elements))throw Error('Réponse incomplète');
   const unique=new Map();for(const e of data.elements){const p=e.center||e;if(!C.valid(p))continue;const item={key:e.type+'/'+e.id,lat:p.lat,lon:p.lon,kind:kind(e),name:e.tags?.name||categories[kind(e)],hours:e.tags?.opening_hours||''};if([...unique.values()].some(q=>q.kind===item.kind&&q.name===item.name&&C.distance(q,item)<20))continue;unique.set(item.key,item);}
   if(C.distance(origin,fix)>500){searchState='Commerces · actualisation de la zone';return;}
   items=[...unique.values()];center=origin;loadedAt=Date.now();loadedRadius=requestRadius;loadedGroups=signature;retryAt=0;searchFailures=0;if(watching&&watchCovered())watchSearchOrigin=origin;checkWatch();if(initialWatchSearch&&watchActive()&&!watchTargets.length)window.NauticAndroid?.objectLocationMessage?.('Aucun service repéré dans le rayon choisi');note.title='';searchState=watching&&watchTargets.length||items.some(p=>C.distance(fix,p)<=(watching?watch.radius:radius))?'':'Aucun commerce dans les données reçues';
  }catch(error){if(token!==generation)return;const reason=String(error?.message||'');note.title=reason;searchFailures=Math.min(searchFailures+1,4);const limited=/pause serveur|HTTP 429/i.test(reason);retryAt=Math.max(Number(error?.retryAt)||0,Date.now()+Math.min(300000,(limited?120000:60000)*2**(searchFailures-1)));searchState=limited?'Commerces · serveur en pause, reprise automatique':/délai|Abort|timeout/i.test(reason)||controller.signal.aborted?'Commerces · délai dépassé, reprise automatique':'Commerces · recherche indisponible, reprise automatique';checkWatch();}
  finally{clearTimeout(timer);if(token===generation){pending=null;render();}}
 }
 window.addEventListener('nauticgpsfix',e=>{fix=e.detail;tryOverview();render();checkWatch();search();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)banner.hidden=true;render();checkWatch();search();});
 let chartHidden=wrap.classList.contains('nautic-no-chart');
 new MutationObserver(()=>{const hidden=wrap.classList.contains('nautic-no-chart');if(hidden===chartHidden)return;chartHidden=hidden;tryOverview();render();search();}).observe(wrap,{attributes:true,attributeFilter:['class']});
 const tick=()=>{control.hidden=wrap.classList.contains('nautic-no-chart');if(enabled){tryOverview();render();}if(watchActive()){checkWatch();if(!enabled)render();}if(enabled||watchActive())search();};if(window.nauticEvery)window.nauticEvery(tick,250,true);else setInterval(tick,1000);
 window.addEventListener('nauticwelcomeopen',()=>{if(pending){generation++;pending.abort();pending=null;queriedAt=0;}clearRoutes();clearOverview();render();});
 window.addEventListener('nauticlandroutechange',()=>{if(selectedShopKey&&!window.nauticLandRoute?.active?.()){selectedShopKey='';overviewFit='';render();}});
 window.addEventListener('nauticstartupmap',tick);
 window.addEventListener('pagehide',()=>{foreground=false;pending?.abort();clearRoutes();clearOverview();render();});window.addEventListener('pageshow',()=>{foreground=true;tick();});
})();
