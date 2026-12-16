const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<button id="mapRecenter"><span class="nautic-object-tag">54</span></button><label><span class="nautic-object-tag nautic-field-number">945</span><input value="secret"></label>',{runScripts:'outside-only'});
try{
 const w=dom.window,calls=[];let parent=0,closed=0;w.NauticAndroid={openSavFeedback:(...args)=>calls.push(args)};w.nauticCloseAISPopups=()=>closed++;w.document.querySelector('button').onclick=()=>parent++;
 w.eval(fs.readFileSync('app/src/main/assets/nautic-sav.js','utf8'));const [badge,field]=w.document.querySelectorAll('.nautic-object-tag');
 w.NauticSAV.tag(badge,54,'mapRecenter');w.NauticSAV.tag(field,945,'aisTrafficStatus');
 badge.click();assert.deepEqual(calls[0],[54,'mapRecenter','Recentrer la carte et alterner le niveau de zoom']);assert.equal(parent,0);assert.equal(closed,1);
 field.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.equal(calls[1][0],945);assert.equal(closed,2);assert.ok(!JSON.stringify(calls).includes('secret'));
 w.document.querySelector('button').click();assert.equal(parent,1,'regular function tap still works');
 const ext=fs.readFileSync('app/src/main/assets/nautic-extensions.js','utf8');assert.ok(ext.includes('recenter.onclick=()=>{\n window.nauticCloseAISPopups?.();'));
 const java=fs.readFileSync('app/src/main/java/fr/nautic/test/SavFeedback.java','utf8'),notes=fs.readFileSync('app/src/main/java/fr/nautic/test/NotesPad.java','utf8');assert.ok(java.includes('Intent.ACTION_SENDTO'));assert.ok(java.includes('Satisfaction générale :'));assert.ok(notes.includes('SavFeedback.show(activity,39'));
 console.log('PASS stable number feedback, parent action isolation, no automatic input data, both AIS close controls and explicit mail draft');
}finally{dom.window.close()}
