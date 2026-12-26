// Client runtime: states, fixed-step loop, camera, presentation and the glue between simulation, modes, UI, audio, replays and network.
import { ASSISTS, DT, HOOPS, shotValue } from './core/config.js';
import { World } from './sim/world.js';
import { predict } from './sim/shooting.js';
import { NetSim } from './physics/net.js';
import { Input } from './systems/input.js';
import { Recorder, Playback, CAMS } from './systems/replay.js';
import { Practice } from './systems/practice.js';
import { ACHIEVEMENTS, Profile, REWARDS, analyse } from './systems/profile.js';
import { BasketballAudio } from './systems/audio.js';
import { Stage } from './render/stage.js';
import { fitQuality } from './render/fit.js';
import { guessQuality } from '../cricket/systems/settings.js';
import { Cast } from './render/cast.js';
import { keepLook } from './render/characters.js';
import { myWear } from '../cricket/render/wear.js';
import { BasketballUI } from './ui/ui.js';
import { Touch, isTouch } from './ui/touch.js';
import { createMode } from './modes/index.js';
import { BasketballAI } from './ai/ai.js';
import { NetClient } from './net/client.js';
import { DUO_IDS } from './net/protocol.js';
import { DECLARE } from './modes/duo.js';
const THREE = globalThis.THREE;

const CAMN = { rim: 'Rim', sideline: 'Sideline', behind: 'Backboard', track: 'Ball', fp: 'First person' };
const SETMAP = { sens: 'sensitivity', meterScale: 'meterSize' }, LADDER = ['fresher', 'shooter', 'wall', 'professor', 'giant', 'streetballer', 'captain'];
const NIGHT = new Set(['night', 'blue', 'christmas']), TEACH = new Set(['free', 'training']), MATCH = new Set(['onevone', 'king', 'midnight', 'rivalry', 'twovtwo']);
const CROWD = { onevone: 0.35, king: 0.6, midnight: 0.08, shootout: 0.5, buzzer: 0.75, dunklab: 0.5, rivalry: 0.5, twovtwo: 0.6, rush: 0.4 };
const mix = (a, b, t) => a + (b - a) * t, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), $m = (v) => `${v.toFixed(1)} m`;

export class Game {
  constructor(root, o) {
    this.root = root; this.o = o; this.dead = false; this.state = 'menu'; this.L = []; this.timers = new Set(); this.profile = new Profile(o.profile?.name || 'You'); this.set = this.profile.settings; this.wear = myWear(o.profile); this.look$ = this.wear || 'you'; this.kept = new Map();
    this.setup = { rival: 'fresher', target: 11, winBy2: true, makeItTakeIt: false, shotClock: 24, preset: this.set.preset, assist: this.set.assist, time: this.set.time };
    this.train = { defender: 'none', trajectory: true, telemetry: true, autoReturn: true }; this.V = { players: [], balls: [], me: null }; this.acc = 0; this.t = 0; this.me = 0; this.lobby = { phase: 'idle', mode: 'rivalry', copied: false, error: '', joinCode: '' };
    this.v3 = new THREE.Vector3(); this.recs = { tab: 'all', category: 'three' }; this.fps = { t: 0, n: 0, low: 0, value: 0, worst: 0 };
  }
  listen(t, e, f) { t.addEventListener(e, f); this.L.push([t, e, f]); }
  later(f, ms) { const id = setTimeout(() => { this.timers.delete(id); if (!this.dead) f(); }, ms); this.timers.add(id); return id; }

