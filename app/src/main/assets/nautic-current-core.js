/* Nautic — indicative tidal current, never a navigation/safety decision source.
 * Nantes methods: Nantes Saint-Nazaire Port, tables 1, 2 and 5, feb. 2025.
 * https://www.nantes.port.fr/fr/le-port-en-direct/horaires-des-marees
 * Flow observations: Hub'Eau / Vigicrues, station Montjean M530001010.
 * The supported range is deliberately limited to the documented 200–1000 m³/s
 * and coefficients 45–95. No extrapolation across the no-flood regime.
 */
(function(root){
 const minute=60000,hour=60*minute,station={lat:47.19345,lon:-1.633667};
 const months=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
 const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 function localParts(t){return Object.fromEntries(fmt.formatToParts(t).filter(p=>p.type!=='literal').map(p=>[p.type,+p.value]));}
 function paris(y,m,d,h,mi){const target=Date.UTC(y,m-1,d,h,mi);let t=target;for(let i=0;i<3;i++){const p=localParts(t);t+=target-Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute);}const p=localParts(t);return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)===target?t:NaN;}
 function parseTable(rows){let day=null,out=[];for(const raw of rows){const cells=raw.map(x=>String(x).trim()),i=cells.findIndex(x=>/^(BM|PM)$/.test(x));if(i<0)continue;const date=cells.slice(0,i).join(' ').match(/\b(\d{1,2})\s+([a-zéûôîè]+)\s+(20\d\d)\b/i);if(date){const month=months.indexOf(date[2].toLowerCase());day=month<0?null:[+date[3],month+1,+date[1]];}if(!day||cells.length-i!==12)continue;const type=cells[i],coef=type==='PM'&&/^\d{2,3}$/.test(cells[i+1])?+cells[i+1]:null,parseClock=x=>{const m=x.match(/^(\d{1,2})\s*h\s*(\d{2})$/);return m&&+m[1]<24&&+m[2]<60?+m[1]*60+ +m[2]:null;},ref=parseClock(cells[i+2]),local=parseClock(cells[i+10]);if(ref===null||local===null)continue;let delta=local-ref;if(delta>720)delta-=1440;if(delta< -720)delta+=1440;if(Math.abs(delta)>180)continue;const base=paris(...day,Math.floor(ref/60),ref%60);if(!Number.isFinite(base))continue;out.push({type,coef,time:base+delta*minute});}return out.sort((a,b)=>a.time-b.time).filter((x,i,a)=>i===0||x.time!==a[i-1].time);}
 function fromHtml(html,DOMParser){const doc=new DOMParser().parseFromString(html,'text/html'),all=[];for(const table of doc.querySelectorAll('table')){const header=table.textContent;if(!/Saint.Nazaire/i.test(header)||!/Nantes/i.test(header)||!/Cordemais/i.test(header))continue;const lines=[...table.querySelectorAll('tr')].map(tr=>[...tr.cells].map(td=>td.textContent));all.push(...parseTable(lines));}return all.sort((a,b)=>a.time-b.time).filter((x,i,a)=>i===0||x.time!==a[i-1].time);}
 function flows(payload){if(!Array.isArray(payload?.data))return [];return payload.data.flatMap(x=>{const t=Date.parse(x.date_obs),v=x.resultat_obs;if(x.grandeur_hydro!=='Q'||typeof v!=='number'||!Number.isFinite(t)||v<0||x.code_station&&x.code_station!=='M530001010'||x.libelle_qualification_obs&&/incorrect|doute/i.test(x.libelle_qualification_obs))return [];return [{t,q:v/1000}];}).sort((a,b)=>a.t-b.t);}
 function flowAt(obs,t){let best=null;for(const p of obs)if(Math.abs(p.t-t)<=90*minute&&(!best||Math.abs(p.t-t)<Math.abs(best.t-t)))best=p;return best?.q??null;}
 const lerp=(a,b,f)=>a+(b-a)*f;
 // Table 5: coefficient / flow, flood offset range (min), flood max knots,
 // ebb offset range (min), ebb max knots. Times relative to low/high water respectively.
 const rows={45:[[20,40,1.7,20,30,1.5],[0,0,1.0,20,30,2.0]],70:[[15,30,2.2,20,30,2.0],[0,0,1.6,30,45,2.2]],95:[[40,60,2.8,15,30,2.2],[0,20,2.0,30,45,2.5]]};
 function correction(coef,q){if(!Number.isFinite(coef)||!Number.isFinite(q)||coef<45||coef>95||q<200||q>1000)return null;const a=coef<=70?45:70,b=a+25,f=(coef-a)/25,g=(q-200)/800;return rows[a][0].map((x,i)=>lerp(lerp(x,rows[a][1][i],g),lerp(rows[b][0][i],rows[b][1][i],g),f));}
 const flowTable=[[200,0,0],[500,-2,11],[600,-3,12],[700,-3,13],[800,-3,14],[900,-4,14],[1000,-4,15]];
 function tidalCorrection(type,q){for(let i=1;i<flowTable.length;i++){const a=flowTable[i-1],b=flowTable[i];if(q>=a[0]&&q<=b[0]){const k=type==='PM'?1:2;return lerp(a[k],b[k],(q-a[0])/(b[0]-a[0]));}}return null;}
 function reversals(tides,obs){const output=[];for(let i=0;i<tides.length;i++){let tide=tides[i],coef=tide.coef;if(tide.type==='BM'){const next=tides[i+1];if(next?.type!=='PM'||next.time-tide.time>9*hour)continue;coef=next.coef;}const q=flowAt(obs,tide.time-14*hour),c=correction(coef,q);if(!c)continue;const off=tide.type==='BM'?0:3,shift=tidalCorrection(tide.type,q);const lo=tide.time+(shift+c[off])*minute,hi=tide.time+(shift+c[off+1])*minute;output.push({type:tide.type,direction:tide.type==='BM'?'flot':'jusant',lo,hi,time:(lo+hi)/2,maxKmh:c[off+2]*1.852});}return output.sort((a,b)=>a.time-b.time);}
 // Published high/low water is independent from hydraulic current and its range limits.
 function tidalPhase(tides,now){const prev=tides.filter(e=>e.time<=now).at(-1),next=tides.find(e=>e.time>now);if(!prev||!next||prev.type===next.type||next.time-prev.time>10*hour)return null;return {rising:next.type==='PM',next,prev};}
 function nextPublishedTide(tides,now){return tides.find(e=>e.time>now&&e.time-now<=10*hour)||null;}
 // The active and following water-level intervals come only from the published
 // high/low water table, irrespective of measured or estimated flow.
 function tidalWindows(tides,now){
  const phase=tidalPhase(tides,now);if(!phase)return null;
  const current={start:phase.prev.time,end:phase.next.time};
  const next=tides.find(e=>e.time>phase.next.time);
  const following=next&&next.type!==phase.next.type&&next.time-phase.next.time<=10*hour?{start:phase.next.time,end:next.time}:null;
  return {rising:phase.rising?current:following,falling:phase.rising?following:current,active:phase.rising?'rising':'falling'};
 }
 function forecast(events,now){
  const prev=events.filter(e=>e.time<=now).at(-1),next=events.find(e=>e.time>now);
  if(!prev||!next||prev.type===next.type||next.time-prev.time>10*hour||now-prev.time>10*hour)return null;
  const later=events.find(e=>e.time>next.time&&e.type===prev.type&&e.time-next.time<=10*hour);
  const transition=now<=prev.hi?prev:now>=next.lo?next:null;
  return {direction:transition?'étale probable':prev.direction,maxKmh:transition?null:prev.maxKmh,prev,next,nextSame:later||null,uncertain:!!transition,transition};
 }
 // Presentation only: interpolate confidence/phase colours, NEVER current
 // velocity. Table 5 supplies an interval, not an observed slack-water time.
 // During the middle of the uncertain interval both arrows are muted.
 function currentTones(state,t){
  const inactive=.28,active=.86,neutral=.43;
  if(!state?.prev||!state?.next)return {rising:neutral,falling:neutral,mode:'unknown'};
  const key=e=>e.direction==='flot'?'rising':'falling';
  const event=state.transition||(t>=state.next.lo-15*minute?state.next:state.prev.hi===state.prev.lo&&t<=state.prev.hi+10*minute?state.prev:null);
  const output={rising:inactive,falling:inactive,mode:event?'turning':'established'};
  if(!event){output[key(state.prev)]=active;return output;}
  const incoming=key(event),outgoing=incoming==='rising'?'falling':'rising';
  if(t<event.lo){const f=Math.max(0,Math.min(1,1-(event.lo-t)/(15*minute)));output[outgoing]=lerp(active,.55,f);output[incoming]=inactive;return output;}
  if(event.hi<=event.lo){const f=Math.max(0,Math.min(1,(t-event.hi)/(10*minute)));output[incoming]=lerp(neutral,active,f);output[outgoing]=lerp(neutral,inactive,f);return output;}
  const f=Math.max(0,Math.min(1,(t-event.lo)/(event.hi-event.lo)));
  if(f<=.5){output[outgoing]=lerp(.55,neutral,2*f);output[incoming]=lerp(inactive,neutral,2*f);}
  else{output[outgoing]=lerp(neutral,inactive,2*f-1);output[incoming]=lerp(neutral,active,2*f-1);}
  return output;
 }
 // A fixed-width colour bubble is a phase clock, not a velocity estimate.
 function currentBubble(state,t){
  if(!state?.prev||!state?.next)return {center:45,opacity:0,mode:'unknown'};
  const span=state.next.time-state.prev.time;
  if(span<=0)return {center:45,opacity:0,mode:'unknown'};
  const f=Math.max(0,Math.min(1,(t-state.prev.time)/span));
  const strength=Math.sin(Math.PI*f),sign=state.prev.direction==='flot'?-1:1;
  return {center:45+sign*32*strength,opacity:.22+.7*strength,mode:state.transition?'turning':'established'};
 }
 // The water-level tide clock is independent of hydraulic current.
 // Published high/low water events are sufficient, even when discharge or
 // the current's direction cannot be established. This is not a current
 // direction, reversal, or speed prediction.
 function tideBubble(phase,t){
  if(!phase?.prev||!phase?.next)return {center:45,opacity:0,mode:'unknown'};
  const span=phase.next.time-phase.prev.time;
  if(span<=0||t<phase.prev.time||t>phase.next.time)return {center:45,opacity:0,mode:'unknown'};
  const f=(t-phase.prev.time)/span,strength=Math.sin(Math.PI*f);
  return {center:45+(phase.rising?-1:1)*32*strength,opacity:.30+.62*strength,mode:'tide'};
 }
 // During one phase the comet head always faces its active tip, including
 // when the fixed-width phase clock returns towards the centre.
 function cometStyle(bubble){
  const center=bubble.center,sign=center<45?-1:1;
  const known=bubble.mode!=='unknown';
  const position=Math.min(1,Math.abs(center-45)/32);
  const strength=known?Math.min(1,position/.42)*(bubble.mode==='turning'?.2:1):0;
  const neutral=[0,.12,.55,.92,.55,.12,0],comet=[0,.035,.16,.60,1,.92,0];
  return {x1:center-sign*32,x2:center+sign*32,
   blueOpacity:.18+.74*(1-strength),
   redOpacity:known?.12+.86*strength:0,
   redBlur:1.75*(1-strength),
   stops:neutral.map((v,i)=>v+(comet[i]-v)*strength)};
 }
 // Test geographic water polygons independently of their rendered colour
 // and opacity. Ignore holes (islands), invalid geometry and unmapped land.
 function waterIndex(geometries){
  const indexed=[];
  for(const geometry of geometries||[]){
   const polygons=geometry?.type==='Polygon'?[geometry.coordinates]:geometry?.type==='MultiPolygon'?geometry.coordinates:[];
   for(const polygon of polygons){
    if(!Array.isArray(polygon?.[0])||polygon[0].length<4||!polygon.every(r=>Array.isArray(r)&&r.length>=4&&r.every(p=>Number.isFinite(p?.[0])&&Number.isFinite(p?.[1]))))continue;
    let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;
    for(const [x,y] of polygon[0]){west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,y);north=Math.max(north,y);}
    indexed.push({polygon,west,east,south,north});
   }
  }
  const inRing=(p,ring)=>{let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p.lat)!==(b[1]>p.lat)&&p.lon<(b[0]-a[0])*(p.lat-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;};
  return {size:indexed.length,contains:p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)&&indexed.some(({polygon,west,east,south,north})=>p.lon>west&&p.lon<east&&p.lat>south&&p.lat<north&&inRing(p,polygon[0])&&!polygon.slice(1).some(ring=>inRing(p,ring)))};
 }
 // Screen-space placement follows the mapped river axis. Search laterally
 // for the actual wetted channel, and reduce the complete arrow as needed.
 // All footprint samples must be confirmed water, never only its centre.
 function placeArrow(candidates,waterAt,free){
  if(typeof waterAt!=='function')return null;
  const footprint=[[-44,0],[-20,-14],[-20,14],[-32,-7],[-32,7],[-10,-6],[-10,6],[0,0],[0,-6],[0,6],[10,-6],[10,6],[20,-14],[20,14],[32,-7],[32,7],[44,0]];
  const distinct=[],seen=new Set();for(const p of candidates||[]){const key=Math.round(p.q.x/5)+','+Math.round(p.q.y/5);if(seen.has(key))continue;seen.add(key);distinct.push(p);if(distinct.length>=32)break;}
  let centers=0,checks=0;
  for(const offset of [0,8,-8,16,-16,28,-28,42,-42])for(const p of distinct){
   if(checks>=64)return null;
   const {q,ux,uy,width}=p;
   // limit shifts at regional zoom, when an apparent channel is only pixels wide
   if(Math.abs(offset)>Math.max(8,Math.min(42,width*.8)))continue;
   if(++centers>288)return null;
   const center={x:q.x-offset*uy,y:q.y+offset*ux};
   const wet=waterAt([[center.x,center.y]]);if(wet===null)return null;if(wet!==true)continue;
   for(const wanted of [width,width*.75,width*.5,width*.34,10]){
    const scale=Math.max(10,Math.min(68,wanted))/90;
    const points=footprint.map(([u,v])=>[center.x+scale*(u*ux-v*uy),center.y+scale*(u*uy+v*ux)]);
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),bounds={left:Math.min(...xs),top:Math.min(...ys),right:Math.max(...xs),bottom:Math.max(...ys)};
    if(!free(bounds))continue;if(++checks>64)return null;
    const fits=waterAt(points);if(fits===null)return null;if(fits===true)return {...p,q:center,scale};
   }
  }
  return null;
 }
 const rad=x=>x*Math.PI/180;
 function distance(a,b){return Math.hypot((a.lon-b.lon)*Math.cos(rad((a.lat+b.lat)/2)),a.lat-b.lat)*111195;}
 function projection(p,a,b){const k=Math.cos(rad(p.lat)),x=(b.lon-a.lon)*k,y=b.lat-a.lat,t=Math.max(0,Math.min(1,((p.lon-a.lon)*k*x+(p.lat-a.lat)*y)/(x*x+y*y||1)));const q={lat:a.lat+(b.lat-a.lat)*t,lon:a.lon+(b.lon-a.lon)*t};return {...q,d:distance(p,q),t};}
 const finite=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon);
 function osmEdges(elements){const edges=[];for(const e of elements||[]){const t=e.tags||{};if(e.type!=='way'||!Array.isArray(e.geometry)||t.tidal==='no')continue;const tidal=t.tidal==='yes'||t.waterway==='tidal_channel';if(!tidal&&t.waterway!=='river')continue;for(let i=1;i<e.geometry.length;i++)if(finite(e.geometry[i-1])&&finite(e.geometry[i]))edges.push({a:e.geometry[i-1],b:e.geometry[i],waterway:t.name||'',waterwayKind:t.waterway,...(tidal?{tidal:true}:{})});}return edges;}
 // The bundled EuRIS navigable routes are a positioning fallback, not an
 // authoritative direction of flow. Only use the named Loire near Nantes.
 function referenceFairways(elements){
  const out=[];for(const e of elements||[]){if(e.tags?.waterway!=='fairway'||!/^\s*(?:La )?Loire\s*$/i.test(e.tags?.name||'')||!Array.isArray(e.geometry))continue;
   for(let i=1;i<e.geometry.length;i++){const a=e.geometry[i-1],b=e.geometry[i];if(finite(a)&&finite(b)&&(distance(a,station)<14000||distance(b,station)<14000))out.push({a,b,waterway:'Loire',waterwayKind:'fairway',directionKnown:false});}
  }return out;
 }
 // These are coarse candidate regions ONLY. Require the nearby named river for inference,
 // except for the immediate Nantes reference vicinity and positively tagged tidal edges.
 const zones=[['Loire',47.12,47.38,-2.36,-1.34],['Seine',49.26,49.57,-.2,1.18],['Gironde',44.83,45.64,-1.2,-.44],['Garonne',44.67,45.13,-.78,-.43],['Dordogne',44.82,45.15,-.65,-.16],['Vilaine',47.42,47.63,-2.55,-2.25],['Rance',48.51,48.66,-2.1,-1.92],['Adour',43.43,43.56,-1.56,-1.39],['Escaut|Schelde',51.02,51.47,3.55,4.52]];
 function context(p,edges=[]){if(!finite(p))return null;const local=distance(p,station)<=9500,candidates=[];for(const e of edges){if(!finite(e.a)||!finite(e.b)||e.tidal===false)continue;const q=projection(p,e.a,e.b);if(q.d>(local?3500:1500))continue;const label=String(e.waterway||'');const zone=zones.find(([name,s,n,w,east])=>q.lat>=s&&q.lat<=n&&q.lon>=w&&q.lon<=east&&new RegExp('(?:^|\\b)('+name+')(?:\\b|$)','i').test(label));if(q.d>1500&&zone?.[0]!=='Loire')continue;if(e.tidal===true||zone)candidates.push({...q,edge:e,zone:zone?.[0]||null});}candidates.sort((a,b)=>a.d-b.d);const closest=(local&&candidates.find(c=>c.zone==='Loire'&&['river','tidal_channel'].includes(c.edge.waterwayKind)))||(local&&candidates.find(c=>c.zone==='Loire'))||candidates[0];if(closest){const kind=local&&closest.zone==='Loire'?'nantes':'tidal';return {kind,nantesReference:local,anchor:closest,edge:closest.edge,anchors:candidates.filter(c=>kind==='nantes'?c.zone==='Loire':c.edge.waterway===closest.edge.waterway)};}if(local)return {kind:'nantes',anchor:null,edge:null,anchors:[]};return null;}
 function countdown(t,now){if(!Number.isFinite(t))return '—';const m=Math.max(0,Math.round((t-now)/minute/5)*5);return m<60?`${m} min`:`${Math.floor(m/60)} h ${String(m%60).padStart(2,'0')}`;}
 const api={osmEdges,referenceFairways,parseTable,fromHtml,flows,flowAt,correction,tidalCorrection,reversals,forecast,currentTones,currentBubble,tideBubble,cometStyle,waterIndex,placeArrow,tidalPhase,nextPublishedTide,tidalWindows,context,countdown,distance,projection,station};root.NauticCurrentCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
