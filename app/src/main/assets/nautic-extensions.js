/* CheersBoat full adjustments: runs after app.js, uses Android bridge for native functions. */
(()=>{
const get=id=>document.getElementById(id), native=window.NauticAndroid;
const readSetting=(key)=>{try{
 const fromAndroid=native&&typeof native.readSetting==='function'?native.readSetting(key):'';
 if(fromAndroid)return fromAndroid;
 const old=localStorage.getItem(key)||'';
 if(old&&native&&typeof native.writeSetting==='function')native.writeSetting(key,old);
 return old;
}catch(e){try{return localStorage.getItem(key)||''}catch(_){return ''}}};
const stored=(k,d)=>{try{return Object.assign({},d,JSON.parse(readSetting(k)||'{}'))}catch(e){return {...d}}};
const vectorPalettes=Object.freeze({liberty:'Liberty · actuel',bright:'Bright · coloré',positron:'Positron · sobre',dark:'Dark · nuit',fiord:'Fiord · bleu sombre'});
const selectedVectorPalette=value=>Object.prototype.hasOwnProperty.call(vectorPalettes,value)?value:'liberty';
const state=stored('nautic-extensions',{boatPhoto:'',buttons:{},map:'',mapEngine:'vector',moveThreshold:8,stopMinutes:20,boatName:'',contacts:[],testMode:true,contactPhone:'',recentCalls:[],objectNumbers:false});
window.nauticOwnBoatName=()=>state.boatName?.trim()||'';
state.mapEngine=navigationMapEngine(state.mapEngine)==='none'?'none':'vector';
let globeMigration=false;try{if(!localStorage.getItem('cheersboat-default-globe-v1')){globeMigration=true;state.mapEngine='vector';state.mapProjection='globe';state.mapRaster=null;state.mapSatellite=false;}}catch(_){}
state.mapProjection=state.mapProjection==='mercator'?'mercator':'globe';
// The active palette is session-only. Discard any legacy stored selection.
const dayNight=window.NauticDayNight.create();
state.mapPalette=dayNight.effective(new Date(),latest);
window.nauticActivePalette=()=>state.mapPalette;
window.nauticCompassContrast?.(state.mapPalette);

mapPitch=clampMapPitch(state.mapPitch);
// L'horloge reste affichée, indépendamment des anciens réglages de visibilité.
state.buttons = state.buttons || {};
// SAV numbers are transient and never stored as an enabled preference.
state.objectNumbers=false;
const plugDefaults=[{label:'Prise 1',ip:'192.168.1.102'},{label:'Prise 2',ip:'192.168.1.103'},{label:'Prise 3',ip:'192.168.1.105'}];
state.smartPlugs=plugDefaults.map((d,i)=>({...d,...(Array.isArray(state.smartPlugs)?state.smartPlugs[i]||{}:{})}));
let racePreviousEngine=null;
const persist=()=>{try{
 const {mapPalette:sessionPalette,...savedState}=state;
 if(racePreviousEngine!==null)savedState.mapEngine=racePreviousEngine;
 const value=JSON.stringify(savedState);
 if(native&&typeof native.writeSetting==='function'){
  if(!native.writeSetting('nautic-extensions',value)||native.readSetting('nautic-extensions')!==value)throw Error('Écriture Android non confirmée');
 }
 try{localStorage.setItem('nautic-extensions',value)}catch(_){}
 return true;
}catch(e){alert('Échec de mémorisation des paramètres : '+e.message);return false}};
if(globeMigration&&persist()){try{localStorage.setItem('cheersboat-default-globe-v1','1');}catch(_){}}
try{if(!localStorage.getItem('cheersboat-globe-satellite-v1')){if(state.mapEngine==='vector'&&state.mapProjection==='globe'&&!state.mapRaster){state.mapSatellite=true;persist();}localStorage.setItem('cheersboat-globe-satellite-v1','1');}}catch(_){}
if(state.vehicleAlertsForBothWatches!==true){
 state.alertTypes={
  ...state.alertTypes,
  '42':{...state.alertTypes?.['42'],vehicle:true},
  '44':{...state.alertTypes?.['44'],vehicle:true},
 };
 state.vehicleAlertsForBothWatches=true;
 persist();
}
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const dialog=get('dialog');
const css=document.createElement('style');css.textContent=`
 dialog.nautic-full{width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;border-radius:0;display:flex;flex-direction:column}
 dialog.nautic-full:not([open]){display:none}
 dialog.nautic-full #dialogContent{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column}
 dialog.nautic-full .viewer{flex:1;min-height:20vh;height:auto}
 #nauticSettingsButton{margin-left:4px}
 #mapRecenter,#mapLayers{position:absolute;z-index:800;right:8px}
 #mapRecenter{top:88px;bottom:auto}#mapLayers{top:140px;bottom:auto}
 #windWidget{left:calc(50% + 22px)!important;top:calc(66.666667% + 28px)!important;pointer-events:none}
 #mapBoat{top:66.666667%!important;left:50%!important}
 #boatPhoto{width:100%;height:100%;object-fit:contain}
 dialog .choiceGrid{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
 dialog .choiceGrid button{flex:1 1 145px;min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere;line-height:1.25;min-height:48px;padding:9px 8px}
 dialog textarea,dialog select{width:100%;background:#09273b;color:white;border:1px solid #4a7b91;border-radius:7px;padding:8px}
 dialog textarea{min-height:110px}
 dialog .settingRow{display:grid;grid-template-columns:22px minmax(0,1fr);justify-content:start;align-items:center;gap:12px;margin:0;padding:9px 4px;min-height:44px;width:100%;text-align:left;line-height:1.25;font-size:15px} dialog .settingRow input[type=checkbox]{width:20px;height:20px;margin:0;justify-self:start;flex:none;accent-color:#31b9e9} dialog.nautic-full h3{margin:18px 0 8px;font-size:18px} dialog.nautic-full .dialogTop{flex:none;position:sticky;top:0;background:#0b293e;z-index:2;padding:4px 0 10px} dialog.nautic-full #dialogContent{padding-bottom:30px} dialog .choiceGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:9px} dialog .choiceGrid button{width:100%}
 #app#app#app .nautic-hidden{display:none!important} #nauticExitButton{flex:none;background:#77352c;border-color:#bd6c60} #nauticSettingsButton{flex:none} #recentCalls{width:100%;margin:8px 0} #recentCalls button{display:inline-flex;margin:3px 4px 3px 0;padding:8px;max-width:100%;overflow-wrap:anywhere}
 .emChoices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,175px),1fr));gap:9px;margin:10px 0 20px}.emChoice{min-height:72px;display:flex;align-items:center;gap:9px;text-align:left;background:#103d56;padding:10px;line-height:1.2}.emChoice span{font-size:26px;flex:none}.emChoice strong{font-size:15px;min-width:0;white-space:normal;overflow-wrap:anywhere}.emChoice small{font-size:12px;min-width:0;overflow-wrap:anywhere}.emChoice.active{border:2px solid #74d9f0;background:#245e75}.emPanel{padding:12px 0;border-top:1px solid #42788f}.emAction{display:block;width:100%;min-height:65px;margin:12px 0;font-size:21px;font-weight:800;background:#126b59;border:2px solid #70d6b6}.emUrgentAction{background:#b52d2d;border:2px solid #ff9b9b;color:white;font-size:23px}.emPanel #emContacts{margin-bottom:12px}

 dialog.nautic-full .nauticCameraStage{position:relative;flex:1;min-height:0;background:#000;overflow:hidden;border-radius:7px}dialog.nautic-full .nauticCameraStage .viewer{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;min-height:0;height:100%;width:100%;background:#000}dialog.nautic-full .nauticCameraStage img,dialog.nautic-full .nauticCameraStage video{width:100%;height:100%;object-fit:contain} .camOverlay{position:absolute;top:12px;right:12px;display:flex;gap:8px;z-index:5}.camOverlay button{background:#06253b99;backdrop-filter:blur(3px);min-width:44px;min-height:44px}.camMove{position:absolute;bottom:15px;left:15px;z-index:5;background:#06253b77;padding:8px;border-radius:12px;text-align:center}.camMove button{background:#092e4b99;min-width:46px;min-height:46px;margin:2px}.camMove[hidden]{display:none!important}dialog.nautic-full:has(.nauticCameraStage) .dialogTop{display:none}dialog.nautic-full:has(.nauticCameraStage) #dialogContent{padding:0;overflow:hidden} 
 .testBadge{background:#75420c;color:#fff;padding:5px;border-radius:5px;font-weight:bold}
 `;document.head.append(css);
const openModal=(title,body,full=false)=>{dialog.classList.remove('nautic-settings');dialog.querySelector('.dialogTop #settingsSave')?.remove();dialog.classList.toggle('nautic-full',full);modal(title,body)};
dialog.addEventListener('close',()=>{dialog.classList.remove('nautic-full','nautic-phone-dialog');dialog.querySelector('.dialogTop #favoriteCallSettings')?.remove();});
function nativeCall(fn,...args){if(native&&typeof native[fn]==='function'){native[fn](...args);return true}return false}
function callNumber(n,urgent=false){
 const number=n.replace(/[^+0-9]/g,'');
 const emergency=!state.testMode&&(urgent||/^(15|17|18|112|114|115|119|191|196|197|116000|116117)$/.test(number));
 if(state.callMode==='sip'&&(!emergency||state.sipEmergency===true)){
  if(!state.sipDomain||!nativeCall('dialSip',number,state.sipDomain))alert((window.NauticUI?.translate||String)('Configure le compte SIP et son domaine dans Paramètres → Appels.'));
  return;
 }
 if(emergency&&state.callMode==='sip')alert((window.NauticUI?.translate||String)('Appel d’urgence via le téléphone. Si la tablette ne dispose pas de service vocal, utilise un autre téléphone.'));
 if(!nativeCall('call',n))location.href='tel:'+number;
}
function smsNumber(n,msg){if(!nativeCall('sms',n,msg))location.href='sms:'+n.replace(/[^+0-9]/g,'')+'?body='+encodeURIComponent(msg)}
const head=document.querySelector('header');const headerControls=document.createElement('div');headerControls.id='nauticHeaderControls';head.appendChild(headerControls);const settingsButton=document.createElement('button');
settingsButton.id='nauticSettingsButton';settingsButton.textContent='⚙';settingsButton.title='Paramètres';headerControls.append(settingsButton);const exitButton=document.createElement('button');exitButton.id='nauticExitButton';exitButton.textContent='Réduire';exitButton.title='Réduire CheersBoat';headerControls.append(exitButton);exitButton.onclick=()=>{if(!nativeCall('minimizeApp'))alert((window.NauticUI?.translate||String)('La réduction est disponible dans l’application Android.'));};
window.nauticCameraAddressSync=raw=>{
 try{
  const saved=JSON.parse(raw);
  const report=get('settingNetworkReport');if(report)report.innerHTML=networkAddressReport();
  for(let i=1;i<=3;i++){const key='cam'+i;if(typeof saved[key]!=='string')continue;const changed=cfg[key]!==saved[key];cfg[key]=saved[key];const field=get('settingCam'+i);if(changed&&field)field.value=saved[key];}
 }catch(e){}
};
const plugsButton=document.createElement('button');plugsButton.id='nauticPlugsButton';plugsButton.textContent='🔌 Prises';plugsButton.title='Prises intelligentes';
function equipmentDialog(camera=0){
 openModal('Équipements CheersBoat',`<p class="muted">10 emplacements · recherche sur demande · commandes Tuya non activées</p><div id="equipmentGrid" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px"></div><button id="equipmentSearch">🔎 Rechercher les équipements</button><div id="equipmentResults" class="muted"></div>`,true);
 const grid=get('equipmentGrid');
 for(let n=0;n<10;n++){
  const b=document.createElement('button');b.style.cssText='min-height:80px;min-width:0;padding:4px;font-size:12px;overflow-wrap:anywhere';
  if(n<3){const i=n+1;b.textContent='📷 '+(state['camera'+i]?.name||'Caméra '+i);b.onclick=()=>{dialog.close();cameraDialogNative(i)}}
  else if(n<6){b.textContent='🔌 '+state.smartPlugs[n-3].label;b.onclick=()=>alert((window.NauticUI?.translate||String)('Commande Tuya non encore opérationnelle.'))}
  else{b.textContent='＋ Libre '+(n+1);b.onclick=()=>settingsDialog()}
  grid.append(b);
 }
 get('equipmentSearch').onclick=()=>scanEquipment(get('equipmentResults'),camera);
}
function scanEquipment(box,camera=0){
 box.textContent='Recherche sur le réseau Wi-Fi…';
 const opened=camera?nativeCall('discoverForCamera',camera):nativeCall('scanLocalDevices');
 if(!opened)box.textContent='Recherche disponible dans l’application Android.';
}
let networkDiagnostic=null,networkDiagnosticPending=false,networkDiagnosticTimer=0;
function networkDiagnosticReport(){
 const d=networkDiagnostic,translate=value=>window.NauticCatalog?.uiText(value)||value;
 if(!d)return translate('Diagnostic réseau en cours…');
 const status=value=>translate(value===true?'Oui':value===false?'Non':'Non vérifiable');
 const lines=[translate('Double Wi-Fi (appareil)')+' : '+status(d.dualWifi==='yes'?true:d.dualWifi==='no'?false:null),
  translate('Réseaux Wi-Fi observés')+' : '+(Number.isInteger(d.wifiCount)?d.wifiCount:'—'),
  translate('Internet par Wi-Fi')+' : '+status(d.wifiInternet),translate('Internet mobile')+' : '+status(d.mobileInternet)];
 if(d.dualWifi==='yes'&&Number(d.target)<31)lines.push(translate('Activation du second Wi-Fi à adapter dans CheersBoat.'));
 if(d.sonarWifi==='CONNECTED')lines.push('Wi-Fi sondeur : '+translate('Oui'),'Point d’accès maintenu : '+status(d.primaryWifi));
 else if(['PENDING','WAIT_ADDRESS'].includes(d.sonarWifi))lines.push('Wi-Fi sondeur : connexion…');
 else if(['ADDRESS_MISSING','TIMEOUT','PRIMARY_LOST','LOST','PERMISSION','INVALID','FAILED'].includes(d.sonarWifi))lines.push('Wi-Fi sondeur : '+({ADDRESS_MISSING:'Adresse IP incompatible',TIMEOUT:'Android n’a pas confirmé',PRIMARY_LOST:'Point d’accès perdu',LOST:'Second Wi-Fi perdu',PERMISSION:'Autorisation manquante',INVALID:'Identifiants invalides',FAILED:'Connexion refusée'}[d.sonarWifi]));
 else if(d.dualWifi==='yes'&&Number(d.target)>=31)lines.push('Double Wi-Fi : à connecter depuis Sonde');
 return lines.join('\n');
}
function showNetworkDiagnostic(){const box=get('settingNetworkDiagnostic');if(box)box.textContent=networkDiagnosticReport();}
function requestNetworkDiagnostic(){
 if(networkDiagnosticPending)return;networkDiagnosticPending=true;
 if(!nativeCall('requestNetworkDiagnostic')){networkDiagnosticPending=false;networkDiagnostic={};showNetworkDiagnostic();return;}
 clearTimeout(networkDiagnosticTimer);networkDiagnosticTimer=setTimeout(()=>{if(networkDiagnosticPending){networkDiagnosticPending=false;if(!networkDiagnostic)networkDiagnostic={};showNetworkDiagnostic();}},5000);
}
window.nauticNetworkDiagnostic=raw=>{clearTimeout(networkDiagnosticTimer);try{networkDiagnostic=JSON.parse(raw);}catch(e){networkDiagnostic={};}networkDiagnosticPending=false;showNetworkDiagnostic();};
window.addEventListener('nauticstartupmap',requestNetworkDiagnostic,{once:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestNetworkDiagnostic();});
window.addEventListener('nautic-language-change',showNetworkDiagnostic);
function networkAddressReport(){
 let rows=[],states={};
 try{rows=JSON.parse(readSetting('nautic-network-last')||'[]').map(ip=>({ip}))}catch(e){}
 try{states=JSON.parse(readSetting('nautic-network-status')||readSetting('nautic-network-states')||'{}')}catch(e){}
 if(!rows.length){try{rows=JSON.parse(readSetting('nautic-network-results')||'[]')}catch(e){}}
 rows.sort((a,b)=>a.ip.localeCompare(b.ip,undefined,{numeric:true}));
 return rows.length?'<p class="muted">Dernière analyse mémorisée (🔌 = réponse sans vidéo · ❔ = aucune réponse aux tests) :</p><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px">'+rows.map(d=>{
 const kind=states[d.ip]||(d.responding===false?'offline':d.rtsp?'unknown':d.responding?'unknown':'pending');
 const symbol=kind==='camera'?'📷':kind==='rtsp'?'🎥':kind==='offline'?'❔':kind==='unknown'?'🔌':'◌';
 return '<div class="emPanel">'+symbol+' '+esc(d.ip)+'</div>';
 }).join('')+'</div>':'<p class="muted">Aucune analyse enregistrée.</p>';
}
function plugsDialog(){equipmentDialog()}
plugsButton.onclick=plugsDialog;
const mapWrap=get('mapWrap');
const recenter=document.createElement('button');recenter.id='mapRecenter';recenter.textContent='⌖';recenter.title='Recentrer';mapWrap.append(recenter);
function updateRecenterIcon(zoom=map?.getZoom()){
 const near=Number.isFinite(zoom)&&zoom>=14;
 recenter.textContent=near?'⊖':'⊕';
 recenter.title='54 · Recentrer · '+(near?'vue rapprochée → vue large':'vue large → vue rapprochée');
 recenter.setAttribute('aria-label',recenter.title);
}
window.nauticRecenterZoom=updateRecenterIcon;
if(map)map.on('zoomend',()=>updateRecenterIcon());
updateRecenterIcon();
recenter.onclick=()=>{
 window.nauticCloseAISPopups?.();
 if(window.nauticReturnFromRace?.(true))return;
 if(!map||!latest)return;
 if(!Number.isFinite(latest.acc)||latest.acc>35){resumeNavigationAtGps(false,true);return;}
 // Read the displayed camera rather than the hidden legacy map. A distant
 // exploration always returns close to GPS, even if it is already zoomed in.
 const zoom=navigationRecenterZoom(window.nauticVectorZoom?.()??map.getZoom(),mapViewAtGps());
 gpsFollowTarget={...latest};smoothCenter={lat:latest.lat,lon:latest.lon};
 manualRotationUntil=0;userMapRotation=0;
 if(window.nauticAnimatedRecenter?.(latest,zoom,true)){updateRecenterIcon(zoom);return;}
 window.nauticLeaveRaceForTravel?.();
 map.setView([latest.lat,latest.lon],Math.min(map.getMaxZoom(),Math.max(map.getMinZoom(),zoom)),{animate:true,duration:.9/(window.nauticAnimationSpeed?.()||1)});
 rotateMap();window.nauticResumeMapFollow?.();
 updateRecenterIcon(zoom);
};
// Keep the race shortcut directly below the GPS return, including when
// the toolbar moves in landscape. Hide until both controls have a position.
const raceReturn=document.createElement('button');raceReturn.id='mapRaceRecenter';raceReturn.type='button';raceReturn.hidden=true;raceReturn.title='Écran d’accueil';raceReturn.setAttribute('aria-label',raceReturn.title);raceReturn.textContent='⌂';mapWrap.append(raceReturn);
raceReturn.onclick=()=>{window.nauticCloseAISPopups?.();window.nauticOpenWelcome?.();};
let raceReturnFrame=0;
function positionRaceReturn(){
 if(raceReturnFrame)return;
 raceReturnFrame=requestAnimationFrame(()=>{
  raceReturnFrame=0;const b=recenter.getBoundingClientRect(),w=mapWrap.getBoundingClientRect();
  const adaptive=document.getElementById('app')?.classList.contains('nautic-adaptive-layout');
  const visible=!window.nauticStartupChartHidden&&!window.nauticStartupPending&&!mapWrap.classList.contains('nautic-no-chart')&&b.width>0&&b.height>0&&(adaptive?b.bottom<=w.bottom+1:b.bottom+38<=w.bottom)&&getComputedStyle(recenter).visibility!=='hidden';
  if(!visible){raceReturn.hidden=true;return;}
  if(!adaptive){
   raceReturn.style.left=Math.round(b.left-w.left-mapWrap.clientLeft+(b.width-32)/2)+'px';
   raceReturn.style.top=Math.round(b.bottom-w.top-mapWrap.clientTop+6)+'px';
  }
  raceReturn.hidden=false;
 });
}
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(positionRaceReturn);observer.observe(mapWrap);observer.observe(recenter);}
if(typeof MutationObserver==='function'){const observer=new MutationObserver(positionRaceReturn);observer.observe(mapWrap,{attributes:true,attributeFilter:['class','style']});observer.observe(recenter,{attributes:true,attributeFilter:['class','style','hidden']});}
for(const event of ['resize','orientationchange','nauticstartupmap','nauticaisready','nautic-race-change'])window.addEventListener(event,positionRaceReturn);
positionRaceReturn();
const layers=document.createElement('button');layers.id='mapLayers';layers.textContent='▤';layers.title='Fond de carte';mapWrap.append(layers);
const layerDefs={osm:{label:'OpenStreetMap',url:'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',maxZoom:19,attr:'© OpenStreetMap'},topo:{label:'Topographique',url:'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',maxZoom:17,attr:'© OpenTopoMap'},sat:{label:'Satellite classique',url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',maxZoom:19,attr:'© Esri'},
 streets:{label:'Routière Esri',url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',maxZoom:19,attr:'Tiles © Esri · HERE · Garmin · contributeurs'},
 relief:{label:'Topographique Esri',url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',maxZoom:19,attr:'Tiles © Esri · contributeurs'},
 sea:{label:'OpenSeaMap — balisage',url:'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',maxZoom:18,attr:'© OpenStreetMap'}};
window.nauticRasterChartDefinition=id=>layerDefs[id];
let chosenLayer=null;
function setLayer(id){
 if(window.nauticStartupPending||!map||!window.L)return;
 window.nauticStartupChartState?.('loading');
 layoutNavigationMap();map.invalidateSize();
 map.eachLayer(l=>{if(l instanceof L.TileLayer)map.removeLayer(l)});
 const d=layerDefs[id];if(!d){chosenLayer=null;window.nauticStartupChartState?.('failed');return;}
 const base=L.tileLayer(d.url,{maxZoom:d.maxZoom,attribution:d.attr}),layers=[base];
 if(id==='sea')layers.push(L.tileLayer('https://t1.openseamap.org/seamark/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenSeaMap'}));
 chosenLayer=base;
 const errors=new Set();let mounted=false;
 const check=()=>{
  if(!mounted||chosenLayer!==base||state.mapEngine!=='legacy'||layers.some(layer=>layer.isLoading?.()))return;
  window.nauticStartupChartState?.(errors.size?'failed':'ready');
 };
 layers.forEach(layer=>{
  layer.on('tileerror',e=>{errors.add(e.tile);});
  layer.on('tileload tileunload',e=>{errors.delete(e.tile);});
  layer.on('loading',()=>{if(chosenLayer===base)window.nauticStartupChartState?.('loading');});
  layer.on('load',check);
  layer.addTo(map);
 });
 mounted=true;check();
 state.map=id;persist();let foot=document.querySelector('.mapFoot');if(foot)foot.textContent='Carte '+d.label+' · suivi GPS';rotateMap();
}
window.nauticChartSelection=engine=>{
 const selected=navigationMapEngine(engine);if(selected!=='none')state.lastMapEngine=selected;
 mapWrap.classList.toggle('nautic-no-chart',selected==='none');
 mapWrap.dataset.nauticQuickChart=selected==='legacy'?'classic':selected==='none'?'none':state.mapRaster&&state.mapRaster!=='sat'?'printed':'vector';
 window.dispatchEvent(new window.Event('nautic-chart-mode'));
};
window.nauticChartSelection(state.mapEngine);
window.nauticClearChart=()=>{
 if(map&&window.L)map.eachLayer(layer=>{if(layer instanceof L.TileLayer)map.removeLayer(layer)});
 chosenLayer=null;get('mapFallback').style.display='none';
 const foot=document.querySelector('.mapFoot');if(foot)foot.textContent='Aucun fond de carte · suivi GPS';
};
window.nauticRestoreLegacy=()=>setLayer(state.map);
window.nauticPrepareStartupMap=()=>{
 // An explicit no-chart preference is a real welcome-screen mode.
 if(state.mapEngine==='legacy'&&!layerDefs[state.map]){state.map='osm';persist();}
 window.nauticApplyNavigation?.(state);
};
// When the user explicitly returns from a no-chart welcome, use the last actual map.
window.nauticWelcomeReturnMap=()=>{
 if(navigationMapEngine(state.mapEngine)!=='none')return;
 state.mapEngine=navigationMapEngine(state.lastMapEngine)==='legacy'?'legacy':'vector';
 if(state.mapEngine==='legacy'&&!layerDefs[state.map])state.map='osm';
 window.nauticApplyNavigation?.(state);
};
// Race opened from the welcome screen requires a chart but must not overwrite
// the remembered no-chart preference unless the user explicitly chooses one.
window.nauticPrepareRaceChart=()=>{
 window.nauticExitChartArchive?.();
 if(navigationMapEngine(state.mapEngine)==='none'){racePreviousEngine=state.mapEngine;state.mapEngine='vector';}
 window.nauticApplyNavigation?.(state);
};
window.nauticRestoreRaceChart=()=>{
 if(racePreviousEngine===null)return;
 state.mapEngine=racePreviousEngine;racePreviousEngine=null;window.nauticApplyNavigation?.(state);
};
// 54 returns by an animated globe flight; the default return is immediate.
// Keep the chart and refresh local AIS without resetting its appearance.
window.nauticReturnFromRace=(animated=false)=>{
 if(window.NauticRace?.active?.()!==true)return false;
 window.nauticAISResumeNavigation?.(true);
 if(window.NauticRace?.active?.())window.nauticLeaveRaceForTravel?.();
 racePreviousEngine=null;
 window.nauticCancelCameraFlight?.();
 window.nauticWelcomeReturnMap?.();
 if(animated){resumeNavigationAtGps(false,true);return true;}
 resumeNavigationAtGps(true);
 window.nauticRefreshDayNightAtLocation?.(latest);
 window.nauticApplyNavigation?.(state);
 return true;
};
// Retry the selected chart without changing saved preferences.
window.nauticRetryStartupMap=()=>{
 const engine=navigationMapEngine(state.mapEngine);
 if(engine==='vector')window.nauticRetryVectorStartup?.();
 else if(engine==='legacy')setLayer(layerDefs[state.map]?state.map:'osm');
 else window.nauticWelcomeReturnMap?.();
};
// Explicit navigation restart: restore the chart without overwriting its appearance or route.
window.nauticResumeNavigation=()=>{
 // Release the foreground first. A failed secondary panel must never prevent
 // the explicit return to the chart and reliable GPS fix.
 const step=fn=>{try{return fn();}catch(error){console.warn('Reprise :',error);return undefined;}};
 step(()=>window.nauticAcknowledgeResume?.());
 // The active or scheduled sounder remains independent of Reprise.
 step(()=>window.nauticCancelPostcardLive?.());
 step(()=>window.nauticSondeurResumeNavigation?window.nauticSondeurResumeNavigation():window.nauticSondeurMenu?.(false));
 step(()=>window.nauticReleaseStartup?.());
 step(()=>window.nauticAISResumeNavigation?.());
 step(()=>window.nauticEndMapInteraction?.());
 const fluvial=step(()=>window.nauticCancelChartExploration?.());
 const terrestrial=step(()=>window.nauticLandRoute?.resumeNavigation?.());
 // The two commerce systems stay independent, except for this reset.
 step(()=>window.nauticShops?.setEnabled?.(false,{recenter:false}));
 step(()=>{if(window.NauticChartLayers?.enabled('shops')===true)window.NauticChartLayers.set('shops',false);});
 // Close views without changing saved route or safety monitoring.
 step(()=>window.nauticCloseNavigationCameras?.(fluvial===true||terrestrial===true));
 step(()=>window.nauticHideSavNumbers?.());
 step(()=>window.nauticCancelLocatedObject?.());
 step(()=>{if(typeof editingLayout!=='undefined'&&editingLayout){dragging?.el?.classList.remove('nautic-dragging');stopLayoutEdit();}});
 const current=navigationMapEngine(state.mapEngine);
 if(current==='none'){
  state.mapEngine=state.lastMapEngine==='legacy'&&layerDefs[state.map]?'legacy':'vector';
  step(()=>window.nauticChartSelection(state.mapEngine));step(()=>persist());
 }
 if(!terrestrial)step(()=>setChartPitch(MAX_VECTOR_PITCH));
 resumeNavigationAtGps(true);
 if(current==='none'||window.nauticVectorStatus?.()?.failed||current==='legacy'&&!chosenLayer){if(state.mapEngine==='legacy'&&!layerDefs[state.map])state.map='osm';window.nauticApplyNavigation?.(state);}
 step(()=>window.nauticPositionBoat?.());
 // Re-enable waterways without touching detailed safety settings.
 step(()=>{if(window.NauticChartLayers?.enabled('works')===false)window.NauticChartLayers.set('works',true);});
};
function mapTransparency(value){
 const percent=Number.isFinite(value)?Math.min(80,Math.max(0,value)):50;
 document.documentElement.style.setProperty('--nautic-ui-opacity',String(1-percent/100));
 return percent;
}
mapTransparency(state.mapTransparency);
// DOM captions are kept in French until the reversible UI translator scans
// them; pre-translated HTML used to be impossible to restore on language change.
const tr=(fr,en,nl)=>fr;
const objectLabel=(id,fallback)=>window.NauticCatalog?.text(id,'name','fr')||fallback;
function renderPaletteColors(){
 const list=get('mapPaletteColorRows'),reset=get('mapPaletteColorsReset');if(!list||!reset)return;
 const palette=selectedVectorPalette(state.mapPalette),api=window.nauticWaterOnly,rows=api?.paletteColors(palette)||[];
 list.replaceChildren();reset.disabled=!rows.length;
 if(!rows.length){const p=document.createElement('p');p.className='muted';p.textContent='Active le fond vectoriel et attends le chargement de la palette.';list.append(p);return;}
 for(const row of rows){
  const label=document.createElement('label'),swatch=document.createElement('span'),code=document.createElement('span'),output=document.createElement('output'),slider=document.createElement('input');
  label.className='nautic-palette-color-row';swatch.className='nautic-palette-swatch';swatch.style.backgroundColor=row.key;swatch.setAttribute('aria-hidden','true');
  code.textContent=row.key.toUpperCase();code.setAttribute('data-no-i18n','');output.textContent=row.percent+' %';
  slider.type='range';slider.min='0';slider.max='100';slider.step='5';slider.value=String(row.percent);slider.setAttribute('aria-label',row.key);
  slider.oninput=()=>{output.textContent=slider.value+' %';api.setColorTransparency(palette,row.key,Number(slider.value));};
  label.append(swatch,code,output,slider);list.append(label);
 }
}
window.addEventListener('nautic-palette-colors-change',renderPaletteColors);
function paletteLocation(){const pinned=window.nauticPaletteFlightLocation?.();if(pinned)return pinned;const view=window.nauticWeatherMapLocation?.();return view?.manual&&Number.isFinite(view.lat)&&Number.isFinite(view.lon)?view:latest;}
function updateDayNight(point=paletteLocation()){
 const effective=dayNight.effective(new Date(),point);
 const previous=state.mapPalette;
 state.mapPalette=effective;
 window.nauticCompassContrast?.(effective);
 const menu=get('mapPaletteChoice');if(menu)menu.value=dayNight.choice;
 window.dispatchEvent(new CustomEvent('nautic-palette-mode',{detail:dayNight.choice}));
 if(previous!==effective){
  const current=get('mapPaletteEffective');if(current)current.textContent=vectorPalettes[effective];
  if(state.mapEngine==='vector')window.nauticApplyNavigation?.(state);
  renderPaletteColors();
 }
}
window.nauticPaletteForLocation=(point,date=new Date())=>dayNight.choice==='auto'?dayNight.effective(date,point):null;
window.nauticRefreshDayNightAtLocation=point=>{if(dayNight.choice==='auto')updateDayNight(point);};
window.nauticDayNightMode=()=>dayNight.choice;
window.nauticToggleDayNight=()=>{dayNight.cycle(new Date(),paletteLocation());updateDayNight();};
// A minute is sufficient for sunrise/sunset; first fix corrects the fallback.
let havePaletteFix=!!latest;
window.addEventListener('nauticgpsfix',()=>{if(!havePaletteFix){havePaletteFix=true;updateDayNight();}});
window.nauticEvery(()=>{if(dayNight.choice==='auto')updateDayNight();},60000,true);
window.addEventListener('nautic-weather-map-settled',()=>{if(dayNight.choice==='auto')updateDayNight();});
window.addEventListener('nauticmapfollow',()=>{if(dayNight.choice==='auto')updateDayNight();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&dayNight.choice==='auto')updateDayNight();});

// Both chart settings and the two lower quick buttons share one pitch setter.
function chartPitchLimit(){return state.mapEngine==='legacy'?MAX_CLASSIC_PITCH:MAX_VECTOR_PITCH;}
let navigationPitchBackup=null;const flatViewOwners=new Set();
function setChartPitch(value,save=false){
 mapPitch=clampMapPitch(value,chartPitchLimit());
 const input=get('mapPitch'),output=get('mapPitchValue');
 if(input)input.value=String(mapPitch);
 if(output)output.textContent=mapPitch+'°';
 rotateMap();
 window.nauticApplyMapPitch?.();
 if(save&&navigationPitchBackup===null){state.mapPitch=mapPitch;persist();}
 return mapPitch;
}
window.nauticSetChartPitch=(value,save=false)=>setChartPitch(value,save);
window.nauticAdjustMapPitch=delta=>setChartPitch(mapPitch+(delta===5?5:delta===-5?-5:0),true);
// The land itinerary and the 5 km shop overview share a temporary flat view.
function temporaryFlatView(owner,active){
 if(active){
  if(navigationPitchBackup===null)navigationPitchBackup=mapPitch;
  flatViewOwners.add(owner);return setChartPitch(0);
 }
 if(!flatViewOwners.delete(owner))return mapPitch;
 if(flatViewOwners.size)return setChartPitch(0);
 if(navigationPitchBackup!==null){const previous=navigationPitchBackup;navigationPitchBackup=null;return setChartPitch(previous);}
 return mapPitch;
}
window.nauticLandRouteView=active=>temporaryFlatView('land',active);
window.nauticShopsAreaView=active=>temporaryFlatView('shops',active);
window.nauticReturnShopGps=()=>{window.nauticEndMapInteraction?.();return resumeNavigationAtGps();};

let chartArchiveProgressTimer=0;
function watchChartArchiveProgress(){
 if(chartArchiveProgressTimer)return;
 const output=document.createElement('output');output.className='nautic-chart-archive-progress';output.setAttribute('role','status');output.setAttribute('aria-live','polite');get('mapWrap').append(output);
 const refresh=()=>{
  let packs;try{packs=JSON.parse(native?.listChartArchives?.()||'[]');}catch(_){packs=[];}
  const current=packs.find(p=>p.status==='downloading'),latest=current||packs[0];
  if(!latest){clearInterval(chartArchiveProgressTimer);chartArchiveProgressTimer=0;output.remove();return;}
  const pct=Math.min(100,Math.round((latest.processed??latest.count)/Math.max(1,latest.expected)*100));
  const next=current?'Carte locale · '+pct+' % · '+(latest.bytes/1e6).toFixed(1)+' Mo':latest.status==='complete'?'Carte locale enregistrée · '+(latest.bytes/1e6).toFixed(1)+' Mo':'Enregistrement partiel · '+latest.count+'/'+latest.expected;
  if(output.textContent!==next)output.textContent=next;
  if(!current){clearInterval(chartArchiveProgressTimer);chartArchiveProgressTimer=0;setTimeout(()=>output.remove(),5000);}
 };
 chartArchiveProgressTimer=setInterval(refresh,2000);refresh();
}
function mapDialog(){
 const pitchLimit=chartPitchLimit;
 const displayedPitch=clampMapPitch(mapPitch,pitchLimit());
 const displayedTransparency=mapTransparency(state.mapTransparency);
 const colorSettings=[['mapWaterOnly','water','Transparence de l’eau'],['mapGreenOnly','green','Transparence de la végétation'],['mapLightOnly','light','Transparence des zones claires']];
 openModal(tr('Choisir la carte','Choose chart','Kaart kiezen'),`<button type="button" id="chooseNoMap">${tr("Aucun fond de carte","No chart background")}</button><button type="button" id="chooseVectorMap">${tr("MapLibre · vectorielle · libellés horizontaux","MapLibre · vector chart · horizontal labels","MapLibre · vectorkaart · horizontale labels")}</button><button type="button" id="chooseSatelliteMap" aria-pressed="${state.mapEngine==='vector'&&state.mapProjection==='globe'&&!state.mapSatellite}">${tr("Globe vectoriel · sans satellite","Vector globe · without satellite","Vectorwereldbol · zonder satelliet")}</button><button type="button" id="chooseGlobeMap" aria-pressed="${state.mapEngine==='vector'&&state.mapProjection==='globe'&&state.mapSatellite===true}">${tr("Globe · Satellite et informations","Globe · Satellite and chart details","Wereldbol · Satelliet en kaartdetails")}</button><div class="choiceGrid">${Object.entries(layerDefs).map(([k,v])=>`<button data-map="${k}" aria-pressed="${(state.mapEngine==='legacy'&&state.map===k||state.mapEngine==='vector'&&state.mapRaster===k)}">${v.label}</button>`).join('')}</div>
 <p class="muted">Les boutons inférieurs commandent les informations ajoutées ; les inscriptions imprimées dans les fonds classiques restent visibles.</p>
 <fieldset><legend>Carte locale · OpenFreeMap</legend>
 <p class="muted">Enregistre les ressources des vues vectorielles consultées depuis l’ouverture de la carte (3 000 ressources, 50 Mo maximum par enregistrement). Les archives restent sur cet appareil. Couverture limitée, pas une carte nautique homologuée.</p>
 <button type="button" id="saveChartArchive">Conserver les vues consultées</button>
 <output id="chartArchiveMessage" aria-live="polite"></output><div id="chartArchiveProgressBox" hidden><progress id="chartArchiveProgress" max="100" value="0" style="width:100%" aria-label="Progression de l’archivage"></progress><p id="chartArchiveProgressText" role="status" class="muted"></p></div><p id="chartArchiveTotal" class="muted"></p>
 <label>Archives locales <select id="chartArchiveList"><option value="">Aucune archive</option></select></label>
 <button type="button" id="openChartArchive" disabled>Ouvrir la vue enregistrée</button>
 </fieldset>
 <label><input id="mapGlobeGrid" type="checkbox" ${state.globeGrid===true?'checked':''}> ${tr("Quadrillage du globe","Globe grid","Wereldbolraster")}</label>
 <label><input id="mapGlobeNight" type="checkbox" ${state.globeNight!==false?'checked':''}> ${tr("Jour et nuit sur le globe","Day and night on the globe","Dag en nacht op de wereldbol")}</label>
 <label>${objectLabel("mapPaletteChoice","Palette MapLibre")} <select id="mapPaletteChoice"><option value="auto" ${dayNight.choice==='auto'?'selected':''}>Automatique · jour/nuit</option>${Object.entries(vectorPalettes).map(([id,label])=>`<option value="${id}" ${dayNight.choice===id?'selected':''}>${tr(label,({liberty:'Liberty · current',bright:'Bright · colourful',positron:'Positron · muted',dark:'Dark · night',fiord:'Fiord · dark blue'})[id]||label,({liberty:'Liberty · huidig',bright:'Bright · kleurrijk',positron:'Positron · gedempt',dark:'Dark · nacht',fiord:'Fiord · donkerblauw'})[id]||label)}</option>`).join('')}</select><output id="mapPaletteEffective">${vectorPalettes[state.mapPalette]}</output></label>
 <button type="button" id="mapWorkSettings">Carte et ouvrages</button><button type="button" id="mapSignCoverage">Couverture des panneaux</button><div class="nautic-local-settings-bar"><button type="button" id="mapLocalSettings" aria-label="Paramètres de la carte" aria-expanded="false">⚙</button></div><section id="mapLocalOptions" class="nautic-local-settings" hidden>
 <label>${objectLabel("mapPitch","Inclinaison de la carte")} <output id="mapPitchValue">${displayedPitch}°</output><input type="range" id="mapPitch" min="0" max="${pitchLimit()}" step="5" value="${displayedPitch}"></label>
 <label class="nautic-map-transparency">${objectLabel("mapTransparency","Transparence des boutons et pop-up")} <output id="mapTransparencyValue">${displayedTransparency} %</output><input type="range" id="mapTransparency" min="0" max="80" step="5" value="${displayedTransparency}"></label>
 <label>Rafraîchissement du point GPS : <output id="gpsMapRefreshValue">1 s</output><input type="range" id="gpsMapRefresh" data-object-number="714" min="0" max="4" step="1" value="2" aria-label="Cadence d’affichage GPS sur la carte"></label>
 <p class="muted">Cadence d’affichage de la position sur la carte, selon les relevés GPS disponibles.</p>
 <fieldset><legend>${tr("Transparences sélectives · MapLibre","Selective transparency · MapLibre","Selectieve transparantie · MapLibre")}</legend>
 ${colorSettings.map(([id,kind,label])=>{const percent=window.nauticWaterOnly?.getTransparency(kind)??0;return '<label'+(kind==='green'&&state.mapSatellite===true?' hidden':'')+'>'+objectLabel(id,label)+' <output>'+percent+' %</output><input id="'+id+'" type="range" min="0" max="100" step="5" value="'+percent+'"></label>';}).join('')}</fieldset>
 <details id="mapPaletteColors"><summary>Transparence par couleur</summary><p class="muted">Réglages propres à cette palette. Attention : les routes et les libellés du fond peuvent devenir moins visibles. Les couleurs personnalisées priment sur les réglages sélectifs, sauf le curseur Eau.</p><div id="mapPaletteColorRows"></div><button id="mapPaletteColorsReset" type="button">Réinitialiser les couleurs de cette palette</button></details></section>
 <p class="muted">${tr("Vue en perspective. OpenSeaMap ajoute le balisage disponible. Connexion Internet nécessaire.","Perspective view. OpenSeaMap adds available navigation marks. Internet connection required.","Perspectiefweergave. OpenSeaMap voegt beschikbare vaarwegmarkeringen toe. Internetverbinding vereist.")}</p>`);
 const archiveList=get('chartArchiveList'),archiveMessage=get('chartArchiveMessage'),archiveOpen=get('openChartArchive');
 let packs=[];
 const refreshArchives=()=>{try{packs=JSON.parse(native?.listChartArchives?.()||'[]');if(!Array.isArray(packs))packs=[];}catch(_){packs=[];}
  const current=packs.find(p=>p.status==='downloading'),latest=current||packs[0],progressBox=get('chartArchiveProgressBox');
  progressBox.hidden=!latest;
  if(latest){const processed=Math.max(0,Number(latest.processed??latest.count)||0),expected=Math.max(1,Number(latest.expected)||1),pct=Math.min(100,Math.round(processed/expected*100));get('chartArchiveProgress').value=pct;get('chartArchiveProgressText').textContent=(current?'En cours':latest.status==='complete'?'Terminé':'Incomplet')+' · '+pct+' % examinés · '+latest.count+'/'+latest.expected+' ressources conservées · '+(latest.bytes/1e6).toFixed(2)+' Mo';}
  const total=packs.reduce((acc,p)=>acc+(Number(p.bytes)||0),0),resources=packs.reduce((acc,p)=>acc+(Number(p.count)||0),0);
  get('chartArchiveTotal').textContent=packs.length+' archive(s) · '+resources+' ressources stockées · '+(total/1e6).toFixed(2)+' Mo (doublons possibles)';
  get('saveChartArchive').disabled=!!current;
  const selected=archiveList.value;archiveList.replaceChildren();
  if(!packs.length)archiveList.add(new Option('Aucune archive',''));
  for(const entry of packs){const stateLabel=entry.status==='complete'?'enregistrée':entry.status==='downloading'?'en cours':'incomplète';const date=new Date(entry.date).toLocaleString();const option=new Option(date+' · '+stateLabel+' · '+entry.count+'/'+entry.expected+' · '+(entry.bytes/1e6).toFixed(1)+' Mo',entry.id);option.disabled=entry.status!=='complete';archiveList.add(option);}
  if(packs.some(p=>p.id===selected&&p.status==='complete'))archiveList.value=selected;
  archiveOpen.disabled=!packs.some(p=>p.id===archiveList.value&&p.status==='complete');
 };
 archiveList.onchange=()=>{archiveOpen.disabled=!packs.some(p=>p.id===archiveList.value&&p.status==='complete');};
 get('saveChartArchive').onclick=()=>{const result=window.nauticSaveChartArchive?.()||'Carte indisponible.';archiveMessage.textContent=result==='OK'?'Enregistrement en arrière-plan. Les ressources déjà conservées ne sont pas supprimées.':result;if(result==='OK')watchChartArchiveProgress();refreshArchives();};
 archiveOpen.onclick=()=>{const selected=packs.find(p=>p.id===archiveList.value&&p.status==='complete');if(!selected)return;state.mapEngine='vector';state.mapRaster=null;state.mapSatellite=false;state.mapProjection=selected.view.projection==='mercator'?'mercator':'globe';persist();window.nauticApplyNavigation?.(state);if(window.nauticOpenChartArchive?.(selected))dialog.close();else archiveMessage.textContent='Impossible d’ouvrir cette archive.';};
 refreshArchives();const archiveTimer=setInterval(()=>{if(!archiveList.isConnected||!dialog.open){clearInterval(archiveTimer);return;}refreshArchives();},1500);
 get('mapWorkSettings').onclick=()=>settingsDialog('settingWaterwayWorks');
 get('mapSignCoverage').onclick=()=>{if(!window.nauticShowSignCoverage?.())alert('Active les panneaux et zoome sur la zone.');};
 const gear=get('mapLocalSettings'),local=get('mapLocalOptions');gear.onclick=()=>{local.hidden=!local.hidden;gear.setAttribute('aria-expanded',String(!local.hidden));window.nauticNumberObjects?.();};
 get('chooseNoMap').onclick=()=>{window.nauticCloseRace?.();racePreviousEngine=null;state.mapEngine='none';persist();window.nauticApplyNavigation?.(state);dialog.close();};
 get('chooseVectorMap').onclick=()=>{racePreviousEngine=null;state.mapEngine='vector';state.mapRaster=null;state.mapSatellite=false;state.mapProjection='mercator';persist();window.nauticApplyNavigation?.(state,true);dialog.close();};
 get('chooseSatelliteMap').onclick=()=>{racePreviousEngine=null;state.mapEngine='vector';state.mapRaster=null;state.mapSatellite=false;state.mapProjection='globe';persist();window.nauticApplyNavigation?.(state,true);dialog.close();};
 get('chooseGlobeMap').onclick=()=>{racePreviousEngine=null;state.mapEngine='vector';state.mapRaster=null;state.mapSatellite=true;state.mapProjection='globe';persist();window.nauticApplyNavigation?.(state,true);window.nauticShowGlobe?.();dialog.close();};
 get('mapGlobeNight').onchange=e=>{state.globeNight=e.target.checked;persist();window.nauticApplyNavigation?.(state);};
 get('mapGlobeGrid').onchange=e=>{state.globeGrid=e.target.checked;persist();window.nauticApplyNavigation?.(state);};
 get('mapPaletteChoice').onchange=e=>{dayNight.select(e.target.value);updateDayNight();};
 get('mapPaletteColorsReset').onclick=()=>window.nauticWaterOnly?.resetColors(selectedVectorPalette(state.mapPalette));renderPaletteColors();
 for(const [id,kind] of colorSettings){const slider=get(id);slider.oninput=()=>{const percent=Number(slider.value);slider.previousElementSibling.textContent=percent+' %';window.nauticWaterOnly?.setTransparency(percent,kind);};}
 const gpsSteps=[250,500,1000,2000,5000];
 const gpsSlider=get('gpsMapRefresh'),gpsValue=get('gpsMapRefreshValue');
 const labelGps=ms=>gpsValue.textContent=(ms/1000).toLocaleString('fr-FR')+' s';
 gpsSlider.value=String(Math.max(0,gpsSteps.indexOf(window.nauticGpsRefresh?.()||1000)));
 labelGps(gpsSteps[Number(gpsSlider.value)]);
 gpsSlider.oninput=()=>{const ms=gpsSteps[Number(gpsSlider.value)];labelGps(ms);window.nauticSetGpsRefresh?.(ms);};
 const transparency=get('mapTransparency');
 transparency.oninput=()=>{
  state.mapTransparency=mapTransparency(Number(transparency.value));
  get('mapTransparencyValue').textContent=state.mapTransparency+' %';
 };
 transparency.onchange=()=>persist();
 const pitchInput=get('mapPitch'),pitchValue=get('mapPitchValue');
 dialog.querySelectorAll('[data-map]').forEach(b=>b.onclick=()=>{
  racePreviousEngine=null;state.map=b.dataset.map;state.mapRaster=b.dataset.map;state.mapEngine='vector';state.mapSatellite=false;state.mapProjection='mercator';persist();window.nauticApplyNavigation?.(state,true);
  pitchInput.max=pitchLimit();pitchInput.value=clampMapPitch(mapPitch,pitchLimit());
  pitchValue.textContent=pitchInput.value+'°';
  dialog.querySelectorAll('[data-map]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
 });
 pitchInput.oninput=()=>setChartPitch(pitchInput.value);
 pitchInput.onchange=()=>{if(navigationPitchBackup===null){state.mapPitch=mapPitch;persist();}};
}
layers.onclick=mapDialog;
const photoFallback='bateau.jpg';
function applyPhoto(){const card=get('boatCard');if(!card)return;const src=state.boatPhoto||photoFallback;card.style.backgroundImage=`linear-gradient(0deg,rgba(3,20,32,.82),rgba(3,20,32,.20)),url("${src.replaceAll('"','%22')}")`;card.style.backgroundSize='cover';card.style.backgroundPosition='center';const sketch=card.querySelector('.boatSketch');if(sketch)sketch.style.display='none'}
applyPhoto();
window.nauticSelectedImage=data=>{if(window.nauticCameraPhotoPending){const i=window.nauticCameraPhotoPending;window.nauticCameraPhotoPending=0;state['camera'+i].image=data;persist();updateCameras();return}state.boatPhoto=data;persist();applyPhoto();boatDialog()};
function boatDialog(){openModal('Mon bateau',`<img src="${state.boatPhoto||photoFallback}" style="max-height:34vh;max-width:100%;object-fit:contain" alt="Bateau">
 <p>Kotter acier · 13,40 × 4,30 m · TE 1,35 m · TA 3,45 m</p>
 <div class="dialogActions"><button id="boatImage">Choisir une photo</button><button id="boatOpen">Ouvrir Mon bateau dans CheersBoat</button></div>
 <p class="muted">Ouverture intégrée à CheersBoat.</p>`,true);
 get('boatImage').onclick=()=>{if(!nativeCall('pickImage')){let f=document.createElement('input');f.type='file';f.accept='image/*';f.onchange=()=>{let file=f.files[0];if(!file)return;if(file.size>3000000){alert((window.NauticUI?.translate||String)('Image trop volumineuse'));return}let r=new FileReader();r.onload=()=>window.nauticSelectedImage(r.result);r.readAsDataURL(file)};f.click()}};
 get('boatOpen').onclick=()=>{if(!nativeCall('openBoat'))alert((window.NauticUI?.translate||String)('Disponible dans l’application Android'))};}
get('boatCard').onclick=()=>{if(!nativeCall('openBoat'))boatDialog()};
const contactDefaults=[
 {label:'Secours 112',phone:'112',mode:'call',type:'Urgence',icon:'🆘',urgent:true},
 {label:'SAMU 15',phone:'15',mode:'call',type:'Urgence médicale',icon:'✚',urgent:true},
 {label:'Police / gendarmerie 17',phone:'17',mode:'call',type:'Urgence de sécurité',icon:'🛡',urgent:true},
 {label:'Pompiers 18',phone:'18',mode:'call',type:'Incendie ou secours',icon:'🚒',urgent:true},
 {label:'Urgence SMS 114',phone:'114',mode:'sms',type:'Urgence — communication écrite',icon:'✉',urgent:true},
 {label:'VNF locale',phone:'',mode:'call',type:'Difficulté de navigation'},
 {label:'Mécanicien local',phone:'',mode:'call',type:'Panne mécanique'},
 {label:'Contact personnel',phone:'',mode:'call',type:'Contact personnel'}];
const testNumber='0607615420';
function contactPhone(){let n=(state.contactPhone||testNumber).replace(/[^+0-9]/g,'');return n.startsWith('0')?'+33'+n.slice(1):n}
function messageFor(c,address){const p=latest,now=new Date(),a=String(address||'Non disponible').replace(/,\\s*/g,'\\n');return [
 'URGENCE',
 'Demande d’assistance',
 '',
 'Date : '+now.toLocaleDateString('fr-FR'),
 'Heure : '+now.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}),
 'Téléphone : '+contactPhone(),
 'Bateau : '+(state.boatName?.trim()||'voir paramètres'),
 '',
 'Adresse approximative :',
 a,
 '',
 'Localisation sur la carte :',
 p?'https://www.google.com/maps?q='+p.lat.toFixed(6)+','+p.lon.toFixed(6):'Position GPS indisponible',
 '',
 'Merci de me contacter.'
 ].join('\\n')}
async function emergencyPhoto(){const src=state.boatPhoto||photoFallback;if(src.startsWith('data:image/'))return src;const response=await fetch(src);if(!response.ok)throw Error('Photo du bateau indisponible');const blob=await response.blob();return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)})}
async function shareEmergencyPhoto(number,message){try{const photo=await emergencyPhoto();if(!nativeCall('shareEmergencyPhoto',number,message,photo))throw Error('Partage photo non pris en charge par cette version Android')}catch(e){alert('Photo non jointe : '+e.message+'\\nLe message texte reste disponible.');smsNumber(number,message)}}
async function resolveEmergencyAddress(){
 const p=latest;if(!p)return 'GPS indisponible';
 try{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4500);
  const u='https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat='+encodeURIComponent(p.lat)+'&lon='+encodeURIComponent(p.lon);
  const response=await fetch(u,{signal:controller.signal,headers:{'Accept':'application/json'}});
  clearTimeout(timer);if(!response.ok)throw Error('Adresse indisponible');
  const data=await response.json();const a=data.address||{};
  return [a.house_number,a.road||a.pedestrian||a.path,a.postcode,a.city||a.town||a.village||a.municipality].filter(Boolean).join(' ')||data.display_name||'Non disponible';
 }catch(e){return 'Non disponible (GPS indiqué ci-dessus)'}
}
window.nauticSelectedContact=number=>{let input=get('emPhone');if(input)input.value=number};
let phoneHistory=[];
window.nauticPhoneCallHistory=json=>{try{phoneHistory=JSON.parse(json).filter(c=>c.number);const box=get('recentCalls');if(box&&dialog.open)box.dispatchEvent(new Event('nautic-history-ready'))}catch(e){phoneHistory=[]}};
const normalizeFavorite=value=>{const n=String(value||'').trim().replace(/[ .()\-]/g,'');return /^[+]?[0-9]{7,15}$/.test(n)?n:'';};
window.nauticFavoriteCall=()=>{
 const favorite=normalizeFavorite(state.favoritePhone);
 if(!favorite){emergencyDialog('contacts',false,true);return;}
 // SOS test mode is independent of ordinary phone calls.
 if(state.callMode==='sip'){callNumber(favorite);return;}
 if(!nativeCall('favoriteCall',favorite,state.favoriteSpeaker!==false))alert((window.NauticUI?.translate||String)('Appel direct indisponible. Utilise CheersBoat sur Android.'));
};
// Keep the Android call log intact; exclusions are local to CheersBoat.
const recentNumberKey=value=>String(value||'').trim().replace(/[ .()\-]/g,'');
const recentOutgoingList=()=>{
 const hidden=new Set(Array.isArray(state.hiddenRecentCalls)?state.hiddenRecentCalls:[]),seen=new Set();
 return phoneHistory.filter(c=>{const key=recentNumberKey(c.number);if(!key||hidden.has(key)||seen.has(key))return false;seen.add(key);return true;}).slice(0,12);
};
function bindRecentSwipe(el,onReject){
 let start=null,swiped=false;
 const reset=()=>{start=null;el.style.transform='';el.style.opacity='';};
 el.addEventListener('pointerdown',e=>{if(e.button!==0||e.isPrimary===false)return;swiped=false;start={id:e.pointerId,x:e.clientX,y:e.clientY};el.setPointerCapture?.(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>10){el.style.transform='translateX('+Math.max(-100,Math.min(100,dx))+'px)';el.style.opacity=String(Math.max(.35,1-Math.abs(dx)/180));}});
 el.addEventListener('pointercancel',reset);
 el.addEventListener('pointerup',e=>{if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;swiped=Math.abs(dx)>=Math.max(46,el.clientWidth*.25)&&Math.abs(dx)>Math.abs(dy)*1.5;reset();if(swiped){e.preventDefault();onReject();}});
 el.addEventListener('click',e=>{if(swiped){e.preventDefault();e.stopImmediatePropagation();swiped=false;}},true);
}
function emergencyDialog(mode='urgent',locateSms=false,openFavorite=false){
 const contacts=[...contactDefaults,...state.contacts.map(c=>({...c,mode:'call'}))];
 let selected=locateSms?Math.max(0,contacts.findIndex(c=>c.urgent&&c.mode==='sms')):mode==='urgent'?0:Math.max(0,contacts.findIndex(c=>!c.urgent)),selectedRecent=null,autoMessage='';
 openModal(mode==='urgent'?'Urgences':'Derniers appels',`${mode==='urgent'?`<p class="${state.testMode?'testBadge':'muted'}">${state.testMode?'MODE TEST — aucun appel aux secours : numéro personnel uniquement':'MODE RÉEL — vérifie avant de contacter les secours'}</p>`:''}
 ${mode==='urgent'?'<h3>🚨 URGENCES</h3><div id="emUrgent" class="emChoices"></div>':''}

 ${mode==='contacts'?'<div class="nautic-local-settings-bar"><button type="button" id="favoriteCallSettings" aria-label="Paramètres de l’appel au mousse" aria-expanded="false">⚙</button></div><section id="favoriteCallOptions" class="nautic-local-settings" hidden><label class="formLabel">'+objectLabel('favoriteCallNumber','Numéro d’appel au mousse')+'<input id="favoriteCallNumber" type="tel" inputmode="tel" value="'+esc(state.favoritePhone||'')+'"></label><label><input id="favoriteCallSpeaker" type="checkbox" '+(state.favoriteSpeaker!==false?'checked':'')+'> '+objectLabel('favoriteCallSpeaker','Haut-parleur au démarrage')+'</label><button type="button" id="favoriteCallSave">'+tr('Mémoriser le numéro','Save number','Nummer opslaan')+'</button><label><input id="favoriteCallVoice" type="checkbox" '+(native?.phoneVoiceEnabled?.()?'checked':'')+' '+(native?.setPhoneVoiceEnabled?'':'disabled')+'> '+objectLabel('favoriteCallVoice','Commandes vocales du téléphone')+'</label><p class="muted">'+tr('En français, à l’écran et sans enregistrement :','In French, while on screen, without recording:','In het Frans, op het scherm, zonder opname:')+' <span data-no-i18n>« Appeler le mousse » · « Raccrocher le téléphone »</span></p><p class="muted">'+tr('Android peut réserver le microphone à l’appel. Le bouton de raccrochage reste disponible.','Android may reserve the microphone for the call. The hang-up button remains available.','Android kan de microfoon voor het gesprek reserveren. De ophangknop blijft beschikbaar.')+'</p><output id="favoriteCallVoiceStatus" aria-live="polite" data-no-i18n>'+esc(native?.phoneVoiceStatus?.()||'')+'</output><button type="button" id="restoreRecentCalls">'+objectLabel('restoreRecentCalls','Rétablir les numéros masqués')+'</button><label class="formLabel nautic-phone-role">'+objectLabel('nauticPhoneRole','Téléphone intégré Android')+'<button type="button" id="nauticPhoneRole">'+tr("Choisir le composeur par défaut","Choose default dialler","Standaard kiezer kiezen")+'</button><output id="nauticPhoneRoleStatus"></output></label><p class="muted">'+tr("Android : Applications → Applis par défaut → Composeur (ou Application Téléphone) → CheersBoat. Pour annuler, sélectionner le composeur d’origine. Le réglage numéro de l’appelant et spam est indépendant.","Android: Apps → Default apps → Dialler (or Phone app) → CheersBoat. To undo, select your original dialler. Caller ID and spam settings are separate.","Android: Apps → Standaard-apps → Kiezer (of Telefoon-app) → CheersBoat. Kies de oorspronkelijke kiezer om dit ongedaan te maken. Beller-ID en spam staan hier los van.")+'</p><p class="muted">'+tr('Appui long : appel au mousse.','Hold to call the crew.','Houd ingedrukt om de bemanning te bellen.')+'</p></section><section class="emPanel"><h3>Derniers appels sortants</h3><div id="recentCalls" class="emChoices"></div></section>':''}
 <section class="emPanel"><h3 id="emSelected"></h3><label class="formLabel">Numéro<input id="emPhone" type="tel"></label>
 <div id="smsFields"><label class="formLabel">Message<textarea id="emText"></textarea></label>
 <label class="settingRow"><input type="checkbox" id="emAttachPhoto"><span>Joindre la photo du bateau (partage/MMS compatible)</span></label></div>
 <div class="${mode==='contacts'?'nautic-phone-actions':''}"><button id="emAction" class="emAction">📞 CONTACTER</button>
 ${mode==='contacts'?'<button id="emSpeakerAction" class="emAction" type="button" aria-label="Appeler avec haut-parleur" title="Appeler avec haut-parleur">🔊 Avec HP</button>':''}
 <button id="emContacts">${mode==='contacts'?'Contacts':'Choisir dans les contacts du téléphone'}</button></div></section>
 ${mode==='urgent'?'<div id="emFirstAidHost" class="nautic-aid-host"></div>':''}
 ${mode==='urgent'?' <p class="muted">Les appels ouvrent le composeur ; les messages restent à confirmer dans l\'application de messagerie. Le 114 est un service d\'urgence par écrit.</p>':''}`,true);
 if(mode==='urgent')window.NauticFirstAid?.mount(get('emFirstAidHost'));
 if(mode==='contacts'){
  dialog.classList.add('nautic-phone-dialog');
  const header=dialog.querySelector('.dialogTop'),gear=get('favoriteCallSettings'),bar=gear?.parentElement,close=header?.querySelector('#dialogClose');
  if(header&&gear&&close){header.insertBefore(gear,close);bar?.remove();}
 }
 function draw(){
  const drawGroup=(id,items)=>{const box=get(id);box.innerHTML=items.map(([c,i])=>`<button type="button" class="emChoice ${selectedRecent===null&&selected===i?'active':''}" data-target="${i}"><span>${esc(c.icon|| (c.mode==='sms'?'✉':'☎'))}</span><strong>${esc(c.label)}</strong></button>`).join('');box.querySelectorAll('[data-target]').forEach(el=>el.onclick=()=>{selected=Number(el.dataset.target);selectedRecent=null;draw();refresh()})};
  if(mode==='urgent')drawGroup('emUrgent',contacts.map((c,i)=>[c,i]).filter(([c])=>c.urgent));

  const list=recentOutgoingList();
  if(mode==='contacts')get('recentCalls').innerHTML=list.length?list.map((c,i)=>`<button type="button" class="emChoice ${selectedRecent===recentNumberKey(c.number)?'active':''}" data-recent="${i}"><span>↺</span><strong data-no-i18n>${esc(c.label)}</strong><small data-no-i18n>${esc(c.number)}</small></button>`).join(''):'<p class="muted">Aucun appel sortant récent</p>';
  if(mode==='contacts'){
   const restore=get('restoreRecentCalls');if(restore)restore.disabled=!(state.hiddenRecentCalls||[]).length;
   get('recentCalls').querySelectorAll('[data-recent]').forEach(el=>{
    const i=Number(el.dataset.recent),key=recentNumberKey(list[i].number);
    el.onclick=()=>{selectedRecent=key;draw();refresh();};
    bindRecentSwipe(el,()=>{
     const before=state.hiddenRecentCalls;
     state.hiddenRecentCalls=[...new Set([...(Array.isArray(before)?before:[]),key])];
     if(persist()===false){state.hiddenRecentCalls=before;return;}
     if(selectedRecent===key){selectedRecent=null;draw();refresh();get('emPhone').value='';}
     else draw();
    });
   });
  }
 }
 function refresh(){
  const recent=selectedRecent!==null?recentOutgoingList().find(c=>recentNumberKey(c.number)===selectedRecent):null;
  const c=recent?{label:recent.label,phone:recent.number,mode:recent.mode||'call',type:recent.label}:contacts[selected];
  const selectedLabel=document.createElement('span');
  selectedLabel.textContent=c.label;
  if(recent||selected>=contactDefaults.length)selectedLabel.setAttribute('data-no-i18n','');
  else selectedLabel.setAttribute('data-i18n','');
  if(mode==='contacts'&&!recent)get('emSelected').replaceChildren(document.createTextNode(c.icon||'☎'));
  else get('emSelected').replaceChildren(document.createTextNode((c.icon||'☎')+' '),selectedLabel);
  get('emPhone').value=mode==='urgent'&&state.testMode?testNumber:c.phone;
  get('emPhone').readOnly=mode==='urgent'&&state.testMode;
  const isSms=mode==='urgent'&&c.mode==='sms';get('smsFields').hidden=!isSms;
  get('emAction').classList.toggle('emUrgentAction',!!c.urgent);
  get('emAction').textContent=mode==='contacts'&&state.callMode!=='sip'?'☎ Sans HP':isSms?'✉ PRÉPARER LE MESSAGE':c.urgent?'📞 APPELER LES SECOURS':'📞 APPELER';
  if(mode==='contacts'&&state.callMode!=='sip'){get('emAction').setAttribute('aria-label','Appeler sans haut-parleur');get('emAction').title='Appeler sans haut-parleur';}
  if(isSms){autoMessage=messageFor(c,get('emText').dataset.address);get('emText').value=autoMessage;}
 }
 draw();refresh();
 if(mode==='contacts'){
  const gear=get('favoriteCallSettings'),panel=get('favoriteCallOptions'),field=get('favoriteCallNumber'),speaker=get('favoriteCallSpeaker');
  const show=()=>{panel.hidden=false;gear.setAttribute('aria-expanded','true');window.nauticNumberObjects?.();};
  gear.onclick=()=>{if(panel.hidden)show();else{panel.hidden=true;gear.setAttribute('aria-expanded','false');}};
  const voice=get('favoriteCallVoice');voice.onchange=()=>{nativeCall('setPhoneVoiceEnabled',voice.checked);};
  get('restoreRecentCalls').onclick=()=>{const before=state.hiddenRecentCalls;state.hiddenRecentCalls=[];if(persist()===false){state.hiddenRecentCalls=before;return;}draw();};
  get('favoriteCallSave').onclick=()=>{const value=field.value.trim(),number=normalizeFavorite(value);if(value&&!number){alert(tr('Numéro d’appel au mousse invalide','Invalid crew call number','Ongeldig nummer voor de bemanning'));return;}const before=state.favoritePhone,oldSpeaker=state.favoriteSpeaker;state.favoritePhone=number;state.favoriteSpeaker=speaker.checked;if(!persist()){state.favoritePhone=before;state.favoriteSpeaker=oldSpeaker;return;}panel.hidden=true;gear.setAttribute('aria-expanded','false');};
  get('nauticPhoneRole').onclick=()=>{if(!nativeCall('requestPhoneRole'))alert(tr('Téléphone intégré indisponible','Integrated phone unavailable','Geïntegreerde telefoon niet beschikbaar'));};
  window.nauticPhoneRoleRefresh=()=>{const out=get('nauticPhoneRoleStatus');if(out)out.textContent=native?.phoneRoleActive?.()?tr('CheersBoat est le téléphone par défaut','CheersBoat is the default phone app','CheersBoat is de standaard telefoonapp'):tr('Application système active','System phone app active','Systeemtelefoonapp actief');};
  window.nauticPhoneRoleRefresh();
  if(openFavorite)show();
 }
 if(mode==='contacts'){get('recentCalls').addEventListener('nautic-history-ready',()=>{if(selectedRecent&&!recentOutgoingList().some(c=>recentNumberKey(c.number)===selectedRecent)){selectedRecent=null;draw();refresh();get('emPhone').value='';}else draw();});nativeCall('recentPhoneCalls');}
 resolveEmergencyAddress().then(address=>{const field=get('emText');if(!field)return;const previous=autoMessage;field.dataset.address=address;const c=contacts[selected];autoMessage=messageFor(c,address);if(field.value===previous)field.value=autoMessage});
 const contactAction=(withSpeaker=false)=>{
  const n=mode==='urgent'&&state.testMode?testNumber:get('emPhone').value.trim();if(!n){alert((window.NauticUI?.translate||String)('Numéro manquant. Renseigne-le dans les paramètres.'));return}
  const recent=selectedRecent!==null?recentOutgoingList().find(c=>recentNumberKey(c.number)===selectedRecent):null;
  const c=recent?{label:recent.label,phone:recent.number,mode:recent.mode||'call',type:recent.label}:contacts[selected];
  if(mode==='contacts'){
   const ordinary=normalizeFavorite(n);
   if(/^(15|17|18|112|114|115|119|191|196|197|116000|116117)$/.test(n.replace(/[^+0-9]/g,''))){alert((window.NauticUI?.translate||String)('Pour joindre les secours, utilise le bouton SOS (31).'));return;}
   if(!ordinary){alert((window.NauticUI?.translate||String)('Numéro de téléphone invalide.'));return;}
   if(state.callMode==='sip'){callNumber(ordinary);return;}
   if(!nativeCall('directContactCall',ordinary,withSpeaker)){alert((window.NauticUI?.translate||String)('Appel direct indisponible. Utilise CheersBoat sur Android.'));return;}
   state.recentCalls=[{label:c.label,number:ordinary,mode:'call'},...(state.recentCalls||[]).filter(x=>x.number!==ordinary)].slice(0,8);persist();dialog.close();return;
  }
  if(!state.testMode){state.recentCalls=[{label:c.label,number:n,mode:c.mode},...(state.recentCalls||[]).filter(x=>x.number!==n)].slice(0,8);persist()}
  if(c.mode==='sms'){const msg=get('emText').value;if(get('emAttachPhoto').checked)shareEmergencyPhoto(n,msg);else smsNumber(n,msg)}else callNumber(n,!!c.urgent)
 };
 get('emAction').onclick=()=>contactAction(false);
 if(mode==='contacts'){const speakerAction=get('emSpeakerAction');speakerAction.disabled=state.callMode==='sip';if(speakerAction.disabled)speakerAction.title='Audio géré par l’application SIP';speakerAction.onclick=()=>contactAction(true);}
 get('emContacts').disabled=mode==='urgent'&&state.testMode;
 get('emContacts').onclick=()=>{if(!nativeCall('pickContact'))alert((window.NauticUI?.translate||String)('Sélecteur de contacts indisponible'))};
}
get('gpsCard').onclick=()=>emergencyDialog('urgent');

