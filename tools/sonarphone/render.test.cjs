const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app/src/main/assets/nautic-sondeur.js','utf8');
const animations=[],frames=new Map();let id=0,now=0,draws=0;
const c={settings:{width:5,max:5,liveSmooth:true,demo:'bars',tempoMode:'auto'},estimatedPeriod:()=>200,
 get:()=>({dataset:{live:'1'}}),replay:null,document:{hidden:false},window:{matchMedia:()=>({matches:false})},
 plot:{hidden:false,classList:{contains:()=>c.settings.demo==='relief'}},bars:{animate:(keyframes,options)=>{animations.push({keyframes,options});return {cancel(){}};}},
 performance:{now:()=>now},drawRelief:()=>draws++,requestAnimationFrame:cb=>{frames.set(++id,cb);return id;},cancelAnimationFrame:id=>frames.delete(id),scrollAnimation:null};
vm.createContext(c);vm.runInContext(src.slice(src.indexOf('  function displayPeriod()'),src.indexOf('\n  function append(')),c);
const older={time:0,depth:2,missing:false},newer={time:400,depth:3,missing:false};
const g=c.liveColumnGeometry(newer,older,200);assert.equal(g.width,5);assert.equal(g.from,40);assert.equal(g.to,60);
const dense=Array.from({length:500},(_,i)=>({time:i*50,depth:2,missing:false,simulated:false}));
const kept=c.visibleBarEntries(dense,300,500);
assert(kept.length*5>=310,'fixed-width columns cover the viewport plus margin');
assert.equal(kept.at(-1),dense.at(-1));
assert(c.liveColumnGeometry(dense[1],dense[0],60000).width>=1,'a retained frame is at least one CSS pixel wide');
const missing=c.liveColumnGeometry(newer,{...older,missing:true},200);assert.equal(missing.from,missing.to,'do not join across missing echoes');
c.animateScroll(400);assert.equal(animations.length,0,'live arrival does not translate columns, even with old smoothing enabled');
c.settings.demo='relief';c.animateScroll(200);assert.equal(frames.size,0,'live input never animates virtual relief');
c.get=()=>({dataset:{}});c.settings.demo='bars';c.settings.scrollSteps=4;
c.animateScroll(400);assert.equal(animations[0].options.duration,400,'demo animation stays isolated');
assert(src.includes("const reliefDemo = settings.demo === 'relief' && !get('sondeurTitle').dataset.live;"),'the former relief demo is still isolated from real readings');
assert(src.includes('const offset = simulated ?'),'lateral inventions remain confined to demo');
assert(src.includes('if (!missing && depth < settings.max)'),'optional decorative stones and plants remain available on real readings');
// Frontal geometry uses exactly the measured central depth, reverses
// curvature as the seabed rises and does not invent a missing/hors-scale echo.
const front={};vm.createContext(front);vm.runInContext(src.slice(src.indexOf('  function frontWaveGeometry('),src.indexOf('  let frontFix=')),front);
const deep=front.frontWaveGeometry(2.2,2,3,420,300),shallow=front.frontWaveGeometry(2,2.2,3,420,300);
assert.ok(deep.bend>0&&shallow.bend<0);
assert.equal(deep.surface(210),220);
for(const phase of [0,.5,1.5,3.8,6]){
 const wave=front.frontWaveGeometry(2.2,2,3,420,300,phase);
 assert.equal(wave.surface(210),220);
 for(let x=0;x<=420;x++)assert.ok(wave.surface(x)>=0&&wave.surface(x)<=300);
}
assert.notEqual(deep.surface(105),deep.surface(315));
for(const phase of [0,.5,1.5,3.8,6]){
 const wave=front.frontWaveGeometry(1.5,1.5,3,420,300,phase);
 for(let x=0;x<=420;x++)assert.ok(Math.abs(wave.surface(x)-150)<=300*.09*.69+1e-8,'bounded irregular decorative terrain');
}
// Random-looking slopes include numerous local rises and hollows, rather than one sine.
const profile=Array.from({length:65},(_,i)=>front.frontWaveGeometry(1.5,1.5,3,420,300,0).surface(i*420/64));
let turns=0;for(let i=1;i<profile.length-1;i++)if((profile[i]-profile[i-1])*(profile[i+1]-profile[i])<0)turns++;
assert.ok(turns>=6,'accidented ground has several independent asperities');assert.equal(profile[32],150,'the actual measured centre is invariant');
assert.equal(shallow.y,200);
assert.equal(front.frontWaveGeometry(3.1,2.9,3,420,300),null);
assert.equal(front.frontWaveGeometry(null,2,3,420,300),null);
assert.equal(front.frontWaveGeometry(2,null,3,420,300).bend,0);
const decor=front.frontDecor(150);
assert.equal(JSON.stringify(decor),JSON.stringify(front.frontDecor(150)),'same position gives stable scenery');
const counts=new Set(Array.from({length:80},(_,i)=>front.frontDecor(i*8).length));assert.ok(counts.size>3,'independent random arrivals give variable counts');
assert.ok(Array.from({length:80},(_,i)=>front.frontDecor(i*8)).flat().some(d=>d.plant));
assert.ok(Array.from({length:80},(_,i)=>front.frontDecor(i*8)).flat().some(d=>!d.plant));
const sample=Array.from({length:400},(_,i)=>front.frontDecor(i*60)).flat();
const plants=sample.filter(d=>d.plant).length;
assert.ok(plants/sample.length>.48&&plants/sample.length<.62,'slightly more plants without suppressing stones');
assert.ok(decor.every(d=>d.age>=0&&d.age<=1&&d.fade>=0&&d.fade<=1));
const before=front.frontDecor(150),after=front.frontDecor(150.01);for(const d of before.filter(d=>d.age<.999)){assert.ok(after.some(e=>Math.abs(e.age-d.age-.01/60)<1e-8&&e.lane===d.lane&&e.plant===d.plant),'individual object remains stable while moving');}
const speedContext={window:{},currentReading:null,history:[],replay:null,document:{hidden:false},quietDemo:false,Date:{now:()=>10000},frontFix:{t:9990,acc:8,speed:2},settings:{simulationRate:1},timer:1};
vm.createContext(speedContext);vm.runInContext(src.slice(src.indexOf('  function frontSpeed()'),src.indexOf("  window.addEventListener('nauticgpsfix'")),speedContext);
assert.equal(speedContext.frontSpeed(),2);speedContext.frontFix.speed=0;assert.equal(speedContext.frontSpeed(),0);
speedContext.frontFix={t:-1000,acc:10,speed:2};assert.equal(speedContext.frontSpeed(),0);
speedContext.frontFix={t:9990,acc:60,speed:2};assert.equal(speedContext.frontSpeed(),0);
speedContext.quietDemo=true;assert.equal(speedContext.frontSpeed(),1.4);speedContext.replay={};assert.equal(speedContext.frontSpeed(),0);
console.log('PASS: fixed contiguous widths, viewport coverage, measured geometry and separate demo animation');
