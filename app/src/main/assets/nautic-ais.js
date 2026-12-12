/* Optional personal-use AIS experiment. Never infer absence of boats from an empty feed. */
(()=>{
 const C=window.NauticAISCore,M=window.NauticAISMotion,wrap=document.getElementById('mapWrap');if(!C||!wrap)return;
 let enabled=localStorage.getItem('nautic-ais-enabled')==='true',foreground=true,fix=null,subscribed=null,stream=null,rows=new Map(),paint=null,phase='Arrêté',leaf=null,localNetwork=null,networkCenter=null,networkSource=null,ghosts=localStorage.getItem('nautic-ais-ghosts')!=='false',eta=localStorage.getItem('nautic-ais-eta')==='true';
 let autoTrematage=localStorage.getItem('nautic-ais-trematage')==='true',autoMinutes=Number(localStorage.getItem('nautic-ais-trematage-minutes'))||3;autoMinutes=Math.max(.5,Math.min(15,autoMinutes));const approachGate=M.approachGate(),cadence=C.cadence();
 const status=document.createElement('output');status.id='aisTrafficStatus';status.style.cssText='position:absolute;left:8px;bottom:62px;z-index:740;max-width:85%;padding:3px 6px;border-radius:6px;background:#103746cc;color:#d4eef5;font-size:11px;pointer-events:none';wrap.append(status);
 function intervalLabel(id=null){const seconds=cadence.mean(Date.now(),id);if(seconds===null)return id===null?'Rafraîch. moy. : en mesure':'';return 'Rafraîch. moy. ≈ '+(seconds<60?Math.max(1,Math.round(seconds))+' s':(seconds/60).toLocaleString('fr-FR',{maximumFractionDigits:1})+' min');}
 function report(){status.hidden=!enabled||wrap.classList.contains('nautic-no-chart');status.textContent='AIS · 10 km · '+phase+(phase.startsWith('Flux actif')?' · '+intervalLabel():'');const detail=document.getElementById('settingAisTrafficState');if(detail)detail.textContent=phase+' · '+intervalLabel()+' · positions réseau complémentaires, couverture non garantie.';}
 const text=r=>(r.name||'MMSI '+r.mmsi)+' · '+(r.distance/1000).toFixed(1)+' km'+(r.speed===null?'':' · '+r.speed.toFixed(1)+' km/h')+' · reçu il y a '+Math.max(0,Math.round((Date.now()-r.time)/1000))+' s'+(intervalLabel(r.mmsi)?' · '+intervalLabel(r.mmsi):'')+' · Open Waters / '+r.source;
 const leafMarkers=new Map();let leafTrails=null;
 const style=document.createElement('style');style.textContent='.nautic-ais-icon,.nautic-ais-map-marker{background:none!important;border:0!important}.nautic-ais-symbol{position:relative;width:14px;height:18px;pointer-events:auto}.nautic-ais-eta{position:absolute;top:17px;left:6px;white-space:nowrap;font:bold 10px sans-serif;color:#fff;text-shadow:0 1px 3px #000;background:#123d4cbb;padding:1px 3px;border-radius:3px}';document.head.append(style);
 function getNetwork(){
  const source=window.nauticAISNetwork?.();if(!M||!source||!fix)return null;
  if(localNetwork&&source.local===networkSource&&C.distance(fix,networkCenter)<500)return localNetwork;
  const elements=(source.elements||[]).filter(e=>e.geometry?.some(p=>C.distance(p,fix)<15000));
  const parsed=window.NauticWaterways?.parse(elements);const nearby=(source.local?.edges||[]).filter(e=>C.distance(e.a,fix)<15000);
  // Prefer one connected topology; mixing independent catalogues creates false junctions.
  const edges=parsed?.edges?.length?parsed.edges:nearby;
  localNetwork=M.network(edges,source.local?.items||[]);networkCenter={...fix};networkSource=source.local;return localNetwork;
 }
 const colors=new Map(),hues=[];
 function vesselColor(id){if(colors.has(id))return colors.get(id);let hue=(Number(id)*137.507764)%360;for(let i=0;i<360;i++){if(!hues.some(h=>Math.abs((hue-h+540)%360-180)<Math.max(.5,100/(hues.length+1))))break;hue=(hue+137.507764)%360;}hues.push(hue);const color='hsl('+hue.toFixed(3)+', 85%, 65%)';colors.set(id,color);return color;}
 function symbol(r,ghost,minutes,color,bearing=0){const motion=M.motion(r),moving=Number.isFinite(motion.speed)&&motion.speed>=.7,unknown=!Number.isFinite(motion.speed)||(moving&&!Number.isFinite(motion.course)),course=Number.isFinite(motion.course)?motion.course:0,opacity=ghost?ghost.opacity:r.stale?.5:1;
  const body=unknown?'<path d="M12 3L21 15L12 27L3 15Z" fill="#b0b9c3"/>':moving?'<path d="M12 2 L20 13 L18 26 L6 26 L4 13 Z" fill="'+color+'"/><path d="M12 8V19" stroke="#fff" stroke-width="1"/>':'<circle cx="12" cy="15" r="7" fill="'+color+'"/>';
  return '<div class="nautic-ais-symbol" style="opacity:'+opacity+'"><svg width="14" height="18" viewBox="0 0 24 30" style="transform:rotate('+((ghost?.course??course)-bearing)+'deg)">'+body+'</svg>'+(minutes?'<span class="nautic-ais-eta">'+minutes+'</span>':'')+'</div>';
 }
 function render(){
  paint=null;const operational=enabled&&foreground&&!document.hidden&&C.valid(fix)&&Date.now()-fix.t<=60000,visible=operational&&!wrap.classList.contains('nautic-no-chart');
  const now=Date.now(),list=operational?C.nearby([...rows.values()],fix):[],approachers=new Set(list.filter(r=>M.approaching(r,fix,now)).map(r=>r.mmsi)),net=approachers.size&&(ghosts||eta||autoTrematage)?getNetwork():null,points=[],trails=[];
  for(const r of list){
   const closing=approachers.has(r.mmsi),prediction=closing&&ghosts&&net?M.predict(net,r,now):null;
   const meeting=closing&&eta&&net?(M.encounter(net,r,fix,now)||M.closestPassage(net,r,fix,now)):null,minutes=meeting?'≈ '+Math.max(1,Math.round(meeting.seconds/60))+' min':'';
   if(autoTrematage)approachGate.update(r,!!(closing&&net&&M.rearApproach(net,r,fix,now,autoMinutes)),now,()=>window.nauticAISTrematage?.()===true);
   if(!visible)continue;
   const color=closing?vesselColor(r.mmsi):'#8eafb9',label='Position reçue · '+text(r)+(meeting?' · '+meeting.kind+' estimé '+minutes:'');
   // One snapshot holds all three linked objects. Confirmed markers are above their ghosts.
   points.push({id:r.mmsi,lat:r.lat,lon:r.lon,label,ghost:false,color,html:b=>symbol(r,null,minutes,color,b)});
   if(prediction){points.push({id:r.mmsi+'-ghost',lat:prediction.lat,lon:prediction.lon,ghost:true,color,label:'Position estimée · '+text(r)+(prediction.limited?' · projection limitée':''),html:b=>symbol(r,prediction,'',color,b)});trails.push({type:'Feature',geometry:{type:'LineString',coordinates:prediction.path.map(p=>[p.lon,p.lat])},properties:{mmsi:r.mmsi,color}});}
  }
  points.sort((a,b)=>Number(b.ghost)-Number(a.ghost));
  approachGate.prune(now);
  const geo={type:'FeatureCollection',features:trails},vector=window.nauticVectorAIS?.(geo,points)===true;
  if(typeof map!=='undefined'&&map&&window.L){
   if(!leaf){leaf=L.layerGroup().addTo(map);leafTrails=L.layerGroup().addTo(map);}leafTrails.clearLayers();
   const ids=new Set(vector?[]:points.map(p=>p.id));for(const [id,m]of leafMarkers)if(!ids.has(id)){leaf.removeLayer(m);leafMarkers.delete(id);}
   if(!vector){for(const line of trails)L.polyline(line.geometry.coordinates.map(p=>[p[1],p[0]]),{color:line.properties.color,weight:1.5,opacity:.5,interactive:false}).addTo(leafTrails);
    const rotation=typeof userMapRotation==='number'?userMapRotation:0;
    for(const p of points){const content=document.createElement('div');content.textContent=p.label;const icon=L.divIcon({className:'nautic-ais-icon',html:p.html(-rotation),iconSize:[14,18],iconAnchor:[7,9]});let marker=leafMarkers.get(p.id);
     if(!marker){marker=L.marker([p.lat,p.lon],{icon,zIndexOffset:p.ghost?0:1000}).bindPopup(content).addTo(leaf);leafMarkers.set(p.id,marker);}else{marker.setLatLng([p.lat,p.lon]);marker.setIcon(icon);marker.setPopupContent(content);}
    }
   }
  }
  if(phase.startsWith('Flux actif'))phase='Flux actif · '+list.length+' position(s) reçue(s)';report();
 }
 function draw(){if(paint===null)paint=setTimeout(render,250);}
 function close(){cadence.pause();stream?.close();stream=null;subscribed=null;}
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
   const old=rows.get(String(v.mmsi)),r=C.parse(v,old);if(r){rows.set(r.mmsi,r);if(!old||r.time>old.time)cadence.observe(r);}draw();
  };
  source.onerror=()=>{if(stream===source){cadence.pause();phase='Connexion interrompue · nouvelle tentative';draw();}};
 }
 function configure(value){enabled=value===true;localStorage.setItem('nautic-ais-enabled',String(enabled));if(!enabled){close();rows.clear();approachGate.clear();cadence.clear();phase='Arrêté';}connect();draw();}
 window.nauticAISForeground=value=>{foreground=String(value)!=='false';connect();};
 window.addEventListener('nauticgpsfix',e=>{fix=e.detail;connect();});
 document.addEventListener('visibilitychange',connect);
 window.addEventListener('pagehide',close);
 setInterval(()=>{if(!enabled)return;cadence.prune();for(const [id,r]of rows)if(Date.now()-r.time>300000)rows.delete(id);connect();draw();},15000);
 setInterval(()=>{if(enabled&&foreground&&!document.hidden&&rows.size)draw();},1000);
 const content=document.getElementById('dialogContent');
 function settings(){if(!content?.querySelector('#settingNetworkReport')||document.getElementById('settingAisTraffic'))return;
  const box=document.createElement('div'),label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.id='settingAisTraffic';input.checked=enabled;input.onchange=()=>configure(input.checked);label.append(input,' AIS expérimental · rayon 10 km (Open Waters)');
  const note=document.createElement('small');note.id='settingAisTrafficState';box.append(label,note);content.append(box);
  const controls=[['settingAisGhosts','Bateau fantôme et parcours estimé',ghosts,'nautic-ais-ghosts',v=>ghosts=v],['settingAisEta','Temps estimé de croisement ou rattrapage',eta,'nautic-ais-eta',v=>eta=v],['settingAisTrematage','Trématage automatique sur rattrapage AIS',autoTrematage,'nautic-ais-trematage',v=>{autoTrematage=v;approachGate.clear();}]];
  for(const [id,title,value,key,set]of controls){const row=document.createElement('label'),check=document.createElement('input');row.style.display='block';check.type='checkbox';check.id=id;check.checked=value;check.onchange=()=>{set(check.checked);localStorage.setItem(key,String(check.checked));draw();};row.append(check,title);box.append(row);}
  const delayRow=document.createElement('label'),delay=document.createElement('input'),readout=document.createElement('output');delayRow.style.display='block';delay.type='range';delay.id='settingAisTrematageMinutes';delay.min='.5';delay.max='15';delay.step='.5';delay.value=String(autoMinutes);readout.id='settingAisTrematageDelay';const update=()=>{autoMinutes=Number(delay.value);readout.textContent=autoMinutes.toLocaleString('fr-FR')+' min';localStorage.setItem('nautic-ais-trematage-minutes',String(autoMinutes));};delay.oninput=update;readout.textContent=autoMinutes.toLocaleString('fr-FR')+' min';delayRow.append('Déclencher Trématage à moins de ',readout,delay);box.append(delayRow);
  const help=document.createElement('small');help.textContent='Une couleur par bateau en rapprochement, commune à sa position reçue, son fantôme et sa ligne. Les autres bateaux restent visibles sans projection. Hors du fleuve, le temps indique un passage au plus près, pas une rencontre à terre ; les ouvrages inconnus ne peuvent pas être pris en compte. Trématage automatique : deux relevés AIS concordants, approche arrière, cap et GPS récents requis ; une seule commande par approche, sans arrêt automatique.';box.append(help);report();window.nauticNumberObjects?.();
 }
 if(content)new MutationObserver(settings).observe(content,{childList:true});
 new MutationObserver(()=>{draw();}).observe(wrap,{attributes:true,attributeFilter:['class']});
 window.addEventListener('nauticaisready',draw);report();
})();
