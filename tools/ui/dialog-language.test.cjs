const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const assets='app/src/main/assets/';
const dom=new JSDOM('<div id="app"><header><div class="brand"><i>Nautic</i></div></header></div><dialog id="dialog"><h2 id="heading"></h2><div id="dialogContent"></div></dialog>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
(async()=>{
 const w=dom.window,d=w.document,get=id=>d.getElementById(id);
 const modal=(heading,body)=>{get('heading').textContent=heading;get('dialogContent').innerHTML=body;get('dialog').setAttribute('open','');};
 Object.assign(w,{native:null,tr:fr=>fr,objectLabel:(id,fallback)=>w.NauticCatalog?.text(id,'name','fr')||fallback,get,$:get,dialog:get('dialog'),openModal:modal,modal,esc:s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),state:{testMode:true,contacts:[],recentCalls:[]},phoneHistory:[{label:'Secours 112',number:'0100000000'}],resolveEmergencyAddress:()=>Promise.resolve(''),messageFor:()=>'',nativeCall:()=>false,callNumber:()=>assert.fail('never place calls in translation tests'),smsNumber:()=>assert.fail('never send SMS'),points:[{},{}],travel:1250,recording:false,updateLog(){},startGps(){},exportCsv(){},persist(){}});
 const load=name=>w.eval(fs.readFileSync(assets+name,'utf8'));
 load('nautic-units.js');load('nautic-object-numbers.js');load('nautic-ui-language.js');
 const extensions=fs.readFileSync(assets+'nautic-extensions.js','utf8');
 w.eval(extensions.slice(extensions.indexOf('const contactDefaults='),extensions.indexOf('function contactPhone()'))+extensions.slice(extensions.indexOf('function emergencyDialog('),extensions.indexOf("get('gpsCard').onclick=()=>emergencyDialog('urgent');"))+'\nwindow.openEmergency=emergencyDialog;');
 const app=fs.readFileSync(assets+'app.js','utf8');
 w.eval(app.slice(app.indexOf('function logDialog()'),app.indexOf('let cameraStream=null;'))+'\nwindow.openLog=logDialog;');
 const wait=()=>new Promise(resolve=>w.setTimeout(resolve,80));
 for(const [lang,expected] of [
  ['nl',['Hulpdiensten 112','📞 BEL DE HULPDIENSTEN','✉ BERICHT VOORBEREIDEN','Lokale VNF','📞 BELLEN','Opgeslagen punten: 2','Geschatte GPS-afstand: 1.25 km','Opname starten','Opname stoppen']],
  ['en',['Emergency services 112','📞 CALL EMERGENCY SERVICES','✉ PREPARE MESSAGE','Local VNF','📞 CALL','Recorded points: 2','Estimated GPS distance: 0.78 mi','Start recording','Stop recording']],
  ['fr',['Secours 112','📞 APPELER LES SECOURS','✉ PRÉPARER LE MESSAGE','VNF locale','📞 APPELER','Points enregistrés : 2','Distance GPS estimée : 1.25 km','Démarrer l’enregistrement','Arrêter l’enregistrement']]
 ]){
  w.NauticCatalog.setLanguage(lang);w.openEmergency('urgent');await wait();
  assert.ok(get('emSelected').textContent.includes(expected[0]));assert.equal(get('emAction').textContent,expected[1]);
  d.querySelector('[data-target="4"]').click();await wait();assert.equal(get('emAction').textContent,expected[2]);
  w.openEmergency('contacts');await wait();get('favoriteCallSettings').click();await wait();assert.equal(get('nauticPhoneRole').textContent,w.NauticCatalog.uiText('Choisir le composeur par défaut',lang));assert.ok(get('favoriteCallOptions').textContent.includes(w.NauticCatalog.uiText('Android : Applications → Applis par défaut → Composeur (ou Application Téléphone) → Nautic. Pour annuler, sélectionner le composeur d’origine. Le réglage numéro de l’appelant et spam est indépendant.',lang)));assert.ok(get('emSelected').textContent.includes(expected[3]));assert.equal(get('emAction').textContent,expected[4]);
  d.querySelector('[data-recent="0"]').click();await wait();assert.equal(get('emSelected').textContent,'☎ Secours 112','real contact name must not be translated');
  w.openLog();await wait();assert.ok(get('dialogContent').textContent.includes(expected[5]));assert.ok(get('dialogContent').textContent.includes(expected[6]));assert.equal(get('recordBtn').textContent,expected[7]);
  get('recordBtn').click();await wait();assert.equal(get('recordBtn').textContent,expected[8]);get('recordBtn').click();await wait();
 }
 console.log('PASS actual emergency, recent calls and logbook dynamic captions in FR/EN/NL; private names unchanged.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>dom.window.close());
