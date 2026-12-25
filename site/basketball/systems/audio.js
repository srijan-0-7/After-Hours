// All basketball sound, synthesised with WebAudio. No samples. The AudioContext belongs to the campus: this class
// only ever stops and disconnects nodes it made itself.
import { HOOPS, HOOP } from '../core/config.js';

const MAX_VOICES = 32;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const vary = (amount) => 1 + (Math.random() * 2 - 1) * amount;

// What is heard behind the game at each time of day, 0..1 per layer.
const SCENES = {
  morning: { hall: 0.5, traffic: 0.35, insects: 0, birds: 1, bells: 0 },
  golden: { hall: 0.5, traffic: 0.6, insects: 0.25, birds: 0.45, bells: 0 },
  blue: { hall: 0.5, traffic: 0.5, insects: 0.8, birds: 0, bells: 0 },
  night: { hall: 0.6, traffic: 0.2, insects: 1, birds: 0, bells: 0 },
  christmas: { hall: 0.5, traffic: 0.25, insects: 0.15, birds: 0, bells: 1 },
};
const RIM_PARTIALS = [[1, 1, 0.55], [1.53, 0.7, 0.42], [2.29, 0.5, 0.3], [3.47, 0.32, 0.2], [4.93, 0.2, 0.12]]; // ratio, level, seconds

export class BasketballAudio {
  constructor(ctx, settings = {}) {
    this.ctx = ctx || null;
    this.settings = settings || {};
    this.live = new Set();      // voices that are sounding
    this.loops = [];            // endless sources: ambience and crowd bed
    this.balls = new Map();     // ball id -> what it touched since it was last handled
    this.last = new Map();      // rate limits
    this.netAt = [-9, -9];
    this.scene = null;
    this.level = 0;
    this.dead = !ctx;
    this.volume = clamp(Number(this.settings.volume ?? 0.8) || 0, 0, 1);
    if (this.dead) return;
    const c = ctx;
    this.master = c.createGain();
    this.master.gain.value = this.volume;
    this.limiter = c.createDynamicsCompressor();
    this.limiter.threshold.value = -12;
    this.limiter.ratio.value = 6;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.16;
    this.dry = c.createGain();
    this.send = c.createGain();
    this.send.channelCount = 1;                    // the hall answers in both ears, wherever the sound came from
    this.send.channelCountMode = 'explicit';
    this.reverb = c.createConvolver();
    this.reverb.buffer = this._impulse(1.35);
    this.wet = c.createGain();
    this.wet.gain.value = 0.55;
    this.bed = c.createGain();
    this.dry.connect(this.master);
    this.bed.connect(this.master);
    this.send.connect(this.reverb).connect(this.wet).connect(this.master);
    this.master.connect(this.limiter).connect(c.destination);
    this.noise = this._noise(2);
  }

