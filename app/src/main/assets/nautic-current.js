/* One lightweight display, no alerts, no input capture, no background requests. */
(()=>{
 const C=window.NauticCurrentCore,wrap=document.getElementById('mapWrap');if(!C||!wrap)return;
 const chip=document.createElement('button');chip.type='button';chip.id='nauticTidalStatus';chip.hidden=true;chip.setAttribute('aria-live','off');wrap.append(chip);
 const marker=document.createElement('div');marker.id='nauticTidalArrows';marker.hidden=true;marker.setAttribute('aria-hidden','false');marker.setAttribute('role','button');marker.tabIndex=0;marker.setAttribute('aria-label','Recentrer sur le courant');wrap.append(marker);
 // A single, compact double arrow. The gradient width never changes.
 const arrowPath='M1 15 L25 1 L25 9 L65 9 L65 1 L89 15 L65 29 L65 21 L25 21 L25 29 Z';
 const cometStops=[0,.15,.30,.50,.68,.85,1].map(offset=>'<stop offset="'+offset+'" stop-color="#ff2929" stop-opacity="0"/>').join('');
 marker.innerHTML='<svg viewBox="0 0 90 30" width="90" height="30"><defs><linearGradient id="tidalBubbleGradient" gradientUnits="userSpaceOnUse" x1="13" x2="77" y1="15" y2="15">'+cometStops+'</linearGradient><clipPath id="tidalArrowClip"><path d="'+arrowPath+'"/></clipPath><filter id="tidalRedBlur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur id="tidalBlurAmount" stdDeviation="0"/></filter></defs><path id="tidalBody" d="'+arrowPath+'" fill="#368ed0" opacity=".92"/><g clip-path="url(#tidalArrowClip)"><path id="tidalBubble" d="'+arrowPath+'" fill="url(#tidalBubbleGradient)" opacity="0"/></g></svg><span class="nautic-tidal-arrow-status"></span>';
 const style=document.createElement('style');style.textContent=`#mapWrap #nauticTidalStatus{position:absolute;z-index:738;pointer-events:auto;cursor:pointer;border:0;min-width:0;min-height:0;text-align:left;padding:3px 6px;border-radius:6px;width:max-content;max-width:min(225px,calc(100% - 84px));font-size:10px;line-height:1.2;color:#deeff3;background:var(--nautic-map-control,#103746cc);white-space:pre-line;overflow-wrap:anywhere}#mapWrap #nauticTidalStatus[data-unavailable=true]{color:#ffe3a2}#mapWrap #nauticTidalArrows{position:absolute;z-index:735;width:90px;height:30px;pointer-events:auto;cursor:pointer;transform-origin:center}#nauticTidalArrows svg{display:block;transform-origin:center}#nauticTidalArrows .nautic-tidal-arrow-status{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);white-space:nowrap;font-size:9px;font-weight:600;line-height:1;color:#fff;text-shadow:0 1px 2px #063044,0 0 3px #063044;pointer-events:none}#nauticTidalArrows .nautic-tidal-arrow-status[hidden]{display:none}#nauticTidalArrows[hidden],#nauticTidalStatus[hidden]{display:none!important}`;document.head.append(style);
 let fix=typeof latest!=='undefined'?latest:null,context=null,lastCtx=0,lastAttempt=0,request=0,pending=false,received=0,tidesReceived=0,tides=[],obs=[],events=[],foreground=true,osm=[],osmRequest=0,osmAttempt=0,osmCenter=null;
 const tideCacheKey='nautic-tidal-nantes-v1';
 try{const saved=JSON.parse(localStorage.getItem(tideCacheKey)||'null');if(Array.isArray(saved?.tides)&&Number.isFinite(saved.received)&&saved.tides.every(e=>['PM','BM'].includes(e.type)&&Number.isFinite(e.time)&&(e.coef===null||Number.isFinite(e.coef)))){tides=saved.tides;tidesReceived=saved.received;}}catch(_){}
 const now=()=>Date.now(),validFix=()=>fix&&Number.isFinite(fix.t)&&now()-fix.t<1800000&&fix.acc<=500,freshFix=()=>validFix()&&now()-fix.t<120000&&fix.acc<=100,nantesReference=()=>context?.kind==='nantes'||context?.nantesReference;
 let focusPoint=null;
 function hide(){chip.hidden=true;marker.hidden=true;focusPoint=null;}
 const focusCurrent=()=>{if(!chip.hidden&&focusPoint&&Number.isFinite(focusPoint.lat)&&Number.isFinite(focusPoint.lon))window.nauticFocusMapPoint?.(focusPoint);};
 chip.onclick=focusCurrent;marker.onclick=e=>{e.stopPropagation();focusCurrent();};marker.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();focusCurrent();}};
 function currentBearing(edge,state){
  if(!edge||C.currentTones(state,now()).mode!=='established')return null;
  const from=state.prev.direction==='flot'?edge.b:edge.a,to=state.prev.direction==='flot'?edge.a:edge.b;
  const r=Math.PI/180,dl=(to.lon-from.lon)*r,lat1=from.lat*r,lat2=to.lat*r;
  return (Math.atan2(Math.sin(dl)*Math.cos(lat2),Math.cos(lat1)*Math.sin(lat2)-Math.sin(lat1)*Math.cos(lat2)*Math.cos(dl))/r+360)%360;
 }
 let fairwaySource=null,fairwayEdges=[],lastReference=null;
 const reference=()=>{
  const view=(window.nauticMapFreePan||!validFix())&&window.nauticMapTidalView?.();
  return Number.isFinite(view?.lat)&&Number.isFinite(view?.lon)?{point:view,viewport:true}:validFix()?{point:fix,viewport:false}:null;
 };
 const network=point=>{
  const data=window.nauticAISNetwork?.(),local=data?.local?.edges||[];
  if(!point||C.distance(point,C.station)>9500)return [...local,...osm];
  if(data?.elements&&data.elements!==fairwaySource){fairwaySource=data.elements;fairwayEdges=C.referenceFairways(data.elements);}
  return [...local,...osm,...(window.nauticMapTidalEdges?.()||[]),...fairwayEdges];
 };
 function detect(force=false){const ref=reference();if(!ref){context=null;lastReference=null;return;}if(!force&&context&&lastReference&&ref.viewport===lastReference.viewport&&C.distance(ref.point,lastReference.point)<100&&now()-lastCtx<5000)return;
  lastReference=ref;context=C.context(ref.point,network(ref.point));lastCtx=now();
  // Published Nantes hours must not follow the user into unrelated waters.
  if(ref.viewport&&context?.kind!=='nantes')context=null;
 }
 function loadWaterways(){const bridge=window.NauticAndroid,ref=lastReference,point=ref?.point;if(!bridge?.tidalWaterways||!point||ref.viewport&&C.distance(point,C.station)>9500||context?.edge&&context.edge.directionKnown!==false&&['river','tidal_channel'].includes(context.edge.waterwayKind)&&(!context.nantesReference||context.kind==='nantes')||now()-osmAttempt<30*60000||osmCenter&&C.distance(point,osmCenter)<3500&&now()-osmAttempt<6*3600000)return;osmAttempt=now();osmCenter={lat:Math.round(point.lat*100)/100,lon:Math.round(point.lon*100)/100};try{bridge.tidalWaterways(++osmRequest,osmCenter.lat,osmCenter.lon,context?.kind==='nantes');}catch(_){}}

 window.nauticTidalWaterwaysResult=raw=>{try{const r=JSON.parse(raw);if(r.request!==osmRequest||!Array.isArray(r.elements))return;osm=C.osmEdges(r.elements);lastCtx=0;paint();}catch(_){}};
 function load(local=nantesReference()){if(!local||pending||now()-lastAttempt<(tides.length?20:5)*60000||document.hidden||!foreground)return;lastAttempt=now();const bridge=window.NauticAndroid;if(!bridge?.tidalCurrentNantes)return;pending=true;const id=++request;try{bridge.tidalCurrentNantes(id,!tides.length||now()-tidesReceived>12*3600000||tides.at(-1)?.time-now()<18*3600000);}catch(_){pending=false;}setTimeout(()=>{if(request===id)pending=false;},40000);}
 window.nauticTidalCurrentResult=raw=>{try{const r=JSON.parse(raw);if(r.request!==request)return;pending=false;if(typeof r.html==='string'){const parsed=C.fromHtml(r.html,DOMParser);if(parsed.length){tides=parsed;tidesReceived=now();try{localStorage.setItem(tideCacheKey,JSON.stringify({tides,received:tidesReceived}));}catch(_){}}}const flow=C.flows(r.flow);if(flow.length){obs=flow;received=now();}events=C.reversals(tides,obs);paint();}catch(_){pending=false;}};
 const visible=el=>{if(!el||el.hidden||el===chip||el===marker)return false;const css=getComputedStyle(el);return css.display!=='none'&&css.visibility!=='hidden'&&el.getBoundingClientRect().width>0;};
 const rect=(el)=>el.getBoundingClientRect();const intersects=(a,b,pad=3)=>a.left<b.right+pad&&a.right>b.left-pad&&a.top<b.bottom+pad&&a.bottom>b.top-pad;
 function obstacles(){return [...wrap.querySelectorAll('button,.mapWidget,#mapBoat,#nauticDestinationStatus,#nauticTripProgress,.sondeur-tools,.nautic-walk,.leaflet-popup,.maplibregl-popup,.leaflet-control,.maplibregl-ctrl,.nautic-ais-map-marker,.nautic-ais-icon,.nautic-work-marker,.nautic-bakery')].filter(visible).map(rect);}
 function free(r,b,used){return r.left>=b.left+4&&r.right<=b.right-4&&r.top>=b.top+4&&r.bottom<=b.bottom-4&&!used.some(x=>intersects(r,x));}
 function placeChip(b,used){if(chip.closest?.('#nauticMapReadouts'))return;const size=rect(chip),gps=document.getElementById('mapGps'),ais=document.getElementById('aisTrafficStatus'),dest=document.getElementById('nauticDestination');const candidates=[];for(const e of [ais,gps])if(visible(e)){const r=rect(e);candidates.push([r.left,r.bottom+5],[r.left,r.top-size.height-5]);}if(visible(dest)){const r=rect(dest);candidates.push([r.left,r.bottom+5]);}candidates.push([b.left+8,b.bottom-size.height-8],[b.left+8,b.top+80],[b.left+8,b.top+104]);for(let y=b.bottom-size.height-8;y>=b.top+40;y-=24){candidates.push([b.left+8,y],[b.right-size.width-52,y]);}for(const [x,y] of candidates){if(free({left:x,top:y,right:x+size.width,bottom:y+size.height},b,used)){chip.style.left=Math.round(x-b.left)+'px';chip.style.top=Math.round(y-b.top)+'px';return;}}
  // Don't lose the status because a vessel overlaps it: try again against fixed controls only.
  const fixed=[...wrap.querySelectorAll('button,.mapWidget,#nauticDestinationStatus,#nauticTripProgress,.sondeur-tools,.leaflet-control,.maplibregl-ctrl,#nauticMapScale')].filter(visible).map(rect);
  for(const [x,y]of candidates){if(free({left:x,top:y,right:x+size.width,bottom:y+size.height},b,fixed)){chip.style.left=Math.round(x-b.left)+'px';chip.style.top=Math.round(y-b.top)+'px';return;}}
  // Compact fallback above the lower GPS strip, rather than a silent disappearance.
  const g=visible(gps)?rect(gps):null;chip.style.left='8px';chip.style.top=Math.round(Math.max(4,(g?g.top:b.bottom-8)-b.top-size.height-6))+'px';
 }
 const tidalClock=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),localTime=t=>tidalClock.format(t);
 function drawMarker(state,phase,angle,scale){
  const current=C.currentBubble(state,now()),bubble=current.mode==='unknown'?C.tideBubble(phase,now()):current,gradient=marker.querySelector('#tidalBubbleGradient');
  marker.dataset.current=current.mode;marker.dataset.clock=current.mode!=='unknown'?'current':bubble.mode==='tide'?'tide':'none';
  // 64 units across, including the fading ends, even at either extreme.
  const comet=C.cometStyle(bubble),red=marker.querySelector('#tidalBubble');
  gradient.setAttribute('x1',comet.x1);gradient.setAttribute('x2',comet.x2);
  gradient.querySelectorAll('stop').forEach((stop,i)=>stop.setAttribute('stop-opacity',comet.stops[i].toFixed(3)));
  marker.querySelector('#tidalBody').setAttribute('opacity',comet.blueOpacity.toFixed(3));
  red.setAttribute('opacity',comet.redOpacity.toFixed(3));
  if(comet.redBlur>.05){marker.querySelector('#tidalBlurAmount').setAttribute('stdDeviation',comet.redBlur.toFixed(2));red.setAttribute('filter','url(#tidalRedBlur)');}
  else red.removeAttribute('filter');
  marker.querySelector('svg').style.transform=`rotate(${angle}deg) scale(${scale})`;
  const status=marker.querySelector('.nautic-tidal-arrow-status');
  const label=current.mode==='turning'?'Étale prob.':current.mode==='established'?(state.prev.direction==='flot'?'Flot estim.':'Jusant estim.'):phase?(phase.rising?'Flux':'Reflux'):'';
  const translated=window.NauticCatalog?.uiText?.(label)||label;
  if(status.textContent!==translated)status.textContent=translated;
  status.hidden=!label||scale<.38;marker.hidden=false;
 }
 function paintMarker(state,phase,b,used){
  marker.hidden=true;focusPoint=null;const project=window.nauticMapPOIProject,waterAt=typeof window.nauticMapTidalWaterTester==='function'?window.nauticMapTidalWaterTester():window.nauticMapTidalWaterAt;
  if(!project||!context?.edge)return {visibleRiver:false,drawn:false};
  const list=[...(context.anchors?.length?context.anchors:[context.anchor])],projected=[];let visibleRiver=false;
  if(state){const known=a=>a?.edge?.waterwayKind==='river'&&a.edge.directionKnown!==false;list.sort((a,b)=>Number(known(b))-Number(known(a)));}
  for(const a of list){
   if(!a)continue;const e=a.edge||context.edge;if(!e||!['river','tidal_channel','fairway'].includes(e.waterwayKind))continue;
   const p=project(a),p1=project(e.a),p2=project(e.b);
   if(!p||!p1||!p2||![p.x,p.y,p1.x,p1.y,p2.x,p2.y].every(Number.isFinite))continue;
   const dx=p2.x-p1.x,dy=p2.y-p1.y,len=Math.hypot(dx,dy),meters=C.distance(e.a,e.b);
   if(len<.1||meters<.1)continue;
   const ux=dx/len,uy=dy/len,angle=Math.atan2(dy,dx)*180/Math.PI;
   // Length in screen pixels follows the projected scale; no giant symbol at low zoom.
   const width=Math.max(12,Math.min(68,180*len/meters));
   const points=[p];
   // Clip even a very long river segment to the visible screen. Its midpoint
   // may otherwise lie outside a zoomed-in chart.
   let lo=0,hi=1,clipped=true;
   for(const [a,d,max] of [[p1.x,dx,b.width],[p1.y,dy,b.height]]){
    if(Math.abs(d)<1e-8){if(a<0||a>max){clipped=false;break;}continue;}
    const r0=-a/d,r1=(max-a)/d;lo=Math.max(lo,Math.min(r0,r1));hi=Math.min(hi,Math.max(r0,r1));
    if(lo>hi){clipped=false;break;}
   }
   if(clipped)for(const f of [.5,.25,.75]){const k=lo+(hi-lo)*f;points.push({x:p1.x+dx*k,y:p1.y+dy*k});}
   for(const d of [24,-24,48,-48,72,-72]){
    const x=p.x+ux*d,y=p.y+uy*d,t=((x-p1.x)*ux+(y-p1.y)*uy)/len;if(t>=0&&t<=1)points.push({x,y});
   }
   for(const f of [.25,.5,.75])points.push({x:p1.x+dx*f,y:p1.y+dy*f});
   for(const q of points){if(q.x>=0&&q.x<=b.width&&q.y>=0&&q.y<=b.height){visibleRiver=true;projected.push({q,e,ux,uy,angle,width});}}
   if(projected.length>=60)break;
  }
  // Keep the published label independent of the water-only footprint.
  const placement=C.placeArrow(projected,waterAt,r=>free({left:r.left+b.left,top:r.top+b.top,right:r.right+b.left,bottom:r.bottom+b.top},b,used));
  if(placement){
   const {q,e,angle,scale}=placement;
   const a=project(e.a),b=project(e.b),dx=b.x-a.x,dy=b.y-a.y,k=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy||1)));
   focusPoint={lat:e.a.lat+k*(e.b.lat-e.a.lat),lon:e.a.lon+k*(e.b.lon-e.a.lon)};
   marker.dataset.placement='river';marker.style.left=(q.x-45)+'px';marker.style.top=(q.y-15)+'px';
   const directionKnown=e.waterwayKind==='river'&&e.directionKnown!==false;
   // For an unoriented tile/fairway line, choose a stable geographic end
   // of the symbol for the water-level clock, not a current direction.
   const clockAngle=!directionKnown&&(e.a.lon<e.b.lon||e.a.lon===e.b.lon&&e.a.lat<e.b.lat)?angle+180:angle;
   if(directionKnown){const bearing=currentBearing(e,state);if(Number.isFinite(bearing))focusPoint.bearing=bearing;}
   drawMarker(directionKnown?state:null,phase,clockAngle,scale);
   return {visibleRiver:true,drawn:true};
  }
  if(visibleRiver&&context.anchor&&Number.isFinite(context.anchor.lat)&&Number.isFinite(context.anchor.lon))focusPoint={lat:context.anchor.lat,lon:context.anchor.lon};
  return {visibleRiver,drawn:false};
 }
 // The welcome clock follows the boat's valid GPS, not the hidden map or
 // the remote race being inspected. Reuse the same cached data and request cadence.
 function paintWelcome(){
  const bar=document.getElementById('nauticWelcomeTide');if(!bar)return;
  bar.hidden=true;if(!foreground||document.hidden||!window.nauticStartupChartHidden||!validFix())return;
  const local=C.context(fix,[])?.kind==='nantes';if(!local)return;
  load(local);const t=now(),state=freshFix()&&received&&t-received<=2*3600000&&t-obs.at(-1)?.t<=2*3600000?C.forecast(events,t):null,phase=C.tidalPhase(tides,t);
  const current=C.currentBubble(state,t),bubble=current.mode==='unknown'?C.tideBubble(phase,t):current;if(bubble.mode==='unknown')return;
  const comet=C.cometStyle(bubble),gradient=bar.querySelector('.nautic-welcome-tide-bubble'),track=bar.querySelector('.nautic-welcome-tide-track'),label=bar.querySelector('.nautic-welcome-tide-label');
  const stops=[0,.15,.30,.50,.68,.85,1];
  gradient.style.left=(Math.min(comet.x1,comet.x2)/90*100)+'%';
  gradient.style.background='linear-gradient(to '+(comet.x2>comet.x1?'right':'left')+', '+comet.stops.map((v,i)=>'rgba(255,41,41,'+v.toFixed(3)+') '+stops[i]*100+'%').join(', ')+')';
  gradient.style.opacity=String(comet.redOpacity);gradient.style.filter=comet.redBlur>.05?'blur('+comet.redBlur+'px)':'none';track.style.backgroundColor='rgba(54,142,208,'+comet.blueOpacity+')';
  const text=current.mode==='turning'?'Étale prob.':current.mode==='established'?(state.prev.direction==='flot'?'Flot estim.':'Jusant estim.'):(phase.rising?'Marée : flux':'Marée : reflux');
  label.textContent=window.NauticCatalog?.uiText?.(text)||text;bar.dataset.clock=bubble.mode==='tide'?'tide':'current';bar.hidden=false;
 }
 function paint(){if(window.nauticFlightPriority){hide();return;}paintWelcome();if(!foreground||document.hidden||window.nauticStartupChartHidden||wrap.classList.contains('nautic-no-chart')||window.nauticMapInteracting||window.nauticTidalCameraMoving?.()){hide();return;}detect();if(!lastReference){hide();return;}loadWaterways();if(!context){hide();return;}load();const t=now(),state=context.kind==='nantes'&&(lastReference.viewport||freshFix())&&received&&t-received<=2*3600000&&t-obs.at(-1)?.t<=2*3600000?C.forecast(events,t):null;
  const published=nantesReference()?C.nextPublishedTide(tides,t):null,phase=nantesReference()?C.tidalPhase(tides,t):null;
  // A mapped tidal river alone is not tide information. Until real hours or
  // a valid current estimate exist, display neither the label nor the arrow.
  if(!published&&!state){hide();return;}
  const upcoming=[state?.next,state?.nextSame].filter(e=>e&&e.time>t);
  const region=nantesReference()?'Nantes':(context.edge?.waterway||'Marée probable');
  const lines=[region];
  for(const [dir,label] of [['flot','Flot'],['jusant','Jusant']]){
   const event=upcoming.find(e=>e.direction===dir);if(event)lines.push(label+' dans '+C.countdown(event.time,t));
  }
  // If both estimates exist, identify which one drives this symbol.
  // Keep the text stable across periodic updates; only rewrite when mode changes.
  const textFor=clock=>{
   const out=[...lines];
   if(state)out.push(phase&&clock==='current'?'Bulle : Courant estim.':'Courant estim.');
   if(phase)out.push((state&&clock==='tide'?'Bulle : ':'')+(phase.rising?'Marée : flux':'Marée : reflux'));
   if(published)out.push(published.type+' '+localTime(published.time));
   return out.join('\n');
  };
  const predicted=marker.dataset.clock||(state?'current':phase?'tide':'none');
  const setLabel=clock=>{const content=textFor(clock);if(window.NauticUI?.setReadout)window.NauticUI.setReadout(chip,content);else if(chip.textContent!==content)chip.textContent=content;};
  chip.hidden=false;chip.dataset.unavailable=String(!state&&!phase);setLabel(predicted);
  chip.title='Horaires de pleine et basse mer : Port Nantes Saint-Nazaire. La bulle indique le courant estimé quand il est disponible, sinon le cycle de hauteur d’eau. La marée ne permet pas à elle seule de connaître le courant. La bulle n’indique pas une vitesse.';
  const b=rect(wrap),used=obstacles();marker.hidden=true;placeChip(b,used);
  const placement=paintMarker(state,phase,b,[...used,rect(chip)]);if(!placement.visibleRiver){hide();return;}
  chip.style.cursor=focusPoint?'pointer':'default';chip.setAttribute('aria-label',(window.NauticCatalog?.uiText('Voir la flèche de marée')||'Voir la flèche de marée')+' · '+chip.textContent);
  const actual=placement.drawn?marker.dataset.clock:'none';marker.dataset.clock=actual;
  if(textFor(actual)!==textFor(predicted)){setLabel(actual);placeChip(b,placement.drawn?[...used,rect(marker)]:used);}

 }
 window.addEventListener('nauticgpsfix',e=>{fix=e.detail;if(window.nauticFlightPriority)return;paintWelcome();if(now()-lastCtx>=5000){detect();paint();}});window.addEventListener('nauticflightpriority',()=>{if(window.nauticFlightPriority)hide();else{lastCtx=0;paint();}});window.addEventListener('nauticmapbusy',hide);window.addEventListener('nautictidalmapstart',hide);window.addEventListener('nautictidalmapend',()=>{lastCtx=0;paint();});window.addEventListener('nauticmapidle',()=>{lastCtx=0;paint();});window.addEventListener('nautictidalviewport',()=>{lastCtx=0;paint();});window.addEventListener('nauticmapfollow',()=>{lastCtx=0;paint();});window.addEventListener('nauticstartupmap',()=>{lastCtx=0;paint();});window.addEventListener('nauticwelcomeopen',paint);window.addEventListener('resize',paint);window.addEventListener('nautic-language-change',paint);document.addEventListener('visibilitychange',paint);window.addEventListener('nauticvisibility',paint);
 // Native activity explicitly marks the dashboard foreground state, even in a paused WebView.
 window.nauticTidalForeground=v=>{foreground=v===true||v==='true';if(foreground)paint();else{hide();paintWelcome();}};
 (window.nauticEvery||setInterval)(paint,5000,true);
})();
