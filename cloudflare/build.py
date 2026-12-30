"""Copies the game's public files to cloudflare/public, as server.py would send them. Tests, notes and private data are never copied."""
import gzip, os, shutil, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent)); sys.dont_write_bytecode = True
import re, server
PLAIN = re.compile(r'index\.html|duel\.js|three\.js|world\.json|map\.jpg|tiles/t_[0-7]_[0-7]\.txt')
OUT = HERE / 'public'
shutil.rmtree(OUT, ignore_errors=True)
count = size = 0
for f in sorted(p for p in server.ROOT.rglob('*') if p.is_file()):
    name = f.relative_to(server.ROOT).as_posix()
    if not PLAIN.fullmatch(name) and not server.HOOPS_FILE.fullmatch(name): continue
    raw = server.asset_bytes(name, 0, False)
    if name == 'look/venues.bin': raw = gzip.compress(raw, 9, mtime=0)          # Cloudflare does not shrink .bin files; look/venues.js unpacks it
    to = OUT / name; to.parent.mkdir(parents=True, exist_ok=True); to.write_bytes(raw); count += 1; size += len(raw)
# The arcade machine plays Dusk Duel. A copy that has its own arcade PC (see docs/ARCADE.md) shows that PC's cabinets instead: the game files stay
# there and only pictures and sound are sent. LINK.txt or NITA_ARCADE_LINK has its address.
ARCADE = HERE.parent / 'arcade-runtime'
cabinets = bool(os.environ.get('NITA_ARCADE_LINK')) or (ARCADE / 'roms').is_dir()
(HERE / 'arcade.js').write_text(f"export const ARCADE = {str(cabinets).lower()};\n", encoding='utf-8', newline='\n')
if cabinets:
    link = os.environ.get('NITA_ARCADE_LINK') or ((HERE.parent / 'LINK.txt').read_text().strip() if (HERE.parent / 'LINK.txt').is_file() else '')
    if link != 'tunnel' and not re.fullmatch(r'https?://[a-z0-9.:-]+', link): link = 'https://arcade.invalid'   # 'tunnel': the Worker passes /naomi on
    (OUT / 'duel.js').write_bytes(b'window.streamCabinets=window.hasMvc=window.hasSlug=window.hasPacman=true;' + (ARCADE / 'cabinet.js').read_bytes())
    (OUT / 'arcade.html').write_bytes((ARCADE / 'quick.html').read_bytes())
    (OUT / 'kp').mkdir(exist_ok=True)
    (OUT / 'kp' / 'versus.html').write_bytes((ARCADE / 'versus.html').read_bytes().replace(b'<script>', b'<script>window.packed=true;' + (b'' if link == 'tunnel' else b"window.arcadeHome='" + link.replace('http', 'ws', 1).encode() + b"';"), 1))
    print('Arcade PC:', link)
else: print('Arcade: Dusk Duel')
day = '\n  Cache-Control: public, max-age=86400\n'
(OUT / '_headers').write_text(''.join(p + day for p in ('/world.json', '/map.jpg', '/tiles/*')) + '  Content-Type: application/octet-stream\n', encoding='utf-8', newline='\n')
print(f'{count} files, {size / 1e6:.1f} MB')
