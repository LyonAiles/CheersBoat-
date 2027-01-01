const assert=require('node:assert/strict'),M=require('../../app/src/main/assets/nautic-ais-motion.js'),C=require('../../app/src/main/assets/nautic-ais-core.js');
const now=Date.now(),a={lat:48.85,lon:2.30},b={lat:48.85,lon:2.31},c={lat:48.855,lon:2.31},d={lat:48.855,lon:2.32};
const edge=(from,to,p,q)=>({from,to,a:p,b:q,length:C.distance(p,q)});
const edges=[edge('a','b',a,b),edge('b','c',b,c),edge('c','d',c,d)];
const net=M.network(edges),r={...a,time:now-60000,speed:18,course:90};
const ghost=M.predict(net,r,now);assert.ok(ghost);assert.ok(ghost.lon<=b.lon+.000001,'turn stays on the channel');assert.equal(ghost.horizon,1800,'long visual lifetime is independent of route curvature');
assert.equal(M.predict(net,{...r,speed:0},now),null);assert.ok(M.predict(net,{...r,time:now-181000},now));assert.equal(M.predict(net,{...r,time:now-1801000},now),null);
assert.equal(M.predict(net,{...r,lat:a.lat+.1},now).approximate,true,'missing geometry permits an explicitly approximate last-course projection');
const straight=M.network([edge('a','b',a,b)]),straightGhost=M.predict(straight,r,now);assert.equal(straightGhost.horizon,ghost.horizon);
const fork=M.network([...edges,edge('b','x',b,{lat:48.846,lon:2.315})]);assert.equal(M.trace(fork,a,90,3000).reason,'embranchement');
const blocked=M.network(edges,[{lat:48.85,lon:2.305,category:'lock'}]);assert.equal(M.trace(blocked,a,90,3000).reason,'ouvrage');assert.ok(M.trace(blocked,a,90,3000).length<400);
const own={lat:48.85,lon:2.308,t:now,speed:1,head:90,acc:5};
const fresh={...r,time:now};assert.ok(M.encounter(straight,fresh,own,now),'faster follower');
assert.equal(M.encounter(straight,{...fresh,speed:2},own,now),null,'slower follower');
assert.ok(M.encounter(straight,fresh,{...own,head:270},now),'head-on');
assert.equal(M.encounter(straight,fresh,{...own,lat:48.86},now),null,'no encounter time toward land');
assert.equal(M.encounter(blocked,fresh,own,now),null,'lock suppresses time');
assert.equal(M.encounter(straight,{...fresh,course:270},own,now),null,'departing vessel');
const later=M.encounter(straight,r,own,now),early=M.encounter(straight,fresh,own,now);assert.ok(later.seconds<early.seconds,'age uses relative speed correctly');
console.log('PASS AIS ghosts on curves, adaptive horizon, junctions, locks, stationary/stale data, head-on/catch-up and off-river observation');
assert.ok(M.rearApproach(straight,fresh,own,now,3));
assert.equal(M.rearApproach(straight,fresh,{...own,head:270},now,3),null,'head-on is not rear approach');
assert.equal(M.rearApproach(straight,fresh,{...own,head:null},now,3),null,'unknown own heading');
assert.equal(M.rearApproach(straight,fresh,{...own,t:now-21000},now,3),null,'old GPS');
assert.equal(M.rearApproach(straight,fresh,{...own,acc:100},now,3),null,'poor GPS accuracy');
assert.equal(M.rearApproach(straight,fresh,own,now,.5),null,'outside configured time');
assert.equal(M.rearApproach(blocked,fresh,own,now,15),null,'known lock before catch-up');
let calls=0;const gate=M.approachGate(),first={...fresh,mmsi:'227123456'},fire=()=>{calls++;return true};
gate.update(first,true,now,fire);gate.update(first,true,now+1000,fire);assert.equal(calls,0,'animation cannot stand in for two received positions');
gate.update({...first,time:now+2000},true,now+2000,fire);assert.equal(calls,1);
gate.update({...first,time:now+3000},true,now+3000,fire);assert.equal(calls,1,'once per approach');
gate.update(first,false,now+124000,fire);gate.update({...first,time:now+125000},true,now+125000,fire);gate.update({...first,time:now+126000},true,now+126000,fire);assert.equal(calls,2,'rearm after two minutes without eligible approach');
console.log('PASS automatic rear approach: configurable threshold, heading, freshness, locks, two reports, no repeated commands and rearming');
const land={lat:48.853,lon:2.308,t:now,speed:0,acc:5};
assert.ok(M.approaching(fresh,land,now),'approaching onshore GPS without snapping observer to the river');
assert.equal(M.approaching({...fresh,course:270},land,now),false,'departing vessel excluded from expensive projections');
assert.equal(M.approaching({...fresh,speed:0},land,now),false,'stationary vessel has no ghost');
assert.equal(M.approaching({...fresh,speed:3.6},own,now),false,'equal speed same direction does not close');
const passage=M.closestPassage(straight,fresh,land,now);assert.ok(passage);assert.equal(passage.kind,'passage au plus près');
assert.equal(M.encounter(straight,fresh,land,now),null,'onshore passage is not an actual encounter');
assert.equal(M.closestPassage(blocked,fresh,land,now),null,'no passage estimate beyond a lock');
console.log('PASS onshore approach filter, departing/stationary/equal-speed exclusions and clearly separate closest-passage time');

