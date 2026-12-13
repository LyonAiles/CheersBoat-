const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('',{url:'https://nautic.test/'});
try{
 const markers=[],events=new Map(),host=dom.window.document.createElement('div'),camera={pitch:45};
 const vector={getCenter:()=>({lng:2.3,lat:48.85}),getZoom:()=>14,getBearing:()=>30,getPitch:()=>camera.pitch,project:coord=>({x:(coord[0]-2)*10000,y:(coord[1]-48)*10000+camera.pitch}),getSource:id=>id==='nautic-works'?{}:null,on:(name,fn)=>events.set(name,fn),off:(name,fn)=>{if(events.get(name)===fn)events.delete(name)}};
 const context={window:{NauticAISMotion:require('../../app/src/main/assets/nautic-ais-motion.js'),NauticAISTrails:require('../../app/src/main/assets/nautic-ais-trails.js')},document:dom.window.document,active:true,vector,host,fairways:[],data:null,maplibregl:{Marker:class{constructor(o){this.el=o.element;markers.push(this)}setLngLat(p){this.p=p;return this}getLngLat(){return this.p}addTo(){return this}getElement(){return this.el}remove(){this.removed=true}},Popup:class{} }};
 const s=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8'),code=s.slice(s.indexOf(' const aisMarkers=new Map();'),s.indexOf(' function positionBoat()'));
 vm.createContext(context);vm.runInContext(code,context);
 const geo={type:'FeatureCollection',features:[{geometry:{type:'LineString',coordinates:[[2.3,48.85],[2.31,48.86]]},properties:{color:'#e04a23',approximate:true,outline:true,dotted:true}}]},p={id:'227123456',lat:48.85,lon:2.3,label:'Boat',html:b=>'<svg data-bearing="'+b+'"></svg>'};
 assert.equal(context.window.nauticVectorAIS(geo,[p]),true);assert.equal(markers.length,1);assert.equal(markers[0].el.querySelector('svg').dataset.bearing,'30');
 const overlay=host.querySelector('.nautic-ais-trails-overlay');assert.ok(overlay);assert.equal(overlay.style.opacity,'1');assert.equal(overlay.style.pointerEvents,'none');assert.equal(overlay.querySelectorAll('path').length,2,'contrast underlay plus coloured line above the map canvas');
 const paths=overlay.querySelectorAll('path');assert.equal(paths[0].getAttribute('stroke'),'#102f3c');assert.equal(paths[1].getAttribute('stroke'),'#e04a23');assert.equal(paths[1].getAttribute('stroke-opacity'),'0.45');assert.equal(paths[1].getAttribute('stroke-dasharray'),'2 2');
 assert.equal(paths[0].getAttribute('stroke-width'),'2.2');assert.equal(paths[1].getAttribute('stroke-width'),'1.2','thin approximate dotted core');
 const before=paths[1].getAttribute('d');camera.pitch=60;events.get('move')();assert.notEqual(overlay.querySelectorAll('path')[1].getAttribute('d'),before,'inclination changes reproject the overlay with the map');
 context.window.nauticVectorAIS(geo,[{...p,lon:2.31}]);assert.equal(markers.length,1);assert.equal(markers[0].p[0],2.31,'update existing marker');
 const ghost={...p,id:p.id+'-ghost',ghost:true};context.window.nauticVectorAIS(geo,[ghost,p]);assert.equal(markers[0].el.style.zIndex,'10');assert.equal(markers[1].el.style.zIndex,'5','origin remains above overlapping ghost');
 context.vector={...vector};context.window.nauticVectorAIS(geo,[p]);assert.ok(markers[0].removed);assert.equal(markers.length,3,'engine replacement recreates attached markers');
 context.window.nauticVectorAIS({features:[]},[]);assert.ok(markers[2].removed);assert.equal(overlay.children.length,0);
 const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');assert.ok(css.includes('#app.nautic-bg-seabed :is(#map,#nauticVectorMap){opacity:1}'));assert.ok(css.includes('#map .leaflet-tile-pane,#nauticVectorMap .maplibregl-canvas,#mapFallback'));
 context.vector.getStyle=()=>({layers:[{id:'water',type:'fill','source-layer':'water'}]});context.vector.queryRenderedFeatures=()=>[{geometry:{type:'Polygon',coordinates:[[[2.29,48.849],[2.31,48.849],[2.31,48.851],[2.29,48.851],[2.29,48.849]]]}}];assert.ok(context.window.nauticAISWaterContext({lat:48.85,lon:2.3})>100);
 console.log('PASS vector silhouettes, stable markers, SVG trail contrast, camera/tilt reprojection, map replacement and chart-only transparency');
}finally{dom.window.close()}
