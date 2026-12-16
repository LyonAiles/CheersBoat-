const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="app"><button id="mapRecenter">Carte</button><button id="aisTrafficStatus">AIS</button><input id="settingAisMinimumMove" value="secret"><button id="unrelated">Autre action</button><button id="boatCard" class="card">Bateau</button><section id="cam1Card" class="camCard" role="button">Camera</section></div><dialog><button id="dialogClose">Fermer</button></dialog>',{runScripts:'outside-only',pretendToBeVisual:true});
try{
 const w=dom.window,d=w.document,calls=[],native=[];let parent=0,closed=0;
 const ref=id=>d.getElementById(id);
 const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
 const nodes=[[54,'mapRecenter',rect(45,50,48,38)],[945,'aisTrafficStatus',rect(104,50,48,38)],[961,'settingAisMinimumMove',rect(45,140,170,28)],[813,'dialogClose',rect(110,90,90,48)],[32,'boatCard',rect(230,40,130,92)],[41,'cam1Card',rect(230,160,130,92)]].map(([number,id,r])=>({node:ref(id),number,id,r}));
 for(const {node,r} of nodes)node.getBoundingClientRect=()=>r;
 ref('unrelated').getBoundingClientRect=()=>rect(45,90,100,35);
 w.NauticAndroid={setSavSelectionActive:(...args)=>native.push(args),openSavFeedback:(...args)=>{assert.equal(w.NauticSAV.isActive(),false,'one-shot hides before native form');assert.equal(d.querySelector('.nautic-sav-layer'),null);calls.push(args)}};
 w.nauticCloseAISPopups=()=>closed++;ref('mapRecenter').onclick=()=>parent++;
 w.eval(fs.readFileSync('app/src/main/assets/nautic-sav.js','utf8'));
 const layer=()=>d.querySelector('.nautic-sav-layer');
 const chip=n=>d.querySelector('.nautic-sav-chip[data-sav-number="'+n+'"]:not([hidden])');
 const dialog=d.querySelector('dialog');dialog.getBoundingClientRect=()=>rect(90,60,350,240);
 const markerRect=el=>rect(...['left','top','width','height'].map(k=>parseFloat(el.style[k])));
 const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 w.NauticSAV.render(nodes);assert.equal(layer(),null,'hidden at startup');
 w.nauticShowSavNumbers();assert.ok(layer());assert.equal(layer().parentElement,d.body);assert.deepEqual(native.at(-1),[true,true]);
 assert.ok(chip(54));assert.ok(chip(945));assert.ok(chip(961));assert.equal(chip(813),null);
 assert.ok(!ref('mapRecenter').contains(chip(54)));assert.ok(!d.querySelector('#app').contains(layer()));
 for(const n of [32,41]){const p=markerRect(chip(n)),r=nodes.find(x=>x.number===n).r;assert.ok(p.right<=r.right&&p.right>=r.right-3&&p.top<=r.top+3,'large control anchored at upper right');assert.ok(p.width>=34&&p.height>=32,'large independent touch area');}
 for(const n of [54,945,961]){
  const p=markerRect(chip(n));const target=nodes.find(x=>x.number===n).r;
  const gap=Math.hypot(Math.max(p.left-target.right,target.left-p.right,0),Math.max(p.top-target.bottom,target.top-p.bottom,0));
  assert.ok(gap<=30,'near the referenced object');
  for(const node of [...nodes.slice(0,3).map(x=>x.node),ref('unrelated')])assert.ok(!overlap(p,node.getBoundingClientRect()),'does not cover a control');
  for(const m of [54,945,961,32,41].filter(x=>x!==n))assert.ok(!overlap(p,markerRect(chip(m))),'no badge overlap');
 }
 ref('mapRecenter').click();assert.equal(parent,1,'ordinary control works with SAV active');assert.ok(layer());
 dialog.setAttribute('open','');w.NauticSAV.render(nodes);assert.equal(layer().parentElement,dialog);assert.ok(chip(813));assert.equal(chip(54),null);assert.ok(dialog.classList.contains('nautic-sav-context'));assert.deepEqual(native.at(-1),[true,false]);
 dialog.removeAttribute('open');w.NauticSAV.render(nodes);assert.equal(layer().parentElement,d.body);assert.ok(chip(54));assert.ok(!dialog.classList.contains('nautic-sav-context'));
 chip(54).click();assert.deepEqual(calls[0],[54,'mapRecenter','Recentrer la carte et alterner le niveau de zoom']);assert.equal(parent,1);assert.equal(closed,1);assert.deepEqual(native.at(-1),[false,false]);
 w.NauticSAV.render(nodes);assert.equal(layer(),null,'refresh must never restore one-shot selection');
 w.nauticShowSavNumbers();chip(945).click();assert.equal(calls[1][0],945);assert.equal(closed,2);
 w.nauticShowSavNumbers();chip(961).click();assert.ok(!JSON.stringify(calls).includes('secret'));
 w.nauticShowSavNumbers();w.nauticToggleSavNumbers();assert.equal(layer(),null);assert.equal(calls.length,3);
 // A real Android dashboard uses the foreground native layer (including camera views).
 const batches=[];w.NauticAndroid.setSavMarkers=json=>batches.push(JSON.parse(json));
 w.nauticShowSavNumbers();assert.equal(batches.at(-1).markers.length,5,'every visible stable object sent to native foreground');assert.equal(chip(41).style.visibility,'hidden','avoid duplicate WebView badge');
 w.nauticChooseSavNumber('cam1Card');assert.equal(calls.at(-1)[0],41);assert.equal(layer(),null);
 delete w.NauticAndroid.setSavMarkers;
 // Dense overlapping controls: no normal button can force a number to disappear.
 const dense=[];for(let i=0;i<36;i++){const node=d.createElement('button');node.id='dense'+i;d.getElementById('app').append(node);node.getBoundingClientRect=()=>rect(25+(i%6)*48,300+Math.floor(i/6)*30,48,30);dense.push({node,id:node.id,number:1000+i});}
 w.NauticSAV.render(dense);w.nauticShowSavNumbers();
 for(const e of dense)assert.ok(chip(e.number),'every visible numbered object remains visible');
 const positions=dense.map(e=>markerRect(chip(e.number)));for(let i=0;i<positions.length;i++)for(let j=i+1;j<positions.length;j++)assert.ok(!overlap(positions[i],positions[j]),'touch targets remain distinct in dense layout');
 w.NauticSAV.hide();
 const ext=fs.readFileSync('app/src/main/assets/nautic-extensions.js','utf8');assert.ok(ext.includes('recenter.onclick=()=>{\n window.nauticCloseAISPopups?.();'));
 const java=fs.readFileSync('app/src/main/java/fr/nautic/test/SavFeedback.java','utf8'),notes=fs.readFileSync('app/src/main/java/fr/nautic/test/NotesPad.java','utf8'),main=fs.readFileSync('app/src/main/java/fr/nautic/test/MainActivity.java','utf8');
 assert.ok(java.includes('SAV_EMAIL="nauticrescue@gmail.com"'));assert.ok(java.includes('Intent.ACTION_SENDTO'));assert.ok(java.includes('Satisfaction générale :'));
 assert.ok(java.includes('setTitle("SAV Nautic")'));assert.ok(!java.includes('setTitle("SAV Nautic ·'));
 assert.ok(!java.includes('Destinataire :'));assert.ok(!java.includes('Ton commentaire, les notes éventuellement incluses'));
 assert.ok(java.includes('SOFT_INPUT_ADJUST_RESIZE'));assert.ok(java.includes('Gravity.TOP|Gravity.CENTER_HORIZONTAL'));
 assert.ok(java.includes('filled?"★":"☆"'));assert.ok(java.includes('value=value==score?0:score'));assert.ok(java.includes('value==0?"Non renseignée":value+"/5"'));
 assert.ok(java.indexOf('label(activity,page,help,16,true)')<java.indexOf('new CategoryChoice(activity,page)'));assert.ok(java.indexOf('new CategoryChoice(activity,page)')<java.indexOf('new StarRating(activity,page,"Fonction")'));
 w.eval(fs.readFileSync('app/src/main/assets/nautic-object-numbers.js','utf8'));for(const id of Object.keys(w.NauticObjectNumbers))assert.ok(new RegExp('\\b'+id+':').test(fs.readFileSync('app/src/main/assets/nautic-sav.js','utf8')),'contextual help: '+id);assert.ok(notes.includes('SavFeedback.show(activity,39'));assert.ok(notes.includes('SavFeedback.show(activity,391'));assert.ok(notes.includes('save();dialog.dismiss();showNumbers.run();'));assert.ok(main.includes('js("nauticToggleSavNumbers","")'));assert.ok(main.includes('SavFeedback.show(MainActivity.this,12'));assert.ok(main.includes('savMarkerLayer.bringToFront()'));assert.ok(main.includes('setSavMarkers(String json)'));
 const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');assert.ok(css.includes('.nautic-sav-layer{position:fixed;inset:0;z-index:2147483640;pointer-events:none'));assert.ok(css.includes('rgba(255,226,75,.86)'));assert.ok(!css.includes('nautic-sav-active #app'));
 console.log('PASS upper-right SAV anchors, enlarged distinct touch targets, dense layout completeness, native foreground, one-shot and note preservation');
}finally{dom.window.close()}
