const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=require('../../app/src/main/assets/nautic-community.js');
(async()=>{
 const {validate,identity}=await import('../../backend/community/protocol.mjs');
 const now=Date.now(),p={lat:47,lon:2,acc:15,t:now,sourceTime:now,speed:2,head:45},profile={name:'Essai',destination:'',status:'navigation',length:13.4,beam:4.3};
 const token='a'.repeat(64),boat=core.payload(p,profile,now);
 assert.equal(boat.speed,7.2);
 assert.equal(core.payload({...p,sourceTime:now-31000},profile,now),null);
 assert.equal(core.payload({...p,acc:51},profile,now),null);
 assert.deepEqual(core.coarse({lat:47.013,lon:2.021}),{lat:47,lon:2});
 assert.deepEqual(validate({action:'nearby',lat:47.013,lon:2.021},now),{action:'nearby',lat:47,lon:2});
 assert.deepEqual(validate({action:'nearby',lat:47.013,lon:2.021,radius:10000},now),{action:'nearby',lat:47,lon:2,radius:10000});
 assert.equal(validate({action:'nearby',lat:0,lon:0,radius:10001},now),null);
 assert.equal(validate({action:'nearby',lat:0,lon:0,radius:9},now),null);
 const scope=core.scopeOf({radius:30,overview:500});assert.equal(core.visibleRange({lat:47.7,lon:2},p,scope),true);assert.equal(core.visibleRange({lat:55,lon:2},p,scope),false);
 assert.equal(core.visibleRange({lat:47.7,lon:2},p,core.scopeOf({radius:30,overview:30})),false);
 assert.equal(validate({action:'publish',token:'bad',boat},now),null);
 assert.equal(validate({action:'publish',token,boat:{...boat,lat:99}},now),null);
 assert.equal(validate({action:'publish',token,boat:{...boat,fixTime:now-30001}},now),null);
 assert.equal(validate({action:'publish',token,boat:{...boat,name:'x\nspoof'}},now),null);
 assert.deepEqual(validate({action:'publish',token,boat:{...boat,phone:'private'}},now).boat,boat);
 const id=await identity(token);assert.match(id,/^[a-f0-9]{64}$/);assert.notEqual(id,token);
 const row=core.rowFrom({id,boat,updated_at:new Date(now).toISOString()},now);
 assert.equal(row.name,'Essai');const point=core.point(row,now);assert.equal(point.id,'cb-'+id);assert(point.community);assert(!point.ghost);assert(point.label.includes('non AIS VHF'));assert(point.html(0,0).includes('CB'));
 assert.equal(core.rowFrom({id,boat:{...boat,fixTime:now-90001},updated_at:new Date(now).toISOString()},now),null);
 assert.equal(core.rowFrom({id,boat,updated_at:new Date(now-90001).toISOString()},now),null);
 const source=fs.readFileSync('app/src/main/assets/nautic-community.js','utf8'),ais=fs.readFileSync('app/src/main/assets/nautic-ais.js','utf8'),sql=fs.readFileSync('backend/community/schema.sql','utf8');
 assert.match(source,/let viewing=false/);assert.match(source,/session=null/);assert.match(source,/if\(!viewing\|\|!active\(\)/);assert.match(source,/root.addEventListener\('pagehide',\(\)=>\{if\(!hasNative\)void stop\(\)/);
 assert.match(ais,/if\(!raceActive\(\)\)points.push\(\.\.\.\(window.NauticCommunity/);assert(!ais.includes('rows.set(r.community'));assert.match(ais,/NauticCommunity\?\.vessels\(\)/);assert.match(ais,/NauticCommunity\?\.foreground/);
 assert.match(sql,/enable row level security/);assert.match(sql,/revoke all on public.cheersboat_community_live from public, anon, authenticated/);assert.match(sql,/where t.active and t.updated_at/);assert.match(sql,/interval '90 seconds'/);assert.match(sql,/cron.schedule/);
 const service=fs.readFileSync('app/src/main/java/fr/nautic/test/CommunityShareService.java','utf8'),manifest=fs.readFileSync('app/src/main/AndroidManifest.xml','utf8'),mainActivity=fs.readFileSync('app/src/main/java/fr/nautic/test/MainActivity.java','utf8');
 assert.match(manifest,/CommunityShareService" android:exported="false" android:foregroundServiceType="location"/);
 assert(service.includes('START_NOT_STICKY'));assert(!service.includes('START_STICKY;'));assert(service.includes('notificationsAvailable'));assert(service.includes('onTaskRemoved'));assert(service.includes('worker.execute(()->{try{request(new JSONObject().put("action","stop")'));
 assert(mainActivity.includes('if(!phoneActivityResumed||isFinishing()||isDestroyed())'));assert(!mainActivity.match(/onPause\(\)[^\n]*CommunityShareService\.stop/));
 const root={};root.window=root;vm.runInNewContext(fs.readFileSync('app/src/main/assets/nautic-object-numbers.js','utf8'),root);const captions=new Map(root.NauticCatalog.uiRecords.map(r=>[r.translations.fr,r.translations]));for(const m of source.matchAll(/\btr\('([^']+)'\)/g)){const row=captions.get(m[1]);assert(row,m[1]);for(const l of ['fr','en','nl','it','es','de'])assert(row[l]);}
 // Exercise actual browser lifecycle and confirmation controls without a network or GPS device.
 const listeners=new Map(),calls=[],docListeners=new Map();
 class Element {
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.value='';this.textContent='';this.isConnected=true;}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  querySelector(sel){const m=sel.match(/^\[data-community-status="(reception|sharing)"\]$/);return m?this.children.find(c=>c.dataset?.communityStatus===m[1]):null;}
 }
 const panel=new Element('div');
 const document={hidden:false,getElementById:id=>id==='communityPanel'?panel:null,createElement:t=>new Element(t),addEventListener:(n,f)=>docListeners.set(n,f)};
 const find=(text,el=panel)=>el.children.reduce((result,c)=>result||(c.textContent===text?c:find(text,c)),null);
 let testScope={radius:30,overview:100},testBoats=[];
 const window={document,nauticCommunityAisScope:()=>testScope,crypto:require('node:crypto').webcrypto,NauticCommunityConfig:{url:'https://mock.invalid',key:'public'},
  addEventListener:(n,f)=>listeners.set(n,f),removeEventListener:n=>listeners.delete(n),dispatchEvent:e=>listeners.get(e.type)?.(e)};
 const store=new Map([['nautic-extensions',JSON.stringify({boatName:'Essai',contactPhone:'not-public'})]]);
 const context={window,document,CustomEvent:class{constructor(type,options={}){this.type=type;this.detail=options.detail;}},modal:()=>panel.replaceChildren(),
  localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},setInterval:()=>0,setTimeout,clearTimeout,AbortController,
  fetch:async(_url,options)=>{const data=JSON.parse(options.body);calls.push(data);return{ok:true,json:async()=>data.action==='nearby'?{boats:testBoats}:{ok:true,id}};}};
 vm.runInNewContext(source,context);const ui=window.NauticCommunity,flush=()=>new Promise(r=>setImmediate(r));
 window.dispatchEvent(new context.CustomEvent('nauticgpsfix',{detail:p}));assert.equal(calls.length,0,'no network on GPS fix before consent');
 ui.open();find('Voir les bateaux').onclick();await flush();assert.equal(calls.length,1);assert.equal(calls[0].action,'nearby');assert.equal(ui.state().count,0);assert(find('CB · Ma position · 0 positions reçues'));assert(ui.state().ownVisible);assert.equal(ui.vessels()[0].ownShared,false);assert.deepEqual(calls[0],{action:'nearby',lat:47,lon:2,radius:100});
 testScope={radius:50,overview:500,remote:{lat:50,lon:3}};ui.refreshScope();await flush();assert.deepEqual(calls.at(-1),{action:'nearby',lat:50,lon:3,radius:500});
 const beforeProfile=calls.length;
 find('Partager ma position').onclick();assert.equal(calls.length,beforeProfile,'profile screen does not transmit');
 find('Confirmer le partage').onclick();await flush();assert(ui.state().sharing);assert(find('Partage : Position partagée'));assert(find('CB · Ma position · 0 positions reçues'));assert(ui.state().ownVisible);assert.equal(ui.points().length,1);assert(ui.points()[0].communityOwn);assert(ui.points()[0].html(0,0,16).includes('nautic-community-own'));assert(ui.vessels()[0].ownShared);
 const other='b'.repeat(64),otherBoat={...boat,name:'Autre bateau',lat:49.9,lon:3},ownBoat={...boat,lat:50,lon:3};
 testBoats=[{id,boat:ownBoat,updated_at:new Date(now).toISOString()},{id:other,boat:otherBoat,updated_at:new Date(now).toISOString()}];
 testScope={radius:50,overview:510,remote:{lat:50,lon:3}};ui.refreshScope();await flush();
 assert.equal(ui.state().count,1,'own broadcast never counts as a received boat');assert(find('CB · Ma position · 1 position reçue'));assert(find('Partage : Position partagée'));
 assert.equal(ui.vessels().length,2);assert.equal(ui.vessels()[0].mmsi,'cb-'+id);assert(ui.vessels()[0].own);assert.equal(ui.vessels()[1].mmsi,'cb-'+other);assert(ui.vessels()[1].community);assert.equal(ui.points()[1].id,'cb-'+other);assert.equal(ui.points().filter(p=>p.communityOwn).length,1);
 const distant=core.point(row,now,true);assert(!distant.html(0,0,5).includes('CB'));assert(distant.html(0,0,16).includes('CB'),'distant community point becomes a boat when zoomed');
 const publish=calls.find(c=>c.action==='publish');assert(publish);assert.equal(publish.boat.name,'Essai');assert(!('contactPhone' in publish.boat));
 ui.foreground(false);await flush();assert(!ui.state().sharing);assert(!ui.state().ownVisible);assert(!ui.points().some(p=>p.communityOwn));assert(calls.some(c=>c.action==='stop'&&c.token===publish.token));
 const sent=calls.filter(c=>c.action==='publish').length;ui.foreground(true);await flush();assert.equal(calls.filter(c=>c.action==='publish').length,sent,'no silent restart');
 const gate=core.arrivalGate();assert.equal(gate([{id:'self',own:true},{id:'a'}],now).length,1);assert.equal(gate([{id:'a'}],now+1).length,0);assert.equal(gate([{id:'a'}],now+core.TTL+2).length,1);
 // Browser fallback remains foreground-only. Native sharing survives visibility transitions.
 let nativeState={active:false,status:'Désactivé'},nativeStops=0,nativeStarts=0;
 window.NauticAndroid={communityShareStart:()=>{nativeStarts++;nativeState={active:true,status:'Position partagée',id,row:{id,boat,updated_at:new Date().toISOString()}};window.nauticCommunityStartResult('');},communityShareState:()=>JSON.stringify(nativeState),communityShareStop:()=>{nativeStops++;nativeState={active:false,status:'Désactivé'};}};
 testScope={radius:30,overview:100};testBoats=[];vm.runInNewContext(source,context);const cb=window.NauticCommunity;
 window.dispatchEvent(new context.CustomEvent('nauticgpsfix',{detail:p}));cb.open();find('Partager ma position').onclick();find('Confirmer le partage').onclick();await flush();
 assert.equal(nativeStarts,1);assert(cb.state().sharing);assert(cb.state().ownVisible);
 cb.foreground(false);await flush();assert.equal(nativeStops,0);assert(cb.state().sharing);assert(!cb.state().ownVisible);
 cb.foreground(true);await flush();assert(cb.state().sharing);assert(cb.state().ownVisible);assert.equal(nativeStarts,1);assert.equal(nativeStops,0);
 cb.open();find('Arrêter le partage').onclick();assert.equal(nativeStops,1);assert(!cb.state().sharing);
 console.log('PASS community opt-in, GPS freshness, privacy bounds, session capability, isolated CB markers, expiry, server permissions and translations');
})().catch(err=>{console.error(err);process.exitCode=1;});
