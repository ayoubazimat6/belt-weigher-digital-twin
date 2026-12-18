// Graphe de connaissances : équipements, grandeurs, alarmes, défaillances, maintenance.
// Les relations décrivent le modèle du PoC ; les causes sont des HYPOTHÈSES de diagnostic,
// pas des causes confirmées sur site.
import { ASSETS } from './assets.js';

// type : asset | var | calc | alarm | fault | maint
export const NODES = [
  ...ASSETS.map(a => ({ id: a.tag, label: a.tag, sub: a.name, type: 'asset' })),
  { id: 'v:F', label: 'F', sub: 'Effort sur le pont (N)', type: 'var' },
  { id: 'v:mV', label: 'u', sub: 'Signaux cellules (mV)', type: 'var' },
  { id: 'v:f', label: 'f', sub: 'Fréquence impulsions (Hz)', type: 'var' },
  { id: 'v:V', label: 'V', sub: 'Vitesse mesurée (m/s)', type: 'var' },
  { id: 'c:Q', label: 'Q', sub: 'Charge linéique calculée (kg/m)', type: 'calc' },
  { id: 'c:D', label: 'D', sub: 'Débit massique (t/h)', type: 'calc' },
  { id: 'c:M', label: 'M', sub: 'Masse totalisée (t)', type: 'calc' },
  { id: 'a:SPEED_LOSS', label: 'SPEED_LOSS', sub: 'Perte signal vitesse', type: 'alarm' },
  { id: 'a:LC_DEAD', label: 'LC_DEAD', sub: 'Signal cellule nul', type: 'alarm' },
  { id: 'a:LC_RANGE', label: 'LC_RANGE', sub: 'Cellule hors plage', type: 'alarm' },
  { id: 'a:LC_IMBALANCE', label: 'LC_IMBALANCE', sub: 'Déséquilibre G/D', type: 'alarm' },
  { id: 'a:ZERO_DEV', label: 'ZERO_DEV', sub: 'Écart de zéro à vide', type: 'alarm' },
  { id: 'a:FLOW_HIGH', label: 'FLOW_HIGH', sub: 'Débit haut', type: 'alarm' },
  { id: 'a:INTERLOCK', label: 'INTERLOCK', sub: 'Verrouillage séquentiel', type: 'alarm' },
  { id: 'f:drift', label: 'Dérive du zéro', sub: 'Défaillance', type: 'fault' },
  { id: 'f:buildup', label: 'Encrassement', sub: 'Défaillance', type: 'fault' },
  { id: 'f:misalign', label: 'Désalignement bande', sub: 'Défaillance', type: 'fault' },
  { id: 'f:gain', label: 'Erreur de gain', sub: 'Défaillance', type: 'fault' },
  { id: 'f:lcfail', label: 'Rupture cellule', sub: 'Défaillance', type: 'fault' },
  { id: 'f:vib', label: 'Vibrations', sub: 'Perturbation', type: 'fault' },
  { id: 'f:noise', label: 'Bruit électrique', sub: 'Perturbation', type: 'fault' },
  { id: 'f:slip', label: 'Glissement roue', sub: 'Défaillance', type: 'fault' },
  { id: 'f:pulses', label: 'Impulsions perdues', sub: 'Défaillance', type: 'fault' },
  { id: 'f:spdloss', label: 'Coupure capteur', sub: 'Défaillance', type: 'fault' },
  { id: 'm:zero', label: 'Réglage du zéro', sub: 'Maintenance', type: 'maint' },
  { id: 'm:span', label: 'Étalonnage', sub: 'Poids test / chaîne', type: 'maint' },
  { id: 'm:clean', label: 'Nettoyage du pont', sub: 'Maintenance', type: 'maint' },
  { id: 'm:align', label: 'Réglage alignement', sub: 'Maintenance', type: 'maint' },
  { id: 'm:cell', label: 'Contrôle cellule', sub: 'Isolement / remplacement', type: 'maint' },
  { id: 'm:wheel', label: 'Contrôle roue', sub: 'Contact / ressort', type: 'maint' },
];

