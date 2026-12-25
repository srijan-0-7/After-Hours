# Contributing

Thank you for helping. You do not have to be a student at NITA, and you do not have to write code: a clear bug report from a phone we have never
seen is worth a lot.

## Ways to help

| You like | Try |
|---|---|
| Playing | Report a bug, or tell us how it runs on your phone |
| The campus | Fix a place name, take better photos, spot a wrong building |
| Writing | Improve a guide, translate the README |
| Code | An issue marked `good first issue`, or an idea below |

### Good first changes

- Add a tip to a game in the [README](README.md#game-guide), or a missing control to [CONTROLS.md](docs/CONTROLS.md).
- Add clothes in `site/look/wear.js`.
- Add a basketball drill beside the others in `site/basketball/modes/solo.js`.
- Make a touch button easier to reach on your phone (`site/look/pad.js`, or `ui/touch.js` of a sport).

For anything big, such as a new sport or a new server message, open an issue first so that nobody does the work twice.

## Set up

You need Python 3.11 or newer, Node.js 22 or newer, and Git.

```sh
git clone https://github.com/YOUR-NAME/After-Hours.git
cd After-Hours
npm ci
python server.py
```

Open <http://127.0.0.1:8765>. Edit a file in `site/` and reload. Restart the server after a change in Python or in a `*_server/` folder.

Two browser windows are two players. To see a phone layout, use the device toolbar in the developer tools, then check on a real phone if you can.

Read [ARCHITECTURE.md](docs/ARCHITECTURE.md) before you change the physics, the network code or the servers. It is short and has four rules.

## Test

Run what matches your change. Each exits with an error if something fails.

| You changed | Run |
|---|---|
| Rooms, chat, tree, `server.py` | `python test_world.py` and `python test_gate.py` |
| Basketball | `node site/basketball/tests/physics.test.mjs`, also `ai`, `duo`, `practice`, `net`, and `python test_hoops_server.py` |
| Cricket | `node site/cricket/tests/rules.test.mjs`, also `physics`, `batting`, `modes`, `room`, and `python test_cricket_server.py` |
| Table tennis, badminton | `node site/rackets/tests/ttphys.mjs`, also `badphys`, `modes` |
| `cloudflare/` | `python cloudflare/build.py`, then `check.py` as in [HOSTING.md](docs/HOSTING.md#cloudflare-workers) |

Some tests measure time. Run those alone on a quiet computer. `net.test.mjs` for basketball imitates bad connections and sometimes reports
`release differs by 9`; that is a known issue, and a fix is welcome.

Then play what you changed for a minute, on a computer and in a phone layout. GitHub runs the main tests again on your pull request.
`test_world.py` is not among them: it opens two 3D pages in Microsoft Edge, which is too slow without a graphics card. Please run it yourself.

## Send a pull request

1. Fork, then make a branch: `git switch -c better-serve-timing`.
2. Keep it to one subject. Small pull requests are reviewed sooner.
3. Match the code around you: plain JavaScript, few comments, no new dependencies unless we agreed on one.
4. Say what changed and how you checked it. Add a picture or a short video for anything visible.
5. Add a line under **Unreleased** in [CHANGELOG.md](CHANGELOG.md) if players will notice.

## What we cannot accept

- Games, firmware, emulators, or artwork, sounds and models that you did not make or that are not under an open license. Name the source and license of everything you add.
- Real people's names, photos or private details.
- Databases, passwords, tokens or live links.
- Results decided by hidden luck. Skill and physics decide.

## License

By contributing you agree that your work is published under the [MIT License](LICENSE). Everyone follows the [code of conduct](CODE_OF_CONDUCT.md).
