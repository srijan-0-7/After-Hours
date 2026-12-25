// One builder per screen: (ui, data, st) => HTMLElement. `st` is UI-only state that lives while the screen is open.
import { h, icon, s, initials, keyName, pad2 } from './dom.js';
import * as D from './data.js';
import { drawCourt, rate, tone } from './court.js';

const btn = (ui, c, act, payload, label, ic, first, extra) => h('button', 'btn ' + c, { 'data-act': act, 'data-k': act + JSON.stringify(payload || {}), onclick: () => ui.on(act, payload || {}), ...extra }, first && ic && icon(ic, 'i16'), h('span', '', label), !first && ic && icon(ic, 'i16'));
const head = (kicker, title, right) => h('header', 'btw g24', h('div', 'col g4', h('span', 't-lm acc up k3', kicker), h('h1', 't-h txt k1', title)), right);
const back = (ui, from, label, k2) => btn(ui, k2 ? 'k2' : '', 'back', { from }, label, 'arrow_back', true);
const scr = (c, ...k) => h('main', 'scr ' + c, ...k);
const kv = (label, val, c = 'txt', cl = '') => h('div', 'kv ' + cl, h('span', 't-b dim', label), h('span', 't-mc ' + c, val));
const dash = v => v == null || v === '' ? '—' : String(v);

function item(ui, act, payload, label, tag, o = {}) {
  return h('button', 'item' + (o.on ? ' on' : '') + (o.lo ? ' lo' : ''), { 'data-act': act, 'data-k': act + JSON.stringify(payload), 'data-focus': o.focus, disabled: o.disabled, onclick: o.click || (() => ui.on(act, payload)) },
    h('span', 't-tm', label), tag ? h('span', 't-ls dim tag nw' + (o.tagUp === false ? '' : ' up'), tag) : o.go && icon('arrow_forward', 'i16 go'));
}
/** list whose amber bar follows hover and focus */
function follow(nav) {
  const set = e => { const b = e.target.closest('.item'); if (!b || b.disabled) return; for (const x of nav.querySelectorAll('.item.on')) if (x !== b) x.classList.remove('on'); b.classList.add('on'); };
  nav.addEventListener('focusin', set); nav.addEventListener('mouseover', set);
  return nav;
}

/* ---------- menu ---------- */
export function menu(ui, d) {
  const go = (screen, label, tag, lo) => item(ui, 'nav', { screen }, label, tag, { go: true, lo });
  return scr('side s-menu', h('aside', 'w448 col g24',
    h('header', 'col g4',
      h('span', 't-lm sun up k3', 'NIT AGARTALA' + (d.time ? ' · ' + d.time : '')),
      h('h1', 't-d txt k1', 'NITA AFTER HOURS'), h('h2', 't-hm acc k3', 'BASKETBALL'),
      h('p', 't-b txt', { style: 'margin-top:4px' }, 'One more game before the hostel lights go out.')),
    follow(h('nav', 'menu card blur col g4', { 'aria-label': 'Basketball modes' },
      item(ui, 'start', { mode: 'free' }, 'Free Court', null, { on: true, go: true, focus: true }),
      go('solo', 'Solo Challenges', D.SOLO.length + ' MODES'), go('setup', 'Campus 1v1'), go('lobby', 'Play With a Friend'), go('duo', 'Duo Challenges'),
      go('king', 'King of the Court', D.RIVALS.length + ' RIVALS'), go('training', 'Training'), go('records', 'Campus Records'),
      h('div', 'rule'), go('settings', 'Settings', null, true), item(ui, 'exit', {}, 'Return to Campus', null, { lo: true, go: true })))));
}

