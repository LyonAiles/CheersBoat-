const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app/src/main/assets/nautic-sondeur.js','utf8');
const start=src.indexOf('  const sonarStatus ='),end=src.lastIndexOf('\n})();');
const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',value:'8',dataset:{}});return nodes.get(id);};
const samples=[],calls=[];
const c={initialProbe:null,connectionNotice:'',dualWifiWaiting:false,setText(node,value){node.textContent=value;},cancelInitialProbe(){},playButton:get('sondeurPlay'),quietDemo:false,dailyMeasurement:false,watchForMissingReading(){},sonarRequested:true,append:(d,a,t,absent)=>{assert.equal(absent,true);samples.push(d);},sonarEnabled:true,panel:{hidden:false},stop(){},refreshView(){},endReplay(){},deviceGet:get,sonarMetrics:{},sonarOptions:{beam:8,minimum:0,maximum:0,displayHz:5},sonarPending:null,deviceDialog:{open:false},renderSonarMetrics(){},get,window:{nauticSondeur:{addReading:d=>samples.push(d)},NauticAndroid:{sonarPhoneReady:()=>calls.push('ready'),sonarPhoneConnect:(e,b)=>calls.push([e,b])}},clearTimeout(){},missingTimer:1,lastArrival:10,endReplay(){},stop(){calls.push('stop');}};
vm.createContext(c);vm.runInContext(src.slice(start,end),c);
assert.equal(calls[0],'ready');assert.equal(get('sonarPhoneConnect').onclick,undefined,'old settings connection is retired');vm.runInContext('connectSonar(true)',c);assert.deepEqual(calls.at(-1),[true,8]);
const send=e=>c.window.nauticSonarPhoneEvent(JSON.stringify(e));
send({state:'LIVE',enabled:true,sample:true,depth:1.9,packets:1,beam:8});assert.deepEqual(samples,[1.9]);assert.equal(get('sondeurPlay').hidden,true);
send({state:'LIVE',enabled:true,sample:true,depth:NaN});assert.equal(samples.at(-1),null); // JSON represents missing as null.
get('sondeurTitle').dataset.live='1';send({state:'LOST',enabled:true});assert.equal(samples.at(-1),null);
send({state:'LIVE',enabled:true,sample:true,depth:999});assert.equal(samples.length,3);
send({state:'LIVE',enabled:false,sample:true,depth:2});assert.equal(samples.length,3);
send({state:'OFF',enabled:false});assert.equal(get('sondeurPlay').hidden,true);assert.equal(samples.at(-1),null);assert.equal(c.lastArrival,null);
assert(src.includes('if(entry.missing||!Number.isFinite(entry.depth)){resetDepthConfirmation();return null;}'),'missing values reset confirmation; no previous shallow reading sounds');
console.log('PASS: connect controls, live sample delivery, invalid values, disconnect and stale-reading sound suppression');
