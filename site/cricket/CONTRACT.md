# RNT Cricket: module contract

Native ES modules, no bundler, no runtime dependencies. Rendering uses the page's global `window.THREE` (**r150 UMD**).
`core/ physics/ batting/ bowling/ fielding/ rules/ ai/ sim/ modes/` never touch `window`, `document`, `THREE`, `Date` or `Math.random`: the
same files run in the browser and in the authoritative Node server. All dimensions come from `core/config.js`.

## Setting
The ground is the REAL RNT Ground of the campus world, not the sheet's stadium: dark-roofed stand to the west with maroon seats, red-roofed
and cream buildings beside it, cherry-blossom and jungle trees all round, four floodlight poles, clay court north-east, hostel blocks on the
skyline. The playing field is levelled inside the rope; hedges, goals and tufts there are cleared. Everything else (bat, ball, gloves, pads,
helmet, kits, characters, nets, lighting moods, HUD, menus) follows the sheet 1:1.

## Axes
Metres, kg, s, rad. Origin = middle of the pitch, +x east, +y up, +z south. `campus = cricket + CAMPUS_ORIGIN`.
Striker's stumps at z=+10.0584; he faces **-z**. Bowler runs in from -z towards +z. Right-hander's off side is **+x**; a left-hander mirrors x.
Yaw/pitch match a THREE camera with order `YXZ`: yaw 0 looks along -z. Quaternions are [x,y,z,w].

## Simulation
`sim/world.js` exports `World`. `w.s` = ALL mutable state, plain JSON. `w.step(cmds)` = one 1/60 s tick (4 ball substeps). `w.events` = events of
the last tick. `w.snapshot()/restore(o)`.

`w.s.ball`  `{live, p[3], v[3], w[3], q[4], kind:'red'|'white'|'pink'|'tennis'|'taped'|'soft', wear 0..1}` ; seam axis = local +y of q (the seam is the great circle around it)
`w.s.bat`   `{p[3], q[4]}` = pose of the bat frame (origin middle of toe, +y to handle, +z out of the face)
`w.s.bails` `[{p,q,on}x2]` and `w.s.stumps` `[{p[3] (foot), q[4], down}x3]` for the striker's wicket, `w.s.wicket2` = `{bails, stumps}` for the other
People: `w.s.people[i]` =
    {id, role:'striker'|'nonstriker'|'bowler'|'keeper'|'fielder'|'umpire', look, hand:+1 right|-1 left, x, z, yaw, speed, h (height m),
     head[3] (centre of the head), hip[3], lean (rad forward), crouch 0..1,
     hl[3], hr[3]  (WORLD palm centres), fl[3], fr[3] (WORLD ankle targets, sole on the ground when y=0.09),
     anim:{k,t,v}}
 `anim.k`: idle|stance|swing|run|walk|runup|gather|deliver|follow|ready|crouch|dive|catch|throw|pickup|celebrate|appeal|dejected|sit
 Renderers IK arms and legs to hl/hr/fl/fr. Never invent hand positions for the striker: both hands are ON the bat handle.
`w.s.eye` = `{p[3]}` first-person eye of the human batter.

Events `{type, ...}`: `release{speedKph,kind,name}` `bounce{p,speed,surface:'pitch'|'grass'}` `bat{p,q (0..1 quality),speed (relative m/s),part:'face'|'edge'|'toe'|'shoulder'|'handle'|'back', bx,by, exitKph, launch, az}`
`pad{p,speed}` `wicket{p,speed,end,bails}` `tap{}` `step{id,p}` `rope{p,air}` `catch{id,p}` `glove{id,speed}` `throw{id,p}` `call{id,k}` `result{...}`

## render/stage.js
    const stage = new Stage({container, campus, quality:'low'|'medium'|'high'|'ultra', time:'golden', festive})
    await stage.init(onProgress)
    stage.scene, camera, renderer, canvas
    stage.setTime('morning'|'afternoon'|'golden'|'blue'|'night'|'christmas') ; stage.setQuality(q) ; stage.setPitch(presetId) ; stage.setNets(bool)
    stage.addFootmark(x,z,size) ; stage.dust(p,strength,color?) ; stage.setScoreboard({lines:[...]})
    stage.update(dt, t) ; stage.render() ; stage.resize() ; stage.dispose()   // dispose frees every GPU resource and the context
`campus` = `{get(x,y,z)->block id at campus coords, palette:[[name,shape,[r,g,b,a]]...], atlas:Uint8Array|null (16x16 RGBA per tile, tile = id*3+k, k 0 top/bottom, 1 z sides.. see index.html drawTex), origin, y0, h}`

## render/equipment.js
    makeBat(variant:'classic'|'power'|'captain'|'worn'|'xmas'|'midnight') -> Group in the bat frame exactly (toe at the origin, +y handle, +z face)
    makeBall(kind) -> Object3D radius from BALLS, seam plane perpendicular to local +y ; makeStump() foot at origin ; makeBail()
    makeGlove(side, style) , makePad(side), makeHelmet(), makeKeeperGlove(side), makeBowlingMachine(), makeKitBag()

## render/characters.js
    const cast = new Cast(stage) ; cast.sync(w.s, dt, {hide:[ids]}) ; cast.dispose()
    looks: fresher opener yorker spinner slogger keeper captain legend umpire + kits by team colour
## render/rig.js   first-person body
    const rig = new BatterRig(stage, {hand, bat, gloves}) ; rig.sync(w.s, dt, camera) ; rig.setVisible(b) ; rig.dispose()

## systems/audio.js
    const audio = new CricketAudio(audioCtx, {volume}) ; audio.event(e, listener{p,yaw}) ; audio.ambience('golden'|...) ; audio.crowd(0..1) ; audio.update(dt, listener) ; audio.dispose()
## ui/hud.js
    const hud = new Hud(root) ; hud.set({...}) ; hud.result({timing, tone, shot, runs, kph}) ; hud.dispose()

## Rules for everybody
Only edit files you own. No per-frame allocation in hot paths. Merge or instance static geometry. Everything created is freed in dispose().
Nothing is loaded from other websites. No brands (MRF, Cobra, SG, DSC, sponsors on the sheet are placeholders): use NITA SPORTS / RNT.
Never show invented scores, records, names or players.

## Wickets in the world state
`w.s.wk` is the striker's wicket (z = +10.06), `w.s.wk2` the bowler's. Both come from `physics/wicket.js`.
