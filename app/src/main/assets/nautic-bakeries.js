/* Nearby real OSM bakeries. Temporary map objects deliberately have no object ID. */
(()=>{
 const wrap=document.getElementById('mapWrap'),C=window.NauticAISCore;if(!wrap||!C)return;
 let fix=null,center=null,queriedAt=0,loadedAt=0,pending=null,items=[],foreground=true;
 const layer=document.createElement('div');layer.className='nautic-bakeries';layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:610';wrap.append(layer);
 const markers=new Map(),esc=v=>String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function shown(){return foreground&&!document.hidden&&!wrap.classList.contains('nautic-no-chart');}
 function render(){
  layer.hidden=!shown();if(!shown()||!C.valid(fix))return;
  const keep=new Set();for(const item of items){const distance=C.distance(fix,item);if(distance>500)continue;
   const q=window.nauticMapPOIProject?.(item);if(!q||!Number.isFinite(q.x)||!Number.isFinite(q.y))continue;
   keep.add(item.key);let button=markers.get(item.key);if(!button){button=document.createElement('button');button.type='button';button.textContent='🥐';button.className='nautic-bakery';button.style.cssText='position:absolute;pointer-events:auto;background:transparent;border:0;padding:2px;min-width:28px;min-height:28px;font-size:23px;line-height:1;filter:drop-shadow(0 1px 2px #fff);transform:translate(-50%,-100%)';button.onclick=()=>window.nauticMissionCroissant?window.nauticMissionCroissant.open(item):window.modal?.(item.name,'<p>Boulangerie · '+Math.round(C.distance(fix,item))+' m à vol d’oiseau</p>'+(item.hours?'<p>Horaires indiqués : '+esc(item.hours)+'</p>':'')+'<small>© contributeurs OpenStreetMap · présence et horaires à confirmer.</small>');markers.set(item.key,button);layer.append(button);}
   button.title=item.name+' · '+Math.round(distance)+' m';button.setAttribute('aria-label',button.title);button.style.left=q.x+'px';button.style.top=q.y+'px';
  }
  for(const [key,button]of markers)if(!keep.has(key)){button.remove();markers.delete(key);}
 }
 async function search(){
  if(!shown()||!C.valid(fix)||pending)return;
  const now=Date.now();if(now-queriedAt<30000||center&&C.distance(center,fix)<200&&now-loadedAt<600000)return;
  queriedAt=now;const origin={...fix},controller=new AbortController();pending=controller;const timer=setTimeout(()=>controller.abort(),15000);
  try{
   const query='[out:json][timeout:12];nwr["shop"="bakery"](around:1000,'+origin.lat+','+origin.lon+');out center tags;';
   const response=await fetch('https://overpass-api.de/api/interpreter?data='+encodeURIComponent(query),{signal:controller.signal});if(!response.ok)throw Error('HTTP '+response.status);
   const data=await response.json();if(!Array.isArray(data.elements)||data.remark)throw Error('Réponse incomplète');
   const unique=new Map();for(const e of data.elements){const p=e.center||e;if(!C.valid(p))continue;const item={key:e.type+'/'+e.id,lat:p.lat,lon:p.lon,name:e.tags?.name||'Boulangerie',hours:e.tags?.opening_hours||''};if([...unique.values()].some(q=>q.name===item.name&&C.distance(q,item)<20))continue;unique.set(item.key,item);}
   items=[...unique.values()];center=origin;loadedAt=now;
  }catch(_){/* Keep the last successful nearby result during a network failure. */}
  finally{clearTimeout(timer);pending=null;render();}
 }
 window.addEventListener('nauticgpsfix',e=>{fix=e.detail;render();search();});
 document.addEventListener('visibilitychange',()=>{render();search();});
 new MutationObserver(()=>{render();search();}).observe(wrap,{attributes:true,attributeFilter:['class']});
 const tick=()=>{render();search();};if(window.nauticEvery)window.nauticEvery(tick,250,true);else setInterval(tick,1000);
 window.addEventListener('pagehide',()=>{foreground=false;pending?.abort();render();});window.addEventListener('pageshow',()=>{foreground=true;tick();});
})();