const old={...r,time:now-1200000};const extended=M.predict(null,old,now);assert.ok(extended);assert.equal(extended.approximate,true);assert.ok(extended.opacity>0);assert.ok(M.predict(null,{...old,time:now-2400000},now,3600));assert.equal(M.predict(null,{...old,time:now-2400000},now,1800),null);
assert.ok(M.approaching({...fresh,time:now-1200000}, {...land,t:now},now,1800000));assert.equal(M.encounter(straight,old,own,now),null,'old visual projections never become encounter times');assert.equal(M.rearApproach(straight,old,own,now,15),null,'old data never triggers automatic Trématage');
const held=M.predict(blocked,{...r,time:now-1200000},now);assert.ok(held.limited);assert.ok(held.lon<2.305,'known lock still holds the estimated boat before it');
console.log('PASS prolonged 30-minute ghosts, configurable lifetime, coarse last-course fallback and unchanged fresh-only actions');

const capped=M.predict(null,old,now);assert.ok(C.distance(old,capped)<=100.01);assert.ok(capped.limited);const still=M.predict(null,old,now+60000);assert.equal(still.lon,capped.lon);assert.equal(still.lat,capped.lat);assert.ok(M.predict(null,{...fresh,time:now-10000},now).lon<capped.lon,'early projection still advances at the reported speed');
console.log('PASS visual lifetime does not extend an unknown straight path beyond 100 metres / sixty seconds');
const axial=M.predict(net,{...r,time:now-2000},now,1800,0);
assert.ok(axial.lat>a.lat);assert.ok(Math.abs(axial.lon-a.lon)<1e-8,'first metres follow measured boat axis rather than snapped channel');

