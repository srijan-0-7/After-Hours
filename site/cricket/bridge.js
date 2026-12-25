// The only door between the campus page and the cricket module. Everything behind it is created on open() and gone after close().
let game = null, root = null, opening = null, token = 0;
const css = 'position:fixed;inset:0;z-index:2147480000;background:#150c06;overflow:hidden;opacity:0;transition:opacity .28s ease;touch-action:none;user-select:none';
const api = window.CampusCricket = {
  active: false, get game() { return game; },
  async open(o = {}) {
    if (api.active) return opening; api.active = true; const me = ++token;
    root = document.createElement('div'); root.id = 'nita-cricket'; root.style.cssText = css; document.body.append(root);
    opening = (async () => {
      const { Game } = await import('./game.js'); if (me !== token) return;
      const g = new Game(root, { ...o, onExit: () => api.close() });
      try { await g.init(); } catch (e) { g.dispose(); throw e; }
      if (me !== token) { g.dispose(); return; } game = g; root.style.opacity = '1';
    })();
    api._done = o.onClose;
    try { await opening; } catch (e) { api._done = null; api.close(); throw e; } finally { opening = null; }
  },
  close() {
    if (!api.active) return; token++; const g = game, r = root, done = api._done; game = null; root = null; api._done = null;
    try { g?.dispose(); } catch (e) { console.error(e); } r?.remove(); api.active = false; done?.();
  },
};
