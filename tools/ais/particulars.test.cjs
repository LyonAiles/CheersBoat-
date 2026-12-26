const assert=require('node:assert/strict'),C=require('../../app/src/main/assets/nautic-ais-core.js');
const now=Date.now(),e={type:'event',mmsi:227123456,time:new Date(now).toISOString(),lat:47,lon:-1,msg_type:'PositionReport',message:{Valid:true,Sog:5,Cog:90}},r=C.parse(e,null,now);
const stat={...e,msg_type:'ShipStaticData',message:{Valid:true,Name:'BAC@@@',Type:60,Dimension:{A:20,B:5,C:4,D:4}}};let a=C.parse(stat,r,now);assert.equal(a.name,'BAC');assert.equal(a.shipType,60);assert.equal(a.length,25);assert.equal(a.beam,8);assert.equal(a.time,r.time);assert.equal(a.receivedAt,r.receivedAt);assert.equal(a.resetUntil,r.resetUntil);assert.ok(C.vesselDetails(a).includes('Passagers · Dimensions : 25 × 8 m'));
let moved=C.parse({...e,time:new Date(now+10000).toISOString()},a,now+10000);assert.equal(moved.length,25);assert.equal(moved.shipType,60);
const partB={...stat,msg_type:'StaticDataReport',message:{Valid:true,PartNumber:true,ReportB:{Valid:true,ShipType:37,Dimension:{A:8,B:5,C:2,D:2}}}},partA={...stat,msg_type:'StaticDataReport',message:{Valid:true,ReportA:{Valid:true,Name:'PLAISANCE'}}};let b=C.particulars(partA,C.particulars(partB));assert.equal(b.name,'PLAISANCE');assert.equal(b.length,13);assert.equal(b.shipType,37);
b=C.particulars({...stat,message:{Valid:true,Type:0,Dimension:{A:0,B:0,C:0,D:0}}},b);assert.equal(b.length,13,'unavailable values preserve known dimensions');assert.equal(b.shipType,37);
assert.equal(C.particulars({...stat,mmsi:982271234}).length,undefined,'auxiliary craft mothership encoding is not dimensions');
const broken=C.particulars({...stat,message:{Type:300,Dimension:{A:-1,B:5,C:'4',D:4}}});assert.equal(broken.length,undefined);assert.equal(broken.beam,undefined);assert.equal(broken.shipType,undefined);
assert.ok(C.vesselDetails({}).includes('non renseignées'));assert.ok(C.vesselDetails({length:25}).includes('largeur non renseignée'));
const sentinel=C.particulars({...stat,message:{Type:70,Dimension:{A:511,B:1,C:63,D:1}}});assert.ok(C.vesselDetails(sentinel).includes('≥ 512'));
let f=C.fromFeature({id:e.mmsi,geometry:{type:'Point',coordinates:[-1,47]},properties:{msg_type:'PositionReport',seen:e.time,type:36,length:13.4,beam:4.3}},null,now);assert.equal(f.shipType,36);assert.equal(f.length,13.4);assert.ok(C.vesselDetails(f).includes('13,4 × 4,3 m'));
console.log('PASS AIS class A/B particulars, metre dimensions, unavailable/invalid fields, auxiliary exclusion, bounds and preserved position freshness');

assert.equal(C.parse({...stat,time:new Date(now+60000).toISOString()},r,now),r,'future static data rejected');assert.equal(C.parse({...stat,message:{Valid:false,Type:80}},r,now),r,'invalid static message rejected');

assert.deepEqual(C.vesselCard({name:'Lola',shipType:60,length:69,beam:13,distance:9100,speed:5},'S’approche','Navette probable').split('\n'),['Lola · S’approche','Bateau passager','69 × 13 m','Navette probable','9,1 km','5,0 km/h']);

assert.deepEqual(C.vesselIcon({}),{category:'inconnu',width:14,height:22});
const small=C.vesselIcon({shipType:37,length:13.4,beam:4.3}),large=C.vesselIcon({shipType:60,length:69,beam:13});
assert.equal(small.category,'plaisance');assert.equal(large.category,'passagers');assert.ok(large.width>small.width&&large.height>small.height);
assert.equal(C.vesselIcon({shipType:70,length:1022,beam:126}).height,30);assert.equal(C.vesselIcon({shipType:80,length:1022,beam:126}).width,24);assert.equal(C.vesselIcon({shipType:36}).category,'voilier');

const testHull={shipType:70,length:80,beam:10},distant=C.vesselIcon(testHull,9),medium=C.vesselIcon(testHull,14),close=C.vesselIcon(testHull,19);
assert.ok(distant.height<medium.height&&medium.height<close.height,'symbol grows with zoom');
assert.ok(close.width/close.height<medium.width/medium.height,'close view approaches the declared narrow hull ratio');
assert.ok(C.vesselIcon(testHull,22).height<=88&&C.vesselIcon(testHull,22).width<=38,'close hull remains bounded');
assert.deepEqual(C.vesselIcon(testHull,NaN),medium,'unknown zoom falls back to nominal rendering');
assert.deepEqual(C.vesselHitSize({},9,0),[28,32],'minimum touch target is independent of far-view artwork');
assert.ok(C.vesselHitSize(testHull,19,90)[0]>=close.height+4,'rotated broadside hull remains completely tappable');
assert.ok(C.vesselHitSize(testHull,19,0)[1]>=close.height+4,'bow-on hull remains completely tappable');
console.log('PASS progressive zoom, near-view proportions, size limits and rotated touch targets');

const max=C.maxDraught(C.maxDraught({}, {draft:2.3,airDraft:4.38}),{draft:1.2,airDraft:0});assert.equal(max.draft,2.3);assert.equal(max.airDraft,4.38);assert.equal(C.draughtSummary({maxDraught:max}),'TA 4,38 · TE 2,30 m · max. relevés');assert.equal(C.draughtSummary({}), '');assert.equal(C.draughtSummary({draft:25.5,draftAtLeast:true}), 'TE ≥ 25,50 m · max. relevés');
