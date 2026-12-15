/* Repeated shuttle networks inferred from received AIS visits, never an official ferry designation. */
(function(root){
 const C=root.NauticAISCore||(typeof require==='function'?require('./nautic-ais-core.js'):null),M=root.NauticAISMotion||(typeof require==='function'?require('./nautic-ais-motion.js'):null);
 const point=p=>({lat:p.lat,lon:p.lon}),validPath=p=>Array.isArray(p)&&p.length>=2&&p.length<=200&&p.every(C.valid),length=p=>p.reduce((sum,q,i,a)=>sum+(i?C.distance(a[i-1],q):0),0),pair=(a,b)=>[a,b].map(p=>p.lat.toFixed(6)+'/'+p.lon.toFixed(6)).sort().join('|');
 function memory(saved={}){
  saved=saved&&typeof saved==='object'?saved:{};const tracks=new Map(),routes=new Map();let revision=0;
  for(const r of (Array.isArray(saved.routes)?saved.routes:[]).slice(-64)){
   if(!/^\d{9}$/.test(String(r.mmsi)))continue;
   const source=Array.isArray(r.links)?r.links:validPath(r.path)&&r.ends?.length===2?[{key:'0:1',path:r.path,from:r.ends[0],to:r.ends[1],seconds:r.seconds}]:[];
   const links=source.filter(l=>validPath(l.path)&&C.valid(l.from)&&C.valid(l.to)).slice(0,40).map(l=>({...l,key:pair(l.from,l.to),path:l.path.map(point),from:point(l.from),to:point(l.to)}));if(!links.length)continue;
   const ends=[];for(const l of links)for(const p of [l.from,l.to])if(!ends.some(q=>C.distance(p,q)<1))ends.push(point(p));
   routes.set(String(r.mmsi),{mmsi:String(r.mmsi),name:String(r.name||'').slice(0,100),links,ports:ends,ends,path:links[0].path,crossings:Number(r.crossings)||3,learnedAt:Number(r.learnedAt)||0,seconds:Number(r.seconds)||0});
  }
  for(const t of (Array.isArray(saved.tracks)?saved.tracks:[]).slice(-128)){
   if(!/^\d{9}$/.test(String(t.id)))continue;
   if(Array.isArray(t.ports)&&t.ports.length<=12&&t.ports.every(C.valid)&&Array.isArray(t.edges)&&t.edges.length<=40&&t.edges.every(e=>validPath(e.path)&&Number.isInteger(e.a)&&Number.isInteger(e.b)&&t.ports[e.a]&&t.ports[e.b])&&Array.isArray(t.path)&&t.path.length<=200&&t.path.every(C.valid))tracks.set(String(t.id),{...t,edges:t.edges.map(e=>({...e,key:pair(t.ports[e.a],t.ports[e.b])})),stop:null});
   else if(C.valid(t.a)&&Array.isArray(t.path)&&t.path.length<=200&&t.path.every(C.valid))tracks.set(String(t.id),{id:String(t.id),ports:[t.a,...(C.valid(t.b)?[t.b]:[])],edges:[],current:t.current===1&&t.b?1:0,path:t.path,total:0,lastTime:t.lastTime,lastDockAt:t.lastDockAt,departed:t.departed??null,stop:null,name:t.name||''});
  }
  function seed(id){const route=routes.get(id),ports=route?route.ends.map(point):[],edges=route?route.links.map(l=>{const a=ports.findIndex(p=>C.distance(p,l.from)<1),b=ports.findIndex(p=>C.distance(p,l.to)<1);return {a,b,key:pair(ports[a],ports[b]),ab:2,ba:1,path:l.path.map(point),seconds:l.seconds||0};}):[];return {id,ports,edges,current:null,path:[],total:edges.reduce((sum,e)=>sum+e.ab+e.ba,0),lastTime:-Infinity,lastDockAt:null,departed:null,stop:null,name:route?.name||''};}
  const push=(path,p)=>{if(!path.length||C.distance(path.at(-1),p)>=8)path.push(point(p));if(path.length>200)path.splice(1,path.length-2,...path.slice(1,-1).filter((_,i)=>i%2===0));};
  function publish(t,time){
   const previous=routes.get(t.id),eligible=t.edges.filter(e=>e.ab>0&&e.ba>0&&(e.ab+e.ba>=3||t.ports.length>=3&&t.total>=4));
   const existing=new Set((previous?.links||[]).map(l=>l.key));if(!eligible.some(e=>!existing.has(e.key)))return;
   const links=[...(previous?.links||[])];for(const e of eligible)if(!existing.has(e.key))links.push({key:e.key,from:point(t.ports[e.a]),to:point(t.ports[e.b]),path:e.path.map(point),seconds:e.seconds});
   const ends=[];for(const l of links)for(const p of [l.from,l.to])if(!ends.some(q=>C.distance(p,q)<1))ends.push(point(p));
   if(routes.size>=64&&!previous)routes.delete(routes.keys().next().value);routes.set(t.id,{mmsi:t.id,name:t.name,links,ports:ends,ends,path:links[0].path,crossings:t.total,learnedAt:previous?.learnedAt||time,seconds:links[0].seconds});revision++;
  }
  return {
   observe(r,{now=Date.now(),shore=null}={}){
    const id=String(r.mmsi);if(!/^\d{9}$/.test(id)||!C.valid(r)||!Number.isFinite(r.time)||now-r.time>300000||r.time>now+30000)return false;
    let t=tracks.get(id);if(!t){if(tracks.size>=128){const oldest=[...tracks.values()].sort((a,b)=>Number(!!a.ports.length)-Number(!!b.ports.length)||a.lastTime-b.lastTime)[0];tracks.delete(oldest.id);}t=seed(id);tracks.set(id,t);}
    if(r.time<=t.lastTime)return false;const gap=r.time-t.lastTime;t.lastTime=r.time;t.name=String(r.name||t.name||'').slice(0,100);
    if(gap>7200000){t.stop=null;t.path=t.current!==null?[point(t.ports[t.current])]:[];t.departed=null;}
    if(t.current!==null){push(t.path,r);if(t.departed===null&&C.distance(t.ports[t.current],r)>40)t.departed=t.lastDockAt??r.time;}
    const known=t.ports.length>0;
    if(!Number.isFinite(r.speed)||r.speed>1||Number.isFinite(shore)&&shore>70){t.stop=null;return known;}
    if(!t.stop||C.distance(t.stop,r)>30)t.stop={...point(r),time:r.time,reports:1};else t.stop.reports++;
    if(t.stop.reports<2||r.time-t.stop.time<20000)return known;
    const p=point(t.stop);let arrival=t.ports.findIndex(q=>C.distance(q,p)<=45);
    if(arrival<0){if(t.ports.length>=12||t.ports.some(q=>C.distance(q,p)<60))return known;if(t.current!==null&&C.distance(t.ports[t.current],p)>20000)return known;arrival=t.ports.length;t.ports.push(p);}
    if(t.current===null){t.current=arrival;t.path=[point(t.ports[arrival])];t.lastDockAt=r.time;return true;}
    if(arrival===t.current){t.path=[point(t.ports[arrival])];t.departed=null;t.lastDockAt=r.time;return true;}
    const from=t.current,to=arrival,origin=t.ports[from],endpoint=t.ports[to];push(t.path,endpoint);const seconds=(t.stop.time-(t.departed??t.lastDockAt??t.stop.time))/1000,direct=C.distance(origin,endpoint);
    if(seconds>=20&&seconds<=7200&&direct/seconds*3.6<=60&&length(t.path)<=direct*3&&t.path.length>=2){
     const a=Math.min(from,to),b=Math.max(from,to),key=pair(t.ports[a],t.ports[b]);let edge=t.edges.find(e=>e.key===key);if(!edge&&t.edges.length<40){edge={a,b,key,ab:0,ba:0,path:(from===a?t.path:[...t.path].reverse()).map(point),seconds};t.edges.push(edge);}
     if(edge){if(from===a)edge.ab++;else edge.ba++;t.total++;if(!routes.get(id)?.links.some(l=>l.key===key)&&t.path.length>edge.path.length){edge.path=(from===a?t.path:[...t.path].reverse()).map(point);edge.seconds=seconds;}}
     publish(t,r.time);
    }
    t.current=arrival;t.path=[point(endpoint)];t.departed=null;t.lastDockAt=r.time;return true;
   },get:id=>routes.get(String(id)),routes:()=>[...routes.values()],revision:()=>revision,
   saved:()=>({version:2,routes:[...routes.values()],tracks:[...tracks.values()].filter(t=>t.ports.length)}),
   forget(id){const changed=routes.delete(String(id));tracks.delete(String(id));if(changed)revision++;return changed;}
  };
 }
 function singleForecast(route,r,now,lifetime=1800){const speed=M.motion(r).speed,course=M.measure(r,1).course??r.course,age=(now-r.time)/1000;if(!route||!Number.isFinite(speed)||speed<.7||!Number.isFinite(course)||age<.5||age>lifetime)return null;
  const path=route.path;let best=null,total=0;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],length=C.distance(a,b),q=M.project(r,a,b);if(!best||q.d<best.q.d)best={i,a,b,length,q,at:total};total+=length;}if(!best||best.q.d>70)return null;
  const forward=M.angle(M.bearing(best.a,best.b),course)<=90,target=Math.max(0,Math.min(total,best.at+best.q.t*best.length+(forward?1:-1)*speed/3.6*age));let walked=0,end=null;
  for(let i=1;i<path.length;i++){const n=C.distance(path[i-1],path[i]);if(target<=walked+n||i===path.length-1){const t=n?Math.max(0,Math.min(1,(target-walked)/n)):0;end={lat:path[i-1].lat+(path[i].lat-path[i-1].lat)*t,lon:path[i-1].lon+(path[i].lon-path[i-1].lon)*t,index:i,course:forward?M.bearing(path[i-1],path[i]):M.bearing(path[i],path[i-1])};break;}walked+=n;}
  const between=forward?path.slice(best.i,end.index):path.slice(end.index,best.i).reverse();return {...end,path:[point(r),point(best.q),...between,point(end)],learned:true,limited:target===0||target===total,approximate:true,opacity:Math.max(.15,.42-.27*age/lifetime)};
 }
 function forecast(route,r,now,lifetime=1800){
  if(!route)return null;if(!route.links)return singleForecast(route,r,now,lifetime);
  const course=M.measure(r,1).course??r.course;if(!Number.isFinite(course))return null;const candidates=[];
  for(const link of route.links){let best=null;for(let i=1;i<link.path.length;i++){const a=link.path[i-1],b=link.path[i],q=M.project(r,a,b),angle=M.angle(M.bearing(a,b),course),heading=Math.min(angle,180-angle);if(q.d<=70&&heading<=65){const score=q.d+heading*.5;if(!best||score<best.score)best={score,d:q.d};}}if(best)candidates.push({link,...best});}
  candidates.sort((a,b)=>a.score-b.score);if(!candidates.length)return null;
  if(candidates.length>1&&candidates[1].score-candidates[0].score<15&&candidates[1].d<40)return null; // No invented choice of next port at a branch.
  return singleForecast({path:candidates[0].link.path},r,now,lifetime);
 }
 const api={memory,forecast};if(typeof module!=='undefined')module.exports=api;else root.NauticAISFerries=api;
})(globalThis);
