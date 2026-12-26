# Nautic — suivi de la reprise du 19 décembre 2026

## Reprise CheersBoat — 26 décembre 2026
- Premier lot livré en 0.4.496 : retour navigation AIS à 30 km via 1045, historique distant et fantômes indicatifs séparés des alertes locales, sélection distante explicite, cercles indépendants du service de tuiles AIS ; arrêt des nouveaux lots d'ouvrages lorsque 1037 est désactivé et conservation des lots déjà validés en cas de 429.
- Deuxième lot : 832 en une colonne, section terrestre séparée des choix fluviaux, départ sur carte accessible dès le menu, recherche de ville de départ puis d'arrivée (nouvelle recherche = GPS par défaut). Le PK 1047 n'est visible ni interrogé pendant l'exploration ou une navigation terrestre active. 1045 retrouve 80° vectoriel / 45° classique sans écraser la préférence personnelle ni forcer l'inclinaison terrestre ; tests GPS, destination, PK et marées validés. À confirmer sur appareil. Le bouton flottant de destination et la présentation complète des départs/arrivées restent à concevoir.
- Priorités suivantes : fiabilité des panneaux/ponts/tunnels et couverture locale, mécanique de navigation (PK, destination, courants), sondeur et caméra, ouverture différée (1045 clignotant, carte au bout de 30 secondes sans action), réglages par secteur et accès atelier réservé, simplification et architecture transmissible.
- Journal animé : export MP4 personnalisé à la demande (archives/envoi, lien CheersBoat). Les pauses interactives restent une fonction du lecteur interne, pas du MP4 seul.
- Relief MapLibre 3D conservé en option ; comparer ultérieurement d'autres fonds vectoriels. Enrichissement des modèles 3D conservé. Vent animé sur l'eau et suivi de régates différés, pas de chantier graphique coûteux.
- Publication et compilation uniquement sur MAJ explicite, après lecture du SAV.

## En suspens sur demande de Lionel
Reprendre uniquement lorsque les idées et corrections prioritaires seront épuisées :
- apprentissage de circuits par demi-tours à moins de 15 km, navettes à moins de 2 km, réglages et distinction de routes réellement différentes ;
- publication volontaire de parcours de navettes appris dans une base partagée, sans transmission de la position personnelle ;


## Référentiel et langues — en cours
- Le fichier `app/src/main/assets/nautic-object-numbers.js` est le catalogue de référence : une ligne par objet permanent (ID, numéro historique, famille, sous-famille, localisation, chemin d’ouverture sûr, nom et aide par langue).
- Tout nouvel objet permanent doit recevoir une ligne et un numéro inédit dans ce catalogue. Ne jamais renuméroter ni recycler. Ne pas numéroter les marqueurs et lignes de données éphémères.
- L’aide et la liste SAV utilisent ce catalogue ; les chemins d’accès doivent uniquement ouvrir des menus, sans activer une action.
- Catalogue et aide FR/EN/NL, drapeaux mémorisés dans le bandeau, traduction locale des libellés de navigation et réglages courants via `nautic-ui-language.js`. Les données utilisateur ne sont pas traduites. Poursuivre les formulaires Android, les messages secondaires et les textes composés, puis ajouter ES et DE. Examiner les objets contextuels et les commandes permanentes encore non recensées.

- Blocage v0.4.422 : la traduction inverse et le MutationObserver pouvaient se relancer indéfiniment. Le français conserve ses libellés sans observateur ; en anglais et néerlandais les mutations sont traitées par lots, sur les écrans utiles uniquement. Test de réactivité et de va-et-vient FR/EN/NL ajouté.

## Vérifications et ressources
- Vérifier le SAV nauticrescue@gmail.com avant une MAJ explicite.
- Éviter les vérifications redondantes de compilation ; conserver les tests de sécurité et la vérification finale de l'APK. Lionel teste l'efficience à bord.
- Ne pas créer de Codespace pour ces compilations (alerte de stockage).
- L'analyse comportementale et la veille locale couvrent actuellement 10 km ; la consultation distante est distincte.
- Transparence sélective des eaux : besoin d'une composition cartographique spécifique pour voir le fond marin uniquement à travers les polygones d'eau, à étudier sans créer de faux relief ni dégrader les cartes raster.

