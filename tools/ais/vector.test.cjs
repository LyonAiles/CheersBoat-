const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('',{url:'https://nautic.test/'});
try{
 const markers=[],popups=[],events=new Map(),host=dom.window.document.createElement('div'),camera={pitch:45,zoom:14};
 const vector={getCenter:()=>({lng:2.3,lat:48.85}),getBounds(){return {contains:([lon,lat])=>Math.abs(lon-this.getCenter().lng)<.1&&Math.abs(lat-this.getCenter().lat)<.1}},getZoom:()=>camera.zoom,getBearing:()=>30,getPitch:()=>camera.pitch,project:coord=>({x:(coord[0]-2)*10000,y:(coord[1]-48)*10000+camera.pitch}),getSource:id=>id==='nautic-works'?{}:null,on:(name,fn)=>events.set(name,fn),off:(name,fn)=>{if(events.get(name)===fn)events.delete(name)}};
 const context={window:{NauticAISCore:require('../../app/src/main/assets/nautic-ais-core.js'),NauticAISMotion:require('../../app/src/main/assets/nautic-ais-motion.js'),NauticAISTrails:require('../../app/src/main/assets/nautic-ais-trails.js')},document:dom.window.document,active:true,vector,host,fairways:[],data:null,maplibregl:{Marker:class{constructor(o){this.el=o.element;markers.push(this)}setLngLat(p){this.p=p;return this}getLngLat(){return this.p}addTo(){return this}getElement(){return this.el}remove(){this.removed=true}},Popup:class{constructor(options){this.options=options;this.el=dom.window.document.createElement('div');popups.push(this)}setLngLat(p){this.p=p;return this}setDOMContent(node){this.el.append(node);return this}addTo(){return this}getElement(){return this.el}on(name,fn){this[name+'Handler']=fn;return this}remove(){this.removed=true;this.closeHandler?.();return this}} }};
 const s=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8'),code=s.slice(s.indexOf(' const hiddenFlightLayers=new WeakMap();'),s.indexOf(' function positionBoat()'));
 vm.createContext(context);vm.runInContext(code,context);
 const isolatedLayers=[{id:'roads',type:'line'},{id:'nautic-route',type:'line'},{id:'nautic-signs',type:'symbol',layout:{visibility:'none'}},{id:'nautic-solar-night',type:'fill'},{id:'nautic-world-local-land',type:'fill'},{id:'nautic-satellite',type:'raster'},{id:'nautic-satellite-ign',type:'raster'},{id:'nautic-water-image-mask-water',type:'fill'},{id:'nautic-raster-chart',type:'raster'}],layerWrites=[];
 const isolationEngine={getStyle:()=>({layers:isolatedLayers}),getLayer:id=>isolatedLayers.find(l=>l.id===id),setLayoutProperty:(id,key,v)=>layerWrites.push([id,key,v])};
 context.isolateFlightLayers(isolationEngine,true);context.isolateFlightLayers(isolationEngine,true);
 assert.deepEqual(layerWrites,[['nautic-route','visibility','none']]);
 context.isolateFlightLayers(isolationEngine,false);
 assert.deepEqual(layerWrites.slice(1),[['nautic-route','visibility','visible'],['nautic-signs','visibility','none']]);

 const geo={type:'FeatureCollection',features:[{geometry:{type:'LineString',coordinates:[[2.3,48.85],[2.31,48.86]]},properties:{color:'#e04a23',approximate:true,outline:true,dotted:true}}]},p={id:'227123456',lat:48.85,lon:2.3,label:'Boat',html:(b,angle,z)=>'<svg data-bearing="'+b+'" data-zoom="'+z+'"></svg>',hitSize:z=>z>15?[42,60]:[28,32]};
 assert.equal(context.window.nauticVectorAIS(geo,[p]),true);assert.equal(markers.length,1);assert.equal(markers[0].el.querySelector('svg').dataset.bearing,'30');
 const overlay=host.querySelector('.nautic-ais-trails-overlay');assert.ok(overlay);assert.equal(overlay.style.opacity,'1');assert.equal(overlay.style.pointerEvents,'none');assert.equal(overlay.querySelectorAll('path').length,2,'contrast underlay plus coloured line above the map canvas');
 const paths=overlay.querySelectorAll('path');assert.equal(paths[0].getAttribute('stroke'),'#102f3c');assert.equal(paths[1].getAttribute('stroke'),'#e04a23');assert.equal(paths[1].getAttribute('stroke-opacity'),'0.45');assert.equal(paths[1].getAttribute('stroke-dasharray'),'2 2');
 assert.equal(paths[0].getAttribute('stroke-width'),'2.2');assert.equal(paths[1].getAttribute('stroke-width'),'1.2','thin approximate dotted core');
 const originalMarker=markers[0];camera.zoom=18;events.get('move')();assert.equal(originalMarker.el.querySelector('svg').dataset.zoom,'18','zoom alone repaints stored AIS hull');
 assert.equal(originalMarker.el.style.width,'42px');assert.equal(originalMarker.el.style.height,'60px');camera.zoom=14;events.get('move')();assert.equal(originalMarker.el.style.width,'28px','zooming out restores compact hit target');assert.equal(markers.length,1,'zoom does not recreate markers or lose popup event handlers');
 // Use a realistic local camera basis, and verify that the DOM hull itself
 // lies on the water plane without rotating the popup or tactile outer frame.
 const storedProject=vector.project,metresPerDegree=6371000*Math.PI/180;
 vector.project=([lon,lat])=>{const scale=512*2**camera.zoom/(2*Math.PI*6371000*Math.cos(p.lat*Math.PI/180)),x=(lon-p.lon)*metresPerDegree*Math.cos(p.lat*Math.PI/180)*scale,y=(p.lat-lat)*metresPerDegree*scale;return {x:200+x,y:200+y*Math.cos(camera.pitch*Math.PI/180)}};
 const directional={...p,hullCourse:0,course:90,html:()=>'<div class="nautic-ais-symbol"><svg width="20" height="40" style="transform:rotate(0deg)"></svg></div>'};
 camera.pitch=70;context.window.nauticVectorAIS(geo,[directional]);const hull=markers[0].el.querySelector('svg');
 const axes=hull.style.transform.slice(7,-1).split(',').map(Number);assert.ok(Math.abs(axes[3]/axes[0]-.342)<.001,'hull keeps real axes while enforcing the recognition floor');assert.ok(axes[0]*20>=22);
 assert.equal(markers[0].el.style.height,'32px','tactile area remains usable');
 camera.pitch=0;events.get('move')();assert.match(hull.style.transform,/^matrix\(1,0,0,1,0,0\)$/,'same hull returns flat without new AIS reception');
 // Cargo remains eligible at flat pitch, below the old minimum zoom and
 // above the previous 240 px length cutoff. The ghost never enters the GLB layer.
 const cargo=require('../../app/src/main/assets/nautic-cargo-3d.js');let candidates=[];
 context.window.NauticCargo3D={...cargo,update:(_map,rows)=>{candidates=rows;}};
 const model={...directional,cargo3D:{length:85,beam:9.5}};
 let previousSpan=0;
 for(const [z,pitch] of [[12,70],[16,70],[19,70],[22,70],[16,0]]){
  camera.zoom=z;camera.pitch=pitch;context.window.nauticVectorAIS(geo,[model,{...model,id:'ghost-cargo',ghost:true}]);
  assert.equal(candidates.length,1,'cargo selected at zoom '+z+' pitch '+pitch);
  assert.equal(candidates[0].p.id,model.id);
  const candidate=candidates[0];assert.ok(candidate.screen,'screen-space GLB no longer shrinks with map perspective');assert.ok(candidate.span>=40);if(pitch===70){assert.ok(candidate.span>=previousSpan);previousSpan=candidate.span;}
  assert.equal(candidate.screen.x,200);assert.equal(candidate.screen.y,200);
 }
 const stopped={...model,hullCourse:null,stationary:true};context.window.nauticVectorAIS(geo,[stopped]);
 assert.equal(candidates.length,1);assert.ok(Number.isFinite(candidates[0].screen.angle));assert.equal(candidates[0].p.hullCourse,null);assert.match(markers[0].el.title,/Cap inconnu/);
 const angleBefore=candidates[0].screen.angle,oldBearing=vector.getBearing;vector.getBearing=()=>120;
 const projectBefore=vector.project;vector.project=coord=>{const q=projectBefore(coord);return {x:200-(q.y-200),y:200+(q.x-200)};};events.get('move')();assert.notEqual(candidates[0].screen.angle,angleBefore,'unknown-heading model rotates with map');vector.getBearing=oldBearing;vector.project=projectBefore;
 context.window.nauticVectorAIS(geo,[{...stopped,cargo3D:cargo.descriptor({shipType:36},1)}]);assert.equal(candidates.length,1);assert.match(markers[0].el.title,/Gabarit indicatif/);
 context.window.nauticVectorAIS(geo,[{...directional,raceSailboat:true,estimatedRank:1,raceLeader:'≈1 Test',cargo3D:cargo.descriptor({raceSailboat:true},1)}]);
 assert.equal(markers[0].el.querySelector('.nautic-race-leader'),null);
 let showLeader=false;context.window.NauticRace={leaderCards:()=>showLeader};context.window.nauticVectorAIS(geo,[{...directional,label:'≈1 Test\nMonocoque\n12 m',raceSailboat:true,estimatedRank:1,raceLeader:'≈1 Test'}]);assert.equal(markers[0].el.querySelector('.nautic-race-leader'),null);showLeader=true;context.paintAISMarkers();assert.equal(markers[0].el.querySelector('.nautic-race-leader').textContent,'≈1 Test\nMonocoque\n12 m');delete context.window.NauticRace;
 context.window.nauticVectorAIS(geo,[directional]);assert.equal(markers[0].el.querySelector('.nautic-race-leader'),null);delete context.window.NauticCargo3D;
 assert.ok(markers.at(-1).removed);markers.pop(); // discard the test-only ghost from the mock history
 camera.zoom=18;
 const realProjection=vector.project;camera.pitch=70;
 vector.project=coord=>{const a=realProjection(coord);return {x:200+(a.x-200)*.05,y:200+(a.y-200)*.05};};events.get('move')();
 const m=hull.style.transform.match(/matrix\(([^)]+)\)/)[1].split(',').map(Number);
 assert.ok(Math.max(Math.abs(m[0])*20+Math.abs(m[2])*40,Math.abs(m[1])*20+Math.abs(m[3])*40)>=13.99,'distant hull retains a readable minimum');
 const unknown={...directional,hullCourse:null,html:(b,a,z,n)=>'<svg width="20" height="18" data-neutral="'+n+'" style="transform:rotate(0deg)"></svg>'};
 context.window.nauticVectorAIS(geo,[unknown]);const unknownSvg=markers[0].el.querySelector('svg');
 assert.equal(unknownSvg.dataset.neutral,'true');assert.match(unknownSvg.style.transform,/^rotate\(0deg\)/,'unknown heading does not acquire a map axis');
 vector.project=storedProject;camera.pitch=45;context.window.nauticVectorAIS(geo,[p]);
 const before=paths[1].getAttribute('d');camera.pitch=60;events.get('move')();assert.notEqual(overlay.querySelectorAll('path')[1].getAttribute('d'),before,'inclination changes reproject the overlay with the map');
 context.window.nauticVectorAIS(geo,[{...p,lon:2.31}]);assert.equal(markers.length,1);assert.equal(markers[0].p[0],2.31,'update existing marker');
 const ghost={...p,id:p.id+'-ghost',ghost:true,label:'TRAJET ESTIMÉ\nBoat'};context.window.nauticVectorAIS(geo,[ghost,p]);assert.equal(markers[0].el.style.zIndex,'10');assert.equal(markers[1].el.style.zIndex,'5','origin remains above overlapping ghost');
 for(let i=0;i<2;i++){markers[i].el.click();const popup=popups.at(-1);assert.equal(popup.options.closeButton,false);assert.equal(popup.options.className,'nautic-ais-vessel-popup');assert.equal(popup.el.textContent,i?'TRAJET ESTIMÉ\nBoat':'Boat');if(i){const title=popup.el.querySelector('.nautic-ais-estimate-title');assert.equal(title.style.color,'rgb(255, 37, 37)');assert.equal(title.textContent,'TRAJET ESTIMÉ');}else assert.equal(popup.el.querySelector('.nautic-ais-estimate-title'),null);(i?popup.el.firstChild:popup.el).click();assert.equal(popup.removed,true,'tap closes real or ghost popup, including its margin');}
 markers[0].el.click();markers[1].el.click();const opened=popups.slice(-2);assert.ok(opened[0].removed,'opening a second card dismisses the first');context.window.nauticCloseVectorAISPopups();assert.ok(opened.every(p=>p.removed),'all vector AIS cards close together');
 context.vector={...vector};context.window.nauticVectorAIS(geo,[p]);assert.ok(markers[0].removed);assert.equal(markers.length,3,'engine replacement recreates attached markers');
 context.window.nauticVectorAIS({features:[]},[]);assert.ok(markers[2].removed);assert.equal(overlay.children.length,0);
 const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');assert.ok(css.includes('#app.nautic-bg-seabed :is(#map,#nauticVectorMap){opacity:1}'));assert.ok(css.includes('#map .leaflet-tile-pane,#nauticVectorMap .maplibregl-canvas,#mapFallback'));
 context.vector.getStyle=()=>({layers:[{id:'water',type:'fill','source-layer':'water'}]});context.vector.queryRenderedFeatures=()=>[{geometry:{type:'Polygon',coordinates:[[[2.29,48.849],[2.31,48.849],[2.31,48.851],[2.29,48.851],[2.29,48.849]]]}}];assert.ok(context.window.nauticAISWaterContext({lat:48.85,lon:2.3})>100);
 // Palette changes recreate the same vector engine, retaining the current
 // geographic camera and reattaching all chart overlays on load.
 const oldView={center:{lat:47.2,lng:-1.5},zoom:11,bearing:43,pitch:55};let startedView=null,detached=false,removed=false;
 const oldVector={getCenter:()=>oldView.center,getZoom:()=>oldView.zoom,getBearing:()=>oldView.bearing,getPitch:()=>oldView.pitch,remove:()=>{removed=true},getLayer:()=>null};
 const styleTest={chartPack:null,vectorLocal:false,localNotice:{hidden:true},vectorSatellite:false,chartProjection:()=>styleTest.options.mapProjection,globeOverviewPending:false,startupGlobe:false,applyGlobe(){},syncGlobeOverlays(){},options:{},vector:oldVector,vectorPalette:'liberty',palette:v=>['liberty','bright','positron','dark','fiord'].includes(v)?v:'liberty',lastQuery:0,signButton:{},signs:[],navigationMapEngine:v=>v,request:0,failed:false,active:true,host:{style:{}},$:()=>({style:{}}),window:{nauticWaterOnly:{detach:m=>{assert.equal(m,oldVector);detached=true}}},start:view=>{startedView=view},lastCamera:null,lastRender:'',renderWorks(){},paintWalkRoute(){},paintFerryRoutes(){}};
 styleTest.flightHighProjection=false;vm.createContext(styleTest);vm.runInContext(s.slice(s.indexOf(' function desiredChartPalette('),s.indexOf(' function flushDeferredPalette(')),styleTest);vm.runInContext(s.slice(s.indexOf(' function signsEnabled()'),s.indexOf(' function mapWorks()')),styleTest);vm.runInContext(s.slice(s.indexOf(' function settings(next,preferOnline=false)'),s.indexOf(' window.nauticApplyNavigation=settings;')),styleTest);
 styleTest.settings({mapEngine:'vector',mapPalette:'liberty'});assert.equal(startedView,null,'unchanged palette does not reload the map');
 styleTest.window.nauticDayNightMode=()=> 'auto';oldView.zoom=2;
 styleTest.settings({mapEngine:'vector',mapProjection:'globe',mapPalette:'dark'});
 assert.equal(startedView,null,'global solar mask handles night: no style reload');
 styleTest.vectorPalette='dark';styleTest.settings({mapEngine:'vector',mapProjection:'globe',mapPalette:'liberty'});
 assert.equal(startedView,null,'an existing dark detail map does not rebuild for the colored local globe');
 styleTest.vectorPalette='liberty';styleTest.options.mapPalette='dark';
 styleTest.window.nauticDayNightMode=()=> 'dark';
 assert.equal(styleTest.desiredChartPalette(), 'dark','manual palette remains available');
 oldView.zoom=11;delete styleTest.window.nauticDayNightMode;

 styleTest.pendingStart=styleTest.request||1;styleTest.request=styleTest.pendingStart;styleTest.settings({mapEngine:'vector',mapPalette:'dark'});assert.equal(startedView,null,'palette arriving while installing layers cannot replace the map');styleTest.pendingStart=0;styleTest.paletteDeferred=false;
 styleTest.chartFlightActive=true;styleTest.paletteDeferred=false;styleTest.settings({mapEngine:'vector',mapPalette:'dark'});assert.equal(startedView,null);assert.equal(styleTest.paletteDeferred,true);styleTest.chartFlightActive=false;styleTest.settings({mapEngine:'vector',mapPalette:'dark'});assert.ok(detached&&removed);assert.equal(startedView.center,oldView.center);assert.equal(startedView.zoom,11);assert.equal(startedView.bearing,43);assert.equal(startedView.pitch,55);
 styleTest.vector=oldVector;styleTest.vectorPalette='liberty';styleTest.vectorSatellite=false;startedView=null;styleTest.settings({mapEngine:'vector',mapPalette:'liberty',mapSatellite:true});assert.equal(startedView.zoom,11);assert.equal(startedView.pitch,55);
 // A local fallback with an unchanged palette must not trap an explicit
 // Internet choice, nor cause an automatic restart for ordinary settings.
 styleTest.vector=oldVector;styleTest.vectorLocal=true;styleTest.vectorPalette='liberty';styleTest.vectorSatellite=false;styleTest.active=true;let retried=null,resumeCount=0;
 Object.assign(styleTest,{diagnostic:{resumeNetwork:()=>resumeCount++},chartView:()=>oldView,cancelStartupFlight(){},cancelChartFlight(){},switchTo:(view,local,forceOnline)=>{retried={view,local,forceOnline};}});
 styleTest.settings({mapEngine:'vector',mapPalette:'liberty'});assert.equal(retried,null);
 styleTest.settings({mapEngine:'vector',mapPalette:'liberty'},true);assert.equal(resumeCount,1);assert.equal(retried.view,oldView);assert.equal(retried.local,false);assert.equal(retried.forceOnline,true);
 styleTest.chartPack={id:'offline'};styleTest.vectorLocal=false;retried=null;
 styleTest.settings({mapEngine:'vector',mapPalette:'liberty'},true);assert.equal(styleTest.chartPack,null);assert.equal(retried.forceOnline,true);
 assert.ok(s.includes("style='https://tiles.openfreemap.org/styles/'+vectorPalette"));
 const projectionCalls=[],globeEngine={getProjection:()=>({type:projectionCalls.at(-1)||'mercator'}),setProjection:p=>projectionCalls.push(p.type),stop(){},easeTo:o=>{globeEngine.camera=o;}};
 const projectionTest={chartPack:null,active:true,vector:globeEngine,window:{addEventListener(){}},wrap:{addEventListener(){}},clearTimeout(){}};
 vm.createContext(projectionTest);vm.runInContext(s.slice(s.indexOf(' let globeOverviewPending'),s.indexOf(' function library()')),projectionTest);
 assert.equal(projectionTest.window.nauticShowGlobe(),true);assert.equal(projectionCalls.at(-1),'globe');assert.equal(globeEngine.camera.zoom,1.55);assert.equal(projectionTest.window.nauticMapFreePan,true);
 const flightStages=[],orbitFlags=[];let flightCamera={center:[151,-34],zoom:14,pitch:70,bearing:0},end,flightProjection='globe';
 const flightEngine={getCenter:()=>({lng:flightCamera.center[0],lat:flightCamera.center[1]}),getZoom:()=>flightCamera.zoom,getPitch:()=>flightCamera.pitch,getBearing:()=>flightCamera.bearing,getProjection:()=>({type:flightProjection}),setProjection:p=>{flightProjection=p.type;flightCamera={...flightCamera,pitch:0};},jumpTo:o=>{flightCamera={...flightCamera,...o};},once:(name,fn)=>end=fn,stop(){},easeTo:o=>{flightStages.push(o);orbitFlags.push(projectionTest.window.nauticOrbitVisible);flightCamera=o;const done=end;end=null;done?.();}};
 projectionTest.vector=flightEngine;projectionTest.options={mapProjection:'globe'};projectionTest.chartFlightActive=false;let arrived=false;let raceDepartures=0;projectionTest.window.nauticLeaveRaceForTravel=()=>raceDepartures++;
 assert.equal(projectionTest.flyChartTo({center:[-1,47],zoom:16,pitch:70,bearing:12,padding:{top:0,bottom:0,left:0,right:0}},()=>arrived=true),true);
 assert.equal(flightStages.length,1);assert.equal(flightStages[0].zoom,16);assert.equal(flightStages[0].pitch,70);assert.ok(arrived);assert.equal(raceDepartures,1);projectionTest.flyChartTo({center:[-1,47],zoom:16,pitch:70,bearing:12,padding:{top:0,bottom:0,left:0,right:0}},null,false,true);assert.equal(raceDepartures,1,'race fleet and individual race flights retain the fleet');
 projectionTest.options={mapProjection:'mercator'};projectionTest.flyChartTo({center:[-2,47],zoom:16,pitch:35,bearing:12,padding:{top:0,bottom:0,left:0,right:0}},null,false,true);assert.equal(flightProjection,'mercator');assert.equal(flightCamera.pitch,35,'projection reset cannot flatten the final race landing');
 // Even explicitly requested globe flights cannot take off for a nearby race.
 const nearStart=flightStages.length;projectionTest.flyChartTo({center:[-1,47],zoom:16,pitch:35,bearing:12,padding:{top:0,bottom:0,left:0,right:0}},null,true,true);
 assert.equal(flightStages.length,nearStart+1);assert.equal(flightStages.at(-1).zoom,16);
 // The orbit waits for the destination palette; four consecutive quarters,
 // keeping centre, pitch and zoom constant, are a full 360° turn.
 projectionTest.options.mapPalette='dark';projectionTest.palette=v=>v;projectionTest.vectorPalette='liberty';projectionTest.window.NauticRace={active:()=>true};let queued;
 projectionTest.setTimeout=fn=>{queued=fn;return 5;};const beforeOrbit=flightStages.length;projectionTest.queueRaceOrbit();queued();assert.equal(flightStages.length,beforeOrbit,'no orbit on the old palette');
 projectionTest.vectorPalette='dark';const initialBearing=flightCamera.bearing;queued();assert.equal(flightStages.length,beforeOrbit+4);assert.deepEqual(flightStages.slice(-4).map(x=>x.bearing),[initialBearing+90,initialBearing+180,initialBearing+270,initialBearing+360]);assert.ok(flightStages.slice(-4).every(x=>x.zoom===16&&x.pitch===35));
 projectionTest.queueRaceOrbit();projectionTest.cancelChartFlight();queued();assert.equal(flightStages.length,beforeOrbit+4,'human cancellation prevents queued orbit');
 // Independent rotation is available outside races and retains the camera.
 delete projectionTest.window.NauticRace;const manualStart=flightStages.length;const manualBearing=flightCamera.bearing;
 assert.equal(projectionTest.window.nauticRotateChart(),true);
 assert.equal(flightStages.length,manualStart+4);assert.ok(orbitFlags.slice(-4).every(Boolean),'1065 keeps boats visible throughout the four quarters');assert.equal(projectionTest.window.nauticOrbitVisible,false,'normal rendering resumes after the orbit');
 assert.deepEqual(flightStages.slice(-4).map(x=>x.bearing),[manualBearing+90,manualBearing+180,manualBearing+270,manualBearing+360]);
 assert.ok(flightStages.slice(-4).every(x=>x.zoom===16&&x.pitch===35));
 // A day/night style replacement occurs at globe altitude before descent.
 let changedHigh=false,arrivedAfter=false;
 projectionTest.window.nauticRefreshDayNightAtLocation=point=>{changedHigh=flightCamera.zoom===1.55&&flightCamera.pitch===0;assert.equal(point.lat,-34);projectionTest.options.mapPalette='liberty';projectionTest.active=false;};
 projectionTest.flyChartTo({center:[151,-34],zoom:9,pitch:78,bearing:0,padding:{top:0,bottom:0,left:0,right:0}},()=>arrivedAfter=true,true,true);
 assert.ok(changedHigh);assert.equal(arrivedAfter,false);assert.equal(vm.runInContext('chartProjection()',projectionTest),'globe');assert.equal(flightCamera.pitch,0);
 projectionTest.active=true;projectionTest.vector={...flightEngine};projectionTest.vectorPalette='liberty';queued();assert.equal(flightCamera.pitch,78);assert.equal(flightCamera.zoom,9);assert.ok(arrivedAfter);assert.equal(flightProjection,'mercator');delete projectionTest.window.nauticRefreshDayNightAtLocation;
 // Cross the solar boundary visually, but replace the style only once above the destination.
 projectionTest.window.nauticPaletteForLocation=p=>p.lon<0?'liberty':'dark';
 const boundary=projectionTest.flightSolarCrossing({lat:0,lon:-20},{lat:0,lon:20});assert.ok(boundary.lon>0&&boundary.lon<1);
 assert.equal(projectionTest.flightSolarCrossing({lat:0,lon:10},{lat:0,lon:20}),null);
 const switches=[];flightCamera={center:[-20,0],zoom:1.55,pitch:0,bearing:0};
 projectionTest.window.nauticRefreshDayNightAtLocation=p=>{switches.push({lon:p.lon,zoom:flightCamera.zoom,pitch:flightCamera.pitch});};
 projectionTest.flyChartTo({center:[20,0],zoom:9,pitch:78,bearing:0,padding:{top:0,bottom:0,left:0,right:0}},null,true,true);
 assert.equal(switches.length,1);assert.equal(switches[0].lon,20);assert.ok(switches.every(p=>p.zoom===1.55&&p.pitch===0));assert.equal(flightCamera.pitch,78);
 delete projectionTest.window.nauticRefreshDayNightAtLocation;delete projectionTest.window.nauticPaletteForLocation;
 // Button 54 travels from Hobart to GPS via the globe even though the race
 // context was already closed. No race orbit or race-specific landing state.
 flightCamera={center:[147.34,-42.89],zoom:9,pitch:78,bearing:0};
 projectionTest.options.mapProjection='globe';projectionTest.window.nauticRefreshDayNightAtLocation=()=>{};
 const beforeReturn=flightStages.length;let returned=false;
 assert.equal(projectionTest.flyChartTo({center:[2.75,47.59],zoom:16,pitch:65,bearing:12,padding:{top:0,bottom:0,left:0,right:0}},()=>returned=true,false,false,false,true),true);
 assert.ok(returned,'animated return completes');assert.ok(flightStages.slice(beforeReturn).some(p=>p.zoom===1.55&&p.pitch===0));assert.equal(flightCamera.zoom,16);assert.equal(flightCamera.pitch,65);assert.ok(Math.abs(flightCamera.center[0]-2.75)<.0001);
 delete projectionTest.window.nauticRefreshDayNightAtLocation;

 // A renderer may never issue moveend after a style or projection change.
 // The return watchdog lands once; a cancelled flight must remain cancelled.
 let recovered=false;
 const realEase=projectionTest.vector.easeTo;projectionTest.vector.easeTo=o=>{flightStages.push(o);};
 assert.equal(projectionTest.flyChartTo({center:[2.76,47.6],zoom:18,pitch:65,bearing:12,padding:{top:0,bottom:0,left:0,right:0}},()=>recovered=true,false,false,false,true),true);
 assert.equal(recovered,false);queued();assert.equal(recovered,true);assert.equal(flightCamera.zoom,18);assert.equal(flightCamera.center[0],2.76);
 projectionTest.vector.easeTo=realEase;



 // Official finish marker: one map anchor, symbolic podium and expandable
 // list. No vessel/AIS marker is created for a result.
 {
  const anchors=[],finishers=[{name:'One',rank:1},{name:'Two',rank:2},{name:'Three',rank:3},{name:'Four',rank:4}];
  let isRace=true;class Marker{constructor(o){this.element=o.element;anchors.push(this);}setLngLat(p){this.coords=p;return this;}addTo(v){return this;}remove(){this.removed=true;}}
  const finCtx={document:dom.window.document,active:true,vector:{},map:null,options:{mapEngine:'vector'},navigationMapEngine:s=>s,maplibregl:{Marker},window:{NauticRace:{active:()=>isRace,finishPoint:()=>({lat:-42.89,lon:147.34}),finishers:()=>finishers,title:'Sydney–Hobart'}}};
  vm.createContext(finCtx);vm.runInContext(s.slice(s.indexOf(' let raceFinishMarker='),s.indexOf(" const raceTitleId=")),finCtx);
  finCtx.syncRaceFinish();assert.equal(anchors.length,1);assert.deepEqual(Array.from(anchors[0].coords),[147.34,-42.89]);
  const elt=anchors[0].element;assert.match(elt.textContent,/4 · Arrivés · classement officiel/);assert.match(elt.textContent,/One/);assert.doesNotMatch(elt.textContent,/Four/);
  elt.querySelector('button').click();assert.match(elt.querySelector('.nautic-race-finish-list').textContent,/Four/);
  finCtx.syncRaceFinish();assert.equal(anchors.length,1,'no new DOM on camera movement');isRace=false;finCtx.syncRaceFinish();assert.ok(anchors[0].removed);
 }
 // The old globe survives style replacement as one bitmap. No blank
 // canvas is exposed; after the destination is ready it crossfades.
 const frameClasses=new Set(),animations=[];let copied=false,removedFrame=false,captureDone=false,fadeDone=false;
 const animate=(frames,opts)=>{animations.push({frames,opts});return {cancel(){}}};
 const oldCanvas={width:400,height:600,animate},frameNode={style:{},setAttribute(){},getContext:()=>({drawImage:c=>{assert.equal(c,oldCanvas);copied=true;}}),animate,remove(){removedFrame=true;}};
 projectionTest.host={classList:{add:x=>frameClasses.add(x),remove:x=>frameClasses.delete(x)},appendChild:n=>assert.equal(n,frameNode)};
 projectionTest.document={createElement:()=>frameNode};projectionTest.window.getComputedStyle=()=>({opacity:'.45',filter:'none'});
 const captureEngine={getCanvas:()=>oldCanvas,once:(name,fn)=>{assert.equal(name,'render');end=fn;},off(){},triggerRepaint(){const f=end;end=null;f();}};
 projectionTest.capturePaletteFrame(captureEngine,()=>true,()=>captureDone=true);
 assert.ok(copied&&captureDone&&frameClasses.has('nautic-palette-dissolve'));assert.equal(removedFrame,false);
 projectionTest.dissolvePaletteFrame(captureEngine,()=>fadeDone=true);
 assert.equal(frameClasses.size,0);assert.equal(animations.length,2);assert.equal(fadeDone,false);assert.equal(removedFrame,false);
 queued();assert.ok(fadeDone&&removedFrame);
 delete projectionTest.host;delete projectionTest.document;delete projectionTest.window.getComputedStyle;
 // Sky clipping follows the pitched surface and its translated optical centre.
 const horizonEngine={getPitch:()=>78,getProjection:()=>({type:'mercator'}),getPadding:()=>({top:140,bottom:0})};
 assert.equal(context.aisShipOnSurface(horizonEngine,{x:200,y:90},600),false);
 assert.equal(context.aisShipOnSurface(horizonEngine,{x:200,y:400},600),true);
 horizonEngine.transform={isPointOnMapSurface:()=>false};assert.equal(context.aisShipOnSurface(horizonEngine,{x:200,y:400},600),false);
 projectionTest.window.nauticDayNightMode=()=> 'liberty';projectionTest.options.globeNight=true;assert.equal(projectionTest.solarNightConfig(globeEngine).enabled,false,'forced day must not have a night mask');projectionTest.window.nauticDayNightMode=()=> 'auto';assert.equal(projectionTest.solarNightConfig(globeEngine).enabled,globeEngine.getProjection().type==='globe');delete projectionTest.window.nauticDayNightMode;projectionTest.window.NauticScene3D={satelliteLighting:()=>({time:Date.parse('2026-12-27T00:00:00Z'),mode:'manual',darkness:75})};assert.equal(projectionTest.solarNightConfig(globeEngine).time,Date.parse('2026-12-27T00:00:00Z'));assert.equal(projectionTest.solarNightConfig(globeEngine).strength,.75);projectionTest.window.NauticScene3D.satelliteLighting=()=>({mode:'day',darkness:75});assert.equal(projectionTest.solarNightConfig(globeEngine).enabled,false);delete projectionTest.window.NauticScene3D;
 const night=projectionTest.solarNightGeo(Date.parse('2026-12-27T12:00:00Z'));assert.ok(night.features.length>10);const shadow=night.features.flatMap(f=>f.geometry.coordinates.flat());assert.ok(shadow.every(([x,y])=>Math.abs(x)<=180&&Math.abs(y)<=85.052));const noon=night.features.find(f=>f.geometry.coordinates[0][0][0]===0);assert.ok(noon.geometry.coordinates[0].every(p=>p[1]>50),'winter noon at Greenwich: northern polar night only');assert.equal(projectionTest.gridGeo().features.length,68);assert.equal(projectionTest.applyGlobe(globeEngine,'mercator'),true);assert.equal(projectionCalls.at(-1),'mercator');

 // Geographically distant vessels can project into exactly the same horizon
 // pixels; hide by chart scale, retain the cached record and restore on pan.
 const C=context.window.NauticAISCore,near={lat:48.85,lon:2.3},remote={lat:48.85,lon:3.0};
 assert.ok(!C.chartDisplay(remote,near,18,430).visible);assert.ok(C.chartDisplay(remote,remote,18,430).visible);
 const middle={lat:48.85,lon:2.312};assert.equal(C.chartDisplay(middle,near,18,430).maxSpan,C.chartDisplay(middle,near,12,430).maxSpan,"zoom changes visibility, not screen size cap");
 assert.ok(C.chartDisplay(middle,near,12,430).limit>C.chartDisplay(middle,near,18,430).limit);
 camera.zoom=18;const far={...p,...remote,id:'227123999'},farGeo={type:'FeatureCollection',features:[{geometry:{type:'LineString',coordinates:[[3,48.85],[3.001,48.85]]},properties:{mmsi:far.id,color:'#e04a23'}}]};
 context.window.nauticVectorAIS(farGeo,[far]);const farMarker=markers.at(-1);assert.equal(farMarker.el.style.visibility,'hidden');assert.equal(overlay.children.length,0);
 const realBounds=context.vector.getBounds;context.vector.getBounds=()=>({contains:()=>true});events.get('move')();assert.equal(farMarker.el.style.visibility,'','a vessel actually in the visible footprint survives the old radius cutoff');context.vector.getBounds=realBounds;context.vector.getCenter=()=>({lng:remote.lon,lat:remote.lat});events.get('move')();assert.equal(farMarker.el.style.visibility,'','remote vessel visible again when exploring its own location');
 // Large-radius overview uses a separate, display-only vector layer.
 const overviewSources=new Map([['nautic-works',{}]]),overviewLayers=new Map(),filters=[],visibility={};
 Object.assign(context.vector,{getSource:id=>overviewSources.get(id),getLayer:id=>overviewLayers.get(id),addSource:(id,source)=>overviewSources.set(id,{...source,setData(data){this.data=data}}),addLayer:layer=>overviewLayers.set(layer.id,layer),setFilter:(id,filter)=>filters.push(filter),setLayoutProperty:(id,key,v)=>{if(key==='visibility')visibility[id]=v;},removeLayer:id=>overviewLayers.delete(id),removeSource:id=>overviewSources.delete(id)});
 const overview=context.window.nauticAISOverview,area={world:true,gps:{...near,radius:15},remote:{lat:15,lon:-61,radius:500},ids:['227123456']};
 assert.equal(overview(area),true);assert.equal(visibility['nautic-ais-focus-zones-line'],'none');context.vector.getCenter=()=>({lat:near.lat,lng:near.lon});overview(area);assert.equal(visibility['nautic-ais-focus-zones-line'],'visible');assert.match(overviewSources.get('nautic-ais-overview').url,/vessels\/tiles.json/);
 assert.equal(overviewLayers.get('nautic-ais-overview').type,'circle');assert.equal(filters.at(-1)[1][2][1][0],'227123456');
 const zones=overviewSources.get('nautic-ais-focus-zones').data;assert.equal(zones.features.length,3);assert.ok(Math.abs(C.distance(area.remote,{lat:zones.features[1].geometry.coordinates[0][1],lon:zones.features[1].geometry.coordinates[0][0]})-500000)<1);
 overview(area);assert.equal(filters.length,1,'unchanged IDs do not reload the tile filter');
 overview({...area,ids:[]});assert.equal(filters.at(-1),null);
 overview({...area,overviewRadius:10000});assert.equal(filters.at(-1)[0],'all');assert.equal(filters.at(-1)[2][0],'any');assert.equal(filters.at(-1)[2][1][2],10000000);assert.equal(filters.at(-1)[2][2][2],10000000);
 const overviewRings=overviewSources.get('nautic-ais-focus-zones').data.features.filter(f=>f.properties.kind.endsWith('-overview'));assert.equal(overviewRings.length,2);
 for(const ring of overviewRings){const center=ring.properties.kind.startsWith('gps')?area.gps:area.remote;for(const [lon,lat] of ring.geometry.coordinates)assert.ok(Math.abs(C.distance(center,{lat,lon})-10000000)<1,'overview ring is geodesic to 10000 km');}
 overview({...area,overviewRadius:1000});const resized=overviewSources.get('nautic-ais-focus-zones').data.features.find(f=>f.properties.kind==='gps-overview');assert.ok(Math.abs(C.distance(area.gps,{lat:resized.geometry.coordinates[0][1],lon:resized.geometry.coordinates[0][0]})-1000000)<1,'changing only overview radius redraws the ring');

 overview(null);assert.ok(!overviewSources.has('nautic-ais-overview')&&!overviewLayers.has('nautic-ais-overview'));
 // The explicit "Point distant" control is now the sole way to select a focus.
 assert.ok(!s.includes('bindAISFocusHold'));
 // Failure of the overview provider must not swallow the GPS and distant circles.
 const addSource=context.vector.addSource;context.vector.addSource=(id,source)=>{if(id==='nautic-ais-overview')throw Error('offline');return addSource(id,source);};
 assert.equal(overview(area),false);assert.equal(overviewSources.get('nautic-ais-focus-zones').data.features.length,3);
 const warning={...area.gps,radius:5};overview({...area,warning});const ring=overviewSources.get('nautic-ais-focus-zones').data.features.find(f=>f.properties.kind==='warning');assert.ok(ring);const [lon,lat]=ring.geometry.coordinates[0];assert.ok(Math.abs(C.distance(warning,{lat,lon})-5000)<1);
 context.vector.addSource=addSource;assert.equal(overview(area),true);overview(null);
 // Programmed takeoff lands at roughly 1000 km wide, then explicit camera landing.
 const calls=[];context.wrap=host;context.mapPitch=70;context.localStorage={getItem:()=>null};context.vector.getCenter=()=>({lat:42,lng:-83});context.vector.getZoom=()=>4;context.vector.getStyle=()=>({layers:[]});context.vector.stop=()=>{};context.vector.easeTo=o=>calls.push(o);context.vector.flyTo=o=>calls.push(o);context.vector.once=()=>{};context.vector.off=()=>{};context.window.nauticAnimationSpeed=()=>1;context.setTimeout=()=>0;context.clearTimeout=()=>{};
 context.flyChartTo=o=>{calls.push(o);return true;};context.cancelStartupFlight=()=>{};context.cancelChartFlight=()=>{};context.cameraFlightEpoch=0;context.chartFlightActive=false;context.flushDeferredPalette=()=>{};context.guardTileMotion=(e,v,launch)=>launch(fn=>fn?.());
 vm.runInContext(s.slice(s.indexOf(' function lightFlight('),s.indexOf(' window.nauticMapZoomBy=')),context);
 assert.equal(context.window.nauticAISTakeoff(),true);assert.equal(calls[0].pitch,0);assert.ok(calls[0].zoom<7);
 assert.equal(context.window.nauticAISLand({lat:15,lon:-61}),true);assert.equal(calls[1].zoom,13);assert.equal(calls[1].pitch,70);assert.equal(calls[1].center[0],-61);
 // Race landing directly uses the low, approximately 60 km wide view.
 context.startupGlobe=false;context.chartDistance=C.distance;
 assert.equal(context.window.nauticFitRaceFleet([{lat:42,lon:-83},{lat:42.05,lon:-83.05}]),true);
 assert.equal(calls.at(-1).pitch,78);assert.ok(calls.at(-1).padding.top>calls.at(-1).padding.bottom);assert.ok(calls.at(-1).zoom>8&&calls.at(-1).zoom<10);context.chartDistance=()=>0;assert.equal(context.window.nauticAISLand80(),true);assert.equal(calls.at(-1).pitch,80);
 context.window.NauticRace={active:()=>true,rows:()=>[{lat:42.1,lon:-83.1,raceVisible:true}]};assert.equal(context.window.nauticAISLand80(),true);assert.equal(calls.at(-1).zoom,9);assert.equal(calls.at(-1).center[0],-83.1);assert.equal(calls.at(-1).pitch,80);
 context.cameraFlightEpoch=0;context.chartFlightActive=false;context.window.nauticMapFreePan=true;context.vector.getZoom=()=>9.25;camera.pitch=80;assert.equal(context.window.nauticFlattenChart(),true);assert.equal(calls.at(-1).zoom,9.25);assert.equal(calls.at(-1).pitch,0);assert.equal(calls.at(-1).center[0],-83);camera.pitch=0;context.applyGlobe=()=>true;assert.equal(context.window.nauticFlattenChart(),true);assert.equal(calls.at(-1).pitch,80);assert.equal(calls.at(-1).zoom,9.25);assert.equal(calls.at(-1).center[0],-83);
 // Orbit only after the low view is reached; no further landing or camera jump.
 let raceFinish,afterOrbit,landedCount=0;const savedPaint=context.paintAISMarkers;context.flyChartTo=(o,fn,force,race,local)=>{calls.push({...o,local});raceFinish=fn;return true;};context.paintAISMarkers=()=>{};context.queueRaceOrbit=fn=>{afterOrbit=fn;};
 context.chartDistance=C.distance;context.window.NauticRace={active:()=>true};
 const beforeLanding=calls.length;
 assert.equal(context.window.nauticFitRaceFleet([{lat:42,lon:-83},{lat:42.05,lon:-83.05},{lat:43,lon:-84}],{lat:42,lon:-83},()=>landedCount++),true);
 assert.equal(calls.at(-1).pitch,78);assert.ok(Math.abs(calls.at(-1).center[0]+83.025)<1e-8);assert.ok(Math.abs(calls.at(-1).center[1]-42.025)<1e-8);
 raceFinish();assert.equal(landedCount,0);assert.equal(calls.length,beforeLanding+1);afterOrbit();assert.equal(landedCount,1);assert.equal(calls.length,beforeLanding+1);context.paintAISMarkers=savedPaint;
 // Three nearly coincident leaders: real coordinates are unchanged, cards
 // remain below the title and do not overlap one another.
 Object.defineProperty(host,'clientWidth',{value:430});Object.defineProperty(host,'clientHeight',{value:600});
 context.vector.getCenter=()=>({lat:48.85,lng:2.3});context.vector.getZoom=()=>10;context.vector.getBounds=()=>({contains:()=>true});context.vector.project=()=>({x:215,y:330});
 const dismissed=new Set();context.window.NauticRace={leaderCards:()=>true,leaderDismissed:id=>dismissed.has(id),dismissLeader:id=>dismissed.add(id)};
 const cluster=[1,2,3].map(rank=>({...directional,id:'leader'+rank,raceSailboat:true,estimatedRank:rank,raceLeader:'≈'+rank+' Boat',label:rank+'°\nBoat '+rank+'\n12 × 4 m'}));
 assert.equal(context.window.nauticVectorAIS({features:[]},cluster),true);
 camera.pitch=80;context.vector.getBounds=()=>({contains:()=>false});events.get('move')();assert.ok(markers.slice(-3).every(m=>m.el.style.visibility!=='hidden'),'steep race markers use the visible screen, not horizon-distorted bounds');context.vector.project=()=>({x:215,y:20});events.get('move')();assert.ok(markers.slice(-3).every(m=>m.el.style.visibility==='hidden'),'all three hulls and their cards vanish above the horizon');context.vector.project=()=>({x:215,y:330});events.get('move')();assert.ok(markers.slice(-3).every(m=>m.el.style.visibility!=='hidden'),'same stored boats reappear once on the visible surface');camera.pitch=48;context.vector.getBounds=()=>({contains:()=>true});events.get('move')();
 const boxes=markers.slice(-3).map(m=>{const el=m.el,l=el.querySelector('.nautic-race-leader');assert.ok(l&&l.style.visibility!=='hidden');return {x:215-parseFloat(el.style.width)/2+parseFloat(l.style.left),y:330-parseFloat(el.style.height)/2+parseFloat(l.style.top),w:parseFloat(l.style.width),h:parseFloat(l.style.maxHeight)};});
 for(let i=0;i<boxes.length;i++){assert.ok(boxes[i].y>=204);for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);}}
 const clicked=markers.slice(-3)[0].el;clicked.querySelector('.nautic-race-leader').click();assert.ok(dismissed.has('leader1'));events.get('move')();assert.equal(clicked.querySelector('.nautic-race-leader'),null);
 console.log('PASS vector silhouettes, stable markers, SVG trail contrast, camera/tilt reprojection, map replacement and chart-only transparency');
}finally{dom.window.close()}

const titleSource=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');assert.ok(titleSource.indexOf('installRaceTitle(vector)')<titleSource.indexOf("vector.addSource('nautic-race-course'"));assert.ok(titleSource.includes("top:25%;transform:translate(-50%,-50%)"));
