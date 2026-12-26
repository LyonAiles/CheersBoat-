/* Opt-in race feed; the normal chart/AIS renderer consumes a separate fleet.
 * Race reports never enter the navigation cache, alerts or GPS watch. */
(function(root){
 'use strict';
 // Official 2026 entry list (91 names, 26 Dec): https://www.rolexsydneyhobart.com/race/2026/yachts
 const names=['Abracadabra','Akonga','Alive','Ambition','Antipodes','Ariel','BACK 2 BLACK','BCI Origami','Beautemps','Blue Planet','Brittany Double','Burning Palms','Cadence & Co Odin','Calibre 12','Caol Ila','Carpe Diem X','Challenge','Chutzpah','Clockwork','Cockatoo','Cyan Moon','Disko Trooper','Employment Hero Alliance','First Light','Flying Fish Arctos','Foggy Dew','Fontana','Free Bowl of Soup','Gusto','GWM Pennant Hills','Hutchies Yeah Baby','Ichi Ban','InfoTrack','Inner Circle','Inukshuk','Islero','Jupiter','Kanreki','KD5','Kraken Sails Toecutter','Le Tiroflan','Llama II','Love & War','Magellan','Magic','Making Waves Kayle','Mako','Midnight Rambler','Minerva','Min River','Moneypenny','MRV','Mudgee Concrete','Navy One','No Limit','OrderXpress Mondo','Pacman','Palm Beach XI','PhillipCapital Faster Forward','PRCM Employment Hero','Pretty Woman','Prime Example','Ragtime','Rising Sun','Roaring Forty','She’s the Culprit','Shimmer','Sintara','Smuggler','Sticky','Supernova','Tempo','Tenacity','Titoki','Top Cat','Tribeca LOYAL','Troubadour','Unicoin','URM Group','V5','Veloce','Verite','Vertigo','Vixen Racing','Western Morning','Wild Oats','Wild Thing 100','Wings','Wots Next','Wyuna','Yendys'];
 const known={'First Light':'503180620','Min River':'503204210','Disko Trooper':'503097760','Wild Thing 100':'503118290','Roaring Forty':'503075540'};
 const colors=['#61c9f3','#f9c86b','#7ce1af','#f297a4','#c6b6ff','#58dfcf','#ffab77'];
 const fleet=names.map((name,i)=>({name,id:known[name]||null,color:colors[i%colors.length]}));
 const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\(DH\)$/i,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 const byName=new Map(fleet.map(b=>[normalize(b.name),b]));
 const base='https://ais.openwaters.io/v1/vessels?';
 const url=base+'mmsi='+Object.values(known).join(',');
 // Two bounded queries cover the race corridor. No AIS positions are manufactured.
 const areaUrls=['-38.5,149,-32.5,156','-44.5,145.5,-38.5,154'].map(b=>base+'bbox='+b+'&kind=vessel&type=0,36,37&max_age=24h&max_age_moving=24h');
 // Approximate reference itinerary following the official course description, not a navigation route.
 const course=[[151.27,-33.83],[151.42,-33.85],[151.65,-34.2],[151.25,-35.1],[150.7,-36.2],[150.15,-37.15],[149.45,-38.5],[148.9,-40.3],[148.4,-42],[148.22,-43.27],[147.95,-43.36],[147.62,-43.25],[147.43,-43.08],[147.34,-42.89]];
 const poll=120000,day=86400000,positionTypes=new Set(['PositionReport','StandardClassBPositionReport','ExtendedClassBPositionReport','LongRangeAisBroadcastMessage']);
 function read(data,now=Date.now()){
  const out=new Map(),claimed=new Map(),ambiguous=new Set();
  if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Invalid AIS response');
  for(const f of data.features){
   const p=f?.properties||{},id=String(p.mmsi??f?.id),xy=f?.geometry?.coordinates,time=Date.parse(p.seen);
   const named=byName.get(normalize(p.name)),boat=fleet.find(b=>b.id===id)||(!named?.id?named:null);
   if(!boat||!/^\d{9}$/.test(id)||f?.geometry?.type!=='Point'||!Array.isArray(xy)||!Number.isFinite(xy[0])||!Number.isFinite(xy[1])||Math.abs(xy[0])>180||Math.abs(xy[1])>90||!Number.isFinite(time)||time>now+30000)continue;
   const dated=positionTypes.has(p.msg_type),speed=Number.isFinite(p.sog)&&p.sog>=0&&p.sog<102.3?p.sog:null,course=Number.isFinite(p.cog)&&p.cog>=0&&p.cog<360?p.cog:null;
   if(!boat.id&&(xy[0]<145.5||xy[0]>156||xy[1]<-44.5||xy[1]>-32.5))continue;
   if(claimed.has(boat.name)&&claimed.get(boat.name)!==id){ambiguous.add(boat.name);out.delete(claimed.get(boat.name));continue;}if(ambiguous.has(boat.name))continue;claimed.set(boat.name,id);
   const row={id,boat,lat:xy[1],lon:xy[0],time,dated,speed,course,feature:f};
   if(!out.has(id)||out.get(id).time<time)out.set(id,row);
  }
  return out;
 }
 function appearance(row,now=Date.now()){
  const age=Math.max(0,now-row.time);
  return {visible:age<=day,opacity:!row.dated ? .8 : age<=300000 ? 1 : age<=3600000 ? .9 : .75};
 }
 function retryDelay(response,now=Date.now()){
  const raw=response?.headers?.get?.('Retry-After'),seconds=raw===null||raw===undefined||raw===''?NaN:Number(raw),date=Date.parse(raw);
  return Math.max(600000,Number.isFinite(seconds)?seconds*1000:Number.isFinite(date)?date-now:0);
 }
 const api={fleet,url,areaUrls,course,read,appearance,retryDelay,poll,day};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
 const doc=root.document;
 if(!doc)return;
 const C=root.NauticAISCore;
 let rows=new Map(),request=null,timer=0,nextAllowed=0,opened=false,foreground=true,generation=0,fitted=false,phase='Recherche…';
 const isActive=()=>opened&&foreground&&!doc.hidden;
 function notify(){root.dispatchEvent(new Event('nautic-race-change'));}
 function materialize(now=Date.now()){return [...rows.values()].map(({raw,ais})=>({...ais,raceDated:raw.dated,raceOpacity:appearance(raw,now).opacity,raceVisible:appearance(raw,now).visible}));}
 function merge(raw,old,now){
  const metadata=C?.featureParticulars(raw.feature,old?.ais||{})||{};
  const prior=old?.raw.dated?old.ais:null;
  // A static message may contain cached coordinates, not a timed position.
  // Never use it to create a measured displacement or a ghost.
  const parsed=raw.dated?C?.fromFeature(raw.feature,prior,now,Math.max(day,now-raw.time)):null;
  const ais=parsed||{...metadata,mmsi:raw.id,lat:raw.lat,lon:raw.lon,time:raw.time,speed:raw.dated&&raw.speed!==null?raw.speed*1.852:null,course:raw.dated?raw.course:null,heading:null,snapshot:raw.dated};
  const boat=raw.boat;
  return {raw,ais:{...metadata,...ais,name:boat.name,raceSailboat:true,maxDraught:C?.maxDraught(old?.ais.maxDraught||{},metadata)||{}}};
 }
 // The race centre is the robust median of the received fleet, rather
 // than one distant vessel or the full theoretical route.
 function fit(){
  if(!opened)return false;
  const visible=materialize().filter(r=>r.raceVisible),dated=visible.filter(r=>r.raceDated);
  const recent=dated.filter(r=>Date.now()-r.time<=3600000),fleetPoints=recent.length>=3?recent:dated.length>=3?dated:visible;
  const median=values=>{const a=values.slice().sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
  let bounds=course.map(([lon,lat])=>({lon,lat})),centre=null;
  if(fleetPoints.length){centre={lat:median(fleetPoints.map(p=>p.lat)),lon:median(fleetPoints.map(p=>p.lon))};
   const ordered=fleetPoints.slice().sort((a,b)=>C.distance(a,centre)-C.distance(b,centre)),n=Math.max(1,Math.ceil(ordered.length*.8));bounds=ordered.slice(0,n);}
  if(root.nauticFitRaceFleet?.(bounds,centre)){fitted=true;return true;}return false;
 }
 function cancel(){clearTimeout(timer);timer=0;generation++;request?.abort();request=null;}
 function schedule(){clearTimeout(timer);if(!isActive())return;timer=setTimeout(refresh,Math.max(1000,nextAllowed-Date.now()));}
 async function refresh(){
  if(!isActive()||request)return;
  if(Date.now()<nextAllowed){schedule();return;}
  const token=++generation,controller=new AbortController();request=controller;nextAllowed=Date.now()+poll;phase='Recherche…';notify();
  const deadline=setTimeout(()=>controller.abort(),15000);
  try{
   let received=new Map(),successful=0;
   for(const endpoint of [url,...areaUrls]){
    if(token!==generation||!isActive())return;
    try{
     const response=await root.fetch(endpoint,{signal:controller.signal,cache:'no-store'});
     if(token!==generation||!isActive())return;
     if(response.status===429){nextAllowed=Date.now()+retryDelay(response);phase='HTTP 429 · reprise ultérieure';break;}
     if(!response.ok)continue;
     const data=await response.json();if(token!==generation||!isActive())return;
     for(const [id,raw] of read(data,Date.now())){const old=received.get(id);if(!old||raw.time>old.time||(raw.time===old.time&&raw.dated))received.set(id,raw);}
     successful++;
    }catch(_){if(controller.signal.aborted)break;}
   }
   if(token!==generation||!isActive())return;
   const now=Date.now(),owners=new Map();
   for(const [id,raw] of received){if(!owners.has(raw.boat.name))owners.set(raw.boat.name,new Set());owners.get(raw.boat.name).add(id);}
   for(const [id,raw] of received){if(owners.get(raw.boat.name).size>1||[...rows.values()].some(e=>e.raw.boat.name===raw.boat.name&&e.raw.id!==id))continue;const old=rows.get(id);if(old&&old.raw.time>raw.time)continue;if(old&&old.raw.time===raw.time&&old.raw.dated&&!raw.dated)continue;rows.set(id,merge(raw,old,now));}
   if(!phase.startsWith('HTTP 429'))phase=successful?(received.size?'Dernières positions disponibles':'Aucune position reçue'):'Relevé indisponible';
   if(!fitted)fit();
  }catch(_){if(token===generation)phase='Relevé indisponible';}
  finally{clearTimeout(deadline);if(token===generation){request=null;notify();schedule();}}
 }
 function close(){if(!opened)return;opened=false;cancel();fitted=false;root.nauticCloseAISPopups?.();root.nauticRestoreRaceChart?.();notify();}
 function open(){
  if(opened){fit();return;}
  opened=true;fitted=false;root.nauticMapFreePan=true;root.nauticAISRaceStart?.();
  root.nauticPrepareRaceChart?.();notify();
  // Move an already loaded chart immediately to the race area, then fit
  // received positions once (later refreshes respect the user's camera).
  if(rows.size||Date.now()<nextAllowed)fit();
  refresh();schedule();
 }
 root.NauticRace={active:()=>opened,rows:materialize,fleet,phase:()=>phase,color:id=>rows.get(id)?.raw.boat.color||fleet.find(b=>b.id===id)?.color,course,fit,close};
 root.nauticOpenRace=open;root.nauticCloseRace=close;
 root.nauticRaceInitialView=()=>opened?{center:{lat:20,lng:5},zoom:1.55,pitch:0,bearing:0}:null;
 root.nauticRaceForeground=value=>{foreground=String(value)!=='false';if(!opened)return;if(!foreground)cancel();else{notify();refresh();schedule();}};
 doc.addEventListener('visibilitychange',()=>{if(!opened)return;if(doc.hidden)cancel();else{notify();refresh();schedule();}});
 root.addEventListener('nauticaisready',()=>{if(opened&&!fitted&&(rows.size||!request&&phase!=='Recherche…'))fit();});
 root.addEventListener('nauticstartupmap',()=>{if(opened&&!fitted&&(rows.size||!request&&phase!=='Recherche…'))fit();});
 root.addEventListener('nauticmapfollow',close);
 root.addEventListener('pagehide',()=>{if(opened)cancel();});
})(typeof window==='undefined'?globalThis:window);
