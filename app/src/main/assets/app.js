'use strict';
const $=id=>document.getElementById(id), KEY='nautic-v04';let cfg={fuel:400,tank:600,cons:4,emergency:'',cam1:'',cam2:'',cam3:''};try{
 const bridge=window.NauticAndroid;
 const saved=bridge&&typeof bridge.readSetting==='function'?bridge.readSetting(KEY):'';
 const previous=localStorage.getItem(KEY)||'';
 Object.assign(cfg,JSON.parse(saved||previous||'{}'));
 if(!saved&&previous&&bridge&&typeof bridge.writeSetting==='function')bridge.writeSetting(KEY,previous);
}catch(e){};
let speedSamples=[],speedLastMotion=0;const WIND_PERIOD=300000;let windBusy=false,weatherRetryAt=0,weatherRefreshFailed=false;let map,mapPositioned=false,routeLine,watchId=null,latest=null,prev=null,heading=null,speed=null,recording=false,started=0,travel=0,points=[],weatherAt=0,weather=null,weatherForecast=null,weatherLocation=null;
try{points=JSON.parse(localStorage.getItem('nautic-v04-points')||'[]');travel=Number(localStorage.getItem('nautic-v04-travel')||0)}catch(e){}
const fmt=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:2});
const clockButton=$('clock'),clockTime=$('clockTime'),clockDate=$('clockDate');
const clockShortFormat=new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit'});
const clockTimeFormat=new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
let clockDateLanguage='fr',clockDateFormat=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long'});
function clock(){
 const now=new Date();
 const time=(clockDate.hidden?clockShortFormat:clockTimeFormat).format(now);
 if(clockTime.textContent!==time)clockTime.textContent=time;
 if(clockDate.hidden)return;
 const lang=window.NauticCatalog?.language()||'fr',locale={fr:'fr-FR',en:'en-GB',nl:'nl-NL',it:'it-IT',es:'es-ES',de:'de-DE'}[lang]||'fr-FR';
 if(clockDateLanguage!==lang){clockDateLanguage=lang;clockDateFormat=new Intl.DateTimeFormat(locale,{weekday:'long',day:'numeric',month:'long'});}
 const date=clockDateFormat.format(now);
 const label=date.charAt(0).toLocaleUpperCase(locale)+date.slice(1);
 if(clockDate.textContent!==label)clockDate.textContent=label;
}
clockButton.addEventListener('click',()=>{
 clockDate.hidden=!clockDate.hidden;
 clockButton.setAttribute('aria-expanded',String(!clockDate.hidden));
 clock();
});
clock();window.nauticEvery(clock,1000,true);window.addEventListener('nautic-language-change',clock);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)clock();});
function modal(title,body){$('dialog').classList.remove('nautic-phone-dialog','nautic-ais-dialog','nautic-logbook-dialog','nautic-logbook-layout','logbook-history-open','logbook-lamp-off','logbook-lamp-on');$('dialog').querySelector('.dialogTop #aisLocalSettings')?.remove();$('dialog').querySelector('.dialogTop #favoriteCallSettings')?.remove();$('dialogTitle').textContent=title;$('dialogContent').innerHTML=body;$('dialog').showModal()}$('dialogClose').onclick=()=>{if($('dialog').classList.contains('nautic-logbook-layout'))$('nauticLogbookStage')?.closeLogbookPanel?.();$('dialog').close();};
function field(label,id,value,type='text'){return `<label class="formLabel">${label}<input id="${id}" type="${type}" value="${String(value??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')}"></label>`}
function saveCfg(){
 const value=JSON.stringify(cfg),bridge=window.NauticAndroid;
 if(bridge&&typeof bridge.writeSetting==='function'){
  if(!bridge.writeSetting(KEY,value)||bridge.readSetting(KEY)!==value)throw Error('Paramètres Android non mémorisés');
 }
 try{localStorage.setItem(KEY,value)}catch(e){if(!bridge)throw e}
 fuelUpdate();
}
function fuelRemaining(){
 const total=Math.max(0,Number(fuelUsed)||0)+Math.max(0,Number(heatingUsed)||0);
 if(cfg.fuelBaseline==null||!Number.isFinite(Number(cfg.fuelBaseline))) {
  cfg.fuelBaseline=Math.max(0,Number(cfg.fuel)||0);
  cfg.usedBaseline=total;
  try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}
 }
 return Math.max(0,Math.min(Math.max(1,Number(cfg.tank)||1),Number(cfg.fuelBaseline)-Math.max(0,total-Number(cfg.usedBaseline||0))));
}
function fuelUpdate(){let f=fuelRemaining(),t=Math.max(1,Number(cfg.tank)||1),c=Number(cfg.cons)||0;$('fuelbar').style.width=Math.min(100,100*f/t)+'%';const u=window.NauticUnits,en=u?.english();$('fuelQty').textContent=en?u.format(f,'L',2):fmt(f)+' L';$('fuelMax').textContent='/ '+(en?u.format(t,'L',1):fmt(t)+' L');$('consValue').textContent=en?u.value(c,'L/h').toFixed(2):fmt(c);const unit=$('fuelConsumptionUnit');if(unit)unit.textContent=en?'imp gal/h':'L/h';$('hours').textContent=c>0?fmt(f/c):'—'}// Chauffage : estimation horodatée, conservée entre deux ouvertures de CheersBoat.
let heatingRate=Number(localStorage.getItem('nautic-heating-rate')??2.5);
if(!Number.isFinite(heatingRate)||heatingRate<0)heatingRate=2.5;
let heatingActive=localStorage.getItem('nautic-heating-active')!=='false';
let heatingUsed=Number(localStorage.getItem('nautic-heating-used')||0);
let heatingLast=Number(localStorage.getItem('nautic-heating-last')||Date.now());
function heatingTick(){
 const now=Date.now(),dt=Math.max(0,now-heatingLast);
 if(heatingActive)heatingUsed+=dt/86400000*heatingRate;
 heatingLast=now;
 localStorage.setItem('nautic-heating-last',String(now));
 localStorage.setItem('nautic-heating-used',String(heatingUsed));
}
window.nauticEvery(()=>{heatingTick();fuelUpdate()},60000,false,true);
function openFuel(){heatingTick();modal('Carburant',field('Carburant avant déduction des consommations suivies (L)','inFuel',Number(cfg.fuelBaseline??cfg.fuel),'number')+field('Capacité du réservoir (L)','inTank',cfg.tank,'number')+field('Consommation de référence (L/h)','inCons',cfg.cons,'number')+
field('Chauffage — consommation quotidienne (L/jour)','inHeatingRate',heatingRate,'number')+field('Consommation navigation suivie (L)','inNavUsed',fuelUsed,'number')+field('Consommation chauffage suivie (L)','inHeatUsed',heatingUsed,'number')+
'<label class="settingRow"><input type="checkbox" id="inHeatingActive" '+(heatingActive?'checked':'')+'> Chauffage en service</label>'+
'<div id="fuelTriptych" style="margin:14px 0"><div style="display:flex;height:24px;border-radius:8px;overflow:hidden;border:1px solid #8ca5b2;background:#f0f2f4"><div id="fuelEmptySeg" style="background:#25bf73"></div><div id="fuelNavSeg" style="background:#e6a039"></div><div id="fuelHeatSeg" style="background:#d95359"></div><div id="fuelOtherSeg" style="background:repeating-linear-gradient(45deg,#8796a2 0px,#8796a2 6px,#a5b2bc 6px,#a5b2bc 12px)"></div></div><div id="fuelLegend" data-i18n-context="fuelLegend" style="display:flex;flex-wrap:wrap;gap:8px 16px;margin-top:8px;font-size:13px"></div></div>'+
'<p id="fuelSummary" class="muted">Chauffage estimé : '+heatingUsed.toFixed(2)+' L depuis le début du suivi. Moteur estimé : '+fuelUsed.toFixed(2)+' L. Total : '+(heatingUsed+fuelUsed).toFixed(2)+' L. Les consommations suivies sont déduites du carburant restant à partir du dernier enregistrement.</p><button id="saveFuel">Enregistrer</button>');const updateTriptych=()=>{
 const cap=Math.max(1,Number($('inTank').value)||1);
 const entered=Math.min(cap,Math.max(0,Number($('inFuel').value)||0));
 const remaining=Math.max(0,entered-Math.max(0,Number($('inNavUsed').value)||0)-Math.max(0,Number($('inHeatUsed').value)||0));
 const consumed=cap-remaining;
 const nav=Math.max(0,Number($('inNavUsed').value)||0),heat=Math.max(0,Number($('inHeatUsed').value)||0);
 // Les cumuls ne couvrent pas nécessairement toute l'histoire du réservoir.
 const tracked=nav+heat,scale=tracked>consumed&&tracked>0?consumed/tracked:1;
 const a=nav*scale,b=heat*scale,other=Math.max(0,consumed-a-b);
 $('fuelNavSeg').style.width=(100*a/cap)+'%';
 $('fuelHeatSeg').style.width=(100*b/cap)+'%';
 $('fuelOtherSeg').style.width=(100*other/cap)+'%';
 $('fuelEmptySeg').style.width=(100*remaining/cap)+'%';
 $('fuelLegend').innerHTML='<span data-i18n>🟠 Navigation suivie : '+fmt(a)+' L</span><span data-i18n>🔴 Chauffage suivi : '+fmt(b)+' L</span><span data-i18n>◩ Consommé non attribué : '+fmt(other)+' L</span><span data-i18n>⚪ Restant : '+fmt(remaining)+' L</span><span data-i18n>Total consommé : '+fmt(consumed)+' L sur '+fmt(cap)+' L</span>'+(tracked>consumed?'<small>Les cumuls suivis dépassent la consommation du réservoir : répartition ajustée, vérifier les saisies.</small>':'');

};updateTriptych();$('inHeatingActive').onchange=()=>{heatingTick();heatingActive=$('inHeatingActive').checked;localStorage.setItem('nautic-heating-active',String(heatingActive));$('inHeatUsed').value=heatingUsed.toFixed(5);updateTriptych();fuelUpdate();};$('inTank').addEventListener('input',updateTriptych);$('inFuel').addEventListener('input',updateTriptych);$('inNavUsed').addEventListener('input',updateTriptych);$('inHeatUsed').addEventListener('input',updateTriptych);$('saveFuel').onclick=()=>{cfg.fuel=Math.max(0,Number($('inFuel').value));cfg.tank=Math.max(1,Number($('inTank').value));cfg.cons=Math.max(.1,Number($('inCons').value));heatingTick();fuelUsed=Math.max(0,Number($('inNavUsed').value)||0);heatingUsed=Math.max(0,Number($('inHeatUsed').value)||0);localStorage.setItem('nautic-fuel-used',String(fuelUsed));localStorage.setItem('nautic-heating-used',String(heatingUsed));cfg.fuelBaseline=cfg.fuel;cfg.usedBaseline=0;heatingRate=Math.max(0,Number($('inHeatingRate').value)||0);heatingActive=$('inHeatingActive').checked;localStorage.setItem('nautic-heating-rate',String(heatingRate));localStorage.setItem('nautic-heating-active',String(heatingActive));saveCfg();$('dialog').close()}}
function openBoat(){modal('Mon bateau','<p>Kotter acier · 13,40 × 4,30 m · tirant d’eau 1,35 m · tirant d’air 3,45 m.</p><div class="dialogActions"><button id="openBoat">Ouvrir Mon bateau</button><button id="embedBoat">Afficher Mon bateau dans CheersBoat</button></div><div id="boatEmbed"></div><p class="muted">L’intégration dans une fenêtre dépend des autorisations du site existant. La base de données n’est pas encore fusionnée.</p>');$('openBoat').onclick=()=>window.open('https://cerulean-mochi-747b13.netlify.app','_blank','noopener');$('embedBoat').onclick=()=>{$('boatEmbed').innerHTML='<iframe title="Mon bateau" src="https://cerulean-mochi-747b13.netlify.app" style="width:100%;height:50vh;border:1px solid #41768b;border-radius:8px;background:white"></iframe>'}}
function sms(){if(window.nauticOpenAisSafety?.())return;if(!latest){startGps();modal('Position GPS','Le GPS cherche une position. Réessaie lorsque les coordonnées apparaissent.');return}modal('SMS d’urgence',field('Numéro du destinataire (à choisir)','emergencyNumber',cfg.emergency,'tel')+`<p>Position : ${latest.lat.toFixed(6)}, ${latest.lon.toFixed(6)}<br>Précision annoncée : ±${Math.round(latest.acc)} m</p><p class="muted">Le SMS sera préparé dans l’application de messagerie ; tu devras confirmer son envoi. Ne remplace pas l’appel aux secours ou la VHF.</p><button id="smsSend">Préparer le SMS</button>`);$('smsSend').onclick=()=>{let n=$('emergencyNumber').value.trim();if(!n){alert((window.NauticUI?.translate||String)('Renseigne un numéro.'));return}cfg.emergency=n;saveCfg();let m=`Position du bateau : ${latest.lat.toFixed(6)}, ${latest.lon.toFixed(6)} (précision GPS ±${Math.round(latest.acc)} m). https://maps.google.com/?q=${latest.lat},${latest.lon}`;location.href='sms:'+encodeURIComponent(n)+'?body='+encodeURIComponent(m)}}
function rad(x){return x*Math.PI/180}function distanceM(a,b){let d1=rad(b.lat-a.lat),d2=rad(b.lon-a.lon),q=Math.sin(d1/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(d2/2)**2;return 12742000*Math.asin(Math.min(1,Math.sqrt(q)))}function bearing(a,b){let dl=rad(b.lon-a.lon),x=Math.sin(dl)*Math.cos(rad(b.lat)),y=Math.cos(rad(a.lat))*Math.sin(rad(b.lat))-Math.sin(rad(a.lat))*Math.cos(rad(b.lat))*Math.cos(dl);return(Math.atan2(x,y)*180/Math.PI+360)%360}
function layoutNavigationMap(){
 const wrap=$('mapWrap'),element=$('map');if(!wrap||!element)return;
 const w=wrap.clientWidth,h=wrap.clientHeight;
 // Overscan around the vessel covers rotated and tilted viewport corners.
 const size=Math.ceil(3*Math.hypot(w/2,h*2/3));
 const left=w/2-size/2,top=h*2/3-size/2;
 for(const [key,value] of Object.entries({width:size+'px',height:size+'px',left:left+'px',top:top+'px',bottom:'auto'}))element.style.setProperty(key,value,'important');
 element.querySelectorAll('.leaflet-bottom').forEach(control=>control.style.setProperty('bottom',Math.max(0,top+size-h)+'px','important'));
 element.querySelectorAll('.leaflet-right').forEach(control=>control.style.setProperty('right',Math.max(0,left+size-w)+'px','important'));
}
function cachedStartupChart(){try{const v=JSON.parse(localStorage.getItem('cheersboat-last-chart-view')||'null');if(Number.isFinite(v?.lat)&&Math.abs(v.lat)<=85&&Number.isFinite(v.lon)&&Math.abs(v.lon)<=180&&Number.isFinite(v.zoom)&&v.zoom>=3&&v.zoom<=22)return v;}catch(_){}return null;}
function initMap(){if(!window.L){$('mapFallback').style.display='block';return}layoutNavigationMap();const saved=cachedStartupChart();map=L.map('map',{zoomControl:false}).setView(saved?[saved.lat,saved.lon]:[47.5911,2.7521],saved?.zoom??14);L.control.zoom({position:'bottomright'}).addTo(map);routeLine=L.polyline(points.map(p=>[p.lat,p.lon]),{color:'#28bdf1',weight:4}).addTo(map);map.on('tileerror',()=>{$('mapFallback').style.display='block'});map.on('tileload',()=>{$('mapFallback').style.display='none'});map.on('moveend zoomend',rotateMap);map.dragging.enable();map.on('dragstart',()=>{window.nauticMapFreePan=true;rotateMap()});map.on('move',()=>{if(window.nauticMapFreePan)window.nauticPositionBoat?.()});enableMapRotation()}
// Heading-up is a visual CSS rotation; geographic marker placement is handled by Leaflet.
const MAX_VECTOR_PITCH=80,MAX_CLASSIC_PITCH=45;
// No implicit chart; unexpected engine values fall back to MapLibre.
function navigationMapEngine(value){return value==null||value===''?'none':['none','vector','legacy'].includes(value)?value:'vector';}
function clampMapPitch(value,limit=MAX_VECTOR_PITCH){
 const pitch=Number(value);
 return Number.isFinite(pitch)?Math.max(0,Math.min(limit,pitch)):0;
}
let mapPitch=0;try{mapPitch=clampMapPitch(JSON.parse(localStorage.getItem('nautic-extensions')||'{}').mapPitch)}catch(e){}
let userMapRotation=0,manualRotationUntil=0,targetHeading=null,headingCandidate=null,lastMapFrame=0;let rotationGesture=null;
function enableMapRotation(){const el=document.getElementById('map');if(!el)return;const angle=(a,b)=>Math.atan2(b.clientY-a.clientY,b.clientX-a.clientX)*180/Math.PI;
 el.addEventListener('touchstart',e=>{if(e.touches.length===2)rotationGesture={angle:angle(e.touches[0],e.touches[1]),base:userMapRotation}},{passive:true});
 el.addEventListener('touchmove',e=>{if(e.touches.length!==2||!rotationGesture)return;userMapRotation=rotationGesture.base+angle(e.touches[0],e.touches[1])-rotationGesture.angle;manualRotationUntil=Date.now()+8000;rotateMap()},{passive:true});
 el.addEventListener('touchend',e=>{if(e.touches.length<2)rotationGesture=null},{passive:true});}
// The large device compass and the small chart-north arrow are independent.
let lastCompassBearing=0,deviceCompassSample=null,compassExpiry=null,lastCompassDisplay=null,compassSensorStatus="waiting";
function installCompassRose(){
 const north=$('compass'),wrap=$('mapWrap');if(!north||!wrap)return;
 const rose=document.createElement('div');rose.id='nauticCompassRose';
 const marks=Array.from({length:72},(_,i)=>'<line x1="150" y1="13" x2="150" y2="'+(i%18===0?29:i%6===0?23:18)+'" transform="rotate('+i*5+' 150 150)" stroke-width="'+(i%6===0?1.7:.8)+'"/>').join('');
 const labels=['N','E','S','O'];
 const degrees=Array.from({length:12},(_,i)=>{const a=i*Math.PI/6,x=(150+94*Math.sin(a)).toFixed(2),y=(150-94*Math.cos(a)).toFixed(2);return '<text class="rose-degree" x="'+x+'" y="'+y+'">'+(i*30)+'°</text>';}).join('');
 rose.innerHTML='<svg viewBox="0 0 300 300" aria-hidden="true"><g class="rose-turn" fill="none" stroke="#eaf8ff"><circle cx="150" cy="150" r="137" stroke-width="1.2"/>'+marks+'<path d="M150 5 L145 15 L155 15 Z" fill="#ff6370" stroke="#ff6370"/><g fill="#eaf8ff" stroke="none" font-size="13" font-weight="700" text-anchor="middle" dominant-baseline="central">'+labels.map((v,i)=>'<text data-rose-cardinal="'+i+'" x="'+[150,261,150,39][i]+'" y="'+[39,150,261,150][i]+'">'+v+'</text>').join('')+'</g><g class="rose-degrees" fill="#eaf8ff" stroke="none" font-size="10" font-weight="600" text-anchor="middle" dominant-baseline="central">'+degrees+'</g></g></svg>';
 const caption=document.createElement('button');caption.type='button';caption.id='nauticCompassSource';caption.setAttribute('data-no-i18n','');caption.addEventListener('click',openCompassCalibration);rose.append(caption);
 wrap.append(rose);let enabled=true;try{enabled=localStorage.getItem('nautic-compass-rose')!=='false';}catch(_){}
 const render=()=>{rose.hidden=!enabled;caption.hidden=!enabled;north.setAttribute('aria-pressed',String(enabled));};
 function toggle(){enabled=!enabled;try{localStorage.setItem('nautic-compass-rose',String(enabled));}catch(_){}render();}
 north.setAttribute('role','button');north.tabIndex=0;north.addEventListener('click',toggle);north.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}});render();
 const language=()=>{const west=rose.querySelector('[data-rose-cardinal="3"]');if(west)west.textContent=window.NauticCatalog?.language()==='fr'||!window.NauticCatalog?'O':'W';};
 window.addEventListener('nautic-language-change',()=>{language();renderCompass(true);});language();
}
installCompassRose();
window.nauticCompassDegreesEnabled=()=>true;
window.nauticSetCompassDegrees=()=>{const rose=$('nauticCompassRose');if(rose)rose.dataset.degrees='true';};
window.nauticSetCompassDegrees();
window.nauticCompassContrast=palette=>{const rose=$('nauticCompassRose');if(rose)rose.dataset.contrast=['dark','fiord'].includes(palette)?'night':'day';};
window.nauticCompassContrast(window.nauticActivePalette?.());
window.nauticNorthBearing=bearing=>{
 lastCompassBearing=Number.isFinite(Number(bearing))?Number(bearing):0;
 renderCompass();
};
const compassTranslate=fr=>window.NauticUI?.translate?.(fr)||window.NauticCatalog?.uiText?.(fr)||fr;
const compassQualityText=status=>compassTranslate(({ok:'Précision correcte signalée par Android',low:'Précision faible',disturbed:'Perturbation magnétique',unavailable:'Capteur magnétique indisponible',unreliable:'Capteur magnétique non fiable',silent:'Capteur magnétique sans réponse',waiting:'Recherche du capteur magnétique'})[status]||'Recherche du capteur magnétique');
const compassShortQuality=status=>compassTranslate(({low:'Précision faible',disturbed:'Perturb. magn.',unavailable:'Boussole indisponible',unreliable:'Capteur non fiable',silent:'Capteur sans réponse',waiting:'Recherche boussole'})[status]||'Recherche boussole');
window.nauticDeviceHeading=raw=>{
 let sample;try{sample=typeof raw==='string'?JSON.parse(raw):raw;}catch(_){return;}
 clearTimeout(compassExpiry);
 compassSensorStatus=['ok','low','disturbed','unavailable','unreliable','silent','waiting'].includes(sample?.status)?sample.status:'waiting';
 deviceCompassSample=sample&&['ok','low','disturbed','unreliable'].includes(compassSensorStatus)&&Number.isFinite(sample.heading)?sample:null;
 if(!deviceCompassSample&&['ok','low'].includes(compassSensorStatus))compassSensorStatus='unreliable';
 if(deviceCompassSample)compassExpiry=setTimeout(()=>{deviceCompassSample=null;compassSensorStatus='silent';renderCompass(true);},4000);
 renderCompass();
};
function openCompassCalibration(){
 const tr=compassTranslate;
 modal(tr('Étalonner la boussole'),'<div id="nauticCompassCalibration" data-no-i18n><div class="compass-calibration-eight" aria-hidden="true">∞</div><p>'+tr('Fais quelques huit lentement avec le téléphone en le faisant pivoter dans plusieurs axes.')+'</p><p>'+tr('Éloigne-toi des masses métalliques, des aimants et des moteurs. Fais cet essai à l’arrêt.')+'</p><p id="nauticCompassCalibrationStatus" role="status" aria-live="polite"></p><small>'+tr('Android ajuste le capteur automatiquement. Une bonne précision signalée ne garantit pas un cap exact à bord.')+'</small><p>'+tr('Le nord géographique correspond au pôle Nord. Le cap magnétique dépend du champ magnétique terrestre.')+'</p></div>');
 renderCompass(true);
}
function renderCompass(force=false){
 const north=$('compass');if(!north)return;
 const sample=deviceCompassSample;
 const mapAngle=((lastCompassBearing%360)+360)%360;
 const angle=sample?((sample.heading%360)+360)%360:null;
 const status=sample?compassSensorStatus:'missing',rounded=angle===null?null:Math.round(angle)%360;
 const display=status+'/'+rounded+'/'+mapAngle+'/'+compassSensorStatus+'/'+(sample?.trueNorth===true);
 if(!force&&display===lastCompassDisplay)return;lastCompassDisplay=display;
 if(north.classList.contains('chart-toolbar-button')){const icon=north.querySelector('svg');if(icon)icon.style.transform=`rotate(${-mapAngle}deg)`;}else north.style.transform=`rotate(${-mapAngle}deg)`;
 const rose=$('nauticCompassRose'),dial=rose?.querySelector('.rose-turn');if(rose)rose.dataset.quality=status;
 if(dial){if(angle===null){dial.removeAttribute('transform');dial.style.removeProperty('--rose-degree-upright');}else{dial.setAttribute('transform',`rotate(${-angle} 150 150)`);dial.style.setProperty('--rose-degree-upright',angle+'deg');}}
 const tr=compassTranslate,source=sample?.trueNorth===true?'Nord géographique':'Cap magnétique';
 const diagnostic=compassQualityText(compassSensorStatus);
 const readout=sample?tr(source)+' · '+(status==='ok'?'':'≈ ')+rounded+'°'+(status!=='ok'?' · '+diagnostic:''):diagnostic;
 const compact=sample?(status==='ok'?'':'≈ ')+rounded+'° · '+tr(sample.trueNorth===true?'N géogr.':'N magn.')+(status!=='ok'?' · '+compassShortQuality(status):''):compassShortQuality(compassSensorStatus);
 const caption=$('nauticCompassSource');if(caption){caption.dataset.quality=sample?status:compassSensorStatus;if(caption.textContent!==compact+' · ∞')caption.textContent=compact+' · ∞';caption.title=readout+' · '+tr('Étalonner la boussole');caption.setAttribute('aria-label',caption.title);}
 const calibration=$('nauticCompassCalibrationStatus');if(calibration){const next=diagnostic;if(calibration.textContent!==next)calibration.textContent=next;calibration.dataset.quality=status;}
 north.title=tr('Orientation de la carte')+' · '+(Math.round(mapAngle)%360)+'°';north.setAttribute('aria-label',tr('Afficher ou masquer la grande boussole')+' · '+north.title);
}
renderCompass(true);
function mapViewAtGps(){
 if(window.nauticVectorStatus?.().active)return window.nauticVectorAtGps?.()===true;
 const p=window.nauticMapDisplayFix||stableFix||latest;if(!map||!p)return false;
 try{const c=map.getCenter(),a=map.latLngToContainerPoint([p.lat,p.lon]),b=map.latLngToContainerPoint(c);return distanceM(p,{lat:c.lat,lon:c.lng})<=50&&Math.hypot(a.x-b.x,a.y-b.y)<=28;}catch(_){return false;}
}
let classicMapBearing=0;
window.nauticClassicMapBearing=()=>classicMapBearing;
window.nauticClassicProject=p=>{const q=map?.latLngToContainerPoint([p.lat,p.lon]),size=map?.getSize();if(!q||!Number.isFinite(size?.x)||!Number.isFinite(size?.y))return q;const yaw=rad(-classicMapBearing),pitch=rad(clampMapPitch(mapPitch,MAX_CLASSIC_PITCH)),scale=1/Math.cos(pitch),dx=q.x-size.x/2,dy=q.y-size.y/2,x=(dx*Math.cos(yaw)-dy*Math.sin(yaw))*scale,y=(dx*Math.sin(yaw)+dy*Math.cos(yaw))*scale,w=1-y*Math.sin(pitch)/1200;return {x:size.x/2+x/w,y:size.y/2+y*Math.cos(pitch)/w};};
function rotateMap(){if(!map)return;
 if(!window.nauticMapFreePan||mapViewAtGps()||rotationGesture)classicMapBearing=(heading??0)-userMapRotation;
 const pane=map.getPane('mapPane'),pos=L.DomUtil.getPosition(pane)||L.point(0,0),center=map.getSize().divideBy(2).subtract(pos),pitch=clampMapPitch(mapPitch,MAX_CLASSIC_PITCH);
 pane.style.transform=`translate3d(${pos.x}px,${pos.y}px,0) perspective(1200px) rotateX(${pitch}deg) scale(${1/Math.cos(rad(pitch))}) rotate(${-classicMapBearing}deg)`;pane.style.transformOrigin=`${center.x}px ${center.y}px`;
 map.getPane('tilePane').style.transformOrigin='center center';if(!window.nauticVectorStatus?.().active)window.nauticNorthBearing(classicMapBearing);
}
// GPS filtering: boat stays visually fixed, map follows accepted positions smoothly.
// Only confirmed displacement counts; brief stops count as engine-on, long stops do not.
let stableFix=null, movingCandidate=null, movementConfirm=0, gpsFollowTarget=null, smoothCenter=null;
let lastFuelTick=Date.now(), fuelPending=0, fuelUsed=Number(localStorage.getItem('nautic-fuel-used')||0), stationarySince=0;
fuelUpdate();
function motionConfig(){try{let c=JSON.parse(localStorage.getItem('nautic-extensions')||'{}');return {threshold:Math.max(3,Number(c.moveThreshold)||8),stopMs:Math.max(1,Number(c.stopMinutes)||20)*60000}}catch(e){return {threshold:8,stopMs:1200000}}}
function fuelTick(now,moving){
 let dt=Math.max(0,Math.min(10000,now-lastFuelTick));lastFuelTick=now;
 const rate=(Number(cfg.cons)||0)/3600000;
 const opt=motionConfig();
 if(moving){
  if(stationarySince&&now-stationarySince<opt.stopMs)fuelUsed+=fuelPending;
  fuelPending=0;stationarySince=0;fuelUsed+=dt*rate;
 }else{
  if(!stationarySince)stationarySince=now;
  if(now-stationarySince<opt.stopMs)fuelPending+=dt*rate;
  else fuelPending=0;
 }
 localStorage.setItem('nautic-fuel-used',String(fuelUsed));
}
window.nauticEvery(()=>{fuelTick(Date.now(),!!stableFix&&stationarySince===0);fuelUpdate();},1000,false,true);
function angleDifference(to,from){return ((to-from+180)%360+360)%360-180}
function updateCourse(course,now){
 if(!Number.isFinite(course))return;
 course=(course+360)%360;
 if(targetHeading===null){targetHeading=course;heading=course;return;}
 const difference=angleDifference(course,targetHeading);
 if(Math.abs(difference)<2){headingCandidate=null;return;}
 // A large isolated GPS turn needs a second consistent fix.
 if(Math.abs(difference)>65){
  if(!headingCandidate||now-headingCandidate.t>8000||Math.abs(angleDifference(course,headingCandidate.course))>20){
   headingCandidate={course,t:now};return;
  }
 }
 headingCandidate=null;
 // Once a large turn is confirmed, aim directly at it; small turns retain light smoothing.
 targetHeading=(targetHeading+difference*(Math.abs(difference)>65?1:.8)+360)%360;
}
const gpsRefreshSteps=[250,500,1000,2000,5000];
let gpsMapRefreshMs=1000,lastGpsMapRefresh=null,displayGpsFix=null;
try{const saved=Number(window.NauticAndroid?.readSetting?.('nautic-map-gps-refresh-ms')||localStorage.getItem('nautic-map-gps-refresh-ms'));if(gpsRefreshSteps.includes(saved))gpsMapRefreshMs=saved;}catch(_){}
window.nauticGpsRefresh=()=>gpsMapRefreshMs;
window.nauticSetGpsRefresh=value=>{
 if(!gpsRefreshSteps.includes(Number(value)))return false;
 gpsMapRefreshMs=Number(value);lastGpsMapRefresh=null;
 try{localStorage.setItem('nautic-map-gps-refresh-ms',String(gpsMapRefreshMs));window.NauticAndroid?.writeSetting?.('nautic-map-gps-refresh-ms',String(gpsMapRefreshMs));}catch(_){}
 return true;
};
function refreshDisplayGps(now){
 if(!gpsFollowTarget)return;
 if(lastGpsMapRefresh===null||now-lastGpsMapRefresh>=gpsMapRefreshMs){
  displayGpsFix={...gpsFollowTarget};window.nauticMapDisplayFix=displayGpsFix;lastGpsMapRefresh=now;
 }
}
function animateFollow(){
 const now=Date.now(),dt=Math.min(.5,(now-(lastMapFrame||now))/1000);lastMapFrame=now;
 if(!map||!gpsFollowTarget)return;
 if(targetHeading!==null){
  const difference=angleDifference(targetHeading,heading??targetHeading);
  const step=Math.sign(difference)*Math.min(Math.abs(difference),Math.max(40,Math.min(105,Math.abs(difference)*3))*dt);
  heading=((heading??targetHeading)+step+360)%360;
  renderNavigationHeading();
 }
 if(now>manualRotationUntil&&userMapRotation&&(!window.nauticMapFreePan||mapViewAtGps())){
  userMapRotation=angleDifference(userMapRotation,0)*Math.exp(-dt*3);
  if(Math.abs(userMapRotation)<.1)userMapRotation=0;
 }
 refreshDisplayGps(now);
 if(window.nauticMapFreePan){if(!window.nauticVectorStatus?.().active)rotateMap();window.nauticPositionBoat?.();return;}
 const shown=displayGpsFix||gpsFollowTarget;
 if(!smoothCenter)smoothCenter={lat:gpsFollowTarget.lat,lon:gpsFollowTarget.lon};
 let delta=distanceM(smoothCenter,shown);
 if(delta>.15){
  let factor=Math.min(.22,Math.max(.045,delta/100));
  smoothCenter.lat+=(shown.lat-smoothCenter.lat)*factor;
  smoothCenter.lon+=(shown.lon-smoothCenter.lon)*factor;
  map.panTo([smoothCenter.lat,smoothCenter.lon],{animate:false,noMoveStart:true});
 }
 rotateMap();
 if(!window.nauticVectorStatus?.().active)$('mapBoat').style.transform=`translate(-50%,-50%) rotate(${userMapRotation}deg)`;
 if(weather)$('windArrow').style.transform=`rotate(${(weather.wind_direction_10m+180-(heading??0)+userMapRotation)%360}deg)`;
}
window.nauticEvery(animateFollow,160,true);
// Confirm movement by elapsed time and measured speed, not a fixed distance cap.
function gpsMovementConsistent(anchor,candidate,point,uncertainty){
 if(!candidate)return false;
 const dt=(point.t-candidate.t)/1000;
 if(dt<=0||dt>30)return false;
 const speeds=[candidate.speed,point.speed].filter(v=>Number.isFinite(v)&&v>=0);
 const previousDt=(candidate.t-anchor.t)/1000;
 const estimated=speeds.length?Math.max(...speeds):(previousDt>0?distanceM(anchor,candidate)/previousDt:0);
 const margin=Math.max(uncertainty*2,30);
 return distanceM(candidate,point)<=margin+estimated*dt*1.6;
}
// The speed sensor can report motion while a stationary GPS fix fluctuates.
// Display speed only after the existing position filter confirms displacement.
// Slower progress needs longer between confirmed position changes.
function gpsDisplaySpeed(raw,lastMotion,now,uncertainty){
 if(!Number.isFinite(raw))return null;
 if(raw<1.5||!lastMotion)return 0;
 const hold=Math.max(6500,Math.min(30000,2000+2*uncertainty/Math.max(.4,raw/3.6)*1000));
 return now-lastMotion<=hold?raw:0;
}
// A credible GPS course should not wait for the full position deadband.
// Require two moving, accurate fixes and plausible displacement before
// using the short baseline; otherwise defer to confirmed movement.
function gpsCourseForFix(point,previous,anchor,confirmed){
 const validHeading=Number.isFinite(point.head)&&point.head>=0&&point.head<360&&point.acc<=20;
 const moving=Number.isFinite(point.speed)&&point.speed>=.7;
 if(validHeading&&moving){
  if(confirmed)return point.head;
  if(previous&&Number.isFinite(previous.speed)&&previous.speed>=.7&&previous.acc<=20&&
    Number.isFinite(previous.head)&&Math.abs(angleDifference(point.head,previous.head))<=30){
   const dt=(point.t-previous.t)/1000,leg=distanceM(previous,point);
   if(dt>0&&dt<=8&&leg>=Math.max(1.5,Math.min(5,(point.acc+previous.acc)*.12))&&
      leg<=Math.max(12,(point.acc+previous.acc)*.8)+Math.max(point.speed,previous.speed)*dt*1.6&&
      Math.abs(angleDifference(bearing(previous,point),point.head))<=65)return point.head;
  }
 }
 if(confirmed&&(!Number.isFinite(point.speed)||point.speed>=.5)&&
    distanceM(anchor,point)>=Math.max(12,point.acc,anchor.acc||0))return bearing(anchor,point);
 return null;
}
// A handful of validated movement legs, independent of the optional route journal.
// They stay on the device and are never interpreted as the boat's true heading at rest.
const navigationLegsKey='nautic-last-navigation-legs';
let navigationLegs=[],navigationLastCourse=null,navigationHeadingEstimated=false;
try{const rows=JSON.parse(localStorage.getItem(navigationLegsKey)||'[]');if(Array.isArray(rows))navigationLegs=rows.slice(-6);}catch(_){}
function navigationFixValid(p){return !!p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;}
function rememberNavigationLeg(from,to){
 if(!navigationFixValid(from)||!navigationFixValid(to)||!Number.isFinite(from.acc)||!Number.isFinite(to.acc)||from.acc<0||to.acc<0||from.acc>25||to.acc>25)return;
 const dt=(to.t-from.t)/1000,d=distanceM(from,to),accuracy=Math.max(from.acc,to.acc);
 if(!Number.isFinite(dt)||dt<=0||d<Math.max(12,accuracy*1.25)||Number.isFinite(to.speed)&&to.speed<.5)return;
 if(!Number.isFinite(to.speed)&&d<Math.max(25,2*accuracy))return;
 const maxSpeed=Math.max(.5,Number.isFinite(to.speed)?to.speed:d/dt,Number.isFinite(from.speed)?from.speed:0);
 if(d>Math.max(40,2*accuracy)+maxSpeed*dt*2||d/dt>100)return;
 navigationLegs=[...navigationLegs.filter(r=>Number.isFinite(r?.t)&&to.t-r.t<=86400000),{lat:to.lat,lon:to.lon,t:to.t,d,course:bearing(from,to)}].slice(-6);
 try{localStorage.setItem(navigationLegsKey,JSON.stringify(navigationLegs));}catch(_){}
 if(globalThis.NauticLogbookLayout?.recordLeg){
  const freshWeather=weather&&weatherAt>0&&to.t-weatherAt>=0&&to.t-weatherAt<=2*WIND_PERIOD&&navigationFixValid(weatherLocation)&&distanceM(weatherLocation,to)<=2000;
  globalThis.NauticLogbookLayout.recordLeg(from,to,d,fuelRemaining(),Number(cfg.tank),freshWeather?weather:null,freshWeather?weatherAt:0);
 }
}
function navigationEstimatedCourse(fix,now,rows=navigationLegs,fallback=navigationLastCourse){
 if(!navigationFixValid(fix))return null;
 const valid=rows.filter(r=>navigationFixValid(r)&&Number.isFinite(r.course)&&Number.isFinite(r.d)&&r.d>0&&Number.isFinite(r.t)&&now>=r.t&&now-r.t<=86400000);
 const last=valid.at(-1);
 // A saved course only concerns the same locality, not a boat/phone moved elsewhere.
 if(last&&distanceM(last,fix)<=100){
  let x=0,y=0;
  for(let i=valid.length-1;i>=0;i--){
   const r=valid[i];if(last.t-r.t>300000||Math.abs(angleDifference(r.course,last.course))>35)break;
   const weight=Math.min(100,r.d);x+=Math.cos(rad(r.course))*weight;y+=Math.sin(rad(r.course))*weight;
  }
  if(Math.hypot(x,y)>.01)return (Math.atan2(y,x)*180/Math.PI+360)%360;
 }
 if(navigationFixValid(fallback)&&Number.isFinite(fallback.course)&&now>=fallback.t&&now-fallback.t<=86400000&&distanceM(fallback,fix)<=100)return fallback.course;
 return null;
}
function renderNavigationHeading(){
 const value=$('headingValue');if(!value)return;
 value.textContent=heading==null?'—°':(navigationHeadingEstimated?'≈':'')+Math.round(heading)%360+'°';
}
// Near navigation view: one shared target for GPS landings and return.
function navigationCloseZoom(){return 19;}
function navigationRecenterZoom(currentZoom,atGps){return atGps&&Number.isFinite(currentZoom)&&currentZoom>=14?11:navigationCloseZoom();}
function resumeNavigationAtGps(direct=false,globeReturn=false){
 if(direct)window.nauticCancelCameraFlight?.();
 const now=Date.now();
 userMapRotation=0;manualRotationUntil=0;rotationGesture=null;headingCandidate=null;
 const fresh=navigationFixValid(latest)&&Number.isFinite(latest.t)&&now-latest.t>=0&&now-latest.t<=30000&&Number.isFinite(latest.acc)&&latest.acc>=0&&latest.acc<=35;
 const coarse=navigationFixValid(latest)&&Number.isFinite(latest.t)&&now-latest.t>=0&&now-latest.t<=30000&&Number.isFinite(latest.acc)&&latest.acc>35;
 const berth=window.nauticOwnMooring?.();
 const p=coarse?{...latest,approximate:true}:navigationFixValid(stableFix)&&Number.isFinite(stableFix.acc)&&stableFix.acc>=0&&stableFix.acc<=35?stableFix:fresh?latest:null;
 window.nauticCoarseGpsResume=!!coarse;
 // An estimated berth is a display anchor only. It must not replace the
 // raw GPS, the stable fix or the track used by navigation calculations.
 if(berth&&navigationFixValid(berth)){
  window.nauticMapFreePan=false;const zoom=navigationCloseZoom();
  if(map){map.stop?.();map.setView([berth.lat,berth.lon],Math.max(map.getMinZoom?.()??0,Math.min(map.getMaxZoom?.()??22,zoom)),{animate:false});mapPositioned=true;}
  if(direct||window.nauticAnimatedRecenter?.(berth,zoom,globeReturn)!==true){window.nauticResetVectorView?.(berth,zoom);window.nauticResumeMapFollow?.();}
  window.nauticPositionBoat?.();window.nauticRecenterZoom?.(zoom);
  if(!fresh)weatherReadout('mapGps','Dernier amarrage estimé · GPS non confirmé');
  return true;
 }
 if(!p){
  window.nauticResumeMapFollow?.();
  weatherReadout('mapGps','En attente du GPS');return false;
 }
 if(coarse){
  // Locate the reported GPS uncertainty, not a fictional precise boat. Keep
  // navigation/route/alerts on their existing reliable-fix policy.
  const width=typeof document!=='undefined'?(document.getElementById('mapWrap')?.clientWidth||400):400;
  const zoom=Math.max(2,Math.min(16,Math.floor(Math.log2(40075016*Math.max(.015,Math.cos(p.lat*Math.PI/180))*width/(512*4*p.acc)))));
  window.nauticMapFreePan=true;
  if(map){map.stop?.();map.setView([p.lat,p.lon],Math.max(map.getMinZoom?.()??0,Math.min(map.getMaxZoom?.()??22,zoom)),{animate:false});mapPositioned=true;}
  if(direct||window.nauticAnimatedRecenter?.(p,zoom,globeReturn)!==true)window.nauticResetVectorView?.(p,zoom);
  window.nauticPositionBoat?.();window.nauticRecenterZoom?.(zoom);weatherReadout('mapGps','GPS ±'+Math.round(p.acc)+' m');return true;
 }
 const moving=fresh&&Number.isFinite(speed)&&speed>0&&Number.isFinite(targetHeading);
 const course=moving?targetHeading:navigationEstimatedCourse(p,now);
 heading=targetHeading=course;navigationHeadingEstimated=course!==null&&!moving;renderNavigationHeading();
 gpsFollowTarget={...p};smoothCenter={lat:p.lat,lon:p.lon};lastGpsMapRefresh=null;refreshDisplayGps(now);
 window.nauticMapFreePan=true;
 const zoom=navigationCloseZoom();
 // The legacy map has no globe, but 54 must still travel instead of jumping.
 if(globeReturn&&!direct&&window.nauticVectorStatus?.()?.engine==='legacy'&&map?.flyTo){
  map.stop?.();map.once?.('moveend',()=>{rotateMap();window.nauticResumeMapFollow?.();});
  map.flyTo([p.lat,p.lon],Math.max(map.getMinZoom?.()??0,Math.min(map.getMaxZoom?.()??22,zoom)),{duration:1.6/(window.nauticAnimationSpeed?.()||1)});
  mapPositioned=true;window.nauticRecenterZoom?.(zoom);if(!fresh)weatherReadout('mapGps','Dernière position GPS');return true;
 }
 if(map){
  map.stop?.();map.setView([p.lat,p.lon],Math.max(map.getMinZoom?.()??0,Math.min(map.getMaxZoom?.()??22,zoom)),{animate:false});
  mapPositioned=true;rotateMap();
 }
 if(direct||window.nauticAnimatedRecenter?.(p,zoom,globeReturn)!==true){window.nauticMapFreePan=false;window.nauticResetVectorView?.(p,zoom);window.nauticResumeMapFollow?.();}
 window.nauticRecenterZoom?.(zoom);
 if(!fresh)weatherReadout('mapGps','Dernière position GPS');
 return true;
}
function onPos(result){
 if(window.nauticMapInteracting){window.nauticDeferredPosition=result;return;}
 const c=result.coords,now=Date.now();
 const p={lat:c.latitude,lon:c.longitude,acc:c.accuracy,t:now,sourceTime:Number.isFinite(result.timestamp)?result.timestamp:now,speed:c.speed,head:c.heading};
 latest=p;
 // Magnetic declination uses the GPS already in use for navigation.
 try{window.NauticAndroid?.compassLocation?.(p.lat,p.lon,Number.isFinite(c.altitude)?c.altitude:0,p.acc,p.sourceTime);}catch(_){}
 window.dispatchEvent(new CustomEvent("nauticgpsfix",{detail:p}));
 speed=c.speed==null?null:Math.max(0,c.speed*3.6);
 if(speed!==null){
  speedSamples.push({v:speed,t:now});speedSamples=speedSamples.filter(x=>now-x.t<6500);
  const avg=speedSamples.reduce((a,x)=>a+x.v,0)/speedSamples.length;
  speed=avg;
 }
 $('coords').textContent=p.lat.toFixed(5)+'° N\n'+p.lon.toFixed(5)+'° E';
 $('connection').textContent='GPS actif · précision ±'+Math.round(p.acc)+' m';
 weatherReadout('mapGps','GPS ±'+Math.round(p.acc)+' m');
 if(!stableFix){if(p.acc>35){$('speedValue').textContent='—';window.nauticSpeedGauge?.(null);window.nauticPositionBoat?.();return;}stableFix=p;gpsFollowTarget=p;smoothCenter={lat:p.lat,lon:p.lon};}
 const opt=motionConfig();
 const d=distanceM(stableFix,p);
 const uncertainty=Math.min(25,Math.max(opt.threshold,(p.acc+(stableFix.acc||p.acc))*.35));
 const valid=p.acc<=35;
 let confirmed=false;
 if(valid&&d>uncertainty){
  if(gpsMovementConsistent(stableFix,movingCandidate,p,uncertainty))movementConfirm++;
  else movementConfirm=1;
  movingCandidate=p;
  if(movementConfirm>=2){confirmed=true;movingCandidate=null;movementConfirm=0;}
 }else if(d<opt.threshold){movingCandidate=null;movementConfirm=0;}
 const course=valid?gpsCourseForFix(p,prev,stableFix,confirmed):null;
 if(course!==null){updateCourse(course,now);if(!headingCandidate){navigationLastCourse={lat:p.lat,lon:p.lon,t:now,course:targetHeading};navigationHeadingEstimated=false;}}
 else if(Number.isFinite(p.speed)&&p.speed<.5)headingCandidate=null;
 if(confirmed){
  rememberNavigationLeg(stableFix,p);
  speedLastMotion=now;
  stableFix=p;gpsFollowTarget=p;
  window.nauticTripGpsLeg?.(d);
  stationarySince=0;
  fuelTick(now,true);
  if(recording){let last=points.at(-1);
   if(!last||distanceM(last,p)>=opt.threshold){
    if(last){let leg=distanceM(last,p);if(leg<200)travel+=leg;}
    points.push(p);if(points.length>12000)points.shift();
    localStorage.setItem('nautic-v04-points',JSON.stringify(points));
    localStorage.setItem('nautic-v04-travel',String(travel));
    if(routeLine)routeLine.setLatLngs(points.map(x=>[x.lat,x.lon]));updateLog();
   }
  }
 }
 speed=gpsDisplaySpeed(valid?speed:null,speedLastMotion,now,uncertainty);
 renderSpeedUnits();
 window.nauticSpeedGauge?.(speed);
 if(!confirmed&&stationarySince===0)stationarySince=now;
 if(!confirmed&&now-stationarySince>=opt.stopMs)fuelPending=0;
 renderNavigationHeading();
 if(map){let ll=[stableFix.lat,stableFix.lon];
  if(!mapPositioned){map.setView(ll,cachedStartupChart()?.zoom??16);mapPositioned=true;}
  rotateMap();
 }
 prev=p;
 if(valid&&window.nauticCoarseGpsResume&&!window.nauticFlightPriority&&!window.NauticRace?.active?.()){window.nauticCoarseGpsResume=false;resumeNavigationAtGps(true);}
 if(now-weatherAt>600000&&now>=weatherRetryAt)loadWeather();
}
function startGps(){if(watchId!==null)return;if(!navigator.geolocation){$('connection').textContent='GPS non pris en charge';window.nauticStartupStage?.('gps','failed');return}$('connection').textContent='Recherche GPS…';window.nauticStartupStage?.('gps','search');watchId=navigator.geolocation.watchPosition(onPos,e=>{$('connection').textContent='GPS : '+e.message;window.nauticStartupStage?.('gps','failed')}, {enableHighAccuracy:true,maximumAge:1000,timeout:20000})}
const displayUnits=()=>window.NauticUnits;
function renderSpeedUnits(){
 const u=displayUnits(),v=u?.value(speed,'km/h')??speed;
 $('speedValue').textContent=speed==null?'—':v.toFixed(1);
 const unit=document.querySelector('.speedUnit');if(unit)unit.textContent=u?.unit('km/h')||'km/h';
}
function renderWeatherUnits(){
 if(!weather)return;const u=displayUnits(),v=n=>Number.isFinite(n)?Math.round(u?.value(n,'km/h')??n):'—';
 $('windSpeed').textContent=v(weather.wind_speed_10m);
 const unit=document.querySelector('.windUnit');if(unit)unit.textContent=u?.unit('km/h')||'km/h';
 weatherReadout('weatherLabel',weatherIcon(weather.weather_code)+' '+(Number.isFinite(weather.temperature_2m)?Math.round(weather.temperature_2m):'—')+'°C');
 renderWeatherGustLine();updateWindCountdown();
}
window.addEventListener('nautic-language-change',()=>{renderSpeedUnits();window.nauticSpeedGauge?.(speed);renderWeatherUnits();renderWeatherForecast();updateLog();fuelUpdate();});
function weatherReadout(id,value){const el=$(id);if(!el)return;if(window.NauticUI?.setReadout)window.NauticUI.setReadout(el,value);else if(el.textContent!==String(value))el.textContent=value;}
const weatherIcon=code=>code===0?'☀️':code<=2?'🌤️':code===3?'☁️':code<=48?'🌫️':code<=67?'🌧️':code<=77?'❄️':code<=82?'🌦️':code<=86?'🌨️':'⛈️';
function weatherSkyReading(){
 if(!weather||!weatherAt)return null;
 const next=weatherForecast?.time?.findIndex(t=>t>Date.now()/1000&&t<=Date.now()/1000+5400);
 return {code:weather.weather_code,day:weather.is_day!==0,at:weatherAt,location:weatherLocation,next:next>=0?weatherForecast.weather_code?.[next]:null};
}
window.nauticWeatherSkyReading=weatherSkyReading;
async function loadWeather(){
 if(window.nauticFlightPriority)return;
 if(window.nauticDataUpdating)return;
 if(!latest||windBusy)return;windBusy=true;window.nauticStartupStage?.('weather','loading');
 try{
  const requestedLocation={lat:latest.lat,lon:latest.lon};
  const u=`https://api.open-meteo.com/v1/forecast?latitude=${requestedLocation.lat}&longitude=${requestedLocation.lon}&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m,temperature_2m,weather_code,is_day,pressure_msl&hourly=wind_speed_10m,wind_gusts_10m,wind_direction_10m,temperature_2m,precipitation,weather_code&forecast_hours=12&timeformat=unixtime&timezone=auto&wind_speed_unit=kmh`;
  const r=await fetch(u);if(!r.ok)throw Error('Réseau');
  const data=await r.json();
  if(!data.current||!Number.isFinite(data.current.wind_speed_10m)||!Array.isArray(data.hourly?.time)||!Array.isArray(data.hourly?.wind_speed_10m)||!Array.isArray(data.hourly?.wind_gusts_10m)||!Array.isArray(data.hourly?.precipitation))throw Error('Prévision incomplète');
  weather=data.current;weatherForecast=data.hourly;weatherLocation=requestedLocation;weatherAt=Date.now();window.NauticLogbookLayout?.recordWeather?.(weather,weatherAt);weatherRefreshFailed=false;weatherRetryAt=0;window.nauticStartupStage?.('weather','ready');
  window.dispatchEvent(new CustomEvent('nautic-weather-updated',{detail:weatherSkyReading()}));
  renderWeatherUnits();
  weatherReadout('windDirection',Number.isFinite(weather.wind_direction_10m)?['N','NE','E','SE','S','SO','O','NO'][Math.round(((weather.wind_direction_10m%360+360)%360)/45)%8]:'—');

  const angle=(weather.wind_direction_10m+180-(heading??0))%360;$('windArrow').style.transform=`rotate(${angle}deg)`;
  updateWindCountdown();
 }catch(e){weatherRefreshFailed=true;weatherRetryAt=Date.now()+60000;window.nauticStartupStage?.('weather','failed');if(weather&&weatherAt)updateWindCountdown();else weatherReadout('weatherTime','Météo indisponible · toucher pour réessayer');const box=$('localWeatherForecast');if(box&&!weatherForecast)box.textContent=weatherUiText('Météo indisponible. Vérifie la connexion, puis rouvre le panneau.')}
 finally{windBusy=false}
}
// A wind arrow is a data overlay, not a control or a default compass direction.
function updateWindOverlay(){
 const el=$('windWidget');if(!el)return;
 const age=Date.now()-weatherAt;
 const valid=!!weather&&Number.isFinite(weather.wind_direction_10m)&&weather.wind_direction_10m>=0&&weather.wind_direction_10m<=360&&Number.isFinite(weather.wind_speed_10m)&&weather.wind_speed_10m>=0&&age>=0&&age<=2*WIND_PERIOD&&Number.isFinite(lastCompassBearing)&&navigationFixValid(weatherLocation)&&navigationFixValid(latest)&&Date.now()-latest.t>=0&&Date.now()-latest.t<=30000&&distanceM(weatherLocation,latest)<=2000;
 el.hidden=!(valid&&!window.nauticStartupChartHidden&&!window.nauticMapFreePan&&!$('mapBoat')?.hidden);
 if(!el.hidden)$('windArrow').style.transform=`rotate(${(weather.wind_direction_10m+180-lastCompassBearing)%360}deg)`;
}
window.addEventListener('nauticstartupmap',updateWindOverlay);
window.addEventListener('nauticmapidle',updateWindOverlay);
function updateWindCountdown(){
 updateWindOverlay();
 const el=$('weatherTime');if(!el||!weatherAt)return;
 if(weatherRefreshFailed){weatherReadout('weatherTime','↻ '+new Date(weatherAt).toLocaleString(undefined,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}));el.title=weatherUiText('Météo indisponible · toucher pour réessayer');return;}
 el.title='';
 const remain=Math.max(0,WIND_PERIOD-(Date.now()-weatherAt)),mins=Math.floor(remain/60000),secs=Math.floor(remain%60000/1000);
 const v=Math.round(weather?.wind_speed_10m??0),g=weather?.wind_gusts_10m;
 weatherReadout('weatherTime','Vent '+v+' · Raf. '+(Number.isFinite(g)?Math.round(g):'—')+' km/h · '+String(mins).padStart(2,'0')+':'+String(secs).padStart(2,'0'));
}
function weatherRows(forecast,now=Date.now()/1000){
 return forecast.time.map((t,i)=>({t,v:forecast.wind_speed_10m[i],g:forecast.wind_gusts_10m[i],rain:forecast.precipitation[i]}))
  .filter(row=>row.t>=now).slice(0,10);
}
function forecastLine(rows,key,x,y){
 return rows.map((row,i)=>Number.isFinite(row[key])
  ?(Number.isFinite(rows[i-1]?.[key])?'L':'M')+x(i)+','+y(row[key]):'').join(' ');
}
function renderWeatherGustLine(){
 const chart=$('weatherGustLine');
 const rows=weatherRows(weatherForecast);
 const gusts=rows.map(row=>row.g).filter(Number.isFinite);
 const minimum=Math.min(...gusts),maximum=Math.max(...gusts);
 const x=i=>3+i*94/Math.max(1,rows.length-1);
 const y=v=>31-v*19/Math.max(10,maximum);
 chart.querySelector('path').setAttribute('d',forecastLine(rows,'g',x,y));
 const showLabel=(id,value,above)=>{
  const label=$(id);
  label.textContent=Number.isFinite(value)?String(Math.round(displayUnits()?.value(value,'km/h')??value)):'';
  if(!label.textContent)return;
  const index=rows.findIndex(row=>row.g===value);
  label.setAttribute('x',String(Math.max(8,Math.min(92,x(index)))));
  label.setAttribute('y',String(y(value)+(above?-3:8)));
 };
 showLabel('weatherGustMax',maximum,true);
 showLabel('weatherGustMin',minimum===maximum?NaN:minimum,false);
 chart.setAttribute('aria-hidden',String(!gusts.length));
 if(gusts.length)chart.setAttribute('aria-label','Rafales prévues sur dix heures, minimum '+Math.round(minimum)+
  ', maximum '+Math.round(maximum)+' kilomètres par heure');
}

