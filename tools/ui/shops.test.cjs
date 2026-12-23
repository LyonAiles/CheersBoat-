const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
// Actual map overview fits an area of 5 km on every side of the GPS.
const vectorSource=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
const frames=[],flat=[],ctx={window:{nauticShopsAreaView:v=>flat.push(v)},options:{mapEngine:'vector'},navigationMapEngine:v=>v,validPoint:p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon),active:true,vector:{fitBounds:(b,o)=>frames.push([b.points,o]),stop(){}},map:null,maplibregl:{LngLatBounds:class{points=[];extend(p){this.points.push(p)}}}};
vm.createContext(ctx);vm.runInContext(vectorSource.slice(vectorSource.indexOf('function fitPoints('),vectorSource.indexOf('function saveToArchive(')),ctx);
assert.equal(ctx.window.nauticFitShopsArea({lat:48.85,lon:2.3},5000),true);assert.equal(flat[0],true);assert.equal(ctx.window.nauticMapFreePan,true);
const [[west,south],[east,north]]=frames[0][0];assert.ok(Math.abs((north-south)*111195-10000)<1);assert.ok(Math.abs((east-west)*111195*Math.cos(48.85*Math.PI/180)-10000)<1);assert.equal((west+east)/2,2.3);
ctx.options.mapEngine='legacy';ctx.active=false;ctx.map={fitBounds:(points,options)=>frames.push([points,options])};assert.equal(ctx.window.nauticFitShopsArea({lat:48.85,lon:2.3}),true);assert.equal(frames.length,2);
ctx.options.mapEngine='none';assert.equal(ctx.window.nauticFitShopsArea({lat:48.85,lon:2.3}),false);
(async()=>{const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://nautic.test/'});try{
 const w=dom.window;let queries=0,tileQueries=0,tick,requested,modalCalls=0,returns=0;const fits=[],pitchStates=[];
 w.nauticEvery=fn=>tick=fn;w.modal=()=>modalCalls++;w.nauticMapPOIProject=()=>({x:100,y:100});w.nauticMapBakeries=()=>{tileQueries++;return []};
 w.nauticFitShopsArea=(p,r)=>{fits.push([p.lat,p.lon,r]);return true;};w.nauticShopsAreaView=v=>pitchStates.push(v);w.nauticReturnShopGps=()=>returns++;
 w.localStorage.setItem('nautic-shops-radius','100'); // obsolete preference must not override the new 5 km radius
 w.NauticAndroid={searchMapShops:(id,lat,lon,radius,bakeries,food)=>{queries++;requested={radius,bakeries,food};w.nauticBakeriesResult({request:id,elements:[{type:'node',id:1,lat,lon,tags:{shop:'bakery',name:'Pain'}},{type:'node',id:2,lat:lat+.04,lon,tags:{shop:'supermarket',name:'Courses'}},{type:'node',id:3,lat:lat+.049,lon,tags:{shop:'supermarket',name:'Hors rayon'}}]})}};
 for(const name of ['nautic-ais-core.js','nautic-bakeries.js','nautic-map-toolbar.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 const get=id=>w.document.getElementById(id),shop=get('mapShops'),baseToggle=get('mapQuickShops'),layer=w.document.querySelector('.nautic-bakeries');
 const gps=()=>w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.85,lon:2.3,t:Date.now()}}));tick();assert.equal(queries,0);assert.equal(tileQueries,0);
 shop.click();assert.equal(shop.getAttribute('aria-pressed'),'true');assert.equal(modalCalls,0);assert.equal(fits.length,0);assert.equal(queries,0,'no invented GPS position');
 gps();await new Promise(setImmediate);assert.equal(queries,1);assert.deepEqual(requested,{radius:5500,bakeries:true,food:true},'500 m query margin, displayed radius 5 km');assert.deepEqual(fits,[[48.85,2.3,5000]]);
 assert.equal(layer.querySelectorAll('.nautic-bakery').length,2,'include food stores within 5 km, exclude beyond radius');assert.ok(layer.querySelector('.nautic-grocery-pin svg'));tick();assert.equal(fits.length,1,'no repeated camera movement');
 baseToggle.click();await new Promise(setImmediate);assert.equal(layer.hidden,false);assert.equal(w.NauticChartLayers.enabled('shops'),false);assert.equal(queries,1);
 shop.click();assert.equal(shop.getAttribute('aria-pressed'),'false');assert.equal(layer.hidden,true);assert.equal(returns,1);assert.equal(pitchStates.at(-1),false);assert.equal(w.NauticChartLayers.enabled('shops'),false);
 baseToggle.click();assert.equal(layer.hidden,true);assert.equal(queries,1,'1040 alone never searches');
 shop.click();await new Promise(setImmediate);assert.equal(queries,2);assert.equal(fits.length,2);w.nauticShops.setEnabled(false,{recenter:false});assert.equal(returns,1,'1045 recenters independently');assert.equal(layer.hidden,true);assert.equal(layer.children.length,0);
 const count=queries;gps();tick();assert.equal(queries,count);assert.equal(w.localStorage.getItem('nautic-shops-enabled'),null);assert.equal(modalCalls,0);
 console.log('PASS 976 immediate switch, fixed five kilometre radius, ten kilometre overview, GPS return, missing GPS guard and independent 1040');
}finally{dom.window.close()}})().catch(e=>{console.error(e);process.exitCode=1});
