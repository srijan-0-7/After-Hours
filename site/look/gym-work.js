// The five exercises: how each one moves, what the hands and feet hold, the camera, the readout and the sounds.
// One button does the work. Hold and let go lift the weights; holding keeps the pace on the belt.
import { Y } from './gym-room.js';
const THREE = globalThis.THREE, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t), clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const OUT = [-1, 1];

/* Each exercise: name for the prompt, button word and picture, the settings a person can change, what to say first, and the camera from
   outside (eye, then where it looks) in the machine's own space: x to the right of the person, -z where they face. */
export const WORK = {
  bench: { name: 'Bench press', act: ['Lower', 'down'], sets: [['Weight', 'kg', 20, 140, 20, 60]], max: 165, tip: 'to lower the bar, let go to press', cam: [1.75, 1.65, 1.55, 0, 0.82, 0] },
  squat: { name: 'Squat rack', act: ['Lower', 'down'], sets: [['Weight', 'kg', 20, 140, 20, 60]], max: 180, tip: 'to go down, let go to stand up', cam: [0.4, 1.72, 2.45, 0, 1.0, -0.4] },
  lat: { name: 'Lat pulldown', act: ['Pull', 'down'], sets: [['Weight', 'kg', 10, 100, 10, 40]], max: 112, tip: 'to pull the bar down, let go to ease it up', cam: [1.55, 1.7, 1.35, 0, 1.15, -0.25] },
  row: { name: 'Rowing machine', act: ['Drive', 'right'], sets: [['Resistance', '', 1, 10, 1, 4]], tip: 'to push off, let go to slide back', cam: [2.05, 1.35, 0.35, 0, 0.72, -0.35] },
  tread: { name: 'Treadmill', act: ['Run', 'run'], sets: [['Speed', 'km/h', 4, 16, 1, 8], ['Incline', '%', 0, 10, 1, 0]], tip: 'to keep up with the belt', cam: [1.5, 1.95, 1.9, 0, 1.15, -0.35] },
};

/* ---------- sounds, all made here ---------- */
class Sound {
  constructor(ac) { this.ac = ac; if (!ac) return; const n = this.n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  puff(f, q, dur, vol, type = 'bandpass') { const a = this.ac; if (!a) return; const t = a.currentTime, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.n; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(a.destination); s.start(t, Math.random() * 0.5, dur + 0.02); }
  breath(out) { const a = this.ac; if (!a) return; const t = a.currentTime, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), d = out ? 0.42 : 0.5; s.buffer = this.n; b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(out ? 900 : 1500, t); b.frequency.linearRampToValueAtTime(out ? 480 : 2100, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(out ? 0.07 : 0.035, t + d * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(a.destination); s.start(t, 0, d + 0.02); }
  clank(vol = 1, pitch = 1) { const a = this.ac; if (!a) return; const t = a.currentTime; for (const [f, v, d] of [[523, 0.05, 0.34], [1187, 0.045, 0.22], [1913, 0.03, 0.15], [3127, 0.02, 0.08]]) { const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = f * pitch * (0.985 + Math.random() * 0.03); g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + 0.02); } this.puff(260, 0.8, 0.08, 0.22 * vol, 'lowpass'); }
  /** One running sound for the belt or the flywheel; loud and f follow the machine. */
  loop() { const a = this.ac; if (!a || this.l) return; const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), o = a.createOscillator(), h = a.createGain(); s.buffer = this.n; s.loop = true; b.type = 'bandpass'; b.Q.value = 0.8; g.gain.value = 0; h.gain.value = 0; o.type = 'triangle'; s.connect(b).connect(g).connect(a.destination); o.connect(h).connect(a.destination); s.start(); o.start(); this.l = { s, b, g, o, h }; }
  run(f, loud, hum, hv) { const l = this.l; if (!l) return; const t = this.ac.currentTime; l.b.frequency.setTargetAtTime(f, t, 0.08); l.g.gain.setTargetAtTime(loud, t, 0.08); l.o.frequency.setTargetAtTime(hum, t, 0.1); l.h.gain.setTargetAtTime(hv, t, 0.1); }
  still() { const l = this.l; if (!l) return; this.l = null; const t = this.ac.currentTime; l.g.gain.setTargetAtTime(0, t, 0.06); l.h.gain.setTargetAtTime(0, t, 0.06); l.s.stop(t + 0.4); l.o.stop(t + 0.4); }
}

