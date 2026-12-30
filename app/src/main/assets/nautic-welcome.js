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
 const loading=doc.createElement('small');loading.id='nauticStartupLoading';loading.hidden=true;loading.setAttribute('role','status');intro.append(loading);wrap.append(intro);
 const retry=doc.createElement('button');retry.id='nauticWelcomeRetry';retry.type='button';retry.hidden=true;intro.append(retry);
 let timer=0,watchdog=0,recoveryTimer=0,retries=0,preloaded=false,state='loading',holding=true,visible=true;
 const startupLog=phase=>{try{root.NauticAndroid?.logOperation?.(0,'STARTUP',phase+' '+Math.round(performance.now())+'ms');}catch(_){}};
 startupLog('WELCOME');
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
 const releaseCameras=()=>{if(!root.nauticStartupCameraPending)return;root.nauticStartupCameraPending=false;startupLog('CAMERAS');html.classList.remove('nautic-startup-cameras');setTimeout(()=>{try{root.nauticDashboardResume?.();}catch(e){console.warn('Caméras :',e);}},0);};
 const preload=()=>{if(preloaded)return;preloaded=true;startupLog('CHART_BEGIN');root.nauticStartupPending=false;try{if(root.nauticPrepareStartupMap)root.nauticPrepareStartupMap();else root.nauticApplyNavigation?.();}catch(e){console.warn('Carte :',e);root.nauticStartupChartState?.('failed');}};
 function render(){
  if(!visible)return;
  intro.classList.toggle('nautic-welcome-waiting',!holding);
  mapLabel.textContent=tr('Carte');share.title=tr('Partager l’application');share.querySelector('span').textContent=share.title;share.setAttribute('aria-label',share.title);
  if(!holding&&state==='ready'){
   visible=false;clearTimeout(timer);stopWatchdog();stopRecovery();root.nauticStartupChartHidden=false;intro.remove();html.classList.remove('nautic-startup','nautic-welcome-only');
   // Paint the chart before starting the deferred camera surface work.
   startupLog('CHART_VISIBLE');root.dispatchEvent(new Event('nauticstartupmap'));setTimeout(releaseCameras,1200);return;
  }
  root.nauticStartupChartHidden=true;
  html.classList.toggle('nautic-welcome-only',state==='none');
  html.classList.toggle('nautic-startup',state!=='none');
  loading.textContent=tr(state==='failed'?'Carte indisponible':'Chargement de la carte…');
  loading.hidden=holding&&state!=='failed';
  retry.hidden=holding||state!=='failed';retry.textContent=tr('Réessayer');
  if(!holding&&state==='failed'&&retries>0)releaseCameras();
 }
 function refreshRaces(){root.NauticRace?.renderWelcome?.(races);}
 function returnMap(){
  clearTimeout(timer);holding=false;
  try{preload();if(state==='none')root.nauticWelcomeReturnMap?.();}catch(e){console.warn('Carte :',e);state='failed';}
  render();waitForChart();recover();
 }
 function expire(){if(!visible||!holding)return;if(doc.getElementById('app')?.classList.contains('nautic-sav-reveal')){arm();return;}returnMap();}
 // Single timer: no animated progress loop or synchronous camera startup on the transition.
 function arm(){clearTimeout(timer);timer=setTimeout(expire,15000);render();}
 root.nauticOpenWelcome=()=>{
  if(visible&&holding){arm();refreshRaces();return;}
  visible=true;holding=true;retries=0;stopWatchdog();stopRecovery();root.nauticStartupChartHidden=true;
  if(!intro.isConnected)wrap.append(intro);
  refreshRaces();render();root.dispatchEvent(new Event('nauticwelcomeopen'));arm();
 };
 // A race chosen before a map is loaded releases the cover only when the
 // selected chart is ready. A previously loaded map needs no reload.
 root.nauticWelcomeRaceChosen=()=>{clearTimeout(timer);holding=false;try{preload();}catch(e){console.warn('Carte :',e);state='failed';}render();waitForChart();recover();};
 root.nauticStartupChartState=value=>{
  if(!['loading','ready','failed','none'].includes(value))return;
  if(state===value)return;
  state=value;
  if(value==='ready'||value==='failed')startupLog(value==='ready'?'CHART_READY':'CHART_FAILED');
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
