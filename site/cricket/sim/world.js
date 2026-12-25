// The whole physical game as plain JSON state: commands in, events out, 60 ticks a second with four ball steps each.
import { BALLS, boundaryK, DT, GROUND, PITCH, SUB, TICK } from '../core/config.js';
import { add, clamp, dot, len, mad, mul, norm, rnd, sub } from '../core/vec.js';
import { cloneBall, impulse, makeBall, step as stepBall, trace } from '../physics/ball.js';
import { strike, sweep } from '../physics/bat.js';
import { ballHit, batHit, makeWicket, reset, step as stepWicket } from '../physics/wicket.js';
import { DELIVERIES, execute, launch, solve } from '../bowling/deliveries.js';
import { bodyCaps, bounceZ, makeBatter, poseFn, stepBatter } from './batter.js';
import { runTime, stepBowler, underFrom } from './bowler.js';
import { assign, loose, makeField, stepField } from '../fielding/fielding.js';
import { call, CR, dive, groundedAt, makeRun, runTimeOf, stepRun } from './running.js';
import { decide, isWide, lbw } from '../rules/rules.js';
import { look } from '../batting/swing.js';

const IDLE = { az: 0, b: 0, f: 1 }, person = (id, role, look, x, z, yaw, o = {}) => ({ id, role, look, hand: 1, h: 1.78, x, z, yaw, speed: 0, head: null, hip: null, lean: 0, crouch: 0, hl: null, hr: null, fl: null, fr: null, anim: { k: 'idle', t: id * 0.37, v: '' }, ...o });
// [name, x, z] for a right-hander, inside this narrow ground
export const FIELD = [['slip', 1.9, 21.5], ['point', 24, 9], ['cover', 21, -5], ['mid-off', 9, -24], ['mid-on', -9, -24], ['midwicket', -21, -3], ['square leg', -23, 11], ['fine leg', -14, 38], ['third man', 15, 39]];
export class World {
  constructor(cfg = {}) {
    const c = { seed: 1, ball: 'red', pitch: 'balanced', hand: 1, arm: 1, assist: 0.6, bowlerSkill: 0.85, fieldSkill: 0.7, autoRun: false, free: false, rules: {}, wear: 0.15, size: 1, nets: false, from: null, duo: false, field: FIELD, ...cfg }; this.events = [];
    this.s = { cfg: c, tick: 0, t: 0, rng: c.seed | 0, phase: 'ready', pt: 0, readyT: 1.6, runT: 2.9, relT: 0, ball: makeBall(c.ball), bat: { p: [0, 0, 9], q: [0, 0, 0, 1] }, eye: { p: [0, 1.55, 9] }, wk: makeWicket(PITCH.HALF), wk2: makeWicket(-PITCH.HALF), batter: makeBatter(c.hand), next: null, ball0: null, balls: 0, field: makeField(), run: makeRun(), homes: {}, swapped: false,
      people: [person(0, 'striker', 'opener', 0, 9, 0, { hand: c.hand }), person(1, 'nonstriker', 'fresher', -1.35, -9.2, Math.PI), person(2, 'bowler', 'yorker', 0.7, -24, Math.PI, { hand: c.arm, h: 1.84 }), person(3, 'keeper', 'keeper', 0.35 * c.hand, 19.5, 0), person(4, 'umpire', 'umpire', -0.35 * c.arm, -12.6, Math.PI),
        ...c.field.map(([n, x, z], i) => person(5 + i, 'fielder', ['spinner', 'slogger', 'captain', 'fresher', 'legend', 'opener', 'yorker', 'spinner', 'slogger'][i % 9], x * c.hand, z, Math.atan2(x * c.hand - 0, z - 4), { pos: n, anim: { k: 'ready', t: i, v: '' } }))] }; this.setField(c.field);
  }
  setField(f) { const s = this.s, h = s.cfg.hand, z = s.cfg.size, c = s.cfg.size < 1; s.cfg.field = f; f.forEach(([n, x, zz], i) => { s.homes[5 + i] = c && Math.hypot(x, zz) > 14 ? [x * h * z, zz * z] : [x * h, zz]; s.people[5 + i].pos = n; }); }
  setHand(h) { const s = this.s; if (s.cfg.hand === h) return; s.cfg.hand = h; s.batter = makeBatter(h); s.people[0].hand = h; this.setField(s.cfg.field); }
  bk(x, z) { const k = this.s.cfg.size; return boundaryK(x / k, z / k); }
  tipOut() { const H = this.s.cfg.rules, o = this.s.ball0.oneBounce; return !!o && (H.oneBounce || H.oneTip && o.clean); }
  get env() { return { pitch: this.s.cfg.pitch, seed: this.s.cfg.seed }; }
  get stumps() { return this.s.wk.stumps; }
  emit(e) { e.tick = this.s.tick; this.events.push(e); }
  snapshot() { return JSON.parse(JSON.stringify(this.s)); }
  restore(o) { this.s = JSON.parse(JSON.stringify(o)); }

