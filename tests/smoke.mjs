// Galactic Horizons smoke tests.
//   npm i -D playwright && npx playwright install chromium
//   node tests/smoke.mjs            (set CHROME_PATH to use an installed Chrome)
// Starts its own static server, drives the game headless, prints PASS/FAIL, exits 1 on any FAIL.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(e.message));
await page.goto(`http://localhost:${port}/index.html`);
await page.waitForTimeout(1200);

const results = [];
const report = (name, ok, detail = '') => { results.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (!ok && detail ? '  ' + detail : '')); };

// Everything below runs in the page. gameLoop() now swallows frame errors on purpose,
// so a test must look at window.__ghErrors, not only at thrown exceptions.
const out = await page.evaluate(async () => {
  const R = [];
  const add = (name, ok, detail = '') => R.push([name, ok, detail]);
  const errs = () => (window.__ghErrors ? window.__ghErrors.count : 0);
  const lastErr = () => (window.__ghErrors ? window.__ghErrors.last : '');
  let rafCalls = 0;
  window.requestAnimationFrame = () => { rafCalls++; return 0; };
  window.confirm = () => true; window.alert = () => {};
  loginGuest(); enterArenaMenu();
  const clearInput = () => { for (const k in keys) keys[k] = false; mouse.down = false; };
  const drive = (frames) => {
    for (let f = 0; f < frames; f++) {
      if (f % 25 === 0) for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) keys[k] = Math.random() < 0.5;
      mouse.down = true; mouse.x = (player.x || 0) + 200 - (window.camX || 0); mouse.y = (player.y || 0) - (window.camY || 0);
      gameLoop();
      if (state === 'gameover') break;
      if (typeof cardPending !== 'undefined' && cardPending) break;
    }
    clearInput();
  };
  const hideOverlays = () => { if (typeof cardPending !== 'undefined') cardPending = false; document.querySelectorAll('[id*=card],[id=wavesConfirm]').forEach(n => n.style.display = 'none'); };

  // 1. Frame guard: a throwing update must not stop the loop.
  {
    const orig = updateEnemies; const e0 = errs(); const r0 = rafCalls;
    infiniteMode = false; setPlayerShip('Starlight'); currentWave = 0; nextWave();
    updateEnemies = () => { throw new Error('boom (test)'); };
    let escaped = false;
    try { gameLoop(); gameLoop(); gameLoop(); } catch (e) { escaped = true; }
    updateEnemies = orig;
    add('frame guard: error does not escape gameLoop', !escaped);
    add('frame guard: error counted', errs() - e0 >= 1, 'count +' + (errs() - e0));
    add('frame guard: next frame still scheduled', rafCalls - r0 >= 1, 'rAF calls ' + (rafCalls - r0));
    const e1 = errs(); drive(60); add('frame guard: game runs normally afterwards', errs() === e1, lastErr());
    hideOverlays();
  }

  // 2. Ship x wave sweep.
  {
    const e0 = errs(); const bad = [];
    const waves = [1, 5, 12, 22, 30].filter(w => w <= WAVES.length);
    for (const name of Object.keys(SHIPS)) for (const w of waves) {
      const before = errs();
      try {
        infiniteMode = false; if (!ownedShips.includes(name)) ownedShips.push(name);
        playerLoadout.ship = name; setPlayerShip(name); currentWave = w - 1; state = 'menu'; nextWave();
        if (String(state).includes('Cutscene')) for (let i = 0; i < 420 && String(state).includes('Cutscene'); i++) gameLoop();
        drive(150);
        for (const v of [player.x, player.y, player.hp, player.shields]) if (!isFinite(v)) bad.push(name + '@w' + w + ' NaN');
      } catch (e) { bad.push(name + '@w' + w + ' ' + e.message); }
      if (errs() !== before) bad.push(name + '@w' + w + ' ' + lastErr());
      hideOverlays();
    }
    add('ship x wave sweep (' + Object.keys(SHIPS).length + ' ships x ' + waves.length + ' waves)', bad.length === 0 && errs() === e0, bad.slice(0, 3).join(' | '));
  }

  // 3. Descent: aim fix + levels 1..15.
  {
    const e0 = errs();
    startDescent(); document.getElementById('wc_yes').click();
    for (let i = 0; i < 20; i++) gameLoop();
    player.x = 1800; player.y = 1200; player.vx = 0; player.vy = 0; enemies = [];
    for (let i = 0; i < 40; i++) gameLoop();
    mouse.x = player.x + player.w / 2 - camX + 300; mouse.y = player.y + player.h / 2 - camY;
    gameLoop();
    const ang = player.targetRotation;
    add('descent aim: cursor right of ship aims right', Math.abs(ang) < 0.3, 'angle ' + ang.toFixed(2) + ' rad');
    drive(600);
    for (let lv = 2; lv <= 15; lv++) {
      if (state === 'gameover') { startDescent(); document.getElementById('wc_yes').click(); }
      descentLevel = lv - 1; advanceDescentLevel();
      for (let i = 0; i < 400 && warpBlocksPlay(); i++) gameLoop();
      drive(200);
    }
    endDescent();
    add('descent levels 1-15', errs() === e0, lastErr());
    add('descent leaves no state behind', window.gameMode !== 'descent' && !descentActive, 'mode ' + window.gameMode);
  }

  // 4. Card conditions that used to be always true.
  {
    state = 'menu'; infiniteMode = false; setPlayerShip('Starlight'); currentWave = 4; nextWave(); hideOverlays();
    let b = null;
    for (let i = 0; i < 900 && !b; i++) { gameLoop(); if (enemyBullets.length) b = enemyBullets.find(x => !x.visualOnly); }
    if (!b) add('card conditions: found an enemy bullet', false);
    else {
      resetConditionProgress();
      add('card conditions: start true', conditionMet({ id: 'flawless' }) && conditionMet({ id: 'nocover' }));
      player.hp = player.maxHp = 1e7; player.dodgeBase = 0; player.dodgeIFrames = 0; player.specialActive = false;
      debris = [{ x: player.x, y: player.y, w: 20, h: 20, dead: false }];
      const mk = () => Object.assign({}, b, { damage: 5000, visualOnly: false });
      for (let i = 0; i < 6; i++) { player.dodgeIFrames = 0; applyDamage(player, mk()); }
      add('card conditions: damage near debris fails "nocover"', conditionMet({ id: 'nocover' }) === false);
      add('card conditions: zeroed shield face fails "flawless"', conditionMet({ id: 'flawless' }) === false);
      debris = [];
    }
    clearInput(); hideOverlays();
  }

  // 5. Infinite to wave 100.
  {
    const e0 = errs(); state = 'menu'; infiniteMode = false; startGame(true); document.getElementById('wc_yes').click();
    for (const w of [1, 10, 25, 40, 60, 100]) { currentWave = w - 1; infiniteMode = true; setPlayerShip('Starlight'); nextWave(); drive(150); hideOverlays(); }
    add('infinite mode to wave 100', errs() === e0, lastErr());
  }

  // 6. Universe start.
  {
    const e0 = errs(); state = 'menu'; window.gameMode = 'arena';
    const world = await createNewWorld('smoke'); startUniverseMode(world); drive(400);
    add('universe start and play', window.gameMode === 'universe' && errs() === e0, lastErr());
  }
  // 7. Pause, game clock, state table.
  {
    window.gameMode = 'arena'; state = 'menu'; infiniteMode = false; setPlayerShip('Starlight'); currentWave = 0; nextWave(); hideOverlays();
    for (let i = 0; i < 90; i++) gameLoop();
    add('clock: wave start frame set when the wave starts', conditionProgress.waveStartFrame <= frameCount && frameCount - conditionProgress.waveStartFrame < 200, 'start ' + conditionProgress.waveStartFrame + ' now ' + frameCount);
    add('pause: allowed during a wave', canPause());
    pauseGame();
    add('pause: flag set and menu visible', gamePaused && document.getElementById('pauseMenu').style.display === 'block');
    const f0 = frameCount, px = player.x, ex = enemies.map(e => e.x + ',' + e.y).join('|');
    for (let i = 0; i < 180; i++) gameLoop();
    add('pause: no game time passes', frameCount === f0, 'frameCount ' + f0 + ' -> ' + frameCount);
    add('pause: nothing moves', player.x === px && enemies.map(e => e.x + ',' + e.y).join('|') === ex);
    add('pause: "fast" condition not eaten by pause', conditionMet({ id: 'fast' }) === true);
    resumeGame();
    for (let i = 0; i < 30; i++) gameLoop();
    add('pause: resume steps again', frameCount - f0 === 30 && !gamePaused, 'delta ' + (frameCount - f0));
    frameCount += 60 * 26;
    add('clock: "fast" fails after 26 game seconds', conditionMet({ id: 'fast' }) === false);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', cancelable: true }));
    add('pause: Esc pauses', gamePaused);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', cancelable: true }));
    add('pause: P resumes', !gamePaused);
    window.dispatchEvent(new Event('blur'));
    add('pause: window blur auto-pauses', gamePaused);
    setState('menu');
    add('pause: leaving the run ends the pause', !gamePaused && document.getElementById('pauseMenu').style.display === 'none');
    pauseGame();
    add('pause: not available from a menu', !gamePaused);
    let warned = false; const w0 = console.warn; console.warn = () => { warned = true; };
    setState('bogus'); console.warn = w0; setState('menu');
    add('state table: unknown state is flagged', warned);
    window.gameMode = 'universe'; state = 'playing';
    add('pause: not available in Universe', !canPause()); window.gameMode = 'arena'; state = 'menu';
  }

  // 8. Settings.
  {
    setVolume(0.3); setMute(true); setQuality('low');
    const saved = JSON.parse(localStorage.getItem('gh_settings'));
    add('settings: saved to this device', saved && saved.volume === 0.3 && saved.mute === true && saved.quality === 'low');
    add('settings: low quality turns glow off', _shadowsEnabled === false);
    setQuality('medium');
    add('settings: medium keeps glow on the player only', _shadowsEnabled === true && _glowFor(player) === true && _glowFor({}) === false);
    setQuality('high'); _shadowsCrowd = false;
    add('settings: high gives glow to everything', _glowFor({}) === true);
    let threw = false; try { playSound('explode'); } catch (e) { threw = true; }
    add('settings: muted playSound is silent and safe', !threw);
    openSettings('top');
    add('settings: screen renders', document.getElementById('settingsMenu').style.display === 'block' && /Volume/.test(document.getElementById('settingsBody').innerHTML));
    closeSettings();
    setVolume(1); setMute(false); setQuality(IS_MOBILE ? 'low' : 'high');
  }

  // 9. F3 debug overlay.
  {
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'F3', cancelable: true }));
    state = 'menu'; _stepPrev = 0; gameLoop(1000); gameLoop(1700);
    const el = document.getElementById('debugOverlay');
    add('F3 debug overlay shows stats', !!el && el.style.display === 'block' && /fps/.test(el.textContent), el ? el.textContent.slice(0, 60) : 'missing');
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'F3', cancelable: true }));
    add('F3 again hides it', el.style.display === 'none');
  }
  return R;
});

