const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),C=require('../../app/src/main/assets/nautic-water-key.js');
const dom=new JSDOM('<div id="nauticVectorMap"><canvas class="maplibregl-canvas"></canvas></div>',{runScripts:'outside-only',url:'https://nautic.test/'});
try{
 const w=dom.window,host=w.document.getElementById('nauticVectorMap'),layers=[{id:'water',type:'fill','source-layer':'water',paint:{'fill-color':'#abc','fill-opacity':.8}},{id:'land',type:'fill','source-layer':'landcover',paint:{'fill-color':'#efe'}},{id:'nautic-route',type:'line',paint:{'line-color':'#20bce9'}},{id:'water-pattern',type:'fill','source-layer':'water',paint:{'fill-pattern':'wave'}}],calls=[];
 const map={getStyle:()=>({layers}),getLayer:id=>layers.find(l=>l.id===id),setPaintProperty:(id,k,v)=>{calls.push([id,k,v]);}};
 w.eval(fs.readFileSync('app/src/main/assets/nautic-water-key.js','utf8'));const api=w.nauticWaterOnly;
 assert.equal(api.attach(map,host),false,'disabled by default');assert.equal(calls.length,0);
 assert.equal(api.setTransparency(60),true);assert.ok(host.classList.contains('nautic-water-only'));assert.deepEqual(calls,[['water','fill-color',C.KEY],['water','fill-opacity',1]]);
 const mat=w.document.querySelector('feColorMatrix');assert.equal(mat.getAttribute('values'),C.alphaValues(.4));assert.equal(api.getTransparency(),60);w.document.documentElement.style.setProperty('--nautic-chart-opacity','1');assert.equal(mat.getAttribute('values'),C.alphaValues(.4),'general chart opacity does not change water setting');api.setTransparency(100);assert.equal(mat.getAttribute('values'),C.alphaValues(0));assert.equal(w.document.querySelector('feComposite').getAttribute('operator'),'out');
 assert.equal(C.tableFor(C.RGB[0]).split(' ').filter(x=>x==='1').length,3);assert.equal(C.isWater(layers[1]),false);
 api.setTransparency(0);assert.equal(host.classList.contains('nautic-water-only'),false);assert.deepEqual(calls.slice(-2),[['water','fill-color','#abc'],['water','fill-opacity',.8]]);
 assert.equal(api.getTransparency(),0);api.detach(map);assert.equal(api.attach(map,host),false,'zero persisted after reattach');
 console.log('PASS water opacity independent of chart opacity, persistent 0–100%, restoration, water-only fill eligibility');
}finally{dom.window.close();}
