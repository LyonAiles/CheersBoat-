/* Captain's desk: local, freely arranged objects. No objects invoke tools yet. */
(function(root){
 'use strict';
 const items=['Boussole marine','Compas à pointes','Rose des vents','Parchemin','Sextant','Longue-vue','Sablier','Journal relié','Plume','Encrier','Lanterne','Cloche de bord','Carte marine','Baromètre','Chronomètre','Cordage'];
 const key='cheersboat-journal-layout-v1',clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function defaults(){return items.map((_,i)=>({id:i+1,x:.135+(i%4)*.243,y:.115+Math.floor(i/4)*.215,z:i+1,pile:false}));}
 function restore(raw){
  let saved;try{saved=JSON.parse(raw);}catch(_){}if(!Array.isArray(saved))return defaults();
  return defaults().map(d=>{const s=saved.find(v=>v?.id===d.id);return s&&Number.isFinite(s.x)&&Number.isFinite(s.y)?{...d,x:clamp(s.x,0,1),y:clamp(s.y,0,1),z:Number.isFinite(s.z)?clamp(s.z,0,100000):d.z,pile:s.pile===true}:d;});
 }
 function store(layout){layout.slice().sort((a,b)=>a.z-b.z).forEach((p,i)=>{p.z=i+1;});try{root.localStorage.setItem(key,JSON.stringify(layout));}catch(_){}}
 function read(){try{return restore(root.localStorage.getItem(key));}catch(_){return defaults();}}
 function pileZone(x,y){return x>=.74&&y>=.82;}
 function stack(layout){const piled=layout.filter(p=>p.pile).sort((a,b)=>a.z-b.z);piled.forEach((v,i)=>{v.x=.865-Math.min(i,8)*.008;v.y=.89-Math.min(i,8)*.004;});return piled.length;}
 function mount(stage){
  if(!stage)return;
  const layout=read(),doc=stage.ownerDocument,elements=new Map();
  let active=null;
  const reserve=doc.createElement('div');reserve.className='logbook-reserve';reserve.setAttribute('aria-hidden','true');stage.append(reserve);
  function paint(){
   const count=stack(layout),rect=stage.getBoundingClientRect(),order=layout.slice().sort((a,b)=>a.z-b.z);
   reserve.dataset.count=count?String(count):'';
   for(const p of layout){const el=elements.get(p.id);if(!el)continue;const halfX=rect.width?Math.min(.49,el.offsetWidth/(2*rect.width)):.1,halfY=rect.height?Math.min(.49,el.offsetHeight/(2*rect.height)):.1;
    el.style.left=100*clamp(p.x,halfX,1-halfX)+'%';el.style.top=100*clamp(p.y,halfY,1-halfY)+'%';el.style.zIndex=String(2+order.findIndex(v=>v.id===p.id));el.classList.toggle('logbook-piled',p.pile);
   }
   if(active)elements.get(active.p.id).style.zIndex='99';
  }
  function finish(e,cancel=false){
   if(!active||e.pointerId!==active.id)return;
   const a=active,p=a.p;
   if(cancel||!a.moved)Object.assign(p,a.before);
   else{const r=stage.getBoundingClientRect(),rx=(e.clientX-r.left)/r.width,ry=(e.clientY-r.top)/r.height;p.pile=pileZone(rx,ry);if(p.pile){p.z=Math.max(...layout.map(v=>v.z))+1;}}
   active=null;reserve.classList.remove('logbook-reserve-active');a.el.classList.remove('logbook-dragging');try{if(a.el.hasPointerCapture(e.pointerId))a.el.releasePointerCapture(e.pointerId);}catch(_){}
   paint();if(!cancel&&a.moved)store(layout);
  }
  for(const p of layout){
   const el=doc.createElement('div');el.className='logbook-object';el.dataset.number=String(p.id).padStart(2,'0');el.setAttribute('aria-label',el.dataset.number+' · '+items[p.id-1]);el.setAttribute('role','img');el.tabIndex=0;
   el.style.backgroundPosition=((p.id-1)%4)*100/3+'% '+Math.floor((p.id-1)/4)*100/3+'%';
   el.addEventListener('pointerdown',e=>{if(active||e.button!==0||e.isPrimary===false)return;const r=stage.getBoundingClientRect(),b=el.getBoundingClientRect();active={id:e.pointerId,p,el,before:{...p},startX:e.clientX,startY:e.clientY,dx:e.clientX-(b.left+b.width/2),dy:e.clientY-(b.top+b.height/2),moved:false};try{el.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();});
   el.addEventListener('pointermove',e=>{const a=active;if(!a||e.pointerId!==a.id)return;const r=stage.getBoundingClientRect();if(!r.width||!r.height)return;if(!a.moved){if(Math.hypot(e.clientX-a.startX,e.clientY-a.startY)<4)return;a.moved=true;p.pile=false;p.z=Math.max(...layout.map(v=>v.z))+1;el.classList.add('logbook-dragging');}
    p.x=clamp((e.clientX-a.dx-r.left)/r.width,0,1);p.y=clamp((e.clientY-a.dy-r.top)/r.height,0,1);reserve.classList.toggle('logbook-reserve-active',pileZone((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height));paint();e.preventDefault();
   });
   el.addEventListener('pointerup',e=>finish(e));el.addEventListener('pointercancel',e=>finish(e,true));el.addEventListener('lostpointercapture',e=>finish(e,true));
   el.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','End'].includes(e.key))return;e.preventDefault();p.pile=e.key==='End';if(!p.pile){p.x=clamp(p.x+(e.key==='ArrowRight'?.035:e.key==='ArrowLeft'?-.035:0),0,1);p.y=clamp(p.y+(e.key==='ArrowDown'?.035:e.key==='ArrowUp'?-.035:0),0,1);}p.z=Math.max(...layout.map(v=>v.z))+1;paint();store(layout);});
   elements.set(p.id,el);stage.append(el);
  }
  paint();return layout;
 }
 const api={items,defaults,restore,pileZone,stack,mount};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NauticLogbookLayout=api;
})(typeof window!=='undefined'?window:globalThis);
