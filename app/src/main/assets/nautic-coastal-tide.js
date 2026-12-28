/* SHOM reference ports: no inferred currents, no exact GPS transmitted.
   France only; station coordinates and identifiers from maree.shom.fr/harbor/ID. */
(function(root){
 const ports=[
 ['SAINT-NAZAIRE','Saint-Nazaire',47.266944,-2.201667],
 ['POINTE_DE_SAINT-GILDAS','Pointe de Saint-Gildas',47.14,-2.246667],
 ['LE_CROISIC','Le Croisic',47.3,-2.516667],
 ['L_HERBAUDIERE','L’Herbaudière',47.026667,-2.298333],
 ['BREST','Brest',48.3825,-4.494722],
 ['SAINT-MALO','Saint-Malo',48.641167,-2.0275],
 ['LA_ROCHELLE-PALLICE','La Rochelle – La Pallice',46.16,-1.221667],
 ['DUNKERQUE','Dunkerque',51.05,2.366667],
 ['CALAIS','Calais',50.969333,1.8675],
 ['LE_HAVRE','Le Havre',49.481667,0.106167],
 ['PORT_COMMERCE_LORIENT','Lorient',47.7375,-3.3545],
 ['ROYAN','Royan',45.619333,-1.028],
 ['ARCACHON_EYRAC','Arcachon',44.664333,-1.163667],
 ['SETE','Sète',43.397639,3.699111],
 ['MARSEILLE','Marseille',43.278778,5.353722],
 ['TOULON','Toulon',43.122667,5.914667]
 ].map(([id,name,lat,lon])=>({id,name,lat,lon}));
 const rad=Math.PI/180;
 function distance(a,b){const x=(b.lat-a.lat)*rad,y=(b.lon-a.lon)*rad;return 12742000*Math.asin(Math.min(1,Math.sqrt(Math.sin(x/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(y/2)**2)));}
 function nearest(p){if(!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon))return null;const matches=ports.map(port=>({...port,distance:distance(p,port)})).sort((a,b)=>a.distance-b.distance);return matches[0].distance<=15000?matches[0]:null;}
 const months=['january janvier','february février','march mars','april avril','may mai','june juin','july juillet','august août','september septembre','october octobre','november novembre','december décembre'];
 function dayFrom(text){
  const t=String(text).toLowerCase().replace(/\s+/g,' ');
  for(let i=0;i<months.length;i++)for(const month of months[i].split(' ')){
   const a=t.match(new RegExp('(?:^|\\b)'+month+'\\s+(\\d{1,2}),?\\s+(20\\d{2})\\b'));
   const b=t.match(new RegExp('(?:^|\\b)(\\d{1,2})\\s+'+month+'\\s+(20\\d{2})\\b'));
   const m=a||b;if(m){const d=+m[1],y=+m[2],utc=Date.UTC(y,i,d);if(d>=1&&d<=31&&new Date(utc).getUTCMonth()===i)return utc;}
  }return null;
 }
 function parse(html,Parser){
  const doc=new Parser().parseFromString(html,'text/html'),out=[];
  // The explicitly requested SHOM standard time for metropolitan France
  // is UTC+1 throughout the year. Reject tables without a dated heading.
  for(const table of doc.querySelectorAll('table')){
   let date=dayFrom(table.querySelector('caption')?.textContent||table.querySelector('thead')?.textContent||'');
   for(let p=table,i=0;date===null&&p&&i<3;i++,p=p.parentElement){
    for(let s=p.previousElementSibling,j=0;s&&j<3;s=s.previousElementSibling,j++){
     if(s.matches('table')||s.querySelector('table'))break;
     date=dayFrom(s.textContent);if(date!==null)break;
    }
   }
   if(date===null)continue;
   for(const tr of table.querySelectorAll('tr')){
    const cells=[...tr.cells].map(c=>c.textContent.trim()),kind=cells[0]?.toUpperCase(),m=cells[1]?.match(/^(\d{1,2}):(\d{2})$/);
    if(!['PM','BM','HW','LW'].includes(kind)||!m||+m[1]>23||+m[2]>59)continue;
    const time=date+(+m[1]-1)*3600000+(+m[2])*60000,coef=/^\d{2,3}$/.test(cells[3])?+cells[3]:null;
    out.push({time,type:['PM','HW'].includes(kind)?'PM':'BM',coef});
   }
  }
  return out.sort((a,b)=>a.time-b.time).filter((x,i,a)=>!i||x.time!==a[i-1].time);
 }
 const api={ports,nearest,parse};
 if(typeof module!=='undefined')module.exports=api;
 root.NauticCoastalTide=api;
 if(!root.document)return;
 const wrap=document.getElementById('mapWrap');if(!wrap)return;
 const chip=document.createElement('a');chip.id='nauticCoastalTide';chip.hidden=true;chip.setAttribute('role','button');chip.style.cssText='position:absolute;bottom:40px;left:8px;z-index:737;background:#103746ee;color:#fff;padding:6px;border-radius:6px;font-size:11px;white-space:pre-line;text-decoration:none;max-width:60%';
 wrap.append(chip);
 const css=document.createElement('style');css.textContent='#nauticCoastalTide[hidden],html.nautic-flight-priority #nauticCoastalTide{display:none!important}';document.head.append(css);
 let fix=typeof latest!=='undefined'?latest:null,port=null,cache={},pending=null,seq=0;
 try{cache=JSON.parse(localStorage.getItem('nautic-coastal-tides-v1')||'{}')||{};}catch(_){}
 const tr=s=>root.NauticCatalog?.uiText(s)||s;
 const clk=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 function render(){
  const time=Date.now();
  if(document.hidden||root.nauticFlightPriority||root.nauticStartupPending||!fix||!Number.isFinite(fix.t)||time-fix.t>120000||time-fix.t< -5000||!Number.isFinite(fix.acc)||fix.acc>500||fix.acc<0){chip.hidden=true;return;}
  port=nearest(fix);
  if(!port){chip.hidden=true;return;}
  chip.hidden=false;chip.href='https://maree.shom.fr/harbor/'+port.id;
  const entry=cache[port.id]||{},data=(entry.events||[]).filter(e=>Number.isFinite(e.time)&&['PM','BM'].includes(e.type));
  const previous=data.filter(e=>e.time<=time).at(-1),next=data.find(e=>e.time>time);
  const known=previous&&next&&next.time-previous.time<10*3600000&&previous.type!==next.type&&time-entry.received<36*3600000;
  let content=tr('Marée')+' SHOM · '+port.name+' ('+Math.round(port.distance/1000)+' km)';
  if(known)content+='\n'+tr(next.type==='PM'?'Montante':'Descendante')+' · '+tr(next.type==='PM'?'Pleine mer':'Basse mer')+' '+clk.format(next.time)+(next.coef?' · '+tr('Coef.')+' '+next.coef:'');
  else content+='\n'+tr('Horaires SHOM · consulter');
  chip.textContent=content;
  chip.title=tr('Horaires au port de référence, non à la plage. Pas une indication du courant ni une garantie de sécurité.')+(known?' · SHOM · '+new Date(entry.received).toLocaleString('fr-FR'):'');
  if(!pending&&root.NauticAndroid?.coastalTide&&time-(entry.attempt||0)>((known?6:1)*3600000)){
   entry.attempt=time;cache[port.id]=entry;const id=++seq,p={id,port:port.id};pending=p;
   try{root.NauticAndroid.coastalTide(id,port.id);}catch(_){pending=null;}
   setTimeout(()=>{if(pending===p)pending=null;},30000);
  }
 }
 root.nauticCoastalTideResult=raw=>{try{
  const result=JSON.parse(raw);if(!pending||result.request!==pending.id||result.port!==pending.port)return;
  const id=pending.port;pending=null;const events=parse(result.html||'',root.DOMParser);
  if(events.length&&events.some(e=>Math.abs(e.time-Date.now())<36*3600000))cache[id]={attempt:Date.now(),received:Date.now(),events};
  try{localStorage.setItem('nautic-coastal-tides-v1',JSON.stringify(cache));}catch(_){}
  render();
 }catch(_){pending=null;}};
 root.addEventListener('nauticgpsfix',e=>{fix=e.detail;render();});
 for(const type of ['nauticflightpriority','nautic-language-change','nauticmapfollow','nauticmapidle','nauticvisibility'])root.addEventListener(type,render);
 document.addEventListener('visibilitychange',render);
 (root.nauticEvery||setInterval)(render,15000,true);
 render();
})(typeof window!=='undefined'?window:globalThis);
