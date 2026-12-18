// Interface Web du PoC : boucle temps réel, tableau de bord, tendances, commandes.
import { Simulator, SCENARIOS, PROFILES, DT } from './sim.js';
import { PARAM_DEFS, defaultParams, defaultInputs } from './params.js';
import { COMPONENTS } from './components.js';

const $ = id => document.getElementById(id);
const f = (v, d = 1) => ((Number.isFinite(v) && Math.abs(v) >= 0.5 * 10 ** -d) ? v : 0).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// couleur CSS résolue (light-dark() inclus) pour le canvas
const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
const css = n => { probe.style.color = `var(${n})`; return getComputedStyle(probe).color; };

// ---------------------------------------------------------------- état
const saved = window.claude?.hot?.data || {};
const sim = new Simulator({ ...defaultParams(), ...(saved.p || {}) }, { ...defaultInputs(), ...(saved.u || {}) });
let running = true, speed = 1, win = 60, scenario = null, scene = null;
window.claude?.hot?.snapshot?.(() => ({ p: sim.p, u: sim.u }));

// ---------------------------------------------------------------- KPI
const KPIS = [
  { id: 'D', cls: 'main', k: 'Débit calculé (contrôleur)', unit: 't/h', d: 1, v: s => s.D_calculated, r: s => `théorique ${f(s.D_theo, 1)} t/h · écart <span class="e ${s.errDrel >= 0 ? 'pos' : 'neg'}">${s.errDrel >= 0 ? '+' : ''}${f(s.errDrel, 2)} %</span>` },
  { id: 'Q', k: 'Charge linéique', unit: 'kg/m', d: 2, v: s => s.Q_calibrated, r: s => `réelle ${f(s.Q_real, 2)} kg/m` },
  { id: 'V', k: 'Vitesse de bande', unit: 'm/s', d: 3, v: s => s.V_measured, r: s => `réelle ${f(s.V_real, 3)} m/s` },
  { id: 'M', k: 'Totalisateur', unit: 't', d: 3, v: s => s.M_totalized, r: s => `théorique ${f(s.M_theo, 3)} t` },
  { id: 'E', k: 'Écart de totalisation', unit: 'kg', d: 1, v: s => s.errM * 1000, r: s => `${s.errMrel >= 0 ? '+' : ''}${f(s.errMrel, 2)} % de la masse théorique` },
];
$('kpis').innerHTML = KPIS.map(k => `<div class="kpi ${k.cls || ''}"><div class="k">${k.k}</div><div class="v"><span id="kv-${k.id}">–</span><small>${k.unit}</small></div><div class="r" id="kr-${k.id}"></div></div>`).join('');

