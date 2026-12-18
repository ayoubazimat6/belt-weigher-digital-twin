// Moteur de diagnostic à règles (préfiguration maintenance prédictive / analyse de causes).
// Il n'utilise que des signaux observables par le contrôleur ou le variateur, pas la « vérité » du simulateur.
// Causes et actions sont déduites du graphe de connaissances : ce sont des HYPOTHÈSES à confirmer.
import { causesOf, NODE } from '../data/graph.js';
import { ASSETS } from '../data/assets.js';
import { $, f, esc, fmtTime, tchip } from './util.js';

const win = (H, sec) => { const t1 = H.at(-1)?.t ?? 0; return H.filter(h => h.t >= t1 - sec); };
function slope(xs, ys) {
  const n = xs.length; if (n < 10) return 0;
  const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let num = 0, den = 0; for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  return den ? num / den : 0;
}

// indicateurs de santé calculés sur l'historique
export function indicators(P) {
  const sim = P.cv1, s = sim.s, p = sim.p, H = sim.hist;
  const cap = p.cellCap, fs = s.fs, half = s.zeroCal / 2;
  const net = h => [h.mv1 / fs * cap - half, h.mv2 / fs * cap - half];
  const w60 = win(H, 60), w10 = win(H, 10), w5 = win(H, 5);
  const diff = w60.map(h => { const [a, b] = net(h); return a - b; });
  const driftRate = slope(w60.map(h => h.t), diff) * 60;                       // kg/min
  const [a, b] = net({ mv1: s.mv1, mv2: s.mv2 });
  const imb = a + b > 10 ? (a - b) / (a + b) * 100 : 0;                          // %
  let noise = 0;
  if (w10.length > 5) {
    const d = w10.slice(1).map((h, i) => h.Q_raw - w10[i].Q_raw);
    const sd = Math.sqrt(d.reduce((x, y) => x + y * y, 0) / d.length) / Math.SQRT2;
    const m = w10.reduce((x, h) => x + Math.abs(h.Q_raw), 0) / w10.length;
    noise = m > 1 ? sd / m * 100 : 0;
  }
  const vm = w5.reduce((x, h) => x + h.V_measured, 0) / Math.max(1, w5.length);
  const vd = w5.reduce((x, h) => x + h.V_real, 0) / Math.max(1, w5.length);     // vitesse variateur (supposée disponible)
  const speedDev = vd > 0.2 ? (vm - vd) / vd * 100 : 0;
  const loadKg = Math.max(1, s.Q_calibrated * p.ctrlLw);
  const errRate = driftRate / loadKg * 100;                                     // % d'erreur de débit ajoutés par minute
  return { driftRate, imb, noise, speedDev, errRate, enough: w60.length > 100 };
}

const ins = (o) => {
  const al = o.alarm ? causesOf('a:' + o.alarm) : { faults: o.faults || [], actions: [] };
  const faults = o.faults || al.faults;
  const actions = o.actions || al.actions;
  return { ...o, causes: faults.map(id => NODE[id]?.label || id), actions: actions.map(id => NODE[id]?.label || id) };
};

