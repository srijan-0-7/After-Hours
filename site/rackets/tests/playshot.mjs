// Plays a computer match behind the first-person camera and takes pictures at chosen moments. node playshot.mjs sport outdir time
import { open } from './lib.mjs'; const [,, sport, out, time = 'morning'] = process.argv, { p, done } = await open();
await p.evaluate(async ({ sport, time }) => {
  const { Stage } = await import('/rackets/render/stage.js'), { View } = await import('/rackets/render/view.js'), { World } = await import('/rackets/sim/world.js'), { AI, profile } = await import('/rackets/sim/ai.js'); const st = new Stage({ container: document.getElementById('a'), sport, quality: 'high', time }); await st.init(); const w = new World({ sport, seed: 5, first: 0 }), A = [0, 1].map((i) => new AI(i, profile('professional'), 4)); A.forEach((a) => a.dress(w.s.pl[a.id])); const v = new View(st, sport, ['you', 'captain']); const G = (p) => w.canPlay(p) ? (w._gg = w.ideal(p))?.p : null;
  Object.assign(window, { w, v, st, run(n, cam) { let ev = []; for (let i = 0; i < n; i++) { w.step({ 0: A[0].cmd(w), 1: A[1].cmd(w) }); ev.push(...w.events.map((e) => e.type)); this.draw(cam, 1 / 60); } return ev; }, draw(cam, dt) { const s = w.s, B = s.ball, live = s.phase === 'rally' || s.phase === 'point' || s.phase === 'toss'; v.people.serving = s.phase === 'serve' || s.phase === 'ready' ? s.srv : -1; v.people.sync(s.pl, s.t, dt, { ball: B.p, guess: G, hide: cam ? -1 : 0 }); if (!cam) v.eye(s.pl[0], B.p, dt, { live, coming: w.canPlay(s.pl[0]) }); else v.look(...cam); v.arm.show(!cam); if (!cam) v.arm.sync(s.pl[0], s.t, dt, st.camera, G(s.pl[0]), s.srv === 0 && (s.phase === 'serve' || s.phase === 'ready') ? B.p : null); v.ball.sync(B.p, B, dt, { live, fast: 1, aim: cam ? null : v.aimPoint(s.pl[0]) }); st.update(dt); st.render(); }, until(f, cam, m = 900) { for (let i = 0; i < m; i++) { this.run(1, cam); if (f(w.s, w.events)) return i; } return -1; } });
}, { sport, time });
let n = 0; const shot = async (name) => { await p.screenshot({ path: `${out}/p_${sport}_${n++}_${name}.png` }); };
const side = sport === 'tt' ? [[3.3, 1.7, 2.6], [0, 0.9, 0], 48] : [[7.4, 2.1, 5.5], [0, 1.1, 0], 48], front = sport === 'tt' ? [[0.7, 1.45, -0.3], [0, 1.0, -2.2], 50] : [[1.1, 1.5, -1.2], [0, 1.1, -4.4], 52];
await p.evaluate(() => { run(50); }); await shot('ready');
await p.evaluate(() => { until((s) => s.shots === 1); run(4); }); await shot('served');
await p.evaluate(() => { until((s, e) => s.pl[0].sw?.k === 'load' && s.phase === 'rally'); run(6); }); await shot('load');
await p.evaluate(() => { until((s, e) => e.some((x) => x.type === 'hit' && x.id === 0 && !x.serve)); }); await shot('hit');
await p.evaluate(() => { run(6); }); await shot('follow');
await p.evaluate((c) => { until((s, e) => e.some((x) => x.type === 'hit' && x.id === 1), c, 400); draw(c, 0.001); }, front); await shot('foe');
await p.evaluate((c) => { until((s, e) => s.pl[1].sw?.k === 'load', c, 900); run(8, c); }, front); await shot('foeload');
await p.evaluate((c) => { until((s, e) => e.some((x) => x.type === 'hit'), c, 900); draw(c, 0.001); }, side); await shot('side');
console.log(p.errs.slice(0, 8).join('\n')); await done();
