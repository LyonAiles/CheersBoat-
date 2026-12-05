const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('app/src/main/assets/mon-bateau/js/app.js','utf8');
const trend=source.slice(source.indexOf('function averageDecline('),source.indexOf('\nfunction nextDay'));
const scope={};vm.createContext(scope);vm.runInContext(trend,scope);
const measurements=values=>values.map((height,i)=>({height,date:'2026-12-'+String(i+1).padStart(2,'0')}));
assert.equal(scope.averageDecline([]),0);
assert.equal(scope.averageDecline(measurements([2,1.96,1.92,1.95,1.98,2.01])),0,'current rise cancels historical fall');
assert.equal(scope.averageDecline(measurements([2,1.96,1.92,1.92])),0,'plateau remains stable');
assert(Math.abs(scope.averageDecline(measurements([2,1.96,1.92]))-.04)<1e-10);
assert(Math.abs(scope.averageDecline(measurements([2,1.9,1.94,1.9]))-.1/3)<1e-10,'rises count in the net slope');

// Run the real page with an isolated DOM and stub network; verify which locations are queried.
async function scenario(query){
 const nodes=new Map(),requests=[],sections=Array.from({length:8},()=>({hidden:false}));
 const context2d=new Proxy({measureText:()=>({width:50}),createLinearGradient:()=>({addColorStop(){}})}, {get:(target,key)=>target[key]||(()=>{})});
 const node=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',hidden:true,value:'',style:{},dataset:{},clientWidth:600,clientHeight:250,
  addEventListener(){},getContext:()=>context2d,closest:()=>({hidden:false,querySelector:()=>({textContent:''})}),scrollTo(){}});return nodes.get(id)};
 const c={URLSearchParams,console,Date,Map,Set,Intl,Math,Number,JSON,Array,
  document:{getElementById:node,querySelectorAll:()=>sections,querySelector:()=>node('heading')},
  location:{search:query},navigator:{geolocation:{getCurrentPosition:success=>success({coords:{latitude:48.85,longitude:2.35}})}},
  window:{devicePixelRatio:1,addEventListener(){}},localStorage:{getItem:key=>key==='monbateau_admin_v065'?'1':null,setItem(){}},
  setTimeout,clearTimeout,alert:()=>{},
  fetch:async url=>{requests.push(String(url));return {ok:true,json:async()=>String(url).includes('open-meteo')?{daily:{time:[],precipitation_sum:[]}}:String(url).includes('releves_bief')?[]:{data:[]}}}
 };
 vm.createContext(c);vm.runInContext(source,c);
 await new Promise(resolve=>setTimeout(resolve,10));
 return {nodes,requests,sections};
}
(async()=>{
 const home=await scenario('?mode=chatillon');
 assert(home.requests.some(u=>u.includes('latitude=47.5911')));
 assert(home.sections.every(s=>s.hidden===false));
 const saved=await scenario('?mode=saved&lat=49.25&lon=3.5');
 assert(saved.requests.some(u=>u.includes('latitude=49.25')&&u.includes('longitude=3.5')));
 assert(saved.requests.some(u=>u.includes('referentiel/stations')));
 assert(!saved.requests.some(u=>u.includes('releves_bief')||u.includes('K418001010')));
 assert(saved.sections.every(s=>s.hidden===true),'Chatillon-only photo, canal and upstream panels are hidden');
 const gps=await scenario('?mode=gps');assert(gps.requests.some(u=>u.includes('latitude=48.85')));
 const missing=await scenario('?mode=saved');assert(!missing.requests.some(u=>u.includes('open-meteo')),'missing saved point must not silently use Chatillon');
 console.log('PASS: net decline, rise/plateau stability, GPS/saved location weather and local river isolation');
})().catch(error=>{console.error(error);process.exitCode=1});
