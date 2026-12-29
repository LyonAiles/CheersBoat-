/* Explicit allowlist: no contacts, addresses, tokens, GPS, device IDs,
   alarm thresholds, navigation safety settings, notes or histories. */
(function(root){
 const enums={theme:['nautic','day','night','contrast','custom'],background:['gradient','seabed','flat','clear'],buttons:['rounded','square','round','outline'],layout:['navigation','manoeuvres','custom']};
 const ranges={dashboardTransparency:[0,80],buttonGap:[0,24],centralHeight:[0,100],scale:[80,130]};
 const colors=['accent','panel'];
 function clean(data){
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('format');
  const out={};
  for(const [k,v] of Object.entries(enums))if(Object.hasOwn(data,k)){if(!v.includes(data[k]))throw Error(k);out[k]=data[k];}
  for(const [k,[a,b]] of Object.entries(ranges))if(Object.hasOwn(data,k)){if(!Number.isFinite(data[k])||data[k]<a||data[k]>b)throw Error(k);out[k]=data[k];}
  for(const k of colors)if(Object.hasOwn(data,k)){if(typeof data[k]!=='string'||!/^#[0-9a-f]{6}$/i.test(data[k]))throw Error(k);out[k]=data[k];}
  return out;
 }
 function make(appearance,language){return JSON.stringify({format:'cheersboat-appearance',version:1,appearance:clean(appearance),language:['fr','en','nl','it','es','de'].includes(language)?language:'fr'},null,2);}
 function read(raw){if(typeof raw!=='string'||raw.length>10000)throw Error('size');const p=JSON.parse(raw);if(p?.format!=='cheersboat-appearance'||p.version!==1)throw Error('version');const appearance=clean(p.appearance);if(!Object.keys(appearance).length)throw Error('empty');return {appearance,language:['fr','en','nl','it','es','de'].includes(p.language)?p.language:null};}
 const api={make,read};root.NauticPortability=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
