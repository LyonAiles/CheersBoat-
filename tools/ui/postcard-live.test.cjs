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
 const route={total:5700,at:d=>({lat:47,lon:d/100000}),points:[{lat:47,lon:0},{lat:47,lon:.057}],stages:[{d:0,name:'Briare',sign:true},{d:2400,name:'Village',sign:true},{d:5700,name:'Arrivée',sign:true}]},engine=new Map(),frames=[];
 const story=live.storyFor(route,{randomFor:section=>{assert.equal(section.total,5000);return [{d:2100,image:'bateau.jpg',simulated:true}];}});
 assert.equal(story.towns.length,2);assert.equal(live.storyAt(story,0).town.name,'Briare');assert.equal(live.storyAt(story,2200).photo.simulated,true);assert.equal(live.storyAt(story,2600).photo,undefined);
 global.NauticTrip={locate:(_points,p)=>({offset:p.lon*100000,distance:p.lat===47?40:2000})};
 engine.getStyle=()=>({layers:[{source:'osm','source-layer':'place'}]});
 engine.querySourceFeatures=()=>[{geometry:{type:'Point',coordinates:[.03,47]},properties:{name:'Bourg',class:'village'}},{geometry:{type:'Point',coordinates:[.03,48]},properties:{name:'Loin',class:'city'}},{geometry:{type:'Point',coordinates:[.03,47]},properties:{name:'Rue',class:'street'}}];
 live.discoverTowns(engine,route,story,2000);live.discoverTowns(engine,route,story,2200);assert.equal(story.towns.filter(t=>t.name==='Bourg').length,1);assert.equal(live.storyAt(story,3000).town.name,'Bourg');assert.ok(!story.towns.some(t=>t.name==='Loin'||t.name==='Rue'));
 const labels=[],ctx={save(){},restore(){},translate(){},rotate(){},fillRect(){},strokeRect(){},measureText:s=>({width:s.length*10}),fillText:s=>labels.push(s),drawImage(){labels.push('picture');}};
 live.paintStory(ctx,430,600,live.storyAt(story,2400),new global.Map([['bateau.jpg',{width:400,height:300}]]));assert.ok(labels.includes('VILLAGE'));assert.ok(labels.includes('picture'));assert.ok(labels.includes('Photo simulée'));

 const result=await live.run(engine,route,{pace:0,capture:()=>engine.camera.center[0],onFrame:(v,i,d)=>{assert.equal(i,frames.length);assert.equal(d,i*10);assert.equal(v,d/100000);assert.equal(engine.camera.pitch,78);assert.equal(engine.camera.zoom,16.9);frames.push(v);}});
 assert.equal(result.count,501);assert.equal(frames.length,501);assert.equal(result.incomplete,0);assert.equal(engine.listenerCount('render'),0);
 let moved=0,errors=0,writes=0,photoSeen=false;
 const recover=await live.run(engine,route,{pace:0,story,capture:()=>{if(++writes===3)throw Error('capture failed');return 'jpeg';},onCaptureError:()=>errors++,onProgress:()=>moved++,onStory:scene=>{if(scene.photo)photoSeen=true;}});
 assert.equal(recover.failed,true);assert.equal(moved,501);assert.equal(writes,3);assert.equal(errors,1);assert.equal(photoSeen,true);
 let continued=0;const storeFailure=await live.run(engine,route,{pace:0,capture:()=> 'jpeg',onFrame:()=>{throw Error('storage');},onProgress:()=>continued++});
 assert.equal(storeFailure.failed,true);assert.equal(continued,501);
 const options=live.scenarioOptions('varied','à droite, grandes, transparentes');assert.equal(options.side,'right');assert.equal(options.mode,'large');
 assert.ok(live.photoLayout(1,options).opacity<live.photoLayout(0,options).opacity);
 const long={...route,total:11000};let lastPile=0,nFrames=0;
 const many=live.storyFor(long,{randomFor:(section,rng,n)=>Array.from({length:n},(_,i)=>({d:(i+.5)*section.total/n,image:'bateau.jpg'}))},10000,20,options);
 assert.equal(many.shots.length,20);
 const completed=await live.run(engine,long,{pace:0,story:many,lengthKm:10,photoCount:20,stack:true,settings:options,capture:()=> 'jpeg',onFrame:()=>nFrames++,onStory:scene=>{if(scene.pile)lastPile=scene.pile.length;}});
 assert.equal(completed.count,1043);assert.equal(nFrames,1043);assert.equal(lastPile,20);
 const seen=[];await live.replay(frames.slice(0,8),async(v,i)=>{await new Promise(r=>setTimeout(r,3));seen.push(i);},{pace:0});assert.deepEqual(seen,[0,1,2,3,4,5,6,7]);
 const controller=new AbortController();let n=0;await assert.rejects(live.run(engine,route,{pace:0,signal:controller.signal,capture:()=>'',onFrame:()=>{if(++n===3)controller.abort();}}),/cancelled/);assert.equal(n,3);assert.equal(engine.listenerCount('render'),0);
 console.log('Main chart: 501 consecutive 10 m frames; sequential slow playback; abort cleaned up.');
})().catch(e=>{console.error(e);process.exitCode=1;});
