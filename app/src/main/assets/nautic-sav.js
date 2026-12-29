/* A number is a stable function identifier. Feedback is an explicit action, never telemetry. */
(function(root){
 // The object catalogue is the single source of names, help and navigation.
 // Never copy input values, live GPS, camera URLs, vessel names or notes into a report implicitly.
 function describe(id){return root.NauticCatalog?.text(id,'help')||String(id||'Fonction CheersBoat');}
 const doc=root.document;
 let active=false,capturePending=false,layer=null,lines=null,entries=[],frame=null,lastKey='',context=null,nativeKey='';
 // Identifiers stay in the registry; omit only passive readouts and redundant wrappers
 // from the help overlay. Keep the primary 35 (phone), 40 (chart) and the actual sonar controls.
 const omitted=new Set(['dialogClose','clock','clockDate','batteryIndicator','nauticVersion','resourceLoad','resourceWarning','nauticHeaderControls','nauticSondeur','nauticVectorMap','dashboardPhone']);
 const decorativeBlocks=new Set(['clockDate','batteryIndicator','nauticVersion','resourceLoad','resourceWarning','nauticHeaderControls','nauticSondeur','nauticVectorMap']);
 const headerAnchors=new Set(['nauticSettingsButton','nauticExitButton']);
 const sonarAnchors=new Set(['sondeurReplay','sondeurDepth','sondeurTemperature','sondeurToggle','sondeurOptions','sondeurPlay']);
 const labelAnchors=new Set(['nauticDestination','mapGps','aisTrafficStatus','windWidget','nauticMapScale','nauticTidalStatus']);
 const chartToolbarTarget=node=>['aisTakeoff','aisLanding80','mapFlatten','mapRotate360'].includes(node?.id)||!!node?.closest('#nauticMapLowerToolbar>button')||!!node?.closest('.nautic-chart-toolbar')&&!!node.closest('.chart-toolbar-slot,.sondeur-tools');
 const chartCovered=new Set(['windWidget','mapGps','mapRecenter','mapRaceRecenter','mapZoomIn','mapZoomOut','nauticMapScale','nauticWeatherSky','aisTrafficStatus','nauticTidalStatus','nauticWaterwayStatus','nauticDestinationStatus','nauticAccessibleStatus','nauticSignButton']);
 const languageFlags=new Set(['nauticLanguageFrench','nauticLanguageEnglish','nauticLanguageDutch','nauticLanguageItalian','nauticLanguageSpanish','nauticLanguageGerman','nauticLanguageFlags']);
 const cameraSurfaceControls=new Set(['mapCameraPreview','mapCameraPort','mapCameraStarboard','mapCameraCaptureMenu','mapCameraQuality','mapCameraMedallionToggle','mapCameraAxis']);
 const mapAnchors=new Set(['mapRecenter','mapRaceRecenter','mapLayers','mapShops','mapZoomIn','mapZoomOut','compass']);
 let helpButton=null;
 function syncHelp(){
  for(const button of [helpButton,...doc.querySelectorAll('.nautic-sav-dialog-help')].filter(Boolean)){
   button.setAttribute('aria-pressed',String(active));button.title=active?'Masquer les numéros SAV':'Afficher les numéros SAV';button.setAttribute('aria-label',button.title);
  }
 }
 const currentDialog=()=>[...doc.querySelectorAll('dialog[open]')].pop()||null;
 function ensureDialogHelp(dialog){
  if(!dialog)return;
  // A local ? is available even with SAV off, including settings sections
  // that are currently folded. No help button for an unnumbered message.
  const registered=id=>id&&!omitted.has(id)&&(Number.isInteger(root.NauticObjectNumbers?.[id])||entries.some(e=>e.id===id&&Number.isInteger(e.number)));
  const relevant=registered(dialog.id)||[...dialog.querySelectorAll('[id]')].some(n=>registered(n.id));
  let button=dialog.querySelector('.nautic-sav-dialog-help');
  if(!relevant){if(button)button.hidden=true;return;}
  if(button){button.hidden=false;return;}
  let header=dialog.querySelector(':scope > .dialogTop');
  if(!header){
   header=doc.createElement('div');header.className='dialogTop nautic-sav-dialog-heading';
   const title=dialog.querySelector(':scope > h2,:scope > h3,:scope > header');
   dialog.prepend(header);if(title)header.append(title);
  }
  header.classList.add('nautic-sav-dialog-heading');
  button=doc.createElement('button');button.type='button';button.className='nautic-sav-dialog-help';button.textContent='?';
  button.onclick=e=>{e.preventDefault();e.stopPropagation();active?hide():show();};
  const close=header.querySelector('#dialogClose,button[aria-label*="Fermer"]');
  header.insertBefore(button,close||null);syncHelp();
 }
 function installHelp(){
  const controls=doc.getElementById('nauticHeaderControls'),settings=doc.getElementById('nauticSettingsButton');
  if(!controls||!settings||settings.parentElement!==controls)return;
  helpButton=doc.createElement('button');helpButton.id='nauticSavHelp';helpButton.type='button';helpButton.textContent='?';
  helpButton.onclick=e=>{e.preventDefault();e.stopPropagation();active?hide():show();};
  controls.insertBefore(helpButton,settings);syncHelp();
 }
 const badges=new Map();
 const selector='button,[role="button"],input:not([type=hidden]),select,textarea,summary,a,[data-object-number]';
 function signalNative(enabled,dashboard){root.NauticAndroid?.setSavSelectionActive?.(enabled,dashboard);}
 function hide(){
  if(!active)return;
  active=false;capturePending=false;doc.getElementById('app')?.classList.remove('nautic-sav-reveal');syncHelp();layer?.remove();layer=null;lines=null;lastKey='';nativeKey='';badges.clear();
  context?.classList.remove('nautic-sav-context');context=null;
  signalNative(false,false);
 }
 function choose(number,id){
  if(!active||capturePending||omitted.has(id))return;
  const description=describe(id),bridge=root.NauticAndroid;
  // Android requests its composed frame while the number is still visible.
  // Its completion (or timeout) calls nauticHideSavNumbers before showing the form.
  if(bridge?.captureSavFeedback){
   try{capturePending=true;bridge.captureSavFeedback(number,id,description);return;}catch(_){capturePending=false;}
  }
  hide(); // Legacy/browser fallback without a capture.
  if(number===54||number===945)root.nauticCloseAISPopups?.();
  if(bridge?.openSavFeedback)bridge.openSavFeedback(number,id,description);
  else root.alert?.('SAV '+number+' — '+description+' : disponible dans CheersBoat Android.');
 }
 const rect=(left,top,right,bottom)=>({left,top,right,bottom,width:right-left,height:bottom-top});
 const overlap=(a,b,g=0)=>a.left<b.right+g&&a.right>b.left-g&&a.top<b.bottom+g&&a.bottom>b.top-g;
 const intersect=(a,b)=>rect(Math.max(a.left,b.left),Math.max(a.top,b.top),Math.min(a.right,b.right),Math.min(a.bottom,b.bottom));
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function screen(){return rect(2,2,root.innerWidth-2,root.innerHeight-2);}
 function visibleRect(n,dialog){
  if(!n?.isConnected||n.closest('[hidden],.nautic-control-hidden,.nautic-sav-layer'))return null;
  const owner=n.closest('dialog');
  if(dialog?owner!==dialog:!!owner)return null;
  let r=intersect(n.getBoundingClientRect(),screen());
  if(r.width<=2||r.height<=2)return null;
  for(let el=n;el&&el!==doc.body;el=el.parentElement){
   const style=root.getComputedStyle(el);
   if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse')return null;
   if(el!==n&&/(auto|scroll|hidden|clip)/.test(style.overflow+' '+style.overflowY+' '+style.overflowX)){
    const c=el.getBoundingClientRect();
    if(c.width&&c.height)r=intersect(r,c);
   }
   if(r.width<=2||r.height<=2)return null;
  }
  return r;
 }
 function gap(a,b){return Math.hypot(Math.max(a.left-b.right,b.left-a.right,0),Math.max(a.top-b.bottom,b.top-a.bottom,0));}
 // The rectangle is the touch target, not merely the yellow visible label.
 function large(entry){
  const n=entry.node,r=entry.r;
  return !!n&&r.width>=54&&r.height>=39&&!n.matches('input,select,textarea,#mapWrap')&&
   n.matches('button,[role="button"],.card,.camCard,.gauge,.map-camera-view');
 }
 function candidates(r,w,h){
  const out=[],seen=new Set(),add=(x,y)=>{
   x=Math.round(x);y=Math.round(y);const k=x+':'+y;
   if(!seen.has(k)){seen.add(k);out.push(rect(x,y,x+w,y+h));}
  };
  const xs=[r.right-w,r.left,(r.left+r.right-w)/2],ys=[r.top,r.bottom-h,(r.top+r.bottom-h)/2];
  for(const d of [1,4,8,14,22,32]){
   for(const x of xs){add(x,r.top-h-d);add(x,r.bottom+d);}
   for(const y of ys){add(r.right+d,y);add(r.left-w-d,y);}
   add(r.right+d,r.top-h-d);add(r.left-w-d,r.bottom+d);
  }
  return out;
 }
 function place(target,blocks,used,bounds){
  const r=target.r,isLarge=large(target);
  const own=blocks.filter(b=>b.node!==target.node&&!b.node?.contains(target.node)&&b.node?.id!=='mapWrap');
  const native=blocks.filter(b=>!b.node);
  const within=p=>p.left>=bounds.left&&p.right<=bounds.right&&p.top>=bounds.top&&p.bottom<=bounds.bottom;
  const clear=p=>within(p)&&!used.some(b=>overlap(p,b,1))&&!native.some(b=>overlap(p,b.r,1));
  const distinct=p=>!overlap(p,r,1)&&!own.some(b=>overlap(p,b.r,1));
  const anchor=(w,h)=>rect(clamp(r.right-w-1,bounds.left,bounds.right-w),clamp(r.top+1,bounds.top,bounds.bottom-h),clamp(r.right-1,bounds.left+w,bounds.right),clamp(r.top+1+h,bounds.top+h,bounds.bottom));
  const near=(p,a)=>Math.hypot(p.left-a.left,p.top-a.top);
  const sizes=[[42,40],[38,36],[34,34],[30,30],[26,26],[22,22],[18,18]];
  // The new compact toolbar owns its buttons: place numbers ON their squares.
  // Never send a number to a neighbouring button just to preserve a free gap.
  if(chartToolbarTarget(target.node)){
   for(const size of [36,32,28,26,24,22,20,18]){
    const w=Math.min(size,r.width-2),h=Math.min(size-2,r.height-2);
    if(w<14||h<14)continue;
    const x=(r.left+r.right-w)/2,y=(r.top+r.bottom-h)/2,p=rect(x,y,x+w,y+h);
    if(clear(p))return p;
   }
   return null;
  }
  // Align compact header controls and the chart rail on their true centreline.
  // Reserve the help button, clock and battery strip before placing any markers.
  if(headerAnchors.has(target.id)||mapAnchors.has(target.id)&&target.node?.closest('#mapWrap')){
   for(const [w,h] of headerAnchors.has(target.id)?[[38,30],[34,26],[30,24],[26,22]]:sizes.slice(0,5)){
    const x=Math.round((r.left+r.right-w)/2),y=Math.round((r.top+r.bottom-h)/2),p=rect(x,y,x+w,y+h);
    if(clear(p)&&!own.some(b=>b.node?.id==='nauticSavHelp'&&overlap(p,b.r,1)))return p;
   }
  }
  // The sonar controls remain independently clickable in SAV mode. Their
  // numbers occupy the intentional gap rather than covering either button.
  if(sonarAnchors.has(target.id)&&target.node?.closest('.sondeur-tools')){
   const bar=target.node.closest('.sondeur-tools').getBoundingClientRect();
   const separate=target.id==='sondeurToggle'||target.id==='sondeurOptions';
   for(const [w,h] of [[32,28],[28,26],[24,24],[20,22]]){
    const y=Math.round((bar.top+bar.bottom-h)/2),cx=(r.left+r.right)/2;
    const offsets=target.id==='sondeurToggle'?[r.right+2]:target.id==='sondeurOptions'?[r.left-w-2]:target.id==='sondeurTemperature'||target.id==='sondeurDepth'?[r.right+2,r.left-w-2,cx-w/2]:[cx-w/2];
    for(const x0 of offsets){const x=Math.round(clamp(x0,bounds.left,bounds.right-w));const p=rect(x,y,x+w,y+h);if(clear(p)&&(!separate||distinct(p)))return p;}
   }
   if(separate){
    for(const [w,h] of sizes){
     const p=candidates(r,w,h).filter(p=>clear(p)&&distinct(p)).sort((p,q)=>gap(p,r)-gap(q,r))[0];
     if(p)return p;
    }
    return null;
   }
  }
  if(labelAnchors.has(target.id)&&target.node?.closest('#mapWrap')){
   for(const [w,h] of [[34,28],[30,26],[26,24],[22,22]]){
    const x=Math.round(target.id==='nauticMapScale'?r.left-w-3:r.right+3),y=Math.round((r.top+r.bottom-h)/2),p=rect(x,y,x+w,y+h);
    if(clear(p)&&distinct(p))return p;
   }
  }
  // The chart's own number belongs INSIDE the chart, not on the card above it.
  if(target.id==='mapWrap'){
   const rails=[...target.node.querySelectorAll('#nauticMapToolbar,.sondeur-tools,.sondeur-replay')].map(n=>visibleRect(n,null)).filter(Boolean);
   const top=Math.max(r.top,...rails.map(b=>b.bottom));
   for(const [w,h] of sizes.slice(0,4)){
    for(const dy of [6,14,26,44,64,90,120]){
     for(const dx of [6,16,30,50,72]){
      const p=rect(r.left+dx,top+dy,r.left+dx+w,top+dy+h);
      if(p.right<=r.right&&p.bottom<=r.bottom&&clear(p)&&!own.some(b=>overlap(p,b.r,1)))return p;
     }
    }
   }
   return null; // Never attach chart number to a different object or toolbar.
  }
  // Large controls claim the upper-right corner first, even on a native video tile.
  if(isLarge){
   for(const [w,h] of sizes.slice(0,4)){
    const p=anchor(w,h);
    if(clear(p))return p;
    // A nested control or another SAV number may occupy the exact corner.
    for(const delta of [4,8,12,16,22,30]){
     for(const [dx,dy] of [[-delta,0],[0,delta],[-delta,delta]]){
      const q=rect(p.left+dx,p.top+dy,p.right+dx,p.bottom+dy);
      if(clear(q)&&q.right<=r.right+1&&q.top<r.bottom)return q;
     }
    }
   }
  }
  // Prefer a nearby free space for small objects, with a large independent touch area.
  for(const [w,h] of sizes.slice(0,3)){
   const a=anchor(w,h);
   const p=candidates(r,w,h).filter(p=>clear(p)&&distinct(p)).sort((p,q)=>gap(p,r)-gap(q,r)||near(p,a)-near(q,a))[0];
   if(p)return p;
  }
  // No hiding: a SAV touch now wins over the underlying control. Keep the badges
  // themselves separate so each identifier can always be selected.
  for(const [w,h] of sizes){
   const a=anchor(w,h);
   if(clear(a))return a;
   const nearPoints=candidates(r,w,h).filter(clear).sort((p,q)=>gap(p,r)-gap(q,r)||near(p,a)-near(q,a));
   if(nearPoints.length)return nearPoints[0];
  }
  for(const [w,h] of sizes){
   const a=anchor(w,h),free=[];
   for(let y=bounds.top;y+h<=bounds.bottom;y+=Math.max(4,Math.floor(h/2)))for(let x=bounds.left;x+w<=bounds.right;x+=Math.max(4,Math.floor(w/2))){
    const p=rect(x,y,x+w,y+h);
    if(clear(p))free.push(p);
   }
   if(free.length)return free.sort((p,q)=>gap(p,r)-gap(q,r)||near(p,a)-near(q,a))[0];
  }
  // A pathological full screen must never bury the help toggle or create two
  // conflicting touch targets. Only omit a badge if no safe placement exists.
  return null;
 }
 function makeLayer(host){
  layer?.remove();badges.clear();lastKey='';nativeKey='';
  layer=doc.createElement('div');layer.className='nautic-sav-layer';layer.setAttribute('role','region');layer.setAttribute('aria-label','Numéros SAV');
  lines=doc.createElementNS('http://www.w3.org/2000/svg','svg');lines.setAttribute('class','nautic-sav-lines');lines.setAttribute('aria-hidden','true');
  layer.append(lines);host.append(layer);
 }
 function marker(entry,p,native){
  let b=badges.get(entry.id);
  if(!b){
   b=doc.createElement('button');b.type='button';b.className='nautic-sav-chip';b.dataset.savId=entry.id;b.dataset.savNumber=String(entry.number);
   const label=doc.createElement('span');label.className='nautic-sav-label';label.textContent=String(entry.number);b.append(label);b.title=describe(entry.id);b.setAttribute('aria-label','SAV '+entry.number+' : '+describe(entry.id));
   b.onclick=e=>{e.preventDefault();e.stopPropagation();choose(entry.number,entry.id);};
   for(const event of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','dblclick','contextmenu'])b.addEventListener(event,e=>e.stopPropagation());
   layer.append(b);badges.set(entry.id,b);
  }
  if(p){
   b.hidden=false;Object.assign(b.style,{left:p.left+'px',top:p.top+'px',width:p.width+'px',height:p.height+'px',visibility:native?'hidden':'visible',pointerEvents:native?'none':''});
   // A leader makes ambiguous nearby badges attributable without covering the real control.
   const cx=(p.left+p.right)/2,cy=(p.top+p.bottom)/2,r=entry.r;
   const ex=clamp(cx,r.left,r.right),ey=clamp(cy,r.top,r.bottom);
   if(!large(entry)&&!overlap(p,r)&&Math.hypot(ex-cx,ey-cy)>4){
    const line=doc.createElementNS('http://www.w3.org/2000/svg','line');
    for(const [key,value] of Object.entries({x1:cx,y1:cy,x2:ex,y2:ey}))line.setAttribute(key,String(value));
    lines.append(line);
   }
  }else b.hidden=true;
 }
 function render(list){
  if(list)entries=list;
  const dialog=currentDialog();ensureDialogHelp(dialog);
  if(!active||capturePending)return;
  const host=dialog||doc.body;
  if(!layer||layer.parentElement!==host){
   context?.classList.remove('nautic-sav-context');context=dialog;context?.classList.add('nautic-sav-context');
   makeLayer(host);signalNative(true,!dialog);
  }
  const surface=screen();
  const dialogRect=dialog?.getBoundingClientRect(),bounds=dialogRect?.width&&dialogRect?.height?intersect(surface,dialogRect):surface;
  const sonarGraph=doc.getElementById('mapWrap')?.classList.contains('sondeur-deployed');
  const cameraOverlay=doc.getElementById('mapCameraOverlay'),cameraAwaiting=cameraOverlay?.classList.contains('nautic-camera-awaiting');
  const cameraSurface=dialog||cameraAwaiting?null:visibleRect(cameraOverlay,null);
  const coveredByCamera=(node,id=node?.id)=>{
   if(!cameraSurface||!node||cameraSurfaceControls.has(id))return false;
   if(id==='mapWrap')return true;
   if(!node.closest('#mapWrap')&&!chartCovered.has(id))return false;
   const r=visibleRect(node,null);return !!r&&overlap(r,cameraSurface);
  };
  const visibleEntries=entries.filter(e=>!omitted.has(e.id)&&!languageFlags.has(e.id)&&!(cameraAwaiting&&cameraSurfaceControls.has(e.id))&&e.id!=='nauticSonarMenu'&&!(sonarGraph&&chartCovered.has(e.id))&&!coveredByCamera(e.node,e.id)).map(e=>{
   // Target the actual phone button under its canonical number 35, without a second 811.
   const node=e.id==='nauticCallsSlot'?(doc.getElementById('dashboardPhone')||e.node):e.id==='nauticStartupIntro'?(e.node?.querySelector('.nautic-welcome-brand')||e.node):e.node;
   const r=e.id==='mapWrap'?((sonarGraph?visibleRect(node.querySelector('.sondeur-plot'),dialog):null)||visibleRect(doc.getElementById('nauticVectorMap'),dialog)||visibleRect(doc.getElementById('map'),dialog)||visibleRect(node,dialog)):visibleRect(node,dialog);
   return {...e,node,r};
  }).filter(e=>e.r);
  const blocks=[...new Set([...doc.querySelectorAll(selector),...visibleEntries.map(e=>e.node)])].filter(node=>!decorativeBlocks.has(node.id)&&!coveredByCamera(node)).map(node=>({node,r:visibleRect(node,dialog)})).filter(b=>b.r);
  // The battery remains visible without a badge. Avoid the actual thin top strip,
  // the clock and the always-accessible ? button, even in a dense fallback.
  if(!dialog){
   if(root.NauticAndroid)blocks.push({node:null,r:rect(root.innerWidth-75,0,root.innerWidth,15)});
   for(const id of ['clock','nauticSavHelp']){const r=visibleRect(doc.getElementById(id),dialog);if(r)blocks.push({node:null,r});}
  }else{
   const r=visibleRect(dialog.querySelector('.nautic-sav-dialog-help'),dialog);if(r)blocks.push({node:null,r});
  }
  const key=visibleEntries.map(e=>e.id+':'+[e.r.left,e.r.top,e.r.right,e.r.bottom].map(Math.round).join(',')).join('|')+';'+blocks.map(e=>[e.r.left,e.r.top,e.r.right,e.r.bottom].map(Math.round).join(',')).join('|')+';'+bounds.width+':'+bounds.height;
  if(key===lastKey)return;
  lastKey=key;lines.replaceChildren();
  const used=[],ids=new Set(),nativeMarkers=[];
  const native=!dialog&&typeof root.NauticAndroid?.setSavMarkers==='function';
  // Reserve the top-right corners before placing the smaller objects nearby.
  visibleEntries.sort((a,b)=>Number(chartToolbarTarget(b.node))-Number(chartToolbarTarget(a.node))||Number(headerAnchors.has(b.id))-Number(headerAnchors.has(a.id))||Number(sonarAnchors.has(b.id))-Number(sonarAnchors.has(a.id))||Number(labelAnchors.has(b.id))-Number(labelAnchors.has(a.id))||Number(large(b))-Number(large(a))||a.r.width*a.r.height-b.r.width*b.r.height||a.number-b.number);
  for(const entry of visibleEntries){
   const p=place(entry,blocks,used,bounds);
   if(p)used.push(p);
   marker(entry,p,native);ids.add(entry.id);
   if(native&&p)nativeMarkers.push({id:entry.id,number:entry.number,description:describe(entry.id),x:p.left,y:p.top,w:p.width,h:p.height});
  }
  for(const [id,b] of badges)if(!ids.has(id)){b.remove();badges.delete(id);}
  if(native){const payload=JSON.stringify({width:root.innerWidth,markers:nativeMarkers});if(payload!==nativeKey){nativeKey=payload;root.NauticAndroid.setSavMarkers(payload);}}

 }
 function schedule(){
  if(!active||capturePending||frame!==null)return;
  frame=root.requestAnimationFrame(()=>{frame=null;render();});
 }
 function show(){
  cancelLocation();
  if(active){render();return;}
  active=true;doc.getElementById('app')?.classList.add('nautic-sav-reveal');syncHelp();lastKey='';
  if(root.nauticNumberDashboard)root.nauticNumberDashboard();else render();
 }
 // The layer never handles pointer events except its number buttons. Normal scroll/touch
 // events remain untouched. Reposition when menus open or the visible screen scrolls.
 doc.addEventListener('scroll',schedule,{capture:true,passive:true});
 root.addEventListener('resize',schedule);root.addEventListener('nautic-sondeur-menu',schedule);
 doc.addEventListener('keydown',e=>{if(active&&e.key==='Escape'&&!doc.querySelector('dialog[open]'))hide();});
 const observer=new root.MutationObserver(changes=>{
  if(changes.some(c=>c.type==='attributes'&&c.target.matches('dialog'))){if(locationTarget)positionLocation();ensureDialogHelp(currentDialog());if(active)schedule();}
 });
 observer.observe(doc.body,{subtree:true,attributes:true,attributeFilter:['open']});
 // The index and future help share this read-only navigation path. Never click
 // the requested control: only explicitly known menu openers may be invoked.
 const get=id=>doc.getElementById(id);
 const wait=ms=>new Promise(resolve=>root.setTimeout(resolve,ms));
 const safeOpeners={
  '@sonarSection':()=>root.nauticLocatorOpeners?.sonarSection?.(),
  '@sonarSettings':()=>{root.nauticLocatorOpeners?.sonarSection?.();if(get('sondeurSettings')?.hidden)get('sondeurOptions')?.click();},
  '@equipment':()=>root.nauticLocatorOpeners?.equipment?.(),
  '@sms':()=>root.nauticLocatorOpeners?.sms?.(),
  '@tripNotices':()=>{(get('tripNotices')||get('tripGroupNotices'))?.click();}
 };
 function routeTo(id){
  const steps=root.NauticCatalog?.lookup(id)?.location.steps;
  return steps?.length?steps.map(step=>safeOpeners[step]||step):null;
 }
 const LOCATION_VISIBLE_MS=20000;
 let locationGeneration=0,locationMarker=null,locationTimer=null,locationTarget=null,locationNativeNumber=null,locationCapturePending=false;
 function cancelLocation(){
  locationGeneration++;root.clearTimeout(locationTimer);locationTimer=null;
  locationMarker?.remove();locationMarker=null;locationTarget=null;locationNativeNumber=null;locationCapturePending=false;
  root.NauticAndroid?.hideLocatedObject?.();
 }
 function chooseLocatedObject(value){
  const number=Number(value);
  if(locationCapturePending||number!==(locationTarget?.number??locationNativeNumber))return;
  const record=root.NauticCatalog?.lookup(number);if(!record)return;
  const bridge=root.NauticAndroid,description=describe(record.id);
  if(bridge?.captureSavFeedback){
   try{locationCapturePending=true;root.clearTimeout(locationTimer);locationTimer=root.setTimeout(cancelLocation,LOCATION_VISIBLE_MS);bridge.captureSavFeedback(number,record.id,description);return;}catch(_){locationCapturePending=false;}
  }
  cancelLocation();
  if(bridge?.openSavFeedback)bridge.openSavFeedback(number,record.id,description);
  else root.alert?.(description);
 }
 function locationMessage(message){
  if(root.NauticAndroid?.objectLocationMessage){root.NauticAndroid.objectLocationMessage(message);return;}
  const note=doc.createElement('span');note.textContent=message;
  note.style.cssText='position:fixed;bottom:12px;left:8px;right:8px;padding:8px;color:white;background:#12384c;border-radius:7px;z-index:2147483647;pointer-events:none;text-align:center';
  (currentDialog()||doc.body).append(note);root.setTimeout(()=>note.remove(),3500);
 }
 function targetNode(id){return id==='nauticCallsSlot'?(get('dashboardPhone')||get(id)):id==='nauticSonarMenu'?(get('sondeurToggle')||get(id)):get(id);}
 function available(n){
  if(!n?.isConnected||n.closest('[hidden],.nautic-control-hidden,.nautic-hidden'))return false;
  const dialog=currentDialog(),owner=n.closest('dialog');
  if(dialog?owner!==dialog:!!owner)return false;
  // Expand folded sections, without changing any saved preference or input.
  for(let el=n.parentElement;el;el=el.parentElement)if(el.matches('details:not([open])'))el.open=true;
  for(let el=n;el&&el!==doc.body;el=el.parentElement){
   const style=root.getComputedStyle(el);
   if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse')return false;
  }
  return true;
 }
 function positionLocation(){
  if(!locationTarget)return;
  const {node,number}=locationTarget,dialog=currentDialog(),r=visibleRect(node,dialog);
  if(!r){cancelLocation();return;}
  const bounds=dialog?intersect(screen(),dialog.getBoundingClientRect()):screen(),w=40,h=36;
  const right=r.right+4,left=r.left-w-4;
  const x=clamp(right+w<=bounds.right?right:left>=bounds.left?left:r.right-w,bounds.left,Math.max(bounds.left,bounds.right-w));
  const y=clamp(right+w<=bounds.right||left>=bounds.left?r.top:r.top-h-4>=bounds.top?r.top-h-4:r.bottom+4,bounds.top,Math.max(bounds.top,bounds.bottom-h));
  if(!dialog&&root.NauticAndroid?.showLocatedObject){
   root.NauticAndroid.showLocatedObject(number,x,y,root.innerWidth);return;
  }
  if(!locationMarker){
   locationMarker=doc.createElement('button');locationMarker.type='button';locationMarker.className='nautic-locate-marker';locationMarker.textContent=String(number);
   locationMarker.setAttribute('aria-label',number+' · '+root.NauticCatalog.text(number));
   locationMarker.onclick=e=>{e.preventDefault();e.stopPropagation();chooseLocatedObject(number);};
   locationMarker.addEventListener('pointerdown',e=>e.stopPropagation());
   locationMarker.style.cssText='position:fixed!important;z-index:2147483647!important;pointer-events:auto!important;display:flex;align-items:center;justify-content:center;width:40px;height:36px;padding:0;touch-action:manipulation;border:1px solid #6a5400;border-radius:5px;background:#ffe24be8;color:#15202a;font:bold 13px sans-serif;box-shadow:0 2px 6px #0006;box-sizing:border-box';
   (dialog||doc.body).append(locationMarker);
  }
  locationMarker.style.left=x+'px';locationMarker.style.top=y+'px';
 }
 async function locateObject(value){
  cancelLocation();hide();const generation=locationGeneration;
  const record=root.NauticCatalog?.lookup(value),lang=root.NauticCatalog?.language(),tr=(fr,en,nl)=>{const label=root.NauticCatalog?.uiText?.(fr);return label&&label!==fr?label:lang==='en'?en:lang==='nl'?nl:fr;};
  if(!record){locationMessage(tr('Numéro non répertorié.','Unknown object number.','Onbekend objectnummer.'));return false;}
  const {id,number}=record,unavailable=()=>{locationMessage(tr('N° '+number+' : objet indisponible dans la situation actuelle.','No. '+number+': object unavailable in the current context.','Nr. '+number+': object niet beschikbaar in de huidige situatie.'));return false;};
  if(record.location.status==='retired')return unavailable();
  let node=targetNode(id);
  if(!available(node)){
   const dialog=currentDialog();
   if(dialog?.querySelector('#settingsSave.nautic-dirty')){locationMessage(tr('Enregistre ou ferme les paramètres avant de changer de menu.','Save or close settings before changing menu.','Sla de instellingen op of sluit ze voordat je van menu wisselt.'));return false;}
   if(id==='nativeNotesCarry'||id==='batteryIndicator'){
    if(dialog)dialog.close();
    if(root.NauticAndroid?.locateNativeObject){locationNativeNumber=number;locationTimer=root.setTimeout(cancelLocation,LOCATION_VISIBLE_MS);root.NauticAndroid.locateNativeObject(id);return true;}
    return unavailable();
   }
   const route=routeTo(id);
   // Dashboard controls may be visible once the unrelated popup is closed.
   if(dialog&&(route||node&&!node.closest('dialog')))dialog.close();
   if(!available(targetNode(id))&&route){
    for(const step of route){
     if(generation!==locationGeneration)return false;
     if(typeof step==='function')step();
     else if(get(step))get(step).click();
     else break;
     await wait(80);
     if(available(targetNode(id)))break;
    }
   }
   node=targetNode(id);
  }
  if(generation!==locationGeneration)return false;
  if(!available(node))return unavailable();
  node.scrollIntoView?.({block:'center',inline:'nearest',behavior:'auto'});
  await wait(50);
  if(generation!==locationGeneration)return false;
  if(!visibleRect(node,currentDialog()))return unavailable();
  locationTarget={node,number};positionLocation();
  locationTimer=root.setTimeout(cancelLocation,LOCATION_VISIBLE_MS);
  return true;
 }
 doc.addEventListener('scroll',()=>{if(locationTarget)positionLocation();},{capture:true,passive:true});
 root.addEventListener('resize',()=>{if(locationTarget)positionLocation();});
 root.nauticLocateObject=locateObject;
 root.nauticChooseLocatedObject=chooseLocatedObject;
 root.nauticCancelLocatedObject=cancelLocation;
  root.NauticSAV={describe,render,show,hide,isActive:()=>active,place};
 root.nauticShowSavIndex=()=>{
  cancelLocation();hide();const list=(root.NauticCatalog?.records||[]).map(({id,number})=>({id,number,description:describe(id),name:root.NauticCatalog.text(id)})).sort((a,b)=>a.number-b.number);
  root.NauticAndroid?.openSavIndex?.(JSON.stringify(list));
 };
 root.nauticShowSavNumbers=show;
 root.nauticHideSavNumbers=hide;
 root.nauticChooseSavNumber=id=>{const entry=entries.find(e=>e.id===id);if(entry)choose(entry.number,entry.id);};
 root.nauticToggleSavNumbers=()=>active?hide():show();
 installHelp();
 signalNative(false,false); // A WebView reload never leaves a native number visible.
})(globalThis);
