const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const assets='app/src/main/assets/';
const dom=new JSDOM('<div id="app"><header><div class="brand"><i>CheersBoat</i><small id="nauticVersion">v?</small></div></header><div class="layout"><aside class="left"><p>Conso. <b id="consValue">4</b> L/h<br>Autonomie <b>10</b> h</p></aside><div class="gauges"><small id="weatherTime">Vent 17 · Raf. 32 km/h · 03:30</small></div><div id="mapWrap"><button id="nauticDestination">Destination</button><div id="aisTrafficStatus">AIS · 2 pos. · 1 mouv. · en mesure</div><small id="windDirection">SO</small><div id="nauticTidalStatus">Nantes · Marée : reflux · BM 20:12\ncourant non renseigné</div></div></div></div><dialog id="dialog"><h2>Paramètres</h2><select id="settingLanguage"><option value="fr">Français</option><option value="en">English</option><option value="nl">Nederlands</option><option value="it">Italiano</option><option value="es">Español</option><option value="de">Deutsch</option></select><button id="nativeEnglish">Settings</button><div id="testStaticCaption">Portée automatique</div><legend>Autres réglages</legend><button id="testTooltip" title="Rayon de consultation AIS en kilomètres">AIS</button><button id="respond">Fermer</button><label>Écartement des boutons : <input value="6"></label><label>Nom du bateau <input id="boat" value="Carburant"></label><textarea id="notes">Carburant</textarea><button>Tout déplier</button><table><tr><td>Carburant</td></tr></table></dialog>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
(async()=>{
 const w=dom.window,d=w.document;const load=path=>w.eval(fs.readFileSync(assets+path,'utf8'));
 load('nautic-object-numbers.js');load('nautic-layout.js');load('nautic-ui-language.js');
 await new Promise(resolve=>w.setTimeout(resolve,10));
 const get=id=>d.getElementById(id);
 // Fuel popup: static captions and numerical templates translated without
 // touching edit fields or changing any measured values.
 const fuelPanel=d.createElement('section');
 fuelPanel.innerHTML='<label>Chauffage — consommation quotidienne (L/jour)<input id="fuelAuditValue" value="187.283688"></label><label>Consommation navigation suivie (L)</label><label>Consommation chauffage suivie (L)</label><div id="fuelLegend" data-i18n-context="fuelLegend"><span data-i18n>🟠 Navigation suivie : 204,94 L</span><span data-i18n>Total consommé : 592,22 L sur 750 L</span></div><p id="fuelSummary">Chauffage estimé : 187.28 L depuis le début du suivi. Moteur estimé : 204.94 L. Total : 392.22 L. Les consommations suivies sont déduites du carburant restant à partir du dernier enregistrement.</p>';
 get('dialog').append(fuelPanel);

 assert.equal(get('nauticLanguageFrench').getAttribute('aria-pressed'),'true');
 // v0.4.422 would starve this timer in French with the English option present.
 assert.equal(get('settingLanguage').options[1].textContent,'English');
 assert.equal(get('nativeEnglish').textContent,'Settings');
 let clicks=0;get('respond').onclick=()=>clicks++;
 get('respond').click();assert.equal(clicks,1);
 get('nauticLanguageEnglish').click();
 assert.equal(w.NauticCatalog.language(),'en');assert.equal(get('nauticLanguageEnglish').getAttribute('aria-pressed'),'true');
 assert.match(fuelPanel.textContent,/Heating — daily consumption/);assert.match(get('fuelLegend').textContent,/Tracked navigation: 204,94 L/);assert.match(get('fuelSummary').textContent,/Estimated heating: 187.28 L/);assert.equal(get('fuelAuditValue').value,'187.283688');
 assert.equal(d.querySelector('#dialog h2').textContent,'Settings');assert.equal(get('testStaticCaption').textContent,'Automatic range');assert.equal(get('testTooltip').title,'AIS display radius in kilometres');
 assert.match(d.querySelector('#dialog label').textContent,/Button spacing/);
 assert.match(d.querySelector('.left p').textContent,/Cons\. 4 L\/hRange 10 h/);
 assert.equal(get('boat').value,'Carburant');assert.equal(get('notes').value,'Carburant');assert.equal(d.querySelector('td').textContent,'Carburant');
 assert.equal(get('windDirection').textContent,'SW');assert.match(get('weatherTime').textContent,/Wind 17 · Gust 32/);assert.match(get('nauticTidalStatus').textContent,/Tide: falling.*LW/);
 get('weatherTime').textContent='Vent 20 · Raf. 40 km/h · 00:01';
 await new Promise(resolve=>w.setTimeout(resolve,100));assert.match(get('weatherTime').textContent,/Wind 20 · Gust 40/);
 // A new button and late body banner must translate without waiting for a map idle event.
 const late=d.createElement('button');late.textContent='Fermer';late.title='Paramètres';get('mapWrap').append(late);
 const banner=d.createElement('div');banner.id='nauticEditBanner';banner.innerHTML='<button>Fermer</button>';d.body.append(banner);
 await new Promise(resolve=>w.setTimeout(resolve,150));
 assert.equal(late.textContent,'Close');assert.equal(late.title,'Settings');assert.equal(banner.firstChild.textContent,'Close');
 get('nauticLanguageDutch').click();assert.equal(w.NauticCatalog.language(),'nl');
 assert.equal(get('nauticLanguageDutch').getAttribute('aria-pressed'),'true');
 assert.equal(d.querySelector('#dialog h2').textContent,'Instellingen');assert.equal(get('testStaticCaption').textContent,'Automatisch bereik');
 assert.equal(get('windDirection').textContent,'ZW');assert.match(get('weatherTime').textContent,/Wind 20 · Windst. 40/);assert.match(get('nauticTidalStatus').textContent,/Getij: dalend.*LW/);
 assert.equal(late.textContent,'Sluiten');assert.equal(banner.firstChild.textContent,'Sluiten');
 assert.equal(get('settingLanguage').value,'nl');assert.equal(get('boat').value,'Carburant');
 get('nauticLanguageItalian').click();assert.equal(w.NauticCatalog.language(),'it');
 assert.equal(get('settingLanguage').value,'it');assert.equal(w.localStorage.getItem('nautic-language'),'it');
 assert.equal(get('nauticLanguageItalian').getAttribute('aria-pressed'),'true');
 assert.equal(d.querySelector('#dialog h2').textContent,'Impostazioni');assert.equal(get('testStaticCaption').textContent,'Portata automatica');
 assert.match(get('weatherTime').textContent,/Vento 20 · Raff. 40/);assert.match(get('aisTrafficStatus').textContent,/mov.*in misurazione/);
 assert.equal(get('boat').value,'Carburant');assert.equal(get('notes').value,'Carburant');assert.equal(get('respond').textContent,'Chiudi');
 assert.equal(get('nauticLanguageFlags').querySelectorAll('button').length,6);
 for(const [id,lang,close,wind] of [['nauticLanguageSpanish','es','Cerrar',/Viento 20 · Ráf. 40/],['nauticLanguageGerman','de','Schließen',/Wind 20 · Böen 40/]]){
  get(id).click();assert.equal(w.NauticCatalog.language(),lang);assert.equal(get('settingLanguage').value,lang);assert.equal(w.localStorage.getItem('nautic-language'),lang);
  assert.equal(get(id).getAttribute('aria-pressed'),'true');assert.equal(get('respond').textContent,close);assert.match(get('weatherTime').textContent,wind);assert.equal(get('boat').value,'Carburant');
 }
 get('nauticLanguageFrench').click();assert.match(get('fuelLegend').textContent,/Navigation suivie : 204,94 L/);assert.match(get('fuelSummary').textContent,/Chauffage estimé : 187.28 L/);fuelPanel.remove();assert.equal(get('windDirection').textContent,'SO');assert.equal(d.querySelector('#dialog h2').textContent,'Paramètres');assert.match(get('weatherTime').textContent,/Vent 20 · Raf. 40/);
 assert.equal(late.textContent,'Fermer');assert.equal(banner.firstChild.textContent,'Fermer');late.remove();banner.remove();
 // New French dialogs must stay responsive after returning from English.
 get('dialog').insertAdjacentHTML('beforeend','<button title="Settings">English</button>');
 await new Promise(resolve=>w.setTimeout(resolve,100));
 assert.equal(get('dialog').lastElementChild.textContent,'English');
 assert.equal(get('nativeEnglish').textContent,'Settings');
 get('respond').click();assert.equal(clicks,2);
 for(let i=0;i<3;i++){get('nauticLanguageEnglish').click();get('nauticLanguageFrench').click();}
 assert.equal(d.querySelector('#dialog h2').textContent,'Paramètres');
 assert.equal(get('settingLanguage').options[1].textContent,'English');
 // Live readouts keep their text node and never write a French frame while
 // English/Dutch is active. Same data must not trigger any DOM mutation.
 const liveIds=['weatherTime','aisTrafficStatus','nauticTidalStatus'];
 const liveValues=['Vent 20 · Raf. 40 km/h · 00:01','AIS · 2 pos. · 1 mouv. · en mesure','Nantes\nFlot dans 1 h 25\nJusant dans 7 h 30\nCourant estim.'];
 const expected={en:[/Wind 20 · Gust 40/,/1 mov.*measuring/,/Flood in.*\nEbb in/],nl:[/Wind 20 · Windst. 40/,/1 var.*meten/,/Vloed over.*\nEb over/],fr:[/Vent 20 · Raf. 40/,/1 mouv.*en mesure/,/Flot dans.*\nJusant dans/]};
 const readouts=liveIds.map(get),nodes=readouts.map(el=>el.firstChild);
 const monitor=new w.MutationObserver(()=>{});for(const el of readouts)monitor.observe(el,{childList:true,subtree:true,characterData:true});
 for(const lang of ['en','nl','fr','en']){
  w.NauticCatalog.setLanguage(lang);
  for(const [i,el] of readouts.entries()){
   w.NauticUI.setReadout(i===1?nodes[i]:el,liveValues[i]);
   assert.equal(el.firstChild,nodes[i]);assert.match(el.textContent,expected[lang][i]);
  }
  monitor.takeRecords();
  for(let turn=0;turn<5;turn++)for(const [i,el] of readouts.entries())w.NauticUI.setReadout(i===1?nodes[i]:el,liveValues[i]);
  assert.equal(monitor.takeRecords().length,0,'unchanged live data is not re-written');
 }
 monitor.disconnect();w.NauticCatalog.setLanguage('fr');
 // The tiles must themselves be wider than tall on phones and tablets.
 const dashboardCSS=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');
 assert.match(dashboardCSS,/#app \.left\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important;grid-template-rows:repeat\(2/);
 assert.match(dashboardCSS,/@media\(orientation:portrait\) and \(min-width:720px\)\{[^}]*--nautic-upper-height:clamp\(64px,12vw,100px\)[^}]*\}\s*#app \.left\{grid-template-columns:repeat\(6/);
 assert.match(dashboardCSS,/#app \.left>#logCard h3:has\(#postcardLiveTest:not\(\[hidden\]\)\)\{padding-left:/);
 assert.doesNotMatch(dashboardCSS,/#app \.left>#logCard #postcardLiveTest\{position:static/);
 for(const width of [280,320,360,480,600,719,720,768,1024,1440]){
  const cols=width>=720?6:3;
  const height=cols===6?Math.max(64,Math.min(width*.12,100)):Math.max(48,Math.min(width*.16,64));
  const tileWidth=(width-12-(cols-1)*5)/cols;
  assert.ok(tileWidth>height,width+'px: '+tileWidth+'×'+height);
 }
 // Verify the actual CSS track formulas, at ordinary and larger spacing.
 const layout=w.NauticCentralLayout,evalTrack=(form,height)=>{
  const m=form.match(/^calc\(([\d.]+)% ([+-]) ([\d.]+)px\)$/);
  assert.ok(m,form);return Number(m[1])*height/100+(m[2]==='-'?-1:1)*Number(m[3]);
 };
 const approx=(a,b)=>assert.ok(Math.abs(a-b)<.01,a+' != '+b);
 for(const gap of [6,18,24])for(const height of [600,800,1000]){
  const zero=layout.calculate(0,gap),first=layout.calculate(30,gap),compact=layout.calculate(60,gap),max=layout.calculate(100,gap);
  assert.equal(zero.gap,gap);assert.equal(first.gap,gap/2);assert.equal(compact.gap,0);
  for(const p of [first,compact]){
   approx(evalTrack(p.single,height),evalTrack(zero.single,height));
   approx((evalTrack(p.double,height)-p.gap)/2,(evalTrack(zero.double,height)-zero.gap)/2);
   approx(evalTrack(p.lower,height),evalTrack(zero.lower,height));
   const chart=p=>height-evalTrack(p.double,height)-2*evalTrack(p.lower,height)-3*p.gap;
   approx(chart(p)-chart(zero),4*(gap-p.gap));
  }
  assert.ok(max.upperFactor>=.82-.0001&&max.lowerFactor>=.85);
  assert.ok(evalTrack(max.double,height)<evalTrack(compact.double,height));
 }
 assert.ok(layout.calculate(10,0).upperFactor<1);
 layout.apply(60,18);assert.ok(get('app').classList.contains('nautic-central-expanded'));assert.equal(get('app').style.getPropertyValue('--nautic-central-gap'),'0px');
 layout.apply(0,6);assert.ok(!get('app').classList.contains('nautic-central-expanded'));
 // Insets update without moving the WebView/camera coordinate system.
 assert.equal(w.nauticScreenInsets('{"top":32,"left":0,"right":0,"bottom":0,"batteryAbove":true}'),true);
 assert.equal(d.documentElement.style.getPropertyValue('--nautic-safe-top'),'32px');
 assert.ok(d.documentElement.classList.contains('nautic-battery-above'));
 w.nauticScreenInsets({top:34,left:0,right:0,bottom:0,batteryAbove:true,flagsAbove:true,flagsX:4,flagsY:5,headerLift:5});
 assert.ok(d.documentElement.classList.contains('nautic-flags-above'));
 assert.equal(get('nauticLanguageFlags').parentElement,get('app'));
 assert.equal(d.documentElement.style.getPropertyValue('--nautic-header-lift'),'5px');
 assert.equal(d.documentElement.style.getPropertyValue('--nautic-flags-x'),'4px');
 get('nauticLanguageDutch').click();assert.equal(w.NauticCatalog.language(),'nl');
 get('nauticLanguageFrench').click();assert.equal(w.NauticCatalog.language(),'fr');

 assert.equal(w.nauticScreenInsets({top:0,left:28,right:0,bottom:0,batteryAbove:false}),true);
 assert.ok(d.documentElement.classList.contains('nautic-screen-insets'));
 assert.ok(!d.documentElement.classList.contains('nautic-battery-above'));
 assert.ok(!d.documentElement.classList.contains('nautic-flags-above'));
 assert.ok(get('nauticLanguageFlags').parentElement.classList.contains('brand'));
 assert.equal(d.documentElement.style.getPropertyValue('--nautic-header-lift'),'0px');

 assert.equal(d.documentElement.style.getPropertyValue('--nautic-safe-left'),'28px');
 w.nauticScreenInsets({});assert.ok(!d.documentElement.classList.contains('nautic-screen-insets'));
 assert.equal(w.nauticScreenInsets('malformed'),false);
 assert.equal(w.NauticCatalog.lookup(1007).id,'settingCentralHeight');
 // Turning the chart background off must never hide its selector.
 const css=fs.readFileSync(assets+'nautic-dashboard.css','utf8');
 for(const m of css.matchAll(/([^{}]*nautic-no-chart[^{}]*)\{([^{}]*)\}/g)){
  if(m[2].includes('display:none'))assert.ok(!m[1].includes('#mapLayers'),'chart selector hidden in no-chart mode');
 }
 assert.match(css,/#mapWrap\.nautic-no-chart #mapLayers\{display:grid!important/);
 assert.match(fs.readFileSync(assets+'nautic-extensions.js','utf8'),/layers\.onclick=mapDialog/);
 // Execute the actual compact work popup, not a copied set of labels.
 const workPanel=d.createElement('section');workPanel.id='workFixture';get('dialog').append(workPanel);
 const vector=fs.readFileSync(assets+'nautic-vector.js','utf8');
 w.eval('(()=>{const $=id=>document.getElementById(id);function modal(t,b){$("workFixture").innerHTML=b;}function bindWorkRefresh(){}'+vector.slice(vector.indexOf(' const esc=s=>String(s??'),vector.indexOf(' function signImage('))+vector.slice(vector.indexOf(' function workMemoryTools('),vector.indexOf(' function bindWorkRefresh('))+vector.slice(vector.indexOf(' function showItem('),vector.indexOf(' function showList('))+'window.showTestWork=showItem;})()');
 w.showTestWork('test',{id:'test',type:'Port',category:'port',name:'Port du test',lat:47.2,lon:-1.55,distance:700,mode:'réseau',clearance:'4.5 m',tariffs:{week:'50 EUR'},updated:Date.now(),phone:'123456789'});
 assert.ok(get('tripWorkPoint'));assert.ok(get('waterwayCall'));assert.match(workPanel.textContent,/Hauteurs sans correction/);assert.doesNotMatch(workPanel.textContent,/Bateau : 13,40|Nuitée|Mois/);
 get('nauticLanguageEnglish').click();assert.match(workPanel.textContent,/Collected:.*Week.*Clearances exclude water level changes/s);
 get('nauticLanguageDutch').click();assert.match(workPanel.textContent,/Verzameld:.*Week.*Doorvaarthoogten/s);
 get('nauticLanguageFrench').click();assert.match(workPanel.textContent,/Collecte :.*Semaine.*Hauteurs sans correction/s);assert.match(workPanel.textContent,/Port du test/);
 console.log('PASS compact actual work fiche, trilingual labels, preserved source, safety and action IDs.');
 console.log('PASS language flags, visible text, reversible updates, user data retained, gaps-first height adjustment.');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>dom.window.close());
