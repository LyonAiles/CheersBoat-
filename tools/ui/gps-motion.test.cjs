const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),C=require('../../app/src/main/assets/nautic-ais-core.js');
const app=fs.readFileSync('app/src/main/assets/app.js','utf8'),ctx={distanceM:C.distance};vm.createContext(ctx);
vm.runInContext(app.slice(app.indexOf('function gpsMovementConsistent('),app.indexOf('function onPos(result)')),ctx);
const fix=(metres,t,speed)=>({lat:48.85+metres/111195,lon:2.3,t,speed,acc:5});
for(const kmh of [5,30,120,300])for(const dt of [1,2,5]){
 const v=kmh/3.6,a=fix(0,0,v),b=fix(v*dt,dt*1000,v),c=fix(v*dt*2,dt*2000,v);
 assert.equal(ctx.gpsMovementConsistent(a,b,c,5),true,`${kmh} km/h at ${dt}s cadence must update`);
 b.speed=c.speed=null;assert.equal(ctx.gpsMovementConsistent(a,b,c,5),true,'derive missing speed from preceding movement');
}
assert.equal(ctx.gpsMovementConsistent(fix(0,0,2),fix(10,1000,2),fix(2000,2000,2),5),false,'isolated jump rejected');
assert.equal(ctx.gpsMovementConsistent(fix(0,0,2),fix(10,1000,2),fix(12,32000,2),5),false,'stale candidate cannot confirm');
assert.equal(ctx.gpsMovementConsistent(fix(0,0,2),null,fix(12,2000,2),5),false);
assert.ok(app.includes('if(gpsMovementConsistent(stableFix,movingCandidate,p,uncertainty))movementConfirm++'));
assert.equal(ctx.gpsDisplaySpeed(18.8,0,50000,15),0,'GPS speed alone never starts the gauge');
assert.equal(ctx.gpsDisplaySpeed(18.8,50000,50500,15),18.8,'confirmed movement shows speed');
assert.equal(ctx.gpsDisplaySpeed(18.8,50000,70000,15),0,'stale position movement cannot leave spurious speed visible');
assert.equal(ctx.gpsDisplaySpeed(3,50000,66000,10),3,'slow genuine navigation retained between confirmed movements');
assert.equal(ctx.gpsDisplaySpeed(null,50000,50500,15),null,'missing or unreliable GPS speed remains unknown');
console.log('PASS boat/train GPS confirmation at 5–300 km/h and 1–5s cadence, missing speed, jump and stale filters');

vm.runInContext(app.slice(app.indexOf('function rad('),app.indexOf('function rad(')+app.slice(app.indexOf('function rad(')).indexOf('\n')),ctx);
Object.assign(ctx,{targetHeading:0,heading:0,headingCandidate:null});
vm.runInContext(app.slice(app.indexOf('function angleDifference('),app.indexOf('const gpsRefreshSteps=')),ctx);
const north=(m,t,v=2,head=0,acc=6)=>({...fix(m,t,v),head,acc});
const anchor=north(0,0),one=north(2,1000),two=north(4,2000);
assert.equal(ctx.gpsCourseForFix(two,one,anchor,false),0,'accurate moving fixes turn before 8 m position deadband');
assert.equal(ctx.gpsCourseForFix(north(4,2000,0,180),one,anchor,false),null,'stationary speed ignores GPS heading');
assert.equal(ctx.gpsCourseForFix(north(4,2000,2,180),one,anchor,false),null,'inconsistent course ignored');
assert.equal(ctx.gpsCourseForFix(north(4,2000,2,0,35),one,anchor,false),null,'poor accuracy ignored');
assert.equal(ctx.gpsCourseForFix(north(4000,2000),one,anchor,false),null,'GPS jump ignored');
assert.equal(ctx.gpsCourseForFix(north(4,20000),one,anchor,false),null,'old pair ignored');
ctx.updateCourse(90,1000);assert.equal(ctx.targetHeading,0,'isolated turn remains rejected');
ctx.updateCourse(92,2000);assert.equal(ctx.targetHeading,92,'confirmed turn targets new heading immediately');
ctx.updateCourse(112,3000);assert.equal(ctx.targetHeading,108,'smaller turns lightly smoothed');
ctx.targetHeading=350;ctx.updateCourse(10,4000);assert.equal(ctx.targetHeading,6,'short path across north');
assert.match(app,/Math.max\(40,Math.min\(105,Math.abs\(difference\)\*3\)\)\*dt/);
console.log('PASS early reliable GPS course, stop/jump/accuracy guards and confirmed rapid turns');

