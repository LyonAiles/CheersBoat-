/* Observed coordinated departures, not a confirmed tow or a collision prediction. */
(function(root){
 const C=root.NauticAISCore||(typeof require==='function'?require('./nautic-ais-core.js'):null),M=root.NauticAISMotion||(typeof require==='function'?require('./nautic-ais-motion.js'):null);
 const fresh=(r,now)=>C.valid(r)&&Number.isFinite(r.time)&&r.time<=now+5000&&now-r.time<=150000;
 const stopped=r=>Number.isFinite(r?.speed)&&r.speed<=1;
 const moving=r=>Number.isFinite(r?.speed)&&r.speed>=1.5;
 const cargo=r=>r?.shipType>=70&&r.shipType<=89&&r.length>=60&&!r.lengthAtLeast;
 const tug=r=>[31,32,52].includes(r?.shipType);
 const name=r=>String(r.name||r.mmsi).replace(/[\r\n]+/g,' ').slice(0,80);
 const sameCourse=(a,b)=>M.angle(a,b)<=45;
 const maxRange=c=>Math.min(500,c.length+150);
 function ahead(c,t,course){
  const d=C.distance(c,t);if(d>maxRange(c)||d<15||!Number.isFinite(course))return false;
  const delta=M.angle(M.bearing(c,t),course)*Math.PI/180,along=d*Math.cos(delta),across=d*Math.sin(delta);
  const nose=Number.isFinite(c.bowOffset)?Math.max(10,c.bowOffset-20):Math.max(15,c.length*.2);
  return along>=nose&&across<=Math.max(35,(c.beam||20)/2+30);
 }
 function alongside(c,t,course){
  const d=C.distance(c,t);if(d>maxRange(c)||d<15||!Number.isFinite(course))return false;
  const angle=M.angle(M.bearing(c,t),course)*Math.PI/180,along=d*Math.cos(angle),across=d*Math.sin(angle);
  const bow=Number.isFinite(c.bowOffset)?c.bowOffset:c.length/2;
  return along>=-(c.length-bow)-100&&along<=bow+100&&across<=(c.beam||20)/2+45;
 }
 // Compare actual AIS positions at shared times. Interpolation only within
 // recorded segments; ghosts/extrapolated positions never enter this decision.
 function at(samples,time){
  for(let i=1;i<samples.length;i++){
   const a=samples[i-1],b=samples[i];if(time<a.time||time>b.time||b.time<=a.time)continue;
   const f=(time-a.time)/(b.time-a.time);
   return {lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f};
  }
  return null;
 }
 function ongoingPair(cTrack,tTrack){
  const c=cTrack.row,t=tTrack.row,cs=cTrack.samples||[],ts=tTrack.samples||[];
  if(cs.length<3||ts.length<3||!moving(c)||!moving(t)||Math.abs(c.speed-t.speed)>5)return null;
  const coherent=(ss,min)=>ss.slice(1).every((b,i)=>{
   const a=ss[i],dt=(b.time-a.time)/1000,d=C.distance(a,b);
   return moving(a)&&moving(b)&&dt>=5&&dt<=420&&d>=min&&d/dt<=15;
  });
  if(!coherent(cs,25)||!coherent(ts,15))return null;
  const start=Math.max(cs[0].time,ts[0].time),end=Math.min(c.time,t.time);
  if(end-start<30000||Math.max(c.time,t.time)-end>120000)return null;
  const c0=at(cs,start),c1=at(cs,end),t0=at(ts,start),t1=at(ts,end);
  if(!c0||!c1||!t0||!t1||C.distance(c0,c1)<30||C.distance(t0,t1)<20)return null;
  const cc=M.bearing(c0,c1),tc=M.bearing(t0,t1);
  if(!sameCourse(cc,tc)||!sameCourse(cc,c.course??cc)||!sameCourse(tc,t.course??tc))return null;
  for(const ss of [cs,ts])if(ss.slice(1).some((b,i)=>!sameCourse(M.bearing(ss[i],b),ss===cs?cc:tc)))return null;
  const a={...c,...c0},b={...c,...c1};
  const d0=C.distance(a,t0),d1=C.distance(b,t1);
  if(Math.abs(d0-d1)>Math.min(50,Math.max(20,d0*.2)))return null;
  const forward=ahead(a,t0,cc)&&ahead(b,t1,cc);
  if(!forward&&!(alongside(a,t0,cc)&&alongside(b,t1,cc)))return null;
  return {forward};
 }
 function gate(){
  const tracks=new Map(),sessions=new Map(),reported=new Map();
  function observe(r,{now=Date.now(),own=null}={}){
   if(!fresh(r,now)||(!cargo(r)&&!tug(r)))return [];
   const id=String(r.mmsi),old=tracks.get(id);
   if(old&&old.row.time>=r.time){if(old.row.time===r.time)old.row={...old.row,...r};return [];}
   if(old&&r.time-old.row.time>180000)for(const [k,v]of sessions)if(!v.alerted&&(v.cargo===id||v.tug===id))sessions.delete(k);
   let still=stopped(r)?(old&&stopped(old.row)&&old.still&&r.time-old.row.time<=180000&&C.distance(old.still,r)<=30?old.still:{lat:r.lat,lon:r.lon,time:r.time}):null;
   const point={lat:r.lat,lon:r.lon,time:r.time,speed:r.speed};
   const samples=old&&r.time-old.row.time<=420000?[...(old.samples||[{lat:old.row.lat,lon:old.row.lon,time:old.row.time,speed:old.row.speed}]),point].slice(-3):[point];
   tracks.set(id,{row:r,still,samples});
   for(const [k,v]of tracks)if(now-v.row.time>600000)tracks.delete(k);
   while(tracks.size>300)tracks.delete(tracks.keys().next().value);
   for(const [k,v]of sessions)if(now-v.updated>900000)sessions.delete(k);
   for(const [k,v]of reported)if(now-v>1800000&&![...sessions.values()].some(s=>s.cargo===k&&now-s.updated<=180000))reported.delete(k);
   const nearby=[...tracks.values()].filter(v=>fresh(v.row,now)),cargos=nearby.filter(v=>cargo(v.row)),tugs=nearby.filter(v=>tug(v.row)),events=[];
   for(const cTrack of cargos){
    const c=cTrack.row,cid=String(c.mmsi);
    const waiting=cTrack.still&&c.time-cTrack.still.time>=30000;
    if(waiting&&reported.has(cid)&&c.time-cTrack.still.time>=180000){
     reported.delete(cid);for(const [k,v]of sessions)if(v.cargo===cid)sessions.delete(k);
    }
    const pairs=()=>[...sessions.values()].filter(s=>s.cargo===cid);
    if(waiting&&!reported.has(cid)){
     const candidates=tugs.filter(v=>stopped(v.row)&&Math.abs(v.row.time-c.time)<=150000&&C.distance(c,v.row)<=maxRange(c)&&C.distance(c,v.row)>=15);
     const fronts=candidates.filter(v=>!Number.isFinite(c.heading)||ahead(c,v.row,c.heading));
     if(fronts.length){
      for(const v of candidates){
       const t=v.row,tid=String(t.mmsi),primary=fronts.includes(v),key=cid+'|'+tid;
       if(!primary&&!alongside(c,t,c.heading)||sessions.has(key))continue;
       sessions.set(key,{cargo:cid,tug:tid,primary,cargo0:{lat:c.lat,lon:c.lon,time:c.time},tug0:{lat:t.lat,lon:t.lon,time:t.time},updated:now,alerted:false,phase:'waiting'});
      }
     }
    }
    const matched=[],present=[];
    for(const s of pairs()){
     const t=tracks.get(s.tug)?.row;
     if(!fresh(t,now)||Math.abs(c.time-t.time)>150000||C.distance(c,t)>maxRange(c)+60)continue;
     present.push(t);
     if(stopped(c)&&stopped(t)){s.updated=now;s.phase='waiting';continue;}
     const dc=C.distance(s.cargo0,c),dt=C.distance(s.tug0,t),spanC=(c.time-s.cargo0.time)/1000,spanT=(t.time-s.tug0.time)/1000;
     if(!moving(c)||!moving(t)||dc<25||dt<15||spanC<=0||spanT<=0||dc/spanC>15||dt/spanT>15)continue;
     const cc=M.bearing(s.cargo0,c),tc=M.bearing(s.tug0,t);
     if(!sameCourse(cc,tc)||Math.abs(c.speed-t.speed)>5)continue;
     const forward=ahead(c,t,cc);
     if(!forward&&!(s.primary===false&&alongside(c,t,cc)))continue;
     s.updated=now;s.phase='moving';matched.push({s,t,forward});
    }
    // A restart, installation or sparse AIS cadence may hide the initial
    // stop. A verified group already underway is still safety-relevant,
    // but must not be announced as an observed departure.
    const ongoingMatches=[];
    for(const tTrack of tugs){
     const t=tTrack.row,tid=String(t.mmsi);
     if(C.distance(c,t)>maxRange(c)+180)continue;
     const evidence=ongoingPair(cTrack,tTrack);if(!evidence)continue;
     ongoingMatches.push({t,tid,forward:evidence.forward});
    }
    const hasObservedFront=matched.some(v=>v.forward&&!v.s.inferred);
    const underway=!hasObservedFront&&(matched.some(v=>v.forward)||ongoingMatches.some(v=>v.forward));
    if(underway||hasObservedFront){
     for(const v of ongoingMatches){
      // An astern/side-only pair is not sufficient by itself.
      if(matched.some(q=>q.s.tug===v.tid))continue;
      const key=cid+'|'+v.tid;
      let s=sessions.get(key);
      if(!s){s={cargo:cid,tug:v.tid,primary:v.forward,inferred:true,cargo0:{lat:c.lat,lon:c.lon,time:c.time},tug0:{lat:v.t.lat,lon:v.t.lon,time:v.t.time},alerted:reported.has(cid)};sessions.set(key,s);}
      s.updated=now;s.phase='moving';
      matched.push({s,t:v.t,forward:v.forward});
      if(!present.some(t=>String(t.mmsi)===v.tid))present.push(v.t);
     }
    }
    const ownFresh=C.valid(own)&&Number.isFinite(own.t)&&now-own.t<=60000&&now-own.t>=-5000&&Number.isFinite(own.acc)&&own.acc<=80;
    const eligible=ownFresh?matched.filter(v=>C.distance(own,v.t)<=10000):[];
    if(reported.has(cid)||!ownFresh||C.distance(own,c)>10000||!eligible.some(v=>v.forward))continue;
    reported.set(cid,now);for(const s of pairs())s.alerted=true;
    const names=eligible.map(v=>name(v.t));
    const neighboring=new Set(present.map(t=>String(t.mmsi)));
    for(const v of tugs){const t=v.row;if(C.distance(c,t)<=maxRange(c)+60)neighboring.add(String(t.mmsi));}
    events.push({kind:underway?'ongoing':'departure',cargo:cid,tug:eligible[0].s.tug,tugs:eligible.map(v=>v.s.tug),cargoName:name(c),tugName:names.join(' + '),tugNames:names,nearbyTugs:neighboring.size,time:now,distance:Math.round(Math.min(C.distance(own,c),...eligible.map(v=>C.distance(own,v.t))))});
   }
   return events;
  }
  function associated(r,now=Date.now()){const id=String(r?.mmsi);return [...sessions.values()].some(s=>{if(s.cargo!==id&&s.tug!==id||now-s.updated>180000)return false;const c=tracks.get(s.cargo)?.row,t=tracks.get(s.tug)?.row;return fresh(c,now)&&fresh(t,now)&&C.distance(c,t)<=maxRange(c)+60;});}
  function report(r,now=Date.now()){
   const id=String(r?.mmsi);
   const relevant=[...sessions.values()].filter(s=>{
    if((s.cargo!==id&&s.tug!==id)||now-s.updated>180000)return false;
    const c=tracks.get(s.cargo)?.row,t=tracks.get(s.tug)?.row;if(!fresh(c,now)||!fresh(t,now)||C.distance(c,t)>maxRange(c)+60)return false;
    return s.phase==='moving'||stopped(c)&&stopped(t);
   });
   if(!relevant.length)return null;
   return {label:relevant.some(s=>s.phase==='moving')?'Assistance probable':'Assistance possible',level:1,color:'#ffc45c',stage:'Suspicion',reason:'Positions et mouvements AIS compatibles ; remorquage non confirmé.'};
  }
  function remember(e){if(!e||!/^\d{9}$/.test(e.cargo)||!Number.isFinite(e.time))return;reported.set(e.cargo,e.time);for(const s of sessions.values())if(s.cargo===e.cargo)s.alerted=true;}
  function saved(){return {tracks:[...tracks],sessions:[...sessions],reported:[...reported]};}
  function restore(data,now=Date.now()){
   if(!data)return;
   for(const [id,v]of data.tracks||[])if(v?.row&&fresh(v.row,now)&&(!tracks.has(id)||tracks.get(id).row.time<v.row.time))tracks.set(id,v);
   for(const [id,v]of data.sessions||[])if(v&&now-v.updated<=180000&&(!sessions.has(id)||sessions.get(id).updated<v.updated))sessions.set(id,v);
   for(const [id,t]of data.reported||[])if(Number.isFinite(t)&&now-t<=1800000&&t>(reported.get(id)||0))reported.set(id,t);
  }
  return {observe,report,associated,remember,saved,restore,clear(){tracks.clear();sessions.clear();reported.clear();}};
 }
 const guidance='Garder ses distances. Ne pas passer entre les navires. Vérifier visuellement la manœuvre et contacter le convoi par VHF si nécessaire.';
 const title=e=>e?.kind==='ongoing'?'Assistance en cours probable':'Départ assisté probable';
 const api={gate,guidance,title};if(typeof module!=='undefined')module.exports=api;else root.NauticAISTow=api;
})(globalThis);
