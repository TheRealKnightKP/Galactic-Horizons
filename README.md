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

Story Mode (the main menu entry since 1.12): WASD move, the mouse is the crosshair and the only aim, click/Space fires, right click or X is the alt fire, E parries, Q or the mouse wheel cycles the gun mode (1 to 4 pick one), Shift dashes, C toggles boost. On a pad the right stick moves the crosshair, RT fires, LT is alt, RB parries, Y swaps mode, B dashes, LB toggles boost. On a phone: stick and SWAP on the left, aim pad, DASH, FIRE and PARRY on the right; hold DASH to toggle boost, press FIRE twice quickly and hold for the alt. The four gun modes (Precision, Burst, Missile, Utility) are defined in `guns.js`. Arena, Universe and Base are hidden; open the page with `?legacy=1` to show their buttons.

Modular ships (1.12.3, Story Mode only): the Dominion is built from parts. `ships_dominion.js` is generated data, the ship's art traced from `assets/EnemyDominion.png` into vector rings (15 parts plus 12 gun mounts); `ships.js` (module `SH`) pre-renders each part to its own canvas, tests shots against the exact part outlines, breaks parts off into debris, and runs the part guns (a director picks one attack at a time: wind-up, burst, gap). The shield soaks first, then the part under the shot takes the hull damage, and the heart (under the ribcage) kills the ship. Arena, Universe and Base keep the flat sprite and the circular hit zones in `combat.js`.

Style, ranks and checkpoints (1.12.4, Story Mode only): `style.js` (module `STY`) is the style meter. Mode swaps, clean parries, part and weak-point kills, alt-then-primary combos, overload dodges and kills feed it, repeating the same action pays less, it decays faster at higher ranks (and twice as fast when you stand still), and getting hit costs 18% plus 30 points. The ranks run D C B A S SS SSS G, and each rank held adds damage, reload and cooling, Momentum gain and dash recharge. `level.js` (module `LV`) is the test level: three minutes of timed survival in six groups, then the Dominion. A checkpoint is saved after each cleared group. Dying costs the style meter and Momentum and sends you back to the newest checkpoint, which is then used up, so the next death goes one further back (down to the level start); kills and earned style roll back with it, the clock keeps running, and deaths are counted. The end screen grades time, kills and style, gives an overall rank, and a P rank for all S with no deaths. The main menu has level buttons plus a free playground row (spawn button, no grading). Guns: Burst's primary is each hero's own old cannon, Vengeance shots are all red, missiles are slower, and rapid fire does 2/3 damage with less penetration; held past overheating it goes critical (three red flashes) and explodes unless you dash through the blast. All numbers in `style.js`, `level.js` and `guns.js` are placeholders to tune.

The combo system (1.12.4.1, Story Mode only): weapons now act on each other. Every breakable Dominion part carries an armor plate (`plate` 0..1 on the part state in `ships.js`) over a pre-rendered stripped underlayer (`layerOf` picks the plate, the underlayer, or a cached composite with holes punched into the plate). The plate soaks `PLATE_F` (1.5) times the part's own HP before the part takes damage, and the points it soaks are refunded to the ship's global HP. The Charge shot (`armorStrip` 5) wears plates 5 times faster. Rapid fire bullets carry `_open`: they do zero hull damage to anything still armored (plated Dominion part, or a generic ship with armor above 0), but still damage shields and bare parts. A Healer re-plates the Dominion at `replate` 0.0012 per frame; stripped plates never come back otherwise, so the level boss now arrives with a Healer escort (27 ships in the level). Cluster missiles are electric: `GN.shock` sets `e._elec` and every shield face counts as down while it runs (the stored shield value is untouched). Burst's alt is a sticky ball (`_ball`): it flies 200 px, stops, and stays for the hero's `ball` frames (max 3), and an enemy touching it sets it off. `GN.trace` bends a hitscan or Charge shot at every ball it crosses (to the next ball within 520 px if there is one, else the nearest enemy within 1000 px), consuming the balls and adding `bonus` x balls to the damage. Missiles within 110 px of a ball orbit it (max 4 per ball) and a shot through the ball pops them onto the target. An Overload with a player missile near it goes off huge (radius x1.6, damage x2). Per hero (`COMBO` in `guns.js`): Comet is quick, Vengeance heals 2% of its max HP per ball in a landed chain, Retribution hits harder and its balls blow wider. Grapple-hook combos wait for R6. Chains, strips and shocks feed the style meter. All numbers are placeholders to tune.

Weapon wheel (1.12.4.2, Story Mode only): the `swapMode` action is a hold action now. `GN.wheelTick` opens a wheel at the pointer when it goes down, hovers the slice the pointer is dragged toward (up, right, down, left = modes 1 to 4, 22 px dead zone) and switches on release; a tap of 14 frames or less with no drag still cycles to the next mode. Touch feeds its finger through `GN.wheelPtr`. `GN.drawWheel` draws it from `ST.drawHUD`, with a canvas icon per mode.
