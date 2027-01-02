const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {JSDOM}=require('jsdom');
const path='app/src/main/assets/nautic-adaptive-layout.js';
const {calculate}=require('../../'+path);
// CSS viewport dimensions (not marketing/display pixel counts), with
// small phones, tall phones, foldables, tablets, car screens and desktops.
const screens=[[280,400],[320,568],[360,640],[360,740],[393,820],[412,892],[430,932],[480,800],[540,240],[560,280],[640,320],[740,360],[892,412],[600,900],[768,1024],[1024,768],[1024,600],[1366,768],[1920,1080]];
for(const [w,h] of screens)for(const flagsAbove of [false,true]){
 const p=calculate(w,h,{flagsAbove,helpCount:3});
 assert.ok(p.mapWidth>0&&p.mapHeight>0,w+'x'+h);
 assert.ok(p.gap>=2&&p.gap<=5);
 if(p.side){
  assert.equal(p.left+p.mapWidth+p.right+2*p.gap,w);
  assert.equal(p.header+p.gap+p.mapHeight+p.lower+p.instruments+2*p.gap,h);
  assert.ok(p.mapWidth>=w*.58);
 }else{
  assert.equal(p.header+p.gap+p.upper+p.mapHeight+p.lower+p.instruments+p.cameras+4*p.gap,h);
  if(h>=568)assert.ok(p.mapHeight>=h*.47,'protected chart '+w+'x'+h);
 }
 if(p.railVertical){
  const homeBottom=p.toolbar+p.gap+p.step+p.railButton;
  const engineTop=p.mapHeight-30-6*p.railButton-5*p.gap;
  assert.ok(homeBottom<=engineTop,'vertical rail overlap '+w+'x'+h);
 }else if(p.railCombined){
  assert.ok(8*p.railButton+7*p.gap+8<=p.mapWidth,'horizontal rail width '+w+'x'+h);
  assert.ok(p.mapHeight-30-p.railButton>=p.toolbar,'horizontal rail crosses toolbar '+w+'x'+h);
 }else{
  assert.ok(p.railCols*p.railButton+(p.railCols-1)*p.gap+8<=p.mapWidth);
 }
 assert.equal(p.toolbarButton+12,p.toolbar);
 assert.ok(8*p.toolbarButton+7*2+8<=p.mapWidth);
 // Layout independent of an arbitrary appearance slider value.
 assert.deepEqual(p,calculate(w,h,{flagsAbove,helpCount:3,buttonGap:24,centralHeight:100,scale:130}));
}
// Execute the real dashboard integration without a GPU. Geometry is
// separately tested above; JSDOM cannot validate rendered rectangles.
const dom=new JSDOM('<html><body><div id="app"><header><div class="brand"><i>CheersBoat</i><span id="nauticLanguageFlags"></span></div><div id="nauticHeaderControls"><button></button><button></button><button></button></div></header><div class="layout"><div id="mapWrap"></div></div></div><button id="clock">15:49</button></body></html>',{runScripts:'outside-only'});
const w=dom.window,d=w.document,app=d.getElementById('app');
Object.defineProperties(app,{clientWidth:{configurable:true,value:393},clientHeight:{configurable:true,value:852}});
d.documentElement.style.setProperty('--nautic-safe-top','28px');
w.eval(fs.readFileSync(path,'utf8'));
assert.equal(app.dataset.adaptiveMode,'stack');
assert.equal(d.getElementById('clock').parentNode.tagName,'HEADER');
assert.equal(d.getElementById('nauticLanguageFlags').parentNode.tagName,'HEADER');
assert.equal(app.style.getPropertyValue('--nautic-scale'),'1');
assert.ok(app.style.getPropertyValue('--adaptive-upper').endsWith('px'));
assert.ok(app.classList.contains('nautic-adaptive-layout'));
assert.match(fs.readFileSync('app/src/main/assets/nautic-adaptive-layout.css','utf8'),/grid-template-areas:"upper" "navigation" "lower" "instruments" "cameras"/);
assert.match(fs.readFileSync('app/src/main/assets/index.html','utf8'),/nautic-adaptive-layout\.js/);
const html=fs.readFileSync('app/src/main/assets/index.html','utf8');
assert.match(html,/class="nautic-startup nautic-dashboard-unlaid"/);
assert.match(html,/html\.nautic-dashboard-unlaid #app\{opacity:0!important;pointer-events:none!important\}/);
assert.match(html,/DOMContentLoaded',\(\)=>requestAnimationFrame\(\(\)=>document.documentElement.classList.remove\('nautic-dashboard-unlaid'\)\)/);
dom.window.close();
console.log('PASS 38 viewport / safe-area variants: disjoint layout tracks, map budget, rail allocation, preference independence, real header reparenting');
