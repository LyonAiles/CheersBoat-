const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const U=require('../../app/src/main/assets/nautic-units.js'),S=require('../../app/src/main/assets/nautic-weather-sky.js');
assert.equal(U.format(1.609344,'km',2,true),'1.00 mi');
assert.equal(U.format(30,'km/h',1,true),'18.6 mph');
assert.equal(U.format(0,'°C',0,true),'32 °F');
assert.equal(U.format(4.54609,'L',2,true),'1.00 imp gal');
assert.equal(U.format(1,'m',2,true),'3.28 ft');
assert.equal(U.format(30,'km/h',1,false),'30.0 km/h');
assert.equal(U.text('89 × 16 m',true),'292.0 × 52.5 ft');
assert.equal(U.text('32 min',true),'32 min');
assert.equal(S.condition(0),'clear');assert.equal(S.condition(2),'partly');assert.equal(S.condition(61),'rain');assert.equal(S.condition(73),'snow');assert.equal(S.condition(95),'storm');assert.equal(S.condition(undefined),null);assert.equal(S.condition(1),'few');assert.equal(S.condition(51),'drizzle');assert.equal(S.condition(65),'heavy');assert.equal(S.condition(66),'freezing');assert.equal(S.condition(81),'showers');assert.equal(S.palette,undefined);
const moonEpoch=Date.UTC(2000,0,6,18,15),moonPeriod=29.530588*86400000;
assert.equal(S.moonPhase(moonEpoch),0);assert.ok(Math.abs(S.moonPhase(moonEpoch+moonPeriod/4)-.25)<1e-8);
assert.equal(S.moonShape(0),'');assert.match(S.moonShape(.25),/A0.001 50 0 0 0/);
assert.match(S.moonShape(.5),/A50.000 50 0 0 1/);assert.equal(S.moonShape(.9999),'');
const dom=new JSDOM('<div id="mapWrap"><div id="nauticVectorMap"><canvas class="maplibregl-canvas"></canvas></div></div>',{pretendToBeVisual:true,runScripts:'outside-only',url:'https://nautic.test/'});
try{
 const w=dom.window,d=w.document;let pitch=70,t=Date.now(),tick;w.nauticWeatherMapPitch=()=>pitch;w.Date.now=()=>t;w.nauticEvery=fn=>{tick=fn;};
 for(const f of ['nautic-units.js','nautic-object-numbers.js','nautic-ui-language.js','nautic-weather-sky.js'])w.eval(fs.readFileSync('app/src/main/assets/'+f,'utf8'));
 assert.match(w.NauticUI.translate('Vent 20 · Raf. 40 km/h · 00:01','en','weatherTime'),/Wind 12 · Gust 24.9 mph/);assert.match(w.NauticUI.translate('8°C','en','weatherLabel'),/46 °F/);const sky=d.getElementById('nauticWeatherSky');assert.ok(sky.hidden);
 w.dispatchEvent(new w.CustomEvent('nautic-weather-updated',{detail:{code:61,day:true,at:t}}));assert.equal(sky.hidden,false);assert.equal(sky.dataset.weather,'rain');
 pitch=0;tick();assert.ok(sky.hidden);pitch=70;tick();assert.equal(sky.hidden,false);
 w.nauticFlightPriority=true;w.dispatchEvent(new w.Event('nauticflightpriority'));assert.ok(sky.hidden);assert.equal(w.nauticWeatherSkyEnabled(),true);w.nauticFlightPriority=false;w.dispatchEvent(new w.Event('nauticflightpriority'));assert.equal(sky.hidden,false);
 w.dispatchEvent(new w.CustomEvent('nautic-weather-updated',{detail:{code:0,day:false,at:t,next:61}}));assert.equal(sky.dataset.night,'true');assert.equal(sky.dataset.trend,'rain');assert.ok(sky.querySelector('.sky-moon path').hasAttribute('d'),'night phase is rendered in the sky');
 assert.equal(d.getElementById('nauticWeatherSkyTest'),null,'no simulation control');
 assert.equal(sky.querySelector('.sky-rain,.sky-snow'),null,'no artificial rain/snow particles');
 assert.equal(w.nauticWeatherSkyEnabled(),true,'default on');
 w.nauticSetWeatherSkyEnabled(false);assert.ok(sky.hidden);assert.equal(w.localStorage.getItem('nautic-weather-sky-enabled'),'false');
 w.dispatchEvent(new w.CustomEvent('nautic-weather-updated',{detail:{code:95,day:false,at:t}}));assert.ok(sky.hidden,'forecast cannot override user setting');
 w.nauticSetWeatherSkyEnabled(true);assert.equal(sky.hidden,false);assert.equal(sky.dataset.weather,'storm');
 // Exercise the actual weather menu without GPS, independent of forecast arrival.
 d.body.insertAdjacentHTML('beforeend','<button id="weatherCard"></button>');
 w.$=id=>d.getElementById(id);w.latest=null;w.weatherForecast=null;w.renderWeatherForecast=()=>{};w.loadWeather=()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 const app=fs.readFileSync('app/src/main/assets/app.js','utf8');w.eval(app.slice(app.indexOf('function weatherDialog()'),app.indexOf('function renderWeatherForecast()'))+';window.openWeather=weatherDialog;');
 w.openWeather();assert.ok(d.getElementById('weatherLocalOptions').hidden);d.getElementById('weatherLocalSettings').click();assert.ok(!d.getElementById('weatherLocalOptions').hidden);const option=d.getElementById('nauticWeatherSkyOption');assert.equal(option.checked,true);assert.equal(option.getAttribute('role'),'switch');option.click();assert.ok(sky.hidden);assert.equal(w.localStorage.getItem('nautic-weather-sky-enabled'),'false');w.openWeather();w.openWeather();assert.equal(option.checked,false);d.getElementById('weatherLocalSettings').click();option.click();assert.ok(!sky.hidden);
 const css=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');
 const skyRule=css.split('#mapWrap #nauticWeatherSky{')[1].split('}')[0];
 assert.match(skyRule,/bottom:0/,'weather overlay covers the entire chart, without a low rectangle');
 assert.doesNotMatch(skyRule,/mask-image|height:40%/);
 assert.match(skyRule,/transparent 34%,transparent 100%/,'background naturally fades before the bottom');
 assert.ok(sky.querySelector('canvas.sky-picture'));assert.ok(sky.querySelector('canvas.sky-next'));
 assert.equal(S.fadeStops.at(-1)[1],0);assert.ok(S.fadeStops.every((stop,i,all)=>i===0||stop[1]<=all[i-1][1]));
 assert.ok(S.fadeStops.some(([offset,alpha])=>offset<=.35&&alpha===0));
 const masks=[],drawCalls=[];const gradient=()=>({addColorStop:(offset,rgba)=>masks.push([offset,rgba])});
 const ctx={clearRect(){},drawImage:(...args)=>drawCalls.push(args),createLinearGradient:gradient,createRadialGradient:gradient,fillRect(){},save(){},restore(){},scale(){}};
 const canvas={width:400,height:800,getContext:()=>ctx};const cloud={naturalWidth:900,naturalHeight:500};
 assert.ok(S.paintCloud(canvas,cloud,'partly',.35));assert.equal(ctx.globalCompositeOperation,'source-over');assert.ok(masks.some(([offset,color])=>offset===.34&&color.endsWith(',0)')));assert.ok(drawCalls.length);
assert.ok(css.includes('input[type="checkbox"]:checked'));assert.ok(!css.includes('.sky-rain'));assert.ok(!css.includes('.sky-snow'));
 d.getElementById('mapWrap').classList.add('nautic-no-chart');tick();assert.ok(sky.hidden);d.getElementById('mapWrap').classList.remove('nautic-no-chart');t+=1800001;tick();assert.ok(sky.hidden);
}finally{dom.window.close();}
console.log('PASS actual weather sky, switch in 37, no demo or particles, persistence and reversible imperial units');

