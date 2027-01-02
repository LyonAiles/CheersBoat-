const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path='app/src/main/assets/nautic-cargo-3d.js',asset=fs.readFileSync('app/src/main/assets/models/cargo_fluvial.glb'),C=require('../../'+path);
const data=C.decode(asset);
assert.equal(data.length/30,7480,'actual source GLB triangles');assert.ok(data.some((x,i)=>i%10===9&&x===1),'AIS-tinted hull material');
assert.throws(()=>C.decode(asset.subarray(0,40)));
for(const spec of Object.values(C.MODELS))for(const level of ['high','low']){
 const file=fs.readFileSync('app/src/main/assets/models/'+spec[level]+'.glb');
 assert.equal(C.decode(file).length/30,spec[level+'Cost'],'verified triangle count '+spec[level]);
}
for(const [type,expected] of [[70,'cargo'],[79,'cargo'],[80,'citerne'],[89,'citerne'],[60,'passager'],[69,'passager'],[40,'passager'],[30,'peche'],[35,'militaire'],[36,'voilier'],[37,'plaisance'],[31,'remorqueur'],[32,'remorqueur'],[52,'remorqueur'],[0,null]])assert.equal(C.family(type),expected);
assert.equal(C.descriptor({shipType:80,length:110,beam:11.4},.85).family,'citerne');
assert.equal(C.descriptor({shipType:36,length:8,beam:2.5},.85).family,'voilier');
assert.equal(C.descriptor({shipType:36,length:8,beam:2.5,lengthAtLeast:true},.85).illustrativeSize,true);
assert.equal(C.descriptor({shipType:36},.85).length,C.MODELS.voilier.length);
assert.equal(C.descriptor({shipType:52,length:15,beam:5},.85).family,'remorqueur');
assert.equal(C.descriptor({shipType:80,length:41,beam:9},.85).family,'citerne');
for(const type of [70,80,60,37,36,30,35,52])for(const mode of ['plan','profile']){const f=fs.readFileSync('app/src/main/assets/models/'+C.family(type)+'_'+mode+'.png');assert.equal(f.subarray(1,4).toString(),'PNG');assert.ok(f.length>500);}

