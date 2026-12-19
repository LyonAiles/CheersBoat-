const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),C=require('../../app/src/main/assets/nautic-ais-core.js');
const app=fs.readFileSync('app/src/main/assets/app.js','utf8'),ctx={distanceM:C.distance};vm.createContext(ctx);
vm.runInContext(app.slice(app.indexOf('function gpsMovementConsistent('),app.indexOf('function onPos(result)')),ctx);
const fix=(metres,t,speed)=>({lat:48.85+metres/111195,lon:2.3,t,speed,acc:5});
for(const kmh of [5,30,120,300])for(const dt of [1,2,5]){
 const v=kmh/3.6,a=fix(0,0,v),b=fix(v*dt,dt*1000,v),c=fix(v*dt*2,dt*2000,v);
 assert.equal(ctx.gpsMovementConsistent(a,b,c,5),true,`${kmh} km/h at ${dt}s cadence must update`);
 b.speed=c.speed=null;assert.equal(ctx.gpsMovementConsistent(a,b,c,5),true,'derive missing speed from preceding movement');
}
assert.equal(ctx.gpsMovementConsistent(fix(0,0,2),fix(10,1000,2),fix(2000,2000,2),5),false,'isolated jump rejected');
assert.equal(ctx.gpsMovementConsistent(fix(0,0,2),fix(10,1000,2),fix(12,32000,2),5),false,'stale candidate cannot confirm');
assert.equal(ctx.gpsMovementConsistent(fix(0,0,2),null,fix(12,2000,2),5),false);
assert.ok(app.includes('if(gpsMovementConsistent(stableFix,movingCandidate,p,uncertainty))movementConfirm++'));
assert.equal(ctx.gpsDisplaySpeed(18.8,0,50000,15),0,'GPS speed alone never starts the gauge');
assert.equal(ctx.gpsDisplaySpeed(18.8,50000,50500,15),18.8,'confirmed movement shows speed');
assert.equal(ctx.gpsDisplaySpeed(18.8,50000,70000,15),0,'stale position movement cannot leave spurious speed visible');
assert.equal(ctx.gpsDisplaySpeed(3,50000,66000,10),3,'slow genuine navigation retained between confirmed movements');
assert.equal(ctx.gpsDisplaySpeed(null,50000,50500,15),null,'missing or unreliable GPS speed remains unknown');
console.log('PASS boat/train GPS confirmation at 5–300 km/h and 1–5s cadence, missing speed, jump and stale filters');
