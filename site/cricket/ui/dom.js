import { loadStyle } from '../../look/stylesheet.js';
// Small DOM helpers and the shared stylesheet. Strings always become text nodes, so names can never be parsed as markup.
const NS = 'http://www.w3.org/2000/svg';

/** el('div', 'cls', {attrs}, ...children) */
export function el(tag, cls, ...rest) {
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
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'style') n.style.cssText = v; else n.setAttribute(k, v === true ? '' : v);
    }
    return;
  }
  n.append(String(c));
}
export function svg(tag, attrs, ...kids) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  for (const c of kids) if (c != null) n.append(c);
  return n;
}

// 24-unit outline icons
const P = {
  play: 'M8 5v14l11-7z', pause: 'M7 5v14M17 5v14', back: 'M20 12H5m6-7-7 7 7 7', next: 'M4 12h15m-6-7 7 7-7 7', close: 'M5 5l14 14M19 5L5 19', check: 'M4 12l6 6L20 6',
  replay: 'M4 12a8 8 0 1 0 3-6.200M7 2v4h4', lock: 'M6 11h12v9H6zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', chart: 'M5 20V10m7 10V4m7 16v-7',
  bat: 'M14 10l5-5M20 4l-1 1M14.500 8.500l1 1L7 20H4v-3z', ball: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M9.500 3.500q3 8.500 0 17M14.500 3.500q-3 8.500 0 17', stumps: 'M7 6v15M12 6v15M17 6v15M6.500 4h5M12.500 4h5',
};
export function icon(name, cls = '') {
  return svg('svg', { viewBox: '0 0 24 24', width: '1em', height: '1em', 'aria-hidden': 'true', class: 'rc-ic ' + cls },
    svg('path', { d: P[name] || '', fill: name === 'play' ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'square' }));
}

// Writers that touch the DOM only when the value differs from the last one written.
export const text = (n, v) => { v = v == null ? '' : String(v); if (n._t !== v) { n._t = v; n.textContent = v; } };
export const show = (n, on) => { on = !!on; if (n._v !== on) { n._v = on; n.hidden = !on; } };
export const cls = (n, v) => { if (n._c !== v) { n._c = v; n.className = v; } };

let link = null, users = 0;
const FACES = ['600 13px "rc-ui"', '400 14px "rc-ui"', '700 24px "rc-mono"', '600 15px "rc-mono"', '700 20px "rc-pix"'];
/** Loads cricket.css once and counts its users. Call the returned release() when done; release.ready resolves with fonts in place. */
export function useCss() {
  if (!users++) {
    link = el('link', '', { rel: 'stylesheet', href: new URL('./cricket.css', import.meta.url).href });
    const n = link;
    n.ready = loadStyle(n).then(() => Promise.all(FACES.map(f => document.fonts.load(f).catch(() => 0))));

  }
  let held = true;
  const release = () => { if (held) { held = false; if (!--users) { link.remove(); link = null; } } };
  release.ready = link.ready;
  return release;
}
