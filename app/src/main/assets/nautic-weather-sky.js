/* Decorative sky from the existing GPS weather reading; no extra requests. */
(function(root){
 const condition=code=>!Number.isFinite(code)?null:code===0?'clear':code<=2?'partly':code===3?'cloudy':code<=48?'fog':code<=67?'rain':code<=77?'snow':code<=82?'rain':code<=86?'snow':'storm';
 const api={condition};if(typeof module!=='undefined'){module.exports=api;return;}
 const doc=root.document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 const sky=doc.createElement('div');sky.id='nauticWeatherSky';sky.hidden=true;sky.setAttribute('aria-hidden','true');sky.innerHTML='<i class="sky-sun"></i><i class="sky-cloud sky-cloud-one"></i><i class="sky-cloud sky-cloud-two"></i><i class="sky-cloud sky-cloud-three"></i><i class="sky-precipitation"></i>';wrap.append(sky);
 let reading=root.nauticWeatherSkyReading?.()||null;
 function render(){
  const c=condition(reading?.code),pitch=root.nauticWeatherMapPitch?.();
  const visible=!!c&&Number.isFinite(pitch)&&pitch>=45&&!wrap.classList.contains('nautic-no-chart')&&Date.now()-reading.at<=1800000;
  sky.hidden=!visible;if(!visible)return;
  sky.dataset.weather=c;sky.dataset.trend=condition(reading.next)||c;sky.dataset.night=reading.day===false?'true':'false';
 }
 root.addEventListener('nautic-weather-updated',e=>{reading=e.detail||null;render();});
 for(const type of ['nauticmapidle','nauticaisready','resize','nautic-language-change'])root.addEventListener(type,render);
 render();
 (root.nauticEvery||root.setInterval)(render,1000,true);
})(globalThis);
