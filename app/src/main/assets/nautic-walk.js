/* One online pedestrian calculation, then local GPS guidance. No automatic rerouting. */
(function(root){
 const C=typeof module!=='undefined'?require('./nautic-ais-core.js'):root.NauticAISCore;
 const point=c=>({lon:c[0],lat:c[1]});
 function compile(data){
  if(data.code!=='Ok'||!data.routes?.[0])throw Error('Aucun trajet piéton disponible');
  if(data.waypoints?.some(w=>w.distance>100))throw Error('Accès piéton trop éloigné de la position');
  const segments=[],turns=[];let total=0,last=null;const steps=data.routes[0].legs?.flatMap(l=>l.steps||[])||[];
  for(const step of steps){const coords=step.geometry?.coordinates;if(!Array.isArray(coords)||!coords.length)throw Error('Instructions piétonnes incomplètes');
   if(step.maneuver?.location)turns.push({at:total,type:step.maneuver.type,modifier:step.maneuver.modifier||'',exit:step.maneuver.exit,name:step.name||''});
   for(const c of coords){const p=point(c);if(!C.valid(p))throw Error('Coordonnées de trajet invalides');if(last){const length=C.distance(last,p);if(length>.05){segments.push({a:last,b:p,at:total,length});total+=length;}}last=p;}
  }
  if(!segments.length||segments.length>15000)throw Error('Trajet piéton inutilisable');return {segments,turns,total,end:last};
 }
 function locate(route,p,previous=0,maxAdvance=Infinity){let best=null;const scale=Math.cos(p.lat*Math.PI/180),mx=111320*scale,my=110574;
  for(const s of route.segments){if(s.at+s.length<previous-35||s.at>previous+maxAdvance)continue;const ax=(s.a.lon-p.lon)*mx,ay=(s.a.lat-p.lat)*my,dx=(s.b.lon-s.a.lon)*mx,dy=(s.b.lat-s.a.lat)*my,t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1))),distance=Math.hypot(ax+t*dx,ay+t*dy),along=s.at+s.length*t;if(along>previous+maxAdvance)continue;if(!best||distance<best.distance)best={distance,along};}
  return best;
 }
 function geometry(route,progress=0){
  const done=[],ahead=[],features=[],append=(list,p)=>{const c=[p.lon,p.lat],last=list.at(-1);if(!last||last[0]!==c[0]||last[1]!==c[1])list.push(c);};
  if(route){for(const seg of route.segments){if(seg.at+seg.length<=progress){append(done,seg.a);append(done,seg.b);}else if(seg.at>=progress){append(ahead,seg.a);append(ahead,seg.b);}else{const t=(progress-seg.at)/seg.length,cut={lat:seg.a.lat+(seg.b.lat-seg.a.lat)*t,lon:seg.a.lon+(seg.b.lon-seg.a.lon)*t};append(done,seg.a);append(done,cut);append(ahead,cut);append(ahead,seg.b);}}
   for(const [kind,coordinates]of [['done',done],['ahead',ahead]])if(coordinates.length>1)features.push({type:'Feature',properties:{kind},geometry:{type:'LineString',coordinates}});
   features.push({type:'Feature',properties:{kind:'destination'},geometry:{type:'Point',coordinates:[route.end.lon,route.end.lat]}});
  }
  return {type:'FeatureCollection',features};
 }
 function instruction(turn){if(!turn||turn.type==='arrive')return {arrow:'🥐',text:'Rejoindre la boulangerie'};if(turn.type==='roundabout'||turn.type==='rotary')return {arrow:'↻',text:'Rond-point'+(turn.exit?' · sortie '+turn.exit:'')};const m=turn.modifier;if(m==='uturn')return {arrow:'↶',text:'Faire demi-tour'};if(m.includes('left'))return {arrow:m==='slight left'?'↖':'←',text:m==='slight left'?'Prendre légèrement à gauche':'Tourner à gauche'};if(m.includes('right'))return {arrow:m==='slight right'?'↗':'→',text:m==='slight right'?'Prendre légèrement à droite':'Tourner à droite'};return {arrow:'↑',text:'Continuer tout droit'};}
 const api={compile,locate,instruction,geometry};if(typeof module!=='undefined'){module.exports=api;return;}root.NauticWalkGeometry=geometry;
 const wrap=document.getElementById('mapWrap');if(!wrap||!C)return;
 let fix=null,route=null,target=null,progress=0,lastFix=null,request=null,sequence=0,lastRequest=0;
 const box=document.createElement('section');box.id='missionGuidance';box.className='nautic-walk';box.hidden=true;box.innerHTML='<span id="missionArrow"></span><span id="missionInstruction"></span><small class="mission-summary"></small><span class="mission-actions"><button id="missionRecalc" type="button" aria-label="Recalculer le trajet" title="Recalculer">↻</button><button id="missionDetails" type="button" aria-label="Détails du trajet">⋯</button><button id="missionStop" type="button">✕</button></span><small class="mission-attribution">OSRM / FOSSGIS · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Corriger la carte</a></small>';wrap.append(box);
 box.querySelector('.mission-attribution').textContent='© OpenStreetMap · OSRM';
 const arrow=box.querySelector('#missionArrow'),label=box.querySelector('#missionInstruction'),summary=box.querySelector('.mission-summary'),recalc=box.querySelector('#missionRecalc');box.querySelector('#missionStop').setAttribute('aria-label','Arrêter Mission croissant');
 const esc=v=>String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),metres=v=>v>=1000?(v/1000).toFixed(1)+' km':Math.round(v)+' m';
 function show(arrowText,text,detail=''){box.hidden=!target;arrow.textContent=arrowText;label.textContent=text.replace('Tourner à gauche','Gauche').replace('Tourner à droite','Droite').replace('Continuer tout droit','Tout droit').replace('Prendre légèrement à gauche','Gauche douce').replace('Prendre légèrement à droite','Droite douce');summary.title=detail;summary.textContent=detail.split(' · ').slice(-2).join(' · ').replace(' restants','').replace(' à pied','');box.title=target?.name||'Mission croissant';}
 function stop(){root.nauticDrawWalkRoute?.(null);sequence++;request?.abort();request=null;route=null;target=null;lastFix=null;box.hidden=true;}
 function guide(){if(!route||!target)return;if(!C.valid(fix)||Date.now()-fix.t>30000){show('⌖','En attente du GPS');return;}if(fix.acc>40){show('⌖','GPS imprécis','±'+Math.round(fix.acc)+' m');return;}
  const allowance=lastFix?Math.max(60,C.distance(lastFix,fix)*2):100,q=locate(route,fix,progress,allowance);if(!q||q.distance>Math.max(40,fix.acc||0)){show('↪','Hors parcours','Recalculer pour retrouver un trajet');return;}
  progress=Math.max(progress,q.along);root.nauticDrawWalkRoute?.(route,progress);lastFix={...fix};const remaining=Math.max(0,route.total-progress);if(remaining<35&&C.distance(fix,route.end)<25){show('🥐',target.kind==='food'?'Commerce à proximité':'Boulangerie à proximité','Arrivée à destination');return;}
  const next=route.turns.find(t=>t.type!=='depart'&&t.at>progress+8),hint=instruction(next);show(hint.arrow,hint.text+' · '+metres(next?next.at-progress:remaining),(next?.name?next.name+' · ':'')+metres(remaining)+' restants · ≈ '+Math.max(1,Math.ceil(remaining/1.2/60))+' min à pied');
 }
 async function start(item){if(!C.valid(fix)||Date.now()-fix.t>30000){show('⌖','GPS récent nécessaire');return;}if(Date.now()-lastRequest<3000)return;lastRequest=Date.now();const id=++sequence;request?.abort();const controller=new AbortController();request=controller;root.nauticDrawWalkRoute?.(null);target={...item};route=null;progress=0;lastFix=null;recalc.disabled=true;show('⌛','Calcul à pied…');const origin={...fix},timeout=setTimeout(()=>controller.abort(),15000);
  try{const coords=origin.lon+','+origin.lat+';'+item.lon+','+item.lat;const response=await fetch('https://routing.openstreetmap.de/routed-foot/route/v1/foot/'+coords+'?steps=true&geometries=geojson&overview=false&generate_hints=false',{signal:controller.signal});if(!response.ok)throw Error('Service piéton indisponible');const data=await response.json();if(id!==sequence)return;const result=compile(data);if(C.distance(origin,fix)>100)throw Error('Position modifiée · recalculer');route=result;root.nauticDrawWalkRoute?.(route,0);guide();}
  catch(error){if(id===sequence)show('!',error.name==='AbortError'?'Calcul interrompu':error.message,'Réessayer avec Recalculer');}
  finally{clearTimeout(timeout);if(id===sequence){request=null;recalc.disabled=false;}}
 }
 box.querySelector('#missionDetails').onclick=()=>root.modal?.('Itinéraire à pied','<p>'+esc(target?.name)+'</p><p>'+esc(label.textContent)+'</p><p>'+esc(summary.title)+'</p><p>Calcul OSRM / FOSSGIS · © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank">Corriger la carte</a></p>');
 recalc.onclick=()=>target&&start(target);box.querySelector('#missionStop').onclick=stop;
 root.nauticMissionCroissant={open(item){root.modal?.(item.kind==='food'?'À pied · alimentation 🛒':'Mission croissant 🥐','<p>'+esc(item.name)+' · '+(C.valid(fix)?metres(C.distance(fix,item)):'—')+' à vol d’oiseau</p>'+(item.hours?'<p>Horaires indiqués : '+esc(item.hours)+'</p>':'')+'<button type="button" id="missionCroissantStart">Y aller à pied</button><p class="muted">Calcul par Internet via OSRM / FOSSGIS, puis suivi GPS local. Recalcul manuel si sortie du parcours. Les coordonnées de départ et de destination sont transmises au service. Horaires et accès à confirmer.</p>');const button=document.getElementById('missionCroissantStart');if(button)button.onclick=()=>{if(!C.valid(fix)||Date.now()-fix.t>30000){button.textContent='GPS récent nécessaire';return;}document.getElementById('dialog')?.close();start(item);};},stop};
 root.addEventListener('nauticgpsfix',e=>{fix=e.detail;if(root.nauticResources)root.nauticResources.measure('À pied',guide);else guide();});setInterval(()=>{if(route&&!document.hidden)guide();},5000);root.addEventListener('pagehide',()=>request?.abort());
})(globalThis);
