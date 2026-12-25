"""Campus cricket records. Rows come only from matches the server simulated itself, never from a client.

SQLite, created on demand beside server.py (NITA_CRICKET_DB overrides the path). Private data: leave it out of any copy you share.
"""
import json
import hoops_records
from hoops_records import WINDOWS


class Records(hoops_records.Records):   # higher is better on every board
    BOARDS = ('longest_six', 'derby', 'most_runs', 'survival', 'target', 'fastest_ball', 'chase', 'strike_rate', 'midnight', 'partnership')
    ENV, FILE = 'NITA_CRICKET_DB', 'cricket.sqlite3'


store = None


def get():
    global store
    if store is None:
        store = Records()
    return store


def body(window):
    return json.dumps(get().top(window), ensure_ascii=False, separators=(',', ':')).encode()
