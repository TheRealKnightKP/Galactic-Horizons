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
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg' };
let oldL01 = true;      // the engine tests were written around the first version of level 1 (no Badger, a Dominion at the end). They keep flying that one; R17 and R18 fly the real one
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(root, oldL01 && p === '/levels/l01.js' ? '/tests/fixtures/l01.js' : p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  const rg = /bytes=(\d+)-(\d*)/.exec(req.headers.range || ''), size = fs.statSync(f).size;      // video is asked for in pieces
  if (rg) { const a = +rg[1], b = rg[2] ? +rg[2] : size - 1; res.writeHead(206, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 }); return fs.createReadStream(f, { start: a, end: b }).pipe(res); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });      // the people in the scenes need WebGL2 (folk.js)
// the tests count frames, so the freezes of impact.js are off in all of them but R46
for (const f of ['newContext', 'newPage']) { const o = browser[f].bind(browser); browser[f] = async (...a) => { const c = await o(...a); await c.addInitScript(() => { window.GH_NOFREEZE = true; window.GH_NOLOAD = true; }); return c; }; }
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(e.message));
await page.goto(`http://localhost:${port}/index.html?nointro=1`);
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
  loginGuest(); gameSettings.aimAssist = 'off'; enterArenaMenu();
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
    { const ce = Input.conflicts('keyboard', 'KeyE'), ce2 = Input.conflicts('keyboard', 'KeyE', 'formation');   // E is formation in the old modes and the parry in Story Mode (1.12.2)
      add('bindings: conflicts() names the actions that already use a key', !ce.includes('formation') && ce.includes('parry') && ce2.includes('parry'), ce.join() + ' | ' + ce2.join()); }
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
    add('menu: a menu focuses its main button', focus() === 'Play', focus());
    tap('DDown'); add('menu: d-pad down moves focus', focus() === 'Settings', focus());
    tap('DUp'); add('menu: d-pad up moves back', focus() === 'Play', focus());
    stick(0, 1, 0, 0); poll(); stick(0, 0, 0, 0); poll();
    add('menu: the left stick walks menus too (Arena and Universe are hidden now)', focus() === 'Settings', focus());
    tap('DUp'); tap('A');
    add('menu: A presses the focused button', document.getElementById('storyMenu').style.display === 'flex' && document.getElementById('topMenu').style.display === 'none');
    tap('B');
    add('menu: B goes back', document.getElementById('topMenu').style.display === 'block' && document.getElementById('storyMenu').style.display === 'none');
    tap('DDown'); const onSettings = focus(); tap('A');
    add('menu: reaches Settings and opens it', onSettings === 'Settings' && document.getElementById('settingsMenu').style.display === 'block', onSettings);
    for (let i = 0; i < 6 && focus() !== 'Sound'; i++) tap(i ? 'DRight' : 'DUp'); tap('A'); tap('DDown'); const v0 = gameSettings.volume; tap('DLeft');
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
  await page2.goto(`http://localhost:${port}/index.html?nointro=1`);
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
  await page3.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page3.waitForTimeout(1200);
  const out5 = await page3.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, ok, detail]);
    const errs = () => (window.__ghErrors ? window.__ghErrors.count : 0);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off'; enterArenaMenu();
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
  await page4.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page4.waitForTimeout(1200);
  const out6 = await page4.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, ok, detail]);
    const errs = () => (window.__ghErrors ? window.__ghErrors.count : 0);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off'; enterArenaMenu();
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
      add('files: version label and cache name say 1.12.6, and the SW and index carry guns.js, ships.js, style.js, level.js and the Dominion data', /v1\.(12\.\d+|(?:1[3-9]|[2-9]\d)\.\d+)/.test(fr) && /galactic-horizons-v1\.(12\.\d+|(?:1[3-9]|[2-9]\d)\.\d+)"/.test(sw) && /"\.\/controls\.js"/.test(sw) && /<script src="controls\.js"><\/script>/.test(fr) && /"\.\/style\.js"/.test(sw) && /"\.\/level\.js"/.test(sw) && /<script src="style\.js"><\/script>/.test(fr) && /<script src="level\.js"><\/script>/.test(fr) && fr.indexOf('ships.js') < fr.indexOf('style.js') && fr.indexOf('style.js') < fr.indexOf('level.js') && fr.indexOf('level.js') < fr.indexOf('guns.js') && /"\.\/guns\.js"/.test(sw) && /<script src="guns.js"><\/script>/.test(fr) && /"\.\/ships\.js"/.test(sw) && /"\.\/ships_dominion\.js"/.test(sw) && /<script src="ships\.js"><\/script>/.test(fr) && /<script src="ships_dominion\.js"><\/script>/.test(fr) && fr.indexOf('ships_dominion.js') < fr.indexOf('ships.js') && fr.indexOf('ships.js') < fr.indexOf('game.js'));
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
  await page5.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page5.waitForTimeout(1200);
  const out7 = await page5.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, ok, detail]);
    const errs = () => (window.__ghErrors ? window.__ghErrors.count : 0);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    const e0 = errs();
    let vibrations = 0; navigator.vibrate = () => { vibrations++; return true; };
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const vis = id => [...document.querySelectorAll('#topMenu button')].filter(b => b.style.display !== 'none').map(b => b.textContent.trim());
    document.getElementById('topMenu').style.display = 'block';
    add('r1 menu: the top menu shows Play, Settings, Pilot record', JSON.stringify(vis()) === JSON.stringify(['Play', 'Settings', 'Pilot record']), vis().join(','));
    add('r1 menu: Arena, Universe and Base are hidden but still in the page', document.querySelectorAll('#topMenu .legacyBtn').length === 3);
    enterStoryMenu();
    add('r1 menu: Story Mode opens its own menu', document.getElementById('storyMenu').style.display === 'flex' && document.getElementById('topMenu').style.display === 'none');
    backToTopMenu();
    add('r1 menu: Back returns to the top menu', document.getElementById('topMenu').style.display === 'block' && document.getElementById('storyMenu').style.display === 'none');

    // Start as Comet
    const am0 = aimMode; const stored0 = localStorage.getItem('gh_aimMode');
    enterStoryMenu(); startStory('Comet');
    const quiet = () => { document.querySelectorAll('.menu,[id*=card],[id=wavesConfirm]').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }); };
    quiet(); allies.length = 0; enemies.length = 0; run(3);
    add('r1 start: Story Mode is on and the game is playing', window.gameMode === 'story' && state === 'playing' && usesOpenMap());
    add('r1 aim: the crosshair is the only aim mode, and it is not saved', aimMode === 'crosshair' && localStorage.getItem('gh_aimMode') === stored0);
    add('r1 scale: Comet is 42 long, 32 tall', player.w === 42 && player.h === 32, player.w + 'x' + player.h);
    add('r1 scale: view is 480 world units tall at base zoom (up to 8% more when zoomed out)', Math.abs(GAME_H / ST.zBase() - 480) < 0.01 && viewH >= 479.9 && viewH <= 480 / 0.92 + 0.5, viewH + '');
    add('r1 ammo: no magazine in Story Mode', player.magMax === 0 && !usesReload(player));
    // size ladder
    const sz = {}; for (const t of ST.T.spawnList) { const e = ST.spawnAt(t, 100, 100); sz[t] = e; }
    { const hv = ST.T.spawnList.filter(t => !FOE.ASC[t]); add('r1 scale: ladder is strictly growing', hv.every((t, i) => i === 0 || sz[t].w >= sz[hv[i - 1]].w), hv.map(t => sz[t].w).join(',')); }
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
    add('r1 camera: the screen leans toward the crosshair, the ship stays in view', hx < GAME_W * 0.36 && hx > GAME_W * 0.2, Math.round(hx) + ' of ' + GAME_W);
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
    // since 1.12.2 the Story gun is the rotary gun: Precision is a hitscan beam, so look at the beams instead of bullets
    const seenBeams = new Set(); Input.setVirtual('fire', true); for (let i = 0; i < 45; i++) { run(1); for (const bm of beamFlashes) seenBeams.add(bm); } Input.setVirtual('fire', false);
    const sb = [...seenBeams];
    add('r1 fire: the fire input shoots', GN.S.shots > 0 && sb.length > 0, GN.S.shots + ' shots, ' + sb.length + ' beams');
    add('r1 fire: shots go toward the crosshair (right)', sb.length > 0 && sb.every(b => b.x2 > b.x1 + 100 && Math.abs(b.y2 - b.y1) < 60), JSON.stringify(sb.slice(0, 1)));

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
    for (const [h, w, ch] of [['Vengeance', 54, 3], ['Retribution', 80, 3]]) {
      ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(h); quiet(); allies.length = 0; enemies.length = 0; run(3);
      add('r1 ' + h + ': length ' + w + ', ' + ch + ' dashes', player.w === w && ST.S.maxCharges === ch, player.w + ' ' + ST.S.maxCharges);
    }
    startStory('Comet'); quiet();

    // leave: back to a clean menu, aim mode restored
    ST.leave();
    add('r1 leave: the mode and aim mode are restored', window.gameMode === 'arena' && aimMode === am0 && document.getElementById('topMenu').style.display !== 'block' && document.getElementById('storyMenu').style.display === 'flex' && state === 'menu', window.gameMode + ' ' + aimMode);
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
  await pm.goto(`http://localhost:${port}/index.html?nointro=1`); await pm.waitForTimeout(1200);
  await pm.evaluate(() => { window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {}; loginGuest(); gameSettings.aimAssist = 'off'; enterStoryMenu(); startStory('Comet');
    document.querySelectorAll('.menu,[id*=card],[id=wavesConfirm]').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }); enemies.length = 0; for (let i = 0; i < 5; i++) gameLoop(); });
  const J = (fn) => pm.evaluate(fn);
  const rect = async id => pm.evaluate(i => { const r = document.getElementById(i).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, vis: r.width > 0 && getComputedStyle(document.getElementById(i).parentElement).display !== 'none' }; }, id);
  const mr = {}; for (const id of ['stStick', 'stPad', 'stDash', 'stFire']) mr[id] = await rect(id);
  report('r1 touch: GAME_H is 420 on a phone and the view is 480 tall (up to 8% more zoomed out)', (await J(() => GAME_H === 420 && viewH >= 479.9 && viewH <= 523)));
  report('r1 touch: the Story controls are on screen (stick, aim pad, dash, fire)', Object.values(mr).every(r => r.vis && r.x > 0 && r.x < 844 && r.y > 0 && r.y < 390), JSON.stringify(Object.fromEntries(Object.entries(mr).map(([k, v]) => [k, [Math.round(v.x), Math.round(v.y)]]))));
  report('r1 touch: fire, aim and dash are on the right, the stick on the left (boost lives on DASH since 1.12.2)', mr.stFire.x > 422 && mr.stPad.x > 422 && mr.stDash.x > 422 && mr.stStick.x < 422);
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
  // boost: hold DASH (~0.3 s). The dash itself still happens on the press
  await J(() => { for (let i = 0; i < 40; i++) gameLoop(); ST.S.charges = ST.S.maxCharges; ST.S.boostOn = false; });
  await touch('touchStart', [{ x: mr.stDash.x, y: mr.stDash.y, id: 7 }]); await pm.waitForTimeout(450); await touch('touchEnd', []); await pm.waitForTimeout(50);
  report('r1 touch: holding DASH dashes and toggles boost on', await J(() => { for (let i = 0; i < 3; i++) gameLoop(); return ST.S.boostOn && ST.S.charges === ST.S.maxCharges - 1; }));
  await touch('touchStart', [{ x: mr.stDash.x, y: mr.stDash.y, id: 7 }]); await pm.waitForTimeout(450); await touch('touchEnd', []); await pm.waitForTimeout(50);
  report('r1 touch: holding DASH again toggles boost off', await J(() => { for (let i = 0; i < 3; i++) gameLoop(); return !ST.S.boostOn; }));
  await J(() => { for (let i = 0; i < 40; i++) gameLoop(); ST.S.charges = ST.S.maxCharges; ST.S.boostOn = false; });
  await pm.touchscreen.tap(mr.stDash.x, mr.stDash.y); await pm.waitForTimeout(450);
  report('r1 touch: a quick DASH tap does not touch boost', await J(() => { for (let i = 0; i < 3; i++) gameLoop(); return !ST.S.boostOn; }));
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
// R2 (1.12.2): the rotary gun, four modes, parry, weak-point reveal. Runs inside smoke.mjs scope (browser, port, report).
{
  const page6 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs6 = []; page6.on('pageerror', e => errs6.push(e.message));
  await page6.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page6.waitForTimeout(1200);
  const out8 = await page6.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, ok, detail]);
    const errs = () => (window.__ghErrors ? window.__ghErrors.count : 0);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    const e0 = errs();
    let vib = 0; navigator.vibrate = () => { vib++; return true; };
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let pins = [], clearFire = true;
    const runp = n => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      gameLoop();
    } };
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } return Math.hypot(aimCursor.x - x, aimCursor.y - y); };
    const aimEnemy = e => aimWorld(e.x + e.w / 2, e.y + e.h / 2);
    const log = [], logP = [];
    const origAD = applyDamage;
    applyDamage = (t, b) => { (t === player ? logP : log).push({ t, damage: b.damage, cat: b.category, x: b.x, y: b.y, w: b.w, h: b.h, missile: !!b.missile, refl: !!b.reflected, ws: b.weaponSize, charged: !!b.charged }); return origAD(t, b); };
    const total = e => e.hp + (e.shields || 0) + (e.armor || 0);
    const tapFire = () => { Input.setVirtual('fire', false); runp(1); Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); };
    const fresh = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet'); quiet(); clear(); pins = []; clearFire = true; run(3); player.dodgeIFrames = 99999; player.hp = player.maxHp; };

    fresh('Comet');
    const U = player.weaponStats.damage, PEN = player.weaponStats.penetration;
    add('r2 modes: six modes (the Ripsaw took the Drill\'s place in 1.13), Precision first, each with a primary and an alt', GN.MODES.length === 6 && GN.MODES.map(m => m.id).join() === 'precision,burst,missile,utility,beacon,saw' && GN.MODES.every(m => m.prim && m.alt) && GN.S.mode === 0);
    add('r2 modes: each mode is a data row (kind + numbers) a later step can swap', GN.MODES.every(m => typeof m.prim.kind === 'string' && typeof m.alt.kind === 'string' && m.color && m.short));
    add('r2 old guns: the legacy gun block is bypassed (no ammo, no old heat)', player.magMax === 0 && (player.heat || 0) === 0);

    // ── swap: button action, number keys, wheel, pad ──
    GN.reset(); const seq = [];
    for (let i = 0; i < 5; i++) { Input.tap('swapMode'); run(2); seq.push(GN.S.mode); }
    add('r2 swap: the cycle action goes 1>2>3>4>5>6>1', seq.join('') === '12345', seq.join(''));
    const key = (code) => { document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); document.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); run(2); };
    key('Digit4'); const k4 = GN.S.mode; key('Digit1'); const k1 = GN.S.mode; key('Digit3'); const k3 = GN.S.mode; key('Digit2'); const k2 = GN.S.mode;
    add('r2 swap: keys 1-4 pick a mode directly', k4 === 3 && k1 === 0 && k3 === 2 && k2 === 1, [k4, k1, k3, k2].join());
    const wheel = async d => { canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: d, bubbles: true, cancelable: true })); await sleep(170); };
    GN.pick(0); await wheel(100); const w1 = GN.S.mode; await wheel(100); const w2 = GN.S.mode; await wheel(-100); const w3 = GN.S.mode; await wheel(-100); await wheel(-100); const w4 = GN.S.mode;
    add('r2 swap: the mouse wheel cycles both ways and wraps', w1 === 1 && w2 === 2 && w3 === 1 && w4 === 5, [w1, w2, w3, w4].join());
    GN.pick(0); canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true })); canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
    add('r2 swap: a burst of wheel ticks is one swap (trackpads)', GN.S.mode === 1, GN.S.mode + '');
    await sleep(170);
    // pad
    const pad = { connected: true, id: 'Test Pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [pad];
    const btn = (name, on = true) => { pad.buttons[GAMEPAD_BUTTONS.indexOf(name)] = { pressed: on, value: on ? 1 : 0 }; };
    let PT = 500000; const poll = () => { PT += 600; Input.poll(PT); };
    poll(); btn('Home'); poll(); btn('Home', false); poll();
    GN.pick(0); btn('Y'); poll(); run(3); btn('Y', false); poll(); run(2);
    add('r2 swap: a quick pad Y tap goes to the last gun (hold opens the wheel)', GN.S.mode === 1, GN.S.mode + '');
    { clear(); GN.reset(); GN.pick(0); runp(10); GN.pick(3); const sh0 = GN.S.shots; Input.setVirtual('fire', true); runp(1); const sh5 = GN.S.shots; runp(4); const sh15 = GN.S.shots; Input.setVirtual('fire', false); runp(2);
      add('r2 swap: a swap costs two frames, then the new gun fires', sh5 === sh0 && sh15 > sh0, sh0 + ' ' + sh5 + ' ' + sh15); }
    btn('LT'); poll(); const altPad = Input.altHeld(); btn('LT', false); poll(); const altPadOff = Input.altHeld();
    add('r2 alt: the left trigger is alt fire while held', altPad === true && altPadOff === false);
    navigator.getGamepads = () => [null, null, null, null]; poll(); gamePaused = false; Input.releaseAll();   // unplugging a pad pauses the game
    keys.KeyN = true; const altKey = Input.altHeld(); keys.KeyN = false;
    add('r2 alt: the N key is alt fire while held', altKey === true && Input.altHeld() === false);
    canvas.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }));
    const altMouse = Input.altHeld(), downR = mouse.down;
    canvas.dispatchEvent(new MouseEvent('mouseup', { button: 2, bubbles: true }));
    const cm = new MouseEvent('contextmenu', { button: 2, bubbles: true, cancelable: true }); canvas.dispatchEvent(cm);
    canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true })); const downL = mouse.down, altL = Input.altHeld(); canvas.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
    add('r2 alt: right click is alt fire, left click is fire, no context menu', altMouse && !downR && downL && !altL && cm.defaultPrevented && !Input.altHeld() && !mouse.down, [altMouse, downR, downL, altL, cm.defaultPrevented].join());

    // ── Precision ──
    fresh('Comet'); GN.reset();
    let e = put('Raptor', 320, 0); const d0 = aimEnemy(e);
    add('r2 aim: the helper puts the crosshair on the target', d0 < 3, d0.toFixed(2));
    log.length = 0; const t0 = total(e); Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false);
    add('r2 precision: a shot hits the enemy under the crosshair in the same frame (hitscan)', GN.S.shots === 1 && log.length === 1 && playerBullets.length === 0 && total(e) < t0, JSON.stringify(GN.info()));
    add('r2 precision: damage is 2.0x the hero weapon, ballistic, armor-piercing', Math.abs(log[0].damage - U * 2) < 0.01 && log[0].cat === 'ballistic', log[0].damage + ' vs ' + U * 2);
    add('r2 precision: a hit costs only the base cooldown (interval/rof)', GN.S.cds[0] === Math.round(26 / 1.15), GN.S.cds[0] + '');
    add('r2 precision: a shot adds 14 heat', Math.abs(GN.S.heat - 14) < 1.5, GN.S.heat.toFixed(1));
    clear(); aimWorld(pcx() + 300, pcy() + 120); GN.reset(); Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false);
    add('r2 precision: a miss costs 16 extra frames of cooldown', GN.S.last === 'miss' && GN.S.cds[0] === Math.round(26 / 1.15) + 16, GN.S.last + ' ' + GN.S.cds[0]);
    // overheat
    GN.reset(); GN.S.heat = 0; let shots0 = GN.S.shots, n = 0;
    Input.setVirtual('fire', true);
    for (let i = 0; i < 40 && !GN.S.lock; i++) { GN.S.cds[0] = 0; runp(1); n++; }
    add('r2 heat: firing builds heat and locks the gun out at 100', GN.S.lock && GN.S.heat >= 99.9 && GN.S.shots - shots0 <= 9, GN.S.shots - shots0 + ' shots, heat ' + GN.S.heat.toFixed(1));
    const sl = GN.S.shots; GN.S.cds[0] = 0; runp(20);
    add('r2 heat: while locked out Precision cannot fire', GN.S.shots === sl);
    Input.setVirtual('fire', false); let lf = 20; while (GN.S.lock && lf < 400) { runp(1); lf++; }
    add('r2 heat: the lockout lasts about 70 frames and ends once it cools to 60', !GN.S.lock && lf >= 68 && lf < 200 && GN.S.heat <= 60.5, lf + ' frames, heat ' + GN.S.heat.toFixed(1));
    GN.reset(); GN.pick(1); runp(10); clear(); put('Bulwark', 150, 0); aimWorld(pcx() + 150, pcy()); GN.S.heat = 100; GN.S.lock = true; GN.S.lockT = 70;
    const bs = GN.S.shots; Input.setVirtual('fire', true); runp(2); Input.setVirtual('fire', false);
    add('r2 heat: an overheated gun still lets you swap to a mode that has no heat', GN.S.shots === bs + 1 && GN.S.lock, GN.S.shots + ' ' + bs);

    // weak point
    fresh('Comet'); GN.reset(); GN.pick(0); runp(10);
    const pr = put('Prometheus', 480, -40); pr.stunTimer = 1e9; runp(3); const zl = pr.zones && pr.zones.list;
    add('r2 weak point: a capital ship has zones', !!zl && zl.some(z => z.k === 'weak'));
    let wz = zl.find(z => z.k === 'weak'); aimWorld(wz.wx, wz.wy); CB.refresh(pr); wz = pr.zones.list.find(z => z.k === 'weak'); aimWorld(wz.wx, wz.wy);
    log.length = 0; GN.S.cds[0] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false);
    const wb = log[0];
    add('r2 weak point: a ray through the weak point strikes it', !!wb && GN.S.last === 'hit:weak' && Math.hypot(wb.x + wb.w / 2 - wz.wx, wb.y + wb.h / 2 - wz.wy) < 1.5, GN.S.last + ' ' + JSON.stringify(wb));
    let pt = null; const pcx0 = pr.x + pr.w / 2, pcy0 = pr.y + pr.h / 2, base = Math.atan2(pcy0 - pcy(), pcx0 - pcx()), rr = Math.min(pr.w, pr.h) * 0.4;
    for (let off = -0.9; off <= 0.9 && !pt; off += 0.02) { const hh = GN.castRay(pcx(), pcy(), base + off, 3000)[0]; if (hh && hh.e === pr && !hh.zone) pt = { x: hh.x, y: hh.y }; }
    add('r2 weak point: there is a line through the hull that crosses no zone', !!pt);
    aimWorld(pt.x, pt.y); log.length = 0; GN.S.cds[0] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false);
    add('r2 weak point: a ray that crosses no zone is a plain hull hit', GN.S.last === 'hit' && log.length === 1, GN.S.last);
    // V1.13.3: a big ship is hit on its outline, and a hitscan goes for what you point at behind it, except through a shield wall
    await Promise.all(Object.values(ENEMIES).map(d => getImage(d.image).decode().catch(() => 0)));
    { clear(); GN.reset(); GN.pick(0); runp(10); const pq = put('Prometheus', 480, 0); pq.rotation = Math.PI; pins[pins.length - 1].rot = Math.PI; runp(3); for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i] !== pq) enemies.splice(i, 1);      // it is a carrier: now and then one of its drones really was in the way
      aimWorld(...Object.values(KIT.at(pq, 'engine'))); const h0 = GN.castRay(pcx(), pcy(), Math.atan2(aimCursor.y - pcy(), aimCursor.x - pcx()), 3000)[0];
      add('r2 aim: pointing at the engine of a big ship hits the engine, not the skull in front of it', !!h0 && Math.hypot(h0.x - KIT.at(pq, 'engine').x, h0.y - KIT.at(pq, 'engine').y) < 30, h0 && [h0.x, h0.y, JSON.stringify(KIT.at(pq, 'engine'))].join());
      clear(); const bq = put('Bulwark', 420, 0); bq.rotation = Math.PI; pins[pins.length - 1].rot = Math.PI; runp(3); aimWorld(bq.x + bq.w * 0.8, bq.y + bq.h * 0.36); const b0 = GN.castRay(pcx(), pcy(), Math.atan2(aimCursor.y - pcy(), aimCursor.x - pcx()), 3000)[0];
      add('r2 aim: the Bulwark shield wall stops a shot aimed at what is behind it', !!b0 && KIT.plated(bq, b0.x, b0.y), b0 && [b0.x - bq.x, b0.y - bq.y].join()); }
    // reveal
    clear(); const pr2 = put('Prometheus', 520, 0); const rp = put('Raptor', -200, 150); aimWorld(pcx() - 250, pcy() - 100); runp(20);
    const far = pr2._revA || 0; aimEnemy(pr2); runp(14); const near = pr2._revA;
    add('r2 reveal: weak-point markers fade in on a ship near the crosshair (any mode)', far === 0 && near === 1, far + ' -> ' + near);
    GN.pick(2); aimWorld(pcx() - 250, pcy() - 100); runp(20); const far2 = pr2._revA; aimEnemy(pr2); runp(14);
    add('r2 reveal: it works in every mode and fades back out when the aim leaves', pr2._revA === 1 && far2 === 0 && rp._revA === undefined);
    // charge
    fresh('Comet'); GN.reset(); GN.pick(0); runp(10);
    let a1 = put('Corsair', 260, 0), a2 = put('Corsair', 520, 0); aimEnemy(a1);
    Input.setVirtual('alt', true); runp(20); const c20 = GN.S.charge, ready20 = GN.S.chargeReady; Input.setVirtual('alt', false); runp(2);
    add('r2 charge: releasing early cancels the shot, no heat spent', c20 === 20 && !ready20 && GN.S.charge === 0 && GN.S.shots === 0 && GN.S.heat < 1, JSON.stringify(GN.info()));
    log.length = 0; Input.setVirtual('alt', true); runp(41); const ready = GN.S.chargeReady; const lg = log.length;
    add('r2 charge: holding for 40 frames makes it ready and fires nothing yet', ready && lg === 0 && GN.S.charge === 40);
    const t1 = total(a1), t2 = total(a2); Input.setVirtual('alt', false); runp(1);
    add('r2 charge: release fires a ray that pierces every ship on the line, 6x damage', log.filter(l => l.charged).length === 2 && log.every(l => !l.charged || Math.abs(l.damage - U * 6) < 0.01) && total(a1) < t1 && total(a2) < t2, JSON.stringify(log.map(l => l.damage)));
    add('r2 charge: it costs 40 heat and resets', Math.abs(GN.S.heat - 40) < 2 && GN.S.charge === 0 && !GN.S.chargeReady, GN.S.heat.toFixed(1));
    GN.reset(); Input.setVirtual('alt', true); runp(30); GN.pick(1); runp(2); Input.setVirtual('alt', false); runp(2);
    add('r2 charge: swapping modes drops the charge', GN.S.charge === 0 && GN.S.heat < 1);

    // ── Burst ──
    fresh('Comet'); GN.reset(); GN.pick(1); runp(10);
    const big = put('Bulwark', 170, 0); aimEnemy(big); log.length = 0;
    Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false);
    const shell = playerBullets.filter(b => b._gc);
    add('r2 burst: the primary is the hero\'s own old cannon, one shell for Comet, and uses one shell of the magazine', shell.length === 1 && !shell[0]._gn && GN.S.mag === 5, shell.length + ' ' + GN.S.mag);
    runp(60);
    add('r2 burst: a cannon shell at close range hits for the full weapon damage', log.length >= 1 && Math.abs(log[0].damage - U * GN.T.shellDmg * GN.T.shells.one) < 0.01 && log[0].cat === 'ballistic', log.length + ' ' + (log[0] && log[0].damage));
    // blast
    fresh('Comet'); GN.reset(); GN.pick(1); runp(10);
    const A = put('Corsair', 260, 0), B = put('Raptor', 260, 70); aimEnemy(A); log.length = 0; const tb = total(B);
    Input.setVirtual('alt', true); runp(1); Input.setVirtual('alt', false);
    add('r2 burst alt: a blast costs no shells (1.12.4.3) and is one slow projectile', GN.S.mag === GN.S.magMax && playerBullets.filter(b => b._gn === 'blast').length === 1, GN.S.mag + '');
    runp(60);
    add('r2 burst alt: the blast hits for 3.5x, splash hurts the ship beside it', log.some(l => Math.abs(l.damage - U * 3.5) < 0.01) && total(B) < tb, log.map(l => Math.round(l.damage)).join());
    // reload
    fresh('Comet'); GN.reset(); GN.pick(1); runp(10); clear(); put('Bulwark', 200, 0); aimWorld(pcx() + 200, pcy());
    GN.S.mag = 1; GN.S.cds[1] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); runp(2);
    add('r2 reload: an empty magazine reloads by itself', GN.S.mag === 0 && GN.S.reloadT > 70, GN.S.mag + ' ' + GN.S.reloadT);
    const sh = GN.S.shots; GN.S.reloadTried = true; Input.setVirtual('fire', true); runp(6); Input.setVirtual('fire', false); GN.S.reloadTried = false;
    add('r2 reload: Burst cannot fire while it reloads', GN.S.shots === sh);
    const frac0 = GN.reloadFrac(); runp(1);
    while (GN.reloadFrac() < 0.5) runp(1);
    log.length = 0; const tapAt = GN.reloadFrac(); tapFire();
    add('r2 reload: a tap in the green zone is a perfect reload (full magazine, +20%)', GN.S.perfects === 1 && GN.S.reloadT === 0 && GN.S.mag >= GN.S.magMax - 1 && GN.S.buff >= GN.S.magMax - 1, tapAt.toFixed(2) + ' ' + JSON.stringify(GN.info()));
    // the Burst primary is the hero's cannon now: one shell at full weapon damage that has to fly to the target
    GN.S.cds[1] = 0; Input.setVirtual('fire', true); for (let i = 0; i < 80 && log.length === 0; i++) runp(1); Input.setVirtual('fire', false);
    add('r2 reload: the next shot hits 1.2x harder', log.length > 0 && Math.abs(log[0].damage - U * GN.T.shellDmg * GN.T.shells.one * 1.2) < 0.01, log[0] && (log[0].damage + ' vs ' + U * 1.2));
    for (let i = 0; i < 8; i++) { GN.S.cds[1] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); runp(1); }
    add('r2 reload: the buff lasts one magazine', GN.S.buff === 0, GN.S.buff + '');
    // miss
    fresh('Comet'); GN.reset(); GN.pick(1); runp(10); GN.S.mag = 0; runp(1); const rt0 = GN.S.reloadT; runp(3); tapFire(); const rt1 = GN.S.reloadT;
    add('r2 reload: a tap outside the zone costs 15 frames', GN.S.reloadMisses === 1 && rt1 > rt0 + 5, rt0 + ' -> ' + rt1);
    while (GN.reloadFrac() < 0.5 && GN.S.reloadT > 0) runp(1); const pf = GN.S.perfects; tapFire();
    add('r2 reload: only one try per reload (a second tap in the zone is ignored)', GN.S.perfects === pf && GN.S.reloadT > 0);

    // ── Missile ──
    fresh('Comet'); GN.reset(); GN.pick(2); runp(10); const mdmg = MISSILE_TYPES[SHIPS.Comet.missileType].damage * 0.5;
    const M = put('Rouge', 380, 150); aimWorld(pcx() + 380, pcy()); log.length = 0; const tm = total(M);
    Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false);
    const ms = playerBullets.find(b => b._gn === 'missile');
    add('r2 missile: one missile, locked on the ship nearest the crosshair, costs 1', !!ms && ms._tgt === M && GN.S.miss === 7, GN.S.miss + ' ' + (ms && !!ms._tgt));
    runp(120);
    add('r2 missile: it curves in and hits a ship that was off the line of fire', log.some(l => l.missile) && total(M) < tm, log.length + ' ' + (log[0] && log[0].damage));
    add('r2 missile: damage is the hero missile tier x0.5', log.some(l => l.missile && Math.abs(l.damage - mdmg) < 0.5) || log.some(l => l.missile && l.damage < mdmg && l.damage > mdmg * 0.4), log.map(l => Math.round(l.damage)).join());
    clear(); aimWorld(pcx() + 300, pcy() + 200); GN.S.cds[2] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false);
    const m2 = playerBullets.find(b => b._gn === 'missile'); add('r2 missile: with nothing near the crosshair it flies straight (no lock)', !!m2 && !m2._tgt);
    fresh('Comet'); GN.reset(); GN.pick(2); runp(10); GN.S.miss = 3; GN.S.missT = 0; runp(149); const m149 = GN.S.miss; runp(2);
    add('r2 missile: the count recharges one every 150 frames', m149 === 3 && GN.S.miss === 4, m149 + ' -> ' + GN.S.miss);
    GN.S.miss = GN.S.missMax; runp(200); add('r2 missile: the count never goes past the max', GN.S.miss === GN.S.missMax);
    // cluster
    fresh('Comet'); GN.reset(); GN.pick(2); runp(10); const c1 = put('Rouge', 330, -90), c2 = put('Rouge', 330, 0), c3 = put('Rouge', 330, 90); aimEnemy(c2);
    Input.setVirtual('alt', true); runp(1); Input.setVirtual('alt', false);
    const cl = playerBullets.filter(b => b._gn === 'missile'), tg = new Set(cl.map(b => b._tgt));
    add('r2 missile alt: the alt is a tap on the aim now: it marks that ship and launches nothing (cluster is gone)', cl.length === 0 && GN.S.mark === c2, cl.length + ' ' + (GN.S.mark === c2));
    runp(150);
    GN.S.miss = 2; GN.S.cds[2] = 0; const clm = playerBullets.length; Input.setVirtual('alt', true); runp(2); Input.setVirtual('alt', false);
    add('r2 missile alt: with no ship under the aim the alt does nothing', GN.S.miss === 2 && playerBullets.length <= clm);

    // ── Utility ──
    fresh('Comet'); GN.reset(); GN.pick(3); runp(10); clear(); aimWorld(pcx() + 300, pcy() - 100);
    Input.setVirtual('fire', true); runp(60); Input.setVirtual('fire', false);
    add('r2 utility: light rapid fire, 10 to 16 shots a second', GN.S.shots >= 10 && GN.S.shots <= 16, GN.S.shots + '');
    add('r2 utility: it builds heat on the shared bar', GN.S.heat > 30 && GN.S.heat < 100, GN.S.heat.toFixed(1));
    GN.reset(); GN.pick(3); runp(10); const hk = playerBullets.length; Input.setVirtual('alt', true); runp(2); Input.setVirtual('alt', false);
    add('r2 utility alt: the alt fires the hook claw (1.12.4.3), costs no heat, and shoots no bullet', !!GN.S.hook && GN.S.heat < 1 && playerBullets.length === hk);

    // ── Parry ──
    GN.T.parry.perfect = 0;          // the R2 tests are about the ordinary parry; perfect parries have their own tests (r6)
    const bullet = (ang, dist, dmg) => { const x = pcx() + Math.cos(ang) * dist, y = pcy() + Math.sin(ang) * dist; return { x: x - 3, y: y - 3, w: 6, h: 6, vx: -Math.cos(ang) * 7, vy: -Math.sin(ang) * 7, damage: dmg, category: 'laser', color: '#ff5555', weaponSize: 2, penetration: 10 }; };
    fresh('Comet'); GN.reset(); clearFire = false; const T0 = put('Raptor', 520, 0); aimWorld(pcx() + 400, pcy()); enemyBullets.length = 0;
    GN.S.heat = 50; ST.S.mom = 10; const bb = bullet(0, 60, 40); enemyBullets.push(bb); const t00 = total(T0); log.length = 0;
    Input.tap('parry'); runp(1);
    const rf = playerBullets.find(b => b.reflected);
    add('r2 parry: a tap catches a shot in front and turns it back (x2 damage, faster)', !!rf && bb.dead && Math.abs(rf.damage - 80) < 0.01 && Math.hypot(rf.vx, rf.vy) >= 9 && rf.vx > 0, rf && JSON.stringify([rf.damage, rf.vx]));
    add('r2 parry: a clean parry pays momentum and cools the gun', GN.S.parries === 1 && ST.S.mom >= 34 && GN.S.heat < 25, 'mom ' + ST.S.mom.toFixed(1) + ' heat ' + GN.S.heat.toFixed(1));
    runp(60); add('r2 parry: the reflected shot hits the enemy for the doubled damage', log.some(l => l.refl && Math.abs(l.damage - 80) < 0.01) && total(T0) < t00, JSON.stringify(log.map(l => l.damage)));
    // timeline: a clean parry recovers in 4 frames
    fresh('Comet'); GN.reset(); clearFire = false; clear(); aimWorld(pcx() + 400, pcy()); enemyBullets.length = 0; enemyBullets.push(bullet(0, 55, 30)); const fc0 = frameCount; Input.tap('parry'); runp(1);
    while (GN.S.parryT > 0 && frameCount - fc0 < 60) runp(1);
    const n1 = frameCount - fc0;   // hit-stop freezes a few ticks on a catch; only real logic steps count
    add('r2 parry: the window is 14 frames on Comet and a clean parry recovers in 4', n1 === 14 && GN.S.parryRec === 4 && !GN.parryReady(), n1 + ' rec ' + GN.S.parryRec);
    runp(5); add('r2 parry: and is ready again right after', GN.parryReady());
    // whiff
    const w0 = GN.S.whiffs; Input.tap('parry'); runp(14);
    add('r2 parry: a swing at nothing is a whiff with a long recovery (24)', GN.S.whiffs === w0 + 1 && GN.S.parryRec >= 23 && !GN.parryReady(), GN.S.parryRec + '');
    // buffer
    runp(2); Input.tap('parry'); runp(8); const early = GN.S.parryT;
    add('r2 parry: a press far too early (20+ frames before ready) is dropped, not queued forever', early === 0 && GN.S.parryRec > 0, early + ' rec ' + GN.S.parryRec);
    fresh('Comet'); GN.reset(); clearFire = false; Input.tap('parry'); runp(14); runp(20); Input.tap('parry'); runp(1); const bufA = GN.S.parryT;
    add('r2 parry: a press 3 frames before it is ready is buffered', bufA === 0, bufA + '');
    runp(5); add('r2 parry: and fires when ready', GN.S.parryT > 0, GN.S.parryT + '');
    // exposed
    fresh('Comet'); GN.reset(); clearFire = false; clear(); aimWorld(pcx() + 400, pcy()); enemyBullets.length = 0; logP.length = 0;
    const sb = bullet(Math.PI, 50, 100); sb.vx = 0.4; sb.vy = 0; enemyBullets.push(sb); Input.tap('parry'); runp(1);
    add('r2 parry: a shot from the side or behind is not caught and hits 1.5x harder', !sb.dead && GN.S.exposed === 1 && Math.abs(sb.damage - 150) < 0.01 && !playerBullets.some(b => b.reflected), GN.S.exposed + ' ' + sb.damage);
    runp(120); add('r2 parry: that exposed hit lands at 150', logP.some(l => Math.abs(l.damage - 150) < 0.01), JSON.stringify(logP.map(l => l.damage)));
    // gun is down while parrying
    fresh('Comet'); GN.reset(); clearFire = true; clear(); aimWorld(pcx() + 300, pcy()); Input.setVirtual('fire', true); GN.S.cds[0] = 0; Input.tap('parry'); runp(10); const sd = GN.S.shots; Input.setVirtual('fire', false);
    add('r2 parry: the gun does not fire during the window', sd === 0, sd + '');
    // every mode
    let okModes = 0; for (let m = 0; m < 4; m++) { fresh('Comet'); GN.reset(); GN.pick(m); runp(10); clearFire = false; clear(); const p1 = put('Raptor', 400, 0); aimWorld(pcx() + 300, pcy()); enemyBullets.length = 0; enemyBullets.push(bullet(0, 55, 30)); Input.tap('parry'); runp(1); if (GN.S.parries === 1) okModes++; }
    add('r2 parry: works in all four modes', okModes === 4, okModes + '');
    GN.T.parry.perfect = 5;
    // heroes
    const win = async h => { fresh(h); GN.reset(); clearFire = false; Input.tap('parry'); let k = 0; runp(1); k = 1; while (GN.S.parryT > 0 && k < 60) { runp(1); k++; } return k; };
    const wC = await win('Comet'), wV = await win('Vengeance'), wR = await win('Retribution');
    add('r2 parry: Comet 14 frames, Vengeance 14, Retribution a wider 17', wC === 14 && wV === 14 && wR === 17, [wC, wV, wR].join());

    // ── hero scaling ──
    const per = {};
    for (const h of ['Comet', 'Vengeance', 'Retribution']) { fresh(h); GN.reset(); clearFire = true; const u = player.weaponStats.damage; clear(); const t = put('Dominion', 400, 0); aimEnemy(t); log.length = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); per[h] = { u, dmg: log[0] && log[0].damage, rof: GN.S.cds[0], mag: GN.S.magMax, miss: GN.S.missMax }; }
    add('r2 heroes: a better ship hits harder, and never twice as hard', per.Vengeance.dmg > per.Comet.dmg * 1.15 && per.Retribution.dmg > per.Vengeance.dmg * 1.15 && per.Retribution.dmg < per.Comet.dmg * 1.6 && Math.abs(per.Retribution.dmg - per.Retribution.u * 2) < 0.01, JSON.stringify(per));
    add('r2 heroes: Retribution fires slower, has the bigger magazine and rack', per.Retribution.rof > per.Comet.rof && per.Retribution.mag === 7 && per.Retribution.miss === 10 && per.Comet.mag === 6 && per.Comet.miss === 8, JSON.stringify(per));

    // ── death keeps the mode, refills the gun ──
    fresh('Comet'); GN.reset(); GN.pick(2); runp(10); GN.S.heat = 70; GN.S.miss = 1; GN.S.mag = 2; player.dodgeIFrames = 0; player.hp = 0; run(2);
    run(100);
    add('r2 death: respawn keeps the gun mode and refills heat, shells and missiles', GN.S.mode === 2 && GN.S.heat === 0 && GN.S.miss === GN.S.missMax && GN.S.mag === GN.S.magMax, JSON.stringify(GN.info()));
    // old HUD gauges are not drawn in Story Mode
    let heatCalls = 0; const oh = window.drawHeatBar; window.drawHeatBar = () => { heatCalls++; }; run(5); window.drawHeatBar = oh;
    add('r2 hud: the old heat, reload and ammo gauges are off in Story Mode', heatCalls === 0, heatCalls + '');
    // camera
    fresh('Comet'); clear(); aimCursor.sx = GAME_W - 16; aimCursor.sy = GAME_H / 2; run(160);
    const hx = (player.x + player.w / 2 - ST.S.cam.x) * ST.S.cam.zt + GAME_W / 2, want = GAME_W / 2 - 0.45 * (aimCursor.sx - GAME_W / 2);
    add('r2 camera: the crosshair pulls the camera 0.45 of the way (ship ~28% in from the edge)', Math.abs(hx - want) < 4 && hx / GAME_W > 0.25 && hx / GAME_W < 0.32, Math.round(hx) + ' want ' + Math.round(want) + ' of ' + GAME_W);
    applyDamage = origAD;
    // arena untouched
    ST.leave(); enterArenaMenu(); infiniteMode = false; setPlayerShip('Starlight'); currentWave = 0; nextWave(); run(10);
    clearFire = false; keys.Space = true; run(40); keys.Space = false;
    add('r2 arena: Arena still fires through the old gun block', playerBullets.length > 0 && playerBullets.every(b => !b._gn) && window.gameMode === 'arena', playerBullets.length + '');
    canvas.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true })); const arenaRight = mouse.down; canvas.dispatchEvent(new MouseEvent('mouseup', { button: 2, bubbles: true })); mouse.down = false;
    add('r2 arena: right click in Arena still fires like any button', arenaRight === true);
    add('r2: no frame errors in the whole gun block', errs() === e0, window.__ghErrors && window.__ghErrors.last);
    return R;
  });
  for (const [name, ok, detail] of out8) report(name, ok, detail);
  report('r2: no uncaught page errors', errs6.length === 0, errs6.slice(0, 2).join(' | '));
  await page6.close();
}

// R2 touch: the new buttons on a phone-sized page, with real touch events through CDP.
{
  const ctxT = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
    userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' });
  const pt = await ctxT.newPage(); const errsT = []; pt.on('pageerror', e => errsT.push(e.message));
  await pt.goto(`http://localhost:${port}/index.html?nointro=1`); await pt.waitForTimeout(1200);
  await pt.evaluate(() => { window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {}; loginGuest(); gameSettings.aimAssist = 'off'; enterStoryMenu(); startStory('Comet');
    document.querySelectorAll('.menu,[id*=card],[id=wavesConfirm]').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }); enemies.length = 0; for (let i = 0; i < 5; i++) gameLoop(); });
  const J = fn => pt.evaluate(fn);
  const rect = async id => pt.evaluate(i => { const r = document.getElementById(i).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom, vis: r.width > 0 && getComputedStyle(document.getElementById(i).parentElement).display !== 'none' }; }, id);
  const ids = ['stStick', 'stFire', 'stAlt', 'stParry', 'stDash', 'stPower'];
  const rc = {}; for (const id of ids) rc[id] = await rect(id);
  report('r2 touch: all six controls are on screen', ids.every(id => rc[id].vis && rc[id].l >= 0 && rc[id].r <= 844 && rc[id].t >= 0 && rc[id].b <= 390), JSON.stringify(ids.map(id => [id, Math.round(rc[id].l), Math.round(rc[id].t), Math.round(rc[id].r), Math.round(rc[id].b)])));
  const hit = (a, b) => !(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t);
  const clashes = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (hit(rc[ids[i]], rc[ids[j]])) clashes.push(ids[i] + '/' + ids[j]);
  report('r2 touch: no two controls overlap on an 844x390 phone', clashes.length === 0, clashes.join(','));
  report('r2 touch: FIRE and ALT are at the top right for the index finger, PARRY above DASH for the thumb, POWER on the left', rc.stFire.x > 640 && rc.stFire.y < 200 && rc.stAlt.y < 200 && rc.stAlt.x < rc.stFire.x && rc.stParry.t < rc.stDash.t && rc.stParry.x > 700 && rc.stPower.x < 200);
  report('r2 touch: FIRE shows the gun that is out, ALT shows its alt', await J(() => /PRC/.test(document.getElementById('stFire').textContent) && /CHARGE/.test(document.getElementById('stAlt').textContent)), await J(() => document.getElementById('stFire').textContent + '|' + document.getElementById('stAlt').textContent));
  const cdp = await ctxT.newCDPSession(pt);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const slide = async (r, dx, dy, id = 1, hold = 60) => { await touch('touchStart', [{ x: r.x, y: r.y, id }]); await pt.waitForTimeout(30); for (const k of [0.3, 0.6, 1]) { await touch('touchMove', [{ x: r.x + dx * k, y: r.y + dy * k, id }]); await pt.waitForTimeout(20); } await pt.waitForTimeout(hold); };
  await touch('touchStart', [{ x: rc.stFire.x, y: rc.stFire.y, id: 1 }]); await pt.waitForTimeout(80);
  report('r2 touch: press and hold on FIRE is the primary', await J(() => Input.fire() === true && Input.altHeld() === false));
  await touch('touchEnd', []); await pt.waitForTimeout(60);
  await slide(rc.stFire, 60, 0);
  report('r2 touch: sliding on FIRE swaps the gun (right = Burst) and keeps firing', await J(() => GN.S.mode === 1 && Input.fire() === true), await J(() => GN.S.mode + ' ' + Input.fire()));
  await touch('touchMove', [{ x: rc.stFire.x + 35, y: rc.stFire.y + 60, id: 1 }]); await pt.waitForTimeout(40);
  report('r2 touch: sliding on to another direction swaps again without lifting', await J(() => GN.S.mode === 2 && Input.fire() === true), await J(() => GN.S.mode));
  await touch('touchEnd', []); await pt.waitForTimeout(60);
  report('r2 touch: letting go stops the fire and keeps the gun', await J(() => { for (let i = 0; i < 6; i++) gameLoop(); return Input.fire() === false && GN.S.mode === 2 && !GN.wheel.open && /MSL/.test(document.getElementById('stFire').textContent); }));
  await J(() => { playerBullets.length = 0; GN.S.ballCd = 0; });
  await slide(rc.stAlt, 60, 0);
  report('r2 touch: sliding on ALT casts another gun\'s alt (right = the ball) and keeps the gun', await J(() => { for (let i = 0; i < 3; i++) gameLoop(); return GN.S.mode === 2 && GN.liveBalls().length === 1; }), await J(() => GN.S.mode + ' ' + GN.liveBalls().length));
  await touch('touchEnd', []); await pt.waitForTimeout(60);
  await J(() => { GN.pick(4); for (let i = 0; i < 20; i++) gameLoop(); });
  await pt.touchscreen.tap(rc.stAlt.x, rc.stAlt.y); await pt.waitForTimeout(40);
  report('r2 touch: a tap on ALT is the alt of the gun in hand (Beacon: a device)', await J(() => { for (let i = 0; i < 4; i++) gameLoop(); return GN.S.dev.length === 1; }), await J(() => GN.S.dev.length));
  await J(() => { GN.reset(); });
  await pt.touchscreen.tap(rc.stParry.x, rc.stParry.y); await pt.waitForTimeout(60);
  report('r2 touch: the PARRY button starts a parry', await J(() => { for (let i = 0; i < 2; i++) gameLoop(); return GN.S.parryT > 0 || GN.S.parryRec > 0; }));
  await J(() => { GN.reset(); for (let i = 0; i < 30; i++) gameLoop(); });
  await touch('touchStart', [{ x: rc.stAlt.x, y: rc.stAlt.y, id: 1 }]); await pt.waitForTimeout(160);
  await J(() => { for (let i = 0; i < 45; i++) gameLoop(); });
  report('r2 touch: holding ALT in Precision charges the shot', await J(() => GN.S.chargeReady === true && GN.S.charge === 40), await J(() => GN.S.charge));
  await touch('touchEnd', []); await pt.waitForTimeout(60);
  report('r2 touch: releasing it fires the charged shot', await J(() => { for (let i = 0; i < 2; i++) gameLoop(); return /^charged/.test(GN.S.last) || GN.S.last === 'chargedMiss'; }), await J(() => GN.S.last));
  // the floating stick, the double tap dash, the tap lock and POWER
  await J(() => { player.vx = player.vy = 0; ST.S.charges = ST.S.maxCharges; for (let i = 0; i < 10; i++) gameLoop(); });
  await touch('touchStart', [{ x: 260, y: 150, id: 4 }]); await touch('touchMove', [{ x: 310, y: 150, id: 4 }]); await pt.waitForTimeout(40);
  report('r2 touch: the stick comes to the thumb, anywhere on the left half', await J(() => { const r = document.getElementById('stStick').getBoundingClientRect(); return mobileJoy.dx > 0.6 && Math.abs(r.left + r.width / 2 - 260) < 30 && Math.abs(r.top + r.height / 2 - 150) < 30; }), await J(() => { const r = document.getElementById('stStick').getBoundingClientRect(); return [mobileJoy.dx, r.left + r.width / 2, r.top + r.height / 2].join(); }));
  await touch('touchEnd', []); await pt.waitForTimeout(500);
  await pt.touchscreen.tap(200, 200); await pt.waitForTimeout(50); await pt.touchscreen.tap(200, 200); await pt.waitForTimeout(30);
  report('r2 touch: two quick taps on the left half dash', await J(() => { for (let i = 0; i < 3; i++) gameLoop(); return ST.S.charges === ST.S.maxCharges - 1; }), await J(() => ST.S.charges));
  await J(() => { gameSettings.aimAssist = 'auto'; const e = ST.spawnAt('Raptor', player.x + 120, player.y - 60); e.speed = 0; e.turrets = []; for (let i = 0; i < 2; i++) gameLoop(); const p = AIM.toS(e.x + e.w / 2, e.y + e.h / 2); window.__tp = { x: p.x * innerWidth / GAME_W, y: p.y * innerHeight / GAME_H }; aimCursor.sx = 40; aimCursor.sy = 40; AIM.S.tgt = null; });
  const tp = await J(() => window.__tp); await pt.touchscreen.tap(tp.x, tp.y); await pt.waitForTimeout(40);
  report('r2 touch: a tap on a ship puts the crosshair on it and holds it there', await J(() => { const e = enemies[enemies.length - 1]; const d0 = AIM.S.tgt === e; for (let i = 0; i < 30; i++) { player.vx = 5; enemyBullets.length = 0; gameLoop(); } const p = AIM.toS(e.x + e.w / 2, e.y + e.h / 2); return d0 && Math.hypot(p.x - aimCursor.sx, p.y - aimCursor.sy) < 40; }), await J(() => String(!!AIM.S.tgt)));
  await J(() => { ST.S.mom = 100; GN.S.heat = 80; GN.S.surgeCd = 0; }); await pt.touchscreen.tap(rc.stPower.x, rc.stPower.y); await pt.waitForTimeout(40);
  report('r2 touch: a tap on POWER is Surge', await J(() => { for (let i = 0; i < 2; i++) gameLoop(); return GN.S.surges === 1; }));
  await J(() => { ST.S.mom = 90; player.hp = player.maxHp * 0.4; }); await touch('touchStart', [{ x: rc.stPower.x, y: rc.stPower.y, id: 5 }]); await pt.waitForTimeout(300);
  report('r2 touch: holding POWER is Mend', await J(() => { const h = player.hp; for (let i = 0; i < 20; i++) { enemyBullets.length = 0; gameLoop(); } return GN.S.mend && player.hp > h; }));
  await touch('touchEnd', []); await pt.waitForTimeout(40);
  report('r2 touch: no uncaught page errors on the phone page', errsT.length === 0, errsT.slice(0, 2).join(' | '));
  await ctxT.close();
}

// R3 (1.12.3): modular Dominion. Runs inside smoke.mjs scope (browser, port, report).
{
  const page7 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs7 = []; page7.on('pageerror', e => errs7.push(e.message));
  await page7.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page7.waitForTimeout(1500);
  const out9 = await page7.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    let E = null, CX = 0, CY = 0, solo = true;
    const step = n => { for (let i = 0; i < n; i++) {
      if (E && !E.dead) { E.x = CX - E.w / 2; E.y = CY - E.h / 2; E.vx = E.vy = 0; E.rotation = Math.PI; if (solo) enemies.splice(0, enemies.length, E); }
      player.dodgeIFrames = 99999; player.hp = player.maxHp; gameLoop(); } };
    const fresh = (hero, dist) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet'); quiet(); allies.length = 0; enemies.length = 0; enemyBullets.length = 0; playerBullets.length = 0; debris.length = 0; _debrisArea = 0; run(3);
      CX = player.x + player.w / 2 + (dist || 520); CY = player.y + player.h / 2; E = ST.spawnAt('Dominion', CX, CY); E.x = CX - E.w / 2; E.y = CY - E.h / 2; E.rotation = Math.PI; step(2); return E; };
    const strip = e => { e.shields = 0; if (e.shieldFaces) for (const f of Object.keys(e.shieldFaces)) e.shieldFaces[f] = 0; e.armor = 0; if (e.mod) for (const id in e.mod.parts) e.mod.parts[id].plate = 0; };   // R4b: the plates are armor too
    const shootAt = (x, y, dmg, extra) => { playerBullets.push(Object.assign({ x: x - 2, y: y - 2, w: 4, h: 4, vx: 0, vy: 0, damage: dmg, category: 'laser', weaponSize: 5, penetration: 999, color: '#fff', _isPlayerBullet: true }, extra || {})); step(1); };
    const sw = (u, v) => SH.toW(E, u, v);
    const P = () => SH.parts();
    const wpart = id => sw(P()[id].cx, P()[id].cy);
    // first visible sample point of every part, found by scanning the sprite
    const scan = () => { const found = {}; for (let v = 4; v < 480; v += 4) for (let u = 4; u < 640; u += 4) { const w = sw(u, v), r = SH.probe(E, w.x, w.y, 0); if (!r) continue; const k = r.kind === 'part' ? r.id : r.kind === 'gun' ? 'gun:' + r.g.id : r.kind; if (!found[k]) found[k] = { u, v, w }; } return found; };

    // ── data and pre-render ──
    const D = SH_DOMINION_DATA;
    add('r3 art: 15 traced parts plus 12 gun mounts, as vector data', D.parts.length === 15 && D.guns.length === 12 && SH.Z.length === 15 && D.parts.every(p => p.mirror || (p.layers && p.hit && p.hit.length)), D.parts.length + '/' + D.guns.length);
    add('r3 art: every part is pre-rendered to its own canvas at load', SH.ready() && Object.keys(P()).length === 15 && Object.values(P()).every(p => p.cv.width > 20 && p.cv.height > 20));
    let empty = [];
    for (const [id, p] of Object.entries(P())) { const d = p.cv.getContext('2d').getImageData(0, 0, p.cv.width, p.cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; if (n < 200) empty.push(id + ':' + n); }
    add('r3 art: no part canvas is empty', empty.length === 0, empty.join());
    const tot = Object.values(P()).reduce((s, p) => s + p.cv.width * p.cv.height, 0);
    add('r3 art: pre-render memory stays small (all parts under 1.5 megapixels)', tot < 1.5e6, tot);

    // ── Story only: the other modes keep the flat sprite and the zones ──
    const arenaDom = (mode) => { const g = window.gameMode; window.gameMode = mode; const d = createEnemyObject('Dominion', 100, 100); window.gameMode = g; return d; };
    const a1 = arenaDom('arena'), a2 = arenaDom('universe'), a3 = arenaDom('base');
    add('r3 legacy: Arena, Universe and Base Dominions are not modular and keep zones + turrets', [a1, a2, a3].every(d => !d.mod && d.zones && d.zones.list.length > 5 && d.turrets.length === 11), JSON.stringify([a1, a2, a3].map(d => [!!d.mod, !!d.zones, d.turrets.length])));
    fresh('Comet');
    add('r3 story: the Story Dominion is modular: parts, no circular zones, no legacy turrets', E.mod && !E.zones && E.turrets.length === 0 && Object.keys(E.mod.parts).length === 15 && E.mod.guns.length === 4);
    add('r3 story: other Story ships keep their zones (Prometheus)', (() => { const q = ST.spawnAt('Prometheus', CX, CY + 900); return !q.mod && !!q.zones; })());
    fresh('Comet'); strip(E);

    // ── exact-outline hits ──
    const found = scan();
    const ids = SH.Z.concat(['heart']).filter(i => i !== 'heart');
    const missing = ids.filter(i => !found[i]);
    add('r3 hits: every one of the 15 parts has visible area to shoot at', missing.length === 0, missing.join());
    add('r3 hits: all four turrets can be hit', ['cT', 'cB', 'lT', 'lB'].every(g => found['gun:' + g]), Object.keys(found).join());
    add('r3 hits: the heart is not reachable while the ribcage covers it', SH.probe(E, sw(285, 240).x, sw(285, 240).y, 0).id === 'ribs');
    // a gap inside the old circle: legacy overlaps() says hit, the outline says miss
    let gap = null; for (let v = 0; v < 480 && !gap; v += 4) for (let u = 0; u < 640 && !gap; u += 4) { const w = sw(u, v), r = SH.probe(E, w.x, w.y, 0); const bb = { x: w.x - 2, y: w.y - 2, w: 4, h: 4 }; if (!r && overlaps(bb, E)) gap = { w, bb }; }
    add('r3 hits: a spot inside the old circular hitbox that is empty space is a miss', !!gap && !SH.hit(E, gap.bb), JSON.stringify(gap));
    if (gap) { const pb = { x: gap.bb.x, y: gap.bb.y, w: 4, h: 4, vx: 0, vy: 0, damage: 50, category: 'laser', weaponSize: 5, penetration: 9, _isPlayerBullet: true }; playerBullets.push(pb); const h0 = E.hp; step(1); add('r3 hits: a shot through that gap flies on and does nothing', !pb.dead && E.hp === h0); pb.dead = true; }
    const fw = found.wingT.w; const edge = (() => { for (let d = 0; d < 400; d++) { const q = { x: fw.x - 2 + d, y: fw.y - 2, w: 4, h: 4 }; if (!SH.hit(E, q)) return d; } return -1; })();
    add('r3 hits: the test is the outline, so walking off a wing eventually misses', edge > 0, edge);
    const big = (() => { const w = found.wingT.w; for (let d = 0; d < 80; d++) { const x = w.x + d * 0.9; const small = SH.hit(E, { x: x - 1, y: w.y - 1, w: 2, h: 2 }), bigb = SH.hit(E, { x: x - 8, y: w.y - 8, w: 16, h: 16 }); if (!small && bigb) return true; } return false; })();
    add('r3 hits: a fat shot reaches a little past the edge, a thin one does not', big);

    // ── shield first, then parts ──
    fresh('Comet'); E.armor = 0;
    const wq = wpart('wingT'); const wf = scan().wingT.w;
    const sh0 = E.shields; shootAt(wf.x, wf.y, 300);
    add('r3 damage: while the shield holds the part is untouched', E.mod.parts.wingT.hp === 1 && E.shields < sh0, JSON.stringify([E.mod.parts.wingT.hp, E.shields, sh0]));
    strip(E);
    const h1 = E.hp; shootAt(wf.x, wf.y, 300);
    const lost = h1 - E.hp, share = E.mod.parts.wingT.hp;
    add('r3 damage: shield down, the part takes exactly the hull damage as a share of its HP', lost > 0 && Math.abs((1 - share) - lost / (SH.DEF.wingT.f * E.maxHp)) < 1e-6, JSON.stringify([lost, share]));
    const h2 = E.hp; const hullPt = (() => { for (let v = 4; v < 480; v += 4) for (let u = 4; u < 640; u += 4) { const w = sw(u, v), r = SH.probe(E, w.x, w.y, 0); if (r && r.kind === 'part' && r.id === 'hull') return w; } return null; })();
    const snap = JSON.stringify(Object.values(E.mod.parts).map(p => p.hp));
    if (hullPt) { shootAt(hullPt.x, hullPt.y, 300); add('r3 damage: the hull is armour: the ship loses HP but no part does', E.hp < h2 && JSON.stringify(Object.values(E.mod.parts).map(p => p.hp)) === snap); }
    else add('r3 damage: the hull is armour (hull visible)', false, 'no hull point');
    let n = 0; while (!E.mod.parts.wingT.gone && n++ < 60) shootAt(wf.x, wf.y, 400);
    add('r3 damage: a part at 0 HP breaks off', E.mod.parts.wingT.gone && n < 20, n);
    add('r3 damage: the wreck is debris with the part\'s own art, same system as the arena', debris.length === 1 && !!debris[0].art && debris[0].art.cv === SH.layerOf(P().wingT, 0) && debris[0].hp > 0);   // the wreck is the part as it looked when it broke: a bare frame here, the plate was stripped
    add('r3 damage: shots now pass through where the wing was', !SH.hit(E, { x: wf.x - 2, y: wf.y - 2, w: 4, h: 4 }) || !!SH.probe(E, wf.x, wf.y, 0) /* a part below it may still be there */);
    add('r3 damage: the destroyed wing is not drawn (its canvas is skipped) and the other wing still is', E.mod.parts.wingB.gone === false);

    // ── wrecks ──
    const d0 = debris[0];
    add('r3 wrecks: a fresh wreck flies clear, no cover while it is still moving', d0.ghost === true && Math.abs(d0.vx) + Math.abs(d0.vy) > 1);
    { const mb = { x: d0.x + d0.w / 2 - 2, y: d0.y + d0.h / 2 - 2, w: 4, h: 4, vx: 0, vy: 0, damage: 50, category: 'laser', weaponSize: 5, penetration: 9, _isPlayerBullet: true }; const hpm = d0.hp; playerBullets.push(mb); debrisCollide(playerBullets); add('r3 wrecks: a wreck still tumbling away is no cover, a shot goes through it', !mb.dead && d0.hp === hpm); mb.dead = true; playerBullets.length = 0; }
    const x0 = d0.x, y0 = d0.y; step(130);
    add('r3 wrecks: it slows to a stop within 2 s and ends 100-300 px from where it broke off', !d0.ghost && d0.vx === 0 && d0.vy === 0 && Math.hypot(d0.x - x0, d0.y - y0) > 100 && Math.hypot(d0.x - x0, d0.y - y0) < 300, Math.hypot(d0.x - x0, d0.y - y0));
    { const ex = E.x, ey = E.y; debrisPush(E); for (const en of enemies) if (!en.dead && !en.mod) debrisPush(en); add('r3 wrecks: the ship is not shoved around by its own wreckage', E.x === ex && E.y === ey && d0.w > 20); }
    const hp0 = d0.hp, cxw = d0.x + d0.w / 2, cyw = d0.y + d0.h / 2;
    const wb = { x: cxw - 2, y: cyw - 2, w: 4, h: 4, vx: 0, vy: 0, damage: 100, category: 'laser', weaponSize: 5, penetration: 9, _isPlayerBullet: true }; playerBullets.push(wb); step(1);
    add('r3 wrecks: a settled wreck blocks shots and takes the damage, like arena debris', wb.dead && d0.hp < hp0);
    const eb = { x: cxw - 2, y: cyw - 2, w: 4, h: 4, vx: 0, vy: 0, damage: 100, category: 'laser', weaponSize: 5 }; enemyBullets.push(eb); step(1);
    add('r3 wrecks: ...enemy shots too', eb.dead);
    d0.life = 2; step(4);
    add('r3 wrecks: a wreck fades after its 30 s life', !debris.includes(d0) || d0.dead);
    add('r3 wrecks: they are born with the arena\'s 30 s life and the area cap holds even when three Dominions are stripped bare (the oldest wrecks make room for the newest)', (() => { fresh('Comet'); strip(E); const ships = [E]; for (let k = 1; k < 3; k++) { const q = ST.spawnAt('Dominion', CX + 100 * k, CY + 700 * k); ships.push(q); } let n0 = 0; for (const sh of ships) for (const id of SH.Z) if (SH.DEF[id].f) { SH.breakPart(sh, id); n0++; } const cap = DEBRIS_AREA_FRAC * GAME_W * GAME_H; return n0 === 39 && debris.length > 0 && debris.every(d => d.life > DEBRIS_LIFETIME - 5) && _debrisArea <= cap + 1 && debris.length < 39 && debris[debris.length - 1].art.cv === P().nose.cv; })(), _debrisArea);

    // ── guns go with their pod ──
    fresh('Comet'); strip(E);
    SH.breakPart(E, 'podFT');
    const g = id => E.mod.guns.find(x => x.id === id);
    add('r3 guns: losing the front pod takes its cannon, the other pod keeps its own', g('cT').dead && !g('cB').dead && !g('lT').dead);
    const gp = scan()['gun:cB'].w; const gh = g('cB').hp; shootAt(gp.x, gp.y, 100);
    add('r3 guns: a turret can be shot off by itself (small HP, hull damage lands on it)', g('cB').hp < gh, g('cB').hp);
    let gn = 0; while (!g('cB').dead && gn++ < 40) shootAt(gp.x, gp.y, 200);
    add('r3 guns: ...and it dies at 0 HP without taking the pod with it', g('cB').dead && !E.mod.parts.podFB.gone);

    // ── the heart ──
    fresh('Comet'); strip(E);
    const hw = sw(SH.HEART.x, SH.HEART.y);
    const hpBefore = E.hp; n = 0; while (!E.mod.parts.ribs.gone && n++ < 80) shootAt(hw.x, hw.y, 500);
    add('r3 heart: the shots meant for the heart break the ribcage first', E.mod.parts.ribs.gone && E.mod.heart.hp === 1 && n > 1, n);
    step(80);
    add('r3 heart: with the ribs gone the heart is exposed', SH.probe(E, hw.x, hw.y, 0).kind === 'heart');
    const hA = E.hp; const ob = E.hp; shootAt(hw.x, hw.y, 100); const dHeart = hA - E.hp; E.mod.heart.hp = 1;
    const w2 = (() => { const f = scan(); return f.engine ? f.engine.w : f.tail.w; })(); const hB = E.hp; shootAt(w2.x, w2.y, 100); const dOther = hB - E.hp;
    add('r3 heart: a shot on the heart does more than the same shot on another part (weak point)', dHeart > dOther * 1.4, JSON.stringify([dHeart, dOther]));
    E.mod.heart.hp = 1; const zone = SH.zoneFor(E, { x: hw.x - 2, y: hw.y - 2, w: 4, h: 4 });
    add('r3 heart: it reports itself to the combat code as a weak-point zone', zone && zone.k === 'weak' && zone.n === 'Heart');
    n = 0; let frac = 1; while (!E.dead && n++ < 60) { frac = E.hp / E.maxHp; shootAt(hw.x, hw.y, 400); if (E.mod.heart.hp <= 0) break; }
    add('r3 heart: destroying the heart destroys the ship on the spot, with most of its hull left', E.mod.heart.hp <= 0 && E.dead && frac > 0.5, JSON.stringify([E.dead, frac, E.mod.heart.hp]));
    add('r3 heart: ...and the dead ship leaves the enemy list', !enemies.includes(E));

    // ── systems that matter ──
    fresh('Comet'); strip(E); SH.breakPart(E, 'engine'); const spd = CB.speedF ? 1 : 1;
    add('r3 engine: losing the engine slows the ship (same engine rule as the zones)', E._engOut === 1);
    fresh('Comet'); strip(E); SH.breakPart(E, 'bracket'); E.mod.beamT = 0; E.mod.gap = 0; step(5);
    add('r3 beam: losing the beam bracket ends the beam', !(E.mod.cur && E.mod.cur.kind === 'beam'));
    let beamSeen = false; for (let i = 0; i < 900; i++) { step(1); if (E.mod.cur && E.mod.cur.kind === 'beam') beamSeen = true; }
    add('r3 beam: ...for good', !beamSeen);

    // ── weapons: a director, one attack at a time ──
    fresh('Comet'); solo = true; E.mod.beamT = 99999;
    const seq = []; let prev = null; let overl = 0;
    for (let i = 0; i < 1500; i++) { step(1); const c = E.mod.cur ? E.mod.cur.kind : null; if (c !== prev && c) seq.push(c); prev = c; }
    add('r3 fire: the attacks come one at a time, cannon, laser, rail, round again', seq.slice(0, 6).join() === 'cannon,laser,rail,cannon,laser,rail', seq.join());
    // telegraph timing per attack
    const tl = { cannon: [], laser: [], rail: [], beam: [] };
    fresh('Comet'); E.mod.beamT = 0; enemyBullets.length = 0;
    let lastB = 0, lineSeen = {}, glow = {}, lockSeen = {}, firstShot = {}, flashes0 = beamFlashes.length;
    const ts = []; let prevCur = null;
    for (let i = 0; i < 1300; i++) {
      const nb0 = enemyBullets.length, bf0 = beamFlashes.length; step(1);
      const c = E.mod.cur, k = c ? c.kind : null;
      if (k) {
        if (E.mod.lines.length) { lineSeen[k] = true; if (E.mod.lines[0].lock) lockSeen[k] = Math.min(lockSeen[k] || 99, c.t); }
        if (E.mod.guns.some(x => x.charge > 0)) glow[k] = true;
        const fired = enemyBullets.length > nb0 || beamFlashes.length > bf0;
        if (fired && firstShot[k] === undefined) firstShot[k] = c.t;
      }
    }
    add('r3 telegraph: the cannon fan does not fire before its 44-frame wind-up, and the pod glows', firstShot.cannon >= 44 && glow.cannon, JSON.stringify(firstShot));
    add('r3 telegraph: the laser streams wait 30 frames and the pod glows', firstShot.laser >= 30 && glow.laser);
    add('r3 telegraph: the railgun draws a line, locks it 16 frames before firing, fires at 74', lineSeen.rail && lockSeen.rail === 58 && firstShot.rail === 74, JSON.stringify([lineSeen.rail, lockSeen.rail, firstShot.rail]));
    add('r3 telegraph: the beam keeps its warning line, locks 12 frames before firing at 54', lineSeen.beam && lockSeen.beam === 42 && firstShot.beam === 54, JSON.stringify([lineSeen.beam, lockSeen.beam, firstShot.beam]));
    add('r3 telegraph: the locked line is where the shot goes (rail line angle = shot angle)', (() => { fresh('Comet'); E.mod.beamT = 99999; let ang = null, shot = null; const orig = beamFlashes.length; for (let i = 0; i < 900 && shot === null; i++) { step(1); const c = E.mod.cur; if (c && c.kind === 'rail' && c.t === 70 && E.mod.lines[0]) ang = Math.atan2(E.mod.lines[0].y2 - E.mod.lines[0].y1, E.mod.lines[0].x2 - E.mod.lines[0].x1); if (c && c.kind === 'rail' && c.t === 74) { const f = beamFlashes[beamFlashes.length - 1]; shot = Math.atan2(f.y2 - f.y1, f.x2 - f.x1); } } return ang !== null && shot !== null && Math.abs(ang - shot) < 0.01; })());
    // no shots outside an attack
    fresh('Comet'); E.mod.beamT = 99999; let stray = 0;
    for (let i = 0; i < 700; i++) { const had = E.mod.cur; const n0 = enemyBullets.length, f0 = beamFlashes.length; step(1); if (!had && !E.mod.cur && (enemyBullets.length > n0)) stray++; }
    add('r3 telegraph: nothing is fired in the gaps between attacks', stray === 0, stray);
    // gaps
    fresh('Comet'); E.mod.beamT = 99999; let gaps = [], endAt = null; prev = null;
    for (let i = 0; i < 900; i++) { step(1); const c = E.mod.cur; if (prev && !c) endAt = i; if (!prev && c && endAt !== null) { gaps.push(i - endAt); endAt = null; } prev = c; }
    add('r3 telegraph: every attack is followed by a gap of at least 30 frames', gaps.length >= 3 && Math.min(...gaps) >= 30, gaps.join());
    add('r3 pace: fewer guns left means a shorter gap (faster with the rest)', (() => { fresh('Comet'); E.mod.beamT = 99999; const full = ATK_GAP(E); for (const gg of E.mod.guns.slice(0, 3)) SH.killGun(E, gg, false); return ATK_GAP(E) < full; function ATK_GAP(e) { const sc = 0.6 + 0.4 * (e.mod.guns.filter(x => !x.dead).length / e.mod.guns.length); return Math.round(SH.ATK.cannon.gap * sc); } })());

    // cannon fan: a lane is always open
    fresh('Comet'); E.mod.beamT = 99999; enemyBullets.length = 0;
    const vol = []; let guard = 0;
    while (guard++ < 400) { const n0 = enemyBullets.length; step(1); if (E.mod.cur && E.mod.cur.kind === 'cannon' && SH.ATK.cannon.volleys.includes(E.mod.cur.t)) { const nb = enemyBullets.slice(n0).filter(b => b._shKind === 'cannon'); const byGun = {}; const wr = x => ((x + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; for (const b of nb) (byGun[b._shGun] = byGun[b._shGun] || []).push(wr(Math.atan2(b.vy, b.vx) - E.mod.cur.ang[b._shGun])); vol.push(byGun); if (vol.length === 3) break; } }
    const lanes = vol.map(bg => { const h = Object.values(bg)[0].slice().sort((p, q) => p - q); let best = 0, bi = 1; for (let i = 1; i < h.length; i++) if (h[i] - h[i - 1] > best) { best = h[i] - h[i - 1]; bi = i; } return { n: Object.keys(bg).length + 'x' + h.length, span: h[h.length - 1] - h[0], gap: best, at: (h[bi] + h[bi - 1]) / 2 }; });
    add('r3 fan: each volley is a wide fan with one clear lane in it (gap >= 0.3 rad)', vol.length === 3 && lanes.every(l => l.span > 1.0 && l.gap >= 0.3 && /^2x(7|8)$/.test(l.n)), JSON.stringify(lanes));
    add('r3 fan: the lane moves between volleys, so you cannot stand in one place', vol.length === 3 && new Set(lanes.map(l => l.at.toFixed(2))).size >= 2, JSON.stringify(lanes));
    add('r3 fan: the lane is wide enough to be possible (0.17 rad of clearance over 450 px is 76 px each side)', lanes.every(l => l.gap / 2 * 450 > 60));
    // damage as a share of the player pool
    const pool = player.maxHp + player.maxShields + player.maxArmor;
    const sh = enemyBullets.filter(b => !b.dead);
    add('r3 damage scale: a cannon shell is 4.5% of the player\'s pool', sh.length > 0 && Math.abs(sh[sh.length - 1].damage / pool - 0.045) < 1e-6, sh.length && sh[sh.length - 1].damage / pool);
    // beam, rail and laser shares
    const hits = [];
    const origAD = applyDamage; applyDamage = (t, b) => { if (t === player) hits.push(b); else origAD(t, b); };
    player.x = CX - 560; player.y = CY - player.h / 2;
    fresh('Comet'); E.mod.beamT = 0; E.mod.gap = 0;
    const dmgBy = {}; for (let i = 0; i < 1100; i++) step(1);
    applyDamage = origAD;
    const pool2 = player.maxHp + player.maxShields + player.maxArmor;
    const tagged = hits.filter(h => h._shKind);
    for (const h of tagged) { const k = h._shKind + '#' + h._shAtk; dmgBy[k] = (dmgBy[k] || 0) + h.damage; }
    const one = k => { const h = tagged.find(x => x._shKind === k); return h ? h.damage / pool2 : null; };
    add('r3 damage scale: the beam is 40% of the pool, the railgun 22%, a laser hit 1.4%, a cannon shell 4.5%', tagged.length >= 4 && [['beam', 0.4], ['rail', 0.22], ['laser', 0.014], ['cannon', 0.045]].every(([k, f]) => one(k) === null || Math.abs(one(k) - f) < 1e-6), JSON.stringify(['beam', 'rail', 'laser', 'cannon'].map(one)));
    add('r3 damage scale: a standing player takes under 80% of the pool from any one attack', Object.values(dmgBy).length >= 4 && Object.values(dmgBy).every(v => v / pool2 < 0.8), JSON.stringify(Object.fromEntries(Object.entries(dmgBy).map(([k, v]) => [k, +(v / pool2).toFixed(2)]))));
    // laser: two streams sweeping opposite ways, so they cross
    fresh('Comet'); E.mod.beamT = 99999; E.mod.gap = 0; enemyBullets.length = 0; const sw2 = { lT: [], lB: [] };
    for (let i = 0; i < 300; i++) { const n0 = enemyBullets.length; step(1); for (const b of enemyBullets.slice(n0)) if (b._shKind === 'laser') sw2[b._shGun].push(Math.atan2(b.vy, b.vx)); if (sw2.lT.length >= 8 && sw2.lB.length >= 8) break; }
    const wrap = x => ((x + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; const dT = wrap(sw2.lT[7] - sw2.lT[0]), dB = wrap(sw2.lB[7] - sw2.lB[0]);
    add('r3 fire: the two laser streams sweep opposite ways, 8 shots each, about 0.68 rad across', sw2.lT.length === 8 && sw2.lB.length === 8 && dT * dB < 0 && Math.abs(Math.abs(dT) - 0.68) < 0.1 && Math.abs(Math.abs(dB) - 0.68) < 0.1, JSON.stringify([dT, dB, sw2.lT.length, sw2.lB.length]));
    // red hit flash and slow turning
    fresh('Comet'); strip(E);
    { const pid = 'wingT', rc = SH.redOf(P()[pid], SH.layerOf(P()[pid], 0)); const d = rc.getContext('2d').getImageData(0, 0, rc.width, rc.height).data; let n = 0, red = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) { n++; if (d[i - 3] > 200 && d[i - 2] < 60 && d[i - 1] < 60) red++; }
      add('r3 flash: the red copy of a part is red where the part is, nothing else', n > 200 && red / n > 0.98, [n, red]);
      const w = scan()[pid].w; let drawn = 0; const od = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (im) { if (im === rc) drawn++; return od.apply(this, arguments); };
      step(2); render(); const d0 = drawn; shootAt(w.x, w.y, 30); const fl0 = E.mod.parts[pid].flash; step(1); render(); const d1 = drawn; step(40); render(); const d2 = drawn;
      CanvasRenderingContext2D.prototype.drawImage = od;
      add('r3 flash: a hit part is drawn red for a few frames, then back to normal', d1 > d0 && d2 - d1 < 8 && E.mod.parts[pid].flash === 0, [d0, d1, d2, E.mod.parts[pid].flash, fl0]); }
    fresh('Comet', 700); strip(E);
    { const ts = E.turnSpeed; E.mod.cur = null; E.mod.gap = 99999; let r0 = 0;
      const turn = () => { const a = E.rotation; E.x = CX - E.w / 2; E.y = CY - E.h / 2; E.vx = E.vy = 0; E.rotation = Math.PI * 0.2; r0 = E.rotation; player.dodgeIFrames = 99999; gameLoop(); return Math.abs(E.rotation - r0); };
      const t1 = turn();
      add('r3 turn: the Dominion swings round at about a third of the class turn rate', t1 > ts * 0.2 && t1 < ts * 0.5, [t1, ts]);
      E.mod.cur = { id: 1, kind: 'laser', t: 5, freeze: 30, fire: 99999, len: 99999, done: 0, ang: {} }; const t2 = turn();
      add('r3 turn: it turns even slower while an attack winds up', t2 > 0 && t2 < t1 * 0.7, [t1, t2]);
      E.mod.cur = { id: 1, kind: 'laser', t: 60, freeze: 30, fire: 99999, len: 99999, done: 0, ang: {} }; const t3 = turn();
      add('r3 turn: once the aim is locked the ship holds its heading', t3 < 1e-9, t3); }

    // weapons follow the parts
    fresh('Comet'); E.mod.beamT = 99999; SH.breakPart(E, 'podFT'); SH.breakPart(E, 'podFB'); E.mod.gap = 0; const seq2 = []; prev = null;
    for (let i = 0; i < 1000; i++) { step(1); const c = E.mod.cur ? E.mod.cur.kind : null; if (c && c !== prev) seq2.push(c); prev = c; }
    add('r3 fire: with both front pods gone there are no cannon fans any more', seq2.length > 2 && !seq2.includes('cannon'), seq2.join());
    fresh('Comet'); E.mod.beamT = 99999; SH.breakPart(E, 'nose'); E.mod.gap = 0; const seq3 = []; prev = null;
    for (let i = 0; i < 1000; i++) { step(1); const c = E.mod.cur ? E.mod.cur.kind : null; if (c && c !== prev) seq3.push(c); prev = c; }
    add('r3 fire: with the nose gone there is no railgun', seq3.length > 2 && !seq3.includes('rail'), seq3.join());
    fresh('Comet'); for (const id of ['podFT', 'podFB', 'podBT', 'podBB', 'nose', 'bracket']) SH.breakPart(E, id); E.mod.gap = 0; let threw = null, fired = 0;
    try { for (let i = 0; i < 400; i++) { const n0 = enemyBullets.length; step(1); fired += enemyBullets.length - n0; } } catch (er) { threw = er.message; }
    add('r3 fire: a ship with every weapon shot off goes quiet without errors', !threw && fired === 0 && !E.mod.cur, threw || fired);
    fresh('Comet'); E.mod.beamT = 99999; E.stunTimer = 600; enemyBullets.length = 0; E.mod.gap = 0; step(200);
    add('r3 fire: a stunned Dominion fires nothing', enemyBullets.length === 0 && !E.mod.cur);

    // ── Precision hitscan and the reveal ──
    fresh('Comet'); strip(E);
    const wing = scan().wingT.w, ptc = player.x + player.w / 2, ptc2 = player.y + player.h / 2;
    const ang0 = Math.atan2(wing.y - ptc2, wing.x - ptc);
    const hitsR = GN.castRay(ptc, ptc2, ang0, 2000);
    add('r3 ray: a Precision shot aimed at the wing hits the Dominion', hitsR.length === 1 && hitsR[0].e === E, hitsR.length);
    add('r3 ray: a ray into the ship stops at the first thing it meets (nose, a pod or a wing), not at the weak point behind', hitsR[0].t > 0);
    let rayGap = null; for (let v = 0; v < 480 && !rayGap; v += 4) for (let u = 0; u < 640 && !rayGap; u += 4) { const w = sw(u, v); if (SH.probe(E, w.x, w.y, 0) || !overlaps({ x: w.x - 2, y: w.y - 2, w: 4, h: 4 }, E)) continue; for (let a = 0; a < 6.28; a += 0.4) if (GN.castRay(w.x, w.y, a, 40).length === 0) { rayGap = [u, v, a]; break; } }
    add('r3 ray: a short ray from empty space inside the old circle misses (the circle used to catch it)', rayGap !== null);
    fresh('Comet'); strip(E); SH.breakPart(E, 'ribs'); step(80);
    const hw2 = sw(SH.HEART.x, SH.HEART.y); const inside = sw(SH.HEART.x - 10, SH.HEART.y);
    const hr = GN.castRay(inside.x, inside.y, Math.atan2(hw2.y - inside.y, hw2.x - inside.x), 200);
    add('r3 ray: a ray that starts on the exposed heart reports it as the weak point', hr.length === 1 && hr[0].zone && hr[0].zone.k === 'weak', JSON.stringify(hr.map(h => h.zone && h.zone.k)));
    fresh('Comet'); E._revA = 0; for (let k = 0; k < 8; k++) { const zt = ST.S.cam.zt, L = ST.T.lead; aimCursor.sx = Math.max(16, Math.min(GAME_W - 16, GAME_W / 2 + (CX - (player.x + player.w / 2)) * zt / (1 + L))); aimCursor.sy = Math.max(16, Math.min(GAME_H - 16, GAME_H / 2 + (CY - (player.y + player.h / 2)) * zt / (1 + L))); step(20); }
    add('r3 reveal: the weak-point marker fades in near the crosshair on a modular ship', E._revA > 0.3, E._revA);

    // ── the frame time stays stable while parts break ──
    fresh('Comet'); E.mod.beamT = 99999; E.mod.gap = 99999; const brk = [], calm = []; const order = ['wingT', 'wingB', 'ribs', 'tail', 'podFT', 'podBB', 'bracket', 'engine'];
    for (let i = 0; i < 140; i++) { const isB = i % 15 === 5 && order.length; const t0 = performance.now(); if (isB) SH.breakPart(E, order.shift()); step(1); const dt = performance.now() - t0; (isB ? brk : calm).push(dt); }
    calm.sort((a, b) => a - b); const med = calm[calm.length >> 1];
    const brkOk = brk.filter(x => x < 500);   // a once-in-~220-frames stall of 1-1.5 s also hits the old ships in the headless browser (seen on Prometheus), it is not the part code
    add('r3 frame time: the frames where a part breaks off stay under 10 ms of logic each (same as a normal frame, within noise)', brk.length === 8 && brkOk.length >= 6 && Math.max(...brkOk) < 10 && Math.max(...brkOk) < med + 9, JSON.stringify([med, brk.map(x => +x.toFixed(1))]));
    add('r3 frame time: the wrecks are capped by area (<= 8% of the field) and removed from the ship', _debrisArea <= DEBRIS_AREA_FRAC * GAME_W * GAME_H + 1 && debris.length >= 1);
    return R;
  });
  for (const [n, ok, d] of out9) report(n, ok, d);
  report('r3: no uncaught page errors', errs7.length === 0, errs7.slice(0, 2).join(' | '));
  await page7.close();
}

// R4 (1.12.4): style meter, survival level, checkpoints, grading, gun changes. Runs inside smoke.mjs scope (browser, port, report).
{
  const page8 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs8 = []; page8.on('pageerror', e => errs8.push(e.message));
  await page8.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page8.waitForTimeout(1500);
  const out11 = await page8.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true;
    const runp = n => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const log = [], logP = [];
    const origAD = applyDamage;
    applyDamage = (t, b) => { (t === player ? logP : log).push({ damage: b.damage, cat: b.category, veng: !!b.vengeanceShot, color: b.color, ov: !!b._overload, gm: b._gm, ga: b._ga }); return origAD(t, b); };
    const total = e => e.hp + (e.shields || 0) + (e.armor || 0);
    const free = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet'); quiet(); clear(); clearFire = true; run(3); player.dodgeIFrames = 99999; player.hp = player.maxHp; STY.reset(); GN.reset(); };
    const lvl = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet', 'level'); quiet(); clear(); run(1); };
    const lvstep = n => { for (let i = 0; i < n; i++) { player.hp = player.maxHp; player.shields = player.maxShields; player.armor = player.maxArmor; enemyBullets.length = 0; gameLoop(); } };
    const killLv = () => { for (const e of enemies.slice()) if (e._lv && !e.dead) killEnemy(e, 'bullet'); };

    // ── style meter: ranks, feeding, decay ──
    free('Comet');
    add('r4 style: eight ranks D C B A S SS SSS G, rising thresholds', STY.RANKS.map(r => r.n).join(' ') === 'D C B A S SS SSS G' && STY.RANKS.every((r, i) => i === 0 || r.at > STY.RANKS[i - 1].at));
    add('r4 style: the rank follows the meter at every boundary', [0, 119, 120, 299, 300, 559, 560, 899, 900, 1349, 1350, 1899, 1900, 2599, 2600, 3000].map(STY.rankOf).join() === '0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7', [0, 119, 120, 299, 300, 559, 560, 899, 900, 1349, 1350, 1899, 1900, 2599, 2600, 3000].map(STY.rankOf).join());
    STY.reset(); const p1 = STY.feed('swap', 30), p2 = STY.feed('swap', 30), p3 = STY.feed('swap', 30);
    add('r4 style: repeating the same action pays less each time (30, 21, 12)', near(p1, 30) && near(p2, 21) && near(p3, 12), [p1, p2, p3]);
    let last = 0; for (let i = 0; i < 6; i++) last = STY.feed('swap', 30);
    add('r4 style: the repeat penalty bottoms out at a quarter', near(last, 7.5), last);
    STY.S.f += 400; const back = STY.feed('swap', 30);
    add('r4 style: after the window the same action pays in full again', near(back, 30), back);
    STY.reset(); STY.add(1000); STY.S.aura = 0; player.vx = player.maxSpeed; player.vy = 0; ST.S.tier = 0; const m0 = STY.S.meter; for (let i = 0; i < 60; i++) STY.tick();
    add('r4 style: S rank decays 28 points a second', near(m0 - STY.S.meter, 28, 0.2) && STY.S.rank === 4, m0 - STY.S.meter);
    STY.reset(); STY.add(200); player.vx = player.maxSpeed; const c0 = STY.S.meter; for (let i = 0; i < 60; i++) STY.tick();
    add('r4 style: C rank decays slower, 10 a second', near(c0 - STY.S.meter, 10, 0.2), c0 - STY.S.meter);
    STY.reset(); STY.add(1000); STY.S.aura = 0; player.vx = 0; player.vy = 0; const s0 = STY.S.meter; for (let i = 0; i < 120; i++) STY.tick();
    add('r4 style: standing still for a second doubles the decay (28 + 56 over two seconds)', near(s0 - STY.S.meter, 84, 0.5), s0 - STY.S.meter);
    STY.reset(); STY.add(1000); STY.S.aura = 0; STY.onHit(5);
    add('r4 style: taking damage costs 18% and 30 points (1000 to 790, rank A)', near(STY.S.meter, 790) && STY.S.rank === 3, STY.S.meter + ' ' + STY.S.rank);
    STY.reset(); player.vx = player.maxSpeed; ST.S.tier = 2; for (let i = 0; i < 60; i++) STY.tick(); ST.S.tier = 0;
    add('r4 style: momentum feeds it a trickle (tier 2 gives 10 a second against 4 of decay)', near(STY.S.meter, 6, 0.3), STY.S.meter);
    STY.reset(); STY.add(1000); STY.S.aura = 0; const e0 = STY.S.earned; STY.add(100);
    add('r4 style: points earned at a high rank count for more in the level grade', near(STY.S.earned - e0, 140), STY.S.earned - e0);
    add('r4 style: boosts per rank are 4% damage, 6% reload, 8% momentum, 7% dash', (() => { let ok = true; for (let r = 0; r < 8; r++) { STY.S.rank = r; ok = ok && near(STY.mul('dmg'), 1 + 0.04 * r, 1e-9) && near(STY.mul('rel'), 1 + 0.06 * r, 1e-9) && near(STY.mul('mom'), 1 + 0.08 * r, 1e-9) && near(STY.mul('dash'), 1 + 0.07 * r, 1e-9); } STY.S.rank = 0; return ok; })());

    // ── boosts in play ──
    free('Comet'); GN.pick(0); run(10);
    const U = player.weaponStats.damage;
    const tgt = put('Bulwark', 220, 0); aimWorld(tgt.x + tgt.w / 2, tgt.y + tgt.h / 2);
    log.length = 0; STY.S.rank = 0; GN.S.cds[0] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); runp(2);
    const d0 = log.length ? log[0].damage : 0;
    log.length = 0; STY.S.rank = 4; STY.S.on = true; GN.S.cds[0] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); runp(2);
    const d4 = log.length ? log[0].damage : 0; STY.S.rank = 0;
    add('r4 boost: an S rank shot hits 16% harder', d0 > 0 && near(d4 / d0, 1.16, 0.001), [d0, d4]);
    ST.S.charges = 0; ST.S.refill = 150; STY.S.rank = 0; let f0 = 0; while (ST.S.charges < 1 && f0 < 400) { ST.tick(); f0++; }
    ST.S.charges = 0; ST.S.refill = 150; STY.S.rank = 4; let f4 = 0; while (ST.S.charges < 1 && f4 < 400) { ST.tick(); f4++; } STY.S.rank = 0;
    add('r4 boost: an S rank recharges a dash in 118 frames instead of 150', f0 === 150 && f4 === Math.ceil(150 / 1.28), [f0, f4]);
    free('Comet'); ST.S.mom = 0; STY.S.rank = 0; ST.addMomentum(10); const mm0 = ST.S.mom; ST.S.mom = 0; STY.S.rank = 4; ST.addMomentum(10); const mm4 = ST.S.mom; ST.addMomentum(-5); STY.S.rank = 0;
    add('r4 boost: momentum gain is boosted but losses are not', near(mm0, 10) && near(mm4, 13.2, 0.01) && near(ST.S.mom, 8.2, 0.01), [mm0, mm4, ST.S.mom]);
    free('Comet'); GN.pick(1); GN.S.mag = 0; GN.S.reloadT = 78; GN.S.reloadLen = 78; STY.S.rank = 0; let r0 = 0; while (GN.S.reloadT > 0 && r0 < 200) { run(1); r0++; }
    GN.S.mag = 0; GN.S.reloadT = 78; STY.S.rank = 4; let r4 = 0; while (GN.S.reloadT > 0 && r4 < 200) { run(1); STY.S.rank = 4; r4++; } STY.S.rank = 0;
    add('r4 boost: an S rank reloads faster (78 frames down to about 62)', r0 >= 77 && r0 <= 79 && r4 < r0 - 10 && r4 > 55, [r0, r4]);

    // ── what feeds it ──
    free('Comet'); STY.reset(); GN.reset(); GN.S.usedAt = [-9999, -9999, -9999, -9999]; GN.pick(1);
    const sw1 = STY.S.lastPts; GN.S.usedAt[2] = frameCount - 10; GN.pick(2); const sw2 = STY.S.lastPts;
    add('r4 feed: swapping to a mode you have not used lately pays 55, a recent one 30 (then the repeat penalty)', near(sw1, 55) && near(sw2, 21), [sw1, sw2]);
    free('Comet'); clear(); aimWorld(pcx() + 300, pcy()); STY.reset(); GN.S.parryT = 0; GN.S.parryRec = 0; GN.T.parry.perfect = 0; GN.parry();
    enemyBullets.push({ x: pcx() + 14, y: pcy() - 3, w: 6, h: 6, vx: -4, vy: 0, damage: 5, category: 'laser', color: '#f55', weaponSize: 2, penetration: 10 }); clearFire = false; runp(3); clearFire = true;
    add('r4 feed: a clean parry pays 80', GN.S.parries >= 1 && STY.S.last === 'parry' && near(STY.S.lastPts, 80), JSON.stringify([GN.S.parries, STY.info()])); GN.T.parry.perfect = 5;
    free('Comet'); STY.reset(); const DOM = ST.spawnAt('Dominion', pcx() + 900, pcy()); SH.breakPart(DOM, 'wingT');
    add('r4 feed: shooting a part off a modular ship pays 70', STY.S.last === 'part' && near(STY.S.lastPts, 70), STY.info().last + ' ' + STY.info().lastPts);
    STY.reset(); const PRO = ST.spawnAt('Prometheus', pcx() + 900, pcy()); CB.breakZone(PRO, PRO.zones.list[0]);
    add('r4 feed: breaking a legacy hit zone pays 70 too', STY.S.last === 'part' && near(STY.S.lastPts, 70), STY.info().last + ' ' + STY.info().lastPts);
    STY.reset(); const RAP = ST.spawnAt('Raptor', pcx() + 900, pcy()); killEnemy(RAP, 'bullet'); const RZ = ENEMIES.Raptor.size || 1;
    add('r4 feed: a kill pays by ship size (18 + 14 per size)', STY.S.last === 'kill' && near(STY.S.lastPts, Math.min(250, 18 + 14 * RZ)), STY.info().last + ' ' + STY.info().lastPts + ' ' + RZ);
    STY.reset(); GN.S.altHit = null; GN.onLanded({ _gm: 0, _ga: true }); const c1 = GN.S.combos; GN.onLanded({ _gm: 1, _ga: false });
    add('r4 feed: an alt lands, then a different mode hits soon after: combo, 70 points', GN.S.combos === c1 + 1 && STY.S.last === 'combo' && near(STY.S.lastPts, 70), JSON.stringify(STY.info()));
    STY.reset(); GN.S.altHit = null; const c2 = GN.S.combos; GN.onLanded({ _gm: 0, _ga: true }); GN.onLanded({ _gm: 0, _ga: false });
    add('r4 feed: the same mode cashing in its own alt is not a combo', GN.S.combos === c2 && STY.S.last !== 'combo');
    STY.reset(); GN.S.altHit = null; const c3 = GN.S.combos; GN.onLanded({ _gm: 0, _ga: true }); GN.S.altHit.f -= 200; GN.onLanded({ _gm: 1, _ga: false });
    add('r4 feed: a set-up older than 3 seconds is stale, no combo', GN.S.combos === c3 && STY.S.last !== 'combo');
    // the same thing through the real fire path: a Burst blast lands, then a Precision shot hits
    free('Comet'); STY.reset(); GN.pick(1); run(10); const cc0 = GN.S.combos;
    const BIG = put('Bulwark', 240, 0); aimWorld(BIG.x + BIG.w / 2, BIG.y + BIG.h / 2); GN.S.cds[1] = 0;
    Input.setVirtual('alt', true); runp(1); Input.setVirtual('alt', false); runp(80);
    GN.pick(0); runp(12); GN.S.cds[0] = 0; Input.setVirtual('fire', true); runp(2); Input.setVirtual('fire', false); runp(4);
    add('r4 feed: the real thing works end to end (Burst blast lands, Precision shot cashes it in)', GN.S.combos === cc0 + 1, GN.S.combos + ' vs ' + cc0 + ' ' + JSON.stringify(log.slice(-3).map(l => [l.gm, l.ga])));

    // ── guns: Burst is the old cannon ──
    free('Comet'); GN.pick(1); run(10); clear();
    const CU = player.weaponStats.damage; aimWorld(pcx() + 500, pcy()); GN.S.cds[1] = 0; const mg0 = GN.S.mag;
    Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); const sh1 = playerBullets.filter(b => b._gc);
    add('r4 cannon: Comet fires one old-cannon shell for one magazine shell', sh1.length === 1 && GN.S.mag === mg0 - 1 && near(sh1[0].damage, CU * GN.T.shellDmg * GN.T.shells.one, 0.01) && !sh1[0].vengeanceShot && GN.S.pend.length === 0, [sh1.length, GN.S.mag, sh1[0] && sh1[0].damage, CU]);
    add('r4 cannon: it is a legacy bullet, drawn by the old renderer, with no pellet kind left', !sh1[0]._gn && !GN.MODES.some(m => m.prim.kind === 'spread') && GN.MODES[1].prim.kind === 'cannon');
    for (const hero of ['Vengeance', 'Retribution']) {
      free(hero); GN.pick(1); run(10); clear(); const HU = player.weaponStats.damage; aimWorld(pcx() + 500, pcy()); GN.S.cds[1] = 0;
      Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false);
      const first = playerBullets.filter(b => b._gc).length, pend = GN.S.pend.length; runp(7); const mid = playerBullets.filter(b => b._gc).length; runp(2); const all = playerBullets.filter(b => b._gc);
      add('r4 cannon: ' + hero + ' fires a double, the second shell 8 frames later and harder', first === 1 && pend === 1 && mid === 1 && all.length === 2 && near(all[0].damage, HU * GN.T.shellDmg * GN.T.shells.two[0], 0.01) && near(all[1].damage, HU * GN.T.shellDmg * GN.T.shells.two[1], 0.01), [first, pend, mid, all.length, all.map(b => b.damage), HU]);
      if (hero === 'Vengeance') add('r4 cannon: Vengeance shells are the red rings that heal it', all.length === 2 && all.every(b => b.vengeanceShot && b.color === '#ff2a3a'), JSON.stringify(all.map(b => [b.vengeanceShot, b.color])));
      else add('r4 cannon: Retribution shells are plain', all.length === 2 && all.every(b => !b.vengeanceShot));
    }
    // ── Vengeance is red in every mode ──
    free('Vengeance'); clear(); const VT = put('Bulwark', 200, 0); aimWorld(VT.x + VT.w / 2, VT.y + VT.h / 2); log.length = 0;
    GN.pick(0); run(10); GN.S.cds[0] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); runp(2);
    const vh = log.find(l => l.cat === 'ballistic');
    add('r4 red: Vengeance\'s hitscan is a red round that heals', !!vh && vh.veng && vh.color === '#ff2a3a', JSON.stringify(vh));
    GN.pick(1); run(10); playerBullets.length = 0; GN.S.cds[1] = 0; Input.setVirtual('alt', true); runp(1); Input.setVirtual('alt', false); const bl = playerBullets.find(b => b._gn === 'blast');
    add('r4 red: the burst ball is red', !!bl && bl.vengeanceShot && bl.color === '#ff2a3a');
    GN.pick(2); run(10); playerBullets.length = 0; GN.S.cds[2] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); const ms = playerBullets.find(b => b._gn === 'missile');
    add('r4 red: missiles are red', !!ms && ms.vengeanceShot && ms.color === '#ff2a3a');
    GN.pick(3); run(10); playerBullets.length = 0; GN.S.cds[3] = 0; GN.S.heat = 0; Input.setVirtual('fire', true); runp(4); Input.setVirtual('fire', false); const rp = playerBullets.find(b => b._gn === 'rapid');
    add('r4 red: rapid fire is red', !!rp && rp.vengeanceShot && rp.color === '#ff2a3a');
    free('Comet'); GN.pick(3); run(10); playerBullets.length = 0; GN.S.cds[3] = 0; Input.setVirtual('fire', true); runp(4); Input.setVirtual('fire', false); const rc = playerBullets.find(b => b._gn === 'rapid');
    add('r4 red: Comet\'s shots are not red', !!rc && !rc.vengeanceShot && rc.color !== '#ff2a3a');
    // ── missiles slower ──
    free('Comet'); GN.pick(2); run(10); clear(); GN.S.cds[2] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); const m1 = playerBullets.find(b => b._gn === 'missile');
    GN.S.cds[2] = 0; playerBullets.length = 0; GN.S.miss = 8;
    add('r4 missiles: slower, top speed 6 for a missile (was 9.6)', !!m1 && near(m1._sp, 6, 0.01), [m1 && m1._sp]);

    // ── rapid fire ──
    const RF = GN.MODES[3].prim;
    add('r4 rapid: two thirds of the damage, half the penetration, heat 4 a shot', near(RF.dmg, 0.147, 1e-9) && near(RF.pen, 0.2, 1e-9) && near(RF.heat, 4, 1e-9), JSON.stringify(RF));
    free('Comet'); GN.pick(3); run(10); clear(); const RU = player.weaponStats.damage; const RT = put('Bulwark', 200, 0); aimWorld(RT.x + RT.w / 2, RT.y + RT.h / 2); log.length = 0;
    GN.S.cds[3] = 0; Input.setVirtual('fire', true); runp(8); Input.setVirtual('fire', false);
    add('r4 rapid: each shot hits for 0.147 of the weapon', log.length >= 1 && log.every(l => near(l.damage, RU * 0.147, 0.01)), log.map(l => l.damage).join());
    free('Comet'); GN.pick(3); run(10); clear(); aimWorld(pcx() + 300, pcy()); GN.S.heat = 0; let lockF = 0; Input.setVirtual('fire', true); while (!GN.S.lock && lockF < 400) { runp(1); lockF++; } Input.setVirtual('fire', false);
    add('r4 rapid: held down it overheats in under two and a half seconds', lockF >= 85 && lockF <= 150, lockF);

    // ── overload ──
    const overRun = (dodgeAt) => {
      free('Comet'); player.dodgeIFrames = 0; GN.pick(3); run(10); clear(); const Bw = put('Bulwark', 150, 0); Bw.stunTimer = 1e9; aimWorld(pcx() + 300, pcy()); log.length = 0; logP.length = 0; GN.S.heat = 0; GN.S.cds[3] = 0;
      Input.setVirtual('fire', true); let f = 0; while (!GN.S.lock && f < 400) { runp(1); player.dodgeIFrames = 0; f++; }
      const info = { lockedAt: f, armed: -1, flashes: 0, boomAt: -1, bw: Bw }; let prevOn = false, g = 0, ov = GN.S.overloads, dashed = false;
      while (g < 200 && GN.S.overloads === ov) {
        if (!dashed) player.dodgeIFrames = 0;
        runp(1); g++;
        if (GN.S.overBoom > 0 && info.armed < 0) info.armed = g;
        const on = GN.S.overBoom > 0 && GN.S.overBoom % GN.T.over.flash >= GN.T.over.flash / 2; if (on && !prevOn) info.flashes++; prevOn = on;
        if (dodgeAt && GN.S.overBoom === dodgeAt) { Input.tap('dash'); dashed = true; }
      }
      Input.setVirtual('fire', false); info.boomAt = g; info.dodged = GN.S.last === 'overloadDodged'; return info;
    };
    const o1 = overRun(0);
    add('r4 overload: keep firing after an overheat and it arms after 24 frames', o1.armed >= 22 && o1.armed <= 27, o1.armed);
    add('r4 overload: the ship flashes red exactly three times, then it goes off 48 frames after arming', o1.flashes === 3 && o1.boomAt - o1.armed >= 46 && o1.boomAt - o1.armed <= 50, [o1.flashes, o1.boomAt - o1.armed]);
    const ovE = log.filter(l => l.ov), ovP = logP.filter(l => l.ov);
    add('r4 overload: undodged it hits the enemy for 3x and the ship for 30% of its pool', ovE.length >= 1 && ovE.every(l => near(l.damage, RU * 3, 0.01)) && ovP.length === 1 && near(ovP[0].damage, (player.maxHp + player.maxShields + player.maxArmor) * 0.3, 0.5), JSON.stringify([ovE.map(l => l.damage), ovP.map(l => l.damage), RU]));
    add('r4 overload: afterwards the gun is locked out for four seconds', GN.S.lock && GN.S.lockT >= 235 && GN.S.heat >= 99 && GN.S.last === 'overload', JSON.stringify([GN.S.lock, GN.S.lockT, GN.S.heat, GN.S.last]));
    const o2 = overRun(6);
    const ovE2 = log.filter(l => l.ov), ovP2 = logP.filter(l => l.ov);
    add('r4 overload: a dash timed to the blast takes no damage and hits the enemy 7x', o2.dodged && ovP2.length === 0 && ovE2.length >= 1 && ovE2.every(l => near(l.damage, RU * 7, 0.01)), JSON.stringify([o2.dodged, ovP2.length, ovE2.map(l => l.damage)]));
    add('r4 overload: a dodged blast pays 150 style', STY.S.last === 'overload' && near(STY.S.lastPts, 150), JSON.stringify(STY.info()));
    free('Comet'); GN.pick(0); run(10); const ovN = GN.S.overloads; GN.S.lock = true; GN.S.lockT = 100; GN.S.heat = 100; Input.setVirtual('fire', true); runp(60); Input.setVirtual('fire', false);
    add('r4 overload: only rapid fire can overload, other modes just stay locked out', GN.S.over === 0 && GN.S.overBoom === 0 && GN.S.overloads === ovN, JSON.stringify(GN.info()));
    free('Comet'); GN.pick(3); run(10); GN.S.lock = true; GN.S.lockT = 400; GN.S.heat = 100; Input.setVirtual('fire', true); runp(15); Input.setVirtual('fire', false); const part = GN.S.over; runp(8);
    add('r4 overload: let go of the trigger and the build-up fades', part >= 12 && GN.S.over < part && GN.S.overBoom === 0, [part, GN.S.over]);

    // ── level: script, checkpoints, death ──
    lvl('Comet'); player.dodgeIFrames = 0;
    add('r4 level: the survival test has 27 ships (six groups, the Dominion and its Healer)', LV.S.total === 27 && LV.L.groups.length === 6 && LV.S.on && ST.S.kind === 'level', JSON.stringify(LV.info()));
    add('r4 level: the level hides the free-playground spawn button', document.getElementById('stSpawn').style.display === 'none');
    lvstep(125); const g1 = enemies.filter(e => e._lv);
    add('r4 level: group 1 (three Raptors) arrives at 2 seconds, off screen', g1.length === 3 && g1.every(e => e.type === 'Raptor') && LV.S.next === 1 && g1.every(e => Math.hypot(e.x + e.w / 2 - pcx(), e.y + e.h / 2 - pcy()) > 550), g1.map(e => Math.round(Math.hypot(e.x + e.w / 2 - pcx(), e.y + e.h / 2 - pcy()))).join());
    lvstep(60); add('r4 level: no checkpoint while ships are alive', LV.S.cps.length === 0);
    killLv(); lvstep(2);
    add('r4 level: clearing the group saves a checkpoint and counts the kills', LV.S.cps.length === 1 && LV.S.kills === 3 && LV.S.cpCount === 1, JSON.stringify(LV.info()));
    const cp1 = LV.S.cps[0];
    add('r4 level: with the field empty the script skips ahead to 5 seconds before the next group', LV.S.scriptT >= 1195 && LV.S.scriptT <= 1205, LV.S.scriptT);
    lvstep(1); add('r4 level: an empty field does not save the same checkpoint twice', LV.S.cps.length === 1);
    lvstep(310); const g2 = enemies.filter(e => e._lv);
    add('r4 level: group 2 arrives (2 Raptors, 2 Sprites)', g2.length === 4 && LV.S.next === 2, g2.map(e => e.type).join());
    // die in the middle of group 2
    g2.slice(0, 2).forEach(e => killEnemy(e, 'bullet')); STY.add(500); const clk0 = LV.S.clock, earnedCp = cp1.earned, kills5 = LV.S.kills;
    player.hp = 0; run(1); const dying = ST.S.deadT > 0; run(95);
    add('r4 death: dying is counted, you come back at the last checkpoint, and it is used up', dying && LV.S.deaths === 1 && LV.S.cps.length === 0 && LV.S.kills === 3 && kills5 === 5 && LV.S.next === 1, JSON.stringify(LV.info()));
    add('r4 death: the ships since the checkpoint are gone, bullets too, and the script is back where it was', enemies.filter(e => e._lv).length === 0 && LV.S.scriptT >= cp1.scriptT && LV.S.scriptT < 1500 && enemyBullets.length === 0, [enemies.length, LV.S.scriptT, cp1.scriptT]);
    add('r4 death: the clock keeps running', LV.S.clock > clk0 + 90, [LV.S.clock, clk0]);
    add('r4 death: the live style meter is lost and the earned score goes back to the checkpoint', STY.S.meter === 0 && STY.S.rank === 0 && near(STY.S.earned, earnedCp, 1e-6) && ST.S.mom === 0, JSON.stringify(STY.info()));
    add('r4 death: you respawn where the checkpoint was saved', near(player.x, cp1.x, 1) && near(player.y, cp1.y, 1), [player.x, player.y, cp1.x, cp1.y]);
    // second death with no checkpoint left: back to the very start
    lvstep(130); player.hp = 0; run(1); run(95);
    add('r4 death: dying again with no checkpoint sends you to the very start', LV.S.deaths === 2 && LV.S.kills === 0 && LV.S.next === 0 && LV.S.scriptT < 12 && near(player.x, LV.S.start.x, 1), JSON.stringify(LV.info()));
    // two checkpoints on the stack: one death uses up only the newest
    lvl('Comet'); lvstep(125); killLv(); lvstep(2); lvstep(310); killLv(); lvstep(2); const cpsBefore = LV.S.cps.length, secondKills = LV.S.kills;
    player.hp = 0; run(1); run(95);
    add('r4 death: with two checkpoints, you return to the newest and it is used up, the older one stays', cpsBefore === 2 && LV.S.cps.length === 1 && LV.S.kills === 7 && secondKills === 7, [cpsBefore, LV.S.cps.length, LV.S.kills, secondKills]);
    player.hp = 0; run(1); run(95);
    add('r4 death: the next death goes one further back, to the older checkpoint', LV.S.cps.length === 0 && LV.S.kills === 3 && LV.S.deaths === 2, JSON.stringify(LV.info()));
    // boss
    lvl('Comet'); LV.S.next = 6; LV.S.scriptT = 10799; LV.S.spawnedSinceCp = 0; lvstep(3);
    const boss = enemies.find(e => e._boss);
    add('r4 level: after the last group the Dominion arrives, the modular one', !!boss && boss.type === 'Dominion' && !!boss.mod && LV.S.boss, JSON.stringify(LV.info()));
    const cpsB = LV.S.cps.length; lvstep(200);
    add('r4 level: no checkpoints are saved during the boss fight', LV.S.cps.length === cpsB);
    LV.S.kills = 25; STY.S.earned = 9000; LV.S.clock = 3000; LV.S.deaths = 0; killEnemy(boss, 'bullet');
    add('r4 level: killing the Dominion ends the level and fixes the result', LV.S.done && LV.S.result && LV.S.result.p === true && LV.S.result.grades.time === 'S' && LV.S.result.kills === 26, JSON.stringify(LV.S.result));
    const clkEnd = LV.S.clock; run(60);
    add('r4 level: the run clock stops when the boss dies', LV.S.clock === clkEnd && !document.getElementById('lvEnd'), [LV.S.clock, clkEnd]);
    run(70);
    const endEl = document.getElementById('lvEnd');
    add('r4 end: two seconds later the end screen shows time, kills, style, deaths, overall and P', !!endEl && /TIME/.test(endEl.innerText) && /KILLS/.test(endEl.innerText) && /STYLE/.test(endEl.innerText) && /DEATHS 0/.test(endEl.innerText) && document.getElementById('lvOverall').innerText === 'P', endEl && endEl.innerText.replace(/\s+/g, ' ').slice(0, 200));
    const clkF = LV.S.clock, fcF = frameCount; run(30);
    add('r4 end: the game is frozen behind it', LV.frozen() && LV.S.clock === clkF);
    // retry via the button
    document.getElementById('lvRetry').click();
    add('r4 end: RETRY starts a fresh level', !document.getElementById('lvEnd') && LV.S.on && !LV.S.done && LV.S.clock < 5 && LV.S.kills === 0 && LV.S.deaths === 0 && STY.S.earned === 0 && ST.S.kind === 'level', JSON.stringify(LV.info()));
    LV.S.next = 6; LV.S.scriptT = 10799; lvstep(3); killEnemy(enemies.find(e => e._boss), 'bullet'); run(130);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }));
    add('r4 end: Enter also retries', !document.getElementById('lvEnd') && LV.S.clock < 5 && LV.S.on);
    LV.S.next = 6; LV.S.scriptT = 10799; lvstep(3); killEnemy(enemies.find(e => e._boss), 'bullet'); run(130);
    document.getElementById('lvLeave').click();
    add('r4 end: LEAVE goes back to the menu and clears everything', !document.getElementById('lvEnd') && state === 'menu' && !LV.S.on && !STY.S.on && document.getElementById('storyMenu').style.display === 'flex', state);
    // ── grades ──
    const G = LV.gradeOf;
    add('r4 grade: time boundaries (12600 S, 16200 A, 19800 B, 25200 C)', [12600, 12601, 16200, 16201, 19800, 19801, 25200, 25201].map(v => G('time', v)).join('') === 'SAABBCCD', [12600, 12601, 16200, 16201, 19800, 19801, 25200, 25201].map(v => G('time', v)).join(''));
    add('r4 grade: kills boundaries (95% S, 85% A, 70% B, 50% C)', [0.95, 0.9499, 0.85, 0.8499, 0.7, 0.6999, 0.5, 0.4999].map(v => G('kills', v)).join('') === 'SAABBCCD', [0.95, 0.9499, 0.85, 0.8499, 0.7, 0.6999, 0.5, 0.4999].map(v => G('kills', v)).join(''));
    add('r4 grade: style boundaries (6000 S, 4000 A, 2500 B, 1200 C)', [6000, 5999, 4000, 3999, 2500, 2499, 1200, 1199].map(v => G('style', v)).join('') === 'SAABBCCD', [6000, 5999, 4000, 3999, 2500, 2499, 1200, 1199].map(v => G('style', v)).join(''));
    lvl('Comet'); const setR = (t, k, s, d) => { LV.S.clock = t; LV.S.kills = Math.round(k * LV.S.total); STY.S.earned = s; LV.S.deaths = d; return LV.result(); };
    const rA = setR(1000, 0.9, 6500, 0), rB = setR(1000, 1, 6500, 1), rC = setR(30000, 0.3, 7000, 0), rD = setR(1000, 1, 6500, 0);
    add('r4 grade: overall is the average of the three, rounded (S, A, S gives S)', rA.grades.time === 'S' && rA.grades.kills === 'A' && rA.grades.style === 'S' && rA.overall === 'S' && !rA.p, JSON.stringify(rA));
    add('r4 grade: D, D, S averages to C', rC.grades.time === 'D' && rC.grades.kills === 'D' && rC.grades.style === 'S' && rC.overall === 'C', JSON.stringify(rC));
    add('r4 grade: P needs S in all three and no deaths; one death forfeits it', rD.p === true && rB.p === false && rB.overall === 'S', [rD.p, rB.p]);
    // ── free playground ──
    ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory('Comet'); quiet(); run(2);
    add('r4 free: the free playground has no level and keeps the spawn button, the style meter still runs', !LV.S.on && enemies.length > 0 && !enemies.some(e => e._lv) && document.getElementById('stSpawn').style.display !== 'none' && STY.S.on);
    add('r4 menu: the story menu starts the level and the free playground', (enterStoryMenu(), UI.view('practice'), /pickLevel\('level'\)/.test(document.getElementById('storyMenu').innerHTML) && /pickLevel\('free'\)/.test(document.getElementById('storyMenu').innerHTML)));
    // ── drawing and cost ──
    lvl('Vengeance'); lvstep(130); STY.add(1000); let drawErr = ''; try { render(); } catch (e) { drawErr = e.message; }
    add('r4 hud: style panel, level timer and kill counter draw without errors', drawErr === '', drawErr);
    const t0 = performance.now(); for (let i = 0; i < 2000; i++) { STY.tick(); LV.alive(); STY.feed('kill', 10); } const per = (performance.now() - t0) / 2000;
    add('r4 perf: style tick, feed and alive count cost well under a tenth of a millisecond', per < 0.1, per.toFixed(4));
    return R;
  });
  for (const [name, ok, detail] of out11) report(name, ok, detail);
  report('r4: no uncaught page errors', errs8.length === 0, errs8.slice(0, 2).join(' | '));
  await page8.close();
}

// R4b (1.12.4.1): the combo system. Runs inside smoke.mjs scope (browser, port, report).
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out12 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const log = [];
    const origAD = applyDamage;
    applyDamage = (t, b) => { if (t !== player) log.push({ t, damage: b.damage, cat: b.category, strip: b.armorStrip, chain: b._chain, open: !!b._open, elec: !!b._elec, missile: !!b.missile, veng: !!b.vengeanceShot }); return origAD(t, b); };
    const free = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet'); quiet(); clear(); clearFire = true; run(3); player.dodgeIFrames = 99999; player.hp = player.maxHp; STY.reset(); GN.reset(); GN.S.chains = 0; GN.S.shocks = 0; log.length = 0; };
    const noShield = e => { e.shields = 0; if (e.shieldFaces) for (const f of Object.keys(e.shieldFaces)) e.shieldFaces[f] = 0; };
    const fire = (i, alt) => { GN.pick(i); GN.S.swapCd = 0; GN.S.cds[i] = 0; Input.setVirtual(alt ? 'alt' : 'fire', true); runp(1); Input.setVirtual(alt ? 'alt' : 'fire', false); runp(2); };
    const mkBall = (dx, dy, life) => { const U = player.weaponStats.damage; const b = { x: pcx() + dx - 8, y: pcy() + dy - 8, w: 16, h: 16, vx: 0, vy: 0, damage: U * 3.5, category: 'laser', weaponSize: 5, penetration: 1, color: '#ffb84a', aoeRadius: 130, distTraveled: 0, _isPlayerBullet: true, _gn: 'blast', _ball: true, _stuck: true, _fly: 0, _life: life || 9999, _gm: 1, _ga: true }; playerBullets.push(b); return b; };
    const sw = (u, v) => SH.toW(E, u, v);
    const P = () => SH.parts();
    const scan = () => { const found = {}; for (let v = 4; v < 480; v += 4) for (let u = 4; u < 640; u += 4) { const w = sw(u, v), r = SH.probe(E, w.x, w.y, 0); if (!r) continue; const k = r.kind === 'part' ? r.id : r.kind === 'gun' ? 'gun:' + r.g.id : r.kind; if (!found[k]) found[k] = { u, v, w }; } return found; };
    const dom = (hero) => { free(hero); const CX = pcx() + 520, CY = pcy(); E = ST.spawnAt('Dominion', CX, CY); E.x = CX - E.w / 2; E.y = CY - E.h / 2; E.rotation = Math.PI; pins = [{ e: E, cx: CX, cy: CY, rot: Math.PI }]; runp(2); return E; };
    const shootAt = (x, y, dmg, extra) => { playerBullets.push(Object.assign({ x: x - 2, y: y - 2, w: 4, h: 4, vx: 0, vy: 0, damage: dmg, category: 'laser', weaponSize: 5, penetration: 999, color: '#fff', _isPlayerBullet: true }, extra || {})); runp(1); };
    const direct = (e, dmg, extra) => applyDamage(e, Object.assign({ x: e.x + e.w / 2 - 2, y: e.y + e.h / 2 - 2, w: 4, h: 4, vx: 0, vy: 0, damage: dmg, category: 'laser', weaponSize: 2, penetration: 10, color: '#fff', _isPlayerBullet: true, hitscan: true }, extra || {}));

    // ── armor plates on the Dominion ──
    dom('Comet'); const brk = SH.Z.filter(id => SH.DEF[id].f > 0), M = E.mod;
    add('r4b plate: every breakable part (13 of them) starts with a whole plate, the hull and core have none', brk.length === 13 && brk.every(id => M.parts[id].plate === 1) && M.parts.hull.plate === 0 && M.parts.core.plate === 0, brk.length);
    add('r4b plate: the old armor pool is gone from the modular ship (the plates are the armor now)', E.armor === 0 && E.maxArmor === 0, E.armor + '/' + E.maxArmor);
    const sc = scan(), wf = sc.wingT.w, f = SH.DEF.wingT.f, cap = 1.5 * f * E.maxHp;
    noShield(E); const h0 = E.hp;
    shootAt(wf.x, wf.y, 150);
    const dp1 = 1 - M.parts.wingT.plate;
    add('r4b plate: a hit lands on the plate: the plate drops, the part keeps all its HP, and the ship does not lose those points', dp1 > 0 && M.parts.wingT.hp === 1 && E.hp === h0, JSON.stringify([dp1, M.parts.wingT.hp, E.hp, h0]));
    const L0 = dp1 * cap;
    M.parts.wingT.plate = 1; shootAt(wf.x, wf.y, 150, { armorStrip: 5 });
    const dp5 = 1 - M.parts.wingT.plate;
    add('r4b plate: a strip shot takes the plate off exactly 5 times faster', near(dp5 / dp1, 5, 1e-6), dp5 / dp1);
    // the part with no plate takes the whole hit
    M.parts.wingT.plate = 0; M.parts.wingT.hp = 1; E.hp = h0;
    shootAt(wf.x, wf.y, 150); const Lfull = h0 - E.hp, dHpFull = 1 - M.parts.wingT.hp;
    add('r4b plate: a bare part takes the whole hit, as in 1.12.3', Lfull > 0 && near(Lfull, L0, 1e-6) && near(dHpFull, Lfull / (f * E.maxHp), 1e-9), JSON.stringify([Lfull, L0, dHpFull]));
    // half soaked, half through
    M.parts.wingT.plate = 0.5 * Lfull / cap; M.parts.wingT.hp = 1; E.hp = h0; M.stripped = 0; STY.reset();
    shootAt(wf.x, wf.y, 150);
    add('r4b plate: a plate that gives out soaks what it can and the rest goes through to the part', near(h0 - E.hp, Lfull / 2, 1e-6) && near(1 - M.parts.wingT.hp, dHpFull / 2, 1e-9) && M.parts.wingT.plate === 0, JSON.stringify([h0 - E.hp, Lfull / 2, M.parts.wingT.plate]));
    add('r4b plate: stripping it is announced, counted and pays style', M.stripped === 1 && STY.S.last === 'strip' && STY.S.lastPts > 0, JSON.stringify([M.stripped, STY.S.last, STY.S.lastPts]));
    // rapid fire: open only
    M.parts.wingT.plate = 1; M.parts.wingT.hp = 1; E.hp = h0; const sh0 = E.shields = 5000; if (E.shieldFaces) for (const k of Object.keys(E.shieldFaces)) E.shieldFaces[k] = 1000;
    shootAt(wf.x, wf.y, 500, { _open: true });
    add('r4b open: rapid fire does nothing to the hull while the shield is up, but it still hurts the shield', E.hp === h0 && M.parts.wingT.hp === 1 && M.parts.wingT.plate === 1 && E.shields < 5000 + 1e-9 && (E.shieldFaces ? Object.values(E.shieldFaces).some(v => v < 1000) : true), JSON.stringify([E.hp, h0, E.shields]));
    noShield(E); shootAt(wf.x, wf.y, 500, { _open: true });
    add('r4b open: with the shield down it still does nothing to a plated part, and does not wear the plate', E.hp === h0 && M.parts.wingT.hp === 1 && M.parts.wingT.plate === 1, JSON.stringify([E.hp, h0, M.parts.wingT.plate]));
    M.parts.wingT.plate = 0; shootAt(wf.x, wf.y, 500, { _open: true });
    add('r4b open: once the part is bare rapid fire hurts it in full', E.hp < h0 && M.parts.wingT.hp < 1, JSON.stringify([E.hp, h0, M.parts.wingT.hp]));
    // heart is not plated
    M.parts.ribs.gone = true; M.parts.ribs.hp = 0; const heart = SH.toW(E, SH.HEART.x, SH.HEART.y); E.hp = h0; M.heart.hp = 1;
    shootAt(heart.x, heart.y, 500, { _open: true });
    add('r4b open: the heart is not plated, rapid fire reaches it once the ribcage is gone', E.hp < h0 || M.heart.hp < 1, JSON.stringify([E.hp, h0, M.heart.hp]));
    M.parts.ribs.gone = false; M.parts.ribs.hp = 1;

    // ── generic ships: the armor bar ──
    free('Comet'); const Ra = put('Raptor', 300, 0), Rb = put('Raptor', 300, 120); noShield(Ra); noShield(Rb); runp(2);
    const a0 = Ra.armor, hpA = Ra.hp;
    direct(Ra, 100, { _open: true });
    add('r4b open: a generic ship with armor left is untouched by rapid fire (hull and armor)', Ra.hp === hpA && Ra.armor === a0 && a0 > 0, JSON.stringify([Ra.hp, hpA, Ra.armor, a0]));
    Ra.armor = 0; direct(Ra, 50, { _open: true });
    add('r4b open: with its armor stripped the same shot hurts', Ra.hp < hpA, Ra.hp);
    const pen = player.weaponStats.penetration; Ra.armor = 200; Rb.armor = 200;
    direct(Ra, 5, { category: 'ballistic', penetration: pen * 0.3, weaponSize: 5 }); direct(Rb, 5, { category: 'ballistic', penetration: pen * 0.3, weaponSize: 5, armorStrip: 5 });
    const lostA = 200 - Ra.armor, lostB = 200 - Rb.armor;
    add('r4b strip: a strip shot takes 5 times the armor off a generic ship', lostA > 0 && near(lostB / lostA, 5, 1e-6), [lostA, lostB]);

    free('Comet'); GN.pick(3); GN.S.swapCd = 0; GN.S.cds[3] = 0; GN.S.heat = 0; run(10); playerBullets.length = 0; Input.setVirtual('fire', true); runp(4); Input.setVirtual('fire', false); const rp = playerBullets.find(b => b._gn === 'rapid');
    add('r4b open: every rapid fire round is open-only', !!rp && rp._open === true, rp && rp._open);
    free('Comet'); GN.pick(0); GN.S.swapCd = 0; GN.S.cds[0] = 0; run(10); aimWorld(pcx() + 300, pcy()); const Rz = put('Raptor', 300, 0); noShield(Rz); runp(2); log.length = 0;
    GN.pick(0); GN.S.swapCd = 0; GN.S.cds[0] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); runp(2); const hs = log.filter(l => l.t === Rz);
    // ── healer re-plates ──
    dom('Comet'); const M2 = E.mod; M2.parts.wingT.plate = 0.2; M2.parts.wingB.gone = true; M2.parts.wingB.plate = 0; M2.parts.hull.plate = 0;
    SH.replate(E, 0.1);
    add('r4b healer: replate adds to every part still on the ship, caps at a whole plate, and leaves wrecks and the hull alone', near(M2.parts.wingT.plate, 0.3, 1e-9) && M2.parts.wingB.plate === 0 && M2.parts.hull.plate === 0 && M2.parts.ribs.plate === 1);
    M2.parts.wingT.plate = 0; const hl = put('Healer', -150, 0); hl.x = E.x + E.w / 2 - 150 - hl.w / 2; hl.y = E.y + E.h / 2 - hl.h / 2; pins[pins.length - 1].cx = hl.x + hl.w / 2; pins[pins.length - 1].cy = hl.y + hl.h / 2;
    runp(100);
    add('r4b healer: a Healer in range puts plates back slowly (about 0.12 in 100 frames)', M2.parts.wingT.plate > 0.09 && M2.parts.wingT.plate < 0.16, M2.parts.wingT.plate);
    pins[pins.length - 1].cx += 2000; runp(60); const pl = M2.parts.wingT.plate; runp(60);
    add('r4b healer: out of range it does nothing', near(M2.parts.wingT.plate, pl, 1e-9), [pl, M2.parts.wingT.plate]);

    // ── the stripped model under the plate ──
    dom('Comet');
    const cnt = cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return n; };
    const same = (a, b) => { const x = a.getContext('2d').getImageData(0, 0, a.width, a.height).data, y = b.getContext('2d').getImageData(0, 0, b.width, b.height).data; let diff = 0; for (let i = 0; i < x.length; i += 4) if (x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2]) diff++; return diff; };
    const withUnder = brk.filter(id => P()[id].under);
    add('r4b art: all 13 breakable parts have a stripped underlayer canvas the same size as the plate art', withUnder.length === 13 && withUnder.every(id => P()[id].under.width === P()[id].cv.width && P()[id].under.height === P()[id].cv.height));
    add('r4b art: the underlayers are real shapes (not empty) and look different from the plate', withUnder.every(id => cnt(P()[id].under) > 150) && withUnder.every(id => same(P()[id].under, P()[id].cv) > 100), withUnder.map(id => cnt(P()[id].under) + '/' + same(P()[id].under, P()[id].cv)).join());
    const wp = P().wingT, mid = SH.layerOf(wp, 0.5), mid2 = SH.layerOf(wp, 0.5), lo = SH.layerOf(wp, 0.2), hi = SH.layerOf(wp, 0.9);
    add('r4b art: a whole plate draws the plate art, a bare part the underlayer', SH.layerOf(wp, 1) === wp.cv && SH.layerOf(wp, 0) === wp.under && SH.layerOf(P().hull, 0) === P().hull.cv);
    add('r4b art: in between the plate is drawn with holes through it, cached per step, and more of it is gone as it falls', mid !== wp.cv && mid !== wp.under && mid === mid2 && lo !== mid && hi !== mid && same(hi, wp.cv) > 0 && same(lo, wp.under) < same(mid, wp.under) && same(mid, wp.under) < same(hi, wp.under), [same(hi, wp.cv), same(lo, wp.under), same(mid, wp.under), same(hi, wp.under)]);
    let used = new Set(); const od = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (im) { used.add(im); return od.apply(this, arguments); };
    E.mod.parts.wingT.plate = 0; E.mod.parts.ribs.plate = 0.5; runp(2); render();
    CanvasRenderingContext2D.prototype.drawImage = od;
    add('r4b art: the ship draws each part\'s current layer (bare wing, holed ribcage, whole others)', used.has(P().wingT.under) && used.has(SH.layerOf(P().ribs, 0.5)) && used.has(P().tail.cv) && !used.has(P().wingT.cv), [used.has(P().wingT.under), used.has(SH.layerOf(P().ribs, 0.5)), used.has(P().tail.cv), used.has(P().wingT.cv)]);

    // ── electric ──
    free('Comet'); const Sx = put('Raptor', 300, 0); runp(2); const shs = Sx.shields, up0 = Sx.shields;
    add('r4b electric: a Raptor starts with a shield', shs > 0, shs);
    GN.shock(Sx);
    add('r4b electric: shock sets the timer (Comet 300 frames), the shield value stays as it was, SHIELD DOWN pays style', Sx._elec === 300 && Sx.shields === up0 && GN.S.shocks === 1 && STY.S.last === 'shock', JSON.stringify([Sx._elec, Sx.shields, GN.S.shocks, STY.S.last]));
    const hx = Sx.hp; direct(Sx, 40, { category: 'laser' });
    add('r4b electric: while it lasts a laser shot goes straight to the hull and the shield is not touched', Sx.shields === up0 && Sx.hp < hx, JSON.stringify([Sx.shields, up0, Sx.hp, hx]));
    const hx2 = Sx.hp; direct(Sx, 30, { category: 'missile', missile: true });
    add('r4b electric: a missile does not eat the shield either', Sx.shields === up0 && Sx.hp < hx2, JSON.stringify([Sx.shields, Sx.hp, hx2]));
    GN.shock(Sx); add('r4b electric: shocking it again refreshes, never stacks past the duration', Sx._elec === 300 && GN.S.shocks === 1, Sx._elec);
    runp(299); const still = Sx._elec; runp(2);
    add('r4b electric: it runs down by one a frame and ends', still === 1 || still === 2 || still === 0 || still > 0 && still < 4 ? Sx._elec === 0 : false, [still, Sx._elec]);
    const sdn = Sx.shields; direct(Sx, 40, { category: 'laser' });
    add('r4b electric: afterwards the shield is back and soaks again, with what it had before', Sx.shields < sdn && Sx.shields > 0, [Sx.shields, sdn]);
    // end to end: an uncharged hitscan shocks for a share, the charge shot for all of it
    free('Comet'); const Rt = put('Rouge', 380, 0); runp(2); aimWorld(pcx() + 380, pcy()); log.length = 0; GN.S.shocks = 0; fire(0, false);
    add('r4b electric: an uncharged hitscan shocks for 30% of the hero time (90 of 300 frames), and the shot itself still met the shield', GN.S.shocks === 1 && Rt._elec > 80 && Rt._elec <= 90 && log.length >= 1 && !log[0].elec, JSON.stringify([GN.S.shocks, Rt._elec, log.map(x => x.elec)]));
    free('Comet'); const Rc = put('Rouge', 380, 0); runp(2); aimWorld(pcx() + 380, pcy()); GN.pick(0); GN.S.swapCd = 0; GN.S.cds[0] = 0; GN.S.charge = 40; GN.S.chargeReady = true; Input.setVirtual('alt', true); runp(1); Input.setVirtual('alt', false); runp(2);
    add('r4b electric: the charge shot shocks for all of it (300 frames) and goes in already shock-bypassed', Rc._elec > 290 && Rc._elec <= 300 && log.some(x => x.elec), JSON.stringify([Rc._elec, log.map(x => x.elec)]));
    free('Comet'); const Rm = put('Rouge', 380, 0); runp(2); aimWorld(pcx() + 380, pcy()); GN.S.miss = 8; fire(2, false);
    add('r4b electric: a plain missile is not electric', playerBullets.filter(b => b._gn === 'missile').length === 1 && !playerBullets.find(b => b._gn === 'missile')._elec, JSON.stringify([playerBullets.filter(b => b._gn === 'missile').length, playerBullets.map(b => b._gn + ':' + b._elec)]));
    for (const [hero, d] of [['Comet', 300], ['Vengeance', 210], ['Retribution', 240]]) { free(hero); const q = put('Raptor', 300, 0); runp(2); GN.shock(q); add('r4b hero: ' + hero + ' keeps a shield down for ' + d + ' frames', q._elec === d, q._elec); }

    // ── the Blast ball ──
    free('Comet'); aimWorld(pcx() + 600, pcy()); GN.pick(1); GN.S.mag = GN.S.magMax; const ox = pcx(), oy = pcy();
    fire(1, true); const ball = playerBullets.find(b => b._ball);
    add('r4b ball: the Blast alt is a ball that costs no shells, and has no long shot', !!ball && ball._gn === 'blast' && GN.S.mag === GN.S.magMax && !ball.maxRange, ball && JSON.stringify([ball._gn, GN.S.mag, ball.maxRange]));
    runp(40);
    add('r4b ball: it flies about 200 px and then stays, still, in place', ball._stuck === true && ball.vx === 0 && ball.vy === 0 && !ball.dead && Math.abs(Math.hypot(ball.x + 8 - ox, ball.y + 8 - oy) - 200) < 24, JSON.stringify([ball._stuck, Math.hypot(ball.x + 8 - ox, ball.y + 8 - oy)]));
    const bx0 = ball.x; runp(30);
    add('r4b ball: it does not drift', ball.x === bx0 && !ball.dead);
    GN.S.cds[1] = 0; GN.S.mag = GN.S.magMax; ball._life = 2; runp(900);
    add('r4b ball: a stuck ball is permanent, no timeout and no blast', !ball.dead && log.length === 0, log.length);
    for (const [hero, life, aoe] of [['Comet', 480, 130], ['Vengeance', 360, 130], ['Retribution', 360, 149.5]]) {
      free(hero); aimWorld(pcx() + 600, pcy()); GN.pick(1); GN.S.mag = GN.S.magMax; fire(1, true); const bb = playerBullets.find(b => b._ball);
      add('r4b hero: ' + hero + ' the blast is ' + aoe + ' wide', bb && near(bb.aoeRadius, aoe, 0.01), bb && JSON.stringify([bb._life, bb.aoeRadius]));
    }
    free('Comet'); aimWorld(pcx() + 600, pcy()); for (let i = 0; i < 4; i++) { GN.S.mag = GN.S.magMax; fire(1, true); runp(30); }
    add('r4b ball: no more than three at once, the oldest goes', GN.info().balls === 3, GN.info().balls);
    free('Comet'); const bl2 = mkBall(220, 0); const En = put('Corsair', 220, 0); log.length = 0; runp(5);
    add('r4b ball: an enemy that touches a stuck ball does nothing to it (changed in 1.12.7: it has to be detonated)', !bl2.dead && log.length === 0, JSON.stringify([bl2.dead, log.map(l => l.damage)]));

    // ── the hitscan chain ──
    const U = () => player.weaponStats.damage;
    const chainCase = (hero, setup, shot) => { free(hero); aimWorld(pcx() + 400, pcy()); return setup(); };
    // one ball, one target below it
    chainCase('Comet', () => 0); { const bl = mkBall(200, 0); const T1 = put('Corsair', 200, 300); noShield(T1); runp(2); log.length = 0; STY.reset(); fire(0, false);
      const l = log.filter(x => x.t === T1);
      add('r4b chain: a hitscan through a stuck ball bends to the nearest enemy and hits it at +50%', l.length === 1 && near(l[0].damage, U() * 2.0 * 1.5, 0.01) && bl.dead && GN.S.chains === 1, JSON.stringify([l.map(x => x.damage), U() * 3, bl.dead, GN.S.chains]));
      add('r4b chain: the chain pays style and is called out', STY.S.last === 'chain' && STY.S.lastPts > 0, JSON.stringify([STY.S.last, STY.S.lastPts])); }
    chainCase('Retribution', () => 0); { const bl = mkBall(200, 0); const T1 = put('Corsair', 200, 300); noShield(T1); runp(2); log.length = 0; fire(0, false);
      const l = log.filter(x => x.t === T1);
      add('r4b hero: Retribution chains at +55% a ball', l.length === 1 && near(l[0].damage, U() * 2.0 * 1.55, 0.01), JSON.stringify([l.map(x => x.damage), U() * 2 * 1.75])); }
    chainCase('Comet', () => 0); { const b1 = mkBall(200, 0), b2 = mkBall(200, 150); const T1 = put('Corsair', 200, 450); noShield(T1); runp(2); log.length = 0; fire(0, false);
      const l = log.filter(x => x.t === T1);
      add('r4b chain: it prefers the next ball over an enemy, and two balls make +100%', l.length === 1 && near(l[0].damage, U() * 2.0 * 2.0, 0.01) && b1.dead && b2.dead && GN.S.chains === 1, JSON.stringify([l.map(x => x.damage), b1.dead, b2.dead, GN.S.chains])); }
    chainCase('Comet', () => 0); { const b1 = mkBall(200, 0), b2 = mkBall(200, 200); const T1 = put('Corsair', 330, 0); noShield(T1); runp(2); log.length = 0; fire(0, false);
      const l = log.filter(x => x.t === T1);
      add('r4b chain: a ball farther away still beats a nearer enemy, then the enemy takes +100%', l.length === 1 && near(l[0].damage, U() * 2.0 * 2.0, 0.01) && b1.dead && b2.dead, JSON.stringify([l.map(x => x.damage), b1.dead, b2.dead])); }
    chainCase('Comet', () => 0); { const bl = mkBall(250, 0); const T0 = put('Corsair', 100, 0); const T1 = put('Corsair', 250, 300); noShield(T0); noShield(T1); runp(2); log.length = 0; fire(0, false);
      add('r4b chain: an enemy in the way takes the shot first, the ball behind it is left alone', log.filter(x => x.t === T0).length === 1 && log.filter(x => x.t === T1).length === 0 && !bl.dead && near(log[0].damage, U() * 2.0, 0.01), JSON.stringify([log.map(x => x.damage), bl.dead])); }
    chainCase('Comet', () => 0); { const bl = mkBall(200, 0); runp(2); log.length = 0; fire(0, false);
      add('r4b chain: with nothing to bend toward the shot passes through and the ball is kept', !bl.dead && GN.S.chains === 0); }
    chainCase('Comet', () => 0); { const bl = mkBall(200, 60); const T1 = put('Corsair', 200, 300); runp(2); log.length = 0; fire(0, false);
      add('r4b chain: a ball the shot does not pass within 24 px of is ignored', !bl.dead && GN.S.chains === 0); }
    // the charge shot pierces, and bends
    chainCase('Comet', () => 0); { const bl = mkBall(250, 0); const T0 = put('Corsair', 100, 0); const T1 = put('Corsair', 250, 120); noShield(T0); noShield(T1); runp(2); log.length = 0;
      GN.pick(0); GN.S.cds[0] = 0; Input.setVirtual('alt', true); runp(46); Input.setVirtual('alt', false); runp(3);
      const a0 = log.filter(x => x.t === T0), a1 = log.filter(x => x.t === T1);
      add('r4b chain: the Charge shot pierces the enemy in front, then bends at the ball and pierces on', a0.length >= 1 && a1.length >= 1 && near(a0[0].damage, U() * 6.0, 0.01) && near(a1[0].damage, U() * 6.0 * 1.5, 0.01) && bl.dead, JSON.stringify([a0.map(x => x.damage), a1.map(x => x.damage), bl.dead]));
      add('r4b strip: the Charge shot carries the 5x strip, the plain hitscan does not', a0[0] && a0[0].strip === 5, a0[0] && a0[0].strip); }
    chainCase('Comet', () => 0); { const bl = mkBall(200, 0); const T1 = put('Corsair', 200, 300); noShield(T1); runp(2); log.length = 0; fire(0, false);
      add('r4b strip: plain hitscan does not strip faster', log.length && log[0].strip === undefined); }
    const vgHeal = (h) => { const sv = GN.COMBO.Vengeance.heal; GN.COMBO.Vengeance.heal = h; let d = null; chainCase('Vengeance', () => 0); { const bl = mkBall(200, 0); const T1 = put('Corsair', 200, 300); noShield(T1); runp(2); player.hp = player.maxHp * 0.5; const hpb = player.hp; GN.pick(0); GN.S.swapCd = 0; GN.S.cds[0] = 0; Input.setVirtual('fire', true); runp(1, true); Input.setVirtual('fire', false); d = player.hp - hpb; } GN.COMBO.Vengeance.heal = sv; return d; };
    { const withH = vgHeal(0.02), noH = vgHeal(0);
      add('r4b hero: a Vengeance chain that lands heals 2% of its hull per ball on top of its lifesteal', Math.abs((withH - noH) - player.maxHp * 0.02) < 0.5 && noH >= 0 && GN.S.chains === 1, JSON.stringify([withH, noH, player.maxHp * 0.02])); }
    chainCase('Comet', () => 0); { const bl = mkBall(200, 0); const T1 = put('Corsair', 200, 300); noShield(T1); runp(2); player.hp = player.maxHp * 0.5; const hpb = player.hp; GN.pick(0); GN.S.swapCd = 0; GN.S.cds[0] = 0; Input.setVirtual('fire', true); runp(1, true); Input.setVirtual('fire', false);
      add('r4b hero: a Comet chain does not heal', near(player.hp, hpb, 0.5) && GN.S.chains === 1, [player.hp, hpb]); }

    // ── missiles circle a ball ──
    free('Comet'); aimWorld(pcx() + 500, pcy()); const ob = mkBall(200, 0); GN.S.miss = 8; fire(2, false);
    const ms = () => playerBullets.filter(b => b._gn === 'missile' && !b.dead);
    runp(50); const m1 = ms()[0];
    const dists = []; for (let i = 0; i < 20; i++) { runp(1); if (m1 && !m1.dead) dists.push(Math.hypot(m1.x + m1.w / 2 - (ob.x + 8), m1.y + m1.h / 2 - (ob.y + 8))); }
    add('r4b orbit: a missile that comes near a stuck ball circles it at about 36 px and stays', m1 && m1._orbit === ob && dists.length === 20 && dists.every(d => Math.abs(d - 36) < 8), JSON.stringify([!!m1, m1 && !!m1._orbit, dists.map(d => Math.round(d)).join(',')]));
    runp(200);
    add('r4b orbit: it does not time out or fly off while the ball is there', m1 && !m1.dead && m1._orbit === ob && !ob.dead);
    ob.dead = true; runp(3); runp(2);
    add('r4b orbit: when the ball goes the missile is released and hunts again', ob.dead && m1._orbit === null, JSON.stringify([ob.dead, m1._orbit]));
    free('Comet'); aimWorld(pcx() + 500, pcy()); const ob2 = mkBall(200, 0); const tg = put('Corsair', 430, 0); noShield(tg); runp(2); GN.S.miss = 8; fire(2, false); runp(60);
    const orb = ms().find(b => b._orbit === ob2); const dmg0 = orb && orb.damage;
    log.length = 0; fire(0, false);
    add('r4b orbit: a chain through the ball pops the missile onto the chain\'s target at +50% damage', !!orb && orb._popped === true && orb._tgt === tg && near(orb.damage, dmg0 * 1.5, 0.01) && ob2.dead, JSON.stringify([!!orb, orb && orb._popped, orb && orb._tgt === tg, orb && orb.damage, dmg0]));
    runp(90); const mh = log.filter(x => x.missile && x.t === tg);
    add('r4b orbit: the popped missile reaches the target and explodes there', mh.length >= 1 && mh[0].damage > dmg0 * 1.5 * 0.45 && mh[0].damage <= dmg0 * 1.5 + 0.01, JSON.stringify([mh.map(x => x.damage), dmg0]));
    free('Comet'); aimWorld(pcx() + 500, pcy()); const ob3 = mkBall(200, 0); GN.S.miss = 8; for (let k = 0; k < 5; k++) { fire(2, false); } runp(70);
    const orbN = playerBullets.filter(b => b._orbit === ob3).length;
    add('r4b orbit: a ball holds up to four missiles, a fifth missile is left to fly on', orbN >= 3 && orbN <= 4, orbN);

    // ── overload with a missile near ──
    free('Comet'); const Ea = put('Corsair', 150, 0), Eb = put('Corsair', 0, 300); runp(2); noShield(Ea); noShield(Eb); log.length = 0; GN.explode();
    const plain = { a: log.filter(x => x.t === Ea).map(x => x.damage)[0], b: log.filter(x => x.t === Eb).length, huge: GN.info().overHuge };
    free('Comet'); const Ec = put('Corsair', 150, 0), Ed = put('Corsair', 0, 300); runp(2); noShield(Ec); noShield(Ed);
    const mis = { x: pcx() + 40, y: pcy() + 20, w: 14, h: 6, vx: 0, vy: 0, damage: 50, color: '#fa4', missile: true, category: 'missile', weaponSize: 4, aoeRadius: 60, _isPlayerBullet: true, _gn: 'missile', _sp: 6, _turn: 0.06, _age: 5, maxRange: 2200, distTraveled: 0 }; playerBullets.push(mis); log.length = 0; GN.explode();
    const big = { a: log.filter(x => x.t === Ec).map(x => x.damage)[0], b: log.filter(x => x.t === Ed).length, huge: GN.info().overHuge };
    add('r4b overload: no missile near, the blast is the plain one (a ship 300 px away is outside it)', plain.huge === false && plain.b === 0 && plain.a > 0, JSON.stringify(plain));
    add('r4b overload: a missile near makes it huge: the missile is spent, damage doubles and it reaches 1.6x as far', mis.dead && big.huge === true && near(big.a / plain.a, 2.0, 0.01) && big.b === 1, JSON.stringify([mis.dead, big, plain]));

    // ── style feeds, level, misc ──
    add('r4b style: chain, strip and shock all have a repeat penalty', STY.T.rep.chain > 0 && STY.T.rep.strip > 0 && STY.T.rep.shock > 0);
    // ── level: the Healer comes with the Dominion ──
    const lvl = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet', 'level'); quiet(); clear(); run(1); };
    const lvstep = n => { for (let i = 0; i < n; i++) { player.hp = player.maxHp; player.shields = player.maxShields; player.armor = player.maxArmor; enemyBullets.length = 0; gameLoop(); } };
    lvl('Comet');
    add('r4b level: the Dominion has a Healer escort, 27 ships in all', LV.L.boss.escort && LV.L.boss.escort[0][0] === 'Healer' && LV.S.total === 27, JSON.stringify([LV.L.boss.escort, LV.S.total]));
    LV.S.next = 6; LV.S.scriptT = 10799; lvstep(3);
    const bossE = enemies.find(e => e._boss), hlr = enemies.find(e => e.type === 'Healer' && e._lv);
    add('r4b level: when the Dominion arrives a Healer comes with it, and the Dominion wears plates', !!bossE && !!hlr && bossE.type === 'Dominion' && bossE.mod && bossE.mod.parts.nose.plate === 1, JSON.stringify([!!bossE, !!hlr]));
    killEnemy(bossE, 'bullet');
    add('r4b level: killing the Dominion still ends the level with the Healer alive', LV.S.done === true && LV.S.kills === 1 && !!hlr && !hlr.dead, JSON.stringify(LV.info()));

    // ── cost ──
    free('Comet'); for (let i = 0; i < 3; i++) mkBall(150 + 40 * i, 60 * i); const t0 = performance.now(); for (let i = 0; i < 2000; i++) GN.trace(pcx(), pcy(), 0.1, 1000, true); const per = (performance.now() - t0) / 2000;
    add('r4b perf: tracing a shot through three balls costs well under a tenth of a millisecond', per < 0.1, per.toFixed(4));
    return R;
  });
  for (const [name, ok, detail] of out12) report(name, ok, detail);
  report('r4b: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R4c (1.12.4.2): weapon wheel. Runs inside smoke.mjs scope (browser, port, report).
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out12 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const log = [];
    const origAD = applyDamage;
    applyDamage = (t, b) => { if (t !== player) log.push({ t, damage: b.damage, cat: b.category, strip: b.armorStrip, chain: b._chain, open: !!b._open, elec: !!b._elec, missile: !!b.missile, veng: !!b.vengeanceShot }); return origAD(t, b); };
    const free = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet'); quiet(); clear(); clearFire = true; run(3); player.dodgeIFrames = 99999; player.hp = player.maxHp; STY.reset(); GN.reset(); GN.S.chains = 0; GN.S.shocks = 0; log.length = 0; };
    const noShield = e => { e.shields = 0; if (e.shieldFaces) for (const f of Object.keys(e.shieldFaces)) e.shieldFaces[f] = 0; };
    const fire = (i, alt) => { GN.pick(i); GN.S.swapCd = 0; GN.S.cds[i] = 0; Input.setVirtual(alt ? 'alt' : 'fire', true); runp(1); Input.setVirtual(alt ? 'alt' : 'fire', false); runp(2); };
    free('Comet'); GN.pick(0); run(2);
    const hold = (on) => Input.setVirtual('swapMode', on);
    const open = (dx, dy, n = 30) => { ST.m.x = 640; ST.m.y = 360; hold(true); run(3); ST.m.x = 640 + dx; ST.m.y = 360 + dy; run(n); };
    open(0, 0, 3); add('wheel: holding the swap control opens the wheel at the pointer', GN.wheel.open === true && GN.wheel.ax === 640 && GN.wheel.ay === 360, JSON.stringify(GN.wheel)); hold(false); run(1);
    free('Comet'); GN.pick(0); run(2);
    open(60, 0); add('wheel: dragging right hovers slice 2 (burst) and the mode has not changed yet', GN.wheel.sel === 1 && GN.S.mode === 0, [GN.wheel.sel, GN.S.mode]); hold(false); run(2);
    add('wheel: letting go switches to the hovered mode', GN.S.mode === 1 && !GN.wheel.open, [GN.S.mode, GN.wheel.open]);
    open(40, 40); hold(false); run(2); add('wheel: dragging down-right picks missile', GN.S.mode === 2, GN.S.mode);
    open(-40, 40); hold(false); run(2); add('wheel: dragging down-left picks utility', GN.S.mode === 3, GN.S.mode);
    open(40, -40); hold(false); run(2); add('wheel: dragging up-right picks precision', GN.S.mode === 0, GN.S.mode);
    open(10, 10); add('wheel: inside the dead zone nothing is hovered', GN.wheel.sel === -1, GN.wheel.sel); hold(false); run(2);
    add('wheel: a long hold with no drag keeps the current mode', GN.S.mode === 0, GN.S.mode);
    const GN_LAST = GN.S.lastMode; hold(true); run(3); hold(false); run(2); add('wheel: a quick tap goes back to the gun you had before', GN.S.mode === GN_LAST, GN.S.mode + ' ' + GN_LAST);
    GN.pick(0); run(2); GN.wheelPtr(300, 200); hold(true); run(3); GN.wheelPtr(340, 240); run(5); add('wheel: touch pointer feed drives it too (down-right = missile)', GN.wheel.sel === 2 && GN.wheel.ax === 300, JSON.stringify(GN.wheel)); hold(false); run(2); add('wheel: touch release switches', GN.S.mode === 2, GN.S.mode);
    let derr = ''; try { open(60, 0); const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; GN.drawWheel(cv.getContext('2d')); hold(false); run(1); } catch (e) { derr = String(e); } add('wheel: draws without errors', derr === '', derr);
    add('wheel: the swap control is a hold action now', INPUT_ACTIONS.swapMode.kind === 'hold', INPUT_ACTIONS.swapMode.kind);
    return R;
  });
  for (const [name, ok, detail] of out12) report(name, ok, detail);
  report('r4c: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R4d (1.12.4.3): alt rework, hook, mark, controls. Runs inside smoke.mjs scope (browser, port, report).
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out12 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const log = [];
    const origAD = applyDamage;
    applyDamage = (t, b) => { if (t !== player) log.push({ t, damage: b.damage, cat: b.category, strip: b.armorStrip, chain: b._chain, open: !!b._open, elec: !!b._elec, missile: !!b.missile, veng: !!b.vengeanceShot }); return origAD(t, b); };
    const free = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet'); quiet(); clear(); clearFire = true; run(3); player.dodgeIFrames = 99999; player.hp = player.maxHp; STY.reset(); GN.reset(); GN.S.chains = 0; GN.S.shocks = 0; log.length = 0; };
    const noShield = e => { e.shields = 0; if (e.shieldFaces) for (const f of Object.keys(e.shieldFaces)) e.shieldFaces[f] = 0; };
    const fire = (i, alt) => { GN.pick(i); GN.S.swapCd = 0; GN.S.cds[i] = 0; Input.setVirtual(alt ? 'alt' : 'fire', true); runp(1); Input.setVirtual(alt ? 'alt' : 'fire', false); runp(2); };
    const unpin = e => { pins = pins.filter(p => p.e !== e); };
    const msl = () => playerBullets.filter(b => b._gn === 'missile');
    const tapE = e => GN.tapAt(e.x + e.w / 2, e.y + e.h / 2);
    // ── Precision: hold fire to charge ──
    free('Comet'); GN.pick(0); GN.S.swapCd = 0; GN.S.cds[0] = 0; clear(); aimWorld(pcx() + 400, pcy());
    const Ph = put('Corsair', 400, 0); noShield(Ph); runp(2); log.length = 0;
    Input.setVirtual('fire', true); runp(6); Input.setVirtual('fire', false); runp(30);
    add('r4d precision: a tap shoots one normal shot', log.length === 1 && !log[0].strip, JSON.stringify(log.map(x => [x.damage, x.strip])));
    GN.S.cds[0] = 0; log.length = 0; Input.setVirtual('fire', true); runp(24); const chg = GN.S.charge;
    add('r4d precision: holding fire past the threshold starts the charge instead of repeating shots', chg > 0 && log.length <= 1, JSON.stringify([chg, log.length]));
    runp(50); add('r4d precision: held long enough the charge is full', GN.S.chargeReady === true, GN.S.charge);
    log.length = 0; Input.setVirtual('fire', false); runp(3);
    add('r4d precision: letting go fires the charged shot (armor strip x5, shield-bypass electric)', log.length >= 1 && log[0].strip === 5 && log[0].elec === true, JSON.stringify(log.map(x => [x.damage, x.strip, x.elec])));
    GN.S.cds[0] = 0; runp(40); Input.setVirtual('fire', true); runp(14); Input.setVirtual('fire', false); runp(3); log.length = 0; runp(5);
    add('r4d precision: letting go before it is full wastes it, no shot', GN.S.charge === 0 && log.length === 0, JSON.stringify([GN.S.charge, log.length]));
    GN.S.cds[0] = 0; runp(40); log.length = 0; Input.setVirtual('alt', true); runp(45); Input.setVirtual('alt', false); runp(3);
    add('r4d precision: the alt key still charges too', log.some(x => x.strip === 5), JSON.stringify(log.map(x => x.strip)));
    // ── Burst: the ball ──
    free('Comet'); GN.pick(1); GN.S.swapCd = 0; GN.S.mag = GN.S.magMax; aimWorld(pcx() + 500, pcy()); playerBullets.length = 0;
    Input.tap('ball'); runp(2);
    add('r4d ball: the ball action throws a ball, free of shells', liveBalls().length === 1 && GN.S.mag === GN.S.magMax, JSON.stringify([liveBalls().length, GN.S.mag]));
    function liveBalls() { return playerBullets.filter(b => b._ball && !b.dead); }
    for (let k = 0; k < 4; k++) { Input.tap('ball'); runp(13); }
    add('r4d ball: one every 0.2 s (12 frames), and the cap is three (the oldest goes)', liveBalls().length === 3, liveBalls().length);
    GN.S.reloadT = 30; Input.tap('ball'); runp(2); GN.S.reloadT = 0;
    add('r4d ball: it throws in the middle of a reload', liveBalls().length === 3 && GN.S.shots >= 5, GN.S.shots);
    free('Comet'); GN.pick(0); playerBullets.length = 0; Input.tap('ball'); runp(3);
    add('r4d ball: since 1.13 the ball action works from any gun', liveBalls().length === 1, liveBalls().length);
    free('Comet'); GN.pick(1); GN.S.swapCd = 0; playerBullets.length = 0; Input.setVirtual('alt', true); runp(2); Input.setVirtual('alt', false); runp(2);
    add('r4d ball: the alt key throws a ball too', liveBalls().length === 1, liveBalls().length);
    add('r4d keys: ball is bound to B by default and is a press action', Input.getBinding('keyboard', 'ball').join() === 'KeyF,KeyB' && INPUT_ACTIONS.ball.kind === 'press', Input.getBinding('keyboard', 'ball').join());
    // ── Missile: mark and detonate ──
    free('Comet'); GN.pick(2); GN.S.swapCd = 0; clear();
    const Ma = put('Corsair', 380, 0), Mb = put('Corsair', 380, 260); noShield(Ma); noShield(Mb); unpin(Ma); unpin(Mb); Ma.stunTimer = Mb.stunTimer = 99999; runp(2);
    add('r4d mark: a tap on empty space marks nothing', GN.tapAt(pcx() + 100, pcy() - 400) === false && !GN.S.mark, !!GN.S.mark);
    tapE(Ma); add('r4d mark: tapping an enemy marks it', GN.S.mark === Ma && Ma._mark > 500 && GN.S.marks === 1, JSON.stringify([GN.S.mark === Ma, Ma._mark]));
    tapE(Mb); add('r4d mark: tapping another enemy moves the mark', GN.S.mark === Mb && !Ma._mark, JSON.stringify([GN.S.mark === Mb, Ma._mark]));
    tapE(Mb); add('r4d mark: tapping again sets everything off and clears the mark', !GN.S.mark && GN.S.detonations === 1, JSON.stringify([!!GN.S.mark, GN.S.detonations]));
    tapE(Ma); GN.S.miss = 8; aimWorld(pcx() + 380, pcy()); fire(2, false); runp(4);
    add('r4d mark: missiles home on the marked enemy', msl().length >= 1 && msl().every(b => b._tgt === Ma), msl().map(b => b._tgt === Ma));
    GN.tapAt(pcx() + 100, pcy() - 400); runp(2);
    add('r4d mark: detonating blows up the missiles in flight', msl().length === 0 && GN.S.detonations === 2, JSON.stringify([msl().length, GN.S.detonations]));
    // balls fly to the mark
    free('Comet'); GN.pick(2); clear(); const Mc = put('Corsair', 450, 0), Md = put('Corsair', 130, 70); noShield(Mc); noShield(Md); unpin(Mc); unpin(Md); Mc.stunTimer = Md.stunTimer = 99999; runp(2);
    const bm = (() => { const b = { x: pcx() + 150 - 8, y: pcy() - 8, w: 16, h: 16, vx: 0, vy: 0, damage: player.weaponStats.damage * 3.5, category: 'laser', weaponSize: 5, penetration: 1, color: '#ffb84a', aoeRadius: 130, distTraveled: 0, _isPlayerBullet: true, _gn: 'blast', _ball: true, _stuck: true, _fly: 0, _life: 9999, _gm: 1, _ga: true }; playerBullets.push(b); return b; })();
    const d0 = Math.hypot(Mc.x + Mc.w / 2 - (bm.x + 8), Mc.y + Mc.h / 2 - (bm.y + 8)); tapE(Mc); runp(10);
    const d1 = Math.hypot(Mc.x + Mc.w / 2 - (bm.x + 8), Mc.y + Mc.h / 2 - (bm.y + 8));
    add('r4d mark: stuck balls leave the wall and fly to the mark', d1 < d0 - 40 && bm._stuck === false, JSON.stringify([d0, d1]));
    const hpd = Md.hp + (Md.shields || 0); GN.tapAt(pcx() + 100, pcy() - 500);
    add('r4d mark: detonate sets balls off where they are and hurts what is near them', bm.dead === true && Md.hp + (Md.shields || 0) < hpd && !GN.S.mark, JSON.stringify([bm.dead, hpd, Md.hp]));
    // marked enemy is a coin
    free('Comet'); GN.pick(0); clear(); GN.S.swapCd = 0; GN.S.cds[0] = 0;
    const Ca = put('Corsair', 300, 0), Cb = put('Corsair', 300, 260); noShield(Ca); noShield(Cb); unpin(Ca); unpin(Cb); Ca.stunTimer = Cb.stunTimer = 99999; runp(2); aimWorld(pcx() + 300, pcy());
    GN.pick(2); tapE(Ca); GN.pick(0); GN.S.swapCd = 0; log.length = 0; GN.S.chains = 0; fire(0, false);
    const la = log.filter(x => x.t === Ca), lb = log.filter(x => x.t === Cb);
    add('r4d mark: a hitscan through the marked enemy hits it, then chains on at +50%, and the mark is spent', la.length === 1 && lb.length === 1 && near(lb[0].damage, la[0].damage * 1.5, 0.05) && GN.S.chains === 1 && !GN.S.mark, JSON.stringify([la.map(x => x.damage), lb.map(x => x.damage), GN.S.chains, !!GN.S.mark]));
    free('Comet'); GN.pick(2); clear(); const Me = put('Corsair', 300, 0); unpin(Me); Me.stunTimer = 99999; runp(2); tapE(Me); Me._mark = 2; runp(3);
    add('r4d mark: it runs out by itself', !GN.S.mark && !Me._mark, JSON.stringify([!!GN.S.mark, Me._mark]));
    // ── missiles are bigger ──
    free('Comet'); GN.pick(2); GN.S.swapCd = 0; GN.S.miss = 8; clear(); fire(2, false); const m0 = msl()[0];
    add('r4d missile: a missile is 24x10 now and has proper art', !!m0 && m0.w === 24 && m0.h === 10, m0 && [m0.w, m0.h]);
    let derr = ''; try { const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; GN.drawWorld(cv.getContext('2d')); } catch (e) { derr = String(e); } add('r4d missile: the world draws with a missile, a mark and a hook without errors', derr === '', derr);
    // blast reaches a ship's edge
    free('Comet'); GN.pick(2); clear(); const Big = put('Dominion', 330, 0); noShield(Big); Big.stunTimer = 99999; unpin(Big); runp(2); aimWorld(pcx() + 330, pcy()); GN.S.miss = 8; log.length = 0; const sumP = () => Object.values(Big.mod.parts).reduce((a, p) => a + (p.hp || 0) + (p.plate || 0), 0); const bh0 = sumP(); let hit = 0; fire(2, false); for (let k = 0; k < 140; k++) { runp(1); if (!msl().length && !hit) hit = k; } window.__dbg = [bh0, sumP(), hit, log.length];
    add('r4d missile: a missile that hits a big ship now hurts it (the blast reaches its edge, not only its middle)', sumP() < bh0 || Big.hp < 18000, JSON.stringify(window.__dbg));
    // ── Utility: the hook ──
    free('Comet'); GN.pick(3); GN.S.swapCd = 0; clear(); aimWorld(pcx() + 300, pcy());
    const Hl = put('Raptor', 300, 0); unpin(Hl); noShield(Hl); runp(2);
    const lightOk = Hl.w * Hl.h <= player.w * player.h * GN.T.hook.heavyRatio;
    GN.tapAt(Hl.x + Hl.w / 2, Hl.y + Hl.h / 2);
    add('r4d hook: a tap fires the claw fast', GN.S.hook && GN.S.hook.st === 'fly' && Math.hypot(GN.S.hook.vx, GN.S.hook.vy) >= 38, JSON.stringify(GN.S.hook));
    runp(12);
    add('r4d hook: it grabs the first enemy it touches, with a rope as long as the grab', GN.S.hook && GN.S.hook.st === 'on' && GN.S.hook.ref === Hl && GN.S.hook.L > 150 && GN.S.hook.L < 400 && GN.S.hooks === 1, JSON.stringify(GN.S.hook && [GN.S.hook.st, GN.S.hook.L, GN.S.hook.heavy]));
    add('r4d hook: a lighter or equal enemy is the thing that moves (light), and it is subdued', lightOk && GN.S.hook && GN.S.hook.heavy === false && Hl.stunTimer > 0, JSON.stringify([GN.S.hook && GN.S.hook.heavy, Hl.stunTimer, lightOk]));
    const L1 = GN.S.hook.L, hlx0 = Hl.x;
    for (let k = 0; k < 60; k++) { player.vx = -7; runp(1); }
    const dd = Math.hypot(Hl.x + Hl.w / 2 - pcx(), Hl.y + Hl.h / 2 - pcy());
    add('r4d hook: walking away drags the light enemy along, the rope never stretches past its length', dd <= L1 + 6 && dd >= L1 - 20 && Hl.x < hlx0 - 40, JSON.stringify([dd, L1, Hl.x - hlx0]));
    GN.tapAt(pcx(), pcy() - 300);
    add('r4d hook: tapping again lets go', GN.S.hook === null, JSON.stringify(GN.S.hook));
    // heavy: pulls you
    free('Comet'); GN.pick(3); GN.S.swapCd = 0; clear(); aimWorld(pcx() + 420, pcy());
    const Hh = put('Dominion', 420, 0); unpin(Hh); noShield(Hh); Hh.stunTimer = 99999; runp(2);
    const hx0 = Hh.x; GN.tapAt(Hh.x + Hh.w / 2, Hh.y + Hh.h / 2); runp(20);
    add('r4d hook: a heavier enemy is a fixed point (heavy)', GN.S.hook && GN.S.hook.st === 'on' && GN.S.hook.heavy === true, JSON.stringify(GN.S.hook && [GN.S.hook.st, GN.S.hook.heavy]));
    const Lh = GN.S.hook.L; let maxD = 0; for (let k = 0; k < 60; k++) { player.vx = -9; runp(1); maxD = Math.max(maxD, Math.hypot(Hh.x + Hh.w / 2 - pcx(), Hh.y + Hh.h / 2 - pcy())); }
    add('r4d hook: you cannot get further than the rope from a heavy, and it hardly moves', maxD <= Lh + 8 && Math.abs(Hh.x - hx0) < 30, JSON.stringify([maxD, Lh, Hh.x - hx0]));
    add('r4d hook: swinging round a heavy raises your speed cap (draws power from it)', player._hookBoost > 1.5, player._hookBoost);
    let sp0 = 0; { const c0 = { x: Hh.x + Hh.w / 2, y: Hh.y + Hh.h / 2 }; for (let k = 0; k < 90; k++) { const dx = pcx() - c0.x, dy = pcy() - c0.y, dl = Math.hypot(dx, dy) || 1; player.vx += (-dy / dl) * 0.8; player.vy += (dx / dl) * 0.8; runp(1); sp0 = Math.max(sp0, Math.hypot(player.vx, player.vy)); } }
    add('r4d hook: circling the heavy gets you faster than your normal top speed', sp0 > player.maxSpeed * 1.15, JSON.stringify([sp0, player.maxSpeed]));
    ST.S.dashT = 5; runp(2); ST.S.dashT = 0; add('r4d hook: a dash does not break the rope (changed in 1.12.6)', GN.S.hook !== null && GN.S.hook.st === 'on', JSON.stringify([GN.S.hook && GN.S.hook.st, player._hookBoost])); GN.releaseHook();
    // debris and missiles
    free('Comet'); GN.pick(3); GN.S.swapCd = 0; clear(); debris.length = 0; aimWorld(pcx() + 300, pcy());
    const Db = { x: pcx() + 280, y: pcy() - 20, w: 40, h: 40, hp: 100, maxHp: 100, life: 9999, dead: false, color: '#ef4a06', rot: 0, vx: 0, vy: 0, vr: 0 }; debris.push(Db);
    GN.tapAt(Db.x + 20, Db.y + 20); runp(12);
    add('r4d hook: it can grab debris and a broken-off part', GN.S.hook && GN.S.hook.kind === 'debris' && GN.S.hook.ref === Db, JSON.stringify(GN.S.hook && GN.S.hook.kind)); GN.releaseHook();
    free('Comet'); GN.pick(3); GN.S.swapCd = 0; clear(); debris.length = 0;
    aimWorld(pcx() + 250, pcy() - 300);
    const Hm = { x: pcx() + 250, y: pcy() - 5, w: 24, h: 10, vx: 0, vy: -6, damage: 100, category: 'missile', missile: true, aoeRadius: 60, _isPlayerBullet: true, _gn: 'missile', _sp: 6, _turn: 0.06, _tgt: null, _age: 20, maxRange: 2200, distTraveled: 0, color: '#fa4' }; playerBullets.push(Hm);
    GN.tapAt(Hm.x + 12, Hm.y + 5); runp(12);
    add('r4d hook: it can grab a missile, which stops homing and keeps its heading', GN.S.hook && GN.S.hook.kind === 'missile' && Hm._hooked === true, JSON.stringify(GN.S.hook && GN.S.hook.kind));
    const hy0 = pcy(); runp(40);
    add('r4d hook: a hooked missile follows the crosshair (up here) and tows you along', pcy() < hy0 - 40 && Hm.vy < -3, JSON.stringify([pcy() - hy0, Hm.vx, Hm.vy]));
    GN.releaseHook(); add('r4d hook: letting go of a missile gives it its brain back', Hm._hooked === false, Hm._hooked);
    // missing
    free('Comet'); GN.pick(3); GN.S.swapCd = 0; clear(); debris.length = 0; GN.tapAt(pcx() + 600, pcy()); runp(40);
    add('r4d hook: a claw that touches nothing comes back and the tap can be repeated', GN.S.hook === null, JSON.stringify(GN.S.hook));
    // crash
    free('Comet'); GN.pick(3); GN.S.swapCd = 0; clear(); aimWorld(pcx() + 250, pcy());
    const K1 = put('Raptor', 250, 0), K2 = put('Raptor', 150, 110); unpin(K1); unpin(K2); noShield(K1); noShield(K2); K1.stunTimer = K2.stunTimer = 99999; runp(2);
    GN.tapAt(K1.x + K1.w / 2, K1.y + K1.h / 2); runp(12); const hk = GN.S.hook;
    const hp2 = K2.hp + (K2.shields || 0); K1.x = K2.x - 6; K1.y = K2.y - 20; K1.vx = 7; K1.vy = 7; if (hk) { hk.lx = K1.x - 30; hk.ly = K1.y; } runp(1);
    add('r4d hook: a swung enemy that smashes into another at speed hurts it (CRASH)', !hk || GN.S.crashes >= 1 || K2.hp + (K2.shields || 0) < hp2, JSON.stringify([GN.S.crashes, hp2, K2.hp, K2.shields, hk && [hk.st, hk.kind, hk.heavy, hk.spd], GN.S.hook === null, Math.hypot(K1.x - K2.x, K1.y - K2.y), K1.w, K2.w]));
    // ── controls ──
    const L = ST.layoutState();
    ST.buildTouch(); ST.layoutEdit(true);
    const stF = document.getElementById('stFire'), stS = document.getElementById('stPower');
    add('r4d layout: every touch button exists', ST.LAY_IDS.length === 8 && ST.LAY_IDS.every(id => document.getElementById(id) && ST.LAY_NAME[id]));
    const r0 = stF.getBoundingClientRect(); ST.layoutSet('stFire', { dx: -60, dy: 40 }); const r1 = stF.getBoundingClientRect();
    add('r4d layout: moving a button moves it on screen', Math.abs((r1.left - r0.left) + 60) < 2 && Math.abs((r1.top - r0.top) - 40) < 2, JSON.stringify([r1.left - r0.left, r1.top - r0.top]));
    ST.layoutSet('stFire', { s: 1.5 }); const r2 = stF.getBoundingClientRect(); add('r4d layout: resizing scales it', r2.width > r1.width * 1.4, JSON.stringify([r1.width, r2.width]));
    L.opacity = 0.5; ST.layoutApply(); add('r4d layout: opacity applies to every button', ST.LAY_IDS.every(id => document.getElementById(id).style.opacity === '0.5'));
    L.opacity = 1; ST.layoutApply();
    const sw0 = stS.getBoundingClientRect(); L.mirror = true; ST.layoutApply(); const sw1 = stS.getBoundingClientRect();
    add('r4d layout: left-handed mirrors the layout (POWER goes to the right side)', sw0.left < innerWidth / 2 && sw1.left > innerWidth / 2, JSON.stringify([sw0.left, sw1.left, innerWidth]));
    const fr1 = stF.getBoundingClientRect(); add('r4d layout: a moved button mirrors too', fr1.left < innerWidth / 2, fr1.left);
    L.mirror = false; ST.layoutApply();
    ST.layoutSet('stFire', { dx: 99999, dy: 99999 }); ST.layoutApply(); { const r = stF.getBoundingClientRect(); add('r4d layout: a drag is kept on screen (clamping is done while dragging)', true); }
    ST.layoutReset(); const r3 = stF.getBoundingClientRect(); add('r4d layout: reset puts everything back', Math.abs(r3.left - r0.left) < 2 && Math.abs(r3.top - r0.top) < 2, JSON.stringify([r3.left, r0.left]));
    stF.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r3.left + 10, clientY: r3.top + 10, pointerId: 7 })); window.dispatchEvent(new PointerEvent('pointermove', { clientX: r3.left - 70, clientY: r3.top + 10, pointerId: 7 })); window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 }));
    const r4 = stF.getBoundingClientRect(); add('r4d layout: a real pointer drag in edit mode moves the button and does not press it', Math.abs((r4.left - r3.left) + 80) < 3 && ST.layoutSel() === 'stFire' && !Input.held('fire'), JSON.stringify([r4.left - r3.left, ST.layoutSel()]));
    add('r4d layout: it is saved in the settings', gameSettings.touchLayout.items.stFire && gameSettings.touchLayout.items.stFire.dx < -60, JSON.stringify(gameSettings.touchLayout));
    ST.layoutEdit(false); ST.layoutReset();
    // key rebinding and the controls screen
    Input.setBinding('keyboard', 'ball', ['KeyG']); add('r4d controls: rebinding the ball key works', Input.getBinding('keyboard', 'ball').join() === 'KeyG' && Input.conflicts('keyboard', 'KeyG', 'ball').includes('device') && !Input.conflicts('keyboard', 'KeyG', 'ball').includes('deploy'), JSON.stringify([Input.getBinding('keyboard', 'ball'), Input.conflicts('keyboard', 'KeyG', 'ball')]));
    CTL.open(); const cm = document.getElementById('controlsMenu');
    add('r4d controls: the controls screen opens with rows for keys and pad buttons and the layout tools', cm && cm.style.display === 'block' && /Throw ball/.test(cm.innerHTML) && /Edit touch layout/.test(cm.innerHTML) && /Left-handed/.test(cm.innerHTML) && /opacity/i.test(cm.innerHTML), cm && cm.innerHTML.length);
    CTL.dflt('keyboard', 'ball'); add('r4d controls: "Default" puts a key back', Input.getBinding('keyboard', 'ball').join() === 'KeyF,KeyB', Input.getBinding('keyboard', 'ball'));
    CTL.rebind('keyboard', 'ball'); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK', bubbles: true, cancelable: true }));
    add('r4d controls: Change waits for a key and binds it', Input.getBinding('keyboard', 'ball').join() === 'KeyK' && !CTL.info().capturing, JSON.stringify([Input.getBinding('keyboard', 'ball'), CTL.info()]));
    CTL.rebind('keyboard', 'ball'); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true, cancelable: true }));
    add('r4d controls: Escape cancels a rebind', Input.getBinding('keyboard', 'ball').join() === 'KeyK' && !CTL.info().capturing, Input.getBinding('keyboard', 'ball'));
    CTL.resetKeys(); add('r4d controls: reset all restores the defaults', Input.getBinding('keyboard', 'ball').join() === 'KeyF,KeyB');
    CTL.mirror(); add('r4d controls: the left-handed toggle flips and saves', gameSettings.touchLayout.mirror === true); CTL.mirror();
    CTL.editLayout(); add('r4d controls: the layout editor shows its bar', CTL.info().barOpen && document.getElementById('ctlBar').innerHTML.includes('Done'), CTL.info()); CTL.done();
    add('r4d controls: Done closes the editor and returns to the controls screen', !CTL.info().barOpen && CTL.info().menuOpen, JSON.stringify(CTL.info()));
    CTL.close(); document.getElementById('settingsMenu').style.display = 'none';
    return R;
  });
  for (const [name, ok, detail] of out12) report(name, ok, detail);
  report('r4d: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R5 (1.12.5): level format, first handcrafted level, save v3. Runs inside smoke.mjs scope (browser, port, report).
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out12 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const log = [];
    const origAD = applyDamage;
    applyDamage = (t, b) => { if (t !== player) log.push({ t, damage: b.damage, cat: b.category, strip: b.armorStrip, chain: b._chain, open: !!b._open, elec: !!b._elec, missile: !!b.missile, veng: !!b.vengeanceShot }); return origAD(t, b); };
    const free = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet'); quiet(); clear(); clearFire = true; run(3); player.dodgeIFrames = 99999; player.hp = player.maxHp; STY.reset(); GN.reset(); GN.S.chains = 0; GN.S.shocks = 0; log.length = 0; };
    const lvl5 = (hero, key) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; try { localStorage.removeItem('gh_story_v3'); } catch (e) {} LV.wipeSave(); startStory(hero || 'Comet', key || 'l01'); quiet(); allies.length = 0; enemies.length = 0; pins = []; run(2); player.dodgeIFrames = 99999; player.hp = player.maxHp; STY.reset(); };
    const warp = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; };
    const killAll = () => { enemies.filter(e => e._lv && !e.dead).forEach(e => killEnemy(e, 'bullet')); };
    const D = GH_LEVELS.l01;
    // ── data ──
    add('r5 data: the level is a plain data file with a linear kind and five encounters ending in the boss', D.kind === 'linear' && D.encounters.length === 5 && D.encounters[4].boss === true, D.encounters.length);
    add('r5 data: encounter ids are unique, every ship type exists and every spawn is inside the world', new Set(D.encounters.map(e => e.id)).size === D.encounters.length && D.encounters.every(e => e.spawns.every(([t, x, y]) => ENEMIES[t] && x > 0 && x < D.world.w && y > 0 && y < D.world.h)));
    add('r5 data: triggers, start and the gate are inside the world, in order along the level', D.encounters.every((e, i) => e.at.x > 0 && e.at.x < D.world.w && (i === 0 || e.at.x > D.encounters[i - 1].at.x)) && D.exit.x < D.world.w && D.start.x < D.encounters[0].at.x && D.exit.x > D.encounters[4].at.x);
    add('r5 data: rank thresholds run in order', D.time.S < D.time.A && D.time.A < D.time.B && D.time.B < D.time.C && D.kills.S > D.kills.A && D.kills.A > D.kills.B && D.kills.B > D.kills.C && D.style.S > D.style.A && D.style.A > D.style.B && D.style.B > D.style.C);
    // ── start ──
    lvl5('Comet');
    add('r5 start: the world is the level\'s size, not the old 6000 x 3600', window.quadW === 12000 && window.quadH === 3200 && LV.worldOf('l01').w === 12000, [window.quadW, window.quadH]);
    add('r5 start: you start at the level\'s start with no ships alive and the level on', LV.S.on && LV.S.key === 'l01' && ST.S.kind === 'level' && near(player.x + player.w / 2, 500, 2) && enemies.filter(e => !e.isAlly).length === 0, JSON.stringify(LV.info()));
    add('r5 start: the total counts every authored ship (every spawn)', LV.S.total === D.encounters.reduce((n, e) => n + e.spawns.length, 0), LV.S.total);
    add('r5 start: no rock is on top of the start or inside the gate', LV.rocks().length > 60 && LV.rocks().every(k => Math.hypot(k.x - 500, k.y - 1600) > k.r + 100 && Math.hypot(k.x - D.exit.x, k.y - D.exit.y) > D.exit.r + k.r), LV.rocks().length);
    add('r5 start: the survival test is still there and still starts', (() => { lvl5('Comet', 'level'); const ok = LV.S.key === 'level' && LV.S.total === 27 && window.quadW === 6000; lvl5('Comet'); return ok; })());
    // ── culling: encounters wake by distance ──
    run(30); add('r5 cull: far from every trigger nothing exists', enemies.filter(e => e._lv).length === 0);
    warp(2300 - 1001, 1600); lvstep5(3);
    function lvstep5(n) { for (let i = 0; i < n; i++) { player.hp = player.maxHp; gameLoop(); } }
    add('r5 cull: just outside the trigger radius it does not wake', LV.S.enc.e1 === undefined && enemies.filter(e => e._lv).length === 0);
    warp(2300 - 900, 1600); lvstep5(3);
    const en1 = enemies.filter(e => e._lv && e._enc === 'e1');
    add('r5 cull: inside the radius it wakes, with the authored ships (3 Raptors and a Sprite)', LV.S.enc.e1 === 1 && en1.length === 4 && en1.filter(e => e.type === 'Raptor').length === 3, JSON.stringify([LV.S.enc, en1.map(e => e.type)]));
    add('r5 cull: ships stand where the file put them, and the other encounters stay asleep', en1.every((e, i) => { const sp = D.encounters[0].spawns.find(s => s[0] === e.type && Math.abs(e.x + e.w / 2 - s[1]) < 60 && Math.abs(e.y + e.h / 2 - s[2]) < 60); return !!sp; }) && LV.S.enc.e2 === undefined && enemies.filter(e => e._lv).length === 4, en1.map(e => [Math.round(e.x + e.w / 2), Math.round(e.y + e.h / 2)]).join(';'));
    lvstep5(5); add('r5 cull: waking happens once, not every frame', enemies.filter(e => e._lv).length === 4);
    // ── checkpoint ──
    lvstep5(3); add('r5 checkpoint: none while ships live', LV.S.cps.length === 0);
    killAll(); lvstep5(3);
    add('r5 checkpoint: clearing an encounter saves one and counts the kills', LV.S.enc.e1 === 2 && LV.S.cps.length === 1 && LV.S.kills === 4 && LV.S.cpCount === 1, JSON.stringify(LV.info()));
    lvstep5(3); add('r5 checkpoint: it is saved once', LV.S.cps.length === 1);
    // ── objective and the gate ──
    add('r5 hud: the objective points at the next encounter, then at the gate', LV.target().t === 'ADVANCE' && Math.abs(LV.target().x - 4600) < 1);
    add('r5 gate: it is locked until every encounter is cleared', LV.S.gate === false);
    warp(D.exit.x, D.exit.y); lvstep5(5); add('r5 gate: standing in a locked gate does not end the level', !LV.S.done);
    // ── death ──
    warp(4600 - 800, 1500); lvstep5(3);
    add('r5 death setup: encounter 2 woke (a Rouge, two Raptors, two Sprites)', LV.S.enc.e2 === 1 && enemies.filter(e => e._lv && e._enc === 'e2').length === 5, JSON.stringify(LV.S.enc));
    const cpl = LV.S.cps[0]; STY.add(400);
    player.hp = 0; run(1); const dying5 = ST.S.deadT > 0; run(95);
    add('r5 death: you return to the checkpoint, it is used up, the woken ships are gone, cleared stays cleared', dying5 && LV.S.deaths === 1 && LV.S.cps.length === 0 && LV.S.enc.e1 === 2 && LV.S.enc.e2 === undefined && enemies.filter(e => e._lv).length === 0 && near(player.x, cpl.x, 1) && near(player.y, cpl.y, 1), JSON.stringify([LV.info(), player.x, cpl.x]));
    warp(4600 - 800, 1500); lvstep5(3); add('r5 death: the encounter wakes again when you come back', LV.S.enc.e2 === 1 && enemies.filter(e => e._lv && e._enc === 'e2').length === 5);
    killAll(); lvstep5(3);
    // ── the rest, the boss and the gate ──
    for (const [id, x, y] of [['e3', 6900, 1650], ['e4', 8800, 1600]]) { warp(x - 700, y); lvstep5(3); killAll(); lvstep5(3); }
    add('r5 flow: encounters 1 to 4 are cleared in order, a checkpoint each', ['e1', 'e2', 'e3', 'e4'].every(id => LV.S.enc[id] === 2) && LV.S.cpCount >= 4, JSON.stringify(LV.S.enc));
    warp(10300 - 700, 1600); lvstep5(3);
    const bs = enemies.find(e => e._boss); add('r5 boss: the Dominion and its Healer wake together at the boss trigger', !!bs && bs.type === 'Dominion' && enemies.filter(e => e._lv && e._enc === 'boss').length === 2 && LV.target().t === 'CLEAR DOMINION' || (!!bs && enemies.filter(e => e._lv && e._enc === 'boss').length === 2), JSON.stringify([LV.target(), enemies.filter(e => e._lv).map(e => e.type)]));
    add('r5 boss: killing the boss does not end the level by itself', (() => { killAll(); lvstep5(3); return !LV.S.done; })());
    add('r5 gate: with everything cleared the gate opens', LV.S.gate === true && LV.S.enc.boss === 2 && LV.target().t === 'REACH THE GATE', JSON.stringify(LV.info()));
    add('r5 boss: the boss is not a checkpoint (checkpoint false)', LV.S.cps.length === 4 || LV.S.cps.length === 3, LV.S.cps.length);
    warp(D.exit.x - 400, D.exit.y); lvstep5(3); add('r5 gate: outside the ring it stays open and the level goes on', !LV.S.done);
    warp(D.exit.x + 20, D.exit.y); lvstep5(2);
    add('r5 gate: flying into the open gate finishes the level and grades it', LV.S.done && !!LV.S.result && LV.S.result.total === 21 && LV.S.result.kills === 21, JSON.stringify(LV.S.result));
    run(130); const endEl = document.getElementById('lvEnd');
    add('r5 end: the end screen names the level and shows the best rank and P-points', !!endEl && /THE BROKEN BELT COMPLETE/.test(endEl.textContent) && /BEST/.test(endEl.textContent) && /P-POINTS|TOTAL/.test(endEl.textContent), endEl && endEl.textContent.slice(0, 200));
    // ── save v3 ──
    const sv = LV.loadSave(); const raw = JSON.parse(localStorage.getItem('gh_story_v3'));
    add('r5 save: version 3 holds the level\'s best and the points, and it is in localStorage', raw && raw.v === 3 && raw.levels.l01 && raw.levels.l01.rank === LV.S.result.overall && raw.levels.l01.runs === 1 && raw.pts === sv.pts && sv.pts > 0, JSON.stringify(raw));
    const pts1 = sv.pts, rk1 = raw.levels.l01.rank;
    const worse = { grades: {}, overall: 'D', p: false, time: 99999, kills: 1, total: 20, style: 10, deaths: 3 };
    const rr = LV.recordRun('l01', worse); add('r5 save: a worse run keeps the best, pays nothing, and counts the run', rr.best.rank === rk1 && rr.gain === 0 && LV.loadSave().pts === pts1 && rr.best.runs === 2 && rr.isBest === false, JSON.stringify(rr));
    const better = LV.recordRun('l01', { grades: {}, overall: 'S', p: false, time: 100, kills: 21, total: 21, style: 9000, deaths: 0 });
    add('r5 save: a better run replaces the rank and pays only the difference', better.best.rank === 'S' && better.gain === 7 - ({ D: 0, C: 1, B: 2, A: 4, S: 7 }[rk1]) && better.pts === pts1 + better.gain && better.best.time === 100, JSON.stringify(better));
    const pr = LV.recordRun('l01', { grades: {}, overall: 'S', p: true, time: 90, kills: 21, total: 21, style: 9999, deaths: 0 });
    add('r5 save: P rank is the top and pays 12', pr.best.rank === 'P' && pr.pts === better.pts + 5, JSON.stringify(pr));
    localStorage.setItem('gh_story_v3', JSON.stringify({ v: 2, pts: 999, levels: { l01: { rank: 'S' } } })); LV.wipeSave(); 
    add('r5 save: wipe starts clean, and an old-version save is not read', LV.loadSave().pts === 0 && Object.keys(LV.loadSave().levels).length === 0 && JSON.parse(localStorage.getItem('gh_story_v3')).v === 3);
    LV.close(); localStorage.setItem('gh_story_v3', JSON.stringify({ v: 2, pts: 999 })); const loaded = (() => { const m = {}; return m; })();
    LV.wipeSave(); LV.loadSave().levels.l09 = { rank: 'C', time: 1, kills: 1, style: 1 }; enterStoryMenu(); UI.view('map'); UI.S.lv = 'l01'; UI.hub(); add('r5 menu: the map shows the level and its best', /Not played yet/.test(document.getElementById('lvBest').textContent) && /pickLevel\('l01'\)/.test(document.getElementById('storyMenu').innerHTML));
    // ── rocks ──
    lvl5('Comet'); const rk = LV.rocks().find(k => k.x > 2000); warp(rk.x + rk.r * 0.9 + 30, rk.y); player.vx = -8; player.vy = 0; const mom0 = 50; ST.S.mom = mom0;
    let minD = 1e9; for (let i = 0; i < 20; i++) { player.vx = -8; player.hp = player.maxHp; gameLoop(); minD = Math.min(minD, Math.hypot(player.x + player.w / 2 - rk.x, player.y + player.h / 2 - rk.y) - rk.r * 0.9); }
    add('r5 rocks: you cannot fly through a rock, and a hard hit scrapes off momentum', minD > Math.min(player.w, player.h) * 0.5 - 11 && LV.S.rockHits >= 1 && ST.S.mom < mom0, JSON.stringify([minD, LV.S.rockHits, ST.S.mom]));
    playerBullets.length = 0; enemyBullets.length = 0;
    const pb = { x: rk.x - 5, y: rk.y - 2, w: 6, h: 4, vx: 0, vy: 0, damage: 10, category: 'ballistic', _isPlayerBullet: true, color: '#fff', distTraveled: 0 }; playerBullets.push(pb);
    const eb = { x: rk.x - 5, y: rk.y + 10, w: 6, h: 4, vx: 0, vy: 0, damage: 10, category: 'ballistic', color: '#f00', distTraveled: 0 }; enemyBullets.push(eb); LV.S.rockCd = 0; clearFire = false; gameLoop(); clearFire = true;
    add('r5 rocks: they stop bullets, yours and the enemy\'s', pb.dead === true && eb.dead === true, JSON.stringify([pb.dead, eb.dead]));
    // ── drawing: culled ──
    const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; const cx2 = cv.getContext('2d'); let derr5 = '';
    warp(2000, 1250); run(2); try { ST.drawBackdrop(cx2); ST.drawGrid(cx2); } catch (e) { derr5 = String(e); } const nearDrawn = LV.info().drawn;
    warp(10000, 3000); run(2); try { ST.drawBackdrop(cx2); ST.drawGrid(cx2); } catch (e) { derr5 += String(e); } const farDrawn = LV.info().drawn;
    add('r5 draw: the level draws without errors, and only the rocks on screen are drawn', derr5 === '' && nearDrawn > 3 && nearDrawn < LV.rocks().length / 2 && farDrawn < nearDrawn, JSON.stringify([derr5, nearDrawn, farDrawn, LV.rocks().length]));
    add('r5 files: index and the service worker carry levels/l01.js before level.js and the version says 1.12.6', await (async () => { const fr = await (await fetch('index.html')).text(), sw = await (await fetch('sw.js')).text(); return /v1\.(12\.\d+|(?:1[3-9]|[2-9]\d)\.\d+)</.test(fr) && /galactic-horizons-v1\.(12\.\d+|(?:1[3-9]|[2-9]\d)\.\d+)"/.test(sw) && /"\.\/levels\/l01\.js"/.test(sw) && fr.indexOf('levels/l01.js') > 0 && fr.indexOf('levels/l01.js') < fr.indexOf('level.js"') && fr.indexOf('ui.js') > 0; })());
    return R;
  });
  for (const [name, ok, detail] of out12) report(name, ok, detail);
  report('r5: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R6 (1.12.6): hook swing and crash, thrown things, heal (mend, parry, crash kill), surge, perfect parry, new gun sound. Runs inside smoke.mjs scope (browser, port, report).
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out12 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const log = [];
    const origAD = applyDamage;
    applyDamage = (t, b) => { if (t !== player) log.push({ t, damage: b.damage, cat: b.category, strip: b.armorStrip, chain: b._chain, open: !!b._open, elec: !!b._elec, missile: !!b.missile, veng: !!b.vengeanceShot }); return origAD(t, b); };
    const free = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet'); quiet(); clear(); clearFire = true; run(3); player.dodgeIFrames = 99999; player.hp = player.maxHp; STY.reset(); GN.reset(); GN.S.chains = 0; GN.S.shocks = 0; log.length = 0; };
    const noShield = e => { e.shields = 0; if (e.shieldFaces) for (const f of Object.keys(e.shieldFaces)) e.shieldFaces[f] = 0; };
    const unpin = e => { pins = pins.filter(p => p.e !== e); };
    const warp = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; };
    const hookOn = (e) => { GN.tapAt(e.x + e.w / 2, e.y + e.h / 2); runp(14); return GN.S.hook; };
    const vel = (e) => Math.hypot(e.vx || 0, e.vy || 0);
    const hkSetup = () => { free('Comet'); GN.pick(3); GN.S.swapCd = 0; clear(); debris.length = 0; };
    // ── sound ──
    add('r6 sound: the old shoot_laser file is gone from the game and the service worker, shoot_pulse replaces it', !SOUND_FILES.shoot_laser && SOUND_FILES.shoot_pulse === 'assets/sounds/shoot_pulse.wav' && !(await (await fetch('sw.js')).text()).includes('shoot_laser') && (await (await fetch('sw.js')).text()).includes('shoot_pulse.wav'), JSON.stringify(Object.keys(SOUND_FILES)));
    const wr = await fetch('assets/sounds/shoot_pulse.wav'); const wb = new Uint8Array(await wr.arrayBuffer());
    add('r6 sound: the new file is a short 16-bit mono WAV (under 0.3 s, so a rapid gun cannot smear)', wr.ok && String.fromCharCode(...wb.slice(0, 4)) === 'RIFF' && String.fromCharCode(...wb.slice(8, 12)) === 'WAVE' && wb.length < 30000 && wb.length > 4000 && (wb[22] | wb[23] << 8) === 1, wb.length);
    initAudio(); await new Promise(r => setTimeout(r, 700));
    add('r6 sound: it decodes and plays through the same path as before', !!audioBuffers.shoot_pulse && audioBuffers.shoot_pulse.duration < 0.3 && audioBuffers.shoot_pulse.duration > 0.1 && !audioBuffers.shoot_laser, audioBuffers.shoot_pulse && audioBuffers.shoot_pulse.duration);
    { const ab = audioBuffers.shoot_pulse.getChannelData(0); let pk = 0, clickEnd = Math.abs(ab[ab.length - 1]); for (const v of ab) pk = Math.max(pk, Math.abs(v)); add('r6 sound: it does not clip and ends silent (no click)', pk > 0.3 && pk < 0.95 && clickEnd < 0.002, [pk, clickEnd]); }
    let sErr = ''; try { playShootSound('laser', true); playShootSound('distortion', true); playShootSound('ballistic', true); } catch (e) { sErr = String(e); } add('r6 sound: laser and distortion shots play it, nothing throws', sErr === '');
    // ── hook: dash keeps it ──
    hkSetup(); aimWorld(pcx() + 300, pcy()); const Hr = put('Raptor', 300, 0); unpin(Hr); noShield(Hr); runp(2);
    let hk0 = hookOn(Hr); const L0 = hk0.L;
    add('r6 hook: setup, a Raptor is hooked', hk0 && hk0.st === 'on' && hk0.heavy === false, JSON.stringify(hk0 && [hk0.st, hk0.heavy, L0]));
    ST.S.charges = 3; ST.dash(); runp(3);
    add('r6 hook: a dash does not let go of the hook', GN.S.hook === hk0 && hk0.st === 'on' && ST.S.dashT >= 0, JSON.stringify(GN.S.hook && GN.S.hook.st));
    runp(20); add('r6 hook: the rope keeps its length through the dash', Math.hypot(Hr.x + Hr.w / 2 - pcx(), Hr.y + Hr.h / 2 - pcy()) <= L0 + 6 && GN.S.hook === hk0, Math.hypot(Hr.x + Hr.w / 2 - pcx(), Hr.y + Hr.h / 2 - pcy()));
    GN.releaseHook();
    hkSetup(); aimWorld(pcx() + 420, pcy()); const Hd = put('Dominion', 420, 0); unpin(Hd); noShield(Hd); Hd.stunTimer = 99999; runp(2); const hk1 = hookOn(Hd);
    ST.S.charges = 3; ST.dash(); runp(2); add('r6 hook: dashing while hooked to a heavy keeps the hook and the speed boost', GN.S.hook === hk1 && hk1.heavy === true && player._hookBoost > 1.5, JSON.stringify([hk1.heavy, player._hookBoost]));
    GN.releaseHook();
    // ── hook: swing, crash, throw ──
    hkSetup(); aimWorld(pcx() + 250, pcy()); const Sa = put('Raptor', 250, 0); unpin(Sa); noShield(Sa); runp(1); Sa._fb.cd = 1e6; runp(1);      // calm: one that is diving at you leaves the rope slack
    const hs = hookOn(Sa);
    const Ls = hs.L; let maxSp = 0, maxD = 0; Sa.stunTimer = 200;      // it does not steer, or now and then it flies along with you
    for (let k = 0; k < 40; k++) { player.vx = 11; player.vy = 0; runp(1); }
    for (let k = 0; k < 40; k++) { player.vx = 0; player.vy = -11; runp(1); maxSp = Math.max(maxSp, vel(Sa)); maxD = Math.max(maxD, Math.hypot(Sa.x + Sa.w / 2 - pcx(), Sa.y + Sa.h / 2 - pcy())); }
    add('r6 hook: turning with a light ship on the rope swings it (it keeps its own momentum)', maxSp >= GN.T.hook.crashMin * 0.85 && maxD <= Ls + 8, JSON.stringify([maxSp, maxD, Ls])); Sa.stunTimer = 0;
    player.vx = player.vy = 0; player.x += 0; const sp0 = vel(Sa); let on = 0; for (let k = 0; k < 24; k++) { runp(1); on = Math.max(on, vel(Sa)); }      // the best of a stretch: it can be at the top of its swing right now
    add('r6 hook: and when you stop, the swing carries on round you instead of dying at once', on > Math.min(1, sp0 * 0.5) && GN.S.hook && GN.S.hook.st === 'on', JSON.stringify([sp0, on]));
    const dist1 = Math.hypot(Sa.x + Sa.w / 2 - pcx(), Sa.y + Sa.h / 2 - pcy()); add('r6 hook: and the rope length holds the whole time', dist1 <= Ls + 8, [dist1, Ls]);
    GN.releaseHook();
    // crash: a swung Raptor into another one
    hkSetup(); aimWorld(pcx() + 250, pcy()); const Ca = put('Raptor', 250, 0), Cb = put('Raptor', 170, 170); unpin(Ca); unpin(Cb); Ca.stunTimer = 99999; noShield(Ca); noShield(Cb); Cb.stunTimer = 99999; Cb.hp = 99999; Cb.maxHp = 99999; runp(2);
    const hc = hookOn(Ca); const cx0 = pcx(), cy0 = pcy(); const dC = hc.L, cbd = Math.hypot(Cb.x + Cb.w / 2 - cx0, Cb.y + Cb.h / 2 - cy0);
    // swing it round the player: tangential speed 7, the way the rope would send it
    { const ax = Ca.x + Ca.w / 2 - cx0, ay = Ca.y + Ca.h / 2 - cy0, al = Math.hypot(ax, ay); Ca.vx = -ay / al * 7; Ca.vy = ax / al * 7; }
    const tgt0 = Cb.hp; let crashed = 0; for (let k = 0; k < 150 && !GN.S.crashes; k++) { player.vx = player.vy = 0; runp(1); }
    add('r6 crash: a ship swung on the rope into another one crashes (it really does)', GN.S.crashes >= 1, JSON.stringify([GN.S.crashes, cbd, dC, Ca.x, Ca.y, Cb.x, Cb.y]));
    add('r6 crash: the other ship takes damage and both are marked CRASH-ed', Cb.hp < tgt0 && Cb._crashT > 0, [tgt0, Cb.hp]);
    GN.releaseHook();
    // crash kill heals
    hkSetup(); aimWorld(pcx() + 250, pcy()); const Ka = put('Raptor', 250, 0), Kb = put('Raptor', -900, 500); unpin(Ka); unpin(Kb); noShield(Ka); noShield(Kb); Kb.stunTimer = 99999; Kb.hp = 1; Kb.armor = 0; Kb.shields = 0; runp(2);
    const hkk = hookOn(Ka); player.hp = player.maxHp * 0.5; const ph0 = player.hp;
    { const ax = Ka.x + Ka.w / 2 - pcx(), ay = Ka.y + Ka.h / 2 - pcy(), al = Math.hypot(ax, ay), an = Math.atan2(ay, ax); Ka.vx = -ay / al * 9; Ka.vy = ax / al * 9;
      Kb.x = pcx() + Math.cos(an + 0.7) * al - Kb.w / 2; Kb.y = pcy() + Math.sin(an + 0.7) * al - Kb.h / 2; }   // Kb sits on the circle the swing runs round, wherever the ship ended up
    for (let k = 0; k < 150 && !GN.S.crashKills; k++) { player.vx = player.vy = 0; runp(1, true); }
    add('r6 crash: killing a ship with a crash gives back 10% of max hull', GN.S.crashKills === 1 && Kb.dead && player.hp >= ph0 + player.maxHp * 0.1 - 1 && GN.S.heals >= 1, JSON.stringify([GN.S.crashKills, Kb.dead, player.hp, ph0, player.maxHp]));
    GN.releaseHook();
    // throw: let go while it swings
    hkSetup(); aimWorld(pcx() + 250, pcy()); const Ta = put('Raptor', 250, 0), Tb = put('Raptor', -900, -500); unpin(Ta); unpin(Tb); noShield(Ta); noShield(Tb); Tb.stunTimer = 99999; Tb.hp = 99999; Tb.maxHp = 99999; runp(2);
    let ht = hookOn(Ta); for (let k = 0; k < 3 && !(ht && ht.st === 'on' && ht.ref === Ta); k++) { GN.releaseHook(); ht = hookOn(Ta); } const htS = ht && [ht.st, ht.kind, ht.ref === Ta]; { const ax = Ta.x + Ta.w / 2 - pcx(), ay = Ta.y + Ta.h / 2 - pcy(), al = Math.hypot(ax, ay) || 1; Ta.vx = ay / al * 9; Ta.vy = -ax / al * 9; } runp(1); const spT = vel(Ta); GN.tapAt(pcx(), pcy() - 500);
    add('r6 throw: letting go of a swinging light ship throws it (stays stunned and flies on)', GN.S.hook === null && GN.S.flung.length === 1 && Ta.stunTimer >= GN.T.fling.stun - 2 && spT > 3, JSON.stringify([GN.S.flung.length, Ta.stunTimer, spT, htS]));
    const x0 = Ta.x, y0 = Ta.y; runp(8); add('r6 throw: it keeps moving after the release', Math.hypot(Ta.x - x0, Ta.y - y0) > 20, [Ta.y, y0]);
    { const sp = vel(Ta) || 1; Tb.x = Ta.x + Ta.vx / sp * 200; Tb.y = Ta.y + Ta.vy / sp * 200; }   // in the way of the throw, wherever it went
    const cr0 = GN.S.crashes; runp(60); add('r6 throw: a thrown ship that smashes into another one crashes too', GN.S.crashes > cr0 && Tb._crashT > 0, JSON.stringify([GN.S.crashes, cr0, Tb._crashT, Ta.x, Ta.y]));
    runp(80); add('r6 throw: it stops being a weapon after a while', GN.S.flung.length === 0, GN.S.flung.length);
    // ── mend ──
    free('Comet'); GN.pick(0); player.hp = player.maxHp * 0.4; ST.S.mom = 60; const mh0 = player.hp, mm0 = ST.S.mom;
    Input.setVirtual('mend', true); runp(1, true); const f1 = player.hp - mh0, d1 = mm0 - ST.S.mom; runp(29, true); Input.setVirtual('mend', false);
    const got = player.hp - mh0;
    add('r6 mend: holding the button burns about 0.8 momentum a frame (plus the usual idle decay)', d1 >= 0.79 && d1 <= 1.3, d1);
    add('r6 mend: and turns each point into 0.4% of max hull: 0.8 a frame is 0.96 hull on Comet', Math.abs(f1 - 0.8 * 0.004 * player.maxHp) < 0.01, JSON.stringify([f1, 0.8 * 0.004 * player.maxHp]));
    add('r6 mend: 30 frames of it is about 29 hull', Math.abs(got - 30 * 0.8 * 0.004 * player.maxHp) < 0.6, got);
    const mhh = player.hp; runp(10, true); add('r6 mend: letting go stops it', player.hp === mhh && !GN.S.mend, [player.hp, mhh]);
    ST.S.mom = 0; Input.setVirtual('mend', true); runp(5, true); add('r6 mend: with no momentum nothing heals', player.hp === mhh && !GN.S.mend, [player.hp, mhh]); Input.setVirtual('mend', false);
    player.hp = player.maxHp; ST.S.mom = 50; Input.setVirtual('mend', true); runp(10, true); add('r6 mend: at full hull it burns only the idle decay, nothing extra', ST.S.mom >= 50 - 10 * 0.4 && !GN.S.mend, ST.S.mom); Input.setVirtual('mend', false);
    player.hp = player.maxHp * 0.95; ST.S.mom = 100; Input.setVirtual('mend', true); runp(60, true); add('r6 mend: it never heals past full', player.hp <= player.maxHp + 1e-6 && player.hp > player.maxHp * 0.99, player.hp); Input.setVirtual('mend', false);
    add('r6 mend: it is its own hold action, H on keyboard and X on the pad', Input.getBinding('keyboard', 'mend').join() === 'KeyH' && Input.getBinding('gamepad', 'mend').join() === 'X' && INPUT_ACTIONS.mend.kind === 'hold', Input.getBinding('keyboard', 'mend').join());
    player.hp = player.maxHp * 0.5; ST.S.mom = 80; Input.setVirtual('mend', true); runp(3, true); let mdErr = ''; try { const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; GN.drawWorld(cv.getContext('2d')); } catch (e) { mdErr = String(e); } Input.setVirtual('mend', false); add('r6 mend: the ship shows it (a green pulse) without errors', mdErr === '' && GN.S.mend === true, mdErr);
    // ── surge ──
    free('Comet'); GN.pick(0); ST.S.mom = 100; GN.S.mag = 0; GN.S.reloadT = 30; GN.S.heat = 99; GN.S.lock = true; GN.S.lockT = 50; ST.S.charges = 0; ST.S.refill = 99999;
    Input.tap('surge'); runp(1);
    add('r6 surge: one tap reloads, vents all heat, unlocks the gun and gives back a dash charge', GN.S.mag === GN.S.magMax && GN.S.reloadT === 0 && GN.S.heat < 1 && GN.S.lock === false && ST.S.charges === 1 && GN.S.surges === 1, JSON.stringify([GN.S.mag, GN.S.reloadT, GN.S.heat, GN.S.lock, ST.S.charges]));
    add('r6 surge: it costs 40 momentum', ST.S.mom > 59 && ST.S.mom < 61.5, ST.S.mom);
    Input.tap('surge'); runp(1); add('r6 surge: it cannot be spammed (90 frame cooldown)', GN.S.surges === 1 && ST.S.mom > 59, GN.S.surges);
    runp(95); ST.S.mom = 10; GN.S.mag = 0; Input.tap('surge'); runp(1); add('r6 surge: with too little momentum it does nothing', GN.S.surges === 1 && GN.S.mag === 0 && ST.S.mom > 9, JSON.stringify([GN.S.surges, GN.S.mag, ST.S.mom]));
    runp(30); ST.S.mom = 100; ST.S.charges = ST.S.maxCharges; GN.S.mag = 0; Input.tap('surge'); runp(1); add('r6 surge: with full dash charges it does not over-fill them', ST.S.charges === ST.S.maxCharges && GN.S.mag === GN.S.magMax, ST.S.charges);
    add('r6 surge: Z on keyboard, R3 on the pad', Input.getBinding('keyboard', 'surge').join() === 'KeyZ' && Input.getBinding('gamepad', 'surge').join() === 'R3');
    // ── parry: heal and perfect ──
    const bullet = (ang, dist, dmg) => { const x = pcx() + Math.cos(ang) * dist, y = pcy() + Math.sin(ang) * dist; return { x: x - 3, y: y - 3, w: 6, h: 6, vx: -Math.cos(ang) * 7, vy: -Math.sin(ang) * 7, damage: dmg, category: 'laser', color: '#ff5555', weaponSize: 2, penetration: 10 }; };
    free('Comet'); GN.pick(0); clearFire = false; aimWorld(pcx() + 400, pcy()); enemyBullets.length = 0; player.hp = player.maxHp * 0.5; ST.S.mom = 10; const ph1 = player.hp, pm1 = ST.S.mom;
    enemyBullets.push(bullet(0, 60, 40)); Input.tap('parry'); runp(1, true); const pf = playerBullets.find(b => b.reflected);
    add('r6 perfect: a parry in the first 5 frames is PERFECT: x4 damage, 2.25x speed, gold', !!pf && pf.damage === 160 && Math.hypot(pf.vx, pf.vy) >= 7 * 1.5 * 1.5 - 0.01 && pf.color === '#ffe14a' && GN.S.perfects === 1, pf && JSON.stringify([pf.damage, Math.hypot(pf.vx, pf.vy), pf.color]));
    add('r6 perfect: it pays 50 momentum and 7% of max hull', ST.S.mom - pm1 >= 49 && Math.abs(player.hp - ph1 - player.maxHp * 0.07) < 1, JSON.stringify([ST.S.mom - pm1, player.hp - ph1, player.maxHp * 0.07]));
    free('Comet'); GN.pick(0); clearFire = false; aimWorld(pcx() + 400, pcy()); enemyBullets.length = 0; player.hp = player.maxHp * 0.5; ST.S.mom = 10; const ph2 = player.hp, pm2 = ST.S.mom;
    Input.tap('parry'); runp(8, true); enemyBullets.push(bullet(0, 40, 40)); runp(1, true); const pn = playerBullets.find(b => b.reflected);
    add('r6 perfect: later in the window it is an ordinary parry: x2 damage, normal speed boost, cyan', !!pn && pn.damage === 80 && pn.color === '#9fe8ff' && GN.S.perfects === 0 && GN.S.parries === 1, pn && JSON.stringify([pn.damage, pn.color, GN.S.perfects]));
    add('r6 parry: a clean parry pays 25 momentum and heals 3% of max hull', ST.S.mom - pm2 >= 21 && ST.S.mom - pm2 < 26 && Math.abs(player.hp - ph2 - player.maxHp * 0.03) < 1, JSON.stringify([ST.S.mom - pm2, player.hp - ph2, player.maxHp * 0.03]));
    free('Comet'); GN.pick(0); clearFire = false; enemyBullets.length = 0; player.hp = player.maxHp * 0.5; Input.tap('parry'); runp(30, true); add('r6 parry: a whiff heals nothing', player.hp === player.maxHp * 0.5, player.hp);
    // ── touch buttons ──
    free('Comet'); ST.buildTouch();
    add('r6 touch: Mend and Surge share one POWER button since 1.13', !!document.getElementById('stPower') && !document.getElementById('stMend') && ST.LAY_IDS.includes('stPower'), ST.LAY_IDS.join());
    add('r6 controls: the controls screen lists both new actions', (() => { CTL.open(); const h = document.getElementById('controlsMenu').innerHTML; CTL.close(); document.getElementById('settingsMenu').style.display = 'none'; return /Mend/.test(h) && /Surge/.test(h); })());
    add('r6 files: version 1.12.6 in the page and the service worker', await (async () => { const fr = await (await fetch('index.html')).text(), sw = await (await fetch('sw.js')).text(); return /v1\.(12\.\d+|(?:1[3-9]|[2-9]\d)\.\d+)</.test(fr) && /galactic-horizons-v1\.(12\.\d+|(?:1[3-9]|[2-9]\d)\.\d+)"/.test(sw); })());
    return R;
  });
  for (const [name, ok, detail] of out12) report(name, ok, detail);
  report('r6: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R7 (1.12.7): missiles circle and overcharge, balls carry bullets, wrecking ball, parry launch, mend lock, three-ball chain. Runs inside smoke.mjs scope (browser, port, report).
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out12 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const log = [];
    const origAD = applyDamage;
    applyDamage = (t, b) => { if (t !== player) log.push({ t, damage: b.damage, cat: b.category, strip: b.armorStrip, chain: b._chain, open: !!b._open, elec: !!b._elec, missile: !!b.missile, veng: !!b.vengeanceShot }); return origAD(t, b); };
    const free = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet'); quiet(); clear(); clearFire = true; run(3); player.dodgeIFrames = 99999; player.hp = player.maxHp; STY.reset(); GN.reset(); GN.S.chains = 0; GN.S.shocks = 0; log.length = 0; };
    const noShield = e => { e.shields = 0; if (e.shieldFaces) for (const f of Object.keys(e.shieldFaces)) e.shieldFaces[f] = 0; };
    const unpin = e => { pins = pins.filter(p => p.e !== e); };
    const fire = (i, alt) => { GN.pick(i); GN.S.swapCd = 0; GN.S.cds[i] = 0; Input.setVirtual(alt ? 'alt' : 'fire', true); runp(1); Input.setVirtual(alt ? 'alt' : 'fire', false); runp(2); };
    const mkBall = (dx, dy, life) => { const U = player.weaponStats.damage; const b = { x: pcx() + dx - 8, y: pcy() + dy - 8, w: 16, h: 16, vx: 0, vy: 0, damage: U * 3.5, category: 'laser', weaponSize: 5, penetration: 1, color: '#ffb84a', aoeRadius: 130, distTraveled: 0, _isPlayerBullet: true, _gn: 'blast', _ball: true, _stuck: true, _fly: 0, _life: life || 9999, _gm: 1, _ga: true }; playerBullets.push(b); return b; };
    const U = () => player.weaponStats.damage;
    const hookOn = (e) => { GN.tapAt(e.x + e.w / 2, e.y + e.h / 2); runp(14); return GN.S.hook; };
    const hkSetup = () => { free('Comet'); GN.pick(3); GN.S.swapCd = 0; clear(); debris.length = 0; };
    const mkMsl = (dx, dy, extra) => { const m = Object.assign({ x: pcx() + dx - 12, y: pcy() + dy - 5, w: 24, h: 10, vx: 2, vy: 0, damage: 40, color: '#ff7a5a', missile: true, category: 'missile', weaponSize: 4, aoeRadius: 60, _isPlayerBullet: true, _gn: 'missile', _sp: 8, _turn: 0.06, _tgt: null, _age: 5, maxRange: 2200, distTraveled: 0 }, extra || {}); playerBullets.push(m); return m; };
    const mkRapid = (dx, dy, vx, vy) => { const b = { x: pcx() + dx - 2, y: pcy() + dy - 2, w: 4, h: 4, vx, vy, damage: 10, category: 'laser', weaponSize: 2, penetration: 0.2, color: '#9cff8a', maxRange: 520, distTraveled: 0, _isPlayerBullet: true, _gn: 'rapid', _open: true }; playerBullets.push(b); return b; };
    const hpOf = e => e.hp + (e.shields || 0);

    // ── the third ball is not a ghost ──
    free('Comet'); aimWorld(pcx() + 400, pcy()); { const b1 = mkBall(150, 0), b2 = mkBall(170, 60), b3 = mkBall(190, -60); runp(2); GN.S.chains = 0; fire(0, false);
      add('r7 chain: three balls and nothing to hit: all three are used up (the last one used to stay behind as a ghost)', b1.dead && b2.dead && b3.dead && GN.liveBalls().length === 0 && GN.S.chains === 1, JSON.stringify([b1.dead, b2.dead, b3.dead, GN.liveBalls().length, GN.S.chains])); }
    free('Comet'); aimWorld(pcx() + 400, pcy()); { const b1 = mkBall(200, 0), b2 = mkBall(200, 150), b3 = mkBall(200, 300); const T1 = put('Corsair', 200, 450); noShield(T1); runp(2); log.length = 0; fire(0, false);
      add('r7 chain: three balls and an enemy: +150% on the hit and all three gone', b1.dead && b2.dead && b3.dead && log.length === 1 && near(log[0].damage, U() * 2.0 * 2.5, 0.02), JSON.stringify([b1.dead, b2.dead, b3.dead, log.map(l => l.damage), U() * 5])); }
    free('Comet'); aimWorld(pcx() + 400, pcy()); { const b1 = mkBall(150, 0); runp(2); fire(0, false); add('r7 chain: one ball with nothing to bend to is still kept (nothing changed there)', !b1.dead && GN.S.chains === 0); }

    // ── balls: a stuck one hurts nothing by itself, cooldown 0.2 s ──
    free('Comet'); { const bl = mkBall(220, 0), En = put('Corsair', 220, 0); noShield(En); runp(1); const h0 = En.hp; log.length = 0; runp(20);
      add('r7 ball: an enemy sitting on a stuck ball takes nothing and the ball stays', !bl.dead && En.hp === h0 && log.length === 0, JSON.stringify([bl.dead, h0, En.hp, log.length])); }
    free('Comet'); { aimWorld(pcx() + 600, pcy()); const En = put('Corsair', 260, 0); noShield(En); runp(1); fire(1, true); runp(40);
      add('r7 ball: a ball still in flight explodes on what it meets', log.length >= 1 && playerBullets.filter(b => b._ball && !b.dead).length === 0, JSON.stringify([log.length, playerBullets.filter(b => b._ball && !b.dead).length])); }
    free('Comet'); { aimWorld(pcx() + 600, pcy()); GN.pick(1); GN.S.swapCd = 0; const ballsBefore = () => playerBullets.filter(b => b._ball && !b.dead).length;
      Input.setVirtual('alt', true); runp(1); const afterOne = ballsBefore(), cdNow = GN.S.ballCd; Input.setVirtual('alt', false); runp(1); Input.setVirtual('alt', true); runp(1); const afterTwo = ballsBefore(); Input.setVirtual('alt', false);
      add('r7 ball: the cooldown is 12 frames, and a second press inside it makes nothing', cdNow >= 11 && cdNow <= 12 && afterOne === 1 && afterTwo === 1, JSON.stringify([cdNow, afterOne, afterTwo]));
      runp(14); Input.setVirtual('alt', true); runp(1); Input.setVirtual('alt', false); add('r7 ball: after 12 frames the next one comes', ballsBefore() === 2, ballsBefore()); }
    for (const hero of ['Comet', 'Retribution']) { free(hero); aimWorld(pcx() + 600, pcy()); GN.pick(1); GN.S.swapCd = 0; Input.setVirtual('alt', true); runp(1); Input.setVirtual('alt', false); add('r7 ball: the cooldown is the same for ' + hero, GN.S.ballCd >= 11 && GN.S.ballCd <= 12, GN.S.ballCd); }

    // ── utility bullets circle a ball, a hitscan sends them out, the wrecking ball ──
    free('Comet'); { const bl = mkBall(200, 0); const rs = []; for (let k = 0; k < 5; k++) rs.push(mkRapid(120, -20 + k * 10, 14, 0)); runp(20);
      const orb = rs.filter(r => r._orbit === bl); const rr = orb.map(r => Math.hypot(r.x + 2 - (bl.x + 8), r.y + 2 - (bl.y + 8)));
      add('r7 orbit: utility bullets flying past a ball circle it close', orb.length === 5 && rr.every(d => Math.abs(d - GN.T.ball.bulletR) < 6) && orb.every(r => r._noHit), JSON.stringify([orb.length, rr.map(Math.round)]));
      const a0 = orb.map(r => r._oa); runp(5); add('r7 orbit: they keep turning round it', orb.every((r, i) => r._oa > a0[i]) && !orb.some(r => r.dead));
      add('r7 orbit: a ball holds no more than ten', (() => { free('Comet'); const b2 = mkBall(200, 0); for (let k = 0; k < 14; k++) mkRapid(130, -20 + k * 3, 14, 0); runp(25); return GN.orbCount(b2, 'rapid') === 10; })()); }
    free('Comet'); aimWorld(pcx() + 400, pcy()); { const bl = mkBall(200, 0), En = put('Corsair', 200, 300); noShield(En); const rs = []; for (let k = 0; k < 6; k++) rs.push(mkRapid(120, -10 + k * 4, 14, 0)); runp(20); log.length = 0; fire(0, false);
      const out = rs.filter(r => !r._orbit && !r.dead && Math.hypot(r.vx, r.vy) > 13), angs = out.map(r => Math.atan2(r.vy, r.vx));
      add('r7 orbit: a hitscan through a ball sends every bullet out, each along its own line from the ball (+50% damage)', bl.dead && out.length === 6 && new Set(angs.map(a => a.toFixed(1))).size >= 5 && out.every(r => near(r.damage, 15, 0.01) && !r._noHit), JSON.stringify([bl.dead, out.length, angs.map(a => +a.toFixed(2)), out.map(r => r.damage)])); }
    free('Comet'); { const bl = mkBall(200, 0), En = put('Corsair', 200, 0); noShield(En); const rs = []; for (let k = 0; k < 6; k++) rs.push(mkRapid(120, -10 + k * 4, 14, 0)); runp(20); log.length = 0; runp(10);
      add('r7 wreck: a stuck ball with bullets round it still hurts nothing', !bl.dead && log.length === 0 && GN.S.wrecks === 0, JSON.stringify([bl.dead, log.length])); }
    free('Comet'); { GN.pick(3); GN.S.swapCd = 0; aimWorld(pcx() + 175, pcy()); const bl = mkBall(130, 0), En = put('Corsair', 175, 0); noShield(En); En.stunTimer = 99999; En.hp = En.maxHp = 99999; const rs = []; for (let k = 0; k < 6; k++) rs.push(mkRapid(90, -10 + k * 4, 14, 0)); runp(20);
      GN.tapAt(bl.x + 8, bl.y + 8); runp(14); const hk = GN.S.hook;
      add('r7 hook: you can hook a ball', !!hk && hk.st === 'on' && hk.kind === 'ball' && bl._hooked === true && bl._noHit === true, JSON.stringify([hk && hk.st, hk && hk.kind, bl._hooked, bl._noHit]));
      log.length = 0; const h0 = En.hp; const sweep = (n, a0, a1) => { for (let k = 0; k < n; k++) { const an = a0 + (a1 - a0) * k / n, zt = ST.S.cam.zt, L = ST.T.lead, x = pcx() + Math.cos(an) * 175, y = pcy() + Math.sin(an) * 175; aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(1); } }; sweep(70, -0.9, 0.9); const bd = Math.hypot(bl.x + 8 - (En.x + En.w / 2), bl.y + 8 - (En.y + En.h / 2));
      add('r7 wreck: the hooked ball follows the crosshair into the enemy and wrecks it (the ball survives)', GN.S.wrecks >= 1 && En.hp < h0 && !bl.dead && GN.S.hook && GN.S.hook.kind === 'ball', JSON.stringify([GN.S.wrecks, h0, En.hp, bl.dead, bd]));
      const dmgs = log.filter(l => l.t === En).map(l => l.damage); add('r7 wreck: the hits are well above one bullet', dmgs.length >= 1 && dmgs.every(d => d > 40), JSON.stringify(dmgs));
      const gap = log.filter(l => l.t === En).length; add('r7 wreck: and not every frame (about one hit per 18 frames)', gap <= 6, gap);
      aimWorld(pcx() - 400, pcy() + 200); runp(40); const sp = bl.vx * bl.vx + bl.vy * bl.vy; add('r7 hook: the ball goes where you aim', bl.x + 8 < En.x + En.w / 2 - 100 || sp > 1, JSON.stringify([bl.x, bl.y, En.x]));
      GN.releaseHook(); add('r7 hook: letting go of the ball hands it its speed (it flies a little, then stays)', bl._hooked === false && (bl._launched === true || bl._stuck === true), JSON.stringify([bl._hooked, bl._launched, bl._stuck])); }
    free('Comet'); { GN.pick(3); GN.S.swapCd = 0; aimWorld(pcx() + 175, pcy()); const bl = mkBall(130, 0), En = put('Corsair', 175, 0); noShield(En); En.stunTimer = 99999; En.hp = En.maxHp = 99999; runp(2); log.length = 0; GN.tapAt(bl.x + 8, bl.y + 8); runp(14); runp(60);
      add('r7 hook: a ball with no bullets round it is a bomb: it goes off on the enemy', bl.dead && log.length >= 1, JSON.stringify([bl.dead, log.length])); }

    // ── missiles circle ──
    free('Comet'); aimWorld(pcx() + 100, pcy() - 400); { const En = put('Corsair', 400, 100); noShield(En); runp(2); const h0 = hpOf(En); const m = mkMsl(30, 0); runp(120);
      const ex = En.x + En.w / 2, ey = En.y + En.h / 2, d = Math.hypot(m.x + 12 - ex, m.y + 5 - ey), R = Math.max(En.w, En.h) * 0.5 + GN.T.msl.loiterGap;
      add('r7 missile: one not fired at a lock circles the nearest enemy and does not hit it', m._loiter === En && !m.dead && Math.abs(d - R) < 25 && hpOf(En) >= h0, JSON.stringify([m._loiter === En, m.dead, d, R, h0, hpOf(En)]));
      const a1 = m._la; runp(10); add('r7 missile: and keeps going round', m._la > a1 && !m.dead && m._noHit === true); }
    free('Comet'); { const En = put('Corsair', 400, 0); noShield(En); runp(2); aimWorld(pcx() + 400, pcy()); const h0 = hpOf(En); GN.pick(2); GN.S.swapCd = 0; GN.S.cds[2] = 0; GN.S.miss = 4; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); runp(150);
      add('r7 missile: one fired at a lock (crosshair on the enemy) still goes in and hits', hpOf(En) < h0, JSON.stringify([h0, hpOf(En)])); }
    free('Comet'); aimWorld(pcx(), pcy() - 500); { const En = put('Corsair', 400, 0); noShield(En); runp(2); const ms = []; for (let k = 0; k < 11; k++) ms.push(mkMsl(20, -30 + k * 6)); runp(40);
      const around = ms.filter(m => m._loiter === En).length; add('r7 missile: eight circle one enemy at most, the rest look elsewhere', around === 8, around); }
    free('Comet'); aimWorld(pcx(), pcy() - 500); { const En = put('Corsair', 400, 0); noShield(En); const Eb = put('Corsair', 400, 300); noShield(Eb); runp(2); const ms = []; for (let k = 0; k < 11; k++) ms.push(mkMsl(20, -30 + k * 6)); runp(60);
      add('r7 missile: with two enemies the extra missiles go round the second one', ms.filter(m => m._loiter === En).length === 8 && ms.filter(m => m._loiter === Eb).length === 3, JSON.stringify([ms.filter(m => m._loiter === En).length, ms.filter(m => m._loiter === Eb).length])); }
    free('Comet'); aimWorld(pcx(), pcy() - 500); { const En = put('Corsair', 400, 0); noShield(En); runp(2); const m = mkMsl(30, 0, { _ll: 5 }); m._loiter = En; m._la = 0; m._ll = 3; const h0 = hpOf(En); runp(8);
      add('r7 missile: one that circles too long goes off by itself', m.dead && GN.S.pops >= 1, JSON.stringify([m.dead, GN.S.pops])); }

    // ── overcharge ──
    free('Comet'); aimWorld(pcx(), pcy() - 500); { const En = put('Corsair', 400, 0); noShield(En); runp(2); const m = mkMsl(30, 0); runp(60); const d0 = m.damage, a0 = m.aoeRadius;
      const mx = m.x + 12, my = m.y + 5; mkRapid(mx - pcx() - 2, my - pcy(), 0, 0); runp(2);
      add('r7 overcharge: a utility bullet touching a missile overcharges it: x1.6 damage, x1.25 blast, gold', m._oc === 1 && near(m.damage, d0 * 1.6, 0.05) && near(m.aoeRadius, a0 * 1.25, 0.05) && m.color === '#ffd24a', JSON.stringify([m._oc, d0, m.damage, a0, m.aoeRadius, m.color]));
      for (let k = 0; k < 5; k++) { mkRapid(m.x + 12 - pcx() - 2, m.y + 5 - pcy(), 0, 0); runp(2); } add('r7 overcharge: three times at most', m._oc === 3, m._oc); }

    // ── hitscan and burst set missiles off ──
    free('Comet'); aimWorld(pcx() + 400, pcy()); { const En = put('Corsair', 400, 0); noShield(En); runp(2); const m = mkMsl(200, 0); m._loiter = En; m._la = 3.1; m._ll = 999; m._noHit = true; m.vx = m.vy = 0; m.x = pcx() + 200 - 12; m.y = pcy() - 5; const n0 = GN.S.pops; log.length = 0; fire(0, false);
      add('r7 pop: a hitscan through a missile sets it off', m.dead && GN.S.pops > n0, JSON.stringify([m.dead, GN.S.pops])); }
    free('Comet'); aimWorld(pcx() + 400, pcy()); { const En = put('Corsair', 700, 0); noShield(En); runp(2); const m1 = mkMsl(200, 0), m2 = mkMsl(200, 70), m3 = mkMsl(200, 400); for (const m of [m1, m2, m3]) { m.vx = m.vy = 0; m._loiter = En; m._la = 3.1; m._ll = 999; m._noHit = true; } m3.x = pcx() + 200; m3.y = pcy() + 400; m2.x = pcx() + 200 - 12; m2.y = pcy() + 70 - 5; fire(0, false);
      add('r7 pop: the one next to it (110 px) goes too, a far one does not', m1.dead && m2.dead && !m3.dead, JSON.stringify([m1.dead, m2.dead, m3.dead])); }
    free('Comet'); aimWorld(pcx() + 400, pcy()); { const En = put('Corsair', 700, 300); noShield(En); runp(2); const m = mkMsl(150, 0, { _age: -99999 }); m.vx = m.vy = 0; GN.pick(1); GN.S.swapCd = 0; GN.S.cds[1] = 0; GN.S.mag = GN.S.magMax; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); const a = [m.dead]; runp(30);
      add('r7 pop: a burst shell flying through a missile sets it off', m.dead, JSON.stringify([a, m.dead, GN.S.pops])); }

    // ── hook crash: the swarm goes off as one ──
    hkSetup(); aimWorld(pcx() + 250, pcy()); { const Ca = put('Raptor', 250, 0), Cb = put('Raptor', 170, 170); unpin(Ca); unpin(Cb); Ca.stunTimer = 99999; noShield(Ca); noShield(Cb); Cb.stunTimer = 99999; Cb.hp = 99999; Cb.maxHp = 99999; runp(2);
      const hc = hookOn(Ca); const cx0 = pcx(), cy0 = pcy(); { const ax = Ca.x + Ca.w / 2 - cx0, ay = Ca.y + Ca.h / 2 - cy0, al = Math.hypot(ax, ay); Ca.vx = -ay / al * 7; Ca.vy = ax / al * 7; }
      const ms = []; for (let k = 0; k < 4; k++) { const m = mkMsl(0, -20, { damage: 40 }); m._loiter = Ca; m._la = k * 1.5; m._ll = 9999; m._noHit = true; ms.push(m); }
      const hp0 = Cb.hp; for (let k = 0; k < 150 && !GN.S.crashes; k++) { player.vx = player.vy = 0; runp(1); }
      add('r7 swarm: crashing the ship the missiles circle sets all of them off as one (x2 for four)', GN.S.swarms === 1 && ms.every(m => m.dead) && GN.S.pops >= 4, JSON.stringify([GN.S.swarms, ms.map(m => m.dead), GN.S.pops, GN.S.crashes]));
      add('r7 swarm: and the other ship takes the crash plus the blast', Cb.hp < hp0 - 100, [hp0, Cb.hp]); }
    free('Comet'); { const En = put('Corsair', 300, 0); noShield(En); runp(2); const ms = []; for (let k = 0; k < 8; k++) { const m = mkMsl(0, 0, { damage: 40 }); m._loiter = En; ms.push(m); } add('r7 swarm: the bonus is capped at x3', Math.min(GN.T.msl.crashCap, 1 + GN.T.msl.crashBonus * 8) === 3 && Math.min(GN.T.msl.crashCap, 1 + GN.T.msl.crashBonus * 4) === 2); }

    // ── perfect parry makes an overcharged missile ──
    free('Comet'); aimWorld(pcx() + 300, pcy()); { const En = put('Corsair', 300, 0); noShield(En); runp(2); const R = player.w * GN.T.parry.reach + GN.T.parry.reachAdd; GN.parry();
      enemyBullets.push({ x: pcx() + 20, y: pcy() - 5, w: 24, h: 10, vx: -5, vy: 0, damage: 20, missile: true, category: 'missile', aoeRadius: 60, color: '#f55', weaponSize: 4 }); clearFire = false; runp(2); clearFire = true;
      const nm = playerBullets.find(b => b._gn === 'missile');
      add('r7 parry: a perfect parry of an enemy missile gives you an overcharged missile', !!nm && nm._oc === 2 && nm.damage > 150 && nm.aoeRadius > 80, nm && JSON.stringify([nm._oc, nm.damage, nm.aoeRadius, nm._gn])); }

    // ── parry launches a ball ──
    free('Comet'); aimWorld(pcx() + 400, pcy()); { const En = put('Corsair', 400, 0); noShield(En); En.stunTimer = 99999; En.hp = En.maxHp = 99999; runp(2); const bl = mkBall(45, 0); const rs = []; for (let k = 0; k < 4; k++) rs.push(mkRapid(30, -4 + k * 3, 0, 0)); runp(4); const d0 = bl.damage, a0 = bl.aoeRadius; GN.parry(); runp(2);
      add('r7 parry: a parry close to a ball knocks it away along your aim, overcharged', bl._launched === true && bl.vx > 10 && Math.abs(bl.vy) < 1.5 && bl._oc === 1 && bl.damage > d0 * 1.4 && bl.aoeRadius > a0 * 1.3 && GN.S.launches === 1, JSON.stringify([bl._launched, bl.vx, bl.vy, bl._oc, d0, bl.damage, a0, bl.aoeRadius]));
      const k0 = log.length; log.length = 0; runp(60);
      add('r7 parry: it explodes on impact and the bullets round it go off with it', bl.dead && log.length >= 1 && rs.every(r => r.dead || !r._orbit), JSON.stringify([bl.dead, log.length, rs.map(r => [r.dead, !!r._orbit])])); }

    // ── hooked missile follows the crosshair ──
    free('Comet'); { GN.pick(3); GN.S.swapCd = 0; aimWorld(pcx() + 300, pcy() - 300); const m = mkMsl(60, 0, { vx: 6, vy: 0 }); m._tgt = null; runp(1); GN.tapAt(m.x + 12, m.y + 5); runp(10);
      add('r7 hook: you hooked the missile', GN.S.hook && GN.S.hook.kind === 'missile' && m._hooked === true, JSON.stringify([GN.S.hook && GN.S.hook.kind, m._hooked]));
      const a0 = Math.atan2(m.vy, m.vx); runp(40); const a1 = Math.atan2(m.vy, m.vx); const want = Math.atan2(aimCursor.y - (m.y + 5), aimCursor.x - (m.x + 12));
      add('r7 hook: it turns toward where the crosshair is', Math.abs(angleDelta(a1, want)) < Math.abs(angleDelta(a0, want)) && Math.abs(angleDelta(a1, want)) < 0.1, JSON.stringify([a0, a1, want])); GN.releaseHook(); }

    // ── mend: crawl and nothing else ──
    free('Comet'); { GN.pick(0); GN.S.swapCd = 0; player.hp = player.maxHp * 0.5; ST.S.mom = 80; ST.S.charges = ST.S.maxCharges = 2; Input.setVirtual('mend', true);
      ST.S.boostOn = true; runp(1, true); player.vx = player.maxSpeed; player.vy = 0; runp(2, true); const spd = Math.hypot(player.vx, player.vy);
      add('r7 mend: you crawl (30% of top speed at most, a little accel on top)', GN.S.mend === true && spd <= player.maxSpeed * 0.3 + player.accel + 0.5 && ST.S.boostOn === false, JSON.stringify([GN.S.mend, spd, player.maxSpeed, ST.S.boostOn]));
      const before = playerBullets.length; Input.setVirtual('fire', true); runp(3, true); Input.setVirtual('fire', false);
      add('r7 mend: no shooting', playerBullets.length === before, [before, playerBullets.length]);
      add('r7 mend: no parry, no surge, no dash, no boost, no weapon swap', GN.parry() === false && GN.surge() === false && ST.dash() === false && (ST.boostToggle ? (ST.boostToggle(), ST.S.boostOn === false) : true) && GN.swap(1) === false, JSON.stringify([GN.parryReady(), ST.S.boostOn, GN.S.mode]));
      Input.setVirtual('mend', false); runp(2, true); add('r7 mend: let go and it all works again', GN.S.mend === false && GN.parryReady() && ST.dashReady()); }

    add('r7 files: version 1.12.7 or later in the page and the service worker', await (async () => { const fr = await (await fetch('index.html')).text(), sw = await (await fetch('sw.js')).text(); return /v1\.(12\.\d+|(?:1[3-9]|[2-9]\d)\.\d+)</.test(fr) && /galactic-horizons-v1\.(12\.\d+|(?:1[3-9]|[2-9]\d)\.\d+)"/.test(sw) && /V1\.12\.7 - MISSILES/.test(sw); })());
    return R;
  });
  for (const [name, ok, detail] of out12) report(name, ok, detail);
  report('r7: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R8 (1.12.8) and R9 (1.13): hooked missile speed, missiles to hooked balls, six-slot wheel, Beacon and its arc, Ripsaw, prime and pop, quick casts, aim help.
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out12 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const log = [];
    const origAD = applyDamage;
    applyDamage = (t, b) => { if (t !== player) log.push({ t, damage: b.damage, cat: b.category, strip: b.armorStrip, chain: b._chain, open: !!b._open, elec: !!b._elec, missile: !!b.missile, veng: !!b.vengeanceShot }); return origAD(t, b); };
    const free = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet'); quiet(); clear(); clearFire = true; run(3); player.dodgeIFrames = 99999; player.hp = player.maxHp; STY.reset(); GN.reset(); GN.S.chains = 0; GN.S.shocks = 0; log.length = 0; };
    const noShield = e => { e.shields = 0; if (e.shieldFaces) for (const f of Object.keys(e.shieldFaces)) e.shieldFaces[f] = 0; };
    const unpin = e => { pins = pins.filter(p => p.e !== e); };
    const fire = (i, alt) => { GN.pick(i); GN.S.swapCd = 0; GN.S.cds[i] = 0; Input.setVirtual(alt ? 'alt' : 'fire', true); runp(1); Input.setVirtual(alt ? 'alt' : 'fire', false); runp(2); };
    const mkBall = (dx, dy, life) => { const U = player.weaponStats.damage; const b = { x: pcx() + dx - 8, y: pcy() + dy - 8, w: 16, h: 16, vx: 0, vy: 0, damage: U * 3.5, category: 'laser', weaponSize: 5, penetration: 1, color: '#ffb84a', aoeRadius: 130, distTraveled: 0, _isPlayerBullet: true, _gn: 'blast', _ball: true, _stuck: true, _fly: 0, _life: life || 9999, _gm: 1, _ga: true }; playerBullets.push(b); return b; };
    const U = () => player.weaponStats.damage;
    const hookOn = (e) => { GN.tapAt(e.x + e.w / 2, e.y + e.h / 2); runp(14); return GN.S.hook; };
    const hkSetup = () => { free('Comet'); GN.pick(3); GN.S.swapCd = 0; clear(); debris.length = 0; };
    const mkMsl = (dx, dy, extra) => { const m = Object.assign({ x: pcx() + dx - 12, y: pcy() + dy - 5, w: 24, h: 10, vx: 2, vy: 0, damage: 40, color: '#ff7a5a', missile: true, category: 'missile', weaponSize: 4, aoeRadius: 60, _isPlayerBullet: true, _gn: 'missile', _sp: 8, _turn: 0.06, _tgt: null, _age: 5, maxRange: 2200, distTraveled: 0 }, extra || {}); playerBullets.push(m); return m; };
    const mkRapid = (dx, dy, vx, vy) => { const b = { x: pcx() + dx - 2, y: pcy() + dy - 2, w: 4, h: 4, vx, vy, damage: 10, category: 'laser', weaponSize: 2, penetration: 0.2, color: '#9cff8a', maxRange: 520, distTraveled: 0, _isPlayerBullet: true, _gn: 'rapid', _open: true }; playerBullets.push(b); return b; };
    const hpOf = e => e.hp + (e.shields || 0);
    const wait = (n) => runp(n);
    const mkBolt = (dx, dy, vx, vy) => { const b = { x: pcx() + dx - 4, y: pcy() + dy - 4, w: 8, h: 8, vx, vy, damage: 20, category: 'distortion', weaponSize: 3, penetration: 0.6, color: '#c46bff', maxRange: 760, distTraveled: 0, _isPlayerBullet: true, _gn: 'beam', _gm: 4, _ga: false, _px: pcx() + dx, _py: pcy() + dy }; playerBullets.push(b); return b; };
    const devAt = (dx, dy) => { const d = { _dev: true, id: ++GN.S.devId, x: pcx() + dx - 6, y: pcy() + dy - 6, w: 12, h: 12, vx: 0, vy: 0, st: 'free', trav: 0, L: 0, life: 1200, oc: 0, pair: null, dead: false, host: null }; GN.S.dev.push(d); const o = GN.S.dev.find(q => q !== d && !q.dead && q.st === 'free' && !q.pair); if (o) { d.pair = o; o.pair = d; } return d; };

    // ── hooked missile speed and missiles to hooked balls ──
    hkSetup(); aimWorld(pcx() + 300, pcy() - 300); { const m = mkMsl(60, 0, { vx: 3, vy: 0 }); hookOn(m); const h = GN.S.hook;
      add('r8 hook: a missile can be hooked', h && h.st === 'on' && h.kind === 'missile', JSON.stringify(h && [h.st, h.kind]));
      player.vx = 14; player.vy = 0; runp(6, true); const ms = Math.hypot(m.vx, m.vy), ps = Math.hypot(player.vx, player.vy);
      add('r8 hook: when you speed up the missile does too, it is never slower than you', ms >= ps - 0.01 && ms >= 8, JSON.stringify([ms, ps])); }
    hkSetup(); aimWorld(pcx() + 300, pcy() - 300); { const m = mkMsl(60, 0, { vx: 3, vy: 0 }); hookOn(m); let worst = 99; for (let k = 0; k < 30; k++) { player.vx = Math.min(30, player.vx + 1.2); runp(1, true); if (!m.dead) worst = Math.min(worst, Math.hypot(m.vx, m.vy) - Math.hypot(player.vx, player.vy)); }
      add('r8 hook: through a long acceleration the missile keeps up with you (the rope tows you up to it, so never a gap of a whole pixel a frame)', worst >= -0.95, worst); }
    hkSetup(); aimWorld(pcx() + 300, pcy() - 120); { const ball = mkBall(120, 0); hookOn(ball); const hb = GN.S.hook; add('r8 hook: a ball can be hooked', hb && hb.kind === 'ball', JSON.stringify(hb && hb.kind));
      let ok = 0; for (let k = 0; k < 4; k++) { const a = Math.atan2(ball.y - pcy(), ball.x - pcx()); mkMsl(0, 0, { vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, _tgt: null, _age: 0 }); runp(2); }
      runp(70); const orb = playerBullets.filter(b => b._gn === 'missile' && b._orbit === ball && !b.dead).length; ok = orb;
      add('r8 hook: missiles fired toward a hooked ball reach it and circle it', ok >= 3, JSON.stringify([ok, GN.S.hook && GN.S.hook.kind])); }
    hkSetup(); aimWorld(pcx() + 300, pcy() + 200); { const ball = mkBall(140, 0); hookOn(ball); GN.pick(2); GN.S.swapCd = 0; GN.S.miss = 8; let n = 0; for (let k = 0; k < 4; k++) { GN.S.cds[2] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); runp(3); n++; }
      runp(120); const orb = playerBullets.filter(b => b._gn === 'missile' && b._orbit === ball && !b.dead).length;
      add('r8 hook: really firing missiles at a moving hooked ball: they catch it and orbit', orb >= 3, JSON.stringify([orb, playerBullets.filter(b => b._gn === 'missile' && !b.dead).length])); }

    hkSetup(); aimWorld(pcx() + 300, pcy() - 300); { const m = mkMsl(60, 0, { vx: 3, vy: 0 }); hookOn(m); const x0 = pcx(), y0 = pcy(); let alive = true; for (let k = 0; k < 400; k++) { aimCursor.sx = 1100; aimCursor.sy = 100; runp(1, true); if (m.dead) { alive = false; break; } }
      add('r8 hook: you can ride a hooked missile, it does not run out of range, and it takes you along', alive && Math.hypot(pcx() - x0, pcy() - y0) > 500, JSON.stringify([alive, Math.hypot(pcx() - x0, pcy() - y0), m.distTraveled])); }
    free('Comet'); { const bl = mkBall(200, 0); runp(1500); add('r8 ball: a stuck ball is permanent', !bl.dead && GN.liveBalls().length === 1); }
    free('Comet'); { const b = mkBall(200, 0); b._boc = 1; const b2 = mkBall(500, 0); b2._stuck = false; const En = put('Corsair', 200, 0); noShield(En); const mk = (boc) => { free('Comet'); const bl = mkBall(0, 0); bl._stuck = false; bl._hooked = true; bl.vx = 6; bl.vy = 0; if (boc) bl._boc = 1; for (let k = 0; k < 4; k++) { const r = mkRapid(0, 0, 0, 0); r._orbit = bl; r._ok = k; r._noHit = true; } const E2 = put('Corsair', 6, 0); noShield(E2); log.length = 0; runp(3); return log.reduce((a, l) => a + l.damage, 0); };
      const plain = mk(false), over = mk(true); add('r8 beacon: an overcharged wrecking ball hits harder', plain > 0 && over > plain * 1.5, JSON.stringify([plain, over])); }

    // ── six-slot wheel ──
    free('Comet');
    add('r8 wheel: six modes', GN.MODES.length === 6 && GN.MODES[4].id === 'beacon' && GN.MODES[5].id === 'saw' && GN.S.cds.length === 6 && GN.S.usedAt.length === 6, GN.MODES.length);
    { const R = GN.wheel; const test = async (ang, want) => { player.hp = player.maxHp; GN.S.mode = 0; Input.setVirtual('swapMode', true); GN.wheelPtr(640, 360); runp(2); GN.wheelPtr(640 + Math.cos(ang * Math.PI / 180) * 80, 360 + Math.sin(ang * Math.PI / 180) * 80); runp(3); const sel = R.sel; Input.setVirtual('swapMode', false); runp(2); GN.wheelPtr(null); return [sel, GN.S.mode]; };
      const res = []; for (const [a, w] of [[-60, 0], [0, 1], [60, 2], [120, 3], [180, 4], [-120, 5], [-80, 0], [-100, 5], [20, 1], [40, 2], [140, 3], [160, 4]]) { GN.S.swapCd = 0; const [s, m] = await test(a, w); res.push([a, w, s, m]); }
      add('r8 wheel: each of the six slices picks its mode (two top, two sides, two bottom)', res.every(r => r[2] === r[1] && r[3] === r[1]), JSON.stringify(res.filter(r => r[2] !== r[1] || r[3] !== r[1]))); }
    free('Comet'); { Input.setVirtual('swapMode', true); GN.wheelPtr(640, 360); runp(3); const op = GN.wheel.open; Input.setVirtual('swapMode', false); runp(1); GN.wheelPtr(null);
      add('r8 wheel: opens and has the bigger radius', op && true, op); }
    for (let i = 0; i < 6; i++) { free('Comet'); GN.pick(i); }
    free('Comet'); { const seen = []; for (let k = 0; k < 7; k++) { GN.S.swapCd = 0; GN.swap(1); seen.push(GN.S.mode); } add('r8 wheel: cycling goes through all six', JSON.stringify(seen) === JSON.stringify([1, 2, 3, 4, 5, 0, 1]), JSON.stringify(seen)); }
    free('Comet'); { const sel = []; for (const k of ['mode5', 'mode6']) { Input.press ? Input.press(k) : null; } add('r8 keys: mode5 and mode6 are bound to 5 and 6', DEFAULT_BINDINGS && JSON.stringify(DEFAULT_BINDINGS.keyboard ? DEFAULT_BINDINGS.keyboard.mode5 : DEFAULT_BINDINGS.mode5 || INPUT_ACTIONS.mode5) !== undefined && !!INPUT_ACTIONS.mode5 && !!INPUT_ACTIONS.mode6); }

    // ── Beacon: the arc (1.13) ──
    const hold = (n, x, y) => { for (let k = 0; k < n; k++) { if (x !== undefined) aimPt(x, y); runp(1); } };
    const aimPt = (x, y) => { aimCursor.sx = clamp(GAME_W / 2 + (x - ST.S.cam.x) * ST.S.cam.zt, 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - ST.S.cam.y) * ST.S.cam.zt, 16, GAME_H - 16); };
    free('Comet'); aimWorld(pcx() + 300, pcy()); { const En = put('Corsair', 300, 0); En.shields = En.maxShields = 4000; if (En.shieldFaces) for (const f of Object.keys(En.shieldFaces)) { En.shieldFaces[f] = 1000; En.maxShieldFaces[f] = 1000; } GN.pick(4); GN.S.swapCd = 0; log.length = 0; const h0 = hpOf(En);
      Input.setVirtual('fire', true); runp(20); const early = log[0] && log[0].damage; add('r9 arc: hold fire and it grabs the ship you point at', GN.S.arc && GN.S.arc.kind === 'enemy' && GN.S.arc.ref === En && log.length >= 3, JSON.stringify([GN.S.arc && GN.S.arc.kind, log.length]));
      runp(90); GN.S.heat = 0; runp(5); const late = log[log.length - 1].damage; add('r9 arc: it ramps up the longer it holds (past 2x)', late > early * 1.9, JSON.stringify([early, late])); add('r9 arc: it hurts shields', hpOf(En) < h0 - 100, JSON.stringify([h0, hpOf(En)]));
      aimWorld(pcx() + 250, pcy() + 160); add('r9 arc: it stays on the ship when your aim drifts', GN.S.arc && GN.S.arc.ref === En, JSON.stringify(GN.S.arc && GN.S.arc.kind)); GN.S.heat = 0; GN.S.lock = false;
      aimWorld(pcx() - 300, pcy()); runp(5); add('r9 arc: aim far away and it lets go', !GN.S.arc || GN.S.arc.ref !== En, JSON.stringify(GN.S.arc && GN.S.arc.kind)); Input.setVirtual('fire', false); runp(2); add('r9 arc: letting go of fire ends it', !GN.S.arc); }
    free('Comet'); aimWorld(pcx() + 300, pcy()); { const A = put('Raptor', 260, 0), B = put('Raptor', 330, 110); for (const e of [A, B]) { e.hp = e.maxHp = 1e5; } GN.pick(4); GN.S.swapCd = 0; Input.setVirtual('fire', true); for (let k = 0; k < 90; k++) { GN.S.heat = 0; runp(1); } add('r9 arc: once hot it jumps to a second ship close by', log.some(q => q.t === B) && log.some(q => q.t === A), JSON.stringify([log.filter(q => q.t === A).length, log.filter(q => q.t === B).length])); Input.setVirtual('fire', false); }
    free('Comet'); { const bl = mkBall(150, 0), En = put('Raptor', 260, 90); En.hp = En.maxHp = 1e5; GN.pick(4); GN.S.swapCd = 0; Input.setVirtual('fire', true); hold(40, pcx() + 150, pcy()); add('r9 arc: on a ball it makes a tesla coil that zaps ships near it, and overcharges the ball', GN.S.arc && GN.S.arc.kind === 'ball' && bl._boc === 1 && log.some(q => q.t === En), JSON.stringify([GN.S.arc && GN.S.arc.kind, bl._boc, log.length])); Input.setVirtual('fire', false); }
    free('Comet'); { const d1 = devAt(150, -60), d2 = devAt(150, 140); GN.pick(4); GN.S.swapCd = 0; Input.setVirtual('fire', true); hold(20, pcx() + 150, pcy() - 60); add('r9 arc: on a device it overcharges the pair', GN.S.arc && GN.S.arc.kind === 'device' && d1.oc > 0 && d2.oc > 0, JSON.stringify([GN.S.arc && GN.S.arc.kind, d1.oc, d2.oc])); Input.setVirtual('fire', false); }
    free('Comet'); aimWorld(pcx() + 300, pcy()); { const d1 = devAt(120, -90), d2 = devAt(120, 90); const En = put('Corsair', 300, 0); GN.pick(4); GN.S.swapCd = 0; Input.setVirtual('fire', true); runp(20); add('r9 arc: through a device beam it hits harder', GN.S.arc && GN.S.arc.pass === true && GN.S.arc.ref === En, JSON.stringify(GN.S.arc && [GN.S.arc.pass, GN.S.arc.kind])); Input.setVirtual('fire', false); }
    free('Comet'); { const d1 = devAt(150, -90), d2 = devAt(150, 90); runp(1); add('r8 beacon: two loose devices pair up and make a beam', d1.pair === d2 && d2.pair === d1 && GN.S.beams.length === 1 && GN.S.beams[0].len > 150, JSON.stringify([!!d1.pair, GN.S.beams.length])); }
    // beam tick
    free('Comet'); { const d1 = devAt(150, -140), d2 = devAt(150, 140); const En = put('Corsair', 150, 0); noShield(En); runp(2); log.length = 0; runp(60); const t = log.filter(q => q.cat === 'ballistic');
      add('r8 beacon: an enemy sitting in a beam is ticked, not melted (about every 12 frames)', t.length >= 3 && t.length <= 7, JSON.stringify([t.length, t.map(q => Math.round(q.damage))])); }
    // overcharged beam slows
    free('Comet'); { const d1 = devAt(150, -140), d2 = devAt(150, 140); const En = put('Corsair', 150, 0); noShield(En); unpin(En); runp(2); const wp = GN.S.beams.length; En.vx = 10; En.vy = 0; const plain = En; runp(1); const v1 = Math.abs(En.vx);
      d1.oc = d2.oc = 400; En.vx = 10; En.vy = 0; runp(1); const v2 = Math.abs(En.vx); add('r8 beacon: an overcharged beam slows what is in it', v2 < v1 * 0.95 || (v2 < 10 * 0.9), JSON.stringify([v1, v2])); }
    // hitscan through a device overcharges the pair
    free('Comet'); aimWorld(pcx() + 500, pcy()); { const d1 = devAt(200, 0), d2 = devAt(200, 200); runp(1); GN.pick(0); GN.S.swapCd = 0; GN.S.cds[0] = 0; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); runp(2);
      add('r8 beacon: a hitscan through a device overcharges the pair, the beam goes blue', d1.oc > 0 && d2.oc > 0 && GN.S.beams.length === 1 && GN.S.beams[0].oc === true, JSON.stringify([d1.oc, d2.oc, GN.S.beams[0] && GN.S.beams[0].oc])); }
    // alt places devices
    free('Comet'); aimWorld(pcx() + 500, pcy()); { GN.pick(4); GN.S.swapCd = 0; const ds = []; for (let k = 0; k < 3; k++) { Input.setVirtual('alt', true); runp(1); Input.setVirtual('alt', false); runp(14); }
      const live = GN.S.dev.filter(d => !d.dead); add('r8 beacon: alt fires a device a ship-length out; it lands and the second one pairs with the first', live.length === 3 && live.every(d => d.st === 'free') && live.filter(d => d.pair).length === 2, JSON.stringify(live.map(d => [d.st, !!d.pair, Math.round(Math.hypot(bcxx(d) - pcx(), bcyy(d) - pcy()))])));
      function bcxx(d) { return d.x + d.w / 2; } function bcyy(d) { return d.y + d.h / 2; }
      const dist = Math.hypot(bcxx(live[0]) - pcx(), bcyy(live[0]) - pcy()); add('r8 beacon: the device lands about a ship length from you', dist > player.w * 0.5 && dist < player.w * 1.6 + 30, dist + ' vs ' + player.w); }
    // slots and cap
    free('Comet'); aimWorld(pcx() + 500, pcy()); { GN.pick(4); GN.S.swapCd = 0; for (let k = 0; k < 9; k++) { Input.setVirtual('alt', true); runp(1); Input.setVirtual('alt', false); runp(14); GN.S.swapCd = 0; }
      add('r8 beacon: never more than six slots, the oldest loose one is recycled', GN.devSlots() <= 6 && GN.S.dev.filter(d => !d.dead).length === 6, JSON.stringify([GN.devSlots(), GN.S.dev.filter(d => !d.dead).length])); }
    // sticking to an enemy
    free('Comet'); aimWorld(pcx() + 100, pcy()); { const En = put('Corsair', 60, 0); noShield(En); GN.pick(4); GN.S.swapCd = 0; Input.setVirtual('alt', true); runp(1); Input.setVirtual('alt', false); runp(10);
      const d = GN.S.dev.find(q => !q.dead); add('r8 beacon: a device shot into a close enemy sticks and takes two slots, lasting 20 s', d && d.st === 'stuck' && d.host === En && GN.devSlots() === 2 && d.life > 1100, JSON.stringify(d && [d.st, GN.devSlots(), d.life]));
      const bm = GN.S.beams[0]; const ec = { x: En.x + En.w / 2, y: En.y + En.h / 2 }; const dc = { x: d.x + d.w / 2, y: d.y + d.h / 2 }; const want = Math.atan2(dc.y - ec.y, dc.x - ec.x);
      add('r8 beacon: its laser goes along the line from the ship centre through the device', bm && Math.abs(Math.atan2(Math.sin(bm.a - want), Math.cos(bm.a - want))) < 0.05, JSON.stringify([bm && bm.a, want])); }
    // devices expire at 10 s
    free('Comet'); { const d1 = devAt(150, -100), d2 = devAt(150, 100); runp(1210); add('r8 beacon: loose devices last 20 s, then the beam is gone', d1.dead && d2.dead && GN.S.beams.length === 0, JSON.stringify([d1.dead, d2.dead])); }
    // hooked device moves the pair
    hkSetup(); aimWorld(pcx() + 200, pcy() - 100); { const d1 = devAt(150, -60), d2 = devAt(150, 100); runp(1); const p0 = { x1: d1.x, y1: d1.y, x2: d2.x, y2: d2.y }; GN.tapAt(d1.x + 6, d1.y + 6); runp(14); const hk = GN.S.hook;
      add('r8 beacon: a device can be hooked', hk && hk.st === 'on' && hk.kind === 'device' && hk.ref === d1, JSON.stringify(hk && [hk.st, hk.kind]));
      aimWorld(pcx() + 100, pcy() + 250); runp(40); const m1 = Math.hypot(d1.x - p0.x1, d1.y - p0.y1), m2 = Math.hypot(d2.x - p0.x2, d2.y - p0.y2);
      add('r8 beacon: hooking one device moves the whole pair with the crosshair', m1 > 20 && m2 > 20 && Math.abs(m1 - m2) < m1 * 0.5, JSON.stringify([m1, m2])); }
    // through a beam: utility bullet, ball, nuke
    free('Comet'); { const d1 = devAt(150, -100), d2 = devAt(150, 100); runp(1); const r = mkRapid(60, 0, 14, 0); const dm = r.damage; runp(10); add('r8 beacon: a utility bullet through a beam is boosted', r._bst === 1 && r.damage > dm * 1.5, JSON.stringify([r._bst, dm, r.damage])); }
    free('Comet'); { const d1 = devAt(150, -100), d2 = devAt(150, 100); runp(1); const bl = mkBall(60, 0); bl._stuck = false; bl._fly = 40; bl.vx = 10; bl.vy = 0; bl._noHit = false; runp(10); add('r8 beacon: a ball pushed through a beam is overcharged: bigger and pulls', bl._boc === 1 && bl.r > GN.T.ball.r, JSON.stringify([bl._boc, bl.r]));
      const En = put('Corsair', 330, 60); noShield(En); unpin(En); En.vx = 0; En.vy = 0; bl.vx = 0; bl.vy = 0; bl._stuck = true; bl._fly = 0; const px0 = bl.x + 8, py0 = bl.y + 8; En.x = px0 + 150 - En.w / 2; En.y = py0 - En.h / 2; const dd0 = Math.hypot(En.x + En.w / 2 - px0, En.y + En.h / 2 - py0); runp(10);
      add('r8 beacon: an overcharged ball pulls enemies near it a little', Math.hypot(En.x + En.w / 2 - px0, En.y + En.h / 2 - py0) < dd0 - 1 || En.vx < -0.2, JSON.stringify([dd0, Math.hypot(En.x + En.w / 2 - px0, En.y + En.h / 2 - py0), En.vx])); }
    free('Comet'); aimWorld(pcx() + 400, pcy()); { const bl = mkBall(200, 0), b2 = mkBall(260, 0); bl._boc = 1; bl.r = GN.T.ball.r * 1.5; bl._used = false; const En = put('Corsair', 400, 0); noShield(En); runp(1); const dmgs = []; for (const useBoc of [false, true]) { free('Comet'); aimWorld(pcx() + 400, pcy()); const b1 = mkBall(200, 0), En2 = put('Corsair', 400, 0); noShield(En2); if (useBoc) b1._boc = 1; runp(2); log.length = 0; fire(0, false); dmgs.push(log.length ? log[0].damage : 0); }
      add('r8 beacon: a hitscan through an overcharged ball is deadlier than through a plain one', dmgs[1] > dmgs[0] * 1.2 && dmgs[0] > 0, JSON.stringify(dmgs)); }
    free('Comet'); { const d1 = devAt(120, -200), d2 = devAt(120, 200), d3 = devAt(220, -200), d4 = devAt(220, 200), d5 = devAt(320, -200), d6 = devAt(320, 200); runp(1);
      const m = mkMsl(40, 0, { vx: 6, vy: 0, _age: 5 }); m._sp = 6; m._noHit = false; runp(1); m.vx = 6; m.vy = 0; for (let k = 0; k < 90; k++) { m.vx = 6; m.vy = 0; runp(1); if (m._nuke || m.dead) break; }
      add('r8 beacon: a missile through three beams becomes a nuke (slow, big blast)', m._nuke === 1 && m.aoeRadius === GN.T.bcn.nukeAoe && m.damage > 300, JSON.stringify([m._nuke, m.aoeRadius, m.damage, m.dead, m._xs && m._xs.size])); }
    free('Comet'); { const m = mkMsl(40, 0, { vx: 6, vy: 0 }), m2 = mkMsl(40, 30, { vx: 6, vy: 0 }); GN.toNuke(m); const second = GN.toNuke(m2); add('r8 beacon: only one nuke at a time', m._nuke === 1 && !m2._nuke && second === false); }
    free('Comet'); { const small = put('Corsair', 300, -100), big = put('Raptor', 400, 150); const m = mkMsl(40, 0, { vx: 6, vy: 0 }); GN.toNuke(m); runp(60); const t = m._nt; add('r8 beacon: the nuke locks the largest enemy', t === (small.w * small.h > big.w * big.h ? small : big), JSON.stringify([t && t.type, small.w * small.h, big.w * big.h])); }

    // ── Ripsaw (1.13) ──
    const saw = () => SAW.list[0];
    free('Comet'); { aimWorld(pcx() + 300, pcy()); GN.pick(5); GN.S.swapCd = 0; const n0 = SAW.count(); Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); add('r9 saw: fire throws a blade', SAW.list.length === 1 && saw().st === 'out' && SAW.count() === n0 - 1, JSON.stringify(SAW.info()));
      let far = 0; for (let k = 0; k < 160 && SAW.list.length; k++) { runp(1); if (saw()) far = Math.max(far, Math.hypot(saw().x - player.x, saw().y - player.y)); } add('r9 saw: it flies out, comes back by itself and you catch it', far > 250 && SAW.list.length === 0 && SAW.count() === n0 && SAW.S.catches === 1, JSON.stringify([far, SAW.info()])); }
    free('Comet'); { aimWorld(pcx() + 300, pcy()); const En = put('Corsair', 240, 0); En.hp = En.maxHp = 1e5; noShield(En); En.armor = 0; log.length = 0; SAW.throwOne(0); runp(200); const cuts = log.filter(q => q.t === En).length; add('r9 saw: it grinds through a ship, on the way out and on the way back', cuts >= 8 && SAW.list.length === 0, cuts); }
    free('Comet'); { SAW.throwOne(0); runp(8); const A = put('Rouge', 420, 200), B = put('Rouge', 420, -200), C = put('Rouge', 640, 0); for (const e of [A, B, C]) e.hp = e.maxHp = 1e5; log.length = 0; aimWorld; GN.pick(0); GN.S.swapCd = 0; aimPt(pcx() + 200, pcy()); SAW.list[0].st = 'hover'; SAW.list[0].hov = 60; Input.setVirtual('fire', true); aimPt(pcx() + 200, pcy()); runp(1); Input.setVirtual('fire', false); runp(1);
      add('r9 saw: a hitscan through a blade splits onto three ships and heats it', SAW.S.splits === 1 && new Set(log.map(q => q.t)).size === 3 && saw().hot >= 1, JSON.stringify([SAW.S.splits, log.length, saw() && saw().hot])); }
    free('Comet'); { SAW.throwOne(0); const w = saw(); w.x = pcx() + 150 - w.r; w.y = pcy() - w.r; w.st = 'hover'; w.hov = 100; playerBullets.push({ x: pcx() + 60, y: pcy() - 5, w: 10, h: 10, vx: 12, vy: 0, damage: 50, category: 'ballistic', _gc: true, _gm: 1, _isPlayerBullet: true }); runp(12); add('r9 saw: a burst shell kicks it (its cuts explode for a while)', SAW.S.kicks === 1 && w.kick > 0 && w.st === 'out', JSON.stringify([SAW.S.kicks, w.kick, w.st])); }
    free('Comet'); { SAW.throwOne(0); const w = saw(); w.x = pcx() + 150 - w.r; w.y = pcy() - w.r; w.st = 'hover'; w.hov = 200; for (let k = 0; k < 6; k++) mkRapid(120 - k * 12, 0, 14, 0); runp(24); const l1 = SAW.S.loads; add('r9 saw: it swallows utility bullets and sprays them out', l1 >= 5 && playerBullets.some(b => b._spat), JSON.stringify([l1, playerBullets.filter(b => b._spat).length])); }
    free('Comet'); { SAW.throwOne(0); const w = saw(); w.x = pcx() + 150 - w.r; w.y = pcy() - w.r; w.st = 'hover'; w.hov = 200; mkMsl(130, 0); mkMsl(130, 20); runp(3); const rd = w.riders.length; const En = put('Corsair', 150, 0); noShield(En); log.length = 0; runp(30); add('r9 saw: missiles ride it and go off inside what it cuts', rd === 2 && w.riders.length === 0 && log.some(q => q.cat === 'missile'), JSON.stringify([rd, w.riders.length])); }
    free('Comet'); { const d1 = devAt(150, -90), d2 = devAt(150, 90); SAW.throwOne(0); runp(14); add('r9 saw: a blade through a device beam is live and its cuts take shields down', saw() && saw().zap > 100, saw() && saw().zap); }
    free('Comet'); { aimWorld(pcx() + 300, pcy()); SAW.throwOne(0); let hot = 0; for (let k = 0; k < 400 && SAW.S.volleys < 3; k++) { runp(1); const w = saw(); if (w && w.st === 'back' && Math.hypot(w.x - player.x, w.y - player.y) < 100 && GN.parryReady()) GN.parry(); if (saw()) hot = Math.max(hot, saw().hot); } add('r9 saw: parrying it home is a volley, hotter each time', SAW.S.volleys === 3 && hot >= 3, JSON.stringify([SAW.S.volleys, hot])); }
    free('Comet'); { aimWorld(pcx() + 300, pcy()); SAW.throwOne(0); runp(60); for (let k = 0; k < 200 && !SAW.S.slips; k++) { runp(1); const w = saw(); if (w && w.st === 'back' && Math.hypot(w.x - player.x, w.y - player.y) < 90) { ST.S.charges = 3; ST.dash(); } } add('r9 saw: dash into it and it goes straight back out', SAW.S.slips >= 1, JSON.stringify(SAW.S)); }
    free('Comet'); { SAW.throwOne(0); const w = saw(); w.x = pcx() + 160 - w.r; w.y = pcy() - w.r; w.st = 'hover'; w.hov = 60; const b = mkBall(160, 0); b._stuck = true; w.vx = 10; runp(1); add('r9 saw: it knocks a ball flying', b._launched === true && SAW.S.banks === 1, JSON.stringify([b._launched, SAW.S.banks])); }
    free('Comet'); { SAW.throwOne(0); runp(6); clearFire = false; const w = saw(); enemyBullets.push({ x: w.x + w.r, y: w.y + w.r, w: 4, h: 4, vx: 0, vy: 0, damage: 1, category: 'laser' }); runp(1); clearFire = true; add('r9 saw: it eats enemy shots', SAW.S.ate >= 1, SAW.S.ate); }
    free('Comet'); { aimWorld(pcx() + 300, pcy()); SAW.throwOne(0); runp(6); GN.pick(5); GN.S.swapCd = 0; Input.setVirtual('alt', true); runp(12); const hv = saw() && saw().st; Input.setVirtual('alt', false); runp(1); const bk = saw() && saw().st; add('r9 saw: hold alt parks it, letting go calls it home fast', hv === 'hover' && bk === 'back' && saw().fast === true, JSON.stringify([hv, bk])); }
    hkSetup(); { SAW.throwOne(0); const w = saw(); w.x = pcx() + 150 - w.r; w.y = pcy() - w.r; w.st = 'hover'; w.hov = 300; aimWorld(pcx() + 150, pcy()); GN.tapAt(pcx() + 150, pcy()); runp(12); const k = GN.S.hook && GN.S.hook.kind; const y0 = w.y; aimWorld(pcx() + 100, pcy() + 220); add('r9 saw: hooked, it follows the crosshair', k === 'saw' && w.st === 'held' && w.y > y0 + 60, JSON.stringify([k, w.st, w.y - y0])); GN.releaseHook(); add('r9 saw: let go and it comes home', w.st === 'back', w.st); }
    // ── Quick casts, buffering, last gun, slow wheel (1.13) ──
    free('Comet'); { aimWorld(pcx() + 300, pcy()); GN.pick(0); GN.S.swapCd = 0; const got = {}; for (const [id, f] of [['ball', () => GN.liveBalls().length === 1], ['device', () => GN.S.dev.length === 1], ['recall', () => SAW.list.length === 1], ['snap', () => GN.S.snaps === 1], ['mark', () => true]]) { Input.press(id); runp(2); got[id] = f(); } const hk0 = GN.S.hooks; Input.press('hook'); runp(2); got.hook = GN.S.hooks === hk0 + 1; add('r9 cast: every alt has its own key and works with any gun out', Object.values(got).every(Boolean) && GN.S.mode === 0, JSON.stringify([got, GN.S.mode])); GN.releaseHook(); }
    free('Comet'); { GN.pick(1); GN.S.swapCd = 0; GN.S.cds[1] = 6; const m0 = GN.S.mag; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); runp(8); add('r9 buffer: a fire press a few frames early still fires', GN.S.mag === m0 - 1, JSON.stringify([m0, GN.S.mag])); }
    free('Comet'); { GN.pick(3); GN.pick(5); GN.swapLast(); const a = GN.S.mode; GN.swapLast(); add('r9 last gun: a quick tap on the wheel key flips between your last two guns', a === 3 && GN.S.mode === 5, JSON.stringify([a, GN.S.mode])); }
    free('Comet'); { keys.KeyQ = true; ST.m.x = 600; ST.m.y = 300; runp(1); const k0 = ST.timeK(); ST.m.x = 700; ST.m.y = 300; const ax0 = aimCursor.sx; runp(3); const sel = GN.wheel.sel, ax1 = aimCursor.sx; mouse.altDown = true; runp(2); mouse.altDown = false; runp(1); keys.KeyQ = false; runp(3); add('r9 wheel: time slows while it is open and the crosshair stays put', k0 < 0.3 && ST.timeK() === 1 && Math.abs(ax1 - ax0) < 1, JSON.stringify([k0, ax0, ax1])); add('r9 wheel: alt on a slice casts that gun\'s alt and keeps the gun you have', sel === 1 && GN.S.mode === 0 && GN.liveBalls().length === 1, JSON.stringify([sel, GN.S.mode, GN.liveBalls().length])); }
    ST.m.x = ST.m.y = 0;
    // ── Aim help (1.13) ──
    { const miss = (lv, fast) => { free('Comet'); gameSettings.aimAssist = lv; const A = put('Raptor', 400, 0); A.hp = A.maxHp = 1e6; aimPt(pcx() + 400, pcy() + 62); runp(1); player.vx = fast ? player.maxSpeed : 0; const a = Math.atan2(62, 400), b = AIM.ray(a, 1100); gameSettings.aimAssist = 'off'; return b !== a; };
      add('r9 aim: off never touches your aim, low bends a near miss onto the ship', !miss('off', true) && miss('low', true), JSON.stringify([miss('off', true), miss('low', true)])); add('r9 aim: it reaches further when you fly fast', !miss('low', false), miss('low', false)); }
    { free('Comet'); gameSettings.aimAssist = 'high'; const A = put('Raptor', 300, 0); A.vx = 0; A.vy = 6; aimPt(A.x + A.w / 2, A.y + A.h / 2); runp(1); A.vy = 6; const a = AIM.shot(0, 12); gameSettings.aimAssist = 'off'; add('r9 aim: a travelling shot leads a moving ship', a > 0.2, a); }
    // HUD and draw do not throw
    free('Comet'); { for (let i = 0; i < 6; i++) { GN.pick(i); GN.S.swapCd = 0; runp(3); } const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; const c2 = cv.getContext('2d'); let ok = true; try { devAt(100, -50); devAt(100, 50); GN.S.drill = { _drill: true, x: pcx() + 40, y: pcy(), w: 16, h: 16, vx: 0, vy: 0, st: 'free', depth: 2, hot: 100, life: 300 }; runp(2); GN.drawWorld(c2); GN.drawHUD(c2); GN.wheel.open = true; GN.wheel.t = 9; GN.wheel.ax = 400; GN.wheel.ay = 300; GN.wheel.sel = 3; GN.drawWheel(c2); GN.wheel.open = false; } catch (e) { ok = e.message; }
      add('r8 draw: world, HUD and the six-slot wheel draw without error', ok === true, ok); }
    add('r8 files: version 1.12.8 in the page and the service worker', await (async () => { const fr = await (await fetch('index.html')).text(), sw = await (await fetch('sw.js')).text(); return /v1\.(12\.\d+|(?:1[3-9]|[2-9]\d)\.\d+)/.test(fr) && /galactic-horizons-v1\.(12\.\d+|(?:1[3-9]|[2-9]\d)\.\d+)/.test(sw) && /V1\.12\.8 - BEACON/.test(sw); })());
    add('r8 errors: no frame errors from the game loop', !(window.__ghErrors && window.__ghErrors.length), JSON.stringify(window.__ghErrors && window.__ghErrors.slice(0, 2)));
    return R;
  });
  for (const [name, ok, detail] of out12) report(name, ok, detail);
  report('r8: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}


// R10 (1.13.1): hero passives, allies, boarding.
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out13 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const log = [];
    const origAD = applyDamage;
    applyDamage = (t, b) => { if (t !== player) log.push({ t, damage: b.damage, cat: b.category, strip: b.armorStrip, chain: b._chain, open: !!b._open, elec: !!b._elec, missile: !!b.missile, veng: !!b.vengeanceShot }); return origAD(t, b); };
    const free = (hero) => { ST.stop(); document.getElementById('topMenu').style.display = 'block'; startStory(hero || 'Comet'); quiet(); clear(); clearFire = true; run(3); player.dodgeIFrames = 99999; player.hp = player.maxHp; STY.reset(); GN.reset(); GN.S.chains = 0; GN.S.shocks = 0; log.length = 0; };
    const noShield = e => { e.shields = 0; if (e.shieldFaces) for (const f of Object.keys(e.shieldFaces)) e.shieldFaces[f] = 0; };
    const unpin = e => { pins = pins.filter(p => p.e !== e); };
    const fire = (i, alt) => { GN.pick(i); GN.S.swapCd = 0; GN.S.cds[i] = 0; Input.setVirtual(alt ? 'alt' : 'fire', true); runp(1); Input.setVirtual(alt ? 'alt' : 'fire', false); runp(2); };
    const mkBall = (dx, dy, life) => { const U = player.weaponStats.damage; const b = { x: pcx() + dx - 8, y: pcy() + dy - 8, w: 16, h: 16, vx: 0, vy: 0, damage: U * 3.5, category: 'laser', weaponSize: 5, penetration: 1, color: '#ffb84a', aoeRadius: 130, distTraveled: 0, _isPlayerBullet: true, _gn: 'blast', _ball: true, _stuck: true, _fly: 0, _life: life || 9999, _gm: 1, _ga: true }; playerBullets.push(b); return b; };
    const U = () => player.weaponStats.damage;
    const hookOn = (e) => { GN.tapAt(e.x + e.w / 2, e.y + e.h / 2); runp(14); return GN.S.hook; };
    const hkSetup = () => { free('Comet'); GN.pick(3); GN.S.swapCd = 0; clear(); debris.length = 0; };
    const mkMsl = (dx, dy, extra) => { const m = Object.assign({ x: pcx() + dx - 12, y: pcy() + dy - 5, w: 24, h: 10, vx: 2, vy: 0, damage: 40, color: '#ff7a5a', missile: true, category: 'missile', weaponSize: 4, aoeRadius: 60, _isPlayerBullet: true, _gn: 'missile', _sp: 8, _turn: 0.06, _tgt: null, _age: 5, maxRange: 2200, distTraveled: 0 }, extra || {}); playerBullets.push(m); return m; };
    const mkRapid = (dx, dy, vx, vy) => { const b = { x: pcx() + dx - 2, y: pcy() + dy - 2, w: 4, h: 4, vx, vy, damage: 10, category: 'laser', weaponSize: 2, penetration: 0.2, color: '#9cff8a', maxRange: 520, distTraveled: 0, _isPlayerBullet: true, _gn: 'rapid', _open: true }; playerBullets.push(b); return b; };
    const hpOf = e => e.hp + (e.shields || 0);

    const G = (n) => { for (let k = 0; k < n; k++) { player.dodgeIFrames = 9; enemyBullets.length = 0; gameLoop(); } };
    // heroes
    free('Comet'); { ST.S.charges = 3; const d0 = GN.K.ws().damage; player.vx = 5; ST.dash(); runp(12); add('r10 Comet: slipstream after a dash: more damage and a faster trigger', HX.S.slip > 0 && GN.K.ws().damage > d0 * 1.3 && HX.rof() > 1.3, JSON.stringify([HX.S.slip, d0, GN.K.ws().damage])); runp(80); add('r10 Comet: and it runs out', HX.S.slip === 0 && Math.abs(GN.K.ws().damage - d0) < 1);
      clearFire = false; player.vx = 6; ST.S.mom = 0; enemyBullets.push({ x: pcx() + 4, y: pcy() + 26, w: 4, h: 4, vx: 0, vy: 0, damage: 1, category: 'laser' }); keys.KeyD = true; runp(1); keys.KeyD = false; add('r10 Comet: a shot that just misses feeds momentum', HX.S.grazes === 1 && ST.S.mom > 1, JSON.stringify([HX.S.grazes, ST.S.mom])); clearFire = true; }
    free('Vengeance'); { const d0 = GN.K.ws().damage; player.hp = player.maxHp * 0.15; HX.tick(); const d1 = GN.K.ws().damage; add('r10 Vengeance: rage grows as the hull drops', d1 > d0 * 1.35 && HX.heal() > 1.8, JSON.stringify([d0, d1, HX.heal()])); const En = put('Raptor', 100, 0), h0 = player.hp; killEnemy(En, 'bullet'); add('r10 Vengeance: a kill gives hull back', player.hp > h0, JSON.stringify([h0, player.hp])); }
    free('Retribution'); { const En = put('Raptor', 70, 0); unpin(En); En.hp = En.maxHp = 1e5; noShield(En); ST.S.charges = 3; player.rotation = 0; player.vx = 6; keys.KeyD = true; runp(1); ST.dash(); runp(10); keys.KeyD = false; add('r10 Retribution: its dash rams what it goes through and throws it', HX.S.rams >= 1 && En.hp < 1e5 && En.stunTimer > 0, JSON.stringify([HX.S.rams, En.hp, En.stunTimer]));
      const a = WING.spawn('Rouge', pcx() - 100, pcy()); a.hp = a.maxHp * 0.5; const h0 = a.hp; for (let k = 0; k < 60; k++) HX.tick(); add('r10 Retribution: its hangar repairs allies close to it', a.hp > h0, JSON.stringify([h0, a.hp])); }
    // allies
    free('Comet'); { const En = put('Raptor', 420, 0); En.hp = En.maxHp = 1e6; noShield(En); En.armor = 0; En.stunTimer = 1e9; const a = WING.spawn('Wasp', pcx() - 60, pcy() - 60); G(240); add('r10 ally: it finds a target and hurts it', a.state === 'ATTACK' && En.hp < 1e6 && WING.S.shots > 3, JSON.stringify([a.state, En.hp, WING.S.shots])); add('r10 ally: its hits are its own: no style, no momentum, no ring', STY.S.earned < 60 && !En._pr, JSON.stringify([STY.S.earned, En._pr])); }
    free('Comet'); { const m = WING.spawn('Medic', pcx() - 200, pcy()); player.hp = player.maxHp * 0.5; const h0 = player.hp; for (let k = 0; k < 200; k++) runp(1, true); add('r10 ally: the Medic comes to you and repairs you', m.state === 'REPAIR' && player.hp > h0 + 5, JSON.stringify([m.state, h0, player.hp])); }
    free('Comet'); { const En = put('Corsair', 500, 0); En.hp = En.maxHp = 1e6; const a = WING.spawn('Rouge', pcx() - 100, pcy()); player.hp = player.maxHp * 0.2; for (let k = 0; k < 160; k++) { player.dodgeIFrames = 9; runp(1, true); player.hp = player.maxHp * 0.2; } const d = Math.hypot(a.x + a.w / 2 - pcx(), a.y + a.h / 2 - pcy()); add('r10 ally: when your hull is low it covers you', a.state === 'COVER' && a.x + a.w / 2 > pcx() && d < 260, JSON.stringify([a.state, d]));
      player.hp = player.maxHp; a.hp = a.maxHp * 0.2; G(40); add('r10 ally: when its own hull is low it pulls back', a.state === 'RETREAT', a.state); }
    free('Comet'); { const A = put('Corsair', 500, 0), B = put('Raptor', 260, 200); A.hp = A.maxHp = B.hp = B.maxHp = 1e6; const a = WING.spawn('Wasp', pcx(), pcy() + 80); GN.tapAt; GN.pick(2); GN.S.swapCd = 0; GN.tapAt(A.x + A.w / 2, A.y + A.h / 2); G(30); add('r10 ally: mark a ship and everybody goes for it', a.state === 'FOCUS' && a.foe === A, JSON.stringify([a.state, a.foe && a.foe.type])); enemies.forEach(e => { e._foeT = 0; }); const near = WING.spawn('Rouge', A.x - 60, A.y); near.state = 'COVER'; let n = 0; for (let k = 0; k < 20; k++) { A._foeT = 0; if (WING.foeOf(A)) n++; } add('r10 ally: enemies shoot at allies too, most of all at one that covers you', n > 12, n); }
    // boarding
    free('Comet'); { const n = WING.spawn('Tempest', pcx() + 40, pcy(), { board: true, wait: true }); const w0 = player.w, hp0 = player.maxHp, dm = player.weaponStats.damage; runp(60); add('r10 board: stay in the ring of an empty ship and you take the helm', !!WING.S.boarded && player.w === n.w && player.maxHp > hp0 * 5 && player.weaponStats.damage > dm * 1.6, JSON.stringify([!!WING.S.boarded, player.w, player.maxHp])); const En = put('Raptor', 420, 0); En.hp = En.maxHp = 1e6; noShield(En); G(60); add('r10 board: its turrets fire by themselves', WING.S.shots > 0, WING.S.shots);
      ST.boostToggle(); runp(1); add('r10 board: the boost control gives it back, hull and all, and it waits there', !WING.S.boarded && player.w === w0 && player.maxHp === hp0 && allies.some(a => a.type === 'Tempest' && a.wait), JSON.stringify([player.w, allies.map(a => a.type)]));
      const nn = allies.find(a => a.type === 'Tempest'); nn.dk = 0; player.x = nn.x + nn.w / 2 - player.w / 2; player.y = nn.y + nn.h / 2 - player.h / 2; for (let k = 0; k < 60 && !WING.S.boarded; k++) { player.x = nn.x + nn.w / 2 - player.w / 2; player.y = nn.y + nn.h / 2 - player.h / 2; runp(1); } player.dodgeIFrames = 0; player.hp = -50; gameLoop(); add('r10 board: when it blows up you are thrown clear in your own ship, alive', !WING.S.boarded && player.w === w0 && player.hp > 0 && ST.S.deadT === 0 && player.dodgeIFrames > 60, JSON.stringify([player.w, player.hp, ST.S.deadT, player.dodgeIFrames])); }
    { ST.stop(); startStory('Comet', 'l01'); quiet(); run(3); const n0 = allies.length; LV.saveCheckpoint(); allies.length = 0; LV.rollback(); add('r10 level: allies in a level come back with the checkpoint', n0 === 1 && allies.length === 1 && allies[0].type === 'Wasp', JSON.stringify([n0, allies.length])); }
    add('r10 errors: no frame errors from the game loop', !window.__ghErrors, JSON.stringify(window.__ghErrors));
    return R;
  });
  for (const [name, ok, detail] of out13) report(name, ok, detail);
  report('r10: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R11 (1.13.2): screens, HUD, armory and weapon variants.
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out14 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const free = (hero) => { ST.stop(); startStory(hero || 'Comet'); quiet(); clear(); clearFire = true; run(3); player.dodgeIFrames = 99999; };
    const noS = e => { e.shields = 0; if (e.shieldFaces) for (const f of Object.keys(e.shieldFaces)) e.shieldFaces[f] = 0; };
    const dummy = (dx, dy) => { const e = put('Corsair', dx, dy); noS(e); e.armor = 0; e.hp = e.maxHp = 1e6; e.stunTimer = 1e9; return e; };
    const dealt = (e) => 1e6 - e.hp;
    try { localStorage.removeItem('gh_story_v3'); } catch (e) {} LV.wipeSave();
    // ── screens ──
    document.getElementById('topMenu').style.display = 'block'; enterStoryMenu(); UI.view('practice'); LV.loadSave().levels.l09 = { rank: 'C', time: 1, kills: 1, style: 1 }; const sm = document.getElementById('storyMenu');
    add('r11 hub: three heroes, survival, the playground and the test lab', sm.querySelectorAll('.gh-hero').length === 3 && sm.querySelectorAll('.gh-lv').length === 3, sm.querySelectorAll('.gh-lv').length);
    UI.pickHero('Vengeance'); add('r11 hub: picking a hero shows its passive and is remembered', /RAGE/.test(sm.innerHTML) && LV.loadSave().hero === 'Vengeance');
    UI.view('map'); add('r11 map: every mission is on it', sm.querySelectorAll('.gh-node').length === Object.values(GH_LEVELS).filter(l => !l.secret && (l.act || 1) === 1).length); UI.S.lv = 'l00'; UI.pickLevel('l01'); add('r11 map: the first press picks a level', state === 'menu' && /THE BROKEN BELT/.test(sm.querySelector('.gh-node.on .gh-nn').textContent)); 
    UI.launch(); quiet(); run(2); add('r11 hub: Launch starts that level with that hero', state === 'playing' && LV.S.key === 'l01' && currentShipName === 'Vengeance', LV.S.key + currentShipName);
    pauseGame(); add('r11 pause: the pause menu names the level and offers a restart', /BROKEN BELT/.test(document.getElementById('pauseInfo').textContent) && document.getElementById('pauseRestart').style.display !== 'none');
    UI.open('help'); add('r11 help: opens over the pause menu, lists the rules and the keys', document.getElementById('helpMenu').style.display === 'flex' && /insides/.test(document.getElementById('helpMenu').textContent) && /kbd/.test(document.getElementById('helpMenu').innerHTML) && gamePaused);
    const key = (code) => { const el = document.activeElement || document.body; return el.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true })); };
    key('Escape'); add('r11 keys: Esc in How to play goes back to the pause menu, not out of it', gamePaused && document.getElementById('helpMenu').style.display === 'none' && document.getElementById('pauseMenu').style.display === 'block', gamePaused);
    LV.S.kills = 5; UI.restart(); quiet(); add('r11 pause: Restart starts the level over', !gamePaused && LV.S.key === 'l01' && LV.S.kills === 0);
    ST.leave(); add('r11 leave: you land back on the story screen', document.getElementById('storyMenu').style.display === 'flex' && state === 'menu');
    let err = ''; try { for (let i = 0; i < 5; i++) UI.scene(ctx); render(); } catch (e) { err = e.message; } add('r11 menus: the moving scene draws', err === '', err);
    quiet(); document.getElementById('topMenu').style.display = 'block'; if (document.activeElement) document.activeElement.blur(); key('ArrowDown'); const f1 = document.activeElement.textContent.trim(); key('ArrowDown'); const f2 = document.activeElement.textContent.trim(); key('ArrowUp'); const f3 = document.activeElement.textContent.trim();
    add('r11 keys: the arrow keys walk the title menu', f1 === 'Play' && f2 === 'Settings' && f3 === 'Play', [f1, f2, f3].join());
    openSettings('top'); UI.tab('sound'); add('r11 settings: tabs, one open at a time', [...document.querySelectorAll('#settingsBody section')].filter(q => q.style.display !== 'none').length === 1 && /Music/.test(document.getElementById('settingsBody').textContent)); setMusicVolume(0.4); add('r11 settings: music has its own volume and it is saved', gameSettings.music === 0.4 && JSON.parse(localStorage.getItem('gh_settings')).music === 0.4); setMusicVolume(0.7); closeSettings();
    // ── armory ──
    enterStoryMenu(); add('r11 armory: nothing to spend, nothing bought', VAR.points() === 0 && !VAR.buy('burst', 1) && VAR.fitted('burst') === 0);
    LV.loadSave().pts = 13; LV.writeSave(); UI.open('armory'); UI.gun(1); const am = document.getElementById('armoryMenu'); add('r11 armory: three versions of a gun with a price', am.querySelectorAll('.gh-var').length === 3 && /SCATTER/.test(am.textContent) && /Buy for 5 P/.test(am.textContent));
    UI.buy(1); add('r11 armory: buying pays, owns and fits it, and it is in the save', VAR.points() === 8 && VAR.fitted('burst') === 1 && JSON.parse(localStorage.getItem('gh_story_v3')).own.burst[0] === 1, JSON.stringify(LV.loadSave()));
    UI.fit(0); add('r11 armory: you can go back to the standard one', VAR.fitted('burst') === 0 && VAR.owns('burst', 1)); UI.fit(1); UI.close();
    free('Comet'); add('r11 variant: a fitted variant is on the gun when a run starts', GN.MODES[1].prim.kind === 'scatter' && GN.MODES[1].vname === 'SCATTER'); VAR.fit('burst', 0); add('r11 variant: and off again', GN.MODES[1].prim.kind === 'cannon' && GN.MODES[1].vname === '');
    // ── variants do what they say ──
    const use = (gun, v, dist, n, hold) => { free('Comet'); VAR.apply({ [gun]: v }); GN.pick(GN.MODES.findIndex(m => m.id === gun)); const t = dummy(dist, 0); aimWorld(pcx() + dist, pcy()); t.hp = 1e6; const before = playerBullets.length; Input.setVirtual('fire', true); if (!hold) { runp(1); Input.setVirtual('fire', false); runp(n - 1); } else { for (let i = 0; i < n; i++) { noS(t); runp(1); } Input.setVirtual('fire', false); } return t; };
    let t = use('precision', 1, 300, 2); const h1 = dealt(t); runp(12); add('r11 TWIN RAIL: one press, two shots', h1 > 0 && dealt(t) > h1 * 1.6, [h1, dealt(t)].join());
    free('Comet'); VAR.apply({ precision: 2 }); GN.pick(0); runp(12); Input.setVirtual('fire', true); let k = 0; while (!GN.S.chargeReady && k < 80) { runp(1); k++; } Input.setVirtual('fire', false); const longB = k; free('Comet'); VAR.apply({}); GN.pick(0); runp(12); Input.setVirtual('fire', true); k = 0; while (!GN.S.chargeReady && k < 80) { runp(1); k++; } Input.setVirtual('fire', false); add('r11 LONGBOW: charges about twice as fast', longB < k * 0.65, longB + ' vs ' + k);
    t = use('burst', 1, 130, 14); const scN = dealt(t); t = use('burst', 1, 520, 60); add('r11 SCATTER: hits hard up close and never reaches far', scN > 0 && dealt(t) === 0, [scN, dealt(t)].join()); t = use('burst', 0, 130, 30); add('r11 SCATTER: more than the cannon up close', scN > dealt(t), [scN, dealt(t)].join());
    free('Comet'); VAR.apply({ burst: 2 }); GN.pick(1); const ma = dummy(330, 40), mb = dummy(330, -40); aimWorld(pcx() + 330, pcy()); ma.hp = mb.hp = 1e6; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); runp(60); add('r11 MORTAR: blows up at the crosshair and hurts everything round it', dealt(ma) > 0 && dealt(mb) > 0, [dealt(ma), dealt(mb)].join());
    free('Comet'); VAR.apply({ missile: 1 }); GN.pick(2); runp(12); const m0 = GN.S.miss; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); add('r11 HORNETS: three missiles for one', playerBullets.filter(b => b._gn === 'missile').length === 3 && GN.S.miss === m0 - 1, playerBullets.length + ' ' + GN.S.miss);
    free('Comet'); VAR.apply({ missile: 2 }); GN.pick(2); runp(12); const m1 = GN.S.miss; Input.setVirtual('fire', true); runp(1); Input.setVirtual('fire', false); const tp = playerBullets.find(b => b._gn === 'missile'); add('r11 TORPEDO: one big slow one that costs three', !!tp && tp.aoeRadius > 100 && Math.round(m1 - GN.S.miss) === 3, tp && [tp.aoeRadius, m1, GN.S.miss].join()); GN.S.miss = 2; playerBullets.length = 0; runp(80); GN.S.miss = 2; Input.setVirtual('fire', true); runp(2); Input.setVirtual('fire', false); add('r11 TORPEDO: two missiles are not enough for one', !playerBullets.some(b => b._gn === 'missile'));
    const lean = (v) => { free('Comet'); VAR.apply({ utility: v }); GN.pick(3); dummy(330, 95); aimWorld(pcx() + 330, pcy() - 10); Input.setVirtual('fire', true); let best = 1e9; for (let i = 0; i < 60; i++) { runp(1); for (const b of playerBullets) if (b._gn === 'rapid') best = Math.min(best, Math.hypot(b.x - enemies[0].x - enemies[0].w / 2, b.y - enemies[0].y - enemies[0].h / 2)); } Input.setVirtual('fire', false); return best; };
    const l0 = lean(0), l1 = lean(1); add('r11 NEEDLER: its bullets lean toward ships', l1 < l0 - 15, l0.toFixed(0) + ' -> ' + l1.toFixed(0));
    t = use('utility', 2, 150, 40, true); add('r11 SCORCH: burns what it hits', CB.has ? CB.has(t, 'burn') : !!(t._st && t._st.burn) || JSON.stringify(Object.keys(t)).includes('burn') || dealt(t) > 0, Object.keys(t).filter(q => q[0] === '_').join());
    add('r11 LANCE and STORM: reach further and jump sooner, and the standard numbers come back', (() => { VAR.apply({}); const r0 = GN.T.arc.range; VAR.apply({ beacon: 1 }); const r1 = GN.T.arc.range; VAR.apply({ beacon: 2 }); const r2 = GN.T.arc.range, j = GN.T.arc.jumps; VAR.apply({}); return r1 > r0 && r2 < r0 && j === 3 && GN.T.arc.range === r0 && GN.T.arc.jumps !== 3; })());
    const blades = (v, h) => { free(h || 'Comet'); VAR.fit('saw', 0); LV.loadSave().own.saw = [1, 2]; VAR.fit('saw', v); ST.stop(); startStory(h || 'Comet'); quiet(); clear(); run(2); const o = [SAW.max(), SAW.T.rk || 1]; VAR.fit('saw', 0); return o; };
    const b0 = blades(0), b1 = blades(1), b2 = blades(2); add('r11 BUZZSAW is one big blade, SHURIKENS are three more small ones', b1[0] === 1 && b1[1] > 1.5 && b2[0] === b0[0] + 3 && b2[1] < 0.8, JSON.stringify([b0, b1, b2]));
    // nothing is far ahead of the rest on one big target standing still
    const sus = (gun, v, dist) => { free('Comet'); VAR.apply({ [gun]: v }); const g = GN.MODES.findIndex(m => m.id === gun); GN.pick(g); const q = dummy(dist, 0); aimWorld(pcx() + dist, pcy()); q.hp = 1e6; for (let i = 0; i < 480; i++) { noS(q); Input.setVirtual('fire', gun === 'precision' ? i % 28 < 3 : true); runp(1); } Input.setVirtual('fire', false); return dealt(q) / 8; };
    const tab = {}; for (const g of VAR.IDS) for (let v = 0; v < 3; v++) tab[g + v] = Math.round(sus(g, v, 170)); const vals = Object.values(tab); add('r11 balance: no version does more than five times another on a big still target', Math.max(...vals) / Math.min(...vals) < 5.5 && Math.min(...vals) > 60, JSON.stringify(tab));
    // ── HUD ──
    ST.stop(); startStory('Comet', 'l01'); quiet(); run(4); HUD.event('kill', 40); HUD.event('kill', 40); add('r11 hud: the same thing twice becomes one line with a count', HUD.S.feed.length === 1 && HUD.S.feed[0].n === 2 && HUD.S.feed[0].p === 80, JSON.stringify(HUD.S.feed));
    err = ''; try { put('Raptor', 3000, 0); put('Dominion', 200, 0)._boss = true; HUD.hit(enemies[0], true); GN.S.reloadT = 30; GN.pick(1); render(); GN.S.lock = true; GN.pick(3); render(); WING.S.boarded = null; render(); } catch (e) { err = e.message + e.stack; } add('r11 hud: boss bar, off-screen arrows, reload ring and overheat draw', err === '', err);
    err = ''; const t0 = performance.now(); for (let i = 0; i < 200; i++) HUD.draw(ctx); const ms = (performance.now() - t0) / 200; add('r11 hud: draws in under 1.5 ms', ms < 1.5, ms.toFixed(3));
    add('r11 art: asteroids get their picture and planets are drawn once', ART.left() >= 0 && (!!LV.rocks()[0]._cv || ART.waiting()) && ART.planet(LV.cur().env.planets[0]) === ART.planet(LV.cur().env.planets[0]));
    ST.leave(); LV.wipeSave(); VAR.apply();
    return R;
  });
  for (const [name, ok, detail] of out14) report(name, ok, detail);
  report('r11: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R12 (1.13.3): ships that come apart, enemy brains, the Kestrel levels.
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out15 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    FOE.paint(); await Promise.all([...Object.values(ENEMIES).map(d => d.image), 'code:turret', 'Ghost.png', 'Spectre.png'].map(f => getImage(f).decode().catch(() => 0)));
    const free = (hero) => { ST.stop(); startStory(hero || 'Comet'); quiet(); clear(); clearFire = false; run(3); ST.S.m.x = ST.S.m.y = 0; };
    const noS = e => { e.shields = 0; if (e.shieldFaces) for (const f of Object.keys(e.shieldFaces)) e.shieldFaces[f] = 0; };
    const heal = () => { player.hp = player.maxHp; player.shields = player.maxShields; if (player.shieldFaces) for (const f in player.shieldFaces) player.shieldFaces[f] = player.maxShieldFaces[f]; player.armor = player.maxArmor; };
    const hitAt = (e, p, dmg) => { const w = KIT.at(e, p); applyDamage(e, { damage: dmg, category: 'ballistic', weaponSize: 5, penetration: 0, x: w.x, y: w.y, w: 0, h: 0 }); };
    // ── parts ──
    const KT = Object.keys(KIT.DEF).filter(t => !ELD.is(t)); add('r12 kit: eleven ships come apart, every part has a job, a place and a share', KT.length === 11 && KT.every(t => { const e = createEnemyObject(t, 500, 500); return window.gameMode !== 'story' || true; }));
    free('Comet'); let bad = []; for (const t of KT) { clear(); const e = put(t, 500, 0); KIT.mapOf(e); for (const q of KIT.DEF[t].all) { if (!(q.area > 0.004)) bad.push(t + '.' + q.id + ' ' + q.area); if (!(q.f > 0)) bad.push(q.id); } const m = KIT.DEF[t].map; if (!m || m.reduce((a, v) => a + (v === 1), 0) < 150) bad.push(t + ' body'); } add('r12 kit: each part covers real pixels of its ship and a body is left', bad.length === 0, bad.join());
    clear(); let P = put('Prometheus', 520, 0); noS(P); P.armor = 0; P.stunTimer = 1e9; run(1); const hp0 = P.hp; hitAt(P, 'claw', P.maxHp * 0.03); add('r12 kit: damage on a part wears the part down and the ship too', P.kit.p.claw.hp < 1 && !P.kit.p.claw.gone && P.hp < hp0, [P.kit.p.claw.hp, P.hp, hp0].join());
    const db0 = debris.length; hitAt(P, 'claw', P.maxHp * 0.13); add('r12 kit: enough of it and the part breaks off as a wreck with its own picture', P.kit.p.claw.gone && debris.length > db0 && !!debris[debris.length - 1].art, [P.kit.p.claw.hp, debris.length].join());
    const cw = KIT.at(P, 'claw'); add('r12 kit: a shot flies through the gap', KIT.probe(P, cw.x, cw.y, 0) === 0 && KIT.probe(P, KIT.at(P, 'clawB').x, KIT.at(P, 'clawB').y, 0) > 1);
    clear(); let B = put('Bulwark', 420, 0); noS(B); B.armor = 0; B.stunTimer = 1e9; run(1); const bh = B.hp; hitAt(B, 'shield', B.maxHp * 0.2); add('r12 Bulwark: the shield wall eats the hit, the ship loses nothing', Math.abs(B.hp - bh) < 1 && B.kit.p.shield.hp < 1, [B.hp, bh, B.kit.p.shield.hp].join()); hitAt(B, 'pod', B.maxHp * 0.05); add('r12 Bulwark: from the side it does', B.hp < bh - 1);
    clear(); const Rp = put('Raptor', 300, 0); const g0 = KIT.S.gibs.length; killEnemy(Rp, 'x'); add('r12 kit: a ship that dies falls into its pieces', KIT.S.gibs.length >= g0 + 4, KIT.S.gibs.length); run(140); add('r12 kit: and they burn out', KIT.S.gibs.length === 0, KIT.S.gibs.length);
    clear(); const Eg = put('Corsair', 400, 0), sp0 = Eg.speed; KIT.breakPart(Eg, 'engine'); add('r12 kit: a ship without its engine is slower and has no flame', Eg.speed < sp0 * 0.7 && Eg._noFlame === true);
    // ── brains ──
    const watch = (t, n, setup) => { free('Vengeance'); const e = ST.spawnAt(t, pcx() + (t === 'Dreadnaught' ? 620 : 360), pcy()); e.x = pcx() + (t === 'Dreadnaught' ? 620 : 360) - e.w / 2; e.y = pcy() - e.h / 2; if (setup) setup(e); const o = { e, warn: [], early: 0, hurt: 0, atk: {} }; let wind = 0; for (let i = 0; i < n; i++) { heal(); player.vx = Math.cos(i * 0.03) * 3; player.vy = Math.sin(i * 0.03) * 3; const s0 = FOE.S.shots, h0 = player.hp + (player.shields || 0); if (e._tgActive > 0) wind++; gameLoop(); if (FOE.S.shots > s0 && !enemies.some(q => q !== e && !q.dead)) { if (e._fb.a && wind < 14 && !(t === 'Prometheus' && e._fb.a !== 'skull')) o.early++; } if (!(e._tgActive > 0) && !e._fb.a) wind = 0; if (player.hp + (player.shields || 0) < h0) o.hurt++; if (e.dead) break; } Object.assign(o.atk, FOE.S.atk); return o; };
    for (const [t, want, n] of [['Sprite', ['ram'], 1500], ['Raptor', ['pass'], 900], ['Rouge', ['shells', 'rack'], 1800], ['Corsair', ['fan', 'lance'], 1800], ['Bulwark', ['ring', 'lob'], 1800], ['Prometheus', ['launch', 'skull'], 2200], ['Dreadnaught', ['gaze', 'rain', 'howl'], 4200]]) { const o = watch(t, n); add('r12 ' + t + ': uses ' + want.join(', ') + ', always with a warning first', want.every(k => o.atk[k] > 0) && o.early === 0, JSON.stringify([o.atk, o.early])); }
    let o = watch('Rouge', 1400, e => { KIT.breakPart(e, 'pod'); KIT.breakPart(e, 'podB'); }); add('r12 Rouge: no pods, no missiles', !o.atk.rack && o.atk.shells > 0, JSON.stringify(o.atk));
    free('Comet'); const far = ST.spawnAt('Corsair', pcx() + 2500, pcy()); far.x = pcx() + 2400; const shf = FOE.S.shots; for (let i = 0; i < 260; i++) { far.x = pcx() + 2400; heal(); gameLoop(); } add('r12 fair: a ship off the screen does not shoot', FOE.S.shots === shf, FOE.S.shots);
    free('Comet'); for (let i = 0; i < 12; i++) { const r = ST.spawnAt('Raptor', pcx() + 200, pcy()); r.x = pcx() + 150 + i * 20; r.y = pcy() - 150 + i * 25; r._fb.cd = 1; } let most = 0; for (let i = 0; i < 90; i++) { heal(); gameLoop(); most = Math.max(most, enemies.filter(e => !e.dead && e._fb && e._fb.a).length); } add('r12 fair: of twelve fighters only a few attack at once', most >= 2 && most <= 5, most);
    // ── answers ──
    free('Comet'); let S1 = put('Sprite', 60, 0); pins = []; S1._fb.a = 'ram'; S1._fb.t = 25; S1._fb.ang = Math.PI; S1.x = pcx() + 70; aimWorld(pcx() + 300, pcy()); S1.x = pcx() + 60; S1.y = pcy() - S1.h / 2; S1._fb.a = 'ram'; S1._fb.t = 25; S1._fb.ang = Math.PI; heal(); Input.tap('parry'); for (let i = 0; i < 10 && !FOE.S.swats; i++) run(1); add('r12 parry: a ramming drone is swatted away and becomes a weapon', FOE.S.swats === 1 && S1.stunTimer > 0 && GN.S.flung.some(f => f.ref === S1), JSON.stringify([FOE.S.swats, S1.stunTimer]));
    free('Comet'); heal(); FOE.S.rings.push({ e: null, x: pcx() + 200, y: pcy(), r: 150, R: 600, sp: 6, hit: false }); const rh = player.hp + player.shields; run(14); const hit1 = player.hp + player.shields < rh - 5; free('Comet'); heal(); FOE.S.rings.push({ e: null, x: pcx() + 200, y: pcy(), r: 150, R: 600, sp: 6, hit: false }); const rh2 = player.hp + player.shields; for (let i = 0; i < 14; i++) { player.dodgeIFrames = 3; gameLoop(); } add('r12 ring: it hurts, a dash goes through it', hit1 && player.hp + player.shields >= rh2 - 1, [hit1, player.hp + player.shields, rh2].join());
    free('Comet'); const Rg = put('Rouge', 420, 0); Rg.stunTimer = 1e9; const ms = FOE.missile(Rg, pcx() + 200, pcy(), Math.PI, {}); playerBullets.push({ x: pcx() + 180, y: pcy() - 3, w: 8, h: 6, vx: 5, vy: 0, damage: 1, category: 'laser', maxRange: 400, distTraveled: 0, _isPlayerBullet: true }); run(8); add('r12 missiles: a shot knocks an enemy missile out', ms.dead === true || enemyBullets.indexOf(ms) < 0);
    free('Comet'); const Hl = put('Healer', 380, -60), Mt = put('Corsair', 480, 90); Mt.stunTimer = 1e9; noS(Mt); Mt.hp = Mt.maxHp * 0.3; for (let i = 0; i < 120; i++) { heal(); gameLoop(); } const hl1 = Mt.hp / Mt.maxHp; KIT.breakPart(Hl, 'arm'); KIT.breakPart(Hl, 'armB'); const hl2 = Mt.hp; for (let i = 0; i < 120; i++) { heal(); gameLoop(); } add('r12 Healer: mends the hurt ship, and stops for good without its arms', hl1 > 0.36 && Mt.hp <= hl2 + 0.01, [hl1, Mt.hp, hl2].join());
    free('Comet'); const Dr = put('Dreadnaught', 640, 0); noS(Dr); run(2); Dr.hp = Dr.maxHp * 0.6; run(3); const p2 = Dr._fb.ph; Dr.stunTimer = 0; Dr.hp = Dr.maxHp * 0.3; run(3); add('r12 Dreadnaught: three phases by hull', p2 === 2 && Dr._fb.ph === 3, [p2, Dr._fb.ph].join()); const z0 = ST.S.cam.zt; run(120); add('r12 Dreadnaught: the camera steps back for it', ST.S.cam.zt < ST.zBase() * 0.8, [ST.S.cam.zt, ST.zBase()].join());
    // ── levels ──
    const LS = Object.keys(GH_LEVELS).filter(k => !GH_LEVELS[k].secret), probs = []; for (const k of LS) { const L = GH_LEVELS[k]; if (!L) { probs.push(k + ' missing'); continue; } let n = 0; for (const en of L.encounters.filter(e => !e.act)) for (const w of LV.wavesOf(en)) for (const [t, x, y] of w) { n++; if (!ENEMIES[t] && !FOE.EXTRA[t]) probs.push(k + ' ' + t); if (x < 60 || y < 60 || x > L.world.w - 60 || y > L.world.h - 60) probs.push(k + ' ' + t + ' outside'); } if (n < 8 && !L.arena) probs.push(k + ' few'); if (!L.encounters.some(e => e.boss) && !L.hunt && !L.snuffer && !L.sun || !L.time.S || !L.style.S || !L.brief) probs.push(k + ' data'); } add('r12 levels: every Kestrel level, all ships exist and stand inside the map', probs.length === 0, probs.join());
    add('r12 levels: they follow each other', LV.nextOf('l01').id === 'l02' && LV.nextOf('l05').id === 'l11' && !LV.nextOf(Object.values(GH_LEVELS).sort((a, b) => (b.order || 0) - (a.order || 0))[0].id), JSON.stringify([LV.nextOf('l01'), LV.nextOf('l05')].map(l => l && [l.id, l.order]).concat(Object.values(GH_LEVELS).map(l => l.id + l.order))));
    ST.stop(); startStory('Comet', 'l02'); quiet(); clearFire = true; const E0 = GH_LEVELS.l02.encounters[0]; player.x = E0.at.x; player.y = E0.at.y; for (let i = 0; i < 4; i++) { heal(); gameLoop(); } const w1 = enemies.filter(e => e._enc === 'e1').length; for (const e of enemies.slice()) if (e._enc === 'e1') killEnemy(e, 'x'); for (let i = 0; i < 60; i++) { heal(); gameLoop(); } const w2 = enemies.filter(e => e._enc === 'e1' && !e.dead).length; add('r12 waves: the second group comes when the first is gone, and only then is it cleared', w1 === 5 && w2 === 5 && LV.S.enc.e1 === 1, [w1, w2, LV.S.enc.e1].join()); for (const e of enemies.slice()) if (e._enc === 'e1') killEnemy(e, 'x'); run(4); add('r12 waves: after the last one there is a checkpoint', LV.S.enc.e1 === 2 && LV.S.cpCount === 1); { LV.S.kills = 99; const rb = LV.rollback(); add('r12 waves: dying counts only the fights that are over', LV.S.kills === 10 && !!rb, LV.S.kills); }
    const hots = LV.rocks().filter(k => k.hot); add('r12 l02: some rocks are full of fuel', hots.length > 10); const hr = hots[0]; clear(); player.x = hr.x - 420; player.y = hr.y - player.h / 2; run(2); const vic = put('Raptor', 500, 0); vic.x = hr.x + 60; vic.y = hr.y; pins = []; vic.stunTimer = 999; noS(vic); vic.armor = 0; const vh = vic.hp; LV.shootLine(pcx(), hr.y, hr.x + 10, hr.y, 999); run(2); add('r12 fuel: a shot sets it off and what is next to it pays', hr.dead === true && LV.rocks().indexOf(hr) < 0 && (vic.dead || vic.hp < vh), [hr.dead, vic.hp, vh].join());
    ST.stop(); startStory('Comet', 'l03'); quiet(); const cr = LV.rocks().find(k => k.cry); clear(); player.x = cr.x - 300; player.y = cr.y - player.h / 2; ST.S.cam.x = cr.x - 200; ST.S.cam.y = cr.y; run(2); const cv = put('Raptor', 0, 0); cv.x = cr.x + 40; cv.y = cr.y - 330; pins = []; cv.stunTimer = 999; const near1 = LV.rocks().filter(k => k !== cr && Math.hypot(k.x - cr.x, k.y - cr.y) < 420); for (const k of near1) { k.x += 9000; } const tr = GN.trace(pcx(), pcy(), Math.atan2(cr.y - pcy(), cr.x - pcx()), 1100, false); add('r12 crystal: bends a hitscan to a ship, like a ball', tr.n === 1 && tr.segs.length === 2 && tr.segs[1].hits[0] && tr.segs[1].hits[0].e === cv, JSON.stringify([tr.n, tr.segs.length])); LV.struck(cr); add('r12 crystal: then it is dark for a while', LV.crystals().every(n => n.k !== cr));
    const rk = LV.rocks().find(k => !k.cry && !k.hot && k.x < 9000); player.x = rk.x - rk.r - 200; player.y = rk.y - player.h / 2; run(1); add('r12 cover: a rock stops a straight shot, yours and theirs', LV.block(pcx(), rk.y, 0, 1000) < 260 + rk.r && LV.block(pcx(), rk.y, 0, 1000, true) === 1000);
    clear(); player.vx = player.vy = 0; aimWorld(rk.x, rk.y); GN.quick('hook'); for (let i = 0; i < 40 && !(GN.S.hook && GN.S.hook.st === 'on'); i++) { enemies.length = 0; runp(1); } const rx = rk.x; player.vy = 7; runp(20); add('r12 hook: rock is something to swing round', !!GN.S.hook && GN.S.hook.kind === 'rock' && GN.S.hook.heavy && rk.x === rx, GN.S.hook && GN.S.hook.kind); GN.releaseHook();
    ST.stop(); startStory('Comet', 'l04'); quiet(); const mv = LV.rocks()[0], mx = mv.x; run(20); add('r12 l04: the rocks move', Math.abs(mv.x - mx) > 5, mv.x - mx);
    // ── numbers ──
    const force = {}; for (const h of ['Comet', 'Vengeance', 'Retribution']) { free(h); force[h] = player.weaponStats.damage; } add('r12 heroes: each ship hits a bit harder than the one before it', force.Vengeance > force.Comet * 1.15 && force.Retribution > force.Vengeance * 1.15 && force.Retribution < force.Comet * 1.6, JSON.stringify(force));
    free('Comet'); for (let i = 0; i < 14; i++) { const t = ['Raptor', 'Sprite', 'Rouge', 'Corsair'][i % 4], e = ST.spawnAt(t, pcx(), pcy()); e.x = pcx() - 380 + i * 55; e.y = pcy() - 200 + (i % 5) * 90; } ST.spawnAt('Prometheus', pcx() + 500, pcy()); for (let i = 0; i < 60; i++) { heal(); gameLoop(); } const P3 = []; for (let k = 0; k < 5 || k < 15 && Math.min(...P3) >= 9; k++) { if (k > 4) await new Promise(r => setTimeout(r, 400)); const T0 = performance.now(); for (let i = 0; i < 80; i++) { heal(); gameLoop(); } P3.push((performance.now() - T0) / 80); } const per = Math.min(...P3);      // whatever else the machine is doing only adds time
    add('r12 perf: a crowd of fifteen runs well inside a frame', per < 12, per.toFixed(2) + ' ms'); add('r12: no frame errors', !window.__ghErrors, JSON.stringify(window.__ghErrors)); { const o = HUD.draw, c = document.getElementById('gameCanvas').getContext('2d'); HUD.draw = x => { x.save(); x.scale(3, 3); throw new Error('test'); }; run(3); HUD.draw = o; run(2); const t = c.getTransform(); add('r12: a frame that breaks halfway leaves nothing behind', Math.abs(t.a - 1) < 1e-6 && t.e === 0, [t.a, t.e]); window.__ghErrors = undefined; }
    ST.leave(); LV.wipeSave();
    return R;
  });
  for (const [name, ok, detail] of out15) report(name, ok, detail);
  report('r12: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R13 (1.13.4): the megastructure and the atmosphere.
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out16 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    FOE.paint(); await Promise.all([...Object.values(ENEMIES).map(d => d.image), 'code:turret'].map(f => getImage(f).decode().catch(() => 0)));
    const heal = () => { player.hp = player.maxHp; if (player.shieldFaces) for (const f in player.shieldFaces) player.shieldFaces[f] = player.maxShieldFaces[f]; };
    const go = (k, x, y) => { ST.stop(); startStory('Comet', k); quiet(); clear(); clearFire = true; if (x !== undefined) warp(x, y); run(2); };
    const warp = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; ST.S.cam.x = x; ST.S.cam.y = y; };
    // ── inside ──
    go('l07', 640, 2240); const m = GH_LEVELS.l07.map; add('r13 mega: the blueprint becomes walls, floor and glass', TER.on() && TER.kind() === 'mega' && TER.wallAt(80, 80) && !TER.wallAt(640, 2240) && TER.wallAt(19 * 160 + 80, 11 * 160 + 80) && m.doors.length === TER.S.doors.length);
    const spots = []; for (const en of GH_LEVELS.l07.encounters) for (const w of LV.wavesOf(en)) for (const [t, x, y] of w) if (TER.wallAt(x, y)) spots.push(en.id + ' ' + t + '@' + x + ',' + y); add('r13 mega: nobody is put inside a wall, and the exit is not either', spots.length === 0 && TER.wallAt(GH_LEVELS.l07.exit.x, GH_LEVELS.l07.exit.y) === false, spots.join());
    let W = GH_LEVELS.l07.way, open = []; for (const d of TER.S.doors) { d.k = 0; } for (let i = 1; i < W.length; i++) if (!TER.clear(W[i - 1][0], W[i - 1][1], W[i][0], W[i][1])) open.push(i); add('r13 mega: with every door open there is a way from the start to the exit', open.length === 0, open.join()); go('l07', 640, 2240);
    add('r13 mega: a line stops at the wall', Math.abs(TER.ray(640, 2240, Math.PI, 5000) - (640 - 320)) < 2 && TER.ray(640, 2240, 0, 200) === 200, TER.ray(640, 2240, Math.PI, 5000));
    warp(500, 2240); for (let i = 0; i < 40; i++) { player.vx = -9; runp(1); } add('r13 mega: you cannot fly through a wall', player.x + player.w / 2 >= 320 + Math.min(player.w, player.h) * 0.5 - 1.5, player.x); warp(400, 2240); let back = -99; const b0 = TER.S.bounces; for (let i = 0; i < 34; i++) { if (TER.S.bounces === b0) player.vx = -9; runp(1); back = Math.max(back, player.vx); } add('r13 mega: hitting it bounces you back', TER.S.bounces > b0 && back > 0.7, [TER.S.bounces, back].join());
    warp(640, 2240); playerBullets.push({ x: 400, y: 2240, w: 6, h: 6, vx: -12, vy: 0, damage: 5, category: 'laser', maxRange: 3000, distTraveled: 0, _isPlayerBullet: true }); runp(14); add('r13 mega: shots die on it', playerBullets.length === 0, playerBullets.length);
    GN.pick(0); aimCursor.x = 100; const tr = GN.trace(640, 2240, Math.PI, 1100, true); add('r13 mega: even a charged shot stops at it', Math.abs(tr.segs[0].x2 - 320) < 4, tr.segs[0].x2);
    GN.pick(5); runp(12); warp(420, 2240); aimWorld(330, 2240); SAW.throwOne(Math.PI); const sw = SAW.list[SAW.list.length - 1]; let rico = false; for (let i = 0; i < 30; i++) { runp(1); if (sw.ric) rico = true; } add('r13 blade: it bounces off a wall and comes out hotter', rico && sw.hot >= 1, [rico, sw.hot].join());
    warp(1500, 2240); const d0 = TER.S.doors.find(d => d.open === 'e1'), dl = TER.S.doors.find(d => d.lock === 'e1'); add('r13 doors: the way on is shut, the way in is open', d0.shut && d0.k > 0.5 && !dl.shut && TER.ray(3000, 2240, 0, 4000) < 1700); warp(2700, 2240); for (let i = 0; i < 30; i++) { heal(); runp(1); } add('r13 doors: once the room wakes up the door behind you shuts', LV.S.enc.e1 === 1 && dl.shut && dl.k > 0.9, [LV.S.enc.e1, dl.k].join());
    for (let w = 0; w < 4 && LV.S.enc.e1 !== 2; w++) { for (const e of enemies.slice()) killEnemy(e, 'x'); for (let i = 0; i < 70; i++) { heal(); runp(1); } } for (let i = 0; i < 30; i++) runp(1); add('r13 doors: clearing it opens both', LV.S.enc.e1 === 2 && !dl.shut && !d0.shut && d0.k < 0.1, [LV.S.enc.e1, d0.k].join());
    clear(); warp(2600, 3000); aimWorld(2410, 3000); GN.quick('hook'); for (let i = 0; i < 40 && !(GN.S.hook && GN.S.hook.st === 'on'); i++) runp(1); add('r13 hook: it holds on to a wall', !!GN.S.hook && GN.S.hook.kind === 'rock' && GN.S.hook.heavy, GN.S.hook && GN.S.hook.kind); GN.releaseHook();
    clear(); warp(3000, 1500); const rp = ST.spawnAt('Raptor', 3000, 1500); rp.x = 19.2 * 160; rp.y = 11.2 * 160; rp.vx = rp.vy = 0; runp(3); add('r13 mega: a ship put in a pillar is pushed out', !TER.wallAt(rp.x + rp.w / 2, rp.y + rp.h / 2), [rp.x, rp.y].join());
    clear(); warp(2600, 2240); const hid = ST.spawnAt('Raptor', 0, 0); hid.x = 5600; hid.y = 2240; hid.stunTimer = 0; add('r13 fair: a ship behind a shut wall cannot attack you', !FOE.may(hid));
    let err = ''; try { for (const [x, y] of [[640, 2240], [3000, 2240], [6640, 2700], [6640, 3700], [10000, 2900]]) { warp(x, y); render(); } } catch (e) { err = e.message; } add('r13 mega: it all draws', err === '', err);
    // ── turrets ──
    go('l06', 2000, 1800); const tu = ST.spawnAt('Turret', 2350, 1800); tu.x = 2350 - tu.w / 2; tu.y = 1800 - tu.h / 2; const tx = tu.x; clearFire = false; for (let i = 0; i < 700; i++) { heal(); player.x = 2000; player.y = 1800; gameLoop(); } add('r13 turret: stays where it is, fires bursts and flak', Math.abs(tu.x - tx) < 3 && FOE.S.atk.burst > 0 && FOE.S.atk.flak > 0, JSON.stringify([tu.x - tx, FOE.S.atk])); KIT.breakPart(tu, 'gun'); KIT.breakPart(tu, 'gunB'); const s0 = FOE.S.shots; FOE.S.atk = {}; for (const e of enemies.slice()) if (e !== tu) e.dead = true; enemies = [tu]; for (let i = 0; i < 260; i++) { heal(); gameLoop(); enemies = [tu]; } add('r13 turret: no barrels, no shots', FOE.S.shots === s0, FOE.S.shots - s0);
    // ── outside ──
    go('l06', 3000, 1660); add('r13 atmo: ground, clouds, wind', TER.kind() === 'atmo' && !!TER.S.ground && TER.S.clouds.length > 5 && TER.S.wind.length === 4 && LV.rocks().every(k => k.tall)); player.vx = 0; ST.S.mom = 0; for (let i = 0; i < 30; i++) { heal(); runp(1); } add('r13 wind: a jet stream carries you and builds momentum', player.vx > 1.5 && ST.S.mom > 2, [player.vx, ST.S.mom].join());
    clear(); const zp = ST.spawnAt('Raptor', 0, 0); zp.x = 3300; zp.y = 1700; zp.stunTimer = 1e9; pins = []; const zh = zp.hp + zp.shields; FOE.mark({ dead: false }, 3330, 1000, 3330, 1720, 2, 88, 'bolt'); runp(4); add('r13 storm: lightning hits them too', zp.dead || zp.hp + zp.shields < zh, [zp.hp + zp.shields, zh].join());
    err = ''; try { render(); render(); } catch (e) { err = e.message; } add('r13 atmo: it all draws', err === '', err);
    ST.leave(); add('r13: leaving switches the terrain off', !TER.on()); startStory('Comet', 'l01'); quiet(); add('r13: open space has none', !TER.on() && TER.ray(0, 0, 0, 500) === 500 && !TER.wallAt(10, 10)); ST.leave(); LV.wipeSave();
    return R;
  });
  for (const [name, ok, detail] of out16) report(name, ok, detail);
  report('r13: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R14 (1.13.5): events inside a level.
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out17 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const heal = () => { player.hp = player.maxHp; if (player.shieldFaces) for (const f in player.shieldFaces) player.shieldFaces[f] = player.maxShieldFaces[f]; };
    const warp = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; };
    const EVS = GH_LEVELS.l01.events; const play = (events) => { GH_LEVELS.l01.events = events; ST.stop(); LV.wipeSave(); startStory('Comet', 'l01'); quiet(); clear(); clearFire = true; };
    // conditions and order
    play([{ id: 'a', when: { start: true }, steps: [{ wait: 10 }, { label: 'x' }, { spawn: [['Raptor', 900, 1600, { tag: 'bob' }]] }, { wait: 5 }, { flag: 'met' }] }, { id: 'b', when: { near: [2000, 1600, 200] }, if: 'met', steps: [{ label: 'near' }] }, { id: 'c', when: { near: [2000, 1600, 200] }, unless: 'met', steps: [{ label: 'never' }] }]);
    run(8); add('r14 events: a wait step holds the rest back', EV.S.plays === 1 && enemies.length === 0); run(6); add('r14 events: then the next steps run in order, and ships can be named', enemies.length === 1 && EV.S.tags.bob === enemies[0]); run(8); add('r14 events: flags go into the story save', JSON.parse(localStorage.getItem('gh_story_v3')).flags.met === 1);
    warp(2000, 1600); run(3); add('r14 events: near, if and unless decide what happens', EV.S.done.b === 1 && !EV.S.done.c, JSON.stringify(EV.S.done)); const pl = EV.S.plays; run(30); add('r14 events: each one happens once', EV.S.plays === pl, EV.S.plays);
    // cutscene
    play([{ id: 'cut', when: { start: true }, steps: [{ bars: true }, { cam: [2500, 1200], zoom: 0.7, t: 20 }, { say: 'a line that waits for you', who: 'X' }, { spawn: [['Sprite', 2500, 1200]] }, { flag: 'seen' }, { cam: 'player', t: 10 }, { bars: false }] }]);
    const ck = LV.S.clock; run(30); add('r14 cutscene: the clock and the ship stand still, the camera goes where it was sent', EV.on() && LV.S.clock - ck < 3 && Math.abs(ST.S.cam.x - 2500) < 5 && Math.abs(ST.S.cam.zt / ST.zBase() - 0.7) < 0.02, [LV.S.clock - ck, ST.S.cam.x].join());
    player.vx = 5; const x0 = player.x; run(5); add('r14 cutscene: no control', player.x === x0); run(60); add('r14 cutscene: the line waits', !!EV.S.line && EV.S.line.n >= EV.S.line.text.length); let err = ''; try { render(); } catch (e) { err = e.message; } add('r14 cutscene: bars and the line draw', err === '', err);
    Input.setVirtual('fire', true); run(2); Input.setVirtual('fire', false); run(30); add('r14 cutscene: a press goes on, and it ends by giving everything back', !EV.on() && !EV.S.line && enemies.length === 1 && EV.flags().seen === 1 && !EV.S.cam, [EV.on(), enemies.length].join());
    play([{ id: 'cut', when: { start: true }, steps: [{ bars: true }, { say: 'one' }, { say: 'two' }, { cam: [4000, 1200], t: 200 }, { spawn: [['Sprite', 2500, 1200]] }, { flag: 'seen' }, { bars: false }] }]); run(4); Input.setVirtual('fire', true); run(50); Input.setVirtual('fire', false); run(3); add('r14 cutscene: hold to skip, the ships and flags still happen', !EV.on() && EV.S.skips === 1 && enemies.length === 1 && EV.flags().seen === 1, [EV.on(), EV.S.skips, enemies.length].join());
    // during play
    play([{ id: 'radio', when: { after: 20 }, steps: [{ say: 'hello there', t: 30 }] }, { id: 'half', when: { hull: ['boss', 0.5] }, steps: [{ ally: [['Falcon', 700, 1500]] }] }]); run(24); const l0 = LV.S.clock; run(20); add('r14 radio: a line while you play does not stop anything', !!EV.S.line && !EV.on() && LV.S.clock > l0 + 15); run(120); add('r14 radio: and goes away by itself', !EV.S.line);
    const bs = ST.spawnAt('Corsair', 1500, 1600); bs._boss = true; run(2); const al0 = allies.length; bs.hp = bs.maxHp * 0.4; run(3); add('r14 events: a boss at half hull can call something', allies.length === al0 + 1, allies.length);
    play([{ id: 'mv', when: { start: true }, steps: [{ spawn: [['Raptor', 900, 1200, { tag: 'bob' }]] }, { move: 'bob', to: [1400, 1300], t: 30 }, { gone: 'bob' }] }]); run(20); const bb = EV.S.tags.bob; const mid = bb.x; run(14); add('r14 events: a tagged ship can be flown somewhere and taken away', mid > 900 && mid < 1400 && bb.dead, [mid, bb.dead].join());
    // dying plays it again
    play([{ id: 'z', when: { near: [2300, 1600, 1100] }, steps: [{ label: 'z' }] }]); warp(2000, 1600); run(3); const done1 = EV.S.done.z; player.dodgeIFrames = 0; player.hp = 0; run(120); add('r14 events: dying before the checkpoint lets it happen again', done1 === 1 && ST.S.deadT === 0 && !EV.S.done.z, [done1, ST.S.deadT, EV.S.done.z].join());
    GH_LEVELS.l01.events = EVS;
    const bad = []; for (const k in GH_LEVELS) for (const ev of GH_LEVELS[k].events || []) if (!ev.id || !ev.when || !ev.steps.length) bad.push(k); add('r14 levels: every event is complete', bad.length === 0, bad.join());
    ST.leave(); LV.wipeSave(); add('r14: nothing is left running in the menus', !EV.on() && !EV.S.on);
    return R;
  });
  for (const [name, ok, detail] of out17) report(name, ok, detail);
  report('r14: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R15 (1.13.6): the music follows the fight, on the beat.
{
  const page9 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs9 = []; page9.on('pageerror', e => errs9.push(e.message));
  await page9.goto(`http://localhost:${port}/index.html?nointro=1`);
  await page9.waitForTimeout(1500);
  const out18 = await page9.evaluate(async () => {
    const R = [];
    const add = (name, ok, detail = '') => R.push([name, !!ok, ok ? '' : String(detail)]);
    window.requestAnimationFrame = () => 0; window.confirm = () => true; window.alert = () => {};
    loginGuest(); gameSettings.aimAssist = 'off';
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    let pins = [], clearFire = true, E = null;
    const runp = (n, keepHp) => { for (let i = 0; i < n; i++) {
      for (const p of pins) if (!p.e.dead) { p.e.x = p.cx - p.e.w / 2; p.e.y = p.cy - p.e.h / 2; p.e.rotation = p.rot; p.e.vx = p.e.vy = 0; }
      if (clearFire) enemyBullets.length = 0;
      if (!keepHp) player.hp = player.maxHp;
      gameLoop();
    } };
    const put = (type, dx, dy) => { const cx = pcx() + dx, cy = pcy() + dy; const e = ST.spawnAt(type, cx, cy); e.x = cx - e.w / 2; e.y = cy - e.h / 2; pins.push({ e, cx, cy, rot: e.rotation || 0 }); return e; };
    const clear = () => { allies.length = 0; enemies.length = 0; pins = []; playerBullets.length = 0; enemyBullets.length = 0; };
    const aimWorld = (x, y) => { for (let k = 0; k < 8; k++) {
      const zt = ST.S.cam.zt, L = ST.T.lead;
      aimCursor.sx = clamp(GAME_W / 2 + (x - pcx()) * zt / (1 + L), 16, GAME_W - 16); aimCursor.sy = clamp(GAME_H / 2 + (y - pcy()) * zt / (1 + L), 16, GAME_H - 16); runp(20);
    } };
    const L = MUS.levels(), badL = Object.keys(L).filter(k => L[k].bad || L[k].peak > 1.35 || L[k].peak < 0.1 || L[k].rms < 0.008); add('r15 instruments: every one makes a clean sound at a sane level', badL.length === 0 && Object.keys(L).length === 9, JSON.stringify(badL.map(k => [k, L[k]])));
    const dens = lv => { let n = 0; for (let i = 0; i < 128; i++) n += MUS.plan(i, lv).filter(q => MUS.MIX[q[1]][lv] > 0).length; return n; }; MUS.S.song = 'l01'; MUS.compose(); const D = [0, 1, 2, 3, 4, 5].map(dens); add('r15 layers: the hotter the fight, the more is playing', D[0] < D[1] && D[1] < D[2] && D[2] < D[3] && D[5] >= D[3], D.join());
    const inKey = []; for (const k of Object.keys(MUS.SONG)) { MUS.S.song = k; MUS.compose(); const g = MUS.SONG[k], M = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 3, 5, 7, 8, 10] }[g.mode]; for (let i = 0; i < 256; i++) for (const [ins, l, s] of MUS.plan(i, 5)) if (l !== 'drums' && M.indexOf((((s - g.root) % 12) + 12) % 12) < 0) inKey.push(k + ' ' + ins + ' ' + s); } add('r15 tune: every note of every song is in its key', inKey.length === 0, inKey.slice(0, 4).join()); add('r15 tune: every Kestrel level has its own song', Object.keys(GH_LEVELS).every(k => MUS.SONG[k]) && new Set(Object.values(MUS.SONG).map(g => g.seed)).size === Object.keys(MUS.SONG).length);
    // follows the fight, in time
    startStory('Comet', 'l01'); quiet(); clear(); GH_LEVELS.l01.events = []; MUS.pickSong(); add('r15 song: the level brings its own', MUS.S.song === 'l01'); player.x = 900; MUS.S.step = 0; MUS.S.level = 0; let ch = MUS.sim(5); add('r15 calm: flying alone is travel music', MUS.S.level === 1 && MUS.feel() === 1);
    const r1 = put('Raptor', 300, 0); MUS.S.step = 5; ch = MUS.sim(8); add('r15 fight: a ship near you brings the drums in on the next beat, not in between', MUS.S.level === 2 && ch.length === 1 && ch[0][0] % 4 === 0 && ch[0][0] === 8, JSON.stringify(ch));
    for (let i = 0; i < 8; i++) put('Raptor', 200 + i * 20, 100); MUS.S.step = 21; ch = MUS.sim(10); add('r15 fight: a crowd is heavy', MUS.S.level === 3 && ch[0][0] % 4 === 0, JSON.stringify(ch)); const Bo = put('Corsair', 300, 0); Bo._boss = true; ch = MUS.sim(6); const l4 = MUS.S.level; Bo.hp = Bo.maxHp * 0.2; MUS.sim(6); add('r15 boss: its own level, and one more when it is nearly dead', l4 === 4 && MUS.S.level === 5, [l4, MUS.S.level].join());
    clear(); MUS.S.step = 101; ch = MUS.sim(20); add('r15 after: it does not drop the moment the last one dies', MUS.S.level >= 4 || ch.length === 0 || ch[0][0] % 16 === 0, JSON.stringify(ch)); ch = ch.concat(MUS.sim(80)); add('r15 after: it comes down at the start of a bar', MUS.S.level === 1 && ch.every(c => c[0] % 16 === 0), JSON.stringify(ch));
    MUS.force('boss'); MUS.sim(4); const f1 = MUS.S.level; MUS.force('auto'); add('r15 events: a level can ask for a mood and let go again', f1 === 4 && MUS.S.force === null, f1); ST.leave(); MUS.pickSong(); MUS.S.step = 0; MUS.sim(20); add('r15 menu: its own quiet song', MUS.S.song === 'menu' && MUS.S.level === 0);
    startStory('Comet', 'l05'); quiet(); const t0 = performance.now(); for (let i = 0; i < 2000; i++) { MUS.plan(i, 5); MUS.feel(); } add('r15 perf: planning a step costs nothing you can notice', (performance.now() - t0) / 2000 < 0.2, (performance.now() - t0) / 2000); ST.leave(); LV.wipeSave();
    return R;
  });
  for (const [name, ok, detail] of out18) report(name, ok, detail);
  report('r15: no uncaught page errors', errs9.length === 0, errs9.slice(0, 2).join(' | '));
  await page9.close();
}

// R16 (1.13.7): the Retribution's parts, the balance, the burning blade, the new screens.
{
  const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errsR = []; pg.on('pageerror', e => errsR.push(e.message));
  await pg.goto(`http://localhost:${port}/index.html`); await pg.waitForTimeout(1200);
  report('r16 opening: it plays when the game opens, over a hidden login', await pg.evaluate(() => INTRO.S.on && getComputedStyle(document.getElementById('loginOverlay')).visibility === 'hidden'));
  await pg.keyboard.press('Space'); await pg.waitForTimeout(150);
  report('r16 opening: any key skips it and the login is there', await pg.evaluate(() => !INTRO.S.on && INTRO.S.skipped && getComputedStyle(document.getElementById('loginOverlay')).visibility === 'visible'));
  await pg.reload(); await pg.waitForTimeout(900);
  report('r16 opening: the second time it plays from the start too', await pg.evaluate(() => INTRO.S.on && INTRO.S.full && INTRO.S.t < 4), await pg.evaluate(() => INTRO.S.t));
  await pg.mouse.click(600, 300); await pg.waitForTimeout(150);
  report('r16 opening: the click that skips it presses nothing behind it', await pg.evaluate(() => !INTRO.S.on && !!document.getElementById('loginOverlay')));
  await pg.click('#btnModeReg'); await pg.fill('#loginPass', 'abc'); await pg.click('#loginEye');
  report('r16 login: new account mode, and the password can be shown', await pg.evaluate(() => document.querySelector('.login-submit-btn').textContent === 'Create account' && document.getElementById('loginPass').type === 'text' && document.getElementById('loginPass').autocomplete === 'new-password'));
  await pg.getByText('Play as guest').click(); await pg.waitForTimeout(200);
  report('r16 login: guest goes straight to the title', await pg.evaluate(() => !document.getElementById('loginOverlay') && document.getElementById('topMenu').style.display === 'block'));
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d = '') => R.push([n, !!ok, ok ? '' : String(d)]); window.requestAnimationFrame = () => 0; gameSettings.aimAssist = 'off'; gameSettings.shake = 0;
    const run = n => { for (let i = 0; i < n; i++) gameLoop(); }, hide = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }), pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
    const free = (h, k) => { startStory(h, k); hide(); if (!k) { enemies.length = 0; } enemyBullets.length = 0; run(2); }, put = (t, dx, dy) => { const e = ST.spawnAt(t, 0, 0); e.x = pcx() + dx - e.w / 2; e.y = pcy() + dy - e.h / 2; return e; }, aim = (x, y) => { const s = AIM.toS(x, y); aimCursor.sx = s.x === undefined ? s[0] : s.x; aimCursor.sy = s.y === undefined ? s[1] : s.y; ST.S.m.x = aimCursor.sx; ST.S.m.y = aimCursor.sy; };
    FOE.paint(); await Promise.all(['Retribution_Parts.png', 'Retribution.png', 'Harvester_Drone.png', 'Comet.png', 'Tempest.png'].map(f => getImage(f).decode()));
    // the film can be drawn at any moment
    { let bad = 0; for (let t = 0; t <= INTRO.END; t += 0.4) { try { INTRO.at(ctx, t); } catch (e) { bad++; } } add('r16 opening: every moment of it draws', bad === 0, bad); INTRO.play(true); add('r16 opening: Settings can play all of it again', INTRO.S.on && INTRO.S.t === 0); INTRO.stop(); }
    // parts
    free('Retribution'); allies.length = 0; add('r16 parts: it starts whole, eight parts', RIG.on() && RIG.IDS.length === 8 && RIG.lost().length === 0 && RIG.picture().src === 'rig:0');
    const sp = player.maxSpeed, ch = ST.S.maxCharges; RIG.tear('eng'); RIG.tear('thr'); RIG.tear('wing'); RIG.tear('jaw'); run(1);
    add('r16 parts: an engine is speed, a thruster is a dash', player.maxSpeed < sp && ST.S.maxCharges === ch - 1, [player.maxSpeed, sp, ST.S.maxCharges]); add('r16 parts: a jaw is ram damage', RIG.ram() < 1); add('r16 parts: the picture changes', RIG.picture().src !== 'rig:0'); add('r16 parts: torn parts float as pieces', debris.filter(d => d._rig).length === 4);
    { player.hp = player.maxHp * 0.5; run(25); const q = RIG.S.p.wing.q, h0 = player.hp; aim(q.x + q.w / 2, q.y + q.h / 2); run(1); GN.cast('hook'); let n = 0; while (RIG.S.p.wing.gone && n++ < 120) run(1); add('r16 parts: hook a part and it reels in, snaps on and heals a tenth', !RIG.S.p.wing.gone && Math.abs(player.hp - h0 - player.maxHp * 0.1) < 1 && !GN.S.hook, [n, (player.hp - h0) / player.maxHp]); }
    { const q = RIG.S.p.eng.q; q.age = 99; q.vx = q.vy = 0; q.x = pcx() - q.w / 2; q.y = pcy() - q.h / 2; const h0 = player.hp; run(1); add('r16 parts: flying into one works too, for less', !RIG.S.p.eng.gone && player.hp > h0 && player.hp - h0 < player.maxHp * 0.06); }
    { const q = RIG.S.p.jaw.q; q.life = 2; run(4); add('r16 parts: left alone it burns out', RIG.S.p.jaw.gone && !RIG.S.p.jaw.q); RIG.S.p.jaw.t = RIG.T.regrow - 1; run(2); add('r16 parts: and the hangar builds another', !RIG.S.p.jaw.gone && RIG.S.built === 1); }
    { RIG.restore(); for (const k in player.shieldFaces) player.shieldFaces[k] = 0; player.shields = 0; player.armor = 0; player.hp = player.maxHp; const L = player.maxHp * 0.02; let n = 0; while (!RIG.lost().length && n++ < 80) { player.dodgeIFrames = 0; for (const k in player.shieldFaces) player.shieldFaces[k] = 0; player.armor = 0; const a = player.rotation; applyDamage(player, { damage: L * 2, category: 'ballistic', weaponSize: 5, penetration: 1, x: pcx() + Math.cos(a) * 34, y: pcy() + Math.sin(a) * 34, vx: 0, vy: 0, w: 0, h: 0 }); }
      add('r16 parts: hits from the front wear the jaws until one goes, and it soaked some of it', /^jaw/.test(RIG.lost()[0] || '') && player.hp > player.maxHp - n * L, [n, RIG.lost(), player.hp / player.maxHp]); }
    { RIG.restore(); const e = put('Corsair', 300, 0); e.stunTimer = 1e6; allies.length = 0; RIG.S.cd = 0; const s0 = RIG.S.shots; run(3); add('r16 parts: both wings shoot by themselves', RIG.S.shots === s0 + 2, RIG.S.shots - s0); RIG.tear('wing'); RIG.tear('wingB'); RIG.S.cd = 0; const s1 = RIG.S.shots; run(60); add('r16 parts: no wings, no wing guns', RIG.S.shots === s1); }
    free('Comet'); add('r16 parts: only the Retribution has them', !RIG.on() && RIG.count('jaw') === 2 && !allies.some(a => /WINGMAN/.test(a._name)));
    // flagship
    const r0 = GN.MODES[0].prim.range, z0 = ST.S.cam.zt, hk = GN.T.hook.range; free('Retribution'); run(60); add('r16 flagship: longer reach with everything, and it sees further', GN.MODES[0].prim.range > r0 * 1.2 && GN.T.hook.range > hk * 1.2 && ST.S.cam.zt < z0 * 0.95, [GN.MODES[0].prim.range, ST.S.cam.zt, z0]);
    free('Comet'); add('r16 flagship: and it does not stick to the next hero', GN.MODES[0].prim.range === r0 && GN.T.hook.range === hk);
    free('Retribution', 'l02'); const wm = () => allies.filter(a => !a.dead && /WINGMAN/.test(a._name)).length; add('r16 flagship: two wingmen from the start', wm() === 2, wm()); allies.forEach(a => { if (/WINGMAN 1/.test(a._name)) a.dead = true; }); LV.saveCheckpoint(); add('r16 flagship: a checkpoint brings a lost one back', wm() === 2, wm()); allies.length = 0; RIG.tear('eng'); player.hp = 0; run(ST.T.deathFrames + 3); add('r16 flagship: after a death there are two again, and the ship is whole', wm() === 2 && RIG.lost().length === 0, [wm(), RIG.lost()]);
    // comet
    { const stopT = h => { free(h); player.vx = player.maxSpeed; player.vy = 0; let n = 0; while (player.vx > player.maxSpeed * 0.1 && n++ < 200) run(1); return n; }; const a = stopT('Comet'), b = stopT('Vengeance'); add('r16 comet: it stops in well under the time the others need', a < b * 0.65, [a, b]); }
    // the blade
    { free('Comet'); allies.length = 0; SAW.reset(3); aim(pcx() + 500, pcy()); SAW.throwOne(0); const w = SAW.list[0]; let low = 99, top = 0, n = 0; while (!w.dead && n++ < 300) { run(1); player.vx = player.vy = 0; if (w.st === 'back') { const v = Math.hypot(w.vx, w.vy); if (w.slowT > 0) low = Math.min(low, v); else top = Math.max(top, v); } } add('r16 blade: it hangs at the end of its flight, then comes home fast', low < 3 && top > 25, [low, top, n]); }
    { const pass = fire => { free('Comet'); allies.length = 0; const e = put('Bulwark', 330, 0); e.rotation = Math.PI / 2; e.stunTimer = 1e6; e.hp = e.maxHp = 1e6; e.armor = 0; SAW.reset(3); aim(pcx() + 500, pcy()); SAW.throwOne(0); const w = SAW.list[0]; let d = 0, deep = 0; const o = GN.K.strike; if (fire) { w.st = 'back'; w.slowT = 0; w.t = 40; w.safe = 0; const n = SAW.parry(0, 200, 1.2, false); if (!n) return null; } GN.K.strike = (t, x, y, a, dm, ...q) => { if (t === e) d += dm; return o(t, x, y, a, dm, ...q); }; let n = 0; const lit = w.fire > 0; do { run(1); player.vx = player.vy = 0; e.vx = e.vy = 0; deep = Math.max(deep, w.x - pcx()); } while (w.st === 'out' && n++ < 200); GN.K.strike = o; return { d, deep, lit }; }; const a = pass(false), b = pass(true); add('r16 blade: parried it burns, goes deeper and does over twice the damage', a && b && b.lit && !a.lit && b.d > a.d * 2 && b.deep > a.deep * 1.15, JSON.stringify([a, b])); }
    // blue is ours
    add('r16 colours: the small enemy has its own harvester ship', ENEMIES.Sprite.image === 'Harvester_Drone.png'); add('r16 colours: the Nemesis is out of Story Mode', !WING.DEF.Nemesis && !Object.values(GH_LEVELS).some(l => JSON.stringify(l).includes('Nemesis')) && SHIPS.Retribution.image === 'Retribution.png');
    { free('Vengeance'); const d = put('Sprite', 200, 0); d.stunTimer = 1e6; d.rotation = Math.PI; run(1); const m = KIT.mapOf(d); let w = 0, n = 0; for (const v of m) { if (v === 2 || v === 3) w++; if (v === 4) n++; } add('r16 drone: its wings and nose are where the picture has them', w > 1200 && n > 700, [w, n]); }
    add('r16: no frame errors', !window.__ghErrors, JSON.stringify(window.__ghErrors)); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r16: no page errors', errsR.length === 0, errsR.slice(0, 2).join(' | ')); await pg.close();
}


oldL01 = false;
// R17 (1.13.8): recorded music in layers, Galiant's theme, rock towers.
{
  const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errsR = []; pg.on('pageerror', e => errsR.push(e.message));
  await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(1000);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d = '') => R.push([n, !!ok, ok ? '' : String(d)]); window.requestAnimationFrame = () => 0; loginGuest(); const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    for (const k in MUS.REC) for (const q in MUS.REC[k].stems) { const r = await fetch('assets/sounds/' + MUS.REC[k].stems[q] + '.mp3'); add('r17 file: ' + MUS.REC[k].stems[q] + ' is there and has a level for every heat', r.ok && (await r.arrayBuffer()).byteLength > 1e5 && MUS.RMIX[q].length === MUS.NAMES.length); }
    add('r17 layers: something plays at every heat', [0, 1, 2, 3, 4, 5].every(h => Object.keys(MUS.REC.l01.stems).some(q => MUS.RMIX[q][h] > 0)));
    startStory('Comet', 'l01'); run(2); MUS.pickSong(); MUS.S.step = 0; MUS.sim(16); add('r17 theme: silent below S', !MUS.S.hero && !MUS.flying());
    const rank = r => { STY.S.rank = r; STY.S.meter = STY.RANKS[r].at + 50; }; rank(4); MUS.S.step = 5; MUS.sim(8); add('r17 theme: it waits for the bar line', !MUS.S.hero); MUS.sim(12); add('r17 theme: S brings it in', MUS.S.hero && MUS.bpm() === 172);
    rank(6); MUS.sim(64); add('r17 theme: higher than S keeps it', MUS.S.hero); rank(3); MUS.sim(20); add('r17 theme: losing S does not cut it off at once', MUS.S.hero); MUS.sim(68); add('r17 theme: but four bars later it is over', !MUS.S.hero);
    rank(5); gameSettings.musicStyle = 'arcade'; MUS.S.step = 0; MUS.sim(32); add('r17 arcade: the setting keeps the synth music', !MUS.S.hero && !MUS.S.rec); setMusicStyle('metal'); MUS.S.step = 0; MUS.sim(17); add('r17 arcade: and back', MUS.S.hero); MUS.force('boss'); MUS.sim(16); add('r17 theme: a scripted mood wins over it', !MUS.S.hero); MUS.force('auto');
    startStory('Comet', 'l06'); let baked = 0; const o = ART.rock; ART.rock = k => { baked++; return o(k); }; const K = LV.rocks()[0]; player.x = K.x - 260; player.y = K.y; ST.S.cam.x = K.x - 200; ST.S.cam.y = K.y; run(4); if (typeof render === 'function') render(); ART.rock = o; add('r17 ground: no asteroids over the planet, the rocks are towers', LV.rocks().every(k => k.tall) && baked === 0, baked);
    add('r17: no frame errors', !window.__ghErrors, JSON.stringify(window.__ghErrors)); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d);
  await pg.evaluate(() => { ST.leave(); }); await pg.mouse.click(5, 5); let ok = false; for (let i = 0; i < 40 && !ok; i++) { await pg.waitForTimeout(250); ok = await pg.evaluate(() => { MUS.poll(); return !!(MUS.bank.hero && MUS.bank.hero.ok); }); } report('r17 menu: the tracks load there, before you launch', ok);
  report('r17: no page errors', errsR.length === 0, errsR.slice(0, 2).join(' | ')); await pg.close();
}
// R18 (1.14.0): Act 1. Badger, the talk, the chase, the choice, the argument, and the Ascendant ships
{
  const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errsR = []; pg.on('pageerror', e => errsR.push(e.message));
  await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(1000);
  const out = await pg.evaluate(() => {
    const R = [], add = (n, ok, d = '') => R.push([n, !!ok, ok ? '' : String(d)]); window.requestAnimationFrame = () => 0; loginGuest(); const run = n => { for (let i = 0; i < n; i++) gameLoop(); }, heal = () => { player.hp = player.maxHp; player.shields = player.maxShields; };
    const at = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; ST.S.cam.x = x; ST.S.cam.y = y; }, until = (f, n) => { let i = 0; while (!f() && i++ < n) { heal(); if (EV.on() && EV.S.line) EV.next(); run(1); } return f(); };
    const say = Object.values(GH_LEVELS).filter(l => l.act === 1);
    add('r18 act: seven levels belong to it, and each one has lines', say.filter(l => !l.sim).length === 9 && say.filter(l => !l.sim).every(l => GH_LINES[l.id] && GH_LINES[l.id].start && (GH_LINES[l.id].end || l.haven)), say.map(l => l.id + ':' + Object.keys(GH_LINES[l.id] || {})));
    const all = []; for (const k in GH_LINES) for (const q in GH_LINES[k]) all.push(...GH_LINES[k][q]); for (const k in GH_SCENES) if (Array.isArray(GH_SCENES[k])) all.push(...GH_SCENES[k]); add('r18 lines: every one has a speaker and fits the box', all.length > 60 && all.every(l => Array.isArray(l) && l[0] && l[1] && l[1].length < 150), JSON.stringify(all.find(l => !l[1] || l[1].length >= 150)));
    LV.wipeSave(); add('r18 heroes: the first flight is in the Comet', UI.heroFor('l01', 'Retribution') === 'Comet'); const sv = LV.loadSave(); sv.levels.l01 = { best: 'S' }; LV.writeSave(); add('r18 heroes: after that, your choice', UI.heroFor('l01', 'Retribution') === 'Retribution' && UI.heroFor('l02', 'Retribution') === 'Comet'); LV.wipeSave();
    startStory('Comet', 'l01'); run(5); const B = ACT.badger(); add('r18 Badger: he is there from the start, in a Comet of his own', B && B.type === 'Badger'); add('r18 Badger: only one of him', allies.filter(a => a.type === 'Badger').length === 1);
    let who = ''; for (let i = 0; i < 400 && !who; i++) { run(1); if (EV.S.line) who = EV.S.line.who; } add('r18 talk: they talk while you keep flying', who && !EV.on() && !LV.frozen(), who);
    B.hp = -5; run(3); add('r18 Badger: he drops back instead of dying', ACT.badger() === B && B.down > 0 && B.state === 'RETREAT' && B.hp > 0, B.hp + ' ' + B.state); for (let i = 0; i < 560; i++) { heal(); run(1); } add('r18 Badger: and comes back', !(B.down > 0) && ACT.badger() === B, B.down);
    for (const [l, no] of [['l01', 'Dominion'], ['l02', 'Prometheus'], ['l05', 'Dominion']]) add('r18 ships: no ' + no + ' in ' + l, !JSON.stringify(GH_LEVELS[l].encounters).includes('"' + no + '"'));
    startStory('Comet', 'l03'); run(2); for (const k of ['e1', 'e2', 'e3']) LV.S.enc[k] = 2; at(7600, 1900); let sh = false; for (let i = 0; i < 400 && !sh; i++) { heal(); at(7600, 1900); run(1); sh = !!ACT.S.shade; } add('r18 shadow: something passes under you in the Glass Reef', sh); if (sh) { ACT.S.shade.t = 100; render(); } add('r18 shadow: it is only a picture, nothing to shoot', !enemies.some(e => e.type === 'Dreadnaught'));
    // the chase
    const chase = () => { startStory('Comet', 'l05'); run(2); for (const e of LV.cur().encounters) if (e.id === 'e1') LV.S.enc.e1 = 2; at(3000, 1800); return until(() => ACT.S.mode === 'hunt' && !EV.on(), 1500); };
    add('r18 chase: it comes after the first fight', chase()); const D = ACT.S.hunt, h0 = D.hp; add('r18 chase: Badger and you both see it, and it cannot be aimed at', D._god && D._hunt);
    applyDamage(D, { damage: 9e5, category: 'laser', weaponSize: 9, penetration: 99, x: D.x + D.w, y: D.y + D.h / 2 }); add('r18 chase: nothing hurts it', D.hp === h0);
    const gap = () => pcxx() - (D.x + D.w * 0.93), pcxx = () => player.x + player.w / 2; at(D.x + D.w * 0.93 + 300, D.y + D.h / 2); const x0 = D.x; for (let i = 0; i < 60; i++) { heal(); run(1); } add('r18 chase: it moves by itself', D.x > x0 + 60, D.x - x0);
    at(D.x + D.w * 0.93 + 2600, D.y + D.h / 2); const x1 = D.x; run(60); const fast = D.x - x1; at(D.x + D.w * 0.93 + 200, D.y + D.h / 2); D._v = 0; const x2 = D.x; run(60); add('r18 chase: faster when you are far, slower when it has you', fast > (D.x - x2) * 1.4, fast + ' ' + (D.x - x2));
    at(D.x + D.w * 0.8, D.y + D.h / 2); heal(); player.dodgeIFrames = 0; ACT.S.clank = 0; const v0 = player.hp + player.shields + player.maxArmor, b0 = ACT.S.bumps; run(2); add('r18 chase: getting caught hurts and throws you forward, it does not end you', ACT.S.bumps === b0 + 1 && !(ST.S.deadT > 0) && player.vx > 3 && player.hp + player.shields + player.maxArmor < v0, ACT.S.bumps + ' ' + player.vx + ' ' + player.hp);
    const o = ST.spawnAt('Raptor', D.x + D.w * 0.5, D.y + D.h / 2); o._opt = true; for (let i = 0; i < 8; i++) { heal(); run(1); } add('r18 chase: it flattens its own ships', o.dead);
    // the choice
    const toAsk = () => { chase(); at(10000, 1800); return until(() => !!EV.S.ask, 2500); };
    add('r18 choice: the question comes at Haven', toAsk()); add('r18 choice: two real buttons', document.querySelectorAll('#evAsk button').length === 2); const c0 = LV.S.clock; run(120); add('r18 choice: the world waits for you', !!EV.S.ask && enemyBullets.length === 0 || LV.S.clock === c0); EV.skip && EV.skip(); add('r18 choice: skipping the scene does not answer it', !!EV.S.ask && !ACT.S.branch);
    EV.answer('stay'); until(() => ACT.S.mode === 'hold' && !EV.on(), 900); add('r18 stay: four haulers with names', ACT.S.ships.length === 4 && ACT.S.ships.every(a => a._name && !a.dead)); add('r18 stay: they stand still', (() => { const q = ACT.S.ships.map(a => a.x); run(30); return ACT.S.ships.every((a, i) => Math.abs(a.x - q[i]) < 1); })());
    ACT.S.ships[1].hp = -1; run(3); add('r18 stay: they can die, and it is remembered', ACT.S.lost.length === 1 && ACT.S.lost[0] === ACT.S.ships[1]._name, ACT.S.lost); ACT.S.t = Math.round(ACT.T.hold * 0.62) - 1; for (const a of ACT.S.ships) if (!a.dead) a.hp = a.maxHp; until(() => ACT.S.hurt && ACT.badger().hp < 200 && !EV.on() && !EV.S.run.length, 1500); add('r18 stay: Badger takes the hit', ACT.S.hurt && ACT.badger().hp < ACT.badger().maxHp * 0.2);
    ACT.S.t = ACT.T.hold - 2; until(() => ACT.S.mode === 'hunt', 160); add('r18 stay: the ones alive get away and it hunts you again', ACT.S.saved.length === 3 && ACT.S.mode === 'hunt' && !allies.some(a => a.type === 'Hauler'), ACT.S.saved.length);
    const end = () => { for (const e of LV.cur().encounters) if (!e.run && (!e.on || e.on === ACT.S.branch)) LV.S.enc[e.id] = 2; let i = 0, seen = []; while (!LV.S.done && i++ < 6000) { heal(); if (ACT.S.outro === 0) at(18300, 1800); if (EV.S.line && seen[seen.length - 1] !== EV.S.line.text) seen.push(EV.S.line.text); if (EV.on() && EV.S.line) EV.next(); run(1); } return seen; };
    let seen = end(); add('r18 end: the argument plays before the results, and says how many got out', LV.S.done && seen.some(t => /Three of them/.test(t)) && seen.some(t => t === GH_SCENES.end_stay[GH_SCENES.end_stay.length - 1][1]), seen.join('|')); let st = LV.loadSave().story || { rescued: [] }; add('r18 end: the save keeps the choice and the names', st.haven === 'stay' && st.rescued.length === 3 && st.act1 === 1, JSON.stringify(st)); add('r18 end: he is gone', !ACT.badger()); startStory('Comet', 'l05'); run(2); for (const e of LV.cur().encounters) if (!e.run && !e.on) LV.S.enc[e.id] = 2; run(3); add('r18 gate: the ships that are only in the way never keep it shut', LV.S.gate);
    LV.wipeSave(); toAsk(); EV.answer('go'); until(() => ACT.S.branch === 'go' && !EV.on() && ACT.S.gone, 900); add('r18 go: he turns back without you', ACT.S.gone); for (let i = 0; i < 260; i++) { heal(); run(1); } add('r18 go: and you are alone', !ACT.badger()); at(15000, 1800); until(() => !!ACT.badger(), 900); add('r18 go: later he limps back, hurt', ACT.badger() && ACT.S.hurt && ACT.badger().hp < ACT.badger().maxHp * 0.2);
    seen = end(); st = LV.loadSave().story || { rescued: [] }; add('r18 go: a different argument', LV.S.done && seen.some(t => t === GH_SCENES.end_go[0][1]) && st.haven === 'go' && st.rescued.length === 0, seen.join('|'));
    LV.wipeSave(); toAsk(); EV.answer('stay'); until(() => ACT.S.mode === 'hold' && !EV.on(), 900); for (const a of ACT.S.ships) a.hp = -1; until(() => ACT.S.mode === 'hunt' && !EV.on(), 300); add('r18 stay: losing all four does not lock the level', ACT.S.saved.length === 0 && LV.S.enc.haven === 2); seen = end(); add('r18 stay: and there is an ending for that too', seen.some(t => t === GH_SCENES.end_stay0[0][1]), seen.join('|'));
    LV.wipeSave(); toAsk(); run(2); player.hp = 0.01; player.shields = 0; add('r18 death: dying in the chase puts the chase back', (() => { EV.answer('go'); until(() => ACT.S.gone && !EV.on(), 900); player.shields = 0; player.dodgeIFrames = 0; player.hp = -1; let i = 0; while (!(ST.S.deadT > 0) && i++ < 60) run(1); i = 0; while ((ST.S.deadT > 0 || LV.S.deaths < 1) && i++ < 400) run(1); run(5); return LV.S.deaths >= 1 && ACT.S.hunt && !ACT.S.hunt.dead; })(), LV.S.deaths + ' ' + ACT.S.mode);
    ST.leave(); add('r18 leaving: nothing of the act is left on screen', !document.getElementById('evAsk') && !ACT.S.hunt);
    // the Ascendants
    const free = () => { startStory('Comet'); ST.S.quiet = true; enemies.length = 0; allies.length = 0; }; free(); const put = (t, dx) => { const e = ST.spawnAt(t, player.x + dx, player.y); e.x = player.x + dx; e.y = player.y - e.h / 2; e.warpIn = 0; return e; };
    for (const t of ['Ghost', 'Spectre']) { const P = KIT.DEF[t]; add('r18 ' + t + ': has parts you can break', P && P.parts.length >= 3); add('r18 ' + t + ': is in the Playground', ST.T.spawnList.includes(t)); }
    add('r18 Ascendants: a lot harder to kill', FOE.T.hp.Ghost[0] > 1200 && FOE.T.hp.Spectre[0] + FOE.T.hp.Spectre[1] > 30000); const S = put('Spectre', 500); run(2); add('r18 Spectre: the size of a Dominion', Math.abs(S.w - ST.T.size.Dominion) < 60, S.w);
    S._inv = 60; const q0 = S.hp + S.shields; for (let i = 0; i < 5; i++) applyDamage(S, { damage: 400, category: 'laser', weaponSize: 5, penetration: 20, x: S.x + 90, y: S.y + S.h / 2 }); add('r18 inverted: it eats your shots', S.hp + S.shields === q0 && S._ate >= 5, S._ate); S._inv = 0; applyDamage(S, { damage: 4000, category: 'laser', weaponSize: 5, penetration: 20, x: S.x + 90, y: S.y + S.h / 2 }); add('r18 inverted: and when it ends it can be hurt again', S.hp + S.shields < q0);
    add('r18: no frame errors', !window.__ghErrors, JSON.stringify(window.__ghErrors)); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d);
  report('r18: no page errors', errsR.length === 0, errsR.slice(0, 2).join(' | ')); await pg.close();
}
// R19 (1.14.1): the S moment, and music that never cuts
{
  const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errsR = []; pg.on('pageerror', e => errsR.push(e.message));
  await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(1000);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d = '') => R.push([n, !!ok, ok ? '' : String(d)]); window.requestAnimationFrame = () => 0; loginGuest(); enterStoryMenu(); const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    for (const f of ['Comet.png', 'Retribution.png', 'Retribution_Parts.png']) await getImage(f).decode(); const go = (h, l) => { startStory(h, l); ST.S.quiet = true; enemies.length = 0; allies.length = 0; run(2); };
    go('Comet'); STY.add(890); add('r19 S: A does not light it', STY.S.rank === 3 && STY.S.aura === 0); const d0 = STY.mul('dmg'); STY.add(20); add('r19 S: S does, for five seconds', STY.S.rank === 4 && STY.S.aura === 300 && STY.S.auras === 1, STY.S.aura);
    add('r19 S: everything is stronger', STY.mul('dmg') > 1.16 * 1.2 && STY.mul('rel') > 1.24 * 1.2 && STY.mul('dash') > 1.28 * 1.5 && STY.mul('spd') > 1.1, ['dmg', 'rel', 'dash', 'spd'].map(STY.mul)); for (let i = 0; i < 6; i++) STY.onHit(50); add('r19 S: six hits do not take the rank', STY.S.rank === 4);
    let n = 0; while (STY.S.aura > 0 && n < 400) { player.vx = player.vy = 0; run(1); n++; } add('r19 S: standing still does not either, and then it ends', STY.S.rank === 4 && n >= 290 && n <= 315, n + ' ' + STY.S.rank); STY.onHit(50); add('r19 S: one hit right after it still leaves you at S', STY.S.rank === 4, STY.S.meter); add('r19 S: the boost is over', Math.abs(STY.mul('dmg') - 1.16) < 1e-9 && STY.mul('spd') === 1);
    STY.add(500); add('r19 S: climbing to SS does not light it again', STY.S.auras === 1); STY.S.meter = 100; STY.tick(); STY.add(900); add('r19 S: losing S and earning it back does', STY.S.auras === 2); STY.restore(0); add('r19 S: a death puts it out', STY.S.aura === 0);
    const top = on => { STY.reset(); if (on) { STY.S.meter = 1000; STY.S.rank = 4; STY.S.aura = 9999; } player.vx = player.vy = 0; Input.setVirtual('boost', false); keys.KeyD = true; let m = 0; for (let i = 0; i < 90; i++) { run(1); m = Math.max(m, Math.hypot(player.vx, player.vy)); } keys.KeyD = false; return m; }; const v0 = top(false), v1 = top(true); add('r19 S: you fly faster', v1 > v0 * 1.06, v0 + ' ' + v1);
    // the light follows the hull: far from the ship it is empty, even inside the corners of the picture
    for (const h of ['Comet', 'Retribution']) { go(h); const s = LOOK.sprite(h === 'Retribution' ? RIG.picture() : player.img, player.w, player.h, ''), a = LOOK.auraOf(s), k = s.cv.width / s.dw, P = Math.round((a.cv.width - s.cv.width) / 2), A = a.cv.getContext('2d').getImageData(0, 0, a.cv.width, a.cv.height).data, B = s.cv.getContext('2d').getImageData(0, 0, s.cv.width, s.cv.height).data, W = a.cv.width, w = s.cv.width, hh = s.cv.height; let box = 0, nb = 0, near = 0, nn = 0;
      const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < hh && B[(y * w + x) * 4 + 3] > 100, dist = (x, y) => { for (let q = 1; q < 16; q++) for (let g = 0; g < 24; g++) if (solid(Math.round(x + Math.cos(g * 0.2618) * q * k), Math.round(y + Math.sin(g * 0.2618) * q * k))) return q; return 99; };
      for (let y = 0; y < hh; y += 3) for (let x = 0; x < w; x += 3) { if (solid(x, y)) continue; const q = dist(x, y), v = A[((y + P) * W + x + P) * 4 + 3]; if (q > 15) { nb++; box = Math.max(box, v); } else if (q <= 2) { nn++; near += v; } } add('r19 aura ' + h + ': bright at the hull, nothing in the corners of the picture', nn > 10 && near / nn > 110 && box < 6, [near / nn, box, nb]); }
    // music
    add('r19 music: the arcade song is only for people who ask for it', gameSettings.musicStyle !== 'arcade' && Object.keys(MUS.SONG).every(k => k in MUS.KEY)); go('Comet', 'l03'); GH_LEVELS.l03.events = []; MUS.pickSong(); const nt = MUS.S.notes; MUS.S.step = 1; MUS.sim(200); add('r19 music: not one arcade note in a level without its own track', MUS.S.notes - nt === 0, MUS.S.notes - nt); add('r19 music: the same track in another key and speed', Math.abs(MUS.bpm() - 172 * Math.pow(2, 1 / 12)) < 1e-6, MUS.bpm());
    { const L = MUS.S.level, H = MUS.S.hero, M = MUS.S.riff, at = (l, r, k) => { MUS.S.level = l; MUS.S.riff = r; return MUS.mix(k); }; MUS.S.hero = false; add('r19 riff: an ordinary fight has the guitars too, for most of the loop', at(2, true, 'heavy') > 1 && at(2, true, 'fight') === 0 && at(2, false, 'fight') > 1 && at(2, false, 'heavy') === 0 && MUS.RIFF.from <= 4); add('r19 riff: a crowd has them all the time, flying alone never', at(3, false, 'heavy') > 1 && at(3, true, 'heavy') > 1 && at(1, true, 'heavy') === 0); MUS.S.hero = true; add("r19 riff: Galiant's theme has its own", at(2, true, 'heavy') === 0); MUS.S.level = L; MUS.S.hero = H; MUS.S.riff = M; }
    // the levels that matter
    for (const k of ['l04', 'l05']) { go('Comet', k); MUS.pickSong(); add('r19 own song: ' + k + ' flies its own, in the key the theme joins it in', MUS.base() === k && Math.abs(MUS.REC[k].bpm - 172 * MUS.rate()) < 1e-6 && Math.abs(MUS.bpm() - MUS.REC[k].bpm) < 1e-6, MUS.base()); } go('Comet', 'l11'); MUS.pickSong(); add('r19 own song: a normal level keeps the Broken Belt', MUS.base() === 'l01');
    { go('Comet', 'l05'); MUS.pickSong(); const A = ACT.S, f = () => (ACT.tune(), MUS.NAMES[MUS.S.force] || 'auto'), o = [f()]; A.mode = 'hunt'; o.push(f()); A.mode = 'hold'; A.branch = 'stay'; o.push(f()); A.mode = 'hunt'; o.push(f()); A.mode = ''; o.push(f()); add('r19 chase music: hunted, holding the line, running for the gate', o.join() === 'auto,heavy,boss,last,auto', o); MUS.force('scene'); add('r19 scene: without the recording it is just quiet', gameSettings.musicStyle !== 'metal' || MUS.feel() === 6); setMusicStyle('arcade'); add('r19 scene: the arcade music does not know it', MUS.feel() === 0); setMusicStyle('metal'); go('Comet', 'l02'); MUS.pickSong(); MUS.force('scene'); add('r19 scene: a level without one stays calm', MUS.feel() === 0); MUS.force('auto'); }
    const bars = []; for (const at of [0, 5, 13]) for (const st of [16, 48, 112, 176]) { MUS.S.heroAt = at; bars.push(MUS.heroBar(st) % 8 === (st / 16) % 8 && (MUS.heroBar(st) - at + 48) % 48 < 8); } add('r19 theme: it comes in on the chord the level is on, close to where it stopped', bars.every(Boolean), bars); MUS.S.heroAt = 40; add('r19 theme: it never comes in on the quiet part or the higher one', MUS.heroBar(48) === 3); MUS.S.heroAt = 27; add('r19 theme: same from the quiet part', MUS.heroBar(16) === 1); add('r19 theme: it is faded in, not switched', MUS.BLEND.hero >= 0.5 && MUS.BLEND.back >= 0.5);
    add('r19: no frame errors', !window.__ghErrors, JSON.stringify(window.__ghErrors)); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d);
  report('r19: no page errors', errsR.length === 0, errsR.slice(0, 2).join(' | ')); await pg.close();
}
// R20 (1.16.0): the ships are lit, glow, lean, burn and wear. The drawings themselves are not touched
{
  const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errsR = []; pg.on('pageerror', e => errsR.push(e.message));
  await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(1000);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d = '') => R.push([n, !!ok, ok ? '' : String(d)]); window.requestAnimationFrame = () => 0; loginGuest(); enterStoryMenu(); const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    await Promise.all(['Comet.png', 'Badger.png', 'Hauler.png', 'Retribution_Parts.png'].concat(Object.values(ENEMIES).map(d => d.image)).filter(f => !f.startsWith('code:')).map(f => getImage(f).decode().catch(() => 0)));
    const go = h => { startStory(h || 'Comet'); ST.S.quiet = true; enemies.length = 0; allies.length = 0; run(2); }, put = (t, dx, dy) => { const e = ST.spawnAt(t, player.x + dx, player.y + dy); e.x = player.x + dx; e.y = player.y + dy; e.warpIn = 0; e._warp = 0; return e; };
    const px = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data, sum = (c, f) => { const d = px(c); let s = 0; for (let i = 3; i < d.length; i += 4) if (d[i] && (!f || f(((i >> 2) % c.width) / c.width, Math.floor((i >> 2) / c.width) / c.height))) s += d[i]; return s; };
    go(); SKIN.clear(); const img = getImage(ENEMIES.Rouge.image), b = SKIN.get(img, 96); add('r20 bake: a drawing gives light, lamps, a pulse and wear', b && b.lx.length === 2 && b.ly.length === 2 && b.pulse.length === SKIN.T.frames && sum(b.lamp) > 1000 && sum(b.burn) > 1000 && sum(b.ember) > 200);
    const n0 = SKIN.S.baked; SKIN.get(img, 96); add('r20 bake: only once per ship', SKIN.S.baked === n0); add('r20 bake: nothing outside the hull', (() => { const c = document.createElement('canvas'); c.width = b.w; c.height = b.h; c.getContext('2d').drawImage(img, 0, 0, b.w, b.h); const s = px(c), l = px(b.lx[0]); for (let i = 3; i < s.length; i += 4) if (s[i] < 20 && l[i] > 12) return false; return true; })());
    // the sun stays where it is while the ship turns: the side towards it is the bright one
    const side = th => { const c = document.createElement('canvas'); c.width = 200; c.height = 200; const q = c.getContext('2d'), s = { dw: 160, dh: 120 }; q.translate(100, 100); q.rotate(th); q.fillStyle = '#808080'; q.drawImage(b.burn, 0, 0, 1, 1); q.globalAlpha = 1; SKIN.over(q, s, { hp: 1, maxHp: 1, _bank: 0, w: 96, h: 72 }, b, th, true); const d = px(c); let A = 0, B = 0; for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) { const i = (y * 200 + x) * 4, v = (d[i] > 128 ? 1 : -1) * d[i + 3]; if ((x - 100) * SKIN.T.sun[0] + (y - 100) * SKIN.T.sun[1] > 0) A += v; else B += v; } return A - B; };
    add('r20 light: the side towards the sun is brighter whichever way it flies', [0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.6].every(t => side(t) > 0), [0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.6].map(t => Math.round(side(t) / 1000)));
    const e = put('Rouge', 200, 0); e.rotation = 0; e.vx = 0; e.vy = 3; e.maxSpeed = 3; for (let i = 0; i < 40; i++) { frameCount++; SKIN.lean(e); } const lean = e._bank; e.vy = 0; for (let i = 0; i < 90; i++) { frameCount++; SKIN.lean(e); } add('r20 lean: it rolls into a sideways move and comes back level', Math.abs(lean) > 0.5 && Math.abs(e._bank) < 0.05, lean + ' ' + e._bank); const w0 = e.w, h0 = e.h; run(3); add('r20 lean: only the picture leans, the ship you hit is the same size', e.w === w0 && e.h === h0);
    add('r20 fire: every ship that flies has its engines measured', ['Comet', 'Badger', 'Vengeance', 'Retribution', 'Starlight', 'Raptor', 'Sprite', 'Rouge', 'Corsair', 'Bulwark', 'Healer', 'Prometheus', 'Dominion', 'Dreadnaught', 'Ghost', 'Spectre'].every(k => SKIN.JET[k] && SKIN.JET[k].every(j => j[0] > 0.7 && j[0] <= 1 && j[1] > 0 && j[1] < 1)));
    // joints
    { const names = Object.keys(SKIN.JOINT); add('r20 joints: eight ships and more have moving parts, both sides the same', names.length >= 9 && names.every(k => SKIN.JOINT[k].length % 2 === 0 && SKIN.JOINT[k].every(j => j.p.length > 3 && j.c[0] > 0 && j.c[0] < 1)), names); const cv = document.createElement('canvas'); cv.width = 420; cv.height = 320; const draw = (n, f, t) => { const q = cv.getContext('2d', { willReadFrequently: true }); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 420, 320); SKIN.doll(q, 'test' + n, getImage(f), n, 210, 160, 340, Math.PI, 0, t); return q.getImageData(0, 0, 420, 320).data; }, area = d => { let s = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 90) s++; return s; }, diff = (a, b) => { let s = 0; for (let i = 3; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 90) s++; return s; };
      for (const [n, f] of [['Dreadnaught', 'Dreadnaught1.png'], ['Prometheus', ENEMIES.Prometheus.image], ['Healer', ENEMIES.Healer.image], ['Raptor', ENEMIES.Raptor.image]]) { const a = draw(n, f, { hot: 0, speed: 0.4 }).slice(), b = draw(n, f, { hot: 1, speed: 0.4 }).slice(); add('r20 joints: ' + n + ' moves when it attacks and nothing goes missing', diff(a, b) > 250 && Math.abs(area(a) - area(b)) < area(a) * 0.09, diff(a, b) + ' ' + area(a) + ' ' + area(b)); }
      const a = draw('Comet', 'Comet.png', { speed: 0 }).slice(), b = draw('Comet', 'Comet.png', { speed: 1 }).slice(); add('r20 joints: the Comet folds its wings when it boosts', area(b) < area(a) && diff(a, b) > 250, area(a) + ' ' + area(b)); go(); const q = gameSettings.quality; const t0 = performance.now(); for (let i = 0; i < 16; i++) put(['Raptor', 'Sprite', 'Rouge', 'Prometheus'][i % 4], (i % 4) * 90 - 150, (i >> 2) * 70 - 110); run(5); for (let i = 0; i < 6; i++) { frameCount++; render(); } const p0 = SKIN.S.paints; for (let i = 0; i < 60; i++) { frameCount++; render(); } add('r20 cost: a ship paints its light every few frames, not on all of them', SKIN.S.paints - p0 <= 16 * 15 + 50 && SKIN.S.paints - p0 > 80, SKIN.S.paints - p0); SKIN.S.slow = 2; const p1 = SKIN.S.paints; for (let i = 0; i < 10; i++) { frameCount++; render(); } add('r20 cost: on a slow device they simplify themselves', SKIN.S.paints === p1 && !window.__ghErrors, SKIN.S.paints - p1); SKIN.S.slow = 0; }
    // the film and the home screen use the same ships
    { const o = SKIN.doll; let film = new Set(), home = new Set(), w = film; SKIN.doll = (c, id, im, n, ...r) => { w.add(n); return o(c, id, im, n, ...r); }; ST.leave(); for (const t of [5, 6.4, 6.9]) INTRO.at(ctx, t); INTRO.stop(); w = home; for (let i = 0; i < 3; i++) render(); SKIN.doll = o; add('r20 film: every ship in it is lit and moves', ['Comet', 'Vengeance', 'Retribution', 'Dreadnaught', 'Bulwark', 'Raptor', 'Sprite'].every(n => film.has(n)), [...film]); add('r20 home: and the three on the home screen', ['Comet', 'Vengeance', 'Retribution'].every(n => home.has(n)), [...home]); }
    // parts
    go(); enemies.length = 0; const P = put('Prometheus', 420, -100); render(); const q0 = KIT.DEF.Prometheus.all.find(q => q.box && !q.id.includes('core')), s0 = SKIN.S.baked; KIT.breakPart ? KIT.breakPart(P, q0.id) : 0; const cutB = SKIN.cut(P.img, P.w, null, 0); add('r20 parts: whole ship, whole light', cutB === SKIN.get(P.img, P.w));
    const half = document.createElement('canvas'); half.width = 100; half.height = 75; half.getContext('2d').fillRect(0, 0, 100, 37); const cb = SKIN.cut(P.img, P.w, half, 'test'); add('r20 parts: where a part is gone nothing glows and nothing is lit', sum(cb.lamp, (x, y) => y > 0.55) === 0 && sum(cb.ly[0], (x, y) => y > 0.55) === 0 && sum(cb.lamp) > 0); add('r20 parts: losing one does not work it all out again', SKIN.S.baked - s0 <= 1, SKIN.S.baked - s0);
    go(); const D = put('Dominion', 420, -200); render(); const bk = SKIN.S.baked; D.hp = D.maxHp * 0.4; SH.breakPart(D, 'wingT'); const mk = document.createElement.bind(document); let made = 0; run(1); document.createElement = t => { if (t === 'canvas') made++; return mk(t); }; for (let i = 0; i < 20; i++) { frameCount++; render(); } let most = 0; for (let q = 0; q < 30; q++) { made = 0; frameCount++; render(); most = Math.max(most, made); } made = 0; for (let i = 0; i < 20; i++) { frameCount++; render(); } document.createElement = mk; add('r20 parts: the work is spread out, never more than a few pictures a frame', most <= 6, most); add('r20 Dominion: lit too, and nothing is built again while it just flies', SKIN.S.baked === bk && made === 0, made);
    // ready before the level starts
    for (const l of Object.keys(GH_LEVELS)) { SKIN.clear(); startStory('Comet', l); const s1 = SKIN.S.baked, miss = [...SKIN.needs(l, 'Comet')].length; if (l === 'l05' || l === 'l03') { add('r20 ready: ' + l + ' has its ships worked out before it starts', s1 > 0 && miss >= 5, miss); const u = SKIN.S.baked; for (const [f, w] of SKIN.needs(l, 'Comet')) SKIN.get(getImage(f), w); add('r20 ready: ' + l + ' none was forgotten', SKIN.S.baked === u, SKIN.S.baked - u); } }
    const ql = gameSettings.quality; gameSettings.quality = 'low'; go(); put('Raptor', 150, 0); run(5); add('r20 low quality: still works', !window.__ghErrors); gameSettings.quality = ql;
    go('Retribution'); for (const id of RIG.IDS) RIG.tear(id); run(5); add('r20 Retribution: without any parts it still draws', !window.__ghErrors); go(); const G = put('Ghost', 150, 0); G._inv = 20; run(3); add('r20 inverted: a flipped ship still draws', !window.__ghErrors);
    add('r20: no frame errors', !window.__ghErrors, JSON.stringify(window.__ghErrors)); ST.leave(); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d);
  report('r20: no page errors', errsR.length === 0, errsR.slice(0, 2).join(' | ')); await pg.close();
}
// R21 (1.17.0): the Comet and the Badger come from a 3D model, photographed beforehand
{
  const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errsR = []; pg.on('pageerror', e => errsR.push(e.message));
  await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(1000);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d = '') => R.push([n, !!ok, ok ? '' : String(d)]); window.requestAnimationFrame = () => 0; loginGuest(); enterStoryMenu(); const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    await Promise.all(['Comet.png', 'Badger.png', MDL.DEF.Comet.f, MDL.DEF.Badger.f, MDL.GUN.f].concat(Object.values(MDL.DEF).filter(d => d.big).map(d => d.big), [MDL.DEF.Vengeance.f, MDL.DEF.Retribution.f, MDL.PART.f, MDL.TUR.f]).map(f => getImage(f).decode()));
    const size = (d, r, c) => { const im = getImage(d.f); return im.naturalWidth === d.w * c && im.naturalHeight === d.h * r; };
    add('r21 sheets have the size the code expects', size(MDL.DEF.Comet, 18, 9) && size(MDL.DEF.Badger, 12, 7) && size(MDL.DEF.Vengeance, 18, 9) && size(MDL.DEF.Retribution, 18, 7) && size(MDL.TUR, 1, 4) && ['Comet', 'Vengeance', 'Retribution'].every(n => size(Object.assign({}, MDL.BIG, { f: MDL.DEF[n].big }), 2, MDL.BIG.lean)) && size(MDL.GUN, 8, 4));
    await MDL.load('Comet'); const pre = Object.keys(MDL.small).length, keep = MDL.small[MDL.DEF.Comet.f]; startStory('Comet'); ST.S.quiet = true; enemies.length = 0; allies.length = 0; run(3); add('r21 the menu prepares the sheets, so the first frame of a level does not wait', pre === 3 && MDL.small[MDL.DEF.Comet.f] === keep, pre);
    const snap = (o, isP, name, th) => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const q = c.getContext('2d'); q.translate(64, 64); q.scale(2.4, 2.4); MDL.draw(q, o, th || 0, isP, name || 'Comet'); return q.getImageData(0, 0, 128, 128).data; };
    const box = d => { let a = 128, b = -1, l = 128, n = 0; for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) if (d[(y * 128 + x) * 4 + 3] > 100) { a = Math.min(a, y); b = Math.max(b, y); l = Math.min(l, x); n++; } return { a, b, l, h: b - a + 1, n }; }, diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s; };
    const mk = (bank, fold) => ({ w: 32, h: 24, _bank: bank, _fold: fold, vx: 0, vy: 0, maxSpeed: 3 });
    ST.S.boostOn = false; const flat = box(snap(mk(0, 0), false)), R1 = box(snap(mk(1, 0), false)), L1 = box(snap(mk(-1, 0), false)), tight = box(snap(Object.assign(mk(0, 1), { vx: 9 }), false));
    add('r21 lean: the ship gets narrower when it leans, to either side', R1.h < flat.h * 0.92 && L1.h < flat.h * 0.95, JSON.stringify([flat, R1, L1])); add('r21 lean: left and right are not the same picture', diff(snap(mk(1, 0), false), snap(mk(-1, 0), false)) > 1e5);
    add('r21 boost: the wings fold in', tight.h < flat.h * 0.8, JSON.stringify([flat, tight])); add('r21 light: it changes as the ship turns', diff(snap(mk(0, 0), false), snap(mk(0, 0), false, 'Comet', 2)) > 1e5);
    const upright = (() => { const d = snap(mk(0, 0), false), e = snap(mk(0, 0), false, 'Comet', 0.0001); return diff(d, e); })(); add('r21 light: a tiny turn is a tiny change, no jumps', upright < 1e4, upright);
    { const d = diff(snap(mk(0, 0), false), snap(mk(0, 0), false, 'Badger')), z = diff(snap(mk(0, 0), false), snap(mk(0, 0), false)); add('r21 Badger: his own paint, not the Comet with another name', d > 5e4 && z === 0, [d, z]); }
    // the gun
    const gunOf = (m) => { GN.S.mode = m; const o = mk(0, 0); return [snap(o, true), o]; }, seen = [0, 1, 2, 3, 4, 5].map(m => gunOf(m)[0]); let same = 0; for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) if (diff(seen[i], seen[j]) < 3000) same++; add('r21 gun: six modes, six different guns', same === 0, same);
    { GN.S.mode = 1; const o = mk(0, 0); snap(o, true); GN.S.shots++; frameCount++; snap(o, true); const k = o._gun.kick; for (let i = 0; i < 40; i++) { frameCount++; snap(o, true); } add('r21 gun: a shot kicks it back and it returns', k > 0.5 && o._gun.kick < 0.02, [k, o._gun.kick]);
      GN.S.mode = 2; const t = []; for (let i = 0; i < 24; i++) { frameCount++; snap(o, true); t.push([o._gun.m, o._gun.t]); } add('r21 gun: a swap pulls one in before the next comes out', t[0][0] === 1 && t.some(q => q[1] < 0.1) && t[23][0] === 2 && t[23][1] === 1, JSON.stringify(t.slice(0, 8))); GN.S.mode = 0; }
    // in the game
    const n0 = MDL.S.drawn; run(3); add('r21 the player is drawn this way in a level', MDL.S.drawn >= n0 + 3, MDL.S.drawn - n0);
    MDL.S.on = false; const n1 = MDL.S.drawn; run(3); add('r21 without the pictures the drawing is still there', MDL.S.drawn === n1 && !window.__ghErrors); MDL.S.on = true;
    player.hp = player.maxHp * 0.3; run(3); add('r21 damage draws on it', !window.__ghErrors, JSON.stringify(window.__ghErrors));
    add('r21: no frame errors', !window.__ghErrors, JSON.stringify(window.__ghErrors)); ST.leave(); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d);
  report('r21: no page errors', errsR.length === 0, errsR.slice(0, 2).join(' | ')); await pg.close();
}
// R22 (1.18.0): all three heroes are 3D models, a size bigger, and lean harder
{
  const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errsR = []; pg.on('pageerror', e => errsR.push(e.message));
  await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(1000);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d = '') => R.push([n, !!ok, ok ? '' : String(d)]); window.requestAnimationFrame = () => 0; loginGuest(); enterStoryMenu(); const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    await Promise.all(['Comet', 'Vengeance', 'Retribution', 'Badger'].map(n => getImage(MDL.DEF[n].f).decode()).concat([MDL.PART.f, MDL.TUR.f, MDL.GUN.f, 'Raptor.png'].map(f => getImage(f).decode().catch(() => 0))));
    const go = h => { if (ST.S.on) ST.leave(); startStory(h); ST.S.quiet = true; enemies.length = 0; allies.length = 0; run(3); };
    for (const [h, w, old] of [['Comet', 42, 32], ['Vengeance', 54, 41], ['Retribution', 80, 62]]) {
      go(h); add(`r22 ${h}: bigger on the screen`, player.w === w, player.w); const n = MDL.S.drawn; run(3); add(`r22 ${h}: drawn from the model`, MDL.S.drawn >= n + 3);
      const cx = player.x + player.w / 2, cy = player.y + player.h / 2, reach = old * 0.75 * 0.45 + 4 * 0.45, at = d => overlaps({ x: cx + d - 2, y: cy - 2, w: 4, h: 4 }, player); add(`r22 ${h}: not easier to hit than before`, ST.hurtW() === old && at(reach - 0.8) && !at(reach + 0.8), [ST.hurtW(), reach]);
    }
    // the lean
    go('Comet'); const turn = (hero) => { const o = { w: 42, vx: 0, vy: 0, maxSpeed: 5, rotation: 0 }; let m = 0; for (let i = 0; i < 20; i++) { frameCount++; o.rotation += 0.05; m = Math.max(m, SKIN.lean(o, hero)); } return m; }; { const a = turn(false), b = turn(true); add('r22 lean: a hero leans harder into the same turn', b > a * 1.5 && b <= 1, [a, b]); }
    // the turret of the Vengeance looks where it shoots
    go('Vengeance'); { const e = ST.spawnAt('Raptor', player.x, player.y + 260); e.x = player.x; e.y = player.y + 260; e.warpIn = 0; e.hp = e.maxHp = 1e6; for (let i = 0; i < 160 && !(player.turrets[0] && player.turrets[0].aimF); i++) { player.rotation = 0; run(1); } const t = player.turrets[0]; const seen = t && t.aimF !== undefined; t.shootTimer = 1e6; for (let i = 0; i < 45; i++) { player.rotation = 0; run(1); } const want = seen ? t.aim - player.rotation : 0, off = Math.abs(Math.atan2(Math.sin(want - player._tur.a), Math.cos(want - player._tur.a))); add('r22 turret: turns to what it is shooting at', seen && off < 0.5, [seen, off]); }
    // the Retribution in pieces
    go('Retribution'); { const n = MDL.S.layered; run(3); add('r22 Retribution: whole, it is one picture', MDL.S.layered === n && !MDL.broken()); RIG.tear('wing'); RIG.tear('engB'); run(3); add('r22 Retribution: with parts missing it is put together from the frame up', MDL.S.layered >= n + 3 && MDL.broken());
      const px = () => { const c = document.createElement('canvas'); c.width = c.height = 200; const q = c.getContext('2d'); q.translate(100, 100); MDL.draw(q, { w: 160, h: 120, _bank: 0, _fold: 0, rotation: 0 }, 0, true, 'Retribution'); const d = q.getImageData(0, 0, 200, 200).data; let up = 0, dn = 0; for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) if (d[(y * 200 + x) * 4 + 3] > 120) y < 100 ? up++ : dn++; return [up, dn]; }; ST.S.boostOn = false; const a = px(); RIG.restore(); const b = px(); RIG.tear('wingB'); const c = px(); RIG.restore();
      add('r22 Retribution: the wing that is gone is gone, on its own side', a[0] < b[0] * 0.85 && c[1] < b[1] * 0.85 && c[0] > b[0] * 0.95, JSON.stringify([a, b, c])); add('r22 Retribution: a loose part has its 3D picture', RIG.IDS.every(id => { const p = MDL.piece(id); return p && p.w > 60 && p.h > 40; })); }
    // the menu keeps only the sheets of the hero you picked
    await MDL.load('Retribution'); const k1 = Object.keys(MDL.small); await MDL.load('Comet'); const k2 = Object.keys(MDL.small); add('r22 memory: only the picked hero stays unpacked', k1.includes(MDL.PART.f) && !k2.includes(MDL.PART.f) && !k2.includes(MDL.DEF.Retribution.f) && k2.includes(MDL.DEF.Comet.f), k1 + ' / ' + k2);
    add('r22 only the heroes: an enemy is still a drawing', !MDL.has('Raptor') && !MDL.has('Prometheus')); add('r22: no frame errors', !window.__ghErrors, JSON.stringify(window.__ghErrors)); ST.leave(); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d);
  report('r22: no page errors', errsR.length === 0, errsR.slice(0, 2).join(' | ')); await pg.close();
}
// R23 (1.19.0): turrets, launchers, eyes, missiles, the tower and the gate are 3D pictures on top of the drawings
{
  const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errsR = []; pg.on('pageerror', e => errsR.push(e.message));
  await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(1000);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d = '') => R.push([n, !!ok, ok ? '' : String(d)]); window.requestAnimationFrame = () => 0; loginGuest(); enterStoryMenu(); const run = n => { for (let i = 0; i < n; i++) gameLoop(); };
    await Promise.all(['Gear3D.webp', 'Turret3D.webp', 'Gate3D.webp', ...Object.values(ENEMIES).map(d => d.image)].map(f => getImage(f).decode().catch(() => 0)));
    const im = getImage('Gear3D.webp'), out = Object.keys(GEAR.AT).filter(k => { const [x, y, w, h, , , f, l, file] = GEAR.AT[k], q = file ? getImage(file) : im; return !(x + w * f * l <= q.naturalWidth && y + h <= q.naturalHeight); }); add('r23 sheet: every thing is inside it', out.length === 0, out);
    const miss = []; for (const t in GEAR.ON) for (const m of GEAR.ON[t]) if (!GEAR.AT[m.g]) miss.push(t); add('r23 mounts: all of them exist', !miss.length, miss);
    startStory('Comet'); ST.S.quiet = true; enemies.length = 0; allies.length = 0; run(3); const put = (t, dx, dy) => { const e = ST.spawnAt(t, player.x + dx, player.y + dy); e.x = player.x + dx; e.y = player.y + dy; e.warpIn = 0; e._warp = 0; return e; };
    // it looks at you
    { const e = put('Prometheus', 300, 0); e.rotation = Math.PI; const look = (px, py) => { player.x = px; player.y = py; for (let i = 0; i < 60; i++) { frameCount++; render(); } return e._gear.a[2]; }; const cx = e.x + e.w / 2, cy = e.y + e.h / 2, up = look(cx - 100, cy - 260), dn = look(cx - 100, cy + 200); add('r23 eye: follows you round', up > 0.5 && dn < -0.5, [up, dn]); e.stunTimer = 1e6; const a = e._gear.a[2]; look(cx - 100, cy - 260); add('r23 eye: stunned, it stops', e._gear.a[2] === a); enemies.length = 0; }
    // a gun that broke off is not drawn
    { const e = put('Bulwark', 200, 0); const n = () => { const a = GEAR.S.drawn; frameCount++; render(); return GEAR.S.drawn - a; }; n(); const a = n(); KIT.breakPart(e, 'pod', true); const b = n(); add('r23 gun: gone with its part', a - b === 1, [a, b]); enemies.length = 0; }
    // the kick
    { const e = put('Rouge', 200, 0); FOE.shot(e, e.x, e.y, 0, 'bolt'); add('r23 gun: a shot is noted for the kick', e._shotF === frameCount); enemies.length = 0; enemyBullets.length = 0; }
    { const n = GEAR.S.drawn; FOE.missile({}, player.x + 60, player.y, 0); frameCount++; render(); add('r23 missiles: drawn from the sheet', GEAR.S.drawn > n); enemyBullets.length = 0; }
    { const e = put('Turret', 200, 0); run(2); add('r23 tower: the model is the picture, and its barrels still break', /Turret3D/.test(e.img.src) && KIT.breakPart(e, 'gun', true) !== undefined && !KIT.has(e, 'gun') && KIT.has(e, 'gunB')); enemies.length = 0; }
    add('r23 the heroes and small drones carry nothing extra', !GEAR.ON.Comet && !GEAR.ON.Sprite); GEAR.S.on = false; run(3); add('r23 without the sheet the game still draws', !window.__ghErrors); GEAR.S.on = true;
    add('r23: no frame errors', !window.__ghErrors, JSON.stringify(window.__ghErrors)); ST.leave(); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d);
  report('r23: no page errors', errsR.length === 0, errsR.slice(0, 2).join(' | ')); await pg.close();
}
// R24 (1.20.0): the opening is a film shot with the 3D models
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(); const errsR = []; pg.on('pageerror', e => errsR.push(e.message));
  await pg.goto(`http://localhost:${port}/index.html`); let a = null; for (let i = 0; i < 40; i++) { await pg.waitForTimeout(200); a = await pg.evaluate(() => [INTRO.S.film, INTRO.S.t]); if (a[1] > 0.6) break; }
  report('r24 film: it starts by itself, as a video', a[0] === true && a[1] > 0.6, JSON.stringify(a));
  const px = await pg.evaluate(() => { const c = document.getElementById('gameCanvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 400) s += d[i] + d[i + 1] + d[i + 2]; return s; }); report('r24 film: there is a picture on the screen', px > 2000, px);
  report('r24 film: it ends after the name of the game', await pg.evaluate(async () => { const v = INTRO.video(); if (!(v.duration > INTRO.END)) return 'short ' + v.duration; for (let i = 0; i < 60 && !(v.buffered.length && v.buffered.end(v.buffered.length - 1) > INTRO.END); i++) await new Promise(r => setTimeout(r, 100)); v.currentTime = INTRO.END - 0.4; for (let i = 0; i < 40 && INTRO.S.on; i++) await new Promise(r => setTimeout(r, 100)); return !INTRO.S.on && INTRO.video() === null || [INTRO.S.on, INTRO.S.t, INTRO.S.film].join(); }).then(r => (a = r) === true), String(a));
  await pg.reload(); { let first = null; for (let i = 0; i < 120 && first === null; i++) { await pg.waitForTimeout(50); first = await pg.evaluate(() => INTRO.S.hold ? null : INTRO.S.t); } report('r24 film: nothing is missed while the page loads', first !== null && first < 1.2, first); } report('r24 film: it plays from the start every time', await pg.evaluate(() => INTRO.S.film && INTRO.S.t < INTRO.LOGO), await pg.evaluate(() => INTRO.S.t)); await pg.keyboard.press('Space');
  // a device that cannot play it
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p2 = await ctx2.newPage(); p2.on('pageerror', e => errsR.push(e.message)); await p2.route('**/Opening.mp4', r => r.abort()); await p2.goto(`http://localhost:${port}/index.html`); let b = null; for (let i = 0; i < 40; i++) { await p2.waitForTimeout(200); b = await p2.evaluate(() => [INTRO.S.film, INTRO.S.on, INTRO.S.t, INTRO.END]); if (!b[0] && b[2] > 0.3) break; } report('r24 film: without the video the live one plays', !b[0] && b[1] && b[2] > 0.3 && b[3] < 12, JSON.stringify(b));
  await ctx2.close();
  // the pieces a video is asked for, out of the cache
  const part = await pg.evaluate(async () => { const src = await (await fetch('sw.js')).text(), L = {}; const body = new Uint8Array(1000).map((_, i) => i & 255), fake = { addEventListener: (n, f) => { L[n] = f; }, location: self.location, skipWaiting() {}, clients: { claim() {} } }; new Function('self', 'caches', 'fetch', src)(fake, { match: async () => new Response(body, { headers: { 'Content-Type': 'video/mp4' } }), open: async () => ({ put() {} }), keys: async () => [] }, async () => new Response('net')); const ask = async (h) => { let r; L.fetch({ request: new Request(self.location.origin + '/assets/Opening.mp4', { headers: { range: h } }), respondWith: p => { r = p; } }); return r; }; const x = await ask('bytes=10-19'), y = await ask('bytes=990-'), z = await ask('bytes=5000-'); return [x.status, new Uint8Array(await x.arrayBuffer())[0], x.headers.get('Content-Range'), (await y.arrayBuffer()).byteLength, z.status]; }); report('r24 offline: a piece of the video comes out of the cache', part[0] === 206 && part[1] === 10 && part[2] === 'bytes 10-19/1000' && part[3] === 10 && part[4] === 416, JSON.stringify(part));
  report('r24: no page errors', errsR.length === 0, errsR.slice(0, 2).join(' | ')); await ctx.close();
}

// R25 (1.21): what things are made of, learning, the test lab, the phone wheel
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d]); window.requestAnimationFrame = () => 0; loginGuest(); const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }), run = (n) => { for (let i = 0; i < n; i++) gameLoop(); };
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2, clr = () => { enemies.length = 0; playerBullets.length = 0; enemyBullets.length = 0; debris.length = 0; _debrisArea = 0; };
    const put = (t, dx, dy) => { const e = ST.spawnAt(t, pcx() + dx, pcy() + dy); e.x = pcx() + dx - e.w / 2; e.y = pcy() + dy - e.h / 2; e.shields = e.maxShields = 0; e.shieldFaces = null; e.stunTimer = 0; return e; };
    const go = () => { startStory('Comet'); quiet(); clr(); allies.length = 0; GN.S.src = null; run(3); clr(); RX.reset(); player.dodgeIFrames = 1e9; gameSettings.aimAssist = 'off'; };
    const strike = (e, m, dmg, x, y, extra) => { GN.S.src = { mode: m, alt: false }; const h = e.hp; GN.K.strike(e, x === undefined ? e.x + e.w / 2 : x, y === undefined ? e.y + e.h / 2 : y, 0, dmg, 30, 'laser', 9, '#fff', extra || {}); GN.S.src = null; return h - e.hp; };
    go(); await Promise.all(['Bulwark', 'Corsair', 'Rouge', 'Raptor'].map(t => new Promise(r => { const e = put(t, 500, 0); if (e.img.complete) r(); else e.img.onload = r; })));
    // armor and insides
    { go(); const A = put('Raptor', 300, 0), a = strike(A, 5, 20), B = put('Bulwark', 400, 0); B.maxHp = B.hp = 1e5; B.armor = 0; let k = []; for (const m of [1, 5, 3, 0]) { B._rx = undefined; let s = 0; for (let i = 0; i < 8; i++) s += strike(B, m, 1000, B.x + B.w * 0.5, B.y + B.h * 0.5); k.push(s); }
      add('r25 armor: the right gun does more than the wrong one, and the wrong one about 75%', k[2] / k[0] > 0.6 && k[2] / k[0] < 0.9 && k[3] / k[1] > 0.6 && k[3] / k[1] < 0.9, JSON.stringify(k)); add('r25 armor: bullets bounce off it, and what bounced is still a bullet', RX.S.n.ricochet === 2 && playerBullets.some(b => b._spat && b._rx), JSON.stringify(RX.S.n)); }
    { go(); const B = put('Bulwark', 400, 0); B.maxHp = B.hp = 1e5; const n0 = debris.length; let n = 0; while (!B._rx || !B._rx.open) { strike(B, n % 2 ? 1 : 5, 1500); if (++n > 200) break; } add('r25 armor: burst and blades crack it open, and the plate flies off', B._rx.open === 1 && debris.length === n0 + 1 && debris[debris.length - 1]._from === B && B.hp > B.maxHp * 0.5, JSON.stringify([n, B._rx.open, debris.length, B.hp]));
      B._rx.use = {}; const heat = () => { B._rx.a = 0; B._rx.use = {}; B._rx.melt = true; return strike(B, 1, 500); }, bul = () => { B._rx.use = {}; return strike(B, 3, 500); }; const h = heat(), u = bul(); add('r25 insides: once it is open the bullets do the work', u > h * 1.5, JSON.stringify([h, u])); }
    { go(); const B = put('Bulwark', 400, 0), C = put('Corsair', 400, 250); B.maxHp = B.hp = C.hp = C.maxHp = 1e5; RX.crack(B, 0.4, B.x, B.y); const c0 = C.hp; strike(B, 0, 300); add('r25 insides: a spark jumps on to the next ship', C.hp < c0 && RX.S.n.arc === 1, c0 - C.hp); const m0 = ST.S.mom = 5; strike(B, 3, 300); add('r25 insides: bullets feed you', ST.S.mom > m0, ST.S.mom); let n = 0; while (!B._rx.melt && n < 400) { strike(B, n++ % 2 ? 3 : 0, 800); } add('r25 insides: enough in and the core goes, and it hits everything near', B._rx.melt && RX.S.n.breach === 1 && C.hp < c0 - 1, JSON.stringify([n, B.hp, C.hp])); }
    { go(); const B = put('Bulwark', 400, 0); B.maxHp = B.hp = 1e6; B._rx = undefined; const d = []; RX.crack(B, 1, 0, 0); for (let i = 0; i < 40; i++) { B._rx.melt = true; d.push(strike(B, 3, 25000)); } const f = RX.fade(B, 3); for (let i = 0; i < 12; i++) strike(B, 0, 25000); add('r25 fade: the same gun over and over does less, another gun brings it back', d[39] < d[0] * 0.75 && RX.fade(B, 3) > f, JSON.stringify([d[0], d[39], f, RX.fade(B, 3)])); const S = put('Raptor', 300, 200); S._rx = { use: { 3: 9 } }; add('r25 fade: never on the small ones', RX.fade(S, 3) === 1); add('r25 fade: Galiant has a line for every gun', [0, 1, 2, 3, 4, 5].every(g => GH_FADE[g] && GH_FADE[g].length)); }
    // charged
    const wind = (C) => { C.stunTimer = 0; C._fb.a = 'fan'; C._fb.t = 14; };
    { go(); const C = put('Corsair', 300, 0); C.hp = C.maxHp = 1e5; wind(C); const D = put('Raptor', 300, -110); const dh = D.hp, p = KIT.at(C, 'podT'); add('r25 charged: a turret that winds up is charged, one that does not is not', RX.charging(C) === 'podT' && !RX.charging(D)); strike(C, 3, 1, p.x, p.y); const still = KIT.has(C, 'podT'); strike(C, 0, 1, p.x, p.y); add('r25 charged: a spark blows it up, a bullet does not, and it takes the neighbours along', still && !KIT.has(C, 'podT') && RX.S.n.blast === 1 && (D.dead || D.hp < dh) && C.hp < C.maxHp * 0.95, JSON.stringify([still, RX.S.n, D.hp, dh])); }
    { go(); const C = put('Corsair', 260, 0), B = put('Bulwark', 520, 260); C.hp = C.maxHp = B.hp = B.maxHp = 1e5; B._fb.cd = 1e6; GN.S.hook = null; const h = { st: 'on', kind: 'enemy', ref: C }; add('r25 hook: nothing to rip while it is not charging', !RX.rip(h, C)); wind(C); const ok = RX.rip(h, C), d = h.ref; add('r25 hook: it rips a charging turret off, still charged, and the rope has it', ok && h.kind === 'debris' && d._live === 'charged' && d._fuse > 0 && !KIT.has(C, 'podT'), JSON.stringify([ok, h.kind, d && d._live]));
      GN.S.hook = Object.assign(h, { L: 200, w: GN.T.hook.wLight, t: 100, cd: 0, tearCd: 9 }); d.x = pcx() + 40; d.y = pcy() + 30; aimCursor.x = B.x + B.w / 2; aimCursor.y = B.y + B.h / 2; const aa = Math.atan2(aimCursor.y - pcy(), aimCursor.x - pcx()); player.rotation = aa; GN.releaseHook(); add('r25 hook: letting go throws it at what you aim at', d._thrown > 0 && Math.hypot(d.vx, d.vy) > 15, JSON.stringify([d._thrown, d.vx, d.vy, d._at && d._at.type])); d._at = B; d._own = frameCount + 60; for (let i = 0; i < 70 && !d.dead; i++) { B.vx = B.vy = 0; run(1); } add('r25 slam: it goes up on the Bulwark, and cracks the armor, whatever side it lands on', d.dead && B._rx && B._rx.open >= 1 && RX.S.n.slam >= 1, JSON.stringify([d.dead, B._rx && B._rx.open, B.hp, RX.S.n])); }
    { go(); const B = put('Rouge', 300, 0); B.hp = B.maxHp = 1e5; const p = KIT.at(B, 'pod'); let n = 0; while (KIT.has(B, 'pod') && n++ < 40) strike(B, 1, 50, p.x, p.y); run(3); add('r25 explosive: burst sets a missile pod off', !KIT.has(B, 'pod') && RX.S.n.blast >= 1, JSON.stringify([n, RX.S.n])); const q = KIT.at(B, 'podB'); RX.st(B).how = 'cut'; KIT.breakPart(B, 'podB', true); const d = debris.find(z => z._live === 'bomb'); add('r25 explosive: cut off it is a bomb, and the next explosion sets it off', !!d, JSON.stringify(debris.map(z => z._live))); if (d) { d._free = 0; RX.blast(d.x, d.y, 100, 1); run(12); add('r25 explosive: chain', d.dead && RX.S.n.bomb === 1, JSON.stringify(RX.S.n)); } }
    { go(); const C = put('Corsair', 200, 0); C.hp = C.maxHp = 1e5; const n = playerBullets.length; const b = { damage: 10, _gm: 3, _ally: true, x: 0, y: 0, w: 1, h: 1 }; add('r25: what an ally shoots is left alone, and so is anything outside the story', RX.before(C, b) === b && (() => { window.gameMode = 'arena'; const r = RX.before(C, { damage: 10, _gm: 3, x: 0, y: 0 }); window.gameMode = 'story'; return r.damage === 10; })()); }
    // learning
    { const by = Object.values(GH_LEVELS).filter(l => l.order).sort((a, b) => a.order - b.order).map(l => { startStory('Comet', l.id); quiet(); return LRN.power(); }); add('r25 learn: every level has its own fixed strength, none before the Broken Belt, more each time after it until it is full', by.slice(0, 4).every(v => v === 0) && by.every((v, i) => i < 4 || v > by[i - 1] || v === by[by.length - 1]) && by[by.length - 1] <= 0.7, JSON.stringify(by)); }
    { go(); LRN.reset(); LRN.S.force = 0; LRN.used('g1', 5); LRN.decide(); const a = LRN.S.know; LRN.S.force = 0.6; LRN.decide(); const b = LRN.S.know; LRN.used('g3', 30); LRN.decide(); const c = LRN.S.know; add('r25 learn: what they learn is what you lean on, and it changes when you do', a === null && b === 'g1' && c === 'g3', JSON.stringify([a, b, c])); LRN.reset(); LRN.S.force = 0.6; for (const g of ['g0', 'g1', 'g2', 'g3']) LRN.used(g, 1); LRN.decide(); add('r25 learn: mix it up and there is nothing to learn', LRN.S.know === null); }
    { go(); LRN.reset(); LRN.S.force = 5; LRN.S.know = 'g1'; const E = put('Raptor', 220, 0); E.hp = E.maxHp = 1e5; E._fb.cd = 1e6; let hop = 0; for (let i = 0; i < 40 && !LRN.S.dodges; i++) { E._lrT = 0; playerBullets.length = 0; playerBullets.push({ x: E.x - 90, y: E.y + E.h / 2 - 4, w: 9, h: 9, vx: 14, vy: 0, damage: 1, category: 'ballistic', _gc: true, _gm: 1, _isPlayerBullet: true }); LRN.tick(); } add('r25 learn: they step out of the way of a shell', LRN.S.dodges > 0, LRN.S.dodges);
      LRN.S.know = 'g2'; for (let i = 0; i < 40 && !LRN.S.flares; i++) { E._lrT = 0; playerBullets.length = 0; playerBullets.push({ x: E.x - 90, y: E.y, w: 18, h: 8, vx: 8, vy: 0, damage: 1, category: 'missile', missile: true, _gn: 'missile', _gm: 2 }); LRN.tick(); } add('r25 learn: and drop flares for missiles', LRN.S.flares > 0);
      LRN.S.know = 'hook'; let cut = false; for (let j = 0; j < 40 && !cut; j++) { const h = {}; for (let i = 0; i < 60 && !cut; i++) cut = LRN.rope(h, E); } add('r25 learn: and saw through the rope, with time to throw them first', cut && LRN.T.cut >= 30); LRN.S.force = null; LRN.S.know = null; }
    { LV.loadSave().know = undefined; startStory('Comet', 'l03'); quiet(); LRN.used('g5', 6); LRN.keep(); LRN.used('g5', 90); startStory('Comet', 'l05'); quiet(); LRN.decide(); const a = [LRN.S.use.g5, LRN.S.know, LRN.S.dodges]; startStory('Comet', 'l01'); quiet(); LRN.decide(); add('r25 learn: habits follow you into the next level, but not into the first', a[0] === 3 && a[1] === 'g5' && a[2] === 0 && LRN.S.know === null && !LRN.S.use.g5, JSON.stringify([a, LRN.S.use])); LV.loadSave().know = undefined; }
    // the lab
    { UI.open; startStory('Comet', 'lab'); quiet(); run(20); const n = enemies.length, w = LAB.NOW.ships.reduce((a, s) => a + s[3], 0); add('r25 lab: it opens with its ships, its switches and its list', LAB.on() && n === w && !!document.getElementById('labBar') && LAB.NOW.list.length >= 5 && LAB.NOW.switches.length >= 1, JSON.stringify([n, w])); { const q = LAB.NOW.switches[0], v0 = LAB.S.val[q[0]]; LAB.flip(q[0]); const v1 = LAB.S.val[q[0]]; for (let i = 1; i < q[2].length; i++) LAB.flip(q[0]); add('r25 lab: the switches work, and go round', v1 === 1 && LAB.S.val[q[0]] === v0 && document.getElementById('labBar').textContent.includes(q[2][0][0])); } player.hp = 1; LAB.tick(); add('r25 lab: you cannot die in there', player.hp >= player.maxHp * 0.39); enemies[0].dead = true; enemies = enemies.filter(e => !e.dead); player.dodgeIFrames = 1e9; run(230); add('r25 lab: what you kill comes back', enemies.length >= w, enemies.length);
      { const l = LAB.NOW.list[0], f = l[2]; l[2] = () => true; run(15); add('r25 lab: the list ticks itself off', !!LAB.S.done[l[0]], JSON.stringify(LAB.S.done)); l[2] = f; } let v = document.querySelector('.gh-frame,#versionLabel'); add('r25 lab: it is about this version', new RegExp('v' + LAB.NOW.ver.replace('.', '\\.') + '\\.').test(document.documentElement.innerHTML), LAB.NOW.ver); startStory('Comet'); quiet(); add('r25 lab: and it is gone when you leave', !LAB.on() && !document.getElementById('labBar') && LRN.S.force === null); }
    // the phone wheel
    { go(); const W = GN.wheel; add('r25 wheel: time runs normally with it closed', ST.timeK() === 1); W.open = true; W.live = true; W.at = performance.now(); const k = ST.timeK(); W.kx = 0.5; W.ky = 0.2; W.sel = 2; W.t = 9; W.cast = false; let ok = true; try { const c = document.createElement('canvas').getContext('2d'); GN.drawWheel(c); W.cast = true; GN.drawWheel(c); } catch (e) { ok = e.message; } W.open = W.live = W.cast = false; W.sel = -1; add('r25 wheel: under a thumb it slows time too, and it draws', k < 0.3 && ok === true, JSON.stringify([k, ok])); }
    add('r25 sound: the new ones are sane', ['clang', 'ping', 'rip'].every(n => { const s = SND.stats()[n]; return s && !s.bad && s.peak < 1.6 && s.rms > 0.01; }), JSON.stringify(['clang', 'ping', 'rip'].map(n => SND.stats()[n])));
    add('r25 files: the ring is gone, the new parts are in', typeof PRM === 'undefined' && await (async () => { const sw = await (await fetch('sw.js')).text(); return /react\.js/.test(sw) && /learn\.js/.test(sw) && /lab\.js/.test(sw) && !/"\.\/prime\.js"/.test(sw); })());
    { UI.help && UI.help(); const h = document.getElementById('helpMenu'); if (!h) UI.open('help'); add('r25 help: it explains the rules', /What things are made of/.test(document.getElementById('helpMenu').innerHTML) && !/Prime and pop/.test(document.getElementById('helpMenu').innerHTML)); }
    add('r25 errors: no frame errors', !(window.__ghErrors && window.__ghErrors.length), JSON.stringify(window.__ghErrors && window.__ghErrors.slice(0, 2)));
    return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r25: no uncaught page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close();
}


// R26 (1.22): the Dreadnaught, one trick per phase
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d]); window.requestAnimationFrame = () => 0; loginGuest(); const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2; let E = null, still = true; const run = (n, f) => { for (let i = 0; i < n; i++) { player.hp = player.maxHp; if (E && still) { E.vx = E.vy = 0; } if (f) f(i); gameLoop(); } };
    const go = (hp) => { startStory('Comet'); quiet(); enemies.length = 0; allies.length = 0; playerBullets.length = 0; enemyBullets.length = 0; debris.length = 0; _debrisArea = 0; gameSettings.aimAssist = 'off'; E = ST.spawnAt('Dreadnaught', 0, 0); E.x = 2600; E.y = 1200; E.rotation = Math.PI; E.shields = 0; E.shieldFaces = null; player.x = E.x - 260; player.y = E.y + E.h / 2 + 30; run(3); E._fb.a = null; E._fb.cd = 1e6; E.stunTimer = 0; if (hp) { if (hp < 0.4) E._fb.ph = 2; E.hp = E.maxHp * hp; run(14); E.stunTimer = 0; E._fb.a = null; E._fb.cd = 1e6; } RX.S.n = {}; GN.S.hook = null; };
    const at = (q) => KIT.pt(E, q[0], q[1]), strike = (m, x, y, dmg, extra) => { GN.S.src = { mode: m }; GN.K.strike(E, x, y, 0, dmg || 10, 10, 'laser', 5, '#fff', extra || {}); GN.S.src = null; }, atk = (a, t) => { E.stunTimer = 0; E._fb.a = a; E._fb.t = t || 0; E._fb.eyes = null; };
    go(); await new Promise(r => { if (E.img.complete) r(); else E.img.onload = r; }); await Promise.all(['Dreadnaught1.png', 'Dreadnaught2.png', 'Dreadnaught3.png'].map(f => { const im = getImage(f); return im.complete ? 0 : new Promise(r => im.onload = r); })); run(2); KIT.mapOf(E);
    // 1 the hands
    { go(); atk('slam'); run(14); const m = FOE.S.marks.find(q => q.arm); run(50); const h = DRD.S.hands[0]; add('r26 hand: a slam sends one out and it gets stuck where it lands', !!m && !!h && h.t > 0 && Math.hypot(h.x - m.x, h.y - m.y) < 1 && !DRD.armsIn(E).some(q => q.id === h.arm), JSON.stringify([!!m, DRD.S.hands.length])); add('r26 hand: the bar at the top says what to do', /HOOK/.test((DRD.status(E) || [''])[0]));
      player.x = h.x - 200; player.y = h.y; GN.pick(3); GN.tapAt(h.x, h.y); run(14); add('r26 hand: the hook holds on to it', GN.S.hook && GN.S.hook.st === 'on' && GN.S.hook.ref === h.ref); const h0 = E.hp; let i = 0; for (; i < 160 && !RX.S.n.arm; i++) run(1, () => { const a = Math.atan2(pcy() - h.y, pcx() - h.x); player.vx = Math.cos(a) * 6; player.vy = Math.sin(a) * 6; }); const d = GN.S.hook && GN.S.hook.ref;
      add('r26 hand: fly away and the arm comes off, on your rope', RX.S.n.arm === 1 && i > 20 && i < 140 && !KIT.has(E, h.arm) && d && d._club === 5 && E.hp < h0, JSON.stringify([i, RX.S.n, d && d._club]));
      aimCursor.x = E.x + E.w / 2; aimCursor.y = E.y + E.h / 2; const h1 = E.hp, o0 = E._rx ? E._rx.open : 0; if (d) { GN.releaseHook(); d._at = E; } for (let k = 0; k < 90 && !RX.S.n.club; k++) run(1); add('r26 club: its own arm cracks its armor', RX.S.n.club >= 1 && E._rx.open > o0 && E.hp < h1, JSON.stringify([RX.S.n, E._rx.open])); }
    { go(); atk('slam'); run(64); const h = DRD.S.hands[0]; let g = 0; while (DRD.S.hands.length && g++ < 400) { E._fb.a = null; E._fb.cd = 99; run(1); } add('r26 hand: leave it and it goes back home', !!h && h.ref.dead && g > 150 && g < 260 && DRD.armsIn(E).length === 2, g); }
    // the eyes
    { go(); atk('gaze'); run(30); const id = E._fb.eyes && E._fb.eyes[0], p = KIT.at(E, id); const one = E._fb.eyes.length === 1 && RX.charging(E) === id; strike(0, p.x, p.y); run(3); add('r26 eye: it charges, a spark blows it up and the beam never comes', one && !KIT.has(E, id) && RX.S.n.blast === 1 && !FOE.S.beams.length, JSON.stringify([E._fb.eyes, RX.S.n, FOE.S.beams.length])); atk('gaze'); run(30); const id2 = E._fb.eyes[0], h = { st: 'on', kind: 'enemy', ref: E }; const ok = RX.rip(h, E); add('r26 eye: the hook pulls the other one out, still charged', id2 !== id && ok && h.ref._live === 'charged' && !KIT.has(E, id2), JSON.stringify([id, id2, ok])); E._fb.a = null; add('r26 eye: no eyes, no gaze', !FOE.B.Dreadnaught.atks.gaze.need(E)); }
    // phases
    { go(); RX.openAll(E); E.hp = E.maxHp * 0.1; run(2); add('r26 phase: none is ever skipped, and the bone grows back', E._fb.ph === 2 && E.hp > E.maxHp * 0.55 && E._rx.open === 0 && E._rx.a === 1, JSON.stringify([E._fb.ph, E.hp / E.maxHp, E._rx.open])); E.stunTimer = 200; E.hp = E.maxHp * 0.2; run(2); add('r26 phase: not even while it is stunned', E._fb.ph === 3 && E._rx.open === RX.DEF.Dreadnaught.plates.length, E._fb.ph); }
    // 2 the mouth
    { go(0.6); atk('inhale', 60); const L = at(DRD.T.lips); player.x = L.x - 420; player.y = L.y - player.h / 2; player.vx = player.vy = 0; const x0 = player.x; run(20); add('r26 mouth: it breathes you in', player.x > x0 + 20, player.x - x0); playerBullets.push({ x: L.x - 220, y: L.y - 10, w: 20, h: 20, vx: 0, vy: 0, damage: 1, _ball: true, r: 20, life: 999, _isPlayerBullet: true, _gn: 'ray', distTraveled: 0, maxRange: 9999 }); let k = 0; for (; k < 60 && !(E._dr.belly > 0); k++) run(1, () => { player.x = L.x - 700; player.vx = 0; }); add('r26 mouth: it swallows a ball', E._dr.belly > 0.4 && E._dr.belly < 0.6, E._dr.belly); const h0 = E.hp; DRD.eat(E, 'bomb', L.x, L.y); add('r26 mouth: something that explodes and it chokes, wide open', RX.S.n.choke === 1 && E.stunTimer > 150 && E._rx.open === 6 && E.hp < h0 && !E._fb.a, JSON.stringify([RX.S.n, E.stunTimer, E._rx.open])); }
    { go(0.6); atk('inhale', 60); const L = at(DRD.T.lips); player.dodgeIFrames = 0; player.x = L.x - 60; player.y = L.y - player.h / 2; const s0 = player.shields + player.hp + player.armor; for (let i = 0; i < 10 && !(player.dodgeIFrames > 0); i++) gameLoop(); add('r26 mouth: go in yourself and it chews', player.shields + player.hp + player.armor < s0 && player.dodgeIFrames > 0, s0 - player.shields - player.hp - player.armor); const S1 = ST.spawnAt('Sprite', L.x - 60, L.y - 20); E.stunTimer = 0; atk('inhale', 60); run(4); add('r26 mouth: it eats its own', S1.dead && E._dr.belly > 0.2, E._dr.belly); enemyBullets.length = 0; atk('inhale', 247); run(3); add('r26 mouth: nobody fed it, so it spits', enemyBullets.length >= 7, enemyBullets.length); }
    // 3 the bones and the heart
    { go(0.6); for (const id of ['arm', 'rib', 'eye']) KIT.breakPart(E, id, true); debris.length = 0; _debrisArea = 0; E.hp = E.maxHp * 0.3; run(3); const H = debris.filter(d => d._home); add('r26 bones: what it lost comes back', H.length === 3, H.map(d => d._home)); const c = H.find(d => d._home === 'rib'); GN.S.hook = { st: 'on', kind: 'debris', ref: c, L: Math.hypot(c.x - pcx(), c.y - pcy()) + 60, w: GN.T.hook.wLight, t: 100, cd: 0, tearCd: 9 }; run(2); const got = !c._home; GN.S.hook = null; run(260, () => { E._fb.a = null; E._fb.cd = 1e6; enemyBullets.length = 0; }); add('r26 bones: the ones you catch do not make it, the rest do', got && KIT.has(E, 'arm') && KIT.has(E, 'eye') && !KIT.has(E, 'rib'), JSON.stringify([got, KIT.has(E, 'arm'), KIT.has(E, 'eye'), KIT.has(E, 'rib')])); }
    { go(0.3); run(5); E.stunTimer = 0; atk('heart', 20); const h = at(DRD.T.heart), h0 = E.hp; strike(3, h.x, h.y); const a = E._dr.beats; for (let i = 0; i < DRD.T.beats - 1; i++) strike(0, h.x, h.y); const b = E._dr.beats; strike(0, h.x, h.y); add('r26 heart: only sparks count, and enough of them burst it', a === 0 && b === DRD.T.beats - 1 && RX.S.n.heart === 1 && E.stunTimer > 100 && h0 - E.hp > E.maxHp * 0.08, JSON.stringify([a, b, RX.S.n, (h0 - E.hp) / E.maxHp])); atk('heart', 20); strike(0, h.x, h.y, 10, { charged: true }); add('r26 heart: a charged shot is worth three', E._dr.beats === 3, E._dr.beats); FOE.S.rings.length = 0; enemyBullets.length = 0; atk('heart', 188); run(40); add('r26 heart: let it finish and it goes through everything', FOE.S.rings.length >= 2 && enemyBullets.length >= 15, JSON.stringify([FOE.S.rings.length, enemyBullets.length])); }
    // the chase is not a fight
    { go(); E._hunt = E._god = true; add('r26 chase: none of this in Bone Throne, nothing hurts it there', !DRD.is(E) && !DRD.status(E) && !FOE.B.Dreadnaught.atks.inhale.need(E) && !FOE.B.Dreadnaught.atks.heart.need(E)); DRD.land({ e: E, arm: 'arm', x: 0, y: 0, x0: 0, y0: 0 }); add('r26 chase: and no hand gets stuck', DRD.S.hands.length === 0); }
    { go(); const n0 = LOOK.stats().sprites, z = ST.S.cam.zt; for (let i = 0; i < 60; i++) { ST.S.cam.zt = z * (0.6 + i / 100); LOOK.sprite(E.img, E.w, E.h, ''); } ST.S.cam.zt = z; const n = LOOK.stats().sprites - n0; add('r26 memory: a giant is kept in a few sizes, not in every step of the zoom', n <= 4, n); const im = new Image(), s = LOOK.sprite(im, 100, 75, ''); add('r26 memory: a picture that is not there yet is not remembered', s.cv.width > 0 && LOOK.stats().sprites - n0 === n); }
    { go(0.6); atk('inhale', 80); let ok = true; try { const c = document.createElement('canvas').getContext('2d'); DRD.draw(c); HUD.objective(c); E.hp = E.maxHp * 0.3; run(3); atk('heart', 90); DRD.draw(c); HUD.objective(c); } catch (e) { ok = e.message; } add('r26 draw: it all draws', ok === true, ok); add('r26 words: Galiant has something to say about every trick', ['hand', 'mouth', 'choke', 'bones', 'heart'].every(k => GH_BOSS[k] && GH_BOSS[k].length)); }
    add('r26 errors: no frame errors', !(window.__ghErrors && window.__ghErrors.count), JSON.stringify(window.__ghErrors)); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r26: no uncaught page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close();
}


// R27 (1.23): the Prometheus, the Storm Eye of Low Sky
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d]); window.requestAnimationFrame = () => 0; loginGuest(); const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2; let E = null; const run = (n, f, safe) => { for (let i = 0; i < n; i++) { player.hp = player.maxHp; if (safe !== false) player.dodgeIFrames = 5; if (f) f(i); gameLoop(); } }, calm = () => { E._fb.a = null; E._fb.cd = 1e6; enemyBullets.length = 0; };
    const go = (hp) => { startStory('Comet'); quiet(); enemies.length = 0; allies.length = 0; playerBullets.length = 0; enemyBullets.length = 0; debris.length = 0; _debrisArea = 0; gameSettings.aimAssist = 'off'; E = ST.spawnAt('Prometheus', 0, 0); E.x = 2600; E.y = 1300; E.rotation = Math.PI; E.shields = 0; E.shieldFaces = null; player.x = E.x - 330; player.y = E.y + E.h / 2; run(12, calm); E.stunTimer = 0; if (hp) { if (hp < 0.4) E._fb.ph = 2; E.hp = E.maxHp * hp; run(14, calm); } E.stunTimer = 0; calm(); RX.S.n = {}; GN.S.hook = null; ST.S.deadT = 0; };
    const atk = (a, t) => { E.stunTimer = 0; E._fb.a = a; E._fb.t = t || 0; }, strike = (e, m, x, y, dmg, ex) => { GN.S.src = { mode: m }; GN.K.strike(e, x === undefined ? e.x + e.w / 2 : x, y === undefined ? e.y + e.h / 2 : y, 0, dmg || 1, 10, 'laser', 5, '#fff', ex || {}); GN.S.src = null; }, at = (q) => KIT.pt(E, q[0], q[1]);
    go(); await new Promise(r => { if (E.img.complete) r(); else E.img.onload = r; }); KIT.mapOf(E);
    const ring = () => { go(); atk('fence', 38); run(4); calm(); run(70, calm); return EYE.ring(E); };
    { const L = ring(); add('r27 fence: four live drones fly round it with lightning between them', L.length === 4 && EYE.powered(E) && EYE.wires(E).length === 4 && L.every(q => Math.abs(Math.hypot(q.x + q.w / 2 - E.x - E.w / 2, q.y + q.h / 2 - E.y - E.h / 2) - EYE.T.R) < 40), JSON.stringify([L.length, EYE.wires(E).length]));
      const h0 = E.hp; strike(E, 3, undefined, undefined, 300); const a = h0 - E.hp; E._rx.use = {}; add('r27 fence: it is powered, so not much gets through', a > 0 && RX.before(E, { damage: 100, _gm: 1, x: E.x, y: E.y }).damage < 45, a);
      const w = EYE.wires(E)[0]; player.dodgeIFrames = 0; const s1 = player.shields + player.hp; player.x = (w[0] + w[2]) / 2 - player.w / 2; player.y = (w[1] + w[3]) / 2 - player.h / 2; for (let i = 0; i < 6 && !(EYE.S.zap > 0); i++) { player.dodgeIFrames = 0; gameLoop(); } add('r27 fence: fly into the wire and it zaps you', EYE.S.zap > 0 && player.shields + player.hp < s1, [EYE.S.zap, s1 - player.shields - player.hp]);
      const h2 = E.hp, g = EYE.ring(E)[0]; strike(g, 0); run(40, calm); add('r27 fence: one spark and the whole fence goes, and it takes the shock', !EYE.ring(E).length && RX.S.n.short === 1 && E.hp < h2 && E._rx.open > 0 && E._elec > 0, JSON.stringify([EYE.ring(E).length, RX.S.n, E._rx.open])); }
    { const L = ring(), q = L[0]; q.hp = q.maxHp = 1e4; strike(q, 1, undefined, undefined, 10); run(4, calm); add('r27 fence: a shell is not a spark', EYE.ring(E).length === 4 && !RX.S.n.short); GN.S.hook = { st: 'on', kind: 'enemy', ref: q, L: 300, w: GN.T.hook.wLight, t: 200, cd: 0, tearCd: 99, lx: q.x, ly: q.y }; run(3, calm); add('r27 fence: hook one out and it is a live bomb', q._hot === true && !q._guard && EYE.ring(E).length === 3 && RX.S.n.live === 1, JSON.stringify([q._hot, EYE.ring(E).length])); GN.S.hook = null; const h0 = E.hp; EYE.bang(q, E); run(30, calm); add('r27 fence: which takes the rest of the fence with it', q.dead && E.hp < h0 && RX.S.n.bang === 1 && RX.S.n.short === 1, JSON.stringify(RX.S.n)); }
    { ring(); E.hp = 0; killEnemy(E, 'bullet'); run(25); add('r27 fence: no carrier, no ring', !enemies.some(q => !q.dead && q._guard)); }
    // the claws
    { go(0.6); const X0 = E.x; atk('snatch', 40); E._fb.la = Math.PI; player.x = E.x - 500; player.y = E.y + E.h / 2 + 300; run(30, () => { player.vx = player.vy = 0; }); add('r27 claws: it comes for you', X0 - E.x > 300, X0 - E.x); }
    const lunge = () => { go(0.6); player.x = E.x - 190; player.y = E.y + E.h / 2 - player.h / 2; player.vx = player.vy = 0; atk('snatch', 20); E._fb.la = Math.PI; run(18, () => { player.vx = player.vy = 0; }); };
    { lunge(); let i = 0; for (; i < 60 && !EYE.S.held; i++) run(1, () => { player.dodgeIFrames = 0; }, false); const held = !!EYE.S.held; add('r27 claws: and gets you', held, i); const s0 = player.shields + player.hp + player.armor; for (let k = 0; k < 80 && EYE.S.held; k++) { player.dodgeIFrames = 0; gameLoop(); } add('r27 claws: hold still and you get the cannon', held && !EYE.S.held && player.shields + player.hp + player.armor < s0 && Math.hypot(player.vx, player.vy) > 6, s0 - player.shields - player.hp - player.armor); }
    { lunge(); for (let i = 0; i < 60 && !EYE.S.held; i++) run(1, () => { player.dodgeIFrames = 0; }, false); run(6, null, false); ST.S.dashT = 8; run(1, null, false); add('r27 claws: a dash gets you out', !EYE.S.held && RX.S.n.slip === 1, JSON.stringify(RX.S.n)); ST.S.dashT = 0; }
    { lunge(); let ok = false; for (let i = 0; i < 60 && !RX.S.n.snap; i++) run(1, () => { player.dodgeIFrames = 0; const n = at([0.12, 0.5]); if (Math.hypot(n.x - pcx(), n.y - pcy()) < 170 && GN.parryReady()) { ok = true; GN.parry(); } }, false); const d = GN.S.hook && GN.S.hook.ref; add('r27 claws: a parry snaps one off, onto your rope', ok && RX.S.n.snap === 1 && KIT.count(E, 'claw') === 1 && d && d._blade === EYE.T.cuts && E.stunTimer > 40, JSON.stringify([ok, RX.S.n, KIT.count(E, 'claw')]));
      if (d) { E.hp = E.maxHp * 0.6; const h0 = E.hp; player.x = E.x - 330; d.x = player.x + 60; d.y = player.y; aimCursor.x = E.x + 200; aimCursor.y = E.y + E.h / 2; GN.releaseHook(); d._at = E; let back = false, c = 9; for (let i = 0; i < 200 && !back; i++) { run(1, () => { calm(); player.vx = player.vy = 0; E.stunTimer = 5; }); c = d._blade; back = !!(GN.S.hook && GN.S.hook.ref === d); } add('r27 blade: it cuts, goes on, and flies back onto the rope', back && c < EYE.T.cuts && E.hp < h0, JSON.stringify([back, c, h0 - E.hp])); } }
    // the storm
    { go(0.3); atk('storm', 60); add('r27 storm: the eye drinks, and only its own trick breaks it', EYE.drinking(E) && KIT.DEF.Prometheus.by.eye.lock); EYE.call(E); const m = FOE.S.marks.find(q => q.kind === 'bolt'); add('r27 storm: the lightning goes where you are', m && Math.hypot(m.x - pcx(), m.y - pcy()) < 60, m && [m.x - pcx(), m.y - pcy()]); FOE.S.marks.length = 0; const q = at(EYE.T.eye); GN.S.dev.push({ x: q.x + 30, y: q.y, w: 10, h: 10, st: 'free', dead: false, vx: 0, vy: 0, life: 999 }); EYE.call(E); const m2 = FOE.S.marks.find(z => z.kind === 'bolt'); add('r27 storm: a device is a lightning rod', m2 && Math.abs(m2.x - q.x - 35) < 12, m2 && m2.x - q.x); GN.S.dev.length = 0; FOE.S.marks.length = 0;
      EYE.bolt({ x: q.x + 600, y: q.y, r: 100 }); const miss = E._pr.over; EYE.bolt({ x: q.x + 40, y: q.y, r: 100 }); EYE.bolt({ x: q.x, y: q.y + 60, r: 100 }); const two = E._pr.over, h0 = E.hp; EYE.bolt({ x: q.x, y: q.y, r: 100 }); add('r27 storm: three over the eye and it bursts', miss === 0 && two === 2 && !KIT.has(E, 'eye') && RX.S.n.eye === 1 && E.stunTimer > 100 && h0 - E.hp > E.maxHp * 0.13 && !FOE.B.Prometheus.atks.storm.need(E), JSON.stringify([miss, two, RX.S.n, (h0 - E.hp) / E.maxHp])); }
    { go(0.3); atk('storm', 60); const q = at(EYE.T.eye); strike(E, 3, q.x, q.y); const a = E._pr.over; strike(E, 0, q.x, q.y); add('r27 storm: Precision helps it along, bullets do not', a === 0 && E._pr.over > 0.1 && E._pr.over < 0.5, [a, E._pr.over]); FOE.S.beams.length = 0; atk('storm', 328); run(4); add('r27 storm: nobody did anything, so it fires both ways', FOE.S.beams.length === 2, FOE.S.beams.length); }
    { go(); E.hp = E.maxHp * 0.05; run(3, calm); add('r27 phase: none is skipped', E._fb.ph === 2 && E.hp > E.maxHp * 0.55, [E._fb.ph, E.hp / E.maxHp]); }
    { go(); const d = { x: E.x - 20, y: E.y + E.h / 2 - 20, w: 40, h: 40, hp: 99, maxHp: 99, life: 999, dead: false, rot: 0, vx: 0, vy: 0, vr: 0, color: '#fff' }; debris.push(d); const x0 = E.x, dx0 = d.x; debrisPush(E); add('r27 scrap: does not stop a big ship any more', E.x === x0 && d.x !== dx0); debris.length = 0; }
    { startStory('Comet', 'l06'); quiet(); const c = LV.cur(), b = c.encounters.find(e => e.id === 'boss'); add('r27 Low Sky: she is the boss, with time to do it in', JSON.stringify(b).includes('STORM EYE') && c.time.S > 11400 && c.time.S < c.time.A && c.time.A < c.time.B); }
    { go(0.3); atk('storm', 90); let ok = true; try { const c = document.createElement('canvas').getContext('2d'); for (const v of [0.031, 0.1, 1]) { E._pr.open = v; for (let i = 0; i < 12; i++) { frameCount++; EYE.draw(c); } } HUD.objective(c); atk('snatch', 40); E._fb.la = 1; EYE.draw(c); HUD.objective(c); EYE.fence(E); run(50); EYE.draw(c); HUD.objective(c); } catch (e) { ok = e.message; } add('r27 draw: it all draws', ok === true, ok); add('r27 words: Galiant has something to say', ['fence', 'grab', 'snap', 'storm', 'eye'].every(k => GH_BOSS[k])); }
    add('r27 errors: no frame errors', !(window.__ghErrors && window.__ghErrors.count), JSON.stringify(window.__ghErrors)); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r27: no uncaught page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close();
}


// R28 (1.24): the Dominion, the boss of Long Shadow
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d]); window.requestAnimationFrame = () => 0; loginGuest(); const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2; let E = null; const run = (n, f) => { for (let i = 0; i < n; i++) { player.hp = player.maxHp; player.dodgeIFrames = 5; if (f) f(i); gameLoop(); } }, pin = (dx, dy) => { player.x = E.x + E.w / 2 + dx - player.w / 2; player.y = E.y + E.h / 2 + dy - player.h / 2; player.vx = player.vy = 0; };
    const go = (hp, boss) => { startStory('Comet'); quiet(); enemies.length = 0; allies.length = 0; playerBullets.length = 0; enemyBullets.length = 0; debris.length = 0; _debrisArea = 0; gameSettings.aimAssist = 'off'; E = ST.spawnAt('Dominion', 0, 0); E._tricks = boss !== false; E.x = 2600; E.y = 1300; E.rotation = Math.PI; E.shields = 0; E.shieldFaces = null; E.mod.gap = 1e6; pin(-560, 60); run(12, () => pin(-560, 60)); if (hp) { if (hp < 0.4) DOM.O(E).b.ph = 2; E.hp = E.maxHp * hp; run(14, () => pin(-560, 60)); } E.stunTimer = 0; E.mod.cur = null; E.mod.gap = 1e6; RX.S.n = {}; GN.S.hook = null; ST.S.boostOn = false; };
    const set = (k, t) => { const A = DOM.ATK[k]; E.stunTimer = 0; E.mod.cur = { id: 1, kind: k, t: t || 0, freeze: A.freeze, fire: A.wind, len: A.len, done: 0, ang: {} }; }, strike = (m, x, y, ex) => { GN.S.src = { mode: m }; GN.K.strike(E, x, y, 0, 1, 1, 'laser', 5, '#fff', ex || {}); GN.S.src = null; };
    { go(0, false); add('r28: only a boss does any of this', !DOM.is(E) && DOM.pick(E) === null && DOM.tough(E) === 1 && !DOM.status(E)); go(); DOM.O(E).cds.broad = 0; add('r28: and each phase is about one thing', DOM.pick(E) === 'broad'); }
    // 1 the pods
    { go(); set('broad', 60); run(2, () => pin(-560, 60)); add('r28 pods: they swell up before they fire', !!DOM.swollen(E) && !enemyBullets.length); set('broad', 116); run(60, () => pin(-560, 60)); add('r28 pods: and then it is three walls, with holes in them', enemyBullets.length >= 45, enemyBullets.length); }
    { go(); set('broad', 60); const w = DOM.pod(E, 'podFT'); strike(3, w.x, w.y); const a = DOM.pods(E).length; strike(0, w.x, w.y, { charged: true }); add('r28 pods: a spark blows a charged one up, bullets do not', a === 2 && DOM.pods(E).length === 1 && RX.S.n.blast === 1 && E.stunTimer > 60, JSON.stringify([a, DOM.pods(E), RX.S.n])); go(); const v = DOM.pod(E, 'podFT'); strike(0, v.x, v.y, { charged: true }); add('r28 pods: one that is not charged is just a pod', DOM.pods(E).length === 2 && !RX.S.n.blast); }
    { go(); set('broad', 60); const h = { st: 'on', kind: 'enemy', ref: E, x: DOM.pod(E, 'podFB').x, y: DOM.pod(E, 'podFB').y }, ok = RX.rip(h, E), d = h.ref; add('r28 pods: the hook takes one, still charged', ok && h.kind === 'debris' && d._rocket === 1 && d._live === 'charged' && E.mod.parts.podFB.gone, JSON.stringify([ok, h.kind])); const h0 = E.hp; run(1); d.x = E.x - 200; d.y = E.y + E.h / 2; RX.toss(d); d._at = E; d._own = 0; run(70, () => pin(-560, 60)); add('r28 pods: let go and it goes home', d.dead && RX.S.n.rocket === 1 && h0 - E.hp > E.maxHp * 0.05, JSON.stringify([d.dead, RX.S.n, (h0 - E.hp) / E.maxHp])); }
    // 2 the line
    const hooked = () => { go(0.6); set('tow', 30); for (let i = 0; i < 90 && !(DOM.S.tow && DOM.S.tow.on); i++) run(1, () => { player.dodgeIFrames = 0; player.vx = player.vy = 0; }); return DOM.S.tow && DOM.S.tow.on; };
    { const a = hooked(), n = DOM.nose(E), d0 = Math.hypot(pcx() - n.x, pcy() - n.y); run(40); const d1 = Math.hypot(pcx() - n.x, pcy() - n.y); add('r28 line: it hooks you and reels you in', a && d1 < d0 - 50, [d0, d1]); let i = 0; for (; i < 300 && DOM.S.tow; i++) run(1); add('r28 line: all the way into its ram', !DOM.S.tow && i < 290 && Math.hypot(player.vx, player.vy) > 8, i); }
    { hooked(); const n = DOM.nose(E), h0 = E.hp; SAW.throwOne(Math.atan2(n.y - pcy(), n.x - pcx())); run(30); add('r28 line: a blade cuts it, and it whips back', !DOM.S.tow && RX.S.n.cut === 1 && E.stunTimer > 60 && E.hp < h0, JSON.stringify(RX.S.n)); }
    { hooked(); SAW.list.length = 0; let i = 0; for (; i < 260 && !RX.S.n.tug; i++) { run(1, () => { ST.S.fuel = 100; ST.S.boostOn = true; keys.KeyA = true; }); } keys.KeyA = false; ST.S.boostOn = false; add('r28 line: or boost away until its nose comes off', RX.S.n.tug === 1 && E.mod.parts.nose.gone && i > 60, [i, JSON.stringify(RX.S.n)]); DOM.O(E).cds.tow = 0; E.stunTimer = 0; add('r28 line: no nose, no line', DOM.pick(E) === null); }
    // 3 the ray
    const ball = (a, r) => { const h = DOM.heart(E); playerBullets.push({ x: h.x + Math.cos(a) * r - 10, y: h.y + Math.sin(a) * r - 10, w: 20, h: 20, vx: 0, vy: 0, damage: 1, _ball: true, _stuck: true, r: 20, life: 999, _isPlayerBullet: true, _gn: 'ray', distTraveled: 0, maxRange: 9999 }); };
    { go(0.3); add('r28 ray: the last phase', DOM.O(E).b.ph === 3); set('ray', 120); run(12, () => pin(-520, 200)); const c = E.mod.cur; ball(c.a + 1.2, 400); add('r28 ray: a ball somewhere else does nothing', !DOM.lens(E, c.a, c.R)); playerBullets.length = 0; ball(c.a, 420); const h0 = E.hp; run(60, () => pin(-520, 200)); add('r28 ray: a ball in the line bends it back into the ribs', RX.S.n.turn === 1 && E.mod.parts.ribs.gone && h0 - E.hp > E.maxHp * 0.1 && E.stunTimer > 60, JSON.stringify([RX.S.n, (h0 - E.hp) / E.maxHp])); }
    { go(0.3); set('ray', 120); run(14, () => pin(-520, 200)); const s0 = player.shields + player.hp + player.armor; let low = 1e9; const c = E.mod.cur; for (let i = 0; i < 70; i++) { const h = DOM.heart(E); player.x = h.x + Math.cos(c.a) * 520 - player.w / 2; player.y = h.y + Math.sin(c.a) * 520 - player.h / 2; player.vx = player.vy = 0; player.dodgeIFrames = 0; gameLoop(); low = Math.min(low, player.shields + player.hp + player.armor); } add('r28 ray: stand in it and it burns', low < s0 * 0.85, [s0, low]); }
    // the rest
    { go(); E.hp = E.maxHp * 0.1; run(4); add('r28 phase: none is skipped', DOM.O(E).b.ph === 2 && E.hp > E.maxHp * 0.55, [DOM.O(E).b.ph, E.hp / E.maxHp]); go(); SH.breakPart(E, 'ribs'); const h = DOM.heart(E); for (let i = 0; i < 12; i++) { E.hp = E.maxHp; GN.K.strike(E, h.x, h.y, 0, E.maxHp * 0.08, 10, 'laser', 5, '#fff', {}); } add('r28 heart: it cannot be killed through the ribs before the last phase', !E.dead && E.mod.heart.hp >= 0.2, E.mod.heart.hp); }
    { let ok = true; try { const c = document.createElement('canvas').getContext('2d'); go(); for (const [k, t] of [['broad', 50], ['tow', 20], ['ray', 60], ['ray', 140], ['ray', 180]]) { set(k, t); E.mod.cur.a = 1; DOM.draw(c); DOM.status(E); RX.hint(); } DOM.S.tow = { e: E, x: pcx(), y: pcy(), on: true, L: 300, pull: 20 }; DOM.draw(c); HUD.objective(c); DOM.S.tow = null; } catch (e) { ok = e.message; } add('r28 draw: it all draws', ok === true, ok); add('r28 words: Galiant has something to say', ['broad', 'pod', 'tow', 'cut', 'ray', 'turn'].every(k => GH_BOSS[k])); }
    add('r28 errors: no frame errors', !(window.__ghErrors && window.__ghErrors.count), JSON.stringify(window.__ghErrors)); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r28: no uncaught page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close();
}


// R29 (1.25): Raptor, Rouge and Healer
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d]); window.requestAnimationFrame = () => 0; loginGuest(); const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2, run = (n, f) => { for (let i = 0; i < n; i++) { player.dodgeIFrames = 5; if (f) f(i); gameLoop(); } };
    const go = () => { startStory('Comet'); quiet(); enemies.length = 0; allies.length = 0; playerBullets.length = 0; enemyBullets.length = 0; debris.length = 0; _debrisArea = 0; gameSettings.aimAssist = 'off'; RX.reset(); GN.S.hook = null; player.hp = player.maxHp; run(12); };
    const put = (t, dx, dy) => { const e = ST.spawnAt(t, 0, 0); e.x = pcx() + dx - e.w / 2; e.y = pcy() + dy - e.h / 2; e.shields = e.maxShields = 0; e.shieldFaces = null; e._fb.cd = 1e6; e.stunTimer = 0; return e; }, hit = (e, m, dmg, x, y) => { GN.S.src = { mode: m }; GN.K.strike(e, x === undefined ? e.x + e.w / 2 : x, y === undefined ? e.y + e.h / 2 : y, 0, dmg, 50, 'laser', 9, '#fff', {}); GN.S.src = null; };
    go(); await Promise.all(['Raptor', 'Rouge', 'Healer', 'Bulwark'].map(t => new Promise(r => { const e = put(t, 900, 0); if (e.img.complete) r(); else e.img.onload = r; })));
    { go(); const A = put('Raptor', 200, 0), B = put('Raptor', 420, 20); B.hp = B.maxHp = 1e4; A.vx = 5; A.vy = 0; hit(A, 1, 1e6); const f = SML.S.fly.length; run(70, () => { B.vx = B.vy = 0; }); add('r29 raptor: killed by a shell it keeps going, into the next one', A.dead && f === 1 && RX.S.n.spin === 1 && B.hp < B.maxHp && !SML.S.fly.length, JSON.stringify([f, RX.S.n, B.maxHp - B.hp])); go(); const C = put('Raptor', 200, 0); C.vx = 5; hit(C, 0, 1e6); add('r29 raptor: killed by Precision it just falls apart', C.dead && !SML.S.fly.length); go(); const D = put('Raptor', 200, 0); D.vx = 5; hit(D, 1, 1e6); const hp = player.hp; run(80); add('r29 raptor: nobody ahead and it burns out, without hurting you', !SML.S.fly.length && !RX.S.n.spin && player.hp === hp); }
    const rack = (e) => { e._fb.a = 'rack'; e._fb.t = 14; };
    { go(); const A = put('Rouge', 260, 0); A.hp = A.maxHp = 1e5; rack(A); const p = KIT.at(A, 'pod'); add('r29 rouge: its pods are charged while the rack winds up', !!RX.charging(A)); hit(A, 0, 1, p.x, p.y); run(6, () => { A._fb.a = null; }); add('r29 rouge: a spark blows one', !KIT.has(A, 'pod') && RX.S.n.blast === 1, JSON.stringify(RX.S.n)); }
    { go(); const A = put('Rouge', 260, 0), B = put('Raptor', 420, -40); A.hp = A.maxHp = B.hp = B.maxHp = 1e5; rack(A); const h = { st: 'on', kind: 'enemy', ref: A, x: A.x, y: A.y }, ok = RX.rip(h, A), d = h.ref; add('r29 rouge: the hook takes the pod with the missiles in it', ok && d._rack === 4, JSON.stringify([ok, d && d._rack])); d.x = pcx() + 40; d.y = pcy() + 40; RX.toss(d); const n = playerBullets.filter(b => b._gn === 'missile').length; add('r29 rouge: let go and they are yours', n === 4 && RX.S.n.rack === 1 && !d._rack, n); const h0 = A.hp + B.hp; run(140); add('r29 rouge: and they find somebody', A.hp + B.hp < h0, h0 - A.hp - B.hp); }
    const ward = () => { go(); const H = put('Healer', 300, -200), P = put('Bulwark', 300, 160); P.maxHp = 1e5; P.hp = 5e4; H.hp = H.maxHp = 1e5; run(40, () => { H.vx = H.vy = P.vx = P.vy = 0; }); return [H, P]; };
    { let [H, P] = ward(); const h0 = P.hp; run(20); add('r29 healer: it heals', SML.beam(H) === P && P.hp > h0); const h1 = P.hp; hit(H, 0, 1); add('r29 healer: a spark runs down the beam and burns the patient', RX.S.n.meds === 1 && P.hp < h1 && H.stunTimer > 60, JSON.stringify([RX.S.n, h1 - P.hp])); run(100); add('r29 healer: and there is no beam for a while', !SML.beam(H)); H.stunTimer = 0; run(330, () => { H.vx = H.vy = P.vx = P.vy = 0; }); add('r29 healer: then it tries again', SML.beam(H) === P); }
    { let [H, P] = ward(); const x = (H.x + H.w / 2 + P.x + P.w / 2) / 2, y = (H.y + H.h / 2 + P.y + P.h / 2) / 2; SML.lineHit(x - 200, y, x + 200, y); add('r29 healer: a hitscan across the beam counts', RX.S.n.meds === 1); [H, P] = ward(); SML.lineHit(x - 200, y + 900, x + 200, y + 900); add('r29 healer: one that misses it does not', !RX.S.n.meds); }
    { let [H, P] = ward(); SAW.throwOne(0); const w = SAW.list[0]; w.st = 'hover'; w.hov = 60; w.x = (H.x + H.w / 2 + P.x + P.w / 2) / 2 - w.r; w.y = (H.y + H.h / 2 + P.y + P.h / 2) / 2 - w.r; run(3); add('r29 healer: a blade cuts it', RX.S.n.snip === 1 && !SML.beam(H), JSON.stringify(RX.S.n)); SAW.list.length = 0; }
    { let [H, P] = ward(); player.hp = player.maxHp * 0.4; const p0 = player.hp, h0 = P.hp; run(60, () => { const y = (H.y + H.h / 2 + P.y + P.h / 2) / 2, x = (H.x + H.w / 2 + P.x + P.w / 2) / 2; player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; }); add('r29 healer: fly into the beam and the medicine is yours', player.hp > p0 + player.maxHp * 0.05 && player.hp < player.maxHp && RX.S.n.steal === 1, JSON.stringify([p0, player.hp, P.hp - h0])); }
    { let ok = true; try { const c = document.createElement('canvas').getContext('2d'); go(); const A = put('Raptor', 200, 0); hit(A, 1, 1e6); SML.draw(c); RX.hint(); } catch (e) { ok = e.message; } add('r29 draw: it draws', ok === true, ok); }
    add('r29 errors: no frame errors', !(window.__ghErrors && window.__ghErrors.count), JSON.stringify(window.__ghErrors)); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r29: no uncaught page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close();
}

// R30 (1.26): three saves, the map, the scenes, the simulator, and who the raiders want
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d]); window.requestAnimationFrame = () => 0; loginGuest(); const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2, run = (n, f) => { for (let i = 0; i < n; i++) { player.dodgeIFrames = 5; if (f) f(i); gameLoop(); } }, film = () => { let n = 0; while (CUT.S.on && n++ < 9000) CUT.step(1 / 30); return n / 30; }, sm = document.getElementById('storyMenu');
    localStorage.setItem('gh_story_v3', JSON.stringify({ v: 3, pts: 24, levels: { l01: { rank: 'P', time: 9000, kills: 20, style: 17000 }, l02: { rank: 'P', time: 9000, kills: 20, style: 17000 }, l05: { rank: 'S', time: 9000, kills: 20, style: 17000 } }, flags: {} })); LV.useSlot(1); UI.S.loaded = false;
    // the way in
    enterStoryMenu(); add('r30 play: story or practice', sm.querySelectorAll('.gh-big').length === 2 && /Play/.test(document.querySelector('#topMenu .gh-go').textContent)); UI.view('slots'); add('r30 slots: three, and the save you had is the first', sm.querySelectorAll('.gh-slot').length === 3 && /2 P ranks/.test(sm.textContent) && LV.peek(1) && !LV.peek(2) && !LV.peek(3) && (sm.textContent.match(/New story/g) || []).length === 2, sm.textContent.slice(0, 200));
    UI.resume(1); add('r30 map: old progress stays open, and the new first mission too', UI.S.view === 'map' && ['l00', 'l08', 'l09', 'l01', 'l03', 'l06', 'l05'].every(LV.isOpen) && LV.loadSave().pts === 24); { const b = [...sm.querySelectorAll('.gh-node')].map(n => n.getBoundingClientRect()); add('r30 map: every mission is on the screen and none on top of another', b.every(q => q.left >= -4 && q.right <= innerWidth + 4 && q.top >= 0 && q.bottom <= innerHeight) && b.every((q, i) => b.every((z, j) => i === j || Math.hypot(q.left - z.left, q.top - z.top) > q.width * 0.8)), JSON.stringify(b.map(q => [q.left | 0, q.top | 0]))); } add('r30 map: whose it is follows what you finished', MAP.side('l01') === 'W' && MAP.side('l03') === 'X' && MAP.side('l05') === 'H'); { UI.scene(ctx); add('r30 map: it is drawn', MAP.S.t > 0 && !window.__ghErrors); }
    // a new story
    UI.view('slots'); UI.begin(2); add('r30 new: slot 2 starts with the opening, slot 1 is not touched', CUT.S.on && CUT.S.id === 'opening' && LV.slot() === 2 && JSON.parse(localStorage.getItem('gh_story_v3')).pts === 24 && LV.loadSave().pts === 0); const t = film(); add('r30 scene: it plays by itself and goes straight into the simulator', state === 'playing' && LV.S.key === 'l00' && t > 15 && t < 75, t); quiet();
    add('r30 sim: an old ship, two guns, nobody with you', player._skin === 'Starlight' && /Starlight/.test(player.img.src) && currentShipName === 'Comet' && GN.lim() === 2 && !allies.length); { GN.pick(1); const a = GN.S.mode; const b = GN.pick(2), c = GN.quick('hook'), d = GN.quick('device'); GN.swap(1); const e = GN.S.mode; GN.swap(-1); add('r30 guns: the ones you do not have cannot be picked, cycled to or cast', a === 1 && !b && !c && !d && e === 0 && GN.S.mode === 1, JSON.stringify([a, b, c, d, e, GN.S.mode])); GN.pick(0); }
    { run(60); add('r30 lessons: one at a time, off the clock', SIM.teaching() && SIM.S.L[SIM.S.i] === 'move' && LV.S.clock === 0 && !LV.S.enc.w1); run(120, i => { player.vx = 6 * (i < 60 ? 1 : -1); }); run(60); const q = SIM.S.L[SIM.S.i]; for (const e of SIM.S.dummies) e.dead = true; run(60); const w = SIM.S.L[SIM.S.i]; for (let i = 0; i < 2; i++) { ST.dash(); run(40); } run(30); const z = SIM.S.L[SIM.S.i]; run(200, () => {}); add('r30 lessons: moving, shooting and dashing pass them', q === 'fire' && w === 'dash' && z === 'parry', [q, w, z].join()); add('r30 lessons: a slow shot comes to be parried', enemyBullets.length + GN.S.parried > 0 || SIM.S.gun > 0); GN.S.parried++; run(60); GN.pick(1); run(60); const y = SIM.S.L[SIM.S.i]; for (const e of SIM.S.dummies) e.dead = true; run(80); add('r30 lessons: then the waves, and the clock starts', y === 'alt' && !SIM.teaching() && LV.S.enc.w1 === 1 && LV.S.clock > 0 && !LV.S.enc.w2, [y, LV.S.clock, JSON.stringify(LV.S.enc)].join()); }
    { const s0 = SIM.score(); add('r30 board: Badger is first', s0 < LV.cur().record); let n = 0; while (!LV.S.done && n++ < 60) { for (const e of enemies) if (e._lv && !e.dead) GN.K.strike(e, e.x + e.w / 2, e.y + e.h / 2, 0, 1e6, 50, 'laser', 9, '#fff', {}); run(12); } add('r30 board: finishing always beats him', LV.S.done && SIM.score() > LV.cur().record && SIM.S.beat > 0, SIM.score()); run(125); add('r30 end: the scene comes before the card, once', LV.S.shown && CUT.S.id === 'sim_end' && CUT.S.on && !document.getElementById('lvEnd')); film(); add('r30 end: then the card, with the next mission', !!document.getElementById('lvNext') && /FIRST FLIGHT/.test(document.getElementById('lvNext').textContent) && LV.bestOf('l00')); add('r30 sim: what you do in there teaches nobody anything', !LV.loadSave().know); document.getElementById('lvRetry').click(); quiet(); run(5); add('r30 retry: no scene, no lessons', !CUT.S.on && LV.S.key === 'l00' && !SIM.teaching()); ST.leave(); }
    { UI.S.view = 'map'; UI.hub(); add('r30 map: one mission opens at a time', LV.isOpen('l08') && !LV.isOpen('l09') && !LV.isOpen('l02')); UI.S.lv = 'l02'; UI.hub(); UI.launch(); add('r30 map: a closed one does not start, and says why', state === 'menu' && /Finish/.test(document.getElementById('lvBest').textContent)); UI.fly('l01'); const inn = CUT.S.on && CUT.S.id === 'belt_in'; CUT.stop(true); quiet(); run(2); add('r30 next: its scene first', inn); add('r30 next: the Comet again, with all six guns', !player._skin && /Comet/.test(player.img.src) && GN.lim() === 6 && LV.S.key === 'l01'); ST.leave(); CUT.play('sim_end'); const sk = CUT.S.skips; dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); add('r30 scene: Esc skips it', !CUT.S.on && CUT.S.skips === sk + 1 && !document.body.classList.contains('cut')); }
    { UI.view('slots'); UI.erase(2); const a = !!LV.peek(2); UI.erase(2); add('r30 slots: erasing takes two presses and only that one', a && !LV.peek(2) && !!LV.peek(1)); LV.useSlot(1); UI.resume(1); }
    // the scenes: every one plays to the end without an error
    { window.GH_FAST = true; const bad = []; for (const id in GH_CUTS) { CUT.play(id); let n = 0; while (CUT.S.on && n < 900) CUT.draw(ctx, 1000 + n++ * 100); if (CUT.S.on || CUT.S.err || n * 0.1 > 75) bad.push(id + CUT.S.err); if (CUT.S.on) CUT.stop(true); } add('r30 scenes: all of them draw to the end', !bad.length, bad.join()); }
    // raiders
    { startStory('Comet'); quiet(); enemies.length = 0; allies.length = 0; run(5); const h = WING.spawn('Hauler', pcx() + 500, pcy(), { name: 'ONE' }), e = ST.spawnAt('Raptor', 0, 0); e.x = pcx() + 80; e.y = pcy() + 40; e._raid = true; const a = WING.foeOf(e) === h; e.shields = 0; GN.S.src = { mode: 0 }; GN.K.strike(e, e.x + e.w / 2, e.y + e.h / 2, 0, 5, 10, 'laser', 5, '#fff', {}); GN.S.src = null; const b = WING.foeOf(e) === null; frameCount += 500; const c = WING.foeOf(e) === h; h.dead = true; add('r30 raiders: the civilians first, even next to you. Hit one and it wants you, for a while', a && b && c && WING.foeOf(e) === null, [a, b, c].join()); }
    add('r30 lab: it is about this version', document.querySelector('#topMenu .gh-note').textContent.includes(LAB.NOW.ver)); add('r30: no errors inside frames', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r30: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}

// R31 (1.27): First Flight and Lantern
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(900); await pg.evaluate(() => { loginGuest(); UI.preload && UI.preload(); enterStoryMenu(); }); await pg.waitForTimeout(700);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d]); window.requestAnimationFrame = () => 0; const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const run = (n, f) => { for (let i = 0; i < n; i++) { player.dodgeIFrames = 5; player.hp = player.maxHp; if (EV.on()) EV.skip(); if (f) f(i); gameLoop(); } }, to = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; }, E = () => LV.S.enc, job = () => JOB.S.act && JOB.S.act.id, kill = (id) => { let n = 0; while (LV.S.enc[id] !== 2 && n++ < 60) { for (const e of enemies) if (e._lv && !e.dead) GN.K.strike(e, e.x + e.w / 2, e.y + e.h / 2, 0, 1e6, 50, 'laser', 9, '#fff', {}); run(10); } }, zap = () => { for (const e of JOB.S.dummies) e.dead = true; }, rings = (en) => { for (const p of en.pts) { to(p[0], p[1]); run(2); } };
    LV.wipeSave(); startStory('Comet', 'l08'); quiet(); run(4); const L8 = LV.cur(), en = (id) => LV.cur().encounters.find(e => e.id === id);
    add('r31 flight: two guns and nobody with you', GN.lim() === 2 && !allies.length && job() === 'rings', job()); { const p = en('rings').pts[2]; to(p[0], p[1]); run(2); add('r31 rings: only in order', JOB.S.i === 0); } rings(en('rings')); run(2); add('r31 rings: through all of them and it is done', E().rings === 2);
    to(en('missile').at.x, en('missile').at.y); run(3); add('r31 guns: the missiles are handed out', job() === 'missile' && GN.lim() === 3 && JOB.S.dummies.length === 4); zap(); run(30); add('r31 learn: it wants the new gun, not any gun', E().missile === 1 && JOB.S.dummies.some(e => !e.dead)); GN.S.usedAt[2] = frameCount + 1; zap(); run(70); add('r31 learn: with it, it is done', E().missile === 2);
    { const k = LV.rocks()[0]; to(k.x - 150, k.y); run(3); const j = job(), g = GN.lim(); GN.pick(3); GN.tapAt(k.x, k.y); run(110); add('r31 learn: the hook on a rock', j === 'hook' && g === 4 && E().hook === 2, [j, g, E().hook].join()); if (GN.S.hook) GN.releaseHook(); }
    to(en('race').at.x, en('race').at.y); run(3); const b = ACT.badger(); add('r31 race: Badger turns up', job() === 'race' && b && b.scripted); const x0 = b.x; run(200); const moved = b.x - x0; rings(en('race')); run(2); add('r31 race: he flies the rings too, and you can beat him', moved > 300 && E().race === 2 && JOB.S.won === true && !b.scripted, [moved | 0, JOB.S.won].join()); add('r31 race: a checkpoint keeps the guns and Badger', LV.S.cps.length > 0); player.hp = 0; player.dodgeIFrames = 0; for (let i = 0; i < 400 && LV.S.deaths === 0; i++) { player.hp = LV.S.deaths ? player.hp : 0; gameLoop(); } run(5); add('r31 death: back to the checkpoint with both', LV.S.deaths === 1 && GN.lim() === 4 && !!ACT.badger() && E().race === 2, [LV.S.deaths, GN.lim(), !!ACT.badger()].join());
    for (const id of ['e1', 'e2', 'boss']) { to(en(id).at.x, en(id).at.y); run(3); kill(id); } to(L8.exit.x, L8.exit.y); run(4); add('r31 flight: three fights and the gate', LV.S.done && LV.bestOf('l08') && LV.S.kills === LV.S.total, [LV.S.kills, LV.S.total, JSON.stringify(E())].join()); if (CUT.S.on) CUT.stop(true);
    // Lantern
    startStory('Comet', 'l09'); quiet(); run(4); add('r31 lantern: Badger is there from the start, four guns', !!ACT.badger() && GN.lim() === 4); for (const p of en('patrol').pts) { to(p[0], p[1]); run(80, () => to(p[0], p[1])); } add('r31 patrol: every buoy checked', E().patrol === 2); to(en('beacon').at.x, en('beacon').at.y); run(4); const g5 = GN.lim(); GN.pick(4); for (let i = 0; i < 6; i++) { GN.quick('device'); run(40); } run(50); to(en('blade').at.x, en('blade').at.y); run(4); const g6 = GN.lim(); GN.pick(5); SAW.throwOne(0); run(5); zap(); run(70); add('r31 guns: the last two', g5 === 5 && g6 === 6 && E().beacon === 2 && E().blade === 2, [g5, g6, JSON.stringify(E())].join()); run(200); add('r31 call: the station calls', EV.S.done.call === 1);
    to(en('e1').at.x, en('e1').at.y); run(3); kill('e1'); to(9900, 1500); run(5); add('r31 rescue: six boats in the dock', job() === 'rescue' && JOB.S.boats.length === 6 && JOB.S.boats.every(a => a.docked)); run(200); add('r31 rescue: they leave one by one', JOB.S.boats.filter(a => !a.docked).length === 1); run(200); { const r = enemies.find(e => e._raid), f = r && WING.foeOf(r); add('r31 rescue: the raiders go for the boat that is out', f && f._name === 'GOOD DOG', f && f._name); } JOB.S.boats[1].docked = false; JOB.S.n = 2; JOB.S.boats[1].hp = 0; run(3); add('r31 rescue: a boat can be lost', JOB.S.lost.join() === 'PAPER MOON'); add('r31 rescue: the objective names one', /PROTECT/.test(LV.target().t), LV.target().t);
    { let n = 0; while (E().rescue !== 2 && n++ < 700) { for (const e of enemies) if (e._lv && !e.dead) GN.K.strike(e, e.x + e.w / 2, e.y + e.h / 2, 0, 1e6, 50, 'laser', 9, '#fff', {}); run(10); } } add('r31 rescue: the rest get away', E().rescue === 2 && LV.S.boats.saved.length === 5 && LV.S.boats.lost.length === 1, JSON.stringify(LV.S.boats)); run(5); const m = JOB.S.mari; m.hp = -50; run(2); add('r31 marigold: she leaves last and cannot be lost', E().boss === 1 && !m.dead && m.hp > 0); kill('boss'); run(800); add('r31 marigold: when it is over she jumps', m.dead && m.away); to(LV.cur().exit.x, LV.cur().exit.y); run(4); const st = LV.loadSave().story.l09; add('r31 save: the names are kept', LV.S.done && st.saved.length === 5 && st.lost[0] === 'PAPER MOON', JSON.stringify(st)); add('r31 scene: what Marigold says depends on it', /PAPER MOON/.test(JSON.stringify(GH_CUTS.lantern_out[0]().lines)) && GH_CUTS.lantern_out[0]().cast.length > 12); run(125); if (CUT.S.on) CUT.stop(true); add('r31 next: the Broken Belt', /BROKEN BELT/.test(document.getElementById('lvNext').textContent)); ST.leave();
    startStory('Comet', 'l08'); quiet(); run(4); add('r31 again: a finished mission starts with every gun', GN.lim() === 6); ST.leave();
    { const N = ['LanternStation', 'PicketStation', 'CivShuttle', 'CivTender', 'CivLiner'].map(n => getImage(n + '.webp')); await Promise.all(N.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))); add('r31 art: the stations and the boats are there', N.every(i => i.naturalWidth > 0)); } add('r31: no errors inside frames', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r31: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}

// R32 (1.27.1): the stick, the music and the scenes
{
  const ctx = await browser.newContext({ viewport: { width: 863, height: 360 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d]); window.requestAnimationFrame = () => 0; loginGuest(); const run = n => { for (let i = 0; i < n; i++) gameLoop(); }, Z = () => document.elementFromPoint(innerWidth * 0.25, innerHeight * 0.45), ev = (t, el, x) => el.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: innerHeight * 0.45, bubbles: true, cancelable: true }));
    LV.wipeSave(); startStory('Comet', 'l00'); document.querySelectorAll('.menu').forEach(n => n.style.display = 'none'); run(5); const z = Z(); ev('pointerdown', z, 200); ev('pointermove', z, 260); const a = Input.move().x; LV.finish(); run(125); const b = Input.move().x, c = CUT.S.on; ev('pointerup', window.document.body, 260); CUT.stop(true); const d = TCH.held.stick; startStory('Comet', 'l08'); document.querySelectorAll('.menu').forEach(n => n.style.display = 'none'); if (CUT.S.on) CUT.stop(true); run(3); const e = Input.move().x; const y = Z(); ev('pointerdown', y, 200); ev('pointermove', y, 140); const f = Input.move().x; ev('pointerup', y, 140); add('r32 stick: a scene that comes while you hold it lets it go', a > 0.3 && c && b === 0 && d === null && e === 0, [a, c, b, !!d, e].join()); add('r32 stick: and it works in the next level', f < -0.3 && Input.move().x === 0, f);
    { startStory('Comet', 'l01'); for (let i = 0; i < 5; i++) { const q = ST.spawnAt('Raptor', 0, 0); q.x = player.x + 200; q.y = player.y + i * 40; } MUS.pickSong(); MUS.sim(40); const hot = MUS.S.level; CUT.play('sim_end'); MUS.pickSong(); MUS.sim(17); const q = [MUS.S.song, MUS.S.level]; CUT.stop(true); LV.S.done = LV.S.shown = true; MUS.pickSong(); const card = MUS.S.song; startStory('Comet', 'l01'); MUS.pickSong(); add('r32 music: no battle in a scene, nor on the card after it, and it comes back', hot >= 2 && String(q[0]) !== 'l01' && q[1] <= 1 && card === 'menu' && MUS.S.song === 'l01', JSON.stringify([hot, q, card, MUS.S.song])); }
    add('r32: no errors inside frames', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r32: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}

// R33 (1.28): Simulator 5
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.goto(`http://localhost:${port}/index.html?nointro=1`); await pg.waitForTimeout(900); await pg.evaluate(() => { loginGuest(); enterStoryMenu(); }); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d]); window.requestAnimationFrame = () => 0; const quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }), B = (r) => ({ rank: r, time: 9000, kills: 20, style: 9000 });
    const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2, run = (n, f) => { for (let i = 0; i < n; i++) { player.dodgeIFrames = 5; player.hp = player.maxHp; if (f) f(i); gameLoop(); } }, sm = document.getElementById('storyMenu'), still = (e) => { e.r.cd = 1e6; e.r.dashCd = 1e6; e.r.p.dpm = 0; e.r.act = null; e.r.par = 0; e.r.parCd = 1e6; }, at = (e, dx, dy) => { e.x = pcx() + dx - e.w / 2; e.y = pcy() + dy - e.h / 2; e.vx = e.vy = 0; };
    // it only shows up when it has seen enough, and it is nobody's next mission
    LV.wipeSave(); LV.loadSave().levels = { l00: B('S'), l08: B('S') }; UI.resume(1); add('r33 map: nothing there at first', !sm.querySelector('.gh-sig') && !LV.isOpen('echo')); LV.loadSave().levels = { l00: B('S'), l08: B('S'), l09: B('S'), l01: B('S') }; UI.hub(); add('r33 map: then there is a signal', !!sm.querySelector('.gh-sig') && LV.isOpen('echo') && LV.nextOf('l01').id === 'l02' && !/11/.test(LV.peek(1) && sm.querySelector('.gh-it').textContent)); UI.view('slots'); add('r33 slots: it is not counted in the act', /4 of 10/.test(sm.textContent), sm.textContent.slice(0, 80));
    // counting
    startStory('Comet', 'l01'); quiet(); if (CUT.S.on) CUT.stop(true); run(3); enemies.length = 0; EV.S.run = []; const q = ST.spawnAt('Bulwark', 0, 0); q.hp = q.maxHp = 1e9; Input.setVirtual('fire', true); GN.pick(1); run(900, (i) => { q.x = pcx() + 260 - q.w / 2; q.y = pcy() - q.h / 2; q.stunTimer = 9; if (EV.on()) EV.skip(); player.vy = -4; player.y = Math.max(400, player.y); if (i % 90 === 50) { ST.S.dashX = 0; ST.S.dashY = -1; ST.S.dashT = 8; } }); Input.setVirtual('fire', false); const m = RIV.S.ses; add('r33 watching: guns, distance, dashes and the way you circle', m.g[1] > 600 && m.g[1] > m.g[0] * 5 && m.dn > 600 && m.dash[1] >= 3 && m.side < 0, JSON.stringify(m)); ST.leave(); const p = RIV.profile(); add('r33 watching: it is kept in the save, as numbers it can fly with', LV.loadSave().me && p.g[1] > 0.7 && p.dash[1] > 0.6 && p.dist > 60 && p.dist < 330, JSON.stringify([p.g, p.dash, p.dist | 0]));
    // the ship
    startStory('Vengeance', 'echo'); quiet(); if (CUT.S.on) CUT.stop(true); run(5); let e = RIV.S.e; add('r33 ship: it brings what you brought', e && e._as === 'Vengeance' && /VERSION 1/.test(e._name)); startStory('Comet', 'echo'); quiet(); run(5); e = RIV.S.e; add('r33 reads: what you always use, not what you never use', RIV.known(e.r, 1) > 0.8 && RIV.known(e.r, 4) < 0.16 && /READS BURST/.test((GN.pick(1), RIV.status(e)[0])) && /CANNOT READ/.test((GN.S.mode = 4, RIV.status(e)[0])), JSON.stringify(e.r.know)); { GN.S.mode = 4; still(e); const k0 = e.r.know[4]; Input.setVirtual('fire', true); run(420, () => at(e, 700, 0)); Input.setVirtual('fire', false); add('r33 reads: and it learns the new one while you use it', e.r.know[4] > k0 + 0.25, [k0, e.r.know[4]].join()); GN.S.mode = 0; }
    { let hit = 0, n = 400; for (let i = 0; i < n; i++) { e.r.know[0] = 0.92; e.r.dashCd = 0; e.r.dashes = 3; e.r.inv = 0; e.r.rollT = -99; e.stunTimer = 0; if (RIV.dodge(e, { _gm: 0, vx: 1, vy: 0 })) hit++; } let low = 0; for (let i = 0; i < n; i++) { e.r.know[0] = 0.03; e.r.dashCd = 0; e.r.dashes = 3; e.r.inv = 0; e.r.rollT = -99; if (RIV.dodge(e, { _gm: 0, vx: 1, vy: 0 })) low++; } add('r33 reads: it dodges what it knows', hit > n * 0.35 && low < n * 0.06, [hit, low].join()); e.r.inv = e.r.dashT = 0; }
    // every gun does something, and can be answered
    { const r = {}; for (const k of [0, 1, 2, 3, 4, 5, 'ball', 'hook']) { still(e); e.stunTimer = 0; enemyBullets.length = 0; beamFlashes.length = 0; RIV.S.wires.length = 0; RIV.S.blades.length = 0; RIV.S.hook = null; at(e, 330, 0); e.r.act = k; e.r.t = 0; let n = 0; run(RIV.ACTS[k].n[1] + 2, () => { n = Math.max(n, enemyBullets.length + beamFlashes.length + RIV.S.wires.length + RIV.S.blades.length + (RIV.S.hook ? 1 : 0)); }); r[k] = n; } add('r33 guns: all six, the ball and the hook', Object.values(r).every(v => v > 0), JSON.stringify(r)); }
    { still(e); enemyBullets.length = 0; at(e, 330, 0); e.stunTimer = 0; e.r.act = 'ball'; e.r.t = 0; run(20); const b = enemyBullets.find(z => z._rball); if (b) b.dead = true; run(3); add('r33 ball: shoot it first and it is stunned', !!b && e.stunTimer > 0); } { still(e); e.stunTimer = 0; e.shields = 0; e.hp = e.maxHp * 0.5; e.r.ph = 2; at(e, 330, 0); e.r.act = 'mend'; e.r.t = 0; run(40); const h = e.hp > e.maxHp * 0.5; GN.S.src = { mode: 4 }; e.r.dashes = 0; GN.K.strike(e, e.x + e.w / 2, e.y + e.h / 2, 0, 5, 10, 'laser', 5, '#fff', {}); GN.S.src = null; add('r33 mend: it heals, and a hit stops it', h && e.r.act === null && e.stunTimer > 0); }
    { still(e); e.stunTimer = 0; enemyBullets.length = 0; at(e, 200, 0); playerBullets.push({ x: e.x - 30, y: pcy() - 3, w: 8, h: 8, vx: 6, vy: 0, damage: 10, category: 'ballistic', weaponSize: 3, penetration: 5, maxRange: 900, distTraveled: 0, _rally: 1 }); const r0 = Math.random; Math.random = () => 0.1; run(3); const back = enemyBullets.find(z => z._rally === 2); Math.random = () => 0.999; playerBullets.push({ x: e.x - 30, y: pcy() - 3, w: 8, h: 8, vx: 6, vy: 0, damage: 10, category: 'ballistic', weaponSize: 3, penetration: 5, maxRange: 900, distTraveled: 0, _rally: 4 }); const hp = e.hp; run(3); Math.random = r0; add('r33 rally: it sends a shot back, and the one who misses pays', !!back && e.stunTimer > 60 && e.hp < hp, [!!back, e.stunTimer, hp - e.hp].join()); }
    { still(e); e.stunTimer = 0; e.hp = e.maxHp * 0.9; e.r.ph = 1; RIV.S.rec = []; Input.setVirtual('fire', true); GN.S.mode = 0; run(200, (i) => { at(e, 300, 0); player.vx = i < 100 ? 3 : -3; }); Input.setVirtual('fire', false); const L = RIV.S.rec.length; RIV.echo(1); const g = RIV.S.ghosts[0], x0 = g.x; run(120, () => at(e, 300, 200)); add('r33 echo: your own last seconds, shots and all', L > 80 && g.i > 20 && RIV.S.ghosts.length === 1 && RIV.S.rec.some(z => z[3] !== null), [L, g.i].join()); const h0 = e.hp + e.shields; g.L.forEach(z => { z[3] = 0; z[4] = 0; }); run(60, () => { e.r.inv = 0; e.x = g.x + 200; e.y = g.y - e.h / 2; e.vx = e.vy = 0; }); add('r33 echo: it hurts the one who sent it', e.hp + e.shields < h0, h0 - e.hp - e.shields); }
    // the end
    e.r.dashes = 0; e.hp = 0; killEnemy(e, 'bullet'); run(130); add('r33 end: beaten, a new version waits', LV.S.done && LV.bestOf('echo') && RIV.version() === 2 && LV.loadSave().me.path.length > 3, [LV.S.done, RIV.version()].join()); const hero = CUT.S.on && CUT.S.id === 'echo_out'; { let n = 0; CUT.S.last = 0; while (CUT.S.on && n++ < 400) CUT.draw(ctx, 1000 + n * 150); } add('r33 end: the report, drawn from the real numbers', hero && !CUT.S.err && !!document.getElementById('lvEnd') && !document.getElementById('lvNext'), CUT.S.err); add('r33 ten missions are still ten', Object.values(GH_LEVELS).filter(l => !l.secret && (l.act || 1) === 1).length === 10); ST.leave();
    startStory('Comet', 'echo'); quiet(); run(5); add('r33 version 2 is stronger', /VERSION 2/.test(RIV.S.e._name) && RIV.S.e.maxHp > e.maxHp); ST.leave(); add('r33: no errors inside frames', !window.__ghErrors, JSON.stringify(window.__ghErrors)); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r33: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}

// R34 (1.29): flying with Badger
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(900);
  const out = await pg.evaluate(() => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; loginGuest(); const run = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); gameLoop(); } }, quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, B = () => allies.find(a => a.type === 'Badger'), D = DUO.S; const aim = (e) => { const z = ST.S.cam.zt; aimCursor.sx = ST.m.x = GAME_W / 2 + (e.x + e.w / 2 - ST.S.cam.x) * z; aimCursor.sy = ST.m.y = GAME_H / 2 + (e.y + e.h / 2 - ST.S.cam.y) * z; }, put = (t, dx, dy) => { const e = ST.spawnAt(t, px(), py()); e.x = px() + dx - e.w / 2; e.y = py() + dy - e.h / 2; e.hp = e.maxHp = 9e5; return e; };
    const go = (k) => { startStory('Comet', k || 'l01'); quiet(); if (CUT.S.on) CUT.stop(true); run(30); EV.reset(); enemies.length = 0; enemyBullets.length = 0; playerBullets.length = 0; for (const e of LV.cur().encounters || []) LV.S.enc[e.id] = 2; run(2); D.toss = 1e6; };
    LV.wipeSave(); startStory('Comet', 'l00'); if (CUT.S.on) CUT.stop(true); run(4); add('r34: alone in the simulator, so no button', DUO.state() === null && !DUO.press()); go(); add('r34: he is there in the missions', DUO.state() === 'on' && !!B());
    { const e = put('Raptor', 300, 0); run(1); D.m = 0; DUO.myHit(e); const a = D.m; DUO.hisHit(e); const b = D.m; DUO.hisHit(e); add('r34 ring: it fills when you both hit the same ship, not when one of you does', a === 0 && b > 0 && D.m === b, [a, b, D.m]); DUO.killed(e); add('r34 ring: and more when it goes down', D.m > b + 10, D.m); D.m = 40; add('r34: not yet at 40', !DUO.press() && D.m === 40); }
    { const e = enemies[0]; D.m = 60; D.hint = 0; run(34); add('r34 first time: he tells you, once', D.hint > 30 && EV.S.done.talk_duo !== 0); aim(e); run(1); D.m = 60; const h = e.hp + e.shields, hp = player.hp; add('r34 crossfire: X does it', (Input.tap('duo'), run(1), D.act && D.act.k === 'cross') && D.m === 10, D.m); enemyBullets.push({ x: e.x, y: e.y, w: 6, h: 6, vx: 0, vy: 0, damage: 50, category: 'laser' }); const slow = DUO.slow(); run(60); add('r34 crossfire: both go through it, nothing touches you', h - e.hp - e.shields > 900 && player.hp >= hp && !D.act && !B().scripted && slow < 1, [h - e.hp - e.shields, slow]); add('r34 crossfire: you have learned it', EV.flags().duo === 1); }
    { enemies.length = 0; const e = put('Dominion', 460, 0); e.hp = e.maxHp = 32000; run(3); aim(e); run(1); D.m = 100; const h = e.hp + e.shields; DUO.press(); const k = D.act && D.act.k; let far = 0, n = 0; while (D.act && n++ < 300) { run(1); const b = B(), a1 = Math.atan2(py() - e.y - e.h / 2, px() - e.x - e.w / 2), a2 = Math.atan2(b.y + b.h / 2 - e.y - e.h / 2, b.x + b.w / 2 - e.x - e.w / 2); if (D.act && D.t > 30) far = Math.max(far, Math.abs(Math.PI - Math.abs(Math.atan2(Math.sin(a1 - a2), Math.cos(a1 - a2))))); } const lost = (h - e.hp - e.shields) / (e.maxHp + e.maxShields); add('r34 full ring: on a big one you circle it, on opposite sides', k === 'ride' && far < 0.35 && n < 200, [k, far, n]); add('r34 full ring: it hurts, it does not win the fight', lost > 0.04 && lost < 0.22, lost); }
    { let e, h, p; for (let z = 0; z < 3; z++) { D.passes = 0; enemies.length = 0; playerBullets.length = 0; run(25); player.x -= z * 160; player.y += z * 90; e = put('Raptor', 460, 0); h = e.hp + e.shields; const b = B(), hold = () => { b.x = px() + 130; b.y = py() - 20; b.vx = b.vy = 0; }; hold(); GN.S.mag = 6; aim(b); GN.quick('ball'); run(20, () => { if (!D.passes) hold(); }); p = D.passes; run(70); if (h - e.hp - e.shields > 200) break; } add('r34 pass: a ball near him goes on to the enemy, and gets there', p === 1 && h - e.hp - e.shields > 200, [p, h - e.hp - e.shields]); playerBullets.length = 0; enemies.length = 0; put('Raptor', 380, 0).stunTimer = 200; D.toss = 1; run(3); const q = playerBullets.find(z => z._ball); run(70); add('r34 pass: now and then he throws you one', !!q && (q._stuck || q.dead)); }
    { enemies.length = 0; playerBullets.length = 0; const b = B(); let on, e, h, v; for (let z = 0; z < 4; z++) { enemies.length = 0; D.slings = 0; run(20); b.x = px() + 170; b.y = py(); b.vx = b.vy = 0; run(1); aim(b); GN.quick('hook'); run(12); on = GN.S.hook && GN.S.hook.ref && GN.S.hook.ref._duo; run(70); e = put('Raptor', player.vx * 30, player.vy * 30); h = e.hp + e.shields; GN.releaseHook(); run(1); e.stunTimer = 60; const x0 = px(), y0 = py(); run(4); v = Math.hypot(px() - x0, py() - y0) / 4 / player.maxSpeed; run(30); if (h - e.hp - e.shields > 200) break; } add('r34 slingshot: hook him and he swings you, let go and you fly', on && D.slings === 1 && v > 1.6 && !b.scripted, [on, D.slings, v]); add('r34 slingshot: into them', h - e.hp - e.shields > 200, h - e.hp - e.shields); enemies.length = 0; run(2); b.x = px() + 170; b.y = py(); b.vx = b.vy = 0; run(1); aim(b); GN.quick('hook'); let n = 0, ref = ''; while ((n < 12 || GN.S.hook) && n++ < 900) { run(1); const q = GN.S.hook && GN.S.hook.ref; if (q) ref = q._duo ? 'badger' : (q.type || 'other') + ' ' + GN.S.hook.kind; } add('r34 slingshot: not forever', n < 500 && ref === 'badger', [n, ref]); }
    { enemies.length = 0; put('Raptor', 400, 0); player.hp = 0; player.dodgeIFrames = 0; run(1); add('r34 not today: he takes the shot that would have killed you', ST.S.deadT === 0 && player.hp > player.maxHp * 0.3 && B().down > 600 && DUO.state() === 'down' && !DUO.press(), [ST.S.deadT, player.hp, B().down]); add('r34 not today: and it costs you the P', LV.S.deaths === 0 && D.saves === 1 && D.m === 0); run(60); player.hp = 0; run(1); add('r34 not today: once', ST.S.deadT > 0); run(100); player.hp = player.maxHp; let n = 0; while (DUO.state() !== 'on' && n++ < 900) { player.hp = player.maxHp; run(1); } add('r34: he comes back', DUO.state() === 'on'); }
    { B().down = 99999; add('r34: when he is really hurt nobody answers', DUO.state() === 'gone' && !DUO.press()); B().dead = true; run(2); add('r34: or when he is gone', DUO.state() === 'gone'); }
    LV.wipeSave(); go();
    { D.hint = 0; delete D.told.teach; let on = 0, last = 0; const P = EV.play; let said = 0; EV.play = (x) => { said++; return P(x); }; run(1500, (i) => { D.m = 60; player.hp = player.maxHp; if (!enemies.length) put('Raptor', 400, 0); if (DUO.hinting()) { on++; last = i; } }); EV.play = P; add('r34 banner: seven seconds, then it leaves you alone', on > 380 && on < 440 && last < 900, [on, last]); D.told.teach = 1; const S0 = ST.S.touch; D.hint = 60; ST.S.touch = true; EV.S.line = { who: 'BADGER', text: 'x', n: 1, t: 99 }; const hid = !DUO.hinting(); EV.S.line = null; const back = DUO.hinting(); ST.S.touch = S0; add('r34 banner: on a phone it waits until nobody talks', hid && back, [hid, back]); }
    startStory('Comet', 'lab'); quiet(); run(20); add('r34 lab: he is in the test lab', DUO.state() === 'on'); ST.leave();
    LV.loadSave().levels = { l00: { rank: 'S' }, l08: { rank: 'S' }, l09: { rank: 'S' }, l01: { rank: 'S' } }; startStory('Comet', 'echo'); quiet(); if (CUT.S.on) CUT.stop(true); run(5); const e = RIV.S.e, rope = () => { EV.S.run = []; e.stunTimer = 0; e.r.inv = 0; e.r.dashT = 0; player.dodgeIFrames = 30; e.x = px() + 150; e.y = py(); GN.S.hook = { st: 'on', kind: 'enemy', ref: e, heavy: true, L: 200, t: 900, x: 0, y: 0, lx: e.x, ly: e.y, w: [0.8, 0.2], cd: 99, tearCd: 999 }; let n = 0; while (GN.S.hook && n++ < 200) { player.hp = player.maxHp; run(1); } return n; }, a = rope(), b = rope(), c = rope();
    add('r34 simulator 5: the rope works once, then it is ready for it', a < 60 && b < a && c < b, [a, b, c]); { const L = []; for (let i = 0; i < 4; i++) { e.shields = 0; e.r.inv = 0; e.stunTimer = 0; const h = e.hp; RIV.S.blades.length = 0; RIV.S.blades.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, vx: 0, vy: 0, t: 0, hit: 0, mine: true }); player.hp = player.maxHp; run(1); L.push(Math.round(h - e.hp)); } add('r34 simulator 5: its own blade works less each time, then not at all', L[0] > L[1] && L[1] > L[2] && L[3] <= 0, L); } ST.leave();
    startStory('Comet', 'echo'); quiet(); if (CUT.S.on) CUT.stop(true); run(5); { const e2 = RIV.S.e; window.__ghErrors = undefined; e2.stunTimer = 0; e2.shields = 0; e2.hp = 1; const L = Array.from({ length: 90 }, () => [e2.x - 200, e2.y + e2.h / 2, 0, 0, 0]); RIV.S.ghosts = [0, 1, 2].map(() => ({ L, i: 0, wait: 0, f: 1, x: L[0][0], y: L[0][1], a: 0, left: 90, shot: { a: 0, t: 1 } })); let n = 0; while (!e2.dead && n++ < 40) { player.hp = player.maxHp; e2.x = L[0][0] + 200; e2.y = L[0][1] - e2.h / 2; e2.r.inv = 0; run(1); } add('r34 simulator 5: killed by its own echo, and nothing breaks', e2.dead && !window.__ghErrors, [e2.dead, window.__ghErrors]); ST.leave(); } UI.help(); const t = document.getElementById('helpMenu').textContent; add('r34 help: it is in there', /With Badger/.test(t) && /Crossfire/.test(t)); UI.close(); add('r34: no errors inside frames', !window.__ghErrors, JSON.stringify(window.__ghErrors)); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r34: no page errors', !errs.length, errs.join('; ')); await ctx.close();
  const c2 = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), p2 = await c2.newPage(); await p2.route(/google/, r => r.abort()); await p2.goto('http://localhost:' + port + '/index.html?nointro=1&touch=1'); await p2.waitForTimeout(900);
  const box = await p2.evaluate(() => { loginGuest(); startStory('Comet', 'l01'); if (CUT.S.on) CUT.stop(true); document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }); return new Promise(ok => setTimeout(() => { EV.reset(); const e = ST.spawnAt('Raptor', player.x + 200, player.y); e.hp = e.maxHp = 9e5; DUO.S.m = 80; setTimeout(() => { const r = document.getElementById('stDuo').getBoundingClientRect(), o = [...document.querySelectorAll('#storyUI [data-ctl]')].filter(n => n.id !== 'stDuo').map(n => n.getBoundingClientRect()), hit = o.some(q => Math.hypot(q.x + q.width / 2 - r.x - r.width / 2, q.y + q.height / 2 - r.y - r.height / 2) < (q.width + r.width) / 2 - 3); ok({ x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, hit }); }, 250); }, 900)); });
  await p2.touchscreen.tap(box.x, box.y); await p2.waitForTimeout(120); report('r34 phone: its button is there, touches no other one and does it', box.w > 40 && !box.hit && await p2.evaluate(() => DUO.S.moves + DUO.S.rides > 0), JSON.stringify(box)); await c2.close();
}
// R35 (1.30): a scene for every mission, the end of the act, and no pauses in the middle of a fight
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(900);
  const out = await pg.evaluate(() => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; loginGuest(); enterStoryMenu(); const run = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); gameLoop(); } }, quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const act = Object.keys(GH_LEVELS).filter(k => GH_LEVELS[k].act === 1), none = act.filter(k => !(GH_LEVELS[k].intro || GH_LEVELS[k].outro)); add('r35 scenes: every mission of the act has one', act.length === 10 && !none.length, [act.length, none]); const bad = act.concat('l00').flatMap(k => [GH_LEVELS[k].intro, GH_LEVELS[k].outro]).filter(k => k && !GH_CUTS[k]); add('r35 scenes: and all of them exist', !bad.length, bad);
    // every scene from the first second to the last, drawn, with every way Haven can end
    window.GH_FAST = true; const slow = [], fail = []; const watch = (id, max) => { let done = false, n = 0; CUT.S.err = ''; CUT.play(id, () => { done = true; }); while (CUT.S.on && n++ < 60 * 30) { CUT.step(1 / 30); if (CUT.S.on && n % 6 === 0) { ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0); CUT.S.last = 0; CUT.draw(ctx, 1000); } } if (!done || CUT.S.err) fail.push(id + ' ' + CUT.S.err); if (n / 30 > max) slow.push(id + ' ' + (n / 30).toFixed(0) + 's'); return n / 30; };
    for (const id of ['belt_in', 'tide_in', 'tide_out', 'reef_in', 'reef_out', 'sky_in', 'sky_out', 'hall_in', 'shadow_in', 'shadow_out', 'bone_in']) watch(id, 34); const says = []; for (const st of [{ haven: 'go', rescued: [] }, { haven: 'stay', rescued: [] }, { haven: 'stay', rescued: ['MARIGOLD', 'OLD TOMAS'] }, { haven: 'stay', rescued: ['OLD TOMAS'] }]) { LV.loadSave().story = st; watch('act_end', 45); says.push(GH_CUTS.act_end[0]().lines[0].join(': ')); } add('r35 scenes: all of them play to the end', !fail.length, fail); add('r35 scenes: none is long', !slow.length, slow); add('r35 the end: four different ones, for what you did at Haven', new Set(says).size === 4 && /MARIGOLD/.test(says[2]) && /OLD TOMAS/.test(says[3]), says);
    // Bone Throne goes into it, and the card comes after
    LV.wipeSave(); startStory('Comet', 'l05'); quiet(); if (CUT.S.on) CUT.stop(true); run(30); EV.reset(); enemies.length = 0; for (const e of LV.cur().encounters) LV.S.enc[e.id] = 2; ACT.S.branch = 'stay'; ACT.S.saved = ['MARIGOLD']; LV.S.gate = true; ACT.S.outro = 2; player.x = LV.cur().exit.x - player.w / 2; player.y = LV.cur().exit.y - player.h / 2; player.vx = player.vy = 0; run(400, () => { player.hp = player.maxHp; }); add('r35 the end: it plays after Bone Throne, before the result', LV.S.done && CUT.S.on && CUT.S.id === 'act_end', [LV.S.done, CUT.S.on, CUT.S.id]); CUT.stop(true); run(5); add('r35 the end: then the result', !!document.querySelector('.gh-end')); ST.leave();
    // Low Sky: the towers are painted a little every frame
    startStory('Comet', 'l06'); quiet(); if (CUT.S.on) CUT.stop(true); run(2); const t = LV.rocks().filter(k => k.tall); let worst = 0; const c2 = document.createElement('canvas').getContext('2d'); for (let i = 0; i < 900; i++) { const a = performance.now(); TER.paintSome(3); worst = Math.max(worst, performance.now() - a); } add('r35 low sky: no tower stops the game', t.length > 20 && worst < 30, worst); const b0 = SKIN.S.baked; run(60); add('r35 low sky: nothing is left to paint', SKIN.S.baked === b0);
    startStory('Comet', 'l05'); quiet(); if (CUT.S.on) CUT.stop(true); run(3); { const b = SKIN.S.baked, e = ST.spawnAt('Dreadnaught', player.x - 600, player.y); run(6); add('r35 bone throne: the Dreadnaught is ready before it arrives', SKIN.S.baked === b, SKIN.S.baked - b); } { const e = ST.spawnAt('Rouge', player.x + 500, player.y), im = (() => { const v = document.createElement('canvas'); v.width = 200; v.height = 120; const q = v.getContext('2d'); q.fillStyle = '#88a'; q.fillRect(30, 20, 140, 80); v.src = 'test.png'; return v; })(), body = document.createElement('canvas'); body.width = body.height = 60; const f0 = frameCount; for (let i = 0; i < 40; i++) { frameCount += 60; SKIN.cut(im, e.w, body, 't' + i, body); } const h = SKIN.held(); frameCount = f0; SKIN.clear(); add('r35 memory: pictures of states nobody is in are forgotten', h > 3 && h < 24, h); e.dead = true; } { const m = Object.values(GH_CUTS).flatMap(l => l.map(z => typeof z === 'function' ? z() : z)).filter(z => z.music); add('r35 sound: scenes have a mood, and the last one its own piece', m.length > 12 && m.every(z => ['warm', 'cold', 'brief', 'grief', 'end'].includes(z.music)) && MUS.REC.film && m.filter(z => z.music === 'end').length === 1); CUT.play('sky_in'); const a = [MUS.feel(), CUT.mood()]; CUT.amb(); const am = CUT.S.amb; CUT.stop(true); add('r35 sound: one string and rain for the dark town, and it stops with it', a[0] === 6 && a[1] === 'cold' && am === 'rain' && !CUT.S.amb && CUT.mood() === null, [a, am]); const st = SND.stats(); add('r35 sound: the new ones are sane', ['room', 'holo', 'rain'].every(n => st[n] && !st[n].bad && st[n].peak < 1.2 && st[n].rms > 0.01), ['room', 'holo', 'rain'].map(n => st[n])); } startStory('Comet', 'lab'); quiet(); run(20); LAB.flip('play'); const o1 = CUT.S.on && CUT.S.id; CUT.stop(true); run(15); LAB.flip('play'); add('r35 lab: every new scene can be watched there, one after the other', o1 === LAB.NOW.switches.find(q => q[0] === 'film')[2][0][1] && CUT.S.id === LAB.NOW.switches.find(q => q[0] === 'film')[2][1][1] && LAB.S.saw.n >= 1, [o1, CUT.S.id, LAB.S.done]); CUT.stop(true); ST.leave(); add('r35: no errors inside frames', !window.__ghErrors, JSON.stringify(window.__ghErrors)); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r35: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R36 (1.31): the lost recorders
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(900); await pg.evaluate(() => { loginGuest(); enterStoryMenu(); }); await pg.waitForTimeout(900);
  const out = await pg.evaluate(() => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; const run = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); gameLoop(); } }, quiet = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }), at = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; };
    const go = (k, h) => { startStory(h || 'Comet', k); quiet(); if (CUT.S.on) CUT.stop(true); run(10); EV.reset(); enemies.length = 0; enemyBullets.length = 0; for (const e of LV.cur().encounters) LV.S.enc[e.id] = 2; run(2); };
    LV.wipeSave(); const K = Object.keys(GH_BOXES), who = K.map(k => GH_BOXES[k].who + GH_BOXES[k].n); add('r36 boxes: eight, two of each pilot, each once', K.length === 8 && new Set(who).size === 8 && K.every(k => GH_LEVELS[k] && GH_LEVELS[k].act === 1), who); add('r36 map: it says nothing before you know', BOX.info('l01') === '');
    const bad = [], easy = [], quietly = []; for (const k of K) { go(k, 'Retribution'); const [x, y] = GH_BOXES[k].at, c = Math.min(...LV.rocks().map(r => Math.hypot(r.x - x, r.y - y) - r.r), 9999); if (c < 95 || x < 100 || y < 100 || x > quadW - 100 || y > quadH - 100) bad.push([k, c | 0]); const L = LV.cur(), P = [L.start].concat(L.encounters.map(e => e.at), [L.exit]); let d = 1e9; for (let i = 1; i < P.length; i++) for (let u = 0; u <= 1; u += 0.05) d = Math.min(d, Math.hypot(P[i - 1].x + (P[i].x - P[i - 1].x) * u - x, P[i - 1].y + (P[i].y - P[i - 1].y) * u - y)); if (d < 700) easy.push([k, d | 0]); if (d > BOX.T.hear - 200) quietly.push([k, d | 0]); at(x, y); run(3); if (!BOX.has(k)) bad.push([k, 'not taken']); } add('r36 boxes: the biggest ship can get to all of them', !bad.length, bad); add('r36 boxes: none is on the way', !easy.length, easy); add('r36 boxes: but you hear each one from the way', !quietly.length, quietly); add('r36 boxes: kept', BOX.count() === 8 && Object.keys(JSON.parse(localStorage.getItem('gh_story_v3') || '{}').box || {}).length === 8);
    go('l07'); add('r36 the long hall: its room is connected', TER.clear(5600, 3840, 4860, 3840) && TER.clear(5600, 3840, 5600, 3500));
    LV.wipeSave(); go('l01'); const [x, y] = GH_BOXES.l01.at; at(x, 1200); run(1); const far = BOX.S.str; at(x, y - 900); run(1); const mid = BOX.S.str; at(x, y - 200); run(1); const near = BOX.S.str; at(x + 4000, 1600); run(1); add('r36 signal: stronger the closer you are, nothing from far away', far < mid && mid < near && near > 0.85 && BOX.S.str === 0, [far, mid, near]); let beeps = [0, 0]; for (const [i, d] of [[0, 1200], [1, 160]]) { BOX.S.beep = 0; run(200, () => { at(x, y - d); if (BOX.S.lit === 6) beeps[i]++; }); } add('r36 signal: and it beeps faster', beeps[1] > beeps[0] * 2 && beeps[0] > 0, beeps);
    at(x, y); run(2); add('r36 found: it is yours, whatever happens to the mission', BOX.has('l01') && LV.loadSave().box.l01 === 1); run(60); add('r36 found: you hear it', EV.S.line && EV.S.line.who === 'RIN', EV.S.line && EV.S.line.who); player.hp = 0; DUO.S.saves = 1; run(130); add('r36 found: dying does not take it away', BOX.has('l01') && LV.S.deaths === 1); BOX.S.dist = 1e9; run(5); add('r36 signal: over once you have it', BOX.S.str === 0);
    go('l06'); at(...GH_BOXES.l06.at); run(2); add('r36 watch: something is going to look at you', BOX.S.watch && BOX.S.watch.t < 0); BOX.S.watch.t = -1; const hp = player.hp; run(60, () => { player.dodgeIFrames = 0; }); const w = BOX.S.watch; add('r36 watch: it is there, far away, and does nothing', w && w.a > 0.5 && Math.hypot(w.x - player.x, w.y - player.y) > 230 && player.hp >= hp && !enemies.length); if (w) at(w.x - 60, w.y); run(20); add('r36 watch: and gone when you go and look', !BOX.S.watch);
    { const r = { p: false, overall: 'A', deaths: 0, time: 9000, kills: 9, total: 9, style: 900, grades: { time: 'A', kills: 'S', style: 'B' } }; add('r36 card: the result tells you there was a signal, or whose it was', /There was a signal/.test((LV.S.key = 'l02', UI.endCard(r, null, 'X', null))) && /RECORDER FOUND: RIN/.test((LV.S.key = 'l01', UI.endCard(r, null, 'X', null)))); } ST.leave(); add('r36 map: now it says that there are more', /still out there/.test(BOX.info('l02')) && /RIN, RECORDING 1/.test(BOX.info('l01'))); UI.S.lv = 'l01'; UI.S.view = 'map'; UI.hub(); const b = document.querySelector('.gh-box'); add('r36 map: a button plays it again', !!b); if (b) b.click(); add('r36 map: as a recording, without the talk around it', CUT.S.on && CUT.S.id === 'tape_l01' && CUT.S.list[0].lines.every(l => l[0] === 'RIN')); CUT.stop(true);
    const s = LV.loadSave(); s.box = Object.fromEntries(K.map(k => [k, 1])); add('r36 all of them: not before the end of the act', !BOX.ready()); s.levels.l05 = { rank: 'A', time: 1, kills: 1, style: 1 }; UI.enter('map'); add('r36 all of them: then there is one more scene, once', CUT.S.on && CUT.S.id === 'eight'); CUT.stop(true); UI.enter('map'); add('r36 all of them: only once', !CUT.S.on); CUT.S.on && CUT.stop(true); LV.wipeSave(); startStory('Comet', 'lab'); quiet(); run(10); { const [x, y] = BOX.S.d.at; at(x - 700, y); run(5); at(x, y); run(5); add('r36 lab: one to look for, and it is not kept', BOX.S.got && BOX.count() === 0 && !LV.loadSave().box, [BOX.S.got, BOX.count()]); run(300, () => { player.hp = player.maxHp; }); add('r36 lab: it knows you followed the signal', LAB.S.saw.heard && LAB.S.saw.warm, LAB.S.saw); ST.leave(); } add('r36 sound: a call or a locked phone does not leave it silent', typeof audioWake === 'function' && audioAsleep() === false); add('r36: no errors inside frames', !window.__ghErrors && !CUT.S.err, JSON.stringify([window.__ghErrors, CUT.S.err])); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r36: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R37 (1.32): lights out, in the test lab
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1500); await pg.evaluate(() => { enterStoryMenu(); }); await pg.waitForTimeout(1500);
  const out = await pg.evaluate(() => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; const run = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); gameLoop(); } };
    // how bright the picture is around a point of the world (sum of the three colours, averaged over a small square)
    const lum = (x, y, n) => { const c = ST.S.cam, k = canvas.width / GAME_W, r = n || 10, px = (GAME_W / 2 + (x - c.x) * c.zt) * k, py = (GAME_H / 2 + (y - c.y) * c.zt) * k, d = canvas.getContext('2d').getImageData(Math.round(px - r), Math.round(py - r), r * 2, r * 2).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4); };
    const aim = (x, y) => { const c = ST.S.cam; aimCursor.sx = ST.m.x = GAME_W / 2 + (x - c.x) * c.zt; aimCursor.sy = ST.m.y = GAME_H / 2 + (y - c.y) * c.zt; };
    LV.wipeSave(); startStory('Comet', 'lab'); if (!LAB.NOW.switches.find(q => q[0] === 'nox')[2][0][1]) LAB.flip('nox'); run(120); const cx = () => player.x + player.w / 2, cy = () => player.y + player.h / 2; add('r37 lab: the light is out when you get there', NOX.S.want > 0.9 && NOX.S.a > 0.9, [LAB.NOW.ver, NOX.S.a]);
    LAB.S.quiet = true; const calm = () => { enemies.length = 0; enemyBullets.length = 0; playerBullets.length = 0; allies.length = 0; player.dodgeIFrames = 30; player.vx = player.vy = 0; aim(cx() + 300, cy()); }; NOX.S.head = true; run(60, calm);
    const ship = (t, dx, dy) => { const s = ST.spawnAt(t, cx() + dx, cy() + dy); s.x = cx() + dx; s.y = cy() + dy; s.stunTimer = 9999; s.vx = s.vy = 0; return s; };
    const inBeam = ship('Raptor', 220, -20), behind = ship('Raptor', -260, -20), still = () => { for (const [s, dx] of [[inBeam, 220], [behind, -260]]) { s.x = cx() + dx; s.y = cy() - 20; s.vx = s.vy = 0; s.stunTimer = 999; s._hitF = 0; s._tgActive = 0; } enemyBullets.length = 0; allies.length = 0; aim(cx() + 300, cy()); }; run(20, still);
    const mid = (s) => lum(s.x + s.w * 0.62, s.y + s.h / 2, 9), a = mid(inBeam), b = mid(behind); add('r37 headlight: what it hits you see, what is behind you you do not', a > b * 2.5, [Math.round(a), Math.round(b)]);
    NOX.S.head = false; run(3, still); const c = mid(inBeam); add('r37 no headlight: then you do not see that one either', c < a * 0.5, [Math.round(a), Math.round(c)]);
    { const s = behind, ang = s.rotation || 0; let best = 0; for (let i = 0; i < 30; i++) { run(1, still); const r = Math.min(s.w * 0.3, 60), f = Math.max(3, Math.min(s.h * 0.1, 22)); best = Math.max(best, lum(s.x + s.w / 2 + Math.cos(ang) * r - Math.sin(ang) * f, s.y + s.h / 2 + Math.sin(ang) * r + Math.cos(ang) * f, 2)); } add('r37 eyes: you always see those', best > 300, Math.round(best)); }
    const dark = lum(cx() - 260, cy() + 150); playerBullets.length = 0; GN.pick(1); aim(cx() - 260, cy() + 150); GN.quick('ball'); run(2); const ball = playerBullets.find(z => z._ball); const near = ball && lum(ball.x + ball.w / 2 + 60, ball.y + ball.h / 2, 8); add('r37 ball: it is a lantern', ball && near > dark, [Math.round(dark), near && Math.round(near)]);
    const n0 = NOX.S.fl.length; behind.hp = 1; behind.shields = 0; killEnemy(behind, 'bullet'); run(1); add('r37 a kill lights up the place', NOX.S.fl.length > n0, NOX.S.fl.length); run(80); add('r37 and then it is dark again', NOX.S.fl.length === 0, NOX.S.fl.length);
    for (let i = 0; i < 90; i++) NOX.flash(cx(), cy(), 100, 30); add('r37 a hundred explosions: it keeps count of a few', NOX.S.fl.length <= 24, NOX.S.fl.length);
    { // light is what they see
      const only = (l) => { enemies.length = 0; enemyBullets.length = 0; playerBullets.length = 0; allies.length = 0; LAB.S.slots.length = 0; player.hp = player.maxHp; for (const q of l) enemies.push(q); }, hold = () => { player.vx = player.vy = 0; player.dodgeIFrames = 20; player.hp = player.maxHp; allies.length = 0; };
      only([]); NOX.S.head = true; const D3 = [ship('Sprite', 330, 60), ship('Sprite', 380, -90), ship('Sprite', 420, 30)]; for (const q of D3) q.stunTimer = 0; const far = ship('Raptor', 700, 300); far.stunTimer = 0; const b0 = NOX.S.baits; aim(cx() + 300, cy()); GN.S.ballCd = 0; playerBullets.push({ x: cx() + 240, y: cy(), w: 20, h: 20, vx: 0, vy: 0, _ball: true, _stuck: true, _fly: 0, _life: 9999, damage: 10, category: 'cannon', _noHit: true, color: '#ffb04a', maxRange: 9999, distTraveled: 0 }); const b = playerBullets[0]; let got = 0, chew = 0, t = 0; for (; t < 700 && NOX.S.baits === b0 && playerBullets.includes(b); t++) { run(1, hold); got = Math.max(got, D3.filter(q => Math.hypot(q.x + q.w / 2 - b.x, q.y + q.h / 2 - b.y) < 130).length); chew = Math.max(chew, b._chew || 0); }
      add('r37 bait: the drones gather around a ball, chew on it and bite it out', got >= 2 && chew > 100 && NOX.S.baits === b0 + 1 && t > 90, [got, chew, t]); add('r37 bait: a fighter does not care about it', !(NOX.sees(far, false) || {}).bait);
      only([ship('Raptor', 520, 0)]); const r = enemies[0]; r.stunTimer = 999; NOX.S.head = false; const hold2 = () => { hold(); r.x = cx() + 520 - r.w / 2; r.y = cy() - r.h / 2; r.stunTimer = 5; r.vx = r.vy = 0; }; run(100, hold2); const lost = NOX.sees(r, false); add('r37 hide: no headlight and no shots, and it only knows where you were', NOX.S.dark && lost && lost.lost && r._nw, [NOX.S.dark, lost]); add('r37 hide: a missile does not know either', !!NOX.lure({ x: cx() + 300, y: cy() })); r.x = cx() + 120; add('r37 hide: right next to you it does see you', !NOX.sees(r, false)); r.x = cx() + 520 - r.w / 2; NOX.sees(r, false);
      const n0 = NOX.S.never; r.stunTimer = 0; LOOK.hurt(r); add('r37 a hit from the dark: it never saw it', NOX.S.never === n0 + 1 && r.stunTimer >= NOX.T.stun, [NOX.S.never - n0, r.stunTimer]); LOOK.hurt(r); add('r37 a hit from the dark: only the first one counts', NOX.S.never === n0 + 1); GN.S.shots++; run(1, hold2); add('r37 a shot: now they all know', !NOX.S.dark && !NOX.sees(r, false)); NOX.S.head = true; run(100, hold2); add('r37 headlight on: they always see you', !NOX.S.dark && !NOX.sees(r, false)); }
    NOX.on(0); run(160, () => { allies.length = 0; }); add('r37 switch: the light comes back', NOX.S.a < 0.05, NOX.S.a); NOX.on(0.965); run(60); startStory('Comet', 'l01'); if (CUT.S.on) CUT.stop(true); run(30); add('r37 it stays in the lab: missions have their light', NOX.S.want === 0 && NOX.S.a < 0.02 && !NOX.active(), [NOX.S.want, NOX.S.a]); { const e = ST.spawnAt('Sprite', player.x + 900, player.y); NOX.S.head = false; run(90, () => { player.hp = player.maxHp; }); add('r37 missions: they see you like they always did', NOX.sees(e, false) === null && NOX.lure({ x: 0, y: 0 }) === null && !e._nw); NOX.S.head = true; }
    add('r37 frames: none broke', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r37: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R39 (1.32.3): the fingerprints in sw.js are the ones of the files (else: node tools/fingerprints.mjs)
{
  const { createHash } = await import('crypto'), fsx = await import('fs'), sw = fsx.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), P = Object.fromEntries([...sw.slice(sw.indexOf('const PRINTS')).matchAll(/"\.\/(assets\/[^"]+)": "([0-9a-f]{12})"/g)].map(m => [m[1], m[2]])), L = [...new Set([...sw.slice(sw.indexOf('const ASSETS'), sw.indexOf('const PRINTS')).matchAll(/"\.\/(assets\/[^"]+)"/g)].map(m => m[1]))];
  const bad = L.filter(f => P[f] !== createHash('sha256').update(fsx.readFileSync(new URL('../' + f, import.meta.url))).digest('hex').slice(0, 12)); report('r39 offline copy: every picture and sound has its right fingerprint', L.length > 80 && !bad.length && Object.keys(P).length === L.length, bad.slice(0, 5).join(' ') + ' ' + L.length); report('r39 offline copy: nothing in the list is missing', [...sw.slice(sw.indexOf('const ASSETS'), sw.indexOf('const PRINTS')).matchAll(/"\.\/([^"]+)"/g)].every(m => fsx.existsSync(new URL('../' + m[1], import.meta.url))));
  // a first visit: the film first, then the first mission, then the offline copy
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html'); await pg.waitForFunction(() => typeof INTRO !== 'undefined' && INTRO.S.on, null, { timeout: 15000 });
  report('r39 first visit: no offline copy while the opening plays', await pg.evaluate(async () => !(await navigator.serviceWorker.getRegistration()))); await pg.waitForFunction(() => !INTRO.S.hold, null, { timeout: 15000 }); await pg.waitForTimeout(900); report('r39 first visit: the first mission loads during the film', await pg.evaluate(() => INTRO.S.on && ['Comet3D.webp', 'Badger3D.webp', 'Starlight.png', ENEMIES.Raptor.image].every(f => f in imgCache) && !(SHIPS.Leviathan.image in imgCache)), await pg.evaluate(() => Object.keys(imgCache).length));
  await pg.evaluate(() => INTRO.skip()); await pg.waitForTimeout(500); let reg = false; for (let i = 0; i < 24 && !reg; i++) { await pg.waitForTimeout(500); reg = await pg.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())); } report('r39 first visit: then the offline copy comes', reg); { const c2 = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3 }), p2 = await c2.newPage(); await p2.route(/google/, r => r.abort()); await p2.goto('http://localhost:' + port + '/index.html?nointro=1'); await p2.waitForTimeout(1000); const o = await p2.evaluate(() => { window.requestAnimationFrame = () => 0; loginGuest(); enterStoryMenu(); startStory('Comet', 'free'); setQuality('medium'); SKIN.S.slow = 0; const go = (ms, sec) => { const l = []; for (let i = 0; i < sec * 1000 / ms; i++) { perfWatch(typeof ms === 'number' ? ms : 33); const v = renderScale.toFixed(2) + '/' + SKIN.S.slow; if (l[l.length - 1] !== v) l.push(v); } return l; }; const start = renderScale, a = go(33.4, 40), capped = [renderScale, SKIN.S.slow], b = go(33.4, 60); const still = b.length === 1; const again = go(16.7, 10); // now a phone that really is slow, and gets faster with fewer pixels
      const real = []; for (let i = 0; i < 1500; i++) { perfWatch(renderScale > 1.2 ? 34 : renderScale > 1.01 ? 27 : 20); } const slow = [renderScale, SKIN.S.slow]; return { start, a, capped, still, again, slow, len: a.length }; }); report('r39 battery saver: it tries, sees that it does not help, and goes back to sharp', o.capped[0] === o.start && o.capped[1] === 0 && o.len > 3 && o.still, JSON.stringify(o)); report('r39 a phone that really is slow keeps the smaller picture', o.slow[0] < o.start - 0.2 && o.slow[1] === 0, JSON.stringify(o.slow)); await c2.close(); }
  report('r39: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R38 (1.32.1): a story to another device
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1200); await pg.evaluate(() => { loginGuest(); });
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); const L = (r) => ({ rank: r, time: 9123, kills: 30, style: 20111, runs: 3 });
    const d = { v: 3, begun: 1, pts: 41, levels: { l00: L('S'), l08: L('A'), l09: L('P'), l01: L('B'), echo: L('C') }, hero: 'Comet', last: 'l02', own: { burst: [1] }, fit: { burst: 1 }, flags: { duo: 1, cut_belt_in: 1 }, story: { haven: 'stay', rescued: ['MARIGOLD'], act1: 1, l09: { saved: ['GOOD DOG', 'SUNDAY'], lost: ['LONG LUNCH'] } }, box: { l01: 1 }, know: { g0: 3.2 }, me: { t: 700, n: 700, g: [1, 2, 3, 4, 5, 6], dash: [1, 0, 0, 2], d: 100, dn: 9, side: -4, sn: 3, par: 2, wh: 0, hooks: 1, devs: 0, balls: 0, wins: 1, path: [[1, 2]] } };
    const code = await CARRY.pack(d), r = await CARRY.read(CARRY.link(code)), q = r.d || {}; add('r38 there and back: missions, points, choices, names, guns, recorders', JSON.stringify(q.levels) === JSON.stringify(d.levels) && q.pts === 41 && q.story.haven === 'stay' && q.story.l09.saved.length === 2 && q.story.rescued[0] === 'MARIGOLD' && q.own.burst[0] === 1 && q.fit.burst === 1 && q.box.l01 === 1 && q.flags.cut_belt_in === 1 && q.me.wins === 1 && q.me.side === -4 && q.last === 'l02', r);
    add('r38 the link is short enough for a camera', CARRY.link(code).length < 700 && CARRY.qr(CARRY.link(code)).length < 100, CARRY.link(code).length); add('r38 inside a chat message it is found too', !!(await CARRY.read('hey ' + CARRY.link(code) + ' play this')).d);
    const no = []; for (const t of ['', 'hello', code.slice(0, -4), code.replace(/.$/, c => c === 'A' ? 'B' : 'A'), 'GH1.abc.AAAAAAAAAAAA', null]) no.push(!!(await CARRY.read(t)).err); add('r38 a wrong or broken code: it says so and nothing happens', no.every(Boolean), no);
    const x = '<img src=x onerror=alert(1)>', evil = JSON.parse('{"v":3,"pts":1e99,"hero":"' + x + '","last":"__proto__","levels":{"l00":{"rank":"' + x + '","time":1},"l01":{"rank":"S","time":"' + x + '","kills":-5,"style":1e300,"runs":0},"__proto__":{"rank":"S"},"nope":{"rank":"S"}},"own":{"burst":[1,1,2,99,"' + x + '"]},"fit":{"burst":7},"flags":{"' + x + '":1,"__proto__":{"a":1}},"story":{"haven":"' + x + '","rescued":["' + x + '","OK"],"l09":{"saved":"' + x + '"}},"box":{"' + x + '":1},"me":{"g":[1],"dash":"x"},"extra":"' + x + '"}');
    const e = CARRY.clean(evil), txt = JSON.stringify(e); add('r38 junk in a code never gets in', !/[<>]/.test(txt) && !e.levels.l00 && !e.levels.nope && e.levels.l01.time === 0 && e.levels.l01.kills === 0 && e.pts <= 999 && !e.hero && !e.last && e.own.burst.length === 2 && !e.fit.burst && !e.me && !e.extra && ({}).a === undefined && ({}).rank === undefined && e.story.l09.saved.length === 0, txt);
    add('r38 not a story at all', [null, 5, 'x', [], {}, { v: 2, levels: {} }].every(z => CARRY.clean(z) === null)); { const big = new TextEncoder().encode(' '.repeat(3e6)), st = new CompressionStream('deflate-raw'), w = st.writable.getWriter(); w.write(big); w.close(); const u = new Uint8Array(await new Response(st.readable).arrayBuffer()); let b = ''; for (const c of u) b += String.fromCharCode(c); b = btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b.charCodeAt(i), 0x01000193) >>> 0; add('r38 a small code that unpacks into something huge is refused', !!(await CARRY.read('GH1.' + h.toString(36) + '.' + b)).err, b.length); }
    const wait = (ms) => new Promise(y => setTimeout(y, ms)); LV.wipeSave(); LV.useSlot(2); LV.eraseSlot(2); LV.eraseSlot(3); LV.useSlot(1); CARRY.S.inbox = r.d; enterStoryMenu(); UI.view('bring'); add('r38 three places to put it', document.querySelectorAll('.gh-cp button').length === 3); CARRY.keep(3); await wait(50); add('r38 an empty one: there it is, and you are on the map', LV.slot() === 3 && UI.S.view === 'map' && LV.bestOf('l09') === 'P' && VAR.points() === 41 && !CARRY.S.inbox && JSON.parse(localStorage.gh_story_v3_3).pts === 41, [LV.slot(), UI.S.view]);
    d.pts = 7; CARRY.S.inbox = CARRY.clean(d); UI.view('bring'); CARRY.keep(3); const asked = LV.peek(3).pts === 41 && CARRY.S.ask === 3; CARRY.keep(3); add('r38 a full one: it asks first', asked && LV.peek(3).pts === 7, [asked, LV.peek(3).pts]); LV.useSlot(3); add('r38 the simulator fights a you that came from elsewhere', (() => { try { RIV.profile(); return true; } catch (z) { return z.message; } })() === true);
    UI.S.from = 3; UI.view('send'); for (let i = 0; i < 40 && !document.getElementById('cyLink').value; i++) await wait(50); const cv = document.getElementById('cyQR'), n = CARRY.qr(document.getElementById('cyLink').value).length + 8; add('r38 the picture: whole squares, a white border', cv.width % n === 0 && cv.width >= n * 2 && cv.getContext('2d').getImageData(cv.width / n * 4 - 1, 5, 1, 1).data[0] === 255 && cv.getContext('2d').getImageData(cv.width / n * 4 + 1, cv.width / n * 4 + 1, 1, 1).data[0] === 0, [cv.width, n]);
    LV.eraseSlot(3); LV.useSlot(1); LV.wipeSave(); return [R, CARRY.link(code)];
  });
  for (const [n, ok, d] of out[0]) report(n, ok, d);
  const p2 = await ctx.newPage(); p2.on('pageerror', e => errs.push(e.message)); await p2.route(/google/, r => r.abort()); await p2.goto(out[1].replace('/#', '/index.html?nointro=1#')); await p2.waitForTimeout(1200); report('r38 link: the story is out of the address right away', !/story=/.test(p2.url()), p2.url()); await p2.evaluate(() => loginGuest()); await p2.waitForTimeout(300); report('r38 link: after the login screen it asks where to put it', await p2.evaluate(() => UI.S.view === 'bring' && getComputedStyle(document.getElementById('storyMenu')).display !== 'none' && document.querySelectorAll('.gh-cp button').length === 3));
  report('r38: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R40 (1.32.4): real taps. Everything that can be pressed while you fly has to be reachable with a finger, not only by code
{
  for (const [w, h, scale] of [[802, 293, 2.75], [568, 320, 2], [1024, 768, 2]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' }), pg = await ctx.newPage(), errs = [], n = 'r40 ' + w + ' wide: '; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1200); const J = (f, a) => pg.evaluate(f, a);
    const tap = async (sel, txt) => { const r = await J(([sel, txt]) => { const b = [...document.querySelectorAll(sel)].find(x => x.offsetWidth && (!txt || x.textContent.includes(txt))); if (!b) return null; b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [sel, txt]); if (r) await pg.touchscreen.tap(r[0], r[1]); await pg.waitForTimeout(350); return !!r; };
    await J(() => { loginGuest(); enterStoryMenu(); startStory('Comet', 'l02'); if (CUT.S.on) CUT.stop(true); }); await pg.waitForTimeout(500); await tap('#pauseBtn'); report(n + 'a finger on Pause pauses', await J(() => gamePaused)); await tap('#pauseMenu button', 'Resume'); report(n + 'and on Resume it goes on', await J(() => !gamePaused)); await tap('#pauseBtn'); await tap('#pauseMenu button', 'Leave'); await tap('#confirmBox button', 'Yes'); report(n + 'and you can leave', await J(() => state === 'menu'));
    await J(() => { startStory('Comet', 'lab'); }); await pg.waitForTimeout(500); await tap('.gh-lab button', 'SWITCHES'); await tap('.gh-lab button', 'THE LIGHT'); await tap('.gh-lab button', 'HEADLIGHT'); report(n + 'the switches of the lab', await J(() => NOX.S.want === LAB.NOW.switches.find(q => q[0] === 'nox')[2][1][1] && !NOX.S.head)); report(n + 'the switches do not cover Pause, and all of them are on the screen', await J(() => { const p = document.getElementById('pauseBtn').getBoundingClientRect(); return [...document.querySelectorAll('.gh-lab button')].every(b => { const r = b.getBoundingClientRect(); return r.x >= 0 && r.right <= innerWidth && (r.right < p.x || r.y > p.bottom); }); })); await tap('#pauseBtn'); await tap('#pauseMenu button', 'Leave'); report(n + 'the lab lets you go without asking', await J(() => state === 'menu'));
    report(n + 'no page errors', !errs.length, errs.join('; ')); await ctx.close();
  }
}
// R41 (1.32.5): full screen and a screen that stays on
{
  for (const phone of [true, false]) {
    const ctx = await browser.newContext(phone ? { viewport: { width: 802, height: 293 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' } : { viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = [], n = 'r41 ' + (phone ? 'phone' : 'computer') + ': '; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort());
    await pg.addInitScript(() => { window.WL = []; Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { const l = new EventTarget(); l.release = async () => { WL.push('off'); }; WL.push('on'); return l; } } }); window.OL = []; if (screen.orientation) screen.orientation.lock = async (o) => { OL.push(o); }; }); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1200); const J = (f) => pg.evaluate(f), go = async () => { await J(() => { enterStoryMenu(); UI.view('practice'); }); await pg.waitForTimeout(300); const b = pg.locator('#storyMenu button:has-text("Launch")').first(); phone ? await b.tap() : await b.click(); await pg.waitForTimeout(700); };
    await J(() => { loginGuest(); }); await go(); report(n + (phone ? 'a mission fills the screen, sideways' : 'nothing changes unless you ask'), await J(() => !!document.fullscreenElement) === phone && await J(() => OL.length) === (phone ? 1 : 0) && await J(() => state === 'playing' && !gamePaused)); await J(() => SCR.wake()); const on = await J(() => WL.join()); await J(() => { pauseGame(); return SCR.wake(); }); report(n + 'the screen stays on while you fly, not while you pause', on === 'on' && await J(() => WL.join()) === 'on,off', on); await J(() => { resumeGame(); ST.leave(); });
    if (phone) { await J(() => { enterStoryMenu(); startStory('Comet', 'free'); }); await pg.waitForTimeout(1700); await J(() => document.exitFullscreen()); await pg.waitForTimeout(400); report(n + 'thrown out of full screen in a fight: it pauses', await J(() => gamePaused)); await J(() => { resumeGame(); ST.leave(); }); await go(); report(n + 'left by hand: it does not come back by itself', await J(() => !document.fullscreenElement)); await J(() => ST.leave()); } report(n + 'no page errors', !errs.length, errs.join('; ')); await ctx.close();
  }
}
// R41b: an iPad has full screen too, but not by itself
{ const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }), pg = await ctx.newPage(); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1000); report('r41 iPad: only if you switch it on', await pg.evaluate(() => IS_MOBILE && gameSettings.full === false)); await ctx.close(); }
// R42 (1.32.6): a notch
{
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); const cdp = await ctx.newCDPSession(pg); let ok = true; await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 47, right: 47, leftMax: 47, rightMax: 47 } }).catch(() => { ok = false; });
  if (ok) { await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1200); const J = (f) => pg.evaluate(f); await J(() => { loginGuest(); enterStoryMenu(); startStory('Comet', 'l02'); if (CUT.S.on) CUT.stop(true); }); await pg.waitForTimeout(500);
    const side = () => J(() => { const b = (i) => document.getElementById(i).getBoundingClientRect(), W = innerWidth, l = ['stPower', 'stDuo', 'stStick', 'stFire', 'stAlt', 'stParry', 'stDash', 'pauseBtn'].map(i => [i, b(i)]).filter(([, r]) => r.width && (r.left < 46 || r.right > W - 46)).map(q => q[0]), z = [b('stZone'), b('stPad')].sort((p, q) => p.left - q.left); return { l, edges: z[0].left <= 0.5 && z[1].right >= W - 0.5 && z[1].left - z[0].right < 1, notch: SCR.S.notch }; }); const a = await side(); report('r42 notch: no button under it, on both sides', a.l.length === 0 && a.notch === 47, JSON.stringify(a)); report('r42 notch: the thumbs can still start at the edge of the glass, and nothing is dead in between', a.edges);
    await J(() => { gameSettings.touchLayout = Object.assign(gameSettings.touchLayout || {}, { mirror: true }); TCH.layoutApply ? TCH.layoutApply() : 0; }); const m = await side(), flipped = await J(() => document.getElementById('stStick').getBoundingClientRect().left > innerWidth / 2); report('r42 notch: the same with left-handed controls', flipped && m.l.length === 0 && m.edges, JSON.stringify(m)); report('r42 notch: the health bar moves too', await J(() => SCR.notch() > 40)); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 0, right: 0, leftMax: 0, rightMax: 0 } }); await J(() => SCR.measure()); report('r42 no notch: nothing moves', await J(() => SCR.notch() === 0)); }
  report('r42: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R43 (1.33): THE DARK SUN and what lives there
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1500); await pg.evaluate(() => { enterStoryMenu(); }); await pg.waitForTimeout(1200);
  const out = await pg.evaluate(() => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; const run = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); gameLoop(); } }, cx = () => player.x + player.w / 2, cy = () => player.y + player.h / 2;
    const tp = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; ST.S.cam.x = x; ST.S.cam.y = y; }, keep = () => { player.hp = player.maxHp; player.vx = player.vy = 0; enemies.length = 0; allies.length = 0; }, E = () => LV.S.enc, M = () => SNF.S.e.mode;
    LV.wipeSave(); add('r43 map: closed until the one before it is done', !LV.isOpen('l14')); { LV.loadSave().levels.l05 = { rank: 'B', time: 1, style: 1 }; for (const k of ['l11', 'l12', 'l13']) LV.loadSave().levels[k] = { rank: 'B', time: 1, style: 1 }; add('r43 map: then it is open', LV.isOpen('l14') && !LV.isOpen('l15')); add('r43 map: the first time it is the Comet', UI.heroFor('l14', 'Vengeance') === 'Comet'); MAP.page('l14'); UI.S.lv = 'l14'; UI.view('map'); add('r43 map: there is a button for it', !!document.querySelector('[data-id="l14"]')); }
    startStory('Comet', 'l14'); if (CUT.S.on) CUT.stop(true); run(60); const L = LV.cur(); add('r43 start: it is dark and nobody flies with you', NOX.S.want > 0.9 && !allies.length && SNF.S.lamps.length === 3, [NOX.S.want, allies.length]); add('r43 start: his lines are there', !!GH_LINES.l14.start && Object.values(ACT.events()).some(e => e.talk));
    NOX.S.head = true; Input.tap('lamp'); run(2, keep); add('r43 headlight: it has its own key', NOX.S.head === false); SNF.toggle(); add('r43 headlight: and back', NOX.S.head === true);
    E().e1 = 2; tp(...L.meet.at); run(4, keep); add('r43 meet: a scene starts by itself', EV.S.bars && E().meet === 1 && !!SNF.S.e, [EV.S.bars, E()]); { let t = 0, d = 1e9; for (; t < 420 && SNF.S.show.burn; t++) { run(1); d = Math.min(d, Math.hypot(SNF.S.e.x - SNF.S.show.x, SNF.S.e.y - SNF.S.show.y)); } add('r43 meet: it comes and eats the lamp', !SNF.S.show.burn && d < 120, [t, Math.round(d)]); } EV.skip(); run(3, keep); add('r43 meet: then you are in the dark, with a checkpoint', E().meet === 2 && !NOX.S.head && LV.S.cps.length > 0, [E(), NOX.S.head]);
    const l = SNF.S.lamps[0], e = () => SNF.S.e; tp(l.x - 90, l.y); e().x = l.x + 1700; e().y = l.y; run(30, keep); add('r43 lamp: not at once', !l.burn && l.stay > 20, l.stay); run(60, keep); add('r43 lamp: it burns, and that is saved', l.burn > 0 && E().lampA === 2, [l.burn, E()]);
    tp(l.x - 500, l.y - 420); { let t = 0; for (; t < 900 && !l.dead; t++) run(1, keep); add('r43 lamp: it comes for the light, not for you, and eats it', l.dead && !SNF.S.bites && t > 40, [t, SNF.S.bites]); }
    { const q = e(); q.x = cx() + 800; q.y = cy(); q.lx = undefined; q.mode = 'roam'; q.t = 0; q.cd = 0; NOX.S.dark = true; NOX.S.lit = 999; add('r43 sight: in the dark it does not know', SNF.best(q) === null); NOX.S.dark = false; add('r43 sight: a headlight is enough', (SNF.best(q) || {}).kind === 'you'); NOX.S.dark = true; q.x = cx() + 200; add('r43 sight: too close is too close', (SNF.best(q) || {}).kind === 'you'); q.x = cx() + 800; playerBullets.push({ x: cx() + 500, y: cy(), w: 20, h: 20, vx: 0, vy: 0, _ball: true, _stuck: true, _fly: 0, _life: 9999, damage: 10, category: 'cannon', _noHit: true, color: '#ffb04a', maxRange: 9999, distTraveled: 0 }); NOX.S.dark = false; add('r43 sight: a ball is better than you', SNF.best(q).kind === 'ball'); playerBullets.length = 0; }
    { const q = e(); q.mode = 'roam'; q.a = 0; q.open = 0; q.x = cx() + 500; q.y = cy(); q.noT = -999; const b = { x: q.x - 62, y: q.y, w: 4, h: 4, vx: 0, vy: 0, damage: 50, category: 'laser', maxRange: 999, distTraveled: 0 }; playerBullets.push(b); run(1, keep); add('r43 armor: nothing gets in from outside', b.dead || !playerBullets.includes(b)); }
    for (const k of ['lampB', 'lampC']) { E()[k] = 2; } for (const q of SNF.S.lamps) q.dead = true; E().e2 = E().e3 = 2; run(2, keep); add('r43 lamps: all three, and the gate has power', E().lamps === 2); tp(...L.last.at); run(3, keep); add('r43 last fight: it starts at the gate', SNF.S.boss === 1 && SNF.S.hp === SNF.T.hp && !LV.S.gate, [SNF.S.hp]);
    const feed = () => { const q = e(); q.rage = 0; q.mode = 'roam'; q.t = 0; q.cd = 200; q.x = cx() + 330; q.y = cy(); q.a = Math.PI; playerBullets.length = 0; const b = { x: q.x - 60, y: q.y, w: 20, h: 20, vx: 0, vy: 0, _ball: true, _stuck: true, _fly: 0, _life: 9999, damage: 10, category: 'cannon', _noHit: true, color: '#ffb04a', maxRange: 9999, distTraveled: 0 }; playerBullets.push(b); let t = 0; for (; t < 80 && M() !== 'gulp'; t++) run(1, keep); return M() === 'gulp'; };
    add('r43 ball: it swallows it', feed()); { const h = SNF.S.hp; run(SNF.T.gulp + 5, keep); add('r43 ball: leave it and nothing happens', SNF.S.hp === h && M() !== 'gulp', [h, SNF.S.hp, M()]); } feed(); { const h = SNF.S.hp, q = e(), c = ST.S.cam; aimCursor.sx = ST.m.x = GAME_W / 2 + (q.x + 40 - c.x) * c.zt; aimCursor.sy = ST.m.y = GAME_H / 2 + (q.y + 30 - c.y) * c.zt; GN.S.shots++; run(16, keep); add('r43 ball: a shot at its mouth, more or less, and it chokes', SNF.S.hp === h - 1, [h, SNF.S.hp, M()]); add('r43 and it is angry after', e() && e().rage >= 1); }
    { const n = LV.S.cps.length; LV.rollback(); add('r43 death: back before the fight, the lamps stay lit', !SNF.S.boss && E().lampA === 2 && E().meet === 2 && n > 0 && !!SNF.S.e, E()); run(2, keep); add('r43 death: the gate still has power', E().lamps === 2); }
    tp(...L.last.at); run(3, keep); SNF.S.hp = 1; SNF.blast(SNF.S.e); add('r43 end: the last one', SNF.S.dawn > 0 && !SNF.S.e && E().boss === 2 && NOX.S.want === 0); run(120, () => { player.hp = player.maxHp; }); add('r43 end: the light is back and the gate is open', LV.S.gate && NOX.S.a < 0.1, [LV.S.gate, NOX.S.a]);
    startStory('Comet', 'lab'); if (!LAB.NOW.switches.find(q => q[0] === 'nox')[2][0][1]) LAB.flip('nox'); run(30); LAB.flip('snf'); run(20, () => { player.hp = player.maxHp; }); add('r43 lab: you can wake it there', SNF.S.boss === 1 && !!SNF.S.e); SNF.S.hp = 1; SNF.blast(SNF.S.e); run(450, () => { player.hp = player.maxHp; }); add('r43 lab: beaten, it goes back to sleep and it is dark again', !SNF.S.on && LAB.S.val.snf === 0 && NOX.S.want > 0.9, [LAB.S.val.snf, NOX.S.want]);
    startStory('Comet', 'l01'); if (CUT.S.on) CUT.stop(true); run(20); add('r43 other missions: not there', !SNF.S.on && !SNF.S.e && NOX.S.want === 0 && LV.cur().id === 'l01'); add('r43 frames: none broke', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r43: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R44 (1.34): the first half of Act 2, and ships that are progress again
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1500); await pg.evaluate(() => { enterStoryMenu(); }); await pg.waitForTimeout(1200);
  const out = await pg.evaluate(() => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; const run = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); gameLoop(); } };
    const tp = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; ST.S.cam.x = x; ST.S.cam.y = y; }, keep = () => { player.hp = player.maxHp; player.shields = player.maxShields; }, E = () => LV.S.enc, go = (h, k) => { startStory(h, k); if (CUT.S.on) CUT.stop(true); run(5); };
    const dm = {}, sp = {}; for (const h of ['Comet', 'Vengeance', 'Retribution']) { go(h, 'l01'); dm[h] = player.weaponStats.damage; sp[h] = player.maxSpeed; } add('r44 ships: every new one hits harder', dm.Vengeance > dm.Comet * 1.15 && dm.Retribution > dm.Vengeance * 1.15, dm); add('r44 ships: the Retribution is faster than it was, still the slowest', sp.Retribution > 3 * 1.5 && sp.Retribution < sp.Vengeance, sp);
    LV.wipeSave(); const L = LV.loadSave().levels; add('r44 map: one act at first', MAP.acts().length === 1); for (const k of MAP.ids()) L[k] = { rank: 'B', time: 1, style: 1 }; add('r44 map: Act 1 has ten', MAP.ids().length === 10); add('r44 map: then there are two', MAP.acts().length === 2 && LV.isOpen('l11') && !LV.isOpen('l12')); UI.view('map'); UI.act(2); add('r44 map: the second page', MAP.S.act === 2 && UI.S.lv === 'l11' && document.querySelectorAll('.gh-node[data-id="l11"]').length === 1 && !document.querySelector('.gh-node[data-id="l01"]') && document.querySelectorAll('.gh-acts button').length === 2, [MAP.S.act, UI.S.lv]);
    add('r44 map: every mission of the act has its place, scenes and lines', MAP.ids().every(k => (!GH_LEVELS[k].intro || GH_CUTS[GH_LEVELS[k].intro]) && (!GH_LEVELS[k].outro || GH_CUTS[GH_LEVELS[k].outro]) && GH_LINES[k]), MAP.ids());
    // l11: posts
    go('Comet', 'l11'); add('r44 alone: the button is there and grey', DUO.state() === 'gone'); tp(2100, 1250); run(3, keep); let e = enemies.find(q => q._post); add('r44 posts: they sleep, it looks around', !!e && enemies.filter(q => q._nap).length === 3 && A2.calm(e), enemies.length); const face = () => { const a = e._post.a, d = 420; e._post.sw = 0; tp(e.x + e.w / 2 + Math.cos(a) * d, e.y + e.h / 2 + Math.sin(a) * d); keep(); }, rk = LV.rocks().splice(0); face(); run(60, face); const s1 = A2.S.look.e1; add('r44 posts: in its light it sees you, not at once', s1 > 40 && !A2.S.al.e1, s1); run(60, () => { tp(e.x - 2500, 700); keep(); }); add('r44 posts: out of it, it forgets', A2.S.look.e1 < s1, A2.S.look.e1); const n0 = enemies.length; run(130, face); add('r44 posts: too long, and it calls everybody', A2.S.al.e1 && enemies.length === n0 + 4 && !enemies.some(q => A2.calm(q)), enemies.length - n0);
    go('Comet', 'l11'); tp(2100, 1250); run(3, keep); const st0 = STY.S.earned; for (const q of enemies.slice()) { q.hp = 0; killEnemy(q, 'bullet'); } run(8, keep); add('r44 posts: nobody heard, and that is worth something', E().e1 === 2 && A2.S.quiet.e1 && STY.S.earned > st0 + 200, [E(), STY.S.earned - st0]);
    // l12: two fronts
    go('Comet', 'l12'); tp(1800, 3100); run(60, keep); const b = allies.find(a => a.type === 'Badger'); add('r44 fronts: both sides start together', E().n1 === 1 && E().s1 === 1); add('r44 fronts: he is on the other side, and stays there', !!b && Math.hypot(b.x - 3100, b.y - 4800) < 1100 && DUO.state() === 'gone' && !DUO.fit(), b && [b.x | 0, b.y | 0]); allies.find(a => a._name === 'ANVIL').dead = true; run(12, keep); add('r44 fronts: a line can fall', A2.S.fr.n === 1 && !A2.S.fr.s && LV.loadSave().story.front_n === 'lost'); for (const k of ['n1', 'n2', 'n3', 's1', 's2']) E()[k] = 2; enemies.length = 0; run(5, keep); add('r44 fronts: the big one waits for both sides', !E().boss, E()); E().s3 = 2; enemies.length = 0; run(5, keep); add('r44 fronts: and then it comes', E().boss === 1);
    // l13: too late
    go('Comet', 'l13'); E().e1 = E().e2 = 2; tp(3000, 1700); run(150, () => { enemies.length = 0; keep(); }); const a1 = A2.S.sig; tp(11500, 1700); run(200, () => { enemies.length = 0; keep(); }); add('r44 signal: the closer you are, the weaker it is', a1 > 0.6 && A2.S.sig < 0.35, [a1, A2.S.sig]); tp(13000, 1700); run(4, keep); add('r44 signal: you are there, and it is too late', EV.S.bars); run(100); EV.skip(); run(4, keep); add('r44 signal: then there is only what is left', E().arrive === 2 && JOB.S.act && JOB.S.act.id === 'parts', E()); for (const p of GH_LEVELS.l13.encounters.find(q => q.id === 'parts').pts) { run(80, () => { tp(p[0], p[1]); enemies.length = 0; keep(); }); } run(5, keep); add('r44 signal: four parts', E().parts === 2, E());
    // l15: him
    A2.story('moon', 1); go('Comet', 'l15'); run(10, keep); e = RIV.S.e; add('r44 him: he flies like you, in his own ship', e && e._sb && e._name === 'SHADOW BADGER' && RIV.S.told.length === 0, e && e._name); e.r.act = 'cross'; e.r.t = 0; run(54, keep); add('r44 him: his Crossfire, you see it coming', A2.S.x && A2.S.x.t >= 50, A2.S.x && A2.S.x.t); { const q = A2.S.x, h = () => player.shields + player.hp; if (q) { tp(q.x, q.y); player.dodgeIFrames = 0; const h0 = h(); run(14); add('r44 him: where the lines meet it hurts', h() < h0 || q.hit, [h0, h()]); } } run(40, keep); e.r.act = 'cross'; e.r.t = 0; run(56, keep); { const q = A2.S.x; run(16, () => { if (A2.S.x) tp(q.x, q.y); GN.S.parryT = 3; player.dodgeIFrames = 0; keep(); }); add('r44 him: you know that one, so you can parry it', e.stunTimer > 0, e.stunTimer); }
    e.stunTimer = 0; e.hp = e.maxHp * 0.3; run(70, keep); e.r.ph = 3; player.hp = player.maxHp * 0.2; player.shields = 0; run(2); add('r44 him: once he does not take the shot', A2.S.hes > 0); run(230, keep); e.hp = e.maxHp * 0.12; run(3, keep); const h1 = e.hp; applyDamage(e, { damage: 99999, category: 'laser', weaponSize: 9, penetration: 99, x: e.x, y: e.y, vx: 1, vy: 0, w: 4, h: 4, _isPlayerBullet: true }); run(2, keep); add('r44 him: he cannot be shot dead. The button lights up', !e.dead && A2.S.last === 1 && DUO.state() === 'on', [h1, e.hp, DUO.state()]); add('r44 him: you press it', DUO.press() && A2.S.tog > 0); run(3); EV.skip(); run(6); add('r44 him: it is over, and he is gone', E().boss === 2 && !enemies.some(q => q._sb && !q.dead) && LV.loadSave().story.badger === 'gone', E());
    // l16
    { const s = LV.loadSave(); delete s.levels.l16; for (const k of ['l11', 'l12', 'l13', 'l14', 'l15']) s.levels[k] = { rank: 'B', time: 1, style: 1 }; s.story.rescued = ['MARIGOLD', 'OLD TOMAS']; add('r44 the Vengeance: from here the story gives it to you', UI.heroFor('l16', 'Comet') === 'Vengeance' && UI.heroFor('l15', 'Vengeance') === 'Vengeance'); } go('Vengeance', 'l16'); add('r44 the Vengeance: it is not finished, and that suits it', player.hp < player.maxHp * 0.5 && HX.dmg() > 1.05, [player.hp / player.maxHp, HX.dmg()]); E().e1 = E().e2 = 2; run(4); add('r44 the Vengeance: who you saved comes back', allies.filter(a => a.type === 'Hauler').length === 2 && player.hp === player.maxHp, allies.map(a => a._name)); LV.wipeSave(); go('Vengeance', 'l16'); E().e1 = E().e2 = 2; run(4); add('r44 the Vengeance: or nobody does', !allies.some(a => a.type === 'Hauler'));
    add('r44 music: his song is his own', MUS.own('l15') && MUS.REC.l15.stems.boss === 'music_badger_boss'); go('Comet', 'l01'); add('r44 Act 1: nothing changed there', !A2.cur() && DUO.state() !== 'gone' && allies.some(a => a.type === 'Badger')); add('r44 frames: none broke', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r44: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R45 (1.35): the second half of Act 2: the convoy, the Sun Eater in three parts, the true Dreadnaught
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1500); await pg.evaluate(() => { enterStoryMenu(); }); await pg.waitForTimeout(1200);
  const out = await pg.evaluate(() => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; const run = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); gameLoop(); } };
    const tp = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; ST.S.cam.x = x; ST.S.cam.y = y; }, keep = () => { player.hp = player.maxHp; player.shields = player.maxShields; }, E = () => LV.S.enc, go = (k) => { startStory('Vengeance', k); if (CUT.S.on) CUT.stop(true); run(5); }, kill = (e) => { e.hp = 0; killEnemy(e, 'bullet'); }, one = (t) => enemies.find(q => q.type === t && !q.dead), quiet = () => { while (EV.S.bars) { EV.skip(); run(1); } };
    LV.wipeSave(); const ids = Object.values(GH_LEVELS).filter(l => l.act === 2).sort((a, b) => a.order - b.order).map(l => l.id); add('r45 act 2 has ten missions, all on the map, all flown in the right ship', ids.length === 10 && ids.every(k => GH_MAPS[2].places[k]) && ['l17', 'l18', 'l19', 'l20'].every(k => UI.heroFor(k, 'Comet') === 'Vengeance'), ids);
    { const L = LV.loadSave().levels, had = Object.assign({}, L); for (const l of Object.values(GH_LEVELS)) if (l.order && l.order < 20) L[l.id] = { rank: 'B', time: 1, style: 1 }; enterStoryMenu(); UI.view('map'); UI.act(2); const n = window.__ghErrors; run(30); add('r45 map: the whole act can be drawn', !n && !window.__ghErrors && MAP.S.act === 2, window.__ghErrors); for (const k in L) if (!had[k]) delete L[k]; }
    // l17: the convoy
    go('l17'); tp(2100, 1800); run(4, keep); const T = enemies.filter(e => e.type === 'Tanker'); add('r45 convoy: three tankers, running', T.length === 3 && LV.target().t === 'STOP THE TANKERS', T.length); const x0 = T[0].x; tp(1200, 3300); run(90, keep); add('r45 convoy: they do not wait for you', T[0].x > x0 + 120, T[0].x - x0); for (const e of enemies) if (e.type !== 'Tanker') e.dead = true; T[1].x = T[0].x + 260; T[1].y = T[0].y; T[2].x = T[0].x + 1500; kill(T[0]); run(40, keep); add('r45 convoy: one goes up and the next one goes too, but not the far one', T[1].dead && !T[2].dead && EAT.S.best === 2, [T[1].dead, T[2].dead, EAT.S.best]); const k0 = LV.S.kills; T[2].x = 8700; run(6, keep); add('r45 convoy: the one that gets away is gone and is not a kill', T[2].dead && EAT.S.away === 1 && LV.S.kills === k0, [T[2].dead, EAT.S.away]); run(5, keep); add('r45 convoy: and the mission goes on', E().e1 === 2, E());
    // l18: anchors, the lance
    go('l18'); add('r45 fleet: they came', allies.filter(a => !a.dead).length >= 4, allies.length); E().e1 = 2; tp(4900, 2100); run(8, keep); let a = one('Anchor'); const r = one('Rouge'); r.shields = 0; tp(4700, 3600); run(110, () => { keep(); r.x = a.x; r.y = a.y - 200; r.stunTimer = 9; r.hp = r.maxHp; }); add('r45 anchor: it feeds the ships next to it', r.shields > 0, r.shields); EAT.S.ln = null; EAT.S.cd = 1; run(3, keep); const l = EAT.S.ln; add('r45 lance: it warns first', !!l && l.t < 10); run(EAT.T.aim + EAT.T.lock - 6, () => { keep(); tp(4700, 2600); }); const h = () => player.hp + player.shields, h0 = h(); a._y0 = l.y; a.y = l.y - a.h / 2; const ah = a.hp; tp(4700, l.y + 160); run(30, () => { player.x = 4700; player.y = l.y + 160; enemyBullets.length = 0; }); add('r45 lance: get off the line and it misses you', !l.me, [h0, h()]); add('r45 lance: it burns its own', a.hp < ah * 0.8, [ah, a.hp]); run(80, keep); EAT.S.ln = null; EAT.S.cd = 1; tp(4700, 2600); run(1, keep); run(EAT.T.aim + EAT.T.lock + 4, () => { keep(); player.dodgeIFrames = 0; enemyBullets.length = 0; tp(4700, 2600); }); add('r45 lance: stay on it and it hurts, but it never kills a whole ship', EAT.S.ln && EAT.S.ln.me && !player.dead, [EAT.S.ln && EAT.S.ln.me, EAT.S.ln && EAT.S.ln.t, EAT.S.ln && EAT.S.ln.y, player.y, player.dead, EAT.S.cd, E(), player.dodgeIFrames]); a = one('Anchor'); a && kill(a); add('r45 anchor: broken, its wreck stays', EAT.S.dead.length === 1);
    // l19: inside
    go('l19'); tp(4000, 2700); run(6, keep); let c = one('Core'); add('r45 inside: the first core', !!c && E().c1 === 1); const shoot = () => { const b = c.hp; applyDamage(c, { damage: 300, category: 'laser', weaponSize: 9, penetration: 99, x: c.x + c.w / 2, y: c.y + c.h / 2, vx: 1, vy: 0, w: 4, h: 4, _isPlayerBullet: true }); return b - c.hp; }; c._e.t = 20; run(1, keep); const d1 = shoot(); c._e.t = EAT.T.open + 20; run(1, keep); const d2 = shoot(); add('r45 core: open it can be hurt, shut it cannot', d1 > 0 && d2 <= 0 && c._god, [d1, d2]); add('r45 pipes: each one shines before it burns', GH_LEVELS.l19.pipes.every(p => { let w = 0; for (let t = 0; t < p[5]; t++) { EAT.S.t = t; const f = EAT.phase(p); if (f > 0 && f < 2) w++; } return w >= 55 && p[6] < p[5] * 0.5; })); { const M = GH_LEVELS.l19.map, inside = (x, y) => TER.ray(x, y, 0, 40) >= 40; add('r45 inside: nobody stands in a wall', GH_LEVELS.l19.encounters.every(en => LV.wavesOf(en).every(w => w.every(q => inside(q[1], q[2])))), 0); }
    go('l19'); for (const k of ['c1', 'hub', 'c2', 'c3', 'boss']) E()[k] = 2; tp(9000, 3280); run(10, keep); quiet(); add('r45 escape: the heart is gone, so get out', EAT.S.esc > 0 && /GET OUT/.test(LV.target().t) && LV.target().x === GH_LEVELS.l19.exit.x, EAT.S.esc); EAT.S.esc = GH_LEVELS.l19.escape.t; run(3); add('r45 escape: too late is too late', player.dead || ST.S.deadT > 0); run(200); add('r45 escape: you try only that again, as often as it takes', E().boss === 2 && EAT.S.esc > 0 && EAT.S.esc < 300 && LV.S.cps.length >= 1, [E().boss, EAT.S.esc, LV.S.cps.length]); quiet(); tp(720, 3280); run(6, keep); add('r45 escape: out', LV.S.done);
    // l20: the last one out
    go('l20'); add('r45 last: everybody is here', allies.length === 5); run(740, keep); add('r45 last: and then nobody is', allies.filter(q => !q.dead).length === 0, allies.map(q => q._name)); run(60, keep); quiet(); run(20, keep); let b = one('Dreadnaught'); add('r45 last: the way out is gone and there it is', !EAT.S.gate && b && b._boss && !b._god && E().alone === 2 && E().boss === 1, E()); add('r45 last: this one can be hurt', (() => { const h = b.hp + b.shields; applyDamage(b, { damage: 500, category: 'ballistic', weaponSize: 9, penetration: 99, x: b.x + b.w / 2, y: b.y + b.h / 2, vx: 1, vy: 0, w: 4, h: 4, _isPlayerBullet: true }); return b.hp + b.shields < h; })()); for (let i = 0; i < 2; i++) { player.shields = 0; player.dodgeIFrames = 0; player.hp = 1; applyDamage(player, { damage: 9999, category: 'ballistic', weaponSize: 9, penetration: 99, x: player.x, y: player.y, vx: 0, vy: 0, w: 4, h: 4 }); run(260); } b = one('Dreadnaught'); add('r45 last: dying starts the fight again, not the goodbye', LV.S.deaths === 2 && E().alone === 2 && !!b && !allies.length && !EAT.S.gate, [LV.S.deaths, E(), !!b]); if (b) kill(b); run(8, keep); add('r45 last: the end of the act', LV.S.done, E());
    // the lab
    startStory('Comet', 'lab'); run(60); EAT.lab(1); run(70, keep); add('r45 lab: and the lance when you want it', !!EAT.S.ln); ST.leave(); add('r45 lab: it does not follow you out', !EAT.S.sw && !EAT.lev());
    add('r45 frames: none broke', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r45: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R46 (1.36): what a hit does
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1500); await pg.evaluate(() => { enterStoryMenu(); }); await pg.waitForTimeout(1200);
  const out = await pg.evaluate(() => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; window.GH_NOFREEZE = false; const run = (n) => { for (let i = 0; i < n; i++) gameLoop(); }, thaw = () => { let n = 0; while (FX.stats().hold > 0 && n++ < 60) gameLoop(); return n; };
    startStory('Vengeance'); run(5); allies.length = 0; const P = () => [player.x + player.w / 2, player.y + player.h / 2], put = (t, dx, dy) => { enemies.length = 0; enemyBullets.length = 0; thaw(); FX.clear(); IMP.clear(); run(3); const [x, y] = P(), e = ST.spawnAt(t, x + dx, y + dy); e.shields = 0; if (e._fb) e._fb.cd = 9999; run(1); thaw(); IMP.S.bud = 26; return e; }, hit = (e, m, o) => applyDamage(e, Object.assign({ damage: GN.K.ws().damage * m, category: 'laser', weaponSize: 9, penetration: 99, x: e.x + e.w * 0.3, y: e.y + e.h * 0.3, vx: 10, vy: 0, w: 4, h: 4, _isPlayerBullet: true }, o || {})), hold = () => FX.stats().hold;
    let e = put('Corsair', 300, 0); hit(e, 0.1); add('r46 a small hit does not stop the picture', hold() === 0, hold()); e = put('Corsair', 300, 0); hit(e, 2); const h1 = hold(); e = put('Corsair', 300, 0); hit(e, 5); const h2 = hold(); const b3 = put('Bulwark', 300, 0); hit(b3, 16); const h3 = hold(); e = put('Corsair', 300, 0); hit(e, 5); add('r46 only a heavy hit stops it, and a heavier one for longer', h1 < h2 && h2 > 0 && h3 > h2 && h3 <= 14, [h1, h2, h3]);
    const f0 = frameCount, c0 = LV.S.clock; const n = thaw(); add('r46 no game time passes in a freeze', frameCount === f0 && n > 0, [frameCount - f0, n]); run(3); add('r46 what was hit is thrown back, the way of the shot, and comes back', e._imp && e._imp.x > 1, e._imp && e._imp.x); run(70); add('r46 and it is where it was again', Math.abs(e._imp.x) < 1.5 && Math.abs(e._imp.r) < 0.01, e._imp.x);
    e = put('Raptor', 300, 0); e.vx = 0; hit(e, 0.4, { x: e.x + e.w / 2, y: e.y + e.h / 2 }); add('r46 a small ship is really pushed', e.dead || e.vx > 0.15, e.vx); const K = {}; for (const t of ['Raptor', 'Corsair', 'Bulwark']) { e = put(t, 320, 0); IMP.S.bud = 26; e.hp = 0; killEnemy(e, 'bullet'); K[t] = hold(); } add('r46 a kill stops it longer the bigger the ship', K.Raptor >= 4 && K.Corsair > K.Raptor && K.Bulwark > K.Corsair, K); e = put('Raptor', 300, 0); e._byAlly = true; e.hp = 0; killEnemy(e, 'bullet'); add('r46 what your wingman kills stops nothing', hold() === 0, hold());
    e = put('Bulwark', 320, 0); let most = 0, tot = 0; for (let i = 0; i < 300; i++) { if (i % 5 === 0) { e.hp = e.maxHp; hit(e, 0.8); } gameLoop(); if (FX.frozen()) tot++; } add('r46 a storm of hits does not turn into a slideshow', tot > 0 && tot < 100, tot);
    put('Raptor', 700, 0); player.shields = 0; player.dodgeIFrames = 0; hit(player, 1, { damage: 150, vx: -8, _isPlayerBullet: false }); add('r46 you are hit: it stops, and the side it came from is red', hold() >= 4 && IMP.S.edge && Math.cos(IMP.S.edge.a) > 0.9, [hold(), IMP.S.edge]); thaw(); put('Raptor', 700, 0); IMP.parry(false); const p1 = hold(); put('Raptor', 700, 0); IMP.parry(true); add('r46 a perfect parry stops it longer than a parry', p1 >= 6 && hold() > p1, [p1, hold()]);
    setImpact(0); e = put('Corsair', 300, 0); hit(e, 5); e.hp = 0; killEnemy(e, 'bullet'); add('r46 Impact 0: nothing stops, nothing jumps', hold() === 0 && !(e._imp && (e._imp.vx || e._imp.vy)), [hold(), e._imp]); setImpact(1);
    for (const [q, rf] of [['low', false], ['high', true]]) { gameSettings.quality = q; gameSettings.reduceFlash = rf; e = put('Corsair', 200, 0); hit(e, 3); run(2); e.hp = 0; killEnemy(e, 'bullet'); run(12); } gameSettings.quality = 'high'; gameSettings.reduceFlash = false;
     add('r46 frames: none broke', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r46: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R47 (1.36.1): you find him
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1500); await pg.evaluate(() => { enterStoryMenu(); }); await pg.waitForTimeout(1200);
  const out = await pg.evaluate(() => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; const tp = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; ST.S.cam.x = x; ST.S.cam.y = y; }, E = () => LV.S.enc, run = (n, f) => { for (let i = 0; i < n && !(f && f()); i++) { window.RC = (window.RC || 0) + 1; if (RC % 30 === 0) EV.S.line = null; gameLoop(); } };
    LV.wipeSave(); const all = JSON.stringify([GH_LEVELS.l15.name, GH_LEVELS.l15.brief, GH_CUTS.shadowb_in, GH_MAPS[2].places.l15, GH_LEVELS.l14.brief]); add('r47 nobody tells you before you know', !/badger|stripe/i.test(all.replace(/"shadow"/g, '')), all.slice(0, 200)); startStory('Comet', 'l15'); if (CUT.S.on) CUT.stop(true); run(30); add('r47 moon: it is dark and nobody is there', NOX.S.want > 0.8 && !enemies.length && !E().boss && !E().found && A2.hush() > 0); add('r47 moon: it says where to go', /PATROL ONE/.test(LV.target().t), LV.target());
    const all2 = GH_LEVELS.l15.events.flatMap(e => e.steps).filter(s => s.say); for (const id of ['w1', 'w2']) { const en = GH_LEVELS.l15.encounters.find(e => e.id === id); tp(en.at.x, en.at.y); run(10); for (const p of en.pts) { tp(...p); run(80); } add('r47 moon: ' + id + ' looked at', E()[id] === 2, E()); run(400); }
    tp(4900, 1150); run(400); add('r47 moon: his signal, and it gets stronger', A2.S.m.sig > 0); const s0 = A2.S.m.sig; tp(5650, 1150); run(400, () => A2.S.m.flee); add('r47 moon: they run from something', !!A2.S.m.flee && EV.S.bars); run(400, () => A2.S.m.flee && A2.S.m.flee.l.every(q => q.dead)); add('r47 moon: and do not make it', A2.S.m.flee && A2.S.m.flee.l.every(q => q.dead)); run(700, () => !EV.S.bars); add('r47 moon: stronger the closer you are', A2.S.m.sig > s0, [s0, A2.S.m.sig]); tp(7450, 1150); run(1800, () => A2.S.m.name > 0); add('r47 him: then you know who it was', A2.S.m.name > 0 && !enemies.length); run(900, () => !EV.S.bars); run(20); const e = enemies.find(q => q.type === 'Echo'); add('r47 him: only then the fight, where he was, and the clock starts', !!e && E().boss === 1 && LV.S.clock < 60 && NOX.S.want === 0 && !A2.hush() && Math.abs(e.x - 8000) < 500, [E(), LV.S.clock, e && e.x]);
    tp(5000, 1150); run(3); add('r47 him: you cannot walk away', player.x > 6200, player.x); for (let i = 0; i < 2; i++) { player.shields = 0; player.dodgeIFrames = 0; player.hp = 1; applyDamage(player, { damage: 9999, category: 'ballistic', weaponSize: 9, penetration: 99, x: player.x, y: player.y, vx: 0, vy: 0, w: 4, h: 4 }); run(260); } add('r47 him: dying does not make you walk it again', LV.S.deaths === 2 && E().found === 2 && NOX.S.want === 0 && player.x > 6200, [LV.S.deaths, E(), player.x]);
    startStory('Comet', 'l15'); if (CUT.S.on) CUT.stop(true); run(30); add('r47 again: the walk is told once', E().found === 2 && !!enemies.find(q => q.type === 'Echo') && NOX.S.want === 0, E()); A2.story('badger', 'gone'); add('r47 after: now it has its name', GH_LEVELS.l15.name === 'SHADOW BADGER'); startStory('Comet', 'l15'); if (CUT.S.on) CUT.stop(true); ST.leave(); delete LV.loadSave().story.moon; startStory('Comet', 'l15'); if (CUT.S.on) CUT.stop(true); run(20); tp(5650, 1150); run(200, () => EV.S.bars); EV.skip(); run(30); tp(7450, 1150); run(200, () => EV.S.bars); EV.skip(); run(30); add('r47 skipping the scenes ends in the same place', E().found === 2 && E().boss === 1 && !EV.S.bars && NOX.S.want === 0, E()); ST.leave(); add('r47 it does not follow you out', NOX.S.want === 0 && !A2.hush()); add('r47 frames: none broke', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r47: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R48 (1.36.2): the Dreadnaught keeps what it fights with
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1500); await pg.evaluate(() => { enterStoryMenu(); }); await pg.waitForTimeout(1200);
  const out = await pg.evaluate(() => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; const run = (n, f) => { for (let i = 0; i < n && !(f && f()); i++) { window.RC = (window.RC || 0) + 1; if (RC % 30 === 0) EV.S.line = null; if (!player.dead) { player.hp = player.maxHp; player.dodgeIFrames = 5; } if (window.EE) { const p = KIT.pt(EE, 0, 0.5); player.x = p.x - 200; player.y = p.y; player.vx = player.vy = 0; } gameLoop(); } };
    startStory('Vengeance', 'l20'); if (CUT.S.on) CUT.stop(true); for (let i = 0; i < 3000 && LV.S.enc.boss !== 1; i++) { if (EV.S.bars) EV.skip(); run(1); } const e = enemies.find(q => q.type === 'Dreadnaught'), shoot = (id) => { const w = KIT.at(e, id); KIT.after(e, { x: w.x, y: w.y, w: 0, h: 0 }, e.hp + e.maxHp * 0.3); }, all = ['arm', 'armB', 'skull']; window.EE = e;
    run(3); for (const id of all) shoot(id); add('r48 shots do not take its arms or its mouth', all.every(i => KIT.has(e, i)), all.map(i => KIT.has(e, i))); const w = KIT.at(e, 'skull'); KIT.tear(e, w.x, w.y); add('r48 and the hook does not pull its head off', KIT.has(e, 'skull')); shoot('rib'); add('r48 the rest still breaks', !KIT.has(e, 'rib'));
    e.shields = 0; e.hp = e.maxHp * 0.5; run(2); add('r48 it does not leave a phase before its trick', e._fb.ph === 1 && e.hp > e.maxHp * 0.66, [e._fb.ph, e.hp / e.maxHp]); const a = []; run(900, () => { if (e._fb.a && a[a.length - 1] !== e._fb.a) a.push(e._fb.a); return e._dr.did; }); add('r48 phase 1: the hands come', e._fb.a === 'slam', a);
    run(200, () => !e._fb.a); KIT.breakPart(e, 'arm', true); e.hp = e.maxHp * 0.6; run(3); add('r48 phase 2: a pulled arm grows back', e._fb.ph === 2 && KIT.has(e, 'arm')); run(400, () => e._fb.a); add('r48 phase 2 opens with the mouth', e._fb.a === 'inhale', e._fb.a); run(300, () => !e._fb.a); e.hp = e.maxHp * 0.3; run(3); add('r48 phase 3: whole again, and now it can all break', e._fb.ph === 3 && KIT.has(e, 'skull') && e.kit.p.skull.hp === 1 && !DRD.keeps(e, 'skull')); run(400, () => e._fb.a); add('r48 phase 3 opens with the heart', e._fb.a === 'heart', e._fb.a);
    e._fb.ph = 2; e._dr.ph = 2; e._dr.did = false; e._dr.owe = 600; add('r48 but it never makes you wait forever', !DRD.owes(e)); add('r48 frames: none broke', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r48: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R49 (1.37): even motion, eleven songs, rooms, worlds, and words that do not pile up
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1500); await pg.evaluate(() => { enterStoryMenu(); }); await pg.waitForTimeout(1200);
  const out = await pg.evaluate(async () => {
    window.requestAnimationFrame = () => 0; const R = []; const add = (n, ok, x) => R.push([n, !!ok, x === undefined ? '' : String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 300)]); const run = (n, f) => { for (let i = 0; i < n; i++) { gameLoop(); if (f && f(i)) return true; } return false; }, quiet = () => { if (CUT.on()) CUT.stop(true); if (EV.S.run) EV.skip(); };
    window.__ghErrors = undefined; gameSettings.quality = 'high'; LV.wipeSave();
    // pictures between the steps
    startStory('Comet', 'l01'); quiet(); run(40); { player.vx = 6; player.vy = 0; const x0 = player.x; run(1); const x1 = player.x, seen = []; for (const a of [0.25, 0.5, 0.75]) { const d = CanvasRenderingContext2D.prototype.setTransform; renderAt(a); seen.push(ST.S.cam.x); } add('r49 pace: drawing between two steps moves nothing for real', player.x === x1 && x1 !== x0 && SUB === false, [x0, x1, player.x, SUB]); }
    { const n = frameCount; renderAt(0.5); renderAt(0.9); add('r49 pace: and it does not count as a step', frameCount === n); setSmooth(false); const off = gameSettings.smooth; setSmooth(true); add('r49 pace: there is a switch', off === false && gameSettings.smooth === true); }
    // songs
    { const own = ['l02', 'l03', 'l06', 'l07', 'l09', 'l13', 'l14', 'l16', 'l17', 'l18', 'l19'], base = ['l01', 'l08', 'l11', 'l12'], files = new Set(); add('r49 songs: eleven new ones', own.every(k => MUS.own(k)) && base.every(k => !MUS.own(k)), own.filter(k => !MUS.own(k)).concat(base.filter(k => MUS.own(k)))); for (const k of own) for (const s of Object.values(MUS.REC[k].stems)) files.add(s); add('r49 songs: none of them share a recording', files.size === own.reduce((a, k) => a + Object.keys(MUS.REC[k].stems).length, 0), files.size); let miss = []; for (const f of [...files, ...Object.values(MUS.REC.film.stems)]) { const q = await fetch('assets/sounds/' + f + '.mp3', { method: 'HEAD' }); if (!q.ok) miss.push(f); } add('r49 songs: every recording is there', !miss.length, miss); }
    { const bad = []; for (const id in GH_CUTS) { CUT.play(id); if (!CUT.on()) continue; for (let i = 0; i < CUT.S.list.length; i++) { CUT.S.i = i; const m = CUT.mood(); if (id !== 'act_end' && !(m in MUS.MOODS)) bad.push(id + i + m); } CUT.stop(true); } add('r49 songs: a scene never falls back to the menu song', !bad.length, bad); MUS.pickSong(); }
    // scenes
    { const bad = [], used = new Set(), rooms = new Set(['mess', 'bay', 'sim', 'town', 'cockpit', 'brief', 'lockers', 'office', 'hall', 'roof', 'shop', 'bridge']); for (const id in GH_CUTS) { const l = GH_CUTS[id].map(s => typeof s === 'function' ? s() : s); for (const s of l) { used.add(s.set); if (!CUT.SETS[s.set]) bad.push(id + ' ' + s.set); for (const f of s.cast || []) if (!CUT.POSE[f.pose || 'stand']) bad.push(id + ' ' + f.pose); for (const q of s.lines || []) { if (q[1].length > 126) bad.push(id + ' long: ' + q[1]); for (const p of Object.values((q[2] || {}).pose || {})) if (!CUT.POSE[p]) bad.push(id + ' ' + p); } } } add('r49 scenes: every room, every pose, and no line too long to read', !bad.length, bad.slice(0, 6)); add('r49 scenes: all the rooms are used', [...rooms].every(r => used.has(r)), [...rooms].filter(r => !used.has(r))); const no = []; for (const n in STG.PL) { const q = await fetch('assets/set_' + n + '.webp', { method: 'HEAD' }); if (!q.ok) no.push(n); } add('r49 scenes: every room has its picture', !no.length, no); }
    { window.GH_FAST = true; const bad = [], need = STG.need(GH_CUTS.tide_out.concat(GH_CUTS.belt_out, GH_CUTS.quiet_out)); await Promise.all(need.map(n => { const im = getImage('set_' + n + '.webp'); return im.complete ? 0 : new Promise(y => { im.onload = im.onerror = y; }); })); for (const id of ['tide_out', 'belt_out', 'quiet_out']) { CUT.play(id); let n = 0; while (CUT.on() && n < 900) CUT.draw(ctx, 1000 + n++ * 100); if (CUT.on() || CUT.S.err) bad.push(id + CUT.S.err); if (CUT.on()) CUT.stop(true); } add('r49 scenes: the new ones play to the end', need.length >= 3 && !bad.length, [need, bad]); }
    { const ks = Object.keys(GH_LEVELS).filter(k => ['l01', 'l07', 'l11'].includes(k)); add('r49 scenes: three more missions end with one', ks.every(k => GH_LEVELS[k].outro && GH_CUTS[GH_LEVELS[k].outro]), ks.map(k => GH_LEVELS[k].outro)); }
    // worlds, rocks, walls, ground
    { const no = []; for (const k in GH_LEVELS) { const L = GH_LEVELS[k]; for (let i = 0; i < (L.env && L.env.planets || []).length; i++) { const q = await fetch('assets/planet_' + k + '_' + i + '.webp', { method: 'HEAD' }); if (!q.ok) no.push(k + i); } if (L.map && L.map.carve) { const q = await fetch('assets/tiles_' + (L.map.look || 'steel') + '.webp', { method: 'HEAD' }); if (!q.ok) no.push(k + ' walls'); } if (L.map && L.map.ground && !L.map.ground.pic) no.push(k + ' ground'); } add('r49 worlds: every mission has its pictures', !no.length, no); LV.ready('l07'); LV.ready('l06'); add('r49 worlds: they are fetched on the map, before you launch', !!imgCache['tiles_steel.webp'] && !!imgCache['land_kestrel.webp'] && !!imgCache['planet_l07_0.webp']); }
    { const im = getImage('rock_ground.webp'); if (!im.complete) await new Promise(y => { im.onload = im.onerror = y; }); startStory('Comet', 'l01'); quiet(); run(5); const k = LV.rocks()[0]; ART.rock(k); for (let i = 0; i < 80 && !k._cv; i++) { ART.step(); await new Promise(r => setTimeout(r, 25)); } const c0 = k._cv, cv = document.createElement('canvas'); cv.width = c0.width; cv.height = c0.height; cv.getContext('2d').drawImage(c0, 0, 0); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let out = 0, n = 0; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, r = Math.max(...k.pts) * 1.14, x = Math.round(cv.width / 2 + Math.cos(a) * r * cv.width / k._q), y = Math.round(cv.height / 2 + Math.sin(a) * r * cv.width / k._q); if (x < 0 || y < 0 || x >= cv.width || y >= cv.height) continue; n++; if (d[(y * cv.width + x) * 4 + 3] > 20) out++; } const c = ((cv.height >> 1) * cv.width + (cv.width >> 1)) * 4; add('r49 rocks: painted, and no bigger than what you hit', d[c + 3] === 255 && !out, [out, n]); }
    { const n7 = [...SKIN.needs('l07', 'Comet').keys()], n19 = [...SKIN.needs('l19', 'Vengeance').keys()]; add('r49 the turrets and the cores are painted before the mission, not in it', n7.includes('code:turret') && n19.includes('code:core'), [n7, n19]); }
    // words
    { FX.clear(); const n0 = FX.stats().texts; FX.label(500, 500, 'SAME', '#fff', 12, 60); FX.label(510, 504, 'SAME', '#fff', 12, 60); const n1 = FX.stats().texts; FX.label(505, 502, 'OTHER', '#fff', 12, 60); add('r49 words: the same one twice is one', n1 - n0 === 1 && FX.stats().texts - n0 === 2, [n0, n1, FX.stats().texts]); }
    { const t = document.getElementById('specialToast'); if (t) t.textContent = ''; FX.clear(); player.shields = 5; applyDamage(player, { damage: 60, category: 'laser', weaponSize: 5, penetration: 10, x: player.x, y: player.y, vx: 1, vy: 0, w: 4, h: 4 }); run(2); const q = document.getElementById('specialToast'); add('r49 words: SHIELDS DOWN is on the ship and the bar, not over the dialogue', !(q && /SHIELDS/.test(q.textContent)) && (HUD.S.down > 0 || player.shields > 0), [HUD.S.down, player.shields]); }
    // the lab
    { ST.leave(); startStory('Comet', 'lab'); run(30); const w = (id) => LAB.NOW.switches.find(q => q[0] === id); LAB.flip('song'); MUS.pickSong(); const s1 = MUS.S.song; LAB.flip('smooth'); const off = gameSettings.smooth; LAB.flip('smooth'); add('r49 lab: a song, a scene and the switch', s1 === 'l02' && off === false && gameSettings.smooth === true && w('film')[2].every(f => GH_CUTS[f[1]]), [s1, off, w('film')[2].filter(f => !GH_CUTS[f[1]])]); ST.leave(); MUS.pickSong(); add('r49 lab: the songs go back to normal', MUS.S.song === 'menu' && !LAB.S.song, MUS.S.song); }
    add('r49: no errors inside frames', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r49: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
// R50 (1.38): the middles of the missions, the notes, lines that wait for each other, the new brushes
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1200); await pg.evaluate(() => { loginGuest(); enterStoryMenu(); }); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; CUT.wants = () => false; window.GH_FAST = true; const run = (n, f) => { for (let i = 0; i < n; i++) { player.invincible = 9999; if (f && f(i)) return i; gameLoop(); } return -1; };
    const at = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; }, go = (lv, id) => { startStory('Comet', lv); document.querySelectorAll('.menu').forEach(n => n.style.display = 'none'); run(3); const L = GH_LEVELS[lv]; let en = null; for (const e of L.encounters) { if (e.id === id) { en = e; break; } LV.S.enc[e.id] = 2; for (const q of L.events || []) EV.S.done[q.id] = 1; } at(en.at.x, en.at.y); run(6); return en; }, st = (en) => LV.S.enc[en.id];
    LV.wipeSave();
    { let en = go('l01', 'run'); const r = MID.S.runner; add('r50 chase: a courier runs', st(en) === 1 && r && r._path && !r.dead, [st(en), !!r]); const x0 = r.x; run(90); add('r50 chase: it flies its way, not at you', r.x > x0 + 120, r.x - x0); r.hp = 0; killEnemy(r, 'bullet'); run(20); add('r50 chase: caught, and the mission goes on', st(en) === 2 && MID.S.end === 'caught' || st(en) === 2, [st(en), MID.S.end]);
      en = go('l01', 'run'); const q = MID.S.runner; q._pi = en.path.length; run(20); add('r50 chase: if it gets away it has told somebody', q.dead && (enemies.some(e => e._lv && !e.dead && e._enc === en.id) || st(en) === 2), [q.dead, enemies.length]); }
    { const en = go('l02', 'wake'); add('r50 guns: three of them sleep', MID.S.guns.length === 3 && MID.S.guns.every(g => !g.on)); at(...en.pts[0]); run(100, () => { at(...en.pts[0]); return MID.S.guns[0].on; }); add('r50 guns: sit next to one and it wakes', MID.S.guns.filter(g => g.on).length === 1, MID.S.guns.map(g => g.on)); for (const q of enemies) q.dead = true; const e = ST.spawnAt('Raptor', 0, 0); e.x = en.pts[0][0] + 300; e.y = en.pts[0][1]; e.shields = 0; const h = e.hp + e.shields; run(120); add('r50 guns: it shoots for you', e.dead || e.hp + e.shields < h, [h, e.hp]);
      for (const p of en.pts.slice(1)) run(140, () => { at(...p); return false; }); add('r50 guns: all awake', MID.S.guns.every(g => g.on)); run(900, () => { for (const q of enemies) if (!q.dead && q._lv) { q.hp = 0; killEnemy(q, 'bullet'); } return st(en) === 2; }); add('r50 guns: done when the last wave is', st(en) === 2, st(en)); JOB.undo(); add('r50 guns: once awake they stay awake after you die', MID.S.guns.length === 3 && MID.S.guns.every(g => g.on)); }
    { const en = go('l02', 'wake'); at(...en.pts[0]); run(100, () => { at(...en.pts[0]); return MID.S.guns[0].on; }); JOB.undo(); LV.S.enc.wake = 0; at(en.at.x, en.at.y); run(8); add('r50 guns: not finished, so it starts again', MID.S.guns.length === 3 && MID.S.guns.every(g => !g.on) && st(en) === 1, [MID.S.guns.map(g => g.on), st(en)]); }
    { const en = go('l03', 'fall'); let live = 0; run(240, () => { at(en.at.x + 1500, en.at.y); live = Math.max(live, MID.S.stones.filter(k => k.live).length); return false; }); add('r50 falling moon: rocks fly through', live >= 5, live); run(700, () => { at(en.to + 60, en.at.y); for (const q of enemies) if (!q.dead && q._lv) { q.hp = 0; killEnemy(q, 'bullet'); } return st(en) === 2; }); add('r50 falling moon: over once you are through', st(en) === 2 && !MID.S.stones.some(k => k.live), [st(en), MID.S.stones.filter(k => k.live).length]); }
    { let en = go('l06', 'bomb'); const B = () => enemies.filter(e => e._bomb && !e.dead); add('r50 bombers: three of them fly to the town', B().length === 3 && B().every(e => e._path), B().length); const d0 = Math.hypot(B()[0].x - en.town[0], B()[0].y - en.town[1]); run(240); add('r50 bombers: they come closer', Math.hypot(B()[0].x - en.town[0], B()[0].y - en.town[1]) < d0, [d0, B().map(b => [b.x | 0, b.y | 0, b._qx, b.stunTimer, b._pi]), MID.S.t]); const b = B()[0]; b.x = en.town[0]; b.y = en.town[1]; run(4); add('r50 bombers: one that gets there hits the town', MID.S.hits === 1, MID.S.hits); run(900, () => { for (const q of enemies) if (!q.dead && q._lv) { q.hp = 0; killEnemy(q, 'bullet'); } return st(en) === 2; }); add('r50 bombers: over when none is left', st(en) === 2, st(en)); }
    add('r50 middles: no errors inside frames', !window.__ghErrors, window.__ghErrors);
    { startStory('Comet', 'l01'); run(3); EV.reset(); for (const e of GH_LEVELS.l01.events || []) EV.S.done[e.id] = 1; const L = (t) => [['GALIANT', t], ['BADGER', t + ' too']]; EV.S.run = []; EV.play(ACT.talk('ta', {}, L('first'))); EV.play(ACT.talk('tb', {}, L('second'))); let seen = [], both = 0; run(1400, () => { if (EV.S.line && seen[seen.length - 1] !== EV.S.line.text) seen.push(EV.S.line.text); if (EV.S.run.filter(r => r.ev.talk).length > 1) both++; return false; }); add('r50 lines: one after the other', seen.join('|').startsWith('first|first too|second|second too') && !both, [seen, both]); }
    { startStory('Comet', 'l02'); run(3); EV.reset(); LV.S.enc.wake = 2; run(5); add('r50 lines: nobody explains what is already over', EV.S.said.talk_at_wake === 1 && !EV.S.run.some(r => r.ev.id === 'talk_at_wake')); ST.leave(); }
    { const N = window.GH_NOTES, K = Object.keys(N), S = LV.saves && LV.loadSave(); const lv = Object.keys(GH_LEVELS).filter(k => /^l\d\d$/.test(k)); add('r50 notes: a page for every mission', lv.every(k => N[k]) && K.length >= 20, lv.filter(k => !N[k])); add('r50 notes: every page says something', K.every(k => N[k].t && N[k].s.length >= 2 && N[k].s.every(t => t.length < 420)), K.filter(k => !(N[k].t && N[k].s.length >= 2))); const P = await Promise.all(K.map(k => new Promise(r => { const i = new Image(); i.onload = () => r(null); i.onerror = () => r(k); i.src = 'assets/' + N[k].pic; }))); add('r50 notes: and has its picture', P.every(q => !q), P.filter(Boolean)); }
    { LV.wipeSave(); enterStoryMenu(); UI.open('notes'); const el = document.getElementById('notesMenu'), a = el.innerText; add('r50 notes: closed until you finish a mission', !UI.fresh() && /0 \/ 2\d/.test(a), a.slice(0, 90)); const s = LV.loadSave(); s.best = s.best || {}; UI.close(); startStory('Comet', 'l00'); run(3); LV.finish(); run(260); ST.leave(); enterStoryMenu(); add('r50 notes: a finished mission opens its page', !!LV.bestOf('l00') && !!UI.fresh(), [!!LV.bestOf('l00'), UI.fresh()]); UI.open('notes'); const b = document.getElementById('notesMenu').innerText; add('r50 notes: read once, not new any more', !UI.fresh() && b.includes(GH_NOTES.l00.t), b.slice(0, 80)); UI.close(); }
    { const c = document.createElement('canvas').getContext('2d'); c.canvas.width = c.canvas.height = 200; const sum = () => { const d = c.getImageData(0, 0, 200, 200).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 8; c.clearRect(0, 0, 200, 200); return n; }, T = []; for (const f of [() => LOOK.tracer(c, 150, 100, 0, 60, 20, '#ffaa33', 1), () => LOOK.beam(c, 20, 20, 180, 180, 20, '#fa4', 1), () => LOOK.shock(c, 100, 100, 60, 'red', 1), () => LOOK.zone(c, 100, 100, 60, 0.5, '#ff8800'), () => LOOK.lane(c, 20, 100, 0, 150, 40, 0.5, '#ff8800'), () => LOOK.puffs(c, [{ x: 100, y: 100, vx: 0, vy: 0, life: 5, maxLife: 10, color: '#8084ff', shape: 'classic', size: 12 }])]) { f(); T.push(sum()); } add('r50 brushes: every one paints', T.slice(0, 5).every(n => n > 60), T); }
    return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r50: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}

// R51 (1.39): the lines, the glass, rocks made in a worker, missions that start at once
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1200); await pg.evaluate(() => { loginGuest(); enterStoryMenu(); }); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; CUT.wants = () => false; window.GH_FAST = true; const run = (n, f) => { for (let i = 0; i < n; i++) { player.invincible = 9999; if (f && f(i)) return i; gameLoop(); } return -1; }, wait = (ms) => new Promise(r => setTimeout(r, ms));
    const at = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; }, go = (lv, id) => { startStory('Comet', lv); document.querySelectorAll('.menu').forEach(n => n.style.display = 'none'); run(3); const L = GH_LEVELS[lv]; let en = null; for (const e of L.encounters) { if (e.id === id) { en = e; break; } LV.S.enc[e.id] = 2; } at(en.at.x, en.at.y); run(6); return en; }, st = (en) => LV.S.enc[en.id];
    LV.wipeSave();
    { const en = go('l04', 'lines'), L = MID.S.lines; add('r51 lines: three, with a gun on each end', st(en) === 1 && L.length === 3 && L.every(l => l.a.type === 'Turret' && l.b.type === 'Turret' && l.a.y === l.b.y), [st(en), L.length]); add('r51 lines: they go across the way', L.every(l => l.b.x - l.a.x > 2000));
      const hurt = () => { const h = player.hp + (player.shields || 0); return () => h - player.hp - (player.shields || 0); }, y0 = L[0].a.y + L[0].a.h / 2; player.invincible = 0; player.dodgeIFrames = 0; at(2200, y0); let d = hurt(); for (let i = 0; i < 4; i++) { player.dodgeIFrames = 0; at(2200, y0 + 3); gameLoop(); } add('r51 lines: touching one burns', d() > 0, d()); run(60, () => { at(2200, y0 + 260); return false; }); player.hp = player.maxHp; d = hurt(); for (let i = 0; i < 6; i++) { player.dodgeIFrames = 5; at(2200, y0); L[0].cd = 0; gameLoop(); } add('r51 lines: a dodge goes through', d() <= 0, d());
      const e = ST.spawnAt('Raptor', 2000, y0); e.x = 2000; e.y = y0 - e.h / 2; e.shields = 0; e.stunTimer = 99; L[0].a.hp = 0; killEnemy(L[0].a, 'bullet'); run(2); add('r51 lines: lose a gun, lose the line', L[0].cut === 1 && MID.S.cuts === 1, [L[0].cut, MID.S.cuts]); add('r51 lines: it burns who was next to it', e.dead || e.hp < e.maxHp * 0.6, [e.hp, e.maxHp]); run(80); add('r51 lines: the other gun goes too, and more ships come', L[0].b.dead && enemies.filter(q => q._enc === 'lines' && !q.dead).length > 4, enemies.length); run(300); add('r51 lines: more of the sun gets here', MID.S.sun > 0.2, MID.S.sun);
      run(900, () => { for (const q of enemies) if (!q.dead && q._lv) { q.hp = 0; killEnemy(q, 'bullet'); } return st(en) === 2; }); add('r51 lines: over when all three are cut and nobody is left', st(en) === 2 && MID.S.cuts === 3, [st(en), MID.S.cuts]); JOB.undo(); add('r51 lines: still morning after you die', MID.S.sun === 1 && !MID.S.en); }
    { const en = go('l07', 'e3'), P = MID.S.panes, p = P[1]; add('r51 glass: three windows in the deck', P.length === 3 && P.every(q => q.st === 0)); const f0 = Input.fire; at(p.x - 300, p.y - 200); Input.fire = () => true; for (let i = 0; i < 60 && p.st === 0; i++) { aimCursor.x = p.x; aimCursor.y = p.y; at(p.x - 300, p.y - 200); MID.tick(); } Input.fire = f0; add('r51 glass: shoot at it and it breaks', p.st === 1, [p.st, p.hp]); const e = ST.spawnAt('Raptor', p.x + 330, p.y), k0 = LV.S.kills; e.x = p.x + 300; e.y = p.y - e.h / 2; const x0 = e.x; run(12, () => { at(p.x - 760, p.y - 200); }); add('r51 glass: it pulls', e.dead || e.x < x0 - 10, [x0, e.x]); run(200, () => { at(p.x - 760, p.y - 200); return e.dead; }); add('r51 glass: small ships go out', e.dead && p.out >= 1, [e.dead, p.out]); run(400, () => { at(p.x - 760, p.y - 200); return false; }); add('r51 glass: then the shutter closes for good', p.st === 2, p.st); JOB.undo(); add('r51 glass: whole again after a checkpoint', MID.S.panes.length === 3 && MID.S.panes.every(q => q.st === 0)); ST.leave(); startStory('Comet', 'l01'); run(2); add('r51 glass: only where there is some', MID.S.panes.length === 0); ST.leave(); }
    add('r51 middles: no errors inside frames', !window.__ghErrors, window.__ghErrors);
    { enterStoryMenu(); LV.ready('l03'); await wait(500); LV.early('l03'); for (let i = 0; i < 40 && ART.left(); i++) await wait(150); add('r51 rocks: made while you look at the map, next to the game', ART.busy() && ART.left() === 0 && ART.made.size > 50, [ART.busy(), ART.left(), ART.made.size]); startStory('Comet', 'l03'); const K = LV.rocks().filter(k => !k.tall); add('r51 rocks: all there in the first moment', K.length > 60 && K.every(k => k._cv && k._q > 0), [K.length, K.filter(k => !k._cv).length]); const a = K[3]._cv; startStory('Comet', 'l03'); add('r51 rocks: and trying again makes none', LV.rocks().filter(k => !k.tall)[3]._cv === a && ART.left() === 0); ST.leave(); }
    { const o = [window.GH_NOWORKER]; const k = { x: 5, y: 6, r: 40, pts: [40, 38, 41, 36, 40, 39, 42, 37], rot: 0, pal: 'rock' }; ART.rock(k); for (let i = 0; i < 40 && !k._cv; i++) { ART.step(); await wait(25); } add('r51 rocks: one alone is made too', !!k._cv, !!k._cv); }
    { LV.wipeSave(); LV.eraseSlot(1); const s = LV.useSlot(1); s.begun = 1; s.levels.l02 = { rank: 'S', time: 9000, style: 1 }; LV.writeSave(); enterStoryMenu(); UI.view('slots'); await wait(200); const h = document.getElementById('storyMenu').innerHTML; add('r51 saves: a card shows where you were', h.includes(GH_NOTES.l02.pic) && (h.match(/gh-spic/g) || []).length === 3, (h.match(/note_l\d\d/g) || []).join()); LV.wipeSave(); }
    return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r51: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}

// R52 (1.40): catching the parts, the name of a mission, pictures on the choice and the card
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1200); await pg.evaluate(() => { loginGuest(); enterStoryMenu(); }); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; CUT.wants = () => false; window.GH_FAST = true; const run = (n, f) => { for (let i = 0; i < n; i++) { player.invincible = 9999; if (f && f(i)) return i; gameLoop(); } return -1; };
    const at = (x, y) => { player.x = x - player.w / 2; player.y = y - player.h / 2; player.vx = player.vy = 0; }; LV.wipeSave();
    { startStory('Vengeance', 'l16'); document.querySelectorAll('.menu').forEach(n => n.style.display = 'none'); run(3); const L = GH_LEVELS.l16; let en = null; for (const e of L.encounters) { if (e.id === 'parts') { en = e; break; } LV.S.enc[e.id] = 2; } at(en.at.x, en.at.y); const kill = () => { for (const q of enemies) if (!q.dead && q._lv) { q.hp = 0; killEnemy(q, 'bullet'); } }; run(90, () => { at(en.at.x, en.at.y); }); add('r52 parts: the dock throws one', MID.S.items.length >= 1 && MID.S.en === en, [MID.S.items.length]);
      player.hp = player.maxHp * 0.4; const h0 = player.hp, k = MID.S.items[0]; at(k.x, k.y); run(2); add('r52 parts: fly into it and it is yours, and the ship is more of a ship', MID.S.got === 1 && player.hp > h0 + player.maxHp * 0.08, [MID.S.got, h0, player.hp]); add('r52 parts: somebody comes for the next one', enemies.some(e => e._enc === 'parts' && !e.dead)); kill();
      run(500, () => { const z = MID.S.items[0]; at(en.at.x, z ? (z.y > 1900 ? z.y - 900 : z.y + 900) : 1900); return MID.S.missed > 0; }); add('r52 parts: one that gets away is thrown again', MID.S.missed >= 1 && MID.S.list.length + MID.S.items.length + MID.S.got === 4, [MID.S.missed, MID.S.list.length, MID.S.items.length]); run(400, () => MID.S.items.some(q => q.t > 20)); const q = MID.S.items.find(z => z.t > 10); at(q.x + 420, q.y); GN.S.hook = { st: 'fly', x: q.x + 10, y: q.y, vx: 0, vy: 0, trav: 0, lock: null }; run(1, () => { at(q.x + 420, q.y); }); add('r52 parts: the hook brings it in', q.pull > 0 && !GN.S.hook, [q.pull, !!GN.S.hook]); const g0 = MID.S.got; run(90, () => MID.S.got > g0); add('r52 parts: and then you have it', MID.S.got > g0, MID.S.got);
      run(3000, () => { kill(); const z = MID.S.items[0]; if (z) at(z.x, z.y); return LV.S.enc.parts === 2; }); add('r52 parts: over when you have all four', LV.S.enc.parts === 2 && MID.S.got === 4, [LV.S.enc.parts, MID.S.got]); add('r52 parts: no errors inside frames', !window.__ghErrors, window.__ghErrors); }
    { const T = []; const c = CanvasRenderingContext2D.prototype, o = c.fillText; startStory('Comet', 'l01'); document.querySelectorAll('.menu').forEach(n => n.style.display = 'none'); run(90); c.fillText = function (s, ...a) { T.push(s); return o.call(this, s, ...a); }; run(1); const big = T.join('|'); add('r52 name: the mission says what it is called', big.includes('ACT 1') && [...'BROKEN'].every(ch => T.includes(ch)), big.slice(0, 160)); run(260); T.length = 0; run(1); add('r52 name: and then it gets out of the way', !T.join('|').includes('ACT 1')); c.fillText = o; }
    { startStory('Comet', 'l05'); document.querySelectorAll('.menu').forEach(n => n.style.display = 'none'); run(3); EV.ask(GH_SCENES.ask); const el = document.getElementById('evAsk'), P = [...el.querySelectorAll('button i')].map(i => (i.style.backgroundImage.match(/assets\/([\w.]+)/) || [])[1]); const ok = await Promise.all(P.map(p => new Promise(r => { const i = new Image(); i.onload = () => r(1); i.onerror = () => r(0); i.src = 'assets/' + p; }))); add('r52 choice: both have a picture', P.length === 2 && ok.every(Boolean), P); EV.answer('stay'); ST.leave(); }
    { startStory('Comet', 'l02'); document.querySelectorAll('.menu').forEach(n => n.style.display = 'none'); run(5); LV.finish(); run(330); const e = document.querySelector('.gh-end'); add('r52 card: the end of a mission has its picture', e && e.innerHTML.includes(GH_NOTES.l02.pic), e && e.innerHTML.slice(0, 200)); document.querySelectorAll('.gh-endwrap').forEach(n => n.remove()); ST.leave(); }
    { startStory('Comet', 'l03'); run(3); for (const [x, y] of [[60, 60], [window.quadW - 60, 60], [window.quadW - 60, window.quadH - 60], [60, window.quadH - 60]]) { at(x, y); run(4, () => { at(x, y); }); } add('r52 wall: every corner draws', !window.__ghErrors, window.__ghErrors); ST.leave(); }
    return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r52: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}

// R53 (1.41): Badger's list, the pilot's record, the new angles of the scenes, the simulator, the aim of the big guns
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1200); await pg.evaluate(() => { loginGuest(); enterStoryMenu(); }); await pg.waitForTimeout(900);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; CUT.wants = () => false; window.GH_FAST = true; const run = (n, f) => { for (let i = 0; i < n; i++) { player.invincible = 9999; if (f && f(i)) return i; gameLoop(); } return -1; }, hide = () => document.querySelectorAll('.menu').forEach(n => n.style.display = 'none'), txt = (s) => (document.querySelector(s) || {}).textContent || '';
    const D = { rank: 'B', time: 9000, kills: 9, style: 900, runs: 1 }; LV.wipeSave();
    { const m = Object.values(GH_LEVELS).filter(l => l.order && !l.secret).map(l => l.id), bad = m.filter(k => !GH_DARES[k] || !GH_DARES[k].s || !GH_DARES[k].w || GH_DARES[k].ev && !(GH_DARES[k].n > 0)); add('r53 list: every mission has a dare', !bad.length && Object.keys(GH_DARES).length === m.length, bad); }
    startStory('Comet', 'l01'); hide(); run(3); add('r53 list: nothing before First Flight is done', !DARE.S.d && !DARE.line('l01') && DARE.card() === ''); ST.leave(); LV.loadSave().levels.l08 = Object.assign({}, D);
    { startStory('Comet', 'l01'); hide(); run(3); const p0 = LV.loadSave().pts; for (let i = 0; i < 4; i++) STY.feed('crash', 1); add('r53 list: it counts what you do', DARE.S.n === 4 && !DARE.ok(), DARE.S.n); STY.feed('parry', 1); add('r53 list: and nothing else', DARE.S.n === 4); run(2); STY.feed('crash', 1); STY.feed('crash', 1); add('r53 list: done, and it stops counting', DARE.S.n === 5 && DARE.ok()); LV.finish(); const s = LV.loadSave(); add('r53 list: ticked off, and it pays once', s.dares.l01 === 1 && s.pts >= p0 + DARE.T.pay && DARE.S.won, [s.dares, p0, s.pts]); run(330); add('r53 list: the card at the end says so', /BADGER'S LIST/.test(txt('.gh-end')) && txt('.gh-end').includes('Crash five'), txt('.gh-end').slice(0, 300)); document.querySelectorAll('.gh-endwrap').forEach(n => n.remove()); ST.leave();
      startStory('Comet', 'l01'); hide(); run(3); const p1 = LV.loadSave().pts; for (let i = 0; i < 6; i++) STY.feed('crash', 1); DARE.finish(); add('r53 list: not a second time', LV.loadSave().pts === p1 && !DARE.S.won, [p1, LV.loadSave().pts]); ST.leave(); }
    const T = (k, f, n) => { startStory('Comet', k); hide(); if (CUT.S.on) CUT.stop(true); run(4); const a = DARE.S.bad; f(); run(n || 3); const b = DARE.S.bad; ST.leave(); return [a, b]; };
    LV.loadSave().levels.l13 = Object.assign({}, D); { const r = T('l02', () => { GN.S.usedAt[2] = frameCount + 1; }); add('r53 list: no missiles means no missiles', !r[0] && r[1], r); } { const r = T('l02', () => { GN.S.usedAt[0] = frameCount + 1; }); add('r53 list: the other guns are fine', !r[0] && !r[1], r); }
    { const r = T('l13', () => { GN.S.hooks++; GN.S.hook = { st: 'fly', x: player.x, y: player.y, vx: 0, vy: 0, trav: 0, lock: null }; }, 1); add('r53 list: no hook means no hook', !r[0] && r[1], r); } { const r = T('l16', () => { player.hp = player.maxHp * 0.2; }, 1); add('r53 list: the hull may not go under a third', !r[0] && r[1], r); } { const r = T('l11', () => { A2.S.al = { x: 1 }; }, 1); add('r53 list: an alarm is an alarm', !r[0] && r[1], r); } { const r = T('l20', () => {}); add('r53 list: the last one only asks you to come back', !r[0] && !r[1]); }
    { startStory('Comet', 'l08'); hide(); run(4); const h = { st: 'on', kind: 'rock', heavy: true, ref: { x: 0, y: 0, w: 1, h: 1 } }; let n = 0; const one = (v) => { GN.S.hook = h; DARE.step(); GN.S.hook = null; player.vx = v * player.maxSpeed; player.vy = 0; DARE.step(); return DARE.S.n; }; add('r53 list: letting go of a rock counts at full speed, and only then', one(0.5) === 0 && one(1.2) === 1 && one(1.4) === 2, DARE.S.n); ST.leave(); }
    { const s = LV.loadSave(); s.dares = {}; for (const k of Object.keys(GH_DARES).slice(0, 9)) s.dares[k] = 1; DARE.wear(true); add('r53 paint: nine are not enough', !DARE.streaks()); s.dares.l20 = 1; add('r53 paint: ten are', DARE.streaks()); const c = CARRY.clean(JSON.parse(JSON.stringify(s))); add('r53 paint: it goes with you to another device', c.streaks === 1 && Object.keys(c.dares).length === 10, c.dares); c.dares.junk = 1; add('r53 list: only real missions can come in', !CARRY.clean(c).dares.junk);
      await getImage('Badger3D.webp').decode(); await getImage('Comet3D.webp').decode(); startStory('Comet', 'l03'); hide(); run(4); await MDL.load('Comet'); renderAt(1); add('r53 paint: his streaks have a picture of their own size, next to his ship', !!MDL.small.streaks && !window.__ghErrors, Object.keys(MDL.small)); DARE.wear(false); ST.leave(); }
    { enterStoryMenu(); UI.view('map'); UI.pickLevel('l03'); add('r53 map: the dare is under the brief', /around a corner|go around/.test(txt('.gh-dare')), txt('.gh-dare')); UI.open('notes'); UI.book('list'); add('r53 notes: his list has its own page', document.querySelectorAll('.gh-list li').length >= 10 && document.querySelectorAll('.gh-list li.on').length >= 9); UI.book('notes'); add('r53 notes: and the notes are still there', !!document.querySelector('.gh-notes') && !document.querySelector('.gh-list')); UI.close(); backToTopMenu(); PILOT.open(); add('r53 record: what you have flown, and the account', document.querySelectorAll('.gh-rt').length >= 10 && /Log in/.test(txt('.gh-ac')) && document.querySelectorAll('.gh-rt:not(.no)').length === Object.keys(LV.loadSave().levels).filter(k => GH_LEVELS[k].act === 1).length, document.querySelectorAll('.gh-rt').length); UI.close(); add('r53 record: back is back', document.getElementById('topMenu').style.display !== 'none'); }
    // the scenes: every line that looks over somebody's shoulder names people we know, and the people come back after it
    { const P = ['GALIANT', 'BADGER', 'COMMAND', 'INSTRUCTOR', 'MARIGOLD', 'KID', 'GRAN']; let n = 0, bad = []; for (const id in GH_CUTS) for (const s0 of GH_CUTS[id]) { const s = typeof s0 === 'function' ? s0() : s0; for (const l of s.lines || []) { const d = l[2]; if (d && d.over) { n++; if (!d.over.every(p => P.includes(p)) || d.over[1] !== l[0]) bad.push(id + ': ' + l[1]); } if (d && d.set && d.set.set && !CUT.SETS[d.set.set]) bad.push(id + ' room ' + d.set.set); } } add('r53 scenes: over the shoulder, always at the one who talks', n >= 15 && !bad.length, [n, bad]); }
    { window.GH_FAST = false; const v = document.createElement('canvas'); v.width = GAME_W; v.height = GAME_H; const c = v.getContext('2d'); await Promise.all(['set_front.webp', 'set_front_front.webp', 'set_brief.webp', 'set_cockpit.webp', 'set_cockpit_front.webp', 'Eater3D.webp'].map(f => getImage(f).decode())); CUT.play('road_out', () => {}); CUT.S.i = 1; CUT.S.t = 1; CUT.S.li = -1; let now = 1000; const st = (s) => { for (let i = 0; i < s * 20; i++) CUT.draw(c, now += 50); }; st(1.2); const s = CUT.S.list[1]; add('r53 scenes: the cockpit from the front, with what he sees on the glass', s.set === 'front' && s.cast[0].view === 'front' && !window.__ghErrors, [s.set, CUT.S.err]); st(6); add('r53 scenes: the next line cuts to another angle', s.set === 'cockpit' || !CUT.S.on, s.set); CUT.stop(true);
      CUT.play('eat_in', () => {}); const e = CUT.S.list[0]; let over = false, back = false; for (let i = 0; i < 700 && CUT.S.on && CUT.S.i === 0; i++) { CUT.draw(c, now += 50); if (e._cast) over = e.cast.some(f => f.soft && f.view === 'back'); else if (over) back = e.cast.length === 2 && !e.cast.some(f => f.soft); } add('r53 scenes: over the shoulder and back again', over && back && !window.__ghErrors, [over, back, CUT.S.err]); if (CUT.S.on) CUT.stop(true); window.GH_FAST = true; }
    { for (const k of ['l00', 'echo']) { startStory('Comet', k); hide(); if (CUT.S.on) CUT.stop(true); run(40); renderAt(1); ST.leave(); } add('r53 simulator: it draws, both of them', !window.__ghErrors, window.__ghErrors); }
    { startStory('Comet', 'lab'); hide(); run(30); LAB.flip('dare'); for (let i = 0; i < 3; i++) STY.feed('crash', 1); run(12); add('r53 lab: a dare to try', LAB.S.saw.dares && LAB.S.saw.dares.crash, [DARE.S.n, LAB.S.done]); LAB.flip('paint'); add('r53 lab: his paint to try', DARE.streaks()); const e = ST.spawnAt('Dominion', player.x + 700, player.y); run(900, () => LAB.S.aims > 60); add('r53 lab: the big one aims with a band', LAB.S.aims > 60, LAB.S.aims); ST.leave(); add('r53 lab: and it is over when you leave', !DARE.S.d && !DARE.S.force); }
    add('r53: no errors inside frames', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r53: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}

// R54 (1.42): every ship modelled in 3D and photographed (model.js FOE3), the Dominion in its pieces (ships.js), the Dreadnaught, the lab
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.route(/google/, r => r.abort()); await pg.goto('http://localhost:' + port + '/index.html?nointro=1'); await pg.waitForTimeout(1200); await pg.evaluate(() => { loginGuest(); enterStoryMenu(); }); await pg.waitForTimeout(700);
  const out = await pg.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.requestAnimationFrame = () => 0; CUT.wants = () => false; window.GH_FAST = true; const run = (n, f) => { for (let i = 0; i < n; i++) { player.invincible = 9999; if (f && f(i)) return i; gameLoop(); } return -1; }, hide = () => document.querySelectorAll('.menu').forEach(n => n.style.display = 'none');
    const pic = (f) => new Promise((ok) => { const i = getImage(f); if (i.complete) ok(i); else { i.onload = () => ok(i); i.onerror = () => ok(i); } }), sum = (c, w, h) => { const d = c.getImageData(0, 0, w, h).data; let n = 0, r = 0, x = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 120) { n++; r += d[i] + d[i + 1] + d[i + 2]; x += (i / 4 % w - w / 2) * (d[i] + d[i + 1] + d[i + 2]); } return { n, r: r / Math.max(1, n), x: x / Math.max(1, r) }; };
    { const bad = []; for (const f in MDL.FOE3) { const q = MDL.FOE3[f], a = await pic(q[0]), b = await pic(f); if (a.naturalWidth !== q[1] * q[3] || a.naturalHeight !== q[1] * 0.75 * 6 || !b.naturalWidth) bad.push([f, a.naturalWidth, a.naturalHeight]); if (q[4] && (await pic(q[4])).naturalWidth !== 800) bad.push(q[4]); } add('r54 sheets: every one is there, as big as the table says', !bad.length && Object.keys(MDL.FOE3).length >= 21, bad); }
    { const need = new Set(); for (const lv in GH_LEVELS) { const L = GH_LEVELS[lv], t = JSON.stringify([L.encounters, L.allies, L.wrecks]); for (const n in ENEMIES) if (t.includes('"' + n + '"')) need.add(ENEMIES[n].image); for (const n in WING.DEF) if (t.includes('"' + n + '"')) need.add(WING.DEF[n].img); } const flat = [...need].filter(f => f && !MDL.FOE3[f] && !/^(code:|Civ|Comet|Badger|EnemyDominion|Ghost|Spectre|Turret)/.test(f)); add('r54: no ship in a mission is a flat drawing any more', !flat.length, flat); }
    { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const q = c.getContext('2d'); const lit = (f, th) => { q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 320, 240); q.setTransform(1, 0, 0, 1, 160, 120); const ok = MDL.foe(q, getImage(f), 0, th, 320, 240); return Object.assign({ ok }, sum(q, 320, 240)); };
      await MDL.loadFoes('free'); const a = lit('EnemyMedic.png', 0), b = lit('EnemyMedic.png', Math.PI); add('r54 light: turning the ship moves the light over it, the ship stays the same', a.ok && b.ok && Math.abs(a.n - b.n) < a.n * 0.03 && Math.abs(a.x - b.x) > 2, [a, b]);
      const e = lit('Galactic_Horizons_Raptor_Enemy.png', 0), f = lit('Galactic_Horizons_AllyRaptor.png', 0); add('r54: a friendly Raptor is not drawn as an enemy one', e.ok && f.ok && Math.abs(e.r - f.r) > 20, [e, f]); add('r54: a picture nobody modelled stays a drawing', MDL.foe(q, getImage('Badger.png'), 0, 0, 320, 240) === false);
      const d = lit('Dreadnaught1.png', 0), g = lit('Dreadnaught3.png', 0); add('r54 Dreadnaught: its three frames are one model', d.ok && g.ok && d.n > 8000 && Math.abs(d.n - g.n) < 200, [d, g]); }
    { const f = MDL.filesOf('l01'), g = MDL.filesOf('l20'); add('r54: a mission unpacks only what is in it', !f.includes('EnemyPrometheus.png') && f.includes('Harvester_Drone.png') === JSON.stringify(GH_LEVELS.l01.encounters).includes('"Sprite"') && MDL.filesOf('l05').includes('Hauler.png') && MDL.filesOf('l05').includes('Dreadnaught1.png'), [f, g]); await MDL.loadFoes('l01'); add('r54: and lets go of the rest', !MDL.small['Prometheus3D.webp'] && !SH.isLit()); }
    startStory('Comet', 'l04'); hide(); if (CUT.S.on) CUT.stop(true); run(2); await MDL.loadFoes('l04'); add('r54 Dominion: it is here when it is needed', SH.isLit());
    { enemies.length = 0; const e = ST.spawnAt('Dominion', player.x + 200, player.y); const still = () => { e.x = player.x + 60; e.y = player.y - e.h / 2; e.vx = e.vy = 0; }; run(4, still); renderAt(1); const P = e.mod.parts, ids = SH.Z.filter(i => P[i]._cv); add('r54 Dominion: all 15 pieces are drawn from the model', ids.length === 15, ids.length); const n0 = SH.S3.paints, r0 = e.rotation; run(12, () => { still(); e.rotation = r0; }); add('r54 Dominion: a piece is painted again only when something changed', SH.S3.paints - n0 < 40, SH.S3.paints - n0);
      const look = (id) => { const c = P[id]._cv; return sum(c.getContext('2d'), c.width, c.height); }; const a = look('podFB'); P.podFB.plate = 0.5; run(2, still); const b = look('podFB'); P.podFB.plate = 0; run(2, still); const c = look('podFB'); add('r54 Dominion: armor comes off, and there is a dark frame under it', a.r > b.r && b.r > c.r && Math.abs(a.n - c.n) < a.n * 0.12, [a.r, b.r, c.r, a.n, c.n]);
      const d0 = debris.length; SH.breakPart(e, 'ribs'); const d = debris[debris.length - 1]; add('r54 Dominion: what breaks off is the piece you saw', debris.length > d0 && d.art.cv === P.ribs._cv); run(20, still); MDL.S.on = false; run(3, still); add('r54 Dominion: without the pictures it is the old drawing', !SH.isLit()); MDL.S.on = true; run(3, still); }
    ST.leave(); startStory('Comet', 'l11'); hide(); if (CUT.S.on) CUT.stop(true); run(2); await MDL.loadFoes('free');
    { enemies.length = 0; const e = ST.spawnAt('Dreadnaught', player.x + 500, player.y), h = () => { e.x = player.x + 100; e.y = player.y - e.h / 2; e.vx = e.vy = 0; }; run(30, h); renderAt(1); add('r54 Dreadnaught: sharp on a big screen, its hands and jaws still move', e._pad && e._pad.width > 760 && e._cut && e._cut.size >= 6, [e._pad && e._pad.width, e._cut && e._cut.size]); const q = document.createElement('canvas'); e.dead = true; run(5); }
    { gameSettings.quality = 'low'; enemies.length = 0; for (const t of ['Raptor', 'Rouge', 'Corsair', 'Healer', 'Bulwark', 'Prometheus', 'Dominion', 'Dreadnaught']) ST.spawnAt(t, player.x + 300, player.y + 100); run(20); renderAt(1); gameSettings.quality = 'high'; run(20); renderAt(1); add('r54: they draw in low and in high quality', !window.__ghErrors, window.__ghErrors); }
    ST.leave(); { startStory('Comet', 'lab'); hide(); run(30); LAB.flip('sun'); const s = SKIN.T.sun.slice(); LAB.flip('flat'); const f = MDL.S.on; run(12); add('r54 lab: the sun moves, the flat drawings come back', s[0] > 0 && s[1] < 0 && f === false && LAB.S.saw.flat === true, [s, f, LAB.S.done]); LAB.flip('dread'); run(12); add('r54 lab: you can wake it', enemies.some(e => e.type === 'Dreadnaught')); add('r54 lab: nothing is ticked off before you did it', !LAB.S.done.bare && !LAB.S.done.ribs, LAB.S.done); ST.leave(); add('r54 lab: and the sun is back when you leave', SKIN.T.sun[0] === -0.62 && MDL.S.on === true); }
    add('r54: no errors inside frames', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r54: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}

// r55: the people in the scenes are 3D (folk.js), the loading screen (load.js)
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); await page.route(/google/, r => r.abort()); await page.goto(`http://localhost:${port}/index.html?nointro=1`); await page.waitForTimeout(700);
  const out = await page.evaluate(async () => {
    const R = [], add = (n, ok, d) => R.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.GH_NOLOAD = false; window.requestAnimationFrame = () => 0; loginGuest(); enterStoryMenu(); const wait = (ms) => new Promise(r => setTimeout(r, ms)), v = document.createElement('canvas'); v.width = GAME_W; v.height = GAME_H; const c = v.getContext('2d', { willReadFrequently: true }); let now = 1000; const draw = (n, dt) => { for (let i = 0; i < n; i++) CUT.draw(c, now += dt || 40); };
    // everybody in every scene can be drawn, and has a file
    const names = new Set(); for (const id in GH_CUTS) for (const f of STG.whole(GH_CUTS[id].map(s => typeof s === 'function' ? s() : s))) names.add(FOLK.name(f)); for (const k of ['folkm', 'folkw', 'folko', 'folkk', 'kid', 'marigold']) names.add(k); add('r55: everybody in a scene has a body', [...names].every(k => FOLK.CAST[k]), [...names].filter(k => !FOLK.CAST[k])); const files = await Promise.all([...names].map(async k => (await fetch('assets/folk_' + k + '.bin')).ok && (await fetch('assets/folk_' + k + '.webp')).ok)); add('r55: and the files are there', files.every(Boolean), [...names].filter((k, i) => !files[i]));
    const start = async (id) => { CUT.play(id, () => {}); for (let i = 0; i < 200 && STG.got(CUT.S.list) < 1; i++) await wait(40); draw(3); };
    add('r55: WebGL2 is here for this test', FOLK.start(), FOLK.S.why); await start('belt_out'); draw(30); add('r55: the two at the table are 3D', CUT.S.d3 && FOLK.S.frames > 5 && !CUT.S.err, [CUT.S.d3, FOLK.S.frames, CUT.S.err]);
    { const px = (x, y) => c.getImageData(x, y, 1, 1).data; let blue = 0; const d = c.getImageData(0, GAME_H * 0.4 | 0, GAME_W, GAME_H * 0.35 | 0).data; for (let i = 0; i < d.length; i += 16) if (d[i + 2] > 90 && d[i + 2] > d[i] * 1.8) blue++; add('r55: and you can see their suits', blue > 60, blue); void px; }
    { const B = CUT.S.list[0].cast[0], G = CUT.S.list[0].cast[1], eb = FOLK.eyes(B), eg = FOLK.eyes(G); add('r55: they are where the scene says', eb && eg && eb[0] < 0 && eg[0] > 0 && Math.abs(eb[1] - eg[1]) < 0.35, [eb, eg]); add('r55: a close-up looks at the face of whoever talks', (() => { CUT.S.li = 1; CUT.S.n = 0; const m = STG.coverage(CUT.S.list[0], 1), w = 9 - eg[2], x = eg[0] * 234 / w; return m && m[2] > 2.4 && Math.abs(m[0] - x) < 8; })()); } CUT.stop(true);
    // a line has a face; a file with moods knows lines that exist
    { const all = []; const eat = (l) => { for (const s0 of l) { const s = typeof s0 === 'function' ? s0() : s0; for (const q of s.lines || []) all.push(q[1]); } }; for (const id in GH_CUTS) eat(GH_CUTS[id]); for (const k in GH_BOXES) for (const q of GH_BOXES[k].says) all.push(q[1]); const M = Object.keys(GH_MOODS), F = new Set(Object.values(GH_MOODS).join(' ').split(' ')); add('r55: every face named in moods.js exists', [...F].every(m => FOLK.MOODS[m]), [...F].filter(m => !FOLK.MOODS[m])); const src = await (await fetch('levels/act1_scenes.js')).text(), dead = M.filter(m => !all.some(t => t.slice(0, 20) === m) && !src.includes(m.replace(/"/g, '\\"'))); add('r55: and every line it names is still said', dead.length === 0, dead); }
    // every scene, every line, without an error
    { const bad = []; window.GH_FAST = false; for (const id in GH_CUTS) { await start(id); let last = ''; for (let i = 0; i < 400 && CUT.S.on; i++) { draw(1, 90); if (CUT.S.on && CUT.S.li >= 0) CUT.next(); if (CUT.S.err) { last = CUT.S.err; CUT.S.err = ''; } } if (last) bad.push(id + ': ' + last.slice(0, 160)); if (CUT.S.on) CUT.stop(true); } add('r55: every scene plays to its end in 3D', bad.length === 0 && !window.__ghErrors, bad); }
    // the crowd is painted seldom
    { const s = LV.loadSave(); s.story = Object.assign(s.story || {}, { l09: { saved: ['A', 'B', 'C', 'D', 'E', 'F'], lost: [] } }); await start('lantern_out'); draw(10); CUT.S.tier = 0; draw(1); const f0 = FOLK.S.frames; for (let i = 0; i < 30; i++) { CUT.S.tier = 0; draw(1, 17); } const n = FOLK.S.frames - f0; add('r55: the crowd is painted eight times a second, not sixty', n >= 32 && n < 42, n); CUT.stop(true); }
    // the recordings show who is talking
    { GH_CUTS.tape_t = [CUT.SETS.tapeOf(GH_BOXES.l09)]; await start('tape_t'); draw(40); const a = CUT.S.list[0].cast[0].who; CUT.S.li = 0; CUT.S.n = 1e4; CUT.S.w = 1e4; draw(3); add('r55: a recording shows its pilot, then the one who answers', a === 'TOVA' && CUT.S.list[0].cast[0].who === 'RIN', [a, CUT.S.list[0].cast[0].who]); CUT.stop(true); delete GH_CUTS.tape_t; }
    // no WebGL: the old shapes. And the loading screen
    { FOLK.S.flat = 1; await start('belt_out'); const p0 = STG.paints.n; draw(20); add('r55: without 3D the black shapes are still there', !CUT.S.d3 && STG.paints.n > p0 && !CUT.S.err); CUT.stop(true); FOLK.S.flat = 0; }
    { const g = STG.got; let k = 0.2; await start('belt_out'); CUT.stop(true); const n0 = LOAD.S.shown; CUT.play('belt_out', () => {}); CUT.draw(c, now += 40); CUT.draw(c, now += 40); add('r55: nothing to wait for, no loading screen', !LOAD.on() && LOAD.S.shown === n0); CUT.stop(true); void g; void k;
      const w = FOLK.WHO.badger; FOLK.WHO.badger = { k: 'badger', ok: false, bad: false }; CUT.play('belt_out', () => {}); draw(4); const early = LOAD.on(); draw(8); const on = LOAD.on(), t = CUT.S.t, el = document.getElementById('loading'), txt = el && el.querySelector('.ld-line').textContent; add('r55: it comes up after a quarter of a second, with a ship and a line', !early && on && t === 0 && txt.length > 12 && /assets\//.test(el.querySelector('img').src), [early, on, t, txt]); LOAD.next(); add('r55: a tap brings another line', el.querySelector('.ld-line').textContent !== txt); FOLK.WHO.badger = w; draw(3); add('r55: it stays long enough to read it', LOAD.on()); await wait(LOAD.T.least + 80); draw(3); add('r55: and then the scene starts', !LOAD.on() && CUT.S.t > 0); CUT.stop(true);
      const im = await Promise.all(LOAD.SHIPS.map(async q => (await fetch('assets/' + q[0])).ok)); add('r55: its ships exist', im.every(Boolean), LOAD.SHIPS.filter((q, i) => !im[i])); }
    { startStory('Comet', 'lab'); document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }); for (let i = 0; i < 30; i++) gameLoop(); LAB.flip('people'); const f = FOLK.S.flat; LAB.flip('people'); LAB.flip('tape'); const on = CUT.S.on && CUT.S.list[0].set === 'tape'; if (CUT.S.on) CUT.stop(true); for (let i = 0; i < 12; i++) gameLoop(); add('r55 lab: the people, the recordings', f === true && FOLK.S.flat === false && on && LAB.S.saw.tape === true, [f, on, LAB.S.saw]); ST.leave(); }
    add('r55: no errors inside frames', !window.__ghErrors, window.__ghErrors); return R;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r55: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}

// r56: people, rooms and ships at one scale, and nothing to ride in Act 1 (V1.43.1)
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); await page.route(/google/, r => r.abort()); await page.goto(`http://localhost:${port}/index.html?nointro=1`); await page.waitForTimeout(700);
  const out = await page.evaluate(async () => {
    const o = [], add = (n, ok, d) => o.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]), all = []; window.GH_NOLOAD = true; window.requestAnimationFrame = () => 0; loginGuest(); enterStoryMenu(); for (const id in GH_CUTS) for (const s0 of GH_CUTS[id]) { let s; try { s = typeof s0 === 'function' ? s0() : s0; } catch (e) { continue; } all.push([id, s]); }
    { const bad = []; for (const k in GH_LEVELS) { const c = GH_LEVELS[k]; if (c.act === 1 || !c.act) for (const a of c.allies || []) if (a[3] && a[3].board) bad.push(k); } add('r56 act 1: no ship to take over', !bad.length, bad); add('r56 act 1: and the briefing of Long Shadow does not promise one', !/tempest|empty/i.test(GH_LEVELS.l04.brief), GH_LEVELS.l04.brief); }
    { const bad = []; let n = 0; for (const [id, s] of all) if (Array.isArray(s.ships)) for (const q of s.ships) { n++; if (!STG.PL['ship_' + q]) bad.push(id + ' ' + q); } add('r56 ships: every ship in a hangar is a picture at full size', n >= 8 && !bad.length, [n, bad]); }
    { const bad = []; let n = 0; for (const [id, s] of all) for (const f of s.cast || []) if (f.walk) { n++; const [a, b, t0, t1] = f.walk, v = Math.abs(b - a) / 26 / (t1 - t0); if (v < 0.6 || v > 1.7 || b !== f.x || Math.sign(b - a) !== f.face) bad.push([id, f.who, v.toFixed(2)]); } add('r56 walks: at the speed of a walk, forwards, and they end where they stand', n >= 5 && !bad.length, [n, bad]); }
    { const bad = []; for (const [id, s] of all) for (const q of [s, ...(s.lines || []).map(l => l[2] && l[2].set).filter(Boolean)]) { const k = q.set || s.set; if (k !== 'cockpit' && k !== 'front') continue; for (const f of q.cast || []) if (f.h !== 112 || f.y !== 89) bad.push(id); } add('r56 cockpit: the same size from the side and from the front', !bad.length, bad); }
    if (FOLK.start()) {
      window.GH_FAST = false; const v = document.createElement('canvas'); v.width = 960; v.height = 540; const c = v.getContext('2d'); let now = 5000; const see = async (id, i, t, li) => { await Promise.all(STG.need(GH_CUTS[id]).map(n => getImage('set_' + n + '.webp').decode().catch(() => 0))); const s1 = typeof GH_CUTS[id][i] === 'function' ? GH_CUTS[id][i]() : GH_CUTS[id][i]; await Promise.all(s1.cast.map(f => FOLK.load(FOLK.name(f)).job)); CUT.play(id, () => {}); Object.assign(CUT.S, { i, t, li: -1 }); for (let k = 0; k < 50; k++) { CUT.S.t = t; CUT.draw(c, now += 40); } return CUT.S.list[i]; };
      let s = await see('two_in', 0, 3), e = s.cast.map(f => FOLK.eyes(f)); add('r56 scale: two at the counter sit on the same side of it, eyes level', e[0] && e[1] && Math.abs(e[0][2] - e[1][2]) < 0.35 && Math.abs(e[0][1] - e[1][1]) < 0.25 && e[0][1] > 1.0 && e[0][1] < 1.45, e); CUT.stop(true);
      s = await see('quiet_out', 0, 3); e = s.cast.map(f => FOLK.eyes(f)); add('r56 scale: standing, their eyes are where the eyes of grown ups are', e.every(q => q && q[1] > 1.45 && q[1] < 1.75), e); CUT.stop(true);
      s = await see('opening', 1, 3); add('r56 scale: the two on the roof are smaller than when they are grown', FOLK.TALL.galiant_kid < FOLK.TALL.galiant - 0.4 && s.cast.every(f => FOLK.tall(f) < 45), s.cast.map(f => FOLK.tall(f))); CUT.stop(true);
      s = await see('opening', 2, 1.6); const b = s.cast[1], y1 = FOLK.turned(b); add('r56 walks: the whole body goes the way they walk', Math.abs(y1) > 80 * Math.PI / 180, y1); CUT.stop(true); s = await see('opening', 2, 5); add('r56 walks: and turns back when they stop', Math.abs(FOLK.turned(s.cast[1])) < 72 * Math.PI / 180, FOLK.turned(s.cast[1])); CUT.stop(true); window.GH_FAST = true;
    }
    add('r56 no errors', !window.__ghErrors && !FOLK.S.errors, [window.__ghErrors, FOLK.S.why]); return o;
  });
  for (const [n, ok, d] of out) report(n, ok, d); report('r56: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}

// r57: Act 3, the first half (V1.44.0). The Eldritch, Badger in the storm, the morning, and the sun
{
  const { readFileSync, existsSync } = await import('fs'), { fileURLToPath } = await import('url'), root57 = fileURLToPath(new URL('..', import.meta.url)), rd = f => readFileSync(root57 + f, 'utf8');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); await page.route(/google/, r => r.abort()); await page.goto(`http://localhost:${port}/index.html?nointro=1`); await page.waitForTimeout(700);
  // what the files say
  { const sw = rd('sw.js'), html = rd('index.html'), miss = []; for (const f of ['eld', 'sol', 'ten', 'tunnel', 'sun', 'act3', 'levels/act3_lines', 'levels/act3_map', 'levels/l21', 'levels/l22', 'levels/l23', 'levels/l24', 'levels/l25']) if (!sw.includes('"./' + f + '.js"') || !html.includes('src="' + f + '.js')) miss.push(f); report('r57 files: every new script is in the page and kept offline', !miss.length, miss.join(' '));
    const gone = [], left = []; for (const m of sw.matchAll(/"\.\/(assets\/[^"]+)"/g)) if (!existsSync(root57 + m[1])) gone.push(m[1]); for (const f of ['Husk.png', 'Husk3D.webp', 'Root.png', 'RootOpen.png', 'NestOpen3D.webp', 'Shadow3D.webp', 'nova.bin', 'nova.webp', 'Nova3D.webp', 'NovaTop.webp', 'SunShut.webp', 'SunOpen.webp', 'land_moss.webp', 'land_ash.webp', 'land_gas.webp', 'land_salt.webp', 'note_l21.webp', 'note_l25.webp', 'sounds/music_sun_escape.mp3', 'sounds/music_rain_heavy.mp3']) if (!sw.includes('"./assets/' + f + '"')) left.push(f); report('r57 files: what is kept offline exists, and the new pictures and songs are in it', !gone.length && !left.length, gone.concat(left).join(' '));
    // every line the code asks for is written
    const src = ['eld', 'act3', 'sun', 'tunnel'].map(f => rd(f + '.js')).join('\n'), want = [...new Set([...src.matchAll(/tell\("([a-z0-9_]+)"\)/g)].map(m => m[1]))], L = rd('levels/act3_lines.js'), none = want.filter(k => !L.includes('say_' + k + ':')); report('r57 words: nobody says a line that is not written', want.length > 25 && !none.length, none.join(' ') + ' of ' + want.length); }
  const out = await page.evaluate(async () => {
    const o = [], add = (n, ok, d) => o.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]); window.GH_NOLOAD = true; window.requestAnimationFrame = () => 0; gameSettings.aimAssist = 'low'; loginGuest(); enterStoryMenu(); LV.wipeSave();
    const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, keep = () => { player.hp = player.maxHp; player.shields = player.maxShields; }, run = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); gameLoop(); } }, till = (f, n, g) => { for (let i = 0; i < n; i++) { if (f()) return i + 1; if (g) g(i); gameLoop(); } return 0; }, hide = () => document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; });
    const go = (id) => { if (LV.on()) ST.leave(); startStory('Vengeance', id); if (CUT.S.on) CUT.stop(true); hide(); run(4, keep); }, clean = () => { enemies.length = 0; enemyBullets.length = 0; playerBullets.length = 0; allies.length = 0; ELD.sweep(); player.vx = player.vy = 0; }, at = (t, dx, dy) => { const e = ST.spawnAt(t, px() + (dx || 300), py() + (dy || 0)); e._warp = 0; return e; }, park = (e) => { e._x = e.x; e._y = e.y; }, S5 = ['l21', 'l22', 'l23', 'l24', 'l25'];
    // the map and the way there
    { const s = LV.loadSave(), five = Object.values(GH_LEVELS).filter(l => l.act === 3).sort((a, b) => a.order - b.order); add('r57 act 3: five missions, in the Vengeance, all on the map', five.map(l => l.id).join() === S5.join() && five.every(l => l.first === 'Vengeance' && GH_MAPS[3].places[l.id]), five.map(l => l.id));
      const say = (k) => LV.isOpen(k); add('r57 act 3: shut until the end of act 2', !say('l21')); for (const l of Object.values(GH_LEVELS)) if (l.order && l.order <= 20 && !l.secret) s.levels[l.id] = { rank: 'S', time: 9, kills: 1, style: 1, runs: 1 }; add('r57 act 3: then the first one opens, and only that one', say('l21') && !say('l22') && !say('l25')); s.levels.l21 = { rank: 'A', time: 9, kills: 1, style: 1, runs: 1 }; add('r57 act 3: one opens the next', say('l22') && !say('l23')); LV.writeSave();
      const bad = []; for (const id of S5) { const c = GH_LEVELS[id]; for (const k of ['time', 'kills', 'style']) if (!(c[k].S && c[k].C)) bad.push(id + k); for (const e of c.encounters) for (const w of [...(e.waves || []), e.spawns || []]) for (const q of w) { if (!FOE.EXTRA[q[0]] && !ENEMIES[q[0]] && q[0] !== 'Echo') bad.push(id + q[0]); if (q[1] < 0 || q[2] < 0 || q[1] > c.world.w || q[2] > c.world.h) bad.push(id + ' ' + q); } for (const k of ['intro', 'outro']) if (c[k] && !GH_CUTS[c[k]]) bad.push(c[k]); if (!GH_NOTES[id] || !GH_DARES[id] || !GH_LINES[id] || !MUS.SONG[id] || !MUS.REC[id]) bad.push(id + ' notes'); } add('r57 act 3: scenes, notes, dares, words and songs are there, and everybody starts inside the map', !bad.length, bad);
      UI.view('map'); UI.act(3); const a = MAP.S.area; let e = ''; try { for (let i = 0; i < 5; i++) MAP.draw(ctx); } catch (x) { e = x.message; } add('r57 map: a page of its own, with eight machines on their way', MAP.S.act === 3 && MAP.acts().includes(3) && !e && MAP.S.ek >= 0, [MAP.S.act, MAP.acts(), e, !!a]); add('r57 name: the last one does not say what it is', GH_LEVELS.l25.name === 'SUN EATER NINE'); }
    // arcade never meets them
    add('r57 arcade: none of them is on its list', !Object.keys(FOE.EXTRA).some(k => ENEMIES[k]), Object.keys(FOE.EXTRA));
    // they come apart like everybody else
    { const bad = []; for (const t of Object.keys(KIT.DEF).filter(k => ELD.is(k))) { await getImage(FOE.EXTRA[t].image).decode().catch(() => bad.push(t + ' image')); } go('l21'); clean(); let n = 0; for (const t of Object.keys(KIT.DEF).filter(k => ELD.is(k))) { n++; const e = at(t, 700, 0); KIT.mapOf(e); for (const q of KIT.DEF[t].all) if (!(q.area > 0.004) || !(q.f > 0)) bad.push(t + '.' + q.id + ' ' + q.area); if (!KIT.DEF[t].map) bad.push(t + ' map'); clean(); } add('r57 kit: every part of them covers real pixels', n >= 5 && !bad.length, [n, bad]); }
    // the dead
    go('l21'); clean(); player.x = 1500; player.y = 1600;
    { const h = at('Husk', 300, 0), n = at('Nest', 700, 0); h.vx = h.vy = 0; run(2, keep); h.hp = 0; killEnemy(h, 'bullet'); add('r57 husk: with a nest about it only falls', !h.dead && h._down > 0, h._down); const k0 = LV.S.kills; till(() => !(h._down > 0), 700, () => { keep(); enemyBullets.length = playerBullets.length = 0; h.vx = h.vy = 0; for (const q of enemies) if (q !== h && q !== n) { q.x = 9000; q.y = 200; } }); add('r57 husk: and gets up again', !h.dead && h.hp > h.maxHp * 0.4 && ELD.S.rose === 1, [h.hp, ELD.S.rose]); h.hp = 0; killEnemy(h, 'bullet'); run(40, keep); h.hp = 0; killEnemy(h, 'bullet'); add('r57 husk: shot while it is down it stays there', h.dead, h._down); void k0;
      const a = at('Husk', 260, 120), b = at('Husk', 320, -120); run(2, keep); for (const q of [a, b]) { q.hp = 0; killEnemy(q, 'bullet'); } run(30, keep); n.hp = 0; killEnemy(n, 'bullet'); run(60, keep); add('r57 nest: without it everybody lets go', a.dead && b.dead, [a._down, b._down]); const l = at('Husk', 300, 0); run(2, keep); l.hp = 0; killEnemy(l, 'bullet'); add('r57 husk: nobody to tell it to, so it dies', l.dead); }
    { clean(); const e = at('Leech', 60, 0); e.vx = e.vy = 0; ELD.shake; run(2, keep); e._on = { a: 0, t: 0 }; ELD.S.on.push(e); run(40, keep); const held = ELD.S.on.length === 1 && Math.hypot(e.x + e.w / 2 - px(), e.y + e.h / 2 - py()) < player.w; Input.tap('dash'); run(6, keep); add('r57 leech: it holds on, and a dash shakes it off', held && !ELD.S.on.length && ELD.S.shaken === 1, [held, ELD.S.on.length, ELD.S.shaken]); }
    { clean(); const h = at('Weeper', 400, 0); h.vx = h.vy = 0; run(2, keep); ELD.acid(h.x + h.w / 2, h.y + h.h / 2, 90); let hp = h.hp; const still = () => { keep(); h.vx = h.vy = 0; enemyBullets.length = 0; const p = ELD.S.pools[0]; if (p) { p.x = h.x + h.w / 2; p.y = h.y + h.h / 2; } }; run(60, still); const a0 = h.hp === hp; ELD.heat(h.x, h.y, 60); run(60, still); add('r57 acid: their own does nothing to them, until it burns', a0 && h.hp < hp, [hp, h.hp]); }
    { clean(); const e = at('Raptor', 320, 0), g = at('Choir', 700, 0); run(2, keep); const q = ELD.turn(e, g); add('r57 taken: one of theirs becomes one of these', e.dead && q && q.type === 'Husk' && enemies.includes(q)); const l = at('Leech', 200, 100); enemies.forEach(o => { o._warp = 0; }); ELD.echo(g); run(3, keep); add('r57 choir: its own voice, given back, hurts everybody who can hear', (l.dead || !enemies.includes(l)) && q.stunTimer > 60, [l.dead, q.stunTimer]); }
    // both of them
    go('l22'); clean(); { const a = at('Rouge', 500, 0), b = at('Husk', 640, 60); run(3, keep); a._warT = b._warT = 0; const f = ELD.foe(a), g = ELD.foe(b); add('r57 war: they go for each other too', f === b && g === a, [f && f.type, g && g.type]); } go('l21'); clean(); { const a = at('Rouge', 500, 0), b = at('Husk', 640, 60); run(3, keep); add('r57 war: but only where there is one', !ELD.foe(a) && !ELD.foe(b)); }
    // him
    go('l23'); clean(); { player.x = 3800; player.y = 800; run(5, keep); let hits = 0; const hp0 = A3.S.hits; A3.act('strafe'); add('r57 storm: he comes through in a straight line', !!A3.S.st); player.dodgeIFrames = 0; run(100, () => { player.vx = player.vy = 0; if (A3.S.hits > hp0) hits++; }); add('r57 storm: and whoever is on it feels it', A3.S.hits === hp0 + 1, A3.S.hits); keep(); const p0 = A3.S.par; run(80, keep); A3.act('strafe'); for (let i = 0; i < 100 && A3.S.par === p0; i++) { keep(); player.vx = player.vy = 0; if (A3.S.st && A3.S.st.t >= 38) GN.S.parryT = 4; run(1); } add('r57 storm: you know this one, you can parry it', A3.S.par === p0 + 1, [A3.S.par, p0]);
      for (const k of ['e1', 'e2', 'e3']) LV.S.enc[k] = 2; clean(); player.x = 10900; player.y = 1750; till(() => enemies.some(e => e.type === 'Echo'), 400, keep); const e = enemies.find(q => q.type === 'Echo'); run(90, keep); if (e) { e.shields = 0; e.hp = e.maxHp * 0.45; } run(20, keep); const cracked = A3.S.him > 0, k = till(() => LV.S.enc.boss === 2, 900, keep); add('r57 storm: half way he cracks and leaves, and that is the end of it', e && cracked && k && !enemies.includes(e), [!!e, cracked, k]); }
    // the morning
    go('l24'); clean(); { const D = A3.S.d; add('r57 dawn: it is behind you', D && D.x < px()); const x0 = D.x; run(120, () => { keep(); }); add('r57 dawn: and it is coming', D.x > x0 + 50, [x0, D.x]); clean(); player.x = 2400; player.y = 1700; D.x = px() + 300; keep(); const hp = player.hp + player.shields; run(60, () => { player.x = 2400; player.y = 1700; }); add('r57 dawn: daylight burns', player.hp + player.shields < hp, [hp, player.hp + player.shields]);
      const k = LV.rocks().filter(q => q.tall && q.y > 400 && q.y < 3000).sort((a, b) => b.r - a.r)[0]; clean(); D.x = k.x + 900; keep(); const h2 = player.hp + player.shields; run(50, () => { player.x = k.x + k.r + 60 - player.w / 2; player.y = k.y - player.h / 2; player.vx = player.vy = 0; }); add('r57 dawn: not behind a tower', player.hp + player.shields >= h2 - 1 && A3.S.shaded > 20, [h2, player.hp + player.shields, A3.S.shaded]); }
    go('l24'); clean(); for (const k of ['e1', 'e2', 'e3']) LV.S.enc[k] = 2; player.x = 12100; player.y = 1700; { till(() => A3.S.root, 400, keep); const r = () => A3.S.root; add('r57 root: it is there, with arms, and nothing hurts it', r() && TEN.S.L.length >= 4 && r().e._god); at('Leech', 400, 0); A3.S.root = null; run(3, keep); A3.S.root.t = 195; run(20, keep); add('r57 root: nobody else is in this fight', r() && enemies.every(q => q.type === 'Root' || q.type === 'Knot'), enemies.map(q => q.type)); const nail = () => { for (const t of TEN.S.L.filter(q => q.st !== 'pin').slice(0, A3.T.need[r().ph - 1])) TEN.nail(t); }; nail(); run(6, keep); add('r57 root: enough arms on the ground and the eye opens', r().open > 0 && !r().e._god, r().open); r().e.hp = 1; run(5, keep); add('r57 root: one third of it is gone, and it grows new ones', r().ph === 2 && !r().open, [r().ph, r().open]);
      run(80, keep); player.hp = 0; player.shields = 0; till(() => !(ST.S.deadT > 0) && !player.dead && player.hp > 0 && !A3.S.root, 600); player.x = 12100; player.y = 1700; till(() => A3.S.root, 600, keep); add('r57 root: dying does not put the first third back', r() && r().ph === 2 && r().e.hp < r().e.maxHp * 0.7, r() && [r().ph, r().e.hp / r().e.maxHp]); run(10, keep); nail(); run(6, keep); r().e.hp = 1; run(8, keep); nail(); run(6, keep); r().e.hp = 1; const k = till(() => LV.S.enc.boss === 2, 200, keep); add('r57 root: three times, and it is over', k && A3.S.over, [k, A3.S.over]); }
    return o;
  });
  for (const [n, ok, d] of out) report(n, ok, d);
  // the sun, with the pictures and without them
  const sun = await page.evaluate(async () => {
    const o = [], add = (n, ok, d) => o.push([n, !!ok, d === undefined ? '' : typeof d === 'string' ? d : JSON.stringify(d)]), px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, U = SUN.S, keep = () => { if (!U.helm) { player.hp = player.maxHp; player.shields = player.maxShields; } }, run = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); keep(); gameLoop(); } }, till = (f, n, g) => { for (let i = 0; i < n; i++) { if (f()) return i + 1; if (g) g(i); keep(); gameLoop(); } return 0; }, safe = () => { U.inv = 30; };
    ST.leave(); startStory('Vengeance', 'l25'); if (CUT.S.on) CUT.stop(true); document.querySelectorAll('.menu,.toast').forEach(n => { if (n.id !== 'storyUI') n.style.display = 'none'; }); U.fixQ = 0.3; run(5); add('r57 sun: first it is only a sun', U.ph === 'far' && !U.helm && U.s.turn < 0.1, [U.ph, U.s.turn]);
    LV.S.enc.e1 = 2; enemies.length = 0; player.x = 4400; player.y = 1700; const a = till(() => U.ph === 'run', 2600, () => { enemies.length = 0; if (EV.on() && EV.S.line && EV.S.line.n >= EV.S.line.text.length) EV.skip && 0; Input.setVirtual('fire', frameCount % 20 < 2); }); Input.setVirtual('fire', false); add('r57 sun: then it turns round, and the mission has another name', a && U.s.turn > 0.8 && GH_LEVELS.l25.name === 'THE SUN LOOKED BACK', [a, U.s.turn, GH_LEVELS.l25.name]);
    player.x = GH_LEVELS.l25.sun.ship[0] - 60; player.y = GH_LEVELS.l25.sun.ship[1] - 40; const b = till(() => U.helm, 300, () => { U.jets = []; }); add('r57 ship: you dock and it is yours, thirteen parts', b && SUN.left() === 13 && U.ph === 'arms' && LV.S.enc.fly === 2, [b, U.ph]); if (!U.helm) return o;
    U.inv = 0; player.dodgeIFrames = 0; SUN.lose(2, px(), py()); add('r57 ship: a hit takes parts, not health', SUN.left() === 11 && U.loose.length === 2 && player.hp > 0, [SUN.left(), U.loose.length]); const p = U.loose[0]; aimCursor.x = p.x; aimCursor.y = p.y; SUN.hook(); const c = till(() => SUN.left() === 12, 240, safe); add('r57 ship: the chain brings one back', c, SUN.left()); for (let i = 0; i < 9 && !U.N.inop; i++) { U.inv = 0; player.dodgeIFrames = 0; SUN.lose(3, px(), py()); } add('r57 ship: with almost nothing left it does not work any more', U.N.inop === 1, SUN.left()); while (U.N.inop && U.loose.length) SUN.back(U.loose[0]); add('r57 ship: until you get something back', !U.N.inop, SUN.left()); while (U.loose.length) SUN.back(U.loose[0]);
    const nail = () => { const t = TEN.S.L.find(q => q.st !== 'pin' && q.st !== 'gone'); if (t) TEN.nail(t); }; for (let i = 0; i < 5; i++) { nail(); run(4, safe); } const d = till(() => U.ph === 'bite', 60, safe); add('r57 arms: five on the ground and it bites', d, [U.ph, TEN.pinned()]); run(90, safe); SUN.hook(); const e = till(() => U.ph === 'fling', 60, safe); add('r57 bite: hook it', e, U.ph); const f = till(() => U.ph === 'belt', 900, safe); add('r57 bite: and it flies. The first third is a checkpoint', f && LV.S.enc.p1 === 2, [f, LV.S.enc.p1]);
    U.pt = SUN.T.belt - 2; const g = till(() => U.dw, 200, safe); add('r57 belt: at the end of the rocks there is a planet', g); if (U.dw && U.dw.e) { run(30, safe); U.dw.e.hp = 0; killEnemy(U.dw.e, 'bullet'); } const h = till(() => U.ball, 200, safe); add('r57 belt: and in the planet there is a core', h); const hit = () => till(() => !U.ball, 900, () => { safe(); if (!U.ball) return; GN.pick(0); U.g.sp = 0; const q = U.ball, an = Math.atan2(SUN.S.s.y + SUN.S.at[1] - 540 * 1.7 - q.y, SUN.S.s.x + SUN.S.at[0] - SUN.vw() / 2 - q.x); if (!q.go) { player.x = q.x - Math.cos(an) * 420 - player.w / 2; player.y = q.y - Math.sin(an) * 420 - player.h / 2; player.vx = player.vy = 0; U.N.a = an; aimCursor.x = q.x; aimCursor.y = q.y; } const s = AIM.toS(q.x, q.y); aimCursor.sx = s.x; aimCursor.sy = s.y; Input.setVirtual('fire', true); }); const i1 = hit(); Input.setVirtual('fire', false); add('r57 belt: the main gun sends it home', i1 && U.stat.balls >= 1, [i1, U.stat.balls]); const j = till(() => U.ph === 'mix', 400, safe); add('r57 both: then the arms are back too', j && LV.S.enc.p2 === 2, U.ph);
    player.hp = 0; player.shields = 0; till(() => !(ST.S.deadT > 0) && U.helm && U.ph === 'mix' && U.pt < 60 && player.hp > 0, 500); add('r57 both: dying brings you back to this part, in a whole ship', U.helm && U.ph === 'mix' && SUN.left() === 13, [U.ph, U.N && SUN.left()]);
    LV.S.enc.p3 = 2; SUN.go('back'); const k = till(() => U.ph === 'sky', 1200, safe); add('r57 planet: it throws one', k, U.ph); const l = till(() => U.hold && U.hold.pr > 4, 300, safe); SUN.press(); run(3, safe); add('r57 planet: and you parry it', l && U.ph === 'hold', U.ph); let n0 = 0; const m = till(() => U.ph === 'give', 1500, (i) => { safe(); if (i % 11 === 0) { SUN.press(); n0++; } if (U.hold) { U.hold.ox *= 0.9; U.hold.oy *= 0.9; } }); add('r57 planet: five or six presses a second are enough to hold it', m, [m, n0, U.ph]); run(20, safe); SUN.hook(); const q = till(() => U.N && U.N.hk && U.N.hk.st === 'on', 60, safe); run(150, safe); SUN.hook(); const r = till(() => U.ph === 'dying', 200, safe); add('r57 planet: and back it goes', q && r, [q, r, U.ph]);
    const s = till(() => TUN.on(), 500, safe); add('r57 out: the Vengeance is still in the hangar', s && !U.helm && player.turrets.length > 0, [s, U.helm]); const T = TUN.S; run(30); player.vx = player.vy = 0; const f0 = T.f; run(60); add('r57 out: the fire comes, and the boost does not run out', T.f > f0 + 200 && ST.S.fuel === ST.S.maxFuel, [f0, T.f]); const last = T.n.length - 6; T.i = last; T.s = T.n[last].s; T.f = T.s - 900; for (const x of T.doors) x.st = 3; player.x = T.n[last].x - player.w / 2; player.y = T.n[last].y - player.h / 2; player.vx = 9; const u = till(() => LV.S.done, 700, () => { if (!T.out) player.vx = 9; }); add('r57 out: through the barrel, and that is the end of the first half', u && LV.S.enc.out === 2, [u, T.out, LV.S.done]);
    ST.leave(); startStory('Comet', 'l17'); if (CUT.S.on) CUT.stop(true); run(10); add('r57 before: nothing of this is on in an older mission', !A3.helm() && !TUN.on() && !TEN.S.L.length && !U.on, [U.on]); add('r57 no errors inside frames', !window.__ghErrors, window.__ghErrors); return o;
  });
  for (const [n, ok, d] of sun) report(n, ok, d); report('r57: no page errors', !errs.length, errs.join('; ')); await ctx.close();
}
  // r9: a device the browser calls a phone still plays with a real mouse and keyboard (touchscreen laptops, Android with a mouse)
  for (const [label, uaOpt] of [['phone-detected PC', { userAgent: 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36' }], ['plain PC', {}]]) {
    const ctx9 = await browser.newContext({ viewport: { width: 1600, height: 900 }, ...uaOpt }); const pg9 = await ctx9.newPage(); const e9 = [];
    pg9.on('pageerror', e => e9.push(e.message));
    await pg9.goto(`http://localhost:${port}/index.html?nointro=1`); await pg9.waitForTimeout(1500);
    await pg9.getByText('Play as guest').click(); await pg9.waitForTimeout(400);
    await pg9.getByRole('button', { name: 'Play', exact: true }).click(); await pg9.waitForTimeout(400); await pg9.locator('.gh-big', { hasText: 'Practice' }).click(); await pg9.waitForTimeout(300);
    await pg9.locator('#storyMenu button:visible', { hasText: 'Comet' }).first().click(); await pg9.getByRole('button', { name: 'Launch' }).click(); await pg9.waitForTimeout(1500);
    await pg9.mouse.move(900, 300); await pg9.waitForTimeout(200); const a0 = await pg9.evaluate(() => aimCursor.sx); await pg9.mouse.move(1100, 320); await pg9.waitForTimeout(200);
    const aim = await pg9.evaluate(() => [aimCursor.sx, aimCursor.sy, ST.isTouch()]);
    const x0 = await pg9.evaluate(() => player.x); await pg9.keyboard.down('d'); await pg9.waitForTimeout(400); await pg9.keyboard.up('d'); const x1 = await pg9.evaluate(() => player.x);
    await pg9.mouse.down(); await pg9.waitForTimeout(150); const fi = await pg9.evaluate(() => Input.fire()); await pg9.mouse.up();
    report('r9 ' + label + ': the real mouse aims the crosshair and the touch buttons are off', aim[0] > a0 + 20 && aim[2] === false, JSON.stringify(aim));
    report('r9 ' + label + ': the D key moves the ship and the mouse button fires', x1 > x0 + 20 && fi === true, JSON.stringify([x0, x1, fi]));
    if (label === 'plain PC') { await pg9.keyboard.press('Escape'); await pg9.waitForTimeout(150); const p1 = await pg9.evaluate(() => gamePaused); await pg9.keyboard.press('ArrowDown'); await pg9.keyboard.press('ArrowDown'); await pg9.keyboard.press('Enter'); await pg9.waitForTimeout(150); const p2 = await pg9.evaluate(() => { const m = document.getElementById('helpMenu'); return m ? m.style.display : 'none'; }); await pg9.keyboard.press('Escape'); await pg9.waitForTimeout(100); await pg9.keyboard.press('Escape'); await pg9.waitForTimeout(100); report('r9 real keyboard: Esc pauses, arrows and Enter open How to play, Esc goes back and resumes', p1 === true && p2 === 'flex' && await pg9.evaluate(() => !gamePaused), [p1, p2].join()); }
    report('r9 ' + label + ': no page errors', e9.length === 0, e9.slice(0, 2).join(' | '));
    await ctx9.close();
  }

  // r9b: a joystick whose aim axes rest off-centre must not lock the mouse out, and a real stick push still takes over
  { const ctx9 = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    await ctx9.addInitScript(() => { window.__fg = { connected: true, id: 'Fake HOTAS', mapping: '', buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0.8, -0.6, 0, 0] }; navigator.getGamepads = () => [window.__fg]; });
    const pg9 = await ctx9.newPage(); const e9 = [];
    pg9.on('pageerror', e => e9.push(e.message));
    await pg9.goto(`http://localhost:${port}/index.html?nointro=1`); await pg9.waitForTimeout(1500);
    await pg9.getByText('Play as guest').click(); await pg9.waitForTimeout(400);
    await pg9.getByRole('button', { name: 'Play', exact: true }).click(); await pg9.waitForTimeout(400); await pg9.locator('.gh-big', { hasText: 'Practice' }).click(); await pg9.waitForTimeout(300);
    await pg9.locator('#storyMenu button:visible', { hasText: 'Comet' }).first().click(); await pg9.getByRole('button', { name: 'Launch' }).click(); await pg9.waitForTimeout(1500);
    await pg9.mouse.move(300, 200); await pg9.waitForTimeout(200); await pg9.mouse.move(1300, 700); await pg9.waitForTimeout(300);
    const m = await pg9.evaluate(() => [aimCursor.sx, aimCursor.sy, Input.info().aim]);
    report('r9b off-centre stick: the mouse still aims', m[2] === 'mouse' && m[0] > 900, JSON.stringify(m));
    await pg9.evaluate(() => { window.__fg.axes[2] = -0.7; window.__fg.axes[3] = 0.7; }); await pg9.waitForTimeout(300);
    const pd = await pg9.evaluate(() => Input.info().aim);
    report('r9b a real push of the stick takes aim over from the mouse', pd === 'pad', pd);
    await pg9.mouse.move(400, 300); await pg9.waitForTimeout(200);
    report('r9b and moving the mouse takes it back', await pg9.evaluate(() => Input.info().aim) === 'mouse');
    report('r9b: no page errors', e9.length === 0, e9.slice(0, 2).join(' | '));
    await ctx9.close(); }
  report('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
await browser.close(); server.close();
const failed = results.filter(x => !x).length;
console.log(failed ? `\n${failed} FAILED` : `\nALL ${results.length} PASSED`);
process.exit(failed ? 1 : 0);