const contactButton=document.createElement('button');contactButton.id='nauticContactsButton';contactButton.textContent='☎ Derniers appels';contactButton.title='Contacts, assistance et derniers numéros';contactButton.onclick=()=>emergencyDialog('contacts');
const header=document.querySelector('#app header');
// Derniers appels occupe l'emplacement 35, à gauche du compteur de vitesse.
const gauges=document.querySelector('#app .gauges');
if(get('nauticCallsSlot'))get('nauticCallsSlot').appendChild(contactButton);else if(gauges){const slot=document.createElement('div');slot.id='nauticCallsSlot';slot.appendChild(contactButton);gauges.insertBefore(slot,gauges.firstChild);}else header.appendChild(contactButton);
function cameraDialogNative(i){
 const key='cam'+i,url=cfg[key]||'';
 if(!url.trim()&&nativeCall('discoverForCamera',i))return;
 if(/^rtsp:\/\//i.test(url)&&nativeCall('openRtspForCamera',url,i))return;
 openModal('Caméra '+i,`<div class="nauticCameraStage" id="cameraStage">
 <div class="viewer" id="viewer"><span id="camMessage">Caméra non connectée — adresse à configurer dans Paramètres</span><img id="cameraImg" hidden alt="Flux caméra"><video id="cameraVideo" autoplay muted playsinline hidden></video></div>
 <div class="camOverlay"><button id="camClose" aria-label="Fermer">✕</button><button id="camPTZ" title="Commandes de mouvement">✥</button><button id="camQuality" title="Résolution">HD</button><button id="camPhone" title="Caméra du téléphone">📷</button></div>
 <div class="camMove" id="camMove" hidden><button data-dir="up">▲</button><div><button data-dir="left">◀</button><button data-dir="right">▶</button></div><button data-dir="down">▼</button></div>
 </div>`,true);
 get('camClose').onclick=()=>dialog.close();
 get('camPTZ').onclick=()=>get('camMove').hidden=!get('camMove').hidden;
 get('camMove').querySelectorAll('[data-dir]').forEach(b=>b.onclick=()=>alert('Commande PTZ '+b.dataset.dir+' : configuration du protocole de la caméra nécessaire dans une prochaine version.'));
 get('camQuality').onclick=()=>alert((window.NauticUI?.translate||String)('Résolution : réglage disponible uniquement si le flux ou le protocole de la caméra le permet.'));
 get('camPhone').onclick=async()=>{try{
  cameraStream?.getTracks().forEach(t=>t.stop());
  cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  get('cameraImg').hidden=true;get('cameraVideo').hidden=false;get('cameraVideo').srcObject=cameraStream;get('camMessage').hidden=true;
 }catch(e){get('camMessage').textContent='Accès caméra : '+e.message}};
 if(url.toLowerCase().startsWith('rtsp://')){if(!nativeCall('openRtsp',url))get('camMessage').textContent='Lecteur RTSP Android indisponible';}
 else if(/^https?:\/\//i.test(url))showCamUrl(url,i);
}
for(let i=1;i<=3;i++)get('cam'+i+'Card').onclick=()=>cameraDialogNative(i);
const tapoCam=get('cam1Card');
tapoCam.querySelector('h3').innerHTML='▣ Roof — TC47 <span>⛶</span>';
get('cam1Body').innerHTML='<span>📷 Roof<br><small>Ouvrir Tapo</small></span>';
tapoCam.onclick=()=>{if(!nativeCall('openTapo'))alert((window.NauticUI?.translate||String)('Application Tapo indisponible'))};
// One journal, one recenter button; no obsolete CheersBoat footer control.
get('routeCard').style.display='none';get('miniMap').style.display='none';let branding=document.querySelector('.branding');if(branding)branding.style.display='none';
const footer=document.querySelector('footer');if(footer)footer.style.display='none';
const dashboardButtons = [
 ['nauticPlugsButton', '22 · Prises'], ['gpsCard', '31 · Position GPS / urgences'],
 ['boatCard', '32 · Mon bateau'], ['logCard', '33 · Journal'], ['fuelCard', '34 · Carburant'],
 ['nauticCallsSlot', '35 · Téléphone'], ['speedCard', '36 · Vitesse et distances'],
 ['weatherCard', '37 · Météo'], ['headingCard', '38 · Cap'], ['notesCard', '39 · Bloc-notes'],
 ['mapWrap', '40 · Carte'], ['cam1Card', '41 · Caméra Roof'], ['cam2Card', '42 · Caméra Côté'],
 ['cam3Card', '43 · Caméra Fond'], ['trematageCard', '44 · Trématage'],
 ['mapGps', '50 · Position sur la carte'], ['windWidget', '51 · Vent'],
 ['compass', '52 · Boussole'], ['mapLayers', '53 · Fond de carte'], ['mapRecenter', '54 · Recentrer'],
 ['mapZoomIn', '56 · Zoom avant'], ['mapZoomOut', '57 · Zoom arrière'],
 ['mapCameraOverlay', 'Caméras sur la carte'],
 ['mapCameraQuality', 'Qualité vidéo sur la carte'], ['mapCameraAxis', '148 · Alignement de la caméra centrale'],
 ['nauticWaterwayStatus', 'Ouvrages fluviaux'], ['nauticDestination', 'Destination'],
 ['sondeurToggle', '297 · Sonde']
];
function applyVisibility() {
 const app = get('app');
 for (const [id] of dashboardButtons) {
  const hidden = state.buttons[id] === false;
  app.classList.toggle('hide-' + id, hidden);
  get(id)?.classList.toggle('nautic-hidden', hidden);
 }
 window.nauticSondeurSetEnabled?.(state.buttons.sondeurToggle!==false);
 window.nauticNumberDashboard?.();
 window.dispatchEvent(new Event('nauticvisibility'));
 if (map) setTimeout(() => map.invalidateSize(), 80);
}
document.addEventListener('DOMContentLoaded', applyVisibility);


const cameraDefaults=[
 {name:'Roof',app:'tapo',package:'com.tplink.iot',scheme:'',image:''},
 {name:'Côté',app:'stream',package:'',scheme:'',image:''},
 {name:'Fond',app:'stream',package:'',scheme:'',image:''}
];
for(let i=1;i<=3;i++)state['camera'+i]=Object.assign({},cameraDefaults[i-1],state['camera'+i]||{});
function updateCameras(){
 for(let i=1;i<=3;i++){
  const c=state['camera'+i],card=get('cam'+i+'Card'),body=get('cam'+i+'Body');
  if(!card||!body)continue;
  card.querySelector('h3').innerHTML='▣ '+esc(c.name||'Caméra '+i)+' <span>⛶</span>';
  body.innerHTML='<span>📷 '+esc(c.name||'Caméra '+i)+'</span>';
  body.style.backgroundImage=c.image?'linear-gradient(#001b2a33,#001b2a55),url("'+c.image.replaceAll('"','%22')+'")':'';
  body.style.backgroundSize='cover';body.style.backgroundPosition='center';
  card.oncontextmenu=e=>{e.preventDefault();equipmentDialog(i)};
  card.onclick=()=>{
   const address=(cfg['cam'+i]||'').trim();
   if(/^rtsp:\/\//i.test(address)){if(!nativeCall('openRtspForCamera',address,i))nativeCall('openRtsp',address);}
   else if(c.app==='other'&&c.package.trim())nativeCall('openCameraApp',c.package.trim(),c.scheme);
   else if(!nativeCall('discoverForCamera',i))equipmentDialog(i);
  };
 }
 window.nauticBindCamera42?.();
}
updateCameras();
const appearanceDefaults={theme:'nautic',dashboardTransparency:70,buttonGap:6,centralHeight:0,waterTimer:true,waterAmplitude:100,waterSpeed:100,waterTransparencyAmplitude:10,chartLinked:true,background:'seabed',buttons:'rounded',labels:'both',scale:100,accent:'#31b9e9',panel:'#09283e',layout:'navigation',order:[]};
state.appearance=Object.assign({},appearanceDefaults,state.appearance||{});
// Restore the saved 703 value; 70% is only the first-use default.
window.nauticWaterSettings=()=>state.appearance;
window.nauticSetDashboardTransparency=(value,save=false)=>{
 const n=Math.round(Math.max(0,Math.min(80,Number(value)||0)));
 state.appearance.dashboardTransparency=n;
 const slider=get('settingDashboardTransparency'),label=get('settingDashboardTransparencyValue');
 if(slider)slider.value=n;if(label)label.textContent=n+' %';
 if(window.nauticWater){window.nauticWater.configure(state.appearance);window.nauticWater.select(n);}
 else document.documentElement.style.setProperty('--nautic-dashboard-opacity',String(1-n/100));
 if(save===true||save==='true')persist();
};
if(!state.seabedDashboardV1){state.appearance.background="seabed";state.mapTransparency=50;state.seabedDashboardV1=true;persist();mapTransparency(50);}
const movableIds=['gpsCard','boatCard','fuelCard','logCard','speedCard','headingCard','weatherCard','cam1Card','cam2Card','cam3Card'];
const themeColors={nautic:['#31b9e9','#09283e'],day:['#176a9d','#dbeaf0'],night:['#d75a5a','#241719'],contrast:['#ffff00','#000000']};
const appearanceCSS=document.createElement('style');
appearanceCSS.textContent=`
:root{--nautic-accent:#31b9e9;--nautic-panel:#09283e;--nautic-radius:12px;--nautic-scale:1}
#app .card,#app .camCard,#app .gauge,#app .route,#app .miniMap{background:var(--nautic-panel);border-color:var(--nautic-accent);border-radius:var(--nautic-radius)}
#app .card h3,#app .camCard h3{color:var(--nautic-accent)}
#app button{border-radius:var(--nautic-radius)}
#app{font-size:calc(14px * var(--nautic-scale))}
#app.nautic-bg-flat{background:var(--nautic-panel)}
#app.nautic-bg-clear .card,#app.nautic-bg-clear .camCard,#app.nautic-bg-clear .gauge{background:color-mix(in srgb,var(--nautic-panel) 58%,transparent)}
#app.nautic-btn-flat button{box-shadow:none;border-radius:0}
#app.nautic-btn-round button{border-radius:30px}
#app.nautic-btn-outline button{background:transparent;border:2px solid var(--nautic-accent)}
#app.nautic-layout-manoeuvres .layout{grid-template-columns:minmax(145px,16%) minmax(0,1fr) minmax(260px,33%)}
#app.nautic-layout-manoeuvres .center{grid-template-rows:minmax(0,1fr) 110px}
#app.nautic-layout-manoeuvres .camCard{flex:1}
#app.nautic-layout-custom .left,#app.nautic-layout-custom .right{overflow-y:auto}
#app.nautic-layout-custom .card,#app.nautic-layout-custom .camCard{flex:0 0 auto;min-height:90px}
#app.nautic-edit .card,#app.nautic-edit .camCard,#app.nautic-edit .gauge{outline:2px dashed var(--nautic-accent);touch-action:none;cursor:grab}
#app.nautic-edit .nautic-dragging{opacity:.45}
@media(orientation:portrait){
 #app .left,#app .right{display:flex;flex-direction:row;align-items:stretch;justify-content:center;gap:6px}
 #app .left>.card{flex:0 1 calc((100% - 18px)/4);min-width:0}
 #app .right>.camCard{flex:0 1 calc((100% - 12px)/3);min-width:0}
}
#app .gauges{display:flex;align-items:stretch;justify-content:center;gap:6px}
#app .gauges>.gauge{flex:0 1 calc((100% - 12px)/3);min-width:0}\n#app.nautic-edit,#app.nautic-edit *{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important}\n#app.nautic-edit .card *,#app.nautic-edit .camCard *,#app.nautic-edit .gauge *{pointer-events:none!important}
#nauticEditBanner{position:fixed;z-index:900;top:50%;left:50%;transform:translate(-50%,-50%);background:#16445b;border:2px solid #f4ce56;border-radius:10px;padding:8px 12px;color:white}
#nauticEditBanner button{margin-left:10px;background:#1c7b61}
#dialog.nautic-settings .dialogTop{position:sticky;top:0;z-index:12;background:#082438}
#dialog.nautic-settings #settingsSave{background:#235f4b;border:2px solid #6ad7a8;min-width:110px;font-weight:bold}
#dialog.nautic-settings #settingsSave.nautic-dirty{background:#b46515;border-color:#ffd47b}
#dialog.nautic-settings #dialogContent{overflow-y:auto}
#dialog .nautic-select{display:block;width:100%;padding:8px;background:#09273b;color:white;border:1px solid #4a7b91;border-radius:7px;margin:5px 0 12px}
#dialog .nautic-colors{display:flex;gap:12px;flex-wrap:wrap}
#dialog .nautic-colors label{display:flex;flex-direction:column;gap:5px}
#dialog .nautic-colors input{width:72px;height:40px;padding:2px}
#nauticContactsButton{font-size:clamp(10px,1.5vw,14px);white-space:nowrap;padding:6px 9px}
dialog.nautic-full #dialogContent .emChoices{display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:6px}
dialog.nautic-full #dialogContent .emChoice{min-height:48px}
/* SOS: the five emergency services remain side by side, with readable labels and touch targets. */
dialog.nautic-full #dialogContent #emUrgent{grid-template-columns:repeat(5,minmax(60px,1fr));gap:4px;overflow-x:auto;padding:2px 0 5px}
dialog.nautic-full #dialogContent #emUrgent .emChoice{min-height:80px;flex-direction:column;justify-content:center;text-align:center;padding:5px 2px;gap:3px}
dialog.nautic-full #dialogContent #emUrgent .emChoice strong{font-size:clamp(10px,2.4vw,14px);overflow-wrap:anywhere;line-height:1.15}
dialog.nautic-full #dialogContent .emPanel{margin:4px 0;padding:5px}
dialog.nautic-full #dialogContent h3{margin:7px 0 4px}
#boatCard h3,#boatCard p{position:relative;text-shadow:0 1px 4px #000,0 1px 9px #000;background:transparent!important}
@media(orientation:portrait){#nauticContactsButton{padding:5px 6px;font-size:10px}dialog.nautic-full #dialogContent .emChoices{grid-template-columns:repeat(auto-fit,minmax(95px,1fr))}}
`;
document.head.appendChild(appearanceCSS);
function applyAppearance(){
 const a=state.appearance,app=get('app');
 if(!app)return;
 window.nauticSetDashboardTransparency(a.dashboardTransparency??70);
 document.documentElement.style.setProperty('--nautic-button-gap',Math.max(0,Math.min(24,Number(a.buttonGap) || 0))+'px');
 window.NauticCentralLayout?.apply(a.centralHeight,a.buttonGap);
 document.documentElement.style.setProperty('--nautic-accent',a.accent);
 document.documentElement.style.setProperty('--nautic-panel',a.panel);
 document.documentElement.style.setProperty('--nautic-radius',a.buttons==='square'?'0px':a.buttons==='round'?'30px':'12px');
 document.documentElement.style.setProperty('--nautic-scale',String((Number(a.scale)||100)/100));
 app.classList.remove('nautic-bg-seabed','nautic-bg-flat','nautic-bg-clear','nautic-btn-flat','nautic-btn-round','nautic-btn-outline','nautic-layout-manoeuvres','nautic-layout-custom');
 if(a.background==='seabed')app.classList.add('nautic-bg-seabed');
 if(a.background==='flat')app.classList.add('nautic-bg-flat');
 if(a.background==='clear')app.classList.add('nautic-bg-clear');
 if(a.buttons==='square')app.classList.add('nautic-btn-flat');
 if(a.buttons==='round')app.classList.add('nautic-btn-round');
 if(a.buttons==='outline')app.classList.add('nautic-btn-outline');
 if(!window.NauticAdaptiveLayout&&a.layout==='manoeuvres')app.classList.add('nautic-layout-manoeuvres');
 if(!window.NauticAdaptiveLayout&&a.layout==='custom')app.classList.add('nautic-layout-custom');
 if(!window.NauticAdaptiveLayout&&Array.isArray(a.order)&&a.order.length){
  for(const id of a.order){const el=get(id);if(el&&el.parentElement)el.parentElement.appendChild(el)}
 }
 window.nauticArrangeDashboard?.();
 if(map)setTimeout(()=>map.invalidateSize(),120);
}
let editingLayout=false,dragging=null;
function stopLayoutEdit(){
 editingLayout=false;get('app').classList.remove('nautic-edit');
 get('nauticEditBanner')?.remove();dragging=null;
 state.appearance.order=[...document.querySelectorAll('.left > [id],.right > [id],.gauges > [id]')].map(e=>e.id).filter(id=>movableIds.includes(id));
 persist();
}
function beginLayoutEdit(){
 if(editingLayout)return;
 editingLayout=true;get('app').classList.add('nautic-edit');
 const banner=document.createElement('div');banner.id='nauticEditBanner';banner.innerHTML='Disposition : glisser les panneaux <button id="nauticEditDone">✓ Terminer</button>';
 document.body.appendChild(banner);get('nauticEditDone').onclick=stopLayoutEdit;
}
document.addEventListener('contextmenu',e=>{if(editingLayout&&get('app').contains(e.target))e.preventDefault()},true);
document.addEventListener('selectstart',e=>{if(editingLayout&&get('app').contains(e.target))e.preventDefault()},true);
for(const id of movableIds){
 const el=get(id);if(!el)continue;
 el.addEventListener('pointerdown',e=>{
  if(!editingLayout||e.button!==0)return;
  dragging={el,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY};
  el.classList.add('nautic-dragging');
  e.preventDefault();
 });
 el.addEventListener('click',e=>{if(editingLayout){e.stopImmediatePropagation();e.preventDefault()}},true);
}
document.addEventListener('pointermove',e=>{
 if(!editingLayout||!dragging||e.pointerId!==dragging.pointerId)return;
 dragging.x=e.clientX;dragging.y=e.clientY;
 e.preventDefault();
},{passive:false});
document.addEventListener('pointerup',e=>{
 if(!dragging||e.pointerId!==dragging.pointerId)return;
 const {el,x,y,startX,startY}=dragging;
 el.classList.remove('nautic-dragging');
 dragging=null;
 if(!editingLayout||Math.hypot(x-startX,y-startY)<12)return;
 const parent=el.parentElement;
 const candidates=[...parent.children].filter(node=>node!==el&&movableIds.includes(node.id)&&!node.hidden&&!node.classList.contains('nautic-hidden'));
 const target=candidates.find(node=>{const r=node.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;});
 if(target){
  // Échanger les positions sans perdre le suivi tactile lors d'un déplacement DOM.
  const all=[...parent.children],from=all.indexOf(el),to=all.indexOf(target);
  all.splice(from,1);all.splice(to,0,el);
  all.forEach(node=>parent.appendChild(node));
  state.appearance.order=[...document.querySelectorAll('.left > [id],.right > [id],.gauges > [id]')].map(node=>node.id).filter(id=>movableIds.includes(id));
  persist();
 }
});
document.addEventListener('pointercancel',()=>{if(dragging){dragging.el.classList.remove('nautic-dragging');dragging=null}});

applyAppearance();

// Keep the last actual echo, last attempt and next planned slot distinct.
function depthProtectionText(protection,tx=value=>value,includeDepth=true){
 const parts=[],validDate=at=>Number.isFinite(at)&&at>0;
 const date=at=>new Date(at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
 if(includeDepth&&Number.isFinite(protection.depth)){
  parts.push(tx('Dernière profondeur réelle')+' : '+protection.depth.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:3})+' m ('+(validDate(protection.depthAt)?date(protection.depthAt):tx('Date inconnue'))+')');
 }else if(includeDepth)parts.push(tx('Aucune profondeur réelle mémorisée'));
 parts.push(tx(protection.enabled?(protection.rapid?'Toutes les 2 heures':protection.forced?'Quotidien · obligatoire':'Quotidien'):'Surveillance désactivée'));
 if(validDate(protection.lastValidatedAt))parts.push(tx('Dernier relevé validé')+' : '+date(protection.lastValidatedAt));
 if(validDate(protection.lastAttemptAt))parts.push(tx('Dernière tentative')+' : '+date(protection.lastAttemptAt)+(protection.lastAttemptResult?' · '+tx(protection.lastAttemptResult):''));
 if(protection.enabled&&validDate(protection.nextAt))parts.push(tx('Prochain créneau prévu')+' : '+date(protection.nextAt));
 if(protection.enabled&&protection.backgroundAllowed===false)parts.push(tx('Veille en arrière-plan désactivée'));
 return parts.join(' · ');
}
// The water level adjustment uses the same range and sign as WaterSampleMath.
function waterCalibration(raw,offsetText,manualText=''){
 const parse=value=>{const t=String(value??'').trim().replace(',','.');return /^[+-]?\d+(?:\.\d+)?$/.test(t)?Number(t):NaN;};
 const depth=Number.isFinite(raw)&&raw>0?raw:NaN;
 const manual=parse(manualText),offset=manualText.trim()?Math.round((manual-depth)*1000)/10:parse(offsetText);
 const height=depth+offset/100;
 return {offset,height:Number.isFinite(height)&&Math.abs(offset)<=500&&height>0&&height<=5?Math.round(height*1000)/1000:NaN};
}
function settingsDialog(sounderSection=false){
 openModal(tr('Paramètres','Settings'),`<p class="muted">Fenêtre redimensionnable selon l’appareil.</p><div class="nautic-language-row"><label><span id="settingLanguageLabel">${tr("Langue (aide et menus traduits)","Language (help and translated menus)","Taal (hulp en vertaalde menu’s)")}</span><select id="settingLanguage" class="nautic-select"><option value="fr">Français</option><option value="en">English</option><option value="nl">Nederlands</option><option value="it">Italiano</option><option value="es">Español</option><option value="de">Deutsch</option></select></label><button type="button" id="settingHelp">${objectLabel("settingHelp","Aide CheersBoat")}</button></div><h3>Diagnostic des ressources</h3>
 <button type="button" id="settingStartupDiagnostic">${window.NauticCatalog?.uiText("Diagnostic de démarrage")||"Diagnostic de démarrage"}</button>
 <label>Fréquence de mesure<select class="nautic-select" id="settingResourceSample"><option value="0">Désactivée</option><option value="30">30 secondes</option><option value="60">1 minute</option><option value="300">5 minutes</option></select></label>
 <p class="muted">CPU : pourcentage d’un cœur ; RAM : mémoire PSS du processus. Échelles distinctes. Le réseau est mesuré pendant les périodes actives. Les mesures restent sur cet appareil.</p>
 <h3>Hauteur d’eau automatique</h3>
 <fieldset id="settingWaterCalibration"><legend>Valeur réelle · hauteur d’eau</legend>
 <p id="settingWaterRaw" class="muted">Aucune profondeur réelle mémorisée</p>
 <label>Correction (cm)<input id="settingDailyWaterOffset" type="text" inputmode="decimal" placeholder="0" value="${esc(state.dailyWaterOffsetCm??'')}"></label>
 <p id="settingWaterCorrected" role="status">Hauteur corrigée : —</p>
 <label>Mesure manuelle (m)<input id="settingWaterManual" type="text" inputmode="decimal" placeholder="Ex. 1,85"></label>
 <button type="button" id="settingWaterCalibrate" disabled>Calculer la correction</button>
 <p class="muted">Comparer avec une mesure manuelle prise au même endroit et au même moment. La correction est mémorisée à la validation des paramètres.</p>
 </fieldset>
 <label><input id="settingDailyWaterEnabled" type="checkbox" ${state.dailyWaterEnabled===true?'checked':''}> Relevé quotidien automatique</label>
 <label>Heure du relevé<input id="settingDailyWaterTime" type="time" required value="${esc(state.dailyWaterTime||'18:00')}"></label>
 <label>Baisse de profondeur déclenchant l’alerte (cm)<input id="settingDailyWaterDropCm" type="number" min="0.1" max="100" step="0.1" inputmode="decimal" value="${esc(state.dailyWaterDropCm??2)}"></label>
 <p class="muted">Une seule prise de 30 secondes.</p>
 <p class="muted">À l’arrêt uniquement (GPS à 20 m près). Surveillance obligatoire sous 2,50 m ; toutes les 2 heures sous 2 m. Notification à la première baisse, alarme si elle se poursuit au relevé suivant.</p>
 <p id="settingDailyWaterProtection" class="muted" role="status"></p>
 <p id="settingDailyWaterStatus" class="muted" role="status"></p>
 <p id="settingDailyWaterPermissions" class="muted" role="status" hidden></p>
 <button type="button" id="settingDailyWaterAlarmPermission" hidden>Autoriser les alarmes exactes</button>
 <button type="button" id="settingDailyWaterNotificationPermission" hidden>Autoriser les notifications du relevé</button>
 <p class="muted">Dénivellement + vase. Le point GPS doit rester dans un rayon de 20 m autour de son point initial pendant la prise. Saisis 0 si aucune correction.</p>
 <h3>Apparence et disposition</h3>
 <label>Modèle de présentation<select class="nautic-select" id="settingLayout"><option value="navigation">Navigation</option><option value="manoeuvres">Manœuvres — caméras agrandies</option><option value="custom">Personnalisé</option></select></label>
 <button type="button" id="settingArrange">↔ Déplacer les panneaux</button>
 <label>Thème<select class="nautic-select" id="settingTheme"><option value="nautic">CheersBoat bleu</option><option value="day">Jour clair</option><option value="night">Nuit rouge</option><option value="contrast">Contraste élevé</option><option value="custom">Couleurs personnalisées</option></select></label>
 <div class="nautic-colors"><label>Couleur principale<input type="color" id="settingAccent" value="${esc(state.appearance.accent)}"></label><label>Fond des panneaux<input type="color" id="settingPanel" value="${esc(state.appearance.panel)}"></label></div>
 <label>Fond<select class="nautic-select" id="settingBackground"><option value="gradient">Dégradé</option><option value="seabed">Fond marin</option><option value="flat">Uni</option><option value="clear">Panneaux translucides</option></select></label>
 <label>Forme des boutons<select class="nautic-select" id="settingButtons"><option value="rounded">Arrondis</option><option value="square">Carrés / plats</option><option value="round">Très arrondis</option><option value="outline">Contours seuls</option></select></label>
 <label>Transparence du tableau de bord : <output id="settingDashboardTransparencyValue">${state.appearance.dashboardTransparency??70} %</output><input type="range" id="settingDashboardTransparency" data-object-number="703" min="0" max="80" step="1" value="${state.appearance.dashboardTransparency??70}"></label>
 <label><input type="checkbox" id="settingWaterTimer" ${state.appearance.waterTimer?'checked':''}> Animation après 10 secondes sans action</label>
 <button type="button" id="settingTimerMeasure">Mesurer le coût des effets · 54 secondes</button>
 <button type="button" id="settingTimerResult">Dernière mesure</button>
 <button type="button" id="settingOperationLog">Journal des opérations</button>
 <label>Amplitude du fond marin : <output id="settingWaterAmplitudeValue">${state.appearance.waterAmplitude} %</output><input type="range" id="settingWaterAmplitude" min="0" max="200" step="5" value="${state.appearance.waterAmplitude}"></label>
 <label>Vitesse du mouvement : <output id="settingWaterSpeedValue">${state.appearance.waterSpeed} %</output><input type="range" id="settingWaterSpeed" min="25" max="300" step="5" value="${state.appearance.waterSpeed}"></label>
 <label>Variation de transparence : <output id="settingWaterTransparencyAmplitudeValue">±${state.appearance.waterTransparencyAmplitude} % de la valeur choisie</output><input type="range" id="settingWaterTransparencyAmplitude" min="0" max="30" step="1" value="${state.appearance.waterTransparencyAmplitude}"></label>
 <label><input type="checkbox" id="settingChartLinked" ${state.appearance.chartLinked?'checked':''}> Carte liée au 703 : 15 points d’opacité supplémentaires (désactivé : carte opaque)</label>
 <label>Écartement des boutons : <output id="settingButtonGapValue">${state.appearance.buttonGap} px</output><input type="range" id="settingButtonGap" min="0" max="24" step="1" value="${state.appearance.buttonGap}"></label>
 <label><span>${objectLabel("settingCentralHeight","Hauteur de l’écran central")} :</span> <output id="settingCentralHeightValue">${Math.max(0,Math.min(100,Number(state.appearance.centralHeight)||0))} %</output><input type="range" id="settingCentralHeight" min="0" max="100" step="5" value="${Math.max(0,Math.min(100,Number(state.appearance.centralHeight)||0))}"></label>
 <p class="muted">0 % : disposition habituelle. Réduit d’abord les espaces verticaux entre les rangées et autour de la carte, puis légèrement la hauteur des boutons.</p>
 <label>Taille générale : <output id="settingScaleValue">${state.appearance.scale}%</output><input type="range" id="settingScale" min="80" max="130" step="5" value="${state.appearance.scale}"></label>
 <h3>Tableau de bord</h3>${dashboardButtons.map(([id,label])=>`<label class="settingRow"><input type="checkbox" data-button="${id}" ${state.buttons[id]===false?'':'checked'}><span>${label}</span></label>`).join('')}
 <h3>Transfert de présentation</h3><p>Copie uniquement les préférences visuelles et la langue, sans données personnelles ni réglages de sécurité.</p><button type="button" id="settingsPortability">Exporter / importer</button>
 <h3>Sondeur</h3><div id="settingSondeurHost"></div>
 <h3>Mon Bateau · localisation</h3>
 <label>Position utilisée pour la météo et les informations locales<select id="settingBoatLocation" class="nautic-select"><option value="chatillon" ${(state.boatLocation?.mode||'chatillon')==='chatillon'?'selected':''}>Châtillon-sur-Loire</option><option value="gps" ${state.boatLocation?.mode==='gps'?'selected':''}>GPS actuel</option><option value="saved" ${state.boatLocation?.mode==='saved'?'selected':''}>Point GPS mémorisé</option></select></label>
 ${field('Latitude mémorisée (de −90 à 90)','settingBoatLat',state.boatLocation?.lat??'')}
 ${field('Longitude mémorisée (de −180 à 180)','settingBoatLon',state.boatLocation?.lon??'')}
 <button type="button" id="settingBoatRemember">Mémoriser ma position actuelle</button><p class="muted" id="settingBoatLocationStatus">La photo du port et les données du bief sont affichées seulement avec le choix Châtillon.</p>
 <h3>Navigation</h3><button type="button" id="settingShopWatch">Veille des services à proximité</button>${field('Seuil de déplacement confirmé (m)','settingMove',state.moveThreshold,'number')}${field('Arrêt prolongé (minutes)','settingStop',state.stopMinutes,'number')}
 <h3>Carte et ouvrages fluviaux</h3>
 <label>Base partagée de navigation (adresse HTTPS, facultative)<input type="url" id="settingNavigationBase" value="${esc(native?.readSetting('nautic-data-base-url')||'')}" placeholder="https://…/navigation"></label>
 <p class="muted">Les lots sont conservés sur cet appareil. Sans base partagée configurée : recherche externe, une zone à la fois. Les informations VNF actuelles restent à revérifier.</p>
 <label>Moteur de carte<select class="nautic-select" id="settingMapEngine"><option value="none" ${state.mapEngine==='none'?'selected':''}>Aucun fond de carte</option><option value="vector" ${state.mapEngine==='vector'?'selected':''}>MapLibre · libellés horizontaux</option><option value="legacy" ${state.mapEngine==='legacy'?'selected':''}>Carte classique · retour arrière</option></select></label>
 <p class="muted">MapLibre utilise le fond vectoriel OpenFreeMap en priorité. En cas d’échec, le fond mondial local reste disponible. Choisir à nouveau un fond détaillé ou toucher le bouton Internet pour réessayer.</p>
 <label class="settingRow"><input type="checkbox" id="settingWaterwayWorks" ${state.waterwayWorks===false?'':'checked'}><span>Afficher les ouvrages fluviaux OpenStreetMap</span></label>
 <label>Taille des pictogrammes : <output id="settingWorkSizeValue">${Number(state.waterwayIconSize)||120}%</output><input type="range" id="settingWaterwayIconSize" min="50" max="200" step="5" value="${Number(state.waterwayIconSize)||120}"></label>
 <p>Ouvrages à positionner :</p>${[['lock','Écluses'],['port','Ports et marinas'],['halt','Haltes et amarrages'],['bridge','Ponts'],['dam','Barrages'],['weir','Seuils'],['tunnel','Tunnels'],['slipway','Cales de mise à l’eau'],['notice','Panneaux de navigation']].map(([type,label])=>`<label class="settingRow"><input type="checkbox" data-waterway-type="${type}" ${state.waterwayTypes?.[type]===false?'':'checked'}><span>${label}</span></label>`).join('')}
 <label>Rayon d’affichage autour du bateau (km, de 1 à 100)<input id="settingWaterwayRadius" type="number" min="1" max="100" step="1" value="${Math.max(1,Math.min(100,(Number(state.waterwayRadius)||5000)/1000))}"></label>
 <p class="muted">Sélection autour du bateau, dans toutes les directions. Au-delà de 10 km, les points lointains utilisent des données allégées et des distances à vol d’oiseau. Actualisation après progression ; cache local. Les distances par le réseau ne désignent pas un itinéraire choisi : bifurcations à confirmer. Sans raccordement, distance à vol d’oiseau explicitement indiquée.</p>
 <h3>Bateau</h3>${field('Nom du bateau','settingBoat',state.boatName)}${field('Téléphone de rappel (inclus dans les SMS)','settingContactPhone',state.contactPhone||testNumber,'tel')}
 <p>Carburant estimé consommé : <b>${(typeof fuelUsed==='number'?fuelUsed:0).toFixed(2)} L</b>. La consommation d'un arrêt de moins de ${state.stopMinutes} minutes est ajoutée à la reprise ; après ce délai elle est annulée.</p>
 <h3>Appels</h3>
 <label>Mode d’appel<select id="settingCallMode" class="nautic-select"><option value="phone">Téléphone</option><option value="sip" ${state.callMode==='sip'?'selected':''}>Internet · SIP</option></select></label>
 ${field('Domaine SIP fourni par l’opérateur','settingSipDomain',state.sipDomain||'')}
 <label class="settingRow"><input type="checkbox" id="settingSipEmergency" ${state.sipEmergency===true?'checked':''}><span>Autoriser le SIP pour les secours si mon opérateur confirme la prise en charge</span></label>
 <p class="muted">Configure une application SIP Android avec un abonnement permettant les appels vers les fixes et mobiles. Confirme auprès de ton opérateur l’acheminement des secours et la localisation de l’appelant. Le 114 par SMS conserve son propre parcours.</p>
 <h3>Urgences</h3><p class="${state.testMode?'testBadge':'muted'}">${state.testMode?'Mode TEST actif':'Mode RÉEL actif'}</p>
 <button id="toggleEmergency">Basculer TEST / RÉEL (code)</button>
 <p class="muted">Mode TEST : seuls les appels et SMS depuis SOS (31) utilisent le numéro de test. Le téléphone (35) utilise les vrais numéros.</p>
 <h3>Analyse du réseau local</h3><div id="settingNetworkDiagnostic" class="emPanel" role="status" style="white-space:pre-line">${esc(networkDiagnosticReport())}</div><button type="button" id="settingRefreshNetwork">${window.NauticCatalog?.uiText("Actualiser le diagnostic")||"Actualiser le diagnostic"}</button><button type="button" id="settingPlugsButton">🔌 Prises</button><button type="button" id="settingDiscoverDevices">🔎 Analyser le réseau Wi-Fi</button><div id="settingNetworkReport">${networkAddressReport()}</div><div id="settingDiscoverResults" class="muted">Aucune adresse ne sera remplacée sans validation.</div><h3>Prises intelligentes — libellés et adresses</h3>
 ${state.smartPlugs.map((p,i)=>`<section class="emPanel"><h3>Prise ${i+1}</h3>${field('Libellé','settingPlug'+i+'Label',p.label)}${field('Adresse IP locale','settingPlug'+i+'Ip',p.ip)}</section>`).join('')}
 <p class="muted">Ces paramètres préparent la connexion locale Tuya. Les interrupteurs ne seront activés qu'après validation du protocole de commande.</p>
 <h3>Caméras — réglages indépendants</h3><label class="settingRow"><input type="checkbox" id="settingCameraSimulation42" ${state.cameraSimulation42===false?'':'checked'}><span>Simulation : utiliser la caméra 42 si la 41 ou la 43 est sans adresse</span></label>
 <p class="muted">Appui de plus d’une seconde pour zoomer sur un point, puis simple toucher pour revenir. Double-touche une vidéo pour la relancer. Pince pour zoomer, puis glisse pour déplacer l’image. En paysage, touche le médaillon pour inverser les vues.</p>
 ${[1,2,3].map(i=>`<section class="emPanel"><h3>Caméra ${i}</h3>
 ${field('Nom du panneau','settingCam'+i+'Name',state['camera'+i].name)}
 <label>Application<select class="nautic-select" id="settingCam${i}App"><option value="tapo">Tapo</option><option value="stream">Flux réseau</option><option value="other">Autre application Android</option></select></label>
 ${field('Paquet Android','settingCam'+i+'Package',state['camera'+i].package)}
 ${field('Lien profond (facultatif)','settingCam'+i+'Scheme',state['camera'+i].scheme)}
 ${field('Adresse RTSP / MJPEG / HTTP','settingCam'+i,cfg['cam'+i])}
 <button type="button" id="settingCam${i}Credentials">Identifiants locaux RTSP</button>
 <button type="button" id="settingCam${i}Discover">🔎 Rechercher les caméras</button>
 <button type="button" id="settingCam${i}Photo">🖼 Image du panneau</button>
 <button type="button" id="settingCam${i}Scan">🔎 Tester les activités Android</button>
 <div id="settingCam${i}ScanResults" class="muted"></div>
 </section>`).join('')}

 <h3>Hauteur d’eau</h3><button type="button" id="settingWaterLevel">Saisir un relevé de hauteur d’eau</button>
 <h3>Liaison avec une jumelle distante</h3><button type="button" id="settingRemoteTwin">Configurer / activer la liaison</button><p class="muted">Module préparatoire : appareil à bord et appareil distant, relais HTTPS à configurer. États et dernières alertes uniquement.</p>
 <h3>Alertes des caméras</h3><p class="muted">Choisis les types reçus pour chaque veille. Active ou arrête ensuite la veille depuis son bouton sur l’accueil. Seuls les événements transmis par la caméra peuvent déclencher une alerte.</p>
 ${[['44','Trématage · caméra mobile'],['42','Caméra '+esc(state.camera2.name)]].map(([id,name])=>`<section class="emPanel"><h3>${name}</h3><label>Son d’alerte<select class="nautic-select" data-alert-sound="${id}">${[['ding','Ding'],['dingding','Ding-ding'],['bell','Cloche'],['warning','Warning'],['horn','Klaxon du bateau'],['silent','Silencieux']].map(([value,label])=>`<option value="${value}" ${(state.alertSounds?.[id]??(id==='42'?'ding':'horn'))===value?'selected':''}>${label}</option>`).join('')}</select></label><button type="button" data-preview-sound="${id}">▶ Écouter</button>${[['vehicle','Véhicule'],['person','Personne'],['motion','Mouvement général']].map(([type,label])=>`<label class="settingRow"><input type="checkbox" data-alert-watch="${id}" data-alert-type="${type}" ${(state.alertTypes?.[id]?.[type]??(type==='vehicle'))?'checked':''}><span>${label}</span></label>`).join('')}</section>`).join('')}
 <p class="muted">Mouvement général peut aussi signaler des remous ou de la végétation. Aucun type coché : aucune alerte pour cette veille.</p>
 <h3>Contacts locaux et personnels</h3><p class="muted">Une ligne par contact : nom ; numéro ; motif. Contacts personnels : appels téléphoniques uniquement.</p>
 <textarea id="contactList">${esc(state.contacts.map(c=>[c.label,c.phone,c.type].join(' ; ')).join('\n'))}</textarea>
 <div class="dialogActions"><button id="settingsMaps">Choisir les cartes</button><button id="settingsReset">Rétablir les boutons</button></div>`,true);
 dialog.classList.add('nautic-settings');
 const content=get('dialogContent');let group=null;const topGroups=[];
 for(const node of [...content.children]){
  if(node.tagName==='H3'){
   const details=document.createElement('details');details.className='nautic-settings-group';
   const summary=document.createElement('summary');summary.textContent=node.textContent;details.appendChild(summary);content.insertBefore(details,node);node.remove();group=details;topGroups.push(details);
  }else if(group&&!node.classList.contains('dialogActions'))group.appendChild(node);
 }
 // These development measurements are not routine user settings. Keep the
 // historical IDs intact while the authenticated owner space is being prepared.
 const technicalIds=['settingWaterTimer','settingTimerMeasure','settingTimerResult','settingOperationLog','settingWaterAmplitude','settingWaterSpeed','settingWaterTransparencyAmplitude','settingChartLinked'];
 const techFirst=get(technicalIds[0])?.closest('label');
 if(techFirst){
  const advanced=document.createElement('details');advanced.className='nautic-settings-subgroup';
  const summary=document.createElement('summary');summary.textContent=tr('Diagnostic et essais','Diagnostics and tests','Diagnose en tests');advanced.append(summary);techFirst.before(advanced);
  for(const id of technicalIds){const el=get(id);if(el)advanced.append(el.closest('label')||el);}
 }
 window.nauticMountSondeurSettings?.(get('settingSondeurHost'));
 if(sounderSection===true)get('settingSondeurHost')?.closest('details')?.setAttribute('open','');
 if(typeof sounderSection==='string')get(sounderSection)?.closest('details')?.setAttribute('open','');
 for(const panel of [...content.querySelectorAll('.emPanel')]){
  const heading=panel.querySelector('h3');if(!heading)continue;
  const details=document.createElement('details');details.className='nautic-settings-subgroup';const summary=document.createElement('summary');summary.textContent=heading.textContent;details.appendChild(summary);heading.remove();while(panel.firstChild)details.appendChild(panel.firstChild);panel.replaceWith(details);
 }

 dialog.querySelectorAll('[data-preview-sound]').forEach(button=>{button.onclick=()=>nativeCall('previewAlertSound',dialog.querySelector('[data-alert-sound="'+button.dataset.previewSound+'"]').value);});
 applyObjectNumbers();

 dialog.addEventListener('close',()=>window.nauticPreviewWorkSize?.(Number(state.waterwayIconSize)||120),{once:true});
 get('settingWaterwayIconSize').oninput=e=>{get('settingWorkSizeValue').textContent=e.target.value+'%';window.nauticPreviewWorkSize?.(Number(e.target.value));};
 get('settingShopWatch')?.addEventListener('click',()=>{dialog.close();window.nauticShops?.openWatch?.();});
 const dailyStatus=get('settingDailyWaterStatus');
 const permissionStatus=get('settingDailyWaterPermissions'),alarmPermission=get('settingDailyWaterAlarmPermission'),notificationPermission=get('settingDailyWaterNotificationPermission');
 alarmPermission.onclick=()=>nativeCall('dailyWaterAlarmPermission');
 notificationPermission.onclick=()=>nativeCall('dailyWaterNotificationPermission');
 const correctionField=get('settingDailyWaterOffset'),manualField=get('settingWaterManual'),calibrate=get('settingWaterCalibrate');
 let calibrationReading=null;
 const updateCalibration=()=>{
  const tx=value=>window.NauticCatalog?.uiText(value)||value;
  const raw=calibrationReading?.depth,at=calibrationReading?.depthAt;
  const format=value=>value.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:3});
  const updateText=(id,text)=>{const node=get(id);if(node.textContent!==text)node.textContent=text;};
  updateText('settingWaterRaw',Number.isFinite(raw)?tx('Dernière profondeur réelle')+' : '+format(raw)+' m · '+new Date(at).toLocaleString():tx('Aucune profondeur réelle mémorisée'));
  const result=waterCalibration(raw,correctionField.value);
  updateText('settingWaterCorrected',tx('Hauteur corrigée')+' : '+(Number.isFinite(result.height)?format(result.height)+' m':'—'));
  const proposed=waterCalibration(raw,correctionField.value,manualField.value);
  calibrate.disabled=!manualField.value.trim()||!Number.isFinite(proposed.height);
 };
 correctionField.oninput=updateCalibration;manualField.oninput=updateCalibration;
 calibrate.onclick=()=>{
  const result=waterCalibration(calibrationReading?.depth,correctionField.value,manualField.value);
  if(!Number.isFinite(result.height))return;
  correctionField.value=String(result.offset);manualField.value='';updateCalibration();
 };
 const refreshDailyStatus=()=>{try{
  const catalog=window.NauticCatalog,tx=value=>catalog?.uiText(value)||value;
  const value=native?.dailyWaterStatus?.();if(value&&dailyStatus)dailyStatus.textContent=tx(value);
  const protection=JSON.parse(native?.dailyWaterProtectionInfo?.()||'{}'),protectionStatus=get('settingDailyWaterProtection');
  // Freeze the dated raw reference while entering a comparison.
  if(!manualField.value.trim()||!calibrationReading){
   calibrationReading=Number.isFinite(protection.depth)&&protection.depth>0&&protection.depthAt>0?{depth:protection.depth,depthAt:protection.depthAt}:null;
  }
  updateCalibration();
  if(protectionStatus&&typeof protection.enabled==='boolean'){
   protectionStatus.textContent=depthProtectionText(protection,tx,false);
  }
  const permissions=JSON.parse(native?.dailyWaterPermissions?.()||'{}');
  if(typeof permissions.exact==='boolean'&&typeof permissions.notifications==='boolean'){
   permissionStatus.hidden=false;
   permissionStatus.textContent=tx(permissions.exact?'Alarme exacte autorisée':'Alarme exacte non autorisée · horaire non garanti')+' · '+tx(permissions.notifications?'Notifications autorisées':'Notifications non autorisées');
   alarmPermission.hidden=permissions.exact;notificationPermission.hidden=permissions.notifications;
  }
 }catch(_){} };
 refreshDailyStatus();const dailyStatusTimer=setInterval(refreshDailyStatus,2000);dialog.addEventListener('close',()=>clearInterval(dailyStatusTimer),{once:true});
 get('settingWaterLevel').onclick=()=>nativeCall('openWaterLevel');
 get('settingRemoteTwin').onclick=()=>nativeCall('openRemoteTwin');
 get('settingPlugsButton').onclick=()=>equipmentDialog();
 get('settingDiscoverDevices').onclick=()=>scanEquipment(get('settingDiscoverResults'));
 get('settingNetworkReport').innerHTML=networkAddressReport();
 get('settingRefreshNetwork').onclick=requestNetworkDiagnostic;showNetworkDiagnostic();requestNetworkDiagnostic();
 const sections=[...content.querySelectorAll('details')];
 const toggleSections=document.createElement('button');
 toggleSections.id='settingsToggleSections';
 toggleSections.type='button';
 content.prepend(toggleSections);
 const sectors=document.createElement('select');sectors.id='settingsSector';sectors.setAttribute('aria-label','Secteur de réglages');
 const firstSector=document.createElement('option');firstSector.value='';firstSector.textContent='Tous les secteurs';sectors.append(firstSector);
 topGroups.forEach((g,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=g.querySelector('summary').textContent;sectors.append(option);});
 toggleSections.before(sectors);
 // Keep one transaction for all fields, including other sectors. No duplicate
 // IDs, no intermediate write and no destructive dialog reconstruction.
 const showSector=index=>{
  const selected=index===''?null:topGroups[Number(index)];
  for(const g of topGroups)g.hidden=!!selected&&g!==selected;
  if(selected){selected.open=true;selected.scrollIntoView?.({block:'start'});}
  toggleSections.hidden=!!selected;
 };
 sectors.onchange=()=>showSector(sectors.value);
 if(typeof sounderSection==='string'||sounderSection===true){
  const target=get(sounderSection===true?'settingSondeurHost':sounderSection);
  const sector=target?.closest('.nautic-settings-group'),index=topGroups.indexOf(sector);
  if(index>=0){sectors.value=String(index);showSector(sectors.value);}
 }
 const updateToggle=()=>{toggleSections.textContent=sections.every(section=>section.open)?'Tout replier':'Tout déployer';};
 toggleSections.onclick=()=>{
  const open=!sections.every(section=>section.open);
  sections.forEach(section=>section.open=open);
  updateToggle();
 };
 sections.forEach(section=>section.addEventListener('toggle',updateToggle));
 updateToggle();
 const top=dialog.querySelector('.dialogTop');
 const saveButton=document.createElement('button');saveButton.id='settingsSave';saveButton.textContent='✓ Enregistré';saveButton.disabled=true;
 top.insertBefore(saveButton,get('dialogClose'));
 for(let i=1;i<=3;i++){
  get('settingCam'+i+'App').value=state['camera'+i].app;
  get('settingCam'+i+'Credentials').onclick=()=>nativeCall('configureRtsp',i);
  get('settingCam'+i+'Discover').onclick=()=>nativeCall('discoverForCamera',i);
  get('settingCam'+i+'Photo').onclick=()=>{window.nauticCameraPhotoPending=i;nativeCall('pickImage')};
  get('settingCam'+i+'Scan').onclick=()=>{
   const pkg=get('settingCam'+i+'Package').value.trim()||(get('settingCam'+i+'App').value==='tapo'?'com.tplink.iot':'');
   const box=get('settingCam'+i+'ScanResults');box.textContent='Recherche des activités accessibles…';
   window.nauticCameraActivities=json=>{
    let rows=[];try{rows=JSON.parse(json)}catch(e){}
    box.replaceChildren();
    if(!rows.length){box.textContent='Aucune activité accessible détectée.';return}
    rows.forEach(a=>{const btn=document.createElement('button');btn.type='button';btn.style.cssText='display:block;width:100%;margin:5px 0;white-space:normal;overflow-wrap:anywhere;text-align:left';btn.textContent=(a.label||'Activité')+' — '+a.name;btn.onclick=()=>nativeCall('launchCameraActivity',pkg,a.name);box.append(btn)});
   };
   if(!nativeCall('cameraActivities',pkg))box.textContent='Diagnostic disponible dans la nouvelle APK Android.';
  };
 }
 const a=state.appearance;
 for(const [id,value] of [['settingLayout',a.layout],['settingTheme',a.theme],['settingBackground',a.background],['settingButtons',a.buttons]])get(id).value=value;
 const locale=window.NauticCatalog;
 get('settingStartupDiagnostic').onclick=()=>{dialog.close();window.NauticStartupDiagnostics?.show?.();};
 get('settingResourceSample').value=String([0,30,60,300].includes(Number(state.resourceSampleSeconds??60))?Number(state.resourceSampleSeconds??60):60);
 get('settingLanguage').value=locale?.language()||'fr';
 get('settingLanguage').onchange=e=>{
  locale?.setLanguage(e.target.value);
  get('dialogTitle').textContent=tr('Paramètres','Settings');
  get('settingLanguageLabel').textContent=tr('Langue (aide et menus traduits)','Language (help and translated menus)','Taal (hulp en vertaalde menu’s)');
  get('settingHelp').textContent=objectLabel('settingHelp','Aide CheersBoat');
 };
 get('settingHelp').onclick=()=>window.nauticShowHelp?.();
 get('settingsPortability').onclick=()=>{
  if(!saveButton.disabled){alert('Enregistre ou ferme les modifications avant le transfert.');return;}
  openModal('Transfert de présentation','<p>Copie le texte pour le transférer sur un autre appareil. Colle un export compatible pour rétablir les préférences visuelles.</p><textarea id="settingsTransferText" rows="10" spellcheck="false"></textarea><button type="button" id="settingsTransferSelect">Sélectionner le texte</button><button type="button" id="settingsTransferApply">Importer la présentation</button><output id="settingsTransferStatus"></output>');
  const box=get('settingsTransferText'),status=get('settingsTransferStatus');box.value=window.NauticPortability.make(state.appearance,locale?.language());
  get('settingsTransferSelect').onclick=()=>{box.focus();box.select();};
  get('settingsTransferApply').onclick=()=>{
   let data;try{data=window.NauticPortability.read(box.value);}catch(_){status.textContent='Export incompatible ou invalide.';return;}
   if(!confirm('Appliquer ces préférences visuelles ?'))return;
   const previous={...state.appearance};Object.assign(state.appearance,data.appearance);
   if(!persist()){state.appearance=previous;return;}
   if(data.language)locale?.setLanguage(data.language);applyAppearance();status.textContent='Présentation importée.';
  };
 };

 const markDirty=()=>{saveButton.disabled=false;saveButton.textContent='● Enregistrer';saveButton.classList.add('nautic-dirty')};
 dialog.querySelectorAll('#dialogContent input,#dialogContent select,#dialogContent textarea').forEach(el=>{if(['settingLanguage','settingsSector'].includes(el.id)||el.closest('.sondeur-general-settings'))return;el.addEventListener('input',markDirty);el.addEventListener('change',markDirty)});
 get('settingTimerMeasure').onclick=()=>{dialog.close();setTimeout(()=>window.nauticWater.measure(),250)};
 get('settingOperationLog').onclick=()=>nativeCall('openOperationLog');
 get('settingTimerResult').onclick=()=>window.nauticWater.lastMeasurement();
 get('settingDashboardTransparency').oninput=e=>{
  state.appearance.dashboardTransparency=Number(e.target.value);
  get('settingDashboardTransparencyValue').textContent=e.target.value+' %';applyAppearance();window.nauticDashboardResume?.();
 };
 get('settingDashboardTransparency').onchange=()=>persist();
 for(const [id,key] of [['settingWaterAmplitude','waterAmplitude'],['settingWaterSpeed','waterSpeed'],['settingWaterTransparencyAmplitude','waterTransparencyAmplitude']]){
  get(id).oninput=e=>{state.appearance[key]=Number(e.target.value);get(id+'Value').textContent=key==='waterTransparencyAmplitude'?'±'+e.target.value+' % de la valeur choisie':e.target.value+' %';window.nauticWater?.configure(state.appearance);};
  get(id).onchange=()=>persist();
 }
 for(const [id,key] of [['settingWaterTimer','waterTimer'],['settingChartLinked','chartLinked']])get(id).onchange=e=>{state.appearance[key]=e.target.checked;window.nauticWater?.configure(state.appearance);persist();};
 if(window.NauticAdaptiveLayout){for(const id of ['settingButtonGap','settingCentralHeight','settingScale']){get(id).disabled=true;get(id+'Value').textContent=window.NauticCatalog?.uiText('Automatique')||'Automatique';get(id).title='Mise en page automatique';}get('settingLayout').disabled=true;get('settingArrange').disabled=true;}
 get('settingButtonGap').oninput=e=>{state.appearance.buttonGap=Number(e.target.value);get('settingButtonGapValue').textContent=e.target.value+' px';applyAppearance();};
 get('settingButtonGap').onchange=()=>persist();
 get('settingCentralHeight').oninput=e=>{
  state.appearance.centralHeight=Number(e.target.value);
  get('settingCentralHeightValue').textContent=e.target.value+' %';
  window.NauticCentralLayout?.apply(state.appearance.centralHeight,state.appearance.buttonGap);
 };
 get('settingCentralHeight').onchange=()=>{persist();if(map)map.invalidateSize();window.nauticDashboardResume?.();};



 get('settingBoatRemember').onclick=()=>{
  const status=get('settingBoatLocationStatus');status.textContent='Recherche GPS…';
  navigator.geolocation.getCurrentPosition(p=>{
   get('settingBoatLat').value=p.coords.latitude.toFixed(6);get('settingBoatLon').value=p.coords.longitude.toFixed(6);
   get('settingBoatLocation').value='saved';status.textContent='Position prête à enregistrer.';
   get('settingBoatLat').dispatchEvent(new Event('input',{bubbles:true}));
  },()=>{status.textContent='Position GPS indisponible. Tu peux saisir les coordonnées.';},{enableHighAccuracy:true,maximumAge:60000,timeout:15000});
 };
 get('settingScale').addEventListener('input' ,e=>get('settingScaleValue').textContent=e.target.value+'%');
 get('settingTheme').addEventListener('change',()=>{
  const t=get('settingTheme').value,colors=themeColors[t];
  if(colors){get('settingAccent').value=colors[0];get('settingPanel').value=colors[1]}
 });
 get('settingAccent').addEventListener('input',()=>{get('settingTheme').value='custom'});
 get('settingPanel').addEventListener('input',()=>{get('settingTheme').value='custom'});
 get('settingArrange').onclick=()=>{
  get('settingLayout').value='custom';
  saveButton.disabled=false;
  saveButton.click();
  beginLayoutEdit();
 };
 get('dialogClose').addEventListener('click',()=>dialog.classList.remove('nautic-settings'),{once:true});
 get('toggleEmergency').onclick=()=>{let pass=prompt((window.NauticUI?.translate||String)('Code pour changer de mode :'));if(pass==='xxx'){state.testMode=!state.testMode;persist();settingsDialog()}else if(pass!==null)alert((window.NauticUI?.translate||String)('Code incorrect'))};
 get('settingsSave').onclick=()=>{
  const callMode=get('settingCallMode').value;
  const sipDomain=get('settingSipDomain').value.trim();
  if(callMode==='sip'&&!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::[0-9]{1,5})?$/i.test(sipDomain)){
   alert((window.NauticUI?.translate||String)('Saisis le domaine SIP de ton opérateur, sans préfixe sip: ni identifiants.'));
   return;
  }
  const previous=JSON.stringify(state), previousCfg=JSON.stringify(cfg);
  state.resourceSampleSeconds=Number(get('settingResourceSample').value);
  state.callMode=callMode;
  state.sipDomain=sipDomain;
  state.sipEmergency=get('settingSipEmergency').checked;
  dialog.querySelectorAll('[data-button]').forEach(e=>state.buttons[e.dataset.button]=e.checked);
  state.cameraSimulation42=get("settingCameraSimulation42").checked;
  state.mapEngine=get('settingMapEngine').value;if(state.mapEngine==='legacy')state.mapRaster=null;
  state.waterwayWorks=get('settingWaterwayWorks').checked;
  state.waterwayRadius=Math.max(1,Math.min(100,Number(get('settingWaterwayRadius').value)||5))*1000;
  state.waterwayIconSize=Number(get('settingWaterwayIconSize').value)||120;
  const dataBase=get('settingNavigationBase').value.trim();
  nativeCall('writeSetting','nautic-data-base-url',/^https:\/\//i.test(dataBase)?dataBase:'');
  state.waterwayTypes={};dialog.querySelectorAll('[data-waterway-type]').forEach(e=>{state.waterwayTypes[e.dataset.waterwayType]=e.checked;});
  state.alertSounds={};dialog.querySelectorAll('[data-alert-sound]').forEach(e=>{state.alertSounds[e.dataset.alertSound]=e.value;});
  state.alertTypes={};
  dialog.querySelectorAll('[data-alert-watch]').forEach(e=>{const id=e.dataset.alertWatch;if(!state.alertTypes[id])state.alertTypes[id]={};state.alertTypes[id][e.dataset.alertType]=e.checked;});
  const boatMode=get('settingBoatLocation').value,boatLat=Number(get('settingBoatLat').value.trim().replace(',','.')),boatLon=Number(get('settingBoatLon').value.trim().replace(',','.'));
  if(boatMode==='saved'&&(!get('settingBoatLat').value.trim()||!get('settingBoatLon').value.trim()||!Number.isFinite(boatLat)||!Number.isFinite(boatLon)||Math.abs(boatLat)>90||Math.abs(boatLon)>180)){alert((window.NauticUI?.translate||String)('Saisis une latitude et une longitude valides pour le point mémorisé.'));return;}
  if(get('settingWaterManual').value.trim()){alert(window.NauticCatalog?.uiText('Calcule la correction à partir de la mesure manuelle, ou efface cette saisie avant de valider.')||'Calcule la correction à partir de la mesure manuelle, ou efface cette saisie avant de valider.');return;}
  const correctionInput=get('settingDailyWaterOffset').value.trim().replace(',','.'),correction=Number(correctionInput),dailyWaterOn=get('settingDailyWaterEnabled').checked;
  if(correctionInput&&(!/^[+-]?\d+(?:\.\d+)?$/.test(correctionInput)||!Number.isFinite(correction)||Math.abs(correction)>500)){alert('Saisis une correction en centimètres (0 si aucune correction).');return;}
  state.dailyWaterOffsetCm=correctionInput?correction:null;
  const dailyWaterTime=get('settingDailyWaterTime').value;
  if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(dailyWaterTime)){alert('Choisis une heure de relevé valide.');return;}
  const dropInput=get('settingDailyWaterDropCm').value.trim().replace(',','.'),drop=Number(dropInput);
  if(!dropInput||!Number.isFinite(drop)||drop<.1||drop>100){alert(window.NauticCatalog?.uiText('Saisis un seuil de baisse entre 0,1 et 100 cm.')||'Saisis un seuil de baisse entre 0,1 et 100 cm.');return;}
  state.dailyWaterDropCm=drop;
  state.dailyWaterTime=dailyWaterTime;
  state.dailyWaterEnabled=dailyWaterOn;
  state.boatLocation={mode:boatMode,lat:get('settingBoatLat').value.trim()?boatLat:null,lon:get('settingBoatLon').value.trim()?boatLon:null};
  state.moveThreshold=Math.max(3,Number(get('settingMove').value)||8);
  state.stopMinutes=Math.max(1,Number(get('settingStop').value)||20);
  state.boatName=get('settingBoat').value.trim();
  state.smartPlugs=state.smartPlugs.map((p,i)=>({...p,label:get('settingPlug'+i+'Label').value.trim()||'Prise '+(i+1),ip:get('settingPlug'+i+'Ip').value.trim()}));
  state.contactPhone=get('settingContactPhone').value.trim();
  state.contacts=get('contactList').value.split('\n').map(x=>x.split(';').map(v=>v.trim())).filter(a=>a.length>=2&&a[0]).map(a=>({label:a[0],phone:a[1],type:a[2]||'Assistance',mode:'call'}));
  for(let i=1;i<=3;i++)cfg['cam'+i]=get('settingCam'+i).value.trim();
  for(let i=1;i<=3;i++)state['camera'+i]={...state['camera'+i],name:get('settingCam'+i+'Name').value.trim()||'Caméra '+i,app:get('settingCam'+i+'App').value,package:get('settingCam'+i+'Package').value.trim(),scheme:get('settingCam'+i+'Scheme').value.trim()};
  state.appearance={...state.appearance,
   layout:get('settingLayout').value,theme:get('settingTheme').value,
   accent:get('settingAccent').value,panel:get('settingPanel').value,
   background:get('settingBackground').value,buttons:get('settingButtons').value,
   scale:Number(get('settingScale').value),buttonGap:Number(get('settingButtonGap').value),centralHeight:Number(get('settingCentralHeight').value),dashboardTransparency:Number(get('settingDashboardTransparency').value)};
  if(!persist()){Object.assign(state,JSON.parse(previous));Object.assign(cfg,JSON.parse(previousCfg));return}
  try{
    saveCfg();
    const saved=JSON.parse(readSetting(KEY)||'{}');
    if([1,2,3].some(i=>saved['cam'+i]!==cfg['cam'+i]))throw Error('Caméras non conservées');
  }catch(e){
    Object.assign(cfg,JSON.parse(previousCfg));
    alert('Échec de sauvegarde des caméras : '+e.message);
    return;
  }
  applyVisibility();applyAppearance();updateCameras();window.nauticApplyNavigation?.(state);
  dialog.classList.remove('nautic-settings');
  dialog.close();
 };

 get('settingsMaps').onclick=mapDialog;get('settingsReset').onclick=()=>{state.buttons={};persist();applyVisibility();settingsDialog()};
}
get('weatherCard').onclick=weatherDialog;
// Horloge explicite : les anciens styles cachaient les éléments <time>.
// Horloge déplacée hors du header, où des règles historiques se contredisent.
const fixedClock=document.getElementById('clock');
if(fixedClock){document.body.appendChild(fixedClock);fixedClock.hidden=false;fixedClock.removeAttribute('aria-hidden');}
const clockElement=document.getElementById('clock');
if(clockElement){clockElement.hidden=false;clockElement.classList.remove('nautic-hidden');clockElement.removeAttribute('aria-hidden');}
if(clockElement){
 clockElement.style.setProperty('display','block','important');
 clockElement.style.setProperty('visibility','visible','important');
 clockElement.style.setProperty('opacity','1','important');
 clockElement.style.setProperty('z-index','999','important');
 clockElement.style.setProperty('color','#fff','important');
}
const brand=document.querySelector('header .brand');
if(brand){
 const version=document.createElement('small');
 version.id='nauticVersion';
 version.style.cssText='margin-left:7px;font-size:11px;font-weight:400;opacity:.72;white-space:nowrap';
 version.textContent='v'+(native&&typeof native.versionName==='function'?native.versionName():'?');
 brand.appendChild(version);
}
function applyObjectNumbers(){
 if(window.nauticNumberDashboard){window.nauticNumberDashboard();return;}
 document.querySelectorAll('.nautic-object-tag').forEach(e=>e.remove());
}

