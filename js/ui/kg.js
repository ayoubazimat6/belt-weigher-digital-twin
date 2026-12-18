// Graphe de connaissances en SVG : vue « ego » (voisinage de l'actif sélectionné) et vue complète en couches.
import { NODES, EDGES, NODE, TYPE_LABEL } from '../data/graph.js';
import { esc } from './util.js';

const COL = { asset: '#3b82f6', var: '#22d3ee', calc: '#93c5fd', alarm: '#f59e0b', fault: '#fb923c', maint: '#cbd5e1' };
const ORDER = ['asset', 'var', 'calc', 'alarm', 'fault', 'maint'];

function nodeSVG(n, x, y, r, active, cls, labelSide = 'below') {
  const c = COL[n.type];
  const fill = n.type === 'alarm' || n.type === 'fault' ? (active ? c : '#0b1e3d') : n.type === 'maint' ? '#0b1e3d' : c;
  const lab = labelSide === 'below'
    ? `<text x="${x}" y="${y + r + 12}" text-anchor="middle">${esc(n.label)}</text>${n.type !== 'asset' ? '' : `<text class="sub" x="${x}" y="${y + r + 23}" text-anchor="middle">${esc(n.sub.length > 26 ? n.sub.slice(0, 25) + '…' : n.sub)}</text>`}`
    : `<text x="${x + (labelSide === 'right' ? r + 6 : -r - 6)}" y="${y + 3.5}" text-anchor="${labelSide === 'right' ? 'start' : 'end'}">${esc(n.label)}</text>`;
  return `<g class="n ${cls}${active ? ' active' : ''}" data-node="${esc(n.id)}">
    <circle class="halo" cx="${x}" cy="${y}" r="${r + 6}" fill="none" stroke="${c}" stroke-width="2"/>
    <circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" fill-opacity="${n.type === 'asset' || n.type === 'var' || n.type === 'calc' ? .9 : 1}" stroke="${c}" stroke-width="${n.type === 'maint' ? 1.4 : 2}" ${n.type === 'maint' ? 'stroke-dasharray="3 2"' : ''}/>
    ${lab}</g>`;
}
const edgeSVG = (e, d, lx, ly, hi, dim) => `<g class="e${hi ? ' hi' : ''}${dim ? ' dim' : ''}${e.rel === 'cause' ? ' cause' : ''}"><path d="${d}" marker-end="url(#arr)"/><text x="${lx}" y="${ly}" text-anchor="middle">${esc(e.rel)}</text></g>`;
const DEFS = `<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="#818cf8"/></marker>
  <radialGradient id="glow"><stop offset="0" stop-color="#22d3ee" stop-opacity=".35"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></radialGradient></defs>`;

// voisinage radial
export function egoSVG(focus, active) {
  const W = 520, H = 330, cx = W / 2, cy = H / 2 - 4;
  const rels = EDGES.filter(e => e.from === focus || e.to === focus);
  const nb = [...new Set(rels.map(e => e.from === focus ? e.to : e.from))].sort((a, b) => ORDER.indexOf(NODE[a].type) - ORDER.indexOf(NODE[b].type));
  const R = Math.min(118, 60 + nb.length * 6), pos = {};
  nb.forEach((id, i) => { const a = -Math.PI / 2 + (i + 0.5) / nb.length * Math.PI * 2; pos[id] = [cx + Math.cos(a) * R * 1.75, cy + Math.sin(a) * R]; });
  let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="--kgf:13px">${DEFS}<circle cx="${cx}" cy="${cy}" r="120" fill="url(#glow)"/>`;
  for (const e of rels) {
    const o = e.from === focus ? e.to : e.from, [x, y] = pos[o], out = e.from === focus;
    const [x1, y1, x2, y2] = out ? [cx, cy, x, y] : [x, y, cx, cy];
    const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    const r1 = (out ? 26 : 13) + 2, r2 = (out ? 13 : 26) + 4;
    s += edgeSVG(e, `M${x1 + ux * r1},${y1 + uy * r1}L${x2 - ux * r2},${y2 - uy * r2}`, (x1 + x2) / 2, (y1 + y2) / 2 - 3, true, false);
  }
  for (const id of nb) s += nodeSVG(NODE[id], ...pos[id], 13, active.has(id), '');
  s += nodeSVG(NODE[focus], cx, cy, 26, active.has(focus), 'center');
  return s + '</svg>';
}

// vue complète en couches
export function fullSVG(focus, active) {
  const W = 1240, H = 660, top = 50;
  const cols = ORDER.map(t => NODES.filter(n => n.type === t));
  const xs = [70, 330, 520, 720, 930, 1130], pos = {};
  cols.forEach((c, i) => c.forEach((n, j) => { pos[n.id] = [xs[i], top + 18 + (j + 0.5) * (H - top - 30) / c.length]; }));
  const near = new Set([focus]);
  const rel = EDGES.filter(e => e.from === focus || e.to === focus);
  rel.forEach(e => { near.add(e.from); near.add(e.to); });
  let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="--kgf:12.5px">${DEFS}`;
  ORDER.forEach((t, i) => { s += `<text x="${xs[i]}" y="22" text-anchor="middle" style="font:800 11px Manrope;fill:${COL[t]}">${esc(TYPE_LABEL[t])}</text>`; });
  for (const e of EDGES) {
    const [x1, y1] = pos[e.from], [x2, y2] = pos[e.to], hi = e.from === focus || e.to === focus;
    const dx = Math.max(40, Math.abs(x2 - x1) * 0.45) * (x2 >= x1 ? 1 : -1);
    const d = x1 === x2 ? `M${x1 + 9},${y1}C${x1 + 70},${y1} ${x2 + 70},${y2} ${x2 + 11},${y2}` : `M${x1 + Math.sign(dx) * 9},${y1}C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2 - Math.sign(dx) * 11},${y2}`;
    s += edgeSVG(e, d, x1 === x2 ? x1 + 60 : (x1 + x2) / 2, (y1 + y2) / 2 - 3, hi, !hi && !!focus);
  }
  for (const n of NODES) s += nodeSVG(n, ...pos[n.id], n.id === focus ? 11 : 8, active.has(n.id), near.has(n.id) || !focus ? '' : 'dim', n.type === 'maint' || n.type === 'fault' ? 'left' : 'right');
  return s + '</svg>';
}

export const KG_LEGEND = `<div class="kgleg">${ORDER.map(t => `<span><i style="background:${COL[t]}"></i>${esc(TYPE_LABEL[t])}</span>`).join('')}<span><i style="background:#818cf8;border-radius:1px;height:2px;width:14px"></i>Relation sémantique</span></div>`;
