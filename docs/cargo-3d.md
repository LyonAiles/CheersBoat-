# Prototype cargo 3D AIS
- Modèle original Nautic : `app/src/main/assets/models/cargo_fluvial.glb`, 7 480 triangles, 511 ko, unités métriques, proue +Z, haut +Y.
- Couche MapLibre GL JS 5 (Mercator), sans dépendance de rendu ni réseau supplémentaire. Un seul VBO partagé ; 12 bateaux au plus, les plus proches du centre de la carte. Chargement local du GLB via le pont Android limité à ce fichier.
- Cargos AIS réels (types 70–79), dimensions exactes renseignées et dans le domaine 30–140 m × 4–18 m, cap connu, zoom ≥ 15,5, inclinaison ≥ 10°, longueur projetée 22–240 px. Les autres navires, fantômes, vues éloignées, dimensions/cap inconnus gardent le symbole actuel. Dégradé de couleur par matériau avec teinte AIS sur la coque et transparence du bateau réel.
- Le centre du modèle est l'antenne AIS (approximation graphique ; pas une empreinte mesurée). La hauteur est générique. Ce modèle est une représentation, pas une identification de la silhouette réelle.
- Aucun changement des alertes, des données AIS, des prédictions ou de la logique de surveillance.
- Test local : `node tools/ais/cargo-3d.test.cjs`. Le test du contexte GL est simulé ; vérifier sur Android le rendu, l'échelle, le cap, le zoom, le clic, le repli en 2D et les performances avant validation.
