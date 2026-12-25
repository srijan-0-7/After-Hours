// Puts simulation (or replay, or network) players and balls into the scene. Owns no game state.
import { PlayerRig } from './characters.js';
import { FirstPersonArms } from './arms.js';
import { createBallMesh, disposeBall, disposeAllShared } from './balls.js';
const THREE = globalThis.THREE;

export class Cast {
  constructor(scene) { this.scene = scene; this.rigs = new Map(); this.balls = new Map(); this.arms = null; this.armLook = ''; this.shadow = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); this.seen = new Set(); this.ghost = null; this.ghostLook = ''; }
  /** me: player drawn in first person (arms and a shadow only) or null for third person. */
  update(players, balls, me, camera, dt) {
    const S = this.seen; S.clear(); let held = null;
    for (const p of players) {
      if (!p) continue; let r = this.rigs.get(p.id); if (!r || r.id !== p.look) { if (r) r.dispose(); r = new PlayerRig(p.look); this.scene.add(r.group); r.skin = r.mesh.material; this.rigs.set(p.id, r); }
      const own = me && p.id === me.id, m = own ? this.shadow : r.skin; if (r.mesh.material !== m) { r.mesh.material = m; r.mesh.receiveShadow = !own; }
      let b = null; if (p.ball >= 0) for (const q of balls) if (q.id === p.ball && q.st === 'held') b = q.p; if (own) held = b; r.update(p, dt, b || undefined); S.add(p.id);
    }
    for (const [id, r] of this.rigs) if (!S.has(id)) { r.dispose(); this.scene.remove(r.group); this.rigs.delete(id); }
    S.clear();
    for (const b of balls) { let m = this.balls.get(b.id); if (!m || m.userData.skin !== b.skin && !(m.userData.asked === b.skin)) { if (m) disposeBall(m); m = createBallMesh(b.skin); m.userData.asked = b.skin; this.scene.add(m); this.balls.set(b.id, m); } m.position.set(b.p[0], b.p[1], b.p[2]); m.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]); S.add(b.id); }
    for (const [id, m] of this.balls) if (!S.has(id)) { disposeBall(m); this.balls.delete(id); }
    if (me) { if (!this.arms || this.armLook !== me.look) { if (this.arms) this.arms.dispose(); this.arms = new FirstPersonArms(me.look); this.armLook = me.look; this.scene.add(this.arms.group); } this.arms.group.visible = true; this.arms.update(me, camera, dt, held || undefined); } else if (this.arms) this.arms.group.visible = false;
  }
  setGhost(p, dt) {
    if (!p) { if (this.ghost) this.ghost.group.visible = false; return; } const look = p.look || 'you';
    if (!this.ghost || this.ghostLook !== look) { if (this.ghost) { this.ghost.dispose(); this.scene.remove(this.ghost.group); } this.ghost = new PlayerRig(look, { ghost: true }); this.ghostLook = look; this.scene.add(this.ghost.group); } this.ghost.group.visible = true; this.ghost.update(p, dt);
  }
  dispose() { for (const r of this.rigs.values()) { r.dispose(); this.scene.remove(r.group); } for (const m of this.balls.values()) disposeBall(m); if (this.arms) this.arms.dispose(); if (this.ghost) { this.ghost.dispose(); this.scene.remove(this.ghost.group); } this.shadow.dispose(); this.rigs.clear(); this.balls.clear(); this.arms = this.ghost = null; disposeAllShared(); }
}
