// Knowledge graph: assets, signals, calculated values, alarms, failure modes, maintenance tasks.
// Relations describe the PoC model. MAY_CAUSE / MAY_AFFECT express diagnostic HYPOTHESES,
// not causes confirmed on site. The graph is held in memory (no graph database is implemented).
import { ASSETS } from './assets.js';

// type: asset | var | calc | alarm | fault | maint
// fn: engineering function of the node (shown in the node context panel)
export const NODES = [
  ...ASSETS.map(a => ({ id: a.tag, label: a.tag, sub: a.name, type: 'asset', fn: a.fn })),
  { id: 'v:F', label: 'F', sub: 'Weighbridge force (N)', type: 'var', fn: 'Vertical force applied by the material and tare on the weighbridge' },
  { id: 'v:mV', label: 'u', sub: 'Load cell signals (mV)', type: 'var', fn: 'Strain-gauge bridge output of each load cell' },
  { id: 'v:f', label: 'f', sub: 'Pulse frequency (Hz)', type: 'var', fn: 'Pulse train from the speed sensor wheel' },
  { id: 'v:V', label: 'V', sub: 'Measured belt speed (m/s)', type: 'var', fn: 'Belt speed derived from the pulse count' },
  { id: 'c:Q', label: 'Q', sub: 'Calculated belt loading (kg/m)', type: 'calc', fn: 'Mass per metre of belt after zero, scaling, filter and span' },
  { id: 'c:D', label: 'D', sub: 'Mass flow rate (t/h)', type: 'calc', fn: 'D = 3.6 · Q · V' },
  { id: 'c:M', label: 'M', sub: 'Totalized mass (t)', type: 'calc', fn: 'Time integral of the mass flow rate' },
  { id: 'a:SPEED_LOSS', label: 'SPEED_LOSS', sub: 'Speed signal lost', type: 'alarm', fn: 'Measured speed below 50 % of the drive reference' },
  { id: 'a:LC_DEAD', label: 'LC_DEAD', sub: 'Load cell signal at zero', type: 'alarm', fn: 'A load cell output below 1 % of full scale' },
  { id: 'a:LC_RANGE', label: 'LC_RANGE', sub: 'Load cell out of range', type: 'alarm', fn: 'A load cell output outside its measuring range' },
  { id: 'a:LC_IMBALANCE', label: 'LC_IMBALANCE', sub: 'Left/right imbalance', type: 'alarm', fn: 'Left/right cell difference above 15 %' },
  { id: 'a:ZERO_DEV', label: 'ZERO_DEV', sub: 'Empty-belt zero deviation', type: 'alarm', fn: 'Belt loading reading above 0.5 kg/m on an empty belt' },
  { id: 'a:FLOW_HIGH', label: 'FLOW_HIGH', sub: 'High flow', type: 'alarm', fn: 'Mass flow above the high threshold' },
  { id: 'a:INTERLOCK', label: 'INTERLOCK', sub: 'Sequence interlock', type: 'alarm', fn: 'CV-101 not permitted while CV-102 is stopped' },
  { id: 'f:drift', label: 'Zero drift', sub: 'Failure mode', type: 'fault', fn: 'Slow offset of a load cell output' },
  { id: 'f:buildup', label: 'Material buildup', sub: 'Failure mode', type: 'fault', fn: 'Material stuck on the weighbridge, added to the tare' },
  { id: 'f:misalign', label: 'Belt misalignment', sub: 'Failure mode', type: 'fault', fn: 'Lateral belt offset shifting load between cells' },
  { id: 'f:gain', label: 'Gain error', sub: 'Failure mode', type: 'fault', fn: 'Sensitivity error of a load cell' },
  { id: 'f:lcfail', label: 'Load cell failure', sub: 'Failure mode', type: 'fault', fn: 'Loss of a load cell signal' },
  { id: 'f:vib', label: 'Vibration', sub: 'Disturbance', type: 'fault', fn: 'Mechanical vibration on the weighbridge' },
  { id: 'f:noise', label: 'Electrical noise', sub: 'Disturbance', type: 'fault', fn: 'Noise on the millivolt signals' },
  { id: 'f:slip', label: 'Wheel slip', sub: 'Failure mode', type: 'fault', fn: 'Speed wheel slipping on the belt' },
  { id: 'f:pulses', label: 'Missed pulses', sub: 'Failure mode', type: 'fault', fn: 'Pulses lost between sensor and controller' },
  { id: 'f:spdloss', label: 'Speed sensor loss', sub: 'Failure mode', type: 'fault', fn: 'Speed signal completely lost' },
  { id: 'm:zero', label: 'Zero calibration', sub: 'Maintenance task', type: 'maint', fn: 'Re-tare on an empty belt over one revolution' },
  { id: 'm:span', label: 'Span calibration', sub: 'Test weight / chain', type: 'maint', fn: 'Adjust the span factor against a reference load' },
  { id: 'm:clean', label: 'Weighbridge cleaning', sub: 'Maintenance task', type: 'maint', fn: 'Remove material buildup from the weighbridge' },
  { id: 'm:align', label: 'Belt training', sub: 'Maintenance task', type: 'maint', fn: 'Re-centre the belt on the idlers' },
  { id: 'm:cell', label: 'Load cell check', sub: 'Insulation / replacement', type: 'maint', fn: 'Check insulation and replace a faulty cell' },
  { id: 'm:wheel', label: 'Speed wheel check', sub: 'Contact / spring', type: 'maint', fn: 'Check wheel contact, spring and pulse wiring' },
];