// Direction is inferred only from validated displacement legs; no stationary jitter or distant saved fix.
const rows=[];
Object.assign(ctx,{localStorage:{setItem:(k,v)=>rows.push(JSON.parse(v))}});
const now=Date.now(),a=north(0,now-30000,2),b=north(20,now-20000,2),c=north(40,now-10000,2);
ctx.rememberNavigationLeg(a,b);ctx.rememberNavigationLeg(b,c);
assert.ok(Math.abs(ctx.navigationEstimatedCourse(c,now))<1e-6,'northward trajectory maintained when stopped');
const before=rows.length;ctx.rememberNavigationLeg(c,north(50,now,0));assert.equal(rows.length,before,'stationary position must not alter history');
assert.equal(ctx.navigationEstimatedCourse({...c,lat:c.lat+.01},now),null,'no remote stale course');
assert.equal(ctx.navigationEstimatedCourse(c,now+86400001),null,'expired course not assumed');
const east={...c,lon:c.lon+.0003,t:now,speed:2};ctx.rememberNavigationLeg(c,east);assert.ok(Math.abs(ctx.navigationEstimatedCourse(east,now)-90)<2,'latest turn is not averaged with former course');
console.log('PASS remembered displacement course, stationary rejection, recent turn and stale/location guards');

const mapMoves=[],events=[];const actual=east;
Object.assign(ctx,{latest:{...actual,t:Date.now(),speed:0},stableFix:actual,targetHeading:180,speed:0,userMapRotation:47,manualRotationUntil:99,rotationGesture:{},headingCandidate:{},mapPositioned:false,gpsFollowTarget:null,smoothCenter:null,
 window:{nauticResumeMapFollow:()=>events.push('follow'),nauticResetVectorView:(p,z)=>events.push(['vector',p.lat,z]),nauticRecenterZoom:z=>events.push(z)},map:{stop(){events.push('stop');},setView:(p,z)=>mapMoves.push([p,z])},rotateMap:()=>events.push('rotate'),refreshDisplayGps:()=>events.push('display'),$:()=>({}),weatherReadout:(id,s)=>events.push(s)});
 assert.equal(ctx.resumeNavigationAtGps(),true);assert.equal(ctx.userMapRotation,0);assert.equal(mapMoves[0][1],19);assert.equal(ctx.navigationCloseZoom(),19);assert.equal(ctx.navigationRecenterZoom(1.55,true),19);assert.equal(ctx.navigationRecenterZoom(19,false),19);assert.equal(ctx.navigationRecenterZoom(19,true),11);assert.equal(ctx.navigationRecenterZoom(11,true),19);assert.ok(Math.abs(ctx.targetHeading-90)<2);assert.ok(Math.abs(ctx.heading-90)<2);assert.equal(ctx.window.nauticMapFreePan,false);assert.ok(events.includes('follow'));
 ctx.window.nauticAnimatedRecenter=()=>{throw Error('1045 must not animate');};ctx.window.nauticCancelCameraFlight=()=>events.push('cancel-flight');assert.equal(ctx.resumeNavigationAtGps(true),true);assert.ok(events.includes('cancel-flight'));assert.equal(mapMoves.length,2);assert.equal(mapMoves[1][1],19);
 ctx.stableFix=null;ctx.latest=null;assert.equal(ctx.resumeNavigationAtGps(),false);assert.equal(mapMoves.length,2,'no invented GPS position');assert.ok(events.includes('En attente du GPS'));
 ctx.latest={...actual,t:Date.now(),acc:700};let coarseReturn;
 ctx.window.nauticAnimatedRecenter=(p,z,globe)=>{coarseReturn={p,z,globe};return true;};
 assert.equal(ctx.resumeNavigationAtGps(false,true),true);
 assert.equal(coarseReturn.p.approximate,true);assert.equal(coarseReturn.p.lat,actual.lat);assert.equal(coarseReturn.globe,true);assert.ok(coarseReturn.z>=2&&coarseReturn.z<19);
 assert.equal(ctx.stableFix,null);assert.equal(ctx.window.nauticMapFreePan,true);assert.equal(ctx.window.nauticCoarseGpsResume,true);
 // A confirmed berth, not a coarse or drifting GPS fix, is the display-only
 // target of 1045. Neither the GPS coordinate nor journal anchor is rewritten.
 const berth={lat:actual.lat+.00012,lon:actual.lon,course:90},drift=ctx.latest;
 ctx.window.nauticOwnMooring=()=>berth;ctx.window.nauticPositionBoat=()=>events.push('boat');
 assert.equal(ctx.resumeNavigationAtGps(true),true);
 assert.equal(mapMoves.at(-1)[0][0],berth.lat);
 assert.equal(ctx.latest,drift);assert.equal(ctx.stableFix,null);assert.ok(events.includes('boat'));
 delete ctx.window.nauticOwnMooring;
 ctx.latest=null;ctx.window.nauticCoarseGpsResume=false;

