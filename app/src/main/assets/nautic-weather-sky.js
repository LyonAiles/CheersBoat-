/* Photographic sky driven by the existing forecast. Preview stays in RAM;
   it never replaces the weather reading used by the instruments. */
(function(root){
 const condition=code=>{
  if(!Number.isFinite(code)||code<0)return null;
  if(code===0)return 'clear';if(code===1)return 'few';if(code===2)return 'partly';if(code===3)return 'cloudy';
  if(code===45||code===48)return 'fog';if(code>=51&&code<=57)return 'drizzle';
  if(code===61||code===63)return 'rain';if(code===65)return 'heavy';
  if(code===66||code===67)return 'freezing';if(code>=71&&code<=77)return 'snow';
  if(code===80||code===81)return 'showers';if(code===82)return 'heavy';if(code===85||code===86)return 'snow';
  if(code>=95&&code<=99)return 'storm';return null;
 };
 const names={clear:'Ciel dégagé',few:'Ciel peu nuageux',partly:'Éclaircies',cloudy:'Ciel couvert',fog:'Brouillard',drizzle:'Bruine',rain:'Pluie',heavy:'Pluie forte',freezing:'Pluie verglaçante',snow:'Neige',showers:'Averses',storm:'Orages'};
 const palette=[0,1,2,3,45,51,61,65,66,80,73,95].map(code=>({code,day:true})).concat([0,2,3,61,73,95].map(code=>({code,day:false})));
 const api={condition,palette};if(typeof module!=='undefined'){module.exports=api;return;}
 const doc=root.document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 const sky=doc.createElement('div');sky.id='nauticWeatherSky';sky.hidden=true;sky.setAttribute('aria-hidden','true');
 sky.innerHTML='<i class="sky-picture"></i><i class="sky-next"></i><i class="sky-sun"></i><i class="sky-rain sky-rain-left"></i><i class="sky-rain sky-rain-right"></i><i class="sky-snow"></i><i class="sky-stars"></i>';wrap.append(sky);
 const button=doc.createElement('button');button.id='nauticWeatherSkyTest';button.type='button';button.hidden=true;button.setAttribute('data-no-i18n','');wrap.append(button);
 let reading=root.nauticWeatherSkyReading?.()||null,preview=-1,pointer=null;
 const tr=value=>root.NauticUI?.translate(value)||value;
 const attr=(name,value)=>{if(sky.dataset[name]!==value)sky.dataset[name]=value;};
 const show=(element,hidden)=>{if(element.hidden!==hidden)element.hidden=hidden;};
 function render(){
  const pitch=root.nauticWeatherMapPitch?.(),inclined=Number.isFinite(pitch)&&pitch>=45&&!wrap.classList.contains('nautic-no-chart');
  const current=preview>=0?palette[preview]:reading,c=condition(current?.code),fresh=preview>=0||(Number.isFinite(reading?.at)&&Date.now()-reading.at<=1800000&&Date.now()-reading.at>=0);
  show(sky,!inclined||!c||!fresh);show(button,!inclined);
  if(inclined){
   const label=preview<0?'☁':tr('DÉMO')+' · '+tr(names[c])+(current.day===false?' · ☾':'');
   if(button.textContent!==label)button.textContent=label;
   const title=preview<0?tr('Tester les ciels'):tr('Ciel suivant · appui long : météo réelle');if(button.title!==title){button.title=title;button.setAttribute('aria-label',title);}
   button.dataset.demo=preview>=0?'true':'false';
  }
  if(sky.hidden)return;
  attr('weather',c);attr('trend',preview>=0?c:(condition(current.next)||c));attr('night',current.day===false?'true':'false');attr('demo',preview>=0?'true':'false');
 }
 function next(){preview=preview+1>=palette.length?-1:preview+1;render();}
 function automatic(){preview=-1;render();}
 let hold=0,held=false;
 button.addEventListener('pointerdown',()=>{held=false;hold=root.setTimeout(()=>{hold=0;held=true;automatic();},650);});
 for(const type of ['pointerup','pointercancel','pointerleave'])button.addEventListener(type,()=>{root.clearTimeout(hold);hold=0;});
 button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(held){held=false;return;}next();});
 button.addEventListener('contextmenu',e=>{e.preventDefault();automatic();});
 // Tap the upper photographed part, not the fading map below it. Never take
 // a drag, pinch, marker, control, or destination-selection click.
 const base=e=>e.target?.matches?.('#nauticVectorMap,.maplibregl-canvas,.maplibregl-canvas-container');
 const inSky=e=>{const r=sky.getBoundingClientRect();return !sky.hidden&&r.height>0&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.top+r.height*.46;};
 wrap.addEventListener('pointerdown',e=>{pointer=(e.isPrimary!==false&&base(e)&&inSky(e)&&!wrap.classList.contains('nautic-select-destination'))?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;},true);
 wrap.addEventListener('pointermove',e=>{if(pointer&&(pointer.id!==e.pointerId||Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>8))pointer=null;},true);
 wrap.addEventListener('pointercancel',()=>{pointer=null;},true);
 wrap.addEventListener('click',e=>{const tapped=pointer&&base(e)&&inSky(e)&&!wrap.classList.contains('nautic-select-destination')&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)<=8;pointer=null;if(tapped){e.preventDefault();e.stopPropagation();next();}},true);
 root.addEventListener('nautic-weather-updated',e=>{reading=e.detail||null;render();});
 for(const type of ['nauticmapidle','nauticaisready','resize','nautic-language-change'])root.addEventListener(type,render);
 render();(root.nauticEvery||root.setInterval)(render,1000,true);
})(globalThis);
