/* Photographic sky driven only by the actual weather forecast. */
(function(root){
 const condition=code=>{
  if(!Number.isFinite(code)||code<0)return null;
  if(code===0)return 'clear';if(code===1)return 'few';if(code===2)return 'partly';if(code===3)return 'cloudy';
  if(code===45||code===48)return 'fog';if(code>=51&&code<=57)return 'drizzle';
  if(code===61||code===63)return 'rain';if(code===65)return 'heavy';
  if(code===66||code===67)return 'freezing';if(code>=71&&code<=77)return 'snow';
  if(code===80||code===81)return 'showers';if(code===82)return 'heavy';if(code===85||code===86)return 'snow';
  if(code>=95&&code<=99)return 'storm';return null;
 };
 // Approximate phase from the mean synodic period (NASA, new moon 2000-01-06
 // 18:15 UTC). The sky illustrates illumination, not moonrise or exact position.
 const moonPhase=time=>{const period=29.530588*86400000,epoch=Date.UTC(2000,0,6,18,15),age=((time-epoch)%period+period)%period;return age/period;};
 const moonShape=phase=>{
  const angle=phase*2*Math.PI,c=Math.cos(angle),rx=Math.abs(c)*50;
  if((1-c)/2<.006)return '';
  return 'M50 0 A50 50 0 0 1 50 100 A'+Math.max(.001,rx).toFixed(3)+' 50 0 0 '+(c<0?1:0)+' 50 0 Z';
 };
 const api={condition,moonPhase,moonShape};if(typeof module!=='undefined'){module.exports=api;return;}
 const doc=root.document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 const key='nautic-weather-sky-enabled';
 let enabled=true;try{enabled=root.localStorage.getItem(key)!=='false';}catch(_){}
 const sky=doc.createElement('div');sky.id='nauticWeatherSky';sky.hidden=true;sky.setAttribute('aria-hidden','true');
 sky.innerHTML='<i class="sky-picture"></i><i class="sky-next"></i><i class="sky-sun"></i><i class="sky-moon"><svg viewBox="0 0 100 100" aria-hidden="true"><path fill="#e1e9fa"/></svg></i><i class="sky-stars"></i>';wrap.append(sky);
 let gpsReading=root.nauticWeatherSkyReading?.()||null;
 // Exploration is independent of the GPS weather instruments. Cache by geographic
 // proximity, rather than screen pixels or zoom, and query only after settling.
 const TTL=1800000,NEAR=5,WAIT=2500,RATE=10000;
 const valid=p=>Number.isFinite(p?.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p?.lon)&&Math.abs(p.lon)<=180;
 const rad=n=>n*Math.PI/180;
 function nearby(a,b){
  if(!valid(a)||!valid(b))return false;
  const h=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))))<=NEAR;
 }
 const fresh=r=>Number.isFinite(r?.at)&&Date.now()-r.at<=TTL&&Date.now()-r.at>=0&&!!condition(r.code);
 let cache=[],candidate=null,request=null,nextRequestAt=-Infinity;
 function cancel(){if(request){const old=request;request=null;old.controller.abort();}}
 function stop(){candidate=null;cancel();}
 async function query(location){
  const job={location,controller:new root.AbortController()};request=job;nextRequestAt=Date.now()+RATE;
  const timeout=root.setTimeout(()=>job.controller.abort(),12000);
  try{
   const url='https://api.open-meteo.com/v1/forecast?latitude='+location.lat.toFixed(3)+'&longitude='+location.lon.toFixed(3)+'&current=weather_code,is_day&hourly=weather_code&forecast_hours=3&timeformat=unixtime&timezone=auto';
   const response=await root.fetch(url,{signal:job.controller.signal});
   if(!response.ok)throw Error('Weather unavailable');
   const data=await response.json(),current=data.current;
   if(request!==job)return;if(!condition(current?.weather_code))throw Error('Missing weather');
   const now=Date.now(),next=data.hourly?.time?.findIndex(t=>t>now/1000&&t<=now/1000+5400);
   cache=[{location,at:now,code:current.weather_code,day:current.is_day!==0,next:next>=0?data.hourly?.weather_code?.[next]:null},...cache.filter(r=>fresh(r)&&!nearby(r.location,location))].slice(0,12);
  }catch(_){if(request===job)nextRequestAt=Date.now()+60000; /* Never substitute remote weather with GPS. */ }
  finally{root.clearTimeout(timeout);if(request===job){request=null;render(false);}}
 }
 function selectReading(location,allowQuery){
  if(!location?.manual){stop();return gpsReading;}
  if(!valid(location)){stop();return null;}
  if(request&&!nearby(request.location,location))cancel();
  const cached=(fresh(gpsReading)&&nearby(gpsReading.location,location)?gpsReading:null)||cache.find(r=>fresh(r)&&nearby(r.location,location));
  if(cached){stop();return cached;}
  if(location.moving||root.nauticMapInteracting){stop();return null;}
  if(!candidate||!nearby(candidate.location,location))candidate={location,since:Date.now()};
  if(allowQuery&&!request&&Date.now()-candidate.since>=WAIT&&Date.now()>=nextRequestAt&&typeof root.fetch==='function'&&typeof root.AbortController==='function'){
   query({lat:location.lat,lon:location.lon});
  }
  return null;
 }
 const attr=(name,value)=>{if(sky.dataset[name]!==value)sky.dataset[name]=value;};
 function render(allowQuery=true){
  const pitch=root.nauticWeatherMapPitch?.(),inclined=Number.isFinite(pitch)&&pitch>=45&&!wrap.classList.contains('nautic-no-chart');
  const permitted=enabled&&inclined&&!doc.hidden;
  if(!permitted)stop();
  const reading=permitted?selectReading(root.nauticWeatherMapLocation?.(),allowQuery!==false):null;
  const c=condition(reading?.code);
  const hidden=!permitted||!fresh(reading);if(sky.hidden!==hidden)sky.hidden=hidden;
  if(hidden)return;
  attr('source',reading===gpsReading?'gps':'map');attr('weather',c);attr('trend',condition(reading.next)||c);const daytime=valid(reading.location)&&root.NauticDayNight?.daylight?root.NauticDayNight.daylight(new Date(),reading.location):reading.day!==false;attr('night',daytime?'false':'true');
  if(!daytime){const phase=moonPhase(Date.now()),path=sky.querySelector('.sky-moon path'),shape=moonShape(phase),mirrored=(phase>.5)!==(valid(reading.location)&&reading.location.lat<0);if(path.getAttribute('d')!==shape)path.setAttribute('d',shape);const transform=mirrored?'translate(100 0) scale(-1 1)':'';if(path.getAttribute('transform')!==transform)path.setAttribute('transform',transform);}
 }
 root.nauticWeatherSkyEnabled=()=>enabled;
 root.nauticSetWeatherSkyEnabled=value=>{enabled=value===true;try{root.localStorage.setItem(key,String(enabled));}catch(_){}render();};
 root.addEventListener('nautic-weather-updated',e=>{gpsReading=e.detail||null;render();});
 for(const type of ['nauticmapidle','nauticmapfollow','nautic-weather-map-settled','nauticaisready','resize','nautic-language-change'])root.addEventListener(type,render);
 root.addEventListener('nauticmapbusy',stop);doc.addEventListener('visibilitychange',render);
 render();(root.nauticEvery||root.setInterval)(render,1000,true);
})(globalThis);
