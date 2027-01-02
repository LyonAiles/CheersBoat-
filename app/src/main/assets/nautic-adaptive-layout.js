/* Dashboard geometry: allocate the chart first, then fit the surrounding
 * controls. All coordinates are CSS pixels of the usable native viewport.
 * No continuous polling, network, or dependency on appearance sliders. */
(function(root){
 'use strict';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 // Six flag touch targets, distributed around the physical cutout; battery
 // and privacy indicator are separate occupied rectangles. No guessed notch.
 function flagSlots(width,insets={}){
  const {top=0,left=0,right=0,notchLeft=0,notchRight=0,notchBottom=0,batteryLeft=0,batteryRight=0,batteryTop=0,batteryBottom=0}=insets;
  // Android occasionally reports only the safe height, not the physical
  // rectangle. In that case reserve a conservative central interval.
  const actual=notchRight>notchLeft,half=top>0?Math.min(width*.22,Math.max(14,top*.75)):0;
  const cutL=actual?notchLeft:Math.floor(width/2-half),cutR=actual?notchRight:Math.ceil(width/2+half);
  const cutBottom=actual?notchBottom:top,corner=clamp(Math.ceil(top*.42),12,20),gap=2;
  const leftStart=left+corner,rightEnd=width-right-corner;
  const batteryValid=batteryRight>batteryLeft&&batteryBottom>batteryTop;
  // The only permitted intrusion is the top edge of the centered clock
  // frame. Keep the text, flags, battery and side title controls unobstructed.
  const center=(width+left-right)/2,clockWidth=clamp(Math.round((width-left-right-4)*.19),54,72);
  const centered=cutL>=center-clockWidth/2+2&&cutR<=center+clockWidth/2-2;
  const headerTop=rects=>Math.max(2,Math.max(top,cutBottom)-(centered?6:0),batteryValid?batteryBottom+1:0,...rects.map(r=>r.y+r.size+1));

  const clear=(x,y,n)=>!(y<cutBottom+1&&x<cutR+2&&x+n>cutL-2)&&
   !(batteryValid&&x<batteryRight+2&&x+n>batteryLeft-2&&y<batteryBottom+1&&y+n>batteryTop-1);
  // Selected language (slot 0) on the right, all five
  // others on the left. First try a single row at the highest safe y.
  for(let fy=2;fy<=Math.max(top,batteryBottom)+2;fy++)for(let n=23;n>=16;n--){
   const y=2,xs=Array.from({length:5},(_,i)=>leftStart+i*(n+gap));
   if(xs.at(-1)+n>cutL-2||xs.some(x=>!clear(x,y,n)))continue;
   // Prefer the selected flag just left of battery, not against the rounded edge.
   const end=batteryValid&&batteryLeft>cutR?Math.min(rightEnd,batteryLeft-3):rightEnd;
   {
    const limit=end>=cutR+3+n?end:(fy<batteryBottom+1?end:rightEnd);
    for(let x=Math.floor(limit-n);x>=cutR+3;x--)if(clear(x,fy,n)){
     const rects=[{x,y:fy,size:n},...xs.map(x=>({x,y,size:n}))];
     return {size:n,y,xs:rects.map(r=>r.x),rects,top:headerTop(rects)};
    }
   }
  }
  // Narrow/offset cutout: keep the French flag on the right, use up to
  // two compact rows left of the cutout rather than losing all top space.
  const n=18,rects=[],cols=Math.max(1,Math.floor((cutL-2-leftStart+gap)/(n+gap)));
  for(let i=0;i<5;i++){const x=leftStart+(i%cols)*(n+gap),y=2+Math.floor(i/cols)*(n+gap);if(x+n>cutL-2||!clear(x,y,n))return null;rects.push({x,y,size:n});}
  for(let y=2;y<=Math.max(top,batteryBottom)+n;y++)for(let x=Math.min(rightEnd-n,batteryValid&&y<batteryBottom+1?batteryLeft-n-3:rightEnd-n);x>=cutR+3;x--)if(clear(x,y,n)){
   rects.unshift({x,y,size:n});return {size:n,y:2,xs:rects.map(r=>r.x),rects,top:headerTop(rects)};
  }
  return null;
 }
 function calculate(width,height,{flagsAbove=false,helpCount=3}={}){
  const w=Math.max(1,Math.floor(width)),h=Math.max(1,Math.floor(height));
  const gap=clamp(Math.round(Math.min(w,h)*.006),2,4);
  const side=w>=540&&w>=h*1.12;
  const headerSingle=flagsAbove;
  const header=headerSingle?40:60,body=Math.max(1,h-header-gap);
  const headerButton=clamp(Math.floor((w-142-gap*4)/Math.max(3,helpCount)),24,32);
  const clock=clamp(Math.round(w*.19),54,72);
  let upper=0,instruments=0,cameras=0,left=0,right=0,upperCols=0,upperRows=0,mapWidth=w,mapHeight=0,lower=h<300?20:clamp(Math.floor(w/15),20,26),scrollUpper=false;
  if(side){
   upperCols=body<286?2:1; upperRows=Math.ceil(6/upperCols);
   left=clamp(Math.round(w*.17),upperCols===2?120:82,190);
   right=clamp(Math.round(w*.17),82,200);
   // Reserve at least 60% of the width where the controls permit it.
   const sideBudget=Math.max(0,w-Math.max(220,Math.floor(w*.60))-gap*2);
   if(left+right>sideBudget){const ratio=sideBudget/(left+right);left=Math.max(72,Math.floor(left*ratio));right=Math.max(72,sideBudget-left);}
   mapWidth=Math.max(1,w-left-right-gap*2);
   instruments=clamp(Math.round(body*.19),42,78);
   mapHeight=Math.max(1,body-instruments-lower-gap*2);
  }else{
   upperCols=w>=550?6:3;upperRows=Math.ceil(6/upperCols);
   // Compact controls first, with readable content and no extra vertical
   // spacing. On very short screens one horizontal row replaces two rows.
   if(body<350&&upperRows>1){upperRows=1;upperCols=6;scrollUpper=true;}
   const upperRow=clamp(Math.round(h*.055),42,53);
   upper=upperRows*upperRow+(upperRows-1)*gap;
   instruments=clamp(Math.round(h*.068),46,66);
   cameras=clamp(Math.round(h*.072),46,70);
   const overhead=4*gap+lower,available=Math.max(0,body-overhead);
   const desiredMap=Math.min(Math.max(150,Math.floor(available*.57)),Math.max(1,available-upperRows*40-(upperRows-1)*gap-84));
   let excess=Math.max(0,upper+instruments+cameras-(available-desiredMap));
   for(const [key,min] of [['cameras',42],['instruments',42],['upper',upperRows*40+(upperRows-1)*gap]]){
    const value=key==='cameras'?cameras:key==='instruments'?instruments:upper;
    const reduce=Math.min(excess,Math.max(0,value-min));excess-=reduce;
    if(key==='cameras')cameras-=reduce;else if(key==='instruments')instruments-=reduce;else upper-=reduce;
   }
   mapHeight=Math.max(1,available-upper-instruments-cameras);
  }
  const toolbarButton=clamp(Math.floor((mapWidth-8-7*2)/8),24,mapHeight<160?28:36),toolbar=toolbarButton+10;
  // Right thumb always: shrink a single rail first. Only genuinely short
  // landscape windows use additional columns, still anchored to the right.
  const railGap=Math.max(6,gap),railBottom=mapHeight<160?22:30,railSpace=Math.max(1,mapHeight-toolbar-railBottom-railGap);
  let railCols=1,railRows=6,railButton=28;
  for(const cols of [1,2,3,4,6]){
   const rows=Math.ceil(3/cols)+Math.ceil(6/cols),size=Math.min(36,Math.floor((railSpace-(rows-1)*railGap)/rows));
   if(size>=24||cols===6){railCols=cols;railRows=Math.ceil(6/cols);railButton=clamp(size,16,36);break;}
  }
  const railStack=railRows*railButton+(railRows-1)*railGap,step=railButton+railGap,railVertical=railCols===1,railCombined=false;
  const railStart=toolbar+railGap,railTopRows=Math.ceil(3/railCols),homeTop=railStart+Math.floor(1/railCols)*step,homeRight=4+(1%railCols)*step,sceneTop=railStart+Math.floor(2/railCols)*step,sceneRight=4+(2%railCols)*step;
  return {w,h,gap,side,headerSingle,header,body,headerButton,clock,upper,instruments,cameras,left,right,upperCols,upperRows,mapWidth,mapHeight,lower,scrollUpper,toolbarButton,toolbar,railButton,railGap,railStack,railBottom,railStart,railTopRows,homeTop,homeRight,sceneTop,sceneRight,step,railVertical,railCombined,railCols,railRows,readoutBottom:8};

 }
 const doc=root.document;
 if(typeof module!=='undefined')module.exports={calculate,flagSlots};
 if(!doc)return;
 const app=doc.getElementById('app'),header=app?.querySelector('header'),map=doc.getElementById('mapWrap');
 if(!app||!header||!map)return;
 let pending=false,last='';
 function apply(){
  pending=false;
  const flags=doc.getElementById('nauticLanguageFlags'),clock=doc.getElementById('clock');
  const slots=flagSlots(app.clientWidth||root.innerWidth,root.nauticDashboardInsets);
  const flagsAbove=!!slots;
  if(clock){if(clock.parentElement!==header)header.append(clock);clock.dataset.nauticHitStrict='true';clock.style.removeProperty('z-index');}
  for(const button of header.querySelectorAll('#nauticHeaderControls button'))button.dataset.nauticHitStrict='true';
  for(const button of flags?.querySelectorAll('button')||[])button.dataset.nauticHitStrict='true';
  if(flags&&!flagsAbove&&flags.parentElement!==header)header.append(flags);
  if(flags&&flagsAbove&&flags.parentElement!==app)app.append(flags);
  // One safe-area padding policy; read the actual viewport after the OS
  // cutout report, not a hardcoded physical screen size or density.
  const style=root.getComputedStyle(doc.documentElement);
  const safe=side=>Math.max(0,parseFloat(style.getPropertyValue('--nautic-safe-'+side))||0);
  const w=Math.max(1,(app.clientWidth||root.innerWidth)-safe('left')-safe('right')-4);
  const headerTop=slots?slots.top:Math.max(2,safe('top')+2);
  const h=Math.max(1,(app.clientHeight||root.innerHeight)-headerTop-safe('bottom')-2);
  const p=calculate(w,h,{flagsAbove,helpCount:header.querySelectorAll('#nauticHeaderControls button:not([hidden])').length});
  const signature=JSON.stringify([p,slots,headerTop]);
  app.style.setProperty('--adaptive-top',headerTop+'px');
  app.dataset.adaptiveFlags=slots?'notch':'header';
  if(flags){
   const buttons=[...flags.querySelectorAll('button')];
   const language=root.NauticCatalog?.language?.();
   const selected=buttons.find(b=>b.dataset.language===language)||buttons.find(b=>b.getAttribute('aria-pressed')==='true')||buttons[0];
   const ordered=selected?[selected,...buttons.filter(b=>b!==selected)]:[];
   ordered.forEach((b,i)=>{
    b.dataset.adaptiveHonor=String(i===0);
    const rect=slots?.rects[i];
    if(rect){b.style.setProperty('--flag-x',rect.x+'px');b.style.setProperty('--flag-y',rect.y+'px');b.style.setProperty('--flag-size',rect.size+'px');}
   });
  }
  if(signature===last)return;last=signature;
  for(const [selector,ids] of [['.right',['cam1Card','cam2Card','cam3Card']],['.gauges',['trematageCard','speedCard','headingCard','weatherCard']]]){
   const container=app.querySelector(selector);if(!container)continue;
   const nodes=ids.map(id=>doc.getElementById(id)).filter(node=>node?.parentElement===container);
   if(nodes.some((node,i)=>[...container.children].filter(child=>nodes.includes(child))[i]!==node))nodes.forEach(node=>container.append(node));
  }
  app.classList.add('nautic-adaptive-layout');app.classList.remove('nautic-central-expanded','nautic-layout-custom','nautic-layout-manoeuvres');
  app.dataset.adaptiveMode=p.side?'side':'stack';
  app.dataset.adaptiveHeader=p.headerSingle?'single':'double';
  app.dataset.adaptiveUpper=p.scrollUpper?'scroll':'grid';
  app.dataset.adaptiveRail=p.railVertical?'vertical':'right-grid';
  for(const name of ['gap','header','headerButton','clock','upper','instruments','cameras','left','right','lower','toolbarButton','toolbar','railButton','railGap','railStack','railBottom','railStart','homeTop','homeRight','sceneTop','sceneRight','step','readoutBottom']){
   app.style.setProperty('--adaptive-'+name.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),p[name]+'px');
  }
  for(const name of ['upperCols','upperRows','railCols','railRows'])app.style.setProperty('--adaptive-'+name.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),String(p[name]));
  // All legacy consumers of spacing use this computed interval, not a slider.
  app.style.setProperty('--nautic-button-gap',p.gap+'px');
  app.style.setProperty('--nautic-scale','1');
  app.style.setProperty('--nautic-lower-toolbar-height',p.lower+'px');
 }
 function schedule(){if(pending)return;pending=true;if(root.requestAnimationFrame)root.requestAnimationFrame(apply);else root.setTimeout(apply,0);}
 root.NauticAdaptiveLayout={calculate,schedule};
 for(const name of ['resize','orientationchange','nautic-screen-insets-change','nautic-language-change'])root.addEventListener(name,schedule);
 if(root.ResizeObserver){const ro=new root.ResizeObserver(schedule);ro.observe(app);}
 apply();
})(typeof window!=='undefined'?window:globalThis);
