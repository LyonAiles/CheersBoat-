'use strict';
const API='https://smpadeitwacgcodkgllz.supabase.co/rest/v1/releves_bief_partages';
const WRITE_API='https://smpadeitwacgcodkgllz.supabase.co/rest/v1/releves_bief_saisies';
const VISIT_API='https://smpadeitwacgcodkgllz.supabase.co/rest/v1/consultations_site';
const RPC_API='https://smpadeitwacgcodkgllz.supabase.co/rest/v1/rpc/';
const KEY='sb_publishable_CvLa1V9I_xF94OUwk5QY2w_Q2tA-m8P'; // Clé publique : lecture uniquement selon RLS
const FIXED={lat:47.5911,lon:2.7521};let position={...FIXED},weather=null,upstream=null,official=[],local=[],waterFitted=true;
const $=id=>document.getElementById(id);
const locationQuery=new URLSearchParams(location.search);
const locationMode=['chatillon','gps','saved'].includes(locationQuery.get('mode'))?locationQuery.get('mode'):'chatillon';
const isChatillon=locationMode==='chatillon';
let locationReady=isChatillon,forecastGeneration=0,dailyWater=[],boatManual=[];
try{boatManual=JSON.parse(localStorage.getItem("monbateau_manual_boat_v1")||"[]");if(!Array.isArray(boatManual))boatManual=[];}catch{}
try{local=JSON.parse(localStorage.getItem('monbateau_local_releves_v06')||'[]')}catch{}
const saveLocal=()=>localStorage.setItem('monbateau_local_releves_v06',JSON.stringify(local));
const fmt=v=>Number(v).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:3});
const stamp=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'});
$('measureDate').value=stamp();
const virtualSource=source=>!['sondeur','sonar','sensor','real','measured','mesure'].includes(String(source||'').toLowerCase());
const allMeasurements=()=>{
 // Daily summaries remain available, but a manual observation always takes
 // precedence on the same day. Test/carried values never overwrite observations.
 const m=new Map();
 for(const x of dailyWater)m.set(x.date,{date:x.date,height:Number(x.average),minimum:Number(x.minimum),maximum:Number(x.maximum),virtual:virtualSource(x.source),source:x.source,finalized:x.finalized});
 if(isChatillon){
  for(const x of official)if(Number(x.hauteur)>0)m.set(x.date,{date:x.date,height:Number(x.hauteur),local:false,source:x.source==='sondeur'?'sondeur':'manual'});
  for(const x of local)if(Number(x.height)>0)m.set(x.date,{...x,local:true,source:'manual'});
 }else for(const x of boatManual)if(Number(x.height)>0)m.set(x.date,{...x,local:true,source:'manual'});
 return [...m.values()].filter(x=>Number.isFinite(x.height)&&x.height>0).sort((a,b)=>a.date.localeCompare(b.date));
};
let levelsPending=false,manualRevision=0;
async function fetchLevels(){
 if(levelsPending)return;levelsPending=true;const revision=manualRevision;
 try{
  const headers={apikey:KEY,'Content-Type':'application/json'};
  const [historyResult,summaryResult]=await Promise.allSettled([
   isChatillon?fetch(API+'?select=date,hauteur,source&order=date.asc',{headers,cache:'no-store'}):Promise.resolve({ok:true,json:async()=>[]}),
   fetch(RPC_API+'actualiser_niveau_bateau',{method:'POST',headers,body:'{}'})
  ]);
  const history=historyResult.value,summary=summaryResult.value;
  if(history?.ok){const d=await history.json();if(Array.isArray(d)&&revision===manualRevision)official=d;}
  if(summary?.ok){const d=await summary.json();if(Array.isArray(d))dailyWater=d;}
  else throw Error('Synthèse indisponible');
  if(isChatillon&&!history?.ok)throw Error('Relevés manuels indisponibles');
  const last=dailyWater.at(-1),automatic=official.filter(x=>x.source==='sondeur').sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
  const note=$('dailyWaterStatus');
  if(automatic&&(!last||automatic.date>=last.date)){
   note.textContent='Sondeur · relevé automatique vérifié · '+automatic.date.split('-').reverse().join('/')+' · '+fmt(automatic.hauteur)+' m.';
  }else if(last){
   note.textContent=(last.source==='test'?'TEST · valeur simulée':last.source==='carried'?'Complément virtuel · dernière donnée valide':virtualSource(last.source)?'Synthèse · source non confirmée':'Sondeur · mesure réelle')+
    ' · minimum '+fmt(last.minimum)+' m · maximum '+fmt(last.maximum)+' m · moyenne '+fmt(last.average)+' m'+
    (last.finalized?' · bilan de 20 h':' · bilan provisoire du jour')+'.';
  }else note.textContent='En attente des synthèses de la sonde.';
  $('dbStatus').textContent=allMeasurements().length+' relevé(s) affiché(s).'+(!isChatillon&&boatManual.length?' · '+boatManual.length+' relevé(s) manuel(s) sur cet appareil.':'');
 }catch(e){$('dbStatus').textContent='Synthèse momentanément indisponible ; derniers relevés conservés.';}
 finally{levelsPending=false;$('water').closest('.waterCard').hidden=false;drawWater();updateToday();}
}

