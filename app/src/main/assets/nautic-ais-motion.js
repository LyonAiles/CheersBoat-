/* Conservative waterway projection. Never substitutes for received positions. */
(function(root){
 const C=root.NauticAISCore||(typeof require==='function'?require('./nautic-ais-core.js'):null),rad=v=>v*Math.PI/180;
 const angle=(a,b)=>Math.abs((a-b+540)%360-180);
 const bearing=(a,b)=>(Math.atan2((b.lon-a.lon)*Math.cos(rad((a.lat+b.lat)/2)),b.lat-a.lat)*180/Math.PI+360)%360;
 function project(p,a,b){const k=Math.cos(rad(p.lat)),x=(b.lon-a.lon)*k,y=b.lat-a.lat,t=Math.max(0,Math.min(1,((p.lon-a.lon)*k*x+(p.lat-a.lat)*y)/(x*x+y*y||1)));const q={lat:a.lat+(b.lat-a.lat)*t,lon:a.lon+(b.lon-a.lon)*t};return {...q,t,d:C.distance(p,q)};}
 function network(edges,items=[]){const adj=new Map();for(const e of edges){for(const id of [e.from,e.to]){if(!adj.has(id))adj.set(id,[]);adj.get(id).push(e);}}return {edges,items,adj};}
 function snap(net,p){let best=null;for(const e of net.edges){if(e.restricted)continue;const q=project(p,e.a,e.b);if(!best||q.d<best.d)best={...q,e};}return best?.d<=120?best:null;}
 const blocks=p=>['lock','dam','weir','tunnel'].includes(p.category)||['Écluse','Barrage','Seuil','Tunnel'].includes(p.type)||(p.category==='bridge'||p.type==='Pont')&&p.opening;
 function trace(net,p,course,metres){const s=snap(net,p);if(!s||!Number.isFinite(course))return null;
  const forward=angle(bearing(s,s.e.b),course)<=angle(bearing(s,s.e.a),course);let edge=s.e,node=forward?edge.to:edge.from,end=forward?edge.b:edge.a,start={lat:s.lat,lon:s.lon};
  if(C.distance(start,end)<.2){start={...start};}
  let path=[start],segments=[],travel=0,turn=0,last=course,reason='horizon',visited=new Set();
  for(let n=0;n<2000&&travel<metres;n++){
   const length=C.distance(start,end),dir=length>.2?bearing(start,end):last;turn+=length>.2?angle(last,dir):0;
   if(length>.2&&angle(last,dir)>100){reason='courbe';break;}
   let available=Math.min(length,metres-travel),blocked=false;
   for(const item of net.items){if(!blocks(item))continue;const q=project(item,start,end),along=q.t*length;if(q.d<65&&along<=available+15){available=Math.max(0,along-15);blocked=true;}}
   const ratio=length?available/length:0,q={lat:start.lat+(end.lat-start.lat)*ratio,lon:start.lon+(end.lon-start.lon)*ratio};
   if(available>.1){segments.push({a:start,b:q,length:available,start:travel});travel+=available;path.push(q);}
   if(blocked){reason='ouvrage';break;}if(available<length-.1)break;
   if(visited.has(edge)){reason='boucle';break;}visited.add(edge);
   const next=(net.adj.get(node)||[]).filter(e=>e!==edge&&!e.restricted&&!visited.has(e));
   if(next.length!==1){reason=next.length?'embranchement':'fin du tracé';break;}
   edge=next[0];start=end;end=edge.from===node?edge.b:edge.a;node=edge.from===node?edge.to:edge.from;last=dir;
  }
  return {path,segments,length:travel,turn,reason};
 }
 function at(route,metres){for(const s of route.segments){if(metres<=s.start+s.length){const t=Math.max(0,metres-s.start)/s.length;return {lat:s.a.lat+(s.b.lat-s.a.lat)*t,lon:s.a.lon+(s.b.lon-s.a.lon)*t,course:bearing(s.a,s.b)};}}return route.path.at(-1);}
 function motion(r){let speed=r.speed,course=r.course;const prev=r.previous,dt=prev?(r.time-prev.time)/1000:0,d=prev?C.distance(prev,r):0;if(dt>=2&&dt<=300&&d>=5){if(!Number.isFinite(course))course=bearing(prev,r);if(!Number.isFinite(speed)){const v=d/dt*3.6;if(v<=80)speed=v;}}return {speed,course};}
 function advance(p,course,metres){const delta=metres/6371000,lat=rad(p.lat),lon=rad(p.lon),head=rad(course),nextLat=Math.asin(Math.sin(lat)*Math.cos(delta)+Math.cos(lat)*Math.sin(delta)*Math.cos(head)),nextLon=lon+Math.atan2(Math.sin(head)*Math.sin(delta)*Math.cos(lat),Math.cos(delta)-Math.sin(lat)*Math.sin(nextLat));return {lat:nextLat*180/Math.PI,lon:(nextLon*180/Math.PI+540)%360-180,course};}
 function predict(net,r,now,lifetime=1800,heading=null){const m=motion(r);if(Number.isFinite(heading))m.course=heading;const age=Math.max(0,(now-r.time)/1000);if(!Number.isFinite(m.speed)||m.speed<.7||!Number.isFinite(m.course)||age<.5||age>lifetime)return null;
  const metres=m.speed/3.6*age,full=net?trace(net,r,m.course,metres):null;
  let p,path,approximate=false,limited=false,reason=full?.reason||'dernier cap';const coarseLimit=Math.min(100,m.speed/3.6*60);
  if(full?.segments.length){const guided=Math.min(full.length,metres),q=at(full,guided);p=q;path=[{lat:r.lat,lon:r.lon},full.path[0],...full.path.slice(1).filter((_,i)=>full.segments[i].start+full.segments[i].length<guided),q];
   if(metres>full.length+1){if(full.reason==='ouvrage'){limited=true;}else{const last=full.segments.at(-1),course=last?bearing(last.a,last.b):m.course;const remaining=metres-full.length;p=advance(q,course,Math.min(remaining,coarseLimit));path.push(p);approximate=true;limited=remaining>coarseLimit;}}
  }else if(full?.reason==='ouvrage'){p=full.path[0];path=[{lat:r.lat,lon:r.lon},p];limited=true;}
  else{p=advance(r,m.course,Math.min(metres,coarseLimit));path=[{lat:r.lat,lon:r.lon},p];approximate=true;limited=metres>coarseLimit;}
  // Leave the received hull on its measured axis before joining the waterway.
  if(Number.isFinite(heading)&&!limited){const lead=Math.min(25,metres),axis=advance(r,heading,lead);if(metres<=25){p=axis;path=[{lat:r.lat,lon:r.lon},axis];}else{path=[{lat:r.lat,lon:r.lon},axis,...path.slice(1).filter(q=>C.distance(r,q)>40)];if(path.length<3)path.push(p);}}
  return {...p,path,course:path.length>1?bearing(path.at(-2),path.at(-1)):m.course,seconds:age,horizon:lifetime,limited,approximate,opacity:Math.max(.15,.42-.27*age/lifetime),reason};
 }
 function encounter(net,r,own,now){if(!C.valid(own)||now-own.t>60000||now-r.time>120000||own.acc>80)return null;
  const other=motion(r);if(!Number.isFinite(other.speed)||other.speed<.7||!Number.isFinite(other.course)||!snap(net,own))return null;
  const route=trace(net,r,other.course,12000);if(!route)return null;let target=null;
  for(const s of route.segments){const q=project(own,s.a,s.b);if(q.d<=65&&(!target||q.d<target.d))target={...q,along:s.start+q.t*s.length,course:bearing(s.a,s.b)};}
  if(!target||target.along<10)return null;
  const ownSpeed=Number.isFinite(own.speed)?Math.max(0,own.speed*3.6):null;if(ownSpeed===null)return null;
  let signed=0;if(ownSpeed>=.7){if(!Number.isFinite(own.head))return null;const a=angle(own.head,target.course);if(a<45)signed=ownSpeed;else if(a>135)signed=-ownSpeed;else return null;}
  const closing=(other.speed-signed)/3.6;if(closing<.2)return null;
  const seconds=(target.along-other.speed/3.6*(now-r.time)/1000)/closing;if(seconds<0||seconds>3600)return null;
  // For a same-direction catch-up, verify the entire route to the projected meeting.
  const meeting=other.speed/3.6*(seconds+(now-r.time)/1000);if(meeting>route.length+1)return null;
  return {seconds,kind:signed<0?'croisement':'rattrapage'};
 }
 // Radial closing speed works for an observer on land without moving their GPS onto a river.
 function approaching(r,own,now,maxAge=180000){
  if(!C.valid(own)||now-own.t>60000||now-r.time>maxAge)return false;
  const m=motion(r);if(!Number.isFinite(m.speed)||m.speed<.7||!Number.isFinite(m.course)||C.distance(r,own)<5)return false;
  const toward=bearing(r,own),ownSpeed=Number.isFinite(own.speed)?Math.max(0,own.speed*3.6):0;
  if(ownSpeed>=.7&&!Number.isFinite(own.head))return false;
  const closing=m.speed/3.6*Math.cos(rad(m.course-toward))-(ownSpeed>=.7?ownSpeed/3.6*Math.cos(rad(own.head-toward)):0);
  return closing>.2;
 }
 function closestPassage(net,r,own,now){
  if(!approaching(r,own,now)||snap(net,own)||(Number.isFinite(own.speed)&&own.speed*3.6>=.7))return null;
  const m=motion(r),route=trace(net,r,m.course,12000);if(!route)return null;let best=null;
  for(const [i,s]of route.segments.entries()){const q=project(own,s.a,s.b);if(!best||q.d<best.d)best={...q,index:i,along:s.start+q.t*s.length};}
  // An endpoint may simply be missing geometry, a junction or a blocked passage.
  if(!best||best.along<10||best.d>=C.distance(r,own)-5||best.index===route.segments.length-1&&best.t>.98)return null;
  const seconds=best.along/(m.speed/3.6)-(now-r.time)/1000;
  return seconds>0&&seconds<=3600?{seconds,kind:'passage au plus près',onshore:true}:null;
 }
 // Visual only: local projected starboard and stern axes describe the water
 // plane at the received point. Keep the existing zoom/size convention, but
 // let far-away hulls become smaller and foreshortened instead of standing up.
 function hullProjection(p,course,zoom,projectPoint,origin){
  if(!C.valid(p)||!Number.isFinite(course)||!Number.isFinite(zoom)||typeof projectPoint!=='function')return null;
  const flat=512*Math.pow(2,zoom)/(2*Math.PI*6371000*Math.max(.01,Math.cos(rad(p.lat))));
  const probe=Math.max(2,Math.min(30,4/flat)),center=origin||projectPoint([p.lon,p.lat]);
  const right=advance(p,course+90,probe),back=advance(p,course+180,probe);
  const a=projectPoint([right.lon,right.lat]),b=projectPoint([back.lon,back.lat]),den=flat*probe;
  if(!center||!a||!b)return null;
  let matrix=[(a.x-center.x)/den,(a.y-center.y)/den,(b.x-center.x)/den,(b.y-center.y)/den];
  if(!matrix.every(Number.isFinite))return null;
  const [x,y,u,v]=matrix,det=x*v-y*u,scale=Math.max(Math.hypot(x,y),Math.hypot(u,v));
  // Points behind the camera can be mirrored or degenerate. Do not invent
  // a water-plane orientation in these cases. Limit near-camera enlargement
  // and maintain a small recognition floor without cancelling foreshortening.
  if(!(det>1e-8)||!(scale>1e-5))return null;
  const factor=Math.max(.32,Math.min(1.45,scale))/scale;
  matrix=matrix.map(n=>Math.round(n*factor*1000)/1000);
  return matrix;
 }
 function hullCourse(r,visual){
  if(Number.isFinite(r?.heading)&&r.heading>=0&&r.heading<360)return r.heading;
  if(visual?.moving&&Number.isFinite(visual.course))return visual.course;
  if(Number.isFinite(r?.speed)&&r.speed>=.7&&Number.isFinite(r?.course))return r.course;
  return null; // No credible direction for a stopped vessel with absent heading.
 }
 function measure(r,threshold=10){if(!C.valid(r?.previous))return {moving:false,distance:null,course:null};const d=C.distance(r.previous,r);return {moving:d>0&&d>=threshold,distance:d,course:d>.1?bearing(r.previous,r):null};}
 // Visual continuity for frequent sub-threshold reports: require measured, coherent
 // progression, not just transmitted speed or cumulative GPS jitter. This does not
 // change the per-report movement counter, journal, notification or safety gates.
 function visualMeasure(r,threshold=10){
  const single=measure(r,threshold);if(single.moving||!C.valid(r?.previous)||!Number.isFinite(r.speed)||r.speed<.7)return single;
  if(r.time-r.previous.time<=0||r.time-r.previous.time>12000||single.distance<1)return single;
  const history=[...(r.history||[]),r.previous].filter(p=>C.valid(p)&&Number.isFinite(p.time)&&r.time-p.time<=60000&&p.time<r.time).sort((a,b)=>a.time-b.time);
  const pts=history.filter((p,i)=>!i||p.time>history[i-1].time);pts.push(r);
  let legs=0,latest=bearing(r.previous,r);
  for(let i=pts.length-2;i>=0;i--){const a=pts[i],b=pts[i+1],dt=b.time-a.time,d=C.distance(a,b);
   if(dt<=0||dt>12000||d<1||d>=threshold||angle(bearing(a,b),latest)>35)break;
   legs++;const advance=C.distance(a,r);
   if(legs>=2&&advance>=threshold)return {moving:true,distance:advance,course:bearing(a,r),accumulated:true};
  }
  return single;
 }
 // In a sparse provider snapshot there may be no second received position.
 // Only a recent, credible declared speed/course permits a provisional display.
 // Never override a contrary measured displacement or feed safety/ETA/journal.
 function visualProjection(r,threshold=10,now=Date.now()){
  const m=visualMeasure(r,threshold);
  if(m.moving||C.valid(r?.previous)||!(r?.snapshot||r?.synthesized)||!Number.isFinite(r.time)||now-r.time<0||now-r.time>300000||!Number.isFinite(r.speed)||r.speed<2||!Number.isFinite(r.course)||r.course<0||r.course>=360)return m;
  return {...m,moving:true,course:r.course,declared:true};
 }
 function shoreDistance(p,geometry){const polygons=geometry?.type==='Polygon'?[geometry.coordinates]:geometry?.type==='MultiPolygon'?geometry.coordinates:[];let best=null;
  const inside=ring=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p.lat)!==(b[1]>p.lat)&&p.lon<(b[0]-a[0])*(p.lat-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
  for(const polygon of polygons){if(!polygon[0]||!inside(polygon[0])||polygon.slice(1).some(inside))continue;let distance=Infinity;for(const ring of polygon)for(let i=1;i<ring.length;i++)distance=Math.min(distance,project(p,{lon:ring[i-1][0],lat:ring[i-1][1]},{lon:ring[i][0],lat:ring[i][1]}).d);if(Number.isFinite(distance))best=best===null?distance:Math.max(best,distance);}
  return best;
 }
 // Display-only mooring estimate: the measured point, tracks and safety
 // calculations are never changed. Work in a small local metric plane.
 function mooredPlacement(p,geometries,{accuracy,beam,length,heading,referenceHeading,stationary,allowAligned=false}={}){
  if(!stationary||!C.valid(p)||!Number.isFinite(accuracy)||accuracy<.5||accuracy>15||!Number.isFinite(beam)||beam<.5||beam>25||!Number.isFinite(length)||length<beam||length>150)return null;
  const scale=111195,lonScale=scale*Math.cos(rad(p.lat));if(lonScale<10000)return null;
  const local=c=>[(c[0]-p.lon)*lonScale,(c[1]-p.lat)*scale];
  const polygons=[];let total=0;
  for(const geo of geometries||[]){for(const poly of geo?.type==='Polygon'?[geo.coordinates]:geo?.type==='MultiPolygon'?geo.coordinates:[]){
   if(!poly?.[0]?.length)continue;total+=poly.reduce((n,r)=>n+r.length,0);if(total>4000)return null;
   polygons.push(poly.map(r=>r.map(local)));
  }}
  if(!polygons.length)return null;
  const inRing=(q,ring)=>{let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;};
  const inWater=q=>polygons.some(poly=>inRing(q,poly[0])&&!poly.slice(1).some(r=>inRing(q,r)));
  const fits=(q,course)=>{
   const h=rad(course),along=[Math.sin(h),Math.cos(h)],side=[Math.cos(h),-Math.sin(h)],l=length/2,b=beam/2+.25;
   for(const a of [-l,0,l])for(const w of [-b,0,b])if(!inWater([q[0]+a*along[0]+w*side[0],q[1]+a*along[1]+w*side[1]]))return false;
   return true;
  };
  const known=Number.isFinite(heading);
  if(!allowAligned&&inWater([0,0])&&known&&fits([0,0],heading))return null;
  // Do not relocate a point in the middle of a body of water: candidate
  // shoreline segments must lie within the reported accuracy radius.
  const edges=[];
  for(const poly of polygons)for(const ring of poly)for(let i=1;i<ring.length;i++){
   const a=ring[i-1],b=ring[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<.5)continue;
   const t=Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/(l*l))),x=a[0]+t*dx,y=a[1]+t*dy,d=Math.hypot(x,y);
   if(d<=Math.max(accuracy,allowAligned?beam/2+3:0))edges.push({x,y,d,dx:dx/l,dy:dy/l,course:(Math.atan2(dx,dy)*180/Math.PI+360)%360});
  }
  edges.sort((a,b)=>a.d-b.d);let best=null;
  for(const e of edges.slice(0,8)){
   const sides=[-1,1].filter(side=>inWater([e.x+side*e.dy*.35,e.y-side*e.dx*.35]));
   if(sides.length!==1)continue; // a tile seam joining two water polygons is not a bank
   let course=known?heading:e.course;
   if(!known&&Number.isFinite(referenceHeading)&&angle(course+180,referenceHeading)<angle(course,referenceHeading))course=(course+180)%360;
   if(inWater([0,0])&&fits([0,0],course)){
    if(allowAligned&&e.d<=beam/2+3&&Math.min(angle(course,e.course),angle(course,e.course+180))<=25)return {lat:p.lat,lon:p.lon,shift:0,course,estimated:true};
    return null;
   }
   for(const side of sides){
    // Confirm which side is water before trying to fit the hull.
    for(let d=Math.max(.5,beam/2+.25);d<=accuracy+e.d;d+=.5){
     const x=e.x+side*e.dy*d,y=e.y-side*e.dx*d,shift=Math.hypot(x,y);
     if(shift>accuracy+.001||best&&shift>=best.shift)continue;
     // Entire sampled hull must be cartographic water, including both ends.
     if(fits([x,y],course)){best={lat:p.lat+y/scale,lon:p.lon+x/lonScale,shift,course,estimated:true};break;}
    }
   }
  }
  return best&&best.shift>=.25?best:null;
 }
 // The lock is only a display hypothesis; never mutate received positions.
 // A single bad fix must neither move the boat nor revoke the mooring.
 function mooringMemory({limit=64,retention=300000,threshold=20,maxAge=120000}={}){
  const entries=new Map();
  function prune(now){for(const [id,e] of entries)if(now-e.seen>retention)entries.delete(id);}
  function update(id,fix,find,now=Date.now()){
   const stamp=fix?.time;
   if(!C.valid(fix)||!Number.isFinite(stamp)||stamp>now+5000||now-stamp>maxAge)return null;
   let e=entries.get(id);
   if(e&&now-e.seen>retention){entries.delete(id);e=null;}
   if(e?.placement){
    if(stamp>e.seen){
     e.seen=stamp;
     const d=C.distance(e.placement,fix);
     if(d<threshold)e.outside=null;
     else if((Number.isFinite(fix.accuracy)&&fix.accuracy>0&&fix.accuracy<=20)||Number.isFinite(fix.speed)&&fix.speed>=1.5){
      const course=bearing(e.placement,fix);
      if(e.outside&&stamp-e.outside.time>=1000&&angle(course,e.outside.course)<=60){
       entries.set(id,{seen:stamp,releasedUntil:stamp+15000});return null;
      }
      if(!e.outside||angle(course,e.outside.course)>60)e.outside={time:stamp,course};
     }else e.outside=null;
    }
    return {...e.placement,shift:C.distance(e.placement,fix),moored:true};
   }
   if(e&&stamp<=e.releasedUntil)return null;
   const candidate=find?.();
   if(!C.valid(candidate)||!Number.isFinite(candidate.course))return null;
   if(entries.size>=limit&&!entries.has(id)){prune(now);if(entries.size>=limit)return null;}
   const placement={lat:candidate.lat,lon:candidate.lon,course:candidate.course,estimated:true};
   entries.set(id,{placement,seen:stamp,outside:null});
   return {...placement,shift:C.distance(placement,fix),moored:true};
  }
  return {update,prune};
 }
 function rearTrace(r,prediction,now,maxBudget=150){const age=Math.max(0,(now-(r.receivedAt??now))/1000),forward=prediction?.path?.reduce((sum,p,i,a)=>sum+(i?C.distance(a[i-1],p):0),0)||0,budget=Math.min(maxBudget,Math.max(0,150-forward));if(age>=60||budget<1)return [];
  const history=[...(r.history||[]),r.previous].filter(C.valid),points=[];for(const p of history)if(!points.length||C.distance(points.at(-1),p)>.1)points.push({lat:p.lat,lon:p.lon});points.push({lat:r.lat,lon:r.lon});
  let remaining=budget;const tail=[points.at(-1)];for(let i=points.length-2;i>=0&&remaining>.1;i--){const a=points[i],b=tail[0],d=C.distance(a,b);if(d<=remaining){tail.unshift(a);remaining-=d;}else{const t=remaining/d;tail.unshift({lat:b.lat+(a.lat-b.lat)*t,lon:b.lon+(a.lon-b.lon)*t});remaining=0;}}
  return tail.length>=2?tail.map((p,i)=>({point:p,opacity:(.06+.12*i/(tail.length-1))*(1-age/60)})):[];
 }
 function rearApproach(net,r,own,now,minutes){
  if(!Number.isFinite(minutes)||minutes<.5||minutes>15||!Number.isFinite(own?.head)||!Number.isFinite(own.acc)||own.acc>40||now-own.t>20000||now-r.time>60000)return null;
  const movement=motion(r);if(!Number.isFinite(movement.course)||angle(movement.course,own.head)>45)return null;
  const meet=encounter(net,r,own,now);return meet?.kind==='rattrapage'&&meet.seconds<minutes*60?meet:null;
 }
 function approachGate(){const states=new Map();return {
  update(r,eligible,now,fire){let s=states.get(r.mmsi);if(!s){s={count:0,time:null,latched:false,lastEligible:now,seen:now};states.set(r.mmsi,s);}s.seen=now;
   if(!eligible){s.count=0;s.time=null;if(now-s.lastEligible>=120000)s.latched=false;return false;}
   s.lastEligible=now;if(s.time!==r.time){s.time=r.time;s.count++;}
   if(s.latched||s.count<2)return false;
   // One command per approach, including a busy camera or a user override.
   s.latched=true;return fire()===true;
  },
  prune(now){for(const [id,s]of states)if(now-s.seen>300000)states.delete(id);},
  clear(){states.clear();}
 };}
 const api={angle,bearing,project,network,snap,trace,at,motion,predict,encounter,approaching,closestPassage,rearApproach,approachGate,advance,hullProjection,hullCourse,measure,visualMeasure,visualProjection,shoreDistance,mooredPlacement,mooringMemory,rearTrace};if(typeof module!=='undefined')module.exports=api;else root.NauticAISMotion=api;
})(globalThis);
