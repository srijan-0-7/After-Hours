// All cricket sound, synthesised. Buffers are rendered once per variation and mixed per event. The AudioContext belongs to the
// campus: this class only stops and disconnects nodes it made itself. With no context every call is a silent no-op.
import { PITCH, GROUND } from '../core/config.js';

const MAX_VOICES = 36, SOUND = 343, VOICE_RATE = 24000, TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const vary = k => 1 + (Math.random() * 2 - 1) * k;
const smooth = (v, a, b) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

// 0..1 per layer: wind in the trees, insects, faint campus voices, chance of a bird, chance of a bell
const SCENES = {
  morning:   { wind: .5, insects: .06, campus: .3, birds: 1, bells: 0 },
  afternoon: { wind: .8, insects: .1, campus: .7, birds: .35, bells: 0 },
  golden:    { wind: .6, insects: .25, campus: .7, birds: .8, bells: 0 },
  blue:      { wind: .5, insects: .75, campus: .5, birds: .2, bells: 0 },
  night:     { wind: .4, insects: 1, campus: .3, birds: 0, bells: 0 },
  christmas: { wind: .4, insects: .2, campus: .6, birds: 0, bells: 1 },
};
const TOP = { wind: .13, insects: .04, campus: .07 };
const AH = [760, 1180, 2550], OH = [520, 860, 2400], EH = [600, 1750, 2500], UH = [600, 1080, 2400];

// ---------- offline synthesis into Float32Arrays ----------
/** Struck modes: each [hz, level, seconds to -60 dB]. */
function ring(d, sr, t0, modes, detune = 0) {
  const i0 = Math.round(t0 * sr);
  for (const [f0, g, t60] of modes) {
    const w = TAU * f0 * vary(detune) / sr, r = Math.pow(.001, 1 / (t60 * sr)), a = 2 * r * Math.cos(w), b = r * r;
    let y1 = 0, y2 = -g * Math.sin(w) / b;
    for (let i = i0, n = Math.min(d.length, i0 + t60 * 1.3 * sr | 0); i < n; i++) { const y = a * y1 - b * y2; y2 = y1; y1 = y; d[i] += y; }
  }
}
/** Filtered noise with a linear attack and exponential decay. `f1` sweeps the filter. */
function hiss(d, sr, t0, { a = .0005, t60 = .05, g = 1, f = 1000, f1 = f, q = .7, type = 'band' }) {
  const i0 = Math.max(0, Math.round(t0 * sr)), n = Math.min(d.length - i0, Math.ceil((a + t60 * 1.2) * sr)), k = Math.log(.001) / (t60 * sr);
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < n; i++) {
    if (i % 32 === 0 && (i === 0 || f1 !== f)) {
      const w = TAU * Math.min(sr * .46, f * Math.pow(f1 / f, i / n)) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), z = 1 / (1 + al);
      if (type === 'low') { b1 = (1 - c) * z; b0 = b2 = b1 / 2; } else if (type === 'high') { b1 = -(1 + c) * z; b0 = b2 = -b1 / 2; } else { b0 = al * z; b1 = 0; b2 = -b0; }
      a1 = -2 * c * z; a2 = (1 - al) * z;
    }
    const x = Math.random() * 2 - 1, y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    const t = i / sr;
    d[i0 + i] += y * g * (t < a ? t / a : Math.exp(k * (i - a * sr)));
  }
}
/** A pitch-dropping thump: the felt part of an impact. */
function thump(d, sr, t0, f, f1, t60, g) {
  const i0 = Math.round(t0 * sr), n = Math.min(d.length - i0, t60 * 1.2 * sr | 0);
  let ph = 0;
  for (let i = 0; i < n; i++) { const u = i / n; ph += TAU * (f1 + (f - f1) * Math.exp(-6 * u)) / sr; d[i0 + i] += Math.sin(ph) * g * Math.exp(-6.9 * i / (t60 * sr)) * Math.min(1, i / (.0008 * sr)); }
}
/** Contact time: a longer touch rounds the attack off, exactly as a softer ball does. */
function contact(d, sr, ms) {
  const n = Math.max(1, Math.round(ms * sr / 1000));
  for (let pass = 0; pass < 2; pass++) {
    const old = new Float32Array(n);
    let sum = 0;
    for (let i = 0; i < d.length; i++) { const k = i % n; sum += d[i] - old[k]; old[k] = d[i]; d[i] = sum / n; }
  }
}
/** One human voice: a rough glottal pulse through three formants. f0(u), amp(u) with u = 0..1 over the length. */
function voice(L, R, sr, t0, len, { f0, amp, from, to = from, breath = .12, pan = .5, size = 1, rough = .02 }) {
  const i0 = Math.round(t0 * sr), n = Math.round(len * sr), st = [0, 0, 0, 0, 0, 0], co = new Float64Array(9), gl = Math.cos(pan * Math.PI / 2), gr = Math.sin(pan * Math.PI / 2);
  let ph = Math.random(), jit = 0, low = 0;
  const vib = rnd(4.5, 6.5), vp = rnd(0, TAU);
  for (let i = 0; i < n; i++) {
    const j = i0 + i;
    if (j >= L.length) break;
    const u = i / n;
    if (i % 64 === 0) {
      for (let k = 0; k < 3; k++) {
        const f = (from[k] + (to[k] - from[k]) * u) * size, w = TAU * f / sr, r = Math.exp(-Math.PI * (70 + f * .055) / sr);
        co[k * 3] = 2 * r * Math.cos(w); co[k * 3 + 1] = r * r; co[k * 3 + 2] = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos(2 * w) + r * r);
      }
      jit = jit * .7 + (Math.random() - .5) * rough;
    }
    ph += f0(u) * (1 + jit + .012 * Math.sin(vp + TAU * vib * i / sr)) / sr;
    if (ph >= 1) ph -= 1;
    const a = amp(u), nse = Math.random() * 2 - 1;
    low += ((ph < .6 ? 1 - ph / .3 : -1) + nse * breath - low) * .55;
    let s = 0;
    for (let k = 0; k < 3; k++) { const y = co[k * 3] * st[k * 2] - co[k * 3 + 1] * st[k * 2 + 1] + low * co[k * 3 + 2]; st[k * 2 + 1] = st[k * 2]; st[k * 2] = y; s += y * (k === 0 ? 1 : k === 1 ? .8 : .45); }
    s *= a; L[j] += s * gl; R[j] += s * gr;
  }
}
function level(chs, peak = .9, fade = .004) {
  let m = 0;
  for (const d of chs) for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > m) m = v; }
  const k = m ? peak / m : 0, n = chs[0].length, e = Math.min(n, fade * 48000 | 0);
  for (const d of chs) for (let i = 0; i < n; i++) d[i] *= k * (i > n - e ? (n - i) / e : 1);
}
/** Overlaps the last `x` samples onto the first ones so a loop has no seam. */
function seam(d, n, x) { const o = new Float32Array(n); for (let i = 0; i < n; i++) { const u = i / x; o[i] = u < 1 ? d[i] * Math.sin(u * Math.PI / 2) + d[n + i] * Math.cos(u * Math.PI / 2) : d[i]; } return o; }

