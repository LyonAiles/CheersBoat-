/* Checkpointed static data only: live VNF closures/weather are not stored here. */
(function(root){
 const age=7*86400000;
 function tiles(point,radius=5000){
  const y=Math.floor(point.lat/.05),x=Math.floor((point.lon+180)/.075),spread=radius>1500?1:0,result=[];
  for(let dy=-spread;dy<=spread;dy++)for(let dx=-spread;dx<=spread;dx++){
   const row=y+dy,col=x+dx;result.push({id:`fr-${row}-${col}`,lat:(row+.5)*.05,lon:(col+.5)*.075-180,radius:6000});
  }
  return result.sort((a,b)=>Math.hypot(a.lat-point.lat,(a.lon-point.lon)*.7)-Math.hypot(b.lat-point.lat,(b.lon-point.lon)*.7));
 }
 // Fixed geographic cells for positions of static signs. Bound each viewport's work.
 function signTiles(area,limit=24){
  if(!area||![area.south,area.north,area.west,area.east].every(Number.isFinite)||area.south>=area.north||area.west>=area.east||area.south< -90||area.north>90||area.west< -180||area.east>180)return [];
  const y0=Math.floor((area.south+90)/.05),y1=Math.floor((area.north+90-1e-9)/.05);
  const x0=Math.floor((area.west+180)/.075),x1=Math.floor((area.east+180-1e-9)/.075);
  if((y1-y0+1)*(x1-x0+1)>limit)return [];
  const centerLat=(area.south+area.north)/2,centerLon=(area.west+area.east)/2,result=[];
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const south=y*.05-90,west=x*.075-180,north=Math.min(90,south+.05),east=Math.min(180,west+.075);
   result.push({id:'sign-'+y+'-'+x,workId:'fr-'+(y-1800)+'-'+x,south,west,north,east});
  }
  return result.sort((a,b)=>Math.hypot((a.south+a.north)/2-centerLat,((a.west+a.east)/2-centerLon)*.7)-Math.hypot((b.south+b.north)/2-centerLat,((b.west+b.east)/2-centerLon)*.7));
 }
 async function sync({plan,read,fetch,progress,checkpoint,force=false,delay=()=>Promise.resolve(),shouldContinue=()=>true}){
  let done=0;const entries=[];
  for(const tile of plan){
   if(!shouldContinue())break;
   let entry=await read(tile.id);
   if(force||!entry||entry.complete===false||entry.id!==tile.id||!Number.isFinite(entry.updated)||!Array.isArray(entry.elements)||Date.now()-entry.updated>age){
    if(!shouldContinue())break;
    progress({done,total:plan.length,tile,source:'recherche'});
    const result=await fetch(tile,force);entry=result.entry;
    if(!entry||entry.id!==tile.id||!Array.isArray(entry.elements)||!Number.isFinite(entry.updated))throw Error('lot invalide');
    checkpoint(tile.id);entries.push(entry);done++;progress({done,total:plan.length,tile,entry,source:result.source});
    if(done<plan.length&&shouldContinue())await delay();
   }else{entries.push(entry);done++;checkpoint(tile.id);progress({done,total:plan.length,tile,entry,source:'locale'});}
  }
  return entries;
 }
 const api={tiles,signTiles,sync,age};root.NauticLocalData=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
