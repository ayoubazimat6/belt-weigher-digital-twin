// Équations (cartes + mode focus), chaîne de mesure, rapport de poste, tiroir de commandes.
import { EQUATIONS } from '../data/equations.js';
import { PARAM_DEFS, defaultParams, defaultInputs } from '../params.js';
import { SCENARIOS, PROFILES } from '../sim.js';
import { $, f, esc, fmtTime, tchip, katexHTML } from './util.js';

// ---------------------------------------------------------------- équations
export function renderEqs(el, P, sel, all) {
  const list = all ? EQUATIONS : EQUATIONS.filter(e => e.tags.includes(sel));
  const shown = list.length ? list : EQUATIONS.slice(0, 3);
  el.innerHTML = `${all ? '<p class="lead">Fondements du modèle, reliés aux équipements et aux variables du simulateur. Cliquez une équation pour l’agrandir avec ses variables, hypothèses et valeurs courantes.</p>' : ''}
  <div class="eqs">${shown.map(e => `<button class="eq ${e.tags.includes(sel) ? 'rel' : ''}" data-eq="${e.id}"><h3>${esc(e.title)} <small>${esc(e.group)}</small></h3><div class="tex">${katexHTML(e.tex, true)}</div><div class="lv" id="eqlv-${e.id}">${katexHTML(e.live(P), true)}</div></button>`).join('')}</div>
  ${all ? hypTable(P) : ''}`;
}
export function updateEqLive(P) {
  for (const e of EQUATIONS) { const el = document.getElementById('eqlv-' + e.id); if (el) el.innerHTML = katexHTML(e.live(P), true); }
  const m = document.getElementById('eqFocusLive'); if (m) { const e = EQUATIONS.find(x => x.id === m.dataset.eq); m.innerHTML = katexHTML(e.live(P), true); }
  document.querySelectorAll('[data-eqv]').forEach(td => { const v = P.cv1.s[td.dataset.eqv]; td.textContent = f(v, Math.abs(v) >= 100 ? 1 : 3); });
}
export function openEq(id, P) {
  const e = EQUATIONS.find(x => x.id === id); if (!e) return;
  $('eqModalCard').innerHTML = `<button class="ib x" data-close aria-label="Fermer">×</button>
    <span class="badge">${esc(e.group)}</span><h2 style="margin-top:6px">${esc(e.title)}</h2>
    <div class="big">${katexHTML(e.tex, true)}</div>
    <div class="big lv" id="eqFocusLive" data-eq="${e.id}">${katexHTML(e.live(P), true)}</div>
    <table><thead><tr><th>Symbole</th><th>Grandeur</th><th>Unité</th><th style="text-align:right">Valeur simulée</th></tr></thead><tbody>
    ${e.vars.map(([sym, name, unit, key]) => `<tr><td>${katexHTML(sym)}</td><td>${esc(name)}</td><td class="mono">${esc(unit)}</td><td class="n" ${key ? `data-eqv="${key}"` : ''}>${key ? '' : '—'}</td></tr>`).join('')}</tbody></table>
    <div class="cols"><div class="box"><h4>Hypothèses</h4>${esc(e.assume)}</div><div class="box"><h4>Interprétation</h4>${esc(e.meaning)}</div><div class="box"><h4>Équipements liés</h4>${e.tags.map(t => tchip(t)).join('')}</div></div>`;
  $('eqModal').hidden = false;
  updateEqLive(P);
}