export function insights(P) {
  const sim = P.cv1, s = sim.s, A = sim.alarms, I = indicators(P), out = [];
  if (A.SPEED_LOSS) out.push(ins({ id: 'spd', sev: 'crit', alarm: 'SPEED_LOSS', title: 'Signal vitesse SE-101 perdu', tags: ['SE-101', 'WIQ-101'], ev: `f = ${f(s.freq, 0)} Hz alors que M-101 tourne à ${f(s.V_real, 2)} m/s. Débit calculé : ${f(s.D_calculated, 1)} t/h${P.cv1.p.ctrlFallback ? ' (vitesse de secours active)' : ' : la totalisation est interrompue'}.` }));
  else if (Math.abs(I.speedDev) > 1.5) out.push(ins({ id: 'spdc', sev: 'warn', title: 'Incohérence vitesse SE-101 / M-101', tags: ['SE-101', 'M-101'], ev: `Écart moyen sur 5 s : ${f(I.speedDev, 2)} % entre vitesse mesurée et vitesse variateur.`, faults: ['f:slip', 'f:pulses'], actions: ['m:wheel'] }));
  if (A.LC_DEAD) out.push(ins({ id: 'dead', sev: 'crit', alarm: 'LC_DEAD', title: 'Signal de cellule nul', tags: ['WE-101B', 'JB-101', 'WIQ-101'], ev: `u_A = ${f(s.mv1, 3)} mV, u_B = ${f(s.mv2, 3)} mV. La charge calculée chute à ${f(s.Q_calibrated, 2)} kg/m.` }));
  if (A.LC_RANGE) out.push(ins({ id: 'rng', sev: 'crit', alarm: 'LC_RANGE', title: 'Cellule hors plage', tags: ['WE-101A', 'WE-101B'], ev: `Signal au-delà de la pleine échelle (${f(s.fs, 0)} mV).`, faults: ['f:drift', 'f:buildup'], actions: ['m:cell', 'm:zero'] }));
  if (!A.LC_DEAD && Math.abs(I.imb) > 3) out.push(ins({ id: 'imb', sev: Math.abs(I.imb) > 15 ? 'crit' : 'warn', alarm: 'LC_IMBALANCE', title: 'Déséquilibre WE-101A / WE-101B', tags: ['WE-101A', 'WE-101B', 'BS-101'], ev: `Répartition nette gauche/droite : ${f(I.imb, 1)} % (référence de mise en service supposée 0 %).` }));
  if (I.enough && Math.abs(I.driftRate) > 0.15) out.push(ins({ id: 'drift', sev: 'warn', title: 'Dérive du zéro suspectée', tags: ['WE-101A', 'WIQ-101'], ev: `L’écart net entre cellules évolue de ${f(I.driftRate, 2)} kg/min sur 60 s, sans variation de charge correspondante, soit environ ${f(Math.abs(I.errRate), 2)} % d’erreur de débit supplémentaire par minute (projection linéaire).`, faults: ['f:drift', 'f:buildup'], actions: ['m:zero', 'm:clean'] }));
  if (A.ZERO_DEV) out.push(ins({ id: 'zero', sev: 'warn', alarm: 'ZERO_DEV', title: 'Écart de zéro à vide', tags: ['BS-101', 'WIQ-101'], ev: `Bande vide mais Q = ${f(s.Q_calibrated, 2)} kg/m. Un réglage du zéro est recommandé.` }));
  if (I.noise > 2) out.push(ins({ id: 'noise', sev: 'warn', title: 'Signal de charge bruité', tags: ['BS-101', 'WE-101A', 'WE-101B'], ev: `Bruit haute fréquence ≈ ${f(I.noise, 1)} % de la charge. Le filtre τ = ${f(P.cv1.p.ctrlTau, 1)} s l’atténue au prix d’un retard.`, faults: ['f:vib', 'f:noise'], actions: ['m:cell'] }));
  if (A.FLOW_HIGH) out.push(ins({ id: 'high', sev: 'warn', alarm: 'FLOW_HIGH', title: 'Débit au-dessus du seuil haut', tags: ['WIQ-101', 'HO-101'], ev: `D = ${f(s.D_calculated, 1)} t/h > ${f(P.cv1.p.ctrlDmax, 0)} t/h.`, faults: [], actions: [] }));
  if (P.interlock) out.push(ins({ id: 'lock', sev: 'info', title: 'Verrouillage séquentiel actif', tags: ['MCC-100', 'CV-102', 'CV-101'], ev: 'CV-102 est arrêté : CV-101 n’est pas autorisé à démarrer (logique de séquence hypothétique).', faults: [], actions: [] }));
  if (s.zeroing) out.push(ins({ id: 'zeroing', sev: 'info', title: 'Réglage du zéro en cours', tags: ['WIQ-101'], ev: 'Moyenne de la charge sur un tour de bande. La bande doit être vide.', faults: [], actions: [] }));
  return { list: out, I };
}

