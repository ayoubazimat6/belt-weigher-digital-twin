# Belt Weigher Digital Twin: project summary

*Status on 18 December 2026, version v0.4*

Live demo: [Belt Weigher Digital Twin](https://claude.ai/artifact/Dkyi2JtCMPHHQgzhveDwdZ) (private to you until you share it)
Source code: `poc-digital-twin/` in the project files, and a local git repository with 3 commits.

> Everything in the application is **simulated**. Tags, classes and metadata are **structured examples** inspired by CFIHOS and ISA 5.1. They are not an official dictionary or a real equipment register. No command is ever sent to a real process.

---

## 1. Goal

Build a concrete, runnable and extensible proof of concept of a digital twin for a **dynamic belt-conveyor weigher**. It covers the weighing station with load cells, the speed sensor, the weighing controller (integrator), the flow calculation **D = 3.6 · Q · V** (t/h) and totalization. Missing plant data is replaced by **reasonable hypotheses**. Each one is clearly marked and can be edited in the app, so the work is never blocked on documentation.

## 2. What was delivered, version by version

### v0.1: runnable PoC
- **3D scene** (Three.js): belt conveyor, weighbridge with 2 load cells, speed sensor, controller cabinet. The belt and the material are animated.
- **Simulation engine** with a fixed 20 ms step:
  - The belt is a ring buffer of material, which gives the transport delay with no numerical diffusion.
  - Weighbridge influence function, load-cell signals in mV, and a pulse-counting speed sensor.
  - **Functional controller model**: zero, span, first-order filter, low-load cutoff, D = 3.6·Q·V, totalizer, and alarms with debounce.
  - Clear separation of real, measured and calculated values (`Q_real`, `Q_raw`, `Q_filtered`, `Q_calibrated`, `V_real`, `V_measured`, `D_theo`, `D_calculated`, `M_totalized`…).
  - Seeded random generator, so every run can be replayed exactly.
- **12 scenarios** (SIM-01 to SIM-12) and **perturbations**: vibration, electrical noise, zero drift, gain error, load-cell failure, material buildup, belt misalignment, slip, missed pulses, speed loss.
- **Parameters and hypotheses table**: every hypothesis has status H and can be edited live.
- **CSV export** of the history.

### v0.2: premium industrial interface
- **Dark deep-blue design system** with cyan, electric-blue and amber accents. Each value type has its own color: physical, measured, calculated, semantic, warning.
- **Header bar** with plant status, live KPIs and sparklines, clock, run/pause and speed ×1/×5/×20.
- **Left navigation** with 9 sections: Overview, 3D Twin, P&ID, Knowledge graph, Instrumentation, Trends, Diagnostics, Equations/Model, Reports.
- **Second conveyor** with a full process chain: CV-101 → transfer chute CH-102 → CV-102, plus a sequence interlock (stopping CV-102 stops CV-101).
- **15 example tags** inspired by CFIHOS (CV-101, WE-101A/B, SE-101, WIQ-101, PNL-101, MCC-100…). Each asset sheet holds class, function, location, parent, related instruments, unit, status, maintenance and documents. Uncertain fields carry an `EX` badge.
- **Synchronized selection**: one click on a 3D tag, a P&ID symbol, a graph node or a tag chip updates every view at once (3D focus, inspector, graph, trends, equations).
- **Knowledge graph**: 45 nodes and 72 relations linking assets, variables, calculations, alarms, failure modes and maintenance tasks.
- **Example P&ID** (SVG) with ISA bubbles, live values, and navigation to the 3D view.
- **Trends**: 7 charts, including flow, speed, load, cells, total, error and an event timeline.
- **Equations panel** (KaTeX): 11 equations, each with live values, variables, assumptions and meaning, and a focus mode.
- **Rule-based diagnostics**: zero-drift rate, cell imbalance, signal noise, speed deviation and flow-error rate. Probable causes and actions come from the knowledge graph, and each asset gets a health score.
- **Reports**: a text report and a CSV export.
- **Design document** (`docs/DESIGN.md`): concept, layout, target React/TypeScript component architecture, design system, data structures and implementation plan.

### v0.3: Neo4j-style graph, simpler 3D tags, generic content
- **Neo4j-style knowledge graph**:
  - Force-directed layout with colored node circles and the node name inside.
  - Arrows labeled with the relation name (`CAUSE`, `MESURE`, `FAIT_PARTIE_DE`…).
  - Drag a node to pin it, zoom with the mouse wheel, pan by dragging the background, and hover to isolate a node's neighbors.
  - Click a node to open its properties panel. Label chips filter node families.
  - Active alarms and faults pulse in amber.
- **Choice of graph view**: **Graphe** (all nodes), **Voisinage** (the selection and its direct links) or **Couches** (columns by node family). The browser remembers the choice.
- **Simpler 3D tags** in a compact pill style, with a choice of display:
  - **Aucune**: no tags.
  - **Essentielles**: 7 key tags, plus the selected tag and any tag in fault, with a value on the selected tag only.
  - **Détaillées**: all tags with live values.
- **Fully generic content**: all company, site and vendor names were removed from the app, the data and the docs. The site is now "Site de démonstration", "Unité 100", "Ligne de convoyage".
- Fix: the graph and the P&ID no longer collapse on narrow screens.

### v0.4: engineering demonstration release
- **English-only interface** (navigation, asset register, graph relations, diagnostics, scenarios, equations, reports).
- **Engineering Overview** (default screen) with four synchronized perspectives for a 16:9 recording: knowledge graph (top), 3D assets (centre), engineering schematic (bottom), physics model + error propagation + trends (right).
- **Single asset identifier** across every view. Selecting an asset highlights the 3D component, graph node, schematic symbol, metadata card, signals and equations.
- **Graph relations in engineering English** (`PART_OF`, `MEASURES`, `FEEDS`, `HAS_SIGNAL`, `USED_IN_CALCULATION`, `MAY_CAUSE`…), with causal links marked as hypotheses. The node panel shows engineering function, relationships, associated signals and model dependencies.
- **Engineering drawing** with border zones, title block, legend and notes, labelled "Illustrative Engineering Schematic — Not an As-Built P&ID", plus a dedicated drawing view.
- **Physics model** labelled "Illustrative Physics-Based Model — Not Site-Validated". Each equation is typed (fundamental, behavioural model, controller model, validation) and lists its assumed parameters. A live error-propagation chain is shown, and focus mode is now animated.
- **Presentation Mode**: deterministic 60-second sequence with Start / Pause / Reset, cues fired on the simulation clock (see `docs/DEMO.md`).
- Permanent indicator "Digital Twin PoC | Simulated Data".

## 3. How it is built

| Area | Choice |
|---|---|
| Front end | Plain JavaScript modules, no build step, runs as a static page |
| 3D | Three.js 0.160 (OrbitControls, CSS2D labels) |
| Equations | KaTeX |
| Graph and P&ID | Custom SVG rendering, no external library |
| State | Small shared selection store (publish/subscribe) |
| Tests | `npm test`: 14 Node tests of the engine (flow formula, totalization, transport delay, zero, speed loss, replay, misalignment, stop, mass conservation, CV-102 transfer, interlock) |

Main files: `js/sim.js` (engine), `js/plant.js` (two-conveyor plant), `js/params.js` (hypotheses), `js/data/` (tags, graph, equations), `js/scene3d.js` (3D), `js/ui/` (inspector, graph, P&ID, trends, equations, diagnostics, reports), `js/app.js` (layout and real-time loop).

## 4. Verification
- All 14 engine tests pass.
- The 60-second demo was run end to end several times with identical simulated results (totalized mass 3.01807 t at 60 s on every run).
- Every view was checked in a headless browser at desktop (1600 px) and narrow (900 px) widths: selection sync, fault injection (alarm, badge, amber tags and graph halo), diagnostics, trends, P&ID, equations and the graph views.
- The diagnostic rules detect the zero-drift scenario (about 0.6 kg/min) and the electrical-noise scenario.

## 5. Open items
- **GitHub**: creating a repository from here was refused. To push, create an empty repository, install the Claude GitHub app on it ([Connect GitHub](https://claude.ai/connect-github)) and share its name.
- **Hypotheses to replace with real data**: geometry, load-cell ratings, speed-sensor pulses per meter, controller settings and alarm thresholds.

## 6. Suggested next steps
1. Port the engine to Python/FastAPI with WebSocket streaming (target architecture), and store history in PostgreSQL.
2. Add calibration workflows: test weight, chain test, material test.
3. Replace the procedural 3D with GLB models built from real drawings.
4. Move the knowledge graph into a graph database (Neo4j or RDF) served by an API.
5. Port the interface to React/TypeScript following `docs/DESIGN.md`.
