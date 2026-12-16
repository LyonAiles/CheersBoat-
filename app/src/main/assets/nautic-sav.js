/* A number is a stable function identifier. Feedback is an explicit action, never telemetry. */
(function(root){
 const descriptions={
  mapWrap:'Carte et navigation',mapGps:'Position GPS et précision',windWidget:'Vitesse et direction du vent',compass:'Orientation de la carte',mapRecenter:'Recentrer la carte et alterner le niveau de zoom',mapLayers:'Choisir le fond de carte',aisTrafficStatus:'Journal des réceptions AIS et cadence moyenne',settingAisTraffic:'Activer la réception AIS',settingAisGhosts:'Bateau fantôme et parcours estimé',settingAisGhostMinutes:'Durée de survie du fantôme AIS',settingAisGhostTransparency:'Transparence du fantôme AIS',settingAisMinimumMove:'Déplacement AIS minimal',settingAisSmooth:'Rattrapage visuel des positions AIS',settingAisEta:'Temps estimé de rapprochement',settingAisTrematage:'Trématage automatique sur rattrapage AIS',notesCard:'Bloc-notes local',nativeNotesCarry:'Emporter le contenu du bloc-notes',gpsCard:'Urgences et localisation',boatCard:'Informations sur mon bateau',logCard:'Journal de bord',fuelCard:'Consommation et autonomie',speedCard:'Vitesse du bateau',weatherCard:'Prévisions météo',headingCard:'Cap du bateau',cam1Card:'Caméra 41',cam2Card:'Caméra 42',cam3Card:'Caméra 43',trematageCard:'Veille Trématage',nauticSettingsButton:'Paramètres de Nautic',nauticExitButton:'Réduire Nautic',nauticPlugsButton:'Équipements connectés',nauticCallsSlot:'Téléphone',sondeurToggle:'Activer ou désactiver le sondeur',sondeurDepth:'Profondeur mesurée',sondeurTemperature:'Température de l’eau',settingDashboardTransparency:'Transparence générale du tableau de bord'
 };
 // Never copy input values, live GPS, camera URLs, vessel names or free-form notes into a report implicitly.
 function describe(id){return descriptions[id]||String(id||'Fonction Nautic').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[-_]/g,' ').replace(/^setting /,'Réglage : ');}
 function tag(node,number,id){
  node.dataset.savId=id;node.dataset.savNumber=String(number);node.setAttribute('role','button');node.setAttribute('tabindex','0');node.removeAttribute('aria-hidden');node.setAttribute('aria-label','SAV '+number+' : '+describe(id));node.title='SAV · '+describe(id);
 }
 function install(doc){
  const find=e=>e.target?.closest?.('.nautic-object-tag[data-sav-id]');
  function activate(e){const control=find(e);if(!control)return;e.preventDefault();e.stopImmediatePropagation();const number=Number(control.dataset.savNumber),id=control.dataset.savId;if(!Number.isInteger(number))return;if(number===54||number===945)root.nauticCloseAISPopups?.();const bridge=root.NauticAndroid;if(bridge?.openSavFeedback)bridge.openSavFeedback(number,id,describe(id));else root.alert?.('SAV '+number+' — '+describe(id)+' : disponible dans Nautic Android.');}
  // Do not start the parent control's action, drag, hold or double click from its number.
  for(const name of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','dblclick','contextmenu'])doc.addEventListener(name,e=>{if(find(e))e.stopImmediatePropagation();},true);
  doc.addEventListener('click',activate,true);doc.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')activate(e);},true);
 }
 root.NauticSAV={describe,tag,install};
 if(root.document)install(root.document);
})(globalThis);
