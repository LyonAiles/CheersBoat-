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
 get('sonarDeviceHz').value='10';get('sonarDeviceApply').click();assert.deepEqual(calls.at(-1),{beam:8,minimum:0,maximum:0,displayHz:10});
 w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'LIVE',sample:true,depth:1.9,beam:8,minimum:0,maximum:0,displayHz:10,packets:1,delivered:1}));
 assert.match(w.document.querySelector('.sondeur-reading').textContent,/1,90/);
 assert.deepEqual(errors,[],'no DOM errors during connect, popup or received sample');
 console.log('PASS: full sonar DOM startup, native ready/connect, external dialog, apply and sample rendering');
} finally {dom.window.close();}
