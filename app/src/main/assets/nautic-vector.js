/* Explicit chart selection; failures leave the background clear. */
(()=>{
 const diagnostic=window.NauticStartupDiagnostics;
 diagnostic?.vectorStart?.();
 const $=id=>document.getElementById(id),native=window.NauticAndroid,W=window.NauticWaterways,I=window.NauticWorkIcons;
 const read=()=>{try{return JSON.parse(native?.readSetting('nautic-extensions')||localStorage.getItem('nautic-extensions')||'{}');}catch(_){return {};}};
 const palette=value=>['liberty','bright','positron','dark','fiord'].includes(value)?value:'liberty';
 let vectorPalette=null,vectorSatellite=false,vectorRaster=null,vectorLocal=false;
 // Use the effective Android route instead of guessing from the WebView's
 // online flag. An explicit network attempt can override either hint.
 function chartNetworkOffline(){try{const route=native?.chartInternetRoute?.();if(route===0||route===1)return route===0;}catch(_){}return navigator.onLine===false;}
 function chartUsesLocal(playback,forceLocal=false,forceOnline=false){return !playback&&!!window.NauticOfflineMap&&(forceLocal||!forceOnline&&(diagnostic?.isolated('local')||chartNetworkOffline()));}

 let chartPack=null,chartResources=new Set(),chartResourceOverflow=false;
 const archiveURL=url=>{try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='tiles.openfreemap.org'&&!u.port&&!u.username&&!u.password?u.href:null;}catch(_){return null;}};
 const archiveRequest=(url,pack,resources)=>{if(pack&&/^https?:/i.test(url)){return {url:'https://cheersboat-offline.invalid/archive?pack='+encodeURIComponent(pack.id)+'&url='+encodeURIComponent(url)};}const allowed=archiveURL(url);if(allowed&&resources){if(resources.size<3000||resources.has(allowed))resources.add(allowed);else chartResourceOverflow=true;}return {url};};
 window.nauticSaveChartArchive=()=>{if(!native?.startChartArchive)return 'Archivage disponible sur Android.';if(!active||!vector||vectorLocal||chartPack||vectorSatellite||vectorRaster)return 'Ouvre le globe ou la carte vectorielle détaillée en ligne.';if(chartResourceOverflow)return 'Plus de 3 000 ressources consultées : rouvre la carte pour enregistrer une zone plus petite.';if(!chartResources.size)return 'Aucune ressource détaillée consultée.';if(vector.isMoving?.()||!vector.areTilesLoaded?.())return 'Attends la fin du chargement de la carte.';const c=vector.getCenter();return native.startChartArchive(JSON.stringify({urls:[...chartResources],view:{lat:c.lat,lon:c.lng,zoom:vector.getZoom(),bearing:vector.getBearing(),pitch:vector.getPitch(),palette:vectorPalette,projection:chartProjection()==='globe'?'globe':'mercator'}}));};
 window.nauticOpenChartArchive=pack=>{if(!pack||pack.status!=='complete'||!pack.view||!native?.listChartArchives)return false;const v=pack.view;chartPack=pack;cancelStartupFlight();cancelChartFlight(true);globeOverviewPending=false;directResumeView=null;window.nauticMapFreePan=true;switchTo({center:{lat:v.lat,lng:v.lon},zoom:v.zoom,bearing:v.bearing,pitch:v.pitch,preserveCamera:true},false);return true;};
 window.nauticExitChartArchive=()=>{if(!chartPack)return false;chartPack=null;if(vector){const view={center:vector.getCenter(),zoom:vector.getZoom(),bearing:vector.getBearing(),pitch:vector.getPitch(),preserveCamera:true};switchTo(view,false);}return true;};

 let options={...read(),mapPalette:window.nauticActivePalette?.()||'liberty'},vector=null,loading=null,failed=false,active=false,request=0,cache=null,data=null,lastQuery=0,busy=false,lastList=[],lastRender='',lastCamera=null,lastWorksCompute=0;
 let pendingStart=0,pendingChartView=null;
 let selectedMapPoint=null,selectedWorkPoint=null,localTileEntries=new Map(),workRegions=[],workMoveTimer=null;
 // Hide the current overlay before either map camera starts moving, including
 // zoom buttons, GPS recentering, inertia and programmatic fitBounds.
 let legacyTidalMoving=false;
 const tidalMotion=started=>window.dispatchEvent(new Event(started?'nautictidalmapstart':'nautictidalmapend'));
 window.nauticTidalCameraMoving=()=>active&&vector?!!vector.isMoving?.():legacyTidalMoving;
 if(typeof map!=='undefined')map?.on?.('movestart',()=>{legacyTidalMoving=true;if(!active)tidalMotion(true);});
 if(typeof map!=='undefined')map?.on?.('moveend',()=>{legacyTidalMoving=false;if(!active)tidalMotion(false);});

 function viewportWorks(){
  if(mainPostcardSession||window.nauticFlightPriority||!window.nauticMapFreePan)return;
  clearTimeout(workMoveTimer);workMoveTimer=setTimeout(()=>{
   if(window.nauticFlightPriority)return;
   const c=(active&&vector?vector:map)?.getCenter();if(!c)return;
   selectedWorkPoint={lat:c.lat,lon:c.lng};lastWorksCompute=0;lastRender='';
   tidalTileTime=0;window.dispatchEvent(new Event('nautictidalviewport'));
   updateSigns(); // independent of GPS and waterway-work downloads
   if(data){lastList=visibleWorks(workArea());renderWorks();}
   updateWorks();
  },650);
 }
 map?.on('moveend',viewportWorks);
 const wrap=$('mapWrap'),host=document.createElement('div');host.id='nauticVectorMap';host.style.cssText='position:absolute;inset:0;z-index:1;display:none';wrap.appendChild(host);
 const status=document.createElement('button');status.id='nauticWaterwayStatus';status.type='button';status.title='Ouvrages fluviaux · touche la carte pour rechercher ailleurs';status.style.cssText='position:absolute;z-index:740;left:8px;bottom:88px;max-width:65%;font-size:11px;padding:5px 8px';wrap.appendChild(status);
 const localNotice=document.createElement('button');localNotice.id='nauticLocalChartNotice';localNotice.type='button';localNotice.hidden=true;localNotice.style.cssText='position:absolute;z-index:740;left:8px;top:6px;max-width:85%;padding:5px 8px;font-size:12px;background:#082a3a;color:white;border:1px solid #6095a6';const localChartText=()=>{if(chartPack){localNotice.textContent='Archive locale · '+(['dark','fiord'].includes(chartPack.view.palette)?'nuit':'jour')+' · quitter';localNotice.title='Palette enregistrée avec cette archive ; couverture non garantie. Toucher pour quitter.';return;}localNotice.textContent=(window.NauticCatalog?.uiText('Fond local schématique · pas pour navigation')||'Fond local schématique · pas pour navigation')+' · '+(window.NauticCatalog?.uiText('Réessayer Internet')||'Réessayer Internet');localNotice.title=window.NauticCatalog?.uiText('Carte générale uniquement, pas pour naviguer. Touche pour réessayer la carte détaillée.')||'Carte générale uniquement, pas pour naviguer. Touche pour réessayer la carte détaillée.';};localChartText();window.addEventListener('nautic-language-change',localChartText);wrap.appendChild(localNotice);
 localNotice.onclick=()=>{if(chartPack||vectorLocal)settings(options,true);};
 function chartView(){return vector?{center:vector.getCenter(),zoom:vector.getZoom(),bearing:vector.getBearing(),pitch:vector.getPitch(),padding:vector.getPadding?.(),preserveCamera:true}:pendingStart===request?pendingChartView:null;}
 function switchTo(view,local,forceOnline=false){request++;active=false;failed=false;window.nauticWaterOnly?.detach(vector);window.nauticCloseVectorAISPopups?.();if(vector)vector.remove();vector=null;lastCamera=null;lastRender='';start(view,local,forceOnline);}
 function notice(text){status.textContent=text;}
 function fallback(message){window.nauticRaceChartInterrupted?.();localNotice.hidden=true;diagnostic?.end('chart','indisponible');paletteDeferred=false;cancelChartFlight();window.nauticStartupChartState?.('failed');request++;active=false;failed=true;host.style.display='none';$('map').style.visibility='visible';if(vector){window.nauticWaterOnly?.detach(vector);vector.remove();vector=null;}window.nauticClearChart?.();lastRender='';renderWorks();if(message)notice(message+' · choisir un fond de carte');}
 // Native adaptive globe projection: use the same style, tiles and overlays.
 let globeOverviewPending=false,startupGlobe=false,startupFlightTimer=0,directResumeView=null;
 const globeStart={center:{lat:20,lng:5},zoom:1.55,pitch:0,bearing:0};
 // One cancellable camera itinerary for distant targets: rise to the
 // original globe altitude, turn towards the destination, then descend.
 let mainPostcardSession=null;
 let flightPalettePoint=null;
 window.nauticPaletteFlightLocation=()=>flightPalettePoint;
 let cameraFlightEpoch=0,chartFlightActive=false,paletteDeferred=false,raceLandingProjection=false,steepLandingProjection=false,raceOrbitTimer=0,flightHighProjection=false,flightPaletteTimer=0;
 const chartProjection=()=>chartPack?(chartPack.view.projection==='globe'?'globe':'mercator'):flightHighProjection?'globe':steepLandingProjection||raceLandingProjection&&window.NauticRace?.active?.()===true?'mercator':options.mapProjection;
 // In global browsing, the solar overlay already supplies the night side.
 // Do not destroy/rebuild the world style for each day/night boundary crossed.
 function desiredChartPalette(view){
  const wanted=palette(options.mapPalette);
  const z=view?.zoom??vector?.getZoom?.();
  const automatic=window.nauticDayNightMode?.()==='auto';
  const world=options.mapProjection==='globe'&&!chartPack&&!options.mapRaster
    &&!flightHighProjection&&!window.NauticRace?.active?.()&&(globeOverviewPending||Number.isFinite(z)&&z<(vectorPalette==='liberty'?6.5:5.5));
  return automatic&&world?(vector?vectorPalette||'liberty':'liberty'):wanted;
 }
 function flushDeferredPalette(){
  if(!paletteDeferred)return;paletteDeferred=false;
  setTimeout(()=>{if(chartFlightActive){paletteDeferred=true;return;}if(active&&vector)settings(options);},0);
 }
 // Capture one rendered frame at the solar boundary. Keep it visible
 // while MapLibre replaces its style; no second WebGL context is needed.
 let paletteFrame=null;
 function clearPaletteFrame(){
  const frame=paletteFrame;paletteFrame=null;
  if(frame){clearTimeout(frame.timer);for(const anim of frame.animations||[])anim.cancel?.();frame.node.remove();frame.filterRoot?.remove();}
  if(typeof host!=='undefined')host.classList?.remove('nautic-palette-dissolve');
 }
 function capturePaletteFrame(engine,valid,done){
  const source=engine.getCanvas?.();
  if(!source?.width||!source?.height||!engine.triggerRepaint||typeof document==='undefined'){done();return;}
  let finished=false,timer=0;
  const capture=()=>{
   if(finished)return;finished=true;clearTimeout(timer);engine.off?.('render',capture);
   if(!valid())return;
   try{
    clearPaletteFrame();
    const node=document.createElement('canvas'),ratio=Math.min(1,1200/Math.max(source.width,source.height));node.width=Math.max(1,Math.round(source.width*ratio));node.height=Math.max(1,Math.round(source.height*ratio));
    const context=node.getContext('2d');if(!context)throw Error('capture impossible');
    context.drawImage(source,0,0,node.width,node.height);
    const style=window.getComputedStyle(source);
    node.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none';
    node.style.opacity=style.opacity;node.style.filter=style.filter;node.setAttribute('aria-hidden','true');
    paletteFrame={node,animations:[],timer:0};
    // The water-key SVG is rewritten for the incoming palette. Freeze its
    // old coefficients too, or the retained bitmap may flash opaque water.
    const filter=style.filter?.includes('nauticWaterColorKey')&&document.getElementById?.('nauticWaterColorKey');
    if(filter){
     const root=document.createElementNS('http://www.w3.org/2000/svg','svg'),copy=filter.cloneNode(true);
     root.setAttribute('width','0');root.setAttribute('height','0');root.setAttribute('aria-hidden','true');root.style.position='absolute';
     copy.id='nauticPaletteFrameKey';root.appendChild(copy);document.body.appendChild(root);paletteFrame.filterRoot=root;node.style.filter='url(#nauticPaletteFrameKey)';
    }
    host.appendChild(node);host.classList.add('nautic-palette-dissolve');
   }catch(_){clearPaletteFrame();}
   done();
  };
  engine.once('render',capture);timer=setTimeout(()=>{
   if(finished)return;finished=true;engine.off?.('render',capture);if(valid())done();
  },350);engine.triggerRepaint();
 }
 function dissolvePaletteFrame(engine,done){
  const frame=paletteFrame;
  if(!frame){done();return;}
  const incoming=engine.getCanvas?.();
  host.classList.remove('nautic-palette-dissolve');
  if(!incoming?.animate||!frame.node.animate){clearPaletteFrame();done();return;}
  const duration=1100,opacity=window.getComputedStyle(incoming).opacity||'1';
  frame.animations=[incoming.animate([{opacity:0},{opacity}],{duration,easing:'ease-in-out'}),frame.node.animate([{opacity:frame.node.style.opacity||'1'},{opacity:0}],{duration,easing:'ease-in-out',fill:'forwards'})];
  frame.timer=setTimeout(()=>{if(paletteFrame!==frame)return;clearPaletteFrame();done();},duration);
 }
 function showOrbitBoats(value){window.nauticOrbitVisible=!!value;if(typeof document!=='undefined')document.documentElement?.classList.toggle('nautic-orbit-visible',!!value);}
 function cancelChartFlight(stop=false){showOrbitBoats(false);mainPostcardSession?.cancel();window.nauticSetFlightPriority?.(false);cameraFlightEpoch++;flightPalettePoint=null;clearPaletteFrame();clearTimeout(raceOrbitTimer);clearTimeout(flightPaletteTimer);raceOrbitTimer=flightPaletteTimer=0;flightHighProjection=false;chartFlightActive=false;if(stop)vector?.stop?.();flushDeferredPalette();}
 function chartDistance(a,b){
  const rad=Math.PI/180,dy=(b.lat-a.lat)*rad,dx=(b.lon-a.lon)*rad;
  const h=Math.sin(dy/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dx/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
 }
 // Locate a solar boundary on the high-altitude route, using the same
 // automatic palette calculation as the local chart (manual modes never switch).
 function flightSolarCrossing(origin,dest){
  const classify=window.nauticPaletteForLocation,date=new Date();
  const from=classify?.(origin,date),to=classify?.(dest,date);
  if(!from||!to||from===to)return null;
  const dx=((dest.lon-origin.lon+540)%360)-180;
  const point=f=>({lat:origin.lat+(dest.lat-origin.lat)*f,lon:((origin.lon+dx*f+540)%360)-180});
  let lo=0,hi=1;
  for(let i=1;i<=32;i++)if(classify(point(i/32),date)===to){lo=(i-1)/32;hi=i/32;break;}
  for(let i=0;i<16;i++){const m=(lo+hi)/2;if(classify(point(m),date)===to)hi=m;else lo=m;}
  const fraction=Math.min(1,hi+.005);
  return {...point(fraction),fraction};
 }
 function flyChartTo(target,finish,forceGlobe=false,raceTravel=false,localApproach=false,globeReturn=false){
  if(!active||!vector||!Array.isArray(target.center)||!target.center.every(Number.isFinite))return false;
  if(!raceTravel)window.nauticLeaveRaceForTravel?.();
  let engine=vector;const origin=engine.getCenter(),dest={lon:target.center[0],lat:target.center[1]};
  const far=(raceTravel||globeReturn)&&!localApproach&&chartDistance({lat:origin.lat,lon:origin.lng},dest)>500000;
  cancelStartupFlight();cancelChartFlight(true);const token=cameraFlightEpoch;chartFlightActive=true;window.nauticSetFlightPriority?.(true);steepLandingProjection=target.pitch>=75;
  window.nauticMapFreePan=true;
  const valid=()=>token===cameraFlightEpoch&&engine===vector&&active;
  const empty={top:0,bottom:0,left:0,right:0};
  const duration=n=>Math.round(n/Math.max(.5,Math.min(2,(Number(window.nauticAnimationSpeed?.())||.6)/.6)));
  function stage(camera,next,final=false){
   if(!valid())return;const c0=engine.getCenter();
   if(Math.abs(c0.lat-camera.center[1])<1e-6&&Math.abs(((c0.lng-camera.center[0]+540)%360)-180)<1e-6&&Math.abs(engine.getZoom()-camera.zoom)<.001&&Math.abs(engine.getPitch()-camera.pitch)<.001&&Math.abs(engine.getBearing()-camera.bearing)<.001){engine.jumpTo?.(camera);next?.();return;}
   let settled=false,timer=0;
   const complete=(timeout=false)=>{if(settled)return;settled=true;clearTimeout(timer);engine.off?.('moveend',onEnd);if(!valid())return;
    const c=engine.getCenter(),offTarget=Math.abs(c.lat-camera.center[1])>.03||Math.abs(((c.lng-camera.center[0]+540)%360)-180)>.03||Math.abs(engine.getZoom()-camera.zoom)>.35;
    if(timeout||offTarget){
     if(raceTravel||globeReturn){if(final||timeout){engine.jumpTo(camera);next?.();}else land();return;}
     chartFlightActive=false;window.nauticSetFlightPriority?.(false);flushDeferredPalette();return;
    }next?.();
   };
   const onEnd=()=>complete(false);engine.once('moveend',onEnd);
   if(typeof setTimeout==='function')timer=setTimeout(()=>complete(true),(camera.duration||1500)+1000);
   try{engine.easeTo(camera);}catch(_){complete(true);}
  }
  function land(){flightHighProjection=false;if(raceTravel||steepLandingProjection){if(raceTravel)raceLandingProjection=true;applyGlobe(engine,'mercator');}stage({...target,duration:duration(far?2200:1400)},()=>{applyGlobe(engine,raceTravel?'mercator':chartProjection());engine.jumpTo({...target});chartFlightActive=false;flightPalettePoint=null;window.nauticSetFlightPriority?.(false);finish?.();flushDeferredPalette();},true);}
  if(!far){land();return true;}
  // Stop high over the destination for any palette replacement. The old
  // engine can be destroyed; retain the flight token and rebind after load.
  flightHighProjection=true;applyGlobe(engine,'globe');
  function settleHighPalette(point,next){
   if(!valid())return;
   flightPalettePoint=point;
   const wanted=window.nauticPaletteForLocation?.(point);
   function change(){
    if(!valid())return;chartFlightActive=false;
    window.nauticRefreshDayNightAtLocation?.(point);flushDeferredPalette();
    const deadline=Date.now()+20000;
    function resume(){
     if(token!==cameraFlightEpoch)return;
     const paletteReady=typeof vectorPalette==='undefined'||typeof palette!=='function'||vectorPalette===palette(options.mapPalette);
     if(active&&vector&&paletteReady&&!paletteDeferred&&vector.isStyleLoaded?.()!==false&&(vector.areTilesLoaded?.()!==false||Date.now()>=deadline)&&!vector.isMoving?.()){
      engine=vector;chartFlightActive=true;dissolvePaletteFrame(engine,()=>{if(valid())next();});return;
     }
     if(Date.now()<deadline)flightPaletteTimer=setTimeout(resume,180);
     else{clearPaletteFrame();flightPalettePoint=null;flightHighProjection=false;chartFlightActive=false;window.nauticSetFlightPriority?.(false);if(globeReturn){window.nauticResetVectorView?.(dest,target.zoom);finish?.();}else window.nauticRaceChartInterrupted?.();}
    }resume();
   }
   if((wanted&&wanted!==vectorPalette)||paletteDeferred)capturePaletteFrame(engine,valid,change);else if(!wanted)change();else next();
  }
  const highLanding=()=>settleHighPalette(dest,land);
  const crossing=flightSolarCrossing({lat:origin.lat,lon:origin.lng},dest);
  const highTurn=(center,ms,next)=>stage({center,zoom:globeStart.zoom,pitch:0,bearing:0,padding:empty,duration:duration(ms)},next);
  const turn=()=>crossing?highTurn([crossing.lon,crossing.lat],Math.max(300,2200*crossing.fraction),()=>{refreshSolarNight(engine);highTurn(target.center,Math.max(300,2200*(1-crossing.fraction)),highLanding);}):highTurn(target.center,2200,highLanding);
  if(engine.getZoom()<=globeStart.zoom+.3&&engine.getPitch()<=1)turn();
  else stage({center:[origin.lng,origin.lat],zoom:globeStart.zoom,pitch:0,bearing:0,padding:empty,duration:duration(1700)},turn);
  return true;
 }
 // One turn after the destination's day/night palette has settled. Four
 // quarter turns prevent the bearing normalizer taking a zero-length shortcut.
 function queueRaceOrbit(after){
  showOrbitBoats(true);window.nauticSetFlightPriority?.(true);clearTimeout(raceOrbitTimer);const token=cameraFlightEpoch,deadline=Date.now()+20000;
  const valid=()=>token===cameraFlightEpoch&&window.NauticRace?.active?.()===true&&!window.nauticStartupChartHidden;
  function wait(){
   if(!valid()){if(token===cameraFlightEpoch){showOrbitBoats(false);window.nauticSetFlightPriority?.(false);}return;}
   if(!active||!vector||chartFlightActive||paletteDeferred||vectorPalette!==palette(options.mapPalette)||vector.isMoving?.()||vector.isStyleLoaded?.()===false||(vector.areTilesLoaded?.()===false&&Date.now()<deadline)){if(Date.now()<deadline)raceOrbitTimer=setTimeout(wait,250);else{showOrbitBoats(false);window.nauticSetFlightPriority?.(false);after?.();}return;}
   rotateChartOrbit(vector,valid,after);
  }raceOrbitTimer=setTimeout(wait,350);
 }
 // Four quarters are intentional: a direct 360° bearing is normalized to
 // zero by MapLibre. Both the race flyover and the manual button use this.
 function rotateChartOrbit(engine,valid,after,own=false){
  const fixed=own&&typeof ownMooringVisual!=='undefined'&&ownMooringVisual;const centre=fixed?{lat:fixed.lat,lng:fixed.lon}:engine.getCenter(),zoom=engine.getZoom(),pitch=engine.getPitch(),bearing=engine.getBearing(),padding=engine.getPadding?.();
  const epoch=cameraFlightEpoch;chartFlightActive=true;showOrbitBoats(true);window.nauticSetFlightPriority?.(true);window.nauticAISPrepareRaceFlight?.();if(typeof paintAISMarkers==='function')paintAISMarkers();if(typeof positionBoat==='function')positionBoat();let quarter=0;
  function step(){
   if(epoch!==cameraFlightEpoch)return;
   if(!valid()||engine!==vector){chartFlightActive=false;showOrbitBoats(false);window.nauticSetFlightPriority?.(false);flushDeferredPalette();return;}
   if(quarter===4){chartFlightActive=false;showOrbitBoats(false);window.nauticSetFlightPriority?.(false);flushDeferredPalette();after?.();return;}
   quarter++;engine.once('moveend',step);
   engine.easeTo({center:[centre.lng,centre.lat],zoom,pitch,bearing:bearing+quarter*90,padding,duration:Math.round(2300/Math.max(.5,Math.min(2,(Number(window.nauticAnimationSpeed?.())||.6)/.6))),easing:t=>t});
  }step();
 }
 window.nauticRotateChart=()=>{
  if(!active||!vector||window.nauticStartupChartHidden||wrap.classList?.contains('nautic-no-chart'))return false;
  cancelStartupFlight();cancelChartFlight(true);const token=cameraFlightEpoch,engine=vector;
  rotateChartOrbit(engine,()=>token===cameraFlightEpoch&&engine===vector&&active,undefined,!window.nauticMapFreePan&&!window.NauticRace?.active?.());
  return true;
 };
 // Solar declination and apparent solar longitude (UTC, no network). The
 // terminator is the intersection of the solar hemisphere with the Earth.
 function solarNightGeo(time=Date.now()){
  const d=new Date(time),year=d.getUTCFullYear(),day=(time-Date.UTC(year,0,1))/86400000,utc=d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600;
  const g=2*Math.PI/365*(day-.5),eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
  const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const sun=180-15*utc-eq/4,rad=Math.PI/180,edge=85.051128;
  const boundary=lon=>Math.max(-edge,Math.min(edge,Math.atan(-Math.cos((lon-sun)*rad)/Math.tan(Math.abs(dec)))/rad*Math.sign(dec||1)));
  const pole=dec>=0?-edge:edge,polygons=[];
  // Separate strips avoid antimeridian wrapping and globe polygon ambiguity.
  for(let lon=-180;lon<180;lon+=15){const ring=[[lon,pole]];for(let x=lon;x<=lon+15;x++)ring.push([x,boundary(x)]);ring.push([lon+15,pole],[lon,pole]);if(ring.some(p=>Math.abs(p[1]-pole)>.001))polygons.push([ring]);}
  return {type:'FeatureCollection',features:polygons.map(coordinates=>({type:'Feature',properties:{},geometry:{type:'Polygon',coordinates}}))};
 }
 function automaticSolarMask(){const mode=window.nauticDayNightMode?.();return !mode||mode==='auto';}
 function solarNightConfig(engine){
  const sat=window.NauticScene3D?.satelliteLighting?.(engine);
  return {time:sat?.time??Date.now(),enabled:sat?sat.mode!=='day':engine?.getProjection?.()?.type==='globe'&&options.globeNight!==false&&automaticSolarMask(),strength:sat?Math.max(0,Math.min(.9,sat.darkness/100)):.5};
 }
 const solarRenderCache=new WeakMap();
 function refreshSolarNight(engine=vector){
  if(!engine?.getLayer?.('nautic-solar-night'))return;
  const cfg=solarNightConfig(engine),minute=Math.floor(cfg.time/60000),previous=solarRenderCache.get(engine);
  if(!previous||previous.enabled!==cfg.enabled)engine.setLayoutProperty('nautic-solar-night','visibility',cfg.enabled?'visible':'none');
  if(cfg.enabled&&(!previous||!previous.enabled||previous.strength!==cfg.strength))engine.setPaintProperty('nautic-solar-night','fill-opacity',['interpolate',['linear'],['zoom'],1,cfg.strength,4,cfg.strength*.86,6,0]);
  if(cfg.enabled&&(!previous||!previous.enabled||previous.minute!==minute))engine.getSource('nautic-solar-night')?.setData(solarNightGeo(cfg.time));
  solarRenderCache.set(engine,{enabled:cfg.enabled,strength:cfg.strength,minute});
 }
 function gridGeo(){
  const features=[],line=coordinates=>features.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates}});
  for(let lon=-180;lon<180;lon+=15){const points=[];for(let lat=-85;lat<=85;lat+=5)points.push([lon,lat]);line(points);}
  for(let lat=-75;lat<=75;lat+=15){for(let start=-180;start<180;start+=90){const points=[];for(let lon=start;lon<=start+90;lon+=5)points.push([lon,lat]);line(points);}}
  return {type:'FeatureCollection',features};
 }
 function raceCourseGeo(){const coords=window.NauticRace?.active()?window.NauticRace.course:[];return {type:'FeatureCollection',features:coords?.length?[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:coords}}]:[]};}
 // The title has a genuinely viewport-fixed anchor. The MapLibre
 // icon-translate is not a screen-pixel displacement at every pitch.
 function raceTitleImage(title){
  const canvas=document.createElement('canvas');canvas.width=960;canvas.height=240;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  ctx.font='900 72px sans-serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';
  const letters=[...String(title).toUpperCase()],gap=7,widths=letters.map(ch=>ctx.measureText(ch).width+gap),total=widths.reduce((a,b)=>a+b,0),scale=Math.min(1,870/Math.max(1,total));
  ctx.save();ctx.translate(480,146);ctx.scale(scale,scale);ctx.fillStyle='#f0f8ff';ctx.shadowColor='#16435f';ctx.shadowBlur=6;
  let x=-total/2;
  for(let i=0;i<letters.length;i++){const dx=x+widths[i]/2;ctx.save();ctx.translate(dx,dx*dx/3100);ctx.rotate(Math.atan(dx/1550));ctx.fillText(letters[i],0,0);ctx.restore();x+=widths[i];}
  ctx.restore();return canvas;
 }
 // One geographic marker for the official finish classification, not a
 // fabricated fleet of AIS targets. The names are symbolic, never live fixes.
 let raceFinishMarker=null,raceFinishOwner=null,raceFinishKey='';
 function syncRaceFinish(){
  const race=window.NauticRace,finish=race?.active?.()&&race.finishPoint?.(),entries=finish?race.finishers?.()||[]:[];
  const owner=active&&vector?vector:navigationMapEngine(options.mapEngine)==='legacy'?map:null;
  if(!finish||!entries.length||!owner||window.nauticStartupChartHidden){
   raceFinishMarker?.remove();raceFinishMarker=null;raceFinishOwner=null;raceFinishKey='';return;
  }
  if(window.nauticFlightPriority)return;
  const language=window.NauticCatalog?.language?.()||'fr',key=JSON.stringify([race.title,finish,entries,language]);
  if(raceFinishMarker&&raceFinishOwner===owner&&raceFinishKey===key)return;
  raceFinishMarker?.remove();raceFinishMarker=null;raceFinishOwner=owner;raceFinishKey=key;
  const tr=s=>window.NauticCatalog?.uiText?.(s)||s,el=document.createElement('div'),button=document.createElement('button'),podium=document.createElement('div'),list=document.createElement('div');
  el.className='nautic-race-finish';el.setAttribute('data-no-i18n','');
  button.type='button';button.textContent='⚑ '+entries.length+' · '+tr('Arrivés · classement officiel');
  button.setAttribute('aria-expanded','false');
  podium.className='nautic-race-finish-podium';list.className='nautic-race-finish-list';list.hidden=true;
  const row=b=>{const line=document.createElement('div');line.textContent='⛵ '+(b.rank?b.rank+' · ':'')+b.name;return line;};
  for(const b of entries.slice(0,3))podium.append(row(b));
  button.addEventListener('click',e=>{e.stopPropagation();if(list.hidden&&!list.childElementCount)for(const b of entries)list.append(row(b));list.hidden=!list.hidden;podium.hidden=!list.hidden;button.setAttribute('aria-expanded',String(!list.hidden));});
  el.addEventListener('pointerdown',e=>e.stopPropagation());el.addEventListener('click',e=>e.stopPropagation());
  // One symbolic fleet at the known finish line, NOT individual boat
  // coordinates. The archived podium remains available even without AIS.
  const mark=document.createElement('span');mark.className='nautic-race-finish-fleet';mark.setAttribute('aria-label',tr('Arrivée officielle · positions individuelles non connues'));
  for(const entry of entries.slice(0,3)){const sail=document.createElement('img');sail.src='models/voilier_profile.png';sail.alt=entry.name;sail.title=entry.name;mark.append(sail);}
  const caption=document.createElement('span');caption.className='nautic-race-finish-caption';caption.textContent=tr('Voiliers symboliques · positions non connues');
  el.append(button,podium,list,mark,caption);
  if(owner===vector&&typeof maplibregl!=='undefined')raceFinishMarker=new maplibregl.Marker({element:el,anchor:'bottom'}).setLngLat([finish.lon,finish.lat]).addTo(vector);
  else if(owner===map&&window.L){const icon=L.divIcon({html:el,className:'nautic-race-finish-legacy',iconSize:[0,0],iconAnchor:[0,0]});raceFinishMarker=L.marker([finish.lat,finish.lon],{icon,interactive:true}).addTo(map);}
 }
 const raceTitleId='nautic-race-title';
 function syncRaceTitle(){
  syncRaceFinish();
  if(window.nauticFlightPriority)return;
  const old=host.querySelector?.('#'+raceTitleId);
  const c=active&&vector?vector.getCenter():null,zoom=c?vector.getZoom():0,race=window.NauticRace;
  const show=c&&race?.active()&&!window.nauticStartupChartHidden&&zoom<13&&chartDistance({lat:c.lat,lon:c.lng},(race.centre?.()||{lat:-38,lon:150}))<3000000;
  if(!show){if(old)old.remove();return;}
  if(old?.dataset.title===race.title){old.style.opacity=String(zoom<3?.19:.17);return;}
  old?.remove();const canvas=raceTitleImage(race.title);if(!canvas)return;
  canvas.id=raceTitleId;canvas.dataset.title=race.title;canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;left:50%;top:25%;transform:translate(-50%,-50%);width:76%;height:auto;max-height:22%;object-fit:contain;opacity:.17;pointer-events:none;z-index:2';
  host.append(canvas);
 }
 function installRaceTitle(engine){
  engine.on('moveend',syncRaceTitle);engine.on('resize',syncRaceTitle);syncRaceTitle();
 }
 // Keep water transparency active at every altitude, including during flights.
 function syncWaterShadow(engine=vector){
  const z=engine?.getZoom?.(),api=window.nauticWaterOnly;if(!api)return;
  const night=solarNightConfig(engine);
  const factor=Number.isFinite(z)&&z<6?(z<=1?1:z<=4?1-(z-1)*.14/3:.86*(6-z)/2):0;
  api?.setSolarShadow?.(night.enabled?night.strength*factor:0);
 }
 function syncGlobeOverlays(){
  if(!active||!vector||window.nauticFlightPriority)return;syncWaterShadow();
  refreshSolarNight(vector);
  if(vector.getLayer('nautic-globe-grid'))vector.setLayoutProperty('nautic-globe-grid','visibility',options.globeGrid?'visible':'none');
  const raceVisible=window.NauticRace?.active?.()===true;
  for(const id of ['nautic-race-course','nautic-race-track-measured','nautic-race-track-estimated'])if(vector.getLayer(id))vector.setLayoutProperty(id,'visibility',raceVisible?'visible':'none');
  vector.getSource('nautic-race-course')?.setData(raceCourseGeo());
  syncRaceTitle();
 }
 // Start globe is visible before a single flight. GPS arriving later triggers it,
 // but manual interaction cancels the pending automatic camera move.
 function cancelStartupFlight(){startupGlobe=false;clearTimeout(startupFlightTimer);startupFlightTimer=0;}
 function startupGPSFlight(){
  if(!startupGlobe||startupFlightTimer||!active||!vector||window.nauticStartupChartHidden||window.NauticRace?.active())return false;
  const p=window.nauticMapDisplayFix||stableFix||latest;
  if(!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon)||!Number.isFinite(p?.acc)||p.acc<0||p.acc>35)return false;
  clearTimeout(startupFlightTimer);startupFlightTimer=setTimeout(()=>{
   if(!startupGlobe||!active||!vector||window.NauticRace?.active())return;
   const zoom=Math.min(vector.getMaxZoom?.()??22,Math.max(navigationCloseZoom(),map?.getZoom()||0));cancelStartupFlight();
   flyChartTo({center:[p.lon,p.lat],zoom,pitch:mapPitch,bearing:(heading??0)-userMapRotation,padding:{top:wrap.clientHeight/3,bottom:0,left:0,right:0}},()=>{syncNavigationLandingZoom(zoom);window.nauticResumeMapFollow?.();},true);
  },700);return true;
 }
 window.addEventListener('nauticgpsfix',startupGPSFlight);
 window.addEventListener('nautic-satellite-light',()=>{if(active&&vector){refreshSolarNight(vector);syncWaterShadow(vector);}});
 let lastSolarMode=null;window.addEventListener('nautic-palette-mode',event=>{if(lastSolarMode===event.detail)return;lastSolarMode=event.detail;if(active&&vector){refreshSolarNight(vector);syncWaterShadow(vector);window.NauticOfflineMap?.updateOverviewPalette?.(vector,event.detail==='auto'?'liberty':palette(event.detail));}});
 window.addEventListener('nautic-race-change',()=>{if(!window.NauticRace?.active())raceLandingProjection=false;syncRaceFinish();syncGlobeOverlays();});window.addEventListener('nauticstartupmap',syncRaceTitle);window.addEventListener('nautic-language-change',syncRaceFinish);
 if(typeof setInterval==='function')setInterval(()=>{if(active&&vector?.getZoom()<6)refreshSolarNight();},60000);
 wrap.addEventListener('pointerdown',e=>{if(e.isTrusted&&!e.target.closest?.('#nauticMapToolbar,#postcardLivePanel,#postcardLiveTest')){window.nauticCoarseGpsResume=false;cancelStartupFlight();cancelChartFlight(true);}});

 window.nauticCancelCameraFlight=()=>{cancelStartupFlight();cancelChartFlight(true);};
 function applyGlobe(engine,projection){
  if(typeof engine?.setProjection!=='function')return false;
  const type=projection==='globe'?'globe':'mercator';
  try{if(engine.getProjection?.()?.type!==type)engine.setProjection({type});if(engine.getLayer?.('nautic-solar-night'))refreshSolarNight(engine);syncWaterShadow(engine);return true;}catch(_){return false;}
 }
 function showGlobeOverview(){
  if(!active||!vector)return false;
  if(!applyGlobe(vector,'globe'))return false;
  globeOverviewPending=false;window.nauticMapFreePan=true;vector.stop?.();window.nauticSetFlightPriority?.(true);
  const token=cameraFlightEpoch,engine=vector;
  const settled=()=>{if(token!==cameraFlightEpoch||engine!==vector)return;window.nauticSetFlightPriority?.(false);if(typeof settings==='function'&&vectorPalette!==desiredChartPalette())setTimeout(()=>{if(token===cameraFlightEpoch&&engine===vector&&vectorPalette!==desiredChartPalette())settings(options);},0);};
  vector.once?.("moveend",settled);
  vector.easeTo({zoom:globeStart.zoom,pitch:0,bearing:0,padding:{top:0,bottom:0,left:0,right:0},duration:700});
  if(!vector.isMoving?.())settled();return true;
 }
 window.nauticShowGlobe=()=>{raceLandingProjection=false;steepLandingProjection=false;directResumeView=null;cancelStartupFlight();cancelChartFlight(true);globeOverviewPending=true;window.nauticMapFreePan=true;return showGlobeOverview();};
 function library(){if(window.maplibregl)return Promise.resolve();if(loading)return loading;loading=new Promise((resolve,reject)=>{const css=document.createElement('link');css.rel='stylesheet';css.href='maplibre/maplibre-gl.css';css.onerror=()=>{css.onerror=null;css.href='https://unpkg.com/maplibre-gl@5.6.1/dist/maplibre-gl.css';};document.head.appendChild(css);const script=document.createElement('script');script.src='maplibre/maplibre-gl.js';const timeout=setTimeout(()=>reject(Error('chargement trop long')),20000);script.onload=()=>{clearTimeout(timeout);resolve();};script.onerror=()=>{script.remove();const fallback=document.createElement('script');fallback.src='https://unpkg.com/maplibre-gl@5.6.1/dist/maplibre-gl.js';fallback.onload=script.onload;fallback.onerror=()=>{clearTimeout(timeout);reject(Error('bibliothèque indisponible'));};document.head.appendChild(fallback);};document.head.appendChild(script);}).finally(()=>{loading=null;});return loading;}
 // The test borrows only the visible camera. The real position and trip stay untouched.
 window.nauticMainPostcardTest=async(route,opts)=>{
  if(!active||!vector||!vector.isStyleLoaded?.()||window.nauticStartupChartHidden||chartFlightActive)throw Error('map not ready');
  const engine=vector,center=engine.getCenter(),saved={center:[center.lng,center.lat],zoom:engine.getZoom(),bearing:engine.getBearing(),pitch:engine.getPitch(),padding:engine.getPadding?.()},projection=engine.getProjection?.()?.type,free=window.nauticMapFreePan;
  cancelStartupFlight();cancelChartFlight(true);clearTimeout(workMoveTimer);
  const controller=new AbortController();let restored=false;
  const restore=()=>{
   if(restored)return;restored=true;
   try{if(engine===vector&&active){if(projection)applyGlobe(engine,projection);engine.jumpTo(saved);}}finally{mainPostcardSession=null;chartFlightActive=false;window.nauticMapFreePan=free;lastCamera=null;flushDeferredPalette();}
  };
  const cancel=()=>{controller.abort();restore();};mainPostcardSession={cancel};chartFlightActive=true;window.nauticMapFreePan=true;
  const outer=()=>controller.abort();opts.signal?.addEventListener('abort',outer,{once:true});
  if(opts.signal?.aborted)outer();
  try{applyGlobe(engine,'mercator');return await window.NauticPostcardLive.run(engine,route,{...opts,signal:controller.signal});}
  finally{opts.signal?.removeEventListener('abort',outer);restore();}
 };
 window.nauticLoadPostcardMap=()=>library();
 window.nauticPostcardMapStyle=()=>({style:'https://tiles.openfreemap.org/styles/'+(vectorPalette||palette(options.mapPalette)),pitch:typeof mapPitch==='number'?mapPitch:65,satellite:options.mapSatellite===true});
 // Remember the last real local chart centre, not a GPS fix. Never restore race
 // or flight views as the boat position. The next live fix remains authoritative.
 const startupViewKey='cheersboat-last-chart-view';
 function rememberedChartView(){try{const v=JSON.parse(localStorage.getItem(startupViewKey)||'null');if(Number.isFinite(v?.lat)&&Math.abs(v.lat)<=85&&Number.isFinite(v.lon)&&Math.abs(v.lon)<=180&&Number.isFinite(v.zoom)&&v.zoom>=3&&v.zoom<=22)return {center:{lat:v.lat,lng:v.lon},zoom:v.zoom,pitch:mapPitch,bearing:heading??0};}catch(_){}return null;}
 let rememberedAt=0;
 function rememberChartView(){if(!active||!vector||window.nauticStartupChartHidden||window.nauticMapFreePan||window.NauticRace?.active?.()||chartFlightActive||mainPostcardSession||Date.now()-rememberedAt<5000)return;const fix=stableFix||latest;if(!validPoint(fix))return;const c=vector.getCenter();if(Math.abs(c.lat-fix.lat)>.02||Math.abs(c.lng-fix.lon)>.02)return;try{localStorage.setItem(startupViewKey,JSON.stringify({lat:c.lat,lon:c.lng,zoom:vector.getZoom()}));rememberedAt=Date.now();}catch(_){}}
 async function start(view=null,forceLocal=false,forceOnline=false){if(directResumeView){view=directResumeView;directResumeView=null;cancelStartupFlight();globeOverviewPending=false;}if(!view&&!globeOverviewPending){const p=window.nauticMapDisplayFix||stableFix||latest;view=window.nauticRaceInitialView?.()||(Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)?{center:{lat:p.lat,lng:p.lon},zoom:rememberedChartView()?.zoom??navigationCloseZoom(),pitch:mapPitch,bearing:heading??0}:rememberedChartView());}if(globeOverviewPending)view={...(view||{}),zoom:globeStart.zoom,pitch:0,bearing:0};else if(view&&!view.padding&&!window.NauticRace?.active?.())view.padding={top:wrap.clientHeight/3,bottom:0,left:0,right:0};window.nauticStartupChartState?.('loading');const generation=++request;pendingStart=generation;pendingChartView=view;diagnostic?.begin('chart');diagnostic?.begin('library');try{await library();diagnostic?.end('library');if(generation!==request||navigationMapEngine(options.mapEngine)!=='vector')return;host.style.display='block';
  if(directResumeView){view=directResumeView;directResumeView=null;cancelStartupFlight();globeOverviewPending=false;}
  const c=view?.center||map?.getCenter()||{lat:47.5911,lng:2.7521};pendingChartView={...(view||{}),center:c};lastCamera=null;const playback=chartPack;vectorPalette=playback?palette(playback.view.palette):desiredChartPalette(view);vectorSatellite=!playback&&options.mapSatellite===true;vectorRaster=playback||vectorSatellite?null:options.mapRaster||null;const local=chartUsesLocal(playback,forceLocal,forceOnline);chartResources=new Set();chartResourceOverflow=false;const resources=chartResources;
  let style='https://tiles.openfreemap.org/styles/'+vectorPalette;
  if(local){diagnostic?.begin('world');style=await window.NauticOfflineMap.prepare(maplibregl,vectorPalette);diagnostic?.end('world');if(generation!==request)return;}
  vectorLocal=local;localNotice.hidden=!local&&!playback;localNotice.disabled=false;localChartText();
  host.classList.toggle('nautic-satellite-chart',vectorSatellite&&!local);diagnostic?.begin(local?'base':'online');
  // Read only the embedded geographic data (not glyphs) alongside the
  // detailed style. This also supplies a guaranteed colored global view
  // when the online vector tiles are late or temporarily unavailable.
  const overviewData=!local&&!playback&&!vectorRaster?window.NauticOfflineMap?.prepareWorld?.().catch(()=>null):null;
  vector=new maplibregl.Map({container:host,style,center:[c.lng,c.lat],zoom:view?.zoom??map?.getZoom()??14,bearing:view?.bearing??0,attributionControl:{compact:true},dragPan:true,pitchWithRotate:false,pitch:view?.pitch??mapPitch,padding:view?.padding,maxPitch:MAX_VECTOR_PITCH,transformRequest:url=>archiveRequest(url,playback,local?null:resources)});
  const baseEngine=vector;
  const installWorld=async()=>{
   if(!overviewData)return;
   const data=await overviewData;if(!data||generation!==request||vector!==baseEngine)return;
   if(baseEngine.getLayer('nautic-world-background'))return;
   const before=baseEngine.getLayer('nautic-solar-night')?'nautic-solar-night':undefined;
   window.NauticOfflineMap.installOverview(baseEngine,data,window.nauticDayNightMode?.()==='auto'?'liberty':vectorPalette,before);
  };
  // Style readiness is independent of remote tile readiness. Install the
  // globe as early as possible, then verify it once again at map load.
  vector.on('style.load',()=>{installWorld().catch(error=>console.warn('Fond mondial local :',error));});
  vector.touchZoomRotate?.enableRotation();vector.dragRotate?.enable();
  vector.addControl(new maplibregl.NavigationControl({showCompass:false}),'bottom-right');let loaded=false,startupReady=false,tileFailure=false,renderedBase=false;
  window.nauticBindMapZoom?.();
  const recover=()=>{if(generation!==request||startupReady)return;if(!local&&window.NauticOfflineMap){diagnostic?.end('online','délai dépassé');diagnostic?.end('overlays','interrompu');const candidate=vector?.getCenter();const where=candidate?{center:candidate,zoom:vector.getZoom(),pitch:vector.getPitch(),bearing:vector.getBearing(),padding:vector.getPadding?.(),preserveCamera:true}:view;chartPack=null;switchTo(where,true);}else fallback('Fond vectoriel indisponible');};
  // Detailed network map has a bounded trial: local data remains available.
  const timeout=setTimeout(()=>{if(!startupReady&&(!loaded||!renderedBase||window.nauticStartupChartHidden))recover();},local?15000:forceOnline?14000:10000);
  if(window.nauticStartupChartHidden)setTimeout(()=>{if(!startupReady&&window.nauticStartupChartHidden&&generation===request)recover();},local?20000:forceOnline?15000:12000);
  vector.on('load',async()=>{if(generation!==request)return;try{
   await installWorld().catch(error=>console.warn('Fond mondial local :',error));if(generation!==request||vector!==baseEngine)return;
   const attribution=host.querySelector('details.maplibregl-ctrl-attrib');
   attribution?.classList.remove('maplibregl-compact-show');
   attribution?.removeAttribute('open');diagnostic?.end(local?'base':'online');diagnostic?.begin('overlays');loaded=true;active=true;failed=false;if(directResumeView){view=directResumeView;directResumeView=null;cancelStartupFlight();globeOverviewPending=false;}applyGlobe(vector,startupGlobe?'globe':chartProjection());if(view?.preserveCamera){vector.jumpTo({center:[view.center.lng,view.center.lat],zoom:view.zoom,bearing:view.bearing,pitch:view.pitch,padding:view.padding});}if(!startupGlobe&&!window.nauticMapFreePan&&!window.NauticRace?.active?.()&&!chartPack)syncNavigationLandingZoom(vector.getZoom());$('map').style.visibility='hidden';map?.eachLayer(l=>{if(window.L&&l instanceof L.TileLayer)map.removeLayer(l);});
   for(const layer of vector.getStyle().layers||[])if(layer.type==='symbol'&&layer.layout?.['text-field']){vector.setLayoutProperty(layer.id,'text-rotation-alignment','viewport');vector.setLayoutProperty(layer.id,'text-pitch-alignment','viewport');vector.setLayoutProperty(layer.id,'symbol-placement','point');vector.setLayoutProperty(layer.id,'text-rotate',0);}
   if(!local&&vectorRaster&&!window.NauticScene3D?.prepareRaster(vector,window.nauticRasterChartDefinition?.(vectorRaster),vectorRaster))notice('Fond de carte indisponible · fond vectoriel conservé');
   if(!local&&vectorSatellite&&!window.NauticScene3D?.prepareSatellite(vector)){host.classList.remove('nautic-satellite-chart');notice('Images satellite indisponibles · fond vectoriel conservé');}
   window.nauticWaterOnly?.attach(vector,host,vectorPalette);
   vector.addSource('nautic-solar-night',{type:'geojson',data:solarNightGeo(solarNightConfig(vector).time)});
   vector.addLayer({id:'nautic-solar-night',type:'fill',source:'nautic-solar-night',maxzoom:6,layout:{visibility:solarNightConfig(vector).enabled?'visible':'none'},paint:{'fill-color':'#06152c','fill-opacity':['interpolate',['linear'],['zoom'],1,solarNightConfig(vector).strength,4,solarNightConfig(vector).strength*.86,6,0],'fill-antialias':false}});
   syncWaterShadow(vector);
   // The water mask stays on. Only throttle updates of its solar shade
   // while the camera zooms, and apply the exact shade at the end.
   let lastWaterShade=0;
   vector.on('zoom',()=>{const now=performance.now();if(now-lastWaterShade>=100){lastWaterShade=now;syncWaterShadow(vector);}});
   vector.on('zoomend',()=>syncWaterShadow(vector));
   vector.addSource('nautic-globe-grid',{type:'geojson',data:gridGeo()});
   vector.addLayer({id:'nautic-globe-grid',type:'line',source:'nautic-globe-grid',maxzoom:6,layout:{visibility:options.globeGrid?'visible':'none'},paint:{'line-color':'#75b8c2','line-width':.8,'line-opacity':['interpolate',['linear'],['zoom'],1,.6,5,.25]}});
   installRaceTitle(vector);
   for(const kind of ['measured','estimated']){
    const id='nautic-race-track-'+kind;
    vector.addSource(id,{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    const paint={'line-color':['get','color'],'line-width':kind==='measured'?1.7:1.9,'line-opacity':['get','lineOpacity']};
    if(kind==='estimated')paint['line-dasharray']=[2,2];
    vector.addLayer({id,type:'line',source:id,layout:{'line-cap':'round','line-join':'round'},paint});
   }
   vector.addSource('nautic-race-course',{type:'geojson',data:raceCourseGeo()});
   vector.addLayer({id:'nautic-race-course',type:'line',source:'nautic-race-course',paint:{'line-color':'#f6ce65','line-width':2,'line-opacity':.8,'line-dasharray':[3,3]}});
   vector.addSource('nautic-route',{type:'geojson',data:routeData()});vector.addLayer({id:'nautic-route',type:'line',source:'nautic-route',paint:{'line-color':'#20bce9','line-width':4}});
   vector.addSource('nautic-accessible',{type:'geojson',data:accessData});
   vector.addLayer({id:'nautic-accessible',type:'line',source:'nautic-accessible',
    paint:{'line-color':['match',['get','status'],'insufficient','#ef4742','compatible','#3be577','#697788'],
     'line-width':['match',['get','status'],'unknown',3,5],
     'line-opacity':['match',['get','status'],'compatible',.65,.85]}});
   vector.addSource('nautic-trip', {type:'geojson', data:tripData()});
   vector.addLayer({id:'nautic-trip-line',type:'line',source:'nautic-trip',
    filter:['==','$type','LineString'],paint:{'line-color':['get','color'],'line-width':4}});
   vector.addLayer({id:'nautic-trip-end',type:'circle',source:'nautic-trip',filter:['all',['==','$type','Point'],['!has','vigilance']],paint:{'circle-radius':6,'circle-color':['get','color'],'circle-stroke-width':2,'circle-stroke-color':'#092f43'}});
   vector.on('click', e => {
    if(e.originalEvent?.target?.closest('.nautic-ais-map-marker'))return;
    if(window.nauticSelectAISPoint?.({lat:e.lngLat.lat,lon:e.lngLat.lng}))return;
    if (!selection || e.originalEvent?.target?.closest('.maplibregl-ctrl')) return;
    selectDestination(e.lngLat);
    e.preventDefault();
   });
   await I.install(vector,()=>generation===request&&!!vector);if(generation!==request||!vector)return;
   const iconScale=I.expression(Number(options.waterwayIconSize)||120);
   vector.addSource('nautic-works',{type:'geojson',data:worksData(),cluster:true,clusterRadius:64,clusterMaxZoom:22,maxzoom:24});
   vector.addLayer({id:'nautic-work-backings',type:'circle',source:'nautic-works',filter:['!', ['has','point_count']],paint:{'circle-radius':4,'circle-color':'#17608c','circle-stroke-color':'white','circle-stroke-width':1}});
   vector.addLayer({id:'nautic-works',type:'symbol',source:'nautic-works',filter:['!', ['has','point_count']],layout:{'icon-image':['get','icon'],'icon-size':iconScale,'icon-allow-overlap':false,'icon-ignore-placement':false,'icon-rotation-alignment':'viewport','icon-pitch-alignment':'viewport'}});
   vector.addLayer({id:'nautic-work-clusters',type:'circle',source:'nautic-works',filter:['has','point_count'],paint:{'circle-radius':12,'circle-color':'#285b7b','circle-stroke-color':'white','circle-stroke-width':2}});
   vector.addLayer({id:'nautic-work-counts',type:'symbol',source:'nautic-works',filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-size':11,'text-allow-overlap':true,'text-rotation-alignment':'viewport'},paint:{'text-color':'white','text-halo-color':'#285b7b','text-halo-width':1}});
   // Signs have their own source, so buildings, POIs and other works cannot swallow them.
   vector.addSource('nautic-signs',{type:'geojson',data:worksData(true),cluster:true,clusterRadius:24,clusterMaxZoom:16,maxzoom:24});
   vector.addLayer({id:'nautic-signs',type:'symbol',source:'nautic-signs',filter:['!', ['has','point_count']],layout:{'icon-image':['get','icon'],'icon-size':iconScale,'icon-allow-overlap':true,'icon-ignore-placement':true,'icon-rotation-alignment':'viewport','icon-pitch-alignment':'viewport'}});
   vector.addLayer({id:'nautic-sign-clusters',type:'circle',source:'nautic-signs',filter:['has','point_count'],paint:{'circle-radius':13,'circle-color':'#2554a1','circle-stroke-color':'white','circle-stroke-width':2}});
   vector.addLayer({id:'nautic-sign-counts',type:'symbol',source:'nautic-signs',filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-size':11,'text-allow-overlap':true,'text-ignore-placement':true,'text-rotation-alignment':'viewport'},paint:{'text-color':'white','text-halo-color':'#2554a1','text-halo-width':1}});
   vector.on('click','nautic-signs',e=>{
    if(e.defaultPrevented||window.nauticAISPointSelection)return;
    const ids=new Set((e.features||[]).map(f=>f.properties.id)),items=mapWorks().filter(p=>ids.has(p.id));
    if(items.length===1)showItem(items[0].id);else if(items.length)showSignList(items);
   });
   vector.on('click','nautic-sign-clusters',async e=>{
    if(e.defaultPrevented||window.nauticAISPointSelection)return;
    try{const leaves=await vector.getSource('nautic-signs').getClusterLeaves(e.features[0].properties.cluster_id,200,0);
     const ids=new Set(leaves.map(f=>f.properties.id));showSignList(mapWorks().filter(p=>ids.has(p.id)));
    }catch(_){showSignList(mapWorks().filter(p=>p.category==='notice'));}
   });
   vector.on('click','nautic-work-backings',e=>{if(window.nauticAISPointSelection)return;if(!e.defaultPrevented&&!vector.queryRenderedFeatures(e.point,{layers:['nautic-signs','nautic-sign-clusters']}).length)showItem(e.features?.[0]?.properties?.id);});
   vector.on('click','nautic-work-clusters',async e=>{
    if(e.defaultPrevented||window.nauticAISPointSelection||vector.queryRenderedFeatures(e.point,{layers:['nautic-signs','nautic-sign-clusters']}).length)return;
    try{const leaves=await vector.getSource('nautic-works').getClusterLeaves(e.features[0].properties.cluster_id,200,0);
     const ids=new Set(leaves.map(f=>f.properties.id));showList(mapWorks().filter(p=>ids.has(p.id)));
    }catch(_){showList(mapWorks());}
   });
   vector.on('click','nautic-works',e=>{if(window.nauticAISPointSelection)return;if(!e.defaultPrevented&&!vector.queryRenderedFeatures(e.point,{layers:['nautic-signs','nautic-sign-clusters']}).length)showItem(e.features?.[0]?.properties?.id);});
   vector.on('click',e=>{
    if(e.originalEvent?.target?.closest('.nautic-ais-map-marker'))return;
    if(e.defaultPrevented||e.originalEvent?.target?.closest('.maplibregl-marker,.maplibregl-ctrl'))return;
    const marker=vector.queryRenderedFeatures(e.point,{layers:['nautic-trip-vigilance']})[0];
    if(marker&&showVigilance(marker.properties))return;
    const layers=['nautic-works','nautic-work-backings','nautic-work-clusters','nautic-signs','nautic-sign-clusters'];
    if(vector.queryRenderedFeatures(e.point,{layers}).length)return;
    const {x,y}=e.point;
    const red=vector.queryRenderedFeatures([[x-7,y-7],[x+7,y+7]],{layers:['nautic-accessible']})
     .find(feature=>feature.properties.status==='insufficient');
    if(red&&showAccessLimit(red.properties.section))return;
    selectWorkPoint(e.lngLat);
   });
   vector.addLayer({id:'nautic-trip-vigilance',type:'symbol',source:'nautic-trip',
    filter:['all',['==','$type','Point'],['has','vigilance']],
    layout:{'icon-image':['concat','nautic-',['get','vigilance']],'icon-size':0.6,
     'icon-allow-overlap':true,'icon-ignore-placement':true,'icon-rotation-alignment':'viewport','icon-pitch-alignment':'viewport'}});
   window.NauticChartLayers?.apply(vector);diagnostic?.end('overlays');const deferredScene=window.nauticStartupChartHidden;
   const attachScene=engine=>{if(local||diagnostic?.isolated('scene'))return;if(playback)return;diagnostic?.begin('scene');window.NauticScene3D?.attach(engine);diagnostic?.end('scene');};
   if(!deferredScene)attachScene(vector);if(window.nauticFlightPriority)isolateFlightLayers(vector,true);if(globeOverviewPending&&options.mapProjection==='globe')showGlobeOverview();sync();window.dispatchEvent(new Event('nauticaisready'));
   // 'load' alone is too early: the visible tiles and our style sources must
   // be settled. Render is a fallback if the animated overlays prevent idle.
   {
    const engine=vector;
    const ready=()=>{
     if(generation!==request||vector!==engine)return;
     if(engine.isStyleLoaded?.()!==true||engine.areTilesLoaded?.()!==true)return;
     if(!local&&tileFailure&&!engine.loaded?.())return;
     renderedBase=true;if(engine.isMoving?.())return;
     // A transient tile error must not poison an otherwise recovered chart.
     startupReady=true;clearTimeout(timeout);engine.off('idle',ready);engine.off('render',ready);diagnostic?.end('chart');window.nauticStartupChartState?.('ready');
     // Terrain, 3D effects and their network requests cannot delay the first complete basemap.
     if(deferredScene)setTimeout(()=>{if(generation===request&&vector===engine)attachScene(engine);},700);
    };
    engine.on('idle',ready);engine.on('render',ready);engine.triggerRepaint();
   }
   if(generation===request){pendingStart=0;pendingChartView=null;if(!chartFlightActive)flushDeferredPalette();}
  }catch(error){if(generation===request){console.warn('Initialisation carte :',error);recover();}}});
  vector.on('error',e=>{if(playback){localNotice.textContent='Archive locale · détail manquant · quitter';}if(!loaded)notice('Chargement vectoriel…');if(e?.tile||e?.sourceId)tileFailure=true;});
  vector.getCanvas().addEventListener('webglcontextlost',e=>{e.preventDefault();if(generation!==request)return;
   if(!local&&window.NauticOfflineMap){const c=vector?.getCenter();const where=c?{center:c,zoom:vector.getZoom(),pitch:vector.getPitch(),bearing:vector.getBearing(),padding:vector.getPadding?.(),preserveCamera:true}:view;
    if(!flightPalettePoint||chartFlightActive){cancelChartFlight();window.nauticRaceChartInterrupted?.();}clearPaletteFrame();chartPack=null;switchTo(where,true);
   }else fallback('Ressources graphiques insuffisantes');
  });
  vector.on('movestart',()=>{if(active&&!mainPostcardSession)tidalMotion(true);});vector.on('moveend',()=>{if(active&&!mainPostcardSession)tidalMotion(false);});
  vector.on('moveend',()=>{if(active&&generation===request&&!chartPack&&!chartFlightActive&&!window.nauticFlightPriority&&vectorPalette!==desiredChartPalette())setTimeout(()=>{if(active&&generation===request&&!chartFlightActive&&!window.nauticFlightPriority&&vectorPalette!==desiredChartPalette())settings(options);},0);});
  vector.on('moveend',viewportWorks);vector.on('moveend',rememberChartView);vector.on('moveend',()=>{if(!mainPostcardSession)window.dispatchEvent(new Event('nautic-weather-map-settled'));});
  vector.on('dragstart',e=>{if((e.originalEvent?.touches?.length||window.nauticMapPointerCount||0)<2)window.nauticMapFreePan=true;});vector.on('move',()=>{window.nauticNorthBearing?.(vector.getBearing());if(!mainPostcardSession&&(!window.nauticFlightPriority||window.nauticOrbitVisible))positionBoat();});
  vector.on('rotate',()=>{if(!chartFlightActive&&window.nauticMapInteracting){userMapRotation=(heading??0)-vector.getBearing();manualRotationUntil=Date.now()+8000;}});
  vector.on('rotateend',e=>{if(!chartFlightActive&&(e.originalEvent||window.nauticMapInteracting)){userMapRotation=(heading??0)-vector.getBearing();manualRotationUntil=Date.now()+8000;}});
  let resumeAfterZoom=false;
  vector.on('zoomstart',e=>{resumeAfterZoom=!!(e.originalEvent||window.nauticMapInteracting)&&!window.nauticMapFreePan;});
  vector.on('zoomend',e=>{window.nauticRecenterZoom?.(vector.getZoom());if(e.originalEvent||window.nauticMapInteracting){if(map)map.setZoom(vector.getZoom());if(resumeAfterZoom)window.nauticResumeMapFollow?.();}resumeAfterZoom=false;});
 }catch(e){if(generation===request){if(!forceLocal&&!vectorLocal&&window.NauticOfflineMap){chartPack=null;switchTo(view,true);}else fallback('Carte vectorielle non disponible');}}}
 const destinationButton = document.createElement('button');
 destinationButton.type = 'button';
 destinationButton.id = 'nauticDestination';
 let destinationInfoDismissed=false;
 const destinationStatus = document.createElement('button');
 destinationStatus.type='button';
 destinationStatus.id = 'nauticDestinationStatus';
 destinationStatus.title='Masquer les informations du trajet';
 const tripProgress=document.createElement('progress');
 tripProgress.id='nauticTripProgress';tripProgress.hidden=true;
 tripProgress.setAttribute('aria-label','Calcul du trajet fluvial en cours');
 const signButton=document.createElement('button');
 signButton.type='button';signButton.id='nauticSignButton';signButton.textContent='Panneaux';
 signButton.hidden=true;
 wrap.append(destinationButton,tripProgress,destinationStatus,signButton);
 const pkReadout=document.createElement('output');pkReadout.id='nauticPkStatus';pkReadout.hidden=true;
 pkReadout.setAttribute('data-no-i18n','');wrap.append(pkReadout);

 const refreshWorks=document.createElement('button');refreshWorks.type='button';refreshWorks.id='nauticRefreshWorks';
 refreshWorks.textContent='↻';refreshWorks.title='586 · Actualiser les ouvrages et panneaux de la zone affichée';
 refreshWorks.style.cssText='position:absolute;z-index:800;left:8px;bottom:48px;min-width:32px;min-height:32px;padding:3px 7px';
 wrap.append(refreshWorks);
 const dataCounter=document.createElement('button');dataCounter.id='nauticDataCounter';dataCounter.type='button';
 dataCounter.textContent='Mémoire locale · comptage…';
 dataCounter.style.cssText='position:absolute;z-index:740;left:8px;bottom:132px;max-width:65%;font-size:10px;padding:4px 7px';
 wrap.append(dataCounter);let storedStats=null;
 function updateDataCounter(){native?.navigationDataStats?.();}
 window.nauticNavigationStats=raw=>{
  try{storedStats=JSON.parse(raw);}catch(_){storedStats=null;}
  dataCounter.textContent=storedStats&&Number.isFinite(storedStats.lots)?
   `Mémoire · ${storedStats.lots} lots · ${storedStats.objects} objets · ${(storedStats.bytes/1048576).toLocaleString('fr-FR',{maximumFractionDigits:1})} Mo`:'Mémoire locale · compteur indisponible';
 };
 dataCounter.onclick=()=>{
  const s=storedStats||{},date=n=>n?new Date(n).toLocaleString('fr-FR'):'aucune';
  modal('Données enregistrées',`<p>${s.lots??'—'} lots · ${s.objects??'—'} objets OSM uniques (ouvrages, panneaux et géométrie des voies d’eau).</p><p>${s.partialLots||0} lots partiels à compléter. Un lot partiel ne garantit pas la couverture de toute sa zone.</p>`+
   `<p>Volume des données : ${((s.bytes||0)/1048576).toLocaleString('fr-FR',{maximumFractionDigits:2})} Mo. Les fichiers et index de la base occupent un peu plus.</p>`+
   (s.importError?'<p>Import local : '+esc(s.importError)+'</p>':'')+
   `<p>Lot le plus ancien : ${date(s.oldest)}<br>Lot le plus récent : ${date(s.newest)}</p>`+
   '<p>Selon disponibilité : noms, types, GPS, géométrie, téléphones, VHF, sites, adresses, dimensions déclarées, horaires et codes de panneaux.</p>'+
   '<p>Les tarifs disponibles sont conservés avec les lots. Les avis VNF sont mémorisés séparément avec leur date de vérification. La météo, les images caméra et le fond de carte ne font pas partie de ce compteur.</p>');
 };
 updateDataCounter();
 refreshWorks.onclick=async()=>{
  if(refreshWorks.disabled)return;
  const c=(active&&vector?vector:map)?.getCenter();if(!c)return;
  selectedWorkPoint={lat:c.lat,lon:c.lng};lastQuery=0;lastWorksCompute=0;
  if(cache)cache={...cache,time:0};
  refreshWorks.disabled=true;refreshWorks.textContent='…';
  try{await updateWorks(true);await updateSigns(true);}
  finally{refreshWorks.disabled=false;refreshWorks.textContent='↻';}
 };

 diagnostic?.vectorMark?.('Interface carte et préparation');
 const tripKey='nautic-last-trip-v1', networkKey='nautic-trip-network-v1';
 const calc=window.NauticTrip, notices=window.NauticNotices;
 const archiveKey='nautic-saved-trips-v1';
 let archive={trips:[],selected:[]}, displayed=[],noticeStatus='';
 try{
  const saved=JSON.parse(native?.readSetting(archiveKey)||localStorage.getItem(archiveKey)||'null');
  if(Array.isArray(saved?.trips))archive={
   trips:saved.trips.filter(item=>typeof item?.name==='string'&&item.trip?.coordinates?.length>1),
   selected:Array.isArray(saved.selected)?saved.selected:[]
  };
 }catch(_){}
 function storeArchive(next){
  try{
   const json=JSON.stringify(next);
   if(native?.writeSetting){if(!native.writeSetting(archiveKey,json))return false;}
   else localStorage.setItem(archiveKey,json);
   archive=next;return true;
  }catch(_){return false;}
 }
 const liveNotices={};
 const noticeMemoryKey='nautic-vnf-notice-memory';
 let noticeVerifiedAt=0,noticeFromMemory=false;
 let noticePending=false,lastNoticeCheck=0,noticeDay=notices.dateInFrance();
 try{
  const memory=JSON.parse(native?.readSetting(noticeMemoryKey)||localStorage.getItem(noticeMemoryKey)||'null');
  if(memory&&Number.isFinite(memory.checkedAt)&&memory.checkedAt>0&&memory.checkedAt<=Date.now()){
   Object.assign(liveNotices,notices.verifyResponse(memory.items));noticeVerifiedAt=memory.checkedAt;
   lastNoticeCheck=memory.checkedAt;noticeFromMemory=true;
  }
 }catch(_){}
 const validPoint=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
 diagnostic?.vectorMark?.('Lecture des archives et avis VNF');
 let routeState=restoreTrip(), selection=null, tripRequest=null, lastSave=0,pendingCityDeparture=null;
 const formatKm=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
 const formatPk=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:3});
 const formatDate=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium'});
 const km=value=>window.NauticUnits?.english()?window.NauticUnits.format(value,'km',1):formatKm.format(value)+' km';

 function restoreTrip(){
  try{
   const saved=JSON.parse(native?.readSetting(tripKey)||localStorage.getItem(tripKey)||'null');
   if(!saved||!validPoint(saved.start)||!validPoint(saved.end)||!Number.isFinite(saved.covered)||saved.covered<0)return null;
   if(saved.trip?.approximate||!Array.isArray(saved.trip?.coordinates)||!saved.trip.coordinates.length||
    !saved.trip.coordinates.every(validPoint)||!Number.isFinite(saved.trip.total)||saved.trip.total<0){
    saved.trip=null;saved.note='Impossible de calculer le trajet fluvial';
   }
   delete saved.via;
   saved.closures=Array.isArray(saved.closures)?saved.closures.filter(c=>c&&((!c.from&&!c.to)||(validPoint(c.from)&&validPoint(c.to)))):saved.closure?[saved.closure]:[];
   delete saved.closure;
   return saved;
  }catch(_){return null;}
 }
 function saveTrip(){
  const json=JSON.stringify(routeState);
  try{localStorage.setItem(tripKey,json);}catch(_){}
  try{native?.writeSetting(tripKey,json);}catch(_){}
  lastSave=Date.now();
 }

 diagnostic?.vectorMark?.('Restauration du trajet');
 const arrivalLimit=5000;
 const fairways=window.NauticEuris?.network(window.NauticEurisRows||[])||[];
 delete window.NauticEurisRows;
 const euris=window.NauticEuris;
 diagnostic?.vectorMark?.('Décodage des voies EuRIS');
 const fairwayCatalog=euris?.catalog(fairways);
 let impactSnapshot=window.NauticEurisSeed||{},impacts=[],impactPending=false,checkedScopes='',impactCheckedAt=0,eurisStatus='';
 const accessible=window.NauticAccessible;
 const france=fairways.filter(section=>section.scope.startsWith('FR'));
 const accessKey='nautic-accessible-waterways';
 let accessProfile={enabled:false,draught:150,air:345,width:430};
 try{
  const saved=JSON.parse(native?.readSetting(accessKey)||localStorage.getItem(accessKey)||'null');
  if(saved&&['draught','air','width'].every(key=>Number.isFinite(saved[key])&&saved[key]>0))accessProfile={enabled:!!saved.enabled,draught:saved.draught,air:saved.air,width:saved.width};
 }catch(_){}
 let accessData={type:'FeatureCollection',features:[]};
 const accessStatus=document.createElement('button');
 accessStatus.type='button';
 accessStatus.id='nauticAccessibleStatus';accessStatus.hidden=true;accessStatus.title='Masquer le bilan des gabarits';
 accessStatus.onclick=()=>{accessStatus.hidden=true;};
 wrap.append(accessStatus);
 const fairwayNames=new Map(france.map(section=>[section.sourceId,section.tags.name]));
 function showAccessLimit(section){
  if(selection||$('dialog').open)return false;
  const limits=accessible.exceeded(window.NauticClearances?.[section],accessProfile);
  if(!limits.length)return false;
  const labels={draught:'Tirant d’eau',air:'Tirant d’air',width:'Largeur'};
  const metres=cm=>(cm/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' m';
  modal('Hors gabarit',
   '<p><strong>'+esc(fairwayNames.get(section)||section)+'</strong><br><small>Section EuRIS '+esc(section)+'</small></p><ul>'+
   limits.map(({key,value,limit})=>{
    const source=window.NauticClearanceSources?.[section]?.[key];
    const origin=source?'Ouvrage associé : '+esc(source[0])+' · '+esc(source[1]):'Limite de la section EuRIS';
    return '<li><strong>'+labels[key]+'</strong> · bateau '+metres(value)+
     ' · limite '+metres(limit)+' · '+(value===limit?'aucune marge':'dépassement de '+metres(value-limit))+
     '<br><small>'+origin+'</small></li>';
   }).join('')+
   '</ul><small>Gabarit de référence EuRIS</small>'+
   (limits.some(item=>window.NauticClearanceSources?.[section]?.[item.key]?.[1]==='FRXXXVE128BRGA100012')
    ?'<p>Pont levant de Frontignan : la VNF indique 0,95 m en position normale et 4,75 m en position haute. Le passage peut nécessiter une levée.</p>':''));

  return true;
 }
 const legacyAccessible=map?L.geoJSON(null,{
  style:feature=>{
   const status=feature.properties.status;
   return {color:status==='insufficient'?'#ef4742':status==='unknown'?'#697788':'#3be577',
    weight:status==='unknown'?3:5,opacity:status==='compatible'?.65:.85,interactive:status==='insufficient'};
  },
  onEachFeature:(feature,layer)=>{
   if(feature.properties.status!=='insufficient')return;
   layer.on('click',event=>{
    if(showAccessLimit(feature.properties.section))L.DomEvent.stopPropagation(event);
   });
  }
 }).addTo(map):null;
 function updateAccessible(){
  const result=accessProfile.enabled
   ?accessible.compatibleSections(france,window.NauticClearances||{},accessProfile)
   :{features:[],unverified:[],insufficient:[]};
  accessStatus.textContent=result.features.length+' tronçons compatibles en France'+
   (result.unverified.length?' · '+result.unverified.length+' à vérifier (gris)':'')+
   (result.insufficient.length?' · '+result.insufficient.length+' hors gabarit (rouge)':'');
  accessStatus.hidden=!accessProfile.enabled;
  accessData={type:'FeatureCollection',features:[...result.unverified,...result.features,...result.insufficient]};
  legacyAccessible?.clearLayers();legacyAccessible?.addData(accessData);
  vector?.getSource('nautic-accessible')?.setData(accessData);
 }
 function saveAccessProfile(){
  const saved=JSON.stringify(accessProfile);
  try{localStorage.setItem(accessKey,saved);}catch(_){}
  try{native?.writeSetting(accessKey,saved);}catch(_){}
 }
 function accessSettings(){
  modal('Voies accessibles','<form id="nauticAccessForm">'+
   '<label class="nautic-access-choice"><input type="checkbox" id="nauticAccessEnabled"> Afficher les voies compatibles en France</label>'+
   '<div class="nautic-access-fields">'+
   '<label>Tirant d’eau (m)<input id="nauticAccessDraught" type="number" min="0.01" max="50" step="0.01" required></label>'+
   '<label>Tirant d’air (m)<input id="nauticAccessAir" type="number" min="0.01" max="50" step="0.01" required></label>'+
   '<label>Largeur (m)<input id="nauticAccessWidth" type="number" min="0.01" max="100" step="0.01" required></label></div>'+
   '<p>Vert : gabarit compatible selon les données disponibles. Gris : gabarit à vérifier. Rouge : touche le tronçon pour consulter ses limites. Les fermetures figurent dans les avis du trajet.</p>'+
   '<button type="submit">Appliquer</button></form>');
  const fields={draught:$('nauticAccessDraught'),air:$('nauticAccessAir'),width:$('nauticAccessWidth')};
  const enabled=$('nauticAccessEnabled');
  enabled.checked=accessProfile.enabled;
  for(const [key,input] of Object.entries(fields))input.value=accessProfile[key]/100;
  $('nauticAccessForm').onsubmit=event=>{
   event.preventDefault();
   accessProfile={enabled:enabled.checked};
   for(const [key,input] of Object.entries(fields))accessProfile[key]=Math.round(input.valueAsNumber*100);
   saveAccessProfile();
   $('dialog').close();updateAccessible();renderTrip();
  };
 }
 diagnostic?.vectorMark?.('Index EuRIS et gabarits');
 const impactCacheKey='nautic-euris-route-impacts';
 const impactMetaKey=impactCacheKey+'-verification';
 let impactVerifiedAt=0,impactFromMemory=false;
 try{
  const snapshot=JSON.parse(native?.readSetting(impactCacheKey)||'null');
  if(euris&&snapshot){
   impactSnapshot=euris.merge(impactSnapshot,snapshot);
   eurisStatus='Derniers avis EuRIS mémorisés';impactFromMemory=true;
   const meta=JSON.parse(native?.readSetting(impactMetaKey)||localStorage.getItem(impactMetaKey)||'null');
   if(meta&&Number.isFinite(meta.checkedAt)&&meta.checkedAt<=Date.now()){
    impactVerifiedAt=meta.checkedAt;impactCheckedAt=meta.checkedAt;checkedScopes=typeof meta.scopes==='string'?meta.scopes:'';
   }
  }
 }catch(_){}
 diagnostic?.vectorMark?.('Lecture des avis EuRIS mémorisés');
 if(euris)impacts=euris.compile(impactSnapshot,fairwayCatalog,calc);
 diagnostic?.vectorMark?.('Calcul des avis EuRIS');
 function routeImpacts(trip){
  return euris?.matching(trip,impacts,fairwayCatalog,calc)||[];
 }
 function verifiedEdges(trip,legacy=applicableNotices(trip)){
  return [...notices.closedEdges(trip,legacy),...routeImpacts(trip)
   .filter(item=>item.active&&item.closure).flatMap(item=>item.indices)];
 }
 function checkRouteImpacts(force=false){
  if(!native?.checkRouteImpacts||impactPending||!fairwayCatalog)return;
  const trips=displayed.length?displayed:[routeState];
  const scopes=[...new Set(trips.flatMap(item=>(item?.trip?.wayIds||[])
   .map(id=>fairwayCatalog.sections.get(id)).filter(id=>/^(FR|BE)/.test(id))))].sort();
  if(!scopes.length)return;
  const key=scopes.join(',');
  if(!force&&key===checkedScopes&&Date.now()-impactCheckedAt<20*60*1000)return;
  checkedScopes=key;impactPending=true;impactCheckedAt=Date.now();
  eurisStatus='Actualisation EuRIS…';
  native.checkRouteImpacts(JSON.stringify(scopes));
 }
 window.nauticRouteImpacts=raw=>{
  impactPending=false;
  try{
   const feed=JSON.parse(raw);
   if(!Array.isArray(feed.scopes))throw Error('EuRIS incomplet');
   impactSnapshot=euris.merge(impactSnapshot,feed);
   impacts=euris.compile(impactSnapshot,fairwayCatalog,calc);
   native?.writeSetting(impactCacheKey,JSON.stringify(impactSnapshot));
   impactVerifiedAt=Date.now();impactFromMemory=false;
   const meta=JSON.stringify({checkedAt:impactVerifiedAt,scopes:Array.isArray(feed.scopes)?[...feed.scopes].sort().join(','):checkedScopes});
   try{native?.writeSetting(impactMetaKey,meta);localStorage.setItem(impactMetaKey,meta);}catch(_){}
   eurisStatus='Avis EuRIS consultés';
  }catch(_){eurisStatus=impacts.length?'EuRIS indisponible · derniers avis mémorisés':'EuRIS indisponible';}
  renderTrip();
  if($('dialog').open&&$('nauticRefreshNotices'))showNavigationNotices();
 };
 function cachedRoute(start,end,exactEnd=false){
  let local;
  try{local=JSON.parse(localStorage.getItem(networkKey)||'null');}catch(_){}
  const bundled=window.NauticLocalWaterways||[], regional=window.NauticRegionalWaterways||[];
  const sources=[
   [fairways,'Réseau embarqué · EuRIS / Rijkswaterstaat'],
   [bundled,'Voie d’eau embarquée · OpenStreetMap'],
   [regional,'Voie d’eau embarquée · OpenStreetMap'],
   [[...(cache?.elements||[]),...workRegions.flatMap(row=>row.elements||[]),...Array.from(localTileEntries.values()).flatMap(row=>row.elements||[]),...(Array.isArray(local)?local:[])],'Réseau en cache']
  ];
  for(const [elements,note] of sources){
   if(!elements.length)continue;
   try{
    const trip=calc.fromNetwork(elements,start,end,exactEnd?150:arrivalLimit,exactEnd);
    if(trip)return {trip,note};
   }catch(_){}
  }
  return null;
 }
 function sectionColor(state){
  return state==='closed'?'#ff4a42':state==='open'?'#42d67a':'#a4b0bc';
 }
 function currentClosures(closures){
  return closures.filter(closure=>!closure.date||closure.date>noticeDay);
 }
 function applicableNotices(trip=routeState?.trip){
  return notices.relevant(trip,liveNotices,noticeDay);
 }
 function checkNavigationNotices(force=false){
  if(window.nauticDataUpdating)return;
  checkRouteImpacts(force);
  const trips=displayed.length?displayed:[routeState];
  if(!native?.checkNavigationNotices||noticePending||(!force&&Date.now()-lastNoticeCheck<20*60*1000)||
    !trips.some(item=>notices.mapped(item?.trip).length))return;
  lastNoticeCheck=Date.now();noticePending=true;noticeStatus='Vérification des avis VNF…';
  native.checkNavigationNotices();
 }
 window.nauticNavigationNotices=raw=>{
  noticePending=false;
  try{
   const items=JSON.parse(raw).items;
   if(!Array.isArray(items))throw Error("réponse invalide");
   const updates=notices.verifyResponse(items);
   Object.assign(liveNotices,updates);
   noticeVerifiedAt=Date.now();noticeFromMemory=false;
   const memory=JSON.stringify({checkedAt:noticeVerifiedAt,items});
   try{native?.writeSetting(noticeMemoryKey,memory);localStorage.setItem(noticeMemoryKey,memory);}catch(_){}
   noticeStatus=Object.keys(updates).length?'Avis VNF consultés':'Aucun avis associé confirmé par EuRIS';
  }catch(_){noticeStatus='EuRIS indisponible · avis connus affichés';}
  renderTrip();
  if($('dialog').open&&$('nauticRefreshNotices'))showNavigationNotices();
 };
 function tripData(){
  const items=displayed.length?displayed:routeState?[routeState]:[];
  const rank={unknown:0,open:1,vigilance:2,closed:3};
  const features=items.flatMap(tripFeatures).sort((a,b)=>rank[a.properties.state]-rank[b.properties.state]);
  return {type:'FeatureCollection',features};
 }
 function tripFeatures(item){
  const {trip,closures,end}=item;
  if(!trip)return [{type:'Feature',properties:{color:'#bdc5d2',state:'unknown'},
   geometry:{type:'Point',coordinates:[end.lon,end.lat]}}];
  const xy=p=>[p.lon,p.lat];
  const limiting=new Set((trip.wayIds||[]).filter(section=>
   accessible.vigilanceLimits(window.NauticClearances?.[section],accessProfile).length));
  const segments=calc.sections(trip,currentClosures(closures),verifiedEdges(trip),item.departure?.offset,limiting);
  const properties=state=>({color:state==='vigilance'?'#ffb020':sectionColor(state),state});
  const features=segments.map(segment=>({type:'Feature',
   properties:properties(segment.vigilance!==undefined&&segment.state!=='closed'?'vigilance':segment.state),
   geometry:{type:'LineString',coordinates:segment.coordinates.map(xy)}}));
  const marker=(section,position,vigilance,objectNumber)=>({
   type:'Feature',properties:{...properties('vigilance'),section,vigilance,objectNumber},
   geometry:{type:'Point',coordinates:xy(position)}
  });
  for(let i=0;i<segments.length;i++){
   const segment=segments[i],section=segment.vigilance;
   if(section===undefined)continue;
   if(segments[i-1]?.vigilance!==section)features.push(marker(section,segment.coordinates[0],'vigilanceStart',581));
   if(segments[i+1]&&segments[i+1].vigilance===undefined)features.push(marker(section,segment.coordinates.at(-1),'vigilanceEnd',582));
  }
  features.push({type:'Feature',properties:properties(segments.at(-1)?.state||'unknown'),
   geometry:{type:'Point',coordinates:xy(trip.coordinates.at(-1))}});
  return features;
 }
 function showVigilance({section,vigilance,objectNumber}){
  if(selection||$('dialog').open)return false;
  const limits=accessible.vigilanceLimits(window.NauticClearances?.[section],accessProfile);
  if(!limits.length)return false;
  const names={draught:'Tirant d’eau',air:'Tirant d’air',width:'Largeur'};
  const metres=cm=>(cm/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' m';
  const label=vigilance==='vigilanceEnd'?'Fin de vigilance de gabarit':'Vigilance de gabarit';
  modal(label,
   '<p><strong>'+esc(fairwayNames.get(section)||section)+'</strong></p><ul>'+
   limits.map(({key,limit,value})=>{
    const gap=limit-value;
    const origin=window.NauticClearanceSources?.[section]?.[key]?.[0];
    const detail=gap<0?'dépassement de '+metres(-gap):gap===0?'aucune marge':metres(gap)+' de marge théorique';
    return '<li>'+names[key]+' · bateau '+metres(value)+' · référence '+metres(limit)+' · '+detail+
     (origin?'<br><small>'+esc(origin)+'</small>':'')+'</li>';
   }).join('')+'</ul><p class="muted">Références EuRIS de la section. Le niveau d’eau et la position des ouvrages peuvent modifier le passage.</p>');
  return true;
 }
 const legacyTrip=map?L.geoJSON(null,{
  style:feature=>({color:feature.properties.color,weight:4,interactive:false}),
  pointToLayer:(feature,position)=>{
   const kind=feature.properties.vigilance;
   if(kind){
    const icon=L.divIcon({className:'nautic-work-marker',html:I.svg(kind),iconSize:[24,24],iconAnchor:[12,12]});
    return L.marker(position,{icon,title:kind==='vigilanceEnd'?'Fin de vigilance de gabarit':'Vigilance de gabarit',
     bubblingMouseEvents:false}).on('click',()=>showVigilance(feature.properties));
   }
   return L.circleMarker(position,{radius:6,color:'#092f43',fillColor:feature.properties.color,fillOpacity:1,interactive:false});
  }
 }).addTo(map):null;
 function renderTrip(){
  const data=tripData();
  legacyTrip?.clearLayers();
  legacyTrip?.addData(data);
  vector?.getSource('nautic-trip')?.setData(data);
  renderTripCounters();
  showDestination(selection?selectionPrompt(selection.type):tripSummary());
  checkNavigationNotices();
 }
 function renderTripCounters(){
  for(const [id,label,value] of [
   ['tripCovered','Distance parcourue',(routeState?.covered||0)/1000],
   ['tripRemaining','Distance restante',routeState?.trip?calc.remaining(routeState.departure?.total??routeState.trip.total,routeState.covered):0]
  ]){
   const element=$(id),text=routeState?.trip&&!routeState.awaitingGps?km(value):'—';
   if(element.textContent===text)continue;
   element.textContent=text;
   element.setAttribute('aria-label',label+' : '+(routeState?.trip?text:'indisponible'));
  }
 }
 function dayAfter(value){
  const day=new Date(value+'T12:00:00Z');
  day.setUTCDate(day.getUTCDate()+1);
  return day.toISOString().slice(0,10);
 }
 const reopeningClock=new Intl.DateTimeFormat('fr-FR',{
  timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'
 });
 function reopeningLabel(value){
  const [date,time]=value.split('T');
  return noticeDate(date)+(time?' à '+time.replace(':',' h '):'');
 }
 function departureText(item){
  const {trip,closures,departure}=item;
  const official=applicableNotices(trip);
  const live=routeImpacts(trip);
  const restrictions=currentClosures(closures).map(closure=>({...closure,date:closure.date||null}));
  for(const notice of official.filter(item=>item.active)){
   restrictions.push({indices:notices.closedEdges(trip,[notice]),date:dayAfter(notice.tentative||notice.end),
    tentative:!!notice.tentative,title:notice.title});
  }
  for(const notice of live.filter(item=>item.active&&item.closure&&item.indices.length)){
   const tentative=notices.tentativeEnd(notice.reference);
   const day=notices.dateInFrance(new Date(notice.end));
   const nearMidnight=notices.dateInFrance(new Date(notice.end+60000))!==day;
   restrictions.push({indices:notice.indices,
    date:tentative&&tentative>day?dayAfter(tentative):nearMidnight?dayAfter(day):
     day+'T'+reopeningClock.format(new Date(notice.end)),
    tentative:!!tentative&&tentative>day,title:notice.title});
  }
  restrictions.push({indices:trip.closedEdges||[],date:null});
  const plan=calc.departurePlan(trip,restrictions,departure?.offset);
  const uncertain=live.some(item=>item.active&&item.closure&&!item.indices.length);
  const stages=plan.progressive?' · Réouvertures successives depuis le départ : '+
    plan.stages.map(stage=>reopeningLabel(stage.date)+(stage.tentative?' (à confirmer)':'')).join(' → '):'';
  if(plan.unknown||uncertain)return 'Départ complet : date inconnue'+stages;
  if(!plan.date)return live.some(item=>item.closure&&!item.active)||official.some(item=>!item.active)?
   'Départ : fermeture annoncée sur le trajet':'Départ : aucune date confirmée';
  const tentative=plan.stages.some(stage=>stage.tentative);
  const main='Départ pour tout le trajet : dès le '+reopeningLabel(plan.date)+(tentative?' · à confirmer':' · selon les avis');
  if(stages)return main+stages;
  if(plan.firstOffset>100)return main+' · Premier blocage à '+km(plan.firstOffset/1000);
  return main;
 }
 function showDestination(message=''){
  destinationButton.textContent=selection?'Annuler le choix':'Destination';
  destinationButton.setAttribute('aria-pressed',String(!!selection));
  wrap.classList.toggle('nautic-select-destination',!!selection);
  destinationStatus.textContent=message;
  if(!selection&&pendingCityDeparture){
   const label=window.NauticCatalog?.uiText('Ville d’arrivée')||'Ville d’arrivée';
   destinationStatus.textContent=label+' · '+pendingCityDeparture.name;
   destinationStatus.title=label;destinationStatus.style.borderLeft='';destinationStatus.hidden=false;tripProgress.hidden=!tripRequest;
   return;
  }
  destinationStatus.title='Masquer les informations du trajet';
  if(!selection){
   for(const item of (displayed.length?displayed:routeState?[routeState]:[])){
    if(!item.trip)continue;
    const line=document.createElement('small');
    line.className='nautic-departure-date';
    line.textContent=(displayed.length&&item.name?item.name+' · ':'')+departureText(item);
    destinationStatus.append(line);
   }
  }
  destinationStatus.hidden=(!selection&&!tripRequest&&!routeState&&!displayed.some(item=>item.trip))||(!selection&&destinationInfoDismissed)||(!message&&!destinationStatus.childElementCount);
  tripProgress.hidden=!tripRequest;
  const blocked=routeState?.trip&&(currentClosures(routeState.closures).length>0||routeState.trip.restricted||
   applicableNotices().some(notice=>notice.active)||
   routeImpacts(routeState.trip).some(item=>item.active&&item.closure&&item.indices.length));
  destinationStatus.style.borderLeft=routeState?.trip?'3px solid '+sectionColor(blocked?'closed':'unknown'):'';
 }
 function tripSummary(){
  if(displayed.length)return [displayed.length+' trajets affichés',
   eurisStatus||(displayed.some(item=>notices.mapped(item.trip).length)?noticeStatus:'État VNF inconnu')].filter(Boolean).join(' · ');
  if(!routeState)return '';
  const {trip,closures,note}=routeState;
  if(!trip)return tripRequest?'Calcul du trajet fluvial…':note||'Impossible de calculer le trajet fluvial';
  const distance=(trip.estimated||routeState.departure?.offset>0?'≈ ':'')+km(routeState.departure?.total??trip.total);
  const parts=[];
  const activeClosures=currentClosures(closures);
  if(activeClosures.length){
   parts.push(activeClosures.length===1?'Un tronçon fermé':activeClosures.length+' tronçons fermés');
   const dates=[...new Set(activeClosures.map(closureDate))];
   parts.push(dates.length===1?dates[0]:'Dates dans Destination');
  }
  if(trip.restricted)parts.push(trip.closedEdges?'Restriction OpenStreetMap':'Restriction à localiser');
  const verified=applicableNotices();
  if(verified.length){
   const dates=[...new Set(verified.map(notice=>notice.active?'Fermeture VNF en cours':'Fermeture VNF dès le '+noticeDate(notice.start)))];
   parts.push(...dates);
  }
  const incoming=routeImpacts(trip);
  if(incoming.some(item=>item.closure&&item.active&&item.indices.length))parts.push('Fermeture EuRIS localisée');
  else if(incoming.some(item=>item.closure&&item.active))parts.push('Avis à localiser · voir Destination');
  if(calc.sections(trip,activeClosures,verifiedEdges(trip,verified)).some(part=>part.state==='unknown'))parts.push('Gris · état inconnu');
  if(routeState.awaitingGps)parts.push(routeState.gpsMessage||'Départ en attente du GPS');
  if(note)parts.push(note);
  if(trip.arrivalOffset>150)parts.push('Arrivée sur l’eau à '+km(trip.arrivalOffset/1000)+' du point choisi');
  else if(routeState.exactEnd&&trip.arrivalOffset>10)parts.push('Arrivée à '+Math.round(trip.arrivalOffset)+' m du point choisi');
  if(trip.pk!=null)parts.push('Arrivée PK '+formatPk.format(trip.pk));
  if(!routeState.awaitingGps)parts.push(distance);
  return parts.join(' · ');
 }
 function noticeDate(value){
  return formatDate.format(new Date(value+'T12:00:00'));
 }
 function showNavigationNotices(){
  const online=displayed.length?displayed.flatMap(item=>routeImpacts(item.trip)):routeImpacts(routeState?.trip);
  const uniqueOnline=[...new Map(online.map(item=>[item.reference+' '+item.title,item])).values()];
  const onlineEntries=uniqueOnline.map(item=>'<li>'+esc(item.title)+' · '+esc(item.reference)+' · '+
   (item.closure?(item.active?'Fermeture en cours':'Fermeture annoncée'):'Avis de navigation')+
   ' · du '+formatDate.format(item.start)+' au '+formatDate.format(item.end)+
   (item.indices.length?'':' · tronçon exact à vérifier')+'</li>').join('');
  const relevant=displayed.length?displayed.flatMap(item=>applicableNotices(item.trip)):applicableNotices();
  const entries=[...new Map(relevant.map(item=>[item.number,item])).values()].map(notice=>'<p><strong>'+notice.title+'</strong><br>'+notice.reference+' · '+
   (notice.active?'Fermeture en cours':'Fermeture annoncée')+' du '+noticeDate(notice.start)+' au '+
   noticeDate(notice.end)+' inclus.<br>'+
   (notice.tentative&&notice.tentative>notice.end?'Prolongation probable jusqu’au '+noticeDate(notice.tentative)+' · à confirmer.<br>':'')+
   (notice.live?(noticeFromMemory?'Avis EuRIS mémorisé':'Vérifié via EuRIS'):'Avis embarqué')+'</p>').join('');
  const dates=[...new Map(relevant.map(item=>[item.number,item])).values()].map(item=>({
   date:item.end,title:item.title,detail:'Fin de fermeture annoncée le '+noticeDate(item.end)+' inclus'+
    (item.tentative&&item.tentative>item.end?' · prolongation probable jusqu’au '+noticeDate(item.tentative):'')
  }));
  for(const item of uniqueOnline){
   if(item.closure&&item.indices.length)dates.push({date:notices.dateInFrance(new Date(item.end)),
    title:item.title,detail:'Fin de fermeture annoncée le '+formatDate.format(item.end)});
  }
  for(const item of (displayed.length?displayed:routeState?[routeState]:[])){
   item.closures.forEach((closure,index)=>{
    if(closure.date>noticeDay)dates.push({date:closure.date,
     title:(item.name?item.name+' · ':'')+(closure.from?'Tronçon '+(index+1):'Parcours entier'),
     detail:closureDate(closure)});
   });
  }
  dates.sort((a,b)=>a.date.localeCompare(b.date));
  const reopenings=dates.length?'<h3>Réouvertures annoncées</h3><ul>'+
   dates.map(item=>'<li>'+esc(item.title)+' · '+esc(item.detail)+'</li>').join('')+'</ul>':'';
  const checkedDate=n=>n?new Date(n).toLocaleString('fr-FR'):'date inconnue';
  modal('Avis de navigation',
   '<p>Vérification des avis VNF : '+checkedDate(noticeVerifiedAt)+'<br>Vérification EuRIS du parcours : '+checkedDate(impactVerifiedAt)+
   '. Les informations mémorisées peuvent avoir changé.</p><p class="muted">'+esc(noticeStatus)+' · '+esc(eurisStatus)+'</p><button type="button" id="nauticRefreshNotices">↻ Rafraîchir les avis</button>'+reopenings+
   (onlineEntries?'<h3>Avis EuRIS sur le parcours</h3><ul>'+onlineEntries+'</ul>':'')+entries+
   (!onlineEntries&&!entries?'<p>Aucun avis VNF associé aux tronçons de ce trajet.</p>':'')+
   '<p>Vert · navigation indiquée sur la carte. Gris · état inconnu. Rouge · fermeture ou restriction en cours. Orange · vigilance de gabarit.</p>'+
   '<p>Actualisation automatique des avis associés aux tronçons répertoriés.</p>'+
   '<p><a href="https://avisbat.vnf.fr/">Consulter les avis officiels VNF</a></p>'+
   '<small>API/Service Notices to Skippers incorporated from EuRIS (eurisportal.eu). '+
   'Réseau adapté du jeu de données de Baart et Turpijn, <a href="https://doi.org/10.5281/zenodo.20793663">CC BY 4.0</a>. '+
   'Data provided by EuRIS (www.eurisportal.eu) and Rijkswaterstaat.</small>');
  $('nauticRefreshNotices').disabled=impactPending||noticePending;
  if(impactPending||noticePending)$('nauticRefreshNotices').textContent='Vérification en cours…';
  $('nauticRefreshNotices').onclick=()=>{
   if(window.nauticDataUpdating){$('nauticRefreshNotices').textContent='Mise à jour locale en cours · réessayer ensuite';return;}
   checkNavigationNotices(true);$('nauticRefreshNotices').textContent=impactPending||noticePending?'Vérification en cours…':'Aucune source interrogeable pour ce trajet';$('nauticRefreshNotices').disabled=impactPending||noticePending;
  };
 }
 function showTripBottlenecks(){
  const items=displayed.length?displayed:routeState?.trip?[routeState]:[];
  const metres=cm=>(cm/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' m';
  const labels={draught:'Tirant d’eau maximal',air:'Hauteur libre'};
  const content=items.map(item=>{
   const minima=accessible.routeBottlenecks(item.trip,window.NauticClearances||{},W.distance,item.departure?.offset);
   const rows=Object.entries(minima).map(([dimension,{minimum,unknown}])=>{
    let detail='Minimum indisponible';
    if(minimum){
     const gap=minimum.limit-accessProfile[dimension];
     const location=fairwayNames.get(minimum.section)||minimum.section;
     const source=window.NauticClearanceSources?.[minimum.section]?.[dimension]?.[0];
     const difference=gap===0?'aucune marge à la valeur de référence':
      (gap>0?metres(gap)+' de marge théorique':'limite inférieure de '+metres(-gap));
     detail=metres(minimum.limit)+' · bateau '+metres(accessProfile[dimension])+' · '+difference+
      '<br>'+esc(location)+(source?' · '+esc(source):'')+' · à environ '+km(minimum.offset/1000)+' du départ';
    }
    return '<li><strong>'+labels[dimension]+'</strong><br>'+detail+
     (unknown?'<br><small>'+unknown+' tronçons sans valeur · minimum réel du trajet non établi</small>':'')+'</li>';
   }).join('');
   return (item.name?'<h3>'+esc(item.name)+'</h3>':'')+'<ul>'+rows+'</ul>';
  }).join('');
  modal('Points de gabarit limitants',content+
   '<p class="muted">Valeurs de référence EuRIS. Le niveau d’eau, la passe sous une voûte et la position d’un pont mobile peuvent modifier la marge.</p>');
 }
 function closureDate(closure){
  const date=closure.date?new Date(closure.date+'T12:00:00'):null;
  return date&&Number.isFinite(+date)?'Réouverture prévue '+formatDate.format(date):'Réouverture inconnue';
 }
 function selectionPrompt(type){
  if(type==='landStart')return 'Touche le départ sur la route ou le chemin';
  if(type==='roadEnd'||type==='footEnd')return 'Touche la destination terrestre';
  if(type==='start'||type==='startToCity'||type==='pointStart')return 'Touche le point de départ';
  if(type==='closureStart')return 'Touche le début du tronçon fermé sur le tracé';
  if(type==='closureEnd')return 'Touche la fin du tronçon fermé sur le tracé';
  return 'Touche la destination sur la voie d’eau';
 }
 function choose(type,start=null){
  selection={type,start};
  showDestination(selectionPrompt(type));
 }

 destinationButton.onclick=()=>{
  if(selection){selection=null;showDestination(tripSummary());return;}
  if(pendingCityDeparture){pendingCityDeparture=null;showDestination(tripSummary());}

  modal('Destination',
   '<div class="destination-menu"><h3>Navigation fluviale</h3><button type="button" id="tripChange">Itinéraire fluvial</button> <button type="button" id="tripChooseStart">Choisir le départ sur la carte</button> '+
   (selectedMapPoint?'<button type="button" id="tripSelectedPoint">Itinéraire vers le dernier point touché</button> ':'')+
   '<button type="button" id="tripCity">Rechercher une ville</button> '+
   '<h3>Trajets et voies</h3><button type="button" id="tripArchive">Trajets enregistrés</button> '+
   (displayed.length||routeState?.trip?'<button type="button" id="tripBottlenecks">Points de gabarit limitants</button> ':'')+
   '<button type="button" id="tripAccessible">Voies accessibles</button> '+
   (accessProfile.enabled?'<button type="button" id="tripClearAccessible">Effacer les tracés verts</button> ':'')+
   (displayed.length?'<button type="button" id="tripHideGroup">Masquer les trajets sélectionnés</button> '+
    '<button type="button" id="tripGroupNotices">Avis de navigation</button> ':'')+
   (routeState?
    '<h3>Trajet en cours</h3><button type="button" id="tripFit">Voir le parcours</button> '+
    (!routeState.trip?'<button type="button" id="tripRetry">Relancer le calcul</button> ':
     '<button type="button" id="tripNotices">Avis de navigation</button> '+
     '<button type="button" id="tripSave">Mémoriser ce trajet</button> '+
     '<button type="button" id="tripClosure">Signaler un tronçon fermé</button> ')+
    routeState.closures.map((closure,i)=>'<button type="button" data-trip-closure="'+i+'">'+
     (closure.from?'Tronçon '+(i+1):'Parcours entier')+' · '+closureDate(closure)+'</button> ').join('')+
    '<button type="button" id="tripClear">Effacer le trajet</button>':'')+
   '<h3>Déplacements terrestres</h3><button type="button" id="tripRoad">Itinéraire routier</button> <button type="button" id="tripFoot">Itinéraire à pied</button></div>');
  if($('tripBottlenecks'))$('tripBottlenecks').onclick=()=>{$('dialog').close();showTripBottlenecks();};
  $('tripAccessible').onclick=()=>{$('dialog').close();accessSettings();};
  if($('tripClearAccessible'))$('tripClearAccessible').onclick=()=>{
   accessProfile.enabled=false;
   saveAccessProfile();
   $('dialog').close();updateAccessible();
  };
  $('tripCity').onclick=()=>{$('dialog').close();searchCity();};
  $('tripArchive').onclick=()=>{$('dialog').close();showArchive();};
  if($('tripHideGroup'))$('tripHideGroup').onclick=()=>{$('dialog').close();displayed=[];renderTrip();};
  if($('tripGroupNotices'))$('tripGroupNotices').onclick=()=>{$('dialog').close();showNavigationNotices();};
  if($('tripFit'))$('tripFit').onclick=()=>{$('dialog').close();displayed=[];renderTrip();fitTrip();};
  if($('tripSave'))$('tripSave').onclick=()=>{$('dialog').close();saveToArchive();};
  $('tripChange').onclick=()=>{$('dialog').close();choose('end');};
  $('tripRoad').onclick=()=>{$('dialog').close();choose('roadEnd');};
  $('tripFoot').onclick=()=>{$('dialog').close();choose('footEnd');};
  if($('tripSelectedPoint'))$('tripSelectedPoint').onclick=()=>{$('dialog').close();routeToPoint(selectedMapPoint);};
  if($('tripChooseStart'))$('tripChooseStart').onclick=()=>{$('dialog').close();displayed=[];renderTrip();choose('start');};
  if($('tripRetry'))$('tripRetry').onclick=()=>{$('dialog').close();calculateTrip(routeState.start,routeState.end,true,!!routeState.exactEnd);};
  if($('tripNotices'))$('tripNotices').onclick=()=>{$('dialog').close();showNavigationNotices();};
  if($('tripClosure'))$('tripClosure').onclick=()=>{$('dialog').close();displayed=[];renderTrip();choose('closureStart');};
  $('dialog').querySelectorAll('[data-trip-closure]').forEach(button=>{
   button.onclick=()=>editClosure(routeState.closures[Number(button.dataset.tripClosure)],Number(button.dataset.tripClosure));
  });
  if($('tripClear'))$('tripClear').onclick=()=>{
   $('dialog').close();
   tripRequest=null;
   routeState=null;saveTrip();renderTrip();
  };
 };
 destinationStatus.onclick=()=>{if(pendingCityDeparture&&!selection){searchCity(pendingCityDeparture);return;}destinationInfoDismissed=true;destinationStatus.hidden=true;};
 function fitTrip(){
  fitPoints(tripFeatures(routeState).flatMap(feature=>feature.geometry.type==='LineString'?
   feature.geometry.coordinates.map(([lon,lat])=>({lat,lon})):[]).concat(routeState.end));
 }
 function fitPoints(points){
  window.nauticMapFreePan=true;
  if(active&&vector){
   const bounds=new maplibregl.LngLatBounds();
   for(const point of points)bounds.extend([point.lon,point.lat]);
   vector.fitBounds(bounds,{padding:32,maxZoom:16,duration:0});
  }else if(map){
   map.fitBounds(points.map(p=>[p.lat,p.lon]),{padding:[24,24],maxZoom:16,animate:false});
  }
 }
 // Start at a useful local scale (roughly 200 m on a phone), not a 10 km view.
 window.nauticFitShopsArea=(origin,radius=650)=>{
  const engine=navigationMapEngine(options.mapEngine);
  if(!validPoint(origin)||Math.abs(origin.lat)>=85||engine==='none'||(engine==='vector'?(!active||!vector):!map))return false;
  const dy=radius/111195,dx=dy/Math.max(.01,Math.cos(origin.lat*Math.PI/180));
  window.nauticEndMapInteraction?.();vector?.stop?.();map?.stop?.();
  window.nauticShopsAreaView?.(true);
  fitPoints([{lat:origin.lat-dy,lon:origin.lon-dx},{lat:origin.lat+dy,lon:origin.lon+dx}]);
  return true;
 };
 window.nauticFitShopRoutes=(origin,targets,routes)=>{
  if(!validPoint(origin)||(!active||!vector)&&!map)return false;
  const points=[origin,...targets,...routes.flatMap(route=>[route.segments[0].a,...route.segments.map(seg=>seg.b)])].filter(validPoint);
  if(points.length<2)return false;
  const project=window.nauticMapPOIProject,width=wrap.clientWidth,height=wrap.clientHeight;
  const allVisible=width>0&&height>0&&typeof project==='function'&&points.every(p=>{const q=project(p);return q&&q.x>=45&&q.x<=width-45&&q.y>=45&&q.y<=height-45;});
  if(!allVisible){window.nauticShopsAreaView?.(true);fitPoints(points);}
  return true;
 };
 // Cover the actual visible corners, including the long diagonal in portrait.
 window.nauticShopViewportRadius=origin=>{
  if(!validPoint(origin)||!wrap.clientWidth||!wrap.clientHeight)return null;
  try{
   const unproject=active&&vector?p=>vector.unproject(p):map?p=>map.containerPointToLatLng(p):null;
   if(!unproject)return null;
   const width=wrap.clientWidth,height=wrap.clientHeight;
   const distances=[[0,0],[width,0],[0,height],[width,height]].map(p=>{
    const point=unproject(p);return W.distance(origin,{lat:point.lat,lon:point.lng});
   });
   return distances.every(Number.isFinite)?Math.max(...distances):null;
  }catch(_){return null;}
 };
 function saveToArchive(){
  const item=routeState;
  if(!item?.trip||item.trip.coordinates.length<2)return;
  modal('Mémoriser le trajet','<form id="saveRouteForm"><label>Nom <input id="savedRouteName" required maxlength="100"></label> '+
   '<button type="submit">Enregistrer</button><p id="saveRouteError" role="status"></p></form>');
  $('savedRouteName').value=archive.trips.find(saved=>saved.id===item.savedId)?.name||'Trajet '+(archive.trips.length+1);
  $('saveRouteForm').onsubmit=event=>{
   event.preventDefault();
   const name=$('savedRouteName').value.trim();
   if(!name)return;
   const id=item.savedId||String(Date.now());
   const saved={id,name,start:item.start,end:item.end,trip:item.trip,closures:item.closures,exactEnd:!!item.exactEnd};
   if(!storeArchive({...archive,trips:[...archive.trips.filter(other=>other.id!==id),saved]})){
    $('saveRouteError').textContent='Impossible d’enregistrer le trajet';return;
   }
   item.savedId=id;saveTrip();$('dialog').close();showArchive();
  };
 }
 function currentDeparture(){
  return latest&&Date.now()-latest.t<30000&&latest.acc<=35?latest:null;
 }
 function attachDeparture(){
  if(!routeState?.awaitingGps)return false;
  const gps=currentDeparture();
  const departure=gps&&calc.resume(routeState.trip,gps);
  if(!departure){
   const message=gps?'GPS hors du tracé enregistré · rejoins la voie d’eau':'Départ en attente du GPS';
   if(routeState.gpsMessage===message)return false;
   routeState.gpsMessage=message;return true;
  }
  routeState.awaitingGps=false;
  routeState.departure={...departure,gps:{lat:gps.lat,lon:gps.lon}};
  routeState.covered=0;saveTrip();return true;
 }
 function reopenTrip(saved){
  destinationInfoDismissed=false;
  tripRequest=null;selection=null;displayed=[];
  routeState={...saved,closures:[...saved.closures],savedId:saved.id,covered:0,awaitingGps:true};
  attachDeparture();saveTrip();checkNavigationNotices(true);renderTrip();fitTrip();
 }
 window.nauticPostcardRoutes=()=>({trips:archive.trips,selected:archive.selected});
 window.nauticOpenSavedRoutes=()=>showArchive();
 function showArchive(){
  modal('Trajets enregistrés','<div id="savedRoutesList"></div><p id="savedRoutesStatus" role="status"></p>'+
   (archive.trips.length?'<div class="saved-route-footer"><button type="button" id="showSavedRoutes">Afficher les trajets cochés</button></div>':'')+'<button type="button" id="tripPostcard">Carte postale</button>');
  const list=$('savedRoutesList'), checked=new Set(archive.selected);
  if(!archive.trips.length)list.textContent='Aucun trajet enregistré.';
  for(const item of archive.trips){
   const row=document.createElement('div'), label=document.createElement('label'), check=document.createElement('input');
   const details=document.createElement('span'),name=document.createElement('strong'),distance=document.createElement('small');
   const actions=document.createElement('div');
   row.className='saved-route';label.className='saved-route-choice';actions.className='saved-route-actions';
   const open=document.createElement('button'), remove=document.createElement('button');
   check.type='checkbox';check.checked=checked.has(item.id);
   check.onchange=()=>{
    if(check.checked)checked.add(item.id);else checked.delete(item.id);
   };
   name.textContent=item.name;distance.textContent=km(item.trip.total);
   details.append(name,distance);label.append(check,details);
   open.type='button';open.textContent='Rouvrir';
   open.onclick=()=>{$('dialog').close();reopenTrip(item);};
   remove.type='button';remove.textContent='Supprimer';
   remove.onclick=()=>{
    if(!window.confirm('Supprimer le trajet « '+item.name+' » ?'))return;
    const selected=[...checked].filter(id=>id!==item.id);
    if(!storeArchive({trips:archive.trips.filter(other=>other.id!==item.id),selected})){
     $('savedRoutesStatus').textContent='Impossible de supprimer le trajet';return;
    }
    displayed=displayed.filter(other=>other.id!==item.id);renderTrip();
    $('dialog').close();showArchive();
   };
   actions.append(open,remove);row.append(label,actions);list.append(row);
  }
  $('tripPostcard').onclick=()=>window.NauticPostcard?.open('destination',[...checked][0]);
  if($('showSavedRoutes'))$('showSavedRoutes').onclick=()=>{
   const items=archive.trips.filter(item=>checked.has(item.id));
   if(!items.length){$('savedRoutesStatus').textContent='Coche au moins un trajet.';return;}
   if(!storeArchive({...archive,selected:[...checked]})){
    $('savedRoutesStatus').textContent='Impossible de mémoriser la sélection';return;
   }
   destinationInfoDismissed=false;
   displayed=items;selection=null;$('dialog').close();
   checkNavigationNotices(true);renderTrip();fitPoints(items.flatMap(item=>item.trip.coordinates));
  };
 }
 let cityRequest=0,cityDeparture=null;
 function searchCity(departure=null){
  cityDeparture=departure;pendingCityDeparture=departure;cityRequest++;
  showDestination(tripSummary());
  modal('Rechercher une ville','<form id="cityForm"><label>Commune française <input id="cityName" required minlength="2" maxlength="100" type="search"></label> '+
   '<button type="submit">Rechercher</button></form><p id="cityDepartureLabel"></p><p id="cityStatus" role="status"></p><div id="cityResults"></div>');
  const departureLabel=$('cityDepartureLabel');departureLabel.replaceChildren();
  const label=document.createElement('span');label.textContent=departure?'Ville de départ':'Départ GPS par défaut';departureLabel.append(label);
  if(departure)departureLabel.append(' : '+departure.name);
  $('cityForm').onsubmit=event=>{
   event.preventDefault();
   const name=$('cityName').value.trim();
   if(name.length<2)return;
   const request=++cityRequest;
   $('cityResults').replaceChildren();
   $('cityStatus').textContent='Recherche en cours…';
   if(native?.searchMapCity)native.searchMapCity(name,request);
   else $('cityStatus').textContent='Recherche indisponible sur cet appareil';
  };
 }
 window.nauticCitySearchResult=raw=>{
  const data=JSON.parse(raw), target=$('cityResults');
  if(data.request!==cityRequest||!target||!$('dialog').open)return;
  let count=0;
  for(const city of data.cities||[]){
   const [lon,lat]=(city?.mairie||city?.centre)?.coordinates||[];
   if(!validPoint({lat,lon})||typeof city.nom!=='string')continue;
   const result=document.createElement('button');
   result.type='button';result.textContent=city.nom+' ('+city.codeDepartement+')';
   const focusCity=()=>{
    $('dialog').close();window.nauticMapFreePan=true;
    if(map){map.setView([lat,lon],13,{animate:false});rotateMap();}
    if(active&&vector)vector.jumpTo({center:[lon,lat],zoom:13,padding:{top:0,bottom:0,left:0,right:0}});
   };
   result.onclick=focusCity;
   const plan=document.createElement('button');
   plan.type='button';plan.textContent='Tracer vers '+city.nom;
   plan.onclick=()=>{
    $('dialog').close();
    const gps=cityDeparture||currentDeparture()||stableFix;pendingCityDeparture=null;
    if(gps){selection=null;calculateTrip({lat:gps.lat,lon:gps.lon},{lat,lon});}
    else choose('startToCity',{lat,lon});
   };
   const row=document.createElement('p');row.className='city-result-row';
   row.append(result,' ',plan);if(!cityDeparture){const start=document.createElement('button');start.type='button';start.textContent='Choisir comme départ';start.onclick=()=>{cityRequest++;pendingCityDeparture={lat,lon,name:city.nom};focusCity();showDestination(tripSummary());};row.append(' ',start);}target.append(row);count++;
  }
  const localLabel=window.NauticCatalog?.uiText?.('La Poste · centres indicatifs')||'La Poste · centres indicatifs';
  $('cityStatus').textContent=data.failed?'Recherche de ville indisponible':data.local?(count?'':(window.NauticCatalog?.uiText?.('Aucune commune trouvée')||'Aucune commune trouvée')+' · ')+localLabel+(data.catalogDate?' · '+data.catalogDate:''):count?'':'Aucune commune trouvée';
 };
 function editClosure(closure,index=null){
  modal('Fermeture du tronçon','<p>Reporte la date annoncée dans l’avis de navigation si elle est connue.</p>'+
   '<p><a href="https://avisbat.vnf.fr/" target="_blank" rel="noopener">Consulter Avisbat (VNF)</a></p>'+
   '<label>Réouverture prévue <input id="tripReopenDate" type="date"></label> '+
   '<button type="button" id="tripSaveClosure">Enregistrer la fermeture</button> '+
   (index===null?'':'<button type="button" id="tripClearClosure">Retirer cette fermeture</button>'));
  $('tripReopenDate').value=closure.date||'';
  $('tripSaveClosure').onclick=()=>{
   const saved={...closure,date:$('tripReopenDate').value};
   if(index===null)routeState.closures.push(saved);
   else routeState.closures[index]=saved;
   $('dialog').close();saveTrip();renderTrip();
  };
  if($('tripClearClosure'))$('tripClearClosure').onclick=()=>{
   routeState.closures.splice(index,1);$('dialog').close();saveTrip();renderTrip();
  };
 }

 async function selectDestination(position){
  const next=selection;
  if(!next)return;
  selection=null;
  const chosen={lat:position.lat,lon:position.lng};
  if(next.type==='roadEnd'||next.type==='footEnd'){showDestination(tripSummary());return window.nauticLandRoute?.open(chosen,next.type==='roadEnd'?'car':'foot');}
  if(next.type==='landStart'){showDestination(tripSummary());return window.nauticLandRoute?.start(next.start,chosen);}
  if(next.type==='start'){choose('end',chosen);return;}
  if(next.type==='startToCity')return calculateTrip(chosen,next.start);
  if(next.type==='pointStart')return calculateTrip(chosen,next.start,false,true);
  if(next.type==='closureStart'||next.type==='closureEnd'){
   const coordinates=routeState.trip.coordinates;
   const hit=calc.locate(coordinates,chosen);
   if(!hit||hit.distance>300){
    selection=next;showDestination('Point trop éloigné du tracé · '+selectionPrompt(next.type));return;
   }
   if(next.type==='closureStart'){choose('closureEnd',hit.point);return;}
   const start=calc.locate(coordinates,next.start);
   if(!start||Math.abs(hit.offset-start.offset)<1){
    selection=next;showDestination('Choisis une fin distincte sur le tracé');return;
   }
   showDestination(tripSummary());
   editClosure({from:start.point,to:hit.point,date:''});return;
  }
  return routeToPoint(chosen,next.start);
 }

 window.nauticSelectLandDeparture=item=>choose('landStart',item);
 function routeToPoint(chosen,start=null){
  if(!validPoint(chosen))return;
  const departure=start||currentDeparture()||stableFix;
  if(!departure){choose('pointStart',chosen);return;}
  return calculateTrip({lat:departure.lat,lon:departure.lon},chosen,false,true);
 }

 function calculateTrip(start,end,keepExisting=false,exactEnd=false){
  pendingCityDeparture=null;destinationInfoDismissed=false;
  if(accessProfile.enabled)accessStatus.hidden=false;
  displayed=[];
  const request={previousRoute:tripRequest?.previousRoute??(routeState?.trip?routeState:null)};
  tripRequest=request;
  if(!keepExisting)routeState={start,end,trip:null,closures:[],covered:0,exactEnd};
  renderTrip();
  setTimeout(()=>{
   if(tripRequest!==request)return;
   const cached=cachedRoute(start,end,exactEnd);
   if(cached)Object.assign(routeState,cached);
   else if(!routeState.trip)routeState.note=exactEnd?'Aucun trajet fluvial connu vers ce point. Choisis un point sur une voie d’eau cartographiée.':'Aucune liaison trouvée dans le réseau fluvial embarqué';
   tripRequest=null;
   saveTrip();renderTrip();
   if(exactEnd&&routeState.trip&&!request.keepNavigationView)fitTrip();
  },0);
 }

 // The archive uses a confirmed real fix close to an explicitly saved active route.
 window.nauticSounderRouteContext=()=>{
  const gps=currentDeparture(),trip=routeState?.trip,id=routeState?.savedId;
  if(!id||!gps||!trip||routeState.awaitingGps||window.nauticLandRoute?.active?.())return null;
  const saved=archive.trips.find(item=>item.id===id);if(!saved)return null;
  const hit=calc.locate(trip.coordinates,gps);if(!hit||hit.distance>100)return null;
  return {id,name:saved.name,offset:hit.offset,gps:{lat:gps.lat,lon:gps.lon,t:gps.t},pk:window.nauticSounderPk?.(gps)??null};
 };
 window.nauticTripGpsLeg=metres=>{
  if(!routeState?.trip||routeState.awaitingGps)return;
  routeState.covered+=metres;
  renderTripCounters();
  if(Date.now()-lastSave>15000)saveTrip();
 };
 window.addEventListener('pagehide',()=>{if(routeState)saveTrip()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&routeState)saveTrip()});
 diagnostic?.vectorMark?.('Préparation des fonctions trajet');
 renderTrip();
 updateAccessible();
 diagnostic?.vectorMark?.('Rendu du trajet et gabarits');
 function routeData(){return {type:'FeatureCollection',features:points.length>1?[{type:'Feature',geometry:{type:'LineString',coordinates:points.map(p=>[p.lon,p.lat])},properties:{}}]:[]};}
 const pendingSignIcons=new WeakMap();
 function signIconCode(item){
  return item.category==='notice'&&item.notice.find(code=>Object.hasOwn(window.NauticSignImages||{},code));
 }
 function prepareVectorSignIcon(engine,code,id){
  if(!engine)return;
  let attempted=pendingSignIcons.get(engine);
  if(!attempted){attempted=new Set();pendingSignIcons.set(engine,attempted);}
  if(attempted.has(code))return;
  attempted.add(code);
  const image=new Image();
  image.crossOrigin='anonymous';
  image.onload=()=>{
   if(vector!==engine||!engine.getSource('nautic-signs'))return;
   try{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=80;
    const context=canvas.getContext('2d');
    const scale=76/Math.max(image.naturalWidth,image.naturalHeight);
    const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
    context.drawImage(image,(80-w)/2,(80-h)/2,w,h);
    engine.addImage(id,context.getImageData(0,0,80,80),{pixelRatio:2});
    engine.getSource('nautic-signs').setData(worksData(true));
   }catch(_){/* Keep the generic marker if the image cannot be read. */}
  };
  image.src=window.NauticSignImages[code];
 }
 function worksData(signOnly=false){
  return {type:'FeatureCollection',features:mapWorks().filter(p=>(p.category==='notice')===signOnly).map(p=>{
   const category=p.category||W.categoryOf(p.type),code=signIconCode(p);
   let icon='nautic-'+(p.officialApproach?'noticeApprox':category);
   if(code){
    const id='nautic-cevni-'+code;
    if(vector?.hasImage(id))icon=id;
    else prepareVectorSignIcon(vector,code,id);
   }
   return {type:'Feature',geometry:{type:'Point',coordinates:[p.lon,p.lat]},properties:{id:p.id,icon}};
  })};
 }
 const hiddenFlightLayers=new WeakMap();
 function isolateFlightLayers(engine,enabled){
  if(!engine?.getStyle||!engine.setLayoutProperty)return;
  if(enabled){
   let saved=hiddenFlightLayers.get(engine);if(!saved){saved=new Map();hiddenFlightLayers.set(engine,saved);}
   for(const l of engine.getStyle()?.layers||[]){
    if(!/^nautic[-_]/i.test(l.id)||(l.id==='nautic-solar-night'||l.id.startsWith('nautic-world-')||/^nautic-(water|green|light)-image-mask-/.test(l.id)||l.id==='nautic-raster-chart'||l.id==='nautic-satellite'||l.id==='nautic-satellite-ign')||l.type==='custom'||saved.has(l.id))continue;
    const visibility=l.layout?.visibility||'visible';saved.set(l.id,visibility);
    if(visibility!=='none')try{engine.setLayoutProperty(l.id,'visibility','none');}catch(_){}
   }
  }else{
   const saved=hiddenFlightLayers.get(engine);if(!saved)return;hiddenFlightLayers.delete(engine);
   for(const [id,visibility]of saved){try{if(engine.getLayer?.(id))engine.setLayoutProperty(id,'visibility',visibility);}catch(_){}}
  }
 }
 const aisMarkers=new Map(),aisOpenPopups=new Set();window.nauticCloseVectorAISPopups=()=>{for(const popup of [...aisOpenPopups])popup.remove();aisOpenPopups.clear();};let aisMarkerOwner=null,aisTrailOverlay=null,aisTrailData={features:[]},aisTrailCamera=null,aisPoints=[];
 function paintAISTrails(){
  if(!active||!vector||!aisTrailOverlay)return;
  if(vector.getProjection?.()?.type==='globe'&&vector.getZoom()<6){aisTrailOverlay.replaceChildren();aisTrailCamera='';return;}
  const c=vector.getCenter(),camera=[c.lng,c.lat,vector.getZoom(),vector.getBearing(),vector.getPitch(),host.clientWidth,host.clientHeight].join(':');
  if(camera===aisTrailCamera)return;aisTrailCamera=camera;
  const fragment=document.createDocumentFragment(),ns='http://www.w3.org/2000/svg';
  const view={lat:c.lat,lon:c.lng},C=window.NauticAISCore;let chartBounds;try{chartBounds=vector.getBounds();}catch(_){}const eligible=feature=>{const coords=feature.geometry?.coordinates||[];if(feature.properties?.raceTrace&&vector.getPitch()>=70)return coords.some(coord=>{const p=vector.project(coord);return Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=host.clientWidth&&p.y>=0&&p.y<=host.clientHeight;});return !chartBounds||coords.some(coord=>chartBounds.contains(coord));};
  const projected=(aisTrailData.features||[]).filter(eligible).map(feature=>{const coords=feature.geometry?.coordinates||[],points=coords.map(coord=>vector.project(coord)),axis=(at,course)=>{if(!Number.isFinite(course)||!at)return null;const q=window.NauticAISMotion.advance({lon:at[0],lat:at[1]},course,20),a=vector.project(at),b=vector.project([q.lon,q.lat]);return {x:b.x-a.x,y:b.y-a.y};};return {id:feature.properties.mmsi,feature,points,axisStart:axis(coords[0],feature.properties.startCourse),axisEnd:axis(coords.at(-1),feature.properties.endCourse)};}),stacked=window.NauticAISTrails?.prepare(projected)||projected;
  for(const line of stacked){const feature=line.feature;let d='',pen=false;
   for(const p of line.points){if(!Number.isFinite(p.x)||!Number.isFinite(p.y)){pen=false;continue;}d+=(pen?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2);pen=true;}
   if(!d)continue;
   for(const {color,width,opacity,dash}of window.NauticAISTrails.ink(feature.properties)){const path=document.createElementNS(ns,'path');path.setAttribute('d',d);path.setAttribute('fill','none');path.setAttribute('stroke',color);path.setAttribute('stroke-width',width);path.setAttribute('stroke-opacity',opacity);path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');if(dash)path.setAttribute('stroke-dasharray',dash);fragment.append(path);}
  }
  aisTrailOverlay.replaceChildren(fragment);
 }
 // The map camera can change without a new AIS message. Repaint the cached hulls
 // immediately, preserving their marker nodes and popups and keeping the tactile area centred.
 function aisPopup(marker){
  const el=marker.getElement(),prior=el._nauticOpenPopup;if(prior){prior.remove();return;}window.nauticCloseVectorAISPopups();
  const node=window.NauticAISCore?.popupContent?.(document,el.title)||document.createElement('div');if(!node.className){node.textContent=el.title;node.className='nautic-ais-popup';}
  const popup=new maplibregl.Popup({closeButton:false,closeOnClick:false,className:'nautic-ais-vessel-popup'}).setLngLat(marker.getLngLat()).setDOMContent(node).addTo(vector);
  el._nauticOpenPopup=popup;aisOpenPopups.add(popup);popup.on('close',()=>{aisOpenPopups.delete(popup);if(el._nauticOpenPopup===popup)el._nauticOpenPopup=null;});
  let closed=false;const dismiss=e=>{e.stopPropagation();if(!closed){closed=true;el._nauticOpenPopup=null;popup.remove();}};popup.getElement().addEventListener('click',dismiss,true);
 }
 window.nauticOpenAISVessel=id=>{const m=aisMarkers.get(String(id));if(!m)return false;if(!m.getElement()._nauticOpenPopup)aisPopup(m);return true;};
 // Projected HTML and screen-space GLB hulls are not clipped by the
 // MapLibre terrain pass. Reject sky pixels before drawing either renderer.
 function aisShipOnSurface(engine,q,height,padding=engine.getPadding?.()){
  if(!Number.isFinite(q.x)||!Number.isFinite(q.y))return false;
  const transform=engine.transform;
  try{if(transform?.isPointOnMapSurface?.(q)===false)return false;}catch(_){}
  const pitch=engine.getPitch(),projection=engine.getProjection?.()?.type;
  if(pitch<55||projection==='globe'||!(height>0))return true;
  // Perspective horizon on the Mercator plane, including camera padding.
  // The conservative margin keeps a ship's waterline below the clipped edge.
  const centreY=Number.isFinite(transform?.centerPoint?.y)?transform.centerPoint.y:height/2+((padding?.top||0)-(padding?.bottom||0))/2;
  const distance=Number.isFinite(transform?.cameraToCenterDistance)?transform.cameraToCenterDistance:height*1.5;
  const horizon=centreY-distance/Math.tan(pitch*Math.PI/180);
  return q.y>=Math.max(0,horizon+Math.max(4,height*.015));
 }
 const dockCache=new WeakMap();
 const aisMoorings=window.NauticAISMotion?.mooringMemory?.({limit:64,retention:600000,maxAge:300000});
 let dockBudgetAt=0,dockBudgetUsed=0,dockOuterUsed=0;
 function dockBudget(distance){
  const now=Date.now();if(now-dockBudgetAt>=1000){dockBudgetAt=now;dockBudgetUsed=0;dockOuterUsed=0;}
  if(dockBudgetUsed>=4||distance>5000&&dockOuterUsed>=1)return false;
  dockBudgetUsed++;if(distance>5000)dockOuterUsed++;return true;
 }
 function mooringLabel(){return ({fr:'≈ Amarré',en:'≈ Moored',nl:'≈ Afgemeerd',it:'≈ Ormeggiato',es:'≈ Amarrado',de:'≈ Festgemacht'})[window.NauticCatalog?.language?.()]||'≈ Amarré';}
 function chartMooring(engine,p,options,key){
  const M=window.NauticAISMotion;
  if(!M?.mooredPlacement||!engine?.queryRenderedFeatures||window.nauticFlightPriority||!options.stationary||!Number.isFinite(options.accuracy)||options.accuracy>15||options.accuracy<.5||!Number.isFinite(options.beam)||!Number.isFinite(options.length)||engine.getZoom()<16)return null;
  try{
   const center=engine.project([p.lon,p.lat]);
   if(!Number.isFinite(center.x)||!Number.isFinite(center.y)||center.x<-30||center.y<-30||center.x>host.clientWidth+30||center.y>host.clientHeight+30)return null;
   let cache=dockCache.get(engine);if(!cache){cache=new Map();dockCache.set(engine,cache);}
   const signature=[p.lat,p.lon,options.accuracy,options.beam,options.length,options.heading,options.referenceHeading,Math.floor(engine.getZoom())].join('|'),now=Date.now(),old=cache.get(key);
   if(old?.signature===signature&&now-old.at<3000)return old.value;
   if(key!=='own'&&!dockBudget(options.distance))return null;
   const layers=(engine.getStyle()?.layers||[]).filter(l=>l.type==='fill'&&l['source-layer']==='water'&&!/^nautic[-_]/i.test(l.id)&&l.layout?.visibility!=='none').map(l=>l.id);
   let value=null;
   if(layers.length){
    const radius=Math.min(100,options.accuracy+options.length/2+options.beam/2+2),xy=[center,...[0,45,90,135,180,225,270,315].map(h=>{const q=M.advance(p,h,radius);return engine.project([q.lon,q.lat]);})].filter(q=>Number.isFinite(q.x)&&Number.isFinite(q.y));
    const bounds=[[Math.min(...xy.map(q=>q.x))-2,Math.min(...xy.map(q=>q.y))-2],[Math.max(...xy.map(q=>q.x))+2,Math.max(...xy.map(q=>q.y))+2]];
    const features=engine.queryRenderedFeatures(bounds,{layers});
    value=M.mooredPlacement(p,features.map(f=>f.geometry),{...options,allowAligned:true});
   }
   if(cache.size>=128&&!cache.has(key))cache.delete(cache.keys().next().value);
   cache.set(key,{signature,at:now,value});return value;
  }catch(_){return null;}
 }
 function dockAISPoint(p){
  if(p.ghost||p.raceSailboat||p.community||p.remote||!Number.isFinite(p.dockDistance)||!aisMoorings)return p;
  const fix={lat:p.lat,lon:p.lon,time:p.dockTime,accuracy:p.dockFixAccuracy,speed:p.dockSpeed};
  const v=aisMoorings.update(p.id,fix,()=>p.stationary&&Number.isFinite(p.dockAccuracy)?chartMooring(vector,p,{stationary:true,accuracy:p.dockAccuracy,beam:p.dockBeam,length:p.dockLength,heading:p.hullCourse,distance:p.dockDistance},p.id):null);
  return v?{...p,lat:v.lat,lon:v.lon,hullCourse:v.course,stationary:true,moored:true,dockShift:v.shift,rawPoint:{lat:p.lat,lon:p.lon}}:p;
 }
 function paintAISMarkers(){
  if(!active||!vector||window.nauticStartupChartHidden||window.nauticFlightPriority&&!window.nauticOrbitVisible)return;
  const zoom=vector.getZoom(),bearing=vector.getBearing(),bounds=host.getBoundingClientRect?.(),compass=document.getElementById('compass')?.getBoundingClientRect?.(),toolbar=document.querySelector('#mapWrap .sondeur-tools')?.getBoundingClientRect?.();
  const M=window.NauticAISMotion,C=window.NauticAISCore,centre=vector.getCenter(),view={lat:centre.lat,lon:centre.lng},width=bounds?.width||host.clientWidth,pitch=vector.getPitch();let chartBounds;try{chartBounds=vector.getBounds();}catch(_){}
  const flight=window.nauticFlightPriority===true,orbit=window.nauticOrbitVisible===true,scene=window.NauticScene3D,cargoCandidates=[],leaders=[],cargo=window.NauticStartupDiagnostics?.isolated('models')?null:window.NauticCargo3D;
  for(const p of aisPoints){
   const marker=aisMarkers.get(p.id);if(!marker)continue;const el=marker.getElement(),display=C.chartDisplay(p,view,zoom,width);
   if(flight&&p.ghost){el.style.visibility="hidden";continue;}
   const q=vector.project([p.lon,p.lat]);
   let insideBounds=p.raceSailboat&&pitch>=70||!chartBounds||chartBounds.contains([p.lon,p.lat]);
   if(insideBounds&&p.raceSailboat&&pitch>=70&&vector.unproject&&Number.isFinite(q.x)&&Number.isFinite(q.y)){try{const back=vector.unproject([q.x,q.y]),maxError=Math.max(50,40075016/512/2**zoom*5);insideBounds=Number.isFinite(back?.lat)&&Number.isFinite(back?.lng)&&C.distance(p,{lat:back.lat,lon:back.lng})<maxError;}catch(_){insideBounds=false;}}
   const globeBack=vector.getProjection?.()?.type==='globe'&&zoom<5&&Math.sin(p.lat*Math.PI/180)*Math.sin(centre.lat*Math.PI/180)+Math.cos(p.lat*Math.PI/180)*Math.cos(centre.lat*Math.PI/180)*Math.cos((p.lon-centre.lng)*Math.PI/180)<0;
   const outside=globeBack||!insideBounds||!aisShipOnSurface(vector,q,bounds?.height||host.clientHeight)||(bounds?.width>0&&(q.x<0||q.y<0||q.x>bounds.width||q.y>bounds.height));
   // Do not display vessels on the overlay toolbar or at a clamped horizon.
   const underToolbar=toolbar?.height>0&&bounds&&q.y+bounds.top<toolbar.bottom&&q.y+bounds.top>=toolbar.top;
   if(outside||underToolbar){el.style.visibility='hidden';continue;}
   const azimuth=p.ghost?p.course:(p.hullCourse===undefined?p.course:p.hullCourse),neutral=!p.ghost&&(p.hullCourse===null||p.raceSailboat&&zoom<14);
   const matrix=!p.community&&!neutral&&Number.isFinite(azimuth)&&M?.hullProjection?.(p,azimuth,zoom,coord=>vector.project(coord),q);
   let screenCourse=null;
   if(!matrix&&Number.isFinite(azimuth)){
    const next=M.advance(p,azimuth,20),b=vector.project([next.lon,next.lat]);
    if(Number.isFinite(b.x)&&Number.isFinite(b.y)&&Math.hypot(b.x-q.x,b.y-q.y)>.1)screenCourse=Math.round(Math.atan2(b.x-q.x,-(b.y-q.y))*180/Math.PI*10)/10;
   }
   const neutralRender=neutral||(!matrix&&!Number.isFinite(screenCourse));
   const stationary=p.stationary===true&&!p.ghost&&!p.raceSailboat;let minSpan=stationary?42:22;
   const html=p.html(bearing,matrix||neutralRender?0:screenCourse,zoom,neutralRender);
   if(el._nauticAIShtml!==html){el.innerHTML=html;el._nauticAIShtml=html;}
   let size=p.hitSize?.(zoom,screenCourse)??[28,32];
   const svg=el.querySelector('svg');
   // One readable floor in both SVG and GLB; crossing a rendering threshold cannot shrink the hull.
   if(svg)minSpan=Math.max(minSpan,Number(svg.getAttribute('width'))||0,Number(svg.getAttribute('height'))||0);
   if(p.cargo3D&&!p.raceSailboat&&cargo?.screenSpan)minSpan=cargo.screenSpan(p.cargo3D,zoom,40075016*Math.max(.01,Math.cos(p.lat*Math.PI/180))/(512*2**zoom),minSpan);
   if(matrix&&svg){
    const w=Number(svg.getAttribute('width')),h=Number(svg.getAttribute('height'));
    const [a0,b0,c0,d0]=matrix,span=Math.max(Math.abs(a0)*w+Math.abs(c0)*h,Math.abs(b0)*w+Math.abs(d0)*h);
    // Real hulls keep a readable minimum even near the horizon; preserve the projected axes.
    const desired=span>0?minSpan:span;
    const shown=span>0&&desired!==span?matrix.map(v=>v*desired/span):matrix;
    const transform='matrix('+shown.join(',')+',0,0)';
    if(svg._nauticAISMatrix!==transform){svg.style.transform=transform;svg._nauticAISMatrix=transform;}
    if(w>0&&h>0){const [a,b,c,d]=shown;size=[Math.max(28,Math.ceil(Math.abs(a)*w+Math.abs(c)*h+4)),Math.max(32,Math.ceil(Math.abs(b)*w+Math.abs(d)*h+4))];}
   }else if(svg){
    const w=Number(svg.getAttribute('width')),h=Number(svg.getAttribute('height')),factor=Math.max(1,minSpan/Math.max(1,w||0,h||0));
    // Keep an unknown heading neutral, but never let it grow at the horizon.
    if(factor!==1||Number.isFinite(display.maxSpan)||svg._nauticAISMatrix||svg._nauticAISScaled){
     svg.style.transform='rotate('+(neutralRender?0:screenCourse??0)+'deg)'+(factor!==1?' scale('+factor+')':'');svg._nauticAISMatrix=null;svg._nauticAISScaled=factor!==1;
    }
    if((neutralRender||stationary||factor!==1)&&w>0&&h>0)size=[Math.max(28,Math.ceil(w*factor+4)),Math.max(32,Math.ceil(h*factor+4))];
   }
   el.style.width=size[0]+'px';el.style.height=size[1]+'px';
   const underCompass=compass?.width>0&&bounds&&q.x+bounds.left+size[0]/2>compass.left&&q.x+bounds.left-size[0]/2<compass.right&&q.y+bounds.top+size[1]/2>compass.top&&q.y+bounds.top-size[1]/2<compass.bottom;
   el.style.visibility=underCompass?'hidden':'';
   el.classList.toggle('nautic-scene-shadow',!p.ghost);
   let wake=el.querySelector('.nautic-scene-wake');
   const wakeAngle=Number.isFinite(screenCourse)?screenCourse:Number.isFinite(azimuth)?azimuth-bearing:null;
   if(scene?.enabled('wake')&&!p.ghost&&p.stationary===false&&Number.isFinite(wakeAngle)){
    if(!wake){wake=document.createElement('span');wake.className='nautic-scene-wake';wake.setAttribute('aria-hidden','true');el.prepend(wake);}
    wake.style.transform='translate(-50%,0) rotate('+wakeAngle+'deg)';wake.style.setProperty('--wake-length',Math.max(18,Math.min(50,minSpan*.55))+'px');
   }else wake?.remove();
   let leader=el.querySelector('.nautic-race-leader');
   if(!flight&&p.raceLeader&&!p.ghost&&!underCompass&&window.NauticRace?.leaderCards?.()===true&&!window.NauticRace?.leaderDismissed?.(p.id)){if(!leader){leader=document.createElement('span');leader.className='nautic-race-leader';leader.style.cssText='position:absolute;pointer-events:auto;cursor:pointer;white-space:nowrap;max-width:140px;overflow:hidden;text-overflow:ellipsis;font:600 10px/13px sans-serif;color:#f6fcff;text-shadow:0 1px 3px #001c2e;background:#123d5270;border-radius:4px;padding:0 3px';leader.addEventListener('click',e=>{e.stopPropagation();window.NauticRace?.dismissLeader?.(p.id);leader.remove();});el.append(leader);}const expanded=window.NauticRace?.leaderCards?.()===true,caption=expanded?p.label:p.raceLeader;
    if(leader.textContent!==caption)leader.textContent=caption;
    leader.style.whiteSpace=expanded?'pre-line':'nowrap';leader.style.padding=expanded?'2px 4px':'0 3px';leader.style.border=expanded?'1px solid #b4e7f380':'none';leader.style.background=expanded?'#123d5280':'#123d5266';
    const lines=caption.split('\n');leaders.push({el,leader,q,rank:p.estimatedRank,w:Math.min(140,Math.max(44,...lines.map(x=>x.length*5.5+10))),h:expanded?lines.length*13+6:13});
   }else leader?.remove();
   // The actual GLB stays selected across zoom and pitch changes. Measure both
   // axes so a bow-on cargo at steep pitch also keeps a readable model.
   if((!flight||orbit)&&!underCompass&&svg&&p.raceSailboat&&cargo?.eligible(p)){
    const m=p.cargo3D,mpp=40075016*Math.max(.01,Math.cos(p.lat*Math.PI/180))/(512*2**zoom);
    const span=Math.max(minSpan,cargo.raceSpan(m,zoom,mpp));
    const next=Number.isFinite(azimuth)?M.advance(p,azimuth,Math.max(20,mpp*4)):null,b2=next?vector.project([next.lon,next.lat]):null;
    const angle=b2&&Math.hypot(b2.x-q.x,b2.y-q.y)>.1?Math.atan2(b2.x-q.x,-(b2.y-q.y))*180/Math.PI:cargo.illustrationCourse(p)-bearing;
    cargoCandidates.push({p,svg,distance:display.distance,span,screen:{x:q.x,y:q.y,width:host.clientWidth||bounds?.width,height:host.clientHeight||bounds?.height,angle,pitch:vector.getPitch()}});
    el.style.width=Math.max(28,Math.min(220,span+8))+'px';el.style.height=Math.max(32,Math.min(220,span+8))+'px';
   }else if((!flight||orbit)&&!underCompass&&svg&&!p.raceSailboat&&cargo?.eligible(p)&&(vector.getProjection?.()?.type!=='globe'||zoom>=6)){
    const m=p.cargo3D,mpp=40075016*Math.max(.01,Math.cos(p.lat*Math.PI/180))/(512*2**zoom);
    const span=cargo.screenSpan(m,zoom,mpp,minSpan);
    const course=cargo.illustrationCourse(p),next=M.advance(p,course,Math.max(20,mpp*4)),b2=vector.project([next.lon,next.lat]);
    const angle=Number.isFinite(b2.x)&&Number.isFinite(b2.y)&&Math.hypot(b2.x-q.x,b2.y-q.y)>.1?Math.atan2(b2.x-q.x,-(b2.y-q.y))*180/Math.PI:(course-bearing);
    cargoCandidates.push({p,svg,distance:display.distance,span,screen:{x:q.x,y:q.y,width:host.clientWidth||bounds?.width||430,height:host.clientHeight||bounds?.height||600,angle,pitch}});
    el.style.width=Math.max(size[0],Math.min(240,span+12))+'px';el.style.height=Math.max(size[1],Math.min(240,span+12))+'px';
   }
  }
  // Keep the title, hulls and cards in separate screen areas. The actual
  // boat coordinates never change when arranging their labels.
  const used=[],widthLimit=host.clientWidth||bounds?.width||430,heightLimit=host.clientHeight||bounds?.height||600;
  const expanded=window.NauticRace?.leaderCards?.()===true;
  const overlaps=(a,b)=>a.x<b.x+b.w+3&&a.x+a.w+3>b.x&&a.y<b.y+b.h+3&&a.y+a.h+3>b.y;
  const hulls=(leaders.length?aisPoints:[]).filter(p=>p.raceSailboat&&!p.ghost).map(p=>{
   const el=aisMarkers.get(p.id)?.getElement(),q=vector.project([p.lon,p.lat]);
   if(!el||el.style.visibility==='hidden'||!Number.isFinite(q.x)||!Number.isFinite(q.y))return null;
   const w=Math.min(140,parseFloat(el.style.width)||28),h=Math.min(140,parseFloat(el.style.height)||32);
   return {x:q.x-w/2-3,y:q.y-h/2-3,w:w+6,h:h+6};
  }).filter(Boolean);
  for(const item of leaders.sort((a,b)=>a.rank-b.rank)){
   const {el,leader,q}=item,hw=(parseFloat(el.style.width)||28)/2,hh=(parseFloat(el.style.height)||32)/2;
   let w=Math.min(item.w,Math.max(48,widthLimit*.30)),h=item.h;
   if(expanded){const chars=Math.max(1,Math.floor((w-10)/5.5));h=leader.textContent.split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/chars)),0)*13+6;}
   const topLimit=Math.max(3,toolbar?.height&&bounds?toolbar.bottom-bounds.top+4:3,expanded?heightLimit*.34:0);
   const rightLimit=widthLimit-Math.min(60,widthLimit*.14),bottomLimit=heightLimit-Math.min(70,heightLimit*.12);
   const find=()=>{
    const near=[[q.x-w/2,q.y+hh+5],[q.x+hw+5,q.y-h/2],[q.x-hw-w-5,q.y-h/2],[q.x-w/2,q.y-hh-h-5]];
    const fits=a=>a.x>=3&&a.x+a.w<=rightLimit&&a.y>=topLimit&&a.y+a.h<=bottomLimit&&![...hulls,...used].some(b=>overlaps(a,b));
    const adjacent=near.map(([x,y])=>({x,y,w,h})).find(fits);if(adjacent)return adjacent;
    const farther=[];for(let y=topLimit;y+h<=bottomLimit;y+=Math.max(12,h/2))for(let x=3;x+w<=rightLimit;x+=Math.max(12,w/2))farther.push([x,y]);
    farther.sort((a,b)=>Math.hypot(a[0]+w/2-q.x,a[1]+h/2-q.y)-Math.hypot(b[0]+w/2-q.x,b[1]+h/2-q.y));
    return farther.map(([x,y])=>({x,y,w,h})).find(fits);
   };
   let box=find();
   if(!box&&expanded){leader.textContent='≈'+item.rank;w=32;h=19;leader.style.whiteSpace='nowrap';leader.style.padding='0 4px';box=find();}
   leader.style.visibility=box?'':'hidden';if(!box)continue;
   used.push(box);leader.style.width=w+'px';leader.style.maxHeight=h+'px';leader.style.boxSizing='border-box';leader.style.left=(box.x-q.x+hw)+'px';leader.style.top=(box.y-q.y+hh)+'px';
  }
  cargo?.update(vector,cargoCandidates);
 }
 window.addEventListener?.("nautic-scene-change",()=>{if(active&&vector){paintAISCamera();if(typeof positionBoat==='function')positionBoat();}});
 function paintAISCamera(){if(window.nauticStartupChartHidden)return;if(window.nauticFlightPriority){if(window.nauticOrbitVisible)paintAISMarkers();return;}paintAISTrails();paintAISMarkers();syncAISZoneVisibility();}
 window.addEventListener?.("nauticflightpriority",()=>{
  if(!active||!vector)return;
  if(window.nauticFlightPriority){syncWaterShadow(vector);if(!window.nauticOrbitVisible){own3DKey='';window.NauticCargo3D?.updateOwn?.(vector,null);}window.nauticCloseVectorAISPopups?.();if(!window.nauticOrbitVisible)window.NauticCargo3D?.update(vector,[]);isolateFlightLayers(vector,true);}
  else{showOrbitBoats(false);isolateFlightLayers(vector,false);syncGlobeOverlays();paintAISCamera();if(typeof positionBoat==='function')positionBoat();viewportWorks();updateWorks();updateSigns();}
 });
 window.nauticAISWaterContext=p=>{if(!active||!vector)return null;try{const layers=(vector.getStyle().layers||[]).filter(l=>l.type==='fill'&&(l['source-layer']==='water'||/^water(?:$|[_-])/.test(l.id))).map(l=>l.id);if(!layers.length)return null;const geometries=vector.queryRenderedFeatures(vector.project([p.lon,p.lat]),{layers});let clearance=null;for(const f of geometries){const d=window.NauticAISMotion.shoreDistance(p,f.geometry);if(d!==null)clearance=clearance===null?d:Math.max(clearance,d);}return clearance;}catch(_){return null;}};
 window.nauticAISNetwork=()=>({elements:fairways,local:data});
 // Continental/world-scale observations use the provider's own lightweight
 // vector tiles, not thousands of HTTP area queries or the local AIS watch.
 // Only chart symbols: never imported into the alert, movement or log feeds.
 const aisOverviewId='nautic-ais-overview',aisOverviewTiles='https://ais.openwaters.io/v1/vessels/tiles.json?kind=vessel&max_age=5m&max_age_moving=5m';
 const aisZonesId='nautic-ais-focus-zones',aisZoneLine=aisZonesId+'-line',aisZonePoint=aisZonesId+'-point';
 let aisOverviewOwner=null,aisOverviewKey='',aisZonesKey='',aisOverviewAt=0,aisZonesGps=null,aisZonesVisibility=null;
 function syncAISZoneVisibility(){if(!active||!vector||!vector.getLayer?.(aisZoneLine))return;const c=vector.getCenter(),gps=aisZonesGps,show=!!gps&&(window.NauticAISCore?.distance(gps,{lat:c.lat,lon:c.lng})??Infinity)<=50000;const value=show?'visible':'none';if(value===aisZonesVisibility)return;aisZonesVisibility=value;for(const id of [aisZoneLine,aisZonePoint])if(vector.getLayer(id))vector.setLayoutProperty?.(id,'visibility',value);}
 function aisFocusFeatures(area){
  const features=[];
  const zones=[['gps',area.gps],['remote',area.remote],['warning',area.warning]];
  // Draw exactly the radius used by the wide AIS dot filter, independently
  // of the smaller detailed AIS and safety circles. No additional queries.
  if(Number.isFinite(area.overviewRadius)&&area.overviewRadius>=10&&area.overviewRadius<=10000){
   for(const kind of ['gps','remote']){const p=area[kind];if(p&&p.radius!==area.overviewRadius)zones.push([kind+'-overview',{...p,radius:area.overviewRadius}]);}
  }
  for(const [kind,p]of zones){
   if(!p)continue;
   const color=kind.startsWith('gps')?'#75e0ef':kind==='warning'?'#ff7850':'#ebba54',coordinates=[];
   const steps=p.radius>500?180:72;
   for(let i=0;i<=steps;i++){const q=window.NauticAISMotion.advance(p,i*360/steps,p.radius*1000);let lon=q.lon;if(i){const prev=coordinates.at(-1)[0];while(lon-prev>180)lon-=360;while(lon-prev< -180)lon+=360;}coordinates.push([lon,q.lat]);}
   features.push({type:'Feature',geometry:{type:'LineString',coordinates},properties:{color,kind}});
   if(kind==='remote')features.push({type:'Feature',geometry:{type:'Point',coordinates:[p.lon,p.lat]},properties:{color,kind}});
  }
  return {type:'FeatureCollection',features};
 }
 window.nauticAISOverview=area=>{
  if(aisOverviewOwner!==vector){aisOverviewOwner=vector;aisOverviewKey='';aisZonesKey='';aisOverviewAt=0;aisZonesVisibility=null;}
  if(!active||!vector||!vector.getSource('nautic-works'))return false;
  const clear=()=>{for(const id of [aisZonePoint,aisZoneLine,aisOverviewId])if(vector.getLayer(id))vector.removeLayer(id);for(const id of [aisZonesId,aisOverviewId])if(vector.getSource(id))vector.removeSource(id);aisOverviewKey='';aisZonesKey='';};
  try{
   if(!area){clear();aisZonesGps=null;aisZonesVisibility=null;return false;}aisZonesGps=area.gps;
   const zoneKey=JSON.stringify([area.gps&&[area.gps.lat.toFixed(5),area.gps.lon.toFixed(5),area.gps.radius],area.remote,area.warning&&[area.warning.lat.toFixed(5),area.warning.lon.toFixed(5),area.warning.radius],area.overviewRadius]);
   if(!vector.getSource(aisZonesId)){
    vector.addSource(aisZonesId,{type:'geojson',data:aisFocusFeatures(area)});
    vector.addLayer({id:aisZoneLine,type:'line',source:aisZonesId,filter:['==',['geometry-type'],'LineString'],paint:{'line-color':['get','color'],'line-width':1.5,'line-opacity':.7,'line-dasharray':[3,3]}});
    vector.addLayer({id:aisZonePoint,type:'circle',source:aisZonesId,filter:['==',['geometry-type'],'Point'],paint:{'circle-color':'#ebba54','circle-radius':6,'circle-opacity':.25,'circle-stroke-color':'#ebba54','circle-stroke-width':2}});
    aisZonesKey=zoneKey;
   }else if(aisZonesKey!==zoneKey){vector.getSource(aisZonesId).setData(aisFocusFeatures(area));aisZonesKey=zoneKey;}
   syncAISZoneVisibility();
  }catch(_){try{clear();}catch(_){}return false;}
  try{
   if(!vector.getSource(aisOverviewId)){
    vector.addSource(aisOverviewId,{type:'vector',url:aisOverviewTiles});
    const id=['coalesce',['get','mmsi'],['id']],palette=['#75e0ef','#ebba54','#81d6a5','#c6a9ec','#ef927c','#8cb9f4'];
    vector.addLayer({id:aisOverviewId,type:'circle',source:aisOverviewId,'source-layer':'vessels',
     paint:{'circle-radius':['interpolate',['linear'],['zoom'],0,1.5,6,3,12,4.5],
      'circle-color':['match',['%', ['abs',['to-number',id,0]],6],0,palette[0],1,palette[1],2,palette[2],3,palette[3],4,palette[4],5,palette[5],palette[0]],'circle-opacity':.88,'circle-stroke-width':.5,'circle-stroke-color':'#123644'}});
    aisOverviewKey='';aisOverviewAt=Date.now();
   }
   const ids=[...new Set(area.ids||[])].sort(),radius=area.overviewRadius;
   // Quantize only the overview center to avoid rebuilding a world tile filter on every GPS metre.
   const centers=[area.gps,area.remote].filter(Boolean).map(p=>[Math.round(p.lon*100)/100,Math.round(p.lat*100)/100]);
   const types=area.types;const idKey=JSON.stringify([ids,radius,centers,types]);
   if(aisOverviewKey!==idKey){
    const conditions=[];if(ids.length)conditions.push(['!',['in',['to-string',['coalesce',['get','mmsi'],['id']]],['literal',ids]]]);
    if(Array.isArray(types)&&types.length<23){const group=t=>t>=20&&t<=29?20:t>=40&&t<=49?40:t>=60&&t<=69?60:t>=70&&t<=79?70:t>=80&&t<=89?80:t>=90&&t<=99?90:[30,31,32,33,34,35,36,37,50,51,52,53,54,55,58,59].includes(t)?t:0;
     const allowed=Array.from({length:100},(_,t)=>t).filter(t=>types.includes(group(t)));conditions.push(['in',['to-number',['coalesce',['get','type'],['get','ship_type']],0],['literal',allowed]]);
    }
    if(Number.isFinite(radius)&&centers.length){const distances=centers.map(coordinates=>['<=',['distance',{type:'Point',coordinates}],radius*1000]);conditions.push(distances.length===1?distances[0]:['any',...distances]);}
    vector.setFilter(aisOverviewId,conditions.length>1?['all',...conditions]:conditions[0]||null);
    aisOverviewKey=idKey;
   }
   if(Date.now()-aisOverviewAt>60000){
    if(typeof vector.refreshTiles==='function')vector.refreshTiles(aisOverviewId);
    else vector.getSource(aisOverviewId)?.setUrl?.(aisOverviewTiles);
    aisOverviewAt=Date.now();
   }
   return true;
  }catch(_){try{if(vector.getLayer(aisOverviewId))vector.removeLayer(aisOverviewId);if(vector.getSource(aisOverviewId))vector.removeSource(aisOverviewId);}catch(_){}aisOverviewKey='';return false;}
 };

 window.nauticVectorAIS=(geo,points=[])=>{
  if(window.nauticStartupChartHidden)return true;
  if(window.nauticFlightPriority&&!window.nauticOrbitVisible&&active&&vector)return true;
  if(aisMarkerOwner!==vector){window.nauticCloseVectorAISPopups();for(const m of aisMarkers.values())m.remove();aisMarkers.clear();if(aisMarkerOwner){aisMarkerOwner.off('move',paintAISCamera);aisMarkerOwner.off('resize',paintAISCamera);}aisMarkerOwner=vector;if(vector){vector.on('move',paintAISCamera);vector.on('resize',paintAISCamera);}aisTrailCamera=null;}
  if(!active||!vector||!vector.getSource('nautic-works')){window.nauticCloseVectorAISPopups();for(const m of aisMarkers.values())m.remove();aisMarkers.clear();aisPoints=[];aisTrailOverlay?.replaceChildren();window.NauticCargo3D?.update(vector,[]);return false;}
  try{
   if(aisTrailOverlay?.parentNode!==host){aisTrailOverlay?.remove();aisTrailOverlay=document.createElementNS('http://www.w3.org/2000/svg','svg');aisTrailOverlay.setAttribute('class','nautic-ais-trails-overlay');aisTrailOverlay.setAttribute('aria-hidden','true');aisTrailOverlay.style.cssText='position:absolute;inset:0;width:100%;height:100%;overflow:hidden;pointer-events:none;z-index:1;opacity:1';host.append(aisTrailOverlay);}
   let raceNative=false;
   for(const kind of ['measured','estimated']){
    const id='nautic-race-track-'+kind,source=vector.getSource(id);if(!source)continue;
    raceNative=true;
    const features=(geo.features||[]).filter(f=>f.properties?.raceTrace===kind);
    // Geometry references are cached by the race module. Only resend measured
    // tracks after a real change, not with every animated ghost frame.
    const old=vector['_nauticRaceTracks_'+kind];
    if(!old||old.length!==features.length||features.some((f,i)=>f.geometry.coordinates!==old[i].geometry.coordinates||f.properties.lineOpacity!==old[i].properties.lineOpacity||f.properties.color!==old[i].properties.color)){
     source.setData({type:'FeatureCollection',features});vector['_nauticRaceTracks_'+kind]=features;
    }
   }
   // The inexpensive lock check precedes expensive geometry. First circle first.
   aisMoorings?.prune(Date.now());
   const docked=new Map();
   for(const p of points.filter(p=>!p.ghost&&Number.isFinite(p.dockDistance)).sort((a,b)=>a.dockDistance-b.dockDistance)){const v=dockAISPoint(p);if(v.moored)docked.set(p.id,v);}
   if(docked.size)points=points.filter(p=>!p.ghost||!docked.has(String(p.id).replace(/-ghost$/,''))).map(p=>docked.get(p.id)||p);
   aisTrailData=raceNative||docked.size?{...geo,features:(geo.features||[]).filter(f=>(!raceNative||!f.properties?.raceTrace)&&(!docked.has(String(f.properties?.mmsi))||f.properties?.rear))}:geo;aisTrailCamera=null;paintAISTrails();
   const ids=new Set(points.map(p=>p.id));for(const [id,m]of aisMarkers)if(!ids.has(id)){m.getElement()._nauticOpenPopup?.remove();m.remove();aisMarkers.delete(id);}
   for(const p of points){let marker=aisMarkers.get(p.id);if(!marker){const el=document.createElement('div');el.className='nautic-ais-map-marker';el.addEventListener('click',e=>{e.stopPropagation();const q=marker.getLngLat(),raw=marker._nauticRawPosition||{lat:q.lat,lon:q.lng};if(window.nauticSelectAISPoint?.(raw))return;aisPopup(marker);});marker=new maplibregl.Marker({element:el,anchor:'center'}).setLngLat([p.lon,p.lat]).addTo(vector);aisMarkers.set(p.id,marker);}marker.setLngLat([p.lon,p.lat]);marker._nauticRawPosition=p.rawPoint||null;const el=marker.getElement();el.title=p.label;if(p.moored){el.dataset.mooredLabel=mooringLabel();el.dataset.dockShift=String(Math.round(p.dockShift));el.title+='\n'+mooringLabel()+' · '+Math.round(p.dockShift)+' m · position graphique estimée';}else{delete el.dataset.dockShift;delete el.dataset.mooredLabel;}if(p.cargo3D&&!p.raceSailboat&&!p.ghost){const lang=window.NauticCatalog?.language?.()||'fr',notices={fr:['Cap inconnu · orientation indicative','Gabarit indicatif'],en:['Unknown heading · illustrative orientation','Illustrative dimensions'],nl:['Koers onbekend · indicatieve oriëntatie','Indicatieve afmetingen']}[lang]||['Cap inconnu · orientation indicative','Gabarit indicatif'];if(!Number.isFinite(p.hullCourse))el.title+='\n'+notices[0];if(p.cargo3D.illustrativeSize)el.title+='\n'+notices[1];}el.style.zIndex=p.ghost?'5':p.raceLeader?String(30-p.estimatedRank):'10';}
   aisPoints=points;paintAISMarkers();
   return true;
  }catch(_){return false;}
 };
 // Local GPS rendering is independent of AIS reception and position sharing.
 let own3DMap=null,own3DKey='',ownMooringVisual=null;
 const ownMooring=window.NauticAISMotion?.mooringMemory?.({limit:1,retention:Infinity,maxAge:30000});
 function own3DProfile(){
  let profile={};try{profile=JSON.parse(localStorage.getItem('nautic-community-profile')||'{}')||{};}catch(_){}
  try{const name=typeof window.nauticOwnBoatName==='function'?window.nauticOwnBoatName():JSON.parse(localStorage.getItem('nautic-extensions')||'{}')?.boatName?.trim();return {...profile,name:name||profile.name};}catch(_){return profile;}
 }
 function syncOwn3D(boat,p,q){
  const cargo=window.NauticCargo3D,svg=$('mapBoatFallback');
  if(!cargo?.updateOwn||!svg)return;
  let candidate=null,key='';
  if(!window.NauticStartupDiagnostics?.isolated('models')&&active&&vector&&!boat.hidden&&!boat.dataset?.uncertain&&q&&(!window.nauticFlightPriority||window.nauticOrbitVisible)&&host.clientWidth&&host.clientHeight){
   const z=vector.getZoom(),pitch=vector.getPitch(),bearing=vector.getBearing();
   if(vector.getProjection?.()?.type!=='globe'||z>=6){
    const m=cargo.ownDescriptor(own3DProfile()),r=host.getBoundingClientRect(),w=wrap.getBoundingClientRect(),x=q.x+w.left-r.left,y=q.y+w.top-r.top;
    const mpp=40075016*Math.max(.01,Math.cos(p.lat*Math.PI/180))/(512*2**z),span=cargo.screenSpan(m,z,mpp,48);
    const displayHeading=p.displayHeading??heading,angle=cargo.illustrationCourse({hullCourse:displayHeading})-bearing;
    if(x>=0&&y>=0&&x<=host.clientWidth&&y<=host.clientHeight){
     key=[x,y,angle,pitch,z,host.clientWidth,host.clientHeight,p.lat,p.lon,m.length,m.beam].map(v=>Math.round(v*1e7)/1e7).join('|')+'|'+m.family;
     candidate={p:{id:'local-gps-own-vessel',ownGps:true,lat:p.lat,lon:p.lon,hullCourse:Number.isFinite(displayHeading)?displayHeading:null,color:'#8ef6ff',cargo3D:m},svg,distance:0,span,screen:{x,y,width:host.clientWidth,height:host.clientHeight,angle,pitch}};
    }
   }
  }
  if(!candidate)svg.style.opacity='';
  if(own3DMap===vector&&own3DKey===key)return;
  if(own3DMap&&own3DMap!==vector)svg.style.opacity='';
  own3DMap=vector;own3DKey=key;
  if(vector)cargo.updateOwn(vector,candidate);else svg.style.opacity='';
 }
 function refreshOwnMooring(){
  const p=window.nauticMapDisplayFix||stableFix||latest,age=Date.now()-(latest?.t??NaN);
  // A stale or inaccurate GPS fix cannot release an established berth.
  if(!ownMooring||!validPoint(latest)||!Number.isFinite(latest.acc)||latest.acc<0||latest.acc>35||!Number.isFinite(age)||age<0||age>30000)return ownMooringVisual;
  const fix={lat:latest.lat,lon:latest.lon,time:latest.t,accuracy:latest.acc,speed:Number.isFinite(latest.speed)?latest.speed*3.6:null};
  ownMooringVisual=ownMooring.update('own',fix,()=>{
   if(!active||!vector||!validPoint(p))return null;
   const still=Number.isFinite(fix.speed)?fix.speed>=0&&fix.speed<=.7:typeof stationarySince!=='undefined'&&stationarySince>0&&Date.now()-stationarySince>=5000;
   if(!still||typeof speed==='undefined'||!Number.isFinite(speed)||speed>.3||!window.NauticCargo3D?.ownDescriptor)return null;
   const m=window.NauticCargo3D.ownDescriptor(own3DProfile()),accuracy=Math.min(15,Math.max(3,Math.min(p.acc,latest.acc))+5);
   const candidate=chartMooring(vector,p,{stationary:true,accuracy,beam:m.beam,length:m.length,referenceHeading:heading},'own');
   return candidate&&chartDistance(latest,candidate)<=Math.min(15,latest.acc+5)?candidate:null;
  },Date.now())||null;
  return ownMooringVisual;
 }
 window.nauticOwnMooring=refreshOwnMooring;
 function positionBoat(){
  const boat=$('mapBoat');if(!boat)return;
  const age=Date.now()-(latest?.t??NaN),fresh=validPoint(latest)&&Number.isFinite(latest.acc)&&latest.acc>=0&&Number.isFinite(age)&&age>=0&&age<=30000;
  const v=refreshOwnMooring(),useMooring=!!v&&(!window.nauticFlightPriority||window.nauticOrbitVisible);
  const uncertain=fresh&&latest.acc>35&&!useMooring;
  const p=useMooring?v:uncertain?latest:window.nauticMapDisplayFix||stableFix||latest;
  let q,renderP=p,mooredLabel=false,dockShiftText=null;const gpsBadge=$('mapGps');
  try{
   if(window.nauticStartupChartHidden||wrap.classList.contains('nautic-no-chart')||!validPoint(p)||(!fresh&&!useMooring)||(!active&&!mapPositioned)||!wrap.clientWidth||!wrap.clientHeight){boat.hidden=true;return;}
   if(useMooring){renderP={...p,displayHeading:v.course};dockShiftText=String(Math.round(v.shift));mooredLabel=true;}
   if(!useMooring&&!uncertain&&!window.nauticMapFreePan&&!window.nauticOrbitVisible)q={x:wrap.clientWidth/2,y:wrap.clientHeight*2/3};
   else if(active&&vector){const c=vector.getCenter();if(chartDistance(p,{lat:c.lat,lon:c.lng})>50000){boat.hidden=true;return;}const a=vector.project([p.lon,p.lat]),h=host.getBoundingClientRect(),w=wrap.getBoundingClientRect();q={x:a.x+h.left-w.left,y:a.y+h.top-w.top};}
   else if(map){const c=map.getCenter();if(chartDistance(p,{lat:c.lat,lon:c.lng})>50000){boat.hidden=true;return;}q=window.nauticClassicProject?.(p)||map.latLngToContainerPoint([p.lat,p.lon]);const r=$('map').getBoundingClientRect(),w=wrap.getBoundingClientRect();q={x:q.x+r.left-w.left,y:q.y+r.top-w.top};}
   if(!q||![q.x,q.y].every(Number.isFinite)||q.x<0||q.y<0||q.x>wrap.clientWidth||q.y>wrap.clientHeight){boat.hidden=true;return;}
   if(useMooring){
    boat.dataset.moored='true';const label=boat.querySelector?.('#mapBoatMooring');if(label)label.textContent=mooringLabel()+(fresh&&latest.acc<=35?'':' · GPS non confirmé');
    boat.title=fresh&&latest.acc<=35?'Amarré estimé · GPS inchangé':'Dernier amarrage estimé · GPS non confirmé';
   }
   if(uncertain){boat.dataset.uncertain='true';boat.title='Position GPS approximative · ±'+Math.round(latest.acc)+' m';}
   else{delete boat.dataset.uncertain;if(!useMooring)boat.removeAttribute?.('title');}
   const drawHeading=uncertain?null:renderP.displayHeading??heading;
   const angle=active&&vector?(drawHeading??0)-vector.getBearing():(drawHeading??0)-(window.nauticClassicMapBearing?.()||0);
   if(mooredLabel)boat.style.setProperty('--moored-unrotate',(-angle)+'deg');boat.dataset.headingKnown=String(Number.isFinite(drawHeading));boat.style.transform=`translate(-50%,-50%) rotate(${angle}deg)`;boat.style.setProperty('left',q.x+'px','important');boat.style.setProperty('top',q.y+'px','important');boat.hidden=false;
  }catch(_){boat.hidden=true;}finally{
   if((!mooredLabel||boat.hidden)&&boat.dataset?.moored)delete boat.dataset.moored;
   if(gpsBadge?.dataset){if(dockShiftText!==null&&!boat.hidden){if(gpsBadge.dataset.dockShift!==dockShiftText){gpsBadge.dataset.dockShift=dockShiftText;gpsBadge.title="Amarré estimé · GPS inchangé";}}else if(gpsBadge.dataset.dockShift){delete gpsBadge.dataset.dockShift;gpsBadge.removeAttribute?.('title');}}
   try{syncOwn3D(boat,renderP,q);}catch(_){own3DKey='';window.NauticCargo3D?.updateOwn?.(vector,null);}}
 }

 window.nauticPositionBoat=positionBoat;window.addEventListener('nauticmapfollow',()=>{steepLandingProjection=false;cancelStartupFlight();cancelChartFlight();selectedWorkPoint=null;lastWorksCompute=0;lastCamera=null;sync();updateWorks();});
 window.nauticPreviewWorkSize=percent=>{options={...options,waterwayIconSize:percent};if(active)for(const layer of ['nautic-works','nautic-signs'])if(vector?.getLayer(layer))vector.setLayoutProperty(layer,'icon-size',I.expression(percent));lastRender='';renderWorks();};
 window.nauticVectorAtGps=()=>{const p=window.nauticMapDisplayFix||stableFix||latest;if(!active||!vector||!p)return false;try{const c=vector.getCenter(),a=vector.project([p.lon,p.lat]),b=vector.project([c.lng,c.lat]);return W.distance(p,{lat:c.lat,lon:c.lng})<=50&&Math.hypot(a.x-b.x,a.y-b.y)<=28;}catch(_){return false;}};
 let lastLegacyZoom=null;function sync(){return window.nauticResources?window.nauticResources.measure('Carte',syncMap):syncMap();}function syncMap(){positionBoat();if(window.nauticMapInteracting||!active||!vector||chartFlightActive||vector.isMoving?.())return;if(window.nauticStartupChartHidden&&lastCamera)return;if(window.nauticMapFreePan){const wanted=(heading??0)-userMapRotation;if(window.nauticVectorAtGps()&&Math.abs(((wanted-vector.getBearing()+540)%360)-180)>.5)vector.jumpTo({bearing:wanted},{nauticGPS:!window.nauticMapInteracting});window.nauticNorthBearing?.(vector.getBearing());return;}const c=(typeof ownMooringVisual!=='undefined'&&ownMooringVisual)||smoothCenter||stableFix||latest;if(!c)return;const z=map?.getZoom(),bearing=((typeof ownMooringVisual!=='undefined'&&Number.isFinite(ownMooringVisual?.course)?ownMooringVisual.course:heading)??0)-userMapRotation,h=wrap.clientHeight,zoomChanged=z!==lastLegacyZoom;const changed=!lastCamera||W.distance(c,lastCamera)>.8||Math.abs(((bearing-lastCamera.bearing+540)%360)-180)>.5||Math.abs(mapPitch-lastCamera.pitch)>.1||h!==lastCamera.h||zoomChanged;
 if(!changed)return;const gpsMove=!zoomChanged&&(!lastCamera||Math.abs(mapPitch-lastCamera.pitch)<.1)&&!window.nauticMapInteracting;lastLegacyZoom=z;lastCamera={lat:c.lat,lon:c.lon,bearing,pitch:mapPitch,h};vector.jumpTo({...(zoomChanged&&z!=null?{zoom:z}:{}),center:[c.lon,c.lat],bearing,pitch:mapPitch,padding:{top:h/3,bottom:0,left:0,right:0}},{nauticGPS:gpsMove});window.nauticNorthBearing?.(vector.getBearing());positionBoat();
 }

 function settings(next,preferOnline=false){options=next||{...read(),mapPalette:window.nauticActivePalette?.()||'liberty'};const explicitOnline=preferOnline===true&&navigationMapEngine(options.mapEngine)==='vector';if(explicitOnline){diagnostic?.resumeNetwork?.();if(typeof chartFlightActive!=='undefined'&&chartFlightActive){paletteDeferred=false;cancelChartFlight(true);}}if(typeof chartFlightActive!=='undefined'&&(chartFlightActive||!explicitOnline&&vector?.isMoving?.())&&navigationMapEngine(options.mapEngine)==='vector'){paletteDeferred=vectorPalette!==desiredChartPalette()||(typeof vectorSatellite!=='undefined'&&vectorSatellite!==(options.mapSatellite===true))||(typeof vectorRaster!=='undefined'&&vectorRaster!==(options.mapSatellite===true?null:options.mapRaster||null));return;}if(window.nauticStartupPending){window.nauticChartSelection?.('none');return;}if(typeof pendingStart!=='undefined'&&pendingStart===request&&pendingStart!==0&&navigationMapEngine(options.mapEngine)==='vector'&&!explicitOnline){if(vector&&!chartPack)paletteDeferred=vectorPalette!==desiredChartPalette()||vectorSatellite!==(options.mapSatellite===true)||vectorRaster!==(options.mapSatellite===true?null:options.mapRaster||null);return;}window.nauticChartSelection?.(options.mapEngine);lastQuery=0;signButton.hidden=!signsEnabled()||!signs.length||!signIndicatorNearGps();const engine=navigationMapEngine(options.mapEngine);if(engine!=='vector'){chartPack=null;localNotice.hidden=true;directResumeView=null;if(typeof chartFlightActive!=='undefined'&&chartFlightActive){paletteDeferred=false;cancelChartFlight(true);}request++;failed=false;active=false;host.style.display='none';$('map').style.visibility='visible';if(vector){window.nauticWaterOnly?.detach(vector);vector.remove();vector=null;}if(engine==='legacy')window.nauticRestoreLegacy?.();else{window.nauticClearChart?.();window.nauticStartupChartState?.('none');}}else if(explicitOnline&&(chartPack||vectorLocal||failed||!vector)){
  const view=chartView();chartPack=null;paletteDeferred=false;localNotice.disabled=true;cancelStartupFlight();cancelChartFlight(true);switchTo(view,false,true);
 }else if(vector&&!chartPack&&(vectorPalette!==desiredChartPalette()||(typeof vectorSatellite!=='undefined'&&vectorSatellite!==(options.mapSatellite===true))||(typeof vectorRaster!=='undefined'&&vectorRaster!==(options.mapSatellite===true?null:options.mapRaster||null)))){
  const view={center:vector.getCenter(),zoom:vector.getZoom(),bearing:vector.getBearing(),pitch:vector.getPitch(),padding:vector.getPadding?.(),preserveCamera:true};request++;active=false;failed=false;window.nauticWaterOnly?.detach(vector);window.nauticCloseVectorAISPopups?.();vector.remove();vector=null;lastCamera=null;lastRender='';start(view,vectorLocal,explicitOnline);
 }else if(!vector){failed=false;start();}else if(active){if(!startupGlobe)applyGlobe(vector,chartProjection());syncGlobeOverlays();}if(options.mapProjection!=='globe')globeOverviewPending=false;if(active&&vector?.getLayer('nautic-works')){const sizes=I.expression(Number(options.waterwayIconSize)||120);for(const layer of ['nautic-works','nautic-signs'])if(vector.getLayer(layer))vector.setLayoutProperty(layer,'icon-size',sizes);}lastRender='';renderWorks();paintWalkRoute(true);paintFerryRoutes();}
 window.nauticApplyNavigation=settings;
 window.nauticRetryVectorStartup=()=>{failed=true;settings(options,true);};
 window.addEventListener('nauticstartupmap',()=>{
  const measure=(label,fn)=>diagnostic?.measure?diagnostic.measure(label,fn):fn();
  measure('Mémoriser la vue',rememberChartView);measure('Positionner le bateau',positionBoat);
  measure('Ouvrages · démarrage',updateWorks);measure('Panneaux · démarrage',updateSigns);
  measure('PK · démarrage',updatePk);measure('Animation GPS · démarrage',startupGPSFlight);
 });
 window.nauticApplyMapPitch=()=>{
  if(!vector||chartFlightActive)return;
  if(mapPitch>=75&&window.NauticRace?.active?.()&&vector.getZoom()<8){window.nauticAISLand80?.();return;}
  if(mapPitch>=75){steepLandingProjection=true;applyGlobe(vector,'mercator');}
  vector.setPitch(mapPitch);
  lastCamera=null;
 };
 window.addEventListener('nauticvisibility', () => {
  if (!destinationButton.classList.contains('nautic-hidden')) return;
  selection=null;
  showDestination(tripSummary());
 });
 window.addEventListener('nauticmapidle',()=>{sync();setTimeout(updateWorks,1200);});
 window.nauticEvery(()=>{
  const today=notices.dateInFrance();
  if(today!==noticeDay){noticeDay=today;renderTrip();}
  else if(impacts.length)renderTrip();
  else checkNavigationNotices();
 },60000,true);
 window.nauticEvery(()=>{if(attachDeparture())renderTrip();},1500,true);
 window.nauticEvery(sync,350,true);let routeCount=-1;window.nauticEvery(()=>{if(active&&vector&&points.length!==routeCount){routeCount=points.length;vector.getSource('nautic-route')?.setData(routeData());}updateWorks();updateSigns();},3000,true);
 new ResizeObserver(()=>{vector?.resize();sync();}).observe(wrap);
 function worksCollectionEnabled(){return !window.nauticStartupPending&&!window.nauticStartupChartHidden&&navigationMapEngine(options.mapEngine)!=='none'&&options.waterwayWorks!==false&&window.NauticChartLayers?.enabled('works')!==false;}
 function selectedSignature(){return W.categories.filter(([key])=>key!=='notice'&&options.waterwayTypes?.[key]!==false).map(([key])=>key).join(',');}
 function selectWorkPoint(point){
  const chosen={lat:point.lat,lon:point.lng};if(validPoint(chosen))selectedMapPoint=chosen;
  if(!worksCollectionEnabled())return;
  selectedWorkPoint={lat:point.lat,lon:point.lng};
  lastWorksCompute=0;
  updateWorks();
 }
 map?.on('moveend',()=>{if(!active)viewportWorks();});
 map?.on('click', e => {
  if (active) return;
  if(window.nauticSelectAISPoint?.({lat:e.latlng.lat,lon:e.latlng.lng}))return;
  if (selection) selectDestination(e.latlng);
  else selectWorkPoint(e.latlng);
 });
 function workArea(){
  const radius=Math.max(1000,Math.min(100000,Number(options.waterwayRadius)||5000));
  return {p:selectedWorkPoint||stableFix||latest,radius,selected:!!selectedWorkPoint};
 }
 function visibleWorks({p,radius,selected}){
  if(!data||!p)return [];
  const items=selected?data.items.map(item=>({...item,distance:W.distance(p,item),mode:'proximité'}))
   .filter(item=>item.distance<=radius).sort((a,b)=>a.distance-b.distance):W.nearby(data,p,radius,null,true);
  return items.filter(item=>item.category!=='notice'&&options.waterwayTypes?.[item.category||W.categoryOf(item.type)]!==false);
 }
 function query(p,r,all=false){
  const area=`(around:${r},${p.lat},${p.lon})`,local=`(around:${Math.min(r,11500)},${p.lat},${p.lon})`,chosen=new Set(all?W.categories.map(([key])=>key):selectedSignature().split(',')),parts=[];
  if(all)parts.push(`nwr[\"seamark:type\"=notice]${area};nwr[~\"^seamark:notice:([0-9]+:)?category$\"~\".+\"]${area};`);
  if(chosen.has('lock'))parts.push(`nwr[waterway=lock_gate]${area};way[waterway][lock=yes]${area};`);
  if(chosen.has('port'))parts.push(`nwr[leisure=marina]${area};nwr[harbour~"^(yes|marina)$"]${area};nwr[industrial=port]${area};nwr["seamark:type"=harbour]${area};`);
  if(chosen.has('halt'))parts.push(`nwr[mooring][mooring!~"^(no|private)$"]${area};`);
  if(chosen.has('dam'))parts.push(`nwr[waterway=dam]${area};`);
  if(chosen.has('weir'))parts.push(`nwr[waterway=weir]${area};`);
  if(chosen.has('tunnel'))parts.push(`way[waterway][tunnel][tunnel!=no]${area};`);
  if(chosen.has('slipway'))parts.push(`nwr[leisure=slipway]${area};`);
  if(chosen.has('bridge'))parts.push('way(around.water:40)[bridge][bridge!=no][highway];way(around.water:40)[bridge][bridge!=no][railway];'+`nwr["seamark:type"=bridge]${area};`);
  // Only point centres cross the network for distant features; detailed geometry stays local.
  return `[out:json][timeout:45];way[waterway~"^(canal|river|fairway)$"]${chosen.has('bridge')?area:local}->.water;way[waterway~"^(canal|river|fairway)$"]${local}->.network;(${parts.join('')})->.poi;.poi out center;(.network;${chosen.has('bridge')?'way(around.network:40)[bridge][bridge!=no][highway];way(around.network:40)[bridge][bridge!=no][railway];':''});out body geom;`;
 }
 let worksTask=null,workRequestSequence=0,workNoticeUntil=0;
 const workRequests=new Map();
 window.nauticMapWorksResult=raw=>{
  let result;try{result=JSON.parse(raw);}catch(_){return;}
  const pending=workRequests.get(result.request);if(!pending)return;
  workRequests.delete(result.request);clearTimeout(pending.timer);
  if(result.error){const error=Error(result.error);error.retryAt=Number(result.retryAt)||0;pending.reject(error);}else pending.resolve({elements:result.elements});
 };
 async function fetchWorks(queryText){
  if(native?.searchMapWorks)return new Promise((resolve,reject)=>{
   const request=++workRequestSequence;
   const timer=setTimeout(()=>{workRequests.delete(request);reject(Error('délai dépassé'));},65000);
   workRequests.set(request,{resolve,reject,timer});
   try{native.searchMapWorks(request,queryText);}catch(error){clearTimeout(timer);workRequests.delete(request);reject(error);}
  });
  const errors=[];
  for(const endpoint of ['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter']){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
   try{
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(queryText),signal:controller.signal});
    if(!response.ok){const error=Error('HTTP '+response.status);if(response.status===429){const retry=response.headers?.get('Retry-After'),seconds=Number(retry);error.retryAt=Math.max(Date.now()+120000,retry&&Number.isFinite(seconds)?Date.now()+seconds*1000:Date.parse(retry)||0);}throw error;}
    const result=await response.json();if(!Array.isArray(result.elements)||result.remark)throw Error('réponse incomplète');return result;
   }catch(error){if(error.retryAt)throw error;errors.push(error.name==='AbortError'?'délai dépassé':error.message);}
   finally{clearTimeout(timer);}
  }
  throw Error(errors.join(' / '));
 }
 const tileRequests=new Map();let tileSequence=0;
 window.nauticNavigationTileResult=raw=>{
  let result;try{result=JSON.parse(raw);}catch(_){return;}
  const pending=tileRequests.get(result.request);if(!pending)return;
  tileRequests.delete(result.request);clearTimeout(pending.timer);
  if(result.error){const error=Error(result.error);error.retryAt=result.retryAt;pending.reject(error);}else pending.resolve(result);
 };
 function fetchTile(tile,force,queryText=null){return new Promise((resolve,reject)=>{
  const request=++tileSequence,timer=setTimeout(()=>{tileRequests.delete(request);reject(Error('mise à jour interrompue · reprise au prochain essai'));},95000);
  tileRequests.set(request,{resolve,reject,timer});
  try{native.syncNavigationTile(request,tile.id,queryText||query(tile,tile.radius,true).replace('[timeout:45]','[timeout:18]'),force);}
  catch(error){clearTimeout(timer);tileRequests.delete(request);reject(error);}
 });}
 // Small, separately cached OSM kilometrage cell. Never fetch for the
 // viewed/remote map point: the indication belongs to the actual GPS.
 let sounderPk=null;
 window.nauticSounderPk=gps=>sounderPk&&Date.now()-sounderPk.time<15000&&Math.hypot((gps.lat-sounderPk.gps.lat)*111320,(gps.lon-sounderPk.gps.lon)*111320*Math.cos(gps.lat*Math.PI/180))<=35?sounderPk.pk:null;
 let pkFix=null,pkCell=null,pkEntry=null,pkModel=null,pkPending=null,pkRetryAt=0,pkRenderedAt=0,pkPrevious=null,pkDirection=0;
 const pkAge=7*86400000;
 const pkTr=fr=>window.NauticCatalog?.uiText(fr)||fr;
 function pkCellFor(p){
  const y=Math.floor((p.lat+90)/.05),x=Math.floor((p.lon+180)/.075);
  return {id:'pk-'+y+'-'+x,lat:(y+.5)*.05-90,lon:(x+.5)*.075-180,radius:6500};
 }
 function pkQuery(cell){
  const area='(around:'+cell.radius+','+cell.lat+','+cell.lon+')';
  return '[out:json][timeout:18];(way[waterway~"^(canal|river|fairway)$"]'+area+';node["seamark:distance_mark:distance"]["seamark:distance_mark:units"]'+area+';node[waterway=milestone][distance]'+area+';node[waterway=milestone]["river:waterway_distance"]'+area+';);out body geom;';
 }
 function pkRead(cell){
  try{const read=()=>native?.readNavigationTile?.(cell.id);const raw=window.NauticStartupDiagnostics?.measure?window.NauticStartupDiagnostics.measure('Lecture SQLite · PK',read):read();const entry=JSON.parse(raw||localStorage.getItem('nautic-'+cell.id)||'null');
   return entry?.id===cell.id&&Array.isArray(entry.elements)?entry:null;
  }catch(_){return null;}
 }
 // Read only existing kilometrage data. Do not fetch a remote PK or change the real GPS.
 window.nauticPostcardPkAt=p=>{
  if(!validPoint(p))return null;
  try{const entry=pkRead(pkCellFor(p));if(!entry)return null;const result=calc.pkIndex(entry.elements).locate(p);return Number.isFinite(result?.pk)?result.pk:null;}catch(_){return null;}
 };
 function pkInstall(entry){pkEntry=entry;pkModel=entry?calc.pkIndex(entry.elements):null;pkRenderedAt=0;}
 function pkNavigationVisible(){return !window.nauticStartupPending&&!window.nauticStartupChartHidden&&navigationMapEngine(options.mapEngine)!=='none'&&!window.nauticMapFreePan&&!window.nauticMapInteracting&&!window.nauticLandRoute?.active?.();}
 function pkRender(force=false){
  const p=pkFix,now=Date.now(),valid=validPoint(p)&&Number.isFinite(p.acc)&&p.acc>=0&&p.acc<=50&&now-p.t<=60000&&now>=p.t-5000;
  pkReadout.hidden=!valid||!pkNavigationVisible();
  if(pkReadout.hidden){sounderPk=null;return;}
  if(!force&&now-pkRenderedAt<4000)return;
  pkRenderedAt=now;
  let result=null;try{result=pkModel?.locate(p,pkDirection)||null;}catch(_){}
  sounderPk=Number.isFinite(result?.pk)?{time:now,gps:{lat:p.lat,lon:p.lon},pk:result.pk}:null;
  if(result?.pk!=null){
   if(pkPrevious&&pkPrevious.waterway===result.waterway&&Math.abs(result.pk-pkPrevious.pk)>Math.max(.02,p.acc/1000)){
    pkDirection=Math.sign(result.pk-pkPrevious.pk);pkPrevious={pk:result.pk,waterway:result.waterway};
   }else if(!pkPrevious||pkPrevious.waterway!==result.waterway){pkPrevious={pk:result.pk,waterway:result.waterway};pkDirection=0;}
   if(result.low&&result.high){const marker=pkDirection<0?result.high:result.low;result.reference=marker.pk;result.distance=marker.distance;result.signedDistance=pkDirection<0?-marker.distance:marker.distance;}
  }else if(!result||pkPrevious?.waterway!==result.waterway){pkPrevious=null;pkDirection=0;}
  const lang=window.NauticCatalog?.language()||'fr',locale={fr:'fr-FR',en:'en-GB',nl:'nl-NL',it:'it-IT',es:'es-ES',de:'de-DE'}[lang]||'fr-FR';
  const format=(x,d)=>x.toLocaleString(locale,{maximumFractionDigits:d});
  const metres=x=>format(Math.round(x/10)*10,0)+' m';
  if(result?.pk!=null){
   pkReadout.textContent='PK ≈ '+format(result.pk,p.acc<10?3:2)+' · '+format(result.reference,3)+(result.signedDistance<0?' − ':' + ')+metres(result.distance);
   pkReadout.title=pkTr('PK interpolé · distance estimée sur la voie d’eau · OpenStreetMap');
  }else if(result){
   pkReadout.textContent=pkTr('Repère PK')+' '+format(result.reference,3)+' · ≈ '+metres(result.distance);
   pkReadout.title=pkTr('Repère cartographié · distance estimée, PK actuel non calculable');
  }else{
   pkReadout.textContent='PK —';pkReadout.title=pkTr('PK non renseigné ou position trop éloignée du réseau cartographié');
  }
 }
 async function updatePk(){
  if(window.nauticFlightPriority)return;
  const p=pkFix;
  if(document.hidden||!validPoint(p)||!Number.isFinite(p.acc)||p.acc<0||p.acc>50||Date.now()-p.t>60000||!pkNavigationVisible()){pkRender(true);return;}
  const cell=pkCellFor(p);
  if(pkCell?.id!==cell.id){pkCell=cell;pkRetryAt=0;pkInstall(pkRead(cell));}
  pkRender();
  if(pkPending||busy||window.nauticDataUpdating||Date.now()<Math.max(pkRetryAt,workNoticeUntil)||pkEntry&&Date.now()-pkEntry.updated<pkAge)return;
  pkPending=cell.id;pkRetryAt=Date.now()+10*60000;
  try{
   let entry;
   if(native?.syncNavigationTile){entry=(await fetchTile(cell,false,pkQuery(cell))).entry;}
   else{const response=await fetchWorks(pkQuery(cell));entry={id:cell.id,updated:Date.now(),elements:response.elements};try{localStorage.setItem('nautic-'+cell.id,JSON.stringify(entry));}catch(_){}}
   if(pkCell?.id===cell.id&&entry?.id===cell.id&&Array.isArray(entry.elements)){pkInstall(entry);pkRender(true);}
  }catch(error){if(/429|pause serveur/i.test(error.message))workNoticeUntil=Math.max(workNoticeUntil,Date.now()+120000,Number(error.retryAt)||0);/* keep the validated cache, or show PK unavailable */}
  finally{pkPending=null;}
 }
 window.addEventListener('nauticgpsfix',e=>{pkFix=e.detail;updatePk();});
 window.addEventListener('nautic-language-change',()=>pkRender(true));
 for(const event of ['nauticmapbusy','nauticmapidle','nauticmapfollow','nautictidalviewport','nauticlandroutechange'])window.addEventListener(event,()=>pkRender(true));
 window.nauticEvery(updatePk,5000,true);
  async function updateLocalWorks(area,force){
  const D=window.NauticLocalData,plan=D.tiles(area.p,Math.min(area.radius,8000));
  const pendingKey='nautic-local-data-pending';
  // Re-read the full area on resume: completed lots remain visible and are skipped by sync.
  const savePending=rows=>{const raw=JSON.stringify(rows);try{native?.writeSetting(pendingKey,raw);}catch(_){}try{localStorage.setItem(pendingKey,raw);}catch(_){}};
  savePending(plan);
  let remaining=[...plan];const collected=localTileEntries;
  // Render every saved lot first, even if it now needs an update.
  const measure=(label,fn)=>window.NauticStartupDiagnostics?.measure?window.NauticStartupDiagnostics.measure(label,fn):fn();
  const read=id=>{try{return measure('Lecture SQLite · ouvrages',()=>JSON.parse(native.readNavigationTile(id)||'null'));}catch(_){return null;}};
  function remember(entry){
   if(!entry||!Array.isArray(entry.elements))return false;
   collected.delete(entry.id);collected.set(entry.id,entry);
   for(const [key,row] of signMemory)if(row.tile.workId===entry.id&&!row.dedicated)signMemory.delete(key);
   while(collected.size>32)collected.delete(collected.keys().next().value);
   return true;
  }
  function rebuild(){
   data=measure('Reconstruction du réseau des ouvrages',()=>W.parse([...collected.values()].flatMap(row=>row.elements)));
   const dates=new Map();for(const saved of collected.values())for(const e of saved.elements){const key=e.type+'/'+e.id;dates.set(key,Math.max(dates.get(key)||0,saved.updated||0));}
   for(const item of data.items)item.updated=dates.get(item.id)||0;
   lastList=measure('Calcul des ouvrages visibles',()=>visibleWorks(workArea()));lastRender='';renderWorks();
   // Recompose all remembered sources, never replace the regional signs while a work lot arrives.
   measure('Recomposition des panneaux',()=>updateSigns(false,true));
  }
  const initial=new Map();let changed=false;
  for(const tile of plan){const entry=read(tile.id);if(remember(entry)){initial.set(tile.id,entry);changed=true;}}
  // The initial loop is synchronous: intermediate renders could never reach the screen.
  if(changed)rebuild();
  // Reuse only fresh, complete validated snapshots; missing or stale lots must be checked again.
  function readForSync(id){const entry=initial.get(id);return entry?.id===id&&entry.complete!==false&&Number.isFinite(entry.updated)&&Date.now()-entry.updated<=D.age?entry:read(id);}

  window.nauticSetDataUpdating?.(true);
  try{
   await D.sync({plan,force,read:readForSync,fetch:fetchTile,shouldContinue:worksCollectionEnabled,
    checkpoint:id=>{remaining=remaining.filter(tile=>tile.id!==id);savePending(remaining);updateDataCounter();},
    progress:step=>{if(step.entry&&step.entry!==initial.get(step.tile.id)&&remember(step.entry))rebuild();notice(`Base locale · ${step.done}/${step.total} · ${step.source} · aperçus caméra suspendus`);},
    delay:()=>new Promise(resolve=>setTimeout(resolve,5500))});
   if(!worksCollectionEnabled()||remaining.length)return false;
   cache={center:area.p,radius:Math.min(area.radius,8000),signature:selectedSignature(),time:Date.now(),elements:[...collected.values()].flatMap(row=>row.elements)};
   notice(`Base locale actualisée · ${lastList.length} ouvrages · zone limitée à ${plan.length} lots`);
   return true;
  }catch(error){
   workNoticeUntil=Math.max(workNoticeUntil,Date.now()+120000,Number(error.retryAt)||0);
   notice('Ouvrages · '+(/429|pause serveur/i.test(error.message)?'serveur en pause':error.message)+' · lots validés conservés');
   return false;
  }finally{updateDataCounter();window.nauticSetDataUpdating?.(false);}
 }
 async function updateWorks(force=false){
  if(window.nauticFlightPriority&&!force)return;
  if(!worksCollectionEnabled()){status.hidden=true;renderWorks();return;}
  status.hidden=false;
  if(busy){if(force){await worksTask;return updateWorks(true);}return;}
  if(Date.now()<workNoticeUntil)return;
  const area=workArea(),{p,radius}=area;
  if(!p){notice('Ouvrages · attente GPS');return;}
  if(data&&(force||Date.now()-lastWorksCompute>7000)){lastWorksCompute=Date.now();lastList=visibleWorks(area);lastRender='';renderWorks();}
  const signature=selectedSignature();
  if(!signature){lastList=[];renderWorks();notice('Aucun type d’ouvrage sélectionné');return;}
  const now=Date.now(),queryRadius=native?.syncNavigationTile&&window.NauticLocalData?Math.min(radius,8000):radius,usable=cache&&cache.signature===signature&&W.distance(cache.center,p)+queryRadius<=cache.radius+1000;
  if(!force&&usable&&now-cache.time<86400000){notice(`Ouvrages · ${lastList.length} · ${queryRadius/1000} km · cache`);return;}
  if(!force&&now-lastQuery<(selectedWorkPoint?15000:120000))return;
  if(native?.syncNavigationTile&&window.NauticLocalData){
   busy=true;lastQuery=now;
   worksTask=updateLocalWorks(area,force).finally(()=>{busy=false;});return worksTask;
  }
  busy=true;lastQuery=now;notice('Actualisation des ouvrages… · données précédentes conservées');
  worksTask=(async()=>{
   try{
    const json=await fetchWorks(query(p,radius+1500).replace('[timeout:45]','[timeout:18]'));
    if(!Array.isArray(json.elements)||json.remark)throw Error('réponse incomplète');
    cache={center:{lat:p.lat,lon:p.lon},radius,signature,time:Date.now(),elements:json.elements};
    workRegions=[cache,...workRegions.filter(row=>W.distance(row.center,cache.center)>500)].slice(0,6);
    data=W.parse(workRegions.flatMap(row=>row.elements));
    try{localStorage.setItem('nautic-work-regions',JSON.stringify(workRegions));localStorage.setItem('nautic-waterways-cache',JSON.stringify(cache));}catch(_){}
    lastList=visibleWorks(workArea());lastRender='';renderWorks();
    notice('Ouvrages · '+lastList.length+' · actualisés à '+new Date().toLocaleTimeString('fr-FR'));
   }catch(error){workNoticeUntil=Math.max(workNoticeUntil,Date.now()+(/429|pause serveur/i.test(error.message)?120000:20000),Number(error.retryAt)||0);notice('Actualisation impossible · '+error.message+(data?' · cache conservé':''));}
   finally{busy=false;}
  })();
  return worksTask;
 }
 diagnostic?.vectorMark?.('Préparation des couches, AIS et ouvrages');
 const signCacheKey='nautic-sign-cache-v2';
 let signCache=[],signs=[],signRequest=null,signStatus='idle',signError='',signCoverage={complete:0,total:0};
 // RPP de l’Erdre, article 21 : un panneau à messages variables à chaque entrée.
 // Repères d'approche tirés des lieux de prises de vue géoréférencées Wikimedia,
 // et non coordonnées relevées des panneaux. Ne pas en faire des points de navigation.
 const nantesSignSource='https://www.edenn.fr/wp-content/uploads/2024/12/Reglement-Particulier-de-Police-de-lErdre.pdf';
 const nantesSigns=[
  {id:'rpp-erdre/saint-felix-nord',lat:47.22155,lon:-1.55201,name:'Signalisation du tunnel Saint-Félix — nord (repère indicatif)',positionSource:'https://commons.wikimedia.org/wiki/File:Tunnel_Saint_F%C3%A9lix_Nantes.jpg'},
  {id:'rpp-erdre/saint-felix-sud',lat:47.21734,lon:-1.54833,name:'Signalisation du tunnel Saint-Félix — sud (repère indicatif)',positionSource:'https://commons.wikimedia.org/wiki/File:960_-_Canal_Saint-F%C3%A9lix_RdV_de_l%27Erdre_-_Nantes.jpg'}
 ].map(p=>({...p,type:'Panneau',category:'notice',notice:[],officialApproach:true,source:nantesSignSource,noticeText:'Signalisation à messages variables et feux signalés par le règlement. Position du panneau non relevée ; repère de secteur seulement. État des feux et messages non disponibles dans CheersBoat.'}));
 const regionalSigns=window.NauticSignsIdf;
 const regionEntry=regionalSigns?{items:W.parse(regionalSigns.elements).items.map(p=>({...p,updated:Date.parse(regionalSigns.date)||0}))}:null;
 function isIdfView(area){
  if(!regionalSigns)return false;
  const x=(area.west+area.east)/2,y=(area.south+area.north)/2;
  return regionalSigns.rings.reduce((inside,ring)=>{
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,ay]=ring[i],[bx,by]=ring[j];
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
   }
   return inside;
  },false);
 }

 diagnostic?.vectorMark?.('Décodage des panneaux locaux');
 try{
  const cached=JSON.parse(localStorage.getItem(signCacheKey)||'null');
  if(Array.isArray(cached))signCache=cached.filter(entry=>entry?.bounds&&Array.isArray(entry.items));
 }catch(_){}
 diagnostic?.vectorMark?.('Lecture du cache des panneaux');
 // The old viewport cache is retained as a fallback; new sign cells are permanent.
 const signMemory=new Map(),signRefresh=new Set(),signRetry=new Map();
 let nextSignLookupAt=0;
 function rememberSignCell(tile,entry){
  signMemory.delete(tile.id);signMemory.set(tile.id,{tile,...entry});
  while(signMemory.size>128)signMemory.delete(signMemory.keys().next().value); // RAM only, never disk
  return signMemory.get(tile.id);
 }
 function readSignCell(tile){
  if(signMemory.has(tile.id))return signMemory.get(tile.id);
  let entry=null;
  const read=id=>window.NauticStartupDiagnostics?.measure?window.NauticStartupDiagnostics.measure('Lecture SQLite · panneaux',()=>native?.readNavigationTile?.(id)):native?.readNavigationTile?.(id);
  try{entry=JSON.parse(read(tile.id)||localStorage.getItem('nautic-'+tile.id)||'null');}catch(_){}
  if(entry?.id===tile.id&&entry.complete===true&&(Array.isArray(entry.elements)||Array.isArray(entry.items))){
   const items=entry.items||W.parse(entry.elements).items.filter(p=>p.category==='notice');
   return rememberSignCell(tile,{complete:true,updated:entry.updated,items:items.map(p=>({...p,updated:entry.updated})),dedicated:true});
  }
  // Existing work lots already contain signs; even a partial lot is useful offline.
  try{
   const work=localTileEntries.get(tile.workId)||JSON.parse(read(tile.workId)||'null');
   if(work&&Array.isArray(work.elements)){
    const items=W.parse(work.elements).items.filter(p=>p.category==='notice').map(p=>({...p,updated:work.updated}));
    // A work lot is a radius query, not complete coverage of the rectangular sign cell.
    return rememberSignCell(tile,{complete:false,updated:work.updated,items,dedicated:false});
   }
  }catch(_){}
  return rememberSignCell(tile,{complete:false,items:[],dedicated:false});
 }
 function signsEnabled(){return !window.nauticStartupPending&&!window.nauticStartupChartHidden&&navigationMapEngine(options.mapEngine)!=='none'&&window.NauticChartLayers?.enabled('works')!==false&&options.waterwayTypes?.notice!==false;}
 function mapWorks(){
  if(navigationMapEngine(options.mapEngine)==='none'||window.NauticChartLayers?.enabled('works')===false)return [];
  // Data visibility must not depend on whether the status/list button is hidden.
  return [...new Map([...(options.waterwayWorks===false?[]:lastList),...(signsEnabled()?signs:[])].map(item=>[item.id,item])).values()];
 }
 function signArea(){
  const chart=active&&vector?vector:map,bounds=chart?.getBounds(),center=chart?.getCenter();
  if(!bounds)return null;
  const area={south:bounds.getSouth(),west:bounds.getWest(),north:bounds.getNorth(),east:bounds.getEast()};
  if(!Object.values(area).every(Number.isFinite))return null;
  // At extreme zoom/pitch the visible footprint may be tiny or extend to the horizon.
  // Keep a useful nearby search/list even when the map displays only a few metres.
  const lat=center?.lat,lon=center?.lng??center?.lon,zoom=chart?.getZoom?.();
  if(Number.isFinite(lat)&&Number.isFinite(lon)&&zoom>=14){
   const dy=.009,dx=dy/Math.max(.25,Math.cos(lat*Math.PI/180));
   return {south:Math.max(-90,Math.max(lat-.035,Math.min(area.south,lat-dy))),north:Math.min(90,Math.min(lat+.035,Math.max(area.north,lat+dy))),west:Math.max(-180,Math.max(lon-.055,Math.min(area.west,lon-dx))),east:Math.min(180,Math.min(lon+.055,Math.max(area.east,lon+dx)))};
  }
  return area;
 }
 function containsSignArea(outer,inner){
  return outer.south<=inner.south&&outer.west<=inner.west&&outer.north>=inner.north&&outer.east>=inner.east;
 }
 function signIndicatorNearGps(){
  const gps=typeof latest!=='undefined'?latest:null,chart=active&&vector?vector:map,c=chart?.getCenter();
  return !!(gps&&c&&Number.isFinite(gps.lat)&&Number.isFinite(gps.lon)&&W.distance(gps,{lat:c.lat,lon:c.lng})<=5000);
 }
 function displaySigns(entry,area){
  const center={lat:(area.south+area.north)/2,lon:(area.west+area.east)/2};
  // A missing remote cache must never erase the locally cached waterway signs.
  const local=(data?.items||[]).filter(item=>item.category==='notice');
  const combined=[...new Map([...local,...(entry?.items||[])].map(item=>[item.id,item])).values()];
  signs=combined.filter(item=>containsSignArea(area,{
   south:item.lat,north:item.lat,west:item.lon,east:item.lon
  })).map(item=>({...item,distance:W.distance(center,item)})).sort((a,b)=>a.distance-b.distance);
  signButton.hidden=!signsEnabled()||!signs.length;
  renderWorks();
 }
 let nativeSigns=null,nativeSignSequence=0;
 window.nauticMapSignsResult=raw=>{
  if(!nativeSigns)return;
  const result=JSON.parse(raw);
  if(result.request!==nativeSigns.request)return;
  const pending=nativeSigns;
  nativeSigns=null;
  if(result.error){const error=Error(result.error);error.retryAt=Number(result.retryAt)||0;pending.reject(error);}
  else pending.resolve(result.elements);
 };
 async function fetchSigns(bounds,force=false){
  if(native?.searchMapSigns){
   const elements=await new Promise((resolve,reject)=>{
    const request=++nativeSignSequence;
    nativeSigns={request,resolve,reject};
    try{if(native.searchMapSignTile&&bounds.id)native.searchMapSignTile(request,bounds.id,bounds.south,bounds.west,bounds.north,bounds.east,force);else native.searchMapSigns(request,bounds.south,bounds.west,bounds.north,bounds.east);}
    catch(error){nativeSigns=null;reject(error);}
   });
   return W.parse(elements).items.filter(item=>item.category==='notice');
  }

  const area=`(${bounds.south},${bounds.west},${bounds.north},${bounds.east})`;
  const query=`[out:json][timeout:15];(nwr["seamark:type"="notice"]${area};nwr[~"^seamark:notice:([0-9]+:)?category$"~".+"]${area};);out center;`;
  const errors=[];
  for(const service of ['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter']){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);
   try{
    const response=await fetch(service+'?data='+encodeURIComponent(query),{signal:controller.signal});
    if(!response.ok){const error=Error('HTTP '+response.status);if(response.status===429){const retry=response.headers?.get('Retry-After'),seconds=Number(retry);error.retryAt=Math.max(Date.now()+120000,retry&&Number.isFinite(seconds)?Date.now()+seconds*1000:Date.parse(retry)||0);}throw error;}
    const data=await response.json();
    if(!Array.isArray(data.elements)||data.remark)throw Error('réponse incomplète');
    return W.parse(data.elements).items.filter(item=>item.category==='notice');
   }catch(error){
    if(error.retryAt)throw error;
    errors.push(error.name==='AbortError'?'délai dépassé':error instanceof TypeError?'connexion réseau':error.message);
   }finally{clearTimeout(timer);}
  }
  throw Error([...new Set(errors)].join(' / '));
 }
 function updateSigns(force=false,localOnly=false){
  if(window.nauticFlightPriority&&!force)return;
  const area=signArea();
  if(!signsEnabled()||!area){signButton.hidden=true;return;}
  const tiles=window.NauticLocalData?.signTiles(area)||[],idf=isIdfView(area);
  const known=tiles.map(readSignCell);signCoverage={complete:known.filter(e=>e.complete).length,total:tiles.length};
  const overlaps=row=>row.south<=area.north&&row.north>=area.south&&row.west<=area.east&&row.east>=area.west;
  const legacy=signCache.filter(row=>overlaps(row.bounds)).slice().reverse().flatMap(row=>row.items);
  const saved=[...signMemory.values()].filter(row=>overlaps(row.tile)).sort((a,b)=>(a.updated||0)-(b.updated||0)).flatMap(row=>row.items);
  // Bundle and previously collected signs are usable immediately, irrespective of network or GPS.
  displaySigns({items:[...(regionEntry?.items||[]),...nantesSigns,...legacy,...saved]},area);
  signStatus=idf?'idf':tiles.length?'ready':'zoom';
  const approximateCount=signs.filter(p=>p.officialApproach).length;
  signButton.textContent=(idf?'Panneaux IDF · ':'Panneaux locaux · ')+(signs.length-approximateCount)+(approximateCount?' + ≈'+approximateCount:'');
  // No status/button with an empty list. Background cell collection remains active.
  signButton.hidden=!signs.length||!signIndicatorNearGps();
  if(!tiles.length){if(!idf)signButton.textContent='Panneaux · zoomer';return;}
  if(force)for(const tile of tiles)signRefresh.add(tile.id);
  if(localOnly)return;
  if(window.nauticDataUpdating){nextSignLookupAt=Math.max(nextSignLookupAt,Date.now()+6000);return;}
  if(signRequest)return signRequest;
  const now=Date.now();
  // Never expire successful cells automatically, including known-empty cells.
  // Refresh only on explicit request, or download a new cell outside the bundled IDF area.
  const tile=tiles.find((t,i)=>(signRefresh.has(t.id)||!idf&&!known[i].complete)&&(signRetry.get(t.id)||0)<=now);
  if(!tile){if(!idf&&tiles.some((t,i)=>!known[i].complete&&(signRetry.get(t.id)||0)>now)){signStatus='error';signButton.textContent=signs.length?'Panneaux · cache':'Panneaux · indisponibles';}return;}
  if(now<Math.max(nextSignLookupAt,workNoticeUntil))return;
  const forced=signRefresh.has(tile.id);
  signStatus='loading';if(!signs.length)signButton.textContent='Panneaux · recherche…';
  signRequest=fetchSigns(tile,forced).then(items=>{
   const updated=Date.now(),entry={id:tile.id,updated,complete:true,items};
   // Android writes atomically to SQLite in searchMapSignTile. Browser fallback stores each cell separately.
   if(!native?.searchMapSignTile)try{localStorage.setItem('nautic-'+tile.id,JSON.stringify(entry));}catch(_){}
   rememberSignCell(tile,{complete:true,updated,items:items.map(p=>({...p,updated})),dedicated:true});
   signRetry.delete(tile.id);
   window.nauticNavigationStats&&updateDataCounter();
  },error=>{
   const retryAt=Math.max(Date.now()+300000,Number(error.retryAt)||0);
   signRetry.set(tile.id,retryAt);signError=error.message;
   if(/429|pause serveur/i.test(error.message)){workNoticeUntil=Math.max(workNoticeUntil,retryAt);nextSignLookupAt=Math.max(nextSignLookupAt,retryAt);}
   signStatus='error';
  }).finally(()=>{
   signRefresh.delete(tile.id);signRequest=null;nextSignLookupAt=Math.max(nextSignLookupAt,Date.now()+6000);
   updateSigns();
  });
  return signRequest;
 }
 window.nauticShowSignCoverage=()=>{if(!signArea()||!signsEnabled())return false;updateSigns();showSignList(signs);return true;};
 signButton.onclick=()=>{
  if(!signArea())return;
  const retry=signStatus==='error';
  updateSigns(retry);
  if($('dialog').open)return;
  showSignList(signs);
 };
 function showSignList(list){
  const locations=list.slice(0,100).map(item=>'<button type="button" data-sign="'+esc(item.id)+'">'+
   signImage(item.notice.find(code=>window.NauticSignImages?.[code]))+
   esc(signDescription(item))+' · '+km(item.distance/1000)+' du centre</button>').join(' ');
  const message=signStatus==='idf'?'Aucun panneau recensé dans cette zone dans l’extrait Île-de-France.':signStatus==='zoom'?'Zoome sur le secteur à consulter.':signStatus==='loading'?
   'Recherche des panneaux en cours.':signStatus==='error'?
   'Recherche OpenStreetMap impossible ('+signError+'). Touche Panneaux pour réessayer.':
   signCoverage.complete<signCoverage.total?'Couverture incomplète · absence de panneau non confirmée.':'Aucun panneau recensé dans cette zone par OpenStreetMap.';
  const attribution=signStatus==='idf'?
   '<p class="muted">Île-de-France · extrait Geofabrik '+esc(regionalSigns.date)+
   ' · <a href="https://www.openstreetmap.org/copyright">© contributeurs OpenStreetMap (ODbL)</a></p>':'';
  const coverage=signCoverage.total?'<p class="muted">'+esc((window.NauticCatalog?.uiText('Cellules vérifiées')||'Cellules vérifiées')+' : '+signCoverage.complete+'/'+signCoverage.total)+'</p>':'';
  const grouped=list.length>100?'<p>100 panneaux les plus proches du centre sur '+list.length+'. Zoome pour affiner.</p>':'';
  modal('Panneaux de navigation',attribution+coverage+grouped+(list.some(p=>p.officialApproach)?'<p class="muted">≈ Repères indicatifs du règlement de l’Erdre : position exacte et état des feux non connus.</p>':'')+(locations||'<p>'+esc(message)+'</p>'));
  $('dialogContent').querySelectorAll('[data-sign]').forEach(button=>button.onclick=()=>{
   $('dialog').close();
   const item=list.find(p=>String(p.id)===button.dataset.sign);if(item?.officialApproach){showItem(item.id,item);return;}if(item)window.nauticFocusMapPoint(item);
  });
 }
 let legacyLayer=null;
 function classicMarkers(){const groups=new Map(),bounds=map.getBounds();for(const p of mapWorks()){if(!bounds.contains([p.lat,p.lon]))continue;const pixel=map.project([p.lat,p.lon],map.getZoom()),key=Math.floor(pixel.x/45)+','+Math.floor(pixel.y/45);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);}
  return [...groups.values()].map(group=>{const lat=group.reduce((s,p)=>s+p.lat,0)/group.length,lon=group.reduce((s,p)=>s+p.lon,0)/group.length,size=I.size(map.getZoom(),Number(options.waterwayIconSize)||120),type=group.length>1?'group':group[0].officialApproach?'noticeApprox':group[0].category||W.categoryOf(group[0].type);const code=group.length===1&&signIconCode(group[0]);const illustration=code?'<img class="nautic-work-sign" src="'+esc(window.NauticSignImages[code])+'" alt="" referrerpolicy="no-referrer" onload="this.previousElementSibling.hidden=true" onerror="this.hidden=true">':'';const icon=L.divIcon({className:'nautic-work-marker',html:I.svg(type)+illustration+(group.length>1?'<span>'+group.length+'</span>':''),iconSize:[size,size],iconAnchor:[size/2,size/2]});return L.marker([lat,lon],{icon}).on('click',()=>{if(group.length===1)showItem(group[0].id);else showList(group);});});
 }
 function renderWorks(){const key=JSON.stringify([active,options.waterwayWorks,options.waterwayIconSize,!active&&map?map.getBounds().toBBoxString():'',mapWorks().map(x=>[x.id,x.lat,x.lon,x.category,x.officialApproach,x.notice]).sort((a,b)=>a[0].localeCompare(b[0]))]);if(key===lastRender)return;lastRender=key;vector?.getSource('nautic-works')?.setData(worksData());vector?.getSource('nautic-signs')?.setData(worksData(true));if(legacyLayer&&map){map.removeLayer(legacyLayer);legacyLayer=null;}if(!active&&window.L&&map&&mapWorks().length)legacyLayer=L.layerGroup(classicMarkers()).addTo(map);}

 const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
 function info(p){
  const field=(label,value)=>value?'<div><span>'+label+'</span> '+esc(value)+'</div>':'';
  return '<p><b data-no-i18n>'+esc(p.name)+'</b> · <span>'+esc(p.type)+'</span></p>'+
   (Number.isFinite(p.distance)?'<div>'+esc((p.distance/1000).toFixed(2))+' km · <span>'+(p.mode==='réseau'?'par le réseau d’eau (branche à confirmer)':'à vol d’oiseau')+'</span></div>':'')+
   field('Hauteur déclarée OSM :',p.clearance)+field('Largeur déclarée :',p.width)+field('Longueur déclarée :',p.length)+field('Horaires déclarés :',p.opening);
 }
 function signImage(code){
  const image=code&&Object.hasOwn(window.NauticSignImages||{},code)&&window.NauticSignImages[code];
  return image?'<img class="nautic-sign-pictogram" src="'+esc(image)+
   '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true">':'';
 }
 function signDescription(item){
  const code=item.notice[0];
  return item.name!=='Panneau'?item.name:W.noticeDefinitions[code]||code||item.name;
 }
 function workMemoryTools(p){return '<div class="nautic-work-actions"><button type="button" id="tripWorkPoint">Itinéraire jusqu’ici</button><button type="button" id="nauticRefreshWork">↻ Rafraîchir cette fiche</button></div><small class="muted nautic-work-meta"><span>Collecte :</span> '+
  (p.updated?esc(new Date(p.updated).toLocaleString('fr-FR')):'<span>date non renseignée</span>')+'</small>';}
 function bindWorkRefresh(p){
  const content=$('dialogContent');content.dataset.workMemory=p.id;
  if($('tripWorkPoint'))$('tripWorkPoint').onclick=()=>{$('dialog').close();routeToPoint({lat:p.lat,lon:p.lon});};
  const button=$('nauticRefreshWork');if(!button)return;
  button.onclick=async()=>{
   button.disabled=true;button.textContent='Actualisation de la zone…';
   if(busy)await worksTask;
   let updated=true;
   if(native?.syncNavigationTile){busy=true;worksTask=updateLocalWorks({p:{lat:p.lat,lon:p.lon},radius:1000,selected:true},true).finally(()=>{busy=false;});updated=await worksTask;}
   else{selectedWorkPoint={lat:p.lat,lon:p.lon};await updateWorks(true);}
   if(updated===false){button.disabled=false;button.textContent='Réessayer · échec réseau, fiche conservée';return;}
   if($('dialog').open&&content.dataset.workMemory===p.id){
    const fresh=data?.items.find(item=>item.id===p.id)||p;
    // Keep the selected fiche available even when it lies outside the current map filter.
    showItem(p.id,fresh);
   }
  };
 }
 function showItem(id,override){const p=override||mapWorks().find(x=>x.id===id);if(!p)return;
  if(p.category==='notice'){
   if(p.officialApproach){
    modal('Signalisation fluviale', '<p><strong>'+esc(p.name)+'</strong></p><p>'+esc(p.noticeText)+'</p><p><a href="'+esc(p.source)+'">Règlement de police de l’Erdre · article 21</a> · <a href="'+esc(p.positionSource)+'">Repère photographique géolocalisé</a></p><button type="button" id="nauticFocusSignApproach">Voir le secteur sur la carte</button>');
    $('nauticFocusSignApproach').onclick=()=>{$('dialog').close();window.nauticFocusMapPoint(p);};return;
   }
   const details=p.notice.map(mark=>'<li>'+signImage(mark)+esc(W.noticeDefinitions[mark]||('Code OSM : '+mark))+'</li>').join('');
   modal('Panneau de navigation',workMemoryTools(p)+'<p><strong>'+esc(p.name)+'</strong></p>'+
    (details?'<ul>'+details+'</ul>':'<p>Signification non renseignée dans OpenStreetMap.</p>')+
    (p.noticeText?'<p>'+esc(p.noticeText)+'</p>':'')+
    (p.notice.some(code=>Object.hasOwn(window.NauticSignImages||{},code))?
     '<p class="muted">Illustrations de référence · <a href="https://wiki.openstreetmap.org/wiki/Seamarks/CEVNI_Notice_Marks">Catalogue CEVNI</a></p>':'')+
    '<small>Source : © contributeurs OpenStreetMap</small>');
   bindWorkRefresh(p);return;
  }
  const number=String(p.phone||'').split(';')[0].trim();
  const safePhone=/^[+0-9(). \-]{3,40}$/.test(number)?number:'';
  const website=/^https?:\/\//i.test(p.website||'')?p.website:'';
  const rateRows=[['Nuitée','night'],['Semaine','week'],['Mois','month']].filter(([,key])=>p.tariffs?.[key]);
  const rates=['port','halt'].includes(p.category)?
   '<h4>Tarifs de séjour</h4>'+
   (rateRows.length?'<table><tbody>'+rateRows.map(([label,key])=>'<tr><td data-i18n>'+label+'</td><td>'+esc(p.tariffs[key])+'</td></tr>').join('')+'</tbody></table>':'')+
   (p.charge?'<div><span>Tarification déclarée :</span> '+esc(p.charge)+'</div>':'')+
   (p.fee?'<div><span>Accès payant déclaré :</span> '+esc(p.fee)+'</div>':'')+
   (!rateRows.length&&!p.charge&&!p.fee?'<small>Tarifs non renseignés.</small>':''):'';
  modal('Ouvrage fluvial', info(p)+workMemoryTools(p)+
   (p.category==='lock'||p.vhf?'<p><strong>VHF : '+(p.vhf?'<span>canal</span> '+esc(p.vhf):'<span>canal non renseigné</span>')+'</strong></p>':'')+
   (safePhone?'<button type="button" id="waterwayCall" data-object-number="584"><span>☎ Appeler</span> '+esc(safePhone)+'</button>':'')+
   (website?'<p><a id="waterwayWebsite" data-object-number="585" href="'+esc(website)+'">Site du gestionnaire / tarifs</a></p>':'')+rates+
   '<details class="nautic-work-details"><summary>Localisation</summary><div><span>GPS (WGS84) :</span> '+Number(p.lat).toFixed(6)+', '+Number(p.lon).toFixed(6)+'</div>'+
   (p.address?'<div data-no-i18n>'+esc(p.address)+'</div>':'')+'</details>'+
   '<small class="muted nautic-work-meta"><span>Source : © contributeurs OpenStreetMap</span> · <span>Caractéristiques, tarifs et accès à confirmer.</span>'+(p.clearance?'<br><span>Hauteurs sans correction du niveau d’eau.</span>':'')+'</small>');
  bindWorkRefresh(p);
  const call=$('waterwayCall');if(call)call.onclick=()=>{if(window.NauticAndroid?.call)window.NauticAndroid.call(safePhone);else location.href='tel:'+encodeURIComponent(safePhone);};
 }
 function showList(list=lastList){modal(selectedWorkPoint?'Ouvrages autour du point choisi':'Ouvrages autour du bateau', `<p class="muted">Périmètre : ${(Number(options.waterwayRadius)||5000)/1000} km. Réseau d’eau calculé quand raccordé ; bifurcations à confirmer. Source : © contributeurs OpenStreetMap, cache ${cache?new Date(cache.time).toLocaleString('fr-FR'):'absent'}.</p>`+(list.length?list.slice(0,200).map(p=>`<button type="button" data-work="${esc(p.id)}" style="display:block;width:100%;margin:6px 0;text-align:left">${info(p)}</button>`).join(''):'<p>Aucun ouvrage disponible dans ce périmètre.</p>'));$('dialogContent').querySelectorAll('[data-work]').forEach(b=>b.onclick=()=>showItem(b.dataset.work));}status.onclick=()=>showList();
 diagnostic?.vectorMark?.('Préparation des fonctions d’ouvrages');
 try{cache=JSON.parse(localStorage.getItem('nautic-waterways-cache')||'null');if(cache&&Array.isArray(cache.elements)){try{workRegions=JSON.parse(localStorage.getItem('nautic-work-regions')||'[]').filter(row=>row?.center&&Array.isArray(row.elements)).slice(0,6);}catch(_){workRegions=[];}if(!workRegions.length)workRegions=[cache];}else cache=null;}catch(_){cache=null;}
 diagnostic?.vectorMark?.('Lecture brute des archives d’ouvrages');
 try{if(workRegions.length)data=W.parse(workRegions.flatMap(row=>row.elements));}catch(_){cache=null;}
 diagnostic?.vectorMark?.('Reconstruction du réseau archivé');
 try{if(workRegions.length&&!diagnostic?.isolated?.('legacyImport'))native?.importNavigationMemory?.(JSON.stringify(workRegions));}catch(_){}
 diagnostic?.vectorMark?.('Envoi des archives vers SQLite (hors import de fond)');
 if(routeState&&(!routeState.trip?.closedEdges||routeState.trip.restrictionVersion!==3)){
  const updated=cachedRoute(routeState.start,routeState.end,!!routeState.exactEnd);
  if(updated){Object.assign(routeState,updated);saveTrip();renderTrip();}
 }
 diagnostic?.vectorMark?.('Migration éventuelle du trajet');
 // Stored ferry paths are geographic layers, independent of expiring AIS marker/trail frames.
 let ferryGeo={type:'FeatureCollection',features:[]},ferryLegacy=null;
 function paintFerryRoutes(){
  if(active&&vector){if(ferryLegacy){ferryLegacy.remove();ferryLegacy=null;}let source=vector.getSource('nautic-ferries');if(!source){if(!ferryGeo.features.length)return;vector.addSource('nautic-ferries',{type:'geojson',data:ferryGeo});source=vector.getSource('nautic-ferries');vector.addLayer({id:'nautic-ferries-path',type:'line',source:'nautic-ferries',filter:['==','$type','LineString'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','color'],'line-width':2,'line-opacity':.6,'line-dasharray':[3,2]}});vector.addLayer({id:'nautic-ferries-ends',type:'circle',source:'nautic-ferries',filter:['==','$type','Point'],paint:{'circle-color':['get','color'],'circle-radius':3,'circle-opacity':.65}});}source?.setData(ferryGeo);
  }else if(map&&window.L&&navigationMapEngine(options.mapEngine)!=='none'){if(ferryLegacy)ferryLegacy.remove();ferryLegacy=null;if(ferryGeo.features.length){ferryLegacy=L.layerGroup().addTo(map);for(const f of ferryGeo.features)if(f.geometry.type==='LineString')L.polyline(f.geometry.coordinates.map(c=>[c[1],c[0]]),{color:f.properties.color,weight:2,opacity:.6,dashArray:'6 4',interactive:false}).addTo(ferryLegacy);}}
  else if(ferryLegacy){ferryLegacy.remove();ferryLegacy=null;}
 }
 window.nauticDrawFerryRoutes=routes=>{ferryGeo={type:'FeatureCollection',features:routes.flatMap(r=>[...(r.links||[{path:r.path}]).map(link=>({type:'Feature',properties:{mmsi:r.mmsi,color:r.color},geometry:{type:'LineString',coordinates:link.path.map(p=>[p.lon,p.lat])}})),...r.ends.map(p=>({type:'Feature',properties:{mmsi:r.mmsi,color:r.color},geometry:{type:'Point',coordinates:[p.lon,p.lat]}}))])};paintFerryRoutes();};
 window.addEventListener('nauticaisready',paintFerryRoutes);
 window.nauticAISCrossingContext=(a,b)=>{if(!active||!vector)return null;try{const layers=(vector.getStyle().layers||[]).filter(l=>l.type==='fill'&&l['source-layer']==='water').map(l=>l.id);if(!layers.length)return null;const shore=p=>{let best=null;for(const f of vector.queryRenderedFeatures(vector.project([p.lon,p.lat]),{layers})){const polygons=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[];for(const polygon of polygons)for(const ring of polygon)for(let i=1;i<ring.length;i++){const x={lon:ring[i-1][0],lat:ring[i-1][1]},y={lon:ring[i][0],lat:ring[i][1]},q=window.NauticAISMotion.project(p,x,y);if(!best||q.d<best.d)best={d:q.d,course:window.NauticAISMotion.bearing(x,y)};}}return best;};const x=shore(a),y=shore(b);if(!x||!y)return null;if(x.d>70||y.d>70)return false;const cross=window.NauticAISMotion.bearing(a,b),transverse=t=>{const angle=window.NauticAISMotion.angle(t,cross);return Math.min(angle,180-angle)>=35;};return transverse(x.course)&&transverse(y.course);}catch(_){return null;}};
 // Geographic route layers share the chart projection, including its pitch and bearing.
 let walkRoute=null,walkProgress=0,walkRenderedRoute=null,walkRenderedProgress=-1,walkLegacy=null;
 function paintWalkRoute(){
  if(!walkRoute){if(walkLegacy){walkLegacy.remove();walkLegacy=null;}if(active&&vector)vector.getSource('nautic-walk')?.setData({type:'FeatureCollection',features:[]});return;}
  const geo=window.NauticWalkGeometry?.(walkRoute,walkProgress)||{type:'FeatureCollection',features:[]};
  if(active&&vector){
   if(walkLegacy){walkLegacy.remove();walkLegacy=null;}
   let source=vector.getSource('nautic-walk');if(!source){
    vector.addSource('nautic-walk',{type:'geojson',data:geo});source=vector.getSource('nautic-walk');
    const line=['==','$type','LineString'];
    vector.addLayer({id:'nautic-walk-halo',type:'line',source:'nautic-walk',filter:line,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#073a50','line-width':7,'line-opacity':['case',['==',['get','kind'],'done'],.12,.8]}});
    vector.addLayer({id:'nautic-walk-path',type:'line',source:'nautic-walk',filter:line,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['match',['get','mode'],'car','#f5b955','#39ddff'],'line-width':4,'line-opacity':['case',['==',['get','kind'],'done'],.23,1]}});
    vector.addLayer({id:'nautic-walk-end',type:'circle',source:'nautic-walk',filter:['==','$type','Point'],paint:{'circle-radius':5,'circle-color':'#ffc95a','circle-stroke-color':'#073a50','circle-stroke-width':2}});
   }
   source?.setData(geo);
  }else if(map&&window.L&&navigationMapEngine(options.mapEngine)!=='none'){
   if(walkLegacy){walkLegacy.remove();walkLegacy=null;}
   walkLegacy=L.layerGroup().addTo(map);
   for(const feature of geo.features){if(feature.geometry.type==='LineString'){const coords=feature.geometry.coordinates.map(c=>[c[1],c[0]]),done=feature.properties.kind==='done';L.polyline(coords,{color:'#073a50',weight:7,opacity:done?.12:.8,interactive:false}).addTo(walkLegacy);L.polyline(coords,{color:walkRoute.mode==='car'?'#f5b955':'#39ddff',weight:4,opacity:done?.23:1,interactive:false}).addTo(walkLegacy);}else{const c=feature.geometry.coordinates;L.circleMarker([c[1],c[0]],{radius:5,color:'#073a50',weight:2,fillColor:'#ffc95a',fillOpacity:1,interactive:false}).addTo(walkLegacy);}}
  }else if(walkLegacy){walkLegacy.remove();walkLegacy=null;}
 }
 window.nauticFitLandRoute=route=>{if(route?.segments?.length)fitPoints([route.segments[0].a,...route.segments.map(s=>s.b)]);};
 window.nauticDrawWalkRoute=(route,progress=0)=>{if(route===walkRenderedRoute&&Math.abs(progress-walkRenderedProgress)<2)return;walkRoute=route;walkProgress=progress;walkRenderedRoute=route;walkRenderedProgress=progress;paintWalkRoute();};
 window.addEventListener('nauticaisready',()=>paintWalkRoute(true));
 // Read actual bakery POIs from already loaded vector tiles; no extra network request.
 let bakeryTileEngine=null,bakeryTileTime=0,bakeryTileItems=[];
 const bakeryTileMemory=new Map();
 window.nauticMapBakeries=()=>{
  if(!active||!vector){bakeryTileMemory.clear();bakeryTileEngine=null;bakeryTileItems=[];return bakeryTileItems;}
  if(bakeryTileEngine===vector&&Date.now()-bakeryTileTime<2000)return bakeryTileItems;
  if(bakeryTileEngine!==vector)bakeryTileMemory.clear();
  bakeryTileEngine=vector;bakeryTileTime=Date.now();const found=new Map();
  try{
   const style=vector.getStyle(),sources=new Set((style.layers||[]).filter(layer=>layer['source-layer']==='poi').map(layer=>layer.source));
   // Palette Dark may omit visible POI layers. The underlying vector tiles still contain them.
   if(!sources.size)for(const [id,source] of Object.entries(style.sources||{}))if(source.type==='vector')sources.add(id);
   const filter=['any',['==','subclass','bakery'],['==','class','bakery'],['==','shop','bakery'],['==','subclass','pastry'],['==','class','pastry'],['==','shop','pastry'],['==','class','grocery'],['in','subclass','supermarket','convenience','grocery','greengrocer','deli','marketplace']];
   for(const source of sources){let features=[];try{features=vector.querySourceFeatures(source,{sourceLayer:'poi',filter});}catch(_){continue;}for(const feature of features){
    const p=feature.properties||{},c=feature.geometry?.coordinates;if(feature.geometry?.type!=='Point'||!Array.isArray(c)||!Number.isFinite(c[0])||!Number.isFinite(c[1]))continue;
    const bakery=['bakery','pastry'].some(type=>[p.class,p.subclass,p.shop].includes(type)),food=['supermarket','convenience','grocery','greengrocer','deli','marketplace'].some(type=>[p.subclass,p.shop].includes(type))||p.class==='grocery'&&!p.subclass;if(!bakery&&!food)continue;
    const name=p['name:fr']||p.name||p.brand||(bakery?'Boulangerie':'Alimentation'),key='tile/'+source+'/'+(feature.id??[c[0],c[1],name].join('/'));
    found.set(key,{key,kind:bakery?'bakery':'food',lat:c[1],lon:c[0],name,hours:p.opening_hours||'',source:'carte'});
   }
   }
  }catch(_){/* A style/engine change may interrupt a tile query. */}
  // POI source layers can vanish at low zoom. Retain recently loaded real POIs
  // on this engine so zooming out does not erase the known shops.
  for(const [key,item] of found){bakeryTileMemory.delete(key);bakeryTileMemory.set(key,item);}
  while(bakeryTileMemory.size>800)bakeryTileMemory.delete(bakeryTileMemory.keys().next().value);
  bakeryTileItems=[...bakeryTileMemory.values()];return bakeryTileItems;
 };
 let tidalTileEngine=null,tidalTileTime=0,tidalTileEdges=[];
 window.nauticMapTidalEdges=()=>{
  if(!active||!vector)return [];
  if(tidalTileEngine===vector&&Date.now()-tidalTileTime<8000)return tidalTileEdges;
  tidalTileEngine=vector;tidalTileTime=Date.now();tidalTileEdges=[];
  try{
   const sources=new Set((vector.getStyle().layers||[]).filter(layer=>layer['source-layer']==='waterway').map(layer=>layer.source));const seen=new Set();
   for(const source of sources)for(const feature of vector.querySourceFeatures(source,{sourceLayer:'waterway'})){
    const props=feature.properties||{},name=props.name||props['name:fr']||'';
    if(!/^\s*(?:La )?Loire(?:\s*[-–·].*)?$/i.test(name)||props.class!=='river')continue;
    const g=feature.geometry,lines=g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
    for(const line of lines)for(let i=1;i<line.length;i++){
     const a={lon:line[i-1][0],lat:line[i-1][1]},b={lon:line[i][0],lat:line[i][1]},key=JSON.stringify([a,b]);
     if(seen.has(key)||!Number.isFinite(a.lon+a.lat+b.lon+b.lat))continue;seen.add(key);tidalTileEdges.push({a,b,waterway:'Loire',waterwayKind:'river',directionKnown:false});
    }
   }
  }catch(_){}
  return tidalTileEdges;
 };
 // Use the source water polygons (including transparent fills) before
 // trying rendered features. Create one snapshot for the whole placement,
 // not a new tile query per footprint point.
 window.nauticMapTidalWaterTester=()=>{
  if(!active||!vector)return null;
  const engine=vector;try{
   const water=(engine.getStyle().layers||[]).filter(l=>l.type==='fill'&&(l['source-layer']==='water'||(!l['source-layer']&&/^water(?:$|[_-])/i.test(l.id||''))));
   if(!water.length)return null;
   const geometries=[],seen=new Set();
   for(const l of water){
    if(!l.source||!l['source-layer'])continue;
    const key=l.source+':'+l['source-layer'];if(seen.has(key))continue;seen.add(key);
    try{for(const feature of engine.querySourceFeatures(l.source,{sourceLayer:l['source-layer']}))if(feature.geometry)geometries.push(feature.geometry);}catch(_){}
   }
   const index=window.NauticCurrentCore?.waterIndex(geometries);
   const layers=water.map(l=>l.id);
   return points=>{
    if(!active||engine!==vector||!Array.isArray(points)||!points.length)return null;
    try{
     if(index?.size)return points.every(point=>{const p=engine.unproject(point);return index.contains({lat:p.lat,lon:p.lng});});
     return points.every(point=>engine.queryRenderedFeatures(point,{layers}).some(f=>['Polygon','MultiPolygon'].includes(f.geometry?.type)));
    }catch(_){return null;}
   };
  }catch(_){return null;}
 };
 window.nauticMapTidalWaterAt=points=>window.nauticMapTidalWaterTester()?.(points)??null;
 window.nauticMapTidalView=()=>{if(!active||!vector)return null;const c=vector.getCenter();return {lat:c.lat,lon:c.lng};};
 window.nauticMapPOIProject=p=>active&&vector?vector.project([p.lon,p.lat]):window.nauticClassicProject?.(p);
 window.nauticMapPOIScale=p=>{
  const zoom=active&&vector?vector.getZoom():map?.getZoom?.(),base=Math.pow(2,((Number.isFinite(zoom)?zoom:16)-17)*.3);let perspective=1;
  try{const c=(active&&vector?vector:map)?.getCenter(),project=window.nauticMapPOIProject;if(c&&project){const a=project(p),b=project({lat:p.lat,lon:p.lon+.0001}),origin=project({lat:c.lat,lon:c.lng}),near=project({lat:c.lat,lon:c.lng+.0001}),span=Math.hypot(near.x-origin.x,near.y-origin.y);if(span>0)perspective=Math.max(.45,Math.min(1.1,Math.sqrt(Math.hypot(b.x-a.x,b.y-a.y)/span)));}}catch(_){}
  return Math.max(.35,Math.min(1,base*perspective));
 };
 window.nauticScaleDistance=span=>{
  const x=wrap.clientWidth-span-13,y=wrap.clientHeight-48;
  let a,b;if(active&&vector){a=vector.unproject([x,y]);b=vector.unproject([x+span,y]);}else if(map){a=map.containerPointToLatLng([x,y]);b=map.containerPointToLatLng([x+span,y]);}else return null;
  return W.distance({lat:a.lat,lon:a.lng},{lat:b.lat,lon:b.lng});
 };
 window.nauticAnimationSpeed=()=>Math.max(.2,Math.min(3,Number(localStorage.getItem('nautic-map-animation-speed'))||.6));
 // Only suppress expensive decorative vector layers during programmed travel.
 // The base roads, banks, water, route and all CheersBoat safety layers remain visible.
 function lightFlight(engine,duration){
  if(localStorage.getItem('nautic-map-light-flight')==='false'||!engine?.getStyle||!engine.setLayoutProperty)return;
  const changed=[];let restored=false,timer=0;
  const restore=()=>{if(restored)return;restored=true;clearTimeout(timer);engine.off?.('moveend',restore);for(const [id,value]of changed){try{if(engine.getLayer?.(id))engine.setLayoutProperty(id,'visibility',value);}catch(_){}}};
  try{for(const l of engine.getStyle().layers||[]){if(/^nautic[-_]/i.test(l.id)||!['symbol','fill-extrusion'].includes(l.type)||l.layout?.visibility==='none')continue;engine.setLayoutProperty(l.id,'visibility','none');changed.push([l.id,l.layout?.visibility||'visible']);}engine.once('moveend',restore);timer=setTimeout(restore,duration+1000);}catch(_){restore();}
 }
 
 // Takeoff and landing are camera-only; GPS, alerts and route remain untouched.
 // Fleet overview uses the existing chart, respecting user pan after first fit.
 window.nauticFitRaceFleet=(points,centre=null,onLand=null)=>{
  directResumeView=null;
  const valid=(points||[]).filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon));
  if(!valid.length||wrap.classList.contains('nautic-no-chart')||window.nauticStartupChartHidden)return false;
  window.nauticMapFreePan=true;
  if(active&&vector){
   const head=centre&&Number.isFinite(centre.lat)&&Number.isFinite(centre.lon)?centre:valid[0];
   const group=valid.filter(p=>chartDistance(head,p)<=30000);
   const nearby=group.length?group:[head],lat=nearby.reduce((sum,p)=>sum+p.lat,0)/nearby.length;
   const lon=((head.lon+nearby.reduce((sum,p)=>sum+((p.lon-head.lon+540)%360-180),0)/nearby.length+540)%360)-180;
   const h=host.clientHeight||600,w=host.clientWidth||430,pitch=78;
   // Approximate the screenshot scale (10 km bar, roughly 60 km chart width),
   // independently of screen width. Keep the same zoom and pitch during orbit.
   const zoom=Math.max(7.5,Math.min(11.5,Math.log2(40075016*Math.max(.01,Math.cos(lat*Math.PI/180))*w/(512*60000))));
   const padding={top:Math.round(h*.23),bottom:0,left:0,right:0};
   const finished=()=>{onLand?.();paintAISMarkers();};
   window.nauticAISPrepareRaceFlight?.();
   return flyChartTo({center:[lon,lat],zoom,pitch,bearing:0,padding},()=>{queueRaceOrbit(finished);},startupGlobe,true);
  }
  if(navigationMapEngine(options.mapEngine)==='legacy'&&map){if(valid.length===1)map.setView([valid[0].lat,valid[0].lon],11);else map.fitBounds(valid.map(p=>[p.lat,p.lon]),{padding:[40,40],maxZoom:12});syncRaceFinish();onLand?.();return true;}
  return false;
 };
 let takeoffView=null;
 window.nauticAISTakeoff=()=>{
  if(!active||!vector||wrap.classList.contains('nautic-no-chart'))return false;
  const engine=vector,c=engine.getCenter(),width=Math.max(200,host.clientWidth||wrap.clientWidth||430),z=Math.log2(40075017*Math.max(.01,Math.cos(c.lat*Math.PI/180))*width/(512*1000000)),duration=Math.round(1500/window.nauticAnimationSpeed());
  takeoffView={lat:c.lat,lon:c.lng,zoom:engine.getZoom(),bearing:engine.getBearing()};cancelStartupFlight();cancelChartFlight(true);window.nauticMapFreePan=true;window.nauticCloseAISPopups?.();engine.stop?.();window.nauticSetFlightPriority?.(true);const token=cameraFlightEpoch;engine.once?.("moveend",()=>{if(token===cameraFlightEpoch)window.nauticSetFlightPriority?.(false);});lightFlight(engine,duration);engine.easeTo({center:[c.lng,c.lat],zoom:Math.max(engine.getMinZoom?.()??0,z),pitch:0,bearing:0,padding:{top:0,bottom:0,left:0,right:0},duration});return true;
 };
 window.nauticAISLand80=()=>{
  if(!active||!vector||wrap.classList.contains('nautic-no-chart'))return false;
  const c=vector.getCenter(),race=window.NauticRace?.active?.()===true,z=vector.getZoom(),same=takeoffView&&chartDistance({lat:c.lat,lon:c.lng},takeoffView)<50000;
  const zoom=same?Math.max(z,takeoffView.zoom):race?Math.max(9,z):Math.max(13,z),bearing=same?takeoffView.bearing:vector.getBearing();
  // At a fleet-scale zoom an 80° horizon can put every sail off-screen.
  // Descend onto the nearest located competitor, not an empty ocean midpoint.
  let target={lat:c.lat,lon:c.lng};if(race&&z<8){const boats=(window.NauticRace?.rows?.()||[]).filter(p=>p.raceVisible&&Number.isFinite(p.lat)&&Number.isFinite(p.lon));boats.sort((a,b)=>chartDistance(target,a)-chartDistance(target,b));if(boats.length)target={lat:boats[0].lat,lon:boats[0].lon};}
  takeoffView=null;return flyChartTo({center:[target.lon,target.lat],zoom:Math.min(vector.getMaxZoom?.()??22,race?Math.max(9,zoom):zoom),pitch:80,bearing,padding:{top:Math.round((host.clientHeight||600)*.24),bottom:0,left:0,right:0}},null,false,race);
 };
 window.nauticFlattenChart=()=>{
  if(!active||!vector||wrap.classList.contains('nautic-no-chart'))return false;
  cancelStartupFlight();cancelChartFlight(true);const engine=vector,token=cameraFlightEpoch,c=engine.getCenter(),zoom=engine.getZoom(),bearing=engine.getBearing(),padding=engine.getPadding?.(),pitch=engine.getPitch()<=1?80:0;chartFlightActive=true;window.nauticSetFlightPriority?.(true);
  if(!window.nauticMapFreePan)window.nauticSetChartPitch?.(pitch);
  if(pitch===80){steepLandingProjection=true;applyGlobe(engine,'mercator');}
  engine.once('moveend',()=>{if(token!==cameraFlightEpoch||engine!==vector)return;chartFlightActive=false;window.nauticSetFlightPriority?.(false);flushDeferredPalette();});
  engine.easeTo({center:[c.lng,c.lat],zoom,bearing,padding,pitch,duration:Math.round(900/window.nauticAnimationSpeed())});return true;
 };
 window.nauticAISLand=p=>{
  if(!active||!vector||!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon))return false;
  const zoom=Math.max(13,vector.getZoom());
  return flyChartTo({center:[p.lon,p.lat],zoom:Math.min(vector.getMaxZoom?.()??22,zoom),pitch:mapPitch,bearing:vector.getBearing(),padding:{top:0,bottom:0,left:0,right:0}});
 };
 window.nauticMapZoomBy=delta=>{
  cancelStartupFlight();cancelChartFlight(true);
  const duration=Math.round(480/window.nauticAnimationSpeed());
  if(active&&vector){const z=Math.max(vector.getMinZoom?.()??0,Math.min(vector.getMaxZoom?.()??22,vector.getZoom()+delta));vector.easeTo({zoom:z,duration});if(!window.nauticMapFreePan&&map)syncNavigationLandingZoom(z);return true;}
  if(map){const z=Math.max(map.getMinZoom(),Math.min(map.getMaxZoom(),map.getZoom()+delta));map.flyTo(map.getCenter(),z,{duration:duration/1000});return true;}return false;
 };
 window.nauticCancelChartExploration=()=>{
  // Stop a pending panorama/gesture and cancel uncommitted selections; keep all computed trips.
  window.nauticCancelCameraFlight?.();vector?.stop?.();map?.stop?.();clearTimeout(workMoveTimer);
  selectedWorkPoint=null;selectedMapPoint=null;lastWorksCompute=0;lastCamera=null;
  const restore=!!(selection||pendingCityDeparture||displayed.length||routeState||tripRequest);
  pendingCityDeparture=null;selection=null;displayed=[];cityRequest++;cityDeparture=null;
  if(tripRequest){routeState=routeState?.trip?routeState:tripRequest.previousRoute||null;tripRequest=null;}
  if(routeState)destinationInfoDismissed=false;
  window.nauticCancelAISPointSelection?.();window.nauticCloseAISPopups?.();
  map?.closePopup?.();
  if(restore)renderTrip();
  return !!routeState?.trip;
 };
 function syncNavigationLandingZoom(z){if(map&&Number.isFinite(z)){map.setZoom(z,{animate:false});lastLegacyZoom=map.getZoom();}}
 window.nauticVectorZoom=()=>active&&vector?vector.getZoom():null;
 window.nauticResetVectorView=(p,z)=>{
  const berth=refreshOwnMooring();if(berth)p={...p,lat:berth.lat,lon:berth.lon,approximate:false};
  cancelStartupFlight();cancelChartFlight(true);globeOverviewPending=false;raceLandingProjection=false;steepLandingProjection=!p.approximate&&mapPitch>=75;const pitch=p.approximate?0:mapPitch;
  if(!active||!vector){directResumeView={center:{lng:p.lon,lat:p.lat},zoom:z,bearing:heading??0,pitch,padding:{top:wrap.clientHeight/3,bottom:0,left:0,right:0},preserveCamera:true};return false;}
  vector.stop?.();clearPaletteFrame();applyGlobe(vector,chartProjection());vector.resize?.();lastCamera=null;syncNavigationLandingZoom(z);
  vector.jumpTo({center:[p.lon,p.lat],zoom:Math.min(vector.getMaxZoom?.()??22,Math.max(vector.getMinZoom?.()??0,z)),bearing:heading??0,pitch,padding:{top:wrap.clientHeight/3,bottom:0,left:0,right:0}});
  vector?.triggerRepaint?.();positionBoat();return true;
 };
 window.nauticAnimatedRecenter=(p,z,globeReturn=false)=>{
  if(!active||!vector)return false;
  z=Math.min(vector.getMaxZoom?.()??22,Math.max(vector.getMinZoom?.()??0,z));
  return flyChartTo({center:[p.lon,p.lat],zoom:z,bearing:heading??0,pitch:p.approximate?0:mapPitch,padding:{top:wrap.clientHeight/3,bottom:0,left:0,right:0}},()=>{syncNavigationLandingZoom(z);if(!p.approximate)window.nauticResumeMapFollow?.();else positionBoat();if(globeReturn)window.nauticRefreshDayNightAtLocation?.(p);},false,false,false,globeReturn);
 };
 window.nauticFocusAISVessel=p=>{
  if(!p||!Number.isFinite(p.lat)||!Number.isFinite(p.lon))return false;
  window.nauticMapFreePan=true;window.nauticCloseAISPopups?.();
  const duration=Math.round(2400/window.nauticAnimationSpeed());
  if(active&&vector){const z=Math.max(16,Math.min(18,vector.getZoom()));return flyChartTo({center:[p.lon,p.lat],zoom:z,pitch:p.raceSailboat?Math.max(45,vector.getPitch()):mapPitch,bearing:vector.getBearing(),padding:{top:0,bottom:0,left:0,right:0}},()=>window.nauticOpenAISVessel?.(p.mmsi),false,p.raceSailboat===true);}
  if(map){if(!p.raceSailboat)window.nauticLeaveRaceForTravel?.();map.once('moveend',()=>{const c=map.getCenter();if(Math.abs(c.lat-p.lat)<.002&&Math.abs(c.lng-p.lon)<.002)window.nauticOpenLeafAISVessel?.(p.mmsi);});map.flyTo([p.lat,p.lon],Math.max(16,map.getZoom()),{duration:duration/1000});return true;}return false;
 };
 window.nauticFocusMapPoint = ({lat,lon,bearing:direction}) => {
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||wrap.classList.contains('nautic-no-chart'))return false;
  window.nauticMapFreePan=true;
  const oriented=Number.isFinite(direction);
  if(oriented){userMapRotation=(heading??0)-direction;manualRotationUntil=Date.now()+30000;}
  if(active&&vector)return flyChartTo({center:[lon,lat],zoom:Math.max(16,vector.getZoom()),pitch:mapPitch,bearing:oriented?direction:vector.getBearing(),padding:{top:0,bottom:0,left:0,right:0}});
  else if(map){window.nauticLeaveRaceForTravel?.();map.setView([lat,lon],Math.max(16,map.getZoom()));if(oriented){classicMapBearing=direction;rotateMap();}}
  else return false;
  return true;
 };
 window.addEventListener('nautic-chart-layers',event=>{
  const key=event.detail;
  if(key==='all'||key==='works'){signButton.hidden=!signsEnabled()||!signs.length;lastRender='';renderWorks();updateWorks();if(signsEnabled())updateSigns();}
  if((key==='all'||key==='works'||key==='names'||key==='shops'||key==='transports'||key==='other')&&active&&vector)window.NauticChartLayers?.apply(vector);
 });

 window.nauticWeatherMapPitch=()=>active&&vector?vector.getPitch():null;
 window.nauticWeatherMapLocation=()=>{
  if(!active||!vector){const c=pendingStart===request?pendingChartView?.center:null;return c&&window.nauticMapFreePan?{lat:c.lat,lon:((c.lng+180)%360+360)%360-180,manual:true,moving:true}:null;}
  const c=vector.getCenter();return {lat:c.lat,lon:((c.lng+180)%360+360)%360-180,manual:window.nauticMapFreePan===true,moving:vector.isMoving()||window.nauticMapInteracting};
 };
 window.nauticVectorStatus=()=>({active,failed,engine:navigationMapEngine(options.mapEngine)});
 diagnostic?.vectorMark?.('Préparation finale et interactions');
 settings(options);
 diagnostic?.vectorMark?.('Application des réglages');
})();