  // ---------- public ----------
  setListener(x, y, z, yaw) {
    if (this.dead) return;
    const l = this.ctx.listener, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (l.positionX) {
      l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z;
      l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz;
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else {
      l.setPosition(x, y, z);
      l.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  }

  setVolume(v) {
    this.volume = clamp(Number(v) || 0, 0, 1);
    if (!this.dead) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
  }

  /** Play the events of one simulation tick. `world` is a World or its snapshot, used to place events that carry no position. */
  onEvents(events, world) {
    if (!events || !events.length || !this._ready()) return;
    const s = world?.s || world || null;
    for (const e of events) this._event(e, s);
  }

  buzzer() {
    if (!this._ready()) return;
    const v = this._voice(null, 0.5, 3, 0.8);
    if (!v) return;
    for (const f of [196, 233, 294]) this._tone(v, { type: 'sawtooth', f, a: 0.01, hold: 0.85, d: 0.12, g: 0.26, low: 1500 });
    this._noise1(v, { f: 420, q: 2, a: 0.01, hold: 0.8, d: 0.12, g: 0.12 });
  }

  /** 3, 2, 1 and then 0 for the start. Larger numbers are quiet clock ticks. */
  countdown(n) {
    if (!this._ready()) return;
    if (n > 3) return this.ui('tick');
    const v = this._voice(null, 0.34, 3, 0.35);
    if (!v) return;
    const f = n > 0 ? 587 : 880;
    this._tone(v, { type: 'square', f, a: 0.004, hold: n > 0 ? 0.07 : 0.28, d: 0.1, g: 0.32, low: 2600 });
    this._tone(v, { type: 'sine', f: f * 2, a: 0.004, d: n > 0 ? 0.14 : 0.4, g: 0.2 });
  }

  ui(kind) {
    if (!this._ready() || !this._every('ui' + kind, 0.03)) return;
    const v = this._voice(null, 0.22, 2, 0.12);
    if (!v) return;
    const note = (f, t0, d = 0.16, g = 0.4, type = 'triangle') => this._tone(v, { type, f, t0, a: 0.004, d, g });
    if (kind === 'tick') { note(1900, 0, 0.03, 0.3, 'square'); this._noise1(v, { f: 3200, q: 3, d: 0.02, g: 0.4 }); }
    else if (kind === 'whistle') {
      for (const f of [2780, 2960]) this._tone(v, { type: 'sine', f, a: 0.01, hold: 0.26, d: 0.06, g: 0.5, trill: 34, depth: 110 });
      this._noise1(v, { f: 2900, q: 4, a: 0.01, hold: 0.24, d: 0.06, g: 0.3 });
    } else if (kind === 'back') { note(494, 0, 0.09); note(370, 0.05, 0.12); }
    else if (kind === 'error') { note(208, 0, 0.12, 0.5, 'square'); note(165, 0.09, 0.18, 0.5, 'square'); }
    else if (kind === 'select') { note(523, 0, 0.09); note(784, 0.055, 0.18); }
    else if (kind === 'win' || kind === 'unlock') [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.09, 0.32, 0.42));
    else if (kind === 'lose') [392, 349, 294].forEach((f, i) => note(f, i * 0.13, 0.3, 0.42));
    else note(660, 0, 0.05, 0.28);
  }

  /** Crowd size, 0 (empty gym) to 1 (full house). Sets the murmur and how loudly makes are cheered. */
  crowd(level) {
    this.level = clamp(Number(level) || 0, 0, 1);
    if (this.dead) return;
    if (this.level > 0 && !this.murmur) {
      const c = this.ctx, g = c.createGain(), lfo = c.createOscillator(), depth = c.createGain();
      g.gain.value = 0;
      for (const [f, q, k] of [[330, 1.1, 1], [720, 1.6, 0.55], [1500, 2, 0.18]]) {
        const src = this._loop(this.noise, 0.55 + f / 4000), b = c.createBiquadFilter(), a = c.createGain();
        b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.value = k;
        src.connect(b).connect(a).connect(g);
        this.loops.push({ src, nodes: [b, a] });
      }
      lfo.frequency.value = 0.17; depth.gain.value = 0;
      lfo.connect(depth).connect(g.gain); lfo.start();
      g.connect(this.bed);
      this.loops.push({ src: lfo, nodes: [depth, g] });
      this.murmur = { g, depth };
    }
    if (this.murmur) {
      const t = this.ctx.currentTime;
      this.murmur.g.gain.setTargetAtTime(this.level * 0.085, t, 0.6);
      this.murmur.depth.gain.setTargetAtTime(this.level * 0.02, t, 0.6);
    }
  }

  /** time: 'morning' | 'golden' | 'blue' | 'night' | 'christmas' */
  ambience(time) {
    if (this.dead) return;
    const mix = SCENES[time] || SCENES.golden;
    if (!this.layers) this._buildAmbience();
    this.scene = mix;
    const t = this.ctx.currentTime;
    for (const k of ['hall', 'traffic', 'insects']) this.layers[k].gain.setTargetAtTime(mix[k] * this.layers[k].top, t, 0.7);
    if (!this.timer) this.timer = setInterval(() => this._occasional(), 900);
  }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    clearInterval(this.timer);
    this.master.disconnect();
    for (const v of [...this.live]) this._end(v);
    for (const { src, nodes } of this.loops) {
      try { src.stop(); } catch (e) { /* already stopped */ }
      src.disconnect();
      for (const n of nodes) n.disconnect();
    }
    this.loops.length = 0;
    for (const n of [this.dry, this.bed, this.send, this.reverb, this.wet, this.limiter]) n.disconnect();
    this.reverb.buffer = null;
    this.noise = this.layers = this.murmur = this.scene = null;
    this.balls.clear();
    this.last.clear();
  }

