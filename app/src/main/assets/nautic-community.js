/* CheersBoat opt-in community positions. Never merge these reports into VHF AIS safety data. */
(function(root){
 'use strict';
 const TTL=90000;
 const within=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 const freshFix=(p,now=Date.now())=>!!p&&within(p.lat,-85,85)&&within(p.lon,-180,180)&&within(p.acc,0,50)&&within(p.sourceTime??p.t,now-30000,now+5000);
 const coarse=p=>({lat:Math.round(p.lat*20)/20,lon:Math.round(p.lon*20)/20});
 const range=(v,min,max,fallback)=>within(v,min,max)?v:fallback;
 const scopeOf=(value={})=>({radius:range(value.radius,10,500,15),overview:range(value.overview,10,10000,10000),remote:within(value.remote?.lat,-85,85)&&within(value.remote?.lon,-180,180)?{lat:value.remote.lat,lon:value.remote.lon}:null});
 const distance=(a,b)=>{const rad=n=>n*Math.PI/180,dlat=rad(a.lat-b.lat),dlon=rad(a.lon-b.lon),h=Math.sin(dlat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dlon/2)**2;return 12742*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));};
 const visibleRange=(r,center,scope)=>distance(r,center)<=Math.max(scope.radius,scope.overview);
 const tr=s=>root.NauticCatalog?.uiText(s)||s;
 function rowFrom(value,now=Date.now()){
  const b=value?.boat,t=Date.parse(value?.updated_at);
  if(!/^[a-f0-9]{64}$/.test(value?.id||'')||!b||typeof b.name!=='string'||!b.name.trim()||b.name.length>48||!within(b.lat,-85,85)||!within(b.lon,-180,180)||!within(t,now-TTL,now+5000)||!within(b.fixTime,now-TTL,now+5000))return null;
  return {id:value.id,time:Math.min(t,b.fixTime),name:b.name,lat:b.lat,lon:b.lon,accuracy:within(b.accuracy,0,50)?b.accuracy:null,speed:within(b.speed,0,100)?b.speed:null,course:within(b.course,0,359.999999)?b.course:null,
   length:within(b.length,1,100)?b.length:null,beam:within(b.beam,.5,30)?b.beam:null,destination:typeof b.destination==='string'?b.destination.slice(0,64):'',status:['navigation','amarrage','mouillage'].includes(b.status)?b.status:''};
 }
 function payload(p,profile,now=Date.now()){
  if(!freshFix(p,now)||!profile?.name?.trim())return null;
  return {...profile,lat:p.lat,lon:p.lon,accuracy:p.acc,fixTime:p.sourceTime??p.t,speed:within(p.speed,0,100/3.6)?p.speed*3.6:null,course:within(p.head,0,359.999999)?p.head:null};
 }
 function point(r,now=Date.now(),distant=false){
  const dimensions=[r.length,r.beam].filter(v=>v!==null);
  const label=[r.name,r.own?tr('Ma position')+(r.ownShared===false?' · '+tr('Position locale · non partagée'):''):null,'CB · '+tr('Position communautaire — non AIS VHF'),r.length!==null&&r.beam!==null?dimensions.join(' × ')+' m':'',r.speed===null?'':r.speed.toFixed(1)+' km/h',r.course===null?'':Math.round(r.course)%360+'°',r.status?tr(({navigation:'Navigation',amarrage:'Amarrage',mouillage:'Mouillage'})[r.status]):'',r.destination,Math.max(0,Math.floor((now-r.time)/1000))+' s',r.accuracy===null?'':'GPS ±'+Math.round(r.accuracy)+' m'].filter(Boolean).join('\n');
  return {id:'cb-'+r.id,community:true,communityOwn:r.own===true,communityDistant:distant,lat:r.lat,lon:r.lon,label,remote:true,ghost:false,color:'#00d7c6',stationary:r.speed!==null&&r.speed<.7,course:r.course,hullCourse:r.course,
   hitSize:zoom=>r.own?[48,48]:distant&&!(zoom>=13)?[24,24]:[34,38],html:(_bearing,angle,zoom)=>r.own?'<span class="nautic-community-own" style="position:relative;display:block;width:40px;height:40px;border:2px solid '+(r.ownShared===false?'#aab8bf':'#00d7c6')+';border-radius:50%;box-shadow:0 0 0 1px #073a41;flex:none"><span style="position:absolute;left:100%;top:50%;transform:translateY(-50%);white-space:nowrap;color:#fff;font:bold 10px sans-serif;padding:2px 3px;border:1px solid #00d7c6;background:#073a41;border-radius:4px">'+(r.ownShared===false?'GPS':'CB')+'</span></span>':distant&&!(zoom>=13)?'<span style="display:block;width:8px;height:8px;border:1px solid #073a41;background:#00d7c6;border-radius:50%"></span>':'<span style="display:inline-flex;flex-direction:column;align-items:center;color:#fff;font:bold 10px sans-serif"><span style="display:block;width:13px;height:20px;clip-path:polygon(50% 0,100% 42%,100% 100%,0 100%,0 42%);background:#00d7c6;border-radius:4px;transform:rotate('+(Number.isFinite(angle)?angle:Number.isFinite(r.course)?r.course-_bearing:0)+'deg)"></span><span style="padding:1px 3px;border:1px solid #00d7c6;background:#073a41;border-radius:4px">CB</span></span>'};
 }
 function arrivalGate(){const seen=new Map();return (list,now=Date.now(),seed=false)=>{const arrived=[];for(const [id,t]of seen)if(now-t>TTL)seen.delete(id);for(const r of list){if(r.own)continue;if(!seen.has(r.id)&&!seed)arrived.push(r);seen.set(r.id,now);}return arrived;};}
 const core={arrivalGate,TTL,freshFix,coarse,rowFrom,payload,point,scopeOf,distance,visibleRange};
 if(typeof module!=='undefined'&&module.exports){module.exports=core;return;}
 if(!root.document)return;
 const doc=root.document,config=root.NauticCommunityConfig;
 let viewing=false,fore=true,fix=null,session=null,ownId=null,ownRow=null,profile=null,rows=[],lastRead=0,lastWrite=0,readBusy=false,writeJob=null,epoch=0,writeState='',readState='',stopWarningUntil=0;
 let scope=scopeOf(),scopeKey='',nativePending=false,nativeActive=false,alerts=false,arrival=arrivalGate(),alertTimer=0;
 const native=root.NauticAndroid,hasNative=typeof native?.communityShareStart==='function'&&typeof native?.communityShareState==='function';
 try{alerts=localStorage.getItem('nautic-community-alerts')==='true';}catch(_){}
  function syncNative(){
  if(!hasNative||nativePending)return;
  try{const state=JSON.parse(native.communityShareState()),was=nativeActive;nativeActive=state.active===true;
   if(nativeActive){session='native';if(!was)viewing=true;}
   else if(session==='native')session=null;
   const candidate=state.row?rowFrom(state.row):null,previous=ownRow?.time,oldState=writeState;
   if(state.id)ownId=state.id;
   ownRow=nativeActive&&candidate?{...candidate,own:true,ownShared:true}:null;
   writeState=state.status==='Désactivé'?(was?'':writeState):state.status||'';
   if(was!==nativeActive||previous!==ownRow?.time||oldState!==writeState)changed();
  }catch(_){}
 }
 function alertNew(rows){if(!alerts||!active())return;const found=arrival(rows);if(!found.length)return;
  const wrap=doc.getElementById('mapWrap');if(!wrap)return;
  let banner=doc.getElementById('nauticCommunityAlert');if(!banner){banner=doc.createElement('div');banner.id='nauticCommunityAlert';banner.setAttribute('role','status');wrap.append(banner);}
  banner.textContent=tr('Nouveau bateau CB')+' · '+found.map(r=>r.name).join(', ');banner.hidden=false;clearTimeout(alertTimer);
  alertTimer=setTimeout(()=>{banner.hidden=true;},10000);try{native?.commandSound?.();}catch(_){}
 }
 function setAlerts(value){alerts=!!value;arrival=arrivalGate();arrival(receivedRows(),Date.now(),true);try{localStorage.setItem('nautic-community-alerts',String(alerts));}catch(_){}}
 const active=()=>fore&&!doc.hidden;
 const center=()=>scope.remote||fix;
 const centerReady=now=>!!scope.remote||freshFix(fix,now);
 function syncScope(){
  const next=scopeOf(root.nauticCommunityAisScope?.()),key=JSON.stringify(next);
  if(key===scopeKey)return false;
  scope=next;scopeKey=key;epoch++;rows=[];lastRead=0;readState='Recherche…';return true;
 }
 function refreshScope(){if(syncScope()){changed();tick();}}

 const changed=()=>{syncOwnBadge();root.dispatchEvent(new CustomEvent('nautic-community-change'));};
 function receivedRows(){const c=center(),now=Date.now();return viewing&&active()&&c&&centerReady(now)?rows.filter(r=>r.id!==ownId&&now-r.time<=TTL&&visibleRange(r,c,scope)):[];}
 // An acknowledgement is necessary: a local GPS fix alone is not a shared position.
 function sharedOwn(){const c=center(),now=Date.now();return active()&&session&&ownRow&&now-ownRow.time<=TTL&&c&&visibleRange(ownRow,c,scope)?{...ownRow,ownShared:true}:null;}
 function localOwn(){const c=center(),now=Date.now();if(!active()||!viewing&&!session||!freshFix(fix,now)||!c||!visibleRange(fix,c,scope))return null;
  const p=defaultProfile(),b=payload(fix,{...p,name:p.name||tr('Ma position')},now);if(!b)return null;
  return {id:ownId||'local',time:b.fixTime,...b,own:true,ownShared:!!sharedOwn()};
 }
 function ownDisplay(){return localOwn()||sharedOwn();}
 function syncOwnBadge(){const b=doc.getElementById('mapBoat');if(!b)return;const own=ownDisplay();b.dataset.communityOwn=own?(own.ownShared?'shared':'local'):'';}
 function displayRows(){const own=ownDisplay();return [...(own?[own]:[]),...receivedRows()];}
 function state(){return {viewing,sharing:!!session,writeState,readState,count:receivedRows().length,ownVisible:!!ownDisplay(),alerts};}
 function status(){if(!viewing&&!session)return '';const count=receivedRows().length;return 'CB · '+(ownDisplay()?tr('Ma position')+' · ':'')+count+' '+(count===1?tr('position reçue'):tr('positions reçues'))+(readState?' · '+tr(readState):'');}
 function sharingStatus(){return tr('Partage')+' : '+tr(session?writeState||'En attente du GPS':stopWarningUntil>Date.now()?'Arrêt demandé · expiration automatique':writeState||'Désactivé');}
 function receptionStatus(){return viewing?status():tr('Réception désactivée');}
 function vessels(){return displayRows().map(r=>({...r,mmsi:'cb-'+r.id,community:true,received:r.time}));}
 function points(){if(doc.getElementById('mapWrap')?.classList.contains('nautic-no-chart'))return[];const c=center(),b=doc.getElementById('mapBoat');return displayRows().filter(r=>!r.own||!b||b.hidden||!freshFix(fix)).map(r=>point(r,Date.now(),distance(r,c)>scope.radius));}
 async function request(body,keepalive=false){
  if(!config?.url||!config?.key)throw Error('configuration');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
   const r=await fetch(config.url,{method:'POST',headers:{apikey:config.key,Authorization:'Bearer '+config.key,'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body),signal:controller.signal,keepalive});
   if(!r.ok)throw Error('unavailable');return await r.json();
  }finally{clearTimeout(timer);}
 }
 function newToken(){return Array.from(root.crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');}
 async function stop(){
  const token=session,prior=writeJob;
  if(hasNative){nativePending=true;nativeActive=false;session=null;ownRow=null;writeState='';try{native.communityShareStop();}catch(_){}setTimeout(()=>{nativePending=false;syncNative();},1000);changed();return;}
  session=null;ownRow=null;writeState='';changed();
  if(!token)return;
  // Serialize deletion behind any in-flight write. Server tombstone rejects delayed writes.
  try{await prior;}catch(_){}
  try{await request({action:'stop',token},true);}catch(_){stopWarningUntil=Date.now()+TTL+10000;changed();}
 }
 function setViewing(value){viewing=!!value;epoch++;rows=[];lastRead=0;readState=value?'En attente du GPS':'';if(!viewing&&!hasNative)void stop();changed();tick();}
 function start(p){
  if(!active()||session||!p.name)return false;
  if(hasNative){session='native';nativePending=true;profile=p;viewing=true;writeState='En attente du GPS';try{native.communityShareStart(JSON.stringify(p));}catch(_){nativePending=false;session=null;writeState='Diffusion indisponible';return false;}changed();return true;}
  try{session=newToken();}catch(_){return false;}
  profile=p;ownId=null;ownRow=null;rows=[];viewing=true;lastWrite=0;lastRead=0;readState='En attente du GPS';writeState='En attente du GPS';changed();tick();return true;
 }
 function foreground(value){fore=String(value)!=='false';if(!fore){epoch++;rows=[];if(!hasNative)void stop();}else{lastRead=0;tick();}changed();}
 async function read(now){
  if(!viewing||!active()||!centerReady(now)||readBusy||now-lastRead<20000)return;
  readBusy=true;lastRead=now;const generation=epoch;if(readState==='En attente du GPS'){readState='Recherche…';changed();}
  try{const result=await request({action:'nearby',...coarse(center()),radius:Math.max(scope.radius,scope.overview)});if(generation!==epoch||!viewing||!active())return;syncNative();rows=(Array.isArray(result.boats)?result.boats:[]).slice(0,120).map(v=>rowFrom(v)).filter(r=>r&&center()&&visibleRange(r,center(),scope));readState='';alertNew(receivedRows());}
  catch(_){if(generation===epoch){rows=[];readState='Réseau communautaire indisponible';}}
  finally{readBusy=false;changed();}
 }
 function tick(){
  syncNative();const now=Date.now(),before=rows.length;if(ownRow&&now-ownRow.time>TTL){ownRow=null;changed();}if(syncScope())changed();if(stopWarningUntil&&now>=stopWarningUntil){stopWarningUntil=0;changed();}rows=rows.filter(r=>now-r.time<=TTL);if(rows.length!==before)changed();
  if(!active())return;
  if(viewing&&!centerReady(now)&&readState!=='En attente du GPS'){readState='En attente du GPS';changed();}
  if(!hasNative&&session&&!freshFix(fix,now)){if(writeState!=='En attente du GPS'){writeState='En attente du GPS';changed();}}
  if(!hasNative&&session&&!writeJob&&now-lastWrite>=15000){
   const boat=payload(fix,profile,now);if(boat){const token=session;lastWrite=now;
    writeJob=request({action:'publish',token,boat}).then(r=>{if(session===token){if(r.ok!==true||!(/^[a-f0-9]{64}$/).test(r.id||''))throw Error('acknowledgement');ownId=r.id;const confirmed=rowFrom({id:r.id,boat,updated_at:new Date().toISOString()});ownRow=confirmed?{...confirmed,own:true}:null;writeState='Position partagée';changed();}}).catch(()=>{if(session===token){writeState='Diffusion indisponible';changed();}}).finally(()=>{writeJob=null;});
   }
  }
  syncOwnBadge();void read(now);
 }
 const clean=(v,n)=>String(v||'').replace(/[\x00-\x1f\x7f]/g,'').trim().slice(0,n);
 function defaultProfile(){
  let p={},boat={};try{p=JSON.parse(localStorage.getItem('nautic-community-profile')||'{}');boat=JSON.parse(localStorage.getItem('nautic-extensions')||'{}');}catch(_){}
  return {name:clean(p.name||boat.boatName,48),destination:clean(p.destination,64),length:p.length??null,beam:p.beam??null,status:p.status||''};
 }
 function open(back){
  if(typeof modal!=='function')return;
  modal(tr('Réseau CheersBoat'),'<div id="communityPanel"></div>');
  const panel=doc.getElementById('communityPanel');if(!panel)return;panel.style.cssText='display:grid;gap:8px;';
  const add=(tag,text,parent=panel)=>{const n=doc.createElement(tag);if(text)n.textContent=tr(text);parent.append(n);return n;};
  const button=(text,action,parent=panel)=>{const b=add('button',text,parent);b.type='button';b.onclick=action;return b;};
  const refresh=()=>{if(!panel.isConnected)return;panel.dataset.nativeSharing=String(!!session)+':'+String(writeState==='Notifications indisponibles');panel.replaceChildren();
   add('p','Positions déclarées par les téléphones. Ne remplace pas l’AIS VHF.');
   add('p',tr('Rayon AIS · GPS')+' : '+scope.radius+' km · '+tr('Points AIS lointains')+' : '+scope.overview+' km');
   const reception=add('p',null);reception.dataset.communityStatus='reception';reception.textContent=receptionStatus();
   const sharing=add('p',null);sharing.dataset.communityStatus='sharing';sharing.textContent=sharingStatus();
   if(hasNative&&writeState==='Notifications indisponibles')button('Ouvrir les réglages des notifications',()=>native.communityNotificationSettings?.());
   const alertLabel=add('label',null);alertLabel.style.cssText='display:flex;align-items:center;gap:8px;';const alertInput=doc.createElement('input');alertInput.type='checkbox';alertInput.style.width='auto';alertInput.checked=alerts;alertInput.onchange=()=>setAlerts(alertInput.checked);const alertText=doc.createElement('span');alertText.textContent=tr('Avertir à l’apparition d’un bateau CB');alertLabel.append(alertInput,alertText);
   if(!viewing){add('p','La réception interroge le serveur avec ta zone GPS approximative.');button('Voir les bateaux',()=>{setViewing(true);refresh();});}
   else button('Arrêter la réception',()=>{setViewing(false);refresh();});
   if(session){button('Arrêter le partage',()=>{void stop();refresh();});}
   else button('Partager ma position',showProfile);
   if(back)button('Retour',back);
  };
  function showProfile(){
   panel.replaceChildren();
   const p=defaultProfile();
   add('p',hasNative?'Ta position exacte et les informations ci-dessous seront publiques, même en arrière-plan. Arrête le partage dans CheersBoat ou depuis la notification.':'Les informations ci-dessous et ta position exacte seront publiques sur ce réseau. Le partage s’arrête lorsque l’application passe en arrière-plan.');
   function field(label,key,type,max){const l=add('label',label),f=doc.createElement('input');f.type=type;if(type==='text')f.maxLength=max;else{f.step='.1';f.min=key==='length'?'1':'.5';f.max=String(max);}f.value=p[key]??'';l.append(f);return f;}
   const name=field('Nom du bateau','name','text',48),length=field('Longueur (m)','length','number',100),beam=field('Largeur (m)','beam','number',30),destination=field('Destination','destination','text',64);
   const l=add('label','Statut'),select=doc.createElement('select');for(const [v,s]of [['','Non renseigné'],['navigation','Navigation'],['amarrage','Amarrage'],['mouillage','Mouillage']]){const o=add('option',s,select);o.value=v;}select.value=p.status;l.append(select);
   const error=add('p','');
   button('Confirmer le partage',()=>{
    const v={name:clean(name.value,48),destination:clean(destination.value,64),length:length.value===''?null:Number(length.value),beam:beam.value===''?null:Number(beam.value),status:select.value};
    if(!v.name||v.length!==null&&!within(v.length,1,100)||v.beam!==null&&!within(v.beam,.5,30)){error.textContent=tr('Vérifie le nom et les dimensions.');return;}
    if(!start(v)){error.textContent=tr('Diffusion indisponible');return;}try{localStorage.setItem('nautic-community-profile',JSON.stringify(v));}catch(_){}refresh();
   });
   button('Annuler',refresh);
  }
  // Update only the visible status without resetting a profile currently being edited.
  const listener=()=>{if(!panel.isConnected){root.removeEventListener('nautic-community-change',listener);return;}const reception=panel.querySelector('[data-community-status="reception"]'),sharing=panel.querySelector('[data-community-status="sharing"]');if(reception)reception.textContent=receptionStatus();if(sharing)sharing.textContent=sharingStatus();if(hasNative&&sharing&&panel.dataset.nativeSharing!==String(!!session)+':'+String(writeState==='Notifications indisponibles')){panel.dataset.nativeSharing=String(!!session)+':'+String(writeState==='Notifications indisponibles');refresh();}};
  root.addEventListener('nautic-community-change',listener);refresh();
 }
 root.nauticCommunityStartResult=error=>{nativePending=false;if(error){session=null;nativeActive=false;writeState=String(error);changed();}else{syncNative();tick();}};
 root.NauticCommunity={state,status,points,vessels,foreground,open,refreshScope};
 root.addEventListener('nauticgpsfix',e=>{fix=e.detail;tick();});
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){epoch++;rows=[];if(!hasNative)void stop();changed();}else{lastRead=0;tick();}});
 root.addEventListener('pagehide',()=>{if(!hasNative)void stop();});
 setInterval(tick,5000);if(hasNative)syncNative();
})(typeof window==='undefined'?globalThis:window);
