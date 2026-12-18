# Belt Weigher Digital Twin – dynamic belt weighing PoC (v0.4)

Serverless web application: 3D conveyors (Three.js), simulation engine, instrument models and a
functional controller model, knowledge graph, engineering schematic, physics model (KaTeX) and
real-time trends. **All values are simulated. No connection to, or command of, any real process.**

> Digital Twin PoC | Simulated Data. This PoC does not claim real-time industrial connectivity,
> validated plant accuracy, an implemented graph database (the graph is held in memory) or operational AI agents.
> Tags and metadata are CFIHOS-inspired examples, not compliance. No company, site or vendor identifiers.

## Run
```
npx http-server .   # then open http://localhost:8080
npm test            # engine tests (node --test)
```
Open `#present` (e.g. `http://localhost:8080/#present`) to start directly in Presentation Mode.

## What's in v0.4
- **English-only interface**: navigation, asset register, graph relations, diagnostics, scenarios, equations, reports.
- **Engineering Overview** (default screen): four synchronized perspectives on one 16:9 screen —
  knowledge graph (top), 3D assets (centre), engineering schematic (bottom), physics model + error propagation + trends (right).
- **One asset identifier** (the tag) across 3D, graph, register, schematic, equations and trends.
  Selecting an asset highlights its 3D component, graph node, schematic symbol, metadata card, signals and equations.
- **Graph relations in engineering English**: `FEEDS`, `PART_OF`, `LOCATED_IN`, `WIRED_TO`, `CONTROLS`, `PERMISSIVE_FOR`,
  `TRANSMITS`, `MEASURES`, `HAS_SIGNAL`, `USED_IN_CALCULATION`, `COMPUTES`, `RAISES`, `MAY_AFFECT`, `MAY_CAUSE`, `MITIGATES`.
  Causal links are marked as hypotheses (`MAY_…`). The node panel shows function, relationships, signals and model dependencies.
- **Engineering drawing**: drafted sheet with border zones, title block, legend and notes, labelled
  *"Illustrative Engineering Schematic — Not an As-Built P&ID"*; dedicated Engineering Drawing view.
- **Physics model** labelled *"Illustrative Physics-Based Model — Not Site-Validated"*: each equation is typed
  (fundamental relation, behavioural model, controller model, validation), shows its assumed parameters (status H),
  and a live error-propagation chain (load cells / speed sensor → εQ, εV → εD → εM). Cinematic focus mode.
- **Presentation Mode**: deterministic 60-second sequence with Start / Pause / Reset (see [docs/DEMO.md](docs/DEMO.md)).

## Structure
| File | Role |
|---|---|
| `js/params.js` | Parameters and assumptions (status H = assumption / C = confirmed), inputs and perturbations |
| `js/sim.js` | Engine: physical model (q(x,t), forces), instruments (mV cells, speed pulses), controller (zero, span, filter, D = 3.6·Q·V, totalization, alarms), scenarios SIM-01…12, CSV export |
| `js/plant.js` | Plant: CV-101 → chute CH-102 → CV-102, sequence interlock |
| `js/data/` | Asset register (CFIHOS-inspired), knowledge graph, equations |
| `js/store.js` | Shared selection (single asset identifier) |
| `js/scene3d.js` | Parametric 3D scene, tags (None / Key / Detailed), smooth camera transitions |
| `js/ui/graphviz.js` | Force-directed knowledge graph (Neo4j-browser style) with node context panel |
| `js/ui/pid.js` | Illustrative engineering schematic with title block |
| `js/ui/panels.js` | Physics model cards, focus mode, error propagation, measurement chain, reports, controls |
| `js/ui/` (other) | Inspector, layered graph view, trends, diagnostics |
| `js/demo.js` | Presentation Mode timeline (cues fired on the simulation clock) |
| `js/app.js` | Section layouts, executive header, real-time loop, Presentation Mode controls |
| `test/sim.test.mjs` | 14 engine tests |

## Separation of values
`Q_real`, `Q_raw`, `Q_filtered`, `Q_calibrated`, `V_real`, `V_measured`, `D_theo`, `D_calculated`, `M_totalized`, `M_theo`.

Design document (v0.3, French): [docs/DESIGN.md](docs/DESIGN.md).