(async()=>{
 const dom=new JSDOM('<div id="mapWrap"></div>',{pretendToBeVisual:true,runScripts:'outside-only',url:'https://nautic.test/'});
 try{
  const w=dom.window;let t=Date.now(),tick,position={lat:47.2,lon:-1.55,manual:false,moving:false},calls=[];
  w.Date.now=()=>t;w.nauticEvery=fn=>{tick=fn;};w.nauticWeatherMapPitch=()=>70;w.nauticWeatherMapLocation=()=>position;
  w.nauticWeatherSkyReading=()=>({code:0,day:true,at:t,location:{lat:47.2,lon:-1.55}});
  w.fetch=(url,options)=>new Promise(resolve=>calls.push({url,signal:options.signal,resolve}));
  w.eval(fs.readFileSync('app/src/main/assets/nautic-weather-sky.js','utf8'));
  const sky=w.document.getElementById('nauticWeatherSky'),advance=ms=>{t+=ms;tick();};
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  const result=code=>({ok:true,json:async()=>({current:{weather_code:code,is_day:0},hourly:{time:[Math.floor(t/1000)+1800],weather_code:[63]}})});
  assert.equal(sky.dataset.weather,'clear');advance(10000);assert.equal(calls.length,0);
  const wrap=w.document.getElementById('mapWrap'),plot=w.document.createElement('div');plot.className='sondeur-plot';plot.innerHTML='<div class="sondeur-picture"></div><div class="sondeur-bars"></div>';wrap.append(plot);const beforePitch=w.nauticWeatherMapPitch;w.nauticWeatherMapPitch=()=>0;wrap.classList.add('sondeur-deployed');w.dispatchEvent(new w.Event('nautic-sondeur-menu'));assert.equal(sky.parentElement,plot);assert.equal(sky.previousElementSibling.className,'sondeur-picture');assert.equal(sky.nextElementSibling.className,'sondeur-bars');assert.equal(sky.hidden,false);wrap.classList.remove('sondeur-deployed');w.dispatchEvent(new w.Event('nautic-sondeur-menu'));assert.equal(sky.parentElement,wrap);assert.equal(sky.hidden,true,'flat map hides normal sky again');w.nauticWeatherMapPitch=beforePitch;tick();

  position={...position,manual:true,lon:-1.56};tick();assert.equal(sky.dataset.source,'gps');assert.equal(calls.length,0);
  position={...position,lon:2.35,moving:true};advance(10000);assert.equal(calls.length,0);assert.ok(sky.hidden);
  position.moving=false;tick();advance(2400);assert.equal(calls.length,0);advance(200);assert.equal(calls.length,1);assert.match(calls[0].url,/longitude=2.350/);
  calls[0].resolve(result(95));await flush();assert.equal(sky.dataset.weather,'storm');assert.equal(sky.dataset.source,'map');assert.equal(sky.dataset.night,'true');
  w.dispatchEvent(new w.CustomEvent('nautic-weather-updated',{detail:{code:2,day:true,at:t,location:{lat:47.2,lon:-1.55}}}));assert.equal(sky.dataset.weather,'storm','GPS update cannot overwrite explored weather');
  position={...position,manual:false};w.dispatchEvent(new w.Event('nauticmapfollow'));assert.equal(sky.dataset.weather,'partly');
  position={...position,manual:true};tick();assert.equal(sky.dataset.weather,'storm');assert.equal(calls.length,1,'return to cached local weather');
  position={...position,lon:4.8};advance(10000);advance(2600);assert.equal(calls.length,2);
  position={...position,manual:false};w.dispatchEvent(new w.Event('nauticmapfollow'));assert.ok(calls[1].signal.aborted);calls[1].resolve(result(73));await flush();assert.equal(sky.dataset.weather,'partly','late result must never alter GPS sky');
  w.nauticSetWeatherSkyEnabled(false);position={...position,manual:true,lon:5.8};advance(10000);advance(3000);assert.equal(calls.length,2);assert.ok(sky.hidden);
  w.nauticSetWeatherSkyEnabled(true);advance(3000);assert.equal(calls.length,3);calls[2].resolve({ok:false});await flush();advance(15000);assert.equal(calls.length,3,'failure backoff');assert.ok(sky.hidden);
  console.log('PASS independently cached local weather, debounce, GPS recenter, cancellation and disabled mode');
 }finally{dom.window.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

// The actual rendered forecast must be wholly translated, including nested SVG
// tooltips and dynamic phrases split by HTML. Test instant language switching.
{
 const dom=new JSDOM('<div id="mapWrap"><div id="compass"></div></div><dialog id="nauticWeatherPopup" open><div id="localWeatherForecast" data-no-i18n></div></dialog>',{runScripts:'outside-only',url:'https://nautic.test/'});
 try{
  const w=dom.window,d=w.document;const app=fs.readFileSync('app/src/main/assets/app.js','utf8');
  for(const f of ['nautic-units.js','nautic-object-numbers.js','nautic-ui-language.js'])w.eval(fs.readFileSync('app/src/main/assets/'+f,'utf8'));
  w.$=id=>d.getElementById(id);w.latest={lat:47,lon:-1};w.weatherLocation=w.latest;w.weatherAt=Date.now();w.weather={weather_code:61,temperature_2m:9,wind_speed_10m:12,wind_direction_10m:198,wind_gusts_10m:23};
  w.weatherForecast={time:[Math.floor(Date.now()/1000)+3600],wind_speed_10m:[12],wind_gusts_10m:[41],precipitation:[7.2]};
  w.weatherIcon=()=> '🌧️';w.displayUnits=()=>w.NauticUnits;
  w.eval(app.slice(app.indexOf('function weatherRows('),app.indexOf('function renderWeatherGustLine()'))+app.slice(app.indexOf('function weatherUiText('),app.indexOf('function speedDialog()'))+';window.renderForecast=renderWeatherForecast;');
  w.localStorage.setItem('nautic-compass-degrees','false');
  w.eval(app.slice(app.indexOf('let lastCompassBearing='),app.indexOf('function mapViewAtGps()')));
  const box=w.$('localWeatherForecast'),north=w.$('compass'),rose=w.$('nauticCompassRose');
  assert.equal(rose.dataset.degrees,'true');assert.equal(rose.querySelectorAll('.rose-degree').length,12);assert.equal(rose.querySelectorAll('.rose-degree')[11].textContent,'330°');w.nauticSetCompassDegrees(false);assert.equal(rose.dataset.degrees,'true');
  assert.equal(rose.dataset.contrast,'day');w.nauticCompassContrast('dark');assert.equal(rose.dataset.contrast,'night');w.nauticCompassContrast('fiord');assert.equal(rose.dataset.contrast,'night');w.nauticCompassContrast('liberty');assert.equal(rose.dataset.contrast,'day');
  assert.equal(rose.hidden,false);assert.equal(north.getAttribute('aria-pressed'),'true');w.nauticNorthBearing(123);const dial=rose.querySelector('.rose-turn'),readout=w.$('nauticCompassSource');assert.equal(dial.getAttribute('transform'),null,'no synthetic north without sensor');assert.equal(rose.dataset.quality,'missing');assert.equal(north.style.transform,'rotate(-123deg)');
  w.nauticDeviceHeading(JSON.stringify({status:'ok',heading:270}));assert.equal(dial.getAttribute('transform'),'rotate(-270 150 150)');assert.match(readout.textContent,/270°/);assert.equal(north.style.transform,'rotate(-123deg)','chart arrow remains independent of phone heading');
  w.nauticNorthBearing(180);assert.equal(dial.getAttribute('transform'),'rotate(-270 150 150)','map rotation must not override device heading');
  w.nauticDeviceHeading({status:'low',heading:45});assert.equal(dial.getAttribute('transform'),'rotate(-45 150 150)');assert.match(readout.textContent,/≈ 45°.*Précision faible/);assert.equal(rose.dataset.quality,'low');
  w.nauticDeviceHeading({status:'disturbed',heading:81});assert.equal(dial.getAttribute('transform'),'rotate(-81 150 150)');assert.match(readout.textContent,/≈ 81°.*Perturb\. magn\./);assert.match(readout.title,/Perturbation magnétique/);assert.equal(readout.dataset.quality,'disturbed');
  w.nauticDeviceHeading({status:'unreliable',heading:90});assert.equal(dial.getAttribute('transform'),'rotate(-90 150 150)');assert.match(readout.textContent,/non fiable/);
  w.nauticDeviceHeading({status:'unreliable',heading:null});assert.equal(dial.getAttribute('transform'),null);assert.equal(rose.dataset.quality,'missing');assert.match(readout.textContent,/non fiable/);
  w.nauticDeviceHeading({status:'unavailable',heading:null});assert.match(readout.textContent,/indisponible/);assert.equal(dial.getAttribute('transform'),null);
  assert.equal(w.nauticGpsCompassCourse,undefined,'GPS course cannot drive phone compass');
  const calibration=d.createElement('div');d.body.append(calibration);w.modal=(title,body)=>{calibration.dataset.title=title;calibration.innerHTML=body;};readout.click();assert.equal(calibration.dataset.title,'Étalonner la boussole');assert.match(calibration.textContent,/huit lentement/);assert.match(calibration.textContent,/indisponible/);
  w.nauticDeviceHeading({status:'low',heading:10});assert.equal(w.$('nauticCompassCalibrationStatus').dataset.quality,'low');assert.match(w.$('nauticCompassCalibrationStatus').textContent,/Précision faible/);
  // Capture the real timeout callback without waiting four seconds.
  const realTimeout=w.setTimeout;let expiry;w.setTimeout=(fn,ms)=>{assert.equal(ms,4000);expiry=fn;return 0;};w.nauticDeviceHeading({status:'ok',heading:25,trueNorth:true});w.setTimeout=realTimeout;
  assert.equal(dial.getAttribute('transform'),'rotate(-25 150 150)');assert.match(readout.textContent,/N géogr\./);assert.match(readout.title,/Nord géographique/);assert.equal(w.$('nauticCompassCalibrationStatus').dataset.quality,'ok');assert.match(w.$('nauticCompassCalibrationStatus').textContent,/signalée par Android/);
  expiry();assert.equal(dial.getAttribute('transform'),null);assert.equal(rose.dataset.quality,'missing');assert.match(readout.textContent,/sans réponse/);assert.equal(w.$('nauticCompassCalibrationStatus').dataset.quality,'missing');
  w.nauticNorthBearing(350);assert.equal(dial.getAttribute('transform'),null,'no frozen or chart-sourced dial');assert.equal(north.style.transform,'rotate(-350deg)');calibration.remove();
  north.click();assert.ok(rose.hidden);assert.ok(w.$('nauticCompassSource').hidden);assert.equal(w.localStorage.getItem('nautic-compass-rose'),'false');north.click();assert.ok(!rose.hidden);assert.ok(!w.$('nauticCompassSource').hidden);
  for(const [lang,required,absent] of [
   ['nl',['Regen','Wind 12 km/h, uit 198°','windstoten 23 km/h','neerslag over de periode','Bron Open-Meteo','Lokale tijd van het apparaat.'],['Pluie','précipitations','provenance','actualisé']],
   ['en',['Rain','Wind 7 mph, from 198°','gusts 14 mph','precipitation over the period','Local device time.'],['Pluie','précipitations','provenance','actualisé']],
   ['fr',['Pluie','Vent 12 km/h, provenance 198°','rafales 23 km/h','précipitations sur la période','Heures locales de l’appareil.'],['Regen','Windstoten']]]){
   w.NauticCatalog.setLanguage(lang);w.renderForecast();
   for(const phrase of required)assert.ok(box.textContent.includes(phrase),lang+': '+phrase+' '+box.textContent);
   for(const phrase of absent)assert.ok(!box.textContent.includes(phrase),lang+': unexpected '+phrase);
   assert.equal(rose.querySelector('[data-rose-cardinal="3"]').textContent,lang==='fr'?'O':'W');
   assert.equal(rose.querySelector('.rose-turn').getAttribute('transform'),null);
  }
  for(const lang of ['en','nl','it','es','de']){
   w.NauticCatalog.setLanguage(lang);w.nauticDeviceHeading({status:'disturbed',heading:81,trueNorth:true});
   assert.ok(!readout.textContent.includes('N géogr.')||['it','es','de'].includes(lang));
   assert.ok(!readout.textContent.includes('Perturb. magn.'));
   assert.ok(readout.textContent.includes('81°'));
  }
  w.NauticCatalog.setLanguage('fr');
  // Legacy false scale preference is ignored. Never show a misleading
  // scale when there is no chart or projected distance is unavailable.
  w.localStorage.setItem('nautic-map-scale','false');
  w.nauticScaleDistance=()=>105;w.nauticEvery=()=>{};
  w.eval(fs.readFileSync('app/src/main/assets/nautic-map-extras.js','utf8'));
  const scale=w.$('nauticMapScale');assert.equal(scale.hidden,false);assert.equal(scale.textContent,'100 m');
  w.$('mapWrap').classList.add('nautic-no-chart');w.nauticUpdateMapScale();assert.equal(scale.hidden,true);
  w.$('mapWrap').classList.remove('nautic-no-chart');w.nauticUpdateMapScale();assert.equal(scale.hidden,false);
  w.nauticScaleDistance=()=>NaN;w.nauticUpdateMapScale();assert.equal(scale.hidden,true);
  const layoutCss=fs.readFileSync('app/src/main/assets/nautic-dashboard.css','utf8');
  assert.match(layoutCss,/#mapWrap #nauticCompassRose\{[^}]*pointer-events:none/);
  assert.match(layoutCss,/#mapWrap #nauticCompassRose\{[^}]*--nautic-readout-height/);
  const toolbar=fs.readFileSync('app/src/main/assets/nautic-map-toolbar.js','utf8');assert.match(toolbar,/\['nauticCompassSource','bakerySearchStatus'/);assert.match(toolbar,/ResizeObserver\(readoutHeight\)\.observe\(readouts\)/);
  console.log('PASS full FR/EN/NL weather forecast, units, live large compass, language and toggle');
 }finally{dom.window.close();}
}
