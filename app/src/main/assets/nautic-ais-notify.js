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
 if(typeof module!=='undefined')module.exports={movementGate};else root.NauticAISNotify={movementGate};
})(globalThis);
