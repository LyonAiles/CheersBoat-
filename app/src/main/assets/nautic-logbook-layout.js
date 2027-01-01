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
 function pileZone(x,y){return x>=.74&&y>=.87;}
 function stack(layout){const piled=layout.filter(p=>p.pile&&!fixed.has(p.id)).sort((a,b)=>a.z-b.z);piled.forEach((v,i)=>{v.x=.865-Math.min(i,8)*.008;v.y=.94-Math.min(i,8)*.004;});return piled.length;}
 function readNotes(){try{const v=JSON.parse(root.localStorage.getItem(notesKey)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(_){return {};}}
 function dateKey(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
 const finite=Number.isFinite;
 const fmt=(n,d=0)=>finite(n)?n.toLocaleString(undefined,{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
 const time=t=>finite(t)&&t>0?new Date(t).toLocaleString():'—';
 function mount(stage,{snapshot=()=>({})}={}){
  if(!stage)return;
  const layout=read(),doc=stage.ownerDocument,elements=new Map();
  let active=null,panel=null,panelId=null,lit=false;
  const dialog=stage.closest('dialog');
  function setLamp(on){lit=on;dialog?.classList.toggle('logbook-lamp-on',on);dialog?.classList.toggle('logbook-lamp-off',!on);}
  setLamp(false);
  function closePanel(){if(!panel)return false;panel.remove();panel=null;panelId=null;const book=elements.get(8);book?.classList.remove('logbook-book-hidden');book?.removeAttribute('aria-hidden');if(book)book.tabIndex=0;return true;}
  dialog?.addEventListener('close',()=>{closePanel();setLamp(false);},{once:true});
  function element(tag,text,cls,parent){const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;if(parent)parent.append(el);return el;}
  function open(id,day=dateKey(new Date())){
   if(id===11){setLamp(!lit);return;}
   closePanel();panelId=id;
   let s={};try{s=snapshot(id)||{};}catch(_){}
   const g=s.gps||{},w=s.weather||{},points=Array.isArray(s.points)?s.points:[],distance=fmt(s.travel/1000,2)+' km';
   panel=element('section',undefined,'logbook-folio',stage);
   panel.setAttribute('aria-label',items[id-1]);
   const line=(parent,label,value)=>{const row=element('div',undefined,'logbook-line',parent);element('span',label,'',row);element('strong',value,'',row);};
   const title=(parent,t)=>element('h3',t,'',parent);
   const date=(parent,t)=>element('p',t,'logbook-ink-date',parent);
   const noData=(p)=>element('p','—','',p);
   const gpsStamp=p=>date(p,'Position reçue : '+time(g.sourceTime||g.t));
   const coords=p=>{line(p,'Latitude',fmt(g.lat,5)+'°');line(p,'Longitude',fmt(g.lon,5)+'°');gpsStamp(p);};
   if(id===8||id===9||id===10){
    panel.classList.add('logbook-open-book');
    const book=elements.get(8),placement=layout.find(p=>p.id===8),rect=stage.getBoundingClientRect();
    const base=book.offsetWidth||Math.min((rect.width||390)*.23,(rect.height||850)*.17)*apparentSize(placement);
    const width=Math.min((rect.width||390)*.91,base*1.78),height=Math.min((rect.height||850)*.65,base*.97);
    // The opened cover occupies about twice the width, with the same height as the closed volume.
    const leftPx=clamp(placement.x*(rect.width||390)-width/2,(rect.width||390)*.035,(rect.width||390)*.965-width);
    const topPx=clamp(placement.y*(rect.height||850)-height/2,(rect.height||850)*.27,(rect.height||850)*.97-height);
    Object.assign(panel.style,{left:leftPx+'px',top:topPx+'px',right:'auto',bottom:'auto',width:width+'px',height:height+'px'});
    book.classList.add('logbook-book-hidden');book.setAttribute('aria-hidden','true');book.tabIndex=-1;
    const clasp=element('button',undefined,'logbook-clasp',panel);clasp.type='button';clasp.setAttribute('aria-label','Refermer le livre');clasp.onclick=()=>closePanel();
    const left=element('div',undefined,'logbook-book-page',panel),right=element('div',undefined,'logbook-book-page',panel);
    title(left,'Journal de bord');date(left,new Date(day+'T12:00:00').toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'}));
    if(day===dateKey(new Date())){line(left,'Distance GPS',distance);line(left,'Points enregistrés',String(s.count??0));}
    const notes=readNotes();title(right,'Encre du bord');
    const entry=element('textarea',undefined,'logbook-handwriting',right);entry.setAttribute('aria-label','Note du '+day);entry.value=typeof notes[day]==='string'?notes[day]:'';
    entry.addEventListener('input',()=>{try{const all=readNotes();all[day]=entry.value;root.localStorage.setItem(notesKey,JSON.stringify(all));entry.setCustomValidity('');}catch(_){entry.setCustomValidity('Enregistrement local indisponible');entry.reportValidity();}});
    const days=Object.keys(notes).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&k!==day&&notes[k]).sort().reverse();
    if(days.length){const archive=element('div',undefined,'logbook-archive',left);for(const d of days){const b=element('button',new Date(d+'T12:00:00').toLocaleDateString(),'logbook-date-leaf',archive);b.type='button';b.onclick=()=>open(8,d);}}
    if(day!==dateKey(new Date())){const b=element('button',new Date().toLocaleDateString(),'logbook-date-leaf',left);b.type='button';b.onclick=()=>open(8);}
    if(id===9)entry.focus();
    return;
   }
   const paper=element('div',undefined,'logbook-parchment',panel);
   paper.addEventListener('click',e=>{if(e.target===paper)closePanel();});
   switch(id){
    case 1:title(paper,'Cap GPS');line(paper,'Dernier cap',finite(s.heading)?fmt(s.heading)+'°':'—');gpsStamp(paper);break;
    case 2:title(paper,'Distances');line(paper,'Trajet enregistré',distance);line(paper,'Précision GPS',finite(g.acc)?'± '+fmt(g.acc)+' m':'—');gpsStamp(paper);break;
    case 3:title(paper,'Rose des vents');line(paper,'Direction du vent',finite(w.wind_direction_10m)?fmt(w.wind_direction_10m)+'°':'—');line(paper,'Vent',fmt(w.wind_speed_10m)+' km/h');line(paper,'Rafales',fmt(w.wind_gusts_10m)+' km/h');date(paper,'Météo reçue : '+time(s.weatherAt));break;
    case 4:case 13:title(paper,id===4?'Derniers relevés':'Route inscrite');line(paper,'Distance GPS',distance);for(const p of points.slice().reverse()){line(paper,time(p.t),fmt(p.lat,4)+'°, '+fmt(p.lon,4)+'°');}if(!points.length)noData(paper);break;
    case 5:title(paper,'Point géographique');coords(paper);break;
    case 6:{title(paper,'Veille AIS');const vessels=Array.isArray(s.vessels)?s.vessels:[];for(const v of vessels.slice(0,20)){line(paper,v.name||String(v.mmsi??'—'),time(v.time));}if(!vessels.length)element('p','Aucune position AIS récente reçue.','',paper);break;}
    case 7:title(paper,'Temps de navigation');line(paper,'Journal',s.recording?'Enregistrement actif':'En pause');if(s.recording&&finite(s.started)&&s.started>0)line(paper,'Départ',time(s.started));break;
    case 12:title(paper,'Veille de bord');line(paper,'Enregistrement',s.recording?'Actif':'En pause');gpsStamp(paper);date(paper,'AIS : '+(s.aisStatus||'—'));break;
    case 14:title(paper,'Baromètre');line(paper,'Pression au niveau de la mer',finite(w.pressure_msl)?fmt(w.pressure_msl,1)+' hPa':'—');line(paper,'Température',finite(w.temperature_2m)?fmt(w.temperature_2m,1)+' °C':'—');date(paper,'Modèle météo · '+time(s.weatherAt));break;
    case 15:title(paper,'Chronomètre');date(paper,new Date().toLocaleDateString());element('p',new Date().toLocaleTimeString(),'logbook-clock',paper);break;
    case 16:title(paper,'Mouillage');line(paper,'Vitesse GPS',finite(g.speed)?fmt(g.speed*3.6,1)+' km/h':'—');line(paper,'Précision GPS',finite(g.acc)?'± '+fmt(g.acc)+' m':'—');coords(paper);break;
   }
  }
  function paint(){
   stack(layout);const rect=stage.getBoundingClientRect(),order=layout.slice().sort((a,b)=>a.z-b.z);
   for(const p of layout){const el=elements.get(p.id);if(!el)continue;el.style.setProperty('--logbook-scale',String(apparentSize(p)));
    const halfX=rect.width?Math.min(.49,el.offsetWidth/(2*rect.width)):.1,halfY=rect.height?Math.min(.49,el.offsetHeight/(2*rect.height)):.1;
    const x=clamp(p.x,halfX,1-halfX),y=clamp(p.y,halfY,1-halfY);el.style.left=100*x+'%';el.style.top=100*y+'%';if(p.id===11){dialog?.style.setProperty('--lamp-x',100*x+'%');dialog?.style.setProperty('--lamp-y',100*y+'%');}el.style.zIndex=String(2+order.findIndex(v=>v.id===p.id));el.classList.toggle('logbook-piled',p.pile);
   }
   if(active?.moved&&!fixed.has(active.p.id))active.el.style.zIndex='99';
  }
  function front(p){p.z=Math.max(...layout.map(v=>v.z))+1;p.pile=false;}
  function capture(id){try{stage.setPointerCapture(id);}catch(_){}}
  function release(id){try{if(stage.hasPointerCapture(id))stage.releasePointerCapture(id);}catch(_){}}
  stage.addEventListener('pointerdown',e=>{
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
   paint();if(!cancel&&!a.multi&&!a.moved&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<6)(panelId===p.id?closePanel():open(p.id));
  }
  stage.addEventListener('pointerup',e=>finish(e));stage.addEventListener('pointercancel',e=>finish(e,true));stage.addEventListener('lostpointercapture',e=>finish(e,true));
  for(const p of layout){
   const el=doc.createElement('div');el.className='logbook-object'+(fixed.has(p.id)?' logbook-fixed':'');el.dataset.number=String(p.id).padStart(2,'0');el.setAttribute('aria-label',items[p.id-1]);el.setAttribute('role','button');el.tabIndex=0;
   el.style.backgroundPosition=((p.id-1)%4)*100/3+'% '+Math.floor((p.id-1)/4)*100/3+'%';
   el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(panelId===p.id)closePanel();else open(p.id);return;}if(fixed.has(p.id)||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','End'].includes(e.key))return;e.preventDefault();front(p);p.pile=e.key==='End';if(!p.pile){p.x=clamp(p.x+(e.key==='ArrowRight'?.035:e.key==='ArrowLeft'?-.035:0),0,1);p.y=clamp(p.y+(e.key==='ArrowDown'?.035:e.key==='ArrowUp'?-.035:0),0,1);}paint();store(layout);});
   elements.set(p.id,el);stage.append(el);
  }
  stage.closeLogbookPanel=closePanel;
  paint();return layout;
 }
 const api={items,defaults,restore,pileZone,stack,apparentSize,mount};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NauticLogbookLayout=api;
})(typeof window!=='undefined'?window:globalThis);
