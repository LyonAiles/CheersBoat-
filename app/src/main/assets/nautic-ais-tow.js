/* Observed coordinated departures, not a confirmed tow or a collision prediction. */
(function(root){
 const C=root.NauticAISCore||(typeof require==='function'?require('./nautic-ais-core.js'):null),M=root.NauticAISMotion||(typeof require==='function'?require('./nautic-ais-motion.js'):null);
 const fresh=(r,now)=>C.valid(r)&&Number.isFinite(r.time)&&r.time<=now+5000&&now-r.time<=90000;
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
 function gate(){
  const tracks=new Map(),sessions=new Map(),reported=new Map();
  function observe(r,{now=Date.now(),own=null}={}){
   if(!fresh(r,now)||(!cargo(r)&&!tug(r)))return [];
   const id=String(r.mmsi),old=tracks.get(id);
   if(old&&old.row.time>=r.time){if(old.row.time===r.time)old.row={...old.row,...r};return [];}
   if(old&&r.time-old.row.time>120000)for(const [k,v]of sessions)if(!v.alerted&&(v.cargo===id||v.tug===id))sessions.delete(k);
   let still=stopped(r)?(old&&stopped(old.row)&&old.still&&r.time-old.row.time<=180000&&C.distance(old.still,r)<=30?old.still:{lat:r.lat,lon:r.lon,time:r.time}):null;
   tracks.set(id,{row:r,still});
   for(const [k,v]of tracks)if(now-v.row.time>600000)tracks.delete(k);
   while(tracks.size>300)tracks.delete(tracks.keys().next().value);
   for(const [k,v]of sessions)if(now-v.updated>900000)sessions.delete(k);
   for(const [k,v]of reported)if(now-v>1800000)reported.delete(k);
   const nearby=[...tracks.values()].filter(v=>fresh(v.row,now)),cargos=nearby.filter(v=>cargo(v.row)),tugs=nearby.filter(v=>tug(v.row)),events=[];
   for(const cTrack of cargos){
    const c=cTrack.row,cid=String(c.mmsi);
    const waiting=cTrack.still&&c.time-cTrack.still.time>=30000;
    if(waiting&&reported.has(cid)&&c.time-cTrack.still.time>=180000){
     reported.delete(cid);for(const [k,v]of sessions)if(v.cargo===cid)sessions.delete(k);
    }
    const pairs=()=>[...sessions.values()].filter(s=>s.cargo===cid);
    if(waiting&&!reported.has(cid)){
     const candidates=tugs.filter(v=>stopped(v.row)&&Math.abs(v.row.time-c.time)<=90000&&C.distance(c,v.row)<=maxRange(c)&&C.distance(c,v.row)>=15);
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
     if(!fresh(t,now)||Math.abs(c.time-t.time)>90000||C.distance(c,t)>maxRange(c)+60)continue;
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
    const ownFresh=C.valid(own)&&Number.isFinite(own.t)&&now-own.t<=60000&&now-own.t>=-5000&&Number.isFinite(own.acc)&&own.acc<=80;
    const eligible=ownFresh?matched.filter(v=>C.distance(own,v.t)<=10000):[];
    if(reported.has(cid)||!ownFresh||C.distance(own,c)>10000||!eligible.some(v=>v.forward))continue;
    reported.set(cid,now);for(const s of pairs())s.alerted=true;
    const names=eligible.map(v=>name(v.t));
    events.push({cargo:cid,tug:eligible[0].s.tug,tugs:eligible.map(v=>v.s.tug),cargoName:name(c),tugName:names.join(' + '),tugNames:names,nearbyTugs:present.length,time:now,distance:Math.round(Math.min(C.distance(own,c),...eligible.map(v=>C.distance(own,v.t))))});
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
 const api={gate,guidance};if(typeof module!=='undefined')module.exports=api;else root.NauticAISTow=api;
})(globalThis);
