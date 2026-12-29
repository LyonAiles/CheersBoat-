const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const base=path.resolve(__dirname,'../../app/src/main/assets');
(async()=>{
 const {window:w}=new JSDOM('',{runScripts:'outside-only',pretendToBeVisual:true});
 for(const name of ['nautic-waterways-briare','nautic-waterways','nautic-trip','nautic-postcard','nautic-postcard-capture'])w.eval(fs.readFileSync(base+'/'+name+'.js','utf8'));
 const route=w.NauticPostcard.prepare(w.NauticPostcard.demoRoute()),capture=w.NauticPostcardCapture;
 assert.equal(capture.itinerary(route).length,4);
 assert.equal(capture.sequence(route).length,Math.ceil(route.total/1000*25)+2);
 assert.equal(capture.frameCount({total:25000},300),7501);assert.equal(capture.maxDensity({total:25000}),300);assert.equal(capture.frameCount({total:5000},300),1501);assert.equal(capture.sequence({...route,total:25000},300).length,7502);assert.equal(capture.frameCount({total:5000},5),26);
 const size=capture.captureSize(350,480,true);assert.ok(size.width<size.height&&size.height===720);
 assert.equal(capture.captureSize(700,420,false).width,700);
 assert.ok(Number.isFinite(capture.direction(route,0)));
 let removed=0,images=[],camera=[],attribution='',liveChanged=false;
 w.nauticLoadPostcardMap=async()=>{};
 w.nauticPostcardMapStyle=()=>({style:'test-style',pitch:65});
 w.HTMLCanvasElement.prototype.getContext=()=>({drawImage(){},fillRect(){},fillText(s){attribution=s;}});
 w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/jpeg;base64,abc';
 class Engine {
  constructor(opts){assert.equal(opts.style,'test-style');assert.equal(opts.interactive,false);assert.equal(opts.container.style.height,'720px');assert.ok(parseInt(opts.container.style.width)<720);this.events=new Map();this.sources={};setTimeout(()=>this.emit('load'),0);}
  on(name,cb){if(!this.events.has(name))this.events.set(name,new Set());this.events.get(name).add(cb);}
  off(name,cb){this.events.get(name)?.delete(cb);}
  emit(name){for(const cb of [...(this.events.get(name)||[])])cb();}
  addSource(id,source){this.sources[id]={...source,setData(d){this.data=d;}};}
  addLayer(){}
  getSource(id){return this.sources[id];}
  fitBounds(_,opts){camera.push(opts);setTimeout(()=>this.emit('idle'),0);}
  jumpTo(opts){camera.push(opts);setTimeout(()=>this.emit('idle'),0);}
  triggerRepaint(){setTimeout(()=>this.emit('render'),0);}
  areTilesLoaded(){return true;}
  getCanvas(){return {width:700,height:420};}
  remove(){removed++;}
 }
 w.maplibregl={Map:Engine,LngLatBounds:class{extend(){}}};
 await capture.collect(route,{size,onImage:(shot,image)=>images.push([shot,image])});
 assert.equal(removed,1);assert.equal(images.length,4);assert.ok(images[0][0].overview);assert.ok(images.every(x=>x[1].startsWith('data:image/jpeg')));
 assert.equal(camera[0].pitch,0);assert.equal(camera[1].pitch,65);assert.match(attribution,/OpenStreetMap/);assert.equal(w.document.querySelector('.postcard-capture-host'),null);assert.equal(liveChanged,false);
 const fakeSat={getCanvas:()=>({width:700,height:420}),getLayer:id=>id==='nautic-satellite'?{}:null};let credits=[];w.HTMLCanvasElement.prototype.getContext=()=>({drawImage(){},fillRect(){},fillText(s){credits.push(s);}});capture.captureRendered(fakeSat,w.document.createElement('canvas'));assert.ok(credits.some(s=>s.includes('Esri')));assert.ok(credits.some(s=>s.includes('OpenStreetMap')));
 const signal=new w.AbortController();await assert.rejects(capture.collect(route,{size,signal:signal.signal,onProgress:()=>signal.abort()}),/cancelled/);
 assert.equal(removed,2);assert.equal(w.document.querySelector('.postcard-capture-host'),null);
 w.close();console.log('PASS isolated chart renderer, overview, 3D stage frames, attribution, cancellation and cleanup');
})().catch(error=>{console.error(error);process.exitCode=1;});
