const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
// Actual map overview starts local; the search radius covers the visible diagonal.
const vectorSource=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
const frames=[],flat=[],ctx={window:{nauticShopsAreaView:v=>flat.push(v)},options:{mapEngine:'vector'},navigationMapEngine:v=>v,validPoint:p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon),active:true,wrap:{clientWidth:400,clientHeight:800},W:{distance:(a,b)=>Math.hypot((a.lat-b.lat)*111195,(a.lon-b.lon)*111195*Math.cos(a.lat*Math.PI/180))},vector:{unproject:([x,y])=>({lat:48.85+(y-400)*3/111195,lng:2.3+(x-200)*3/(111195*Math.cos(48.85*Math.PI/180))}),fitBounds:(b,o)=>frames.push([b.points,o]),stop(){}},map:null,maplibregl:{LngLatBounds:class{points=[];extend(p){this.points.push(p)}}}};
vm.createContext(ctx);vm.runInContext(vectorSource.slice(vectorSource.indexOf('function fitPoints('),vectorSource.indexOf('function saveToArchive(')),ctx);
assert.equal(ctx.window.nauticFitShopsArea({lat:48.85,lon:2.3},650),true);assert.equal(flat[0],true);assert.equal(ctx.window.nauticMapFreePan,true);
const [[west,south],[east,north]]=frames[0][0];assert.ok(Math.abs((north-south)*111195-1300)<1);assert.ok(Math.abs((east-west)*111195*Math.cos(48.85*Math.PI/180)-1300)<1);assert.equal((west+east)/2,2.3);
assert.ok(Math.abs(ctx.window.nauticShopViewportRadius({lat:48.85,lon:2.3})-Math.hypot(600,1200))<1,'portrait diagonal includes the corners');ctx.wrap.clientWidth=0;assert.equal(ctx.window.nauticShopViewportRadius({lat:48.85,lon:2.3}),null);ctx.wrap.clientWidth=400;
ctx.options.mapEngine='legacy';ctx.active=false;ctx.map={fitBounds:(points,options)=>frames.push([points,options])};assert.equal(ctx.window.nauticFitShopsArea({lat:48.85,lon:2.3}),true);assert.equal(frames.length,2);
ctx.options.mapEngine='none';assert.equal(ctx.window.nauticFitShopsArea({lat:48.85,lon:2.3}),false);
(async()=>{const dom=new JSDOM('<div id="mapWrap"></div><div id="dialogContent"></div>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://nautic.test/'});try{
 const w=dom.window;let queries=0,tileQueries=0,tick,requested,modalCalls=0,returns=0,viewportRadius=1342,clock=1000000;w.Date.now=()=>clock;const fits=[],pitchStates=[];
 w.nauticEvery=fn=>tick=fn;w.modal=()=>modalCalls++;w.nauticMapPOIProject=()=>({x:100,y:100});w.nauticMapBakeries=()=>{tileQueries++;return []};
 w.nauticShopViewportRadius=()=>viewportRadius;w.nauticFitShopsArea=(p,r)=>{fits.push([p.lat,p.lon,r]);return true;};w.nauticShopsAreaView=v=>pitchStates.push(v);w.nauticReturnShopGps=()=>returns++;
 w.localStorage.setItem('nautic-shops-radius','100'); // obsolete preference must not override the view-dependent radius
 w.NauticAndroid={searchMapShops:(id,lat,lon,radius,bakeries,food)=>{queries++;requested={radius,bakeries,food};w.nauticBakeriesResult({request:id,elements:[{type:'node',id:1,lat,lon,tags:{shop:'bakery',name:'Pain'}},{type:'node',id:2,lat:lat+.01,lon,tags:{shop:'supermarket',name:'Courses'}},{type:'node',id:3,lat:lat+.019,lon,tags:{shop:'supermarket',name:'Hors rayon'}}]})}};
 for(const name of ['nautic-ais-core.js','nautic-bakeries.js','nautic-map-toolbar.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 const get=id=>w.document.getElementById(id),shop=get('mapShops'),baseToggle=get('mapQuickShops'),layer=w.document.querySelector('.nautic-bakeries');
 const gps=()=>w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.85,lon:2.3,t:Date.now()}}));tick();assert.equal(queries,0);assert.equal(tileQueries,0);
 shop.click();assert.equal(shop.getAttribute('aria-pressed'),'true');assert.equal(modalCalls,0);assert.equal(fits.length,0);assert.equal(queries,0,'no invented GPS position');
 gps();await new Promise(setImmediate);assert.equal(queries,1);assert.deepEqual(requested,{radius:2300,bakeries:true,food:true},'bounded 2 km search finds open shops outside initial viewport');assert.deepEqual(fits,[[48.85,2.3,650]]);
 assert.equal(layer.querySelectorAll('.nautic-bakery').length,2,'include food stores within diagonal, exclude beyond radius');
 viewportRadius=800;tick();assert.equal(layer.querySelectorAll('.nautic-bakery').length,1,'zoom in narrows the visible radius');viewportRadius=1342;tick();assert.equal(layer.querySelectorAll('.nautic-bakery').length,2,'zoom out restores known stores without a new query');assert.match(layer.querySelector('.nautic-grocery-pin').textContent,/^Courses\n/);tick();assert.equal(fits.length,1,'no repeated camera movement');
 baseToggle.click();await new Promise(setImmediate);assert.equal(layer.hidden,false);assert.equal(w.NauticChartLayers.enabled('shops'),false);assert.equal(queries,1);
 shop.click();assert.equal(shop.getAttribute('aria-pressed'),'false');assert.equal(layer.hidden,true);assert.equal(returns,1);assert.equal(pitchStates.at(-1),false);assert.equal(w.NauticChartLayers.enabled('shops'),false);
 baseToggle.click();assert.equal(layer.hidden,true);assert.equal(queries,1,'1040 alone never searches');
 shop.click();await new Promise(setImmediate);assert.equal(queries,1,"reopening the same area reuses the successful lookup");assert.equal(fits.length,2);viewportRadius=9000;clock+=31000;tick();await new Promise(setImmediate);assert.equal(requested.radius,2300,"wide manual zoom cannot trigger an oversized server query");assert.equal(queries,1);w.nauticShops.setEnabled(false,{recenter:false});assert.equal(returns,1,'1045 recenters independently');assert.equal(layer.hidden,true);assert.equal(layer.children.length,0);
 const count=queries;gps();tick();assert.equal(queries,count);assert.equal(w.localStorage.getItem('nautic-shops-enabled'),null);assert.equal(modalCalls,0);
 console.log('PASS 976 immediate switch, adaptive diagonal, local overview, bounded server searches and cached markers, GPS return, missing GPS guard and independent 1040');
}finally{dom.window.close()}})().catch(e=>{console.error(e);process.exitCode=1});
;(async()=>{
 const dom=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://nautic.test/'});
 try{
 const w=dom.window;let clock=1000000,tick,queries=0,fit=0,notices=[],routes=[];w.Date.now=()=>clock;w.nauticEvery=fn=>tick=fn;
 w.nauticFitShopsArea=()=>{fit++;return true};w.nauticMapPOIProject=p=>({x:p.lon*100,y:p.lat*100});
 w.nauticPreviewWalkRoute=async(origin,item)=>{routes.push({origin,item});return {segments:[{a:origin,b:item}],total:123};};
 w.NauticAndroid={searchMapShops:(id,lat,lon,radius,bakery,food)=>{queries++;assert.equal(radius,2300);assert(bakery&&food);w.nauticBakeriesResult({request:id,elements:[
 {type:'node',id:1,lat:48.855,lon:2.3,tags:{shop:'bakery',name:'Pain proche'}},
 {type:'node',id:2,lat:48.86,lon:2.3,tags:{shop:'bakery',name:'Pain loin'}},
 {type:'node',id:3,lat:48.856,lon:2.3,tags:{shop:'supermarket',name:'Courses'}},
 {type:'node',id:4,lat:48.88,lon:2.3,tags:{shop:'supermarket',name:'Hors rayon'}}]});},shopProximityNotice:text=>notices.push(text)};
 for(const name of ['nautic-ais-core.js','nautic-bakeries.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 const flush=()=>new Promise(setImmediate),gps=(lat,age=0)=>w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat,lon:2.3,t:clock,sourceTime:clock-age,acc:5,speed:0}}));
 const shop=w.document.getElementById('mapShops'),banner=w.document.querySelector('.nautic-shop-alert');
 assert.equal(w.nauticShops.watchSettings().radius,2000);w.nauticShops.configureWatch({...w.nauticShops.watchSettings(),enabled:true});gps(48.85,40000);assert.equal(queries,0,'stale fix not searched');gps(48.85);await flush();
 assert.equal(queries,1);assert.equal(fit,0,'watch never moves chart');assert.equal(notices.length,1);assert.match(notices[0],/Pain proche/);assert.match(notices[0],/Courses/);assert.doesNotMatch(notices[0],/Pain loin|Hors rayon/);assert.equal(routes.length,2);
 assert.equal(banner.children.length,2);assert.match(banner.textContent,/à pied 123 m/);
 clock+=700000;gps(48.85);tick();await flush();assert.equal(queries,1,'one lookup at rest even after cache expiry');assert.equal(routes.length,2);assert.equal(notices.length,1);
 clock+=31000;gps(48.851);await flush();assert.equal(routes.length,4,'walking previews refreshed after progress');assert.equal(notices.length,1);
 clock+=31000;gps(48.81);await flush();assert.equal(banner.hidden,true,'beyond range removes proposals');assert.equal(w.document.querySelector('svg polyline'),null);
 w.nauticShops.configureWatch({...w.nauticShops.watchSettings(),enabled:false});assert.equal(w.nauticShops.watchSettings().enabled,false);assert.equal(banner.hidden,true);
 console.log('PASS proximity watch: closest per category, single lookup at rest, walking previews update in motion, automatic removal');
 }finally{dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

;(async()=>{
 const dom=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://nautic.test/'});
 try{
 const w=dom.window;let clock=1000000,tick,queries=0;w.Date.now=()=>clock;w.nauticEvery=fn=>tick=fn;
 w.nauticMapBakeries=()=>[{key:'tile/pain',kind:'bakery',name:'Pain de la carte',lat:48.851,lon:2.3,source:'carte'}];
 w.NauticAndroid={searchMapShops(id,lat,lon){queries++;if(queries===1)w.nauticBakeriesResult({request:id,error:'pause serveur',retryAt:clock+180000});else w.nauticBakeriesResult({request:id,elements:[{type:'node',id:10,lat:48.852,lon,tags:{shop:'bakery',name:'Pain confirmé'}}]});}};
 for(const name of ['nautic-ais-core.js','nautic-bakeries.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 const gps=()=>w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.85,lon:2.3,t:clock,acc:5,speed:0}})),flush=()=>new Promise(setImmediate);
 w.nauticShops.configureWatch({...w.nauticShops.watchSettings(),enabled:true});gps();await flush();
 assert.equal(queries,1);const banner=w.document.querySelector('.nautic-shop-alert');assert.match(banner.textContent,/Pain de la carte.*partiel/);
 clock+=179000;gps();tick();await flush();assert.equal(queries,1,'respect server retry timestamp, even with repeated fixes');
 clock+=1000;gps();tick();await flush();assert.equal(queries,2,'failed search retries at rest automatically');assert.match(banner.textContent,/Pain confirmé/);assert.doesNotMatch(banner.textContent,/partiel/);
 clock+=720000;gps();tick();await flush();assert.equal(queries,2,'successful search is still one lookup at rest');
 console.log('PASS 976: local map fallback, server cooldown, recovery at rest and one completed search');
 }finally{dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

;(async()=>{
 const dom=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://nautic.test/'});
 try{
 const w=dom.window;let queries=0,routes=0,notices=0,writes=0,tick,clock=1000000;
 w.Date.now=()=>clock;w.nauticEvery=fn=>tick=fn;
 w.nauticStartupPending=true;w.nauticStartupChartHidden=true;
 w.NauticAndroid={readSetting:()=>JSON.stringify({enabled:true,radius:1500,types:['bakery']}),writeSetting:()=>writes++,searchMapShops(id,lat,lon,radius,bakery,food){queries++;assert.equal(radius,1800);assert(bakery&&!food);w.nauticBakeriesResult({request:id,elements:[{type:'node',id:10,lat:48.852,lon,tags:{shop:'bakery',name:'Pain confirmé'}}]});},shopProximityNotice:()=>notices++};
 w.nauticPreviewWalkRoute=async()=>{routes++;return null;};
 for(const name of ['nautic-ais-core.js','nautic-bakeries.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
 const gps=()=>w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.85,lon:2.3,t:clock,acc:5,speed:0}})),flush=()=>new Promise(setImmediate),button=w.document.getElementById('mapShops'),banner=w.document.querySelector('.nautic-shop-alert');
 assert.equal(w.nauticShops.watchSettings().enabled,false);assert.equal(w.nauticShops.watchSettings().radius,1500);assert.equal(w.nauticShops.watchSettings().types.join(','),'bakery');assert.equal(button.getAttribute('aria-pressed'),'false');
 gps();tick();await flush();assert.deepEqual([queries,routes,notices,writes],[0,0,0,0]);assert(banner.hidden);
 w.nauticStartupPending=false;w.nauticStartupChartHidden=false;w.dispatchEvent(new w.Event('nauticstartupmap'));await flush();assert.equal(queries,0,'chart ready must not restore watch');
 w.nauticShops.configureWatch({...w.nauticShops.watchSettings(),enabled:true});gps();await flush();assert.equal(queries,1);assert.equal(routes,1);assert.equal(notices,1);assert(!banner.hidden);
 w.nauticStartupChartHidden=true;w.dispatchEvent(new w.Event('nauticwelcomeopen'));assert(banner.hidden);clock+=40000;gps();tick();await flush();assert.equal(queries,1,'no shops while welcome is open');assert.equal(routes,1);
 console.log('PASS saved shop watch starts OFF, respects welcome barrier and preserves choices');
 }finally{dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

;(async()=>{
 const dom=new JSDOM('<div id="mapWrap"></div><aside id="outside">Navigation</aside>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://nautic.test/'});
 try{
  const w=dom.window,d=w.document;const clock=new w.Date(2026,11,31,10,0).getTime();w.Date.now=()=>clock;
  let tick,returned=0,stopped='',starts=[],fits=[],previews=[],lookups=0,active=false;
  w.nauticEvery=fn=>tick=fn;w.nauticFitShopsArea=()=>true;w.nauticShopsAreaView=()=>{};w.nauticReturnShopGps=()=>returned++;
  w.nauticMapPOIProject=p=>({x:200,y:200+(p.lat-48.85)*10000});w.nauticShopViewportRadius=()=>2000;
  w.nauticFitShopRoutes=(origin,targets,routes)=>{fits.push({origin,targets,routes});return true;};
  w.nauticPreviewWalkRoute=async(origin,item)=>{previews.push(item.name);return {segments:[{a:origin,b:item}],total:100};};
  w.nauticLandRoute={start:item=>{starts.push(item);active=true;return Promise.resolve(true);},active:()=>active,stopShop:key=>{stopped=key;active=false;}};
  w.NauticAndroid={searchMapShops(id,lat,lon,radius){
   lookups++;assert.equal(radius,2300);
   w.nauticBakeriesResult({request:id,elements:[
    {type:'node',id:1,lat:lat+.001,lon,tags:{shop:'bakery',name:'Pain fermé',opening_hours:'Mo-Su 13:00-20:00'}},
    {type:'node',id:2,lat:lat+.002,lon,tags:{shop:'bakery',name:'Pain inconnu'}},
    {type:'node',id:3,lat:lat+.003,lon,tags:{shop:'bakery',name:'Pain ouvert',opening_hours:'Mo-Su 07:00-12:00'}},
    {type:'node',id:4,lat:lat+.004,lon,tags:{shop:'bakery',name:'Pain ouvert loin',opening_hours:'24/7'}},
    {type:'node',id:5,lat:lat+.005,lon,tags:{shop:'supermarket',name:'Courses ouvertes',opening_hours:'Th 08:00-20:00'}},
    {type:'node',id:6,lat:lat+.006,lon,tags:{shop:'supermarket',name:'Courses incertaines',opening_hours:'Mo-Su 08:00-20:00; PH off'}}
   ]});
  }};
  for(const name of ['nautic-ais-core.js','nautic-bakeries.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
  const check=w.NauticShopHours.openingState,at=new w.Date(clock);
  assert.equal(check('24/7',at),true);assert.equal(check('Th 08:00-12:00,14:00-19:00',at),true);
  assert.equal(check('Mo-We 08:00-12:00',at),false);assert.equal(check('Mo-Su 08:00-20:00; PH off',at),null);
  assert.equal(check('We 22:00-02:00',new w.Date(2026,11,31,1,0)),true);
  assert.equal(check('Mo-Su 08:00-20:00; Th off',at),false);
  assert.equal(check('Mo-Su 08:00-08:00',at),null);
  const gps=()=>w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.85,lon:2.3,t:clock,acc:5}}));
  gps();tick();assert.equal(lookups,0);
  d.getElementById('mapShops').click();await new Promise(setImmediate);await new Promise(setImmediate);tick();
  assert.equal(lookups,1);assert.deepEqual(previews.sort(),['Courses ouvertes','Pain ouvert']);
  assert.equal(fits.length,1);assert.equal(fits[0].routes.length,2);
  assert.deepEqual([...d.querySelectorAll('svg polyline')].map(p=>p.getAttribute('stroke')),['#ffc96c','#79e6a3']);
  assert.ok(d.querySelector('svg polyline[data-shop-kind="food"]').hasAttribute('stroke-dasharray'),'both colours remain visible on shared streets');
  assert.equal(d.querySelector('.nautic-bakery .nautic-ais-popup')!==null,true);
  assert.ok([...d.querySelectorAll('.nautic-bakery')].every(b=>!/[🥐🛒]/u.test(b.textContent)));
  const unknown=[...d.querySelectorAll('.nautic-bakery')].find(b=>b.textContent.includes('Pain inconnu'));assert.equal(unknown.hasAttribute('data-open'),false);assert.doesNotMatch(unknown.title,/horaires|Fermé|Ouvert/);
  const nearest=[...d.querySelectorAll('.nautic-shop-nearest')].map(b=>b.textContent);assert.equal(nearest.length,2);assert(nearest.some(t=>t.includes('Boulangerie\nPain ouvert\n')));assert(nearest.some(t=>t.includes('Courses ouvertes')));
  assert.equal(d.querySelector('.nautic-shop-alert').parentElement.id,'mapWrap');assert.equal(d.querySelector('.nautic-shop-alert').hidden,true);
  assert.equal(d.querySelectorAll('#outside *').length,0);
  const btn=[...d.querySelectorAll('.nautic-shop-nearest')].find(b=>b.textContent.includes('Pain ouvert'));btn.click();await new Promise(setImmediate);
  assert.equal(starts[0].key,'node/3');assert.equal(starts[0].mode,'foot');
  d.getElementById('mapShops').click();assert.equal(stopped,'node/3');assert.equal(returned,1);assert.equal(d.querySelector('.nautic-bakeries').hidden,true);
  console.log('PASS 976: conservative opening-hours rules, two nearest open categories, full route fitting, AIS-style map-only labels, direct walk and navigation restoration');
 }finally{dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

;(async()=>{
 const dom=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://nautic.test/'});
 try{
  const w=dom.window,d=w.document;const clock=new w.Date(2026,11,31,10,0).getTime();w.Date.now=()=>clock;
  let tick;const requested=[];
  w.nauticEvery=fn=>tick=fn;w.nauticFitShopsArea=()=>true;w.nauticFitShopRoutes=()=>true;
  w.nauticMapPOIProject=p=>({x:200+(p.lon-2.3)*10000,y:200+(p.lat-48.85)*10000});
  w.nauticShopViewportRadius=()=>2000;
  w.nauticPreviewWalkRoute=async(origin,item)=>{requested.push(item.key);return {segments:[{a:origin,b:item}],total:450};};
  w.NauticAndroid={searchMapShops(id,lat,lon){w.nauticBakeriesResult({request:id,elements:[
   {type:'node',id:10,lat:lat+.001,lon,tags:{shop:'bakery',opening_hours:'off'}},
   {type:'node',id:11,lat:lat+.003,lon,tags:{shop:'bakery'}},
   {type:'node',id:12,lat:lat+.005,lon,tags:{shop:'bakery'}},
   {type:'node',id:13,lat:lat+.006,lon,tags:{shop:'supermarket',brand:'Intermarché',opening_hours:'24/7'}}]});}};
  for(const name of ['nautic-ais-core.js','nautic-bakeries.js'])w.eval(fs.readFileSync('app/src/main/assets/'+name,'utf8'));
  d.getElementById('mapShops').click();w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.85,lon:2.3,t:clock,acc:5}}));
  await new Promise(setImmediate);await new Promise(setImmediate);tick();
  assert.deepEqual(requested.sort(),['node/11','node/13'],'unknown-hours bakery fallback, not known-closed shop');
  assert.equal(d.querySelectorAll('svg polyline').length,2);
  const target=[...d.querySelectorAll('.nautic-shop-nearest')];
  assert.equal(target.length,2);
  assert.equal(target.find(b=>b.textContent.startsWith('Boulangerie')).textContent,'Boulangerie\n450 m à pied');
  assert.equal(target.find(b=>b.textContent.startsWith('Intermarché')).textContent,'Intermarché\n450 m à pied\nOuvert');
  assert.equal(d.getElementById('bakerySearchStatus').hidden,true);
  assert.equal(d.getElementById('bakerySearchStatus').textContent,'');
  console.log('PASS distinct real routes with unknown hours fallback, plain names, actual route distance and no fabricated status');
 }finally{dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
