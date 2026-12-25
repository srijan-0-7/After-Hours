# NITA Basketball: module contract

Everything under `site/basketball/` is native ES modules, no bundler, no runtime dependencies. Rendering uses the page's global
`window.THREE` (**r150**, UMD). Files in `core/ physics/ sim/ ai/ modes/` must never touch `window`, `document` or THREE: the same
files run in the browser and in the authoritative Node server (`basketball_server/host.mjs`).

## Setting
The Stitch sheet shows an INDOOR arena ("NITA Indoor Arena"), so that is what we build: blue `#315D78` court, terracotta `#A95342`
paint and run-off, chalk `#E9E7DA` lines, steel trusses, clerestory windows with hostels and palms outside, tiered seating.

## Units and axes
Metres, kilograms, seconds, radians. Origin = centre of the court on the floor, +y up. Court: x in [-7.5, 7.5] (width), z in [-14, 14].
Hoop 0 is at z = -12.425 and its board faces +z. Hoop 1 is at z = +12.425 facing -z. Half-court play uses hoop 0.
Yaw/pitch match a THREE camera with rotation order `YXZ`: yaw 0 looks along **-z**. forward = (-sin yaw, 0, -cos yaw), right = (cos yaw, 0, -sin yaw).
All dimensions come from `core/config.js` (`COURT`, `HOOP`, `BALL`, ...). Never re-type them.

## Simulation
`sim/world.js` exports `class World`. `world.s` is ALL mutable state as plain JSON data (deep-clone safe). 60 Hz ticks, 4 physics substeps (240 Hz).

    const w = new World({preset:'simulation'|'arcade', assist:0..1, seed})
    const p = w.addPlayer({id:0, team:0, name, look:'fresher', attrs})   // returns player state
    const b = w.addBall({skin:'street', x,y,z})
    w.giveBall(pid, bid)          // put a ball in a player's hands (checks, racks). Dead-ball use only.
    w.step({[pid]: cmd})          // one 1/60 s tick. Missing cmd = repeat of nothing (idle)
    w.events                      // events of the last tick (array, replaced every step)
    w.snapshot() / w.restore(obj) // plain JSON

**Command** (`cmd`): `{mx, mz, yaw, pitch, b, a}`; mx = strafe right -1..1, mz = forward -1..1 (relative to yaw), `b` = held-button bits
`BTN.SHOOT=1, PROTECT=2, JUMP=4, SPRINT=8, STANCE=16, LOB=32`, `a` = one-shot action this tick, 0 or `ACT.*`:
`LEFT=1, RIGHT=2, PASS=3, BEHIND=4, LEGS=5, STEPBACK=6, SPIN=7, HESI=8, INOUT=9`.
AI and humans both play only through commands.

**Player state** `world.s.players[i]`:

    id, team, name, look, x,y,z (feet), vx,vy,vz, yaw, pitch, grounded, h (height m), reach (standing reach m), jumpV, speedK,
    stamina 0..1, hand (+1 right / -1 left: hand that controls the ball), ball (ball id or -1), eye (eye height m),
    hl:[x,y,z], hr:[x,y,z]   // WORLD positions of left/right palm centres. Renderers IK the arms to these. Never invent hand positions.
    anim: {k, t, v}          // k: idle|dribble|hold|gather|shoot|follow|layup|dunk|hang|land|stance|block|steal|reach|pass|stumble|move ; t = seconds in state ; v = variant string ('' or shot/dunk/move name)
    shot: null | {type, t, T, win, dist, contest, hoop, bank, jumped}   // while preparing. meter = t/T, ideal release at 1.0, half-window = win/T
    move: null | {k, t, dur, dir}

**Ball state** `world.s.balls[i]`: `id, p[3], v[3], w[3] (rad/s), q[4] (xyzw), st:'free'|'held'|'dribble'|'shot'|'pass', owner (pid or -1), last (last toucher pid), skin, dead`

