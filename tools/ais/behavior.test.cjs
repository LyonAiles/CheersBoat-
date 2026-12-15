const assert=require('node:assert/strict'),B=require('../../app/src/main/assets/nautic-ais-behavior.js');
assert.equal(B.colors[2],'#b34d68','confirmation uses bordeaux');
const t=Date.now(),a={lat:47,lon:-1},b={lat:47.002,lon:-1},base={mmsi:'227123456',speed:8};
let tracker=B.analysis(),r;for(let i=0;i<8;i++){r={...base,...(i%2?a:b),time:t+i*60000};tracker.observe(r,r.time);const result=tracker.report(r,{now:r.time});if(i===2)assert.equal(result.level,0);if(i===3)assert.equal(result.level,1);}assert.equal(tracker.report(r,{now:r.time}).label,'Navette');assert.equal(tracker.report(r,{now:r.time}).level,2);
assert.equal(tracker.report(r,{now:r.time+400000}),null,'stale analysis hidden');
tracker=B.analysis();for(let i=0;i<6;i++){r={...base,...a,speed:0,time:t+i*120000};tracker.observe(r,r.time);}let result=tracker.report(r,{now:r.time,shore:150});assert.equal(result.label,'Arrêt');assert.equal(result.level,2);assert.ok(result.reason.includes('non vérifiable'));
tracker=B.analysis();for(let i=0;i<4;i++){r={...base,lat:47,lon:-1+i*.001,time:t+i*60000};tracker.observe(r,r.time);}assert.equal(tracker.report(r,{now:r.time}),null,'straight course is ordinary');assert.equal(tracker.report(r,{now:r.time,ferry:{}}).label,'Navette');
tracker=B.analysis();for(let i=0;i<4;i++){r={...base,lat:47.004-i*.001,lon:-1,time:t+i*60000};tracker.observe(r,r.time);}result=tracker.report(r,{now:r.time,own:{...a,t:r.time,acc:5}});assert.equal(result.label,'Approche proche');assert.equal(result.level,2);assert.ok(result.reason.includes('non établi'));
tracker.observe({...r,time:r.time-1000},r.time);assert.equal(tracker.report(r,{now:r.time,own:{...a,t:t-100000,acc:5}}),null,'no approach warning with stale own GPS');console.log('PASS behavioral stages, missed-stop shuttle, stationary inference, stale/outlier/normal-course filters and measured closure');

tracker=B.analysis();for(let i=0;i<3;i++){r={...base,lat:47,lon:[-1,-.998,-.999][i],time:t+i*60000};tracker.observe(r,r.time);}assert.equal(tracker.report(r,{now:r.time}).label,'Demi-tour');
tracker=B.analysis();for(let i=0;i<4;i++){r={...base,lat:47,lon:-1+i*.001,speed:[12,10,8,5][i],time:t+i*60000};tracker.observe(r,r.time);}assert.equal(tracker.report(r,{now:r.time}).label,'Ralentissement');
