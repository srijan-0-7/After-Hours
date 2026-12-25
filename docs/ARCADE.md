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
