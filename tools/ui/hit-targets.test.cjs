const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<button id="a">A</button><button id="b">B</button>',{runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window;
 const computed=w.getComputedStyle.bind(w);w.getComputedStyle=(el,pseudo)=>pseudo?{content:'none'}:computed(el);
 const a=w.document.getElementById('a'),b=w.document.getElementById('b');
 const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
 a.getBoundingClientRect=()=>rect(10,10,34,32);b.getBoundingClientRect=()=>rect(48,10,34,32);
 w.eval(fs.readFileSync('app/src/main/assets/nautic-hit-targets.js','utf8'));
 w.nauticHitTargets.refresh();
 assert.equal(a.style.width,'');assert.equal(a.style.height,'');
 assert.equal(a.style.getPropertyValue('--hit-right'),'2px','4 px gap is shared rather than overlapped');
 assert.equal(b.style.getPropertyValue('--hit-left'),'2px');
 const regions=w.nauticHitTargets.regions;
 for(const pair of [[rect(0,0,34,32),rect(38,0,34,32)],[rect(0,0,34,32),rect(0,36,34,32)],[rect(0,0,34,32),rect(36,34,34,32)]]){
  const [p,q]=regions(pair);assert(p.right<=q.left||q.right<=p.left||p.bottom<=q.top||q.bottom<=p.top,'invisible regions never overlap');
 }
 let clicks=0;a.onclick=()=>clicks++;a.click();assert.equal(clicks,1,'no synthetic duplicate click');
 a.style.position='absolute';w.nauticHitTargets.refresh();assert.equal(a.style.position,'absolute','absolute controls keep their placement');
 b.disabled=true;w.nauticHitTargets.refresh();assert.equal(b.classList.contains('nautic-hit-target'),false);
 console.log('PASS: invisible native hit padding, shared gaps, no overlap, no duplicate clicks, unchanged dimensions/absolute placement');
}finally{dom.window.close();}
