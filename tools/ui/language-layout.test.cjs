const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const assets='app/src/main/assets/';
const dom=new JSDOM('<div id="app"><header><div class="brand"><i>Nautic</i><small id="nauticVersion">v?</small></div></header><div class="layout"><aside class="left"><p>Conso. <b id="consValue">4</b> L/h<br>Autonomie <b>10</b> h</p></aside><div class="gauges"><small id="weatherTime">Vent 17 · Raf. 32 km/h · 03:30</small></div><div id="mapWrap"><button id="nauticDestination">Destination</button><div id="aisTrafficStatus">AIS · 2 pos. · 1 mouv. · en mesure</div><small id="windDirection">SO</small><div id="nauticTidalStatus">Nantes · marée descendante · BM 20:12\ncourant non renseigné</div></div></div></div><dialog id="dialog"><h2>Paramètres</h2><select id="settingLanguage"><option value="fr">Français</option><option value="en">English</option></select><button id="nativeEnglish">Settings</button><button id="respond">Fermer</button><label>Écartement des boutons : <input value="6"></label><label>Nom du bateau <input id="boat" value="Carburant"></label><textarea id="notes">Carburant</textarea><button>Tout déplier</button><table><tr><td>Carburant</td></tr></table></dialog>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
(async()=>{
 const w=dom.window,d=w.document;const load=path=>w.eval(fs.readFileSync(assets+path,'utf8'));
 load('nautic-object-numbers.js');load('nautic-layout.js');load('nautic-ui-language.js');
 await new Promise(resolve=>w.setTimeout(resolve,10));
 const get=id=>d.getElementById(id);
 assert.equal(get('nauticLanguageFrench').getAttribute('aria-pressed'),'true');
 // v0.4.422 would starve this timer in French with the English option present.
 assert.equal(get('settingLanguage').options[1].textContent,'English');
 assert.equal(get('nativeEnglish').textContent,'Settings');
 let clicks=0;get('respond').onclick=()=>clicks++;
 get('respond').click();assert.equal(clicks,1);
 get('nauticLanguageEnglish').click();
 assert.equal(w.NauticCatalog.language(),'en');assert.equal(get('nauticLanguageEnglish').getAttribute('aria-pressed'),'true');
 assert.equal(d.querySelector('#dialog h2').textContent,'Settings');
 assert.match(d.querySelector('#dialog label').textContent,/Button spacing/);
 assert.match(d.querySelector('.left p').textContent,/Cons\. 4 L\/hRange 10 h/);
 assert.equal(get('boat').value,'Carburant');assert.equal(get('notes').value,'Carburant');assert.equal(d.querySelector('td').textContent,'Carburant');
 assert.equal(get('windDirection').textContent,'SW');assert.match(get('weatherTime').textContent,/Wind 17 · Gust 32/);assert.match(get('nauticTidalStatus').textContent,/falling tide.*LW/);
 get('weatherTime').textContent='Vent 20 · Raf. 40 km/h · 00:01';
 await new Promise(resolve=>w.setTimeout(resolve,100));assert.match(get('weatherTime').textContent,/Wind 20 · Gust 40/);
 get('nauticLanguageFrench').click();assert.equal(get('windDirection').textContent,'SO');assert.equal(d.querySelector('#dialog h2').textContent,'Paramètres');assert.match(get('weatherTime').textContent,/Vent 20 · Raf. 40/);
 // New French dialogs must stay responsive after returning from English.
 get('dialog').insertAdjacentHTML('beforeend','<button title="Settings">English</button>');
 await new Promise(resolve=>w.setTimeout(resolve,100));
 assert.equal(get('dialog').lastElementChild.textContent,'English');
 assert.equal(get('nativeEnglish').textContent,'Settings');
 get('respond').click();assert.equal(clicks,2);
 for(let i=0;i<3;i++){get('nauticLanguageEnglish').click();get('nauticLanguageFrench').click();}
 assert.equal(d.querySelector('#dialog h2').textContent,'Paramètres');
 assert.equal(get('settingLanguage').options[1].textContent,'English');
 const zero=w.NauticCentralLayout.calculate(0,6),first=w.NauticCentralLayout.calculate(15,6),after=w.NauticCentralLayout.calculate(50,6),max=w.NauticCentralLayout.calculate(100,6);
 assert.equal(zero.gap,6);assert.ok(first.gap<zero.gap);assert.equal(first.upper,zero.upper);assert.equal(first.center,zero.center);
 assert.equal(after.gap,0);assert.ok(after.center>first.center&&after.upper<first.upper);assert.ok(max.lower>0);assert.ok(w.NauticCentralLayout.calculate(10,0).center>3);
 w.NauticCentralLayout.apply(100,6);assert.ok(get('app').classList.contains('nautic-central-expanded'));w.NauticCentralLayout.apply(0,6);assert.ok(!get('app').classList.contains('nautic-central-expanded'));
 assert.equal(w.NauticCatalog.lookup(1007).id,'settingCentralHeight');
 console.log('PASS language flags, visible text, reversible updates, user data retained, gaps-first height adjustment.');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>dom.window.close());