// Hull drawing uses the local projected water plane, not screen rotation alone.
const hullPoint={lat:47.2,lon:-1.55},hullZoom=16;
const flatPixels=512*2**hullZoom/(2*Math.PI*6371000*Math.cos(hullPoint.lat*Math.PI/180));
function hullView(pitch,scale=1,yaw=0){
 const k=Math.PI/180*6371000*flatPixels*scale,c=Math.cos(yaw*Math.PI/180),s=Math.sin(yaw*Math.PI/180),foreshorten=Math.cos(pitch*Math.PI/180);
 return ([lon,lat])=>{const x=(lon-hullPoint.lon)*Math.cos(hullPoint.lat*Math.PI/180)*k,y=-(lat-hullPoint.lat)*k;return {x:400+c*x-s*y,y:300+(s*x+c*y)*foreshorten};};
}
const flatHull=M.hullProjection(hullPoint,0,hullZoom,hullView(0));
assert.ok(Math.abs(flatHull[0]-1)<.01&&Math.abs(flatHull[3]-1)<.01);
const pitchedHull=M.hullProjection(hullPoint,0,hullZoom,hullView(70));
assert.ok(Math.abs(pitchedHull[0]-1)<.01&&Math.abs(pitchedHull[3]-Math.cos(70*Math.PI/180))<.01);
const turnedHull=M.hullProjection(hullPoint,90,hullZoom,hullView(70));
assert.ok(Math.abs(turnedHull[1]-Math.cos(70*Math.PI/180))<.01&&Math.abs(turnedHull[2]+1)<.01);
const farHull=M.hullProjection(hullPoint,0,hullZoom,hullView(70,.05));
assert.ok(farHull[0]>=.31&&farHull[0]<=.33&&farHull[3]<.12,'recognizable but still foreshortened at a distant point');
const nearHull=M.hullProjection(hullPoint,0,hullZoom,hullView(70,10));
assert.ok(nearHull[0]<=1.451,'near-camera hull scale remains bounded');
assert.equal(M.hullProjection(hullPoint,0,hullZoom,()=>({x:1,y:1})),null);
assert.equal(M.hullCourse({heading:225,speed:0},{moving:false,course:89}),225);
assert.equal(M.hullCourse({speed:0,course:0},{moving:false,course:89}),null,'no invented direction from GPS jitter');
assert.equal(M.hullCourse({speed:6,course:90},{moving:false,course:null}),90);
assert.equal(M.hullCourse({speed:6,course:90},{moving:true,course:94}),94);
console.log('PASS ground-plane vessel axes, perspective size bounds and real heading preference');

// Mooring adjustment stays inside documented uncertainty, with no raw mutation.
const moor={lat:48,lon:2},xy=(x,y)=>[moor.lon+x/(111195*Math.cos(moor.lat*Math.PI/180)),moor.lat+y/111195];
const rect=(x0,y0,x1,y1)=>[xy(x0,y0),xy(x1,y0),xy(x1,y1),xy(x0,y1),xy(x0,y0)];
const shore={type:'Polygon',coordinates:[rect(2,-100,30,100)]},fit={accuracy:8,beam:4.3,length:13.4,stationary:true,referenceHeading:2};
const adjusted=M.mooredPlacement(moor,[shore],fit);
assert.ok(adjusted&&adjusted.shift>4&&adjusted.shift<=8);
assert.ok(M.angle(adjusted.course,0)<1,'unknown heading follows nearby bank');
assert.deepEqual(moor,{lat:48,lon:2});
assert.equal(M.mooredPlacement(moor,[shore],{...fit,stationary:false}),null);
assert.equal(M.mooredPlacement(moor,[shore],{...fit,accuracy:2}),null);
assert.equal(M.mooredPlacement(moor,[shore],{...fit,accuracy:20}),null);
assert.equal(M.mooredPlacement(moor,[shore],{...fit,heading:90}),null,'cannot fit measured perpendicular heading within uncertainty');
assert.equal(M.mooredPlacement(moor,[{type:'Polygon',coordinates:[rect(2,-100,5,100)]}],fit),null,'narrow water cannot accommodate beam');
assert.equal(M.mooredPlacement(moor,[{type:'Polygon',coordinates:[rect(-30,-100,30,100)]}],fit),null,'open water already plausible');
assert.equal(M.mooredPlacement(moor,[{type:'Polygon',coordinates:[rect(2,-100,30,100),rect(2.1,-15,29,15)]}],fit),null,'island or hole blocks adjustment');
console.log('PASS stationary near-bank graphical estimate respects accuracy, dimensions, heading, raw data and polygon holes');

