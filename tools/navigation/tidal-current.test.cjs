const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom'),C=require('../../app/src/main/assets/nautic-current-core.js');
const dom=new JSDOM('',{url:'https://nautic.test'});
const time=Date.parse('2026-12-16T20:20:00Z');
const row=(day,type,coef,ref,nantes)=>`${day!==null?`<td>${day}</td>`:''}<td>${type}</td><td>${coef}</td><td>${ref}</td><td>2m</td>${'<td>08h00</td><td>2m</td>'.repeat(3)}<td>${nantes}</td><td>1m</td>`;
const input='<table><tr><th>Saint-Nazaire</th><th>Cordemais</th><th>Nantes</th></tr>'+[
 row('Mercredi 16 décembre 2026','BM','','03h09','04h52'),row(null,'PM','49','08h45','09h33'),row(null,'BM','','15h36','17h16'),row(null,'PM','47','21h05','21h49'),row('Jeudi 17 décembre 2026','BM','','04h01','05h38'),row(null,'PM','45','09h49','10h25'),row(null,'BM','','16h29','18h05'),row(null,'PM','44','22h23','22h50')].map(x=>'<tr>'+x+'</tr>').join('')+'</table>';
const tides=C.fromHtml(input,dom.window.DOMParser);assert.equal(tides.length,8);assert.equal(tides[0].time,Date.parse('2026-12-16T03:52:00Z'));assert.equal(tides[3].time,Date.parse('2026-12-16T20:49:00Z'));
assert.equal(C.nextPublishedTide(tides,time).time,tides[3].time);assert.equal(C.nextPublishedTide(tides,time+72*3600000),null);
const noCoefficient=C.fromHtml(input.replace('>47<','><'),dom.window.DOMParser);assert.equal(noCoefficient.length,8);assert.equal(noCoefficient[3].coef,null,'published height times survive missing coefficient');
const midnight=C.fromHtml(input.replace('22h23','23h58').replace('22h50','00h21'),dom.window.DOMParser);assert.equal(midnight.at(-1).time,Date.parse('2026-12-17T23:21:00Z'));
const obs=C.flows({data:Array.from({length:300},(_,i)=>({date_obs:new Date(time-i*600000).toISOString(),grandeur_hydro:'Q',code_station:'M530001010',resultat_obs:320000}))});assert.equal(obs.length,300);assert.equal(obs.at(-1).q,320);assert.equal(C.flowAt(obs,time-14*3600000),320);assert.equal(C.flowAt(obs,time+7200000),null);
const windows=C.tidalWindows(tides,time);assert.equal(windows.active,'rising');assert.deepEqual(windows.rising,{start:tides[2].time,end:tides[3].time});assert.deepEqual(windows.falling,{start:tides[3].time,end:tides[4].time});assert.equal(C.tidalWindows(tides,time+72*3600000),null);
assert.equal(C.correction(44,300),null);assert.equal(C.tidalPhase(tides,time).rising,true,'published tides remain usable independently of the current model');assert.equal(C.tidalPhase(tides,time+72*3600000),null);assert.equal(C.correction(60,3000),null);assert.equal(C.correction(60,null),null);assert.deepEqual(C.correction(70,200),[15,30,2.2,20,30,2]);assert.equal(C.tidalCorrection('BM',500),11);
const events=C.reversals(tides,obs),state=C.forecast(events,time);assert.equal(state.direction,'flot');assert.ok(state.next.time>time);assert.equal(state.next.direction,'jusant');assert.ok(state.nextSame.time>state.next.time);assert.equal(C.forecast(events,state.next.lo+1000).uncertain,true);assert.equal(C.forecast(events,time+72*3600000),null);
// The colour changes over the documented uncertainty window, not water level.
const H=3600000, M=60000, turns=[{type:'BM',direction:'flot',lo:time-6*H,hi:time-6*H,time:time-6*H},{type:'PM',direction:'jusant',lo:time-10*M,hi:time+10*M,time},{type:'BM',direction:'flot',lo:time+6*H,hi:time+6*H,time:time+6*H}];
const tone=t=>C.currentTones(C.forecast(turns,t),t);
assert.equal(tone(time-60*M).rising,.86);assert.equal(tone(time-60*M).falling,.28);
assert.ok(tone(time-15*M).rising<.86);
assert.equal(tone(time).rising,tone(time).falling);assert.equal(tone(time).mode,'turning');
assert.ok(tone(time+5*M).falling>tone(time+5*M).rising);
assert.equal(tone(time+11*M).falling,.86);assert.equal(tone(time+11*M).rising,.28);
assert.equal(C.currentTones(null,time).rising,C.currentTones(null,time).falling);
assert.equal(C.forecast(turns,time+5*M).transition,turns[1]);
const bubble=t=>C.currentBubble(C.forecast(turns,t),t);
assert.equal(bubble(time-3*H).center,13);assert.equal(bubble(time).center,45);assert.equal(bubble(time+3*H).center,77);
assert.ok(bubble(time-3*H).opacity>bubble(time).opacity);assert.equal(C.currentBubble(null,time).opacity,0);
const outgoing=C.cometStyle(bubble(time-3*H)),returning=C.cometStyle(bubble(time-60*M)),turning=C.cometStyle(bubble(time)),incoming=C.cometStyle(bubble(time+3*H));
assert.ok(outgoing.x2<outgoing.x1&&returning.x2<returning.x1&&incoming.x2>incoming.x1,'comet head stays in the active direction until reversal');
assert.ok(outgoing.stops[4]>outgoing.stops[2],'red head is stronger than its tail');
assert.ok(turning.blueOpacity>outgoing.blueOpacity&&turning.redOpacity<outgoing.redOpacity&&turning.redBlur>outgoing.redBlur);
assert.equal(outgoing.redBlur,0);
for(const c of [outgoing,returning,turning,incoming])assert.ok(Math.abs(Math.abs(c.x2-c.x1)-64)<1e-9,'fixed comet width');
assert.equal(C.cometStyle(C.currentBubble(null,time)).redOpacity,0);

