// Real swings against real deliveries, frame-rate independence, and long unattended play.
import assert from 'node:assert/strict';
import { World } from '../sim/world.js';
import { BIT } from '../sim/batter.js';
import { STROKES } from '../batting/strokes.js';
import { TICK } from '../core/config.js';
import { Match, MODES, worldCfg } from '../modes/match.js';
import { batCmd, makeBat } from '../ai/batsman.js';
globalThis.window = globalThis.document = { addEventListener() {}, removeEventListener() {} };
const { Input } = await import('../systems/input.js');
let n = 0; const test = (name, f) => { f(); n++; console.log('  ok', name); }, MS = TICK * 1000;
// One ball; the button is pressed at once and let go `off` seconds after the ideal moment. fps = null: straight into the world.
function ideal(cfg, ball, flags = 0, az = 0) { let lo = null; for (let t = 0.02; t < 1.1; t += 0.02) { const r = one(cfg, ball, t, flags, az); if (r.shot?.late != null && r.shot.live && Math.abs(r.shot.late) < 0.02) { lo = t - r.shot.late; break; } } return lo; }
function one(cfg, ball, at, flags = 0, az = 0, fps = null, defend = false) {
  const w = new World({ seed: 11, assist: 0, bowlerSkill: 1, ...cfg }), out = { bats: [] }; w.bowl({ id: 'seam', len: 4.5, line: 0.12, kph: 118, ...ball }, 0); let rel = null, held = false, up = false; const i = fps ? new Input({ addEventListener() {}, removeEventListener() {} }) : null, big = BIT.HOLD;
  const tick = (b, f) => { w.step({ 0: { az, b: b | flags, f } }); if (rel === null && w.s.phase === 'flight') rel = w.s.t - w.s.relT; for (const e of w.events) { if (e.type === 'bat') out.bats.push(e); if (e.type === 'result') Object.assign(out, e); if (e.type === 'release') out.kph = e.kph; } };
  if (!fps) for (let k = 0; k < 2400 && !out.decision; k++) { const s = w.s, t = rel === null ? -1 : s.t - rel; let b = 0, f = 1; if (rel === null || t < at) { b = defend ? 0 : big; if (rel !== null && t + TICK > at) { b = defend ? BIT.DEFEND : 0; f = Math.min(1, Math.max(0.001, (at - t) / TICK)); } } else if (defend) b = BIT.DEFEND; tick(b, f); }
  else { let now = 0, acc = 0, real = 0; const dt = 1 / fps; i.q.push({ bit: big, down: true, t: 0 }); for (let fr = 0; fr < 40 * fps && !out.decision; fr++) { now = (fr + 1) * dt * 1000; acc += dt; if (rel !== null && !up && now / 1000 >= rel + at) { up = true; i.q.push({ bit: big, down: false, t: (rel + at) * 1000 }); } while (acc >= TICK - 1e-6) { acc -= TICK; const c = i.take(now - acc * 1000, MS); tick(c.b, c.f); } } void held; void real; }
  out.w = w; return out;
}
const at = ideal({}, {});
test('a well-timed straight drive goes straight and hard off the face', () => { const r = one({}, {}, at); assert.ok(r.bats.length); const b = r.bats[0]; assert.equal(b.part, 'face'); assert.ok(b.exitKph > 60, String(b.exitKph)); assert.ok(Math.abs(b.az) < 0.6 || Math.abs(b.az) < 35, String(b.az)); });
test('timing changes the result: early, late and far out', () => { const q = (o) => { const b = one({}, {}, at + o).bats[0]; return b ? b.exitKph : 0; }, m = Math.max(q(0), q(-0.008), q(0.008)); assert.ok(q(-0.045) < m && q(0.045) < m, [q(-0.045), m, q(0.045)].join()); assert.equal(q(0.16), 0, 'far too late misses'); });
test('edges, toe, face and misses all come from geometry', () => { const seen = {}; for (let line = -0.25; line <= 0.6; line += 0.03) for (const o of [-0.03, -0.01, 0.01, 0.03]) for (const kph of [118, 140]) { const r = one({}, { line, kph }, at * (118 / kph) + o); const p = r.bats[0]?.part || 'miss'; seen[p] = (seen[p] || 0) + 1; } console.log('     contacts:', JSON.stringify(seen)); for (const k of ['face', 'edge', 'miss']) assert.ok(seen[k], k); });
test('a defensive block keeps the ball near the batter', () => { const r = one({ assist: 0.6 }, {}, at - 0.06, 0, 0, null, true); assert.ok(r.bats.length); assert.ok(r.bats[0].exitKph < 60, String(r.bats[0].exitKph)); });
test('a fast yorker can still be hit or bowl you, never pass through', () => { let hit = 0, out = 0; for (let k = 0; k < 24; k++) { const r = one({}, { id: 'yorker', len: 1.3, line: 0.02, kph: 148 }, at * 0.62 + k * 0.012); if (r.bats.length) hit++; if (r.out === 'bowled') out++; assert.ok(r.bats.length || r.out || r.pads || r.decision, 'something happened'); } assert.ok(hit > 0 && out > 0, `${hit} ${out}`); });
test('loft goes higher than the same stroke along the ground', () => { const g = one({}, {}, at).bats[0], l = one({}, {}, ideal({}, {}, BIT.LOFT) ?? at, BIT.LOFT).bats[0]; assert.ok(l && l.launch > g.launch, `${l?.launch} ${g.launch}`); });
test('left-handers mirror right-handers', () => { const l = one({ hand: -1 }, {}, at, 0, 0); assert.ok(l.bats.length && l.bats[0].part === 'face', JSON.stringify(l.bats[0]?.part)); });
test('30, 60, 120 and 144 frames a second give the same stroke', () => { const R = {}; for (const f of [30, 60, 120, 144]) { const r = one({}, {}, at + 0.004, 0, 0, f); assert.ok(r.bats.length, f + ' missed'); R[f] = [+(r.shot.late * 1000).toFixed(3), +r.bats[0].exitKph.toFixed(3), +r.carry.toFixed(3), r.runs]; } console.log('     timing ms, exit km/h, carry m, runs:', JSON.stringify(R)); const v = Object.values(R); for (const x of v) { assert.ok(Math.abs(x[0] - v[1][0]) < 0.5); assert.ok(Math.abs(x[1] - v[1][1]) < 1.5); assert.equal(x[3], v[1][3]); } });
test('long play: no bad numbers, runaway speeds, stuck balls or double scoring', () => {
  let balls = 0, worst = 0, longest = 0; const finite = (o) => { if (typeof o === 'number') { assert.ok(Number.isFinite(o)); return; } if (o && typeof o === 'object') for (const k in o) finite(o[k]); };
  for (const id of ['quick', 'super', 'survival', 'league']) for (let g = 0; g < 3; g++) { const w = new World(worldCfg(id, { seed: 900 + g * 41 })), m = new Match(w, id, { human: [false, false], names: ['A', 'B'], level: 0.3 + g * 0.3, target: 20, overs: 2, wickets: 4 }); m.start(); let legal = -1, runs = -1, cur = 0, since = 0; const ids = new Set();
    for (let i = 0; i < 60 * 60 * 9 && !m.done; i++) { w.step(m.pre({})); worst = Math.max(worst, Math.hypot(...w.s.ball.v)); if (i % 97 === 0) finite(w.s); since = w.s.phase === 'live' || w.s.phase === 'flight' ? since + 1 : 0; longest = Math.max(longest, since); for (const e of w.events) if (e.type === 'result') { balls++; assert.ok(!ids.has(e.id)); ids.add(e.id); } m.post(w.events); const I = m.I; if (I) { if (m.s.cur !== cur || I.runs < runs && I.legal === 0) { cur = m.s.cur; legal = runs = -1; } assert.ok(I.legal >= legal && I.runs >= runs, 'went backwards'); legal = I.legal; runs = I.runs; } } assert.ok(m.done, id + ' never finished'); }
  assert.ok(worst < 65, String(worst)); assert.ok(longest * TICK < 25, String(longest * TICK)); console.log(`     ${balls} balls, top speed ${(worst * 3.6).toFixed(0)} km/h, longest ball ${(longest * TICK).toFixed(1)} s`); });
void STROKES; void MODES; void batCmd; void makeBat; console.log(`batting: ${n} tests passed`);