for (const [name, ok, detail] of out) report(name, ok, detail);

// ───────────── Step 3: controls and ship handling ─────────────
const out2 = await page.evaluate(async () => {
  const R = [];
  const add = (name, ok, detail = '') => R.push([name, ok, detail]);
  const errs = () => (window.__ghErrors ? window.__ghErrors.count : 0);
  const e0 = errs();
  const approx = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
  const hideOverlays = () => { if (typeof cardPending !== 'undefined') cardPending = false; document.querySelectorAll('[id*=card],[id=wavesConfirm]').forEach(n => n.style.display = 'none'); };
  const fresh = (name) => {
    window.gameMode = 'arena'; gamePaused = false; setState('menu'); infiniteMode = false;
    if (!ownedShips.includes(name)) ownedShips.push(name);
    playerLoadout.ship = name; setPlayerShip(name); currentWave = 0; nextWave(); hideOverlays();
    setState('playing'); enemies.length = 0; enemyBullets.length = 0; playerBullets.length = 0;
    for (const k in keys) keys[k] = false; mouse.down = false; Input.releaseAll();
    player.x = 600; player.y = 300; player.vx = 0; player.vy = 0; player.boosting = false; player.boostTimer = 0; player.boostCooldown = 0;
  };
  const step = () => { frameCount++; updatePlayer(); };
  const key = (code, down = true, repeat = false) => document.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, repeat, cancelable: true }));

  // 10. Handling data.
  {
    const bad = [];
    for (const n of Object.keys(SHIPS)) {
      const h = getHandling(n), d = describeHandling(h);
      if (!(h.friction > 0 && h.friction < 1 && h.accelFrac > 0 && d.overshoot > 1 && isFinite(d.topSec) && h.boostSpeedMult >= 1 && h.boostAccelMult >= 1 && h.boostTurnMult >= 1 && h.controlMode === 'pilot' && h.role)) bad.push(n);
    }
    add('handling: every ship has a usable profile', bad.length === 0, bad.join(','));
    const med = getHandling('Rouge');
    add('handling: medium keeps the original numbers', med.friction === 0.86 && med.accelFrac === 0.20 && med.boostSpeedMult === 2 && med.boostAccelMult === 2.5 && med.boostTurnMult === 1.4);
    const cls = ['light', 'medium', 'heavy', 'subcapital', 'capital', 'supercapital'].map(c => describeHandling(HANDLING_PROFILES[c]));
    add('handling: heavier classes are slower to start and to stop', cls.every((d, i) => i === 0 || (d.topSec > cls[i - 1].topSec && d.coastSec > cls[i - 1].coastSec)), JSON.stringify(cls.map(d => [+d.topSec.toFixed(3), +d.coastSec.toFixed(3)])));
    const quick = ['Comet', 'Vengeance', 'Retribution'].every(n => describeHandling(getHandling(n)).topSec < describeHandling(HANDLING_PROFILES[getShipClass(n)]).topSec && getHandling(n).boostSpeedMult > 2);
    add('handling: Comet, Vengeance and Retribution beat their class and boost harder', quick);
    const l = describeHandling(HANDLING_PROFILES.light), c = describeHandling(HANDLING_PROFILES.capital);
    add('handling: authored seconds come out of the math', approx(l.topSec, 0.08, 1e-6) && approx(l.coastSec, 0.18, 1e-6) && approx(c.topSec, 0.75, 1e-6) && approx(c.coastSec, 0.95, 1e-6));
  }

  // 11. Movement. The reference below is the movement code from V1.11.2, with its constants as parameters.
  {
    const legacy = (P, script, F, K, BA, BS) => {
      let x = P.x, y = P.y, vx = 0, vy = 0, boosting = false, bt = 0, bc = 0; const out = [], acc = P.maxSpeed * K;
      for (const k of script) {
        if (boosting) { bt--; if (bt <= 0) { boosting = false; bc = P.boostCooldownMax; } }
        else if (bc > 0) bc--;
        else if (k.shift) { boosting = true; bt = P.boostDuration; }
        const maxS = boosting ? P.maxSpeed * BS : P.maxSpeed, a = boosting ? acc * BA : acc;
        if (k.up) vy -= a; if (k.down) vy += a; if (k.left) vx -= a; if (k.right) vx += a;
        vx *= F; vy *= F;
        const s = Math.hypot(vx, vy); if (s > maxS) { vx *= maxS / s; vy *= maxS / s; }
        x = Math.max(0, Math.min(GAME_W - P.w, x + vx)); y = Math.max(0, Math.min(GAME_H - P.h, y + vy));
        out.push([x, y, vx, vy]);
      }
      return out;
    };
    const script = []; const rep = (n, k) => { for (let i = 0; i < n; i++) script.push(k); };
    rep(30, { right: 1 }); rep(20, { up: 1, right: 1 }); rep(15, {}); rep(60, { shift: 1, left: 1 }); rep(30, {});
    rep(50, { down: 1 }); rep(80, {}); rep(40, { shift: 1, up: 1, left: 1 }); rep(60, {});
    const run = (name) => {
      fresh(name);
      const P = { x: player.x, y: player.y, w: player.w, h: player.h, maxSpeed: player.maxSpeed, boostDuration: player.boostDuration, boostCooldownMax: player.boostCooldownMax };
      const h = getHandling(name);
      const ref = legacy(P, script, h.friction, h.accelFrac, h.boostAccelMult, h.boostSpeedMult);
      let worst = 0, boosted = false;
      script.forEach((k, i) => {
        keys.KeyW = !!k.up; keys.KeyS = !!k.down; keys.KeyA = !!k.left; keys.KeyD = !!k.right; keys.ShiftLeft = !!k.shift;
        step(); if (player.boosting) boosted = true;
        const r = ref[i];
        worst = Math.max(worst, Math.abs(player.x - r[0]), Math.abs(player.y - r[1]), Math.abs(player.vx - r[2]), Math.abs(player.vy - r[3]));
      });
      for (const kk in keys) keys[kk] = false;
      return { worst, boosted };
    };
    const mediums = ['Rouge', 'Marauder', 'Wasp'];
    const bad = mediums.map(n => [n, run(n)]).filter(([n, r]) => !(r.worst < 1e-9 && r.boosted));
    add('movement: medium ships move exactly like V1.11.2 (keys, diagonals, boost, walls)', bad.length === 0, JSON.stringify(bad));
    const others = ['Starlight', 'Falcon', 'Supernova', 'Bulwark', 'Tempest', 'Nemesis', 'Prometheus', 'Leviathan', 'Dominion', 'Comet', 'Vengeance', 'Retribution'];
    const bad2 = others.map(n => [n, run(n)]).filter(([n, r]) => !(r.worst < 1e-9 && r.boosted));
    add('movement: every other ship follows its own handling profile exactly', bad2.length === 0, JSON.stringify(bad2));

    // Measured against the authored numbers: frames to reach top speed from rest, and to coast down to 10%.
    const probs = [];
    for (const n of ['Falcon', 'Rouge', 'Supernova', 'Tempest', 'Nemesis', 'Dominion', 'Comet']) {
      fresh(n); const h = getHandling(n), d = describeHandling(h);
      player.x = 40; keys.KeyD = true; let up = 0;
      for (; up < 400 && Math.hypot(player.vx, player.vy) < player.maxSpeed * 0.9999; up++) step();
      keys.KeyD = false; let down = 0;
      for (; down < 400 && Math.hypot(player.vx, player.vy) > player.maxSpeed * 0.1; down++) step();
      const wantUp = Math.ceil(d.topSec * 60 - 1e-6), wantDown = Math.ceil(d.coastSec * 60 - 1e-6);
      if (Math.abs(up - wantUp) > 1 || Math.abs(down - wantDown) > 1) probs.push(n + ' up ' + up + '/' + wantUp + ' down ' + down + '/' + wantDown);
    }
    add('movement: measured time to top speed and to coast match the profile numbers', probs.length === 0, probs.join('; '));
  }

  // 12. Action map: keyboard.
  {
    fresh('Starlight');
    const calls = []; const orig = {};
    for (const n of ['activateSpecial', 'cycleFormation', 'activatePing', 'cycleMissileKind', 'tapReload', 'startReload']) { orig[n] = window[n]; window[n] = () => { calls.push(n); }; }
    player.reloadTimer = 500;
    const pressAndStep = (code) => { calls.length = 0; player.reloadTimer = 500; key(code); key(code, false); step(); return calls.slice(); };
    add('actions: Q is special', pressAndStep('KeyQ').join() === 'activateSpecial');
    add('actions: E is formation', pressAndStep('KeyE').join() === 'cycleFormation');
    add('actions: R is ping', pressAndStep('KeyR').join() === 'activatePing');
    add('actions: T is missile type', pressAndStep('KeyT').join() === 'cycleMissileKind');
    add('actions: V taps the reload while reloading', pressAndStep('KeyV').join() === 'tapReload');
    calls.length = 0; key('KeyQ'); key('KeyQ', true, true); key('KeyQ', true, true); key('KeyQ', false); step();
    add('actions: a held key fires once, key repeat is ignored', calls.length === 1, calls.join());
    // pause gating (hotkeys used to fire while paused)
    calls.length = 0; pauseGame(); key('KeyQ'); key('KeyQ', false); key('KeyE'); key('KeyE', false); gameLoop(); resumeGame(); step();
    add('actions: hotkeys do nothing while paused', calls.length === 0, calls.join());
    window.gameMode = 'universe'; calls.length = 0; key('KeyQ'); key('KeyQ', false); step(); window.gameMode = 'arena';
    add('actions: action keys stay off in Universe', calls.length === 0);
    // deploy (G) through the same map
    const dcalls = []; const o2 = [window.deployFromCapital, window.recallToCapital, window.isCurrentShipCapital];
    window.deployFromCapital = () => dcalls.push('deploy'); window.recallToCapital = () => dcalls.push('recall'); window.isCurrentShipCapital = () => true;
    const dav = deployedShipAvail, dep = isDeployed; deployedShipAvail = true; isDeployed = false;
    key('KeyG'); key('KeyG', false); step(); isDeployed = true; key('KeyG'); key('KeyG', false); step();
    add('actions: G deploys, then recalls', dcalls.join() === 'deploy,recall', dcalls.join());
    [window.deployFromCapital, window.recallToCapital, window.isCurrentShipCapital] = o2; deployedShipAvail = dav; isDeployed = dep;
    for (const n in orig) window[n] = orig[n];
    // held keys and focus loss
    keys.KeyD = true; window.dispatchEvent(new Event('blur'));
    add('actions: focus loss releases held keys', Input.move().x === 0 && !Input.held('moveRight'));
    add('actions: focus loss pauses the run', gamePaused === true);
    if (gamePaused) resumeGame();
  }

  // 13. Input buffering.
  {
    fresh('Starlight');
    // boost: pressed 8 frames before the cooldown ends
    player.boostCooldown = 8; key('ShiftLeft'); key('ShiftLeft', false);
    let n = 0; while (!player.boosting && n < 30) { step(); n++; }
    add('buffer: boost pressed 8 frames early still fires', player.boosting === true && n <= 10, 'steps ' + n);
    fresh('Starlight'); player.boostCooldown = 40; key('ShiftLeft'); key('ShiftLeft', false);
    for (let i = 0; i < 60; i++) step();
    add('buffer: boost pressed 40 frames early is forgotten', player.boosting === false);
    fresh('Starlight'); player.boostCooldown = 40; key('ShiftLeft');
    let m = 0; while (!player.boosting && m < 80) { step(); m++; }
    add('buffer: holding boost still boosts the moment it is ready', player.boosting === true && m >= 39 && m <= 42, 'steps ' + m);
    key('ShiftLeft', false);
    // special: pressed 5 frames before the cooldown ends fires once; 30 early does not
    const orig = window.activateSpecial; let sp = 0; window.activateSpecial = () => { sp++; };
    fresh('Starlight'); player.specialCooldown = 6; key('KeyQ'); key('KeyQ', false);
    for (let i = 0; i < 20; i++) step();
    add('buffer: special pressed 6 frames early fires exactly once', sp === 1, 'calls ' + sp);
    sp = 0; fresh('Starlight'); player.specialCooldown = 40; key('KeyQ'); key('KeyQ', false);
    for (let i = 0; i < 60; i++) step();
    add('buffer: special pressed 40 frames early is forgotten', sp === 0, 'calls ' + sp);
    window.activateSpecial = orig;
    // specialReady() has to agree with activateSpecial() for every hull that has a special
    const bad = [];
    for (const name of Object.keys(SHIPS)) {
      if (!SHIP_SPECIALS[name]) continue;
      fresh(name); const before = specialReady(); try { activateSpecial(); } catch (e) { bad.push(name + ' threw'); continue; }
      const changed = player.specialActive || player.revengeActive || player.dominionOvercharged;
      const after = specialReady();
      if (!before || !changed || after !== (name === 'Vengeance')) bad.push(name + ' ' + before + '/' + changed + '/' + after);
    }
    add('buffer: specialReady matches activateSpecial for every special', bad.length === 0, bad.join('; '));
  }

  // 14. Rebinding data.
  {
    fresh('Starlight');
    const orig = window.activateSpecial; let sp = 0; window.activateSpecial = () => { sp++; };
    add('bindings: defaults are readable', Input.getBinding('keyboard', 'special').join() === 'KeyQ' && Input.getBinding('gamepad', 'boost').join() === 'A');
    add('bindings: setBinding moves an action to another key', Input.setBinding('keyboard', 'special', ['KeyZ']));
    key('KeyQ'); key('KeyQ', false); step(); const oldKey = sp; key('KeyZ'); key('KeyZ', false); step();
    add('bindings: the new key works and the old one does not', oldKey === 0 && sp === 1, oldKey + '/' + sp);
    add('bindings: conflicts() names the action that already uses a key', Input.conflicts('keyboard', 'KeyE').join() === 'formation' && Input.conflicts('keyboard', 'KeyE', 'formation').length === 0);
    add('bindings: reserved keys and unknown buttons are refused', !Input.setBinding('keyboard', 'ping', ['F3']) && !Input.setBinding('gamepad', 'ping', ['Banana']) && !Input.setBinding('keyboard', 'nope', ['KeyK']));
    const saved = JSON.parse(localStorage.getItem('gh_settings'));
    add('bindings: saved with the settings', saved && saved.bindings && saved.bindings.keyboard && saved.bindings.keyboard.special[0] === 'KeyZ');
    gameSettings.bindings = { keyboard: { special: ['F3', 7, null], bogus: ['KeyK'] }, gamepad: 'junk' }; Input.rebuild();
    add('bindings: corrupt saved bindings fall back to the defaults', Input.getBinding('keyboard', 'special').join() === 'KeyQ');
    Input.setBinding('keyboard', 'special', ['KeyZ']); Input.resetBindings();
    add('bindings: reset restores the defaults', Input.getBinding('keyboard', 'special').join() === 'KeyQ' && JSON.stringify(gameSettings.bindings) === '{}');
    window.activateSpecial = orig;
  }

  // 15. Deploy fix: a deployed hull used to have NaN rotation and could never fire.
  {
    fresh('Nemesis');
    const ok = isCurrentShipCapital() && deployedShipAvail;
    if (ok) deployFromCapital();
    mouse.x = player.x + 300; mouse.y = player.y - 100;
    for (let i = 0; i < 40; i++) step();
    add('deploy: deployed hull has a finite rotation and a turn rate', ok && isDeployed && Number.isFinite(player.rotation) && player.turnSpeed > 0, 'rot ' + player.rotation);
    add('deploy: deployed hull can line up a shot', ok && player.gimbalLocked === false);
    add('deploy: deployed hull has handling', ok && !!player.handling && player.handling.friction > 0);
    if (isDeployed) recallToCapital();
  }
  add('controls: no frame errors in all of the above', errs() === e0, window.__ghErrors && window.__ghErrors.last);
  return R;
});
for (const [name, ok, detail] of out2) report(name, ok, detail);