/* ---------- on the page ---------- */
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
class Panel {
  constructor() {
    const link = el('link'); link.rel = 'stylesheet'; link.href = 'look/gym.css'; document.head.append(link);
    const r = this.root = el('div', 'gym-ui'); r.hidden = true; const box = el('div', 'gym-read'); this.big = el('b'); this.small = el('span'); this.bar = el('div', 'gym-breath'); this.bar.append(this.fill = el('i')); this.bar.setAttribute('aria-label', 'Strength left'); box.append(this.big, this.small, this.bar);
    this.say = el('div', 'gym-say'); this.say.setAttribute('role', 'status'); this.sets = el('div', 'gym-sets'); const top = el('div', 'gym-top'), b = (text, key, f) => { const n = el('button', '', text); n.type = 'button'; n.append(el('kbd', '', key)); n.addEventListener('click', () => { n.blur(); f(); }); top.append(n); return n; };
    this.view = b('View', 'V', () => this.s?.look()); b('Leave', 'E', () => this.s?.leave()); r.append(box, this.say, this.sets, top); document.body.append(r); this.t = {};
  }
  open(s, W, val) {
    this.s = s; this.sets.replaceChildren(); this.rows = W.sets.map(([name, unit, lo, hi, step], i) => { const row = el('div', 'gym-set'), a = el('button', '', '−'), mid = el('div'), num = el('strong'), z = el('button', '', '+'); mid.append(el('small', '', name), num); for (const [n, d] of [[a, -1], [z, 1]]) { n.type = 'button'; n.setAttribute('aria-label', `${name} ${d < 0 ? 'down' : 'up'}`); n.addEventListener('click', () => { n.blur(); this.s?.change(i, d); }); } row.append(a, mid, z); this.sets.append(row); return { a, z, num, unit, lo, hi, step }; });
    this.root.hidden = false; document.body.classList.add('gymming'); this.t = {}; this.values(val, true);
  }
  values(val, free) { this.rows.forEach((r, i) => { const t = r.unit ? `${val[i]} ${r.unit}` : `${val[i]}`; if (r.num.textContent !== t) r.num.textContent = t; r.a.disabled = !free || val[i] <= r.lo; r.z.disabled = !free || val[i] >= r.hi; }); }
  write(k, v) { if (this.t[k] !== v) { this.t[k] = v; this[k].textContent = v; } }
  tell(t) { this.write('say', t); this.say.classList.remove('off'); this.until = 6; }
  tick(dt) { if (this.until > 0 && (this.until -= dt) <= 0) this.say.classList.add('off'); }
  strength(v) { v = Math.round(v * 50) / 50; if (this.t.fill !== v) { this.t.fill = v; this.fill.style.transform = `scaleX(${v})`; } }
  close() { this.s = null; this.root.hidden = true; document.body.classList.remove('gymming'); }
}

export class Work {
  constructor(o) { Object.assign(this, o); this.memory = {}; for (const k in WORK) this.memory[k] = WORK[k].sets.map((s) => s[5]); this.panel = new Panel(); this.first = false; }
  begin(station, rig, player, done) { this.sound ??= new Sound(this.audio()); return new Session(this, station, rig, player, done); }
}

