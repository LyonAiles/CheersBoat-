const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app/src/main/assets/nautic-sondeur.js','utf8');
const fn=src.slice(src.indexOf('  function append('),src.indexOf('\n  function setPlayButton('));
let now=0;const animation=[],sounds=[];
const c={window:{addEventListener(){}},manualPlot:true,receivingBatch:false,history:[],historyLimit:4,replay:null,plot:{hidden:false},settings:{caution:2},autoSuppressed:true,speed:0,
 record:(depth)=>({depth,time:now+=200,simulated:false,missing:depth===null}),confirmDepth:e=>e.missing?null:e.depth,refreshView(){},animateScroll:ms=>animation.push(ms),updateSound:d=>sounds.push(d)};
vm.createContext(c);vm.runInContext(fn,c);
[2.3,2.2,2.1].forEach(d=>c.append(d));
assert.equal(c.history.length,3,'live readings scroll while stationary');
assert.deepEqual(c.history.map(x=>x.depth),[2.3,2.2,2.1]);assert.deepEqual(animation,[200,200]);
c.speed=undefined;c.append(2);assert.equal(c.history.length,4,'GPS is not required');
c.append(null);assert.equal(c.history.length,4,'history stays bounded');assert.equal(sounds.at(-1),null);
c.append(1.9);assert.equal(c.history.at(-1).depth,1.9,'reception resumes after missing data');
console.log('PASS: live sonar scrolls at rest and without GPS, preserves consecutive readings, bounds history and resumes after gaps');
