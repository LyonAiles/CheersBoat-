/* Independent wall-clock spans (can overlap), saved locally only. */
(function(root){
 const key='cheersboat-startup-reports-v1',configKey='cheersboat-startup-isolation-v1';
 const labels={ui:'Interface (DOM)',chart:'Carte · total',library:'Bibliothèque MapLibre',world:'Données mondiales locales',online:'Fond en ligne · premier rendu',base:'Fond local · premier rendu',overlays:'Couches et pictogrammes carte',gps:'GPS · première position',ais:'AIS · initialisation et attente',aisConnection:'AIS · connexion au flux',weather:'Météo · requête',camera:'Caméra · première image',welcome:'Attente accueil après carte',welcomeMinimum:'Dont attente volontaire de lecture',scene:'Initialisation effets 3D',firstFrame:'Délai après signal avant première image estimée'};
 const switches={local:'Fond mondial local (sans détail Internet)',scene:'Sans relief et effets 3D',models:'Sans modèles 3D des bateaux',sky:'Sans ciel météo (prévisions conservées)',legacyImport:'Sans réimport des archives d’ouvrages (test)'};
 function recorder(now,options){
  const spans={},config={...options},work={};let visible=null;
  function begin(id,start=now()){if(!spans[id])spans[id]={start,end:null,state:'en cours'};}
  function end(id,state='terminé'){if(!spans[id])return;if(spans[id].end!==null)return;spans[id].end=now();spans[id].state=state;}
  function snapshot(){const at=now();return {date:new Date().toISOString(),duration:visible,config,rows:Object.entries(spans).map(([id,s])=>({id,ms:Math.round((s.end??at)-s.start),state:s.state})),work:Object.fromEntries(Object.entries(work).map(([k,v])=>[k,Math.round(v)]))};}
  return {begin,end,has:id=>!!spans[id],snapshot,visible(){if(visible===null)visible=now();},work(id,ms){work[id]=(work[id]||0)+ms;}};
 }
 // Mark consecutive synchronous sections without changing their order or scheduling.
 function phaseRecorder(now){
  let first=null,last=null;const phases=[];
  return {start(){if(first===null)first=last=now();},mark(label){if(last===null)return;const at=now();phases.push({label,ms:Math.round(at-last)});last=at;},snapshot(){return first===null?null:{ms:Math.round(last-first),phases:phases.slice()};}};
 }
 function summarizeBlocks(entries,visible,visibility=[]){
  const result={count:0,max:0,total:0,before:0,after:0,crossing:0,unknown:0,longest:null};
  for(const entry of entries){
   const start=entry.startTime,duration=entry.duration,end=start+duration;
   if(!Number.isFinite(start)||!Number.isFinite(duration)||duration<0)continue;
   const phase=visible===null?'unknown':end<=visible?'before':start>=visible?'after':'crossing';
   result.count++;result[phase]++;result.total+=duration;
   if(!result.longest||duration>result.max){
    let state=visibility.filter(e=>e.at<=start).pop()?.state||'inconnu';
    if(visibility.some(e=>e.at>start&&e.at<end))state='changeant';
    result.max=duration;result.longest={startMs:Math.round(start),endMs:Math.round(end),phase,state};
   }
  }
  return result;
 }
 if(typeof module!=='undefined'){module.exports={recorder,phaseRecorder,summarizeBlocks};return;}
 const doc=root.document;
 function read(k,fallback){try{return JSON.parse(root.localStorage.getItem(k)||'null')??fallback;}catch(_){return fallback;}}
 let saved=read(configKey,{});if(!saved||typeof saved!=='object')saved={};
 // Reset the old local-world-only experiment once when restoring Internet-first charts. Later diagnostic choices remain respected.
 try{if(!root.localStorage.getItem('cheersboat-globe-archive-v1')||!root.localStorage.getItem('cheersboat-network-chart-v1')){saved.local=false;root.localStorage.setItem(configKey,JSON.stringify(saved));root.localStorage.setItem('cheersboat-globe-archive-v1','1');root.localStorage.setItem('cheersboat-network-chart-v1','1');}}catch(_){}

 const config=Object.fromEntries(Object.keys(switches).map(k=>[k,saved[k]===true]));
 let nativeOffset=null;try{const elapsed=root.NauticAndroid?.startupActivityElapsed?.();if(Number.isFinite(elapsed))nativeOffset=Math.max(0,elapsed-root.performance.now());}catch(_){}
 const record=recorder(()=>root.performance.now(),config);record.begin('ui',0);
 const scripts=[],vectorPhases=phaseRecorder(()=>root.performance.now()),syncMeasures=new Map();let previousScript=performance.now();
 let completed=false,stopped=false,panel=null,body=null,copyStatus=null,refreshTimer=0,saveTimer=0;
 const visibility=[{at:0,state:doc.visibilityState}];
 const observeVisibility=()=>visibility.push({at:root.performance.now(),state:doc.visibilityState});
 let observer=null,blocks=null;
 function collectBlocks(entries){if(blocks)for(const e of entries)blocks.push({startTime:e.startTime,duration:e.duration});}
 try{if(root.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){blocks=[];observer=new root.PerformanceObserver(list=>collectBlocks(list.getEntries()));observer.observe({type:'longtask',buffered:true});doc.addEventListener('visibilitychange',observeVisibility);}}catch(_){blocks=null;}
 function snapshot(){const data=record.snapshot();data.scripts=scripts.slice();data.syncMeasures=[...syncMeasures.values()].map(v=>({...v,totalMs:Math.round(v.totalMs),maxMs:Math.round(v.maxMs),maxAt:Math.round(v.maxAt+(nativeOffset||0))}));
  if(blocks)data.blocks=summarizeBlocks(blocks,data.duration,visibility);
  const vector=vectorPhases.snapshot(),script=scripts.find(s=>s.name==='nautic-vector.js');
  if(vector)data.vector={...vector,remainingMs:script?Math.max(0,script.ms-vector.ms):null};
  if(nativeOffset!==null){data.nativeMs=Math.round(nativeOffset);if(data.duration!==null)data.duration+=data.nativeMs;}
  try{const cache=JSON.parse(root.NauticAndroid?.startupChartCacheStats?.()||'null');if(cache&&Number.isFinite(cache.requests))data.cache=cache;}catch(_){}return data;}

 const operationStates={
  gps:{search:'begin',ready:'end',failed:'indisponible'},
  ais:{initial:'begin',gps:'begin',connecting:'begin',active:'end',off:'désactivé',failed:'interrompu',refused:'refusé',paused:'en pause'},
  weather:{loading:'begin',ready:'end',failed:'indisponible'},
  cameras:{released:'begin'}
 };
 function change(){if(!completed||stopped||refreshTimer)return;refreshTimer=setTimeout(()=>{refreshTimer=0;render();},180);}
 const lastStage={};
 function stage(id,value){if(stopped||lastStage[id]===value)return;lastStage[id]=value;const action=operationStates[id]?.[value];if(!action)return;const name=id==='cameras'?'camera':id;if(id==='ais'&&value==='connecting')record.begin('aisConnection');if(id==='ais'&&action!=='begin')record.end('aisConnection',action==='end'?'terminé':action);if(action==='begin')record.begin(name);else{if(action!=='end'&&!record.has(name))record.begin(name);record.end(name,action==='end'?'terminé':action);}change();}
 // Only time the synchronous part of each operation: do not count Promise/network waits.
 function measure(label,fn){if(stopped)return fn();const at=root.performance.now();try{return fn();}finally{const ms=root.performance.now()-at,row=syncMeasures.get(label)||{label,calls:0,totalMs:0,maxMs:0,maxAt:at};row.calls++;row.totalMs+=ms;if(ms>row.maxMs){row.maxMs=ms;row.maxAt=at;}syncMeasures.set(label,row);}}
 const api={measure,begin(id){if(!stopped){record.begin(id);change();}},end(id,state){if(!stopped){record.end(id,state);change();}},stage,vectorStart(){if(!stopped)vectorPhases.start();},vectorMark(label){if(!stopped)vectorPhases.mark(label);},scriptDone(name){const at=performance.now();scripts.push({name,ms:Math.round(at-previousScript)});previousScript=at;},isolated:id=>config[id]===true,resumeNetwork(){config.local=false;saved={...saved,local:false};try{root.localStorage.setItem(configKey,JSON.stringify(saved));}catch(_){}const input=panel?.querySelector('[data-isolation=local]');if(input)input.checked=false;change();},work(id,ms){if(!stopped)record.work(id,ms);},snapshot,show(){mount();panel.hidden=false;render();}};
 root.NauticStartupDiagnostics=api;
 const tr=value=>root.NauticCatalog?.uiText?.(value)||value;
 const fmt=ms=>(ms/1000).toLocaleString(undefined,{minimumFractionDigits:1,maximumFractionDigits:1})+' s';
 let finalSnapshot=null;
 function render(){
  if(!body||panel.hidden)return;const data=finalSnapshot||snapshot();
  const openSections=new Set([...body.querySelectorAll('details[open]')].map(el=>el.dataset.section));body.replaceChildren();
  function restoreSection(el,id){el.dataset.section=id;el.open=openSections.has(id);}
  const total=doc.createElement('strong');total.textContent=data.duration===null?tr('Carte indisponible / pas encore affichée'):tr('Ouverture signalée')+' : '+fmt(data.duration);body.append(total);
  const frame=data.rows.find(row=>row.id==='firstFrame');if(data.duration!==null&&frame?.state==='terminé'){const line=doc.createElement('div');line.textContent='Première image estimée : '+fmt(data.duration+frame.ms);body.append(line);}
  if(data.nativeMs!==undefined){const native=doc.createElement('div');native.textContent='Préparation Android : '+fmt(data.nativeMs);body.append(native);}
  for(const row of data.rows){const line=doc.createElement('div');line.textContent=(labels[row.id]||row.id)+' : '+fmt(row.ms)+(row.state==='terminé'?'':' · '+row.state);body.append(line);}
  if(Object.keys(data.work).length){const cpu=doc.createElement('small');cpu.style.display='block';cpu.textContent='Calcul JS mesuré : '+Object.entries(data.work).map(([k,v])=>k+' '+fmt(v)).join(' · ');body.append(cpu);}
  if(data.cache){const cache=doc.createElement('small');cache.style.display='block';cache.textContent='Carte HTTP : '+data.cache.requests+' requêtes · '+data.cache.cache+' cache · '+data.cache.network+' réseau · '+data.cache.errors+' erreurs · '+fmt(data.cache.headerMs)+' cumul avant en-têtes.';body.append(cache);}
  if(data.blocks){const line=doc.createElement('small');line.style.display='block';line.textContent='Tâches longues WebView ≥ 50 ms : '+data.blocks.count+' · plus longue '+fmt(data.blocks.max);body.append(line);
   const timing=doc.createElement('small');timing.style.display='block';timing.textContent='Avant affichage : '+data.blocks.before+' · chevauchement : '+data.blocks.crossing+' · après : '+data.blocks.after+(data.blocks.unknown?' · non classées : '+data.blocks.unknown:'');body.append(timing);
   if(data.blocks.longest){const b=data.blocks.longest,detail=doc.createElement('small'),offset=data.nativeMs||0;detail.style.display='block';detail.textContent='Plus longue : '+fmt(b.startMs+offset)+' → '+fmt(b.endMs+offset)+(b.state==='hidden'?' · page masquée':b.state==='changeant'?' · visibilité changeante':b.state==='visible'?' · page visible':' · visibilité inconnue');body.append(detail);}
  }
  if(data.vector){const list=doc.createElement('details'),head=doc.createElement('summary');head.textContent='Carte · détail du script ('+data.vector.ms+' ms)';restoreSection(list,'vector');list.append(head);
   for(const phase of data.vector.phases){const row=doc.createElement('div');row.textContent=phase.label+' : '+phase.ms+' ms';list.append(row);}
   if(data.vector.remainingMs!==null){const row=doc.createElement('div');row.textContent='Reste de l’intervalle script (lecture, analyse, attente…) : '+data.vector.remainingMs+' ms';list.append(row);}body.append(list);
  }
  if(data.syncMeasures?.length){const list=doc.createElement('details'),head=doc.createElement('summary');head.textContent='Opérations synchrones · ouverture et suite';restoreSection(list,'sync');list.append(head);
   for(const item of data.syncMeasures.slice().sort((a,b)=>b.maxMs-a.maxMs)){const line=doc.createElement('div');line.textContent=item.label+' : '+item.calls+' appel(s), '+item.totalMs+' ms cumulés, max '+item.maxMs+' ms à '+fmt(item.maxAt);list.append(line);}body.append(list);}
  if(data.scripts?.length){const list=doc.createElement('details'),head=doc.createElement('summary');head.textContent=tr('Scripts : lecture et exécution');restoreSection(list,'scripts');list.append(head);for(const item of data.scripts.slice().sort((a,b)=>b.ms-a.ms)){const line=doc.createElement('div');line.textContent=item.name+' : '+item.ms+' ms';list.append(line);}body.append(list);}
  const note=doc.createElement('small');note.textContent='Durées parallèles, à ne pas additionner. '+(data.nativeMs===undefined?'Temps WebView, hors lancement Android.':'Depuis onCreate Android, hors démarrage du processus.');body.append(note);
  const old=read(key,[]);if(Array.isArray(old)&&old.length){const history=doc.createElement('details'),head=doc.createElement('summary');head.textContent='Historique ('+old.length+')';restoreSection(history,'history');history.append(head);for(const item of old){const line=doc.createElement('div');const modes=Object.keys(switches).filter(k=>item.config?.[k]).map(k=>switches[k]);line.textContent=new Date(item.date).toLocaleString()+' · '+(item.duration==null?'incomplet':fmt(item.duration))+(modes.length?' · '+modes.join(', '):' · normal');history.append(line);}body.append(history);}
 }
 function reportText(){
  const data=finalSnapshot||snapshot();
  const lines=[tr('Diagnostic de démarrage'),new Date(data.date).toLocaleString()];
  // Read even collapsed details, one line per heading or measurement.
  function collect(container){for(const node of container.children){if(node.tagName==='DETAILS')collect(node);else if(node.textContent.trim())lines.push(node.textContent.trim());}}
  collect(body);
  const modes=options=>Object.keys(switches).filter(k=>options[k]===true).map(k=>tr(switches[k])).join(' · ')||'normal';
  lines.push('Configuration mesurée : '+modes(data.config),'Isoler au prochain démarrage : '+modes(saved));
  return lines.join('\n');
 }
 async function copyAll(){
  render();const text=reportText();let ok=false;
  try{ok=root.NauticAndroid?.copyStartupDiagnostic?.(text)===true;}catch(_){}
  if(!ok){try{if(root.navigator?.clipboard?.writeText){await root.navigator.clipboard.writeText(text);ok=true;}}catch(_){}}
  if(!ok){const field=doc.createElement('textarea');field.value=text;field.readOnly=true;field.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0';doc.body.append(field);
   try{field.select();ok=doc.execCommand?.('copy')===true;}catch(_){}finally{field.remove();}}
  copyStatus.textContent=tr(ok?'Rapport copié':'Copie impossible');
 }
 function mount(){
  if(panel)return;
  panel=doc.createElement('section');panel.id='cheersboatStartupDiagnostic';panel.setAttribute('aria-label',tr('Diagnostic de démarrage'));panel.style.cssText='position:fixed;z-index:10000;top:3.5rem;right:.4rem;width:min(22rem,90vw);max-height:70vh;overflow:auto;background:#082a3a;color:#fff;border:1px solid #6095a6;border-radius:8px;padding:0 .5rem .5rem;font:12px/1.5 sans-serif;box-shadow:0 2px 10px #0006';
  const header=doc.createElement('div');header.style.cssText='position:sticky;top:0;z-index:2;background:#082a3a;padding:4px 0;border-bottom:1px solid #6095a6';
  const row=doc.createElement('div');row.style.cssText='display:flex;align-items:center;gap:4px;flex-wrap:wrap';
  const title=doc.createElement('strong');title.textContent=tr('Diagnostic de démarrage');title.style.flex='1';
  const copy=doc.createElement('button');copy.id='cheersboatCopyDiagnostic';copy.type='button';copy.textContent=tr('Copier tout');copy.style.cssText='min-height:40px;padding:4px 8px;white-space:nowrap';copy.onclick=copyAll;
  const close=doc.createElement('button');close.id='cheersboatCloseDiagnostic';close.type='button';close.textContent='×';close.title=tr('Fermer');close.setAttribute('aria-label',tr('Fermer le rapport'));close.style.cssText='min-width:40px;min-height:40px;font-size:24px;padding:0';close.onclick=()=>{panel.hidden=true;};
  row.append(title,copy,close);copyStatus=doc.createElement('small');copyStatus.setAttribute('role','status');copyStatus.setAttribute('aria-live','polite');header.append(row,copyStatus);panel.append(header);
  body=doc.createElement('div');panel.append(body);
  const isolation=doc.createElement('details'),isolationTitle=doc.createElement('summary');isolationTitle.textContent=tr('Isoler au prochain démarrage');isolation.append(isolationTitle);
  for(const [id,label] of Object.entries(switches)){const line=doc.createElement('label'),input=doc.createElement('input');line.style.display='block';input.type='checkbox';input.dataset.isolation=id;input.checked=saved[id]===true;input.onchange=()=>{saved={...saved,[id]:input.checked};try{root.localStorage.setItem(configKey,JSON.stringify(saved));}catch(_){}};line.append(input,doc.createTextNode(' '+tr(label)));isolation.append(line);}
  const reset=doc.createElement('button');reset.type='button';reset.textContent=tr('Réactiver tout au prochain démarrage');reset.onclick=()=>{saved={};try{root.localStorage.removeItem(configKey);}catch(_){}for(const input of isolation.querySelectorAll('input'))input.checked=false;};isolation.append(reset);
  const help=doc.createElement('small');help.textContent=tr('Tests visuels séparés ou combinés. GPS, AIS réel, mesures et alarmes ne sont pas coupés.');isolation.append(help);panel.append(isolation);
  doc.body.append(panel);render();
 }
 function markVisible(){
  record.visible();
  if(stopped||record.has('firstFrame')||typeof root.requestAnimationFrame!=='function')return;
  record.begin('firstFrame');
  // Two animation callbacks bracket a browser rendering opportunity, not proof of GPU presentation.
  root.requestAnimationFrame(()=>root.requestAnimationFrame(()=>{if(!stopped){record.end('firstFrame');change();}}));
 }
 function finish(success){
  if(completed){if(success){markVisible();render();}return;}completed=true;if(success)markVisible();
  // Allow asynchronous AIS, weather and camera spans to settle; do not hold up the map.
  saveTimer=setTimeout(persist,25000);
 }
 function persist(){if(stopped||!completed)return;stopped=true;clearTimeout(saveTimer);clearTimeout(refreshTimer);if(observer){collectBlocks(observer.takeRecords?.()||[]);observer.disconnect();}doc.removeEventListener('visibilitychange',observeVisibility);const result=snapshot();result.rows=result.rows.map(r=>r.state==='en cours'?{...r,state:'non achevé à la fin de la mesure'}:r);finalSnapshot=result;try{const old=read(key,[]);root.localStorage.setItem(key,JSON.stringify([result,...(Array.isArray(old)?old:[])].slice(0,10)));}catch(_){}render();}
 root.addEventListener('nauticstartupmap',()=>finish(true));
 root.addEventListener('pagehide',()=>{completed=true;persist();});
 doc.addEventListener('DOMContentLoaded',()=>record.end('ui'),{once:true});
 api.finish=finish;
})(globalThis);
