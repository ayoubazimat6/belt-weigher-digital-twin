# Belt Weigher Digital Twin – pesage dynamique sur bande (PoC v0.3)

Application Web exécutable sans serveur : convoyeur 3D (Three.js), moteur de simulation,
modèle des instruments et modèle fonctionnel du contrôleur, tableau de bord temps réel.
**Toutes les valeurs sont simulées. Aucune commande vers le procédé réel.**

## Lancer
```
npx http-server .   # puis ouvrir http://localhost:8080
npm test            # tests du moteur de calcul (node --test)
```

Conception de l'interface v0.2 (concept, disposition, architecture, design system, données, plan React) : [docs/DESIGN.md](docs/DESIGN.md).

## Structure
| Fichier | Rôle |
|---|---|
| `js/params.js` | Paramètres et hypothèses (statut H = hypothèse / C = confirmé), entrées et perturbations |
| `js/sim.js` | Moteur : modèle physique (q(x,t), efforts), instruments (cellules mV, impulsions vitesse), contrôleur (zéro, span, filtre, D = 3,6·Q·V, totalisation, alarmes), scénarios SIM‑01…12, export CSV |
| `js/plant.js` | Installation : CV-101 → goulotte CH-102 → CV-102, verrouillage séquentiel |
| `js/data/` | Registre des tags (inspiré CFIHOS), graphe de connaissances, équations |
| `js/store.js` | Sélection partagée entre toutes les vues |
| `js/scene3d.js` | Scène 3D paramétrique à deux convoyeurs, tags flottants (Aucune / Essentielles / Détaillées), sélection |
| `js/ui/` | Inspecteur, graphe de type Neo4j (`graphviz.js`) et vue en couches (`kg.js`), P&ID, tendances, équations, diagnostic, rapports, commandes |
| `js/app.js` | Mise en page par section, en-tête exécutif, boucle temps réel |
| `test/sim.test.mjs` | 14 tests : débit, totalisation, retard de transport, zéro, perte vitesse, rejeu, désalignement, arrêt, conservation, transfert CV-102, verrouillage |

## Séparation des grandeurs
`Q_real`, `Q_raw`, `Q_filtered`, `Q_calibrated`, `V_real`, `V_measured`, `D_theo`, `D_calculated`, `M_totalized`, `M_theo`.

## Prochaines étapes envisagées
Portage du moteur en Python/FastAPI + WebSocket (architecture cible), historisation PostgreSQL,
étalonnage par poids test / chaîne, modèles GLB Blender à partir des plans réels, remplacement
des hypothèses par les valeurs relevées sur site.
