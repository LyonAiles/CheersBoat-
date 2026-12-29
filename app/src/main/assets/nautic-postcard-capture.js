/* Capture using the same MapLibre renderer/style as the navigation chart.
 * One temporary, bounded renderer; no changes to the live chart or GPS. */
(function(root){
 'use strict';
 function event(engine,name,signal,timeout=14000,trigger){
  return new Promise((resolve,reject)=>{
   let timer;
   const finish=(error)=>{clearTimeout(timer);engine.off(name,ready);signal?.removeEventListener('abort',cancel);error?reject(error):resolve();};
   const ready=()=>finish(),cancel=()=>finish(new Error('cancelled'));
   if(signal?.aborted)return cancel();
   engine.on(name,ready);signal?.addEventListener('abort',cancel,{once:true});
   timer=setTimeout(()=>finish(new Error('map timeout')),timeout);
   try{trigger?.();}catch(e){finish(e);}
  });
 }
 function coordinates(route){return route.points.map(p=>[p.lon,p.lat]);}
 function itinerary(route){
  // First a complete north-up trace; then the route stages at local 3D scale.
  return [{overview:true,d:0},...route.stages.slice(0,3).map(stage=>({stage,d:stage.d}))];
 }
 // 300 images/km, up to 25 km; JPEGs are cached on disk on Android.
 function maxDensity(){return 300;}
 function frameCount(route,density=25){
  const n=Math.max(5,Math.min(maxDensity(route),Math.round(Number(density)||25)));
  return Math.min(7501,Math.max(2,Math.ceil(route.total/1000*n)+1));
 }
 function sequence(route,density=25){
  const count=frameCount(route,density);
  return [{overview:true,d:0},...Array.from({length:count},(_,i)=>({sequence:true,d:route.total*i/(count-1)}))];
 }
 function captureSize(width,height,portrait){
  if(portrait){
   const ratio=width>0&&height>0?Math.max(.56,Math.min(.88,width/height)):.70;
   return {width:Math.round(720*ratio),height:720};
  }
  return {width:700,height:420};
 }
 function direction(route,d){
  const a=route.at(Math.max(0,d-65)),b=route.at(Math.min(route.total,d+65)),r=Math.PI/180;
  const dl=(b.lon-a.lon)*r,la=a.lat*r,lb=b.lat*r;
  return Math.atan2(Math.sin(dl)*Math.cos(lb),Math.cos(la)*Math.sin(lb)-Math.sin(la)*Math.cos(lb)*Math.cos(dl))/r;
 }
 function captureRendered(engine,canvas,decorate){
     const source=engine.getCanvas();if(!source.width||!source.height)throw Error('empty map');
     const scale=Math.min(1,760/Math.max(source.width,source.height));
     const width=Math.round(source.width*scale),height=Math.round(source.height*scale);if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
     const ctx=canvas.getContext('2d');if(!ctx)throw Error('canvas unavailable');
     ctx.drawImage(source,0,0,canvas.width,canvas.height);
     decorate?.(ctx,canvas.width,canvas.height);
     // No dashboard/controls are captured. Preserve attribution in the actual image.
     const satellite=!!engine.getLayer?.('nautic-satellite');ctx.fillStyle='rgba(255,255,255,.92)';ctx.fillRect(0,canvas.height-(satellite?32:18),canvas.width,satellite?32:18);
     ctx.fillStyle='#15394a';ctx.font='11px sans-serif';if(satellite)ctx.fillText(root.NauticScene3D?.imageryAttribution?.(engine)||'Imagery © Esri',5,canvas.height-19);ctx.fillText('© OpenStreetMap contributors · OpenMapTiles · OpenFreeMap',5,canvas.height-5);
     return canvas.toDataURL('image/jpeg',.76);
 }
 function snapshot(engine,signal,canvas){
  return new Promise((resolve,reject)=>{
   let timer;
   const done=(error,image)=>{clearTimeout(timer);engine.off('render',render);signal?.removeEventListener('abort',cancel);error?reject(error):resolve(image);};
   const cancel=()=>done(new Error('cancelled'));
   const render=()=>{
    try{
     done(null,captureRendered(engine,canvas));
    }catch(error){done(error);}
   };
   if(signal?.aborted)return cancel();
   engine.on('render',render);signal?.addEventListener('abort',cancel,{once:true});
   timer=setTimeout(()=>done(new Error('render timeout')),2500);engine.triggerRepaint();
  });
 }
 async function collect(route,{signal,onImage=()=>{},onProgress=()=>{},shots:requestedShots,size}={}){
  if(!route?.points?.length||signal?.aborted)throw Error('no route');
  await root.nauticLoadPostcardMap?.();
  if(signal?.aborted||!root.maplibregl)throw Error('map unavailable');
  const spec=root.nauticPostcardMapStyle?.()||{style:'https://tiles.openfreemap.org/styles/liberty',pitch:65};
  const host=root.document.createElement('div');host.className='postcard-capture-host';host.setAttribute('aria-hidden','true');
  const dimensions=size||captureSize(0,0,false);
  Object.assign(host.style,{position:'fixed',left:'-10000px',top:'0',width:dimensions.width+'px',height:dimensions.height+'px',pointerEvents:'none'});
  root.document.body.append(host);
  let engine;
  try{
   const coords=coordinates(route),first=coords[0];
   engine=new root.maplibregl.Map({container:host,style:spec.style,center:first,zoom:12,interactive:false,attributionControl:false,pixelRatio:1,canvasContextAttributes:{preserveDrawingBuffer:true}});
   await event(engine,'load',signal,18000);
   if(spec.satellite&&!root.NauticScene3D?.prepareSatellite(engine))throw Error('satellite unavailable');
   engine.addSource('postcard-route',{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:coords}}});
   engine.addLayer({id:'postcard-halo',type:'line',source:'postcard-route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#ffffff','line-width':8,'line-opacity':.88}});
   engine.addLayer({id:'postcard-trace',type:'line',source:'postcard-route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#087baf','line-width':5}});
   const sourceData=(d)=>{const p=route.at(d);return {type:'Feature',properties:{},geometry:{type:'Point',coordinates:[p.lon,p.lat]}};};
   engine.addSource('postcard-location',{type:'geojson',data:sourceData(0)});
   engine.addLayer({id:'postcard-location',type:'circle',source:'postcard-location',paint:{'circle-radius':7,'circle-color':'#ef9b27','circle-stroke-width':2,'circle-stroke-color':'white'}});
   const shots=requestedShots||itinerary(route),canvas=root.document.createElement('canvas');
   for(let i=0;i<shots.length;i++){
    const shot=shots[i];if(signal?.aborted)throw Error('cancelled');
    onProgress(i+1,shots.length);
    await event(engine,'idle',signal,12000,()=>{
     engine.getSource('postcard-location').setData(sourceData(shot.d));
     if(shot.overview){const bounds=new root.maplibregl.LngLatBounds();coords.forEach(p=>bounds.extend(p));engine.fitBounds(bounds,{padding:48,maxZoom:16,duration:0,pitch:0,bearing:0});}
     else{const p=route.at(shot.d);engine.jumpTo({center:[p.lon,p.lat],zoom:16.5,pitch:Math.max(45,Math.min(70,Number(spec.pitch)||65)),bearing:direction(route,shot.d),padding:{top:Math.round(dimensions.height*.18),bottom:0,left:0,right:0}});}
     engine.triggerRepaint();
    });
    if(engine.areTilesLoaded&&!engine.areTilesLoaded())throw Error('tiles unavailable');
    const image=await snapshot(engine,signal,canvas);
    await onImage(shot,image);
   }
  }finally{try{engine?.remove();}finally{host.remove();}}
 }
 root.NauticPostcardCapture={collect,itinerary,sequence,direction,captureSize,maxDensity,frameCount,captureRendered};
 if(typeof module==='object')module.exports=root.NauticPostcardCapture;
})(typeof window==='object'?window:globalThis);
