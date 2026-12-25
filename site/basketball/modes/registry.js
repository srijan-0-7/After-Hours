// id -> factory. Separate file so a mode module can register itself without an import cycle.
const F = new Map();
/** register('horse', (id, world, opts) => mode) */
export function register(id, factory) { F.set(id, factory); }
export const has = (id) => F.has(id);
export const ids = () => [...F.keys()];
export function make(id, world, opts) { const f = F.get(id); if (!f) throw new Error('Unknown basketball mode: ' + id); return f(id, world, opts || {}); }
