> **Note (v0.4):** this design document describes v0.3 and is written in French. The application itself is now English-only; see `README.md` and `docs/DEMO.md` for the v0.4 Engineering Overview, drawing, physics model and Presentation Mode.

# Belt Weigher Digital Twin : conception de l'interface v0.3

> Toutes les valeurs de l'application sont **simulées**. Tags, classes et métadonnées sont des **exemples structurés** (inspiration CFIHOS / ISA 5.1). Ce ne sont ni le dictionnaire officiel CFIHOS ni un registre d'équipements réel. Les champs incertains portent le badge `EX`.

## 1. Concept UI/UX

**Promesse** : une plateforme où **un seul geste, sélectionner un équipement**, aligne toutes les représentations du système : la scène 3D, le P&ID, le graphe de connaissances, les tendances, les équations et le diagnostic.

La sélection est la colonne vertébrale de l'application. Elle se fait depuis n'importe quelle vue (3D, tag flottant, symbole P&ID, nœud du graphe, hiérarchie, puce de tag). Chaque vue réagit ensuite :

| Vue | Réaction à la sélection |
|---|---|
| 3D | Halo cyan, anneau pulsé au sol, cadrage caméra, tag flottant mis en évidence |
| P&ID | Symbole surligné (contour cyan lumineux) |
| Graphe | Nœud sélectionné cerclé et centré (vue « Voisinage ») ou mis en relief dans le graphe complet |
| Inspecteur | Fiche structurée, valeur live, relations, diagnostic, équations, note |
| Tendances | Courbes liées au tag (vue d'ensemble) ; cadre cyan sur les courbes liées (vue complète) |
| Équations | Équations liées au tag, avec les valeurs courantes substituées |

**Hiérarchie visuelle** : la 3D reste la plus grande surface (≈ 2/3 de l'écran en vue d'ensemble). Le rail de droite répond à « qu'est-ce que c'est ? » (inspecteur), puis à « à quoi c'est relié ? » (graphe). La bande inférieure répond à « comment ça se représente et comment ça se calcule ? » (P&ID, tendances, modèle).

**Séparation sémantique stricte**, appliquée à l'identique dans toutes les vues :

| Nature | Couleur | Exemple |
|---|---|---|
| Physique / théorique (vérité du modèle) | gris clair, trait pointillé | Q réel, D théorique |
| Mesuré (instrument) | cyan `#22d3ee` | mV cellules, V SE-101 |
| Calculé (contrôleur) | bleu électrique `#60a5fa` | Q étalonnée, D, M |
| Sémantique (relations du graphe) | indigo `#818cf8` | « mesure », « cause » |
| Alerte | ambre `#f59e0b` | alarme, défaut injecté |
| Critique (rare) | rouge `#ef4444` | santé < 60 |

## 2. Disposition de l'écran (régions nommées)

```
┌──────────────────────────── HEADER (barre exécutive) ───────────────────────────────┐
│ Marque · site/unité │ état ligne · SIMULATION │ KPI V Q D M + sparklines │ état WIQ │ heure │ ⏸ ×1 ×5 ×20 │
├────┬────────────────────────────────────────────────────────┬───────────────────────┤
│ N  │                                                        │ INSPECTOR (fiche tag)  │
│ A  │                STAGE : jumeau 3D                       ├───────────────────────┤
│ V  │     tags flottants + valeurs, vues, tiroir commandes   │ KG (graphe/voisinage/couches) │
│    ├────────────────────────────────────────┬───────────────┴───────────────────────┤
│    │ PID (P&ID interactif)                  │ EQ (modèle mathématique, lié au tag)   │
│    ├────────────────────────────────────────┤                                       │
│    │ TRENDS (courbes liées au tag)          │                                       │
└────┴────────────────────────────────────────┴───────────────────────────────────────┘
```

Chaque section de la navigation réorganise la grille sans quitter le jumeau : la section choisie prend la grande zone et la 3D passe en vignette active.

| Section | Grande zone | Bas gauche | Rail |
|---|---|---|---|
| Vue d'ensemble | 3D | P&ID + tendances | inspecteur, graphe, équations |
| Jumeau 3D | 3D plein cadre | – | inspecteur, graphe |
| P&ID | P&ID | 3D + graphe | inspecteur |
| Graphe | graphe complet | 3D + P&ID | inspecteur |
| Instrumentation | chaîne de mesure | 3D + graphe | inspecteur |
| Tendances | 7 courbes | 3D + graphe | inspecteur |
| Diagnostics | diagnostic + santé | 3D + graphe | inspecteur |
| Équations / Modèle | 11 équations + hypothèses | 3D + graphe | inspecteur |
| Rapports | synthèse + exports | 3D + tendances | inspecteur |

En dessous de 1100 px, les panneaux s'empilent et la navigation se réduit à des icônes.

## 3. Architecture des composants

### Cible (React + TypeScript)

```
src/
├── app/            App.tsx (grille par section), routes (#section), providers
├── store/          twinStore.ts (Zustand) : selection, section, simState, alarms, insights
├── domain/         types.ts : Asset, KgNode, KgEdge, Signal, Equation, Insight
├── data/           assets.ts, graph.ts, equations.ts  (puis API /assets, /graph)
├── sim/            Simulateur côté client (PoC) → remplacé par WebSocket FastAPI
├── features/
│   ├── header/     ExecutiveBar, KpiTile, StatusPill, SimClock
│   ├── nav/        SideNav
│   ├── twin3d/     TwinCanvas (R3F), Conveyor, WeighBridge, LoadCell, SpeedSensor,
│   │               Cabinet, MaterialRibbon, TagLabel, SelectionHalo, CameraRig
│   ├── inspector/  AssetInspector, MetaTable, HealthRing, RelationList, AssetTree, MaintenanceNote
│   ├── kg/         KnowledgeGraph (force-directed : Neovis / Cytoscape / Sigma), EgoView, LayeredLayout
│   ├── pid/        PidCanvas (SVG), PidSymbol, InstrumentBubble, SignalLine
│   ├── trends/     TrendPanel, TrendChart, AlarmTimeline
│   ├── model/      EquationCard, EquationFocus (KaTeX), ParameterTable
│   ├── diagnostics/InsightCard, HealthBars, TrendIndicators, EventLog
│   ├── instrumentation/ MeasurementChain
│   └── reports/    ShiftReport, ExportButtons
└── ui/             Panel, PanelHeader, Segmented, TagChip, Badge, Drawer, Modal (shadcn/ui)
```

**Flux de données** : `simulation (WebSocket) → twinStore → sélecteurs → composants`. La sélection (`selectedTag`) est l'unique état partagé entre les vues. Aucune vue ne parle directement à une autre.

### PoC actuel (exécutable sans build)

Le PoC applique la même découpe en modules ES natifs, avec un store pub/sub minimal à la place de Zustand :

| Module PoC | Équivalent cible |
|---|---|
| `js/store.js` | `store/twinStore.ts` |
| `js/data/assets.js`, `graph.js`, `equations.js` | `data/*` puis API |
| `js/sim.js`, `js/plant.js` | backend FastAPI (`simulation/*.py`) + WebSocket |
| `js/scene3d.js` | `features/twin3d/*` (R3F + GLB Blender) |
| `js/ui/inspector.js`, `graphviz.js`, `kg.js`, `pid.js`, `trends.js`, `panels.js`, `diagnostics.js` | `features/*` |
| `js/app.js` | `app/App.tsx` |

## 4. Composants réutilisables

| Composant | Rôle | Props principales |
|---|---|---|
| `Panel` / `PanelHeader` | carte verre bleu nuit, titre + outils | `title`, `subtitle`, `tools` |
| `TagChip` | puce de tag cliquable (sélection globale) | `tag`, `selected` |
| `Badge` | statut, classe, `EX` | `variant: ok·warn·ex·neutral` |
| `KpiTile` | valeur + unité + sparkline | `label`, `value`, `unit`, `series`, `kind: meas·calc` |
| `StatusPill` | état système avec voyant | `state`, `label` |
| `HealthRing` | score de santé circulaire | `value` |
| `MetaTable` | fiche structurée | `asset`, `fields` |
| `TagLabel3D` | étiquette flottante tag (+ valeur selon le mode) | `tag`, `value`, `kind`, `warn`, `selected`, `mode` |
| `SelectionHalo` | anneau + faisceau sous l'objet | `target` |
| `InstrumentBubble` | bulle ISA (WE, SE, WIQ…) | `tag`, `letters`, `panelMounted` |
| `TrendChart` | courbe temps réel multi-séries | `series[{key,label,kind}]`, `window` |
| `AlarmTimeline` | bandes d'états d'alarme / défaut | `rows`, `history` |
| `EquationCard` / `EquationFocus` | LaTeX + valeurs live | `equation`, `state` |
| `InsightCard` | anomalie, preuves, causes, actions | `insight` |
| `Segmented`, `Drawer`, `Modal` | contrôles d'interface | – |

## 5. Design system

**Couleurs** (fond dominant bleu nuit) :

| Jeton | Valeur | Usage |
|---|---|---|
| `bg0` / `bg1` | `#040b18` / `#071631` | fond dégradé + halo radial bleu |
| `panel` | `rgba(11,30,61,.78)` + flou 8 px | cartes « verre » |
| `line` / `line2` | `rgba(110,160,240,.16 / .28)` | bordures, séparateurs |
| `ink` / `muted` / `dim` | `#e8f0fc` / `#93a7c7` / `#5f7699` | textes |
| `meas` | `#22d3ee` | mesuré, sélection, éléments actifs |
| `calc` | `#60a5fa` | calculé |
| `blue` | `#3b82f6` | équipements (graphe), cellules 3D |
| `sem` | `#818cf8` | relations sémantiques |
| `warn` / `crit` / `ok` | `#f59e0b` / `#ef4444` / `#22c55e` | alertes, critique, marche |

**Typographie** : Manrope (interface, 400 à 800), JetBrains Mono (tags, valeurs, unités, toujours en chiffres tabulaires). Échelle : titres de panneau 14,5 px / 800 ; corps 14,5 px ; libellés 11,5 à 12,5 px ; KPI 19 à 22 px mono ; tag de l'inspecteur 22 px mono / 800.

**Espacements** : grille de 10 px entre panneaux ; padding des panneaux 12 à 14 px ; rayon 10 px (cartes), 8 px (contrôles), 5 à 6 px (puces) ; cibles tactiles d'au moins 32 à 44 px.

**Cartes** : verre bleu nuit, bordure fine bleutée, en-tête séparé par une ligne. Un élément lié à la sélection reçoit un contour cyan, jamais un aplat.

**Tags 3D** : pastille sobre `● TAG` en monospace, le point coloré donne la famille (équipement gris clair, instrument cyan, contrôleur bleu, armoire gris). En alerte, le point passe en ambre et pulse. Sélectionné, le tag reçoit un contour cyan et un halo. Trois modes d'affichage, au choix de l'utilisateur dans la vue 3D et mémorisés dans le navigateur :
- **Aucune** : scène nue.
- **Essentielles** (par défaut) : 7 tags clés (CV-101, BS-101, WE-101A/B, SE-101, WIQ-101, CV-102), plus le tag sélectionné et tout tag en défaut. Seul le tag sélectionné montre sa valeur.
- **Détaillées** : les 15 tags avec leur valeur en direct.

**Graphe** : rendu de type navigateur de base orientée graphe (Neo4j Browser) : disposition par forces, nœuds en disques pleins colorés par label avec la légende inscrite dans le disque, relations fléchées et nommées en majuscules (`MESURE`, `CAUSE`, `FAIT_PARTIE_DE`). Interactions : glisser un nœud (il reste épinglé, double-clic pour le libérer), molette pour zoomer, glisser le fond pour déplacer, survol pour isoler le voisinage, clic pour ouvrir le panneau de propriétés (`<id>`, nom, classe, relations). Les pastilles de label en haut filtrent les familles de nœuds. Une alarme ou une défaillance active porte un halo ambre pointillé qui pulse. Trois visualisations au choix, mémorisées :
- **Graphe** : les 45 nœuds et 72 relations (par défaut dans la section Graphe).
- **Voisinage** : le nœud sélectionné et ses voisins directs (par défaut dans les panneaux latéraux) ; cliquer un nœud recentre la vue sur lui.
- **Couches** : colonnes par famille (équipement → grandeur → calcul → alarme → défaillance → maintenance), utile pour lire les chaînes causales.

**Courbes** : fond transparent, grille à 12 % d'opacité, valeur théorique en pointillé gris, mesuré en cyan, calculé en bleu avec un léger dégradé sous la courbe. Lecture au survol, légende avec valeurs courantes.

**Mouvement** : seulement là où il porte un sens (flux matière animé sur le P&ID, pulsation des alarmes actives, anneau de sélection). Le mouvement est désactivé sous `prefers-reduced-motion`.

## 6. Structures de données

```ts
// Tag et métadonnées inspirées CFIHOS (exemples, à remplacer par le registre du site)
interface Asset {
  tag: string;                 // "WE-101A"
  name: string;                // "Cellule de charge gauche"
  cls: string;                 // "Load cell" (classe d'exemple, pas un code CFIHOS officiel)
  kind: 'equipment' | 'instrument' | 'controller' | 'panel';
  fn: string;                  // fonction
  loc: string;                 // "Unité 100 › Zone convoyage (EX)"
  parent: string;              // "BS-101"
  related: string[];           // ["JB-101", "WIQ-101"]
  variable: string; unit: string;
  status: (s: TwinState) => string;      // état opérationnel live
  source: 'Simulation' | 'Historian' | 'Contrôleur (lecture seule)';
  maint: { state: string; last: string };
  docs: string[];              // références documentaires (placeholders)
}

type KgType = 'asset' | 'var' | 'calc' | 'alarm' | 'fault' | 'maint';
interface KgNode { id: string; label: string; sub: string; type: KgType }
interface KgEdge { from: string; rel: 'mesure' | 'appartient à' | 'alimente' | 'commande' | 'influence'
  | 'génère' | 'fait partie de' | 'connecté à' | 'cause' | 'affecte' | 'corrige'; to: string }

interface Signal { key: string; label: string; unit: string; kind: 'phys' | 'meas' | 'calc'; tags: string[] }
interface Sample { t: number; [key: string]: number | string }   // 5 Hz, horodaté

interface Equation {
  id: string; title: string; group: string; tags: string[];
  tex: string;                              // forme générale (KaTeX)
  live: (s: TwinState) => string;           // forme numérique courante
  vars: [symbol: string, name: string, unit: string, stateKey?: string][];
  assume: string; meaning: string;
}

interface Insight { id: string; sev: 'crit' | 'warn' | 'info'; title: string; tags: string[];
  ev: string; causes: string[]; actions: string[] }   // causes/actions dérivées du graphe
```

Exemples réels du PoC : `js/data/assets.js` (15 tags), `js/data/graph.js` (45 nœuds, 72 relations), `js/data/equations.js` (11 équations), `js/ui/trends.js` (7 panneaux de courbes).

## 7. Plan de mise en œuvre

1. **Fait (v0.2 → v0.3)** : graphe de type Neo4j et tags 3D simplifiés avec choix de l'affichage (v0.3). PoC exécutable à deux convoyeurs, sélection synchronisée 3D / P&ID / graphe / inspecteur / tendances / équations, diagnostic à règles, rapports, 14 tests du moteur.
2. **Socle React** : Vite + React + TS + Tailwind + shadcn/ui. Port du store (Zustand) et des données (`domain/types.ts`). Mêmes jetons de design en variables CSS / Tailwind.
3. **Backend** : port de `sim.js` / `plant.js` en Python (`simulation/*.py`, tests pytest repris des 14 tests JS). Diffusion de l'état à 10 Hz par WebSocket FastAPI avec reconnexion.
4. **3D** : React Three Fiber. Modèles Blender GLB nommés par tag (`userData.tag`) dès que plans et photos de l'installation sont disponibles, avec garde-fou : la géométrie paramétrique reste le repli.
5. **Graphe** : bibliothèque force-directed (Neovis.js sur Neo4j, Cytoscape ou Sigma) avec les vues graphe, voisinage et couches, données servies par l'API. Étape suivante : stockage dans une base orientée graphe ou RDF.
6. **P&ID** : SVG produit à partir du P&ID réel. Les symboles portent les tags officiels.
7. **Historisation et rejeu** : PostgreSQL / TimescaleDB, export CSV/Parquet, rejeu de scénario.
8. **Diagnostic** : remplacer les seuils indicatifs par des valeurs validées. Ajouter la détection de dérive sur historique réel et un score de santé appris.
9. **Données réelles** : adaptateur lecture seule vers le contrôleur réel (interface à identifier), drapeau « réel / simulé » sur chaque valeur.

## 8. Limites assumées

- Aucune dimension, référence ou caractéristique d'installation réelle n'est confirmée : toutes les valeurs sont des hypothèses modifiables (section Équations / Modèle).
- Le contrôleur est un **modèle fonctionnel externe**. Il ne reproduit pas le firmware constructeur.
- Les causes proposées par le diagnostic sont des **hypothèses** tirées du graphe, pas des causes confirmées.
- Le verrouillage séquentiel CV-102 → CV-101 est une logique d'exemple.
