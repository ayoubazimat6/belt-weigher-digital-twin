// Moteur de simulation du pesage dynamique (PoC).
// Trois modèles séparés, comme dans l'architecture cible :
//   1. Modèle physique  : entraînement, matière sur la bande q(x,t), efforts sur le pont peseur.
//   2. Modèle instrument : 2 cellules de charge (mV) + capteur de vitesse à impulsions.
//   3. Modèle contrôleur : modèle FONCTIONNEL externe inspiré des fonctions documentées
//      d'un contrôleur de pesage industriel (zéro, étalonnage, filtrage, débit, totalisation, alarmes).
//      Ce n'est PAS une copie du firmware constructeur : les algorithmes internes réels sont inconnus.
// Unités : m, s, kg, N, kg/m, m/s, t/h, t. Aucune commande vers le procédé réel.

import { defaultParams, defaultInputs } from './params.js';

export const G = 9.81;      // m/s²
export const DT = 0.02;     // pas de simulation, s (50 Hz)
const DX = 0.05;            // discrétisation de la bande, m
const HIST_DT = 0.2;        // période d'historisation, s
const HIST_MAX = 4500;      // 15 min d'historique à 5 Hz

// --- Générateur pseudo-aléatoire reproductible (mulberry32) ----------------
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare = null;
  next.gauss = () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u = 0, v = 0;
    while (u === 0) u = next();
    v = next();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
  return next;
}

// --- Profils de charge au point de chargement (kg/m) ------------------------
export const PROFILES = {
  constant: 'Charge constante',
  ramp: 'Montée progressive (60 s)',
  sine: 'Variation périodique (±30 %, 20 s)',
  lumps: 'Accumulations localisées',
  irregular: 'Charge irrégulière',
  empty: 'Bande à vide',
};

export class Simulator {
  constructor(params = defaultParams(), inputs = defaultInputs()) {
    this.p = { ...params };
    this.u = { ...inputs };
    this.schedule = [];
    this.reset();
  }

  // Réinitialise l'état complet (même graine => même trajectoire)
  reset(keepInputs = true) {
    const p = this.p;
    if (!keepInputs) this.u = defaultInputs();
    this.rand = rng(p.seed);
    this.t = 0;
    this.N = Math.max(10, Math.round(p.convLength / DX));
    this.q = new Float32Array(this.N); // charge sur bande, indexée en coordonnée bande
    this.P = 0;                        // déplacement cumulé de la bande, m
    this.vReal = this.u.running ? this.u.vSet : 0;
    this.feedNoise = 0;
    this.lumpTimer = 0;
    this.zeroBias = 0;                 // dérive du zéro accumulée, kg
    this.pulseAcc = 0; this.gateAcc = 0; this.pulseCount = 0;
    this.vMeas = this.vReal;
    this.freq = 0;
    this.Qf = null;                    // état du filtre
    this.M = 0;                        // totalisateur contrôleur, t
    this.Mtheo = 0;                    // masse théorique, t
    this.Mdelivered = 0;               // masse réellement déchargée en tête, t
    this.zeroCal = this.trueTare();    // tare initiale supposée parfaitement réglée
    this.zeroing = null;
    this.alarms = {};
    this.alarmTimers = {};
    this.events = [];
    this.hist = [];
    this.histT = 0;
    this.schedIdx = 0;
    this.s = {};
    this.log('info', 'Simulation initialisée (graine ' + p.seed + ')');
    this.compute();
  }

  // Tare physique réelle : masse morte du pont + bande sur la longueur effective
  trueTare() {
    return this.p.bridgeDead + this.p.beltMass * this.LwPhys();
  }
  // Longueur effective physique : n rouleaux peseurs suspendus, rouleaux fixes à ±entraxe
  LwPhys() { return this.p.nWeighIdlers * this.p.idlerSpacing; }

  log(level, msg) {
    this.events.unshift({ t: this.t, level, msg });
    if (this.events.length > 200) this.events.pop();
  }

  setParams(patch) {
    const geom = ['convLength', 'seed'];
    Object.assign(this.p, patch);
    if (Object.keys(patch).some(k => geom.includes(k))) this.reset();
  }

  setInputs(patch) {
    for (const [k, v] of Object.entries(patch)) {
      if (this.u[k] !== v) this.log('cmd', `${k} = ${v}`);
    }
    Object.assign(this.u, patch);
  }

