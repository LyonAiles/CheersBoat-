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
 async function run(engine,route,{signal,onFrame=()=>{},onProgress=()=>{},capture,pace=interval}={}){
  if(route.total<5000)throw Error('route too short');
  const api=root.NauticPostcardCapture,canvas=capture?null:root.document.createElement('canvas'),take=capture||(()=>api.captureRendered(engine,canvas));
  const camera=i=>{const d=i*10,p=route.at(d);return {center:[p.lon,p.lat],zoom:16.5,pitch:65,bearing:api.direction(route,d),padding:{top:0,bottom:0,left:0,right:0}};};
  aborted(signal);engine.jumpTo(camera(0));engine.triggerRepaint();
  // Only the first position gets time to load; never wait for idle at every step.
  const loading=clock();while(engine.areTilesLoaded?.()===false&&clock()-loading<5000)await wait(100,signal);
  const started=clock();let incomplete=0;
  for(let i=0;i<count;i++){
   aborted(signal);const begin=clock();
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
 let controller=null,cacheToken=null,images=[],panel=null,button=null,generation=0;
 const native=()=>root.NauticAndroid;
 function release(){if(cacheToken){try{native()?.postcardFrameEnd?.(cacheToken);}catch(_){}cacheToken=null;}images=[];}
 function close(){generation++;controller?.abort();controller=null;release();if(panel)panel.hidden=true;if(button)button.hidden=false;}
 function install(){
  const doc=root.document,wrap=doc?.getElementById('mapWrap');if(!wrap)return;
  button=doc.createElement('button');button.id='postcardLiveTest';button.type='button';button.textContent='▶';button.title=text('Essai carte principale');button.setAttribute('aria-label',button.title);
  panel=doc.createElement('div');panel.id='postcardLivePanel';panel.hidden=true;
  panel.innerHTML='<strong data-i18n>Simulation · carte principale</strong><small>5 km · 100 images/km · 21 images/s</small><span id="postcardLiveStatus" role="status"></span><img id="postcardLiveImage" alt="" hidden><div><button id="postcardLiveStop" data-i18n>Arrêter</button><button id="postcardLiveReplay" data-i18n hidden>Rejouer</button><button id="postcardLiveClose" data-i18n>Fermer</button></div>';
  panel.querySelectorAll('[data-i18n]').forEach(node=>{node.textContent=text(node.textContent);});
  wrap.append(button,panel);const $=id=>doc.getElementById(id),status=$('postcardLiveStatus'),image=$('postcardLiveImage'),stop=$('postcardLiveStop'),again=$('postcardLiveReplay');
  $('postcardLiveClose').onclick=close;stop.onclick=()=>controller?.abort();
  button.onclick=async()=>{
   close();const token=++generation;panel.hidden=false;button.hidden=true;image.hidden=true;image.removeAttribute('src');again.hidden=true;stop.hidden=false;status.textContent=text('Préparation…');
   const route=root.NauticPostcard?.prepare(root.NauticPostcard.choices(root.nauticPostcardRoutes?.()||{}).preferred);
   if(!route||route.total<5000){status.textContent=text('Aucun trajet enregistré.');stop.hidden=true;return;}
   controller=new AbortController();
   try{
    if(native()?.postcardFrameBegin){cacheToken=native().postcardFrameBegin();if(!cacheToken)throw Error('storage');}
    const result=await root.nauticMainPostcardTest(route,{signal:controller.signal,onFrame:(data,i)=>{
     if(token!==generation)throw Error('cancelled');
     const url=cacheToken?native().postcardFrameWrite(cacheToken,i,data):data;if(!url)throw Error('storage');images.push(url);
    },onProgress:(i,n)=>{status.textContent=route.item.name+' · '+i+'/'+n;}});
    if(token!==generation)return;
    status.textContent=result.count+' / '+count+' · '+result.elapsed.toFixed(1)+' s · '+result.fps.toFixed(1)+' '+text('images/s')+(result.incomplete?' · '+result.incomplete+' '+text('images avec tuiles en cours de chargement'):'');again.hidden=false;
   }catch(e){if(token!==generation)return;release();status.textContent=text(controller.signal.aborted?'Simulation interrompue':'Capture interrompue · carte indisponible');}
   finally{if(token===generation){controller=null;stop.hidden=true;}}
  };
  again.onclick=async()=>{
   if(controller||!images.length)return;const token=generation;controller=new AbortController();stop.hidden=false;again.hidden=true;image.hidden=false;
   try{await replay(images,async(src,i)=>{image.src=src;if(image.decode)await image.decode();status.textContent=(i+1)+' / '+images.length;},{signal:controller.signal});}
   catch(_){}finally{if(token===generation){controller=null;stop.hidden=true;again.hidden=false;}}
  };
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)controller?.abort();});
 }
 root.NauticPostcardLive={run,replay,close,install,count};
 if(typeof module==='object')module.exports=root.NauticPostcardLive;
 if(root.document)install();
})(typeof window==='object'?window:globalThis);
