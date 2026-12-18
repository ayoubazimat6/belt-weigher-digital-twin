// P&ID simplifié et interactif (symboles inspirés ISA 5.1). Schéma d'exemple, non issu des plans TSP3.
// Chaque symbole porte data-tag : clic → sélection partagée avec la 3D et le graphe.
import { f } from './util.js';

const bub = (tag, x, y, l1, l2, panel = false) => `<g data-tag="${tag}"><circle class="bub" cx="${x}" cy="${y}" r="19"/>${panel ? `<line x1="${x - 19}" y1="${y}" x2="${x + 19}" y2="${y}" stroke="#e8f0fc" stroke-width="1.2"/>` : ''}<text x="${x}" y="${y - (panel ? 4 : 1)}">${l1}</text><text x="${x}" y="${y + (panel ? 12 : 11)}">${l2}</text></g>`;

export const PID_SVG = `<svg viewBox="0 0 1000 440" preserveAspectRatio="xMidYMid meet">
<defs><marker id="pa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="#9fb3cf"/></marker></defs>
<text class="lbl" x="20" y="24" style="text-anchor:start">U-100 · Ligne de transfert (exemple)</text>
<!-- HO-101 -->
<g data-tag="HO-101"><path class="sym" d="M105,60H175L152,112H128Z"/><text x="140" y="80">HO-101</text></g>
<path class="ln" d="M140,112V158" marker-end="url(#pa)"/>
<text class="val" id="pv-HO-101" x="210" y="92" style="text-anchor:start"></text>
<!-- CV-101 -->
<g data-tag="CV-101"><circle class="sym" cx="80" cy="175" r="11"/><circle class="sym" cx="600" cy="175" r="11"/>
 <path class="sym" d="M80,164H600M80,186H600" style="fill:none"/><text x="200" y="208">CV-101</text></g>
<path class="flow" d="M92,164H588"/>
<text class="val" id="pv-CV-101" x="200" y="222"></text>
<!-- BS-101 + cellules -->
<g data-tag="BS-101"><path class="sym" d="M290,187L300,200H340L350,187"/><rect class="sym" x="292" y="200" width="56" height="9"/><text x="320" y="150">BS-101</text></g>
<text class="val" id="pv-BS-101" x="320" y="138"></text>
<path class="ln" d="M300,209V231M340,209V231" style="stroke-width:1.3"/>
${bub('WE-101A', 288, 250, 'WE', '101A')}${bub('WE-101B', 352, 250, 'WE', '101B')}
<text class="val" id="pv-WE-101A" x="240" y="254" style="text-anchor:end"></text><text class="val" id="pv-WE-101B" x="378" y="228" style="text-anchor:start"></text>
<path class="sig" d="M288,269V300H310M352,269V300H330"/>
<g data-tag="JB-101"><rect class="sym" x="310" y="291" width="20" height="18"/><text x="320" y="324" class="lbl" style="fill:#cfe0f7">JB-101</text></g>
<path class="sig" d="M320,330V372H420"/>
<!-- SE-101 -->
<g data-tag="SE-101"><circle class="sym" cx="470" cy="194" r="7"/>${''}</g>
${bub('SE-101', 470, 250, 'SE', '101')}
<path class="ln" d="M470,201V231" style="stroke-width:1.3"/>
<text class="val" id="pv-SE-101" x="496" y="254" style="text-anchor:start"></text>
<path class="sig" d="M470,269V372H460"/>
<!-- PNL-101 / WIQ-101 -->
<g data-tag="PNL-101"><rect class="frame" x="380" y="335" width="140" height="80" rx="6"/><text class="lbl" x="450" y="430">PNL-101</text></g>
${bub('WIQ-101', 440, 372, 'WIQ', '101', true)}
<text class="val" id="pv-WIQ-101" x="530" y="368" style="text-anchor:start"></text><text class="val" id="pv-WIQ-101b" x="530" y="384" style="text-anchor:start"></text>
<!-- M-101 -->
<path class="ln" d="M600,186V211" style="stroke-width:1.3"/>
<g data-tag="M-101"><circle class="sym" cx="600" cy="226" r="15"/><text x="600" y="230">M</text><text class="lbl" x="628" y="230" style="text-anchor:start;fill:#cfe0f7">M-101</text></g>
<!-- CH-102 -->
<g data-tag="CH-102"><path class="sym" d="M612,168L648,168L660,232L640,232Z"/><text class="lbl" x="684" y="196" style="fill:#cfe0f7">CH-102</text></g>
<text class="val" id="pv-CH-102" x="684" y="210"></text>
<!-- CV-102 -->
<g data-tag="CV-102"><circle class="sym" cx="660" cy="262" r="11"/><circle class="sym" cx="940" cy="152" r="11"/>
 <path class="sym" d="M656,252L936,142M664,272L944,162" style="fill:none"/><text x="800" y="246">CV-102</text></g>
<path class="flow" d="M668,248L928,146"/>
<text class="val" id="pv-CV-102" x="800" y="262"></text>
<path class="ln" d="M952,146H990" marker-end="url(#pa)"/><text class="lbl" x="975" y="136">aval</text>
<!-- M-102 -->
<path class="ln" d="M940,163V186" style="stroke-width:1.3"/>
<g data-tag="M-102"><circle class="sym" cx="940" cy="201" r="15"/><text x="940" y="205">M</text><text class="lbl" x="940" y="232" style="fill:#cfe0f7">M-102</text></g>
<!-- SE-102 -->
<path class="ln" d="M660,273V301" style="stroke-width:1.3"/>
${bub('SE-102', 660, 320, 'SE', '102')}
<!-- MCC-100 -->
<g data-tag="MCC-100"><rect class="sym" x="770" y="340" width="150" height="54" rx="4"/><text x="845" y="364">MCC-100</text><text class="lbl" x="845" y="381">Tableau moteurs</text></g>
<text class="val" id="pv-MCC-100" x="845" y="412"></text>
<path class="elec" d="M770,352H640V226H615"/><path class="elec" d="M920,352H965V201H955"/><path class="sig" d="M679,320H740V372H770"/>
</svg>`;

