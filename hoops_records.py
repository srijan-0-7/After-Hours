"""Campus basketball records. Rows come only from the authoritative game host (see hoops_host.py), never from a client.

SQLite, created on demand beside server.py (NITA_HOOPS_DB overrides the path). Private data: leave it out of any copy you share.
"""
import json, math, os, sqlite3, time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from campus import clean_name

IST = timezone(timedelta(hours=5, minutes=30))
BOARDS = ('shootout', 'longest', 'streak', 'rush', 'trick', 'rivalry')   # higher is better on every board
WINDOWS = ('all', 'day', 'week')
TOP = 20


def text(v, n):
    if not isinstance(v, str):
        return ''
    return ' '.join(''.join(c for c in v if c.isprintable() or c.isspace()).split())[:n]


def since(window, now):
    """Start of the current day or ISO week in India, as a unix time."""
    d = datetime.fromtimestamp(now, IST).replace(hour=0, minute=0, second=0, microsecond=0)
    if window == 'week':
        d -= timedelta(days=d.weekday())
    return 0 if window == 'all' else int(d.timestamp())


class Records:
    BOARDS, ENV, FILE = BOARDS, 'NITA_HOOPS_DB', 'hoops.sqlite3'

    def __init__(self, path=None):
        self.db = sqlite3.connect(path or os.environ.get(self.ENV, str(Path(__file__).with_name(self.FILE))), timeout=1)
        self.db.executescript("""
        PRAGMA journal_mode=WAL;
        PRAGMA synchronous=NORMAL;
        CREATE TABLE IF NOT EXISTS records(id INTEGER PRIMARY KEY,board TEXT NOT NULL,name TEXT NOT NULL COLLATE NOCASE,partner TEXT NOT NULL,
            value REAL NOT NULL,unit TEXT NOT NULL,detail TEXT NOT NULL,at INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS board_at ON records(board,at);
        CREATE INDEX IF NOT EXISTS mine ON records(board,name,at);
        """)

    def add(self, rec, now=None):
        """Store one result. Returns False when it is malformed or no better than that player's best of the same day."""
        now = time.time() if now is None else now
        if not isinstance(rec, dict) or rec.get('board') not in self.BOARDS:
            return False
        value, at, name = rec.get('value'), rec.get('at'), clean_name(rec.get('name'))
        if type(value) not in (int, float) or not math.isfinite(value) or not 0 < value <= 1e6 or not name:
            return False
        at = at / 1000 if type(at) in (int, float) and at > 1e11 else at          # the host may send milliseconds
        if type(at) not in (int, float) or not now - 86400 < at <= now + 5:
            at = now
        value, day = round(value, 3), since('day', at)
        with self.db:
            if self.db.execute('SELECT 1 FROM records WHERE board=? AND name=? AND at>=? AND at<? AND value>=?',
                               (rec['board'], name, day, day + 86400, value)).fetchone():
                return False
            self.db.execute('INSERT INTO records(board,name,partner,value,unit,detail,at) VALUES(?,?,?,?,?,?,?)',
                            (rec['board'], name, clean_name(rec.get('partner')), value, text(rec.get('unit'), 12), text(rec.get('detail'), 80), int(at)))
        return True

    def top(self, window='all', now=None):
        now = time.time() if now is None else now
        out = {b: [] for b in self.BOARDS}
        for board, *row in self.db.execute("""
            WITH best AS (SELECT *,ROW_NUMBER() OVER(PARTITION BY board,name ORDER BY value DESC,at,id) AS n FROM records WHERE at>=?),
                 place AS (SELECT *,ROW_NUMBER() OVER(PARTITION BY board ORDER BY value DESC,at,id) AS p FROM best WHERE n=1)
            SELECT board,name,partner,value,unit,detail,at FROM place WHERE p<=? ORDER BY board,p""", (since(window, now), TOP)):
            if board in out:
                out[board].append(dict(zip(('name', 'partner', 'value', 'unit', 'detail', 'at'), row)))
        return dict(window=window, now=int(now), boards=out)


store = None


def get():
    global store
    if store is None:
        store = Records()
    return store


def body(window):
    return json.dumps(get().top(window), ensure_ascii=False, separators=(',', ':')).encode()
