const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="wrap"></div><button id="dest"></button><button id="status"></button><span id="progress"></span><button id="sign"></button>');
try{
 const doc=dom.window.document,source=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
 const c={window:{},pendingCityDeparture:null,document:doc,destinationButton:doc.getElementById('dest'),destinationStatus:doc.getElementById('status'),tripProgress:doc.getElementById('progress'),wrap:doc.getElementById('wrap'),selection:false,destinationInfoDismissed:false,displayed:[],routeState:null,tripRequest:null,currentClosures:()=>[],applicableNotices:()=>[],routeImpacts:()=>[],sectionColor:()=>'',departureText:()=>'',signButton:doc.getElementById('sign'),signs:[],data:null,signsEnabled:()=>true,options:{},W:{distance:()=>0},containsSignArea:()=>true,renderWorks:()=>{}};
 vm.createContext(c);for(const name of ['showDestination','displaySigns']){const start=source.indexOf(' function '+name+'('),end=source.indexOf('\n }',start)+3;vm.runInContext(source.slice(start,end),c);}
 c.showDestination('Impossible de calculer le trajet fluvial');assert.equal(c.destinationStatus.hidden,true,'58 hidden without route');c.routeState={trip:null};c.showDestination('Aucun trajet fluvial connu');assert.equal(c.destinationStatus.hidden,false,'failed route is visible');c.routeState={trip:{}};c.showDestination('Trajet');assert.equal(c.destinationStatus.hidden,false);c.routeState=null;c.selection=true;c.showDestination('Choisir une destination');assert.equal(c.destinationStatus.hidden,false,'keep active selection instructions');
 c.selection=false;c.pendingCityDeparture={name:'Nantes'};c.showDestination('');assert.equal(c.destinationStatus.hidden,false);assert.match(c.destinationStatus.textContent,/Ville d’arrivée · Nantes/);c.pendingCityDeparture=null;
 const area={north:1,south:0,west:0,east:1};c.displaySigns(null,area);assert.equal(c.signButton.hidden,true,'583 hidden when empty');c.displaySigns({items:[{lat:.5,lon:.5}]},area);assert.equal(c.signButton.hidden,false,'583 reappears when data arrives');c.displaySigns(null,area);assert.equal(c.signButton.hidden,true,'583 hides on empty new area');c.data={items:[{id:'local',category:'notice',lat:.4,lon:.4}]};c.displaySigns(null,area);assert.equal(c.signButton.hidden,false,'local signs survive a missing remote cache');assert.equal(c.signs[0].id,'local');c.signsEnabled=()=>false;c.displaySigns(null,area);assert.equal(c.signButton.hidden,true,'quick gate hides status without dropping cached data');
 const routes=[],choices=[];
 const first=source.indexOf(' async function selectDestination('),last=source.indexOf(' function calculateTrip(',first);
 const lands=[];const flow={window:{nauticLandRoute:{open:(...args)=>lands.push(args),start:(...args)=>lands.push(args)}},showDestination:()=>{},tripSummary:()=>'',selection:{type:'end'},stableFix:{lat:47,lon:-1},currentDeparture:()=>null,validPoint:p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon),choose:(type,start)=>{flow.selection={type,start};choices.push([type,start]);},calculateTrip:(...args)=>routes.push(args)};
 vm.createContext(flow);vm.runInContext(source.slice(first,last),flow);
 flow.selectDestination({lat:47.1,lng:-1.1});assert.equal(routes.length,1);assert.equal(routes[0][1].lat,47.1);assert.equal(routes[0][1].lon,-1.1);assert.equal(routes[0][3],true,'map destination routes to the exact selected point');
 flow.stableFix=null;flow.selection={type:'end'};flow.selectDestination({lat:47.2,lng:-1.2});assert.equal(choices.at(-1)[0],'pointStart');assert.equal(choices.at(-1)[1].lat,47.2);
 flow.selectDestination({lat:47.3,lng:-1.3});assert.equal(routes.at(-1)[0].lat,47.3);assert.equal(routes.at(-1)[1].lat,47.2);
 flow.selection={type:'roadEnd'};flow.selectDestination({lat:47.4,lng:-1.4});assert.equal(lands.at(-1)[1],'car');assert.equal(lands.at(-1)[0].lat,47.4);flow.selection={type:'footEnd'};flow.selectDestination({lat:47.5,lng:-1.5});assert.equal(lands.at(-1)[1],'foot');
 flow.window.nauticSelectLandDeparture({lat:47.5,lon:-1.5,mode:'foot'});flow.selectDestination({lat:47.6,lng:-1.6});assert.equal(lands.at(-1)[1].lat,47.6);
 console.log('PASS contextual route and sign statuses, point selection with and without GPS, recovery after empty data');
}finally{dom.window.close()}


