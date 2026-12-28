/* Local, bounded, real readings only. Independent from the alert log and live sounder. */
(function(root){
 const KEY='nautic-sounder-route-archive-v1',MAX=12000,SAMPLE=10000;
 function demoSamples(){const wave=(mean,amplitude)=>Array.from({length:100},(_,i)=>Math.round((mean+amplitude*Math.sin(i*Math.PI/50))*100)/100);const data=[...wave(2.30,.80),...wave(1.55,.20),...wave(2.10,.65),...wave(1.65,.30)];for(const index of [18,19,72,138,139,140,267,356])data[index]=null;return data;}
 function demoEntries(){return demoSamples().map((depth,i)=>({depth,time:i*SAMPLE,offset:i*10,caution:2,alert:1.8,simulated:true}));}
 function add(rows,reading,context){
  if(reading?.simulated||!Number.isFinite(reading?.time)||!context?.id||!Number.isFinite(context.offset)||!Number.isFinite(context.gps?.lat)||!Number.isFinite(context.gps?.lon)||!Number.isFinite(context.gps?.t)||Math.abs(context.gps.t-reading.time)>30000)return false;
  if(!reading.missing&&!Number.isFinite(reading.depth))return false;
  const last=rows.at(-1);if(last&&reading.time-last.time<SAMPLE)return false;
  rows.push({id:String(context.id),name:String(context.name||'').slice(0,100),time:reading.time,offset:context.offset,pk:Number.isFinite(context.pk)?context.pk:null,depth:reading.missing?null:reading.depth,caution:Number.isFinite(reading.caution)?reading.caution:null,alert:Number.isFinite(reading.alert)?reading.alert:null});
  if(rows.length>MAX)rows.splice(0,rows.length-MAX);return true;
 }
 const api={add,SAMPLE,MAX,demoSamples,demoEntries};
 if(typeof module!=='undefined')module.exports=api;
 if(!root.document)return;
 let rows=[];try{const data=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(data))rows=data.filter(r=>typeof r.id==='string'&&Number.isFinite(r.time)&&Number.isFinite(r.offset)&&(r.depth===null||Number.isFinite(r.depth))).slice(-MAX);}catch(_){}
 let save=null,lastAttempt=0;function flush(){if(save!==null){clearTimeout(save);save=null;}try{localStorage.setItem(KEY,JSON.stringify(rows));}catch(_){}}
 function record(entry,lookup){
  if(entry.simulated||entry.time-lastAttempt<SAMPLE||typeof lookup!=='function')return;
  lastAttempt=entry.time;let context;try{context=lookup();}catch(_){return;}
  if(add(rows,entry,context)&&save===null)save=setTimeout(flush,15000);
 }
 root.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
 const t=s=>root.NauticCatalog?.uiText(s)||s;
 function show(){
  if(typeof modal!=='function')return;
  modal(t('Historique des trajets'),'<label>'+t('Trajet enregistré')+' <select id="sondeurArchiveRoute"></select></label><p id="sondeurArchiveSummary"></p><canvas id="sondeurArchiveChart" width="640" height="270" style="width:100%;height:auto;background:#082839;border-radius:6px"></canvas><p id="sondeurArchiveExplanation"></p><p id="sondeurArchiveCaption"></p><button id="sondeurArchiveDelete" type="button">'+t('Effacer cet historique')+'</button><button type="button" id="sondeurArchiveBack">'+t('Retour au journal')+'</button>');
  const get=id=>document.getElementById(id),select=get('sondeurArchiveRoute'),summary=get('sondeurArchiveSummary'),canvas=get('sondeurArchiveChart'),del=get('sondeurArchiveDelete');
  const groups=new Map();
  for(const entry of rows){const d=new Date(entry.time).toISOString().slice(0,10),key=entry.id+'|'+d;let g=groups.get(key);if(!g){g={label:entry.name+' · '+d,entries:[]};groups.set(key,g);}g.entries.push(entry);}
  for(const [key,g] of [...groups].reverse()){const option=document.createElement('option');option.value=key;option.textContent=g.label;select.append(option);}
  const demo=document.createElement('option');demo.value='@demo';demo.textContent=t('Simulation · données fictives');select.append(demo);if(!groups.size)select.value='@demo';
  get('sondeurArchiveBack').onclick=()=>root.nauticOpenLogbook?.();
  function paint(){
   const simulated=select.value==='@demo',data=simulated?demoEntries():groups.get(select.value)?.entries||[],valid=data.filter(e=>Number.isFinite(e.depth));
   del.disabled=simulated||!data.length;canvas.hidden=!valid.length;get('sondeurArchiveExplanation').textContent=simulated?t('Profil de simulation, sans GPS ni alerte réelle.'):'';get('sondeurArchiveCaption').textContent=simulated?t('Distance fictive')+' · '+t('Les interruptions ne sont pas interpolées.'):t('Profondeur mesurée · distance depuis le départ du trajet. PK estimé si disponible. Les interruptions ne sont pas interpolées.');summary.textContent=(simulated?t('Simulation · données fictives')+' · '+t('Distance fictive')+' · ':'')+(valid.length?valid.length+' · '+t('Profondeur minimale')+' '+Math.min(...valid.map(e=>e.depth)).toFixed(2)+' m':t('Aucun relevé réel pour ce trajet'));
   if(!valid.length)return;
   const ctx=canvas.getContext('2d');if(!ctx)return;
   const W=canvas.width,H=canvas.height,left=45,right=W-15,top=22,bottom=H-35;
   const min=Math.min(...data.map(x=>x.offset)),max=Math.max(...data.map(x=>x.offset),min+1),z=Math.max(1,...valid.map(x=>x.depth),...data.map(x=>Number.isFinite(x.caution)?x.caution:0));
   const x=e=>left+(e.offset-min)/(max-min)*(right-left),y=d=>top+d/z*(bottom-top);
   ctx.clearRect(0,0,W,H);ctx.font='14px sans-serif';ctx.fillStyle='#cee7ed';ctx.strokeStyle='#547481';
   for(let i=0;i<=4;i++){const depth=z*i/4,yy=y(depth);ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(right,yy);ctx.stroke();ctx.fillText(depth.toFixed(1)+' m',3,yy+4);}
   ctx.lineWidth=2;let prev=null;let cautions=0,alerts=0;
   for(const e of data){if(!Number.isFinite(e.depth)){prev=null;continue;}const red=Number.isFinite(e.alert)&&e.depth<e.alert,amber=!red&&Number.isFinite(e.caution)&&e.depth<e.caution;if(red)alerts++;if(amber)cautions++;ctx.strokeStyle=ctx.fillStyle=red?'#ff5252':amber?'#ffb74d':'#48c9f0';if(prev&&e.time-prev.time<=SAMPLE*3){ctx.beginPath();ctx.moveTo(x(prev),y(prev.depth));ctx.lineTo(x(e),y(e.depth));ctx.stroke();}ctx.fillRect(x(e)-1,y(e.depth)-1,3,3);prev=e;}
   if(data.some(e=>Number.isFinite(e.alert)||Number.isFinite(e.caution)))summary.textContent+=' · '+t('Relevés prudence')+' '+cautions+' · '+t('Relevés alerte')+' '+alerts+' · '+t('Bleu : profondeur · orange : prudence · rouge : alerte');
   ctx.fillStyle='#cee7ed';ctx.fillText((min/1000).toFixed(1)+' km',left,H-9);const end=(max/1000).toFixed(1)+' km';ctx.fillText(end,right-ctx.measureText(end).width,H-9);
   const pks=data.filter(e=>Number.isFinite(e.pk));if(pks.length){const a=pks[0],b=pks.at(-1);summary.textContent+=' · PK ≈ '+a.pk.toFixed(2)+' → '+b.pk.toFixed(2);}
  }
  select.onchange=paint;del.onclick=()=>{if(select.value==='@demo')return;if(!root.confirm(t('Effacer cet historique ?')))return;const gone=new Set(groups.get(select.value)?.entries||[]);rows=rows.filter(e=>!gone.has(e));flush();show();};paint();
 }
 root.NauticSounderArchive={...api,record,show};
})(typeof window!=='undefined'?window:globalThis);