// ---------------------------------------------------------------- commandes
$('profile').innerHTML = Object.entries(PROFILES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
const PERT = [
  { key: 'vibAmp', label: 'Vibrations sur le pont (amplitude)', min: 0, max: 400, step: 5, unit: 'N', d: 0 },
  { key: 'vibFreq', label: 'Fréquence des vibrations', min: 1, max: 24, step: 0.5, unit: 'Hz', d: 1, neutral: true },
  { key: 'cellNoise', label: 'Bruit des cellules (écart-type)', min: 0, max: 0.5, step: 0.01, unit: '% PE', d: 2 },
  { key: 'zeroDrift', label: 'Dérive du zéro (LC1)', min: -2, max: 2, step: 0.05, unit: 'kg/min', d: 2 },
  { key: 'cell1Gain', label: 'Erreur de gain LC1', min: -10, max: 10, step: 0.1, unit: '%', d: 1 },
  { key: 'cell2Gain', label: 'Erreur de gain LC2', min: -10, max: 10, step: 0.1, unit: '%', d: 1 },
  { key: 'buildup', label: 'Encrassement du pont peseur', min: 0, max: 40, step: 0.5, unit: 'kg', d: 1 },
  { key: 'misalign', label: 'Désalignement latéral de la bande', min: -0.2, max: 0.2, step: 0.01, unit: 'm', d: 2 },
  { key: 'slip', label: 'Glissement de la roue de mesure', min: 0, max: 10, step: 0.1, unit: '%', d: 1 },
  { key: 'missPulses', label: 'Impulsions perdues', min: 0, max: 50, step: 1, unit: '%', d: 0 },
  { key: 'cell2Fault', label: 'Cellule LC2 hors service', bool: true },
  { key: 'speedLoss', label: 'Perte du signal vitesse', bool: true },
];
$('pertList').innerHTML = PERT.map(p => p.bool
  ? `<label class="pchk" id="pw-${p.key}"><input type="checkbox" id="pi-${p.key}"> ${p.label}</label>`
  : `<div class="slider" id="pw-${p.key}"><label for="pi-${p.key}">${p.label}</label><input type="range" id="pi-${p.key}" min="${p.min}" max="${p.max}" step="${p.step}"><output id="po-${p.key}"></output></div>`).join('');
for (const p of PERT) {
  $('pi-' + p.key).addEventListener('input', e => { sim.setInputs({ [p.key]: p.bool ? e.target.checked : +e.target.value }); syncControls(); });
}
$('btnClearPert').addEventListener('click', e => {
  e.preventDefault();
  const d = defaultInputs(), patch = {};
  for (const p of PERT) patch[p.key] = d[p.key];
  sim.setInputs(patch); syncControls();
});
$('vSet').addEventListener('input', e => { sim.setInputs({ vSet: +e.target.value }); syncControls(); });
$('qSet').addEventListener('input', e => { sim.setInputs({ qSet: +e.target.value }); syncControls(); });
$('profile').addEventListener('change', e => sim.setInputs({ profile: e.target.value }));
$('btnBelt').addEventListener('click', () => { sim.setInputs({ running: !sim.u.running }); syncControls(); });
$('btnZero').addEventListener('click', () => sim.startZero());
$('btnTot').addEventListener('click', () => sim.resetTotal());

let lastU = '';
function syncControls() {
  const u = sim.u;
  lastU = JSON.stringify(u);
  $('vSet').max = sim.p.vMax;
  $('vSet').value = u.vSet; $('vSetOut').textContent = f(u.vSet, 2) + ' m/s';
  $('qSet').value = u.qSet; $('qSetOut').textContent = f(u.qSet, 1) + ' kg/m';
  $('profile').value = u.profile;
  const b = $('btnBelt');
  b.classList.toggle('on', u.running); b.setAttribute('aria-pressed', u.running);
  b.textContent = u.running ? 'Convoyeur en marche' : 'Convoyeur arrêté';
  const d = defaultInputs();
  for (const p of PERT) {
    const el = $('pi-' + p.key), active = !p.neutral && u[p.key] !== d[p.key];
    if (p.bool) el.checked = !!u[p.key]; else { el.value = u[p.key]; $('po-' + p.key).textContent = f(u[p.key], p.d) + ' ' + p.unit; }
    $('pw-' + p.key).classList.toggle('active', active);
  }
}

// ---------------------------------------------------------------- barre d'exécution
$('btnRun').addEventListener('click', () => {
  running = !running;
  $('btnRun').textContent = running ? 'Pause' : 'Reprendre';
  $('btnRun').setAttribute('aria-pressed', running);
});
$('btnReset').addEventListener('click', () => {
  if (scenario) sim.loadScenario(scenario); else { sim.reset(); startFilled(); }
  syncControls();
});
document.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => {
  speed = +b.dataset.speed;
  document.querySelectorAll('[data-speed]').forEach(x => x.classList.toggle('on', x === b));
}));