  // ---------- events ----------
  _event(e, s) {
    const p = e.player != null ? this._player(s, e.player) : null;
    const at = e.x != null ? [e.x, e.y ?? 0.1, e.z] : p ? [p.x, p.y + 1.1, p.z] : e.ball != null ? this._ball(s, e.ball) : null;
    const feet = p ? [e.x ?? p.x, 0.05, e.z ?? p.z] : at;
    const speed = Math.abs(e.speed || 0);
    switch (e.type) {
      case 'bounce': {
        if (speed < 0.35 || !this._every('b' + e.ball, 0.03)) return;
        const k = clamp(speed / 7, 0.04, 1.3);
        const v = this._voice(at, 0.85 * Math.pow(k, 1.25), 1, 0.4);
        if (!v) return;
        const r = vary(0.05);
        this._tone(v, { type: 'sine', f: (98 + 44 * k) * r, f1: 58 * r, a: 0.001, d: 0.09 + 0.06 * k, g: 1 });      // the floor
        this._tone(v, { type: 'triangle', f: 236 * r, f1: 205 * r, a: 0.001, d: 0.055 + 0.03 * k, g: 0.42 });        // air in the ball
        this._noise1(v, { type: 'lowpass', f: 700 + 1900 * k, d: 0.018 + 0.012 * k, g: 0.75 });                       // leather
        break;
      }
      case 'dribble':
        if (this._every('d' + e.player, 0.08)) this._slap(at, 0.1, 620);
        break;
      case 'rim': {
        const touch = this._touch(e.ball), now = this.ctx.currentTime;
        if (now - touch.rimAt < 0.022) return;
        const rattle = now - touch.rimAt < 0.4;                                  // quick repeats are lighter and tighter
        touch.rim++; touch.rimAt = now;
        this._rim(this._at(e, at), clamp(speed / 6, 0.06, 1.1) * (rattle ? 0.75 : 1), rattle ? 0.5 : 1, rattle ? 1.16 : 1);
        break;
      }
      case 'board': {
        this._touch(e.ball).board++;
        if (!this._every('g' + e.hoop, 0.04)) return;
        const k = clamp(speed / 8, 0.06, 1.1), v = this._voice(this._at(e, at), 0.75 * k, 2, 0.5);
        if (!v) return;
        const r = vary(0.04);
        this._tone(v, { type: 'sine', f: 148 * r, f1: 112 * r, a: 0.001, d: 0.2, g: 1 });
        for (const [f, g, d] of [[347, 0.5, 0.15], [612, 0.3, 0.1], [1130, 0.16, 0.06], [1870, 0.08, 0.04]]) this._tone(v, { type: 'sine', f: f * r, a: 0.001, d, g });
        this._noise1(v, { type: 'lowpass', f: 1300, d: 0.03, g: 0.6 });
        break;
      }
      case 'net': {
        const t = this._touch(e.ball);
        this._net(e.hoop, !t.rim && !t.board, speed);
        break;
      }
      case 'score': {
        if (this.ctx.currentTime - this.netAt[e.hoop ? 1 : 0] > 0.6) this._net(e.hoop, !!e.swish, 5);
        const big = (e.dunk ? 0.35 : 0) + (e.oop ? 0.3 : 0) + (e.dist > 9 ? 0.35 : e.dist > 6.7 ? 0.15 : 0) + (e.swish ? 0.08 : 0);
        this._cheer(0.45 + big, 1.1 + big);
        this.balls.delete(e.ball);
        break;
      }
      case 'miss': if (Math.random() < 0.6) this._cheer(0.2, 0.7, true); break;
      case 'release': this.balls.delete(e.ball); this._air(at, 0.13, 900, 1500, 0.09); break;
      case 'pass': this._air(at, 0.2, 700, 1300, 0.11); this._slap(at, 0.12, 760); break;
      case 'catch': this.balls.delete(e.ball); this._slap(at, clamp(0.22 + speed * 0.02 + (e.from != null && e.from >= 0 ? 0.14 : 0), 0, 0.5), 640); break;
      case 'rebound': this._slap(at, 0.34, 520); break;
      case 'steal': this._slap(at, 0.42, 900); this._cheer(0.3, 0.7); break;
      case 'block': this._slap(at, 0.75, 480); this._cheer(0.65, 1.1); break;
      case 'ankle': this._cheer(0.6, 1.2, true); break;
      case 'dunk': {
        if (!e.made) { this._rim(this._hoop(e, at), 0.9, 0.7, 0.9); break; }
        const pos = this._hoop(e, at), v = this._voice(pos, 0.95, 3, 0.8);
        this._rim(pos, 1.1, 1.5, 0.78);
        if (!v) return;
        this._tone(v, { type: 'sine', f: 92, f1: 44, a: 0.002, d: 0.34, g: 1 });             // the stanchion takes the load
        this._noise1(v, { type: 'lowpass', f: 900, d: 0.07, g: 0.8 });
        for (let i = 0; i < 4; i++) this._noise1(v, { f: 2100 * vary(0.2), q: 7, t0: 0.08 + i * 0.075, d: 0.05, g: 0.3 / (i + 1) });
        break;
      }
      case 'step':
        if (!this._every('s' + e.player, 0.12)) return;
        this._thud(feet, e.sprint ? 0.2 : 0.11, e.sprint ? 150 : 120, 0.045);
        break;
      case 'land': this._thud(feet, clamp(0.12 + speed * 0.07, 0.12, 0.6), 84, 0.1); if (speed > 3 && Math.random() < 0.4) this._squeak(feet, 0.5); break;
      case 'jump': this._thud(feet, 0.13, 135, 0.05); break;
      case 'squeak': if (this._every('q' + e.player, 0.16)) this._squeak(feet, 1); break;
      case 'move': if (e.k !== 'hesi' && Math.random() < 0.45 && this._every('q' + e.player, 0.16)) this._squeak(feet, 0.6); break;
      default:
    }
  }

