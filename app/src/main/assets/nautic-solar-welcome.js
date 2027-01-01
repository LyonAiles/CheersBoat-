/* Annual night-duration curve, offline. The day marker shows actual local clock times. */
(function(root){
 const api=root.NauticDayNight,doc=root.document;if(!api||!doc)return;
 const key='cheersboat-solar-position-v1',W=360,H=64,pad=5;
 const grid=p=>({lat:Math.round(p.lat*20)/20,lon:Math.round(p.lon*20)/20});
 const same=(a,b)=>a&&b&&a.lat===b.lat&&a.lon===b.lon;
 const x=(i,n)=>pad+(W-2*pad)*i/(n-1);
 const clock=t=>t===null?'—':String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
 // Scale to the actual regional annual range, but avoid magnifying a near-flat
 // equatorial year into a fictitious seasonal swing. Clock changes do not affect
 // astronomical night duration.
 function geometry(year){
  const values=year.map(v=>v.nightMinutes),min=Math.min(...values),max=Math.max(...values);
  const mid=(min+max)/2,range=Math.max(max-min,90),upper=mid+range/2;
  const y=t=>pad+(H-2*pad)*(upper-t)/range;
  const d=year.map((v,i)=>(i?'L':'M')+x(i,year.length).toFixed(2)+' '+y(v.nightMinutes).toFixed(2)).join(' ');
  return {d,area:d+' L'+(W-pad)+' '+(H-pad)+' L'+pad+' '+(H-pad)+' Z',y};
 }
 root.NauticSolarWelcome={mount(intro){
  const el=doc.createElement('section');el.id='nauticWelcomeSolar';el.setAttribute('data-no-i18n','');el.setAttribute('role','img');
  el.innerHTML='<div class="solar-current"><span class="solar-rise"></span><span class="solar-set"></span></div><svg viewBox="0 0 360 64" preserveAspectRatio="none" aria-hidden="true"><path class="solar-area"/><path class="solar-curve" data-curve="night"/><line class="solar-today" y1="0"/><circle class="solar-point" data-point="today" r="3.3"/></svg><div class="solar-note" hidden></div>';
  intro.prepend(el);
  const select=s=>el.querySelector(s),rise=select('.solar-rise'),set=select('.solar-set'),current=select('.solar-current'),note=select('.solar-note'),svg=select('svg');
  const tr=s=>root.NauticCatalog?.uiText(s)||s;
  let remembered=null,latest=null,visible=false,timer=0,yearKey='',renderKey='',year=[],plot=null;
  try{const saved=JSON.parse(root.localStorage.getItem(key));if(api.validFix(saved))remembered=grid(saved);}catch(_){}
  function fresh(now){return latest&&now-latest.sourceTime<=30000&&latest.sourceTime<=now+5000;}
  function refresh(){
   if(!visible)return;
   const now=new Date(),today=api.solarDayIndex(now),language=root.NauticCatalog?.language?.()||'fr',isFresh=!!fresh(now.getTime()),fix=latest?grid(latest):remembered;
   const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||String(now.getTimezoneOffset());
   const annualKey=fix?[now.getFullYear(),fix.lat,fix.lon,zone].join(':'):'';
   const nextKey=[annualKey,today,language,isFresh].join('|');if(nextKey===renderKey)return;renderKey=nextKey;
   const localDate=new Intl.DateTimeFormat(language,{day:'numeric',month:'short'}).format(now);
   if(!fix){
    current.hidden=true;note.hidden=false;note.textContent=tr('Soleil : attente GPS');svg.style.display='none';
    el.setAttribute('aria-label',note.textContent);return;
   }
   if(annualKey!==yearKey){
    year=api.solarYear(now.getFullYear(),fix);yearKey=annualKey;
    plot=geometry(year);
    select('[data-curve="night"]').setAttribute('d',plot.d);
    select('.solar-area').setAttribute('d',plot.area);
   }
   const value=year[today];if(!value||!plot)return;
   svg.style.display='block';current.hidden=false;
   const px=x(today,year.length),py=plot.y(value.nightMinutes),line=select('.solar-today'),point=select('[data-point="today"]');
   line.setAttribute('x1',px);line.setAttribute('x2',px);line.setAttribute('y2',py);
   point.setAttribute('cx',px);point.setAttribute('cy',py);
   el.style.setProperty('--solar-x',(100*px/W)+'%');
   rise.textContent='↑ '+clock(value.rise);set.textContent='↓ '+clock(value.set);
   // No month scale or repeated caption. Only current hours and exceptional statuses.
   const polar=value.state==='day'?tr('Jour polaire'):value.state==='night'?tr('Nuit polaire'):'';
   note.textContent=[polar,isFresh?'':tr('Dernière position GPS · heures estimées')].filter(Boolean).join(' · ');
   note.hidden=!note.textContent;
   el.setAttribute('aria-label',[tr('Durée de la nuit'),localDate,tr('Lever')+' '+clock(value.rise),tr('Coucher')+' '+clock(value.set),note.textContent||tr('Heures locales estimées')].join(' · '));
  }
  function tick(){timer=0;if(!visible)return;refresh();timer=root.setTimeout(tick,60000);}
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
