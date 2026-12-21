/* Automatic chart palette follows local solar elevation, without network. */
(function(root){
 const rad=Math.PI/180,dayMs=86400000;
 function daylight(date,fix){
  if(!Number.isFinite(fix?.lat)||!Number.isFinite(fix?.lon)||Math.abs(fix.lat)>90||Math.abs(fix.lon)>180){
   const h=date.getHours();return h>=7&&h<19;
  }
  const year=date.getUTCFullYear(),days=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/dayMs;
  const day=(Date.UTC(year,date.getUTCMonth(),date.getUTCDate())-Date.UTC(year,0,1))/dayMs+1;
  const hour=date.getUTCHours()+date.getUTCMinutes()/60+date.getUTCSeconds()/3600;
  const g=2*Math.PI/days*(day-1+(hour-12)/24);
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
  const decl=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const ha=(((hour*60+eq+4*fix.lon)%1440+1440)%1440/4-180)*rad;
  const lat=fix.lat*rad,sinAlt=Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(ha);
  return sinAlt>=Math.sin(-.833*rad);
 }
 function create(){
  let choice='auto',manualStart=null;
  const allowed=['auto','liberty','bright','positron','dark','fiord'];
  return {
   get choice(){return choice;},
   select(value){if(allowed.includes(value)){choice=value;manualStart=null;}return choice;},
   cycle(date,fix){
    if(!manualStart||choice==='auto'){
     const effective=this.effective(date,fix);
     manualStart=choice=effective==='dark'?'liberty':'dark';
    }else if(choice===manualStart){choice=choice==='dark'?'liberty':'dark';}
    else{choice='auto';manualStart=null;}
    return choice;
   },
   effective(date,fix){return choice==='auto'?(daylight(date,fix)?'liberty':'dark'):choice;}
  };
 }
 const api={daylight,create};
 if(typeof module!=='undefined')module.exports=api;else root.NauticDayNight=api;
})(typeof window!=='undefined'?window:globalThis);
