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
 const gallery=doc.createElement('div');gallery.className='nautic-welcome-gallery';
 const choices=doc.createElement('div');choices.className='nautic-welcome-choices';gallery.append(choices);intro.append(gallery);
 const mapButton=doc.createElement('button');mapButton.id='nauticWelcomeMap';mapButton.type='button';mapButton.className='nautic-welcome-race';
 const mapImage=doc.createElement('span');mapImage.className='nautic-welcome-race-mark';mapImage.textContent='🌍';mapImage.setAttribute('aria-hidden','true');
 const mapLabel=doc.createElement('span');mapLabel.className='nautic-welcome-race-label';mapLabel.textContent='Carte';mapButton.append(mapImage,mapLabel);choices.append(mapButton);
 const races=doc.createElement('div');races.id='nauticWelcomeRaces';races.setAttribute('aria-label','Régates');choices.append(races);
 const tidal=doc.createElement('div');tidal.id='nauticWelcomeTide';tidal.hidden=true;tidal.innerHTML='<div class="nautic-welcome-tide-track"><span class="nautic-welcome-tide-bubble"></span><span class="nautic-welcome-tide-label"></span></div>';intro.append(tidal);
 const loading=doc.createElement('small');loading.id='nauticStartupLoading';loading.hidden=true;loading.setAttribute('role','status');intro.append(loading);const progress=doc.createElement('progress');progress.id='nauticWelcomeProgress';progress.max=1;progress.setAttribute('aria-label','Chargement de la carte');intro.append(progress);wrap.append(intro);
 const retry=doc.createElement('button');retry.id='nauticWelcomeRetry';retry.type='button';retry.hidden=true;intro.append(retry);
 let timer=0,watchdog=0,recoveryTimer=0,retries=0,preloaded=false,state='loading',holding=true,visible=true,holdStarted=Date.now(),frame=0;
 const stopWatchdog=()=>{clearTimeout(watchdog);watchdog=0;};
 const stopRecovery=()=>{clearTimeout(recoveryTimer);recoveryTimer=0;};
 function waitForChart(){
  if(!visible||holding||state==='ready'||state==='failed'||watchdog)return;
  watchdog=setTimeout(()=>{watchdog=0;if(!visible||holding||state==='ready')return;state='failed';render();recover();},30000);
 }
 function retryChart(){
  stopWatchdog();stopRecovery();state='loading';render();
  try{root.nauticRetryStartupMap?.();}catch(e){console.warn('Carte :',e);state='failed';render();}waitForChart();
 }
 function recover(){
  if(!visible||holding||state!=='failed'||retries>0||recoveryTimer)return;stopWatchdog();
  recoveryTimer=setTimeout(()=>{recoveryTimer=0;if(visible&&!holding&&state==='failed'){retries++;retryChart();}},1000);
 }
 retry.onclick=()=>{retries=1;retryChart();};
 const tr=value=>root.NauticCatalog?.uiText(value)||value;
 const releaseCameras=()=>{if(!root.nauticStartupCameraPending)return;root.nauticStartupCameraPending=false;html.classList.remove('nautic-startup-cameras');root.nauticDashboardResume?.();};
 const preload=()=>{if(preloaded)return;preloaded=true;root.nauticStartupPending=false;try{if(root.nauticPrepareStartupMap)root.nauticPrepareStartupMap();else root.nauticApplyNavigation?.();}catch(e){console.warn('Carte :',e);root.nauticStartupChartState?.('failed');}};
 function render(){
  if(!visible)return;
  intro.classList.toggle('nautic-welcome-waiting',!holding);
  mapLabel.textContent=tr('Carte');share.title=tr('Partager l’application');share.querySelector('span').textContent=share.title;share.setAttribute('aria-label',share.title);
  if(!holding&&state==='ready'){
   visible=false;clearTimeout(timer);stopWatchdog();stopRecovery();root.nauticStartupChartHidden=false;intro.remove();html.classList.remove('nautic-startup','nautic-welcome-only');
   root.dispatchEvent(new Event('nauticstartupmap'));return;
  }
  root.nauticStartupChartHidden=true;
  html.classList.toggle('nautic-welcome-only',state==='none');
  html.classList.toggle('nautic-startup',state!=='none');
  loading.textContent=tr(state==='failed'?'Carte indisponible':'Chargement de la carte…');
  loading.hidden=holding&&state!=='failed';
  retry.hidden=holding||state!=='failed';retry.textContent=tr('Réessayer');
  progress.hidden=state==='none'||state==='failed';
  if(holding){progress.value=Math.min(.99,Math.max(0,(Date.now()-holdStarted)/15000));progress.setAttribute('aria-label',tr('Présentation de la carte'));}
  else{progress.removeAttribute('value');progress.setAttribute('aria-label',tr('Chargement de la carte…'));}
 }
 function refreshRaces(){root.NauticRace?.renderWelcome?.(races);}
 function returnMap(){
  clearTimeout(timer);holding=false;
  try{preload();if(state==='none')root.nauticWelcomeReturnMap?.();}catch(e){console.warn('Carte :',e);state='failed';}
  try{releaseCameras();}catch(e){console.warn('Caméras :',e);}
  render();waitForChart();recover();
 }
 function expire(){if(!visible||!holding)return;if(doc.getElementById('app')?.classList.contains('nautic-sav-reveal')){arm();return;}returnMap();}
 function animate(){frame=0;if(!visible||!holding)return;const elapsed=Date.now()-holdStarted;if(elapsed>=15000){expire();return;}progress.value=Math.min(.99,Math.max(0,elapsed/15000));frame=root.requestAnimationFrame(animate);}
 function arm(){clearTimeout(timer);holdStarted=Date.now();if(frame)root.cancelAnimationFrame(frame);frame=0;timer=setTimeout(expire,15000);render();animate();}
 root.nauticOpenWelcome=()=>{
  if(visible&&holding){arm();refreshRaces();return;}
  visible=true;holding=true;retries=0;stopWatchdog();stopRecovery();root.nauticStartupChartHidden=true;
  if(!intro.isConnected)wrap.append(intro);
  refreshRaces();render();root.dispatchEvent(new Event('nauticwelcomeopen'));arm();
 };
 // A race chosen before a map is loaded releases the cover only when the
 // selected chart is ready. A previously loaded map needs no reload.
 root.nauticWelcomeRaceChosen=()=>{clearTimeout(timer);holding=false;try{preload();}catch(e){console.warn('Carte :',e);state='failed';}try{releaseCameras();}catch(e){console.warn('Caméras :',e);}render();waitForChart();recover();};
 root.nauticStartupChartState=value=>{
  if(!['loading','ready','failed','none'].includes(value))return;
  state=value;
  if(value==='none'&&!visible){root.nauticOpenWelcome();return;}
  render();if(value==='failed'){stopWatchdog();recover();}else{stopRecovery();waitForChart();}
 };
 root.nauticAcknowledgeResume=()=>{html.classList.remove('nautic-resume-attention');html.classList.add('nautic-resume-acknowledged');};
 root.nauticReleaseStartup=()=>{if(visible)returnMap();else{preload();releaseCameras();}};
 mapButton.onclick=returnMap;
 // Keep the welcome accessible while a race is selected, or until a
 // navigation control explicitly requests the chart.
 const human=e=>{if(!e.isTrusted||e.target?.closest?.('#nauticStartupIntro,#mapRaceRecenter,#nauticSavHelp,.nautic-sav-layer'))return;root.nauticReleaseStartup();};
 doc.addEventListener('click',human,true);doc.addEventListener('keydown',human,true);
 root.addEventListener('nautic-language-change',()=>{render();if(visible&&holding)refreshRaces();});
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',preload,{once:true});else preload();
 refreshRaces();arm();
})();