const bump = (a, r) => u => Math.min(1, u / a) * Math.min(1, (1 - u) / r);
function group(L, R, sr, n, spread, make) { for (let i = 0; i < n; i++) { const o = make(i); voice(L, R, sr, rnd(0, spread), o.len, { pan: rnd(.08, .92), size: rnd(.94, 1.16), ...o }); } }
const male = () => (Math.random() < .72 ? rnd(.85, 1.2) : rnd(1.5, 1.85));

// name: [variations, seconds, render(L, sr, R), channels, sample rate]
const BANK = {
  // willow: body = the blade ringing, crack = leather on the face, tok = the same wood barely woken, jar = shock running up the handle
  body: [4, .42, (d, sr) => {
    ring(d, sr, 0, [[172, .55, .24], [268, .6, .23], [421, .95, .2], [655, .8, .15], [948, .55, .11], [1390, .34, .075]], .025);
    thump(d, sr, 0, 150, 84, .14, .6); contact(d, sr, .3);
  }],
  crack: [5, .24, (d, sr) => {
    ring(d, sr, 0, [[655, .5, .11], [1010, .9, .1], [1460, 1, .085], [2080, .85, .06], [2890, .75, .045], [3950, .42, .028], [5400, .25, .018]], .03);
    hiss(d, sr, 0, { t60: .014, g: 1.5, f: 2600, q: .5 }); hiss(d, sr, 0, { t60: .007, g: 1.5, f: 5200, type: 'high' }); contact(d, sr, .05);
  }],
  tok: [4, .2, (d, sr) => {
    ring(d, sr, 0, [[196, .8, .11], [318, 1, .1], [506, .7, .075], [780, .3, .05]], .04);
    thump(d, sr, 0, 130, 90, .08, .5); hiss(d, sr, 0, { t60: .02, g: .5, f: 700, type: 'low' }); contact(d, sr, 1.1);
  }],
  jar: [3, .5, (d, sr) => {
    const e = new Float32Array(d.length);
    ring(e, sr, 0, [[118, 1, .42], [236, .5, .3], [387, .55, .24], [402, .4, .22]], .02);
    for (let i = 0; i < d.length; i++) d[i] = Math.tanh(e[i] * 2.2) * (.72 + .28 * Math.sin(TAU * 58 * i / sr));
    contact(d, sr, .5);
  }],
  nick: [5, .1, (d, sr) => {
    ring(d, sr, 0, [[2650, .7, .03], [3720, 1, .026], [4980, .8, .02], [6900, .45, .013]], .06);
    hiss(d, sr, 0, { t60: .014, g: 1.8, f: 5200, q: .8 }); hiss(d, sr, .004, { t60: .03, g: .5, f: 3600, type: 'high' });
  }],
  toe: [3, .3, (d, sr) => {
    ring(d, sr, 0, [[148, .7, .14], [306, 1, .16], [462, .85, .12], [1120, .6, .06], [1730, .3, .04]], .04);
    hiss(d, sr, 0, { t60: .02, g: 1, f: 900, q: .8 }); hiss(d, sr, .012, { t60: .05, g: .35, f: 1700, q: 3 }); contact(d, sr, .5);
  }],
  tennis: [3, .28, (d, sr) => {
    ring(d, sr, 0, [[228, .6, .12], [452, 1, .15], [905, .55, .09], [1310, .4, .06], [2150, .2, .04]], .04);
    thump(d, sr, 0, 210, 130, .1, .6); hiss(d, sr, 0, { t60: .03, g: .45, f: 1300, q: .6 }); contact(d, sr, .8);
  }],
  taped: [3, .24, (d, sr) => {
    ring(d, sr, 0, [[244, .6, .11], [505, .9, .12], [1090, .6, .07], [1840, .4, .04]], .04);
    thump(d, sr, 0, 190, 115, .1, .6); hiss(d, sr, 0, { t60: .018, g: 1.4, f: 2300, q: .6 }); contact(d, sr, .3);
  }],

  clay: [4, .2, (d, sr) => { thump(d, sr, 0, 190, 92, .08, .7); ring(d, sr, 0, [[340, .6, .05], [610, .55, .04], [1080, .35, .03]], .08); hiss(d, sr, 0, { t60: .024, g: 2.6, f: 1700, q: .5 }); hiss(d, sr, .006, { a: .004, t60: .09, g: .3, f: 3200, q: .7 }); contact(d, sr, .3); }],
  grass: [4, .2, (d, sr) => { thump(d, sr, 0, 120, 70, .08, 1); hiss(d, sr, 0, { a: .003, t60: .05, g: .9, f: 700, q: .5 }); hiss(d, sr, .004, { a: .008, t60: .13, g: .4, f: 3800, q: .6 }); }],
  glove: [4, .24, (d, sr) => { thump(d, sr, 0, 165, 78, .11, 1); hiss(d, sr, 0, { t60: .03, g: 2.6, f: 950, q: .7 }); hiss(d, sr, .003, { t60: .055, g: 1.1, f: 2100, q: .8 }); hiss(d, sr, .035, { t60: .04, g: .3, f: 800, q: 1 }); contact(d, sr, .15); }],
  hands: [4, .14, (d, sr) => { thump(d, sr, 0, 230, 130, .05, .5); hiss(d, sr, 0, { t60: .03, g: 2.4, f: 1250, q: .9 }); hiss(d, sr, .002, { t60: .02, g: .8, f: 2800, q: .8 }); }],
  pad: [3, .28, (d, sr) => { thump(d, sr, 0, 128, 62, .15, 1.2); hiss(d, sr, 0, { t60: .05, g: 1.3, f: 480, q: .6 }); ring(d, sr, 0, [[236, .4, .07], [371, .25, .05]], .06); hiss(d, sr, .028, { a: .002, t60: .05, g: .5, f: 900, q: .8 }); contact(d, sr, .5); }],

  stump: [4, .5, (d, sr) => {
    ring(d, sr, 0, [[430, .6, .12], [905, 1, .13], [1480, .7, .09], [2360, .5, .06], [3700, .3, .035]], .04);
    hiss(d, sr, 0, { t60: .014, g: 1.6, f: 2600, q: .5 }); thump(d, sr, 0, 170, 90, .1, .5);
    for (let i = 0, t = rnd(.03, .05), g = .55; i < 6; i++) { ring(d, sr, t, [[840 * vary(.16), g, .07], [1530 * vary(.14), g * .7, .05], [2700 * vary(.1), g * .4, .03]]); t += rnd(.03, .075); g *= .74; }
  }],
  bails: [4, .95, (d, sr) => {
    for (let b = 0; b < 2; b++) {
      const f = rnd(2300, 3100);
      let t = rnd(0, .05), g = .8, gap = rnd(.16, .22);
      ring(d, sr, t, [[f, g, .05], [f * 1.72, g * .6, .03], [f * 2.6, g * .3, .02]]);
      t += rnd(.3, .4);
      for (let i = 0; i < 5; i++) { ring(d, sr, t, [[f * .82 * vary(.05), g * .7, .035], [f * 1.5 * vary(.05), g * .4, .022]]); hiss(d, sr, t, { t60: .012, g: g * .5, f: 1900 }); t += gap; gap *= .5; g *= .6; }
    }
  }],
  tap: [5, .16, (d, sr) => { ring(d, sr, 0, [[287, .8, .07], [540, .7, .055], [990, .35, .035]], .06); thump(d, sr, 0, 120, 80, .06, .7); hiss(d, sr, 0, { t60: .014, g: .9, f: 1500, q: .5 }); hiss(d, sr, .004, { t60: .05, g: .16, f: 3800, q: .7 }); contact(d, sr, .4); }],
  stepClay: [6, .2, (d, sr) => { thump(d, sr, 0, 95, 58, .07, 1); hiss(d, sr, 0, { a: .004, t60: .05, g: .8, f: 900 * vary(.2), q: .6 }); for (let i = 0; i < 5; i++) hiss(d, sr, rnd(.01, .09), { t60: rnd(.01, .025), g: rnd(.15, .4), f: rnd(1800, 4200), q: 1.4 }); }],
  stepGrass: [6, .22, (d, sr) => { thump(d, sr, 0, 78, 50, .07, .8); hiss(d, sr, 0, { a: .02, t60: .1, g: .7, f: 1500 * vary(.2), q: .5 }); hiss(d, sr, rnd(.03, .05), { a: .015, t60: .08, g: .4, f: 4200 * vary(.2), q: .7 }); }],
  slide: [2, .75, (d, sr) => { for (let i = 0; i < 70; i++) { const u = i / 70; hiss(d, sr, u * .55, { a: .004, t60: rnd(.02, .06), g: (1 - u * .8) * rnd(.4, 1), f: rnd(1100, 2900), q: 1.1 }); } ring(d, sr, 0, [[310, .3, .06], [580, .2, .05]], .05); }],
  rope: [3, .4, (d, sr) => { thump(d, sr, 0, 112, 60, .14, 1.1); hiss(d, sr, 0, { t60: .06, g: 1.2, f: 420, q: .6 }); hiss(d, sr, .02, { a: .02, t60: .16, g: .4, f: 2300, f1: 1100, q: .7 }); }],
  swish: [4, .34, (d, sr) => { hiss(d, sr, 0, { a: .12, t60: .15, g: 1, f: 380, f1: 1250, q: 1.3 }); hiss(d, sr, .03, { a: .1, t60: .1, g: .35, f: 1500, f1: 2600, q: 1 }); }],
  pass: [3, .3, (d, sr) => { hiss(d, sr, 0, { a: .055, t60: .17, g: 1, f: 2300, f1: 620, q: 1.2 }); hiss(d, sr, .02, { a: .035, t60: .07, g: .4, f: 5200, f1: 2600, q: .9 }); }],

  bird: [6, 1.1, (d, sr) => {
    const kind = Math.random() * 3 | 0, f = [3300, 2300, 4300][kind] * vary(.12), n = [4, 2, 7][kind];
    for (let i = 0; i < n; i++) {
      const i0 = (i * [.17, .38, .1][kind] * vary(.05) + .01) * sr | 0, m = [.09, .27, .05][kind] * sr | 0;
      let ph = 0;
      for (let j = 0; j < m && i0 + j < d.length; j++) { const u = j / m; ph += TAU * f * (kind === 1 ? 1 + .32 * Math.sin(u * Math.PI) - .12 * i : kind ? 1.15 - .3 * u : .85 + .35 * u) / sr; d[i0 + j] += (Math.sin(ph) + .12 * Math.sin(2 * ph)) * Math.sin(u * Math.PI) ** 1.4 * (.6 + .4 * Math.sin(i * 2.1 + 1)); }
    }
  }],
  bell: [3, 1.6, (d, sr) => { const f = [1047, 1319, 1568][Math.random() * 3 | 0]; for (let i = 0; i < 3; i++) ring(d, sr, i * .21, [[f * (i === 1 ? 1.25 : 1), .5, 1.3], [f * 2.76, .22, .6], [f * 5.4, .1, .3]], .002); }],

  // people: overlapping voices on open vowels, never words
  cheer: [3, 2.5, (L, sr, R) => {
    group(L, R, sr, 17, .3, () => { const p = 215 * male(), up = rnd(1.25, 1.6); return { len: rnd(1.3, 2.1), f0: u => p * (1 + (up - 1) * Math.min(1, u * 4) - .25 * u * u), amp: bump(.07, .55), from: EH, to: AH, breath: .5, rough: .05 }; });
    hiss(L, sr, 0, { a: .3, t60: 2.6, g: .05, f: 1700, q: .6 }); hiss(R, sr, 0, { a: .3, t60: 2.6, g: .05, f: 1800, q: .6 });
    for (let i = 0; i < 2; i++) { const t0 = rnd(.3, 1), f = rnd(1900, 2500), D = i ? L : R; let ph = 0; for (let j = 0, m = .36 * sr | 0; j < m; j++) { const u = j / m; ph += TAU * f * (1 + .3 * Math.sin(u * Math.PI) ** 2) / sr; const k = (t0 * sr | 0) + j; if (k < D.length) D[k] += Math.sin(ph) * .035 * Math.sin(u * Math.PI); } }
  }, 2, VOICE_RATE],
  groan: [2, 1.9, (L, sr, R) => group(L, R, sr, 14, .22, () => { const p = 185 * male(); return { len: rnd(1, 1.55), f0: u => p * (1.12 - .42 * u), amp: bump(.12, .7), from: UH, to: OH, breath: .4, rough: .03 }; }), 2, VOICE_RATE],
  appeal: [3, 1.6, (L, sr, R) => group(L, R, sr, 6, .09, () => { const p = 235 * male(), at = rnd(.2, .26); return { len: rnd(1.05, 1.35), f0: u => p * (u < at ? 1 + .15 * u / at : 1.5 - .16 * u), amp: u => (u < at ? .75 : 1) * (Math.abs(u - at) < .025 ? .25 : 1) * bump(.03, .35)(u), from: AH, to: EH, breath: .3, rough: .05 }; }), 2, VOICE_RATE],
  murmur: [1, 9, (L, sr, R) => {
    for (let i = 0; i < 11; i++) {
      const p = 128 * male(), pan = rnd(.05, .95), size = rnd(.92, 1.15);
      for (let t = rnd(0, .8); t < 8.8;) {
        const V = [AH, OH, EH, UH], w = V[Math.random() * 4 | 0], q = V[Math.random() * 4 | 0], l = rnd(.11, .26), k = rnd(.86, 1.2), g = rnd(.35, 1);
        voice(L, R, sr, t, l, { f0: u => p * k * (1.06 - .12 * u), amp: u => g * Math.sin(u * Math.PI), from: w, to: q, pan, size, breath: .25 });
        t += l + (Math.random() < .16 ? rnd(.35, 1.5) : rnd(.01, .07));
      }
    }
  }, 2, VOICE_RATE, 1],
  claps: [2, 3, (L, sr, R) => {
    for (let i = 0; i < 16; i++) {
      const gap = rnd(.2, .29), f = rnd(950, 1750), pan = rnd(.1, .9), g = rnd(.5, 1), e = new Float32Array(L.length), end = rnd(1.7, 2.8);
      for (let t = rnd(0, .4); t < end; t += gap * vary(.07)) hiss(e, sr, t, { t60: .024, g: g * (1 - .6 * t / 3), f: f * vary(.06), q: 1.6 });
      for (let j = 0; j < e.length; j++) { L[j] += e[j] * Math.cos(pan * 1.57); R[j] += e[j] * Math.sin(pan * 1.57); }
    }
  }, 2, VOICE_RATE],
  yes: [2, .3, (L, sr, R) => { const p = 225 * vary(.08); voice(L, R, sr, 0, .24, { f0: u => p * (1 + .3 * u), amp: bump(.06, .4), from: EH, breath: .25 }); }, 2, VOICE_RATE],
  no: [2, .42, (L, sr, R) => { const p = 255 * vary(.08); voice(L, R, sr, 0, .36, { f0: u => p * (1.1 - .32 * u), amp: bump(.05, .5), from: OH, breath: .25 }); }, 2, VOICE_RATE],
  wait: [2, .62, (L, sr, R) => { const p = 215 * vary(.08); voice(L, R, sr, 0, .56, { f0: u => p * (1 + .12 * Math.sin(u * 3)), amp: bump(.08, .3), from: OH, to: EH, breath: .25 }); }, 2, VOICE_RATE],
  two: [2, .5, (L, sr, R) => { const p = 240 * vary(.08); for (const t of [0, .22]) voice(L, R, sr, t, .17, { f0: u => p * (t ? 1.12 : 1) * (1.05 - .1 * u), amp: bump(.08, .4), from: [340, 1050, 2300], breath: .25 }); }, 2, VOICE_RATE],

  wind: [1, 9, (L, sr, R) => {
    for (const d of [L, R]) {
      let a = 0, b = 0, c = 0, g = .5, to = .5, h = 0;
      for (let i = 0; i < d.length; i++) {
        if (i % 9000 === 0) to = rnd(.25, 1);
        g += (to - g) * .00009; const x = Math.random() * 2 - 1;
        a += (x - a) * .1; b += (a - b) * .05; c += (x - c) * .55; h += (c - h) * .22;
        d[i] = b * 2.6 * g + (c - h) * .2 * g * g;
      }
    }
  }, 2, VOICE_RATE, 1],
  insects: [1, 4, (L, sr, R) => {
    for (let i = 0; i < 5; i++) {
      const f = Math.round((3700 + i * 340) * 4) / 4, beats = [7, 10, 8, 13, 5][i], pan = [.9, .3, .6, .1, .5][i];
      for (let j = 0; j < L.length; j++) {
        const t = j / sr, u = (t / 4 * beats) % 1;
        if (u > .45) continue;
        const p = Math.max(0, Math.sin(u / .45 * Math.PI * 6)), s = Math.sin(TAU * f * t) * p * p * Math.sin(u / .45 * Math.PI) * .4;
        L[j] += s * pan; R[j] += s * (1 - pan);
      }
    }
  }, 2, VOICE_RATE],
};
const KEEPER = [0, .8, PITCH.HALF + 3], FAR = 60;

