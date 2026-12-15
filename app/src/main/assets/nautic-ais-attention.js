/* Only explicit, fresh safety broadcasts are alerts; a position report is not an alarm. */
(function(root){
 'use strict';
 function safetyGate(){const seen=new Map();return {observe(e,{now,fix,previous,core}){
  if(e?.type!=='event'||e.synthesized===true||e.msg_type!=='SafetyBroadcastMessage'||!/^\d{9}$/.test(String(e.mmsi))||e.message?.Valid===false)return null;
  const time=Date.parse(e.time),text=String(e.message?.Text||'').trim();
  if(!text||/\bTEST\b/i.test(text)||!Number.isFinite(time)||time>now+30000||now-time>90000||!core.valid(fix)||now-fix.t>60000)return null;
  // Safety messages have no own coordinates: require a recent known position for their sender.
  const position=previous&&now-previous.time<=300000?previous:null;
  if(!position||!core.valid(position)||core.distance(fix,position)>10000)return null;
  for(const [key,t]of seen)if(now-t>300000)seen.delete(key);
  const key=String(e.mmsi)+'|'+text;if(seen.has(key))return null;
  seen.set(key,now);if(seen.size>256)seen.delete(seen.keys().next().value);
  return {mmsi:String(e.mmsi),text,time};
 },clear(){seen.clear();}};}
 function flash(color,silent=false){const el=root.document?.getElementById('gpsCard');if(!el)return;
  if(color!=='red'&&color!=='orange')return;
  if(el.classList.contains('ais-attention-red'))return;
  el.classList.remove('ais-attention-red','ais-attention-orange');
  // WAAPI overlays only the background, leaving the button's dimensions and actions intact.
  el._aisAttention?.cancel();el.classList.add('ais-attention-'+color);
  const tint=color==='red'?'rgba(230,35,35,.85)':'rgba(255,155,25,.75)';
  const animation=el.animate?.([{backgroundColor:tint},{backgroundColor:'transparent'},{backgroundColor:tint}],{duration:900,iterations:color==='red'?Infinity:10});
  el._aisAttention=animation;
  const clear=()=>{if(el._aisAttention!==animation)return;el.classList.remove('ais-attention-red','ais-attention-orange');el._aisAttention=null;};
  if(animation){if(color!=='red')animation.onfinish=clear;}else clear();
  if(color==='red'&&!silent){try{root.NauticAndroid?.aisSafetyAttention?.();}catch(_){}}
 }
 function acknowledge(){const el=root.document?.getElementById('gpsCard');if(!el)return;el._aisAttention?.cancel();el._aisAttention=null;el.classList.remove('ais-attention-red','ais-attention-orange');}
 function journal(storage){const key='nautic-ais-safety-log';let entries=[];try{const saved=JSON.parse(storage.getItem(key)||'[]');if(Array.isArray(saved))entries=saved.filter(e=>/^\d{9}$/.test(e?.mmsi)&&typeof e.text==='string'&&Number.isFinite(e.time)).slice(0,200);}catch(_){}
  return {entries:()=>entries.slice(),record(e,now=Date.now()){
   if(e?.type!=='event'||e.synthesized===true||e.msg_type!=='SafetyBroadcastMessage'||e.message?.Valid===false||!/^\d{9}$/.test(String(e.mmsi)))return false;
   const time=Date.parse(e.time),text=String(e.message?.Text||'').trim().slice(0,1000);
   if(!text||!Number.isFinite(time)||time>now+30000||now-time>300000)return false;
   if(entries.some(r=>r.mmsi===String(e.mmsi)&&r.text===text&&Math.abs(time-r.time)<300000))return false;
   entries.unshift({mmsi:String(e.mmsi),text,time,received:now,test:/\bTEST\b/i.test(text)});entries=entries.slice(0,200);try{storage.setItem(key,JSON.stringify(entries));}catch(_){}return true;
  }};
 }
 function install(){const el=root.document?.getElementById('gpsCard');if(!el)return null;
  el.addEventListener('click',acknowledge,{capture:true});el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')acknowledge();},{capture:true});
  let storage;try{storage=root.localStorage;}catch(_){storage={getItem:()=>null,setItem:()=>{}};}
  const log=journal(storage),dot=root.document.createElement('span');dot.className='ais-safety-dot';dot.setAttribute('aria-hidden','true');dot.style.cssText='position:absolute;top:8px;right:8px;width:10px;height:10px;background:#ff2929;border-radius:50%;box-shadow:0 0 3px #700;pointer-events:none;z-index:2';el.style.position='relative';el.append(dot);
  function update(){dot.hidden=!log.entries().length;el.setAttribute('aria-label',log.entries().length?'Urgences — journal des messages de sécurité AIS disponible':'Urgences');}update();
  let bypass=false;root.nauticOpenAisSafety=()=>{if(bypass||!log.entries().length)return false;
   root.modal('Urgences et messages AIS','<button type="button" data-ais-emergency>Accéder aux fonctions d’urgence</button><div data-ais-safety-rows></div>');
   const content=root.document.getElementById('dialogContent');content.querySelector('[data-ais-emergency]').onclick=()=>{bypass=true;try{root.sms();}finally{bypass=false;}};
   const rows=content.querySelector('[data-ais-safety-rows]');for(const r of log.entries()){const item=root.document.createElement('p');item.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;border-top:1px solid #ffffff30;padding-top:8px';item.textContent=new Date(r.time).toLocaleString('fr-FR')+' · '+r.mmsi+(r.test?' · TEST':'')+'\n'+r.text;rows.append(item);}return true;
  };
  return {record(e,imported=false){const added=log.record(e,imported?Date.parse(e.time):Date.now());if(added)update();return added;},entries:log.entries};
 }
 const api={safetyGate,flash,acknowledge,journal,install};if(typeof module!=='undefined')module.exports=api;else root.NauticAISAttention=api;
})(globalThis);