function hypTable(P) {
  const d = defaultParams(); let g = '', rows = '';
  for (const p of PARAM_DEFS) {
    if (p.group !== g) { g = p.group; rows += `<tr class="g"><td colspan="4">${esc(g)}</td></tr>`; }
    const v = P.cv1.p[p.key];
    rows += `<tr><td>${esc(p.label)}</td><td><input type="number" data-param="${p.key}" min="${p.min}" max="${p.max}" step="${p.step}" value="${v}" class="${v !== d[p.key] ? 'chg' : ''}" aria-label="${esc(p.label)}"></td><td class="mono">${esc(p.unit)}</td><td class="nt">${esc(p.note)}</td></tr>`;
  }
  return `<h3 style="margin:18px 0 6px;font-size:14px">Paramètres et hypothèses du modèle (CV-101)</h3>
    <p class="lead">Aucune caractéristique d’installation réelle n’est confirmée : toutes ces valeurs sont des hypothèses modifiables, à remplacer après relevé terrain. <button class="chipbtn" id="btnAlignLw">Aligner Lw contrôleur sur la géométrie</button> <span class="muted small" id="paramMsg"></span></p>
    <div class="scroll"><table class="hyp"><thead><tr><th>Paramètre</th><th>Valeur</th><th>Unité</th><th>Remarque</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

// ---------------------------------------------------------------- chaîne de mesure
const CHAIN = [
  ['phys', 'Matière sur le pont', 'BS-101', 'Q = Fm / (g·Lw)', s => `${f(s.Q_real, 2)} kg/m`],
  ['phys', 'Efforts sur le pont', 'BS-101', 'tare + encrassement + matière + vibrations', s => `${f(s.Ftot / 1000, 3)} kN`],
  ['phys', 'Répartition G / D', 'BS-101', 'selon l’excentrement de bande', s => `${f(s.F1, 0)} / ${f(s.F2, 0)} N`],
  ['inst', 'Cellule gauche', 'WE-101A', 'u = m / C × S × Uexc', s => `${f(s.mv1, 3)} mV`],
  ['inst', 'Cellule droite', 'WE-101B', 'u = m / C × S × Uexc', s => `${f(s.mv2, 3)} mV`],
  ['inst', 'Roue + impulsions', 'SE-101', 'f = V / (π·d) × N', s => `${f(s.freq, 0)} Hz`],
  ['ctrl', 'Mise à l’échelle', 'JB-101', 'm brut = Σ u / PE × C', s => `${f(s.gross, 2)} kg`],
  ['ctrl', 'Compensation du zéro', 'WIQ-101', 'm net = m brut − m0', s => `${f(s.gross - s.zeroCal, 2)} kg`],
  ['ctrl', 'Charge brute', 'WIQ-101', 'Q_raw = m net / Lw', s => `${f(s.Q_raw, 2)} kg/m`],
  ['ctrl', 'Filtrage + span', 'WIQ-101', '1er ordre τ, × k_span', s => `${f(s.Q_calibrated, 2)} kg/m`],
  ['ctrl', 'Vitesse mesurée', 'WIQ-101', 'V = n / Tg × π·d / N', s => `${f(s.V_measured, 3)} m/s`],
  ['ctrl', 'Débit', 'WIQ-101', 'D = 3,6 × Q × V', s => `${f(s.D_calculated, 1)} t/h`],
  ['ctrl', 'Totalisateur', 'WIQ-101', 'M += D / 3600 × Δt', s => `${f(s.M_totalized, 3)} t`],
];
export function renderChain(el, sel) {
  el.innerHTML = `<p class="lead">Cheminement de la mesure, de la matière jusqu’au totalisateur de CV-101.</p>
  <div class="semleg"><span style="--c:var(--phys)">Grandeur physique (modèle)</span><span style="--c:var(--meas)">Signal mesuré</span><span style="--c:var(--calc)">Valeur calculée par le contrôleur</span></div>
  <div class="chain">${CHAIN.map((c, i) => `<div class="st g-${c[0]}"><h4><span>${i + 1}. ${esc(c[1])}</span>${tchip(c[2], c[2] === sel)}</h4><div class="eqt">${esc(c[3])}</div><div class="val" id="ch-${i}"></div></div>`).join('')}</div>
  <p class="muted small" style="margin-top:10px">Modèle fonctionnel externe du contrôleur : il reproduit les fonctions documentées, pas les algorithmes internes du firmware constructeur.</p>`;
}
export function updateChain(P) { CHAIN.forEach((c, i) => { const e = document.getElementById('ch-' + i); if (e) e.textContent = c[4](P.cv1.s); }); }

// ---------------------------------------------------------------- rapport
export function reportData(P) {
  const s = P.cv1.s, H = P.cv1.hist, dur = s.t;
  const flows = H.map(h => h.D_calculated);
  const avg = s.M_totalized / Math.max(1e-6, dur / 3600);
  const alarmTime = H.filter(h => h.al).length * 0.2;
  const nAl = P.cv1.events.filter(e => e.msg.startsWith('APPARITION')).length;
  return { dur, M: s.M_totalized, Mth: s.M_theo, dev: s.errMrel, avg, max: flows.length ? Math.max(...flows) : 0, alarmTime, nAl, M2: P.cv2.s.M_delivered };
}
export function renderReport(el, P) {
  const r = reportData(P);
  const txt = `RAPPORT DE SIMULATION · Belt Weigher Digital Twin (données simulées)
Durée simulée        : ${fmtTime(r.dur)}
Masse totalisée      : ${f(r.M, 3)} t  (WIQ-101)
Masse théorique      : ${f(r.Mth, 3)} t
Écart totalisation   : ${f(r.dev, 2)} %
Débit moyen          : ${f(r.avg, 1)} t/h
Débit max calculé    : ${f(r.max, 1)} t/h
Alarmes apparues     : ${r.nAl}
Temps en alarme      : ${fmtTime(r.alarmTime)}
Masse évacuée CV-102 : ${f(r.M2, 3)} t
Graine de simulation : ${P.cv1.p.seed}`;
  el.innerHTML = `<p class="lead">Synthèse depuis la dernière réinitialisation. Les exports se font par copie (le navigateur intégré bloque les téléchargements).</p>
  <div class="rep">
    <div><b>${f(r.M, 3)} t</b><span>Totalisé WIQ-101</span></div><div><b>${f(r.dev, 2)} %</b><span>Écart vs théorique</span></div>
    <div><b>${f(r.avg, 1)} t/h</b><span>Débit moyen</span></div><div><b>${r.nAl}</b><span>Alarmes apparues</span></div>
    <div><b>${fmtTime(r.alarmTime)}</b><span>Temps en alarme</span></div><div><b>${f(r.M2, 3)} t</b><span>Évacué par CV-102</span></div>
  </div>
  <div class="row2" style="max-width:520px"><button class="btn" id="btnCopyRep">Copier le rapport</button><button class="btn" id="btnCopyCsv">Copier les données (CSV)</button></div>
  <p class="muted small" id="repMsg"></p>
  <pre class="reptxt" id="repTxt">${esc(txt)}</pre>`;
  return txt;
}

// ---------------------------------------------------------------- tiroir de commandes
export const PERT = [
  { key: 'vibAmp', label: 'Vibrations sur BS-101', min: 0, max: 400, step: 5, unit: 'N', d: 0 },
  { key: 'cellNoise', label: 'Bruit électrique cellules', min: 0, max: 0.5, step: 0.01, unit: '% PE', d: 2 },
  { key: 'zeroDrift', label: 'Dérive du zéro WE-101A', min: -2, max: 2, step: 0.05, unit: 'kg/min', d: 2 },
  { key: 'cell1Gain', label: 'Erreur de gain WE-101A', min: -10, max: 10, step: 0.1, unit: '%', d: 1 },
  { key: 'cell2Gain', label: 'Erreur de gain WE-101B', min: -10, max: 10, step: 0.1, unit: '%', d: 1 },
  { key: 'buildup', label: 'Encrassement BS-101', min: 0, max: 40, step: 0.5, unit: 'kg', d: 1 },
  { key: 'misalign', label: 'Désalignement CV-101', min: -0.2, max: 0.2, step: 0.01, unit: 'm', d: 2 },
  { key: 'slip', label: 'Glissement roue SE-101', min: 0, max: 10, step: 0.1, unit: '%', d: 1 },
  { key: 'missPulses', label: 'Impulsions perdues SE-101', min: 0, max: 50, step: 1, unit: '%', d: 0 },
  { key: 'cell2Fault', label: 'Rupture WE-101B', bool: true },
  { key: 'speedLoss', label: 'Coupure signal SE-101', bool: true },
];
export function buildDrawer(el) {
  el.innerHTML = `<h3>Exploitation</h3>
    <div class="row2"><button class="btn" id="btnCV1"></button><button class="btn" id="btnCV2"></button></div>
    <div class="sl"><label for="vSet">Consigne vitesse CV-101</label><input type="range" id="vSet" min="0" max="3.5" step="0.05"><output id="vSetO"></output></div>
    <div class="sl"><label for="qSet">Charge au chargement HO-101</label><input type="range" id="qSet" min="0" max="60" step="0.5"><output id="qSetO"></output></div>
    <div class="sl"><label for="v2Set">Consigne vitesse CV-102</label><input type="range" id="v2Set" min="0.5" max="3.5" step="0.05"><output id="v2SetO"></output></div>
    <select id="profile" aria-label="Profil de charge">${Object.entries(PROFILES).filter(([k]) => k !== 'external').map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>
    <div class="row2"><button class="btn" id="btnZero">Zéro WIQ-101</button><button class="btn" id="btnTot">RAZ totalisateurs</button></div>
    <h3>Scénarios SIM-01 … SIM-12</h3>
    <div class="row2" style="grid-template-columns:1fr auto"><select id="scen">${SCENARIOS.map((s, i) => `<option value="${i}">${s.id} · ${esc(s.name)}</option>`).join('')}</select><button class="btn" id="btnScen">Lancer</button></div>
    <p class="muted small" id="scenDesc"></p>
    <h3 style="display:flex;justify-content:space-between;align-items:center">Perturbations et défauts <button class="chipbtn" id="btnClear">Tout effacer</button></h3>
    ${PERT.map(p => p.bool ? `<label class="ck" id="pw-${p.key}"><input type="checkbox" id="pi-${p.key}"> ${esc(p.label)}</label>`
    : `<div class="sl" id="pw-${p.key}"><label for="pi-${p.key}">${esc(p.label)}</label><input type="range" id="pi-${p.key}" min="${p.min}" max="${p.max}" step="${p.step}"><output id="po-${p.key}"></output></div>`).join('')}
    <h3>Simulation</h3>
    <div class="row2"><button class="btn" id="btnReset">Réinitialiser</button><button class="btn" id="btnDefaults">Paramètres par défaut</button></div>`;
}
export function syncDrawer(P) {
  const u = P.cv1.u, d = defaultInputs();
  const b1 = $('btnCV1'); if (!b1) return;
  b1.className = 'btn ' + (u.running ? 'run' : 'stop'); b1.textContent = 'CV-101 ' + (u.running ? 'en marche' : 'arrêté');
  const b2 = $('btnCV2'); b2.className = 'btn ' + (P.cv2.u.running ? 'run' : 'stop'); b2.textContent = 'CV-102 ' + (P.cv2.u.running ? 'en marche' : 'arrêté');
  $('vSet').value = u.vSet; $('vSetO').textContent = f(u.vSet, 2) + ' m/s';
  $('qSet').value = u.qSet; $('qSetO').textContent = f(u.qSet, 1) + ' kg/m';
  $('v2Set').value = P.cv2.u.vSet; $('v2SetO').textContent = f(P.cv2.u.vSet, 2) + ' m/s';
  $('profile').value = u.profile;
  for (const p of PERT) {
    const el = $('pi-' + p.key), act = u[p.key] !== d[p.key];
    if (p.bool) el.checked = !!u[p.key]; else { el.value = u[p.key]; $('po-' + p.key).textContent = f(u[p.key], p.d) + ' ' + p.unit; }
    $('pw-' + p.key).classList.toggle('act', act);
  }
  const sc = SCENARIOS[+$('scen').value]; $('scenDesc').textContent = sc ? `${sc.goal}${sc.desc ? '. ' + sc.desc : ''}` : '';
}
