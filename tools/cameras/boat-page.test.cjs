const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('app/src/main/assets/mon-bateau/js/app.js','utf8');
const trend=source.slice(source.indexOf('function averageDecline('),source.indexOf('\nfunction nextDay'));
const scope={};vm.createContext(scope);vm.runInContext(trend,scope);
const measurements=values=>values.map((height,i)=>({height,date:'2026-12-'+String(i+1).padStart(2,'0')}));
assert.equal(scope.averageDecline([]),0);
assert.equal(scope.averageDecline(measurements([2,1.96,1.92,1.95,1.98,2.01])),0,'current rise cancels historical fall');
assert.equal(scope.averageDecline(measurements([2,1.96,1.92,1.92])),0,'plateau remains stable');
assert(Math.abs(scope.averageDecline(measurements([2,1.96,1.92]))-.04)<1e-10);
assert(Math.abs(scope.averageDecline(measurements([2,1.9,1.94,1.9]))-.1/3)<1e-10,'rises count in the net slope');
assert.equal(scope.averageDecline([...measurements([2.2,2.2]),{date:'2026-12-03',height:2.05,virtual:true},{date:'2026-12-04',height:0}]),0,'virtual and zero placeholders never determine physical decline');

// Run the real page with an isolated DOM and stub network; verify which locations are queried.
async function scenario(query){
 const nodes=new Map(),requests=[],sections=Array.from({length:8},()=>({hidden:false}));
 const context2d=new Proxy({measureText:()=>({width:50}),createLinearGradient:()=>({addColorStop(){}})}, {get:(target,key)=>target[key]||(()=>{})});
 const node=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',hidden:true,value:'',style:{},dataset:{},clientWidth:600,clientHeight:250,
  addEventListener(){},getContext:()=>context2d,closest:()=>({hidden:false,querySelector:()=>({textContent:''})}),scrollTo(){}});return nodes.get(id)};
 const c={URLSearchParams,console,Date,Map,Set,Intl,Math,Number,JSON,Array,
  document:{getElementById:node,querySelectorAll:()=>sections,querySelector:()=>node('heading')},
  location:{search:query},navigator:{geolocation:{getCurrentPosition:success=>success({coords:{latitude:48.85,longitude:2.35}})}},
  window:{devicePixelRatio:1,addEventListener(){}},localStorage:{getItem:key=>key==='monbateau_admin_v065'?'1':null,setItem(){}},
  setTimeout,clearTimeout,alert:()=>{},
  fetch:async url=>{requests.push(String(url));return {ok:true,json:async()=>String(url).includes('open-meteo')?{daily:{time:[],precipitation_sum:[]}}:String(url).includes('releves_bief')?[]:{data:[]}}}
 };
 vm.createContext(c);vm.runInContext(source,c);
 await new Promise(resolve=>setTimeout(resolve,10));
 return {nodes,requests,sections};
}
(async()=>{
 const home=await scenario('?mode=chatillon');
 assert(home.requests.some(u=>u.includes('latitude=47.5911')));
 assert(home.sections.every(s=>s.hidden===false));
 const saved=await scenario('?mode=saved&lat=49.25&lon=3.5');
 assert(saved.requests.some(u=>u.includes('latitude=49.25')&&u.includes('longitude=3.5')));
 assert(saved.requests.some(u=>u.includes('referentiel/stations')));
 assert(!saved.requests.some(u=>u.includes('releves_bief')||u.includes('K418001010')));
 assert(saved.sections.every(s=>s.hidden===true),'Chatillon-only photo, canal and upstream panels are hidden');
 const gps=await scenario('?mode=gps');assert(gps.requests.some(u=>u.includes('latitude=48.85')));
 const missing=await scenario('?mode=saved');assert(!missing.requests.some(u=>u.includes('open-meteo')),'missing saved point must not silently use Chatillon');
 console.log('PASS: net decline, rise/plateau stability, GPS/saved location weather and local river isolation');
})().catch(error=>{console.error(error);process.exitCode=1});

