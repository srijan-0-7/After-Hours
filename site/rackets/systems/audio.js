// Racket sounds, synthesised with the cricket game's tools and played through its mixer: rubber on ball, strings on cork, shoes on a sprung floor, a hall that answers.
import { BANK, CricketAudio, SCENES, clamp, contact, hiss, ring, thump, vary } from '../../cricket/systems/audio.js';
const X = (a) => Object.assign(a, { extra: true });
const NEW = {
  // table tennis: a hollow 2.7 g shell answers near 7 kHz on hard things, the blade's own note lies far lower
  pock: X([5, 0.16, (d, sr) => { ring(d, sr, 0, [[455, 0.7, 0.05], [905, 1, 0.042], [1540, 0.7, 0.03], [2650, 0.4, 0.02], [5900, 0.22, 0.012]], 0.03); hiss(d, sr, 0, { t60: 0.012, g: 0.8, f: 2100, q: 0.6 }); contact(d, sr, 0.16); }]),
  loop: X([4, 0.2, (d, sr) => { hiss(d, sr, 0, { a: 0.002, t60: 0.05, g: 1.5, f: 2400, f1: 1300, q: 1.1 }); ring(d, sr, 0, [[430, 0.5, 0.05], [880, 0.55, 0.04], [1500, 0.35, 0.03]], 0.03); contact(d, sr, 0.5); }]),
  tick: X([5, 0.12, (d, sr) => { ring(d, sr, 0, [[1180, 0.8, 0.03], [2360, 0.9, 0.024], [4100, 0.55, 0.018], [6900, 0.6, 0.014]], 0.03); hiss(d, sr, 0, { t60: 0.008, g: 0.7, f: 4200, q: 0.6 }); contact(d, sr, 0.09); }]),
  floorTick: X([4, 0.12, (d, sr) => { ring(d, sr, 0, [[690, 0.7, 0.03], [1380, 0.7, 0.025], [3300, 0.4, 0.016], [6200, 0.3, 0.01]], 0.05); thump(d, sr, 0, 210, 120, 0.04, 0.4); contact(d, sr, 0.18); }]),
  netTT: X([3, 0.26, (d, sr) => { hiss(d, sr, 0, { a: 0.004, t60: 0.13, g: 0.7, f: 900, f1: 500, q: 0.6, type: 'low' }); ring(d, sr, 0.003, [[260, 0.4, 0.07], [540, 0.25, 0.05]], 0.05); }]),
  // badminton: strings ring near 1.1 kHz, the cork cracks, feathers hiss
  ping: X([5, 0.3, (d, sr) => { ring(d, sr, 0, [[1080, 1, 0.1], [1630, 0.7, 0.07], [2260, 0.6, 0.055], [3380, 0.4, 0.035], [5200, 0.25, 0.02]], 0.025); hiss(d, sr, 0, { t60: 0.012, g: 1.1, f: 3000, q: 0.5 }); thump(d, sr, 0, 260, 150, 0.05, 0.4); contact(d, sr, 0.1); }]),
  crackB: X([4, 0.34, (d, sr) => { ring(d, sr, 0, [[760, 0.9, 0.12], [1130, 1, 0.1], [1720, 0.9, 0.07], [2500, 0.8, 0.05], [4100, 0.6, 0.03], [7000, 0.3, 0.015]], 0.025); hiss(d, sr, 0, { t60: 0.016, g: 2, f: 3600, q: 0.45 }); hiss(d, sr, 0.001, { t60: 0.05, g: 0.5, f: 1500, q: 0.6 }); thump(d, sr, 0, 210, 95, 0.09, 0.9); contact(d, sr, 0.05); }]),
  dab: X([4, 0.16, (d, sr) => { ring(d, sr, 0, [[940, 0.8, 0.05], [1480, 0.6, 0.04], [2100, 0.35, 0.03]], 0.04); hiss(d, sr, 0, { t60: 0.02, g: 0.5, f: 1600, q: 0.6 }); contact(d, sr, 0.5); }]),
  cork: X([4, 0.16, (d, sr) => { ring(d, sr, 0, [[520, 0.8, 0.035], [1240, 0.5, 0.025]], 0.06); thump(d, sr, 0, 170, 110, 0.05, 0.6); hiss(d, sr, 0.004, { a: 0.004, t60: 0.06, g: 0.3, f: 4200, q: 0.6 }); contact(d, sr, 0.4); }]),
  whip: X([4, 0.3, (d, sr) => { hiss(d, sr, 0, { a: 0.07, t60: 0.16, g: 1, f: 900, f1: 2600, q: 1.6 }); }]),
  // rubber soles
  squeak: X([5, 0.22, (d, sr) => { const f0 = 1500 * vary(0.25), n = 0.13 * sr | 0; let ph = 0; for (let i = 0; i < n; i++) { const u = i / n, f = f0 * (1 + 0.35 * u + 0.03 * Math.sin(u * 190)); ph += f / sr; const s = 2 * (ph % 1) - 1; d[i] += Math.tanh(s * 1.5) * Math.min(1, u * 14) * (1 - u) ** 1.4 * 0.7; } hiss(d, sr, 0, { a: 0.004, t60: 0.1, g: 0.5, f: 2400, q: 1.5 }); }]),
  sole: X([5, 0.14, (d, sr) => { thump(d, sr, 0, 130, 70, 0.07, 1); hiss(d, sr, 0, { t60: 0.03, g: 0.5, f: 1200, q: 0.5 }); contact(d, sr, 0.8); }]),
  robot: X([3, 0.22, (d, sr) => { thump(d, sr, 0, 240, 120, 0.06, 0.7); hiss(d, sr, 0, { a: 0.01, t60: 0.12, g: 0.7, f: 700, f1: 1900, q: 1.4 }); ring(d, sr, 0.012, [[640, 0.4, 0.05], [1290, 0.3, 0.04]], 0.04); }]),
  whistle: X([2, 0.5, (d, sr) => { let ph = 0; for (let i = 0; i < 0.42 * sr; i++) { const u = i / (0.42 * sr), f = 2650 + 90 * Math.sin(u * 6.283 * 16); ph += f / sr; d[i] += (Math.sin(ph * 6.2832) * 0.7 + Math.sin(ph * 12.566) * 0.18) * Math.min(1, u * 18) * Math.min(1, (1 - u) * 9); } hiss(d, sr, 0, { a: 0.02, t60: 0.4, g: 0.18, f: 2700, q: 2 }); }]),
  point: X([1, 0.4, (d, sr) => { ring(d, sr, 0, [[660, 0.8, 0.22], [1320, 0.25, 0.14]], 0); ring(d, sr, 0.09, [[990, 0.8, 0.26], [1980, 0.2, 0.15]], 0); }]),
  lost: X([1, 0.4, (d, sr) => { ring(d, sr, 0, [[392, 0.8, 0.2], [784, 0.2, 0.12]], 0); ring(d, sr, 0.1, [[294, 0.9, 0.26], [588, 0.2, 0.14]], 0); }]),
  chime: X([1, 0.9, (d, sr) => { [523, 659, 784, 1047].forEach((f, i) => ring(d, sr, i * 0.085, [[f, 0.7, 0.45], [f * 2, 0.2, 0.25]], 0)); }]),
};
Object.assign(BANK, NEW);
const SHARED = ['tap', 'tok', 'jar', 'claps', 'cheer', 'groan', 'murmur', 'wind', 'bird', 'bell', 'swish', 'pass', 'insects'].filter((k) => BANK[k]);
const IN = { morning: { wind: 0.2, insects: 0, campus: 0.25, birds: 0.7, bells: 0 }, golden: { wind: 0.2, insects: 0, campus: 0.4, birds: 0.35, bells: 0 }, night: { wind: 0.15, insects: 0.3, campus: 0.12, birds: 0, bells: 0 }, christmas: { wind: 0.15, insects: 0, campus: 0.4, birds: 0, bells: 0.8 } };
void SCENES;
export class RacketAudio extends CricketAudio {
  constructor(ctx, o) { super(ctx, { ...o, from: import.meta.url, only: [...Object.keys(NEW), ...SHARED] }); this.sport = o.sport; }
  /** A big hall: early slaps from the walls and roof, then a second of blurred tail. */
  _ground() {
    const c = this.ctx, sr = c.sampleRate, n = sr * 1.25 | 0, b = c.createBuffer(2, n, sr); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (const [t, g, f] of [[0.011, 0.1, 5200], [0.023, 0.08, 4200], [0.041, 0.075, 3600], [0.057, 0.055, 3000], [0.083, 0.05, 2600]]) hiss(d, sr, t + ch * 0.0021, { a: 0.0008, t60: 0.03, g, f, type: 'low' }); let y = 0; for (let i = 0.02 * sr | 0; i < n; i++) { const t = i / sr; y += (Math.random() * 2 - 1 - y) * (0.5 * Math.exp(-t * 2.2) + 0.08); d[i] += y * 0.05 * Math.exp(-6.9 * t / 1.15) * Math.min(1, t * 25); } } return b;
  }
  ambience(time) { super.ambience(time); if (this.dead) return; this.scene = IN[time] || IN.morning; const T = { wind: 0.1, insects: 0.02, campus: 0.05 }; for (const k in T) this.layers[k]?.gain.setTargetAtTime(this.scene[k] * T[k], this.ctx.currentTime, 0.8); }
  ui(kind) { if (kind !== 'win' && kind !== 'point' && kind !== 'lost') return super.ui(kind); if (this._on()) this._play(null, [[{ win: 'chime', point: 'point', lost: 'lost' }[kind], kind === 'win' ? 0.35 : 0.2, 1]], { pr: 4, wet: 0.1 }); }
  _where(id) { const p = this.state?.pl?.[id]; return p ? [p.x, 0.1, p.z] : null; }
  event(e, l) {
    if (this.dead || !e) return; if (l) this._listen(l); if (!this._on()) return; const p = e.p || this._where(e.id), tt = this.sport === 'tt';
    if (e.type === 'hit') { const k = clamp(e.kmh / (tt ? 75 : 260), 0.06, 1.15), late = Math.abs(e.e || 0), dull = 1 - Math.min(0.45, late * 3); if (tt) { const s = clamp(e.rpm / 4200, 0, 1) * (/Loop|Topspin|Chop|Push|Serve/.test(e.name) ? 1 : 0.3); this._play(p, [['pock', (0.2 + 0.75 * k) * (1 - 0.45 * s), (0.92 + 0.14 * k) * vary(0.04), (1800 + 13000 * k) * dull], ['loop', 0.14 + 0.5 * s * (0.4 + k), vary(0.06), 2500 + 9000 * k]], { pr: 5, ref: 2.6, wet: 0.24, now: true }); } else if (/Smash/.test(e.name)) this._play(p, [['crackB', 0.5 + 0.55 * k, vary(0.03) * (0.94 + 0.1 * k), 16000 * dull], ['ping', 0.25, 1, 9000 * dull]], { pr: 6, ref: 4, wet: 0.42, now: true }); else if (/Net|Drop|Block|Low/.test(e.name)) this._play(p, [['dab', 0.3 + 0.35 * k, vary(0.05), 5200 * dull]], { pr: 5, ref: 3, wet: 0.2, now: true }); else this._play(p, [['ping', 0.3 + 0.65 * k, vary(0.04), (3500 + 11000 * k) * dull]], { pr: 5, ref: 3.6, wet: 0.3, now: true }); if (!tt || k > 0.6) this._play(p, [['whip', 0.05 + 0.2 * k, 0.8 + 0.5 * k]], { pr: 1, now: true }); return; }
    switch (e.type) {
      case 'swing': if (e.air) this._play(p, [['whip', tt ? 0.12 : 0.24, vary(0.08)]], { pr: 1 }); break;
      case 'table': if (this._every('table', 0.02)) this._play(p, [['tick', clamp(0.16 + e.v / 7, 0.1, 0.95), vary(0.03) * (e.edge ? 1.25 : 1), 3500 + 2600 * e.v]], { pr: 4, ref: 2.4, wet: 0.2 }); break;
      case 'floor': if (this._every('floor', 0.05)) this._play(p, [[tt ? 'floorTick' : 'cork', clamp(0.1 + (e.v || 3) / 10, 0.05, 0.7), vary(0.05)]], { pr: 2, ref: 3 }); break;
      case 'net': case 'cord': this._play(p, [['netTT', tt ? 0.5 : 0.7, tt ? 1 : 0.75]], { pr: 3, ref: 3 }); break;
      case 'feed': this._play(p, [['robot', 0.4, vary(0.03)]], { pr: 2, ref: 3 }); break;
      case 'jump': this._play(p, [['sole', 0.4, 1.1], ['squeak', 0.12, vary(0.1)]], { pr: 1 }); break;
      case 'land': this._play(p, [['sole', 0.75, 0.85]], { pr: 2 }); break;
      case 'toss': this._play(p, [['tap', 0.15, 1.3]], { pr: 1 }); break;
      case 'wall': this._play(p, [['cork', 0.3, 0.9]], { pr: 1 }); break;
      case 'match': this._play([4, 1.5, 0], [['whistle', 0.3, 1]], { pr: 5, ref: 6, wet: 0.5 }); break;
      default:
    }
  }
  /** Steps and squeaks that follow the real speed of the feet. */
  feet(pl, dt) { if (!this._on()) return; for (const p of pl) { const f = (this.ft ||= {})[p.id] ||= { d: 0, vx: 0, vz: 0 }, v = Math.hypot(p.vx, p.vz), a = Math.hypot(p.vx - f.vx, p.vz - f.vz); f.d += v * dt; f.vx += (p.vx - f.vx) * Math.min(1, dt * 9); f.vz += (p.vz - f.vz) * Math.min(1, dt * 9); if (p.y > 0) continue; if (f.d > 0.82) { f.d = 0; this._play([p.x, 0.05, p.z], [['sole', clamp(v / 9, 0.08, 0.5), vary(0.1)]], { pr: 0, ref: 2.6, wet: 0.2 }); } if (a > 2.7 && v > 0.8 && this._every('sq' + p.id, 0.42)) this._play([p.x, 0.05, p.z], [['squeak', clamp(a / 26, 0.05, 0.22), vary(0.12)]], { pr: 0, ref: 3, wet: 0.35 }); } }
}
