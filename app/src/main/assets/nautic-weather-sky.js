/* Photographic sky driven only by the actual weather forecast. */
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
 const api={condition};if(typeof module!=='undefined'){module.exports=api;return;}
 const doc=root.document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 const key='nautic-weather-sky-enabled';
 let enabled=true;try{enabled=root.localStorage.getItem(key)!=='false';}catch(_){}
 const sky=doc.createElement('div');sky.id='nauticWeatherSky';sky.hidden=true;sky.setAttribute('aria-hidden','true');
 sky.innerHTML='<i class="sky-picture"></i><i class="sky-next"></i><i class="sky-sun"></i><i class="sky-stars"></i>';wrap.append(sky);
 let reading=root.nauticWeatherSkyReading?.()||null;
 const attr=(name,value)=>{if(sky.dataset[name]!==value)sky.dataset[name]=value;};
 function render(){
  const pitch=root.nauticWeatherMapPitch?.(),inclined=Number.isFinite(pitch)&&pitch>=45&&!wrap.classList.contains('nautic-no-chart');
  const c=condition(reading?.code),fresh=Number.isFinite(reading?.at)&&Date.now()-reading.at<=1800000&&Date.now()-reading.at>=0;
  const hidden=!enabled||!inclined||!c||!fresh;if(sky.hidden!==hidden)sky.hidden=hidden;
  if(hidden)return;
  attr('weather',c);attr('trend',condition(reading.next)||c);attr('night',reading.day===false?'true':'false');
 }
 root.nauticWeatherSkyEnabled=()=>enabled;
 root.nauticSetWeatherSkyEnabled=value=>{enabled=value===true;try{root.localStorage.setItem(key,String(enabled));}catch(_){}render();};
 root.addEventListener('nautic-weather-updated',e=>{reading=e.detail||null;render();});
 for(const type of ['nauticmapidle','nauticaisready','resize','nautic-language-change'])root.addEventListener(type,render);
 render();(root.nauticEvery||root.setInterval)(render,1000,true);
})(globalThis);
