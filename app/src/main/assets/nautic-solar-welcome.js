/* Annual solar clock envelope, offline. Two markers give today's local times. */
(function(root){
 const api=root.NauticDayNight,doc=root.document;if(!api||!doc)return;
 const key='cheersboat-solar-position-v1',W=360,H=64,pad=5;
 const grid=p=>({lat:Math.round(p.lat*20)/20,lon:Math.round(p.lon*20)/20});
 const same=(a,b)=>a&&b&&a.lat===b.lat&&a.lon===b.lon;
 const clock=t=>!Number.isFinite(t)?'—':String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
 // Horizontal axis is an actual local-clock scale. Each flank goes from
 // its summer extreme to its winter extreme; height is illustrative, not
 // a measurement of irradiance. The middle smoothly connects both ranges.
 function geometry(year){
  const valid=year.filter(v=>Number.isFinite(v?.rise)&&Number.isFinite(v?.set));
  const wraps=valid.some(v=>v.rise>=v.set),polar=year.some(v=>v?.state==='day');
  const firstRise=valid.length?Math.min(...valid.map(v=>v.rise)):0,lastRise=valid.length?Math.max(...valid.map(v=>v.rise)):0;
  const firstSet=valid.length?Math.min(...valid.map(v=>v.set)):1440,lastSet=valid.length?Math.max(...valid.map(v=>v.set)):1440;
  const min=wraps||polar?0:firstRise,max=wraps||polar||lastSet<=min?1440:lastSet;
  const range=Math.max(1,max-min),fraction=t=>Math.max(0,Math.min(1,(t-min)/range)),x=t=>pad+(W-2*pad)*fraction(t);
  const shaped=!wraps&&!polar&&lastRise>firstRise&&firstSet>lastRise&&lastSet>firstSet;
  function y(t){
   const f=fraction(t);let height;
   if(!shaped)height=Math.sin(Math.PI*f);
   else if(t<=lastRise)height=.91*Math.sin(Math.PI*.5*(t-firstRise)/(lastRise-firstRise));
   else if(t>=firstSet)height=.91*Math.sin(Math.PI*.5*(lastSet-t)/(lastSet-firstSet));
   else height=.91+.09*Math.sin(Math.PI*(t-lastRise)/(firstSet-lastRise));
   return H-pad-(H-2*pad)*Math.max(0,Math.min(1,height));
  }
  const times=Array.from({length:121},(_,i)=>min+range*i/120);
  if(shaped)times.push(lastRise,firstSet,(lastRise+firstSet)/2);
  times.sort((a,b)=>a-b);
  const d=times.map((t,i)=>(i?'L':'M')+x(t).toFixed(2)+' '+y(t).toFixed(2)).join(' ');
  return {d,area:d+' L'+(W-pad)+' '+(H-pad)+' L'+pad+' '+(H-pad)+' Z',min,max,x,y,fraction};
 }
 // Show actual sunshine for today, with an amber dawn/dusk and a yellow
 // centre. Before sunrise and after sunset the envelope remains dark.
 // Polar day/night and a daylight interval across midnight are not faked.
 function lightStops(v,plot){
  const dark='#25475e',amber='#be9147',bright='#ffe46e';
  if(v.state==='night')return [[0,dark],[1,dark]];
  if(v.state==='day')return [[0,amber],[.5,bright],[1,amber]];
  const a=plot.fraction(v.rise),b=plot.fraction(v.set);
  if(a>b)return [[0,bright],[b/2,bright],[b,amber],[Math.min(a,b+.015),dark],[Math.max(b,a-.015),dark],[a,amber],[(a+1)/2,bright],[1,bright]];
  return [[0,dark],[Math.max(0,a-.015),dark],[a,amber],[(a+b)/2,bright],[b,amber],[Math.min(1,b+.015),dark],[1,dark]];
 }
 root.NauticSolarWelcome={mount(intro){
  const el=doc.createElement('section');el.id='nauticWelcomeSolar';el.setAttribute('data-no-i18n','');el.setAttribute('role','img');
  el.innerHTML='<div class="solar-current"><span class="solar-rise"></span><span class="solar-set"></span></div><svg viewBox="0 0 360 64" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="cheersboat-solar-light" x1="0%" y1="0%" x2="100%" y2="0%"></linearGradient></defs><path class="solar-area" data-curve="solar-clock"/><g data-solar-event="rise"><line class="solar-today" y1="0"/><circle class="solar-point" data-point="rise" r="3.3"/></g><g data-solar-event="set"><line class="solar-today" y1="0"/><circle class="solar-point" data-point="set" r="3.3"/></g><path class="solar-clock-cursor" d="M-3.5 -6 L3.5 -6 L0 0 Z"/></svg><div class="solar-extremes"><span class="solar-earliest"></span><span class="solar-latest"></span></div><div class="solar-note" hidden></div>';
  intro.append(el);
  const select=s=>el.querySelector(s),rise=select('.solar-rise'),set=select('.solar-set'),current=select('.solar-current'),note=select('.solar-note'),svg=select('svg'),bounds=select('.solar-extremes'),gradient=select('linearGradient'),cursor=select('.solar-clock-cursor');
  const tr=s=>root.NauticCatalog?.uiText(s)||s;
  let remembered=null,latest=null,visible=false,timer=0,yearKey='',renderKey='',year=[],plot=null;
  try{const saved=JSON.parse(root.localStorage.getItem(key));if(api.validFix(saved))remembered=grid(saved);}catch(_){}
  function fresh(now){return latest&&now-latest.sourceTime<=30000&&latest.sourceTime<=now+5000;}
  function updateClock(now){
   if(!plot){cursor.style.display='none';return;}
   const minute=now.getHours()*60+now.getMinutes();
   // Outside the annual hour axis there is no honest cursor position.
   cursor.style.display=minute<plot.min||minute>plot.max?'none':'';
   cursor.setAttribute('transform','translate('+plot.x(minute).toFixed(2)+' '+plot.y(minute).toFixed(2)+')');
  }
  function refresh(){
   if(!visible)return;
   const now=new Date(),today=api.solarDayIndex(now),language=root.NauticCatalog?.language?.()||'fr',isFresh=!!fresh(now.getTime()),fix=latest?grid(latest):remembered;
   const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||String(now.getTimezoneOffset());
   const annualKey=fix?[now.getFullYear(),fix.lat,fix.lon,zone].join(':'):'';
   const nextKey=[annualKey,today,language,isFresh].join('|');if(nextKey===renderKey){updateClock(now);return;}renderKey=nextKey;
   const localDate=new Intl.DateTimeFormat(language,{day:'numeric',month:'short'}).format(now);
   if(!fix){
    current.hidden=true;bounds.hidden=true;note.hidden=false;note.textContent=tr('Soleil : attente GPS');svg.style.display='none';
    el.setAttribute('aria-label',note.textContent);return;
   }
   if(annualKey!==yearKey){
    year=api.solarYear(now.getFullYear(),fix);yearKey=annualKey;
    plot=geometry(year);
    select('.solar-area').setAttribute('d',plot.area);
   }
   const value=year[today];if(!value||!plot)return;
   svg.style.display='block';bounds.hidden=false;updateClock(now);
   select('.solar-earliest').textContent=clock(plot.min);select('.solar-latest').textContent=clock(plot.max);
   current.hidden=value.state!=='normal';
   let riseX=0,setX=0;
   for(const name of ['rise','set']){
    const group=select('[data-solar-event="'+name+'"]'),t=value[name],line=group.querySelector('line'),point=group.querySelector('circle');
    group.style.display=Number.isFinite(t)?'':'none';if(!Number.isFinite(t))continue;
    const px=plot.x(t),py=plot.y(t);
    line.setAttribute('x1',px);line.setAttribute('x2',px);line.setAttribute('y2',py);
    point.setAttribute('cx',px);point.setAttribute('cy',py);
    if(name==='rise')riseX=100*px/W;else setX=100*px/W;
   }
   // Give very close labels room; the two markers always retain exact times.
   if(Math.abs(riseX-setX)<25){
    const mid=Math.min(75,Math.max(25,(riseX+setX)/2)),left=mid-13,right=mid+13;
    if(riseX<=setX){riseX=left;setX=right;}else{riseX=right;setX=left;}
   }
   el.style.setProperty('--solar-rise-x',riseX+'%');el.style.setProperty('--solar-set-x',setX+'%');
   rise.textContent='↑ '+clock(value.rise);set.textContent='↓ '+clock(value.set);
   gradient.replaceChildren(...lightStops(value,plot).map(([offset,color])=>{
    const stop=doc.createElementNS('http://www.w3.org/2000/svg','stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color',color);return stop;
   }));
   // No month scale. Only the annual extreme times and today's two markers.
   const polar=value.state==='day'?tr('Jour polaire'):value.state==='night'?tr('Nuit polaire'):'';
   note.textContent=[polar,isFresh?'':tr('Dernière position GPS · heures estimées')].filter(Boolean).join(' · ');
   note.hidden=!note.textContent;
   el.setAttribute('aria-label',[tr('Lever')+' / '+tr('Coucher'),localDate,tr('Lever')+' '+clock(value.rise),tr('Coucher')+' '+clock(value.set),note.textContent||tr('Heures locales estimées')].join(' · '));
  }
  function tick(){timer=0;if(!visible)return;refresh();timer=root.setTimeout(tick,Math.max(100,60000-Date.now()%60000));}
  root.addEventListener('nauticgpsfix',e=>{
   const p=e.detail,now=Date.now();if(!api.validFix(p)||!Number.isFinite(p.sourceTime)||p.sourceTime>now+5000||now-p.sourceTime>30000||!Number.isFinite(p.acc)||p.acc<0||p.acc>5000)return;
   const next=grid(p),changed=!same(next,latest&&grid(latest)),wasFresh=fresh(now);latest=p;
   // Store only the rounded region, and only on a significant move. No track.
   if(!remembered||Math.abs(remembered.lat-next.lat)>=.099||Math.abs(remembered.lon-next.lon)>=.099){
    remembered=next;try{root.localStorage.setItem(key,JSON.stringify(next));}catch(_){}
   }
   if(changed||!wasFresh)refresh();
  });
  root.addEventListener('nautic-language-change',refresh);
  doc.addEventListener('DOMContentLoaded',refresh,{once:true});
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)refresh();});
  return {setVisible(value){if(value===visible)return;visible=value;root.clearTimeout(timer);timer=0;if(visible)tick();}};
 }};
})(window);
