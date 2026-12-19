/* Référentiel local des objets permanents de Nautic.
 * Une ligne par objet : ID stable, numéro, famille, sous-famille, localisation,
 * chemin d'ouverture sûr et traductions. Ne jamais renuméroter ni recycler.
 * Les objets temporaires ne reçoivent pas de numéro. Aucun appel réseau.
 * Les langues supplémentaires seront ajoutées dans translations.
 */
(function(root){
 const families={
  "bateau": {
    "fr": "Bateau",
    "en": "Boat",
    "groups": {
      "identity": [
        "Identité et caractéristiques",
        "Identity and dimensions"
      ],
      "position": [
        "Position et déplacement",
        "Position and movement"
      ],
      "fuel": [
        "Carburant et chauffage",
        "Fuel and heating"
      ],
      "log": [
        "Journal de bord",
        "Logbook"
      ],
      "water": [
        "Niveau d’eau",
        "Water level"
      ]
    }
  },
  "carte": {
    "fr": "Carte",
    "en": "Chart",
    "groups": {
      "display": [
        "Fond et affichage",
        "Background and display"
      ],
      "orientation": [
        "Orientation et GPS",
        "Orientation and GPS"
      ],
      "works": [
        "Ouvrages et panneaux",
        "Facilities and signs"
      ]
    }
  },
  "navigation": {
    "fr": "Itinéraires",
    "en": "Routes",
    "groups": {
      "water": [
        "Navigation fluviale",
        "Waterway navigation"
      ],
      "land": [
        "Route et marche",
        "Driving and walking"
      ],
      "archive": [
        "Trajets enregistrés",
        "Saved routes"
      ],
      "constraints": [
        "Accessibilité et avis",
        "Accessibility and notices"
      ]
    }
  },
  "ais": {
    "fr": "AIS",
    "en": "AIS",
    "groups": {
      "reception": [
        "Réception et consultation",
        "Reception and viewing"
      ],
      "display": [
        "Bateaux et tracés",
        "Vessels and trails"
      ],
      "prediction": [
        "Fantômes et estimation",
        "Ghosts and predictions"
      ],
      "watch": [
        "Veille et comportements",
        "Watch and behaviour"
      ]
    }
  },
  "sondeur": {
    "fr": "Sondeur",
    "en": "Depth sounder",
    "groups": {
      "device": [
        "Connexion et appareil",
        "Connection and device"
      ],
      "readings": [
        "Mesures et cadence",
        "Readings and timing"
      ],
      "display": [
        "Représentation",
        "Visualisation"
      ],
      "alerts": [
        "Alertes de profondeur",
        "Depth alerts"
      ],
      "replay": [
        "Relecture et simulation",
        "Replay and simulation"
      ]
    }
  },
  "cameras": {
    "fr": "Caméras",
    "en": "Cameras",
    "groups": {
      "views": [
        "Vues et qualité",
        "Views and quality"
      ],
      "controls": [
        "Commandes et capture",
        "Controls and capture"
      ],
      "watch": [
        "Veilles et simulation",
        "Watch and simulation"
      ]
    }
  },
  "security": {
    "fr": "Sécurité et contacts",
    "en": "Safety and contacts",
    "groups": {
      "emergency": [
        "Urgences",
        "Emergencies"
      ],
      "contacts": [
        "Contacts et téléphone",
        "Contacts and telephone"
      ]
    }
  },
  "weather": {
    "fr": "Météo",
    "en": "Weather",
    "groups": {
      "weather": [
        "Prévisions et vent",
        "Forecasts and wind"
      ]
    }
  },
  "services": {
    "fr": "Services et équipements",
    "en": "Services and equipment",
    "groups": {
      "equipment": [
        "Équipements connectés",
        "Connected equipment"
      ],
      "shops": [
        "Commerces",
        "Shops"
      ],
      "walking": [
        "Guidage piéton",
        "Walking guidance"
      ]
    }
  },
  "application": {
    "fr": "Nautic et aide",
    "en": "Nautic and help",
    "groups": {
      "general": [
        "Commandes générales",
        "General controls"
      ],
      "appearance": [
        "Apparence et disposition",
        "Appearance and layout"
      ],
      "help": [
        "Aide et SAV",
        "Help and support"
      ],
      "technical": [
        "Langue et outils techniques",
        "Language and technical tools"
      ]
    }
  }
};
 const records=[
  {"id":"clock","number":10,"family":"application","group":"general","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Horloge","help":"Horloge"},"en":{"name":"Clock","help":"Displays the current time."}}},
  {"id":"clockDate","number":11,"family":"application","group":"general","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Date","help":"Date"},"en":{"name":"Date","help":"Displays the current date."}}},
  {"id":"batteryIndicator","number":12,"family":"application","group":"general","location":{"screen":"dashboard","native":true,"steps":[],"status":"available"},"translations":{"fr":{"name":"Batterie","help":"Batterie de l’appareil"},"en":{"name":"Battery","help":"Displays the device battery level."}}},
  {"id":"nauticSettingsButton","number":20,"family":"application","group":"general","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Paramètres","help":"Personnaliser la carte, le tableau de bord, les équipements et les alertes."},"en":{"name":"Settings","help":"Customise the chart, dashboard, equipment and alerts."}}},
  {"id":"nauticExitButton","number":21,"family":"application","group":"general","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Réduire Nautic","help":"Réduire Nautic et revenir à Android."},"en":{"name":"Minimise Nautic","help":"Return to Android without closing Nautic."}}},
  {"id":"nauticPlugsButton","number":22,"family":"services","group":"equipment","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Équipements connectés","help":"Accéder aux prises connectées et commandes des équipements."},"en":{"name":"Connected equipment","help":"Access smart plugs and equipment controls."}}},
  {"id":"gpsCard","number":31,"family":"security","group":"emergency","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Urgences","help":"Accès rapide aux services d’urgence et préparation d’un message avec ta localisation."},"en":{"name":"Emergency contacts","help":"Access emergency services and prepare a message with your location."}}},
  {"id":"boatCard","number":32,"family":"bateau","group":"identity","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Mon bateau","help":"Consulter et modifier les caractéristiques du bateau."},"en":{"name":"My boat","help":"View and edit boat details."}}},
  {"id":"logCard","number":33,"family":"bateau","group":"log","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Journal de bord","help":"Consulter les relevés et le journal de navigation."},"en":{"name":"Logbook","help":"View recorded navigation data and the logbook."}}},
  {"id":"fuelCard","number":34,"family":"bateau","group":"fuel","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Carburant","help":"Consulter le carburant, la consommation et l’autonomie ; ajuster les relevés."},"en":{"name":"Fuel","help":"View fuel, consumption and range; adjust readings."}}},
  {"id":"nauticCallsSlot","number":35,"family":"security","group":"contacts","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Téléphone","help":"Ouvrir les contacts et les commandes d’appel."},"en":{"name":"Telephone","help":"Open contacts and call controls."}}},
  {"id":"speedCard","number":36,"family":"bateau","group":"position","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Vitesse","help":"Afficher la vitesse et consulter les informations de déplacement."},"en":{"name":"Speed","help":"Displays speed and movement information."}}},
  {"id":"weatherCard","number":37,"family":"weather","group":"weather","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Météo","help":"Consulter les prévisions météo du secteur."},"en":{"name":"Weather","help":"View local weather forecasts."}}},
  {"id":"headingCard","number":38,"family":"bateau","group":"position","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Cap","help":"Afficher le cap de déplacement du bateau."},"en":{"name":"Heading","help":"Displays the boat's direction of travel."}}},
  {"id":"notesCard","number":39,"family":"application","group":"help","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Bloc-notes","help":"Rédiger, conserver et emporter des notes, ou transmettre leur contenu au SAV."},"en":{"name":"Notepad","help":"Write, keep or export notes, or send them to support."}}},
  {"id":"mapWrap","number":40,"family":"carte","group":"display","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Carte","help":"Afficher la carte et les informations de navigation."},"en":{"name":"Chart","help":"Displays the chart and navigation information."}}},
  {"id":"cam1Card","number":41,"family":"cameras","group":"views","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Caméra 41 · Bâbord","help":"Afficher et commander la caméra Bâbord (41)."},"en":{"name":"Port camera","help":"View and control the port camera (41)."}}},
  {"id":"cam2Card","number":42,"family":"cameras","group":"views","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Caméra 42 · Roof","help":"Afficher et commander la caméra Roof (42)."},"en":{"name":"Roof camera","help":"View and control the roof camera (42)."}}},
  {"id":"cam3Card","number":43,"family":"cameras","group":"views","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Caméra 43 · Tribord","help":"Afficher et commander la caméra Tribord (43)."},"en":{"name":"Starboard camera","help":"View and control the starboard camera (43)."}}},
  {"id":"trematageCard","number":44,"family":"cameras","group":"watch","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Veille trématage","help":"Activer ou consulter la veille de trématage."},"en":{"name":"Overtaking watch","help":"Activate or view the overtaking watch."}}},
  {"id":"mapCameraPort","number":45,"family":"cameras","group":"views","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Médaillon gauche","help":"Médaillon gauche"},"en":{"name":"Port camera inset","help":"Displays the left camera inset."}}},
  {"id":"mapCameraPreview","number":46,"family":"cameras","group":"views","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Vue caméra centrale","help":"Vue caméra centrale"},"en":{"name":"Centre camera view","help":"Displays the central camera view."}}},
  {"id":"mapCameraStarboard","number":47,"family":"cameras","group":"views","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Médaillon droit","help":"Médaillon droit"},"en":{"name":"Starboard camera inset","help":"Displays the right camera inset."}}},
  {"id":"mapGps","number":50,"family":"carte","group":"orientation","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Position GPS","help":"Position GPS et précision"},"en":{"name":"GPS position","help":"Displays GPS position and accuracy."}}},
  {"id":"windWidget","number":51,"family":"weather","group":"weather","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Vent","help":"Vitesse et direction du vent"},"en":{"name":"Wind","help":"Displays wind speed and direction."}}},
  {"id":"compass","number":52,"family":"carte","group":"orientation","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Boussole","help":"Orientation de la carte"},"en":{"name":"Compass","help":"Displays chart orientation."}}},
  {"id":"mapLayers","number":53,"family":"carte","group":"display","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Choix de la carte","help":"Choisir le fond de carte"},"en":{"name":"Chart selection","help":"Choose the chart background."}}},
  {"id":"mapRecenter","number":54,"family":"carte","group":"orientation","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Recentrage","help":"Recentrer la carte et alterner le niveau de zoom"},"en":{"name":"Recentre chart","help":"Recentre the chart and switch zoom level."}}},
  {"id":"fullscreenToggle","number":55,"family":"carte","group":"display","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Plein écran","help":"Plein écran"},"en":{"name":"Full screen","help":"Switch to full-screen display."}}},
  {"id":"mapZoomIn","number":56,"family":"carte","group":"orientation","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Zoom avant","help":"Zoom avant"},"en":{"name":"Zoom in","help":"Increase chart zoom."}}},
  {"id":"mapZoomOut","number":57,"family":"carte","group":"orientation","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Zoom arrière","help":"Zoom arrière"},"en":{"name":"Zoom out","help":"Reduce chart zoom."}}},
  {"id":"nauticDestinationStatus","number":58,"family":"navigation","group":"water","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"État de la destination","help":"Consulter l’état du trajet et de la destination."},"en":{"name":"Destination status","help":"Displays route and destination status."}}},
  {"id":"nauticAccessibleStatus","number":59,"family":"navigation","group":"constraints","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Accessibilité","help":"Consulter les informations d’accessibilité de la voie navigable."},"en":{"name":"Waterway accessibility","help":"Displays waterway accessibility information."}}},
  {"id":"mapCameraQuality","number":146,"family":"cameras","group":"views","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Qualité du flux caméra","help":"Régler la qualité du flux caméra."},"en":{"name":"Camera quality","help":"Adjust video stream quality."}}},
  {"id":"mapCameraMedallionToggle","number":147,"family":"cameras","group":"views","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Médaillons vidéo","help":"Afficher ou masquer les médaillons vidéo."},"en":{"name":"Camera insets","help":"Show or hide camera insets."}}},
  {"id":"mapCameraAxis","number":148,"family":"cameras","group":"controls","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Orientation de la caméra","help":"Choisir l’orientation de la caméra."},"en":{"name":"Camera direction","help":"Choose camera orientation."}}},
  {"id":"mapCameraCaptureMenu","number":149,"family":"cameras","group":"controls","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Commandes de capture photo et vidéo","help":"Accéder aux commandes de capture photo et vidéo."},"en":{"name":"Camera capture","help":"Access photo and video capture controls."}}},
  {"id":"sondeurReplay","number":294,"family":"sondeur","group":"replay","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Relecture du sondeur","help":"Accéder à la relecture du sondeur."},"en":{"name":"Sounder replay","help":"Access recorded depth readings."}}},
  {"id":"sondeurToggle","number":297,"family":"sondeur","group":"readings","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Marche / arrêt du sondeur","help":"Activer ou désactiver le sondeur"},"en":{"name":"Sounder switch","help":"Enable or disable the depth sounder."}}},
  {"id":"sondeurOptions","number":299,"family":"sondeur","group":"readings","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Réglages du sondeur","help":"Ouvrir les réglages du sondeur."},"en":{"name":"Sounder settings","help":"Open the depth sounder settings."}}},
  {"id":"nativeNotesCarry","number":391,"family":"application","group":"help","location":{"screen":"notes","native":true,"steps":[],"status":"available"},"translations":{"fr":{"name":"Emporter les notes","help":"Emporter le contenu du bloc-notes"},"en":{"name":"Export notes","help":"Take the contents of the notepad with you."}}},
  {"id":"nauticSignButton","number":583,"family":"carte","group":"works","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Panneaux fluviaux","help":"Panneaux fluviaux"},"en":{"name":"Navigation signs","help":"View inland navigation signs."}}},
  {"id":"waterwayCall","number":584,"family":"carte","group":"works","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Appeler un ouvrage","help":"Préparer un appel à un ouvrage ou service fluvial."},"en":{"name":"Call a waterway service","help":"Prepare a call to a waterway facility or service."}}},
  {"id":"waterwayWebsite","number":585,"family":"carte","group":"works","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Site d’information de l’ouvrage","help":"Ouvrir le site d’information de l’ouvrage."},"en":{"name":"Waterway website","help":"Open the facility information website."}}},
  {"id":"nauticRefreshWorks","number":586,"family":"carte","group":"works","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Actualiser les ouvrages","help":"Actualiser les ouvrages affichés."},"en":{"name":"Refresh facilities","help":"Refresh the displayed waterway facilities."}}},
  {"id":"nauticDataCounter","number":587,"family":"carte","group":"works","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Compteur de données fluviales","help":"Afficher le nombre de données fluviales chargées."},"en":{"name":"Waterway data count","help":"Displays the number of loaded waterway records."}}},
  {"id":"nauticRefreshWork","number":588,"family":"carte","group":"works","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Actualiser un ouvrage","help":"Actualiser les informations de l’ouvrage sélectionné."},"en":{"name":"Refresh facility","help":"Refresh information about the selected facility."}}},
  {"id":"nauticRefreshNotices","number":589,"family":"carte","group":"works","location":{"screen":"destination","steps":["nauticDestination","@tripNotices"],"status":"conditional"},"translations":{"fr":{"name":"Actualiser les avis fluviaux","help":"Actualiser les avis fluviaux."},"en":{"name":"Refresh notices","help":"Refresh navigation notices."}}},
  {"id":"settingDashboardTransparency","number":703,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Transparence générale","help":"Transparence générale du tableau de bord"},"en":{"name":"Dashboard transparency","help":"Adjust the general dashboard transparency."}}},
  {"id":"settingWaterAmplitude","number":704,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Amplitude du fond aquatique","help":"Régler l’amplitude du mouvement du fond aquatique."},"en":{"name":"Water movement amplitude","help":"Adjust the amplitude of the underwater background movement."}}},
  {"id":"settingWaterSpeed","number":705,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Vitesse du mouvement de l’eau","help":"Régler la vitesse du mouvement de l’eau."},"en":{"name":"Water movement speed","help":"Adjust the speed of the water effect."}}},
  {"id":"settingWaterTransparencyAmplitude","number":706,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Variation de transparence","help":"Régler la variation de transparence liée au mouvement de l’eau."},"en":{"name":"Transparency variation","help":"Adjust transparency variation during animation."}}},
  {"id":"settingWaterTimer","number":707,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Animation automatique de l’eau","help":"Activer ou désactiver l’animation automatique de l’eau."},"en":{"name":"Water animation timer","help":"Enable or disable automatic water animation."}}},
  {"id":"settingChartLinked","number":708,"family":"carte","group":"display","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Transparence liée à la carte","help":"Lier la transparence de la carte au réglage général."},"en":{"name":"Linked chart transparency","help":"Link chart transparency to the general setting."}}},
  {"id":"settingButtonGap","number":709,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Espacement des boutons","help":"Régler l’espacement des boutons."},"en":{"name":"Button spacing","help":"Adjust the spacing between buttons."}}},
  {"id":"settingBoatLocation","number":710,"family":"bateau","group":"position","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Mode de localisation du bateau","help":"Choisir le mode de localisation du bateau."},"en":{"name":"Boat location","help":"Choose the source of the boat location."}}},
  {"id":"settingBoatLat","number":711,"family":"bateau","group":"position","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Latitude du bateau","help":"Renseigner la latitude du bateau."},"en":{"name":"Boat latitude","help":"Enter the boat latitude."}}},
  {"id":"settingBoatLon","number":712,"family":"bateau","group":"position","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Longitude du bateau","help":"Renseigner la longitude du bateau."},"en":{"name":"Boat longitude","help":"Enter the boat longitude."}}},
  {"id":"settingBoatRemember","number":713,"family":"bateau","group":"position","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Mémoriser la position","help":"Mémoriser la position du bateau."},"en":{"name":"Remember location","help":"Save the boat position."}}},
  {"id":"gpsMapRefresh","number":714,"family":"carte","group":"orientation","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Cadence GPS","help":"Régler la fréquence d’actualisation de la position GPS sur la carte."},"en":{"name":"GPS refresh interval","help":"Adjust how often the GPS position is refreshed on the chart."}}},
  {"id":"boatImage","number":800,"family":"bateau","group":"identity","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Photo du bateau","help":"Afficher la photo du bateau."},"en":{"name":"Boat photo","help":"View the boat photo."}}},
  {"id":"boatOpen","number":801,"family":"bateau","group":"identity","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Fiche du bateau","help":"Ouvrir la fiche du bateau."},"en":{"name":"Boat details","help":"Open the boat profile."}}},
  {"id":"camClose","number":802,"family":"cameras","group":"views","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Fermer la vue caméra","help":"Fermer la vue caméra."},"en":{"name":"Close camera","help":"Close the camera view."}}},
  {"id":"camPTZ","number":803,"family":"cameras","group":"controls","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Commandes d’orientation de la caméra","help":"Accéder aux commandes d’orientation de la caméra."},"en":{"name":"Pan and tilt","help":"Access camera orientation controls."}}},
  {"id":"camPhone","number":804,"family":"cameras","group":"views","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Caméra du téléphone","help":"Afficher la caméra du téléphone."},"en":{"name":"Phone camera","help":"Display the phone camera."}}},
  {"id":"camQuality","number":805,"family":"cameras","group":"views","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Qualité de l’image caméra","help":"Régler la qualité de l’image caméra."},"en":{"name":"Image quality","help":"Adjust camera image quality."}}},
  {"id":"chooseNoMap","number":806,"family":"carte","group":"display","location":{"screen":"chartOptions","steps":["mapLayers"],"status":"available"},"translations":{"fr":{"name":"Aucune carte","help":"Utiliser Nautic sans fond de carte."},"en":{"name":"No chart","help":"Use Nautic without a chart background."}}},
  {"id":"chooseVectorMap","number":807,"family":"carte","group":"display","location":{"screen":"chartOptions","steps":["mapLayers"],"status":"available"},"translations":{"fr":{"name":"Carte vectorielle","help":"Choisir la carte vectorielle."},"en":{"name":"Vector chart","help":"Choose the vector chart."}}},
  {"id":"cityName","number":808,"family":"navigation","group":"water","location":{"screen":"destination","steps":["nauticDestination","tripCity"],"status":"available"},"translations":{"fr":{"name":"Recherche de ville","help":"Rechercher une ville."},"en":{"name":"City search","help":"Search for a town or city."}}},
  {"id":"contactList","number":809,"family":"security","group":"contacts","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Carnet de contacts","help":"Afficher le carnet de contacts."},"en":{"name":"Contact list","help":"View the contact list."}}},
  {"id":"csvBtn","number":810,"family":"bateau","group":"log","location":{"screen":"logbook","steps":["logCard"],"status":"available"},"translations":{"fr":{"name":"Export CSV","help":"Exporter les données au format CSV."},"en":{"name":"CSV export","help":"Export data as CSV."}}},
  {"id":"dashboardPhone","number":811,"family":"security","group":"contacts","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Téléphone","help":"Ouvrir les commandes d’appel et le carnet de contacts."},"en":{"name":"Phone","help":"Open call controls and contacts."}}},
  {"id":"deviceCam","number":812,"family":"cameras","group":"views","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Caméra de l’appareil","help":"Accéder à la caméra de l’appareil."},"en":{"name":"Device camera","help":"Access the device camera."}}},
  {"id":"dialogClose","number":813,"family":"application","group":"general","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Fermer le menu","help":"Fermer le menu"},"en":{"name":"Close menu","help":"Close the current menu."}}},
  {"id":"emAction","number":814,"family":"security","group":"emergency","location":{"screen":"emergency","steps":["gpsCard"],"status":"available"},"translations":{"fr":{"name":"Préparer le contact","help":"Préparer l’action de contact sélectionnée."},"en":{"name":"Contact action","help":"Prepare the selected contact action."}}},
  {"id":"emAttachPhoto","number":815,"family":"security","group":"emergency","location":{"screen":"emergency","steps":["@sms"],"status":"available"},"translations":{"fr":{"name":"Joindre la photo du bateau","help":"Choisir si une photo du bateau accompagne le message."},"en":{"name":"Attach boat photo","help":"Choose whether to attach a boat photo to the message."}}},
  {"id":"emContacts","number":816,"family":"security","group":"contacts","location":{"screen":"emergency","steps":["gpsCard"],"status":"available"},"translations":{"fr":{"name":"Choisir un contact","help":"Sélectionner un contact."},"en":{"name":"Select contact","help":"Select a contact."}}},
  {"id":"emPhone","number":817,"family":"security","group":"emergency","location":{"screen":"emergency","steps":["gpsCard"],"status":"available"},"translations":{"fr":{"name":"Numéro à joindre","help":"Afficher ou saisir le numéro à joindre."},"en":{"name":"Phone number","help":"View or enter the number to contact."}}},
  {"id":"emText","number":818,"family":"security","group":"emergency","location":{"screen":"emergency","steps":["@sms"],"status":"available"},"translations":{"fr":{"name":"Texte du message","help":"Préparer le texte du message de contact."},"en":{"name":"Message text","help":"Prepare the contact message."}}},
  {"id":"embedBoat","number":819,"family":"bateau","group":"identity","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Fiche bateau intégrée","help":"Afficher Mon bateau directement dans Nautic."},"en":{"name":"Embedded boat profile","help":"Display My Boat directly within Nautic."}}},
  {"id":"equipmentSearch","number":820,"family":"services","group":"equipment","location":{"screen":"equipment","steps":["@equipment"],"status":"available"},"translations":{"fr":{"name":"Recherche d’équipements","help":"Rechercher des équipements connectés."},"en":{"name":"Equipment search","help":"Search for connected equipment."}}},
  {"id":"eraseBtn","number":821,"family":"bateau","group":"log","location":{"screen":"logbook","steps":["logCard"],"status":"available"},"translations":{"fr":{"name":"Effacer les relevés","help":"Effacer les relevés de la vue concernée."},"en":{"name":"Delete records","help":"Delete the records in the current view."}}},
  {"id":"fullCamera","number":822,"family":"cameras","group":"views","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Caméra en plein écran","help":"Afficher la caméra en plein écran."},"en":{"name":"Full-screen camera","help":"Display the camera full screen."}}},
  {"id":"inHeatingActive","number":823,"family":"bateau","group":"fuel","location":{"screen":"fuel","steps":["fuelCard"],"status":"available"},"translations":{"fr":{"name":"État du chauffage","help":"Indiquer ou régler l’état du chauffage."},"en":{"name":"Heating status","help":"View or change the heating status."}}},
  {"id":"mapCameraOverlay","number":824,"family":"cameras","group":"views","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Vues caméra sur la carte","help":"Afficher les vues caméra sur la carte."},"en":{"name":"Camera overlay","help":"Display camera views on the chart."}}},
  {"id":"mapPitch","number":825,"family":"carte","group":"display","location":{"screen":"chartOptions","steps":["mapLayers"],"status":"available"},"translations":{"fr":{"name":"Inclinaison de la carte","help":"Régler l’inclinaison de la carte."},"en":{"name":"Chart tilt","help":"Adjust the chart viewing angle."}}},
  {"id":"mapTransparency","number":826,"family":"carte","group":"display","location":{"screen":"chartOptions","steps":["mapLayers"],"status":"available"},"translations":{"fr":{"name":"Transparence des boutons et pop-up","help":"Régler la transparence des boutons et des pop-up de la carte."},"en":{"name":"Button and popup transparency","help":"Adjust transparency of chart buttons and popups."}}},
  {"id":"nauticAccessAir","number":827,"family":"navigation","group":"constraints","location":{"screen":"destination","steps":["nauticDestination","tripAccessible"],"status":"available"},"translations":{"fr":{"name":"Tirant d’air du bateau","help":"Renseigner le tirant d’air du bateau."},"en":{"name":"Air draught","help":"Enter the boat's air draught."}}},
  {"id":"nauticAccessDraught","number":828,"family":"navigation","group":"constraints","location":{"screen":"destination","steps":["nauticDestination","tripAccessible"],"status":"available"},"translations":{"fr":{"name":"Tirant d’eau du bateau","help":"Renseigner le tirant d’eau du bateau."},"en":{"name":"Draught","help":"Enter the boat's draught."}}},
  {"id":"nauticAccessEnabled","number":829,"family":"navigation","group":"constraints","location":{"screen":"destination","steps":["nauticDestination","tripAccessible"],"status":"available"},"translations":{"fr":{"name":"Informations d’accessibilité","help":"Activer ou désactiver les informations d’accessibilité."},"en":{"name":"Accessibility display","help":"Enable or disable accessibility information."}}},
  {"id":"nauticAccessWidth","number":830,"family":"navigation","group":"constraints","location":{"screen":"destination","steps":["nauticDestination","tripAccessible"],"status":"available"},"translations":{"fr":{"name":"Largeur du bateau","help":"Renseigner la largeur du bateau."},"en":{"name":"Boat beam","help":"Enter the boat width."}}},
  {"id":"nauticContactsButton","number":831,"family":"security","group":"contacts","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Contacts","help":"Ouvrir les contacts."},"en":{"name":"Contacts","help":"Open contacts."}}},
  {"id":"nauticDestination","number":832,"family":"navigation","group":"water","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Destination","help":"Choisir une destination et préparer un trajet."},"en":{"name":"Destination","help":"Choose a destination and prepare a route."}}},
  {"id":"nauticEditBanner","number":833,"family":"application","group":"appearance","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Mode de modification de la disposition","help":"Indiquer que la disposition des commandes est modifiable."},"en":{"name":"Layout editing","help":"Indicates that the controls can be rearranged."}}},
  {"id":"nauticEditDone","number":834,"family":"application","group":"appearance","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Terminer la modification","help":"Terminer la modification de la disposition."},"en":{"name":"Finish layout editing","help":"Finish editing the dashboard layout."}}},
  {"id":"nauticHeaderControls","number":835,"family":"application","group":"general","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Commandes principales de Nautic","help":"Accéder aux commandes principales de Nautic."},"en":{"name":"Main controls","help":"Access the main Nautic controls."}}},
  {"id":"nauticSondeur","number":836,"family":"sondeur","group":"display","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Affichage du sondeur","help":"Afficher la représentation du sondeur."},"en":{"name":"Sounder display","help":"Displays the depth sounder visualisation."}}},
  {"id":"nauticTripProgress","number":837,"family":"navigation","group":"water","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Avancement du trajet","help":"Suivre l’avancement du trajet."},"en":{"name":"Route progress","help":"Follow the progress of the route."}}},
  {"id":"nauticVectorMap","number":838,"family":"carte","group":"display","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Carte vectorielle","help":"Afficher le fond de carte vectoriel."},"en":{"name":"Vector map","help":"Displays the vector chart background."}}},
  {"id":"nauticVersion","number":839,"family":"application","group":"technical","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Version installée","help":"Afficher la version de Nautic installée."},"en":{"name":"Version","help":"Displays the installed Nautic version."}}},
  {"id":"nauticWaterwayStatus","number":840,"family":"carte","group":"works","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"État des informations fluviales","help":"Consulter l’état des informations fluviales."},"en":{"name":"Waterway status","help":"View available inland waterway information."}}},
  {"id":"nauticWeatherPopup","number":841,"family":"weather","group":"weather","location":{"screen":"weather","steps":["weatherCard"],"status":"available"},"translations":{"fr":{"name":"Prévisions détaillées","help":"Consulter les informations météo détaillées."},"en":{"name":"Weather details","help":"View detailed weather information."}}},
  {"id":"openBoat","number":842,"family":"bateau","group":"identity","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Informations du bateau","help":"Ouvrir les informations du bateau."},"en":{"name":"Boat information","help":"Open boat information."}}},
  {"id":"recordBtn","number":843,"family":"bateau","group":"log","location":{"screen":"logbook","steps":["logCard"],"status":"available"},"translations":{"fr":{"name":"Enregistrement","help":"Démarrer ou arrêter un enregistrement."},"en":{"name":"Recording","help":"Start or stop recording."}}},
  {"id":"saveCamera","number":844,"family":"cameras","group":"controls","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Enregistrer la caméra","help":"Mémoriser les réglages de la caméra."},"en":{"name":"Save camera settings","help":"Save the camera settings."}}},
  {"id":"saveFuel","number":845,"family":"bateau","group":"fuel","location":{"screen":"fuel","steps":["fuelCard"],"status":"available"},"translations":{"fr":{"name":"Enregistrer le carburant","help":"Mémoriser les données de carburant."},"en":{"name":"Save fuel readings","help":"Save the fuel data."}}},
  {"id":"savedRouteName","number":846,"family":"navigation","group":"archive","location":{"screen":"destination","steps":["nauticDestination","tripSave"],"status":"conditional"},"translations":{"fr":{"name":"Nom du trajet","help":"Nommer le trajet à mémoriser."},"en":{"name":"Route name","help":"Name the route to save."}}},
  {"id":"settingAccent","number":847,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Couleur d’accent de l’interface","help":"Choisir la couleur d’accent de l’interface."},"en":{"name":"Accent colour","help":"Choose the interface accent colour."}}},
  {"id":"settingArrange","number":848,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Déplacer les commandes","help":"Modifier la disposition des commandes."},"en":{"name":"Arrange controls","help":"Rearrange the controls."}}},
  {"id":"settingBackground","number":849,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Fond du tableau de bord","help":"Choisir le fond du tableau de bord."},"en":{"name":"Dashboard background","help":"Choose the dashboard background."}}},
  {"id":"settingButtons","number":850,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Affichage des boutons","help":"Choisir l’affichage des boutons."},"en":{"name":"Button style","help":"Choose how buttons are displayed."}}},
  {"id":"settingCallMode","number":851,"family":"security","group":"contacts","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Mode de contact","help":"Régler le mode de contact."},"en":{"name":"Contact mode","help":"Adjust the contact mode."}}},
  {"id":"settingCameraSimulation42","number":852,"family":"cameras","group":"watch","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Simulation de la caméra Côté","help":"Régler la simulation de la caméra Côté."},"en":{"name":"Camera 42 simulation","help":"Configure the simulation of camera 42."}}},
  {"id":"settingDiscoverDevices","number":853,"family":"services","group":"equipment","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Découvrir les équipements","help":"Rechercher les équipements connectés."},"en":{"name":"Discover equipment","help":"Search for connected equipment."}}},
  {"id":"settingLayout","number":854,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Disposition de l’interface","help":"Choisir la disposition de l’interface."},"en":{"name":"Layout","help":"Choose the interface layout."}}},
  {"id":"settingMapEngine","number":855,"family":"carte","group":"display","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Moteur cartographique","help":"Choisir le moteur cartographique."},"en":{"name":"Chart engine","help":"Choose the chart engine."}}},
  {"id":"settingNavigationBase","number":856,"family":"carte","group":"works","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Base de navigation partagée","help":"Renseigner l’adresse HTTPS de la base partagée de navigation."},"en":{"name":"Navigation data source","help":"Enter the HTTPS address of the shared navigation data source."}}},
  {"id":"settingObjectNumbers","number":857,"family":"application","group":"help","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Numéros des objets","help":"Accéder au réglage des numéros des objets."},"en":{"name":"Object numbers","help":"Access the object number settings."}}},
  {"id":"settingOperationLog","number":858,"family":"application","group":"technical","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Journal des opérations","help":"Régler le journal des opérations."},"en":{"name":"Operation log","help":"Configure the operation log."}}},
  {"id":"settingPanel","number":859,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Tableau de bord","help":"Configurer le tableau de bord."},"en":{"name":"Panel colour","help":"Configure the dashboard panel colour."}}},
  {"id":"settingPlugsButton","number":860,"family":"services","group":"equipment","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Accès aux prises connectées","help":"Régler l’accès aux prises connectées."},"en":{"name":"Smart plug access","help":"Configure access to connected plugs."}}},
  {"id":"settingRemoteTwin","number":861,"family":"services","group":"equipment","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Accès distant à Nautic","help":"Configurer l’accès distant à Nautic."},"en":{"name":"Remote companion","help":"Configure remote access to Nautic."}}},
  {"id":"settingScale","number":862,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Échelle de l’interface","help":"Régler l’échelle de l’interface."},"en":{"name":"Interface scale","help":"Adjust the interface scale."}}},
  {"id":"settingSipEmergency","number":863,"family":"security","group":"emergency","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Mode de contact SIP pour les urgences","help":"Configurer le mode de contact SIP pour les urgences."},"en":{"name":"Emergency SIP","help":"Configure SIP contact mode for emergencies."}}},
  {"id":"settingTheme","number":864,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Thème de l’interface","help":"Choisir le thème de l’interface."},"en":{"name":"Theme","help":"Choose the interface theme."}}},
  {"id":"settingTimerMeasure","number":865,"family":"application","group":"technical","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Test de performance du minuteur","help":"Mesurer les performances du minuteur."},"en":{"name":"Timer test","help":"Measure timer performance."}}},
  {"id":"settingTimerResult","number":866,"family":"application","group":"technical","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Résultat du test du minuteur","help":"Afficher le résultat du test du minuteur."},"en":{"name":"Timer test result","help":"Displays the timer test result."}}},
  {"id":"settingWaterLevel","number":867,"family":"bateau","group":"water","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Niveau d’eau","help":"Renseigner le niveau d’eau."},"en":{"name":"Water level","help":"Enter the water level."}}},
  {"id":"settingWaterwayIconSize","number":868,"family":"carte","group":"works","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Taille des pictogrammes fluviaux","help":"Régler la taille des pictogrammes fluviaux."},"en":{"name":"Waterway icon size","help":"Adjust waterway symbol size."}}},
  {"id":"settingWaterwayRadius","number":869,"family":"carte","group":"works","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Rayon de recherche des ouvrages","help":"Régler le rayon de recherche des ouvrages."},"en":{"name":"Facility search radius","help":"Adjust the radius for finding waterway facilities."}}},
  {"id":"settingWaterwayWorks","number":870,"family":"carte","group":"works","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Ouvrages fluviaux affichés","help":"Choisir les ouvrages fluviaux affichés."},"en":{"name":"Waterway facilities","help":"Choose which facilities are displayed."}}},
  {"id":"settingsMaps","number":871,"family":"carte","group":"display","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Réglages cartographiques","help":"Accéder aux réglages cartographiques."},"en":{"name":"Chart settings","help":"Open chart settings."}}},
  {"id":"settingsReset","number":872,"family":"application","group":"general","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Réinitialiser les paramètres concernés","help":"Réinitialiser les paramètres concernés."},"en":{"name":"Reset settings","help":"Reset the relevant settings."}}},
  {"id":"settingsSave","number":873,"family":"application","group":"general","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Enregistrer les paramètres","help":"Mémoriser les paramètres."},"en":{"name":"Save settings","help":"Save the settings."}}},
  {"id":"settingsToggleSections","number":874,"family":"application","group":"general","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Déplier ou replier les sections","help":"Afficher ou replier les sections de réglages."},"en":{"name":"Expand or collapse sections","help":"Expand or collapse setting sections."}}},
  {"id":"showSavedRoutes","number":875,"family":"navigation","group":"archive","location":{"screen":"destination","steps":["nauticDestination","tripArchive"],"status":"available"},"translations":{"fr":{"name":"Trajets enregistrés","help":"Consulter les trajets mémorisés."},"en":{"name":"Saved routes","help":"View saved routes."}}},
  {"id":"smsSend","number":876,"family":"security","group":"emergency","location":{"screen":"emergency","steps":["@sms"],"status":"available"},"translations":{"fr":{"name":"Message SMS à transmettre","help":"Préparer le message SMS à transmettre."},"en":{"name":"SMS message","help":"Prepare the SMS to send."}}},
  {"id":"sonarDeviceApply","number":877,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings","sonarPhoneControls"],"status":"available"},"translations":{"fr":{"name":"Appliquer les réglages","help":"Appliquer les réglages du sondeur."},"en":{"name":"Apply sounder settings","help":"Apply the sounder settings."}}},
  {"id":"sonarDeviceAuto","number":878,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings","sonarPhoneControls"],"status":"available"},"translations":{"fr":{"name":"Mode automatique du sondeur","help":"Choisir le mode automatique du sondeur."},"en":{"name":"Automatic mode","help":"Choose automatic sounder mode."}}},
  {"id":"sonarDeviceBeam","number":879,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings","sonarPhoneControls"],"status":"available"},"translations":{"fr":{"name":"Faisceau du sondeur","help":"Choisir le faisceau du sondeur."},"en":{"name":"Transducer beam","help":"Choose the sounder beam."}}},
  {"id":"sonarDeviceClose","number":880,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings","sonarPhoneControls"],"status":"available"},"translations":{"fr":{"name":"Fermer la configuration","help":"Fermer le panneau de configuration du sondeur."},"en":{"name":"Close sounder configuration","help":"Close the sounder settings panel."}}},
  {"id":"sonarDeviceDialog","number":881,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings","sonarPhoneControls"],"status":"available"},"translations":{"fr":{"name":"Sondeur connecté","help":"Configurer le sondeur connecté."},"en":{"name":"Connected sounder","help":"Configure the connected sounder."}}},
  {"id":"sonarDeviceHz","number":882,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings","sonarPhoneControls"],"status":"available"},"translations":{"fr":{"name":"Fréquence de relevé","help":"Régler la fréquence de relevé."},"en":{"name":"Reading frequency","help":"Adjust the reading frequency."}}},
  {"id":"sonarDeviceMax","number":883,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings","sonarPhoneControls"],"status":"available"},"translations":{"fr":{"name":"Profondeur maximale","help":"Régler la profondeur maximale."},"en":{"name":"Maximum depth","help":"Adjust the maximum depth."}}},
  {"id":"sonarDeviceMin","number":884,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings","sonarPhoneControls"],"status":"available"},"translations":{"fr":{"name":"Profondeur minimale","help":"Régler la profondeur minimale."},"en":{"name":"Minimum depth","help":"Adjust the minimum depth."}}},
  {"id":"sonarPhoneBeam","number":885,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Faisceau SonarPhone","help":"Sélectionner le faisceau SonarPhone."},"en":{"name":"SonarPhone beam","help":"Select the SonarPhone beam."}}},
  {"id":"sonarPhoneConnect","number":886,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Connexion SonarPhone","help":"Connecter ou déconnecter le SonarPhone."},"en":{"name":"SonarPhone connection","help":"Connect or disconnect SonarPhone."}}},
  {"id":"sonarPhoneControls","number":887,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Réglages SonarPhone","help":"Accéder aux réglages SonarPhone."},"en":{"name":"SonarPhone controls","help":"Open SonarPhone settings."}}},
  {"id":"sondeurAlert","number":888,"family":"sondeur","group":"alerts","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Alertes de profondeur","help":"Régler les alertes de profondeur."},"en":{"name":"Depth alerts","help":"Configure depth alerts."}}},
  {"id":"sondeurAlertList","number":889,"family":"sondeur","group":"alerts","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Liste des alertes de profondeur","help":"Consulter les alertes de profondeur."},"en":{"name":"Depth alert list","help":"View depth alerts."}}},
  {"id":"sondeurAlpha","number":890,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Transparence du sondeur","help":"Régler la transparence du sondeur."},"en":{"name":"Sounder transparency","help":"Adjust sounder transparency."}}},
  {"id":"sondeurAuto","number":891,"family":"sondeur","group":"readings","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Mode automatique","help":"Activer ou désactiver le mode automatique."},"en":{"name":"Automatic sounder","help":"Enable or disable automatic mode."}}},
  {"id":"sondeurAxis","number":892,"family":"sondeur","group":"readings","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Position horizontale du relevé","help":"Régler la position horizontale du relevé sur le sondeur."},"en":{"name":"Reading position","help":"Adjust the horizontal position of the depth reading."}}},
  {"id":"sondeurBack","number":893,"family":"sondeur","group":"replay","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Retour au sondeur","help":"Revenir à la vue précédente du sondeur."},"en":{"name":"Previous sounder view","help":"Return to the previous sounder view."}}},
  {"id":"sondeurBarColor","number":894,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Couleur des barres de profondeur","help":"Régler la couleur des barres de profondeur."},"en":{"name":"Depth bar colour","help":"Adjust the colour of the depth bars."}}},
  {"id":"sondeurBottomDetail","number":895,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Détail du fond représenté","help":"Régler le détail du fond représenté."},"en":{"name":"Bottom detail","help":"Adjust the level of detail of the displayed bottom."}}},
  {"id":"sondeurCaution","number":896,"family":"sondeur","group":"alerts","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Seuil de prudence","help":"Régler le seuil de prudence."},"en":{"name":"Caution threshold","help":"Adjust the caution threshold."}}},
  {"id":"sondeurDemo","number":897,"family":"sondeur","group":"replay","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Démonstration","help":"Activer ou désactiver la démonstration."},"en":{"name":"Demonstration","help":"Enable or disable demonstration mode."}}},
  {"id":"sondeurDraft","number":898,"family":"sondeur","group":"readings","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Tirant d’eau du sondeur","help":"Régler le tirant d’eau utilisé pour le sondeur."},"en":{"name":"Sounder draught","help":"Adjust the draught used by the depth sounder."}}},
  {"id":"sondeurHullOutline","number":899,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Silhouette du bateau","help":"Afficher ou masquer la silhouette du bateau."},"en":{"name":"Boat silhouette","help":"Show or hide the outline of the boat."}}},
  {"id":"sondeurLiveSmooth","number":900,"family":"sondeur","group":"readings","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Lissage des mesures en direct","help":"Régler le lissage des mesures en direct."},"en":{"name":"Live smoothing","help":"Adjust smoothing of live readings."}}},
  {"id":"sondeurMax","number":901,"family":"sondeur","group":"readings","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Profondeur maximale affichée","help":"Régler la profondeur maximale affichée."},"en":{"name":"Displayed maximum depth","help":"Adjust the maximum displayed depth."}}},
  {"id":"sondeurPeriod","number":902,"family":"sondeur","group":"readings","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Période de rafraîchissement","help":"Régler la période de rafraîchissement."},"en":{"name":"Refresh period","help":"Adjust the refresh period."}}},
  {"id":"sondeurPlay","number":903,"family":"sondeur","group":"replay","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Défilement du sondeur","help":"Démarrer ou interrompre le défilement du sondeur."},"en":{"name":"Sounder scrolling","help":"Start or stop scrolling the depth sounder."}}},
  {"id":"sondeurReplayClose","number":904,"family":"sondeur","group":"replay","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Fermer la relecture du sondeur","help":"Fermer la relecture du sondeur."},"en":{"name":"Close replay","help":"Close the replay view."}}},
  {"id":"sondeurReplayGps","number":905,"family":"sondeur","group":"replay","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Position GPS associée à la relecture","help":"Consulter la position GPS associée à la relecture."},"en":{"name":"Replay GPS position","help":"View the GPS position associated with the replay."}}},
  {"id":"sondeurReplayPlay","number":906,"family":"sondeur","group":"replay","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Lecture / pause","help":"Démarrer ou interrompre la relecture."},"en":{"name":"Play replay","help":"Start or pause replay."}}},
  {"id":"sondeurResetAlerts","number":907,"family":"sondeur","group":"alerts","location":{"screen":"sounderSettings","steps":["@sonarSettings","sondeurAlertList"],"status":"available"},"translations":{"fr":{"name":"Réinitialiser les alertes","help":"Réinitialiser les alertes du sondeur."},"en":{"name":"Reset sounder alerts","help":"Reset depth sounder alerts."}}},
  {"id":"sondeurScene","number":908,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Scène sous-marine","help":"Choisir la représentation de la vision sous-marine."},"en":{"name":"Underwater scene","help":"Choose the underwater visualisation."}}},
  {"id":"sondeurScrollSteps","number":909,"family":"sondeur","group":"readings","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Défilement des relevés","help":"Régler le défilement des relevés."},"en":{"name":"Reading scroll","help":"Adjust reading scrolling."}}},
  {"id":"sondeurShimmer","number":910,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Scintillement","help":"Régler l’effet de scintillement."},"en":{"name":"Shimmer","help":"Adjust the shimmering effect."}}},
  {"id":"sondeurSimulationRate","number":911,"family":"sondeur","group":"replay","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Vitesse de simulation","help":"Régler la vitesse de simulation."},"en":{"name":"Simulation speed","help":"Adjust simulation speed."}}},
  {"id":"sondeurSunRays","number":912,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Rayons du soleil","help":"Régler l’effet de rayons du soleil."},"en":{"name":"Sun rays","help":"Adjust the sunlight effect."}}},
  {"id":"sondeurTempoMode","number":913,"family":"sondeur","group":"readings","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Mode de cadence du sondeur","help":"Choisir le mode de cadence du sondeur."},"en":{"name":"Sounder timing","help":"Choose the timing mode for the sounder."}}},
  {"id":"sondeurTestEmail","number":914,"family":"sondeur","group":"alerts","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Test de mail du sondeur","help":"Préparer un test de mail du sondeur."},"en":{"name":"Test sounder email","help":"Prepare a sounder email test."}}},
  {"id":"sondeurWaterSpace","number":915,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Espace aquatique","help":"Régler la représentation de l’espace aquatique."},"en":{"name":"Water space","help":"Adjust the representation of the water space."}}},
  {"id":"sondeurWaveBackground","number":916,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Fond aquatique","help":"Régler le fond aquatique."},"en":{"name":"Water background","help":"Adjust the underwater background."}}},
  {"id":"sondeurWaveColor","number":917,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Couleur des ondes","help":"Régler la couleur des ondes."},"en":{"name":"Wave colour","help":"Adjust wave colour."}}},
  {"id":"sondeurWaveThickness","number":918,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Épaisseur des ondes","help":"Régler l’épaisseur des ondes."},"en":{"name":"Wave thickness","help":"Adjust wave thickness."}}},
  {"id":"sondeurWideMarks","number":919,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Repères sur toute la largeur du sondeur","help":"Afficher les repères sur toute la largeur du sondeur."},"en":{"name":"Full-width marks","help":"Display marks across the full width of the sounder."}}},
  {"id":"sondeurWidth","number":920,"family":"sondeur","group":"display","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Largeur du sondeur","help":"Régler la largeur de représentation du sondeur."},"en":{"name":"Sounder display width","help":"Adjust sounder display width."}}},
  {"id":"toggleEmergency","number":921,"family":"security","group":"emergency","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Mode d’urgence","help":"Basculer le mode de contact d’urgence."},"en":{"name":"Emergency mode","help":"Switch the emergency contact mode."}}},
  {"id":"tripAccessible","number":922,"family":"navigation","group":"constraints","location":{"screen":"destination","steps":["nauticDestination"],"status":"available"},"translations":{"fr":{"name":"Voies accessibles","help":"Consulter l’accessibilité du trajet."},"en":{"name":"Route accessibility","help":"View route accessibility."}}},
  {"id":"tripArchive","number":923,"family":"navigation","group":"archive","location":{"screen":"destination","steps":["nauticDestination"],"status":"available"},"translations":{"fr":{"name":"Trajets archivés","help":"Consulter les trajets archivés."},"en":{"name":"Route archive","help":"View archived routes."}}},
  {"id":"tripBottlenecks","number":924,"family":"navigation","group":"constraints","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Passages limitants","help":"Consulter les passages contraignants du trajet."},"en":{"name":"Route bottlenecks","help":"View restrictive passages along the route."}}},
  {"id":"tripChange","number":925,"family":"navigation","group":"water","location":{"screen":"destination","steps":["nauticDestination"],"status":"available"},"translations":{"fr":{"name":"Itinéraire fluvial","help":"Choisir un point sur la carte et tracer le trajet fluvial depuis le bateau."},"en":{"name":"Waterway route","help":"Select a point on the chart and calculate the waterway route from the boat."}}},
  {"id":"tripChooseStart","number":926,"family":"navigation","group":"water","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Départ du trajet","help":"Choisir le départ du trajet."},"en":{"name":"Route start","help":"Choose the route starting point."}}},
  {"id":"tripCity","number":927,"family":"navigation","group":"water","location":{"screen":"destination","steps":["nauticDestination"],"status":"available"},"translations":{"fr":{"name":"Recherche de ville","help":"Rechercher une ville pour le trajet."},"en":{"name":"Search for a destination city","help":"Search for a city for the route."}}},
  {"id":"tripClear","number":928,"family":"navigation","group":"water","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Effacer le trajet","help":"Effacer le trajet sélectionné."},"en":{"name":"Clear route","help":"Clear the selected route."}}},
  {"id":"tripClearAccessible","number":929,"family":"navigation","group":"constraints","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Effacer l’accessibilité","help":"Effacer le calcul d’accessibilité."},"en":{"name":"Clear accessibility","help":"Clear the accessibility calculation."}}},
  {"id":"tripClearClosure","number":930,"family":"navigation","group":"constraints","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Effacer une fermeture","help":"Effacer la fermeture renseignée."},"en":{"name":"Clear closure","help":"Remove the recorded closure."}}},
  {"id":"tripClosure","number":931,"family":"navigation","group":"constraints","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Fermeture de voie","help":"Renseigner ou consulter une fermeture de voie."},"en":{"name":"Waterway closure","help":"Enter or view a waterway closure."}}},
  {"id":"tripFit","number":932,"family":"navigation","group":"water","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Cadrer le trajet","help":"Adapter le cadrage de la carte au trajet."},"en":{"name":"Fit route","help":"Fit the chart to the route."}}},
  {"id":"tripGroupNotices","number":933,"family":"navigation","group":"constraints","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Avis groupés","help":"Regrouper les avis du trajet."},"en":{"name":"Grouped navigation notices","help":"Group route notices."}}},
  {"id":"tripHideGroup","number":934,"family":"navigation","group":"water","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Masquer les trajets groupés","help":"Masquer le groupe d’avis sélectionné."},"en":{"name":"Hide route group","help":"Hide the selected group."}}},
  {"id":"tripNotices","number":935,"family":"navigation","group":"constraints","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Avis de navigation","help":"Consulter les avis applicables au trajet."},"en":{"name":"Route notices","help":"View applicable navigation notices."}}},
  {"id":"tripReopenDate","number":936,"family":"navigation","group":"constraints","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Date de réouverture","help":"Renseigner la date de réouverture."},"en":{"name":"Reopening date","help":"Enter the reopening date."}}},
  {"id":"tripRetry","number":937,"family":"navigation","group":"water","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Recalculer le trajet","help":"Relancer le calcul du trajet."},"en":{"name":"Recalculate route","help":"Repeat the route calculation."}}},
  {"id":"tripSave","number":938,"family":"navigation","group":"archive","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Mémoriser le trajet","help":"Mémoriser le trajet."},"en":{"name":"Save route","help":"Save the route."}}},
  {"id":"tripSaveClosure","number":939,"family":"navigation","group":"constraints","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Enregistrer la fermeture","help":"Mémoriser la fermeture renseignée."},"en":{"name":"Save closure","help":"Save the recorded closure."}}},
  {"id":"waterwaySondeurAlerts","number":940,"family":"sondeur","group":"alerts","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Alertes sondeur sur la carte","help":"Afficher les points d’alerte sondeur sur la voie navigable."},"en":{"name":"Sounder alerts on chart","help":"Display sounder alert points on the waterway."}}},
  {"id":"sondeurTemperature","number":941,"family":"sondeur","group":"readings","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Température de l’eau","help":"Température de l’eau"},"en":{"name":"Water temperature","help":"Displays water temperature."}}},
  {"id":"sondeurDepth","number":942,"family":"sondeur","group":"readings","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Profondeur","help":"Profondeur mesurée"},"en":{"name":"Measured depth","help":"Displays the measured depth."}}},
  {"id":"sonarDeviceDepthScale","number":943,"family":"sondeur","group":"device","location":{"screen":"sounderSettings","steps":["@sonarSettings","sonarPhoneControls"],"status":"available"},"translations":{"fr":{"name":"Échelle de profondeur du sondeur","help":"Régler l’échelle de profondeur du sondeur."},"en":{"name":"Depth scale","help":"Adjust the depth scale of the sounder."}}},
  {"id":"settingAisTraffic","number":944,"family":"ais","group":"reception","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Réception AIS","help":"Activer la réception AIS"},"en":{"name":"AIS reception","help":"Enable AIS reception."}}},
  {"id":"aisTrafficStatus","number":945,"family":"ais","group":"reception","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Journal AIS","help":"Journal des réceptions AIS et cadence moyenne"},"en":{"name":"AIS overview","help":"View AIS reception records and average update interval."}}},
  {"id":"settingAisTrafficState","number":946,"family":"ais","group":"reception","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"État de réception du trafic AIS","help":"Afficher l’état de réception du trafic AIS."},"en":{"name":"AIS reception status","help":"Displays the status of AIS reception."}}},
  {"id":"settingAisGhosts","number":947,"family":"ais","group":"prediction","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Bateaux fantômes","help":"Bateau fantôme et parcours estimé"},"en":{"name":"Ghost vessels","help":"Display predicted vessel positions and routes."}}},
  {"id":"settingAisEta","number":948,"family":"ais","group":"prediction","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Temps de rapprochement","help":"Temps estimé de rapprochement"},"en":{"name":"Estimated approach time","help":"Displays the estimated time of approach."}}},
  {"id":"settingAisTrematage","number":949,"family":"ais","group":"watch","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Trématage AIS","help":"Trématage automatique sur rattrapage AIS"},"en":{"name":"AIS overtaking watch","help":"Enable automatic overtaking watch when catching an AIS vessel."}}},
  {"id":"settingAisTrematageMinutes","number":950,"family":"ais","group":"watch","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Délai avant trématage AIS","help":"Régler le délai estimé avant déclenchement du trématage AIS."},"en":{"name":"AIS overtaking time","help":"Adjust the estimated time before triggering the AIS overtaking watch."}}},
  {"id":"settingAisTrematageDelay","number":951,"family":"ais","group":"watch","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Délai de trématage","help":"Régler le délai associé au déclenchement du trématage AIS."},"en":{"name":"AIS overtaking delay","help":"Adjust the delay associated with triggering the AIS overtaking watch."}}},
  {"id":"settingAisGhostMinutes","number":952,"family":"ais","group":"prediction","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Durée de conservation du fantôme","help":"Durée de survie du fantôme AIS"},"en":{"name":"Ghost lifetime","help":"Adjust how long an AIS ghost is retained."}}},
  {"id":"settingAisGhostDuration","number":953,"family":"ais","group":"prediction","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Durée du fantôme affichée","help":"Afficher la durée de conservation des fantômes AIS."},"en":{"name":"Ghost duration","help":"Displays the retained ghost duration."}}},
  {"id":"settingAisShowOld","number":954,"family":"ais","group":"display","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Anciennes positions AIS","help":"Afficher ou masquer les anciennes positions AIS."},"en":{"name":"Old AIS positions","help":"Show or hide older AIS positions."}}},
  {"id":"settingAisReceptionLog","number":955,"family":"ais","group":"reception","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Activer le journal AIS","help":"Activer ou désactiver le journal AIS."},"en":{"name":"AIS reception log","help":"Enable or disable the AIS reception log."}}},
  {"id":"aisReceptionClear","number":956,"family":"ais","group":"reception","location":{"screen":"ais","steps":["aisTrafficStatus"],"status":"retired"},"translations":{"fr":{"name":"Ancien effacement du journal AIS","help":"Effacer le journal des réceptions AIS."},"en":{"name":"Clear AIS log","help":"Clear the AIS reception log."}}},
  {"id":"aisReceptionDetail","number":957,"family":"ais","group":"reception","location":{"screen":"ais","steps":["aisTrafficStatus"],"status":"available"},"translations":{"fr":{"name":"Détail des réceptions AIS","help":"Consulter le détail des réceptions AIS."},"en":{"name":"AIS reception details","help":"View AIS reception details."}}},
  {"id":"settingAisLineOutline","number":958,"family":"ais","group":"display","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Contour des lignes AIS","help":"Afficher ou masquer le contour des lignes AIS."},"en":{"name":"AIS line outline","help":"Show or hide AIS line outlines."}}},
  {"id":"settingAisLineDotted","number":959,"family":"ais","group":"display","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Lignes AIS en pointillés","help":"Choisir les lignes AIS en pointillés."},"en":{"name":"Dashed AIS lines","help":"Choose dashed AIS lines."}}},
  {"id":"settingAisSmooth","number":960,"family":"ais","group":"prediction","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Lissage du mouvement AIS","help":"Rattrapage visuel des positions AIS"},"en":{"name":"AIS movement smoothing","help":"Smooth the visual transition between received positions."}}},
  {"id":"settingAisMinimumMove","number":961,"family":"ais","group":"watch","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Déplacement AIS minimal","help":"Déplacement AIS minimal"},"en":{"name":"Minimum AIS movement","help":"Adjust the minimum significant AIS displacement."}}},
  {"id":"settingAisMinimumMoveValue","number":962,"family":"ais","group":"watch","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Valeur du seuil de déplacement","help":"Afficher le seuil de déplacement significatif AIS."},"en":{"name":"Displacement threshold value","help":"Displays the selected significant displacement threshold."}}},
  {"id":"settingAisGhostTransparency","number":963,"family":"ais","group":"prediction","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Transparence des fantômes","help":"Transparence du fantôme AIS"},"en":{"name":"AIS ghost transparency","help":"Adjust the transparency of AIS ghost vessels."}}},
  {"id":"settingAisGhostTransparencyValue","number":964,"family":"ais","group":"prediction","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Valeur de transparence du fantôme","help":"Afficher la transparence choisie pour les fantômes AIS."},"en":{"name":"Ghost transparency value","help":"Displays the selected ghost transparency."}}},
  {"id":"settingAisLineTransparency","number":965,"family":"ais","group":"display","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Transparence des tracés","help":"Régler la transparence des lignes AIS."},"en":{"name":"AIS line transparency","help":"Adjust the transparency of AIS lines."}}},
  {"id":"settingAisLineTransparencyValue","number":966,"family":"ais","group":"display","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Valeur de transparence des tracés","help":"Afficher la transparence choisie pour les lignes AIS."},"en":{"name":"Line transparency value","help":"Displays the selected line transparency."}}},
  {"id":"resourceLoad","number":967,"family":"application","group":"technical","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Charge de l’interface","help":"Charge estimée de l’interface : vert fluide, jaune charge moyenne, rouge ralentissement. Ce n’est ni la batterie ni le forfait."},"en":{"name":"Interface load","help":"Estimated interface load: green is smooth, yellow medium, red slow. Not battery or subscription use."}}},
  {"id":"resourceWarning","number":968,"family":"application","group":"technical","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"État des ressources","help":"Afficher une information sur une ressource indisponible."},"en":{"name":"Resource status","help":"Displays information about unavailable resources."}}},
  {"id":"missionCroissantStart","number":969,"family":"services","group":"walking","location":{"screen":"shops","steps":["mapShops"],"status":"available"},"translations":{"fr":{"name":"Recherche de boulangerie","help":"Démarrer une recherche avec trajet vers une boulangerie."},"en":{"name":"Find a bakery","help":"Start a search and route to a bakery."}}},
  {"id":"missionGuidance","number":970,"family":"services","group":"walking","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Guidage piéton","help":"Afficher les indications de guidage."},"en":{"name":"Walking guidance","help":"Displays walking guidance."}}},
  {"id":"missionStop","number":971,"family":"services","group":"walking","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Arrêter le guidage","help":"Arrêter le guidage piéton."},"en":{"name":"Stop guidance","help":"Stop walking guidance."}}},
  {"id":"missionRecalc","number":972,"family":"services","group":"walking","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Recalculer le trajet piéton","help":"Recalculer le trajet piéton."},"en":{"name":"Recalculate walking route","help":"Recalculate the walking route."}}},
  {"id":"missionArrow","number":973,"family":"services","group":"walking","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Flèche de direction","help":"Afficher la direction à suivre."},"en":{"name":"Direction arrow","help":"Displays the direction to follow."}}},
  {"id":"missionInstruction","number":974,"family":"services","group":"walking","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Instruction suivante","help":"Afficher la prochaine instruction de guidage."},"en":{"name":"Next instruction","help":"Displays the next guidance instruction."}}},
  {"id":"bakerySearchStatus","number":975,"family":"services","group":"walking","location":{"screen":"dashboard","steps":[],"status":"conditional"},"translations":{"fr":{"name":"État de la recherche","help":"Afficher l’état de la recherche de boulangeries."},"en":{"name":"Bakery search status","help":"Displays the bakery search status."}}},
  {"id":"mapShops","number":976,"family":"services","group":"shops","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Commerces à proximité","help":"Afficher les commerces et boulangeries proches."},"en":{"name":"Nearby shops","help":"Display nearby shops and bakeries."}}},
  {"id":"shopsEnabled","number":977,"family":"services","group":"shops","location":{"screen":"shops","steps":["mapShops"],"status":"available"},"translations":{"fr":{"name":"Affichage des commerces","help":"Activer ou désactiver l’affichage des commerces."},"en":{"name":"Show shops","help":"Enable or disable shop display."}}},
  {"id":"shopsRadius","number":978,"family":"services","group":"shops","location":{"screen":"shops","steps":["mapShops"],"status":"available"},"translations":{"fr":{"name":"Rayon de recherche des commerces","help":"Régler le rayon de recherche des commerces."},"en":{"name":"Shop search radius","help":"Adjust the shop search radius."}}},
  {"id":"shopsRadiusValue","number":979,"family":"services","group":"shops","location":{"screen":"shops","steps":["mapShops"],"status":"available"},"translations":{"fr":{"name":"Valeur du rayon de recherche","help":"Afficher le rayon de recherche sélectionné."},"en":{"name":"Shop radius value","help":"Displays the selected shop search radius."}}},
  {"id":"shopsBakeries","number":980,"family":"services","group":"shops","location":{"screen":"shops","steps":["mapShops"],"status":"available"},"translations":{"fr":{"name":"Boulangeries","help":"Afficher ou masquer les boulangeries."},"en":{"name":"Bakeries","help":"Show or hide bakeries."}}},
  {"id":"shopsFood","number":981,"family":"services","group":"shops","location":{"screen":"shops","steps":["mapShops"],"status":"available"},"translations":{"fr":{"name":"Commerces alimentaires","help":"Afficher ou masquer les commerces alimentaires."},"en":{"name":"Food shops","help":"Show or hide food shops."}}},
  {"id":"missionDetails","number":982,"family":"services","group":"walking","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Détails du guidage","help":"Consulter le détail de la recherche ou du trajet piéton."},"en":{"name":"Walking route details","help":"View search or walking route details."}}},
  {"id":"settingAisMovementSound","number":983,"family":"ais","group":"watch","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Son de mouvement AIS","help":"Activer ou désactiver le son de mouvement AIS."},"en":{"name":"AIS movement sound","help":"Enable or disable the AIS movement sound."}}},
  {"id":"settingAisFerryRoutes","number":984,"family":"ais","group":"watch","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Trajets de navettes","help":"Afficher ou masquer les trajets de navettes identifiés."},"en":{"name":"Ferry routes","help":"Show or hide recognised ferry routes."}}},
  {"id":"settingAisFerryMemory","number":985,"family":"ais","group":"watch","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Mémoire des trajets de navettes","help":"Régler la mémoire des trajets de navettes."},"en":{"name":"Ferry route memory","help":"Adjust ferry route memory."}}},
  {"id":"tripSelectedPoint","number":986,"family":"navigation","group":"water","location":{"screen":"destination","steps":["nauticDestination"],"status":"conditional"},"translations":{"fr":{"name":"Trajet vers le point sélectionné","help":"Calculer le trajet fluvial jusqu’au dernier point touché sur la carte."},"en":{"name":"Route to selected point","help":"Calculate the waterway route to the last selected point."}}},
  {"id":"tripWorkPoint","number":987,"family":"navigation","group":"water","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Trajet vers un ouvrage","help":"Calculer le trajet fluvial jusqu’à cet ouvrage."},"en":{"name":"Route to facility","help":"Calculate the waterway route to this facility."}}},
  {"id":"tripRoad","number":988,"family":"navigation","group":"land","location":{"screen":"destination","steps":["nauticDestination"],"status":"available"},"translations":{"fr":{"name":"Itinéraire routier","help":"Choisir la destination pour un itinéraire routier en voiture."},"en":{"name":"Driving route","help":"Choose the destination for a driving route."}}},
  {"id":"tripFoot","number":989,"family":"navigation","group":"land","location":{"screen":"destination","steps":["nauticDestination"],"status":"available"},"translations":{"fr":{"name":"Itinéraire à pied","help":"Choisir la destination pour un itinéraire à pied."},"en":{"name":"Walking route","help":"Choose the destination for a walking route."}}},
  {"id":"landRouteGps","number":990,"family":"navigation","group":"land","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Itinéraire terrestre depuis le GPS","help":"Calculer un itinéraire terrestre depuis le GPS."},"en":{"name":"Land route from GPS","help":"Calculate a land route from the GPS position."}}},
  {"id":"landRouteStart","number":991,"family":"navigation","group":"land","location":{"screen":"context","steps":[],"status":"conditional"},"translations":{"fr":{"name":"Point de départ terrestre sur la carte","help":"Choisir un point de départ terrestre sur la carte."},"en":{"name":"Land route start","help":"Choose a land route starting point on the map."}}},
  {"id":"aisRadius","number":992,"family":"ais","group":"reception","location":{"screen":"ais","steps":["aisTrafficStatus"],"status":"available"},"translations":{"fr":{"name":"Rayon AIS","help":"Élargir le rayon de consultation AIS (10 à 500 km)"},"en":{"name":"AIS radius","help":"Extend the AIS viewing radius from 10 to 500 km."}}},
  {"id":"settingAisShowRear","number":993,"family":"ais","group":"display","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Trace parcourue derrière les bateaux AIS","help":"Afficher ou masquer la trace parcourue derrière les bateaux AIS."},"en":{"name":"AIS rear trail","help":"Show or hide the trail behind AIS vessels."}}},
  {"id":"mapShowScale","number":994,"family":"carte","group":"display","location":{"screen":"chartOptions","steps":["mapLayers"],"status":"available"},"translations":{"fr":{"name":"Échelle cartographique","help":"Afficher l’échelle de distance au bas de la carte."},"en":{"name":"Chart scale","help":"Display the distance scale at the bottom of the chart."}}},
  {"id":"aisAnimationSpeed","number":995,"family":"ais","group":"prediction","location":{"screen":"ais","steps":["aisTrafficStatus"],"status":"available"},"translations":{"fr":{"name":"Vitesse de l’animation AIS","help":"Régler la rapidité des déplacements animés sur la carte."},"en":{"name":"AIS animation speed","help":"Adjust the speed of movement animations."}}},
  {"id":"aisRemotePoint","number":996,"family":"ais","group":"reception","location":{"screen":"ais","steps":["aisTrafficStatus"],"status":"available"},"translations":{"fr":{"name":"Consultation AIS à distance","help":"Choisir un point sur la carte et consulter les dernières positions AIS dans un rayon de 50 km, indépendamment de la veille locale."},"en":{"name":"Remote AIS point","help":"Select a point and view the latest AIS positions within 50 km, independently of local watch."}}},
  {"id":"aisFullDetails","number":997,"family":"ais","group":"reception","location":{"screen":"ais","steps":["aisTrafficStatus"],"status":"available"},"translations":{"fr":{"name":"Fiche AIS détaillée","help":"Consulter les informations réellement reçues pour un bateau."},"en":{"name":"Full AIS details","help":"View the information actually received for a vessel."}}},
  {"id":"sondeurDemoStart","number":998,"family":"sondeur","group":"replay","location":{"screen":"sounderSettings","steps":["@sonarSettings"],"status":"available"},"translations":{"fr":{"name":"Marche / arrêt de la simulation","help":"Démarrer ou arrêter le sondeur simulé, sans alertes réelles."},"en":{"name":"Sounder simulation start","help":"Start or stop simulated sounder readings, without real alerts."}}},
  {"id":"nauticMapScale","number":999,"family":"carte","group":"display","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Valeur de l’échelle cartographique","help":"Échelle estimée de la carte au niveau de la barre."},"en":{"name":"Chart scale reading","help":"Estimated chart distance scale at the scale bar."}}},
  {"id":"aisLightFlight","number":1000,"family":"ais","group":"display","location":{"screen":"ais","steps":["aisTrafficStatus"],"status":"available"},"translations":{"fr":{"name":"Animation allégée","help":"Alléger la carte temporairement pendant les animations."},"en":{"name":"Lightweight animation","help":"Temporarily simplify the chart during animations."}}},
  {"id":"mapWaterOnly","number":1001,"family":"carte","group":"display","location":{"screen":"chartOptions","steps":["mapLayers"],"status":"available"},"translations":{"fr":{"name":"Transparence de l’eau","help":"Régler la transparence de l’eau seule, indépendamment de la transparence générale (MapLibre). 0 % désactive l’effet."},"en":{"name":"Water transparency","help":"Adjust water-only transparency independently of general transparency (MapLibre). 0% disables the effect."}}},
  {"id":"mapPaletteChoice","number":1002,"family":"carte","group":"display","location":{"screen":"chartOptions","steps":["mapLayers"],"status":"available"},"translations":{"fr":{"name":"Palette de la carte","help":"Changer les couleurs du fond de carte MapLibre."},"en":{"name":"Chart palette","help":"Change the colours of the MapLibre chart."}}},
  {"id":"settingLanguage","number":1003,"family":"application","group":"technical","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Langue","help":"Choisir la langue de l’aide et des menus déjà traduits."},"en":{"name":"Language","help":"Choose the language for help and translated menus."}}},
  {"id":"settingHelp","number":1004,"family":"application","group":"help","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Aide Nautic","help":"Parcourir les fonctions par famille, lire leur aide et retrouver un objet sur l’écran."},"en":{"name":"Nautic help","help":"Browse functions by family, read explanations and locate an object on screen."}}},
  {"id":"nauticLanguageFrench","number":1005,"family":"application","group":"technical","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Français","help":"Choisir le français pour les textes traduits de Nautic."},"en":{"name":"French","help":"Choose French for Nautic’s translated interface."}}},
  {"id":"nauticLanguageEnglish","number":1006,"family":"application","group":"technical","location":{"screen":"dashboard","steps":[],"status":"available"},"translations":{"fr":{"name":"Anglais","help":"Choisir l’anglais pour les textes traduits de Nautic."},"en":{"name":"English","help":"Choose English for Nautic’s translated interface."}}},
  {"id":"settingCentralHeight","number":1007,"family":"application","group":"appearance","location":{"screen":"settings","steps":["nauticSettingsButton"],"status":"available"},"translations":{"fr":{"name":"Hauteur de l’écran central","help":"Agrandir la zone carte, caméra centrale et sondeur. Les espaces verticaux entre les rangées et autour de la carte diminuent d’abord, puis légèrement la hauteur des boutons. L’écartement horizontal reste inchangé. 0 % restaure la disposition habituelle."},"en":{"name":"Central display height","help":"Enlarge the chart, central camera and sounder area. Reduce vertical gaps between rows and around the chart first, then slightly reduce button heights. Horizontal spacing is unchanged. 0% restores the usual layout."}}}
 ];
 const byId=Object.create(null),byNumber=Object.create(null),numbers={};
 for(const row of records){
  if(byId[row.id]||byNumber[row.number])throw Error('Duplicate Nautic object: '+row.id);
  Object.freeze(row.location.steps);Object.freeze(row.location);
  for(const translation of Object.values(row.translations))Object.freeze(translation);
  Object.freeze(row.translations);Object.freeze(row);
  byId[row.id]=row;byNumber[row.number]=row;numbers[row.id]=row.number;
 }
 const languages=Object.freeze({fr:'Français',en:'English'});
 let language='fr';try{const saved=root.localStorage?.getItem('nautic-language');if(Object.prototype.hasOwnProperty.call(languages,saved))language=saved;}catch(_){}
 const lookup=value=>byId[String(value)]||byNumber[String(value)]||null;
 const text=(value,field='name',lang=language)=>{const row=lookup(value);return row?.translations[lang]?.[field]||row?.translations.fr[field]||'';};
 function setLanguage(lang){
  if(!Object.prototype.hasOwnProperty.call(languages,lang))return false;
  language=lang;try{root.localStorage?.setItem('nautic-language',lang);}catch(_){}
  try{root.NauticAndroid?.writeSetting?.('nautic-language',lang);}catch(_){}
  if(root.document?.documentElement)root.document.documentElement.lang=lang;
  if(root.dispatchEvent&&root.Event)root.dispatchEvent(new root.Event('nautic-language-change'));
  return true;
 }
 if(root.document?.documentElement)root.document.documentElement.lang=language;
 root.NauticCatalog=Object.freeze({records:Object.freeze(records),families:Object.freeze(families),languages,lookup,text,language:()=>language,setLanguage});
 // Historical API: derived, not a second registry.
 root.NauticObjectNumbers=Object.freeze(numbers);
})(window);
