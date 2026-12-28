# Flotte 3D AIS Nautic
- Modèles originaux embarqués en GLB (mètres, proue +Z, haut +Y, origine à la ligne d'eau). Le générateur des variantes est `tools/ais/generate-fleet.py` (Blender 4.x). Aucune dépendance de rendu ni connexion supplémentaire.
- Quinze familles génériques, dimensions AIS déclarées (longueur/largeur) adaptées à chaque occurrence. Hauteur indicative proportionnelle et bornée ; les modèles ne sont pas l'empreinte certifiée ni la silhouette exacte d'un navire.
- Correspondances visuelles :

| Code AIS déclaré | Famille | Triangles détail / simplifié |
|---|---|---:|
| 70–79 | Commerce | 7480 / 296 |
| 80–89 | Citerne | 688 / 324 |
| 60–69 (passagers), 40–49 (rapides) | Passager / bac / navette | 1424 / 320 |
| 37 | Plaisance moteur | 520 / 230 |
| 36 | Voilier | 638 / 222 |
| 30 | Pêche | 848 / 292 |
| 35 | Militaire, patrouilleur générique non armé | 700 / 200 |
| 31, 32, 52 | Remorqueur | 1596 / 512 |
| 33 | Drague | 336 / 228 |
| 34, 50, 53, 54, 55, 58, 59 | Service | 284 / 168 |
| Référence locale MMSI | Catamaran de servitude | 340 / 256 |
| 51 | Secours | 236 / 184 |
| Référence locale MMSI | Pousseur | 264 / 180 |
| Référence locale MMSI ou grand navire de passagers | Croisière (silhouette) | 1168 / 268 |
| Référence locale MMSI | Bac amphidrome | 244 / 224 |

Autres catégories : pictogramme générique ou silhouette déduite avec « ? ». Cap ou dimensions non fiables : image symbolique de repli, pas de fausse empreinte. Fantômes : pictogrammes. Les catégories exactes restent identifiées dans la fiche AIS ; l'association du type rapide avec le modèle passager est graphique et approximative.

- Affichage continu selon zoom/inclinaison ; dimensions réelles à proximité, grossissement symbolique vers 14 px à distance (facteur plafonné à 64).
- Plafond de 12 modèles simultanés hors régate, en plus du budget adaptatif. Choix de LOD par taille projetée, détail élevé à partir de 46 px, maintien jusqu'à 32 px ; une géométrie par famille/LOD chargée une fois au besoin. Budget initial 120 000 unités (triangles + estimation de 180 unités par dessin), ajusté de 45 000 à 240 000 selon l'intervalle de rendu pendant les mouvements continus de la carte. Si nécessaire, LOD simplifié puis pictogramme en secours. Ce budget est empirique et doit être validé sur Android, ce n'est pas une mesure directe du GPU.
- Centre du modèle sur la position AIS et non sur le centre mesuré de la coque ; aucun impact sur la surveillance, la sécurité, les trajets estimés, les alertes ou les fantômes.
- Test local : `node tools/ais/cargo-3d.test.cjs` et tests vectoriels AIS. Contexte GL simulé ; vérifier sur Android les quinze familles, zoom/cap, stabilité de transition et fluidité.
