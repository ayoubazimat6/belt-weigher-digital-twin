// Paramètres du Digital Twin de pesage sur bande (PoC).
// status : 'H' = hypothèse de simulation (valeur non confirmée sur site)
//          'C' = valeur confirmée (aucune pour l'instant : à renseigner après relevé terrain)
// Toutes les valeurs sont modifiables depuis l'onglet « Hypothèses » de l'application.

export const PARAM_DEFS = [
  // --- Convoyeur -----------------------------------------------------------
  { key: 'convLength', group: 'Convoyeur', label: 'Longueur entre tambours', unit: 'm', value: 24, min: 12, max: 60, step: 1, status: 'H', note: 'Longueur réelle à relever sur plan.' },
  { key: 'beltWidth', group: 'Convoyeur', label: 'Largeur de bande', unit: 'm', value: 1.0, min: 0.5, max: 2.0, step: 0.1, status: 'H', note: 'Largeur réelle à relever.' },
  { key: 'beltMass', group: 'Convoyeur', label: 'Masse linéique de la bande', unit: 'kg/m', value: 18, min: 5, max: 60, step: 1, status: 'H', note: 'Dépend du type de bande (fiche technique).' },
  { key: 'idlerSpacing', group: 'Convoyeur', label: 'Entraxe des stations porteuses', unit: 'm', value: 1.2, min: 0.6, max: 2.0, step: 0.1, status: 'H', note: 'Entraxe au droit de la station de pesage.' },
  { key: 'feedPos', group: 'Convoyeur', label: 'Position du point de chargement', unit: 'm', value: 2, min: 1, max: 10, step: 0.5, status: 'H', note: 'Distance depuis le tambour de queue.' },
  { key: 'bridgePos', group: 'Convoyeur', label: 'Position de la station de pesage', unit: 'm', value: 10, min: 4, max: 40, step: 0.5, status: 'H', note: 'Distance depuis le tambour de queue.' },
  { key: 'vMax', group: 'Convoyeur', label: 'Vitesse maximale', unit: 'm/s', value: 3.5, min: 1, max: 6, step: 0.1, status: 'H', note: 'Vitesse nominale et maximale à confirmer.' },
  { key: 'driveTau', group: 'Convoyeur', label: 'Constante de temps de l’entraînement', unit: 's', value: 3, min: 0.5, max: 15, step: 0.5, status: 'H', note: 'Rampe moteur/variateur, à identifier.' },

  // --- Pont peseur ---------------------------------------------------------
  { key: 'nWeighIdlers', group: 'Pont peseur', label: 'Nombre de rouleaux peseurs', unit: '', value: 2, min: 1, max: 4, step: 1, status: 'H', note: 'Nombre de stations peseuses à confirmer.' },
  { key: 'bridgeDead', group: 'Pont peseur', label: 'Masse morte du pont (cadre + rouleaux)', unit: 'kg', value: 80, min: 10, max: 300, step: 5, status: 'H', note: 'Compensée par la tare (zéro).' },

  // --- Cellules de charge --------------------------------------------------
  { key: 'cellCap', group: 'Cellules de charge', label: 'Capacité nominale par cellule', unit: 'kg', value: 200, min: 50, max: 1000, step: 10, status: 'H', note: '2 cellules supposées (gauche / droite). Fabricant et référence à relever.' },
  { key: 'cellSens', group: 'Cellules de charge', label: 'Sensibilité', unit: 'mV/V', value: 2.0, min: 1, max: 3, step: 0.1, status: 'H', note: 'Valeur courante, fiche technique à obtenir.' },
  { key: 'cellExc', group: 'Cellules de charge', label: 'Tension d’alimentation', unit: 'V', value: 10, min: 5, max: 15, step: 0.5, status: 'H', note: 'À vérifier sur le schéma électrique.' },

  // --- Capteur de vitesse --------------------------------------------------
  { key: 'wheelDiam', group: 'Capteur de vitesse', label: 'Diamètre de la roue de mesure', unit: 'm', value: 0.15, min: 0.05, max: 0.5, step: 0.01, status: 'H', note: 'Type réel inconnu : roue + générateur d’impulsions supposé.' },
  { key: 'ppr', group: 'Capteur de vitesse', label: 'Impulsions par tour', unit: 'imp/tr', value: 200, min: 10, max: 2000, step: 10, status: 'H', note: 'Résolution à relever.' },
  { key: 'gateTime', group: 'Capteur de vitesse', label: 'Fenêtre de comptage', unit: 's', value: 0.2, min: 0.05, max: 1, step: 0.05, status: 'H', note: 'Choix du modèle, pas un paramètre constructeur documenté.' },

  // --- Contrôleur (modèle fonctionnel externe) -----------------------------
  { key: 'ctrlLw', group: 'Contrôleur (modèle)', label: 'Longueur effective de pesage configurée', unit: 'm', value: 2.4, min: 0.5, max: 6, step: 0.05, status: 'H', note: 'Doit correspondre à la géométrie réelle (ici n × entraxe). Un écart crée une erreur de débit.' },
  { key: 'ctrlTau', group: 'Contrôleur (modèle)', label: 'Constante du filtre de charge', unit: 's', value: 1.5, min: 0, max: 10, step: 0.1, status: 'H', note: 'Filtre passe-bas du 1er ordre. Algorithme du contrôleur réel non reproduit.' },
  { key: 'ctrlSpan', group: 'Contrôleur (modèle)', label: 'Facteur d’étalonnage (span)', unit: '', value: 1.0, min: 0.8, max: 1.2, step: 0.001, status: 'H', note: 'Correction issue d’un étalonnage.' },
  { key: 'ctrlCutoff', group: 'Contrôleur (modèle)', label: 'Seuil de suppression faible charge', unit: 'kg/m', value: 0.5, min: 0, max: 5, step: 0.1, status: 'H', note: 'En dessous, le débit est forcé à 0.' },
  { key: 'ctrlDmax', group: 'Contrôleur (modèle)', label: 'Seuil d’alarme débit haut', unit: 't/h', value: 300, min: 50, max: 2000, step: 10, status: 'H', note: 'Seuil indicatif, aucune valeur constructeur.' },
  { key: 'ctrlFallback', group: 'Contrôleur (modèle)', label: 'Vitesse de secours si perte capteur (0/1)', unit: '', value: 0, min: 0, max: 1, step: 1, status: 'H', note: 'Comportement du contrôleur réel à vérifier dans son manuel.' },
  { key: 'vNom', group: 'Contrôleur (modèle)', label: 'Vitesse nominale (secours)', unit: 'm/s', value: 2.0, min: 0.5, max: 5, step: 0.1, status: 'H', note: 'Utilisée seulement si la vitesse de secours est activée.' },

  // --- Matière --------------------------------------------------------------
  { key: 'density', group: 'Matière', label: 'Masse volumique apparente', unit: 't/m³', value: 1.0, min: 0.5, max: 2.0, step: 0.05, status: 'H', note: 'Sert uniquement au rendu 3D du tas de matière.' },

  // --- Simulation -----------------------------------------------------------
  { key: 'seed', group: 'Simulation', label: 'Graine aléatoire (rejeu)', unit: '', value: 1234, min: 1, max: 999999, step: 1, status: 'H', note: 'Même graine + même scénario = même résultat.' },
];

