const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('app/src/main/assets/nautic-vector.js','utf8');
const works=source.slice(source.indexOf(' async function fetchWorks('),source.indexOf(' const tileRequests='));
const signs=source.slice(source.indexOf(' async function fetchSigns('),source.indexOf(' function updateSigns('));
(async()=>{
 let calls=0;
 const ctx={native:null,Date,Number,Error,Set,AbortController,setTimeout,clearTimeout,fetch:async()=>{calls++;return {ok:false,status:429,headers:{get:()=> '600'}};}};
 vm.createContext(ctx);vm.runInContext(works+signs,ctx);
 for(const fn of [()=>ctx.fetchWorks('[out:json]'),()=>ctx.fetchSigns({south:1,west:1,north:2,east:2})]){
  const before=calls;await assert.rejects(fn(),e=>e.message==='HTTP 429'&&e.retryAt>=Date.now()+599000);
  assert.equal(calls-before,1,'no fallback request immediately after rate limit');
 }
 assert.match(source,/now<Math\.max\(nextSignLookupAt,workNoticeUntil\)/);
 assert.match(source,/Date\.now\(\)<Math\.max\(pkRetryAt,workNoticeUntil\)/);
 assert.match(source,/signRequest=null;nextSignLookupAt=Math\.max/);
 console.log('PASS rate-limit deadline shared across works, PK and signs; no immediate fallback on 429');
})().catch(e=>{console.error(e);process.exitCode=1;});
