(function(root){
 'use strict';
 const R=6371000,rad=v=>v*Math.PI/180;
 const valid=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
 function distance(a,b){const x=rad(b.lat-a.lat),y=rad(b.lon-a.lon),q=Math.sin(x/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(y/2)**2;return 2*R*Math.asin(Math.min(1,Math.sqrt(q)));}
 function box(p,metres=11000){if(!valid(p)||Math.abs(p.lat)>85)throw Error('GPS hors zone prise en charge');const dy=metres/R*180/Math.PI,dx=dy/Math.cos(rad(p.lat));if(p.lon-dx< -180||p.lon+dx>180)throw Error('Zone traversant l’antiméridien');return [p.lat-dy,p.lon-dx,p.lat+dy,p.lon+dx];}
 const positionTypes=new Set(['PositionReport','StandardClassBPositionReport','ExtendedClassBPositionReport','LongRangeAisBroadcastMessage']);
 function parse(event,previous,now=Date.now(),maxAge=300000){
  if(event?.type!=='event'||!/^\d{9}$/.test(String(event.mmsi)))return previous||null;
  const m=event.message||{},name=String(m.Name||m.ShipName||m.VesselName||previous?.name||'').trim();
  if(!positionTypes.has(event.msg_type))return previous?{...previous,name}:null;
  const p={lat:event.lat,lon:event.lon},time=Date.parse(event.time);
  if(m.Valid===false||!valid(p)||!Number.isFinite(time)||time>now+30000||now-time>maxAge||time<(previous?.time||0))return previous||null;
  const changed=previous&&(time>previous.time||time===previous.time&&(p.lat!==previous.lat||p.lon!==previous.lon));
  // Short reception intervals need a shorter visual reset, otherwise a live stream can suppress the ghost forever.
  const gap=previous?time-previous.time:0,quiet=gap>0&&gap<=5000?Math.max(500,gap/4):3000;
  return {...p,receivedAt:changed||!previous?now:previous.receivedAt,history:changed?[...(previous.history||[]),{lat:previous.lat,lon:previous.lon,time:previous.time}].slice(-8):previous?.history||[],resetUntil:changed?now+quiet:previous?.resetUntil||0,previous:previous&&time>previous.time?{lat:previous.lat,lon:previous.lon,time:previous.time,course:previous.course,speed:previous.speed}:previous?.previous,mmsi:String(event.mmsi),name,time,source:String(event.source||'inconnue'),synthesized:event.synthesized===true,
   speed:Number.isFinite(m.Sog)&&m.Sog>=0&&m.Sog<102.3?m.Sog*1.852:null,
   course:Number.isFinite(m.Cog)&&m.Cog>=0&&m.Cog<360?m.Cog:null};
 }
 function fromFeature(feature,previous,now=Date.now(),maxAge=300000){
  const p=feature?.properties||{},xy=feature?.geometry?.coordinates;
  if(feature?.geometry?.type!=='Point'||!Array.isArray(xy)||!positionTypes.has(p.msg_type))return previous||null;
  const event={type:'event',mmsi:p.mmsi??feature.id,msg_type:p.msg_type,lat:xy[1],lon:xy[0],time:p.seen,source:p.source,synthesized:true,message:{Valid:true,Name:p.name,Sog:p.sog,Cog:p.cog}};
  const parsed=parse(event,previous,now,maxAge);return parsed&&parsed!==previous?{...parsed,snapshot:true}:previous||null;
 }
 function nearby(rows,p,now=Date.now(),maxAge=300000){if(!valid(p))return[];return rows.filter(r=>now-r.time<=maxAge&&distance(p,r)<=10000).map(r=>({...r,distance:distance(p,r),stale:now-r.time>120000}));}
 // Reception cadence per vessel, never the gap between messages from different boats.
 function cadence(){const vessels=new Map(),windowMs=300000;return {
  observe(r,now=Date.now()){
   if(!r||r.snapshot||!Number.isFinite(r.time)||now-r.time>60000||r.time>now+5000)return;
   let v=vessels.get(r.mmsi);if(!v){v={time:null,arrival:null,samples:[]};vessels.set(r.mmsi,v);}
   if(v.time!==null&&r.time<=v.time)return;
   if(v.arrival!==null){const gap=now-v.arrival,sourceGap=r.time-v.time;
    if(gap>=500&&gap<=windowMs&&Math.abs(gap-sourceGap)<=30000){v.samples.push({gap,t:now});v.samples=v.samples.filter(x=>now-x.t<=windowMs).slice(-8);}
   }
   v.time=r.time;v.arrival=now;
  },
  mean(now=Date.now(),id=null){const means=[];for(const [key,v]of vessels){v.samples=v.samples.filter(x=>now-x.t<=windowMs);if(id!==null&&key!==id)continue;if(v.samples.length>=2)means.push(v.samples.reduce((sum,x)=>sum+x.gap,0)/v.samples.length);}return means.length?means.reduce((a,b)=>a+b,0)/means.length/1000:null;},
  pause(){for(const v of vessels.values()){v.time=null;v.arrival=null;}},
  prune(now=Date.now()){for(const [id,v]of vessels)if(!v.samples.some(x=>now-x.t<=windowMs)&&(v.arrival===null||now-v.arrival>windowMs))vessels.delete(id);},
  clear(){vessels.clear();}
 };}
 const api={valid,distance,box,parse,fromFeature,nearby,cadence};if(typeof module!=='undefined')module.exports=api;else root.NauticAISCore=api;
})(globalThis);
