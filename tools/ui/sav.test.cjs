const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="app"><header><div id="nauticHeaderControls"><button id="nauticSettingsButton">Paramètres</button><button id="nauticExitButton">Réduire</button></div><button id="clock">12:00<small id="clockDate">16/12</small></button></header><button id="mapRecenter">Carte</button><button id="aisTrafficStatus">AIS</button><input id="settingAisMinimumMove" value="secret"><button id="unrelated">Autre action</button><button id="boatCard" class="card">Bateau</button><section id="cam1Card" class="camCard" role="button">Camera</section></div><dialog><button id="dialogClose">Fermer</button><button id="settingsSave">Enregistrer</button></dialog>',{runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window,d=w.document,calls=[],native=[];let parent=0,closed=0;
 const ref=id=>d.getElementById(id);
 const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
 const nodes=[[54,'mapRecenter',rect(45,50,48,38)],[945,'aisTrafficStatus',rect(104,50,48,38)],[961,'settingAisMinimumMove',rect(45,140,170,28)],[813,'dialogClose',rect(110,90,90,48)],[873,'settingsSave',rect(220,90,90,48)],[32,'boatCard',rect(230,40,130,92)],[41,'cam1Card',rect(230,160,130,92)]].map(([number,id,r])=>({node:ref(id),number,id,r}));
 for(const {node,r} of nodes)node.getBoundingClientRect=()=>r;
 ref('unrelated').getBoundingClientRect=()=>rect(45,90,100,35);
 w.NauticAndroid={setSavSelectionActive:(...args)=>native.push(args),openSavFeedback:(...args)=>{assert.equal(w.NauticSAV.isActive(),false,'one-shot hides before native form');assert.equal(d.querySelector('.nautic-sav-layer'),null);calls.push(args)}};
 w.nauticCloseAISPopups=()=>closed++;ref('mapRecenter').onclick=()=>parent++;
 w.eval(fs.readFileSync('app/src/main/assets/nautic-object-numbers.js','utf8'));
 w.eval(fs.readFileSync('app/src/main/assets/nautic-sav.js','utf8'));
 const layer=()=>d.querySelector('.nautic-sav-layer');
 const chip=n=>d.querySelector('.nautic-sav-chip[data-sav-number="'+n+'"]:not([hidden])');
 const dialog=d.querySelector('dialog');dialog.getBoundingClientRect=()=>rect(90,60,350,240);
 const markerRect=el=>rect(...['left','top','width','height'].map(k=>parseFloat(el.style[k])));
 const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 w.NauticSAV.render(nodes);assert.equal(layer(),null,'hidden at startup');
 w.nauticShowSavNumbers();assert.ok(layer());assert.equal(layer().parentElement,d.body);assert.deepEqual(native.at(-1),[true,true]);
 assert.ok(chip(54));assert.ok(chip(945));assert.ok(chip(961));assert.equal(chip(813),null);
 assert.ok(!ref('mapRecenter').contains(chip(54)));assert.ok(!d.querySelector('#app').contains(layer()));
 for(const n of [32,41]){const p=markerRect(chip(n)),r=nodes.find(x=>x.number===n).r;assert.ok(p.right<=r.right&&p.right>=r.right-3&&p.top<=r.top+3,'large control anchored at upper right');assert.ok(p.width>=34&&p.height>=32,'large independent touch area');}
 for(const n of [54,945,961]){
  const p=markerRect(chip(n));const target=nodes.find(x=>x.number===n).r;
  const gap=Math.hypot(Math.max(p.left-target.right,target.left-p.right,0),Math.max(p.top-target.bottom,target.top-p.bottom,0));
  assert.ok(gap<=30,'near the referenced object');
  for(const node of [...nodes.slice(0,3).map(x=>x.node),ref('unrelated')])assert.ok(!overlap(p,node.getBoundingClientRect()),'does not cover a control');
  for(const m of [54,945,961,32,41].filter(x=>x!==n))assert.ok(!overlap(p,markerRect(chip(m))),'no badge overlap');
 }
 ref('mapRecenter').click();assert.equal(parent,1,'ordinary control works with SAV active');assert.ok(layer());
 dialog.setAttribute('open','');w.NauticSAV.render(nodes);assert.equal(layer().parentElement,dialog);assert.equal(chip(813),null);assert.ok(chip(873));assert.equal(chip(54),null);assert.ok(dialog.classList.contains('nautic-sav-context'));assert.deepEqual(native.at(-1),[true,false]);
 dialog.removeAttribute('open');w.NauticSAV.render(nodes);assert.equal(layer().parentElement,d.body);assert.ok(chip(54));assert.ok(!dialog.classList.contains('nautic-sav-context'));
 chip(54).click();assert.deepEqual(calls[0],[54,'mapRecenter','Recentrer la carte et alterner le niveau de zoom']);assert.equal(parent,1);assert.equal(closed,1);assert.deepEqual(native.at(-1),[false,false]);
 w.NauticSAV.render(nodes);assert.equal(layer(),null,'refresh must never restore one-shot selection');
 w.nauticShowSavNumbers();chip(945).click();assert.equal(calls[1][0],945);assert.equal(closed,2);
 w.nauticShowSavNumbers();chip(961).click();assert.ok(!JSON.stringify(calls).includes('secret'));
 w.nauticShowSavNumbers();w.nauticToggleSavNumbers();assert.equal(layer(),null);assert.equal(calls.length,3);
 // A real Android dashboard uses the foreground native layer (including camera views).
 const batches=[];w.NauticAndroid.setSavMarkers=json=>batches.push(JSON.parse(json));
 w.nauticShowSavNumbers();assert.equal(batches.at(-1).markers.length,5,'every visible stable object sent to native foreground');assert.equal(chip(41).style.visibility,'hidden','avoid duplicate WebView badge');
 w.nauticChooseSavNumber('cam1Card');assert.equal(calls.at(-1)[0],41);assert.equal(layer(),null);
 delete w.NauticAndroid.setSavMarkers;
 // Dense overlapping controls: no normal button can force a number to disappear.
 const dense=[];for(let i=0;i<36;i++){const node=d.createElement('button');node.id='dense'+i;d.getElementById('app').append(node);node.getBoundingClientRect=()=>rect(25+(i%6)*48,300+Math.floor(i/6)*30,48,30);dense.push({node,id:node.id,number:1000+i});}
 w.NauticSAV.render(dense);w.nauticShowSavNumbers();
 for(const e of dense)assert.ok(chip(e.number),'every visible numbered object remains visible');
 const positions=dense.map(e=>markerRect(chip(e.number)));for(let i=0;i<positions.length;i++)for(let j=i+1;j<positions.length;j++)assert.ok(!overlap(positions[i],positions[j]),'touch targets remain distinct in dense layout');
 w.NauticSAV.hide();
 // Compact portrait dashboard resembling the Android layout. Passive and duplicate
 // markers must not consume space, and the canonical numbers align with the controls.
 Object.defineProperty(w,'innerWidth',{value:393,configurable:true});Object.defineProperty(w,'innerHeight',{value:840,configurable:true});
 const help=ref('nauticSavHelp');assert.ok(help,'direct help button installed');assert.equal(help.nextElementSibling,ref('nauticSettingsButton'));assert.equal(help.textContent,'?');assert.equal(help.getAttribute('aria-pressed'),'false');
 for(const e of dense)e.node.remove();
 const portrait=[];
 function entry(id,number,r,parent=ref('app'),tag='div'){let node=ref(id);if(!node){node=d.createElement(tag);node.id=id;parent.append(node);}node.getBoundingClientRect=()=>r;if(number!=null)portrait.push({id,number,node,r});return node;}
 entry('nauticHeaderControls',835,rect(265,16,121,22));entry('clock',10,rect(156,6,76,28));entry('clockDate',11,rect(165,24,58,8));entry('nauticVersion',839,rect(72,10,75,12));entry('resourceLoad',967,rect(32,28,95,3));entry('resourceWarning',968,rect(32,31,95,8));
 entry('nauticSettingsButton',20,rect(306,17,34,22));entry('nauticExitButton',21,rect(347,17,34,22));help.getBoundingClientRect=()=>rect(272,17,27,22);
 const slot=entry('nauticCallsSlot',35,rect(132,135,125,70));slot.className='card';const phone=entry('dashboardPhone',811,rect(132,135,125,70),slot,'button');
 const map=entry('mapWrap',40,rect(3,240,387,435));entry('nauticVectorMap',838,rect(3,282,387,393),map);entry('nauticSondeur',836,rect(3,240,387,42),map);
 for(const id of ['mapRecenter','aisTrafficStatus','settingAisMinimumMove','unrelated','boatCard','cam1Card'])ref(id).getBoundingClientRect=()=>rect(0,0,0,0);
 const mapRecenter=ref('mapRecenter');map.append(mapRecenter);entry('mapRecenter',54,rect(340,324,42,42),map,'button');entry('mapLayers',53,rect(340,378,42,42),map,'button');entry('mapShops',976,rect(340,432,42,42),map,'button');
 w.NauticAndroid.setSavMarkers=json=>batches.push(JSON.parse(json));
 w.NauticSAV.render(portrait);help.click();assert.equal(help.getAttribute('aria-pressed'),'true');assert.ok(layer());
 const activeIds=batches.at(-1).markers.map(m=>m.number);
 assert.deepEqual([...activeIds].sort((a,b)=>a-b),[20,21,35,40,53,54,976]);
 for(const n of [10,11,811,835,836,838,839,967,968])assert.equal(chip(n),null,'no badge for passive or redundant '+n);
 const center=p=>[p.left+p.width/2,p.top+p.height/2];
 for(const n of [20,21,53,54,976]){const e=portrait.find(e=>e.number===n);assert.deepEqual(center(markerRect(chip(n))),center(e.r),'aligned marker '+n);}
 for(const n of activeIds){const p=markerRect(chip(n));assert.ok(!overlap(p,help.getBoundingClientRect()),'help button always remains accessible');assert.ok(!overlap(p,ref('clock').getBoundingClientRect()),'clock remains unobstructed');}
 const chartBadge=markerRect(chip(40));assert.ok(chartBadge.top>=282&&chartBadge.bottom<=675,'40 is inside chart rather than on a different card');
 const phoneBadge=markerRect(chip(35));assert.ok(phoneBadge.right<=257&&phoneBadge.right>=254&&phoneBadge.top<=138,'35 uses phone card corner');
 w.nauticChooseSavNumber('clock');assert.ok(layer(),'omitted numbers cannot open a feedback form');
 help.click();assert.equal(layer(),null);assert.equal(help.getAttribute('aria-pressed'),'false');
 help.click();w.nauticChooseSavNumber('nauticSettingsButton');assert.equal(layer(),null);assert.equal(help.getAttribute('aria-pressed'),'false','one-shot resets help toggle');
 // The sonar SAV numbers fit into the reserved gap, never over the buttons.
 const bar=entry('testSonarBar',null,rect(3,240,387,42),ref('nauticSondeur'));bar.className='sondeur-tools';
 const toggle=entry('sondeurToggle',297,rect(244,245,40,32),bar,'button'),gear=entry('sondeurOptions',299,rect(348,245,34,32),bar,'button');
 w.NauticSAV.render(portrait);help.click();
 for(const n of [297,299]){const r=markerRect(chip(n));assert.ok(r.left>=284&&r.right<=348,'sonar number between controls '+n);assert.ok(!overlap(r,toggle.getBoundingClientRect())&&!overlap(r,gear.getBoundingClientRect()));}
 assert.ok(!overlap(markerRect(chip(297)),markerRect(chip(299))));help.click();
 portrait.splice(portrait.findIndex(e=>e.number===297),2);bar.remove();
 // The direct 297 switch owns its square in the main toolbar; the old
 // 1021 stays a catalogue alias and 299 only appears in general settings.
 map.classList.add('nautic-chart-toolbar');
 const toolbar=entry('nauticMapToolbar',null,rect(3,240,387,40),map);
 const sonarSlot=entry('testSonarSlot',null,rect(51,240,48,40),toolbar);sonarSlot.className='chart-toolbar-slot';
 const compassSlot=entry('testCompassSlot',null,rect(3,240,48,40),toolbar);compassSlot.className='chart-toolbar-slot';
 const switchNode=entry('sondeurToggle',297,rect(56,242,38,34),sonarSlot,'button');
 const compass=entry('compass',52,rect(8,242,38,34),compassSlot,'button');
 w.NauticSAV.render(portrait);help.click();assert.equal(chip(1021),null,'historical alias has no duplicate badge');assert.equal(chip(299),null,'advanced settings not on chart');
 for(const n of [52,297]){
  const r=portrait.find(e=>e.number===n).r,p=markerRect(chip(n));
  assert.ok(p.left>=r.left&&p.right<=r.right&&p.top>=r.top&&p.bottom<=r.bottom,'number stays on own square '+n);
  assert.deepEqual(center(p),center(r));
 }
 assert.ok(!batches.at(-1).markers.some(m=>m.number===1021),'no native duplicate');
 assert.ok(markerRect(chip(40)).top>=280,'40 lies below the toolbar');
 const lower=entry('nauticMapLowerToolbar',null,rect(3,680,387,25));const quickIds=['mapQuickWorks','mapQuickSounderAlerts','mapQuickNames','mapQuickShops','mapQuickTransports','mapQuickOtherPOI','mapQuickPitchUp','mapQuickPitchDown'];
 for(let i=0;i<8;i++)entry(quickIds[i],1037+i,rect(4+i*48,681,46,22),lower,'button');w.NauticSAV.render(portrait);
 for(let i=0;i<8;i++){const n=1037+i;assert.ok(chip(n));assert.deepEqual(center(markerRect(chip(n))),center(portrait.find(e=>e.number===n).r),'lower menu badge is centered');}
 const flightIds=['aisTakeoff','aisLanding80','mapFlatten','mapRotate360'],flightNums=[1051,1063,1064,1065];
 for(let i=0;i<flightIds.length;i++)entry(flightIds[i],flightNums[i],rect(348,485+i*44,38,38),map,'button');w.NauticSAV.render(portrait);
 for(const n of flightNums){const target=portrait.find(e=>e.number===n);assert.ok(chip(n));assert.deepEqual(center(markerRect(chip(n))),center(target.r),'flight badge on its own button');target.node.remove();portrait.splice(portrait.indexOf(target),1);}
 portrait.splice(portrait.findIndex(e=>e.number===1037),8);lower.remove();
 map.classList.add('sondeur-deployed');w.NauticSAV.render(portrait);assert.equal(chip(54),null,'no recenter badge behind sonar graph');map.classList.remove('sondeur-deployed');
 const flags=entry('nauticLanguageFlags',null,rect(8,2,146,20));
 const flagIds=['French','English','Dutch','Italian','Spanish','German'],flagNums=[1005,1006,1008,1123,1124,1125];
 for(let i=0;i<6;i++)entry('nauticLanguage'+flagIds[i],flagNums[i],rect(8+i*24,2,20,20),flags,'button');
 w.NauticSAV.render(portrait);for(const n of flagNums){assert.equal(chip(n),null,'no help on language flag '+n);assert.ok(!batches.at(-1).markers.some(m=>m.number===n));}
 for(const n of flagNums)portrait.splice(portrait.findIndex(e=>e.number===n),1);flags.remove();
 // Camera overlay hides chart-only markers, not the camera controls or the toolbar outside the video.
 const camera=entry('mapCameraOverlay',null,rect(4,280,385,390),map);
 entry('mapCameraPreview',46,rect(4,280,385,390),camera);
 entry('mapCameraMedallionToggle',147,rect(341,346,40,40),map,'button');
 entry('aisTakeoff',1051,rect(345,490,40,40),map,'button');
 w.NauticSAV.render(portrait);assert.equal(chip(54),null);assert.equal(chip(40),null);assert.equal(chip(1051),null);assert.ok(chip(46));assert.ok(chip(147));assert.ok(chip(52));
 camera.classList.add('nautic-camera-awaiting');w.NauticSAV.render(portrait);assert.ok(chip(54));assert.ok(chip(40));assert.equal(chip(46),null);assert.equal(chip(147),null);camera.classList.remove('nautic-camera-awaiting');
 camera.hidden=true;w.NauticSAV.render(portrait);assert.ok(chip(54));assert.ok(chip(40));assert.ok(chip(1051));assert.equal(chip(46),null);
 for(const n of [46,147,1051]){const e=portrait.find(e=>e.number===n);e.node.remove();portrait.splice(portrait.indexOf(e),1);}camera.remove();

 help.click();for(const n of [52,297])portrait.splice(portrait.findIndex(e=>e.number===n),1);
 toolbar.remove();map.classList.remove('nautic-chart-toolbar');

 // Modern Android captures the current frame before hiding the UI and blocks a second choice.
 const captures=[];
 w.NauticAndroid.captureSavFeedback=(...args)=>{assert.ok(layer(),'numbers remain visible during frame capture');assert.equal(w.NauticSAV.isActive(),true);captures.push(args);};
 dialog.setAttribute('open','');w.NauticSAV.render(nodes);w.nauticShowSavNumbers();assert.equal(chip(813),null);assert.ok(chip(873));
 chip(873).click();chip(873).click();assert.equal(captures.length,1,'an in-flight capture cannot trigger another report');assert.equal(captures[0][0],873);
 w.NauticSAV.render(nodes);assert.ok(chip(873),'refresh cannot remove the target during capture');
 w.nauticHideSavNumbers();assert.equal(layer(),null,'native completion hides the numbers before the form');
 dialog.removeAttribute('open');w.NauticSAV.render(portrait);help.click();w.nauticChooseSavNumber('nauticSettingsButton');assert.equal(captures.length,2,'a fresh selection works after capture completion');w.nauticHideSavNumbers();
 delete w.NauticAndroid.captureSavFeedback;
 // Local help works without first activating the dashboard. It remains a
 // separate touch target and is reset by the same one-shot selection.
 dialog.setAttribute('open','');w.NauticSAV.render(nodes);assert.equal(layer(),null);
 const localHelp=dialog.querySelector('.nautic-sav-dialog-help');assert.ok(localHelp);assert.equal(localHelp.textContent,'?');assert.equal(localHelp.getAttribute('aria-pressed'),'false');
 localHelp.getBoundingClientRect=()=>rect(390,65,38,38);
 localHelp.click();assert.equal(layer().parentElement,dialog);assert.ok(chip(873));assert.equal(chip(54),null);assert.equal(localHelp.getAttribute('aria-pressed'),'true');assert.ok(!overlap(markerRect(chip(873)),localHelp.getBoundingClientRect()),'dialog help remains reachable');
 chip(873).click();assert.equal(layer(),null);assert.equal(localHelp.getAttribute('aria-pressed'),'false');assert.equal(calls.at(-1)[0],873);
 localHelp.click();localHelp.click();assert.equal(layer(),null);
 dialog.removeAttribute('open');
 const secondary=d.createElement('dialog');secondary.innerHTML='<h3>Sonde</h3><button id="sonarDeviceApply">Appliquer</button>';d.body.append(secondary);
 const apply=secondary.querySelector('button');apply.getBoundingClientRect=()=>rect(120,140,130,38);secondary.getBoundingClientRect=()=>rect(90,60,280,240);
 secondary.setAttribute('open','');w.NauticSAV.render([{node:apply,id:'sonarDeviceApply',number:877}]);const secondaryHelp=secondary.querySelector('.nautic-sav-dialog-help');assert.ok(secondaryHelp);assert.equal(secondaryHelp.parentElement.querySelector('h3').textContent,'Sonde');
 secondaryHelp.click();assert.ok(chip(877));assert.equal(layer().parentElement,secondary);secondaryHelp.click();assert.equal(layer(),null);secondary.remove();
 const message=d.createElement('dialog');message.innerHTML='<p>Information</p><button>Fermer</button>';message.setAttribute('open','');d.body.append(message);w.NauticSAV.render([]);assert.equal(message.querySelector('.nautic-sav-dialog-help'),null,'no help in unnumbered message');message.remove();
 const ext=fs.readFileSync('app/src/main/assets/nautic-extensions.js','utf8');assert.ok(ext.includes('recenter.onclick=()=>{\n window.nauticCloseAISPopups?.();'));
 const java=fs.readFileSync('app/src/main/java/fr/nautic/test/SavFeedback.java','utf8'),notes=fs.readFileSync('app/src/main/java/fr/nautic/test/NotesPad.java','utf8'),main=fs.readFileSync('app/src/main/java/fr/nautic/test/MainActivity.java','utf8');
 assert.ok(java.includes('SAV_EMAIL="nauticrescue@gmail.com"'));assert.ok(java.includes('Intent.ACTION_SENDTO'));assert.ok(java.includes('Satisfaction générale :'));
 assert.ok(java.includes('title.setText("SAV CheersBoat · "+number)'));assert.ok(java.includes('helpView.setTextColor(0xffffdf54)'));assert.ok(java.includes('comment.setBackground(background(activity,Color.WHITE'));assert.ok(java.includes('new LinearLayout.LayoutParams(-1,dp(activity,88))'));assert.ok(java.includes('dp(a,36),dp(a,32)'));assert.ok(java.includes('window.setLayout(window.getAttributes().width,Math.min(dp(activity,520)'));
 assert.ok(java.includes('panel.addView(scroll,new LinearLayout.LayoutParams(-1,-2))'));assert.ok(java.includes('scroll.setLayoutParams(new LinearLayout.LayoutParams(-1,0,1))'));
 assert.ok(java.includes('page.addView(ratings,new LinearLayout.LayoutParams(-1,-2))'));
 // SAV opens in help-only mode; the shared preference defaults to spoken help,
 // completion or bounded fallback reveals the existing form, and dismissal cancels speech.
 assert.ok(java.includes('prefs.getBoolean(preferenceKey,true)'));
 assert.ok(java.includes('putBoolean(preferenceKey,enabled)'));
 assert.ok(java.includes('feedback.setVisibility(View.GONE)'));
 assert.ok(java.includes('ratings.setVisibility(View.GONE)'));
 assert.ok(java.includes('dialog.getButton(AlertDialog.BUTTON_POSITIVE).setVisibility(View.GONE)'));
 assert.ok(java.includes('feedback.setVisibility(View.VISIBLE);ratings.setVisibility(View.VISIBLE)'));
 assert.ok(java.includes('handler.postDelayed(expand,MANUAL_DELAY)'));
 assert.ok(java.includes('onDone(String id)')&&java.includes('handler.post(()->finish(token))'));
 assert.ok(java.includes('reading.close();SavScreenshot.discard(capture)'));
 assert.ok(java.includes('notesFeedback=number==39||number==391||"notesCard".equals(key)||"nativeNotesCarry".equals(key)||note!=null'));
 assert.ok(java.includes('titleRow.addView(readButton,new LinearLayout.LayoutParams(-2,dp(activity,38))'));
 assert.ok(java.includes('enabled=!oneShot&&prefs.getBoolean(preferenceKey,true)'),'notepad starts silent');assert.ok(java.includes('helpView.getText().toString(),expand,number,notesFeedback'),'only fixed help, never the note');
 assert.ok(java.includes('if(oneShot)expand.run();'),'notepad opens the full SAV immediately');assert.ok(java.includes('resetOneShot();expand.run()'),'single reading resets');
 assert.ok(java.includes('old.stop()')&&java.includes('old.shutdown()'));
 assert.ok(java.includes('enabled?"Ne plus lire":"Lire"'));
 assert.ok(java.includes('VOICE_START_TIMEOUT=20000'));
 assert.ok(java.includes('handler.postDelayed(reveal,MANUAL_DELAY)'));
 assert.ok(java.includes('handler.postDelayed(voiceTimeout,VOICE_START_TIMEOUT)'));
 assert.ok(java.includes('final Runnable reveal=()->{if(current(token)){message("Initialisation de la voix…");expand.run();}};'),'early expansion must not stop pending speech');
 assert.ok(java.includes('handler.removeCallbacks(reveal);handler.removeCallbacks(voiceTimeout)'));
 assert.ok(java.includes('AudioAttributes.USAGE_MEDIA')&&java.includes('KEY_PARAM_VOLUME'));
 assert.ok(java.includes('fail(token,unavailable)')&&java.includes('readingStatus.setVisibility(View.GONE)'));
 assert.ok(fs.readFileSync('app/src/main/AndroidManifest.xml','utf8').includes('android.intent.action.TTS_SERVICE'));
 assert.ok(java.includes('void begin(){if(oneShot)expand.run();else if(enabled)start();else handler.postDelayed(expand,MANUAL_DELAY);}'),'Lire means automatic reading on popup open');

 assert.ok(java.includes('new StarRating(activity,ratings,"Générale")'));
 assert.ok(java.includes('title.setGravity(Gravity.START|Gravity.CENTER_VERTICAL)'));
 assert.ok(main.includes('Math.round(14*density),Gravity.TOP|Gravity.RIGHT'));
 assert.ok(main.includes('batteryGauge.setIncludeFontPadding(false)'));
 assert.ok(!java.includes('Destinataire :'));assert.ok(!java.includes('Ton commentaire, les notes éventuellement incluses'));
 assert.ok(java.includes('SOFT_INPUT_ADJUST_RESIZE'));assert.ok(java.includes('Gravity.TOP|Gravity.CENTER_HORIZONTAL'));
 assert.ok(java.includes('filled?"★":"☆"'));assert.ok(java.includes('value=value==score?0:score'));assert.ok(java.includes('value==0?"Non renseignée":value+"/5"'));
 assert.ok(java.indexOf('label(activity,page,help,15,true)')<java.indexOf('new CategoryChoice(activity,feedback)'));assert.ok(java.indexOf('new CategoryChoice(activity,feedback)')<java.indexOf('new StarRating(activity,ratings,"Fonction")'));
 for(const id of Object.keys(w.NauticObjectNumbers))assert.ok(w.NauticCatalog.text(id,'help'),'contextual help: '+id);assert.ok(notes.includes('SavFeedback.show(activity,39'));assert.ok(notes.includes('voice.setOnClickListener(v->keyboardDictation())'));assert.ok(notes.includes('keyboard.showSoftInput(editor,InputMethodManager.SHOW_IMPLICIT)'));assert.ok(!notes.includes('startActivityForResult(request,DICTATION)'));assert.ok(notes.includes('SavFeedback.show(activity,391'));assert.ok(notes.includes('save();dialog.dismiss();showNumbers.run();'));assert.ok(main.includes('js("nauticShowSavIndex","")'));assert.ok(main.includes('openSavIndex(String json)'));assert.ok(notes.includes('Liste des fonctions SAV'));assert.ok(!notes.includes('Copier dans un fichier et fermer'));assert.ok(notes.includes('SAV_MAIL'));assert.ok(notes.includes('Mail envoyé ?'));assert.ok(!main.includes('batteryNumber'));assert.ok(!main.includes('updateBatteryNumber'));assert.ok(main.includes('bg.setColor(0xf2ffe24b)'),'native badges are 40% transparent');assert.ok(main.includes('savMarkerLayer.bringToFront()'));assert.ok(main.includes('setSavMarkers(String json)'));
 const screenshot=fs.readFileSync('app/src/main/java/fr/nautic/test/SavScreenshot.java','utf8'),provider=fs.readFileSync('app/src/main/res/xml/sondeur_attachment_paths.xml','utf8');
 const captureFlow=main.slice(main.indexOf(' private void beginSavFeedback('),main.indexOf(' private long lastTouchSignal'));
 assert.ok(captureFlow.indexOf('SavScreenshot.capture(this,getWindow()')<captureFlow.indexOf('clearSavMode();'));assert.ok(captureFlow.indexOf('clearSavMode();')<captureFlow.indexOf('SavFeedback.show('));
 assert.ok(notes.indexOf('SavScreenshot.capture(activity,current.getWindow()')<notes.indexOf('hideNumbers.run();current.dismiss();SavFeedback.show(activity,391'));
 assert.ok(java.includes('attachCapture.setChecked(false)'),'attachment requires opt-in');assert.ok(java.includes('preview.setOnClickListener'));assert.ok(java.includes('&&attachCapture.isChecked()'));
 assert.ok(java.includes('if(withCapture){\n      SavScreenshot.prepareMail'));assert.ok(java.includes('dialog.setOnDismissListener(d->{reading.close();SavScreenshot.discard(capture);})'));
 assert.ok(screenshot.includes('PixelCopy.request(window,image'));assert.ok(screenshot.includes('handler.postDelayed(timeout,700)'));assert.ok(screenshot.includes('if(finished[0]){discard(image);return;}'));
 assert.ok(screenshot.includes('File.createTempFile("CheersBoat-SAV-"'));assert.ok(screenshot.includes('Intent.EXTRA_STREAM,uri'));assert.ok(screenshot.includes('Intent.FLAG_GRANT_READ_URI_PERMISSION'));assert.ok(screenshot.includes('queryIntentActivities(mailto,PackageManager.MATCH_DEFAULT_ONLY)'));assert.ok(screenshot.includes('if(!handedOff)file.delete()'));
 assert.ok(provider.includes('name="sav-captures" path="sav-captures/"'),'only dedicated cache path is shared');assert.ok(!provider.includes('path="."'));
 const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');assert.ok(css.includes('.nautic-sav-layer{position:fixed;inset:0;z-index:2147483640;pointer-events:none'));assert.ok(css.includes('rgba(255,226,75,.95)'));assert.ok(!css.includes('nautic-sav-active #app'));const html=fs.readFileSync('app/src/main/assets/index.html','utf8');const wind=html.slice(html.indexOf('id="windWidget"'),html.indexOf('id="compass"'));assert.ok(wind.indexOf('id="windDirection"')<wind.indexOf('id="windArrow"'),'compass direction is left of the wind arrow');assert.ok(wind.indexOf('id="windArrow"')<wind.indexOf('id="windSpeed"'),'speed remains right of wind arrow');
 console.log('PASS upper-right SAV anchors, enlarged distinct touch targets, dense layout completeness, native foreground, one-shot, help toggle, compact portrait alignment, passive number suppression, pre-hide screenshot, opt-in attachment and note preservation');
}finally{dom.window.close()}
