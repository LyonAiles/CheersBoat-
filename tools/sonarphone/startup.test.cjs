const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
// A real DOM catches queries accidentally scoped to the wrong subtree.
const dom=new JSDOM('<!doctype html><html><body><div id="weatherCard"></div><div id="mapWrap"><button id="compass"></button><button id="nauticDestination"></button><button id="mapLayers"></button><button id="mapShops"></button><button id="aisTrafficStatus"></button><div id="mapGps"></div><button id="nauticTidalStatus"></button></div></body></html>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
try {
 const w=dom.window,calls=[];
 w.HTMLCanvasElement.prototype.getContext=()=>null;
 w.HTMLMediaElement.prototype.play=()=>Promise.resolve();w.HTMLMediaElement.prototype.pause=()=>{};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 w.NauticAndroid={sonarPhoneReady(){calls.push('ready');},sonarPhoneConnect(enabled,beam){calls.push({enabled,beam});},sonarPhoneOptions(value){calls.push(JSON.parse(value));}};
 const errors=[];w.addEventListener('error',event=>errors.push(event.error));
 w.eval(fs.readFileSync('app/src/main/assets/nautic-sondeur.js','utf8'));
 assert.deepEqual(calls,['ready'],'complete initialization reaches native bootstrap');
 const get=id=>w.document.getElementById(id);
 const originalCompass=get('compass'),originalLayers=get('mapLayers');let journals=0;get('aisTrafficStatus').onclick=()=>journals++;
 w.eval(fs.readFileSync('app/src/main/assets/nautic-map-toolbar.js','utf8'));
 assert.equal(get('nauticMapToolbar').querySelectorAll('.chart-toolbar-slot').length,8);
 assert.equal(get('nauticMapToolbar').querySelectorAll('button:disabled').length,1);
 const lower=get('nauticMapLowerToolbar');
 assert.equal(lower.previousElementSibling,get('mapWrap'),'lower row is outside the actual chart');
 assert.equal(lower.children.length,8);assert.equal([...lower.children].filter(b=>b.disabled).length,4);
 const buttons=['mapQuickWorks','mapQuickSounderAlerts','mapQuickNames','mapQuickShops'].map(get);
 assert.ok(buttons.every(b=>b.querySelector('svg')&&b.getAttribute('aria-pressed')==='true'));
 const layerChanges=[];w.addEventListener('nautic-chart-layers',e=>layerChanges.push(e.detail));
 buttons[0].click();assert.equal(buttons[0].getAttribute('aria-pressed'),'false');assert.ok(get('mapWrap').classList.contains('nautic-hide-works'));
 buttons[1].click();assert.equal(w.NauticChartLayers.enabled('alerts'),false);assert.equal(w.NauticChartLayers.enabled('works'),false);
 assert.deepEqual(calls,['ready'],'switches never start or stop sonar');
 buttons[0].click();assert.equal(w.NauticChartLayers.enabled('works'),true);
 assert.equal(w.NauticChartLayers.enabled('alerts'),false);buttons[1].click();
 assert.deepEqual(layerChanges,['works','alerts','works','alerts']);
 // Each palette has its own layer IDs and original filter/layout values.
 const place={id:'place_city',type:'symbol','source-layer':'place',layout:{'text-field':['get','name']}};
 const rail={id:'railway',type:'line','source-layer':'transportation'};
 const poi={id:'poi_r1',type:'symbol','source-layer':'poi',filter:['==','rank',1],layout:{'text-field':'{name}'}};
 const own={id:'nautic-works',type:'symbol','source-layer':'poi',layout:{'text-field':'{label}'}};
 const shop={id:'poi_shop',type:'symbol','source-layer':'poi'};
 const nativeLayers=[place,rail,poi,own,shop],makeEngine=()=>({getStyle:()=>({layers:nativeLayers}),changes:[],setLayoutProperty(id,k,v){this.changes.push([id,k,v]);},setFilter(id,v){this.changes.push([id,'filter',v]);}});
 const engine=makeEngine();w.NauticChartLayers.apply(engine);assert.equal(engine.changes.length,0);
 buttons[2].click();buttons[3].click();w.NauticChartLayers.apply(engine);
 assert.equal(JSON.stringify(engine.changes[0]),JSON.stringify(['place_city','text-field','']));
 assert.equal(JSON.stringify(engine.changes[1].slice(0,2)),JSON.stringify(['poi_r1','filter']));
 assert.equal(JSON.stringify(engine.changes[1][2][1]),JSON.stringify(['==',['get','rank'],1]));
 assert.equal(engine.changes[2][0],'poi_shop');
 assert.ok(!engine.changes.some(c=>['railway','nautic-works'].includes(c[0])));
 const newPalette=makeEngine();w.NauticChartLayers.apply(newPalette);assert.equal(newPalette.changes.length,3);
 buttons[2].click();buttons[3].click();w.NauticChartLayers.apply(newPalette);
 assert.equal(JSON.stringify(newPalette.changes[3]),JSON.stringify(['place_city','text-field',['get','name']]));
 assert.equal(JSON.stringify(newPalette.changes[4]),JSON.stringify(['poi_r1','filter',['==','rank',1]]));
 assert.ok(Object.values(JSON.parse(w.localStorage.getItem('nautic-map-quick-layers'))).every(Boolean));
 // Works are gated while their own detailed filters remain untouched. Extract the
 // actual rendering selector without bootstrapping remote map libraries.
 const vectorCode=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
 const start=vectorCode.indexOf(' function mapWorks()'),end=vectorCode.indexOf(' function signArea()',start);
 const vm=require('node:vm'),ctx={window:{NauticChartLayers:w.NauticChartLayers},navigationMapEngine:v=>v,options:{mapEngine:'legacy',waterwayWorks:true},lastList:[{id:'lock'}],signButton:{hidden:false},signs:[{id:'sign'}]};
 vm.createContext(ctx);vm.runInContext(vectorCode.slice(start,end),ctx);
 assert.equal(ctx.mapWorks().length,2);buttons[0].click();assert.equal(ctx.mapWorks().length,0);
 assert.equal(ctx.options.waterwayWorks,true);buttons[0].click();assert.equal(ctx.mapWorks().length,2);

 assert.equal(new Set([...lower.children].map(b=>b.style.getPropertyValue('--lower-slot-color'))).size,8);
 assert.equal(lower.hidden,true);
 Object.defineProperty(get('nauticMapToolbar'),'offsetHeight',{value:48});
 w.nauticSetLowerToolbar(true);assert.equal(lower.hidden,false);
 assert.equal(get('mapWrap').style.getPropertyValue('--nautic-lower-toolbar-height'),'24px');
 assert.equal(lower.style.getPropertyValue('--nautic-lower-toolbar-height'),'24px');
 assert.ok(get('mapWrap').classList.contains('nautic-lower-toolbar-visible'));
 assert.equal(w.localStorage.getItem('nautic-map-lower-toolbar'),'true');
 w.nauticSetLowerToolbar(false);assert.equal(lower.hidden,true);
 assert.ok(!get('mapWrap').classList.contains('nautic-lower-toolbar-visible'));

 assert.deepEqual([...get('nauticMapReadouts').children].map(el=>el.id),['nauticTidalStatus','aisTrafficStatus','mapGps']);
 assert.ok(get('nauticSonarMenu').querySelector('svg'),'font-independent transducer icon');
 const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');
 assert.match(css,/#nauticMapToolbar\{[^}]*grid-template-columns:repeat\(8,/,'two additional slots reserved');
 assert.match(css,/#sondeurToggle\{grid-column:1;grid-row:1/,'297 comes first, directly beneath Sonde');
 assert.match(css,/#sondeurReplay\{grid-column:2;grid-row:1/);
 assert.match(css,/#sondeurPlay\{grid-column:3;grid-row:1/);
 assert.match(css,/#sondeurOptions\{grid-column:4;grid-row:1/);
 assert.match(get('sondeurToggle').style.getPropertyValue('--sonde-icon'),/data:image\/svg/,'sonde pictogram compatible with Android fonts');
 assert.equal(get('compass'),originalCompass);assert.equal(get('mapLayers'),originalLayers);
 assert.ok(get('nauticMapToolbar').contains(originalLayers));assert.ok(get('weatherCard').contains(get('sondeurTemperature')));
 assert.ok(get('sondeurDepth').hidden);assert.ok(get('sondeurTemperature').hidden);
 assert.ok(w.document.querySelector('.sondeur-tools').hidden);
 get('nauticSonarMenu').click();assert.ok(!w.document.querySelector('.sondeur-tools').hidden);assert.deepEqual(calls,['ready'],'opening the menu never starts the sonar');
 get('nauticSonarMenu').click();assert.ok(w.document.querySelector('.sondeur-tools').hidden);
 get('nauticMapAIS').click();assert.equal(journals,1);
 get('nauticSonarMenu').click();get('sondeurOptions').click();assert.ok(w.document.querySelector('.sondeur-tools').hidden,'settings choice closes submenu');assert.ok(!get('sondeurSettings').hidden,'chosen settings remain visible');
 get('nauticSonarMenu').click();get('sondeurReplay').click();assert.ok(w.document.querySelector('.sondeur-tools').hidden,'replay choice closes submenu');assert.ok(!w.document.querySelector('.sondeur-replay').hidden);get('sondeurReplayClose').click();


 get('sonarPhoneConnect').click();assert.deepEqual(calls.at(-1),{enabled:true,beam:8});
 get('sonarPhoneControls').click();assert(get('sonarDeviceDialog').open);
 assert.equal(get('nauticSondeur').contains(get('sonarDeviceDialog')),false,'dialog deliberately lives outside the panel');
 get('sonarDeviceHz').value='10';get('sonarDeviceApply').click();assert.deepEqual(calls.at(-1),{beam:8,minimum:0,maximum:0,displayHz:0,depthScale:10});
 w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'LIVE',sample:true,depth:1.9,beam:8,minimum:0,maximum:0,displayHz:0,packets:1,delivered:1,temperature:18}));
 assert.match(w.document.querySelector('.sondeur-reading').textContent,/1,90/);
 assert.equal(get('sondeurTemperature').textContent,'18 °C');assert.ok(!get('sondeurTemperature').hidden);assert.ok(!get('sondeurDepth').hidden);assert.ok(!w.document.querySelector('.sondeur-tools').contains(get('sondeurDepth')));
 assert.equal(get('sondeurDepth').contains(get('sondeurDepthValue')),true);
 let time=100000;w.Date.now=()=>time+=50;
 const bars=w.document.querySelector('.sondeur-bars');Object.defineProperty(bars,'clientWidth',{value:300});
 for(let i=0;i<350;i++)w.nauticSondeur.addReading(2);
 assert([...bars.children].reduce((sum,node)=>sum+parseFloat(node.style.width),0)>=300,'direct frames fill the history to the screen edge');
 const count=bars.children.length;w.nauticSondeur.addReading(2);
 assert.equal(bars.children.length,count,'equal depths still advance a full history');

 assert.equal(get('sondeurPlay').hidden,true,'demo start is hidden');
 assert.equal(get('sondeurSimulationRate').closest('label').hidden,true,'demo speed is hidden');
 assert.equal(get('sondeurToggle').textContent,'Sonde');
 w.nauticSondeurSetEnabled(false);
 assert.equal(get('nauticSondeur').hidden,true,'297 owns the whole sonar panel');assert.ok(get('sondeurTemperature').hidden);assert.ok(get('nauticSonarMenu').hidden);assert.ok(!get('nauticMapToolbar').hidden);
 assert.deepEqual(calls.at(-1),{enabled:false,beam:8},'297 stops the physical link');
 assert.equal(w.nauticSondeur.addReading(1),false,'disabled sonar cannot trigger readings or alarms');
 w.nauticSondeurSetEnabled(true);assert.equal(get('nauticSondeur').hidden,false);
 get('sondeurDemoStart').click();assert.equal(get('sondeurTitle').textContent,'DÉMO · FICTIF');assert.ok(!get('sondeurDepth').hidden);assert.ok(!get('sondeurTemperature').hidden);assert.equal(get('sondeurTemperature').textContent,'— °C');assert.equal(w.nauticSondeurRunning(),false,'demo is not a hardware watch');assert.equal(w.nauticSondeur.addReading(1),false,'live packet cannot contaminate explicit demo');get('sondeurDemoStart').click();assert.equal(get('sondeurTitle').textContent,'Sonde');
 assert.deepEqual(errors,[],'no DOM errors during connect, popup or received sample');
 console.log('PASS: full sonar DOM startup, native ready/connect, external dialog, apply and sample rendering');
} finally {dom.window.close();}