// Exercise save/confirmation without a browser dependency. A failed readback
// must preserve the user's typed observation instead of claiming success.
(async()=>{
 const html=fs.readFileSync('app/src/main/assets/mon-bateau/index.html','utf8');
 assert.match(html,/<section id="manualWater" class="card editCard">[\s\S]*id="editPassword"[\s\S]*id="editPanel"[\s\S]*id="waterVisitStats"[\s\S]*<footer>/);
 const code=source.slice(source.indexOf('async function publishMeasurement('),source.indexOf("\n$('addMeasure').onclick"));
 const nodes={addMeasure:{disabled:false},manualWaterStatus:{},measureHeight:{value:'1,68'}},requests=[];
 let confirmed=false;
 const c={ $:id=>nodes[id], isChatillon:true, localStorage:{getItem:()=> '1'}, API:'https://test/history', WRITE_API:'https://test/write',KEY:'test',
  fetch:async(url,options)=>{requests.push([url,options]);return {ok:true,json:async()=>confirmed?[{date:'2026-12-30',hauteur:1.68}]:[]};},
  manualRevision:0, local:[], official:[],saveLocal(){},drawWater(){},updateToday(){} };
 vm.createContext(c);vm.runInContext(code,c);
 await vm.runInContext("publishMeasurement('2026-12-30',1.68)",c);
 assert.match(nodes.manualWaterStatus.textContent,/vérification indisponible/);assert.equal(nodes.measureHeight.value,'1,68');
 confirmed=true;await vm.runInContext("publishMeasurement('2026-12-30',1.68)",c);
 assert.match(nodes.manualWaterStatus.textContent,/vérifié/);assert.equal(nodes.measureHeight.value,'');
 assert.equal(c.official[0].hauteur,1.68);assert(requests.some(([url,options])=>url.includes('date=eq.2026-12-30')&&options.cache==='no-store'));
 console.log('PASS: restored password-gated manual form and server-confirmed shared reading, unconfirmed input retained');
})().catch(error=>{console.error(error);process.exitCode=1});