class Session {
  constructor(w, st, rig, player, done) {
    this.w = w; this.st = st; this.k = st.k; this.W = WORK[st.k]; this.rig = rig; this.done = done; this.val = w.memory[st.k]; this.hold = false; this.t = 0; this.p = st.k === 'bench' || st.k === 'squat' ? 1 : 0; this.v = 0; this.out = 1; this.tired = w.tired || 0; this.reps = 0; this.low = false; this.idle = 0; this.stall = 0; this.dist = 0; this.time = 0; this.speed = 0; this.ph = 0; this.drift = 0; this.wheel = 0; this.spin = 0; this.beats = []; this.fail = 0; this.on = false;
    this.m = new THREE.Matrix4(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.eye = new THREE.Vector3(); this.aim = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.q = new THREE.Quaternion(); this.q1 = new THREE.Quaternion(); this.from = w.camera.position.clone(); this.fromQ = w.camera.quaternion.clone(); this.blend = 0; this.side = st.k === 'tread' && st.x > 1138 ? -1 : 1; this.v1 = w.first ? 1 : 0;
    const u = w.uni.uPart.value; for (const m of u) m.identity(); w.sound.loop(); w.panel.open(this, this.W, this.val); this.actions = [{ id: 'work', label: this.W.act[0], icon: this.W.act[1], big: true, hold: true, down: () => { this.hold = true; }, up: () => { this.hold = false; } }];
    this.press = (e) => { if (e.pointerType !== 'touch' && e.button === 0) { this.hold = true; e.preventDefault(); } }; this.lift = (e) => { if (e.pointerType !== 'touch') this.hold = false; }; this.blur = () => { this.hold = false; }; w.canvas.addEventListener('pointerdown', this.press); addEventListener('pointerup', this.lift); addEventListener('blur', this.blur);
    this.hands(); this.plates(); this.pose();
  }
  /** Buttons for fingers, or none: follows what the player is holding. */
  hands() { const on = NitaPad.device.touch; if (on === this.fingers) return; this.fingers = on; this.pad?.dispose(); this.pad = on ? NitaPad.create({ actions: this.actions }) : null; this.w.panel.tell(`Hold ${on ? 'the button' : 'Space'} ${this.W.tip}.`); }
  get inside() { return this.v1 > 0.6 && this.blend > 0.8; }
  look() { this.w.first = !this.w.first; }
  key(e, down) {
    const c = e.code; if (c === 'Space' || c === 'Enter') { e.preventDefault(); this.hold = down; return; } if (!down || e.repeat) return; if (c === 'KeyE' || c === 'Escape') this.leave(); else if (c === 'KeyV') this.look();
    else { const two = this.val.length > 1, d = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyD: [two ? 1 : 0, 1], ArrowRight: [two ? 1 : 0, 1], KeyA: [two ? 1 : 0, -1], ArrowLeft: [two ? 1 : 0, -1] }[c]; if (d) { e.preventDefault(); this.change(...d); } }
  }
  get free() { return this.k === 'tread' || this.k === 'row' || (this.k === 'lat' ? this.p < 0.03 : this.out > 0.98); }
  change(i, d) { if (!this.free) return; const [, , lo, hi, step] = this.W.sets[i], v = clamp(this.val[i] + d * step, lo, hi); if (v === this.val[i]) return; this.val[i] = v; if (this.k !== 'tread' && this.k !== 'row') { this.w.sound.clank(0.45, 1.25); this.reps = 0; } else this.w.sfx('tick'); this.plates(); }
  leave() { this.done(); }
  end() { const w = this.w; w.tired = this.tired; w.left = performance.now(); w.panel.close(); w.sound.still(); this.pad?.dispose(); w.canvas.removeEventListener('pointerdown', this.press); removeEventListener('pointerup', this.lift); removeEventListener('blur', this.blur); }

  /* ----- the machine's parts ----- */
  part(i, m) { const w = this.w; w.uni.uPart.value[i].multiplyMatrices(w.frame, m).multiply(w.inv); }
  gone(i) { this.w.uni.uPart.value[i].makeScale(0, 0, 0); }
  plates() { const kg = this.val[0]; if (this.k === 'bench' || this.k === 'squat') { const n = (kg - 20) / 40; this.twenty = Math.floor(n); this.ten = n % 1 > 0.1; } if (this.k === 'lat') this.pin = kg / 10; }
  bar(y, z, home, idle) {
    const m = this.m.makeTranslation(0, y - home[0], z - home[1]); this.part(1, m); for (let i = 0; i < 3; i++) { if (i < this.twenty) this.part(2 + i, m); else this.gone(2 + i); if (this.ten && i === this.twenty) this.part(5 + i, m); else this.gone(5 + i); }
    const n = (this.twenty + (this.ten ? 1 : 0) - idle) * 0.075; for (const s of OUT) this.part(s < 0 ? 8 : 9, this.m.makeTranslation(s * n, y - home[0], z - home[1]));
  }

