// Player settings of one sport, kept in this browser. Unknown or broken values fall back to the defaults.
export { guessQuality } from '../../cricket/systems/settings.js';
const DEF = { quality: 'high', auto: true, quality0: false, time: 'morning', volume: 0.8, hand: 1, assist: 0.6, foot: 0.6, swing: false, fov: 0, sens: 1, invert: false, track: 1, calm: false, guide: true, ring: true, land: true, orange: false, adapt: true, clean: false, replay: true, level: 'intermediate', games: 3, to: 0, keys: {} };
export class Settings {
  constructor(sport) { this.key = `nita-${sport}-settings`; this.v = { ...DEF, to: 11, games: sport === 'tt' ? 5 : 3, time: sport === 'tt' ? 'morning' : 'golden' }; try { const o = JSON.parse(localStorage.getItem(this.key) || '{}'); for (const k in DEF) if (typeof o[k] === typeof DEF[k]) this.v[k] = o[k]; } catch { /* defaults */ } }
  save(o) { Object.assign(this.v, o); try { localStorage.setItem(this.key, JSON.stringify(this.v)); } catch { /* storage may be blocked */ } }
}
