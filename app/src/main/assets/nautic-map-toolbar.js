/* Move the real chart controls, preserving their IDs, callbacks and SAV links. */
(()=>{
 const root=window,doc=document,wrap=doc.getElementById('mapWrap');if(!wrap)return;
 const bar=doc.createElement('nav');bar.id='nauticMapToolbar';bar.setAttribute('aria-label','Carte');
 const create=(id,action)=>{const b=doc.createElement('button');b.type='button';b.id=id;b.onclick=action;return b;};
 const sonar=create('nauticSonarMenu',()=>root.nauticSondeurMenu?.(!root.nauticSondeurMenu?.()));
 // Draw the transducer and its expanding acoustic beam, independent of fonts.
 sonar.innerHTML='<svg viewBox="0 0 32 32" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h24l-4 5H8L4 5Z" fill="currentColor" fill-opacity=".26"/><path d="M13 10h6v4h-6zM13 14 5 28M19 14l8 14M10 19q6 4 12 0M8 23q8 6 16 0M6 27q10 8 20 0"/></svg>';
 sonar.setAttribute('aria-controls','nauticSondeur');sonar.setAttribute('aria-expanded','false');
 const ais=create('nauticMapAIS',()=>doc.getElementById('aisTrafficStatus')?.click());
 const controls=[
  ['compass','Boussole','',doc.getElementById('compass')],
  ['nauticSonarMenu','Sonde','',sonar],
  ['nauticDestination','Destination','⚑',doc.getElementById('nauticDestination')],
  ['mapLayers','Cartes','▤',doc.getElementById('mapLayers')],
  ['nauticMapAIS','AIS','☷',ais],
  ['mapShops','Services','🛒',doc.getElementById('mapShops')]
 ];
 const labels=[];
 for(const [id,name,symbol,button] of controls){
  if(!button)continue;
  const slot=doc.createElement('div');slot.className='chart-toolbar-slot';
  const label=doc.createElement('small');label.className='chart-toolbar-caption';label.setAttribute('aria-hidden','true');
  button.classList.add('chart-toolbar-button');button.dataset.chartIcon=symbol;
  slot.append(button,label);bar.append(slot);
  slot.addEventListener('click',e=>{if(!button.hidden&&!button.contains(e.target)&&!e.target.closest('.nautic-object-tag'))button.click();});
  labels.push({button,label,name,id});
 }
 wrap.insertBefore(bar,wrap.firstChild);wrap.classList.add('nautic-chart-toolbar');
 const tr=fr=>root.NauticCatalog?.uiText(fr)??fr;
 function language(){bar.setAttribute('aria-label',tr('Carte'));for(const {button,label,name,id} of labels){label.textContent=tr(name);if(id==='nauticSonarMenu'||id==='nauticMapAIS')button.setAttribute('aria-label',tr(name));}}
 function sync(){sonar.hidden=root.nauticSondeurEnabled===false;sonar.setAttribute('aria-expanded',String(root.nauticSondeurMenu?.()===true));}
 function height(){const h=bar.offsetHeight;if(h>0)wrap.style.setProperty('--sondeur-toolbar-height',h+'px');}
 root.addEventListener('nautic-sondeur-menu',sync);root.addEventListener('nautic-language-change',language);
 root.addEventListener('resize',height);if(typeof ResizeObserver==='function')new ResizeObserver(height).observe(bar);
 // Preserve the compass rotation on the pictogram, never the surrounding hit area.
 const north=doc.getElementById('compass'),icon=north?.querySelector('svg');
 if(icon&&north.style.transform){icon.style.transform=north.style.transform;north.style.transform='';}
 language();sync();height();
})();
