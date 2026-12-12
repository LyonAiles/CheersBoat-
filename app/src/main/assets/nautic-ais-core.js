(function(root){
 'use strict';
 const R=6371000,rad=v=>v*Math.PI/180;
 const valid=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
 function distance(a,b){const x=rad(b.lat-a.lat),y=rad(b.lon-a.lon),q=Math.sin(x/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(y/2)**2;return 2*R*Math.asin(Math.min(1,Math.sqrt(q)));}
 function box(p,metres=11000){if(!valid(p)||Math.abs(p.lat)>85)throw Error('GPS hors zone prise en charge');const dy=metres/R*180/Math.PI,dx=dy/Math.cos(rad(p.lat));if(p.lon-dx< -180||p.lon+dx>180)throw Error('Zone traversant l’antiméridien');return [p.lat-dy,p.lon-dx,p.lat+dy,p.lon+dx];}
 const positionTypes=new Set(['PositionReport','StandardClassBPositionReport','ExtendedClassBPositionReport','LongRangeAisBroadcastMessage']);
 function parse(event,previous,now=Date.now()){
  if(event?.type!=='event'||!/^\d{9}$/.test(String(event.mmsi)))return previous||null;
  const m=event.message||{},name=String(m.Name||m.ShipName||m.VesselName||previous?.name||'').trim();
  if(!positionTypes.has(event.msg_type))return previous?{...previous,name}:null;
  const p={lat:event.lat,lon:event.lon},time=Date.parse(event.time);
  if(m.Valid===false||!valid(p)||!Number.isFinite(time)||time>now+30000||now-time>300000||time<(previous?.time||0))return previous||null;
  return {...p,previous:previous&&time>previous.time?{lat:previous.lat,lon:previous.lon,time:previous.time}:previous?.previous,mmsi:String(event.mmsi),name,time,source:String(event.source||'inconnue'),synthesized:event.synthesized===true,
   speed:Number.isFinite(m.Sog)&&m.Sog>=0&&m.Sog<102.3?m.Sog*1.852:null,
   course:Number.isFinite(m.Cog)&&m.Cog>=0&&m.Cog<360?m.Cog:null};
 }
 function nearby(rows,p,now=Date.now()){if(!valid(p))return[];return rows.filter(r=>now-r.time<=300000&&distance(p,r)<=10000).map(r=>({...r,distance:distance(p,r),stale:now-r.time>120000}));}
 const api={valid,distance,box,parse,nearby};if(typeof module!=='undefined')module.exports=api;else root.NauticAISCore=api;
})(globalThis);
