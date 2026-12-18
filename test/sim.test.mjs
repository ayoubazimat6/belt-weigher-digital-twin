// Tests du moteur de calcul : node --test test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulator, SCENARIOS, DT } from '../js/sim.js';
import { defaultParams, defaultInputs } from '../js/params.js';

const run = (sim, seconds) => { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) sim.step(); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);

test('D = Q × V × 3,6 : 25 kg/m à 2 m/s donnent 180 t/h', () => {
  const sim = new Simulator();
  run(sim, 40);
  near(sim.s.Q_real, 25, 0.01, 'Q_real');
  near(sim.s.D_theo, 180, 0.1, 'D_theo');
  near(sim.s.D_calculated, 180, 180 * 0.005, 'D_calculated (sans perturbation)');
});

test('Totalisation : 180 t/h pendant 10 min ≈ 30 t après remplissage', () => {
  const sim = new Simulator();
  run(sim, 30);           // bande remplie, régime établi
  sim.resetTotal();
  run(sim, 600);
  near(sim.s.M_theo, 30, 0.01, 'M_theo');
  near(sim.s.M_totalized, 30, 30 * 0.005, 'M_totalized');
});

test('Retard de transport : la matière atteint le pont après (x_pont − x_chargement)/V', () => {
  const p = defaultParams();
  const sim = new Simulator(p, { ...defaultInputs(), profile: 'empty' });
  run(sim, 30);
  sim.setInputs({ profile: 'constant' });
  const delay = (p.bridgePos - p.feedPos) / 2;           // 4 s à 2 m/s
  const edge = delay - (p.nWeighIdlers + 1) * p.idlerSpacing / 2 / 2; // entrée dans la zone d'influence
  run(sim, edge - 0.3);
  near(sim.s.Q_real, 0, 0.01, 'pas encore de charge');
  run(sim, delay - edge + 0.3 + p.idlerSpacing * 1.5 / 2 + 0.5);
  near(sim.s.Q_real, 25, 0.05, 'charge pleine sur le pont');
});

test('Bande à vide : débit nul et totalisateur figé', () => {
  const sim = new Simulator(defaultParams(), { ...defaultInputs(), profile: 'empty' });
  run(sim, 60);
  assert.equal(sim.s.D_calculated, 0);
  assert.equal(sim.s.M_totalized, 0);
});

test('Dérive du zéro : erreur positive croissante, corrigée par un zéro', () => {
  const sim = new Simulator(defaultParams(), { ...defaultInputs(), zeroDrift: 1 });
  run(sim, 120);
  const e1 = sim.s.errDrel;
  assert.ok(e1 > 2, 'erreur de débit attendue > 2 % après 2 min, obtenu ' + e1);
  sim.setInputs({ zeroDrift: 0, profile: 'empty' });
  run(sim, 20);
  sim.startZero();
  run(sim, 40);
  sim.setInputs({ profile: 'constant' });
  run(sim, 30);
  near(sim.s.errDrel, 0, 0.6, 'erreur après zéro');
});

test('Perte vitesse : alarme et débit nul sans vitesse de secours', () => {
  const sim = new Simulator(defaultParams(), { ...defaultInputs(), speedLoss: true });
  run(sim, 30);
  assert.ok(sim.alarms.SPEED_LOSS, 'alarme SPEED_LOSS');
  assert.equal(sim.s.D_calculated, 0);
});

test('Perte vitesse avec vitesse de secours : débit estimé avec V nominale', () => {
  const sim = new Simulator({ ...defaultParams(), ctrlFallback: 1 }, { ...defaultInputs(), speedLoss: true });
  run(sim, 30);
  near(sim.s.D_calculated, 180, 2, 'D avec secours');
});

test('Rejeu : même graine et mêmes entrées = même résultat', () => {
  const mk = () => { const s = new Simulator(); s.loadScenario(SCENARIOS.find(x => x.id === 'SIM-05')); run(s, 60); return s.s.M_totalized; };
  assert.equal(mk(), mk());
});

test('Désalignement : neutre avec cellules appariées, visible avec écart de gain', () => {
  const a = new Simulator(defaultParams(), { ...defaultInputs(), misalign: 0.12 });
  run(a, 40);
  near(a.s.errDrel, 0, 0.5, 'cellules appariées');
  const b = new Simulator(defaultParams(), { ...defaultInputs(), misalign: 0.12, cell2Gain: -3 });
  run(b, 40);
  assert.ok(b.s.errDrel < -1, 'erreur négative attendue, obtenu ' + b.s.errDrel);
});

test('Arrêt : débit nul et totalisateur stable', () => {
  const sim = new Simulator();
  run(sim, 30);
  sim.setInputs({ running: false });
  run(sim, 30);
  const m = sim.s.M_totalized;
  run(sim, 30);
  assert.equal(sim.s.D_calculated, 0);
  assert.equal(sim.s.M_totalized, m);
});

test('Conservation : masse déchargée ≈ masse chargée en régime établi', () => {
  const sim = new Simulator();
  run(sim, 60);
  sim.resetTotal();
  run(sim, 300);
  near(sim.s.M_delivered, sim.s.M_theo, 0.05, 'masse déchargée vs masse passée au pont');
});

test('Tous les scénarios s’exécutent 90 s sans valeur non finie', () => {
  for (const sc of SCENARIOS) {
    const sim = new Simulator();
    sim.loadScenario(sc);
    run(sim, 90);
    for (const [k, v] of Object.entries(sim.s)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${sc.id} ${k}=${v}`);
  }
});

// --- Installation à deux convoyeurs ---------------------------------------
import { Plant } from '../js/plant.js';
test('CV-102 reçoit le débit de CV-101 (q2 = ṁ1 / V2)', () => {
  const P = new Plant();
  P.cv1.preload(25);
  for (let i = 0; i < Math.round(60 / DT); i++) P.step();
  near(P.chute * 3.6, 180, 9, 'débit goulotte (t/h)');
  near(P.cv2.qAt(P.cv2.p.convLength - 0.5), 180 / 3.6 / 2.5, 0.8, 'charge sur CV-102 (kg/m)');
});
test('Verrouillage : arrêt de CV-102 → arrêt de CV-101', () => {
  const P = new Plant();
  for (let i = 0; i < 500; i++) P.step();
  P.cv2.setInputs({ running: false });
  for (let i = 0; i < 50; i++) P.step();
  assert.equal(P.interlock, true);
  assert.equal(P.cv1.u.running, false);
});
