/* Independent, opt-in race viewer. No race data enter the navigation AIS
 * cache, alerts, GPS, or local settings. Only five known MMSI are requested. */
(function(root){
 'use strict';
 const fleet=[
  {id:'503180620',name:'First Light',color:'#61c9f3'},
  {id:'503204210',name:'Min River',color:'#f9c86b'},
  {id:'503097760',name:'Disko Trooper',color:'#7ce1af'},
  {id:'503118290',name:'Wild Thing 100',color:'#f297a4'},
  {id:'503075540',name:'Roaring Forty',color:'#c6b6ff'}
 ];
 const url='https://ais.openwaters.io/v1/vessels?mmsi='+fleet.map(b=>b.id).join(',');
 const poll=120000,day=86400000,positionTypes=new Set(['PositionReport','StandardClassBPositionReport','ExtendedClassBPositionReport','LongRangeAisBroadcastMessage']);
 function read(data,now=Date.now()){
  const out=new Map();
  if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Invalid AIS response');
  for(const f of data.features){
   const p=f?.properties||{},id=String(p.mmsi??f?.id),xy=f?.geometry?.coordinates,time=Date.parse(p.seen);
   if(!fleet.some(b=>b.id===id)||f?.geometry?.type!=='Point'||!Array.isArray(xy)||!Number.isFinite(xy[0])||!Number.isFinite(xy[1])||Math.abs(xy[0])>180||Math.abs(xy[1])>90||!Number.isFinite(time)||time>now+30000)continue;
   const dated=positionTypes.has(p.msg_type),speed=Number.isFinite(p.sog)&&p.sog>=0&&p.sog<102.3?p.sog:null,course=Number.isFinite(p.cog)&&p.cog>=0&&p.cog<360?p.cog:null;
   const row={id,lat:xy[1],lon:xy[0],time,dated,speed,course};
   if(!out.has(id)||out.get(id).time<time)out.set(id,row);
  }
  return out;
 }
 function appearance(row,now=Date.now()){
  const age=Math.max(0,now-row.time);
  return {visible:age<=day,opacity:!row.dated ? .45 : age<=300000 ? 1 : age<=3600000 ? .72 : .38};
 }
 function retryDelay(response,now=Date.now()){
  const raw=response?.headers?.get?.('Retry-After'),seconds=raw===null||raw===undefined||raw===''?NaN:Number(raw),date=Date.parse(raw);
  return Math.max(600000,Number.isFinite(seconds)?seconds*1000:Number.isFinite(date)?date-now:0);
 }
 const api={fleet,url,read,appearance,retryDelay,poll,day};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
 const doc=root.document;
 if(!doc)return;
 const tr=s=>root.NauticCatalog?.uiText(s)||s;
 const make=(tag,cls)=>{const e=doc.createElement(tag);if(cls)e.className=cls;return e;};
 let dialog,map,markers,rows=new Map(),history=new Map(),panel,list,status,tileWarning,request=null,timer=0,nextAllowed=0,opened=false,foreground=true,generation=0,fitted=false,phase='Recherche…';
 const isActive=()=>opened&&foreground&&dialog?.open&&!doc.hidden;
 function render(){
  if(!dialog?.open)return;
  status.textContent=tr(phase);
  list.replaceChildren();markers?.clearLayers();
  const now=Date.now(),bounds=[];
  for(const boat of fleet){
   const row=rows.get(boat.id),button=make('button','nautic-race-row');button.type='button';
   const name=make('strong'),meta=make('small');name.textContent=boat.name;name.style.color=boat.color;
   if(!row){meta.textContent=tr('Aucune position reçue');button.disabled=true;}
   else{
    const look=appearance(row,now),stamp=new Date(row.time).toISOString().slice(0,16).replace('T',' ')+' UTC';
    const quality=tr(!row.dated?'Horodatage de position incertain':look.visible?'Dernier relevé AIS':'Position ancienne');
    meta.textContent=quality+' · '+stamp+(row.dated&&row.speed!==null?' · '+row.speed.toFixed(1)+' kn':'');
    button.disabled=!look.visible||!map;
    if(look.visible&&map&&root.L){
     const point=[row.lat,row.lon],icon=make('div','nautic-race-marker'),img=make('img'),label=make('span');
     img.src='models/voilier_'+(row.course===null?'profile':'plan')+'.png';img.alt='';if(row.course!==null)img.style.transform='rotate('+row.course+'deg)';
     label.textContent=boat.name;label.style.borderColor=boat.color;icon.append(img,label);
     const mark=root.L.marker(point,{icon:root.L.divIcon({html:icon,className:'nautic-race-icon',iconSize:[38,38],iconAnchor:[19,19]}),opacity:look.opacity,keyboard:true,title:boat.name}).addTo(markers);
     const popup=make('div');popup.textContent=boat.name+' · '+meta.textContent;mark.bindPopup(popup);
     const path=(history.get(boat.id)||[]).filter(p=>now-p.time<=day);
     if(path.length>1)root.L.polyline(path.map(p=>[p.lat,p.lon]),{color:boat.color,weight:2,opacity:.65,dashArray:'4 5',interactive:false}).addTo(markers);
     if(row.dated)bounds.push(point);
     button.onclick=()=>{map.setView(point,Math.max(map.getZoom(),10));mark.openPopup();};
    }
   }
   button.append(name,meta);list.append(button);
  }
  if(map&&!fitted&&bounds.length){map.fitBounds(bounds,{padding:[38,38],maxZoom:11});fitted=true;}
 }
 function cancel(){clearTimeout(timer);timer=0;generation++;request?.abort();request=null;}
 function schedule(){
  clearTimeout(timer);if(!isActive())return;
  timer=setTimeout(()=>refresh(),Math.max(1000,nextAllowed-Date.now()));
 }
 async function refresh(){
  if(!isActive()||request)return;
  if(Date.now()<nextAllowed){schedule();return;}
  const token=++generation,controller=new AbortController();request=controller;nextAllowed=Date.now()+poll;
  phase='Recherche…';render();
  const deadline=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await root.fetch(url,{signal:controller.signal,cache:'no-store'});
   if(token!==generation||!isActive())return;
   if(response.status===429){nextAllowed=Date.now()+retryDelay(response);phase='HTTP 429 · reprise ultérieure';return;}
   if(!response.ok)throw Error('HTTP '+response.status);
   const received=read(await response.json());
   if(token!==generation||!isActive())return;
   for(const [id,row] of received){
    const previous=rows.get(id);if(previous&&previous.time>row.time)continue;
    rows.set(id,row);
    if(row.dated){const path=history.get(id)||[],last=path.at(-1);
     if(!last||row.time>last.time){path.push(row);history.set(id,path.filter(p=>row.time-p.time<=day).slice(-120));}
    }
   }
   phase=received.size?'Dernières positions disponibles':'Aucune position reçue';
  }catch(_){if(token===generation)phase='Relevé indisponible';}
  finally{clearTimeout(deadline);if(token===generation){request=null;render();schedule();}}
 }
 function close(){
  opened=false;cancel();if(map){map.remove();map=null;markers=null;}dialog?.remove();dialog=null;fitted=false;
 }
 function open(){
  if(opened)return;
  opened=true;fitted=false;
  dialog=make('dialog');dialog.id='nauticRaceDialog';dialog.setAttribute('aria-labelledby','nauticRaceTitle');
  const top=make('div','dialogTop'),title=make('h2'),exit=make('button');title.id='nauticRaceTitle';title.textContent='Sydney–Hobart 2026';exit.type='button';exit.textContent='✕';exit.setAttribute('aria-label',tr('Fermer'));exit.onclick=()=>dialog.close();top.append(title,exit);
  panel=make('div','nautic-race-panel');status=make('div','nautic-race-status');status.setAttribute('role','status');
  const mapHost=make('div','nautic-race-map');tileWarning=make('small','nautic-race-tile-status');tileWarning.hidden=true;tileWarning.textContent=tr('Carte indisponible');
  const actions=make('div','nautic-race-actions'),fit=make('button');fit.type='button';fit.textContent=tr('Toute la flotte');fit.onclick=()=>{fitted=false;render();};
  const source=make('small');source.textContent='AIS · Open Waters · 5 MMSI · UTC';actions.append(fit,source);
  list=make('div','nautic-race-list');
  const note=make('small','muted');note.textContent=tr('Suivi expérimental · pas un classement officiel. Les pointillés relient les relevés reçus.');
  panel.append(status,mapHost,tileWarning,actions,list,note);dialog.append(top,panel);doc.body.append(dialog);
  dialog.addEventListener('close',close,{once:true});dialog.showModal();
  if(root.L){
   map=root.L.map(mapHost,{zoomControl:true,attributionControl:true}).setView([-37.4,150],5);
   const tiles=root.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'});
   const errors=new Set();tiles.on('tileerror',e=>{errors.add(e.tile);tileWarning.hidden=false;});tiles.on('tileload tileunload',e=>{errors.delete(e.tile);tileWarning.hidden=errors.size===0;});tiles.addTo(map);
   markers=root.L.layerGroup().addTo(map);map.invalidateSize();
  }else{tileWarning.hidden=false;fit.disabled=true;}
  render();refresh();schedule();
 }
 root.nauticOpenRace=open;
 root.nauticRaceForeground=value=>{foreground=String(value)!=='false';if(!opened)return;if(!foreground){cancel();}else{render();refresh();schedule();}};
 doc.addEventListener('visibilitychange',()=>{if(!opened)return;if(doc.hidden){cancel();}else{render();refresh();schedule();}});
 root.addEventListener('pagehide',()=>{if(opened){cancel();map?.remove();map=null;}});
 root.addEventListener('nautic-language-change',()=>{if(opened)render();});
})(typeof window==='undefined'?globalThis:window);