  /* ----- one step of time ----- */
  step(dt) {
    const w = this.w, P = w.panel; if (!this.t && w.left) this.tired = Math.max(0, this.tired - (performance.now() - w.left) / 1000 * 0.03); this.t += dt; if (NitaPad.device.touch !== this.fingers) this.hands(); P.tick(dt);
    if (this.blend >= 0.35 || this.t > 0.5) this[this.k === 'squat' ? 'bench' : this.k](dt); this.tired = clamp(this.tired, 0, 1); P.strength(1 - this.tired); P.values(this.val, this.free); this.pose(); this.view(dt);
  }
  /** Bench press and squat: out 1 is the bar in the rack, p 1 is straight arms or legs, p 0 is the bottom. */
  bench(dt) {
    const P = this.w.panel, S = this.w.sound, kg = this.val[0], ratio = kg / (this.W.max * (1 - 0.6 * this.tired)); this.tired -= dt * (this.out > 0.98 ? 0.055 : 0.006);
    if (this.fail) { this.fail += dt; this.p = Math.max(0, this.p - dt * 0.8); if (this.fail > 1.5) { this.out = Math.min(1, this.out + dt * 1.1); this.p = Math.min(1, this.p + dt * 1.9); } if (this.out >= 1) { this.fail = 0; this.p = 1; this.reps = 0; S.clank(0.8); this.on = false; } }
    else if (!this.on) { this.out = Math.min(1, this.out + dt * 1.5); if (this.hold && this.out >= 1) { this.on = true; this.reps = 0; this.idle = 0; S.clank(0.35, 1.1); S.breath(false); } }
    else if (this.out > 0) this.out = Math.max(0, this.out - dt * 2.4);
    else {
      if (this.hold) { const goal = -(1.25 + 0.25 * ratio) * clamp(this.p * 7 + 0.12, 0, 1); this.v = mix(this.v, goal, Math.min(1, dt * 9)); this.idle = 0; if (this.p <= 0.03) { if (!this.low) { this.low = true; this.atLow = this.t; S.breath(true); } this.tired += dt * 0.035 * ratio; } this.stall = 0; }
      else { const fresh = this.low && this.t - this.atLow < 0.35 ? 1.18 : 1, stick = 1 - 0.42 * Math.exp(-(((this.p - 0.42) / 0.17) ** 2)), goal = this.p > 0.995 ? 0 : clamp((1.13 - ratio) * 2.5, 0, 1.5) * stick * fresh * clamp((1 - this.p) * 8 + 0.15, 0, 1); this.v = mix(this.v, goal, Math.min(1, dt * 7)); if (this.p < 0.97) { this.idle = 0; if (this.v < 0.05) { this.stall += dt; if (this.stall > 1.3) { this.fail = 0.01; this.stall = 0; this.v = 0; this.low = false; S.clank(0.9, 0.8); P.tell('The safety arms have it. Rest a little or take weight off.'); } } else this.stall = 0; } else if ((this.idle += dt) > 4) { this.on = false; P.tell(this.reps ? `${this.reps} ${this.reps === 1 ? 'rep' : 'reps'} at ${kg} kg.` : 'Back in the rack.'); } }
      this.p = clamp(this.p + this.v * dt, 0, 1); if (this.p >= 0.97 && this.low) { this.low = false; this.reps++; this.tired += 0.028 + 0.1 * (kg / this.W.max) ** 1.5; S.clank(0.16, 1.4); }
    }
    const racked = this.out > 0.98; if (racked && this.was === false) S.clank(0.6); this.was = racked; P.write('big', `${this.reps} ${this.reps === 1 ? 'rep' : 'reps'}`); P.write('small', `${kg} kg`);
  }
  lat(dt) {
    const P = this.w.panel, S = this.w.sound, kg = this.val[0], ratio = kg / (this.W.max * (1 - 0.6 * this.tired)); this.tired -= dt * (this.p < 0.03 ? 0.05 : 0.004); let goal;
    if (this.hold) { this.idle = 0; const stick = 1 - 0.35 * Math.exp(-(((this.p - 0.75) / 0.2) ** 2)); goal = clamp((1.15 - ratio) * 2.3, 0, 1.45) * stick * clamp((1 - this.p) * 7, 0, 1); if (this.p < 0.03 && this.v < 0.02) S.breath(true); if (goal < 0.05 && this.p < 0.9) { if ((this.stall += dt) > 1.2) { this.stall = 0; P.tell('Too heavy for now. Rest a little or move the pin up.'); } } if (this.p > 0.9) this.tired += dt * 0.03 * ratio; } else { goal = -(0.85 + 0.35 * ratio) * clamp(this.p * 9 + 0.1, 0, 1); if (this.p < 0.03) { goal = this.p > 0 ? -0.3 : 0; this.idle += dt; if (this.idle > 6) this.reps = 0; } }
    this.v = mix(this.v, goal, Math.min(1, dt * 8)); const was = this.p; this.p = clamp(this.p + this.v * dt, 0, 1); if (this.p >= 0.92) this.low = true; if (this.p <= 0.03 && this.low) { this.low = false; this.reps++; this.tired += 0.026 + 0.1 * (kg / this.W.max) ** 1.5; } if (this.p <= 0.004 && was > 0.004) { S.clank(0.35 + Math.min(0.5, -this.v * 0.5), 1.1); this.v = 0; } P.write('big', `${this.reps} ${this.reps === 1 ? 'rep' : 'reps'}`); P.write('small', `${kg} kg`);
  }
  /** Rowing: a stroke is a hard push and an easy slide back; the wheel keeps turning, and the boat goes with the wheel. */
  row(dt) {
    const S = this.w.sound, r = this.val[0], pull = 1 - 0.45 * this.tired; let goal = this.hold ? 1.75 * pull * (1.15 - r * 0.035) * clamp((1 - this.p) * 9, 0, 1) : -0.78 * clamp(this.p * 7 + 0.05, 0, 1); if (!this.hold && this.p <= 0) goal = 0; const was = this.v; this.v = mix(this.v, goal, Math.min(1, dt * 10)); this.p = clamp(this.p + this.v * dt, 0, 1);
    const push = this.hold && this.v > 0.15; if (push) { this.speed += dt * (0.9 + r * 0.24) * this.v * pull * clamp(1.25 - this.speed / 6.6, 0.1, 1.3); this.tired += dt * 0.011 * (0.5 + r / 8); } else this.tired -= dt * (this.speed < 0.6 ? 0.05 : 0.008); this.speed = Math.max(0, this.speed - dt * (0.05 + this.speed * this.speed * (0.022 + r * 0.0022)));
    if (this.v > 0.15 && was <= 0.15 && this.p < 0.5) { this.beats.push(this.t); if (this.beats.length > 5) this.beats.shift(); S.breath(false); } if (this.p > 0.9 && was > 0.3 && this.v <= 0.3) S.breath(true); if (this.speed > 0.25) { this.dist += this.speed * dt; this.time += dt; } const b = this.beats, n = b.length, rate = n > 1 && this.t - b[n - 1] < 5 ? 60 * (n - 1) / (b[n - 1] - b[0]) : 0; this.rate = Math.round(rate); this.wheel += this.speed * dt * 5.2; S.run(380 + this.speed * 260, 0.008 + this.speed * 0.012 * (push ? 1.7 : 0.75), 50, 0); const split = this.speed > 0.6 ? clock(500 / this.speed) : '-:--';
    const P = this.w.panel; P.write('big', `${Math.floor(this.dist)} m`); P.write('small', `${split} per 500 m, ${this.rate} strokes a minute`); this.w.screen(this.k, [`${Math.floor(this.dist)} m`, split, `${this.rate} spm`], this.t);
  }
  /** Treadmill: the belt runs while the runner keeps up. Letting go drifts back, and near the end the belt stops by itself. */
  tread(dt) {
    const S = this.w.sound, P = this.w.panel, want = this.val[0] / 3.6, slope = this.val[1] / 100; if (this.hold) { this.on = true; this.idle = 0; } else if (this.on && (this.idle += dt) > 0.35) { this.drift = Math.min(1, this.drift + dt * 0.42 * Math.max(0.4, this.speed / 3)); if (this.drift >= 1) { this.on = false; P.tell('The belt stopped. Hold to start again.'); } } if (this.hold) this.drift = Math.max(0, this.drift - dt * 0.5);
    this.speed += clamp((this.on ? want : 0) - this.speed, -dt * 2.4, dt * 1.5); if (!this.on && this.speed < 0.05) this.drift = Math.max(0, this.drift - dt * 0.7); this.slope = mix(this.slope ?? 0, slope, Math.min(1, dt * 1.2)); this.spin = (this.spin + this.speed * dt) % 64; this.w.uni.uBelt.value = this.spin;
    const effort = this.speed * (1 + slope * 4.5); this.tired += dt * (effort > 2.4 ? 0.0016 * (effort - 2.2) ** 1.4 : -0.02); if (this.tired >= 0.99 && this.on && want > 2.3) { this.val[0] = 6; P.tell('Out of breath, so the belt slowed to a walk.'); this.tired = 0.9; }
    const run = clamp((this.speed - 1.7) / 0.9, 0, 1), stride = mix(1.15, 0.92 + this.speed * 0.36, run), was = this.ph; this.run = run; if (this.speed > 0.05) { this.ph = (this.ph + dt * this.speed / Math.max(0.6, stride * Math.min(1, 0.35 + this.speed))) % 1; this.dist += this.speed * dt; this.time += dt; } if (Math.floor(was * 2) !== Math.floor(this.ph * 2)) { S.puff(120 + run * 30, 0.7, 0.11, 0.16 + run * 0.22, 'lowpass'); if (run > 0.5 && Math.floor(this.ph * 2) && (this.puffs = (this.puffs | 0) + 1) % 2) S.breath(this.puffs % 4 === 1); }
    S.run(420 + this.speed * 90, this.speed * 0.009, 62 + this.speed * 17, this.speed > 0.05 ? 0.012 + this.speed * 0.004 : 0); const pace = this.speed > 0.6 ? clock(1000 / this.speed) : '-:--'; P.write('big', this.dist < 1000 ? `${Math.floor(this.dist)} m` : `${(this.dist / 1000).toFixed(2)} km`); P.write('small', `${(this.speed * 3.6).toFixed(1)} km/h, ${pace} per km, ${clock(this.time)}`); this.w.screen(this.k, [`${(this.speed * 3.6).toFixed(1)} km/h`, `${Math.floor(this.dist)} m`, clock(this.time)], this.t);
  }