const E = (from, rel, to) => ({ from, rel, to });
export const EDGES = [
  // structure
  E('HO-101', 'alimente', 'CV-101'), E('CV-101', 'alimente', 'CH-102'), E('CH-102', 'alimente', 'CV-102'),
  E('M-101', 'fait partie de', 'CV-101'), E('M-102', 'fait partie de', 'CV-102'),
  E('BS-101', 'fait partie de', 'CV-101'), E('WE-101A', 'fait partie de', 'BS-101'), E('WE-101B', 'fait partie de', 'BS-101'),
  E('SE-101', 'appartient à', 'CV-101'), E('SE-102', 'appartient à', 'CV-102'),
  E('WIQ-101', 'appartient à', 'PNL-101'), E('JB-101', 'fait partie de', 'BS-101'),
  E('WE-101A', 'connecté à', 'JB-101'), E('WE-101B', 'connecté à', 'JB-101'), E('JB-101', 'connecté à', 'WIQ-101'),
  E('SE-101', 'connecté à', 'WIQ-101'), E('SE-102', 'connecté à', 'MCC-100'),
  E('MCC-100', 'commande', 'M-101'), E('MCC-100', 'commande', 'M-102'), E('CV-102', 'commande', 'CV-101'),
  // mesure et calcul
  E('WE-101A', 'mesure', 'v:F'), E('WE-101B', 'mesure', 'v:F'), E('BS-101', 'influence', 'v:F'),
  E('WE-101A', 'génère', 'v:mV'), E('WE-101B', 'génère', 'v:mV'),
  E('SE-101', 'génère', 'v:f'), E('SE-101', 'mesure', 'v:V'), E('v:f', 'influence', 'v:V'),
  E('v:mV', 'influence', 'c:Q'), E('c:Q', 'influence', 'c:D'), E('v:V', 'influence', 'c:D'), E('c:D', 'influence', 'c:M'),
  E('WIQ-101', 'génère', 'c:Q'), E('WIQ-101', 'génère', 'c:D'), E('WIQ-101', 'génère', 'c:M'),
  // alarmes
  E('WIQ-101', 'génère', 'a:SPEED_LOSS'), E('WIQ-101', 'génère', 'a:LC_DEAD'), E('WIQ-101', 'génère', 'a:LC_RANGE'),
  E('WIQ-101', 'génère', 'a:LC_IMBALANCE'), E('WIQ-101', 'génère', 'a:ZERO_DEV'), E('WIQ-101', 'génère', 'a:FLOW_HIGH'),
  E('MCC-100', 'génère', 'a:INTERLOCK'),
  // défaillances → effets
  E('f:drift', 'affecte', 'WE-101A'), E('f:drift', 'cause', 'a:ZERO_DEV'), E('f:drift', 'affecte', 'c:Q'),
  E('f:buildup', 'affecte', 'BS-101'), E('f:buildup', 'cause', 'a:ZERO_DEV'),
  E('f:misalign', 'affecte', 'CV-101'), E('f:misalign', 'cause', 'a:LC_IMBALANCE'),
  E('f:gain', 'affecte', 'v:mV'), E('f:gain', 'cause', 'a:LC_IMBALANCE'),
  E('f:lcfail', 'affecte', 'WE-101B'), E('f:lcfail', 'cause', 'a:LC_DEAD'), E('f:lcfail', 'cause', 'a:LC_IMBALANCE'),
  E('f:vib', 'affecte', 'v:mV'), E('f:noise', 'affecte', 'v:mV'), E('f:vib', 'affecte', 'BS-101'),
  E('f:slip', 'affecte', 'SE-101'), E('f:slip', 'affecte', 'v:V'), E('f:pulses', 'affecte', 'v:f'),
  E('f:spdloss', 'affecte', 'SE-101'), E('f:spdloss', 'cause', 'a:SPEED_LOSS'),
  // maintenance → corrige
  E('m:zero', 'corrige', 'f:drift'), E('m:zero', 'corrige', 'f:buildup'), E('m:clean', 'corrige', 'f:buildup'),
  E('m:span', 'corrige', 'f:gain'), E('m:align', 'corrige', 'f:misalign'), E('m:cell', 'corrige', 'f:lcfail'),
  E('m:cell', 'corrige', 'f:noise'), E('m:wheel', 'corrige', 'f:slip'), E('m:wheel', 'corrige', 'f:pulses'), E('m:wheel', 'corrige', 'f:spdloss'),
];

export const NODE = Object.fromEntries(NODES.map(n => [n.id, n]));
export const TYPE_LABEL = { asset: 'Équipements & instruments', var: 'Grandeurs mesurées', calc: 'Valeurs calculées', alarm: 'Alarmes', fault: 'Défaillances', maint: 'Maintenance' };

export function neighbors(id) {
  return EDGES.filter(e => e.from === id || e.to === id);
}
// causes hypothétiques d'une alarme et actions de maintenance associées
export function causesOf(alarmId) {
  const faults = EDGES.filter(e => e.to === alarmId && e.rel === 'cause').map(e => e.from);
  const actions = [...new Set(EDGES.filter(e => e.rel === 'corrige' && faults.includes(e.to)).map(e => e.from))];
  return { faults, actions };
}
