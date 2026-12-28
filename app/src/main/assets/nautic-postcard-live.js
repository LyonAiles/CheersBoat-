/* Sequential main-chart capture: one camera position per actual rendered image. */
(function(root){
 'use strict';
 const km=5,density=100,fps=21,count=km*density+1,interval=1000/fps;
 const text=s=>root.NauticCatalog?.uiText(s)??s,clock=()=>root.performance.now();
 const aborted=signal=>{if(signal?.aborted)throw Error('cancelled');};
 function wait(ms,signal){return new Promise((resolve,reject)=>{
  let timer;const finish=()=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);resolve();},cancel=()=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);reject(Error('cancelled'));};
  if(signal?.aborted)return cancel();signal?.addEventListener('abort',cancel,{once:true});timer=setTimeout(finish,Math.max(0,ms));
 });}
 function renderFrame(engine,camera,capture,signal){
  return new Promise((resolve,reject)=>{
   let timer,finished=false;const done=(error,image)=>{if(finished)return;finished=true;clearTimeout(timer);engine.off('render',render);signal?.removeEventListener('abort',cancel);error?reject(error):resolve(image);};
   const cancel=()=>done(Error('cancelled')),render=()=>{try{aborted(signal);done(null,capture());}catch(e){done(e);}};
   if(signal?.aborted)return cancel();engine.on('render',render);signal?.addEventListener('abort',cancel,{once:true});timer=setTimeout(()=>done(Error('render timeout')),5000);
   try{engine.jumpTo(camera);engine.triggerRepaint();}catch(e){done(e);}
  });
 }
 // The first five kilometres, including camera samples indexed to this section.
 function storyFor(route,photos=root.NauticPostcardPhotos){
  const limit=Math.min(5000,route.total),section={...route,total:limit};
  const towns=(route.stages||[]).filter(s=>s.sign&&s.d>=0&&s.d<=limit&&s.name&&!['Départ','Arrivée','Départ du tronçon','Fin du tronçon'].includes(s.name)).map(s=>({d:s.d,name:s.name}));
  const shots=(photos?.randomFor(section,Math.random,4)||[]).filter(s=>s.d>=0&&s.d<=limit);
  return {towns,shots,seen:new Set(towns.map(t=>t.name.toLowerCase())),checked:new Set()};
 }
 // Use place points already available in the chart, not invented town names.
 // Only settlements near the route qualify; exact municipal boundaries are
 // not available from place points, so these are approximate passages.
 function discoverTowns(engine,route,story,d){
  if(!engine.querySourceFeatures||!root.NauticTrip?.locate||!route.points)return;
  const layers=engine.getStyle?.()?.layers||[],sources=[...new Set(layers.filter(l=>l['source-layer']==='place'&&typeof l.source==='string').map(l=>l.source))];
  for(const source of sources)try{
   for(const f of engine.querySourceFeatures(source,{sourceLayer:'place'})||[]){
    const p=f.properties||{},name=p['name:fr']||p.name,kind=p.class||p.type,coord=f.geometry?.coordinates;
    if(!name||!['city','town','village','hamlet'].includes(kind)||f.geometry?.type!=='Point'||!coord?.every(Number.isFinite))continue;
    const key=String(name).toLowerCase();if(story.seen.has(key)||story.checked.has(key))continue;
    story.checked.add(key);const hit=root.NauticTrip.locate(route.points,{lon:coord[0],lat:coord[1]});
    const radius=kind==='city'?1000:kind==='town'?700:450;
    if(!hit||hit.distance>radius||hit.offset>5000||hit.offset<d-80)continue;
    story.seen.add(key);story.towns.push({d:Math.max(d,hit.offset),name:String(name),approx:true});
   }
  }catch(_){}
 }
 function storyAt(story,d){
  // At 21 fps a photo stays visible for about two seconds (420 m), a
  // village sign for three seconds (630 m). No pause or missed map frames.
  const town=story.towns.filter(t=>d>=t.d&&d-t.d<=630).sort((a,b)=>b.d-a.d)[0];
  const photo=story.shots.filter(t=>d>=t.d&&d-t.d<=420).sort((a,b)=>b.d-a.d)[0];
  return {town,photo};
 }
 function loadPicture(src){
  return new Promise(resolve=>{if(!root.Image||!src)return resolve(null);const im=new root.Image();let timer;const done=ok=>{clearTimeout(timer);im.onload=im.onerror=null;resolve(ok?im:null);};im.onload=()=>done(true);im.onerror=()=>done(false);timer=setTimeout(()=>done(false),2500);im.src=src;});
 }
 function paintStory(ctx,w,h,story,pictures){
  const unit=Math.max(.65,w/430),{town,photo}=story||{};
  if(town){
   ctx.save();ctx.translate(w*.44,h*.36);ctx.rotate(-.035);
   const name=town.name.toUpperCase();let font=Math.round(23*unit),max=w*.70;ctx.font='900 '+font+'px sans-serif';while(ctx.measureText(name).width>max-26*unit&&font>10){ctx.font='900 '+(--font)+'px sans-serif';}
   const bw=Math.min(max,Math.max(112*unit,ctx.measureText(name).width+29*unit)),bh=43*unit;
   ctx.fillStyle='#414b4a';ctx.fillRect(-bw*.32,bh*.4,5*unit,45*unit);ctx.fillRect(bw*.32,bh*.4,5*unit,45*unit);
   ctx.shadowColor='#172838';ctx.shadowBlur=4*unit;ctx.shadowOffsetX=3*unit;ctx.shadowOffsetY=4*unit;ctx.fillStyle='#fff9e8';ctx.fillRect(-bw/2,-bh/2,bw,bh);ctx.shadowColor='transparent';
   ctx.lineWidth=3*unit;ctx.strokeStyle='#202e36';ctx.strokeRect(-bw/2,-bh/2,bw,bh);ctx.strokeStyle='#bd332e';ctx.lineWidth=4*unit;ctx.strokeRect(-bw/2+5*unit,-bh/2+5*unit,bw-10*unit,bh-10*unit);
   ctx.fillStyle='#1a2629';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,0,0,max-22*unit);if(town.approx){ctx.font='bold '+Math.round(9*unit)+'px sans-serif';ctx.fillStyle='#fff9e8';ctx.fillRect(-bw/2,bh/2+2*unit,bw,13*unit);ctx.fillStyle='#1a2629';ctx.fillText(text('Passage à proximité'),0,bh/2+8*unit,bw-8*unit);}ctx.restore();
  }
  if(photo){
   const im=pictures.get(photo.image);if(!im)return;
   ctx.save();const pw=w*.32,ph=pw*.72,x=w*.13,y=h*.60;
   ctx.translate(x+pw/2,y+ph/2);ctx.rotate(-.045);ctx.shadowColor='#061726';ctx.shadowBlur=5*unit;ctx.shadowOffsetY=3*unit;ctx.fillStyle='#fff9e8';ctx.fillRect(-pw/2-5*unit,-ph/2-5*unit,pw+10*unit,ph+27*unit);ctx.shadowColor='transparent';
   const sw=im.naturalWidth||im.width,sh=im.naturalHeight||im.height,scale=Math.max(pw/sw,ph/sh),cw=pw/scale,ch=ph/scale;ctx.drawImage(im,(sw-cw)/2,(sh-ch)/2,cw,ch,-pw/2,-ph/2,pw,ph);
   ctx.fillStyle='#263a42';ctx.font='bold '+Math.round(10*unit)+'px sans-serif';ctx.textAlign='center';ctx.fillText(text('Photo simulée'),0,ph/2+11*unit,pw);ctx.font=Math.round(9*unit)+'px sans-serif';ctx.fillText(root.NauticPostcardPhotos?.pkLabel(photo)||'',0,ph/2+21*unit,pw);ctx.restore();
  }
 }
 async function run(engine,route,{signal,onFrame=()=>{},onProgress=()=>{},capture,pace=interval,onStory=()=>{},story:providedStory}={}){
  if(route.total<5000)throw Error('route too short');
  const api=root.NauticPostcardCapture,canvas=capture?null:root.document.createElement('canvas'),story=providedStory||storyFor(route),pictures=new Map();let scene={};
  if(!capture)await Promise.all([...new Set(story.shots.map(p=>p.image))].map(async src=>pictures.set(src,await loadPicture(src))));
  const take=capture||(()=>api.captureRendered(engine,canvas,(ctx,w,h)=>paintStory(ctx,w,h,scene,pictures)));
  // Close to the water as in the supplied reference: steep pitch, locally
  // scaled zoom, and bearing along the direction of travel.
  const camera=i=>{const d=i*10,p=route.at(d);return {center:[p.lon,p.lat],zoom:16.9,pitch:78,bearing:api.direction(route,d),padding:{top:0,bottom:0,left:0,right:0}};};
  aborted(signal);engine.jumpTo(camera(0));engine.triggerRepaint();
  // Only the first position gets time to load; never wait for idle at every step.
  const loading=clock();while(engine.areTilesLoaded?.()===false&&clock()-loading<5000)await wait(100,signal);
  const started=clock();let incomplete=0;
  for(let i=0;i<count;i++){
   aborted(signal);const begin=clock();
   if(i%20===0)discoverTowns(engine,route,story,i*10);scene=storyAt(story,i*10);onStory(scene,pictures);
   const image=await renderFrame(engine,camera(i),take,signal);
   if(engine.areTilesLoaded?.()===false)incomplete++;
   await onFrame(image,i,i*10);onProgress(i+1,count);
   if(i<count-1)await wait(Math.max(0,pace-(clock()-begin)),signal);
  }
  const elapsed=(clock()-started)/1000;return {count,elapsed,fps:(count-1)/Math.max(.001,elapsed),incomplete};
 }
 async function replay(images,show,{signal,pace=interval}={}){
  for(let i=0;i<images.length;i++){aborted(signal);const start=clock();await show(images[i],i);if(i<images.length-1)await wait(Math.max(0,pace-(clock()-start)),signal);}
 }
 let controller=null,cacheToken=null,images=[],panel=null,button=null,overlay=null,generation=0;
 const native=()=>root.NauticAndroid;
 function release(){if(cacheToken){try{native()?.postcardFrameEnd?.(cacheToken);}catch(_){}cacheToken=null;}images=[];}
 function close(){generation++;controller?.abort();controller=null;release();if(panel)panel.hidden=true;if(button)button.hidden=false;if(overlay)overlay.hidden=true;}
 function install(){
  const doc=root.document,wrap=doc?.getElementById('mapWrap');if(!wrap)return;
  button=doc.createElement('button');button.id='postcardLiveTest';button.type='button';button.textContent='▶';button.title=text('Essai carte principale');button.setAttribute('aria-label',button.title);
  panel=doc.createElement('div');panel.id='postcardLivePanel';panel.hidden=true;
  panel.innerHTML='<strong data-i18n>Simulation · carte principale</strong><small>5 km · 100 images/km · 21 images/s</small><span id="postcardLiveStatus" role="status"></span><img id="postcardLiveImage" alt="" hidden><div><button id="postcardLiveStop" data-i18n>Arrêter</button><button id="postcardLiveReplay" data-i18n hidden>Rejouer</button><button id="postcardLiveClose" data-i18n>Fermer</button></div>';
  panel.querySelectorAll('[data-i18n]').forEach(node=>{node.textContent=text(node.textContent);});
  overlay=doc.createElement('canvas');overlay.id='postcardLiveStory';overlay.hidden=true;overlay.setAttribute('aria-hidden','true');
  wrap.append(button,panel,overlay);const $=id=>doc.getElementById(id),status=$('postcardLiveStatus'),image=$('postcardLiveImage'),stop=$('postcardLiveStop'),again=$('postcardLiveReplay');
  $('postcardLiveClose').onclick=close;stop.onclick=()=>controller?.abort();
  button.onclick=async()=>{
   close();const token=++generation;panel.hidden=false;button.hidden=true;image.hidden=true;image.removeAttribute('src');again.hidden=true;stop.hidden=false;status.textContent=text('Préparation…');
   const route=root.NauticPostcard?.prepare(root.NauticPostcard.choices(root.nauticPostcardRoutes?.()||{}).preferred);let lastStory=null;
   if(!route||route.total<5000){status.textContent=text('Aucun trajet enregistré.');stop.hidden=true;return;}
   controller=new AbortController();
   try{
    if(native()?.postcardFrameBegin){cacheToken=native().postcardFrameBegin();if(!cacheToken)throw Error('storage');}
    const result=await root.nauticMainPostcardTest(route,{signal:controller.signal,onFrame:(data,i)=>{
     if(token!==generation)throw Error('cancelled');
     const url=cacheToken?native().postcardFrameWrite(cacheToken,i,data):data;if(!url)throw Error('storage');images.push(url);
    },onStory:(scene,pictures)=>{
     if(token!==generation)return;
     // Same artwork in the live view and in every saved JPEG.
     const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight),key=[scene.town?.name,scene.photo?.d,w,h].join('|');
     if(key===lastStory)return;lastStory=key;
     if(overlay.width!==w)overlay.width=w;if(overlay.height!==h)overlay.height=h;
     overlay.hidden=!scene.town&&!scene.photo;
     const ctx=overlay.getContext('2d');ctx.clearRect(0,0,w,h);if(!overlay.hidden)paintStory(ctx,w,h,scene,pictures);
    },onProgress:(i,n)=>{status.textContent=route.item.name+' · '+i+'/'+n;}});
    if(token!==generation)return;
    status.textContent=result.count+' / '+count+' · '+result.elapsed.toFixed(1)+' s · '+result.fps.toFixed(1)+' '+text('images/s')+(result.incomplete?' · '+result.incomplete+' '+text('images avec tuiles en cours de chargement'):'');again.hidden=false;
   }catch(e){if(token!==generation)return;release();status.textContent=text(controller.signal.aborted?'Simulation interrompue':'Capture interrompue · carte indisponible');}
   finally{if(token===generation){controller=null;stop.hidden=true;overlay.hidden=true;}}
  };
  again.onclick=async()=>{
   if(controller||!images.length)return;const token=generation;controller=new AbortController();stop.hidden=false;again.hidden=true;image.hidden=false;
   try{await replay(images,async(src,i)=>{image.src=src;if(image.decode)await image.decode();status.textContent=(i+1)+' / '+images.length;},{signal:controller.signal});}
   catch(_){}finally{if(token===generation){controller=null;stop.hidden=true;again.hidden=false;}}
  };
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)controller?.abort();});
 }
 root.NauticPostcardLive={run,replay,close,install,count,storyFor,storyAt,discoverTowns,paintStory};
 if(typeof module==='object')module.exports=root.NauticPostcardLive;
 if(root.document)install();
})(typeof window==='object'?window:globalThis);
