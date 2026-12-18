// Fiches contextuelles des composants de la vue 3D
export const COMPONENTS = {
  frame: { name: 'Châssis métallique', text: 'Longerons et pieds du convoyeur. Supporte les stations porteuses et le pont peseur. Dimensions = hypothèses.' },
  belt: { name: 'Bande transporteuse', text: 'Brin porteur en auge (3 rouleaux). Sa masse linéique fait partie de la tare compensée par le zéro.' },
  head: { name: 'Tambour moteur (tête)', text: 'Entraînement de la bande. La vitesse réelle suit la consigne avec une constante de temps (hypothèse).' },
  tail: { name: 'Tambour de retour (queue)', text: 'Tambour de renvoi côté chargement.' },
  idlers: { name: 'Stations porteuses', text: 'Rouleaux porteurs fixes. Les deux stations qui encadrent le pont définissent la zone d’influence du pesage.' },
  ret: { name: 'Rouleaux de retour', text: 'Supportent le brin de retour.' },
  bridge: { name: 'Pont peseur', text: 'Cadre suspendu portant les rouleaux peseurs. Il transmet la charge (tare + matière) aux cellules. Longueur effective = n × entraxe (modèle).' },
  lc1: { name: 'Cellule de charge LC1 (gauche)', text: 'Pont de jauges : signal en mV proportionnel à l’effort. Référence, capacité et sensibilité à relever.' },
  lc2: { name: 'Cellule de charge LC2 (droite)', text: 'Pont de jauges : signal en mV proportionnel à l’effort. Référence, capacité et sensibilité à relever.' },
  speed: { name: 'Capteur de vitesse', text: 'Roue de mesure + générateur d’impulsions sur le brin de retour (type réel à identifier).' },
  ctrl: { name: 'Contrôleur INTECONT Tersus (modèle fonctionnel)', text: 'Acquisition, zéro, étalonnage, filtrage, débit Q×V×3,6, totalisation et alarmes. Modèle externe, pas le firmware Schenck.' },
  feed: { name: 'Trémie de chargement', text: 'Dépose la matière selon le profil de charge choisi.' },
  material: { name: 'Matière transportée', text: 'Charge linéique q(x,t) transportée sans glissement par la bande. Hauteur du tas déduite de la masse volumique apparente (hypothèse).' },
};

