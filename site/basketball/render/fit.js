// Getting a hall ready behind its loading screen, on any device: every shader built before the first ball, and a picture this device can hold.
// Shared by basketball, badminton, table tennis and cricket.
const THREE = globalThis.THREE, LEVELS = ['low', 'medium', 'high', 'ultra'], rest = (ms = 0) => new Promise((r) => setTimeout(r, ms));

/** Asks for every shader the stage draws with, all at once, then waits for the driver without holding the page. */
export async function buildShaders(stage, lights, tick = () => {}) {
  const r = stage.renderer, main = stage.post?.main || null, seen = new Set(), list = [], s = new THREE.Scene(), check = () => { if (stage.dead) throw new Error('stage closed'); }; s.fog = stage.scene.fog;
  stage.scene.traverse((o) => { for (const m of [].concat(o.material || [])) { const k = m.uuid + (o.isInstancedMesh ? (o.instanceColor ? 'c' : 'i') : '') + (o.isSkinnedMesh ? 's' : '') + (o.receiveShadow ? 'r' : ''); if (!seen.has(k)) { seen.add(k); list.push(o); break; } } });
  let last = performance.now(); const breathe = async (k) => { if (performance.now() - last > 20) { tick(k); await rest(); check(); last = performance.now(); } };
  // A shader depends on what it draws into, so each is asked for with its real target.
  for (let i = 0; i < list.length; i++) { s.children = [lights, list[i]]; r.setRenderTarget(main); r.compile(s, stage.camera); r.setRenderTarget(null); await breathe(i / list.length * 0.4); } s.children = [];
  if (stage.post) { const p = stage.post, q = new THREE.Mesh(p.quad.geometry), z = new THREE.Scene(); z.add(q); for (const k in p) if (p[k]?.isShaderMaterial) { q.material = p[k]; r.setRenderTarget(k === 'comp' ? null : main); r.compile(z, p.cam); r.setRenderTarget(null); } await breathe(0.4); }
  if (r.programsPending) { const n = r.info.programs.length, t0 = performance.now(); for (let left = r.programsPending(); left && performance.now() - t0 < 15000; left = r.programsPending()) { tick(0.4 + 0.5 * (1 - left / n)); await rest(12); check(); } }
  for (const p of r.info.programs.slice()) { p.getUniforms(); await breathe(0.95); }
  for (const p of r.info.programs) if (!p.kept) { p.kept = true; p.usedTimes++; } // kept until the hall closes, also when the last player who used it walks off
  tick(1);
}

/** Best of a few whole frames: [the whole, the part spent waiting for the graphics chip], in ms. */
export function frameTime(stage, n = 4) { const g = stage.renderer.getContext(), px = new Uint8Array(4); let best = 1e9, wait = 0; for (let i = 0; i < n; i++) { const t = performance.now(); stage.update(0.016); stage.render(); const w = performance.now(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const e = performance.now(); if (i && e - t < best) { best = e - t; wait = e - w; } } return [best, wait]; }

/** Lowers the level, then the resolution, until a frame fits. Returns the level it settled on. */
export async function fitQuality(stage, lights, budget = 13) {
  for (let i = 0; i < 4; i++) {
    const [t, wait] = frameTime(stage), q = LEVELS.indexOf(stage.quality); if (t <= budget) break;
    if (!q) { if (wait > 9) stage.setResolution(Math.max(0.6, Math.sqrt(9 / wait))); break; }
    stage.setQuality(LEVELS[t > budget * 2.2 ? 0 : q - 1]); await buildShaders(stage, lights); await rest();
  }
  return stage.quality;
}