  // Scénario : liste d'évènements { t, inputs } rejoués dans l'ordre
  loadScenario(sc) {
    this.u = { ...defaultInputs(), ...sc.inputs };
    if (sc.params) Object.assign(this.p, sc.params);
    this.schedule = (sc.events || []).slice().sort((a, b) => a.t - b.t);
    this.reset();
    if (sc.preload) this.preload(sc.preload);
    this.log('info', 'Scénario ' + sc.id + ' : ' + sc.name);
  }

  // Remplit la bande avec une charge uniforme (ex. redémarrage bande chargée)
  preload(q) {
    const { feedPos, convLength } = this.p;
    for (let i = 0; i < this.N; i++) {
      const x = i * DX;
      if (x >= feedPos && x < convLength) this.q[i] = q;
    }
    this.Qf = null;
    this.compute();
  }

  feedLoad() {
    const u = this.u, t = this.t, r = this.rand;
    if (!u.running && this.vReal < 0.01) return 0;
    switch (u.profile) {
      case 'empty': return 0;
      case 'external': return u.qExt || 0; // alimentation par un convoyeur amont
      case 'ramp': return u.qSet * Math.min(1, t / 60);
      case 'sine': return u.qSet * (1 + 0.3 * Math.sin(2 * Math.PI * t / 20));
      case 'lumps': {
        // charge de base 60 % + amas de 2,5 x sur ~1,5 m toutes les 15 s environ
        this.lumpTimer -= this._dt;
        if (this.lumpTimer < -1.5 / Math.max(this.vReal, 0.2)) this.lumpTimer = 12 + 6 * r();
        return u.qSet * (this.lumpTimer < 0 ? 2.5 : 0.6);
      }
      case 'irregular': {
        // bruit coloré (filtre 1er ordre, ~2 s)
        if (this._dt > 0) this.feedNoise += (this._dt / 2) * (-this.feedNoise) + Math.sqrt(this._dt) * 0.35 * r.gauss();
        return Math.max(0, u.qSet * (1 + this.feedNoise));
      }
      default: return u.qSet;
    }
  }

  qAt(x) { // charge à la position spatiale x (m)
    const L = this.N * DX;
    let uu = (x - this.P) % L; if (uu < 0) uu += L;
    return this.q[Math.floor(uu / DX) % this.N];
  }

  // Force exercée par la matière sur le pont (N) : intégrale de q(x)·w(x)·g,
  // w = fonction d'influence trapézoïdale (1 entre rouleaux peseurs, rampe sur un entraxe de part et d'autre).
  bridgeMatterForce() {
    const { bridgePos, idlerSpacing: a, nWeighIdlers: n } = this.p;
    const half = (n - 1) * a / 2;             // demi-distance entre rouleaux peseurs extrêmes
    const x0 = bridgePos - half - a, x1 = bridgePos + half + a;
    let m = 0;
    for (let x = x0 + DX / 2; x < x1; x += DX) {
      const d = Math.abs(x - bridgePos);
      const w = d <= half ? 1 : Math.max(0, 1 - (d - half) / a);
      m += this.qAt(x) * w * DX;
    }
    return m * G;
  }