window.nauticEvery(()=>{if(latest)loadWeather()},WIND_PERIOD);
window.nauticEvery(updateWindCountdown,1000);
function updateLog(){$('distance').textContent=(displayUnits()?.format(travel/1000,'km',2)??((travel/1000).toFixed(2)+' km'));$('routeDistance').textContent=(displayUnits()?.format(travel/1000,'km',2)??((travel/1000).toFixed(2)+' km'));$('recordState').textContent=recording?'Enregistrement actif':'En pause';$('recordDot').classList.toggle('live',recording);if(recording){let s=Math.floor((Date.now()-started)/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),ss=s%60;$('elapsed').textContent=[h,m,ss].map(x=>String(x).padStart(2,'0')).join(':')}}window.nauticEvery(updateLog,1000);updateLog();
function exportCsv(){let csv=['date,latitude,longitude,precision_m,vitesse_m_s,cap_deg',...points.map(p=>[new Date(p.t).toISOString(),p.lat,p.lon,p.acc,p.speed??'',p.head??''].join(','))].join('\n');let u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='nautic-journal.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function logDialog(){modal('Journal de bord',`<div class="nautic-logbook-desk"><section class="nautic-logbook-paper"><p class="nautic-logbook-date">${new Date().toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</p><p class="nautic-logbook-entry"><span data-i18n>Points enregistrés :</span> ${points.length}<br><span data-i18n>Distance GPS estimée :</span> ${window.NauticUnits?.format(travel/1000,'km',2)??((travel/1000).toFixed(2)+' km')}</p><p class="muted">Le navigateur doit rester ouvert pour enregistrer le trajet. Le suivi en arrière-plan n’est pas garanti.</p></section><div class="nautic-logbook-tools"><button id="recordBtn"><span class="logbook-instrument logbook-compass" aria-hidden="true" data-instrument="✦"></span><span>${recording?'Arrêter l’enregistrement':'Démarrer l’enregistrement'}</span><small class="logbook-number" aria-hidden="true" data-number="843"></small></button><button id="csvBtn"><span class="logbook-instrument logbook-scroll" aria-hidden="true" data-instrument="≋"></span><span>Exporter CSV</span><small class="logbook-number" aria-hidden="true" data-number="810"></small></button><button id="eraseBtn"><span class="logbook-instrument logbook-ink" aria-hidden="true" data-instrument="✕"></span><span>Effacer</span><small class="logbook-number" aria-hidden="true" data-number="821"></small></button><button type="button" id="journalPostcard"><span class="logbook-instrument logbook-postcard" aria-hidden="true" data-instrument="✉"></span><span>Carte postale</span><small class="logbook-number" aria-hidden="true" data-number="1079"></small></button><button type="button" id="sondeurTripHistory"><span class="logbook-instrument logbook-compass" aria-hidden="true" data-instrument="⌁"></span><span>Historique des trajets</span><small class="logbook-number" aria-hidden="true" data-number="1067"></small></button></div></div>`);$('dialog').classList.add('nautic-logbook-dialog');$('journalPostcard').onclick=()=>window.NauticPostcardLive?.showJournal();$('sondeurTripHistory').onclick=()=>window.NauticSounderArchive?.show();$('recordBtn').onclick=()=>{recording=!recording;if(recording){started=Date.now();startGps()}updateLog();logDialog()};$('csvBtn').onclick=exportCsv;$('eraseBtn').onclick=()=>{if(confirm((window.NauticUI?.translate||String)('Effacer le trajet et la distance enregistrée ?'))){points=[];travel=0;localStorage.removeItem('nautic-v04-points');localStorage.removeItem('nautic-v04-travel');if(routeLine)routeLine.setLatLngs([]);updateLog();logDialog()}}}
function logbookDeskDialog(){
 modal('Journal de bord','<div id="nauticLogbookStage" class="logbook-stage" aria-label="Cabine"></div>');
 const d=$('dialog');d.classList.remove('nautic-full');d.classList.add('nautic-logbook-layout');d.classList.remove('logbook-lamp-off');
 window.NauticLogbookLayout?.mount($('nauticLogbookStage'),{snapshot:id=>({
  gps:typeof latest!=='undefined'?latest:null,heading:typeof heading!=='undefined'?heading:null,
  weather:typeof weather!=='undefined'?weather:null,weatherAt:typeof weatherAt!=='undefined'?weatherAt:0,
  travel,count:points.length,points:[8,9,10,13].includes(id)?points.slice():[],recording,started:typeof started!=='undefined'?started:0,
  aisStatus:id===12?$('aisStatus')?.textContent:'',
  vessels:id===6?(window.nauticAISWatchSeed?.()||[]).filter(v=>Number.isFinite(v.time)&&Date.now()-v.time>=0&&Date.now()-v.time<=600000).sort((a,b)=>b.time-a.time):[]
 })});
}
window.nauticOpenLogbook=logbookDeskDialog;
let cameraStream=null;function cameraDialog(i){let key='cam'+i;modal('Caméra '+i,`<div class="viewer" id="viewer"><span id="camMessage">Flux local non configuré</span><img id="cameraImg" hidden alt="Flux caméra"><video id="cameraVideo" autoplay muted playsinline hidden></video></div>${field('Adresse HTTP d’un flux MJPEG ou d’une image locale', 'cameraUrl',cfg[key])}<p class="muted">Les flux RTSP Tapo TC47 ne sont pas directement lisibles par le navigateur : un relais local RTSP → WebRTC/MJPEG est nécessaire. Une page HTTPS peut bloquer un flux HTTP.</p><div class="dialogActions"><button id="saveCamera">Enregistrer / essayer</button><button id="fullCamera">Agrandir la vidéo</button><button id="deviceCam">Tester caméra tablette</button></div>`);$('saveCamera').onclick=()=>{cfg[key]=$('cameraUrl').value.trim();saveCfg();showCamUrl(cfg[key],i)};$('fullCamera').onclick=()=>$('viewer').requestFullscreen?.();$('deviceCam').onclick=async()=>{try{cameraStream?.getTracks().forEach(t=>t.stop());cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});$('cameraImg').hidden=true;$('cameraVideo').hidden=false;$('cameraVideo').srcObject=cameraStream;$('camMessage').hidden=true}catch(e){$('camMessage').textContent=e.message}};if(cfg[key])showCamUrl(cfg[key],i)}
function showCamUrl(u,i){if(!u)return;
 if(/^rtsp:\/\//i.test(u)){
  const native=window.NauticAndroid;
  if(native&&typeof native.openRtsp==='function'){
   $('dialog').close();native.openRtsp(u);return;
  }
  $('camMessage').textContent='RTSP nécessite l’application Android CheersBoat ; ce navigateur ne lit pas RTSP.';
  $('camMessage').hidden=false;return;
 }
let img=$('cameraImg');img.hidden=false;img.src=u;img.onerror=()=>{$('camMessage').hidden=false;$('camMessage').textContent='Flux inaccessible ou format non pris en charge';img.hidden=true};img.onload=()=>{$('camMessage').hidden=true};let body=$('cam'+i+'Body');body.innerHTML='';let preview=document.createElement('img');preview.src=u;preview.alt='Aperçu caméra '+i;preview.style.cssText='width:100%;height:100%;object-fit:contain';preview.onerror=()=>{body.textContent='Caméra '+i+' : flux indisponible'};body.append(preview)}
function weatherUiText(text){return window.NauticCatalog?.uiText(text)??text;}
function weatherDialog(){
 let popup=$('nauticWeatherPopup');
 if(!popup){
  popup=document.createElement('dialog');
  popup.id='nauticWeatherPopup';
  popup.setAttribute('aria-labelledby','nauticWeatherTitle');
  popup.innerHTML='<div class="dialogTop"><strong id="nauticWeatherTitle">Vent — prochaines 10 heures</strong><button type="button" id="weatherLocalSettings" aria-label="Paramètres météo" aria-expanded="false">⚙</button><button type="button" aria-label="Fermer la météo">×</button></div><section id="weatherLocalOptions" class="nautic-local-settings" hidden><label class="nautic-weather-option"><input id="nauticWeatherSkyOption" type="checkbox" role="switch"> Ciel météo</label></section><div id="localWeatherForecast" data-no-i18n></div>';
  popup.querySelector('button[aria-label="Fermer la météo"]').onclick=()=>popup.close();
  const gear=popup.querySelector('#weatherLocalSettings'),local=popup.querySelector('#weatherLocalOptions');gear.onclick=()=>{local.hidden=!local.hidden;gear.setAttribute('aria-expanded',String(!local.hidden));window.nauticNumberObjects?.();};
  const skyOption=popup.querySelector('#nauticWeatherSkyOption');skyOption.onchange=()=>window.nauticSetWeatherSkyEnabled?.(skyOption.checked);
  popup.addEventListener('close',()=>{
   $('weatherCard').setAttribute('aria-expanded','false');
   window.nauticDashboardResume?.();
  });
  document.body.append(popup);
 }
 if(popup.open){popup.close();return;}
 popup.querySelector('#weatherLocalOptions').hidden=true;popup.querySelector('#weatherLocalSettings').setAttribute('aria-expanded','false');
 popup.querySelector('#nauticWeatherSkyOption').checked=window.nauticWeatherSkyEnabled?.()!==false;
 popup.showModal();
 window.NauticUI?.refresh?.();
 window.nauticDashboardResume?.();
 $('weatherCard').setAttribute('aria-expanded','true');
 renderWeatherForecast();
 if(!weatherForecast&&latest)$('localWeatherForecast').textContent=weatherUiText('Chargement de la météo locale…');
 loadWeather();
}
function renderWeatherForecast(){
 const box=$('localWeatherForecast');if(!box||!$('nauticWeatherPopup')?.open)return;
 if(!latest){box.textContent=weatherUiText('Position GPS nécessaire pour la météo locale.');return}
 if(!weatherForecast||!weather){box.textContent=weatherUiText('Météo indisponible. Vérifie la connexion, puis rouvre le panneau.');return}
 const units=displayUnits(),convert=(v,k)=>Number.isFinite(v)?(units?.value(v,k)??v):v,windUnit=units?.unit('km/h')||'km/h',tempUnit=units?.unit('°C')||'°C',rainUnit=units?.unit('mm')||'mm';
 const rows=weatherRows(weatherForecast).map(p=>({...p,v:convert(p.v,'km/h'),g:convert(p.g,'km/h'),rain:convert(p.rain,'mm')}));
 const valid=rows.filter(p=>Number.isFinite(p.v)&&Number.isFinite(p.g));
 if(!valid.length){box.textContent=weatherUiText('Prévisions de vent indisponibles.');return}
 const max=Math.max(10,Math.ceil(Math.max(...valid.map(p=>Math.max(p.v,p.g)))/10)*10);
 const x=i=>48+i*58,y=v=>205-v/max*170;
 const line=key=>forecastLine(rows,key,x,y);
 const lang=window.NauticCatalog?.language()||'fr',locale={fr:'fr-FR',en:'en-GB',nl:'nl-NL',it:'it-IT',es:'es-ES',de:'de-DE'}[lang]||'fr-FR',tr=weatherUiText;
 const time=t=>new Date(t*1000).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'});
 const condition=code=>code===0?'Ciel dégagé':code<=2?'Éclaircies':code===3?'Ciel couvert':code<=48?'Brouillard':code<=67?'Pluie':code<=77?'Neige':code<=82?'Averses':code<=86?'Averses de neige':'Orages';
 const rain=rows.every(p=>Number.isFinite(p.rain))?rows.reduce((n,p)=>n+p.rain,0):null;
 const value=v=>Number.isFinite(v)?Math.round(v):'—';
 box.innerHTML=`<p>${weatherIcon(weather.weather_code)} <b>${tr(condition(weather.weather_code))} · ${value(convert(weather.temperature_2m,'°C'))} ${tempUnit}</b><br>${tr('Vent')} ${value(convert(weather.wind_speed_10m,'km/h'))} ${windUnit}, ${tr('provenance')} ${value(weather.wind_direction_10m)}° · ${tr('rafales')} ${value(convert(weather.wind_gusts_10m,'km/h'))} ${windUnit}.</p>
 <p>${tr('Rafales prévues jusqu’à')} <b>${Math.round(Math.max(...valid.map(p=>p.g)))} ${windUnit}</b>${rain===null?'':` ${tr('· précipitations sur la période')} ${rain.toFixed(rainUnit==='in'?2:1)} ${rainUnit}`}.</p>
 <div style="overflow-x:auto"><svg viewBox="0 0 610 255" style="width:100%;min-width:540px" role="img" aria-label="${tr('Vent et rafales horaires')} (${windUnit})">
 ${[0,1,2,3,4].map(i=>{const v=max*i/4;return `<line x1="44" y1="${y(v)}" x2="580" y2="${y(v)}" stroke="#497080"/><text x="5" y="${y(v)+4}" fill="#eaf8ff" font-size="12">${v}</text>`}).join('')}
 <text x="5" y="17" fill="#eaf8ff" font-size="12">${windUnit}</text><path d="${line('v')}" fill="none" stroke="#45d5f3" stroke-width="3"/><path d="${line('g')}" fill="none" stroke="#ffb95e" stroke-width="3"/>
 ${rows.map((p,i)=>`<text x="${x(i)}" y="233" text-anchor="middle" fill="#eaf8ff" font-size="11">${time(p.t)}</text>${['v','g'].map(k=>Number.isFinite(p[k])?`<circle cx="${x(i)}" cy="${y(p[k])}" r="3" fill="${k==='v'?'#45d5f3':'#ffb95e'}"><title>${time(p.t)} · ${tr(k==='v'?'Vent':'Rafales')} ${Math.round(p[k])} ${windUnit}</title></circle>`:'').join('')}`).join('')}</svg></div>
 <p><span style="color:#45d5f3">${tr('● Vent')}</span> · <span style="color:#ffb95e">${tr('● Rafales')}</span></p>
 <p class="muted">${tr('Source Open-Meteo · position')} ${weatherLocation.lat.toFixed(4)}, ${weatherLocation.lon.toFixed(4)} ${tr('· actualisé à')} ${new Date(weatherAt).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})}. ${tr('Heures locales de l’appareil.')}</p>`;
}
window.addEventListener('nautic-weather-updated',renderWeatherForecast);
function speedDialog(){modal('Vitesse GPS','<p>Le cadran démarre à <b>0–30 km/h</b> et élargit son échelle si nécessaire. La vitesse affichée provient du GPS.</p><p class="muted">La mesure peut être instable à très faible vitesse. Aucune vitesse fictive n’est affichée.</p>')}
function headingDialog(){modal('Cap et orientation','<p>La carte suit le cap de progression fourni par le GPS lorsque le bateau avance.</p><p class="muted">À l’arrêt, le dernier cap reste affiché. La rotation du fond Leaflet est expérimentale : ne pas s’y fier seule pour les manœuvres délicates.</p>')}
function keyClick(id,fn){let el=$(id);el.onclick=fn;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn()}}}
keyClick('gpsCard',sms);keyClick('boatCard',openBoat);keyClick('fuelCard',openFuel);keyClick('logCard',logbookDeskDialog);keyClick('routeCard',logDialog);keyClick('speedCard',speedDialog);keyClick('headingCard',headingDialog);keyClick('weatherCard',weatherDialog);for(let i=1;i<=3;i++)keyClick('cam'+i+'Card',()=>cameraDialog(i));keyClick('miniMap',()=>{if(map&&latest)map.setView([latest.lat,latest.lon],16)});
$('dialog').addEventListener('close',()=>{cameraStream?.getTracks().forEach(t=>t.stop());cameraStream=null});initMap();startGps();


