/* Annual daylight chart. Offline, using only existing navigation GPS fixes. */
(function(root){
 const api=root.NauticDayNight,doc=root.document;if(!api||!doc)return;
 const key='cheersboat-solar-position-v1',W=360,H=42,pad=3;
 const grid=p=>({lat:Math.round(p.lat*20)/20,lon:Math.round(p.lon*20)/20});
 const same=(a,b)=>a&&b&&a.lat===b.lat&&a.lon===b.lon;
 const x=(i,n)=>pad+(W-2*pad)*i/(n-1),y=t=>pad+(H-2*pad)*(1-t/1440);
 const clock=t=>t===null?'—':String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
 function path(year,key){
  let d='',prior=null;
  year.forEach((value,i)=>{const t=value[key];if(t===null){prior=null;return;}
   // A midnight crossing or a polar interval is not a continuous clock-time segment.
   d+=(prior===null||Math.abs(t-prior)>720?'M':'L')+x(i,year.length).toFixed(2)+' '+y(t).toFixed(2)+' ';prior=t;
  });return d;
 }
 root.NauticSolarWelcome={mount(intro){
  const el=doc.createElement('section');el.id='nauticWelcomeSolar';el.setAttribute('data-no-i18n','');el.setAttribute('role','img');
  el.innerHTML='<div class="solar-top"><span class="solar-rise"></span><span class="solar-date"></span><span class="solar-set"></span></div><svg viewBox="0 0 360 42" preserveAspectRatio="none" aria-hidden="true"><path class="solar-hour-guide" d="M3 21H357"/><path class="solar-set" data-curve="set"/><path class="solar-rise" data-curve="rise"/><line class="solar-today" y1="2" y2="40"/><circle class="solar-rise" data-point="rise" r="1.8"/><circle class="solar-set" data-point="set" r="1.8"/></svg><div class="solar-months"></div><div class="solar-note"></div>';
  intro.prepend(el);
  const select=s=>el.querySelector(s),rise=select('.solar-top .solar-rise'),set=select('.solar-top .solar-set'),dateEl=select('.solar-date'),note=select('.solar-note'),svg=select('svg'),months=select('.solar-months');
  const tr=s=>root.NauticCatalog?.uiText(s)||s;
  let remembered=null,latest=null,visible=false,timer=0,yearKey='',renderKey='',year=[];
  try{const saved=JSON.parse(root.localStorage.getItem(key));if(api.validFix(saved))remembered=grid(saved);}catch(_){}
  function fresh(now){return latest&&now-latest.sourceTime<=30000&&latest.sourceTime<=now+5000;}
  function refresh(){
   if(!visible)return;
   const now=new Date(),today=api.solarDayIndex(now),language=root.NauticCatalog?.language?.()||'fr',isFresh=!!fresh(now.getTime()),fix=latest?grid(latest):remembered;
   const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||String(now.getTimezoneOffset());
   const annualKey=fix?[now.getFullYear(),fix.lat,fix.lon,zone].join(':'):'';
   const nextKey=[annualKey,today,language,isFresh].join('|');if(nextKey===renderKey)return;renderKey=nextKey;
   const localDate=new Intl.DateTimeFormat(language,{day:'numeric',month:'short'}).format(now);
   dateEl.textContent=localDate;
   if(!fix){
    rise.textContent='↑ '+tr('Lever')+' —';set.textContent='↓ '+tr('Coucher')+' —';note.textContent=tr('Soleil : attente GPS');svg.style.display='none';months.hidden=true;
    el.setAttribute('aria-label',note.textContent);return;
   }
   if(annualKey!==yearKey){
    year=api.solarYear(now.getFullYear(),fix);yearKey=annualKey;
    for(const field of ['rise','set'])select('[data-curve="'+field+'"]').setAttribute('d',path(year,field));
   }
   const value=year[today];if(!value)return;
   svg.style.display='block';months.hidden=false;
   const px=x(today,year.length),line=select('.solar-today');
   line.setAttribute('x1',px);line.setAttribute('x2',px);
   for(const field of ['rise','set']){
    const point=select('[data-point="'+field+'"]'),t=value[field];point.style.display=t===null?'none':'';
    if(t!==null){point.setAttribute('cx',px);point.setAttribute('cy',y(t));}
   }
   rise.textContent='↑ '+tr('Lever')+' '+clock(value.rise);set.textContent='↓ '+tr('Coucher')+' '+clock(value.set);
   // Month labels are independent of the path and use the application's language.
   const formatMonth=new Intl.DateTimeFormat(language,{month:'short'});
   months.replaceChildren(...[0,3,6,9,11].map(m=>{const span=doc.createElement('span');const month=new Date(now.getFullYear(),m,1,12);span.textContent=formatMonth.format(month);span.style.left=(100*x(api.solarDayIndex(month),year.length)/W)+'%';return span;}));
   const polar=value.state==='day'?tr('Jour polaire'):value.state==='night'?tr('Nuit polaire'):'';
   note.textContent=[polar,isFresh?tr('Heures locales estimées'):tr('Dernière position GPS · heures estimées')].filter(Boolean).join(' · ');
   el.setAttribute('aria-label',[localDate,rise.textContent,set.textContent,note.textContent].join(' · '));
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
