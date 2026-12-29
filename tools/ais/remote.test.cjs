const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
 const dom=new JSDOM('<div id="mapWrap"></div><dialog id="dialog"><div class="dialogTop"><h2>AIS</h2><button class="nautic-sav-dialog-help">?</button><button id="dialogClose">×</button></div><div id="dialogContent"></div></dialog>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
 try {
  const w=dom.window,d=w.document;const t=Date.parse('2026-12-19T08:00:00Z');w.Date.now=()=>t;const dialog=d.getElementById('dialog');dialog.close=()=>dialog.removeAttribute('open');w.modal=(_,html)=>{d.querySelector('.dialogTop #aisLocalSettings')?.remove();d.getElementById('dialogContent').innerHTML=html;dialog.setAttribute('open','');};
  w.localStorage.setItem('nautic-ais-enabled','true');let frame,overview;w.nauticVectorAIS=(geo,points)=>{frame={geo,points};return true};w.nauticAISOverview=area=>{overview=area};const requests=[];w.fetch=async url=>{requests.push(url);return {ok:true,json:async()=>({features:[
   {type:'Feature',id:227123456,geometry:{type:'Point',coordinates:[3.70,43.41]},properties:{mmsi:227123456,name:'Sète cargo',type:80,length:41,beam:9,seen:new Date(t-2000).toISOString(),msg_type:'PositionReport',sog:0,cog:90,draught_m:3.5,air_draft_m:12}},
   {type:'Feature',id:227123457,geometry:{type:'Point',coordinates:[-1.6,47.2]},properties:{mmsi:227123457,name:'Nantes',seen:new Date(t-2000).toISOString(),msg_type:'PositionReport',sog:5,cog:90}}]})}};
  for(const n of ['nautic-ais-core','nautic-ais-motion','nautic-ais-journal','nautic-cargo-3d','nautic-ais'])w.eval(fs.readFileSync('app/src/main/assets/'+n+'.js','utf8'));
  d.getElementById('aisTrafficStatus').click();assert.equal(d.getElementById('aisRadius').value,'15');assert.equal(d.getElementById('aisRemoteRadius').value,'10000');assert.equal(d.getElementById('aisRemoteRadius').max,'10000');d.getElementById('aisRemotePoint').click();assert.equal(w.nauticAISPointSelection,true);assert.equal(dialog.open,false);
  assert.equal(w.nauticFocusAISPoint({lat:43.4,lon:3.7}),true);assert.equal(w.nauticMapFreePan,true);assert.equal(w.nauticSelectAISPoint({lat:43.4,lon:3.7}),false);
  await new Promise(r=>setTimeout(r,350));assert.equal(requests.length,1);assert.ok(requests[0].includes('max_age=5m'));
  assert.equal(dialog.open,false,'selection leaves chart visible');assert.equal(overview.remote.radius,15);assert.equal(overview.overviewRadius,10000);assert.equal(frame.points.length,1);assert.equal(frame.points[0].remote,true);assert.equal(frame.points[0].ghost,false);assert.equal(frame.points[0].hullCourse,null);assert.equal(frame.points[0].cargo3D.family,'citerne');assert.match(frame.points[0].html(0,null,18),/models\/citerne_profile.png/);assert.match(frame.points[0].html(0,null,18),/data-vessel-heading="unknown"/);
  // The actual profile image must occupy the ship's intended on-screen span.
  // A 40x30 viewBox inside a short, beam-derived rectangle used to letterbox
  // a tanker down to a fraction of the allocated marker width.
  let lastVisible=0;
  for(const z of [8,12,16,18,20,22]){
   const template=d.createElement('template');template.innerHTML=frame.points[0].html(0,null,z);
   const svg=template.content.querySelector('svg'),image=svg.querySelector('image'),vb=svg.getAttribute('viewBox').split(' ').map(Number),wpx=Number(svg.getAttribute('width')),hpx=Number(svg.getAttribute('height'));
   assert.deepEqual(vb,[0,0,154,44]);assert.equal(image.getAttribute('width'),'154');assert.equal(image.getAttribute('height'),'44');assert.equal(svg.getAttribute('preserveAspectRatio'),'none');
   assert.ok(wpx>=42&&wpx>=lastVisible);assert.ok(Math.abs(hpx-wpx*44/154)<=.5);lastVisible=wpx;
  }
assert.equal(frame.geo.features.length,0);d.getElementById('aisTrafficStatus').click();const distant=d.getElementById('aisRemoteRadius');distant.value='5000';distant.dispatchEvent(new w.Event('change'));await new Promise(r=>setTimeout(r,350));assert.equal(overview.overviewRadius,5000);assert.equal(overview.remote.radius,15);assert.equal(requests.length,1);assert.match(d.getElementById('aisReceptionRows').textContent,/Sète cargo/);assert.match(d.getElementById('aisTrafficStatus').textContent,/AIS distant/);
 const tanker=d.querySelector('[data-ais-type="80"]');tanker.checked=false;tanker.dispatchEvent(new w.Event('change'));await new Promise(r=>setTimeout(r,350));assert.equal(frame.points.length,0);assert.ok(!overview.types.includes(80));tanker.checked=true;tanker.dispatchEvent(new w.Event('change'));await new Promise(r=>setTimeout(r,350));assert.equal(frame.points.length,1);
 d.querySelector('#aisReceptionRows [role="checkbox"]').click();await new Promise(r=>setTimeout(r,350));assert.equal(frame.points.length,0);assert.ok(overview.ids.includes('227123456'));d.querySelector('#aisReceptionRows [role="checkbox"]').click();await new Promise(r=>setTimeout(r,350));assert.equal(frame.points.length,1);
 for(const id of ['aisRemoteDetails','aisRemoteClear','aisFullDetails'])assert.equal(d.getElementById(id),null);
 assert.equal(d.getElementById('aisLocalSettings').parentElement.className,'dialogTop');
 assert.match(d.getElementById('aisReceptionRows').textContent,/TA 12,00 · TE 3,50 m · max. relevés/);
 assert.match(d.getElementById('aisListMaxDraught').textContent,/TA 12,00 · TE 3,50 m · max. relevés/);
 assert.match(frame.points[0].label,/TA 12,00 · TE 3,50 m · max. relevés/);
  assert.equal(w.nauticAISWatchSeed().length,0,'remote consultation cannot feed local alerts');assert.equal(w.localStorage.getItem('nautic-ais-journal'),null);
  // The actual GPS watch remains live while remote list and chart stay exclusive.
  let stream;w.EventSource=class{constructor(){stream=this}close(){}};w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:47.2,lon:-1.6,t}}));
  stream.onmessage({data:JSON.stringify({type:'welcome'})});await new Promise(r=>setTimeout(r,350));assert.ok(w.nauticAISWatchSeed().some(r=>r.mmsi==='227123457'));
  d.getElementById('aisTrafficStatus').click();assert.match(d.getElementById('aisReceptionRows').textContent,/Sète cargo/);assert.doesNotMatch(d.getElementById('aisReceptionRows').textContent,/Nantes/);assert.ok(frame.points.every(p=>p.remote));
  w.dispatchEvent(new w.Event('nauticmapfollow'));await new Promise(r=>setTimeout(r,350));assert.equal(overview.remote,null);assert.ok(frame.points.some(p=>p.id==='227123457'));assert.match(d.getElementById('aisReceptionRows').textContent,/Nantes/);assert.doesNotMatch(d.getElementById('aisReceptionRows').textContent,/Sète cargo/);assert.equal(d.getElementById('aisListMaxDraught').textContent,'','maxima reset when switching to list without draughts');
  // The remote ghost is an extrapolation only; the true GPS watch remains separate.
  w.fetch=async()=>({ok:true,json:async()=>({features:[{type:'Feature',id:227123458,geometry:{type:'Point',coordinates:[3.70,43.41]},properties:{mmsi:227123458,name:'Voilier distant',type:36,seen:new Date(t-20000).toISOString(),msg_type:'PositionReport',sog:5,cog:90}}]})});
  w.nauticFocusAISPoint({lat:43.4,lon:3.7});await new Promise(r=>setTimeout(r,350));
  assert.ok(frame.points.some(p=>p.id==='227123458'&&p.remote&&!p.ghost));
  assert.ok(frame.points.some(p=>p.id==='227123458-ghost'&&p.remote&&p.ghost));
  assert.ok(!w.nauticAISWatchSeed().some(p=>p.mmsi==='227123458'));
  w.nauticAISResumeNavigation();await new Promise(r=>setTimeout(r,350));
  assert.equal(overview.remote,null);d.getElementById('aisTrafficStatus').click();assert.equal(d.getElementById('aisRadius').value,'15','resume must not overwrite remembered radius');
  w.fetch=async()=>({ok:false,status:429});w.nauticFocusAISPoint({lat:42,lon:-83});await new Promise(r=>setTimeout(r,350));assert.match(d.getElementById('aisTrafficStatus').textContent,/Erreur AIS 429/);assert.ok(!frame.points.length);assert.ok(w.nauticAISWatchSeed().some(r=>r.mmsi==='227123457'));

  w.nauticAISResumeNavigation();d.getElementById('aisTrafficStatus').click();const radius=d.getElementById('aisRadius');radius.value='500';radius.dispatchEvent(new w.Event('change'));w.nauticAISResumeNavigation();assert.equal(radius.value,'500');assert.equal(w.localStorage.getItem('nautic-ais-radius-km'),'500');
  const C=w.NauticAISCore,r=C.particulars({type:'event',msg_type:'ShipStaticData',mmsi:227123456,message:{MaximumStaticDraught:1.5,AirDraftMeters:3.4}});
  assert.equal(r.draft,1.5);assert.equal(r.airDraft,3.4);assert.match(C.vesselCard({...r,name:'Bateau'}),/TA 3,40 · TE 1,50 m · max. relevés/);
  console.log('PASS remote one-shot selection, radius filtering, local safety isolation, unified list and maximum received drafts');
 }finally{dom.window.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