  step(dt = DT) {
    const p = this.p, u = this.u, r = this.rand;
    this._dt = dt;
    // scénario programmé
    while (this.schedIdx < this.schedule.length && this.schedule[this.schedIdx].t <= this.t) {
      const ev = this.schedule[this.schedIdx++];
      if (ev.inputs) this.setInputs(ev.inputs);
      if (ev.action === 'zero') this.startZero();
      if (ev.note) this.log('info', ev.note);
    }

    // ===== 1. MODELE PHYSIQUE =====================================================
    const vTarget = u.running ? Math.min(u.vSet, p.vMax) : 0;
    this.vReal += (vTarget - this.vReal) * Math.min(1, dt / p.driveTau);
    if (this.vReal < 1e-4) this.vReal = 0;
    const ds = this.vReal * dt;
    const L = this.N * DX;
    // transport sans diffusion : la matière est fixe dans le repère bande (anneau de longueur L)
    const qFeed = this.feedLoad();
    const Pold = this.P;
    this.outRate = 0;
    this.P += ds;
    if (ds > 0) {
      // déchargement en tête : section de bande qui franchit x = L
      const out = this.sweep(L - this.P, L - Pold, 0);
      this.Mdelivered += out * 1e-3;
      this.outRate = out / dt;                        // kg/s déchargés en tête
      // chargement : section qui passe sous la trémie x = feedPos
      this.sweep(p.feedPos - this.P, p.feedPos - Pold, qFeed);
    }
    const Fm = this.bridgeMatterForce();            // N, matière
    const Lw = this.LwPhys();
    const Qreal = Fm / (G * Lw);                    // kg/m, charge linéique physique sur le pont
    const Dtheo = 3.6 * Qreal * this.vReal;         // t/h
    this.Mtheo += Dtheo / 3600 * dt;
    // forces totales sur le pont : tare + encrassement + matière + vibrations
    const Fvib = u.vibAmp * (Math.sin(2 * Math.PI * u.vibFreq * this.t) * 0.8 + 0.4 * r.gauss()) * (this.vReal > 0.05 ? 1 : 0.1);
    const Ftot = (this.trueTare() + u.buildup) * G + Fm + Fvib;
    // répartition gauche/droite : excentrement latéral de la bande (charge matière seulement)
    const shareL = Math.min(1, Math.max(0, 0.5 + u.misalign / p.beltWidth));
    const Fdead = (this.trueTare() + u.buildup) * G + Fvib;
    const F1 = Fdead / 2 + Fm * shareL;
    const F2 = Fdead / 2 + Fm * (1 - shareL);

    // ===== 2. MODELE INSTRUMENTS ==================================================
    const fs = p.cellSens * p.cellExc;                // mV pleine échelle
    this.zeroBias += u.zeroDrift / 60 * dt;            // kg
    const noise = () => u.cellNoise / 100 * fs * r.gauss();
    const mv1 = (F1 / G + this.zeroBias) / p.cellCap * fs * (1 + u.cell1Gain / 100) + noise();
    const mv2 = u.cell2Fault ? 0.002 * r.gauss() : (F2 / G) / p.cellCap * fs * (1 + u.cell2Gain / 100) + noise();
    // capteur de vitesse : roue de mesure + générateur d'impulsions
    const circ = Math.PI * p.wheelDiam;
    const vSensor = this.vReal * (1 - u.slip / 100);
    this.pulseAcc += vSensor / circ * p.ppr * dt;
    let newPulses = Math.floor(this.pulseAcc);
    this.pulseAcc -= newPulses;
    if (u.missPulses > 0) { let k = 0; for (let i = 0; i < newPulses; i++) if (r() >= u.missPulses / 100) k++; newPulses = k; }
    if (u.speedLoss) newPulses = 0;
    this.pulseCount += newPulses;
    this.gateAcc += dt;
    if (this.gateAcc >= p.gateTime - 1e-9) {
      this.freq = this.pulseCount / this.gateAcc;
      this.vMeas = this.freq / p.ppr * circ;
      this.pulseCount = 0; this.gateAcc = 0;
    }

    // ===== 3. MODELE CONTROLEUR (fonctionnel) =====================================
    const kg1 = mv1 / fs * p.cellCap, kg2 = mv2 / fs * p.cellCap; // mise à l'échelle
    const gross = kg1 + kg2;                                         // kg brut
    const Qraw = (gross - this.zeroCal) / p.ctrlLw;                  // kg/m
    if (this.Qf === null) this.Qf = Qraw;
    this.Qf += (Qraw - this.Qf) * (p.ctrlTau > 0 ? Math.min(1, dt / p.ctrlTau) : 1);
    const Qcal = this.Qf * p.ctrlSpan;
    // vitesse utilisée par le calcul
    const speedFault = !!this.alarms.SPEED_LOSS;
    const vUsed = speedFault && p.ctrlFallback ? p.vNom : this.vMeas;
    let Dcalc = 3.6 * Qcal * vUsed;
    if (Qcal < p.ctrlCutoff) Dcalc = 0;                              // suppression faible charge
    if (Dcalc > 0) this.M += Dcalc / 3600 * dt;                       // totalisation (positive seulement)

    // zéro automatique en cours (moyenne sur ≥ 1 tour de bande)
    if (this.zeroing) {
      const z = this.zeroing;
      z.sum += gross; z.n++; z.t += dt;
      if (z.t >= z.dur) {
        const old = this.zeroCal;
        this.zeroCal = z.sum / z.n;
        this.zeroing = null;
        this.log('info', `Zéro effectué : tare ${old.toFixed(2)} → ${this.zeroCal.toFixed(2)} kg`);
      }
    }

    // alarmes (seuils indicatifs = hypothèses)
    const vRef = this.vReal;
    this.alarm('SPEED_LOSS', vRef > 0.2 && this.vMeas < 0.5 * vRef, 1.0, 'Perte / incohérence du signal vitesse');
    const rng1 = mv1 > 1.05 * fs || mv1 < -0.02 * fs, rng2 = mv2 > 1.05 * fs || mv2 < -0.02 * fs;
    this.alarm('LC_RANGE', rng1 || rng2, 0.2, 'Cellule hors plage');
    this.alarm('LC_DEAD', mv2 < 0.01 * fs || mv1 < 0.01 * fs, 0.5, 'Signal cellule nul (rupture ?)');
    const imb = Math.abs(kg1 - kg2) / Math.max(1, Math.abs(kg1 + kg2));
    this.alarm('LC_IMBALANCE', imb > 0.15, 3, 'Déséquilibre gauche/droite > 15 %');
    this.alarm('FLOW_HIGH', Dcalc > p.ctrlDmax, 1, 'Débit supérieur au seuil haut');
    const empty = Qreal < 0.05;
    this.alarm('ZERO_DEV', empty && vRef > 0.2 && Math.abs(Qcal) > 0.5 && !this.zeroing, 10, 'Écart de zéro à vide > 0,5 kg/m');
    this.alarm('BELT_STOP', u.running === false && vRef < 0.05, 0, 'Convoyeur à l’arrêt', 'info');

    this.t += dt;
    this.s = {
      t: this.t, qFeed,
      F1, F2, Fm, Ftot, Fvib, mv1, mv2, kg1, kg2, gross, fs, freq: this.freq,
      Q_real: Qreal, Q_raw: Qraw, Q_filtered: this.Qf, Q_calibrated: Qcal,
      V_real: this.vReal, V_measured: this.vMeas, V_used: vUsed,
      D_theo: Dtheo, D_calculated: Dcalc,
      M_totalized: this.M, M_theo: this.Mtheo, M_delivered: this.Mdelivered,
      errD: Dcalc - Dtheo, errDrel: Dtheo > 1 ? (Dcalc - Dtheo) / Dtheo * 100 : 0,
      errM: this.M - this.Mtheo, errMrel: this.Mtheo > 1e-3 ? (this.M - this.Mtheo) / this.Mtheo * 100 : 0,
      zeroCal: this.zeroCal, tareTrue: this.trueTare() + u.buildup, Lw, zeroing: !!this.zeroing,
      shareL,
    };
    this.histT += dt;
    if (this.histT >= HIST_DT - 1e-9) { this.histT = 0; this.record(); }
  }