/** One sound of the bank as plain numbers. Runs in the game or in audio-worker.js. */
export function cook(n, base) {
  const [, sec, make, chs = 1, rate = base, loop = 0] = BANK[n], len = Math.round(sec * rate), x = loop ? Math.min(len, rate * .6 | 0) : 0;
  let d = [];
  for (let i = 0; i < chs; i++) d.push(new Float32Array(len));
  make(d[0], rate, d[1]);
  if (loop) d = d.map(a => seam(a, len - x, x));
  level(d, .9, loop || n === 'insects' ? 0 : .004);
  return { d, sr: rate };
}
export class CricketAudio {
  constructor(ctx, settings = {}) {
    this.ctx = ctx || null;
    this.volume = clamp(Number(settings?.volume ?? .8) || 0, 0, 1);
    this.hrtf = settings?.hrtf !== false;
    this.dead = !ctx;
    this.ball = 'red';                       // decides the bat sound; release events update it
    this.level = 0; this.scene = null; this.wait = 1; this.passAt = -9;
    this.bank = new Map(); this.live = new Set(); this.last = new Map(); this.loops = [];
    this.l = { p: [0, 1.65, PITCH.HALF - PITCH.POP], yaw: 0 };
    this.ready = Promise.resolve();
    if (this.dead) return;
    const c = ctx;
    this.master = c.createGain(); this.master.gain.value = this.volume;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -8; this.comp.knee.value = 6; this.comp.ratio.value = 12; this.comp.attack.value = .002; this.comp.release.value = .12;
    this.trim = c.createGain(); this.trim.gain.value = 1.15;              // works with the compressor's own make-up gain
    this.clip = c.createWaveShaper(); this.clip.curve = curve();
    this.dry = c.createGain(); this.bed = c.createGain();
    this.send = c.createGain(); this.send.channelCount = 1; this.send.channelCountMode = 'explicit';
    this.air = c.createConvolver(); this.air.normalize = false; this.air.buffer = this._ground();
    this.dry.connect(this.master); this.bed.connect(this.master);
    this.send.connect(this.air).connect(this.master);
    this.master.connect(this.comp).connect(this.trim).connect(this.clip).connect(c.destination);
    if (this.hrtf) { this.warm = c.createPanner(); this.warm.panningModel = 'HRTF'; this.warm.connect(this.dry); }  // loads the head model now, not on the first ball
    const todo = settings?.only || Object.keys(BANK).filter(k => !BANK[k].extra);
    this.ready = new Promise(done => {
      this.done = done;
      const next = () => { this.timer = 0; if (this.dead) return; const k = todo.find(n => !this._full(n)); if (!k) return done(); this._render(k); this.timer = setTimeout(next, 0); };
      const here = () => { this.worker?.terminate(); this.worker = null; if (!this.dead) this.timer = setTimeout(next, 0); };   // no worker, or it failed: make what is missing here
      try {
        const w = this.worker = new Worker(new URL('./audio-worker.js', import.meta.url), { type: 'module' });
        w.onerror = here; w.onmessage = ({ data: e }) => { if (e.done) return here(); if (!this.dead && !this._full(e.n)) this._keep(e.n, e.d, e.sr); };
        w.postMessage({ from: settings?.from, rate: this.ctx.sampleRate, jobs: todo.flatMap(n => Array(BANK[n][0]).fill(n)) });
      } catch { here(); }
    });
  }

