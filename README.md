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
