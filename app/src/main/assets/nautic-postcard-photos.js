/* Local photo-to-route index. Real camera metadata and simulated samples never mix. */
(function(root){
 'use strict';
 const key='nautic-postcard-photos-v1',native=()=>root.NauticAndroid;
 const validName=name=>/^CheersBoat-\d+-(?:fixe|mobile)\.jpg$/.test(name);
 const goodFix=(p,t)=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Number.isFinite(p.acc)&&p.acc>=0&&p.acc<=50&&Number.isFinite(p.t)&&p.t<=t&&t-p.t<=15000;
 let fixes=[];
 function read(){try{const rows=JSON.parse(native()?.readSetting?.(key)||root.localStorage?.getItem(key)||'[]');return Array.isArray(rows)?rows.filter(row=>validName(row?.file)):[];}catch(_){return [];}}
 function write(rows){try{const s=JSON.stringify(rows);if(native()?.writeSetting)return native().writeSetting(key,s);root.localStorage.setItem(key,s);return true;}catch(_){return false;}}
 function remember(p){
  if(!goodFix(p,p?.t))return;
  const context=root.nauticSounderRouteContext?.();
  const pk=root.nauticSounderPk?.(p);
  fixes.push({lat:p.lat,lon:p.lon,acc:p.acc,t:p.t,pk:Number.isFinite(pk)?pk:null,routeId:context?.id||null,offset:Number.isFinite(context?.offset)?context.offset:null});
  fixes=fixes.filter(x=>p.t-x.t<=60000).slice(-80);
 }
 function record(file,t){
  if(!validName(file)||!Number.isFinite(t))return false;
  const fix=fixes.filter(p=>goodFix(p,t)).sort((a,b)=>b.t-a.t)[0];
  const rows=read();if(rows.some(r=>r.file===file))return true;
  const cached=fix&&fix.pk==null?root.nauticPostcardPkAt?.(fix):null;
  const row={file,t,gps:fix?{lat:fix.lat,lon:fix.lon,acc:fix.acc,t:fix.t}:null,pk:fix?.pk??(Number.isFinite(cached)?cached:null),routeId:fix?.routeId??null,offset:fix?.offset??null};
  // Keep the index bounded; the actual camera file stays in the camera gallery.
  return write([...rows,row].slice(-1500));
 }
 function realFor(route,rows=read()){
  if(route.item.demo)return [];
  return rows.flatMap(row=>{
   if(!row.gps||row.routeId&&row.routeId!==route.item.id)return [];
   const hit=root.NauticTrip?.locate(route.points,row.gps);
   if(!hit||hit.distance>Math.min(100,Math.max(35,row.gps.acc*2)))return [];
   return [{...row,d:hit.offset,simulated:false}];
  }).sort((a,b)=>a.d-b.d);
 }
 function randomFor(route,rng=Math.random,count=4){
  const pictures=['bateau.jpg','mon-bateau/img/rencontre-au-port.jpg'];
  return Array.from({length:count},(_,i)=>{
   const d=route.total*(i+.22+.56*rng())/count;
   const p=route.at(d),actual=root.nauticPostcardPkAt?.(p);
   return {d,gps:p,pk:Number.isFinite(actual)?actual:d/1000,relative:!Number.isFinite(actual),image:pictures[Math.min(1,Math.floor(rng()*2))],simulated:true};
  });
 }
 function imageFor(photo){if(photo.simulated)return photo.image;try{return native()?.postcardPhotoThumbnail?.(photo.file)||'';}catch(_){return '';}}
 function pkLabel(photo){return Number.isFinite(photo.pk)?(photo.relative?'PK démo ':'PK ≈ ')+photo.pk.toFixed(3).replace('.',','):'PK —';}
 root.addEventListener?.('nauticgpsfix',e=>remember(e.detail));
 root.nauticPostcardPhotoCaptured=raw=>{try{const x=JSON.parse(raw);record(x.file,x.t);}catch(_){}};
 root.NauticPostcardPhotos={remember,record,read,realFor,randomFor,imageFor,pkLabel};
 if(typeof module==='object')module.exports=root.NauticPostcardPhotos;
})(typeof window==='object'?window:globalThis);