  // d: {id, len, line (m from middle stump towards the off side), kph}. Starts from the bowler's mark after `wait` seconds.
  bowl(d, wait = 1.6) {
    const s = this.s; if (s.run.n % 2) { const [a, b] = s.people, k = a.look, h = a.h; a.look = b.look; b.look = k; a.h = b.h; b.h = h; s.swapped = !s.swapped; this.emit({ type: 'ends' }); } s.run = makeRun(); s.field = makeField(); s.people[1].x = -1.35; s.people[1].z = -CR - 0.2; for (const p of s.people) if (p.role !== 'striker') p.hands = null;
    const D = DELIVERIES[d.id], c = s.cfg, n = { id: d.id, kph: d.kph ?? D.kph[0] + (D.kph[1] - D.kph[0]) * rnd(s), len: d.len ?? D.len, line: d.line ?? D.line ?? 0.1, slip: d.slip || 0, ball: c.ball, hand: c.hand, arm: c.arm, wear: d.wear ?? D.wear ?? c.wear, rev: d.rev, swing: d.swing };
    if (n.rev == null) delete n.rev; if (n.swing == null) delete n.swing;
    s.next = n; s.phase = 'ready'; s.pt = 0; s.readyT = wait; s.runT = runTime(d.id); s.relT = 0; s.ball = makeBall(c.ball); s.ball.wear = n.wear; s.ball0 = null; s.batter.played = false; s.batter.shot = null; s.batter.seenBounce = null; reset(s.wk); reset(s.wk2);
  }
  release(hand) {
    const s = this.s, n = s.next, target = [n.line * s.cfg.hand, PITCH.HALF - n.len], from = s.cfg.from || (s.cfg.rules.underarm ? underFrom(s.cfg.arm) : null); if (from) n.from = from; const sol = solve(n, target, this.env), b = execute(n, sol, s, s.cfg.bowlerSkill, n.slip); s.ball = b; s.phase = 'flight'; s.pt = 0; s.relT = 0;
    s.ball0 = { id: n.id, name: DELIVERIES[n.id].name, kph: len(b.v) * 3.6, target, from: b.p.slice(), rpm: len(b.w) * 9.549, pitched: null, path: [b.p.slice()], bat: null, pad: null, wicket: null, passed: false, rope: 0, keeper: false, far: 0, dead: false, wickets: [], caught: null, touched: false, noball: n.slip > 0.86, wide: false, pass: null, stumped: false };
    s.batter.seenBounce = null; this.emit({ type: 'release', speedKph: s.ball0.kph, kind: n.id, name: s.ball0.name, p: b.p.slice() });
  }
  step(cmds = {}) {
    const s = this.s; this.events = []; s.tick++; s.t += TICK; s.pt += TICK; if (s.phase === 'flight' || s.phase === 'live' || s.phase === 'dead') s.relT += TICK;
    const cmd = cmds[0] || IDLE; if (s.phase === 'flight' && s.batter.seenBounce === null && s.relT > 0.12) s.batter.seenBounce = bounceZ(s.ball, this.env) ?? PITCH.HALF;
    if (s.phase === 'live' && !s.ball0.dead) { const on = cmd.r || 0; const who = s.cfg.duo ? 0 : undefined; if (on === 1) call(this, 'yes', who); else if (on === 2) call(this, 'no', who); else if (on === 3) dive(this, who); this.advise(); }
    if (s.cfg.duo && s.phase === 'live' && !s.ball0.dead && cmds[1]?.r) { const on = cmds[1].r; if (on === 1) call(this, 'yes', 1); else if (on === 2) call(this, 'no', 1); else dive(this, 1); }
    stepRun(this); stepBatter(this, s.batter, cmd); this.runners(); const F = s.field, hand = s.phase !== 'ready' && F.main ? null : stepBowler(this);
    if (s.phase === 'ready' || s.phase === 'runup') { if (s.next) { if (hand) s.ball.p = hand.slice(); if (s.phase === 'ready' && s.pt >= s.readyT) { s.phase = 'runup'; s.pt = 0; } else if (s.phase === 'runup' && s.pt >= s.runT - 1e-6 && !s.next.hidden) this.release(hand); } } else if (s.ball.live) this.moveBall();
    if (s.cfg.nets) { for (const p of s.people) if (p.role !== 'striker' && p.role !== 'bowler') p.anim.t += TICK; } else if (F.main) { stepField(this); loose(this); } else { this.keeper(); stepField(this); } this.others(); for (let i = 0; i < SUB; i++) { stepWicket(s.wk); stepWicket(s.wk2); } if (s.phase === 'flight' || s.phase === 'live') this.judge();
  }
  moveBall() {
    const s = this.s, b = s.ball, bt = s.batter, B = s.ball0, near = b.p[2] > 4 && b.p[2] < 11.5 && Math.abs(b.p[0]) < 3, me = s.people[0];
    for (let i = 0; i < SUB; i++) {
      let left = DT; const t0 = s.t - TICK + i * DT;
      if (near && b.live && me.head) {
        const pf = poseFn(bt, t0), pk = bt.plan ? bt.plan.peak : bt.lift > 0 ? 9 : 4, hot = !(B.batT > t0 - 0.03), h = hot ? sweep(b, pf, left, pk) : null, pad = this.bodyHit(b, me, h ? h.t : left), wk = ballHit(s.wk, { ...b, p: b.p.slice(), v: b.v.slice() }, 0) && null;
        if (h && !(pad && pad.t < h.t)) {
          b.p = mad(b.p, b.v, h.t); const m = strike(b, h, pf, bt.plan ? bt.plan.soft : 0.6);
          if (m) { left -= h.t; B.batT = t0 + h.t; const sh = bt.shot, n = B.bat ? B.bat.n + 1 : 1; B.path.push(b.p.slice()); const e = { type: 'bat', p: b.p.slice(), q: m.q, speed: m.speed, part: m.part, bx: m.bx, by: m.by, exitKph: m.exitKph, launch: m.launch, az: m.az, batSpeed: m.batSpeed, stroke: bt.plan ? sh?.id : null, late: sh?.late ?? null, n }; if (!B.bat || m.dv > 6 && !B.bat.stroke) { B.bat = e; if (sh) sh.hit = e; } else B.bat.n = n; this.emit(e); s.phase = 'live'; B.bouncesAtBat = b.bounces; B.fresh = true; }
        } else if (pad) { b.p = mad(b.p, b.v, pad.t); const v = -dot(b.v, pad.n); if (!B.pad) B.pad = { p: b.p.slice(), v: b.v.slice(), w: b.w.slice(), afterBat: !!B.bat, part: pad.part }; impulse(b, pad.n, 0.22, 0.4); b.rolling = false; left -= pad.t; this.emit({ type: 'pad', part: pad.part, p: b.p.slice(), speed: v }); }
      }
      for (const w of [s.wk, s.wk2]) if (Math.abs(b.p[2] - w.z) < 0.6 && Math.abs(b.p[0]) < 0.5) { const speed0 = len(b.v), was = w.broken, h = ballHit(w, b, left); if (h) { left -= h.t || 0; this.emit({ type: 'wicket', p: b.p.slice(), speed: speed0, end: w === s.wk ? 0 : 1, bails: h.bails, broke: h.first }); if (h.first && !was) this.wicketDown({ end: w === s.wk ? 0 : 1, by: 'ball', broke: true, t: t0 + (h.t || 0) }); } }
      const hit = stepBall(b, Math.max(0, left), this.env); if (hit) { if (!hit.grass && !B.pitched && !B.bat) B.pitched = [hit.p[0], hit.p[2]]; if (B.bat && !B.carry) B.carry = Math.hypot(hit.p[0] - B.bat.p[0], hit.p[2] - B.bat.p[2]); if (hit.speed > 0.6) this.emit({ type: 'bounce', p: hit.p, speed: hit.speed, surface: hit.grass ? 'grass' : 'pitch' }); }
    }
    if (bt.plan && !s.wk.broken) { const f = poseFn(bt, s.t), h = batHit(s.wk, f(-DT), f(0), DT); if (h && B && !B.wickets.length && !s.run.on) { this.wicketDown({ end: 0, by: 'bat', broke: true, t: s.t }); this.emit({ type: 'wicket', p: [0, 0.6, s.wk.z], speed: h.speed, end: 0, bails: h.bails, broke: true }); } }
    if (!B.pass && b.p[2] > CR) B.pass = [b.p[0], b.p[1]]; if (s.cfg.nets) this.cage(); if (s.cfg.rules.object && B.bat) this.bin(); if (B.fresh) { B.fresh = false; if (!s.cfg.nets) assign(this, !B.assigned); B.assigned = true; }
    if (s.tick % 2 === 0 && B.path.length < 700) B.path.push([+b.p[0].toFixed(3), +b.p[1].toFixed(3), +b.p[2].toFixed(3)]);
  }
  // Practice nets: 3.5 m wide, 4 m high, closed behind the batter. The mesh takes nearly all the pace out of the ball.
  cage() {
    const s = this.s, b = s.ball, B = s.ball0; if (B.bat && B.free === undefined) { const r = trace(b, this.env, 9, (c, t, p, h) => !!h); B.free = Math.hypot(r.b.p[0] - B.bat.p[0], r.b.p[2] - B.bat.p[2]); }
    for (const [i, lo, hi] of [[0, -1.72, 1.72], [1, -9, 3.72], [2, -11.6, PITCH.HALF + 1.7]]) if (b.p[i] < lo || b.p[i] > hi) { const out = b.p[i] < lo ? -1 : 1; if (b.v[i] * out > 0) { const v = Math.abs(b.v[i]); b.v = b.v.map((q, j) => j === i ? -q * 0.07 : q * 0.35); b.w = b.w.map((q) => q * 0.2); if (v > 1.5) { this.emit({ type: 'net', p: b.p.slice(), speed: v }); B.net = true; } } b.p[i] = b.p[i] < lo ? lo : hi; }
  }
  // Gully: the dustbin. Hit it and you are out.
  bin() { const s = this.s, b = s.ball, B = s.ball0, [x, z] = s.cfg.rules.object, d = Math.hypot(b.p[0] - x, b.p[2] - z); if (d < 0.36 && b.p[1] < 0.95) { const n = [(b.p[0] - x) / (d || 1), 0, (b.p[2] - z) / (d || 1)]; if (dot(b.v, n) < 0) { impulse(b, n, 0.35, 0.4); b.p[0] = x + n[0] * 0.37; b.p[2] = z + n[2] * 0.37; b.rolling = false; if (!B.object) { B.object = true; this.emit({ type: 'bin', p: b.p.slice(), speed: len(b.v) }); } } } }
  bodyHit(b, me, h) {
    let best = null; const R0 = BALLS[b.kind].r; for (const [a, c, r, part] of bodyCaps(me)) for (let k = 0; k <= 3; k++) { const t = h * k / 3, p = mad(b.p, b.v, t), ab = sub(c, a), u = clamp(dot(sub(p, a), ab) / (dot(ab, ab) || 1), 0, 1), q = mad(a, ab, u), d = sub(p, q), l = len(d); if (l < r + R0) { const n = norm(d); if (dot(b.v, n) < -0.2 && (!best || t < best.t)) best = { t, n, part }; break; } } return best;
  }
  keeper() {
    const s = this.s, k = s.people[3], b = s.ball, spin = s.next && DELIVERIES[s.next.id].type === 'spin', home = [0.35 * s.cfg.hand, spin ? PITCH.HALF + 1.5 : 19.2]; let tx = home[0], tz = home[1], hands = null; k.crouch = s.phase === 'flight' || s.phase === 'live' ? Math.max(0, k.crouch - TICK * 1.7) : Math.min(1, k.crouch + TICK * 1.4);
    if (b.live && !s.ball0?.keeper && b.v[2] > 2 && b.p[2] > -2 && b.p[2] < k.z + 0.2) { const r = trace(b, this.env, 1.6, (c) => c.p[2] >= k.z - 0.35, null, DT * 2); if (r.ok && Math.abs(r.b.p[0] - k.x) < 4) { tx = r.b.p[0]; hands = [r.b.p[0], clamp(r.b.p[1], 0.08, 2.3), k.z - 0.35]; } }
    const go = clamp(tx - k.x, -TICK * 3.6, TICK * 3.6), gz = clamp(tz - k.z, -TICK * 4, TICK * 4); k.x += go; k.z += gz; k.speed = Math.hypot(go, gz) / TICK; k.yaw = 0; const reach = 0.95, c = [k.x, 0.95 - 0.45 * k.crouch, k.z - 0.38]; if (!hands) hands = [k.x, 0.75 - 0.3 * k.crouch, k.z - 0.38];
    const d = sub(hands, [k.x, 1.05, k.z]), l = len(d), H = l > reach ? add([k.x, 1.05, k.z], mul(d, reach / l)) : hands, pr = k.hands || c, H2 = pr.map((v, i) => v + clamp(H[i] - v, -TICK * 5, TICK * 5)); k.hands = H2; k.hl = [H2[0] - 0.07, H2[1], H2[2]]; k.hr = [H2[0] + 0.07, H2[1], H2[2]];
    if (b.live && !s.ball0?.keeper && len(sub(b.p, H2)) < 0.17 + len(b.v) * TICK * 0.5 && b.v[2] > 0.5) { this.emit({ type: 'glove', id: 3, speed: len(b.v), p: b.p.slice() }); s.ball0.keeper = true; s.ball0.keeperT = s.t; b.live = false; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
    if (s.ball0?.keeper && !b.live) { b.p = [H2[0], H2[1], H2[2]]; const B = s.ball0; if (!B.dead && !B.wickets.length && s.batter.adv > 0.3 && k.z < PITCH.HALF + 2 && s.t - B.keeperT > 0.26) { B.stumped = true; this.breakWicket(0, 3); } } k.anim.k = k.crouch > 0.4 ? 'crouch' : 'ready'; k.anim.t += TICK;
  }
  others() { const s = this.s, b = s.ball; for (const p of s.people) if (p.role === 'umpire' || p.role === 'nonstriker' && !s.run.on) p.anim.t += TICK; }
  // ---------- running and run-outs ----------
  legAt(l, t) { const back = Math.max(0, this.s.t - t); return { ...l, z: l.z - (l.dir || 0) * l.v * back }; }
  shortAt(end, t = this.s.t) { const s = this.s, R = s.run; if (!R.on) return end === 0 && s.batter.adv > 0.3 && !R.n; const L = R.legs.filter((x) => x.to === end); return !L.length || !L.some((l) => groundedAt(this.legAt(l, t), end)); }
  // Who is out when that wicket is broken: the runner making for it, or, with both at one end, the one who got there second
  shortWho(end) { const L = this.s.run.legs; let i = L.findIndex((l) => l.to === end); if (i < 0) i = L[0].since > L[1].since ? 0 : 1; return i; }
  danger() { const R = this.s.run; if (!R.on) return this.s.ball.p[2] < 0 ? 1 : 0; const left = [0, 1].map((e) => { const l = R.legs.find((x) => x.to === e); return l ? Math.abs(l.z - (e === 0 ? CR : -CR)) : 15; }), b = this.s.ball.p, d = [Math.hypot(b[0], b[2] - PITCH.HALF), Math.hypot(b[0], b[2] + PITCH.HALF)]; return left[0] / 6 - d[0] / 24 >= left[1] / 6 - d[1] / 24 ? 0 : 1; }
  breakWicket(end, id) { const s = this.s, w = end === 0 ? s.wk : s.wk2; if (w.broken) { const x = w.stumps[1]; if (x.free) return; x.free = x.down = true; x.v = [0.4, 1.6, end ? -1.5 : 1.5]; x.w = [3, 0, 1]; } for (const b of w.bails) if (b.on) { b.on = false; b.live = true; b.v = [(b.p[0] > 0 ? 0.6 : -0.6), 1.4, end ? -1 : 1]; b.w = [8, 3, 9]; } w.broken = w.busy = true; this.emit({ type: 'wicket', p: [0, 0.7, w.z], speed: 6, end, bails: 2, broke: true, by: id }); this.wicketDown({ end, by: 'hand', id, broke: true, t: s.t }); }
  wicketDown(k) { const s = this.s, B = s.ball0; if (!B || B.dead) return; k.short = null; if ((B.bat || B.pad) && s.run.on && this.shortAt(k.end, k.t)) k.short = this.shortWho(k.end); else if (k.by !== 'bat' && B.touched && !s.run.on && this.shortAt(k.end)) k.short = 0; B.wickets.push(k); B.wicket ||= k; if (k.short != null) this.emit({ type: 'runout', who: k.short, end: k.end, id: k.id ?? null, direct: k.by === 'ball' }); }
  // What a sensible partner would say: is there time for one more?
  advise() { const s = this.s, R = s.run, F = s.field, B = s.ball0; R.advice = null; if (B.caught || F.rope && F.main && F.main.cost > 6) return; const need = runTimeOf(R.on), m = F.main && F.jobs[F.main.id]; let t; if (F.holder >= 0) t = 0.35 - F.holdT; else if (F.lastThrow > 0) t = 0; else t = m ? m.t - s.t + 0.5 : 0; const p = F.holder >= 0 || !m ? s.ball.p : [m.x, 0, m.z], thr = Math.min(Math.hypot(p[0], p[2] - PITCH.HALF), Math.hypot(p[0], p[2] + PITCH.HALF)) / 23 + 0.25, left = R.on ? Math.max(...R.legs.map((l) => Math.abs(l.z - (l.to === 0 ? CR : -CR)))) / 5.8 : 0, spare = Math.max(0, t) + thr - left - need; R.spare = spare; if (m?.air && !R.on && F.holder < 0 && B.bat) { R.advice = 'WAIT'; return; } R.advice = spare > 0.6 ? 'YES' : spare > 0 ? 'RISKY' : 'NO'; if (s.cfg.autoRun && s.relT > 0.5 && !R.again && (R.on ? left < 1.6 && spare > 0.5 : spare > 0.3) && s.t - B.batT > 0.25 && R.n < 3) call(this, 'yes'); }
  runners() {
    const s = this.s, R = s.run, h = s.cfg.hand; if (!R.on && !R.n && !(s.cfg.duo && R.legs.some((l) => l.on))) { const o = s.people[1], back = s.phase === 'live' ? 1.4 : s.phase === 'flight' ? 0.7 * Math.min(1, s.relT * 3) : 0; o.z += (-CR - 0.2 + back - o.z) * 0.08; o.speed = 0; if (o.anim.k === 'run') o.anim.k = 'idle'; R.legs[1].z = o.z; R.legs[0].z = s.batter.z - s.batter.adv; o.yaw = Math.PI; return; }
    R.legs.forEach((l, i) => { const o = s.people[i], dir = l.dir || (l.to === 0 ? 1 : -1), side = i === 0 ? 1.15 : -1.35, left = Math.abs(l.z - (l.to === 0 ? CR : -CR)); o.x += (side - o.x) * 0.1; o.z = l.z; o.yaw = dir < 0 ? 0 : Math.PI; o.speed = l.on ? l.v : 0; o.anim.k = l.dive ? 'dive' : l.on && l.v > 0.6 ? 'run' : 'idle'; o.anim.t += TICK; o.fl = o.fr = o.hip = o.head = null; o.crouch = l.dive ? 1 : 0; o.lean = 0;
      if (i === 0) { const low = l.on && left < 2.4 ? 1 : 0, dk = Math.min(1, (l.dive || 0) * 3), x = o.x + 0.3, y = 1.0 - 0.45 * low - 0.35 * dk, H = [x, y, l.z + dir * (0.25 + 0.5 * low)], P = look([x + 0.12, low ? 0.03 : 0.62, l.z + dir * (0.75 + 0.45 * low)], H, [0, 1, 0.01]); s.bat.p = P.p; s.bat.q = P.q; const q = (k) => { const u = [0, 1, 2].map((j) => H[j] - P.p[j]), L = Math.hypot(...u); return P.p.map((v, j) => v + u[j] / L * k); }; o.hl = q(0.755); o.hr = q(0.635); const bob = l.on ? Math.abs(Math.sin(o.anim.t * 9)) * 0.035 : 0, e = [o.x, 1.62 + bob - 0.95 * dk, l.z + dir * 0.1]; for (let j = 0; j < 3; j++) s.eye.p[j] += (e[j] - s.eye.p[j]) * 0.35; } else o.hl = o.hr = null; });
  }
  // ---------- when is the ball dead, and what was it ----------
  judge() {
    const s = this.s, b = s.ball, B = s.ball0, F = s.field; if (B.dead) return; if (B.bat) B.far = Math.max(B.far, Math.hypot(b.p[0] - B.bat.p[0], b.p[2] - B.bat.p[2])); const out = this.bk(b.p[0], b.p[2]) >= 1; let why = null, hold = 0;
    if (out && b.live) { const clean = B.bat && b.bounces === B.bouncesAtBat && !b.rolling && !B.touched; B.rope = clean ? 6 : 4; if (clean) { const r = trace(b, this.env, 9, (c, t, p, h) => !!h); B.carry = Math.hypot(r.b.p[0] - B.bat.p[0], r.b.p[2] - B.bat.p[2]); } this.emit({ type: 'rope', p: b.p.slice(), air: clean }); why = 'rope'; }
    else if (s.cfg.nets) { if (len(b.v) < 0.6 || s.relT > 3.2 || b.p[2] > PITCH.HALF + 1.6) hold = 0.35; } else if (B.caught || B.object || this.tipOut()) hold = 1.0; else if (B.wicket && (B.wicket.short != null || !B.touched && B.wicket.end === 0 && !s.run.on)) hold = 1.0; else if (B.keeper) hold = B.stumped ? 0.9 : s.batter.adv > 0.3 ? 1.1 : 0.5; else if (F.holder >= 0 && !s.run.on && F.holdT > 0.55) hold = 0.15; else if (!F.main && len(b.v) < 0.25 && b.rolling) hold = 0.3; else if (s.relT > 26) why = 'time';
    if (hold) { B.wait = (B.wait || 0) + TICK; if (B.wait >= hold) why = why || (B.caught ? 'caught' : B.wicket ? 'wicket' : 'held'); } else B.wait = 0; if (why) this.finish(why);
  }
  facts() {
    const s = this.s, B = s.ball0, h = s.cfg.hand; let hits = null; if (B.pad && !B.pad.afterBat) { const c = { ...s.ball, p: B.pad.p.slice(), v: B.pad.v.slice(), w: B.pad.w.slice(), rolling: false }, r = trace(c, this.env, 1, (q) => q.p[2] >= PITCH.HALF); hits = r.ok && Math.abs(r.b.p[0]) < 0.150 && r.b.p[1] < 0.735; }
    const f = { bat: !!B.bat, pad: B.pad, pitched: B.pitched, caught: B.caught, wickets: B.wickets, rope: B.rope, touched: B.touched, thrown: s.field.thrown > 0, runs: s.run.n, runStarted: s.run.n > 0 || s.run.on, noball: B.noball, wide: !B.bat && !B.pad && !!B.pass && isWide(B.pass[0], B.pass[1], h, s.people[0].x), shot: !!s.batter.shot?.live, hand: h, stumped: B.stumped, free: s.cfg.free, straight: !!B.bat && Math.abs(B.bat.az) < 0.21, oneBounce: this.tipOut() ? B.oneBounce.id : null, object: !!B.object, zone: !!s.cfg.rules.zone && !!B.bat && Math.abs(B.bat.az * h * 57.3 - s.cfg.rules.zone[0]) < s.cfg.rules.zone[1], thrower: s.field.thrower ?? null, handled: B.touched }; f.lbw = lbw(f, hits); return f;
  }
  finish(why) {
    const s = this.s, B = s.ball0; B.dead = true; s.phase = 'dead'; s.pt = 0; s.balls++; const sh = s.batter.shot, f = this.facts(), d = decide(f, { house: s.cfg.rules }); if (s.run.on) s.run.on = false; s.ball.live = why === 'rope' ? s.ball.live : false;
    this.emit({ type: 'result', id: s.balls, why, runs: d.bat, total: d.runs, out: d.out ? d.out.how : null, decision: d, shot: sh ? { ...sh, hit: B.bat } : null, ball: { name: B.name, id: B.id, kph: B.kph, rpm: B.rpm, pitched: B.pitched, from: B.from, pass: B.pass }, path: B.path, carry: s.cfg.nets ? B.free || 0 : B.carry || 0, predicted: s.cfg.nets, far: B.far, catch: B.caught });
  }
}
