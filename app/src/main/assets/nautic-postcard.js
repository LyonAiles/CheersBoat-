/* A read-only, offline postcard player. Never feeds navigation/GPS or the log recorder. */
(function(root){
 'use strict';
 const rad=Math.PI/180, distance=(a,b)=>{const h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));};
 const text=(s)=>root.NauticCatalog?.uiText(s)??s;
 const pointsOf=item=>(item?.trip?.coordinates||[]).filter(p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180).map(p=>({lat:p.lat,lon:p.lon}));
 const pictures=['bateau.jpg','mon-bateau/img/rencontre-au-port.jpg'];
 const demoStart={lat:47.6337563,lon:2.7404214,name:'Briare'},demoEnd={lat:47.5955154,lon:2.7582531,name:'Châtillon-sur-Loire'};
 const nearbyTown={lat:47.6255,lon:2.7335,name:'Saint-Firmin-sur-Loire'};
 function demoRoute(){
  const trip=root.NauticTrip?.fromNetwork(root.NauticLocalWaterways||[],demoStart,demoEnd,150,true);
  return trip?{id:'postcard-demo',name:'Briare → Châtillon-sur-Loire',start:demoStart,end:demoEnd,trip,demo:true}:null;
 }
 function prepare(item){
  const points=pointsOf(item);if(points.length<2)return null;
  const offsets=[0];for(let i=1;i<points.length;i++)offsets.push(offsets[i-1]+distance(points[i-1],points[i]));
  const total=offsets.at(-1);if(!(total>0))return null;
  const at=d=>{d=Math.max(0,Math.min(total,d));let lo=1,hi=offsets.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(offsets[mid]<d)lo=mid+1;else hi=mid;}const a=points[lo-1],b=points[lo],f=(d-offsets[lo-1])/(offsets[lo]-offsets[lo-1]||1);return {lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f};};
  const names=[item.start?.name||item.start?.label||text('Départ'),item.end?.name||item.end?.label||text('Arrivée')];
  const stages=[{d:0,name:names[0],image:pictures[0],sign:true},{d:total,name:names[1],image:pictures[1],sign:true}];
  let nearest=Infinity,index=0;points.forEach((p,i)=>{const v=distance(p,nearbyTown);if(v<nearest){nearest=v;index=i;}});
  if(nearest<1000&&offsets[index]>total*.10&&offsets[index]<total*.90&&!names.includes(nearbyTown.name))stages.push({d:offsets[index],name:nearbyTown.name,image:pictures[1],sign:true});
  if(stages.length===2)stages.push({d:total*.5,name:text('Au fil de l’eau'),image:pictures[0],sign:false});
  stages.sort((a,b)=>a.d-b.d);return {item,points,offsets,total,at,stages};
 }
 function segmentOf(item,startKm=0,lengthKm=25){
  const full=prepare(item);if(!full||full.total<5000)return null;
  if(full.total<=25000)return full;
  const length=Math.max(5000,Math.min(25000,Number(lengthKm)*1000||25000));
  const start=Math.max(0,Math.min(full.total-length,Number(startKm)*1000||0)),end=start+length;
  const points=[full.at(start),...full.points.filter((_,i)=>full.offsets[i]>start&&full.offsets[i]<end),full.at(end)];
  return prepare({...item,start:start<.01?item.start:{...points[0],name:text('Départ du tronçon')},end:end>=full.total-.01?item.end:{...points.at(-1),name:text('Fin du tronçon')},trip:{...item.trip,coordinates:points}});
 }
 function choices(archive){
  const valid=(archive?.trips||[]).filter(item=>prepare(item)?.total>=5000);const selected=new Set(archive?.selected||[]);
  const preferred=valid.find(item=>selected.has(item.id))||valid[0];
  return {routes:valid,preferred:preferred||demoRoute()};
 }
 function createTimeline(route,duration=32000){
  let time=0;const segments=[];
  for(let i=0;i<route.stages.length;i++){
   const stage=route.stages[i],previous=route.stages[i-1];
   if(previous){const length=duration*(stage.d-previous.d)/route.total;segments.push({start:time,end:time+length,a:previous.d,b:stage.d});time+=length;}
   segments.push({start:time,end:time+2800,a:stage.d,b:stage.d,stage});time+=2800;
  }
  return {duration:time,timeAt(d){const part=segments.find(p=>p.stage&&Math.abs(p.a-d)<.01)||segments.find(p=>p.a<=d&&p.b>=d&&p.b>p.a);return part?part.start+(part.b>part.a?(part.end-part.start)*(d-part.a)/(part.b-part.a):0):time;},at(ms){const part=segments.find(p=>ms<p.end)||segments.at(-1),f=Math.max(0,Math.min(1,(ms-part.start)/(part.end-part.start)));return {d:part.a+(part.b-part.a)*f,stage:part.stage||null};}};
 }
 let dispose=()=>{};
 function open(origin='journal',preferredId){
  dispose();
  root.NauticPostcardLive?.close();
  const archive=root.nauticPostcardRoutes?.()||{},available=choices(archive),demo=demoRoute();
  const routes=[...available.routes];if(demo)routes.push(demo);
  const preferred=routes.find(item=>item.id===preferredId)||available.preferred;
  modal(text('Carte postale'),'<div id="postcardPlayer" class="postcard-player"><label data-i18n>Trajet enregistré</label><select id="postcardRoute"></select><p class="postcard-note" id="postcardNote"></p><div id="postcardSegment" class="postcard-settings" hidden><label for="postcardSegmentStart"><span data-i18n>Début du tronçon</span><output id="postcardSegmentStartValue">0 km</output></label><input id="postcardSegmentStart" type="range" min="0" max="0" step="0.1" value="0"><label for="postcardSegmentLength"><span data-i18n>Longueur du tronçon</span><output id="postcardSegmentLengthValue">25 km</output></label><input id="postcardSegmentLength" type="range" min="5" max="25" step="1" value="25"></div><div class="postcard-settings"><label for="postcardDensity"><span data-i18n>Images par kilomètre</span><output id="postcardDensityValue">25</output></label><input id="postcardDensity" type="range" min="5" max="300" step="1" value="25"><label for="postcardPlaybackSpeed"><span data-i18n>Vitesse de défilement</span><output id="postcardPlaybackSpeedValue">5</output></label><input id="postcardPlaybackSpeed" type="range" min="1" max="30" step="1" value="5"><p id="postcardPlanned" class="postcard-note" role="status"></p></div><div class="postcard-map"><div id="postcardMap" aria-label="Tracé du trajet simulé"></div><div class="postcard-photo" id="postcardPhoto" hidden><img alt="" id="postcardImage"><div><strong id="postcardPlace"></strong><small id="postcardImageCaption" data-i18n>Image d’illustration</small></div></div></div><div id="postcardCapturePreview" hidden><img id="postcardCapturedImage" alt=""><small id="postcardFrameLabel" data-i18n>Capture de la carte · vue du parcours</small></div><div class="dialogActions postcard-capture-actions"><button id="postcardCapture" type="button" data-i18n>Capturer le parcours</button><button id="postcardViewCapture" type="button" hidden data-i18n>Voir la capture</button><button id="postcardOverview" type="button" hidden data-i18n>Vue d’ensemble</button><button id="postcardPrevFrame" type="button" hidden data-i18n>Image précédente</button><button id="postcardNextFrame" type="button" hidden data-i18n>Image suivante</button></div><p id="postcardCaptureStatus" role="status" class="postcard-note"></p><div class="postcard-readout"><span id="postcardDistance"></span><span id="postcardStatus"></span></div><input id="postcardSeek" type="range" min="0" max="1000" value="0" aria-label="Progression de la simulation"><div class="dialogActions postcard-play-actions"><button id="postcardPlay" type="button"></button><button id="postcardRestart" type="button" data-i18n>Rejouer</button><button id="postcardBack" type="button"></button></div><small data-i18n>Tracé indicatif · aucune navigation réelle</small><small>© OpenStreetMap contributors</small></div>');
  const doc=root.document,$=id=>doc.getElementById(id),player=$('postcardPlayer'),dialog=$('dialog'),select=$('postcardRoute'),photo=$('postcardPhoto'),play=$('postcardPlay'),seek=$('postcardSeek'),mapElement=$('postcardMap');
  let map=null,marker=null,passed=null,route=null,timeline=null,frame=0,last=null,elapsed=0,running=false,shown=null,disposed=false;
  let captureController=null,overview=null,stageImages=new Map(),sequenceFrames=[],frameShown=-2,overviewMode=false;
  const captureButton=$('postcardCapture'),viewButton=$('postcardViewCapture'),captureStatus=$('postcardCaptureStatus'),capturePreview=$('postcardCapturePreview'),prevFrame=$('postcardPrevFrame'),nextFrame=$('postcardNextFrame'),overviewButton=$('postcardOverview');
  mapElement.parentElement.insertBefore(capturePreview,photo);
  dialog.classList.add('nautic-postcard-dialog');
  const density=$('postcardDensity'),speed=$('postcardPlaybackSpeed'),segStart=$('postcardSegmentStart'),segLength=$('postcardSegmentLength'),segment=$('postcardSegment');
  let selectedItem=null,densityWanted=25,capturedDensity=null,cacheToken=null;
  const native=root.NauticAndroid;
  function releaseCache(){if(cacheToken){try{native?.postcardFrameEnd?.(cacheToken);}catch(_){}cacheToken=null;}}
  function cacheImage(image,index){if(!cacheToken)return image;const url=native?.postcardFrameWrite?.(cacheToken,index,image);if(!url)throw Error('postcard storage');return url;}
  const count=()=>root.NauticPostcardCapture?.frameCount(route,Number(density.value))??Math.ceil(route.total/1000*Number(density.value))+1;
  function showSettings(){
   if(!route)return;
   $('postcardDensityValue').textContent=density.value+' '+text('images/km');
   $('postcardPlaybackSpeedValue').textContent=speed.value+' '+text('images/s');
   $('postcardPlanned').textContent=text('Captures prévues')+' : '+(count()+1)+' · '+text('Durée hors arrêts')+' : '+Math.round((count()-1)/Number(speed.value))+' s'+(capturedDensity!=null&&capturedDensity!==Number(density.value)?' · '+text('Recapturer pour appliquer la densité'):'');
  }
  function updateTimeline(preserve=true){
   const old=preserve&&timeline?timeline.at(elapsed):null,frames=capturedDensity!=null&&sequenceFrames.length>1?sequenceFrames.length:count();
   timeline=createTimeline(route,Math.max(1000,(frames-1)/Number(speed.value)*1000));
   elapsed=old?timeline.timeAt(old.d):0;last=null;
  }
  function segmentLabels(){$('postcardSegmentStartValue').textContent=Number(segStart.value).toFixed(1)+' km';$('postcardSegmentLengthValue').textContent=segLength.value+' km';}
  density.oninput=()=>{densityWanted=Number(density.value);showSettings();if(route&&!capturedDensity){updateTimeline();render();}};
  speed.oninput=()=>{showSettings();if(route){updateTimeline();render();}};
  segStart.oninput=segLength.oninput=()=>{if(selectedItem){const full=prepare(selectedItem);segStart.max=String(Math.max(0,Math.floor((full.total/1000-Number(segLength.value))*10)/10));if(Number(segStart.value)>Number(segStart.max))segStart.value=segStart.max;}segmentLabels();};
  segStart.onchange=segLength.onchange=()=>{if(selectedItem)load(selectedItem,Number(segStart.value),Number(segLength.value));};

  function clearCapture(){captureController?.abort();captureController=null;releaseCache();captureButton.textContent=text('Capturer le parcours');overview=null;capturedDensity=null;density.disabled=false;segStart.disabled=segLength.disabled=false;stageImages.clear();sequenceFrames=[];frameShown=-2;overviewMode=false;overviewButton.hidden=prevFrame.hidden=nextFrame.hidden=true;capturePreview.hidden=true;viewButton.hidden=true;captureButton.disabled=false;captureStatus.textContent='';$('postcardCapturedImage').removeAttribute('src');}
  for(const item of routes){let o=doc.createElement('option');o.value=item.id;o.textContent=(item.demo?text('Démo')+' · ':'')+item.name;select.append(o);}
  const setPlay=()=>{play.textContent=text(running?'Pause':'Lecture');};
  function render(){
   const state=timeline.at(elapsed),p=route.at(state.d);
   marker?.setLatLng([p.lat,p.lon]);
   if(passed){const i=route.offsets.findIndex(v=>v>state.d);passed.setLatLngs([...route.points.slice(0,i<0?route.points.length:i).map(x=>[x.lat,x.lon]),[p.lat,p.lon]]);}
   if(state.stage!==shown){shown=state.stage;photo.hidden=!shown;if(shown){
    const attached=shown.camera,source=attached?root.NauticPostcardPhotos?.imageFor(attached):stageImages.get(shown)||shown.image;
    if(source)$('postcardImage').src=source;else $('postcardImage').removeAttribute('src');
    $('postcardImage').hidden=!source;
    $('postcardImageCaption').textContent=attached?text(attached.simulated?'Photo simulée':'Photo de caméra')+' · '+root.NauticPostcardPhotos.pkLabel(attached):text(stageImages.has(shown)?'Capture de la carte':'Image d’illustration');
    $('postcardPlace').textContent=shown.name;photo.classList.remove('postcard-pop');void photo.offsetWidth;photo.classList.add('postcard-pop');
   }}
   if(sequenceFrames.length&&!capturePreview.hidden&&!overviewMode){
    let lo=0,hi=sequenceFrames.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(sequenceFrames[mid].d<=state.d+.1)lo=mid;else hi=mid-1;}const idx=lo;
    if(idx!==frameShown){frameShown=idx;$('postcardCapturedImage').src=sequenceFrames[idx].image;$('postcardFrameLabel').textContent=text('Image')+' '+(idx+1)+' / '+sequenceFrames.length+' · '+(sequenceFrames[idx].d/1000).toFixed(2)+' km';}
    prevFrame.disabled=idx===0;nextFrame.disabled=idx===sequenceFrames.length-1;
   }
   $('postcardDistance').textContent=(state.d/1000).toFixed(1)+' / '+(route.total/1000).toFixed(1)+' km';
   $('postcardStatus').textContent=elapsed>=timeline.duration?text('Arrivée'):text('Simulation');
   seek.value=Math.round(elapsed/timeline.duration*1000);
  }
  function stop(){running=false;if(frame)root.cancelAnimationFrame(frame);frame=0;last=null;setPlay();}
  function tick(now){if(disposed||!player.isConnected||!dialog.open){dispose();return;}if(doc.hidden){stop();return;}
   if(last!==null){
    let next=Math.min(timeline.duration,elapsed+Math.min(100,now-last));
    if(sequenceFrames.length&&!capturePreview.hidden&&!overviewMode&&frameShown>=0){
     if(!$('postcardCapturedImage').complete)next=elapsed;
     else if(frameShown+1<sequenceFrames.length)next=Math.min(next,timeline.timeAt(sequenceFrames[frameShown+1].d));
    }
    elapsed=next;
   }last=now;render();
   if(elapsed>=timeline.duration){stop();return;}frame=root.requestAnimationFrame(tick);
  }
  function start(){if(!route||running)return;if(overviewMode){overviewMode=false;frameShown=-2;}if(elapsed>=timeline.duration)elapsed=0;running=true;last=null;setPlay();frame=root.requestAnimationFrame(tick);}
  function load(item,startKm=0,lengthKm=25){
   stop();clearCapture();if(map){map.remove();map=null;}marker=passed=null;shown=null;photo.hidden=true;
   selectedItem=item;const full=prepare(item);route=segmentOf(item,startKm,lengthKm);if(!route){$('postcardNote').textContent=text('Aucun trajet enregistré.');captureButton.disabled=true;density.disabled=speed.disabled=true;play.disabled=true;seek.disabled=true;$('postcardRestart').disabled=true;return;}
   select.value=item.id;play.disabled=seek.disabled=$('postcardRestart').disabled=density.disabled=speed.disabled=false;
   segment.hidden=!(full.total>25000);
   segLength.value=String(lengthKm);segStart.max=String(Math.max(0,Math.floor((full.total/1000-lengthKm)*10)/10));segStart.value=String(Math.min(startKm,Number(segStart.max)));segmentLabels();
   density.max=String(root.NauticPostcardCapture?.maxDensity(route)??300);density.value=String(Math.min(densityWanted,Number(density.max)));showSettings();
   $('postcardNote').textContent=text(item.demo?'Trajet de démonstration':'Trajet enregistré · simulation');
   const photos=root.NauticPostcardPhotos;
   if(photos){
    const real=photos.realFor(route).slice(0,12),sim=photos.randomFor(route);
    const relevant=real.length?real:sim;
    for(const camera of relevant)route.stages.push({d:camera.d,name:text(camera.simulated?'Prise de vue simulée':'Photo de caméra'),camera,sign:false});
    route.stages.sort((a,b)=>a.d-b.d);
   }
   updateTimeline(false);
   if(root.L){
    map=root.L.map(mapElement,{zoomControl:false,attributionControl:false,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,boxZoom:false,keyboard:false,touchZoom:false});
    const coords=route.points.map(p=>[p.lat,p.lon]);
    const line=root.L.polyline(coords,{color:'#83a3a6',weight:10,opacity:.85}).addTo(map);
    root.L.polyline(coords,{color:'#65c8de',weight:6,opacity:1}).addTo(map);
    passed=root.L.polyline([],{color:'#f8cd7b',weight:5}).addTo(map);
    map.fitBounds(line.getBounds(),{padding:[52,46],maxZoom:15,animate:false});
    for(const stage of route.stages.filter(s=>s.sign||s.camera)){
     const p=route.at(stage.d),sign=doc.createElement('span');sign.className='postcard-sign-label';sign.textContent=stage.camera?'📷 '+root.NauticPostcardPhotos.pkLabel(stage.camera):stage.name;
     const wrapper=doc.createElement('div');wrapper.append(sign);
     root.L.marker([p.lat,p.lon],{interactive:false,icon:root.L.divIcon({className:'postcard-sign',html:wrapper.innerHTML,iconSize:[0,0],iconAnchor:[0,0]})}).addTo(map);
    }
    marker=root.L.marker(coords[0],{interactive:false,zIndexOffset:1000,icon:root.L.divIcon({className:'postcard-boat',html:'⚓',iconSize:[30,30],iconAnchor:[15,15]})}).addTo(map);
   }
   render();start();
  }
  function cancelCapture(){
   if(!captureController)return;
   captureController.abort();captureController=null;
   captureButton.textContent=text('Capturer le parcours');captureButton.disabled=density.disabled=segStart.disabled=segLength.disabled=false;
   captureStatus.textContent=text(overview?'Captures partielles · réessayer':'Capture indisponible · réessayer');
   if(!sequenceFrames.length)capturedDensity=null;
   updateTimeline(false);render();showSettings();
  }
  captureButton.onclick=async()=>{
   if(captureController){cancelCapture();return;}
   if(!route||!root.NauticPostcardCapture)return;
   stop();clearCapture();
   // Only small non-Android previews may remain in memory. Larger runs require a real local cache.
   if(native?.postcardFrameBegin){try{cacheToken=native.postcardFrameBegin()||null;}catch(_){}if(!cacheToken){captureStatus.textContent=text('Stockage temporaire indisponible');return;}}
   else if(count()>501){captureStatus.textContent=text('Stockage temporaire indisponible');return;}
   const controller=new root.AbortController();captureController=controller;density.disabled=segStart.disabled=segLength.disabled=true;captureButton.textContent=text('Arrêter la capture');capturedDensity=Number(density.value);showSettings();
   const portrait=root.innerHeight>=root.innerWidth,size=root.NauticPostcardCapture.captureSize(mapElement.clientWidth,Math.max(1,mapElement.clientHeight-24),portrait);
   const current=()=>!disposed&&player.isConnected&&captureController===controller&&!controller.signal.aborted;
   try{
    await root.NauticPostcardCapture.collect(route,{shots:root.NauticPostcardCapture.sequence(route,capturedDensity),size,signal:controller.signal,onProgress:(i,n)=>{if(current())captureStatus.textContent=text('Capture en cours')+' '+i+'/'+n;},onImage:(shot,image)=>{
     if(!current())return;
     if(shot.overview){overview=cacheImage(image,0);overviewButton.hidden=false;viewButton.hidden=false;$('postcardCapturedImage').src=overview;capturePreview.hidden=false;viewButton.textContent=text('Masquer la capture');}
     else if(shot.sequence){sequenceFrames.push({d:shot.d,image:cacheImage(image,sequenceFrames.length+1)});prevFrame.hidden=nextFrame.hidden=false;if(sequenceFrames.length===1){frameShown=-2;render();}}
     else if(shot.stage){stageImages.set(shot.stage,image);if(shown===shot.stage){shown=null;render();}}
    }});
    if(current()){captureStatus.textContent=text('Captures prêtes');updateTimeline(false);shown=null;frameShown=-2;render();}
   }catch(_){if(current()){captureStatus.textContent=text(_?.message==='postcard storage'?'Stockage temporaire insuffisant':overview?'Captures partielles · réessayer':'Capture indisponible · réessayer');if(!sequenceFrames.length)capturedDensity=null;updateTimeline(false);render();}}
   finally{if(current()){captureController=null;captureButton.textContent=text('Capturer le parcours');captureButton.disabled=density.disabled=segStart.disabled=segLength.disabled=false;showSettings();}}
  };
  viewButton.onclick=()=>{if(!overview)return;capturePreview.hidden=!capturePreview.hidden;viewButton.textContent=text(capturePreview.hidden?'Voir la capture':'Masquer la capture');frameShown=-2;render();};
  overviewButton.onclick=()=>{if(!overview)return;stop();overviewMode=true;capturePreview.hidden=false;frameShown=-2;$('postcardCapturedImage').src=overview;$('postcardFrameLabel').textContent=text('Capture de la carte · vue du parcours');viewButton.textContent=text('Masquer la capture');prevFrame.disabled=nextFrame.disabled=false;};
  function stepFrame(delta){if(!sequenceFrames.length)return;stop();overviewMode=false;const idx=Math.max(0,Math.min(sequenceFrames.length-1,(frameShown<0?0:frameShown)+delta));elapsed=timeline.timeAt(sequenceFrames[idx].d);capturePreview.hidden=false;viewButton.textContent=text('Masquer la capture');frameShown=-2;render();}
  prevFrame.onclick=()=>stepFrame(-1);nextFrame.onclick=()=>stepFrame(1);
  play.onclick=()=>running?stop():start();
  $('postcardRestart').onclick=()=>{stop();elapsed=0;render();start();};
  seek.oninput=()=>{if(!timeline)return;stop();overviewMode=false;frameShown=-2;elapsed=Number(seek.value)/1000*timeline.duration;render();};
  select.onchange=()=>load(routes.find(item=>item.id===select.value));
  $('postcardBack').textContent=text(origin==='destination'?'Retour aux destinations':'Retour au journal');
  $('postcardBack').onclick=()=>{dispose();if(origin==='destination')root.nauticOpenSavedRoutes?.();else root.nauticOpenLogbook?.();};
  const observer=new root.MutationObserver(()=>{if(!player.isConnected)dispose();});observer.observe($('dialogContent'),{childList:true});
  const onClose=()=>dispose(),onHidden=()=>{if(doc.hidden){stop();cancelCapture();}};
  dialog.addEventListener('close',onClose);doc.addEventListener('visibilitychange',onHidden);
  dispose=()=>{if(disposed)return;disposed=true;dialog.classList.remove('nautic-postcard-dialog');captureController?.abort();captureController=null;releaseCache();stop();observer.disconnect();dialog.removeEventListener('close',onClose);doc.removeEventListener('visibilitychange',onHidden);if(map)map.remove();map=null;};
  load(preferred);
 }
 root.NauticPostcard={prepare,segmentOf,choices,demoRoute,createTimeline,open};
 if(typeof module==='object')module.exports=root.NauticPostcard;
})(typeof window==='object'?window:globalThis);
