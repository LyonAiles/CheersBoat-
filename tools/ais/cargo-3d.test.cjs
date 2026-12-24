const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path='app/src/main/assets/nautic-cargo-3d.js',asset=fs.readFileSync('app/src/main/assets/models/cargo_fluvial.glb'),C=require('../../'+path);
const data=C.decode(asset);
assert.equal(data.length/30,7480,'actual source GLB triangles');assert.ok(data.some((x,i)=>i%10===9&&x===1),'AIS-tinted hull material');
assert.throws(()=>C.decode(asset.subarray(0,40)));
const p={id:'1',lon:2,lat:48,ghost:false,hullCourse:0,color:'#345678',cargo3D:{length:85,beam:9.5,opacity:.85}};
assert.ok(C.eligible(p,16,70,42));assert.ok(!C.eligible({...p,ghost:true},16,70,42));assert.ok(!C.eligible({...p,hullCourse:null},16,70,42));assert.ok(!C.eligible({...p,cargo3D:{length:undefined,beam:9}},16,70,42));assert.ok(!C.eligible({...p,cargo3D:{length:220,beam:30}},16,70,42));assert.ok(!C.eligible(p,14,70,42));assert.ok(!C.eligible(p,16,70,12));
const o={x:.5,y:.6,z:0,meterInMercatorCoordinateUnits:()=>.000001};
const n=C.modelMatrix(o,0,85,9.5);assert.ok(n[9]<0&&Math.abs(n[8])<1e-8,'bow north');assert.ok(n[0]<0,'positive X port');assert.ok(n[6]>0,'Y up');
const e=C.modelMatrix(o,90,42.5,19);assert.ok(Math.abs(e[8]-.0000005)<1e-12&&Math.abs(e[9])<1e-12,'bow east, half length');assert.ok(Math.abs(e[1]+.000002)<1e-12,'double beam');
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];assert.deepEqual(Array.from(C.mul(I,I)),I);
// Simulated MapLibre custom layer: cannot assert real GPU output, but can verify
// load-once, no suppression before a draw, limit, restoration and failure fallback.
let reads=0,draws=0,layer=null;
const window={atob:x=>Buffer.from(x,'base64').toString('latin1'),NauticAndroid:{readNauticCargoGLB(){reads++;return asset.toString('base64');}},maplibregl:{MercatorCoordinate:{fromLngLat:()=>o}}};
vm.runInNewContext(fs.readFileSync(path,'utf8'),{window,TextDecoder,Uint8Array,DataView,Float32Array});
const gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,drawArrays(){draws++;}},{get(t,k){return k in t?t[k]:(()=>({}));}});
const map={getLayer:()=>layer,addLayer(x){layer=x;x.onAdd(map,gl)},triggerRepaint(){},getCenter:()=>({lat:48,lng:2})};
const svg={style:{opacity:''}},candidate={p,svg,distance:0};
window.NauticCargo3D.update(map,[candidate]);assert.equal(svg.style.opacity,'');assert.equal(reads,1);
layer.render(gl,{defaultProjectionData:{mainMatrix:I}});assert.equal(draws,1);assert.equal(svg.style.opacity,'0');
window.NauticCargo3D.update(map,[]);assert.equal(svg.style.opacity,'');
window.NauticCargo3D.update(map,Array.from({length:16},(_,i)=>({p,svg:{style:{}},distance:i})));layer.render(gl,{defaultProjectionData:{mainMatrix:I}});assert.equal(draws,13);assert.equal(reads,1);
window.NauticCargo3D.update(map,[candidate]);layer.render(gl,{defaultProjectionData:{mainMatrix:I}});assert.equal(svg.style.opacity,'0');layer.onRemove(map,gl);assert.equal(svg.style.opacity,'');
console.log('PASS local cargo GLB, meter axes, eligibility, rendering budget, marker fallback');
