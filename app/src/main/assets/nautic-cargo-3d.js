/* Nautic: local multi-family GLB rendering for MapLibre GL JS 5 (Mercator).
 * The existing AIS symbols remain the fallback and retain all click handlers.
 * No GLB/network dependency; only the fixed bundled asset is exposed by Android.
 */
(function(root){
 'use strict';
 const ID='nautic-ais-cargo-3d',MAX_MODELS=12,MIN_BUDGET=45000,MAX_BUDGET=240000,INITIAL_BUDGET=120000;
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 // Nominal length/beam in metres, actual geometry count for both levels.
 const MODELS={
  cargo:{length:85,beam:9.5,high:'cargo_fluvial',low:'cargo_lod',highCost:7480,lowCost:296,range:[15,500,2.5,80]},
  passager:{length:38,beam:7.8,high:'passager',low:'passager_lod',highCost:1424,lowCost:320,range:[4,400,1.5,65]},
  plaisance:{length:12.5,beam:3.8,high:'plaisance',low:'plaisance_lod',highCost:520,lowCost:230,range:[2,150,1,30]},
  voilier:{length:11.5,beam:3.55,high:'voilier',low:'voilier_lod',highCost:638,lowCost:222,range:[3,120,1,30]},
  peche:{length:18,beam:5.6,high:'peche',low:'peche_lod',highCost:848,lowCost:292,range:[3,180,1,35]},
  militaire:{length:38,beam:7.3,high:'militaire',low:'militaire_lod',highCost:700,lowCost:200,range:[5,450,1.5,80]},
  remorqueur:{length:30,beam:10,high:'remorqueur',low:'remorqueur_lod',highCost:1596,lowCost:512,range:[3,100,1,30]},
  service:{length:12,beam:4,high:'service',low:'service_lod',highCost:284,lowCost:168,range:[3,150,1,40]},
  drague:{length:36,beam:14,high:'drague',low:'drague_lod',highCost:336,lowCost:228,range:[8,250,2,65]},
  catamaran:{length:26,beam:10,high:'catamaran',low:'catamaran_lod',highCost:340,lowCost:256,range:[8,150,2,40]},
  citerne:{length:100,beam:11.4,high:'citerne',low:'citerne_lod',highCost:688,lowCost:324,range:[10,500,2,80]},
  pousseur:{length:18,beam:8.2,high:'pousseur',low:'pousseur_lod',highCost:264,lowCost:180,range:[5,55,2,25]},
  croisiere:{length:110,beam:11.4,high:'croisiere',low:'croisiere_lod',highCost:1168,lowCost:268,range:[65,400,5,65]},
  secours:{length:9,beam:3.4,high:'secours',low:'secours_lod',highCost:236,lowCost:184,range:[3,100,1,30]},
  bac:{length:65,beam:13,high:'bac',low:'bac_lod',highCost:244,lowCost:224,range:[10,150,3,35]},
  cheers:{length:13.4,beam:4.3,high:'cheers',low:'cheers',highCost:13155,lowCost:13155,range:[13.4,13.4,4.3,4.3]}
 };
 // Exact bounds of the 15 bundled, tightly cropped profile PNGs. The
 // unknown-heading view must fit those bounds, not a generic 4:3 canvas.
 const PROFILE_HEIGHTS=Object.freeze({cargo:47,passager:55,plaisance:58,voilier:154,peche:69,militaire:50,remorqueur:60,service:70,drague:67,catamaran:63,citerne:44,pousseur:96,croisiere:47,secours:78,bac:49});
 function profileSize(family,lengthPixels){const h=PROFILE_HEIGHTS[family];if(!h)return null;const width=Math.max(1,Math.round(lengthPixels));return {width,height:Math.max(1,Math.round(width*h/154)),viewWidth:154,viewHeight:h};}
 function family(type){
  if(!Number.isInteger(type))return null;
  if(type>=70&&type<=79)return 'cargo';
  if(type>=80&&type<=89)return 'citerne';
  if(type>=60&&type<=69||type>=40&&type<=49)return 'passager';
  return ({30:'peche',31:'remorqueur',32:'remorqueur',33:'drague',34:'service',35:'militaire',50:'service',51:'secours',53:'service',54:'service',55:'service',58:'service',59:'service',36:'voilier',37:'plaisance',52:'remorqueur'})[type]||null;
 }
 function dimensions(m){
  const spec=MODELS[m?.family||'cargo'];if(!m||!spec)return false;
  const [minL,maxL,minB,maxB]=spec.range;
  return Number.isFinite(m.length)&&m.length>=minL&&m.length<=maxL&&Number.isFinite(m.beam)&&m.beam>=minB&&m.beam<=maxB;
 }
 function displayFamily(r){
  if(r?.raceSailboat)return 'voilier';
  const core=root.NauticAISCore,ref=core?.visualReference?.(r);
  if(ref)return ref.family;
  const f=family(r?.shipType)||family(core?.rememberedType?.(r));
  // Long passenger hulls get a layered passenger silhouette; this does not
  // assert the vessel's service or distinguish a ferry from a cruise ship.
  if(f==='passager'&&r.shipType>=60&&r.shipType<=69&&Number.isFinite(r.length)&&r.length>=85&&!r.lengthAtLeast)return 'croisiere';
  return f||core?.presumedFamily?.(r)||null;
 }

 function descriptor(r,opacity){
  const f=displayFamily(r);if(!f)return null;const m={family:f,length:r?.length,beam:r?.beam,opacity};
  if(r?.raceSailboat){const spec=MODELS.voilier;return {...m,length:Number.isFinite(m.length)&&m.length>=3&&m.length<=120&&!r.lengthAtLeast?m.length:spec.length,beam:Number.isFinite(m.beam)&&m.beam>=1&&m.beam<=30&&!r.beamAtLeast?m.beam:spec.beam,race:true};}
  // Missing dimensions do not turn a known family into a flat sprite.
  // Nominal dimensions are for the illustrative model ONLY, never AIS data.
  if(!r.lengthAtLeast&&!r.beamAtLeast&&dimensions(m))return m;
  const spec=MODELS[f], [minL,maxL,minB,maxB]=spec.range;
  return {...m,length:!r.lengthAtLeast&&Number.isFinite(m.length)&&m.length>=minL&&m.length<=maxL?m.length:spec.length,beam:!r.beamAtLeast&&Number.isFinite(m.beam)&&m.beam>=minB&&m.beam<=maxB?m.beam:spec.beam,illustrativeSize:true};
 }
 // The local GPS vessel is a visual object, never an AIS report.
 function ownDescriptor(profile={}){
  const name=String(profile.name||'').trim().toLowerCase();
  // Personal model only; never replace the generic AIS pleasure craft.
  if(name==='cheers'||(!name&&(!Number(profile.length)||Number(profile.length)===13.4)&&(!Number(profile.beam)||Number(profile.beam)===4.3)))return {family:'cheers',length:13.4,beam:4.3,opacity:1};
  return descriptor({shipType:37,length:Number(profile.length)||undefined,beam:Number(profile.beam)||undefined},1);
 }
 function eligible(p){return !!(p?.cargo3D&&(p.raceSailboat||!p.ghost)&&dimensions(p.cargo3D));}
 // A neutral bearing belongs exclusively to the illustration, not the AIS report.
 function illustrationCourse(p){return Number.isFinite(p.hullCourse)?p.hullCourse:45;}
 function heightFactor(m){const spec=MODELS[m.family||'cargo'];return clamp(Math.sqrt(m.length/spec.length*m.beam/spec.beam),.55,2.5);}
 // The same triangle budget covers all families. A small charge per draw also
 // accounts for state/CPU overhead. Prioritize visible size, then proximity.
 function selectCandidates(candidates,budget=INITIAL_BUDGET,previous=new Map()){
  const ordered=candidates.filter(x=>eligible(x.p)).slice().sort((a,b)=>Number(!!b.p.ownGps)-Number(!!a.p.ownGps)||(b.span??100)-(a.span??100)||a.distance-b.distance),selected=[];let remaining=Math.max(budget,ordered.filter(x=>x.p.raceSailboat).length*402);
  for(const x of ordered){
   // Bound draw calls independently of triangle count; the other boats retain their SVGs.
   if(!x.p.raceSailboat&&selected.filter(y=>!y.p.raceSailboat).length>=MAX_MODELS)continue;
   const spec=MODELS[x.p.cargo3D.family||'cargo'],span=x.span??100,prior=previous.get(x.p.id);
   let level=span>=(prior==='high'?32:46)?'high':'low';
   if(level==='high'&&spec.highCost+180>remaining-(ordered.filter(y=>y.p.raceSailboat).length*402))level='low';
   const cost=spec[level+'Cost']+180;if(cost>remaining)continue;
   selected.push({...x,level,asset:spec[level],cost});remaining-=cost;
  }
  return selected;
 }
 // Only sample continuous motion; an idle map's reception interval is not a GPU frame.
 function adaptBudget(budget,frameMs){
  if(!Number.isFinite(frameMs))return budget;
  if(frameMs>32)return Math.max(MIN_BUDGET,Math.floor(budget*.85));
  if(frameMs<20)return Math.min(MAX_BUDGET,Math.ceil(budget*1.08));
  return budget;
 }
 // Extend distant models to a readable symbol without shrinking close-range geometry.
 // A 64x ceiling avoids disproportionate models on continental/world views.
 function raceSpan(m,zoom,mpp){return Math.max(26+Math.max(0,Math.min(24,(zoom-8)*4)),m.length/Math.max(.00001,mpp));}
 // Clip-space rendering of the actual GLB: works across globe and Mercator,
 // and retains an oblique view of the sails even at zero map pitch.
 // The AIS marker is geographically anchored but its visual size is a
 // screen-space convention, not a physical footprint. It grows monotonically
 // with zoom without depending on camera depth or the map perspective.
 function screenSpan(m,zoom,mpp,minSpan=22){return Math.max(minSpan,Math.min(220,Math.max(minSpan,m.length/Math.max(.00001,mpp))));}
 function raceMatrix(screen,m,span){
  const spec=MODELS[m.family||'cargo'],w=Math.max(1,screen.width),h=Math.max(1,screen.height),r=screen.angle*Math.PI/180,c=Math.cos(r),d=Math.sin(r),tilt=Math.max(28,Math.min(70,screen.pitch||0))*Math.PI/180;
  const cp=Math.cos(tilt),sp=Math.sin(tilt),lengthScale=span/spec.length;
  // Do not compensate for foreshortening: doing so enlarged beam and height
  // as the camera looked down the bow or stern, at fixed zoom and pitch.
  const b=lengthScale*m.beam/MODELS[m.family||'cargo'].beam/(m.length/spec.length),v=lengthScale*Math.sqrt(m.beam/spec.beam/(m.length/spec.length));
  return [-c*b*2/w,d*b*cp*2/h,d*b*sp*.00001,0, 0,v*sp*2/h,-v*cp*.00001,0, d*lengthScale*2/w,c*lengthScale*cp*2/h,c*lengthScale*sp*.00001,0, screen.x*2/w-1,1-screen.y*2/h,-.98,1];
 }
 function displayScale(span,minSpan=22){return Number.isFinite(span)&&span>0?clamp(minSpan/span,1,64):0;}
 // Restricted GLB 2.0 reader for the original Nautic asset. Fail closed if its layout changes.
 // Flatten into one immutable interleaved VBO (position, normal, linear RGB, hull tint mask).
 function decode(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==bytes.length)throw Error('GLB');
  const n=v.getUint32(12,true),offset=20+n;
  if(v.getUint32(16,true)!==0x4e4f534a||v.getUint32(offset+4,true)!==0x004e4942||offset+8+v.getUint32(offset,true)!==bytes.length)throw Error('GLB chunks');
  const j=JSON.parse(new TextDecoder().decode(bytes.subarray(20,offset)));
  if(j.extensionsRequired?.length||j.buffers?.length!==1||j.buffers[0].uri||j.nodes.some(x=>x.matrix||x.translation||x.rotation||x.scale))throw Error('GLB layout');
  const bin=offset+8;
  function read(i,types,components){
   const a=j.accessors[i],b=j.bufferViews[a.bufferView],size={5123:2,5125:4,5126:4}[a.componentType];
   if(!types.includes(a.componentType)||a.type!==(components===3?'VEC3':'SCALAR')||!size||a.sparse||b.buffer!==0||b.byteStride)throw Error('GLB accessor');
   const start=bin+(b.byteOffset||0)+(a.byteOffset||0),length=a.count*components*size;
   if(start<bin||start+length>bytes.length)throw Error('GLB bounds');
   const data=new DataView(bytes.buffer,bytes.byteOffset+start,length),get=a.componentType===5126?'getFloat32':a.componentType===5123?'getUint16':'getUint32';
   return {count:a.count,get:i=>data[get](i*size,true)};
  }
  const out=[];
  for(const mesh of j.meshes)for(const p of mesh.primitives){
   if(p.mode!==undefined&&p.mode!==4)throw Error('GLB primitive');
   const pos=read(p.attributes.POSITION,[5126],3),norm=read(p.attributes.NORMAL,[5126],3),idx=read(p.indices,[5123,5125],1);
   const material=j.materials[p.material],c=material.pbrMetallicRoughness.baseColorFactor||[1,1,1,1],tint=material.name.startsWith('Coque |')?1:0;
   for(let k=0;k<idx.count;k++){const i=idx.get(k);if(i>=pos.count||i>=norm.count)throw Error('GLB index');
    out.push(pos.get(i*3),pos.get(i*3+1),pos.get(i*3+2),norm.get(i*3),norm.get(i*3+1),norm.get(i*3+2),c[0],c[1],c[2],tint);
   }
  }
  if(!out.length||out.length>1000000||out.some(n=>!Number.isFinite(n)))throw Error('GLB mesh');
  return new Float32Array(out);
 }
 function mul(a,b){const r=new Float32Array(16);for(let c=0;c<4;c++)for(let row=0;row<4;row++){let n=0;for(let k=0;k<4;k++)n+=a[k*4+row]*b[c*4+k];r[c*4+row]=n;}return r;}
 // GLB has +Z bow, +Y up, +X port. Mercator +x east, +y south, +z up.
 function modelMatrix(origin,course,length,beam,worldX=origin.x,scale=1,family='cargo'){
  const spec=MODELS[family],s=origin.meterInMercatorCoordinateUnits()*scale,r=course*Math.PI/180,c=Math.cos(r),d=Math.sin(r),w=s*beam/spec.beam,l=s*length/spec.length,h=s*heightFactor({family,length,beam});
  return [-c*w,-d*w,0,0, 0,0,h,0, d*l,-c*l,0,0, worldX,origin.y,origin.z,1];
 }
 function rgb(hex){return /^#[0-9a-f]{6}$/i.test(hex)?[1,3,5].map(i=>Math.pow(parseInt(hex.slice(i,i+2),16)/255,2.2)):[.16,.22,.26];}
 const vs=`#version 300 es
 precision highp float;
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec3 material;
 layout(location=3) in float tint;
 uniform mat4 mvp;
 uniform vec3 ais;
 uniform vec3 inverseScale;
 uniform vec3 sunDirection;
 uniform float sunIntensity;
 uniform float nightGlow;
 out vec3 shade;out float height;
 void main(){
  vec3 n=normalize(normal*inverseScale);
  float light=.48+.52*sunIntensity*max(dot(n,normalize(sunDirection)),0.);
  vec3 lit=mix(material,ais,tint*.72)*light;
  lit=mix(lit,lit+vec3(.16,.095,.025)*max(0.,n.y),nightGlow*(1.-tint));
  shade=pow(max(lit,vec3(0.)),vec3(1./2.2));
  height=position.y;gl_Position=mvp*vec4(position,1.);
 }`;
 const fs=`#version 300 es
 precision highp float;
 in vec3 shade;in float height;uniform float opacity;out vec4 color;
 void main(){if(height<0.)discard;color=vec4(shade*opacity,opacity);}`;
 const data=new Map(),localLoads=new Map();let owner=null,state=null;
 function loadLocalAsset(asset){
  if(localLoads.has(asset)||!root.fetch)return;
  localLoads.set(asset,root.fetch('models/'+asset+'.glb').then(r=>{if(!r.ok)throw Error('Local GLB');return r.arrayBuffer();}).then(bytes=>{data.set(asset,decode(new Uint8Array(bytes)));state?.unavailable.delete(asset);owner?.triggerRepaint?.();}).catch(()=>{}));
 }
 function restore(s){for(const x of s?.hidden||[])x.style.opacity='';if(s){s.hidden=[];s.drawnIds=new Set();}}
 function program(gl,kind,source){const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg);}return s;}
 function resources(s,gl){
  const a=program(gl,gl.VERTEX_SHADER,vs),b=program(gl,gl.FRAGMENT_SHADER,fs);
  s.program=gl.createProgram();gl.attachShader(s.program,a);gl.attachShader(s.program,b);gl.linkProgram(s.program);gl.deleteShader(a);gl.deleteShader(b);
  if(!gl.getProgramParameter(s.program,gl.LINK_STATUS))throw Error('cargo shader link');
  s.uniforms=Object.fromEntries(['mvp','ais','inverseScale','opacity','sunDirection','sunIntensity','nightGlow'].map(n=>[n,gl.getUniformLocation(s.program,n)]));
 }
 function geometry(s,gl,asset){
  if(s.gpu.has(asset))return s.gpu.get(asset);
  if(s.unavailable.has(asset)&&!data.has(asset))return null;
  let vao=null,buffer=null;
  try{
   if(!data.has(asset)){
    const encoded=root.NauticAndroid?.readNauticVesselGLB?.(asset)||(asset==='cargo_fluvial'?root.NauticAndroid?.readNauticCargoGLB?.():'');
    if(!encoded){if(asset==='cheers')loadLocalAsset(asset);throw Error('model asset unavailable');}
    data.set(asset,decode(Uint8Array.from(root.atob(encoded),c=>c.charCodeAt(0))));
   }
   const vertices=data.get(asset);vao=gl.createVertexArray();buffer=gl.createBuffer();
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
   for(const [i,n,offset] of [[0,3,0],[1,3,12],[2,3,24],[3,1,36]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,offset);}
   gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
   const item={vao,buffer,count:vertices.length/10};s.gpu.set(asset,item);return item;
  }catch(_){if(buffer)gl.deleteBuffer(buffer);if(vao)gl.deleteVertexArray(vao);s.unavailable.add(asset);return null;}
 }
 function dispose(s,gl){restore(s);if(s?.program)gl.deleteProgram(s.program);for(const g of s.gpu.values()){gl.deleteBuffer(g.buffer);gl.deleteVertexArray(g.vao);}s.gpu.clear();s.program=null;}
 function motionBudget(s,map){
  if(!map.isMoving?.()){s.lastFrame=null;s.frameSamples=0;return;}
  const now=root.performance?.now?.();if(!Number.isFinite(now))return;
  const dt=s.lastFrame==null?0:now-s.lastFrame;s.lastFrame=now;
  if(dt<=0||dt>500){s.frameSamples=0;s.frameMean=0;return;}
  // Smooth pacing and change budget only every 12 moving frames.
  s.frameMean=s.frameSamples?s.frameMean*.8+dt*.2:dt;
  if(++s.frameSamples>=12){s.budget=adaptBudget(s.budget,s.frameMean);s.frameSamples=0;}
 }
 function install(map,s){
  map.addLayer({id:ID,type:'custom',renderingMode:'3d',
   onAdd(_map,gl){try{resources(s,gl);}catch(_){s.failed=true;dispose(s,gl);}},
   render(gl,args){
    if(s.failed||!s.program||!s.candidates.length){restore(s);return;}
    const matrix=args?.defaultProjectionData?.mainMatrix;
    if(!matrix||matrix.length!==16){restore(s);return;}
    try{
     motionBudget(s,map);gl.useProgram(s.program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.CULL_FACE);
     gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
     const mercator=root.maplibregl.MercatorCoordinate,center=mercator.fromLngLat(map.getCenter()).x,drawn=[];
     for(const x of s.candidates){
      const p=x.p,m=p.cargo3D,f=m.family||'cargo',spec=MODELS[f],g=geometry(s,gl,x.asset)||geometry(s,gl,spec.low);
      if(!g)continue;
      const o=mercator.fromLngLat([p.lon,p.lat],0),worldX=o.x+Math.round(center-o.x);gl.bindVertexArray(g.vao);
      // A GPS hull is anchored to a geographic course, not to the camera.
      // Use the live bearing on each GL frame, including an orbit whose
      // marker coordinates have not yet been refreshed. Unknown course remains
      // explicitly unknown in the data; only the illustration uses 45° north-east.
      const cameraBearing=p.ownGps&&x.screen?map.getBearing?.():null;
      const screen=Number.isFinite(cameraBearing)?{...x.screen,angle:illustrationCourse(p)-cameraBearing,pitch:map.getPitch?.()??x.screen.pitch}:x.screen;
      gl.uniformMatrix4fv(s.uniforms.mvp,false,screen?raceMatrix(screen,m,x.span):mul(matrix,modelMatrix(o,illustrationCourse(p),m.length,m.beam,worldX,x.scale??1,f)));
      gl.uniform3fv(s.uniforms.ais,rgb(p.color));gl.uniform3f(s.uniforms.inverseScale,spec.beam/m.beam,1/heightFactor(m),spec.length/m.length);
      const scene=root.NauticScene3D,sun=scene?.modelSun?scene.modelSun(p.lat,p.lon,illustrationCourse(p)):scene?.enabled('sun')?scene.sunVector(new Date(),p.lat,p.lon,illustrationCourse(p)):null;gl.uniform3fv(s.uniforms.sunDirection,sun?.direction||[-.4,.85,.35]);gl.uniform1f(s.uniforms.sunIntensity,sun?.intensity??1);gl.uniform1f(s.uniforms.nightGlow,sun?.glow??0);
      gl.uniform1f(s.uniforms.opacity,clamp(m.opacity??1,p.ghost?.04:.4,1));gl.drawArrays(gl.TRIANGLES,0,g.count);drawn.push(x);
     }
     restore(s);s.hidden=drawn.map(x=>x.svg);s.drawnIds=new Set(drawn.map(x=>x.p.id));for(const x of s.hidden)x.style.opacity='0';
    }catch(_){s.failed=true;restore(s);}
    finally{gl.bindVertexArray(null);}
   },
   onRemove(_map,gl){dispose(s,gl);}
  });
 }
 function mapState(map){
  if(owner!==map){restore(state);owner=map;state={ais:[],own:null,candidates:[],hidden:[],drawnIds:new Set(),gpu:new Map(),unavailable:new Set(),levels:new Map(),budget:INITIAL_BUDGET,lastFrame:null,frameSamples:0,frameMean:0,failed:false};}
  return state;
 }
 function update(map,candidates){
  if(!map)return;
  const s=mapState(map);s.ais=candidates;refresh(map,s);
 }
 function updateOwn(map,candidate){
  if(!map)return;
  const s=mapState(map);s.own=candidate;refresh(map,s);
 }
 function refresh(map,s){
  const candidates=s.own?[s.own,...s.ais]:s.ais;
  if(!candidates.length&&!s.candidates.length&&!s.hidden.length)return;
  s.candidates=selectCandidates(candidates,s.budget,s.levels);s.levels=new Map(s.candidates.map(x=>[x.p.id,x.level]));
  const current=new Set(s.candidates.map(x=>x.svg));
  for(const svg of s.hidden)if(!current.has(svg))svg.style.opacity='';
  // A zoom changes the original SVG dimensions and can replace its DOM node.
  // Keep the new node hidden for boats already drawn successfully; never suppress
  // a newly selected vessel or a fallback until its first successful draw.
  s.drawnIds=new Set(s.candidates.filter(x=>s.drawnIds.has(x.p.id)).map(x=>x.p.id));
  s.hidden=s.candidates.filter(x=>s.drawnIds.has(x.p.id)).map(x=>x.svg);
  for(const svg of s.hidden)svg.style.opacity='0';
  if(!s.candidates.length){if(map.getLayer?.(ID))map.triggerRepaint();return;}
  if(s.failed)return;
  try{
   if(!map.getLayer(ID))install(map,s);
   map.triggerRepaint();
  }catch(_){s.failed=true;restore(s);}
 }
 // The gallery renders the actual bundled GLB in a separate, local WebGL
 // context, never a fake AIS contact and never a second MapLibre map.
 function galleryMatrix(spec,angle,width,height,elevation=28,zoom=1){
  const r=angle*Math.PI/180,c=Math.cos(r),d=Math.sin(r),e=clamp(elevation,8,80)*Math.PI/180,cp=Math.cos(e),sp=Math.sin(e);
  const sx=1.5/spec.length*Math.min(1,height/width)*clamp(zoom,.65,4),sy=sx*width/height,depth=.7/spec.length;
  // Positive camera elevation: the nearer waterline is lower in the image.
  // Keep the depth basis independent of zoom, so enlarged meshes aren't clipped.
  return [c*sx,d*sp*sy,d*cp*depth,0, 0,cp*sy,-sp*depth,0, d*sx,-c*sp*sy,-c*cp*depth,0, 0,-.13,0,1];
 }
 function galleryGesture(view,previous,next){
  if(previous.length!==next.length||!next.length)return {...view};
  const dx=next[0].x-previous[0].x,dy=next[0].y-previous[0].y;
  if(next.length===1)return {...view,angle:(view.angle+dx*.7+360)%360,elevation:clamp(view.elevation-dy*.5,8,80)};
  const vector=points=>({x:points[1].x-points[0].x,y:points[1].y-points[0].y}),a=vector(previous),b=vector(next),before=Math.hypot(a.x,a.y),after=Math.hypot(b.x,b.y);
  if(before<8||after<8)return {...view};
  const twist=Math.atan2(a.x*b.y-a.y*b.x,a.x*b.x+a.y*b.y)*180/Math.PI;
  return {...view,angle:(view.angle+twist+360)%360,zoom:clamp(view.zoom*after/before,.65,4)};
 }
 function openGallery(back){
  const doc=root.document;if(!doc||typeof root.modal!=='function')return;
  const tr=s=>root.NauticCatalog?.uiText(s)??s;
  root.modal(tr('Galerie des bateaux 3D'),'<div class="vessel-gallery"><select id="vesselGalleryType"></select><canvas id="vesselGalleryCanvas" aria-label="Bateau 3D"></canvas><img id="vesselGalleryFallback" alt="" hidden><small id="vesselGalleryDimensions"></small><div class="dialogActions"><button id="vesselGalleryPause" aria-pressed="true" data-i18n>Rotation automatique</button><button id="vesselGalleryBack" data-i18n>Retour</button></div></div>');
  const get=id=>doc.getElementById(id),select=get('vesselGalleryType'),canvas=get('vesselGalleryCanvas'),fallback=get('vesselGalleryFallback'),pause=get('vesselGalleryPause'),dialog=get('dialog');
  const labels={cargo:'Cargo fluvial',passager:'Passagers',plaisance:'Plaisance',voilier:'Voilier',peche:'Pêche',militaire:'Militaire',remorqueur:'Remorqueur',service:'Service',drague:'Drague',catamaran:'Catamaran',citerne:'Citerne',pousseur:'Pousseur',croisiere:'Croisière',secours:'Secours',bac:'Bac',cheers:'Cheers'};
  for(const key of Object.keys(MODELS)){const option=doc.createElement('option');option.value=key;option.textContent=tr(labels[key]);select.append(option);}
  let gl=null,s={gpu:new Map(),unavailable:new Set(),hidden:[]},view={angle:25,elevation:28,zoom:1},play=true,frame=0,last=null,closed=false,dirty=true;
  try{gl=canvas.getContext('webgl2',{alpha:false,antialias:true});if(gl)resources(s,gl);}catch(_){gl=null;}
  const clean=()=>{if(closed)return;closed=true;root.cancelAnimationFrame?.(frame);if(gl)try{dispose(s,gl);gl.getExtension('WEBGL_lose_context')?.loseContext();}catch(_){}};
  const draw=now=>{
   if(!canvas.isConnected||!dialog?.open){clean();return;}
   if(last!=null&&play){view.angle=(view.angle+Math.min(100,now-last)*.025)%360;dirty=true;}last=now;
   const key=select.value||'cargo',spec=MODELS[key];get('vesselGalleryDimensions').textContent=spec.length+' × '+spec.beam+' m';
   const w=Math.max(200,canvas.clientWidth),h=Math.max(180,canvas.clientHeight),ratio=Math.min(2,root.devicePixelRatio||1);if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);dirty=true;}
   const g=gl&&(geometry(s,gl,spec.high)||geometry(s,gl,spec.low));
   canvas.hidden=!g;fallback.hidden=!!g;
   if(g&&dirty){gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(.055,.20,.27,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.useProgram(s.program);gl.bindVertexArray(g.vao);gl.uniformMatrix4fv(s.uniforms.mvp,false,Float32Array.from(galleryMatrix(spec,view.angle,w,h,view.elevation,view.zoom)));gl.uniform3fv(s.uniforms.ais,[.17,.54,.67]);gl.uniform3f(s.uniforms.inverseScale,1,1,1);gl.uniform3fv(s.uniforms.sunDirection,[-.4,.85,.35]);gl.uniform1f(s.uniforms.sunIntensity,1);gl.uniform1f(s.uniforms.nightGlow,0);gl.uniform1f(s.uniforms.opacity,1);gl.drawArrays(gl.TRIANGLES,0,g.count);gl.bindVertexArray(null);}
   else if(!g){const image='models/'+(key==='cheers'?'plaisance':key)+'_profile.png';if(fallback.getAttribute('src')!==image)fallback.src=image;}
   dirty=false;frame=root.requestAnimationFrame(draw);
  };
  const setPlay=value=>{play=value;pause.setAttribute('aria-pressed',String(play));pause.classList.toggle('active',play);};
  pause.textContent=tr('Rotation automatique');setPlay(true);pause.onclick=()=>setPlay(!play);
  const pointers=new Map(),positions=()=>[...pointers.values()].slice(0,2);
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();setPlay(false);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});try{canvas.setPointerCapture(e.pointerId);}catch(_){}});
  canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;e.preventDefault();const before=positions();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});view=galleryGesture(view,before,positions());dirty=true;});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>pointers.delete(e.pointerId));
  canvas.addEventListener('wheel',e=>{e.preventDefault();setPlay(false);view.zoom=clamp(view.zoom*Math.exp(-e.deltaY*.002),.65,4);dirty=true;},{passive:false});
  get('vesselGalleryBack').onclick=()=>{clean();back?.();};select.onchange=()=>{view={angle:25,elevation:28,zoom:1};dirty=true;};
  frame=root.requestAnimationFrame(draw);
 }
 const api={decode,eligible,illustrationCourse,displayScale,modelMatrix,mul,update,updateOwn,ownDescriptor,family,displayFamily,descriptor,selectCandidates,adaptBudget,raceSpan,raceMatrix,MODELS,profileSize,screenSpan,galleryMatrix,galleryGesture,openGallery};
 if(typeof module!=='undefined')module.exports=api;else root.NauticCargo3D=api;
})(typeof window!=='undefined'?window:globalThis);