/* ---------- solo challenges ---------- */
export function solo(ui, d, st) {
  const open = !!d.legendUnlocked;
  const cleared = (d.cleared || []).length;
  st.sel = st.sel || d.selected || 'shootout';
  const best = d.best || {};
  const cards = {};
  const cta = h('button', 'btn pri-b', { 'data-k': 'cta', 'data-act': 'start', onclick: () => go(st.sel) });
  const locked = id => id === 'midnight' && !open;
  const go = id => { if (locked(id)) return; ui.on(...(id === 'king' ? ['nav', { screen: 'king' }] : ['start', { mode: id }])); };
  const paint = () => {
    for (const c of D.SOLO) {
      const on = c.id === st.sel, n = cards[c.id];
      n.el.classList.toggle('on', on); n.badge.hidden = !on; n.el.setAttribute('aria-pressed', String(on));
      if (n.ic) n.ic.replaceChildren(icon(on ? 'play_arrow' : 'arrow_forward', 'i24', false)), n.ic.className = on ? 'acc' : 'dim';
      if (n.meta) n.meta.className = n.metaC + (on || c.id === 'king' ? ' acc' : ' dim');
    }
    const c = D.SOLO.find(x => x.id === st.sel);
    cta.disabled = locked(st.sel);
    cta.replaceChildren(h('span', '', locked(st.sel) ? 'Undiscovered' : 'Start ' + c.name), icon(locked(st.sel) ? 'lock' : 'play_arrow', 'i16'));
  };
  const select = id => { if (st.sel === id) return; st.sel = id; paint(); ui.on('solo.select', { id, locked: locked(id) }); };
  const grid = h('section', 'cards mid', D.SOLO.map(c => {
    const lock = locked(c.id), n = cards[c.id] = {};
    let was = false;
    const metaText = lock ? 'VISIT ARENA AFTER 00:00' : best[c.id] ? best[c.id] : c.id === 'king' ? `${cleared} / ${D.RIVALS.length} CLEARED` : c.id === 'dunklab' ? 'FREE PRACTICE' : c.id === 'midnight' ? 'FIRST TO 11' : 'NO RECORD YET';
    n.metaC = best[c.id] || c.id === 'king' ? 't-mc up' : 't-ls up';
    n.badge = h('span', 'badge t-ls up', { hidden: true }, 'SELECTED');
    if (!lock) { n.meta = h('span', '', metaText); n.ic = h('span', ''); }
    n.el = h('button', 'solo card blur', { 'data-k': 'card-' + c.id, 'data-act': 'solo.select', 'data-focus': c.id === st.sel,
      onpointerdown: () => { was = st.sel === c.id; }, onfocus: () => { if (n.el.matches(':focus-visible')) select(c.id); },
      onclick: e => { const start = e.detail === 0 || was; select(c.id); if (start && !lock) go(c.id); else if (start) ui.on('solo.select', { id: c.id, locked: true }); } },
      h('span', 'shot' + (lock ? ' locked' : ''), h('img', '', { src: D.asset(`solo-${c.id}.webp`), alt: '', draggable: 'false' }), n.badge,
        lock && h('span', 'col g4 over', icon('lock', 'i36 acc'), h('span', 't-ls acc up k3', 'UNDISCOVERED'))),
      h('span', 'body', h('span', 'col g4', h('span', 't-hm ' + (lock ? 'dim' : 'txt'), c.name), h('span', 't-b dim', c.desc)),
        h('span', 'foot', lock ? h('span', 't-ls dim up', metaText) : [n.meta, n.ic])));
    return n.el;
  }));
  ui.keyHook = e => {
    if (e.code !== 'KeyA' && e.code !== 'KeyD') return false;
    const i = D.SOLO.findIndex(c => c.id === st.sel), j = (i + (e.code === 'KeyD' ? 1 : D.SOLO.length - 1)) % D.SOLO.length;
    select(D.SOLO[j].id); cards[D.SOLO[j].id].el.focus(); return true;
  };
  paint();
  return scr('s-solo', head('NITA INDOOR ARENA · SOLO', 'SOLO CHALLENGES', back(ui, 'solo', 'Back to Menu', true)), grid,
    h('footer', 'btw g24', h('span', 't-b dim', 'Use [A / D] or click a challenge card to inspect best campus records.'), cta));
}