  _net(hoop, clean, speed) {
    const h = hoop ? 1 : 0, now = this.ctx.currentTime;
    if (now - this.netAt[h] < 0.35) return;
    this.netAt[h] = now;
    const k = clamp(0.55 + speed / 14, 0.55, 1), v = this._voice([HOOPS[h].x, HOOP.Y - 0.25, HOOPS[h].z], (clean ? 0.8 : 0.5) * k, 3, clean ? 0.45 : 0.3);
    if (!v) return;
    const r = vary(0.06);
    if (clean) {      // nothing but net: a bright rising rip, then the cords snapping back
      this._noise1(v, { f: 1700 * r, f1: 5200 * r, q: 0.9, a: 0.018, d: 0.19, g: 1.1 });
      this._noise1(v, { type: 'highpass', f: 5200, t0: 0.035, a: 0.02, d: 0.13, g: 0.35 });
      this._noise1(v, { f: 2900 * r, q: 2.4, t0: 0.15, a: 0.004, d: 0.07, g: 0.75 });
    } else {          // off the iron or the glass: slower ball, a dull drag through the cords
      this._noise1(v, { f: 1050 * r, f1: 620 * r, q: 1.1, a: 0.03, d: 0.24, g: 1 });
      this._noise1(v, { type: 'lowpass', f: 420, t0: 0.05, a: 0.02, d: 0.12, g: 0.5 });
    }
  }

