const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
 const dom=new JSDOM('<div id="mapWrap"></div><dialog id="dialog"><div id="dialogContent"></div></dialog>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
 try {
  const w=dom.window,d=w.document;const t=Date.parse('2026-12-19T08:00:00Z');w.Date.now=()=>t;const dialog=d.getElementById('dialog');dialog.close=()=>dialog.removeAttribute('open');w.modal=(_,html)=>{d.getElementById('dialogContent').innerHTML=html;dialog.setAttribute('open','');};
  const requests=[];w.fetch=async url=>{requests.push(url);return {ok:true,json:async()=>({features:[
   {type:'Feature',id:227123456,geometry:{type:'Point',coordinates:[3.70,43.41]},properties:{mmsi:227123456,name:'Sète cargo',seen:new Date(t-2000).toISOString(),msg_type:'PositionReport',sog:5,cog:90,draught_m:3.5,air_draft_m:12}},
   {type:'Feature',id:227123457,geometry:{type:'Point',coordinates:[-1.6,47.2]},properties:{mmsi:227123457,name:'Nantes',seen:new Date(t-2000).toISOString(),msg_type:'PositionReport',sog:5,cog:90}}]})}};
  for(const n of ['nautic-ais-core','nautic-ais-motion','nautic-ais-journal','nautic-ais'])w.eval(fs.readFileSync('app/src/main/assets/'+n+'.js','utf8'));
  d.getElementById('aisTrafficStatus').click();d.getElementById('aisRemotePoint').click();assert.equal(w.nauticAISPointSelection,true);assert.equal(dialog.open,false);
  assert.equal(w.nauticSelectAISPoint({lat:43.4,lon:3.7}),true);assert.equal(w.nauticSelectAISPoint({lat:43.4,lon:3.7}),false);
  await new Promise(r=>setTimeout(r,25));assert.equal(requests.length,1);assert.ok(requests[0].includes('max_age=5m'));
  const list=d.getElementById('aisRemoteList');assert.equal(list.children.length,1);assert.match(list.textContent,/Sète cargo/);assert.doesNotMatch(list.textContent,/Nantes/);
  list.firstChild.click();assert.match(d.getElementById('aisDetailFields').textContent,/TE \(m\)3.5/);assert.match(d.getElementById('aisDetailFields').textContent,/TA \(m\)12/);
  assert.equal(w.nauticAISWatchSeed().length,0,'remote consultation cannot feed local alerts');assert.equal(w.localStorage.getItem('nautic-ais-journal'),null);
  const C=w.NauticAISCore,r=C.particulars({type:'event',msg_type:'ShipStaticData',mmsi:227123456,message:{MaximumStaticDraught:1.5,AirDraftMeters:3.4}});
  assert.equal(r.draft,1.5);assert.equal(r.airDraft,3.4);assert.match(C.vesselCard({...r,name:'Bateau'}),/TE 1,5 m × TA 3,4 m/);
  console.log('PASS remote one-shot selection, radius filtering, local safety isolation, full details and explicit drafts');
 }finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