// Departure city is a distinct, transient choice and stale results cannot change it.
{
 const dom=new JSDOM('<dialog id="dialog" open></dialog>'),doc=dom.window.document;
 const code=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8'),calls=[],trips=[];
 let gps={lat:47,lon:-1};
 const c={document:doc,window:{},$:id=>doc.getElementById(id),modal:(title,body)=>{const d=doc.getElementById('dialog');d.innerHTML=body;d.open=true;d.close=()=>d.open=false;},
  native:{searchMapCity:(name,id)=>calls.push({name,id})},currentDeparture:()=>gps,stableFix:null,selection:null,pendingCityDeparture:null,showDestination:()=>{},tripSummary:()=>'',validPoint:p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon),calculateTrip:(...a)=>trips.push(a),choose:()=>{},map:null,active:false};
 vm.createContext(c);vm.runInContext(code.slice(code.indexOf(' let cityRequest='),code.indexOf(' function editClosure(')),c);
 const search=(name,lat,lon)=>{doc.getElementById('cityName').value=name;doc.getElementById('cityForm').onsubmit({preventDefault(){}});c.window.nauticCitySearchResult(JSON.stringify({request:calls.at(-1).id,cities:[{nom:name,codeDepartement:'44',centre:{coordinates:[lon,lat]}}]}));};
 c.searchCity();search('Nantes',47.2,-1.55);const row=doc.querySelector('.city-result-row');assert.equal(row.children.length,3);row.children[2].click();assert.equal(c.pendingCityDeparture.name,'Nantes');assert.equal(doc.querySelector('dialog').open,false);c.searchCity(c.pendingCityDeparture);assert.match(doc.getElementById('cityDepartureLabel').textContent,/Nantes/);
 const earlier=calls.at(-1).id;c.window.nauticCitySearchResult(JSON.stringify({request:earlier,cities:[{nom:'Ancien résultat',centre:{coordinates:[1,2]}}]}));assert.equal(doc.getElementById('cityResults').children.length,0);
 search('Ancenis',47.36,-1.18);doc.querySelector('.city-result-row').children[1].click();assert.equal(trips[0][0].lat,47.2);assert.equal(trips[0][1].lat,47.36);
 c.searchCity();search('Ancenis',47.36,-1.18);doc.querySelector('.city-result-row').children[1].click();assert.equal(trips[1][0].lat,gps.lat,'new search restores default GPS');
 dom.window.close();
}
{
 const code=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8'),pkReadout={},window={};let land=false;
 const c={window,pkReadout,options:{mapEngine:'vector'},navigationMapEngine:x=>x,pkFix:{lat:47,lon:-1,acc:8,t:Date.now()},validPoint:p=>!!p,pkRenderedAt:0,pkModel:null,pkPrevious:null,pkDirection:0,pkTr:x=>x};
 window.nauticLandRoute={active:()=>land};
 vm.createContext(c);vm.runInContext(code.slice(code.indexOf(' function pkNavigationVisible('),code.indexOf(' async function updatePk(')),c);
 c.pkRender(true);assert.equal(pkReadout.hidden,false);window.nauticMapFreePan=true;c.pkRender(true);assert.equal(pkReadout.hidden,true);
 window.nauticMapFreePan=false;land=true;c.pkRender(true);assert.equal(pkReadout.hidden,true);land=false;c.pkRender(true);assert.equal(pkReadout.hidden,false);
 window.nauticMapInteracting=true;c.pkRender(true);assert.equal(pkReadout.hidden,true);
 console.log('PASS city-to-city planning, stale city response guard and PK limited to GPS-follow navigation');
}

