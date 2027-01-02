const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
// A real DOM catches queries accidentally scoped to the wrong subtree.
const dom=new JSDOM('<!doctype html><html><body><div id="weatherCard"></div><div id="mapWrap"><button id="compass"></button><button id="nauticDestination"></button><button id="mapLayers"></button><button id="mapShops"></button><button id="aisTrafficStatus"></button><div id="mapGps"></div><button id="nauticTidalStatus"></button></div></body></html>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try {
 const w=dom.window,calls=[],sonarSounds=[];let dailyActive=false;
 w.HTMLCanvasElement.prototype.getContext=()=>null;
 w.HTMLMediaElement.prototype.play=function(){sonarSounds.push(this.src);return Promise.resolve();};w.HTMLMediaElement.prototype.pause=()=>{};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 let pendingUploads=0;w.NauticAndroid={publishPendingWater(){pendingUploads++;},dailyWaterActive(){return dailyActive;},sonarPhoneReady(){calls.push('ready');},sonarPhoneConnect(enabled,beam){calls.push({enabled,beam});},sonarPhoneOptions(value){calls.push(JSON.parse(value));}};
 const errors=[];w.addEventListener('error',event=>errors.push(event.error));
 w.eval(fs.readFileSync('app/src/main/assets/nautic-sondeur.js','utf8'));
 assert.deepEqual(calls,['ready'],'complete initialization reaches native bootstrap');
 const get=id=>w.document.getElementById(id);
 const originalCompass=get('compass'),originalLayers=get('mapLayers');let journals=0;get('aisTrafficStatus').onclick=()=>journals++;
 w.localStorage.setItem('nautic-map-lower-toolbar','false');
 w.eval(fs.readFileSync('app/src/main/assets/nautic-map-toolbar.js','utf8'));
 assert.equal(get('nauticMapToolbar').querySelectorAll('.chart-toolbar-slot').length,8);
 assert.equal(get('nauticMapToolbar').querySelectorAll('button:disabled').length,0);
 assert.equal(get('dailySonarProgress').hidden,true);
 dailyActive=true;w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(get('dailySonarProgress').hidden,false);
 assert.equal(get('dailySonarProgress').textContent,'Relevé quotidien en cours');
 assert.equal(get('dailySonarProgress').parentElement,get('sondeurToggle').parentElement);
 assert(get('sondeurToggle').classList.contains('daily-sonar-active'));
 dailyActive=false;w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(get('dailySonarProgress').hidden,true);assert(!get('sondeurToggle').classList.contains('daily-sonar-active'));
 assert.deepEqual(calls,['ready'],'scheduled indicator never starts manual sonar or demo');
 // Scheduled acquisition does not replace the chart. The user can consult
 // it without starting a second adapter, then Reprise takes the foreground.
 const dailyEvent=(event)=>w.nauticSonarPhoneEvent(JSON.stringify({source:'sonarphone',daily:true,manualEnabled:false,enabled:true,beam:8,...event}));
 const dailyGraph=w.document.querySelector('.sondeur-plot'),isMapVisible=()=>dailyGraph.hidden&&!get('mapWrap').classList.contains('sondeur-deployed');
 dailyEvent({state:'SEARCH'});
 assert.equal(w.nauticSondeurRunning(),false);assert.equal(get('sondeurDepth').hidden,true);assert.equal(get('sondeurTitle').textContent,'Relevé quotidien');assert.ok(isMapVisible(),'scheduled discovery keeps map');
 dailyEvent({state:'LIVE',sample:true,depth:2.1});
 assert.equal(get('sondeurDepthValue').textContent,'2,10');assert.equal(w.nauticSondeurSourceMode(),'live');assert.ok(isMapVisible(),'scheduled real echoes do not open graph');
 get('sondeurToggle').click();assert.equal(pendingUploads,1,'an explicit click retries validated queued water');assert.ok(!dailyGraph.hidden);assert.ok(w.document.querySelector('.sondeur-map-veil').hidden,'map backdrop never covered');assert.equal(get('sondeurDepth').hidden,false);assert.equal(get('sondeurDepthValue').textContent,'2,10');
 assert.deepEqual(calls,['ready'],'scheduled inspection is not another physical connection');
 dailyActive=true;w.document.dispatchEvent(new w.Event('visibilitychange'));
 w.nauticSondeurResumeNavigation();
 assert.ok(!dailyGraph.hidden,'Reprise preserves explicitly opened daily acquisition');assert.ok(!get('dailySonarProgress').hidden,'background progress stays accessible');
 dailyEvent({state:'LIVE',sample:true,depth:2.2});assert.equal(get('sondeurDepthValue').textContent,'2,20');assert.ok(!dailyGraph.hidden,'late echoes preserve opened acquisition');
 dailyEvent({state:'RETRY'});assert.ok(!dailyGraph.hidden,'retry preserves the selected view');
 dailyEvent({daily:false,enabled:false,state:'OFF'});assert.ok(isMapVisible());assert.deepEqual(calls,['ready']);
 dailyEvent({state:'SEARCH'});dailyEvent({state:'LIVE',sample:true,depth:2.3});assert.ok(isMapVisible(),'subsequent automatic attempt does not reopen graph');
 get('sondeurToggle').click();assert.ok(!dailyGraph.hidden,'user can deliberately consult the retry');
 dailyEvent({daily:false,enabled:false,state:'OFF'});dailyActive=false;w.document.dispatchEvent(new w.Event('visibilitychange'));assert.ok(isMapVisible(),'daily inspection ends on chart');
 assert.equal(w.nauticSondeurRunning(),false);assert.deepEqual(calls,['ready']);
 // An unsolicited delayed Android callback cannot claim the chart either.
 w.nauticSonarDualWifiResult('PENDING');w.nauticSonarDualWifiResult('CONNECTED');
 assert.ok(isMapVisible());assert.deepEqual(calls,['ready']);
 let dailyStatus='Recherche du SP200A…';w.NauticAndroid.dailyWaterStatus=()=>dailyStatus;
 w.NauticAndroid.dailyWaterMeasuredSeconds=()=>22;dailyActive=true;w.document.dispatchEvent(new w.Event('visibilitychange'));assert.match(get('dailySonarProgress').textContent,/Recherche du SP200A/);assert.match(get('dailySonarProgress').textContent,/22\/30 s/);
 dailyActive=false;dailyStatus='Sondeur introuvable sur le Wi-Fi';w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(get('dailySonarProgress').hidden,false);assert.equal(get('dailySonarProgress').textContent,dailyStatus);assert(!get('sondeurToggle').classList.contains('daily-sonar-active'));



 let resumes=0;w.nauticResumeNavigation=()=>resumes++;const resume=get('nauticNavigationResume');assert.ok(resume);resume.click();assert.equal(resumes,1);assert.deepEqual(calls,['ready'],'resume button must not start sonar');
 const lower=get('nauticMapLowerToolbar');
 assert.equal(lower.previousElementSibling,get('mapWrap'),'lower row is outside the actual chart');
 assert.equal(lower.children.length,8);assert.equal([...lower.children].filter(b=>b.disabled).length,1);assert.equal(lower.children[1].style.visibility,'');assert.equal(get('mapQuickSounderAlerts').disabled,true);assert.equal(lower.children[5].id,'mapQuickOtherPOI');assert.equal(lower.children[5].getAttribute('aria-pressed'),'false');
 const buttons=['mapQuickWorks','mapQuickSounderAlerts','mapQuickNames','mapQuickShops','mapQuickTransports'].map(get);const other=get('mapQuickOtherPOI');
 assert.ok(buttons.filter(b=>b&&!b.disabled).every(b=>b.querySelector('svg')&&b.getAttribute('aria-pressed')==='true'));
 const layerChanges=[];w.addEventListener('nautic-chart-layers',e=>layerChanges.push(e.detail));
 buttons[0].click();assert.equal(buttons[0].getAttribute('aria-pressed'),'false');assert.ok(get('mapWrap').classList.contains('nautic-hide-works'));
 w.NauticChartLayers.set('alerts',true);assert.equal(w.NauticChartLayers.enabled('alerts'),false);assert.equal(w.NauticChartLayers.enabled('works'),false);
 assert.deepEqual(calls,['ready'],'switches never start or stop sonar');
 buttons[0].click();assert.equal(w.NauticChartLayers.enabled('works'),true);
 assert.equal(w.NauticChartLayers.enabled('alerts'),false);
 assert.deepEqual(layerChanges,['works','works']);
 // The last two controls change pitch by 5°; they are commands, not toggles.
 const pitches=[];w.nauticAdjustMapPitch=n=>pitches.push(n);
 assert.equal(lower.children[6].id,'mapQuickPitchUp');assert.equal(lower.children[7].id,'mapQuickPitchDown');
 lower.children[6].click();lower.children[7].click();assert.deepEqual(pitches,[5,-5]);
 assert.equal(lower.children[6].hasAttribute('aria-pressed'),false);
 // Each palette has its own original filter/layout values. Model typical
 // OpenFreeMap layers (including transportation_name road shields).
 const place={id:'place_city',type:'symbol','source-layer':'place',layout:{'text-field':['get','name'],'icon-image':'city-dot'}};
 const rail={id:'road_major_rail',type:'line','source-layer':'transportation',filter:['==',['get','class'],'rail']};
 const road={id:'road_minor',type:'line','source-layer':'transportation',filter:['==',['get','class'],'minor']};
 const street={id:'highway-shield-non-us',type:'symbol','source-layer':'transportation_name',layout:{'text-field':['get','ref'],'icon-image':'shield'},paint:{'text-opacity':.8}};
 const poi={id:'poi_r1',type:'symbol','source-layer':'poi',filter:['==','rank',1],layout:{'text-field':'{name}'}};
 const genericAmenity={id:'amenity_icons',type:'symbol','source-layer':'amenity'};
 const own={id:'nautic-works',type:'symbol','source-layer':'poi',layout:{'text-field':'{label}'}};
 const shop={id:'poi_shop',type:'symbol','source-layer':'poi'};
 const parkingArea={id:'landuse_parking',type:'fill','source-layer':'landuse'};
 const park={id:'landuse_park',type:'fill','source-layer':'landuse',filter:['==',['get','class'],'park']};
 const nativeLayers=[place,rail,road,street,poi,genericAmenity,own,shop,parkingArea,park];
 const makeEngine=()=>({getStyle:()=>({layers:nativeLayers}),changes:[],filters:new Map(),setLayoutProperty(id,k,v){this.changes.push([id,k,v]);},setPaintProperty(id,k,v){this.changes.push([id,k,v]);},setFilter(id,v){this.changes.push([id,'filter',v]);this.filters.set(id,v);}});
 const equal=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
 function evaluate(expr,feature){
  if(!Array.isArray(expr))return expr;
  const [op,...arr]=expr,ev=x=>evaluate(x,feature);
  switch(op){
   case 'get':return feature[arr[0]];
   case 'literal':return arr[0];
   case 'coalesce':return arr.map(ev).find(x=>x!=null);
   case 'all':return arr.every(ev);
   case 'any':return arr.some(ev);
   case '!':return !ev(arr[0]);
   case '==':return ev(arr[0])===ev(arr[1]);
   case 'in':return ev(arr[1]).includes(ev(arr[0]));
   default:throw Error(op);
  }
 }
 const allowed=(engine,id,feature)=>evaluate(engine.filters.get(id)??nativeLayers.find(l=>l.id===id)?.filter??true,feature);
 const engine=makeEngine();w.NauticChartLayers.apply(engine);
 assert.equal(allowed(engine,'poi_r1',{rank:1,class:'parking'}),false,'parking points removed by default');
 assert.equal(allowed(engine,'landuse_parking',{}),false,'parking polygons removed by default');
 assert.equal(allowed(engine,'landuse_park',{class:'park'}),true,'green parks unaffected');
 assert.equal(allowed(engine,'poi_r1',{rank:1,class:'hospital'}),false,'miscellaneous category default is hidden');
 assert.equal(allowed(engine,'poi_r1',{rank:1,class:'rail'}),true,'transport initially visible');
 buttons[2].click();buttons[3].click();buttons[4].click();w.NauticChartLayers.apply(engine);
 assert.ok(engine.changes.some(c=>c[0]==='place_city'&&c[1]==='text-field'&&c[2]===''));
 assert.ok(engine.changes.some(c=>c[0]==='highway-shield-non-us'&&c[1]==='text-opacity'&&c[2]===0));
 assert.equal(allowed(engine,'highway-shield-non-us',{class:'minor'}),false,'entire street name/shield layer hidden');
 assert.equal(allowed(engine,'road_major_rail',{class:'rail'}),false,'rail geometry hidden by transport switch');
 assert.equal(allowed(engine,'road_minor',{class:'minor'}),true,'ordinary roads remain visible');
 assert.equal(allowed(engine,'poi_r1',{rank:1,class:'rail'}),false);
 assert.equal(allowed(engine,'poi_r1',{rank:1,class:'shop'}),false);
 assert.equal(allowed(engine,'place_city',{}),false,'place label icons also gone when names off');
 const miscellaneous=['hotel','bank','waste_basket','school','library','theatre','place_of_worship','unknown_future_tag',undefined];
 for(const c of miscellaneous)assert.equal(allowed(engine,'poi_r1',{rank:1,class:c}),false,'all residual icons absent including unknown category');
 assert.equal(allowed(engine,'amenity_icons',{class:'library'}),false);
 other.click();w.NauticChartLayers.apply(engine);
 assert.equal(other.getAttribute('aria-pressed'),'true');
 for(const c of miscellaneous)assert.equal(allowed(engine,'poi_r1',{rank:1,class:c}),true,'miscellaneous switch restores residual categories');
 assert.equal(allowed(engine,'amenity_icons',{class:'library'}),true);
 assert.equal(allowed(engine,'poi_r1',{rank:1,class:'shop'}),false,'miscellaneous toggle cannot restore shops');
 assert.equal(allowed(engine,'poi_r1',{rank:1,class:'rail'}),false,'miscellaneous toggle cannot restore transport');
 assert.equal(allowed(engine,'poi_r1',{rank:1,class:'parking'}),false,'miscellaneous toggle cannot restore parking');
 other.click();w.NauticChartLayers.apply(engine);
 assert.equal(allowed(engine,'poi_r1',{rank:1,class:'hotel'}),false);
 assert.ok(!engine.changes.some(c=>c[0]==='nautic-works'));
 const newPalette=makeEngine();w.NauticChartLayers.apply(newPalette);
 assert.equal(allowed(newPalette,'poi_r1',{rank:1,class:'parking'}),false);
 assert.equal(allowed(newPalette,'poi_r1',{rank:1,class:'bus'}),false);
 buttons[2].click();buttons[3].click();buttons[4].click();w.NauticChartLayers.apply(newPalette);
 assert.ok(newPalette.changes.some(c=>c[0]==='place_city'&&JSON.stringify(c[2])===JSON.stringify(['get','name'])));
 assert.ok(newPalette.changes.some(c=>c[0]==='highway-shield-non-us'&&c[1]==='text-opacity'&&c[2]===.8));
 assert.equal(allowed(newPalette,'poi_r1',{rank:1,class:'rail'}),true);
 assert.equal(allowed(newPalette,'poi_r1',{rank:1,class:'shop'}),true);
 assert.equal(allowed(newPalette,'poi_r1',{rank:2,class:'shop'}),false,'original filter preserved');
 assert.equal(allowed(newPalette,'poi_r1',{rank:1,class:'parking'}),false,'parking never returns after toggle or palette');
 assert.equal(allowed(newPalette,'road_major_rail',{class:'rail'}),true);
 const prefs=JSON.parse(w.localStorage.getItem('nautic-map-quick-layers'));
 assert.equal(prefs.other,false);assert.ok(Object.entries(prefs).filter(([key])=>key!=='other').every(([,v])=>v));
 assert.equal(allowed(newPalette,'poi_r1',{rank:1,class:'hotel'}),false,'miscellaneous preference survives palette replacement');
 // Old preferences do not contain the new switch; it must default to off on upgrade.
 const migrated=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',url:'https://nautic.test/'});
 try{const mw=migrated.window;mw.localStorage.setItem('nautic-map-quick-layers',JSON.stringify({names:false,shops:false,transports:false,works:false,alerts:false}));mw.eval(fs.readFileSync('app/src/main/assets/nautic-map-toolbar.js','utf8'));
  assert.equal(mw.NauticChartLayers.enabled('other'),false);
  assert.equal(mw.document.getElementById('mapQuickOtherPOI').getAttribute('aria-pressed'),'false');
  const upgradeEngine=makeEngine();mw.NauticChartLayers.apply(upgradeEngine);
  for(const c of [...miscellaneous,'shop','rail','parking'])assert.equal(allowed(upgradeEngine,'poi_r1',{rank:1,class:c}),false);
  assert.equal(mw.NauticChartLayers.enabled('works'),false);
 }finally{migrated.window.close();}

 // Works are gated while their own detailed filters remain untouched. Extract the
 // actual rendering selector without bootstrapping remote map libraries.
 const vectorCode=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
 const start=vectorCode.indexOf(' function signsEnabled()'),end=vectorCode.indexOf(' function signArea()',start);
 const vm=require('node:vm'),ctx={window:{NauticChartLayers:w.NauticChartLayers},navigationMapEngine:v=>v,options:{mapEngine:'legacy',waterwayWorks:true},lastList:[{id:'lock'}],signButton:{hidden:false},signs:[{id:'sign'}]};
 vm.createContext(ctx);vm.runInContext(vectorCode.slice(start,end),ctx);
 assert.equal(ctx.mapWorks().length,2);buttons[0].click();assert.equal(ctx.mapWorks().length,0);
 assert.equal(ctx.options.waterwayWorks,true);buttons[0].click();assert.equal(ctx.mapWorks().length,2);
 ctx.signButton.hidden=true;assert.equal(ctx.mapWorks().length,2,'sign data does not depend on list button visibility');ctx.options.waterwayTypes={notice:false};assert.equal(ctx.mapWorks().length,1);ctx.options.waterwayTypes={notice:true};assert.equal(ctx.mapWorks().length,2);
 const extension=fs.readFileSync('app/src/main/assets/nautic-extensions.js','utf8'),app=fs.readFileSync('app/src/main/assets/app.js','utf8');
 const pitchContext={window:{nauticApplyMapPitch(){pitchContext.applied++;}},state:{mapEngine:'vector',mapPitch:75},mapPitch:75,MAX_VECTOR_PITCH:80,MAX_CLASSIC_PITCH:45,get:()=>null,rotateMap(){pitchContext.rotated++;},persist(){pitchContext.saved++;},applied:0,rotated:0,saved:0};
 vm.createContext(pitchContext);
 vm.runInContext(app.slice(app.indexOf('function clampMapPitch('),app.indexOf('let mapPitch=')),pitchContext);
 vm.runInContext(extension.slice(extension.indexOf('function chartPitchLimit('),extension.indexOf('function mapDialog()')),pitchContext);
 const pitch=pitchContext.window.nauticAdjustMapPitch;
 assert.equal(pitch(5),80);assert.equal(pitch(5),80);assert.equal(pitch(-5),75);
 pitchContext.state.mapEngine='legacy';assert.equal(pitch(5),45);pitchContext.mapPitch=2;assert.equal(pitch(-5),0);
 assert.equal(pitchContext.state.mapPitch,0);assert.equal(pitchContext.saved,5);assert.equal(pitchContext.applied,5);


 assert.equal(new Set([...lower.children].map(b=>b.style.getPropertyValue('--lower-slot-color'))).size,8);
 assert.equal(lower.hidden,false);
 Object.defineProperty(get('nauticMapToolbar'),'offsetHeight',{value:48});
 w.nauticSetLowerToolbar(true);assert.equal(lower.hidden,false);
 assert.equal(get('mapWrap').style.getPropertyValue('--nautic-lower-toolbar-height'),'24px');
 assert.equal(lower.style.getPropertyValue('--nautic-lower-toolbar-height'),'24px');
 assert.ok(get('mapWrap').classList.contains('nautic-lower-toolbar-visible'));
 assert.equal(w.nauticLowerToolbarEnabled(),true);
 w.nauticSetLowerToolbar(false);assert.equal(lower.hidden,false);
 assert.ok(get('mapWrap').classList.contains('nautic-lower-toolbar-visible'));

 assert.deepEqual([...get('nauticMapReadouts').children].map(el=>el.id),['nauticTidalStatus','aisTrafficStatus','mapGps']);
 const mainSonde=get('sondeurToggle');
 assert.ok(mainSonde.querySelector('svg'),'font-independent transducer icon');
 assert.ok(get('nauticMapToolbar').contains(mainSonde),'297 is now the main direct switch');
 assert.equal(get('nauticSonarMenu'),null,'no separate sonar menu');
 const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');
 assert.match(css,/#nauticMapToolbar\{[^}]*grid-template-columns:repeat\(8,/);
 assert.equal(get('compass'),originalCompass);assert.equal(get('mapLayers'),originalLayers);
 assert.ok(get('nauticMapToolbar').contains(originalLayers));assert.ok(get('weatherCard').contains(get('sondeurTemperature')));
 assert.ok(get('sondeurDepth').hidden);assert.ok(get('sondeurTemperature').hidden);
 assert.ok(w.document.querySelector('.sondeur-tools').hidden);
 assert.equal(get('sondeurSourceMode'),null,'no manual source selection');
 for(const [id,value] of Object.entries({sondeurMax:'3',sondeurCaution:'2',sondeurDraft:'1.5',sondeurAlert:'1.8',sondeurAlpha:'64',sondeurAxis:'88',sondeurWidth:'2',sondeurBarColor:'black',sondeurScene:'none',sondeurWaveBackground:'none',sondeurDemo:'bars',sondeurWaterSpace:'190',sondeurWaveColor:'graphite',sondeurWaveThickness:'185'}))assert.equal(get(id).value,value,id+' matches requested defaults');
 for(const id of ['sondeurWideMarks','sondeurBottomDetail'])assert.equal(get(id).checked,true);
 for(const id of ['sondeurHullOutline','sondeurSunRays','sondeurShimmer'])assert.equal(get(id).checked,false);
 for(const id of ['sondeurAlpha','sondeurMax','sondeurAxis','sondeurWidth','sondeurBarColor','sondeurHullOutline','sondeurBottomDetail','sondeurScene','sondeurWaveBackground','sondeurSunRays','sondeurShimmer','sondeurDemo','sondeurWideMarks','sondeurWaterSpace','sondeurWaveColor','sondeurWaveThickness'])assert.ok(get(id).disabled&&get(id).closest('label').hidden,id+' is fixed and hidden by CheersBoat');
 for(const id of ['sondeurAlert','sondeurCaution','sondeurDraft'])assert.equal(get(id).disabled,false,id+' remains configurable');
 mainSonde.click();assert.deepEqual(calls.at(-1),{enabled:true,beam:8},'first click directly opens real sonar');
 assert.ok(!w.document.querySelector('.sondeur-plot').hidden);
 const livePlot=w.document.querySelector('.sondeur-plot');get('sondeurAlpha').value='0';get('sondeurAlpha').dispatchEvent(new w.Event('input'));get('sondeurScene').value='photo';get('sondeurScene').dispatchEvent(new w.Event('change'));assert.equal(livePlot.style.opacity,'0.36');assert.equal(livePlot.dataset.scene,'none');get('sondeurAlpha').value='64';get('sondeurScene').value='none';
 w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'WAIT',beam:8}));
 const callsBeforeClose=calls.length;
 assert.ok(livePlot.classList.contains('sondeur-front-view'),'first click opens the only public model');
 mainSonde.click();assert.ok(livePlot.hidden,'second click restores chart without disconnecting a recognized sonar');
 assert.equal(calls.length,callsBeforeClose);assert.ok(get('sondeurDepth').hidden,'942 disappears with the plot');
 assert.ok(w.document.querySelector('.sondeur-tools').hidden,'never opens submenu');
 get('nauticMapAIS').click();assert.equal(journals,1);
 const general=w.document.createElement('dialog');general.id='dialog';general.innerHTML='<details open><summary>Sondeur</summary><div id="settingSondeurHost"></div></details>';w.document.body.append(general);general.showModal();
 w.nauticMountSondeurSettings(get('settingSondeurHost'));
 assert.ok(general.contains(get('sondeurOptions')));assert.ok(get('sondeurSettings').hidden,'advanced controls folded initially');
 get('sondeurOptions').click();assert.ok(!get('sondeurSettings').hidden);
 const reserved=get('sondeurReservedSettings');
 assert.ok(general.contains(reserved)&&reserved.hidden&&reserved.hasAttribute('inert'),'owner settings are parked and inaccessible');
 assert.ok(reserved.contains(get('sondeurMax'))&&reserved.contains(get('sonarPhoneControls'))&&reserved.contains(get('sondeurReplay'))&&reserved.contains(get('sondeurTempoStatus')),'reserved controls stay together');
 assert.deepEqual([...get('sondeurSettings').querySelectorAll('h3')].filter(el=>!el.closest('[hidden]')).map(el=>el.textContent),['Liaison SonarPhone SP200A','Profondeur et seuils']);
 for(const id of ['sondeurAlert','sondeurCaution','sondeurDraft','sonarPhoneStatus'])assert.ok(!reserved.contains(get(id)),id+' stays public');
 assert.ok(get('sonarPhoneConnect').disabled&&get('sondeurDemoStart').disabled);
 const callsBeforeSettings=calls.length;
 const frontView=get('sondeurFrontView');assert.ok(reserved.contains(frontView)&&reserved.hidden);assert.equal(frontView.value,'bars');
 frontView.value='front';frontView.dispatchEvent(new w.Event('change'));assert.equal(JSON.parse(w.localStorage.getItem('nautic-sondeur-settings')).frontView,'front');assert.equal(calls.length,callsBeforeSettings,'front selection is display-only');frontView.value='bars';frontView.dispatchEvent(new w.Event('change'));get('sonarPhoneConnect').click();get('sondeurDemoStart').click();assert.equal(calls.length,callsBeforeSettings,'legacy buttons cannot start or stop sonar');
 get('sondeurOptions').click();assert.ok(get('sondeurSettings').hidden);
 get('sondeurOptions').click();assert.ok(!get('sondeurSettings').hidden);
 general.close();general.dispatchEvent(new w.Event('close'));assert.ok(get('sondeurSettings').hidden);
 assert.ok(get('nauticSondeur').contains(get('sondeurSettings')),'controls parked safely after close');
 general.showModal();w.nauticMountSondeurSettings(get('settingSondeurHost'));get('sondeurOptions').click();
 assert.ok(general.contains(get('sondeurSettings'))&&!get('sondeurSettings').hidden,'reopen reuses same state and listeners');
 general.close();general.dispatchEvent(new w.Event('close'));
 get('sondeurReplay').click();assert.ok(w.document.querySelector('.sondeur-tools').hidden,'existing replay does not open submenu');assert.ok(!w.document.querySelector('.sondeur-replay').hidden);get('sondeurReplayClose').click();
 mainSonde.click();assert.ok(!w.document.querySelector('.sondeur-plot').hidden,'297 restores live plot');
 get('sonarPhoneControls').click();assert(get('sonarDeviceDialog').open);
 assert.equal(get('nauticSondeur').contains(get('sonarDeviceDialog')),false,'dialog deliberately lives outside the panel');
 get('sonarDeviceHz').value='10';get('sonarDeviceApply').click();assert.deepEqual(calls.at(-1),{beam:8,minimum:0,maximum:0,displayHz:0,depthScale:10});
 w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'LIVE',sample:true,depth:1.9,beam:8,minimum:0,maximum:0,displayHz:0,packets:1,delivered:1,temperature:18}));
 assert.match(w.document.querySelector('.sondeur-reading').textContent,/1,90/);
 assert.equal(get('sondeurTemperature').textContent,'18 °C');assert.ok(!get('sondeurTemperature').hidden);assert.ok(!get('sondeurDepth').hidden);assert.ok(!w.document.querySelector('.sondeur-tools').contains(get('sondeurDepth')));
 assert.equal(get('sondeurDepth').contains(get('sondeurDepthValue')),true);
 let time=100000;w.Date.now=()=>time+=50;
 const bars=w.document.querySelector('.sondeur-bars');Object.defineProperty(bars,'clientWidth',{value:300});
 // Legacy renderer remains testable internally for archived data.
 frontView.value='bars';frontView.dispatchEvent(new w.Event('change'));
 for(let i=0;i<350;i++)w.nauticSondeur.addReading(2);
 assert([...bars.children].reduce((sum,node)=>sum+parseFloat(node.style.width),0)>=300,'direct frames fill the history to the screen edge');
 const count=bars.children.length;w.nauticSondeur.addReading(2);
 assert.equal(bars.children.length,count,'equal depths still advance a full history');
 const connectionsBeforeResume=calls.filter(c=>c?.enabled!==undefined).length;
 w.nauticSondeurResumeNavigation();
 assert.equal(calls.filter(c=>c?.enabled!==undefined).length,connectionsBeforeResume,'1045 never disconnects the real sonar');
 assert.ok(!w.document.querySelector('.sondeur-plot').hidden,'1045 preserves active live plot');
 assert.ok(!get('sondeurDepth').hidden,'depth remains visible when Reprise is used');assert.ok(!get('sonarDeviceDialog').open,'Reprise also closes sonar settings');
 w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'LIVE',sample:true,depth:2.1,beam:8,packets:2,delivered:2,temperature:18}));
 assert.match(w.document.querySelector('.sondeur-reading').textContent,/2,10/,'real depth updates behind the chart');


 assert.equal(get('sondeurPlay').hidden,true,'demo start is hidden');
 assert.equal(get('sondeurSimulationRate').closest('label').hidden,true,'demo speed is hidden');
 assert.equal(get('sondeurToggle').getAttribute('aria-label'),'Sonde');
 w.nauticSondeurSetEnabled(false);
 assert.equal(get('nauticSondeur').hidden,true,'297 owns the whole sonar panel');assert.ok(get('sondeurTemperature').hidden);assert.ok(!get('sondeurToggle').hidden);assert.ok(get('sondeurToggle').disabled);assert.ok(!get('nauticMapToolbar').hidden);
 assert.deepEqual(calls.at(-1),{enabled:false,beam:8},'297 stops the physical link');
 assert.equal(w.nauticSondeur.addReading(1),false,'disabled sonar cannot trigger readings or alarms');
 w.nauticSondeurSetEnabled(true);assert.equal(get('nauticSondeur').hidden,false);
 const caution=get('sondeurCaution');caution.value='3';caution.dispatchEvent(new w.Event('input'));const alert=get('sondeurAlert');alert.value='2.5';alert.dispatchEvent(new w.Event('input'));
 const soundsBeforeDemo=sonarSounds.length,alertsBeforeDemo=w.localStorage.getItem('nautic-sondeur-map-alerts');
 // Capture the discovery timeout: recognised sensor must cancel it; an unanswered initial
 // discovery never launches a demonstration.
 const realSet=w.setTimeout.bind(w),realClear=w.clearTimeout.bind(w);let probe=null;
 w.setTimeout=(fn,ms,...args)=>ms===10000?(probe=fn,987654):realSet(fn,ms,...args);
 w.clearTimeout=id=>{if(id===987654)probe=null;else realClear(id);};
 mainSonde.click();assert.ok(probe);
 mainSonde.click();assert.equal(probe,null,'closing pending discovery cancels timer');assert.equal(calls.at(-1).enabled,false,'closing pending discovery stops unrecognised link');
 mainSonde.click();assert.ok(probe,'297 restarts initial discovery after cancellation');
 Object.defineProperty(w.document,'hidden',{value:true,configurable:true});
 w.document.dispatchEvent(new w.Event('visibilitychange'));assert.ok(probe,'Android Wi-Fi dialog does not cancel discovery');assert.equal(calls.at(-1).enabled,true);
 Object.defineProperty(w.document,'hidden',{value:false,configurable:true});
 w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.ok(probe,'search survives returning from background');w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'WAIT',beam:8}));assert.equal(probe,null,'recognised sensor cancels demo permanently');
 w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'LOST',beam:8}));assert.notEqual(get('sondeurTitle').textContent,'DÉMO · FICTIF');
 w.nauticSondeurSetEnabled(false);w.nauticSondeurSetEnabled(true);
 mainSonde.click();assert.ok(probe);const expired=probe;probe=null;expired();assert.equal(get('sondeurDepth').dataset.demo,'false');assert.equal(w.nauticSondeurRunning(),true);assert.match(get('sondeurConnectionNotice').textContent,/non détecté/);get('sondeurDemoExplicit').click();assert.equal(get('sondeurTitle').textContent,'DÉMO · FICTIF');assert.equal(sonarSounds.length,soundsBeforeDemo+1,'explicit demo auditions the first shallow threshold');assert.ok(sonarSounds.at(-1).endsWith('alertefond.mp3'),'demo uses the alert sound');assert.equal(w.localStorage.getItem('nautic-sondeur-map-alerts'),alertsBeforeDemo,'demo sound creates no saved or mapped alert');assert.ok(!get('sondeurDepth').hidden);assert.ok(!get('sondeurTemperature').hidden);assert.equal(get('sondeurTemperature').textContent,'— °C');assert.equal(w.nauticSondeurRunning(),false,'demo is not a hardware watch');assert.equal(w.nauticSondeur.addReading(1),false,'live packet cannot contaminate explicit demo');mainSonde.click();assert.equal(get('sondeurTitle').textContent,'Sonde');
 // No compatible Wi-Fi must never start demo; the user may request it explicitly.
 w.NauticAndroid.sonarPhoneWifiAvailable=()=>false;
 w.nauticQuietMode=true;w.nauticMapInteracting=true;
 const beforeOffline=calls.filter(c=>c?.enabled===true).length;
 const originalInterval=w.setInterval.bind(w);let demoTick=null;
 w.setInterval=(fn,ms,...args)=>{if(ms===500)demoTick=fn;return originalInterval(fn,ms,...args);};
 mainSonde.click();
 assert.equal(probe,null,'no discovery timeout when Android confirms there is no compatible Wi-Fi');
 assert.equal(calls.filter(c=>c?.enabled===true).length,beforeOffline,'no native connection attempted on missing network');
 assert.equal(get('sondeurDepth').dataset.demo,'false');assert.match(get('sondeurConnectionNotice').textContent,/Wi-Fi SonarPhone/);get('sondeurDemoExplicit').click();assert.equal(get('sondeurDepth').dataset.demo,'true');assert.ok(!get('sondeurDepth').hidden);
 assert.ok(w.document.querySelector('.sondeur-plot').classList.contains('sondeur-front-view'),'the explicit demonstration uses the single frontal wave');assert.equal(JSON.parse(w.localStorage.getItem('nautic-sondeur-settings')).frontView,'bars','demo does not alter the real-sonar preference');
 assert.equal(get('sondeurDepthValue').textContent,'2,30','first fictitious sample is displayed immediately');
 assert.ok(demoTick);demoTick();assert.notEqual(get('sondeurDepthValue').textContent,'2,30','demo continues despite quiet/map-interaction flags');
 w.setInterval=originalInterval;
 assert.equal(w.nauticSondeurRunning(),false);assert.equal(w.localStorage.getItem('nautic-sondeur-map-alerts'),alertsBeforeDemo);
 mainSonde.click();w.nauticQuietMode=false;w.nauticMapInteracting=false;
 // Network disappears during initial discovery, but loss after recognition is never a demo.
 w.NauticAndroid.sonarPhoneWifiAvailable=()=>true;
 mainSonde.click();assert.equal(get('sondeurDepth').dataset.searching,'true');
 w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'WIFI',beam:8}));
 assert.equal(probe,null);assert.equal(get('sondeurDepth').dataset.demo,'false','native WIFI response must not start demo');assert.equal(w.nauticSondeurRunning(),true);
 mainSonde.click();mainSonde.click();
 w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'WAIT',beam:8}));
 w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'WIFI',beam:8}));
 assert.equal(get('sondeurDepth').dataset.demo,'false','network loss after recognized response never starts demo');
 w.nauticSondeurSetEnabled(false);w.nauticSondeurSetEnabled(true);
 // Native recognition may occur just before the JS timeout; it must win even
 // when the associated event has not arrived at the WebView yet.
 mainSonde.click();assert.ok(probe);
 w.NauticAndroid.sonarPhoneResponseRecognized=()=>true;
 const late=probe;probe=null;late();
 assert.equal(get('sondeurDepth').dataset.demo,'false');assert.equal(get('sondeurDepth').dataset.searching,'false');
 assert.equal(w.nauticSondeurRunning(),true);
 delete w.NauticAndroid.sonarPhoneResponseRecognized;
 w.nauticSondeurSetEnabled(false);w.nauticSondeurSetEnabled(true);
 get('sondeurDemoExplicit').click();assert.equal(get('sondeurDepth').dataset.demo,'true');
 let dualRequests=0;w.NauticAndroid.openSonarDualWifi=()=>dualRequests++;
 get('sonarDualWifi').click();assert.equal(dualRequests,1);assert.equal(get('sondeurDepth').dataset.demo,'false');
 w.nauticSonarDualWifiResult('PENDING');assert.match(get('sondeurConnectionMessage').textContent,/Connexion Android/);
 w.nauticSonarDualWifiResult('CONNECTED');assert.equal(w.nauticSondeurRunning(),true);
 assert.equal(get('sondeurDepth').dataset.demo,'false');
 w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'WIFI',beam:8}));assert.equal(w.nauticSondeurRunning(),true);
 w.nauticSonarDualWifiResult('PRIMARY_LOST');assert.match(get('sondeurConnectionMessage').textContent,/point d’accès/);assert.equal(get('sondeurDepth').dataset.demo,'false');

 w.nauticSondeurSetEnabled(false);w.nauticSondeurSetEnabled(true);
 const requestsBefore=dualRequests;w.NauticAndroid.sonarDualWifiShouldOffer=()=>true;
 mainSonde.click();assert.equal(dualRequests,requestsBefore,'current hotspot is probed before a second network is proposed');
 assert.equal(calls.at(-1).enabled,true);
 w.nauticSondeurSetEnabled(false);w.nauticSondeurSetEnabled(true);
 assert.deepEqual(errors,[],'no DOM errors during connect, popup or received sample');
 assert.equal(w.localStorage.getItem('nautic-sondeur-map-alerts'),null,'real and fictitious readings never regenerate map alert archive');
 w.dispatchEvent(new w.Event('pagehide'));
 assert.ok(JSON.parse(w.localStorage.getItem('nautic-sondeur-recordings')).every(entry=>!Object.hasOwn(entry,'gps')),'live replay no longer stores alert coordinates');
 // Existing device settings and saved source survive a new startup, but
 // changing default graphics never starts the real or fictitious sounder.
 const prior=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',url:'https://nautic.test/'});
 try{
  const v=prior.window,connections=[];v.HTMLCanvasElement.prototype.getContext=()=>null;v.NauticAndroid={sonarPhoneConnect(...args){connections.push(args);}};
  v.localStorage.setItem('nautic-sondeur-settings',JSON.stringify({alpha:25,max:12,axis:50,width:5,critical:1.5,caution:2.4,draft:1.35,draftUpdated:true,barColor:'auto',scene:'photo',demo:'relief',mapWaves:'fine',wideMarks:false,bottomDetail:false,waterSpace:150,waveThickness:100,sourceMode:'demo'}));
  v.localStorage.setItem('nautic-sondeur-map-alerts',JSON.stringify([1.2,1.35,1.36,1.49].map((depth,i)=>({depth,time:i+1,gps:{lat:48,lon:2}}))));
  const readings=[{time:Date.now(),depth:1.2,gps:{lat:48,lon:2},simulated:false},{time:Date.now()+1,depth:2.6,simulated:false},{time:Date.now()+2,depth:1.1,gps:{lat:48,lon:3},simulated:true}];
  v.localStorage.setItem('nautic-sondeur-recordings',JSON.stringify(readings));
  v.eval(fs.readFileSync('app/src/main/assets/nautic-sondeur.js','utf8'));
  assert.equal(v.localStorage.getItem('nautic-sondeur-map-alerts'),null,'historical map alert archive purged');
  assert.equal(v.nauticSondeurAlertPoints,undefined,'no alert data API');
  const clean=JSON.parse(v.localStorage.getItem('nautic-sondeur-recordings'));
  assert.deepEqual(clean,readings.map(({gps,...r})=>r),'only alert positions removed from replay; raw depths remain');
  assert.equal(v.document.getElementById('sondeurReplayGps'),null);
  assert.equal(v.document.getElementById('sondeurTestEmail'),null);

  const read=id=>v.document.getElementById(id);
  for(const [id,value] of Object.entries({sondeurAlpha:'64',sondeurMax:'3',sondeurAxis:'88',sondeurWidth:'2',sondeurAlert:'1.5',sondeurCaution:'2.4',sondeurDraft:'1.35',sondeurBarColor:'black',sondeurScene:'none',sondeurDemo:'bars',sondeurWaveBackground:'none',sondeurWaterSpace:'190',sondeurWaveThickness:'185'}))assert.equal(read(id).value,value,id+' imposes the visual profile but preserves nautical choices');
  assert.equal(read('sondeurSourceMode'),null);assert.equal(read('sondeurWideMarks').checked,true);assert.equal(read('sondeurBottomDetail').checked,true);assert.deepEqual(connections,[]);assert.ok(v.document.querySelector('.sondeur-plot').hidden);
 }finally{prior.window.close();}
 console.log('PASS: full sonar DOM startup, native ready/connect, external dialog, apply and sample rendering');
} finally {dom.window.close();}
