# Réseau CheersBoat — pilote (préparation)

Il ne s'agit pas d'un transpondeur AIS. Les positions de smartphones ne sont
injectées ni dans le flux AIS ni dans ses alertes, historiques ou projections.
Les cibles CB ont un identifiant non-MMSI et un pictogramme turquoise.
Aucune position fictive ni reprise des positions d'autres fournisseurs.

## Consentement et cadence

- Dans la liste AIS, « Réseau CheersBoat » ouvre les commandes.
- Réception volontaire : requête avec un centre GPS arrondi à 0,05° et un
  rayon commun avec AIS : 10–500 km pour les bateaux, points lointains jusqu’à 10 000 km ; point distant AIS repris si choisi. Le serveur inclut une marge de 5 km autour de la grille, puis le client applique le rayon exact. Les anciens clients restent à 20 km.
- Partage distinct et volontaire après confirmation du nom, des caractéristiques
  facultatives et de la publication de la position exacte. Aucun compte nominatif,
  aucune adresse/numéro de téléphone, aucune activation au démarrage.
- Diffusion toutes les 15 secondes avec GPS frais (30 s) et précision <=50 m.
  Lecture toutes les 20 secondes. Affichage limité à 120 cibles récentes.
- Android : diffusion par un service de localisation démarré uniquement après
  consentement, maintenue en arrière-plan avec notification permanente et arrêt
  depuis la notification ou l'application. Aucun redémarrage automatique.
  Arrêt à la fermeture de la tâche ou si les notifications sont indisponibles.
  La version navigateur reste limitée au premier plan.
- Réception volontaire indépendante ; avertissement CB optionnel à l'apparition
  d'une autre position dans le rayon sélectionné lorsque l'application est visible.
  Position GPS propre visible localement sans être comptée parmi les autres bateaux.
- Suppression sur arrêt ; si le réseau coupe, expiration
  d'affichage à 90 secondes. Une tâche serveur efface les lignes après
  3 minutes, à la minute suivante. Aucun historique de déplacement.
- Le jeton cryptographique aléatoire de 256 bits n'est pas persisté par le
  client et ne peut pas être déduit de l'identifiant public SHA-256. Arrêt
  cohérent avec les écritures tardives par tombstone sans position.
- Données déclaratives, non vérifiées et publiques pour quiconque accède à
  l'API du pilote : ne jamais les employer pour éviter une collision.

## Déploiement uniquement sur MAJ

Le code est préparé sur nautic-preparation. **Ne pas publier le client tant
que le serveur n'est pas déployé et vérifié.** Projet Supabase existant
CheersBoat, ref smpadeitwacgcodkgllz. Pas de modification des autres tables,
pas d'activation de l'authentification anonyme Supabase. Seule la clé anon
publique est incluse dans l'application (contrôle d'entrée de la passerelle).
La clé service_role est lue exclusivement dans les secrets de l'Edge Function.

1. Appliquer schema.sql via une migration nommée (après vérification de
   pg_cron disponible et des droits), vérification de la création du job.
2. Déployer l'Edge Function cheersboat-community avec index.ts et protocol.mjs,
   verify_jwt=true. Relever les erreurs sans journaliser les corps ni jetons.
3. Vérifier les droits SQL (aucun accès à la table ou RPC pour
   anon/authenticated), les advisors, et le comportement avec vérifications
   transactionnelles isolées du flux public (rollback), puis tester la
   connectivité lecture sans données. Tester également sur 2 téléphones
   volontaires, absence après arrêt et absence après perte réseau.
4. Si les tests réussissent, compiler et distribuer l'APK sur demande MAJ.
   Tester lecture/diffusion Android sur Wi-Fi et 4G séparément.
5. Avant diffusion générale, définir des quotas de trafic/IP adaptés au
   service public et une politique de confidentialité. Le pilote dispose d'un
   plafond de 1000 lignes actives/tombstones, 120 résultats et d'une
   mise à jour par session toutes les 10 s maximum ; cela ne constitue pas
   une protection complète contre les abus ou les positions mensongères.

Tests locaux : node tools/ais/community.test.cjs. Les tests de protocole et
d'intégration statique ne remplacent pas des tests SQL et Android réels.
