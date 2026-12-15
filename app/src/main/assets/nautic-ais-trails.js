/* Screen-space separation only: AIS geographic positions remain untouched. */
(function(root){
 const length=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y),finite=p=>Number.isFinite(p.x)&&Number.isFinite(p.y);
 function segments(points){const result=[];for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=length(a,b);if(n>.1)result.push({a,b,n,ux:(b.x-a.x)/n,uy:(b.y-a.y)/n});}return result;}
 function overlap(a,b){for(const x of a)for(const y of b){if(Math.abs(x.ux*y.ux+x.uy*y.uy)<.966)continue;
  const side=p=>(p.x-x.a.x)*(-x.uy)+(p.y-x.a.y)*x.ux,dy1=Math.abs(side(y.a)),dy2=Math.abs(side(y.b));if(Math.min(dy1,dy2)>4||Math.max(dy1,dy2)>12)continue;
  const t=p=>(p.x-x.a.x)*x.ux+(p.y-x.a.y)*x.uy,u=t(y.a),v=t(y.b);if(Math.min(x.n,Math.max(u,v))-Math.max(0,Math.min(u,v))>12)return true;
 }return false;}
 function offset(points,amount){if(!amount||points.length<2)return points.map(p=>({...p}));const first=points[0],last=points.at(-1),dx=last.x-first.x,dy=last.y-first.y,sign=dx<0||Math.abs(dx)<.001&&dy<0?-1:1;
  const shifted=(p,a,b)=>{const n=length(a,b)||1;return {x:p.x-sign*(b.y-a.y)/n*amount,y:p.y+sign*(b.x-a.x)/n*amount};};
  const a=points[1],b=points.at(-2),lead=Math.min(8,length(first,a)/3,length(b,last)/3),lerp=(p,q,d)=>{const t=d/(length(p,q)||1);return {x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t};};
  return [{...first},shifted(lerp(first,a,lead),first,a),...points.slice(1,-1).map((p,i)=>shifted(p,points[i],points[i+2])),shifted(lerp(last,b,lead),b,last),{...last}];
 }
 function stack(lines,spacing=8){const clean=lines.map(l=>({...l,points:l.points.filter(finite).filter((p,i,a)=>i===0||length(p,a[i-1])>.1)})),edges=clean.map(l=>segments(l.points)),parents=clean.map((_,i)=>i),find=i=>{while(parents[i]!==i)i=parents[i];return i;};
  for(let i=0;i<clean.length;i++)for(let j=i+1;j<clean.length;j++)if(overlap(edges[i],edges[j]))parents[find(j)]=find(i);
  const groups=new Map();clean.forEach((l,i)=>{const key=find(i);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);});
  const result=clean.map(l=>({...l,offset:0}));for(const group of groups.values()){group.sort((a,b)=>String(clean[a].id).localeCompare(String(clean[b].id)));group.forEach((index,lane)=>{const delta=(lane-(group.length-1)/2)*spacing;result[index]={...clean[index],offset:delta,points:offset(clean[index].points,delta)};});}return result;
 }
 function clip(points,start=8,end=12){let result=points.map(p=>({...p}));const trim=(arr,metres)=>{while(arr.length>1){const n=length(arr[0],arr[1]);if(n<=metres){metres-=n;arr.shift();}else{const t=metres/n;arr[0]={x:arr[0].x+(arr[1].x-arr[0].x)*t,y:arr[0].y+(arr[1].y-arr[0].y)*t};return arr;}}return [];};result=trim(result,start);return trim(result.reverse(),end).reverse();}
 function prepare(lines){return stack(lines).map(line=>{let points=line.points;if(points.length>1&&(line.axisStart||line.axisEnd)){const first=points[0],last=points.at(-1),lead=Math.min(24,points.reduce((s,p,i,a)=>s+(i?length(a[i-1],p):0),0)/4),unit=v=>{const n=Math.hypot(v.x,v.y)||1;return {x:v.x/n,y:v.y/n};},start=line.axisStart&&unit(line.axisStart),end=line.axisEnd&&unit(line.axisEnd);points=[first,...(start?[{x:first.x+start.x*lead,y:first.y+start.y*lead}]:[]),...points.slice(1,-1).filter(p=>(!start||length(p,first)>lead+2)&&(!end||length(p,last)>lead+2)),...(end?[{x:last.x-end.x*lead,y:last.y-end.y*lead}]:[]),last];}return {...line,points:clip(points,line.feature?.properties?.rear?0:8,line.feature?.properties?.rear?9:12)};});}
 function ink(properties={}){const base=Number.isFinite(properties.lineOpacity)?Math.max(0,Math.min(1,properties.lineOpacity)):.45,alpha=properties.rear?base*Math.max(0,Math.min(1,(properties.fade??.12)/.45)):base,main={color:properties.color,width:1.2,opacity:alpha,dash:properties.dotted?'2 2':null};return properties.outline?[{...main,color:'#102f3c',width:2.2,opacity:alpha*(properties.rear?.6:2/3)},main]:[main];}
 function interpolate(from,to,elapsed,duration=450){const t=Math.max(0,Math.min(1,elapsed/duration)),k=1-(1-t)**3;return {lat:from.lat+(to.lat-from.lat)*k,lon:from.lon+(to.lon-from.lon)*k,progress:k,done:t>=1};}
 function trimFront(coords,p){if(coords.length<2)return [[p.lon,p.lat],...coords];let best=null;for(let i=1;i<coords.length;i++){const a=coords[i-1],b=coords[i],k=Math.cos(p.lat*Math.PI/180),dx=(b[0]-a[0])*k,dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p.lon-a[0])*k*dx+(p.lat-a[1])*dy)/(dx*dx+dy*dy||1))),q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],d=((p.lon-q[0])*k)**2+(p.lat-q[1])**2;if(!best||d<best.d)best={i,q,d};}return [[p.lon,p.lat],best.q,...coords.slice(best.i)];}
 const api={stack,clip,prepare,ink,interpolate,trimFront};if(typeof module!=='undefined')module.exports=api;else root.NauticAISTrails=api;
})(globalThis);
