/* Formatting only: storage, routing, sensors and thresholds retain SI units. */
(function(root){
 const english=()=>root.NauticCatalog?.language()==='en';
 const factors={km:1/1.609344,m:1/0.3048,'km/h':1/1.609344,mm:1/25.4,L:1/4.54609,'L/h':1/4.54609};
 const labels={km:'mi',m:'ft','km/h':'mph',mm:'in',L:'imp gal','L/h':'imp gal/h','°C':'°F'};
 const value=(n,unit,en=english())=>en?(unit==='°C'?n*9/5+32:n*(factors[unit]||1)):n;
 const unit=(u,en=english())=>en?(labels[u]||u):u;
 const format=(n,u,d=1,en=english())=>Number.isFinite(n)?value(n,u,en).toFixed(d)+' '+unit(u,en):'—';
 const distance=(m,en=english())=>!Number.isFinite(m)?'—':en?(Math.abs(m)>=1609.344?format(m/1000,'km',1,true):format(m,'m',0,true)):(Math.abs(m)>=1000?(m/1000).toLocaleString('fr-FR',{maximumFractionDigits:1})+' km':Math.round(m)+' m');
 function text(s,en=english()){
  if(!en||typeof s!=='string')return s;
  // Paired dimensions first; numbers with suffixes only, never raw IDs.
  const n='[+-]?\\d+(?:[.,]\\d+)?',num=t=>Number(t.replace(',','.'));
  s=s.replace(new RegExp('('+n+')\\s*×\\s*(≥\\s*)?('+n+')\\s*m(?![a-z/])','g'),(_,a,ge,b)=>value(num(a),'m',true).toFixed(1)+' × '+(ge||'')+value(num(b),'m',true).toFixed(1)+' ft');
  return s.replace(new RegExp('('+n+')\\s*(km/h|L/h|°C|km|mm|m|L)(?![a-zA-Z/])','g'),(all,v,u)=>format(num(v),u,u==='°C'?0:u==='mm'?2:1,true));
 }
 const api={english,value,unit,format,distance,text};if(typeof module!=='undefined')module.exports=api;else root.NauticUnits=api;
})(globalThis);
