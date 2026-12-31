const path=require('node:path'),root=path.join(__dirname,'../../app/src/main/assets/mon-bateau');
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
async function scenario(mode,source,locked=false,placeholder=false){
 const dom=new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'),{url:'https://boat.test/?mode='+mode+'&lat=47&lon=2',runScripts:'outside-only'});
 try{
  const w=dom.window,errors=[],alphas=[],writes=[];let shared=placeholder?0:2.26;Object.defineProperty(w.crypto,'subtle',{value:require('node:crypto').webcrypto.subtle});w.TextEncoder=TextEncoder;if(!locked)w.localStorage.setItem('monbateau_admin_v065','1');w.addEventListener('error',e=>errors.push(e.error));
  const g=new Proxy({globalAlpha:1,measureText:()=>({width:60}),createLinearGradient:()=>({addColorStop(){}}),arc(){alphas.push(this.globalAlpha);}},{get:(t,k)=>k in t?t[k]:(()=>{})});
  w.HTMLCanvasElement.prototype.getContext=()=>g;
  w.fetch=async (url,options={})=>{
   const u=String(url);
   if(u.includes('releves_bief_saisies')){const value=JSON.parse(options.body);writes.push(value);shared=value.hauteur;return {ok:true,json:async()=>[]};}
   return {ok:true,json:async()=>u.includes('actualiser_niveau_bateau')?(source==='empty'?[]:[
    {date:'2026-12-09',minimum:2.28,maximum:2.28,average:2.28,source,finalized:true},
    {date:'2026-12-10',minimum:2.25,maximum:2.25,average:2.25,source,finalized:false}
   ]):u.includes('releves_bief_partages')?[{date:'2026-12-10',hauteur:shared}]:u.includes('open-meteo')?{daily:{time:[],precipitation_sum:[]}}:{data:[]}};
  };
  w.eval(fs.readFileSync(path.join(root,'js/app.js'),'utf8'));
  for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
  assert.equal(w.document.querySelector('.waterCard').hidden,false,'daily boat chart is independent of location');
  const note=w.document.getElementById('dailyWaterStatus').textContent;
  const $=id=>w.document.getElementById(id);
  if(source==='empty')assert(note.includes('En attente'));
  else {
   assert(note.includes(source==='test'?'TEST':source==='sondeur'?'mesure réelle':'Complément virtuel'));assert(note.includes('moyenne 2,25 m'));
   assert($('waterHint').textContent.includes(mode==='chatillon'&&!placeholder?'2,26 m':'2,25 m'),'manual bief measurement cannot be overwritten by simulated summary');
   assert.equal(alphas.includes(.45),source!=='sondeur','only virtual points are attenuated');
   if(placeholder){
    assert.match($('waterHint').textContent,/estimé/,'a zero placeholder cannot turn the carried value into a measurement');
    assert.equal($('todayLevel').textContent,'—','carried data cannot be the daily observed height');
    assert.match($('todayNote').textContent,/Aucun relevé réel/);
   }
  }
  assert.equal($('manualWater').closest('.card').hidden,false);
  assert.equal(w.document.querySelector('main').lastElementChild.tagName,'FOOTER');
  assert.equal(w.document.querySelector('footer').previousElementSibling.id,'manualWater','password form restored with the consultation card');
  assert.equal($('waterVisitStats').closest('.card').id,'manualWater');
  assert.notEqual($('manualWater').tagName,'DETAILS','manual entry must never be collapsed behind a summary');
  assert.equal($('manualWater').hidden,false);
  if(locked){
   assert.equal($('unlockBox').hidden,false);assert.equal($('editPanel').hidden,true);assert.equal($('waterVisitStats').hidden,true);
   $('editPassword').value='invalid-test';$('unlockEdit').click();
   assert.equal($('editPanel').hidden,true);assert.match($('unlockStatus').textContent,/incorrect/);
   const existing=fs.readFileSync(path.join(root,'js/app.js'),'utf8').match(/editPassword'\)\.value==='([^']+)'/);
   assert.ok(existing,'existing password retained');$('editPassword').value=existing[1];$('unlockEdit').click();
   assert.equal($('unlockBox').hidden,true);assert.equal($('waterVisitStats').hidden,false);
  }
  assert.equal($('editPanel').hidden,false);
  $('manualWater').open=true;$('measureDate').value='2026-12-10';$('measureHeight').value='1,68';$('addMeasure').click();
  for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
  assert($('manualWaterStatus').textContent.includes(mode==='chatillon'?'transmis':'enregistré sur cet appareil'));
  assert($('waterHint').textContent.includes('1,68 m'),'manual value displayed immediately');
  assert($('waterHint').textContent.includes('manuel'));
  if(mode==='chatillon'){assert.deepEqual(writes,[{date:'2026-12-10',hauteur:1.68}]);assert($('manualWaterStatus').textContent.includes('vérifié'));}
  else{
   assert.deepEqual(writes,[],'no foreign measurement sent to the Chatillon bief');
   assert.equal(JSON.parse(w.localStorage.getItem('monbateau_manual_boat_v1'))[0].height,1.68);
  }
  $('measureHeight').value=' ';$('addMeasure').click();assert($('manualWaterStatus').textContent.includes('valide'));
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
}
(async()=>{for(const mode of ['chatillon','gps','saved'])for(const source of ['test','carried','sondeur','empty'])await scenario(mode,source);await scenario('chatillon','sondeur',true);await scenario('chatillon','carried',false,true);console.log('PASS: manual and sonar summaries in the same card, observed values outrank simulated ones, local/shared isolation and empty-sonar fallback');})().catch(e=>{console.error(e);process.exit(1);});
