// Fondements mathématiques du modèle, liés aux tags et aux variables du simulateur.
// live(P) renvoie l'équation avec les valeurs courantes substituées (LaTeX).
import { G } from '../sim.js';

const n = (v, d = 2) => (Number.isFinite(v) ? v : 0).toFixed(d).replace('.', '{,}');

export const EQUATIONS = [
  {
    id: 'flow', title: 'Débit massique', tags: ['WIQ-101', 'BS-101', 'SE-101', 'CV-101'], group: 'Calcul contrôleur',
    tex: String.raw`D(t) = 3{,}6\,Q(t)\,V(t)`,
    live: P => { const s = P.cv1.s, cut = s.Q_calibrated < P.cv1.p.ctrlCutoff; return cut ? String.raw`Q = ${n(s.Q_calibrated)} < Q_{min} = ${n(P.cv1.p.ctrlCutoff, 1)} \;\Rightarrow\; D = \mathbf{0}\ \text{t/h}` : String.raw`D = 3{,}6 \times ${n(s.Q_calibrated)} \times ${n(s.V_used, 3)} = \mathbf{${n(s.D_calculated, 1)}}\ \text{t/h}`; },
    vars: [['D', 'Débit massique', 't/h', 'D_calculated'], ['Q', 'Charge linéique étalonnée', 'kg/m', 'Q_calibrated'], ['V', 'Vitesse utilisée par le calcul', 'm/s', 'V_used'], ['3{,}6', 'kg/s → t/h', '', null]],
    assume: 'Q et V mesurés au même endroit et au même instant ; pas de compensation d’inclinaison.',
    meaning: 'Le débit est le produit de ce que pèse un mètre de bande par le nombre de mètres qui défilent chaque seconde.',
  },
  {
    id: 'total', title: 'Totalisation', tags: ['WIQ-101'], group: 'Calcul contrôleur',
    tex: String.raw`M(t) = \int_0^t \frac{D(\tau)}{3600}\,d\tau \;\;\Rightarrow\;\; M_{k+1} = M_k + \frac{D_k\,\Delta t}{3600}`,
    live: P => { const s = P.cv1.s; return String.raw`M = \mathbf{${n(s.M_totalized, 3)}}\ \text{t} \quad (\text{théorique } ${n(s.M_theo, 3)}\ \text{t},\ \varepsilon_M = ${n(s.errMrel, 2)}\,\%)`; },
    vars: [['M', 'Masse totalisée', 't', 'M_totalized'], ['D_k', 'Débit à l’instant k', 't/h', 'D_calculated'], ['\\Delta t', 'Pas d’intégration', 's', null]],
    assume: 'Intégration rectangulaire à 50 Hz ; débits négatifs non totalisés ; seuil faible charge configurable.',
    meaning: 'Chaque pas de temps ajoute la masse passée pendant Δt. Une petite erreur de débit permanente devient un écart de tonnage qui grandit.',
  },
  {
    id: 'force', title: 'Effort et charge linéique', tags: ['BS-101', 'CV-101'], group: 'Modèle physique',
    tex: String.raw`F_m = g\int q(x)\,w(x)\,dx, \qquad Q = \frac{F_m}{g\,L_w}, \qquad L_w = n\,a`,
    live: P => { const s = P.cv1.s; return String.raw`Q = \frac{${n(s.Fm, 0)}}{${n(G, 2)} \times ${n(s.Lw, 2)}} = \mathbf{${n(s.Q_real)}}\ \text{kg/m}`; },
    vars: [['F_m', 'Effort dû à la matière', 'N', 'Fm'], ['w(x)', 'Fonction d’influence trapézoïdale du pont', '–', null], ['L_w', 'Longueur effective de pesage', 'm', 'Lw'], ['n,\\,a', 'Rouleaux peseurs, entraxe', '–, m', null]],
    assume: 'Rouleaux peseurs suspendus, rouleaux fixes à ± un entraxe, bande sans raideur. Géométrie réelle à confirmer.',
    meaning: 'Le pont ne voit pas un point mais une zone : la matière commence à peser un entraxe avant le premier rouleau peseur.',
  },
  {
    id: 'share', title: 'Répartition sur les cellules', tags: ['WE-101A', 'WE-101B', 'BS-101'], group: 'Modèle physique',
    tex: String.raw`F_A = \tfrac{F_0}{2} + s\,F_m,\quad F_B = \tfrac{F_0}{2} + (1-s)\,F_m,\quad s = \tfrac12 + \tfrac{e}{B}`,
    live: P => { const s = P.cv1.s; return String.raw`F_A = ${n(s.F1, 0)}\ \text{N},\ F_B = ${n(s.F2, 0)}\ \text{N},\ s = ${n(s.shareL, 3)}`; },
    vars: [['F_0', 'Tare (pont + bande) + encrassement', 'N', null], ['e', 'Excentrement latéral de la bande', 'm', null], ['B', 'Largeur de bande', 'm', null]],
    assume: 'Répartition linéaire entre deux cellules ; la somme est insensible à e si les gains sont égaux.',
    meaning: 'Un désalignement ne fausse le pesage que s’il se combine à un écart de sensibilité entre cellules.',
  },
  {
    id: 'cell', title: 'Signal de cellule de charge', tags: ['WE-101A', 'WE-101B', 'JB-101'], group: 'Modèle instrument',
    tex: String.raw`u_i = \frac{m_i}{C}\,S\,U_{exc}\,(1+\gamma_i) + b_i(t) + n_i(t)`,
    live: P => { const s = P.cv1.s; return String.raw`u_A = ${n(s.mv1, 3)}\ \text{mV},\quad u_B = ${n(s.mv2, 3)}\ \text{mV}\quad (\text{PE } ${n(s.fs, 0)}\ \text{mV})`; },
    vars: [['u_i', 'Signal de la cellule i', 'mV', null], ['C', 'Capacité nominale', 'kg', null], ['S', 'Sensibilité', 'mV/V', null], ['U_{exc}', 'Alimentation', 'V', null], ['\\gamma_i,\\,b_i,\\,n_i', 'Erreur de gain, dérive, bruit', '–, mV, mV', null]],
    assume: 'Cellule linéaire ; capacité 200 kg, 2 mV/V, 10 V supposés.',
    meaning: 'Quelques millivolts portent toute l’information : une dérive de 0,01 mV équivaut déjà à environ 0,1 kg.',
  },
  {
    id: 'scale', title: 'Mise à l’échelle et zéro', tags: ['WIQ-101', 'JB-101'], group: 'Calcul contrôleur',
    tex: String.raw`m_{brut} = \sum_i \frac{u_i}{S\,U_{exc}}\,C, \qquad Q_{raw} = \frac{m_{brut} - m_0}{L_w^{cfg}}`,
    live: P => { const s = P.cv1.s; return String.raw`Q_{raw} = \frac{${n(s.gross)} - ${n(s.zeroCal)}}{${n(P.cv1.p.ctrlLw)}} = ${n(s.Q_raw)}\ \text{kg/m}`; },
    vars: [['m_0', 'Tare mémorisée au dernier zéro', 'kg', 'zeroCal'], ['L_w^{cfg}', 'Longueur effective configurée', 'm', null]],
    assume: 'La tare est mesurée bande vide sur un tour complet de bande.',
    meaning: 'Tout ce qui s’ajoute au pont après le zéro (encrassement, dérive) est compté comme de la matière.',
  },
  {
    id: 'filter', title: 'Filtrage et étalonnage', tags: ['WIQ-101'], group: 'Calcul contrôleur',
    tex: String.raw`Q_{f,k} = Q_{f,k-1} + \frac{\Delta t}{\tau}\,(Q_{raw,k} - Q_{f,k-1}), \qquad Q_{cal} = k_{span}\,Q_f`,
    live: P => { const s = P.cv1.s; return String.raw`Q_{raw} = ${n(s.Q_raw)} \;\rightarrow\; Q_f = ${n(s.Q_filtered)} \;\rightarrow\; Q_{cal} = \mathbf{${n(s.Q_calibrated)}}\ \text{kg/m}`; },
    vars: [['\\tau', 'Constante de temps du filtre', 's', null], ['k_{span}', 'Facteur d’étalonnage', '–', null]],
    assume: 'Filtre passe-bas du 1er ordre choisi pour le modèle ; l’algorithme du contrôleur réel n’est pas reproduit.',
    meaning: 'Le filtre lisse vibrations et bruit mais retarde la réponse aux variations de charge.',
  },
  {
    id: 'speed', title: 'Mesure de vitesse', tags: ['SE-101', 'CV-101'], group: 'Modèle instrument',
    tex: String.raw`f = \frac{V\,(1-g_s)\,N}{\pi\,d}, \qquad V_{mes} = \frac{n_{imp}}{T_g}\cdot\frac{\pi\,d}{N}`,
    live: P => { const s = P.cv1.s; return String.raw`f = ${n(s.freq, 0)}\ \text{Hz} \;\Rightarrow\; V_{mes} = \mathbf{${n(s.V_measured, 3)}}\ \text{m/s}\ (\text{réelle } ${n(s.V_real, 3)})`; },
    vars: [['N', 'Impulsions par tour', 'imp/tr', null], ['d', 'Diamètre de la roue', 'm', null], ['g_s', 'Glissement de la roue', '–', null], ['T_g', 'Fenêtre de comptage', 's', null]],
    assume: 'Roue de mesure sur le brin de retour, comptage sur fenêtre fixe (quantification ±1 impulsion).',
    meaning: 'Un glissement de 1 % de la roue sous-estime directement le débit de 1 %.',
  },
  {
    id: 'transport', title: 'Transport de la matière', tags: ['CV-101', 'HO-101', 'CV-102'], group: 'Modèle physique',
    tex: String.raw`\frac{\partial q}{\partial t} + V\,\frac{\partial q}{\partial x} = 0, \qquad t_r = \frac{x_w - x_f}{V}`,
    live: P => { const p = P.cv1.p, v = Math.max(P.cv1.s.V_real, 0.01); return String.raw`t_r = \frac{${n(p.bridgePos, 1)} - ${n(p.feedPos, 1)}}{${n(v, 2)}} = ${n((p.bridgePos - p.feedPos) / v, 1)}\ \text{s}`; },
    vars: [['q(x,t)', 'Charge le long de la bande', 'kg/m', null], ['x_w,\\,x_f', 'Positions pont / chargement', 'm', null]],
    assume: 'Matière solidaire de la bande (pas de glissement ni de recul).',
    meaning: 'Le pont voit un changement de chargement avec un retard égal au temps de parcours.',
  },
  {
    id: 'transfer', title: 'Transfert vers CV-102', tags: ['CH-102', 'CV-102'], group: 'Modèle physique',
    tex: String.raw`q_2 = \frac{\dot m_1}{V_2}`,
    live: P => String.raw`q_2 = \frac{${n(P.chute, 2)}\ \text{kg/s}}{${n(Math.max(P.cv2.s.V_real, 0.01), 2)}\ \text{m/s}} = ${n(P.cv2.s.V_real > 0.05 ? P.chute / P.cv2.s.V_real : 0)}\ \text{kg/m}`,
    vars: [['\\dot m_1', 'Débit déchargé par CV-101', 'kg/s', null], ['V_2', 'Vitesse de CV-102', 'm/s', null]],
    assume: 'Goulotte modélisée par un retard du 1er ordre de 0,4 s.',
    meaning: 'Le même débit se répartit sur une bande plus rapide : la charge linéique diminue.',
  },
  {
    id: 'error', title: 'Indicateurs d’erreur', tags: ['WIQ-101'], group: 'Validation',
    tex: String.raw`\varepsilon_D = \frac{D_{cal} - D_{th}}{D_{th}}, \qquad \varepsilon_M = \frac{M_{tot} - M_{th}}{M_{th}}`,
    live: P => { const s = P.cv1.s; return String.raw`\varepsilon_D = ${n(s.errDrel, 2)}\,\%, \qquad \varepsilon_M = ${n(s.errMrel, 2)}\,\%`; },
    vars: [['D_{th}', 'Débit théorique (Q réel × V réelle)', 't/h', 'D_theo'], ['M_{th}', 'Masse théorique', 't', 'M_theo']],
    assume: 'Aucun seuil de conformité : pas de spécification constructeur ni d’exigence métrologique confirmée.',
    meaning: 'Comparer la valeur « vue » par le contrôleur à la vérité du simulateur isole l’effet de chaque perturbation.',
  },
];
