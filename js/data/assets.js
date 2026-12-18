// Registre des équipements et instruments.
// Organisation des métadonnées INSPIRÉE de CFIHOS (tag, classe, fonction, localisation, parent,
// instruments liés, documents…). Ce n'est PAS le dictionnaire officiel CFIHOS : les classes
// sont des libellés d'exemple, les tags suivent un schéma ISA 5.1 illustratif.
// Champs marqués EX = donnée d'exemple / placeholder à remplacer par le registre du site.

const f = (v, d = 1) => (Number.isFinite(v) ? v : 0).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

export const SITE = { site: 'Site de démonstration', unit: 'Unité 100', area: 'Ligne de convoyage' };
const LOC = 'Unité 100 › Zone convoyage (EX)';

// kind : equipment | instrument | controller | panel | variable
export const ASSETS = [
  {
    tag: 'CV-101', name: 'Convoyeur à bande 1 (pesé)', cls: 'Belt conveyor', kind: 'equipment',
    fn: 'Transporter la matière de la trémie HO-101 vers la goulotte CH-102', loc: LOC, parent: 'U-100 Ligne de convoyage (EX)',
    related: ['M-101', 'BS-101', 'SE-101', 'HO-101'], variable: 'Vitesse de bande', unit: 'm/s',
    live: P => f(P.cv1.s.V_real, 3) + ' m/s', status: P => P.cv1.s.V_real > 0.05 ? 'En marche' : 'À l’arrêt',
    source: 'Simulation (moteur PoC)', maint: { state: 'Inspection visuelle hebdomadaire (EX)', last: '—' },
    docs: ['Plan d’ensemble convoyeur (à collecter)', 'Fiche bande (à collecter)'],
  },
  {
    tag: 'M-101', name: 'Motoréducteur CV-101', cls: 'Geared electric motor', kind: 'equipment',
    fn: 'Entraîner le tambour de tête de CV-101', loc: LOC, parent: 'CV-101',
    related: ['MCC-100'], variable: 'Vitesse entraînement (rapportée à la bande)', unit: 'm/s',
    live: P => f(P.cv1.s.V_real, 3) + ' m/s', status: P => P.cv1.u.running ? 'Marche' : 'Arrêt',
    source: 'Simulation', maint: { state: 'Graissage mensuel (EX)', last: '—' }, docs: ['Plaque moteur / réducteur (à relever)'],
  },
  {
    tag: 'HO-101', name: 'Trémie de chargement', cls: 'Hopper', kind: 'equipment',
    fn: 'Déposer la matière sur CV-101', loc: LOC, parent: 'CV-101', related: ['CV-101'],
    variable: 'Charge déposée', unit: 'kg/m', live: P => f(P.cv1.s.qFeed, 1) + ' kg/m', status: P => P.cv1.s.qFeed > 0.1 ? 'Alimente' : 'Vide',
    source: 'Simulation (profil de charge)', maint: { state: '—', last: '—' }, docs: [],
  },
  {
    tag: 'BS-101', name: 'Pont peseur (bascule intégratrice)', cls: 'Belt scale weighbridge', kind: 'equipment',
    fn: 'Transmettre la charge des rouleaux peseurs aux cellules', loc: LOC, parent: 'CV-101',
    related: ['WE-101A', 'WE-101B', 'JB-101', 'WIQ-101'], variable: 'Charge linéique réelle', unit: 'kg/m',
    live: P => f(P.cv1.s.Q_real, 2) + ' kg/m', status: P => P.cv1.u.buildup > 0 ? 'Encrassement' : 'Normal',
    source: 'Simulation (modèle physique)', maint: { state: 'Nettoyage pont + contrôle zéro (EX)', last: '—' },
    docs: ['Plan pont peseur (à collecter)', 'Procédure d’étalonnage (à collecter)'],
  },
  {
    tag: 'WE-101A', name: 'Cellule de charge gauche', cls: 'Load cell', kind: 'instrument',
    fn: 'Mesurer l’effort vertical côté gauche du pont', loc: LOC, parent: 'BS-101', related: ['JB-101', 'WIQ-101'],
    variable: 'Signal pont de jauges', unit: 'mV', live: P => f(P.cv1.s.mv1, 3) + ' mV',
    status: P => P.cv1.alarms.LC_RANGE ? 'Hors plage' : P.cv1.u.zeroDrift !== 0 ? 'Dérive' : 'OK',
    source: 'Simulation (modèle instrument)', maint: { state: 'Contrôle isolement annuel (EX)', last: '—' },
    docs: ['Fiche technique cellule (référence à relever)'],
  },
  {
    tag: 'WE-101B', name: 'Cellule de charge droite', cls: 'Load cell', kind: 'instrument',
    fn: 'Mesurer l’effort vertical côté droit du pont', loc: LOC, parent: 'BS-101', related: ['JB-101', 'WIQ-101'],
    variable: 'Signal pont de jauges', unit: 'mV', live: P => f(P.cv1.s.mv2, 3) + ' mV',
    status: P => P.cv1.u.cell2Fault ? 'Défaut' : 'OK',
    source: 'Simulation (modèle instrument)', maint: { state: 'Contrôle isolement annuel (EX)', last: '—' },
    docs: ['Fiche technique cellule (référence à relever)'],
  },
  {
    tag: 'JB-101', name: 'Boîte de jonction cellules', cls: 'Junction box', kind: 'panel',
    fn: 'Regrouper et sommer les câbles des cellules', loc: LOC, parent: 'BS-101', related: ['WE-101A', 'WE-101B', 'WIQ-101'],
    variable: 'Somme des signaux', unit: 'mV', live: P => f(P.cv1.s.mv1 + P.cv1.s.mv2, 3) + ' mV', status: () => 'OK',
    source: 'Simulation', maint: { state: '—', last: '—' }, docs: ['Schéma de câblage (à collecter)'],
  },
  {
    tag: 'SE-101', name: 'Capteur de vitesse (roue + impulsions)', cls: 'Speed sensor', kind: 'instrument',
    fn: 'Mesurer la vitesse du brin de retour de CV-101', loc: LOC, parent: 'CV-101', related: ['WIQ-101'],
    variable: 'Vitesse mesurée', unit: 'm/s', live: P => f(P.cv1.s.V_measured, 3) + ' m/s · ' + f(P.cv1.s.freq, 0) + ' Hz',
    status: P => P.cv1.u.speedLoss ? 'Signal perdu' : (P.cv1.u.slip > 0 || P.cv1.u.missPulses > 0) ? 'Dégradé' : 'OK',
    source: 'Simulation (modèle instrument)', maint: { state: 'Contrôle roue / ressort (EX)', last: '—' },
    docs: ['Fiche capteur (type réel à identifier)'],
  },
  {
    tag: 'WIQ-101', name: 'Contrôleur de pesage (intégrateur)', cls: 'Weighing controller / integrator', kind: 'controller',
    fn: 'Calculer débit et totalisation (modèle fonctionnel, pas le firmware)', loc: 'Unité 100 › Armoire PNL-101 (EX)', parent: 'PNL-101',
    related: ['WE-101A', 'WE-101B', 'SE-101', 'JB-101'], variable: 'Débit massique / totalisateur', unit: 't/h · t',
    live: P => f(P.cv1.s.D_calculated, 1) + ' t/h · ' + f(P.cv1.s.M_totalized, 3) + ' t',
    status: P => P.cv1.s.zeroing ? 'Zéro en cours' : Object.values(P.cv1.alarms).some(a => a.level === 'alarm') ? 'Alarme' : 'OK',
    source: 'Simulation (modèle fonctionnel)', maint: { state: 'Contrôle zéro / étalonnage (EX)', last: '—' },
    docs: ['Manuel du contrôleur (à collecter)', 'Paramétrage du contrôleur (à collecter)'],
  },
  {
    tag: 'PNL-101', name: 'Armoire de pesage', cls: 'Instrument panel', kind: 'panel',
    fn: 'Abriter le contrôleur WIQ-101 et ses alimentations', loc: 'Unité 100 › Local électrique (EX)', parent: 'U-100 Ligne de convoyage (EX)',
    related: ['WIQ-101'], variable: '—', unit: '', live: () => '—', status: () => 'Sous tension',
    source: 'Exemple', maint: { state: '—', last: '—' }, docs: ['Schémas électriques (à collecter)'],
  },
  {
    tag: 'MCC-100', name: 'Tableau de commande moteurs', cls: 'Motor control centre', kind: 'panel',
    fn: 'Alimenter M-101 / M-102 et gérer le verrouillage séquentiel', loc: 'Unité 100 › Local électrique (EX)', parent: 'U-100 Ligne de convoyage (EX)',
    related: ['M-101', 'M-102', 'SE-102'], variable: 'Verrouillage CV-102 → CV-101', unit: '',
    live: P => P.interlock ? 'Verrouillage actif' : 'Permissif OK', status: P => P.interlock ? 'Verrouillage' : 'OK',
    source: 'Simulation (logique hypothétique)', maint: { state: '—', last: '—' }, docs: ['Analyse fonctionnelle séquences (à collecter)'],
  },
  {
    tag: 'CH-102', name: 'Goulotte de transfert', cls: 'Transfer chute', kind: 'equipment',
    fn: 'Transférer la matière de CV-101 vers CV-102', loc: LOC, parent: 'U-100 Ligne de convoyage (EX)', related: ['CV-101', 'CV-102'],
    variable: 'Débit transféré', unit: 't/h', live: P => f(P.chute * 3.6, 1) + ' t/h', status: P => P.chute > 0.1 ? 'En service' : 'Vide',
    source: 'Simulation', maint: { state: 'Contrôle usure revêtement (EX)', last: '—' }, docs: [],
  },
  {
    tag: 'CV-102', name: 'Convoyeur à bande 2 (aval)', cls: 'Belt conveyor', kind: 'equipment',
    fn: 'Évacuer la matière vers l’aval (non pesé)', loc: LOC, parent: 'U-100 Ligne de convoyage (EX)',
    related: ['M-102', 'SE-102', 'CH-102'], variable: 'Vitesse de bande', unit: 'm/s',
    live: P => f(P.cv2.s.V_real, 2) + ' m/s', status: P => P.cv2.s.V_real > 0.05 ? 'En marche' : 'À l’arrêt',
    source: 'Simulation', maint: { state: '—', last: '—' }, docs: ['Plan d’ensemble (à collecter)'],
  },
  {
    tag: 'M-102', name: 'Motoréducteur CV-102', cls: 'Geared electric motor', kind: 'equipment',
    fn: 'Entraîner CV-102', loc: LOC, parent: 'CV-102', related: ['MCC-100'], variable: 'Vitesse entraînement', unit: 'm/s',
    live: P => f(P.cv2.s.V_real, 2) + ' m/s', status: P => P.cv2.u.running ? 'Marche' : 'Arrêt',
    source: 'Simulation', maint: { state: '—', last: '—' }, docs: [],
  },
  {
    tag: 'SE-102', name: 'Contrôleur de rotation CV-102', cls: 'Speed switch', kind: 'instrument',
    fn: 'Surveiller la rotation de CV-102 (permissif amont)', loc: LOC, parent: 'CV-102', related: ['MCC-100'],
    variable: 'Vitesse de bande', unit: 'm/s', live: P => f(P.cv2.s.V_real, 2) + ' m/s', status: P => P.cv2.s.V_real > 0.3 ? 'Rotation OK' : 'Sous-vitesse',
    source: 'Simulation', maint: { state: '—', last: '—' }, docs: [],
  },
];

export const ASSET = Object.fromEntries(ASSETS.map(a => [a.tag, a]));
