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
 const title='Sydney–Hobart 2026',logo='https://images.cycaracing.com/crops%28600%2C0%29/media/3452156/rolex_sydney_hobart_event_logo_year_rgb.png';
 // Estimated line-honours order, NOT handicap or official results. Project
 // known positions onto the indicative course, penalizing off-track distance.
 const courseStart=Date.parse('2026-12-26T02:00:00Z'),rad=Math.PI/180,metre=6371000*rad;
 function raceProgress(p){
  if(!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon))return null;
  let elapsed=0,best=null;
  for(let i=1;i<course.length;i++){
   const a=course[i-1],b=course[i],k=Math.cos((a[1]+b[1])*rad/2)*metre,dx=(b[0]-a[0])*k,dy=(b[1]-a[1])*metre,x=(p.lon-a[0])*k,y=(p.lat-a[1])*metre,len=Math.hypot(dx,dy),t=Math.max(0,Math.min(1,(x*dx+y*dy)/(len*len))),d=Math.hypot(x-t*dx,y-t*dy);
   if(!best||d<best.offset)best={progress:elapsed+t*len,offset:d};
   elapsed+=len;
  }
  return best&&best.offset<=100000?{...best,remaining:elapsed-best.progress+best.offset}:null;
 }
 function estimatedRanks(rows,now=Date.now()){
  const ranked=rows.filter(r=>r.raceVisible!==false&&Number.isFinite(r.time)&&r.time>=courseStart&&now-r.time<=86400000).map(r=>({r,measure:raceProgress(r)})).filter(x=>x.measure);
  ranked.sort((a,b)=>a.measure.remaining-b.measure.remaining||Number(b.r.raceDated)-Number(a.r.raceDated)||b.r.time-a.r.time||String(a.r.mmsi).localeCompare(String(b.r.mmsi)));
  return new Map(ranked.map(({r},i)=>[String(r.mmsi),i+1]));
 }
 const poll=120000,backgroundPoll=300000,day=86400000,positionTypes=new Set(['PositionReport','StandardClassBPositionReport','ExtendedClassBPositionReport','LongRangeAisBroadcastMessage']);
 function read(data,now=Date.now(),learned=new Map()){
  const out=new Map(),claimed=new Map(),ambiguous=new Set();
  if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Invalid AIS response');
  for(const f of data.features){
   const p=f?.properties||{},id=String(p.mmsi??f?.id),xy=f?.geometry?.coordinates,time=Date.parse(p.seen);
   const named=byName.get(normalize(p.name)),boat=fleet.find(b=>b.id===id)||learned.get(id)||(!named?.id?named:null);
   if(!boat||!/^\d{9}$/.test(id)||f?.geometry?.type!=='Point'||!Array.isArray(xy)||!Number.isFinite(xy[0])||!Number.isFinite(xy[1])||Math.abs(xy[0])>180||Math.abs(xy[1])>90||!Number.isFinite(time)||time>now+30000)continue;
   const dated=positionTypes.has(p.msg_type),speed=Number.isFinite(p.sog)&&p.sog>=0&&p.sog<102.3?p.sog:null,course=Number.isFinite(p.cog)&&p.cog>=0&&p.cog<360?p.cog:null;
   if(!boat.id&&(xy[0]<145.5||xy[0]>156||xy[1]<-44.5||xy[1]>-32.5))continue;
   if(claimed.has(boat.name)&&claimed.get(boat.name)!==id){ambiguous.add(boat.name);out.delete(claimed.get(boat.name));continue;}if(ambiguous.has(boat.name))continue;claimed.set(boat.name,id);
   const row={id,boat,lat:xy[1],lon:xy[0],time,dated,speed,course,feature:f};
   if(!out.has(id)||dated&&!out.get(id).dated||dated===out.get(id).dated&&out.get(id).time<time)out.set(id,row);
  }
  return out;
 }
 function directBatch(ids,cursor=0){
  const pool=[...new Set([...Object.values(known),...ids])].filter(id=>/^\d{9}$/.test(id));
  const take=Math.min(5,pool.length),batch=Array.from({length:take},(_,i)=>pool[(cursor+i)%pool.length]);
  return {url:base+'mmsi='+batch.join(','),next:cursor+take};
 }
 function appearance(row,now=Date.now()){
  const age=Math.max(0,now-row.time);
  return {visible:age<=day,opacity:!row.dated ? .8 : age<=300000 ? 1 : age<=3600000 ? .9 : .75};
 }
 function reportCadence(observations){
  const times=[...new Set(observations.map(p=>p.time).filter(Number.isFinite))].sort((a,b)=>a-b).slice(-9),gaps=[];
  for(let i=1;i<times.length;i++){const gap=(times[i]-times[i-1])/1000;if(gap>=2&&gap<=1800)gaps.push(gap);}
  return gaps.length?gaps.reduce((a,b)=>a+b,0)/gaps.length:null;
 }
 function predictionLifetime(mean,max=1800){return Math.min(max,Number.isFinite(mean)?Math.max(120,mean):300);}
 function gapDistance(a,b){const rad=Math.PI/180,h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;return 12742000*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));}
 // Split a measured track on long gaps or implausible jumps. Connecting
 // distinct AIS fixes with straight lines is only an interpolation.
 function trackSegments(observations,now=Date.now(),mean=reportCadence(observations)){
  const pts=observations.filter(p=>Number.isFinite(p.time)&&p.time>=courseStart&&now-p.time<=6*3600000&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)).slice(-180),segments=[];let run=[];
  const maxGap=Math.max(300,Math.min(1800,3*(mean??120)));
  for(const p of pts){const a=run.at(-1),dt=a?(p.time-a.time)/1000:0;
   if(a&&(dt<=0||dt>maxGap||gapDistance(a,p)/dt*3.6>100)){if(run.length>1)segments.push(run);run=[];}
   run.push(p);
  }
  if(run.length>1)segments.push(run);
  return segments;
 }
 function racePrediction(r,M,now=Date.now(),lifetime=300){
  if(!r?.raceDated||!Number.isFinite(r.time))return null;
  const age=(now-r.time)/1000;if(age<.5||age>lifetime)return null;
  let speed=r.speed,course=r.course;
  const prev=r.previous,dt=prev?(r.time-prev.time)/1000:0;
  if(prev&&dt>=2&&dt<=Math.max(900,lifetime*2)){
   const rad=Math.PI/180,h=Math.sin((r.lat-prev.lat)*rad/2)**2+Math.cos(prev.lat*rad)*Math.cos(r.lat*rad)*Math.sin((r.lon-prev.lon)*rad/2)**2,distance=12742000*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
   if(Number.isFinite(distance)&&distance>=10&&distance/dt*3.6<=100){if(!Number.isFinite(course))course=M.bearing(prev,r);if(!Number.isFinite(speed))speed=distance/dt*3.6;}
  }
  if(!Number.isFinite(speed)||speed<.7||speed>100||!Number.isFinite(course))return null;
  const q=M.advance(r,course,speed/3.6*age);
  return {...q,course,path:[{lat:r.lat,lon:r.lon},q],approximate:true,opacity:Math.max(.15,.42-.27*age/lifetime)};
 }
 function retryDelay(response,now=Date.now()){
  const raw=response?.headers?.get?.('Retry-After'),seconds=raw===null||raw===undefined||raw===''?NaN:Number(raw),date=Date.parse(raw);
  return Math.max(600000,Number.isFinite(seconds)?seconds*1000:Number.isFinite(date)?date-now:0);
 }
 const api={fleet,url,areaUrls,course,title,logo,raceProgress,estimatedRanks,read,appearance,racePrediction,reportCadence,predictionLifetime,trackSegments,retryDelay,directBatch,poll,backgroundPoll,day};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
 const doc=root.document;
 if(!doc)return;
 const C=root.NauticAISCore;
 let rows=new Map(),request=null,timer=0,nextAllowed=0,opened=false,tracking=false,foreground=true,generation=0,fitted=false,landed=false,flightGeneration=0,phase='Recherche…',directCursor=0;
 // The session is opt-in. Leaving the chart does not stop reception.
 // A reduced WebView may be throttled or suspended by Android; no extra service.
 const isActive=()=>tracking;
 // The corridor request serves everyone: only slow the collection when
 // several boats have known cadences and none needs the two-minute poll.
 const interval=()=>{if(!foreground||doc.hidden)return backgroundPoll;const means=[...rows.values()].map(e=>reportCadence(e.observations||[])).filter(Number.isFinite);return means.length>=3&&means.every(n=>n>120)?Math.min(backgroundPoll,Math.round(means.reduce((a,b)=>a+b,0)/means.length*1000)):poll;};
 function notify(force=false){if(!opened&&!force)return;root.dispatchEvent(new Event('nautic-race-change'));}
 function materialize(now=Date.now()){
  const entries=[...rows.values()].map(({raw,ais})=>({...ais,raceDated:raw.dated,raceOpacity:appearance(raw,now).opacity,raceVisible:appearance(raw,now).visible,reportMean:reportCadence(rows.get(raw.id)?.observations||[])}));
  const ranks=estimatedRanks(entries,now);
  return entries.map(r=>({...r,estimatedRank:ranks.get(String(r.mmsi))??null}));
 }
 function merge(raw,old,now){
  const metadata=C?.featureParticulars(raw.feature,old?.ais||{})||{};
  const hullType=raw.feature?.properties?.hull_type??raw.feature?.properties?.hullType??old?.ais.hullType;
  if(!raw.dated&&old?.raw.dated&&now-old.raw.time<=day)return {...old,ais:{...old.ais,...Object.fromEntries(['length','beam','lengthAtLeast','beamAtLeast','shipType'].filter(k=>metadata[k]!==undefined).map(k=>[k,metadata[k]])),hullType}};
  const prior=old?.raw.dated?old.ais:null;
  // A static message may contain cached coordinates, not a timed position.
  // Never use it to create a measured displacement or a ghost.
  const parsed=raw.dated?C?.fromFeature(raw.feature,prior,now,Math.max(day,now-raw.time)):null;
  const ais=parsed||{...metadata,mmsi:raw.id,lat:raw.lat,lon:raw.lon,time:raw.time,speed:raw.dated&&raw.speed!==null?raw.speed*1.852:null,course:raw.dated?raw.course:null,heading:null,snapshot:raw.dated};
  const boat=raw.boat;
  const observations=(old?.observations||[]).filter(p=>now-p.time<=6*3600000);
  if(raw.dated&&(!observations.length||raw.time>observations.at(-1).time))observations.push({lat:raw.lat,lon:raw.lon,time:raw.time});
  // Remember real positions, not estimates or static-message coordinates.
  const history=observations.slice(-180);
  return {raw,observations:history,trackCache:null,ais:{...metadata,...ais,name:boat.name,hullType,raceSailboat:true,maxDraught:C?.maxDraught(old?.ais.maxDraught||{},metadata)||{}}};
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
   const ordered=fleetPoints.slice().sort((a,b)=>C.distance(a,centre)-C.distance(b,centre)),n=Math.max(1,Math.ceil(ordered.length*.8));bounds=ordered.slice(0,n);for(const leader of visible.filter(r=>r.estimatedRank>=1&&r.estimatedRank<=3))if(!bounds.includes(leader))bounds.push(leader);}
  const flight=++flightGeneration;landed=false;
  const arrived=()=>{if(opened&&flight===flightGeneration){landed=true;notify();}};
  if(root.nauticFitRaceFleet?.(bounds,centre,arrived)){fitted=true;return true;}return false;
 }
 function cancel(){clearTimeout(timer);timer=0;generation++;request?.abort();request=null;}
 function schedule(){clearTimeout(timer);if(!isActive())return;timer=setTimeout(refresh,Math.max(1000,nextAllowed-Date.now()));}
 async function refresh(){
  if(!isActive()||request)return;
  if(Date.now()<nextAllowed){schedule();return;}
  const token=++generation,controller=new AbortController();request=controller;nextAllowed=Date.now()+interval();phase='Recherche…';notify();
  const deadline=setTimeout(()=>controller.abort(),15000);
  try{
   let received=new Map(),successful=0;
   // Rotate the direct MMSI batch over recognized entrants, without adding
   // any requests to the existing two corridor queries.
   const learned=new Map([...rows].map(([id,e])=>[id,e.raw.boat])),direct=directBatch(learned.keys(),directCursor);
   directCursor=direct.next;
   for(const endpoint of [direct.url,...areaUrls]){
    if(token!==generation||!isActive())return;
    try{
     const response=await root.fetch(endpoint,{signal:controller.signal,cache:'no-store'});
     if(token!==generation||!isActive())return;
     if(response.status===429){nextAllowed=Date.now()+retryDelay(response);phase='HTTP 429 · reprise ultérieure';break;}
     if(!response.ok)continue;
     const data=await response.json();if(token!==generation||!isActive())return;
     for(const [id,raw] of read(data,Date.now(),learned)){const old=received.get(id);if(!old||raw.dated&&!old.dated||raw.dated===old.dated&&raw.time>=old.time)received.set(id,raw);}
     successful++;
    }catch(_){if(controller.signal.aborted)break;}
   }
   if(token!==generation||!isActive())return;
   const now=Date.now(),owners=new Map();
   for(const [id,raw] of received){if(!owners.has(raw.boat.name))owners.set(raw.boat.name,new Set());owners.get(raw.boat.name).add(id);}
   for(const [id,raw] of received){if(owners.get(raw.boat.name).size>1||[...rows.values()].some(e=>e.raw.boat.name===raw.boat.name&&e.raw.id!==id))continue;const old=rows.get(id);if(old&&old.raw.dated===raw.dated&&old.raw.time>raw.time)continue;if(old&&old.raw.time===raw.time&&old.raw.dated&&!raw.dated)continue;rows.set(id,merge(raw,old,now));}
   if(!phase.startsWith('HTTP 429'))phase=successful?(received.size?'Dernières positions disponibles':'Aucune position reçue'):'Relevé indisponible';
   if(!fitted)fit();
  }catch(_){if(token===generation)phase='Relevé indisponible';}
  finally{clearTimeout(deadline);if(token===generation){request=null;notify();schedule();}}
 }
 function close(){if(!opened)return;opened=false;fitted=false;landed=false;flightGeneration++;root.nauticCloseAISPopups?.();root.nauticRestoreRaceChart?.();notify(true);}
 function stop(){tracking=false;cancel();close();notify(true);}
 function open(){
  if(opened){fit();return;}
  opened=true;tracking=true;fitted=false;root.nauticMapFreePan=true;root.nauticAISRaceStart?.();
  root.nauticPrepareRaceChart?.();notify();
  // Move an already loaded chart immediately to the race area, then fit
  // received positions once (later refreshes respect the user's camera).
  if(rows.size||Date.now()<nextAllowed)fit();
  refresh();schedule();
 }
 function tracks(id,now=Date.now()){
  const entry=rows.get(String(id));if(!entry)return [];
  // One cached geometry per boat per minute, no rebuilding hundreds of
  // points for each one-second ghost redraw.
  const key=Math.floor(now/60000);
  if(entry.trackCache?.key!==key){const coords=trackSegments(entry.observations||[],now).map(segment=>segment.map(p=>[p.lon,p.lat]));entry.trackCache={key,coords};}
  return entry.trackCache.coords;
 }
 root.NauticRace={title,logo,leaderCards:()=>opened&&landed,tracks,predictionLifetime,active:()=>opened,tracking:()=>tracking,stop,observations:id=>(rows.get(String(id))?.observations||[]).slice(),rows:materialize,fleet,phase:()=>phase,prediction:racePrediction,color:id=>rows.get(id)?.raw.boat.color||fleet.find(b=>b.id===id)?.color,course,fit,close};
 // One original event identity for every entrance, with a readable fallback
 // when the official image cannot load (offline, server unavailable).
 function decorateButton(button){
  if(!button||button.querySelector('.nautic-race-entry-logo'))return;
  const fallback=doc.createElement('span');fallback.textContent=button.textContent;
  const img=doc.createElement('img');img.className='nautic-race-entry-logo';img.alt=title;img.referrerPolicy='no-referrer';img.hidden=true;
  button.replaceChildren(fallback,img);
  img.onload=()=>{img.hidden=false;fallback.hidden=true;};
  img.onerror=()=>{img.hidden=true;fallback.hidden=false;};img.src=logo;
 }
 root.NauticRace.decorateButton=decorateButton;
 for(const id of ['nauticRaceOpen','mapRaceRecenter'])decorateButton(doc.getElementById(id));
 root.nauticOpenRace=open;root.nauticCloseRace=close;root.nauticStopRace=stop;
 root.nauticRaceInitialView=()=>opened?{center:{lat:20,lng:5},zoom:1.55,pitch:0,bearing:0}:null;
 root.nauticRaceForeground=value=>{foreground=String(value)!=='false';if(!tracking)return;if(foreground){notify();refresh();}schedule();};
 doc.addEventListener('visibilitychange',()=>{if(!tracking)return;if(!doc.hidden){notify();refresh();}schedule();});
 root.addEventListener('nauticaisready',()=>{if(opened&&!fitted&&(rows.size||!request&&phase!=='Recherche…'))fit();});
 root.addEventListener('nauticstartupmap',()=>{if(opened&&!fitted&&(rows.size||!request&&phase!=='Recherche…'))fit();});
 root.addEventListener('nauticmapfollow',close);
 root.addEventListener('pagehide',()=>{tracking=false;cancel();});
})(typeof window==='undefined'?globalThis:window);