const nativeBoat=fs.readFileSync('app/src/main/java/fr/nautic/test/BoatActivity.java','utf8');
const nativeWater=fs.readFileSync('app/src/main/java/fr/nautic/test/WaterLevelDialog.java','utf8');
assert.match(nativeBoat,/setContentView\(web\)/);
assert.doesNotMatch(nativeBoat,/new Button|WaterLevelDialog\.open/);
assert.match(nativeBoat,/address\.fragment\("manualWater"\)/);
const mainActivity=fs.readFileSync('app/src/main/java/fr/nautic/test/MainActivity.java','utf8');
assert.match(mainActivity,/openWaterLevel\(\)[\s\S]*i\.putExtra\("manualWater",true\)/);
assert.doesNotMatch(mainActivity,/WaterLevelDialog\.open/);
assert.match(nativeBoat,/LOAD_NO_CACHE/);
assert.match(nativeWater,/static PublishResult publishSonar/);
assert.match(nativeWater,/rpc\/completer_hauteur_sondeur/);
assert.doesNotMatch(nativeWater,/static void open\(/);
const dailySource=fs.readFileSync('app/src/main/java/fr/nautic/test/DailyWaterSampler.java','utf8');
assert.match(dailySource,/dailyWaterTime","18:00"/);
const dailySchedule=fs.readFileSync("app/src/main/java/fr/nautic/test/DailyWaterSchedule.java","utf8");assert.match(dailySchedule,/Calendar.HOUR_OF_DAY,Integer.parseInt\(configured.substring\(0,2\)\)/);
assert.match(dailySchedule,/Calendar.MINUTE,Integer.parseInt\(configured.substring\(3,5\)\)/);
assert.match(dailySource,/DailyWaterSchedule.inStartWindow\(now,start\)/); // No catch-up hours after scheduled time.
assert.match(dailySource,/DailyWaterSchedule.plan\(now,configured,rapid\(c\),attempted\)/);
assert.match(dailySource,/day=slot\.day;dayStart=now;stationDeadline=start\+DailyWaterSchedule\.START_GRACE;measuredSeconds=0/);
assert.match(dailySource,/DailyWaterSchedule.windowFinished\(windowElapsed,SystemClock.elapsedRealtime\(\)\)/);
assert.match(dailySource,/MAIN.postDelayed\(WINDOW_END,DailyWaterSchedule.WINDOW\)/);
assert.doesNotMatch(dailySource,/phaseTime|phase==3|En attente de la mesure suivante/);
assert.match(dailySource,/validation.beginGps\(windowStart\)/);
assert.match(dailySource,/requestLocationUpdates\(LocationManager.GPS_PROVIDER,2000,0,GPS,MAIN.getLooper\(\)\)/);
assert.match(dailySource,/now>=start-120000L&&now<=start\+DailyWaterSchedule.START_GRACE/);
assert.match(dailySource,/WatchService.hasAisGps\(\)/);
assert.match(dailySource,/validation.finishGps\(\)/);
assert.match(dailySource,/WaterSampleMath.correctedSingle\(stable,offset\)/);
assert.match(dailySource,/WaterLevelDialog.publishSonar/);
assert.match(dailySource,/if\(outcome==WaterLevelDialog.PublishResult.CONFIRMED\)\{[^}]*notice/);
assert.match(dailySource,/outcome!=WaterLevelDialog.PublishResult.UNCONFIRMED/);
assert.match(source,/select=date,hauteur,source/);

assert.match(dailySource,/DailyWaterSchedule.nextCheck\(now,start,attempted,false\)/);
assert.doesNotMatch(dailySource,/pendingDay[^\n]*return;\}/,'pending uploads must not block new samples');
assert.match(dailySource,/failures.addAll\(validation.reasons\(\)\)/,'shared publication remains gated by real measurement and validation');
assert.doesNotMatch(dailySource,/compatibleWifiAvailable\(/,'Wi-Fi discovery belongs to each real acquisition, never a preflight gate');
assert.doesNotMatch(dailySource,/if\(!stationary\(now\)\)|if\(!inBief\(\)\)/,'GPS and geography cannot stop the sampling cycle');
assert.match(dailySource,/measuring.dailyStart\(raw->MAIN.post/,'physical acquisition starts per window independently of validation');
assert.match(dailySource,/if\(!failures.isEmpty\(\)\|\|!Double.isFinite\(height\)\)\{[\s\S]*?fail\([\s\S]*?return;[\s\S]*?queueReading\(now,height\)/,'invalid acquisition cannot reach the publication queue');
assert.match(dailySource,/lastAttemptWindows/,'raw diagnostic windows are retained separately from published height');
const validation=fs.readFileSync('app/src/main/java/fr/nautic/test/DailyWaterValidation.java','utf8');
assert.match(validation,/MAX_DISPLACEMENT_METRES=20\.0/);
assert.match(validation,/Déplacement GPS supérieur à 20 m/);
assert.doesNotMatch(dailySource,/inBief\(|movingSince|optDouble\("speed"|getAccuracy\(/);
assert.doesNotMatch(validation,/Hors zone du bief de Châtillon/);
assert.match(fs.readFileSync("app/src/main/java/fr/nautic/test/DailyWaterSchedule.java","utf8"),/WINDOW=30000L/);
assert.match(validation,/Positions GPS insuffisantes pour vérifier l’immobilité/);
assert.match(validation,/Correction de hauteur manquante ou invalide/);

assert.match(dailySource,/pendingReadings/,'offline readings persist by date');
assert.match(mainActivity,/DailyWaterSampler.settingsChanged\(\)/,'changing time reschedules native timer');

const sonarLink=fs.readFileSync('app/src/main/java/fr/nautic/test/SonarPhoneLink.java','utf8');
assert.doesNotMatch(dailySource,/if\([^\n]*knownSounder/,'a scheduled acquisition is permitted to discover the physical sounder');
assert.match(dailySource,/"sonarphone".equals\(event.optString\("source"\)\)/,'the daily sampler accepts only native source events');
assert.match(sonarLink,/put\("source","sonarphone"\)/);
assert.match(sonarLink,/if\(dailyListener!=null&&\(!enabled\|\|requestedBeam[^}]+start\(\);[^}]+return;\s*\}\s*stop\(\)/,'display-only off keeps the daily receiver running');
assert.match(sonarLink,/return fallback!=null\?fallback:routed;/,'a routed hotspot is allowed after a direct network');
console.log('PASS native daily source isolation, independent acquisition and hotspot routing guards');

assert.doesNotMatch(source,/actualiser_niveau_bateau/);
assert.match(dailySource,/notice\(app,dueDay,Double.NaN,"Échec du relevé : "\+reason\)/);
assert.match(dailySource,/DailyWaterFailure.sensor\(sensorState\)/);
assert.match(dailySource,/DailyWaterFailure.transmission\(failure\)/);
assert.match(dailySource,/if\(!DailyWaterSchedule.inStartWindow\(now,start\)\)\{[\s\S]*?fail\("Créneau de relevé manqué"\)/);
assert.match(mainActivity,/dailyWaterActive\(\)/);
const toolbar=fs.readFileSync('app/src/main/assets/nautic-map-toolbar.js','utf8');
assert.match(toolbar,/dailyWaterActive/);assert.match(toolbar,/Relevé quotidien en cours/);
assert.match(fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8'),/daily-sonar-pulse/);

// Adaptive protection is independent of the optional daily toggle. Raw depth
// and consecutive declines cannot be generated by the corrected shared height.
const protect=fs.readFileSync('app/src/main/java/fr/nautic/test/DepthProtectionPolicy.java','utf8');
assert.match(protect,/FORCE_BELOW=2.5, RAPID_BELOW=2.0, DEFAULT_DROP_CM=2.0/);
assert.match(protect,/return option\|\|real\(depth\)&&depth<FORCE_BELOW/);
assert.match(protect,/return wasFalling\?Trend.ALARM:Trend.NOTICE/);
assert.match(dailySource,/recordProtectionDepth\(stable,now\)/);
assert.match(dailySource,/if\(selectedBief\(currentSettings\)\)\{/);
assert.doesNotMatch(dailySource,/primaryReading/);
assert.match(dailySource,/DepthProtectionPolicy.trend\(previous,depth,p.getBoolean\("depthFalling",false\),threshold\(app\)\)/);
assert.match(dailySource,/USAGE_ALARM/);
assert.match(sonarLink,/dailyListener==null&&prefs\(\).getBoolean\("enabled",false\)/);
assert.match(sonarLink,/DailyWaterSampler.manualDepth\(context,depth,sample.time\)/);
assert.match(fs.readFileSync('app/src/main/assets/nautic-extensions.js','utf8'),/settingDailyWaterDropCm/);
assert.match(nativeWater,/rpc\/enregistrer_hauteur_sondeur/);
assert.match(dailySource,/pendingTimedReadings/,'each timestamp has its own persistent queue entry');
assert.match(dailySource,/observations.sort\(Collections.reverseOrder\(\)\)/,'latest depth sent promptly');
assert.match(dailySource,/WaterLevelDialog.publishTimedSonar\(observedAt,value\)/);
const timedSql=fs.readFileSync('supabase/migrations/20261231_intraday_sonar_observations.sql','utf8');
assert.match(timedSql,/mesure_at timestamptz primary key/);
assert.match(timedSql,/order by date,mesure_at desc/);
assert.match(timedSql,/t.mesure_at>m.created_at/);
assert.match(timedSql,/on conflict \(mesure_at\) do nothing/);
assert.match(timedSql,/security_invoker = true/);
console.log('PASS adaptive physical-depth protection, trend escalation and all validated intraday readings published');

assert.match(dailySource,/DailyWaterSchedule.withRetry\(normal,retry,configured,attempted\)/);
assert.match(dailySource,/boolean coherent=coherentWindow\(stable,reference\)/);
assert.match(dailySource,/recordProtectionDepth\(stable,now\);\s*if\(!coherent\)\{[\s\S]*?retryLater/);
assert.match(dailySource,/if\(validation.valid\(\)&&!Double.isFinite\(stable\).*\)\{/);