// ───────────── Step 3: controller ─────────────
const out3 = await page.evaluate(async () => {
  const R = [];
  const add = (name, ok, detail = '') => R.push([name, ok, detail]);
  const errs = () => (window.__ghErrors ? window.__ghErrors.count : 0);
  const e0 = errs();
  const approx = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
  const hideLayers = () => { if (typeof cardPending !== 'undefined') cardPending = false; document.querySelectorAll('.menu,[data-gp-layer],[id*=card],[id=wavesConfirm]').forEach(n => n.style.display = 'none'); };
  const fresh = (name) => {
    window.gameMode = 'arena'; gamePaused = false; setState('menu'); infiniteMode = false;
    if (!ownedShips.includes(name)) ownedShips.push(name);
    playerLoadout.ship = name; setPlayerShip(name); currentWave = 0; nextWave(); hideLayers();
    setState('playing'); enemies.length = 0; enemyBullets.length = 0; playerBullets.length = 0;
    for (const k in keys) keys[k] = false; mouse.down = false; Input.releaseAll();
    player.x = 600; player.y = 300; player.vx = 0; player.vy = 0; player.boosting = false; player.boostTimer = 0; player.boostCooldown = 0;
  };
  const step = () => { frameCount++; updatePlayer(); };
  const pad = { connected: true, id: 'Test Pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  let padOn = false;
  navigator.getGamepads = () => padOn ? [pad] : [null, null, null, null];
  const btn = (name, on = true) => { pad.buttons[GAMEPAD_BUTTONS.indexOf(name)] = { pressed: on, value: on ? 1 : 0 }; };
  const stick = (lx, ly, rx, ry) => { pad.axes[0] = lx; pad.axes[1] = ly; pad.axes[2] = rx; pad.axes[3] = ry; };
  let T = 100000;
  const poll = () => { T += 600; Input.poll(T); };
  const tap = (name) => { btn(name); poll(); btn(name, false); poll(); };
  const spyOn = (names) => { const calls = [], orig = {}; for (const n of names) { orig[n] = window[n]; window[n] = () => { calls.push(n); }; } return { calls, restore: () => { for (const n in orig) window[n] = orig[n]; } }; };

  // 16. Connection
  fresh('Starlight');
  padOn = true; tap('Home'); poll();
  add('pad: detected and read as a standard pad', Input.info().on && Input.info().mapping === 'standard');

  // 17. Movement
  {
    stick(1, 0, 0, 0); poll(); for (let i = 0; i < 10; i++) step();
    add('pad: left stick moves the ship', player.vx > 0 && Math.abs(player.vy) < 1e-9, 'vx ' + player.vx);
    stick(0.15, 0, 0, 0); poll();
    add('pad: stick drift inside the deadzone does nothing', Input.move().x === 0);
    stick(0.6, 0, 0, 0); poll();
    add('pad: partial push is a partial move (deadzone rescaled)', approx(Input.move().x, 0.5), 'x ' + Input.move().x);
    setPadDeadzone(0.4); stick(0.5, 0, 0, 0); poll();
    add('pad: the deadzone is a setting', approx(Input.move().x, (0.5 - 0.4) / 0.6, 1e-9), 'x ' + Input.move().x);
    setPadDeadzone(0.2); stick(0, 0, 0, 0);
    btn('DLeft'); poll(); const dl = Input.move().x; btn('DLeft', false); poll();
    add('pad: d-pad moves in the game', dl === -1);
  }

  // 18. Aim
  {
    fresh('Starlight'); stick(0, 0, 0, -1); poll(); for (let i = 0; i < 30; i++) step();
    const angOff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    add('pad: right stick aims the ship', Input.info().aim === 'pad' && angOff(player.targetRotation, -Math.PI / 2) < 0.01 && angOff(player.rotation, -Math.PI / 2) < 0.05, 'rot ' + player.rotation.toFixed(3));
    stick(0, 0, 0, 0); poll(); for (let i = 0; i < 5; i++) step();
    add('pad: letting go of the aim stick keeps the aim', angOff(player.targetRotation, -Math.PI / 2) < 0.01);
    stick(0, 0, 1, 0); poll(); for (let i = 0; i < 30; i++) step();
    add('pad: aim follows the stick all the way round', angOff(player.targetRotation, 0) < 0.01);
    document.getElementById('gameCanvas').dispatchEvent(new MouseEvent('mousemove', { clientX: 300, clientY: 200 }));
    step();
    const want = Math.atan2(mouse.y - player.y - player.h / 2, mouse.x - player.x - player.w / 2);
    add('pad: moving the mouse hands the aim back to the mouse', Input.info().aim === 'mouse' && angOff(player.targetRotation, want) < 1e-9);
    stick(0, 0, 0, 0);
  }

  // 19. Fire, boost and the buttons
  {
    fresh('Starlight'); stick(0, 0, 1, 0); poll(); for (let i = 0; i < 30; i++) step();
    btn('RT'); poll();
    add('pad: right trigger is fire', Input.fire() === true);
    for (let i = 0; i < 20; i++) step();
    add('pad: right trigger shoots', playerBullets.length > 0, 'bullets ' + playerBullets.length);
    btn('RT', false); poll();
    add('pad: releasing the trigger stops fire', Input.fire() === false);
    btn('LT'); poll(); const lt = Input.held('missile'); btn('LT', false); poll();
    add('pad: left trigger is missile', lt === true);
    fresh('Starlight'); btn('A'); poll(); step(); const boosted = player.boosting; btn('A', false); poll();
    add('pad: A boosts', boosted === true);
    const s = spyOn(['activateSpecial', 'activatePing', 'cycleMissileKind', 'cycleFormation', 'tapReload']);
    fresh('Starlight'); player.reloadTimer = 500;
    for (const [b, fn] of [['X', 'activateSpecial'], ['Y', 'activatePing'], ['LB', 'cycleMissileKind'], ['RB', 'cycleFormation'], ['B', 'tapReload']]) {
      s.calls.length = 0; player.reloadTimer = 500; tap(b); step();
      add('pad: ' + b + ' is ' + fn, s.calls.join() === fn, s.calls.join());
    }
    s.restore();
    const d = spyOn(['deployFromCapital']); const ic = window.isCurrentShipCapital, da = deployedShipAvail; window.isCurrentShipCapital = () => true; deployedShipAvail = true; isDeployed = false;
    tap('Back'); step(); add('pad: Back deploys', d.calls.join() === 'deployFromCapital'); d.restore(); window.isCurrentShipCapital = ic; deployedShipAvail = da;
  }

  // 20. Pause with Start, and what happens to the button that closes a menu
  {
    fresh('Starlight');
    tap('Start');
    add('pad: Start pauses', gamePaused === true && document.getElementById('pauseMenu').style.display === 'block');
    tap('Start');
    add('pad: Start resumes', gamePaused === false);
    tap('Start');
    const f = document.querySelector('.gpfocus');
    add('pad: the pause menu focuses Resume first', gamePaused && f && /Resume/.test(f.textContent), f && f.textContent);
    btn('A'); poll();                      // A is held down on Resume
    add('pad: A on Resume resumes', gamePaused === false);
    for (let i = 0; i < 6; i++) step();
    add('pad: the A that closed the menu does not also boost', player.boosting === false);
    btn('A', false); poll();
    fresh('Starlight'); padOn = false; poll();
    add('pad: unplugging mid-run pauses', gamePaused === true && Input.info().on === false);
    if (gamePaused) resumeGame();
    padOn = true; poll();
  }

  // 21. Menus
  {
    hideLayers(); setState('menu'); document.getElementById('topMenu').style.display = 'block'; poll();
    const focus = () => { const f = document.querySelector('.gpfocus'); return f ? f.textContent.trim() : null; };
    add('menu: a menu focuses its first button', focus() === 'Account', focus());
    tap('DDown'); add('menu: d-pad down moves focus', focus() === 'Arena', focus());
    tap('DDown'); tap('DUp'); add('menu: d-pad up moves back', focus() === 'Arena', focus());
    stick(0, 1, 0, 0); poll(); stick(0, 0, 0, 0); poll();
    add('menu: the left stick walks menus too', focus() === 'Universe', focus());
    tap('DUp'); tap('A');
    add('menu: A presses the focused button', document.getElementById('arenaMenu').style.display === 'block' && document.getElementById('topMenu').style.display === 'none');
    tap('B');
    add('menu: B goes back', document.getElementById('topMenu').style.display === 'block' && document.getElementById('arenaMenu').style.display === 'none');
    for (let i = 0; i < 4; i++) tap('DDown'); const onSettings = focus(); tap('A');
    add('menu: reaches Settings and opens it', onSettings === 'Settings' && document.getElementById('settingsMenu').style.display === 'block', onSettings);
    const v0 = gameSettings.volume; tap('DLeft');
    add('menu: left and right move a slider', gameSettings.volume < v0 && gameSettings.volume > v0 - 0.1, v0 + ' -> ' + gameSettings.volume);
    add('menu: Settings lists the controller', /Controller: <span[^>]*>connected/.test(document.getElementById('settingsBody').innerHTML));
    tap('B'); add('menu: B closes Settings', document.getElementById('settingsMenu').style.display === 'none' && document.getElementById('topMenu').style.display === 'block');
    setVolume(1);
    // yes/no box defaults to No
    let yes = 0; askConfirm('Leave?', () => yes++); poll();
    add('menu: the confirm box focuses No', focus() === 'No', focus());
    tap('A'); add('menu: A on No closes it without leaving', yes === 0 && document.getElementById('confirmBox').style.display === 'none');
    askConfirm('Leave?', () => yes++); poll(); tap('DLeft'); tap('A');
    add('menu: Yes leaves', yes === 1, 'yes ' + yes);
    askConfirm('Leave?', () => yes++); poll(); tap('B');
    add('menu: B answers No', yes === 1 && document.getElementById('confirmBox').style.display === 'none');
    // card style overlay: elements that are not buttons but are marked with data-card
    const L = document.createElement('div'); L.setAttribute('data-gp-layer', '1'); L.style.cssText = 'position:fixed;inset:0;z-index:5000;display:flex;gap:10px;align-items:center;justify-content:center';
    let picked = -1; for (let i = 0; i < 3; i++) { const c = document.createElement('div'); c.setAttribute('data-card', i); c.style.cssText = 'width:120px;height:160px;border:2px solid #0af'; c.addEventListener('click', () => { picked = i; }); L.appendChild(c); }
    document.body.appendChild(L); poll(); tap('DRight'); tap('A'); L.remove(); poll();
    add('menu: cards can be walked and picked', picked === 1, 'picked ' + picked);
    document.getElementById('topMenu').style.display = 'none';
  }
  padOn = false; poll();
  add('pad: no frame errors in all of the above', errs() === e0, window.__ghErrors && window.__ghErrors.last);
  return R;
});
for (const [name, ok, detail] of out3) report(name, ok, detail);

// ───────────── Step 3: a controller plays wave 1 from the login screen ─────────────
{
  const page2 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs2 = []; page2.on('pageerror', e => errs2.push(e.message));
  await page2.goto(`http://localhost:${port}/index.html`);
  await page2.waitForTimeout(1200);
  const out4 = await page2.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, ok, detail]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true;
    const pad = { connected: true, id: 'Test Pad (STANDARD GAMEPAD)', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [pad];
    const btn = (name, on = true) => { pad.buttons[GAMEPAD_BUTTONS.indexOf(name)] = { pressed: on, value: on ? 1 : 0 }; };
    const stick = (lx, ly, rx, ry) => { pad.axes[0] = lx; pad.axes[1] = ly; pad.axes[2] = rx; pad.axes[3] = ry; };
    let T = 50000;
    const frame = () => { T += 1000 / 60; gameLoop(T); };
    const tap = (name) => { btn(name); for (let i = 0; i < 3; i++) frame(); btn(name, false); for (let i = 0; i < 3; i++) frame(); };
    const focus = () => document.querySelector('.gpfocus');
    const label = () => { const f = focus(); return f ? f.textContent.trim().slice(0, 30) : null; };
    // press the d-pad down until the focused element passes the test
    const walkTo = (pred, max = 14) => { for (let i = 0; i < max; i++) { const f = focus(); if (f && pred(f)) return true; tap('DDown'); } const f = focus(); return !!(f && pred(f)); };

    tap('Home');                               // wake the pad
    for (let i = 0; i < 5; i++) frame();
    add('flow: the login screen starts on "play as guest"', focus() && /guest/i.test(focus().textContent), label());
    tap('A');
    add('flow: A logs in as guest', document.getElementById('loginOverlay') === null || document.getElementById('loginOverlay').style.display === 'none' || document.getElementById('topMenu').style.display === 'block');
    add('flow: the main menu opens', walkTo(f => /^Arena/.test(f.textContent.trim())), label());
    tap('A');
    add('flow: Arena menu opens', document.getElementById('arenaMenu').style.display === 'block');
    add('flow: Campaign is reachable', walkTo(f => /Campaign/.test(f.textContent)), label());
    tap('A');
    const yes = document.getElementById('wc_yes');
    add('flow: the wave confirm shows', !!yes && yes.offsetParent !== null);
    add('flow: the confirm button is reachable', walkTo(f => f.id === 'wc_yes'), label());
    tap('A');
    add('flow: wave 1 starts', state === 'playing' && currentWave === 1 && enemies.length > 0, state + ' wave ' + currentWave);

    // A simple pilot working only through the controller: aim at the nearest enemy, hold fire, strafe.
    const money0 = money; let f = 0, died = false, cardsSeen = false;
    btn('RT');
    for (; f < 24000 && enemies.length > 0; f++) {
      let best = null, bd = 1e9; const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
      for (const e of enemies) { const d = Math.hypot(e.x + e.w / 2 - pcx, e.y + e.h / 2 - pcy); if (d < bd) { bd = d; best = e; } }
      if (best) {
        // Right stick: lead the target by the bullet's flight time. Left stick: close in, then circle.
        let bs = 14; if (playerBullets.length) { const q = playerBullets[playerBullets.length - 1], sp = Math.hypot(q.vx || 0, q.vy || 0); if (sp > 2) bs = sp; }
        const ex = best.x + best.w / 2, ey = best.y + best.h / 2, tt = bd / bs;
        const a = Math.atan2(ey + (best.vy || 0) * tt - pcy, ex + (best.vx || 0) * tt - pcx), a2 = Math.atan2(ey - pcy, ex - pcx), t = f / 60;
        pad.axes[2] = Math.cos(a); pad.axes[3] = Math.sin(a);
        if (bd >= 150) { pad.axes[0] = Math.cos(a2) * 0.9; pad.axes[1] = Math.sin(a2) * 0.9; }
        else { pad.axes[0] = -Math.cos(a2) * 0.5 + Math.sin(t) * 0.5; pad.axes[1] = -Math.sin(a2) * 0.5 + Math.cos(t) * 0.5; }
      }
      frame();
      if (state === 'gameover') { died = true; break; }
    }
    btn('RT', false); stick(0, 0, 0, 0);
    add('flow: the controller clears wave 1', enemies.length === 0 && !died, 'frames ' + f + ' left ' + enemies.length + ' state ' + state);
    add('flow: the wave reward was paid', money > money0, money0 + ' -> ' + money);
    for (let i = 0; i < 10; i++) frame();
    if (typeof cardPending !== 'undefined' && cardPending) {
      cardsSeen = true;
      add('flow: the card screen can be walked and a card picked', walkTo(el => el.hasAttribute('data-card')), label());
      tap('A');
      add('flow: picking a card closes the card screen', !cardPending);
    }
    add('flow: no frame errors', !(window.__ghErrors && window.__ghErrors.count), window.__ghErrors && window.__ghErrors.last);
    return R;
  });
  for (const [name, ok, detail] of out4) report(name, ok, detail);
  report('controller flow: no uncaught page errors', errs2.length === 0, errs2.slice(0, 2).join(' | '));
  await page2.close();
}

