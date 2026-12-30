# Optional arcade PC

You do not need this. A fresh copy plays **Dusk Duel** on the arcade machine, and that is what this repository supports.

The code can also show other cabinets: a PC that you own runs them and streams picture and sound to players, over WebRTC when the network allows
it and over a WebSocket otherwise.

**No game, firmware, emulator or commercial artwork is included, and none will be accepted in a pull request.** Use this only with games you have
the right to run and to show to others. Please do not open issues asking where to find them.

| File | Part |
|---|---|
| `preview_cabinet.py` | Server for a PC with cabinets, in place of `server.py` |
| `arcade_link.py` | Picks WebRTC or WebSocket and keeps delay low on a weak line |
| `cabinet_feed.py`, `cabinet_media.py` | Capture, encoding and pacing |
| `arcade-runtime/cabinet.js`, `versus.html`, `quick.html`, `play.html` | Player side |
| `arcade-runtime/system12.py`, `naomi.py`, `stream.mjs`, `smooth.py` | Adapters for the machine that runs the game |
| `turn_setup.py` | Optional TURN relay for strict networks. Credentials stay on that PC |
| `full_online.py`, `full_speed.py` | Start everything with a tunnel, measure the frame rate |

Python packages: `pip install -r requirements-arcade.txt`. `cloudflare/build.py` switches the public copy to the streamed cabinets only when
`arcade-runtime/roms/` exists or `NITA_ARCADE_LINK` is set.

## Files you add yourself

These stay on your PC. Git ignores every one of them, so a normal commit cannot publish them by accident.

| Machine | Game file | Runs with |
|---|---|---|
| Tekken 3 | `arcade-runtime/roms/randomgame.zip` | MAME: `.live/native/mame.exe`, or `mamenamcos12.js.gz` and `mamenamcos12.wasm.gz` in `arcade-runtime/` |
| Pac-Man | `arcade-runtime/roms/pacman.zip` | `mamepacman.js.gz` and `mamepacman.wasm.gz` in `arcade-runtime/` |
| Metal Slug 2 | `arcade-runtime/roms/mslug2.zip` | `mameneogeo.js.gz` and `mameneogeo.wasm.gz` in `arcade-runtime/` |
| Marvel vs. Capcom 2 | `arcade-runtime/roms/mvsc2.zip` | `arcade-runtime/flycast_libretro.dll` |

- Saved starting points go in `arcade-runtime/states/`. They belong to one exact game file and emulator build, so make your own.
- The host is set up for 64-bit Windows. macOS and Linux need their own emulator builds and changes to `system12.py` and `naomi.py`.
- The PC streams to every player, so a steady upload with a low ping matters more than a fast processor.

## A permanent address

A quick tunnel gets a new address each time. A named tunnel on your own Cloudflare account keeps working after a restart, without a domain:

1. `npx wrangler@4 tunnel create nita-arcade`
2. `npx wrangler@4 vpc service create nita-arcade --type http --tunnel-id <tunnel id> --ipv4 127.0.0.1 --http-port 8816`
3. Copy `cloudflare/wrangler.jsonc` to `cloudflare/wrangler.arcade.jsonc` and add
   `"vpc_services": [{ "binding": "ARCADE_PC", "service_id": "<service id>" }]`. Keep that file to yourself.
4. Set `NITA_ARCADE_LINK=tunnel`, run `python cloudflare/build.py`, then `npx wrangler@4 deploy -c wrangler.arcade.jsonc` in `cloudflare/`.
5. On the arcade PC, keep **Open-Arcade.cmd** open. The Worker passes on `/naomi` and nothing else.
