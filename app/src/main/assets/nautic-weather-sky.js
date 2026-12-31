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
 // Paint transparency into the bitmap itself. Some Android WebViews show a
 // rectangular boundary when a CSS mask is composited over a WebGL map.
 const fadeStops=[[0,1],[.05,.88],[.10,.62],[.16,.34],[.22,.13],[.28,.025],[.34,0],[1,0]];
 function paintCloud(canvas,image,mode,verticalPosition=.43){
  const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
  if(!w||!h||!ctx||!image?.naturalWidth||!image.naturalHeight)return false;
  const skyH=h*.40,scale=Math.max(w/image.naturalWidth,skyH/image.naturalHeight),iw=image.naturalWidth*scale,ih=image.naturalHeight*scale;
  ctx.clearRect(0,0,w,h);ctx.globalCompositeOperation='source-over';
  const x=mode==='few'||mode==='partly'||mode==='next'?w-iw:(w-iw)/2;
  ctx.drawImage(image,x,(skyH-ih)*verticalPosition,iw,ih);
  ctx.globalCompositeOperation='destination-in';
  const fade=ctx.createLinearGradient(0,0,0,h);
  for(const [offset,alpha] of fadeStops)fade.addColorStop(offset,`rgba(0,0,0,${alpha})`);
  ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
  if(mode==='few'||mode==='partly'||mode==='next'){
   ctx.save();ctx.scale(w,h);const cx=mode==='partly'?.83:.94,cy=.03,r=mode==='partly'?.98:mode==='few'?.78:.65;
   const falloff=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
   for(const [offset,alpha] of [[0,1],[.25,.95],[.52,.62],[.77,.17],[1,0]])falloff.addColorStop(offset,`rgba(0,0,0,${alpha})`);
   ctx.fillStyle=falloff;ctx.fillRect(0,0,1,1);ctx.restore();
  }
  ctx.globalCompositeOperation='source-over';return true;
 }
 const api={condition,moonPhase,moonShape,paintCloud,fadeStops};if(typeof module!=='undefined'){module.exports=api;return;}
 const doc=root.document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 const key='nautic-weather-sky-enabled';
 let enabled=true;try{enabled=root.localStorage.getItem(key)!=='false';}catch(_){}
 const sky=doc.createElement('div');sky.id='nauticWeatherSky';sky.hidden=true;sky.setAttribute('aria-hidden','true');
 sky.innerHTML='<canvas class="sky-picture"></canvas><canvas class="sky-next"></canvas><i class="sky-sun"></i><i class="sky-moon"><svg viewBox="0 0 100 100" aria-hidden="true"><path fill="#e1e9fa"/></svg></i><i class="sky-stars"></i>';wrap.append(sky);
 const cloudImages=new Map(),painted=new WeakMap();
 function imageFor(file){
  if(!cloudImages.has(file)){
   const img=new root.Image();cloudImages.set(file,img);img.onload=()=>render(false);img.src='weather/'+file+'.webp';
  }
  return cloudImages.get(file);
 }
 function paintWeatherClouds(c,trend){
  const width=sky.clientWidth,height=sky.clientHeight;
  if(!width||!height)return; // Also allows non-visual DOM tests.
  const density=Math.min(1.5,root.devicePixelRatio||1),w=Math.ceil(width*density),h=Math.ceil(height*density);
  const stormy=value=>['drizzle','rain','heavy','freezing','showers','storm'].includes(value);
  function draw(selector,file,mode,position){
   const canvas=sky.querySelector(selector);if(!file)return;
   const img=imageFor(file),key=[w,h,file,mode,position].join(':');
   if(painted.get(canvas)===key||!img.complete||!img.naturalWidth)return;
   canvas.width=w;canvas.height=h;
   if(paintCloud(canvas,img,mode,position))painted.set(canvas,key);
  }
  const file=stormy(c)?'storm':['cloudy','fog','snow'].includes(c)?'overcast':'cumulus';
  if(c!=='clear')draw('.sky-picture',file,c,stormy(c)?.40:file==='overcast'?.62:['few','partly'].includes(c)?.35:.43);
  const next=stormy(trend)?'storm':'cumulus';
  if((['clear','few'].includes(c)&&['few','partly','cloudy','snow'].includes(trend))||(['clear','few','partly'].includes(c)&&stormy(trend)))draw('.sky-next',next,'next',.34);
 }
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
  if(root.nauticFlightPriority||root.NauticStartupDiagnostics?.isolated('sky')){stop();sky.hidden=true;return;}
  const plot=wrap.querySelector('.sondeur-plot'),sonar=wrap.classList.contains('sondeur-deployed')&&plot&&!plot.hidden;
  // Insert between underwater background and traces, not over the depth display.
  if(sonar&&sky.parentElement!==plot){const picture=plot.querySelector('.sondeur-picture');if(picture)picture.after(sky);else plot.prepend(sky);}
  else if(!sonar&&sky.parentElement!==wrap)wrap.append(sky);
  const pitch=root.nauticWeatherMapPitch?.(),inclined=Number.isFinite(pitch)&&pitch>=45;
  const permitted=enabled&&(sonar||inclined)&&!wrap.classList.contains('nautic-no-chart')&&!doc.hidden;
  if(!permitted)stop();
  const reading=permitted?selectReading(root.nauticWeatherMapLocation?.(),allowQuery!==false):null;
  const c=condition(reading?.code);
  const hidden=!permitted||!fresh(reading);if(sky.hidden!==hidden)sky.hidden=hidden;
  if(hidden)return;
  attr('source',reading===gpsReading?'gps':'map');attr('weather',c);attr('trend',condition(reading.next)||c);const simulated=!sonar?root.NauticScene3D?.previewDaylight?.():null;const daytime=typeof simulated==='boolean'?simulated:valid(reading.location)&&root.NauticDayNight?.daylight?root.NauticDayNight.daylight(new Date(),reading.location):reading.day!==false;attr('night',daytime?'false':'true');paintWeatherClouds(c,condition(reading.next)||c);
  if(!daytime){const phase=moonPhase((!sonar&&root.NauticScene3D?.previewDate?.())?.getTime?.()??Date.now()),path=sky.querySelector('.sky-moon path'),shape=moonShape(phase),mirrored=(phase>.5)!==(valid(reading.location)&&reading.location.lat<0);if(path.getAttribute('d')!==shape)path.setAttribute('d',shape);const transform=mirrored?'translate(100 0) scale(-1 1)':'';if(path.getAttribute('transform')!==transform)path.setAttribute('transform',transform);}
 }
 root.nauticWeatherSkyEnabled=()=>enabled;
 root.nauticSetWeatherSkyEnabled=value=>{enabled=value===true;try{root.localStorage.setItem(key,String(enabled));}catch(_){}render();};
 root.addEventListener('nautic-weather-updated',e=>{gpsReading=e.detail||null;render();});
 for(const type of ['nauticmapidle','nauticmapfollow','nautic-weather-map-settled','nauticaisready','nautic-sondeur-menu','resize','nautic-language-change'])root.addEventListener(type,render);
 root.addEventListener('nautic-satellite-light',()=>render(false));root.addEventListener('nauticflightpriority',render);root.addEventListener('nauticmapbusy',stop);doc.addEventListener('visibilitychange',render);
 render();(root.nauticEvery||root.setInterval)(render,1000,true);
})(globalThis);