// ---- Step 4: game feel and effects (fx.js) --------------------------------------------------------
{
  const page3 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs3 = []; page3.on('pageerror', e => errs3.push(e.message));
  await page3.goto(`http://localhost:${port}/index.html`);
  await page3.waitForTimeout(1200);
  const out5 = await page3.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, ok, detail]);
    const errs = () => (window.__ghErrors ? window.__ghErrors.count : 0);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); enterArenaMenu();
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const quiet = () => { document.querySelectorAll('.menu,[data-gp-layer],[id*=card],[id=wavesConfirm]').forEach(n => n.style.display = 'none'); if (typeof cardPending !== 'undefined') cardPending = false; };
    // A one-enemy arena: the enemy is parked far away and never fires, so the wave never ends on its own.
    const setup = (ship, foe = 'Raptor') => {
      window.gameMode = 'arena'; infiniteMode = false;
      if (!ownedShips.includes(ship)) ownedShips.push(ship);
      playerLoadout.ship = ship; setPlayerShip(ship); currentWave = 0; nextWave(); quiet(); setState('playing'); FX.clear();
      enemies.length = 0; enemyBullets.length = 0; playerBullets.length = 0;
      const e = createEnemyObject(foe, 1180, 60); e.speed = 0; e.fireRate = 99999; enemies.push(e);
      player.x = 600; player.y = 330; player.vx = 0; player.vy = 0; player.hp = player.maxHp;
      return e;
    };
    const hit = (t, dmg, extra = {}) => applyDamage(t, Object.assign({ x: t.x, y: t.y, damage: dmg, category: 'laser', weaponSize: 1, vx: 0, vy: 0, w: 2, h: 2 }, extra));
    const S0 = { quality: gameSettings.quality, shake: gameSettings.shake, rf: gameSettings.reduceFlash, dn: gameSettings.dmgNumbers };
    const setQ = q => { gameSettings.quality = q; applyQuality(); };
    const e0 = errs();

    // 1. Every effect has an off switch under quality Low, and the others stay on.
    {
      const names = ['muzzle', 'numbers', 'chroma', 'trails', 'aura', 'ghosts', 'ripple'];
      setQ('low'); const offLow = names.every(n => !FX.on(n));
      setQ('medium'); const onMed = names.every(n => FX.on(n));
      setQ('high'); const onHigh = names.every(n => FX.on(n));
      add('fx: quality Low switches every feel effect off', offLow, names.filter(n => FX.on(n)).join(','));
      add('fx: quality Medium and High keep them on', onMed && onHigh);
      gameSettings.reduceFlash = true; const chromaOff = !FX.on('chroma'); gameSettings.reduceFlash = false;
      add('fx: reduce flashes switches the chromatic flash off', chromaOff && FX.on('chroma'));
    }

    // 2. The particle pool respects each quality cap, and the legacy thruster cap follows quality.
    for (const q of ['low', 'high']) {
      setQ(q); setup('Falcon'); const cap = FX_QUALITY[q].pool;
      for (let i = 0; i < 300; i++) FX.missileImpact(600 + (i % 7) * 20, 330, { size: 4 });
      let peak = 0; for (let i = 0; i < 6; i++) { FX.update(); peak = Math.max(peak, FX.stats().particles); }
      add(`fx: particle pool stays under its cap (${q})`, peak <= cap && peak > 0, `peak ${peak} cap ${cap}`);
    }
    add('fx: legacy thruster cap follows quality', (setQ('low'), MAX_THRUSTER_PARTICLES) < (setQ('high'), MAX_THRUSTER_PARTICLES), MAX_THRUSTER_PARTICLES);
    setQ('high');

    // 3. Damage numbers: off / big / all, crit, merging, and the low-quality switch.
    {
      const foe = setup('Falcon', 'Bulwark'); foe.x = 900; foe.y = 300; foe.speed = 0; foe.hp = foe.maxHp = 5000; foe.shields = 0;
      gameSettings.dmgNumbers = 'off'; hit(foe, 500); const nOff = FX.stats().texts;
      gameSettings.dmgNumbers = 'big'; FX.clear(); hit(foe, 5); const nSmall = FX.stats().texts;
      FX.clear(); hit(foe, 200); const nBig = FX.stats().texts;
      FX.clear(); FX.noteCrit(); hit(foe, 20); const nCrit = FX.stats().texts;
      gameSettings.dmgNumbers = 'all'; FX.clear(); hit(foe, 5); const nAll = FX.stats().texts;
      FX.clear(); hit(foe, 7); hit(foe, 7); hit(foe, 7); const nMerge = FX.stats().texts;
      setQ('low'); FX.clear(); hit(foe, 500); const nLow = FX.stats().texts; setQ('high');
      add('fx numbers: Off shows none', nOff === 0, nOff);
      add('fx numbers: Big hits skips a small hit', nSmall === 0, nSmall);
      add('fx numbers: Big hits shows a big hit', nBig === 1, nBig);
      add('fx numbers: a crit shows even when the hit is small', nCrit === 1, nCrit);
      add('fx numbers: All hits shows a small hit', nAll === 1, nAll);
      add('fx numbers: fast hits on one target merge into one number', nMerge === 1, nMerge);
      add('fx numbers: quality Low shows none', nLow === 0, nLow);
      gameSettings.dmgNumbers = 'big';
    }

    // 4. The damage wrapper changes nothing about the damage itself: same numbers as the raw core.
    {
      const via = fn => { const foe = setup('Falcon', 'Bulwark'); foe.shieldFaces = null; foe.shields = 300; foe.hp = foe.maxHp = 800; foe.x = 900; foe.y = 300; const seq = [];
        for (const d of [40, 120, 400, 60]) { fn(foe, Object.assign({ x: foe.x, y: foe.y, damage: d, category: 'laser', weaponSize: 1, vx: 0, vy: 0, w: 2, h: 2 })); seq.push(Math.round(foe.hp * 100) / 100 + '/' + Math.round(foe.shields * 100) / 100); }
        return seq.join(' '); };
      const wrapped = via(applyDamage), raw = via(_applyDamageCore);
      gameSettings.dmgNumbers = 'all'; const wrappedAll = via(applyDamage); gameSettings.dmgNumbers = 'big';
      add('fx: damage dealt is identical to the raw damage core', wrapped === raw && wrappedAll === raw, wrapped + ' vs ' + raw);
      const pl = fn => { setup('Falcon'); player.shields = 50; player.hp = player.maxHp = 400; player.dodgeBase = 0; player.dodgeBoosted = 0; fn(player, { x: player.x, y: player.y, damage: 90, category: 'laser', weaponSize: 1, vx: 0, vy: 0, w: 2, h: 2 }); return player.hp + '/' + player.shields; };
      const pw = pl(applyDamage), pr = pl(_applyDamageCore);
      add('fx: damage taken by the player is identical to the raw damage core', pw === pr, pw + ' vs ' + pr);
    }

    // 5. Shield-break burst (the old spawnShieldRipple, finally used) and the toast.
    {
      const foe = setup('Falcon', 'Bulwark'); foe.shieldFaces = null; foe.shields = 30; foe.hp = foe.maxHp = 5000; foe.x = 900; foe.y = 300;
      const realRipple = window.spawnShieldRipple; let rippled = 0; window.spawnShieldRipple = function () { rippled++; return realRipple.apply(this, arguments); };
      FX.clear(); hit(foe, 200); const st = FX.stats(); window.spawnShieldRipple = realRipple;
      add('fx: breaking a shield spawns a burst of rings and sparks', st.rings >= 2 && st.particles >= 6, JSON.stringify(st));
      add('fx: breaking a shield rings the old shield ripple', rippled >= 1, 'calls ' + rippled);
      setup('Falcon'); player.shields = 20; FX.clear(); hit(player, 100, { damage: 100 }); const pst = FX.stats();
      add('fx: the player breaking a shield also shakes the screen', pst.rings >= 2);
    }

    // 6. Hit-stop: freezes the logic ticks, has a cooldown, and a big kill triggers it.
    {
      setup('Falcon', 'Raptor'); FX.clear();
      const f0 = frameCount; FX.hitStop(3);
      run(3); const frozen = frameCount === f0;
      run(2); const resumed = frameCount > f0;
      add('fx hit-stop: ticks freeze for the held frames, then resume', frozen && resumed, `${f0} -> ${frameCount}`);
      FX.clear(); FX.hitStop(3); FX.hitStop(6); // the second call lands inside the cooldown
      add('fx hit-stop: a second hit-stop inside the cooldown is ignored', FX.stats().hold === 3, FX.stats().hold);
      FX.clear(); run(30);
      const brute = setup('Falcon', 'Bulwark'); FX.clear(); FX.onKill(brute);
      add('fx hit-stop: killing a big ship holds 3 frames', FX.stats().hold === 3, FX.stats().hold);
      const huge = setup('Falcon', 'Dominion'); FX.clear(); FX.onKill(huge);
      add('fx hit-stop: killing a huge ship holds 6 frames', FX.stats().hold === 6, FX.stats().hold);
      const small = setup('Falcon', 'Raptor'); FX.clear(); FX.onKill(small);
      add('fx hit-stop: a Raptor kill does not hold', FX.stats().hold === 0, FX.stats().hold);
      FX.clear(); FX.hitStop(6); const keep = state; state = 'menu'; const heldInMenu = FX.hold(); state = keep;
      add('fx hit-stop: never holds outside play', heldInMenu === false && FX.stats().hold === 0, heldInMenu + ' ' + FX.stats().hold);
      setup('Falcon');
    }

    // 7. Slow motion on boss kills: scales time, ramps in, eases out, ends on its own.
    {
      const boss = setup('Falcon', 'Dreadnaught'); FX.clear();
      FX.onKill(boss);
      const t0 = FX.timeScale(); FX.tickReal(70); const tMid = FX.timeScale(); FX.tickReal(500); const tHold = FX.timeScale();
      FX.tickReal(400); const tOut = FX.timeScale(); FX.tickReal(200); const tEnd = FX.timeScale();
      add('fx slow-mo: a boss kill starts it from normal speed', Math.abs(t0 - 1) < 1e-9, t0);
      add('fx slow-mo: reaches 0.4 and holds', Math.abs(tMid - 0.4) < 1e-6 && Math.abs(tHold - 0.4) < 1e-6, tMid + ' ' + tHold);
      add('fx slow-mo: eases back out and ends at 1', tOut > 0.4 && tOut < 1 && tEnd === 1, tOut + ' ' + tEnd);
      add('fx slow-mo: a normal kill does not slow time', (FX.clear(), FX.onKill(setup('Falcon', 'Bulwark')), FX.timeScale() === 1));
    }

    // 8. Screen shake slider.
    {
      setup('Falcon'); _shakeAmt = 0; FX.kdecay(); gameSettings.shake = 0; addShake(40); run(2); const z = FX.stats().kick; const zs = (typeof _shakeAmt !== 'undefined') ? _shakeAmt : 0;
      gameSettings.shake = 1; _shakeAmt = 0; addShake(10); const full = (typeof _shakeAmt !== 'undefined') ? _shakeAmt : -1;
      gameSettings.shake = 0.5; _shakeAmt = 0; addShake(10); const half = _shakeAmt; gameSettings.shake = 1;
      add('fx shake: slider at 0 means no shake and no camera kick', zs === 0 && !z, zs);
      add('fx shake: slider at 50% halves the shake', full > 0 && Math.abs(half - full / 2) < 1e-6, full + ' vs ' + half);
      gameSettings.shake = 0; FX.kick(0, 8); const kz = FX.kicking(); gameSettings.shake = 1; FX.kick(0, 8); const ko = FX.kicking(); FX.kdecay(); for (let i = 0; i < 40; i++) FX.kdecay();
      add('fx shake: camera kick obeys the slider and decays to rest', !kz && ko && !FX.kicking());
    }

    // 9. Muzzle flashes, boost, missile, overheat, dodge: each spawns something, nothing throws.
    {
      setup('Prometheus'); FX.clear(); const w = { size: 5, playerColor: '#ff9a3c', fireInterval: 90 };
      FX.muzzle(player, 0, w); const mz = FX.stats();
      add('fx: a muzzle flash spawns a cone and sparks', mz.rings >= 1 && mz.particles >= 1, JSON.stringify(mz));
      setQ('low'); FX.clear(); FX.muzzle(player, 0, w); add('fx: no muzzle flash on quality Low', FX.stats().rings === 0 && FX.stats().particles === 0); setQ('high');
      FX.clear(); FX.boostStart(); add('fx: boost start spawns an effect', FX.stats().particles > 0 || FX.stats().rings > 0);
      FX.clear(); FX.missileImpact(700, 300, { size: 4 }); add('fx: missile impact spawns an effect', FX.stats().particles > 0 || FX.stats().rings > 0);
      FX.clear(); FX.overheat(player); add('fx: overheat spawns an effect', FX.stats().particles > 0 || FX.stats().rings > 0);
      FX.clear(); FX.dodge(500, 330, 600, 330); const dd = FX.stats(); add('fx: a dodge spawns a ghost trail and a ring', dd.rings >= 2, JSON.stringify(dd));
      setQ('low'); FX.clear(); FX.dodge(500, 330, 600, 330); const dLow = FX.stats().rings; setQ('high');
      add('fx: quality Low drops the dodge ghost and keeps the short streak', dLow === 2 && dd.rings === 3, `low ${dLow} high ${dd.rings}`);
      FX.clear(); FX.miniDodge(enemies[0]); add('fx: an ally or boss dodge has its own small effect', FX.stats().particles > 0 || FX.stats().rings > 0);
      FX.clear(); FX.block(player, { x: 610, y: 335, damage: 10 }); add('fx: a special blocking a hit has an effect', FX.stats().particles > 0 || FX.stats().rings > 0);
    }

    // 10. A unique effect for each of the 15 specials; it starts on activation and ends cleanly.
    {
      const ships = ['Starlight', 'Falcon', 'Rouge', 'Marauder', 'Wasp', 'Supernova', 'Bulwark', 'Tempest', 'Nemesis', 'Prometheus', 'Leviathan', 'Dominion', 'Comet', 'Retribution', 'Vengeance'];
      const styles = new Set(ships.map(n => FX_SPECIALS[n] && FX_SPECIALS[n].style));
      add('fx specials: all 15 ships have a look and the styles are all different', ships.every(n => FX_SPECIALS[n]) && styles.size === 15, styles.size);
      const bad = [], noEnd = [];
      for (const n of ships) {
        setup(n); run(3); player.specialCooldown = 0; if (player.revengeCooldown !== undefined) player.revengeCooldown = 0; activateSpecial(); run(12);
        const st = FX.stats(); if (st.special !== n || st.particles + st.rings === 0) bad.push(n + ':' + st.special + ':' + (st.particles + st.rings));
        run(12); // the draw path has to survive a few frames
        FX.clear(); setState('menu'); setState('playing'); // clearing wipes it
        if (FX.stats().special && FX.stats().special !== '') noEnd.push(n);
      }
      add('fx specials: each special starts its own aura', bad.length === 0, bad.join(' '));
      add('fx specials: clearing the arena clears the aura', noEnd.length === 0, noEnd.join(' '));
      setQ('low'); setup('Nemesis'); run(3); player.specialCooldown = 0; activateSpecial(); run(10); const lowAura = FX.stats();
      add('fx specials: quality Low draws no special aura', lowAura.particles === 0 && lowAura.rings === 0, JSON.stringify(lowAura)); setQ('high');
    }

    // 11. Pause freezes the effects; the menu clears them.
    {
      setup('Falcon'); FX.clear(); FX.dodge(500, 330, 600, 330); run(2); const a = FX.stats().particles; gamePaused = true; run(30); const b = FX.stats().particles; gamePaused = false;
      add('fx: pausing freezes the effects', a === b, a + ' vs ' + b);
      FX.hitStop(6); setState('menu'); FX.clear(); add('fx: leaving to the menu clears the effects', FX.stats().particles === 0 && FX.stats().hold === 0);
    }

    // 12. Low hull warning and chromatic flash draw without error, including on Low and with reduce flashes.
    {
      setup('Falcon'); player.shields = 0; player.hp = player.maxHp * 0.1; run(40);
      FX.drawScreen(); hit(player, Math.max(30, player.maxHp * 0.2)); run(6); FX.drawScreen();
      gameSettings.reduceFlash = true; run(10); FX.drawScreen(); gameSettings.reduceFlash = false;
      setQ('low'); run(10); FX.drawScreen(); setQ('high');
      add('fx: low hull warning and chromatic flash draw without errors', errs() === e0, window.__ghErrors && window.__ghErrors.last);
    }

    // 13. Settings: the new options persist.
    {
      setShake(0.3); setReduceFlash(true); setDmgNumbers('all');
      const saved = JSON.parse(localStorage.getItem('gh_settings') || '{}');
      add('fx settings: shake, reduce flashes and damage numbers are saved', saved.shake === 0.3 && saved.reduceFlash === true && saved.dmgNumbers === 'all', JSON.stringify(saved));
      setDmgNumbers('nonsense'); add('fx settings: a bad damage-number mode is ignored', gameSettings.dmgNumbers === 'all');
      setShake(9); add('fx settings: shake is clamped to 0-1', gameSettings.shake === 1);
      setShake(S0.shake); setReduceFlash(S0.rf); setDmgNumbers(S0.dn); setQ(S0.quality);
    }

    // 14. A heavy fight on every quality produces no frame errors.
    for (const q of ['low', 'medium', 'high']) {
      setQ(q); setup('Prometheus'); enemies.length = 0;
      for (const [t, x, y] of [['Bulwark', 820, 300], ['Corsair', 760, 470], ['Rouge', 900, 180], ['Raptor', 700, 200], ['Dominion', 950, 400]]) enemies.push(createEnemyObject(t, x, y));
      const eb = errs(); player.hp = player.maxHp = 60000;
      for (let f = 0; f < 240; f++) {
        let best = null, bd = 1e9; for (const e of enemies) { const d = Math.hypot(e.x - player.x, e.y - player.y); if (d < bd) { bd = d; best = e; } }
        if (best) { mouse.x = best.x + best.w / 2 - camX; mouse.y = best.y + best.h / 2 - camY; mouse.down = true; }
        if (f === 60) { player.specialCooldown = 0; activateSpecial(); }
        gameLoop(); if (!enemies.length) break;
      }
      mouse.down = false;
      const st = FX.stats(); add(`fx: a ${q}-quality fight runs without frame errors`, errs() === eb && st.particles <= FX_QUALITY[q].pool, 'errors +' + (errs() - eb) + ' particles ' + st.particles);
    }
    setQ(S0.quality);

    // 15. Descent: arrows at the screen edge for enemies you cannot see yet (the hunter has its own).
    {
      startDescent(); document.getElementById('wc_yes').click();
      for (let i = 0; i < 400 && warpBlocksPlay(); i++) gameLoop();
      quiet(); setState('playing');
      enemies.length = 0; enemyBullets.length = 0;
      player.hp = player.maxHp = 1e9; player.x = 1300; player.y = 100; run(3);    // mid-map, near the top edge
      const mk = (dx, dy, hunter) => { const e = createEnemyObject('Raptor', player.x + dx, player.y + dy); e.x = player.x + dx; e.y = player.y + dy; e.speed = 0; e.fireRate = 99999; if (hunter) e.isHunter = true; enemies.push(e); return e; };
      mk(900, 0); mk(-900, 0); mk(0, 1650); mk(100, 50); mk(900, 40, true);   // right and left count; too far, on screen and the hunter do not
      run(1); render();
      add('fx descent: arrows for off-screen enemies in range only (not far ones, the hunter or on-screen ones)', window.gameMode === 'descent' && FX.stats().threats === 2, 'mode ' + window.gameMode + ' threats ' + FX.stats().threats);
      for (let i = 0; i < 12; i++) mk(900 + i * 20, 60 + i * 20);
      run(2); render(); add('fx descent: no more than 6 arrows at once', FX.stats().threats === 6, FX.stats().threats);
      add('fx descent: arrows draw without frame errors', errs() === e0, window.__ghErrors && window.__ghErrors.last);
      enemies.length = 0; run(2); render(); add('fx descent: no enemies, no arrows', FX.stats().threats === 0, FX.stats().threats);
      if (typeof endDescent === 'function') { try { endDescent(); } catch (e) {} }
      setState('menu'); window.gameMode = 'arena'; FX.clear();
    }
    add('fx: no frame errors anywhere in the FX tests', errs() === e0, window.__ghErrors && window.__ghErrors.last);
    return R;
  });
  for (const [name, ok, detail] of out5) report(name, ok, detail);
  report('fx: no uncaught page errors', errs3.length === 0, errs3.slice(0, 2).join(' | '));
  await page3.close();
}
report('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
await browser.close(); server.close();
const failed = results.filter(x => !x).length;
console.log(failed ? `\n${failed} FAILED` : `\nALL ${results.length} PASSED`);
process.exit(failed ? 1 : 0);