  // affecte la valeur v aux cellules de bande comprises entre les coordonnées bande [ua, ub)
  // et retourne la masse (kg) qui s'y trouvait
  sweep(ua, ub, v) {
    const L = this.N * DX;
    let mass = 0;
    const i0 = Math.floor(ua / DX), i1 = Math.floor(ub / DX);
    for (let i = i0; i < i1; i++) {
      const k = ((i % this.N) + this.N) % this.N;
      mass += this.q[k] * DX;
      this.q[k] = v;
    }
    return mass;
  }

  alarm(code, cond, delay, text, level = 'alarm') {
    const T = this.alarmTimers;
    if (cond) {
      T[code] = (T[code] || 0) + this._dt;
      if (!this.alarms[code] && T[code] >= delay) {
        this.alarms[code] = { code, text, level, since: this.t };
        this.log(level, 'APPARITION ' + code + ' : ' + text);
      }
    } else {
      T[code] = 0;
      if (this.alarms[code]) {
        this.log('info', 'DISPARITION ' + code);
        delete this.alarms[code];
      }
    }
  }

  startZero() {
    const v = Math.max(this.vMeas, 0.1);
    const dur = Math.min(120, Math.max(5, 2 * this.p.convLength / v)); // ≥ 1 tour de bande
    this.zeroing = { sum: 0, n: 0, t: 0, dur };
    this.log('cmd', `Zéro lancé (${dur.toFixed(0)} s, ≈ 1 tour de bande) – la bande doit être vide`);
  }

  resetTotal() {
    this.M = 0; this.Mtheo = 0; this.Mdelivered = 0;
    this.log('cmd', 'Remise à zéro des totalisateurs');
  }

  compute() { this.step(0); this.hist = []; }

  record() {
    const s = this.s;
    this.hist.push({
      t: +s.t.toFixed(2),
      Q_real: s.Q_real, Q_raw: s.Q_raw, Q_calibrated: s.Q_calibrated,
      V_real: s.V_real, V_measured: s.V_measured,
      D_theo: s.D_theo, D_calculated: s.D_calculated,
      M_totalized: s.M_totalized, M_theo: s.M_theo,
      errDrel: s.errDrel, errM: s.errM, errMrel: s.errMrel, mv1: s.mv1, mv2: s.mv2,
      al: Object.keys(this.alarms).filter(k => this.alarms[k].level === 'alarm').join(' '),
      ...(this.recordExtra ? this.recordExtra() : {}),
    });
    if (this.hist.length > HIST_MAX) this.hist.shift();
  }

