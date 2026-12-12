const assert=require('node:assert/strict'),C=require('../../app/src/main/assets/nautic-ais-core.js');
const base=Date.now(),tracker=C.cadence(),sample=(id,t,extra={})=>({mmsi:id,time:base+t,...extra});
tracker.observe(sample('a',0),base);tracker.observe(sample('a',10000),base+10000);assert.equal(tracker.mean(base+10000),null,'require two intervals');
tracker.observe(sample('a',30000),base+30000);assert.equal(tracker.mean(base+30000,'a'),15);
tracker.observe(sample('a',30000),base+31000);tracker.observe(sample('a',20000),base+32000);assert.equal(tracker.mean(base+32000,'a'),15,'duplicate/static/out-of-order updates are ignored');
tracker.observe(sample('b',1000),base+1000);tracker.observe(sample('b',41000),base+41000);tracker.observe(sample('b',81000),base+81000);assert.equal(tracker.mean(base+81000),27.5,'average per-vessel cadence, not interleaved fleet messages');
tracker.observe(sample('a',40000,{snapshot:true}),base+40000);assert.equal(tracker.mean(base+81000,'a'),15,'snapshot positions do not affect live cadence');
tracker.pause();tracker.observe(sample('a',90000),base+90000);assert.equal(tracker.mean(base+90000,'a'),15,'reconnect pause is not counted as boat cadence');
assert.equal(tracker.mean(base+400000),null,'stale statistics expire');tracker.clear();assert.equal(tracker.mean(base+500000),null);
const burst=C.cadence();burst.observe(sample('x',0),base);burst.observe(sample('x',100),base+100);burst.observe(sample('x',200),base+200);assert.equal(burst.mean(base+200),null,'snapshot bursts do not imply subsecond refresh');
console.log('PASS AIS cadence: per-vessel rolling mean, minimum evidence, fleet independence, duplicates/static/snapshots, reconnect and expiry');

const jsonSource=C.cadence();for(const t of [0,10000,20000])jsonSource.observe(sample('live-json',t,{synthesized:true}),base+t);assert.equal(jsonSource.mean(base+20000),10,'JSON-derived live events are real refreshes even when not VHF raw');
