/* Opt-in race feed; the normal chart/AIS renderer consumes a separate fleet.
 * Race reports never enter the navigation cache, alerts or GPS watch. */
(function(root){
 'use strict';
 // Official 2026 entry list (91 names, 26 Dec): https://www.rolexsydneyhobart.com/race/2026/yachts
 let names=['Abracadabra','Akonga','Alive','Ambition','Antipodes','Ariel','BACK 2 BLACK','BCI Origami','Beautemps','Blue Planet','Brittany Double','Burning Palms','Cadence & Co Odin','Calibre 12','Caol Ila','Carpe Diem X','Challenge','Chutzpah','Clockwork','Cockatoo','Cyan Moon','Disko Trooper','Employment Hero Alliance','First Light','Flying Fish Arctos','Foggy Dew','Fontana','Free Bowl of Soup','Gusto','GWM Pennant Hills','Hutchies Yeah Baby','Ichi Ban','InfoTrack','Inner Circle','Inukshuk','Islero','Jupiter','Kanreki','KD5','Kraken Sails Toecutter','Le Tiroflan','Llama II','Love & War','Magellan','Magic','Making Waves Kayle','Mako','Midnight Rambler','Minerva','Min River','Moneypenny','MRV','Mudgee Concrete','Navy One','No Limit','OrderXpress Mondo','Pacman','Palm Beach XI','PhillipCapital Faster Forward','PRCM Employment Hero','Pretty Woman','Prime Example','Ragtime','Rising Sun','Roaring Forty','She’s the Culprit','Shimmer','Sintara','Smuggler','Sticky','Supernova','Tempo','Tenacity','Titoki','Top Cat','Tribeca LOYAL','Troubadour','Unicoin','URM Group','V5','Veloce','Verite','Vertigo','Vixen Racing','Western Morning','Wild Oats','Wild Thing 100','Wings','Wots Next','Wyuna','Yendys'];
 let known={'First Light':'503180620','Min River':'503204210','Disko Trooper':'503097760','Wild Thing 100':'503118290','Roaring Forty':'503075540'};
 const colors=['#61c9f3','#f9c86b','#7ce1af','#f297a4','#c6b6ff','#58dfcf','#ffab77'];
 let fleet=names.map((name,i)=>({name,id:known[name]||null,color:colors[i%colors.length]}));
 const normalize=s=>String(s||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\(DH\)$/i,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 let byName=new Map(fleet.map(b=>[normalize(b.name),b]));
 const base='https://ais.openwaters.io/v1/vessels?';
 let url=base+'mmsi='+Object.values(known).join(',');
 // Two bounded queries cover the race corridor. No AIS positions are manufactured.
 let areas=[[-38.5,149,-32.5,156],[-44.5,145.5,-38.5,154]];
 let areaUrls=areas.map(b=>base+'bbox='+b+'&kind=vessel&type=0,36,37&max_age=24h&max_age_moving=24h');
 // Approximate reference itinerary following the official course description, not a navigation route.
 let course=[[151.27,-33.83],[151.42,-33.85],[151.65,-34.2],[151.25,-35.1],[150.7,-36.2],[150.15,-37.15],[149.45,-38.5],[148.9,-40.3],[148.4,-42],[148.22,-43.27],[147.95,-43.36],[147.62,-43.25],[147.43,-43.08],[147.34,-42.89]];
 let title='Sydney–Hobart 2026',logo='https://images.cycaracing.com/crops%28600%2C0%29/media/3452156/rolex_sydney_hobart_event_logo_year_rgb.png';
 // Estimated line-honours order, NOT handicap or official results. Project
 // known positions onto the indicative course, penalizing off-track distance.
 let courseStart=Date.parse('2026-12-26T02:00:00Z');const rad=Math.PI/180,metre=6371000*rad;
 function raceProgress(p){
  if(!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon))return null;
  let elapsed=0,best=null;
  for(let i=1;i<course.length;i++){
   const a=course[i-1],b=course[i],k=Math.cos((a[1]+b[1])*rad/2)*metre,dx=(b[0]-a[0])*k,dy=(b[1]-a[1])*metre,x=(p.lon-a[0])*k,y=(p.lat-a[1])*metre,len=Math.hypot(dx,dy),t=Math.max(0,Math.min(1,(x*dx+y*dy)/(len*len))),d=Math.hypot(x-t*dx,y-t*dy);
   if(!best||d<best.offset)best={progress:elapsed+t*len,offset:d};
   elapsed+=len;
  }
  return best&&best.offset<=100000?{...best,remaining:elapsed-best.progress+best.offset}:null;
 }
 function estimatedRanks(rows,now=Date.now()){
  const ranked=rows.filter(r=>r.raceVisible!==false&&!r.raceArchived&&Number.isFinite(r.time)&&r.time>=courseStart&&now-r.time<=86400000).map(r=>({r,measure:raceProgress(r)})).filter(x=>x.measure);
  ranked.sort((a,b)=>a.measure.remaining-b.measure.remaining||Number(b.r.raceDated)-Number(a.r.raceDated)||b.r.time-a.r.time||String(a.r.mmsi).localeCompare(String(b.r.mmsi)));
  return new Map(ranked.map(({r},i)=>[String(r.mmsi),i+1]));
 }
 const poll=120000,backgroundPoll=300000,day=86400000,positionTypes=new Set(['PositionReport','StandardClassBPositionReport','ExtendedClassBPositionReport','LongRangeAisBroadcastMessage']);
 function read(data,now=Date.now(),learned=new Map()){
  const out=new Map(),claimed=new Map(),ambiguous=new Set();
  if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Invalid AIS response');
  for(const f of data.features){
   const p=f?.properties||{},id=String(p.mmsi??f?.id),xy=f?.geometry?.coordinates,time=Date.parse(p.seen);
   const named=byName.get(normalize(p.name)),boat=fleet.find(b=>b.id===id)||learned.get(id)||(!named?.id?named:null);
   if(!boat||!/^\d{9}$/.test(id)||f?.geometry?.type!=='Point'||!Array.isArray(xy)||!Number.isFinite(xy[0])||!Number.isFinite(xy[1])||Math.abs(xy[0])>180||Math.abs(xy[1])>90||!Number.isFinite(time)||time>now+30000)continue;
   const dated=positionTypes.has(p.msg_type),speed=Number.isFinite(p.sog)&&p.sog>=0&&p.sog<102.3?p.sog:null,course=Number.isFinite(p.cog)&&p.cog>=0&&p.cog<360?p.cog:null;
   if(!areas.some(([south,west,north,east])=>xy[0]>=west&&xy[0]<=east&&xy[1]>=south&&xy[1]<=north))continue;
   if(claimed.has(boat.name)&&claimed.get(boat.name)!==id){ambiguous.add(boat.name);out.delete(claimed.get(boat.name));continue;}if(ambiguous.has(boat.name))continue;claimed.set(boat.name,id);
   const row={id,boat,lat:xy[1],lon:xy[0],time,dated,speed,course,feature:f};
   if(!out.has(id)||dated&&!out.get(id).dated||dated===out.get(id).dated&&out.get(id).time<time)out.set(id,row);
  }
  return out;
 }
 function directBatch(ids,cursor=0){
  const pool=[...new Set([...Object.values(known),...ids])].filter(id=>/^\d{9}$/.test(id));
  const take=Math.min(5,pool.length),batch=Array.from({length:take},(_,i)=>pool[(cursor+i)%pool.length]);
  return {url:batch.length?base+'mmsi='+batch.join(','):null,next:cursor+take};
 }
 function appearance(row,now=Date.now()){
  const age=Math.max(0,now-row.time);
  return {visible:age<=day||(row.time>=courseStart&&age<=3*day),opacity:age>day?.38:!row.dated?.8:age<=300000?1:age<=3600000?.9:.75};
 }
 function reportCadence(observations){
  const times=[...new Set(observations.map(p=>p.time).filter(Number.isFinite))].sort((a,b)=>a-b).slice(-9),gaps=[];
  for(let i=1;i<times.length;i++){const gap=(times[i]-times[i-1])/1000;if(gap>=2&&gap<=1800)gaps.push(gap);}
  return gaps.length?gaps.reduce((a,b)=>a+b,0)/gaps.length:null;
 }
 function predictionLifetime(mean,max=1800){return Math.min(max,Number.isFinite(mean)?Math.max(120,mean):300);}
 function gapDistance(a,b){const rad=Math.PI/180,h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;return 12742000*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));}
 // Split a measured track on long gaps or implausible jumps. Connecting
 // distinct AIS fixes with straight lines is only an interpolation.
 function trackSegments(observations,now=Date.now(),mean=reportCadence(observations)){
  const pts=observations.filter(p=>Number.isFinite(p.time)&&p.time>=courseStart&&now-p.time<=6*3600000&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)).slice(-180),segments=[];let run=[];
  const maxGap=Math.max(300,Math.min(1800,3*(mean??120)));
  for(const p of pts){const a=run.at(-1),dt=a?(p.time-a.time)/1000:0;
   if(a&&(dt<=0||dt>maxGap||gapDistance(a,p)/dt*3.6>100)){if(run.length>1)segments.push(run);run=[];}
   run.push(p);
  }
  if(run.length>1)segments.push(run);
  return segments;
 }
 function racePrediction(r,M,now=Date.now(),lifetime=300){
  if(!r?.raceDated||r.raceArchived||!Number.isFinite(r.time))return null;
  const age=(now-r.time)/1000;if(age<.5||age>lifetime)return null;
  let speed=r.speed,course=r.course;
  const prev=r.previous,dt=prev?(r.time-prev.time)/1000:0;
  if(prev&&dt>=2&&dt<=Math.max(900,lifetime*2)){
   const rad=Math.PI/180,h=Math.sin((r.lat-prev.lat)*rad/2)**2+Math.cos(prev.lat*rad)*Math.cos(r.lat*rad)*Math.sin((r.lon-prev.lon)*rad/2)**2,distance=12742000*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
   if(Number.isFinite(distance)&&distance>=10&&distance/dt*3.6<=100){if(!Number.isFinite(course))course=M.bearing(prev,r);if(!Number.isFinite(speed))speed=distance/dt*3.6;}
  }
  if(!Number.isFinite(speed)||speed<.7||speed>100||!Number.isFinite(course))return null;
  const q=M.advance(r,course,speed/3.6*age);
  return {...q,course,path:[{lat:r.lat,lon:r.lon},q],approximate:true,opacity:Math.max(.15,.42-.27*age/lifetime)};
 }
 function retryDelay(response,now=Date.now()){
  const raw=response?.headers?.get?.('Retry-After'),seconds=raw===null||raw===undefined||raw===''?NaN:Number(raw),date=Date.parse(raw);
  return Math.max(600000,Number.isFinite(seconds)?seconds*1000:Number.isFinite(date)?date-now:0);
 }
 const fallback={id:'sydney-hobart-2026',title,logo,start:new Date(courseStart).toISOString(),end:'2027-01-03',score:100,source:'https://www.rolexsydneyhobart.com/race/2026/yachts',fleet:names.map(name=>({name,mmsi:known[name]})),areas,course};
 const secureUrl=x=>typeof x==='string'&&/^https:\/\/[^\s]+$/.test(x);
 function validateRace(r){
  if(!r||!/^[-a-z0-9]{1,100}$/.test(r.id)||typeof r.title!=='string'||!r.title.trim()||r.title.length>140||!secureUrl(r.source)||!Number.isFinite(Date.parse(r.start))||!Number.isFinite(Date.parse(r.end))||Date.parse(r.end)<Date.parse(r.start))return null;
  const clean={id:r.id,title:r.title,start:r.start,end:r.end,source:r.source,logo:secureUrl(r.logo)?r.logo:/^rorc-caribbean-600-\d{4}$/.test(r.id)?'https://rorc.org/files/downloads/RC600-LOGO-WB.png':'',score:Math.max(0,Math.min(100,Number(r.score)||0))};
  const bounds=a=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)&&a[0]>=-90&&a[2]<=90&&a[1]>=-180&&a[3]<=180&&a[0]<a[2]&&a[1]<a[3]&&a[2]-a[0]<=15&&a[3]-a[1]<=15;
  if(Array.isArray(r.fleet)&&r.fleet.length>=2&&r.fleet.length<=1000&&r.fleet.every(b=>typeof b?.name==='string'&&b.name.trim()&&b.name.length<=100)&&Array.isArray(r.areas)&&r.areas.length>=1&&r.areas.length<=2&&r.areas.every(bounds)&&Array.isArray(r.course)&&r.course.length>=2&&r.course.length<=250&&r.course.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90)){
   clean.fleet=[...new Map(r.fleet.map(b=>[normalize(b.name),{name:b.name,mmsi:/^\d{9}$/.test(b.mmsi)?String(b.mmsi):null}])).values()];clean.areas=r.areas;clean.course=r.course;
  }
  return clean;
 }
 function catalogue(data,now=Date.now()){
  const seed=[{id:'rorc-ima-transatlantic-race-2027',title:'RORC & IMA Transatlantic Race 2027',start:'2027-01-10',end:'2027-02-05',score:95,source:'https://rorctransatlantic.rorc.org/'}];
  const all=[fallback,...seed,...(data?.version===1&&Array.isArray(data.races)?data.races.slice(0,150):[])].map(validateRace).filter(Boolean);
  return [...new Map(all.map(r=>[r.id,r])).values()].filter(r=>Date.parse(r.end)+86400000>=now&&Date.parse(r.start)<=now+60*86400000).sort((a,b)=>(Number(Date.parse(b.start)<=now)-Number(Date.parse(a.start)<=now))||b.score-a.score||Date.parse(a.start)-Date.parse(b.start));
 }
 function configure(r){
  if(!r?.fleet)return false;title=r.title;logo=r.logo;courseStart=Date.parse(r.start);course=r.course;areas=r.areas;
  names=r.fleet.map(b=>b.name);known=Object.fromEntries(r.fleet.filter(b=>b.mmsi).map(b=>[b.name,b.mmsi]));fleet=names.map((name,i)=>({name,id:known[name]||null,color:colors[i%colors.length]}));byName=new Map(fleet.map(b=>[normalize(b.name),b]));url=base+'mmsi='+Object.values(known).join(',');areaUrls=areas.map(b=>base+'bbox='+b+'&kind=vessel&type=0,36,37&max_age=24h&max_age_moving=24h');return true;
 }
 const currentCentre=()=>({lat:course.reduce((n,p)=>n+p[1],0)/course.length,lon:course.reduce((n,p)=>n+p[0],0)/course.length});
 // The bulletin uses the organizer's separate, dated results, not our
 // incomplete AIS positions. Never turn a missing signal into an abandonment.
 const newsSource='https://www.rolexsydneyhobart.com/race/2026/results/';
 // Dated, immutable race results from our official-results feed; no position claims.
 const archivedSydneyResults={"version":1,"race":"sydney-hobart-2026","source":"https://www.rolexsydneyhobart.com/race/2026/results/","asOf":"2027-01-01T06:30:00+00:00","retired":["Abracadabra","Brittany Double (DH)","Foggy Dew (DH)","Magic (DH)","Mako","Midnight Rambler (DH)","Pacman (DH)","Veloce","Vertigo"],"boats":[{"name":"Tribeca LOYAL","finished":true,"finishRank":1},{"name":"InfoTrack","finished":true,"finishRank":2},{"name":"Palm Beach XI","finished":true,"finishRank":3},{"name":"Wild Thing 100","finished":true,"finishRank":4},{"name":"Ichi Ban","finished":true,"finishRank":5},{"name":"URM Group","finished":true,"finishRank":6},{"name":"Moneypenny","finished":true,"finishRank":7},{"name":"Alive","finished":true,"finishRank":8},{"name":"No Limit","finished":true,"finishRank":9},{"name":"KD5","finished":true,"finishRank":10},{"name":"Islero","finished":true,"finishRank":11},{"name":"Smuggler","finished":true,"finishRank":12},{"name":"Sticky","finished":true,"finishRank":13},{"name":"BACK 2 BLACK","finished":true,"finishRank":14},{"name":"Gusto","finished":true,"finishRank":15},{"name":"Antipodes","finished":true,"finishRank":16},{"name":"Yendys","finished":true,"finishRank":17},{"name":"Cockatoo","finished":true,"finishRank":18},{"name":"Caol Ila","finished":true,"finishRank":19},{"name":"V5","finished":true,"finishRank":20},{"name":"Ambition","finished":true,"finishRank":21},{"name":"Tempo","finished":true,"finishRank":22},{"name":"Burning Palms","finished":true,"finishRank":23},{"name":"MRV","finished":true,"finishRank":24},{"name":"Chutzpah","finished":true,"finishRank":25},{"name":"Pretty Woman","finished":true,"finishRank":26},{"name":"Vixen Racing","finished":true,"finishRank":27},{"name":"Hutchies Yeah Baby","finished":true,"finishRank":28},{"name":"First Light (DH)","finished":true,"finishRank":29},{"name":"Making Waves Kayle","finished":true,"finishRank":30},{"name":"Min River (DH)","finished":true,"finishRank":31},{"name":"Free Bowl of Soup","finished":true,"finishRank":32},{"name":"Minerva","finished":true,"finishRank":33},{"name":"PRCM Employment Hero","finished":true,"finishRank":34},{"name":"Calibre 12","finished":true,"finishRank":35},{"name":"Mudgee Concrete","finished":true,"finishRank":36},{"name":"Kraken Sails Toecutter","finished":true,"finishRank":37},{"name":"OrderXpress Mondo","finished":true,"finishRank":38},{"name":"Prime Example","finished":true,"finishRank":39},{"name":"Ragtime","finished":true,"finishRank":40},{"name":"Ariel","finished":true,"finishRank":41},{"name":"BCI Origami","finished":true,"finishRank":42},{"name":"Le Tiroflan","finished":true,"finishRank":43},{"name":"GWM Pennant Hills","finished":true,"finishRank":44},{"name":"Tenacity","finished":true,"finishRank":45},{"name":"She's the Culprit","finished":true,"finishRank":46},{"name":"Unicoin","finished":true,"finishRank":47},{"name":"Love & War","finished":true,"finishRank":48},{"name":"Wings","finished":true,"finishRank":49},{"name":"Flying Fish Arctos","finished":true,"finishRank":50},{"name":"Jupiter (DH)","finished":true,"finishRank":51},{"name":"Kanreki","finished":true,"finishRank":52},{"name":"Clockwork","finished":true,"finishRank":53},{"name":"PhillipCapital Faster Forward","finished":true,"finishRank":54},{"name":"Wots Next","finished":true,"finishRank":55},{"name":"Disko Trooper (DH)","finished":true,"finishRank":56},{"name":"Cadence & Co Odin","finished":true,"finishRank":57},{"name":"Sintara","finished":true,"finishRank":58},{"name":"Beautemps","finished":true,"finishRank":59},{"name":"Supernova","finished":true,"finishRank":60},{"name":"Verite (DH)","finished":true,"finishRank":61},{"name":"Llama II","finished":true,"finishRank":62},{"name":"Employment Hero Alliance (DH)","finished":true,"finishRank":63},{"name":"Challenge","finished":true,"finishRank":64},{"name":"Top Cat","finished":true,"finishRank":65},{"name":"Roaring Forty (DH)","finished":true,"finishRank":66},{"name":"Fontana","finished":true,"finishRank":67},{"name":"Akonga","finished":true,"finishRank":68},{"name":"Magellan","finished":true,"finishRank":69},{"name":"Inner Circle","finished":true,"finishRank":70},{"name":"Wild Oats","finished":true,"finishRank":71},{"name":"Blue Planet (DH)","finished":true,"finishRank":72},{"name":"Wyuna","finished":true,"finishRank":73},{"name":"Rising Sun","finished":true,"finishRank":74},{"name":"Troubadour","finished":true,"finishRank":75},{"name":"Inukshuk (DH)","finished":true,"finishRank":76},{"name":"Cyan Moon","finished":true,"finishRank":77},{"name":"Shimmer","finished":true,"finishRank":78},{"name":"Western Morning","finished":true,"finishRank":79},{"name":"Navy One","finished":true,"finishRank":80},{"name":"Titoki (DH)","finished":true,"finishRank":81}]};
 function newsBulletin(data,race,lang='fr',now=Date.now()){
  const date=Date.parse(data?.asOf), names=x=>Array.isArray(x)&&x.every(s=>typeof s==='string'&&s.trim()&&s.length<=100);
  if(data?.version!==1||race!=='sydney-hobart-2026'||data.race!==race||data.source!==newsSource||!(/^[a-f0-9]{32}$/).test(data.id)||!Number.isFinite(date)||date>now+600000||now-date>6*3600000||!names(data.leaders)||data.leaders.length!==3||new Set(data.leaders).size!==3||!names(data.retired)||data.retired.length>100)return null;
  const [a,b,c]=data.leaders,retired=data.retired.slice(0,3).join(', '),n=data.retired.length;
  let message=lang==='es'?`Sydney Hobart. Clasificación oficial en el agua: ${a} lidera por delante de ${b} y ${c}.`:lang==='de'?`Sydney Hobart. Offizielle Rangliste auf dem Wasser: ${a} führt vor ${b} und ${c}.`:lang==='it'?`Sydney Hobart. Classifica ufficiale in acqua: ${a} è in testa, davanti a ${b} e ${c}.`:lang==='en'?`Sydney to Hobart. Official standings on the water: ${a} leads, ahead of ${b} and ${c}.`:lang==='nl'?`Sydney Hobart. Officieel klassement op het water: ${a} leidt, voor ${b} en ${c}.`:`Sydney Hobart. Au classement officiel sur l'eau, ${a} mène devant ${b} et ${c}.`;
  if(n)message+=lang==='es'?` Abandonos confirmados: ${retired}${n>3?` y otros ${n-3}`:''}.`:lang==='de'?` Bestätigte Aufgaben: ${retired}${n>3?` und ${n-3} weitere`:''}.`:lang==='it'?` Ritiri confermati: ${retired}${n>3?` e altri ${n-3}`:''}.`:lang==='en'?` Confirmed retirements: ${retired}${n>3?` and ${n-3} others`:''}.`:lang==='nl'?` Bevestigde opgaven: ${retired}${n>3?` en ${n-3} andere`:''}.`:` Abandons confirmés : ${retired}${n>3?` et ${n-3} autres`:''}.`;
  return message.length<=450?{id:data.id,message}:null;
 }
 // The organizer gives a separate position feed for competitors without AIS.
 // IDs are local race keys, not invented MMSIs; deduplicate by roster name.
 function officialFleet(data,race,now=Date.now()){
  const time=Date.parse(data?.asOf);
  if(data?.version!==1||race!=='sydney-hobart-2026'||data.race!==race||data.source!==newsSource||!Number.isFinite(time)||time<courseStart||time>now+600000||!Array.isArray(data.boats)||data.boats.length>1000)return null;
  const records=new Map(),ranks=new Set(),recent=now-time<=3*day;
  for(const b of data.boats){if(typeof b?.name!=='string'||!b.name.trim()||b.name.length>100)continue;const key=normalize(b.name);if(!key||records.has(key))continue;
   const rank=Number.isInteger(b.rank)&&b.rank>0&&b.rank<=1000?b.rank:null;if(rank&&ranks.has(rank))return null;if(rank)ranks.add(rank);
   const reported=Date.parse(b.positionAsOf),dated=b.positionAsOf==null||(Number.isFinite(reported)&&reported>=courseStart&&reported<=time&&now-reported<=3*day);
   const retired=b.retired===true||data.retired?.some?.(n=>normalize(n)===key),finished=!retired&&b.finished===true,finishRank=finished&&Number.isInteger(b.finishRank)&&b.finishRank>0&&b.finishRank<=1000?b.finishRank:null,position=recent&&dated&&!retired&&!finished&&Number.isFinite(b.lat)&&Number.isFinite(b.lon)&&b.lat>=-50&&b.lat<=-25&&b.lon>=140&&b.lon<=165;
   if(!recent&&!retired&&!finished)continue;
   const positionTime=b.positionAsOf!=null&&dated?reported:time;
   // A final result is not a GPS fix. Keep a last position only when its
   // own timestamp and coordinates were actually supplied by the tracker.
   const lastPosition=finished&&Number.isFinite(reported)&&reported>=courseStart&&reported<=time&&Number.isFinite(b.lat)&&Number.isFinite(b.lon)&&b.lat>=-50&&b.lat<=-25&&b.lon>=140&&b.lon<=165?{lat:b.lat,lon:b.lon,time:reported}:null;
   records.set(key,{name:b.name,key,time:positionTime,resultTime:time,rank,retired:!!retired,finished,finishRank,position,lastPosition,lat:position?b.lat:null,lon:position?b.lon:null,speed:Number.isFinite(b.speed)&&b.speed>=0&&b.speed<=60?b.speed*1.852:null,course:Number.isFinite(b.course)&&b.course>=0&&b.course<360?b.course:null});
  }for(const name of Array.isArray(data.retired)?data.retired:[]){if(typeof name!=='string'||!name.trim()||name.length>100)continue;const key=normalize(name);if(!records.has(key))records.set(key,{name,key,time,rank:null,retired:true,position:false,lat:null,lon:null,speed:null,course:null});}return records.size?records:null;
 }
 function headOfRace(entries){const live=entries.filter(r=>r.raceVisible&&!r.raceArchived&&!r.raceRetired&&raceProgress(r));const ranked=live.filter(r=>r.estimatedRank>0).sort((a,b)=>a.estimatedRank-b.estimatedRank);const ordered=ranked.length?ranked:live.slice().sort((a,b)=>raceProgress(a).remaining-raceProgress(b).remaining);if(!ordered.length)return [];const lead=ordered[0];return [lead,...ordered.slice(1,3).filter(p=>gapDistance(lead,p)<=45000)];}
 const api={fleet,url,areaUrls,course,title,logo,catalogue,validateRace,raceProgress,estimatedRanks,read,appearance,racePrediction,reportCadence,predictionLifetime,trackSegments,retryDelay,directBatch,poll,backgroundPoll,day,newsBulletin,officialFleet,headOfRace};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
 const doc=root.document;
 if(!doc)return;
 const C=root.NauticAISCore;
 let rows=new Map(),request=null,timer=0,nextAllowed=0,opened=false,tracking=false,foreground=true,generation=0,fitted=false,landed=false,flightGeneration=0,phase='Recherche…',directCursor=0,cacheLoaded=false;
 const dismissedLeaders=new Set();
 // No extra AIS call, no speech while the navigation screen is in use.
 let newsTimer=0,newsRequest=null,newsLastCheck=0,newsLastRace='',official=new Map(),officialHistory=new Map(),latestNews=null;
 const newsInterval=15*60000;
 function stopNews(){clearTimeout(newsTimer);newsTimer=0;newsRequest?.abort();newsRequest=null;root.NauticAndroid?.stopRaceComment?.();}
 function watchNews(){
  if(root.nauticFlightPriority)return;
  clearTimeout(newsTimer);newsTimer=0;
  if(!opened||!foreground||doc.hidden||selectedId!=='sydney-hobart-2026')return;
  if(newsRequest)return;
  const wait=newsLastRace===selectedId?newsInterval-(Date.now()-newsLastCheck):0;
  if(wait>0){newsTimer=setTimeout(watchNews,wait);return;}
  newsLastRace=selectedId;newsLastCheck=Date.now();const race=selectedId,ctl=new AbortController();newsRequest=ctl;
  const deadline=setTimeout(()=>ctl.abort(),5000);
  root.fetch('https://raw.githubusercontent.com/LyonAiles/CheersBoat-/race-catalog/news.json',{signal:ctl.signal,cache:'no-cache'}).then(r=>r.ok?r.json():null).then(data=>{
   if(newsRequest!==ctl||!opened||!foreground||doc.hidden||race!==selectedId)return;
   latestNews=data;const records=officialFleet(data,race);if(records){
    // A results refresh can contain standings but omit some tracker fixes.
    // Keep only actual last positions, never attach the new bulletin time.
    for(const [key,old] of official){
     const fresh=records.get(key);
     if(old.finished&&!fresh?.retired&&!fresh?.finished){records.set(key,{...old,rank:null});continue;}
     if(fresh?.finished){const previous=old.lastPosition||(old.position?{lat:old.lat,lon:old.lon,time:old.time}:null);if(previous&&previous.time<=fresh.resultTime&&(!fresh.lastPosition||previous.time>fresh.lastPosition.time))fresh.lastPosition=previous;continue;}
     if(!old.position||Date.now()-old.time>3*day||fresh?.retired)continue;
     if(!fresh?.position)records.set(key,{...old,rank:fresh?.rank??null});
    }
    official=records;
    for(const [key,b] of official){if(!b.position)continue;const history=officialHistory.get(key)||[];if(!history.length||history.at(-1).time<b.time)history.push({lat:b.lat,lon:b.lon,time:b.time});officialHistory.set(key,history.filter(p=>Date.now()-p.time<=6*3600000).slice(-180));}
    try{root.localStorage.setItem('cheersboat-race-official:'+race,JSON.stringify({...data,boats:[...official.values()].map(b=>({name:b.name,rank:b.rank,retired:b.retired,finished:b.finished,finishRank:b.finishRank,lat:b.position?b.lat:b.lastPosition?.lat??null,lon:b.position?b.lon:b.lastPosition?.lon??null,positionAsOf:new Date(b.lastPosition?.time??b.time).toISOString(),speed:Number.isFinite(b.speed)?b.speed/1.852:null,course:b.course}))}));}catch(_){}notify();
   }speakLatest();
  }).catch(()=>{}).finally(()=>{clearTimeout(deadline);if(newsRequest===ctl){newsRequest=null;if(!fitted&&(official.size||rows.size||!request))fit();watchNews();}});
 }

 function speakLatest(){if(root.nauticFlightPriority||!landed||!opened||!foreground||doc.hidden||!latestNews)return;const lang=root.NauticCatalog?.language?.()||'fr',bulletin=newsBulletin(latestNews,selectedId,lang);if(bulletin)root.NauticAndroid?.speakRaceComment?.(selectedId,bulletin.id,bulletin.message,lang);}
 function restoreOfficial(){
  const archived=officialFleet(archivedSydneyResults,selectedId);
  if(archived)for(const [key,b] of archived)if(!official.has(key))official.set(key,b);
  try{const data=JSON.parse(root.localStorage.getItem('cheersboat-race-official:'+selectedId)||'null'),records=officialFleet(data,selectedId);
   if(records){for(const [key,b] of records){const old=official.get(key);if(!old||!old.finished||b.finished||b.retired)official.set(key,b);else if(b.position&&b.time<=old.resultTime&&(!old.lastPosition||b.time>old.lastPosition.time))old.lastPosition={lat:b.lat,lon:b.lon,time:b.time};}latestNews=data;}
  }catch(_){}
 }
 function finishPoint(){const [lon,lat]=course.at(-1);return {lat,lon};}
 function finishers(){return [...official.values()].filter(b=>b.finished&&!b.retired).map(b=>({name:b.name,rank:b.finishRank})).sort((a,b)=>(a.rank??Infinity)-(b.rank??Infinity)||a.name.localeCompare(b.name));}
 function roster(){if(!official.size)return fleet;const all=[...official.values()].map((b,i)=>({...byName.get(b.key),name:b.name,color:byName.get(b.key)?.color||colors[i%colors.length]}));return official.size>=fleet.length?all:[...all,...fleet.filter(b=>!official.has(normalize(b.name)))];}
 // The session is opt-in. Leaving the chart does not stop reception.
 // A reduced WebView may be throttled or suspended by Android; no extra service.
 const isActive=()=>tracking;
 // The corridor request serves everyone: only slow the collection when
 // several boats have known cadences and none needs the two-minute poll.
 const interval=()=>{if(!foreground||doc.hidden)return backgroundPoll;const means=[...rows.values()].map(e=>reportCadence(e.observations||[])).filter(Number.isFinite);return means.length>=3&&means.every(n=>n>120)?Math.min(backgroundPoll,Math.round(means.reduce((a,b)=>a+b,0)/means.length*1000)):poll;};
 // No visible AIS position does not mean the race is over. Only a
 // complete official fleet with every entry settled may be called finished.
 function racePhase(){
  const entrants=roster();
  if(entrants.length&&entrants.every(b=>{const r=official.get(normalize(b.name));return r?.finished||r?.retired;}))return 'Course terminée';
  return [...official.values()].some(b=>!b.finished&&!b.retired&&b.position&&Date.now()-b.time<=6*3600000)?'Positions officielles et AIS':phase;
 }
 function notify(force=false){if(!opened&&!force)return;root.dispatchEvent(new Event('nautic-race-change'));}
 function materialize(now=Date.now()){
  const entries=[...rows.values()].map(({raw,ais})=>({...ais,raceDated:raw.dated,raceOpacity:appearance(raw,now).opacity,raceVisible:appearance(raw,now).visible&&areas.some(([south,west,north,east])=>raw.lon>=west&&raw.lon<=east&&raw.lat>=south&&raw.lat<=north),reportMean:reportCadence(rows.get(raw.id)?.observations||[])}));
  const byKey=new Map(entries.map(r=>[normalize(r.name),r]));
  for(const b of official.values()){
   const previous=byKey.get(b.key),history=officialHistory.get(b.key)||[],fresh=now-b.time<=3*day;
   if(b.retired){if(previous)byKey.delete(b.key);continue;}
   if(b.finished){
    let last=b.lastPosition;
    if(previous?.raceDated&&Number.isFinite(previous.time)&&previous.time>=courseStart&&previous.time<=b.resultTime&&Number.isFinite(previous.lat)&&Number.isFinite(previous.lon)&&(!last||previous.time>last.time))last={lat:previous.lat,lon:previous.lon,time:previous.time};
    if(last){const id=previous?.mmsi||byName.get(b.key)?.id||'race-'+b.key;byKey.set(b.key,{...previous,...last,mmsi:id,name:b.name,course:null,heading:null,speed:null,previous:null,raceSailboat:true,raceDated:true,raceArchived:true,raceVisible:true,raceOpacity:.68,officialRank:b.finishRank});}
    else if(previous)byKey.delete(b.key);
    continue;
   }
   if(!fresh)continue;
   if(b.position&&(!previous||!previous.raceDated||!previous.raceVisible||previous.time<b.time)){
    const id=previous?.mmsi||byName.get(b.key)?.id||'race-'+b.key;
    byKey.set(b.key,{...previous,mmsi:id,name:b.name,lat:b.lat,lon:b.lon,time:b.time,speed:b.speed,course:b.course,heading:null,previous:history.at(-2),raceSailboat:true,raceDated:true,raceVisible:true,raceOpacity:appearance({time:b.time,dated:true},now).opacity,reportMean:reportCadence(history),raceTracker:true,officialRank:b.rank});
   }else if(previous)byKey.set(b.key,{...previous,name:b.name,officialRank:b.rank});
  }
  const merged=[...byKey.values()],ranks=estimatedRanks(merged,now),hasOfficial=merged.some(r=>r.officialRank>0);
  return merged.map(r=>({...r,estimatedRank:r.officialRank??(hasOfficial?null:ranks.get(String(r.mmsi))??null)}));
 }
 function merge(raw,old,now){
  const metadata=C?.featureParticulars(raw.feature,old?.ais||{})||{};
  const hullType=raw.feature?.properties?.hull_type??raw.feature?.properties?.hullType??old?.ais.hullType;
  if(!raw.dated&&old?.raw.dated&&appearance(old.raw,now).visible)return {...old,ais:{...old.ais,...Object.fromEntries(['length','beam','lengthAtLeast','beamAtLeast','shipType'].filter(k=>metadata[k]!==undefined).map(k=>[k,metadata[k]])),hullType}};
  const prior=old?.raw.dated?old.ais:null;
  // A static message may contain cached coordinates, not a timed position.
  // Never use it to create a measured displacement or a ghost.
  const parsed=raw.dated?C?.fromFeature(raw.feature,prior,now,Math.max(day,now-raw.time)):null;
  const ais=parsed||{...metadata,mmsi:raw.id,lat:raw.lat,lon:raw.lon,time:raw.time,speed:raw.dated&&raw.speed!==null?raw.speed*1.852:null,course:raw.dated?raw.course:null,heading:null,snapshot:raw.dated};
  const boat=raw.boat;
  const observations=(old?.observations||[]).filter(p=>now-p.time<=6*3600000);
  if(raw.dated&&(!observations.length||raw.time>observations.at(-1).time))observations.push({lat:raw.lat,lon:raw.lon,time:raw.time});
  // Remember real positions, not estimates or static-message coordinates.
  const history=observations.slice(-180);
  return {raw,observations:history,trackCache:null,ais:{...metadata,...ais,name:boat.name,hullType,raceSailboat:true,maxDraught:C?.maxDraught(old?.ais.maxDraught||{},metadata)||{}}};
 }
 // The local race cache stores only received AIS fixes and identities,
 // not extrapolations. Each edition is isolated. Older identities can be
 // queried again, but the display still follows the age policy in appearance.
 const raceCacheKey=()=> 'cheersboat-race-fixes-v1:'+selectedId;
 function saveRaceCache(){
  try{
   const now=Date.now(),limit=rows.size>200?24:80,entries=[...rows.values()].filter(e=>now-e.raw.time<=7*day).slice(0,1000).map(e=>({name:e.raw.boat.name,feature:e.raw.feature,observations:e.observations.filter(p=>now-p.time<=6*3600000).slice(-limit)}));
   root.localStorage.setItem(raceCacheKey(),JSON.stringify({version:1,nextAllowed,directCursor,entries}));
  }catch(_){/* Storage unavailable or full: live tracking still works. */}
 }
 function restoreRaceCache(){
  if(cacheLoaded)return;cacheLoaded=true;
  try{
   const now=Date.now(),data=JSON.parse(root.localStorage.getItem(raceCacheKey())||'null');
   if(data?.version!==1||!Array.isArray(data.entries))return;
   const seen=new Set();
   for(const e of data.entries.slice(0,1000)){
    const id=String(e.feature?.properties?.mmsi??e.feature?.id),boat=byName.get(normalize(e.name));
    if(!boat||!/^\d{9}$/.test(id)||boat.id&&boat.id!==id||(seen.has(boat.name)||rows.has(id)))continue;
    const raw=read({type:'FeatureCollection',features:[e.feature]},now,new Map([[id,boat]])).get(id);
    if(!raw||now-raw.time>7*day)continue;
    seen.add(boat.name);
    const entry=merge(raw,null,now);
    if(raw.dated&&Array.isArray(e.observations)){
     entry.observations=e.observations.filter(p=>Number.isFinite(p?.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p?.lon)&&Math.abs(p.lon)<=180&&Number.isFinite(p?.time)&&p.time>=courseStart&&p.time<=raw.time&&now-p.time<=6*3600000).sort((a,b)=>a.time-b.time).slice(-179);
     if(!entry.observations.length||entry.observations.at(-1).time<raw.time)entry.observations.push({lat:raw.lat,lon:raw.lon,time:raw.time});
     const previous=entry.observations.filter(p=>p.time<raw.time).at(-1);if(previous)entry.ais.previous=previous;
    }
    rows.set(id,entry);
   }
   if(Number.isFinite(data.nextAllowed)&&data.nextAllowed>now&&data.nextAllowed<now+2*3600000)nextAllowed=Math.max(nextAllowed,data.nextAllowed);
   if(Number.isSafeInteger(data.directCursor)&&data.directCursor>=0)directCursor=data.directCursor;
   if(rows.size)phase='Dernières positions disponibles';
  }catch(_){/* Corrupt or unavailable cache is ignored. */}
 }
 // Frame the fleet around its geographic midpoint, with the head favoured slightly.
 function fit(){
  if(!opened||newsRequest&&!official.size)return false;
  let visible=materialize().filter(r=>r.raceVisible&&!r.raceArchived&&raceProgress(r));
  const arrivedCount=finishers().length;
  if(arrivedCount)visible=visible.filter(r=>r.raceDated&&Date.now()-r.time<=6*3600000);
  const head=headOfRace(visible),fallback=Date.now()>=courseStart?finishPoint():{lat:course[0][1],lon:course[0][0]};
  if(!head.length&&request&&!arrivedCount)return false;
  // When most entrants have officially finished, the arrival is the heart
  // of the event, even if a remaining vessel is still sending AIS elsewhere.
  const focusFinish=arrivedCount>0&&arrivedCount>=Math.ceil(roster().length/2);
  const centre=!focusFinish&&head[0]?{lat:head[0].lat,lon:head[0].lon}:fallback;
  const bounds=!focusFinish&&visible.length?visible:[fallback];
  const flight=++flightGeneration;landed=false;dismissedLeaders.clear();
  const arrived=()=>{if(opened&&flight===flightGeneration){landed=true;notify();speakLatest();watchNews();}};
  if(root.nauticFitRaceFleet?.(bounds,centre,arrived)){fitted=true;return true;}return false;
 }
 function cancel(){clearTimeout(timer);timer=0;generation++;request?.abort();request=null;}
 function schedule(){clearTimeout(timer);if(!isActive())return;timer=setTimeout(refresh,Math.max(1000,nextAllowed-Date.now()));}
 async function refresh(){
  if(root.nauticFlightPriority)return;
  if(!isActive()||request)return;
  if(Date.now()<nextAllowed){schedule();return;}
  const token=++generation,controller=new AbortController();request=controller;nextAllowed=Date.now()+interval();phase='Recherche…';notify();
  const deadline=setTimeout(()=>controller.abort(),15000);
  try{
   let received=new Map(),successful=0;
   // Rotate the direct MMSI batch over recognized entrants, without adding
   // any requests to the existing two corridor queries.
   const learned=new Map([...rows].map(([id,e])=>[id,e.raw.boat])),direct=directBatch(learned.keys(),directCursor);
   directCursor=direct.next;
   for(const endpoint of [direct.url,...areaUrls].filter(Boolean)){
    if(token!==generation||!isActive())return;
    try{
     const response=await root.fetch(endpoint,{signal:controller.signal,cache:'no-store'});
     if(token!==generation||!isActive())return;
     if(response.status===429){nextAllowed=Date.now()+retryDelay(response);phase='HTTP 429 · reprise ultérieure';break;}
     if(!response.ok)continue;
     const data=await response.json();if(token!==generation||!isActive())return;
     for(const [id,raw] of read(data,Date.now(),learned)){const old=received.get(id);if(!old||raw.dated&&!old.dated||raw.dated===old.dated&&raw.time>=old.time)received.set(id,raw);}
     successful++;
    }catch(_){if(controller.signal.aborted)break;}
   }
   if(token!==generation||!isActive())return;
   const now=Date.now(),owners=new Map();
   for(const [id,raw] of received){if(!owners.has(raw.boat.name))owners.set(raw.boat.name,new Set());owners.get(raw.boat.name).add(id);}
   for(const [id,raw] of received){if(owners.get(raw.boat.name).size>1||[...rows.values()].some(e=>e.raw.boat.name===raw.boat.name&&e.raw.id!==id))continue;const old=rows.get(id);if(old&&old.raw.dated===raw.dated&&old.raw.time>raw.time)continue;if(old&&old.raw.time===raw.time&&old.raw.dated&&!raw.dated)continue;rows.set(id,merge(raw,old,now));}
   if(!phase.startsWith('HTTP 429'))phase=successful?(received.size?'Dernières positions disponibles':'Aucune position reçue'):'Relevé indisponible';
   if(!fitted)fit();
  }catch(_){if(token===generation)phase='Relevé indisponible';}
  finally{clearTimeout(deadline);if(token===generation){request=null;if(!fitted)fit();saveRaceCache();notify();schedule();}}
 }
 function close(keepChart=false){if(!opened)return;stopNews();opened=false;fitted=false;landed=false;flightGeneration++;root.nauticCloseAISPopups?.();if(keepChart!==true)root.nauticRestoreRaceChart?.();notify(true);}
 function stop(){tracking=false;cancel();close();notify(true);}
 function open(){
  if(opened){fitted=false;fit();return;}
  restoreRaceCache();restoreOfficial();opened=true;tracking=true;fitted=false;root.nauticMapFreePan=true;root.nauticAISRaceStart?.();
  watchNews();root.nauticPrepareRaceChart?.();notify();
  // Move an already loaded chart immediately to the race area, then fit
  // received positions once (later refreshes respect the user's camera).
  if(official.size||rows.size||Date.now()<nextAllowed)fit();
  refresh();schedule();
 }
 function tracks(id,now=Date.now()){
  const entry=rows.get(String(id)),keyName=entry?normalize(entry.ais.name):String(id).startsWith('race-')?String(id).slice(5):normalize(fleet.find(b=>b.id===String(id))?.name||'');const b=official.get(keyName);if(b?.position&&now-b.time<=6*3600000&&(!entry?.raw.dated||entry.raw.time<b.time))return trackSegments(officialHistory.get(keyName)||[],now).map(segment=>segment.map(p=>[p.lon,p.lat]));if(!entry)return [];
  // One cached geometry per boat per minute, no rebuilding hundreds of
  // points for each one-second ghost redraw.
  const key=Math.floor(now/60000);
  if(entry.trackCache?.key!==key){const coords=trackSegments(entry.observations||[],now).map(segment=>segment.map(p=>[p.lon,p.lat]));entry.trackCache={key,coords};}
  return entry.trackCache.coords;
 }
 root.NauticRace={get title(){return title},get logo(){return logo},get fleet(){return roster()},get course(){return course},centre:currentCentre,finishPoint,finishers,leaderCards:()=>opened&&landed,leaderDismissed:id=>dismissedLeaders.has(String(id)),dismissLeader:id=>dismissedLeaders.add(String(id)),tracks,predictionLifetime,active:()=>opened,tracking:()=>tracking,stop,observations:id=>(rows.get(String(id))?.observations||[]).slice(),rows:materialize,phase:racePhase,retired:name=>official.get(normalize(name))?.retired===true,finalStatus:name=>{const b=official.get(normalize(name));if(b?.retired)return {label:'Abandon',rank:null};if(b?.finished)return {label:'Arrivé',rank:b.finishRank};return null;},prediction:racePrediction,color:id=>rows.get(id)?.raw.boat.color||roster().find(b=>b.id===id||'race-'+normalize(b.name)===id)?.color,fit,close};
 // Snapshot from our own race-catalog branch, 2027-01-01; only metadata, no live positions or logos copied.
 const embeddedCatalogue={"version":1,"races":[{"id":"rorc-ima-transatlantic-race-2027","title":"RORC & IMA Transatlantic Race 2027","start":"2027-01-10","end":"2027-02-05","score":95,"source":"https://rorctransatlantic.rorc.org/entries","fleet":[{"name":"Allegra"},{"name":"Argo"},{"name":"Cocody"},{"name":"Concise 8"},{"name":"Dakota"},{"name":"Dawn Treader"},{"name":"Green Dragon"},{"name":"Lady First 3"},{"name":"Leopard 3"},{"name":"Limosa"},{"name":"Maserati"},{"name":"Moana (GER)"},{"name":"Moana (NED)"},{"name":"Ocean Breeze"},{"name":"Orinoco"},{"name":"Pata Negra"},{"name":"Pimu"},{"name":"Sea-Nergy"},{"name":"Sensation Extreme"},{"name":"Sisi"},{"name":"TEAM 42"},{"name":"Tigris"},{"name":"Valkyrie"},{"name":"Warrior Won"},{"name":"Zoulou"}],"areas":[[27,-14.5,30.5,-11],[16,-63.5,18.5,-60]],"course":[[-13.53,28.96],[-61.77,17]]},{"id":"rorc-caribbean-600-2027","title":"RORC Caribbean 600 2027","start":"2027-02-16","end":"2027-02-22","score":95,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"north-sound-maxi-regatta-2027","title":"North Sound Maxi Regatta 2027","start":"2027-03-10","end":"2027-03-14","score":50,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"st-barths-bucket-regatta-2027","title":"St. Barths Bucket Regatta 2027","start":"2027-03-17","end":"2027-03-21","score":50,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"sandberg-palmavela-2027","title":"Sandberg PalmaVela 2027","start":"2027-04-21","end":"2027-04-30","score":50,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"ima-maxi-european-championship-2027","title":"IMA Maxi European Championship 2027","start":"2027-05-14","end":"2027-05-20","score":70,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"151-miglia-trofeo-cetilar-2027","title":"151 Miglia - Trofeo Cetilar 2027","start":"2027-05-30","end":"2027-05-30","score":50,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"loro-piana-giraglia-2027","title":"Loro Piana Giraglia 2027","start":"2027-06-12","end":"2027-06-16","score":50,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"north-sails-cup-2027","title":"North Sails Cup 2027","start":"2027-06-29","end":"2027-07-02","score":50,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"aegean-600-2027","title":"Aegean 600 2027","start":"2027-07-04","end":"2027-07-04","score":70,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"palermo-montecarlo-2027","title":"Palermo - Montecarlo 2027","start":"2027-08-19","end":"2027-08-19","score":50,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"maxi-yacht-rolex-cup-2027","title":"Maxi Yacht Rolex Cup 2027","start":"2027-09-05","end":"2027-09-11","score":95,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"les-voiles-de-saint-tropez-2027","title":"Les Voiles de Saint-Tropez 2027","start":"2027-09-25","end":"2027-10-03","score":50,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"},{"id":"rolex-middle-sea-race-2027","title":"Rolex Middle Sea Race 2027","start":"2027-10-23","end":"2027-10-23","score":95,"source":"https://www.internationalmaxiassociation.com/2027-calendar.php"}],"imported":"2027-01-01","source":"https://github.com/LyonAiles/CheersBoat-/blob/race-catalog/catalog.json"};
 const catalogUrl='https://raw.githubusercontent.com/LyonAiles/CheersBoat-/race-catalog/catalog.json';
 const catalogueKey='cheersboat-race-catalog-v1',catalogueTimeKey='cheersboat-race-catalog-date-v1',catalogueMaxAge=6*3600000;
 let listing=catalogue(null),selectedId=fallback.id,catalogAt=0,loading=null;
 function cached(){try{const data=JSON.parse(root.localStorage.getItem(catalogueKey)||'null');return data?.version===1&&Array.isArray(data.races)?data:null;}catch(_){return null;}}
 const savedCatalogue=cached();
 listing=catalogue(savedCatalogue||embeddedCatalogue);
 // A successful network refresh remains fresh across process restarts.
 try{const stamp=Number(root.localStorage.getItem(catalogueTimeKey));if(savedCatalogue&&stamp>0&&stamp<=Date.now())catalogAt=stamp;}catch(_){}
 function loadCatalogue(){
  if(loading)return loading;if(catalogAt&&Date.now()-catalogAt<catalogueMaxAge)return Promise.resolve(listing);catalogAt=Date.now();
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5000);
  loading=Promise.resolve().then(()=>root.fetch(catalogUrl,{signal:controller.signal,cache:'no-cache'})).then(r=>{if(!r.ok)throw Error('catalogue');return r.json();}).then(data=>{if(data?.version!==1||!Array.isArray(data.races))throw Error('catalogue');listing=catalogue(data);try{root.localStorage.setItem(catalogueKey,JSON.stringify(data));root.localStorage.setItem(catalogueTimeKey,String(Date.now()));}catch(_){}return listing;}).catch(()=>listing).finally(()=>{clearTimeout(timeout);loading=null;});return loading;
 }
 function choose(r){if(!r.fleet||Date.parse(r.start)>Date.now())return;if(r.id!==selectedId){const waitUntil=nextAllowed;if(cacheLoaded)saveRaceCache();cancel();close(true);rows=new Map();official=new Map();officialHistory=new Map();latestNews=null;cacheLoaded=false;directCursor=0;nextAllowed=waitUntil;configure(r);selectedId=r.id;phase='Recherche…';}open();root.nauticWelcomeRaceChosen?.();}
 function renderWelcome(panel){
  if(!panel)return;
  function render(){
   panel.replaceChildren();
   for(const r of listing){
    const button=doc.createElement('button');button.type='button';button.className='nautic-welcome-race';button.dataset.raceId=r.id;
    const future=Date.parse(r.start)>Date.now();button.disabled=!r.fleet||future;
    const mark=doc.createElement('img');mark.className='nautic-welcome-race-mark';mark.src='models/voilier_profile.png';mark.alt='';mark.setAttribute('aria-hidden','true');button.append(mark);
    if(r.logo){const img=doc.createElement('img');img.className='nautic-race-entry-logo';img.alt='';img.hidden=true;img.referrerPolicy='no-referrer';img.onload=()=>{img.hidden=false;mark.hidden=true;};img.onerror=()=>{img.hidden=true;mark.hidden=false;};img.src=r.logo;button.prepend(img);}
    const label=doc.createElement('span');label.className='nautic-welcome-race-label';label.textContent=r.title;button.append(label);
    if(button.disabled){const info=doc.createElement('small');info.textContent=future?new Date(r.start).toLocaleDateString(({fr:'fr-FR',en:'en-GB',nl:'nl-NL',it:'it-IT',es:'es-ES',de:'de-DE'})[root.NauticCatalog?.language?.()]||'fr-FR'):(root.NauticUI?.translate||String)('Suivi non disponible');button.append(info);}
    button.onclick=()=>choose(r);
    panel.append(button);
   }
  }
  render();loadCatalogue().then(()=>{if(panel.isConnected)render();});
 }
 root.NauticRace.catalogue=()=>listing.slice();root.NauticRace.renderWelcome=renderWelcome;
 renderWelcome(doc.getElementById('nauticWelcomeRaces'));
 root.nauticOpenRace=open;root.nauticCloseRace=close;root.nauticStopRace=stop;
 // Keep the loaded chart available for a commanded flight; the previous
 // no-chart preference remains persisted by the navigation settings.
 root.nauticLeaveRaceForTravel=()=>close(true);
 root.nauticRaceChartInterrupted=()=>{if(opened){fitted=false;landed=false;flightGeneration++;}};
 root.nauticRaceInitialView=()=>opened?{center:{lat:20,lng:5},zoom:1.55,pitch:0,bearing:0}:null;
 root.nauticRaceForeground=value=>{foreground=String(value)!=='false';if(!foreground)stopNews();else watchNews();if(!tracking)return;if(foreground){notify();refresh();}schedule();};
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)stopNews();else watchNews();if(!tracking)return;if(!doc.hidden){notify();refresh();}schedule();});
 root.addEventListener('nauticaisready',()=>{if(opened&&!fitted&&(official.size||rows.size||!request&&phase!=='Recherche…'))fit();});
 root.addEventListener('nauticstartupmap',()=>{if(opened&&!fitted&&(official.size||rows.size||!request&&phase!=='Recherche…'))fit();});
 root.addEventListener('nauticflightpriority',()=>{if(!root.nauticFlightPriority){watchNews();speakLatest();refresh();}});
 root.addEventListener('nauticmapfollow',close);
 root.addEventListener('pagehide',()=>{stopNews();if(cacheLoaded)saveRaceCache();tracking=false;cancel();});
})(typeof window==='undefined'?globalThis:window);
