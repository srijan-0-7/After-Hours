// Player settings, kept in this browser. Unknown or broken values fall back to the defaults.
const KEY = 'nita-cricket-settings', DEF = { quality: 'high', auto: true, quality0: false, time: 'golden', volume: 0.8, hand: 1, assist: 0.6, pitch: 'balanced', ball: 'red', bat: 'classic', gloves: 'navy', fov: 57, sens: 1, track: true, view: 'shoulder', card: false, helmet: false, calm: false, stroke: 'click', swipe: 1, autoRun: false, adapt: true, clean: false, replay: true, keys: {} };
export class Settings { constructor() { this.v = { ...DEF }; try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in DEF) if (typeof o[k] === typeof DEF[k]) this.v[k] = o[k]; } catch {} } save(o) { Object.assign(this.v, o); try { localStorage.setItem(KEY, JSON.stringify(this.v)); } catch {} } }

/** A first quality level from what the browser says about the graphics chip. adapt() in game.js corrects a wrong guess. */
export function guessQuality() {
  const D = globalThis.NitaPad?.device; if (globalThis.NitaPad?.hdr?.() === false || D?.low) return 'low'; if (D?.touch) return 'medium'; // a phone is held to a phone's budget, whatever its chip is called
  try { const g = document.createElement('canvas').getContext('webgl'), e = g?.getExtension('WEBGL_debug_renderer_info'), n = e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; g?.getExtension('WEBGL_lose_context')?.loseContext(); if (/swiftshader|llvmpipe|basic render/i.test(n)) return 'low'; if (/nvidia|geforce|rtx|gtx|radeon (rx|pro)|apple (?:gpu|[am]\d)/i.test(n)) return 'high'; return 'medium'; } catch { return 'medium'; }
}
