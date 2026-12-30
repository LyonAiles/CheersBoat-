const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const clean=(v,n)=>typeof v==='string'&&!/[\x00-\x1f\x7f]/.test(v)&&v.length<=n?v.trim():null;
const optional=(v,min,max)=>v===null||finite(v,min,max);
export function validate(data,now=Date.now()){
 if(!data||typeof data!=='object')return null;
 const {action,token}=data;
 if(action==='nearby'){
  if(!finite(data.lat,-85,85)||!finite(data.lon,-180,180))return null;
  // A reader's exact position is unnecessary: coarse grid only.
  const radius=data.radius;
  if(radius!==undefined&&!finite(radius,10,10000))return null;
  return {action,lat:Math.round(data.lat*20)/20,lon:Math.round(data.lon*20)/20,...(radius===undefined?{}:{radius})};
 }
 if(typeof token!=='string'||!(/^[0-9a-f]{64}$/).test(token))return null;
 if(action==='stop')return {action,token};
 if(action!=='publish')return null;
 const b=data.boat||{},name=clean(b.name,48),destination=clean(b.destination,64);
 if(!name||destination===null||!finite(b.lat,-85,85)||!finite(b.lon,-180,180)||!finite(b.accuracy,0,50)||!finite(b.fixTime,now-30000,now+5000)
 ||!optional(b.speed,0,100)||!optional(b.course,0,359.999999)||!optional(b.length,1,100)||!optional(b.beam,.5,30)||!['','navigation','amarrage','mouillage'].includes(b.status))return null;
 // Whitelist all transmitted fields, never keep telephone/account/address details.
 return {action,token,boat:{name,destination,status:b.status,lat:b.lat,lon:b.lon,accuracy:b.accuracy,fixTime:b.fixTime,speed:b.speed,course:b.course,length:b.length,beam:b.beam}};
}
export async function identity(token,cryptoImpl=globalThis.crypto){
 const bytes=await cryptoImpl.subtle.digest('SHA-256',new TextEncoder().encode(token));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
