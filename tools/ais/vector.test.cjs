const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('',{url:'https://nautic.test/'});
try{
 const markers=[],sources=new Map(),layers=[];let active=true;
 const context={window:{},document:dom.window.document,active,vector:{isStyleLoaded:()=>true,getBearing:()=>30,getSource:id=>id==='nautic-works'?{}:sources.get(id),addSource:(id,s)=>sources.set(id,{...s,setData(data){this.data=data}}),addLayer:l=>layers.push(l)},fairways:[],data:null,maplibregl:{Marker:class{constructor(o){this.el=o.element;markers.push(this)}setLngLat(p){this.p=p;return this}getLngLat(){return this.p}addTo(){return this}getElement(){return this.el}remove(){this.removed=true}},Popup:class{} }};
 const s=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8'),code=s.slice(s.indexOf(' const aisMarkers=new Map();'),s.indexOf(' function positionBoat()'));
 vm.createContext(context);vm.runInContext(code,context);
 const geo={type:'FeatureCollection',features:[]},p={id:'227123456',lat:48.85,lon:2.3,label:'Boat',html:b=>'<svg data-bearing="'+b+'"></svg>'};
 assert.equal(context.window.nauticVectorAIS(geo,[p]),true);assert.equal(markers.length,1);assert.equal(markers[0].el.querySelector('svg').dataset.bearing,'30');
 context.window.nauticVectorAIS(geo,[{...p,lon:2.31}]);assert.equal(markers.length,1);assert.equal(markers[0].p[0],2.31,'update existing marker');
 const ghost={...p,id:p.id+'-ghost',ghost:true};context.window.nauticVectorAIS(geo,[ghost,p]);assert.equal(markers[0].el.style.zIndex,'10');assert.equal(markers[1].el.style.zIndex,'5','origin remains above overlapping ghost');
 const old=context.vector;context.vector={...old};context.window.nauticVectorAIS(geo,[p]);assert.ok(markers[0].removed);assert.equal(markers.length,3,'engine replacement recreates attached markers');
 context.window.nauticVectorAIS(geo,[]);assert.ok(markers[0].removed);assert.equal(layers[0].type,'line');assert.equal(layers[0].paint['line-color'][0],'get','per-vessel trail colour');
 console.log('PASS vector silhouettes, map-bearing compensation, stable marker identity and removal');
}finally{dom.window.close()}
