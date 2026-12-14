/* Nearby real OSM bakeries. Temporary map objects deliberately have no object ID. */
(()=>{
 const wrap=document.getElementById('mapWrap'),C=window.NauticAISCore;if(!wrap||!C)return;
 let fix=null,center=null,queriedAt=0,loadedAt=0,pending=null,items=[],foreground=true;
 const layer=document.createElement('div');layer.className='nautic-bakeries';layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:610';wrap.append(layer);
 const note=document.createElement('small');note.id='bakerySearchStatus';note.className='nautic-bakery-status';note.style.cssText='position:absolute;bottom:8px;left:8px;z-index:740;max-width:65%;font-size:9px;color:#d4eef5;background:#103746cc;padding:2px 5px;border-radius:4px;pointer-events:none';note.hidden=true;wrap.append(note);let searchState='';
 const tileItems=()=>window.nauticMapBakeries?.()||[];
 const markers=new Map(),esc=v=>String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function shown(){return foreground&&!document.hidden&&!wrap.classList.contains('nautic-no-chart');}
 function render(){
  layer.hidden=!shown();if(!shown()||!C.valid(fix)){note.hidden=true;return;}
  const candidates=[],near=tileItems();for(const item of [...items,...near])if(!candidates.some(p=>C.distance(p,item)<5||(p.name===item.name&&C.distance(p,item)<20)))candidates.push(item);
  const hasBakery=candidates.some(p=>C.distance(fix,p)<=500);note.hidden=hasBakery||!searchState;note.textContent=searchState;
  const keep=new Set();for(const item of candidates){const distance=C.distance(fix,item);if(distance>500)continue;
   const q=window.nauticMapPOIProject?.(item);if(!q||!Number.isFinite(q.x)||!Number.isFinite(q.y))continue;
   keep.add(item.key);let button=markers.get(item.key);if(!button){button=document.createElement('button');button.type='button';button.textContent='🥐';button.className='nautic-bakery';button.style.cssText='position:absolute;pointer-events:auto;background:transparent;border:0;padding:2px;min-width:28px;min-height:28px;font-size:23px;line-height:1;filter:drop-shadow(0 1px 2px #fff);transform:translate(-50%,-100%)';button.onclick=()=>window.nauticMissionCroissant?window.nauticMissionCroissant.open(item):window.modal?.(item.name,'<p>Boulangerie · '+Math.round(C.distance(fix,item))+' m à vol d’oiseau</p>'+(item.hours?'<p>Horaires indiqués : '+esc(item.hours)+'</p>':'')+'<small>© contributeurs OpenStreetMap · présence et horaires à confirmer.</small>');markers.set(item.key,button);layer.append(button);}
   button.title=item.name+' · '+Math.round(distance)+' m';button.setAttribute('aria-label',button.title);button.style.left=q.x+'px';button.style.top=q.y+'px';
  }
  for(const [key,button]of markers)if(!keep.has(key)){button.remove();markers.delete(key);}
 }
 let nativeRequest=null,requestSequence=0;
 window.nauticBakeriesResult=raw=>{let data;try{data=typeof raw==='string'?JSON.parse(raw):raw;}catch(_){return;}if(!nativeRequest||data.request!==nativeRequest.id)return;const waiting=nativeRequest;nativeRequest=null;data.error?waiting.reject(Error(data.error)):waiting.resolve({elements:data.elements});};
 async function lookup(origin,signal){
  if(window.NauticAndroid?.searchMapBakeries)return new Promise((resolve,reject)=>{const id=++requestSequence;nativeRequest={id,resolve,reject};signal.addEventListener('abort',()=>{if(nativeRequest?.id===id){nativeRequest=null;reject(Error('Délai de recherche dépassé'));}},{once:true});try{window.NauticAndroid.searchMapBakeries(id,origin.lat,origin.lon);}catch(error){nativeRequest=null;reject(error);}});
  const area='(around:1000,'+origin.lat+','+origin.lon+')',query='[out:json][timeout:12];(nwr["shop"~"^(bakery|pastry)$"]'+area+';nwr["cuisine"~"(^|;)(bakery|patisserie)(;|$)"]'+area+';);out center tags;';
  for(const endpoint of ['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter']){const attempt=new AbortController(),abort=()=>attempt.abort(),timer=setTimeout(abort,8000);signal.addEventListener('abort',abort,{once:true});try{const response=await fetch(endpoint+'?data='+encodeURIComponent(query),{signal:attempt.signal});if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(!Array.isArray(data.elements)||data.remark)throw Error('Réponse incomplète');return data;}catch(error){if(signal.aborted)throw error;}finally{clearTimeout(timer);signal.removeEventListener('abort',abort);}}
  throw Error('Recherche des boulangeries indisponible');
 }
 async function search(){
  if(!shown()||!C.valid(fix)||pending)return;
  if(tileItems().some(p=>C.distance(fix,p)<=500))return;
  const now=Date.now();if(now-queriedAt<30000||center&&C.distance(center,fix)<200&&now-loadedAt<600000)return;
  searchState='Boulangeries · recherche…';render();queriedAt=now;const origin={...fix},controller=new AbortController();pending=controller;const timer=setTimeout(()=>controller.abort(),window.NauticAndroid?.searchMapBakeries?70000:20000);
  try{
   const data=await lookup(origin,controller.signal);if(!Array.isArray(data.elements))throw Error('Réponse incomplète');
   const unique=new Map();for(const e of data.elements){const p=e.center||e;if(!C.valid(p))continue;const item={key:e.type+'/'+e.id,lat:p.lat,lon:p.lon,name:e.tags?.name||'Boulangerie',hours:e.tags?.opening_hours||''};if([...unique.values()].some(q=>q.name===item.name&&C.distance(q,item)<20))continue;unique.set(item.key,item);}
   if(C.distance(origin,fix)>500){items=[];center=null;searchState='Boulangeries · actualisation de la zone';return;}
   items=[...unique.values()];center=origin;loadedAt=Date.now();note.title='';searchState=items.some(p=>C.distance(fix,p)<=500)?'':'Aucun résultat boulangerie dans les données reçues (500 m)';
  }catch(error){const reason=String(error?.message||'');note.title=reason;searchState=/pause serveur|HTTP 429/i.test(reason)?'Boulangeries · serveur temporairement en pause':/délai|Abort|timeout/i.test(reason)||controller.signal.aborted?'Boulangeries · délai de recherche dépassé':'Boulangeries · recherche indisponible';}
  finally{clearTimeout(timer);pending=null;render();}
 }
 window.addEventListener('nauticgpsfix',e=>{fix=e.detail;render();search();});
 document.addEventListener('visibilitychange',()=>{render();search();});
 new MutationObserver(()=>{render();search();}).observe(wrap,{attributes:true,attributeFilter:['class']});
 const tick=()=>{render();search();};if(window.nauticEvery)window.nauticEvery(tick,250,true);else setInterval(tick,1000);
 window.addEventListener('pagehide',()=>{foreground=false;pending?.abort();render();});window.addEventListener('pageshow',()=>{foreground=true;tick();});
})();
