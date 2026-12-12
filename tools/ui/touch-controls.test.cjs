const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
for(const recorded of [false,true]){
 const dom=new JSDOM('<div id="mapWrap"></div>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
 try{
  const w=dom.window,calls=[],errors=[];w.addEventListener('error',e=>errors.push(e.error));
  w.HTMLCanvasElement.prototype.getContext=()=>null;w.HTMLMediaElement.prototype.play=()=>Promise.resolve();w.HTMLMediaElement.prototype.pause=()=>{};
  w.NauticAndroid={sonarPhoneReady(){},mapInteraction:v=>calls.push(v)};
  if(recorded)w.localStorage.setItem('nautic-sondeur-recordings',JSON.stringify(Array.from({length:4000},(_,i)=>({depth:2.1,simulated:false,missing:false,time:Date.now()-4000+i}))));
  const style=w.document.createElement('style');style.textContent=fs.readFileSync('app/src/main/assets/nautic-sondeur.css','utf8');w.document.head.append(style);
  w.eval(fs.readFileSync('app/src/main/assets/nautic-map-interaction.js','utf8'));
  w.eval(fs.readFileSync('app/src/main/assets/nautic-sondeur.js','utf8'));
  let writes=0;const set=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(...args){writes++;return set.apply(this,args);};
  const get=id=>w.document.getElementById(id),bar=w.document.querySelector('.sondeur-replay');
  get('sondeurReplay').dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,button:0}));
  assert.equal(w.nauticMapInteracting,false,'294 does not suspend work as a map pan');
  get('sondeurReplay').click();assert.equal(bar.hidden,false,'294 opens on the first click');
  assert.equal(writes,0,'opening replay does not synchronously serialize recordings');
  assert.equal(w.getComputedStyle(get('sondeurReplay')).minHeight,'32px','menu drawing keeps its original height');
  get('sondeurReplayClose').dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,button:0}));
  assert.equal(w.nauticMapPointerCount,0,'904 cannot be treated as a map gesture');
  get('sondeurReplayClose').click();assert.equal(bar.hidden,true,'904 closes on the first click');
  get('sondeurReplay').click();get('sondeurReplay').click();assert.equal(bar.hidden,true,'294 toggles even with no recordings');
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
}
console.log('PASS: first-click replay/close, large histories, empty replay, unchanged compact drawings and no map-gesture conflict');
