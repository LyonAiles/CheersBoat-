/* Local processing of OSM waterway geometry. Shared by both map engines. */
(function(root){
 const rad=x=>x*Math.PI/180,R=6371000;
 const distance=(a,b)=>{const x=rad(b.lon-a.lon)*Math.cos(rad((a.lat+b.lat)/2)),y=rad(b.lat-a.lat);return R*Math.hypot(x,y);};
 function project(p,a,b){const k=Math.cos(rad(p.lat)),x=(b.lon-a.lon)*k,y=b.lat-a.lat,t=Math.max(0,Math.min(1,((p.lon-a.lon)*k*x+(p.lat-a.lat)*y)/(x*x+y*y||1)));const q={lat:a.lat+t*y,lon:a.lon+t*(b.lon-a.lon)};return {...q,t,d:distance(p,q)};}
 const categories=[['lock','Écluses'],['port','Ports et marinas'],['halt','Haltes et amarrages'],['bridge','Ponts'],['dam','Barrages'],['weir','Seuils'],['tunnel','Tunnels'],['slipway','Cales de mise à l’eau'],['notice','Panneaux de navigation']];
 const categoryOf=type=>({'Écluse':'lock','Port':'port','Halte':'halt','Pont':'bridge','Barrage':'dam','Seuil':'weir','Tunnel':'tunnel','Cale':'slipway','Panneau':'notice'})[type];
 const noticeDefinitions={
  no_entry:'A1 · Passage interdit',closed_area:'A1a · Zone interdite',
  no_overtaking:'A2 · Dépassement interdit',no_convoy_overtaking:'A3 · Dépassement interdit entre convois',
  no_passing:'A4 · Croisement interdit',no_convoy_passing:'A4.1 · Croisement interdit entre convois',
  no_berthing:'A5 · Stationnement interdit',no_anchoring:'A6 · Ancrage interdit',
  no_mooring:'A7 · Amarrage interdit',no_turning:'A8 · Demi-tour interdit',no_wash:'A9 · Éviter les remous',
  no_passage_left:'A10a · Passage interdit à gauche',no_passage_right:'A10b · Passage interdit à droite',
  no_motor_craft:'A12 · Navigation motorisée interdite',
  move_to_left:'B1a · Direction obligatoire à gauche',move_to_right:'B1b · Direction obligatoire à droite',
  move_to_port:'B2a · Se diriger vers bâbord',move_to_starboard:'B2b · Se diriger vers tribord',
  channel_distance_left:'C5a · Écart du chenal par rapport à la rive gauche',
  channel_distance_right:'C5b · Écart du chenal par rapport à la rive droite',
  channel_two_way:'Chenal à double sens',channel_one_way:'Chenal à sens unique',
  motor_craft_permitted:'Navigation motorisée autorisée',sailing_craft_permitted:'Navigation à voile autorisée',
  berthing_permitted:'Stationnement autorisé',
  keep_to_port:'B3a · Tenir bâbord',keep_to_starboard:'B3b · Tenir tribord',
  stop:'B5 · Arrêt obligatoire',speed_limit:'B6 · Vitesse limitée',sound_horn:'B7 · Signal sonore obligatoire',
  keep_lookout:'B8 · Vigilance particulière',make_radio_contact:'B11 · Contact radio obligatoire',
  limited_depth:'C1 · Profondeur limitée',limited_headroom:'C2 · Hauteur libre limitée',
  limited_width:'C3 · Largeur de passage limitée',navigation_restrictions:'C4 · Restrictions de navigation'
 };
 function restrictedAccess(tags){
  const access=tags.motorboat??tags.boat??tags.access;
  return access==='no'||access==='private'||tags.opening_hours?.trim().toLowerCase()==='off';
 }
 // Conservative grid of segment bounding boxes. Only rejects segments that cannot
 // meet the existing distance thresholds or intersect a bridge. Exact projection,
 // intersection, distance, edge order and all returned data stay unchanged.
 function spatialCandidates(edges,exhaustive=false){
  const all=edges.map((_,i)=>i),cells=new Map(),wide=[],step=.01,limit=256,pad=1e-10;
  const valid=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
  const fallback={point:()=>all,segment:()=>all};
  if(exhaustive||edges.length<64||edges.some(e=>!valid(e.a)||!valid(e.b)))return fallback;
  const ranges=(south,west,north,east)=>[Math.floor((south-pad)/step),Math.floor((west-pad)/step),Math.floor((north+pad)/step),Math.floor((east+pad)/step)];
  const key=(y,x)=>y+','+x;
  edges.forEach(({a,b},i)=>{
   const [y0,x0,y1,x1]=ranges(Math.min(a.lat,b.lat),Math.min(a.lon,b.lon),Math.max(a.lat,b.lat),Math.max(a.lon,b.lon));
   // Very long segments remain eligible for every query; bound index memory.
   if((y1-y0+1)*(x1-x0+1)>limit){wide.push(i);return;}
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const k=key(y,x);let cell=cells.get(k);if(!cell)cells.set(k,cell=[]);cell.push(i);}
  });
  function box(south,west,north,east){
   const [y0,x0,y1,x1]=ranges(south,west,north,east);
   if(![y0,x0,y1,x1].every(Number.isFinite)||(y1-y0+1)*(x1-x0+1)>limit)return all;
   const found=new Set(wide);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)for(const i of cells.get(key(y,x))||[])found.add(i);
   return [...found].sort((a,b)=>a-b);
  }
  return {
   point(p,metres){
    if(!valid(p))return all;
    const dy=metres/R*180/Math.PI,latitude=Math.min(90,Math.abs(p.lat)+dy),k=Math.cos(rad(latitude));
    if(k<1e-6)return all;
    // distance() uses cosine of the mean latitude. This larger bounding box
    // therefore contains every point at most metres away under that formula.
    const dx=dy/k;return box(p.lat-dy,p.lon-dx,p.lat+dy,p.lon+dx);
   },
   segment(a,b){return valid(a)&&valid(b)?box(Math.min(a.lat,b.lat),Math.min(a.lon,b.lon),Math.max(a.lat,b.lat),Math.max(a.lon,b.lon)):all;}
  };
 }
 function parse(elements,{exhaustive=false}={}){
  const unique=new Map();for(const e of elements){const key=e.type+'/'+e.id,old=unique.get(key);if(!old||e.geometry||!old.geometry)unique.set(key,e);}elements=[...unique.values()];
  const edges=[],nodes=new Map(),items=[];
  const point=g=>({lat:g.lat,lon:g.lon});
  for(const e of elements){const t=e.tags||{};if(e.type==='way'&&/^(canal|river|fairway)$/.test(t.waterway||'')&&e.geometry){for(let i=1;i<e.geometry.length;i++){const a=point(e.geometry[i-1]),b=point(e.geometry[i]),from=String(e.nodes?.[i-1]??`${a.lat},${a.lon}`),to=String(e.nodes?.[i]??`${b.lat},${b.lon}`);nodes.set(from,a);nodes.set(to,b);edges.push({from,to,a,b,length:distance(a,b),waterway:t.name||"way/"+e.id,wayId:e.sourceId??e.id,waterwayKind:t.waterway,...(t.tidal==='yes'?{tidal:true}:t.tidal==='no'?{tidal:false}:{}),restricted:restrictedAccess(t),chartedOpen:/^(yes|designated)$/.test(t.motorboat??t.boat??'')});}}
  }
  let index=null;const candidates=()=>index||(index=spatialCandidates(edges,exhaustive));
  for(const e of elements){const t=e.tags||{};const notice=[...new Set(Object.entries(t)
    .filter(([key])=>/^seamark:notice:(?:\d+:)?category$/.test(key))
    .flatMap(([,value])=>value.split(';').map(mark=>mark.trim()).filter(Boolean)))];
   const isNotice=t['seamark:type']==='notice'||notice.length>0;
   let type=isNotice?'Panneau':t.waterway==='lock_gate'||t.lock==='yes'?'Écluse':t.waterway==='dam'?'Barrage':t.waterway==='weir'?'Seuil':(t['seamark:type']==='bridge'||t.bridge&&t.bridge!=='no')?'Pont':t.tunnel&&!['no','culvert','building_passage'].includes(t.tunnel)&&/^(canal|river|fairway)$/.test(t.waterway||'')?'Tunnel':t.leisure==='marina'||t.harbour==='yes'||t.harbour==='marina'||t.industrial==='port'||t['seamark:type']==='harbour'?'Port':t.mooring&& !['no','private'].includes(t.mooring)?'Halte':t.leisure==='slipway'?'Cale':null;if(!type)continue;
   const g=e.geometry||[],p=e.lat!==undefined?point(e):e.center?point(e.center):g.length?point(g[Math.floor(g.length/2)]):null;if(!p)continue;
   let candidate=p;if(type==='Pont'&&g.length&&t['seamark:type']!=='bridge'){let best=null;for(const vertex of g){for(const i of candidates().point(vertex,65)){const edge=edges[i],q=project(vertex,edge.a,edge.b);if(!best||q.d<best.d)best=q;}}// Long bridges often cross the channel halfway along a segment.
    for(let i=1;i<g.length;i++){const a=g[i-1],b=g[i];for(const j of candidates().segment(a,b)){const edge=edges[j],c=edge.a,d=edge.b,den=(b.lon-a.lon)*(d.lat-c.lat)-(b.lat-a.lat)*(d.lon-c.lon);if(Math.abs(den)<1e-16)continue;const u=((c.lon-a.lon)*(d.lat-c.lat)-(c.lat-a.lat)*(d.lon-c.lon))/den,v=((c.lon-a.lon)*(b.lat-a.lat)-(c.lat-a.lat)*(b.lon-a.lon))/den;if(u>=0&&u<=1&&v>=0&&v<=1){best={lat:a.lat+u*(b.lat-a.lat),lon:a.lon+u*(b.lon-a.lon),d:0};break;}}}
    if(!best||best.d>65)continue;candidate=best;
   }
   let near=null;if(edges.length&&distance(candidate,edges[0].a)<40000)for(const i of candidates().point(candidate,120)){const q=project(candidate,edges[i].a,edges[i].b);if(!near||q.d<near.d)near={...q,edge:i};}
   if(type==='Pont'&&g.length&&t['seamark:type']!=='bridge'&&(!near||near.d>65))continue;
   const name=t.name||t['ref:vnf']||t.ref||type;
   // Gate pairs form one lock; do not display one entry per door.
   if(type==='Écluse'&&items.some(x=>x.type===type&&distance(x,candidate)<70&&(x.name===name||x.name===type||name===type)))continue;
   items.push({id:e.type+'/'+e.id,type,category:categoryOf(type),name,lat:candidate.lat,lon:candidate.lon,near:near&&near.d<120?near:null,clearance:t.maxheight||null,length:t.maxlength||null,width:t.maxwidth||null,opening:t.opening_hours||null,vhf:t.vhf||t.vhf_channel||t["communication:vhf"]||t["seamark:radio_station:channel"]||null,phone:t["contact:phone"]||t.phone||null,website:t["contact:website"]||t.website||null,address:[t["addr:housenumber"],t["addr:street"],t["addr:postcode"],t["addr:city"]].filter(Boolean).join(" "),fee:t.fee||null,charge:t.charge||null,tariffs:{night:t["charge:night"]||t["charge:overnight"]||null,week:t["charge:week"]||null,month:t["charge:month"]||null},notice,noticeText:Object.entries(t).filter(([key])=>/^seamark:notice:(?:\d+:)?information$/.test(key)).map(([,value])=>value).join(' · ')||null});
  }
  return {edges,nodes,items};
 }
 function nearby(data,p,radius,heading,allAround=false){
  if(allAround)heading=null;
  const {edges}=data;let start=null;edges.forEach((e,i)=>{let q=project(p,e.a,e.b);if(!start||q.d<start.d)start={...q,edge:i};});
  const costs=new Map(),adj=new Map();const add=(a,b,l)=>{if(!adj.has(a))adj.set(a,[]);adj.get(a).push([b,l]);};for(let i=0;i<edges.length;i++){if(start&&start.d<150&&i===start.edge)continue;const e=edges[i];add(e.from,e.to,e.length);add(e.to,e.from,e.length);}
  let route=start&&start.d<150;
  const bearing=(a,b)=>Math.atan2((b.lon-a.lon)*Math.cos(rad(a.lat)),b.lat-a.lat)*180/Math.PI;
  const ahead=q=>heading==null||Math.abs(((bearing(start,q)-heading+540)%360)-180)<=105;
  const queue=[];if(route){const e=edges[start.edge];if(ahead(e.a)){costs.set(e.from,start.t*e.length);queue.push(e.from);}if(ahead(e.b)){costs.set(e.to,(1-start.t)*e.length);queue.push(e.to);}}
  const done=new Set();while(queue.length){let best=0;for(let i=1;i<queue.length;i++)if(costs.get(queue[i])<costs.get(queue[best]))best=i;const id=queue.splice(best,1)[0];if(done.has(id))continue;done.add(id);const d=costs.get(id);if(d>radius)continue;for(const [to,l] of adj.get(id)||[]){const n=d+l;if(n<(costs.get(to)??Infinity)&&n<=radius){costs.set(to,n);queue.push(to);}}}
  const out=[];for(const item of data.items){let d=distance(p,item),mode='proximité';if(d>radius)continue;if(route&&item.near){if(item.near.edge===start.edge&&heading!=null&&!ahead(item.near))continue;const e=edges[item.near.edge],q=item.near;let along=Math.min((costs.get(e.from)??Infinity)+q.t*e.length,(costs.get(e.to)??Infinity)+(1-q.t)*e.length);if(item.near.edge===start.edge&&(heading==null||ahead(q)))along=Math.min(along,Math.abs(q.t-start.t)*e.length);if(!Number.isFinite(along)||along>radius){if(!allAround)continue;}else{d=along;mode='réseau';}}out.push({...item,distance:d,mode});}return out.sort((a,b)=>a.distance-b.distance);
 }
 const api={distance,project,parse,nearby,categories,categoryOf,noticeDefinitions};root.NauticWaterways=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
