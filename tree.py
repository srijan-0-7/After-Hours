"""Persistent, campus-wide Tree of NITA. Only the host has moderation access."""
import argparse, asyncio, hashlib, json, os, re, sqlite3, time, unicodedata
from datetime import datetime, timezone, timedelta
from pathlib import Path
from websockets.exceptions import ConnectionClosed

IST=timezone(timedelta(hours=5,minutes=30))
BRANCHES=['CSE','ECE','EE','EIE','ME','CE','ChE','BT','PE','Physics','Chemistry','Mathematics','MBA','Faculty/Staff','Alumni','Other']
def year(now):return datetime.fromtimestamp(now,IST).year
def clean(v,n):
    if not isinstance(v,str):raise ValueError('Expected text.')
    text=' '.join(''.join(c for c in unicodedata.normalize('NFC',v) if c.isprintable() or c.isspace()).split())
    if not 1<=len(text)<=n:raise ValueError(f'Use 1–{n} characters.')
    if re.search(r'https?://|www\.|(.)\1{11}',text,re.I):raise ValueError('Remove links or repeated characters.')
    return text

class Tree:
    def __init__(self,path):
        self.db=sqlite3.connect(path,timeout=2)
        self.db.row_factory=sqlite3.Row
        self.db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY,yr INTEGER,stamp INTEGER,kind INTEGER,body TEXT,author TEXT,owner TEXT,state TEXT DEFAULT 'live');
        CREATE INDEX IF NOT EXISTS season ON notes(yr,state,id);
        CREATE TABLE IF NOT EXISTS votes(id INTEGER,actor TEXT,emoji INTEGER,PRIMARY KEY(id,actor));
        CREATE TABLE IF NOT EXISTS flags(id INTEGER,actor TEXT,reason TEXT,PRIMARY KEY(id,actor));
        """)
        # older databases: add the branch column in place
        if 'branch' not in [r[1] for r in self.db.execute('PRAGMA table_info(notes)')]:
            with self.db:self.db.execute("ALTER TABLE notes ADD COLUMN branch TEXT DEFAULT ''")
        self.peers={}
        self.rev=self.version()
    def version(self):return self.db.execute('PRAGMA data_version').fetchone()[0]
    def view(self,actor,yr,page,now):
        db=self.db
        years=[year(now)]+[r[0] for r in db.execute("SELECT DISTINCT yr FROM notes WHERE state='live' AND yr<? ORDER BY yr DESC",(year(now),))]
        if yr not in years:yr=years[0]
        count=db.execute("SELECT COUNT(*) FROM notes WHERE yr=? AND state='live'",(yr,)).fetchone()[0]
        page=max(0,min(page,(count-1)//72))
        rows=db.execute("""SELECT id,kind,body,author,branch,stamp,owner=? AS mine FROM notes WHERE yr=? AND state='live'
            ORDER BY id DESC LIMIT 72 OFFSET ?""",(actor,yr,page*72))
        notes=[dict(r,votes=[0,0,0],vote=-1) for r in rows]
        if notes:
            byid={n['id']:n for n in notes}
            for r in db.execute('SELECT id,emoji,count(*),max(actor=?) FROM votes WHERE id BETWEEN ? AND ? GROUP BY id,emoji',(actor,notes[-1]['id'],notes[0]['id'])):
                if r[0] in byid:
                    n=byid[r[0]];n['votes'][r[1]]=r[2]
                    if r[3]:n['vote']=r[1]
        return dict(notes=notes,count=count,years=years,yr=yr,page=page,wall=int(now*1000))
    def change(self,actor,d,now):
        op=d.get('op');db=self.db
        with db:
            if op=='add':
                k=d.get('kind')
                if type(k)!=int or not 0<=k<7:raise ValueError('Pick an ornament.')
                body=clean(d.get('body'),180)
                # every message says who (a name, or anonymous on purpose) and which branch
                if d.get('anon') not in (True,False):raise ValueError('Choose your name or anonymous.')
                branch=d.get('branch')
                if branch not in BRANCHES:raise ValueError('Pick your branch.')
                author='' if k==6 or d.get('anon') else clean(d.get('author'),24)
                if db.execute('SELECT 1 FROM notes WHERE owner=? AND stamp>?',(actor,now-30)).fetchone():raise ValueError('Wait 30 seconds between ornaments.')
                if db.execute('SELECT 1 FROM notes WHERE lower(body)=lower(?) AND stamp>?',(body,now-86400)).fetchone():raise ValueError('That message was already hung today.')
                return db.execute('INSERT INTO notes(yr,stamp,kind,body,author,owner,branch) VALUES(?,?,?,?,?,?,?)',(year(now),int(now),k,body,author,actor,branch)).lastrowid
            i=d.get('id')
            if type(i)!=int or not 0<i<2**63:raise ValueError('Choose an ornament.')
            row=db.execute("SELECT * FROM notes WHERE id=? AND state='live'",(i,)).fetchone()
            if not row:raise ValueError('This ornament is unavailable.')
            if op=='report':
                if row['owner']==actor:raise ValueError('Use Remove for your own message.')
                reason=clean(d.get('reason'),80)
                db.execute('INSERT OR IGNORE INTO flags VALUES(?,?,?)',(i,actor,reason))
                if db.execute('SELECT count(*) FROM flags WHERE id=?',(i,)).fetchone()[0]>=3:
                    db.execute("UPDATE notes SET state='review' WHERE id=?",(i,))
            elif op=='remove' and row['owner']==actor:
                db.execute("UPDATE notes SET state='removed',body='',author='' WHERE id=?",(i,))
            elif op=='vote' and row['yr']==year(now):
                v=d.get('vote')
                if type(v)!=int or v not in (-1,0,1,2):raise ValueError('Unknown reaction.')
                db.execute('DELETE FROM votes WHERE id=? AND actor=?',(i,actor))
                if v!=-1:db.execute('INSERT INTO votes VALUES(?,?,?)',(i,actor,v))
            else:raise ValueError('That action is unavailable.')
    def moderate(self,i,state):
        with self.db:
            self.db.execute("UPDATE notes SET state=? WHERE id=? AND state!='removed'",(state,i))
            if state=='live':self.db.execute('DELETE FROM flags WHERE id=?',(i,))
    def refresh(self):
        for event in list(self.peers.values()):event.set()
    async def session(self,ws):
        signal=asyncio.Event()
        try:
            hello=json.loads(await asyncio.wait_for(ws.recv(),8))
            if not isinstance(hello,dict) or not isinstance(hello.get('key'),str) or not re.fullmatch('[a-f0-9]{48}',hello['key']):return
            actor=hashlib.sha256(hello['key'].encode()).hexdigest()
            self.peers[ws]=signal
            yr=page=0;last=0
            async def writer():
                while True:
                    await signal.wait();signal.clear()
                    await ws.send(json.dumps(self.view(actor,yr,page,time.time()),ensure_ascii=False))
            task=asyncio.create_task(writer());signal.set()
            try:
                async for raw in ws:
                    try:
                        d=json.loads(raw)
                        if not isinstance(d,dict):continue
                        now=time.time()
                        if now-last<.24:raise ValueError('Slow down a moment.')
                        last=now
                        if d.get('op')=='view':
                            yr=int(d['yr']);page=int(d['page']);signal.set();continue
                        new=self.change(actor,d,now)
                        if new:yr=page=0
                        await ws.send(json.dumps(dict(ok=d['op'],new=new)))
                        self.refresh()
                    except (ValueError,TypeError,OverflowError,KeyError,RecursionError,sqlite3.Error) as exc:
                        await ws.send(json.dumps(dict(error=str(exc) if type(exc)==ValueError else 'Could not save. Please retry.')))
            finally:
                task.cancel();await asyncio.gather(task,return_exceptions=True)
        except (ConnectionClosed,ValueError,TimeoutError,TypeError,RecursionError):pass
        finally:self.peers.pop(ws,None)

def database():return Tree(os.environ.get('NITA_TREE_DB',str(Path(__file__).with_name('tree.sqlite3'))))
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=['reports','hide','restore'])
    parser.add_argument('id',nargs='?',type=int)
    a=parser.parse_args();tree=database()
    if a.action=='reports':
        for r in tree.db.execute("SELECT n.id,n.state,n.body,group_concat(f.reason) FROM notes n JOIN flags f USING(id) WHERE state!='removed' GROUP BY n.id"):
            print(json.dumps(list(r)))
    elif a.id:tree.moderate(a.id,'hidden' if a.action=='hide' else 'live')
    else:parser.error('Specify the ornament ID.')
