/* Captain's desk: local, freely arranged objects. No objects invoke tools yet. */
(function(root){
 'use strict';
 const items=['Boussole marine','Compas à pointes','Rose des vents','Parchemin','Sextant','Longue-vue','Sablier','Journal relié','Plume','Encrier','Lanterne','Cloche de bord','Carte marine','Baromètre','Chronomètre','Cordage'];
 const key='cheersboat-journal-layout-v1',clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),scale=n=>clamp(n,.4,2.6);
 // Preserve the previous tabletop composition when extending the stage to the wall.
 function defaults(){return items.map((_,i)=>({id:i+1,x:.135+(i%4)*.243,y:.26+.74*(.115+Math.floor(i/4)*.215),z:i+1,pile:false,scale:1}));}
 function restore(raw){
  let saved;try{saved=JSON.parse(raw);}catch(_){}if(!Array.isArray(saved))return defaults();
  return defaults().map(d=>{const s=saved.find(v=>v?.id===d.id);if(!s||!Number.isFinite(s.x)||!Number.isFinite(s.y))return d;const modern=Number.isFinite(s.scale);return {...d,x:clamp(s.x,0,1),y:clamp(modern?s.y:.26+.74*s.y,0,1),z:Number.isFinite(s.z)?clamp(s.z,0,100000):d.z,pile:s.pile===true,scale:modern?scale(s.scale):1};});
 }
 function store(layout){layout.slice().sort((a,b)=>a.z-b.z).forEach((p,i)=>{p.z=i+1;});try{root.localStorage.setItem(key,JSON.stringify(layout));}catch(_){}}
 function read(){try{return restore(root.localStorage.getItem(key));}catch(_){return defaults();}}
 function pileZone(x,y){return x>=.74&&y>=.87;}
 function stack(layout){const piled=layout.filter(p=>p.pile).sort((a,b)=>a.z-b.z);piled.forEach((v,i)=>{v.x=.865-Math.min(i,8)*.008;v.y=.94-Math.min(i,8)*.004;});return piled.length;}
 function mount(stage){
  if(!stage)return;
  const layout=read(),doc=stage.ownerDocument,elements=new Map();
  let active=null,selected=null;
  const reserve=doc.createElement('div');reserve.className='logbook-reserve';reserve.setAttribute('aria-hidden','true');stage.append(reserve);
  function paint(){
   const count=stack(layout),rect=stage.getBoundingClientRect(),order=layout.slice().sort((a,b)=>a.z-b.z);
   reserve.dataset.count=count?String(count):'';
   for(const p of layout){const el=elements.get(p.id);if(!el)continue;el.style.setProperty('--logbook-scale',p.scale);
    const halfX=rect.width?Math.min(.49,el.offsetWidth/(2*rect.width)):.1,halfY=rect.height?Math.min(.49,el.offsetHeight/(2*rect.height)):.1;
    el.style.left=100*clamp(p.x,halfX,1-halfX)+'%';el.style.top=100*clamp(p.y,halfY,1-halfY)+'%';el.style.zIndex=String(2+order.findIndex(v=>v.id===p.id));el.classList.toggle('logbook-piled',p.pile);el.classList.toggle('logbook-selected',selected===p.id);
   }
   if(active)active.el.style.zIndex='99';
  }
  const pos=e=>({x:e.clientX,y:e.clientY});
  const span=(a,b)=>Math.max(8,Math.hypot(a.x-b.x,a.y-b.y));
  const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  function front(p){p.z=Math.max(...layout.map(v=>v.z))+1;p.pile=false;}
  function startMove(a){if(a.moved)return;a.moved=true;front(a.p);a.el.classList.add('logbook-dragging');}
  function capture(id){try{stage.setPointerCapture(id);}catch(_){}}
  function release(id){try{if(stage.hasPointerCapture(id))stage.releasePointerCapture(id);}catch(_){}}
  function center(el){const b=el.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2};}
  function startPinch(a){
   const [one,two]=a.pointers.values(),m=mid(one,two);
   a.pinch={distance:span(one,two),mid:m,x:a.p.x,y:a.p.y,scale:a.p.scale};a.resized=true;
  }
  stage.addEventListener('pointerdown',e=>{
   if(active){
    if(active.pointers.size!==1||active.pointers.has(e.pointerId)||active.mode==='grip'||e.pointerType==='mouse')return;
    active.pointers.set(e.pointerId,pos(e));capture(e.pointerId);startPinch(active);e.preventDefault();return;
   }
   const el=e.target.closest?.('.logbook-object');if(!el||e.button!==0||e.isPrimary===false)return;
   const p=layout.find(v=>v.id===Number(el.dataset.number));if(!p)return;
   selected=p.id;const c=center(el),grip=e.target.closest?.('.logbook-resize-handle');
   active={p,el,before:{...p},pointers:new Map([[e.pointerId,pos(e)]]),mode:grip?'grip':'move',start:pos(e),center:c,dx:e.clientX-c.x,dy:e.clientY-c.y,scale:p.scale,moved:false,resized:false,pinch:null};
   stage.classList.add('logbook-interacting');capture(e.pointerId);paint();e.preventDefault();
  });
  stage.addEventListener('pointermove',e=>{
   const a=active;if(!a||!a.pointers.has(e.pointerId))return;const r=stage.getBoundingClientRect();if(!r.width||!r.height)return;
   const q=pos(e),p=a.p;a.pointers.set(e.pointerId,q);
   if(a.pointers.size===2&&a.pinch){
    const [one,two]=a.pointers.values(),m=mid(one,two),distance=span(one,two);if(!a.moved&&Math.abs(distance-a.pinch.distance)<4&&span(m,a.pinch.mid)<=8)return;startMove(a);p.scale=scale(a.pinch.scale*distance/a.pinch.distance);
    p.x=clamp(a.pinch.x+(m.x-a.pinch.mid.x)/r.width,0,1);p.y=clamp(a.pinch.y+(m.y-a.pinch.mid.y)/r.height,0,1);
   }else if(a.mode==='grip'){
    if(!a.moved&&Math.hypot(q.x-a.start.x,q.y-a.start.y)<4)return;
    startMove(a);a.resized=true;p.scale=scale(a.scale*span(q,a.center)/span(a.start,a.center));
   }else{
    if(!a.moved&&Math.hypot(q.x-a.start.x,q.y-a.start.y)<4)return;
    startMove(a);p.x=clamp((q.x-a.dx-r.left)/r.width,0,1);p.y=clamp((q.y-a.dy-r.top)/r.height,0,1);
   }
   reserve.classList.toggle('logbook-reserve-active',!a.resized&&pileZone((q.x-r.left)/r.width,(q.y-r.top)/r.height));paint();e.preventDefault();
  });
  function finish(e,cancel=false){
   const a=active;if(!a||!a.pointers.has(e.pointerId))return;const p=a.p;
   a.pointers.delete(e.pointerId);release(e.pointerId);
   if(!cancel&&a.pointers.size){const q=a.pointers.values().next().value,c=center(a.el);a.pinch=null;a.start=q;a.dx=q.x-c.x;a.dy=q.y-c.y;return;}
   if(cancel||!a.moved)Object.assign(p,a.before);
   else if(!a.resized){const r=stage.getBoundingClientRect();p.pile=pileZone((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);if(p.pile)p.z=Math.max(...layout.map(v=>v.z))+1;}
   active=null;for(const id of a.pointers.keys())release(id);stage.classList.remove('logbook-interacting');reserve.classList.remove('logbook-reserve-active');a.el.classList.remove('logbook-dragging');
   paint();if(!cancel&&a.moved)store(layout);
  }
  stage.addEventListener('pointerup',e=>finish(e));stage.addEventListener('pointercancel',e=>finish(e,true));stage.addEventListener('lostpointercapture',e=>finish(e,true));
  for(const p of layout){
   const el=doc.createElement('div');el.className='logbook-object';el.dataset.number=String(p.id).padStart(2,'0');el.setAttribute('aria-label',el.dataset.number+' · '+items[p.id-1]);el.setAttribute('role','img');el.tabIndex=0;
   el.style.backgroundPosition=((p.id-1)%4)*100/3+'% '+Math.floor((p.id-1)/4)*100/3+'%';
   const grip=doc.createElement('span');grip.className='logbook-resize-handle';grip.setAttribute('aria-hidden','true');el.append(grip);
   el.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','End','+','-','='].includes(e.key))return;e.preventDefault();selected=p.id;p.pile=e.key==='End';if(!p.pile){p.x=clamp(p.x+(e.key==='ArrowRight'?.035:e.key==='ArrowLeft'?-.035:0),0,1);p.y=clamp(p.y+(e.key==='ArrowDown'?.035:e.key==='ArrowUp'?-.035:0),0,1);if(['+','-','='].includes(e.key))p.scale=scale(p.scale*(e.key==='-'?.9:1.1));}p.z=Math.max(...layout.map(v=>v.z))+1;paint();store(layout);});
   elements.set(p.id,el);stage.append(el);
  }
  paint();return layout;
 }
 const api={items,defaults,restore,pileZone,stack,mount};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NauticLogbookLayout=api;
})(typeof window!=='undefined'?window:globalThis);