// Sign positions and successful empty cells survive an app restart, even if old.
(async()=>{
 const fs=require('node:fs'),source=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8'),D=require('../../app/src/main/assets/nautic-local-data.js'),W=require('../../app/src/main/assets/nautic-waterways.js');
 const area={south:47.2200,north:47.2201,west:-1.55,east:-1.5499},tile=D.signTiles(area)[0];
 const sign={id:'remote',category:'notice',lat:47.22002,lon:-1.54998,notice:[]},bridge={id:'bridge',category:'bridge',lat:47.22002,lon:-1.54998};
 const official=vm.runInNewContext(source.slice(source.indexOf(' const nantesSignSource='),source.indexOf(' const regionalSigns='))+';nantesSigns');
 assert.equal(official.length,2);assert.ok(official.every(p=>p.officialApproach&&p.notice.length===0&&p.source.includes('edenn.fr')));
 const old=Date.now()-365*86400000,disk=new Map(),storage={getItem:k=>disk.get(k)||null,setItem:(k,value)=>disk.set(k,value)};
 let calls=0,drawn;
 const build=(idf=false)=>{const c={active:false,latest:{lat:47.2200,lon:-1.55},map:{getCenter:()=>({lat:47.2200,lng:-1.55})},window:{NauticLocalData:D},signArea:()=>area,signsEnabled:()=>true,isIdfView:()=>idf,signCache:[{bounds:area,time:old,items:[sign]}],regionEntry:idf?{items:[sign]}:null,nantesSigns:official,signs:[],signButton:{},signStatus:'idle',signRequest:null,signError:'',signMemory:new Map(),signRefresh:new Set(),signRetry:new Map(),nextSignLookupAt:0,workNoticeUntil:0,localTileEntries:new Map(),localStorage:storage,native:null,
  displaySigns:(entry,a)=>{drawn=entry?.items.filter(p=>p.lat>=a.south&&p.lat<=a.north&&p.lon>=a.west&&p.lon<=a.east);c.signs=drawn;},fetchSigns:()=>{calls++;return Promise.resolve([sign]);},mapWorks:()=>[sign,bridge],signIconCode:()=>false,W,vector:null};
  vm.createContext(c);
  for(const name of ['rememberSignCell','readSignCell','containsSignArea','signIndicatorNearGps','updateSigns','worksData']){
   const start=source.indexOf(' function '+name+'('),end=source.indexOf('\n }',start)+3;vm.runInContext(source.slice(start,end),c);
  }return c;
 };
 const c=build();await c.updateSigns();assert.equal(calls,1);assert.ok(disk.has('nautic-'+tile.id));c.nextSignLookupAt=0;await c.updateSigns();assert.equal(calls,1);
 let row=JSON.parse(disk.get('nautic-'+tile.id));row.updated=old;disk.set('nautic-'+tile.id,JSON.stringify(row));let restart=build();await restart.updateSigns();assert.equal(calls,1,'an old saved cell has no expiry');assert.ok(drawn.some(x=>x.id==='remote'));
 row.items=[];disk.set('nautic-'+tile.id,JSON.stringify(row));restart=build();await restart.updateSigns();assert.equal(calls,1,'empty successful cells are not repeatedly downloaded');
 const empty=build();empty.signCache=[];empty.nantesSigns=[];empty.window.nauticDataUpdating=true;empty.updateSigns(false,true);assert.equal(empty.signButton.hidden,true,'583 is hidden when no sign data exists');
 restart.nextSignLookupAt=0;restart.workNoticeUntil=Date.now()+120000;await restart.updateSigns(true);assert.equal(calls,1,'explicit refresh cannot bypass the server pause');restart.workNoticeUntil=0;await restart.updateSigns(true);assert.equal(calls,2,'only explicit refresh re-queries a known cell');
 const android=build();android.native={readNavigationTile:id=>id===tile.id?JSON.stringify({id,updated:old,complete:true,elements:[{type:'node',id:123,lat:sign.lat,lon:sign.lon,tags:{'seamark:type':'notice'}}]}):''};android.W=require('../../app/src/main/assets/nautic-waterways.js');await android.updateSigns();assert.equal(calls,2,'native SQLite cell is loaded without a network request');assert.ok(drawn.some(x=>x.id==='node/123'));
 const nantes=build();nantes.signArea=()=>({south:47.21,west:-1.56,north:47.23,east:-1.54});nantes.window.nauticDataUpdating=true;nantes.updateSigns(false,true);assert.ok(drawn.some(x=>x.id==='rpp-erdre/saint-felix-nord'),'official reference available offline');assert.ok(drawn.some(x=>x.id==='rpp-erdre/saint-felix-sud'));assert.equal(nantes.signButton.hidden,false,'nearby known signs show the indicator');nantes.latest={lat:48.85,lon:2.35};nantes.updateSigns(false,true);assert.equal(nantes.signButton.hidden,true,'remote exploration hides only the indicator');assert.ok(drawn.some(x=>x.id==='rpp-erdre/saint-felix-nord'),'remote signs remain on the map');nantes.latest=null;nantes.updateSigns(false,true);assert.equal(nantes.signButton.hidden,true,'no GPS means no proximity indicator');nantes.latest={lat:47.2200,lon:-1.55};nantes.updateSigns(false,true);assert.equal(nantes.signButton.hidden,false,'return to GPS restores the indicator');
 const fromWork=build();fromWork.localStorage={getItem:()=>null};fromWork.localTileEntries.set(tile.workId,{complete:true,updated:old,elements:[{type:'node',id:111,lat:sign.lat,lon:sign.lon,tags:{'seamark:type':'notice'}}]});fromWork.W=require('../../app/src/main/assets/nautic-waterways.js');assert.equal(fromWork.readSignCell(tile).complete,false,'a work radius is never full rectangular sign coverage');
 const bounds={getSouth:()=>47.22155,getNorth:()=>47.22156,getWest:()=>-1.55202,getEast:()=>-1.55201};const scene={active:true,vector:{getBounds:()=>bounds,getCenter:()=>({lat:47.22155,lng:-1.55201}),getZoom:()=>23},map:null};vm.createContext(scene);const begin=source.indexOf(' function signArea('),finish=source.indexOf('\n }',begin)+3;vm.runInContext(source.slice(begin,finish),scene);const close=scene.signArea();assert.ok(close.north-close.south>=.0179,'retains useful area at 1m scale');assert.ok(close.south<47.21734,'southern repère remains in list');
 const paris=build(true);paris.window.nauticDataUpdating=true;paris.updateSigns(false,true);assert.ok(drawn.some(x=>x.id==='remote'),'local work loading does not erase the regional source');assert.equal(calls,2);
 assert.equal(c.worksData().features[0].properties.id,'bridge');assert.equal(c.worksData(true).features[0].properties.id,'remote');c.mapWorks=()=>official;assert.equal(c.worksData(true).features[0].properties.icon,'nautic-noticeApprox','approximate data uses a distinct symbol');
 assert.match(source,/addSource\('nautic-signs',[^\n]*worksData\(true\)/);assert.match(source,/id:'nautic-signs',type:'symbol'[^\n]*'icon-allow-overlap':true/);
 const nativeSource=fs.readFileSync('app/src/main/java/fr/nautic/test/NauticSigns.java','utf8');for(const code of [source,nativeSource])assert.ok(code.includes('^seamark:notice:([0-9]+:)?category$'));
 const main=fs.readFileSync('app/src/main/java/fr/nautic/test/MainActivity.java','utf8');assert.match(main,/void searchMapSignTile\(/);assert.match(main,/store\.save\(key,entry\)/);
 console.log('PASS dedicated sign source, permanent cell memory, restart, empty cells, explicit refresh and regional fusion');
})().catch(err=>{console.error(err);process.exitCode=1;});
