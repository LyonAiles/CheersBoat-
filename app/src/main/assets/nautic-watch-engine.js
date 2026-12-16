/* No map, video or animation: event-driven background AIS processing. */
(function(root){
 const C=root.NauticAISCore,M=root.NauticAISMotion,rows=new Map(),notice=root.NauticAISNotify.movementGate(),safety=root.NauticAISAttention.safetyGate();const tow=root.NauticAISTow?.gate(),profiles=new Map();let options={},fix=null;
 root.nauticWatchConfigure=value=>{options=value||{};fix=options.fix||null;tow?.restore(options.towing);notice.restore(options.known,Date.now());for(const r of options.seed||[])if(C.valid(r)&&Date.now()-r.time<=300000){rows.set(String(r.mmsi),r);profiles.set(String(r.mmsi),Object.fromEntries(["name","shipType","length","beam","lengthAtLeast","beamAtLeast","bowOffset"].filter(k=>r[k]!==undefined).map(k=>[k,r[k]])));notice.observe(r,{moving:M.measure(r,options.minimum||10).moving,eligible:true,silent:true,now:Date.now()});}};
 root.nauticWatchFix=value=>{fix=value;};
 root.nauticWatchPacket=e=>{const now=Date.now(),old=rows.get(String(e.mmsi));
  if(safety.observe(e,{now,fix,previous:old,core:C}))root.WatchBridge.alert('safety','AIS · message de sécurité',JSON.stringify(e));
  // Retain safety tests too, even when they cannot raise a safety alarm.
  if(e.msg_type==='SafetyBroadcastMessage')root.WatchBridge.record(JSON.stringify(e));
  const id=String(e.mmsi),profile=C.particulars(e,profiles.get(id)||{});profiles.set(id,profile);if(profiles.size>300)profiles.delete(profiles.keys().next().value);
  let r=C.parse(e,old,now,300000);if(!r){if(e.msg_type==='ShipStaticData'||e.msg_type==='StaticDataReport')root.WatchBridge.record(JSON.stringify(e));return;}r={...r,...profile};rows.set(r.mmsi,r);if(r.time===old?.time){tow?.observe(r,{now,own:fix});if(e.msg_type==='ShipStaticData'||e.msg_type==='StaticDataReport')root.WatchBridge.record(JSON.stringify(e));return;}if(rows.size>300)rows.delete(rows.keys().next().value);
  root.WatchBridge.record(JSON.stringify(e));
  const fresh=C.valid(fix)&&now-fix.t<=60000&&now-r.time<=90000&&C.distance(fix,r)<=10000;
  const departures=tow?.observe(r,{now,own:fix})||[];
  for(const d of departures){root.WatchBridge.record(JSON.stringify({type:'nautic-tow',time:new Date(d.time).toISOString(),tow:d}));root.WatchBridge.alert('tow','AIS · '+root.NauticAISTow.title(d)+' · '+d.tugName+' / '+d.cargoName+(d.nearbyTugs>1?' · '+d.nearbyTugs+' remorqueurs à proximité':''),root.NauticAISTow.guidance);}
  if(notice.observe(r,{moving:M.measure(r,options.minimum||10).moving,eligible:fresh,silent:options.movementSound===false||departures.length>0||!!tow?.associated(r),now}))root.WatchBridge.alert('movement','AIS · nouveau bateau en mouvement','');
  notice.prune(now);
  // A radial approach alone is not a reliable collision or overtaking alarm.
 };
})(globalThis);
