/* A number is a stable function identifier. Feedback is an explicit action, never telemetry. */
(function(root){
 const descriptions={
  batteryIndicator:'Batterie de l’appareil',clock:'Horloge',clockDate:'Date',mapCameraPort:'Médaillon gauche',mapCameraPreview:'Vue caméra centrale',mapCameraStarboard:'Médaillon droit',mapZoomIn:'Zoom avant',mapZoomOut:'Zoom arrière',fullscreenToggle:'Plein écran',nauticSignButton:'Panneaux fluviaux',dialogClose:'Fermer le menu',mapWrap:'Carte et navigation',mapGps:'Position GPS et précision',windWidget:'Vitesse et direction du vent',compass:'Orientation de la carte',mapRecenter:'Recentrer la carte et alterner le niveau de zoom',mapLayers:'Choisir le fond de carte',aisTrafficStatus:'Journal des réceptions AIS et cadence moyenne',settingAisTraffic:'Activer la réception AIS',settingAisGhosts:'Bateau fantôme et parcours estimé',settingAisGhostMinutes:'Durée de survie du fantôme AIS',settingAisGhostTransparency:'Transparence du fantôme AIS',settingAisMinimumMove:'Déplacement AIS minimal',settingAisSmooth:'Rattrapage visuel des positions AIS',settingAisEta:'Temps estimé de rapprochement',settingAisTrematage:'Trématage automatique sur rattrapage AIS',notesCard:'Bloc-notes local',nativeNotesCarry:'Emporter le contenu du bloc-notes',gpsCard:'Urgences et localisation',boatCard:'Informations sur mon bateau',logCard:'Journal de bord',fuelCard:'Consommation et autonomie',speedCard:'Vitesse du bateau',weatherCard:'Prévisions météo',headingCard:'Cap du bateau',cam1Card:'Caméra 41',cam2Card:'Caméra 42',cam3Card:'Caméra 43',trematageCard:'Veille Trématage',nauticSettingsButton:'Paramètres de Nautic',nauticExitButton:'Réduire Nautic',nauticPlugsButton:'Équipements connectés',nauticCallsSlot:'Téléphone',sondeurToggle:'Activer ou désactiver le sondeur',sondeurDepth:'Profondeur mesurée',sondeurTemperature:'Température de l’eau',settingDashboardTransparency:'Transparence générale du tableau de bord'
 };
 // Never copy input values, live GPS, camera URLs, vessel names or free-form notes into a report implicitly.
 function describe(id){return descriptions[id]||String(id||'Fonction Nautic').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[-_]/g,' ').replace(/^setting /,'Réglage : ');}
 const doc=root.document;
 let active=false,layer=null,lines=null,entries=[],frame=null,lastKey='',context=null;
 const badges=new Map();
 const selector='button,[role="button"],input:not([type=hidden]),select,textarea,summary,a,[data-object-number]';
 function signalNative(enabled,dashboard){root.NauticAndroid?.setSavSelectionActive?.(enabled,dashboard);}
 function hide(){
  if(!active)return;
  active=false;layer?.remove();layer=null;lines=null;lastKey='';badges.clear();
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
 function candidates(r,w,h,near){
  const out=[],seen=new Set(),add=(x,y)=>{
   x=Math.round(x);y=Math.round(y);const k=x+':'+y;
   if(!seen.has(k)){seen.add(k);out.push(rect(x,y,x+w,y+h));}
  };
  const xs=[r.left,r.right-w,(r.left+r.right-w)/2],ys=[r.top,r.bottom-h,(r.top+r.bottom-h)/2];
  for(const d of near?[2,5,10,16,24,36,52]:[64,80,104,132]){
   for(const x of xs){add(x,r.top-h-d);add(x,r.bottom+d);}
   for(const y of ys){add(r.left-w-d,y);add(r.right+d,y);}
   for(const x of [r.left-w-d,r.right+d])for(const y of [r.top-h-d,r.bottom+d])add(x,y);
  }
  return out;
 }
 function place(target,blocks,used,bounds){
  const r=target.r;
  const hard=blocks.filter(b=>b.node!==target.node&&!b.node?.contains(target.node)&&!target.node?.contains(b.node)&&b.node?.id!=='mapWrap');
  // Descendant controls must also remain usable when placing a container's own marker.
  const descendants=blocks.filter(b=>b.node&&b.node!==target.node&&target.node?.contains(b.node));
  const others=[...hard,...descendants];
  const fits=(p,inside=false)=>p.left>=bounds.left&&p.right<=bounds.right&&p.top>=bounds.top&&p.bottom<=bounds.bottom&&
   (inside||!overlap(p,r,1))&&!others.some(b=>overlap(p,b.r,1))&&!used.some(b=>overlap(p,b,2));
  function adjacent(w,h,near){return candidates(r,w,h,near).filter(p=>fits(p)).sort((a,b)=>gap(a,r)-gap(b,r))[0];}
  let choice=adjacent(25,23,true)||adjacent(22,20,true)||adjacent(19,18,true);
  if(choice)return choice;
  // Dense rows: use only the very edge of the large referenced control, never its centre.
  // Never cover a small button, a field, or a native camera viewport.
  if(r.width>=58&&r.height>=44&&!target.node?.matches('input,select,textarea,.camCard,.map-camera-view,#mapWrap')){
   for(const [x,y] of [[r.left+2,r.top+2],[r.right-24,r.top+2],[r.left+2,r.bottom-22],[r.right-24,r.bottom-22]]){
    const p=rect(x,y,x+22,y+20);
    if(fits(p,true))return p;
   }
  }
  choice=adjacent(22,20,false);
  if(choice)return choice;
  // Layouts with no free nearby pixels use a detached number and a short leader if possible.
  const free=[];
  for(let y=bounds.top;y+20<=bounds.bottom;y+=22)for(let x=bounds.left;x+22<=bounds.right;x+=24){
   const p=rect(x,y,x+22,y+20);if(gap(p,r)<=82&&fits(p))free.push(p);
  }
  return free.sort((a,b)=>gap(a,r)-gap(b,r))[0]||null;
 }
 function makeLayer(host){
  layer?.remove();badges.clear();lastKey='';
  layer=doc.createElement('div');layer.className='nautic-sav-layer';layer.setAttribute('role','region');layer.setAttribute('aria-label','Numéros SAV');
  lines=doc.createElementNS('http://www.w3.org/2000/svg','svg');lines.setAttribute('class','nautic-sav-lines');lines.setAttribute('aria-hidden','true');
  layer.append(lines);host.append(layer);
 }
 function marker(entry,p){
  let b=badges.get(entry.id);
  if(!b){
   b=doc.createElement('button');b.type='button';b.className='nautic-sav-chip';b.dataset.savId=entry.id;b.dataset.savNumber=String(entry.number);
   b.textContent=String(entry.number);b.title=describe(entry.id);b.setAttribute('aria-label','SAV '+entry.number+' : '+describe(entry.id));
   b.onclick=e=>{e.preventDefault();e.stopPropagation();choose(entry.number,entry.id);};
   for(const event of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','dblclick','contextmenu'])b.addEventListener(event,e=>e.stopPropagation());
   layer.append(b);badges.set(entry.id,b);
  }
  if(p){
   b.hidden=false;Object.assign(b.style,{left:p.left+'px',top:p.top+'px',width:p.width+'px',height:p.height+'px'});
   // A leader makes ambiguous nearby badges attributable without covering the real control.
   const cx=(p.left+p.right)/2,cy=(p.top+p.bottom)/2,r=entry.r;
   const ex=clamp(cx,r.left,r.right),ey=clamp(cy,r.top,r.bottom);
   if(!overlap(p,r)&&Math.hypot(ex-cx,ey-cy)>4){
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
  if(!dialog&&root.NauticAndroid)blocks.push({node:null,r:rect(root.innerWidth-100,0,root.innerWidth,27)});
  const key=visibleEntries.map(e=>e.id+':'+[e.r.left,e.r.top,e.r.right,e.r.bottom].map(Math.round).join(',')).join('|')+';'+blocks.map(e=>[e.r.left,e.r.top,e.r.right,e.r.bottom].map(Math.round).join(',')).join('|')+';'+bounds.width+':'+bounds.height;
  if(key===lastKey)return;
  lastKey=key;lines.replaceChildren();
  const used=[],ids=new Set();
  // Smallest targets first: large cards have more possible positions.
  visibleEntries.sort((a,b)=>a.r.width*a.r.height-b.r.width*b.r.height||a.number-b.number);
  for(const entry of visibleEntries){
   const p=place(entry,blocks,used,bounds);
   if(p)used.push(p);
   marker(entry,p);ids.add(entry.id);
  }
  for(const [id,b] of badges)if(!ids.has(id)){b.remove();badges.delete(id);}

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
 root.nauticToggleSavNumbers=()=>active?hide():show();
 signalNative(false,false); // A WebView reload never leaves a native number visible.
})(globalThis);
