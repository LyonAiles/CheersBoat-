/* Preload the chart behind the welcome cover; it is not shown until its initial
 * viewport is ready. GPS and safety services are never paused. */
(()=>{
 const root=window,doc=document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 root.nauticStartupPending=true;root.nauticStartupCameraPending=true;root.nauticStartupChartHidden=true;
 doc.documentElement.classList.add('nautic-startup','nautic-startup-cameras','nautic-resume-attention');
 const intro=doc.createElement('div');intro.id='nauticStartupIntro';intro.innerHTML='<strong><span aria-hidden="true">⚓</span> CheersBoat</strong><small>Navigation · AIS · Sondeur · Caméras</small>';wrap.append(intro);
 const loading=doc.createElement('small');loading.id='nauticStartupLoading';loading.hidden=true;loading.setAttribute('role','status');intro.append(loading);
 let timer=0,preloaded=false,delayed=false,state='loading',finished=false;
 const tr=value=>root.NauticCatalog?.uiText(value)||value;
 const render=()=>{
  if(finished)return;
  if(state==='ready'||state==='none'){
   finished=true;clearTimeout(timer);root.nauticStartupChartHidden=false;intro.remove();doc.documentElement.classList.remove('nautic-startup');
   root.dispatchEvent(new Event('nauticstartupmap'));return;
  }
  loading.textContent=tr(state==='failed'?'Carte indisponible':'Chargement de la carte…');
  loading.hidden=!delayed&&state!=='failed';
 };
 const preload=()=>{
  if(preloaded)return;preloaded=true;root.nauticStartupPending=false;
  // No synthetic navigation click: the 1045 stays highlighted until the user clicks it.
  if(root.nauticPrepareStartupMap)root.nauticPrepareStartupMap();
  else root.nauticApplyNavigation?.();
 };
 root.nauticStartupChartState=value=>{if(finished||!['loading','ready','failed','none'].includes(value))return;state=value;render();};
 const releaseCameras=()=>{
  if(!root.nauticStartupCameraPending)return;
  root.nauticStartupCameraPending=false;doc.documentElement.classList.remove('nautic-startup-cameras');root.nauticDashboardResume?.();
 };
 root.nauticAcknowledgeResume=()=>{
  doc.documentElement.classList.remove('nautic-resume-attention');
  doc.documentElement.classList.add('nautic-resume-acknowledged');
 };
 root.nauticReleaseStartup=()=>{preload();releaseCameras();};
 const human=e=>{if(!e.isTrusted)return;root.nauticReleaseStartup();doc.removeEventListener('click',human,true);doc.removeEventListener('keydown',human,true);};
 doc.addEventListener('click',human,true);doc.addEventListener('keydown',human,true);
 root.addEventListener('nautic-language-change',render);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',preload,{once:true});else preload();
 if(!finished)timer=setTimeout(()=>{delayed=true;preload();render();},15000);
})();
