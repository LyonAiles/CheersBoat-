const assert=require('node:assert/strict'),N=require('../../app/src/main/assets/nautic-ais-notify.js');
let now=1000000,t=0;const g=N.movementGate(),r=(id,speed=5)=>({mmsi:id,time:++t,speed});const event=(id,moving=true,eligible=true,speed=5)=>g.observe(r(id,speed),{moving,eligible,now});
assert.equal(event('A',false),false,'a first fix alone does not move');now+=1000;assert.equal(event('A'),true,'first confirmed movement signals');now+=1000;assert.equal(event('A'),false,'ordinary moving updates stay quiet');now+=1000;assert.equal(event('B'),false,'another start in same series is grouped');now+=60000;assert.equal(event('B'),false,'suppressed member does not beep on later updates');assert.equal(event('C'),true,'new independent start after quiet time signals');
now+=1000;event('A',false,true,0);now+=30000;event('A',false,true,0);now+=1000;assert.equal(event('A'),false,'short apparent stop cannot rearm');now+=1000;event('A',false,true,0);now+=61000;event('A',false,true,0);now+=1000;assert.equal(event('A'),false,'a listed moving vessel never rearms on stop/restart');
now+=61000;assert.equal(event('D',true,false),false,'stale/outside/background sources are ineligible');now+=1000;assert.equal(event('D'),true,'first eligible live confirmation may signal');const duplicate=r('E');now+=61000;assert.equal(g.observe(duplicate,{moving:true,eligible:true,now}),true);now+=61000;assert.equal(g.observe(duplicate,{moving:true,eligible:true,now}),false,'same-source timestamp never signals twice');now+=1000;event('E',false,false,0);now+=61000;event('E',false,false,0);assert.equal(event('E'),false,'missing/stale observations cannot rearm');
now+=7200001;g.prune(now);assert.equal(event('A'),false,'loss/reacquisition inside 24h remains quiet');const restored=N.movementGate();restored.restore(g.saved(),now);assert.equal(restored.observe(r('A'),{moving:true,eligible:true,now}),false,'persistent known vessel stays quiet');now+=86400001;restored.prune(now);assert.equal(restored.observe(r('A'),{moving:true,eligible:true,now}),true,'expired vessel can be new again');
console.log('PASS AIS first-movement sound, burst grouping, no per-update repeats, quiet stop/restart, duplicates and ineligible data');

const g5=N.perimeterGate();let tick5=Date.now();const observe=(distance,approaching=true,eligible=true)=>g5.observe('boat',{distance,approaching,eligible,time:tick5+=10000,now:tick5});
assert.equal(observe(4900),false,'first sighting is not a crossing');
assert.equal(observe(5400),false);assert.equal(observe(4990),true);assert.equal(observe(4800),false);
assert.equal(observe(5100),false);assert.equal(observe(4900),false,'hysteresis prevents noise re-alert');
assert.equal(observe(5400),false);assert.equal(observe(4900,false),false,'departing does not alert');
assert.equal(observe(5400,true,false),false);assert.equal(observe(4900),false,'remote/ineligible records do not arm');
assert.equal(observe(5400),false);tick5+=200000;assert.equal(observe(4900),false,'stale approach is not a confirmed crossing');
console.log('PASS 5 km observed approach with hysteresis, no initial/replay/stale alert');
