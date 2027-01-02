const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const assets='app/src/main/assets/';
const dom=new JSDOM('<div id="app"><header><div class="brand"><i>CheersBoat</i></div></header></div><dialog id="dialog"><div class="dialogTop"><h2 id="heading"></h2><button id="dialogClose">✕</button></div><div id="dialogContent"></div></dialog>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
(async()=>{
 const w=dom.window,d=w.document,get=id=>d.getElementById(id);
 const modal=(heading,body)=>{get('dialog').classList.remove('nautic-phone-dialog');get('dialog').querySelector('.dialogTop #favoriteCallSettings')?.remove();get('heading').textContent=heading;get('dialogContent').innerHTML=body;get('dialog').setAttribute('open','');};
 Object.assign(w,{native:null,tr:fr=>fr,objectLabel:(id,fallback)=>w.NauticCatalog?.text(id,'name','fr')||fallback,get,$:get,dialog:get('dialog'),openModal:modal,modal,esc:s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),state:{testMode:true,contacts:[],recentCalls:[]},phoneHistory:[{label:'Secours 112',number:'0100000000'}],resolveEmergencyAddress:()=>Promise.resolve(''),messageFor:()=>'',nativeCall:()=>false,callNumber:()=>assert.fail('never place calls in translation tests'),smsNumber:()=>assert.fail('never send SMS'),points:[{},{}],travel:1250,recording:false,updateLog(){},startGps(){},exportCsv(){},persist(){}});
 const load=name=>w.eval(fs.readFileSync(assets+name,'utf8'));
 load('nautic-units.js');load('nautic-object-numbers.js');load('nautic-ui-language.js');load('nautic-first-aid.js');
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
  // First aid is local and must not interfere with the test-mode emergency call.
  const callValue=get('emPhone').value,callLabel=get('emAction').textContent;
  assert.equal(get('emFirstAidToggle').textContent,w.NauticCatalog.text(1128,'name',lang));
  assert.equal(get('emFirstAidPanel').hidden,true);
  const originalFetch=w.fetch;w.fetch=()=>assert.fail('first aid must not fetch');
  get('emFirstAidToggle').click();await wait();w.fetch=originalFetch;
  assert.equal(get('emFirstAidPanel').hidden,false);
  assert.equal(get('emFirstAidToggle').getAttribute('aria-expanded'),'true');
  assert.equal(get('emFirstAidPanel').querySelectorAll('details').length,12);
  assert.equal(get('emFirstAidPanel').lang,lang==='fr'?'fr':'en');
  assert.ok(Array.from(get('emFirstAidPanel').querySelectorAll('a')).every(a=>a.protocol==='https:'));
  assert.ok(get('emFirstAidPanel').textContent.includes('100'));
  assert.ok(get('emFirstAidPanel').textContent.includes('120'));
  assert.equal(get('emPhone').value,callValue);
  assert.equal(get('emAction').textContent,callLabel);
  get('emFirstAidPanel').querySelector('.nautic-aid-back').click();
  assert.equal(get('emFirstAidPanel').hidden,true);
  assert.equal(d.activeElement,get('emAction'));
  d.querySelector('[data-target="4"]').click();await wait();assert.equal(get('emAction').textContent,expected[2]);
  w.openEmergency('contacts');await wait();assert.equal(get('emFirstAidHost'),null);get('favoriteCallSettings').click();await wait();assert.equal(get('nauticPhoneRole').textContent,w.NauticCatalog.uiText('Choisir le composeur par défaut',lang));assert.ok(get('favoriteCallOptions').textContent.includes(w.NauticCatalog.uiText('Android : Applications → Applis par défaut → Composeur (ou Application Téléphone) → CheersBoat. Pour annuler, sélectionner le composeur d’origine. Le réglage numéro de l’appelant et spam est indépendant.',lang)));assert.equal(get('emSelected').textContent,'☎');assert.ok(get('favoriteCallSettings').parentElement.classList.contains('dialogTop'));assert.equal(get('emAction').parentElement,get('emContacts').parentElement);assert.equal(get('emSpeakerAction').parentElement,get('emAction').parentElement);assert.equal(get('emSpeakerAction').textContent,w.NauticCatalog.uiText('🔊 Avec HP',lang));assert.ok(!get('dialogContent').textContent.includes('Appels directs aux numéros réels.'));assert.equal(get('emAction').textContent,expected[4]);
  d.querySelector('[data-recent="0"]').click();await wait();assert.equal(get('emSelected').textContent,'☎ Secours 112','real contact name must not be translated');assert.equal(get('emPhone').value,'0100000000');assert.equal(get('emPhone').readOnly,false);
  w.openLog();await wait();assert.ok(get('dialogContent').textContent.includes(expected[5]));assert.ok(get('dialogContent').textContent.includes(expected[6]));assert.equal(get('recordBtn').textContent,expected[7]);
  get('recordBtn').click();await wait();assert.equal(get('recordBtn').textContent,expected[8]);get('recordBtn').click();await wait();
 }
 // The full-screen desk preserves arranged sizes but has no handles or numbering.
 load('nautic-logbook-layout.js');w.nauticOpenLogbook();await wait();
 let stage=get('nauticLogbookStage'),objects=[...stage.querySelectorAll('.logbook-object')];
 assert.ok(get('dialog').classList.contains('nautic-logbook-layout'));assert.equal(objects.length,16);assert.equal(stage.querySelector('.logbook-cabin-image').getAttribute('src'),'journal-cabin.webp');
 assert.equal(get('recordBtn'),null,'no accidental tool commands on the movable desk');
 assert.equal(new Set(objects.map(o=>o.dataset.number)).size,16);
 assert.equal(stage.querySelector('.logbook-resize-handle,.logbook-reserve'),null);
 assert.ok(get('dialog').classList.contains('logbook-lamp-off'));
 assert.ok(stage.querySelector('.logbook-watch-face').style.getPropertyValue('--hour-angle').endsWith('deg'));
 const storageKey='cheersboat-journal-layout-v1';
 const layout=()=>JSON.parse(w.localStorage.getItem(storageKey));
 const getItem=id=>stage.querySelector('[data-number="'+String(id).padStart(2,'0')+'"]');
 const measure=()=>{stage.getBoundingClientRect=()=>({left:0,top:0,width:400,height:500});};
 measure();
 function dragEvent(el,type,x,y,id=1){const e=new w.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y});Object.defineProperties(e,{pointerId:{value:id},isPrimary:{value:id===1},pointerType:{value:'touch'}});el.dispatchEvent(e);}
 function keyboard(el,key){el.dispatchEvent(new w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));}
 // A WebView compatibility click may land on the newly opened parchment
 // after pointerup if the originating object lies under it.
 const compass=getItem(1);
 dragEvent(compass,'pointerdown',240,330);dragEvent(compass,'pointerup',240,330);
 let parchment=stage.querySelector('.logbook-parchment');assert.ok(parchment);
 const tapClick=target=>target.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:240,clientY:330}));
 tapClick(parchment);assert.equal(stage.querySelector('.logbook-parchment'),parchment,'opening touch must not close the new folio');
 dragEvent(parchment,'pointerdown',240,330);dragEvent(parchment,'pointerup',240,330);tapClick(parchment);
 assert.equal(stage.querySelector('.logbook-parchment'),null,'a second deliberate tap still closes it');
 const item=getItem(2);
 item.getBoundingClientRect=()=>({left:80,top:265,width:60,height:60});
 const original=Number(item.style.getPropertyValue('--logbook-scale'));
 dragEvent(item,'pointerdown',110,295);dragEvent(item,'pointermove',350,462);dragEvent(item,'pointerup',350,462);
 assert.equal(layout()[1].pile,true);
 assert.ok(Number(item.style.getPropertyValue('--logbook-scale'))>original,'nearer objects appear slightly bigger');
 assert.equal(stage.querySelector('.logbook-folio'),null,'drag must not open');
 const savedScale=Number(item.style.getPropertyValue('--logbook-scale'));
 w.nauticOpenLogbook();await wait();stage=get('nauticLogbookStage');measure();
 assert.equal(stage.querySelectorAll('.logbook-cabin-image').length,1,'cabin image survives reopening');
 const recovered=getItem(2);assert.ok(recovered.classList.contains('logbook-piled'));
 assert.equal(Number(recovered.style.getPropertyValue('--logbook-scale')),savedScale,'no cumulative scaling after reopen');
 keyboard(recovered,'ArrowUp');assert.equal(layout()[1].pile,false);
 recovered.getBoundingClientRect=()=>({left:80,top:210,width:80,height:80});
 dragEvent(recovered,'pointerdown',120,250);dragEvent(recovered,'pointermove',125,50);dragEvent(recovered,'pointerup',125,50);
 assert.ok(layout()[1].y<.26);assert.ok(Number(recovered.style.getPropertyValue('--logbook-scale'))<original);
 const before=layout()[1];
 dragEvent(recovered,'pointerdown',100,50);dragEvent(stage,'pointerdown',140,50,2);
 dragEvent(stage,'pointermove',80,50);dragEvent(stage,'pointermove',160,50,2);
 dragEvent(stage,'pointerup',160,50,2);dragEvent(stage,'pointerup',80,50);
 keyboard(recovered,'-');assert.deepEqual(layout()[1],before);
 for(const id of [3,12,14]){const fixed=getItem(id),before=layout()[id-1];assert.ok(fixed.classList.contains('logbook-fixed'));dragEvent(fixed,'pointerdown',100,50);dragEvent(fixed,'pointermove',180,190);dragEvent(fixed,'pointerup',180,190);keyboard(fixed,'ArrowLeft');assert.deepEqual(layout()[id-1],before);}
 // The visible rather than transparent bounds reach both edges, including the lantern.
 const lamp=getItem(11);
 Object.defineProperties(lamp,{offsetWidth:{value:200},offsetHeight:{value:200}});
 lamp.getBoundingClientRect=()=>({left:20,top:80,width:200,height:200});
 dragEvent(lamp,'pointerdown',120,180);dragEvent(lamp,'pointermove',0,180);dragEvent(lamp,'pointerup',0,180);
 assert.ok(Math.abs(parseFloat(lamp.style.left)-14.6)<.01,'leftmost visible lantern silhouette meets the edge');
 assert.equal(get('dialog').style.getPropertyValue('--lamp-x'),lamp.style.left);
 assert.ok(get('dialog').style.getPropertyValue('--lamp-y').endsWith(' + var(--lamp-size) * .045)'));
 assert.ok(Math.abs(parseFloat(get('dialog').style.getPropertyValue('--lamp-y').slice(5))-parseFloat(lamp.style.top))<.001);
 assert.equal(get('dialog').style.getPropertyValue('--lamp-scale'),lamp.style.getPropertyValue('--logbook-scale'));
 lamp.getBoundingClientRect=()=>({left:-41.6,top:80,width:200,height:200});
 dragEvent(lamp,'pointerdown',58.4,180);dragEvent(lamp,'pointermove',400,180);dragEvent(lamp,'pointerup',400,180);
 assert.ok(Math.abs(parseFloat(lamp.style.left)-85.4)<.01,'rightmost visible lantern silhouette meets the edge');
 assert.equal(layout()[10].pile,false);
 assert.equal(w.NauticLogbookLayout.pileZone(1,.95),false,'edge drops are not automatically stacked');
 const legacy=w.NauticLogbookLayout.restore(JSON.stringify([{id:1,x:.4,y:.5,z:1,pile:false}]))[0];
 assert.equal(legacy.y,.63);assert.equal(legacy.scale,1);
 keyboard(getItem(11),'Enter');assert.ok(get('dialog').classList.contains('logbook-lamp-on'));
 w.localStorage.setItem('cheersboat-journal-notes-v1',JSON.stringify({'2001-02-03':'Note ancienne','2001-02-02':'Note précédente'}));
 keyboard(getItem(8),'Enter');const book=stage.querySelector('.logbook-open-book');assert.ok(book);assert.ok(getItem(8).classList.contains('logbook-book-hidden'));
 const entry=book.querySelector('textarea');entry.value='Test local';entry.dispatchEvent(new w.Event('input'));
 // Inline native microphone, with no keyboard and no Google activity.
 let speechRequest,stopped=null,cancelled=null,consent=false;
 w.NauticAndroid={logbookDictate:(token,lang,allowStandard)=>{speechRequest={token,lang,allowStandard};},logbookDictationStop:token=>{stopped=token;},logbookDictationCancel:token=>{cancelled=token;}};
 w.confirm=()=>consent;
 const dictate=book.querySelector('#logbookDictate'),write=book.querySelector('#logbookKeyboard'),speechStatus=book.querySelector('.logbook-dictation-status');
 const reply=(state,text='')=>w.nauticLogbookDictated(JSON.stringify({token:speechRequest.token,state,text}));
 assert.ok(write);assert.equal(write.textContent,'Écrire');assert.notEqual(d.activeElement,entry,'opening the book does not summon the keyboard');
 entry.setSelectionRange(entry.value.length,entry.value.length);write.click();assert.equal(d.activeElement,entry,'quill gives explicit access to the keyboard');
 dictate.click();assert.ok(speechRequest);assert.equal(speechRequest.allowStandard,false);assert.notEqual(d.activeElement,entry);
 assert.equal(dictate.getAttribute('aria-pressed'),'true');
 assert.equal(reply('listening'),true);assert.ok(speechStatus.textContent.includes('écoute'));
 assert.equal(reply('partial','pas encore validé'),true);assert.equal(speechStatus.textContent,'pas encore validé');assert.equal(entry.value,'Test local','partials must never modify the saved note');
 dictate.click();assert.equal(stopped,speechRequest.token);
 assert.equal(reply('processing'),true);assert.equal(dictate.disabled,true);
 assert.equal(w.nauticLogbookDictated(JSON.stringify({token:'stale',text:'wrong'})),false);
 assert.equal(reply('result','dictée'),true);
 assert.equal(entry.value,'Test local dictée');assert.notEqual(d.activeElement,entry);
 assert.equal(dictate.disabled,false);assert.equal(dictate.getAttribute('aria-pressed'),'false');
 assert.equal(Object.values(JSON.parse(w.localStorage.getItem('cheersboat-journal-notes-v1'))).includes('Test local dictée'),true);
 // The quill remains accessible during recognition; switching to manual
 // writing rejects both a pending partial and a subsequent final callback.
 dictate.click();reply('partial','brouillon ignoré');const interrupted=speechRequest.token;
 write.click();assert.equal(cancelled,interrupted);assert.equal(d.activeElement,entry);
 assert.equal(reply('result','ne pas insérer'),false);assert.equal(entry.value,'Test local dictée');
 assert.equal(dictate.getAttribute('aria-pressed'),'false');
 // Directly tapping the note is a second way to return to the keyboard.
 dictate.click();const tapped=speechRequest.token;entry.focus();assert.equal(cancelled,tapped);assert.equal(d.activeElement,entry);
 entry.value='Test local';entry.dispatchEvent(new w.Event('input'));
 assert.ok(book.querySelector('.logbook-writing-quill'));
 // An unavailable offline engine must not switch to a network-capable service
 // before the user chooses the labelled fallback and explicitly confirms.
 dictate.click();assert.equal(speechRequest.allowStandard,false);reply('local-unavailable');
 assert.equal(dictate.textContent,'Service Android');assert.match(speechStatus.textContent,/Internet/);
 const unavailableToken=speechRequest.token;dictate.click();assert.equal(speechRequest.token,unavailableToken,'declining consent never starts the standard recognition service');
 consent=true;dictate.click();assert.equal(speechRequest.allowStandard,true);assert.notEqual(speechRequest.token,unavailableToken);reply('no-match');
 assert.equal(entry.value,'Test local');assert.equal(dictate.disabled,false);
 // Repeated dictation starts locally again; turn-page cancellation must reject
 // delayed results, so no transcription spills into a different diary date.
 dictate.click();assert.equal(speechRequest.allowStandard,false);const abandonedToken=speechRequest.token;

 assert.ok(book.classList.contains('logbook-history-book'));assert.ok(get('dialog').classList.contains('logbook-history-open'));
 assert.equal(book.querySelector('.logbook-date-leaf'),null,'no visible navigation buttons');
 assert.equal(book.dataset.page,'0');
 function touchEvent(el,type,x,y,id=1){const t={identifier:id,clientX:x,clientY:y,target:el};const e=new w.Event(type,{bubbles:true,cancelable:true});Object.defineProperties(e,{touches:{value:type==='touchend'||type==='touchcancel'?[]:[t]},changedTouches:{value:[t]}});el.dispatchEvent(e);return e;}
 function turnPage(el,from,to,y=160){touchEvent(el,'touchstart',from,y);touchEvent(el,'touchmove',to,y);touchEvent(el,'touchend',to,y);}
 turnPage(book,320,120);assert.equal(book.dataset.page,'0','left swipe cannot go beyond the latest page');
 const fixedTitle=book.querySelector('h3'),fixedObject=book.querySelector('.logbook-dictate');
 touchEvent(book,'touchstart',120,160);touchEvent(book,'touchmove',320,160);assert.equal(fixedTitle.style.transform,'');assert.equal(fixedObject.style.transform,'');assert.equal(book.querySelector('.logbook-spread').style.transform,'');touchEvent(book,'touchend',320,160);
 assert.equal(cancelled,abandonedToken);assert.equal(w.nauticLogbookDictated(JSON.stringify({token:abandonedToken,state:'result',text:'wrong day'})),false);delete w.NauticAndroid;
 assert.equal(book.dataset.page,'1');assert.equal(book.querySelector('textarea').value,'Note ancienne');
 const older=book.querySelector('textarea');older.value='Note ancienne modifiée';older.dispatchEvent(new w.Event('input'));
 turnPage(book,120,320);assert.equal(book.dataset.page,'2');assert.equal(book.querySelector('textarea').value,'Note précédente');
 turnPage(book,120,320);assert.equal(book.dataset.page,'2','no wraparound at oldest history');
 turnPage(book,320,120);assert.equal(book.dataset.page,'1');assert.equal(book.querySelector('textarea').value,'Note ancienne modifiée');
 touchEvent(book,'touchstart',180,100);touchEvent(book,'touchmove',184,230);touchEvent(book,'touchend',184,230);assert.equal(book.dataset.page,'1','vertical scroll must not turn a page');
 touchEvent(book,'touchstart',320,160);touchEvent(book,'touchmove',120,160);touchEvent(book,'touchcancel',120,160);assert.equal(book.dataset.page,'1','cancelled gesture must not turn a page');
 turnPage(book,320,120);assert.equal(book.dataset.page,'0');assert.equal(book.querySelector('textarea').value,'Test local');

 book.querySelector('.logbook-clasp').click();assert.ok(!getItem(8).classList.contains('logbook-book-hidden'));assert.equal(stage.querySelector('.logbook-open-book'),null);
 const day=new Date();day.setDate(day.getDate()-1);day.setHours(12,0,0,0);const t=day.getTime(),dayKey=[day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');
 const from={lat:47.5,lon:2.7,t},to={lat:47.5002,lon:2.7,t:t+20000};
 assert.equal(w.NauticLogbookLayout.recordLeg(from,to,22,126,750,{temperature_2m:8,wind_speed_10m:14,wind_direction_10m:90,weather_code:3},t),true);
 assert.equal(w.NauticLogbookLayout.recordLeg(from,to,22,126,750),false,'duplicate leg must not double count');
 assert.equal(w.NauticLogbookLayout.recordLeg(to,{...to,t:t+2000000},22,126,750),false,'an unobserved long gap is not navigation');
 assert.equal(w.NauticLogbookLayout.dayRecords()[dayKey].distance,22);
 let previewToken;w.NauticAndroid={journalCaptureCounts:()=>JSON.stringify({[dayKey]:{photos:4,videos:2}}),journalDayPreview:(token,date,gps)=>{if(date===dayKey){previewToken=token;assert.equal(gps,true);}}};
 keyboard(getItem(8),'Enter');assert.equal(stage.querySelector('textarea').value,'Test local');
 const calendarBook=stage.querySelector('.logbook-history-book');turnPage(calendarBook,120,320);
 assert.equal(calendarBook.querySelector('[data-day-field=fuel]').placeholder,'126');assert.equal(calendarBook.querySelector('meter').value,126);assert.equal(calendarBook.querySelector('[data-day-value=photos]').textContent,'4');assert.equal(calendarBook.querySelector('[data-day-value=videos]').textContent,'2');assert.match(calendarBook.textContent,/GPS/);
 for(const field of ['photos','videos','navigation','departure','arrival'])assert.equal(calendarBook.querySelector('[data-day-field='+field+']'),null);
 assert.match(calendarBook.querySelector('[data-day-value=wind]').textContent,/14/);assert.match(calendarBook.querySelector('[data-day-value=weather]').textContent,/8/);
 assert.ok(calendarBook.querySelector('[data-day-field=oilChange]').compareDocumentPosition(calendarBook.querySelector('[data-day-value=photos]'))&w.Node.DOCUMENT_POSITION_FOLLOWING);
 w.nauticJournalDayPreview(JSON.stringify({token:previewToken,departure:'BRIARE',arrival:'Ousson',media:[{kind:'photo',image:'data:image/jpeg;base64,AAAA'},{kind:'video',image:'data:image/jpeg;base64,AAAA'}]}));
 assert.match(calendarBook.querySelector('[data-day-value=departure]').textContent,/BRIARE/);assert.equal(calendarBook.querySelectorAll('.logbook-media-thumb').length,2);assert.ok(calendarBook.querySelector('.logbook-video-mark'));
 calendarBook.querySelector('.logbook-calendar-button').click();const calendar=calendarBook.querySelector('.logbook-calendar');
 assert.equal(calendar.hidden,false);assert.ok(calendar.querySelector('button.logbook-calendar-marked[title="'+dayKey+'"]'));
 calendar.querySelector('button[title="'+dayKey+'"]').click();assert.equal(calendar.hidden,true);assert.equal(calendarBook.dataset.page,'1');
 turnPage(calendarBook,320,120);assert.equal(calendarBook.querySelector('textarea').value,'Test local');
 // Every date is selectable; only a populated date is marked and retained.
 calendarBook.querySelector('.logbook-calendar-button').click();
 const blank=Array.from(calendar.querySelectorAll('button[title]')).find(b=>/^\d{4}-\d{2}-\d{2}$/.test(b.title)&&!b.classList.contains('logbook-calendar-marked')&&!b.classList.contains('logbook-calendar-today'));
 assert.ok(blank);assert.equal(blank.disabled,false);const blankKey=blank.title;blank.click();
 const selected=stage.querySelector('.logbook-history-book');assert.equal(selected.querySelector('textarea').value,'');
 const fuel=selected.querySelector('[data-day-field=fuel]');fuel.value='123';fuel.dispatchEvent(new w.Event('input'));
 const oil=selected.querySelector('[data-day-field=oilChange]');oil.value='2027-05-01';oil.dispatchEvent(new w.Event('input'));
 selected.querySelector('.logbook-calendar-button').click();
 assert.ok(selected.querySelector('.logbook-calendar-marked[title="'+blankKey+'"]'));
 selected.querySelector('.logbook-clasp').click();keyboard(getItem(8),'Enter');
 const resumed=stage.querySelector('.logbook-history-book');resumed.querySelector('.logbook-calendar-button').click();
 const savedDate=resumed.querySelector('.logbook-calendar-marked[title="'+blankKey+'"]');assert.ok(savedDate);savedDate.click();
 assert.equal(resumed.querySelector('[data-day-field=fuel]').value,'123');assert.equal(resumed.querySelector('[data-day-field=oilChange]').value,'2027-05-01');
 delete w.NauticAndroid;get('dialog').dispatchEvent(new w.Event('close'));assert.equal(stage.querySelector('.logbook-open-book'),null);assert.ok(!getItem(8).classList.contains('logbook-book-hidden'));assert.ok(get('dialog').classList.contains('logbook-lamp-off'));
 keyboard(getItem(12),'Enter');assert.ok(stage.querySelector('.logbook-folio').textContent.includes('Veille de bord'));
 keyboard(getItem(2),'Enter');const distanceFolio=stage.querySelector('.logbook-folio');assert.equal(distanceFolio.dataset.page,'0');turnPage(distanceFolio,120,320);assert.equal(distanceFolio.dataset.page,'1');assert.match(distanceFolio.textContent,/Distance GPS/);turnPage(distanceFolio,320,120);assert.equal(distanceFolio.dataset.page,'0');
 // Route history spans every saved GPS point, with only the current spread mounted.
 w.points=Array.from({length:45},(_,i)=>({t:1700000000000+i*1000,lat:47+i*.001,lon:2}));
 keyboard(getItem(13),'Enter');const route=stage.querySelector('.logbook-history-book');
 assert.ok(route);assert.ok(route.textContent.includes('Route inscrite'));assert.equal(route.dataset.page,'0');
 const firstSpread=route.textContent;assert.ok(route.querySelectorAll('.logbook-line').length<45);
 turnPage(route,120,320);assert.equal(route.dataset.page,'1');assert.notEqual(route.textContent,firstSpread);
 turnPage(route,320,120);assert.equal(route.textContent,firstSpread);assert.equal(w.points.length,45);
 route.querySelector('.logbook-clasp').click();assert.ok(!get('dialog').classList.contains('logbook-history-open'));
 // AIS retains the existing ten-minute freshness rule, with no arbitrary 20-row cap.
 w.nauticAISWatchSeed=()=>Array.from({length:40},(_,i)=>({name:'Vessel '+i,time:Date.now()-i*1000}));
 keyboard(getItem(6),'Enter');const aisBook=stage.querySelector('.logbook-history-book');assert.ok(aisBook.textContent.includes('Vessel 0'));
 turnPage(aisBook,120,320);turnPage(aisBook,120,320);assert.ok(aisBook.textContent.includes('Vessel 39'));
 aisBook.querySelector('.logbook-clasp').click();delete w.nauticAISWatchSeed;

 // The parchment contains the existing MP4 archive and composer, not a separate fake menu.
 const opened=[];w.NauticAndroid={postcardVideoList:()=>JSON.stringify(Array.from({length:7},(_,i)=>({id:'pc-'+(i+1),name:i===0?'Briare':'Carte '+(i+1),date:1700000000000,km:10,seconds:48,bytes:1000000}))),postcardVideoOpen:id=>opened.push(id)};
 load('nautic-postcard-live.js');
 keyboard(getItem(4),'Enter');assert.ok(get('dialog').classList.contains('nautic-logbook-layout'));
 assert.ok(stage.querySelector('.logbook-postcards #postcardVideoArchive').textContent.includes('Briare'));
 stage.querySelector('.postcard-video-row').click();assert.deepEqual(opened,['pc-1']);
 const postcardFolio=stage.querySelector('.logbook-folio');turnPage(postcardFolio.querySelector('.postcard-video-row'),120,320);assert.ok(get('postcardVideoArchive').textContent.includes('Carte 4'));assert.equal(postcardFolio.dataset.page,'1');turnPage(postcardFolio,320,120);assert.ok(get('postcardVideoArchive').textContent.includes('Briare'));
 get('postcardVideoNew').click();assert.ok(stage.querySelector('.logbook-postcards #postcardScenarioText'));
 get('postcardScenarioBack').click();assert.ok(get('postcardVideoArchive').textContent.includes('Briare'));turnPage(postcardFolio,120,320);assert.equal(postcardFolio.dataset.page,'1','returning to archive must not duplicate gesture handlers');
 get('postcardVideoBack').click();assert.equal(stage.querySelector('.logbook-folio'),null);
 delete w.NauticAndroid;
 const speechJava=fs.readFileSync('app/src/main/java/fr/nautic/test/LogbookSpeechController.java','utf8'),activity=fs.readFileSync('app/src/main/java/fr/nautic/test/MainActivity.java','utf8');
 assert.match(speechJava,/SpeechRecognizer\.createOnDeviceSpeechRecognizer/);assert.match(speechJava,/SpeechRecognizer\.createSpeechRecognizer/);assert.match(speechJava,/EXTRA_PREFER_OFFLINE,true/);
 assert.match(speechJava,/void pause\(\).*finish\("cancelled",""\)/);assert.match(activity,/logbookSpeech\.start\(token,language,allowStandard\)/);assert.doesNotMatch(activity,/startActivityForResult\(intent,LOGBOOK_DICTATION\)/);
 const css=fs.readFileSync(assets+'nautic-dashboard.css','utf8');assert.match(css,/logbook-history-book\{[^}]*inset:0;[^}]*background:#352319 url\('journal-history.webp'\) center\/100% 100%/);assert.match(css,/html\.nautic-screen-insets #dialog\.nautic-logbook-layout\s*\{[^}]*max-height:none!important/);
 assert.ok(!fs.readFileSync(assets+'style.css','utf8').includes('.logbook-object::after{content:attr(data-number)'));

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