export const PID_LEGEND = `<div class="pidleg">
<span><svg viewBox="0 0 26 8"><path d="M0,4H26" stroke="#9fb3cf" stroke-width="2"/></svg>Procédé</span>
<span><svg viewBox="0 0 26 8"><path d="M0,4H26" stroke="#7b8fb0" stroke-dasharray="6 3" stroke-width="1.5"/></svg>Signal instrument</span>
<span><svg viewBox="0 0 26 8"><path d="M0,4H26" stroke="#7b8fb0" stroke-dasharray="1.5 3" stroke-width="1.5"/></svg>Électrique</span>
<span><svg viewBox="0 0 26 8"><path d="M0,4H26" stroke="#22d3ee" stroke-dasharray="6 10" stroke-width="2"/></svg>Flux matière</span>
<span>Schéma d’exemple, non issu des plans TSP3</span></div>`;

export function updatePID(root, P, sel, warnTags) {
  const s = P.cv1.s, set = (id, t) => { const e = root.querySelector('#' + id); if (e) e.textContent = t; };
  set('pv-HO-101', `q ${f(s.qFeed, 1)} kg/m`);
  set('pv-CV-101', `V ${f(s.V_real, 2)} m/s`);
  set('pv-BS-101', `Q ${f(s.Q_calibrated, 2)} kg/m`);
  set('pv-WE-101A', `${f(s.mv1, 3)} mV`); set('pv-WE-101B', `${f(s.mv2, 3)} mV`);
  set('pv-SE-101', `${f(s.V_measured, 3)} m/s`);
  set('pv-WIQ-101', `D ${f(s.D_calculated, 1)} t/h`); set('pv-WIQ-101b', `M ${f(s.M_totalized, 3)} t`);
  set('pv-CH-102', `${f(P.chute * 3.6, 0)} t/h`);
  set('pv-CV-102', `V ${f(P.cv2.s.V_real, 2)} m/s`);
  set('pv-MCC-100', P.interlock ? 'Verrouillage actif' : 'Permissif OK');
  root.querySelectorAll('g[data-tag]').forEach(g => { g.classList.toggle('sel', g.dataset.tag === sel); g.classList.toggle('warn', warnTags.has(g.dataset.tag)); });
  const flows = root.querySelectorAll('.flow');
  flows[0]?.style.setProperty('animation-play-state', s.V_real > 0.05 ? 'running' : 'paused');
  flows[0]?.style.setProperty('opacity', s.qFeed > 0.1 || s.Q_real > 0.1 ? '' : '.15');
  flows[1]?.style.setProperty('animation-play-state', P.cv2.s.V_real > 0.05 ? 'running' : 'paused');
  flows[1]?.style.setProperty('opacity', P.chute > 0.5 ? '' : '.15');
}
