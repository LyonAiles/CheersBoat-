const assert=require('node:assert/strict'),C=require('../../app/src/main/assets/nautic-ais-core.js');
// Wire shape observed on the public provider near Paris, 12 December 2026.
const raw={type:'event',mmsi:226010040,msg_type:'PositionReport',time:'2026-12-12T16:11:13.623509629Z',lat:48.85722833333333,lon:2.344581666666667,source:'aisstream',synthesized:true,message:{Valid:true,Sog:8.1,Cog:288.6}};
const now=Date.parse('2026-12-12T16:11:57.282Z');const r=C.parse(raw,null,now);assert.ok(r);assert.equal(r.speed,8.1*1.852);
assert.equal(C.parse({...raw,time:'2026-12-12T15:52:51Z'},null,now),null,'twenty-minute backlog must not animate as current');
const feature={type:'Feature',id:244700900,geometry:{type:'Point',coordinates:[2.307551666666667,48.86311833333333]},properties:{mmsi:244700900,msg_type:'PositionReport',seen:'2026-12-12T16:11:02Z',name:'DESTINY',sog:0,cog:294.5,source:'aisstream'}};
const snapshot=C.fromFeature(feature,null,now);assert.ok(snapshot);assert.equal(snapshot.name,'DESTINY');assert.equal(snapshot.time,Date.parse(feature.properties.seen));assert.equal(snapshot.snapshot,true);
assert.equal(C.fromFeature({...feature,properties:{...feature.properties,msg_type:'ShipStaticData'}},null,now),null,'last static message is not a fresh position timestamp');
assert.equal(C.fromFeature({...feature,properties:{...feature.properties,seen:'2026-12-12T15:52:51Z'}},null,now),null);
console.log('PASS actual provider JSON shape, nanosecond timestamps, delayed backlog and safe recent-position snapshot decoding');

const archived=C.parse({...raw,time:'2026-12-12T15:52:51Z'},null,now,1800000);assert.ok(archived);assert.equal(archived.time,Date.parse('2026-12-12T15:52:51Z'),'extended visual retention keeps the historical timestamp');