const ext=fs.readFileSync('app/src/main/assets/nautic-extensions.js','utf8'),actions=[],state={mapEngine:'none',lastMapEngine:'legacy',map:'osm',mapPitch:65},switches={works:false,alerts:false,shops:true};
const env={state,MAX_VECTOR_PITCH:80,setChartPitch:p=>actions.push(['pitch',p]),navigationMapEngine:x=>x,layerDefs:{osm:{}},chosenLayer:null,persist:()=>actions.push('persist'),resumeNavigationAtGps:direct=>{assert.equal(direct,true);actions.push('gps');},window:{nauticShops:{setEnabled:value=>actions.push(['nautic-shops',value])},nauticEndMapInteraction:()=>actions.push('end'),nauticCancelChartExploration:()=>actions.push('cancel'),nauticSondeurMenu:x=>actions.push(['menu',x]),nauticChartSelection:x=>actions.push(x),nauticApplyNavigation:s=>actions.push(['chart',s.mapEngine]),NauticChartLayers:{enabled:k=>switches[k],set:(k,v)=>switches[k]=v}}};
vm.createContext(env);vm.runInContext(ext.slice(ext.indexOf('window.nauticResumeNavigation='),ext.indexOf('function mapTransparency(')),env);
env.window.nauticResumeNavigation();assert.equal(state.mapEngine,'legacy');assert.equal(state.mapPitch,65);assert.ok(actions.some(x=>Array.isArray(x)&&x[0]==='pitch'&&x[1]===80));assert.ok(actions.some(x=>Array.isArray(x)&&x[0]==='chart'&&x[1]==='legacy'));assert.ok(actions.includes('gps'));assert.equal(switches.works,true);assert.equal(switches.alerts,false,'1045 must not restore suspended cartographic sounder alerts');assert.equal(switches.shops,false,'1045 hides base map commerce');assert.ok(actions.some(x=>Array.isArray(x)&&x[0]==='nautic-shops'&&x[1]===false),'1045 disables CheersBoat shop searches');
console.log('PASS navigation resume after manual exploration, fixed zoom, hidden chart, safety display gates and no GPS guard');

