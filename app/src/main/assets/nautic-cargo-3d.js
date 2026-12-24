/* Nautic: experimental, local GLB cargo rendering for MapLibre GL JS 5 (Mercator).
 * The existing AIS symbols remain the fallback and retain all click handlers.
 * No GLB/network dependency; only the fixed bundled asset is exposed by Android.
 */
(function(root){
 'use strict';
 const ID='nautic-ais-cargo-3d',LENGTH=85,BEAM=9.5,MAX_BOATS=12;
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 function eligible(p,zoom,pitch,span){
  const m=p?.cargo3D;
  return !!(m&&!p.ghost&&Number.isFinite(p.hullCourse)&&zoom>=15.5&&pitch>=10&&span>=22&&span<=240&&
   Number.isFinite(m.length)&&m.length>=30&&m.length<=140&&Number.isFinite(m.beam)&&m.beam>=4&&m.beam<=18);
 }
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
 function modelMatrix(origin,course,length,beam,worldX=origin.x){
  const s=origin.meterInMercatorCoordinateUnits(),r=course*Math.PI/180,c=Math.cos(r),d=Math.sin(r),w=s*beam/BEAM,l=s*length/LENGTH;
  return [-c*w,-d*w,0,0, 0,0,s,0, d*l,-c*l,0,0, worldX,origin.y,origin.z,1];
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
 uniform vec2 inverseScale;
 out vec3 shade;out float height;
 void main(){
  vec3 n=normalize(normal*vec3(inverseScale.x,1.,inverseScale.y));
  float light=.48+.52*max(dot(n,normalize(vec3(-.4,.85,.35))),0.);
  shade=pow(max(mix(material,ais,tint*.72)*light,vec3(0.)),vec3(1./2.2));
  height=position.y;gl_Position=mvp*vec4(position,1.);
 }`;
 const fs=`#version 300 es
 precision highp float;
 in vec3 shade;in float height;uniform float opacity;out vec4 color;
 void main(){if(height<0.)discard;color=vec4(shade*opacity,opacity);}`;
 let data=null,owner=null,state=null;
 function restore(s){for(const x of s?.hidden||[])x.style.opacity='';if(s)s.hidden=[];}
 function program(gl,kind,source){const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg);}return s;}
 function resources(s,gl){
  const a=program(gl,gl.VERTEX_SHADER,vs),b=program(gl,gl.FRAGMENT_SHADER,fs);
  s.program=gl.createProgram();gl.attachShader(s.program,a);gl.attachShader(s.program,b);gl.linkProgram(s.program);gl.deleteShader(a);gl.deleteShader(b);
  if(!gl.getProgramParameter(s.program,gl.LINK_STATUS))throw Error('cargo shader link');
  s.vao=gl.createVertexArray();s.buffer=gl.createBuffer();
  gl.bindVertexArray(s.vao);gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(const [i,n,offset] of [[0,3,0],[1,3,12],[2,3,24],[3,1,36]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,offset);}
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  s.uniforms=Object.fromEntries(['mvp','ais','inverseScale','opacity'].map(n=>[n,gl.getUniformLocation(s.program,n)]));
 }
 function dispose(s,gl){restore(s);if(s?.program)gl.deleteProgram(s.program);if(s?.buffer)gl.deleteBuffer(s.buffer);if(s?.vao)gl.deleteVertexArray(s.vao);s.program=s.buffer=s.vao=null;}
 function install(map,s){
  map.addLayer({id:ID,type:'custom',renderingMode:'3d',
   onAdd(_map,gl){try{resources(s,gl);}catch(_){s.failed=true;dispose(s,gl);}},
   render(gl,args){
    if(s.failed||!s.program||!s.candidates.length){restore(s);return;}
    const matrix=args?.defaultProjectionData?.mainMatrix;
    if(!matrix||matrix.length!==16){restore(s);return;}
    try{
     gl.useProgram(s.program);gl.bindVertexArray(s.vao);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.CULL_FACE);
     gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
     const mercator=root.maplibregl.MercatorCoordinate,center=mercator.fromLngLat(map.getCenter()).x,drawn=[];
     for(const x of s.candidates){
      const p=x.p,m=p.cargo3D,o=mercator.fromLngLat([p.lon,p.lat],0),worldX=o.x+Math.round(center-o.x);
      gl.uniformMatrix4fv(s.uniforms.mvp,false,mul(matrix,modelMatrix(o,p.hullCourse,m.length,m.beam,worldX)));
      gl.uniform3fv(s.uniforms.ais,rgb(p.color));gl.uniform2f(s.uniforms.inverseScale,BEAM/m.beam,LENGTH/m.length);
      gl.uniform1f(s.uniforms.opacity,clamp(m.opacity??1,.4,1));gl.drawArrays(gl.TRIANGLES,0,data.length/10);drawn.push(x.svg);
     }
     restore(s);s.hidden=drawn;for(const x of drawn)x.style.opacity='0';
    }catch(_){s.failed=true;restore(s);}
    finally{gl.bindVertexArray(null);}
   },
   onRemove(_map,gl){dispose(s,gl);}
  });
 }
 function update(map,candidates){
  if(owner!==map){restore(state);owner=map;state={candidates:[],hidden:[],failed:false};}
  const s=state;if(!map||!s)return;
  s.candidates=candidates.slice().sort((a,b)=>a.distance-b.distance).slice(0,MAX_BOATS);
  const current=new Set(s.candidates.map(x=>x.svg));
  for(const svg of s.hidden)if(!current.has(svg))svg.style.opacity='';
  s.hidden=s.hidden.filter(svg=>current.has(svg));
  if(!s.candidates.length){if(map.getLayer?.(ID))map.triggerRepaint();return;}
  if(s.failed)return;
  try{
   if(!data){
    const base64=root.NauticAndroid?.readNauticCargoGLB?.();if(!base64){s.failed=true;return;}
    data=decode(Uint8Array.from(root.atob(base64),c=>c.charCodeAt(0)));
   }
   if(!map.getLayer(ID))install(map,s);
   map.triggerRepaint();
  }catch(_){s.failed=true;restore(s);}
 }
 const api={decode,eligible,modelMatrix,mul,update};
 if(typeof module!=='undefined')module.exports=api;else root.NauticCargo3D=api;
})(typeof window!=='undefined'?window:globalThis);
