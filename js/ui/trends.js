// Courbes de tendance (canvas), liées aux tags. Couleurs sémantiques :
// physique/théorique = gris clair pointillé, mesuré = cyan, calculé = bleu électrique.
import { $, f, esc, color, fmtTime, tchip } from './util.js';

export const CHARTS = [
  { id: 'flow', t: 'Débit massique (t/h)', tags: ['WIQ-101', 'CH-102', 'BS-101'], s: [['D_theo', 'Théorique', '--phys', 1], ['D_calculated', 'Calculé WIQ-101', '--calc'], ['chute', 'Transfert CH-102', '--sem']] },
  { id: 'speed', t: 'Vitesse de bande (m/s)', tags: ['SE-101', 'M-101', 'CV-101', 'CV-102', 'M-102', 'SE-102'], s: [['V_real', 'CV-101 réelle', '--phys', 1], ['V_measured', 'SE-101 mesurée', '--meas'], ['V2', 'CV-102', '--sem']] },
  { id: 'load', t: 'Charge linéique (kg/m)', tags: ['BS-101', 'HO-101', 'WIQ-101'], s: [['Q_real', 'Réelle sur le pont', '--phys', 1], ['Q_raw', 'Brute', '--meas'], ['Q_calibrated', 'Filtrée + étalonnée', '--calc']] },
  { id: 'cells', t: 'Sorties des cellules (mV)', tags: ['WE-101A', 'WE-101B', 'JB-101'], s: [['mv1', 'WE-101A', '--meas'], ['mv2', 'WE-101B', '--calc']] },
  { id: 'total', t: 'Masse totalisée (t)', tags: ['WIQ-101'], s: [['M_theo', 'Théorique', '--phys', 1], ['M_totalized', 'Totalisateur', '--calc']] },
  { id: 'err', t: 'Écarts mesuré − théorique (%)', tags: ['WIQ-101'], s: [['errDrel', 'Débit', '--calc'], ['errMrel', 'Totalisation', '--warn']], zero: true },
  { id: 'events', t: 'États d’alarme et défauts simulés', tags: ['WIQ-101', 'MCC-100'], timeline: true },
];
const ROWS = [['SPEED_LOSS', 'al'], ['LC_DEAD', 'al'], ['LC_IMBALANCE', 'al'], ['ZERO_DEV', 'al'], ['FLOW_HIGH', 'al'], ['drift', 'faults', 'Dérive zéro'], ['gain', 'faults', 'Gain cellule'], ['lcfail', 'faults', 'Rupture cellule'], ['vib', 'faults', 'Vibrations'], ['buildup', 'faults', 'Encrassement'], ['misalign', 'faults', 'Désalignement'], ['slip', 'faults', 'Glissement'], ['pulses', 'faults', 'Impulsions'], ['spdloss', 'faults', 'Coupure vitesse']];

let hover = null;
export function buildCharts(el, list, sel, redraw) {
  el.innerHTML = `<div class="charts">${list.map(c => `<div class="chart ${c.timeline ? 'timeline' : ''} ${c.tags.includes(sel) ? 'rel' : ''}" data-chart="${c.id}"><h3>${esc(c.t)} ${c.tags.slice(0, 3).map(t => tchip(t, t === sel)).join('')}</h3><div class="leg" id="lg-${c.id}"></div><canvas id="cv-${c.id}"></canvas></div>`).join('')}</div>`;
  el.querySelectorAll('canvas').forEach(cv => {
    cv.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(); hover = (e.clientX - b.left) / b.width; redraw(); });
    cv.addEventListener('pointerleave', () => { hover = null; redraw(); });
  });
}

const niceStep = x => { const p = 10 ** Math.floor(Math.log10(x || 1)), n = x / p; return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p; };