// ---------------------------------------------------------------- onglets
function showTab(name) {
  document.querySelectorAll('.tabbar button').forEach(b => { const on = b.dataset.tab === name; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + name));
  try { localStorage.setItem('tsp3tab', name); } catch { }
  drawCharts();
}
document.querySelectorAll('.tabbar button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
try { const t = localStorage.getItem('tsp3tab'); if (t && $('tab-' + t)) showTab(t); } catch { }

// ---------------------------------------------------------------- tendances
const CHARTS = [
  { t: 'Débit (t/h)', s: [['D_theo', 'Théorique (Q réel × V réelle)', '--phys', 1], ['D_calculated', 'Calculé par le contrôleur', '--meas']] },
  { t: 'Charge linéique (kg/m)', s: [['Q_real', 'Réelle sur le pont', '--phys', 1], ['Q_raw', 'Brute (non filtrée)', '--raw'], ['Q_calibrated', 'Filtrée et étalonnée', '--meas']] },
  { t: 'Vitesse de bande (m/s)', s: [['V_real', 'Réelle', '--phys', 1], ['V_measured', 'Mesurée (impulsions)', '--meas']] },
  { t: 'Totalisation (t)', s: [['M_theo', 'Théorique', '--phys', 1], ['M_totalized', 'Totalisateur', '--meas']] },
  { t: 'Écarts mesuré − théorique (%)', s: [['errDrel', 'Débit', '--meas'], ['errMrel', 'Totalisation', '--acc']], zero: true },
  { t: 'Signaux des cellules (mV)', s: [['mv1', 'LC1 gauche', '--acc'], ['mv2', 'LC2 droite', '--meas']] },
];
$('charts').innerHTML = CHARTS.map((c, i) => `<div class="chart"><h3>${c.t}</h3><div class="leg" id="leg${i}"></div><canvas id="cv${i}"></canvas></div>`).join('');
let hover = null;
CHARTS.forEach((c, i) => {
  const cv = $('cv' + i);
  cv.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(); hover = (e.clientX - b.left) / b.width; drawCharts(); });
  cv.addEventListener('pointerleave', () => { hover = null; drawCharts(); });
});
document.querySelectorAll('[data-win]').forEach(b => b.addEventListener('click', () => {
  win = +b.dataset.win;
  document.querySelectorAll('[data-win]').forEach(x => x.classList.toggle('on', x === b));
  drawCharts();
}));
const chartsRO = new ResizeObserver(() => drawCharts());
chartsRO.observe($('charts'));

function drawCharts() {
  if (!$('tab-trends').classList.contains('on')) return;
  const H = sim.hist;
  const tEnd = Math.max(win, sim.t), tStart = tEnd - win;
  let i0 = H.findIndex(h => h.t >= tStart); if (i0 < 0) i0 = H.length;
  const data = H.slice(Math.max(0, i0 - 1));
  const ink = css('--muted'), grid = css('--line');
  const hoverT = hover === null ? null : tStart + hover * win;
  let hi = data.length - 1;
  if (hoverT !== null) { hi = data.findIndex(h => h.t >= hoverT); if (hi < 0) hi = data.length - 1; }
  CHARTS.forEach((c, ci) => {
    const cv = $('cv' + ci), dpr = Math.min(2, devicePixelRatio || 1);
    const W = cv.clientWidth, Hh = cv.clientHeight;
    if (!W) return;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, Hh);
    let lo = Infinity, hi2 = -Infinity;
    for (const h of data) for (const [k] of c.s) { const v = h[k]; if (v < lo) lo = v; if (v > hi2) hi2 = v; }
    if (!Number.isFinite(lo)) { lo = 0; hi2 = 1; }
    if (c.zero || lo > 0) lo = Math.min(lo, 0);
    if (hi2 - lo < 1e-6) { hi2 += 0.5; lo -= 0.5; }
    const pad = (hi2 - lo) * 0.08; lo -= c.zero || lo < 0 ? pad : 0; hi2 += pad;
    if (lo < 0 && !c.zero && data.every(h => c.s.every(([k]) => h[k] >= 0))) lo = 0;
    const L = 46, R = 8, T = 6, B = 20, pw = W - L - R, ph = Hh - T - B;
    const X = t => L + (t - tStart) / win * pw, Y = v => T + (1 - (v - lo) / (hi2 - lo)) * ph;
    g.font = '12px Barlow, sans-serif'; g.fillStyle = ink; g.strokeStyle = grid; g.lineWidth = 1;
    // grille et graduations
    const step = niceStep((hi2 - lo) / 4);
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let v = Math.ceil(lo / step) * step; v <= hi2; v += step) {
      const y = Math.round(Y(v)) + 0.5;
      g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke();
      g.fillText(fmtTick(v, step), L - 6, y);
    }
    g.textAlign = 'center'; g.textBaseline = 'top';
    const ts = niceStep(win / 6);
    for (let t = Math.ceil(tStart / ts) * ts; t <= tEnd; t += ts) g.fillText(fmtTime(t), X(t), Hh - B + 4);
    // séries
    g.save(); g.beginPath(); g.rect(L, T, pw, ph); g.clip();
    for (const [k, , col, dash] of c.s) {
      g.strokeStyle = css(col); g.lineWidth = dash ? 1.6 : 2; g.setLineDash(dash ? [6, 4] : []);
      g.beginPath();
      data.forEach((h, j) => { const x = X(h.t), y = Y(h[k]); j ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.stroke();
    }
    g.setLineDash([]);
    if (hoverT !== null && data[hi]) { g.strokeStyle = ink; g.lineWidth = 1; g.beginPath(); g.moveTo(X(data[hi].t), T); g.lineTo(X(data[hi].t), T + ph); g.stroke(); }
    g.restore();
    const cur = data[hi];
    $('leg' + ci).innerHTML = (cur ? `<span>t = ${fmtTime(cur.t)}</span>` : '') + c.s.map(([k, lab, col, dash]) =>
      `<span><i class="${dash ? 'dash' : ''}" style="background:var(${col});color:var(${col})"></i>${lab}${cur ? ' : <b>' + f(cur[k], Math.abs(cur[k]) >= 100 ? 1 : 3) + '</b>' : ''}</span>`).join('');
  });
}
function niceStep(x) { const p = 10 ** Math.floor(Math.log10(x || 1)), n = x / p; return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p; }
function fmtTick(v, step) { return f(v, step >= 1 ? 0 : step >= 0.1 ? 1 : 2); }
function fmtTime(t) { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.round(t % 60); return m ? `${m} min ${String(s).padStart(2, '0')}` : `${s} s`; }

