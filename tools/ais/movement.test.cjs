const assert=require('node:assert/strict'),M=require('../../app/src/main/assets/nautic-ais-motion.js'),J=require('../../app/src/main/assets/nautic-ais-journal.js'),C=require('../../app/src/main/assets/nautic-ais-core.js');
const now=Date.now(),first={mmsi:'227123456',lat:48.85,lon:2.3,time:now,speed:30,course:90};assert.equal(M.measure(first).moving,false,'first position never establishes movement, even with AIS speed');
const small={...first,previous:first,lon:2.30005,time:now+10000};assert.ok(M.measure(small).distance<10);assert.equal(M.measure(small).moving,false);const moved={...first,previous:first,lon:2.301,time:now+20000};assert.equal(M.measure(moved).moving,true);assert.equal(M.measure(moved,100).moving,false);
const palette=J.palette(),log=J.journal([],id=>palette.get(id));assert.equal(log.record(first,null,now,'flux',10),false);assert.equal(log.record(small,first,now+10000,'flux',10),false);assert.equal(log.entries().length,0);assert.ok(log.record(moved,small,now+20000,'flux',10));assert.ok(log.entries()[0].advance>10);
const river={type:'Polygon',coordinates:[[[2.29,48.849],[2.31,48.849],[2.31,48.851],[2.29,48.851],[2.29,48.849]]]};assert.ok(M.shoreDistance(first,river)>100);assert.ok(M.shoreDistance({...first,lat:48.84905},river)<10);assert.equal(M.shoreDistance({...first,lat:48.86},river),null);
const rear={...moved,receivedAt:now,history:[{lat:48.85,lon:2.298},{lat:48.85,lon:2.299}]};const a=M.rearTrace(rear,{path:[first,{...first,lon:2.3005}]},now),b=M.rearTrace(rear,{path:[first,{...first,lon:2.3015}]},now+10000);const length=t=>t.reduce((s,p,i)=>s+(i?C.distance(t[i-1].point,p.point):0),0);assert.ok(length(b)<length(a),'what is added ahead is removed behind');assert.ok(a[0].opacity<a.at(-1).opacity);assert.equal(M.rearTrace(rear,null,now+61000).length,0);
console.log('PASS threshold 10 m, first/small/stationary journal exclusion, measured distance, mapped-bank clearance and progressive rear erasure');

const smallStep=(lon,time)=>({...first,lon,time,speed:5});const p0=smallStep(2.3,now),p1=smallStep(2.30007,now+2000),p2=smallStep(2.30014,now+4000);const v={...p2,previous:p1,history:[p0,p1]};assert.equal(M.measure(v).moving,false);assert.equal(M.visualMeasure(v).moving,true);assert.equal(M.visualMeasure({...v,speed:0}).moving,false,'reported stop stays stopped');assert.equal(M.visualMeasure({...v,lon:p0.lon}).moving,false,'back-and-forth position jitter is not movement');

const declared={...first,snapshot:true,time:now-10000};
assert.equal(M.visualProjection(declared,10,now).declared,true,'fresh provider course and speed allow visual estimate');
assert.equal(M.measure(declared).moving,false,'declared estimate never confirms a displacement');
assert.equal(M.visualProjection({...declared,snapshot:false},10,now).moving,false,'first ordinary live report remains neutral');
assert.equal(M.visualProjection({...declared,speed:0},10,now).moving,false,'stationary snapshot remains neutral');
assert.equal(M.visualProjection({...declared,speed:1.9},10,now).moving,false,'low speed remains neutral');
assert.equal(M.visualProjection({...declared,course:null},10,now).moving,false,'no course, no guess');
assert.equal(M.visualProjection({...declared,time:now-300001},10,now).moving,false,'old estimate disappears');
assert.equal(M.visualProjection({...declared,previous:{...declared,time:now-20000}},10,now).moving,false,'a contrary measured stationary position wins');
assert.equal(M.visualProjection({...moved,snapshot:true},10,now+20000).declared,undefined,'confirmed motion takes priority');
