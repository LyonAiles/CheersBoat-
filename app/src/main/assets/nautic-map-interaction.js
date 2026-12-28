/* Pause dashboard work, not map gesture processing or camera event surveillance. */
(()=>{
 const root=window,bridge=root.NauticAndroid;let releaseTimer=null,watchdog=null,pointers=new Set(),waiters=[];
 Object.defineProperty(root,'nauticMapPointerCount',{configurable:true,get:()=>pointers.size});
 root.nauticMapInteracting=false;root.nauticQuietMode=false;root.nauticFlightPriority=false;
 // A programmed flight does not defer GPS fixes or stop recordings.
 let flightRelease=0,flightWatchdog=0,sliderTimer=0,sessionSpeed=null,speedControl=null;
 root.nauticFlightSpeed=()=>sessionSpeed;
 function showFlightSpeed(active){
  const wrap=document.getElementById('mapWrap');if(!wrap)return;
  const outside=document.querySelector('#app .gauges')||wrap.parentElement;if(!outside)return;
  if(!speedControl){
   const box=document.createElement('label');box.id='nauticFlightSpeed';box.hidden=true;
   const title=document.createElement('span'),range=document.createElement('input');title.textContent='Vitesse animation';range.type='range';range.min='0.3';range.max='1.2';range.step='0.05';range.setAttribute('aria-label','Vitesse animation');
   range.addEventListener('input',()=>{sessionSpeed=Number(range.value);title.textContent='Vitesse animation · '+Math.round(sessionSpeed/.6*100)+' %';});
   range.addEventListener('pointerdown',()=>clearTimeout(sliderTimer));range.addEventListener('pointerup',()=>{if(!root.nauticFlightPriority)sliderTimer=setTimeout(()=>{box.hidden=true;},5000);});
   box.append(title,range);outside.append(box);outside.classList.add('nautic-flight-speed-host');speedControl={box,title,range};
  }
  clearTimeout(sliderTimer);const {box,title,range}=speedControl;
  const value=sessionSpeed??Math.max(.3,Math.min(1.2,Number(root.nauticAnimationSpeed?.())||.6));range.value=String(value);title.textContent='Vitesse animation · '+Math.round(value/.6*100)+' %';
  if(active)box.hidden=false;else sliderTimer=setTimeout(()=>{box.hidden=true;},5000);
 }
 function flightState(value){
  if(root.nauticFlightPriority===value)return;
  root.nauticFlightPriority=value;document.documentElement.classList.toggle('nautic-flight-priority',value);
  try{bridge?.animationPriority?.(value);}catch(_){}
  showFlightSpeed(value);root.dispatchEvent(new Event('nauticflightpriority'));
  if(!value)root.nauticDashboardResume?.();
 }
 root.nauticInterruptFlightForAlert=()=>{if(!root.nauticFlightPriority)return;root.nauticCancelCameraFlight?.();clearTimeout(flightRelease);clearTimeout(flightWatchdog);flightState(false);};
 root.nauticSetFlightPriority=value=>{
  clearTimeout(flightRelease);clearTimeout(flightWatchdog);
  if(value){flightState(true);flightWatchdog=setTimeout(()=>flightState(false),60000);}
  else if(root.nauticFlightPriority)flightRelease=setTimeout(()=>flightState(false),650);
 };
 // All camera moves (drag, city search, route overview) use the same free-pan flag.
 // Boat weather remains valid for the boat, never for a remotely explored location.
 let freePan=false;
 Object.defineProperty(root,'nauticMapFreePan',{configurable:true,
  get:()=>freePan,
  set:value=>{freePan=!!value;document.documentElement.classList.toggle('nautic-map-exploring',freePan);}
 });
 root.nauticMapFreePan=false;
 root.nauticDataUpdating=false;
 root.nauticSetDataUpdating=value=>{
  root.nauticDataUpdating=!!value;
  try{bridge?.mapInteraction?.(root.nauticDataUpdating||root.nauticQuietMode||root.nauticMapInteracting);}catch(_){}
  root.dispatchEvent(new Event('nauticdatapriority'));
  if(!root.nauticDataUpdating)root.nauticDashboardResume?.();
 };
 root.nauticEvery=(callback,delay,priority=false,flightSafe=false)=>setInterval(()=>{if(!root.nauticDataUpdating&&!root.nauticMapInteracting&&(!root.nauticQuietMode||priority)&&(!root.nauticFlightPriority||flightSafe))callback();},delay);
 root.nauticMapIdle=()=>root.nauticMapInteracting?new Promise(resolve=>waiters.push(resolve)):Promise.resolve();
 function finish(){clearTimeout(releaseTimer);clearTimeout(watchdog);pointers.clear();if(!root.nauticMapInteracting)return;root.nauticMapInteracting=false;try{bridge?.mapInteraction?.(root.nauticDataUpdating||root.nauticQuietMode);}catch(_){}for(const done of waiters.splice(0))done();if(root.nauticDeferredPosition){const p=root.nauticDeferredPosition;root.nauticDeferredPosition=null;onPos(p);}if(!root.nauticQuietMode)root.nauticDashboardResume?.();root.dispatchEvent(new Event('nauticmapidle'));}
 function begin(){clearTimeout(releaseTimer);clearTimeout(watchdog);if(!root.nauticMapInteracting){root.nauticMapInteracting=true;try{bridge?.mapInteraction?.(true);}catch(_){}root.dispatchEvent(new Event('nauticmapbusy'));}watchdog=setTimeout(finish,30000);}
 function end(){if(!pointers.size){clearTimeout(releaseTimer);releaseTimer=setTimeout(finish,650);}}
 function bind(){const el=document.getElementById('mapWrap');if(!el)return;
  el.addEventListener('pointerdown',e=>{if(e.target.closest?.('#nauticMapToolbar,.sondeur-tools,button,input,select,textarea,a,label,summary,[role="button"]:not(.map-camera-view)'))return;pointers.add(e.pointerId);begin();},{capture:true,passive:true});
  root.addEventListener('pointerup',e=>{pointers.delete(e.pointerId);end();},{capture:true,passive:true});root.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);end();},{capture:true,passive:true});
  el.addEventListener('pointermove',()=>{if(pointers.size)begin();},{passive:true});el.addEventListener('wheel',()=>{begin();end();},{capture:true,passive:true});
  root.addEventListener('blur',finish);document.addEventListener('visibilitychange',()=>{if(document.hidden){finish();clearTimeout(flightRelease);clearTimeout(flightWatchdog);flightState(false);}});
 }
 root.nauticResumeMapFollow=()=>{root.nauticMapFreePan=false;root.dispatchEvent(new Event('nauticmapfollow'));};
 root.nauticSetQuietMode=value=>{root.nauticQuietMode=!!value;try{bridge?.mapInteraction?.(root.nauticDataUpdating||root.nauticQuietMode||root.nauticMapInteracting);}catch(_){}if(!root.nauticQuietMode&&!root.nauticMapInteracting)root.nauticDashboardResume?.();root.dispatchEvent(new Event('nauticquietchange'));};
 root.nauticEndMapInteraction=finish;bind();
})();