export function drawCharts(list, H, tNow, win) {
  const tEnd = Math.max(win, tNow), tStart = tEnd - win;
  let i0 = H.findIndex(h => h.t >= tStart); if (i0 < 0) i0 = H.length;
  const data = H.slice(Math.max(0, i0 - 1));
  const ink = color('--muted'), grid = 'rgba(110,160,240,.12)';
  const hT = hover === null ? null : tStart + hover * win;
  let hi = data.length - 1;
  if (hT !== null) { hi = data.findIndex(h => h.t >= hT); if (hi < 0) hi = data.length - 1; }
  for (const c of list) {
    const cv = $('cv-' + c.id); if (!cv) continue;
    const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, Hh = cv.clientHeight;
    if (!W) continue;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(Hh * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh);
    const L = c.timeline ? 96 : 44, R = 6, T = 4, B = 18, pw = W - L - R, ph = Hh - T - B;
    const X = t => L + (t - tStart) / win * pw;
    g.font = '11px Manrope, sans-serif'; g.fillStyle = ink; g.strokeStyle = grid; g.lineWidth = 1;
    g.textAlign = 'center'; g.textBaseline = 'top';
    const ts = niceStep(win / 5);
    for (let t = Math.ceil(tStart / ts) * ts; t <= tEnd; t += ts) { g.fillText(fmtTime(t), X(t), Hh - B + 4); g.beginPath(); g.moveTo(X(t) + .5, T); g.lineTo(X(t) + .5, T + ph); g.stroke(); }
    if (c.timeline) {
      const rh = ph / ROWS.length;
      g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = '10px Manrope, sans-serif';
      ROWS.forEach(([k, field, lab], r) => {
        const y = T + r * rh;
        g.fillStyle = ink; g.fillText(lab || k, L - 6, y + rh / 2);
        g.fillStyle = field === 'al' ? color('--warn') : 'rgba(251,146,60,.55)';
        let start = null;
        data.forEach((h, j) => {
          const on = (' ' + (h[field] || '') + ' ').includes(' ' + k + ' ');
          if (on && start === null) start = h.t;
          if ((!on || j === data.length - 1) && start !== null) { g.fillRect(X(start), y + 2, Math.max(2, X(h.t) - X(start)), rh - 4); start = null; }
        });
      });
      $('lg-' + c.id).innerHTML = '<span><i style="background:var(--warn)"></i>Alarme active</span><span><i style="background:rgba(251,146,60,.55)"></i>Perturbation injectée</span>';
      continue;
    }
    let lo = Infinity, hi2 = -Infinity;
    for (const h of data) for (const [k] of c.s) { const v = h[k]; if (v === undefined) continue; if (v < lo) lo = v; if (v > hi2) hi2 = v; }
    if (!Number.isFinite(lo)) { lo = 0; hi2 = 1; }
    if (c.zero || lo > 0) lo = Math.min(lo, 0);
    if (hi2 - lo < 1e-6) { hi2 += 0.5; lo -= 0.5; }
    hi2 += (hi2 - lo) * 0.08; if (lo < 0) lo -= (hi2 - lo) * 0.05;
    const Y = v => T + (1 - (v - lo) / (hi2 - lo)) * ph;
    const st = niceStep((hi2 - lo) / 4);
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let v = Math.ceil(lo / st) * st; v <= hi2; v += st) { const y = Math.round(Y(v)) + .5; g.strokeStyle = grid; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillStyle = ink; g.fillText(f(v, st >= 1 ? 0 : st >= .1 ? 1 : 2), L - 5, y); }
    g.save(); g.beginPath(); g.rect(L, T, pw, ph); g.clip();
    for (const [k, , col, dash] of c.s) {
      const cc = color(col);
      g.strokeStyle = cc; g.lineWidth = dash ? 1.5 : 1.8; g.setLineDash(dash ? [5, 4] : []);
      g.beginPath(); data.forEach((h, j) => { const x = X(h.t), y = Y(h[k] ?? 0); j ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
      if (!dash) { // halo léger sous la courbe principale
        g.lineTo(X(data.at(-1)?.t ?? 0), T + ph); g.lineTo(X(data[0]?.t ?? 0), T + ph); g.closePath();
        const gr = g.createLinearGradient(0, T, 0, T + ph); gr.addColorStop(0, cc.replace('rgb', 'rgba').replace(')', ',.10)')); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fill();
      }
    }
    g.setLineDash([]);
    if (hT !== null && data[hi]) { g.strokeStyle = ink; g.beginPath(); g.moveTo(X(data[hi].t), T); g.lineTo(X(data[hi].t), T + ph); g.stroke(); }
    g.restore();
    const cur = data[hi];
    $('lg-' + c.id).innerHTML = (cur ? `<span>${fmtTime(cur.t)}</span>` : '') + c.s.map(([k, lab, col, dash]) => `<span><i style="background:var(${col})${dash ? ';opacity:.7' : ''}"></i>${esc(lab)}${cur ? ' <b>' + f(cur[k], Math.abs(cur[k]) >= 100 ? 1 : 3) + '</b>' : ''}</span>`).join('');
  }
}