const phaseOnly=C.tidalPhase(tides,time),tideClock=C.tideBubble(phaseOnly,time);assert.equal(tideClock.mode,'tide');assert.ok(tideClock.opacity>0);assert.equal(C.tideBubble(null,time).opacity,0);
// Water checks use real polygon geometry rather than visual palette/opacity.
const waterGeometry={type:'Polygon',coordinates:[[[0,0],[20,0],[20,20],[0,20],[0,0]],[[7,7],[13,7],[13,13],[7,13],[7,7]]]};
const waterIndex=C.waterIndex([waterGeometry]);assert.equal(waterIndex.contains({lon:2,lat:3}),true);assert.equal(waterIndex.contains({lon:10,lat:10}),false,'island is land');assert.equal(waterIndex.contains({lon:21,lat:3}),false);
const axis={q:{x:100,y:100},ux:1,uy:0,width:68},waterChannel=pts=>pts.every(([x,y])=>x>5&&x<195&&y>=111&&y<=125);
const fitted=C.placeArrow([axis],waterChannel,()=>true);assert.ok(fitted,'dry centreline can find the nearby water channel');assert.ok(fitted.q.y>110);assert.ok(fitted.scale<68/90,'arrow shrinks to fit a narrow channel');
assert.equal(C.placeArrow([axis],pts=>pts.length===1,()=>true),null,'centre alone does not confirm the entire arrow');
assert.equal(C.placeArrow([axis],()=>null,()=>true),null,'no water geometry: remain hidden');
const nantes={lat:47.204,lon:-1.563},loire={a:{lat:47.204,lon:-1.54},b:{lat:47.204,lon:-1.58},waterway:'La Loire',waterwayKind:'river'};assert.equal(C.context(nantes,[loire]).kind,'nantes');assert.ok(C.context(nantes,[loire]).anchor);const inland={lat:47.222,lon:-1.563};assert.equal(C.context(inland,[loire]).anchor.lat,loire.a.lat,'snap a land position to the Loire, not to the GPS itself');assert.equal(C.context(nantes,[]).kind,'nantes');assert.equal(C.context({lat:48.86,lon:2.35},[]),null);
const seine={a:{lat:49.432,lon:.1},b:{lat:49.432,lon:.2},waterway:'Seine',waterwayKind:'river'};assert.equal(C.context({lat:49.433,lon:.15},[seine]).kind,'tidal');assert.equal(C.context({lat:49.433,lon:.15},[{...seine,tidal:false}]),null);assert.equal(C.context({lat:49.433,lon:.15},[{...seine,waterway:'Unknown',tidal:true}]).kind,'tidal');
assert.equal(C.countdown(time+84*60000,time),'1 h 25');
const ui=new JSDOM('<div id="mapWrap"><div id="mapGps">GPS</div></div>',{url:'https://nautic.test',runScripts:'outside-only',pretendToBeVisual:true});const w=ui.window;w.nauticEvery=()=>{};let calls=0;w.NauticAndroid={tidalCurrentNantes:(i,t)=>{calls++;assert.ok(t);}};w.Date.now=()=>time;w.nauticMapPOIProject=p=>({x:200+(p.lon-nantes.lon)*5000,y:200+(p.lat-loire.a.lat)*5000});w.nauticAISNetwork=()=>({local:{edges:[loire]}});w.nauticMapTidalWaterAt=()=>true;w.HTMLElement.prototype.getBoundingClientRect=function(){if(this.id==='mapWrap')return{x:0,y:0,left:0,top:0,right:400,bottom:400,width:400,height:400};if(this.id==='mapGps')return{left:8,right:68,top:345,bottom:363,width:60,height:18};return {left:8,right:208,top:300,bottom:320,width:200,height:20}};
for(const f of ['nautic-current-core.js','nautic-current.js'])w.eval(fs.readFileSync('app/src/main/assets/'+f,'utf8'));w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{...nantes,t:time,acc:8}}));assert.equal(calls,1);const chip=w.document.querySelector('#nauticTidalStatus');assert.equal(chip.hidden,true,'no valid tide data: hide label');assert.equal(w.document.querySelector('#nauticTidalArrows').hidden,true,'no valid tide data: hide arrow');assert.equal(w.getComputedStyle(chip).pointerEvents,'auto');w.nauticTidalCurrentResult(JSON.stringify({request:1,html:input,flow:{data:obs.map(x=>({date_obs:new Date(x.t).toISOString(),grandeur_hydro:'Q',code_station:'M530001010',resultat_obs:x.q*1000}))}}));assert.match(chip.textContent,/Flot dans/);assert.match(chip.textContent,/Jusant dans/);assert.match(chip.textContent,/estim\./);assert.equal(w.document.querySelector('#nauticTidalArrows').dataset.current,'established');assert.ok(Number(w.document.querySelector('#tidalBubble').getAttribute('opacity'))>0);let selectedCurrent;w.nauticFocusMapPoint=p=>{selectedCurrent=p;};chip.click();assert.ok(Number.isFinite(selectedCurrent.bearing),'established current supplies a true geographical orientation');w.nauticMapFreePan=true;w.dispatchEvent(new w.Event('nauticmapidle'));assert.equal(chip.hidden,false,'GPS reference tide remains visible in free pan');
w.nauticTidalCurrentResult(JSON.stringify({request:1,html:input.replace('49','40').replace('47','40'),flow:{data:[]}}));assert.match(chip.textContent,/PM 21:49/);assert.doesNotMatch(chip.textContent,/Flot|Jusant|Courant/,'no empty or invented current countdown when coefficients leave the model range');assert.match(chip.textContent,/Marée : flux/);
const arrows=w.document.querySelector('#nauticTidalArrows'),gradient=arrows.querySelector('#tidalBubbleGradient');
w.nauticStartupChartHidden=true;w.dispatchEvent(new w.Event('nauticmapidle'));assert.equal(arrows.hidden,true,'no flow arrow above logo');assert.equal(chip.hidden,true);w.nauticStartupChartHidden=false;w.dispatchEvent(new w.Event('nauticstartupmap'));assert.equal(arrows.hidden,false,'recalculate valid placement after chart is ready');
assert.equal(arrows.dataset.current,'unknown');assert.ok(Number(arrows.querySelector('#tidalBubble').getAttribute('opacity'))>0,'published tide hours alone animate the bubble');assert.equal(arrows.dataset.clock,'tide');assert.equal(arrows.hidden,false,'tide arrows do not require a calculated current');
assert.ok(Math.abs(Math.abs(Number(gradient.getAttribute('x2'))-Number(gradient.getAttribute('x1')))-64)<1e-9,'fixed gradient width');
assert.equal(arrows.querySelectorAll('text').length,0,'times belong only in the label');assert.equal(arrows.querySelector('.nautic-tidal-arrow-status').textContent,'Flux');assert.equal(arrows.style.transform,'','the status is horizontal independently of the rotated SVG');
assert.equal(arrows.style.top,'185px','anchor is on projected river centreline');
let focusedTide;w.nauticFocusMapPoint=p=>{focusedTide=p;return true;};chip.click();assert.ok(focusedTide);assert.equal(focusedTide.lat,loire.a.lat);assert.ok(focusedTide.lon<=loire.a.lon&&focusedTide.lon>=loire.b.lon);
assert.equal(w.getComputedStyle(arrows).pointerEvents,'auto');assert.equal(focusedTide.bearing,undefined,'water-level clock never supplies a navigation bearing');focusedTide=null;arrows.click();assert.ok(focusedTide,'the arrow is directly selectable');
w.Date.now=()=>time+6000;w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{...inland,t:time+6000,acc:186}}));assert.equal(arrows.hidden,false,'land GPS can show the arrow on a visible river');assert.equal(arrows.style.top,'185px');
// Missing Overpass geometry: use the actual bundled fairway rather than hiding.
const fairway={tags:{waterway:'fairway',name:'Loire'},geometry:[loire.a,loire.b]};
assert.equal(C.referenceFairways([fairway]).length,1);assert.equal(C.referenceFairways([fairway])[0].directionKnown,false);
w.nauticAISNetwork=()=>({elements:[fairway],local:{edges:[]}});
w.Date.now=()=>time+12000;w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{...nantes,t:time+12000,acc:8}}));
assert.equal(arrows.hidden,false);assert.equal(arrows.dataset.placement,'river');assert.equal(arrows.dataset.current,'unknown');
w.nauticMapPOIProject=()=>({x:-500,y:-500});w.dispatchEvent(new w.Event('nauticmapidle'));
assert.equal(arrows.hidden,true);assert.equal(chip.hidden,true);assert.ok(!chip.contains(arrows));
w.nauticMapPOIProject=p=>({x:200+(p.lon-nantes.lon)*5000,y:200+(p.lat-loire.a.lat)*5000});w.dispatchEvent(new w.Event('nauticmapidle'));
assert.equal(arrows.dataset.placement,'river');assert.equal(arrows.parentElement,w.document.querySelector('#mapWrap'));
w.nauticMapTidalWaterAt=points=>points.length===1;w.dispatchEvent(new w.Event('nauticmapidle'));assert.equal(arrows.hidden,true,'centre alone does not establish a water-only footprint');assert.equal(chip.hidden,false,'published hours do not depend on fitting the arrow');assert.match(chip.textContent,/PM 21:49/);
w.nauticMapTidalWaterAt=()=>true;w.dispatchEvent(new w.Event('nauticmapidle'));assert.equal(arrows.hidden,false);
// In free pan the reference follows the displayed river, not the GPS.
w.nauticMapTidalView=()=>({lat:48.86,lon:2.35});w.dispatchEvent(new w.Event('nautictidalviewport'));assert.equal(arrows.hidden,true,'do not carry Nantes predictions to another region');
w.nauticMapTidalView=()=>nantes;w.dispatchEvent(new w.Event('nautictidalviewport'));assert.equal(arrows.hidden,false,'the visible Nantes chart restores the arrow');
w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{lat:48.86,lon:2.35,t:time+12000,acc:8}}));
w.dispatchEvent(new w.Event('nautictidalviewport'));assert.equal(arrows.hidden,false,'free pan does not depend on the boat position');

