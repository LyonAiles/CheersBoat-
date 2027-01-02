/* Native button hit padding. The invisible pseudo-element belongs to the button,
   so regular clicks, keyboard activation and long presses keep their handlers. */
(()=>{
 'use strict';
 const selector='button,[role="button"],a,input,select,textarea';
 function regions(rects){
  const out=rects.map(r=>{const x=Math.min(7,Math.max(0,(44-r.width)/2)),y=Math.min(7,Math.max(0,(44-r.height)/2));return {left:r.left-x,right:r.right+x,top:r.top-y,bottom:r.bottom+y};});
  for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
   const a=rects[i],b=rects[j],p=out[i],q=out[j];
   if(a.nested?.includes(j)||b.nested?.includes(i))continue;
   if(p.right<=q.left||q.right<=p.left||p.bottom<=q.top||q.bottom<=p.top)continue;
   if(a.right<=b.left){const m=(a.right+b.left)/2;p.right=Math.min(p.right,m);q.left=Math.max(q.left,m);}
   else if(b.right<=a.left){const m=(b.right+a.left)/2;q.right=Math.min(q.right,m);p.left=Math.max(p.left,m);}
   else if(a.bottom<=b.top){const m=(a.bottom+b.top)/2;p.bottom=Math.min(p.bottom,m);q.top=Math.max(q.top,m);}
   else if(b.bottom<=a.top){const m=(b.bottom+a.top)/2;q.bottom=Math.min(q.bottom,m);p.top=Math.max(p.top,m);}
   else {Object.assign(p,{left:a.left,right:a.right,top:a.top,bottom:a.bottom});Object.assign(q,{left:b.left,right:b.right,top:b.top,bottom:b.bottom});}
  }
  return out;
 }
 const positions=new WeakMap();
 let frame=null;
 function refresh(){
  frame=null;
  const modal=document.querySelector('dialog[open]');
  const nodes=[...document.querySelectorAll(selector)].filter(el=>{
   if(el.closest('.nautic-sav-layer'))return false;
   const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&(!modal||modal.contains(el))&&getComputedStyle(el).visibility!=='hidden'&&!el.disabled;
  });
  const rects=nodes.map((el,i)=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,nested:nodes.flatMap((other,j)=>i!==j&&el.contains(other)?[j]:[])};});
  const padded=regions(rects),active=new Set();
  nodes.forEach((el,i)=>{
   if(!el.matches('button,[role="button"]')||el.dataset.nauticHitStrict==='true')return;
   if(!el.classList.contains('nautic-hit-target')&&!['none','normal',''].includes(getComputedStyle(el,'::before').content))return;
   const r=rects[i],p=padded[i];
   const pads={top:Math.max(0,r.top-p.top),right:Math.max(0,p.right-r.right),bottom:Math.max(0,p.bottom-r.bottom),left:Math.max(0,r.left-p.left)};
   if(!Object.values(pads).some(v=>v>0))return;
   if(['static',''].includes(getComputedStyle(el).position)){
    const original={value:el.style.getPropertyValue('position'),priority:el.style.getPropertyPriority('position')};
    el.style.position='relative';
    // CSS !important can force static despite the inline change. An
    // absolute pseudo-element would then cover a containing ancestor,
    // not the button, and intercept every neighbouring control.
    if(['static',''].includes(getComputedStyle(el).position)){
     if(original.value)el.style.setProperty('position',original.value,original.priority);else el.style.removeProperty('position');
     return;
    }
    positions.set(el,original);
   }
   active.add(el);el.classList.add('nautic-hit-target');
   for(const [side,v]of Object.entries(pads))el.style.setProperty('--hit-'+side,v+'px');
  });
  for(const el of document.querySelectorAll('.nautic-hit-target'))if(!active.has(el)){el.classList.remove('nautic-hit-target');const original=positions.get(el);if(original&&el.style.position==='relative'){if(original.value)el.style.setProperty('position',original.value,original.priority);else el.style.removeProperty('position');positions.delete(el);}for(const side of ['top','right','bottom','left'])el.style.removeProperty('--hit-'+side);}
 }
 const schedule=()=>{if(frame===null)frame=requestAnimationFrame(refresh);};
 const observer=new MutationObserver(changes=>{
  if(changes.some(c=>c.type==='attributes'?(c.oldValue!==c.target.getAttribute(c.attributeName)&&(c.target.matches(selector+',dialog')||c.target.querySelector(selector))):[...c.addedNodes,...c.removedNodes].some(n=>n.nodeType===1&&(n.matches(selector)||n.querySelector(selector)))))schedule();
 });
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open','disabled'],attributeOldValue:true});
 window.addEventListener('resize',schedule);document.addEventListener('scroll',schedule,{capture:true,passive:true});
 window.nauticHitTargets={regions,refresh};schedule();
})();
