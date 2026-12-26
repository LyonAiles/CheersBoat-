/* One welcome screen per document launch. GPS and safety services are not paused. */
(()=>{
 const root=window,doc=document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 root.nauticStartupPending=true;root.nauticStartupCameraPending=true;
 doc.documentElement.classList.add('nautic-startup','nautic-startup-cameras');
 const intro=doc.createElement('div');intro.id='nauticStartupIntro';intro.innerHTML='<strong><span aria-hidden="true">⚓</span> CheersBoat</strong><small>Navigation · AIS · Sondeur · Caméras</small>';intro.setAttribute('aria-hidden','true');wrap.append(intro);
 let timer=0,expired=false;
 const releaseMap=automatic=>{
  if(!root.nauticStartupPending)return;
  root.nauticStartupPending=false;clearTimeout(timer);doc.documentElement.classList.remove('nautic-startup');intro.remove();
  // Resume the selected engine. If it was disabled, the automatic welcome
  // timeout uses the ordinary 1045 navigation recovery instead.
  root.nauticApplyNavigation?.();
  if(automatic&&root.nauticVectorStatus?.()?.engine==='none'){root.nauticStartupAutomatic=true;try{root.nauticResumeNavigation?.();}finally{root.nauticStartupAutomatic=false;}}
  root.dispatchEvent(new Event('nauticstartupmap'));
 };
 const releaseCameras=()=>{
  if(!root.nauticStartupCameraPending)return;
  root.nauticStartupCameraPending=false;doc.documentElement.classList.remove('nautic-startup-cameras');root.nauticDashboardResume?.();
 };
 root.nauticReleaseStartup=()=>{releaseMap(false);if(!root.nauticStartupAutomatic)releaseCameras();};
 const human=e=>{if(!e.isTrusted)return;root.nauticReleaseStartup();doc.removeEventListener('click',human,true);doc.removeEventListener('keydown',human,true);};
 doc.addEventListener('click',human,true);doc.addEventListener('keydown',human,true);
 timer=setTimeout(()=>{expired=true;if(!doc.hidden)releaseMap(true);},30000);
 doc.addEventListener('visibilitychange',()=>{if(expired&&!doc.hidden)releaseMap(true);});
})();
