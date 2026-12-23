/* Nearby real OSM bakeries. Temporary map objects deliberately have no object ID. */
(()=>{
 const wrap=document.getElementById('mapWrap'),C=window.NauticAISCore;if(!wrap||!C)return;
 let fix=null,center=null,queriedAt=0,loadedAt=0,pending=null,items=[],foreground=true,enabled=false,generation=0;
 let radius=Math.max(100,Math.min(5000,Number(localStorage.getItem('nautic-shops-radius'))||500)),bakeries=true,food=true;
 const foodTypes=['supermarket','convenience','grocery','greengrocer','deli','marketplace'];
 const kind=e=>foodTypes.includes(e.tags?.shop)||e.tags?.amenity==='marketplace'?'food':'bakery';
 const layer=document.createElement('div');layer.className='nautic-bakeries';layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;isolation:isolate;z-index:500';wrap.append(layer);
 const note=document.createElement('small');note.id='bakerySearchStatus';note.className='nautic-bakery-status';note.style.cssText='position:absolute;bottom:8px;left:8px;z-index:740;max-width:65%;font-size:9px;color:#d4eef5;background:#103746cc;padding:2px 5px;border-radius:4px;pointer-events:none';note.hidden=true;const statusHolder=document.createElement('div');statusHolder.style.display='none';statusHolder.append(note);wrap.append(statusHolder);let searchState='';
 const tileItems=()=>enabled&&(bakeries||food)?(window.nauticMapBakeries?.()||[]).filter(p=>(p.kind==='food'?food:bakeries)):[];
 const relevant=p=>(p.kind==='food'?food:bakeries);
 const control=document.createElement('button');control.id='mapShops';control.type='button';control.textContent='🛒';control.title='Commerces à proximité';control.setAttribute('aria-label','Afficher ou masquer les commerces');control.setAttribute('aria-pressed','false');control.hidden=wrap.classList.contains('nautic-no-chart');wrap.append(control);
 window.nauticShops={setEnabled(value){enabled=value===true;configure();}};
 function configure(){generation++;pending?.abort();pending=null;center=null;queriedAt=0;items=[];searchState='';control.setAttribute('aria-pressed',String(enabled));localStorage.setItem('nautic-shops-radius',String(radius));render();if(enabled)search();}
 control.onclick=()=>{window.modal?.('Commerces à proximité','<label><input id="shopsEnabled" type="checkbox"> Afficher les commerces</label><label class="formLabel">Rayon : <output id="shopsRadiusValue"></output><input id="shopsRadius" type="range" min="100" max="5000" step="100"></label><label><input id="shopsBakeries" type="checkbox"> 🥐 Boulangeries et pâtisseries</label><br><label><input id="shopsFood" type="checkbox"> 🛒 Alimentations et épiceries</label><p class="muted">Aucune recherche au démarrage. Rayon à vol d’oiseau autour du GPS. Toucher un commerce pour y aller à pied.</p>');const get=id=>document.getElementById(id),toggle=get('shopsEnabled'),slider=get('shopsRadius'),value=get('shopsRadiusValue');if(!toggle)return;toggle.checked=enabled;toggle.onchange=()=>{enabled=toggle.checked;configure();};slider.value=String(radius);const label=()=>value.textContent=radius>=1000?(radius/1000).toLocaleString('fr-FR')+' km':radius+' m';label();slider.oninput=()=>{radius=Number(slider.value);label();render();};slider.onchange=configure;for(const [id,type]of [['shopsBakeries','bakery'],['shopsFood','food']]){const checkbox=get(id);checkbox.checked=type==='food'?food:bakeries;checkbox.onchange=()=>{if(type==='food')food=checkbox.checked;else bakeries=checkbox.checked;configure();};}note.style.cssText='font-size:10px';get('dialogContent')?.append(note);render();};
 const markers=new Map(),esc=v=>String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 // 976 alone controls Nautic's nearby commerce markers; 1040 only filters the base style.
 function shown(){return enabled&&foreground&&!document.hidden&&!wrap.classList.contains('nautic-no-chart');}
 function render(){
  layer.hidden=!shown();if(!shown()||!C.valid(fix)){note.hidden=true;return;}
  const candidates=[],near=tileItems();for(const item of [...items,...near].filter(relevant))if(!candidates.some(p=>C.distance(p,item)<5||(p.name===item.name&&C.distance(p,item)<20)))candidates.push(item);
  const hasBakery=candidates.some(p=>C.distance(fix,p)<=radius);note.hidden=hasBakery||!searchState;note.textContent=searchState;
  const bounds=wrap.getBoundingClientRect(),controls=[...wrap.querySelectorAll('button,a,[role="button"],.maplibregl-ctrl-attrib,.leaflet-control-attribution')].filter(n=>!n.closest('.nautic-bakeries,.maplibregl-marker,.leaflet-marker-pane,.nautic-work-marker')).map(n=>n.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0).map(r=>({left:r.left-bounds.left-8,right:r.right-bounds.left+8,top:r.top-bounds.top-8,bottom:r.bottom-bounds.top+8}));
  const keep=new Set();for(const item of candidates){const distance=C.distance(fix,item);if(distance>radius)continue;
   const q=window.nauticMapPOIProject?.(item);if(!q||!Number.isFinite(q.x)||!Number.isFinite(q.y))continue;
   keep.add(item.key);let button=markers.get(item.key);if(!button){button=document.createElement('button');button.type='button';button.textContent=item.kind==='food'?'':'🥐';if(item.kind==='food'){button.innerHTML='<svg viewBox="0 0 32 36" width="32" height="36" aria-hidden="true"><path d="M16 35 6 25a14 14 0 1 1 20 0Z" fill="#12663f" stroke="#f4fff5" stroke-width="1.6"/><path d="M6 9h4l3 13h12l3-10H11M15 16h10" stroke="#fff" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="15" cy="25" r="1.7" fill="#fff"/><circle cx="23" cy="25" r="1.7" fill="#fff"/></svg>';}button.className='nautic-bakery'+(item.kind==='food'?' nautic-grocery-pin':'');button.style.cssText='position:absolute;pointer-events:auto;background:transparent;border:0;padding:2px;min-width:28px;min-height:28px;font-size:23px;line-height:1;filter:drop-shadow(0 1px 2px #fff);transform:translate(-50%,-100%);transform-origin:50% 100%;transition:transform .18s ease-out';button.onclick=()=>window.nauticMissionCroissant?window.nauticMissionCroissant.open(item):window.modal?.(item.name,'<p>Boulangerie · '+Math.round(C.distance(fix,item))+' m à vol d’oiseau</p>'+(item.hours?'<p>Horaires indiqués : '+esc(item.hours)+'</p>':'')+'<small>© contributeurs OpenStreetMap · présence et horaires à confirmer.</small>');markers.set(item.key,button);layer.append(button);}
   button.title=item.name+' · '+Math.round(distance)+' m';button.setAttribute('aria-label',button.title);button.style.left=q.x+'px';button.style.top=q.y+'px';const scale=window.nauticMapPOIScale?.(item)??.8,half=(item.kind==='food'?18:14)*scale,pinHeight=(item.kind==='food'?40:28)*scale,occluded=controls.some(r=>q.x+half>r.left&&q.x-half<r.right&&q.y>r.top&&q.y-pinHeight<r.bottom);button.style.transform='translate(-50%,-100%) scale('+scale.toFixed(3)+')';button.style.visibility=occluded?'hidden':'visible';button.style.pointerEvents=occluded?'none':'auto';
  }
  for(const [key,button]of markers)if(!keep.has(key)){button.remove();markers.delete(key);}
 }
 let nativeRequest=null,requestSequence=0;
 window.nauticBakeriesResult=raw=>{let data;try{data=typeof raw==='string'?JSON.parse(raw):raw;}catch(_){return;}if(!nativeRequest||data.request!==nativeRequest.id)return;const waiting=nativeRequest;nativeRequest=null;data.error?waiting.reject(Error(data.error)):waiting.resolve({elements:data.elements});};
 async function lookup(origin,signal){
  if(window.NauticAndroid?.searchMapShops||window.NauticAndroid?.searchMapBakeries)return new Promise((resolve,reject)=>{const id=++requestSequence;nativeRequest={id,resolve,reject};signal.addEventListener('abort',()=>{if(nativeRequest?.id===id){nativeRequest=null;reject(Error('Délai de recherche dépassé'));}},{once:true});try{if(window.NauticAndroid.searchMapShops)window.NauticAndroid.searchMapShops(id,origin.lat,origin.lon,Math.round(radius+500),bakeries,food);else window.NauticAndroid.searchMapBakeries(id,origin.lat,origin.lon);}catch(error){nativeRequest=null;reject(error);}});
  const area='(around:'+Math.round(radius+500)+','+origin.lat+','+origin.lon+')',parts=[];
  if(bakeries)parts.push('nwr["shop"~"^(bakery|pastry)$"]'+area+';nwr["cuisine"~"(^|;)(bakery|patisserie)(;|$)"]'+area+';');
  if(food)parts.push('nwr["shop"~"^(supermarket|convenience|grocery|greengrocer|deli)$"]'+area+';nwr["amenity"="marketplace"]'+area+';');
  const query='[out:json][timeout:12];('+parts.join('')+');out center tags;';
  for(const endpoint of ['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter']){const attempt=new AbortController(),abort=()=>attempt.abort(),timer=setTimeout(abort,8000);signal.addEventListener('abort',abort,{once:true});try{const response=await fetch(endpoint+'?data='+encodeURIComponent(query),{signal:attempt.signal});if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(!Array.isArray(data.elements)||data.remark)throw Error('Réponse incomplète');return data;}catch(error){if(signal.aborted)throw error;}finally{clearTimeout(timer);signal.removeEventListener('abort',abort);}}
  throw Error('Recherche des boulangeries indisponible');
 }
 async function search(){
  if(!shown()||!C.valid(fix)||pending||(!bakeries&&!food))return;
  if(radius<=500&&tileItems().some(p=>C.distance(fix,p)<=radius))return;
  const now=Date.now();if(now-queriedAt<30000||center&&C.distance(center,fix)<200&&now-loadedAt<600000)return;
  const token=++generation;searchState='Commerces · recherche…';render();queriedAt=now;const origin={...fix},controller=new AbortController();pending=controller;const timer=setTimeout(()=>controller.abort(),(window.NauticAndroid?.searchMapShops||window.NauticAndroid?.searchMapBakeries)?70000:20000);
  try{
   const data=await lookup(origin,controller.signal);if(token!==generation||!enabled)return;if(!Array.isArray(data.elements))throw Error('Réponse incomplète');
   const unique=new Map();for(const e of data.elements){const p=e.center||e;if(!C.valid(p))continue;const item={key:e.type+'/'+e.id,lat:p.lat,lon:p.lon,kind:kind(e),name:e.tags?.name||(kind(e)==='food'?'Alimentation':'Boulangerie'),hours:e.tags?.opening_hours||''};if([...unique.values()].some(q=>q.name===item.name&&C.distance(q,item)<20))continue;unique.set(item.key,item);}
   if(C.distance(origin,fix)>500){items=[];center=null;searchState='Commerces · actualisation de la zone';return;}
   items=[...unique.values()];center=origin;loadedAt=Date.now();note.title='';searchState=items.some(p=>C.distance(fix,p)<=radius)?'':'Aucun commerce dans les données reçues ('+radius+' m)';
  }catch(error){if(token!==generation)return;const reason=String(error?.message||'');note.title=reason;searchState=/pause serveur|HTTP 429/i.test(reason)?'Commerces · serveur temporairement en pause':/délai|Abort|timeout/i.test(reason)||controller.signal.aborted?'Commerces · délai de recherche dépassé':'Commerces · recherche indisponible';}
  finally{clearTimeout(timer);if(token===generation){pending=null;render();}}
 }
 window.addEventListener('nauticgpsfix',e=>{fix=e.detail;render();search();});
 document.addEventListener('visibilitychange',()=>{render();search();});
 let chartHidden=wrap.classList.contains('nautic-no-chart');
 new MutationObserver(()=>{const hidden=wrap.classList.contains('nautic-no-chart');if(hidden===chartHidden)return;chartHidden=hidden;render();search();}).observe(wrap,{attributes:true,attributeFilter:['class']});
 const tick=()=>{control.hidden=wrap.classList.contains('nautic-no-chart');if(enabled){render();search();}};if(window.nauticEvery)window.nauticEvery(tick,250,true);else setInterval(tick,1000);
 window.addEventListener('pagehide',()=>{foreground=false;pending?.abort();render();});window.addEventListener('pageshow',()=>{foreground=true;tick();});
})();
