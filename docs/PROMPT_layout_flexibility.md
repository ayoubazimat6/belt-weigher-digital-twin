You are a senior frontend engineer working on an existing web app: "Belt Weigher Digital Twin PoC v0.4". I am attaching the project files. Improve the layout so that no element is overloaded or hidden, and so that I can resize and rearrange the panels myself. Do not rebuild the app and do not change the simulation engine.

## Project context
- Vanilla ES modules, no build step. Three.js 0.160 via importmap (cdn.jsdelivr.net), KaTeX 0.16.9 (cdnjs), SVG, plain CSS. No other dependencies, and do not add any.
- Main files: `index.html`, `css/app.css`, `js/app.js` (layout grid `LAYOUT`, panels, Presentation Mode wiring), `js/demo.js` (60 s demo cues), `js/ui/graphviz.js` (force-directed knowledge graph, `ForceGraph`), `js/ui/pid.js` (schematic SVG), `js/ui/panels.js` (physics model and equations), `js/ui/trends.js`, `js/scene3d.js` (3D), `js/store.js` (shared state, `sel` = selected asset tag).
- The "Engineering Overview" section uses a fixed CSS grid (`LAYOUT.engineering` in `js/app.js`): Knowledge Graph band on top, 3D in the centre, schematic at the bottom, Physics Model and Trends in the right column. Row heights are fixed percentages of the viewport.

## Problems to fix
1. The Knowledge Graph band is too short. In the demo the graph is tiny, and the legend chips and zoom buttons cover it.
2. The node context panel of the graph covers the graph.
3. In the 3D panel, the selection card (`#selCard`) and the tag buttons overlap the 3D view and its messages.
4. The Physics Model column clips the error propagation block, and the Trends charts are cramped.
5. Below 1920 px wide, the header wraps onto two rows and pushes everything down.
6. I cannot adjust any panel size myself.

## What to build
1. **Resizable panels.** Add draggable splitters between grid columns and rows in the Engineering Overview (pointer events, with a visible handle on hover). Set a minimum size per panel. Double-clicking a splitter resets it. Splitters can also be moved with the arrow keys. Save the sizes in localStorage inside try/catch, so the page still works without it.
2. **Maximize and restore.** Add a maximize button to every panel header. A maximized panel fills the workspace, and Esc or the same button restores it. The 3D renderer, graph and charts must re-fit when their panel size changes (use ResizeObserver).
3. **Collapse panels.** Each panel can collapse to its header bar, and the other panels take the space.
4. **Layout presets.** Add a small menu with Balanced (current), Graph focus, 3D focus and Model focus. Add a Reset layout entry.
5. **Knowledge Graph readability.** Move the legend chips into a collapsible overlay. Re-fit the graph when its panel resizes. Hide node labels below a zoom threshold and show them on hover. Turn the node context panel into a side drawer that can be closed and resized, and that does not cover the selected node.
6. **3D panel.** Make the selection card collapsible to one line, and let me drag it or dock it to a corner. Keep it clear of the tag buttons.
7. **No clipping.** Every panel scrolls internally when its content is taller than the panel. Nothing is cut off without a scrollbar.
8. **Header.** Keep the header on one row from 1440 px up by compacting the KPI tiles (smaller sparklines, shorter labels). Below that, let the KPIs scroll horizontally instead of wrapping.
9. **Presentation Mode.** Each demo chapter can apply a layout preset, for example Graph focus from 8 to 20 s and Model focus from 30 to 42 s, with smooth transitions. When paused, I can resize panels freely. Reset restores the demo layout. Layout changes must not affect the simulation: the demo must stay deterministic (cues still fire from `demo.onStep(dt)`, same values at 30, 45 and 60 s).

## Constraints
- Keep every existing feature, the single selected-asset sync across 3D, graph, schematic, model and trends, the deep-blue visual identity, cyan for selection and amber for faults.
- Keep all visible text in English. Keep the labels "Digital Twin PoC | Simulated Data", "Illustrative Engineering Schematic — Not an As-Built P&ID" and "Illustrative Physics-Based Model — Not Site-Validated".
- No new libraries and no build step.
- `npm test` must still pass (14 tests).

## Acceptance checks
- At 1920×1080 and at 1440×900, no panel content overlaps another and nothing is clipped without a scrollbar.
- In the demo at 8–20 s, the Knowledge Graph is large enough to read the node labels.
- Panel sizes survive a page reload, and Reset layout restores the defaults.
- Two demo runs give the same numbers.

## What to give back
The full content of every changed file, a short list of what changed in each file, and any new setting names that are stored in localStorage.
