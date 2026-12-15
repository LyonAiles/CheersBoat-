/* Inferred repeating shuttles, never an official ferry designation. Only received AIS fixes are learned. */
(function(root){
 const C=root.NauticAISCore||(typeof require==='function'?require('./nautic-ais-core.js'):null),M=root.NauticAISMotion||(typeof require==='function'?require('./nautic-ais-motion.js'):null);
 const point=p=>({lat:p.lat,lon:p.lon}),validPath=path=>Array.isArray(path)&&path.length>=2&&path.length<=200&&path.every(C.valid);
 function memory(saved={}){saved=saved&&typeof saved==='object'?saved:{};
  const tracks=new Map(),routes=new Map();let revision=0;
  for(const r of (Array.isArray(saved.routes)?saved.routes:[]).slice(-64))if(/^\d{9}$/.test(String(r.mmsi))&&validPath(r.path)&&Array.isArray(r.ends)&&r.ends.length===2&&r.ends.every(C.valid)){routes.set(String(r.mmsi),{mmsi:String(r.mmsi),name:String(r.name||'').slice(0,100),path:r.path.map(point),ends:r.ends.map(point),crossings:Math.max(3,Number(r.crossings)||3),learnedAt:Number(r.learnedAt)||0,seconds:Number(r.seconds)||0});}
  for(const t of (Array.isArray(saved.tracks)?saved.tracks:[]).slice(-128))if(/^\d{9}$/.test(String(t.id))&&C.valid(t.a)&&Array.isArray(t.path)&&t.path.length<=200&&t.path.every(C.valid)&&Array.isArray(t.legs)&&t.legs.length<=4&&t.legs.every(l=>validPath(l.path)&&Number.isFinite(l.seconds)&&l.seconds>0))tracks.set(String(t.id),{...t,stop:null});
  const push=(path,p)=>{if(!path.length||C.distance(path.at(-1),p)>=8)path.push(point(p));if(path.length>200)path.splice(1,path.length-2,...path.slice(1,-1).filter((_,i)=>i%2===0));};
  return {
   observe(r,{now=Date.now(),shore=null,crossing=null}={}){
    const id=String(r.mmsi);if(!/^\d{9}$/.test(id)||!C.valid(r)||!Number.isFinite(r.time)||now-r.time>300000||r.time>now+30000||routes.has(id))return false;
    let t=tracks.get(id);if(!t){if(tracks.size>=128){const oldest=[...tracks.values()].sort((a,b)=>Number(!!a.a)-Number(!!b.a)||a.lastTime-b.lastTime)[0];tracks.delete(oldest.id);}t={id,lastTime:-Infinity,a:null,b:null,current:null,path:[],legs:[],departed:null,stop:null,name:''};tracks.set(id,t);}
    if(r.time<=t.lastTime)return false;const gap=r.time-t.lastTime;t.lastTime=r.time;t.name=String(r.name||t.name||'').slice(0,100);
    if(gap>1800000){t.stop=null;t.legs=[];t.path=t.current===0&&t.a?[point(t.a)]:t.current===1&&t.b?[point(t.b)]:[];t.departed=null;}
    if(t.a){push(t.path,r);const dock=t.current===0?t.a:t.b;if(dock&&t.departed===null&&C.distance(dock,r)>40)t.departed=t.lastDockAt??r.time;}
    const wasKnown=!!t.a;
    if(!Number.isFinite(r.speed)||r.speed>1){t.stop=null;return wasKnown;}
    if(Number.isFinite(shore)&&shore>70){t.stop=null;return wasKnown;}
    if(!t.stop||C.distance(t.stop,r)>30)t.stop={...point(r),time:r.time,reports:1};else t.stop.reports++;
    if(t.stop.reports<2||r.time-t.stop.time<20000)return wasKnown;
    const p=point(t.stop);if(!t.a){t.a=p;t.current=0;t.path=[p];t.lastDockAt=r.time;return true;}
    let arrival=C.distance(t.a,p)<=45?0:t.b&&C.distance(t.b,p)<=45?1:null;
    if(arrival===null&&!t.b){const d=C.distance(t.a,p);if(d>=100&&d<=3000){if(crossing&&crossing(t.a,p)===false)return true;t.b=p;arrival=1;}}
    if(arrival===null){t.legs=[];return true;}if(arrival===t.current){if(t.departed!==null)t.legs=[];t.path=[point(arrival===0?t.a:t.b)];t.departed=null;t.lastDockAt=r.time;return true;}
    const from=t.current,to=arrival,endpoint=to===0?t.a:t.b,origin=from===0?t.a:t.b;
    push(t.path,endpoint);const seconds=(t.stop.time-(t.departed??t.pathStarted??t.stop.time))/1000,direct=C.distance(origin,endpoint),length=t.path.reduce((sum,q,i,a)=>sum+(i?C.distance(a[i-1],q):0),0);
    if(seconds>=20&&seconds<=2700&&direct/seconds*3.6<=60&&length<=direct*2.2&&t.path.length>=2){t.legs.push({from,to,seconds,path:t.path.map(point)});if(t.legs.length>4)t.legs.shift();}
    else t.legs=[];
    t.current=arrival;t.path=[point(endpoint)];t.departed=null;t.pathStarted=r.time;t.lastDockAt=r.time;
    const legs=t.legs.slice(-3);if(legs.length===3&&legs.every((l,i)=>!i||l.from===legs[i-1].to&&l.to===legs[i-1].from)&&Math.max(...legs.map(l=>l.seconds))/Math.min(...legs.map(l=>l.seconds))<=4){
     if(crossing&&crossing(t.a,t.b)===false)return true;
     const best=[...legs].sort((a,b)=>b.path.length-a.path.length)[0],path=best.from===0?best.path:[...best.path].reverse();
     if(routes.size>=64)routes.delete(routes.keys().next().value);routes.set(id,{mmsi:id,name:t.name,path,ends:[point(t.a),point(t.b)],crossings:legs.length,learnedAt:r.time,seconds:[...legs.map(l=>l.seconds)].sort((a,b)=>a-b)[1]});tracks.delete(id);revision++;
    }
    return true;
   },
   get:id=>routes.get(String(id)),routes:()=>[...routes.values()],revision:()=>revision,
   saved:()=>({version:1,routes:[...routes.values()],tracks:[...tracks.values()].filter(t=>t.a)}),
   forget(id){const changed=routes.delete(String(id));tracks.delete(String(id));if(changed)revision++;return changed;}
  };
 }
 function forecast(route,r,now,lifetime=1800){const speed=M.motion(r).speed,course=M.measure(r,1).course??r.course,age=(now-r.time)/1000;if(!route||!Number.isFinite(speed)||speed<.7||!Number.isFinite(course)||age<.5||age>lifetime)return null;
  const path=route.path;let best=null,total=0;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],length=C.distance(a,b),q=M.project(r,a,b);if(!best||q.d<best.q.d)best={i,a,b,length,q,at:total};total+=length;}if(!best||best.q.d>70)return null;
  const forward=M.angle(M.bearing(best.a,best.b),course)<=90,target=Math.max(0,Math.min(total,best.at+best.q.t*best.length+(forward?1:-1)*speed/3.6*age));let walked=0,end=null;
  for(let i=1;i<path.length;i++){const n=C.distance(path[i-1],path[i]);if(target<=walked+n||i===path.length-1){const t=n?Math.max(0,Math.min(1,(target-walked)/n)):0;end={lat:path[i-1].lat+(path[i].lat-path[i-1].lat)*t,lon:path[i-1].lon+(path[i].lon-path[i-1].lon)*t,index:i,course:forward?M.bearing(path[i-1],path[i]):M.bearing(path[i],path[i-1])};break;}walked+=n;}
  const between=forward?path.slice(best.i,end.index):path.slice(end.index,best.i).reverse();return {...end,path:[point(r),point(best.q),...between,point(end)],learned:true,limited:target===0||target===total,approximate:true,opacity:Math.max(.15,.42-.27*age/lifetime)};
 }
 const api={memory,forecast};if(typeof module!=='undefined')module.exports=api;else root.NauticAISFerries=api;
})(globalThis);
