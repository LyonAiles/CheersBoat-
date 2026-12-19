/* Experimental visual-only water transparency.
 * No pixel readback, duplicate map, position request or new map data.
 * Paint mapped water polygons in a reserved blue, then alter exactly that
 * RGB in the composited map canvas. Nautic DOM overlays remain untouched.
 */
(function(root){
 const RGB=[139,187,233],KEY='#8bbbe9',SETTING='nautic-map-water-only',NS='http://www.w3.org/2000/svg';
 const tableFor=value=>Array.from({length:256},(_,i)=>Math.abs(i-value)<=1?'1':'0').join(' ');
 const isWater=l=>l?.type==='fill'&&!l.paint?.['fill-pattern']&&(l['source-layer']==='water'||(!l['source-layer']&&/^water(?:$|[_-])/i.test(l.id||'')))&&!/^nautic[-_]/i.test(l.id||'');
 const alphaValues=opacity=>{const t=1-Math.max(0,Math.min(1,Number(opacity)));return '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  '+[t,t,t,0,-2*t].join(' ');};
 if(typeof module!=='undefined'){module.exports={RGB,KEY,tableFor,isWater,alphaValues};return;}
 const doc=root.document;if(!doc)return;
 let attached=null,host=null,saved=[],matrix=null,opacity=.45,applied=false,previousAlpha=null,changing=false;
 const support=()=>!root.CSS?.supports||root.CSS.supports('filter','url(#nauticWaterColorKey)');
 function makeFilter(){
  if(matrix)return;
  const make=(tag,attrs,parent)=>{const el=doc.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,String(v));parent?.append(el);return el;};
  const svg=make('svg',{width:0,height:0,'aria-hidden':'true'},doc.body);Object.assign(svg.style,{position:'absolute',width:'0',height:'0',pointerEvents:'none'});
  const defs=make('defs',{},svg),filter=make('filter',{id:'nauticWaterColorKey',x:'0%',y:'0%',width:'100%',height:'100%','color-interpolation-filters':'sRGB'},defs);
  const transfer=make('feComponentTransfer',{in:'SourceGraphic',result:'keyChannels'},filter);
  ['R','G','B'].forEach((channel,i)=>make('feFunc'+channel,{type:'discrete',tableValues:tableFor(RGB[i])},transfer));
  matrix=make('feColorMatrix',{in:'keyChannels',type:'matrix',values:alphaValues(opacity),result:'waterMask'},filter);
  make('feComposite',{in:'SourceGraphic',in2:'waterMask',operator:'out'},filter);
 }
 function restore(){
  changing=true;host?.classList.remove('nautic-water-only');applied=false;
  for(const item of saved){try{if(attached?.getLayer(item.id)){attached.setPaintProperty(item.id,'fill-color',item.color??null);attached.setPaintProperty(item.id,'fill-opacity',item.opacity??null);}}catch(_){}}
  saved=[];changing=false;
 }
 function apply(){
  if(changing||applied||!attached||!host||root.localStorage.getItem(SETTING)!=='true'||!support())return false;
  const layers=(attached.getStyle()?.layers||[]).filter(isWater);if(!layers.length)return false;
  changing=true;
  try{
   makeFilter();const v=parseFloat(root.getComputedStyle(doc.documentElement).getPropertyValue('--nautic-chart-opacity'));if(Number.isFinite(v))opacity=v;matrix.setAttribute('values',alphaValues(opacity));previousAlpha=opacity;
   for(const l of layers){saved.push({id:l.id,color:l.paint?.['fill-color'],opacity:l.paint?.['fill-opacity']});attached.setPaintProperty(l.id,'fill-color',KEY);attached.setPaintProperty(l.id,'fill-opacity',1);}
   host.classList.add('nautic-water-only');applied=true;return true;
  }catch(_){restore();return false;}finally{changing=false;}
 }
 root.nauticWaterOnly={
  attach(map,mapHost){if(attached===map)return apply();restore();attached=map;host=mapHost;return apply();},
  detach(map){if(attached!==map)return;restore();attached=null;host=null;},
  setEnabled(on){root.localStorage.setItem(SETTING,String(on===true));if(on!==true){restore();return false;}return apply();},
  update(value){if(!Number.isFinite(value))return;opacity=Math.max(0,Math.min(1,value));if(!applied||!matrix||previousAlpha!==null&&Math.abs(opacity-previousAlpha)<.006)return;matrix.setAttribute('values',alphaValues(opacity));previousAlpha=opacity;},
  active:()=>applied
 };
})(typeof window!=='undefined'?window:globalThis);
