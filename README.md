# OCP OFAS TSP3 – Digital Twin du pesage dynamique (PoC v0.1)

Application Web exécutable sans serveur : convoyeur 3D (Three.js), moteur de simulation,
modèle des instruments et modèle fonctionnel du contrôleur, tableau de bord temps réel.
**Toutes les valeurs sont simulées. Aucune commande vers le procédé réel.**

## Lancer
```
npx http-server .   # puis ouvrir http://localhost:8080
npm test            # tests du moteur de calcul (node --test)
```

## Structure
| Fichier | Rôle |
|---|---|
| `js/params.js` | Paramètres et hypothèses (statut H = hypothèse / C = confirmé), entrées et perturbations |
| `js/sim.js` | Moteur : modèle physique (q(x,t), efforts), instruments (cellules mV, impulsions vitesse), contrôleur (zéro, span, filtre, D = 3,6·Q·V, totalisation, alarmes), scénarios SIM‑01…12, export CSV |
| `js/scene3d.js` | Scène 3D paramétrique, sélection des composants, animation bande / matière |
| `js/components.js` | Fiches contextuelles des composants |
| `js/app.js` | Interface : KPI, commandes, perturbations, tendances, chaîne de mesure, diagnostics, hypothèses |
| `test/sim.test.mjs` | 12 tests : débit, totalisation, retard de transport, zéro, perte vitesse, rejeu, désalignement, arrêt, conservation |

## Séparation des grandeurs
`Q_real`, `Q_raw`, `Q_filtered`, `Q_calibrated`, `V_real`, `V_measured`, `D_theo`, `D_calculated`, `M_totalized`, `M_theo`.

## Prochaines étapes envisagées
Portage du moteur en Python/FastAPI + WebSocket (architecture cible), historisation PostgreSQL,
étalonnage par poids test / chaîne, modèles GLB Blender à partir des plans réels, remplacement
des hypothèses par les valeurs relevées sur site.