  // profil de charge spatial pour le rendu 3D : n points de x = 0 à L
  profile(n) {
    const out = new Float32Array(n), L = this.N * DX;
    for (let i = 0; i < n; i++) out[i] = this.qAt((i + 0.5) / n * L);
    return out;
  }

  csv() {
    const cols = ['t', 'Q_real', 'Q_raw', 'Q_calibrated', 'V_real', 'V_measured', 'D_theo', 'D_calculated', 'M_totalized', 'M_theo', 'errDrel', 'errM', 'errMrel', 'mv1', 'mv2'];
    const units = ['s', 'kg/m', 'kg/m', 'kg/m', 'm/s', 'm/s', 't/h', 't/h', 't', 't', '%', 't', '%', 'mV', 'mV'];
    const head = '# DONNEES SIMULEES - Belt Weigher Digital Twin PoC - graine ' + this.p.seed + '\n' +
      cols.map((c, i) => `${c} [${units[i]}]`).join(';');
    return head + '\n' + this.hist.map(h => cols.map(c => typeof h[c] === 'number' ? +h[c].toFixed(4) : h[c]).join(';')).join('\n');
  }
}

// --- Scénarios SIM-01 … SIM-12 du cahier des charges -----------------------
export const SCENARIOS = [
  { id: 'SIM-01', name: 'Convoyeur à vide', goal: 'Zéro, tare, stabilité', inputs: { profile: 'empty', cellNoise: 0.02 } },
  { id: 'SIM-02', name: 'Charge constante', goal: 'Exactitude et stabilité', inputs: { profile: 'constant', qSet: 25, cellNoise: 0.02 } },
  { id: 'SIM-03', name: 'Variation de charge', goal: 'Temps de réponse', inputs: { qSet: 15 }, events: [{ t: 20, inputs: { qSet: 30 }, note: 'Échelon de charge 15 → 30 kg/m' }, { t: 60, inputs: { qSet: 10 }, note: 'Échelon de charge 30 → 10 kg/m' }] },
  { id: 'SIM-04', name: 'Variation de vitesse', goal: 'Influence sur le débit', inputs: { vSet: 2 }, events: [{ t: 20, inputs: { vSet: 1.2 } }, { t: 50, inputs: { vSet: 3 } }] },
  { id: 'SIM-05', name: 'Charge irrégulière', goal: 'Variabilité de mesure', inputs: { profile: 'irregular', cellNoise: 0.02 } },
  { id: 'SIM-06', name: 'Vibrations', goal: 'Bruit et filtrage', inputs: { vibAmp: 150, vibFreq: 12, cellNoise: 0.1 } },
  { id: 'SIM-07', name: 'Dérive du zéro', goal: 'Erreur de débit et totalisation', inputs: { zeroDrift: 0.6 } },
  { id: 'SIM-08', name: 'Perte du signal vitesse', goal: 'Détection et comportement en défaut', events: [{ t: 20, inputs: { speedLoss: true }, note: 'Coupure du capteur de vitesse' }, { t: 50, inputs: { speedLoss: false }, note: 'Rétablissement du signal' }] },
  { id: 'SIM-09', name: 'Dérive d’une cellule', goal: 'Erreur de pesage', events: [{ t: 15, inputs: { cell1Gain: 4 }, note: 'Gain cellule 1 +4 %' }, { t: 45, inputs: { cell2Fault: true }, note: 'Cellule 2 hors service' }] },
  { id: 'SIM-10', name: 'Désalignement de bande', goal: 'Effets potentiels', inputs: { misalign: 0.12, cell2Gain: -3 }, desc: 'Avec cellules parfaitement appariées le désalignement est neutre sur la somme ; l’hypothèse d’un écart de gain de 3 % sur la cellule 2 révèle l’effet.' },
  { id: 'SIM-11', name: 'Arrêt convoyeur', goal: 'Gestion du débit et du totalisateur', events: [{ t: 20, inputs: { running: false, profile: 'empty' }, note: 'Arrêt convoyeur et chargement' }] },
  { id: 'SIM-12', name: 'Redémarrage', goal: 'Transitoire et stabilité', inputs: { running: false }, preload: 25, events: [{ t: 5, inputs: { running: true }, note: 'Redémarrage bande chargée' }] },
];
