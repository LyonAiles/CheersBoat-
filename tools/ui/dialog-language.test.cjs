const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const assets='app/src/main/assets/';
const dom=new JSDOM('<div id="app"><header><div class="brand"><i>CheersBoat</i></div></header></div><dialog id="dialog"><div class="dialogTop"><h2 id="heading"></h2><button id="dialogClose">✕</button></div><div id="dialogContent"></div></dialog>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
(async()=>{
 const w=dom.window,d=w.document,get=id=>d.getElementById(id);
 const modal=(heading,body)=>{get('dialog').classList.remove('nautic-phone-dialog');get('dialog').querySelector('.dialogTop #favoriteCallSettings')?.remove();get('heading').textContent=heading;get('dialogContent').innerHTML=body;get('dialog').setAttribute('open','');};
 Object.assign(w,{native:null,tr:fr=>fr,objectLabel:(id,fallback)=>w.NauticCatalog?.text(id,'name','fr')||fallback,get,$:get,dialog:get('dialog'),openModal:modal,modal,esc:s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),state:{testMode:true,contacts:[],recentCalls:[]},phoneHistory:[{label:'Secours 112',number:'0100000000'}],resolveEmergencyAddress:()=>Promise.resolve(''),messageFor:()=>'',nativeCall:()=>false,callNumber:()=>assert.fail('never place calls in translation tests'),smsNumber:()=>assert.fail('never send SMS'),points:[{},{}],travel:1250,recording:false,updateLog(){},startGps(){},exportCsv(){},persist(){}});
 const load=name=>w.eval(fs.readFileSync(assets+name,'utf8'));
 load('nautic-units.js');load('nautic-object-numbers.js');load('nautic-ui-language.js');
 const extensions=fs.readFileSync(assets+'nautic-extensions.js','utf8');
 w.eval(extensions.slice(extensions.indexOf('const contactDefaults='),extensions.indexOf('function contactPhone()'))+extensions.slice(extensions.indexOf('const normalizeFavorite='),extensions.indexOf("get('gpsCard').onclick=()=>emergencyDialog('urgent');"))+'\nwindow.openEmergency=emergencyDialog;');
 const app=fs.readFileSync(assets+'app.js','utf8');
 w.eval(app.slice(app.indexOf('function logDialog()'),app.indexOf('let cameraStream=null;'))+'\nwindow.openLog=logDialog;');
 const wait=()=>new Promise(resolve=>w.setTimeout(resolve,80));
 for(const [lang,expected] of [
  ['nl',['Hulpdiensten 112','📞 BEL DE HULPDIENSTEN','✉ BERICHT VOORBEREIDEN','Lokale VNF','☎ Zonder LS','Opgeslagen punten: 2','Geschatte GPS-afstand: 1.25 km','Opname starten','Opname stoppen']],
  ['en',['Emergency services 112','📞 CALL EMERGENCY SERVICES','✉ PREPARE MESSAGE','Local VNF','☎ Earpiece','Recorded points: 2','Estimated GPS distance: 0.78 mi','Start recording','Stop recording']],
  ['fr',['Secours 112','📞 APPELER LES SECOURS','✉ PRÉPARER LE MESSAGE','VNF locale','☎ Sans HP','Points enregistrés : 2','Distance GPS estimée : 1.25 km','Démarrer l’enregistrement','Arrêter l’enregistrement']]
 ]){
  w.NauticCatalog.setLanguage(lang);w.openEmergency('urgent');await wait();
  assert.ok(get('emSelected').textContent.includes(expected[0]));assert.equal(get('emAction').textContent,expected[1]);assert.equal(get('emPhone').readOnly,true);assert.notEqual(get('emPhone').value,'112');
  d.querySelector('[data-target="4"]').click();await wait();assert.equal(get('emAction').textContent,expected[2]);
  w.openEmergency('contacts');await wait();get('favoriteCallSettings').click();await wait();assert.equal(get('nauticPhoneRole').textContent,w.NauticCatalog.uiText('Choisir le composeur par défaut',lang));assert.ok(get('favoriteCallOptions').textContent.includes(w.NauticCatalog.uiText('Android : Applications → Applis par défaut → Composeur (ou Application Téléphone) → CheersBoat. Pour annuler, sélectionner le composeur d’origine. Le réglage numéro de l’appelant et spam est indépendant.',lang)));assert.equal(get('emSelected').textContent,'☎');assert.ok(get('favoriteCallSettings').parentElement.classList.contains('dialogTop'));assert.equal(get('emAction').parentElement,get('emContacts').parentElement);assert.equal(get('emSpeakerAction').parentElement,get('emAction').parentElement);assert.equal(get('emSpeakerAction').textContent,w.NauticCatalog.uiText('🔊 Avec HP',lang));assert.ok(!get('dialogContent').textContent.includes('Appels directs aux numéros réels.'));assert.equal(get('emAction').textContent,expected[4]);
  d.querySelector('[data-recent="0"]').click();await wait();assert.equal(get('emSelected').textContent,'☎ Secours 112','real contact name must not be translated');assert.equal(get('emPhone').value,'0100000000');assert.equal(get('emPhone').readOnly,false);
  w.openLog();await wait();assert.ok(get('dialogContent').textContent.includes(expected[5]));assert.ok(get('dialogContent').textContent.includes(expected[6]));assert.equal(get('recordBtn').textContent,expected[7]);
  get('recordBtn').click();await wait();assert.equal(get('recordBtn').textContent,expected[8]);get('recordBtn').click();await wait();
 }
 // The temporary full-screen desk has 16 numbered, inert, movable objects.
 load('nautic-logbook-layout.js');w.nauticOpenLogbook();await wait();
 const stage=get('nauticLogbookStage'),objects=[...stage.querySelectorAll('.logbook-object')];
 assert.ok(get('dialog').classList.contains('nautic-logbook-layout'));assert.equal(objects.length,16);
 assert.equal(get('recordBtn'),null,'no accidental tool commands on the movable desk');
 assert.equal(new Set(objects.map(o=>o.dataset.number)).size,16);
 stage.getBoundingClientRect=()=>({left:0,top:0,width:400,height:500});
 const item=objects[0];
 Object.defineProperty(item,'offsetWidth',{value:80});Object.defineProperty(item,'offsetHeight',{value:80});
 item.getBoundingClientRect=()=>({left:14,top:17.5,width:80,height:80});
 function dragEvent(el,type,x,y,id=1){const e=new w.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y});Object.defineProperties(e,{pointerId:{value:id},isPrimary:{value:id===1},pointerType:{value:'touch'}});el.dispatchEvent(e);}
 dragEvent(item,'pointerdown',54,57.5);dragEvent(item,'pointermove',350,462);dragEvent(item,'pointerup',350,462);
 let layout=JSON.parse(w.localStorage.getItem('cheersboat-journal-layout-v1'));assert.equal(layout[0].pile,true);
 w.nauticOpenLogbook();await wait();assert.ok(get('nauticLogbookStage').querySelector('[data-number="01"]').classList.contains('logbook-piled'));
 const recovered=get('nauticLogbookStage').querySelector('[data-number="01"]');
 recovered.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true,cancelable:true}));
 layout=JSON.parse(w.localStorage.getItem('cheersboat-journal-layout-v1'));assert.equal(layout[0].pile,false);
 // Keep the 0.4.615 layout in its original physical place; allow new moves on the wall.
 const legacy=w.NauticLogbookLayout.restore(JSON.stringify([{id:1,x:.4,y:.5,z:1,pile:false}]))[0];
 assert.equal(legacy.y,.63);assert.equal(legacy.scale,1);
 const full=get('nauticLogbookStage');full.getBoundingClientRect=()=>({left:0,top:0,width:400,height:500});
 recovered.getBoundingClientRect=()=>({left:80,top:210,width:80,height:80});
 dragEvent(recovered,'pointerdown',120,250);dragEvent(recovered,'pointermove',125,50);dragEvent(recovered,'pointerup',125,50);
 layout=JSON.parse(w.localStorage.getItem('cheersboat-journal-layout-v1'));assert.ok(layout[0].y<.26);
 // Pinch from the object onto the surrounding desk: resize and remember it.
 dragEvent(recovered,'pointerdown',100,50);dragEvent(full,'pointerdown',140,50,2);
 dragEvent(full,'pointermove',80,50);dragEvent(full,'pointermove',160,50,2);
 dragEvent(full,'pointerup',160,50,2);dragEvent(full,'pointerup',80,50);
 layout=JSON.parse(w.localStorage.getItem('cheersboat-journal-layout-v1'));assert.ok(Math.abs(layout[0].scale-2)<.01);
 w.nauticOpenLogbook();await wait();
 const resized=get('nauticLogbookStage').querySelector('[data-number="01"]');assert.equal(resized.style.getPropertyValue('--logbook-scale'),'2');
 resized.dispatchEvent(new w.KeyboardEvent('keydown',{key:'-',bubbles:true,cancelable:true}));layout=JSON.parse(w.localStorage.getItem('cheersboat-journal-layout-v1'));assert.ok(layout[0].scale<2);
 const css=fs.readFileSync(assets+'nautic-dashboard.css','utf8');assert.match(css,/html\.nautic-screen-insets #dialog\.nautic-logbook-layout\s*\{[^}]*max-height:none!important/);

 const dialled=[];w.nativeCall=(name,...args)=>{if(name==='directContactCall'){dialled.push(args);return true;}return false;};w.dialog.close=()=>w.dialog.removeAttribute('open');
 w.openEmergency('contacts');d.querySelector('[data-recent="0"]').click();get('emAction').click();assert.equal(dialled[0][0],'0100000000');assert.equal(dialled[0][1],false);assert.equal(w.dialog.open,false);
 w.openEmergency('contacts');d.querySelector('[data-recent="0"]').click();get('emSpeakerAction').click();assert.equal(dialled[1][0],'0100000000');assert.equal(dialled[1][1],true);assert.equal(w.dialog.open,false);
 w.openEmergency('urgent');const sosTest=get('emPhone').value;w.callNumber=(n)=>dialled.push([n]);get('emPhone').value='112';get('emAction').click();assert.equal(dialled[2][0],sosTest);assert.notEqual(dialled[2][0],'112');
 // Swipe dismisses only a CheersBoat entry and fills the 12 slots from older outgoing calls.
 w.phoneHistory=Array.from({length:15},(_,i)=>({label:'Call '+i,number:'06000000'+String(i).padStart(2,'0')}));
 w.openEmergency('contacts');
 assert.equal(d.querySelectorAll('[data-recent]').length,12);
 const first=d.querySelector('[data-recent="0"]');first.click();
 const swipe=d.querySelector('[data-recent="0"]');
 function pointer(el,type,x,y=0){const e=new w.Event(type,{bubbles:true,cancelable:true});Object.assign(e,{button:0,isPrimary:true,pointerId:1,clientX:x,clientY:y});el.dispatchEvent(e);}
 pointer(swipe,'pointerdown',100);pointer(swipe,'pointermove',20);pointer(swipe,'pointerup',20);swipe.click();
 assert.equal(get('emPhone').value,'','dismissed selected number must not be dialled');
 assert.equal(d.querySelectorAll('[data-recent]').length,12);
 assert.ok(d.querySelector('[data-recent="11"]').textContent.includes('0600000012'));
 assert.ok(!get('recentCalls').textContent.includes('0600000000'));
 w.openEmergency('contacts');assert.ok(!get('recentCalls').textContent.includes('0600000000'));
 const next=d.querySelector('[data-recent="0"]');pointer(next,'pointerdown',10);pointer(next,'pointerup',15,90);
 assert.ok(get('recentCalls').textContent.includes('0600000001'),'vertical scroll must not dismiss');
 get('favoriteCallSettings').click();get('restoreRecentCalls').click();assert.ok(get('recentCalls').textContent.includes('0600000000'));
 const java=fs.readFileSync('app/src/main/java/fr/nautic/test/MainActivity.java','utf8');
 assert.match(java,/CallLog\.Calls\.TYPE\+"=\?",new String\[\]\{String\.valueOf\(CallLog\.Calls\.OUTGOING_TYPE\)\}/);
 console.log('PASS actual emergency, recent calls and logbook dynamic captions in FR/EN/NL; private names unchanged.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>dom.window.close());