  _rim(pos, k, ring, pitch) {
    const v = this._voice(pos, 0.85 * Math.pow(k, 0.9), 2, 0.6);
    if (!v) return;
    const f0 = 418 * pitch * vary(0.035);
    for (const [ratio, g, d] of RIM_PARTIALS) this._tone(v, { type: 'sine', f: f0 * ratio * vary(0.006), a: 0.001, d: d * ring * (0.6 + 0.5 * k), g: g * 0.5 });
    this._tone(v, { type: 'triangle', f: 176 * pitch, f1: 140 * pitch, a: 0.001, d: 0.09, g: 0.6 });
    this._noise1(v, { f: 2600, q: 0.8, d: 0.014, g: 0.8 });
  }

  _squeak(pos, k) {
    const v = this._voice(pos, 0.085 * k * vary(0.3), 0, 0.5);
    if (!v) return;
    const f = 2350 * vary(0.18), up = Math.random() < 0.5 ? 1.22 : 0.86, d = 0.06 + Math.random() * 0.07;
    this._tone(v, { type: 'sawtooth', f, f1: f * up, a: 0.012, d, g: 0.6, low: 5200, trill: 70, depth: 90 });
    this._tone(v, { type: 'sine', f: f * 1.51, f1: f * 1.51 * up, a: 0.012, d, g: 0.4 });
  }

  _thud(pos, g, f, d) {
    const v = this._voice(pos, g, 0, 0.3);
    if (!v) return;
    this._tone(v, { type: 'sine', f: f * vary(0.12), f1: f * 0.6, a: 0.002, d, g: 1 });
    this._noise1(v, { type: 'lowpass', f: 900 * vary(0.2), d: 0.022, g: 0.7 });
  }

  _slap(pos, g, f) {
    const v = this._voice(pos, g, 1, 0.3);
    if (!v) return;
    this._noise1(v, { f: f * vary(0.12), q: 0.8, d: 0.035, g: 1.3 });
    this._tone(v, { type: 'sine', f: 190 * vary(0.08), f1: 120, a: 0.001, d: 0.05, g: 0.7 });
  }

  _air(pos, g, f, f1, d) {
    const v = this._voice(pos, g, 0, 0.2);
    if (v) this._noise1(v, { f, f1, q: 0.8, a: d * 0.4, d, g: 1 });
  }

  /** A swell of voices from the stands. `ooh` is lower and falls instead of rising. */
  _cheer(k, length, ooh = false) {
    if (this.level < 0.03 || !this._every(ooh ? 'ooh' : 'cheer', 0.8)) return;
    const v = this._voice(null, clamp(k, 0, 1.2) * this.level * 0.42, 1, 0.9);
    if (!v) return;
    const bands = ooh ? [[380, 340, 1], [760, 560, 0.5]] : [[640, 820, 1], [1150, 1500, 0.8], [2500, 2900, 0.3]];
    for (const [f, f1, g] of bands) this._noise1(v, { f: f * vary(0.05), f1, q: 1.7, a: ooh ? 0.12 : 0.09, hold: length * 0.3, d: length, g });
    if (!ooh && k > 0.6) for (let i = 0; i < 3; i++) { const f = 900 * vary(0.3), t0 = 0.1 + Math.random() * 0.4; this._tone(v, { type: 'sine', f, f1: f * 1.5, t0, a: 0.05, d: 0.28, g: 0.05 }); }
  }

  // ---------- ambience ----------
  _buildAmbience() {
    const c = this.ctx, layer = (top) => { const g = c.createGain(); g.gain.value = 0; g.top = top; g.connect(this.bed); return g; };
    const L = this.layers = { hall: layer(0.05), traffic: layer(0.09), insects: layer(0.028) };
    const band = (type, f, q, out, rate) => {
      const src = this._loop(this.noise, rate), b = c.createBiquadFilter();
      b.type = type; b.frequency.value = f; b.Q.value = q;
      src.connect(b).connect(out);
      this.loops.push({ src, nodes: [b, out] });
    };
    band('lowpass', 210, 0.5, L.hall, 0.5);
    band('lowpass', 120, 0.7, L.traffic, 0.31);
    const src = this._loop(this._insects(), 1);
    src.connect(L.insects);
    this.loops.push({ src, nodes: [L.insects] });
  }

