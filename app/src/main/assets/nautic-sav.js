/* A number is a stable function identifier. Feedback is an explicit action, never telemetry. */
(function(root){
 const descriptions={
  batteryIndicator:'Batterie de l’appareil',clock:'Horloge',clockDate:'Date',mapCameraPort:'Médaillon gauche',mapCameraPreview:'Vue caméra centrale',mapCameraStarboard:'Médaillon droit',mapZoomIn:'Zoom avant',mapZoomOut:'Zoom arrière',fullscreenToggle:'Plein écran',nauticSignButton:'Panneaux fluviaux',dialogClose:'Fermer le menu',mapWrap:'Carte et navigation',mapGps:'Position GPS et précision',windWidget:'Vitesse et direction du vent',compass:'Orientation de la carte',mapRecenter:'Recentrer la carte et alterner le niveau de zoom',mapLayers:'Choisir le fond de carte',aisTrafficStatus:'Journal des réceptions AIS et cadence moyenne',settingAisTraffic:'Activer la réception AIS',settingAisGhosts:'Bateau fantôme et parcours estimé',settingAisGhostMinutes:'Durée de survie du fantôme AIS',settingAisGhostTransparency:'Transparence du fantôme AIS',settingAisMinimumMove:'Déplacement AIS minimal',settingAisSmooth:'Rattrapage visuel des positions AIS',settingAisEta:'Temps estimé de rapprochement',settingAisTrematage:'Trématage automatique sur rattrapage AIS',notesCard:'Bloc-notes local',nativeNotesCarry:'Emporter le contenu du bloc-notes',gpsCard:'Urgences et localisation',boatCard:'Informations sur mon bateau',logCard:'Journal de bord',fuelCard:'Consommation et autonomie',speedCard:'Vitesse du bateau',weatherCard:'Prévisions météo',headingCard:'Cap du bateau',cam1Card:'Caméra 41',cam2Card:'Caméra 42',cam3Card:'Caméra 43',trematageCard:'Veille Trématage',nauticSettingsButton:'Paramètres de Nautic',nauticExitButton:'Réduire Nautic',nauticPlugsButton:'Équipements connectés',nauticCallsSlot:'Téléphone',sondeurToggle:'Activer ou désactiver le sondeur',sondeurDepth:'Profondeur mesurée',sondeurTemperature:'Température de l’eau',settingDashboardTransparency:'Transparence générale du tableau de bord'
 };
 // Never copy input values, live GPS, camera URLs, vessel names or free-form notes into a report implicitly.
 function describe(id){return descriptions[id]||String(id||'Fonction Nautic').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[-_]/g,' ').replace(/^setting /,'Réglage : ');}
 const doc=root.document;
 let active=false,layer=null,lines=null,entries=[],frame=null,lastKey='',context=null,nativeKey='';
 const badges=new Map();
 const selector='button,[role="button"],input:not([type=hidden]),select,textarea,summary,a,[data-object-number]';
 function signalNative(enabled,dashboard){root.NauticAndroid?.setSavSelectionActive?.(enabled,dashboard);}
 function hide(){
  if(!active)return;
  active=false;layer?.remove();layer=null;lines=null;lastKey='';nativeKey='';badges.clear();
  context?.classList.remove('nautic-sav-context');context=null;
  signalNative(false,false);
 }
 function choose(number,id){
  if(!active)return;
  hide(); // One-shot: hide all markers before the native form, even when it is cancelled.
  if(number===54||number===945)root.nauticCloseAISPopups?.();
  const description=describe(id),bridge=root.NauticAndroid;
  if(bridge?.openSavFeedback)bridge.openSavFeedback(number,id,description);
  else root.alert?.('SAV '+number+' — '+description+' : disponible dans Nautic Android.');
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
  const sizes=[[36,34],[34,32],[30,30],[26,26],[22,22],[18,18]];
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
  // Pathologically crowded view: keep an individual visible label rather than
  // silently dropping an object. Normally the minimum 18px grid fits every visible ID.
  return anchor(18,18);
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
  if(!active)return;
  const dialog=[...doc.querySelectorAll('dialog[open]')].pop()||null,host=dialog||doc.body;
  if(!layer||layer.parentElement!==host){
   context?.classList.remove('nautic-sav-context');context=dialog;context?.classList.add('nautic-sav-context');
   makeLayer(host);signalNative(true,!dialog);
  }
  const surface=screen();
  const dialogRect=dialog?.getBoundingClientRect(),bounds=dialogRect?.width&&dialogRect?.height?intersect(surface,dialogRect):surface;
  const visibleEntries=entries.map(e=>({...e,r:visibleRect(e.node,dialog)})).filter(e=>e.r);
  const blocks=[...new Set([...doc.querySelectorAll(selector),...visibleEntries.map(e=>e.node)])].map(node=>({node,r:visibleRect(node,dialog)})).filter(b=>b.r);
  // Respect the non-WebView battery overlay, which has its separate number.
  if(!dialog&&root.NauticAndroid)blocks.push({node:null,r:rect(root.innerWidth-112,0,root.innerWidth,36)});
  const key=visibleEntries.map(e=>e.id+':'+[e.r.left,e.r.top,e.r.right,e.r.bottom].map(Math.round).join(',')).join('|')+';'+blocks.map(e=>[e.r.left,e.r.top,e.r.right,e.r.bottom].map(Math.round).join(',')).join('|')+';'+bounds.width+':'+bounds.height;
  if(key===lastKey)return;
  lastKey=key;lines.replaceChildren();
  const used=[],ids=new Set(),nativeMarkers=[];
  const native=!dialog&&typeof root.NauticAndroid?.setSavMarkers==='function';
  // Reserve the top-right corners before placing the smaller objects nearby.
  visibleEntries.sort((a,b)=>Number(large(b))-Number(large(a))||a.r.width*a.r.height-b.r.width*b.r.height||a.number-b.number);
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
  if(!active||frame!==null)return;
  frame=root.requestAnimationFrame(()=>{frame=null;render();});
 }
 function show(){
  if(active){render();return;}
  active=true;lastKey='';
  if(root.nauticNumberDashboard)root.nauticNumberDashboard();else render();
 }
 // The layer never handles pointer events except its number buttons. Normal scroll/touch
 // events remain untouched. Reposition when menus open or the visible screen scrolls.
 doc.addEventListener('scroll',schedule,{capture:true,passive:true});
 root.addEventListener('resize',schedule);
 doc.addEventListener('keydown',e=>{if(active&&e.key==='Escape'&&!doc.querySelector('dialog[open]'))hide();});
 const observer=new root.MutationObserver(changes=>{if(active&&changes.some(c=>c.type==='attributes'&&c.target.matches('dialog')))schedule();});
 observer.observe(doc.body,{subtree:true,attributes:true,attributeFilter:['open']});
 root.NauticSAV={describe,render,show,hide,isActive:()=>active,place};
 root.nauticShowSavNumbers=show;
 root.nauticHideSavNumbers=hide;
 root.nauticChooseSavNumber=id=>{const entry=entries.find(e=>e.id===id);if(entry)choose(entry.number,entry.id);};
 root.nauticToggleSavNumbers=()=>active?hide():show();
 signalNative(false,false); // A WebView reload never leaves a native number visible.
})(globalThis);
