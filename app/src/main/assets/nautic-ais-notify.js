/* One attention signal per newly listed moving vessel, not per start. */
(function(root){
 const TTL=86400000,LIMIT=512;
 function movementGate(seed=[]){const states=new Map(),known=new Map();let lastStart=-Infinity,lastSound=-Infinity,revision=0;
  function remember(id,now){id=String(id);if(known.has(id)){if(known.get(id)>=now)return;known.delete(id);}known.set(id,now);if(known.size>LIMIT)known.delete(known.keys().next().value);revision++;}
  function restore(entries,now){for(const pair of Array.isArray(entries)?entries:[]){if(!Array.isArray(pair)||pair.length!==2)continue;const [id,at]=pair;if(Number.isFinite(at)&&at<=now&&now-at<=TTL&&(!known.has(String(id))||known.get(String(id))<at))remember(id,at);}}
  restore(seed,Date.now());
  return {
   observe(r,{moving,eligible,now,silent=false}){
    const id=String(r.mmsi),s=states.get(id);
    if(s&&r.time<=s.time)return false;states.set(id,{time:r.time,seen:now});
    if(!eligible)return false;
    const listed=known.has(id)&&now-known.get(id)<=TTL;
    if(listed){remember(id,now);return false;}
    if(!moving)return false;
    remember(id,now);if(silent)return false;
    const grouped=now-lastStart<45000||now-lastSound<60000;lastStart=now;if(grouped)return false;lastSound=now;return true;
   },
   remember,restore,saved(){return [...known];},revision(){return revision;},
   prune(now){for(const [id,s]of states)if(now-s.seen>7200000)states.delete(id);for(const [id,at]of known)if(now-at>TTL){known.delete(id);revision++;}},
   clear(){states.clear();}
  };
 }
 // A crossing requires two recent observations; a first sighting inside the ring is not a crossing.
 function perimeterGate(){const states=new Map();return {
  observe(id,{time,now,distance,approaching,eligible}){
   if(!eligible||!Number.isFinite(distance)||!Number.isFinite(time)||time>now+5000||now-time>90000)return false;
   id=String(id);let state=states.get(id);
   if(state&&time<=state.time)return false;
   if(!state||time-state.time>180000)state={armed:false};
   if(distance>=5300)state.armed=true;
   const entered=state.armed&&distance<=5000&&approaching===true;
   if(distance<=5000)state.armed=false;
   states.set(id,{...state,time,seen:now});return entered;
  },
  prune(now){for(const [id,s]of states)if(now-s.seen>300000)states.delete(id);},
  clear(){states.clear();}
 };}
 if(typeof module!=='undefined')module.exports={movementGate,perimeterGate};else root.NauticAISNotify={movementGate,perimeterGate};
})(globalThis);
