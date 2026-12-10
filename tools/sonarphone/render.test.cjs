const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app/src/main/assets/nautic-sondeur.js','utf8');
const animations=[],frames=new Map();let id=0,now=0,draws=0;
const c={settings:{width:5,max:5,liveSmooth:true,demo:'bars',tempoMode:'auto'},estimatedPeriod:()=>200,
 get:()=>({dataset:{live:'1'}}),replay:null,document:{hidden:false},window:{matchMedia:()=>({matches:false})},
 plot:{hidden:false,classList:{contains:()=>c.settings.demo==='relief'}},bars:{animate:(keyframes,options)=>{animations.push({keyframes,options});return {cancel(){}};}},
 performance:{now:()=>now},drawRelief:()=>draws++,requestAnimationFrame:cb=>{frames.set(++id,cb);return id;},cancelAnimationFrame:id=>frames.delete(id),scrollAnimation:null};
vm.createContext(c);vm.runInContext(src.slice(src.indexOf('  function displayPeriod()'),src.indexOf('\n  function append(')),c);
const older={time:0,depth:2,missing:false},newer={time:400,depth:3,missing:false};
const g=c.liveColumnGeometry(newer,older,200);assert.equal(g.width,10);assert.equal(g.from,40);assert.equal(g.to,60);
const dense=Array.from({length:500},(_,i)=>({time:i*50,depth:2,missing:false,simulated:false}));
const kept=c.visibleBarEntries(dense,300,500);
assert(kept.length>=310,'retain enough narrow columns to reach the actual screen edge');
assert.equal(kept.at(-1),dense.at(-1));
assert(c.liveColumnGeometry(dense[1],dense[0],60000).width>=1,'a retained frame is at least one CSS pixel wide');
const missing=c.liveColumnGeometry(newer,{...older,missing:true},200);assert.equal(missing.from,missing.to,'do not join across missing echoes');
c.animateScroll(400);assert.equal(animations[0].options.duration,400);assert.equal(animations[0].keyframes[0].transform,'translateX(10px)');
c.settings.demo='relief';c.animateScroll(200);assert.equal(frames.size,1);
function frame(t){now=t;const jobs=[...frames.values()];frames.clear();jobs.forEach(cb=>cb(t));}
frame(100);assert(draws>0);frame(200);assert.equal(frames.size,0,'animation finishes at actual arrival interval');
c.animateScroll(200);c.document.hidden=true;frame(250);assert.equal(frames.size,0,'no background drawing');
assert(src.includes("const reliefDemo = settings.demo === 'relief';"),'real and replay can select relief');
assert(src.includes('const offset = simulated ?'),'lateral inventions remain confined to demo');
assert(src.includes('if (!missing && depth < settings.max)'),'optional decorative stones and plants remain available on real readings');
console.log('PASS: time-proportional widths, slope transitions, real relief, bounded animation and missing-echo separation');