  _insects() {          // four crickets, each with its own pitch and pulse, looped without a seam
    const c = this.ctx, sec = 4, n = sec * c.sampleRate, buf = c.createBuffer(2, n, c.sampleRate);
    for (let i = 0; i < 4; i++) {
      const f = Math.round((3900 + i * 310) * sec) / sec, beats = [6, 9, 7, 11][i], pan = [0.9, 0.3, 0.6, 0.1][i], L = buf.getChannelData(0), R = buf.getChannelData(1);
      for (let j = 0; j < n; j++) {
        const t = j / c.sampleRate, u = (t / sec * beats) % 1;
        if (u > 0.42) continue;
        const pulse = Math.max(0, Math.sin(u / 0.42 * Math.PI * 6)), s = Math.sin(2 * Math.PI * f * t) * pulse * pulse * Math.sin(u / 0.42 * Math.PI) * 0.4;
        L[j] += s * pan; R[j] += s * (1 - pan);
      }
    }
    return buf;
  }

  _occasional() {       // sparse one-off sounds from outside the hall
    const m = this.scene;
    if (!m || !this._ready()) return;
    const side = () => [(Math.random() < 0.5 ? -1 : 1) * 24, 8, (Math.random() - 0.5) * 40];
    if (Math.random() < m.birds * 0.32) {
      const v = this._voice(side(), 0.5, 0, 0.5);
      if (v) { const f = 2500 + Math.random() * 1500, n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) this._tone(v, { type: 'sine', f: f * vary(0.05), f1: f * (1.25 + Math.random() * 0.2), t0: i * 0.12, a: 0.012, d: 0.07, g: 0.45 }); }
    }
    if (Math.random() < m.traffic * 0.05) {
      const v = this._voice(side(), 0.7, 0, 0.5);        // a scooter far down the road
      if (v) this._tone(v, { type: 'sawtooth', f: 74, f1: 96, a: 1.4, hold: 0.5, d: 1.8, g: 0.35, low: 260 });
    }
    if (Math.random() < m.bells * 0.1) {
      const v = this._voice(side(), 0.45, 0, 0.9), f = [523, 659, 784][Math.random() * 3 | 0];
      if (v) for (const [r, g] of [[1, 0.5], [2.76, 0.22], [5.4, 0.1]]) this._tone(v, { type: 'sine', f: f * r, a: 0.002, d: 1.7 / r, g });
    }
  }

  // ---------- plumbing ----------
  _ready() { return !this.dead && this.ctx.state === 'running' && this.volume > 0; }   // a suspended context would save everything up and burst

  _every(key, seconds) {
    const t = this.ctx.currentTime, was = this.last.get(key);
    if (was !== undefined && t - was < seconds) return false;
    this.last.set(key, t);
    return true;
  }

  _touch(ball) {
    let t = this.balls.get(ball);
    if (!t) this.balls.set(ball, t = { rim: 0, board: 0, rimAt: -9 });
    return t;
  }

  _player(s, id) { return s?.players?.find((p) => p.id === id) || null; }
  _ball(s, id) { const b = s?.balls?.find((q) => q.id === id); return b ? b.p : null; }
  _at(e, at) { return at || this._hoop(e, null); }
  _hoop(e, at) {
    if (e.hoop == null && at) { const h = HOOPS[at[2] < 0 ? 0 : 1]; return [h.x, h.y, h.z]; }
    const h = HOOPS[e.hoop ? 1 : 0];
    return [h.x, h.y, h.z];
  }

  /** One sound: a gain into a panner (or straight ahead when pos is null) with its own reverb send. Null when the pool is full of louder things. */
  _voice(pos, gain, priority, wet) {
    const c = this.ctx;
    if (gain < 0.004) return null;
    if (this.live.size >= MAX_VOICES) {
      let worst = null;
      for (const v of this.live) if (!worst || v.priority < worst.priority) worst = v;    // Set order is oldest first
      if (worst.priority > priority) return null;
      this._end(worst);
    }
    const input = c.createGain(), send = c.createGain(), v = { input, send, pan: null, sources: new Set(), nodes: [], priority };
    input.gain.value = pos ? gain * 2.6 : gain;    // sounds on the floor lose level with distance
    send.gain.value = wet;
    let out = input;
    if (pos) {
      const p = v.pan = c.createPanner();
      p.panningModel = 'equalpower'; p.distanceModel = 'inverse';
      p.refDistance = 3; p.rolloffFactor = 0.9; p.maxDistance = 60;
      if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(pos[0], pos[1], pos[2]);
      input.connect(p);
      out = p;
    }
    out.connect(this.dry);
    out.connect(send).connect(this.send);
    this.live.add(v);
    return v;
  }

  _start(v, src, t, end) {
    v.sources.add(src);
    src.onended = () => { v.sources.delete(src); if (!v.sources.size) this._end(v); };
    src.start(t);
    src.stop(end);
  }

  _end(v) {
    if (!this.live.delete(v)) return;
    for (const s of v.sources) { s.onended = null; try { s.stop(); } catch (e) { /* not started */ } s.disconnect(); }
    v.sources.clear();
    for (const n of v.nodes) n.disconnect();
    v.input.disconnect(); v.send.disconnect(); v.pan?.disconnect();
  }

  _envelope(v, t, { a = 0.002, hold = 0, d = 0.1, g = 1 }) {
    const n = this.ctx.createGain(), p = n.gain;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(g, t + a);
    if (hold) p.setValueAtTime(g, t + a + hold);
    p.exponentialRampToValueAtTime(Math.max(1e-4, g * 0.001), t + a + hold + d);
    n.connect(v.input);
    v.nodes.push(n);
    return n;
  }

  _tone(v, o) {
    const c = this.ctx, t = c.currentTime + (o.t0 || 0), len = (o.a ?? 0.002) + (o.hold || 0) + (o.d ?? 0.1), end = t + len + 0.02;
    const osc = c.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + len);
    if (o.trill) {
      const lfo = c.createOscillator(), depth = c.createGain();
      lfo.frequency.value = o.trill; depth.gain.value = o.depth;
      lfo.connect(depth).connect(osc.frequency);
      v.nodes.push(depth);
      this._start(v, lfo, t, end);
    }
    let out = osc;
    if (o.low) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.low; osc.connect(f); v.nodes.push(f); out = f; }
    out.connect(this._envelope(v, t, o));
    this._start(v, osc, t, end);
  }

  _noise1(v, o) {
    const c = this.ctx, t = c.currentTime + (o.t0 || 0), len = (o.a ?? 0.002) + (o.hold || 0) + (o.d ?? 0.1);
    const src = c.createBufferSource(), f = c.createBiquadFilter();
    src.buffer = this.noise;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = this.noise.duration;
    f.type = o.type || 'bandpass';
    f.Q.value = o.q ?? 0.7;
    f.frequency.setValueAtTime(o.f, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + len);
    src.connect(f).connect(this._envelope(v, t, o));
    v.nodes.push(f);
    v.sources.add(src);
    src.onended = () => { v.sources.delete(src); if (!v.sources.size) this._end(v); };
    src.start(t, Math.random() * (this.noise.duration - 0.1));
    src.stop(t + len + 0.02);
  }

  _loop(buffer, rate) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.value = rate;
    src.start(0, Math.random() * buffer.duration * 0.9);
    return src;
  }

  _noise(seconds) {
    const c = this.ctx, n = Math.floor(seconds * c.sampleRate), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _impulse(seconds) {   // a mid-size hall: a few early slaps from floor and walls, then a tail that darkens as it fades
    const c = this.ctx, n = Math.floor(seconds * c.sampleRate), buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n, k = 0.55 * (1 - u) + 0.06;
        low += ((Math.random() * 2 - 1) - low) * k;
        d[i] = low * Math.pow(1 - u, 3.2) * Math.min(1, i / (0.012 * c.sampleRate));
      }
      for (const [ms, g] of [[11, 0.7], [19, 0.5], [31, 0.42], [47, 0.3], [68, 0.2]]) d[Math.floor((ms + ch * 1.7) / 1000 * c.sampleRate)] += g * (ch ? -1 : 1);
    }
    return buf;
  }
}
