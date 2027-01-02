/* Experimental chart-only transparency. Reserved RGB masks on the existing
 * MapLibre canvas: no extra map, tile requests, pixel readback or DOM overlays. */
(function(root){
 const RGB=[139,187,233],KEY='#8bbbe9',SETTING='nautic-map-water-transparency',LEGACY='nautic-map-water-only',NS='http://www.w3.org/2000/svg';
 const groups={water:{rgb:RGB,key:KEY,setting:SETTING},green:{rgb:[197,220,174],key:'#c5dcae',setting:'nautic-map-green-transparency'},light:{rgb:[246,241,225],key:'#f6f1e1',setting:'nautic-map-light-transparency'}};
 const tableFor=(value,tolerance=1)=>Array.from({length:256},(_,i)=>Math.abs(i-value)<=tolerance?'1':'0').join(' ');
 const shadedGroup=(rgb,alpha)=>rgb.map((v,i)=>Math.round(v*(1-alpha)+[6,21,44][i]*alpha));
 const shadedWater=alpha=>shadedGroup(RGB,alpha);
 function isWater(l){
  if(!l)return false;
  // Explicit local ocean/lake/river geometry is water even on a world overlay.
  if(l.metadata?.['nautic:water']===true)return ['background','fill','line'].includes(l.type);
  if(/^nautic[-_]/i.test(l.id||''))return false;
  const source=l['source-layer'],id=l.id||'';
  return l.type==='fill'&&(source==='water'||!source&&/^water(?:$|[_-])/i.test(id))||
   l.type==='line'&&(source==='waterway'||source==='water'||!source&&/^water(?:way)?(?:$|[_-])/i.test(id));
 }
 const alphaValues=opacity=>{const t=1-Math.max(0,Math.min(1,Number(opacity)));return '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  '+[t,t,t,0,-2*t].join(' ');};
 function parseColor(value){
  if(typeof value!=='string')return null;
  let m=value.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if(m){let h=m[1];if(h.length===3)h=[...h].map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));}
  m=value.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*[\d.]+)?\s*\)$/i);
  if(m)return m.slice(1,4).map(Number);
  m=value.match(/^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%(?:\s*,\s*[\d.]+)?\s*\)$/i);
  if(m){const h=(+m[1]%360)/30,s=+m[2]/100,l=+m[3]/100,a=s*Math.min(l,1-l);return [0,8,4].map(n=>{const k=(n+h)%12;return 255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)));});}
  return null;
 }
 function groupFor(l){
  if(isWater(l))return 'water';
  if(!l)return null;
  if(l.metadata?.['nautic:light']===true&&l.type==='fill')return 'light';
  if(/^nautic[-_]/i.test(l.id||''))return null;
  const background=l.type==='background',land=l.type==='fill'&&['landcover','landuse','park'].includes(l['source-layer']);
  if(!background&&!land||l.paint?.[background?'background-pattern':'fill-pattern'])return null;
  // Semantic land classes survive daytime, dark palettes and imagery. Never
  // classify the colour of roads, hulls, labels or arbitrary photo pixels.
  const semantic=(l.id+' '+(l['source-layer']||'')+' '+JSON.stringify(l.filter||[])).toLowerCase();
  if(land&&/forest|wood|grass|meadow|park|garden|scrub|heath|orchard|vineyard|farmland|vegetation|wetland/.test(semantic))return 'green';
  if(background||land&&/residential|industrial|commercial|retail|urban|sand|bare[_ -]?rock|quarry|cemetery/.test(semantic))return 'light';
  const c=parseColor(l.paint?.[background?'background-color':'fill-color']);if(!c)return null;
  const [r,g,b]=c;
  if(!background&&g>=r+3&&g>=b+4&&g>=80)return 'green';
  if(Math.min(r,g,b)>=182&&Math.max(r,g,b)-Math.min(r,g,b)<=65&&b<=Math.max(r,g)+3)return 'light';
  return null;
 }
 // Style colour outputs, not expression operands (e.g. a match category).
 function mapColors(value,visit){
  if(typeof value==='string')return visit(value);
  if(value&&typeof value==='object'&&!Array.isArray(value)&&Array.isArray(value.stops))return {...value,stops:value.stops.map(([stop,color])=>[stop,mapColors(color,visit)]),...(value.default!==undefined?{default:mapColors(value.default,visit)}:{})};
  if(!Array.isArray(value))return value;
  const op=value[0],out=value.slice();let slots=[];
  if(op==='interpolate'||op==='interpolate-hcl'||op==='interpolate-lab')for(let i=4;i<out.length;i+=2)slots.push(i);
  else if(op==='step'){slots=[2];for(let i=4;i<out.length;i+=2)slots.push(i);}
  else if(op==='match'){for(let i=3;i<out.length-1;i+=2)slots.push(i);slots.push(out.length-1);}
  else if(op==='case'){for(let i=2;i<out.length-1;i+=2)slots.push(i);slots.push(out.length-1);}
  else if(op==='coalesce')slots=out.slice(1).map((_,i)=>i+1);
  else if(op==='literal'&&typeof out[1]==='string')slots=[1];
  else if(op==='to-color')slots=out.slice(1).map((_,i)=>i+1);
  else if(op==='let')slots=[out.length-1];
  else if((op==='rgba'&&out.length===5||op==='rgb'&&out.length===4)&&out.slice(1).every(Number.isFinite)){const raw=op+'('+out.slice(1).join(',')+')',next=visit(raw);return next===raw?value:next;}
  for(const i of slots)out[i]=mapColors(out[i],visit);
  return out;
 }
 function colorInfo(raw){
  if(typeof raw!=='string')return null;
  let value=raw.trim().toLowerCase(),alpha=1;
  const h=value.match(/^#([0-9a-f]{4}|[0-9a-f]{8})$/);
  if(h){let v=h[1];if(v.length===4)v=[...v].map(c=>c+c).join('');alpha=parseInt(v.slice(6),16)/255;value='#'+v.slice(0,6);}
  const a=value.match(/^(?:rgba|hsla)\(.+,\s*([\d.]+)\s*\)$/);if(a)alpha=Number(a[1]);
  let rgb=parseColor(value);
  if(!rgb&&typeof document!=='undefined'&&root.CSS?.supports?.('color',value)&&!['transparent','currentcolor'].includes(value)){
   try{const ctx=document.createElement('canvas').getContext('2d');ctx.fillStyle='#010203';ctx.fillStyle=value;rgb=parseColor(ctx.fillStyle);}catch(_){}
  }
  if(!rgb||alpha<=0||!rgb.every(Number.isFinite))return null;
  rgb=rgb.map(v=>Math.max(0,Math.min(255,Math.round(v))));
  return {rgb,alpha,key:'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('')};
 }
 const colorProperties=l=>Object.keys(l.paint||{}).filter(k=>/(?:-color|-gradient)$/.test(k));
 function paletteEntries(layers){
  const entries=new Map();
  for(const l of layers||[]){if(/^nautic[-_]/i.test(l.id||''))continue;
   for(const prop of colorProperties(l))mapColors(l.paint[prop],raw=>{const c=colorInfo(raw);if(c){if(!entries.has(c.key))entries.set(c.key,{key:c.key,rgb:c.rgb,layers:new Set()});entries.get(c.key).layers.add(l.id);}return raw;});
  }
  return [...entries.values()].map(c=>({...c,layers:c.layers.size})).sort((a,b)=>a.key.localeCompare(b.key));
 }
 function applyColors(value,percentages){return mapColors(value,raw=>{const c=colorInfo(raw),percent=c&&Number(percentages[c.key]);return percent>0?'rgba('+c.rgb.join(',')+','+Math.max(0,c.alpha*(1-percent/100)).toFixed(5)+')':raw;});}
 if(typeof module!=='undefined'){module.exports={RGB,KEY,groups,tableFor,isWater,alphaValues,groupFor,parseColor,mapColors,colorInfo,paletteEntries,applyColors,shadedWater};return;}
 const doc=root.document;if(!doc)return;
 const clampPercent=value=>Math.max(0,Math.min(100,Math.round(Number(value)||0)));
 const getTransparency=(kind='water')=>{if(!groups[kind])return 0;const v=root.localStorage.getItem(groups[kind].setting);return v===null?(kind==='water'?(root.localStorage.getItem(LEGACY)==='true'?50:60):0):clampPercent(v);};
 let attached=null,host=null,saved=[],filter=null,matrices={},changing=false,solarAlpha=0,shadowMatrices={},shadowChannels={},overview=false;
 let paletteId=null,originalLayers=[],colorRows=[],customLayers=new Set(),customApplied=new Map(),imageMode=false,satelliteMode=false,waterWasActive=false;
 const satelliteLayer=l=>['nautic-satellite','nautic-satellite-ign'].includes(l.id);
 const imageLayer=l=>l.id==='nautic-raster-chart'||satelliteLayer(l);
 const storageKey=id=>'nautic-map-palette-colors-'+id;
 function defaults(id){return id==='dark'?{'#0c0c0c':30}:{};}
 function values(id=paletteId){try{return {...defaults(id),...(JSON.parse(root.localStorage.getItem(storageKey(id))||'{}')||{})};}catch(_){return defaults(id);}}
 function restoreCustom(){for(const item of customApplied.values()){try{if(attached?.getLayer(item.id))attached.setPaintProperty(item.id,item.prop,item.original);}catch(_){}}customApplied.clear();customLayers.clear();}
 function repaintColors(){
  if(!attached||overview||imageMode)return;
  const v=values();customLayers.clear();
  for(const layer of originalLayers){if(/^nautic[-_]/i.test(layer.id))continue;
   for(const prop of colorProperties(layer)){
    const original=layer.paint[prop],next=applyColors(original,v),key=layer.id+'|'+prop,prior=customApplied.get(key);
    if(JSON.stringify(original)===JSON.stringify(next)){
     if(prior){try{attached.setPaintProperty(layer.id,prop,original);}catch(_){}customApplied.delete(key);}continue;
    }
    try{if(!prior||JSON.stringify(prior.next)!==JSON.stringify(next)){attached.setPaintProperty(layer.id,prop,next);customApplied.set(key,{id:layer.id,prop,original,next});}customLayers.add(layer.id);}catch(_){}
   }
  }
 }
 function updatePalette(){if(saved.length)restore();repaintColors();apply();}
 function notifyPalette(){root.dispatchEvent?.(new root.Event('nautic-palette-colors-change'));}
 const support=()=>!root.CSS?.supports||root.CSS.supports('filter','url(#nauticWaterColorKey)');
 function make(tag,attrs,parent){const el=doc.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,String(v));parent?.append(el);return el;}
 function makeFilter(){
  if(!filter){const svg=make('svg',{width:0,height:0,'aria-hidden':'true'},doc.body);Object.assign(svg.style,{position:'absolute',width:'0',height:'0',pointerEvents:'none'});
   filter=make('filter',{id:'nauticWaterColorKey',x:'0%',y:'0%',width:'100%',height:'100%','color-interpolation-filters':'sRGB'},make('defs',{},svg));}
  filter.replaceChildren();matrices={};shadowMatrices={};shadowChannels={};let input='SourceGraphic';
  for(const [kind,g]of Object.entries(groups)){
   if(!saved.some(s=>s.kind===kind))continue;
   const transfer=make('feComponentTransfer',{in:'SourceGraphic',result:kind+'Channels'},filter);
   ['R','G','B'].forEach((channel,i)=>make('feFunc'+channel,{type:'discrete',tableValues:tableFor(g.rgb[i])},transfer));
   matrices[kind]=make('feColorMatrix',{in:kind+'Channels',type:'matrix',values:alphaValues(1-getTransparency(kind)/100),result:kind+'Mask'},filter);
   make('feComposite',{in:input,in2:kind+'Mask',operator:'out',result:kind+'Remainder'},filter);input=kind+'Remainder';
  }
  // The globe's night veil is composited on the canvas before the colour key.
  // Match that reserved shade too, without selecting ordinary dark land.
  if(solarAlpha>.015)for(const [kind,g]of Object.entries(groups)){
   if(!saved.some(s=>s.kind===kind))continue;
   const transfer=make('feComponentTransfer',{in:'SourceGraphic',result:kind+'NightChannels'},filter);
   shadowChannels[kind]=['R','G','B'].map((channel,i)=>make('feFunc'+channel,{type:'discrete',tableValues:tableFor(shadedGroup(g.rgb,solarAlpha)[i],3)},transfer));
   shadowMatrices[kind]=make('feColorMatrix',{in:kind+'NightChannels',type:'matrix',values:alphaValues(1-getTransparency(kind)/100),result:kind+'NightMask'},filter);
   make('feComposite',{in:input,in2:kind+'NightMask',operator:'out',result:kind+'NightRemainder'},filter);input=kind+'NightRemainder';
  }
  host?.classList.toggle('nautic-water-only',saved.length>0);
  const waterActive=saved.some(s=>s.kind==='water');
  if(waterActive!==waterWasActive){waterWasActive=waterActive;root.dispatchEvent?.(new root.Event('nautic-water-transparency-change'));}
 }
 function restore(kind){
  const keep=[];for(const item of saved){if(kind&&item.kind!==kind){keep.push(item);continue;}try{if(attached?.getLayer(item.id)){if(item.maskLayer){attached.removeLayer(item.id);continue;}attached.setPaintProperty(item.id,item.colorProp,item.color??null);attached.setPaintProperty(item.id,item.opacityProp,item.opacity??null);for(const [prop,value] of item.extras||[])attached.setPaintProperty(item.id,prop,value??null);}}catch(_){}}
  saved=keep;makeFilter();
 }
 function apply(kind){
  if(changing||!attached||!host||overview||!support())return false;
  const kinds=kind?[kind]:Object.keys(groups);
  changing=true;
  try{
   for(const k of kinds){
    // The survey photograph already shows vegetation. An artificial green
    // colour key over it obscures the actual shore, even at partial opacity.
    // Keep the user's stored vector/raster-chart preference for other views.
    if(satelliteMode&&k==='green')continue;
    if(!getTransparency(k)||saved.some(s=>s.kind===k))continue;
    const layers=attached.getStyle()?.layers||[],rasterIndex=imageMode?layers.reduce((last,l,i)=>imageLayer(l)?i:last,-1):-1;
    const priority={light:0,green:1,water:2},maskPrefix='nautic-'+k+'-image-mask-';
    const afterImage=rasterIndex>=0?layers.slice(rasterIndex+1):[];
    const anchor=afterImage.find(l=>{const match=l.id.match(/^nautic-(light|green|water)-image-mask-/);return !match||priority[match[1]]>priority[k];})?.id;
    for(const l of layers.filter(l=>(k==='water'||!customLayers.has(l.id))&&groupFor(l)===k)){
     // Raster imagery provides no water class. Reuse the underlying vector
     // geometries, over the image but below seamarks and navigation labels.
     // No extra tile source, colour guessing or photographic land masking.
     if(imageMode&&(l.type==='background'||!l.source||l.id.startsWith('nautic-world-')||l.layout?.visibility==='none'))continue;
     if(imageMode&&layers.indexOf(l)<rasterIndex){
      const clone=JSON.parse(JSON.stringify(l));clone.id=maskPrefix+l.id;
      delete clone.metadata;
      clone.paint={...clone.paint,[l.type+'-color']:groups[k].key,[l.type+'-opacity']:1};
      delete clone.paint[l.type+'-pattern'];delete clone.paint['line-gradient'];
      if(l.type==='fill')clone.paint['fill-outline-color']=groups[k].key;
      attached.addLayer(clone,anchor);saved.push({kind:k,id:clone.id,maskLayer:true});continue;
     }
     const colorProp=l.type+'-color',opacityProp=l.type+'-opacity',extras=[];
     if(k==='water'){for(const prop of [l.type+'-pattern',l.type==='fill'?'fill-outline-color':'line-gradient'])if(l.paint?.[prop]!==undefined)extras.push([prop,l.paint[prop]]);}
     saved.push({kind:k,id:l.id,colorProp,opacityProp,color:l.paint?.[colorProp],opacity:l.paint?.[opacityProp],extras});
     for(const [prop] of extras)attached.setPaintProperty(l.id,prop,prop==='fill-outline-color'?groups[k].key:null);
     attached.setPaintProperty(l.id,colorProp,groups[k].key);attached.setPaintProperty(l.id,opacityProp,l.id.startsWith('nautic-world-')?(l.paint?.[opacityProp]??1):1);
    }
   }
   if(saved.length)makeFilter();return kind?saved.some(s=>s.kind===kind):saved.length>0;
  }catch(_){restore();return false;}finally{changing=false;}
 }
 root.nauticWaterOnly={
  attach(map,mapHost,id='liberty',world=false){if(attached===map)return apply();solarAlpha=0;if(saved.length)restore();restoreCustom();attached=map;host=mapHost;paletteId=id;overview=world===true;originalLayers=JSON.parse(JSON.stringify(map.getStyle()?.layers||[]));imageMode=originalLayers.some(imageLayer);satelliteMode=originalLayers.some(satelliteLayer);colorRows=imageMode?[]:paletteEntries(originalLayers);repaintColors();const result=apply();notifyPalette();return result;},
  detach(map){if(attached!==map)return;if(saved.length)restore();restoreCustom();attached=null;host=null;paletteId=null;overview=false;imageMode=false;satelliteMode=false;originalLayers=[];colorRows=[];notifyPalette();},
  paletteColors(id){return id===paletteId?colorRows.map(c=>({...c,percent:clampPercent(values(id)[c.key])})):[];},
  setColorTransparency(id,key,value){if(id!==paletteId||!colorRows.some(c=>c.key===key))return false;const v=values(id),percent=clampPercent(value);if(percent||Object.prototype.hasOwnProperty.call(defaults(id),key))v[key]=percent;else delete v[key];root.localStorage.setItem(storageKey(id),JSON.stringify(v));updatePalette();return true;},
  resetColors(id){if(id!==paletteId)return false;root.localStorage.removeItem(storageKey(id));updatePalette();notifyPalette();return true;},
  getTransparency,
  waterActive:()=>saved.some(s=>s.kind==='water'),
  // A palette update to the local globe must update the original colour,
  // never overwrite the reserved water key while the slider is active.
  updateWaterPaint(map,id,prop,value){
   if(map!==attached)return false;
   const layer=originalLayers.find(l=>l.id===id);if(!groupFor(layer)||prop!==layer.type+'-color')return false;
   layer.paint[prop]=value;
   const entry=saved.find(item=>item.id===id&&item.colorProp===prop);
   if(!entry)return false;entry.color=value;return true;
  },
  // Retain an explicit isolation control for tests; normal camera movement
  // never invokes it, so the common water slider remains active.
  setOverview(value){value=!!value;if(!attached||overview===value)return;overview=value;if(value){if(saved.length)restore();restoreCustom();}else{repaintColors();apply();}},
  setSolarShadow(alpha){const next=Math.round(Math.max(0,Math.min(.9,Number(alpha)||0))*100)/100;if(next===solarAlpha)return;const had=solarAlpha>.015;solarAlpha=next;if(!saved.length)return;if(had!==(next>.015)){makeFilter();return;}for(const [kind,channels]of Object.entries(shadowChannels))channels.forEach((el,i)=>el.setAttribute('tableValues',tableFor(shadedGroup(groups[kind].rgb,next)[i],3)));},
  setTransparency(value,kind='water'){if(!groups[kind])return false;const percent=clampPercent(value);root.localStorage.setItem(groups[kind].setting,String(percent));if(!percent){if(saved.some(s=>s.kind===kind))restore(kind);return false;}if(!matrices[kind])return apply(kind);matrices[kind].setAttribute('values',alphaValues(1-percent/100));shadowMatrices[kind]?.setAttribute('values',alphaValues(1-percent/100));return true;},
  isOverview:()=>attached?overview:null,
  active:()=>saved.length>0
 };
})(typeof window!=='undefined'?window:globalThis);
