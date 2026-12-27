# Galactic Horizons

Static browser game (open `index.html` through any web server) plus an optional Cloudflare Worker for accounts and the leaderboard.

## Deploying the Worker

The admin key is **not** stored in the code. Set it as a secret, then deploy:

```
npx wrangler secret put ADMIN_KEY
npx wrangler deploy
```

Use a long random value. Until `ADMIN_KEY` is set, admin login and the Admin Panel are disabled (503).
Log in as `therealknightadmin` with that key as the password. The key is kept in memory only, and is sent in an `X-Admin-Key` header.

Any key that was ever committed to git history (the old admin password) must be treated as public. Rotate it.

## Controls

WASD/Arrows move, mouse aims, click/Space shoots, Shift boosts, F fires a missile, V reloads, T cycles missiles, Q special, E formation, R ping.

Story Mode (the main menu entry since 1.12): WASD move, the mouse is the crosshair and the only aim, click/Space fires, right click or X is the alt of the gun in hand, 1 to 6 pick a gun, Q tap goes to the last gun and Q hold opens the wheel (time slows; alt on a slice casts that gun's alt), E parries, Shift dashes, C toggles boost, F ball, R or middle click hook, G beacon device, V mark/detonate, T blade recall or throw, Y snap shot, H mend, Z surge. On a pad the right stick moves the crosshair, RT fires, LT is alt, RB parries, Y is the wheel, B dashes, A ball, LB hook, the d-pad casts device/mark/blade/snap, L3 toggles boost. On a phone: the stick appears under the left thumb (two taps dash), drag anywhere on the right half to aim, FIRE and ALT at the top right (slide on them to pick a gun or cast its alt), PARRY, DASH (hold for boost) and POWER (tap surge, hold mend). Everything can be rebound or moved in `controls.js`. Arena, Universe and Base are hidden; open the page with `?legacy=1` to show their buttons.

Modular ships (1.12.3, Story Mode only): the Dominion is built from parts. `ships_dominion.js` is generated data, the ship's art traced from `assets/EnemyDominion.png` into vector rings (15 parts plus 12 gun mounts); `ships.js` (module `SH`) pre-renders each part to its own canvas, tests shots against the exact part outlines, breaks parts off into debris, and runs the part guns (a director picks one attack at a time: wind-up, burst, gap). The shield soaks first, then the part under the shot takes the hull damage, and the heart (under the ribcage) kills the ship. Arena, Universe and Base keep the flat sprite and the circular hit zones in `combat.js`.

Style, ranks and checkpoints (1.12.4, Story Mode only): `style.js` (module `STY`) is the style meter. Mode swaps, clean parries, part and weak-point kills, alt-then-primary combos, overload dodges and kills feed it, repeating the same action pays less, it decays faster at higher ranks (and twice as fast when you stand still), and getting hit costs 18% plus 30 points. The ranks run D C B A S SS SSS G, and each rank held adds damage, reload and cooling, Momentum gain and dash recharge. `level.js` (module `LV`) is the test level: three minutes of timed survival in six groups, then the Dominion. A checkpoint is saved after each cleared group. Dying costs the style meter and Momentum and sends you back to the newest checkpoint, which is then used up, so the next death goes one further back (down to the level start); kills and earned style roll back with it, the clock keeps running, and deaths are counted. The end screen grades time, kills and style, gives an overall rank, and a P rank for all S with no deaths. The main menu has level buttons plus a free playground row (spawn button, no grading). Guns: Burst's primary is each hero's own old cannon, Vengeance shots are all red, missiles are slower, and rapid fire does 2/3 damage with less penetration; held past overheating it goes critical (three red flashes) and explodes unless you dash through the blast. All numbers in `style.js`, `level.js` and `guns.js` are placeholders to tune.

The combo system (1.12.4.1, Story Mode only): weapons now act on each other. Every breakable Dominion part carries an armor plate (`plate` 0..1 on the part state in `ships.js`) over a pre-rendered stripped underlayer (`layerOf` picks the plate, the underlayer, or a cached composite with holes punched into the plate). The plate soaks `PLATE_F` (1.5) times the part's own HP before the part takes damage, and the points it soaks are refunded to the ship's global HP. The Charge shot (`armorStrip` 5) wears plates 5 times faster. Rapid fire bullets carry `_open`: they do zero hull damage to anything still armored (plated Dominion part, or a generic ship with armor above 0), but still damage shields and bare parts. A Healer re-plates the Dominion at `replate` 0.0012 per frame; stripped plates never come back otherwise, so the level boss now arrives with a Healer escort (27 ships in the level). Cluster missiles are electric: `GN.shock` sets `e._elec` and every shield face counts as down while it runs (the stored shield value is untouched). Burst's alt is a sticky ball (`_ball`): it flies 200 px, stops, and stays for the hero's `ball` frames (max 3), and an enemy touching it sets it off. `GN.trace` bends a hitscan or Charge shot at every ball it crosses (to the next ball within 520 px if there is one, else the nearest enemy within 1000 px), consuming the balls and adding `bonus` x balls to the damage. Missiles within 110 px of a ball orbit it (max 4 per ball) and a shot through the ball pops them onto the target. An Overload with a player missile near it goes off huge (radius x1.6, damage x2). Per hero (`COMBO` in `guns.js`): Comet is quick, Vengeance heals 2% of its max HP per ball in a landed chain, Retribution hits harder and its balls blow wider. Grapple-hook combos wait for R6. Chains, strips and shocks feed the style meter. All numbers are placeholders to tune.

Weapon wheel (1.12.4.2, Story Mode only): the `swapMode` action is a hold action now. `GN.wheelTick` opens a wheel at the pointer when it goes down, hovers the slice the pointer is dragged toward (up, right, down, left = modes 1 to 4, 22 px dead zone) and switches on release; a tap of 14 frames or less with no drag still cycles to the next mode. Touch feeds its finger through `GN.wheelPtr`. `GN.drawWheel` draws it from `ST.drawHUD`, with a canvas icon per mode.

Alts and controls (1.12.4.3, Story Mode only): Precision charges while fire is held (`T.holdCharge` frames), tap shots shock for `T.elecTap` of the hero's time, charged shots for all of it. Burst's ball is the `ball` action (B / BALL button) with no cooldown and a cap of three. Missile and Utility alts are taps on the world (`GN.tapAt`): Missile marks (a mark node in `trace`) and detonates, Utility fires the hook (`hookPick`/`hookTick`, heavy when area > `T.hook.heavyRatio` x yours). `controls.js` (`CTL`) is the rebind screen and touch layout editor; layout lives in `gameSettings.touchLayout`.

Levels (1.12.5): a level is a data file in `levels/` registering itself in `GH_LEVELS` (see `levels/l01.js` for the fields). `LV.begin(hero, key)` plays a `kind: "linear"` level: encounters wake when the player is inside their trigger radius, a cleared encounter with `checkpoint: true` saves a checkpoint, the gate opens when all are cleared and entering it finishes the level. Asteroid `fields` become deterministic rocks that block bullets and push ships. Story save v3 is `localStorage gh_story_v3` (`LV.loadSave/recordRun/wipeSave`); account saves are untouched. `startStory(hero, "l01")` starts it, `"level"` still starts the survival test.

Healing and the hook (1.12.6): `MEND` (hold) burns momentum into hull (`T.mend`), `SURGE` (tap) spends `T.surge.cost` momentum to reload, vent heat and refund a dash charge, a clean parry heals `T.heal.parry` of max hull and a perfect one (first `T.parry.perfect` frames) `T.heal.perfect` with x2 damage and speed on top, and a ship killed by a hook crash heals `T.heal.crash`. A hooked light ship is verlet-integrated (it swings on the rope), letting go flings it for `T.fling.stun` frames and it crashes into what it hits. A dash does not release the hook. The player gun sound is generated by `tools/make_pulse.py` into `assets/sounds/shoot_pulse.wav`.

Missiles and balls (1.12.7): `T.msl` (circling, overcharge, chain, swarm crash bonus), `T.ball` (cd 12 frames, ten bullets round a ball, `bulletR`), `T.wreck` (a moving ball with 3+ bullets), `T.steer` (hooked ball or missile follows the crosshair), `T.launch` (parry-launched ball) and `T.mend.slow`. A stuck ball does not hit enemies (`_noHit`), it is detonated by the Mark tap, a burst shell or a parry launch. The last ball of a hitscan chain with nothing left to bend to is used up too (before, it stayed behind as a ghost).

Beacon, Drill and the six-slot wheel (1.12.8): `T.bcn` (devices, beams, overcharge, nuke), `T.drill` (mining, depth, red hot, tearing), `WHEEL`/`WMID` for the six slices, `T.steer.msl*` for the hooked-missile speed match and `T.ball.seekHooked` for missiles that go to a held ball. Modes 5 and 6 are Beacon and Drill.

PC detection (1.12.10): `IS_MOBILE` is false when a mouse or trackpad exists (`any-pointer: fine`), `?pc=1` forces PC, and `window.__realMouse` (set by the first real mouse pointer event) turns the touch buttons off and the mouse on even if the device was guessed as a phone.

Aim device (1.12.11): a pad stick only takes aim from the mouse when it moves more than 0.25 away from where it rested at the last mouse move (`baseAx/baseAy` in input.js), so a resting-off-centre joystick cannot lock the mouse out. `?nopad=1` ignores controllers.

Flow (1.13.0): `GN.cast(id)` / `GN.quick(id)` use any gun's alt from any gun (`T.buf` frames of buffering), `swapLast`, `wheelTick` (runs per animation frame, `ST.timeK()` slows the game while the wheel is open). `assist.js` (`AIM`): ray bend, shot lead, sticky crosshair for touch and pad, all scaled by speed and by `gameSettings.aimAssist`. `saw.js` (`SAW`): the Ripsaw, blades are their own objects, `SAW.nodes()` makes them bend points for a hitscan. `prime.js` (`PRM`): the ring round a ship and the six finishers, fed from `ST.onLanded`. The arc beam is `arcTick` in `guns.js` (`T.arc`). `touch.js` (`TCH`): the phone controls and the layout data behind `controls.js`. `snd.js` (`SND`): sounds rendered in code. `look.js` (`LOOK`): all Story Mode drawing of ships, shots, wind-ups and the sky; it uses small glow pictures, never canvas shadows. `game.js`: `renderScale` (the canvas has as many pixels as the screen, coordinates stay GAME_W x GAME_H), `perfWatch` lowers it when frames are slow, and Story Mode runs up to three logic steps per drawn frame so a slow device never plays in slow motion.

Heroes and allies (1.13.1): `heroes.js` (`HX`) holds the three passives (Slipstream, Rage, Ram and the repair hangar); `HX.dmg/rof/heal` are folded into the guns and the lifesteal. `allies.js` (`WING`): `DEF` is the table of friendly ships, `think` picks a state (ESCORT, ATTACK, FOCUS, COVER, RETREAT, REPAIR), `foeOf` lets enemies target allies, `board/eject` swap the player into an empty big ship and back. Ally shots carry `_ally`: they give no style, momentum or prime. A level lists ships in `allies: [[type, x, y, { wait, board }]]`, an encounter can bring more with its own `allies`.

**V1.13.2** redoes every Story screen. `ui.js` (module `UI`) draws the hub, the Armory, How to play, the tabbed settings and the level end card as plain buttons, so mouse, touch, pad and arrow keys all work on all of them (`Input.menuKey`). `hud.js` (`HUD`) is the whole in-game HUD: the gun's state sits on the crosshair, the rest stays at the edges. `variants.js` (`VAR`) holds two more versions of every gun, bought with P-points and saved as `own` and `fit` in the story save. A variant is a patch over the gun's row in `GN.MODES`, so a new one is a few lines. `art.js` (`ART`) paints planets and asteroids once, pixel by pixel, with one light from the upper left.

**V1.13.3** gives every enemy parts and a brain. `kit.js` (module `KIT`) cuts Franco's sprites into polygon parts. A part soaks the hull damage that lands on it, breaks off as a wreck with its own picture, and takes its job with it. `foes.js` (module `FOE`) holds one brain per ship: a way of moving and a few attacks, each with a wind-up, a length and the part it needs. Damage is a share of the player's pool, so a hit means the same on every hero. Attack tokens limit how many ships fire at once and nothing attacks from off the screen. Levels can now have waves (`waves`), fuel rocks (`hot`), crystals (`crystal`) and drifting fields (`drift`); `levels/l02.js` to `l05.js` finish the open-space part of the Kestrel system. `LV.block` is the one answer to "what is in the way of this line".

**V1.13.4** adds the two other map types (`terrain.js`, module `TER`). A level becomes one by having a `map`. With `carve` it is a megastructure: a blueprint in cells, everything solid until a rectangle is carved out, with pillars, glass floors and doors tied to encounters. Without it, it is an atmosphere: a seamless ground painted in code, jet streams, storms and tall spires. The rest of the game only asks four things: `TER.ray`, `TER.push`, `TER.clear` and `TER.anchorAt`. `FOE.EXTRA` holds ships that only exist in Story Mode, like the turret, whose picture is drawn in code.

**V1.13.5** is the event framework (`events.js`, module `EV`). A level lists `events`, each with a `when` (start, near, wake, clear, after, hull), optional `if` / `unless` flags, and `steps` that run one after another: `bars`, `say`, `cam`, `wait`, `until`, `spawn`, `ally`, `move`, `gone`, `flag`, `music`, `sound`, `shake`, `flash`, `label`, `fx`. The top of the file explains every one. All the text in the levels is placeholder on purpose: Franco writes the story. An event that adds a line looks like this:

```js
events: [{ id: "radio", when: { clear: "e1" }, steps: [{ wait: 50 }, { say: "your line here", who: "NAME", t: 170 }] }]
```

**V1.13.6** adds the music engine (`music.js`, module `MUS`), the last step of the rework. Six layers (pad, arp, bass, drums, riff, lead) are planned a moment ahead on a clock of 16 steps to the bar. `MUS.feel()` reads the fight as a heat from 0 to 5; the mix steps up on the next beat and down only at the start of a bar after a calm stretch. The songs in `MUS.SONG` are placeholders played on instruments made in code, one per level. Sounds and music share one limiter, so a crowd does not clip.

**V1.13.7** gives the Retribution its own art and makes it modular. `rig.js` (module `RIG`) owns its eight parts: the picture is five layers of `assets/Retribution_Parts.png` composed per combination, hull damage goes to the closest part (`RIG.hurt`, called from `ST.onHit`), a torn part becomes a hookable debris piece, and the hook reels it back. `HX.range()`, `HX.wide()` and `HX.escort()` are its flagship passives; ranges are scaled in one place, `VAR.apply()`. Hero damage is `ST.T.force` plus `GN.T.shells`. `intro.js` (module `INTRO`) is the opening film: `INTRO.at(ctx, t)` draws any moment of it, `?nointro=1` turns it off.

**V1.13.8** adds recorded music. `REC` in `music.js` lists the tracks, `RMIX` how loud each loop is at each heat. All loops of a level run at once from one start time and are only faded, so they cannot drift; after a stall the clock finds its place from that start time. `MUS.flying()` decides when Galiant's theme takes over (style rank S, `HERO.rank`). The tracks are rendered by `tools/music`. `TER.spire` draws the atmosphere level's rocks as towers whose feet follow the ground's parallax.

**V1.14.0** is Act 1. `act1.js` (module `ACT`) holds Badger, the chase, the choice and the ending; `levels/act1_lines.js` holds every word (`GH_LINES` per level, `GH_SCENES` for Bone Throne, `GH_BARKS` for shouts). A level belongs to the act with `act: 1`. New in the level format: `bite` (what a hit costs), `hunt` and `haven` (the chase), encounters with `run: true` (only in the way, never needed for the gate), `on: "go"` (only on that side of the choice) and `act: true` (closed by `act1.js`). New event steps: `choice`, `shade`, `save`, `act`; `talk: true` marks chatter that waits its turn. The choice is saved as `story.haven` and `story.rescued`. Ghost and Spectre are in `kit.js` (parts) and `foes.js` (brains); `_inv` counts the frames a ship is inverted. The engine tests fly `tests/fixtures/l01.js`, the first version of level 1.

**V1.14.1** adds the S moment: `STY.T.aura` (length, boosts, meter left over), lit by `light()` in `style.js`, drawn by `LOOK.aura` from the ship's own outline. In `music.js`, `KEY` retunes the Broken Belt recording for every level without its own, `BLEND` holds the fade times, and `heroBar()` picks the bar of Galiant's theme that has the level's current chord.

**V1.14.2** adds `music_belt_machines`, the Harvesters' layer of the Broken Belt (`python3 comp.py machines`). `MACH` in `music.js` says from which bar of the loop the machines take over, how far the other loops step back (`dip`) and how loud they stay under Galiant's theme.

**V1.14.3** replaces the machine layer of V1.14.2 (gone, with its file) with the heavy loop in ordinary fights: `RIFF` in `music.js` says from which bar of the sixteen the guitars take over.

**V1.15.0** gives `l05` and `l04` their own recordings (`python3 comp.py throne` and `shadow`). A set in `REC` with a level's id is that level's song; it is recorded in the key and speed `KEY` names, so Galiant's theme can join it. The heat `scene` only plays when a level asks for it, and `ACT.tune()` picks the music of the chase.

**V1.16.0** adds `skin.js` (module `SKIN`). `bake()` works out everything from a drawing once: panels from the black lines, a height map, four light pictures (two are blended for any angle), lamps from the brightest saturated colours, a pulse, wear. `SKIN.over()` draws it on top of a ship, `SKIN.cut()` keeps it to the parts a ship still has, `JET` lists where the engines are, `T.sun` is where the light comes from. `SKIN.warm()` prepares the ships of a level before it starts.

**V1.16.1** adds `HALF` in `skin.js`: the joints of a ship (outline, pivot, what moves it), mirrored for the other side. `SKIN.show()` draws a ship with its moving parts, `SKIN.doll()` does it for the film (`intro.js`) and the home screen (`ui.js`). `SKIN.S.slow` is raised by `perfWatch()` when the frame rate stays low.

**V1.17.0** adds `model.js` (module `MDL`): ships modelled in 3D and rendered to picture sheets beforehand. Columns are the lean, rows are the wings (wide to tight) times six light directions; `draw()` picks the cell and blends the two nearest lights. The gun is a layer under the hull (`Comet3D_guns.webp`), with kick, spin and swap. Set `MDL.S.on = false` to compare with the drawings. `tools/model` has the scripts that built the model (`model.py`), rendered it (`bake.html`, `bake.mjs`) and packed the sheets (`pack.py`); they are not part of the game.

**V1.18.0**: the Vengeance and the Retribution in `model.js`, sizes up one step (`ST.T.size`), with `ST.T.hurt` / `ST.hurtW()` keeping what can be hit as it was. The whole Retribution is one picture; with parts missing `layers()` builds it from `Retribution3D_parts.webp` (upper parts only, the lower ones are mirrored). `tools/model`: `shiplib.py` (plates and solids from a drawing), `venge.py`, `retri.py`, `model.py` (Comet), then `bake.html` + `page.mjs` + `bake.mjs` and `pack.py`.

**V1.19.0** adds `gear.js` (module `GEAR`): turrets, launchers, eyes, missiles, mines, beacons, the hook, crates and the gate, rendered beforehand from `tools/model/gear.html` (`PG=gear.html node gearbake.mjs`, then `gearpack.py`, which prints the `AT` table). `ON` says what sits where on each drawing (fractions, nose at 0) and which `kit.js` part carries it. `dress()` draws them after the ship, `stamp()` puts them on a piece that broke off. The gun tower is a rendered picture (`Turret3D.webp`) on the same page as the old code drawing, so its barrels break in the same places.

**V1.20.0**: the opening is a video (`assets/Opening.mp4`, 16 s, 720p, no sound: `intro.js` plays the sounds and draws the name live on top). `INTRO` loads it muted and inline; if it cannot play or gets stuck, the old live film takes over. The service worker answers range requests out of the cache so it also plays offline. How it is made (`tools/model`): `dread.py` gives the drawing of the Dreadnaught a body (a union of balls along the middle of every bone), `dreadnaught.js` builds it with teeth and eyes, `planet.py` paints the world, `film.html` holds the shots as a function of time, `PG=film.html node frender.mjs` renders the frames and `grade.py` adds the lens and encodes.

Chemistry (1.21.0): `react.js` (`RX`) replaces the ring. `DEF` says what a ship's armor, plates and core are, `CHARGE` which part is charged during which attack, `BOMB` which parts explode. `before(e, b)` runs ahead of the damage (wrong gun, ricochet, fade), `after(...)` behind it (armor, insides, pops), `broke(...)` when `KIT` loses a part, `rip` / `toss` / `slam` are the hook's side, `blast` is every explosion. To give another enemy the full set, add it to `DEF` with plates drawn on its picture. `learn.js` (`LRN`): `power()` is the level's fixed strength (`T.per` a level, or `learn` on the level), `used()` counts habits, `decide()` picks what they know; habits are kept in the story save (`know`). `lab.js` (`LAB`): the test lab. Every version, rewrite `NOW` (title, list, ships, switches) for what is new.

The Dreadnaught (1.22.0): `dread.js` (`DRD`). `S.hands` are stuck hands (their `ref` is an anchor the hook can hold), `inhale` / `eat` / `choke` the mouth, `winding` / `spark` / `nova` the heart, `bones` + `homeStep` the parts that fly home (`KIT.restore`), `phase` what changes when one begins, `status(e)` the words under the boss bar. Numbers in `DRD.T`. The attacks themselves (`slam`, `gaze`, `inhale`, `heart`) are in `foes.js` like all others, and `is(e)` is false while it hunts you in `l05`. `HUD.bossBar` works outside levels too. `LOOK.sprite` keeps ships over 400 units in at most four sizes.

The Prometheus (1.23.0): `prom.js` (`EYE`). A drone with `_guard` flies the ring instead of thinking (`guard`), `wires` are the arcs, `short` the chain reaction, `_hot` a live one on the loose. `snap` breaks a claw, a piece with `_blade` cuts on and comes home (`bladeStep`). `call` / `bolt` / `over` / `burst` are the storm; the level's own lightning counts too. Attacks `fence`, `snatch`, `storm` are in `foes.js`; `SIG` there says which attack each phase of a boss is about. A kit part with `lock: true` only breaks by its own trick.

The Dominion (1.24.0): `dom.js` (`DOM`). `is(e)` is a Dominion that is a boss (or `_tricks`, the lab). `ships.js` asks `pick` for an attack before its own rotation and hands these to `run`; `ATK` has their timings. `swollen` / `blow` / `rip` / `rocket` are the pods, `S.tow` the line (`cut`, `tearNose`), `lens` / `turn` the ray. `tough` and `floor` keep the heart alive until the last phase.

The small ones (1.25.0): `small.js` (`SML`). `wreck(e)` is asked by `KIT.shatter`: a Raptor whose last hit was heat, cut or slam goes into `S.fly`. `racked` / `launch` are the Rouge's pod (`_rack` missiles left). `beam(e)` is a Healer's patient; `backfire`, `snip` and `heals` are what a spark, a blade and you do to it.

## V1.26.0: Play, three saves, the map, the simulator
- `ui.js`: title button **Play** → Story (three slots, map) or Practice. `S.view` is `play`, `slots`, `map` or `practice`.
- `level.js`: save slots (`useSlot`, `peek`, `eraseSlot`; slot 1 is the old key), missions open one at a time (`isOpen`), `arena`, `after`, `skin`, `guns`, `alone`, `outro` in level files.
- `map.js` + `levels/act1_map.js`: the Kestrel map, places, who holds them, news.
- `cut.js` + `levels/act1_scenes.js`: cutscenes in rooms with silhouettes. All the words are in the second file.
- `sim.js` + `levels/l00.js`: the simulator mission, its lessons and the board.
- `allies.js`: enemies marked `_raid` target civilians (`civ: true`) until the player hits them.

## V1.27.0: First Flight and Lantern
- `job.js`: missions that are more than fights: `rings` (and the race with Badger), `learn` (a new gun), `scan` (the patrol), `rescue` (boats that leave a station). Guns are handed out with `give`.
- `levels/l08.js` First Flight, `levels/l09.js` Lantern. Who got away is saved in `story.l09` of the save slot.
- `tools/model/station.html`, `stationbake.mjs`, `stationpack.py`: the two stations and the three civilian ships.
- `cut.js`: rooms `bay` and `patrol`, more people. A shot can be a function, so a scene can depend on what happened.

## V1.27.1: fixes
- `music.js`: scenes between missions, and the card after one, have the quiet song. Scenes inside a level drop the fight at once.
- `touch.js`, `cut.js`: every held control lets go when a scene, the end card or a new level starts.
- `intro.js`: the film is fetched whole and held until the page has loaded, then plays in full.

## V1.28.0: Simulator 5
- `rival.js`: counts how the player fights (`save.me`), and an enemy (`Echo`) that flies with those numbers, dodges and parries the guns it has seen most, replays the player's last six seconds and rallies shots.
- `levels/echo.js`: the mission. `secret: true` levels have no order, are not part of the act and open when `RIV.open()` says so.
- `cut.js`: the `report` set draws the flight report from the real numbers.

## V1.28.1: the rival's ship
- `rival.js`, `model.js`: the hero models can be drawn in another hue, with a gun of their own.

## V1.29.0: Two of you
- `duo.js`: everything the player and Badger do together. The ring (`DUO.S.m`), `press()` (Crossfire at 50, the merry-go-round at 100 on something big), passes, the slingshot (he is a hook anchor, `DUO.anchor`), and `save()`, which `story.js` asks before the player dies. `DUO.state()` is `on`, `down`, `gone` or null.
- New action `duo` in `data.js`, new phone button `stDuo` in `touch.js`.
- `rival.js`: `trick()` makes every repeated trick worth less, `rope()` answers the hook.

## V1.30.0: The rest of Act 1
- `rooms.js`: more sets for `cut.js` (mess, brief, lockers, town, galaxy). `CUT.K` are the drawing helpers, `CUT.FRONT[set]` is drawn in front of the people. The words are in `levels/act1_scenes.js`.
- `act_end` plays after Bone Throne and depends on the story save (`story.haven`, `story.rescued`).
- `terrain.js`: rock towers are painted a few rows per frame, the closest first (`TER.tops`, `TER.paintSome`). `skin.js` `needs()` now knows allies, boats and the hunter.
- `music.js`: `film` (loops for scenes, `music: "warm"` or `"cold"` on a shot) and `music_act_end`, a piece that is played once in time with the last shot (`tools/music/comp.py end`). Rooms have a sound (`CUT` AMB, `snd.js` room/holo/rain).

## V1.31.0: The lost recorders
- `box.js` (BOX) and `levels/act1_boxes.js` (the words and where they are). Kept in the story save as `box`. `BOX.info`, `BOX.play` for the map, `BOX.ready()` when all eight are found and the act is over (scene `eight`).
- `rooms.js`: the `tape` set. `levels/l07.js` has a room that is on no map.

## V1.31.1: Checks
- `skin.js` forgets cut pictures nobody used for ten seconds, and everything of the last mission when a new one starts. `game.js` `audioWake()` handles suspended and interrupted audio.

## V1.31.2: Safari
- All missions, the map and the scenes were run in WebKit (WebKitGTK 2.52). Text in `cut.js` is written large and scaled down, because WebKit rounds the widths of tiny letters.

## V1.32.0: lights out (test lab only)

- `dark.js` (NOX): a black picture at a fifth of the size with holes in it, stretched over the world once a frame; `NOX.on(k)`, `NOX.S.head`, `NOX.flash(x, y, r, t)`. Light comes from the headlight, shots, balls, devices, beams, explosions, telegraphs and hits; enemy eyes are drawn on top.
- An experiment for Act 2: no mission uses it. Starting a mission always switches it off.
- About 0.7 ms per frame on the test machine.

## V1.32.1: take your story with you

- `carry.js` (CARRY): one story as a link, a pasted code or a QR code. Squeezed JSON behind the `#`, so it never reaches a server; `clean()` lets only known fields with sane values in. Three saves to choose from, asks before replacing. Also asks the browser to keep the saves (`navigator.storage.persist`, not in Firefox, which would show a question).
- The arcade account save on the server is unchanged and still does not hold the story.
- The team-up banner has an end (`DUO.hinting()`), and the signal meter makes room for it.
- Low Sky's clouds are mixed on a small picture: a frame took 16.7 ms to draw in the test browser and now takes 12.4.

## V1.32.2: light is what they see (test lab only)

- `dark.js`: `NOX.tick()` keeps whether you shine (headlight, shots, boost, dash, a ball or a device next to you) and where you were last seen; `NOX.sees(e, ally)` tells foes.js who a ship goes for (a hanging ball for drones, your last known place for the others), `NOX.lure(b)` the same for missiles, `NOX.struck(e)` the stun for a hit from the dark. All of it returns at once when the light is on, so missions are unchanged.

## V1.32.3: what loads when

- First visit: film, then the files of the first mission (`UI.early()`, during the film), then the story's ships, then the arcade ships, then the offline copy (sw.js registers once the opening is over and the pictures are there, and takes two files at a time).
- Updates: sw.js keeps a file the player already has if its SHA-256 start matches `PRINTS` and the server's copy has the same size. **After changing anything in `assets/` run `node tools/fingerprints.mjs`** (the tests check it).
- `Opening.mp4` is 2.2 MB instead of 4.8 (same size and frame rate, encoded again).
- Measured on one shared line in a test browser, before and now: 4 Mbit/s: film after 7.3 s (before: the older drawn one after 13.9 s), everything for the first mission there after 22 s (57 s). 10 Mbit/s: 3.9 s (12.9 s) and 18 s (36 s).

## V1.32.4: fingers

- `#inGameBack` (Pause) lies above the touch layer in Story Mode. The tests now press it with real taps on three screens (R40).
- The lab's switches fold into one button on touch screens, `NOW.quick` stays outside.
- `perfWatch`: if none of its steps made the frames faster (a battery saver that shows 30 frames), everything goes back to the way it was and stays there.
- Leaving a mission says what really happens.

## V1.32.5: the phone around the game

- `screen.js` (SCR): full screen + landscape from the tap that starts a mission (`gameSettings.full`, on by default on phones only), and a wake lock while flying or watching a scene.

## V1.32.6: notches

- The touch layer ends at `env(safe-area-inset-*)`, the two thumb zones reach past it to the edge of the glass; `SCR.notch()` gives the left inset in game units for the health bar and the rank.

## V1.33.0: THE DARK SUN (first mission of Act 2)

- `levels/l14.js`: the mission. `secret` + `after: "l05"`: opens after Bone Throne, is not one of the ten. `levels/act2_lines.js`: what is said, and the scenes `sun_in` / `sun_out` (drafts, change any line).
- `snuffer.js` (SNF): the Snuffer (roam, hunt, wind, charge, brake, eat, gulp, stun, beam), the lamps, the first meeting, the last fight, the sun behind it. All its numbers are in `T`. It is not in `enemies`: it has its own body, bar and drawing. `SNF.lights()` tells dark.js what shines, `SNF.over()` draws what glows over the dark, `SNF.lab(1)` puts only the fight in the lab.
- `lamp` is a normal action now (L, Back on a pad, `stLamp` on touch), so it can be rebound and moved. It only does something where it is dark.
- Pictures: `tools/model/snuffer.html` (three.js model), `snufferbake.mjs` (renders it), `snufferpack.py` (cuts it, and paints both suns).

## V1.34.0: Act 2, first half

- The arc is Franco's: midpoint Shadow Badger, then the Vengeance, then one long operation against a Sun Eater. The plan is in the story doc, tab "Acts 2 and 3: the plan".
- `act2.js` (A2): what only these missions do. POSTS (`set: { _post }`, `_nap`, `alarm`), FRONTS (`fronts`, allies with `stay`), TRAIL, HIM (Shadow Badger, on top of rival.js) and `friends`. `levels/l11` to `l16`, `act2_map.js`, lines and scenes in `act2_lines.js` (drafts).
- Maps: `GH_MAPS[act]`, `MAP.page()`, `MAP.acts()`. After mission 10 a mission opens when the one before it is done. `first: "Vengeance"` in a level: the ship the story gives you.
- `ST.T.force` (damage per ship: 108, 134, 162) and `ST.T.quick` (Retribution +12% speed).
- Encounters: `after` can be a list, `set: {...}` puts fields on a ship.
- `python3 comp.py badger` renders his song.

## V1.35.0: Act 2, second half

- `eater.js` (EAT): tankers (`set: { _run: x }`, chain blasts), anchors (feed ships near them, hold the shield), the lance (`eater: { lance, from, until }`), `pipes`, cores (`_god` while shut), `escape: { after, t }`, `jump: [[frame, name]]`. Numbers are in `T`. `EAT.lab(1)` turns the lance on in the lab.
- `levels/l17` to `l20`; lines and scenes in `act2_lines.js` (drafts); the scene set `eater` is in `rooms.js`.
- `map: { look: "bone" }` paints a megastructure as the inside of a Harvester thing (terrain.js).
- Escape and the last fight save their own checkpoint again after every death, so dying there never sends you further back.
- Pictures: `tools/model/eater.html` (three.js), `eaterbake.mjs`, `eaterpack.py`.

## V1.35.1: The opening from above

- `assets/Opening.mp4` is filmed again with one camera that only looks straight down (`tools/model/film.html`, shots in `scene`). The ground under it comes from `tools/model/ground.py`; `grade.py` does the light and the encoding.

## V1.36.0: What a hit does

- `impact.js` (IMP): freeze, flinch, debris, thump and camera punch, all from one number, the weight of the hit (1 is about one Precision shot). Numbers in `T`, one entry point per event (`landed`, `killed`, `hurt`, `shot`, `parry`, `dash`, `grab`, `blast`, `part`).
- Freezes use `FX.hold`; `FX.hitStop` in Story Mode now goes through `IMP.freeze`. Budget: about a quarter of the time at the very most.
- `gameSettings.impact` (0 to 1), Settings > Screen. `window.GH_NOFREEZE` turns all of it off for the tests that count frames.

## V1.36.1: Mission 5, told again

- `levels/l15.js`: `moon: {...}`, played by the "The moon" part of `act2.js` (dark, wrecks, signal, the scenes). Its `name` is a getter: THREE PATROLS until he is beaten.
- `story.moon` in the save means the walk was told; delete it to see it again.

## V1.36.2: The Dreadnaught keeps its hands

- `dread.js`: `keeps(e, id)` (arms and skull stay on until phase 3; `kit.js` asks it for shots and for the hook), `owes(e)` (a boss does not leave a phase before its trick was shown, ten seconds at most). Lost arms grow back in phase 2.
- `events.js`/`hud.js`: spoken lines sit under the boss bar (`HUD.S.lowY`).

## V1.37.0: Even motion, new rooms, new songs, new worlds

- `game.js`: `PACE`, `renderAt(a)`, `_storyFrame()`. Logic stays at 60 steps a second; a picture between two steps is drawn between them (`SUB` is true then, and counters that count while drawing must not move). `gameSettings.smooth` is the switch. `perfWatch` needs two bad windows and remembers what it decided (`gh_pace`).
- `stage.js` (new, module `STG`): the stage of the scenes. Rooms are pictures (`assets/set_*.webp`, places in `PL`) with parallax and focus, people are silhouettes with rim light, poses in between and hands, `coverage()` picks the shot for each line. A line can carry a third thing: `{ pose, face, s, close, cam, hold, set }`.
- `levels/act1_scenes.js`, `levels/act2_lines.js`: every scene rewritten, new `belt_out`, `hall_out`, `quiet_out`.
- `music.js`: songs `tide reef sky hall lantern call dark venge road fleet throat` (l02 l03 l06 l07 l09 l13 l14 l16 l17 l18 l19), moods `brief` and `grief`. Made by `tools/music/songs.py`.
- `art.js`: worlds come painted (`assets/planet_<level>_<n>.webp`), rocks are baked from `rock_ground.webp`. `terrain.js`: floors and walls from `tiles_steel.webp` / `tiles_bone.webp`, `ground.pic` for a painted country. `LV.ready(key)` fetches all of it while you look at the mission on the map.
- `tools/scenes`, `tools/planets`: how all of these pictures are made.

## V1.38.0: Not just fights

- `mid.js` (new, module `MID`): four jobs for the middle of a mission, used like the ones in `job.js` (`job: "chase" | "power" | "fall" | "bombers"` in an encounter, see the top of the file). In `l01` (`run`), `l02` (`wake`), `l03` (`fall`), `l06` (`bomb`); the later encounters moved and the S and P times went up. `MID.demo(kind, x, y)` for the test lab.
- `levels/notes.js` (new): Galiant's notebook, one page per mission, drafts to rewrite. `UI.open("notes")`, read pages in the save (`read`). Pictures: `tools/scenes/notepics.mjs`.
- `look.js`: brushes for every effect: `tracer`, `beam`, `shock`, `zone`, `lane`, `puffs`, `ghost`. A shape is counted once (`maskOf`), a colour is two strokes (`dye`). `skin.js` `burn()` is engine fire. `react.js` `hole()` is what you see under an open plate.
- `events.js`: a talk waits for the one before it (`S.wait`), and what belongs to a part that is over is not said.
- `level.js` `target()`: the nearest ship and how many are left.

## V1.39.0: Cut the lines

- `mid.js`: a fifth job, `lines` (in `l04`, encounter `lines`; everything before it moved down by 2600), and `panes: [[x, y, w, h]]` in a level: glass that can be shot out (`l07`).
- `art.js`: rocks are made in a worker (`worker()`, the text of `stone()` runs there) and kept by mission (`made`). `LV.early(key)` starts it from the map, `LOOK.early(key)` does the sky and the brushes. Without workers it falls back to the old way. Painted worlds are not worked out a second time any more.
- `look.js`: `hits()` and `deaths()` draw the old marks of `game.js` with the new brushes.
- `events.js`: a talk can have `now: true` (does not wait) or `wait: frames`.

## V1.40.0: Catch

- `mid.js`: a sixth job, `catch` (`parts`: the names of what is thrown), in `l16` after `e2`; the later encounters moved by 2200.
- `stage.js`: the near arm is lit on its own layer and fades into the shoulder, `cloth()` breaks up the light, `tin()`, `boatPic()`, `tapeOn()` are the new props. `rooms.js` `shards()`: the Sun Eater in seven pieces.
- `hud.js` `mission()`: the name of a mission in its first seconds. `events.js` `ask()`: an option can have a picture (`assets/choice_*.webp`). `story.js` `edges()`: the end of the map.
- Pictures of the notes taken again.

## V1.41.0: Badger's list

- `dare.js` (module DARE) and `levels/dares.js`: one dare per mission (`ev` + `n`: something the style meter hears, or `no`: something that must not happen). Open after First Flight, saved in `dares`, 3 P each, once. Ten of them unlock `streaks` (`model.js` draws the player's Comet from Badger's sheet).
- `pilot.js` (module PILOT): the pilot's record in place of the Account page, and the page of the list next to Galiant's notes.
- Scenes: `view: "front" | "back"` for people (`stage.js` `facing()`), `over: ["BADGER", "GALIANT"], side: 1` on a line for a shot over somebody's shoulder, the set `front` (Blender, `tools/scenes`) with `mirror`, and `set: { set, cast }` on a line to cut to another angle. Hologram titles fade out in close-ups.
- `look.js` `aim()`: one look for everything that aims (snipers, the Dominion's ray and hook, the Snuffer, the Sun Eater, the rival).
- `sim.js`: a new backdrop and glass for the simulator missions. `story.js`: a sky for the practice arenas. `hud.js`: a mission fades in out of the jump.

## V1.42.0: in the round

- `tools/model/foes.py`: 20 ships as 3D models, built over the drawings (the originals are kept in `tools/model/drawings`). `foebake.mjs` photographs them from above at up to 7 leans and with the light from 6 sides, `foepack.py` and `dompack.py` pack the sheets. The drawing in `assets/` is now a still of the same model.
- `model.js` `FOE3` (by the name of the drawing) and `foe()`: the ship as it is lit right now. `skin.js` uses it as the base picture and paints only the glow and the damage on top. `loadFoes(level)` unpacks what a mission needs and drops the rest.
- `ships.js` `litOf()`: the Dominion piece by piece, with the bare frame under the plates (`SH_DOMINION_3D`). A piece is painted again only when the light or its plate changed.
- The Dreadnaught has a sheet of its own light (`Dreadnaught3D_fx.webp`): the veins, and the red around it.
- `react.js`: what lies under a torn plate is painted once, also before its tiles are loaded.
- `lab.js`: SUN, SHIPS (3D or flat) and DREADNAUGHT; the older switches fold behind MORE.

## V1.42.1: after the round

- `model.js`: `filesOf()` also knows what a script brings in (the Dreadnaught at Haven); nothing is unpacked bigger than it is painted (`foeNeed`); the Dreadnaught's two lights and its aura are kept as one picture until the light has moved.
- `skin.js`: a flame starts round; nozzles of the Dreadnaught where they are on the model. `duo.js`: the tip is shown twice a mission at most.

## V1.42.2: the scenes run

- `stage.js`: a cap on how big and how often a person is painted (`PT`), one per frame; blurred rooms and cloth are made before the scene needs them.
- `cut.js`: `pace()` measures the time between pictures and lowers the tier when a scene is slow. `game.js`: nothing behind a scene is drawn.

## V1.43.0: faces

- `folk.js` (new): a small WebGL2 renderer for the people in the scenes, without a library. Skeleton, shadows on themselves, the light of each room (`LIGHT`), poses (`ARM`), where they look, and faces painted live on the texture (`FACE`). The rooms were built with one camera, and the people stand in front of the same one.
- `assets/folk_*.bin`, `.webp`: 18 people, about 160 KB each. Made in `tools/folk` (`cast.py -g`, then `pack_game.py`).
- `levels/moods.js` (new): which face goes with which line.
- `stage.js`: `crew()` and `folks()` hand the people to `folk.js`; `cover3()` is the camera when there are faces. The crowd is painted eight times a second on its own picture. Without WebGL2 the old shapes are still there.
- `rooms.js`: the recordings are video (`R.tape`, `F.tape`).
- `load.js` (new): the loading screen. After a quarter of a second of waiting, never before; missions use it too.

## V1.43.1: one scale

- `folk.js`: everybody has a height in metres (`TALL`) and stands on the floor of the room at that size; before, the scene said how big they were in the picture. They turn all the way into a walk and back out of it, and the head and body turn further to whoever they talk to.
- `stage.js`: `walkAt()` (steps as long as the way they make), `see` in a scene (what they look at when nobody talks), ships are `ships: ["comet"]` instead of a drawing stood on its tail.
- New rooms: the hangar (23 m wide), the counter of the mess, and one cockpit model for both angles (`pit()` in `tools/scenes/sets.py`). `tools/scenes/ships3.py` renders the 3D ships into the rooms.
- Long Shadow: no Tempest to take over. In Act 2 and in practice nothing changed.

## V1.44.0: Act 3, the first half

- `eld.js` (module ELD): the Eldritch. Types live in `FOE.EXTRA`, not in `ENEMIES`, so arcade never picks one. `war: true` on a level: Harvesters and Eldritch fight each other (`ELD.foe()`), what a Grasper holds long enough changes sides (`ELD.turn()`).
- `act3.js` (module A3): what only these missions have. `map.air` (rain, ash, spores, dust, lightning), `dawn` (daylight that follows you, towers of rock give shade), `hunter` (he crosses the screen, then a short fight on top of `rival.js`), `takes` (something takes the boss at 62%), and the Root. The Root remembers its phase after a death.
- `ten.js` (module TEN): the big arms. Lane or slice first, then the arm, then its eye. Shoot the eye out and it is nailed down.
- `sol.js` (module SOL): WebGL2 for the sun with the face, the arms, small planets and the SuperNova. Without WebGL2 `sun.js` draws pictures of them instead (`SunShut.webp`, `SunOpen.webp`, `NovaTop.webp`).
- `sun.js` (module SUN): mission 25. You fly the SuperNova: a fixed view 1080 units high, six guns of its own, thirteen parts instead of health (`PARTS`, `lose()`, `hook()`). Every part of the fight is a checkpoint. `tunnel.js` (module TUN): the way out through the ship.
- Levels `l21` to `l25`, `levels/act3_lines.js`, `levels/act3_map.js` (`eaters`: the strip with the days). The name of `l25` changes when you have seen why.
- Music: `rain`, `both`, `dawn` and `sun` in `tools/music/songs.py`; `sun` has a sixth loop, `escape`.
- Tools: `tools/model/eld.py`, `eldbake.mjs`, `eldpack.py`, `nova.py`, `novabake.py`, `tools/planets/land.c` and `gas.c`.

## V1.44.1: the Root fights alone

- `act3.js`: the Root no longer calls Leeches, and whoever is left from the fight before is taken out when it wakes up.

## V1.44.2: the sun fight from further away

- `sun.js`: `ZO` is how far back the camera is while you fly the SuperNova (1.7 times what it was). `vh()` is the height of the view in its own units; prompts on the glass keep their size.
