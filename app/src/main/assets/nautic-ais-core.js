(function(root){
 'use strict';
 const R=6371000,rad=v=>v*Math.PI/180;
 const valid=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
 function distance(a,b){const x=rad(b.lat-a.lat),y=rad(b.lon-a.lon),q=Math.sin(x/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(y/2)**2;return 2*R*Math.asin(Math.min(1,Math.sqrt(q)));}
 function box(p,metres=11000){if(!valid(p)||Math.abs(p.lat)>85)throw Error('GPS hors zone prise en charge');const dy=metres/R*180/Math.PI,dx=dy/Math.cos(rad(p.lat));if(p.lon-dx< -180||p.lon+dx>180)throw Error('Zone traversant l’antiméridien');return [p.lat-dy,p.lon-dx,p.lat+dy,p.lon+dx];}
 // The anonymous AIS API limits each area query. Split the wide, visual
 // consultation into modest sectors; the stream used for safety is untouched.
 function wideBoxes(p,metres,maxArea=45){
  if(!valid(p)||Math.abs(p.lat)>85||!Number.isFinite(metres)||metres<=0)throw Error('Zone non prise en charge');
  const angle=metres/R,dy=angle*180/Math.PI;
  if(Math.abs(p.lat)+dy>=90)throw Error('Zone polaire non prise en charge');
  const dx=Math.asin(Math.sin(angle)/Math.cos(rad(p.lat)))*180/Math.PI,b=[p.lat-dy,p.lon-dx,p.lat+dy,p.lon+dx];
  if(b[1]<-180||b[3]>180)throw Error('Zone traversant l’antiméridien');
  const pending=[b],out=[];
  while(pending.length){
   const q=pending.pop(),h=q[2]-q[0],w=q[3]-q[1];
   if(h*w<=maxArea){out.push(q);continue;}
   if(pending.length+out.length>=15)throw Error('Zone trop étendue');
   if(w>=h){const m=(q[1]+q[3])/2;pending.push([q[0],m,q[2],q[3]],[q[0],q[1],q[2],m]);}
   else{const m=(q[0]+q[2])/2;pending.push([m,q[1],q[2],q[3]],[q[0],q[1],m,q[3]]);}
  }
  return out;
 }
 // Above 100 km reserve a share of the marker budget for each distance
 // band. At full range this prevents close ships from hiding the horizon.
 function selectWide(items,radius,limit=160){
  const ordered=[...items].sort((a,b)=>a.d-b.d);
  if(ordered.length<=limit||radius<=100)return ordered.slice(0,limit);
  const bands=Math.ceil(radius/100),quota=Math.floor(limit/bands),used=new Set(),chosen=[];
  for(let i=0;i<bands;i++){const subset=ordered.filter(v=>Math.min(bands-1,Math.floor(v.d/100000))===i).slice(0,quota);for(const v of subset){used.add(v);chosen.push(v);}}
  for(const v of ordered)if(chosen.length<limit&&!used.has(v))chosen.push(v);
  return chosen;
 }
 function popupContent(doc,label){
  const node=doc.createElement('div');node.className='nautic-ais-popup';
  const prefix='TRAJET ESTIMÉ\n',value=String(label||'');
  if(value.startsWith(prefix)){const heading=doc.createElement('span');heading.className='nautic-ais-estimate-title';heading.style.color='#ff2525';heading.style.fontWeight='700';heading.textContent=doc.defaultView?.NauticUI?.translate('TRAJET ESTIMÉ')||'TRAJET ESTIMÉ';node.append(heading,doc.createTextNode('\n'+value.slice(prefix.length)));}
  else node.textContent=value;
  return node;
 }
 const positionTypes=new Set(['PositionReport','StandardClassBPositionReport','ExtendedClassBPositionReport','LongRangeAisBroadcastMessage']);
 const staticTypes=new Set(['ShipStaticData','StaticDataReport','ExtendedClassBPositionReport']);
 const cleanName=v=>typeof v==='string'?v.replace(/@+$/,'').trim().slice(0,100):'';
 const finite=(v,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
 function particulars(event,previous={}){
  const out={...previous};if(event?.type!=='event'||!staticTypes.has(event.msg_type)||event.message?.Valid===false)return out;
  const m=event.message||{},a=event.msg_type==='StaticDataReport'&&m.ReportA?.Valid!==false?m.ReportA:null,b=event.msg_type==='StaticDataReport'&&m.ReportB?.Valid!==false?m.ReportB:null;
  const name=cleanName(m.Name||m.ShipName||m.VesselName||a?.Name);if(name)out.name=name;
  const type=m.Type??m.ShipType??b?.ShipType;if(Number.isInteger(type)&&type>0&&type<=99)out.shipType=type;
  const d=m.Dimension||b?.Dimension;
  if(d&&!String(event.mmsi).startsWith('98')){
   if(finite(d.A,511)&&finite(d.B,511)&&d.A+d.B>0){out.length=d.A+d.B;out.lengthAtLeast=d.A===511||d.B===511;if(!out.lengthAtLeast)out.bowOffset=d.A;else delete out.bowOffset;}
   if(finite(d.C,63)&&finite(d.D,63)&&d.C+d.D>0){out.beam=d.C+d.D;out.beamAtLeast=d.C===63||d.D===63;}
  }
  const draft=m.MaximumStaticDraught;if(finite(draft,25.5)&&draft>0){out.draft=draft;out.draftAtLeast=draft===25.5;}
  const air=m.AirDraughtMeters??m.AirDraftMeters;if(finite(air,100)&&air>0)out.airDraft=air;
  return out;
 }
 function featureParticulars(feature,previous={}){
  const out={...previous},p=feature?.properties||{};const name=cleanName(p.name);if(name)out.name=name;
  if(Number.isInteger(p.type)&&p.type>0&&p.type<=99)out.shipType=p.type;
  if(finite(p.length,1022)&&p.length>0){out.length=p.length;out.lengthAtLeast=false;}
  if(finite(p.beam,126)&&p.beam>0){out.beam=p.beam;out.beamAtLeast=false;}const draft=p.draught_m??p.draft_m;if(finite(draft,25.5)&&draft>0){out.draft=draft;out.draftAtLeast=draft===25.5;}const air=p.air_draft_m??p.air_draught_m;if(finite(air,100)&&air>0)out.airDraft=air;return out;
 }
 function shipTypeLabel(code){
  const labels={30:'Pêche',31:'Remorquage',32:'Remorquage de grand convoi',33:'Dragage / travaux sous-marins',34:'Opérations de plongée',35:'Militaire',36:'Voilier',37:'Plaisance à moteur',50:'Pilotage',51:'Recherche et sauvetage',52:'Remorqueur',53:'Service portuaire',54:'Lutte antipollution',55:'Police / contrôle',58:'Transport médical',59:'Navire non combattant'};
  if(labels[code])return labels[code];if(code>=20&&code<=29)return 'Navire à effet de sol';if(code>=40&&code<=49)return 'Navire à grande vitesse';if(code>=60&&code<=69)return 'Passagers';if(code>=70&&code<=79)return 'Cargo';if(code>=80&&code<=89)return 'Navire-citerne';if(code>=90&&code<=99)return 'Autre navire';return Number.isInteger(code)&&code>0?'Code AIS '+code:'non renseigné';
 }
 // Readable symbolic hulls, not measured chart footprints. At close zoom use the
 // reported proportions when available; the bounds keep small craft visible and large ships manageable.
 // Local, versioned reference entries. Match MMSI and name when provided.
 // Sources are recorded in docs/AIS-FLEET-REFERENCES.md. Never alter the AIS code.
 const fleetReferences=Object.freeze({
  '227003190':{name:'MILOUIN',family:'drague',label:'Drague'},
  '256003657':{name:'JLD JAYCE',family:'catamaran',label:'Navire de servitude'},
  '228160900':{name:'SAMUEL DE CHAMPLAIN',family:'drague',label:'Drague'},
  '227004860':{name:'ANDRE GENDRE',family:'drague',label:'Drague'},
  '226011270':{name:'MATADOR',family:'pousseur',label:'Pousseur'},
  '226012810':{name:'BRAZZA',family:'pousseur',label:'Pousseur'},
  '227789160':{name:'SEINE PRINCESS',family:'croisiere',label:'Bateau de croisière'},
  '227158520':{name:'LOLA',family:'bac',label:'Bac'}
 });
 function hasDeclaredType(r){const t=r?.shipType;return Number.isInteger(t)&&t>=20&&t<=99&&(t<38||t>=40)&&![56,57].includes(t)&&t<90;}
 const normalizedName=v=>cleanName(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ');
 function referenceClass(r){const item=fleetReferences[String(r?.mmsi)];if(!item)return null;const name=normalizedName(r?.name);return !name||name===String(r?.mmsi)||name===item.name?item:null;}
 // Persistent visual-only memory of named, previously declared AIS types.
 // A stale type is never copied into r.shipType, used by filters or alerts.
 const VISUAL_TTL=30*86400000,VISUAL_CAP=2000,VISUAL_KEY='nautic-ais-visual-types-v1';
 function createVisualMemory(entries=[],now=Date.now()){
  const data=new Map();
  function validRow(id,v,t){return /^\d{9}$/.test(id)&&!id.startsWith('98')&&!!v&&typeof v.name==='string'&&!!v.name&&v.name===normalizedName(v.name)&&v.name!==id&&hasDeclaredType(v)&&Number.isFinite(v.at)&&v.at<=t+30000&&t-v.at<=VISUAL_TTL;}
  for(const entry of Array.isArray(entries)?entries.slice(-VISUAL_CAP):[]){if(!Array.isArray(entry))continue;const [id,v]=entry;if(validRow(id,v,now))data.set(id,v);}
  return {
   observe(id,meta,at,t=Date.now()){
    id=String(id);const name=normalizedName(meta?.name),v={name,shipType:meta?.shipType,at};
    if(!name||!validRow(id,v,t))return false;
    const old=data.get(id);if(old&&old.at>at)return false;
    if(old&&old.name===name&&old.shipType===v.shipType&&at-old.at<86400000)return false;
    data.delete(id);data.set(id,v);while(data.size>VISUAL_CAP)data.delete(data.keys().next().value);return true;
   },
   get(r,t=Date.now()){const id=String(r?.mmsi),v=data.get(id);return v&&validRow(id,v,t)&&normalizedName(r?.name)===v.name?v.shipType:null;},
   saved(t=Date.now()){return [...data].filter(([id,v])=>validRow(id,v,t));}
  };
 }
 let visualMemory=createVisualMemory(),visualDirty=false,visualTimer=null;
 try{visualMemory=createVisualMemory(JSON.parse(root.localStorage?.getItem(VISUAL_KEY)||'[]'));}catch(_){}
 function flushVisualMemory(){if(!visualDirty)return;visualDirty=false;try{root.localStorage?.setItem(VISUAL_KEY,JSON.stringify(visualMemory.saved()));}catch(_){}}
 function rememberVisualType(id,meta,at,now){if(!visualMemory.observe(id,meta,at,now))return;visualDirty=true;try{if(!visualTimer&&root.localStorage&&root.setTimeout){visualTimer=root.setTimeout(()=>{visualTimer=null;flushVisualMemory();},10000);}}catch(_){}}
 root.addEventListener?.('pagehide',flushVisualMemory);
 const rememberedType=r=>hasDeclaredType(r)?null:visualMemory.get(r);
 // Only compatible broad declared categories can receive a more specific
 // visual reference; never replace a clearly different declared family.
 function visualReference(r){
  const item=referenceClass(r);if(!item)return null;
  if(!hasDeclaredType(r))return item;
  const t=r.shipType;
  return (item.family==='pousseur'&&[31,32,52].includes(t)
   ||item.family==='catamaran'&&[31,32,52,53].includes(t)
   ||item.family==='croisiere'&&(t>=60&&t<=69||t>=20&&t<=29)
   ||item.family==='bac'&&t>=60&&t<=69
   ||item.family==='drague'&&t===33)?item:null;
 }
 function presumedFamily(r){
  if(hasDeclaredType(r))return null;
  const item=referenceClass(r);if(item)return item.family;
  if(Number.isInteger(r?.shipType)&&r.shipType>=90)return null;
  if(!finite(r?.length,1022)||r.length<=0)return null;
  if(r.length>=25)return 'cargo';
  return r.lengthAtLeast?null:'plaisance';
 }
 function displayedType(r,translate=value=>value){
  if(r?.raceSailboat)return translate('Voilier');
  const label=shipTypeLabel(r?.shipType);
  const reference=visualReference(r);
  if(reference&&!hasDeclaredType(r))return '? '+translate(reference.label);
  if(reference&&['pousseur','croisiere','bac'].includes(reference.family))return translate(label)+' · ? '+translate(reference.label);
  const historical=rememberedType(r);if(historical)return '? '+translate(shipTypeLabel(historical));
  const family=presumedFamily(r);
  if(family)return '? '+translate(({cargo:'Cargo',plaisance:'Plaisance à moteur',drague:'Drague',catamaran:'Navire de servitude'})[family]);
  return label==='non renseigné'?'':translate(label==='Passagers'?'Bateau passager':label);
 }
 function vesselIcon(r,zoom=14){
  const type=hasDeclaredType(r)?r.shipType:rememberedType(r)??r?.shipType,category=type>=60&&type<=69?'passagers':type>=70&&type<=79?'cargo':type>=80&&type<=89?'citerne':type===36?'voilier':type===37?'plaisance':type===30?'peche':type===31||type===32||type===52?'remorqueur':type>=40&&type<=49||type>=20&&type<=29?'rapide':type>=50&&type<=59||type>=33&&type<=35?'service':({drague:'service',catamaran:'service',pousseur:'remorqueur',croisiere:'passagers',bac:'passagers'})[presumedFamily(r)]||presumedFamily(r)||'inconnu';
  const fit=(n,lo,hi)=>Math.max(lo,Math.min(hi,Math.round(n)));
  const len=finite(r?.length,1022)&&r.length>0,beam=finite(r?.beam,126)&&r.beam>0;
  const baseHeight=len?fit(14+1.6*Math.sqrt(r.length),15,30):18,baseWidth=beam?fit(8+2.4*Math.sqrt(r.beam),9,24):14;
  const z=Number.isFinite(zoom)?Math.max(8,Math.min(22,zoom)):14,scale=2**((z-14)*.34);
  const height=fit(baseHeight*scale,22,88),blend=len&&beam&&!r.lengthAtLeast&&!r.beamAtLeast?Math.max(0,Math.min(1,(z-15)/4)):0;
  // Account for the margins of the 24 x 30 drawing when approaching the real length/beam ratio.
  const proportion=blend?Math.max(8,Math.min(38,height*r.beam/r.length*1.1)):0;
  const width=fit(baseWidth*scale*(1-blend)+proportion*blend,8,38);
  return {category,width,height};
 }
 // Display radius follows geographic camera centre and zoom, not AIS reception.
 // At detailed zooms do not project ships tens of kilometres onto the horizon.
 function chartDisplay(p,centre,zoom,width=430,tile=512){
  if(!valid(p)||!valid(centre)||!Number.isFinite(zoom))return {visible:true,limit:Infinity,distance:0,maxSpan:Infinity};
  const mpp=2*Math.PI*R*Math.max(.01,Math.cos(rad(centre.lat)))/(tile*2**Math.max(0,Math.min(24,zoom)));
  const limit=Math.max(1500,Math.min(40000,3.5*mpp*Math.max(300,Number(width)||430))),d=distance(p,centre);
  // Size is deliberately independent of the zoom-dependent visibility radius.
  const close=300,ratio=Math.max(0,Math.min(1,(d-close)/(40000-close)));
  return {visible:d<=limit,limit,distance:d,maxSpan:ratio===0?Infinity:22+76*(1-ratio)**2};
 }
 function vesselHitSize(r,zoom,angle=0){
  const {width,height}=vesselIcon(r,zoom),a=rad(Number.isFinite(angle)?angle:0),c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
  return [Math.max(28,Math.ceil(width*c+height*s+4)),Math.max(32,Math.ceil(width*s+height*c+4))];
 }
 function vesselDetails(r){const number=v=>v.toLocaleString('fr-FR',{maximumFractionDigits:1}),len=finite(r?.length,1022)&&r.length>0,beam=finite(r?.beam,126)&&r.beam>0;
  const dimensions=len&&beam?(r.lengthAtLeast?'≥ ':'')+number(r.length)+' × '+(r.beamAtLeast?'≥ ':'')+number(r.beam)+' m (L × l)':len?'longueur '+(r.lengthAtLeast?'≥ ':'')+number(r.length)+' m ; largeur non renseignée':beam?'longueur non renseignée ; largeur '+(r.beamAtLeast?'≥ ':'')+number(r.beam)+' m':'non renseignées';
  return 'Type déclaré : '+shipTypeLabel(r?.shipType)+' · Dimensions : '+dimensions;
 }
 function parse(event,previous,now=Date.now(),maxAge=300000){
  if(event?.type!=='event'||!/^\d{9}$/.test(String(event.mmsi)))return previous||null;
  if(staticTypes.has(event.msg_type)){const stamp=Date.parse(event.time);if(!Number.isFinite(stamp)||stamp>now+30000||now-stamp>2592000000)return previous||null;}
  const m=event.message||{},meta=particulars(event,previous?Object.fromEntries(['name','shipType','length','beam','lengthAtLeast','beamAtLeast','bowOffset','draft','draftAtLeast','airDraft'].filter(k=>previous[k]!==undefined).map(k=>[k,previous[k]])):{}),name=cleanName(m.Name||m.ShipName||m.VesselName)||meta.name||previous?.name||'';
  if(!positionTypes.has(event.msg_type))return m.Valid===false?previous||null:previous?{...previous,...meta,name}:null;
  const p={lat:event.lat,lon:event.lon},time=Date.parse(event.time);
  if(m.Valid===false||!valid(p)||!Number.isFinite(time)||time>now+30000||now-time>maxAge||time<(previous?.time||0))return previous||null;
  const changed=previous&&(time>previous.time||time===previous.time&&(p.lat!==previous.lat||p.lon!==previous.lon));
  // Short reception intervals need a shorter visual reset, otherwise a live stream can suppress the ghost forever.
  const gap=previous?time-previous.time:0,quiet=gap>0&&gap<=5000?Math.max(500,gap/4):3000;
  return {...meta,...p,receivedAt:changed||!previous?now:previous.receivedAt,history:changed?[...(previous.history||[]),{lat:previous.lat,lon:previous.lon,time:previous.time}].slice(-8):previous?.history||[],resetUntil:changed?now+quiet:previous?.resetUntil||0,previous:previous&&time>previous.time?{lat:previous.lat,lon:previous.lon,time:previous.time,course:previous.course,speed:previous.speed}:previous?.previous,mmsi:String(event.mmsi),name,time,source:String(event.source||'inconnue'),synthesized:event.synthesized===true,
   positionAccuracy:m.PositionAccuracy===true||m.PositionAccuracy===1?10:null,
   speed:Number.isFinite(m.Sog)&&m.Sog>=0&&m.Sog<102.3?m.Sog*1.852:null,
   course:Number.isFinite(m.Cog)&&m.Cog>=0&&m.Cog<360?m.Cog:null,
   heading:Number.isFinite(m.TrueHeading)&&m.TrueHeading>=0&&m.TrueHeading<360?m.TrueHeading:Number.isFinite(m.Heading)&&m.Heading>=0&&m.Heading<360?m.Heading:null};
 }
 function fromFeature(feature,previous,now=Date.now(),maxAge=300000){
  const p=feature?.properties||{},xy=feature?.geometry?.coordinates;
  if(feature?.geometry?.type!=='Point'||!Array.isArray(xy)||!positionTypes.has(p.msg_type))return previous||null;
  const event={type:'event',mmsi:p.mmsi??feature.id,msg_type:p.msg_type,lat:xy[1],lon:xy[0],time:p.seen,source:p.source,synthesized:true,message:{Valid:true,Name:p.name,Sog:p.sog,Cog:p.cog}};
  const parsed=parse(event,previous,now,maxAge);return parsed&&parsed!==previous?{...parsed,...featureParticulars(feature,parsed),snapshot:true}:previous||null;
 }
 // Record only valid declared draught maxima, never use these as clearance or current draught.
 function maxDraught(previous={},r={}){
  const out={...previous};
  if(finite(r.draft,25.5)&&r.draft>0&&(out.draft==null||r.draft>out.draft||r.draft===out.draft&&r.draftAtLeast)){out.draft=r.draft;out.draftAtLeast=!!r.draftAtLeast;}
  if(finite(r.airDraft,100)&&r.airDraft>0&&(out.airDraft==null||r.airDraft>out.airDraft))out.airDraft=r.airDraft;
  return out;
 }
 function draughtSummary(r,translate=value=>value){
  const m=r?.maxDraught||maxDraught({},r),fmt=v=>v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const parts=[finite(m.airDraft,100)&&m.airDraft>0?'TA '+fmt(m.airDraft):'',finite(m.draft,25.5)&&m.draft>0?'TE '+(m.draftAtLeast?'≥ ':'')+fmt(m.draft):''].filter(Boolean);
  return parts.length?parts.join(' · ')+' m · '+translate('max. relevés'):'';
 }
 function raceHullType(r){
  const value=String(r?.hullType||'').trim().toLowerCase();
  return /^(monocoque|monohull)$/.test(value)?'Monocoque':/^(multicoque|multihull|catamaran|trimaran)$/.test(value)?'Multicoque':'';
 }
 function vesselCard(r,relation='',status='',translate=value=>value){
  const name=String(r?.name||r?.mmsi||'Bateau').replace(/[\r\n]+/g,' ').trim(),type=displayedType(r,translate),number=v=>v.toLocaleString('fr-FR',{maximumFractionDigits:1});
  const len=finite(r?.length,1022)&&r.length>0,beam=finite(r?.beam,126)&&r.beam>0;
  const dimensions=len&&beam?(r.lengthAtLeast?'≥ ':'')+number(r.length)+' × '+(r.beamAtLeast?'≥ ':'')+number(r.beam)+' m':len?(r.lengthAtLeast?'≥ ':'')+number(r.length)+' m (L)':beam?(r.beamAtLeast?'≥ ':'')+number(r.beam)+' m (l)':'';
  if(r?.raceSailboat)return [Number.isInteger(r.estimatedRank)&&r.estimatedRank>0?r.estimatedRank+'°':'',name,raceHullType(r)&&translate(raceHullType(r)),dimensions&&(root.NauticUnits?.text(dimensions)||dimensions)].filter(Boolean).join('\n');
  const metres=Number.isFinite(r?.distance)?r.distance:null,distance=metres===null?'':metres<1000?Math.round(metres)+' m':(metres/1000).toLocaleString('fr-FR',{maximumFractionDigits:1})+' km',speed=Number.isFinite(r?.speed)?r.speed.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})+' km/h':'';
  const depth=draughtSummary(r,translate);
  return [name+(relation?' · '+translate(relation):''),type,dimensions&&(root.NauticUnits?.text(dimensions)||dimensions),depth,status&&translate(status),distance&&(root.NauticUnits?.text(translate(distance))||translate(distance)),speed&&(root.NauticUnits?.text(translate(speed))||translate(speed))].filter(Boolean).join('\n');
 }
 function nearby(rows,p,now=Date.now(),maxAge=300000,radius=10000){if(!valid(p))return[];return rows.filter(r=>now-r.time<=maxAge&&distance(p,r)<=radius).map(r=>({...r,distance:distance(p,r),stale:now-r.time>120000}));}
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
 const api={valid,distance,box,wideBoxes,selectWide,popupContent,parse,fromFeature,nearby,cadence,particulars,featureParticulars,shipTypeLabel,presumedFamily,referenceClass,visualReference,createVisualMemory,rememberVisualType,rememberedType,displayedType,vesselIcon,vesselHitSize,chartDisplay,vesselDetails,vesselCard,raceHullType,maxDraught,draughtSummary};if(typeof module!=='undefined')module.exports=api;else root.NauticAISCore=api;
})(globalThis);
