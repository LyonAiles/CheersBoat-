const assert=require('assert'),W=require('../../app/src/main/assets/nautic-waterways.js');
const line={type:'way',id:1,tags:{waterway:'canal'},nodes:[1,2,3],geometry:[{lat:47,lon:2},{lat:47.01,lon:2},{lat:47.02,lon:2}]};
const lock=(id,lat)=>({type:'node',id,lat,lon:2,tags:{waterway:'lock_gate',name:'Écluse '+id}});
const data=W.parse([line,lock(2,47.015),lock(3,47.002),{type:'way',id:4,tags:{bridge:'yes',highway:'road',name:'Pont'},geometry:[{lat:47.018,lon:1.999},{lat:47.018,lon:2.001}]},{type:'node',id:5,lat:47.003,lon:2,tags:{waterway:'lock_gate',name:'Écluse 3'}}]);
assert.equal(data.items.filter(x=>x.type==='Pont').length,1);
let north=W.nearby(data,{lat:47.005,lon:2},5000,0);assert(north.some(x=>x.name==='Écluse 2'));assert(!north.some(x=>x.name==='Écluse 3'));assert(north.every(x=>x.mode==='réseau'));
let south=W.nearby(data,{lat:47.005,lon:2},5000,180);assert(south.some(x=>x.name==='Écluse 3'));assert(!south.some(x=>x.name==='Écluse 2'));
assert(Math.abs(north.find(x=>x.name==='Écluse 2').distance-1112)<5);
assert.equal(W.nearby(data,{lat:47.005,lon:2},500,0).length,0);
const off=W.nearby(data,{lat:47.005,lon:2.01},5000,0);assert(off.every(x=>x.mode==='proximité'));
console.log('PASS: forward/backward filtering, network distance, perimeter, bridges and explicit straight-line fallback');

const facilities=W.parse([{type:'node',id:10,lat:47,lon:2,tags:{leisure:'marina',name:'Port test'}},{type:'node',id:11,lat:47.1,lon:2,tags:{mooring:'yes',name:'Halte test'}},{type:'node',id:12,lat:47.2,lon:2,tags:{leisure:'slipway'}},{type:'way',id:13,center:{lat:47.3,lon:2},tags:{bridge:'yes',highway:'road'}}]);
assert.deepEqual(facilities.items.map(x=>x.category),['port','halt','slipway','bridge']);assert.equal(W.nearby(facilities,{lat:47,lon:2},100000,null,true).length,4);assert.equal(W.nearby(facilities,{lat:47,lon:2},5000,null,true).length,1);const around=W.nearby(data,{lat:47.005,lon:2},5000,0,true);assert(around.some(x=>x.name==='Écluse 3'));console.log('PASS: ports, halts, slipways, distant bridge centres, 100 km radius and all-around selection');

const contact=W.parse([{type:'node',id:900,lat:48.1,lon:2.2,tags:{leisure:'marina',name:'Port contact','contact:phone':'+33 1 23 45 67 89','contact:website':'https://example.org/tarifs','addr:city':'Paris','charge:night':'25 EUR / boat','charge:week':'140 EUR / boat',charge:'selon longueur'}}]).items[0];
assert.equal(contact.phone,'+33 1 23 45 67 89');
assert.equal(contact.website,'https://example.org/tarifs');
assert.equal(contact.tariffs.night,'25 EUR / boat');
assert.equal(contact.tariffs.week,'140 EUR / boat');
assert.equal(contact.tariffs.month,null);
assert.equal(contact.address,'Paris');
assert.equal(contact.lat,48.1);
assert.equal(facilities.items[0].phone,null);
assert.equal(facilities.items[0].tariffs.night,null);
console.log('PASS: contact details and declared tariffs survive parsing without inventing missing rates');
const radio=W.parse([{type:'node',id:901,lat:47,lon:2,tags:{waterway:'lock_gate',vhf:'18'}},{type:'node',id:902,lat:48,lon:2,tags:{waterway:'lock_gate'}}]);
assert.equal(radio.items[0].vhf,'18');assert.equal(radio.items[1].vhf,null);
console.log('PASS: lock VHF channel is preserved and missing channel remains unknown');

const structures=W.parse([{type:'node',id:111,lat:47,lon:2,tags:{'seamark:type':'bridge',tunnel:'yes',waterway:'canal'}},{type:'way',id:112,center:{lat:47.1,lon:2},tags:{tunnel:'culvert',waterway:'canal'}},{type:'way',id:113,center:{lat:47.2,lon:2},tags:{tunnel:'yes',waterway:'canal'}}]);
assert.equal(structures.items.find(x=>x.id==='node/111').category,'bridge');assert.ok(!structures.items.find(x=>x.id==='way/112'));assert.equal(structures.items.find(x=>x.id==='way/113').category,'tunnel');
console.log('PASS explicit charted bridge and distinction between canal tunnel and culvert');

// Regression oracle: above the index threshold, compare all produced geometry,
// bridge intersections, near-edge references and order against exhaustive scans.
const network=[],objects=[];
for(let row=0;row<8;row++){
 const lat=47+row*.003,geometry=[];
 for(let j=0;j<90;j++)geometry.push({lat,lon:1.99+j*.0003});
 network.push({type:'way',id:1000+row,tags:{waterway:'canal'},geometry});
 for(let j=0;j<6;j++){
  const lon=1.99+j*.004;
  objects.push({type:'way',id:2000+row*6+j,tags:{bridge:'yes'},geometry:[{lat:lat-.001,lon},{lat:lat+.001,lon}]});
  objects.push({type:'node',id:3000+row*6+j,lat:lat+.0003,lon,tags:{mooring:'yes'}});
 }
}
// A very long diagonal must not be omitted just because its bounding box is wide.
network.push({type:'way',id:9000,tags:{waterway:'river'},geometry:[{lat:46.5,lon:1.5},{lat:47.5,lon:2.5}]});
objects.push({type:'way',id:9001,tags:{bridge:'yes'},geometry:[{lat:47,lon:1.999},{lat:47,lon:2.001}]});
objects.push({type:'node',id:9002,lat:47.0001,lon:2.0001,tags:{leisure:'marina'}});
objects.push({type:'node',id:9003,lat:47.2,lon:2.2,tags:{'seamark:type':'notice'}});
const dense=[...network,...objects];assert.deepStrictEqual(W.parse(dense),W.parse(dense,{exhaustive:true}));
// Longitude bounds expand conservatively at high latitudes; equality includes ties and near thresholds.
const polar=dense.map(e=>({...e,...(e.lat!==undefined?{lat:e.lat+34}:{}),...(e.geometry?{geometry:e.geometry.map(g=>({...g,lat:g.lat+34}))}:{})}));
assert.deepStrictEqual(W.parse(polar),W.parse(polar,{exhaustive:true}));
console.log('PASS indexed and exhaustive geometry are identical for dense canals, bridges, wide segments and high latitudes');
