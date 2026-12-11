const path=require('node:path'),root=path.join(__dirname,'../../app/src/main/assets/mon-bateau');
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
async function scenario(mode,source){
 const dom=new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'),{url:'https://boat.test/?mode='+mode+'&lat=47&lon=2',runScripts:'outside-only'});
 try{
  const w=dom.window,errors=[],alphas=[];w.localStorage.setItem('monbateau_admin_v065','1');w.addEventListener('error',e=>errors.push(e.error));
  const g=new Proxy({globalAlpha:1,measureText:()=>({width:60}),createLinearGradient:()=>({addColorStop(){}}),arc(){alphas.push(this.globalAlpha);}},{get:(t,k)=>k in t?t[k]:(()=>{})});
  w.HTMLCanvasElement.prototype.getContext=()=>g;
  w.fetch=async url=>({ok:true,json:async()=>String(url).includes('actualiser_niveau_bateau')?[{date:'2026-12-10',minimum:2.25,maximum:2.25,average:2.25,source,finalized:false}]:String(url).includes('releves_bief_partages')?[{date:'2026-12-10',hauteur:2.26}]:String(url).includes('open-meteo')?{daily:{time:[],precipitation_sum:[]}}:{data:[]}});
  w.eval(fs.readFileSync(path.join(root,'js/app.js'),'utf8'));
  for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
  assert.equal(w.document.querySelector('.waterCard').hidden,false,'daily boat chart is independent of location');
  const note=w.document.getElementById('dailyWaterStatus').textContent;
  assert(note.includes(source==='test'?'TEST':'Complément virtuel'));assert(note.includes('moyenne 2,25 m'));
  assert(w.document.getElementById('waterHint').textContent.includes('2,25 m'));
  assert(alphas.includes(.45),'virtual points are attenuated');assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
}
(async()=>{for(const mode of ['chatillon','gps','saved'])for(const source of ['test','carried'])await scenario(mode,source);console.log('PASS: test/carried min-max-mean, attenuated points and chart for all locations');})().catch(e=>{console.error(e);process.exit(1);});
