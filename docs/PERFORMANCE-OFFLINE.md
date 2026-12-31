# CheersBoat — diagnostic de démarrage et patrimoine cartographique
31 décembre 2026 — préparation, sans publication ni compilation.

## Chronologie vérifiable
Le dernier retour positif sur la fluidité se trouve dans le fil du 29 décembre (version autour de 0.4.525, essai satellite). Les animations présentaient déjà des irrégularités le 25 décembre, problème distinct. Le premier signalement explicite de lenteur à l'ouverture retrouvé dans les conversations est le 30 décembre à 23 h 51, heure de Paris. Les retours du 31 décembre confirment la carte comme suspect, mais ce n'est pas encore une attribution mesurée.

Historique local (UTC dans Git) :
- 30/12 11:57 `a56e3bb` modèle 3D du bateau GPS, indépendant de l'AIS.
- 30/12 16:19 `8ec7adf` affichage de chargement carte et évolution sondeur.
- 30/12 17:17 `3911cb7` accueil chronométré, invitation et régates.
- 30/12 18:08 `e5c8ada` reprise si la carte reste bloquée ; 18:55 `71e42c5` simplification de l'accueil et commerces inactifs au départ.
- 30/12 22:57 `7c11149` démarrage par étapes, acquisition sondeur planifiée séparée.
- 31/12 07:09 `6d20208` démo et Wi-Fi sonde séparés, démarrage accéléré.
- 31/12 07:34 `1940e31` cache HTTP des ressources déjà demandées.
- 31/12 10:47 `0b462e3` durée accueil restaurée ; diagnostic historique ; 10:52 `d043d9c` états réels carte, GPS, AIS, météo, caméras différées.
- Base locale de la reprise `fa5ed74` : deux trajets de commerces et labels AIS. Le second emplacement inférieur #1038 est de nouveau visible et inactif, pas une restauration des alertes.

## Constats statiques, non encore chronométrés sur téléphone
- 67 fichiers JS référencés par le HTML après cette préparation, environ 3,2 Mo avant MapLibre. Le catalogue des objets (~809 ko), EURIS (~502 ko) et les panneaux IDF (~394 ko) sont parmi les plus volumineux. Examiner le chargement à la demande sans sacrifier les traductions ni les données hors connexion.
- MapLibre charge sa bibliothèque, le style distant, les métadonnées, les tuiles, sprites/glyphes et les couches app ; l'événement load n'est pas équivalent à la carte prête. Le logo reste jusqu'au choix utilisateur ou aux 15 s, puis attend encore la disponibilité. Séparer attente volontaire, chargement, rendu et couches locales.
- Le cache HTTP actuel de 64 Mio est temporaire, dans getCacheDir, limité, géré par OkHttp, et peut être évincé. En cas d'échec réseau l'interception rend null : WebView peut tenter de nouveau la même requête. Chronométrer et compter d'abord, puis optimiser les répétitions. Ne pas forcer de conservation interdite.
- Effets relief, modèles 3D, ciel, interactions et rafraîchissement AIS sont suspects de charge graphique. Les caméras sont déjà différées de la carte. Ne pas désactiver le GPS, les données AIS, la réception sondeur ou les alarmes pour un test visuel.
- Ne pas attribuer une durée réseau à de la consommation CPU. Les opérations peuvent être simultanées ; temps individuels non additionnables. Le diagnostic mesure aussi les appels JavaScript instrumentés, les blocages longs si WebView le permet, et les en-têtes HTTP reçus via l'interception. Il ne voit pas tout le CPU/GPU, ni le démarrage du processus avant onCreate.

## Première réalisation
- Natural Earth v5.1.2, 1:110m (domaine public) : pays/côtes, grands fleuves/lacs, 243 villes et noms des pays. Carte vectorielle schématique, avec glyphes Noto Sans et crédits locaux. Moins de 1 Mio d'assets additionnels. Chargement du paquet uniquement en mode local, pas lors du démarrage normal. Aucun appel réseau pour son style, ses géométries ni sa police.
- Si Android/WebView se déclare hors ligne, ou si le test « fond local » est activé, MapLibre utilise les ressources intégrées. Si le fond détaillé ne devient pas prêt dans un délai borné au lancement (10 s après création du moteur), repli sur le monde schématique. Ce seuil est provisoire pour le diagnostic. Le bouton d'avertissement permet de réessayer la carte détaillée quand la connexion revient. Affichage clairement identifié : pas une carte navigable ni un substitut à des données d'ouvrages à jour.
- Le rapport s'affiche dès révélation de la carte (ou échec) et laisse les opérations différées se terminer pendant 25 s maximum avant de figer le rapport. Historique local des dix derniers rapports ; pas de transmission SAV automatique. Mesures des scripts synchrones : lecture/attente et exécution entre balises, pas profil CPU du moteur.
- Isolations indépendantes et réversibles au prochain démarrage : carte mondiale locale, scène/relief 3D, modèles 3D des bateaux, ciel météo. La désactivation du fond détaillé n'arrête pas l'AIS et les instruments ; la météo GPS reste active sans ciel.
- Les cartes détaillées ne sont PAS encore installées localement. Le cache HTTP précédent reste tel quel. Ne pas promettre un démarrage réellement hors ligne avec le détail d'un canal jusqu'à la deuxième étape.

## Deuxième étape : enrichissement durable
- Natural Earth : https://www.naturalearthdata.com/about/terms-of-use/ (domaine public).
- OpenFreeMap : https://openfreemap.org/tos/ (19 décembre 2026) et https://openfreemap.org/ : téléchargements hors connexion autorisés par zone explicitement lancée par l'utilisateur, maximum 3 000 tuiles et 50 Mo par téléchargement, 4 requêtes parallèles au plus et User-Agent identifié. Pas d'aspiration automatisée illimitée. Pour un parcours long, zones lancées séparément ou accord du fournisseur.
- OSM : https://operations.osmfoundation.org/policies/tiles/ ; serveur de tuiles public interdit à la constitution d'archives hors connexion. Données ODbL séparément disponibles pour fabriquer des cartes, crédits et conditions de redistribution à respecter. OpenFreeMap fournit des archives planétaires PMTiles/MBTiles : étudier une fabrication/édition régionale à partir de ces archives ou des données ouvertes plutôt que l'accumulation illimitée des tuiles du service public.
- Pour chaque paquet durable : fichier privé de données (filesDir, pas cacheDir), métadonnées source, licence, date, zone, niveaux de détail, octets, empreinte et version ; téléchargement borné avec consentement de l'utilisateur, stockage atomique et reprise après interruption ; ne pas effacer l'ancien paquet en cas d'erreur, et pas de purge sans choix explicite. Cartes régionales séparées de l'APK ; consulter le local d'abord et charger les détails manquants de manière autorisée. Tester l'absence de réseau sans dépendance de styles, polices ni sprites distants.
- Ne jamais transformer le cache d'imagerie satellite, AIS, météo ou autres fournisseurs en archive permanente sans validation contractuelle. Une ancienne position AIS ne constitue pas un AIS actuel. L'espace disque, la datation et les zones réellement couvertes doivent être visibles.

## Validation terrain / prochaine MAJ
Comparer 3 ouvertures complètes par scénario sur le smartphone et la tablette : réseau normal chaud/froid, fond local, mode avion, sans relief, sans modèles, sans ciel puis combinaisons. Vérifier la vitesse et les images, le GPS et les alertes, le rapport sur cache et réseau. Ne pas vider les données utilisateur pour constituer un cache froid. Contrôler les erreurs de rendu et les limites géographiques. La carte ne doit pas être présentée comme carte détaillée si le réseau échoue.
