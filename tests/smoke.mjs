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
    tap('DDown'); add('menu: d-pad down moves focus', focus() === 'Story Mode', focus());
    tap('DDown'); tap('DUp'); add('menu: d-pad up moves back', focus() === 'Story Mode', focus());
    stick(0, 1, 0, 0); poll(); stick(0, 0, 0, 0); poll();
    add('menu: the left stick walks menus too (Arena and Universe are hidden now)', focus() === 'Settings', focus());
    tap('DUp'); tap('A');
    add('menu: A presses the focused button', document.getElementById('storyMenu').style.display === 'block' && document.getElementById('topMenu').style.display === 'none');
    tap('B');
    add('menu: B goes back', document.getElementById('topMenu').style.display === 'block' && document.getElementById('storyMenu').style.display === 'none');
    for (let i = 0; i < 2; i++) tap('DDown'); const onSettings = focus(); tap('A');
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
    document.querySelectorAll('.legacyBtn').forEach(b => { b.style.display = ''; });   // Arena is hidden in 1.12, ?legacy=1 shows it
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
// ---- Step 5: combat depth (combat.js) --------------------------------------------------------------
{
  const page4 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs4 = []; page4.on('pageerror', e => errs4.push(e.message));
  await page4.goto(`http://localhost:${port}/index.html`);
  await page4.waitForTimeout(1200);
  const out6 = await page4.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, ok, detail]);
    const errs = () => (window.__ghErrors ? window.__ghErrors.count : 0);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); enterArenaMenu();
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const quiet = () => { document.querySelectorAll('.menu,[data-gp-layer],[id*=card],[id=wavesConfirm]').forEach(n => n.style.display = 'none'); if (typeof cardPending !== 'undefined') cardPending = false; };
    // One parked enemy. wave sets currentWave after the wave is built, so wave rules see it.
    const setup = (foe = 'Rouge', wave = 4, ship = 'Falcon') => {
      window.gameMode = 'arena'; infiniteMode = false;
      if (!ownedShips.includes(ship)) ownedShips.push(ship);
      playerLoadout.ship = ship; setPlayerShip(ship); currentWave = 0; nextWave(); quiet(); setState('playing'); FX.clear(); CB.reset(); currentWave = wave;
      enemies.length = 0; enemyBullets.length = 0; playerBullets.length = 0; allies.length = 0;
      const e = createEnemyObject(foe, 900, 300); e.speed = 0; e.fireRate = 99999; (e.turrets || []).forEach(t => t.shootTimer = 99999); enemies.push(e);
      player.x = 300; player.y = 330; player.vx = 0; player.vy = 0; player.hp = player.maxHp; player.dead = false; player.dodgeBase = 0; player.dodgeBoosted = 0;
      return e;
    };
    const immortal = () => { player.hp = player.maxHp = 1e9; player.shields = player.maxShields = 1e9; if (player.shieldFaces) for (const k of Object.keys(player.shieldFaces)) { player.shieldFaces[k] = 2.5e8; player.maxShieldFaces[k] = 2.5e8; } };
    const bul = (x, y, dmg, extra = {}) => Object.assign({ x, y, w: 2, h: 2, vx: 0, vy: 0, damage: dmg, category: 'laser', weaponSize: 4, penetration: 0 }, extra);
    const nofaces = e => { e.shieldFaces = null; e.maxShieldFaces = null; e.shields = 0; };
    const zoneOf = (e, k, i = 0) => e.zones.list.filter(z => z.k === k)[i];
    const e0 = errs();
    const img = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

    // 1. The zones sit on the real art: every zone centre is on opaque pixels of a 640x480 sprite (all Dreadnaught frames too).
    {
      const bad = []; const cv = document.createElement('canvas'); cv.width = 640; cv.height = 480; const c2 = cv.getContext('2d', { willReadFrequently: true });
      for (const [type, def] of Object.entries(CB.ZONE_DEFS)) {
        const files = ENEMIES[type].animFrames || [ENEMIES[type].image];
        for (const f of files) {
          const im = await img('assets/' + f); if (!im) { bad.push(f + ' missing'); continue; }
          if (im.naturalWidth !== 640 || im.naturalHeight !== 480) bad.push(f + ' is ' + im.naturalWidth + 'x' + im.naturalHeight);
          c2.clearRect(0, 0, 640, 480); c2.drawImage(im, 0, 0);
          const all = [].concat(def.weak || [], def.engines || [], def.mounts || [], def.special || []);
          for (const z of all) { const a = c2.getImageData(Math.round(z.x), Math.round(z.y), 1, 1).data[3]; if (a < 200) bad.push(type + ' ' + z.n + ' @' + z.x + ',' + z.y + ' alpha ' + a); }
        }
      }
      add('zones: every zone centre is on the drawn ship (sprite size 640x480, opaque pixel)', bad.length === 0, bad.slice(0, 4).join(' | '));
      add('zones: all 5 capital and sub-capital ships have zones', ['Prometheus', 'Bulwark', 'Healer', 'Dominion', 'Dreadnaught'].every(t => CB.ZONE_DEFS[t]));
    }

    // 2. They follow the ship: position and rotation.
    {
      const e = setup('Prometheus'); e.x = 500; e.y = 300; const cx = e.x + e.w / 2, cy = e.y + e.h / 2, eng = zoneOf(e, 'engine');
      e.rotation = Math.PI; CB.refresh(e); const a = [eng.wx - cx, eng.wy - cy];
      e.rotation = 0; CB.refresh(e); const b = [eng.wx - cx, eng.wy - cy];
      e.rotation = Math.PI / 2; CB.refresh(e); const c = [eng.wx - cx, eng.wy - cy];
      const s = Math.min(e.w / 640, e.h / 480), off = (eng.px - 320) * s;
      add('zones: the engine is behind the ship (rotation pi: to the right, rotation 0: to the left)', a[0] > 0 && b[0] < 0 && Math.abs(a[0] - off) < 0.01 && Math.abs(b[0] + off) < 0.01, a + ' ' + b);
      add('zones: they turn with the ship (a quarter turn puts the engine above it)', c[1] < 0 && Math.abs(c[1] + off) < 0.01 && Math.abs(c[0]) < 0.01, c + '');
      add('zones: a mount sits in front of the centre when the ship faces left', (e.rotation = Math.PI, CB.refresh(e), zoneOf(e, 'mount').wx < cx));
    }

    // 3. A shot at the far end of the ship counts as a hit, even outside the old hit circle.
    {
      const e = setup('Prometheus'); e.x = 500; e.y = 300; e.rotation = Math.PI; CB.refresh(e); const eng = zoneOf(e, 'engine');
      const b = bul(eng.wx - 1, eng.wy - 1, 20, { _isPlayerBullet: true }); playerBullets.push(b);
      const outside = !overlaps(b, e); const s0 = e.shields; checkCollisions();
      add('zones: the old hit circle misses the engine, the zone reach hits it', outside && e.shields < s0 && b.dead, outside + ' ' + (s0 - e.shields));
      const e2 = setup('Rouge'); e2.x = 500; e2.y = 300; const s1 = e2.shields; playerBullets.push(bul(e2.x + e2.w / 2 + 200, e2.y, 20)); checkCollisions();
      add('zones: ships without zones keep the old hit circle (a far shot still misses)', e2.shields === s1);
    }

    // 4. Weak point: x1.6 with the shield face down, nothing extra with it up, and the numbers are exact.
    {
      const mk = () => { const e = setup('Prometheus'); e.x = 500; e.y = 300; e.rotation = Math.PI; e.armor = 0; CB.refresh(e); return e; };
      const e = mk(); const w = zoneOf(e, 'weak'); const pt = bul(w.wx - 1, w.wy - 1, 100);
      const up = CB.mult(e, pt, CB.zoneAt(e, pt));
      for (const k of Object.keys(e.shieldFaces)) e.shieldFaces[k] = 0; e.shields = 0;
      const down = CB.mult(e, pt, CB.zoneAt(e, pt));
      add('weak point: no bonus while the shield face is up, x1.6 once it is down', up === 1 && Math.abs(down - 1.6) < 1e-9, up + ' ' + down);
      const A = mk(), B = mk(); for (const E of [A, B]) { for (const k of Object.keys(E.shieldFaces)) E.shieldFaces[k] = 0; E.shields = 0; }
      const wa = zoneOf(A, 'weak'); applyDamage(A, bul(wa.wx - 1, wa.wy - 1, 100)); _applyDamageCore(B, bul(wa.wx - 1, wa.wy - 1, 160));
      add('weak point: the extra damage is exactly the core damage at x1.6', Math.abs(A.hp - B.hp) < 1e-9 && A.hp < A.maxHp, A.hp + ' ' + B.hp);
      const C = mk(); for (const k of Object.keys(C.shieldFaces)) C.shieldFaces[k] = 0; C.shields = 0; const wc = zoneOf(C, 'weak'); const s0 = CB.SK.run;
      applyDamage(C, bul(wc.wx - 1, wc.wy - 1, 100)); add('weak point: an exposed hit pays skill score and a damage stack', CB.SK.run > s0 && CB.SK.stacks >= 1, CB.SK.run + ' ' + CB.SK.stacks);
    }

    // 5. Subsystems: engines slow, mounts silence their guns, special systems switch off and come back.
    {
      const e = setup('Prometheus'); e.x = 500; e.y = 300; e.rotation = Math.PI; CB.refresh(e); nofaces(e);
      const en = zoneOf(e, 'engine'); const sp0 = CB.speedF(e);
      for (let i = 0; i < 400 && !en.dead; i++) applyDamage(e, bul(en.wx - 1, en.wy - 1, en.maxHp / 10));
      add('engine: shooting it dead takes 35% off the ship speed', en.dead && Math.abs(CB.speedF(e) - sp0 * 0.65) < 1e-9 && e._engOut === 1, en.hp + ' ' + CB.speedF(e));
      const mt = zoneOf(e, 'mount', 0); const mine = e.turrets.filter(t => t.mount === 0), other = e.turrets.filter(t => t.mount !== 0);
      add('mount: turrets are shared out over the real gun positions', mine.length >= 1 && other.length >= 1, e.turrets.map(t => t.mount).join(','));
      for (let i = 0; i < 400 && !mt.dead; i++) applyDamage(e, bul(mt.wx - 1, mt.wy - 1, mt.maxHp / 10));
      add('mount: a destroyed gun switches off its turrets and only those', mt.dead && mine.every(t => t.off) && other.every(t => !t.off));
      e.fireRate = 20; for (const t of e.turrets) t.shootTimer = 30; immortal(); const before = mine.map(t => t.shootTimer); e._tgTimer = 0; run(90);
      add('mount: switched-off turrets stay silent, the rest keep going', mine.every((t, i) => t.shootTimer === before[i]) && other.some(t => t.shootTimer !== 30), before + ' ' + mine.map(t => t.shootTimer));
      const sp = e.zones.byId.siege; sp.hp = 1; applyDamage(e, bul(sp.wx - 1, sp.wy - 1, 100)); const wasDead = sp.dead;
      frameCount += 880; run(1); const mid = sp.dead; frameCount += 40; run(1);
      add('special: it goes down, stays down, then comes back at half strength', wasDead && mid && !sp.dead && Math.abs(sp.hp - sp.maxHp * 0.5) < 1, wasDead + ' ' + mid + ' ' + sp.dead);
      // a destroyed subsystem is paid for
      const m0 = money, r0 = CB.SK.run; const e2 = setup('Dominion'); e2.x = 500; e2.y = 300; e2.rotation = Math.PI; CB.refresh(e2); nofaces(e2); const en2 = zoneOf(e2, 'engine');
      for (let i = 0; i < 400 && !en2.dead; i++) applyDamage(e2, bul(en2.wx - 1, en2.wy - 1, en2.maxHp / 10));
      add('subsystem: a kill pays money (10% of the ship score) and skill score', money - m0 >= e2.score * 0.1 - 1 && CB.SK.run - r0 >= 40, (money - m0) + ' ' + (CB.SK.run - r0));
      // Dominion: no beam emitter, no beam
      const e3 = setup('Dominion'); e3.x = 500; e3.y = 300; e3.rotation = Math.PI; CB.refresh(e3); const be = e3.zones.byId.beam; be.hp = 0; CB.breakZone(e3, be); immortal();
      e3.beamTimer = 100; run(60);
      add('Dominion: with the beam emitter down the beam timer stops', e3.beamTimer === 100 && !e3._bw, e3.beamTimer);
    }

    // 6. Status effects.
    {
      const e = setup('Rouge'); nofaces(e); e.armor = 0; const hp0 = e.hp; CB.addStatus(e, 'burn', 120, { dps: 30 }); run(120);
      add('burn: 30 per second for 2 seconds costs 60 hull (within 3)', Math.abs((hp0 - e.hp) - 60) <= 3 && !CB.has(e, 'burn'), hp0 - e.hp);
      const k = setup('Rouge'); k.hp = 1; const m0 = money; CB.addStatus(k, 'burn', 60, { dps: 40 }); run(12);
      add('burn: it can kill, and the kill pays', k.dead && money - m0 >= k.score, money - m0);
      const s = setup('Rouge'); s.x = 900; CB.addStatus(s, 'slow', 100, { mul: 0.5 }); CB.tick(s); s.x += 10; CB.postMove();
      add('slow: half speed halves the move', Math.abs(s.x - 905) < 1e-9, s.x);
      const s2 = setup('Rouge'); CB.addStatus(s2, 'slow', 3, { mul: 0.5 }); run(5); add('slow: it wears off', !CB.has(s2, 'slow'));
      const d = setup('Rouge'); const dx0 = d.x; d.speed = 3; CB.addStatus(d, 'disable', 90); run(60);
      add('disable: stops the ship and sets the stun timer', CB.has(d, 'disable') === true && d.x === dx0, d.x + ' ' + d.stunTimer);
      const A = setup('Rouge'); nofaces(A); A.armor = 0; const B = setup('Rouge'); nofaces(B); B.armor = 0; CB.addStatus(B, 'mark', 600, {});
      applyDamage(A, bul(A.x, A.y, 100)); applyDamage(B, bul(B.x, B.y, 100));
      add('mark: a marked ship takes 20% more', Math.abs((B.maxHp - B.hp) / (A.maxHp - A.hp) - 1.2) < 1e-9, (A.maxHp - A.hp) + ' ' + (B.maxHp - B.hp));
      const p = setup('Rouge'); pingTarget = p; run(3); const marked = CB.has(p, 'mark'); pingTarget = null; run(60);
      add('mark: Ping marks its target and the mark fades after the ping ends', marked && !CB.has(p, 'mark'), marked);
      const c = setup('Rouge'); c.corrosionTimer = 100; add('statuses: corrosion and stun show up through the same query', CB.has(c, 'corrode') === true && CB.has(c, 'disable') === false);
      const z = setup('Prometheus'); CB.addStatus(z, 'burn', 100, { dps: 5 }); CB.addStatus(z, 'slow', 100, { mul: 0.5 }); CB.addStatus(z, 'mark', 100, {}); z.stunTimer = 50; z.corrosionTimer = 50; const er0 = errs(); run(5);
      add('statuses: all five icons draw without frame errors', errs() === er0);
    }

    // 7. Mines and shrapnel.
    {
      setup('Rouge', 9); immortal(); const px = player.x + player.w / 2, py = player.y + player.h / 2;
      const m = CB.layMine(px, py, { arm: 10 }); run(8); const unarmed = m.fuse === 0; run(5); const primed = m.fuse > 0;
      player.hp = player.maxHp = 500; player.shields = player.maxShields = 500; if (player.shieldFaces) { initShieldFaces(player); }
      const pool0 = player.hp + player.shields; run(30);
      add('mine: it does not trigger while arming, then primes when the player is close', unarmed && primed);
      add('mine: it goes off after the fuse and hurts the player, then is gone', pool0 - (player.hp + player.shields) > 20 && !CB.mines.includes(m), pool0 - (player.hp + player.shields));
      const e = setup('Rouge', 9); immortal(); e.x = 700; e.y = 300; nofaces(e); const m2 = CB.layMine(e.x + e.w / 2, e.y + e.h / 2, { arm: 0 }); const h0 = e.hp;
      playerBullets.push(bul(m2.x, m2.y, 30, { _isPlayerBullet: true })); run(2);
      add('mine: shooting it blows it up and burns and slows what is next to it', e.hp < h0 && CB.has(e, 'burn') && CB.has(e, 'slow'), e.hp + ' ' + h0);
      const k = setup('Raptor', 9); immortal(); k.x = 700; k.y = 300; nofaces(k); k.hp = 5; const mk = CB.layMine(k.x + k.w / 2, k.y + k.h / 2, { arm: 0 }); const r0 = CB.SK.run, mo0 = money;
      playerBullets.push(bul(mk.x, mk.y, 30)); run(2);
      add('mine: a kill by a mine pays 25 skill score and 25% of the ship score on top', k.dead && CB.SK.run - r0 === 25 && money - mo0 >= k.score * 1.25 - 1, (CB.SK.run - r0) + ' ' + (money - mo0));
      setup('Rouge', 9); immortal(); const c1 = CB.layMine(900, 600, { arm: 0 }), c2 = CB.layMine(930, 600, { arm: 0 }); c1.fuse = 1; run(1); run(8);
      add('mine: a blast sets off the mines beside it', !CB.mines.includes(c1) && !CB.mines.includes(c2));
      setup('Rouge', 9); for (let i = 0; i < 60; i++) CB.layMine(100 + i * 5, 100 + i * 3, { arm: 999 });
      add('mine: the field is capped at 28', CB.mines.length === 28, CB.mines.length);
      CB.reset(); add('mine: reset clears them', CB.mines.length === 0 && CB.caches.length === 0 && CB.shrap.length === 0);
      setup('Rouge', 9); immortal(); CB.shrapnel(900, 600, 200, 3, 0.01); add('shrapnel: capped at 48', CB.shrap.length === 48, CB.shrap.length);
      CB.reset(); player.hp = player.maxHp = 500; player.shields = 0; player.maxShields = 0; player.shieldFaces = null; const pp = player.hp;
      CB.shrap.push({ x: player.x + player.w / 2, y: player.y + player.h / 2, vx: 0, vy: 0, life: 20, dmg: 20, dead: false }); run(2);
      add('shrapnel: a piece that reaches the player hurts, once', pp - player.hp > 0 && CB.shrap.length === 0, pp - player.hp);
    }

    // 8. Caches.
    {
      setup('Rouge', 1); immortal(); run(700); add('cache: none on wave 1', CB.caches.length === 0);
      setup('Rouge', 4); immortal(); CB.reset(); run(700);
      const c = CB.caches[0];
      add('cache: wave 2 and up gets one after about 10 seconds', CB.caches.length === 1 && Math.hypot(c.x - 300, c.y - 330) > 240, CB.caches.length);
      add('cache: it is ringed by mines, more of them at higher risk', c && CB.mines.length === 2 + 2 * c.risk, CB.mines.length + ' risk ' + (c && c.risk));
      const mo0 = money, b0 = CB.buffMult(); player.x = c.x - player.w / 2; player.y = c.y - player.h / 2; CB.mines.forEach(m => m.arm = 999); run(2);
      add('cache: picking it up pays credits, score and an overcharge', CB.caches.length === 0 && money > mo0 && CB.buffMult() > b0 && CB.SK.run >= 60, (money - mo0) + ' x' + CB.buffMult());
      run(1); frameCount += 1000; add('cache: the overcharge runs out', CB.buffMult() === 1, CB.buffMult());
      setup('Rouge', 4); immortal(); CB.reset(); run(700); const c2 = CB.caches[0]; const life0 = c2.life; run(1500); add('cache: it expires if nobody takes it', CB.caches.length === 0 || CB.caches[0] !== c2, life0);
    }

    // 9. Skill rewards: damage, money, score.
    {
      setup('Prometheus'); CB.newRun(); const m = () => modOutgoingMult();
      const base = m(); for (let i = 0; i < 8; i++) CB.skill('weak', null, 0, 0);
      add('skill: damage stacks 4% per precision hit, capped at 5 stacks (+20%)', Math.abs(m() / base - 1.2) < 1e-9 && CB.SK.stacks === 5, m() / base);
      frameCount += 400; add('skill: the stacks run out after 6 seconds', Math.abs(m() / base - 1) < 1e-9 && CB.SK.stacks === 0);
      add('skill: the run score is added to the wave text and the game over text', /Skill score 40$/.test(CB.waveText()) && CB.SK.run === 40, CB.waveText());
      CB.newRun(); add('skill: a new run starts from zero', CB.waveText() === '' && window.runSkillScore === 0);
    }

    // 10. One behaviour per enemy.
    {
      const seen = new Set(); let e = setup('Raptor', 2); immortal(); e.speed = 3.8; e.fireRate = 70; for (let i = 0; i < 1500; i++) { gameLoop(); if (e._b) seen.add(e._b.ph); }
      add('Raptor: orbit, wind up, strafing run, break away - all four phases happen', seen.size === 4, [...seen].join(','));
      e = setup('Corsair', 9); immortal(); e.speed = 1.5; let maxOwn = 0, ever = false; for (let i = 0; i < 2200; i++) { gameLoop(); const n = CB.mines.filter(m => m.owner === e).length; maxOwn = Math.max(maxOwn, n); if (n) ever = true; }
      add('Corsair: it lays mines, never more than 3 at a time', ever && maxOwn <= 3, maxOwn);
      e = setup('Rouge', 4); immortal(); e.speed = 2; e.shields = 0; run(4);
      add('Rouge: with its shield down it falls back', e._b.ret > 0 || e._b.cool > 0, JSON.stringify(e._b));
      e = setup('Bulwark', 11); immortal(); const buddy = createEnemyObject('Rouge', 880, 330); buddy.speed = 0; buddy.fireRate = 99999; enemies.push(buddy); e.x = 900; e.y = 300; e.speed = 0.35;
      let aura = false; for (let i = 0; i < 700; i++) { gameLoop(); if (e._b && e._b.ph === 2 && buddy._dr === 0.4) aura = true; }
      add('Bulwark: the bastion aura covers its neighbours', aura);
      const nb = e._b; const probe = bul(buddy.x, buddy.y, 100); buddy._dr = 0.4; buddy._drT = frameCount + 5; add('Bulwark: inside the aura damage is cut by 40%', Math.abs(CB.mult(buddy, probe, null) - 0.6) < 1e-9);
      const pj = e.zones.byId.projector; pj.hp = 0; CB.breakZone(e, pj); e._b.ph = 0; e._b.T = 5; buddy._dr = 0; run(60); add('Bulwark: with the projector down there is no aura', pj.dead && e._b.ph === 0 && !buddy._dr, pj.dead + ' ' + e._b.ph + ' ' + buddy._dr);
      e = setup('Healer', 15); immortal(); const hurt = createEnemyObject('Bulwark', 800, 330); hurt.speed = 0; hurt.fireRate = 99999; hurt.hp = hurt.maxHp * 0.3; enemies.push(hurt); e.x = 900; e.y = 300; e.speed = 0.28;
      let jump = 0, last = hurt.hp; for (let i = 0; i < 900; i++) { gameLoop(); const d = hurt.hp - last; if (d > hurt.maxHp * 0.05) jump = Math.max(jump, d); last = hurt.hp; }
      add('Healer: a triage pulse heals the most hurt ship by about 8% in one go', jump > hurt.maxHp * 0.06 && jump < hurt.maxHp * 0.12, jump / hurt.maxHp);
    }
    {
      // Prometheus: sight, lock, then a heavy shell
      let e = setup('Prometheus', 16); immortal(); e.speed = 0.25; e._b = { T: 99999, ph: 0, a: 0, cool: 0, ret: 0, sT: 100 }; let warn0 = -1, shell0 = -1, lockAng = null, lockOk = true;
      for (let i = 0; i < 400; i++) { gameLoop(); if (warn0 < 0 && e._b.sW > 0) warn0 = i; if (e._b.sW > 0 && e._b.sW <= 19) { if (lockAng === null) lockAng = e._b.sAng; else if (e._b.sAng !== lockAng) lockOk = false; } if (shell0 < 0 && enemyBullets.some(b => b._srcType === 'Prometheus siege shell')) { shell0 = i; break; } }
      add('Prometheus: the siege shot shows a laser sight at least 70 frames before the shell', warn0 >= 0 && shell0 - warn0 >= 70, warn0 + ' ' + shell0);
      add('Prometheus: the aim locks for the last 20 frames', lockAng !== null && lockOk);
      const shell = enemyBullets.find(b => b._srcType === 'Prometheus siege shell');
      add('Prometheus: the shell is heavy but not a one-shot (25% of the player pool)', shell && shell.damage >= 90 && shell.damage <= 700 && shell.damage <= (player.maxHp + player.maxShields) * 0.26 + 91, shell && shell.damage);
      const sg = setup('Prometheus', 16); immortal(); sg._b = { T: 99999, ph: 0, a: 0, cool: 0, ret: 0, sT: 100 }; const lens = sg.zones.byId.siege; lens.hp = 0; CB.breakZone(sg, lens); run(300);
      add('Prometheus: with the siege lens down there is no siege shot', !enemyBullets.some(b => b._srcType === 'Prometheus siege shell'));
      // Dominion beam
      e = setup('Dominion', 17); immortal(); e.speed = 0.15; e.beamTimer = 80; let w0 = -1, f0 = -1, ang = null, frozen = true;
      for (let i = 0; i < 120; i++) { gameLoop(); if (w0 < 0 && e._bw > 0) w0 = i; if (e.beamTimer <= 12 && e.beamTimer > 0 && e._bwAng !== undefined) { if (ang === null) ang = e._bwAng; else if (e._bwAng !== ang) frozen = false; }
        const bm = enemyBullets.find(b => b.damage === ENEMIES.Dominion.beamDamage); if (bm && f0 < 0) { f0 = i; add('Dominion: the beam flies down the warned line', Math.abs(Math.atan2(bm.vy, bm.vx) - ang) < 1e-6, Math.atan2(bm.vy, bm.vx) + ' ' + ang); break; } }
      add('Dominion: the beam warns at least 40 frames ahead and the aim freezes for the last 12', w0 >= 0 && f0 - w0 >= 40 && frozen && ang !== null, w0 + ' ' + f0);
      // Dreadnaught: ordnance only in the second half of its health, with a warning first
      e = setup('Dreadnaught', 30); immortal(); e.beamTimer = 1e9; e.hp = e.maxHp * 0.6; run(900); const none = CB.mines.filter(m => m.owner === e).length;
      e.hp = e.maxHp * 0.49; e._b = null; dreadnaughtReinforceTriggered = true; enemies.length = 0; enemies.push(e); let ow0 = -1, mn0 = -1; for (let i = 0; i < 500; i++) { e.hp = e.maxHp * 0.49; gameLoop(); if (ow0 < 0 && e._b && e._b.ow > 0) ow0 = i; if (mn0 < 0 && CB.mines.some(m => m.owner === e)) { mn0 = i; break; } }
      add('Dreadnaught: no ordnance above half health', none === 0, none);
      add('Dreadnaught: below half health a ring of 8 mines follows a warning of at least 70 frames', ow0 >= 0 && mn0 - ow0 >= 70 && CB.mines.filter(m => m.owner === e).length === 8, ow0 + ' ' + mn0 + ' ' + CB.mines.length + ' ' + JSON.stringify({ hp: e.hp / e.maxHp, b: e._b, st: state, dead: e.dead, n: enemies.length, inE: enemies.includes(e), bt: e.beamTimer, fc: frameCount }));
    }

    // 11. Telegraph audit: no volley comes without a warning in the 45 frames before it.
    {
      const bad = [];
      for (const type of ['Raptor', 'Rouge', 'Corsair', 'Bulwark', 'Healer', 'Prometheus', 'Dominion', 'Dreadnaught']) {
        const e = setup(type, 17); immortal(); e.speed = ENEMIES[type].speed; e.fireRate = ENEMIES[type].fireRate; (e.turrets || []).forEach(t => t.shootTimer = 40 + (Math.random() * 60 | 0)); e.x = 700; e.y = 300;
        if (type === 'Dominion') e.beamTimer = 150; if (type === 'Dreadnaught') e.beamTimer = 1e9;
        const seen = new WeakSet(), c0 = CB.stats().cues; let lastTg = -999, shots = 0, unwarned = 0;
        for (let i = 0; i < 1100; i++) {
          // a bullet this frame must have been warned in the 45 frames before it: wind-up flash, siege sight, beam line or a charging muzzle
          const warnedBefore = e._tgActive > 0 || (e._b && e._b.sW > 0) || e._bw > 0 || CB.muzzleCharge(e) > 0; if (warnedBefore) lastTg = i - 1;
          gameLoop(); if (e._tgActive > 0 || (e._b && e._b.sW > 0) || e._bw > 0) lastTg = i;
          for (const b of enemyBullets) if (!seen.has(b)) { seen.add(b); if (b.hitscan || b._srcType) continue; shots++; if (i - lastTg > 45) unwarned++; }
        }
        const slow = type === 'Dreadnaught' || (e.turrets[0].fireRate >= 40); if (slow && CB.stats().cues === c0) unwarned++;   // the cue must actually be drawn
        if (shots < 4 || unwarned) bad.push(type + ' shots ' + shots + ' unwarned ' + unwarned);
      }
      add('telegraphs: every shot from every enemy type is warned first (flash, sight, line or a charging muzzle)', bad.length === 0, bad.join(' | '));
      const d = setup('Dreadnaught', 30); immortal(); d.beamTimer = 200; let warnF = 0, fired = false, side = false;
      for (let i = 0; i < 260; i++) { gameLoop(); if (d.beamWarningAngles && !fired) { warnF++; if (warnF === 30) { player.x = 326; player.y = 210; } } if (d.beamTimer > 600) { fired = true; break; } }
      add('telegraphs: the Dreadnaught beam warns at least 150 frames ahead', fired && warnF >= 150, fired + ' ' + warnF);
      add('telegraphs: a player who leaves the warned rays survives the beam', fired && state === 'playing' && player.hp > 0, state + ' ' + player.hp);
    }

    // 12. Time to kill.
    {
      const chk = CB.ttkCheck();
      add('ttk: every enemy is within 25% of its target (4 guns, front face)', chk.every(r => r.ok), chk.filter(r => !r.ok).map(r => r.type + ' ' + r.ttk + ' vs ' + r.target).join(' | '));
      const t = CB.ttkTable(['Prometheus', 'Rouge'], 'front');
      add('ttk: a gun far below the armor class reads immune, not a number', t.Prometheus['laser_repeater 3'] === null && t.Rouge['laser_repeater 3'] > 0);
      const a = CB.ttk('Rouge', 'laser_cannon', 4, 'front').seconds, b = CB.ttk('Rouge', 'laser_cannon', 4, 'pool').seconds;
      add('ttk: the whole shield pool takes at least as long as one face', b >= a, a + ' ' + b);
      const rt = CB.ttkTable(['Raptor', 'Rouge', 'Corsair', 'Bulwark', 'Prometheus', 'Dominion', 'Dreadnaught'], 'front'), col = 'laser_cannon 7';
      add('ttk: harder ships take longer with the same gun', ['Raptor', 'Rouge', 'Corsair', 'Bulwark', 'Prometheus', 'Dominion', 'Dreadnaught'].every((k, i, A) => i === 0 || rt[k][col] > rt[A[i - 1]][col]));
    }

    // 13. Waves 1-5 and the two enemies in them are exactly as before.
    {
      const sig = w => { const c = {}; w.enemies.forEach(n => c[n] = (c[n] || 0) + 1); return JSON.stringify(Object.keys(c).sort().map(k => [k, c[k]])) + w.reward; };
      const want = ['[["Raptor",3]]1000', '[["Raptor",4]]1500', '[["Raptor",3],["Rouge",1]]2500', '[["Raptor",2],["Rouge",2]]3500', '[["Raptor",1],["Rouge",3]]5000'];
      add('waves 1-5: same enemies, same counts, same rewards', WAVES.slice(0, 5).every((w, i) => sig(w) === want[i]), WAVES.slice(0, 5).map(sig).join(' '));
      const st = k => ['hp', 'shields', 'armor', 'speed', 'score', 'fireRate', 'armorType', 'size'].map(f => ENEMIES[k][f]).join('/');
      add('waves 1-5: Raptor and Rouge stats are unchanged', st('Raptor') === '120/130/200/3.8/100/70/light/2' && st('Rouge') === '500/520/200/2/350/55/medium/4', st('Raptor') + ' ' + st('Rouge'));
    }

    // 14. Debug scenarios spawn each mechanic on its own.
    {
      setup('Rouge', 9); immortal();
      const z = CB.debug('zones'); add('scenario zones: Prometheus and Dominion with zones', z.length === 2 && z.every(e => e.zones && e.zones.list.length > 8));
      const s = CB.debug('status'); add('scenario status: a burning, a slowed, a disabled and a marked ship', CB.has(s[0], 'burn') && CB.has(s[1], 'slow') && CB.has(s[2], 'disable') && CB.has(s[3], 'mark'));
      CB.debug('mines'); add('scenario mines: six mines near the player', CB.mines.length === 6);
      CB.debug('cache'); add('scenario cache: one cache with its ring', CB.caches.length === 1 && CB.mines.length === 6);
      CB.debug('shrapnel'); add('scenario shrapnel: a burst of pieces', CB.shrap.length === 24);
      const bh = CB.debug('behaviors'); add('scenario behaviors: eight ship types', bh.length === 8 && new Set(bh.map(e => e.type)).size === 8);
      const dr = CB.debug('dreadnaught'); add('scenario dreadnaught: below half health', dr[0].hp < dr[0].maxHp * 0.5);
      const tg = CB.debug('telegraph'); run(30); add('scenario telegraph: the Dominion beam warning is up', tg[0]._bw > 0);
      add('scenario ttk: returns the table', Object.keys(CB.debug('ttk')).length >= 9);
      add('scenario: unknown names do nothing', CB.debug('nope') === null);
    }

    // 15. Drawing and quality.
    {
      const er = errs();
      for (const q of ['low', 'high']) { gameSettings.quality = q; applyQuality(); setup('Rouge', 9); immortal(); CB.debug('zones'); CB.debug('mines'); CB.layMine(500, 200, { arm: 0 }).fuse = 10; CB.debug('cache'); CB.shrapnel(400, 300, 10, 2, 0.01); const ee = createEnemyObject('Prometheus', 700, 300); enemies.push(ee); CB.addStatus(ee, 'burn', 50, { dps: 3 }); CB.addStatus(ee, 'mark', 50, {}); run(60); }
      gameSettings.quality = 'high'; applyQuality();
      add('drawing: zones, statuses, mines, cache and shrapnel draw on Low and High without frame errors', errs() === er);
      const fr = (await (await fetch('index.html')).text()), sw = await (await fetch('sw.js')).text();
      add('files: combat.js is loaded by the page and cached by the service worker', /<script src="combat.js"><\/script>/.test(fr) && /"\.\/combat\.js"/.test(sw));
      add('files: version label and cache name say 1.12.1', /v1\.12\.1/.test(fr) && /galactic-horizons-v1\.12\.1/.test(sw));
    }
    add('combat: no frame errors anywhere in the combat tests', errs() === e0, window.__ghErrors && window.__ghErrors.last);
    return R;
  });
  for (const [name, ok, detail] of out6) report(name, ok, detail);
  report('combat: no uncaught page errors', errs4.length === 0, errs4.slice(0, 2).join(' | '));
  await page4.close();
}

