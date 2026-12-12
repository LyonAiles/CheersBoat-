/* Optional personal-use AIS experiment. Never infer absence of boats from an empty feed. */
(()=>{
 const C=window.NauticAISCore,wrap=document.getElementById('mapWrap');if(!C||!wrap)return;
 let enabled=localStorage.getItem('nautic-ais-enabled')==='true',foreground=true,fix=null,subscribed=null,stream=null,rows=new Map(),paint=null,phase='Arrêté',leaf=null;
 const status=document.createElement('output');status.id='aisTrafficStatus';status.style.cssText='position:absolute;left:8px;bottom:62px;z-index:740;max-width:85%;padding:3px 6px;border-radius:6px;background:#103746cc;color:#d4eef5;font-size:11px;pointer-events:none';wrap.append(status);
 function report(){status.hidden=!enabled||wrap.classList.contains('nautic-no-chart');status.textContent='AIS · 10 km · '+phase;const detail=document.getElementById('settingAisTrafficState');if(detail)detail.textContent=phase+' · positions réseau complémentaires, couverture non garantie.';}
 const text=r=>(r.name||'MMSI '+r.mmsi)+' · '+(r.distance/1000).toFixed(1)+' km'+(r.speed===null?'':' · '+r.speed.toFixed(1)+' km/h')+' · reçu il y a '+Math.max(0,Math.round((Date.now()-r.time)/1000))+' s · Open Waters / '+r.source;
 function render(){
  paint=null;const visible=enabled&&foreground&&C.valid(fix)&&Date.now()-fix.t<=60000&&!wrap.classList.contains('nautic-no-chart');
  const list=visible?C.nearby([...rows.values()],fix):[];
  const geo={type:'FeatureCollection',features:list.map(r=>({type:'Feature',geometry:{type:'Point',coordinates:[r.lon,r.lat]},properties:{mmsi:r.mmsi,label:text(r),stale:r.stale}}))};
  const vector=window.nauticVectorAIS?.(geo)===true;
  if(typeof map!=='undefined'&&map&&window.L){if(!leaf)leaf=L.layerGroup().addTo(map);leaf.clearLayers();if(!vector)for(const r of list){const content=document.createElement('div');content.textContent=text(r);L.circleMarker([r.lat,r.lon],{radius:6,color:'#fff',weight:1,fillColor:'#f1ab37',fillOpacity:r.stale?.4:.9}).bindPopup(content).addTo(leaf);}}
  if(phase.startsWith('Flux actif'))phase='Flux actif · '+list.length+' position(s) reçue(s)';report();
 }
 function draw(){if(paint===null)paint=setTimeout(render,250);}
 function close(){stream?.close();stream=null;subscribed=null;}
 function connect(){
  if(!enabled||!foreground||document.hidden){close();draw();return;}
  if(!C.valid(fix)||Date.now()-fix.t>60000){close();phase='GPS actuel requis';draw();return;}
  if(stream&&subscribed&&C.distance(fix,subscribed)<500){draw();return;}
  close();let bbox;try{bbox=C.box(fix);}catch(e){phase=e.message;draw();return;}
  subscribed={...fix};phase='Connexion…';report();
  const source=new EventSource('https://ais.openwaters.io/v1/stream?bbox='+bbox.join(',')+'&snapshot=1');stream=source;
  source.onmessage=e=>{if(stream!==source)return;let v;try{v=JSON.parse(e.data);}catch(_){return;}
   if(v.type==='welcome'){phase='Flux actif · 0 position(s) reçue(s)';draw();return;}
   if(v.type==='error'){phase='Flux refusé';close();draw();return;}
   const old=rows.get(String(v.mmsi)),r=C.parse(v,old);if(r)rows.set(r.mmsi,r);draw();
  };
  source.onerror=()=>{if(stream===source){phase='Connexion interrompue · nouvelle tentative';draw();}};
 }
 function configure(value){enabled=value===true;localStorage.setItem('nautic-ais-enabled',String(enabled));if(!enabled){close();rows.clear();phase='Arrêté';}connect();draw();}
 window.nauticAISForeground=value=>{foreground=String(value)!=='false';connect();};
 window.addEventListener('nauticgpsfix',e=>{fix=e.detail;connect();});
 document.addEventListener('visibilitychange',connect);
 window.addEventListener('pagehide',close);
 setInterval(()=>{if(!enabled)return;for(const [id,r]of rows)if(Date.now()-r.time>300000)rows.delete(id);connect();draw();},15000);
 const content=document.getElementById('dialogContent');
 function settings(){if(!content?.querySelector('#settingNetworkReport')||document.getElementById('settingAisTraffic'))return;
  const box=document.createElement('div'),label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.id='settingAisTraffic';input.checked=enabled;input.onchange=()=>configure(input.checked);label.append(input,' AIS expérimental · rayon 10 km (Open Waters)');
  const note=document.createElement('small');note.id='settingAisTrafficState';box.append(label,note);content.append(box);report();window.nauticNumberObjects?.();
 }
 if(content)new MutationObserver(settings).observe(content,{childList:true});
 new MutationObserver(()=>{draw();}).observe(wrap,{attributes:true,attributeFilter:['class']});
 window.addEventListener('nauticaisready',draw);report();
})();
