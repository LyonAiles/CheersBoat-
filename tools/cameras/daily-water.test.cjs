const path=require('node:path'),root=path.join(__dirname,'../../app/src/main/assets/mon-bateau');
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
async function scenario(mode,source,locked=false,placeholder=false){
 const dom=new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'),{url:'https://boat.test/?mode='+mode+'&lat=47&lon=2',runScripts:'outside-only'});
 try{
  const w=dom.window,errors=[],alphas=[],writes=[],requests=[];let shared=placeholder?0:2.26,sharedSource=source==='sondeur'?'sondeur':'manual';Object.defineProperty(w.crypto,'subtle',{value:require('node:crypto').webcrypto.subtle});w.TextEncoder=TextEncoder;if(!locked)w.localStorage.setItem('monbateau_admin_v065','1');w.addEventListener('error',e=>errors.push(e.error));
  const g=new Proxy({globalAlpha:1,measureText:()=>({width:60}),createLinearGradient:()=>({addColorStop(){}}),arc(){alphas.push(this.globalAlpha);}},{get:(t,k)=>k in t?t[k]:(()=>{})});
  w.HTMLCanvasElement.prototype.getContext=()=>g;
  w.fetch=async (url,options={})=>{
   const u=String(url);requests.push(u);
   if(u.includes('releves_bief_saisies')){const value=JSON.parse(options.body);writes.push(value);shared=value.hauteur;sharedSource='manual';return {ok:true,json:async()=>[]};}
   return {ok:true,json:async()=>u.includes('actualiser_niveau_bateau')?(source==='empty'?[]:[
    {date:'2026-12-09',minimum:2.28,maximum:2.28,average:2.28,source,finalized:true},
    {date:'2026-12-10',minimum:2.25,maximum:2.25,average:2.25,source,finalized:false}
   ]):u.includes('releves_bief_partages')?[{date:'2026-12-10',hauteur:shared,source:sharedSource,mesure_at:sharedSource==='sondeur'?'2026-12-10T09:05:00Z':null}]:u.includes('open-meteo')?{daily:{time:[],precipitation_sum:[]}}:{data:[]}};
  };
  w.eval(fs.readFileSync(path.join(root,'js/app.js'),'utf8'));
  for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
  assert.equal(w.document.querySelector('.waterCard').hidden,false,'daily boat chart is independent of location');
  const note=w.document.getElementById('dailyWaterStatus').textContent;
  const $=id=>w.document.getElementById(id);
  assert(!requests.some(u=>u.includes('actualiser_niveau_bateau')),'no synthetic summary RPC');
  const real=mode==='chatillon'&&!placeholder;
  if(real&&source==='sondeur'){assert.match(note,/dernier relevé vérifié/);assert.match(note,/10:05/);}
  else if(mode==='chatillon')assert.match(note,/En attente d’un relevé réel/);
  else assert.match(note,/Relevés manuels uniquement/);
  assert(!/TEST|virtuel|estimé|2,25 m/.test(note+' '+$('waterHint').textContent));
  assert.equal(alphas.includes(.45),false);
  if(real)assert.match($('waterHint').textContent,/2,26 m/);
  else assert.match($('waterHint').textContent,/Aucun relevé/);
  if(placeholder)assert.equal($('todayLevel').textContent,'—');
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
   assert.equal($('unlockBox').hidden,true);assert.equal($('waterVisitStats').hidden,mode!=='chatillon');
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
(async()=>{for(const mode of ['chatillon','gps','saved'])for(const source of ['test','carried','sondeur','empty'])await scenario(mode,source);await scenario('chatillon','sondeur',true);await scenario('saved','empty',true);await scenario('chatillon','carried',false,true);console.log('PASS: only actual sonar/manual rows; no simulated RPC, placeholders or dots; password UI and local/shared isolation');})().catch(e=>{console.error(e);process.exit(1);});

// A real depth and its recorded timestamp are distinct from the latest
// attempt (possibly failed), validated observation and future planned slot.
{
 const source=require('node:fs').readFileSync('app/src/main/assets/nautic-extensions.js','utf8');
 const vm=require('node:vm'),assert=require('node:assert/strict'),context={};
 vm.createContext(context);vm.runInContext(source.slice(source.indexOf('function depthProtectionText('),source.indexOf('function settingsDialog(sounderSection=false)')),context);
 const at=1798797600000;
 const text=context.depthProtectionText({depth:2.1,depthAt:at,lastValidatedAt:at,lastAttemptAt:at+7200000,lastAttemptResult:'GPS indisponible',enabled:true,rapid:false,forced:true,nextAt:at+14400000,backgroundAllowed:false});
 for(const label of ['Dernière profondeur réelle','Dernier relevé validé','Dernière tentative','GPS indisponible','Prochain créneau prévu','Veille en arrière-plan désactivée'])assert.ok(text.includes(label),label);
 assert.match(context.depthProtectionText({depth:null,enabled:false}),/Aucune profondeur réelle mémorisée/);
 assert.match(context.depthProtectionText({depth:2.1,enabled:true}),/Date inconnue/);
 assert.doesNotMatch(context.depthProtectionText({depth:2.1,depthAt:at,enabled:false,nextAt:at+7200000}),/Prochain créneau prévu/);
 const plus=context.waterCalibration(1.7,'25');assert.equal(plus.height,1.95);
 const manual=context.waterCalibration(2.1,'','1,85');assert.equal(manual.offset,-25);assert.equal(manual.height,1.85);
 assert.ok(Number.isNaN(context.waterCalibration(null,'25').height));
 assert.ok(Number.isNaN(context.waterCalibration(2.1,'','0').height));
 assert.ok(Number.isNaN(context.waterCalibration(2.1,'','6').height));
 console.log('PASS saved actual depth date, manual calibration sign and range, separate failed attempt and planned observation, background permission warning');
}
