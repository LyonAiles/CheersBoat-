/* Describes received motion patterns, never a vessel's intent or an official ferry status. */
(function(root){
 const C=root.NauticAISCore||(typeof require==='function'?require('./nautic-ais-core.js'):null),M=root.NauticAISMotion||(typeof require==='function'?require('./nautic-ais-motion.js'):null);
 const colors=['#8cd9ff','#ffc45c','#b34d68'],stages=['Analyse motivée','Suspicion','Confirmation'];
 function analysis(){const tracks=new Map();return {
  observe(r,now=Date.now()){
   if(!C.valid(r)||!Number.isFinite(r.time)||now-r.time>300000||r.time>now+30000)return;
   const id=String(r.mmsi);let s=tracks.get(id)||[];if(s.length&&r.time<=s.at(-1).time)return;
   if(s.length&&(r.time-s.at(-1).time>900000||C.distance(s.at(-1),r)/((r.time-s.at(-1).time)/1000)>25))s=[];
   s.push({lat:r.lat,lon:r.lon,time:r.time,speed:r.speed,course:r.course});s=s.filter(p=>r.time-p.time<=7200000).slice(-64);tracks.set(id,s);
   for(const [key,list]of tracks)if(now-list.at(-1).time>7200000)tracks.delete(key);if(tracks.size>128)tracks.delete(tracks.keys().next().value);
  },report(r,{now=Date.now(),shore=null,ferry=null,own=null}={}){
   if(!r||now-r.time>300000)return null;
   const s=tracks.get(String(r.mmsi))||[],result=(label,level,reason)=>({label,level,color:colors[level],stage:stages[level],reason});
   if(ferry)return result('Navette',2,'Retours répétés entre accostages observés ; statut de bac non certifié.');
   // Sustained radial closure is a measured approach, not a confirmed collision.
   const freshOwn=C.valid(own)&&now-own.t<=60000&&own.acc<=80;
   if(freshOwn&&s.length>=3&&now-r.time<=90000){const recent=s.slice(-4),d=recent.map(p=>C.distance(p,own)),closing=d.slice(1).every((v,i)=>v<d[i]-10),span=(recent.at(-1).time-recent[0].time)/1000,rate=span>0?(d[0]-d.at(-1))/span:0;
    if(closing&&rate>.5&&d.at(-1)<500)return result('Approche proche',d.at(-1)<150&&recent.length>=4?2:1,'Distance au GPS en diminution sur '+recent.length+' relevés ; '+Math.round(d.at(-1))+' m. Risque de collision non établi.');}
   if(s.length<2)return null;
   // Require sustained residence, never one low-speed message, for an anchorage hypothesis.
   let tail=[s.at(-1)];for(let i=s.length-2;i>=0;i--){if(C.distance(s.at(-1),s[i])>35||!Number.isFinite(s[i].speed)||s[i].speed>1)break;tail.unshift(s[i]);}
   const span=tail.at(-1).time-tail[0].time;
   if(Number.isFinite(r.speed)&&r.speed<=1&&tail.length>=3&&span>=120000){const offshore=Number.isFinite(shore)&&shore>70;return result(offshore?'Ancrage ?':'Immobile',span>=600000&&tail.length>=5?2:span>=300000?1:0,offshore?'Position stable loin des berges ; ancre non vérifiable par AIS.':'Position stable depuis '+Math.round(span/60000)+' min ; quai ou ancrage indéterminé.');}
   // Cluster recurring visits regardless of unequal leg lengths or missed stops.
   const zones=[],visits=[];let last=null;for(const p of s){let z=zones.findIndex(q=>C.distance(p,q)<60);if(z<0){z=zones.length;zones.push(p);}if(z!==last){visits.push(z);last=z;}}
   let returns=0;for(let i=2;i<visits.length;i++)if(visits.slice(0,i-1).includes(visits[i]))returns++;
   const legs=[];for(let i=1;i<s.length;i++){const metres=C.distance(s[i-1],s[i]);if(metres>=30)legs.push(M.bearing(s[i-1],s[i]));}
   let turns=0,reversals=0;for(let i=1;i<legs.length;i++){const a=M.angle(legs[i],legs[i-1]);if(a>60)turns++;if(a>140)reversals++;}
   if(returns&&reversals){const level=returns>=4&&reversals>=3?2:returns>=2?1:0;return result(level===2?'Navette':'Bac ?',level,returns+' retours de zones et '+reversals+' inversions observés ; pas de désignation officielle.');}
   if(turns>=2)return result('Manœuvres',turns>=5&&s.length>=8?2:turns>=3?1:0,turns+' changements de direction mesurés ; courbes du cours d’eau ou manœuvres possibles, danger non établi.');
   return null;
  },clear(){tracks.clear();}
 };}
 const api={analysis,stages,colors};if(typeof module!=='undefined')module.exports=api;else root.NauticAISBehavior=api;
})(globalThis);
