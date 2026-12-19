/* One lightweight display, no alerts, no input capture, no background requests. */
(()=>{
 const C=window.NauticCurrentCore,wrap=document.getElementById('mapWrap');if(!C||!wrap)return;
 const chip=document.createElement('div');chip.id='nauticTidalStatus';chip.hidden=true;chip.setAttribute('role','status');chip.setAttribute('aria-live','off');wrap.append(chip);
 const marker=document.createElement('div');marker.id='nauticTidalArrows';marker.hidden=true;marker.setAttribute('aria-hidden','true');wrap.append(marker);
 // The times describe water levels; the colour describes the estimated current. SVG geometry follows
 // the projected centreline, including in the inclined view; captions stay upright.
 marker.innerHTML='<svg viewBox="-88 -34 176 68" width="176" height="68"><g id="tidalAxis"><path id="tidalRising" d="M-86 0 -66 -16 -66 -13 -3 -13 -3 13 -66 13 -66 16Z"/><path id="tidalFalling" d="M86 0 66 -16 66 -13 3 -13 3 13 66 13 66 16Z"/></g><g class="tidal-phase-label" id="tidalRisingLabel"><text y="-1"></text><text class="tidal-hours" y="9"></text></g><g class="tidal-phase-label" id="tidalFallingLabel"><text y="-1"></text><text class="tidal-hours" y="9"></text></g></svg>';
 const style=document.createElement('style');style.textContent=`#mapWrap #nauticTidalStatus{position:absolute;z-index:738;pointer-events:none;padding:3px 6px;border-radius:6px;width:max-content;max-width:min(225px,calc(100% - 84px));font-size:10px;line-height:1.2;color:#deeff3;background:var(--nautic-map-control,#103746cc);white-space:pre-line;overflow-wrap:anywhere}#mapWrap #nauticTidalStatus[data-unavailable=true]{color:#ffe3a2}#mapWrap #nauticTidalArrows{position:absolute;z-index:735;width:176px;height:68px;pointer-events:none;transform-origin:center}#mapWrap #nauticTidalArrows[data-placement=status]{position:relative;inset:auto!important;transform:none!important;width:144px;height:48px;margin:0 auto}#nauticTidalArrows[data-placement=status] svg{width:100%;height:auto}#nauticTidalArrows svg{display:block;overflow:visible}#nauticTidalArrows path{fill:#083a68;stroke:#f2fbff;stroke-width:1;stroke-linejoin:round;opacity:.43;transition:opacity .6s,fill .6s}#nauticTidalArrows text{fill:#fff;stroke:#092a4b;stroke-width:2px;paint-order:stroke;font:600 10px sans-serif;text-anchor:middle}#nauticTidalArrows text.tidal-hours{font-size:9px;font-weight:500}#nauticTidalArrows[hidden],#nauticTidalStatus[hidden]{display:none!important}`;document.head.append(style);
 let fix=typeof latest!=='undefined'?latest:null,context=null,lastCtx=0,lastAttempt=0,request=0,pending=false,received=0,tidesReceived=0,tides=[],obs=[],events=[],foreground=true,osm=[],osmRequest=0,osmAttempt=0,osmCenter=null;
 const now=()=>Date.now(),validFix=()=>fix&&Number.isFinite(fix.t)&&now()-fix.t<1800000&&fix.acc<=500,freshFix=()=>validFix()&&now()-fix.t<120000&&fix.acc<=100,nantesReference=()=>context?.kind==='nantes'||context?.nantesReference;
 function hide(){chip.hidden=true;marker.hidden=true;}
 let fairwaySource=null,fairwayEdges=[];
 const network=()=>{
  const data=window.nauticAISNetwork?.(),local=data?.local?.edges||[];
  if(!fix||C.distance(fix,C.station)>9500)return [...local,...osm];
  if(data?.elements&&data.elements!==fairwaySource){fairwaySource=data.elements;fairwayEdges=C.referenceFairways(data.elements);}
  return [...local,...osm,...(window.nauticMapTidalEdges?.()||[]),...fairwayEdges];
 };
 function detect(){if(!validFix()){context=null;return;}if(now()-lastCtx<5000&&context)return;context=C.context(fix,network());lastCtx=now();}
 function loadWaterways(){const bridge=window.NauticAndroid;if(!bridge?.tidalWaterways||!validFix()||context?.edge&&context.edge.directionKnown!==false&&['river','tidal_channel'].includes(context.edge.waterwayKind)&&(!context.nantesReference||context.kind==='nantes')||now()-osmAttempt<30*60000||osmCenter&&C.distance(fix,osmCenter)<3500&&now()-osmAttempt<6*3600000)return;osmAttempt=now();osmCenter={lat:Math.round(fix.lat*100)/100,lon:Math.round(fix.lon*100)/100};try{bridge.tidalWaterways(++osmRequest,osmCenter.lat,osmCenter.lon,context?.kind==='nantes');}catch(_){}}
 window.nauticTidalWaterwaysResult=raw=>{try{const r=JSON.parse(raw);if(r.request!==osmRequest||!Array.isArray(r.elements))return;osm=C.osmEdges(r.elements);lastCtx=0;paint();}catch(_){}};
 function load(){if(!nantesReference()||pending||now()-lastAttempt<(tides.length?20:5)*60000||document.hidden||!foreground)return;lastAttempt=now();const bridge=window.NauticAndroid;if(!bridge?.tidalCurrentNantes)return;pending=true;const id=++request;try{bridge.tidalCurrentNantes(id,!tides.length||now()-tidesReceived>12*3600000||tides.at(-1)?.time-now()<18*3600000);}catch(_){pending=false;}setTimeout(()=>{if(request===id)pending=false;},40000);}
 window.nauticTidalCurrentResult=raw=>{try{const r=JSON.parse(raw);if(r.request!==request)return;pending=false;if(typeof r.html==='string'){const parsed=C.fromHtml(r.html,DOMParser);if(parsed.length){tides=parsed;tidesReceived=now();}}const flow=C.flows(r.flow);if(flow.length){obs=flow;received=now();}events=C.reversals(tides,obs);paint();}catch(_){pending=false;}};
 const visible=el=>{if(!el||el.hidden||el===chip||el===marker)return false;const css=getComputedStyle(el);return css.display!=='none'&&css.visibility!=='hidden'&&el.getBoundingClientRect().width>0;};
 const rect=(el)=>el.getBoundingClientRect();const intersects=(a,b,pad=3)=>a.left<b.right+pad&&a.right>b.left-pad&&a.top<b.bottom+pad&&a.bottom>b.top-pad;
 function obstacles(){return [...wrap.querySelectorAll('button,.mapWidget,#mapBoat,#nauticDestinationStatus,#nauticTripProgress,.sondeur-tools,.nautic-walk,.leaflet-popup,.maplibregl-popup,.leaflet-control,.maplibregl-ctrl,.nautic-ais-map-marker,.nautic-ais-icon,.nautic-work-marker,.nautic-bakery')].filter(visible).map(rect);}
 function free(r,b,used){return r.left>=b.left+4&&r.right<=b.right-4&&r.top>=b.top+4&&r.bottom<=b.bottom-4&&!used.some(x=>intersects(r,x));}
 function placeChip(b,used){const size=rect(chip),gps=document.getElementById('mapGps'),ais=document.getElementById('aisTrafficStatus'),dest=document.getElementById('nauticDestination');const candidates=[];for(const e of [ais,gps])if(visible(e)){const r=rect(e);candidates.push([r.left,r.bottom+5],[r.left,r.top-size.height-5]);}if(visible(dest)){const r=rect(dest);candidates.push([r.left,r.bottom+5]);}candidates.push([b.left+8,b.bottom-size.height-8],[b.left+8,b.top+80],[b.left+8,b.top+104]);for(let y=b.bottom-size.height-8;y>=b.top+40;y-=24){candidates.push([b.left+8,y],[b.right-size.width-52,y]);}for(const [x,y] of candidates){if(free({left:x,top:y,right:x+size.width,bottom:y+size.height},b,used)){chip.style.left=Math.round(x-b.left)+'px';chip.style.top=Math.round(y-b.top)+'px';return;}}
  // Don't lose the status because a vessel overlaps it: try again against fixed controls only.
  const fixed=[...wrap.querySelectorAll('button,.mapWidget,#nauticDestinationStatus,#nauticTripProgress,.sondeur-tools,.leaflet-control,.maplibregl-ctrl,#nauticMapScale')].filter(visible).map(rect);
  for(const [x,y]of candidates){if(free({left:x,top:y,right:x+size.width,bottom:y+size.height},b,fixed)){chip.style.left=Math.round(x-b.left)+'px';chip.style.top=Math.round(y-b.top)+'px';return;}}
  // Compact fallback above the lower GPS strip, rather than a silent disappearance.
  const g=visible(gps)?rect(gps):null;chip.style.left='8px';chip.style.top=Math.round(Math.max(4,(g?g.top:b.bottom-8)-b.top-size.height-6))+'px';
 }
 const tidalClock=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),localTime=t=>tidalClock.format(t);
 function drawMarker(windows,state,ux,uy,angle){
  marker.dataset.phase=windows.active;marker.querySelector('#tidalAxis').setAttribute('transform',`rotate(${angle})`);
  const tones=C.currentTones(state,now());marker.dataset.current=tones.mode;
  for(const [key,id] of [['rising','tidalRising'],['falling','tidalFalling']]){
   const path=marker.querySelector('#'+id),v=tones[key],f=Math.max(0,Math.min(1,(v-.28)/(.86-.28)));
   path.style.opacity=v.toFixed(2);path.style.fill=`rgb(${Math.round(20-12*f)},${Math.round(52+32*f)},${Math.round(83+48*f)})`;
  }
  const language=window.NauticCatalog?.language()||'fr',labels=({fr:['Montée','Descente'],en:['Rising','Falling'],nl:['Stijgend','Dalend']})[language]||['Montée','Descente'];
  for(const [i,key] of ['rising','falling'].entries()){
   const item=marker.querySelector(i?'#tidalFallingLabel':'#tidalRisingLabel'),offset=i?45:-45,period=windows[key];
   item.setAttribute('transform',`translate(${ux*offset} ${uy*offset})`);
   const nodes=item.querySelectorAll('text');nodes[0].textContent=labels[i];nodes[1].textContent=period?localTime(period.start)+'–'+localTime(period.end):'—';
  }
  marker.hidden=false;
 }
 function paintMarker(windows,state,b,used){
  marker.hidden=true;const project=window.nauticMapPOIProject;
  if(!project||!context?.edge)return false;
  const list=context.anchors?.length?context.anchors:[context.anchor];
  // Try the closest mapped points first, then other visible portions of the
  // same waterway. Short OSM segments are not an obstacle to showing the marker.
  const projected=[];
  for(const a of list){
   if(!a)continue;const e=a.edge||context.edge;if(!e||!['river','tidal_channel','fairway'].includes(e.waterwayKind))continue;
   const p=project(a),p1=project(e.a),p2=project(e.b);
   if(!p||!p1||!p2||![p.x,p.y,p1.x,p1.y,p2.x,p2.y].every(Number.isFinite))continue;
   const dx=p2.x-p1.x,dy=p2.y-p1.y,len=Math.hypot(dx,dy);if(len<.1)continue;
   const ux=dx/len,uy=dy/len,angle=Math.atan2(dy,dx)*180/Math.PI;
   const points=[p];
   for(const d of [24,-24,48,-48,72,-72]){
    const x=p.x+ux*d,y=p.y+uy*d,t=((x-p1.x)*ux+(y-p1.y)*uy)/len;if(t>=0&&t<=1)points.push({x,y});
   }
   for(const f of [.25,.5,.75])points.push({x:p1.x+dx*f,y:p1.y+dy*f});
   const halfW=Math.max(86*Math.abs(ux)+16*Math.abs(uy),45*Math.abs(ux)+36),halfH=Math.max(86*Math.abs(uy)+16*Math.abs(ux),45*Math.abs(uy)+12);
   for(const q of points){if(q.x>=0&&q.x<=b.width&&q.y>=0&&q.y<=b.height)projected.push({q,e,ux,uy,angle,halfW,halfH});}
  }
  for(const scale of [1,.84,.7])for(const p of projected){
   const {q,e,ux,uy,angle,halfW,halfH}=p,x=b.left+q.x,y=b.top+q.y;
   if(!free({left:x-halfW*scale,top:y-halfH*scale,right:x+halfW*scale,bottom:y+halfH*scale},b,used))continue;
   marker.dataset.placement='river';marker.style.left=Math.round(q.x-88)+'px';marker.style.top=Math.round(q.y-34)+'px';marker.style.transform=`scale(${scale})`;
   drawMarker(windows,e.waterwayKind==='river'&&e.directionKnown!==false?state:null,ux,uy,angle);return true;
  }
  return false;
 }
 function paint(){if(!foreground||document.hidden||wrap.classList.contains('nautic-no-chart')||!validFix()||window.nauticMapInteracting){hide();return;}detect();loadWaterways();if(!context){hide();return;}load();const state=context.kind==='nantes'&&now()-fix.t<120000&&received&&now()-received<=2*3600000&&now()-obs.at(-1)?.t<=2*3600000?C.forecast(events,now()):null;
  const phase=nantesReference()?C.tidalPhase(tides,now()):null;
  chip.hidden=false;chip.dataset.unavailable=String(!phase&&!state);
  const tideLine=phase?`Nantes · marée ${phase.rising?'montante':'descendante'} · ${phase.next.type} ${localTime(phase.next.time)}`:(nantesReference()?(pending?'Nantes · marée : recherche…':'Nantes · horaires de marée indisponibles'):'Marée probable');
  const currentLine=state?(state.transition?`Courant estim. · renverse possible · ${localTime(state.transition.lo)}–${localTime(state.transition.hi)}`:`Courant estim. ${state.direction==='flot'?'flot vers amont':'jusant vers aval'} · renverse ≈ ${C.countdown(state.next.time,now())}${state.maxKmh===null?'':' · max. ≈ '+state.maxKmh.toFixed(1).replace('.',',')+' km/h'}`):'courant non renseigné';
  chip.textContent=tideLine+(!freshFix()?' · GPS ancien/imprécis':'')+'\n'+currentLine;chip.title='Horaires : Port Nantes Saint-Nazaire. Courant indicatif au point de référence de Nantes : Port et Hub’Eau. Les plages horaires des flèches concernent la marée ; leur couleur représente une estimation de la phase du courant, jamais une vitesse ni une mesure. Hors limites documentées, les deux flèches restent atténuées.';
  const b=rect(wrap),used=obstacles();if(marker.parentElement!==wrap)wrap.append(marker);marker.hidden=true;placeChip(b,used);
  const windows=(nantesReference()?C.tidalWindows(tides,now()):null)||{rising:null,falling:null,active:'unknown'};
  if(!paintMarker(windows,state,b,[...used,rect(chip)])){
   // If the GPS/river geometry is outside the visible chart, retain the
   // time readout without inventing a position or a direction on land.
   marker.dataset.placement='status';marker.style.left='';marker.style.top='';marker.style.transform='';
   chip.append(document.createTextNode('\nRepère non localisé'),marker);drawMarker(windows,null,1,0,0);placeChip(b,used);
  }
 }
 window.addEventListener('nauticgpsfix',e=>{fix=e.detail;if(now()-lastCtx>=5000){detect();paint();}});window.addEventListener('nauticmapbusy',hide);window.addEventListener('nauticmapidle',paint);window.addEventListener('nauticmapfollow',paint);window.addEventListener('resize',paint);window.addEventListener('nautic-language-change',paint);document.addEventListener('visibilitychange',paint);window.addEventListener('nauticvisibility',paint);
 // Native activity explicitly marks the dashboard foreground state, even in a paused WebView.
 window.nauticTidalForeground=v=>{foreground=v===true||v==='true';if(foreground)paint();else hide();};
 (window.nauticEvery||setInterval)(paint,5000,true);
})();
