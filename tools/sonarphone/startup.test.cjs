const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
// A real DOM catches queries accidentally scoped to the wrong subtree.
const dom=new JSDOM('<!doctype html><html><body><div id="mapWrap"></div></body></html>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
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
 get('sonarPhoneConnect').click();assert.deepEqual(calls.at(-1),{enabled:true,beam:8});
 get('sonarPhoneControls').click();assert(get('sonarDeviceDialog').open);
 assert.equal(get('nauticSondeur').contains(get('sonarDeviceDialog')),false,'dialog deliberately lives outside the panel');
 get('sonarDeviceHz').value='10';get('sonarDeviceApply').click();assert.deepEqual(calls.at(-1),{beam:8,minimum:0,maximum:0,displayHz:0,depthScale:10});
 w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'LIVE',sample:true,depth:1.9,beam:8,minimum:0,maximum:0,displayHz:0,packets:1,delivered:1,temperature:18}));
 assert.match(w.document.querySelector('.sondeur-reading').textContent,/1,90/);
 assert.equal(get('sondeurTemperature').textContent,'18 °C');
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
 assert.equal(get('nauticSondeur').hidden,true,'297 owns the whole sonar panel');
 assert.deepEqual(calls.at(-1),{enabled:false,beam:8},'297 stops the physical link');
 assert.equal(w.nauticSondeur.addReading(1),false,'disabled sonar cannot trigger readings or alarms');
 w.nauticSondeurSetEnabled(true);assert.equal(get('nauticSondeur').hidden,false);
 get('sondeurDemoStart').click();assert.equal(get('sondeurTitle').textContent,'DÉMO · FICTIF');assert.equal(w.nauticSondeurRunning(),false,'demo is not a hardware watch');assert.equal(w.nauticSondeur.addReading(1),false,'live packet cannot contaminate explicit demo');get('sondeurDemoStart').click();assert.equal(get('sondeurTitle').textContent,'Sonde');
 assert.deepEqual(errors,[],'no DOM errors during connect, popup or received sample');
 console.log('PASS: full sonar DOM startup, native ready/connect, external dialog, apply and sample rendering');
} finally {dom.window.close();}
