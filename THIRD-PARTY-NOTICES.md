# Third-party notices

This project's own code is under the MIT License in [LICENSE](LICENSE). The components below are not covered by that
license. They are redistributed under their own terms, which are reproduced or linked here.

## Campus world data

**Files:** `site/tiles/`, `site/world.json`, `site/map.jpg`, and the pictures of the campus in `docs/media/`.

**Source:** the campus world was built in Minecraft by **Pragyaan Gaur** (https://github.com/pragyaangaur/NIT-Agartala-Minecraft).
This project converts that world into the tiles the game streams.
That repository is published under this license:

```
MIT License

Copyright (c) 2026 Pragyaan Gaur

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

**What the license covers is unconfirmed.** The upstream README states that the MIT License covers its code and
documentation. It does not state a separate license for the world itself. Until the upstream author confirms the world's
terms, treat the world data as the upstream author's work, not as part of this project's MIT grant.

**Map data attribution (required).** According to the upstream README, the world is based on map data
© [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors and building footprints from
[Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints). Both are available
under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/). Keep this attribution when you
share the world or anything built from it. The game also shows it in the in-game credits.

**Not affiliated.** Minecraft is a trademark of Mojang Studios. This project is not affiliated with Mojang, Microsoft or
NIT Agartala. Building and place names refer to the real campus.

## three.js r150

**File:** `site/three.js`

**License:** MIT. Copyright (c) 2010-2023 Three.js Authors. Full text: [licenses/three.js-LICENSE.txt](licenses/three.js-LICENSE.txt).

## websockets 15.0.1

**Files:** `websockets/` (vendored Python package, used by `server.py`).

**License:** BSD 3-Clause. Copyright (c) Aymeric Augustin and contributors. Full text:
[licenses/websockets-LICENSE.txt](licenses/websockets-LICENSE.txt).

## Pixelify Sans, Instrument Sans and Fira Code

**Files:** `site/basketball/assets/fonts/*.woff2`

**License:** SIL Open Font License 1.1, by their project authors. Full texts are beside the fonts
(`site/basketball/assets/fonts/*-LICENSE.txt`) and in [licenses/OFL-PixelifySans.txt](licenses/OFL-PixelifySans.txt).

## Silkscreen and Spline Sans Mono (bundled, cricket)

**Files:** `site/cricket/assets/fonts/silkscreen-latin-*.woff2`, `site/cricket/assets/fonts/spline-sans-mono-latin-variable.woff2`

**License:** SIL Open Font License 1.1. Copyright 2001 The Silkscreen Project Authors, Copyright 2022 The Spline Sans Mono
Project Authors. Full texts: `licenses/Silkscreen-OFL.txt` and `licenses/SplineSansMono-OFL.txt`.

## Original assets

Block textures, item art, the first-person hand, particles and all sound effects are generated in code at runtime. No
textures, sounds or models from Minecraft or other games are included.

## JetBrains Mono (bundled, table tennis)

**Files:** `site/rackets/assets/fonts/jetbrains-mono-latin-*.woff2`

SIL Open Font License 1.1. The full text is in `site/rackets/assets/fonts/jetbrains-mono-LICENSE.txt`.

## Installed by you, not included

`npm ci` and the optional arcade streaming packages (`requirements-arcade.txt`) are downloaded from their own registries under
their own licenses. No emulator, arcade game or console firmware is part of this repository.