// Reprise closes non-navigation displays and retains a validated journey.
env.window.NauticAndroid={cancelDailyWaterForNavigation:()=>actions.push('cancel-daily')};env.window.nauticCancelPostcardLive=()=>actions.push('cancel-postcard');
env.window.nauticCloseNavigationCameras=active=>actions.push(['cameras',active]);
env.window.nauticSondeurResumeNavigation=()=>actions.push('sonar-map');
env.window.nauticHideSavNumbers=()=>actions.push('hide-numbers');
env.window.nauticCancelLocatedObject=()=>actions.push('cancel-location');
env.window.nauticCancelChartExploration=()=>true;
env.window.nauticResumeNavigation();
assert.ok(actions.some(x=>Array.isArray(x)&&x[0]==='cameras'&&x[1]===true));
assert.ok(actions.includes('sonar-map')&&actions.includes('hide-numbers')&&actions.includes('cancel-location'));
// A secondary view must not block Reprise if its cleanup fails.
const cameraCleanup=env.window.nauticCloseNavigationCameras,sonarCleanup=env.window.nauticSondeurResumeNavigation;
let warnings=0;env.console={warn:()=>warnings++};
env.window.nauticCloseNavigationCameras=()=>{throw Error('secondary camera');};
env.window.nauticSondeurResumeNavigation=()=>{actions.push('sonar-first');sonarCleanup();};
const actionStart=actions.length;
env.window.nauticResumeNavigation();
assert.equal(warnings,1);assert.ok(actions.slice(actionStart).includes('gps'));
assert.ok(actions.slice(actionStart).indexOf('sonar-first')<actions.slice(actionStart).indexOf('gps'),'foreground sonar released before navigation');assert.ok(!actions.slice(actionStart).includes('cancel-daily')&&actions.slice(actionStart).includes('cancel-postcard'));
env.window.nauticCloseNavigationCameras=cameraCleanup;env.window.nauticSondeurResumeNavigation=sonarCleanup;

env.window.nauticCancelChartExploration=()=>false;
env.window.nauticResumeNavigation();assert.deepEqual(actions.filter(x=>Array.isArray(x)&&x[0]==='cameras').at(-1),['cameras',false]);
env.window.nauticLandRoute={resumeNavigation:()=>true};
const beforeLand=actions.filter(x=>Array.isArray(x)&&x[0]==='pitch').length;env.window.nauticResumeNavigation();assert.equal(actions.filter(x=>Array.isArray(x)&&x[0]==='pitch').length,beforeLand,'land guidance keeps a flat view');assert.deepEqual(actions.filter(x=>Array.isArray(x)&&x[0]==='cameras').at(-1),['cameras',true]);
const vectorSource=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
const activeTrip={trip:{total:6000},covered:1700},archive={selected:['saved'],trips:[{id:'saved'}]},request={};
const routeCtx={window:{},vector:null,map:null,clearTimeout:()=>{},workMoveTimer:null,selectedWorkPoint:{},selectedMapPoint:{},lastWorksCompute:1,lastCamera:{},selection:{},displayed:[{trip:{}}],cityRequest:1,cityDeparture:{},routeState:activeTrip,tripRequest:request,destinationInfoDismissed:true,archive,renderTrip:()=>actions.push('render-trip')};
vm.createContext(routeCtx);vm.runInContext(vectorSource.slice(vectorSource.indexOf('window.nauticCancelChartExploration='),vectorSource.indexOf('window.nauticResetVectorView=')),routeCtx);
assert.equal(routeCtx.window.nauticCancelChartExploration(),true);
assert.equal(routeCtx.routeState,activeTrip);assert.equal(activeTrip.covered,1700);assert.equal(routeCtx.archive,archive);
assert.equal(routeCtx.displayed.length,0);assert.equal(routeCtx.selection,null);assert.equal(routeCtx.destinationInfoDismissed,false);
assert.equal(routeCtx.tripRequest,null);assert.equal(routeCtx.cityRequest,2);assert.ok(actions.includes('render-trip'));
assert.match(vectorSource,/if\(exactEnd&&routeState\.trip&&!request\.keepNavigationView\)fitTrip\(\)/);
console.log('PASS 1045 restores validated routing and cancels pending requests, preserves distance and history and closes optional displays');