**Events** `{type, tick, ...}`: `bounce{ball,speed,x,y,z}` `rim{ball,hoop,speed,x,y,z}` `board{ball,hoop,speed,x,y,z}` `net{ball,hoop,speed}`
`release{player,ball,shot,dist,label,err,quality,contest,angle,speed,backspin,x,z,tick}` `score{player,ball,hoop,shot,dist,swish,bank,rimHits,floorBounces,entryAngle,flight,releaseTick,x,z,contest,dunk,oop,putback,assist,shotId}`
`miss{player,ball,shot,dist,x,z,shotId}` `dunk{player,variant,made:false|true}` `block{player,victim,ball}` `steal{player,victim,ball}` `rebound{player,ball,offensive}` `catch{player,ball,from,air}` `pass{player,ball,kind}`
`jump{player}` `land{player,speed}` `step{player,sprint,x,z}` `squeak{player,x,z}` `dribble{player,ball}` `move{player,k}` `ankle{player,by}` `lost{player,ball,why}` `fake{player}` `oob{ball,player,x,z}`
Release `label`: `Very early|Early|Slightly early|Excellent|Slightly late|Late|Very late`.

`physics/net.js` exports `class NetSim(hoopIndex)`: `.nodes` Float32Array xyz (world), `.links` Uint16Array pairs, `.step(dt, balls)`; client-only visual, never affects scoring.

## Modes
`modes/index.js` exports `createMode(id, world, opts)`. A mode is `{id, s /*plain JSON state*/, start(), pre(cmds) /*may freeze players: mutate cmds*/, post(events) /*after world.step*/, hud() , done, result()}`.
`hud()` returns the plain object the UI draws; `result()` the post-match object. Both must hold only values measured in play.

HUD object: `{kind:'match'|'shootout'|'horse'|'rush'|'practice'|'world'|'buzzer'|'dunk', you, rival, youName, rivalName, target, clock, shotClock, score, max, rack, racks, dots:['made'|'miss'|'next'|'todo'|'money'], note, prompt, letters:[..,..], combo, objective, message:{text,tone}}`.

Mode ids: `free onevone shootout around buzzer king dunklab training midnight` (solo), `rivalry horse duel3 knockout trick rush ooplab twovtwo` (two players).

## Stage (render/stage.js)
    const stage = new Stage({container, quality:'low'|'medium'|'high'|'ultra', time})
    stage.scene, stage.camera, stage.renderer, stage.canvas
    stage.setTime('morning'|'golden'|'blue'|'night'|'christmas'); stage.setQuality(q); stage.setCrowd(0..1)
    stage.setScoreboard({home, away, homeName, awayName, clock, label})
    stage.updateNet(hoop, netSim); stage.shake(hoop, amount)
    stage.setRacks([{x,z,yaw,balls:['street'|'money'|null x5]}]) ; stage.setMarkers([{x,z,r,color}])
    stage.setGhostPath(points|null)  // dotted arc
    stage.update(dt); stage.render(); stage.resize(); stage.dispose() // frees every GPU resource and the context

## Characters (render/characters.js, render/arms.js, render/balls.js)
    const rig = new PlayerRig(lookId, {ghost?:bool}); scene.add(rig.group); rig.update(p, dt); rig.dispose()
    const arms = new FirstPersonArms(lookId); scene.add(arms.group); arms.update(p, camera, dt); arms.dispose()
    const ball = createBallMesh(skin) // THREE.Object3D, radius BALL.R ; disposeBall(ball)
Look ids: `fresher shooter wall professor streetballer giant captain legend` + `you` (navy NITA jersey, gold trim, navy sleeve, black wristbands).
Ball skins: `street classic money midnight festive campus`.

## UI (ui/ui.js)
    const ui = new BasketballUI(root, handlers)
    ui.show(screen, data) // 'menu','solo','king','lobby','records','training','heatmap','results','settings','pause','legend','duo','setup', null = none
    ui.hud(hudObj, player) ; ui.meter(shot|null) ; ui.release({label,dist,contest,result}) ; ui.replay(state|null) ; ui.toast(text) ; ui.dispose()
Every handler goes through `handlers.on(action, payload)`. No button without a handler. All CSS is scoped under `#bb-root`.

## Performance rules
No per-frame allocation in hot paths, instance everything repeated, shared materials. Physics is identical at every graphics preset.
