/* Engine-independent explicit zoom controls and local scale. No external requests. */
(()=>{
 const wrap=document.getElementById('mapWrap');if(!wrap)return;
 const known=new WeakSet();let down=null,hold=0,repeat=0,suppressUntil=0;
 const stop=()=>{clearTimeout(hold);clearInterval(repeat);down=null;};
 const zoom=d=>window.nauticMapZoomBy?.(d);
 const rotateWarning=()=>document.getElementById('nauticSceneMaster')?.getAttribute('aria-pressed')==='true'&&window.nauticResources?.overloaded?.()===true;
 const rotateWarningText=()=>({fr:'Rotation 360° déconseillée : interface surchargée. Continuer ?',en:'360° rotation not recommended: interface overloaded. Continue?',nl:'360°-rotatie afgeraden: interface overbelast. Doorgaan?',it:'Rotazione a 360° sconsigliata: interfaccia sovraccarica. Continuare?',es:'Rotación de 360° desaconsejada: interfaz sobrecargada. ¿Continuar?',de:'360°-Drehung nicht empfohlen: Oberfläche überlastet. Fortfahren?'})[window.NauticCatalog?.language?.()]||'Rotation 360° déconseillée : interface surchargée. Continuer ?';
 function updateRotationWarning(){const b=document.getElementById('mapRotate360');if(!b)return;const warn=rotateWarning(),title=window.NauticCatalog?.lookup?.(1065)?.translations?.[window.NauticCatalog?.language?.()]?.name||'Rotation 360°';b.classList.toggle('nautic-rotation-warning',warn);b.textContent=warn?'⟳!':'⟳';b.title=warn?rotateWarningText():title;b.setAttribute('aria-label',b.title);}
 window.nauticBindMapZoom=()=>{
  const host=document.getElementById('nauticVectorMap'),vectorVisible=host&&host.style.display!=='none'&&host.querySelector('.maplibregl-ctrl-zoom-in');
  for(const [id,standard,styled,d]of [['mapZoomIn','.leaflet-control-zoom-in','.maplibregl-ctrl-zoom-in',1],['mapZoomOut','.leaflet-control-zoom-out','.maplibregl-ctrl-zoom-out',-1]]){
   const all=[...wrap.querySelectorAll(standard+','+styled)],chosen=vectorVisible?host.querySelector(styled):wrap.querySelector(standard);
   for(const node of all){if(node!==chosen&&node.id===id)node.removeAttribute('id');if(known.has(node))continue;known.add(node);
    node.addEventListener('click',e=>{if(e.detail!==0&&Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();return;}e.preventDefault();e.stopImmediatePropagation();zoom(d);},true);
    node.addEventListener('pointerdown',e=>{if(e.button!==0)return;stop();down=node;hold=setTimeout(()=>{if(down!==node)return;zoom(d);suppressUntil=Date.now()+1000;repeat=setInterval(()=>{zoom(d);suppressUntil=Date.now()+1000;},Math.max(180,420/(window.nauticAnimationSpeed?.()||1)));},350);});
    node.addEventListener('contextmenu',e=>e.preventDefault());
   }if(chosen)chosen.id=id;
  }
  const group=host?.querySelector('.maplibregl-ctrl-zoom-out')?.parentElement;if(group&&!group.querySelector('#aisTakeoff')){const b=document.createElement('button');b.type='button';b.id='aisTakeoff';b.textContent='↟';b.title='Décollage AIS';b.setAttribute('aria-label','Décollage AIS');b.style.cssText='font-size:23px;font-weight:bold;color:inherit';b.onclick=e=>{e.preventDefault();e.stopPropagation();window.nauticAISTakeoff?.();};group.append(b);}
  if(group&&!group.querySelector('#aisLanding80')){const b=document.createElement('button');b.type='button';b.id='aisLanding80';b.textContent='↡';b.title='Atterrissage à 80°';b.setAttribute('aria-label','Atterrissage à 80°');b.style.cssText='font-size:23px;font-weight:bold;color:inherit';b.onclick=e=>{e.preventDefault();e.stopPropagation();window.nauticAISLand80?.();};group.append(b);}
  if(group&&!group.querySelector('#mapFlatten')){const b=document.createElement('button');b.type='button';b.id='mapFlatten';b.textContent='⊟';b.title='Plat / 80°';b.setAttribute('aria-label','Plat / 80°');b.style.cssText='font-size:23px;font-weight:bold;color:inherit';b.onclick=e=>{e.preventDefault();e.stopPropagation();window.nauticFlattenChart?.();};group.append(b);}
  if(group&&!group.querySelector('#mapRotate360')){const b=document.createElement('button');b.type='button';b.id='mapRotate360';b.textContent='⟳';b.title='Rotation 360°';b.setAttribute('aria-label','Rotation 360°');b.style.cssText='font-size:23px;font-weight:bold;color:inherit';b.onclick=e=>{e.preventDefault();e.stopPropagation();if(!rotateWarning()||window.confirm(rotateWarningText()))window.nauticRotateChart?.();};group.append(b);}
  const landing=group?.querySelector('#aisLanding80');if(landing){const title=window.NauticCatalog?.lookup?.(1063)?.translations?.[window.NauticCatalog?.language?.()]?.name||'Atterrissage à 80°';landing.title=title;landing.setAttribute('aria-label',title);}
  const flat=group?.querySelector('#mapFlatten');if(flat){const title=window.NauticCatalog?.lookup?.(1064)?.translations?.[window.NauticCatalog?.language?.()]?.name||'Plat / 80°';flat.title=title;flat.setAttribute('aria-label',title);}
  updateRotationWarning();
 };
 for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,stop,true);
 document.addEventListener('visibilitychange',stop);window.nauticBindMapZoom();
 const scale=document.createElement('div');scale.hidden=true;scale.id='nauticMapScale';scale.style.cssText='position:absolute;z-index:737;right:48px;bottom:10px;pointer-events:none;color:#f6feff;font-size:10px;text-shadow:0 1px 3px #000;background:#143b4dcc;padding:2px 0;border-radius:4px;text-align:center;box-sizing:border-box';wrap.append(scale);
 window.nauticUpdateMapScale=()=>{
  scale.hidden=wrap.classList.contains('nautic-no-chart');if(scale.hidden)return;
  const info=wrap.querySelector('#nauticVectorMap .maplibregl-ctrl-attrib-button');if(info&&info.getClientRects().length){const r=info.getBoundingClientRect(),b=wrap.getBoundingClientRect();scale.style.right=Math.max(6,Math.round(b.right-r.left+6))+'px';scale.style.bottom=Math.max(2,Math.round(b.bottom-r.bottom))+'px';}else{scale.style.right='48px';scale.style.bottom='10px';}
  try{const span=Math.min(90,wrap.clientWidth/3),m=window.nauticScaleDistance?.(span);if(!Number.isFinite(m)||m<=0){scale.hidden=true;return;}const en=window.NauticUnits?.english(),factor=en?(m>=1609.344?1609.344:.3048):1,available=m/factor,mag=10**Math.floor(Math.log10(available)),n=[5,2,1].find(n=>n*mag<=available)*mag;scale.textContent=en?n.toLocaleString('en-GB')+(factor===.3048?' ft':' mi'):n>=1000?(n/1000).toLocaleString('fr-FR')+' km':n.toLocaleString('fr-FR')+' m';scale.style.borderBottom='2px solid #fff';scale.style.width=Math.max(12,span*n*factor/m)+'px';}catch(_){scale.hidden=true;}
 };
 window.addEventListener('nauticaisready',()=>{window.nauticBindMapZoom();window.nauticUpdateMapScale();});
 window.addEventListener('nauticmapidle',window.nauticUpdateMapScale);window.addEventListener('resize',window.nauticUpdateMapScale);window.addEventListener('nautic-language-change',window.nauticUpdateMapScale);
 window.addEventListener('nautic-chart-mode',window.nauticUpdateMapScale);
 window.addEventListener('nautic-scene-change',updateRotationWarning);
 window.addEventListener('nautic-language-change',updateRotationWarning);
 (window.nauticEvery||setInterval)(updateRotationWarning,1000,true);
 (window.nauticEvery||setInterval)(window.nauticUpdateMapScale,1000,true);
 window.nauticUpdateMapScale();
})();
