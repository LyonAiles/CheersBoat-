/* Optional personal-use AIS experiment. Never infer absence of boats from an empty feed. */
(()=>{
 const attention=window.NauticAISAttention,safetyNotice=attention?.safetyGate(),safetyLog=attention?.install();
 const C=window.NauticAISCore,M=window.NauticAISMotion,wrap=document.getElementById('mapWrap');if(!C||!wrap)return;
 let enabled=localStorage.getItem('nautic-ais-enabled')==='true',foreground=true,fix=null,subscribed=null,stream=null,rows=new Map(),paint=null,phase='Arrêté',leaf=null,localNetwork=null,networkCenter=null,networkSource=null,ghosts=localStorage.getItem('nautic-ais-ghosts')!=='false',eta=localStorage.getItem('nautic-ais-eta')==='true';
 let autoTrematage=localStorage.getItem('nautic-ais-trematage')==='true',autoMinutes=Number(localStorage.getItem('nautic-ais-trematage-minutes'))||3;autoMinutes=Math.max(.5,Math.min(15,autoMinutes));const approachGate=M.approachGate(),cadence=C.cadence();
 let lineOutline=localStorage.getItem('nautic-ais-outline')==='true',lineDotted=localStorage.getItem('nautic-ais-dotted')==='true',smooth=localStorage.getItem('nautic-ais-smooth')!=='false';
 const percent=(key,fallback)=>{const raw=localStorage.getItem(key),value=raw===null?fallback:Number(raw);return Number.isFinite(value)?Math.max(0,Math.min(100,value)):fallback;};
 let vesselTransparency=Math.min(60,percent('nautic-ais-vessel-transparency',15)),ghostTransparency=percent('nautic-ais-ghost-transparency',60),lineTransparency=percent('nautic-ais-line-transparency',55);
 let minimumMove=Math.max(1,Math.min(100,Number(localStorage.getItem('nautic-ais-minimum-move'))||10));const waterChecks=new Map(),trailMemory=new Map(),seenRecent=new Set();let visibleVessels=new Set(),declaredCount=0;
 let showRear=localStorage.getItem('nautic-ais-show-rear')!=='false',journalSort='age',journalDirection=1;
 const searchName=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
 let showOld=localStorage.getItem('nautic-ais-show-old')==='true';
 let ghostMinutes=Math.max(5,Math.min(60,Number(localStorage.getItem('nautic-ais-ghost-minutes'))||30));const maxAge=()=>ghostMinutes*60000;
 let snapshotRequest=null,lastSnapshot=0,lastPosition=0,lastPacket=0,received=0,rejected=0;
 // Local streaming and safety stay at 10 km. The expanded chart is a
 // bounded, visual-only cache with its own slow snapshot and reception journal.
 const localRadius=10000,wideLimit=160,wideEvery=60000,wideMinGap=5000;
 let radiusKm=Math.max(10,Math.min(500,Math.round((Number(localStorage.getItem('nautic-ais-radius-km'))||15)/5)*5)),wideRequest=null,lastWideSnapshot=0,lastWideAttempt=0,wideTimer=0,wideTruncated=false;
 const wideIds=new Set(),insideLocal=r=>C.valid(fix)&&C.valid(r)&&C.distance(fix,r)<=localRadius;

 let savedNotices=[];try{savedNotices=JSON.parse(localStorage.getItem('nautic-ais-known-movement')||'[]');}catch(_){}
 const movementNotice=window.NauticAISNotify?.movementGate(savedNotices),perimeter=window.NauticAISNotify?.perimeterGate();let movementSound=localStorage.getItem('nautic-ais-movement-sound')!=='false';
 let noticeRevision=movementNotice?.revision();
 function saveNotices(){if(!movementNotice||noticeRevision===movementNotice.revision())return;noticeRevision=movementNotice.revision();try{localStorage.setItem('nautic-ais-known-movement',JSON.stringify(movementNotice.saved()));}catch(_){}}
 const perimeterBanner=document.createElement('div');perimeterBanner.hidden=true;perimeterBanner.setAttribute('role','status');perimeterBanner.style.cssText='position:absolute;left:8px;right:8px;top:104px;z-index:850;background:#713c25;color:#fff;padding:6px;border-radius:6px;text-align:center;pointer-events:none;font-size:12px';wrap.append(perimeterBanner);
 let perimeterTimer=0,perimeterSoundAt=-Infinity;
 function notifyPerimeter(r,via){
  const now=Date.now(),eligible=enabled&&foreground&&!document.hidden&&(via==='flux'||via==='cache')&&C.valid(fix)&&Number.isFinite(fix.acc)&&fix.acc<=50&&now-fix.t<=30000&&now>=fix.t-5000;
  if(!eligible)return false;
  const distance=C.distance(fix,r),entered=perimeter?.observe(r.mmsi,{time:r.time,now,distance,approaching:M.approaching(r,fix,now,90000),eligible:distance<=localRadius});
  perimeter?.prune(now);if(!entered)return false;
  perimeterBanner.textContent=(window.NauticCatalog?.uiText('AIS · entrée dans le rayon de 5 km')||'AIS · entrée dans le rayon de 5 km')+' · '+(r.name||r.mmsi);
  perimeterBanner.hidden=false;clearTimeout(perimeterTimer);perimeterTimer=setTimeout(()=>{perimeterBanner.hidden=true;},12000);
  attention?.flash('orange');if(movementSound&&now-perimeterSoundAt>=15000){perimeterSoundAt=now;try{window.NauticAndroid?.aisMovementAttention?.();}catch(_){}}
  return true;
 }
 function notifyMovement(r,via,suppress=false){const now=Date.now(),fresh=enabled&&now-r.time<=90000&&C.valid(fix)&&now-fix.t<=60000&&C.distance(fix,r)<=10000,live=foreground&&!document.hidden&&(via==='flux'||via==='cache'),moving=M.measure(r,minimumMove).moving;
  // Replay remembers moving IDs without replaying the notification; ordinary stops never rearm it.
  if(via==='background'&&moving&&now-r.time<=86400000)movementNotice?.remember(r.mmsi,r.time);
  if(movementNotice?.observe(r,{moving,eligible:fresh&&(live||via==='background'),silent:suppress||!movementSound||!live,now})){attention?.flash('orange');try{window.NauticAndroid?.aisMovementAttention?.();}catch(_){}}
  movementNotice?.prune(now);saveNotices();}

 const F=window.NauticAISFerries;let savedFerries={};try{savedFerries=JSON.parse(localStorage.getItem('nautic-ais-ferries-v1')||'{}');}catch(_){}
 const ferryMemory=F?.memory(savedFerries);let ferryRoutesEnabled=localStorage.getItem('nautic-ais-ferry-routes')!=='false',ferrySave=0,ferryLayerKey='';
 function flushFerries(){if(!ferrySave||!ferryMemory)return;clearTimeout(ferrySave);ferrySave=0;try{localStorage.setItem('nautic-ais-ferries-v1',JSON.stringify(ferryMemory.saved()));}catch(_){}}
 function saveFerries(){if(!ferrySave)ferrySave=setTimeout(flushFerries,2000);}
 function learnFerry(r){if(!ferryMemory||!enabled||!C.valid(fix)||C.distance(fix,r)>10000)return;const shore=Number.isFinite(r.speed)&&r.speed<=1?window.nauticAISWaterContext?.(r):null;if(ferryMemory.observe(r,{now:Date.now(),shore}))saveFerries();}
 function presentFerries(){const visible=enabled&&foreground&&!document.hidden&&ferryRoutesEnabled&&C.valid(fix)&&!wrap.classList.contains('nautic-no-chart'),list=visible?(ferryMemory?.routes()||[]).filter(r=>r.ends.some(p=>C.distance(p,fix)<=10000)):[],key=(ferryMemory?.revision()||0)+':'+list.map(r=>r.mmsi).join(',');if(key===ferryLayerKey)return;ferryLayerKey=key;window.nauticDrawFerryRoutes?.(list.map(r=>({...r,color:vesselColor(r.mmsi)})));}
 function openFerries(){if(typeof modal!=='function')return;modal('Parcours de navettes','<p class="muted">Parcours probables appris par les visites et retours répétés entre plusieurs zones d’accostage. Les distances et durées peuvent varier. Aucun statut officiel de bac. Les portions entre relevés sont interpolées.</p>');const content=document.getElementById('dialogContent'),list=ferryMemory?.routes()||[];if(!list.length){const p=document.createElement('p');p.textContent='Aucun parcours suffisamment confirmé.';content.append(p);}for(const route of list){const row=document.createElement('p'),remove=document.createElement('button');row.textContent=(route.name||route.mmsi)+' · '+route.mmsi+' · '+route.ends.length+' zones · '+(route.links?.length||1)+' liaison(s) · retours répétés confirmés';remove.type='button';remove.textContent='Oublier ce parcours';remove.onclick=()=>{ferryMemory.forget(route.mmsi);saveFerries();presentFerries();openFerries();};row.append(' ',remove);content.append(row);}}
 window.addEventListener('pagehide',flushFerries);
 const J=window.NauticAISJournal;let savedJournal={};try{savedJournal=JSON.parse(localStorage.getItem('nautic-ais-journal')||'{}');}catch(_){}
 if(!savedJournal||typeof savedJournal!=='object')savedJournal={};
 const identity=J?.palette(savedJournal.colors||[]),journal=J?.journal(savedJournal.entries||[],id=>identity.get(id),savedJournal.rows||[]),wideJournal=J?.journal([],id=>identity.get(id));let journalSave=0,journalPaint=0;
 movementNotice?.restore((journal?.rows()||[]).map(r=>[r.mmsi,r.time]),Date.now());saveNotices();
 function flushJournal(){if(!journal||!journalSave)return;clearTimeout(journalSave);journalSave=0;try{localStorage.setItem('nautic-ais-journal',JSON.stringify({entries:journal.entries(),rows:journal.rows(),colors:identity.saved()}));}catch(_){}}
 function saveJournal(){if(!journal||journalSave)return;journalSave=setTimeout(flushJournal,500);}
 window.addEventListener('pagehide',flushJournal);
 const behavior=window.NauticAISBehavior?.analysis(),wideBehavior=window.NauticAISBehavior?.analysis(192),behaviorCache=new Map(),wideBehaviorCache=new Map(),tow=window.NauticAISTow?.gate();
 let towSavedAt=0;try{tow?.restore(JSON.parse(localStorage.getItem('nautic-ais-tow-state')||'null'));}catch(_){}
 function saveTow(force=false){if(!tow||(!force&&Date.now()-towSavedAt<15000))return;try{localStorage.setItem('nautic-ais-tow-state',JSON.stringify(tow.saved()));towSavedAt=Date.now();}catch(_){}}

 let towTimer=null;const seenTow=new Set(),towBanner=document.createElement('button');towBanner.type='button';towBanner.id='aisTowAlert';towBanner.hidden=true;towBanner.style.cssText='position:absolute;left:8px;right:84px;bottom:100px;z-index:860;background:#653b0beb;color:#fff4d4;border:1px solid #ffc45c;border-radius:8px;text-align:left;padding:7px;white-space:normal;font-size:12px';towBanner.onclick=()=>{towBanner.hidden=true;clearTimeout(towTimer);};wrap.append(towBanner);
 function showTow(e,silent=false){const key=e.cargo+':'+e.time;if(seenTow.has(key))return;seenTow.add(key);if(seenTow.size>64)seenTow.delete(seenTow.values().next().value);towBanner.textContent='⚠ '+window.NauticAISTow.title(e)+' · '+e.tugName+' / '+e.cargoName+(e.nearbyTugs>1?' · '+e.nearbyTugs+' remorqueurs à proximité':'')+' · '+(e.distance>=1000?(e.distance/1000).toFixed(1)+' km':e.distance+' m')+' — '+window.NauticAISTow.guidance;towBanner.hidden=false;clearTimeout(towTimer);towTimer=setTimeout(()=>{towBanner.hidden=true;},25000);if(!silent){attention?.flash('orange');try{window.NauticAndroid?.aisSafetyAttention?.();}catch(_){}}}

 function behaviorOf(r){
  if(!r||!C.valid(fix)||!C.valid(r)||C.distance(fix,r)>radiusKm*1000)return null;
  const local=insideLocal(r),engine=local?behavior:wideBehavior,cache=local?behaviorCache:wideBehaviorCache;if(!engine)return null;
  const assist=local?tow?.report(r):null;if(assist)return assist;
  const key=r.time+':'+Math.floor(Date.now()/15000)+':'+(local?(fix?.t||0):0),cached=cache.get(r.mmsi);if(cached?.key===key)return cached.value;
  const value=engine.report(r,{now:Date.now(),shore:local&&r.speed<=1?window.nauticAISWaterContext?.(r):null,ferry:local?ferryMemory?.get(r.mmsi):null,own:local?fix:null});
  cache.set(r.mmsi,{key,value});if(cache.size>(local?128:192))cache.delete(cache.keys().next().value);return value;
 }
 const vesselProfiles=new Map();
 // Persist only per-MMSI maxima, not raw supplier reports. Bounded and local.
 const draughtKey='nautic-ais-max-draught-v1',draughts=new Map();let draughtSave=0;
 try{for(const [id,m]of JSON.parse(localStorage.getItem(draughtKey)||'[]').slice(-2000)){if(/^\d{9}$/.test(id)){const value=C.maxDraught({},m);if(Object.keys(value).length)draughts.set(id,value);}}}catch(_){}
 function flushDraughts(){clearTimeout(draughtSave);draughtSave=0;try{localStorage.setItem(draughtKey,JSON.stringify([...draughts]));}catch(_){}}
 function rememberDraught(id,r){if(!/^\d{9}$/.test(id)||!r)return;const prior=draughts.get(id)||{},next=C.maxDraught(prior,r);if(JSON.stringify(prior)===JSON.stringify(next))return;draughts.delete(id);draughts.set(id,next);while(draughts.size>2000)draughts.delete(draughts.keys().next().value);if(!draughtSave)draughtSave=setTimeout(flushDraughts,500);}
 const withDraught=r=>({...r,maxDraught:draughts.get(String(r.mmsi))||C.maxDraught({},r)});
 window.addEventListener('pagehide',()=>{if(draughtSave)flushDraughts();});
 function profile(id,update){const previous=vesselProfiles.get(id)||{},value=update(previous);vesselProfiles.set(id,value);if(vesselProfiles.size>300)vesselProfiles.delete(vesselProfiles.keys().next().value);return value;}
 function mergeProfile(r,meta){if(!r)return r;const values={...meta,name:r.name||meta.name||''};return Object.keys(values).some(key=>values[key]!==r[key])?{...r,...values}:r;}
 function parseReception(e,old,now,age){const id=String(e?.mmsi),time=Date.parse(e?.time);if(!/^\d{9}$/.test(id)||!Number.isFinite(time)||time>now+30000||now-time>2592000000||e.message?.Valid===false)return C.parse(e,old,now,age);const fresh=C.particulars(e),meta=profile(id,previous=>C.particulars(e,previous)),r=C.parse(e,old,now,age);C.rememberVisualType(id,{...fresh,name:fresh.name||meta.name},time,now);rememberDraught(id,meta);return mergeProfile(r,meta);}
 function snapshotReception(f,old,now,age){const id=String(f?.properties?.mmsi??f?.id);const stamp=Date.parse(f?.properties?.seen);const r=C.fromFeature(f,old,now,age);if(!r||!Number.isFinite(stamp)||stamp>now+30000||now-stamp>age)return r;const fresh=C.featureParticulars(f),meta=profile(id,previous=>C.featureParticulars(f,previous));C.rememberVisualType(id,{...fresh,name:fresh.name||meta.name},stamp,now);rememberDraught(id,meta);return mergeProfile(r,meta);}
 function recordReception(r,old,via){behavior?.observe(r);learnFerry(r);const canAlert=foreground&&!document.hidden,departures=tow?.observe(r,{now:Date.now(),own:canAlert?fix:null})||[];if(departures.length&&canAlert){for(const e of departures)showTow(e);}saveTow(departures.length>0);if(departures.length)window.nauticWatchSync?.();const entered=notifyPerimeter(r,via);notifyMovement(r,via,entered||!!tow?.associated(r));if(Date.now()-r.time<=300000)seenRecent.add(r.mmsi);if(M.measure(r,minimumMove).moving)beginCatchup(r,old);else{transitions.delete(r.mmsi);ghostResets.delete(r.mmsi);}if(M.measure(r,minimumMove).moving&&journal?.record(r,old,Date.now(),via,minimumMove)){saveJournal();if(!journalPaint&&document.getElementById('aisReceptionRows'))journalPaint=setTimeout(()=>{journalPaint=0;paintJournal();},500);}}
 function journalEntries(){
  const latestEntries=new Map((journal?.rows()||[]).map(r=>[r.mmsi,r]));
  for(const r of wideJournal?.rows()||[])if(wideIds.has(r.mmsi)&&(!latestEntries.has(r.mmsi)||latestEntries.get(r.mmsi).time<r.time))latestEntries.set(r.mmsi,r);
  const stored=[];for(const id of visibleVessels){const r=rows.get(id);if(!r)continue;const entry=latestEntries.get(id);
   if(entry&&entry.time===r.time&&M.measure(r,minimumMove).moving)stored.push({...entry,...r});
   else stored.push({...r,received:r.receivedAt||r.time,color:vesselColor(id),advance:null,interval:null});
  }
  return stored;
 }
 window.nauticOpenLeafAISVessel=id=>{const m=leafMarkers.get(String(id));if(!m)return false;m.openPopup?.();return true;};
 const typeCodes=[20,30,31,32,33,34,35,36,37,40,50,51,52,53,54,55,58,59,60,70,80,90,0];
 const typeGroup=t=>t>=20&&t<=29?20:t>=40&&t<=49?40:t>=60&&t<=69?60:t>=70&&t<=79?70:t>=80&&t<=89?80:t>=90&&t<=99?90:typeCodes.includes(t)?t:0;
 let excludedTypes=new Set();try{excludedTypes=new Set(JSON.parse(localStorage.getItem('nautic-ais-excluded-types')||'[]').filter(t=>typeCodes.includes(t)));}catch(_){}
 const excludedShips=new Set(),raceExcludedShips=new Set();
 const raceActive=()=>window.NauticRace?.active()===true,raceRows=()=>window.NauticRace?.rows()||[],shipFilter=()=>raceActive()?raceExcludedShips:excludedShips;
 const typeVisible=r=>raceActive()||!excludedTypes.has(typeGroup(r.shipType)),vesselVisible=r=>typeVisible(r)&&!shipFilter().has(String(r.mmsi));
 const remoteEntries=()=>remoteRows.filter(r=>Date.now()-r.time<=300000);
 const displayEntries=()=>raceActive()?raceRows().map(r=>({...r,received:r.time})):[...(remoteCenter?remoteEntries().map(r=>({...r,received:r.time})):journalEntries()),...(window.NauticCommunity?.vessels()||[])];
 function updateTypes(){localStorage.setItem('nautic-ais-excluded-types',JSON.stringify([...excludedTypes]));paintJournal();draw();}
 function buildTypes(){const box=document.getElementById('aisTypeFilters');if(!box)return;box.replaceChildren();
  const all=document.createElement('button');all.type='button';all.textContent=uiCaption('Tous les types');all.onclick=()=>{excludedTypes.clear();buildTypes();updateTypes();};box.append(all);
  const none=document.createElement('button');none.type='button';none.textContent=uiCaption('Aucun type');none.onclick=()=>{excludedTypes=new Set(typeCodes);buildTypes();updateTypes();};box.append(none);
  for(const type of typeCodes){const l=document.createElement('label'),x=document.createElement('input');x.type='checkbox';x.checked=!excludedTypes.has(type);x.dataset.aisType=String(type);x.onchange=()=>{if(x.checked)excludedTypes.delete(type);else excludedTypes.add(type);updateTypes();};l.append(x,document.createTextNode(uiCaption(type===0?'Type inconnu':C.shipTypeLabel(type))));l.style.cssText='display:flex;align-items:center;gap:6px;margin:3px 0';box.append(l);}
 }
 function confirmedMove(entry){const r=rows.get(entry.mmsi);return !!r&&r.time===entry.time&&Number.isFinite(entry.advance)&&entry.advance>=minimumMove&&M.measure(r,minimumMove).moving;}
 function journalBehavior(r){if(r.community)return null;const analysis=behaviorOf(r);return analysis?.label==='Arrêt'?null:analysis;}
 function paintJournal(){const table=document.getElementById('aisReceptionRows');if(!table||!journal)return;const now=Date.now(),race=raceActive(),remote=!!remoteCenter||race,centre=race?null:remoteCenter||fix,distanceTo=r=>C.valid(centre)&&C.valid(r)&&(remote||now-fix.t<=60000)?C.distance(centre,r):null;
  const query=searchName(document.getElementById('aisVesselSearch')?.value),matches=r=>!query||searchName(r.name).includes(query)||(!r.community&&String(r.mmsi??'').includes(query));
  const entries=displayEntries().filter(r=>(r.community||typeVisible(r))&&(!race||r.raceVisible)&&matches(r)).map(entry=>{const latest=remote?entry:rows.get(entry.mmsi)||entry;return {...entry,latest,age:Math.max(0,now-latest.time),distanceTo:distanceTo(latest),direction:remote||latest.community?'':relation(latest)};}).sort((a,b)=>{let diff=0;if(race) return (a.latest.estimatedRank??9999)-(b.latest.estimatedRank??9999)||a.latest.name.localeCompare(b.latest.name,'fr');if(journalSort==='name')diff=(a.latest.name||a.mmsi).localeCompare(b.latest.name||b.mmsi,'fr');else if(journalSort==='status')diff=((!remote&&journalBehavior(a.latest)?.label)||C.shipTypeLabel(a.latest.shipType)).localeCompare((!remote&&journalBehavior(b.latest)?.label)||C.shipTypeLabel(b.latest.shipType),'fr');else if(journalSort==='distance'){if(a.distanceTo===null||b.distanceTo===null)return a.distanceTo===b.distanceTo?b.received-a.received:a.distanceTo===null?1:-1;diff=a.distanceTo-b.distanceTo;}else diff=a.age-b.age;return diff*journalDirection||b.received-a.received;});const ids=new Set(entries.map(r=>r.mmsi));
  for(const row of [...table.children])if(!ids.has(row.dataset.mmsi)&&(!race||!row.dataset.raceMissing||!matches({name:row.dataset.raceMissing})||entries.some(e=>e.latest.name===row.dataset.raceMissing)))row.remove();
  for(const [index,entry]of entries.entries()){const key=entry.mmsi;let row=table.querySelector('tr[data-mmsi="'+key+'"]');if(!row){row=document.createElement('tr');row.className='ais-vessel-row';row.dataset.mmsi=key;const cell=()=>document.createElement('td'),color=cell(),name=cell(),time=cell(),advance=cell(),status=cell(),chip=document.createElement('span');chip.textContent='●';chip.style.cssText='font-size:20px;line-height:1';color.append(chip);row.append(color,name,time,advance,status);table.append(row);}
   const latest=entry.latest,chip=row.children[0].firstChild;chip.style.color=latest.community?'#00d7c6':race?window.NauticRace.color(entry.mmsi):remote?remoteColor(entry.mmsi):M.visualProjection(latest,minimumMove,now).moving?vesselColor(entry.mmsi):'#85969d';chip.textContent=shipFilter().has(key)?'○':'●';chip.setAttribute('role','checkbox');chip.setAttribute('aria-checked',String(!shipFilter().has(key)));chip.tabIndex=0;chip.title=uiCaption('Afficher / masquer ce bateau');chip.onclick=e=>{e.stopPropagation();if(shipFilter().has(key))shipFilter().delete(key);else shipFilter().add(key);paintJournal();draw();};chip.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();chip.click();}};row.onclick=()=>{if(race&&!latest.raceVisible)return;if((window.nauticFocusAISVessel||window.nauticFocusMapPoint)?.(latest)!==false)document.getElementById('dialog')?.close?.();};row.style.cursor='pointer';
   row.children[1].textContent=(latest.community?'CB · ':'')+(latest.name||entry.name||entry.mmsi)+(latest.own?' · '+uiCaption('Ma position'):'');row.children[1].style.cssText='overflow-wrap:anywhere;white-space:normal';
   if(race){const parts=C.vesselCard({...latest,estimatedRank:null},'','',uiCaption).split('\n').slice(1);row.children[1].textContent=[(latest.estimatedRank?(latest.officialRank?'':'≈')+latest.estimatedRank+'° ':'')+latest.name,...parts].filter(Boolean).join(' · ');for(const n of [2,3,4]){row.children[n].textContent='';row.children[n].hidden=true;}row.children[1].colSpan=4;row.children[1].style.gridColumn='2/-1';if(table.children[index]!==row)table.insertBefore(row,table.children[index]||null);continue;}
   const seconds=Math.floor(entry.age/1000);row.children[2].textContent=race&&!latest.raceDated?'':seconds<60?seconds+' s':Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s';row.children[2].style.cssText='text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums';row.children[2].setAttribute('aria-label','Âge de la dernière position AIS : '+row.children[2].textContent);
   row.children[3].style.cssText='text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:'+(entry.direction==='S’approche'?'#f4fcff':entry.direction==='S’éloigne'?'#9caeb7':'#d4eef5');row.children[3].textContent=entry.distanceTo===null?'':(window.NauticUnits?.distance(entry.distanceTo)??(entry.distanceTo<1000?Math.round(entry.distanceTo)+' m':(entry.distanceTo/1000).toLocaleString('fr-FR',{maximumFractionDigits:1})+' km'));
   const analysis=remote?null:journalBehavior(latest),badge=document.createElement('small'),old=Date.now()-latest.time>300000,type=latest.community?(latest.own?uiCaption(latest.ownShared===false?'Position locale · non partagée':'Ma position'):'CB'):C.displayedType(latest,uiCaption),known=!!type&&!type.startsWith('?');badge.textContent=analysis?uiCaption(analysis.label):type;badge.setAttribute('aria-label',analysis?analysis.label+' · '+analysis.stage:badge.textContent);badge.style.cssText='font-size:11px;line-height:1.2;color:'+(analysis?.color||(old||!known?'#85969d':'#65e8a4'));if(race)badge.textContent=uiCaption(!latest.raceDated?'Dernière position connue':old?'Position ancienne':'Dernier relevé AIS');const depth=latest.community?'':C.draughtSummary(race?latest:withDraught(latest),uiCaption);const oldBadge=row.children[4].firstChild;if(!oldBadge||oldBadge.textContent!==badge.textContent||oldBadge.style.color!==badge.style.color||oldBadge.getAttribute('aria-label')!==badge.getAttribute('aria-label')){if(oldBadge)oldBadge.replaceWith(badge);else row.children[4].append(badge);}let line=row.children[4].querySelector('.ais-draught-max');if(depth){if(!line){line=document.createElement('small');line.className='ais-draught-max';row.children[4].append(line);}if(line.textContent!==depth)line.textContent=depth;}else line?.remove();row.children[4].style.cssText='text-align:right;white-space:normal;overflow-wrap:anywhere';if(table.children[index]!==row)table.insertBefore(row,table.children[index]||null);
  }
  const scope=document.getElementById('aisListScope');if(scope)scope.textContent=race?window.NauticRace.title+' · '+entries.length+'/'+window.NauticRace.fleet.length+' · '+uiCaption(window.NauticRace.phase()):remote?'AIS distant · '+radiusKm+' km · '+remotePhase:'AIS GPS · '+radiusKm+' km';
  const maxima=document.getElementById('aisListMaxDraught');
  if(maxima&&race)maxima.textContent='';else if(maxima){const aggregate=entries.filter(e=>!e.latest.community).reduce((acc,e)=>C.maxDraught(acc,(race?e.latest:withDraught(e.latest)).maxDraught),{});maxima.textContent=C.draughtSummary({maxDraught:aggregate},uiCaption)||'';}
  if(race){for(const boat of window.NauticRace.fleet){if(!matches(boat)||entries.some(e=>e.latest.name===boat.name)||[...table.children].some(r=>r.dataset.raceMissing===boat.name))continue;const row=document.createElement('tr'),cell=document.createElement('td');row.dataset.raceMissing=boat.name;cell.colSpan=5;const status=window.NauticRace.finalStatus?.(boat.name);cell.textContent=boat.name+(status?' · '+uiCaption(status.label)+(status.rank?' '+status.rank+'°':''):'');cell.style.gridColumn='1/-1';row.append(cell);table.append(row);}}if(!table.children.length){const row=document.createElement('tr'),cell=document.createElement('td');cell.colSpan=5;cell.textContent=uiCaption(query?'Aucun bateau trouvé dans les positions chargées.':remote?remotePhase:'Aucune position correspondant aux filtres.');row.append(cell);table.append(row);}
 }
 function wideInfo(){const tip=document.getElementById('aisRadiusInfo');if(tip){const text=wideTruncated?'Limite de '+wideLimit+' bateaux':'';if(tip.textContent!==text)tip.textContent=text;}}
 function openJournal(){window.nauticCloseAISPopups?.();if(typeof modal!=='function')return;const dialog=document.getElementById('dialog');dialog?.classList.remove('nautic-settings','nautic-full');dialog?.querySelector('#settingsSave')?.remove();modal('AIS','<div class="nautic-local-settings-bar"><button type="button" id="aisLocalSettings" aria-label="Paramètres AIS" aria-expanded="false">⚙</button></div><section id="aisLocalOptions" class="nautic-local-settings" hidden><div style="padding:2px 0 8px"><label for="aisRadius" style="display:flex;justify-content:space-between;font-size:12px;gap:6px"><span>Rayon AIS · GPS</span><output id="aisRadiusValue"></output></label><input id="aisRadius" type="range" min="10" max="500" step="5" aria-label="Rayon de consultation AIS en kilomètres" style="width:100%;margin:6px 0 0"><small id="aisRadiusInfo" style="font-size:10px;opacity:.8"></small><label for="aisRemoteRadius" style="display:flex;justify-content:space-between;font-size:12px;margin-top:12px"><span>Points AIS lointains</span><output id="aisRemoteRadiusValue"></output></label><input id="aisRemoteRadius" type="range" min="10" max="10000" step="10" style="width:100%"><div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><button id="aisRemotePoint" type="button">Point distant</button></div><label style="display:flex;align-items:center;gap:6px;font-size:11px;margin-top:6px">Animation <input type="range" id="aisAnimationSpeed" min=".2" max="3" step=".1" style="flex:1;min-width:50px"><output id="aisAnimationSpeedValue"></output></label><label style="display:flex;align-items:center;gap:6px;font-size:11px"><input id="aisLightFlight" type="checkbox"> Carte simplifiée pendant les déplacements</label></div></section><div id="aisJournalView"><div id="aisJournalActions"></div><div class="ais-list-scope-line"><small id="aisListScope"></small><small id="aisListMaxDraught"></small></div><details id="aisTypeFilterPanel"><summary>Types de bateaux à afficher</summary><div id="aisTypeFilters" style="max-height:32vh;overflow:auto"></div></details><div class="ais-list-scroll"><table class="ais-vessel-list" aria-label="Couleur, nom, âge du dernier relevé, distance au bateau, type ou comportement" ><colgroup><col style="width:20px"><col><col style="width:70px"><col style="width:54px"><col style="width:92px"></colgroup><thead><tr><th></th><th data-ais-sort="name">Bateau</th><th style="text-align:right" data-ais-sort="age">Âge</th><th style="text-align:right" data-ais-sort="distance">Dist.</th><th style="text-align:right" data-ais-sort="status">Type</th></tr></thead><tbody id="aisReceptionRows"></tbody></table></div></div>');const slider=document.getElementById('aisRadius'),value=document.getElementById('aisRadiusValue');slider.value=String(radiusKm);const radiusLabel=n=>window.NauticUnits?.english()?window.NauticUnits.format(Number(n),'km',1):n+' km';value.textContent=radiusLabel(radiusKm);slider.oninput=()=>{value.textContent=radiusLabel(slider.value);};slider.onchange=()=>setRadius(Number(slider.value));wideInfo();document.getElementById('aisRemotePoint').onclick=chooseRemote;
 const search=document.createElement('input');search.id='aisVesselSearch';search.type='search';search.autocomplete='off';search.maxLength=80;search.placeholder=uiCaption('Rechercher un bateau (AIS / CB)');search.setAttribute('aria-label',search.placeholder);search.style.cssText='width:100%;box-sizing:border-box;margin:5px 0;min-height:40px';search.oninput=paintJournal;document.getElementById('aisTypeFilterPanel').before(search);const actions=document.getElementById('aisJournalActions'),remoteButton=document.getElementById('aisRemotePoint'),oldActions=remoteButton.parentElement;actions.append(remoteButton);oldActions.remove();const gallery=document.createElement("button");gallery.type="button";gallery.id="aisVesselGallery";gallery.textContent=uiCaption("Galerie des bateaux 3D");gallery.onclick=()=>window.NauticCargo3D?.openGallery(openJournal);actions.append(gallery);if(window.NauticCommunity){const community=document.createElement('button');community.type='button';community.textContent=uiCaption('Réseau CheersBoat');community.onclick=()=>window.NauticCommunity.open(openJournal);actions.append(community);}if(window.NauticRace?.tracking?.()){const stop=document.createElement('button');stop.type='button';stop.id='aisRaceStop';stop.textContent=uiCaption('Arrêter le suivi de régate');stop.onclick=()=>{dialog.close();window.nauticStopRace?.();window.nauticResumeMapFollow?.();};document.getElementById('aisLocalOptions').append(stop);}if(raceActive()){
  const logo=document.createElement('img');logo.id='aisRaceLogo';logo.alt=window.NauticRace.title;logo.style.cssText='display:block;width:52px;max-height:70px;object-fit:contain;float:right;margin:0 0 4px 8px';logo.referrerPolicy='no-referrer';logo.onerror=()=>logo.remove();if(window.NauticRace?.logo){logo.src=window.NauticRace.logo;actions.before(logo);}
  for(const th of document.querySelectorAll('.ais-vessel-list thead th:nth-child(n+3)'))th.hidden=true;remoteButton.hidden=true;document.getElementById('aisTypeFilterPanel').hidden=true;const note=document.createElement('small');note.textContent=uiCaption('Tracé et classement indicatifs · positions AIS disponibles');note.style.display='block';actions.after(note);}buildTypes();
 const remoteSlider=document.getElementById('aisRemoteRadius'),remoteValue=document.getElementById('aisRemoteRadiusValue');remoteSlider.value=String(overviewRadiusKm);remoteValue.textContent=radiusLabel(overviewRadiusKm);remoteSlider.oninput=()=>remoteValue.textContent=radiusLabel(remoteSlider.value);remoteSlider.onchange=()=>{overviewRadiusKm=Math.max(10,Math.min(10000,Number(remoteSlider.value)));localStorage.setItem('nautic-ais-overview-radius-km',String(overviewRadiusKm));window.NauticCommunity?.refreshScope();draw();};
 const gear=document.getElementById('aisLocalSettings'),header=dialog?.querySelector('.dialogTop');if(header){const oldBar=gear.parentElement;header.insertBefore(gear,header.querySelector('.nautic-sav-dialog-help,#dialogClose')||null);oldBar.remove();dialog.classList.add('nautic-ais-dialog');}const local=document.getElementById('aisLocalOptions'),view=document.getElementById('aisJournalView');
 gear.onclick=()=>{const show=local.hidden;local.hidden=!show;view.hidden=show;gear.setAttribute('aria-expanded',String(show));if(show)settings();window.nauticNumberObjects?.();};
 const speed=document.getElementById('aisAnimationSpeed'),speedValue=document.getElementById('aisAnimationSpeedValue');speed.value=String(Number(localStorage.getItem('nautic-map-animation-speed'))||.6);const light=document.getElementById('aisLightFlight');light.checked=localStorage.getItem('nautic-map-light-flight')!=='false';light.onchange=()=>localStorage.setItem('nautic-map-light-flight',String(light.checked));speedValue.textContent='×'+speed.value;speed.oninput=()=>{localStorage.setItem('nautic-map-animation-speed',speed.value);speedValue.textContent='×'+speed.value;};const headers=document.querySelectorAll('[data-ais-sort]');const mark=()=>{for(const h of headers){h.style.cursor='pointer';h.setAttribute('aria-sort',h.dataset.aisSort===journalSort?(journalDirection===1?'ascending':'descending'):'none');}};for(const h of headers){h.tabIndex=0;const action=()=>{if(journalSort===h.dataset.aisSort)journalDirection*=-1;else{journalSort=h.dataset.aisSort;journalDirection=1;}mark();paintJournal();};h.onclick=action;h.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action();}};}mark();paintJournal();}

 window.nauticOpenAISJournal=openJournal;
 const uiCaption=value=>window.NauticUI?.translate(value)||value;
 let remoteRows=[],remoteCenter=null,remoteAt=0,remoteLimited=false,remoteRequest=null,remoteToken=0,remoteAttempt=0,remotePhase='Recherche…';
 let overviewRadiusKm=Math.max(10,Math.min(10000,Math.round((Number(localStorage.getItem('nautic-ais-overview-radius-km'))||10000)/10)*10));
 window.nauticCommunityAisScope=()=>({radius:radiusKm,overview:overviewRadiusKm,remote:remoteCenter});
 const remoteColor=id=>['#75e0ef','#ebba54','#81d6a5','#c6a9ec','#ef927c','#8cb9f4'][Math.abs(Number(id)||0)%6];
 function stopRemote(){remoteToken++;remoteRequest?.abort();remoteRequest=null;}
 function clearRemote(refresh=true){const wasRemote=!!remoteCenter;stopRemote();cancelRemote();remoteCenter=null;window.NauticCommunity?.refreshScope();remoteRows=[];remoteAt=0;remoteAttempt=0;remoteLimited=false;remotePhase='Recherche…';excludedShips.clear();document.getElementById('aisReceptionRows')?.replaceChildren();paintJournal();draw();if(wasRemote&&enabled&&refresh){lastWideSnapshot=0;wideSnapshot();}}
 function selectRemote(p){clearWideRequest();stopRemote();remoteCenter={lat:p.lat,lon:p.lon};window.NauticCommunity?.refreshScope();remoteRows=[];remoteAt=0;remoteAttempt=0;remoteLimited=false;remotePhase='Recherche…';excludedShips.clear();document.getElementById('aisReceptionRows')?.replaceChildren();paintJournal();report();draw();remoteSnapshot(true);}
 const remotePrompt=document.createElement('button');remotePrompt.type='button';remotePrompt.hidden=true;remotePrompt.textContent='AIS distant : touche un point · Annuler';remotePrompt.style.cssText='position:absolute;left:8px;top:82px;z-index:850;background:#16475c;color:white;border-radius:8px;padding:8px;font-size:11px';wrap.append(remotePrompt);
 const cancelRemote=()=>{window.nauticAISPointSelection=false;remotePrompt.hidden=true;};remotePrompt.onclick=cancelRemote;window.nauticCancelAISPointSelection=cancelRemote;
 function chooseRemote(){if(wrap.classList.contains('nautic-no-chart'))return;window.nauticAISPointSelection=true;remotePrompt.hidden=false;document.getElementById('dialog')?.close?.();}
 window.nauticSelectAISPoint=p=>window.nauticAISPointSelection?window.nauticFocusAISPoint(p):false;
 window.nauticCanFocusAIS=()=>!raceActive()&&enabled&&foreground&&!document.hidden&&!wrap.classList.contains('nautic-no-chart');
 window.nauticFocusAISPoint=p=>{if(!window.nauticCanFocusAIS()||!C.valid(p))return false;cancelRemote();window.nauticCloseAISPopups?.();window.nauticMapFreePan=true;selectRemote(p);window.nauticAISLand?.(p);return true;};
 window.addEventListener('nauticmapfollow',()=>{if(remoteCenter)clearRemote();});
 window.nauticAISPrepareRaceFlight=()=>{clearTimeout(paint);render(true);};
 window.nauticAISRaceStart=()=>{clearWideRequest();if(remoteCenter)clearRemote(false);else cancelRemote();raceExcludedShips.clear();draw();};
 window.addEventListener('nautic-race-change',()=>{if(!window.nauticFlightPriority)paintJournal();if(!raceActive()&&frameCache.points.some(p=>p.raceSailboat)){clearTimeout(paint);render(true);}else draw();if(!window.nauticFlightPriority)report();});
 window.nauticAISResumeNavigation=(keepChart=false)=>{const wasRace=raceActive();window.nauticCloseRace?.(keepChart);const wasRemote=!!remoteCenter;if(wasRemote)clearRemote(false);if((wasRemote||wasRace)&&enabled){lastWideSnapshot=0;wideSnapshot(true);}};
 async function remoteSnapshot(force=false){
  if(window.nauticFlightPriority)return;
  if(!enabled||!foreground||document.hidden||!remoteCenter||remoteRequest||typeof fetch!=='function')return;
  if(!force&&Date.now()-remoteAttempt<(radiusKm>300?90000:60000))return;
  const p={...remoteCenter},range=radiusKm*1000,controller=new AbortController(),token=++remoteToken;
  remoteRequest=controller;remoteAttempt=Date.now();
  const valid=()=>token===remoteToken&&!controller.signal.aborted&&enabled&&foreground&&!document.hidden;
  let successes=0,failures=0,limited=false,found=new Map(),previous=new Map(remoteRows.map(r=>[r.mmsi,r]));
  try{
   const boxes=C.wideBoxes(p,range);
   if(range>30000)boxes.unshift(...C.wideBoxes(p,15000));
   for(let i=0;i<boxes.length;i++){
    if(i&&!await widePause(wideMinGap,controller.signal))return;if(!valid())return;
    const timeout=setTimeout(()=>controller.abort(),15000);
    try{
     const response=await fetch('https://ais.openwaters.io/v1/vessels?bbox='+boxes[i].join(',')+'&max_age=5m&kind=vessel',{signal:controller.signal,cache:'no-store'});
     if(!response.ok){failures++;remotePhase='Erreur AIS '+response.status;if(response.status===429)break;continue;}
     const data=await response.json();if(!valid())return;successes++;limited=limited||!!data.truncated;
     for(const f of data.features||[]){const fresh=C.fromFeature(f,null,Date.now(),300000);if(!fresh||C.distance(p,fresh)>range)continue;const prior=found.get(fresh.mmsi),old=prior||previous.get(fresh.mmsi);if(!prior||prior.time<fresh.time){const r=old&&old.time<=fresh.time?C.fromFeature(f,old,Date.now(),300000)||fresh:fresh;rememberDraught(String(r.mmsi),r);found.set(r.mmsi,{...r,distance:C.distance(p,r)});}}
     remoteLimited=limited||found.size>wideLimit;remoteRows=C.selectWide([...found.values()].map(r=>({d:r.distance,r})),radiusKm,wideLimit).map(x=>x.r);remoteAt=Date.now();remotePhase='Recherche '+(i+1)+'/'+boxes.length;draw();
    }catch(_){failures++;if(controller.signal.aborted)break;}
    finally{clearTimeout(timeout);}
   }
   if(token===remoteToken){remotePhase=successes?(failures?'Relevé partiel':remoteRows.length?(remoteLimited?'Relevé limité':'Relevé distant'):'Aucune position reçue'):(remotePhase.startsWith('Erreur AIS')?remotePhase:'Relevé indisponible');draw();}
  }catch(_){if(token===remoteToken){remotePhase='Zone indisponible';draw();}}

  finally{if(remoteRequest===controller)remoteRequest=null;}
 }



 const status=document.createElement('button');status.type='button';status.title='Journal des réceptions AIS';status.onclick=openJournal;status.id='aisTrafficStatus';status.hidden=true;status.style.cssText='position:absolute;left:8px;bottom:62px;z-index:740;max-width:calc(100% - 16px);padding:3px 6px;border-radius:6px;background:var(--nautic-map-control,#103746cc);color:#d4eef5;font-size:10px;line-height:1.2;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:0;min-height:0;cursor:pointer';const statusLabel=document.createTextNode('');status.append(statusLabel);wrap.append(status);
 // Prefer the slot immediately below GPS 50, without moving or covering other controls.
 function positionStatus(){
  if(status.hidden||status.closest?.('#nauticMapReadouts'))return;
  const gps=document.getElementById('mapGps'),bounds=wrap.getBoundingClientRect(),anchor=gps?.getBoundingClientRect(),size=status.getBoundingClientRect();
  const fallback=()=>{status.style.left='8px';status.style.top='auto';status.style.bottom='62px';};
  if(!anchor||!anchor.width||!anchor.height||!size.width||!size.height||!bounds.width||!bounds.height){fallback();return;}
  const space={left:anchor.left,top:anchor.bottom+4,right:anchor.left+size.width,bottom:anchor.bottom+4+size.height};
  const overlaps=r=>r.width>0&&r.height>0&&space.left<r.right+2&&space.right>r.left-2&&space.top<r.bottom+2&&space.bottom>r.top-2;
  const controls=[...wrap.children,...wrap.querySelectorAll('.sondeur-tools,.leaflet-control-zoom,.maplibregl-ctrl-group,.maplibregl-ctrl-attrib,.leaflet-control-attribution')];
  const occupied=controls.some(el=>{if(el===status||el===gps||el.hidden||el.matches('#map,#nauticVectorMap,#mapFallback,#nauticTidalStatus,#nauticTidalArrows'))return false;const r=el.getBoundingClientRect();if(!overlaps(r)||r.width>=bounds.width*.95&&r.height>=bounds.height*.95)return false;const css=getComputedStyle(el);return css.display!=='none'&&css.visibility!=='hidden';});
  if(occupied||space.left<bounds.left||space.right>bounds.right-2||space.bottom>bounds.bottom-2){fallback();return;}
  status.style.left=Math.round(space.left-bounds.left-wrap.clientLeft)+'px';status.style.top=Math.round(space.top-bounds.top-wrap.clientTop)+'px';status.style.bottom='auto';
 }
 window.addEventListener('resize',positionStatus);window.addEventListener('nautic-language-change',()=>{report();draw();});
 function distanceLabel(id=null){const candidates=id?[rows.get(id)].filter(Boolean):[...rows.values()].filter(r=>Date.now()-r.time<=300000&&C.valid(fix)&&C.distance(r,fix)<=10000);const distances=candidates.map(r=>M.measure(r,minimumMove)).filter(m=>m.moving).map(m=>m.distance);return distances.length?'Entre relevés ≈ '+Math.round(distances.reduce((a,b)=>a+b,0)/distances.length)+' m':'Entre relevés : en attente de déplacement ≥ '+minimumMove+' m';}
 function intervalLabel(){const seconds=cadence.mean();return seconds===null?'Rafraîch. moy. : en mesure':'Rafraîch. moy. ≈ '+(seconds<60?Math.max(1,Math.round(seconds))+' s':(seconds/60).toLocaleString('fr-FR',{maximumFractionDigits:1})+' min');}
 function startupStatus(){
  if(!enabled)return 'off';
  if(!foreground||document.hidden)return 'paused';
  if(!C.valid(fix))return 'gps';
  if(phase.startsWith('Flux actif')&&stream)return 'active';
  if(phase==='Flux refusé')return 'refused';
  if(phase.startsWith('Connexion interrompue'))return 'failed';
  if(phase==='Connexion…'||phase==='Arrêté')return 'connecting';
  return 'failed';
 }
 function report(){window.nauticStartupStage?.('ais',startupStatus());const entries=journalEntries(),now=Date.now(),active=phase.startsWith('Flux actif'),race=raceActive();const communityStatus=window.NauticCommunity?.status()||'';status.hidden=(!enabled&&!race&&!communityStatus)||!foreground||document.hidden||(!race&&!C.valid(fix)&&!remoteCenter&&!communityStatus)||wrap.classList.contains('nautic-no-chart');
  const moved=entries.filter(confirmedMove),recent=moved.filter(entry=>now-entry.time<=300000).length,older=moved.length-recent,mean=intervalLabel().replace('Rafraîch. moy. : ','').replace('Rafraîch. moy. ≈ ','≈ ');
  const compact=race?window.NauticRace.title+' · '+raceRows().filter(r=>r.raceVisible&&!r.raceArchived&&vesselVisible(r)).length+'/'+window.NauticRace.fleet.length+' · '+uiCaption(window.NauticRace.phase()):remoteCenter?'AIS distant · '+radiusKm+' km · '+remoteEntries().filter(vesselVisible).length+' pos. · '+remotePhase:'AIS · '+(radiusKm>10?radiusKm+' km · ':'')+(active?visibleVessels.size+' pos. · '+recent+' mouv.'+(declaredCount?' · '+declaredCount+' décl.':'')+(older?' · '+older+' anc.':'')+' · '+mean:phase);
  const combined=communityStatus?(communityStatus+(enabled||race?' · '+compact:'')):compact;if(window.NauticUI?.setReadout)window.NauticUI.setReadout(statusLabel,combined);else if(statusLabel.nodeValue!==combined)statusLabel.nodeValue=combined;
  status.setAttribute('aria-label','Journal et rayon AIS '+radiusKm+' km · '+phase+(active?' · '+intervalLabel():''));positionStatus();const detail=document.getElementById('settingAisTrafficState');if(detail)detail.textContent=phase+' · '+intervalLabel()+' · '+received+' messages ; '+rejected+' non retenus (type, âge ou validité)'+(lastPacket?' ; dernier message il y a '+Math.max(0,Math.round((Date.now()-lastPacket)/1000))+' s':'')+' · couverture non garantie.';}
 function relation(r){if(!C.valid(fix)||Date.now()-fix.t>60000||Date.now()-r.time>180000)return '';const motion=M.motion(r);if(!Number.isFinite(motion.speed)||!Number.isFinite(motion.course))return '';if(motion.speed<.7)return 'À l’arrêt';const ownSpeed=Number.isFinite(fix.speed)?Math.max(0,fix.speed):0;if(ownSpeed>=.2&&!Number.isFinite(fix.head))return '';const toward=M.bearing(r,fix),radial=motion.speed/3.6*Math.cos((motion.course-toward)*Math.PI/180)-(ownSpeed>=.2?ownSpeed*Math.cos((fix.head-toward)*Math.PI/180):0);return radial>.2?"S’approche":radial<-.2?"S’éloigne":'';}
 const text=(r,declared=false)=>{const observed=behaviorOf(r)?.label,direction=relation(r),status=ferryMemory?.get(r.mmsi)||observed==='Navette'?'Navette probable':observed==='Ancrage ?'||observed==='Immobile'||observed==='Arrêt'?'Arrêt':observed||(direction==='À l’arrêt'?'Arrêt':'');return C.vesselCard(withDraught(r),direction==='À l’arrêt'?'':direction,declared?'Mouvement déclaré':status,value=>window.NauticUI?.translate(value)||value);};
 const leafMarkers=new Map();let leafTrails=null;
 window.nauticCloseAISPopups=()=>{for(const marker of leafMarkers.values())marker.closePopup?.();window.nauticCloseVectorAISPopups?.();};
 const style=document.createElement('style');style.textContent='.nautic-ais-icon,.nautic-ais-map-marker{background:none!important;border:0!important;width:28px;height:32px;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto}.nautic-ais-popup{white-space:pre-line;line-height:1.35;font-size:12px}.nautic-ais-estimate-title{color:#ff2525;font-weight:700;text-shadow:0 1px 2px #172f36}.nautic-ais-symbol{position:relative;display:flex;align-items:center;justify-content:center;flex:none;pointer-events:auto}.nautic-ais-eta{position:absolute;top:100%;left:50%;white-space:nowrap;font:bold 10px sans-serif;color:#fff;text-shadow:0 1px 3px #000;background:#123d4cbb;padding:1px 3px;border-radius:3px}';document.head.append(style);
 function getNetwork(){
  const source=window.nauticAISNetwork?.();if(!M||!source||!fix)return null;
  if(localNetwork&&source.local===networkSource&&C.distance(fix,networkCenter)<500)return localNetwork;
  const elements=(source.elements||[]).filter(e=>e.geometry?.some(p=>C.distance(p,fix)<15000));
  const parsed=window.NauticWaterways?.parse(elements);const nearby=(source.local?.edges||[]).filter(e=>C.distance(e.a,fix)<15000);
  // Prefer one connected topology; mixing independent catalogues creates false junctions.
  const edges=parsed?.edges?.length?parsed.edges:nearby;
  localNetwork=M.network(edges,source.local?.items||[]);networkCenter={...fix};networkSource=source.local;return localNetwork;
 }
 function vesselColor(id){return identity?.get(id)||'#d66b19';}
 // Original plan-view drawings: silhouette, main deck feature, then finer detail at close zoom.
 // Each drawing has the bow at the top and the same orientation as the existing AIS track.
 const silhouettes={
  passagers:['M12 1Q22 6 22 13V25Q22 28.5 18 29H6Q2 28.5 2 25V13Q2 6 12 1Z','M6 9Q12 5 18 9V24Q12 27 6 24Z','M7 11Q12 8 17 11M7 14H17M7 20H17M7 23H17M4 13V21M20 13V21'],
  cargo:['M12 1Q21 5 22 11V26Q22 29 18 29H6Q2 29 2 26V11Q3 5 12 1Z','M5 8H19V12H5ZM5 14H19V18H5ZM5 20H19V24H5ZM6 26H18V28H6Z','M12 8V12M12 14V18M12 20V24M5 10H19M5 16H19M5 22H19'],
  citerne:['M12 1Q21 5 21.5 11V26Q21.5 29 18 29H6Q2.5 29 2.5 26V11Q3 5 12 1Z','M6 8H18V24H6ZM6 26H18V28H6Z','M12 8V24M6 12H18M6 16H18M6 20H18M9 10h.1M15 10h.1M9 14h.1M15 14h.1M9 18h.1M15 18h.1M9 22h.1M15 22h.1'],
  voilier:['M12 1Q21 8 18 20L16 26Q12 30 8 26L6 20Q3 8 12 1Z','M11 5L19 20H11ZM9 10L5 20H9Z','M11 4V24M8 24Q12 22 16 24V26H8Z'],
  plaisance:['M12 1Q22 8 20 18L18 26Q12 29 6 26L4 18Q2 8 12 1Z','M7 10Q12 6 17 10V18Q12 21 7 18ZM8 22H16V25H8Z','M7 11Q12 8 17 11M12 12V18M5 20L6 25M19 20L18 25'],
  peche:['M12 1Q22 6 21 14L19 26Q12 30 5 26L3 14Q2 6 12 1Z','M7 7Q12 4 17 7V12H7ZM6 16H18V25H6Z','M6 17L18 24M18 17L6 24M4 14H20M8 9H16'],
  remorqueur:['M12 1Q23 3 22 14L20 25Q12 30 4 25L2 14Q1 3 12 1Z','M6 6Q12 3 18 6V13H6ZM7 18H17V23H7Z','M12 6V12M7 9H17M4 15H20M9 20H15M12 18V23'],
  rapide:['M12 1L21 15L19 28H5L3 15Z','M12 8Q18 12 17 20H7Q6 12 12 8Z','M7 15H17M8 20H16M6 24H18M5 17L6 26M19 17L18 26'],
  service:['M12 1Q22 6 21 14L19 26Q12 29 5 26L3 14Q2 6 12 1Z','M6 7Q12 4 18 7V15H6ZM7 21H17V25H7Z','M12 7V11M6 11H18M8 18H16M12 21V25'],
  inconnu:['M12 1Q21 8 20 17L18 26Q12 29 6 26L4 17Q3 8 12 1Z','M12 7V21','']
 };
 function symbol(r,ghost,minutes,color,bearing=0,screenCourse=null,motion=M.visualMeasure(r,minimumMove),zoom=14,neutral=false){
  const heading=M.hullCourse(r,motion),course=heading??0,opacity=ghost?(1-ghostTransparency/100)*Math.max(0,Math.min(1,ghost.opacity/.42)):(1-vesselTransparency/100)*(r.raceOpacity??1),{category,width,height}=C.vesselIcon(r.raceSailboat?{...r,shipType:36}:r,zoom),shape=silhouettes[category];
  neutral=neutral||(!ghost&&(heading===null||r.raceSailboat&&zoom<14));
  const mainDetail=height>=16&&width>=10,deckDetail=height>=32&&width>=12;
  // Use the very same GLB mesh as a lightweight image when GPU rendering,
  // the 3D budget is exceeded. Unknown heading in the fallback is screen-aligned.
  const family=(!ghost||r.raceSailboat)&&window.NauticCargo3D?.displayFamily(r),sprite=family?'models/'+family+'_'+(neutral?'profile':'plan')+'.png':null;
  const fallback=neutral?'<path d="M1 17H23L19 24H5Z M5 16V10H9V6H15V10H19V16Z" fill="'+color+'"/><path d="M2 17H22 M8 13H16" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1"/>':'<path d="'+shape[0]+'" fill="'+color+'"/>'+(mainDetail?'<path d="'+shape[1]+'" fill="'+(deckDetail?'#fff':'none')+'" fill-opacity=".12" stroke="#fff" stroke-opacity=".92" stroke-width="1" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>':'')+(deckDetail&&shape[2]?'<path d="'+shape[2]+'" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>':'');
  // The old neutral view combined a wide SVG with a beam-derived, very
  // short height and two aspect-ratio constraints. The actual silhouette
  // therefore became tiny inside a large marker whenever course was lost.
  // Fit the real profile sprite to the same length convention as the bow view.
  const neutralWidth=Math.max(r.raceSailboat?22:42,height),profile=neutral&&sprite?window.NauticCargo3D?.profileSize?.(family,neutralWidth):null;
  const viewWidth=profile?profile.viewWidth:24,viewHeight=profile?profile.viewHeight:neutral?20:30,viewY=neutral&&!profile?5:0;
  const body=sprite?'<image href="'+sprite+'" x="0" y="0" width="'+viewWidth+'" height="'+viewHeight+'" preserveAspectRatio="none"/><circle cx="'+(profile?8:3)+'" cy="'+(profile?viewHeight-6:27)+'" r="'+(profile?4:2)+'" fill="'+color+'" stroke="#fff" stroke-width=".45"/>':fallback;
  const hullWidth=neutral?(profile?profile.width:neutralWidth):width,hullHeight=neutral?(profile?profile.height:Math.round(neutralWidth*viewHeight/viewWidth)):height;
  const halo=Math.max(hullWidth,hullHeight)+10;
  return '<div class="nautic-ais-symbol" data-vessel-category="'+category+'" data-vessel-heading="'+(neutral?'unknown':'known')+'" style="opacity:'+opacity+'">'+(!ghost&&r.midstream?'<span style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:'+halo+'px;height:'+halo+'px;border:1.5px solid #e8edf0;border-radius:50%;box-shadow:0 0 0 1px #52616b;pointer-events:none"></span>':'')+'<svg width="'+hullWidth+'" height="'+hullHeight+'" viewBox="0 '+viewY+' '+viewWidth+' '+viewHeight+'" preserveAspectRatio="'+(neutral&&!profile?'xMidYMid meet':'none')+'" style="transform:rotate('+(neutral?0:Number.isFinite(screenCourse)?screenCourse:(ghost?.course??course)-bearing)+'deg)">'+body+'</svg>'+(minutes?'<span class="nautic-ais-eta">'+minutes+'</span>':'')+'</div>';
 }
 let flightSeeded=false;
 function render(force=false){return window.nauticResources?window.nauticResources.measure('AIS',()=>renderAIS(force)):renderAIS(force);}
 function renderAIS(force=false){
  paint=null;const race=raceActive(),flight=window.nauticStartupChartHidden===true||window.nauticFlightPriority===true&&!force&&(flightSeeded||!race);
  if(window.nauticFlightPriority&&race&&!flightSeeded&&raceRows().some(r=>r.raceVisible&&C.valid(r)))flightSeeded=true;
  const chartVisible=(enabled||race)&&foreground&&!document.hidden&&!wrap.classList.contains('nautic-no-chart'),operational=enabled&&foreground&&!document.hidden&&C.valid(fix),visible=operational&&chartVisible;
  const now=Date.now(),list=operational?C.nearby([...rows.values()],fix,now,maxAge(),radiusKm*1000).filter(r=>(showOld||seenRecent.has(r.mmsi)||now-r.time<=300000)&&(!flight||r.distance<=localRadius)):[],approachers=new Set(list.filter(r=>r.distance<=localRadius&&M.measure(r,minimumMove).moving&&M.approaching(r,fix,now,maxAge())).map(r=>r.mmsi)),visuals=new Map(flight?[]:list.map(r=>[r.mmsi,M.visualProjection(r,minimumMove,now)])),movingVessels=new Set(flight?[]:list.filter(r=>{const m=visuals.get(r.mmsi),speed=M.motion(r).speed;return m.moving&&Number.isFinite(m.course)&&Number.isFinite(speed)&&speed>=.7;}).map(r=>r.mmsi)),ghostVessels=ghosts?movingVessels:new Set(),net=(flight?(approachers.size&&autoTrematage):(approachers.size&&(eta||autoTrematage)||list.some(r=>r.distance<=localRadius&&ghostVessels.has(r.mmsi)&&!visuals.get(r.mmsi).declared)))?getNetwork():null,points=[],trails=[];
  if(!flight){declaredCount=[...visuals.values()].filter(m=>m.declared).length;presentFerries();visibleVessels=new Set(list.map(r=>r.mmsi));if(document.getElementById('aisReceptionRows'))paintJournal();}
  for(const r of list){
   const local=r.distance<=localRadius,localNet=local?net:null;
   const measured=M.measure(r,minimumMove);if(local&&!measured.moving&&now-r.time<=90000&&behaviorOf(r))movementNotice?.remember(r.mmsi,r.time);const suspect=local&&!!r.previous&&now-r.time<=120000&&((!measured.moving&&(!Number.isFinite(r.speed)||r.speed<2))||(Number.isFinite(r.previous.course)&&Number.isFinite(r.course)&&M.angle(r.previous.course,r.course)>=45&&(r.speed??0)<7));r.midstream=false;if(suspect){const prior=waterChecks.get(r.mmsi);if(!prior||now-prior.at>15000||C.distance(prior,r)>5){const clearance=window.nauticAISWaterContext?.(r);waterChecks.set(r.mmsi,{lat:r.lat,lon:r.lon,at:now,clearance});}r.midstream=(waterChecks.get(r.mmsi)?.clearance??0)>=30;}
   if(flight){
    if(autoTrematage&&local)approachGate.update(r,!!(approachers.has(r.mmsi)&&net&&M.rearApproach(net,r,fix,now,autoMinutes)),now,()=>window.nauticAISTrematage?.()===true);
    continue;
   }
   const closing=approachers.has(r.mmsi),visual=visuals.get(r.mmsi),projecting=ghostVessels.has(r.mmsi)&&now>=(r.resetUntil||0),learned=local?ferryMemory?.get(r.mmsi):null;
   // A learned ferry route may be temporarily unusable (e.g. ambiguous branch).
   // Retain a short, explicitly approximate last-course projection instead of losing the ghost.
   const reset=ghostResets.get(r.mmsi)===r.time&&ghostVessels.has(r.mmsi)&&smooth&&(!projecting||transitions.has(r.mmsi));
   // Recalage is a drawing only, never a new received position or an ETA.
   const near=reset?M.advance(r,visual.course,5):null;
   const prediction=reset?{...near,course:visual.course,path:[{lat:r.lat,lon:r.lon},near],opacity:.42,approximate:true,reset:true}:projecting?(visual.declared?M.predict(null,r,now,Math.min(300,ghostMinutes*60),visual.course):learned?(F.forecast(learned,r,now,ghostMinutes*60)||M.predict(null,r,now,ghostMinutes*60,visual.course)):M.predict(localNet,r,now,ghostMinutes*60,visual.course)):null;
   if(!reset)ghostResets.delete(r.mmsi);
   const meeting=closing&&eta&&net?(M.encounter(net,r,fix,now)||M.closestPassage(net,r,fix,now)):null,minutes=meeting?'≈ '+Math.max(1,Math.round(meeting.seconds/60))+' min':'';
   if(autoTrematage&&local)approachGate.update(r,!!(closing&&net&&M.rearApproach(net,r,fix,now,autoMinutes)),now,()=>window.nauticAISTrematage?.()===true);
   if(!visible||remoteCenter||race||!vesselVisible(r))continue;
   const color=visual.moving?vesselColor(r.mmsi):'#768188',label=text(r,visual.declared);
   // One snapshot holds all three linked objects. Confirmed markers are above their ghosts.
   points.push({id:r.mmsi,lat:r.lat,lon:r.lon,label,ghost:false,color,stationary:visual.moving===false,dockDistance:r.distance,dockTime:r.time,dockFixAccuracy:r.positionAccuracy,dockSpeed:r.speed,dockAccuracy:visual.moving===false&&Number.isFinite(r.speed)&&r.speed<=.7&&now-r.time<=60000&&!r.snapshot?r.positionAccuracy:null,dockLength:r.lengthAtLeast?null:r.length,dockBeam:r.beamAtLeast?null:r.beam,course:visual.course,hullCourse:M.hullCourse(r,visual),hitSize:(z,angle)=>C.vesselHitSize(r,z,angle??visual.course),html:(b,angle,z,neutral)=>symbol(r,null,minutes,color,b,angle,visual,z,neutral),cargo3D:window.NauticCargo3D?.descriptor(r,1-vesselTransparency/100)??null});
   if(prediction){points.push({id:r.mmsi+'-ghost',lat:prediction.lat,lon:prediction.lon,ghost:true,reset:!!prediction.reset,color,course:prediction.course??visual.course,label:'TRAJET ESTIMÉ\n'+label,hitSize:(z,angle)=>C.vesselHitSize(r,z,angle??prediction.course??visual.course),html:(b,angle,z,neutral)=>symbol(r,prediction,prediction.approximate?'≈':'',color,b,angle,visual,z,neutral)});trails.push({type:'Feature',geometry:{type:'LineString',coordinates:prediction.path.map(p=>[p.lon,p.lat])},properties:{mmsi:r.mmsi,color,approximate:prediction.approximate,outline:lineOutline,dotted:lineDotted,lineOpacity:1-lineTransparency/100,startCourse:visual.course,endCourse:prediction.course??visual.course}});}
   let memory=trailMemory.get(r.mmsi);if(measured.moving&&movingVessels.has(r.mmsi)&&(!memory||memory.source.time!==r.time)){memory={source:{...r},color,course:measured.course,budget:150};trailMemory.set(r.mmsi,memory);}
   if(memory&&showRear){const forward=prediction?.path?.reduce((sum,p,i,a)=>sum+(i?C.distance(a[i-1],p):0),0)||0;memory.budget=Math.min(memory.budget,Math.max(0,150-forward));const tail=M.rearTrace(memory.source,prediction,now,memory.budget);for(let i=1;i<tail.length;i++){const a=tail[i-1].point,b=tail[i].point;trails.push({type:'Feature',geometry:{type:'LineString',coordinates:[[a.lon,a.lat],[b.lon,b.lat]]},properties:{mmsi:r.mmsi,color:memory.color,rear:true,rearTerminal:i===tail.length-1,fade:tail[i-1].opacity,outline:lineOutline,dotted:lineDotted,lineOpacity:1-lineTransparency/100,startCourse:M.bearing(a,b),endCourse:i===tail.length-1?memory.course:M.bearing(a,b)}});}}

  }
  if(flight){approachGate.prune(now);saveNotices();report();return;}
  for(const id of ghostResets.keys())if(!visible||!visibleVessels.has(id))ghostResets.delete(id);
  for(const [id,memory]of trailMemory)if(now-(memory.source.receivedAt??now)>=60000)trailMemory.delete(id);
  if(chartVisible&&remoteCenter&&!race){const localIds=new Set(points.map(p=>p.id));for(const r of remoteRows){if(now-r.time>300000||localIds.has(r.mmsi)||!vesselVisible(r))continue;
   const visual=M.visualProjection(r,minimumMove,now),color=remoteColor(r.mmsi),label=C.vesselCard(withDraught(r),'','AIS distant',uiCaption);
   points.push({id:r.mmsi,lat:r.lat,lon:r.lon,label,remote:true,ghost:false,color,stationary:visual.moving===false,dockAccuracy:visual.moving===false&&Number.isFinite(r.speed)&&r.speed<=.7&&now-r.time<=60000&&!r.snapshot?r.positionAccuracy:null,dockLength:r.lengthAtLeast?null:r.length,dockBeam:r.beamAtLeast?null:r.beam,course:visual.course,hullCourse:M.hullCourse(r,visual),hitSize:(z,angle)=>C.vesselHitSize(r,z,angle??visual.course),html:(b,angle,z,neutral)=>symbol(r,null,'',color,b,angle,visual,z,neutral),cargo3D:window.NauticCargo3D?.descriptor(r,1-vesselTransparency/100)??null});
   const prediction=ghosts&&visual.moving?M.predict(null,r,now,300,visual.course):null;
   if(prediction){points.push({id:r.mmsi+'-ghost',lat:prediction.lat,lon:prediction.lon,remote:true,ghost:true,color,course:prediction.course,label:'TRAJET ESTIMÉ\n'+label,hitSize:(z,angle)=>C.vesselHitSize(r,z,angle??prediction.course),html:(b,angle,z,neutral)=>symbol(r,prediction,'≈',color,b,angle,visual,z,neutral)});trails.push({type:'Feature',geometry:{type:'LineString',coordinates:prediction.path.map(p=>[p.lon,p.lat])},properties:{mmsi:r.mmsi,color,approximate:true,outline:lineOutline,dotted:true,lineOpacity:1-lineTransparency/100,startCourse:visual.course,endCourse:prediction.course}});}
  }}
  if(chartVisible&&race)for(const r of raceRows()){
   if(!r.raceVisible||!C.valid(r)||!vesselVisible(r))continue;
   const lifetime=window.NauticRace.predictionLifetime?.(r.reportMean,ghostMinutes*60)??300,visual=r.raceDated?M.visualProjection(r,minimumMove,now):{moving:false,course:null};
   const color=window.NauticRace.color(r.mmsi)||remoteColor(r.mmsi);
   const label=C.vesselCard(r,'',r.raceArchived?uiCaption('Arrivé')+' · '+uiCaption('Dernière position connue')+' · '+new Date(r.time).toLocaleString():'',uiCaption);
   points.push({id:r.mmsi,lat:r.lat,lon:r.lon,label,remote:true,raceSailboat:true,estimatedRank:r.estimatedRank,raceLeader:!r.raceArchived&&r.estimatedRank>=1&&r.estimatedRank<=3?(r.officialRank?'':'≈')+r.estimatedRank+' '+r.name:null,ghost:false,color,stationary:visual.moving===false,course:visual.course,hullCourse:r.raceDated?M.hullCourse(r,visual):null,hitSize:(z,angle)=>C.vesselHitSize(r,z,angle??visual.course),html:(b,angle,z,neutral)=>symbol(r,null,'',color,b,angle,visual,z,neutral||!r.raceDated),cargo3D:window.NauticCargo3D?.descriptor(r,(1-vesselTransparency/100)*r.raceOpacity)??null});
   const prediction=ghosts&&r.raceDated&&!r.raceArchived?window.NauticRace.prediction?.(r,M,now,lifetime):null;
   if(prediction){points.push({id:r.mmsi+'-ghost',lat:prediction.lat,lon:prediction.lon,remote:true,raceSailboat:true,ghost:true,color,course:prediction.course,hullCourse:prediction.course,cargo3D:window.NauticCargo3D?.descriptor(r,(1-ghostTransparency/100)*prediction.opacity/.42)??null,label:label,hitSize:(z,angle)=>C.vesselHitSize(r,z,angle??prediction.course),html:(b,angle,z,neutral)=>symbol(r,prediction,'≈',color,b,angle,visual,z,neutral)});trails.push({type:'Feature',geometry:{type:'LineString',coordinates:prediction.path.map(p=>[p.lon,p.lat])},properties:{mmsi:r.mmsi,color,raceTrace:'estimated',approximate:true,outline:lineOutline,dotted:true,lineOpacity:1-lineTransparency/100,startCourse:visual.course,endCourse:prediction.course}});}
   if(showRear)for(const coordinates of window.NauticRace.tracks?.(r.mmsi,now)||[])trails.push({type:'Feature',geometry:{type:'LineString',coordinates},properties:{mmsi:r.mmsi,color,raceTrace:'measured',dotted:false,lineOpacity:1-lineTransparency/100}});
  }
  points.sort((a,b)=>Number(b.ghost)-Number(a.ghost));
  approachGate.prune(now);saveNotices();
  window.nauticAISOverview?.(chartVisible&&!race?{world:true,overviewRadius:overviewRadiusKm,gps:C.valid(fix)?{lat:fix.lat,lon:fix.lon,radius:radiusKm}:null,remote:remoteCenter?{...remoteCenter,radius:radiusKm}:null,warning:C.valid(fix)?{lat:fix.lat,lon:fix.lon,radius:5}:null,ids:[...points.filter(p=>!p.ghost).map(p=>String(p.id)),...excludedShips],types:typeCodes.filter(t=>!excludedTypes.has(t))}:null);
  frameCache={geo:{type:'FeatureCollection',features:trails},points};presentFrame(now,force);scheduleAnimation();
  if(phase.startsWith('Flux actif')){const entries=journalEntries().filter(confirmedMove),recent=entries.filter(r=>now-r.time<=300000).length;phase='Flux actif · '+recent+' déplacement(s) confirmé(s)'+(entries.length>recent?' · '+(entries.length-recent)+' ancien(s)':'')+(!entries.length?' · en attente de déplacement':'');}report();
 }
 const transitions=new Map(),ghostResets=new Map();let frameCache={geo:{type:'FeatureCollection',features:[]},points:[]},presented={geo:{features:[]},points:[]},animationFrame=0,lastAnimationPaint=0;
 function beginCatchup(r,old){if(window.nauticFlightPriority||!M.measure(r,minimumMove).moving||!smooth||!old||!enabled||!foreground||document.hidden||r.time<old.time||r.time===old.time&&r.lat===old.lat&&r.lon===old.lon)return;
  const from=presented.points.find(p=>p.id===r.mmsi);if(!from||C.distance(from,r)<.5||C.distance(from,r)>2000||transitions.size>=12&&!transitions.has(r.mmsi))return;
  const oldGhost=ghosts?presented.points.find(p=>p.id===r.mmsi+'-ghost'):null,course=M.measure(r,minimumMove).course;
  const priorCourse=oldGhost?M.bearing(from,oldGhost):course,delta=(priorCourse-course+540)%360-180;
  // If the previous ghost is no longer ahead (e.g. a turn), do not drag it behind the hull.
  const forward=oldGhost&&Number.isFinite(course)&&Math.abs(delta)<80;
  if(oldGhost&&Number.isFinite(course))ghostResets.set(r.mmsi,r.time);else ghostResets.delete(r.mmsi);
  transitions.set(r.mmsi,{from:{lat:from.lat,lon:from.lon},to:{lat:r.lat,lon:r.lon},start:null,ghostLead:forward?Math.max(5,C.distance(from,oldGhost)):5,ghostDelta:forward?delta:0,course});
 }
 function scheduleAnimation(){if(!window.nauticStartupChartHidden&&!window.nauticFlightPriority&&!animationFrame&&transitions.size&&foreground&&!document.hidden)animationFrame=requestAnimationFrame(()=>{animationFrame=0;const now=Date.now();if(now-lastAnimationPaint>=50){lastAnimationPaint=now;presentFrame(now);}scheduleAnimation();});}
 function presentFrame(now,force=false){return window.nauticResources?window.nauticResources.measure('AIS',()=>presentAISFrame(now,force)):presentAISFrame(now,force);}
 function presentAISFrame(now,force=false){if(window.nauticFlightPriority&&!(window.nauticOrbitVisible&&force))return;const points=frameCache.points.map(p=>({...p})),features=[...frameCache.geo.features];
  for(const [id,t]of transitions){const point=points.find(p=>p.id===id);if(!point||point.remote||!smooth||!foreground||document.hidden){transitions.delete(id);continue;}if(t.start===null)t.start=now;const p=window.NauticAISTrails.interpolate(t.from,t.to,now-t.start);if(p.done){transitions.delete(id);continue;}Object.assign(point,{lat:p.lat,lon:p.lon,label:point.label});for(let i=0;i<features.length;i++){const f=features[i];if(f.properties.mmsi===id&&f.properties.rearTerminal){const coords=f.geometry.coordinates.map(c=>[...c]);coords[coords.length-1]=[p.lon,p.lat];features[i]={...f,geometry:{...f.geometry,coordinates:coords}};}}
   const target=points.find(g=>g.id===id+'-ghost'&&g.reset);
   if(target){
    const progress=p.progress;
    // Shrink the ghost's relative lead and turn it onto the new measured axis
    // while the hull catches up. The endpoints stay tied even when it overtakes the old ghost.
    const next=M.advance(p,(t.course+t.ghostDelta*(1-progress)+360)%360,5+(t.ghostLead-5)*(1-progress));
    Object.assign(target,{lat:next.lat,lon:next.lon,course:next.course});
    for(let i=0;i<features.length;i++){const f=features[i];if(f.properties.mmsi===id&&!f.properties.rear)features[i]={...f,properties:{...f.properties,endCourse:next.course},geometry:{...f.geometry,coordinates:[[p.lon,p.lat],[next.lon,next.lat]]}};}
   }
  }
  if(!raceActive())points.push(...(window.NauticCommunity?.points()||[]).filter(p=>!excludedShips.has(p.id)));
  const geo={type:'FeatureCollection',features},vector=window.nauticVectorAIS?.(geo,points)===true;presented={geo,points};
  if(typeof map!=='undefined'&&map&&window.L){
   if(!leaf){leaf=L.layerGroup().addTo(map);leafTrails=L.layerGroup().addTo(map);}leafTrails.clearLayers();
   const c=map.getCenter?.(),zoom=map.getZoom?.(),width=map.getSize?.()?.x,centre=c?{lat:c.lat,lon:c.lng}:null,chart=pts=>C.chartDisplay(pts,centre,zoom,width,256);
   const chartBounds=map.getBounds?.();const inView=p=>chartBounds?.contains?.([p.lat,p.lon])||chart(p).visible;
   const classicPoints=vector?[]:points.filter(inView);
   const ids=new Set(classicPoints.map(p=>p.id));for(const [id,m]of leafMarkers)if(!ids.has(id)){leaf.removeLayer(m);leafMarkers.delete(id);}
   if(!vector){
    const projected=features.filter(feature=>{const a=feature.geometry.coordinates[0];return !a||inView({lon:a[0],lat:a[1]});}).map(feature=>{const coords=feature.geometry.coordinates,project=p=>map.latLngToContainerPoint([p[1],p[0]]),axis=(at,course)=>{if(!Number.isFinite(course)||typeof map.latLngToContainerPoint!=='function')return null;const p=M.advance({lon:at[0],lat:at[1]},course,20),a=project(at),b=project([p.lon,p.lat]);return {x:b.x-a.x,y:b.y-a.y};};return {id:feature.properties.mmsi,feature,points:typeof map.latLngToContainerPoint==='function'?coords.map(project):[],axisStart:axis(coords[0],feature.properties.startCourse),axisEnd:axis(coords.at(-1),feature.properties.endCourse)};});
    const stacked=window.NauticAISTrails?.prepare(projected)||projected;
    for(const entry of stacked){const line=entry.feature,path=entry.points.length&&typeof map.containerPointToLatLng==='function'?entry.points.map(p=>map.containerPointToLatLng([p.x,p.y])):line.geometry.coordinates.map(p=>[p[1],p[0]]);if(entry.points.length<2&&typeof map.latLngToContainerPoint==='function')continue;for(const ink of window.NauticAISTrails.ink(line.properties))L.polyline(path,{color:ink.color,weight:ink.width,opacity:ink.opacity,dashArray:ink.dash,lineCap:'round',interactive:false}).addTo(leafTrails);}
    for(const p of classicPoints){const content=C.popupContent(document,p.label);const size=p.hitSize(zoom),maxSpan=Math.max(14,chart(p).maxSpan);
     // Keep the hit target readable; reduce only the visible distant silhouette.
     const html=p.html(0,null,zoom),factor=Math.min(1,maxSpan/Math.max(1,...size));
     const icon=L.divIcon({className:'nautic-ais-icon',html:factor<1?'<span style="display:inline-flex;transform:scale('+factor+')">'+html+'</span>':html,iconSize:size,iconAnchor:size.map(n=>n/2)});let marker=leafMarkers.get(p.id);
     if(!marker){marker=L.marker([p.lat,p.lon],{icon,zIndexOffset:p.ghost?0:1000}).bindPopup(content,{closeButton:false,className:'nautic-ais-vessel-popup'}).addTo(leaf);marker.on('popupopen',e=>{const popup=e.popup.getElement();if(popup)popup.addEventListener('click',event=>{event.stopPropagation();marker.closePopup();},{capture:true,once:true});});leafMarkers.set(p.id,marker);}else{marker.setLatLng([p.lat,p.lon]);marker.setIcon(icon);marker.setPopupContent(content);}
    }
   }
  }
 }
 function draw(){if(paint===null)paint=setTimeout(render,250);}
 window.addEventListener('nauticflightpriority',()=>{
  if(window.nauticFlightPriority){flightSeeded=frameCache.points.some(p=>p.raceSailboat&&!p.ghost);cancelAnimationFrame(animationFrame);animationFrame=0;transitions.clear();ghostResets.clear();}
  else{flightSeeded=false;draw();wideSnapshot();remoteSnapshot();}
 });
 if(typeof map!=='undefined')map?.on?.('zoomend moveend',()=>{if(enabled||window.NauticCommunity?.state().viewing)draw();});
 async function snapshot(force=false){
  if(!enabled||!foreground||document.hidden||!subscribed||typeof fetch!=='function'||snapshotRequest)return;
  const now=Date.now();if(!force&&(now-lastSnapshot<30000||now-lastPosition<30000))return;
  const reference=stream,center={...subscribed},controller=new AbortController();snapshotRequest=controller;lastSnapshot=now;
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{const response=await fetch('https://ais.openwaters.io/v1/vessels?bbox='+C.box(center).join(',')+'&max_age='+(ghosts||showOld?ghostMinutes:5)+'m',{signal:controller.signal,cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();
   if(reference!==stream||!enabled||!foreground)return;
   for(const f of data.features||[]){const id=String(f.properties?.mmsi??f.id),old=rows.get(id),r=snapshotReception(f,old,Date.now(),maxAge());if(r&&r!==old){rows.set(r.mmsi,r);wideIds.delete(r.mmsi);recordReception(r,old,'cache');lastPosition=Date.now();}}
   draw();
  }catch(_){/* Keep live SSE and existing valid positions; no invented fallback. */}
  finally{clearTimeout(timeout);if(snapshotRequest===controller)snapshotRequest=null;}
 }
 function clearWideRequest(){clearTimeout(wideTimer);wideTimer=0;wideRequest?.abort();wideRequest=null;}
 function dropWide(id){wideIds.delete(id);rows.delete(id);seenRecent.delete(id);trailMemory.delete(id);transitions.delete(id);ghostResets.delete(id);}
 function pruneWide(){
  const candidates=[],now=Date.now();
  for(const id of wideIds){const r=rows.get(id);if(!r||!C.valid(fix)||now-r.time>maxAge()||C.distance(fix,r)>radiusKm*1000){dropWide(id);continue;}if(insideLocal(r)){wideIds.delete(id);continue;}candidates.push({id,d:C.distance(fix,r)});}
  if(candidates.length>wideLimit)wideTruncated=true;const keep=new Set(C.selectWide(candidates,radiusKm,wideLimit).map(v=>v.id));for(const {id}of candidates)if(!keep.has(id))dropWide(id);
 }
 function setRadius(km){
  const next=Math.max(10,Math.min(500,Math.round(km/5)*5));if(!Number.isFinite(next)||next===radiusKm)return;
  radiusKm=next;window.NauticCommunity?.refreshScope();const slider=document.getElementById('aisRadius'),value=document.getElementById('aisRadiusValue');if(slider)slider.value=String(next);if(value)value.textContent=window.NauticUnits?.english()?window.NauticUnits.format(next,'km',1):next+' km';if(remoteCenter)selectRemote(remoteCenter);localStorage.setItem('nautic-ais-radius-km',String(radiusKm));clearWideRequest();lastWideSnapshot=0;wideTruncated=false;pruneWide();
  if(radiusKm===10)wideJournal?.clear();wideInfo();draw();
  // Only release/commit the slider, not every intermediate touch position.
  if(radiusKm>10)wideTimer=setTimeout(()=>{wideTimer=0;wideSnapshot(true);},450);
 }
 // One active remote request at a time; successive sectors are separated
 // by at least five seconds. Cancelling the range or hiding Nautic cancels the cycle.
 function widePause(ms,signal){return new Promise(resolve=>{if(signal.aborted){resolve(false);return;}const done=ok=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);resolve(ok);},cancel=()=>done(false),timer=setTimeout(()=>done(true),ms);signal.addEventListener('abort',cancel,{once:true});});}
 async function wideSnapshot(force=false){
  if(window.nauticFlightPriority)return;
  if(!enabled||!foreground||document.hidden||remoteCenter||raceActive()||!C.valid(fix)||radiusKm<=10||radiusKm>500||wideRequest||wideTimer||typeof fetch!=='function')return;
  const now=Date.now();if(!force&&now-lastWideSnapshot<(radiusKm>300?90000:wideEvery))return;
  const wait=wideMinGap-(now-lastWideAttempt);if(wait>0){wideTimer=setTimeout(()=>{wideTimer=0;wideSnapshot(force);},wait);return;}
  const centre={...fix},range=radiusKm,controller=new AbortController();let boxes;
  try{boxes=C.wideBoxes(centre,range*1000+1000);}catch(_){return;}
  wideRequest=controller;lastWideSnapshot=now;wideTruncated=false;
  const validCycle=()=>wideRequest===controller&&!controller.signal.aborted&&enabled&&foreground&&!document.hidden&&radiusKm===range&&C.valid(fix);
  try{
   for(let i=0;i<boxes.length;i++){
    if(i>0&&!await widePause(wideMinGap,controller.signal))break;
    if(!validCycle())break;lastWideAttempt=Date.now();
    const timeout=setTimeout(()=>controller.abort(),15000);
    try{
     const bbox=boxes[i],response=await fetch('https://ais.openwaters.io/v1/vessels?bbox='+bbox.join(',')+'&max_age='+(ghosts||showOld?ghostMinutes:5)+'m&max_age_moving='+(ghosts||showOld?ghostMinutes:5)+'m&kind=vessel',{signal:controller.signal,cache:'no-store'});
     if(!response.ok){if(response.status===429)break;continue;}
     const data=await response.json();if(!validCycle())break;
     const candidates=[];
     for(const f of data.features||[]){const xy=f.geometry?.coordinates,p={lat:xy?.[1],lon:xy?.[0]};if(!C.valid(p))continue;const d=C.distance(fix,p);if(d<=localRadius||d>radiusKm*1000)continue;candidates.push({f,d});}
     wideTruncated=wideTruncated||!!data.truncated||candidates.length>wideLimit;
     for(const {f}of C.selectWide(candidates,range,wideLimit)){
      const id=String(f.properties?.mmsi??f.id),old=rows.get(id),r=snapshotReception(f,old,Date.now(),maxAge());if(!r||r===old||!C.valid(r)||insideLocal(r)||C.distance(fix,r)>radiusKm*1000)continue;
      if(old&&r.time<old.time)continue;
      rows.set(r.mmsi,r);wideIds.add(r.mmsi);wideBehavior?.observe(r);
      if(Date.now()-r.time<=300000)seenRecent.add(r.mmsi);
      if(M.measure(r,minimumMove).moving)wideJournal?.record(r,old,Date.now(),'cache',minimumMove);
      else{transitions.delete(r.mmsi);ghostResets.delete(r.mmsi);}
     }
     pruneWide();wideInfo();draw();
    }catch(_){/* Existing positions expire normally; no fake data or notification. */}
    finally{clearTimeout(timeout);}
   }
  }finally{if(wideRequest===controller)wideRequest=null;}
 }

 function close(){snapshotRequest?.abort();snapshotRequest=null;cadence.pause();stream?.close();stream=null;subscribed=null;}
 function connect(){
  if(!enabled||!foreground||document.hidden){stopRemote();clearWideRequest();close();draw();return;}
  if(!C.valid(fix)){clearWideRequest();close();phase='Position GPS requise';draw();return;}
  if(stream&&subscribed&&C.distance(fix,subscribed)<500){pruneWide();draw();return;}
  close();let bbox;try{bbox=C.box(fix);}catch(e){phase=e.message;draw();return;}
  subscribed={...fix};phase='Connexion…';report();
  const source=new EventSource('https://ais.openwaters.io/v1/stream?bbox='+bbox.join(',')+'&snapshot=1');stream=source;snapshot(true);wideSnapshot();
  source.onmessage=e=>{if(stream!==source)return;let v;try{v=JSON.parse(e.data);}catch(_){return;}
   if(v.type==='welcome'){phase='Flux actif · en attente de positions';draw();return;}
   if(v.type==='error'){phase='Flux refusé';close();draw();return;}
   if(v.type==='event'){phase='Flux actif';received++;lastPacket=Date.now();}
   if(enabled)safetyLog?.record(v);
   if(enabled&&foreground&&!document.hidden&&safetyNotice?.observe(v,{now:Date.now(),fix,previous:rows.get(String(v.mmsi)),core:C})){attention?.flash('red');}
   const old=rows.get(String(v.mmsi)),r=parseReception(v,old,Date.now(),maxAge());if(r){rows.set(r.mmsi,r);wideIds.delete(r.mmsi);recordReception(r,old,'flux');if(!old||r.time>old.time){lastPosition=Date.now();cadence.observe(r);}}if(v.type==='event'&&(!r||r===old))rejected++;draw();
  };
  source.onerror=()=>{if(stream===source){cadence.pause();phase='Connexion interrompue · nouvelle tentative';draw();}};
 }
 function configure(value){enabled=value===true;localStorage.setItem('nautic-ais-enabled',String(enabled));if(!enabled){clearRemote();movementNotice?.clear();perimeter?.clear();clearTimeout(perimeterTimer);perimeterBanner.hidden=true;safetyNotice?.clear();tow?.clear();saveTow(true);towBanner.hidden=true;clearWideRequest();close();rows.clear();wideIds.clear();wideJournal?.clear();wideBehavior?.clear();wideBehaviorCache.clear();lastWideSnapshot=0;wideTruncated=false;trailMemory.clear();transitions.clear();ghostResets.clear();cancelAnimationFrame(animationFrame);animationFrame=0;approachGate.clear();cadence.clear();received=0;rejected=0;lastPosition=0;lastPacket=0;phase='Arrêté';}connect();draw();}
 window.nauticAISReplayBackground=events=>{if(!Array.isArray(events))return;for(const e of events.slice(-500))if(e?.type==='nautic-tow'){tow?.remember(e.tow);saveTow(true);if(Date.now()-e.tow?.time<=90000&&Date.now()>=e.tow.time)showTow(e.tow,true);}for(const e of events.slice(-500)){if(e?.type==='nautic-tow')continue;const time=Date.parse(e?.time);if(!Number.isFinite(time)||time>Date.now()+30000||Date.now()-time>86400000)continue;if(e.msg_type==='SafetyBroadcastMessage'){safetyLog?.record(e,true);continue;}if(!enabled)continue;const old=rows.get(String(e.mmsi)),r=parseReception(e,old,Date.now(),maxAge());if(r&&r!==old){rows.set(r.mmsi,r);wideIds.delete(r.mmsi);recordReception(r,old,'background');}}draw();};
 window.nauticAISStopWatch=()=>configure(false);
 window.nauticAISWatchSeed=()=>[...rows.values()].filter(r=>C.valid(fix)&&C.distance(fix,r)<=11000).slice(-300);
 window.nauticAISWatchKnown=()=>movementNotice?.saved()||[];
 window.nauticAISWatchTow=()=>tow?.saved()||null;
 window.nauticAISForeground=value=>{window.NauticCommunity?.foreground(value);window.nauticRaceForeground?.(value);foreground=String(value)!=='false';if(!foreground){saveTow(true);flushJournal();transitions.clear();ghostResets.clear();cancelAnimationFrame(animationFrame);animationFrame=0;}connect();if(foreground)remoteSnapshot();};
 window.addEventListener('nauticgpsfix',e=>{fix=e.detail;connect();});
 window.addEventListener('nautic-community-change',()=>{draw();report();paintJournal();});
 document.addEventListener('visibilitychange',connect);
 window.addEventListener('pagehide',()=>{stopRemote();clearWideRequest();close();});
 setInterval(()=>{if(!enabled)return;cadence.prune();for(const [id,r]of rows)if(Date.now()-r.time>maxAge()){rows.delete(id);wideIds.delete(id);seenRecent.delete(id);}pruneWide();connect();snapshot();wideSnapshot();remoteSnapshot();draw();},15000);
 setInterval(()=>{if(foreground&&!document.hidden&&((enabled&&rows.size)||raceActive()))draw();},1000);
 const content=document.getElementById('dialogContent');
 function settings(){
  const target=content?.querySelector('#aisLocalOptions');
  if(!target){
   if(content?.querySelector('#settingNetworkReport')&&!document.getElementById('settingAisLocalShortcut')){
    const shortcut=document.createElement('button');shortcut.id='settingAisLocalShortcut';shortcut.type='button';shortcut.textContent='⚙ Paramètres AIS';
    shortcut.onclick=()=>{if(document.querySelector('#settingsSave.nautic-dirty')){window.alert?.(window.NauticCatalog?.uiText('Enregistre ou ferme les paramètres avant de changer de menu.')||'Enregistre ou ferme les paramètres avant de changer de menu.');return;}openJournal();document.getElementById('aisLocalSettings')?.click();};
    content.append(shortcut);window.nauticNumberObjects?.();
   }
   return;
  }
  if(target.hidden||document.getElementById('settingAisTraffic'))return;
  const box=document.createElement('div'),label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.id='settingAisTraffic';input.checked=enabled;input.onchange=()=>configure(input.checked);label.append(input,' AIS expérimental · veille locale 10 km (Open Waters)');
  const note=document.createElement('small');note.id='settingAisTrafficState';box.append(label,note);target.append(box);const journalButton=document.createElement('button');journalButton.type='button';journalButton.id='settingAisReceptionLog';journalButton.textContent='Journal des réceptions AIS';journalButton.onclick=openJournal;box.append(journalButton);
  const moveRow=document.createElement('label'),moveSlider=document.createElement('input'),moveValue=document.createElement('output');moveRow.style.display='block';moveSlider.type='range';moveSlider.id='settingAisMinimumMove';moveSlider.min='1';moveSlider.max='100';moveSlider.step='1';moveSlider.value=String(minimumMove);moveValue.id='settingAisMinimumMoveValue';moveValue.textContent=minimumMove+' m';moveSlider.oninput=()=>{minimumMove=Number(moveSlider.value);moveValue.textContent=minimumMove+' m';localStorage.setItem('nautic-ais-minimum-move',String(minimumMove));draw();paintJournal();};moveRow.append('Déplacement minimal entre relevés : ',moveValue,moveSlider);box.append(moveRow);
  for(const [id,valueId,title,key,value,set]of [['settingAisVesselTransparency','settingAisVesselTransparencyValue','Transparence des bateaux réels','nautic-ais-vessel-transparency',vesselTransparency,v=>vesselTransparency=v],['settingAisGhostTransparency','settingAisGhostTransparencyValue','Transparence du bateau fantôme','nautic-ais-ghost-transparency',ghostTransparency,v=>ghostTransparency=v],['settingAisLineTransparency','settingAisLineTransparencyValue','Transparence des lignes fantômes','nautic-ais-line-transparency',lineTransparency,v=>lineTransparency=v]]){const row=document.createElement('label'),slider=document.createElement('input'),readout=document.createElement('output');row.style.display='block';slider.type='range';slider.id=id;slider.min='0';slider.max=id==='settingAisVesselTransparency'?'60':'100';slider.step='1';slider.value=String(value);readout.id=valueId;readout.textContent=value+' %';slider.oninput=()=>{const v=Number(slider.value);set(v);readout.textContent=v+' %';localStorage.setItem(key,String(v));draw();};row.append(title+' : ',readout,slider);box.append(row);}
  const controls=[['settingAisShowRear','Afficher les tracés arrière',showRear,'nautic-ais-show-rear',v=>showRear=v],['settingAisFerryRoutes','Parcours de bacs / navettes appris et mémorisés',ferryRoutesEnabled,'nautic-ais-ferry-routes',v=>ferryRoutesEnabled=v],['settingAisMovementSound','Nouveau bateau en mouvement · alertes groupées',movementSound,'nautic-ais-movement-sound',v=>movementSound=v],['settingAisLineOutline','Entourage sombre des lignes',lineOutline,'nautic-ais-outline',v=>lineOutline=v],['settingAisLineDotted','Lignes en pointillés serrés',lineDotted,'nautic-ais-dotted',v=>lineDotted=v],['settingAisSmooth','Rattrapage visuel rapide à réception',smooth,'nautic-ais-smooth',v=>{smooth=v;if(!v){transitions.clear();ghostResets.clear();}}],['settingAisShowOld','Charger aussi les positions déjà anciennes à la connexion',showOld,'nautic-ais-show-old',v=>{showOld=v;snapshot(true);}],['settingAisGhosts','Bateau fantôme et parcours estimé',ghosts,'nautic-ais-ghosts',v=>{ghosts=v;if(!v)ghostResets.clear();}],['settingAisEta','Temps estimé de croisement ou rattrapage',eta,'nautic-ais-eta',v=>eta=v],['settingAisTrematage','Trématage automatique sur rattrapage AIS',autoTrematage,'nautic-ais-trematage',v=>{autoTrematage=v;approachGate.clear();}]];
  for(const [id,title,value,key,set]of controls){const row=document.createElement('label'),check=document.createElement('input');row.style.display='block';check.type='checkbox';check.id=id;check.checked=value;check.onchange=()=>{set(check.checked);localStorage.setItem(key,String(check.checked));draw();};row.append(check,title);box.append(row);}
  const ferryButton=document.createElement('button');ferryButton.type='button';ferryButton.id='settingAisFerryMemory';ferryButton.textContent='Parcours de navettes mémorisés';ferryButton.onclick=openFerries;box.append(ferryButton);
  const delayRow=document.createElement('label'),delay=document.createElement('input'),readout=document.createElement('output');delayRow.style.display='block';delay.type='range';delay.id='settingAisTrematageMinutes';delay.min='.5';delay.max='15';delay.step='.5';delay.value=String(autoMinutes);readout.id='settingAisTrematageDelay';const update=()=>{autoMinutes=Number(delay.value);readout.textContent=autoMinutes.toLocaleString('fr-FR')+' min';localStorage.setItem('nautic-ais-trematage-minutes',String(autoMinutes));};delay.oninput=update;readout.textContent=autoMinutes.toLocaleString('fr-FR')+' min';delayRow.append('Déclencher Trématage à moins de ',readout,delay);box.append(delayRow);
  const lifeRow=document.createElement('label'),life=document.createElement('input'),lifeValue=document.createElement('output');lifeRow.style.display='block';life.type='range';life.id='settingAisGhostMinutes';life.min='5';life.max='60';life.step='5';life.value=String(ghostMinutes);lifeValue.id='settingAisGhostDuration';lifeValue.textContent=ghostMinutes+' min';life.oninput=()=>{ghostMinutes=Number(life.value);lifeValue.textContent=ghostMinutes+' min';localStorage.setItem('nautic-ais-ghost-minutes',String(ghostMinutes));draw();};life.onchange=()=>snapshot(true);lifeRow.append('Survie du fantôme sans nouveau relevé : ',lifeValue,life);box.append(lifeRow);
  const help=document.createElement('small');help.textContent='Transparence : 0 % opaque ; bateaux réels limités à 60 %, fantômes et lignes jusqu’à 100 %. Le vieillissement atténue encore le fantôme et la trace arrière. Une couleur par bateau en mouvement, commune à sa position reçue, son fantôme et sa ligne, qu’il se rapproche ou s’éloigne. Les dernières positions déjà reçues restent visibles pendant la durée sélectionnée, avec leur ancienneté. L’option 954 autorise aussi le chargement de positions déjà anciennes. Un GPS ancien conserve le secteur affiché ; les automatismes exigent un GPS récent. Le fantôme survit 30 minutes par défaut ; ≈ signale une poursuite approximative au dernier cap si le tracé manque, limitée à 100 m ou une minute d’avance puis figée jusqu’au nouveau relevé. Hors du fleuve, le temps indique un passage au plus près, pas une rencontre à terre ; les ouvrages inconnus ne peuvent pas être pris en compte. Un cercle neutre signale une immobilité ou manœuvre possible à au moins 30 m des rives cartographiées, uniquement quand leur géométrie est disponible. Trématage automatique : deux relevés AIS concordants, approche arrière, cap et GPS récents requis ; une seule commande par approche, sans arrêt automatique.';box.append(help);
  const groups=[['Réception et journal',['settingAisTraffic','settingAisMovementSound','settingAisReceptionLog','settingAisMinimumMove','settingAisShowOld']],['Bateaux et projections',['settingAisGhosts','settingAisGhostMinutes','settingAisVesselTransparency','settingAisGhostTransparency','settingAisSmooth']],['Tracés',['settingAisShowRear','settingAisFerryRoutes','settingAisFerryMemory','settingAisLineTransparency','settingAisLineOutline','settingAisLineDotted']],['Rencontres et Trématage',['settingAisEta','settingAisTrematage','settingAisTrematageMinutes']]];
  for(const [title,ids]of groups){const section=document.createElement('details'),heading=document.createElement('summary');heading.textContent=title;section.open=true;section.style.cssText='margin:10px 0;padding:8px 0;border-top:1px solid #ffffff30';section.append(heading);for(const id of ids){const control=document.getElementById(id);if(control)section.append(control.closest('label')||control);}box.insertBefore(section,help);}report();window.nauticNumberObjects?.();
 }
 if(content)new MutationObserver(settings).observe(content,{childList:true});
 new MutationObserver(()=>{draw();}).observe(wrap,{attributes:true,attributeFilter:['class']});
 window.addEventListener('nauticaisready',draw);window.addEventListener('nauticstartupmap',draw);report();
})();
