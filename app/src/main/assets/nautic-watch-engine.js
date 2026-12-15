/* No map, video or animation: event-driven background AIS processing. */
(function(root){
 const C=root.NauticAISCore,M=root.NauticAISMotion,rows=new Map(),notice=root.NauticAISNotify.movementGate(),safety=root.NauticAISAttention.safetyGate();let options={},fix=null;
 root.nauticWatchConfigure=value=>{options=value||{};fix=options.fix||null;for(const r of options.seed||[])if(C.valid(r)&&Date.now()-r.time<=300000){rows.set(String(r.mmsi),r);notice.observe(r,{moving:M.measure(r,options.minimum||10).moving,eligible:true,now:Date.now()});}};
 root.nauticWatchFix=value=>{fix=value;};
 root.nauticWatchPacket=e=>{const now=Date.now(),old=rows.get(String(e.mmsi));
  if(safety.observe(e,{now,fix,previous:old,core:C}))root.WatchBridge.alert('safety','AIS · message de sécurité',JSON.stringify(e));
  // Retain safety tests too, even when they cannot raise a safety alarm.
  if(e.msg_type==='SafetyBroadcastMessage')root.WatchBridge.record(JSON.stringify(e));
  const r=C.parse(e,old,now,300000);if(!r||r.time===old?.time)return;rows.set(r.mmsi,r);if(rows.size>300)rows.delete(rows.keys().next().value);
  root.WatchBridge.record(JSON.stringify(e));
  const fresh=C.valid(fix)&&now-fix.t<=60000&&now-r.time<=90000&&C.distance(fix,r)<=10000;
  if(notice.observe(r,{moving:M.measure(r,options.minimum||10).moving,eligible:fresh&&options.movementSound!==false,now}))root.WatchBridge.alert('movement','AIS · nouveau bateau en mouvement','');
  notice.prune(now);
  if(fresh&&old&&now-old.time<180000&&C.distance(r,fix)<150&&C.distance(old,fix)-C.distance(r,fix)>20){root.WatchBridge.alert('approach','AIS · rapprochement à '+Math.round(C.distance(r,fix))+' m · vérifier','');}
 };
})(globalThis);