// A berth is a temporary illustration, not a repeatedly inferred raw position.
const latch=M.mooringMemory(),t0=Date.now(),berth={...adjusted},fixAt=(x,y,time,accuracy=8,speed=0)=>{const [lon,lat]=xy(x,y);return {lat,lon,time,accuracy,speed};};
let searches=0;const locate=()=>{searches++;return berth;};
const locked=latch.update('own',fixAt(0,0,t0),locate,t0);
assert.ok(locked.moored);assert.equal(searches,1);
for(const [x,y,t] of [[-5,0,1000],[1,8,2000],[-8,-10,3000],[0,0,4000]]){
 const q=latch.update('own',fixAt(x,y,t0+t),locate,t0+t);
 assert.equal(q.lon,locked.lon);assert.equal(q.lat,locked.lat);assert.equal(q.course,locked.course);
}
assert.equal(searches,1,'no repeated shoreline search after mooring');
const drift=fixAt(0,28,t0+5000);
assert.ok(latch.update('own',drift,locate,t0+5000).moored);
assert.ok(latch.update('own',drift,locate,t0+6500).moored,'same fix replay is not a departure');
assert.ok(latch.update('own',fixAt(0,-29,t0+7000),locate,t0+7000).moored,'opposed jump not coherent');
assert.ok(latch.update('own',fixAt(0,2,t0+8000),locate,t0+8000).moored,'return inside threshold resets candidate');
assert.ok(latch.update('own',fixAt(0,35,t0+9000,35),locate,t0+9000).moored,'uncertain fix cannot release');
assert.ok(latch.update('own',fixAt(4,26,t0+10000,7,2),locate,t0+10000).moored);
assert.equal(latch.update('own',fixAt(4,31,t0+12000,7,3),locate,t0+12000),null,'two coherent independent GPS positions beyond 20m release mooring');
assert.equal(latch.update('own',fixAt(4,31,t0+12000),locate,t0+13000),null,'no immediate relatch');
assert.equal(searches,1);
assert.ok(latch.update('ais-other',fixAt(0,0,t0+13000),locate,t0+13000).moored,'separate vessel ID');
assert.equal(latch.update('ais-other',fixAt(0,0,t0+13000),locate,t0+500000),null,'expired AIS fix not represented as current');
const already=fixAt(5,0,t0);
const aligned=M.mooredPlacement(already,[shore],{...fit,heading:0,allowAligned:true});
assert.ok(aligned&&aligned.shift===0,'already well aligned and close to bank can also be held');
assert.equal(M.mooredPlacement(fixAt(15,0,t0),[shore],{...fit,heading:0,allowAligned:true}),null,'no mooring guess far from bank');
console.log('PASS stable mooring memory, coherent distinct fixes, threshold, freshness, per-vessel lock and already aligned boat');
{
 const fs=require('node:fs'),vm=require('node:vm');const source=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
 const ctx={window:{NauticAISMotion:M},vector:{},Date:{now:()=>t0+12000}};
 vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf(' const dockCache=new WeakMap();'),source.indexOf(' function paintAISMarkers(){')),ctx);
 let count=0;ctx.chartMooring=()=>{count++;return berth;};
 const ais=(x,y,time,stable=true)=>({...fixAt(x,y,time),id:'227123456',stationary:stable,dockDistance:2000,dockTime:time,dockAccuracy:stable?8:null,dockFixAccuracy:8,dockSpeed:stable?0:3});
 const first=ais(0,0,t0),display=ctx.dockAISPoint(first);assert.ok(display.moored);assert.equal(count,1);
 const next=ais(-3,6,t0+2000,false),held=ctx.dockAISPoint(next);
 assert.equal(held.lon,display.lon);assert.equal(held.lat,display.lat);assert.equal(held.stationary,true);
 assert.equal(held.rawPoint.lon,next.lon);assert.equal(held.rawPoint.lat,next.lat);assert.equal(next.stationary,false);
 assert.equal(count,1);
 assert.ok(ctx.dockAISPoint(ais(4,28,t0+5000,false)).moored);
 assert.equal(ctx.dockAISPoint(ais(4,35,t0+7000,false)).moored,undefined);
 assert.equal(ctx.dockAISPoint({...ais(0,0,t0+8000),remote:true}).moored,undefined);
 assert.equal(ctx.dockAISPoint({...ais(0,0,t0+8000),raceSailboat:true}).moored,undefined);
}
console.log('PASS AIS display bridge preserves received coordinates, holds the individual mooring and excludes remote/race vessels');
