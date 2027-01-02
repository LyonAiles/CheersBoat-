/* Captain's desk: persistent arrangement, fixed wall fittings and local instruments. */
(function(root){
 'use strict';
 const items=['Boussole marine','Compas à pointes','Rose des vents','Parchemin','Sextant','Longue-vue','Sablier','Journal relié','Plume','Encrier','Lanterne','Cloche de bord','Carte marine','Baromètre','Chronomètre','Cordage'];
 const fixed=new Set([3,12,14]),key='cheersboat-journal-layout-v1',notesKey='cheersboat-journal-notes-v1',clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),scale=n=>clamp(n,.4,2.6);
 // Lionel's arrangement is the starting composition on a new installation.
 const composition=[[.87,.94,1,true],[.28,.61,.8],[.16,.89,.95],[.17,.58,1.25],[.75,.29,1.8],[.71,.86,2.6],[.87,.94,1,true],[.62,.64,2.4],[.88,.41,1.15],[.81,.48,1],[.29,.35,2.5],[.13,.08,1],[.18,.68,1.5],[.37,.16,1.4],[.10,.77,.85],[.87,.94,1,true]];
 function defaults(){return composition.map(([x,y,s,pile],i)=>({id:i+1,x,y,z:i+1,pile:!!pile,scale:s,depthY:y}));}
 function restore(raw){
  let saved;try{saved=JSON.parse(raw);}catch(_){}if(!Array.isArray(saved))return defaults();
  return defaults().map(d=>{const s=saved.find(v=>v?.id===d.id);if(!s||!Number.isFinite(s.x)||!Number.isFinite(s.y))return d;const modern=Number.isFinite(s.scale);const y=clamp(modern?s.y:.26+.74*s.y,0,1);
   if(fixed.has(d.id)&&(s.pile||(d.id===3?(s.x>.4||y<.75):y>.26)))return d;
   return {...d,x:clamp(s.x,0,1),y,z:Number.isFinite(s.z)?clamp(s.z,0,100000):d.z,pile:!fixed.has(d.id)&&s.pile===true,scale:modern?scale(s.scale):1,depthY:Number.isFinite(s.depthY)?clamp(s.depthY,0,1):y};});
 }
 // The saved manual size is the reference; perspective never compounds on reload.
 function apparentSize(p){return p.scale*(fixed.has(p.id)?1:1+.22*(p.y-p.depthY));}
 function store(layout){layout.slice().sort((a,b)=>a.z-b.z).forEach((p,i)=>{p.z=i+1;});try{root.localStorage.setItem(key,JSON.stringify(layout));}catch(_){}}
 function read(){try{return restore(root.localStorage.getItem(key));}catch(_){return defaults();}}
 // Only a drop onto the actual pile stacks an object; the frame edges remain free.
 function pileZone(x,y){return ((x-.845)/.085)**2+((y-.94)/.045)**2<=1;}
 // Visible silhouettes in each 250px atlas tile, rather than transparent square padding.
 const silhouette=[[23,7,228,240],[26,6,193,246],[20,23,228,233],[12,21,236,234],[13,7,238,239],[15,17,236,233],[53,7,195,239],[14,9,238,241],[17,5,238,242],[28,6,216,232],[52,4,198,239],[29,5,200,236],[8,20,247,233],[14,9,233,237],[4,2,236,238],[8,29,240,239]];
 function edgePosition(p,rect,width,height){
  const [l,t,r,b]=fixed.has(p.id)?[0,0,250,250]:silhouette[p.id-1];
  const edge=(v,lo,hi,size,total)=>total?clamp(v,Math.min(.49,Math.max(0,(.5-lo/250)*size/total)),1-Math.min(.49,Math.max(0,(hi/250-.5)*size/total))):clamp(v,0,1);
  return {x:edge(p.x,l,r,width,rect.width),y:edge(p.y,t,b,height,rect.height)};
 }
 function stack(layout){const piled=layout.filter(p=>p.pile&&!fixed.has(p.id)).sort((a,b)=>a.z-b.z);piled.forEach((v,i)=>{v.x=.865-Math.min(i,8)*.008;v.y=.94-Math.min(i,8)*.004;});return piled.length;}
 function readNotes(){try{const v=JSON.parse(root.localStorage.getItem(notesKey)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(_){return {};}}
 function dateKey(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
 const finite=Number.isFinite;
 const fmt=(n,d=0)=>finite(n)?n.toLocaleString(undefined,{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
 const time=t=>finite(t)&&t>0?new Date(t).toLocaleString():'—';
 // Small per-day records, written only on confirmed GPS movement, independent
 // of optional route recording. Historic estimates never invent fuel or towns.
 const dayPrefix='cheersboat-journal-day-';
 const detailsKey='cheersboat-journal-details-v1';
 function readDetails(){try{const v=JSON.parse(root.localStorage.getItem(detailsKey)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(_){return {};}}
 const hasDetails=row=>row&&Object.values(row).some(v=>typeof v==='string'&&v.trim()!=='');
 function captureCounts(){try{const raw=root.NauticAndroid?.journalCaptureCounts?.();if(raw){const rows=JSON.parse(raw);if(rows&&typeof rows==='object'&&!Array.isArray(rows))return rows;}}catch(_){}return null;}
 const hasCaptures=(row)=>!!row&&(row.photos>0||row.videos>0);
 let dayPreview=null,previewSequence=0;
 if(root.document)root.nauticJournalDayPreview=raw=>{try{const data=JSON.parse(raw);if(!dayPreview||data.token!==dayPreview.token||!dayPreview.host.isConnected)return;dayPreview.apply(data);}catch(_){}};
 const weatherKey='cheersboat-journal-weather-v1';
 function readWeatherDays(){try{const data=JSON.parse(root.localStorage.getItem(weatherKey)||'{}');return data&&typeof data==='object'&&!Array.isArray(data)?data:{};}catch(_){return {};}}
 function recordWeather(w,t){if(!w||!finite(t)||t<=0||!finite(w.wind_speed_10m))return false;
  const day=dateKey(new Date(t)),data=readWeatherDays();if(data[day]?.t>=t)return false;
  const observed={};for(const k of ['wind_speed_10m','wind_gusts_10m','wind_direction_10m','temperature_2m','weather_code','pressure_msl'])if(finite(w[k]))observed[k]=w[k];
  data[day]={w:observed,t};try{root.localStorage.setItem(weatherKey,JSON.stringify(data));return true;}catch(_){return false;}
 }
 const weatherCondition=code=>!finite(code)?'':code===0?'Ciel dégagé':code<=2?'Éclaircies':code===3?'Ciel couvert':code<=48?'Brouillard':code<=67?'Pluie':code<=77?'Neige':code<=82?'Averses':code<=86?'Averses de neige':'Orages';

 const fix=p=>p&&finite(p.lat)&&finite(p.lon)&&finite(p.t);
 const point=p=>({lat:p.lat,lon:p.lon,t:p.t,...(finite(p.acc)?{acc:p.acc}:{}),...(finite(p.head)?{head:p.head}:{}),...(finite(p.speed)?{speed:p.speed}:{})});
 function recordLeg(from,to,d,fuel,tank,weather,weatherAt){
  if(!fix(from)||!fix(to)||!finite(d)||d<=0)return false;
  const seconds=(to.t-from.t)/1000;if(seconds<=0||seconds>120)return false;
  const day=dateKey(new Date(to.t)),key=dayPrefix+day;
  try{
   const previous=JSON.parse(root.localStorage.getItem(key)||'null');
   if(previous?.last?.t>=to.t)return false;
   const row={first:previous?.first||point(from),last:point(to),distance:(previous?.distance||0)+d,seconds:(previous?.seconds||0)+seconds,legs:(previous?.legs||0)+1};
   if(finite(fuel)&&fuel>=0)row.fuel=fuel;if(finite(tank)&&tank>0)row.tank=tank;
   if(weather&&finite(weatherAt)&&weatherAt<=to.t+1000){row.weather={...weather};row.weatherAt=weatherAt;}
   else if(previous?.weather){row.weather=previous.weather;row.weatherAt=previous.weatherAt;}

   root.localStorage.setItem(key,JSON.stringify(row));return true;
  }catch(_){return false;}
 }
 function gpsDistance(a,b){const r=Math.PI/180,x=(b.lat-a.lat)*r,y=(b.lon-a.lon)*r;return 12742000*Math.asin(Math.min(1,Math.sqrt(Math.sin(x/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(y/2)**2)));}
 function dayRecords(points=[]){
  const out={};try{for(let i=0;i<root.localStorage.length;i++){const key=root.localStorage.key(i);if(!key?.startsWith(dayPrefix))continue;const day=key.slice(dayPrefix.length),row=JSON.parse(root.localStorage.getItem(key));if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&fix(row?.first)&&fix(row?.last))out[day]=row;}}catch(_){}
  // Rebuild only dates without a durable summary from optional recorded points.
  const archived={};let previous=null;
  for(const p of points){if(!fix(p))continue;const day=dateKey(new Date(p.t)),row=archived[day]||(archived[day]={first:point(p),last:point(p),distance:0,seconds:0,legs:0,archived:true});
   if(previous&&dateKey(new Date(previous.t))===day){const dt=(p.t-previous.t)/1000,d=gpsDistance(previous,p);if(dt>0&&dt<=120&&d>0&&d<=200){row.distance+=d;row.seconds+=dt;row.legs++;}}
   row.last=point(p);previous=p;
  }
  for(const [day,row] of Object.entries(archived))if(!out[day])out[day]=row;
  return out;
 }
 const duration=seconds=>finite(seconds)?Math.floor(seconds/3600)+' h '+String(Math.floor(seconds%3600/60)).padStart(2,'0')+' min':'—';

 // The first double-page contains the latest records. A right swipe
 // reveals older records; a left swipe returns to the more recent ones.
 // Vertical scrolling, text entry, and multi-touch are not page turns.
 function pageSwipe(panel,spread,count,render,{initial=0,onClose}={}){
  panel.logbookSwipeDispose?.();
  const listeners=[];const on=(type,fn,opts)=>{panel.addEventListener(type,fn,opts);listeners.push([type,fn,opts]);};
  const total=()=>Math.max(1,typeof count==='function'?count():count);
  let index=clamp(initial,0,total()-1),gesture=null,swipeClick=null,multiTouch=false;
  const moving=()=>Array.from(spread.querySelectorAll('.logbook-ink-date,.logbook-line strong,.logbook-day-field input,.logbook-handwriting,.logbook-media-strip,.postcard-video-row,.logbook-clock'));
  const reset=()=>{gesture=null;for(const el of moving())el.style.transform='';spread.classList.remove('logbook-page-drag');};
  panel.logbookSwipeDispose=()=>{reset();for(const args of listeners)panel.removeEventListener(...args);};
  function turn(delta){
   const next=clamp(index+delta,0,total()-1);reset();if(next===index)return false;
   index=next;render(index);panel.dataset.page=String(index);
   if(!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)moving().forEach(el=>el.animate?.([{transform:'translateX('+(delta>0?-5:5)+'%)',opacity:.45},{transform:'translateX(0)',opacity:1}],{duration:210,easing:'ease-out'}));
   return true;
  }
  function start(target,id,x,y,source){
   swipeClick=null;if(!spread.isConnected)return;
   // Let taps activate controls and never steal a selection in an active editor.
   // A finger can start a page turn on an inactive field or a video row.
   if(target.closest?.('.logbook-calendar:not([hidden]),.logbook-clasp'))return;
   const editor=target.closest?.('textarea,input,select,[contenteditable=true]');
   if(editor&&editor===panel.ownerDocument.activeElement)return;
   if(source==='pointer'&&target.closest?.('button,select,input,a,[contenteditable=true]'))return;
   gesture={id,x,y,source,horizontal:false};
  }
  function move(id,x,y,source,e){
   const g=gesture;if(!g||id!==g.id||source!==g.source)return;
   const dx=x-g.x,dy=y-g.y;
   if(!g.horizontal){if(Math.max(Math.abs(dx),Math.abs(dy))<9)return;if(Math.abs(dy)>=Math.abs(dx)){reset();return;}
    g.horizontal=true;if(source==='pointer')try{panel.setPointerCapture(id);}catch(_){}spread.classList.add('logbook-page-drag');
   }
   const edge=dx>0?index===total()-1:index===0;
   for(const el of moving())el.style.transform='translateX('+clamp(dx*(edge?.06:.22),-70,70)+'px)';
   if(e.cancelable)e.preventDefault();
  }
  function end(id,x,y,source,e){
   const g=gesture;if(!g||id!==g.id||source!==g.source)return;
   const dx=x-g.x,dy=y-g.y;reset();
   if(g.horizontal){
    // Suppress a delayed compatibility click even at the first/last page.
    if(e.cancelable)e.preventDefault();swipeClick={x,y,until:Date.now()+700};
    if(Math.abs(dx)>=Math.max(30,Math.min(60,(panel.clientWidth||390)*.09))&&Math.abs(dx)>Math.abs(dy)*1.3)turn(dx>0?1:-1);
   }
  }
  panel.dataset.page=String(index);render(index);
  on('click',e=>{if(!swipeClick||e.detail===0)return;const previous=swipeClick;swipeClick=null;if(Date.now()<=previous.until&&Math.hypot(e.clientX-previous.x,e.clientY-previous.y)<=24){e.preventDefault();e.stopImmediatePropagation();}},true);
  // WebView can cancel pointer events as soon as a nested scrolling region
  // starts handling a finger. Use actual touch events for fingers, pointer
  // events for mouse/stylus; never process both for the same gesture.
  on('touchstart',e=>{
   if(e.touches.length!==1){multiTouch=true;reset();return;}
   if(multiTouch)return;const t=e.touches[0];start(e.target,t.identifier,t.clientX,t.clientY,'touch');
  },{passive:true,capture:true});
  on('touchmove',e=>{
   if(e.touches.length!==1){multiTouch=true;reset();return;}
   if(multiTouch)return;const t=e.touches[0];move(t.identifier,t.clientX,t.clientY,'touch',e);
  },{passive:false,capture:true});
  on('touchend',e=>{
   if(multiTouch){if(!e.touches.length)multiTouch=false;reset();return;}
   const t=Array.from(e.changedTouches).find(t=>t.identifier===gesture?.id);if(t)end(t.identifier,t.clientX,t.clientY,'touch',e);
  },{passive:false,capture:true});
  on('touchcancel',()=>{multiTouch=false;if(gesture?.source==='touch')reset();},{passive:true,capture:true});
  on('pointerdown',e=>{
   if(e.pointerType==='touch')return;
   if(gesture){if(e.pointerId!==gesture.id&&gesture.source==='pointer')reset();return;}
   if(e.button!==0||e.isPrimary===false)return;start(e.target,e.pointerId,e.clientX,e.clientY,'pointer');
  });
  on('pointermove',e=>{if(e.pointerType!=='touch')move(e.pointerId,e.clientX,e.clientY,'pointer',e);});
  on('pointerup',e=>{if(e.pointerType!=='touch')end(e.pointerId,e.clientX,e.clientY,'pointer',e);});
  for(const name of ['pointercancel','lostpointercapture'])panel.addEventListener(name,e=>{if(gesture?.source==='pointer'&&gesture.id===e.pointerId)reset();});
  on('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose?.();return;}
   if(e.target.closest?.('textarea,input,select,[contenteditable=true]'))return;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowLeft'?1:-1);}
  });
  return turn;
 }
 // The microphone is a single explicit foreground session. Partial text is
 // previewed in the strip, never saved; only a final result edits the note.
 let dictation=null,dictationSequence=0;
 const speechText=fr=>root.NauticCatalog?.uiText?.(fr)||fr;
 const speechStatus={starting:'Initialisation de la dictée…',listening:'Je t’écoute…',permission:'Autorisation du microphone nécessaire',processing:'Reconnaissance…',denied:'Autorisation du microphone refusée',unavailable:'Dictée indisponible',network:'Connexion indisponible',busy:'Microphone indisponible',timeout:'Dictée interrompue',error:'Dictée indisponible','no-match':'Aucune parole reconnue','local-unavailable':'Dictée locale indisponible · Internet possible'};
 function setSpeechState(session,state,text=''){
  const {button,status}=session;
  status.textContent=state==='partial'?text:speechText(speechStatus[state]||'');
  status.title=status.textContent;
  const running=['starting','listening','permission','processing','partial'].includes(state);
  button.setAttribute('aria-pressed',String(running));
  button.disabled=state==='processing';
  if(running)button.textContent=speechText('Terminer');
  else if(state==='local-unavailable'){button.dataset.speechStandard='true';button.textContent=speechText('Service Android');}
  else {delete button.dataset.speechStandard;button.textContent=speechText('Dicter');}
  button.title=button.textContent;
 }
 function cancelSpeech(container){
  if(!dictation||container&&!container.contains(dictation.entry))return;
  const session=dictation;dictation=null;session.observer?.disconnect();
  try{root.NauticAndroid?.logbookDictationCancel?.(session.token);}catch(_){}
  setSpeechState(session,'cancelled');
 }
 function receiveDictation(raw){
  let r;try{r=JSON.parse(raw);}catch(_){return false;}
  if(!dictation||r.token!==dictation.token)return false;
  const session=dictation,{entry,start,end,value}=session;
  if(!entry.isConnected){cancelSpeech();return false;}
  const state=r.state||(typeof r.text==='string'&&r.text.trim()?'result':'cancelled');
  setSpeechState(session,state,typeof r.text==='string'?r.text:'');
  if(['starting','listening','permission','processing','partial'].includes(state))return true;
  dictation=null;session.observer?.disconnect();
  if(state!=='result'||typeof r.text!=='string'||!r.text.trim())return false;
  const unchanged=entry.value===value,a=unchanged?start:entry.value.length,b=unchanged?end:a;
  const prefix=a>0&&!/\s$/.test(entry.value.slice(0,a))?' ':'';
  entry.setRangeText(prefix+r.text.trim(),a,b,'end');
  entry.dispatchEvent(new root.Event('input',{bubbles:true}));return true;
 }
 function followWriting(entry,quill,mirror,caret){
  const doc=entry.ownerDocument,style=root.getComputedStyle(entry),box=entry.getBoundingClientRect(),page=quill.parentElement?.getBoundingClientRect();
  if(!page||!box.width||!box.height)return;
  // A hidden textarea-shaped mirror determines the actual wrapped caret line.
  for(const key of ['fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','paddingTop','paddingRight','paddingBottom','paddingLeft','wordSpacing','textIndent','textTransform','tabSize'])mirror.style[key]=style[key];
  mirror.style.width=entry.clientWidth+'px';mirror.firstChild.textContent=entry.value.slice(0,entry.selectionEnd);caret.textContent='\u200b';
  const base=mirror.getBoundingClientRect(),point=caret.getBoundingClientRect(),lineHeight=parseFloat(style.lineHeight)||parseFloat(style.fontSize)*1.6||18;
  const x=clamp(box.left+point.left-base.left-entry.scrollLeft,box.left,box.right-1),
        y=clamp(box.top+point.top-base.top-entry.scrollTop+lineHeight*.82,box.top,box.bottom-1);
  quill.style.left=(x-page.left)+'px';quill.style.top=(y-page.top)+'px';quill.hidden=false;
 }
 if(root.document)root.nauticLogbookDictated=receiveDictation;
 function mount(stage,{snapshot=()=>({})}={}){
  if(!stage)return;
  if(dictation)cancelSpeech();
  const layout=read(),doc=stage.ownerDocument,elements=new Map();
  let active=null,panel=null,panelId=null,lit=false,openingTap=null;
  const dialog=stage.closest('dialog');
  // Keep the locally packaged cabin as a real image, independent of the
  // dialog's theme/background and of whichever folio is open.
  const cabin=doc.createElement('img');cabin.className='logbook-cabin-image';cabin.alt='';cabin.setAttribute('aria-hidden','true');cabin.draggable=false;cabin.src='journal-cabin.webp';stage.prepend(cabin);
  function setLamp(on){lit=on;dialog?.classList.toggle('logbook-lamp-on',on);dialog?.classList.toggle('logbook-lamp-off',!on);}
  setLamp(false);
  function closePanel(){if(!panel)return false;dayPreview=null;cancelSpeech(panel);panel.remove();panel=null;panelId=null;dialog?.classList.remove('logbook-history-open');const book=elements.get(8);book?.classList.remove('logbook-book-hidden');book?.removeAttribute('aria-hidden');if(book)book.tabIndex=0;return true;}
  dialog?.addEventListener('close',()=>{if(stage.isConnected){closePanel();setLamp(false);}},{once:true});
  function element(tag,text,cls,parent){const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;if(parent)parent.append(el);return el;}
  function open(id,day=dateKey(new Date())){
   if(id===11){setLamp(!lit);return;}
   closePanel();panelId=id;
   let s={};try{s=snapshot(id)||{};}catch(_){}
   const g=s.gps||{},w=s.weather||{},points=Array.isArray(s.points)?s.points:[],distance=fmt(s.travel/1000,2)+' km';
   panel=element('section',undefined,'logbook-folio',stage);
   panel.setAttribute('aria-label',items[id-1]);
   const line=(parent,label,value,cls='')=>{const row=element('div',undefined,'logbook-line '+cls,parent);element('span',label,'',row);return element('strong',value,'',row);};
   const title=(parent,t)=>element('h3',t,'',parent);
   const date=(parent,t)=>element('p',t,'logbook-ink-date',parent);
   const noData=(p)=>element('p','—','',p);
   const gpsStamp=p=>date(p,'Position reçue : '+time(g.sourceTime||g.t));
   const coords=p=>{line(p,'Latitude',fmt(g.lat,5)+'°');line(p,'Longitude',fmt(g.lon,5)+'°');gpsStamp(p);};
   if([6,8,9,10,13].includes(id)){
    // History is a real two-page book, independent of the desk object's
    // size and position. Its local image stretches to all four screen edges.
    panel.classList.add('logbook-open-book','logbook-history-book');
    dialog?.classList.add('logbook-history-open');panel.tabIndex=0;
    const book=elements.get(8);
    if([8,9,10].includes(id)){book.classList.add('logbook-book-hidden');book.setAttribute('aria-hidden','true');book.tabIndex=-1;}
    const clasp=element('button',undefined,'logbook-clasp',panel);clasp.type='button';clasp.setAttribute('aria-label','Refermer le livre');clasp.onclick=()=>closePanel();
    const spread=element('div',undefined,'logbook-spread',panel);
    const pages=()=>{cancelSpeech(spread);spread.replaceChildren();return [element('div',undefined,'logbook-book-page',spread),element('div',undefined,'logbook-book-page',spread)];};
    if([8,9,10].includes(id)){
     const today=dateKey(new Date()),notes=readNotes(),records=dayRecords(points),details=readDetails(),captures=captureCounts(),weatherDays=readWeatherDays(),previewCache=new Map(),validDay=k=>/^\d{4}-\d{2}-\d{2}$/.test(k),days=[...new Set([today,day,...Object.keys(records),...Object.keys(weatherDays).filter(validDay),...Object.keys(notes).filter(k=>validDay(k)&&typeof notes[k]==='string'&&notes[k].trim()),...Object.keys(details).filter(k=>validDay(k)&&hasDetails(details[k])),...Object.keys(captures||{}).filter(k=>validDay(k)&&hasCaptures(captures[k]))])].sort().reverse();
     // A blank current day is an editable draft, never a historical voyage.
     const calendar=element('div',undefined,'logbook-calendar',panel);calendar.hidden=true;
     let turn,month;
     const showCalendar=day=>{
      month=new Date(day+'T12:00:00');month.setDate(1);
      const drawCalendar=()=>{
       calendar.replaceChildren();
       const header=element('div',undefined,'logbook-calendar-head',calendar);
       const prior=element('button','‹','',header);prior.type='button';prior.title='Mois précédent';prior.onclick=()=>{month.setMonth(month.getMonth()-1);drawCalendar();};
       element('strong',month.toLocaleDateString(undefined,{month:'long',year:'numeric'}),'',header);
       const next=element('button','›','',header);next.type='button';next.title='Mois suivant';next.onclick=()=>{month.setMonth(month.getMonth()+1);drawCalendar();};
       const grid=element('div',undefined,'logbook-calendar-grid',calendar);
       const mondayOffset=(month.getDay()+6)%7;
       for(let i=0;i<7;i++)element('span',new Date(2024,0,1+i).toLocaleDateString(undefined,{weekday:'narrow'}),'',grid);
       for(let i=0;i<mondayOffset;i++)element('span',undefined,'',grid);
       const n=new Date(month.getFullYear(),month.getMonth()+1,0).getDate(),savedNotes=readNotes(),savedDetails=readDetails();
       for(let d=1;d<=n;d++){
        const key=dateKey(new Date(month.getFullYear(),month.getMonth(),d)),i=days.indexOf(key),marked=!!records[key]||!!weatherDays[key]||typeof savedNotes[key]==='string'&&!!savedNotes[key].trim()||hasDetails(savedDetails[key])||hasCaptures(captures?.[key]);
        const cell=element('button',String(d),marked?'logbook-calendar-marked':'',grid);cell.type='button';cell.title=key;cell.setAttribute('aria-label',key+(marked?' · renseigné':''));
        if(key===today)cell.classList.add('logbook-calendar-today');
        cell.onclick=()=>{calendar.hidden=true;if(i>=0)turn(i-Number(panel.dataset.page));else open(id,key);};
       }
       const close=element('button','Fermer','logbook-calendar-close',calendar);close.type='button';close.onclick=()=>calendar.hidden=true;
      };drawCalendar();calendar.hidden=false;
     };
     turn=pageSwipe(panel,spread,days.length,index=>{
      const currentDay=days[index],all=readNotes(),[left,right]=pages();
      title(left,'Journal de bord');date(left,new Date(currentDay+'T12:00:00').toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'}));
      const summary=element('div',undefined,'logbook-day-summary',left);
      const record=records[currentDay],manual=readDetails()[currentDay]||{},capture=captures?.[currentDay];
      function field(label,key,type='text',fallback=''){
       const row=element('label',undefined,'logbook-day-field',summary);element('span',label,'',row);
       const input=element('input',undefined,'',row);input.type=type;input.setAttribute('data-day-field',key);input.setAttribute('aria-label',label);
       if(type==='number'){input.min='0';input.step=key==='fuel'?'0.1':'1';input.inputMode=key==='fuel'?'decimal':'numeric';}
       input.value=typeof manual[key]==='string'?manual[key]:'';input.placeholder=fallback===''?'—':String(fallback);
       input.oninput=()=>{if(!input.checkValidity())return;try{const saved=readDetails(),fields={...(saved[currentDay]||{})};if(input.value.trim())fields[key]=input.value;else delete fields[key];if(hasDetails(fields))saved[currentDay]=fields;else delete saved[currentDay];root.localStorage.setItem(detailsKey,JSON.stringify(saved));}catch(_){input.setCustomValidity('Enregistrement local indisponible');input.reportValidity();}};
       return input;
      }
      const automatic=(label,key,value,cls='')=>{const el=line(summary,label,value,cls);el.dataset.dayValue=key;return el;};
      const departure=automatic('Ville de départ','departure',manual.departure?manual.departure+' (saisie antérieure)':'—');
      const arrival=automatic('Ville d’arrivée','arrival',manual.arrival?manual.arrival+' (saisie antérieure)':'—');
      if(record){automatic('Distance GPS','distance',fmt(record.distance/1000,2)+' km');}
      automatic('Temps de navigation','navigation',record?duration(record.seconds):'—');
      if(record){
       const location=p=>fmt(p.lat,4)+'°, '+fmt(p.lon,4)+'°';
       automatic('GPS départ','gpsStart',location(record.first),'logbook-gps-small');
       automatic('GPS arrivée','gpsEnd',location(record.last),'logbook-gps-small');
      }
      const observed=[weatherDays[currentDay],record?.weather?{w:record.weather,t:record.weatherAt}:null,currentDay===today?{w,t:s.weatherAt}:null].filter(o=>o?.w&&finite(o.t)&&o.t>0&&dateKey(new Date(o.t))===currentDay).sort((a,b)=>b.t-a.t)[0];
      if(observed){const o=observed.w;const parts=[weatherCondition(o.weather_code),finite(o.temperature_2m)?fmt(o.temperature_2m,1)+' °C':''].filter(Boolean);
       if(parts.length)automatic('Météo','weather',parts.join(' · '));
       const winds=[finite(o.wind_speed_10m)?fmt(o.wind_speed_10m)+' km/h':'',finite(o.wind_direction_10m)?fmt(o.wind_direction_10m)+'°':'',finite(o.wind_gusts_10m)?'raf. '+fmt(o.wind_gusts_10m)+' km/h':''].filter(Boolean);
       if(winds.length)automatic('Vent','wind',winds.join(' · '));
       element('small','Météo reçue à '+new Date(observed.t).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}),'logbook-weather-time',summary);
      }
      const fuel=field('Carburant (L)','fuel','number',finite(record?.fuel)?Math.round(record.fuel*10)/10:'');
      if(finite(record?.tank)&&record.tank>0){
       const gauge=element('meter',undefined,'logbook-fuel-gauge',summary);gauge.min=0;gauge.max=record.tank;gauge.setAttribute('aria-label','Jauge de carburant');
       const updateGauge=()=>{const v=fuel.value!==''?Number(fuel.value):record.fuel;gauge.hidden=!finite(v);if(finite(v))gauge.value=v;};fuel.addEventListener('input',updateGauge);updateGauge();
      }
      field('Prochaine vidange','oilChange');
      automatic('Photos','photos',captures?String(capture?.photos||0):'—');
      automatic('Vidéos','videos',captures?String(capture?.videos||0):'—');
      const media=element('div',undefined,'logbook-media-strip',summary);
      const token=String(Date.now())+'-'+(++previewSequence);
      dayPreview={token,host:media,apply:data=>{
       previewCache.delete(currentDay);previewCache.set(currentDay,data);if(previewCache.size>6)previewCache.delete(previewCache.keys().next().value);
       if(typeof data.departure==='string'&&data.departure){departure.textContent=data.departure+' (proche)';departure.title='Centre de commune le plus proche du GPS';}
       if(typeof data.arrival==='string'&&data.arrival){arrival.textContent=data.arrival+' (proche)';arrival.title='Centre de commune le plus proche du GPS';}
       media.replaceChildren();
       for(const item of Array.isArray(data.media)?data.media.slice(0,6):[]){
        if(!item||!['photo','video'].includes(item.kind)||typeof item.image!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(item.image))continue;
        const thumb=element('span',undefined,'logbook-media-thumb',media);thumb.title=item.kind==='video'?'Vidéo':'Photo';
        const img=element('img',undefined,'',thumb);img.src=item.image;img.alt=thumb.title;img.draggable=false;
        if(item.kind==='video')element('span','▶','logbook-video-mark',thumb);
       }
      }};
      if(previewCache.has(currentDay))dayPreview.apply(previewCache.get(currentDay));
      else if(record||hasCaptures(capture)||!captures)try{root.NauticAndroid?.journalDayPreview?.(token,currentDay,!!record,record?.first.lat||0,record?.first.lon||0,record?.last.lat||0,record?.last.lon||0);}catch(_){}

      const calendarButton=element('button','Calendrier','logbook-calendar-button',left);calendarButton.type='button';calendarButton.onclick=()=>showCalendar(currentDay);
      right.classList.add('logbook-note-page');title(right,'Encre du bord');
      const entry=element('textarea',undefined,'logbook-handwriting',right);entry.setAttribute('aria-label','Note du '+currentDay);entry.value=typeof all[currentDay]==='string'?all[currentDay]:'';
      entry.addEventListener('input',()=>{try{const saved=readNotes();saved[currentDay]=entry.value;root.localStorage.setItem(notesKey,JSON.stringify(saved));entry.setCustomValidity('');}catch(_){entry.setCustomValidity('Enregistrement local indisponible');entry.reportValidity();}});
      const strip=element('div',undefined,'logbook-dictation-strip',right);
      const button=element('button',root.NauticCatalog?.text('logbookDictate')||'Dicter','logbook-dictate',strip);button.type='button';button.id='logbookDictate';button.title=button.textContent;button.setAttribute('aria-pressed','false');
      const write=element('button',root.NauticCatalog?.text('logbookKeyboard')||'Écrire','logbook-write',strip);write.type='button';write.id='logbookKeyboard';write.title=write.textContent;
      const status=element('span','','logbook-dictation-status',strip);status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('data-no-i18n','');
      // Both the quill and a direct tap on the paper allow keyboard editing.
      // Switching to the keyboard cancels any in-flight recognition so a late
      // transcription cannot overwrite a manual edit.
      entry.addEventListener('focus',()=>cancelSpeech(right));
      write.onpointerdown=e=>e.preventDefault();
      write.onclick=()=>{cancelSpeech(right);entry.focus({preventScroll:true});};
      const quill=element('span',undefined,'logbook-writing-quill',right);quill.hidden=true;quill.setAttribute('aria-hidden','true');
      const mirror=element('div',undefined,'logbook-caret-mirror',right);mirror.setAttribute('aria-hidden','true');mirror.append(doc.createTextNode(''));const caret=element('span',undefined,'',mirror);
      const updateQuill=()=>followWriting(entry,quill,mirror,caret);
      for(const event of ['input','keyup','click','select','scroll'])entry.addEventListener(event,updateQuill);
      button.onpointerdown=e=>e.preventDefault();
      button.onclick=()=>{
       if(dictation?.entry===entry){try{root.NauticAndroid?.logbookDictationStop?.(dictation.token);}catch(_){cancelSpeech();}return;}
       if(dictation)cancelSpeech();
       const token=String(Date.now())+'-'+(++dictationSequence),allowStandard=button.dataset.speechStandard==='true';
       // A second, clearly labelled click is the only way to allow an
       // Android recognizer that may use the Internet.
       if(allowStandard&&root.confirm&&!root.confirm(speechText('Ce service vocal Android peut utiliser Internet. Continuer ?')))return;
       dictation={token,entry,button,status,start:entry.selectionStart,end:entry.selectionEnd,value:entry.value};entry.blur();setSpeechState(dictation,'starting');
       if(root.MutationObserver){const session=dictation,content=stage.parentElement;if(content){session.observer=new root.MutationObserver(()=>{if(dictation===session&&!entry.isConnected)cancelSpeech();});session.observer.observe(content,{childList:true,subtree:true});}}
       try{if(!root.NauticAndroid?.logbookDictate)throw Error('unavailable');root.NauticAndroid.logbookDictate(token,root.NauticCatalog?.language?.()||'fr',allowStandard);}
       catch(_){receiveDictation(JSON.stringify({token,state:'unavailable',text:''}));}
      };
      // The pen may overhang its page, but its nib follows the visible caret.
      if(entry.value)updateQuill();

     },{initial:Math.max(0,days.indexOf(day)),onClose:closePanel});
     panel.focus({preventScroll:true}); // tapping the plume never summons the keyboard
    }else{
     const isRoute=id===13,entries=isRoute?points.filter(p=>finite(p.t)&&finite(p.lat)&&finite(p.lon)).slice().sort((a,b)=>b.t-a.t):(Array.isArray(s.vessels)?s.vessels:[]).filter(v=>finite(v.time)).slice().sort((a,b)=>b.time-a.time);
     // Render only the displayed spread: even a long recorded route creates
     // a few DOM nodes, not thousands, and does not modify the archive.
     const r=stage.getBoundingClientRect(),perPage=clamp(Math.floor(((r.height||700)*.82-55)/48),3,12),perSpread=perPage*2;
     pageSwipe(panel,spread,Math.max(1,Math.ceil(entries.length/perSpread)),index=>{
      const [left,right]=pages(),offset=index*perSpread;
      title(left,isRoute?'Route inscrite':'Veille AIS');
      if(isRoute)line(left,'Distance GPS',distance);
      else if(!entries.length)element('p','Aucune position AIS récente reçue.','',left);
      if(isRoute&&!entries.length)noData(left);
      for(const [i,p]of entries.slice(offset,offset+perSpread).entries()){
       const target=i<perPage?left:right;
       if(isRoute)line(target,time(p.t),fmt(p.lat,4)+'°, '+fmt(p.lon,4)+'°');
       else line(target,p.name||String(p.mmsi??'—'),time(p.time));
      }
     },{onClose:closePanel});panel.focus({preventScroll:true});
    }
    return;
   }
   const paper=element('div',undefined,'logbook-parchment',panel);
   paper.addEventListener('click',e=>{if(e.target===paper)closePanel();});
   if(id===4){
    paper.classList.add('logbook-postcards');
    if(root.NauticPostcardLive?.showJournal)root.NauticPostcardLive.showJournal(paper,{onBack:closePanel,paginate:(spread,count,render)=>pageSwipe(panel,spread,count,render,{onClose:closePanel})});
    else{title(paper,'Cartes postales');noData(paper);}
    return;
   }
   // Dated folios for instruments which have trustworthy saved readings.
   // Their first page is the present; a swipe reveals earlier observations,
   // never a fabricated historical wind, AIS status or mooring.
   const historical=dayRecords(points),today=dateKey(new Date());
   const previousDays=Object.keys(historical).filter(k=>k!==today&&([3,14].includes(id)?!!historical[k].weather:id===1?finite(historical[k].last?.head):id!==12)).sort().reverse();
   function renderInstrument(index){
    paper.replaceChildren();
    if(index>0){
     const day=previousDays[index-1],r=historical[day],last=r.last,w=r.weather||{};
     title(paper,items[id-1]);date(paper,new Date(day+'T12:00:00').toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'}));
     switch(id){
      case 1:line(paper,'Cap GPS',fmt(last.head)+'°');break;
      case 2:line(paper,'Distance GPS',fmt(r.distance/1000,2)+' km');if(finite(last.acc))line(paper,'Précision GPS','± '+fmt(last.acc)+' m');break;
      case 3:line(paper,'Direction du vent',fmt(w.wind_direction_10m)+'°');line(paper,'Vent',fmt(w.wind_speed_10m)+' km/h');line(paper,'Rafales',fmt(w.wind_gusts_10m)+' km/h');date(paper,'Météo reçue : '+time(r.weatherAt));break;
      case 5:line(paper,'Latitude',fmt(last.lat,5)+'°');line(paper,'Longitude',fmt(last.lon,5)+'°');date(paper,'Position reçue : '+time(last.t));break;
      case 7:case 15:line(paper,'Temps de navigation',duration(r.seconds));break;
      case 14:line(paper,'Pression au niveau de la mer',fmt(w.pressure_msl,1)+' hPa');line(paper,'Température',fmt(w.temperature_2m,1)+' °C');date(paper,'Météo reçue : '+time(r.weatherAt));break;
      case 16:line(paper,'Latitude',fmt(last.lat,5)+'°');line(paper,'Longitude',fmt(last.lon,5)+'°');date(paper,'Position reçue : '+time(last.t));break;
     }return;
    }
   switch(id){
    case 1:title(paper,'Cap GPS');line(paper,'Dernier cap',finite(s.heading)?fmt(s.heading)+'°':'—');gpsStamp(paper);break;
    case 2:title(paper,'Distances');line(paper,'Trajet enregistré',distance);line(paper,'Précision GPS',finite(g.acc)?'± '+fmt(g.acc)+' m':'—');gpsStamp(paper);break;
    case 3:title(paper,'Rose des vents');line(paper,'Direction du vent',finite(w.wind_direction_10m)?fmt(w.wind_direction_10m)+'°':'—');line(paper,'Vent',fmt(w.wind_speed_10m)+' km/h');line(paper,'Rafales',fmt(w.wind_gusts_10m)+' km/h');date(paper,'Météo reçue : '+time(s.weatherAt));break;
    case 5:title(paper,'Point géographique');coords(paper);break;
    case 7:title(paper,'Temps de navigation');line(paper,'Journal',s.recording?'Enregistrement actif':'En pause');if(s.recording&&finite(s.started)&&s.started>0)line(paper,'Départ',time(s.started));break;
    case 12:title(paper,'Veille de bord');line(paper,'Enregistrement',s.recording?'Actif':'En pause');gpsStamp(paper);date(paper,'AIS : '+(s.aisStatus||'—'));break;
    case 14:title(paper,'Baromètre');line(paper,'Pression au niveau de la mer',finite(w.pressure_msl)?fmt(w.pressure_msl,1)+' hPa':'—');line(paper,'Température',finite(w.temperature_2m)?fmt(w.temperature_2m,1)+' °C':'—');date(paper,'Modèle météo · '+time(s.weatherAt));break;
    case 15:title(paper,'Chronomètre');date(paper,new Date().toLocaleDateString());element('p',new Date().toLocaleTimeString(),'logbook-clock',paper);break;
    case 16:title(paper,'Mouillage');line(paper,'Vitesse GPS',finite(g.speed)?fmt(g.speed*3.6,1)+' km/h':'—');line(paper,'Précision GPS',finite(g.acc)?'± '+fmt(g.acc)+' m':'—');coords(paper);break;
   }
   }
   panel.tabIndex=0;pageSwipe(panel,paper,previousDays.length+1,renderInstrument,{onClose:closePanel});panel.focus({preventScroll:true});
  }
  function paint(){
   stack(layout);const rect=stage.getBoundingClientRect(),order=layout.slice().sort((a,b)=>a.z-b.z);
   for(const p of layout){const el=elements.get(p.id);if(!el)continue;el.style.setProperty('--logbook-scale',String(apparentSize(p)));
    const {x,y}=edgePosition(p,rect,el.offsetWidth,el.offsetHeight);el.style.left=100*x+'%';el.style.top=100*y+'%';if(p.id===11){dialog?.style.setProperty('--lamp-x',100*x+'%');dialog?.style.setProperty('--lamp-y','calc('+100*y+'% + var(--lamp-size) * .045)');dialog?.style.setProperty('--lamp-scale',String(apparentSize(p)));}el.style.zIndex=String(2+order.findIndex(v=>v.id===p.id));el.classList.toggle('logbook-piled',p.pile);
   }
   if(active?.moved&&!fixed.has(active.p.id))active.el.style.zIndex='99';
  }
  function front(p){p.z=Math.max(...layout.map(v=>v.z))+1;p.pile=false;}
  function capture(id){try{stage.setPointerCapture(id);}catch(_){}}
  function release(id){try{if(stage.hasPointerCapture(id))stage.releasePointerCapture(id);}catch(_){}}
  // Android WebView may deliver the compatibility click after pointerup has
  // already inserted a folio above the object. Consume only that opening
  // gesture's click, never a new deliberate tap or keyboard activation.
  stage.addEventListener('click',e=>{
   if(!openingTap||e.detail===0)return;
   const previous=openingTap;openingTap=null;
   if(Date.now()>previous.until||Math.hypot(e.clientX-previous.x,e.clientY-previous.y)>16)return;
   e.preventDefault();e.stopImmediatePropagation();
  },true);
  stage.addEventListener('pointerdown',e=>{
   openingTap=null;
   if(active){if(e.pointerId!==active.id){active.multi=true;e.preventDefault();}return;}
   const el=e.target.closest?.('.logbook-object');if(!el||e.button!==0||e.isPrimary===false)return;
   const p=layout.find(v=>v.id===Number(el.dataset.number));if(!p)return;
   const b=el.getBoundingClientRect();active={id:e.pointerId,p,el,before:{...p},x:e.clientX,y:e.clientY,dx:e.clientX-b.left-b.width/2,dy:e.clientY-b.top-b.height/2,moved:false,multi:false};
   stage.classList.add('logbook-interacting');capture(e.pointerId);e.preventDefault();
  });
  stage.addEventListener('pointermove',e=>{
   const a=active;if(!a||e.pointerId!==a.id||a.multi)return;const r=stage.getBoundingClientRect();if(!r.width||!r.height)return;
   if(!a.moved&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<6)return;
   if(!a.moved){a.moved=true;if(!fixed.has(a.p.id)){front(a.p);a.el.classList.add('logbook-dragging');}}
   if(!fixed.has(a.p.id)){a.p.x=clamp((e.clientX-a.dx-r.left)/r.width,0,1);a.p.y=clamp((e.clientY-a.dy-r.top)/r.height,0,1);paint();}
   e.preventDefault();
  });
  function finish(e,cancel=false){
   const a=active;if(!a||e.pointerId!==a.id)return;const p=a.p;
   active=null;release(e.pointerId);stage.classList.remove('logbook-interacting');a.el.classList.remove('logbook-dragging');
   if(cancel||a.multi||!a.moved||fixed.has(p.id))Object.assign(p,a.before);
   else{const r=stage.getBoundingClientRect();p.pile=pileZone((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);store(layout);}
   paint();
   if(!cancel&&!a.multi&&!a.moved&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<6){
    openingTap={x:e.clientX,y:e.clientY,until:Date.now()+700};
    if(panelId===p.id)closePanel();else open(p.id);
   }
  }
  stage.addEventListener('pointerup',e=>finish(e));stage.addEventListener('pointercancel',e=>finish(e,true));stage.addEventListener('lostpointercapture',e=>finish(e,true));
  for(const p of layout){
   const el=doc.createElement('div');el.className='logbook-object'+(fixed.has(p.id)?' logbook-fixed':'');el.dataset.number=String(p.id).padStart(2,'0');el.setAttribute('aria-label',items[p.id-1]);el.setAttribute('role','button');el.tabIndex=0;
   el.style.backgroundPosition=((p.id-1)%4)*100/3+'% '+Math.floor((p.id-1)/4)*100/3+'%';
   el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(panelId===p.id)closePanel();else open(p.id);return;}if(fixed.has(p.id)||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','End'].includes(e.key))return;e.preventDefault();front(p);p.pile=e.key==='End';if(!p.pile){p.x=clamp(p.x+(e.key==='ArrowRight'?.035:e.key==='ArrowLeft'?-.035:0),0,1);p.y=clamp(p.y+(e.key==='ArrowDown'?.035:e.key==='ArrowUp'?-.035:0),0,1);}paint();store(layout);});
   if(p.id===15){const face=element('span',undefined,'logbook-watch-face',el);face.setAttribute('aria-hidden','true');
    for(let i=0;i<12;i++){const tick=element('span',undefined,'logbook-watch-tick',face);tick.style.setProperty('--tick-angle',i*30+'deg');}
    element('span',undefined,'logbook-watch-hour',face);element('span',undefined,'logbook-watch-minute',face);element('span',undefined,'logbook-watch-pin',face);
   }
   elements.set(p.id,el);stage.append(el);
  }
  const face=stage.querySelector('.logbook-watch-face');
  const clockNow=()=>{const now=new Date();face?.style.setProperty('--hour-angle',(now.getHours()%12*30+now.getMinutes()*.5)+'deg');face?.style.setProperty('--minute-angle',(now.getMinutes()*6+now.getSeconds()*.1)+'deg');const readout=panelId===15&&panel?.querySelector('.logbook-clock');if(readout)readout.textContent=now.toLocaleTimeString();};
  clockNow();const timer=root.setInterval(()=>{if(!stage.isConnected){root.clearInterval(timer);return;}clockNow();},1000);dialog?.addEventListener('close',()=>root.clearInterval(timer),{once:true});
  stage.closeLogbookPanel=closePanel;
  paint();return layout;
 }
 const api={items,defaults,restore,pileZone,stack,apparentSize,edgePosition,recordLeg,recordWeather,dayRecords,mount};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NauticLogbookLayout=api;
})(typeof window!=='undefined'?window:globalThis);