function weatherParams(lat,lon,fields){return new URLSearchParams({latitude:String(lat),longitude:String(lon),daily:fields,models:'ecmwf_ifs',forecast_days:'15',timezone:'auto'})}
async function getForecast(lat,lon,fields){let r=await fetch('https://api.open-meteo.com/v1/forecast?'+weatherParams(lat,lon,fields));if(!r.ok)throw Error('Open-Meteo HTTP '+r.status);return r.json()}
async function refresh(){ if(!locationReady)return;const generation=++forecastGeneration;weather=null;upstream=null;render();$('weatherStatus').textContent='⏳ Actualisation des prévisions…';try{let main=await getForecast(position.lat,position.lon,'precipitation_sum,wind_gusts_10m_max,wind_direction_10m_dominant,temperature_2m_min,sunrise,sunset');if(generation!==forecastGeneration)return;weather=main;upstream=null;if(isChatillon)try{let pts=await Promise.all([[46.9896,3.159],[47.1843,3.018]].map(p=>getForecast(p[0],p[1],'precipitation_sum')));upstream=main.daily.time.map(day=>{let vals=pts.map(p=>{let i=p.daily.time.indexOf(day);return i>=0?p.daily.precipitation_sum[i]:null}).filter(v=>v!==null&&Number.isFinite(Number(v)));return vals.length?vals.reduce((a,b)=>a+Number(b),0)/vals.length:null})}catch(e){console.warn('Amont non disponible',e)}if(generation!==forecastGeneration)return;render();$('weatherStatus').textContent=`✓ Prévisions mises à jour ${new Date().toLocaleString('fr-FR')}`}catch(e){$('weatherStatus').textContent='⚠️ Prévisions momentanément indisponibles.';render()}}
function canvas(id){let c=$(id),w=c.clientWidth,h=c.clientHeight,dpr=Math.min(3,window.devicePixelRatio||1);c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);let g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);return {g,w,h}}
function monthName(day){return new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric',timeZone:'Europe/Paris'}).format(new Date(day+'T12:00:00Z'))}
function dateTicks(g,dates,x,y,limit,showAll=false){let step=showAll?1:Math.max(1,Math.ceil(dates.length/limit));g.font=(showAll?'9':'11')+'px system-ui';g.textAlign='center';dates.forEach((day,i)=>{if(i%step!==0&&i!==dates.length-1)return;g.fillStyle='#587082';let yy=showAll&&dates.length>12?y-(i%2?0:10):y;g.fillText(day.slice(8),x(i),yy)});g.textAlign='left'}
function windName(deg){return ['N','NE','E','SE','S','SO','O','NO'][Math.round(Number(deg)/45)%8]||''}
function bars(id,dates,values,color,unit,thresholds=[],directions=[]){let {g,w,h}=canvas(id);if(!dates?.length){g.fillStyle='#587082';g.fillText('Prévisions indisponibles',15,30);return}let L=43,R=12,T=25,B=id==='wind'?72:55,W=w-L-R,H=h-T-B;let finite=values.filter(v=>Number.isFinite(Number(v))).map(Number);let seasonal=id==='rain'||id==='upRain'?30:0;let max=Math.max(1,seasonal,...finite,...thresholds.map(x=>x[0]));if(!seasonal)max*=1.13;else if(Math.max(0,...finite)>seasonal)max=Math.max(...finite)*1.1;let y=v=>T+(max-v)/max*H;g.font='11px system-ui';for(let k=0;k<=4;k++){let v=max*k/4,yy=y(v);g.strokeStyle='#e0eaf0';g.beginPath();g.moveTo(L,yy);g.lineTo(w-R,yy);g.stroke();g.fillStyle='#617687';g.fillText(v.toFixed(0),4,yy+3)}for(let [v,col] of thresholds){g.setLineDash([5,4]);g.strokeStyle=col;g.beginPath();g.moveTo(L,y(v));g.lineTo(w-R,y(v));g.stroke();g.setLineDash([])}let dx=W/dates.length;values.forEach((v,i)=>{if(v===null||!Number.isFinite(Number(v)))return;let x=L+dx*i+dx*.19,bar=Math.max(3,dx*.62),height=Math.max(1,y(0)-y(Number(v)));g.fillStyle=id==='wind'&&v>=65?'#d65a50':id==='wind'&&v>=50?'#e5a34c':color;g.fillRect(x,y(Number(v)),bar,height);if(v>= (id==='wind'?50:7)){g.fillStyle='#355469';g.textAlign='center';g.font='9px system-ui';g.fillText(Number(v).toFixed(0),x+bar/2,Math.max(10,y(Number(v))-4));g.textAlign='left'}if(id==='wind'){g.fillStyle='#2f617c';g.textAlign='center';g.font='700 9px system-ui';g.fillText(windName(directions[i]),x+bar/2,h-45);g.textAlign='left'}});dateTicks(g,dates,i=>L+dx*(i+.5),h-27,15,true);g.fillStyle='#19749b';g.font='600 11px system-ui';g.textAlign='center';g.fillText(monthName(dates[0]),L+W/2,h-6);g.textAlign='left'}
function render(){let days=weather?.daily?.time||[];bars('rain',days,weather?.daily?.precipitation_sum||[],'#278dc5','mm');bars('upRain',days,upstream||[],'#4ba37b','mm');bars('wind',days,weather?.daily?.wind_gusts_10m_max||[],'#e1a055','km/h',[[50,'#e7a45b'],[65,'#d45d53']],weather?.daily?.wind_direction_10m_dominant||[]);drawWater();updateToday()}
function averageDecline(m){
 const recent=m.filter(p=>!p.virtual&&p.height>0&&Number.isFinite(p.height)&&Number.isFinite(Date.parse(p.date+'T12:00:00Z'))).slice(-8);
 if(recent.length<2)return 0;
 const last=recent.at(-1),previous=recent.at(-2);
 // Never keep extrapolating historical falls through a current rise or plateau.
 if(last.height>=previous.height)return 0;
 const elapsed=(Date.parse(last.date+'T12:00:00Z')-Date.parse(recent[0].date+'T12:00:00Z'))/86400000;
 return elapsed>0?Math.max(0,(recent[0].height-last.height)/elapsed):0;
}
function nextDay(day,n=1){let d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function nearestBefore(m,target){return [...m].reverse().find(x=>x.date<=target)}
function signedCm(v){if(!Number.isFinite(v))return '—';let n=Math.round(v*1000)/10;return `${n>0?'+':''}${n.toLocaleString('fr-FR',{maximumFractionDigits:1})} cm`}
function updateToday(){
 if(!isChatillon){
  const wind=weather?.daily?.wind_gusts_10m_max?.[0],rise=weather?.daily?.sunrise?.[0]?.slice(11,16),set=weather?.daily?.sunset?.[0]?.slice(11,16);
  $('todayTitle').textContent=wind>=65?'Alerte vent':wind>=50?'Vigilance vent':'Météo locale';
  $('todayWind').textContent=wind!=null&&Number.isFinite(Number(wind))?Math.round(wind)+' km/h '+windName(weather.daily.wind_direction_10m_dominant?.[0]):'—';
  $('todaySun').textContent=rise&&set?rise+' · '+set:'—';
  $('todayNote').textContent=locationReady?'Prévisions pour '+position.lat.toFixed(5)+', '+position.lon.toFixed(5)+'. Aucun niveau du canal de Châtillon n’est attribué à cette position.':'Position en attente.';
  return;
 }
 let m=allMeasurements().filter(p=>!p.virtual),last=m.at(-1);if(!last){$('todayLevel').textContent='—';$('todayNote').textContent='Aucun relevé réel disponible';return;}let first=m[0],week=nearestBefore(m,nextDay(last.date,-7)),total=first?last.height-first.height:NaN,d7=week?last.height-week.height:NaN,decline=averageDecline(m),threshold=[1.4,1.2,1].find(t=>last.height>t),days=threshold&&decline>0?Math.ceil((last.height-threshold)/decline):null,wind=Number(weather?.daily?.wind_gusts_10m_max?.[0]),min=Number(weather?.daily?.temperature_2m_min?.[0]),sunrise=weather?.daily?.sunrise?.[0]?.slice(11,16),sunset=weather?.daily?.sunset?.[0]?.slice(11,16),severity=last.height<=1||wind>=65?2:last.height<=1.2||wind>=50?1:0,colors=['#42a56b','#e0a33a','#cf5f58'],titles=['Situation calme','Vigilance conseillée','Situation critique'];$('todayCard').style.borderLeftColor=colors[severity];$('statusBuoy').style.background=colors[severity];$('todayTitle').textContent=titles[severity];$('todayLevel').textContent=fmt(last.height)+' m'+(last.date===stamp()?'':' · dernier relevé');$('todayDay').textContent=signedCm(total);$('todayWeek').textContent=signedCm(d7);$('todayThreshold').textContent=threshold?(days?`${threshold.toFixed(2).replace('.',',')} m · ${days} j`:`${threshold.toFixed(2).replace('.',',')} m`):'Sous 1,00 m';$('todayWind').textContent=Number.isFinite(wind)?`${Math.round(wind)} km/h ${windName(weather.daily.wind_direction_10m_dominant?.[0])}`:'—';$('todaySun').textContent=sunrise&&sunset?`${sunrise} · ${sunset}`:'—';$('todayNote').textContent=`Dernier relevé : ${last.date.split('-').reverse().join('/')} · évolution totale depuis le ${first.date.split('-').reverse().join('/')} : ${signedCm(total)}${Number.isFinite(min)&&min<=0?' · risque de gel':''}.`}
async function riverTrend(code,id){try{let u=`https://hubeau.eaufrance.fr/api/v2/hydrometrie/observations_tr?code_entite=${code}&grandeur_hydro=H&size=300&sort=desc`,r=await fetch(u);if(!r.ok)throw Error('HTTP '+r.status);let rows=(await r.json()).data||[];if(!rows.length)throw Error('Aucune mesure');let latest=Number(rows[0].resultat_obs)/1000,older=rows.at(-1)?Number(rows.at(-1).resultat_obs)/1000:null,delta=Number.isFinite(older)?latest-older:null;$(id).textContent=`${signedCm(delta)} · cote ${latest.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:3})} m`;return rows[0].date_obs}catch(e){$(id).textContent='Mesure indisponible';return null}}
async function fetchRivers(){
 if(!locationReady)return;
 if(!isChatillon){
  const ids=['loireGien','loireNevers','allierCuffy'];
  try{
   const query=new URLSearchParams({longitude:position.lon,latitude:position.lat,distance:'50',size:'1000',en_service:'true',format:'json'});
   const response=await fetch('https://hubeau.eaufrance.fr/api/v2/hydrometrie/referentiel/stations?'+query);if(!response.ok)throw Error('Stations indisponibles');
   const stations=(await response.json()).data||[];
   const distance=p=>{const dy=(Number(p.latitude_station)-position.lat)*Math.PI/180,dx=(Number(p.longitude_station)-position.lon)*Math.PI/180,a=Math.sin(dy/2)**2+Math.cos(position.lat*Math.PI/180)*Math.cos(Number(p.latitude_station)*Math.PI/180)*Math.sin(dx/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(a)))};
   const seen=new Set(),nearest=stations.filter(p=>p.en_service===true&&Number.isFinite(Number(p.latitude_station))&&Number.isFinite(Number(p.longitude_station))).sort((a,b)=>distance(a)-distance(b)).filter(p=>{if(seen.has(p.code_site))return false;seen.add(p.code_site);return true}).slice(0,3);
   await Promise.all(ids.map(async(id,i)=>{const station=nearest[i],item=$(id).closest('.riverItem');item.hidden=!station;if(!station)return;item.querySelector('span').textContent=(station.libelle_station||station.libelle_site)+' · '+distance(station).toFixed(1)+' km';await riverTrend(station.code_station,id)}));
   $('loireTrend').textContent=nearest.length?'Stations proches géographiquement ; leur lien avec ta voie d’eau n’est pas présumé.':'Aucune station en service trouvée dans un rayon de 50 km.';
  }catch(_){for(const id of ids){$(id).textContent='Indisponible';$(id).closest('.riverItem').querySelector('span').textContent='Station locale non disponible';}$('loireTrend').textContent='Les stations locales sont momentanément indisponibles.';}
  return;
 }
 let dates=await Promise.all([riverTrend('K418001010','loireGien'),riverTrend('K193001010','loireNevers'),riverTrend('K365081001','allierCuffy')]),d=dates.find(Boolean);$('loireTrend').textContent=d?`Dernières observations : ${new Date(d).toLocaleString('fr-FR')} · évolution sur environ 24 h. Cotes relatives, distinctes du niveau du canal.`:'Consulte les stations officielles Vigicrues.'}
function drawWater(){let m=allMeasurements(),shown=m,displayed=m.at(-1),last=m.filter(p=>!p.virtual).at(-1),daily=weather?.daily,decline=averageDecline(m),projected=[],baseline=[];if(last){let rainByDay=new Map((daily?.time||[]).map((day,i)=>[day,Number(daily.precipitation_sum?.[i])])),v=last.height,ref=v;for(let n=1;n<=(decline===0?15:180)&&v>.8;n++){let day=nextDay(last.date,n),rain=rainByDay.get(day);v-=decline;ref-=decline;if(decline>0&&Number.isFinite(rain))v+=rain/1000;projected.push({date:day,height:v});baseline.push({date:day,height:ref})}}let dates=[...new Set([...shown.map(x=>x.date),...projected.map(x=>x.date)])].sort();if(!dates.length){$('waterHint').textContent='Aucun relevé disponible.';return}let scroller=$('waterScroll'),canvasEl=$('water');canvasEl.style.width=(waterFitted?scroller.clientWidth:Math.max(scroller.clientWidth,dates.length*18))+'px';let {g,w,h}=canvas('water');
let vals=[...shown,...projected,...baseline].map(x=>x.height),lo=Math.min(.5,...vals)-.06,hi=Math.max(2.2,...vals)+.09,L=39,R=10,T=20,B=37,W=w-L-R,H=h-T-B;let x=day=>L+(dates.indexOf(day)+.5)*W/dates.length,y=v=>T+(hi-v)/(hi-lo)*H;let sea=g.createLinearGradient(L,0,w-R,0);sea.addColorStop(0,'rgba(20,105,160,.27)');sea.addColorStop(1,'rgba(82,177,218,.08)');g.fillStyle=sea;g.fillRect(L,T+H*.52,W,H*.48);g.font='10px system-ui';for(let v=Math.ceil(lo*5)/5;v<=hi+.001;v+=.2){let yy=y(v);g.strokeStyle='#dbe9f1';g.beginPath();g.moveTo(L,yy);g.lineTo(w-R,yy);g.stroke();g.fillStyle='#385b70';g.fillText(v.toFixed(1),3,yy+4)}for(let [t,col] of [[1.4,'#d8a24b'],[1.2,'#d77f43'],[1,'#c56a61']]){if(t<lo||t>hi)continue;let crossing=projected.find(p=>p.height<=t),date=crossing?crossing.date.slice(8)+'/'+crossing.date.slice(5,7):'—';g.strokeStyle=col;g.setLineDash([4,4]);g.beginPath();g.moveTo(L,y(t));g.lineTo(w-R,y(t));g.stroke();g.setLineDash([]);g.fillStyle=col;g.font='700 10px system-ui';g.fillText(`${t.toFixed(2).replace('.',',')} m · ${date}`,L+4,y(t)-4)}dateTicks(g,dates,i=>L+(i+.5)*W/dates.length,h-10,11,!waterFitted);
function line(points,color,opts={}){if(!points.length)return;g.beginPath();points.forEach((p,i)=>i?g.lineTo(x(p.date),y(p.height)):g.moveTo(x(p.date),y(p.height)));if(opts.fill){g.lineTo(x(points.at(-1).date),y(lo));g.lineTo(x(points[0].date),y(lo));g.closePath();g.fillStyle=opts.fill;g.fill();g.beginPath();points.forEach((p,i)=>i?g.lineTo(x(p.date),y(p.height)):g.moveTo(x(p.date),y(p.height)))}g.strokeStyle=color;g.lineWidth=opts.width||2.4;g.setLineDash(opts.dash?[6,5]:[]);g.stroke();g.setLineDash([]);if(opts.dots)for(let p of points){g.beginPath();g.arc(x(p.date),y(p.height),p.local?3.8:2.7,0,Math.PI*2);g.fillStyle=p.local?'#ec9e42':color;g.fill()}}
for(let i=0;i<shown.length;i++){const p=shown[i];g.globalAlpha=p.virtual?.45:1;if(i)line([shown[i-1],p],'#687789');if(Number.isFinite(p.minimum)&&Number.isFinite(p.maximum)){g.strokeStyle='#687789';g.beginPath();g.moveTo(x(p.date),y(p.minimum));g.lineTo(x(p.date),y(p.maximum));g.stroke();}g.beginPath();g.arc(x(p.date),y(p.height),p.virtual?4:2.7,0,Math.PI*2);g.fillStyle='#687789';g.fill();g.globalAlpha=1;}if(projected.length){line([last,...projected],'#167ac3',{fill:'#268bd02b',width:2.8});line([last,...baseline],'#9ca6b0',{dash:true,width:1.8});g.setLineDash([3,5]);g.strokeStyle='#9baebb';g.beginPath();g.moveTo(x(last.date),T);g.lineTo(x(last.date),h-B);g.stroke();g.setLineDash([])}let today=stamp(),todayPoint=shown.find(p=>p.date===today)||projected.find(p=>p.date===today);if(todayPoint&&dates.includes(today)){let tx=x(today);g.strokeStyle='#163f58';g.lineWidth=1.4;g.setLineDash([2,3]);g.beginPath();g.moveTo(tx,T);g.lineTo(tx,h-B);g.stroke();g.setLineDash([]);let label=`Aujourd'hui ${today.slice(8)}/${today.slice(5,7)} · ${fmt(todayPoint.height)} m${todayPoint.virtual?' (estimé)':shown.includes(todayPoint)?'':' (prévu)'}`,tw=g.measureText(label).width+12,lx=Math.min(w-R-tw,Math.max(L,tx-tw/2));g.fillStyle='#163f58';g.font='700 10px system-ui';g.fillText(label,lx+6,T-6)}$('waterHint').textContent=displayed?`${displayed.virtual?'Dernière estimation':'Dernier relevé'} : ${displayed.date.split('-').reverse().join('/')} · ${fmt(displayed.height)} m · ${displayed.source==='manual'?'manuel · ':displayed.virtual?'estimé · ':'sondeur · '}${!last?'aucun relevé réel':decline>0?'baisse récente : '+(decline*100).toLocaleString('fr-FR',{maximumFractionDigits:1})+' cm/jour':'tendance stable ou en hausse : projection stable' }.`:'Aucun relevé.';if(displayed&&!scroller.dataset.positioned&&!waterFitted){scroller.scrollLeft=Math.max(0,x(displayed.date)-scroller.clientWidth*.18);scroller.dataset.positioned='1'}}
function parseHeight(s){const text=String(s).trim().replace(',','.');if(!/^\d+(?:\.\d+)?$/.test(text))return null;const n=Number(text);return Number.isFinite(n)&&n>=0&&n<=5?n:null;}
async function publishMeasurement(date,height){
 const button=$('addMeasure'),status=$('manualWaterStatus');if(button.disabled)return;button.disabled=true;button.textContent='Enregistrement…';status.textContent='';
 try{
  if(!isChatillon){
   // Weather may follow GPS or a saved point; the shared Châtillon bief
   // must never receive a measurement from another location.
   const next=boatManual.filter(x=>x.date!==date).concat({date,height});
   localStorage.setItem('monbateau_manual_boat_v1',JSON.stringify(next));boatManual=next;
   $('measureHeight').value='';status.textContent='Relevé manuel enregistré sur cet appareil.';drawWater();updateToday();return;
  }
  if(localStorage.getItem('monbateau_admin_v065')!=='1')throw Error('Accès non déverrouillé');
  const r=await fetch(WRITE_API,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({date,hauteur:height})});
  if(!r.ok)throw Error('HTTP '+r.status);
  // A successful HTTP POST is not enough: read the actual shared measurement.
  manualRevision++;
  let confirmed=false;
  try{
   const check=await fetch(API+'?select=date,hauteur&date=eq.'+encodeURIComponent(date),{headers:{apikey:KEY},cache:'no-store'});
   if(check.ok){const rows=await check.json();confirmed=Array.isArray(rows)&&rows.some(x=>x.date===date&&Math.abs(Number(x.hauteur)-height)<.000001);}
  }catch(_){}
  if(!confirmed){status.textContent='Relevé transmis, mais vérification indisponible. La saisie est conservée.';return;}
  manualRevision++;
  local=local.filter(x=>x.date!==date);try{saveLocal();}catch(_){}
  official=official.filter(x=>x.date!==date).concat({date,hauteur:height});
  $('measureHeight').value='';status.textContent='Relevé manuel transmis et vérifié.';drawWater();updateToday();
 }catch(e){status.textContent="Le relevé n’a pas pu être enregistré. Vérifie la connexion ou l’espace de stockage, puis réessaie.";}
 finally{button.disabled=false;button.textContent='Enregistrer';}
}
$('addMeasure').onclick=()=>{const d=$('measureDate').value,v=parseHeight($('measureHeight').value);if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||v===null){$('manualWaterStatus').textContent='Saisis une date et une hauteur valide entre 0 et 5 m.';return;}publishMeasurement(d,v);};
$('measureHeight').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('addMeasure').click();}});
async function visitorHash(){let id=localStorage.getItem('monbateau_visiteur_v065');if(!id){id=crypto.randomUUID();localStorage.setItem('monbateau_visiteur_v065',id)}let bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function trackVisit(){if(localStorage.getItem('monbateau_admin_v065')==='1')return;try{let hash=await visitorHash();await fetch(VISIT_API+'?on_conflict=jour,visiteur_hash',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates'},body:JSON.stringify({jour:stamp(),visiteur_hash:hash})})}catch(e){console.warn('Comptage indisponible',e)}}
function drawVisits(rows){let days=[];for(let n=29;n>=0;n--)days.push(nextDay(stamp(),-n));let values=days.map(d=>Number(rows.find(r=>r.jour===d)?.consultations||0)),{g,w,h}=canvas('visits'),L=28,R=8,T=13,B=30,W=w-L-R,H=h-T-B,max=Math.max(1,...values),dx=W/days.length;g.font='10px system-ui';for(let k=0;k<=2;k++){let v=Math.round(max*k/2),yy=T+H-v/max*H;g.strokeStyle='#e0eaf0';g.beginPath();g.moveTo(L,yy);g.lineTo(w-R,yy);g.stroke();g.fillStyle='#607786';g.fillText(String(v),3,yy+3)}values.forEach((v,i)=>{let bh=v/max*H;g.fillStyle='#2383ad';g.fillRect(L+i*dx+1,T+H-bh,Math.max(1,dx-2),bh)});g.fillStyle='#587082';g.textAlign='center';for(let i=0;i<days.length;i+=5)g.fillText(days[i].slice(8),L+(i+.5)*dx,h-10);g.textAlign='left'}
async function loadVisitStats(){try{let headers={apikey:KEY,'Content-Type':'application/json'},[series,total]=await Promise.all([fetch(RPC_API+'statistiques_consultations',{method:'POST',headers,body:'{}'}),fetch(RPC_API+'nombre_consultations',{method:'POST',headers,body:'{}'})]);if(!series.ok||!total.ok)throw Error('statistiques indisponibles');let rows=await series.json(),count=await total.json();$('visitTotal').textContent=Number(count).toLocaleString('fr-FR');drawVisits(rows);$('visitStatus').textContent='Consultations quotidiennes des 30 derniers jours. Ce navigateur est désormais exclu.'}catch(e){$('visitStatus').textContent='Les consultations sont momentanément indisponibles.'}}
function unlockEdit(){if($('editPassword').value==='xxx'){localStorage.setItem('monbateau_admin_v065','1');$('unlockBox').hidden=true;$('editPanel').hidden=false;$('waterVisitStats').hidden=false;$('measureHeight').focus();loadVisitStats()}else{$('unlockStatus').textContent='Mot de passe incorrect.';$('editPassword').select()}}
$('unlockEdit').onclick=unlockEdit;$('editPassword').addEventListener('keydown',e=>{if(e.key==='Enter')unlockEdit()});
$('waterPast').onclick=()=>$('waterScroll').scrollTo({left:0,behavior:'smooth'});$('waterFuture').onclick=()=>{let s=$('waterScroll');s.scrollTo({left:s.scrollWidth-s.clientWidth,behavior:'smooth'})};$('waterFit').onclick=()=>{waterFitted=!waterFitted;$('waterFit').textContent=waterFitted?'Agrandir':'Ajuster';$('waterPast').hidden=waterFitted;$('waterFuture').hidden=waterFitted;delete $('waterScroll').dataset.positioned;drawWater()};
$('refresh').onclick=()=>{if(locationMode==='gps')resolveLocation();else{refresh();fetchLevels();fetchRivers()}};
window.setInterval?.(()=>{if(!document.hidden)fetchLevels();},60000);
document.addEventListener?.('visibilitychange',()=>{if(!document.hidden)fetchLevels();});
// Initialize manual controls before weather, GPS or sonar can fail.
$('measureScope').textContent=isChatillon?'Relevé partagé du bief de Châtillon-sur-Loire.':'Relevé du bateau enregistré sur cet appareil, sans modifier les données du bief de Châtillon.';
if(!isChatillon){$('unlockBox').hidden=true;$('editPanel').hidden=false;$('waterVisitStats').hidden=true;}
else {let unlocked=false;try{unlocked=localStorage.getItem('monbateau_admin_v065')==='1';}catch(_){}if(unlocked){$('unlockBox').hidden=true;$('editPanel').hidden=false;$('waterVisitStats').hidden=false;loadVisitStats();}}
let timer;window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>{render();if(isChatillon&&!$('editPanel').hidden)loadVisitStats()},150)});trackVisit();resolveLocation();fetchLevels();

function validPosition(lat,lon){return lat!==null&&lon!==null&&lat!==''&&lon!==''&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lon))&&Math.abs(Number(lat))<=90&&Math.abs(Number(lon))<=180;}
function showPosition(lat,lon){
 if(!validPosition(lat,lon)){locationReady=false;$('weatherStatus').textContent='Coordonnées GPS invalides.';return;}
 position={lat:Number(lat),lon:Number(lon)};locationReady=true;
 $('boatLocationTitle').textContent=isChatillon?'📍 Port de Châtillon-sur-Loire · PK 191,8':(locationMode==='gps'?'📍 GPS actuel · ':'📍 Point mémorisé · ')+position.lat.toFixed(5)+', '+position.lon.toFixed(5);
 refresh();fetchLevels();fetchRivers();
}
function resolveLocation(){
 document.querySelectorAll('[data-chatillon]').forEach(e=>e.hidden=!isChatillon);
 document.querySelector('h1 span').textContent=isChatillon?'· météo & bief':'· météo & alentours';
 $('boatVersion').textContent='TABLEAU DE BORD · VERSION 0.8.2'+(isChatillon?' · PK 191,8':'');
 if(!isChatillon){
  $('riverTitle').textContent='📏 Cours d’eau proches de la position';
  $('todayEyebrow').textContent='MÉTÉO À LA POSITION CHOISIE';
  $('localRainTitle').textContent='💧 Pluviométrie locale';
  $('vigilanceLink').href='https://vigilance.meteofrance.fr/fr';
  $('vigicruesLink').href='https://www.vigicrues.gouv.fr/';
 }
 if(isChatillon){showPosition(FIXED.lat,FIXED.lon);return;}
 const lat=locationQuery.get('lat'),lon=locationQuery.get('lon');
 if(validPosition(lat,lon)){showPosition(lat,lon);return;}
 if(locationMode==='saved'){locationReady=false;$('weatherStatus').textContent='Aucun point GPS valide mémorisé dans les paramètres CheersBoat.';return;}
 locationReady=false;forecastGeneration++;weather=null;upstream=null;render();
 $('boatLocationTitle').textContent='📍 Recherche du GPS actuel…';
 $('weatherStatus').textContent='Recherche GPS…';
 if(!navigator.geolocation){$('weatherStatus').textContent='GPS indisponible sur cet appareil.';return;}
 navigator.geolocation.getCurrentPosition(p=>showPosition(p.coords.latitude,p.coords.longitude),()=>{
  $('boatLocationTitle').textContent='📍 GPS indisponible';$('weatherStatus').textContent='Position indisponible : autorise la localisation ou choisis un point mémorisé dans CheersBoat.';
 },{enableHighAccuracy:true,maximumAge:60000,timeout:20000});
}
