const assert=require('assert'),D=require('../../app/src/main/assets/nautic-local-data.js');
(async()=>{
 const a={south:48.851,north:48.852,west:2.341,east:2.342},b={south:48.852,north:48.853,west:2.342,east:2.343};
 assert.equal(D.signTiles(a)[0].id,D.signTiles(b)[0].id,'different nearby viewports reuse a fixed cell');
 assert.equal(D.signTiles({south:40,north:60,west:0,east:20}).length,0,'no broad network crawl');
 assert.ok(D.signTiles(a)[0].workId.startsWith('fr-'),'reuse existing navigation lot');
 const plan=D.tiles({lat:48.4,lon:2.7},100000);assert.equal(plan.length,9);assert.equal(new Set(plan.map(t=>t.id)).size,9);assert(plan.every(t=>t.radius===6000));
 const disk=new Map(),completed=[];let fetched=0;
 const run=()=>D.sync({plan:plan.slice(0,3),read:key=>disk.get(key),fetch:async tile=>{
  fetched++;if(fetched===2)throw Error('network lost');
  const entry={id:tile.id,updated:Date.now(),elements:[]};disk.set(tile.id,entry);return {entry,source:'externe'};
 },progress(){},checkpoint:id=>completed.push(id)});
 await assert.rejects(run(),/network lost/);assert.equal(disk.size,1);assert.equal(completed.length,1);
 await run();assert.equal(disk.size,3);assert.equal(fetched,4,'resume skips successfully committed first lot');
 let calls=0;await D.sync({plan:plan.slice(0,3),read:key=>disk.get(key),fetch(){calls++},progress(){},checkpoint(){}});assert.equal(calls,0,'fresh local data require no network');
 let partialFetch=0;await D.sync({plan:plan.slice(0,1),read:key=>({...disk.get(key),complete:false}),fetch:async tile=>{partialFetch++;return {entry:disk.get(tile.id),source:'externe'}},progress(){},checkpoint(){}});assert.equal(partialFetch,1,'a partial bootstrap lot must not suppress a full lookup');
 // Disabling the chart mid-sync saves the completed lot, then stops before the next request.
 let enabled=true,requests=0;const stopped=[];
 await D.sync({plan:plan.slice(0,3),read:()=>null,fetch:async tile=>{requests++;enabled=false;return {entry:{id:tile.id,updated:Date.now(),elements:[]},source:'externe'};},progress(){},checkpoint:id=>stopped.push(id),shouldContinue:()=>enabled});
 assert.equal(requests,1);assert.deepEqual(stopped,[plan[0].id]);
 await D.sync({plan,read:()=>null,fetch:()=>{throw Error('must not fetch')},progress(){},checkpoint(){},shouldContinue:()=>false});
 console.log('PASS: bounded region, unique lots, restart skips saved lots, fresh local data skip network');
})().catch(e=>{console.error(e);process.exitCode=1});
