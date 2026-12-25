// Words for what happened. They describe the physics; they never decide it.
export function timingLabel(shot, assist = 0.6) {
  if (!shot || shot.late == null) return { text: shot?.hit ? 'HIT' : 'NO SHOT', tone: 'early' }; const ms = shot.late * 1000, a = Math.abs(ms), g = 1 + assist * 1.2, h = shot.hit, side = ms > 0 ? 'LATE' : 'EARLY';
  if (!h) return { text: a < 30 * g ? 'MISSED' : `TOO ${side}`, tone: 'missed' }; if (h.part === 'edge' || h.part === 'glove' || h.part === 'handle') return { text: 'EDGED', tone: 'missed' };
  return a < 12 * g ? { text: 'PERFECT TIMING', tone: 'perfect' } : a < 22 * g ? { text: 'GOOD TIMING', tone: 'good' } : { text: a < 36 * g ? `SLIGHTLY ${side}` : `TOO ${side}`, tone: 'early' };
}
export function shotText(e) {
  const h = e.shot?.hit; if (e.out) return e.out.toUpperCase(); const n = !h ? (e.shot?.live ? 'Beaten' : 'Left alone') : h.part === 'toe' ? 'Off the toe' : h.part === 'edge' ? (h.bx > 0 ? 'Edge' : 'Inside edge') : h.part === 'glove' ? 'Off the glove' : e.shot.name; return (n + (e.runs === 6 ? ' · six' : e.runs === 4 ? ' · four' : '')).toUpperCase();
}
