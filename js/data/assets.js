// Equipment and instrument register.
// Metadata structure INSPIRED by CFIHOS (tag, class, function, location, parent, related
// instruments, documents…). This is NOT the official CFIHOS reference data library: classes are
// example labels and tags follow an illustrative ISA 5.1 scheme.
// Fields marked EX = example / placeholder data, to be replaced by the site register.
// The tag is the single asset identifier shared by the 3D scene, graph, schematic, equations and trends.

const f = (v, d = 1) => (Number.isFinite(v) ? v : 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

export const SITE = { site: 'Demonstration Site', unit: 'Unit 100', area: 'Conveying Line' };
const LOC = 'Unit 100 › Conveying area (EX)';
const LINE = 'U-100 Conveying line (EX)';

// kind: equipment | instrument | controller | panel
export const ASSETS = [
  {
    tag: 'CV-101', name: 'Belt conveyor 1 (weighed)', cls: 'Belt conveyor', kind: 'equipment',
    fn: 'Convey material from hopper HO-101 to transfer chute CH-102', loc: LOC, parent: LINE,
    related: ['M-101', 'BS-101', 'SE-101', 'HO-101'], variable: 'Belt speed', unit: 'm/s',
    live: P => f(P.cv1.s.V_real, 3) + ' m/s', status: P => P.cv1.s.V_real > 0.05 ? 'Running' : 'Stopped',
    source: 'Simulation (PoC engine)', maint: { state: 'Weekly visual inspection (EX)', last: '—' },
    docs: ['Conveyor general arrangement (to be collected)', 'Belt datasheet (to be collected)'],
  },
  {
    tag: 'M-101', name: 'CV-101 geared motor', cls: 'Geared electric motor', kind: 'equipment',
    fn: 'Drive the CV-101 head pulley', loc: LOC, parent: 'CV-101',
    related: ['MCC-100'], variable: 'Drive speed (at belt)', unit: 'm/s',
    live: P => f(P.cv1.s.V_real, 3) + ' m/s', status: P => P.cv1.u.running ? 'Running' : 'Stopped',
    source: 'Simulation', maint: { state: 'Monthly lubrication (EX)', last: '—' }, docs: ['Motor / gearbox nameplate (to be surveyed)'],
  },
  {
    tag: 'HO-101', name: 'Feed hopper', cls: 'Hopper', kind: 'equipment',
    fn: 'Deposit material onto CV-101', loc: LOC, parent: 'CV-101', related: ['CV-101'],
    variable: 'Feed loading', unit: 'kg/m', live: P => f(P.cv1.s.qFeed, 1) + ' kg/m', status: P => P.cv1.s.qFeed > 0.1 ? 'Feeding' : 'Empty',
    source: 'Simulation (loading profile)', maint: { state: '—', last: '—' }, docs: [],
  },
  {
    tag: 'BS-101', name: 'Belt scale weighbridge', cls: 'Belt scale weighbridge', kind: 'equipment',
    fn: 'Transfer the weigh-idler load to the load cells', loc: LOC, parent: 'CV-101',
    related: ['WE-101A', 'WE-101B', 'JB-101', 'WIQ-101'], variable: 'Actual belt loading', unit: 'kg/m',
    live: P => f(P.cv1.s.Q_real, 2) + ' kg/m', status: P => P.cv1.u.buildup > 0 ? 'Buildup' : 'Normal',
    source: 'Simulation (physical model)', maint: { state: 'Weighbridge cleaning + zero check (EX)', last: '—' },
    docs: ['Weighbridge drawing (to be collected)', 'Calibration procedure (to be collected)'],
  },
  {
    tag: 'WE-101A', name: 'Load cell, left', cls: 'Load cell', kind: 'instrument',
    fn: 'Measure the vertical force on the left side of the weighbridge', loc: LOC, parent: 'BS-101', related: ['JB-101', 'WIQ-101'],
    variable: 'Strain-gauge bridge signal', unit: 'mV', live: P => f(P.cv1.s.mv1, 3) + ' mV',
    status: P => P.cv1.alarms.LC_RANGE ? 'Out of range' : P.cv1.u.zeroDrift !== 0 ? 'Drifting' : 'OK',
    source: 'Simulation (instrument model)', maint: { state: 'Annual insulation check (EX)', last: '—' },
    docs: ['Load cell datasheet (model to be surveyed)'],
  },
  {
    tag: 'WE-101B', name: 'Load cell, right', cls: 'Load cell', kind: 'instrument',
    fn: 'Measure the vertical force on the right side of the weighbridge', loc: LOC, parent: 'BS-101', related: ['JB-101', 'WIQ-101'],
    variable: 'Strain-gauge bridge signal', unit: 'mV', live: P => f(P.cv1.s.mv2, 3) + ' mV',
    status: P => P.cv1.u.cell2Fault ? 'Fault' : 'OK',
    source: 'Simulation (instrument model)', maint: { state: 'Annual insulation check (EX)', last: '—' },
    docs: ['Load cell datasheet (model to be surveyed)'],
  },
  {
    tag: 'JB-101', name: 'Load cell junction box', cls: 'Junction box', kind: 'panel',
    fn: 'Collect and sum the load cell cables', loc: LOC, parent: 'BS-101', related: ['WE-101A', 'WE-101B', 'WIQ-101'],
    variable: 'Summed signal', unit: 'mV', live: P => f(P.cv1.s.mv1 + P.cv1.s.mv2, 3) + ' mV', status: () => 'OK',
    source: 'Simulation', maint: { state: '—', last: '—' }, docs: ['Wiring diagram (to be collected)'],
  },
  {
    tag: 'SE-101', name: 'Speed sensor (wheel + pulse generator)', cls: 'Speed sensor', kind: 'instrument',
    fn: 'Measure the CV-101 return-belt speed', loc: LOC, parent: 'CV-101', related: ['WIQ-101'],
    variable: 'Measured speed', unit: 'm/s', live: P => f(P.cv1.s.V_measured, 3) + ' m/s · ' + f(P.cv1.s.freq, 0) + ' Hz',
    status: P => P.cv1.u.speedLoss ? 'Signal lost' : (P.cv1.u.slip > 0 || P.cv1.u.missPulses > 0) ? 'Degraded' : 'OK',
    source: 'Simulation (instrument model)', maint: { state: 'Wheel / spring check (EX)', last: '—' },
    docs: ['Sensor datasheet (actual type to be identified)'],
  },
  {
    tag: 'WIQ-101', name: 'Belt scale controller (integrator)', cls: 'Weighing controller / integrator', kind: 'controller',
    fn: 'Compute mass flow rate and totalized mass (functional model, not firmware)', loc: 'Unit 100 › Panel PNL-101 (EX)', parent: 'PNL-101',
    related: ['WE-101A', 'WE-101B', 'SE-101', 'JB-101'], variable: 'Mass flow rate / totalizer', unit: 't/h · t',
    live: P => f(P.cv1.s.D_calculated, 1) + ' t/h · ' + f(P.cv1.s.M_totalized, 3) + ' t',
    status: P => P.cv1.s.zeroing ? 'Zeroing' : Object.values(P.cv1.alarms).some(a => a.level === 'alarm') ? 'Alarm' : 'OK',
    source: 'Simulation (functional model)', maint: { state: 'Zero / span check (EX)', last: '—' },
    docs: ['Controller manual (to be collected)', 'Controller configuration (to be collected)'],
  },
  {
    tag: 'PNL-101', name: 'Weighing panel', cls: 'Instrument panel', kind: 'panel',
    fn: 'House controller WIQ-101 and its power supplies', loc: 'Unit 100 › Electrical room (EX)', parent: LINE,
    related: ['WIQ-101'], variable: '—', unit: '', live: () => '—', status: () => 'Energized',
    source: 'Example', maint: { state: '—', last: '—' }, docs: ['Electrical schematics (to be collected)'],
  },
  {
    tag: 'MCC-100', name: 'Motor control centre', cls: 'Motor control centre', kind: 'panel',
    fn: 'Supply M-101 / M-102 and manage the sequence interlock', loc: 'Unit 100 › Electrical room (EX)', parent: LINE,
    related: ['M-101', 'M-102', 'SE-102'], variable: 'Interlock CV-102 → CV-101', unit: '',
    live: P => P.interlock ? 'Interlock active' : 'Permissive OK', status: P => P.interlock ? 'Interlocked' : 'OK',
    source: 'Simulation (assumed logic)', maint: { state: '—', last: '—' }, docs: ['Sequence functional description (to be collected)'],
  },
  {
    tag: 'CH-102', name: 'Transfer chute', cls: 'Transfer chute', kind: 'equipment',
    fn: 'Transfer material from CV-101 to CV-102', loc: LOC, parent: LINE, related: ['CV-101', 'CV-102'],
    variable: 'Transferred flow', unit: 't/h', live: P => f(P.chute * 3.6, 1) + ' t/h', status: P => P.chute > 0.1 ? 'In service' : 'Empty',
    source: 'Simulation', maint: { state: 'Liner wear check (EX)', last: '—' }, docs: [],
  },
  {
    tag: 'CV-102', name: 'Belt conveyor 2 (downstream)', cls: 'Belt conveyor', kind: 'equipment',
    fn: 'Convey material downstream (not weighed)', loc: LOC, parent: LINE,
    related: ['M-102', 'SE-102', 'CH-102'], variable: 'Belt speed', unit: 'm/s',
    live: P => f(P.cv2.s.V_real, 2) + ' m/s', status: P => P.cv2.s.V_real > 0.05 ? 'Running' : 'Stopped',
    source: 'Simulation', maint: { state: '—', last: '—' }, docs: ['General arrangement (to be collected)'],
  },
  {
    tag: 'M-102', name: 'CV-102 geared motor', cls: 'Geared electric motor', kind: 'equipment',
    fn: 'Drive CV-102', loc: LOC, parent: 'CV-102', related: ['MCC-100'], variable: 'Drive speed', unit: 'm/s',
    live: P => f(P.cv2.s.V_real, 2) + ' m/s', status: P => P.cv2.u.running ? 'Running' : 'Stopped',
    source: 'Simulation', maint: { state: '—', last: '—' }, docs: [],
  },
  {
    tag: 'SE-102', name: 'CV-102 zero-speed switch', cls: 'Speed switch', kind: 'instrument',
    fn: 'Monitor CV-102 rotation (upstream permissive)', loc: LOC, parent: 'CV-102', related: ['MCC-100'],
    variable: 'Belt speed', unit: 'm/s', live: P => f(P.cv2.s.V_real, 2) + ' m/s', status: P => P.cv2.s.V_real > 0.3 ? 'Rotation OK' : 'Underspeed',
    source: 'Simulation', maint: { state: '—', last: '—' }, docs: [],
  },
];

export const ASSET = Object.fromEntries(ASSETS.map(a => [a.tag, a]));
