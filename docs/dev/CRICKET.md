# RNT Cricket: implementation log

Interfaces: `site/cricket/CONTRACT.md`. Update this file after every milestone.

## Decisions
- Own ES-module tree in `site/cricket/`, opened by `bridge.js` like basketball. `openArena('cricket')` in `site/index.html` passes the campus blocks, palette and texture atlas, so the ground is built from the real map.
- The user replaced the sheet's stadium with the real RNT Ground: origin campus (995.5, 81, 866.5), the map's own sandstone strip. Boundary = ellipse 33 m x 52 m, the size of the real field. Field levelled inside the rope; hedges and goals there cleared.
- Physics, batting, bowling and sim never touch DOM/THREE/Date/Math.random, so the Node server can run the same files.
- 60 Hz ticks, 4 ball substeps (240 Hz), conservative-advancement sweep of ball against the moving bat solid.
- Nothing has been cut from the spec. Any cut needs the user's permission.

## Reusable parts found
Basketball: bridge pattern, Node host + `hoops_host.py` relay, records store, replay recorder, post-processing, audio structure, fonts.

## Done
- Volleyball and the old cricket removed from page, server, verify and docs.
- Physics, 21 deliveries, 27 strokes, first-person batting and bowling, fielding, keeper, running, laws, computer players.
- 15 modes (`modes/match.js`), league, midnight encounter on the campus, nets, replays with 7 cameras, records, analytics, menus, settings.
- Online: rooms, prediction, reconnect, records (`cricket_server/`), spread over processes by `cricket_host.py`. The first letter of a room code names the process.

## Physics calibration (assumptions)
Drag 0.44; lift 1/(2+1/S); swing coefficient peak 0.17 at 20 deg seam, fading above 38 m/s; pitch rebound about 0.7; bat 1.2 kg, rebound 0.28-0.54 by contact quality; outfield 4.6 m/s2 + 0.12 v; a landing ball skids (friction 0.42) until it rolls.
Runners: 6 m/s, 5.2 m/s2, a single takes about 3 s. The values are estimates chosen to give believable ball flight. They were not fitted to measured cricket data.

## Tests (run from the project folder)
`node site/cricket/tests/X`: `physics.test.mjs`, `rules.test.mjs`, `batting.test.mjs` (also 30/60/120/144 fps), `modes.test.mjs` (every mode with only the player's own commands), `room.test.mjs`, `network.test.mjs MODE PORT LAG [cut]`, `capacity.mjs ROOMS`, `balance.mjs skill|kinds|pitch|assist|midnight BALLS`. `python -B test_cricket_server.py` covers the processes.

## Bugs found by those tests, now fixed
- Solo modes with a `kind` (derby, target, survival, bowling, midnight, nets) dropped the player's commands: `role(1)` also said striker.
- Gully straight-six, bin and zone rules never reached `decide()`.
- A batter who made the crease on the bat's reach stopped there and could then be run out.
- A ball that began to roll gained spin energy.
- The first bounce compiled shaders and froze the game for 0.2 s (`rehearse()` in `game.js`).
- Swipe mode could fire on leftover mouse movement. The kit bag lost its bat picture after a change.

## Measured on the development PC (RTX 3070 Ti Laptop)
- Over 300 fps at 1080p on every quality level with the frame limit off. Memory steady after six reopenings.
- 40 rooms use 53-59% of one core, p99 16-18 ms a tick. 19 KB/s to each player.

- Load test, 24 December 2026: 160 rooms and 320 players on one PC, testers included, through the whole server. All played at the full 20 updates a second. In three of four runs replies took 4 ms (median) and 10-13 ms (99th percentile); in one run, with the PC busier, 67 ms and 330 ms. 14.6 KB/s to each player.
- The first version of that test failed: the Python relay used a full core and 320 players got 4.5 updates a second. `gate/gate.mjs` replaced it (about 37% of a core).
- Low quality in software rendering (no graphics card, 1366x768): 246 ms a frame before the cheaper shading, 160 ms after, 91 ms at half resolution.
- Processor slowed to a quarter: about 60 fps on Low, Medium and High.
- Average player (timing off by 35 ms, Standard help): 8.7 an over, fours on 24% of balls (was 11.7 and 40%). Off by 60 ms: 6.5 and 15% (was 7.7 and 26%). 400 balls each.

## Fields and fours
`fielding/fields.js`: the computer captain keeps riders on the short boundary, and `plug()` sends a man to a gap that has cost two fours in the innings. Ball, bat and fielder physics were not changed for this.

## Touch and quality
`ui/touch.js` makes the same timed edges as the mouse. The picture starts at a level guessed from the graphics chip (`guessQuality`), then `adapt()` lowers resolution and quality while the frame rate is under 49. Choosing a level in Settings switches the quality steps off.

## Known limits
- Weak graphics chips and phones were emulated, never tried on real hardware. A machine with no graphics chip at all gets about 10 fps.
- Real internet play was simulated (40-280 ms delay with jitter), not tried between two homes.