// Fullscreen with safe fallback: browser controls may remain on some mobile browsers.
const fullBtn=document.getElementById('fullscreenToggle');
fullBtn?.addEventListener('click',async()=>{try{if(document.fullscreenElement){await document.exitFullscreen()}else if(document.documentElement.requestFullscreen){await document.documentElement.requestFullscreen()}else{fullBtn.title='Plein écran indisponible sur ce navigateur'}}catch(e){fullBtn.title='Plein écran refusé par le navigateur'}});
document.addEventListener('fullscreenchange',()=>{if(fullBtn)fullBtn.textContent=document.fullscreenElement?'⤢':'⛶';setTimeout(()=>{if(map)map.invalidateSize()},120)});
if(window.ResizeObserver)new ResizeObserver(()=>{layoutNavigationMap();if(map){map.invalidateSize();rotateMap()}}).observe($('mapWrap'));
window.addEventListener('resize',()=>{if(map)requestAnimationFrame(()=>{layoutNavigationMap();map.invalidateSize();rotateMap()})});
window.addEventListener('orientationchange',()=>setTimeout(()=>{if(map){layoutNavigationMap();map.invalidateSize();rotateMap()}},300));

(function(){
 const style=document.createElement('style');style.textContent=`
 #speedCard{position:relative;justify-self:center;align-self:stretch;max-width:100%;overflow:hidden}
 #speedCard .gaugeTop{font-variant-numeric:tabular-nums;font-size:clamp(29px,4.5vw,56px)!important;font-weight:800;text-shadow:0 0 13px #24b9e680;margin:0 auto 3px}
 #speedCard .arc{width:min(180px,88%);aspect-ratio:2/1;border:10px solid #153e53;border-bottom:0;border-radius:160px 160px 0 0;overflow:visible;box-shadow:0 -3px 12px #0e6a8b55}
 #speedCard .arc::before{border-color:#39d3ff;border-right-color:transparent;border-bottom:0;filter:drop-shadow(0 0 3px #26d6ff)}
 #speedCard .arcInner{font-size:13px;left:calc(50% - 5px);bottom:-6px;color:#f6dc76}
 #speedCard .speedScale{width:min(190px,94%);display:flex;justify-content:space-between;margin:3px auto 0;font-size:12px;font-weight:800;color:#c7eaf8}
 #speedCard .speedScale span{white-space:nowrap;font-variant-numeric:tabular-nums;font-size:clamp(9px,1.2vw,12px)}
 #speedCard .speedUnit{font-size:10px;opacity:.75;margin-top:2px}
 #weatherCard{cursor:pointer}
 `;document.head.appendChild(style);
 const card=$('speedCard'),old=card.querySelector('small');if(old)old.remove();
 const scale=document.createElement('div');scale.className='speedScale';scale.innerHTML='<span id="tripCovered" title="Distance parcourue" aria-label="Distance parcourue : indisponible">—</span><span id="tripRemaining" title="Distance restante" aria-label="Distance restante : indisponible">—</span>';card.appendChild(scale);
 const unit=document.createElement('small');unit.className='speedUnit';unit.textContent='km/h';card.appendChild(unit);
 $('weatherCard').title='Ouvrir ou fermer les prévisions météo';
 const wind=$('windWidget');if(wind){wind.style.pointerEvents='auto';wind.title='Toucher pour actualiser le vent';wind.addEventListener('click',()=>{if(!windBusy)loadWeather()})}
})();