export function health(list) {
  const h = {};
  for (const a of ASSETS) h[a.tag] = 100;
  for (const i of list) for (const t of i.tags) if (t in h) h[t] = Math.max(0, h[t] - (i.sev === 'crit' ? 45 : i.sev === 'warn' ? 18 : 0));
  return h;
}

const SEV = { crit: 'Critique', warn: 'Avertissement', info: 'Information' };
export const insightHTML = i => `<div class="ins ${i.sev}"><h4><span>${esc(i.title)}</span><span class="badge">${SEV[i.sev]}</span></h4>
  <div class="ev">${esc(i.ev)}</div>
  <div>${i.tags.map(t => tchip(t)).join('')}</div>
  ${i.causes.length || i.actions.length ? `<dl class="rc">${i.causes.length ? `<dt>Causes possibles</dt><dd>${i.causes.map(esc).join(' · ')}</dd>` : ''}${i.actions.length ? `<dt>Actions</dt><dd>${i.actions.map(esc).join(' · ')}</dd>` : ''}</dl>` : ''}
  <div class="conf">Règle heuristique · causes issues du graphe de connaissances, à confirmer sur site</div></div>`;

export function renderDiag(el, P, D, H, sel) {
  const { list, I } = D;
  const notes = (() => { try { return JSON.parse(localStorage.getItem('twin.notes') || '{}'); } catch { return {}; } })();
  const nList = Object.entries(notes).filter(([, v]) => v.trim());
  el.innerHTML = `<div class="diag"><div>
    <h3>Diagnostic en cours (${list.length})</h3>
    ${list.length ? list.map(insightHTML).join('') : '<div class="okmsg">Aucune anomalie détectée par les règles. Injectez une perturbation depuis « Commandes » pour observer la détection.</div>'}
    <h3 style="margin-top:14px">Journal des évènements</h3>
    <div class="log">${P.cv1.events.slice(0, 80).map(e => `<div class="${e.level}"><span>${fmtTime(e.t)}</span><span>${esc(e.msg)}</span></div>`).join('')}</div>
  </div><div>
    <h3>Indicateurs de tendance</h3>
    <div class="ind">
      <div><b>${f(I.driftRate, 2)}</b><span>Vitesse de dérive (kg/min)</span></div>
      <div><b>${f(I.errRate, 2)} %/min</b><span>Effet projeté sur le débit</span></div>
      <div><b>${f(I.imb, 1)} %</b><span>Déséquilibre cellules</span></div>
      <div><b>${f(I.noise, 1)} %</b><span>Bruit de charge</span></div>
      <div><b>${f(I.speedDev, 2)} %</b><span>Cohérence vitesse</span></div>
    </div>
    <h3>Santé des actifs</h3>
    ${Object.entries(H).sort((a, b) => a[1] - b[1]).map(([t, v]) => `<button class="hbar ${v < 80 ? 'w' : ''}" data-pick="${t}"><span class="t">${t}</span><span class="b"><i style="width:${v}%"></i></span><span class="s">${v}</span></button>`).join('')}
    <h3 style="margin-top:14px">Notes de maintenance</h3>
    ${nList.length ? nList.map(([t, v]) => `<div class="rel">${tchip(t)}<span>${esc(v)}</span></div>`).join('') : '<p class="muted small">Aucune note. Ajoutez-en depuis la fiche d’un équipement.</p>'}
    <p class="note-pm">Préfiguration : ces règles et indicateurs sont la base d’une maintenance prédictive (modèles de dérive, scores de santé appris sur l’historique) et d’une analyse de causes guidée par le graphe.</p>
  </div></div>`;
}
