# Tests

Smoke tests that drive the game in headless Chrome. Needs Node 18+.

```
npm i -D playwright
npx playwright install chromium
node tests/smoke.mjs
```

Set `CHROME_PATH` to use an installed Chrome instead. The script starts its own local server, so nothing else has to be running. It prints PASS or FAIL per check and exits with code 1 if anything failed.

It covers: the frame guard, every ship against waves 1, 5, 12, 22 and 30, Descent aim and levels 1 to 15, the card conditions, Infinite mode up to wave 100, Universe start, the F3 debug overlay, pause and settings, handling data and movement per ship, the keyboard action map, press buffering, the rebinding data, and a fake gamepad (stick, aim, buttons, deadzone, menu walking, the confirm box) including a full controller run of wave 1 from the login screen. Step 4 adds the effects layer (fx.js): every effect's off switch under quality Low, the particle pool caps, damage numbers (modes, crits, merging), damage identical to the raw damage code, shield-break burst, hit-stop and its cooldown, boss slow-mo, the shake slider, muzzle, boost, missile, overheat, dodge and block effects, a unique aura per special for all 15 ships, pause and menu clearing, the saved effect settings, fights on every quality, and the Descent threat arrows.

`gameLoop()` catches frame errors on purpose so the game never freezes. The tests therefore read `window.__ghErrors` (count and last message) instead of relying on exceptions.
