// Records of the four online games. Rows come only from matches this server ran itself. Same rules as hoops_records.py.
import { cleanName, tidy } from './text.js';
export const WINDOWS = ['all', 'day', 'week'];
const TOP = 20, IST = 19800, DAY = 86400, FIELDS = ['name', 'partner', 'value', 'unit', 'detail', 'at'];
const BOARDS = { basketball: ['shootout', 'longest', 'streak', 'rush', 'trick', 'rivalry'], cricket: ['longest_six', 'derby', 'most_runs', 'survival', 'target', 'fastest_ball', 'chase', 'strike_rate', 'midnight', 'partnership'], rackets: ['tt_rally', 'tt_speed', 'tt_spin', 'tt_run', 'bad_rally', 'bad_speed', 'bad_run', 'bad_duo'] };
const text = (v, n) => (typeof v === 'string' ? tidy(v, n) : '');
/** Start of the day or of the week (Monday) in India, in seconds. */
export const since = (w, now) => { if (w === 'all') return 0; const d = Math.floor((now + IST) / DAY); return (w === 'week' ? d - (d + 3) % 7 : d) * DAY - IST; };
export class Records {
  constructor(storage) { this.sql = storage.sql; this.sql.exec(`CREATE TABLE IF NOT EXISTS records(id INTEGER PRIMARY KEY,game TEXT NOT NULL,board TEXT NOT NULL,name TEXT NOT NULL COLLATE NOCASE,partner TEXT NOT NULL,value REAL NOT NULL,unit TEXT NOT NULL,detail TEXT NOT NULL,at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS mine ON records(game,board,name,at);`); }
  add(game, rec, now = Date.now() / 1000) {
    if (!rec || !BOARDS[game].includes(rec.board)) return false; let { value, at } = rec; const name = cleanName(rec.name); if (typeof value !== 'number' || !(value > 0 && value <= 1e6) || !name) return false;
    if (typeof at === 'number' && at > 1e11) at /= 1000; if (typeof at !== 'number' || !(at > now - DAY && at <= now + 5)) at = now; value = Math.round(value * 1000) / 1000; const day = since('day', at);
    if (this.sql.exec('SELECT 1 FROM records WHERE game=? AND board=? AND name=? AND at>=? AND at<? AND value>=? LIMIT 1', game, rec.board, name, day, day + DAY, value).toArray().length) return false;
    this.sql.exec('INSERT INTO records(game,board,name,partner,value,unit,detail,at) VALUES(?,?,?,?,?,?,?,?)', game, rec.board, name, cleanName(rec.partner), value, text(rec.unit, 12), text(rec.detail, 80), Math.floor(at)); return true;
  }
  top(game, window, now = Date.now() / 1000) {
    const boards = Object.fromEntries(BOARDS[game].map((b) => [b, []]));
    for (const r of this.sql.exec(`WITH best AS (SELECT *,ROW_NUMBER() OVER(PARTITION BY board,name ORDER BY value DESC,at,id) AS n FROM records WHERE game=? AND at>=?),
      place AS (SELECT *,ROW_NUMBER() OVER(PARTITION BY board ORDER BY value DESC,at,id) AS p FROM best WHERE n=1) SELECT board,name,partner,value,unit,detail,at FROM place WHERE p<=? ORDER BY board,p`, game, since(window, now), TOP)) boards[r.board]?.push(Object.fromEntries(FIELDS.map((k) => [k, r[k]])));
    return { window, now: Math.floor(now), boards };
  }
}