// ───────────── R1 (1.12.1): Story Mode scale, camera, movement ─────────────
{
  const page5 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs5 = []; page5.on('pageerror', e => errs5.push(e.message));
  await page5.goto(`http://localhost:${port}/index.html`);
  await page5.waitForTimeout(1200);
  const out7 = await page5.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, ok, detail]);
    const errs = () => (window.__ghErrors ? window.__ghErrors.count : 0);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    const e0 = errs();
    let vibrations = 0; navigator.vibrate = () => { vibrations++; return true; };
    loginGuest();
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const vis = id => [...document.querySelectorAll('#topMenu button')].filter(b => b.style.display !== 'none').map(b => b.textContent.trim());
    document.getElementById('topMenu').style.display = 'block';
    add('r1 menu: the top menu shows Account, Story Mode, Settings', JSON.stringify(vis()) === JSON.stringify(['Account', 'Story Mode', 'Settings']), vis().join(','));
    add('r1 menu: Arena, Universe and Base are hidden but still in the page', document.querySelectorAll('#topMenu .legacyBtn').length === 3);
    enterStoryMenu();
    add('r1 menu: Story Mode opens its own menu', document.getElementById('storyMenu').style.display === 'block' && document.getElementById('topMenu').style.display === 'none');
    backToTopMenu();
    add('r1 menu: Back returns to the top menu', document.getElementById('topMenu').style.display === 'block' && document.getElementById('storyMenu').style.display === 'none');

    // Start as Comet
    const am0 = aimMode; const stored0 = localStorage.getItem('gh_aimMode');
    enterStoryMenu(); startStory('Comet');
    const quiet = () => { document.querySelectorAll('.menu,[id*=card],[id=wavesConfirm]').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }); };
    quiet(); enemies.length = 0; run(3);
    add('r1 start: Story Mode is on and the game is playing', window.gameMode === 'story' && state === 'playing' && usesOpenMap());
    add('r1 aim: the crosshair is the only aim mode, and it is not saved', aimMode === 'crosshair' && localStorage.getItem('gh_aimMode') === stored0);
    add('r1 scale: Comet is 32 long, 24 tall', player.w === 32 && player.h === 24, player.w + 'x' + player.h);
    add('r1 scale: view is 420 world units tall at base zoom (up to 8% more when zoomed out)', Math.abs(GAME_H / ST.zBase() - 420) < 0.01 && viewH >= 419.9 && viewH <= 420 / 0.92 + 0.5, viewH + '');
    add('r1 ammo: no magazine in Story Mode', player.magMax === 0 && !usesReload(player));
    // size ladder
    const sz = {}; for (const t of ST.T.spawnList) { const e = ST.spawnAt(t, 100, 100); sz[t] = e; }
    add('r1 scale: ladder is strictly growing', ST.T.spawnList.every((t, i) => i === 0 || sz[t].w >= sz[ST.T.spawnList[i - 1]].w), ST.T.spawnList.map(t => sz[t].w).join(','));
    add('r1 scale: a capital ship barely fits (Dominion 90-100% of the view height)', sz.Dominion.h <= viewH && sz.Dominion.h >= viewH * 0.9, sz.Dominion.h + ' of ' + viewH);
    add('r1 scale: Dreadnaught is bigger than the screen both ways', sz.Dreadnaught.w > viewW && sz.Dreadnaught.h > viewH, sz.Dreadnaught.w + 'x' + sz.Dreadnaught.h + ' vs ' + Math.round(viewW) + 'x' + Math.round(viewH));
    add('r1 scale: height is 0.75 of the length', Object.values(sz).every(e => Math.abs(e.h - e.w * 0.75) < 1));
    add('r1 scale: turret offsets grew by exactly the hull factor', sz.Dominion._stScale > 2 && sz.Dominion.turrets.every((t, i) => Math.abs(t.rx - ENEMIES.Dominion.turrets[i].rx * sz.Dominion._stScale) < 0.5 && Math.abs(t.ry - ENEMIES.Dominion.turrets[i].ry * sz.Dominion._stScale) < 0.5), 'k=' + sz.Dominion._stScale);
    enemies.length = 0;

    // movement + boost
    mobileJoy.active = true; mobileJoy.dx = 1; mobileJoy.dy = 0; run(90);
    const cruise = Math.hypot(player.vx, player.vy);
    add('r1 move: cruise reaches max speed', Math.abs(cruise - player.maxSpeed) < 0.2, cruise + ' / ' + player.maxSpeed);
    Input.tap('boostToggle'); run(3);
    add('r1 boost: toggle turns it on', ST.S.boostOn && player.boosting);
    run(60); const bs = Math.hypot(player.vx, player.vy);
    add('r1 boost: weak, 1.35x top speed', Math.abs(bs / cruise - 1.35) < 0.03, (bs / cruise).toFixed(3));
    add('r1 boost: it burns fuel (1 per frame)', ST.S.fuel < ST.S.maxFuel - 55 && ST.S.fuel > ST.S.maxFuel - 75, ST.S.fuel + '');
    Input.tap('boostToggle'); run(3);
    add('r1 boost: toggle turns it off', !ST.S.boostOn && !player.boosting);
    Input.tap('boostToggle'); run(320);
    add('r1 boost: an empty tank ends it and locks it', !ST.S.boostOn && ST.S.fuelLock && ST.S.fuel < ST.S.maxFuel * 0.25, ST.S.fuel + '');
    Input.tap('boostToggle'); run(2);
    add('r1 boost: cannot start while locked', !ST.S.boostOn);

    // dash
    mobileJoy.dx = 0; mobileJoy.dy = 0; run(150); player.vx = player.vy = 0;
    ST.S.charges = ST.S.maxCharges; ST.S.refill = 0;
    const v1 = vibrations; const x0 = player.x;
    mobileJoy.dx = 0; mobileJoy.dy = -1; Input.tap('dash'); run(1);
    add('r1 dash: spends one charge', ST.S.charges === ST.S.maxCharges - 1, ST.S.charges + '');
    add('r1 dash: gives i-frames', player.dodgeIFrames > 8, player.dodgeIFrames + '');
    const hp0 = player.hp, sh0 = player.shields; applyDamage(player, { damage: 50, x: player.x, y: player.y, vx: 1, vy: 0, w: 4, h: 4, owner: 'enemy' });
    add('r1 dash: damage is ignored during the dash', player.hp === hp0 && player.shields === sh0);
    const y0 = player.y; run(9);
    add('r1 dash: goes the way you steer (up)', player.y < y0 - 100 && Math.abs(player.x - x0) < 20, 'dy=' + (player.y - y0));
    add('r1 dash: vibrates', vibrations > v1);
    mobileJoy.dx = 0; mobileJoy.dy = 0;
    for (let i = 0; i < ST.S.maxCharges + 3; i++) { Input.tap('dash'); run(12); }
    add('r1 dash: no charges, no dash', ST.S.charges === 0 && ST.S.dashT === 0);
    run(ST.T.dash.refill + 5);
    add('r1 dash: one charge comes back after the refill time', ST.S.charges === 1, ST.S.charges + '');
    add('r1 dash: Comet has 4 charges', ST.S.maxCharges === 4);

    // momentum
    mobileJoy.dx = 1; mobileJoy.dy = 0; ST.S.mom = 0; run(400);
    add('r1 momentum: it builds while you stay fast', ST.S.mom > 40, ST.S.mom.toFixed(1));
    ST.S.mom = 60; run(1);
    add('r1 momentum: the engine flame takes the tier colour', player._flameColor === ST.T.mom.colors[ST.S.tier] && ST.S.tier >= 2, player._flameColor + ' tier ' + ST.S.tier);
    _thrusterParticles.length = 0; run(4);
    add('r1 momentum: thruster particles use that colour', _thrusterParticles.some(p => p.color === ST.T.mom.colors[ST.S.tier]));
    ST.S.mom = 80; ST.S.fuelLock = false; player.dodgeIFrames = 0; player.vx = player.vy = 0;
    applyDamage(player, { damage: 30, x: player.x, y: player.y, vx: 1, vy: 0, w: 4, h: 4, owner: 'enemy' });
    add('r1 momentum: a hit costs 40%', Math.abs(ST.S.mom - 48) < 0.5, ST.S.mom + '');
    mobileJoy.dx = 0; mobileJoy.dy = 0; ST.S.mom = 50; run(240);
    add('r1 momentum: stopping bleeds it away', ST.S.mom < 25, ST.S.mom.toFixed(1));

    // camera
    mobileJoy.dx = 0; mobileJoy.dy = 0; player.x = 3000; player.y = 1800; player.vx = player.vy = 0;
    aimCursor.sx = GAME_W / 2; aimCursor.sy = GAME_H / 2; run(120);
    const zc = ST.S.cam.zoomOut;
    aimCursor.sx = GAME_W - 16; aimCursor.sy = GAME_H / 2; run(120);
    const hx = (player.x + player.w / 2 - ST.S.cam.x) * ST.S.cam.zt + GAME_W / 2;
    add('r1 camera: the crosshair at the edge zooms out a little (under 8%)', zc < 0.005 && ST.S.cam.zoomOut > 0.04 && ST.S.cam.zoomOut <= 0.081, zc.toFixed(3) + ' -> ' + ST.S.cam.zoomOut.toFixed(3));
    add('r1 camera: the screen leans toward the crosshair, the ship stays in view', hx < GAME_W * 0.42 && hx > GAME_W * 0.2, Math.round(hx) + ' of ' + GAME_W);
    add('r1 camera: aim point sits where the crosshair is drawn', Math.abs(((aimCursor.x - ST.S.cam.x) * ST.S.cam.zt + GAME_W / 2) - aimCursor.sx) < 1.5);
    let worst = 1;
    for (const [px, py, cx, cy] of [[10, 10, 16, 16], [5990, 3590, GAME_W - 16, GAME_H - 16], [10, 3590, 16, GAME_H - 16], [5990, 10, GAME_W - 16, 16], [10, 10, GAME_W - 16, GAME_H - 16]]) {
      player.x = px; player.y = py; aimCursor.sx = cx; aimCursor.sy = cy; run(150);
      const sx = (player.x + player.w / 2 - ST.S.cam.x) * ST.S.cam.zt + GAME_W / 2, sy = (player.y + player.h / 2 - ST.S.cam.y) * ST.S.cam.zt + GAME_H / 2;
      worst = Math.min(worst, sx / GAME_W, 1 - sx / GAME_W, sy / GAME_H, 1 - sy / GAME_H);
    }
    add('r1 camera: at every world corner the ship stays at least 22% in from the screen edge', worst > 0.22, 'worst ' + worst.toFixed(3));
    add('r1 camera: culling uses the visible area', Math.abs(viewW - GAME_W / ST.S.cam.zt) < 0.01);

    // PC aim: the raw mouse position moves the crosshair
    ST.S.m.x = 300; ST.S.m.y = 200; run(2);
    add('r1 aim: the mouse moves the crosshair in screen space', Math.abs(aimCursor.sx - 300) < 1 && Math.abs(aimCursor.sy - 200) < 1, aimCursor.sx + ',' + aimCursor.sy);

    // fire: the fire input shoots toward the crosshair
    enemies.length = 0; playerBullets.length = 0; player.x = 3000; player.y = 1800; aimCursor.sx = GAME_W * 0.8; aimCursor.sy = GAME_H / 2; ST.S.m.x = 0; ST.S.m.y = 0; run(30);
    Input.setVirtual('fire', true); run(20); Input.setVirtual('fire', false);
    add('r1 fire: the fire input shoots', playerBullets.length > 0, playerBullets.length + '');
    add('r1 fire: shots go toward the crosshair (right)', playerBullets.length > 0 && playerBullets.every(b => b.vx > 0), '');

    // the old buttons are dead in Story Mode
    {
      let called = 0; const o1 = window.activateSpecial, o2 = window.activatePing, o3 = window.cycleFormation, o4 = window.cycleMissileKind;
      window.activateSpecial = window.activatePing = window.cycleFormation = window.cycleMissileKind = () => { called++; };
      Input.tap('special'); Input.tap('ping'); Input.tap('formation'); Input.tap('cycleMissile'); Input.tap('reload'); Input.tap('deploy'); run(4);
      window.activateSpecial = o1; window.activatePing = o2; window.cycleFormation = o3; window.cycleMissileKind = o4;
      add('r1 legacy: special, ping, formation, missile type, reload and deploy do nothing in Story Mode', called === 0, called + ' calls');
      keys.ShiftLeft = true; run(5); keys.ShiftLeft = false; run(2);
      add('r1 legacy: holding Shift does not start the old boost (it dashes)', !player.boosting || ST.S.boostOn);
    }

    // death and respawn
    player.dodgeIFrames = 0; player.hp = 0; run(2);
    add('r1 death: the ship is destroyed and a timer runs', ST.S.deadT > 0);
    run(100);
    add('r1 death: it comes back at the start with full health', player.hp === player.maxHp && ST.S.deadT === 0 && state === 'playing', player.hp + '');

    // other heroes
    for (const [h, w, ch] of [['Vengeance', 41, 3], ['Retribution', 50, 3]]) {
      ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(h); quiet(); enemies.length = 0; run(3);
      add('r1 ' + h + ': length ' + w + ', ' + ch + ' dashes', player.w === w && ST.S.maxCharges === ch, player.w + ' ' + ST.S.maxCharges);
    }
    startStory('Comet'); quiet();

    // leave: back to a clean menu, aim mode restored
    ST.leave();
    add('r1 leave: the mode and aim mode are restored', window.gameMode === 'arena' && aimMode === am0 && document.getElementById('topMenu').style.display === 'block' && state === 'menu', window.gameMode + ' ' + aimMode);
    // Arena still works after Story Mode
    enterArenaMenu(); infiniteMode = false; setPlayerShip('Starlight'); currentWave = 0; nextWave(); run(10);
    add('r1 arena: Arena still starts and runs after Story Mode', state === 'playing' && enemies.length > 0 && player.w < 30 && window.gameMode === 'arena', player.w + ' ' + enemies.length);
    // vibration setting
    const vb = vibrations; gameSettings.vibration = false; ST.buzz(20, 'x'); const off = vibrations === vb; gameSettings.vibration = true; ST.buzz(20, 'x');
    add('r1 haptics: the Vibration setting switches them off', off && vibrations === vb + 1);
    add('r1: no frame errors in the whole Story block', errs() === e0, window.__ghErrors && window.__ghErrors.last);
    return R;
  });
  for (const [name, ok, detail] of out7) report(name, ok, detail);
  report('r1: no uncaught page errors', errs5.length === 0, errs5.slice(0, 2).join(' | '));
  await page5.close();

  // Real touch: a phone-sized page, taps and drags on the Story Mode controls.
  const ctxM = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
    userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' });
  const pm = await ctxM.newPage(); const errsM = []; pm.on('pageerror', e => errsM.push(e.message));
  await pm.goto(`http://localhost:${port}/index.html`); await pm.waitForTimeout(1200);
  await pm.evaluate(() => { window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {}; loginGuest(); enterStoryMenu(); startStory('Comet');
    document.querySelectorAll('.menu,[id*=card],[id=wavesConfirm]').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }); enemies.length = 0; for (let i = 0; i < 5; i++) gameLoop(); });
  const J = (fn) => pm.evaluate(fn);
  const rect = async id => pm.evaluate(i => { const r = document.getElementById(i).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, vis: r.width > 0 && getComputedStyle(document.getElementById(i).parentElement).display !== 'none' }; }, id);
  const mr = {}; for (const id of ['stStick', 'stBoost', 'stPad', 'stDash', 'stFire']) mr[id] = await rect(id);
  report('r1 touch: GAME_H is 420 on a phone and the view is 420 tall (up to 8% more zoomed out)', (await J(() => GAME_H === 420 && viewH >= 419.9 && viewH <= 457)));
  report('r1 touch: the Story controls are on screen (stick, boost, aim pad, dash, fire)', Object.values(mr).every(r => r.vis && r.x > 0 && r.x < 844 && r.y > 0 && r.y < 390), JSON.stringify(Object.fromEntries(Object.entries(mr).map(([k, v]) => [k, [Math.round(v.x), Math.round(v.y)]]))));
  report('r1 touch: fire, aim and dash are on the right, boost and stick on the left', mr.stFire.x > 422 && mr.stPad.x > 422 && mr.stDash.x > 422 && mr.stBoost.x < 422 && mr.stStick.x < 422);
  report('r1 touch: the old Arena mobile controls are hidden', await J(() => { const u = document.getElementById('mobileUI'); return !u || getComputedStyle(u).display === 'none'; }));
  // Real held touch through CDP
  const cdp = await ctxM.newCDPSession(pm);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  await touch('touchStart', [{ x: mr.stFire.x, y: mr.stFire.y, id: 1 }]); await pm.waitForTimeout(80);
  report('r1 touch: holding FIRE fires', await J(() => Input.fire() === true));
  await touch('touchEnd', []); await pm.waitForTimeout(80);
  report('r1 touch: letting go stops it', await J(() => Input.fire() === false));
  // dash button
  await J(() => { ST.S.charges = ST.S.maxCharges; });
  await pm.touchscreen.tap(mr.stDash.x, mr.stDash.y); await pm.waitForTimeout(50);
  report('r1 touch: the DASH button dashes', await J(() => { for (let i = 0; i < 2; i++) gameLoop(); return ST.S.charges === ST.S.maxCharges - 1; }));
  // boost button
  await pm.touchscreen.tap(mr.stBoost.x, mr.stBoost.y); await pm.waitForTimeout(50);
  report('r1 touch: the BOOST button toggles boost', await J(() => { for (let i = 0; i < 3; i++) gameLoop(); return ST.S.boostOn; }));
  await pm.touchscreen.tap(mr.stBoost.x, mr.stBoost.y); await pm.waitForTimeout(50);
  report('r1 touch: the BOOST button toggles it off', await J(() => { for (let i = 0; i < 3; i++) gameLoop(); return !ST.S.boostOn; }));
  // stick drag -> moves
  await J(() => { player.x = 3000; player.y = 1800; player.vx = player.vy = 0; });
  await touch('touchStart', [{ x: mr.stStick.x, y: mr.stStick.y, id: 2 }]);
  await touch('touchMove', [{ x: mr.stStick.x + 50, y: mr.stStick.y, id: 2 }]); await pm.waitForTimeout(60);
  await J(() => { for (let i = 0; i < 40; i++) gameLoop(); });
  report('r1 touch: dragging the left stick moves the ship', await J(() => player.x > 3010 && mobileJoy.dx > 0.5), await J(() => player.x + ' dx ' + mobileJoy.dx));
  await touch('touchEnd', []);
  // trackpad drag -> moves the crosshair
  const before = await J(() => ({ x: aimCursor.sx, y: aimCursor.sy }));
  await touch('touchStart', [{ x: mr.stPad.x, y: mr.stPad.y, id: 3 }]);
  await touch('touchMove', [{ x: mr.stPad.x + 20, y: mr.stPad.y - 10, id: 3 }]); await pm.waitForTimeout(60);
  await touch('touchEnd', []);
  const after = await J(() => ({ x: aimCursor.sx, y: aimCursor.sy }));
  report('r1 touch: dragging the aim pad moves the crosshair the same way', after.x > before.x + 20 && after.y < before.y - 10, JSON.stringify(before) + ' -> ' + JSON.stringify(after));
  report('r1 touch: no uncaught page errors on the phone page', errsM.length === 0, errsM.slice(0, 2).join(' | '));
  await ctxM.close();
}
report('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
await browser.close(); server.close();
const failed = results.filter(x => !x).length;
console.log(failed ? `\n${failed} FAILED` : `\nALL ${results.length} PASSED`);
process.exit(failed ? 1 : 0);