/* ---------- king of the court ---------- */
const STAR = 'M6 .8 7.350 4.500 11.300 4.650 8.200 7.100 9.250 10.900 6 8.700 2.750 10.900 3.800 7.100 .7 4.650 4.650 4.500Z';
function stars(n) {
  return h('span', 'stars', { role: 'img', 'aria-label': n + ' of 5' }, [1, 2, 3, 4, 5].map(i => s('svg', { viewBox: '0 0 12 12', 'aria-hidden': 'true' }, s('path', { d: STAR, fill: i <= n ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': i <= n ? .4 : .9 }))));
}
export function king(ui, d, st) {
  const done = new Set(d.cleared || []);
  const next = D.RIVALS.find(r => !done.has(r.id));
  const state = r => done.has(r.id) ? 'cleared' : r === next && (r.id !== 'legend' || d.legendUnlocked) ? 'next' : 'locked';
  const pick = D.RIVALS.find(r => r.id === st.sel) || next;
  const sel = pick && state(pick) !== 'locked' ? pick : null;
  const after = sel && D.RIVALS[D.RIVALS.indexOf(sel) + 1];
  const cards = D.RIVALS.map((r, i) => {
    const q = state(r), leg = r.id === 'legend', hid = leg && q === 'locked';
    const name = q === 'next' || hid ? 'acc' : q === 'locked' ? 'dim' : 'txt', sub = q === 'next' ? 'txt' : 'dim', rew = q === 'locked' && !leg ? 'dim' : 'acc';
    return h('button', `rival card blur ${q}${leg && q !== 'next' ? ' legend' : ''}${r === sel ? ' sel' : ''}`, { 'data-k': 'r-' + r.id, 'data-act': 'king.select', 'aria-disabled': q === 'locked' ? 'true' : null, 'data-focus': r === sel,
      onclick: () => { ui.on('king.select', { id: r.id, state: q }); if (q !== 'locked') { st.sel = r.id; ui.refresh(); } } },
      h('span', 'btw' + (q === 'next' ? ' g4' : ''), h('span', 'row g8', h('span', 'num', { style: `background:${r.n[0]};border-color:${r.n[1]};color:${r.n[2]}${q === 'locked' ? ';border-width:1px' : ''}` }, hid ? '??' : pad2(i + 1)),
        h('span', 'col', h('span', 't-tm nw ' + name, r.name), h('span', 't-ls ' + sub, hid ? r.style : leg ? 'Midnight Regular' : r.style))),
      q === 'locked' ? icon('lock', 'i24 ' + (leg ? 'acc' : 'dim'), false) : h('span', 't-ls up ' + (q === 'cleared' ? 'good' : 'acc'), q === 'cleared' ? 'CLEARED' : 'NEXT')),
      h('span', 'foot', h('span', 't-ls nw ' + (hid ? 'acc' : sub), 'DIFFICULTY ', leg ? '?????' : stars(r.stars)), h('span', 't-ls nw ' + rew, r.reward && (leg ? '' : 'REWARD: ') + r.reward)));
  });
  const msg = !sel ? (next ? 'Seven rivals beaten. Someone still practises after midnight.' : 'The whole campus ladder is cleared.')
    : state(sel) === 'cleared' ? `${sel.name} is beaten. Play again any time.`
    : after ? `Defeat ${sel.name} (First to ${d.target || 11}) to unlock ${after.id === 'legend' ? 'the last rival' : after.name}.` : `Defeat ${sel.name} to clear the ladder.`;
  return scr('s-king', head('CAMPUS LADDER · 8 OPPONENTS', 'KING OF THE COURT', back(ui, 'king', 'Back')), h('section', 'ladder mid', cards),
    h('footer', 'btw g24', h('span', 't-b dim', msg), sel && btn(ui, 'pri-b', 'start', { mode: 'king', rival: sel.id }, 'Challenge ' + sel.name, 'sports_basketball')));
}

/* ---------- multiplayer lobby ---------- */
export function lobby(ui, d, st) {
  const phase = d.phase || 'idle', room = phase === 'room';
  const modes = D.DUO_MODES.filter(m => !d.modes || d.modes.includes(m.id));
  const cur = d.mode || st.mode || 'rivalry';
  const me = (d.players || []).find(p => p.you);
  const pick = m => { st.mode = m; ui.on('lobby.mode', { mode: m }); if (!room) { d.mode = m; ui.refresh(); } };
  const list = h('div', 'card blur p16 w384 col g8', h('span', 't-lm dim up k3', { style: 'padding-inline:8px' }, 'AVAILABLE MODES'),
    h('div', 'col g4', modes.map(m => item(ui, 'lobby.mode', { mode: m.id }, m.name, m.id === cur ? m.tag : null, { on: m.id === cur, disabled: room && d.host === false, click: () => pick(m.id) }))));
  list.querySelector('.item.on') && list.querySelector('.item.on').classList.add('sel');

  const join = () => {
    const f = h('input', 'field codein', { 'data-k': 'code', 'aria-label': 'Room code', placeholder: 'CODE', maxlength: 8, autocomplete: 'off', spellcheck: 'false', value: st.code || d.joinCode || '',
      oninput: () => { f.value = f.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); st.code = f.value; b.disabled = f.value.length < 4; },
      onkeydown: e => { if (e.key === 'Enter' && !b.disabled) { e.preventDefault(); b.click(); } } });
    const b = h('button', 'btn', { 'data-k': 'join', 'data-act': 'lobby.join', disabled: f.value.length < 4, onclick: () => { ui.on('lobby.join', { code: f.value, name: st.name || d.name || '' }); } }, h('span', '', 'Join Room'));
    return h('div', 'col g8', h('span', 't-lm dim up k3', 'JOIN BY CODE'), h('div', 'row g8', h('div', 'grow', f), b));
  };
  let right, left, primary = null;
  if (room) {
    const ps = (d.players || []).slice(0, 2);
    const slot = (p, i) => {
      if (!p) return h('div', 'slot card blur btw', h('div', 'row g8', h('span', 'dot d12 acc'), h('span', 't-tm dim', 'PLAYER ' + (i + 1))), h('span', 't-lm acc up', 'WAITING'));
      const c = p.away ? 'bad' : p.ready ? 'good' : 'acc';
      const st2 = (p.away ? 'RECONNECTING' : p.ready ? 'READY' : 'NOT READY') + (p.ping != null && !p.away ? ` · ${Math.round(p.ping)} MS` : '');
      return h('div', 'slot card blur btw g16' + (p.ready && !p.away ? ' rdy' : ''), h('div', 'row g8 grow', h('span', 'dot d12 ' + c), h('span', 't-tm txt up cut', p.name || 'PLAYER ' + (i + 1))), h('span', 't-lm up nw ' + c, st2));
    };
    right = h('div', 'w384 col g16', st.join && h('div', 'card blur p16', join()), slot(ps[0], 0), slot(ps[1], 1), d.error && h('div', 'note err t-b', { role: 'alert' }, d.error));
    const b2 = (act, label, fn) => h('button', 'btn', { 'data-k': act, 'data-act': act, onclick: fn || (() => ui.on(act, {})) }, h('span', '', label));
    left = [b2('lobby.leave', 'Leave Room'),
      b2('lobby.joinOpen', 'Join Room', () => { st.join = !st.join; ui.on('lobby.joinOpen', { open: st.join }); ui.refresh(); if (st.join) ui.focus('code'); }),
      b2('lobby.changeMode', 'Change Mode', () => { ui.on('lobby.changeMode', {}); const x = list.querySelector('.item:not(:disabled).on') || list.querySelector('.item:not(:disabled)'); if (x) x.focus({ focusVisible: true }); })];
    primary = h('button', 'btn pri-b', { 'data-k': 'ready', 'data-act': 'lobby.ready', 'data-focus': true, onclick: () => ui.on('lobby.ready', { ready: !(me && me.ready) }) }, h('span', '', me && me.ready && !d.readyLabel ? 'Not Ready' : 'Ready'));
  } else {
    const busy = phase === 'connecting';
    right = h('div', 'w384 col g16',
      phase === 'error' && h('div', 'note err col g8', { role: 'alert' }, h('span', 't-ls bad up k3', 'CONNECTION PROBLEM'), h('span', 't-b txt', d.error || 'The room server did not answer.'), h('div', '', btn(ui, 'sm', 'lobby.retry', {}, 'Try Again', 'replay', true))),
      busy ? h('div', 'card blur p24 col g16', h('div', 'row g8', h('span', 'spin'), h('span', 't-tm txt', d.status || 'Connecting to the court…')), h('div', '', btn(ui, '', 'lobby.leave', {}, 'Cancel')))
        : [h('div', 'card blur p16 col g16',
          h('div', 'col g8', h('span', 't-lm dim up k3', 'YOUR NAME'), h('input', 'field', { 'data-k': 'name', 'aria-label': 'Your name', maxlength: 16, autocomplete: 'off', spellcheck: 'false', placeholder: 'Player', value: st.name != null ? st.name : d.name || '', oninput: e => { st.name = e.target.value; }, onchange: e => ui.on('lobby.name', { name: e.target.value.trim() }) })),
          h('button', 'btn pri-b', { 'data-k': 'create', 'data-act': 'lobby.create', 'data-focus': true, onclick: () => ui.on('lobby.create', { mode: st.mode || d.mode || 'rivalry', name: st.name != null ? st.name.trim() : d.name || '' }) }, h('span', '', 'Create Private Room')),
          h('div', 'rule', { style: 'margin:0' }), join()),
        h('div', 'card blur p16 col g8', h('span', 't-lm dim up k3', 'SAME DEVICE · TAKE TURNS'), h('div', 'two', { style: 'gap:8px' },
          btn(ui, '', 'lobby.local', { mode: 'horse' }, 'HORSE'), btn(ui, '', 'lobby.local', { mode: 'duel3' }, 'Three-Point')))]);
    left = [back(ui, 'lobby', 'Back to Menu')];
  }
  const copy = room && h('div', 'card blur code row g24', h('div', 'col', h('span', 't-ls dim up k3', 'ROOM CODE'), h('span', 't-ms acc k3', dash(d.code))),
    h('button', 'btn sm', { 'data-k': 'copy', 'data-act': 'lobby.copy', onclick: () => ui.on('lobby.copy', { code: d.code }) }, icon('content_copy', 'i16'), h('span', '', d.copied ? 'Copied' : 'Copy Invite')));
  const hd = head(room ? 'PRIVATE COURT · 2 PLAYERS' : 'PRIVATE COURT', 'PLAY WITH A FRIEND', copy);
  if (room) hd.style.alignItems = 'flex-start';
  return scr('s-lobby', hd, h('section', 'btw mid g32', { style: 'align-items:flex-end' }, list, right), h('footer', 'btw g24', h('div', 'row g16', left), primary));
}

/* ---------- campus records ---------- */
const AV = [['#203B52', '#F2A244', '#F2A244'], ['#315D78', '#E9E7DA', '#E9E7DA'], ['#1F2D4A', '#E9E7DA', '#E9E7DA'], ['#315043', '#E9E7DA', '#E9E7DA'], ['#D6C9A8', '#101B32', '#101B32']];
export function records(ui, d, st) {
  const tabs = d.tabs || D.RECORD_TABS;
  const tab = st.tab = st.tab || d.tab || 'all';
  const cats = tab === 'duo' ? D.DUO_CATS : D.RECORD_CATS;
  let cat = st.cat || d.category || cats[0][0];
  if (!cats.some(c => c[0] === cat)) cat = cats[0][0];
  st.cat = cat;
  const rows = (((d.lists || {})[tab] || {})[cat] || []).slice(0, 10);
  const list = d.loading ? h('div', 'empty', h('span', 'spin'), h('span', 't-b dim', 'Reading the noticeboard…'))
    : d.error ? h('div', 'empty', { role: 'alert' }, h('span', 't-tm txt', 'The noticeboard could not be reached'), h('span', 't-b dim', d.error), btn(ui, 'sm', 'records.retry', {}, 'Try Again', 'replay', true))
    : !rows.length ? h('div', 'empty', h('span', 't-hm txt', tab === 'personal' ? 'No personal records yet' : 'No verified records yet'), h('span', 't-b dim', tab === 'personal' ? 'Finish a run and your best will be pinned here.' : 'Finish a verified run and this spot on the board is yours.'))
    : h('ol', 'col g4', { style: 'list-style:none;max-height:min(560px,56cqh);overflow-y:auto' }, rows.map((r, i) => {
      const a = AV[i % AV.length];
      return h('li', 'rec' + (i ? '' : ' lead'), h('div', 'row g16 grow', h('span', 't-mc rk ' + (i ? 'dim' : 'acc'), '#' + (r.rank || i + 1)), h('span', 'av', { style: `background:${a[0]};border-color:${a[1]};color:${a[2]}` }, initials(r.name)),
        h('span', 't-tm txt cut', r.name), r.source === 'online' ? h('span', 'src net t-ls up', 'Verified online') : h('span', 'src t-ls dim up', 'This device'), r.detail && h('span', 't-ls dim cut', r.detail)),
        h('span', 't-ms nw ' + (i ? 'txt' : 'acc'), r.value));
    }));
  return scr('s-flat', head('NIT AGARTALA SPORTS NOTICEBOARD', 'CAMPUS RECORDS', h('div', '', btn(ui, 'bk', 'back', { from: 'records' }, 'Step Back', 'arrow_back', true, { style: 'gap:4px' }))),
    h('section', 'board card blur mid col g24',
      h('div', 'tabs btw g16', h('div', 'row g4 wrap', { role: 'tablist' }, tabs.map(([id, l]) => h('button', 'chip' + (id === tab ? ' on' : ''), { role: 'tab', 'aria-selected': String(id === tab), 'data-k': 'tab-' + id, 'data-act': 'records.tab', 'data-focus': id === tab, onclick: () => { st.tab = id; ui.on('records.tab', { tab: id, category: st.cat }); ui.refresh(); } }, l))),
        h('span', 't-ls dim up nw', d.updated ? 'UPDATED ' + d.updated : '')),
      h('div', 'g12', h('aside', 'c4 col g4', cats.map(([id, l]) => h('button', 'item' + (id === cat ? ' on' : ''), { 'data-k': 'cat-' + id, 'data-act': 'records.category', 'aria-pressed': String(id === cat), onclick: () => { st.cat = id; ui.on('records.category', { tab, category: id }); ui.refresh(); } }, h('span', 't-tm', l)))),
        h('div', 'c8', { style: 'min-width:0' }, list))));
}

/* ---------- training ---------- */
export function training(ui, d, st) {
  const drills = d.drills || D.DRILLS;
  st.drill = st.drill || d.drill || drills[0].id;
  st.opts = st.opts || { defender: 'none', trajectory: true, autoReturn: true, telemetry: true, ...d.opts };
  const set = (k, v) => { st.opts[k] = v; ui.on('training.option', { key: k, value: v }); };
  return scr('s-king', head('TRAINING LAB', 'TRAINING', back(ui, 'training', 'Back')),
    h('section', 'g12 mid', { style: 'align-items:start' },
      h('div', 'c8 two', drills.map(x => h('button', 'pick card blur' + (x.id === st.drill ? ' on' : ''), { 'data-k': 'dr-' + x.id, 'data-act': 'training.drill', 'data-focus': x.id === st.drill, 'aria-pressed': String(x.id === st.drill), onclick: () => { st.drill = x.id; ui.on('training.drill', { drill: x.id }); ui.refresh(); } },
        h('span', 'btw g16', h('span', 't-tm txt ttl', x.name), x.meta && h('span', 't-ls dim up nw', x.meta)), h('span', 't-b dim', x.desc)))),
      h('div', 'c4 card blur p24 col g8', h('span', 't-lm acc up k3', 'SESSION OPTIONS'), h('div', 'col',
        opt('Defender', seg([['none', 'None'], ['passive', 'Hands up'], ['active', 'Live']], st.opts.defender, v => set('defender', v), 'defender')),
        opt('Shot trajectory', sw(st.opts.trajectory, v => set('trajectory', v), 'trajectory', 'Shot trajectory')),
        opt('Live telemetry', sw(st.opts.telemetry, v => set('telemetry', v), 'telemetry', 'Live telemetry')),
        opt('Ball returns to you', sw(st.opts.autoReturn, v => set('autoReturn', v), 'autoReturn', 'Ball returns to you'))))),
    h('footer', 'btw g24', btn(ui, '', 'nav', { screen: 'heatmap' }, 'View Shot Heatmap', 'analytics', true),
      h('button', 'btn pri-b', { 'data-k': 'go', 'data-act': 'start', onclick: () => ui.on('start', { mode: 'training', drill: st.drill, opts: { ...st.opts } }) }, h('span', '', 'Start ' + drills.find(x => x.id === st.drill).name), icon('play_arrow', 'i16'))));
}

/* ---------- heatmap ---------- */
const sum = (...a) => a.reduce((o, r) => r ? { made: o.made + r.made, att: o.att + r.att } : o, { made: 0, att: 0 });
export function heatmap(ui, d) {
  const r = d.regions || {}, shots = d.shots || [];
  const paint = sum(r.paint, r.restricted);
  const rows = [['Paint & Restricted Area', paint], ['Mid-Range', sum(r.mid), true], ['Corner Threes (L / R)', sum(r.cornerL, r.cornerR)], ['Top of the Key', sum(r.top)], ['Wing Threes (L / R)', sum(r.wingL, r.wingR)], ['Deep Threes', sum(r.deep), true]].filter(x => !x[2] || x[1].att);
  const three = d.three || sum(r.cornerL, r.cornerR, r.top, r.wingL, r.wingR, r.deep);
  const pct = (v, n) => v == null ? '—' : (v * 100).toFixed(n) + '%';
  const card = (l, v, c) => h('div', 'card p24 col g4', h('span', 't-ls dim up', l), h('span', 't-h tn ' + (v === '—' ? 'dim' : c), v));
  const tp = rate(three), recs = d.recs || [];
  return scr('s-heat', head('TRAINING SESSION' + (d.name ? ' · ' + d.name.toUpperCase() : ''), 'HALF-COURT SHOT HEATMAP', h('div', '', btn(ui, '', 'back', { from: 'heatmap' }, 'Return to Court', 'arrow_back', true, { style: 'gap:4px', 'data-focus': true }))),
    h('section', 'g12 heat mid',
      h('div', 'c7 card blur p24 col g16', h('div', 'btw g16', h('span', 't-lm dim up k2', 'REGIONAL SHOOTING CHART (15 M × 14 M)'),
        h('div', 'row g16', h('span', 'row g4 t-ls good', h('span', 'dot'), 'MADE'), h('span', 'row g4 t-ls bad', s('svg', { viewBox: '0 0 10 10', width: 10, height: 10, 'aria-hidden': 'true' }, s('path', { d: 'M1.500 1.500l7 7M8.500 1.500l-7 7', stroke: 'currentColor', 'stroke-width': 1.3 })), 'MISSED'))),
        drawCourt(shots, { ...r, paint })),
      h('div', 'c5 col g16',
        h('div', 'two', card('THREE-POINT ACCURACY', pct(tp, 1), tone(tp)), card('LONGEST SHOT', d.longest == null ? '—' : d.longest.toFixed(1) + ' m', 'acc'),
          card('CURRENT STREAK', shots.length || d.streak ? pad2(d.streak || 0) : '—', 'txt'), card('AVG RELEASE QUALITY', pct(d.quality, 0), tone(d.quality))),
        h('div', 'card p24 col g8', h('span', 't-lm acc up k2', 'REGIONAL BREAKDOWN'),
          rows.map(([l, q], i) => { const v = rate(q); return h('div', 'kv' + (i === rows.length - 1 ? ' pt' : ''), h('span', 't-b txt', l), h('span', 't-mc ' + (v == null ? 'dim' : v >= .65 ? 'good' : v >= .6 ? 'txt' : v >= .4 ? 'acc' : 'bad'), v == null ? 'NO SHOTS YET' : `${Math.round(v * 100)}% (${q.made}/${q.att})`)); })),
        recs.length > 0 && h('div', 'card p24 col g8', h('span', 't-lm acc up k2', 'TRAIN NEXT'),
          recs.slice(0, 3).map((x, i, a) => h('div', 'kv' + (i === a.length - 1 ? ' pt' : ''), h('span', 't-b txt', x.text), x.drill && btn(ui, 'sm', 'start', { mode: 'training', drill: x.drill }, 'Practise')))))));
}

/* ---------- results ---------- */
export function results(ui, d) {
  const c = d.tone === 'loss' || d.tone === 'bad' ? 'bad' : d.tone === 'neutral' ? 'acc' : 'good', stats = d.stats || [];
  return scr('side s-left', h('section', 'res-panel w512 card blur p32 col g24',
    h('header', 'btw res-h g16', h('div', 'col g4', h('span', 't-lm acc up k3', d.title || 'FINAL'), h('h1', 't-d k1 ' + c, d.outcome || 'FINAL')), h('span', 't-h txt tn nw', d.score != null ? String(d.score) : '')),
    d.best && h('div', 'best col g4', h('span', 't-ls acc up k3', d.best.label || 'NEW PERSONAL BEST'), h('span', 't-b txt tn', d.best.text)),
    stats.length ? h('div', 'stats', stats.map((q, i) => h('div', 'kv' + (i === stats.length - 1 ? ' last' : ' soft'), h('span', 't-b dim', q.label), h('span', 't-mc nw ' + (q.accent ? 'acc' : 'txt'), dash(q.value))))) : h('span', 't-b dim', 'No shots were taken in this game.'),
    (d.notes || []).length > 0 && h('div', 'col g4', d.notes.map(x => h('span', 't-b dim', x))),
    h('footer', 'acts', btn(ui, 'pri-b p24', 'rematch', {}, d.rematchLabel || 'Rematch', null, false, { 'data-focus': true }), btn(ui, '', 'replay.watch', {}, 'Watch Replay', null, false, { disabled: d.canReplay === false }),
      btn(ui, '', 'changeMode', {}, 'Change Mode'), btn(ui, '', 'exit', {}, 'Return to Campus'))));
}

/* ---------- controls shared by settings, setup and training ---------- */
const opt = (label, ctl) => h('div', 'opt', h('span', 't-b txt', label), ctl);
function seg(list, val, fn, key) {
  const box = h('div', 'seg', { role: 'group' });
  for (const [id, l] of list) box.append(h('button', 'chip ls' + (id === val ? ' on' : ''), { 'data-k': `${key}-${id}`, 'data-act': 'setting:' + key, 'aria-pressed': String(id === val), onclick: e => {
    for (const x of box.children) { const on = x === e.currentTarget; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }
    fn(id);
  } }, l));
  return box;
}
function sw(val, fn, key, label) {
  const b = h('button', 'sw', { role: 'switch', 'aria-checked': String(!!val), 'aria-label': label, 'data-k': 'sw-' + key, 'data-act': 'setting:' + key, onclick: () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); fn(v); } });
  return b;
}
function range(min, max, step, val, fmt, fn, key, label) {
  const out = h('span', 't-mc acc val', fmt(val));
  const fill = () => i.style.setProperty('--f', ((i.value - min) / (max - min) * 100).toFixed(1) + '%');
  const i = h('input', '', { type: 'range', min, max, step, 'aria-label': label, 'data-k': 'rg-' + key, oninput: () => { out.textContent = fmt(+i.value); fill(); fn(+i.value); } });
  i.value = val; fill();
  return h('div', 'row g8', i, out);
}
const ASSIST = [['casual', 'Casual'], ['normal', 'Normal'], ['pro', 'Pro']];

/* ---------- settings ---------- */
// only what the player has unlocked; the current choice is always listed
const kit = (ids, cur, names) => (ids && ids.length ? ids : [cur]).map(id => [id, names[id] || id]);
export function settings(ui, d, st) {
  const v = st.v = st.v || { ...D.SETTING_DEFAULTS, ...d.values, keys: { ...D.DEFAULT_KEYS, ...((d.values || {}).keys || {}) } };
  const set = (key, value) => { v[key] = value; ui.config({ [key]: value }); ui.on('setting', { key, value }); };
  const note = h('span', 't-b dim', { role: 'status' }, st.note || 'Select a key, then press the new one. Esc cancels.');
  const label = id => D.KEYS.find(k => k[0] === id)[1];
  const clash = id => v.keys[id] && D.KEYS.some(k => k[0] !== id && v.keys[k[0]] === v.keys[id]);
  const listen = (id, b) => {
    b.classList.add('wait'); b.textContent = 'PRESS A KEY'; b.setAttribute('aria-label', 'Press a new key for ' + label(id));
    ui.capture(code => {
      st.note = null;
      if (code) {
        const old = v.keys[id], hit = D.KEYS.find(k => k[0] !== id && v.keys[k[0]] === code);
        const keys = { ...v.keys, [id]: code };
        if (hit) keys[hit[0]] = old;
        st.note = hit ? `${keyName(code)} was ${label(hit[0])}. ${label(hit[0])} moved to ${keyName(old)}.` : `${label(id)} is now ${keyName(code)}.`;
        set('keys', keys);
      }
      ui.refresh(); ui.focus('key-' + id);
    });
  };
  return scr('s-flat', head('NITA INDOOR ARENA', 'SETTINGS', back(ui, 'settings', 'Back')),
    h('section', 'g12 mid', { style: 'align-items:start' },
      h('div', 'c5 card blur p24 col g8', h('span', 't-lm acc up k3', 'GAME & DISPLAY'), h('div', 'col',
        opt('Field of view', range(60, 110, 1, v.fov, x => x + '°', x => set('fov', x), 'fov', 'Field of view')),
        opt('Mouse sensitivity', range(.1, 3, .05, v.sensitivity, x => x.toFixed(2), x => set('sensitivity', x), 'sensitivity', 'Mouse sensitivity')),
        opt('Invert vertical look', sw(v.invertY, x => set('invertY', x), 'invertY', 'Invert vertical look')),
        opt('Graphics', seg([['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], v.quality, x => set('quality', x), 'quality')),
        opt('Volume', range(0, 1, .01, v.volume, x => Math.round(x * 100) + '%', x => set('volume', x), 'volume', 'Volume')),
        opt('HUD scale', range(.8, 1.5, .05, v.hudScale, x => Math.round(x * 100) + '%', x => set('hudScale', x), 'hudScale', 'HUD scale')),
        opt('Shot meter size', range(1, 2, .1, v.meterSize, x => Math.round(x * 100) + '%', x => set('meterSize', x), 'meterSize', 'Shot meter size')),
        opt('Larger release window', sw(v.largeWindow, x => set('largeWindow', x), 'largeWindow', 'Larger release window')),
        opt('Trajectory assist', sw(v.trajectory, x => set('trajectory', x), 'trajectory', 'Trajectory assist')),
        opt('Shooting assist', seg(ASSIST, v.assist, x => set('assist', x), 'assist')),
        opt('Reduced motion', sw(v.reducedMotion, x => set('reducedMotion', x), 'reducedMotion', 'Reduced motion'))),
        h('span', 't-lm acc up k3', { style: 'margin-top:12px' }, 'KIT'), h('div', 'col',
          opt('Ball', seg(kit(d.skins, v.skin, D.SKIN_NAMES), v.skin, x => set('skin', x), 'skin')))),
      h('div', 'c7 card blur p24 col g8', h('div', 'btw g16', h('span', 't-lm acc up k3', 'CONTROLS'), h('button', 'btn sm', { 'data-k': 'keysreset', 'data-act': 'setting:keys', onclick: () => { st.note = 'Controls are back to their defaults.'; set('keys', { ...D.DEFAULT_KEYS }); ui.refresh(); } }, h('span', '', 'Reset Controls'))),
        h('div', 'binds', D.KEYS.map(([id, l]) => { const b = h('button', 'kbd t-mc' + (clash(id) ? ' clash' : ''), { 'data-k': 'key-' + id, 'data-act': 'setting:keys', 'data-bind': id, 'aria-label': `${l}: ${keyName(v.keys[id])}. Change`, onclick: () => listen(id, b) }, keyName(v.keys[id])); return h('div', 'bind', h('span', 't-b txt', l), b); })),
        note)),
    h('footer', 'btw g24', h('span', 't-b dim', 'Changes apply straight away.'), h('button', 'btn', { 'data-k': 'reset', 'data-act': 'settings.reset', onclick: () => { st.v = { ...D.SETTING_DEFAULTS, keys: { ...D.DEFAULT_KEYS } }; ui.config(st.v); ui.on('settings.reset', { values: { ...st.v } }); ui.refresh(); } }, h('span', '', 'Reset All Settings'))));
}

/* ---------- 1v1 setup ---------- */
export function setup(ui, d, st) {
  const v = st.v = st.v || { ...D.SETUP_DEFAULTS, ...d.values };
  const set = (k, x) => { v[k] = x; ui.on('setup.change', { key: k, value: x }); };
  const rivals = D.RIVALS.filter(r => d.rivals ? d.rivals.includes(r.id) : r.id !== 'legend');
  return scr('s-king', head('NITA INDOOR ARENA · HALF COURT', 'CAMPUS 1V1', back(ui, 'setup', 'Back to Menu')),
    h('section', 'g12 mid', { style: 'align-items:start' },
      h('div', 'c7 col g16', h('span', 't-lm acc up k3', 'OPPONENT'), h('div', 'two', rivals.map(r => h('button', 'pick card blur' + (r.id === v.rival ? ' on' : ''), { 'data-k': 'rv-' + r.id, 'data-act': 'setup.change', 'data-focus': r.id === v.rival, 'aria-pressed': String(r.id === v.rival), onclick: () => { set('rival', r.id); ui.refresh(); } },
        h('span', 'row g8', h('span', 'num', { style: `background:${r.n[0]};border-color:${r.n[1]};color:${r.n[2]}` }, pad2(D.RIVALS.indexOf(r) + 1)),
          h('span', 'col grow', h('span', 't-tm txt ttl', r.name), h('span', 't-ls dim', r.style)), r.stars ? h('span', 't-ls dim', stars(r.stars)) : null))))),
      h('div', 'c5 card blur p24 col g8', h('span', 't-lm acc up k3', 'MATCH RULES'), h('div', 'col',
        opt('First to', seg([[11, '11'], [21, '21']], v.target, x => set('target', x), 'target')),
        opt('Win by two', sw(v.winBy2, x => set('winBy2', x), 'winBy2', 'Win by two')),
        opt('Make it, take it', sw(v.makeItTakeIt, x => set('makeItTakeIt', x), 'makeItTakeIt', 'Make it, take it')),
        opt('Shot clock', seg([[0, 'Off'], [14, '14 s'], [24, '24 s']], v.shotClock, x => set('shotClock', x), 'shotClock')),
        opt('Physics preset', seg([['simulation', 'Simulation'], ['arcade', 'Arcade']], v.preset, x => set('preset', x), 'preset')),
        opt('Shooting assist', seg(ASSIST, v.assist, x => set('assist', x), 'assist')),
        opt('Time of day', seg(D.TIMES, v.time, x => set('time', x), 'time'))))),
    h('footer', 'btw g24', h('span', 't-b dim', 'Arcade raises your vertical leap. Gravity and the ball stay the same.'),
      h('button', 'btn pri-b', { 'data-k': 'go', 'data-act': 'start', onclick: () => ui.on('start', { mode: 'onevone', opts: { ...v } }) }, h('span', '', 'Check Ball'), icon('sports_basketball', 'i16'))));
}

/* ---------- duo challenges ---------- */
export function duo(ui, d) {
  return scr('s-king', head('NITA INDOOR ARENA · 2 PLAYERS', 'DUO CHALLENGES', back(ui, 'duo', 'Back to Menu')),
    h('section', 'cards mid', { style: 'gap:16px' }, ['rush', 'ooplab', 'twovtwo', 'trick', 'horse', 'knockout'].map((id, i) => { const m = D.DUO_MODES.find(x => x.id === id);
      return h('button', 'pick card blur', { style: 'padding:24px;gap:8px', 'data-k': 'duo-' + id, 'data-act': 'duo.select', 'data-focus': i === 0, onclick: () => ui.on('duo.select', { mode: id }) },
        h('span', 't-ls acc up k3', m.tag), h('span', 't-hm txt ttl', m.name), h('span', 't-b dim', m.desc),
        h('span', 'foot', { style: 'width:100%;margin-top:8px' }, h('span', (d.best && d.best[id] ? 't-mc acc' : 't-ls dim') + ' up', d.best && d.best[id] ? d.best[id] : 'NO RECORD YET'), icon('arrow_forward', 'i24 dim', false))); })),
    h('footer', 'btw g24', h('span', 't-b dim', 'Pick a challenge, then share the room code with a friend.'), btn(ui, 'pri-b', 'nav', { screen: 'lobby' }, 'Enter a Room Code', 'arrow_forward')));
}

/* ---------- pause ---------- */
export function pause(ui, d) {
  return scr('side s-menu', h('aside', 'w448 col g24',
    h('header', 'col g4', h('span', 't-lm sun up k3', 'PAUSED' + (d.mode ? ' · ' + d.mode : '')), h('h1', 't-d txt k1', 'TIME OUT'),
      h('p', 't-b txt', { style: 'margin-top:4px' }, d.online ? 'Your friend is still on court. The game keeps running.' : 'Catch your breath. The ball is not going anywhere.')),
    follow(h('nav', 'menu card blur col g4', { 'aria-label': 'Pause menu' },
      item(ui, 'resume', {}, 'Resume', d.score, { on: true, go: true, focus: true }),
      d.canRestart !== false && item(ui, 'restart', {}, 'Restart', null, { go: true }),
      item(ui, 'nav', { screen: 'settings' }, 'Settings', null, { go: true }),
      d.heatmap && item(ui, 'nav', { screen: 'heatmap' }, 'Shot Heatmap', null, { go: true }),
      h('div', 'rule'), item(ui, 'changeMode', {}, d.online ? 'Leave Match' : 'Change Mode', null, { lo: true, go: true }), item(ui, 'exit', {}, 'Return to Campus', null, { lo: true, go: true })))));
}

/* ---------- midnight legend ---------- */
export function legend(ui, d) {
  return scr('s-legend', h('section', 'w576', h('article', 'card blur p32 col g24', { style: 'border-color:rgb(242 162 68/.5)' },
    h('header', 'col g4', h('span', 't-lm acc up k3', d.name || '???'), h('p', 't-hm txt', '“' + (d.line || 'One game. First to eleven.') + '”')),
    h('footer', 'row g16', btn(ui, 'pri-b p24', 'legend.accept', {}, 'You\'re on.', null, false, { 'data-focus': true }), btn(ui, 'k2', 'legend.decline', {}, 'Maybe another night.')))));
}
