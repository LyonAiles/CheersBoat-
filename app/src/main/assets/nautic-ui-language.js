/* Local, reviewed UI strings. No external translation and no mutation of user data.
   Object names and their help remain in NauticCatalog. This lexicon covers
   the actual shorter labels, menu sentences and live status prefixes. */
(function(root){
 const catalog=root.NauticCatalog,doc=root.document;if(!catalog||!doc)return;
 const pairs=[
  ["Paramètres","Settings","Instellingen"],
  ["Enregistrer","Save","Opslaan"],
  ["✓ Enregistré","✓ Saved","✓ Opgeslagen"],
  ["● Enregistrer","● Save","● Opslaan"],
  ["Fermer","Close","Sluiten"],
  ["Quitter","Exit","Afsluiten"],
  ["Annuler","Cancel","Annuleren"],
  ["Retour","Back","Terug"],
  ["Tout déplier","Expand all","Alles uitklappen"],
  ["Tout replier","Collapse all","Alles inklappen"],
  ["Oui","Yes","Ja"],
  ["Non","No","Nee"],
  ["Activer","Enable","Inschakelen"],
  ["Désactiver","Disable","Uitschakelen"],
  ["▶ Activer","▶ Enable","▶ Inschakelen"],
  ["▶ Veille","▶ Watch","▶ Bewaking"],
  ["● Veille active","● Watch active","● Bewaking actief"],
  ["Connexion…","Connecting…","Verbinden…"],
  ["Positionnement…","Positioning…","Positie bepalen…"],
  ["Apparence et disposition","Appearance and layout","Uiterlijk en indeling"],
  ["Modèle de présentation","Layout template","Indelingssjabloon"],
  ["Manœuvres — caméras agrandies","Manoeuvring — enlarged cameras","Manoeuvreren — vergrote camera's"],
  ["Personnalisé","Custom","Aangepast"],
  ["↔ Déplacer les panneaux","↔ Rearrange panels","↔ Panelen verplaatsen"],
  ["Thème","Theme","Thema"],
  ["Nautic bleu","Nautic blue","Nautic-blauw"],
  ["Jour clair","Light day","Heldere dag"],
  ["Nuit rouge","Red night","Rode nacht"],
  ["Contraste élevé","High contrast","Hoog contrast"],
  ["Couleurs personnalisées","Custom colours","Aangepaste kleuren"],
  ["Couleur principale","Main colour","Hoofdkleur"],
  ["Fond des panneaux","Panel background","Paneelachtergrond"],
  ["Fond","Background","Achtergrond"],
  ["Dégradé","Gradient","Kleurverloop"],
  ["Fond marin","Seabed","Zeebodem"],
  ["Panneaux translucides","Translucent panels","Doorschijnende panelen"],
  ["Forme des boutons","Button shape","Knopvorm"],
  ["Arrondis","Rounded","Afgerond"],
  ["Carrés / plats","Square / flat","Vierkant / plat"],
  ["Ronds","Round","Rond"],
  ["Contours seuls","Outline only","Alleen omtrek"],
  ["Transparence du tableau de bord","Dashboard transparency","Dashboardtransparantie"],
  ["Animation après 10 secondes sans action","Animate after 10 seconds of inactivity","Animatie na 10 seconden inactiviteit"],
  ["Mesurer le coût des effets · 54 secondes","Measure effects overhead · 54 seconds","Belasting van effecten meten · 54 seconden"],
  ["Dernière mesure","Last measurement","Laatste meting"],
  ["Journal des opérations","Operation log","Activiteitenlogboek"],
  ["Amplitude du fond marin","Seabed movement amplitude","Amplitude zeebodembeweging"],
  ["Vitesse du mouvement","Movement speed","Bewegingssnelheid"],
  ["Variation de transparence","Transparency variation","Transparantievariatie"],
  ["Carte liée au 703 : 15 points d’opacité supplémentaires (désactivé : carte opaque)","Chart linked to 703: 15 additional opacity points (off: opaque chart)","Kaart gekoppeld aan 703: 15 punten extra dekking (uit: ondoorzichtige kaart)"],
  ["Écartement des boutons","Button spacing","Afstand tussen knoppen"],
  ["Taille générale","Overall size","Algemene grootte"],
  ["Hauteur de l’écran central","Central display height","Hoogte centraal scherm"],
  ["0 % : disposition habituelle. Réduit d’abord les espaces verticaux entre les rangées et autour de la carte, puis légèrement la hauteur des boutons.","0%: usual layout. First reduces vertical gaps between rows and around the chart, then slightly reduces button heights.","0%: normale indeling. Verkleint eerst verticale tussenruimten tussen rijen en rond de kaart, daarna licht de knophoogte."],
  ["Nautic accepte le redimensionnement Android. Le mode fenêtre flottante dépend du téléphone.","Nautic supports Android resizing. Floating-window mode depends on the phone.","Nautic ondersteunt Android-vensteraanpassing. Zwevend venster hangt af van de telefoon."],
  ["Tableau de bord","Dashboard","Dashboard"],
  ["Carte · GPS","Chart · GPS","Kaart · GPS"],
  ["Rafraîchissement du point GPS","GPS position refresh","GPS-positie vernieuwen"],
  ["Cadence d’affichage de la position sur la carte, selon les relevés GPS disponibles.","Chart position refresh rate, subject to available GPS fixes.","Verversingsinterval van de kaartpositie, afhankelijk van beschikbare GPS-metingen."],
  ["Mon Bateau · localisation","My Boat · location","Mijn boot · locatie"],
  ["Position utilisée pour la météo et les informations locales","Position used for weather and local information","Positie voor weer en lokale informatie"],
  ["GPS actuel","Current GPS","Huidige GPS"],
  ["Point GPS mémorisé","Saved GPS point","Opgeslagen GPS-punt"],
  ["Latitude mémorisée (de −90 à 90)","Saved latitude (−90 to 90)","Opgeslagen breedtegraad (−90 tot 90)"],
  ["Longitude mémorisée (de −180 à 180)","Saved longitude (−180 to 180)","Opgeslagen lengtegraad (−180 tot 180)"],
  ["Mémoriser ma position actuelle","Save my current position","Mijn huidige positie opslaan"],
  ["La photo du port et les données du bief sont affichées seulement avec le choix Châtillon.","The harbour photo and canal-reach data appear only when Châtillon is selected.","De havenfoto en gegevens van het kanaalpand verschijnen alleen als Châtillon is gekozen."],
  ["Seuil de déplacement confirmé (m)","Confirmed movement threshold (m)","Drempel bevestigde verplaatsing (m)"],
  ["Arrêt prolongé (minutes)","Prolonged stop (minutes)","Langdurige stilstand (minuten)"],
  ["Carte et ouvrages fluviaux","Chart and waterway facilities","Kaart en vaarwegvoorzieningen"],
  ["Base partagée de navigation (adresse HTTPS, facultative)","Shared navigation database (optional HTTPS address)","Gedeelde vaargegevensbank (optioneel HTTPS-adres)"],
  ["Les lots sont conservés sur cet appareil. Sans base partagée configurée : recherche externe, une zone à la fois. Les informations VNF actuelles restent à revérifier.","Data batches are stored on this device. Without a shared database: external search, one area at a time. Current VNF information still needs checking.","Gegevenspakketten blijven op dit apparaat. Zonder gedeelde database: extern zoeken, één gebied tegelijk. Actuele VNF-informatie moet worden gecontroleerd."],
  ["Moteur de carte","Chart engine","Kaartengine"],
  ["Aucun fond de carte","No chart background","Geen kaartachtergrond"],
  ["MapLibre · libellés horizontaux","MapLibre · horizontal labels","MapLibre · horizontale labels"],
  ["Carte classique · retour arrière","Classic chart · fallback","Klassieke kaart · terugvaloptie"],
  ["MapLibre utilise le fond vectoriel OpenFreeMap. Si le chargement ou WebGL échoue, aucun autre fond n’est imposé. Les réglages classiques sont conservés.","MapLibre uses the OpenFreeMap vector background. If loading or WebGL fails, no other chart is forced. Classic settings are retained.","MapLibre gebruikt de vectorkaart van OpenFreeMap. Bij laad- of WebGL-problemen wordt geen andere kaart opgedrongen. Klassieke instellingen blijven behouden."],
  ["Afficher les ouvrages fluviaux OpenStreetMap","Show OpenStreetMap waterway facilities","OpenStreetMap-vaarwegvoorzieningen tonen"],
  ["Taille des pictogrammes","Symbol size","Symboolgrootte"],
  ["Ouvrages à positionner","Facilities to display","Te tonen voorzieningen"],
  ["Écluses","Locks","Sluizen"],
  ["Ports et marinas","Ports and marinas","Havens en jachthavens"],
  ["Haltes et amarrages","Stops and moorings","Haltes en aanlegplaatsen"],
  ["Ponts","Bridges","Bruggen"],
  ["Barrages","Dams","Dammen"],
  ["Seuils","Weirs","Stuwen"],
  ["Tunnels","Tunnels","Tunnels"],
  ["Cales de mise à l’eau","Slipways","Trailerhellingen"],
  ["Panneaux de navigation","Navigation signs","Scheepvaarttekens"],
  ["Points d’alerte du sondeur","Sounder alert points","Dieptewaarschuwingspunten"],
  ["Rayon d’affichage autour du bateau (km, de 1 à 100)","Display radius around the boat (km, 1 to 100)","Weergavestraal rond de boot (km, 1 tot 100)"],
  ["Sélection autour du bateau, dans toutes les directions. Au-delà de 10 km, les points lointains utilisent des données allégées et des distances à vol d’oiseau. Actualisation après progression ; cache local. Les distances par le réseau ne désignent pas un itinéraire choisi : bifurcations à confirmer. Sans raccordement, distance à vol d’oiseau explicitement indiquée.","Selection around the boat in all directions. Beyond 10 km, distant points use simplified data and straight-line distances. Refresh after travel; local cache. Network distances are not a selected route: check junctions. If no connection exists, straight-line distance is explicitly indicated.","Selectie rond de boot in alle richtingen. Verder dan 10 km: vereenvoudigde gegevens en hemelsbrede afstanden. Vernieuwing na verplaatsing; lokale cache. Netwerkafstanden zijn geen gekozen route: controleer splitsingen. Zonder aansluiting wordt hemelsbrede afstand aangegeven."],
  ["Bateau","Boat","Boot"],
  ["Nom du bateau","Boat name","Bootnaam"],
  ["Téléphone de rappel (inclus dans les SMS)","Callback phone number (included in SMS)","Terugbelnummer (in SMS)"],
  ["Carburant estimé consommé","Estimated fuel used","Geschat brandstofverbruik"],
  ["Appels","Calls","Oproepen"],
  ["Mode d’appel","Call mode","Belmodus"],
  ["Domaine SIP fourni par l’opérateur","SIP domain supplied by the provider","SIP-domein van de provider"],
  ["Autoriser le SIP pour les secours si mon opérateur confirme la prise en charge","Allow SIP for emergency calls if my provider confirms support","SIP voor noodoproepen toestaan als de provider ondersteuning bevestigt"],
  ["Configure une application SIP Android avec un abonnement permettant les appels vers les fixes et mobiles. Confirme auprès de ton opérateur l’acheminement des secours et la localisation de l’appelant. Le 114 par SMS conserve son propre parcours.","Configure an Android SIP app with a plan supporting landline and mobile calls. Confirm emergency routing and caller location with your provider. SMS to 114 retains its own process.","Stel een Android-SIP-app in met een abonnement voor vaste en mobiele nummers. Bevestig bij je provider de afhandeling van noodoproepen en de locatie van de beller. SMS naar 114 behoudt zijn eigen procedure."],
  ["Mode TEST actif","TEST mode active","TEST-modus actief"],
  ["Mode RÉEL actif","LIVE mode active","WERKELIJKE modus actief"],
  ["Basculer TEST / RÉEL (code)","Switch TEST / LIVE (code)","Wissel TEST / WERKELIJK (code)"],
  ["Analyse du réseau local","Local network scan","Lokaal netwerk scannen"],
  ["🔌 Prises","🔌 Smart plugs","🔌 Slimme stekkers"],
  ["🔎 Analyser le réseau Wi-Fi","🔎 Scan Wi-Fi network","🔎 Wi-Fi-netwerk scannen"],
  ["Aucune adresse ne sera remplacée sans validation.","No address will be replaced without confirmation.","Geen adres wordt zonder bevestiging vervangen."],
  ["Prises intelligentes — libellés et adresses","Smart plugs — labels and addresses","Slimme stekkers — labels en adressen"],
  ["Libellé","Label","Label"],
  ["Adresse IP locale","Local IP address","Lokaal IP-adres"],
  ["Ces paramètres préparent la connexion locale Tuya. Les interrupteurs ne seront activés qu'après validation du protocole de commande.","These settings prepare a local Tuya connection. Switches are enabled only after validation of the control protocol.","Deze instellingen bereiden de lokale Tuya-verbinding voor. Schakelaars worden pas geactiveerd na validatie van het bedieningsprotocol."],
  ["Caméras — réglages indépendants","Cameras — individual settings","Camera's — afzonderlijke instellingen"],
  ["Simulation : utiliser la caméra 42 si la 41 ou la 43 est sans adresse","Simulation: use camera 42 if camera 41 or 43 has no address","Simulatie: gebruik camera 42 als camera 41 of 43 geen adres heeft"],
  ["Appui de plus d’une seconde pour zoomer sur un point, puis simple toucher pour revenir. Double-touche une vidéo pour la relancer. Pince pour zoomer, puis glisse pour déplacer l’image. En paysage, touche le médaillon pour inverser les vues.","Press for over one second to zoom in at a point, then tap to return. Double-tap video to restart. Pinch to zoom, then drag to pan. In landscape, tap the inset to switch views.","Druk langer dan één seconde om op een punt in te zoomen en tik om terug te keren. Tik dubbel op video om opnieuw te starten. Knijp om te zoomen en sleep om te verschuiven. Tik in landschap op de inzet om beelden te wisselen."],
  ["Nom du panneau","Panel name","Paneelnaam"],
  ["Application","App","App"],
  ["Flux réseau","Network stream","Netwerkstream"],
  ["Autre application Android","Other Android app","Andere Android-app"],
  ["Paquet Android","Android package","Android-pakket"],
  ["Lien profond (facultatif)","Deep link (optional)","Deep link (optioneel)"],
  ["Adresse RTSP / MJPEG / HTTP","RTSP / MJPEG / HTTP address","RTSP / MJPEG / HTTP-adres"],
  ["Identifiants locaux RTSP","Local RTSP credentials","Lokale RTSP-inloggegevens"],
  ["🖼 Image du panneau","🖼 Panel image","🖼 Paneelafbeelding"],
  ["🔎 Tester les activités Android","🔎 Test Android activities","🔎 Android-activiteiten testen"],
  ["Hauteur d’eau","Water level","Waterstand"],
  ["Saisir un relevé de hauteur d’eau","Enter a water level reading","Waterstandmeting invoeren"],
  ["Liaison avec une jumelle distante","Remote companion connection","Verbinding op afstand"],
  ["Configurer / activer la liaison","Configure / enable connection","Verbinding instellen / activeren"],
  ["Module préparatoire : appareil à bord et appareil distant, relais HTTPS à configurer. États et dernières alertes uniquement.","Preparatory module: onboard and remote devices, HTTPS relay to configure. Status and latest alerts only.","Voorbereidende module: apparaat aan boord en op afstand, HTTPS-relay instellen. Alleen status en recente waarschuwingen."],
  ["Alertes des caméras","Camera alerts","Camerawaarschuwingen"],
  ["Choisis les types reçus pour chaque veille. Active ou arrête ensuite la veille depuis son bouton sur l’accueil. Seuls les événements transmis par la caméra peuvent déclencher une alerte.","Choose the alert types for each watch. Then start or stop it using its dashboard button. Only events received from the camera can trigger an alert.","Kies de gebeurtenistypen per bewaking. Start of stop de bewaking via de dashboardknop. Alleen door de camera gemelde gebeurtenissen kunnen een waarschuwing activeren."],
  ["Trématage · caméra mobile","Overtaking · movable camera","Inhalen · beweegbare camera"],
  ["Son d’alerte","Alert sound","Waarschuwingsgeluid"],
  ["Cloche","Bell","Bel"],
  ["Klaxon du bateau","Boat horn","Scheepshoorn"],
  ["Silencieux","Silent","Stil"],
  ["▶ Écouter","▶ Listen","▶ Luisteren"],
  ["Véhicule","Vehicle","Voertuig"],
  ["Personne","Person","Persoon"],
  ["Mouvement général","General motion","Algemene beweging"],
  ["Mouvement général peut aussi signaler des remous ou de la végétation. Aucun type coché : aucune alerte pour cette veille.","General motion may also detect water turbulence or vegetation. If no type is selected, this watch sends no alerts.","Algemene beweging kan ook waterbeweging of begroeiing detecteren. Geen type gekozen: geen waarschuwingen voor deze bewaking."],
  ["Contacts locaux et personnels","Local and personal contacts","Lokale en persoonlijke contacten"],
  ["Une ligne par contact : nom ; numéro ; motif. Contacts personnels : appels téléphoniques uniquement.","One line per contact: name; number; reason. Personal contacts: telephone calls only.","Eén regel per contact: naam; nummer; reden. Persoonlijke contacten: alleen telefonisch."],
  ["Choisir les cartes","Choose charts","Kaarten kiezen"],
  ["Rétablir les boutons","Reset buttons","Knoppen herstellen"],
  ["Sonde","Sounder","Dieptemeter"],
  ["Sondeur","Depth sounder","Dieptemeter"],
  ["Liaison SonarPhone SP200A","SonarPhone SP200A connection","SonarPhone SP200A-verbinding"],
  ["Liaison arrêtée","Connection stopped","Verbinding gestopt"],
  ["Faisceau","Beam","Bundel"],
  ["20° · étroit","20° · narrow","20° · smal"],
  ["40° · large","40° · wide","40° · breed"],
  ["Connecter le SP200A","Connect SP200A","SP200A verbinden"],
  ["Déconnecter le SP200A","Disconnect SP200A","SP200A verbreken"],
  ["Démonstration sans sonde","Demonstration without transducer","Demonstratie zonder transducer"],
  ["Arrêter la démonstration","Stop demonstration","Demonstratie stoppen"],
  ["Commandes et trames du SP200A…","SP200A controls and frames…","SP200A-bediening en frames…"],
  ["Rester connecté au Wi-Fi SonarPhone. Mesure reçue sous la sonde, sans correction d’inclinaison ni d’immersion.","Stay connected to SonarPhone Wi-Fi. Readings are taken below the transducer, without tilt or immersion correction.","Blijf verbonden met SonarPhone-Wi-Fi. Meting onder de transducer, zonder correctie voor helling of onderdompeling."],
  ["Profondeur et seuils","Depth and thresholds","Diepte en drempels"],
  ["Échelle graphique · profondeur maximale","Graph scale · maximum depth","Grafiekschaal · maximale diepte"],
  ["Prudence · seuil de notification","Caution · notification threshold","Voorzichtigheid · meldingsdrempel"],
  ["Tirant d’eau","Draught","Diepgang"],
  ["Seuil d’alerte","Alert threshold","Waarschuwingsdrempel"],
  ["Fond automatique au seuil de prudence","Automatic bottom at the caution threshold","Automatische bodem bij voorzichtigheidsdrempel"],
  ["Affichage","Display","Weergave"],
  ["Transparence","Transparency","Transparantie"],
  ["Position du relevé","Reading position","Meetpositie"],
  ["Largeur","Width","Breedte"],
  ["Couleur des barres","Bar colour","Balkkleur"],
  ["Selon les seuils","By thresholds","Volgens drempels"],
  ["Noir","Black","Zwart"],
  ["Gris neutre très foncé","Very dark neutral grey","Zeer donker neutraal grijs"],
  ["Bleu très foncé","Very dark blue","Zeer donker blauw"],
  ["Vert très foncé","Very dark green","Zeer donker groen"],
  ["Ligne de coque","Hull outline","Rompsilhouet"],
  ["Pierres et végétation sur l’historique","Stones and vegetation on history","Stenen en begroeiing in de historie"],
  ["Vision sous-marine","Underwater view","Onderwaterbeeld"],
  ["Photo d’origine","Original photo","Originele foto"],
  ["Eau claire","Clear water","Helder water"],
  ["Eau profonde","Deep water","Diep water"],
  ["Surface bleue","Blue surface","Blauw oppervlak"],
  ["Voile d’ondes sur la carte","Wave overlay on chart","Golflaag op kaart"],
  ["Désactivé","Off","Uit"],
  ["Ondes fines","Fine waves","Fijne golven"],
  ["Ondes larges","Wide waves","Brede golven"],
  ["Vert diffus","Diffuse green","Diffuus groen"],
  ["Rayons du soleil","Sun rays","Zonnestralen"],
  ["Scintillement du fond","Bottom shimmer","Bodemschittering"],
  ["Vue et cadence","View and timing","Weergave en timing"],
  ["Vue","View","Weergave"],
  ["Barres","Bars","Balken"],
  ["Relief","Relief","Reliëf"],
  ["Repères sur toute la largeur","Full-width markers","Markeringen over volle breedte"],
  ["Espace d’eau","Water space","Waterruimte"],
  ["Couleur des ondes","Wave colour","Golfkleur"],
  ["Blanc perle","Pearl white","Parelwit"],
  ["Bleu","Blue","Blauw"],
  ["Vert","Green","Groen"],
  ["Épaisseur des ondes","Wave thickness","Golfdikte"],
  ["Vitesse de simulation","Simulation speed","Simulatiesnelheid"],
  ["Lisser les transitions du graphique réel","Smooth live graph transitions","Live grafiekovergangen afvlakken"],
  ["Défilement","Scrolling","Scrollen"],
  ["Lissé","Smoothed","Afgevlakt"],
  ["Pas de temps graphique","Graph time step","Grafiektijdstap"],
  ["Selon la réception","From received data","Volgens ontvangen gegevens"],
  ["Fixé","Fixed","Vast"],
  ["Pas temporel","Time step","Tijdstap"],
  ["Alertes sur la carte","Alerts on the chart","Waarschuwingen op de kaart"],
  ["Courriel de test","Test email","Testmail"],
  ["Ton adresse","Your address","Jouw adres"],
  ["Destination","Destination","Bestemming"],
  ["Annuler le choix","Cancel selection","Keuze annuleren"],
  ["Itinéraire fluvial","Waterway route","Vaarroute"],
  ["Itinéraire routier","Driving route","Autoroute"],
  ["Itinéraire à pied","Walking route","Looproute"],
  ["Itinéraire vers le dernier point touché","Route to last selected point","Route naar laatst gekozen punt"],
  ["Rechercher une ville","Search for a town","Plaats zoeken"],
  ["Trajets enregistrés","Saved routes","Opgeslagen routes"],
  ["Points de gabarit limitants","Restrictive dimensions","Beperkende afmetingen"],
  ["Voies accessibles","Accessible waterways","Toegankelijke vaarwegen"],
  ["Effacer les tracés verts","Clear green tracks","Groene trajecten wissen"],
  ["Masquer les trajets sélectionnés","Hide selected routes","Gekozen routes verbergen"],
  ["Avis de navigation","Navigation notices","Scheepvaartberichten"],
  ["Voir le parcours","View route","Route bekijken"],
  ["Choisir le départ sur la carte","Choose start on chart","Start op kaart kiezen"],
  ["Relancer le calcul","Recalculate","Herberekenen"],
  ["Mémoriser ce trajet","Save this route","Deze route opslaan"],
  ["Mémoriser le trajet","Save route","Route opslaan"],
  ["Signaler un tronçon fermé","Report a closed section","Stremming melden"],
  ["Effacer le trajet","Clear route","Route wissen"],
  ["Nom","Name","Naam"],
  ["Commune française","French town","Franse plaats"],
  ["Rechercher","Search","Zoeken"],
  ["Fermeture du tronçon","Section closure","Stremming vaarwegdeel"],
  ["Date de réouverture","Reopening date","Heropeningsdatum"],
  ["Enregistrer la fermeture","Save closure","Stremming opslaan"],
  ["Supprimer la fermeture","Remove closure","Stremming verwijderen"],
  ["Enregistrer le trajet","Save route","Route opslaan"],
  ["Tirant d’air","Air draught","Doorvaarthoogte"],
  ["Hors gabarit","Outside size limits","Buiten de afmetingsgrenzen"],
  ["Ouvrage fluvial","Waterway facility","Vaarwegvoorziening"],
  ["Ouvrages autour du bateau","Facilities around the boat","Voorzieningen rond de boot"],
  ["Ouvrages autour du point choisi","Facilities around the selected point","Voorzieningen rond het gekozen punt"],
  ["Actualiser","Refresh","Vernieuwen"],
  ["Site web","Website","Website"],
  ["Appeler","Call","Bellen"],
  ["COURANT ESTIMÉ","ESTIMATED CURRENT","GESCHATTE STROMING"],
  ["Réception et journal","Reception and log","Ontvangst en logboek"],
  ["Bateaux et projections","Vessels and predictions","Schepen en voorspellingen"],
  ["Tracés","Trails","Sporen"],
  ["Rencontres et Trématage","Encounters and overtaking","Ontmoetingen en inhalen"],
  ["AIS expérimental · veille locale 10 km (Open Waters)","Experimental AIS · local watch 10 km (Open Waters)","Experimentele AIS · lokale bewaking 10 km (Open Waters)"],
  ["Transparence du bateau fantôme","Ghost vessel transparency","Transparantie spookbeelden"],
  ["Transparence des lignes fantômes","Ghost line transparency","Transparantie spooklijnen"],
  ["Afficher les tracés arrière","Show rear trails","Sporen achter schepen tonen"],
  ["Parcours de bacs / navettes appris et mémorisés","Learned and saved ferry routes","Geleerde en opgeslagen veerbootroutes"],
  ["Nouveau bateau en mouvement · alertes groupées","New moving vessel · grouped alerts","Nieuw varend schip · gegroepeerde waarschuwingen"],
  ["Entourage sombre des lignes","Dark line outlines","Donkere lijnomtrekken"],
  ["Lignes en pointillés serrés","Closely dashed lines","Dicht gestreepte lijnen"],
  ["Rattrapage visuel rapide à réception","Fast visual catch-up on reception","Snel visueel bijwerken bij ontvangst"],
  ["Charger aussi les positions déjà anciennes à la connexion","Also load older positions on connection","Oudere posities bij verbinding laden"],
  ["Parcours de navettes mémorisés","Saved ferry routes","Opgeslagen veerbootroutes"],
  ["Survie du fantôme sans nouveau relevé","Ghost retention without a new report","Bewaartermijn spookbeeld zonder nieuwe melding"],
  ["Aucun déplacement confirmé dans le périmètre.","No confirmed movement in this area.","Geen bevestigde beweging in dit gebied."],
  ["Ancien","Old","Oud"],
  ["Type inconnu","Unknown type","Onbekend type"],
  ["Distance inconnue","Unknown distance","Onbekende afstand"],
  ["Vitesse inconnue","Unknown speed","Onbekende snelheid"],
  ["Dimensions inconnues","Unknown dimensions","Onbekende afmetingen"],
  ["S’approche","Approaching","Nadert"],
  ["S’éloigne","Moving away","Vaart weg"],
  ["À l’arrêt","Stopped","Stilstand"],
  ["Navette probable","Likely ferry","Waarschijnlijk veerboot"],
  ["Ancrage ?","Possible anchorage","Mogelijk voor anker"],
  ["Immobile","Stationary","Onbeweeglijk"],
  ["Pêche","Fishing","Visserij"],
  ["Remorquage","Towing","Slepen"],
  ["Remorquage de grand convoi","Large tow","Grote sleep"],
  ["Dragage / travaux sous-marins","Dredging / underwater works","Baggeren / onderwaterwerk"],
  ["Opérations de plongée","Diving operations","Duikwerkzaamheden"],
  ["Militaire","Military","Militair"],
  ["Voilier","Sailing vessel","Zeilschip"],
  ["Plaisance à moteur","Motor pleasure craft","Motorpleziervaartuig"],
  ["Pilotage","Pilot vessel","Loodsvaartuig"],
  ["Recherche et sauvetage","Search and rescue","Zoek- en reddingsdienst"],
  ["Service portuaire","Harbour service","Havendienst"],
  ["Lutte antipollution","Pollution control","Verontreinigingsbestrijding"],
  ["Police / contrôle","Law enforcement","Handhaving"],
  ["Transport médical","Medical transport","Medisch transport"],
  ["Navire non combattant","Non-combatant vessel","Niet-gevechtsvaartuig"],
  ["Navire à effet de sol","Wing-in-ground craft","Grondeffectvaartuig"],
  ["Navire à grande vitesse","High-speed craft","Hogesnelheidsvaartuig"],
  ["Passagers","Passengers","Passagiers"],
  ["Navire-citerne","Tanker","Tanker"],
  ["Autre navire","Other vessel","Ander vaartuig"],
  ["non renseigné","Not reported","Niet gemeld"],
  ["Rayon AIS","AIS radius","AIS-straal"],
  ["AIS distant · 50 km","Remote AIS · 50 km","AIS op afstand · 50 km"],
  ["Fiches AIS","AIS vessel details","AIS-scheepsgegevens"],
  ["Animation","Animation","Animatie"],
  ["Carte simplifiée pendant les déplacements","Simplified chart during movement","Vereenvoudigde kaart tijdens beweging"],
  ["Âge","Age","Ouderdom"],
  ["Dist.","Dist.","Afst."],
  ["Type / état","Type / status","Type / status"],
  ["Aucun bateau reçu","No vessels received","Geen schepen ontvangen"],
  ["Retour AIS","Back to AIS","Terug naar AIS"],
  ["Retour à la liste","Back to list","Terug naar lijst"],
  ["Journal des réceptions AIS","AIS reception log","AIS-ontvangstlogboek"],
  ["Suivi AIS","AIS tracking","AIS-volgen"],
  ["Activer le suivi AIS","Enable AIS tracking","AIS-volgen inschakelen"],
  ["Trajet estimé","Estimated route","Geschatte route"],
  ["TRAJET ESTIMÉ","ESTIMATED ROUTE","GESCHATTE ROUTE"],
  ["Remorqueur","Tug","Sleepboot"],
  ["Bateau passager","Passenger vessel","Passagiersschip"],
  ["Navette","Ferry","Veerboot"],
  ["Arrêt","Stopped","Stilstand"],
  ["Manœuvre","Manoeuvring","Manoeuvreren"],
  ["Mouvement","Moving","In beweging"],
  ["Carburant","Fuel","Brandstof"],
  ["Conso.","Cons.","Verbr."],
  ["Autonomie","Range","Bereik"],
  ["Carburant avant déduction des consommations suivies (L)","Fuel before tracked consumption is deducted (L)","Brandstof vóór aftrek van bijgehouden verbruik (L)"],
  ["Capacité du réservoir (L)","Tank capacity (L)","Tankinhoud (L)"],
  ["Consommation de référence (L/h)","Reference consumption (L/h)","Referentieverbruik (L/u)"],
  ["Chauffage actif","Heating active","Verwarming actief"],
  ["Journal de bord","Logbook","Logboek"],
  ["Points enregistrés","Recorded points","Opgeslagen punten"],
  ["Distance GPS estimée","Estimated GPS distance","Geschatte GPS-afstand"],
  ["Exporter CSV","Export CSV","CSV exporteren"],
  ["Effacer les relevés","Clear readings","Metingen wissen"],
  ["Vitesse GPS","GPS speed","GPS-snelheid"],
  ["Vitesse · maximum 30 km/h","Speed · maximum 30 km/h","Snelheid · maximaal 30 km/u"],
  ["Cap et orientation","Heading and orientation","Koers en oriëntatie"],
  ["Météo","Weather","Weer"],
  ["En attente du GPS","Waiting for GPS","Wachten op GPS"],
  ["GPS en attente","Waiting for GPS","Wachten op GPS"],
  ["Météo indisponible · toucher pour réessayer","Weather unavailable · tap to retry","Weer niet beschikbaar · tik om opnieuw te proberen"],
  ["Météo indisponible. Vérifie la connexion, puis rouvre le panneau.","Weather unavailable. Check the connection, then reopen the panel.","Weer niet beschikbaar. Controleer de verbinding en open het paneel opnieuw."],
  ["Vent — prochaines 10 heures","Wind — next 10 hours","Wind — komende 10 uur"],
  ["Ciel dégagé","Clear sky","Heldere hemel"],
  ["Éclaircies","Sunny intervals","Opklaringen"],
  ["Ciel couvert","Overcast","Bewolkt"],
  ["Brouillard","Fog","Mist"],
  ["Pluie","Rain","Regen"],
  ["Neige","Snow","Sneeuw"],
  ["Averses","Showers","Buien"],
  ["Orage","Thunderstorm","Onweer"],
  ["Trématage","Overtaking","Inhalen"],
  ["Bâbord","Port","Bakboord"],
  ["Tribord","Starboard","Stuurboord"],
  ["Caméra avant","Forward camera","Voorcamera"],
  ["Caméra latérale","Side camera","Zijcamera"],
  ["Caméra facultative","Optional camera","Optionele camera"],
  ["Toucher pour afficher / configurer","Tap to view / configure","Tik om te bekijken / instellen"],
  ["Fond indisponible · tracé possible","Chart unavailable · route still possible","Kaart niet beschikbaar · route nog mogelijk"],
  ["Commerces à proximité","Nearby shops","Winkels in de buurt"],
  ["Afficher les commerces","Show shops","Winkels tonen"],
  ["Rayon","Radius","Straal"],
  ["Boulangeries","Bakeries","Bakkerijen"],
  ["Commerces alimentaires","Food shops","Levensmiddelenwinkels"],
  ["GPS actuel","Current GPS","Huidige GPS"],
  ["Itinéraire","Route","Route"]
 ];
 // Catalogue translations fill the unambiguous exact object names, explicit UI
 // entries override them when an actual button or field uses a different label.
 const dictionaries={en:new Map(),nl:new Map()};
 for(const row of catalog.records){const {fr,en,nl}=row.translations;if(fr?.name&&en?.name)dictionaries.en.set(fr.name,en.name);if(fr?.name&&nl?.name)dictionaries.nl.set(fr.name,nl.name);}
 for(const [fr,en,nl] of pairs){dictionaries.en.set(fr,en);dictionaries.nl.set(fr,nl);}
 const tr=(fr,en,nl)=>catalog.language()==='en'?en:catalog.language()==='nl'?nl:fr;
 function translate(value,lang=catalog.language(),context=''){
  if(!dictionaries[lang]||typeof value!=='string'||!value.trim())return value;
  const lead=value.match(/^\s*/)[0],tail=value.match(/\s*$/)[0];const body=value.trim();
  const map=dictionaries[lang],nl=lang==='nl';
  let converted=map.get(body);
  if(converted===undefined&&body.endsWith(' :')){const base=body.slice(0,-2);const label=map.get(base);if(label!==undefined)converted=label+' :';}
  if(converted===undefined){
   if(context==='weatherTime')converted=body.replace(/^Vent (.+) · Raf\. (.+) km\/h · (.+)$/,nl?'Wind $1 · Windst. $2 km/h · $3':'Wind $1 · Gust $2 km/h · $3');
   else if(context==='windDirection')converted=(nl?{O:'W',SO:'ZW',NO:'NW',NE:'NO',E:'O',SE:'ZO',S:'Z'}:{O:'W',SO:'SW',NO:'NW'})[body];
   else if(context==='aisTrafficStatus')converted=body.replace(/\bmouv\./g,nl?'var.':'mov.').replace(/\banc\./g,nl?'oud':'old').replace(/en mesure/g,nl?'meten':'measuring').replace(/en attente/g,nl?'wachten':'waiting');
   else if(context==='nauticTidalStatus')converted=body.replace(/Flot dans/g,nl?'Vloed over':'Flood in').replace(/Jusant dans/g,nl?'Eb over':'Ebb in').replace(/\bFlot\b/g,nl?'Vloed':'Flood').replace(/\bJusant\b/g,nl?'Eb':'Ebb').replace(/marée descendante/g,nl?'afgaand tij':'falling tide').replace(/marée montante/g,nl?'opkomend tij':'rising tide').replace(/courant non renseigné/g,nl?'stroming onbekend':'current not available').replace(/Repère non localisé/g,nl?'Positie onbekend':'Marker not located').replace(/Courant estim\./g,nl?'Gesch. stroming':'Est. current').replace(/flot vers amont/g,nl?'vloed stroomopwaarts':'flood upstream').replace(/jusant vers aval/g,nl?'eb stroomafwaarts':'ebb downstream').replace(/étale probable/g,nl?'waarschijnlijk kentering':'likely slack water').replace(/renverse possible/g,nl?'mogelijke kentering':'possible turn').replace(/renverse/g,nl?'kentering':'turn').replace(/recherche/g,nl?'zoeken':'searching').replace(/\bBM\b/g,'LW').replace(/\bPM\b/g,'HW');
   else if(/^Caméra \d+$/.test(body))converted=body.replace('Caméra','Camera');
   else if(/^Prise \d+$/.test(body))converted=body.replace('Prise',nl?'Stekker':'Plug');
  }
  return converted===undefined?value:lead+converted+tail;
 }
 const source=new WeakMap(),attrs=new WeakMap();
 // Live readouts are rendered directly in the requested language. Their
 // French source is kept separately so the observer never has to replace
 // a freshly written French frame 50 ms later.
 function setReadout(target,value){
  if(!target)return;
  const original=String(value),el=target.nodeType===3?target.parentElement:target;
  if(!el)return;
  let node=target.nodeType===3?target:el.childNodes.length===1&&el.firstChild.nodeType===3?el.firstChild:null;
  const next=translate(original,catalog.language(),el.id);
  if(!node){el.textContent=next;node=el.firstChild;if(!node)return;}
  source.set(node,{original,last:next});
  if(node.data!==next)node.data=next;
 }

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
   if(next===original&&catalog.language()!=='fr'&&name!=='placeholder'&&el.id&&catalog.lookup(el.id)&&el.closest('#app')&&!el.closest('#mapWrap')){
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
  if(timer||catalog.language()==='fr')return;
  // Yield to input, rendering and GPS/AIS callbacks before translating again.
  timer=root.setTimeout(()=>{
   timer=0;if(catalog.language()==='fr')return;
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
  if(catalog.language()==='fr')return;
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
  const flags=doc.createElement('span');flags.id='nauticLanguageFlags';flags.setAttribute('role','group');flags.setAttribute('aria-label',tr('Langue','Language','Taal'));
  for(const [id,lang,flag] of [['nauticLanguageFrench','fr','🇫🇷'],['nauticLanguageEnglish','en','🇬🇧'],['nauticLanguageDutch','nl','🇳🇱']]){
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
  flags.setAttribute('aria-label',tr('Langue','Language','Taal'));
  for(const b of flags.querySelectorAll('button')){
   const lang=b.dataset.language;b.setAttribute('aria-pressed',String(catalog.language()===lang));
   const label=catalog.text(b.id);b.title=label;b.setAttribute('aria-label',label);
  }
 }
 function initialise(){
  addFlags();root.addEventListener('nautic-screen-insets-change',placeFlags);
  try{root.NauticAndroid?.writeSetting?.('nautic-language',catalog.language());}catch(_){}
  observer=new root.MutationObserver(changes=>{
   if(catalog.language()==='fr')return;
   for(const change of changes){
    if(fullRefresh)break;
    if(change.type==='characterData')enqueue(change.target);
    else for(const child of change.addedNodes)enqueue(child);
   }
   if(pending.size||fullRefresh)schedule();
  });
  // French is the original UI language. No observation or translation at
  // startup in French; restore only previously translated labels on a switch.
  if(catalog.language()!=='fr'){translateAll();watch();}
  root.addEventListener('nautic-language-change',()=>{
   stopWatching();updateFlags();translateAll();watch();
   const lang=doc.getElementById('settingLanguage');if(lang)lang.value=catalog.language();
  });
 }
 root.NauticUI=Object.freeze({translate,setReadout,refresh:()=>{if(observer&&catalog.language()!=='fr')watch();}});
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',initialise,{once:true});else initialise();
})(window);
