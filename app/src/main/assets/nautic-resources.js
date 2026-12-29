/* Lightweight UI pressure estimate, not whole-device CPU, GPU or battery telemetry. */
(function(root){
 function assess(busy,lag,span){const total=Object.values(busy).reduce((a,b)=>a+b,0),rank=Object.entries(busy).filter(([,ms])=>ms>=20).sort((a,b)=>b[1]-a[1]);return {load:Math.min(100,Math.max(total/Math.max(1,span)*100,lag/2)),names:rank.filter(([,ms])=>ms>=total*.2).slice(0,2).map(([name])=>name)};}
 if(typeof module!=='undefined'){module.exports={assess};return;}
 const brand=document.querySelector('header .brand');if(!brand)return;
 const group=document.createElement('span'),bar=document.createElement('span'),fill=document.createElement('span'),message=document.createElement('small');
 group.className='nautic-resource-monitor';bar.id='resourceLoad';bar.className='nautic-resource-bar';bar.setAttribute('role','meter');bar.setAttribute('aria-label','Charge estimée de l’affichage');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-valuenow','0');bar.title='Réactivité et temps de calcul de l’interface. Estimation, hors CPU système, GPU et batterie.';fill.className='nautic-resource-fill';bar.append(fill);message.id='resourceWarning';message.className='nautic-resource-warning';const legend=document.createElement('small');legend.className='nautic-resource-help';legend.textContent='Interface : vert fluide · jaune moyen · rouge chargé';group.append(bar,message,legend);brand.append(group);
 const label=(load,warning)=>{const lang=root.NauticCatalog?.language()||'fr';if(warning){if(lang==='it')return warning.replace('charge élevée','carico elevato').replace('Ralentissement général','Rallentamento generale');if(lang==='en')return warning.replace('charge élevée','high load').replace('Ralentissement général','General slowdown');if(lang==='nl')return warning.replace('charge élevée','hoge belasting').replace('Ralentissement général','Algemene vertraging');return warning;}return (lang==='it'?(load>=40?'Carico medio':'Interfaccia fluida'):lang==='en'?(load>=40?'Moderate load':'Smooth'):lang==='nl'?(load>=40?'Matige belasting':'Soepel'):(load>=40?'Charge moyenne':'Interface fluide'));};
 let busy={},stack=[],lags=[],last=performance.now(),due=last+250,hot=0,cool=0,warning='',smoothed=0;
 function reset(){busy={};lags=[];last=performance.now();due=last+250;hot=0;cool=0;warning='';smoothed=0;message.textContent=label(0,'');bar.setAttribute('aria-valuenow','0');fill.style.width='3%';fill.style.background='#55c98d';}
 root.nauticResources={measure(name,fn){const frame={start:performance.now(),child:0};stack.push(frame);try{return fn();}finally{const elapsed=performance.now()-frame.start;stack.pop();if(stack.length)stack[stack.length-1].child+=elapsed;if(!document.hidden)busy[name]=(busy[name]||0)+Math.max(0,elapsed-frame.child);}}};
 setInterval(()=>{
  const now=performance.now();if(document.hidden){reset();return;}lags.push(Math.max(0,now-due));due=now+250;if(now-last<2000)return;
  const sorted=lags.sort((a,b)=>a-b),lag=sorted[Math.ceil((sorted.length-1)*.95)]||0,result=assess(busy,lag,now-last);busy={};lags=[];last=now;
  smoothed=smoothed*.35+result.load*.65;hot=result.load>=60?hot+1:0;cool=result.load<40?cool+1:0;
  if(hot>=2)warning=result.names.length?result.names.join(' + ')+' : charge élevée':'Ralentissement général';if(cool>=2)warning='';
  fill.style.width=Math.max(3,smoothed)+'%';fill.style.background='hsl('+Math.round(120*(1-smoothed/100))+' 65% 52%)';bar.setAttribute('aria-valuenow',String(Math.round(smoothed)));message.textContent=label(smoothed,warning);
 },250);
 document.addEventListener('visibilitychange',reset);root.addEventListener('nautic-language-change',()=>{message.textContent=label(smoothed,warning);});reset();
})(globalThis);
