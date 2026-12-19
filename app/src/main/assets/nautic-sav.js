/* A number is a stable function identifier. Feedback is an explicit action, never telemetry. */
(function(root){
 const descriptions={
  batteryIndicator:'Batterie de l’appareil',clock:'Horloge',clockDate:'Date',mapCameraPort:'Médaillon gauche',mapCameraPreview:'Vue caméra centrale',mapCameraStarboard:'Médaillon droit',mapZoomIn:'Zoom avant',mapZoomOut:'Zoom arrière',fullscreenToggle:'Plein écran',nauticSignButton:'Panneaux fluviaux',dialogClose:'Fermer le menu',mapWrap:'Carte et navigation',mapGps:'Position GPS et précision',windWidget:'Vitesse et direction du vent',compass:'Orientation de la carte',mapRecenter:'Recentrer la carte et alterner le niveau de zoom',mapLayers:'Choisir le fond de carte',aisTrafficStatus:'Journal des réceptions AIS et cadence moyenne',aisRadius:'Élargir le rayon de consultation AIS (10 à 500 km)',settingAisTraffic:'Activer la réception AIS',settingAisGhosts:'Bateau fantôme et parcours estimé',settingAisGhostMinutes:'Durée de survie du fantôme AIS',settingAisGhostTransparency:'Transparence du fantôme AIS',settingAisMinimumMove:'Déplacement AIS minimal',settingAisSmooth:'Rattrapage visuel des positions AIS',settingAisEta:'Temps estimé de rapprochement',settingAisTrematage:'Trématage automatique sur rattrapage AIS',notesCard:'Bloc-notes local',nativeNotesCarry:'Emporter le contenu du bloc-notes',gpsCard:'Urgences et localisation',boatCard:'Informations sur mon bateau',logCard:'Journal de bord',fuelCard:'Consommation et autonomie',speedCard:'Vitesse du bateau',weatherCard:'Prévisions météo',headingCard:'Cap du bateau',cam1Card:'Caméra 41',cam2Card:'Caméra 42',cam3Card:'Caméra 43',trematageCard:'Veille Trématage',nauticSettingsButton:'Paramètres de Nautic',nauticExitButton:'Réduire Nautic',nauticPlugsButton:'Équipements connectés',nauticCallsSlot:'Téléphone',sondeurToggle:'Activer ou désactiver le sondeur',sondeurDepth:'Profondeur mesurée',sondeurTemperature:'Température de l’eau',settingDashboardTransparency:'Transparence générale du tableau de bord'
 };
 // Contextual help for permanent objects. Keep explanations concise and avoid live values.
 Object.assign(descriptions,{
  gpsCard:'Accès rapide aux services d’urgence et préparation d’un message avec ta localisation.',
  notesCard:'Rédiger, conserver et emporter des notes, ou transmettre leur contenu au SAV.',
  nauticSettingsButton:'Personnaliser la carte, le tableau de bord, les équipements et les alertes.',
  boatCard:'Consulter et modifier les caractéristiques du bateau.',
  logCard:'Consulter les relevés et le journal de navigation.',
  fuelCard:'Consulter le carburant, la consommation et l’autonomie ; ajuster les relevés.',
  nauticCallsSlot:'Ouvrir les contacts et les commandes d’appel.',
  dashboardPhone:'Ouvrir les commandes d’appel et le carnet de contacts.',
  speedCard:'Afficher la vitesse et consulter les informations de déplacement.',
  weatherCard:'Consulter les prévisions météo du secteur.',
  headingCard:'Afficher le cap de déplacement du bateau.',
  cam1Card:'Afficher et commander la caméra Roof.',
  cam2Card:'Afficher et commander la caméra Côté.',
  cam3Card:'Afficher et commander la caméra Fond.',
  trematageCard:'Activer ou consulter la veille de trématage.',
  nauticExitButton:'Réduire Nautic et revenir à Android.',
  nauticPlugsButton:'Accéder aux prises connectées et commandes des équipements.',
  mapWrap:'Afficher la carte et les informations de navigation.',
  nauticSondeur:'Afficher la représentation du sondeur.',
  nauticVectorMap:'Afficher le fond de carte vectoriel.',
  nauticVersion:'Afficher la version de Nautic installée.',
  nauticHeaderControls:'Accéder aux commandes principales de Nautic.',
  nauticDestination:'Choisir une destination et préparer un trajet.',
  nauticDestinationStatus:'Consulter l’état du trajet et de la destination.',
  nauticAccessibleStatus:'Consulter les informations d’accessibilité de la voie navigable.',
  nauticTripProgress:'Suivre l’avancement du trajet.',
  nauticWaterwayStatus:'Consulter l’état des informations fluviales.',
  nauticWeatherPopup:'Consulter les informations météo détaillées.',
  settingAisFerryRoutes:'Afficher ou masquer les trajets de navettes identifiés.',
  settingAisFerryMemory:'Régler la mémoire des trajets de navettes.',
  settingAisMovementSound:'Activer ou désactiver le son de mouvement AIS.',
  settingAisGhostTransparencyValue:'Afficher la transparence choisie pour les fantômes AIS.',
  settingAisLineTransparency:'Régler la transparence des lignes AIS.',
  settingAisLineTransparencyValue:'Afficher la transparence choisie pour les lignes AIS.',
  settingAisMinimumMoveValue:'Afficher le seuil de déplacement significatif AIS.',
  settingAisLineOutline:'Afficher ou masquer le contour des lignes AIS.',
  settingAisLineDotted:'Choisir les lignes AIS en pointillés.',
  aisReceptionDetail:'Consulter le détail des réceptions AIS.',
  settingAisReceptionLog:'Activer ou désactiver le journal AIS.',
  aisReceptionClear:'Effacer le journal des réceptions AIS.',
  mapPaletteChoice:'Changer les couleurs du fond de carte MapLibre.',
  mapWaterOnly:'Régler la transparence de l’eau seule, indépendamment de la transparence générale (MapLibre). 0 % désactive l’effet.',
  mapShowScale:'Afficher l’échelle de distance au bas de la carte.',
  nauticMapScale:'Échelle estimée de la carte au niveau de la barre.',
  aisLightFlight:'Alléger la carte temporairement pendant les animations.',
  aisAnimationSpeed:'Régler la rapidité des déplacements animés sur la carte.',
  aisRemotePoint:'Choisir un point sur la carte et consulter les dernières positions AIS dans un rayon de 50 km, indépendamment de la veille locale.',
  aisFullDetails:'Consulter les informations réellement reçues pour un bateau.',
  sondeurDemoStart:'Démarrer ou arrêter le sondeur simulé, sans alertes réelles.',
  settingAisShowRear:'Afficher ou masquer la trace parcourue derrière les bateaux AIS.',
  settingAisShowOld:'Afficher ou masquer les anciennes positions AIS.',
  settingAisGhostDuration:'Afficher la durée de conservation des fantômes AIS.',
  settingAisTrematageMinutes:'Régler le délai estimé avant déclenchement du trématage AIS.',
  settingAisTrematageDelay:'Régler le délai associé au déclenchement du trématage AIS.',
  settingAisTrafficState:'Afficher l’état de réception du trafic AIS.',
  mapShops:'Afficher les commerces et boulangeries proches.',
  shopsEnabled:'Activer ou désactiver l’affichage des commerces.',
  shopsRadius:'Régler le rayon de recherche des commerces.',
  shopsRadiusValue:'Afficher le rayon de recherche sélectionné.',
  shopsBakeries:'Afficher ou masquer les boulangeries.',
  shopsFood:'Afficher ou masquer les commerces alimentaires.',
  missionDetails:'Consulter le détail de la recherche ou du trajet piéton.',
  bakerySearchStatus:'Afficher l’état de la recherche de boulangeries.',
  missionCroissantStart:'Démarrer une recherche avec trajet vers une boulangerie.',
  missionGuidance:'Afficher les indications de guidage.',
  missionStop:'Arrêter le guidage piéton.',
  missionRecalc:'Recalculer le trajet piéton.',
  missionArrow:'Afficher la direction à suivre.',
  missionInstruction:'Afficher la prochaine instruction de guidage.',
  resourceLoad:'Charge estimée de l’interface : vert fluide, jaune charge moyenne, rouge ralentissement. Ce n’est ni la batterie ni le forfait.',
  resourceWarning:'Afficher une information sur une ressource indisponible.',
  gpsMapRefresh:'Régler la fréquence d’actualisation de la position GPS sur la carte.',
  sonarDeviceDepthScale:'Régler l’échelle de profondeur du sondeur.',
  settingButtonGap:'Régler l’espacement des boutons.',
  settingBoatLocation:'Choisir le mode de localisation du bateau.',
  settingBoatLat:'Renseigner la latitude du bateau.',
  settingBoatLon:'Renseigner la longitude du bateau.',
  settingBoatRemember:'Mémoriser la position du bateau.',
  settingWaterAmplitude:'Régler l’amplitude du mouvement du fond aquatique.',
  settingWaterSpeed:'Régler la vitesse du mouvement de l’eau.',
  settingWaterTransparencyAmplitude:'Régler la variation de transparence liée au mouvement de l’eau.',
  settingWaterTimer:'Activer ou désactiver l’animation automatique de l’eau.',
  settingChartLinked:'Lier la transparence de la carte au réglage général.',
  mapCameraQuality:'Régler la qualité du flux caméra.',
  mapCameraAxis:'Choisir l’orientation de la caméra.',
  mapCameraCaptureMenu:'Accéder aux commandes de capture photo et vidéo.',
  mapCameraMedallionToggle:'Afficher ou masquer les médaillons vidéo.',
  waterwayCall:'Préparer un appel à un ouvrage ou service fluvial.',
  waterwayWebsite:'Ouvrir le site d’information de l’ouvrage.',
  nauticRefreshWorks:'Actualiser les ouvrages affichés.',
  nauticDataCounter:'Afficher le nombre de données fluviales chargées.',
  nauticRefreshWork:'Actualiser les informations de l’ouvrage sélectionné.',
  nauticRefreshNotices:'Actualiser les avis fluviaux.',
  sondeurReplay:'Accéder à la relecture du sondeur.',
  sondeurOptions:'Ouvrir les réglages du sondeur.',
  boatImage:'Afficher la photo du bateau.',
  boatOpen:'Ouvrir la fiche du bateau.',
  camClose:'Fermer la vue caméra.',
  camPTZ:'Accéder aux commandes d’orientation de la caméra.',
  camPhone:'Afficher la caméra du téléphone.',
  camQuality:'Régler la qualité de l’image caméra.',
  chooseNoMap:'Utiliser Nautic sans fond de carte.',
  chooseVectorMap:'Choisir la carte vectorielle.',
  cityName:'Rechercher une ville.',
  contactList:'Afficher le carnet de contacts.',
  csvBtn:'Exporter les données au format CSV.',
  deviceCam:'Accéder à la caméra de l’appareil.',
  emAction:'Préparer l’action de contact sélectionnée.',
  emAttachPhoto:'Choisir si une photo du bateau accompagne le message.',
  emContacts:'Sélectionner un contact.',
  emPhone:'Afficher ou saisir le numéro à joindre.',
  emText:'Préparer le texte du message de contact.',
  embedBoat:'Afficher Mon bateau directement dans Nautic.',
  equipmentSearch:'Rechercher des équipements connectés.',
  eraseBtn:'Effacer les relevés de la vue concernée.',
  fullCamera:'Afficher la caméra en plein écran.',
  inHeatingActive:'Indiquer ou régler l’état du chauffage.',
  mapCameraOverlay:'Afficher les vues caméra sur la carte.',
  mapPitch:'Régler l’inclinaison de la carte.',
  mapTransparency:'Régler la transparence de la carte.',
  nauticAccessAir:'Renseigner le tirant d’air du bateau.',
  nauticAccessDraught:'Renseigner le tirant d’eau du bateau.',
  nauticAccessEnabled:'Activer ou désactiver les informations d’accessibilité.',
  nauticAccessWidth:'Renseigner la largeur du bateau.',
  nauticContactsButton:'Ouvrir les contacts.',
  nauticEditBanner:'Indiquer que la disposition des commandes est modifiable.',
  nauticEditDone:'Terminer la modification de la disposition.',
  openBoat:'Ouvrir les informations du bateau.',
  recordBtn:'Démarrer ou arrêter un enregistrement.',
  saveCamera:'Mémoriser les réglages de la caméra.',
  saveFuel:'Mémoriser les données de carburant.',
  savedRouteName:'Nommer le trajet à mémoriser.',
  showSavedRoutes:'Consulter les trajets mémorisés.',
  settingAccent:'Choisir la couleur d’accent de l’interface.',
  settingArrange:'Modifier la disposition des commandes.',
  settingBackground:'Choisir le fond du tableau de bord.',
  settingButtons:'Choisir l’affichage des boutons.',
  settingCallMode:'Régler le mode de contact.',
  settingCameraSimulation42:'Régler la simulation de la caméra Côté.',
  settingDiscoverDevices:'Rechercher les équipements connectés.',
  settingLayout:'Choisir la disposition de l’interface.',
  settingMapEngine:'Choisir le moteur cartographique.',
  settingNavigationBase:'Renseigner l’adresse HTTPS de la base partagée de navigation.',
  settingObjectNumbers:'Accéder au réglage des numéros des objets.',
  settingOperationLog:'Régler le journal des opérations.',
  settingPanel:'Configurer le tableau de bord.',
  settingPlugsButton:'Régler l’accès aux prises connectées.',
  settingRemoteTwin:'Configurer l’accès distant à Nautic.',
  settingScale:'Régler l’échelle de l’interface.',
  settingSipEmergency:'Configurer le mode de contact SIP pour les urgences.',
  settingTheme:'Choisir le thème de l’interface.',
  settingTimerMeasure:'Mesurer les performances du minuteur.',
  settingTimerResult:'Afficher le résultat du test du minuteur.',
  settingWaterLevel:'Renseigner le niveau d’eau.',
  settingWaterwayIconSize:'Régler la taille des pictogrammes fluviaux.',
  settingWaterwayRadius:'Régler le rayon de recherche des ouvrages.',
  settingWaterwayWorks:'Choisir les ouvrages fluviaux affichés.',
  settingsMaps:'Accéder aux réglages cartographiques.',
  settingsReset:'Réinitialiser les paramètres concernés.',
  settingsSave:'Mémoriser les paramètres.',
  settingsToggleSections:'Afficher ou replier les sections de réglages.',
  smsSend:'Préparer le message SMS à transmettre.',
  sonarDeviceApply:'Appliquer les réglages du sondeur.',
  sonarDeviceAuto:'Choisir le mode automatique du sondeur.',
  sonarDeviceBeam:'Choisir le faisceau du sondeur.',
  sonarDeviceClose:'Fermer le panneau de configuration du sondeur.',
  sonarDeviceDialog:'Configurer le sondeur connecté.',
  sonarDeviceHz:'Régler la fréquence de relevé.',
  sonarDeviceMax:'Régler la profondeur maximale.',
  sonarDeviceMin:'Régler la profondeur minimale.',
  sonarPhoneBeam:'Sélectionner le faisceau SonarPhone.',
  sonarPhoneConnect:'Connecter ou déconnecter le SonarPhone.',
  sonarPhoneControls:'Accéder aux réglages SonarPhone.',
  sondeurAlert:'Régler les alertes de profondeur.',
  sondeurAlertList:'Consulter les alertes de profondeur.',
  sondeurAlpha:'Régler la transparence du sondeur.',
  sondeurAuto:'Activer ou désactiver le mode automatique.',
  sondeurAxis:'Régler la position horizontale du relevé sur le sondeur.',
  sondeurBack:'Revenir à la vue précédente du sondeur.',
  sondeurBarColor:'Régler la couleur des barres de profondeur.',
  sondeurBottomDetail:'Régler le détail du fond représenté.',
  sondeurCaution:'Régler le seuil de prudence.',
  sondeurDemo:'Activer ou désactiver la démonstration.',
  sondeurDraft:'Régler le tirant d’eau utilisé pour le sondeur.',
  sondeurHullOutline:'Afficher ou masquer la silhouette du bateau.',
  sondeurLiveSmooth:'Régler le lissage des mesures en direct.',
  sondeurMax:'Régler la profondeur maximale affichée.',
  sondeurPeriod:'Régler la période de rafraîchissement.',
  sondeurPlay:'Démarrer ou interrompre le défilement du sondeur.',
  sondeurReplayClose:'Fermer la relecture du sondeur.',
  sondeurReplayGps:'Consulter la position GPS associée à la relecture.',
  sondeurReplayPlay:'Démarrer ou interrompre la relecture.',
  sondeurResetAlerts:'Réinitialiser les alertes du sondeur.',
  sondeurScene:'Choisir la représentation de la vision sous-marine.',
  sondeurScrollSteps:'Régler le défilement des relevés.',
  sondeurShimmer:'Régler l’effet de scintillement.',
  sondeurSimulationRate:'Régler la vitesse de simulation.',
  sondeurSunRays:'Régler l’effet de rayons du soleil.',
  sondeurTempoMode:'Choisir le mode de cadence du sondeur.',
  sondeurTestEmail:'Préparer un test de mail du sondeur.',
  sondeurWaterSpace:'Régler la représentation de l’espace aquatique.',
  sondeurWaveBackground:'Régler le fond aquatique.',
  sondeurWaveColor:'Régler la couleur des ondes.',
  sondeurWaveThickness:'Régler l’épaisseur des ondes.',
  sondeurWideMarks:'Afficher les repères sur toute la largeur du sondeur.',
  sondeurWidth:'Régler la largeur de représentation du sondeur.',
  toggleEmergency:'Basculer le mode de contact d’urgence.',
  tripAccessible:'Consulter l’accessibilité du trajet.',
  tripArchive:'Consulter les trajets archivés.',
  tripBottlenecks:'Consulter les passages contraignants du trajet.',
  tripChange:'Choisir un point sur la carte et tracer le trajet fluvial depuis le bateau.',
  tripRoad:'Choisir la destination pour un itinéraire routier en voiture.',
  tripFoot:'Choisir la destination pour un itinéraire à pied.',
  landRouteGps:'Calculer un itinéraire terrestre depuis le GPS.',
  landRouteStart:'Choisir un point de départ terrestre sur la carte.',
  tripSelectedPoint:'Calculer le trajet fluvial jusqu’au dernier point touché sur la carte.',
  tripWorkPoint:'Calculer le trajet fluvial jusqu’à cet ouvrage.',
  tripChooseStart:'Choisir le départ du trajet.',
  tripCity:'Rechercher une ville pour le trajet.',
  tripClear:'Effacer le trajet sélectionné.',
  tripClearAccessible:'Effacer le calcul d’accessibilité.',
  tripClearClosure:'Effacer la fermeture renseignée.',
  tripClosure:'Renseigner ou consulter une fermeture de voie.',
  tripFit:'Adapter le cadrage de la carte au trajet.',
  tripGroupNotices:'Regrouper les avis du trajet.',
  tripHideGroup:'Masquer le groupe d’avis sélectionné.',
  tripNotices:'Consulter les avis applicables au trajet.',
  tripReopenDate:'Renseigner la date de réouverture.',
  tripRetry:'Relancer le calcul du trajet.',
  tripSave:'Mémoriser le trajet.',
  tripSaveClosure:'Mémoriser la fermeture renseignée.',
  waterwaySondeurAlerts:'Afficher les points d’alerte sondeur sur la voie navigable.'
 });
 // Never copy input values, live GPS, camera URLs, vessel names or free-form notes into a report implicitly.
 function describe(id){return descriptions[id]||String(id||'Fonction Nautic').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[-_]/g,' ').replace(/^setting /,'Réglage : ');}
 const doc=root.document;
 let active=false,capturePending=false,layer=null,lines=null,entries=[],frame=null,lastKey='',context=null,nativeKey='';
 // Identifiers stay in the registry; omit only passive readouts and redundant wrappers
 // from the help overlay. Keep the primary 35 (phone), 40 (chart) and the actual sonar controls.
 const omitted=new Set(['dialogClose','clock','clockDate','batteryIndicator','nauticVersion','resourceLoad','resourceWarning','nauticHeaderControls','nauticSondeur','nauticVectorMap','dashboardPhone']);
 const decorativeBlocks=new Set(['clockDate','batteryIndicator','nauticVersion','resourceLoad','resourceWarning','nauticHeaderControls','nauticSondeur','nauticVectorMap']);
 const headerAnchors=new Set(['nauticSettingsButton','nauticExitButton']);
 const sonarAnchors=new Set(['sondeurReplay','sondeurDepth','sondeurTemperature','sondeurToggle','sondeurOptions','sondeurPlay']);
 const labelAnchors=new Set(['nauticDestination','mapGps','aisTrafficStatus','windWidget','nauticMapScale']);
 const mapAnchors=new Set(['mapRecenter','mapLayers','mapShops','mapZoomIn','mapZoomOut','compass']);
 let helpButton=null;
 function syncHelp(){
  for(const button of [helpButton,...doc.querySelectorAll('.nautic-sav-dialog-help')].filter(Boolean)){
   button.setAttribute('aria-pressed',String(active));button.title=active?'Masquer les numéros SAV':'Afficher les numéros SAV';button.setAttribute('aria-label',button.title);
  }
 }
 const currentDialog=()=>[...doc.querySelectorAll('dialog[open]')].pop()||null;
 function ensureDialogHelp(dialog){
  if(!dialog)return;
  // A local ? is available even with SAV off, including settings sections
  // that are currently folded. No help button for an unnumbered message.
  const registered=id=>id&&!omitted.has(id)&&(Number.isInteger(root.NauticObjectNumbers?.[id])||entries.some(e=>e.id===id&&Number.isInteger(e.number)));
  const relevant=registered(dialog.id)||[...dialog.querySelectorAll('[id]')].some(n=>registered(n.id));
  let button=dialog.querySelector('.nautic-sav-dialog-help');
  if(!relevant){if(button)button.hidden=true;return;}
  if(button){button.hidden=false;return;}
  let header=dialog.querySelector(':scope > .dialogTop');
  if(!header){
   header=doc.createElement('div');header.className='dialogTop nautic-sav-dialog-heading';
   const title=dialog.querySelector(':scope > h2,:scope > h3,:scope > header');
   dialog.prepend(header);if(title)header.append(title);
  }
  header.classList.add('nautic-sav-dialog-heading');
  button=doc.createElement('button');button.type='button';button.className='nautic-sav-dialog-help';button.textContent='?';
  button.onclick=e=>{e.preventDefault();e.stopPropagation();active?hide():show();};
  const close=header.querySelector('#dialogClose,button[aria-label*="Fermer"]');
  header.insertBefore(button,close||null);syncHelp();
 }
 function installHelp(){
  const controls=doc.getElementById('nauticHeaderControls'),settings=doc.getElementById('nauticSettingsButton');
  if(!controls||!settings||settings.parentElement!==controls)return;
  helpButton=doc.createElement('button');helpButton.id='nauticSavHelp';helpButton.type='button';helpButton.textContent='?';
  helpButton.onclick=e=>{e.preventDefault();e.stopPropagation();active?hide():show();};
  controls.insertBefore(helpButton,settings);syncHelp();
 }
 const badges=new Map();
 const selector='button,[role="button"],input:not([type=hidden]),select,textarea,summary,a,[data-object-number]';
 function signalNative(enabled,dashboard){root.NauticAndroid?.setSavSelectionActive?.(enabled,dashboard);}
 function hide(){
  if(!active)return;
  active=false;capturePending=false;doc.getElementById('app')?.classList.remove('nautic-sav-reveal');syncHelp();layer?.remove();layer=null;lines=null;lastKey='';nativeKey='';badges.clear();
  context?.classList.remove('nautic-sav-context');context=null;
  signalNative(false,false);
 }
 function choose(number,id){
  if(!active||capturePending||omitted.has(id))return;
  const description=describe(id),bridge=root.NauticAndroid;
  // Android requests its composed frame while the number is still visible.
  // Its completion (or timeout) calls nauticHideSavNumbers before showing the form.
  if(bridge?.captureSavFeedback){
   try{capturePending=true;bridge.captureSavFeedback(number,id,description);return;}catch(_){capturePending=false;}
  }
  hide(); // Legacy/browser fallback without a capture.
  if(number===54||number===945)root.nauticCloseAISPopups?.();
  if(bridge?.openSavFeedback)bridge.openSavFeedback(number,id,description);
  else root.alert?.('SAV '+number+' — '+description+' : disponible dans Nautic Android.');
 }
 const rect=(left,top,right,bottom)=>({left,top,right,bottom,width:right-left,height:bottom-top});
 const overlap=(a,b,g=0)=>a.left<b.right+g&&a.right>b.left-g&&a.top<b.bottom+g&&a.bottom>b.top-g;
 const intersect=(a,b)=>rect(Math.max(a.left,b.left),Math.max(a.top,b.top),Math.min(a.right,b.right),Math.min(a.bottom,b.bottom));
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function screen(){return rect(2,2,root.innerWidth-2,root.innerHeight-2);}
 function visibleRect(n,dialog){
  if(!n?.isConnected||n.closest('[hidden],.nautic-control-hidden,.nautic-sav-layer'))return null;
  const owner=n.closest('dialog');
  if(dialog?owner!==dialog:!!owner)return null;
  let r=intersect(n.getBoundingClientRect(),screen());
  if(r.width<=2||r.height<=2)return null;
  for(let el=n;el&&el!==doc.body;el=el.parentElement){
   const style=root.getComputedStyle(el);
   if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse')return null;
   if(el!==n&&/(auto|scroll|hidden|clip)/.test(style.overflow+' '+style.overflowY+' '+style.overflowX)){
    const c=el.getBoundingClientRect();
    if(c.width&&c.height)r=intersect(r,c);
   }
   if(r.width<=2||r.height<=2)return null;
  }
  return r;
 }
 function gap(a,b){return Math.hypot(Math.max(a.left-b.right,b.left-a.right,0),Math.max(a.top-b.bottom,b.top-a.bottom,0));}
 // The rectangle is the touch target, not merely the yellow visible label.
 function large(entry){
  const n=entry.node,r=entry.r;
  return !!n&&r.width>=54&&r.height>=39&&!n.matches('input,select,textarea,#mapWrap')&&
   n.matches('button,[role="button"],.card,.camCard,.gauge,.map-camera-view');
 }
 function candidates(r,w,h){
  const out=[],seen=new Set(),add=(x,y)=>{
   x=Math.round(x);y=Math.round(y);const k=x+':'+y;
   if(!seen.has(k)){seen.add(k);out.push(rect(x,y,x+w,y+h));}
  };
  const xs=[r.right-w,r.left,(r.left+r.right-w)/2],ys=[r.top,r.bottom-h,(r.top+r.bottom-h)/2];
  for(const d of [1,4,8,14,22,32]){
   for(const x of xs){add(x,r.top-h-d);add(x,r.bottom+d);}
   for(const y of ys){add(r.right+d,y);add(r.left-w-d,y);}
   add(r.right+d,r.top-h-d);add(r.left-w-d,r.bottom+d);
  }
  return out;
 }
 function place(target,blocks,used,bounds){
  const r=target.r,isLarge=large(target);
  const own=blocks.filter(b=>b.node!==target.node&&!b.node?.contains(target.node)&&b.node?.id!=='mapWrap');
  const native=blocks.filter(b=>!b.node);
  const within=p=>p.left>=bounds.left&&p.right<=bounds.right&&p.top>=bounds.top&&p.bottom<=bounds.bottom;
  const clear=p=>within(p)&&!used.some(b=>overlap(p,b,1))&&!native.some(b=>overlap(p,b.r,1));
  const distinct=p=>!overlap(p,r,1)&&!own.some(b=>overlap(p,b.r,1));
  const anchor=(w,h)=>rect(clamp(r.right-w-1,bounds.left,bounds.right-w),clamp(r.top+1,bounds.top,bounds.bottom-h),clamp(r.right-1,bounds.left+w,bounds.right),clamp(r.top+1+h,bounds.top+h,bounds.bottom));
  const near=(p,a)=>Math.hypot(p.left-a.left,p.top-a.top);
  const sizes=[[36,34],[34,32],[30,30],[26,26],[22,22],[18,18]];
  // Align compact header controls and the chart rail on their true centreline.
  // Reserve the help button, clock and battery strip before placing any markers.
  if(headerAnchors.has(target.id)||mapAnchors.has(target.id)&&target.node?.closest('#mapWrap')){
   for(const [w,h] of headerAnchors.has(target.id)?[[34,24],[30,22],[26,22]]:sizes.slice(0,4)){
    const x=Math.round((r.left+r.right-w)/2),y=Math.round((r.top+r.bottom-h)/2),p=rect(x,y,x+w,y+h);
    if(clear(p)&&!own.some(b=>b.node?.id==='nauticSavHelp'&&overlap(p,b.r,1)))return p;
   }
  }
  // The sonar controls remain independently clickable in SAV mode. Their
  // numbers occupy the intentional gap rather than covering either button.
  if(sonarAnchors.has(target.id)&&target.node?.closest('.sondeur-tools')){
   const bar=target.node.closest('.sondeur-tools').getBoundingClientRect();
   const separate=target.id==='sondeurToggle'||target.id==='sondeurOptions';
   for(const [w,h] of [[32,28],[28,26],[24,24],[20,22]]){
    const y=Math.round((bar.top+bar.bottom-h)/2),cx=(r.left+r.right)/2;
    const offsets=target.id==='sondeurToggle'?[r.right+2]:target.id==='sondeurOptions'?[r.left-w-2]:target.id==='sondeurTemperature'||target.id==='sondeurDepth'?[r.right+2,r.left-w-2,cx-w/2]:[cx-w/2];
    for(const x0 of offsets){const x=Math.round(clamp(x0,bounds.left,bounds.right-w));const p=rect(x,y,x+w,y+h);if(clear(p)&&(!separate||distinct(p)))return p;}
   }
   if(separate){
    for(const [w,h] of sizes){
     const p=candidates(r,w,h).filter(p=>clear(p)&&distinct(p)).sort((p,q)=>gap(p,r)-gap(q,r))[0];
     if(p)return p;
    }
    return null;
   }
  }
  if(labelAnchors.has(target.id)&&target.node?.closest('#mapWrap')){
   for(const [w,h] of [[34,28],[30,26],[26,24],[22,22]]){
    const x=Math.round(target.id==='nauticMapScale'?r.left-w-3:r.right+3),y=Math.round((r.top+r.bottom-h)/2),p=rect(x,y,x+w,y+h);
    if(clear(p)&&distinct(p))return p;
   }
  }
  // The chart's own number belongs INSIDE the chart, not on the card above it.
  if(target.id==='mapWrap'){
   for(const [w,h] of sizes.slice(0,4)){
    for(const dy of [4,12,24,40,58,80,110]){
     for(const dx of [4,12,26,44,66]){
      const p=rect(r.left+dx,r.top+dy,r.left+dx+w,r.top+dy+h);
      if(p.right<=r.right&&p.bottom<=r.bottom&&clear(p)&&!own.some(b=>overlap(p,b.r,1)))return p;
     }
    }
   }
  }
  // Large controls claim the upper-right corner first, even on a native video tile.
  if(isLarge){
   for(const [w,h] of sizes.slice(0,4)){
    const p=anchor(w,h);
    if(clear(p))return p;
    // A nested control or another SAV number may occupy the exact corner.
    for(const delta of [4,8,12,16,22,30]){
     for(const [dx,dy] of [[-delta,0],[0,delta],[-delta,delta]]){
      const q=rect(p.left+dx,p.top+dy,p.right+dx,p.bottom+dy);
      if(clear(q)&&q.right<=r.right+1&&q.top<r.bottom)return q;
     }
    }
   }
  }
  // Prefer a nearby free space for small objects, with a large independent touch area.
  for(const [w,h] of sizes.slice(0,3)){
   const a=anchor(w,h);
   const p=candidates(r,w,h).filter(p=>clear(p)&&distinct(p)).sort((p,q)=>gap(p,r)-gap(q,r)||near(p,a)-near(q,a))[0];
   if(p)return p;
  }
  // No hiding: a SAV touch now wins over the underlying control. Keep the badges
  // themselves separate so each identifier can always be selected.
  for(const [w,h] of sizes){
   const a=anchor(w,h);
   if(clear(a))return a;
   const nearPoints=candidates(r,w,h).filter(clear).sort((p,q)=>gap(p,r)-gap(q,r)||near(p,a)-near(q,a));
   if(nearPoints.length)return nearPoints[0];
  }
  for(const [w,h] of sizes){
   const a=anchor(w,h),free=[];
   for(let y=bounds.top;y+h<=bounds.bottom;y+=Math.max(4,Math.floor(h/2)))for(let x=bounds.left;x+w<=bounds.right;x+=Math.max(4,Math.floor(w/2))){
    const p=rect(x,y,x+w,y+h);
    if(clear(p))free.push(p);
   }
   if(free.length)return free.sort((p,q)=>gap(p,r)-gap(q,r)||near(p,a)-near(q,a))[0];
  }
  // A pathological full screen must never bury the help toggle or create two
  // conflicting touch targets. Only omit a badge if no safe placement exists.
  return null;
 }
 function makeLayer(host){
  layer?.remove();badges.clear();lastKey='';nativeKey='';
  layer=doc.createElement('div');layer.className='nautic-sav-layer';layer.setAttribute('role','region');layer.setAttribute('aria-label','Numéros SAV');
  lines=doc.createElementNS('http://www.w3.org/2000/svg','svg');lines.setAttribute('class','nautic-sav-lines');lines.setAttribute('aria-hidden','true');
  layer.append(lines);host.append(layer);
 }
 function marker(entry,p,native){
  let b=badges.get(entry.id);
  if(!b){
   b=doc.createElement('button');b.type='button';b.className='nautic-sav-chip';b.dataset.savId=entry.id;b.dataset.savNumber=String(entry.number);
   const label=doc.createElement('span');label.className='nautic-sav-label';label.textContent=String(entry.number);b.append(label);b.title=describe(entry.id);b.setAttribute('aria-label','SAV '+entry.number+' : '+describe(entry.id));
   b.onclick=e=>{e.preventDefault();e.stopPropagation();choose(entry.number,entry.id);};
   for(const event of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','dblclick','contextmenu'])b.addEventListener(event,e=>e.stopPropagation());
   layer.append(b);badges.set(entry.id,b);
  }
  if(p){
   b.hidden=false;Object.assign(b.style,{left:p.left+'px',top:p.top+'px',width:p.width+'px',height:p.height+'px',visibility:native?'hidden':'visible',pointerEvents:native?'none':''});
   // A leader makes ambiguous nearby badges attributable without covering the real control.
   const cx=(p.left+p.right)/2,cy=(p.top+p.bottom)/2,r=entry.r;
   const ex=clamp(cx,r.left,r.right),ey=clamp(cy,r.top,r.bottom);
   if(!large(entry)&&!overlap(p,r)&&Math.hypot(ex-cx,ey-cy)>4){
    const line=doc.createElementNS('http://www.w3.org/2000/svg','line');
    for(const [key,value] of Object.entries({x1:cx,y1:cy,x2:ex,y2:ey}))line.setAttribute(key,String(value));
    lines.append(line);
   }
  }else b.hidden=true;
 }
 function render(list){
  if(list)entries=list;
  const dialog=currentDialog();ensureDialogHelp(dialog);
  if(!active||capturePending)return;
  const host=dialog||doc.body;
  if(!layer||layer.parentElement!==host){
   context?.classList.remove('nautic-sav-context');context=dialog;context?.classList.add('nautic-sav-context');
   makeLayer(host);signalNative(true,!dialog);
  }
  const surface=screen();
  const dialogRect=dialog?.getBoundingClientRect(),bounds=dialogRect?.width&&dialogRect?.height?intersect(surface,dialogRect):surface;
  const visibleEntries=entries.filter(e=>!omitted.has(e.id)).map(e=>{
   // Target the actual phone button under its canonical number 35, without a second 811.
   const node=e.id==='nauticCallsSlot'?(doc.getElementById('dashboardPhone')||e.node):e.node;
   const r=e.id==='mapWrap'?(visibleRect(doc.getElementById('nauticVectorMap'),dialog)||visibleRect(doc.getElementById('map'),dialog)||visibleRect(node,dialog)):visibleRect(node,dialog);
   return {...e,node,r};
  }).filter(e=>e.r);
  const blocks=[...new Set([...doc.querySelectorAll(selector),...visibleEntries.map(e=>e.node)])].filter(node=>!decorativeBlocks.has(node.id)).map(node=>({node,r:visibleRect(node,dialog)})).filter(b=>b.r);
  // The battery remains visible without a badge. Avoid the actual thin top strip,
  // the clock and the always-accessible ? button, even in a dense fallback.
  if(!dialog){
   if(root.NauticAndroid)blocks.push({node:null,r:rect(root.innerWidth-75,0,root.innerWidth,15)});
   for(const id of ['clock','nauticSavHelp']){const r=visibleRect(doc.getElementById(id),dialog);if(r)blocks.push({node:null,r});}
  }else{
   const r=visibleRect(dialog.querySelector('.nautic-sav-dialog-help'),dialog);if(r)blocks.push({node:null,r});
  }
  const key=visibleEntries.map(e=>e.id+':'+[e.r.left,e.r.top,e.r.right,e.r.bottom].map(Math.round).join(',')).join('|')+';'+blocks.map(e=>[e.r.left,e.r.top,e.r.right,e.r.bottom].map(Math.round).join(',')).join('|')+';'+bounds.width+':'+bounds.height;
  if(key===lastKey)return;
  lastKey=key;lines.replaceChildren();
  const used=[],ids=new Set(),nativeMarkers=[];
  const native=!dialog&&typeof root.NauticAndroid?.setSavMarkers==='function';
  // Reserve the top-right corners before placing the smaller objects nearby.
  visibleEntries.sort((a,b)=>Number(headerAnchors.has(b.id))-Number(headerAnchors.has(a.id))||Number(sonarAnchors.has(b.id))-Number(sonarAnchors.has(a.id))||Number(labelAnchors.has(b.id))-Number(labelAnchors.has(a.id))||Number(large(b))-Number(large(a))||a.r.width*a.r.height-b.r.width*b.r.height||a.number-b.number);
  for(const entry of visibleEntries){
   const p=place(entry,blocks,used,bounds);
   if(p)used.push(p);
   marker(entry,p,native);ids.add(entry.id);
   if(native&&p)nativeMarkers.push({id:entry.id,number:entry.number,description:describe(entry.id),x:p.left,y:p.top,w:p.width,h:p.height});
  }
  for(const [id,b] of badges)if(!ids.has(id)){b.remove();badges.delete(id);}
  if(native){const payload=JSON.stringify({width:root.innerWidth,markers:nativeMarkers});if(payload!==nativeKey){nativeKey=payload;root.NauticAndroid.setSavMarkers(payload);}}

 }
 function schedule(){
  if(!active||capturePending||frame!==null)return;
  frame=root.requestAnimationFrame(()=>{frame=null;render();});
 }
 function show(){
  cancelLocation();
  if(active){render();return;}
  active=true;doc.getElementById('app')?.classList.add('nautic-sav-reveal');syncHelp();lastKey='';
  if(root.nauticNumberDashboard)root.nauticNumberDashboard();else render();
 }
 // The layer never handles pointer events except its number buttons. Normal scroll/touch
 // events remain untouched. Reposition when menus open or the visible screen scrolls.
 doc.addEventListener('scroll',schedule,{capture:true,passive:true});
 root.addEventListener('resize',schedule);
 doc.addEventListener('keydown',e=>{if(active&&e.key==='Escape'&&!doc.querySelector('dialog[open]'))hide();});
 const observer=new root.MutationObserver(changes=>{
  if(changes.some(c=>c.type==='attributes'&&c.target.matches('dialog'))){if(locationTarget)positionLocation();ensureDialogHelp(currentDialog());if(active)schedule();}
 });
 observer.observe(doc.body,{subtree:true,attributes:true,attributeFilter:['open']});
 // The index and future help share this read-only navigation path. Never click
 // the requested control: only explicitly known menu openers may be invoked.
 const get=id=>doc.getElementById(id);
 const wait=ms=>new Promise(resolve=>root.setTimeout(resolve,ms));
 const setOf=ids=>new Set(ids.split(' '));
 const mapOptions=setOf('chooseNoMap chooseVectorMap mapPitch mapTransparency mapShowScale mapWaterOnly mapPaletteChoice');
 const aisOptions=setOf('aisRadius aisAnimationSpeed aisRemotePoint aisFullDetails aisLightFlight aisReceptionDetail aisReceptionClear');
 const shopsOptions=setOf('shopsEnabled shopsRadius shopsRadiusValue shopsBakeries shopsFood missionCroissantStart');
 const sonarOptions=setOf('sonarPhoneBeam sonarPhoneConnect sonarPhoneControls sondeurDemoStart sondeurAlert sondeurAlertList sondeurAlpha sondeurAuto sondeurAxis sondeurBarColor sondeurBottomDetail sondeurCaution sondeurDemo sondeurDraft sondeurHullOutline sondeurLiveSmooth sondeurMax sondeurPeriod sondeurScene sondeurScrollSteps sondeurShimmer sondeurSimulationRate sondeurSunRays sondeurTempoMode sondeurTestEmail sondeurWaterSpace sondeurWaveBackground sondeurWaveColor sondeurWaveThickness sondeurWideMarks sondeurWidth');
 const sonarSettings=()=>{if(get('sondeurSettings')?.hidden)get('sondeurOptions')?.click();};
 const open=(name)=>()=>root.nauticLocatorOpeners?.[name]?.();
 function routeTo(id){
  if(id.startsWith('setting')||setOf('gpsMapRefresh toggleEmergency contactList dialogClose').has(id))return ['nauticSettingsButton'];
  if(mapOptions.has(id))return ['mapLayers'];
  if(aisOptions.has(id))return ['aisTrafficStatus'];
  if(shopsOptions.has(id))return ['mapShops'];
  if(id==='sondeurResetAlerts')return [sonarSettings,'sondeurAlertList'];
  if(id.startsWith('sonarDevice'))return [sonarSettings,'sonarPhoneControls'];
  if(sonarOptions.has(id))return [sonarSettings];
  if(id==='cityName')return ['nauticDestination','tripCity'];
  if(id==='savedRouteName')return ['nauticDestination','tripSave'];
  if(id==='showSavedRoutes')return ['nauticDestination','tripArchive'];
  if(/^nauticAccess(Air|Draught|Enabled|Width)$/.test(id))return ['nauticDestination','tripAccessible'];
  if(id==='nauticRefreshNotices')return ['nauticDestination',()=>{(get('tripNotices')||get('tripGroupNotices'))?.click();}];
  if(id.startsWith('trip')&&!setOf('tripWorkPoint tripReopenDate tripSaveClosure tripClearClosure').has(id))return ['nauticDestination'];
  if(id==='equipmentSearch')return [open('equipment')];
  if(setOf('emPhone emAction emContacts').has(id))return ['gpsCard'];
  if(setOf('emText emAttachPhoto smsSend').has(id))return [open('sms')];
  if(setOf('csvBtn eraseBtn recordBtn').has(id))return ['logCard'];
  if(setOf('saveFuel inHeatingActive').has(id))return ['fuelCard'];
  if(id==='nauticWeatherPopup')return ['weatherCard'];
  return null;
 }
 let locationGeneration=0,locationMarker=null,locationTimer=null,locationTarget=null;
 function cancelLocation(){
  locationGeneration++;root.clearTimeout(locationTimer);locationTimer=null;
  locationMarker?.remove();locationMarker=null;locationTarget=null;
  root.NauticAndroid?.hideLocatedObject?.();
 }
 function locationMessage(message){
  if(root.NauticAndroid?.objectLocationMessage){root.NauticAndroid.objectLocationMessage(message);return;}
  const note=doc.createElement('span');note.textContent=message;
  note.style.cssText='position:fixed;bottom:12px;left:8px;right:8px;padding:8px;color:white;background:#12384c;border-radius:7px;z-index:2147483647;pointer-events:none;text-align:center';
  (currentDialog()||doc.body).append(note);root.setTimeout(()=>note.remove(),3500);
 }
 function targetNode(id){return id==='nauticCallsSlot'?(get('dashboardPhone')||get(id)):get(id);}
 function available(n){
  if(!n?.isConnected||n.closest('[hidden],.nautic-control-hidden,.nautic-hidden'))return false;
  const dialog=currentDialog(),owner=n.closest('dialog');
  if(dialog?owner!==dialog:!!owner)return false;
  // Expand folded sections, without changing any saved preference or input.
  for(let el=n.parentElement;el;el=el.parentElement)if(el.matches('details:not([open])'))el.open=true;
  for(let el=n;el&&el!==doc.body;el=el.parentElement){
   const style=root.getComputedStyle(el);
   if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse')return false;
  }
  return true;
 }
 function positionLocation(){
  if(!locationTarget)return;
  const {node,number}=locationTarget,dialog=currentDialog(),r=visibleRect(node,dialog);
  if(!r){cancelLocation();return;}
  const bounds=dialog?intersect(screen(),dialog.getBoundingClientRect()):screen(),w=40,h=25;
  const right=r.right+4,left=r.left-w-4;
  const x=clamp(right+w<=bounds.right?right:left>=bounds.left?left:r.right-w,bounds.left,Math.max(bounds.left,bounds.right-w));
  const y=clamp(right+w<=bounds.right||left>=bounds.left?r.top:r.top-h-4>=bounds.top?r.top-h-4:r.bottom+4,bounds.top,Math.max(bounds.top,bounds.bottom-h));
  if(!dialog&&root.NauticAndroid?.showLocatedObject){
   root.NauticAndroid.showLocatedObject(number,x,y,root.innerWidth);return;
  }
  if(!locationMarker){
   locationMarker=doc.createElement('span');locationMarker.className='nautic-locate-marker';locationMarker.textContent=String(number);
   locationMarker.setAttribute('role','status');
   locationMarker.style.cssText='position:fixed!important;z-index:2147483647!important;pointer-events:none!important;display:flex;align-items:center;justify-content:center;width:40px;height:25px;border:1px solid #6a5400;border-radius:5px;background:#ffe24be8;color:#15202a;font:bold 13px sans-serif;box-shadow:0 2px 6px #0006;box-sizing:border-box';
   (dialog||doc.body).append(locationMarker);
  }
  locationMarker.style.left=x+'px';locationMarker.style.top=y+'px';
 }
 async function locateObject(value){
  cancelLocation();hide();const generation=locationGeneration;
  const registry=root.NauticObjectNumbers||{},key=String(value);
  const id=Object.prototype.hasOwnProperty.call(registry,key)?key:Object.keys(registry).find(k=>String(registry[k])===key);
  if(!id){locationMessage('Numéro non répertorié.');return false;}
  const number=registry[id],unavailable=()=>{locationMessage('N° '+number+' : objet indisponible dans la situation actuelle.');return false;};
  let node=targetNode(id);
  if(!available(node)){
   const dialog=currentDialog();
   if(dialog?.querySelector('#settingsSave.nautic-dirty')){locationMessage('Enregistre ou ferme les paramètres avant de changer de menu.');return false;}
   if(id==='nativeNotesCarry'||id==='batteryIndicator'){
    if(dialog)dialog.close();
    if(root.NauticAndroid?.locateNativeObject){root.NauticAndroid.locateNativeObject(id);return true;}
    return unavailable();
   }
   const route=routeTo(id);
   // Dashboard controls may be visible once the unrelated popup is closed.
   if(dialog&&(route||node&&!node.closest('dialog')))dialog.close();
   if(!available(targetNode(id))&&route){
    for(const step of route){
     if(generation!==locationGeneration)return false;
     if(typeof step==='function')step();
     else if(get(step))get(step).click();
     else break;
     await wait(80);
     if(available(targetNode(id)))break;
    }
   }
   node=targetNode(id);
  }
  if(generation!==locationGeneration)return false;
  if(!available(node))return unavailable();
  node.scrollIntoView?.({block:'center',inline:'nearest',behavior:'auto'});
  await wait(50);
  if(generation!==locationGeneration)return false;
  if(!visibleRect(node,currentDialog()))return unavailable();
  locationTarget={node,number};positionLocation();
  locationTimer=root.setTimeout(cancelLocation,5000);
  return true;
 }
 doc.addEventListener('scroll',()=>{if(locationTarget)positionLocation();},{capture:true,passive:true});
 root.addEventListener('resize',()=>{if(locationTarget)positionLocation();});
 root.nauticLocateObject=locateObject;
  root.NauticSAV={describe,render,show,hide,isActive:()=>active,place};
 root.nauticShowSavIndex=()=>{
  cancelLocation();hide();const list=Object.entries(root.NauticObjectNumbers||{}).map(([id,number])=>({id,number,description:describe(id)})).sort((a,b)=>a.number-b.number);
  root.NauticAndroid?.openSavIndex?.(JSON.stringify(list));
 };
 root.nauticShowSavNumbers=show;
 root.nauticHideSavNumbers=hide;
 root.nauticChooseSavNumber=id=>{const entry=entries.find(e=>e.id===id);if(entry)choose(entry.number,entry.id);};
 root.nauticToggleSavNumbers=()=>active?hide():show();
 installHelp();
 signalNative(false,false); // A WebView reload never leaves a native number visible.
})(globalThis);