// Relation vocabulary (engineering English, Neo4j-style UPPER_SNAKE_CASE)
export const REL = {
  FEEDS: 'Material flows from source to target',
  PART_OF: 'Component of a larger asset',
  LOCATED_IN: 'Installed inside a panel or room',
  WIRED_TO: 'Signal or power cable connection',
  CONTROLS: 'Starts, stops or drives the target',
  PERMISSIVE_FOR: 'Must be running for the target to run (interlock)',
  TRANSMITS: 'Mechanically transmits a physical quantity',
  MEASURES: 'Instrument senses a physical quantity',
  HAS_SIGNAL: 'Produces an electrical signal',
  USED_IN_CALCULATION: 'Input of a calculated value',
  COMPUTES: 'Controller computes the value',
  RAISES: 'Can raise the alarm',
  MAY_AFFECT: 'Hypothesis: the failure mode may degrade the target',
  MAY_CAUSE: 'Hypothesis: the failure mode may trigger the alarm',
  MITIGATES: 'Maintenance task that corrects the failure mode',
};

const E = (from, rel, to) => ({ from, rel, to });
export const EDGES = [
  // material flow and structure
  E('HO-101', 'FEEDS', 'CV-101'), E('CV-101', 'FEEDS', 'CH-102'), E('CH-102', 'FEEDS', 'CV-102'),
  E('M-101', 'PART_OF', 'CV-101'), E('M-102', 'PART_OF', 'CV-102'),
  E('BS-101', 'PART_OF', 'CV-101'), E('WE-101A', 'PART_OF', 'BS-101'), E('WE-101B', 'PART_OF', 'BS-101'),
  E('SE-101', 'PART_OF', 'CV-101'), E('SE-102', 'PART_OF', 'CV-102'),
  E('WIQ-101', 'LOCATED_IN', 'PNL-101'), E('JB-101', 'PART_OF', 'BS-101'),
  E('WE-101A', 'WIRED_TO', 'JB-101'), E('WE-101B', 'WIRED_TO', 'JB-101'), E('JB-101', 'WIRED_TO', 'WIQ-101'),
  E('SE-101', 'WIRED_TO', 'WIQ-101'), E('SE-102', 'WIRED_TO', 'MCC-100'),
  E('MCC-100', 'CONTROLS', 'M-101'), E('MCC-100', 'CONTROLS', 'M-102'), E('CV-102', 'PERMISSIVE_FOR', 'CV-101'),
  // measurement and calculation chain
  E('BS-101', 'TRANSMITS', 'v:F'), E('WE-101A', 'MEASURES', 'v:F'), E('WE-101B', 'MEASURES', 'v:F'),
  E('WE-101A', 'HAS_SIGNAL', 'v:mV'), E('WE-101B', 'HAS_SIGNAL', 'v:mV'),
  E('SE-101', 'HAS_SIGNAL', 'v:f'), E('v:f', 'USED_IN_CALCULATION', 'v:V'),
  E('v:mV', 'USED_IN_CALCULATION', 'c:Q'), E('c:Q', 'USED_IN_CALCULATION', 'c:D'), E('v:V', 'USED_IN_CALCULATION', 'c:D'), E('c:D', 'USED_IN_CALCULATION', 'c:M'),
  E('WIQ-101', 'COMPUTES', 'c:Q'), E('WIQ-101', 'COMPUTES', 'v:V'), E('WIQ-101', 'COMPUTES', 'c:D'), E('WIQ-101', 'COMPUTES', 'c:M'),
  // alarms
  E('WIQ-101', 'RAISES', 'a:SPEED_LOSS'), E('WIQ-101', 'RAISES', 'a:LC_DEAD'), E('WIQ-101', 'RAISES', 'a:LC_RANGE'),
  E('WIQ-101', 'RAISES', 'a:LC_IMBALANCE'), E('WIQ-101', 'RAISES', 'a:ZERO_DEV'), E('WIQ-101', 'RAISES', 'a:FLOW_HIGH'),
  E('MCC-100', 'RAISES', 'a:INTERLOCK'),
  // failure modes → effects (hypotheses)
  E('f:drift', 'MAY_AFFECT', 'WE-101A'), E('f:drift', 'MAY_CAUSE', 'a:ZERO_DEV'), E('f:drift', 'MAY_AFFECT', 'c:Q'),
  E('f:buildup', 'MAY_AFFECT', 'BS-101'), E('f:buildup', 'MAY_CAUSE', 'a:ZERO_DEV'),
  E('f:misalign', 'MAY_AFFECT', 'CV-101'), E('f:misalign', 'MAY_CAUSE', 'a:LC_IMBALANCE'),
  E('f:gain', 'MAY_AFFECT', 'v:mV'), E('f:gain', 'MAY_CAUSE', 'a:LC_IMBALANCE'),
  E('f:lcfail', 'MAY_AFFECT', 'WE-101B'), E('f:lcfail', 'MAY_CAUSE', 'a:LC_DEAD'), E('f:lcfail', 'MAY_CAUSE', 'a:LC_IMBALANCE'),
  E('f:vib', 'MAY_AFFECT', 'v:mV'), E('f:noise', 'MAY_AFFECT', 'v:mV'), E('f:vib', 'MAY_AFFECT', 'BS-101'),
  E('f:slip', 'MAY_AFFECT', 'SE-101'), E('f:slip', 'MAY_AFFECT', 'v:V'), E('f:pulses', 'MAY_AFFECT', 'v:f'),
  E('f:spdloss', 'MAY_AFFECT', 'SE-101'), E('f:spdloss', 'MAY_CAUSE', 'a:SPEED_LOSS'),
  // maintenance → mitigates
  E('m:zero', 'MITIGATES', 'f:drift'), E('m:zero', 'MITIGATES', 'f:buildup'), E('m:clean', 'MITIGATES', 'f:buildup'),
  E('m:span', 'MITIGATES', 'f:gain'), E('m:align', 'MITIGATES', 'f:misalign'), E('m:cell', 'MITIGATES', 'f:lcfail'),
  E('m:cell', 'MITIGATES', 'f:noise'), E('m:wheel', 'MITIGATES', 'f:slip'), E('m:wheel', 'MITIGATES', 'f:pulses'), E('m:wheel', 'MITIGATES', 'f:spdloss'),
];

export const NODE = Object.fromEntries(NODES.map(n => [n.id, n]));
export const TYPE_LABEL = { asset: 'Equipment & instruments', var: 'Measured signals', calc: 'Calculated values', alarm: 'Alarms', fault: 'Failure modes', maint: 'Maintenance' };

export function neighbors(id) {
  return EDGES.filter(e => e.from === id || e.to === id);
}
// signals produced by an asset (directly or through its parts)
export function signalsOf(id) {
  return EDGES.filter(e => e.from === id && (e.rel === 'HAS_SIGNAL' || e.rel === 'MEASURES' || e.rel === 'COMPUTES' || e.rel === 'TRANSMITS')).map(e => e.to);
}
// hypothetical causes of an alarm and the associated maintenance tasks
export function causesOf(alarmId) {
  const faults = EDGES.filter(e => e.to === alarmId && e.rel === 'MAY_CAUSE').map(e => e.from);
  const actions = [...new Set(EDGES.filter(e => e.rel === 'MITIGATES' && faults.includes(e.to)).map(e => e.from))];
  return { faults, actions };
}
