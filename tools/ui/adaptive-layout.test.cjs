const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {JSDOM}=require('jsdom');
const path='app/src/main/assets/nautic-adaptive-layout.js';
const {calculate,flagSlots}=require('../../'+path);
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
 const engineTop=p.mapHeight-p.railBottom-p.railStack;
 const upperEnd=p.railStart+(p.railTopRows-1)*p.step+p.railButton;
 assert.ok(upperEnd+p.railGap<=engineTop,'nine right controls do not overlap '+w+'x'+h);
 assert.ok(p.railCols*p.railButton+(p.railCols-1)*p.railGap+8<=p.mapWidth);
 assert.equal(p.railStart,p.toolbar+p.railGap);
 assert.ok(p.homeTop>=p.railStart&&p.sceneTop>=p.railStart);
 if(p.railVertical){
  assert.equal(p.homeTop,p.railStart+p.step);
  assert.equal(p.sceneTop,p.homeTop+p.step);
  assert.equal(p.sceneRight,4);
 }else assert.ok(p.railCols>=2,'right columns');
 // Check every rail rectangle, including the separately owned 1122
 // group, and all four optional camera controls on the opposite edge.
 const b=p.railButton,st=p.step,rail=[];
 for(let i=0;i<3;i++)rail.push({x:p.mapWidth-4-b-(i%p.railCols)*st,y:p.railStart+Math.floor(i/p.railCols)*st});
 for(let i=0;i<6;i++)rail.push({x:p.mapWidth-4-b-(p.railCols-1-i%p.railCols)*st,y:engineTop+Math.floor(i/p.railCols)*st});
 const cams=Array.from({length:4},(_,i)=>({x:4+i*st,y:p.toolbar+p.gap}));
 const intersects=(a,c)=>a.x<c.x+b&&a.x+b>c.x&&a.y<c.y+b&&a.y+b>c.y;
 for(let i=0;i<rail.length;i++){
  const r=rail[i];assert.ok(r.y>=p.toolbar&&r.y+b<=p.mapHeight-p.railBottom);
  for(const other of rail.slice(i+1))assert.ok(!intersects(r,other),'right rail intersection');
  for(const cam of cams)assert.ok(!intersects(r,cam),'camera and right rail intersection '+w+'x'+h);
 }
 const sonarScaleRight=p.mapWidth-(4+p.railCols*p.step);
 assert.ok(sonarScaleRight>=40,'sonar graduation has room '+w+'x'+h);
 for(const r of rail)assert.ok(sonarScaleRight+p.railGap<=r.x,'sonar graduation clear of every right command '+w+'x'+h);
 assert.ok(p.railGap>=6);
 assert.equal(p.toolbarButton+10,p.toolbar);
 assert.ok(8*p.toolbarButton+7*2+8<=p.mapWidth);
 // Layout independent of an arbitrary appearance slider value.
 assert.deepEqual(p,calculate(w,h,{flagsAbove,helpCount:3,buttonGap:24,centralHeight:100,scale:130}));
}
// Native cutout geometry: selected language at right, remaining five at left, as high
// as possible, outside the rounded corner, camera and battery.
for(const [width,inset] of [
 [360,{top:40,left:0,right:0,notchLeft:163,notchRight:197,notchBottom:34,batteryAbove:true,batteryLeft:258,batteryRight:326,batteryTop:3,batteryBottom:17}],
 [320,{top:30,left:0,right:0,notchLeft:143,notchRight:177,notchBottom:30,batteryLeft:212,batteryRight:280,batteryTop:3,batteryBottom:17}],
 [412,{top:35,left:0,right:0,notchLeft:188,notchRight:224,notchBottom:35,batteryLeft:301,batteryRight:369,batteryTop:3,batteryBottom:17}],
 [393,{top:25,left:0,right:0,notchLeft:176,notchRight:217,notchBottom:25,batteryLeft:285,batteryRight:353,batteryTop:3,batteryBottom:17}]
]){
 const slots=flagSlots(width,inset);assert.ok(slots,JSON.stringify(inset));assert.equal(slots.rects.length,6);
 assert.ok(slots.rects[0].x>=inset.notchRight);assert.ok(slots.rects[0].x+slots.size<inset.batteryLeft);
 for(const r of slots.rects.slice(1)){assert.equal(r.y,2);assert.ok(r.x>=12&&r.x+r.size<inset.notchLeft);}
 for(const r of slots.rects){assert.ok(r.y+r.size<=slots.top);assert.ok(r.y>=inset.batteryBottom||r.x+r.size<=inset.batteryLeft||r.x>=inset.batteryRight);}
 assert.ok(slots.top<=inset.top+4);
 assert.ok(slots.top>=inset.notchBottom-6);
}
assert.ok(flagSlots(360,{top:0}),'notchless devices also avoid an empty strip');
assert.equal(flagSlots(360,{top:40,notchLeft:163,notchRight:197,notchBottom:40}).top,34,'title approaches centered notch by six pixels');
assert.equal(flagSlots(360,{top:40,notchLeft:130,notchRight:170,notchBottom:40}).top,40,'offset notch cannot cover brand or buttons');
assert.ok(flagSlots(360,{top:28}),'safe-height-only Android report retains usable top area');
// Execute the real dashboard integration without a GPU. Geometry is
// separately tested above; JSDOM cannot validate rendered rectangles.
const dom=new JSDOM('<html><body><div id="app"><header><div class="brand"><i>CheersBoat</i><span id="nauticLanguageFlags"><button data-language="fr"></button><button data-language="en"></button><button data-language="nl"></button><button data-language="it"></button><button data-language="es"></button><button data-language="de"></button></span></div><div id="nauticHeaderControls"><button></button><button></button><button></button></div></header><div class="layout"><div id="mapWrap"></div></div></div><button id="clock">15:49</button></body></html>',{runScripts:'outside-only'});
const w=dom.window,d=w.document,app=d.getElementById('app');
Object.defineProperties(app,{clientWidth:{configurable:true,value:393},clientHeight:{configurable:true,value:852}});
d.documentElement.style.setProperty('--nautic-safe-top','28px');
w.requestAnimationFrame=cb=>{cb();return 1;};
w.NauticCatalog={language:()=> 'it'};
w.eval(fs.readFileSync(path,'utf8'));
assert.equal(d.querySelector('[data-language=it]').dataset.adaptiveHonor,'true');
assert.equal(d.querySelector('[data-language=fr]').dataset.adaptiveHonor,'false');
assert.ok(parseInt(d.querySelector('[data-language=it]').style.getPropertyValue('--flag-x'))>parseInt(d.querySelector('[data-language=fr]').style.getPropertyValue('--flag-x')));
const honorX=d.querySelector('[data-language=it]').style.getPropertyValue('--flag-x');
w.NauticCatalog.language=()=> 'de';w.dispatchEvent(new w.Event('nautic-language-change'));
assert.equal(d.querySelector('[data-language=de]').dataset.adaptiveHonor,'true');
assert.equal(d.querySelector('[data-language=de]').style.getPropertyValue('--flag-x'),honorX);
assert.equal(d.querySelector('[data-language=it]').dataset.adaptiveHonor,'false');
assert.equal(app.dataset.adaptiveMode,'stack');
assert.equal(d.getElementById('clock').parentNode.tagName,'HEADER');
assert.equal(d.getElementById('clock').dataset.nauticHitStrict,'true');
assert.ok([...d.querySelectorAll('#nauticHeaderControls button')].every(b=>b.dataset.nauticHitStrict==='true'));
assert.equal(d.getElementById('nauticLanguageFlags').parentNode.id,'app');
assert.equal(app.style.getPropertyValue('--nautic-scale'),'1');
assert.ok(app.style.getPropertyValue('--adaptive-upper').endsWith('px'));
assert.ok(app.classList.contains('nautic-adaptive-layout'));
assert.match(fs.readFileSync('app/src/main/assets/nautic-adaptive-layout.css','utf8'),/\.gauges>#trematageCard\{\s*width:100%!important/);
assert.match(fs.readFileSync('app/src/main/assets/nautic-adaptive-layout.css','utf8'),/grid-template-areas:"upper" "navigation" "lower" "instruments" "cameras"/);
assert.match(fs.readFileSync('app/src/main/assets/index.html','utf8'),/nautic-adaptive-layout\.js/);
const html=fs.readFileSync('app/src/main/assets/index.html','utf8');
assert.match(html,/class="nautic-startup nautic-dashboard-unlaid"/);
assert.match(html,/html\.nautic-dashboard-unlaid #app\{opacity:0!important;pointer-events:none!important\}/);
assert.match(html,/DOMContentLoaded',\(\)=>requestAnimationFrame\(\(\)=>document.documentElement.classList.remove\('nautic-dashboard-unlaid'\)\)/);
const css=fs.readFileSync('app/src/main/assets/nautic-adaptive-layout.css','utf8');
assert.match(css,/\.sondeur-depth-marks\{\s*right:calc\(4px \+ var\(--adaptive-rail-cols\) \* var\(--adaptive-step\)\)/);
assert.match(css,/\.sondeur-deployed :is\(#nauticVectorMap,#map\)\{z-index:auto!important\}/);
assert.match(css,/\.sondeur-deployed :is\(\.maplibregl-ctrl-bottom-right,\.maplibregl-ctrl-top-right,\.leaflet-right\)\{\s*z-index:860!important/);
assert.match(css,/background:rgba\(9,65,99,\.58\)!important/);
assert.doesNotMatch(fs.readFileSync('app/src/main/assets/nautic-sondeur.css','utf8'),/sondeur-deployed > :not\(#nauticSondeur/);
assert.match(css,/#mapRecenter\{\s*top:var\(--adaptive-rail-start\)/);
assert.match(css,/#mapRaceRecenter\{\s*top:var\(--adaptive-home-top\)/);
assert.match(css,/top:var\(--adaptive-scene-top\).*right:var\(--adaptive-scene-right\)/);
assert.match(css,/\.nautic-flight-priority #app\.nautic-adaptive-layout :is\(\.right,#trematageCard\)/);
const java=fs.readFileSync('app/src/main/java/fr/nautic/test/DashboardCameras.java','utf8');
assert.match(java,/if\(active\)\{\s*hideAnimationViews\(\);\s*if\(animationMayPause/);
assert.match(java,/centralReady&&!animationPriority\?View.VISIBLE/);
dom.window.close();
console.log('PASS 38 viewport / safe-area variants: disjoint layout tracks, map budget, rail allocation, preference independence, real header reparenting');
