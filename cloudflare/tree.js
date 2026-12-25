// The Tree of NITA, kept in the object's own database. Same rules as tree.py; three reports take a message down until somebody looks at it.
import { createHash } from 'node:crypto';
import { LINK, tidy } from './text.js';
const BRANCHES = ['CSE', 'ECE', 'EE', 'EIE', 'ME', 'CE', 'ChE', 'BT', 'PE', 'Physics', 'Chemistry', 'Mathematics', 'MBA', 'Faculty/Staff', 'Alumni', 'Other'], PAGE = 72;
class Refused extends Error {}
const no = (s) => { throw new Refused(s); }, year = (ms) => new Date(ms + 19800e3).getUTCFullYear();
const clean = (v, n) => { if (typeof v !== 'string') no('Expected text.'); const t = tidy(v.normalize('NFC')); if (!t || [...t].length > n) no(`Use 1–${n} characters.`); if (LINK.test(t)) no('Remove links or repeated characters.'); return t; };
export class Tree {
  constructor(storage) {
    this.storage = storage; this.sql = storage.sql; this.peers = new Map();
    this.sql.exec(`CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY,yr INTEGER,stamp INTEGER,kind INTEGER,body TEXT,author TEXT,owner TEXT,state TEXT DEFAULT 'live',branch TEXT DEFAULT '');
      CREATE INDEX IF NOT EXISTS season ON notes(yr,state,id); CREATE INDEX IF NOT EXISTS recent ON notes(stamp);
      CREATE TABLE IF NOT EXISTS votes(id INTEGER,actor TEXT,emoji INTEGER,PRIMARY KEY(id,actor)); CREATE TABLE IF NOT EXISTS flags(id INTEGER,actor TEXT,reason TEXT,PRIMARY KEY(id,actor));`);
  }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  view(actor, yr, page, now) {
    const years = [year(now), ...this.all("SELECT DISTINCT yr FROM notes WHERE state='live' AND yr<? ORDER BY yr DESC", year(now)).map((r) => r.yr)]; if (!years.includes(yr)) yr = years[0];
    const count = this.all("SELECT COUNT(*) AS n FROM notes WHERE yr=? AND state='live'", yr)[0].n; page = Math.max(0, Math.min(page, Math.floor((count - 1) / PAGE)));
    const notes = this.all("SELECT id,kind,body,author,branch,stamp,owner=? AS mine FROM notes WHERE yr=? AND state='live' ORDER BY id DESC LIMIT ? OFFSET ?", actor, yr, PAGE, page * PAGE).map((r) => ({ ...r, votes: [0, 0, 0], vote: -1 }));
    if (notes.length) { const by = new Map(notes.map((n) => [n.id, n])); for (const r of this.all('SELECT id,emoji,count(*) AS n,max(actor=?) AS mine FROM votes WHERE id BETWEEN ? AND ? GROUP BY id,emoji', actor, notes.at(-1).id, notes[0].id)) { const n = by.get(r.id); if (n) { n.votes[r.emoji] = r.n; if (r.mine) n.vote = r.emoji; } } }
    return { notes, count, years, yr, page, wall: now };
  }
  change(actor, d, now) {
    const s = Math.floor(now / 1000);
    if (d.op === 'add') {
      const k = d.kind; if (!Number.isInteger(k) || k < 0 || k >= 7) no('Pick an ornament.'); const body = clean(d.body, 180); if (typeof d.anon !== 'boolean') no('Choose your name or anonymous.'); if (!BRANCHES.includes(d.branch)) no('Pick your branch.');
      const author = k === 6 || d.anon ? '' : clean(d.author, 24);
      if (this.all('SELECT 1 FROM notes WHERE stamp>? AND owner=? LIMIT 1', s - 30, actor).length) no('Wait 30 seconds between ornaments.'); if (this.all('SELECT 1 FROM notes WHERE stamp>? AND lower(body)=lower(?) LIMIT 1', s - 86400, body).length) no('That message was already hung today.');
      return this.all('INSERT INTO notes(yr,stamp,kind,body,author,owner,branch) VALUES(?,?,?,?,?,?,?) RETURNING id', year(now), s, k, body, author, actor, d.branch)[0].id;
    }
    const i = d.id; if (!Number.isSafeInteger(i) || i <= 0) no('Choose an ornament.'); const row = this.all("SELECT * FROM notes WHERE id=? AND state='live'", i)[0]; if (!row) no('This ornament is unavailable.');
    if (d.op === 'report') { if (row.owner === actor) no('Use Remove for your own message.'); this.sql.exec('INSERT OR IGNORE INTO flags VALUES(?,?,?)', i, actor, clean(d.reason, 80)); if (this.all('SELECT count(*) AS n FROM flags WHERE id=?', i)[0].n >= 3) this.sql.exec("UPDATE notes SET state='review' WHERE id=?", i); }
    else if (d.op === 'remove' && row.owner === actor) this.sql.exec("UPDATE notes SET state='removed',body='',author='' WHERE id=?", i);
    else if (d.op === 'vote' && row.yr === year(now)) { const v = d.vote; if (![-1, 0, 1, 2].includes(v)) no('Unknown reaction.'); this.sql.exec('DELETE FROM votes WHERE id=? AND actor=?', i, actor); if (v !== -1) this.sql.exec('INSERT INTO votes VALUES(?,?,?)', i, actor, v); }
    else no('That action is unavailable.');
    return null;
  }
  put(ws, d) { try { ws.send(JSON.stringify(d)); } catch { /* it is closing */ } }
  show(ws, p) { if (p.due) return; p.due = setTimeout(() => { p.due = 0; if (this.peers.has(ws)) try { this.put(ws, this.view(p.actor, p.yr, p.page, Date.now())); } catch (e) { console.error(e.message); } }, 0); }
  open(ws) { ws.late = setTimeout(() => ws.close(1008, 'No hello'), 8000); }
  close(ws) { clearTimeout(ws.late); const p = this.peers.get(ws); if (p) clearTimeout(p.due); this.peers.delete(ws); }
  message(ws, raw) {
    let d = null; try { d = JSON.parse(raw); } catch { /* checked below */ } let p = this.peers.get(ws);
    if (!p) { clearTimeout(ws.late); if (typeof d?.key !== 'string' || !/^[a-f0-9]{48}$/.test(d.key)) return ws.close(1008, 'Key'); p = { actor: createHash('sha256').update(d.key).digest('hex'), yr: 0, page: 0, last: 0, due: 0 }; this.peers.set(ws, p); return this.show(ws, p); }
    try {
      if (!d || typeof d !== 'object' || Array.isArray(d)) return; const now = Date.now(); if (now - p.last < 240) no('Slow down a moment.'); p.last = now;
      if (d.op === 'view') { const yr = Math.trunc(+d.yr), page = Math.trunc(+d.page); if (!Number.isSafeInteger(yr) || !Number.isSafeInteger(page)) throw Error('view'); p.yr = yr; p.page = page; return this.show(ws, p); }
      const made = this.storage.transactionSync(() => this.change(p.actor, d, now)); if (made) p.yr = p.page = 0; this.put(ws, { ok: d.op, new: made }); for (const [w, q] of this.peers) this.show(w, q);
    } catch (e) { this.put(ws, { error: e instanceof Refused ? e.message : 'Could not save. Please retry.' }); }
  }
}
