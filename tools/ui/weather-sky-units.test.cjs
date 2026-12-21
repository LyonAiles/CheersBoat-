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
assert.equal(S.condition(0),'clear');assert.equal(S.condition(2),'partly');assert.equal(S.condition(61),'rain');assert.equal(S.condition(73),'snow');assert.equal(S.condition(95),'storm');assert.equal(S.condition(undefined),null);
const dom=new JSDOM('<div id="mapWrap"></div>',{runScripts:'outside-only'});
try{
 const w=dom.window,d=w.document;let pitch=70,t=Date.now(),tick;w.nauticWeatherMapPitch=()=>pitch;w.Date.now=()=>t;w.nauticEvery=fn=>{tick=fn;};
 for(const f of ['nautic-units.js','nautic-object-numbers.js','nautic-ui-language.js','nautic-weather-sky.js'])w.eval(fs.readFileSync('app/src/main/assets/'+f,'utf8'));
 assert.match(w.NauticUI.translate('Vent 20 · Raf. 40 km/h · 00:01','en','weatherTime'),/Wind 12 · Gust 24.9 mph/);assert.match(w.NauticUI.translate('8°C','en','weatherLabel'),/46 °F/);const sky=d.getElementById('nauticWeatherSky');assert.ok(sky.hidden);
 w.dispatchEvent(new w.CustomEvent('nautic-weather-updated',{detail:{code:61,day:true,at:t}}));assert.equal(sky.hidden,false);assert.equal(sky.dataset.weather,'rain');
 pitch=0;tick();assert.ok(sky.hidden);pitch=70;tick();assert.equal(sky.hidden,false);
 w.dispatchEvent(new w.CustomEvent('nautic-weather-updated',{detail:{code:0,day:false,at:t,next:61}}));assert.equal(sky.dataset.night,'true');assert.equal(sky.dataset.trend,'rain');
 d.getElementById('mapWrap').classList.add('nautic-no-chart');tick();assert.ok(sky.hidden);d.getElementById('mapWrap').classList.remove('nautic-no-chart');t+=1800001;tick();assert.ok(sky.hidden);
}finally{dom.window.close();}
console.log('PASS weather sky only on inclined maps, freshness, night, rain and reversible imperial units');