const p={id:'1',lon:2,lat:48,ghost:false,hullCourse:0,color:'#345678',cargo3D:{length:85,beam:9.5,opacity:.85}};
assert.ok(C.eligible(p));assert.ok(!C.eligible({...p,ghost:true}));assert.ok(C.eligible({...p,hullCourse:null}));assert.equal(C.illustrationCourse({...p,hullCourse:null}),45);assert.equal(C.illustrationCourse(p),0);assert.ok(!C.eligible({...p,cargo3D:{length:undefined,beam:9}}));assert.ok(C.eligible({...p,cargo3D:{length:220,beam:30}}));assert.ok(!C.eligible({...p,cargo3D:{length:600,beam:100}}));
for(const span of [2,12,14,22,42,240,480,1200]){assert.ok(C.eligible(p));assert.ok(C.displayScale(span)>0);assert.equal(C.displayScale(span)*span,Math.max(22,span));}
assert.equal(C.displayScale(.01),64);assert.equal(C.displayScale(NaN),0);assert.equal(C.displayScale(0),0);
const o={x:.5,y:.6,z:0,meterInMercatorCoordinateUnits:()=>.000001};
const n=C.modelMatrix(o,0,85,9.5);assert.ok(n[9]<0&&Math.abs(n[8])<1e-8,'bow north');assert.ok(n[0]<0,'positive X port');assert.ok(n[6]>0,'Y up');
const sailMatrix=C.modelMatrix(o,0,11.5,3.55,o.x,1,'voilier');assert.ok(Math.abs(sailMatrix[9]+.000001)<1e-12,'nominal sail length');
const e=C.modelMatrix(o,90,42.5,19);assert.ok(Math.abs(e[8]-.0000005)<1e-12&&Math.abs(e[9])<1e-12,'bow east, half length');assert.ok(Math.abs(e[1]+.000002)<1e-12,'double beam');
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];assert.deepEqual(Array.from(C.mul(I,I)),I);
// Simulated MapLibre custom layer: cannot assert real GPU output, but can verify
// load-once, no suppression before a draw, limit, restoration and failure fallback.
let reads=0,draws=0,layer=null;
const window={atob:x=>Buffer.from(x,'base64').toString('latin1'),NauticAndroid:{readNauticVesselGLB(name){reads++;return fs.readFileSync('app/src/main/assets/models/'+name+'.glb').toString('base64');}},maplibregl:{MercatorCoordinate:{fromLngLat:()=>o}}};
vm.runInNewContext(fs.readFileSync(path,'utf8'),{window,TextDecoder,Uint8Array,DataView,Float32Array});
const gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,drawArrays(){draws++;}},{get(t,k){return k in t?t[k]:(()=>({}));}});
const map={getLayer:()=>layer,addLayer(x){layer=x;x.onAdd(map,gl)},triggerRepaint(){},getCenter:()=>({lat:48,lng:2})};
const svg={style:{opacity:''}},candidate={p,svg,distance:0};
window.NauticCargo3D.update(map,[candidate]);assert.equal(svg.style.opacity,'');assert.equal(reads,0);
layer.render(gl,{defaultProjectionData:{mainMatrix:I}});assert.equal(draws,1);assert.equal(svg.style.opacity,'0');assert.equal(reads,1);
// New DOM SVG on zoom: same vessel remains suppressed immediately, not just
// after the following GL frame. A different vessel retains its fallback.
const zoomSvg={style:{opacity:''}};
window.NauticCargo3D.update(map,[{...candidate,svg:zoomSvg,scale:2}]);assert.equal(svg.style.opacity,'');assert.equal(zoomSvg.style.opacity,'0');
const other={p:{...p,id:'2'},svg:{style:{opacity:''}},distance:1};
window.NauticCargo3D.update(map,[{...candidate,svg:zoomSvg,scale:1},other]);assert.equal(zoomSvg.style.opacity,'0');assert.equal(other.svg.style.opacity,'');
window.NauticCargo3D.update(map,[]);assert.equal(svg.style.opacity,'');assert.equal(zoomSvg.style.opacity,'');
const many=Array.from({length:100},(_,i)=>({p:{...p,id:String(i+10)},svg:{style:{}},distance:i,span:12}));
const selection=C.selectCandidates(many);assert.equal(selection.length,12,'cap simultaneous GLB draws to preserve resources');assert.ok(selection.every(x=>x.level==='low'));
assert.ok(C.selectCandidates(many,1000).length<12,'triangle budget remains independent of the draw-call ceiling');
const close={...candidate,span:280};assert.equal(C.selectCandidates([close])[0].level,'high');assert.equal(C.selectCandidates([close],1000)[0].level,'low');
assert.ok(C.adaptBudget(120000,40)<120000);assert.ok(C.adaptBudget(120000,16)>120000);
window.NauticCargo3D.update(map,many);layer.render(gl,{defaultProjectionData:{mainMatrix:I}});assert.equal(draws,13);assert.equal(reads,2,'shared VBO per LOD');assert.equal(many[11].svg.style.opacity,'0');assert.notEqual(many[12].svg.style.opacity,'0','boats above the cap keep their pictograms');
const sailCandidate={p:{...p,id:'sail',cargo3D:{family:'voilier',length:11.5,beam:3.55,opacity:.85}},svg:{style:{}},distance:1,span:70};
window.NauticCargo3D.update(map,[sailCandidate]);layer.render(gl,{defaultProjectionData:{mainMatrix:I}});assert.equal(sailCandidate.svg.style.opacity,'0');assert.equal(reads,3);

