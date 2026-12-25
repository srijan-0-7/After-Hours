// Small DOM helpers, icons and formatters shared by the screens and the HUD.
const NS = 'http://www.w3.org/2000/svg';

/** h('div', 'cls cls', {attrs}, ...children). Strings always become text nodes, so user text can never be parsed as markup. */
export function h(tag, cls, ...rest) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (tag === 'button') n.type = 'button';
  for (const c of rest) add(n, c);
  return n;
}
function add(n, c) {
  if (c == null || c === false) return;
  if (Array.isArray(c)) { for (const x of c) add(n, x); return; }
  if (c instanceof Node) { n.append(c); return; }
  if (typeof c === 'object') {
    for (const k in c) {
      const v = c[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'value') n.value = v;
      else if (k === 'style') n.style.cssText = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    return;
  }
  n.append(String(c));
}
export function s(tag, attrs, ...kids) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  for (const c of kids) if (c != null) n.append(c);
  return n;
}

const P = {
  arrow_forward: 'M647-440H160v-80h487L423-744l57-56 320 320-320 320-57-56 224-224Z',
  arrow_back: 'm313-440 224 224-57 56-320-320 320-320 57 56-224 224h487v80H313Z',
  lock: 'M240-80q-33 0-56.500-23.500T160-160v-400q0-33 23.500-56.500T240-640h40v-80q0-83 58.500-141.500T480-920q83 0 141.500 58.500T680-720v80h40q33 0 56.500 23.500T800-560v400q0 33-23.500 56.500T720-80H240Zm0-80h480v-400H240v400Zm240-120q33 0 56.500-23.500T560-360q0-33-23.500-56.500T480-440q-33 0-56.500 23.500T400-360q0 33 23.500 56.500T480-280ZM360-640h240v-80q0-50-35-85t-85-35q-50 0-85 35t-35 85v80Z',
  content_copy: 'M360-240q-33 0-56.500-23.500T280-320v-480q0-33 23.500-56.500T360-880h360q33 0 56.500 23.500T800-800v480q0 33-23.500 56.500T720-240H360Zm0-80h360v-480H360v480ZM200-80q-33 0-56.500-23.500T120-160v-560h80v560h440v80H200Z',
  play_arrow: 'M320-200v-560l440 280-440 280Zm80-146 210-134-210-134v268Z',
  replay: 'M480-80q-75 0-140.500-28.500t-114-77q-48.500-48.500-77-114T120-440h80q0 117 81.500 198.500T480-160q117 0 198.500-81.500T760-440q0-117-81.500-198.500T480-720h-6l62 62-56 58-160-160 160-160 56 58-62 62h6q75 0 140.500 28.500t114 77q48.500 48.500 77 114T840-440q0 75-28.500 140.500t-77 114q-48.500 48.500-114 77T480-80Z',
  skip_next: 'M660-240v-480h80v480h-80Zm-440 0v-480l360 240-360 240Zm80-150 136-90-136-90v180Z',
  analytics: 'M280-280h80v-200h-80v200Zm320 0h80v-400h-80v400Zm-160 0h80v-120h-80v120Zm0-200h80v-80h-80v80ZM200-120q-33 0-56.500-23.500T120-200v-560q0-33 23.500-56.500T200-840h560q33 0 56.500 23.500T840-760v560q0 33-23.500 56.500T760-120H200Zm0-80h560v-560H200v560Z',
};
/** Inline SVG icon, 1em square. `bold` thickens the strokes the way the symbol font does at weight 600. */
export function icon(name, cls = '', bold = true) {
  const g = s('svg', { viewBox: '0 -960 960 960', width: '1em', height: '1em', 'aria-hidden': 'true', class: 'ic ' + cls });
  if (name === 'sports_basketball') {
    g.append(s('path', { d: 'M480-840a360 360 0 1 0 0 720a360 360 0 1 0 0-720ZM480-840V-120M120-480H840M225-735Q320-630 320-480T225-225M735-735Q640-630 640-480T735-225', fill: 'none', stroke: 'currentColor', 'stroke-width': bold ? 100 : 80 }));
  } else {
    const p = s('path', { d: P[name], fill: 'currentColor', 'fill-rule': 'evenodd' });
    if (bold) { p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '26'); }
    g.append(p);
  }
  return g;
}

export const pad2 = n => (n < 10 ? '0' : '') + n;
/** 24.6 -> "00:24.6", or "00:38" without tenths */
export function clock(sec, tenths = true) {
  const v = Math.max(0, tenths ? Math.floor(sec * 10 + 1e-6) : Math.ceil(sec - 1e-6) * 10);
  const m = Math.floor(v / 600), r = v % 600;
  return pad2(m) + ':' + pad2(Math.floor(r / 10)) + (tenths ? '.' + (r % 10) : '');
}
export const initials = name => String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => [...w][0] || '').join('').toUpperCase();

const NAMES = { Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Mouse3: 'MOUSE 4', Mouse4: 'MOUSE 5', ShiftLeft: 'SHIFT', ShiftRight: 'R SHIFT', ControlLeft: 'CTRL', ControlRight: 'R CTRL', AltLeft: 'ALT', AltRight: 'R ALT', Space: 'SPACE', ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\' };
export const keyName = c => !c ? 'UNBOUND' : NAMES[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'NUM ').toUpperCase();
