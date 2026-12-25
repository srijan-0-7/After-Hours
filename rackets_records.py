"""Table tennis and badminton records. Rows come only from matches the server simulated itself, never from a client.

SQLite, created on demand beside server.py (NITA_RACKETS_DB overrides the path). Private data: leave it out of any copy you share.
"""
import json
import hoops_records
from hoops_records import WINDOWS


class Records(hoops_records.Records):   # higher is better on every board
    BOARDS = ('tt_rally', 'tt_speed', 'tt_spin', 'tt_run', 'bad_rally', 'bad_speed', 'bad_run', 'bad_duo')
    ENV, FILE = 'NITA_RACKETS_DB', 'rackets.sqlite3'


store = None


def get():
    global store
    if store is None:
        store = Records()
    return store


def body(window):
    return json.dumps(get().top(window), ensure_ascii=False, separators=(',', ':')).encode()