$('btnCsv').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(sim.csv()); $('csvMsg').textContent = `${sim.hist.length} lignes copiées (séparateur ;)`; }
  catch { $('csvMsg').textContent = 'Copie refusée par le navigateur'; }
});

// ---------------------------------------------------------------- chaîne de mesure
const CHAIN = [
  ['phys', 'Matière sur le pont', 'Q = Fm / (g·Lw)', s => [`${f(s.Q_real, 2)} kg/m`, 'ph'], s => `Fm = ${f(s.Fm, 0)} N`],
  ['phys', 'Efforts sur le pont', 'tare + encrassement + matière + vibrations', s => [`${f(s.Ftot / 1000, 3)} kN`, 'ph'], s => `tare réelle ${f(s.tareTrue, 1)} kg`],
  ['phys', 'Répartition gauche / droite', 'selon l’excentrement de la bande', s => [`${f(s.F1, 0)} / ${f(s.F2, 0)} N`, 'ph'], s => `part LC1 ${f(s.shareL * 100, 1)} %`],
  ['inst', 'Cellule LC1', 'mV = m / cap × S × Uexc', s => [`${f(s.mv1, 3)} mV`, 'me'], s => `PE ${f(s.fs, 0)} mV`],
  ['inst', 'Cellule LC2', 'mV = m / cap × S × Uexc', s => [`${f(s.mv2, 3)} mV`, 'me'], s => `PE ${f(s.fs, 0)} mV`],
  ['inst', 'Capteur de vitesse', 'f = V / (π·d) × imp/tr', s => [`${f(s.freq, 0)} Hz`, 'me'], s => `V réelle ${f(s.V_real, 3)} m/s`],
  ['ctrl', 'Mise à l’échelle', 'm brut = Σ mV / PE × cap', s => [`${f(s.gross, 2)} kg`, 'me'], () => 'brut, tare incluse'],
  ['ctrl', 'Compensation du zéro', 'm net = m brut − tare mémorisée', s => [`${f(s.gross - s.zeroCal, 2)} kg`, 'me'], s => `tare mémorisée ${f(s.zeroCal, 2)} kg${s.zeroing ? ' · zéro en cours' : ''}`],
  ['ctrl', 'Charge brute', 'Q_raw = m net / Lw configurée', s => [`${f(s.Q_raw, 2)} kg/m`, 'me'], () => `Lw config. ${f(sim.p.ctrlLw, 2)} m · physique ${f(sim.LwPhys(), 2)} m`],
  ['ctrl', 'Filtrage', '1er ordre, τ configurable', s => [`${f(s.Q_filtered, 2)} kg/m`, 'me'], () => `τ = ${f(sim.p.ctrlTau, 1)} s`],
  ['ctrl', 'Étalonnage', 'Q_cal = Q_filt × span', s => [`${f(s.Q_calibrated, 2)} kg/m`, 'me'], () => `span ${f(sim.p.ctrlSpan, 3)}`],
  ['ctrl', 'Vitesse mesurée', 'V = f / imp/tr × π·d', s => [`${f(s.V_measured, 3)} m/s`, 'me'], s => `V utilisée ${f(s.V_used, 3)} m/s`],
  ['ctrl', 'Débit', 'D = 3,6 × Q × V', s => [`${f(s.D_calculated, 1)} t/h`, 'me'], s => `théorique ${f(s.D_theo, 1)} t/h`],
  ['ctrl', 'Totalisateur', 'M += D / 3600 × Δt', s => [`${f(s.M_totalized, 3)} t`, 'me'], s => `théorique ${f(s.M_theo, 3)} t`],
];
$('chain').insertAdjacentHTML('beforebegin', `<div class="chainleg"><span style="--c:var(--phys)">Modèle physique</span><span style="--c:var(--acc)">Instruments</span><span style="--c:var(--meas)">Contrôleur (modèle fonctionnel)</span></div>`);
$('chain').innerHTML = CHAIN.map((c, i) => `<div class="st grp-${c[0]}"><h4>${i + 1}. ${c[1]}</h4><div class="eq">${c[2]}</div><div class="val" id="cv-${i}"></div><div class="eq" id="cx-${i}"></div></div>`).join('');