  async init() {
    const view = this.view = document.createElement('div'), ui = document.createElement('div'); view.style.cssText = 'position:absolute;inset:0'; ui.style.cssText = 'position:absolute;inset:0;pointer-events:none'; this.root.append(view, ui);
    const load = this.load = document.createElement('div'); load.style.cssText = 'position:absolute;inset:0;z-index:40;display:flex;flex-direction:column;justify-content:flex-end;gap:10px;padding:48px 40px;background:#0b1324;color:#fff7ea'; load.innerHTML = '<span style="font:600 13px BB Fira,system-ui,sans-serif;letter-spacing:.04em;color:#f2a244">ABV Dome</span><h1 style="margin:0;font:700 clamp(38px,7vw,84px)/1 BB Pixelify,system-ui,sans-serif">Basketball</h1><i style="display:block;height:4px;margin-top:8px;background:#ffffff1f"><b style="display:block;height:100%;background:#f2a244;transform-origin:0 0;transform:scaleX(0);transition:transform .2s"></b></i>'; this.root.append(load); this.root.style.opacity = '1'; const bar = load.querySelector('b'), at = (k) => { bar.style.transform = `scaleX(${k})`; };
    if (!this.set.qualityFixed && (!this.set.qualityGuess || (isTouch() && /high|ultra/.test(this.set.quality)))) { this.set.quality = guessQuality(); this.profile.set('qualityGuess', true); }
    this.stage = new Stage({ container: view, quality: this.set.quality, time: this.timeName() }); await this.stage.init((k) => at(k * 0.6)); if (this.dead) return; this.cam = this.stage.camera; this.cast = new Cast(this.stage.scene); this.nets = [new NetSim(0), new NetSim(1)];
    this.audio = new BasketballAudio(this.o.audioCtx || null, { volume: this.set.volume }); this.audio.ambience(this.stage.time); this.audio.crowd(0.15); this.stage.setCrowd(0.35);
    this.input = new Input(this.stage.canvas, this.set, (e, c) => this.onInput(e, c)); this.rec = new Recorder();
    this.ui = new BasketballUI(ui, { on: (a, p) => { try { this.action(a, p); } catch (e) { console.error(e); this.ui.toast('That did not work. Try again.'); } } }); this.uiConfig(); await this.ui.ready;
    if (this.dead) return; this.listen(window, 'resize', () => this.stage.resize()); this.listen(window, 'keyup', (e) => { if (e.code === this.input.bind('scoreboard')) this.board(false); });
    if (isTouch()) this.touch = new Touch(this); else { this.onTouch = (e) => { if (e.pointerType === 'touch' && !this.touch && !this.dead) this.touch = new Touch(this); }; this.listen(window, 'pointerdown', this.onTouch); }
    this.backdrop(); this.plaque(); await this.rehearse(at); if (this.dead) return; load.remove(); this.load = null;
    if (this.o.room) this.joinRoom(this.o.room); else if (this.o.lobby) this.show('lobby'); else if (this.o.bot) this.versus(this.o.bot); else this.show('menu');
    this.last = performance.now(); this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop);
  }
  /** Stands both kinds of player and the first-person arms in the hall behind the loading screen and draws them, so a match starts without a pause. */
  async rehearse(at) {
    const V = this.blend(1), a = V.players[0], cam = this.cam; if (!a) return; const you = { ...a, look: this.look$ }, all = [{ ...a, id: 90, look: 'fresher', ball: -1 }, a, you]; you.id = 91;
    try {
      this.cast.update(all, V.balls, you, cam, 0.016); this.menuCam(0); this.stage.scene.updateMatrixWorld(); await this.stage.shaders((k) => at(0.6 + 0.32 * k)); if (this.dead) return; this.stage.update(0.016); this.stage.render();
      if (!this.set.qualityFixed) { const q = await fitQuality(this.stage, this.stage.light.group); if (this.dead) return; this.set.quality = q; } at(1);
    } catch (e) { if (this.dead) return; throw e; }
    this.cast.update(V.players, V.balls, null, cam, 0.016);
  }
  dispose() {
    if (this.dead) return; this.dead = true; cancelAnimationFrame(this.raf); for (const t of this.timers) clearTimeout(t); this.timers.clear(); this.keepLooks([]); this.keepAI(); this.profile.save();
    for (const [t, e, f] of this.L) t.removeEventListener(e, f); this.L.length = 0; if (this.net) { this.net.leave(); this.net.close(); this.net = null; }
    this.touch?.dispose(); this.input?.dispose(); this.ui?.dispose(); this.audio?.dispose(); this.cast?.dispose(); this.stage?.dispose(); this.world = this.mode = this.V = this.rec = null;
  }

  // ---- settings
  timeName(t = this.setup?.time || this.set.time) { if (t && t !== 'auto') return t; if (this.o.festive) return 'christmas'; return ['morning', 'golden', 'night'][this.o.tod] || 'golden'; }
  setTime(t) { const n = this.timeName(t); if (this.stage.time !== n) { this.stage.setTime(n); this.audio.ambience(n); } }
  uiConfig() { const s = this.set; this.ui.config({ keys: s.keys, hudScale: s.hudScale, meterScale: s.meterSize, reducedMotion: s.reducedMotion }); }
  uiValues() { const s = this.set; return { ...s, sens: s.sensitivity, meterScale: s.meterSize, keys: { ...s.keys } }; }
  setting(key, value) {
    const k = SETMAP[key] || key; if (k === 'skin' && !this.profile.d.skins.includes(value)) return;
    if (k === 'keys') Object.assign(this.set.keys, value); else this.set[k] = value; this.profile.save();
    if (k === 'quality') { this.stage.setQuality(value); this.profile.set('qualityFixed', true); } else if (k === 'volume') this.audio.setVolume(value); else if (k === 'assist') this.setup.assist = value; else if (k === 'reducedMotion') this.uiConfig();
    if (this.world && !this.net && (k === 'assist' || k === 'largeWindow')) this.dress();
  }

  // ---- screens
  show(name) { this.screen = name; this.ui.show(name, name ? this.data(name) : null); }
  back() { const s = this.screen; if (this.state !== 'menu') return this.show('pause'); if (s === 'king' || s === 'setup') return this.show('solo'); if (s === 'heatmap') return this.show('training'); this.show('menu'); }
  data(n) {
    const P = this.profile, d = P.d, best = (b, low) => P.best(b, 0, low);
    if (n === 'menu') return { time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) };
    if (n === 'solo') { const s = best('shootout'), a = best('around', true), b = best('buzzer'), k = best('dunklab'), o = {}; if (s) o.shootout = `BEST ${s.value} / 30`; if (a) o.around = `BEST ${clock(a.value)}`; if (b) o.buzzer = `BEST ${b.value} IN A ROW`; if (k) o.dunklab = `BEST ${Math.round(k.value)}`; if (d.king.length) o.king = `${d.king.length} / 8 CLEARED`; return { best: o, cleared: d.king, legendUnlocked: this.legendOpen() }; }
    if (n === 'king') return { cleared: d.king, legendUnlocked: this.legendOpen() };
    if (n === 'duo') { const o = {}, r = best('duo'); if (r) o.rush = `BEST ${r.value.toLocaleString('en-US')}`; return { best: o }; }
    if (n === 'lobby') return this.lobbyData();
    if (n === 'records') { this.fetchRecords(); return this.recordData(); }
    if (n === 'training') return { drill: this.drill || 'free', opts: this.train };
    if (n === 'heatmap') { const A = analyse(d.shots); return { name: P.name, shots: d.shots.map((s) => ({ x: s.x, z: s.z, made: !!s.m, hoop: 0 })), regions: A.regions, longest: A.longest || undefined, streak: A.bestStreak, quality: A.quality === null ? undefined : A.quality / 100, three: { made: A.tpm, att: A.tpa }, recs: A.tips.map((text) => ({ text })) }; }
    if (n === 'settings') return { values: this.uiValues(), skins: d.skins };
    if (n === 'setup') return { values: { ...this.setup, time: this.timeName() }, rivals: [...LADDER, ...(this.legendOpen() ? ['legend'] : [])] };
    if (n === 'pause') { const h = this.hudNow() || {}; return { mode: this.modeId, score: h.you !== undefined && h.rival !== undefined ? `${h.you} – ${h.rival}` : h.score !== undefined ? String(h.score) : undefined, online: !!this.online, canRestart: !this.online, heatmap: true }; }
    if (n === 'results') return this.results; if (n === 'legend') return { name: 'Unknown player', line: 'Lights are still on. One game?' }; return {};
  }
  legendOpen() { return this.profile.d.midnight >= 3 || LADDER.every((r) => this.profile.d.king.includes(r)); }
  action(a, p) {
    if (a !== 'setting' && a !== 'setup.change' && a !== 'replay.seek') this.audio.ui(a === 'back' || a.endsWith('leave') ? 'back' : a === 'start' ? 'select' : 'click');
    switch (a) {
      case 'nav': if (p.screen === 'lobby') this.lobby.phase = this.net?.room ? 'room' : 'idle'; return this.show(p.screen);
      case 'back': return this.back(); case 'exit': return this.exit();
      case 'start': return this.startSolo(p.mode, p);
      case 'duo.select': this.lobby.mode = p.mode; if (this.net?.room) this.net.setMode(p.mode); return this.show('lobby');
      case 'lobby.create': return this.openRoom(p.mode || this.lobby.mode, p.name); case 'lobby.join': return this.joinRoom(p.code, p.name);
      case 'lobby.name': if (this.net?.room) this.net.setName(p.name); this.profile.name = p.name; return; case 'lobby.mode': this.lobby.mode = p.mode; if (this.net?.room) this.net.setMode(p.mode); else this.show('lobby'); return;
      case 'lobby.ready': return this.net?.ready(p.ready); case 'lobby.leave': return this.leaveRoom(); case 'lobby.retry': this.lobby.error = ''; this.lobby.phase = 'idle'; return this.show('lobby');
      case 'lobby.copy': return this.copyInvite(p.code); case 'lobby.local': return this.startLocal(p.mode);
      case 'records.tab': case 'records.category': this.recs = { tab: p.tab, category: p.category }; return this.show('records'); case 'records.retry': this.online$ = null; return this.show('records');
      case 'training.drill': this.drill = p.drill; return; case 'training.option': this.train[p.key] = p.value; return;
      case 'setup.change': this.setup[p.key] = p.value; if (p.key === 'time') this.setTime(p.value); if (p.key === 'preset' || p.key === 'assist') { this.set[p.key] = p.value; this.profile.save(); } return;
      case 'setting': return this.setting(p.key, p.value);
      case 'settings.reset': for (const k in p.values) if (k !== 'keys') this.setting(k, p.values[k]); this.profile.set('resetKeys'); this.uiConfig(); return this.show('settings');
      case 'resume': return this.resume(); case 'restart': return this.restart(); case 'rematch': if (this.online) { this.net.rematch(); this.ui.toast('Waiting for the other player to accept.'); return; } return this.restart();
      case 'changeMode': if (this.online) { this.net.toLobby(); return; } { const was = this.modeId; this.stop(); return this.show(this.local ? 'duo' : was === 'king' ? 'king' : was === 'training' || was === 'free' ? 'training' : 'solo'); }
      case 'replay.watch': if (this.bestClip) this.startReplay(this.bestClip, () => { this.state = 'results'; this.show('results'); }); return;
      case 'replay.camera': if (this.pb) { this.pb.cam = p.id; this.pb.first = true; this.pbCam = p.id; } return; case 'replay.seek': if (this.pb) this.pb.seek(Math.max(0, Math.min(1, p.t / (this.pb.c.t1 - this.pb.c.t0)))); return; case 'replay.skip': return this.endReplay();
      case 'legend.accept': return this.startSolo('midnight', {}); case 'legend.decline': this.legendCd = this.t + 25; return this.resume();
      case 'ghost': return this.onInput('replay'); case 'heatmap': return this.show('heatmap');
    }
  }
  exit() { if (this.leaving) return; this.leaving = true; this.input.stop(); this.root.style.opacity = '0'; this.later(() => this.o.onExit(), 280); }

  // ---- starting and stopping games
  player() { return { name: this.profile.name, look: this.look$, skin: this.set.skin }; }
  backdrop() { // a student shooting around behind the menus
    this.keepAI(); this.world = new World({ seed: 11, assist: 1, half: true }); this.world.addPlayer({ id: 0, look: this.wear || 'captain', name: '', attrs: { assist: 1 }, x: 0.4, z: -7.2 }); const b = this.world.addBall({ skin: 'street', x: 0, z: -8 }); this.world.giveBall(0, b.id);
    this.demo = new Practice(0, 0, 0.03); this.mode = null; this.modeId = ''; this.online = this.local = false; this.bots = new Map(); this.legend = null; this.state = 'menu'; this.scene = undefined; this.stage.setRacks([]); this.stage.setMarkers([]); this.stage.setGhostPath(null); this.cast.setGhost(null); this.prev = null; this.acc = 0; this.audio.crowd(0.12); this.stage.setCrowd(0.35); this.stage.setScoreboard({ homeName: 'NITA', awayName: '', label: 'AFTER HOURS' });
    this.ui.hud(null); this.ui.meter(null); this.ui.release(null); this.ui.replay(null);
  }
  stop() { this.input.stop(); this.pb = null; this.keepAI(); this.profile.save(); this.backdrop(); }
  resetMatch() { this.input.halt(); this.rec.reset(); this.bestClip = this.lastClip = null; this.clipQ = []; this.shots = new Map(); this.run = 0; this.results = null; this.acc = 0; this.prev = null; this.ended = 0; this.scene = undefined; this.lastRel = null; this.tele = null; this.hudT = 0; this.boardT = 0; this.fpsHold = 1; this.legend = null; this.ui.release(null); this.ui.meter(null); this.cast.setGhost(null); this.stage.setGhostPath(null); this.stage.setRacks([]); this.stage.setMarkers([]); this.bob = 0; this.demo = null; }
  startSolo(id, p = {}) {
    const S = this.setup, o = { ...S, player: this.player(), rival: p.rival || S.rival, ...(p.opts || {}), seed: (Math.random() * 1e9) | 0, drill: p.drill, ...(id === 'training' ? this.train : {}) }; if (id === 'king' && !p.rival) o.rival = this.nextRival(); if (id === 'king' || id === 'midnight') { o.target = p.opts?.target || 11; }
    this.last$ = [id, { ...p, rival: o.rival }]; this.keepAI(); this.resetMatch(); this.online = this.local = false; if (id === 'midnight') this.setTime('night'); else this.setTime(p.opts?.time);
    this.world = new World({ preset: S.preset, assist: ASSISTS[S.assist] ?? 0.6, seed: o.seed }); this.mode = createMode(id, this.world, o); this.modeId = id; this.opts = o; this.me = 0; this.bots = new Map(); this.mode.start(); if (o.bot) { const p = this.world.player(1); if (p) { p.name = o.bot.name; p.look = o.bot.wear; } } this.dress(); this.syncBots(); this.enter();
    if (id === 'free' && NIGHT.has(this.stage.time)) this.legendAt = this.world.s.tick + 60 * 14;
  }
  /** First to seven against a student of the campus: their name and clothes, and one of the middling ways to play. */
  versus(b) { this.keepLooks([b.wear]); this.startSolo('onevone', { rival: ['shooter', 'professor', 'wall'][Math.min(2, Math.floor(b.skill * 3))], opts: { target: 7, bot: b } }); }
  startLocal(id) { this.last$ = ['local', id]; this.keepAI(); this.resetMatch(); this.setTime(); this.online = false; this.local = true; const o = { ...this.setup, local: true, seed: (Math.random() * 1e9) | 0, players: [{ id: 0, name: this.profile.name, look: this.look$ }, { id: 1, name: 'Player 2', look: 'captain' }] }; this.world = new World({ preset: this.setup.preset, assist: ASSISTS[this.setup.assist] ?? 0.6, seed: o.seed }); this.mode = createMode(id, this.world, o); this.modeId = id; this.opts = o; this.mode.start(); this.me = this.mode.turn ?? 0; this.bots = new Map(); this.dress(); this.enter(); }
  nextRival() { return LADDER.find((r) => !this.profile.d.king.includes(r)) || 'legend'; }
  dress() { const ids = this.local ? [0, 1] : [0]; for (const i of ids) { const p = this.world.player(i); if (!p) continue; p.winK = this.set.largeWindow ? 1.4 : 1; p.assist = ASSISTS[this.set.assist] ?? 0.6; } }
  enter() { const p = this.world.player(this.me); this.state = 'play'; this.show(null); this.input.start(p ? p.yaw : 0, p ? p.pitch : 0); this.input.lock(); const c = CROWD[this.modeId] ?? 0.2; this.audio.crowd(c); this.stage.setCrowd(this.modeId === 'midnight' ? 0 : Math.max(0.15, c)); }
  restart() { const l = this.last$; if (!l) return this.stop(); this.ui.replay(null); this.pb = null; if (l[0] === 'local') this.startLocal(l[1]); else this.startSolo(l[0], l[1]); }
  pause() { if (this.state !== 'play') return; this.keep = [this.input.yaw, this.input.pitch]; this.input.stop(); this.state = 'paused'; this.ui.meter(null); this.show('pause'); }
  resume() { if (this.state === 'results') return; if (!this.mode && !this.online) return this.show('menu'); this.state = 'play'; this.show(null); const k = this.keep || [0, 0]; this.input.start(k[0], k[1]); this.input.lock(); }
  syncBots() { const M = this.mode; if (!M || this.local) return; const list = M.bots || []; for (const b of list) { const h = this.bots.get(b.pid); if (h && h.id === b.profile) continue; if (h) this.saveAI(h); const ai = new BasketballAI(b.profile, b.pid, { seed: (this.opts.seed ^ (b.pid * 7919)) | 0, level: b.level, model: this.profile.d.ai[b.profile] }); this.bots.set(b.pid, { id: b.profile, ai }); } for (const [pid, h] of this.bots) if (!list.some((b) => b.pid === pid)) { this.saveAI(h); this.bots.delete(pid); } }
  saveAI(h) { try { if (h.ai.model) { this.profile.d.ai[h.id] = JSON.parse(JSON.stringify(h.ai.model)); this.profile.dirty = true; } } catch { /* not serialisable */ } }
  keepAI() { if (this.bots) for (const h of this.bots.values()) this.saveAI(h); }

  // ---- input
  onInput(e, code) {
    if (e === 'unlock' || e === 'pause') { if (this.state === 'play' && !this.ended) { if (this.online) { this.keep = [this.input.yaw, this.input.pitch]; } this.pause(); } }
    else if (e === 'blur') { if (this.state === 'play' && !this.online) this.pause(); }
    else if (e === 'lockfail') { if (this.state === 'play' && this.t - (this.lockNote || -9) > 4) { this.lockNote = this.t; this.ui.toast('Click the court to take control.'); } }
    else if (e === 'replay') { if (this.state === 'play' && !this.online && this.lastClip) { this.keep = [this.input.yaw, this.input.pitch]; this.input.stop(); this.startReplay(this.lastClip, () => this.resume()); } }
    else if (e === 'key') { if (code === this.input.bind('scoreboard')) this.board(true); else if (code === this.input.bind('heatmap') && this.state === 'play' && !this.online) { this.pause(); this.show('heatmap'); } else if (code === this.input.bind('reset') && this.state === 'play') { if (DUO_IDS.includes(this.modeId)) this.duoAct('skip'); else this.mode?.resetBall?.(this.me); } else if (code === this.input.bind('heatmap') && this.modeId === 'horse') this.duoAct('timeout'); else if (this.modeId === 'trick' && /^Digit[1-9]$/.test(code)) this.declare(+code[5] - 1); }
  }
  duoAct(k, v) { if (this.online) this.net.action(k, v); else this.mode?.action?.(this.me, k, v); }
  /** Trick Shot Duel: number keys call the shot before it is taken. Up to three calls. */
  declare(i) { const k = DECLARE[i], now = this.hudNow()?.declared || []; if (!k) return; const v = now.includes(k) ? now.filter((q) => q !== k) : [...now, k].slice(-3); this.duoAct('declare', v); this.ui.toast(v.length ? 'Called: ' + v.join(', ') : 'No call'); }
  board(on) { if (!this.ui.scoreboard) return; if (!on || this.state !== 'play') return this.ui.scoreboard(null); let r = null; try { r = this.online ? this.netStats() : this.mode.result(this.me); } catch { r = null; } if (r) this.ui.scoreboard({ title: r.title, score: r.score, stats: r.stats, notes: r.notes }); }
  netStats() { const h = this.net.hud || {}; return { title: h.objective || h.note || 'Live game', score: h.you !== undefined && h.rival !== undefined ? `${h.you} – ${h.rival}` : h.score !== undefined ? String(h.score) : '', stats: [{ label: 'Your ping', value: this.net.ping === null ? '–' : Math.round(this.net.ping) + ' ms' }], notes: [] }; }

  // ---- one simulation tick (offline)
  tick() {
    const w = this.world, M = this.mode; this.remember(w.s);
    if (!M) { const m = w.player(0); w.step({ 0: this.demo.think(w) }); this.presentTick(w.events, w); void m; return; }
    const me = w.player(this.me), cmds = {}; if (this.local && M.turn !== undefined && M.turn !== this.me) this.swapTurn(M.turn);
    cmds[this.me] = { ...this.input.sample(!!me && me.ball >= 0) }; this.syncBots(); for (const [pid, h] of this.bots) if (w.player(pid)) cmds[pid] = h.ai.think(w, M.info ? M.info(pid) : {});
    if (this.legend) { const p = w.player(7), q = w.player(0), d = Math.hypot(p.x - q.x, p.z - q.z); cmds[7] = this.legend.think(w, { x: q.x, z: q.z, d }); if (d < 3 && this.t > (this.legendCd || 0)) { this.keep = [this.input.yaw, this.input.pitch]; this.input.stop(); this.state = 'paused'; this.show('legend'); } }
    else if (this.modeId === 'free' && this.legendAt && w.s.tick > this.legendAt) { this.legendAt = 0; w.addPlayer({ id: 7, team: 0, look: 'legend', name: '', x: 1.5, z: 9.4, yaw: Math.PI, attrs: { h: 1.94, assist: 1 } }); const b = w.addBall({ skin: 'midnight', x: 1.5, z: 9 }); w.giveBall(7, b.id); this.legend = new Practice(7, 1, 0.012); }
    M.pre(cmds); w.step(cmds); const ev = w.events; M.post(ev); this.rec.push(w.s.players, w.s.balls, w.s.tick, ev); this.presentTick(ev, w); if (M.out) for (const e of M.out) this.modeEvent(e); for (const e of ev) this.gameEvent(e);
    while (this.clipQ.length && w.s.tick >= this.clipQ[0].at) { const q = this.clipQ.shift(), c = this.rec.clip(q.e, q.title, { rank: q.rank }); if (c) { this.lastClip = c; if (!this.bestClip || c.rank >= this.bestClip.rank) this.bestClip = c; } }
    if (M.done && !this.ended) { this.ended = w.s.tick; this.input.live = false; this.input.clear(); } if (this.ended && w.s.tick - this.ended > 100) this.finish(M.result(this.me));
  }
  swapTurn(id) { this.me = id; const p = this.world.player(id); this.input.yaw = p.yaw; this.input.pitch = 0; this.prev = null; this.ui.toast(`${p.name}: your turn. Pass the ${this.touch ? 'phone' : 'mouse and keyboard'}.`); }
  remember(s) {
    const P = this.prev || (this.prev = { p: new Map(), b: new Map() }); for (const p of s.players) { let o = P.p.get(p.id); if (!o) P.p.set(p.id, o = { hl: [0, 0, 0], hr: [0, 0, 0] }); o.x = p.x; o.y = p.y; o.z = p.z; o.yaw = p.yaw; o.pitch = p.pitch; o.eye = p.eye; for (let i = 0; i < 3; i++) { o.hl[i] = p.hl[i]; o.hr[i] = p.hr[i]; } }
    for (const b of s.balls) { let o = P.b.get(b.id); if (!o) P.b.set(b.id, o = { p: [0, 0, 0], q: [0, 0, 0, 1] }); for (let i = 0; i < 3; i++) o.p[i] = b.p[i]; for (let i = 0; i < 4; i++) o.q[i] = b.q[i]; }
  }
  /** Render state between the last two ticks. */
  blend(u) {
    const s = this.world.s, V = this.V, P = this.prev; V.players.length = s.players.length; V.balls.length = s.balls.length; V.me = null;
    for (let i = 0; i < s.players.length; i++) {
      const p = s.players[i], o = V.players[i] || (V.players[i] = { hl: [0, 0, 0], hr: [0, 0, 0] }), hl = o.hl, hr = o.hr, q = P && P.p.get(p.id), t = q && Math.hypot(q.x - p.x, q.z - p.z) < 1.2 ? u : 1; Object.assign(o, p); o.hl = hl; o.hr = hr;
      if (t < 1) { o.x = mix(q.x, p.x, t); o.y = mix(q.y, p.y, t); o.z = mix(q.z, p.z, t); o.yaw = q.yaw + wrap(p.yaw - q.yaw) * t; o.pitch = mix(q.pitch, p.pitch, t); o.eye = mix(q.eye, p.eye, t); for (let k = 0; k < 3; k++) { hl[k] = mix(q.hl[k], p.hl[k], t); hr[k] = mix(q.hr[k], p.hr[k], t); } } else for (let k = 0; k < 3; k++) { hl[k] = p.hl[k]; hr[k] = p.hr[k]; }
      if (this.mode && p.id === this.me) V.me = o;
    }
    for (let i = 0; i < s.balls.length; i++) { const b = s.balls[i], o = V.balls[i] || (V.balls[i] = { p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0] }), q = P && P.b.get(b.id), t = q && Math.hypot(q.p[0] - b.p[0], q.p[2] - b.p[2]) < 1.5 ? u : 1; o.id = b.id; o.skin = b.skin; o.st = b.st; o.owner = b.owner; o.v = b.v; for (let k = 0; k < 3; k++) o.p[k] = t < 1 ? mix(q.p[k], b.p[k], t) : b.p[k]; let l = 0; for (let k = 0; k < 4; k++) { o.q[k] = t < 1 ? mix(q.q[k], b.q[k], t) : b.q[k]; l += o.q[k] * o.q[k]; } l = 1 / Math.sqrt(l || 1); for (let k = 0; k < 4; k++) o.q[k] *= l; }
    return V;
  }
  /** Sound and visible reactions that belong to physics events. */
  presentTick(ev, w) {
    if (!ev.length) return; if (this.state === 'menu') { this.menuMix ??= 0; } this.audio.onEvents(ev, w);
    for (const e of ev) { if (e.type === 'rim' || e.type === 'board') this.stage.shake(e.hoop, Math.min(1, e.speed / 9)); else if (e.type === 'dunk' && e.made) this.stage.shake(e.hoop ?? 0, 1.6); }
  }
  modeEvent(e) {
    if (e.type === 'buzzer') this.audio.buzzer(); else if (e.type === 'countdown') this.audio.countdown(e.n); else if (e.type === 'whistle' || e.type === 'violation') { this.audio.ui('whistle'); if (e.text) this.ui.toast(e.text); } else if (e.type === 'win') this.audio.ui('win'); else if (e.type === 'lose') this.audio.ui('lose'); else if (e.type === 'money') this.audio.ui('select');
    else if (e.type === 'stage') { this.ui.toast(e.title || `Stage ${e.n}`); if (this.modeId === 'midnight' && e.n) this.profile.d.midnight = Math.max(this.profile.d.midnight, e.n - 1); } else if (e.type === 'unlock') this.unlock(e.id);
  }
  unlock(id) { this.profile.unlock(id); this.audio.ui('unlock'); const r = REWARDS[id]; if (r) this.ui.toast(`Unlocked: ${r.label}`); if (id === 'legend') { this.profile.d.midnight = 3; this.award('legend'); this.plaque(); } }
  award(id) { if (this.profile.award(id)) { this.audio.ui('unlock'); this.ui.toast(`Achievement: ${ACHIEVEMENTS[id][0]}`); } }
  /** Rules-level reactions: release feedback, shot history, achievements, replay queue. Online these come only from the server. */
  gameEvent(e) {
    const mine = e.player === this.me, w = this.online ? this.net.world : this.world;
    if (e.type === 'release' && mine) { const h = this.hudNow(); this.lastRel = { label: e.label || 'Release', dist: e.dist, contest: e.contest }; if (e.shot !== 'dunk') this.ui.release(this.lastRel); this.shots.set(e.shotId, { ...e, clock: h?.clock }); this.tele = { title: 'Last shot', dist: e.dist, angle: e.angle > 1.6 ? e.angle : e.angle * 57.2958, speed: e.speed, spin: e.backspin > 6 ? e.backspin / 6.2832 : e.backspin, window: e.label }; }
    else if (e.type === 'score') {
      this.stage.cheer(e.dunk || e.dist > 9 ? 1 : 0.5); if (e.loose) return;
      const far = e.dist > 9, title = e.dunk ? 'Dunk' : `${far ? 'From deep' : e.bank ? 'Bank shot' : e.swish ? 'Nothing but net' : 'Made shot'} · ${$m(e.dist)}`; this.clipQ.push({ e, title, at: e.tick + 80, rank: (e.dunk ? 9 : 0) + e.dist + e.floorBounces * 4 + (e.contest || 0) * 4 + (mine ? 3 : 0) });
      if (mine) { this.settle(e, true); this.run++; this.profile.record('streak', this.run); if (!e.dunk && !e.floorBounces) this.profile.record('longest', e.dist, this.modeId); this.profile.d.life.oops += e.oop ? 1 : 0; this.award('first'); const r = this.shots.get(e.shotId), v = shotValue(e.x, e.z, e.hoop); if (e.swish && !e.dunk) this.award('swish'); if (v === 3 && !e.dunk) this.award('downtown'); if (e.dunk && e.contest > 0.2) this.award('poster'); if (e.bank && r?.bank && !e.dunk && e.dist > 5) this.award('board'); if (e.dist >= 12.3) this.award('half'); if (r && r.clock !== undefined && r.clock <= 1 && !e.late && (this.modeId === 'buzzer' || this.modeId === 'midnight' || this.modeId === 'rush')) this.award('miracle'); if (e.oop && this.online && e.assist >= 0 && e.assist < 2 && e.assist !== this.me) this.award('duo'); }
      else if (e.oop && this.online && e.assist === this.me && e.player < 2) this.award('duo');
    } else if (e.type === 'miss' && mine) { this.run = 0; this.settle(e, false); } else if (e.type === 'ankle' && e.by === this.me) this.award('ankle'); void w;
  }
  settle(e, made) {
    const r = this.shots.get(e.shotId); if (!r) return; this.shots.delete(e.shotId); let { x, z } = r; const near = Math.abs(Math.hypot(x, z - HOOPS[0].z) - r.dist) < 0.4; if (!near) { x = -x; z = -z; }
    this.profile.shot({ x, z, made, type: r.shot, quality: r.quality, err: r.err, contest: r.contest, value: shotValue(x, z, 0) }); if (this.tele && made) this.tele = { ...this.tele, entry: e.entryAngle > 1.6 ? e.entryAngle : e.entryAngle * 57.2958 };
    if (this.lastRel && r.shot !== 'dunk') this.ui.release({ ...this.lastRel, result: made ? (e.swish ? 'SWISH' : e.bank ? 'BANKED IN' : 'MADE') : 'MISS' });
  }
  finish(r) {
    this.input.stop(); this.ui.meter(null); this.ui.hud(null); this.board(false); const P = this.profile, d = P.d, notes = [...(r.notes || [])];
    for (const q of r.records || []) if (P.record(q.board, q.value, q.detail || '', q.low)) notes.push('New personal best on this device.');
    if (MATCH.has(this.modeId)) { d.life.games++; if (r.tone === 'win') d.life.wins++; }
    const c = r.cleared || (this.modeId === 'king' && r.tone === 'win' ? this.opts.rival : null); if (c && !d.king.includes(c)) { d.king.push(c); this.unlock(c); if (REWARDS[c]) notes.push(`Unlocked: ${REWARDS[c].label}`); } if (LADDER.every((k) => d.king.includes(k)) && d.king.includes('legend')) this.award('champion');
    if (this.modeId === 'midnight' && r.tone === 'win') this.unlock('legend'); if (this.modeId === 'king' && c) P.record('king', d.king.length, 'rivals beaten'); this.keepAI(); P.save();
    this.results = { ...r, notes: [...new Set(notes)], canReplay: !!this.bestClip, rematchLabel: this.online ? 'Rematch' : this.modeId === 'king' ? (r.tone === 'win' ? 'Next opponent' : 'Try again') : 'Play again' }; if (this.modeId === 'king' && r.tone === 'win') this.last$ = ['king', { rival: this.nextRival() }];
    const show = () => { this.state = 'results'; this.show('results'); }; const last = this.lastClip; if (last && !this.online && MATCH.has(this.modeId) && r.tone === 'win') this.startReplay({ ...last, title: 'Winning shot' }, show); else show();
  }

  // ---- replays
  startReplay(clip, after) { this.state = 'replay'; this.ui.toasts.replaceChildren(); this.show(null); this.ui.hud(null); this.ui.meter(null); this.ui.release(null); this.pb = new Playback(clip, this.pbCam || 'rim'); this.pbAfter = after; this.pbEnd = 0; this.pbOld = null; }
  endReplay() { if (!this.pb) return; const f = this.pbAfter; this.pb = null; this.pbAfter = null; this.ui.replay(null); if (this.cam.fov !== this.set.fov) { this.cam.fov = this.set.fov; this.cam.updateProjectionMatrix(); } this.cam.up.set(0, 1, 0); f?.(); }
  replayFrame(dt) {
    const B = this.pb, ev = B.update(dt); this.audio.onEvents(ev, B); for (const e of ev) if (e.type === 'rim' || e.type === 'board') this.stage.shake(e.hoop, Math.min(1, e.speed / 9)); B.camera(this.cam, dt); const fp = B.cam === 'fp' ? B.players.find((p) => p.id === B.c.player) : null;
    this.cam.updateMatrixWorld(); this.cast.update(B.players, B.balls, fp || null, this.cam, dt); this.stepNets(dt * (B.shown || 1), B.balls); this.stage.setGhostPath(B.cam === 'fp' ? null : B.path.length > 2 ? B.path : null);
    const rel = B.rel ??= B.c.events.find((e) => e.type === 'release' && e.ball === B.c.ball) || {}, b = B.balls.find((q) => q.id === B.c.ball); let sp = this.pbSp || 0; if (b) { if (this.pbOld && B.t > this.pbOld.t) { const d = B.t - this.pbOld.t; sp = Math.hypot(b.p[0] - this.pbOld.x, b.p[1] - this.pbOld.y, b.p[2] - this.pbOld.z) / d; } this.pbOld = { t: B.t, x: b.p[0], y: b.p[1], z: b.p[2] }; } this.pbSp = mix(this.pbSp || sp, sp, 0.2);
    this.ui.replay({ title: B.c.title, t: B.t - B.c.t0, dur: B.c.t1 - B.c.t0, speed: B.shown || 1, cam: B.cam, cams: CAMS.map((id) => ({ id, label: CAMN[id] })), dist: B.c.score.dist, angle: rel.angle === undefined ? undefined : rel.angle * 57.2958, ballSpeed: this.pbSp }); if (B.done && (this.pbEnd += dt) > 0.7) this.endReplay();
  }

  // ---- online
  url() { return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/hoops`; }
  connect() {
    if (this.net) return this.net; const n = this.net = new NetClient(); const say = () => { if (this.screen === 'lobby') this.show('lobby'); };
    n.on('state', (s) => { if (s === 'reconnecting') this.ui.toast('Connection lost. Reconnecting…'); say(); }); n.on('joined', (d) => { this.lobby.phase = 'room'; this.lobby.error = ''; this.me = d.pid; if (this.screen !== null || this.state === 'menu') this.show('lobby'); });
    n.on('room', (d) => { this.lobby.mode = d.mode; this.keepLooks(d.players.map((p) => p.look)); if (d.phase === 'lobby' && this.online) { this.stop(); this.show('lobby'); } else say(); const o = d.players.find((p) => p.pid !== this.me); if (d.phase === 'ended' && o?.again && !d.players.find((p) => p.pid === this.me)?.again) this.ui.toast(`${o.name} wants a rematch.`); });
    n.on('start', (d) => this.startOnline(d)); n.on('event', (e) => { this.gameEvent(e); this.modeEvent(e); if (this.rec) (this.evQ ||= []).push(e); }); n.on('sound', (e) => { this.presentTick([e], n.world); });
    n.on('pause', (d) => this.ui.toast(d.pid === this.me ? 'You are back. Waiting for the court.' : `The other player lost connection. Holding the seat for ${Math.round(d.left)} s.`)); n.on('resume', () => this.ui.toast('Both players are back. Play on.')); n.on('left', (d) => this.ui.toast(`${d.name} left the court.`));
    n.on('end', (d) => { const r = d.result || {}; if (d.wins && (d.wins[0] || d.wins[1])) r.notes = [...(r.notes || []), `Series: ${d.wins[this.me]} – ${d.wins[1 - this.me]}`]; const g = this.match$; this.later(() => { if (this.online && this.match$ === g) this.finish(r); }, 1700); });
    n.on('error', (e) => { this.lobby.error = e.text || 'Something went wrong.'; if (!n.room && this.state === 'menu') { this.lobby.phase = 'error'; this.show('lobby'); if (e.code === 'offline') this.dropNet(); } else this.ui.toast(this.lobby.error); });
    n.on('closed', (d) => { const text = { timeout: 'The other player did not come back.', expired: 'Your seat expired.', idle: 'The room closed after a long wait.', replaced: 'This seat was opened in another window.' }[d.reason]; if (this.online) this.stop(); this.lobby.phase = 'idle'; if (text) this.ui.toast(text); if (d.reason !== 'left') this.show('lobby'); }); n.on('ping', () => { if (this.screen === 'lobby' && this.lobby.phase === 'room' && this.t - (this.pingT || 0) > 1.5) { this.pingT = this.t; this.show('lobby'); } });
    n.connect(this.url()); return n;
  }
  /** Models of everyone in the room are built in the lobby, not at tip-off. */
  keepLooks(ids) { for (const id of ids) if (!this.kept.has(id)) this.kept.set(id, keepLook(id)); for (const [id, free] of this.kept) if (!ids.includes(id)) { free(); this.kept.delete(id); } }
  dropNet() { const n = this.net; this.net = null; this.keepLooks([]); if (n) { n.fns = {}; n.close(); } }
  openRoom(mode, name) { if (name) this.profile.name = name; this.lobby = { ...this.lobby, phase: 'connecting', mode, error: '', copied: false }; this.show('lobby'); this.connect().create(this.profile.name, { mode, wear: this.wear, opts: this.setup }); }
  joinRoom(code, name) { if (name) this.profile.name = name; this.lobby = { ...this.lobby, phase: 'connecting', error: '', joinCode: code, copied: false }; this.show('lobby'); this.connect().join(code, this.profile.name, { wear: this.wear }); }
  leaveRoom() { if (this.net) { this.net.leave(); this.dropNet(); } if (this.online) this.stop(); this.lobby.phase = 'idle'; this.lobby.error = ''; this.show('duo'); }
  copyInvite(code) { const text = `${location.origin}${location.pathname}?hoops=${code}`, ok = () => { this.lobby.copied = true; this.show('lobby'); this.later(() => { this.lobby.copied = false; if (this.screen === 'lobby') this.show('lobby'); }, 2500); }; const no = () => this.ui.toast(`Copy failed. The room code is ${code}.`); if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(ok, no); else no(); }
  lobbyData() { const L = this.lobby, r = this.net?.room; return { phase: L.phase, mode: r?.mode || L.mode, modes: DUO_IDS, name: this.profile.name, error: L.error, joinCode: L.joinCode, code: r?.code || this.net?.code || '', copied: L.copied, host: r ? r.host === this.me : true, status: this.net?.state === 'reconnecting' ? 'Reconnecting…' : undefined, players: (r?.players || []).map((p) => ({ name: p.name, you: p.pid === this.me, ready: p.ready, ping: p.ping, away: p.away })) }; }
  startOnline(d) { const n = this.net, again = this.online && this.match$ === d.match; this.match$ = d.match; this.me = n.pid; if (again) return; this.keepAI(); this.resetMatch(); this.bots = new Map(); this.online = true; this.local = false; this.mode = null; this.world = null; this.modeId = d.mode; this.opts = d.opts; this.setTime(d.opts?.time); this.recTick = 0; this.evQ = []; const p = n.world.player(this.me); this.state = 'play'; this.show(null); this.input.start(p?.yaw || 0, 0); this.input.lock(); const c = CROWD[d.mode] ?? 0.3; this.audio.crowd(c); this.stage.setCrowd(c); n.at = undefined; }
  netFrame(now) {
    const n = this.net; n.advance(now, () => this.input.sample((n.world.player(this.me)?.ball ?? -1) >= 0)); const V = n.update(now), k = Math.floor(V.tick); if (k > this.recTick && V.players.length) { this.recTick = k; const q = this.evQ.filter((e) => e.tick <= k + 30); this.evQ = this.evQ.filter((e) => e.tick > k + 30); this.rec.push(V.players, V.balls, k, q); while (this.clipQ.length && k >= this.clipQ[0].at) { const c = this.clipQ.shift(), x = this.rec.clip(c.e, c.title, { rank: c.rank }); if (x && (!this.bestClip || x.rank >= this.bestClip.rank)) this.bestClip = x; } } return V;
  }

  // ---- records
  async fetchRecords() {
    if (this.online$ && Date.now() - this.online$.at < 15000 || this.recBusy) return; this.recBusy = true; const got = { at: Date.now() };
    try { const [a, d, w] = await Promise.all(['all', 'day', 'week'].map(async (k) => { const r = await fetch(`/hoops/records?window=${k}`, { cache: 'no-store' }); if (!r.ok) throw new Error('records ' + r.status); return (await r.json()).boards; })); Object.assign(got, { all: a, daily: d, weekly: w }); } catch { got.error = 'Online records could not be loaded. Results from this device are shown.'; }
    this.recBusy = false; if (this.dead) return; this.online$ = got; if (this.screen === 'records') this.ui.show('records', this.recordData());
  }
  recordData() {
    const P = this.profile, O = this.online$, day = new Date(); day.setHours(0, 0, 0, 0); const since = { all: 0, daily: +day, weekly: +day - ((day.getDay() + 6) % 7) * 864e5, personal: 0 }, src = { three: 'shootout', longest: 'longest', streak: 'streak', trick: 'trick', duo: 'rush' }, own = { three: 'shootout', longest: 'longest', streak: 'streak', king: 'king', trick: 'trick', duo: 'duo', ooplab: 'ooplab', twovtwo: 'twovtwo' };
    const fmt = { three: (v) => `${v} / 30`, longest: $m, streak: (v) => `${v} in a row`, king: (v) => `${v} / 8`, trick: (v) => `${Math.round(v)} pts`, duo: (v) => Math.round(v).toLocaleString('en-US'), ooplab: (v) => `${v}`, twovtwo: (v) => `${v}` }, lists = {};
    for (const tab of ['all', 'daily', 'weekly', 'personal', 'duo']) { const L = lists[tab] = {}; for (const c in own) { const rows = []; if (tab !== 'personal' && O && !O.error) for (const r of (O[tab === 'duo' ? 'all' : tab]?.[src[c]] || [])) rows.push({ name: r.partner && (c === 'duo') ? `${r.name} + ${r.partner}` : r.name, v: r.value, source: 'online' }); const b = P.best(own[c], since[tab] || 0); if (b) rows.push({ name: P.name, v: b.value, source: 'device' }); rows.sort((x, y) => y.v - x.v); L[c] = rows.slice(0, 20).map((r, i) => ({ name: r.name, value: fmt[c](r.v), source: r.source, rank: i + 1 })); } }
    return { ...this.recs, lists, loading: !O, error: O?.error, updated: O && !O.error ? new Date(O.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined };
  }

  // ---- frame
  hudNow() { return this.online ? this.net?.hud : this.mode?.hud(this.me); }
  loop(now) {
    if (this.dead) return; this.raf = requestAnimationFrame(this.loop); const raw = (now - this.last) / 1000; this.last = now; const dt = Math.min(0.1, Math.max(0, raw)); this.t += dt; const c0 = performance.now();
    try { this.frame(dt, now); this.errs = 0; } catch (e) { if (!this.errs) console.error(e); if ((this.errs = (this.errs || 0) + 1) > 30) { console.error('Basketball stopped after repeated errors'); this.o.onExit(); return; } }
    if (this.dead) return; const F = this.fps; F.cpu = mix(F.cpu || 0, performance.now() - c0, 0.05); F.n++; F.t += raw; if (F.t >= 1) { F.value = F.n / F.t; F.n = F.t = 0; } this.adapt(Math.min(1, raw));
  }
  /** Hold the frame rate: first fewer pixels, then a lower level, and pixels come back slowly. A level the player picked is left alone. */
  adapt(dt) {
    if (this.stage.phoneWide) globalThis.NitaPad.tunePhone(this.stage, dt);
    if (this.fdt > 0.0205 && (this.fps.cpu || 0) > this.fdt * 700 && this.stage.quality === 'low') return; if (document.hidden || this.set.qualityFixed) return; if (dt < 0.05) this.slowN = 0; else if (dt > 0.09 && (this.slowN = (this.slowN || 0) + 1) < 4) return; this.fdt = mix(this.fdt ?? 0.0166, dt, Math.min(0.5, dt * 2)); this.wait = (this.wait || 0) + dt; if (this.wait < 2) return;
    const r = this.stage.res ?? 1, f = this.fdt, L = ['low', 'medium', 'high', 'ultra'], q = L.indexOf(this.stage.quality), set = (k) => this.stage.setResolution(k), calm = f > 0.05 || this.state !== 'play';
    if (f > 0.0205) { if (q > 0 && calm && (f > 0.05 || r <= 0.75)) { const to = L[f > 0.05 ? 0 : q - 1]; this.wait = -1; this.fdt = 0.0166; this.slowN = 0; this.set.quality = to; this.stage.setQuality(to); set(1); } else if (r > 0.5) { this.wait = 0; this.down = (this.down || 0) + 1; set(r - (f > 0.05 ? 0.5 : f > 0.033 ? 0.2 : 0.1)); } }
    else if (f < 0.0172 && r < 1 && this.wait > 12 * (this.down || 1)) { this.wait = 0; set(r + 0.1); }
  }
  stepNets(dt, balls) { for (let i = 0; i < 2; i++) { this.nets[i].step(dt, balls); this.stage.updateNet(i, this.nets[i]); } }
  frame(dt, now) {
    if (this.touch) this.touch.frame(this.state === 'play' ? this.V?.me : null); if (this.state === 'replay' && this.pb) { this.replayFrame(dt); this.stage.update(dt); this.stage.render(); return; }
    let V; if (this.online) V = this.netFrame(now); else if (this.world) { const run = this.state === 'play' || this.state === 'menu'; if (run) { this.acc = Math.min(this.acc + dt, 0.12); while (this.acc >= DT && (this.state === 'play' || this.state === 'menu')) { this.acc -= DT; this.tick(); if (this.dead || !this.world) return; } } if (this.state === 'replay') return; V = this.blend(run ? this.acc / DT : 1); } else return;
    const me = this.state === 'menu' ? null : V.me; if (me) this.look(me, V, dt); else this.menuCam(dt); this.cast.update(V.players, V.balls, me, this.cam, dt); this.stepNets(this.state === 'paused' && !this.online ? 0 : dt, V.balls); this.sceneBits(dt); this.audio.setListener(this.cam.position.x, this.cam.position.y, this.cam.position.z, this.cam.rotation.y); if (this.state === 'play') this.hudFrame(me, dt); this.stage.update(dt); this.stage.render();
  }
  /** First-person camera. Look direction is the raw mouse angle, so it never waits for a tick or the network. */
  look(p, V, dt) {
    const I = this.input, live = I.live, yaw = live ? I.yaw : p.yaw, pitch = live ? I.pitch : p.pitch, d = wrap(yaw - p.yaw), c = Math.cos(d), s = Math.sin(d);
    if (Math.abs(d) > 1e-5 && Math.abs(d) < 0.6) { const turn = (h) => { const x = h[0] - p.x, z = h[2] - p.z; h[0] = p.x + x * c + z * s; h[2] = p.z - x * s + z * c; }; turn(p.hl); turn(p.hr); if (p.ball >= 0) for (const b of V.balls) if (b.id === p.ball && b.st === 'held') turn(b.p); } p.yaw = yaw; p.pitch = pitch;
    const sp = Math.hypot(p.vx, p.vz), calm = this.set.reducedMotion; let by = 0, roll = 0; if (!calm && p.grounded) { this.bob += dt * sp * 2.35; by = Math.sin(this.bob * 2) * 0.011 * Math.min(1, sp / 4.4); } if (!calm) { const side = p.vx * Math.cos(yaw) - p.vz * Math.sin(yaw); this.roll = mix(this.roll || 0, -side * 0.0022, 1 - Math.exp(-8 * dt)); roll = this.roll; }
    const C = this.cam; C.position.set(p.x + Math.sin(yaw) * 0.1, p.y + p.eye + by, p.z + Math.cos(yaw) * 0.1); C.rotation.set(pitch, yaw, roll); if (C.fov !== this.set.fov) { C.fov = this.set.fov; C.updateProjectionMatrix(); }
  }
  menuCam() { const a = this.set.reducedMotion ? 0 : Math.sin(this.t * 0.07) * 0.5, C = this.cam; C.position.set(3.4 + a, 1.75, -2.3 + a * 0.4); C.up.set(0, 1, 0); C.lookAt(-0.6, 2.15, -12.4); if (C.fov !== 62) { C.fov = 62; C.updateProjectionMatrix(); } }
  sceneBits(dt) { const s = this.online ? this.net.scene : this.mode?.scene ? this.mode.scene(this.me) : null; if (s !== this.scene || this.online) { const j = s ? JSON.stringify([s.racks, s.markers]) : ''; if (j !== this.sceneKey) { this.sceneKey = j; this.stage.setRacks(s?.racks || []); this.stage.setMarkers(s?.markers || []); } if (this.scenePath !== s?.path) { this.scenePath = s?.path; this.stage.setGhostPath(s?.path || null); } this.scene = s; } this.cast.setGhost(s?.ghost || null, dt); }
  hudFrame(me, dt) {
    if (!me) return; const sh = me.shot; this.ui.meter(sh && sh.type !== 'dunk' && !this.ended ? sh : null); if ((this.hudT -= dt) > 0) return; this.hudT = 1 / 30; const base = this.hudNow(); if (!base) return; const h = { ...base };
    if (TEACH.has(this.modeId)) { if (this.train.telemetry && this.tele) h.telemetry = this.tele; h.path = (this.modeId === 'training' ? this.train.trajectory : this.set.trajectory) ? this.arc(me) : null; } else if (this.set.trajectory && !this.online && !MATCH.has(this.modeId)) h.path = this.arc(me); if (this.lastClip && !this.online) h.hints = `[${this.input.bind('replay').replace('Key', '')}] REPLAY`; h.ghost = !!this.lastClip && !this.online; const K = (n) => this.input.bind(n).replace('Key', ''); if (this.modeId === 'horse') h.hints = `[${K('reset')}] SKIP · [${K('heatmap')}] TIMEOUT`; else if (this.modeId === 'rush') h.hints = `[${K('reset')}] SKIP OBJECTIVE`; else if (this.modeId === 'trick') h.hints = `[1-${DECLARE.length}] CALL IT: ${DECLARE.join(' / ').toUpperCase()} · [${K('reset')}] SKIP`; if (this.online && this.net.state === 'paused') h.message = { text: 'Waiting for the other player', tone: 'acc' }; this.ui.hud(h, me);
    if ((this.boardT -= 1 / 30) <= 0) { this.boardT = 0.2; this.stage.setScoreboard({ home: h.you ?? h.score, away: h.rival, homeName: h.youName || this.profile.name, awayName: h.rivalName || '', clock: h.clock, label: h.shotClock !== undefined && h.shotClock !== null ? String(Math.ceil(h.shotClock)) : 'NITA' }); }
  }
  /** Predicted flight of a perfectly timed shot from here, as viewport points. Training aid. */
  arc(me) { if (me.ball < 0 || !me.grounded || !this.world) return null; const r = predict(this.world, this.world.player(this.me)); if (!r || !r.path || r.path.length < 3) return null; const v = this.v3, out = []; let P = r.path, top = P.findIndex((q, i) => i && q[1] < P[i - 1][1]); const cut = P.findIndex((q, i) => i > top && q[1] < HOOPS[0].y); if (cut > 0) P = P.slice(0, cut + 1); this.cam.updateMatrixWorld(); for (let i = 0; i < P.length; i += Math.max(1, Math.floor(P.length / 24))) { v.set(P[i][0], P[i][1], P[i][2]).project(this.cam); if (v.z < 1 && Math.abs(v.x) < 1.3 && Math.abs(v.y) < 1.3) out.push([(v.x + 1) / 2, (1 - v.y) / 2]); } return out.length > 2 ? out : null; }
  /** Left on the wall by the court once the midnight stages are finished. */
  plaque() {
    if (this.profile.d.midnight < 3 || this.mark) return; const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#0b1324'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#f2a244'; g.lineWidth = 6; g.strokeRect(5, 5, 246, 86); g.fillStyle = '#f2a244'; g.textAlign = 'center'; g.font = '700 24px "BB Pixelify", monospace'; g.fillText('MIDNIGHT LEGEND', 128, 42); g.font = '600 18px "BB Fira", monospace'; g.fillText(this.profile.name.slice(0, 16), 128, 70);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const m = this.mark = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.34, 0.03), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.2 })); m.position.set(2.2, 0.62, 17.35); m.rotation.y = Math.PI; this.stage.scene.add(m);
  }
}
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
