/* A number is a stable function identifier. Feedback is an explicit action, never telemetry. */
(function(root){
 const descriptions={
  batteryIndicator:'Batterie de l’appareil',clock:'Horloge',clockDate:'Date',mapCameraPort:'Médaillon gauche',mapCameraPreview:'Vue caméra centrale',mapCameraStarboard:'Médaillon droit',mapZoomIn:'Zoom avant',mapZoomOut:'Zoom arrière',fullscreenToggle:'Plein écran',nauticSignButton:'Panneaux fluviaux',dialogClose:'Fermer le menu',mapWrap:'Carte et navigation',mapGps:'Position GPS et précision',windWidget:'Vitesse et direction du vent',compass:'Orientation de la carte',mapRecenter:'Recentrer la carte et alterner le niveau de zoom',mapLayers:'Choisir le fond de carte',aisTrafficStatus:'Journal des réceptions AIS et cadence moyenne',settingAisTraffic:'Activer la réception AIS',settingAisGhosts:'Bateau fantôme et parcours estimé',settingAisGhostMinutes:'Durée de survie du fantôme AIS',settingAisGhostTransparency:'Transparence du fantôme AIS',settingAisMinimumMove:'Déplacement AIS minimal',settingAisSmooth:'Rattrapage visuel des positions AIS',settingAisEta:'Temps estimé de rapprochement',settingAisTrematage:'Trématage automatique sur rattrapage AIS',notesCard:'Bloc-notes local',nativeNotesCarry:'Emporter le contenu du bloc-notes',gpsCard:'Urgences et localisation',boatCard:'Informations sur mon bateau',logCard:'Journal de bord',fuelCard:'Consommation et autonomie',speedCard:'Vitesse du bateau',weatherCard:'Prévisions météo',headingCard:'Cap du bateau',cam1Card:'Caméra 41',cam2Card:'Caméra 42',cam3Card:'Caméra 43',trematageCard:'Veille Trématage',nauticSettingsButton:'Paramètres de Nautic',nauticExitButton:'Réduire Nautic',nauticPlugsButton:'Équipements connectés',nauticCallsSlot:'Téléphone',sondeurToggle:'Activer ou désactiver le sondeur',sondeurDepth:'Profondeur mesurée',sondeurTemperature:'Température de l’eau',settingDashboardTransparency:'Transparence générale du tableau de bord'
 };
 // Never copy input values, live GPS, camera URLs, vessel names or free-form notes into a report implicitly.
 function describe(id){return descriptions[id]||String(id||'Fonction Nautic').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[-_]/g,' ').replace(/^setting /,'Réglage : ');}
 const doc=root.document;
 let active=false,strip=null,rail=null,signature='',entries=[];
 function resize(){root.dispatchEvent(new root.Event('resize'));}
 function hide(){
  if(!active)return;
  active=false;signature='';strip?.remove();strip=null;rail=null;
  doc.body.classList.remove('nautic-sav-active');
  resize();
 }
 function choose(number,id){
  if(!active)return;
  hide(); // One-shot: hide before opening the native form, even when it is cancelled.
  if(number===54||number===945)root.nauticCloseAISPopups?.();
  const description=describe(id),bridge=root.NauticAndroid;
  if(bridge?.openSavFeedback)bridge.openSavFeedback(number,id,description);
  else root.alert?.('SAV '+number+' — '+description+' : disponible dans Nautic Android.');
 }
 function visible(entry,dialog){
  const n=entry.node;
  if(!n)return !dialog;
  if(!n.isConnected||n.closest('[hidden],.nautic-control-hidden'))return false;
  const owner=n.closest('dialog');
  if(dialog?owner!==dialog:!!owner)return false;
  if(n.closest('.nautic-sav-strip'))return false;
  const r=n.getBoundingClientRect();
  if(!r.width||!r.height||r.right<=0||r.bottom<=0||r.left>=root.innerWidth||r.top>=root.innerHeight)return false;
  for(let el=n;el&&el!==doc.body;el=el.parentElement){
   const style=root.getComputedStyle(el);
   if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse')return false;
   if(el!==n&&/(auto|scroll|hidden|clip)/.test(style.overflow+' '+style.overflowY+' '+style.overflowX)){
    const clip=el.getBoundingClientRect();
    if(clip.width&&clip.height&&(r.right<=clip.left||r.left>=clip.right||r.bottom<=clip.top||r.top>=clip.bottom))return false;
   }
  }
  return true;
 }
 function makeStrip(){
  strip=doc.createElement('div');strip.className='nautic-sav-strip';strip.setAttribute('role','region');strip.setAttribute('aria-label','SAV : choisir un numéro');
  const label=doc.createElement('span');label.className='nautic-sav-label';label.textContent='SAV';
  rail=doc.createElement('div');rail.className='nautic-sav-rail';rail.setAttribute('aria-label','Fonctions visibles');
  const cancel=doc.createElement('button');cancel.type='button';cancel.className='nautic-sav-cancel';cancel.textContent='✕';cancel.setAttribute('aria-label','Masquer les numéros SAV');
  cancel.onclick=hide;
  strip.append(label,rail,cancel);
 }
 function render(list){
  if(list)entries=list;
  if(!active)return;
  const dialog=[...doc.querySelectorAll('dialog[open]')].pop()||null,host=dialog||doc.body;
  if(!strip)makeStrip();
  if(strip.parentElement!==host){
   if(dialog)dialog.prepend(strip);else host.append(strip);
   doc.body.classList.toggle('nautic-sav-active',!dialog);
   signature='';resize();
  }
  const visibleEntries=entries.filter(entry=>visible(entry,dialog)).sort((a,b)=>a.number-b.number);
  const next=visibleEntries.map(e=>e.number+':'+e.id).join('|');
  if(next===signature&&rail.children.length)return;
  signature=next;
  // Keep the user’s horizontal scroll position and preserve focused chips whenever possible.
  const existing=new Map([...rail.children].map(c=>[c.dataset.savId,c]));
  let index=0;
  for(const {number,id} of visibleEntries){
   let chip=existing.get(id);
   if(!chip){
    chip=doc.createElement('button');chip.type='button';chip.className='nautic-sav-chip';chip.dataset.savId=id;chip.dataset.savNumber=String(number);
    const num=doc.createElement('strong');num.textContent=String(number);
    const name=doc.createElement('span');name.textContent=describe(id);
    chip.append(num,name);chip.setAttribute('aria-label','SAV '+number+' : '+describe(id));
    chip.onclick=()=>choose(number,id);
   }
   existing.delete(id);
   if(rail.children[index]!==chip)rail.insertBefore(chip,rail.children[index]||null);
   index++;
  }
  for(const chip of existing.values())chip.remove();
 }
 function show(){
  if(active){render();return;}
  active=true;signature='';
  if(root.nauticNumberDashboard)root.nauticNumberDashboard();else render();
 }
 root.NauticSAV={describe,render,show,hide,isActive:()=>active};
 root.nauticShowSavNumbers=show;
})(globalThis);
