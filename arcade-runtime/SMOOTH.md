# Fast start and smooth play

- `smooth/` holds copies of the three MAME builds with two time constants changed (see `smooth.py`). Rebuild: `python arcade-runtime/smooth.py arcade-runtime arcade-runtime/smooth`.
- `states/` holds start-of-play snapshots (`*.sta` MAME, `*.state` MvC2). Without them every game still boots the normal way, only slower.
  MvC2 can remake its own: `python arcade-runtime/naomi.py <temp folder> 1 --snap`, then `2 --snap`.
  Delete the matching snapshots if you ever replace a game file.
- `original/` holds the previous versions of the changed files. To go back, copy `preview_cabinet.py` to the project folder and the others here.
- In the browser console, `pace` and `soundStats` inside the game frame show late frames and sound dropouts.
