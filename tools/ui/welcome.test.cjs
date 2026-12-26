const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const code=fs.readFileSync('app/src/main/assets/nautic-welcome.js','utf8');
function fixture(engine='vector'){
 const dom=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,calls=[];let timeout;
 w.setTimeout=(fn,ms)=>{assert.equal(ms,30000);timeout=fn;return 1};w.clearTimeout=()=>{};
 w.nauticApplyNavigation=()=>calls.push('map');w.nauticDashboardResume=()=>calls.push('cameras');w.nauticVectorStatus=()=>({engine});w.nauticResumeNavigation=()=>{calls.push('resume');w.nauticReleaseStartup();};
 w.eval(code);return {dom,w,calls,expire:()=>timeout()};
}
let f=fixture();assert.equal(f.w.nauticStartupPending,true);assert.equal(f.w.nauticStartupCameraPending,true);assert.match(f.w.document.getElementById('nauticStartupIntro').textContent,/⚓ CheersBoat/);
f.expire();assert.equal(f.w.nauticStartupPending,false);assert.equal(f.w.nauticStartupCameraPending,true);assert.deepEqual(f.calls,['map']);f.w.nauticReleaseStartup();assert.deepEqual(f.calls,['map','cameras']);f.dom.window.close();
f=fixture();f.w.nauticReleaseStartup();f.expire();assert.deepEqual(f.calls,['map','cameras']);f.dom.window.close();
f=fixture('none');f.expire();assert.deepEqual(f.calls,['map','resume']);assert.equal(f.w.nauticStartupCameraPending,true);f.dom.window.close();
console.log('PASS startup 30 seconds, explicit activation, camera waits for user action and no-chart recovery');
