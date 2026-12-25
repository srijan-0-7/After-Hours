# Table tennis and badminton: how they are built

One engine, two sports. `site/rackets/` holds the client and the simulation; the match server runs the same simulation files.

| Folder | What |
| --- | --- |
| `core`, `sim` | Units, seeded chance, the World (fixed 60 steps a second), scoring, opponents |
| `tt`, `bad` | Flight, bounce, racket contact and the laws of each sport |
| `modes` | Session (every mode), practice machine, hostel cup |
| `render` | Hall, light, people, rackets, first-person view |
| `systems`, `ui` | Settings, bests, input, replays, sound, display, menus, phone controls |
| `net` | Wire format and the predicting client (built on cricket's) |
| `rackets_server/` | Authoritative rooms, on top of `cricket_server/`. `rackets_host.py` and `rackets_records.py` are the Python side |

* No result is scripted. A stroke is a racket angle and velocity solved for the aim, then disturbed by timing error, incoming spin and strain. Opponents press the same buttons through the same errors.
* Every state lives in `world.s`, plain JSON. Nothing in `core`, `sim`, `tt`, `bad` or `modes` may use the DOM, a clock or Math.random.
* An opponent's aim is hidden from the other client until the swing has started.
* The campus match queue uses the older quick game in `index.html`.

Checks (run in `site/rackets/tests`): `ttphys`, `badphys`, `modes`, `cleancheck`, `smashcheck`, `feedcheck`, `human SPORT LEVEL MS GAMES`, `network.test SPORT MODE PORT LAG`, and in a real browser `shell SPORT OUTDIR`, `mouse SPORT`, `campus OUTDIR list|room|phone|others`. `test_gate.py` covers the public port.
