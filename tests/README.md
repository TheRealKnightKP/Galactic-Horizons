# Tests

Smoke tests that drive the game in headless Chrome. Needs Node 18+.

```
npm i -D playwright
npx playwright install chromium
node tests/smoke.mjs
```

Set `CHROME_PATH` to use an installed Chrome instead. The script starts its own local server, so nothing else has to be running. It prints PASS or FAIL per check and exits with code 1 if anything failed.

It covers: the frame guard, every ship against waves 1, 5, 12, 22 and 30, Descent aim and levels 1 to 15, the card conditions, Infinite mode up to wave 100, Universe start, the F3 debug overlay, pause and settings, handling data and movement per ship, the keyboard action map, press buffering, the rebinding data, and a fake gamepad (stick, aim, buttons, deadzone, menu walking, the confirm box) including a full controller run of wave 1 from the login screen. Step 4 adds the effects layer (fx.js): every effect's off switch under quality Low, the particle pool caps, damage numbers (modes, crits, merging), damage identical to the raw damage code, shield-break burst, hit-stop and its cooldown, boss slow-mo, the shake slider, muzzle, boost, missile, overheat, dodge and block effects, a unique aura per special for all 15 ships, pause and menu clearing, the saved effect settings, fights on every quality, and the Descent threat arrows. Step 5 adds combat depth (combat.js): every hit zone sits on opaque pixels of the real sprite (all Dreadnaught frames too) and follows position and rotation, collision reach to the far end of a ship, weak point x1.6 only with the shield face down (exact against the raw damage code), engines, gun mounts and special systems (effects, respawn, paid skill score), the five statuses (burn, slow, disable, mark, corrosion) and Ping marking, mines (arming, fuse, chain blast, shot mines, kill credit, cap 28), shrapnel (cap 48), risk and reward caches, damage stacks and the skill score, one behaviour per enemy type, a per-shot telegraph audit for every enemy type, the Dreadnaught beam warning with the player standing in a gap, the time-to-kill table against its targets, waves 1 to 5 unchanged, every debug scenario, and drawing on Low and High.

`gameLoop()` catches frame errors on purpose so the game never freezes. The tests therefore read `window.__ghErrors` (count and last message) instead of relying on exceptions.
