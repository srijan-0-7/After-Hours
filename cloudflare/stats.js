// Who is playing and for how long. Only the admin page can read it. Kept: a random number made by the browser, the name and branch the player chose, and times. No addresses, no messages.
import { DAY_MS, dayOf } from './text.js';
const GAMES = new Set(['title', 'away', 'campus', 'hoops', 'cricket', 'legend', 'tt', 'bad', 'pens', 'gym', 'survival', 'creative', 'duel', 'arcade']), REST = new Set(['title', 'away']);
const NEW_VISIT = 30 * 60e3, FRESH = 60e3;
export class Stats {
  constructor(storage) {
    this.storage = storage; this.sql = storage.sql; this.live = new Map(); this.sums = null; this.sumsAt = 0;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS people(id TEXT PRIMARY KEY,name TEXT,branch TEXT,first INTEGER,last INTEGER,secs INTEGER DEFAULT 0,visits INTEGER DEFAULT 0) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS played(day INTEGER,id TEXT,secs INTEGER,PRIMARY KEY(day,id)) WITHOUT ROWID; CREATE TABLE IF NOT EXISTS games(day INTEGER,game TEXT,secs INTEGER,PRIMARY KEY(day,game)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS peaks(day INTEGER PRIMARY KEY,n INTEGER); CREATE TABLE IF NOT EXISTS bots(day INTEGER,name TEXT,games INTEGER,last INTEGER,PRIMARY KEY(day,name)) WITHOUT ROWID;`);
  }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  /** One report from a browser: `s` seconds of `at`. More time than has really passed is never counted. */
  here(ws, name, d) {
    const now = Date.now(); if (typeof d.id !== 'string' || !/^[0-9a-f]{24}$/.test(d.id) || !GAMES.has(d.at)) return; let p = this.live.get(ws); const first = !p;
    if (first) this.live.set(ws, p = { id: d.id, came: now, last: now, at: '', since: now, secs: 0, wrote: 0 }); else if (p.id !== d.id) return;
    const s = !first && !REST.has(d.at) && Number.isInteger(d.s) ? Math.max(0, Math.min(d.s, Math.floor((now - p.last) / 1000) + 5, 300)) : 0; if (s) p.last = now;
    // vs: the student of the campus (a bot, look/roster.js) this browser is playing against. Bots are counted by themselves and never as players.
    const vs = !REST.has(d.at) && typeof d.vs === 'string' && /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(d.vs) && d.vs.length <= 16 ? d.vs : '', match = vs && (vs !== p.vs || d.at !== p.at) && now - (p.met || 0) > 5000; p.vs = vs; if (match) p.met = now;
    if (p.at !== d.at) { p.at = d.at; p.since = now; } p.name = /^Guest [0-9a-f]{4}$/.test(name) ? '' : name; p.branch = String(d.branch || '').replace(/[^A-Za-z]/g, '').slice(0, 10); p.secs += s;
    if (!first && !s && !match && now - p.wrote < 20000) return; p.wrote = now; const day = dayOf(now);
    this.storage.transactionSync(() => {
      const old = this.all('SELECT last FROM people WHERE id=?', p.id)[0], visit = first && (!old || now - old.last > NEW_VISIT) ? 1 : 0;
      this.sql.exec('INSERT INTO people VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=CASE WHEN excluded.name=\'\' THEN name ELSE excluded.name END,branch=CASE WHEN excluded.branch=\'\' THEN branch ELSE excluded.branch END,last=excluded.last,secs=secs+excluded.secs,visits=visits+excluded.visits', p.id, p.name, p.branch, now, now, s, visit);
      this.sql.exec('INSERT INTO played VALUES(?,?,?) ON CONFLICT(day,id) DO UPDATE SET secs=secs+excluded.secs', day, p.id, s); if (s) this.sql.exec('INSERT INTO games VALUES(?,?,?) ON CONFLICT(day,game) DO UPDATE SET secs=secs+excluded.secs', day, d.at, s);
      if (match && this.all('SELECT count(*) AS n FROM bots WHERE day=?', day)[0].n < 1000) this.sql.exec('INSERT INTO bots VALUES(?,?,1,?) ON CONFLICT(day,name) DO UPDATE SET games=games+1,last=excluded.last', day, vs, now);
      if (first) this.sql.exec('INSERT INTO peaks VALUES(?,?) ON CONFLICT(day) DO UPDATE SET n=max(n,excluded.n)', day, this.count());
    });
  }
  gone(ws) { const p = this.live.get(ws); if (!p) return; this.live.delete(ws); try { this.sql.exec('UPDATE people SET last=? WHERE id=?', Date.now(), p.id); } catch (e) { console.error(e.message); } }
  count() { return new Set([...this.live.values()].map((p) => p.id)).size; }
  /** Everything the admin page shows. The sums are worked out at most once a minute, however many admins are looking. */
  report() {
    const now = Date.now(), day = dayOf(now);
    if (!this.sums || now - this.sumsAt > FRESH) {
      this.sumsAt = now; const t = this.all('SELECT count(*) AS seen,coalesce(sum(secs>0),0) AS players,coalesce(sum(secs),0) AS secs,coalesce(sum(visits),0) AS visits,min(first) AS since FROM people')[0];
      this.sums = { total: t, days: this.all('SELECT p.day,count(*) AS seen,sum(p.secs>0) AS players,sum(p.secs) AS secs,coalesce((SELECT n FROM peaks k WHERE k.day=p.day),0) AS peak FROM played p WHERE p.day>? GROUP BY p.day ORDER BY p.day DESC', day - 30).map((r) => ({ ...r, day: r.day * DAY_MS })),
        games: this.all('SELECT game,sum(secs) AS secs FROM games WHERE day>? GROUP BY game ORDER BY secs DESC', day - 30), people: this.all('SELECT name,branch,first,last,secs,visits FROM people WHERE secs>0 ORDER BY secs DESC LIMIT 300'),
        bots: this.all('SELECT name,sum(games) AS games,sum(CASE WHEN day=? THEN games ELSE 0 END) AS today,max(last) AS last FROM bots GROUP BY name ORDER BY games DESC LIMIT 1000', day) };
    }
    const seen = new Map(); for (const p of this.live.values()) { const q = seen.get(p.id); if (!q || q.at === 'away') seen.set(p.id, p); }
    return { now, updated: this.sumsAt, live: [...seen.values()].sort((a, b) => a.came - b.came).map(({ name, branch, at, came, since, secs, vs }) => ({ name, branch, at, came, since, secs, vs })), ...this.sums };
  }
}