// ---------------------------------------------------------------- scénarios
$('scenList').innerHTML = SCENARIOS.map((s, i) => `<div class="sc" id="sc-${i}"><b>${s.id}</b><h3>${esc(s.name)}</h3><p>${esc(s.goal)}${s.desc ? '. ' + esc(s.desc) : ''}</p>${s.events ? `<p>${s.events.map(e => `t = ${e.t} s : ${esc(e.note || Object.entries(e.inputs).map(([k, v]) => k + ' = ' + v).join(', '))}`).join('<br>')}</p>` : ''}<button class="btn sm" data-sc="${i}">Lancer</button></div>`).join('');
document.querySelectorAll('[data-sc]').forEach(b => b.addEventListener('click', () => {
  scenario = SCENARIOS[+b.dataset.sc];
  sim.loadScenario(scenario);
  document.querySelectorAll('.sc').forEach((el, i) => el.classList.toggle('on', i === +b.dataset.sc));
  syncControls(); running = true; $('btnRun').textContent = 'Pause';
}));

// ---------------------------------------------------------------- hypothèses
const GEOM = ['convLength', 'beltWidth', 'idlerSpacing', 'bridgePos', 'feedPos', 'nWeighIdlers', 'wheelDiam'];
function renderHyp() {
  let g = '', rows = '';
  const d = defaultParams();
  for (const p of PARAM_DEFS) {
    if (p.group !== g) { g = p.group; rows += `<tr class="g"><td colspan="5">${esc(g)}</td></tr>`; }
    rows += `<tr><td>${esc(p.label)}</td><td><input type="number" id="hp-${p.key}" data-k="${p.key}" min="${p.min}" max="${p.max}" step="${p.step}" value="${sim.p[p.key]}" class="${sim.p[p.key] !== d[p.key] ? 'chg' : ''}" aria-label="${esc(p.label)}"></td><td>${esc(p.unit)}</td><td><span class="tag ${p.status === 'C' ? 'c' : ''}">${p.status === 'C' ? 'Confirmé' : 'Hypothèse'}</span></td><td class="note">${esc(p.note)}</td></tr>`;
  }
  $('hypTable').innerHTML = `<div class="scroll"><table class="hyp"><thead><tr><th>Paramètre</th><th>Valeur</th><th>Unité</th><th>Statut</th><th class="note">Remarque</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  $('hypTable').querySelectorAll('input').forEach(inp => inp.addEventListener('change', () => {
    const def = PARAM_DEFS.find(p => p.key === inp.dataset.k);
    let v = +inp.value;
    if (!Number.isFinite(v)) v = def.value;
    v = Math.min(def.max, Math.max(def.min, v));
    const patch = { [def.key]: v };
    const next = { ...sim.p, ...patch };
    if (next.bridgePos + next.nWeighIdlers * next.idlerSpacing + 3 > next.convLength || next.bridgePos - next.nWeighIdlers * next.idlerSpacing < next.feedPos + 1) {
      $('paramMsg').textContent = 'Géométrie incohérente : le pont doit être en aval du chargement et à au moins 3 m de la tête.';
      inp.value = sim.p[def.key]; return;
    }
    sim.setParams(patch);
    $('paramMsg').textContent = `${def.label} = ${v} ${def.unit}`;
    inp.value = v; inp.classList.toggle('chg', v !== def.value);
    if (GEOM.includes(def.key)) scene?.build(sim.p);
    syncControls();
  }));
}
renderHyp();
$('btnAlignLw').addEventListener('click', () => {
  const lw = +sim.LwPhys().toFixed(3);
  sim.setParams({ ctrlLw: lw }); renderHyp();
  $('paramMsg').textContent = `Lw configurée = ${lw} m (n × entraxe)`;
});
$('btnDefaults').addEventListener('click', () => {
  sim.p = defaultParams(); sim.reset(); startFilled(); renderHyp(); scene?.build(sim.p); syncControls();
  $('paramMsg').textContent = 'Valeurs par défaut restaurées';
});
$('btnCopyParams').addEventListener('click', async () => {
  const out = { model: 'OCP TSP3 belt weigher digital twin PoC', version: '0.1.0', date: new Date().toLocaleString('fr-FR'), status: 'hypothèses de simulation, non confirmées', params: sim.p, inputs: sim.u };
  try { await navigator.clipboard.writeText(JSON.stringify(out, null, 2)); $('paramMsg').textContent = 'Paramètres copiés'; }
  catch { $('paramMsg').textContent = 'Copie refusée par le navigateur'; }
});

// ---------------------------------------------------------------- fiche composant
const INFO = {
  frame: s => [], tail: s => [['V réelle', f(s.V_real, 3) + ' m/s']],
  belt: s => [['V réelle', f(s.V_real, 3) + ' m/s'], ['Masse linéique', f(sim.p.beltMass, 0) + ' kg/m'], ['Désalignement', f(sim.u.misalign, 2) + ' m']],
  head: s => [['Consigne', f(sim.u.vSet, 2) + ' m/s'], ['V réelle', f(s.V_real, 3) + ' m/s'], ['État', sim.u.running ? 'Marche' : 'Arrêt']],
  idlers: s => [['Entraxe', f(sim.p.idlerSpacing, 2) + ' m']], ret: s => [],
  bridge: s => [['Rouleaux peseurs', sim.p.nWeighIdlers], ['Lw physique', f(sim.LwPhys(), 2) + ' m'], ['Charge matière', f(s.Fm / 9.81, 1) + ' kg'], ['Q réelle', f(s.Q_real, 2) + ' kg/m'], ['Tare réelle', f(s.tareTrue, 1) + ' kg']],
  lc1: s => [['Effort', f(s.F1, 0) + ' N'], ['Signal', f(s.mv1, 3) + ' mV'], ['Mise à l’échelle', f(s.kg1, 2) + ' kg'], ['Taux de charge', f(s.mv1 / s.fs * 100, 1) + ' %'], ['Gain', f(sim.u.cell1Gain, 1) + ' %']],
  lc2: s => [['Effort', f(s.F2, 0) + ' N'], ['Signal', f(s.mv2, 3) + ' mV'], ['Mise à l’échelle', f(s.kg2, 2) + ' kg'], ['Taux de charge', f(s.mv2 / s.fs * 100, 1) + ' %'], ['État', sim.u.cell2Fault ? 'Hors service' : 'OK']],
  speed: s => [['Fréquence', f(s.freq, 0) + ' Hz'], ['V mesurée', f(s.V_measured, 3) + ' m/s'], ['V réelle', f(s.V_real, 3) + ' m/s'], ['Impulsions/tour', sim.p.ppr], ['État', sim.u.speedLoss ? 'Signal perdu' : 'OK']],
  ctrl: s => [['Débit', f(s.D_calculated, 1) + ' t/h'], ['Q étalonnée', f(s.Q_calibrated, 2) + ' kg/m'], ['V utilisée', f(s.V_used, 3) + ' m/s'], ['Totalisateur', f(s.M_totalized, 3) + ' t'], ['Alarmes', Object.keys(sim.alarms).length]],
  feed: s => [['Profil', PROFILES[sim.u.profile]], ['Charge déposée', f(s.qFeed, 1) + ' kg/m']],
  material: s => [['Q au pont', f(s.Q_real, 2) + ' kg/m'], ['Masse déchargée', f(s.M_delivered, 3) + ' t']],
};
let selected = null;
function onSelect(cid) {
  selected = cid;
  $('infocard').hidden = !cid;
  if (!cid) return;
  $('infoName').textContent = COMPONENTS[cid].name;
  $('infoText').textContent = COMPONENTS[cid].text;
  updateInfo();
}
function updateInfo() {
  if (!selected) return;
  $('infoVals').innerHTML = (INFO[selected]?.(sim.s) || []).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
}
$('infoClose').addEventListener('click', () => scene ? scene.select(null) : onSelect(null));

// ---------------------------------------------------------------- mise à jour du tableau de bord
let lastLogKey = '';
function updateDash() {
  const s = sim.s;
  $('clock').textContent = 't = ' + fmtTime(s.t);
  for (const k of KPIS) { $('kv-' + k.id).textContent = f(k.v(s), k.d); $('kr-' + k.id).innerHTML = k.r(s); }
  const al = Object.values(sim.alarms), act = al.filter(a => a.level === 'alarm');
  const bar = $('alarmbar');
  bar.classList.toggle('on', act.length > 0);
  bar.textContent = act.length ? `${act.length} alarme${act.length > 1 ? 's' : ''} : ${act.map(a => a.text).join(' · ')}` : (al.length ? al.map(a => a.text).join(' · ') : 'Aucune alarme active') + (s.zeroing ? ' · zéro en cours' : '');
  if ($('tab-instr').classList.contains('on')) CHAIN.forEach((c, i) => { const [v, cl] = c[3](s); const el = $('cv-' + i); el.textContent = v; el.className = 'val ' + cl; $('cx-' + i).textContent = c[4](s); });
  if ($('tab-diag').classList.contains('on')) {
    $('alarmList').innerHTML = al.length ? al.map(a => `<div class="al ${a.level}"><b>${esc(a.code)}</b><span>${esc(a.text)}</span><span class="muted">depuis ${fmtTime(a.since)}</span></div>`).join('') : '<p class="muted">Aucune alarme active.</p>';
    const key = sim.events.length + ':' + (sim.events[0]?.t ?? 0);
    if (key !== lastLogKey) { lastLogKey = key; $('log').innerHTML = sim.events.map(e => `<div class="${e.level}"><span>${fmtTime(e.t)}</span><span>${esc(e.msg)}</span></div>`).join(''); }
  }
  if (JSON.stringify(sim.u) !== lastU) syncControls();
  updateInfo();
}

// ---------------------------------------------------------------- boucle
let acc = 0, tPrev = performance.now(), uiT = 0, chT = 0;
function frame(now) {
  const real = Math.min(0.1, (now - tPrev) / 1000); tPrev = now;
  if (running) {
    acc += real * speed;
    let n = 0;
    while (acc >= DT && n < 3000) { sim.step(DT); acc -= DT; n++; }
  }
  scene?.update(sim);
  uiT += real; chT += real;
  if (uiT > 0.1) { uiT = 0; updateDash(); }
  if (chT > 0.25) { chT = 0; drawCharts(); }
  requestAnimationFrame(frame);
}
// démarrage en régime établi : bande déjà chargée selon la consigne
function startFilled() { if (sim.u.running && sim.u.profile !== 'empty') { sim.preload(sim.u.qSet); sim.log('info', 'Bande pré-chargée à ' + sim.u.qSet + ' kg/m (régime établi)'); } }
startFilled();
syncControls();
updateDash();
requestAnimationFrame(frame);

// la 3D se charge en dernier (bibliothèque externe) : le tableau de bord fonctionne sans elle
import('./scene3d.js').then(({ Scene3D }) => {
  scene = new Scene3D($('view3d'), onSelect);
  scene.build(sim.p);
  $('loading3d').remove();
  document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => scene.view(b.dataset.view)));
  $('chkLabels').addEventListener('change', e => scene.setLabels(e.target.checked));
  window.__twin = { sim, scene };
}).catch(err => { $('loading3d').textContent = 'Vue 3D indisponible : ' + err.message; });
window.__twin = { sim };
