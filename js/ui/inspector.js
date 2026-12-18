// Inspecteur d'actif : fiche structurée inspirée CFIHOS, valeur live, relations, diagnostic, équations, notes.
import { ASSET, ASSETS, SITE } from '../data/assets.js';
import { EDGES, NODE } from '../data/graph.js';
import { EQUATIONS } from '../data/equations.js';
import { esc, tchip } from './util.js';
import { insightHTML } from './diagnostics.js';

let tab = 'fiche';
const ex = '<span class="badge ex" title="Donnée d’exemple / placeholder">EX</span>';
const KIND = { equipment: 'Équipement', instrument: 'Instrument', controller: 'Contrôleur', panel: 'Armoire / boîte' };

// hiérarchie d'équipements (dérivée du champ parent)
function tree(sel, H) {
  const kids = p => ASSETS.filter(a => a.parent === p);
  const roots = [...new Set(ASSETS.map(a => a.parent).filter(p => !ASSET[p]))];
  const node = a => `<li><div class="node${a.tag === sel ? ' sel' : ''}" data-pick="${a.tag}"><span class="dot ${H[a.tag] < 60 ? 'warn' : H[a.tag] < 100 ? 'warn' : ''}"></span><b class="mono">${a.tag}</b><small>${esc(a.name)}</small></div>${kids(a.tag).length ? `<ul>${kids(a.tag).map(node).join('')}</ul>` : ''}</li>`;
  return `<ul class="tree">${roots.map(r => `<li><div class="grp">${esc(r)}</div><ul>${kids(r).map(node).join('')}</ul></li>`).join('')}</ul>`;
}

export function renderInspector(el, P, sel, D, H) {
  const a = ASSET[sel];
  if (!a) { el.innerHTML = `<div class="ph"><h2>Hiérarchie des équipements</h2></div><div class="pb">${tree(sel, H)}</div>`; return; }
  const st = a.status(P), hv = H[sel] ?? 100, warn = hv < 100;
  const rels = EDGES.filter(e => e.from === sel || e.to === sel);
  const eqs = EQUATIONS.filter(e => e.tags.includes(sel));
  const ins = D.list.filter(i => i.tags.includes(sel));
  const note = (() => { try { return JSON.parse(localStorage.getItem('twin.notes') || '{}')[sel] || ''; } catch { return ''; } })();
  const C = 2 * Math.PI * 27;
  const tabs = [['fiche', 'Fiche'], ['rel', `Relations ${rels.length}`], ['diag', `Diagnostic ${ins.length || ''}`], ['tree', 'Hiérarchie']];
  let body = '';
  if (tab === 'fiche') body = `<dl class="meta">
      <dt>Tag</dt><dd class="mono">${esc(a.tag)}</dd>
      <dt>Nom</dt><dd>${esc(a.name)}</dd>
      <dt>Classe</dt><dd>${esc(a.cls)}${ex}</dd>
      <dt>Fonction</dt><dd>${esc(a.fn)}</dd>
      <dt>Localisation</dt><dd>${esc(a.loc)}</dd>
      <dt>Système parent</dt><dd>${ASSET[a.parent] ? tchip(a.parent) : esc(a.parent)}</dd>
      <dt>Instruments liés</dt><dd>${a.related.map(t => tchip(t)).join('')}</dd>
      <dt>Grandeur</dt><dd>${esc(a.variable)}</dd>
      <dt>Unité</dt><dd class="mono">${esc(a.unit || '—')}</dd>
      <dt>État opérationnel</dt><dd><span class="badge ${warn ? 'st-warn' : 'st-ok'}">${esc(st)}</span></dd>
      <dt>Source de données</dt><dd>${esc(a.source)}</dd>
      <dt>Maintenance</dt><dd>${esc(a.maint.state)}${ex}</dd>
      <dt>Documents</dt><dd>${a.docs.length ? `<ul class="docs">${a.docs.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : '—'}</dd>
    </dl>
    ${eqs.length ? `<div class="sect"><h4>Équations liées</h4>${eqs.map(e => `<button class="chipbtn" data-eq="${e.id}" style="margin:0 4px 4px 0">${esc(e.title)}</button>`).join('')}</div>` : ''}
    <div class="sect"><h4>Note de maintenance (enregistrée dans ce navigateur)</h4><textarea class="note" id="noteTxt" data-tag="${a.tag}" placeholder="Observation terrain, intervention prévue…">${esc(note)}</textarea></div>`;
  else if (tab === 'rel') body = rels.map(e => {
    const other = e.from === sel ? e.to : e.from, n = NODE[other];
    const label = n.type === 'asset' ? tchip(other) : `<span class="badge">${esc(n.label)}</span>`;
    return e.from === sel ? `<div class="rel"><b class="mono">${sel}</b><em>${esc(e.rel)}</em>${label}<span class="muted small">${esc(n.sub)}</span></div>` : `<div class="rel">${label}<em>${esc(e.rel)}</em><b class="mono">${sel}</b></div>`;
  }).join('') || '<p class="muted">Aucune relation.</p>';
  else if (tab === 'diag') body = ins.length ? ins.map(insightHTML).join('') : '<div class="okmsg">Aucune anomalie détectée sur cet actif.</div>';
  else body = tree(sel, H);

  el.innerHTML = `<div class="insp-h">
      <div class="bigtag">${esc(a.tag)}</div>
      <div class="nm">${esc(a.name)}</div>
      <div class="cls"><span class="badge">${KIND[a.kind]}</span><span class="badge">${esc(SITE.unit)}</span><span class="badge ${warn ? 'st-warn' : 'st-ok'}">${esc(st)}</span></div>
      <div class="health" title="Score de santé heuristique"><svg viewBox="0 0 62 62"><circle cx="31" cy="31" r="27" fill="none" stroke="rgba(148,163,184,.18)" stroke-width="5"/><circle cx="31" cy="31" r="27" fill="none" stroke="${hv < 60 ? '#ef4444' : hv < 100 ? '#f59e0b' : '#22d3ee'}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${C * hv / 100} ${C}"/></svg><b>${hv}</b><span>santé</span></div>
    </div>
    <div class="live"><div class="k">${esc(a.variable)} · valeur simulée</div><div class="v" id="inspLive">${esc(a.live(P))}</div></div>
    <div class="itabs">${tabs.map(([k, l]) => `<button data-itab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="pb">${body}</div>`;
}
export function updateInspectorLive(P, sel) { const el = document.getElementById('inspLive'); if (el && ASSET[sel]) el.textContent = ASSET[sel].live(P); }
export function setInspectorTab(t) { tab = t; }