// The welcome tide bar is GPS-local, independent of the chart's position.
const welcome=w.document.createElement('div');welcome.id='nauticWelcomeTide';welcome.hidden=true;welcome.innerHTML='<div class="nautic-welcome-tide-track"><span class="nautic-welcome-tide-bubble"></span><span class="nautic-welcome-tide-label"></span></div>';w.document.querySelector('#mapWrap').append(welcome);
w.nauticStartupChartHidden=true;w.nauticMapTidalView=()=>nantes;w.dispatchEvent(new w.Event('nauticwelcomeopen'));assert.equal(welcome.hidden,true,'distant GPS must not use a tide from the map viewport');
w.nauticMapTidalView=()=>({lat:-40,lon:150});w.dispatchEvent(new w.CustomEvent('nauticgpsfix',{detail:{...nantes,t:time+12000,acc:8}}));
assert.equal(welcome.hidden,false);assert.equal(welcome.dataset.clock,'tide');assert.match(welcome.textContent,/Marée : flux/);assert.equal(arrows.hidden,true);assert.equal(welcome.querySelector('svg'),null);assert.equal(calls,1,'welcome reuses the same coast data');
w.nauticStartupChartHidden=false;w.nauticMapTidalView=()=>nantes;w.dispatchEvent(new w.Event('nauticstartupmap'));assert.equal(welcome.hidden,true);
let cameraMoving=true;w.nauticTidalCameraMoving=()=>cameraMoving;w.dispatchEvent(new w.Event('nautictidalmapstart'));assert.equal(arrows.hidden,true,'hide before programmatic map movement');w.dispatchEvent(new w.Event('nautictidalviewport'));assert.equal(arrows.hidden,true,'do not redraw during inertia or zoom');cameraMoving=false;w.dispatchEvent(new w.Event('nautictidalmapend'));assert.equal(arrows.hidden,false,'reappear only after camera settles');
w.nauticTidalForeground('false');assert.equal(chip.hidden,true);assert.equal(w.document.querySelector('#nauticTidalArrows').hidden,true);ui.window.close();dom.window.close();
console.log('PASS tidal source parsing, local time and midnight, flow delay, range checks, uncertain inversion, estuary inference, passive display');
