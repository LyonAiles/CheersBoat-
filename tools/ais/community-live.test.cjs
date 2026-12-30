// Real, read-only smoke test of the deployed relay. No boat or location is published.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const sandbox={window:{}};vm.runInNewContext(fs.readFileSync('app/src/main/assets/nautic-community-config.js','utf8'),sandbox);
const {url,key}=sandbox.window.NauticCommunityConfig;
(async()=>{
 const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Origin:'null'};
 const preflight=await fetch(url,{method:'OPTIONS',headers:{Origin:'null','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'apikey,authorization,content-type'},signal:AbortSignal.timeout(15000)});
 assert(preflight.ok,'CORS preflight HTTP '+preflight.status);
 assert(['*','null'].includes(preflight.headers.get('access-control-allow-origin')),'CORS origin not allowed');
 const response=await fetch(url,{method:'POST',headers,body:JSON.stringify({action:'nearby',lat:0,lon:0,radius:10000}),signal:AbortSignal.timeout(15000)});
 assert(response.ok,'Relay read HTTP '+response.status);
 const result=await response.json();assert(Array.isArray(result.boats),'Invalid relay contract');
 const tooFar=await fetch(url,{method:'POST',headers,body:JSON.stringify({action:'nearby',lat:0,lon:0,radius:10001}),signal:AbortSignal.timeout(15000)});
 assert.equal(tooFar.status,400,'Out-of-range radius not rejected');
 const bad=await fetch(url,{method:'POST',headers,body:JSON.stringify({action:'publish',token:'invalid'}),signal:AbortSignal.timeout(15000)});
 assert.equal(bad.status,400,'Invalid publication not rejected');
 console.log('PASS live HTTPS relay: CORS, authorized read, rejected invalid publication; no position published');
})().catch(err=>{console.error(err.message);process.exitCode=1;});
