/* Opt-in race feed; the normal chart/AIS renderer consumes a separate fleet.
 * Race reports never enter the navigation cache, alerts or GPS watch. */
(function(root){
 'use strict';
 const fleet=[
  {id:'503180620',name:'First Light',color:'#61c9f3'},
  {id:'503204210',name:'Min River',color:'#f9c86b'},
  {id:'503097760',name:'Disko Trooper',color:'#7ce1af'},
  {id:'503118290',name:'Wild Thing 100',color:'#f297a4'},
  {id:'503075540',name:'Roaring Forty',color:'#c6b6ff'}
 ];
 const url='https://ais.openwaters.io/v1/vessels?mmsi='+fleet.map(b=>b.id).join(',');
 const poll=120000,day=86400000,positionTypes=new Set(['PositionReport','StandardClassBPositionReport','ExtendedClassBPositionReport','LongRangeAisBroadcastMessage']);
 function read(data,now=Date.now()){
  const out=new Map();
  if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Invalid AIS response');
  for(const f of data.features){
   const p=f?.properties||{},id=String(p.mmsi??f?.id),xy=f?.geometry?.coordinates,time=Date.parse(p.seen);
   if(!fleet.some(b=>b.id===id)||f?.geometry?.type!=='Point'||!Array.isArray(xy)||!Number.isFinite(xy[0])||!Number.isFinite(xy[1])||Math.abs(xy[0])>180||Math.abs(xy[1])>90||!Number.isFinite(time)||time>now+30000)continue;
   const dated=positionTypes.has(p.msg_type),speed=Number.isFinite(p.sog)&&p.sog>=0&&p.sog<102.3?p.sog:null,course=Number.isFinite(p.cog)&&p.cog>=0&&p.cog<360?p.cog:null;
   const row={id,lat:xy[1],lon:xy[0],time,dated,speed,course,feature:f};
   if(!out.has(id)||out.get(id).time<time)out.set(id,row);
  }
  return out;
 }
 function appearance(row,now=Date.now()){
  const age=Math.max(0,now-row.time);
  return {visible:age<=day,opacity:!row.dated ? .45 : age<=300000 ? 1 : age<=3600000 ? .72 : .38};
 }
 function retryDelay(response,now=Date.now()){
  const raw=response?.headers?.get?.('Retry-After'),seconds=raw===null||raw===undefined||raw===''?NaN:Number(raw),date=Date.parse(raw);
  return Math.max(600000,Number.isFinite(seconds)?seconds*1000:Number.isFinite(date)?date-now:0);
 }
 const api={fleet,url,read,appearance,retryDelay,poll,day};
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
  const boat=fleet.find(b=>b.id===raw.id);
  return {raw,ais:{...metadata,...ais,name:boat.name,maxDraught:C?.maxDraught(old?.ais.maxDraught||{},metadata)||{}}};
 }
 function fit(){
  if(!opened)return false;
  const dated=materialize().filter(r=>r.raceVisible&&r.raceDated);
  if(!dated.length)return false;
  if(root.nauticFitRaceFleet?.(dated)){fitted=true;return true;}return false;
 }
 function cancel(){clearTimeout(timer);timer=0;generation++;request?.abort();request=null;}
 function schedule(){clearTimeout(timer);if(!isActive())return;timer=setTimeout(refresh,Math.max(1000,nextAllowed-Date.now()));}
 async function refresh(){
  if(!isActive()||request)return;
  if(Date.now()<nextAllowed){schedule();return;}
  const token=++generation,controller=new AbortController();request=controller;nextAllowed=Date.now()+poll;phase='Recherche…';notify();
  const deadline=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await root.fetch(url,{signal:controller.signal,cache:'no-store'});
   if(token!==generation||!isActive())return;
   if(response.status===429){nextAllowed=Date.now()+retryDelay(response);phase='HTTP 429 · reprise ultérieure';return;}
   if(!response.ok)throw Error('HTTP '+response.status);
   const now=Date.now(),received=read(await response.json(),now);
   if(token!==generation||!isActive())return;
   for(const [id,raw] of received){const old=rows.get(id);if(old&&old.raw.time>raw.time)continue;if(old&&old.raw.time===raw.time&&old.raw.dated&&!raw.dated)continue;rows.set(id,merge(raw,old,now));}
   phase=received.size?'Dernières positions disponibles':'Aucune position reçue';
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
  if(!fit())root.nauticFitRaceFleet?.([{lat:-33.86,lon:151.22},{lat:-42.88,lon:147.33}]);
  refresh();schedule();
 }
 root.NauticRace={active:()=>opened,rows:materialize,fleet,phase:()=>phase,color:id=>fleet.find(b=>b.id===id)?.color,fit,close};
 root.nauticOpenRace=open;root.nauticCloseRace=close;
 root.nauticRaceInitialView=()=>opened?{center:{lat:-37.5,lng:150},zoom:5,pitch:0,bearing:0}:null;
 root.nauticRaceForeground=value=>{foreground=String(value)!=='false';if(!opened)return;if(!foreground)cancel();else{notify();refresh();schedule();}};
 doc.addEventListener('visibilitychange',()=>{if(!opened)return;if(doc.hidden)cancel();else{notify();refresh();schedule();}});
 root.addEventListener('nauticaisready',()=>{if(opened&&!fitted)fit();});
 root.addEventListener('nauticstartupmap',()=>{if(opened&&!fitted)fit();});
 root.addEventListener('nauticmapfollow',close);
 root.addEventListener('pagehide',()=>{if(opened)cancel();});
})(typeof window==='undefined'?globalThis:window);
