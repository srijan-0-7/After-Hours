# Architecture

## The idea

- **No build step.** The client is plain ES modules. Save a file and reload.
- **No Python packages.** `websockets/` is bundled, so `python server.py` works after a clone.
- **One simulation, two places.** Each sport's physics and rules are the same files in the browser and on the match server. The browser predicts,
  the server decides.
- **Nothing is scripted.** Results come from physics, timing and aim. Computer players press the same buttons as people.

## Folders

| Path | What it is |
|---|---|
| `site/index.html` | The campus: world streaming, movement, rooms, Survival and Creative, penalties |
| `site/look/` | Light, sky, water, grass, people, clothes, gym, halls, touch pads |
| `site/basketball/`, `site/cricket/`, `site/rackets/` | The sports. `sim`/`physics` have no DOM, `render` draws, `net` predicts, `ui` is menus and HUD |
| `site/duel.js` | Dusk Duel |
| `site/tiles/`, `site/world.json` | The campus blocks and its list of places |
| `server.py` | Pages, `/live` rooms, and the start of everything else |
| `campus.py`, `tree.py`, `stats.py` | Chat, Tree of NITA, visit counts |
| `gate/` | Node.js front door that takes sockets off Python when Node is installed |
| `basketball_server/`, `cricket_server/`, `rackets_server/` | Match servers. `*_host.py` starts them, `*_records.py` stores records |
| `cloudflare/` | The same servers as a Worker with Durable Objects |
| `arcade-runtime/`, `arcade_link.py`, `cabinet_*.py`, `preview_cabinet.py` | Optional: see [ARCADE.md](ARCADE.md) |
| `tools/` | Scripts that bake data for halls and trees |

## Connections

| Socket | Carries |
|---|---|
| `/live` | Rooms, positions, invites, quick matches, shared building |
| `/campus` | Campus chat and who is online |
| `/tree` | Notes |
| `/hoops`, `/cricket`, `/rackets` | Matches: inputs up, snapshots 20 times a second down |

In Dusk Duel the server sends the same ordered pair of inputs to both players 30 times a second, and both browsers compute the same fight.

## Campus life

`site/look/roster.js` works out who lives where from `world.json`: bots, cats and dogs. The game and the admin page both read it.
`site/look/campus-life.js` moves them, and Santa's sleigh, in each browser. Everything follows from the clock, so all players see the same walks and the
same flight and the server sends nothing for it. A browser that plays against a bot adds the bot's name (`vs`) to its report of time played.

## Rules that keep it working

1. Files under a sport's `sim`, `physics`, `rules` and `modes` must stay deterministic: no DOM, no clock, no `Math.random`.
2. `cloudflare/room.js` mirrors `Room` in `server.py`. Change both.
3. A new public file must be allowed by the server's list of public names. `cloudflare/build.py` uses the same list.
4. Never trust a message from a client. Check types, sizes and rates, as the existing handlers do.

Deeper notes: [cricket](dev/CRICKET.md), [table tennis and badminton](dev/RACKETS.md), [basketball](../site/basketball/REPORT.md).
