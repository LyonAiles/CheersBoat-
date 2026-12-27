/* Preload the chart behind the welcome cover; it is not shown until its initial
 * viewport is ready. GPS and safety services are never paused. */
(()=>{
 const root=window,doc=document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 root.nauticStartupPending=true;root.nauticStartupCameraPending=true;root.nauticStartupChartHidden=true;
 doc.documentElement.classList.add('nautic-startup','nautic-startup-cameras','nautic-resume-attention');
 const intro=doc.createElement('div');intro.id='nauticStartupIntro';intro.innerHTML='<strong><span aria-hidden="true">⚓</span> CheersBoat</strong><small>Navigation · AIS · Sondeur · Caméras</small>';wrap.append(intro);
 const race=doc.createElement('button');race.id='nauticRaceOpen';race.type='button';race.textContent='Régate';race.onclick=()=>root.nauticChooseRace?root.nauticChooseRace():root.nauticOpenRace?.();intro.append(race);
 const loading=doc.createElement('small');loading.id='nauticStartupLoading';loading.hidden=true;loading.setAttribute('role','status');intro.append(loading);
 let timer=0,preloaded=false,delayed=false,state='loading',finished=false;
 const tr=value=>root.NauticCatalog?.uiText(value)||value;
 const render=()=>{
  if(state==='ready'){
   if(finished)return;
   finished=true;clearTimeout(timer);root.nauticStartupChartHidden=false;intro.remove();doc.documentElement.classList.remove('nautic-startup','nautic-welcome-only');
   root.dispatchEvent(new Event('nauticstartupmap'));return;
  }
  if(state==='none'){
   finished=false;clearTimeout(timer);root.nauticStartupChartHidden=true;
   if(!intro.isConnected)wrap.append(intro);
   root.NauticRace?.decorateButton?.(race);
   doc.documentElement.classList.remove('nautic-startup');doc.documentElement.classList.add('nautic-welcome-only');
   loading.hidden=true;return;
  }
  if(finished)return;
  doc.documentElement.classList.remove('nautic-welcome-only');doc.documentElement.classList.add('nautic-startup');
  loading.textContent=tr(state==='failed'?'Carte indisponible':'Chargement de la carte…');
  loading.hidden=!delayed&&state!=='failed';
 };
 const preload=()=>{
  if(preloaded)return;preloaded=true;root.nauticStartupPending=false;
  // No synthetic navigation click: the 1045 stays highlighted until the user clicks it.
  if(root.nauticPrepareStartupMap)root.nauticPrepareStartupMap();
  else root.nauticApplyNavigation?.();
 };
 root.nauticStartupChartState=value=>{if(!['loading','ready','failed','none'].includes(value)||finished&&value!=='none')return;
  if(state==='none'&&value==='loading'){delayed=false;clearTimeout(timer);timer=setTimeout(()=>{delayed=true;render();},15000);}
  state=value;render();};
 const releaseCameras=()=>{
  if(!root.nauticStartupCameraPending)return;
  root.nauticStartupCameraPending=false;doc.documentElement.classList.remove('nautic-startup-cameras');root.nauticDashboardResume?.();
 };
 root.nauticAcknowledgeResume=()=>{
  doc.documentElement.classList.remove('nautic-resume-attention');
  doc.documentElement.classList.add('nautic-resume-acknowledged');
 };
 root.nauticReleaseStartup=()=>{preload();releaseCameras();};
 const human=e=>{if(!e.isTrusted||e.target?.closest?.('#nauticRaceOpen,#nauticRaceDialog'))return;root.nauticReleaseStartup();doc.removeEventListener('click',human,true);doc.removeEventListener('keydown',human,true);};
 doc.addEventListener('click',human,true);doc.addEventListener('keydown',human,true);
 root.addEventListener('nautic-language-change',render);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',preload,{once:true});else preload();
 if(!finished&&state!=='none')timer=setTimeout(()=>{delayed=true;preload();render();},15000);
})();
