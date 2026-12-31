/* Embedded Natural Earth overview; deliberately not a detailed navigation chart. */
(function(root){
 const sourcePath='offline-world/';
 const palettes={liberty:['#a8cbdc','#e4e6d7','#9ea797','#39546a'],bright:['#a5cfdf','#f3efd9','#aaa695','#405267'],positron:['#bed6df','#e7e8e4','#a3acb0','#435363'],dark:['#122b3b','#243b42','#52646b','#c3d6dc'],fiord:['#142f45','#344b55','#75878c','#d2e3e7']};
 const names={countries:'Pays',countryLabels:'Noms des pays',lakes:'Lacs',rivers:'Fleuves',cities:'Villes'};
 function style(data,palette='liberty'){
  const [water,land,outline,label]=palettes[palette]||palettes.liberty;
  const sources={};
  for(const key of Object.keys(names))sources['local-'+key]={type:'geojson',data:data[key],maxzoom:6,attribution:'Made with Natural Earth · 1:110m'};
  const text=(id,source,minzoom,maxzoom,size)=>({id,type:'symbol',source,minzoom,maxzoom,layout:{'text-field':['get','name'],'text-font':['Noto Sans Regular'],'text-size':size,'text-offset':[0,0.8],'text-anchor':'top'},paint:{'text-color':label,'text-halo-color':land,'text-halo-width':1}});
  return {version:8,name:'CheersBoat – Natural Earth 1:110m',glyphs:'cheersboat-glyph://local/{fontstack}/{range}.pbf',sources,layers:[
   {id:'background',type:'background',paint:{'background-color':water}},
   {id:'local-land',type:'fill',source:'local-countries',paint:{'fill-color':land,'fill-outline-color':outline}},
   {id:'local-lakes',type:'fill',source:'local-lakes',paint:{'fill-color':water}},
   {id:'local-rivers',type:'line',source:'local-rivers',paint:{'line-color':water,'line-width':1.4}},
   {id:'local-city-points',type:'circle',source:'local-cities',minzoom:2,maxzoom:9,paint:{'circle-radius':2.2,'circle-color':label}},
   text('local-country-names','local-countryLabels',1,5,12),
   text('local-city-names','local-cities',3,9,11)
  ]};
 }
 if(typeof module!=='undefined'){module.exports={style};return;}
 let pending=null,registered=false;
 function script(path){return new Promise((resolve,reject)=>{const s=root.document.createElement('script');s.src=sourcePath+path;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('Ressource locale absente'));};root.document.head.append(s);});}
 function prepare(maplibre,palette){
  if(!pending)pending=Promise.all([root.CheersBoatWorldData?null:script('data.js'),root.CheersBoatWorldGlyphs?null:script('glyphs.js')]).catch(error=>{pending=null;throw error;});
  return pending.then(()=>{
   if(!registered){
    maplibre.addProtocol('cheersboat-glyph',async request=>{
     const range=/\/(\d+-\d+)\.pbf$/.exec(request.url)?.[1];
     const encoded=root.CheersBoatWorldGlyphs?.[range];
     // Valid empty protobuf for unsupported Unicode ranges; no remote fallback.
     return {data:encoded?Uint8Array.from(root.atob(encoded),c=>c.charCodeAt(0)).buffer:new ArrayBuffer(0)};
    });registered=true;
   }
   return style(root.CheersBoatWorldData,palette);
  });
 }
 root.NauticOfflineMap={prepare};
})(globalThis);
