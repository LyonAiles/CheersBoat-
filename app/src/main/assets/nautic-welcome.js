/* Preload the chart behind the welcome cover. GPS and safety services
 * never pause, including when the welcome is reopened from the chart. */
(()=>{
 const root=window,doc=document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 root.nauticStartupPending=true;root.nauticStartupCameraPending=true;root.nauticStartupChartHidden=true;
 const html=doc.documentElement;
 html.classList.add('nautic-startup','nautic-startup-cameras','nautic-resume-attention');
 const intro=doc.createElement('div');intro.id='nauticStartupIntro';
 intro.innerHTML='<div class="nautic-welcome-brand"><strong><span aria-hidden="true">⚓</span> CheersBoat</strong><small>Navigation · AIS · Sondeur · Caméras</small></div>';
 const share=doc.createElement('button');share.id='nauticWelcomeShare';share.type='button';share.innerHTML='<img src="models/voilier_profile.png" alt="" aria-hidden="true"><span>Partager l’application</span>';share.onclick=()=>root.NauticAndroid?.inviteFriend?.();intro.querySelector('.nautic-welcome-brand').append(share);
 const report=doc.createElement('div');report.id='nauticWelcomeResources';report.hidden=true;report.setAttribute('role','status');
 report.innerHTML='<div class="resource-title"></div><div class="resource-values"><span class="resource-cpu"></span><span class="resource-ram"></span></div><canvas width="288" height="66" hidden role="img"></canvas><div class="resource-note"></div>';
 intro.querySelector('.nautic-welcome-brand').append(report);
 let reportRequest=0,reportData=null;
 function requestReport(){
  report.hidden=true;reportData=null;
  try{root.NauticAndroid?.requestResourceReport?.(++reportRequest);}catch(_){}
 }
 function drawReport(){
  if(!reportData||!visible||!holding)return;
  const data=reportData,canvas=report.querySelector('canvas'),values=report.querySelector('.resource-values'),note=report.querySelector('.resource-note');
  const period=tr(({1:'1 heure',24:'24 heures',168:'7 jours'})[data.hours]||'24 heures');
  report.querySelector('.resource-title').textContent=tr('Ressources CheersBoat')+' · '+period;
  const points=Array.isArray(data.points)?data.points.filter(p=>Array.isArray(p)&&Number.isInteger(p[0])&&p[0]>=0&&p[0]<48):[];
  const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
  canvas.hidden=!points.length;values.hidden=!points.length;
  if(!points.length){note.textContent=tr(data.error?'Diagnostic indisponible':'Historique en cours de constitution');report.hidden=false;return;}
  const cpu=points.filter(p=>valid(p[1])),ram=points.filter(p=>valid(p[2]));
  const peakCpu=Math.max(100,...cpu.map(p=>p[1])),peakRam=Math.max(1,...ram.map(p=>p[2]));
  const number=n=>Math.round(n).toLocaleString();
  values.querySelector('.resource-cpu').textContent='CPU · '+(cpu.length?number(cpu[cpu.length-1][1])+' %':'—');
  values.querySelector('.resource-ram').textContent='RAM · '+(ram.length?number(ram[ram.length-1][2])+' '+tr('Mio'):'—');
  const traffic=valid(data.bytes)?(data.bytes/1048576).toLocaleString(undefined,{maximumFractionDigits:2})+' '+tr('Mio'):'—';
  note.textContent=tr('Réseau mesuré')+' : '+traffic;
  canvas.setAttribute('aria-label',tr('CPU : pourcentage d’un cœur ; RAM : mémoire PSS du processus. Échelles distinctes.'));
  const ctx=canvas.getContext('2d');
  if(ctx){
   ctx.clearRect(0,0,288,66);
   // Each row has an independent zero-based scale; leave missing buckets blank.
   const series=(index,max,top,color)=>{
    ctx.strokeStyle='#688b9b';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(3,top+29);ctx.lineTo(285,top+29);ctx.stroke();
    ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2;
    let previous=null;
    for(const p of points){
     if(!valid(p[index])){previous=null;continue;}
     const x=3+p[0]*282/47,y=top+28-p[index]/max*26;
     if(previous&&p[0]===previous[0]+1){ctx.beginPath();ctx.moveTo(previous[1],previous[2]);ctx.lineTo(x,y);ctx.stroke();}
     ctx.fillRect(x-1,y-1,2,2);previous=[p[0],x,y];
    }
   };
   series(1,peakCpu,0,'#71e6e9');series(2,peakRam,33,'#f3c776');
  }
  report.hidden=false;
 }
 root.nauticResourceReport=raw=>{
  try{
   const data=JSON.parse(raw);
   if(data.request!==reportRequest||!visible||!holding)return;
   if(!data.show){report.hidden=true;return;}
   reportData=data;drawReport();
   if(!report.hidden&&data.count>0)root.NauticAndroid?.resourceReportShown?.();
  }catch(_){}
 };
 const lower=doc.createElement('div');lower.id='nauticWelcomeLower';
 const loading=doc.createElement('small');loading.id='nauticStartupLoading';loading.setAttribute('role','status');lower.append(loading);
 const stages=doc.createElement('div');stages.id='nauticStartupStages';stages.setAttribute('role','status');
 stages.innerHTML='<div class="startup-stage-row"><span id="nauticStartupGps"></span><span id="nauticStartupAis"></span></div><div class="startup-stage-row"><span id="nauticStartupWeather"></span><span id="nauticStartupCameras"></span></div>';
 lower.append(stages);
 const retry=doc.createElement('button');retry.id='nauticWelcomeRetry';retry.type='button';retry.hidden=true;lower.append(retry);
 const gallery=doc.createElement('div');gallery.className='nautic-welcome-gallery';

 const choices=doc.createElement('div');choices.className='nautic-welcome-choices';gallery.append(choices);lower.append(gallery);intro.append(lower);
 const mapButton=doc.createElement('button');mapButton.id='nauticWelcomeMap';mapButton.type='button';mapButton.className='nautic-welcome-race';
 const mapImage=doc.createElement('span');mapImage.className='nautic-welcome-race-mark';mapImage.textContent='🌍';mapImage.setAttribute('aria-hidden','true');
 const mapLabel=doc.createElement('span');mapLabel.className='nautic-welcome-race-label';mapLabel.textContent='Carte';mapButton.append(mapImage,mapLabel);choices.append(mapButton);
 const races=doc.createElement('div');races.id='nauticWelcomeRaces';races.setAttribute('aria-label','Régates');choices.append(races);
 const tidal=doc.createElement('div');tidal.id='nauticWelcomeTide';tidal.hidden=true;tidal.innerHTML='<div class="nautic-welcome-tide-track"><span class="nautic-welcome-tide-bubble"></span><span class="nautic-welcome-tide-label"></span></div>';intro.append(tidal);
 wrap.append(intro);
 let watchdog=0,preloaded=false,state='loading',holding=true,visible=true,autoOpen=true,savObserver=null;
 const startupLog=phase=>{try{root.NauticAndroid?.logOperation?.(0,'STARTUP',phase+' '+Math.round(performance.now())+'ms');}catch(_){}};
 startupLog('WELCOME');
 const stopWatchdog=()=>{clearTimeout(watchdog);watchdog=0;};
 function stopAuto(){autoOpen=false;savObserver?.disconnect();savObserver=null;}
 // The automatic startup cover follows actual chart readiness, never an arbitrary countdown.
 function completeAuto(){
  if(!autoOpen||!visible||!['ready','failed'].includes(state))return;
  const app=doc.getElementById('app');
  if(app?.classList.contains('nautic-sav-reveal')){
   if(!savObserver&&typeof root.MutationObserver==='function'){savObserver=new root.MutationObserver(completeAuto);savObserver.observe(app,{attributes:true,attributeFilter:['class']});}
   return;
  }
  stopAuto();holding=false;render();
 }
 function waitForChart(){
  if(!preloaded||!visible||(!autoOpen&&holding)||state!=='loading'||watchdog)return;
  // Allow the bounded 10 s online attempt followed by the local fallback (up to 20 s).
  watchdog=setTimeout(()=>{watchdog=0;if(!visible||(!autoOpen&&holding)||state!=='loading')return;state='failed';completeAuto();render();},35000);
 }
 function retryChart(){
  stopWatchdog();state='loading';render();
  try{root.nauticRetryStartupMap?.();}catch(e){console.warn('Carte :',e);state='failed';render();}waitForChart();
 }
 retry.onclick=retryChart;
 const tr=value=>root.NauticCatalog?.uiText(value)||value;
 // Event-driven statuses reflect operations already running; nothing extra is loaded.
 const captions={
  gps:{search:'GPS : recherche…',ready:'GPS : position reçue',failed:'GPS : indisponible'},
  ais:{initial:'AIS : initialisation…',off:'AIS : désactivé',gps:'AIS : attente GPS',connecting:'AIS : connexion…',active:'AIS : flux actif',failed:'AIS : interrompu',refused:'AIS : refusé',paused:'AIS : en pause'},
  weather:{gps:'Météo : attente GPS',loading:'Météo : chargement…',ready:'Météo : reçue',failed:'Météo : indisponible'},
  cameras:{deferred:'Caméras : après la carte',released:'Caméras : lancement autorisé'}
 };
 const progress={gps:'search',ais:'initial',weather:'gps',cameras:'deferred'};
 let gpsAt=0;
 const stageElements={gps:stages.querySelector('#nauticStartupGps'),ais:stages.querySelector('#nauticStartupAis'),weather:stages.querySelector('#nauticStartupWeather'),cameras:stages.querySelector('#nauticStartupCameras')};
 function displayStages(){
  if(!visible)return;
  for(const key of Object.keys(progress)){
   const value=key==='gps'&&progress.gps==='ready'&&Date.now()-gpsAt>30000?'search':progress[key];
   const el=stageElements[key],label=tr(captions[key][value]);
   if(el.textContent!==label)el.textContent=label;
   el.dataset.state=value;
  }
 }
 root.nauticStartupStage=(key,value)=>{
  if(!Object.prototype.hasOwnProperty.call(captions,key)||!Object.prototype.hasOwnProperty.call(captions[key],value))return;
  root.NauticStartupDiagnostics?.stage(key,value);
  const gpsRenewed=key==='gps'&&value==='ready'&&Date.now()-gpsAt>30000;
  if(key==='gps'&&value==='ready')gpsAt=Date.now();
  if(progress[key]!==value||gpsRenewed){progress[key]=value;displayStages();}
 };
 root.addEventListener('nauticgpsfix',e=>{
  const p=e.detail;
  if(p&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180&&Number.isFinite(p.acc)&&p.acc>=0&&Date.now()-p.sourceTime<=30000&&p.sourceTime<=Date.now()+5000)root.nauticStartupStage('gps','ready');
 });

 const releaseCameras=()=>{if(!root.nauticStartupCameraPending)return;root.nauticStartupCameraPending=false;root.nauticStartupStage('cameras','released');startupLog('CAMERAS');html.classList.remove('nautic-startup-cameras');setTimeout(()=>{try{root.nauticDashboardResume?.();}catch(e){console.warn('Caméras :',e);}},0);};
 const preload=()=>{if(preloaded)return;preloaded=true;startupLog('CHART_BEGIN');root.NauticStartupDiagnostics?.begin('chart');root.nauticStartupPending=false;try{if(root.nauticPrepareStartupMap)root.nauticPrepareStartupMap();else root.nauticApplyNavigation?.();}catch(e){console.warn('Carte :',e);root.nauticStartupChartState?.('failed');}waitForChart();};
 function render(){
  if(!visible)return;
  intro.classList.toggle('nautic-welcome-waiting',!holding);
  mapLabel.textContent=tr('Carte');share.title=tr('Partager l’application');share.querySelector('span').textContent=share.title;share.setAttribute('aria-label',share.title);
  if(!holding&&state==='ready'){
   visible=false;stopAuto();stopWatchdog();root.nauticStartupChartHidden=false;intro.remove();html.classList.remove('nautic-startup','nautic-welcome-only');
   // Paint the chart before starting the deferred camera surface work.
   startupLog('CHART_VISIBLE');root.NauticStartupDiagnostics?.end('welcome');const dispatch=()=>root.dispatchEvent(new Event('nauticstartupmap'));if(root.NauticStartupDiagnostics?.measure)root.NauticStartupDiagnostics.measure('Ensemble des actions à l’affichage',dispatch);else dispatch();setTimeout(releaseCameras,1200);return;
  }
  root.nauticStartupChartHidden=true;
  html.classList.toggle('nautic-welcome-only',state==='none');
  html.classList.toggle('nautic-startup',state!=='none');
  loading.textContent=tr(({failed:'Carte indisponible',ready:'Carte chargée',none:'Carte désactivée',loading:'Chargement de la carte…'})[state]);
  loading.dataset.state=state;
  displayStages();
  gallery.hidden=!holding;
  retry.hidden=holding||state!=='failed';retry.textContent=tr('Réessayer');
  if(!holding&&state==='failed'){root.NauticStartupDiagnostics?.end('chart','indisponible');root.NauticStartupDiagnostics?.finish(false);releaseCameras();}
 }
 function refreshRaces(){root.NauticRace?.renderWelcome?.(races);}
 function returnMap(){
  stopAuto();holding=false;
  try{preload();if(state==='none')root.nauticWelcomeReturnMap?.();}catch(e){console.warn('Carte :',e);state='failed';}
  render();waitForChart();
 }
 root.nauticOpenWelcome=()=>{
  // An explicitly reopened welcome/race gallery stays open until the user chooses.
  stopAuto();stopWatchdog();
  if(visible&&holding){refreshRaces();render();return;}
  visible=true;holding=true;root.nauticStartupChartHidden=true;
  if(!intro.isConnected)wrap.append(intro);
  refreshRaces();render();requestReport();root.dispatchEvent(new Event('nauticwelcomeopen'));
 };
 // A race chosen before a map is loaded releases the cover only when the
 // selected chart is ready. A previously loaded map needs no reload.
 root.nauticWelcomeRaceChosen=()=>{stopAuto();holding=false;try{preload();}catch(e){console.warn('Carte :',e);state='failed';}render();waitForChart();};
 root.nauticStartupChartState=value=>{
  if(!['loading','ready','failed','none'].includes(value))return;
  if(state===value)return;
  if(value==='ready'){root.NauticStartupDiagnostics?.end('chart');root.NauticStartupDiagnostics?.begin('welcome');}
  state=value;
  if(value==='ready'||value==='failed')startupLog(value==='ready'?'CHART_READY':'CHART_FAILED');
  if(value==='none'){stopAuto();stopWatchdog();if(!visible){root.nauticOpenWelcome();return;}holding=true;}
  if(value==='ready'||value==='failed'){stopWatchdog();completeAuto();}
  render();waitForChart();
 };
 root.nauticAcknowledgeResume=()=>{html.classList.remove('nautic-resume-attention');html.classList.add('nautic-resume-acknowledged');};
 root.nauticReleaseStartup=()=>{if(visible)returnMap();else{preload();releaseCameras();}};
 mapButton.onclick=returnMap;
 // Keep the welcome accessible while a race is selected, or until a
 // navigation control explicitly requests the chart.
 root.addEventListener('nautic-language-change',()=>{render();if(visible&&holding){refreshRaces();drawReport();}});
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',preload,{once:true});else preload();
 refreshRaces();render();requestReport();
})();