  /* ----- the body, and what it holds ----- */
  pose() {
    const R = this.rig, p = ease(clamp(this.p, 0, 1)) * 0.35 + this.p * 0.65, br = Math.sin(this.t * (1.7 + this.tired * 2.2)) * 0.004 * (1 + this.tired), shake = this.tired > 0.55 && this.on ? Math.sin(this.t * 41) * 0.003 * (this.tired - 0.55) * 2 : 0;
    if (this.k === 'bench') { const o = ease(this.out), y = mix(mix(0.81, 1.165, p), 1.09, o) + shake, z = mix(mix(-0.06, -0.19, p), -0.225, o); this.bar(y, z, [1.09, -0.225], 1); R.trunk(0, 0.635 + br, 0.42, 0, 0.02, -1, 0, 1, 0, 0.05); for (let i = 0; i < 2; i++) { const s = -OUT[i]; /* face up with the head at -z, the right hand is at -x */ R.arm(i, s * 0.4, y - 0.005, z, s * 1, -0.75, 0.45); R.leg(i, s * 0.29, 0, 0.72, s * 0.25, 1, 0.6); } }
    else if (this.k === 'squat') {
      const o = ease(this.out), d = 1 - p, hy = mix(0.755 - d * 0.36, 0.7, o), lean = mix(0.05 + d * 0.62, 0.05, o), hz = mix(0.02 + d * 0.25, -0.53, o), ux = -Math.sin(lean), uy = Math.cos(lean); R.trunk(0, hy + br * 0.5, hz, 0, uy, ux, 0, ux, -uy, -lean * 0.75); const by = R.hip.y + uy * 0.615 + Math.sin(lean) * 0.15, bz = R.hip.z + ux * 0.615 + Math.cos(lean) * 0.15; this.bar(mix(by + shake, 1.325, o > 0.97 ? 1 : 0), mix(bz, -0.4, o > 0.97 ? 1 : 0), [1.325, -0.4], 2);
      for (let i = 0; i < 2; i++) { const s = OUT[i]; R.arm(i, s * 0.42, by, bz, s * 0.7, -1, 0.7); R.leg(i, s * 0.2, 0.0, mix(0.0, -0.53, o) + Math.abs(Math.sin(this.out * Math.PI * 2 + i * 1.5)) * 0.02, s * 0.35, 0.2, -1); }
    } else if (this.k === 'lat') {
      const lift = 0.055 + p * 0.45, y = 1.872 - lift, lean = 0.04 + p * 0.2, z = 0.06 + p * 0.02; R.trunk(0, 0.625, 0.22, 0, Math.cos(lean), Math.sin(lean), 0, Math.sin(lean), -Math.cos(lean), -0.12); this.part(1, this.m.makeTranslation(0, -lift, z - 0.06)); const c = 0.33; this.m.makeScale(1, (c + lift) / c, 1).setPosition(0, 2.25 - 2.25 * (c + lift) / c, 0); this.part(14, this.m); const l = Math.max(0, lift - 0.055), f = (1.148 - l) / 1.148; for (let i = 0; i < 10; i++) this.part(2 + i, this.m.makeTranslation(0, i < this.pin ? l : 0, 0)); this.part(13, this.m.makeTranslation(0, l + (4 - this.pin) * 0.092, 0)); this.m.makeScale(1, f, 1).setPosition(0, 2.25 * (1 - f), 0); this.part(12, this.m);
      for (let i = 0; i < 2; i++) { const s = OUT[i]; R.arm(i, s * 0.47, y - 0.05, z, s * 1, -0.8, 0.25); R.leg(i, s * 0.17, 0, -0.17, s * 0.1, 1, -0.7); }
    } else if (this.k === 'row') {
      const legs = ease(clamp(p / 0.62, 0, 1)), back = ease(clamp((p - 0.3) / 0.5, 0, 1)), arms = ease(clamp((p - 0.55) / 0.45, 0, 1)), hz = mix(-0.21, 0.075, legs), lean = mix(-0.42, 0.33, back); R.trunk(0, 0.548, hz, 0, Math.cos(lean), Math.sin(lean), 0, Math.sin(lean), -Math.cos(lean), lean < 0 ? -0.2 : 0.05); const sh = R.sh[1], full = mix(0.53, 0.24, arms), hy = mix(0.79, 0.83, back), dy = sh.y - hy, x = Math.sqrt(Math.max(0.02, full * full - dy * dy)), z = Math.max(-0.8, Math.min(sh.z - x, hz - 0.17)); this.part(3, this.m.makeTranslation(0, 0, hz + 0.075)); this.part(1, this.m.makeTranslation(0, hy - 0.5, z + 0.72)); this.a.set(0, hy - 0.442, z + 0.77); const len = this.a.length(); this.a.multiplyScalar(1 / len); this.b.set(1, 0, 0).cross(this.a).negate(); this.up.set(1, 0, 0); this.m.makeBasis(this.up, this.b, this.a.multiplyScalar(len)); const e = this.m.elements, k = this.b; e[12] = 0; e[13] = 0.442 - k.y * 0.442 + this.a.y * 0.79; e[14] = -0.79 - k.z * 0.442 + this.a.z * 0.79; this.part(2, this.m);
      const c = Math.cos(this.wheel), s0 = Math.sin(this.wheel); this.m.makeRotationX(this.wheel).setPosition(0, 0.36 - (0.36 * c + 1.12 * s0), -1.12 - (0.36 * s0 - 1.12 * c)); this.part(4, this.m); for (let i = 0; i < 2; i++) { const s = OUT[i]; R.arm(i, s * 0.17, hy, z, s * 0.8, -1, 0.35); R.leg(i, s * 0.15, 0.235, -0.545, s * 0.12, 1, -0.2, -0.85); }
    } else {
      const a = Math.atan(this.slope || 0), c = Math.cos(a), s0 = Math.sin(a), at = (z) => 0.1 + 0.106 * c + (1 - z) * s0; this.m.makeRotationX(a).setPosition(0, 0.1 - (0.1 * c - s0), 1 - (0.1 * s0 + c)); this.part(1, this.m); const go = clamp(this.speed / 1.1, 0, 1), run = this.run || 0, z0 = mix(-0.22, 0.42, ease(this.drift)), span = mix(0.26, 0.36, run) * go, lift = mix(0.09, 0.24 + this.speed * 0.012, run) * go, lean = mix(0.02, 0.13, run) + a * 0.5, bob = Math.sin(this.ph * Math.PI * 4 + 0.6), hy = at(z0) + mix(0.752, 0.715, Math.max(run, go * 0.5)) + bob * mix(0.012, 0.03, run) * go; R.trunk(Math.sin(this.ph * Math.PI * 2) * 0.012 * go, hy + br, z0, 0, Math.cos(lean), -Math.sin(lean), Math.sin(this.ph * Math.PI * 2) * 0.09 * go, -Math.sin(lean), -Math.cos(lean), -0.05);
      const duty = mix(0.6, 0.38, run); for (let i = 0; i < 2; i++) { const s = OUT[i], f = (this.ph + i * 0.5) % 1, st = f < duty, u = st ? f / duty : (f - duty) / (1 - duty), fz = z0 - 0.02 + (st ? mix(-span, span, u) : mix(span, -span, ease(u))), fy = st ? 0 : Math.sin(u * Math.PI) ** 0.8 * lift * (1.25 - u * 0.5), sw = Math.sin((this.ph + i * 0.5) * Math.PI * 2 - 0.6) * go; R.leg(i, s * mix(0.095, 0.075, run), at(fz) + fy, fz, 0, 0.1, -1, st ? (u > 0.7 ? (u - 0.7) * 1.4 * go : 0) : (1 - u) * 0.75 * go * (0.5 + run * 0.5)); const sh = R.sh[i], reach = mix(0.53, 0.37, run); R.arm(i, sh.x - s * mix(0, 0.05, run) * (0.5 - sw * 0.5), sh.y - reach + run * 0.13 * (1 - sw) * 0.9, sh.z - (run * 0.16) + sw * mix(0.2, 0.24, run) - 0.02, s * 0.25, -0.55, 1); }
    }
  }