export function defaultParams() {
  const p = {};
  for (const d of PARAM_DEFS) p[d.key] = d.value;
  return p;
}

// Commandes et perturbations (réglées par l'opérateur du simulateur)
export function defaultInputs() {
  return {
    vSet: 2.0,        // consigne de vitesse, m/s
    qSet: 25,         // charge linéique au chargement, kg/m
    profile: 'constant', // constant | ramp | sine | lumps | irregular | empty | external
    qExt: 0,          // charge imposée par un convoyeur amont (profil external), kg/m
    running: true,    // marche convoyeur
    // perturbations
    vibAmp: 0,        // N, amplitude des vibrations sur le pont
    vibFreq: 12,      // Hz
    cellNoise: 0,     // % de la pleine échelle (écart-type)
    zeroDrift: 0,     // kg/min, dérive du zéro (cellule 1)
    cell1Gain: 0,     // %, erreur de gain cellule 1
    cell2Gain: 0,     // %, erreur de gain cellule 2
    cell2Fault: false,// cellule 2 hors service (signal 0)
    buildup: 0,       // kg, encrassement du pont peseur
    misalign: 0,      // m, décalage latéral de la bande
    slip: 0,          // %, glissement roue de mesure
    missPulses: 0,    // %, impulsions perdues
    speedLoss: false, // perte totale du signal vitesse
  };
}
