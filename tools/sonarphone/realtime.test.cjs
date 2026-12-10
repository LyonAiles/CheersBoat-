const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
 const dom=new JSDOM('<div id="mapWrap"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
 try{
  const w=dom.window,errors=[];w.addEventListener('error',e=>errors.push(e.error));
  w.HTMLCanvasElement.prototype.getContext=()=>null;w.HTMLMediaElement.prototype.play=()=>Promise.resolve();w.HTMLMediaElement.prototype.pause=()=>{};
  w.NauticAndroid={sonarPhoneReady(){},sonarPhoneConnect(){}};
  w.eval(fs.readFileSync('app/src/main/assets/nautic-sondeur.js','utf8'));
  const get=id=>w.document.getElementById(id),bars=w.document.querySelector('.sondeur-bars');
  Object.defineProperty(bars,'clientWidth',{value:300});get('sondeurToggle').click();
  const send=samples=>w.nauticSonarPhoneEvent(JSON.stringify({enabled:true,state:'LIVE',sample:true,depth:samples.at(-1).depth,temperature:18,displayHz:0,samples}));
  const tick=()=>new Promise(resolve=>w.requestAnimationFrame(resolve));
  send([{depth:2,time:1000},{depth:2,time:1001},{depth:1.2,time:1002},{depth:2,time:1003}]);
  await tick();
  assert.deepEqual([...bars.children].map(n=>n.dataset.depth),['2','2','1.2','2'],'duplicate values and a short shallow peak each retain their own bar');
  const node=bars.children[1];send([{depth:2,time:1004}]);await tick();
  assert.equal(bars.children[1],node,'existing DOM columns are reused');assert.equal(bars.children.length,5);
  assert.equal(bars.children[4].style.width,'5px','direct mode does not squeeze arrivals into subpixel columns');
  assert.equal(get('sondeurLiveSmooth').checked,false,'no interpolated delay in direct mode');
  assert.deepEqual(errors,[]);
  console.log('PASS: packet batches preserve duplicates, shallow peaks and order; rendering reuses existing bars without animation');
 }finally{dom.window.close();}
})().catch(error=>{console.error(error);process.exit(1);});