window.NauticCargo3D.update(map,[{...candidate,p:{...p,hullCourse:null}}]);layer.render(gl,{defaultProjectionData:{mainMatrix:I}});assert.equal(svg.style.opacity,'0','losing heading retains the GLB');layer.onRemove(map,gl);assert.equal(svg.style.opacity,'');
console.log('PASS local cargo GLB, meter axes, zoom continuity, rendering budget, marker fallback');
const aisCore=require('../../app/src/main/assets/nautic-ais-core.js');
assert.equal(aisCore.presumedFamily({length:12}), 'plaisance');
assert.equal(aisCore.presumedFamily({length:60}), 'cargo');
assert.equal(aisCore.presumedFamily({length:12,lengthAtLeast:true}), null);
assert.equal(aisCore.presumedFamily({length:60,shipType:52}), null);
assert.match(aisCore.vesselDetails({length:60}), /Type déclaré : non renseigné/);
assert.equal(aisCore.vesselIcon({length:60}).category,'cargo');

// A declared type always takes precedence in the vessel card; reference
// families are visual, identified by both MMSI and name, never used for alerts.
assert.equal(aisCore.displayedType({length:60}), '? Cargo');
assert.equal(aisCore.displayedType({length:60,shipType:52}), 'Remorqueur');
assert.equal(aisCore.displayedType({length:12},s=>s==='Plaisance à moteur'?'Motor yacht':s), '? Motor yacht');
const milouin={mmsi:'227003190',name:'MILOUIN',length:36,beam:14,shipType:13};
assert.equal(aisCore.presumedFamily(milouin),'drague');
assert.equal(aisCore.displayedType(milouin),'? Drague');
assert.equal(aisCore.referenceClass({...milouin,name:'AUTRE'}),null);
assert.equal(aisCore.referenceClass({...milouin,mmsi:'227003191'}),null);
assert.equal(aisCore.displayedType({...milouin,shipType:33}),'Dragage / travaux sous-marins');
const jayce={mmsi:'256003657',name:'JLD JAYCE',length:26,beam:10,shipType:0};
assert.equal(aisCore.presumedFamily(jayce),'catamaran');
assert.equal(aisCore.displayedType(jayce),'? Navire de servitude');
for(const [t,f] of [[33,'drague'],[50,'service'],[51,'secours'],[53,'service'],[54,'service'],[55,'service']]){
 assert.equal(C.family(t),f);assert.equal(C.descriptor({shipType:t,length:35,beam:10},1).family,f);
}
for(const f of ['service','drague','catamaran','citerne','pousseur','croisiere','secours','bac'])for(const mode of ['plan','profile'])assert.ok(fs.readFileSync('app/src/main/assets/models/'+f+'_'+mode+'.png').length>500);
const lola={mmsi:'227158520',name:'LOLA',shipType:60,length:69,beam:13};
assert.equal(aisCore.visualReference(lola).family,'bac');
assert.match(aisCore.displayedType(lola),/Bac/);
assert.equal(aisCore.visualReference({...lola,shipType:80}),null,'no override of conflicting specific declared type');
assert.equal(aisCore.visualReference({...lola,name:'different'}),null);
const matador={mmsi:'226011270',name:'MATADOR',shipType:90,length:12,beam:8.6};
assert.equal(aisCore.presumedFamily(matador),'pousseur');
assert.equal(aisCore.displayedType(matador),'? Pousseur');
assert.equal(aisCore.vesselIcon(matador).category,'remorqueur');
assert.equal(aisCore.visualReference({mmsi:'227004860',name:'André Gendre',shipType:33}).family,'drague');
assert.equal(aisCore.visualReference({mmsi:'227789160',name:'SEINE PRINCESS',shipType:20}).family,'croisiere');
const now=Date.now(),memory=aisCore.createVisualMemory([],now);
const typed={mmsi:'123456789',name:'Example',shipType:80};
assert.equal(memory.observe(typed.mmsi,typed,now,now),true);
assert.equal(memory.get({...typed,shipType:0},now),80);
assert.equal(memory.get({...typed,name:'New name'},now),null);
assert.equal(memory.get(typed,now+31*86400000),null);
assert.equal(memory.observe(typed.mmsi,{...typed,shipType:0},now+1,now+1),false);
assert.equal(memory.observe('981234567',typed,now,now),false);
assert.equal(aisCore.createVisualMemory(memory.saved(now),now).get(typed,now),80);
assert.equal(memory.observe(typed.mmsi,{...typed,shipType:37},now+1,now+1),true);
assert.equal(memory.get(typed,now+1),37);
assert.equal(memory.observe(typed.mmsi,typed,now,now+1),false,'out of order not accepted');
assert.equal(memory.get(typed,now+1),37);
// Browser cache round-trip, without recording positions or modifying the report.
const storage=new Map(),storageAPI={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
const coreSource=fs.readFileSync('app/src/main/assets/nautic-ais-core.js','utf8');
function boot(){const listeners={};const context={localStorage:storageAPI,addEventListener:(e,f)=>listeners[e]=f,setTimeout:()=>1};vm.createContext(context);vm.runInContext(coreSource,context);return {core:context.NauticAISCore,hide:()=>listeners.pagehide()};}
const firstBoot=boot(),report={mmsi:'123456789',name:'LOCAL SHIP',shipType:80,lat:47,lon:-1};
firstBoot.core.rememberVisualType(report.mmsi,report,now,now);firstBoot.hide();
assert.ok(storage.get('nautic-ais-visual-types-v1').includes('LOCAL SHIP'));
assert.ok(!storage.get('nautic-ais-visual-types-v1').includes('lat'));
const secondBoot=boot(),untyped={...report,shipType:0};
assert.equal(secondBoot.core.rememberedType(untyped),80);
assert.equal(secondBoot.core.displayedType(untyped),'? Navire-citerne');
assert.equal(untyped.shipType,0);
assert.equal(secondBoot.core.rememberedType({...untyped,shipType:37}),null);
assert.equal(secondBoot.core.displayedType({...untyped,shipType:37}),'Plaisance à moteur');
const raceDescriptor=C.descriptor({raceSailboat:true},1);assert.equal(raceDescriptor.family,'voilier');assert.ok(C.eligible({raceSailboat:true,hullCourse:null,cargo3D:raceDescriptor}));assert.ok(C.raceSpan(raceDescriptor,14,10)>C.raceSpan(raceDescriptor,8,100));assert.ok(C.raceSpan(raceDescriptor,19,.1)>C.raceSpan(raceDescriptor,14,10));
const fleet=Array.from({length:182},(_,i)=>({p:{...p,id:'race'+i,raceSailboat:true,ghost:i%2===0,hullCourse:null,cargo3D:raceDescriptor},span:26,distance:i,svg:{style:{}}}));assert.equal(C.selectCandidates(fleet,45000).length,182);assert.ok(C.selectCandidates(fleet,45000).every(x=>x.level==='low'));assert.ok(C.raceMatrix({width:400,height:600,x:200,y:300,angle:45,pitch:0},raceDescriptor,30).every(Number.isFinite));

assert.equal(C.displayScale(10,42),4.2);assert.equal(C.displayScale(100,42),1);assert.equal(C.displayScale(.01,42),64);

for(const spec of Object.values(C.MODELS)){const a=C.galleryMatrix(spec,0,430,260),b=C.galleryMatrix(spec,90,430,260);assert.equal(a.length,16);assert.ok(a.every(Number.isFinite));assert.notDeepEqual(a,b);}

// Positive elevation shows the deck: a near bow is lower and closer.
const g=C.galleryMatrix(C.MODELS.cargo,0,430,260,28,1);
assert.ok(g[9]<0&&g[10]<0&&g[5]>0&&g[6]<0);
const enlarged=C.galleryMatrix(C.MODELS.cargo,0,430,260,28,2);
assert.ok(Math.abs(enlarged[0]-2*g[0])<1e-8);assert.equal(enlarged[10],g[10]);
const view={angle:25,elevation:28,zoom:1};
const manual=C.galleryGesture(view,[{x:0,y:0}],[{x:60,y:-40}]);
assert.ok(manual.angle>25&&manual.elevation>28);
const pinch=C.galleryGesture(view,[{x:0,y:0},{x:50,y:0}],[{x:0,y:0},{x:0,y:100}]);
assert.equal(pinch.zoom,2);assert.equal(pinch.angle,115);
for(const [family,spec] of Object.entries(C.MODELS)){
 const model={family,length:spec.length,beam:spec.beam};let prev=0;
 for(let z=8;z<=22;z++){const span=C.screenSpan(model,z,40075016/(512*2**z),42);assert.ok(span>=prev&&span>=42&&span<=220);prev=span;}
 for(const pitch of [0,45,70])for(const angle of [0,45,90,180]){
  const m=C.raceMatrix({width:430,height:600,x:215,y:300,pitch,angle},model,75);
  const projectedLength=Math.hypot(m[8]*430/2,m[9]*600/2)*spec.length;
  const tilt=Math.max(28,Math.min(70,pitch))*Math.PI/180,r=angle*Math.PI/180;
  assert.ok(Math.abs(projectedLength-75*Math.hypot(Math.sin(r),Math.cos(r)*Math.cos(tilt)))<.01,'natural foreshortening without enlargement');
  assert.ok(Math.abs(m[5]*600/2-75/spec.length*Math.sin(tilt))<.01,'constant vertical scale throughout orbit');
  assert.ok(Math.abs(Math.hypot(m[0]*430/2,m[1]*600/2)-75/spec.length*Math.hypot(Math.cos(r),Math.sin(r)*Math.cos(tilt)))<.01,'beam not inflated at bow/stern');
 }
}

// Verify the exact dimensions of every real sprite, not just its SVG container.
for(const family of Object.keys(C.MODELS).filter(f=>f!=='cheers')){
 const png=require('node:fs').readFileSync('app/src/main/assets/models/'+family+'_profile.png');
 for(const size of [42,88,220]){
  const profile=C.profileSize(family,size);assert.equal(profile.viewWidth,png.readUInt32BE(16));assert.equal(profile.viewHeight,png.readUInt32BE(20));assert.equal(profile.width,size);assert.ok(Math.abs(profile.height-size*profile.viewHeight/profile.viewWidth)<=.5);
 }
}

// Own vessel remains drawn without sharing/radio targets, at rest and under load.
const ownModel=C.ownDescriptor({length:13.4,beam:4.3});
assert.deepEqual(ownModel,{family:'cheers',length:13.4,beam:4.3,opacity:1});
assert.deepEqual(C.ownDescriptor({name:'Cheers'}),ownModel);
assert.deepEqual(C.ownDescriptor({}),ownModel);
assert.equal(C.ownDescriptor({name:'Autre bateau',length:13.4,beam:4.3}).family,'plaisance');
assert.equal(C.descriptor({shipType:37,length:13.4,beam:4.3},1).family,'plaisance');
assert.ok(C.eligible({cargo3D:C.ownDescriptor()}));
const ownSvg={style:{opacity:''}},own={p:{...p,id:'local-gps-own-vessel',ownGps:true,hullCourse:null,cargo3D:ownModel},svg:ownSvg,distance:0,span:48};
const crowded=Array.from({length:30},(_,i)=>({...candidate,p:{...p,id:'other-'+i},span:200,distance:i+1}));
const chosen=C.selectCandidates([...crowded,own]);assert.equal(chosen[0].p.id,own.p.id);assert.equal(chosen.length,12);
const ownMap={...map,getLayer:()=>ownLayer,addLayer(x){ownLayer=x;x.onAdd(ownMap,gl);}};let ownLayer=null;
window.NauticCargo3D.updateOwn(ownMap,own);
assert.equal(ownSvg.style.opacity,'','keep GPS fallback until successful draw');
ownLayer.render(gl,{defaultProjectionData:{mainMatrix:I}});assert.equal(ownSvg.style.opacity,'0');
window.NauticCargo3D.update(ownMap,[]);ownLayer.render(gl,{defaultProjectionData:{mainMatrix:I}});
// Even a cached screen candidate must be rendered from the current viewpoint.
let currentBearing=0,displayMatrix;ownMap.getBearing=()=>currentBearing;ownMap.getPitch=()=>70;
gl.uniformMatrix4fv=(_loc,_transpose,m)=>{displayMatrix=Array.from(m);};
window.NauticCargo3D.updateOwn(ownMap,{...own,screen:{x:150,y:300,width:300,height:600,angle:45,pitch:70}});
const matrices=[];for(const b of [0,90,180,270,360]){currentBearing=b;ownLayer.render(gl,{defaultProjectionData:{mainMatrix:I}});matrices.push(displayMatrix);const expected=C.raceMatrix({x:150,y:300,width:300,height:600,angle:45-b,pitch:70},ownModel,48);assert.ok(displayMatrix.every((v,i)=>Math.abs(v-expected[i])<1e-6));}
assert.notDeepEqual(matrices[0],matrices[1],'the hull shows another side after a camera quarter-turn');
assert.ok(matrices[0].every((v,i)=>Math.abs(v-matrices[4][i])<1e-6),'same orientation after a full camera turn');
assert.equal(ownSvg.style.opacity,'0','empty AIS reception does not remove own boat');
window.NauticCargo3D.updateOwn(ownMap,null);assert.equal(ownSvg.style.opacity,'','invalidated GPS restores the fallback');
ownLayer.onRemove(ownMap,gl);
console.log('PASS own GPS vessel independent of AIS, readable and prioritized within the existing GPU budget');

// Exercise the real map positioning bridge with no AIS controller or sharing.
const vectorSource=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
const ownCode=vectorSource.slice(vectorSource.indexOf(' let own3DMap=null'),vectorSource.indexOf(' window.nauticPositionBoat=positionBoat'));
const fallback={style:{}},boat={hidden:true,dataset:{},style:{setProperty(){}}},fix={lat:47,lon:2,acc:3,t:Date.now()};
const viewport={clientWidth:300,clientHeight:600,getBoundingClientRect:()=>({left:0,top:0}),classList:{contains:()=>false}};
const updates=[],engine={getZoom:()=>17,getPitch:()=>45,getBearing:()=>20,getProjection:()=>({type:'mercator'})};
const context={window:{NauticCargo3D:{...C,updateOwn:(_map,c)=>updates.push(c)}},localStorage:{getItem:()=>JSON.stringify({length:13.4,beam:4.3})},$:(id)=>id==='mapBoat'?boat:fallback,active:true,vector:engine,wrap:viewport,host:viewport,stableFix:fix,latest:fix,heading:50,validPoint:p=>Number.isFinite(p?.lat)};
vm.createContext(context);vm.runInContext(ownCode+'\npositionBoat();',context);
assert.equal(boat.hidden,false);assert.equal(updates[0].screen.x,150);assert.equal(updates[0].screen.y,400);assert.equal(updates[0].screen.angle,30);
assert.equal(updates[0].p.cargo3D.length,13.4);
context.heading=null;vm.runInContext('positionBoat()',context);assert.equal(updates.at(-1).p.hullCourse,null);
assert.equal(updates.at(-1).screen.angle,25,'unknown course uses a fixed geographic illustration, not a viewport angle');
for(const bearing of [110,200,290,380]){engine.getBearing=()=>bearing;vm.runInContext('positionBoat()',context);assert.equal(updates.at(-1).screen.angle,45-bearing);assert.equal(updates.at(-1).p.hullCourse,null);}
context.heading=50;engine.getBearing=()=>110;vm.runInContext('positionBoat()',context);assert.equal(updates.at(-1).screen.angle,-60,'known heading is independent of camera bearing');
engine.getBearing=()=>20;
context.latest={...fix,t:Date.now()-40000};vm.runInContext('positionBoat()',context);assert.equal(boat.hidden,true);assert.equal(updates.at(-1),null);
console.log('PASS actual GPS display bridge, stationary/unknown heading, stale-fix invalidation');

// Integrate the actual own-boat display bridge, with a moving camera/GPS fix.
const moorMotion=require('../../app/src/main/assets/nautic-ais-motion.js'),moorCore=require('../../app/src/main/assets/nautic-ais-core.js');
let clock=Date.now(),shoreSearches=0;
const origin={lat:47,lon:2},dock={...moorMotion.advance(origin,90,4),course:0};
const ownBoat={hidden:true,dataset:{},style:{setProperty(k,v){this[k]=v}}},badge={dataset:{}};
const pos=(x,acc=8)=>({...moorMotion.advance(origin,90,x),acc,t:clock,speed:0});
const dockEngine={...engine,getCenter:()=>({lat:dock.lat,lng:dock.lon}),project:([lon,lat])=>({x:150+(lon-origin.lon)*75000,y:400+(lat-origin.lat)*100000})};
const lockedCtx={...context,window:{...context.window,NauticAISMotion:moorMotion},Date:{now:()=>clock},vector:dockEngine,latest:pos(0),stableFix:pos(0),speed:0,heading:50,chartDistance:moorCore.distance,chartMooring:()=>{shoreSearches++;return dock;},mooringLabel:()=> '≈ Amarré',$:id=>id==='mapBoat'?ownBoat:id==='mapGps'?badge:fallback};
vm.createContext(lockedCtx);vm.runInContext(ownCode+'\npositionBoat();',lockedCtx);
assert.equal(ownBoat.dataset.moored,'true');assert.equal(shoreSearches,1);
const savedX=ownBoat.style.left,savedY=ownBoat.style.top;
clock+=2000;lockedCtx.latest=lockedCtx.stableFix=pos(-7);vm.runInContext('positionBoat()',lockedCtx);
assert.equal(ownBoat.style.left,savedX);assert.equal(ownBoat.style.top,savedY);assert.equal(shoreSearches,1);
// The orbit and any optional 3D scene suspension must not hide a valid hull.
lockedCtx.window.nauticFlightPriority=true;lockedCtx.window.nauticOrbitVisible=true;lockedCtx.window.NauticScene3D={suspended:()=>true};
lockedCtx.vector={...dockEngine,getCenter:()=>({lat:dock.lat,lng:dock.lon})};
vm.runInContext('positionBoat()',lockedCtx);
assert.equal(ownBoat.hidden,false);assert.equal(ownBoat.dataset.moored,'true');assert.equal(ownBoat.style.left,savedX);assert.ok(updates.at(-1)?.p.ownGps);
lockedCtx.window.nauticFlightPriority=false;lockedCtx.window.nauticOrbitVisible=false;
clock+=2000;lockedCtx.latest=lockedCtx.stableFix=pos(30);vm.runInContext('positionBoat()',lockedCtx);assert.equal(ownBoat.dataset.moored,'true');
clock+=2000;lockedCtx.latest=lockedCtx.stableFix=pos(34);vm.runInContext('positionBoat()',lockedCtx);assert.equal(ownBoat.dataset.moored,undefined);
console.log('PASS actual docked own vessel remains at the cartographic berth through GPS drift and releases on confirmed displacement');
