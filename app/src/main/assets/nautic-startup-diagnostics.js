/* Independent wall-clock spans (can overlap), saved locally only. */
(function(root){
 const key='cheersboat-startup-reports-v1',configKey='cheersboat-startup-isolation-v1';
 const labels={ui:'Interface (DOM)',chart:'Carte · total',library:'Bibliothèque MapLibre',world:'Données mondiales locales',online:'Fond en ligne · premier rendu',base:'Fond local · premier rendu',overlays:'Couches et pictogrammes carte',gps:'GPS · première position',ais:'AIS · initialisation et attente',aisConnection:'AIS · connexion au flux',weather:'Météo · requête',camera:'Caméra · première image',welcome:'Attente accueil après carte',scene:'Initialisation effets 3D'};
 const switches={local:'Fond mondial local (sans détail Internet)',scene:'Sans relief et effets 3D',models:'Sans modèles 3D des bateaux',sky:'Sans ciel météo (prévisions conservées)'};
 function recorder(now,options){
  const spans={},config={...options},work={};let visible=null;
  function begin(id,start=now()){if(!spans[id])spans[id]={start,end:null,state:'en cours'};}
  function end(id,state='terminé'){if(!spans[id])return;if(spans[id].end!==null)return;spans[id].end=now();spans[id].state=state;}
  function snapshot(){const at=now();return {date:new Date().toISOString(),duration:visible,config,rows:Object.entries(spans).map(([id,s])=>({id,ms:Math.round((s.end??at)-s.start),state:s.state})),work:Object.fromEntries(Object.entries(work).map(([k,v])=>[k,Math.round(v)]))};}
  return {begin,end,has:id=>!!spans[id],snapshot,visible(){if(visible===null)visible=now();},work(id,ms){work[id]=(work[id]||0)+ms;}};
 }
 if(typeof module!=='undefined'){module.exports={recorder};return;}
 const doc=root.document;
 function read(k,fallback){try{return JSON.parse(root.localStorage.getItem(k)||'null')??fallback;}catch(_){return fallback;}}
 let saved=read(configKey,{});if(!saved||typeof saved!=='object')saved={};
 const config=Object.fromEntries(Object.keys(switches).map(k=>[k,saved[k]===true]));
 let nativeOffset=null;try{const elapsed=root.NauticAndroid?.startupActivityElapsed?.();if(Number.isFinite(elapsed))nativeOffset=Math.max(0,elapsed-root.performance.now());}catch(_){}
 const record=recorder(()=>root.performance.now(),config);record.begin('ui',0);
 const scripts=[];let previousScript=performance.now();
 let completed=false,stopped=false,panel=null,body=null,refreshTimer=0,saveTimer=0;
 let observer=null,blocks=null;try{if(root.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){blocks={count:0,max:0,total:0};observer=new root.PerformanceObserver(list=>{for(const entry of list.getEntries()){blocks.count++;blocks.max=Math.max(blocks.max,entry.duration);blocks.total+=entry.duration;}});observer.observe({type:'longtask',buffered:true});}}catch(_){blocks=null;}
 function snapshot(){const data=record.snapshot();data.scripts=scripts.slice();if(nativeOffset!==null){data.nativeMs=Math.round(nativeOffset);if(data.duration!==null)data.duration+=data.nativeMs;}if(blocks)data.blocks={...blocks};try{const cache=JSON.parse(root.NauticAndroid?.startupChartCacheStats?.()||'null');if(cache&&Number.isFinite(cache.requests))data.cache=cache;}catch(_){}return data;}

 const operationStates={
  gps:{search:'begin',ready:'end',failed:'indisponible'},
  ais:{initial:'begin',gps:'begin',connecting:'begin',active:'end',off:'désactivé',failed:'interrompu',refused:'refusé',paused:'en pause'},
  weather:{loading:'begin',ready:'end',failed:'indisponible'},
  cameras:{released:'begin'}
 };
 function change(){if(!completed||stopped||refreshTimer)return;refreshTimer=setTimeout(()=>{refreshTimer=0;render();},180);}
 const lastStage={};
 function stage(id,value){if(stopped||lastStage[id]===value)return;lastStage[id]=value;const action=operationStates[id]?.[value];if(!action)return;const name=id==='cameras'?'camera':id;if(id==='ais'&&value==='connecting')record.begin('aisConnection');if(id==='ais'&&action!=='begin')record.end('aisConnection',action==='end'?'terminé':action);if(action==='begin')record.begin(name);else{if(action!=='end'&&!record.has(name))record.begin(name);record.end(name,action==='end'?'terminé':action);}change();}
 const api={begin(id){if(!stopped){record.begin(id);change();}},end(id,state){if(!stopped){record.end(id,state);change();}},stage,scriptDone(name){const at=performance.now();scripts.push({name,ms:Math.round(at-previousScript)});previousScript=at;},isolated:id=>config[id]===true,work(id,ms){if(!stopped)record.work(id,ms);},snapshot};
 root.NauticStartupDiagnostics=api;
 const tr=value=>root.NauticCatalog?.uiText?.(value)||value;
 const fmt=ms=>(ms/1000).toLocaleString(undefined,{minimumFractionDigits:1,maximumFractionDigits:1})+' s';
 let finalSnapshot=null;
 function render(){
  if(!body)return;const data=finalSnapshot||snapshot();body.replaceChildren();
  const total=doc.createElement('strong');total.textContent=data.duration===null?tr('Carte indisponible / pas encore affichée'):tr('Ouverture réelle')+' : '+fmt(data.duration);body.append(total);
  if(data.nativeMs!==undefined){const native=doc.createElement('div');native.textContent='Préparation Android : '+fmt(data.nativeMs);body.append(native);}
  for(const row of data.rows){const line=doc.createElement('div');line.textContent=(labels[row.id]||row.id)+' : '+fmt(row.ms)+(row.state==='terminé'?'':' · '+row.state);body.append(line);}
  if(Object.keys(data.work).length){const cpu=doc.createElement('small');cpu.style.display='block';cpu.textContent='Calcul JS mesuré : '+Object.entries(data.work).map(([k,v])=>k+' '+fmt(v)).join(' · ');body.append(cpu);}
  if(data.cache){const cache=doc.createElement('small');cache.style.display='block';cache.textContent='Carte HTTP : '+data.cache.requests+' requêtes · '+data.cache.cache+' cache · '+data.cache.network+' réseau · '+data.cache.errors+' erreurs · '+fmt(data.cache.headerMs)+' cumul avant en-têtes.';body.append(cache);}
  if(data.blocks){const line=doc.createElement('small');line.style.display='block';line.textContent='Blocages JS ≥ 50 ms : '+data.blocks.count+' · plus long '+fmt(data.blocks.max);body.append(line);}
  if(data.scripts?.length){const list=doc.createElement('details'),head=doc.createElement('summary');head.textContent=tr('Scripts : lecture et exécution');list.append(head);for(const item of data.scripts.slice().sort((a,b)=>b.ms-a.ms)){const line=doc.createElement('div');line.textContent=item.name+' : '+fmt(item.ms);list.append(line);}body.append(list);}
  const note=doc.createElement('small');note.textContent='Durées parallèles, à ne pas additionner. '+(data.nativeMs===undefined?'Temps WebView, hors lancement Android.':'Depuis onCreate Android, hors démarrage du processus.');body.append(note);
  const old=read(key,[]);if(Array.isArray(old)&&old.length){const history=doc.createElement('details'),head=doc.createElement('summary');head.textContent='Historique ('+old.length+')';history.append(head);for(const item of old){const line=doc.createElement('div');const modes=Object.keys(switches).filter(k=>item.config?.[k]).map(k=>switches[k]);line.textContent=new Date(item.date).toLocaleString()+' · '+(item.duration==null?'incomplet':fmt(item.duration))+(modes.length?' · '+modes.join(', '):' · normal');history.append(line);}body.append(history);}
 }
 function mount(){
  if(panel)return;
  panel=doc.createElement('details');panel.id='cheersboatStartupDiagnostic';panel.style.cssText='position:fixed;z-index:10000;top:3.5rem;right:.4rem;width:min(22rem,90vw);max-height:70vh;overflow:auto;background:#082a3a;color:#fff;border:1px solid #6095a6;border-radius:8px;padding:.5rem;font:12px/1.5 sans-serif;box-shadow:0 2px 10px #0006';
  const summary=doc.createElement('summary');summary.textContent=tr('Diagnostic de démarrage');summary.style.cursor='pointer';panel.append(summary);
  body=doc.createElement('div');panel.append(body);
  const isolation=doc.createElement('details'),title=doc.createElement('summary');title.textContent=tr('Isoler au prochain démarrage');isolation.append(title);
  for(const [id,label] of Object.entries(switches)){const line=doc.createElement('label'),input=doc.createElement('input');line.style.display='block';input.type='checkbox';input.checked=saved[id]===true;input.onchange=()=>{saved={...saved,[id]:input.checked};try{root.localStorage.setItem(configKey,JSON.stringify(saved));}catch(_){}};line.append(input,doc.createTextNode(' '+tr(label)));isolation.append(line);}
  const reset=doc.createElement('button');reset.type='button';reset.textContent=tr('Réactiver tout au prochain démarrage');reset.onclick=()=>{saved={};try{root.localStorage.removeItem(configKey);}catch(_){}for(const input of isolation.querySelectorAll('input'))input.checked=false;};isolation.append(reset);
  const help=doc.createElement('small');help.textContent=tr('Tests visuels séparés ou combinés. GPS, AIS réel, mesures et alarmes ne sont pas coupés.');isolation.append(help);panel.append(isolation);
  doc.body.append(panel);panel.open=true;render();
 }
 function finish(success){
  if(completed){if(success){record.visible();render();}return;}completed=true;if(success)record.visible();mount();
  // Allow asynchronous AIS, weather and camera spans to settle; do not hold up the map.
  saveTimer=setTimeout(persist,25000);
 }
 function persist(){if(stopped||!completed)return;stopped=true;clearTimeout(saveTimer);clearTimeout(refreshTimer);observer?.disconnect();const result=snapshot();result.rows=result.rows.map(r=>r.state==='en cours'?{...r,state:'non achevé à la fin de la mesure'}:r);finalSnapshot=result;try{const old=read(key,[]);root.localStorage.setItem(key,JSON.stringify([result,...(Array.isArray(old)?old:[])].slice(0,10)));}catch(_){}render();}
 root.addEventListener('nauticstartupmap',()=>finish(true));
 root.addEventListener('pagehide',()=>{completed=true;persist();});
 doc.addEventListener('DOMContentLoaded',()=>record.end('ui'),{once:true});
 api.finish=finish;
})(globalThis);
