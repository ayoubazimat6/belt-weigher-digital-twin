# Presentation Mode – 60-second demonstration (v0.4)

Presentation Mode turns the Engineering Overview into a recording-ready screen: the navigation is hidden,
panels in focus are spotlit, captions appear over the 3D view and a control bar offers **Start / Pause / Reset / Exit**
(keyboard: Space = start/pause, R = reset). The permanent indicator **"Digital Twin PoC | Simulated Data"** stays on screen.

Recommended recording setup: browser window 1920 × 1080 (16:9), zoom 100 %, open `index.html#present`, press **Start demo**.

## Determinism
The demo clock is the simulation clock. Each cue fires inside the fixed 20 ms simulation step, and **Reset** restores
default parameters, default inputs and the fixed random seed. Two runs therefore produce identical simulated data
(checked: at t = 60 s, totalized mass 3.01807 t, flow error 3.74 %, mass error 0.602 % on both runs).

## Sequence
| Time | Chapter | What happens |
|---|---|---|
| 00–08 s | Global system | Full 3D line with a slow camera orbit; header KPIs (speed, belt loading, mass flow, totalized mass) spotlit |
| 08–20 s | Tags & graph | Detailed 3D tags; camera flies to BS-101, WE-101A, SE-101; at 16 s the graph switches to the WIQ-101 neighbourhood with its context panel (`COMPUTES`, `WIRED_TO`, `RAISES`…) |
| 20–30 s | Schematic ↔ 3D | Schematic spotlit; CH-102, CV-102 and JB-101 are selected in turn: the drawing symbol pulses while the camera frames the same asset |
| 30–42 s | Physics model | Focus mode on D = 3.6 · Q · V with live values, then the error-propagation relation (εQ + εV → εD → εM) |
| 42–55 s | Zero-drift fault | An **accelerated** zero drift (10 kg/min, a demonstration setting) is injected on WE-101A: the propagation chain turns amber, the graph shows the active `Zero drift` failure mode linked by `MAY_AFFECT`, flow and mass errors rise in the trends, the diagnostic rule flags a suspected zero drift |
| 55–60 s | Overview | Drift stopped (the offset remains until a zero calibration), camera returns to the global view |

## What the demo does not claim
No real-time industrial connectivity, no validated plant accuracy, no graph database (in-memory graph),
no operational AI agents. The schematic is illustrative, not an as-built P&ID; the model is illustrative,
not site-validated; tags and metadata are CFIHOS-inspired examples without compliance claims.
