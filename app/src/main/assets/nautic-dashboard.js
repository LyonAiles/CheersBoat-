/* Compact dashboard and native local camera previews. */
(()=>{
 const $=id=>document.getElementById(id),bridge=window.NauticAndroid;
 const call=(name,...args)=>{if(bridge&&typeof bridge[name]==='function')return bridge[name](...args);};
 const logOperation=(object,code,detail)=>call('logOperation',object,code,detail);
 const icon=(id,symbol,label)=>{const e=$(id);if(!e)return;e.textContent=symbol;e.title=label;e.setAttribute('aria-label',label);};
 icon('nauticExitButton','−','Réduire CheersBoat');icon('nauticPlugsButton','🔌','Prises');icon('nauticContactsButton','☎↶','Derniers appels');
 const exit=$('nauticExitButton');if(exit)exit.innerHTML='<svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true"><path d="M5 15h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
 const compass=$('compass');if(compass){compass.innerHTML='<svg viewBox="0 0 24 40" width="20" height="32" aria-hidden="true"><path d="M12 1L23 22L12 18Z" fill="#ff6370" stroke="#fff" stroke-width="1"/><path d="M12 1L1 22L12 18Z" fill="#ffe4e7" stroke="#fff" stroke-width="1"/><path d="M1 22L12 39L23 22L12 18Z" fill="#9dd9e7" stroke="#fff" stroke-width="1"/></svg>';compass.title='52 · Nord';compass.setAttribute('aria-label','Nord');}
 const headerControls=$('nauticHeaderControls'),contacts=$('nauticContactsButton');
 if(contacts)contacts.remove();
 const slot=$('nauticCallsSlot');if(slot){
  const handset='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 6l8 9-5 5c3 6 7 10 13 13l5-5 9 8-4 7C22 45 3 26 5 10z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>';
  const headset='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 25v-6a16 16 0 0 1 32 0v9m0 5c0 7-6 10-13 10" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><rect x="5" y="21" width="9" height="15" rx="4" fill="currentColor"/><rect x="34" y="21" width="9" height="15" rx="4" fill="currentColor"/><rect x="20" y="39" width="10" height="6" rx="3" fill="currentColor"/></svg>';
  slot.innerHTML='<button type="button" id="dashboardPhone" aria-label="Téléphone" title="Téléphone">'+handset+'<span data-no-i18n class="dashboard-phone-contact" hidden></span><small data-no-i18n class="dashboard-phone-time" hidden></small><span class="dashboard-mousse-label" data-no-i18n></span><span class="dashboard-phone-voice" aria-hidden="true" hidden>🎙</span></button>';
  const phone=$('dashboardPhone'),badge=phone.querySelector('small');let timer=null,held=false,origin=null,pointer=null,activeCall=null,clock=null;
  const cancel=()=>{clearTimeout(timer);timer=null;origin=null;pointer=null;};
  const tick=()=>{if(!activeCall)return;if(activeCall.ringing){badge.textContent='';return;}const n=activeCall.connected?Math.max(0,Math.floor((Date.now()-activeCall.connected)/1000)):0;badge.textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
  window.nauticDashboardPhoneState=raw=>{
   let next;try{next=JSON.parse(raw);}catch(_){return;}
   activeCall=Number.isInteger(next.id)?next:null;
   phone.classList.toggle('dashboard-on-call',!!activeCall&&!activeCall.ringing);
   phone.classList.toggle('dashboard-incoming-call',!!activeCall?.ringing);
   phone.querySelector('svg').outerHTML=activeCall&&!activeCall.ringing?headset:handset;
   const label=activeCall?(activeCall.ringing?'Décrocher':'Raccrocher'):'Téléphone',name=activeCall?.name||activeCall?.number||'';
   const contact=phone.querySelector('.dashboard-phone-contact');contact.textContent=name;contact.hidden=!activeCall||!name;contact.title=name;
   phone.title=name?label+' · '+name:label;phone.setAttribute('aria-label',phone.title);
   badge.hidden=!activeCall||activeCall.ringing;clearInterval(clock);clock=null;if(activeCall){tick();if(!activeCall.ringing)clock=setInterval(tick,1000);}
  };
  const favorite=()=>{if(held)return;held=true;cancel();if(activeCall){call('dashboardPhoneAction',activeCall.id,activeCall.ringing?'reject':'speaker');return;}phone.querySelector('.dashboard-mousse-label').textContent=window.NauticCatalog?.uiText('Appel au mousse')||'Appel au mousse';phone.classList.add('favorite-call-active');setTimeout(()=>phone.classList.remove('favorite-call-active'),1400);if(bridge?.favoriteFeedback)bridge.favoriteFeedback();else{call('gestureSound','hold');try{navigator.vibrate?.(80);}catch(_){}}window.nauticFavoriteCall?.();};
  phone.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;cancel();held=false;origin={x:e.clientX,y:e.clientY};pointer=e.pointerId;timer=setTimeout(favorite,650);});
  phone.addEventListener('pointermove',e=>{if(origin&&e.pointerId===pointer&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>12)cancel();});
  for(const name of ['pointerup','pointercancel','pointerleave','lostpointercapture'])phone.addEventListener(name,cancel);
  phone.addEventListener('contextmenu',e=>{e.preventDefault();if(origin&&!held)favorite();});
  phone.onclick=e=>{if(held){held=false;e.preventDefault();return;}if(activeCall){call('dashboardPhoneAction',activeCall.id,activeCall.ringing?'answer':'hangup');return;}contacts?.click();};
  phone.addEventListener('keydown',e=>{if(e.key==='F2'){e.preventDefault();held=false;favorite();}});
  window.nauticPhoneVoiceState=raw=>{
   try{
    const voice=JSON.parse(raw),indicator=phone.querySelector('.dashboard-phone-voice');
    indicator.hidden=voice.enabled!==true;indicator.title=voice.status||'';
    const toggle=$('favoriteCallVoice'),out=$('favoriteCallVoiceStatus');
    if(toggle)toggle.checked=voice.enabled===true;if(out)out.textContent=voice.status||'';
   }catch(_){}
  };
  call('dashboardPhoneReady');
 }
 for(const [id,symbol,label] of [['gpsCard','🆘','Urgences'],['boatCard','⚓','Mon bateau'],['logCard','▤','Journal de bord']]){
  const e=$(id);if(!e)continue;e.classList.add('dashboard-symbol');e.setAttribute('aria-label',label);e.title=label;
  const h=e.querySelector('h3');if(h)h.innerHTML='<span class="dashboard-symbol-icon" aria-hidden="true">'+symbol+'</span>'+(id==='logCard'?'<span class="dashboard-log-caption" data-i18n>Journal de bord</span>':'');
 }
 const fuel=$('fuelCard');if(fuel){fuel.title='Consommation et autonomie';const h=fuel.querySelector('h3');if(h)h.textContent='⛽';fuel.classList.add('dashboard-fuel');}
 const notes=$('notesCard')||document.createElement('section');notes.id='notesCard';notes.className='card click dashboard-symbol';notes.tabIndex=0;notes.setAttribute('role','button');notes.setAttribute('aria-label','Bloc-notes');notes.title='Bloc-notes';notes.innerHTML='<h3><span class="dashboard-symbol-icon" aria-hidden="true">📝</span></h3>';
 notes.onclick=()=>{if(bridge)call('openNotes');else alert((window.NauticUI?.translate||String)('Le bloc-notes est disponible dans l’application Android.'));};notes.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();notes.click();}};
 const left=document.querySelector('#app .left');if(slot){slot.classList.add('card','click');slot.title='Téléphone';}
 document.querySelector('.mapFoot')?.remove();
 const right=document.querySelector('#app .right');
 const trematage=$('trematageCard')||document.createElement('section');trematage.id='trematageCard';trematage.className='camCard click';trematage.tabIndex=0;trematage.setAttribute('role','button');trematage.setAttribute('aria-label','Activer ou désactiver Trématage');trematage.title='Trématage · toucher pour activer/désactiver · appui long pour régler';
 trematage.innerHTML='<h3><span aria-hidden="true">◀◀</span> <b>Trématage</b><span id="trematageIndicator">○</span></h3><div class="camBody" id="trematagePreview">📷</div><div id="trematageState" aria-live="polite">○</div>';
 window.nauticArrangeDashboard=()=>{
  if(left){for(const id of ['gpsCard','boatCard','fuelCard','logCard'])if($(id))left.appendChild($(id));if(slot)left.appendChild(slot);left.appendChild(notes);}
  const gauges=document.querySelector('#app .gauges');if(gauges&&$('speedCard'))gauges.insertBefore(trematage,$('speedCard'));
 };
 window.nauticArrangeDashboard();
 const camera42=$('cam2Card');
 let pending42=false;
 // A configurable control has exactly one entry point; a hold must never
 // invoke a different feature or trigger a second click on release.
 window.nauticBindConfigurableControl=(node,action)=>{
  let held=false;
  node.onpointerdown=()=>{held=false;};
  node.onclick=e=>{if(held){held=false;return;}action();};
  node.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();if(!held){held=true;action();}};
  node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();held=false;action();}};
 };
 function openCameraControl(index){
  if(index===2){if(pending42||!bridge)return;pending42=true;call('toggleCamera42');}
  else call('openDashboardCamera',index);
 }
 window.nauticBindCamera42=()=>{for(const index of [1,2,3]){const card=$('cam'+index+'Card');if(card)window.nauticBindConfigurableControl(card,()=>openCameraControl(index));}};
 window.nauticBindCamera42();
 window.nauticCamera42Result=message=>{pending42=false;if(camera42)camera42.title=message||'';refresh();previews();};
 let pending=false,pendingSince=0,lastAlert42=0,lastPresentedAlert=0,alertViewPending=false,alertTrace=null,alertWaitReason='',lastAlert=0,alarmUntil=0,activationUntil=0,resultUntil=0,resultText='';
 window.nauticAlertViewPresented=trace=>{
  if(alertTrace&&trace===alertTrace.number+':'+alertTrace.time){alertTrace=null;alertViewPending=false;alertWaitReason='';}
 };
 let extraNumbers={};try{extraNumbers=JSON.parse(call('readSetting','nautic-control-numbers')||localStorage.getItem('nautic-control-numbers')||'{}');}catch(_){}
 window.nauticCameraVideoState=value=>{try{
  const state=JSON.parse(value),node=$(state.id);if(!node)return;
  const target=node.closest('.camCard')||(state.id==='trematagePreview'?$('trematageCard'):node);
  target?.classList.toggle('nautic-camera-unavailable',state.unavailable===true);
 }catch(_){}};
 const birthNumbers=window.NauticObjectNumbers||{};
 const hiddenNumbers=new Set([87,303,586,587]);
 const controls='button,[role=button],input:not([type=hidden]),select,textarea,summary,.leaflet-bar a';
 function numberButtons(){
  window.nauticBindMapZoom?.();
  if(!window.nauticBindMapZoom){document.querySelector('.leaflet-control-zoom-in')?.setAttribute('id','mapZoomIn');document.querySelector('.leaflet-control-zoom-out')?.setAttribute('id','mapZoomOut');}
  const extras=['app','dialog','nauticWeatherPopup','sonarDeviceDialog'].flatMap(id=>[...($(id)?.querySelectorAll(controls)||[])]);
  const entries=new Map(Object.keys(birthNumbers).map(id=>[$(id),id]).filter(([node])=>node&&!node.closest('.nautic-work-marker,.leaflet-marker-icon,.maplibregl-marker,[data-work],[data-sign]')));
  extras.forEach((node,i)=>{
   if(node.closest('.nautic-work-marker,.leaflet-marker-icon,.maplibregl-marker,[data-work],[data-sign]')) { node.querySelectorAll('.nautic-object-tag').forEach(tag=>tag.remove());delete node.dataset.objectNumber;return; }
   if(entries.has(node))return;
   if(node.id&&Number.isInteger(birthNumbers[node.id]))entries.set(node,node.id);
   else {node.querySelectorAll('.nautic-object-tag').forEach(tag=>tag.remove());delete node.dataset.objectNumber;}
  });
  const available=[];
  for(const [node,key] of entries){
   const number=birthNumbers[key];
   if(!Number.isInteger(number))continue;
   const hidden=hiddenNumbers.has(number)||hiddenNumbers.has(extraNumbers[key]);
   node.classList.toggle('nautic-control-hidden',hidden);
   node.dataset.objectNumber=String(number);
   if(!hidden)available.push({node,number,id:key});
  }
  window.NauticSAV?.render(available);
 }
 window.nauticNumberDashboard=()=>{numberButtons();previews();};
 function refresh(){try{
  const w=JSON.parse(call('camera42Status')||'{}');
  if(camera42){camera42.classList.toggle('trematage-active',!!w.active);camera42.setAttribute('aria-pressed',String(!!w.active));camera42.dataset.watchStatus=pending42?'Connexion…':w.active?'● Veille active':'▶ Veille';}
  const s=JSON.parse(call('trematageStatus')||'{}');
  if(Number(w.alertTime)>lastAlert42){lastAlert42=Number(w.alertTime);if(Date.now()-lastAlert42<30000)showAlertCamera(42,s.index,lastAlert42);}
  if(pending&&s.busy===false&&Date.now()-pendingSince>2000)pending=false;
  trematage.classList.toggle('trematage-active',!!s.active);trematage.setAttribute('aria-pressed',String(!!s.active));
  $('trematageIndicator').textContent=s.active?'●':'○';
  if(Number(s.alertTime)>lastAlert){
   lastAlert=Number(s.alertTime);
   if(Date.now()-lastAlert<30000){alarmUntil=lastAlert+30000;showAlertCamera(44,s.index,lastAlert);}
  }
  activationUntil=Number(s.activationTime||0)+4000;
  trematage.classList.toggle('trematage-alert',Date.now()<alarmUntil||(s.active&&Date.now()<activationUntil));
  $('trematageState').textContent=pending?'Positionnement…':Date.now()<alarmUntil?(s.alert||'⚠'):Date.now()<resultUntil?resultText:s.active?'↶ BASE':'▶ Activer';
  trematage.setAttribute('aria-label',s.active?'Revenir à BASE':'Activer la position Trématage');
  trematage.title=(s.active?'Trématage actif':'Trématage inactif')+' · '+(s.status||'appui long pour régler');
 }catch(e){}}
 trematage.onclick=()=>{if(pending)return;if(!bridge){$('trematageState').textContent='Application Android requise';return;}pending=true;pendingSince=Date.now();refresh();try{if(typeof bridge.toggleTrematage!=='function')throw new Error('Commande Trématage indisponible');call('toggleTrematage');}catch(e){window.nauticTrematageResult(e.message);}};
 window.nauticAISTrematage=()=>{
  if(!bridge||pending||call('trematageCameraConfigured')===false)return false;
  try{const state=JSON.parse(call('trematageStatus')||'{}');
   if(state.active===true)return true;
   if(state.active!==false||state.busy!==false)return false;
   logOperation(44,'SEND','AIS AUTO');trematage.click();return true;
  }catch(_){return false;}
 };
 trematage.oncontextmenu=e=>{e.preventDefault();if(call('trematageCameraConfigured')===false)trematage.click();};
 trematage.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();trematage.click();}};
 window.nauticTrematageResult=message=>{pending=false;resultText=message||'';resultUntil=Date.now()+7000;refresh();previews();};
 window.nauticTrematageAlert=()=>{
  alarmUntil=Date.now()+30000;
  refresh();
  const status=JSON.parse(call('trematageStatus')||'{}');
  showAlertCamera(44,status.index,Number(status.alertTime)||Date.now());
 };
 window.nauticCameraAlert=payload=>{
  try{
   const event=JSON.parse(payload),number=Number(event.number);
   if(number!==42&&number!==44)return;
   const status=JSON.parse(call('trematageStatus')||'{}');
   if(number===44)alarmUntil=Date.now()+30000;
   refresh();showAlertCamera(number,status.index,Number(event.time)||Date.now());
  }catch(_){}
 };
 const mapCamera=document.createElement('div');
 mapCamera.hidden=true;
 const leftMedallion='mapCameraPort', centerView='mapCameraPreview', rightMedallion='mapCameraStarboard';
 let swappedMedallion=null,medallionsRequested=false,centralVideoReady=false,centralRequestKey="",centralRequestToken=0;
 const mapViews=[centerView,leftMedallion,rightMedallion]; // Draw the medallions above the central image.
 const feeds={
  [leftMedallion]:{camera:1},
  [centerView]:{camera:2,lens:2},
  [rightMedallion]:{camera:3}
 };
 for(const id of mapViews){
  const view=document.createElement('div');
  view.id=id;
  view.className='map-camera-view';
  view.setAttribute('role','button');
  view.tabIndex=0;
  view.onclick=()=>activateMapView(id);
  view.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();view.click();}};
  const label=document.createElement('span');
  label.className='map-camera-label';
  label.setAttribute('aria-hidden','true');
  view.append(label);
  mapCamera.append(view);
 }
 mapCamera.id='mapCameraOverlay';mapCamera.classList.add('nautic-camera-awaiting');
 const qualityTool=document.createElement('button');
 qualityTool.type='button';qualityTool.id='mapCameraQuality';qualityTool.hidden=true;
 qualityTool.title='Qualité vidéo commune aux objectifs';
 qualityTool.setAttribute('aria-label',qualityTool.title);
 const qualityKey='nautic-map-camera-quality';
 let mapHd=false;
 try{mapHd=(call('readSetting',qualityKey)||localStorage.getItem(qualityKey))==='hd';}catch(_){}
 qualityTool.onclick=()=>{
  mapHd=!mapHd;
  try{
   if(bridge)call('writeSetting',qualityKey,mapHd?'hd':'sd');
   else localStorage.setItem(qualityKey,mapHd?'hd':'sd');
  }catch(_){}
  refreshMapViews();previews();
 };
 const medallionTool=document.createElement('button');
 medallionTool.type='button';medallionTool.id='mapCameraMedallionToggle';
 medallionTool.textContent='◉◉';medallionTool.title='Afficher ou masquer les médaillons';medallionTool.setAttribute('aria-label',medallionTool.title);medallionTool.hidden=true;
 medallionTool.onclick=()=>{medallionsRequested=!medallionsRequested;if(!medallionsRequested)restoreMedallion();refreshMapViews();previews(true);numberButtons();};
 const axisTool=document.createElement('button');
 axisTool.type='button';axisTool.id='mapCameraAxis';axisTool.hidden=true;
 axisTool.textContent='✥';
 axisTool.setAttribute('aria-label','Positions de l’objectif mobile');
 axisTool.onclick=openAxisMenu;
 const captureTool=document.createElement('button');
 captureTool.id='mapCameraCaptureMenu';captureTool.type='button';captureTool.hidden=true;
 captureTool.textContent='📷';captureTool.setAttribute('aria-label','Photo, vidéo et captures');
 captureTool.onclick=()=>call('cameraCapture','menu');
 $('mapWrap').append(mapCamera,qualityTool,medallionTool,axisTool,captureTool);
 function refreshAxis(){
  axisTool.hidden=!centralVideoReady||!bridge?.openCameraOrientations||mapCamera.hidden||mapCamera.classList.contains('nautic-hidden');
 }
 function openAxisMenu(){
  if(centralVideoReady&&!mapCamera.hidden&&!mapCamera.classList.contains('nautic-hidden'))
   call('openCameraOrientations',feeds[centerView].camera);
 }
 let mapCameraAlpha=1,navigationQuietViews=false;
 function cameraConfig(){
  try{return JSON.parse(call('readSetting','nautic-v04')||localStorage.getItem('nautic-v04')||'{}');}
  catch(_){return {};}
 }
 function centralRequest(config=cameraConfig()){
  const feed=feeds[centerView],url=config['cam'+feed.camera]||'';
  const key=mapCamera.hidden?'':JSON.stringify([feed.camera,feed.lens||0,url,mapHd]);
  if(key!==centralRequestKey){
   centralRequestKey=key;centralRequestToken++;centralVideoReady=false;mapCamera.classList.add('nautic-camera-awaiting');
   const view=$(centerView);if(view?.dataset.previewUrl){view.querySelector('img')?.remove();delete view.dataset.previewUrl;}
  }
  return url;
 }
 function centralDisplayReady(ready){
  ready=ready&&!mapCamera.hidden&&!mapCamera.classList.contains('nautic-hidden');
  if(centralVideoReady===ready)return;
  if(ready)window.NauticStartupDiagnostics?.end('camera');
  centralVideoReady=ready;mapCamera.classList.toggle('nautic-camera-awaiting',!ready);
  refreshMapViews();previews(true);numberButtons();
 }
 window.nauticMapCentralState=raw=>{try{
  const state=JSON.parse(raw),feed=feeds[centerView],url=cameraConfig()['cam'+feed.camera]||'';
  if(/^https?:/i.test(url)||state.token!==centralRequestToken||state.camera!==feed.camera||state.lens!==(feed.lens??(feed.camera===2?2:0)))return;
  centralDisplayReady(state.ready===true);
 }catch(_){}};
 // The medallions use the real, configured camera slots, never the demo
 // source. Keep the display request local.
 function initializedCameraMask(config){
  if(typeof bridge?.cameraInitializedMask==='function'){
   try{return Number(call('cameraInitializedMask'))||0;}catch(_){return 0;}
  }
  let mask=0;for(let i=1;i<=3;i++){try{const u=new URL(config['cam'+i]||'');if(['rtsp:','http:','https:'].includes(u.protocol)&&u.hostname)mask|=1<<(i-1);}catch(_){}}
  return mask;
 }
 function refreshMedallions(blocked=false,config=cameraConfig()){
  const mask=initializedCameraMask(config),overlayHidden=blocked||!centralVideoReady||mapCamera.hidden||mapCamera.classList.contains('nautic-hidden');
  const ids=[leftMedallion,rightMedallion];let any=swappedMedallion!==null,changed=false;
  for(const id of ids){
   const view=$(id),ready=(mask&(1<<(feeds[id].camera-1)))!==0;
   any=any||ready;
   const hidden=overlayHidden||!medallionsRequested||!ready;
   if(view.hidden!==hidden){view.hidden=hidden;changed=true;}
  }
  const hideButton=overlayHidden||!any;
  if(medallionTool.hidden!==hideButton){medallionTool.hidden=hideButton;changed=true;}
  medallionTool.setAttribute('aria-pressed',String(medallionsRequested&&any));
  return changed;
 }
 const lensPath=/\/stream([1267])(?=[?#]|$)/i;
 function currentLens(feed){
  if(feed.lens)return feed.lens;
  const url=cameraConfig()['cam'+feed.camera]||'';
  const match=url.match(lensPath);
  if(feed.camera===2||feed.camera===1&&(!url||match)||match&&/[67]/.test(match[1])){
   return match&&/[67]/.test(match[1])?1:2;
  }
  return 0;
 }
 function refreshMapViews(){
  centralRequest();
  for(const id of mapViews){
   const view=$(id);
   const camera=40+feeds[id].camera;
   const label=id===centerView?'Vue centrale':'Médaillon '+(id===leftMedallion?'gauche':'droit');
   view.setAttribute('aria-label',label+' · caméra '+camera+(id===centerView?'':' · échanger avec la vue centrale'));
   view.querySelector('.map-camera-label').textContent=String(camera);
  }
  qualityTool.hidden=!centralVideoReady||mapCamera.hidden||mapCamera.classList.contains('nautic-hidden');
  refreshMedallions();
  refreshAxis();
  qualityTool.textContent='▧';
  qualityTool.title='Qualité vidéo · '+(mapHd?'HD':'SD');qualityTool.setAttribute('aria-label',qualityTool.title);
  qualityTool.setAttribute('aria-pressed',String(mapHd));
 }
 function switchMapCamera(){
  const feed=feeds[centerView],lens=currentLens(feed);
  if(mapCamera.hidden||mapCamera.classList.contains('nautic-hidden')||!lens)return;
  lastPresentedAlert=Math.max(lastPresentedAlert,Date.now());
  alertTrace=null;alertViewPending=false;
  feeds[centerView]={...feed,lens:3-lens};
  previews();
 }
 let centerReset=0;
 function restoreMedallion(){
  centerReset++;
  if(!swappedMedallion)return;
  [feeds[centerView],feeds[swappedMedallion]]=[feeds[swappedMedallion],feeds[centerView]];
  swappedMedallion=null;
 }
 function showAlertCamera(number,index,time){
  const trace=number+':'+time;
  if(time<=lastPresentedAlert){logOperation(46,'SKIP',trace+' OLD');return;}
  lastPresentedAlert=time;
  alertViewPending=true;
  window.nauticInterruptFlightForAlert?.();
  const mobile=number===44,camera=mobile?Number(index):2;
  const requested={camera:[1,2,3].includes(camera)?camera:1,lens:mobile?1:2};
  alertTrace={number,time,camera:requested.camera,lens:requested.lens};alertWaitReason='';
  logOperation(46,'SELECT',trace+' C'+(40+requested.camera)+' L'+requested.lens);
  if(!swappedMedallion&&!mapCamera.hidden&&!mapCamera.classList.contains('nautic-hidden')&&feeds[centerView]?.camera===requested.camera&&currentLens(feeds[centerView])===requested.lens){refreshMapViews();previews(true);return;}
  restoreMedallion();
  feeds[centerView]=requested;
  mapCamera.hidden=false;
  mapCamera.classList.remove('nautic-hidden');
  speedCard.setAttribute('aria-pressed','true');
  refreshMapViews();
  previews(true);
 }
 function activateMapView(id){
  if(!centralVideoReady||mapCamera.hidden||mapCamera.classList.contains('nautic-hidden'))return;
  if(id===centerView){
   if(!dragged)switchMapCamera();
   dragged=false;
   return;
  }
  if(!medallionsRequested||$(id)?.hidden)return;
  lastPresentedAlert=Math.max(lastPresentedAlert,Date.now());
  alertTrace=null;alertViewPending=false;
  const previous=swappedMedallion;
  restoreMedallion();
  if(previous!==id){
   [feeds[centerView],feeds[id]]=[feeds[id],feeds[centerView]];
   swappedMedallion=id;
  }
  refreshMapViews();
  previews();
 }
 window.addEventListener('nauticvisibility',()=>{
  if(!medallionsRequested)restoreMedallion();
  refreshMapViews();
  previews(true);
 });
 refreshMapViews();
 window.nauticMapCameraAlpha=value=>{
  mapCameraAlpha=Number(value);
  mapCamera.style.opacity=mapCameraAlpha;
 };
 const center=$('mapCameraPreview');
 let drag=null;
 let dragged=false;
 let axisHold=null;
 let axisPressed=false;
 function cancelAxisHold(){clearTimeout(axisHold);axisHold=null;}
 center.oncontextmenu=e=>e.preventDefault();
 center.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  dragged=false;axisPressed=false;
  const bounds=center.getBoundingClientRect();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,alpha:mapCameraAlpha,
   center:Math.abs(e.clientX-bounds.left-bounds.width/2)<=bounds.width/6};
  center.setPointerCapture(e.pointerId);
  cancelAxisHold();
  axisHold=setTimeout(()=>{axisPressed=true;openAxisMenu();},600);
 };
 center.onpointermove=e=>{
  if(drag?.id!==e.pointerId||axisPressed)return;
  const delta=e.clientY-drag.y;
  if(Math.hypot(e.clientX-drag.x,delta)>8)cancelAxisHold();
  if(drag.center&&(dragged||Math.abs(delta)>8)){
   dragged=true;
   window.nauticMapCameraAlpha(Math.max(.15,Math.min(1,drag.alpha+delta/center.clientHeight)));
  }
 };
 center.onpointerup=()=>{cancelAxisHold();drag=null;if(axisPressed)dragged=true;};
 center.onpointercancel=()=>{cancelAxisHold();drag=null;dragged=false;};
 const speedCard=$('speedCard');
 speedCard.setAttribute('aria-pressed','false');
 function toggleMapCamera(){
  if(mapCamera.classList.contains('nautic-hidden'))return;
  mapCamera.hidden=!mapCamera.hidden;
  if(!mapCamera.hidden)navigationQuietViews=false;
  refreshMapViews();
  speedCard.setAttribute('aria-pressed',String(!mapCamera.hidden));
  previews();
 }
 speedCard.onclick=toggleMapCamera;
 speedCard.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleMapCamera();}};
 window.addEventListener('DOMContentLoaded',()=>{
  const settings=$('sondeurSettings');
  if(settings)new MutationObserver(previews).observe(settings,{attributes:true,attributeFilter:['hidden']});
 });
 window.nauticDashboardClick=id=>{if(id===qualityTool.id||id===medallionTool.id||id===axisTool.id||id===captureTool.id)$(id).click();else if(id===centerView)switchMapCamera();else if(mapViews.includes(id))activateMapView(id);else if(id==='trematagePreview')trematage.click();else if(/^cam[123]Body$/.test(id))openCameraControl(Number(id[3]));else $(id.replace('Body','Card'))?.click();};
 window.nauticDashboardHold=id=>{if(id===centerView)openAxisMenu();else if(/^cam[123]Body$/.test(id))window.nauticDashboardClick(id);else if(id==='trematagePreview'){if(call('trematageCameraConfigured')===false)trematage.click();}else $(id.replace('Body','Card'))?.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));};
 const clampCrop=value=>Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0;
 const cropKey=camera=>'nautic-camera-crop-'+camera;
 const liveCrops=new Map();
 function readCrop(camera){
  let value='';
  try{value=call('readSetting',cropKey(camera))||localStorage.getItem(cropKey(camera))||'';}catch(_){}
  const [x,y]=value.split(',').map(Number);
  return liveCrops.get(Number(camera))||{x:clampCrop(x),y:clampCrop(y)};
 }
 function showCrop(view,camera){
  if(!camera){view.style.removeProperty('--camera-position');return;}
  const {x,y}=readCrop(camera);
  view.style.setProperty('--camera-position',`${50-50*x}% ${50-50*y}%`);
 }
 for(const id of [leftMedallion,rightMedallion]){
  const view=$(id);
  let gesture=null,suppressClick=false;
  view.addEventListener('pointerdown',event=>{
   if(event.button!==0||!event.isPrimary||!view.querySelector('img'))return;
   suppressClick=false;
   const camera=feeds[id].camera;
   gesture={id:event.pointerId,camera,x:event.clientX,y:event.clientY,initial:readCrop(camera),dragged:false};
  });
  view.addEventListener('pointermove',event=>{
   if(gesture?.id!==event.pointerId)return;
   const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
   if(!gesture.dragged){
    if(Math.hypot(dx,dy)<=8)return;
    gesture.dragged=true;
    view.setPointerCapture(event.pointerId);
   }
   const bounds=view.getBoundingClientRect();
   liveCrops.set(gesture.camera,{x:clampCrop(gesture.initial.x+2*dx/Math.max(1,bounds.width)),
    y:clampCrop(gesture.initial.y+2*dy/Math.max(1,bounds.height))});
   showCrop($('cam'+gesture.camera+'Body'),gesture.camera);
   for(const slot of mapViews)if(feeds[slot].camera===gesture.camera)showCrop($(slot),gesture.camera);
  });
  function finishCrop(event){
   if(gesture?.id!==event.pointerId)return;
   suppressClick=gesture.dragged&&event.type==='pointerup';
   if(suppressClick){
    const {x,y}=liveCrops.get(gesture.camera);
    const value=x+','+y;
    try{
     if(bridge)call('writeSetting',cropKey(gesture.camera),value);
     else localStorage.setItem(cropKey(gesture.camera),value);
    }catch(_){}
   }
   liveCrops.delete(gesture.camera);gesture=null;previews();
  }
  view.addEventListener('pointerup',finishCrop);
  view.addEventListener('pointercancel',finishCrop);
  view.addEventListener('click',event=>{
   if(!suppressClick||!event.detail)return;
   suppressClick=false;
   event.stopImmediatePropagation();
  },true);
 }

 const previewViews=['cam1Body','cam2Body','cam3Body',...mapViews];
 const retryHttp=new Set();
 function clearHttpStill(view){view.querySelector('.camera-still')?.remove();}
 function freezeHttpPreviews(){
  for(const id of previewViews){
   const view=$(id),img=view.querySelector('img');
   if(!view.dataset.previewUrl)continue;
   retryHttp.add(id);
   if(!img?.naturalWidth||!img.naturalHeight||view.querySelector('.camera-still'))continue;
   const still=document.createElement('canvas');
   const scale=Math.min(1,320/Math.max(img.naturalWidth,img.naturalHeight));
   still.width=Math.max(1,Math.round(img.naturalWidth*scale));
   still.height=Math.max(1,Math.round(img.naturalHeight*scale));
   still.className='camera-still';
   still.setAttribute('aria-hidden','true');
   try{
    still.getContext('2d').drawImage(img,0,0,still.width,still.height);
    img.after(still);
   }catch(_){}
  }
 }
 window.nauticCloseNavigationCameras=(journey=false)=>{
  // Suppress stale automatic image requests; a new alert may still open its camera.
  lastPresentedAlert=Math.max(lastPresentedAlert,Date.now());
  alertTrace=null;alertViewPending=false;alertWaitReason='';
  cancelAxisHold();drag=null;dragged=false;axisPressed=false;restoreMedallion();
  mapCamera.hidden=true;speedCard.setAttribute('aria-pressed','false');
  navigationQuietViews=journey===true;
  // HTTP images have their own network stream, independent of the native preview tiles.
  for(const id of previewViews){
   if(!navigationQuietViews&&!mapViews.includes(id))continue;
   const view=$(id);if(!view)continue;
   const img=view.querySelector('img');if(img){img.removeAttribute('src');img.remove();}
   clearHttpStill(view);retryHttp.delete(id);delete view.dataset.previewUrl;
  }
  refreshMapViews();previews(true);
 };
 function updateHttpPreview(view,url,index){
  const changed=view.dataset.previewUrl!==url;
  const retry=retryHttp.delete(view.id);
  if(!changed&&!retry){
   if(view.querySelector('img')?.naturalWidth)clearHttpStill(view);
   return;
  }
  if(changed)clearHttpStill(view);
  const img=new Image();
  img.alt='Caméra '+(40+Number(index));img.draggable=false;
  img.onload=()=>{if(!document.hidden&&img.parentElement===view){clearHttpStill(view);if(view.id===centerView)centralDisplayReady(true);}};
  img.onerror=()=>{if(img.parentElement===view&&view.id===centerView)centralDisplayReady(false);};
  img.src=url;
  const previous=view.querySelector('img');
  if(previous)previous.replaceWith(img);
  else if(view.classList.contains('map-camera-view'))view.prepend(img);
  else view.replaceChildren(img);
  view.dataset.previewUrl=url;
 }

 function previews(force=false){
  // Camera surfaces are already hidden by the startup cover. Do not query
  // Android, clone controls or compute layout until the chart is revealed.
  if((window.nauticStartupCameraPending||window.nauticFlightPriority)&&!alertViewPending)return;
  const sonarSettings=$('sondeurSettings');
  const settingsOpen=sonarSettings&&!sonarSettings.hidden;
  mapCamera.style.visibility=settingsOpen?'hidden':'';
  const hidden=window.nauticStartupCameraPending||settingsOpen||document.hidden||document.querySelector('dialog[open]')||$('app')?.classList.contains('nautic-edit');
  if(alertViewPending&&hidden){const reason=settingsOpen?'SONAR':document.hidden?'PAUSE':'PANEL';
   if(reason!==alertWaitReason){alertWaitReason=reason;logOperation(46,'WAIT',alertTrace.number+':'+alertTrace.time+' '+reason);}
  }
  const config=cameraConfig();centralRequest(config);
  qualityTool.hidden=!!hidden||!centralVideoReady||mapCamera.hidden||mapCamera.classList.contains('nautic-hidden');
  if(refreshMedallions(!!hidden,config))force=true;
  refreshAxis();
  if(hidden)axisTool.hidden=true;
  const centralUrl=config['cam'+feeds[centerView].camera]||'';
  const captureHidden=!!hidden||!centralVideoReady||mapCamera.hidden||mapCamera.classList.contains('nautic-hidden')||!bridge?.cameraCapture;
  captureTool.hidden=captureHidden||(/^https?:/i.test(centralUrl)&&!call('hasLatestCameraVideo'));
  if(!hidden&&window.nauticQuietMode&&force!==true&&!alertViewPending)return;
  const tiles=[];
  if(!hidden)for(const id of ['trematagePreview',...previewViews]){
   const feed=feeds[id],inMap=!!feed;
   if(navigationQuietViews&&!inMap)continue;
   const e=$(id);
   if(!e||e.closest('[hidden],.nautic-hidden')||getComputedStyle(e).display==='none')continue;
   const mobile=id==='trematagePreview';
   if(!mobile){
    const index=feed?.camera||id.charAt(3);
    let url=config['cam'+index]||'';
    if(inMap&&/^https?:/i.test(url)){
     url=url.replace(lensPath,(_,stream)=>{
      const mobile=feed.lens?feed.lens===1:/[67]/.test(stream);
      return '/stream'+(mobile?(mapHd?6:7):(mapHd?1:2));
     });
    }
    if(/^https?:\/\//i.test(url)){
     showCrop(e,index);
     updateHttpPreview(e,url,index);
     continue;
    }
    if(e.dataset.previewUrl){e.querySelector('img')?.remove();clearHttpStill(e);delete e.dataset.previewUrl;}
   }
   const r=e.getBoundingClientRect();if(r.width<2||r.height<2)continue;
   const card=e.closest('.camCard');
   const heading=card?.querySelector('h3')?.cloneNode(true);heading?.querySelectorAll('.nautic-object-tag').forEach(t=>t.remove());
   tiles.push({id,x:r.left,y:r.top,w:r.width,h:r.height,camera:feed?.camera,lens:feed?.lens,
    label:mobile?'Trématage':heading?.textContent.trim()||'📷',number:(inMap?e:card)?.dataset.objectNumber||'',
    active:(mobile||id==='cam2Body')&&card.classList.contains('trematage-active'),
    alarm:mobile&&card.classList.contains('trematage-alert'),status:mobile?$('trematageState').textContent:id==='cam2Body'?camera42?.dataset.watchStatus||'':''});
  }
  const controlBounds=control=>{
   const r=control.getBoundingClientRect();
   const caption=control.cloneNode(true);caption.querySelectorAll('.nautic-object-tag').forEach(tag=>tag.remove());
   return !control.hidden&&!control.classList.contains('nautic-hidden')&&r.width>0
    ?{x:r.left,y:r.top,w:r.width,h:r.height,label:caption.textContent,number:control.dataset.objectNumber,
      pressed:control.getAttribute('aria-pressed')==='true'}:null;
  };
  call('dashboardPreviews',JSON.stringify({alertTrace,width:innerWidth,mapCameraAlpha,mapHd,centerReset,centralRequestToken,tiles,dashboardOpacity:Number(getComputedStyle(document.documentElement).getPropertyValue('--nautic-dashboard-opacity'))||.5,uiOpacity:Number(getComputedStyle(document.documentElement).getPropertyValue('--nautic-ui-opacity'))||.60,
   qualityButton:controlBounds(qualityTool),medallionButton:controlBounds(medallionTool),axisButton:controlBounds(axisTool),
   captureButton:controlBounds(captureTool)}));
  if(!hidden&&alertViewPending){logOperation(46,'SEND',alertTrace.number+':'+alertTrace.time);alertViewPending=false;}
 }
 window.nauticEvery(()=>{refresh();if(!window.nauticFlightPriority&&!window.nauticStartupCameraPending){numberButtons();previews();}else if(alertViewPending||alertTrace||trematage.classList.contains('trematage-alert'))previews(true);},800,false,true);
 window.nauticDashboardResume=()=>{if(window.nauticDataUpdating)return;refresh();previews(true);};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)window.nauticDashboardResume();else{freezeHttpPreviews();previews();}});window.addEventListener('resize',previews);
 new MutationObserver(previews).observe($('dialog'),{attributes:true,attributeFilter:['open']});
 numberButtons();refresh();previews();setTimeout(previews,200);setTimeout(previews,600);
})();