  // ---------- public ----------
  setVolume(v) { this.volume = clamp(Number(v) || 0, 0, 1); if (!this.dead) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, .03); }

  /** `state` is w.s, optional: it places events that carry only a person's id and lets the ball be heard going past the ear. */
  update(dt, listener, state) {
    if (this.dead) return;
    if (listener) this._listen(listener);
    if (state) this.state = state;
    if (!this._on()) return;
    const b = this.state && this.state.ball;
    if (b && b.live) this._passing(b);
    if (this.scene && (this.wait -= dt) <= 0) { this.wait = .9; this._occasional(); }
  }

  event(e, listener) {
    if (this.dead || !e) return;
    if (listener) this._listen(listener);
    if (e.type === 'release' && e.kind) this.ball = e.kind;
    if (!this._on()) return;
    const p = e.p || this._where(e.id), v = Math.abs(e.speed || 0);
    switch (e.type) {
      case 'release': this._play(p || [0, 2.1, -PITCH.HALF + PITCH.POP], [['swish', .3, 1.25]], { pr: 1 }); break;
      case 'bat': this.bat(e, p); break;
      case 'bounce': {
        if (v < .4 || !this._every('bounce', .03)) return;
        const k = clamp(v / 14, .03, 1.15), soft = this._soft();
        if (e.surface === 'grass') this._play(p, [['grass', .8 * k ** .8, vary(.06), 1200 + 7000 * k]], { pr: 1 });
        else this._play(p, [['clay', .85 * k ** .8 * (soft ? .75 : 1), (soft ? 1.3 : 1) * vary(.06), 1000 + 9000 * k]], { pr: 2, ref: 5 });
        break;
      }
      case 'pad': this._play(p, [['pad', 1.05 * clamp(.2 + v / 34, .15, 1), vary(.06), 1600 + 120 * v]], { pr: 3, ref: 5 }); break;
      case 'wicket': this.wicket(p, v, e.bails); break;
      case 'tap': this._play(p || [this.l.p[0], .05, this.l.p[2]], [['tap', .6 * (e.k || 1) * vary(.2), vary(.07)]], { pr: 1, ref: 4 }); break;
      case 'step': this._step(e, p, v); break;
      case 'slide': this._play(p, [['slide', .5, vary(.06)]], { pr: 2, ref: 4 }); break;
      case 'rope': if (!e.air) this._play(p, [['rope', .9, vary(.06)]], { pr: 2, ref: 12 }); this.cheer(e.air ? 1 : .75); this.claps(.8); break;
      case 'catch': this._play(p, [['hands', .7, vary(.06)]], { pr: 2, ref: 7 }); break;
      case 'glove': this._play(p || KEEPER, [['glove', .7 * clamp(.2 + v / 36, .2, 1), vary(.06), 2200 + 190 * v]], { pr: 2, ref: 6 }); break;
      case 'throw': this._play(p, [['swish', .55, vary(.08)]], { pr: 1, ref: 6 }); break;
      case 'swing': this.swish(v, p); break;
      case 'appeal': this.appeal(p); break;
      case 'call': this.call(e.k, p); break;
      case 'result': this._result(e); break;
      default:
    }
  }

  /** Willow. Everything is continuous in quality and energy, so a better hit always sounds better, never like another sample. */
  bat(e, p = e.p) {
    if (!this._on() || !this._every('bat', .025)) return;
    const q = clamp(e.q ?? .5, 0, 1), s = clamp((e.speed ?? 20) / 42, 0, 1.25), out = e.exitKph != null ? clamp(e.exitKph / 125, 0, 1.15) : s * (.2 + .8 * q);
    const k = clamp(.3 * s + .7 * out, .02, 1.1), part = e.part || 'face', r = vary(.03), own = { pr: 5, ref: 9, wet: .12 + .55 * k };
    const kind = e.kind || this.ball;
    if (part === 'edge') return this._play(p, [['nick', .85 + .6 * s, r * vary(.05)], ['tok', .03 + .04 * s, 1.5 * r]], { ...own, wet: .15 });
    if (this._soft(kind)) {
      const n = kind === 'taped' ? 'taped' : 'tennis', dull = kind === 'soft' ? .82 : 1;
      return this._play(p, [[n, (.16 + .72 * k) * (part === 'toe' ? .7 : 1), r * dull * (part === 'toe' ? .86 : 1), (700 + 9000 * k * (.35 + .65 * q)) * dull], ['body', .3 * k * q, 1.12 * r, 1800], ['jar', .28 * s * (1 - q) ** 1.5, 1.2 * r, 1200]], own);
    }
    if (part === 'toe') return this._play(p, [['toe', .16 + .36 * s, r, 1500 + 2600 * s], ['jar', .08 + .18 * s, .94 * r, 1400]], own);
    const c = part === 'face' ? q : q * .5, thin = part === 'handle' ? 1.35 : part === 'shoulder' ? 1.14 : 1;
    this._play(p, [
      ['crack', 2.5 * k ** .9 * (.05 + .95 * c ** 1.5), r, 1500 + 15500 * clamp(k, 0, 1) * c ** 1.3],
      ['body', .95 * k ** .7 * (.24 + .76 * c), r * thin, 900 + 5200 * k],
      ['tok', .1 + .26 * (1 - smooth(k, .15, .6)), r * thin, 700 + 1500 * k],
      ['jar', .17 * s * (1 - c) ** 1.7, r * thin, 500 + 900 * s],
    ], own);
  }

  wicket(p, speed = 20, bails = 2) {
    if (!this._on() || !this._every('wicket', .12)) return;
    const k = clamp(speed / 34, .1, 1.1), at = p || [0, .4, PITCH.HALF];
    this._play(at, [['stump', .5 + .75 * k, (.96 + .1 * k) * vary(.03), 1800 + 11000 * k], ...(bails === 0 || bails === false ? [] : [['bails', .25 + .35 * k, vary(.05), 0, .012]])], { pr: 5, ref: 7, wet: .3 });
    if (this.level > .02) this._crowd('groan', .5, .22);
  }

  swish(speed = 15, p) { const k = clamp(speed / 26, 0, 1); if (k > .15 && this._on() && this._every('swing', .2)) this._play(p || null, [['swish', .34 * k ** 1.4, .75 + .5 * k]], { pr: 1 }); }
  whoosh(p, speed) { const k = clamp(speed / 38, .15, 1.1); if (this._on()) this._play(p, [['pass', .4 * k ** 1.3, .72 + .45 * k]], { pr: 2, ref: 1.5, hrtf: true, now: true }); }
  /** Fielders going up together. Not tied to the crowd: a net session has fielders too. */
  appeal(p) { if (this._on() && this._every('appeal', 1)) this._play(p || KEEPER, [['appeal', .5, vary(.04)]], { pr: 4, ref: 8, wet: .4 }); }
  call(k, p) { const n = { yes: 'yes', no: 'no', wait: 'wait', two: 'two', three: 'two' }[String(k).toLowerCase()]; if (n && this._on() && this._every('call' + n, .15)) this._play(p, [[n, .34, vary(.04)]], { pr: 3, ref: 9, wet: .25 }); }
  cheer(k = 1) { if (this._every('cheer', 1.2)) this._crowd('cheer', k, .12); }
  groan(k = 1) { if (this._every('groan', 1.2)) this._crowd('groan', k, .12); }
  claps(k = 1) { if (this._every('claps', 1.6)) this._crowd('claps', k, .5); }

  ui(kind) {
    if (!this._on() || !this._every('ui', .03)) return;
    const [n, g, r] = { select: ['tok', .4, 1.5], back: ['tok', .32, 1.05], error: ['jar', .25, 1], win: ['claps', .4, 1] }[kind] || ['tap', .22, 1.7];
    this._play(null, [[n, g, r]], { pr: 2, wet: 0 });
  }

  /** 0 = nobody watching, 1 = the whole hostel. Sets the murmur and how loudly boundaries are met. */
  crowd(level) {
    this.level = clamp(Number(level) || 0, 0, 1);
    if (this.dead) return;
    if (this.level > 0 && !this.murmur) this.murmur = this._loop('murmur', 1);
    if (this.murmur) this.murmur.gain.setTargetAtTime(this.level * .16, this.ctx.currentTime, .7);
  }

  ambience(time) {
    if (this.dead) return;
    if (!this.layers) { this.layers = { wind: this._loop('wind', 1), insects: this._loop('insects', 1), campus: this._loop('murmur', .93, 620) }; }
    this.scene = SCENES[time] || SCENES.golden;
    for (const k in TOP) this.layers[k].gain.setTargetAtTime(this.scene[k] * TOP[k], this.ctx.currentTime, .8);
  }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    clearTimeout(this.timer); this.worker?.terminate(); this.worker = null; this.done();
    this.clip.disconnect();
    for (const v of [...this.live]) this._end(v);
    for (const n of this.loops) { if (n.stop) try { n.stop(); } catch (e) { /* already stopped */ } n.disconnect(); }
    for (const n of [this.warm, this.dry, this.bed, this.send, this.air, this.master, this.comp, this.trim]) n?.disconnect();
    this.air.buffer = null;
    this.loops.length = 0; this.bank.clear(); this.last.clear();
    this.layers = this.murmur = this.scene = this.state = null;
  }

  // ---------- events ----------
  _step(e, p, v) {
    if (!p || !this._every('step' + e.id, .1)) return;
    const clay = Math.abs(p[0]) < PITCH.W / 2 + .1 && Math.abs(p[2]) < PITCH.HALF + 2.5, k = v ? clamp(v / 6, .35, 1.2) : .8;
    this._play(p, [[clay ? 'stepClay' : 'stepGrass', (clay ? .42 : .34) * k * vary(.15), vary(.09)]], { pr: 0, ref: 3.5 });
  }

  _result(e) {
    const runs = e.runs || 0, out = e.out || e.wicket;
    if (out) { this.groan(.6); this.claps(.7); } else if (runs >= 4) { this.cheer(runs >= 6 ? 1 : .75); this.claps(.8); } else if (runs > 0) this.claps(.22 + .1 * runs);
  }

  _crowd(name, k, delay) {
    if (!this._on() || this.level < .03) return;
    this._play(null, [[name, { cheer: .45, groan: .4, claps: .5 }[name] * k * (.35 + .65 * this.level), vary(.04), 0, delay]], { pr: 3, wet: .3 });
  }

  _passing(b) {
    const p = b.p, v = b.v, l = this.l.p, x = p[0] - l[0], y = p[1] - l[1], z = p[2] - l[2], s2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
    if (s2 < 100) return;
    const t = -(x * v[0] + y * v[1] + z * v[2]) / s2, now = this.ctx.currentTime;
    if (t < 0 || t > .055 || now - this.passAt < .5) return;
    const X = x + v[0] * t, Y = y + v[1] * t, Z = z + v[2] * t, near = Math.sqrt(X * X + Y * Y + Z * Z);
    if (near > 2.4) return;
    this.passAt = now;
    this.whoosh([l[0] + X, l[1] + Y, l[2] + Z], Math.sqrt(s2));
  }

  _occasional() {
    const m = this.scene, edge = () => { const a = rnd(0, TAU); return [Math.sin(a) * (GROUND.RX + 8), rnd(5, 10), Math.cos(a) * (GROUND.RZ + 6)]; };
    if (Math.random() < m.birds * .4) this._play(edge(), [['bird', rnd(.12, .3), vary(.1)]], { pr: 0, ref: 18, wet: .4, hrtf: true });
    if (Math.random() < m.bells * .16) this._play(edge(), [['bell', .16, 1]], { pr: 0, ref: 18, wet: .5, hrtf: true });
  }

  // ---------- plumbing ----------
  _on() { return !this.dead && this.volume > 0 && (this.ctx.state === 'running' || !!this.ctx.startRendering); }   // a suspended context would save everything up and burst
  _soft(k = this.ball) { return k === 'tennis' || k === 'taped' || k === 'soft'; }
  _every(key, s) { if (this.dead) return false; const t = this.ctx.currentTime, was = this.last.get(key); if (was !== undefined && t - was < s) return false; this.last.set(key, t); return true; }
  _where(id) { const a = id != null && this.state && this.state.people; if (a) for (const q of a) if (q.id === id) return [q.x, .1, q.z]; return null; }

  _listen(o) {
    const p = o.p || this.l.p, yaw = o.yaw || 0, a = this.ctx.listener;
    this.l.p[0] = p[0]; this.l.p[1] = p[1]; this.l.p[2] = p[2]; this.l.yaw = yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (a.positionX) {
      a.positionX.value = p[0]; a.positionY.value = p[1]; a.positionZ.value = p[2];
      a.forwardX.value = fx; a.forwardY.value = 0; a.forwardZ.value = fz; a.upX.value = 0; a.upY.value = 1; a.upZ.value = 0;
    } else { a.setPosition(p[0], p[1], p[2]); a.setOrientation(fx, 0, fz, 0, 1, 0); }
  }

  _full(n) { return (this.bank.get(n)?.length || 0) >= BANK[n][0]; }
  _render(n) { const { d, sr } = cook(n, this.ctx.sampleRate); return this._keep(n, d, sr); }
  _keep(n, d, rate) {
    const b = this.ctx.createBuffer(d.length, d[0].length, rate);
    d.forEach((a, i) => b.copyToChannel(a, i));
    if (!this.bank.has(n)) this.bank.set(n, []);
    this.bank.get(n).push(b);
    return b;
  }
  _pick(n) {
    const a = this.bank.get(n);
    if (!a) return this._render(n);
    let i = Math.random() * a.length | 0;
    if (i === a.was) i = (i + 1) % a.length;                              // never the same take twice running
    a.was = i;
    return a[i];
  }

  /** layers: [name, gain, rate, lowpass Hz | 0, delay]. One voice: layers share position, distance and echo. */
  _play(pos, layers, { pr = 1, ref = 3, wet = .18, hrtf = false, now = false } = {}) {
    const c = this.ctx, l = this.l.p;
    let g = 1, d = 0, pan = 0;
    if (pos) {
      const x = pos[0] - l[0], y = pos[1] - l[1], z = pos[2] - l[2];
      d = Math.sqrt(x * x + y * y + z * z);
      g = d > ref ? ref / d : 1;
      const right = x * Math.cos(this.l.yaw) - z * Math.sin(this.l.yaw);
      pan = right / Math.max(d, .3) * clamp(d / 3, .15, .85);
    }
    let top = 0;
    for (const a of layers) if (a[1] > top) top = a[1];
    if (top * g < .003) return;
    if (this.live.size >= MAX_VOICES) {
      let worst = null;
      for (const v of this.live) if (!worst || v.pr < worst.pr) worst = v;
      if (worst.pr > pr) return;
      this._end(worst);
    }
    const v = { pr, nodes: [], src: new Set() }, input = c.createGain(), t = c.currentTime + (now ? 0 : d / SOUND);
    input.gain.value = g;
    v.nodes.push(input);
    let out = input;
    if (d > 14) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = 17000 / (1 + (d - 14) / 28); input.connect(f); v.nodes.push(f); out = f; }
    if (pos) {
      let n;
      if (this.hrtf && (hrtf || d > 2.5) && pr < 5) {
        n = c.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'linear'; n.rolloffFactor = 0;
        if (n.positionX) { n.positionX.value = pos[0]; n.positionY.value = pos[1]; n.positionZ.value = pos[2]; } else n.setPosition(pos[0], pos[1], pos[2]);
      } else { n = c.createStereoPanner(); n.pan.value = clamp(pan, -1, 1); }
      out.connect(n); v.nodes.push(n); out = n;
    }
    out.connect(this.dry);
    if (wet > 0) { const s = c.createGain(); s.gain.value = wet * (1 + Math.min(1.5, d / FAR)); out.connect(s).connect(this.send); v.nodes.push(s); }
    this.live.add(v);
    for (const [name, gain, rate = 1, low = 0, delay = 0] of layers) {
      if (gain < .004) continue;
      const s = c.createBufferSource(), a = c.createGain();
      s.buffer = this._pick(name); s.playbackRate.value = rate; a.gain.value = gain;
      let q = s;
      if (low && low < 17000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = low; s.connect(f); v.nodes.push(f); q = f; }
      q.connect(a).connect(input); v.nodes.push(a);
      v.src.add(s);
      s.onended = () => { v.src.delete(s); if (!v.src.size) this._end(v); };
      s.start(t + delay);
    }
    if (!v.src.size) this._end(v);
  }

  _end(v) {
    if (!this.live.delete(v)) return;
    for (const s of v.src) { s.onended = null; try { s.stop(); } catch (e) { /* not started */ } s.disconnect(); }
    v.src.clear();
    for (const n of v.nodes) n.disconnect();
  }

  _loop(name, rate, low) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = this._pick(name); s.loop = true; s.playbackRate.value = rate; g.gain.value = 0;
    let q = s;
    if (low) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low; s.connect(f); this.loops.push(f); q = f; }
    q.connect(g).connect(this.bed);
    s.start(0, Math.random() * s.buffer.duration);
    this.loops.push(s, g);
    return g;
  }

  /** What an open ground gives back: the clay at once, the stand 35 m away after a fifth of a second, then the hostel walls. */
  _ground() {
    const c = this.ctx, sr = c.sampleRate, b = c.createBuffer(2, sr * .75 | 0, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      d[(.0045 + ch * .0006) * sr | 0] = .22;
      for (const [t, g, f, len] of [[.012, .05, 1800, .09], [.204 + ch * .008, .085, 1500, .07], [.262 - ch * .011, .05, 1100, .09], [.41 + ch * .02, .035, 800, .18]]) hiss(d, sr, t, { a: .003, t60: len, g, f, type: 'low' });
    }
    return b;
  }
}

/** Straight up to 0.7, then bends and never passes 0.97. */
function curve() {
  const n = 4097, a = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, u = Math.abs(x); a[i] = Math.sign(x) * (u < .7 ? u : .7 + .27 * Math.tanh((u - .7) / .27)); }
  return a;
}

// The racket games build their own sounds with the same tools (site/rackets/systems/audio.js).
export { BANK, SCENES, ring, hiss, thump, contact, vary, clamp };
