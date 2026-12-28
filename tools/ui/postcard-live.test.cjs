const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
global.NauticPostcardCapture=require('../../app/src/main/assets/nautic-postcard-capture.js');
const live=require('../../app/src/main/assets/nautic-postcard-live.js');
class Map extends EventEmitter{
 jumpTo(c){this.camera=c;}
 triggerRepaint(){queueMicrotask(()=>this.emit('render'));}
 areTilesLoaded(){return true;}
}
(async()=>{
 const route={total:5700,at:d=>({lat:47,lon:d/100000})},engine=new Map(),frames=[];
 const result=await live.run(engine,route,{pace:0,capture:()=>engine.camera.center[0],onFrame:(v,i,d)=>{assert.equal(i,frames.length);assert.equal(d,i*10);assert.equal(v,d/100000);frames.push(v);}});
 assert.equal(result.count,501);assert.equal(frames.length,501);assert.equal(result.incomplete,0);assert.equal(engine.listenerCount('render'),0);
 const seen=[];await live.replay(frames.slice(0,8),async(v,i)=>{await new Promise(r=>setTimeout(r,3));seen.push(i);},{pace:0});assert.deepEqual(seen,[0,1,2,3,4,5,6,7]);
 const controller=new AbortController();let n=0;await assert.rejects(live.run(engine,route,{pace:0,signal:controller.signal,capture:()=>'',onFrame:()=>{if(++n===3)controller.abort();}}),/cancelled/);assert.equal(n,3);assert.equal(engine.listenerCount('render'),0);
 console.log('Main chart: 501 consecutive 10 m frames; sequential slow playback; abort cleaned up.');
})().catch(e=>{console.error(e);process.exitCode=1;});
