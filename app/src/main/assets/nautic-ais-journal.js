/* Compact position-reception journal and shared expanded identity palette. */
(function(root){
 const C=root.NauticAISCore||(typeof require==='function'?require('./nautic-ais-core.js'):null);
 const parseColor=value=>{const m=/^hsl\((\d+(?:\.\d+)?),\s*(\d+)%,\s*(\d+)%\)$/.exec(String(value));return m?{h:Number(m[1])%360,s:Number(m[2]),l:Number(m[3]),color:String(value)}:null;};
 const colors=Array.from({length:72},(_,i)=>({h:i%24*105%360,s:[94,85,96][Math.floor(i/24)],l:[45,60,33][Math.floor(i/24)]}));
 function rgb(c){const s=c.s/100,l=c.l/100,a=s*Math.min(l,1-l),f=n=>{const k=(n+c.h/30)%12;return l-a*Math.max(-1,Math.min(k-3,9-k,1));};return [f(0),f(8),f(4)];}
 function palette(saved=[]){const assigned=new Map();for(const [id,value]of (Array.isArray(saved)?saved:[]).filter(pair=>Array.isArray(pair)&&pair.length===2)){const parsed=parseColor(value);if(/^\d{9}$/.test(String(id))&&parsed)assigned.set(String(id),parsed);}
  return {get(id){id=String(id);if(assigned.has(id))return assigned.get(id).color;
   const used=[...assigned.values()],seed=Number(id)%72;let best=null,score=-1;
   for(let j=0;j<72;j++){const c=colors[(j+seed)%72];if(used.some(v=>v.h===c.h&&v.s===c.s&&v.l===c.l))continue;const separation=used.length?Math.min(...used.map(v=>Math.sqrt(rgb(c).reduce((sum,x,i)=>sum+(x-rgb(v)[i])**2,0)))):1;
    if(separation>score){best=c;score=separation;}}
   if(!best){let h=(Number(id)*137.507764+used.length*17)%360;while(used.some(v=>v.h===h&&v.s===94&&v.l===45))h=(h+.137)%360;best={h:Number(h.toFixed(5)),s:94,l:45};}
   best={...best,color:'hsl('+best.h+', '+best.s+'%, '+best.l+'%)'};assigned.set(id,best);if(assigned.size>512)assigned.delete(assigned.keys().next().value);return best.color;
  },saved(){return [...assigned].map(([id,c])=>[id,c.color]);}};
 }
 function journal(saved=[],color,savedRows=[]){let entries=Array.isArray(saved)?saved.filter(r=>r&&/^\d{9}$/.test(String(r.mmsi))&&Number.isFinite(r.received)&&Number.isFinite(r.time)&&C.valid(r)&&parseColor(r.color)).slice(-300):[];const last=new Map();for(const r of (Array.isArray(savedRows)?savedRows:[])){if(r&&/^\d{9}$/.test(String(r.mmsi))&&Number.isFinite(r.time)&&Number.isFinite(r.received)&&C.valid(r)&&parseColor(r.color))last.set(String(r.mmsi),r);}for(const r of entries){const prior=last.get(String(r.mmsi));if(!prior||r.time>=prior.time)last.set(String(r.mmsi),r);}
  return {record(r,previous,received=Date.now(),via='flux',minimum=0){
   if(!r||!/^\d{9}$/.test(String(r.mmsi))||!C.valid(r)||!Number.isFinite(r.time))return false;
   const old=previous||last.get(String(r.mmsi));if(old&&(r.time<old.time||r.time===old.time&&r.lat===old.lat&&r.lon===old.lon))return false;
   const advance=old?C.distance(old,r):null;if(minimum>0&&(advance===null||advance<minimum))return false;
   const entry={mmsi:String(r.mmsi),name:String(r.name||'').slice(0,80),lat:r.lat,lon:r.lon,time:r.time,received,color:color(String(r.mmsi)),advance,interval:old&&r.time>old.time?r.time-old.time:null,via:via==='cache'?'cache':'flux'};
   entries.push(entry);entries=entries.slice(-300);last.set(entry.mmsi,entry);if(last.size>300)last.delete(last.keys().next().value);return true;
  },rows(){return [...last.values()].map(r=>({...r}));},entries(){return entries.map(r=>({...r}));},clear(){entries=[];last.clear();}};
 }
 const clockFormat=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 function clock(value){return clockFormat.format(new Date(value));}
 const api={palette,journal,clock};if(typeof module!=='undefined')module.exports=api;else root.NauticAISJournal=api;
})(globalThis);
