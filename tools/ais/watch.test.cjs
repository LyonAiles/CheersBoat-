const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let now=Date.now();const records=[],alerts=[],context={Date:class extends Date{static now(){return now}},WatchBridge:{record:s=>records.push(JSON.parse(s)),alert:(...a)=>alerts.push(a)}};vm.createContext(context);
for(const name of ['nautic-ais-core','nautic-ais-motion','nautic-ais-tow','nautic-ais-notify','nautic-ais-attention','nautic-watch-engine'])vm.runInContext(fs.readFileSync('app/src/main/assets/'+name+'.js','utf8'),context);
const fix={lat:47,lon:-1,t:now,acc:5};context.nauticWatchConfigure({fix,minimum:10,movementSound:true});
function send(lon,type='PositionReport',message={Valid:true,Sog:5,Cog:90}){const e={type:'event',mmsi:227123456,lat:47,lon,time:new Date(now).toISOString(),msg_type:type,message};context.nauticWatchPacket(e);return e;}
send(-1);assert.equal(alerts.length,0);now+=10000;send(-.999);assert.equal(alerts.filter(a=>a[0]==='movement').length,1);now+=10000;send(-.998);assert.equal(alerts.filter(a=>a[0]==='movement').length,1,'no repeat per position');
send(-.998,'SafetyBroadcastMessage',{Text:'OBSTRUCTION'});assert.equal(alerts.filter(a=>a[0]==='safety').length,1);send(-.998,'SafetyBroadcastMessage',{Text:'OBSTRUCTION'});assert.equal(alerts.filter(a=>a[0]==='safety').length,1);
now+=1000;send(-.998,'SafetyBroadcastMessage',{Text:'MOB TEST'});assert.equal(alerts.filter(a=>a[0]==='safety').length,1);assert.ok(records.some(e=>e.message.Text==='MOB TEST'),'test messages retained');
now+=120000;send(-.998,'SafetyBroadcastMessage',{Text:'NEW OBSTRUCTION'});assert.equal(alerts.filter(a=>a[0]==='safety').length,1,'stale GPS does not establish nearby alert');
context.nauticWatchConfigure({fix:{...fix,t:now},minimum:10,movementSound:true,known:[['227123457',now]]});const count=alerts.filter(a=>a[0]==='movement').length;for(let i=0;i<3;i++){now+=1000;context.nauticWatchPacket({type:'event',mmsi:227123457,lat:47,lon:-1+i*.001,time:new Date(now).toISOString(),msg_type:'PositionReport',message:{Valid:true,Sog:5,Cog:90}});}assert.equal(alerts.filter(a=>a[0]==='movement').length,count,'foreground known IDs are quiet in background');
// The assistance detector is the same in the native background WebView.
const cId='227600001',tId='227600002',tId2='227600003';now+=300000;
const own2={lat:47,lon:-1,t:now,acc:8};context.nauticWatchConfigure({fix:own2,minimum:10,movementSound:true});
const packet=(mmsi,lon,msg_type,message)=>context.nauticWatchPacket({type:'event',mmsi,lat:47,lon,time:new Date(now).toISOString(),msg_type,message});
packet(cId,-1,'ShipStaticData',{Valid:true,Name:'Cargo test',Type:70,Dimension:{A:90,B:78,C:14,D:14}});
packet(tId,-.9983,'ShipStaticData',{Valid:true,Name:'Remorqueur test',Type:52,Dimension:{A:15,B:15,C:5,D:5}});
packet(tId2,-.9976,'ShipStaticData',{Valid:true,Name:'Second remorqueur',Type:52,Dimension:{A:15,B:15,C:5,D:5}});
const pos=(mmsi,lon,sog)=>packet(mmsi,lon,'PositionReport',{Valid:true,Sog:sog,Cog:90,TrueHeading:90});
pos(cId,-1,0);now+=1000;pos(tId,-.9983,0);now+=34000;pos(cId,-1,0);now+=1000;pos(tId,-.9983,0);now+=1000;pos(tId2,-.9976,0);
assert.equal(alerts.filter(a=>a[0]==='tow').length,0);
now+=14000;pos(tId2,-.9973,3);now+=1000;pos(cId,-.9996,3);assert.equal(alerts.filter(a=>a[0]==='tow').length,1,'background assistance alert from declared type and two measured departures');
assert.match(alerts.find(a=>a[0]==='tow')[1],/2 remorqueurs à proximité/);now+=1000;pos(tId,-.9979,3);assert.equal(alerts.filter(a=>a[0]==='tow').length,1);assert.ok(records.some(e=>e.type==='nautic-tow'),'local event retained for foreground deduplication');
// Restart a background watch that never saw the cargo berthed. With the
// observed ~66 s cadence, the actual repeated joint motion raises one alert.
const oc='227600011',ot='227600012',ot2='227600013';now+=300000;
packet(oc,-1,'ShipStaticData',{Valid:true,Name:'Cargo en route',Type:70,Dimension:{A:90,B:78,C:14,D:14}});
packet(ot,-.9983,'ShipStaticData',{Valid:true,Name:'Remorqueur avant',Type:52,Dimension:{A:15,B:15,C:5,D:5}});
packet(ot2,-1.0015,'ShipStaticData',{Valid:true,Name:'Remorqueur arrière',Type:52,Dimension:{A:15,B:15,C:5,D:5}});
for(let i=0;i<5;i++){
 now+=66000;context.nauticWatchFix({...fix,t:now});
 const x=i*.0008;pos(oc,-1+x,2);now+=1000;pos(ot,-.9983+x,2);now+=1000;pos(ot2,-1.0015+x,2);
 if(i<2)assert.equal(alerts.filter(a=>a[0]==='tow').length,1);
}
assert.equal(alerts.filter(a=>a[0]==='tow').length,2,'one ongoing assistance notification after restart');
assert.match(alerts.filter(a=>a[0]==='tow').at(-1)[1],/Assistance en cours probable/);
assert.match(alerts.filter(a=>a[0]==='tow').at(-1)[1],/2 remorqueurs à proximité/);
const native=fs.readFileSync('app/src/main/java/fr/nautic/test/WatchService.java','utf8'),activity=fs.readFileSync('app/src/main/java/fr/nautic/test/MainActivity.java','utf8'),link=fs.readFileSync('app/src/main/java/fr/nautic/test/SonarPhoneLink.java','utf8');
assert.ok(native.includes('startForeground(NOTICE'));assert.ok(native.includes('gps.removeUpdates(this)'));assert.ok(native.includes('gps.requestLocationUpdates(provider,2000,0,this)'),'fresh position even when the boat is stopped');assert.ok(native.includes('setAction(STOP)'));assert.ok(native.includes('START_STICKY'));assert.ok(activity.includes('WatchService.background(this,sonarPhone)'));assert.ok(activity.includes('!WatchService.owns(sonarPhone)'));assert.ok(link.includes('backgroundListener!=null?backgroundListener:listener'));assert.ok(native.includes('sonarSound!=null||now-sonarSoundAt<46000'));
console.log('PASS background AIS reception, safety/test distinction, fresh GPS, sound grouping, lifecycle handoff and explicit stop wiring');
const daily=fs.readFileSync('app/src/main/java/fr/nautic/test/WaterDailyReceiver.java','utf8');assert.ok(daily.includes('cancelLegacy'));assert.ok(!daily.includes('refreshDaily()'));assert.ok(!daily.includes('depth'));assert.ok(daily.includes('setExactAndAllowWhileIdle'));assert.ok(daily.includes('DailyWaterSampler.clockAlarm(c,pending::finish)'));assert.ok(native.includes('if(ais&&engine==null)'),'daily-only standby has no secondary WebView');assert.ok(native.includes('FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE'),'cold sonar alarm does not require the location service type');assert.ok(daily.includes('ACTION_BOOT_COMPLETED'));assert.ok(daily.includes('canScheduleExactAlarms()'));
assert.ok(native.includes('distance(subscribed,next)>500'),'subscription follows cumulative displacement');assert.ok(native.includes('if(fix!=null)call("nauticWatchFix",fix)'),'fresh fix delivered after engine load');

