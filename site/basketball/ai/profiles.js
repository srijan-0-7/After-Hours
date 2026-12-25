// Eight campus opponents. Everything here is a body, a taste or a human limit. Nothing touches the ball or the rules.
//
// attrs  body, passed straight to world.addPlayer({attrs}). assist is the opponent's own touch, so a human's assist setting never changes the AI.
// timing seconds of release-timing spread (1 sigma), aim radians of aim spread, react ticks before anything an opponent does is noticed
// turn   fastest look speed (rad/s), choice spread added to every option value: a low number means better decisions, poise 0..1 under pressure
// like   taste, added to option values in points: three, mid, drive, post, bank, fake, dunk, stepback, floater, and one weight per dribble move
// def    gap metres off a non-threat, steal pokes per second when the ball is exposed, bite chance to jump at a first pump fake,
//        block eagerness to leave the floor, help, box, lead 0..1 how well motion is extrapolated over the reaction delay
const P = (o) => Object.freeze({ ...o, attrs: Object.freeze(o.attrs), like: Object.freeze(o.like), def: Object.freeze(o.def) });
export const PROFILES = Object.freeze({
  fresher: P({ id: 'fresher', name: 'The Fresher', look: 'fresher', stars: 1, reward: '',
    attrs: { h: 1.80, speed: 0.92, jump: 0.94, strength: 0.92, hands: 0.94, window: 1.2, assist: 0.5 },
    timing: 0.048, aim: 0.022, react: 22, turn: 6, choice: 0.14, poise: 0.5, handle: 0.35, adapt: 0.15,
    like: { three: -0.05, mid: 0.08, drive: 0, post: -0.2, bank: 0, fake: -0.1, dunk: -0.3, stepback: -0.25, floater: -0.1, cross: 0, hesi: -0.05, spin: -0.25, inout: -0.1, behind: -0.3, legs: -0.1 },
    def: { gap: 1.75, steal: 0.07, bite: 0.7, block: 0.23, help: 0.4, box: 0.4, lead: 0.35 } }),
  shooter: P({ id: 'shooter', name: 'The Shooter', look: 'shooter', stars: 2, reward: 'CLASSIC BALL',
    attrs: { h: 1.84, speed: 0.95, jump: 0.96, strength: 0.92, hands: 1.0, window: 1.1, assist: 0.55 },
    timing: 0.050, aim: 0.019, react: 21, turn: 7, choice: 0.14, poise: 0.5, handle: 0.5, adapt: 0.25,
    like: { three: 0.22, mid: 0.02, drive: -0.12, post: -0.3, bank: -0.1, fake: 0.05, dunk: -0.3, stepback: 0.12, floater: 0, cross: 0, hesi: 0.02, spin: -0.2, inout: 0, behind: -0.1, legs: 0 },
    def: { gap: 1.6, steal: 0.08, bite: 0.55, block: 0.23, help: 0.5, box: 0.45, lead: 0.5 } }),
  wall: P({ id: 'wall', name: 'The Wall', look: 'wall', stars: 3, reward: '',
    attrs: { h: 1.92, speed: 0.98, jump: 1.0, strength: 1.22, hands: 1.04, window: 0.96, assist: 0.5 },
    timing: 0.068, aim: 0.029, react: 14, turn: 7.5, choice: 0.12, poise: 0.6, handle: 0.5, adapt: 0.4,
    like: { three: -0.06, mid: 0.04, drive: 0.06, post: 0.12, bank: 0, fake: 0, dunk: 0.05, stepback: -0.15, floater: -0.05, cross: 0, hesi: 0, spin: -0.05, inout: 0, behind: -0.2, legs: -0.05 },
    def: { gap: 1.25, steal: 0.16, bite: 0.25, block: 0.38, help: 0.9, box: 0.9, lead: 0.8 } }),
  professor: P({ id: 'professor', name: 'The Professor', look: 'professor', stars: 3, reward: '',
    attrs: { h: 1.85, speed: 0.95, jump: 0.94, strength: 1.02, hands: 1.08, window: 1.12, assist: 0.6 },
    timing: 0.050, aim: 0.020, react: 15, turn: 7, choice: 0.05, poise: 0.85, handle: 0.65, adapt: 0.7,
    like: { three: 0, mid: 0.12, drive: 0, post: 0.05, bank: 0.35, fake: 0.18, dunk: -0.4, stepback: 0, floater: 0.06, cross: 0, hesi: 0.08, spin: -0.05, inout: 0.02, behind: -0.1, legs: 0 },
    def: { gap: 1.35, steal: 0.14, bite: 0.2, block: 0.25, help: 0.8, box: 0.85, lead: 0.8 } }),
  streetballer: P({ id: 'streetballer', name: 'The Streetballer', look: 'streetballer', stars: 4, reward: 'CAMPUS BALL',
    attrs: { h: 1.84, speed: 1.05, jump: 1.06, strength: 0.98, hands: 1.06, window: 1.06, assist: 0.55 },
    timing: 0.045, aim: 0.019, react: 13, turn: 9, choice: 0.13, poise: 0.7, handle: 0.95, adapt: 0.4,
    like: { three: 0, mid: 0, drive: 0.1, post: -0.2, bank: -0.1, fake: 0.05, dunk: 0.15, stepback: 0.1, floater: 0.05, cross: 0.1, hesi: 0.08, spin: 0.08, inout: 0.08, behind: 0.1, legs: 0.08 },
    def: { gap: 1.3, steal: 0.24, bite: 0.4, block: 0.3, help: 0.5, box: 0.55, lead: 0.75 } }),
  giant: P({ id: 'giant', name: 'The Giant', look: 'giant', stars: 4, reward: 'FESTIVE BALL',
    attrs: { h: 2.08, speed: 0.90, jump: 0.95, strength: 1.4, hands: 1.02, window: 1.02, assist: 0.55 },
    timing: 0.064, aim: 0.026, react: 14, turn: 6, choice: 0.08, poise: 0.75, handle: 0.55, adapt: 0.4,
    like: { three: -0.12, mid: 0.02, drive: 0.12, post: 0.3, bank: 0.02, fake: 0.05, dunk: 0.35, stepback: -0.3, floater: 0.02, cross: -0.05, hesi: 0, spin: 0.02, inout: -0.1, behind: -0.4, legs: -0.3 },
    def: { gap: 1.5, steal: 0.08, bite: 0.25, block: 0.34, help: 0.9, box: 1, lead: 0.85 } }),
  captain: P({ id: 'captain', name: 'The Captain', look: 'captain', stars: 5, reward: 'MONEY BALL',
    attrs: { h: 1.92, speed: 1.03, jump: 1.05, strength: 1.12, hands: 1.08, window: 1.10, assist: 0.6 },
    timing: 0.043, aim: 0.017, react: 12, turn: 8.5, choice: 0.05, poise: 0.95, handle: 0.85, adapt: 0.7,
    like: { three: 0.03, mid: 0.03, drive: 0.05, post: 0, bank: 0.02, fake: 0.06, dunk: 0.12, stepback: 0.05, floater: 0.03, cross: 0.04, hesi: 0.05, spin: 0.02, inout: 0.03, behind: 0, legs: 0.02 },
    def: { gap: 1.2, steal: 0.18, bite: 0.18, block: 0.38, help: 0.95, box: 0.9, lead: 0.9 } }),
  legend: P({ id: 'legend', name: 'Midnight Legend', look: 'legend', stars: 0, reward: 'MIDNIGHT BALL',
    attrs: { h: 1.94, speed: 1.06, jump: 1.08, strength: 1.14, hands: 1.1, window: 1.14, assist: 0.6 },
    timing: 0.036, aim: 0.013, react: 10, turn: 9.5, choice: 0.03, poise: 1, handle: 1, adapt: 1,
    like: { three: 0.04, mid: 0.02, drive: 0.04, post: 0, bank: 0.03, fake: 0.06, dunk: 0.12, stepback: 0.07, floater: 0.04, cross: 0.05, hesi: 0.05, spin: 0.04, inout: 0.04, behind: 0.04, legs: 0.03 },
    def: { gap: 1.15, steal: 0.2, bite: 0.12, block: 0.4, help: 1, box: 1, lead: 0.95 } }),
});
export const LADDER = Object.freeze(['fresher', 'shooter', 'wall', 'professor', 'giant', 'streetballer', 'captain', 'legend']);
export const profile = (id) => PROFILES[id] || PROFILES.fresher;
/** Everything world.addPlayer needs for an opponent. */
export const bodyFor = (id) => { const p = profile(id); return { name: p.name, look: p.look, attrs: { ...p.attrs } }; };
