/* Local, reviewed UI strings. No external translation and no mutation of user data.
   Object names and their help remain in NauticCatalog. This lexicon covers
   the actual shorter labels, menu sentences and live status prefixes. */
(function(root){
 const catalog=root.NauticCatalog,doc=root.document;if(!catalog||!doc)return;
 const pairs=[
 ['Paramètres','Settings'],['Enregistrer','Save'],['✓ Enregistré','✓ Saved'],['● Enregistrer','● Save'],['Fermer','Close'],['Quitter','Exit'],['Annuler','Cancel'],['Retour','Back'],['Tout déplier','Expand all'],['Tout replier','Collapse all'],['Oui','Yes'],['Non','No'],['Activer','Enable'],['Désactiver','Disable'],['▶ Activer','▶ Enable'],['▶ Veille','▶ Watch'],['● Veille active','● Watch active'],['Connexion…','Connecting…'],['Positionnement…','Positioning…'],
 ['Apparence et disposition','Appearance and layout'],['Modèle de présentation','Layout template'],['Manœuvres — caméras agrandies','Manoeuvring — enlarged cameras'],['Personnalisé','Custom'],['↔ Déplacer les panneaux','↔ Rearrange panels'],['Thème','Theme'],['Nautic bleu','Nautic blue'],['Jour clair','Light day'],['Nuit rouge','Red night'],['Contraste élevé','High contrast'],['Couleurs personnalisées','Custom colours'],['Couleur principale','Main colour'],['Fond des panneaux','Panel background'],['Fond','Background'],['Dégradé','Gradient'],['Fond marin','Seabed'],['Panneaux translucides','Translucent panels'],['Forme des boutons','Button shape'],['Arrondis','Rounded'],['Carrés / plats','Square / flat'],['Ronds','Round'],['Contours seuls','Outline only'],['Transparence du tableau de bord','Dashboard transparency'],['Animation après 10 secondes sans action','Animate after 10 seconds of inactivity'],['Mesurer le coût des effets · 54 secondes','Measure effects overhead · 54 seconds'],['Dernière mesure','Last measurement'],['Journal des opérations','Operation log'],['Amplitude du fond marin','Seabed movement amplitude'],['Vitesse du mouvement','Movement speed'],['Variation de transparence','Transparency variation'],['Carte liée au 703 : 15 points d’opacité supplémentaires (désactivé : carte opaque)','Chart linked to 703: 15 additional opacity points (off: opaque chart)'],['Écartement des boutons','Button spacing'],['Taille générale','Overall size'],['Hauteur de l’écran central','Central display height'],['0 % : disposition habituelle. Réduit d’abord les espaces verticaux entre les rangées et autour de la carte, puis légèrement la hauteur des boutons.','0%: usual layout. First reduces vertical gaps between rows and around the chart, then slightly reduces button heights.'],['Nautic accepte le redimensionnement Android. Le mode fenêtre flottante dépend du téléphone.','Nautic supports Android resizing. Floating-window mode depends on the phone.'],
 ['Tableau de bord','Dashboard'],['Carte · GPS','Chart · GPS'],['Rafraîchissement du point GPS','GPS position refresh'],['Cadence d’affichage de la position sur la carte, selon les relevés GPS disponibles.','Chart position refresh rate, subject to available GPS fixes.'],['Mon Bateau · localisation','My Boat · location'],['Position utilisée pour la météo et les informations locales','Position used for weather and local information'],['GPS actuel','Current GPS'],['Point GPS mémorisé','Saved GPS point'],['Latitude mémorisée (de −90 à 90)','Saved latitude (−90 to 90)'],['Longitude mémorisée (de −180 à 180)','Saved longitude (−180 to 180)'],['Mémoriser ma position actuelle','Save my current position'],['La photo du port et les données du bief sont affichées seulement avec le choix Châtillon.','The harbour photo and canal-reach data appear only when Châtillon is selected.'],['Seuil de déplacement confirmé (m)','Confirmed movement threshold (m)'],['Arrêt prolongé (minutes)','Prolonged stop (minutes)'],['Carte et ouvrages fluviaux','Chart and waterway facilities'],['Base partagée de navigation (adresse HTTPS, facultative)','Shared navigation database (optional HTTPS address)'],['Les lots sont conservés sur cet appareil. Sans base partagée configurée : recherche externe, une zone à la fois. Les informations VNF actuelles restent à revérifier.','Data batches are stored on this device. Without a shared database: external search, one area at a time. Current VNF information still needs checking.'],['Moteur de carte','Chart engine'],['Aucun fond de carte','No chart background'],['MapLibre · libellés horizontaux','MapLibre · horizontal labels'],['Carte classique · retour arrière','Classic chart · fallback'],['MapLibre utilise le fond vectoriel OpenFreeMap. Si le chargement ou WebGL échoue, aucun autre fond n’est imposé. Les réglages classiques sont conservés.','MapLibre uses the OpenFreeMap vector background. If loading or WebGL fails, no other chart is forced. Classic settings are retained.'],['Afficher les ouvrages fluviaux OpenStreetMap','Show OpenStreetMap waterway facilities'],['Taille des pictogrammes','Symbol size'],['Ouvrages à positionner','Facilities to display'],['Écluses','Locks'],['Ports et marinas','Ports and marinas'],['Haltes et amarrages','Stops and moorings'],['Ponts','Bridges'],['Barrages','Dams'],['Seuils','Weirs'],['Tunnels','Tunnels'],['Cales de mise à l’eau','Slipways'],['Panneaux de navigation','Navigation signs'],['Points d’alerte du sondeur','Sounder alert points'],['Rayon d’affichage autour du bateau (km, de 1 à 100)','Display radius around the boat (km, 1 to 100)'],['Sélection autour du bateau, dans toutes les directions. Au-delà de 10 km, les points lointains utilisent des données allégées et des distances à vol d’oiseau. Actualisation après progression ; cache local. Les distances par le réseau ne désignent pas un itinéraire choisi : bifurcations à confirmer. Sans raccordement, distance à vol d’oiseau explicitement indiquée.','Selection around the boat in all directions. Beyond 10 km, distant points use simplified data and straight-line distances. Refresh after travel; local cache. Network distances are not a selected route: check junctions. If no connection exists, straight-line distance is explicitly indicated.'],
 ['Bateau','Boat'],['Nom du bateau','Boat name'],['Téléphone de rappel (inclus dans les SMS)','Callback phone number (included in SMS)'],['Carburant estimé consommé','Estimated fuel used'],['Appels','Calls'],['Mode d’appel','Call mode'],['Domaine SIP fourni par l’opérateur','SIP domain supplied by the provider'],['Autoriser le SIP pour les secours si mon opérateur confirme la prise en charge','Allow SIP for emergency calls if my provider confirms support'],['Configure une application SIP Android avec un abonnement permettant les appels vers les fixes et mobiles. Confirme auprès de ton opérateur l’acheminement des secours et la localisation de l’appelant. Le 114 par SMS conserve son propre parcours.','Configure an Android SIP app with a plan supporting landline and mobile calls. Confirm emergency routing and caller location with your provider. SMS to 114 retains its own process.'],['Mode TEST actif','TEST mode active'],['Mode RÉEL actif','LIVE mode active'],['Basculer TEST / RÉEL (code)','Switch TEST / LIVE (code)'],['Analyse du réseau local','Local network scan'],['🔌 Prises','🔌 Smart plugs'],['🔎 Analyser le réseau Wi-Fi','🔎 Scan Wi-Fi network'],['Aucune adresse ne sera remplacée sans validation.','No address will be replaced without confirmation.'],['Prises intelligentes — libellés et adresses','Smart plugs — labels and addresses'],['Libellé','Label'],['Adresse IP locale','Local IP address'],["Ces paramètres préparent la connexion locale Tuya. Les interrupteurs ne seront activés qu'après validation du protocole de commande.",'These settings prepare a local Tuya connection. Switches are enabled only after validation of the control protocol.'],
 ['Caméras — réglages indépendants','Cameras — individual settings'],['Simulation : utiliser la caméra 42 si la 41 ou la 43 est sans adresse','Simulation: use camera 42 if camera 41 or 43 has no address'],['Appui de plus d’une seconde pour zoomer sur un point, puis simple toucher pour revenir. Double-touche une vidéo pour la relancer. Pince pour zoomer, puis glisse pour déplacer l’image. En paysage, touche le médaillon pour inverser les vues.','Press for over one second to zoom in at a point, then tap to return. Double-tap video to restart. Pinch to zoom, then drag to pan. In landscape, tap the inset to switch views.'],['Nom du panneau','Panel name'],['Application','App'],['Flux réseau','Network stream'],['Autre application Android','Other Android app'],['Paquet Android','Android package'],['Lien profond (facultatif)','Deep link (optional)'],['Adresse RTSP / MJPEG / HTTP','RTSP / MJPEG / HTTP address'],['Identifiants locaux RTSP','Local RTSP credentials'],['🖼 Image du panneau','🖼 Panel image'],['🔎 Tester les activités Android','🔎 Test Android activities'],['Hauteur d’eau','Water level'],['Saisir un relevé de hauteur d’eau','Enter a water level reading'],['Liaison avec une jumelle distante','Remote companion connection'],['Configurer / activer la liaison','Configure / enable connection'],['Module préparatoire : appareil à bord et appareil distant, relais HTTPS à configurer. États et dernières alertes uniquement.','Preparatory module: onboard and remote devices, HTTPS relay to configure. Status and latest alerts only.'],['Alertes des caméras','Camera alerts'],['Choisis les types reçus pour chaque veille. Active ou arrête ensuite la veille depuis son bouton sur l’accueil. Seuls les événements transmis par la caméra peuvent déclencher une alerte.','Choose the alert types for each watch. Then start or stop it using its dashboard button. Only events received from the camera can trigger an alert.'],['Trématage · caméra mobile','Overtaking · movable camera'],['Son d’alerte','Alert sound'],['Cloche','Bell'],['Klaxon du bateau','Boat horn'],['Silencieux','Silent'],['▶ Écouter','▶ Listen'],['Véhicule','Vehicle'],['Personne','Person'],['Mouvement général','General motion'],['Mouvement général peut aussi signaler des remous ou de la végétation. Aucun type coché : aucune alerte pour cette veille.','General motion may also detect water turbulence or vegetation. If no type is selected, this watch sends no alerts.'],['Contacts locaux et personnels','Local and personal contacts'],['Une ligne par contact : nom ; numéro ; motif. Contacts personnels : appels téléphoniques uniquement.','One line per contact: name; number; reason. Personal contacts: telephone calls only.'],['Choisir les cartes','Choose charts'],['Rétablir les boutons','Reset buttons'],
 ['Sonde','Sounder'],['Sondeur','Depth sounder'],['Liaison SonarPhone SP200A','SonarPhone SP200A connection'],['Liaison arrêtée','Connection stopped'],['Faisceau','Beam'],['20° · étroit','20° · narrow'],['40° · large','40° · wide'],['Connecter le SP200A','Connect SP200A'],['Déconnecter le SP200A','Disconnect SP200A'],['Démonstration sans sonde','Demonstration without transducer'],['Arrêter la démonstration','Stop demonstration'],['Commandes et trames du SP200A…','SP200A controls and frames…'],['Rester connecté au Wi-Fi SonarPhone. Mesure reçue sous la sonde, sans correction d’inclinaison ni d’immersion.','Stay connected to SonarPhone Wi-Fi. Readings are taken below the transducer, without tilt or immersion correction.'],['Profondeur et seuils','Depth and thresholds'],['Échelle graphique · profondeur maximale','Graph scale · maximum depth'],['Prudence · seuil de notification','Caution · notification threshold'],['Tirant d’eau','Draught'],['Seuil d’alerte','Alert threshold'],['Fond automatique au seuil de prudence','Automatic bottom at the caution threshold'],['Affichage','Display'],['Transparence','Transparency'],['Position du relevé','Reading position'],['Largeur','Width'],['Couleur des barres','Bar colour'],['Selon les seuils','By thresholds'],['Noir','Black'],['Gris neutre très foncé','Very dark neutral grey'],['Bleu très foncé','Very dark blue'],['Vert très foncé','Very dark green'],['Ligne de coque','Hull outline'],['Pierres et végétation sur l’historique','Stones and vegetation on history'],['Vision sous-marine','Underwater view'],['Photo d’origine','Original photo'],['Eau claire','Clear water'],['Eau profonde','Deep water'],['Surface bleue','Blue surface'],['Voile d’ondes sur la carte','Wave overlay on chart'],['Désactivé','Off'],['Ondes fines','Fine waves'],['Ondes larges','Wide waves'],['Vert diffus','Diffuse green'],['Rayons du soleil','Sun rays'],['Scintillement du fond','Bottom shimmer'],['Vue et cadence','View and timing'],['Vue','View'],['Barres','Bars'],['Relief','Relief'],['Repères sur toute la largeur','Full-width markers'],['Espace d’eau','Water space'],['Couleur des ondes','Wave colour'],['Blanc perle','Pearl white'],['Bleu','Blue'],['Vert','Green'],['Épaisseur des ondes','Wave thickness'],['Vitesse de simulation','Simulation speed'],['Lisser les transitions du graphique réel','Smooth live graph transitions'],['Défilement','Scrolling'],['Lissé','Smoothed'],['Pas de temps graphique','Graph time step'],['Selon la réception','From received data'],['Fixé','Fixed'],['Pas temporel','Time step'],['Alertes sur la carte','Alerts on the chart'],['Courriel de test','Test email'],['Ton adresse','Your address'],
 ['Destination','Destination'],['Annuler le choix','Cancel selection'],['Itinéraire fluvial','Waterway route'],['Itinéraire routier','Driving route'],['Itinéraire à pied','Walking route'],['Itinéraire vers le dernier point touché','Route to last selected point'],['Rechercher une ville','Search for a town'],['Trajets enregistrés','Saved routes'],['Points de gabarit limitants','Restrictive dimensions'],['Voies accessibles','Accessible waterways'],['Effacer les tracés verts','Clear green tracks'],['Masquer les trajets sélectionnés','Hide selected routes'],['Avis de navigation','Navigation notices'],['Voir le parcours','View route'],['Choisir le départ sur la carte','Choose start on chart'],['Relancer le calcul','Recalculate'],['Mémoriser ce trajet','Save this route'],['Mémoriser le trajet','Save route'],['Signaler un tronçon fermé','Report a closed section'],['Effacer le trajet','Clear route'],['Nom','Name'],['Commune française','French town'],['Rechercher','Search'],['Fermeture du tronçon','Section closure'],['Date de réouverture','Reopening date'],['Enregistrer la fermeture','Save closure'],['Supprimer la fermeture','Remove closure'],['Enregistrer le trajet','Save route'],['Tirant d’air','Air draught'],['Hors gabarit','Outside size limits'],['Ouvrage fluvial','Waterway facility'],['Ouvrages autour du bateau','Facilities around the boat'],['Ouvrages autour du point choisi','Facilities around the selected point'],['Actualiser','Refresh'],['Site web','Website'],['Appeler','Call'],
 ['COURANT ESTIMÉ','ESTIMATED CURRENT'],['Réception et journal','Reception and log'],['Bateaux et projections','Vessels and predictions'],['Tracés','Trails'],['Rencontres et Trématage','Encounters and overtaking'],['AIS expérimental · veille locale 10 km (Open Waters)','Experimental AIS · local watch 10 km (Open Waters)'],['Transparence du bateau fantôme','Ghost vessel transparency'],['Transparence des lignes fantômes','Ghost line transparency'],['Afficher les tracés arrière','Show rear trails'],['Parcours de bacs / navettes appris et mémorisés','Learned and saved ferry routes'],['Nouveau bateau en mouvement · alertes groupées','New moving vessel · grouped alerts'],['Entourage sombre des lignes','Dark line outlines'],['Lignes en pointillés serrés','Closely dashed lines'],['Rattrapage visuel rapide à réception','Fast visual catch-up on reception'],['Charger aussi les positions déjà anciennes à la connexion','Also load older positions on connection'],['Parcours de navettes mémorisés','Saved ferry routes'],['Survie du fantôme sans nouveau relevé','Ghost retention without a new report'],['Aucun déplacement confirmé dans le périmètre.','No confirmed movement in this area.'],['Ancien','Old'],['Type inconnu','Unknown type'],['Distance inconnue','Unknown distance'],['Vitesse inconnue','Unknown speed'],['Dimensions inconnues','Unknown dimensions'],['S’approche','Approaching'],['S’éloigne','Moving away'],['À l’arrêt','Stopped'],['Navette probable','Likely ferry'],['Ancrage ?','Possible anchorage'],['Immobile','Stationary'],['Pêche','Fishing'],['Remorquage','Towing'],['Remorquage de grand convoi','Large tow'],['Dragage / travaux sous-marins','Dredging / underwater works'],['Opérations de plongée','Diving operations'],['Militaire','Military'],['Voilier','Sailing vessel'],['Plaisance à moteur','Motor pleasure craft'],['Pilotage','Pilot vessel'],['Recherche et sauvetage','Search and rescue'],['Service portuaire','Harbour service'],['Lutte antipollution','Pollution control'],['Police / contrôle','Law enforcement'],['Transport médical','Medical transport'],['Navire non combattant','Non-combatant vessel'],['Navire à effet de sol','Wing-in-ground craft'],['Navire à grande vitesse','High-speed craft'],['Passagers','Passengers'],['Navire-citerne','Tanker'],['Autre navire','Other vessel'],['non renseigné','Not reported'],
 ['Rayon AIS','AIS radius'],['AIS distant · 50 km','Remote AIS · 50 km'],['Fiches AIS','AIS vessel details'],['Animation','Animation'],['Carte simplifiée pendant les déplacements','Simplified chart during movement'],['Âge','Age'],['Dist.','Dist.'],['Type / état','Type / status'],['Aucun bateau reçu','No vessels received'],['Retour AIS','Back to AIS'],['Retour à la liste','Back to list'],['Journal des réceptions AIS','AIS reception log'],['Suivi AIS','AIS tracking'],['Activer le suivi AIS','Enable AIS tracking'],['Trajet estimé','Estimated route'],['TRAJET ESTIMÉ','ESTIMATED ROUTE'],['Remorqueur','Tug'],['Bateau passager','Passenger vessel'],['Navette','Ferry'],['Arrêt','Stopped'],['Manœuvre','Manoeuvring'],['Mouvement','Moving'],
 ['Carburant','Fuel'],['Conso.','Cons.'],['Autonomie','Range'],['Carburant avant déduction des consommations suivies (L)','Fuel before tracked consumption is deducted (L)'],['Capacité du réservoir (L)','Tank capacity (L)'],['Consommation de référence (L/h)','Reference consumption (L/h)'],['Chauffage actif','Heating active'],['Journal de bord','Logbook'],['Points enregistrés','Recorded points'],['Distance GPS estimée','Estimated GPS distance'],['Exporter CSV','Export CSV'],['Effacer les relevés','Clear readings'],['Vitesse GPS','GPS speed'],['Vitesse · maximum 30 km/h','Speed · maximum 30 km/h'],['Cap et orientation','Heading and orientation'],['Météo','Weather'],['En attente du GPS','Waiting for GPS'],['GPS en attente','Waiting for GPS'],['Météo indisponible · toucher pour réessayer','Weather unavailable · tap to retry'],['Météo indisponible. Vérifie la connexion, puis rouvre le panneau.','Weather unavailable. Check the connection, then reopen the panel.'],['Vent — prochaines 10 heures','Wind — next 10 hours'],['Ciel dégagé','Clear sky'],['Éclaircies','Sunny intervals'],['Ciel couvert','Overcast'],['Brouillard','Fog'],['Pluie','Rain'],['Neige','Snow'],['Averses','Showers'],['Orage','Thunderstorm'],['Trématage','Overtaking'],['Bâbord','Port'],['Tribord','Starboard'],['Caméra avant','Forward camera'],['Caméra latérale','Side camera'],['Caméra facultative','Optional camera'],['Toucher pour afficher / configurer','Tap to view / configure'],['Fond indisponible · tracé possible','Chart unavailable · route still possible'],['Commerces à proximité','Nearby shops'],['Afficher les commerces','Show shops'],['Rayon','Radius'],['Boulangeries','Bakeries'],['Commerces alimentaires','Food shops'],['GPS actuel','Current GPS'],['Itinéraire','Route']
 ];
 // Catalogue translations fill the unambiguous exact object names, explicit UI
 // entries override them when an actual button or field uses a different label.
 const frToEn=new Map();
 for(const row of catalog.records){const {fr,en}=row.translations;if(fr?.name&&en?.name)frToEn.set(fr.name,en.name);}
 for(const [fr,en] of pairs)frToEn.set(fr,en);
 const tr=(fr,en)=>catalog.language()==='en'?en:fr;
 function translate(value,lang=catalog.language(),context=''){
  if(lang!=='en'||typeof value!=='string'||!value.trim())return value;
  const lead=value.match(/^\s*/)[0],tail=value.match(/\s*$/)[0];const body=value.trim();
  const map=frToEn;
  let converted=map.get(body);
  if(converted===undefined&&body.endsWith(' :')){const base=body.slice(0,-2);const label=map.get(base);if(label!==undefined)converted=label+' :';}
  if(converted===undefined){
   if(context==='weatherTime')converted=body.replace(/^Vent (.+) · Raf\. (.+) km\/h · (.+)$/,'Wind $1 · Gust $2 km/h · $3');
   else if(context==='windDirection')converted=({O:'W',SO:'SW',NO:'NW'})[body];
   else if(context==='aisTrafficStatus')converted=body.replace(/\bpos\./g,'pos.').replace(/\bmouv\./g,'mov.').replace(/\banc\./g,'old').replace(/en mesure/g,'measuring').replace(/en attente/g,'waiting');
   else if(context==='nauticTidalStatus')converted=body.replace(/marée descendante/g,'falling tide').replace(/marée montante/g,'rising tide').replace(/courant non renseigné/g,'current not available').replace(/Courant estim\./g,'Est. current').replace(/flot vers amont/g,'flood upstream').replace(/jusant vers aval/g,'ebb downstream').replace(/étale probable/g,'likely slack water').replace(/renverse/g,'turn').replace(/\bBM\b/g,'LW').replace(/\bPM\b/g,'HW');
   else if(/^Caméra \d+$/.test(body))converted=body.replace('Caméra','Camera');
   else if(/^Prise \d+$/.test(body))converted=body.replace('Prise','Plug');
  }
  return converted===undefined?value:lead+converted+tail;
 }
 const source=new WeakMap(),attrs=new WeakMap();
 function textNode(node){
  const parent=node.parentElement;if(!parent||parent.closest('script,style,textarea,input,svg,canvas,[contenteditable],td,#settingLanguage,[data-work],[data-sign],#aisDetailFields,#aisDetailList,#savedRoutesList,#settingNetworkReport'))return;
  // Only short UI captions / known dynamic readouts; user names and form
  // values are not interpreted as translatable prose.
  if(!parent.closest('button,label,option,summary,h1,h2,h3,h4,th,p,small,strong,output,[data-i18n],#connection,#mapFallback,#mapGps,#windDirection,#weatherTime,#weatherLabel,#aisTrafficStatus,#nauticTidalStatus,#trematageState,#nauticDestination,#sondeurTitle,#sonarPhoneStatus,#settingAisTrafficState'))return;
  const prev=source.get(node);const original=prev&&node.data===prev.last?prev.original:node.data;
  const next=translate(original,catalog.language(),parent.id);
  if(next!==node.data){source.set(node,{original,last:next});node.data=next;}
 }
 function attrNode(el){
  if(el.nodeType!==1)return;
  for(const name of ['title','aria-label','placeholder']){
   const value=el.getAttribute(name);if(!value)continue;
   const history=attrs.get(el)||{},prev=history[name];
   const original=prev&&value===prev.last?prev.original:value;
   let next=translate(original,catalog.language());
   // Stable dashboard icon labels are translated using their registered object.
   if(next===original&&catalog.language()==='en'&&name!=='placeholder'&&el.id&&catalog.lookup(el.id)&&el.closest('#app')&&!el.closest('#mapWrap')){
    next=catalog.text(el.id)||original;
   }
   if(next!==value){history[name]={original,last:next};attrs.set(el,history);el.setAttribute(name,next);}
  }
 }
 function scan(node){
  if(node.nodeType===3){textNode(node);return;}
  if(node.nodeType!==1)return;
  if(node.matches('script,style,textarea,svg,canvas,[contenteditable],td,#settingLanguage,[data-work],[data-sign],#aisDetailFields,#aisDetailList,#savedRoutesList,#settingNetworkReport'))return;
  attrNode(node);
  for(const child of node.childNodes)scan(child);
 }
 // Observe only the UI that contains labels, never the entire body or chart.
 const selector='#app .layout > .left,#app .gauges,#app .layout > .right,#connection,#mapFallback,#mapGps,#windDirection,#nauticDestination,#aisTrafficStatus,#nauticTidalStatus,#nauticTidalArrows,#nauticWaterwayStatus,.sondeur-tools,#sondeurSettings,.sondeur-replay,#dialog,#sonarDeviceDialog,#nauticWeatherPopup';
 let observed=new WeakSet(),observer,timer=0,fullRefresh=false;
 const pending=new Set(),limit=200;
 function translateAll(){for(const e of doc.querySelectorAll(selector))scan(e);}
 function schedule(){
  if(timer||catalog.language()!=='en')return;
  // Yield to input, rendering and GPS/AIS callbacks before translating again.
  timer=root.setTimeout(()=>{
   timer=0;if(catalog.language()!=='en')return;
   if(fullRefresh){fullRefresh=false;translateAll();}
   else for(const node of pending)if(node.isConnected)scan(node);
   pending.clear();
   // Discard our own synchronous DOM writes, not another observer's updates.
   observer.takeRecords();
  },50);
 }
 function enqueue(node){
  if(fullRefresh)return;
  pending.add(node);
  if(pending.size>limit){pending.clear();fullRefresh=true;}
 }
 function watch(){
  if(catalog.language()!=='en')return;
  for(const e of doc.querySelectorAll(selector)){
   if(!observed.has(e)){observed.add(e);observer.observe(e,{childList:true,subtree:true,characterData:true});enqueue(e);}
  }
  if(pending.size||fullRefresh)schedule();
 }
 function stopWatching(){
  observer.disconnect();observed=new WeakSet();
  if(timer)root.clearTimeout(timer);timer=0;pending.clear();fullRefresh=false;
 }
 function addFlags(){
  const brand=doc.querySelector('#app header .brand');if(!brand||doc.getElementById('nauticLanguageFlags'))return;
  const flags=doc.createElement('span');flags.id='nauticLanguageFlags';flags.setAttribute('role','group');flags.setAttribute('aria-label',tr('Langue','Language'));
  for(const [id,lang,flag] of [['nauticLanguageFrench','fr','🇫🇷'],['nauticLanguageEnglish','en','🇬🇧']]){
   const b=doc.createElement('button');b.type='button';b.id=id;b.dataset.language=lang;b.textContent=flag;
   b.onclick=()=>catalog.setLanguage(lang);flags.append(b);
  }
  const italic=brand.querySelector('i');if(italic)italic.after(flags);else brand.prepend(flags);
  placeFlags();updateFlags();
 }
 function placeFlags(){
  const flags=doc.getElementById('nauticLanguageFlags'),app=doc.getElementById('app'),brand=app?.querySelector('header .brand');
  if(!flags||!brand)return;
  if(doc.documentElement.classList.contains('nautic-flags-above')){
   if(flags.parentElement!==app)app.append(flags);
  }else if(flags.parentElement!==brand){
   const italic=brand.querySelector('i');if(italic)italic.after(flags);else brand.prepend(flags);
  }
 }
 function updateFlags(){
  const flags=doc.getElementById('nauticLanguageFlags');if(!flags)return;
  flags.setAttribute('aria-label',tr('Langue','Language'));
  for(const b of flags.querySelectorAll('button')){
   const lang=b.dataset.language;b.setAttribute('aria-pressed',String(catalog.language()===lang));
   const label=catalog.text(b.id);b.title=label;b.setAttribute('aria-label',label);
  }
 }
 function initialise(){
  addFlags();root.addEventListener('nautic-screen-insets-change',placeFlags);
  try{root.NauticAndroid?.writeSetting?.('nautic-language',catalog.language());}catch(_){}
  observer=new root.MutationObserver(changes=>{
   if(catalog.language()!=='en')return;
   for(const change of changes){
    if(fullRefresh)break;
    if(change.type==='characterData')enqueue(change.target);
    else for(const child of change.addedNodes)enqueue(child);
   }
   if(pending.size||fullRefresh)schedule();
  });
  // French is the original UI language. No observation or translation at
  // startup in French; restore only previously translated labels on a switch.
  if(catalog.language()==='en'){translateAll();watch();}
  root.addEventListener('nautic-language-change',()=>{
   stopWatching();updateFlags();translateAll();watch();
   const lang=doc.getElementById('settingLanguage');if(lang)lang.value=catalog.language();
  });
 }
 root.NauticUI=Object.freeze({translate,refresh:()=>{if(observer&&catalog.language()==='en')watch();}});
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',initialise,{once:true});else initialise();
})(window);
