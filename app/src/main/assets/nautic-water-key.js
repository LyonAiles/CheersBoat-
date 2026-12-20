/* Experimental chart-only transparency. Reserved RGB masks on the existing
 * MapLibre canvas: no extra map, tile requests, pixel readback or DOM overlays. */
(function(root){
 const RGB=[139,187,233],KEY='#8bbbe9',SETTING='nautic-map-water-transparency',LEGACY='nautic-map-water-only',NS='http://www.w3.org/2000/svg';
 const groups={water:{rgb:RGB,key:KEY,setting:SETTING},green:{rgb:[197,220,174],key:'#c5dcae',setting:'nautic-map-green-transparency'},light:{rgb:[246,241,225],key:'#f6f1e1',setting:'nautic-map-light-transparency'}};
 const tableFor=value=>Array.from({length:256},(_,i)=>Math.abs(i-value)<=1?'1':'0').join(' ');
 const isWater=l=>l?.type==='fill'&&!l.paint?.['fill-pattern']&&(l['source-layer']==='water'||(!l['source-layer']&&/^water(?:$|[_-])/i.test(l.id||'')))&&!/^nautic[-_]/i.test(l.id||'');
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
  if(!l||/^nautic[-_]/i.test(l.id||''))return null;
  const background=l.type==='background',land=l.type==='fill'&&['landcover','landuse','park'].includes(l['source-layer']);
  if(!background&&!land||l.paint?.[background?'background-pattern':'fill-pattern'])return null;
  const c=parseColor(l.paint?.[background?'background-color':'fill-color']);if(!c)return null;
  const [r,g,b]=c;
  if(!background&&g>=r+3&&g>=b+4&&g>=80)return 'green';
  if(Math.min(r,g,b)>=182&&Math.max(r,g,b)-Math.min(r,g,b)<=65&&b<=Math.max(r,g)+3)return 'light';
  return null;
 }
 if(typeof module!=='undefined'){module.exports={RGB,KEY,groups,tableFor,isWater,alphaValues,groupFor,parseColor};return;}
 const doc=root.document;if(!doc)return;
 const clampPercent=value=>Math.max(0,Math.min(100,Math.round(Number(value)||0)));
 const getTransparency=(kind='water')=>{if(!groups[kind])return 0;const v=root.localStorage.getItem(groups[kind].setting);return v===null?(kind==='water'&&root.localStorage.getItem(LEGACY)==='true'?50:0):clampPercent(v);};
 let attached=null,host=null,saved=[],filter=null,matrices={},changing=false;
 const support=()=>!root.CSS?.supports||root.CSS.supports('filter','url(#nauticWaterColorKey)');
 function make(tag,attrs,parent){const el=doc.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,String(v));parent?.append(el);return el;}
 function makeFilter(){
  if(!filter){const svg=make('svg',{width:0,height:0,'aria-hidden':'true'},doc.body);Object.assign(svg.style,{position:'absolute',width:'0',height:'0',pointerEvents:'none'});
   filter=make('filter',{id:'nauticWaterColorKey',x:'0%',y:'0%',width:'100%',height:'100%','color-interpolation-filters':'sRGB'},make('defs',{},svg));}
  filter.replaceChildren();matrices={};let input='SourceGraphic';
  for(const [kind,g]of Object.entries(groups)){
   if(!saved.some(s=>s.kind===kind))continue;
   const transfer=make('feComponentTransfer',{in:'SourceGraphic',result:kind+'Channels'},filter);
   ['R','G','B'].forEach((channel,i)=>make('feFunc'+channel,{type:'discrete',tableValues:tableFor(g.rgb[i])},transfer));
   matrices[kind]=make('feColorMatrix',{in:kind+'Channels',type:'matrix',values:alphaValues(1-getTransparency(kind)/100),result:kind+'Mask'},filter);
   make('feComposite',{in:input,in2:kind+'Mask',operator:'out',result:kind+'Remainder'},filter);input=kind+'Remainder';
  }
  host?.classList.toggle('nautic-water-only',saved.length>0);
 }
 function restore(kind){
  const keep=[];for(const item of saved){if(kind&&item.kind!==kind){keep.push(item);continue;}try{if(attached?.getLayer(item.id)){attached.setPaintProperty(item.id,item.colorProp,item.color??null);attached.setPaintProperty(item.id,item.opacityProp,item.opacity??null);}}catch(_){}}
  saved=keep;makeFilter();
 }
 function apply(kind){
  if(changing||!attached||!host||!support())return false;
  const kinds=kind?[kind]:Object.keys(groups);
  changing=true;
  try{
   for(const k of kinds){
    if(!getTransparency(k)||saved.some(s=>s.kind===k))continue;
    for(const l of (attached.getStyle()?.layers||[]).filter(l=>groupFor(l)===k)){
     const colorProp=l.type==='background'?'background-color':'fill-color',opacityProp=l.type==='background'?'background-opacity':'fill-opacity';
     saved.push({kind:k,id:l.id,colorProp,opacityProp,color:l.paint?.[colorProp],opacity:l.paint?.[opacityProp]});
     attached.setPaintProperty(l.id,colorProp,groups[k].key);attached.setPaintProperty(l.id,opacityProp,1);
    }
   }
   if(saved.length)makeFilter();return kind?saved.some(s=>s.kind===kind):saved.length>0;
  }catch(_){restore();return false;}finally{changing=false;}
 }
 root.nauticWaterOnly={
  attach(map,mapHost){if(attached===map)return apply();if(saved.length)restore();attached=map;host=mapHost;return apply();},
  detach(map){if(attached!==map)return;if(saved.length)restore();attached=null;host=null;},
  getTransparency,
  setTransparency(value,kind='water'){if(!groups[kind])return false;const percent=clampPercent(value);root.localStorage.setItem(groups[kind].setting,String(percent));if(!percent){if(saved.some(s=>s.kind===kind))restore(kind);return false;}if(!matrices[kind])return apply(kind);matrices[kind].setAttribute('values',alphaValues(1-percent/100));return true;},
  active:()=>saved.length>0
 };
})(typeof window!=='undefined'?window:globalThis);
