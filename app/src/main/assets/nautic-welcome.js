/* Preload the chart behind the welcome cover. GPS and safety services
 * never pause, including when the welcome is reopened from the chart. */
(()=>{
 const root=window,doc=document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 root.nauticStartupPending=true;root.nauticStartupCameraPending=true;root.nauticStartupChartHidden=true;
 const html=doc.documentElement;
 html.classList.add('nautic-startup','nautic-startup-cameras','nautic-resume-attention');
 const intro=doc.createElement('div');intro.id='nauticStartupIntro';
 intro.innerHTML='<strong><span aria-hidden="true">⚓</span> CheersBoat</strong><small>Navigation · AIS · Sondeur · Caméras</small>';
 const races=doc.createElement('div');races.id='nauticWelcomeRaces';races.setAttribute('aria-label','Régates');intro.append(races);
 const mapButton=doc.createElement('button');mapButton.id='nauticWelcomeMap';mapButton.type='button';mapButton.textContent='Carte';intro.append(mapButton);
 const loading=doc.createElement('small');loading.id='nauticStartupLoading';loading.hidden=true;loading.setAttribute('role','status');intro.append(loading);wrap.append(intro);
 let timer=0,preloaded=false,state='loading',holding=true,visible=true;
 const tr=value=>root.NauticCatalog?.uiText(value)||value;
 const releaseCameras=()=>{if(!root.nauticStartupCameraPending)return;root.nauticStartupCameraPending=false;html.classList.remove('nautic-startup-cameras');root.nauticDashboardResume?.();};
 const preload=()=>{if(preloaded)return;preloaded=true;root.nauticStartupPending=false;if(root.nauticPrepareStartupMap)root.nauticPrepareStartupMap();else root.nauticApplyNavigation?.();};
 function render(){
  if(!visible)return;
  intro.classList.toggle('nautic-welcome-waiting',!holding);
  mapButton.textContent=tr('Carte');
  if(!holding&&state==='ready'){
   visible=false;clearTimeout(timer);root.nauticStartupChartHidden=false;intro.remove();html.classList.remove('nautic-startup','nautic-welcome-only');
   root.dispatchEvent(new Event('nauticstartupmap'));return;
  }
  root.nauticStartupChartHidden=true;
  html.classList.toggle('nautic-welcome-only',state==='none');
  html.classList.toggle('nautic-startup',state!=='none');
  loading.textContent=tr(state==='failed'?'Carte indisponible':'Chargement de la carte…');
  loading.hidden=holding&&state!=='failed';
 }
 function refreshRaces(){root.NauticRace?.renderWelcome?.(races);}
 function returnMap(){
  clearTimeout(timer);holding=false;preload();releaseCameras();
  if(state==='none')root.nauticWelcomeReturnMap?.();
  render();
 }
 function arm(){clearTimeout(timer);timer=setTimeout(returnMap,15000);}
 root.nauticOpenWelcome=()=>{
  if(visible&&holding){arm();refreshRaces();return;}
  visible=true;holding=true;root.nauticStartupChartHidden=true;
  if(!intro.isConnected)wrap.append(intro);
  refreshRaces();render();arm();
 };
 // A race chosen before a map is loaded releases the cover only when the
 // selected chart is ready. A previously loaded map needs no reload.
 root.nauticWelcomeRaceChosen=()=>{clearTimeout(timer);holding=false;preload();releaseCameras();render();};
 root.nauticStartupChartState=value=>{
  if(!['loading','ready','failed','none'].includes(value))return;
  state=value;
  if(value==='none'&&!visible){root.nauticOpenWelcome();return;}
  render();
 };
 root.nauticAcknowledgeResume=()=>{html.classList.remove('nautic-resume-attention');html.classList.add('nautic-resume-acknowledged');};
 root.nauticReleaseStartup=()=>{preload();releaseCameras();if(visible)returnMap();};
 mapButton.onclick=returnMap;
 // Keep the welcome accessible while a race is selected, or until a
 // navigation control explicitly requests the chart.
 const human=e=>{if(!e.isTrusted||e.target?.closest?.('#nauticStartupIntro,#mapRaceRecenter'))return;root.nauticReleaseStartup();};
 doc.addEventListener('click',human,true);doc.addEventListener('keydown',human,true);
 root.addEventListener('nautic-language-change',()=>{render();if(visible&&holding)refreshRaces();});
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',preload,{once:true});else preload();
 refreshRaces();arm();
})();
