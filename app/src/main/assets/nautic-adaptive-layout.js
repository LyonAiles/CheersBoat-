/* Dashboard geometry: allocate the chart first, then fit the surrounding
 * controls. All coordinates are CSS pixels of the usable native viewport.
 * No continuous polling, network, or dependency on appearance sliders. */
(function(root){
 'use strict';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 // Six flag touch targets, distributed around the physical cutout; battery
 // and privacy indicator are separate occupied rectangles. No guessed notch.
 function flagSlots(width,insets={}){
  const {top=0,left=0,right=0,notchLeft=0,notchRight=0,notchBottom=0,batteryLeft=0,batteryRight=0,batteryTop=0,batteryBottom=0,batteryAbove=false}=insets;
  if(top<20||notchRight<=notchLeft)return null;
  const candidates=[];
  for(let size=24;size>=18;size-=2)for(let y=Math.floor(top-size);y>=1;y--){
   const l=[],r=[],end=width-right-3;
   for(let x=left+3;x+size<=end;x+=size+2){
    if(x<notchRight+3&&x+size>notchLeft-3&&y<notchBottom+2)continue;
    if(batteryAbove&&y<batteryBottom+1&&y+size>batteryTop-1&&x+size>batteryLeft-2&&x<batteryRight+2)continue;
    // The rightmost privacy marker is kept clear in the battery row.
    if(batteryAbove&&y<batteryBottom+1&&x+size>width-right-30)continue;
    if(x+size<=notchLeft-2)l.push(x);else if(x>=notchRight+2)r.push(x);
   }
   for(const count of [3,4,2,5,1])if(l.length>=count&&r.length>=6-count){
    const xs=[...l.slice(0,count),...r.slice(0,6-count)];
    candidates.push({size,y,xs,score:(count===3?100:count===2||count===4?50:0)+size*2+y/100});break;
   }
  }
  return candidates.sort((a,b)=>b.score-a.score)[0]||null;
 }
 function calculate(width,height,{flagsAbove=false,helpCount=3}={}){
  const w=Math.max(1,Math.floor(width)),h=Math.max(1,Math.floor(height));
  const gap=clamp(Math.round(Math.min(w,h)*.006),2,4);
  const side=w>=540&&w>=h*1.12;
  const headerSingle=flagsAbove;
  const header=headerSingle?30:50,body=Math.max(1,h-header-gap);
  const headerButton=clamp(Math.floor((w-142-gap*4)/Math.max(3,helpCount)),24,32);
  const clock=clamp(Math.round(w*.19),54,72);
  let upper=0,instruments=0,cameras=0,left=0,right=0,upperCols=0,upperRows=0,mapWidth=w,mapHeight=0,lower=clamp(Math.floor(w/15),20,26),scrollUpper=false;
  if(side){
   upperCols=body<286?2:1; upperRows=Math.ceil(6/upperCols);
   left=clamp(Math.round(w*.17),upperCols===2?120:82,190);
   right=clamp(Math.round(w*.17),82,200);
   // Reserve at least 60% of the width where the controls permit it.
   const sideBudget=Math.max(0,w-Math.max(220,Math.floor(w*.60))-gap*2);
   if(left+right>sideBudget){const ratio=sideBudget/(left+right);left=Math.max(72,Math.floor(left*ratio));right=Math.max(72,sideBudget-left);}
   mapWidth=Math.max(1,w-left-right-gap*2);
   instruments=clamp(Math.round(body*.19),44,78);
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
  const toolbarButton=clamp(Math.floor((mapWidth-8-7*2)/8),24,36),toolbar=toolbarButton+10;
  // Right thumb always: shrink a single rail first. Only genuinely short
  // landscape windows use additional columns, still anchored to the right.
  const railSpace=Math.max(1,mapHeight-toolbar-22-gap);
  let railCols=1,railRows=6,railButton=28;
  for(const cols of [1,2,3,4,6]){
   const rows=(cols===1?2:1)+Math.ceil(6/cols),size=Math.min(36,Math.floor((railSpace-(rows-1)*gap)/rows));
   if(size>=24||cols===6){railCols=cols;railRows=Math.ceil(6/cols);railButton=clamp(size,16,36);break;}
  }
  const step=railButton+gap,railVertical=railCols===1,railCombined=false;
  return {w,h,gap,side,headerSingle,header,body,headerButton,clock,upper,instruments,cameras,left,right,upperCols,upperRows,mapWidth,mapHeight,lower,scrollUpper,toolbarButton,toolbar,railButton,step,railVertical,railCombined,railCols,railRows,readoutBottom:8};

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
  if(clock&&clock.parentElement!==header)header.append(clock);
  if(flags&&!flagsAbove&&flags.parentElement!==header)header.append(flags);
  if(flags&&flagsAbove&&flags.parentElement!==app)app.append(flags);
  // One safe-area padding policy; read the actual viewport after the OS
  // cutout report, not a hardcoded physical screen size or density.
  const style=root.getComputedStyle(doc.documentElement);
  const safe=side=>Math.max(0,parseFloat(style.getPropertyValue('--nautic-safe-'+side))||0);
  const w=Math.max(1,(app.clientWidth||root.innerWidth)-safe('left')-safe('right')-4);
  const h=Math.max(1,(app.clientHeight||root.innerHeight)-safe('top')-safe('bottom')-4);
  const p=calculate(w,h,{flagsAbove,helpCount:header.querySelectorAll('#nauticHeaderControls button:not([hidden])').length});
  const signature=JSON.stringify([p,slots]);
  app.dataset.adaptiveFlags=slots?'notch':'header';
  if(flags){[...flags.querySelectorAll('button')].forEach((b,i)=>{if(slots){b.style.setProperty('--flag-x',slots.xs[i]+'px');b.style.setProperty('--flag-y',slots.y+'px');b.style.setProperty('--flag-size',slots.size+'px');}});}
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
  for(const name of ['gap','header','headerButton','clock','upper','instruments','cameras','left','right','lower','toolbarButton','toolbar','railButton','step','readoutBottom']){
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
