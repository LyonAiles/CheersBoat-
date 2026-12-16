const assert=require('node:assert/strict'),T=require('../../app/src/main/assets/nautic-ais-tow.js');
const t0=Date.now(),cargo='227100001',tug='227100002';
const p=(id,x,y,t,speed,heading=90)=>({mmsi:id,name:id===cargo?'CAP CARGO':'TYPHON',lat:47+y/111195,lon:-1+x/(111195*Math.cos(47*Math.PI/180)),time:t0+t,speed,course:heading,heading,shipType:id===cargo?70:52,length:id===cargo?168:30,beam:id===cargo?28:10,bowOffset:id===cargo?90:15});
const own=t=>({lat:47,lon:-.95,t:t0+t,acc:10});
function scenario(tugY=0,tugX=130){
 const gate=T.gate(),events=[];
 const send=(id,x,y,t,speed,heading=90,opts={})=>{const r=p(id,x,y,t,speed,heading);events.push(...gate.observe(r,{now:t0+t,own:own(t),...opts}));return r;};
 send(cargo,0,0,0,0);send(tug,tugX,tugY,1000,0);
 send(cargo,0,0,35000,0);const waiting=send(tug,tugX,tugY,36000,.2);
 return {gate,events,send,waiting};
}
let s=scenario();assert.match(s.gate.report(s.waiting,t0+36000).label,/possible/);assert.equal(s.events.length,0,'no alarm while stopped');
s.send(tug,150,0,50000,3);assert.equal(s.events.length,0,'tug moving alone does not alarm');
s.send(cargo,30,0,62000,4);s.send(tug,160,0,63000,4);assert.equal(s.events.length,1,'coordinated departure alerts once');
s.send(cargo,60,0,90000,4);s.send(tug,190,0,91000,4);assert.equal(s.events.length,1,'no repeat while moving');
const other=T.gate();other.restore(s.gate.saved(),t0+91000);assert.equal(other.observe(p(cargo,80,0,110000,4),{now:t0+110000,own:own(110000)}).length,0,'foreground/background handoff suppresses repeats');
// A genuinely new departure after both settle for three minutes is a distinct event.
for(const t of [120000,180000,240000,300000]){s.send(cargo,60,0,t,0);s.send(tug,190,0,t+1000,0);}
s.send(cargo,90,0,320000,4);s.send(tug,220,0,321000,4);assert.equal(s.events.length,2,'a genuine later departure can rearm');
s=scenario(150);s.send(cargo,30,0,62000,4);s.send(tug,160,150,63000,4);assert.equal(s.events.length,0,'parallel but lateral unrelated vessels are excluded');
s=scenario(0,-130);s.send(cargo,30,0,62000,4);s.send(tug,-100,0,63000,4);assert.equal(s.events.length,0,'tug astern is not this particular case');
s=scenario();s.send(cargo,30,0,62000,4,90,{own:{...own(0),t:t0-90000}});s.send(tug,160,0,63000,4,90,{own:{...own(0),t:t0-90000}});assert.equal(s.events.length,0,'no nearby alarm without recent GPS');
s=scenario();s.send(cargo,40,0,250000,4);s.send(tug,170,0,251000,4);assert.equal(s.events.length,0,'freshness gap cannot cause a reconstructed departure');
const initial=T.gate();assert.equal(initial.observe(p(cargo,30,0,62000,4),{now:t0+62000,own:own(62000)}).length,0);assert.equal(initial.observe(p(tug,160,0,63000,4),{now:t0+63000,own:own(63000)}).length,0,'already moving on startup does not alarm');
const tug2='227100003';
// A waiting nearer tug must not conceal the farther forward tug.
s=scenario();s.send(tug2,190,0,37000,0);
s.send(cargo,30,0,62000,4);s.send(tug2,220,0,63000,4);
assert.equal(s.events.length,1);assert.equal(s.events[0].nearbyTugs,2);assert.deepEqual(s.events[0].tugs,[tug2]);
s.send(tug,160,0,65000,4);assert.equal(s.events.length,1,'no repeat as a second tug begins to move');
assert.match(s.gate.report(p(tug,160,0,65000,4),t0+65000).label,/probable/);
// A second tug astern may be associated, but cannot independently trigger this alarm.
s=scenario();s.send(tug2,-125,0,37000,0);s.send(cargo,30,0,62000,4);s.send(tug2,-95,0,63000,4);
assert.equal(s.events.length,0);s.send(tug,160,0,65000,4);
assert.equal(s.events.length,1);assert.equal(s.events[0].nearbyTugs,2);assert.equal(s.events[0].tugs.length,2);
// Two- or three-minute report intervals at low speed are plausible on this feed.
// The two-minute gap no longer discards an observed stationary configuration.
s=scenario();s.send(tug,170,0,155000,3);s.send(cargo,40,0,161000,3);
assert.equal(s.events.length,1);assert.equal(s.events[0].kind,'departure');
// Restart while already underway: neither a single sample nor a single
// calculated movement is sufficient; compare two measured intervals.
function ongoing(tugX=130,tugY=0,coords2=null,cadence=66000){
 const gate=T.gate(),events=[];
 for(let i=0;i<5;i++){
  const t=1000+i*cadence,x=i*cadence/1000;
  events.push(...gate.observe(p(cargo,x,0,t,3.6),{now:t0+t,own:own(t)}));
  events.push(...gate.observe(p(tug,tugX+x,tugY,t+3000,3.6),{now:t0+t+3000,own:own(t+3000)}));
  if(coords2)events.push(...gate.observe(p(tug2,coords2[0]+x,coords2[1],t+5000,3.6),{now:t0+t+5000,own:own(t+5000)}));
  if(i<2)assert.equal(events.length,0,'no alert from one measured interval');
 }
 return {gate,events};
}
const active=ongoing(130,0,[-110,0]);assert.equal(active.events.length,1,'already underway, only one alarm');
assert.equal(active.events[0].kind,'ongoing');assert.match(T.title(active.events[0]),/en cours/);
assert.equal(ongoing(130,150).events.length,0,'parallel but unrelated outside corridor');
assert.equal(ongoing(-110,0).events.length,0,'astern tug alone insufficient');
assert.equal(ongoing(130,0,[-110,0],359000).events.length,1,'confirmed coordinated motion at six-minute historical intervals, with fresh paired latest reports');
const persisted=T.gate();persisted.restore(active.gate.saved(),t0+266000);
assert.equal(persisted.observe(p(cargo,330,0,331000,3.6),{now:t0+331000,own:own(331000)}).length,0,'no duplicate after restart');
console.log('PASS forward tug and cargo coordinated departure, single notification, handoff, stationary/solo/lateral/astern/stale exclusions');