const sonarUI=fs.readFileSync('app/src/main/assets/nautic-sondeur.js','utf8');assert.ok(sonarUI.includes('if (lastArrival === null || document.hidden) return;'));assert.ok(sonarUI.includes('clearTimeout(missingTimer); cancelGraphAnimation()'));

// A capability failure is diagnostic, not a notification, even if a future JS caller emits it.
for(const kind of ['loss','gps-loss','sonar-loss','approach'])assert.ok(!native.includes('alert("'+kind+'"'),'no active alert for '+kind);
assert.ok(native.includes('aucun message récent')&&native.includes('putString("watchStatus",status)'),'unavailable status is local diagnostic only');
assert.ok(!native.includes('notify(NOTICE,notification(status))'),'no recurring foreground status notifications');
assert.ok(native.includes('if(!eventAlert(kind))return;'),'native notification boundary rejects unknown/diagnostic kinds');
assert.ok(native.includes('return "safety".equals(kind)||"movement".equals(kind)||"depth".equals(kind)||"tow".equals(kind);'));
assert.ok(native.includes('alert("depth"'),'depth threshold alerts stay enabled');
assert.ok(activity.includes('WatchService.clearLegacyAlerts(this)'),'old unavailable notifications cleared on app launch');
for(const [file,status,alertId]of [['TrematageService.java',1101,1102],['Camera42Service.java',1201,1202]]){
 const camera=fs.readFileSync('app/src/main/java/fr/nautic/test/'+file,'utf8');
 assert.ok(camera.includes('putString("watchStatus",text)'),'camera diagnostic stays available in-app');
 assert.ok(!camera.includes('.notify('+status+','),'no dynamic camera status notification');
 assert.ok(camera.includes('startForeground('+status+','),'mandatory low priority Android indicator kept');
 assert.ok(camera.includes('.notify('+alertId+','),'actual camera event alert stays enabled');
}
console.log('PASS event-only notification policy, quiet capability failures and retained camera/AIS/depth alerts');
