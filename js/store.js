// État partagé de l'interface (équivalent minimal d'un store Zustand) :
// la sélection d'un tag est la colonne vertébrale qui synchronise 3D, P&ID, graphe, tendances et équations.
const listeners = new Set();
export const store = {
  state: { sel: 'WIQ-101', section: 'overview' },
  set(patch) {
    const prev = this.state;
    this.state = { ...prev, ...patch };
    for (const fn of listeners) fn(this.state, prev);
  },
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};
export const select = tag => store.set({ sel: tag });