  /* ----- the camera: glides to the machine, then stays at the person's side or behind their eyes ----- */
  view(dt) {
    const w = this.w, C = this.W.cam, R = this.rig, g = this.side; this.blend = Math.min(1, this.blend + dt / 0.75); this.v1 = clamp(this.v1 + (w.first ? dt : -dt) / 0.45, 0, 1); const f = ease(this.v1); this.eye.set(C[0] * g, C[1], C[2]); this.aim.set(C[3], C[4], C[5]);
    if (f > 0) { const e = R.eye, [x, y, z] = { bench: [0, 0.5, 1], squat: [0, -0.12, -1], lat: [0, 0.16, -1], row: [0, -0.18, -1], tread: [0, -0.2, -1] }[this.k]; this.a.set(e.x * 0.5, e.y, e.z); if (this.k === 'bench') { this.a.y += 0.17; this.a.z -= 0.08; } if (this.k === 'tread') this.a.y = mix(this.hy ?? e.y, e.y, 0.2), this.hy = this.a.y; this.eye.lerp(this.a, f); this.b.set(x, y, z).add(this.a); this.aim.lerp(this.b, f); }
    this.eye.applyMatrix4(w.frame); this.aim.applyMatrix4(w.frame); this.up.set(0, 1, 0); this.m.lookAt(this.eye, this.aim, this.up); this.q1.setFromRotationMatrix(this.m); const b = ease(this.blend); w.camera.position.lerpVectors(this.from, this.eye, b); w.camera.quaternion.slerpQuaternions(this.fromQ, this.q1, b);
  }
}