// An empty race is still an active race. Return directly to local navigation
// rather than starting another distant animation or restoring no-chart mode.
{
 const events=[];let inRace=true;
 const raceCtx={racePreviousEngine:'none',state:{mapEngine:'vector'},latest:{lat:48,lon:2},resumeNavigationAtGps:(direct,globe)=>events.push(globe?['gps',direct,globe]:['gps',direct]),window:{
  NauticRace:{active:()=>inRace},nauticAISResumeNavigation:keep=>{events.push(['ais',keep]);inRace=false;},
  nauticCancelCameraFlight:()=>events.push('cancel'),nauticWelcomeReturnMap:()=>events.push('map'),
  nauticRefreshDayNightAtLocation:p=>events.push(['palette',p.lat]),nauticApplyNavigation:s=>events.push(['engine',s.mapEngine])
 }};
 vm.createContext(raceCtx);
 vm.runInContext(ext.slice(ext.indexOf('window.nauticReturnFromRace='),ext.indexOf('// Retry the selected chart')),raceCtx);
 assert.equal(raceCtx.window.nauticReturnFromRace(),true);
 assert.equal(raceCtx.racePreviousEngine,null);assert.deepEqual(events,[['ais',true],'cancel','map',['gps',true],['palette',48],['engine','vector']]);
 assert.equal(raceCtx.window.nauticReturnFromRace(),false);
 inRace=true;events.length=0;
 assert.equal(raceCtx.window.nauticReturnFromRace(true),true);
 assert.deepEqual(events,[['ais',true],'cancel','map',['gps',false,true]]);
 assert.match(ext,/nauticReturnFromRace\?\.\(true\)/);
 console.log('PASS empty race exits directly to GPS and retains selected chart');
}
{
 const source=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8'),M=require('../../app/src/main/assets/nautic-ais-motion.js');
 let now=Date.now(),bank={lat:48.85,lon:2.3,course:90};
 const env={window:{NauticAISMotion:M,NauticCargo3D:{ownDescriptor:()=>({beam:4,length:13})}},active:true,vector:{},stableFix:{...bank,acc:5},latest:{...bank,t:now,acc:5,speed:0},speed:0,heading:90,localStorage:{getItem:()=>null},validPoint:C.valid,chartMooring:()=>bank,chartDistance:C.distance,Date:{now:()=>now},ownMooring:M.mooringMemory({retention:Infinity,maxAge:30000}),ownMooringVisual:null};
 vm.createContext(env);vm.runInContext(source.slice(source.indexOf(' function own3DProfile()'),source.indexOf(' function syncOwn3D('))+source.slice(source.indexOf(' function refreshOwnMooring()'),source.indexOf(' function positionBoat()')),env);
 assert.equal(env.window.nauticOwnMooring().lat,bank.lat);
 now+=1000;env.latest={...env.latest,lat:bank.lat+.001,acc:100,t:now};
 assert.equal(env.window.nauticOwnMooring().lat,bank.lat,'coarse jump cannot remove berth');
 now+=60000;assert.equal(env.window.nauticOwnMooring().lat,bank.lat,'stale fix retains last estimated berth');
 now+=1000;env.latest={...env.latest,lat:bank.lat+.0003,acc:5,t:now,speed:2};assert.equal(env.window.nauticOwnMooring().lat,bank.lat,'first displaced fix cannot release');
 now+=1100;env.latest={...env.latest,lat:bank.lat+.00035,t:now};
 assert.equal(env.window.nauticOwnMooring(),null,'confirmed departure releases berth');
 console.log('PASS 1045 preserves the established berth through coarse and stale GPS until confirmed departure');
}