applyObjectNumbers();
window.nauticLocatorOpeners={equipment:()=>equipmentDialog(),sms:()=>emergencyDialog('urgent',true),sonarSection:()=>settingsDialog(true)};
settingsButton.onclick=settingsDialog;applyVisibility();
if(state.mapEngine==='legacy')setLayer(state.map);
})();

/* Contacts : noms et numéros lisibles, sans colonnes étroites. */
(function(){const style=document.createElement('style');style.textContent=`
#dialog #recentCalls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:7px}
#dialog #recentCalls .emChoice{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;min-width:0;min-height:56px;height:auto;padding:8px 12px;gap:2px;text-align:left;touch-action:pan-y}
#dialog #recentCalls .emChoice>span{display:none}
#dialog #recentCalls .emChoice strong{display:block;max-width:100%;font-size:clamp(13px,1.4vw,19px);line-height:1.15;overflow-wrap:anywhere;word-break:normal;white-space:normal}
#dialog #recentCalls .emChoice small{display:block;max-width:100%;font-size:clamp(11px,1.1vw,15px);line-height:1.2;overflow-wrap:anywhere;white-space:normal}
@media(orientation:portrait){#dialog #recentCalls{grid-template-columns:repeat(2,minmax(0,1fr))}#dialog #recentCalls .emChoice{padding:6px;min-height:58px}}
`;document.head.appendChild(style)})();