## Marées et courants
- Renverses indicatives à Nantes : tables 2 et 5 du Port Nantes Saint-Nazaire + débit de la Loire à Montjean (Hub’Eau). La couleur des flèches suit la phase estimée du courant ; les heures suivent la marée. Hors domaine du modèle, deux flèches atténuées, aucune affirmation du sens.
- Piste ultérieure : étudier la couverture, l’accès et l’intégration des champs de courant côtiers du Shom (https://diffusion.shom.fr/previsions-oceanographiques.html) et du produit ouvert de courants 3D de l’estuaire de Loire (https://diffusion.shom.fr/courant-3d-loire.html). Ce dernier est un atlas de cycles-types, pas une prévision quotidienne. Ne pas généraliser les corrections de Nantes aux autres estuaires.

## Audit des textes (préparation 20 décembre)
- Référentiel unique : 1 235 libellés FR/EN/NL et 41 modèles de messages variables, 274 objets numérotés inchangés. Chaque nouveau libellé audité a une ligne de catalogue avec sa provenance. Les valeurs des relevés et le corps SAV volontaire restent intacts.
- Audit statique reproductible : `node tools/ui/language-audit.cjs --strict`. Les appels UI littéraux absents déclenchent un échec ; les fragments HTML/composés sont signalés pour revue. Les noms propres, marques, protocoles, crédits, unités invariantes, données externes et saisies ne doivent pas être traduits arbitrairement.
- Carburant : modèles du récapitulatif et de la légende explicitement localisés (sans modifier les chiffres). Contrôle FR/EN/NL et retour au français dans le test d'interface.
- Les fenêtres Android utilisent également le lexique partagé pour leurs principaux libellés directs. Restent à parcourir sur appareil les messages construits indirectement, diagnostics techniques, champs externes, notifications spécifiques et écrans du site embarqué Mon bateau, qui est un projet distinct. L’audit statique ne garantit pas la couverture de chaque état d’exécution.

## 20 décembre — paysage / SAV
- Mode paysage : carte élargie, instruments moins hauts, commandes cartographiques alignées horizontalement et zoom horizontal séparé de l'attribution. GPS et AIS en bas à gauche ; les caméras indisponibles gardent un cadre lisible. Aucun changement de disposition en portrait.
- SAV du 20/12 : les deux retours sur le statut attaché horizontalement à la flèche et le suivi de la carte en navigation libre sont déjà couverts par la v0.4.436. À confirmer sur appareil.
- À traiter séparément : réglages expérimentaux de transparence des surfaces végétales et claires de la carte, par palette ; conserver la lisibilité des routes et du relief. Ne pas appliquer une clé chromatique globale qui effacerait les objets utiles de même teinte.
- Retour v0.4.437 : en paysage, cadres étendus symétriquement avec une marge minimale (contenu des bords protégé contre l'encoche), contrôles de carte répartis à gauche et à droite, bandeau regroupé. Portrait inchangé.
- Pictogrammes AIS 3D : reprojection locale du plan de l'eau (axes travers et poupe), échelle de perspective bornée, cap vrai AIS prioritaire quand disponible ; sans cap crédible à l'arrêt, point neutre. Fantômes orientés selon leur projection. Aucune modification des positions reçues, évaluations de sécurité, ni de l'inclinaison choisie par l'utilisateur. Vérifier visuellement le rendu à forte inclinaison sur appareil.

## 20 décembre — correction multilingue et transparence de palette
- Audit élargi aux libellés de configuration, aux cinq noms de palettes, aux branches conditionnelles et attributs HTML : 1 260 libellés FR/EN/NL, 276 objets (anciens numéros inchangés). Les menus de carte et paramètres sont générés en français source, puis traduits par le moteur réversible ; découverte des contrôles et popups tardifs par observateur superficiel, sans observer les tuiles/positions.
- Carte > Transparence par couleur : inventaire des couleurs littérales du style MapLibre chargé, y compris les sorties de styles conditionnels et dégradés. Un curseur 0–100 % par teinte, réglages locaux distincts pour Liberty, Bright, Positron, Dark et Fiord, remise à zéro de la palette seule. Numéros 1014 et 1015 pour le panneau et la remise à zéro ; les lignes variables sont sans numéro. Opacité de la couleur d'origine préservée proportionnellement, aucun changement des couches Nautic (trajets, AIS, ouvrages). Les réglages par couleur priment sur les anciens groupes pour les couches personnalisées.
- Limites : les images raster, textures, icônes et couleurs calculées sans littéral ne sont pas modifiées. La transparence d'une couche peut montrer la couche située dessous plutôt que le fond marin. Vérifier visuellement sur appareil le résultat, la lisibilité et la réactivité de chaque palette ; les tests DOM ne rendent pas WebGL.
- Jour/nuit : Liberty/Dark par élévation solaire estimée localement à partir du GPS (repli 7 h–19 h heure locale sans GPS), contrôle par minute et premier GPS. Le choix manuel de palette reste en mémoire vive jusqu’au redémarrage ou retour en automatique ; aucun stockage du choix. Dans Dark, #0C0C0C à 30 % par défaut, surcharge utilisateur conservée (y compris 0 %), remise à zéro rétablit 30 %. Numéro 1002 inchangé ; aucun changement du mode carte sélectionné.
- AIS : remplacer le point sans cap exploitable par un pictogramme symétrique sans direction ; garder la coque orientée si la projection est fiable, imposer 14 px minimum sur sa plus grande dimension projetée (symbolique, non à l’échelle réelle). Transparence des bateaux réels indépendante (15 % par défaut, 0–60 %, mémorisée), fantômes et tracés inchangés. Numéros 1016/1017. Aucun changement de réception ou des critères d’alerte.

## 21 décembre — ciel météo, unités et SAV
- Ciel translucide dans le tiers haut de la carte vectorielle à partir de 45° d’inclinaison ; soleil/lune, éclaircies, nuages, brouillard, pluie, neige. Utilise uniquement le relevé et la prévision proche Open-Meteo existants, masqué après 30 min sans donnée ou hors carte inclinée ; numéro 1018. À vérifier visuellement sur appareil.
- Anglais : miles/mph, pieds, °F, pouces de précipitations et gallons impériaux britanniques sur les affichages concernés. Réglages, limites de sécurité, sondeur, données et exports restent métriques. Les unités FR/NL ne changent pas.
- SAV : boutons des caméras indisponibles plus visibles ; analyse descriptive distante sur le rayon sélectionné à partir de relevés successifs, mémoire indépendante (192 cibles) et sans intégration aux alertes/ETA/veille locale. La couverture et la fréquence des relevés distants dépendent du fournisseur.
- Le lot d’apprentissage et de partage des navettes demeure suspendu sur demande de Lionel.

## 21 décembre — ciel photographique
- Trois photos CC0 incorporées en WebP (crédits dans assets/weather/CREDITS.txt), dégradé d’opacité accentué vers le bas. Cumulus, couvert, orage ; soleil/lune, brouillard, bruine, pluie forte, verglaçante, averses, neige. Traits de pluie verticaux gris, fins, pointillés et translucides, sans animation imposée.
- Test visuel temporaire : toucher la partie haute du ciel ou le bouton 1019 parcourt 18 variantes jour/nuit, avec étiquette DÉMO. Au dernier état, retour en automatique ; appui long sur le bouton pour retour immédiat. Pas d’écriture des réglages ni des instruments météo. Glissements, sélection de destination et autres contrôles ne doivent pas déclencher le test.

## 21 décembre — retours v0.4.445
- Ciel : photos et dégradé conservés ; particules de pluie et neige supprimées ; démo 1019 mise en retrait sans recyclage du numéro. Interrupteur 1020 dans le menu météo 37, actif par défaut et mémorisé.
- Affichage AIS limité selon la distance au centre de la carte et le zoom (1,5 à 40 km, environ 3,5 largeurs de carte), réduction progressive des silhouettes éloignées, disparition des traces au-delà. Les données, rayon sélectionné et alertes ne sont pas modifiés ; recentrer sur un navire distant le rend à nouveau visible.
- Cases à cocher HTML présentées comme des interrupteurs, mêmes identifiants/événements ; trois écrans natifs Android utilisent Switch. Les radio-boutons exclusifs restent des radios. À vérifier visuellement sur appareil.

## 21 décembre — ciel météo en exploration
- Le ciel photographique suit le centre de la carte en navigation manuelle (y compris les panoramas de destination), puis retourne immédiatement à la météo GPS au recentrage. Le 37 et ses instruments restent météo GPS, sans modification de données ni de seuils.
- Requête météo minimale après 2,5 s de stabilité, cache 5 km/30 min (12 zones maximum), intervalle minimal 10 s et 60 s de pause en cas d'échec. Pas de requête pendant le geste, hors carte inclinée, en arrière-plan ou si le ciel est désactivé ; le ciel local indisponible est masqué. Tests simulés ; rendu réel sur Android à valider.

## 21 décembre — retours v0.4.446
- Fondu nuages/ciel bleu : les couches photo des éclaircies et de la tendance occupent toute la largeur du ciel et sont masquées progressivement sur les côtés et vers le bas. Suppression des limites rectilignes internes, transparence verticale générale inchangée. À valider visuellement sur Android.
- SAV #39 : grande boussole sensible translucide de la taille de la carte, à concevoir séparément (non incluse dans cette correction visuelle).

## 21 décembre — retours v0.4.447
- Météo 37 : rendu direct via catalogue FR/EN/NL des phrases dynamiques, états, légendes, infobulles, provenance, précipitations et source. Les unités anglaises restent converties une fois, les données GPS et prévisions inchangées.
- Boussole 52 : grand cadran translucide centré sur la carte, graduations à 5°, orientation effective de la carte (même en exploration), O/W selon langue. Activé par défaut, toucher la petite flèche pour masquer/rétablir ; choix mémorisé. La rose ne capte aucun geste et disparaît sans carte. Rendu Android à valider.

## 21 décembre — barre de carte
- Barre indépendante : boussole 52, menu sondeur 1021, destination 832, cartes 53, journal AIS 1022 (le 945 reste en bas), services 976 ; commandes originales déplacées sans changer leur comportement. Zoom et recentrage restent sur la carte. Pictogrammes carrés, légendes réduites, espace SAV entre boutons.
- Sous-menu sondeur fermé au démarrage, n'active pas de capteur. 297, relecture, démo et réglages conservent leurs numéros/actions ; profondeur 942 centrée au sommet de la carte, température 941 dans la tuile météo 37 seulement en acquisition demandée ou démo. Valeur de température inconnue en démo (tiret), marquage fictif explicite pour profondeur ; unités température FR/EN/NL.
- Tests DOM de non-démarrage, navigation et visibilité, traitement réel/démo ; rendu en portrait/paysage et densité SAV à valider sur appareil.

## 21 décembre — retours v0.4.449
- Barre principale 8 emplacements (6 commandes, 2 libres), carrés agrandis selon la largeur des cellules. Sous-menu sondeur limité à quatre cellules/un maximum de 160 px et aligné sous Sonde : 297, 294, 903, 299 de gauche à droite.
- SAV : badges centrés **sur** chaque bouton de la barre et du sous-menu, aucune étiquette 1021 affichée en mode numéros (identifiant et recherche conservés). 297 sous Sonde. Pictogrammes Sonde et alimentation dessinés sans caractère dépendant de la police Android. Rendu réel à valider.

## 21 décembre — réglages locaux
- Règle durable : regrouper les réglages par secteur ; engrenage local lorsqu’un popup comporte des options, réglages transversaux au 20. Numéros historiques conservés.
- AIS : 1023 ouvre la boîte locale (rayon, vitesse d’animation, affichage, réception, projection, alertes et traces) ; raccourci 1026 au 20. Réglages immédiatement appliqués comme auparavant.
- Carte : 1024 ouvre les réglages d’affichage, inclinaison, échelle, transparences et cadence GPS 714. Le choix de fond et de palette reste au premier plan ; les réglages d’ouvrages et moteur dans le formulaire transactionnel général restent à migrer séparément.
- Météo : 1025 ouvre les options locales, ciel météo 1020 ; prévision inchangée. Sondeur : boîte locale 299 déjà existante.
- Garder les chemins du catalogue SAV vers la boîte locale, ne jamais déclencher une acquisition lors d’une recherche de numéro.

## 24 décembre — lot de préparation choisi par Lionel, sans MAJ
Base 0.4.485, uniquement sélection A1–A6, B1–B5, C1–C5, F1–F3, G1. Aucun APK/AAB ni publication. Les chantiers non sélectionnés restent en suspens, notamment l'historique sondeur, les simulations non demandées, l'apprentissage des circuits/navettes et leur partage, les champs de courant distants et l'étude de la régate.

- A1 : 297 automatique. Recherche initiale du SP200A pendant 10 secondes ; aucun mode graphique ou source proposé à l'utilisateur. Une réponse reconnue (y compris absence d'écho, occupée, format non reconnu, maître à initialiser) verrouille le mode réel ; les interruptions restent des interruptions, jamais des données fictives. Démo clairement identifiée, non enregistrée. Numéros des réglages imposés retirés de la localisation mais conservés. Test matériel et transitions Wi-Fi à faire.
- A2 : dans le moteur vectoriel, les positions réelles déjà reçues sont filtrées par l'emprise et la projection effectivement visibles, non par un cercle arbitraire autour du centre. Le rayon de réception et l'âge AIS restent inchangés. Tester les mêmes déplacements sur smartphone ; une absence de réception ou une position périmée ne constitue pas un défaut d'affichage.
- A3 : vitesse de rotation du cap accepté 40–105°/s, sans relâcher les filtres GPS, ni la confirmation des grands virages. A4 : clic sur la flèche ou l'indicateur, centrage et orientation selon le courant établi uniquement ; maintien de la rotation manuelle 30 s à proximité du GPS. En phase indéterminée ou étale : recentrage seul. A5 : indicateur 583 masqué au-delà de 5 km entre GPS et centre de carte ; recherche et cache maintenus.
- A6 : cache permanent par cellule, y compris les résultats vides, déjà en place, réutilisation indépendante du réseau. Les deux repères de signalisation du tunnel Saint-Félix sont des **approches indicatives**, pas des positions relevées des panneaux. La couverture OSM n'est ni exhaustive ni garantie. Vérifier la visibilité réelle à Nantes et les coordonnées sur le terrain avant de clore le SAV.
- B1/B2/B3 : récupération supplémentaire de hauteur en portrait, séparation zoom accrue à 14 px minimum, abandon progressif de l'opacité des nuages. Contrôler sur écran de smartphone. B4 : règles d'allègement et détails ouvrages déjà présents ; vérifier les autres fiches concernées. B5 : 832 regroupé par action, voies/trajets et trajet actif, boutons multilignes et adaptation petits écrans ; vérifier les autres écrans signalés.
- C1/C2 : préférence de lecture SAV par numéro et aide jaune avec commande en tête déjà présentes. Lecture ponctuelle ajoutée aux fiches du catalogue, via synthèse Android, sans modifier la préférence SAV ; ne transmet ni ne lit le contenu du bloc-notes. C3 : redimensionnement clavier dans le SAV et les notes, dialogues Web défilants ; test sur appareils à faire. C4 : temporisations de dictée demandées à Android (2500 ms de silence complet, 1800 ms de silence possible, 3500 ms minimum) et commandes explicites de nouvelle ligne/paragraphe ; le moteur peut ignorer les durées. C5 : brouillon préservé en cas d'annulation et vidage/fermeture sur confirmation d'envoi déjà implémentés.
- F1 : 307 numéros historiques, 1373 libellés, 47 motifs dynamiques, zéro libellé direct manquant au contrôle statique ; 24 fragments à vérifier (ce test ne prouve pas l'exhaustivité en exécution). F2 : premières traductions ES/DE préparées pour 297, 583, 1009 ; ne pas activer les deux langues tant que l'ensemble des interfaces et alertes n'est pas traduit et testé. F3 : réglages locaux AIS, carte, météo et section sondeur déjà en place ; migration du reste des réglages transactionnels à poursuivre séparément.
- G1 : tests de séparation 976/1040, rayon adaptatif, visibilité selon zoom/perspective, cache et retour GPS passés. Parkings et symboles résiduels exclus/répartis selon les filtres existants ; vérifier les palettes réelles.
- Aucune clôture définitive SAV sur la seule base de ce lot non compilé. Pas de nouvelle version et pas d'envoi de mail sur cette préparation. Les points précédents sont à conserver jusqu'aux validations nécessaires.

## 24 décembre — simplification du sondeur après v0.4.487, préparation
- Le 297 est le seul déclencheur de recherche du SP200A : 10 s de recherche initiale, puis démo explicitement fictive en l'absence de réponse reconnue. Une fermeture ou mise en arrière-plan pendant la recherche non reconnue arrête cette tentative ; le prochain clic recommence. Une fois la sonde reconnue, une interruption de mesure ne déclenche jamais la démo. Fermer la vue ou utiliser 1045 masque 942 sans interrompre la surveillance physique reconnue ; appui long 297 pour l'arrêt complet. La température 941 conserve son comportement antérieur.
- Paramètres publics sondeur : état de liaison, explication Wi-Fi, prudence, seuil d'alerte et tirant d'eau. Les autres contrôles sont conservés dans le conteneur masqué et inert `sondeurReservedSettings` ; aucun ouvreur public ou accès via localisation SAV. Les anciens boutons de connexion/démo sont désactivés et ne seront pas rétablis. Les réglages graphiques imposés restent fixes, les numéros historiques ne sont pas recyclés ; le contrôle des couches d'alertes sur la carte reste indépendant.
- Règle durable : à chaque demande de masquage d'un réglage utilisateur, conserver le réglage et son numéro dans un espace réservé au propriétaire. Futur bouton unique « Réglages réservés » dans les paramètres, visible uniquement après authentification nominative Google vérifiée et réservée à Lionel. Lionel demande de rester au plus simple pour l'instant : chantier OAuth différé (client OAuth et identité propriétaire à configurer), pas de bouton utilisable, pas de mot de passe local ni comparaison non vérifiée d'une adresse. Lors de ce chantier, rendre les réglages réservés réellement modifiables par le propriétaire ; profil Nautic imposé aux autres.
- Pas de chantier historique, compilation ni publication dans cette préparation. Vérification réelle avec SP200A et smartphone nécessaire.

## 24 décembre — retour v0.4.488 : démo absente, préparation
- Le 297 interroge directement Android sur la disponibilité d'un réseau Wi-Fi compatible avec la liaison UDP SP200A. Si aucun réseau éligible : démo immédiate, sans démarrer la recherche. Si le réseau est compatible (ou son état inconnu) : recherche et indicateur visible, 10 s maximum à l'ouverture sans réponse reconnue ; un état WIFI initial confirme également l'absence de liaison. La simple adresse 192.168.1.1 n'est pas une identification de sonde. Un paquet UDP non reconnu ne verrouille plus la démo ; les réponses valides ou de format SP200A identifiable la verrouillent, même sans écho.
- La reconnaissance native est mémorisée par session d'acquisition et contrôlée avant le repli, y compris si l'événement Android n'a pas encore atteint le WebView. Après reconnaissance, aucun repli sur la simulation, même lors d'une perte Wi-Fi. Le 297 ferme la démo, l'appui long arrête la sonde ; 942 reste masqué lors de la fermeture.
- Démo : graphique immédiatement rempli avec une portion de la séquence fictive existante, profondeur affichée et défilement même si le mode d'économie d'affichage est actif. Aucun enregistrement ni point d'alerte fictif ; aucun changement du profil graphique imposé.
- Tests DOM : absence de Wi-Fi compatible, réponse WIFI initiale, absence de réponse, perte Wi-Fi après reconnaissance, reconnaissance native avant notification, défilement en mode économie. Compilation non lancée ; validation sur smartphone nécessaire.

## 24 décembre — PK GPS et exploration AIS étendue
- Rayon AIS réglable de 10 à 10 000 km (pas de 5 km), sans modifier la préférence existante. Au-delà de 500 km, couche de tuiles vectorielles Open Waters limitée au rayon sélectionné et rafraîchie à cadence modérée : points simplifiés de visualisation, sans flux de positions lointaines dans le journal, ni prédiction ou alertes associées. La veille locale garde son rayon de 10 km et son propre flux. Couverture dépendante du fournisseur, densité réduite aux petits zooms ; vue étendue réservée au moteur vectoriel.
- En bas de carte, 1047 donne le PK estimé par interpolation sur un cours d'eau identifié et la distance le long de ce cours d'eau depuis le repère connu (sens de progression si identifiable). Repères OSM fluviaux explicites et cache local par cellule, indépendants du centre exploré. Si interpolation impossible, seul le repère et sa distance estimée sont affichés ; pas de valeur fictive ni de précision supérieure au GPS. Couverture et exactitude sur le terrain à vérifier, notamment à Nantes. 
- Les autres travaux différés restent en attente. La correction démo du 297 est incluse dans cette MAJ.
