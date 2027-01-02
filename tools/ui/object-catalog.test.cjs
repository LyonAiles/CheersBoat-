const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const assets='app/src/main/assets/';
const dom=new JSDOM('<div id="app"><button id="mapLayers">Carte</button></div><dialog id="dialog"><div id="content"></div></dialog>',{url:'https://nautic.test/',runScripts:'outside-only',pretendToBeVisual:true});
(async()=>{
 const w=dom.window,d=w.document,get=id=>d.getElementById(id);
 w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
 w.HTMLElement.prototype.getBoundingClientRect=function(){return {left:20,top:40,right:300,bottom:120,width:280,height:80};};
 w.HTMLElement.prototype.scrollIntoView=function(){};
 w.eval(fs.readFileSync(assets+'nautic-object-numbers.js','utf8'));
 const c=w.NauticCatalog;
 assert.equal(c.records.length,391);assert.equal(c.lookup(1130).id,"logbookKeyboard");assert.equal(c.lookup(1129).id,"logbookDictate");assert.equal(c.lookup(1128).id,"emFirstAidToggle");assert.equal(c.lookup(1127).id,"nauticWelcomeSolar");assert.equal(c.lookup(1126).id,"favoriteCallVoice");assert.equal(c.lookup(1122).id,"nauticSceneMaster");assert.equal(c.lookup(1109).id,"nauticScenePaletteToggle");assert.equal(c.lookup(1118).id,"nauticSceneAuto");assert.equal(c.lookup(1065).id,"mapRotate360");assert.equal(c.lookup(1061).id,"nauticStartupIntro");assert.deepEqual(Array.from(c.lookup(1061).location.steps),["mapRaceRecenter"]);assert.equal(c.lookup(1060).id,"sondeurFrontView");assert.equal(c.lookup(1059).id,"mapRaceRecenter");assert.equal(c.lookup(1053).location.status,"retired");assert.equal(c.lookup(1054).location.status,"retired");assert.equal(c.lookup(1058).id,"aisRaceStop");assert.equal(c.lookup(1057).id,"mapGlobeNight");assert.equal(c.lookup(1056).id,"mapGlobeGrid");assert.equal(c.lookup(1055).id,"chooseGlobeMap");assert.equal(c.lookup(1053).id,"nauticRaceOpen");assert.equal(c.lookup(1054).id,"nauticRaceFromAIS");assert.equal(c.lookup(1051).id,"aisTakeoff");assert.equal(c.lookup(1052).id,"aisTypeFilterPanel");assert.equal(c.lookup(1048).id,"aisRemoteRadius");assert.equal(c.lookup(1049).id,"aisRemoteDetails");assert.equal(c.lookup(1050).id,"aisRemoteClear");assert.equal(c.lookup(1047).id,"nauticPkStatus");assert.equal(c.lookup(1046).id,"sondeurSourceMode");assert.deepEqual(Array.from(c.lookup(297).location.steps),[]);assert.equal(c.lookup(299).location.steps[0],"@sonarSection");assert.equal(c.lookup(1045).id,'nauticNavigationResume');assert.equal(c.lookup(1044).id,"mapQuickOtherPOI");assert.equal(c.lookup(1041).id,"mapQuickTransports");assert.equal(c.lookup(1042).id,"mapQuickPitchUp");assert.equal(c.lookup(1043).id,"mapQuickPitchDown");assert.equal(c.lookup(1037).id,"mapQuickWorks");assert.equal(c.lookup(1038).id,"mapQuickSounderAlerts");assert.equal(c.lookup(1039).id,"mapQuickNames");assert.equal(c.lookup(1040).id,"mapQuickShops");assert.equal(c.lookup(1034).id,"emSpeakerAction");assert.equal(c.lookup(1035).id,"restoreRecentCalls");assert.equal(c.lookup(1036).id,"mapLowerToolbar");assert.match(c.lookup(1033).translations.fr.help,/Conserver Orange Téléphone/);assert.match(c.lookup(1033).translations.fr.help,/refuser pour conserver CheersBoat/);assert.equal(new Set(c.records.map(x=>x.number)).size,c.records.length);
 assert.equal(c.lookup(1066).id,"nauticCoastalTide");assert.equal(c.lookup(1067).id,"sondeurTripHistory");assert.equal(c.lookup(1076).id,"sondeurArchiveDelete");
 assert.ok(c.uiRecords.length>=500);assert.ok(c.uiRecords.filter(x=>x.translations.es&&x.translations.de).length>=150);
 assert.equal(new Set(c.uiRecords.map(row=>row.id)).size,c.uiRecords.length);
 assert.equal(new Set(c.uiRecords.map(row=>row.translations.fr)).size,c.uiRecords.length);
 for(const row of c.uiRecords){for(const lang of ['fr','en','nl'])assert.ok(row.translations[lang]);if(row.objectId)assert.ok(c.lookup(row.objectId));}
 assert.ok(c.uiPatterns.length>20);
 assert.equal(c.lookup(1123).id,'nauticLanguageItalian');assert.equal(c.lookup(1124).id,'nauticLanguageSpanish');assert.equal(c.lookup(1125).id,'nauticLanguageGerman');for(const lang of ['es','de']){assert.ok(c.records.every(r=>r.translations[lang]?.name));assert.ok(c.uiRecords.every(r=>r.translations[lang]));assert.ok(c.uiPatterns.every(r=>r.translations[lang]));}assert.ok(c.records.every(r=>r.translations.it?.name));assert.ok(c.uiRecords.every(r=>r.translations.it));assert.ok(c.uiPatterns.every(r=>r.translations.it));assert.equal(c.uiText('Journal de bord','it'),'Diario di bordo');
 assert.equal(c.uiText('Rayon de consultation AIS en kilomètres','nl'),'AIS-weergavestraal in kilometer');
 for(const row of c.records){
  assert.equal(w.NauticObjectNumbers[row.id],row.number);assert.equal(c.lookup(row.number),row);
  assert.ok(c.families[row.family]?.groups[row.group]);assert.ok(row.location.screen);assert.ok(Array.isArray(row.location.steps));
  for(const lang of ['fr','en','nl']){assert.ok(row.translations[lang].name);assert.ok(row.translations[lang].help);}
 }
 assert.equal(c.lookup(1001).id,'mapWaterOnly');assert.deepEqual(Array.from(c.lookup(1001).location.steps),['mapLayers','mapLocalSettings']);
 assert.equal(c.lookup(1014).id,'mapPaletteColors');assert.equal(c.lookup(1015).id,'mapPaletteColorsReset');assert.equal(c.lookup(1012).id,'mapGreenOnly');assert.equal(c.lookup(1013).id,'mapLightOnly');for(const n of [1012,1013])assert.deepEqual(Array.from(c.lookup(n).location.steps),['mapLayers','mapLocalSettings']);
 assert.equal(c.lookup(956).location.status,'retired');for(const n of [994,1028,1036])assert.equal(c.lookup(n).location.status,'retired');
 assert.equal(c.language(),'fr');
 w.eval(fs.readFileSync(assets+'nautic-sav.js','utf8'));
 w.eval(fs.readFileSync(assets+'nautic-help.js','utf8'));
 let clickCount=0;
 get('mapLayers').onclick=()=>{get('content').innerHTML='<button id="mapLocalSettings">⚙</button><section id="mapLocalOptions" hidden><input id="mapWaterOnly" value="35"></section>';get('mapLocalSettings').onclick=()=>{get('mapLocalOptions').hidden=false;};get('mapWaterOnly').onclick=()=>clickCount++;get('dialog').showModal();};
 w.nauticShowHelp();
 assert.equal(d.querySelectorAll('[data-help-family]').length,10);
 d.querySelector('[data-help-family="carte"]').click();
 d.querySelector('[data-help-group="display"]').click();
 d.querySelector('[data-help-object="mapWaterOnly"]').click();
 assert.ok(d.getElementById('nauticHelpTitle').textContent.includes('Transparence'));
 d.querySelector('[data-help-locate="mapWaterOnly"]').click();
 const deadline=Date.now()+2000;while(!d.querySelector('.nautic-locate-marker')&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,25));
 assert.equal(d.querySelector('.nautic-locate-marker')?.textContent,'1001');
 assert.equal(get('mapWaterOnly').value,'35');assert.equal(clickCount,0);assert.equal(get('nauticHelpDialog').open,false);
 get('dialog').close();
 assert.equal(c.setLanguage('en'),true);assert.equal(w.localStorage.getItem('nautic-language'),'en');assert.equal(d.documentElement.lang,'en');
 assert.equal(c.text(1001),'Water transparency');
 w.nauticShowHelp();assert.equal(get('nauticHelpTitle').textContent,'CheersBoat help');
 const search=d.querySelector('.nautic-help-search');search.value='1001';search.dispatchEvent(new w.Event('input'));
 d.querySelector('[data-help-object="mapWaterOnly"]').click();
 assert.ok(d.querySelector('.nautic-help-body').textContent.includes('Water-only')||d.querySelector('.nautic-help-body').textContent.includes('water-only'));
 assert.equal(c.setLanguage('pt'),false);assert.equal(c.language(),'en');assert.equal(c.setLanguage('es'),true);assert.equal(c.text(1001),'Transparencia del agua');assert.equal(c.setLanguage('de'),true);assert.equal(c.text(1001),'Wassertransparenz');
 assert.equal(c.setLanguage('nl'),true);
 assert.equal(c.text(1001),'Watertransparantie');assert.equal(c.lookup(1008).id,'nauticLanguageDutch');assert.equal(c.lookup(1010).id,'aisReturnJournal');assert.equal(c.lookup(1011).id,'aisReturnDetails');assert.equal(c.lookup(1009).id,'nauticTidalStatus');
 w.nauticShowHelp();assert.equal(get('nauticHelpTitle').textContent,'CheersBoat-hulp');
 const dutch=d.querySelector('.nautic-help-search');dutch.value='Watertransparantie';dutch.dispatchEvent(new w.Event('input'));
 d.querySelector('[data-help-object="mapWaterOnly"]').click();
 assert.match(d.querySelector('.nautic-help-body').textContent,/Locatie: Kaartkeuze/);
 // Reloading the catalogue preserves the user-selected locale.
 w.eval(fs.readFileSync(assets+'nautic-object-numbers.js','utf8'));assert.equal(w.NauticCatalog.language(),'nl');
 console.log('PASS: single multilingual catalogue, unique IDs, family navigation, search, object localisation without action and persistent language');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>dom.window.close());

require('./scene-3d.test.cjs');
