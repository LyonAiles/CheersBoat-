/* Automatic chart palette follows local solar elevation, without network. */
(function(root){
 const rad=Math.PI/180,dayMs=86400000;
 const validFix=fix=>Number.isFinite(fix?.lat)&&Number.isFinite(fix?.lon)&&Math.abs(fix.lat)<=90&&Math.abs(fix.lon)<=180;
 function solarTerms(date){
  const year=date.getUTCFullYear(),days=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/dayMs;
  const day=(Date.UTC(year,date.getUTCMonth(),date.getUTCDate())-Date.UTC(year,0,1))/dayMs+1;
  const hour=date.getUTCHours()+date.getUTCMinutes()/60+date.getUTCSeconds()/3600;
  const g=2*Math.PI/days*(day-1+(hour-12)/24);
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
  const decl=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  return {eq,decl,hour};
 }
 function daylight(date,fix){
  if(!validFix(fix)){
   const h=date.getHours();return h>=7&&h<19;
  }
  const {eq,decl,hour}=solarTerms(date);
  const ha=(((hour*60+eq+4*fix.lon)%1440+1440)%1440/4-180)*rad;
  const lat=fix.lat*rad,sinAlt=Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(ha);
  return sinAlt>=Math.sin(-.833*rad);
 }
 // Approximate level-horizon sunrise and sunset (solar altitude -0.833 degrees).
 // Calculate near local noon; use device time including its seasonal clock changes.
 function solarTimes(date,fix){
  if(!validFix(fix)||!Number.isFinite(date?.getTime()))return null;
  const localNoon=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12).getTime();
  const noonGuess=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate(),12)-4*fix.lon*60000;
  let noon=noonGuess+Math.round((localNoon-noonGuess)/dayMs)*dayMs;
  let terms=solarTerms(new Date(noon));noon-=terms.eq*60000;terms=solarTerms(new Date(noon));
  const lat=fix.lat*rad,base=Math.sin(lat)*Math.sin(terms.decl),amp=Math.cos(lat)*Math.cos(terms.decl),horizon=Math.sin(-.833*rad);
  if(base-amp>=horizon)return {rise:null,set:null,state:'day',nightMinutes:0,solarNoonMs:noon,halfDayMinutes:720};
  if(base+amp<=horizon)return {rise:null,set:null,state:'night',nightMinutes:1440,solarNoonMs:noon,halfDayMinutes:0};
  const delta=Math.acos(Math.max(-1,Math.min(1,(horizon-base)/amp)))/rad*4*60000;
  const minute=ms=>{const d=new Date(Math.round(ms/60000)*60000);return d.getHours()*60+d.getMinutes();};
  return {rise:minute(noon-delta),set:minute(noon+delta),state:'normal',nightMinutes:1440-2*delta/60000,solarNoonMs:noon,halfDayMinutes:delta/60000};
 }
 function solarYear(year,fix){
  if(!validFix(fix)||!Number.isInteger(year))return [];
  const count=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/dayMs;
  return Array.from({length:count},(_,i)=>solarTimes(new Date(year,0,i+1,12),fix));
 }
 function solarDayIndex(date){return (Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-Date.UTC(date.getFullYear(),0,1))/dayMs;}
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
 const api={daylight,create,solarTimes,solarYear,solarDayIndex,validFix};
 if(typeof module!=='undefined')module.exports=api;else root.NauticDayNight=api;
})(typeof window!=='undefined'?window:globalThis);
