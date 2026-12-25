// Static menu copy and option tables. No scores, records or statistics live here: those only ever come in through `data`.
import { DEFAULT_KEYS } from '../systems/input.js';
export { DEFAULT_KEYS };

export const asset = f => new URL('../assets/' + f, import.meta.url).href;

export const SOLO = [
  { id: 'shootout', name: 'Three-Point Shootout', desc: '25 balls. 60 seconds. Make them count.' },
  { id: 'around', name: 'Around the World', desc: 'Every spot. Every angle.' },
  { id: 'buzzer', name: 'Buzzer Beater', desc: 'One possession can change everything.' },
  { id: 'dunklab', name: 'Dunk Lab', desc: 'Take flight.' },
  { id: 'king', name: 'King of the Court', desc: 'Eight opponents. One campus champion.' },
  { id: 'midnight', name: 'Midnight Legend', desc: 'Some games begin after midnight.' },
];

// n = number plate [background, border, text]
export const RIVALS = [
  { id: 'fresher', name: 'The Fresher', style: 'Balanced Fundamentals', stars: 1, reward: '', n: ['#E9E7DA', '#315D78', '#101B32'] },
  { id: 'shooter', name: 'The Shooter', style: 'Perimeter Sniper', stars: 2, reward: 'CLASSIC BALL', n: ['#315D78', '#E9E7DA', '#E9E7DA'] },
  { id: 'wall', name: 'The Wall', style: 'Lockdown Defender', stars: 3, reward: '', n: ['#315043', '#E9E7DA', '#E9E7DA'] },
  { id: 'professor', name: 'The Professor', style: 'Bank-Shot Tactician', stars: 3, reward: '', n: ['#D6C9A8', '#101B32', '#101B32'] },
  { id: 'giant', name: 'The Giant', style: 'Paint Dominance', stars: 4, reward: 'FESTIVE BALL', n: ['#1F2D4A', '#3C4660', '#E9E7DA'] },
  { id: 'streetballer', name: 'The Streetballer', style: 'Ankle-Breaker Crossovers', stars: 4, reward: 'CAMPUS BALL', n: ['#203B52', '#F2A244', '#E9E7DA'] },
  { id: 'captain', name: 'The Captain', style: 'Clutch All-Rounder', stars: 5, reward: 'MONEY BALL', n: ['#203B52', 'rgb(242 162 68/.6)', '#F2A244'] },
  { id: 'legend', name: 'Midnight Legend', style: 'Campus Rumour', stars: 0, reward: 'MIDNIGHT BALL', n: ['#0B1324', '#F2A244', '#F2A244'] },
];

export const DUO_MODES = [
  { id: 'rivalry', name: 'Campus Rivalry', tag: '1V1 · TO 11', desc: 'Head to head. First to eleven.' },
  { id: 'horse', name: 'HORSE', tag: 'TRICK SHOTS', desc: 'Set a shot. Dare them to copy it.' },
  { id: 'duel3', name: 'Three-Point Duel', tag: '25 BALLS EACH', desc: 'Same racks, same clock, one winner.' },
  { id: 'knockout', name: 'Knockout', tag: 'LAST ONE IN', desc: 'Score before the player behind you does.' },
  { id: 'trick', name: 'Trick Shot Duel', tag: 'STYLE POINTS', desc: 'The harder the shot, the bigger the points.' },
  { id: 'rush', name: 'Duo Rush', tag: 'CO-OP', desc: 'One team, one clock, a new objective every few seconds.' },
  { id: 'ooplab', name: 'Alley-Oop Lab', tag: 'CO-OP', desc: 'One lobs, one flies. Practise the timing together.' },
  { id: 'twovtwo', name: 'Two Students vs the Campus', tag: 'CO-OP', desc: 'You and a friend against two campus opponents.' },
];

export const DRILLS = [
  { id: 'free', name: 'Free Shooting', desc: 'Any spot, no clock, live telemetry on every shot.' },
  { id: 'freethrow', name: 'Free Throws', desc: 'The line, one rhythm, over and over.' },
  { id: 'mid', name: 'Mid-Range', desc: 'Elbows and short corners.' },
  { id: 'corner', name: 'Corner Threes', desc: 'Left and right corner, feet behind the line.' },
  { id: 'wing', name: 'Wing Threes', desc: 'Both wings, from behind the arc.' },
  { id: 'bank', name: 'Bank Shots', desc: 'Find the square from an angle.' },
  { id: 'layup', name: 'Layups', desc: 'Attack the rim from either side.' },
  { id: 'handles', name: 'Ball Handling', desc: 'Crossovers, spins and step-backs.' },
];

export const RECORD_TABS = [['all', 'All-Time'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['personal', 'Personal'], ['duo', 'Duo Rankings']];
export const RECORD_CATS = [['three', 'Three-Point Champion'], ['longest', 'Longest Shot'], ['streak', 'Basketball Streak'], ['king', 'King of the Court'], ['trick', 'Trick Shot Master'], ['duo', 'Duo Rush Champions']];
export const DUO_CATS = [['duo', 'Duo Rush Champions'], ['ooplab', 'Alley-Oop Lab'], ['twovtwo', 'Two vs the Campus']];

export const TIMES = [['auto', 'Auto'], ['morning', 'Morning'], ['golden', 'Golden Hour'], ['blue', 'Blue Hour'], ['night', 'Night'], ['christmas', 'Christmas']];
export const SETUP_DEFAULTS = { rival: 'fresher', target: 11, winBy2: true, makeItTakeIt: false, shotClock: 24, preset: 'simulation', assist: 'normal', time: 'golden' };
export const SETTING_DEFAULTS = { fov: 78, sensitivity: 1, invertY: false, quality: 'high', volume: 0.8, reducedMotion: false, meterSize: 1, largeWindow: false, hudScale: 1, trajectory: false, assist: 'normal', skin: 'street' };

// [action id, label]. Ids and default codes come from systems/input.js; `pause` (Escape) is fixed and therefore not listed.
export const KEYS = [
  ['forward', 'Move forward'], ['back', 'Move back'], ['left', 'Move left'], ['right', 'Move right'],
  ['sprint', 'Sprint'], ['jump', 'Jump / contest'], ['shoot', 'Shoot (hold) / steal'], ['protect', 'Protect ball / stance'],
  ['pass', 'Pass / call for ball'], ['lob', 'Lob (hold and pass)'], ['stance', 'Defensive stance'], ['stanceAlt', 'Defensive stance (alt)'],
  ['dribbleLeft', 'Crossover left'], ['dribbleRight', 'Crossover right'], ['behind', 'Behind the back'], ['legs', 'Between the legs'],
  ['stepback', 'Step-back'], ['spin', 'Spin move'], ['hesi', 'Hesitation'], ['inout', 'In and out'],
  ['replay', 'Replay / ghost'], ['heatmap', 'Shot heatmap'], ['reset', 'Reset ball'], ['scoreboard', 'Scoreboard (hold)'],
];
export const SKIN_NAMES = { street: 'Street', classic: 'Classic', money: 'Money', midnight: 'Midnight', festive: 'Festive', campus: 'Campus' };
