// story.js - Story Mode (rework R1: scale, camera, movement).
//
// Loaded after combat.js and before game.js. Nothing here touches game.js globals while loading;
// they are only used at call time. Everything is gated on window.gameMode === "story", so Arena,
// Universe and Descent (hidden from the menu, kept in the code) behave exactly as before.
//
// What this file owns:
//   - the size ladder (every ship is resized when it spawns in Story Mode)
//   - the camera: follows the hero, leans toward the crosshair, zooms out a little when it is far out
//   - movement: dash charges with i-frames, toggleable boost with a fuel tank, drift, momentum
//   - the touch layout (fire button, trackpad crosshair, dash, boost toggle) and first haptics
//   - the R1 playground (world, spawner, HUD, death and respawn)
const ST = (function () {
  "use strict";

  // ── Tunables ───────────────────────────────────────────────
  const T = {
    viewH: 480,                  // world units visible top to bottom at base zoom, on every device
    worldW: 6000, worldH: 3600,
    speedMul: 1.5,               // ships are about 1.5x bigger than before, so they move 1.5x faster in world units
    // camera
    lead: 0.45,                  // camera moves this fraction of the crosshair's offset from screen centre
    zoomOutMax: 0.08,            // zoom out by up to 8% when the crosshair is at the screen edge
    edgeMargin: 0.25,            // the camera may show this fraction of the view past the world edge, so the hero is never pinned in a screen corner
    camSmooth: 0.14, zoomSmooth: 0.07,
    // on-screen length in world units at base zoom (sprites are 640x480, so height is 0.75 of this)
    size: {
      Comet: 32, Vengeance: 41, Retribution: 50,
      ShadowComet: 32, ShadowVengeance: 41,
      Raptor: 60, Sprite: 60, Rouge: 96, Corsair: 172, Bulwark: 240, Healer: 240,
      Prometheus: 460, Dominion: 620, Dreadnaught: 1260,
    },
    aspect: 0.75,
    // handling: [seconds to top speed, seconds to coast to 10%] (drift), boost multipliers
    handling: {
      Comet:       { top: 0.25, coast: 1.10 },
      Vengeance:   { top: 0.35, coast: 1.30 },
      Retribution: { top: 0.55, coast: 1.50 },
    },
    boost: { speedMult: 1.35, accelMult: 1.5, fuel: 240, drain: 1, regen: 0.5, regenDelay: 30, relock: 0.25 },
    dash: {
      charges: { Comet: 4, Vengeance: 3, Retribution: 3 },
      refill: 150,               // frames per charge
      frames: 9,                 // length of the dash itself
      speedMult: 3.2,            // x max speed during the dash
      carry: 1.25,               // x max speed kept when the dash ends
      iframes: 16,
    },
    mom: {
      max: 100, fastFrac: 0.55, stallFrac: 0.35,
      build: 0.25,               // per frame at full speed above fastFrac
      dash: 8, hit: 1.5, hitFrac: 0.4,
      stall: 0.35, idle: 0.05,   // decay per frame when stalling / cruising
      onDamage: 0.6,             // x kept when the player is hit
      tiers: [25, 50, 75, 100],
      colors: ["", "#ffe14a", "#ff9a2e", "#ff3d6e", "#9fe8ff"],   // flame colour per tier ("" = ship default)
    },
    trackSens: 3.4,              // logical px of crosshair per css px of finger travel
    deathFrames: 90,
    spawnList: ["Raptor", "Sprite", "Rouge", "Corsair", "Bulwark", "Healer", "Prometheus", "Dominion", "Dreadnaught"],
  };

  // ── State ──────────────────────────────────────────────────
  const S = {
    on: false, hero: "Comet", prevAimMode: null,
    cam: { x: 0, y: 0, zt: 1, zoomOut: 0 },
    m: { x: 0, y: 0 },                       // raw mouse position in screen units (PC)
    charges: 0, maxCharges: 3, refill: 0, dashT: 0, dashX: 0, dashY: 0,
    boostOn: false, fuel: 240, maxFuel: 240, fuelDelay: 0, fuelLock: false,
    mom: 0, tier: 0,
    deadT: 0, spawnIdx: 0, spawnPoint: { x: 0, y: 0 },
    vibes: 0, lastVibe: "", touch: false, rumbleAt: 0,
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const active = () => window.gameMode === "story";
  const isTouch = () => (typeof IS_MOBILE !== "undefined" && IS_MOBILE && !window.__realMouse) || /[?&]touch=1/.test(location.search);

  // ── Scale ──────────────────────────────────────────────────
  function sizeFor(name, fallbackW) { return T.size[name] || Math.round((fallbackW || 40) * 1.6); }
  // Resize an enemy that was just built by createEnemyObject. Turret offsets are pixels from the centre,
  // so they scale with the hull. Speed scales like the hero's so the world feels consistent.
  function sizeEnemy(e, name) {
    const oldW = e.w, w = sizeFor(name, oldW), k = w / oldW;
    e.w = w; e.h = Math.round(w * T.aspect);
    if (e.turrets) for (const t of e.turrets) { t.rx *= k; t.ry *= k; }
    e.speed *= T.speedMul; e._stScale = k;
    return e;
  }
  function sizeHero(p, name) {
    const w = sizeFor(name, p.w); p.w = w; p.h = Math.round(w * T.aspect);
    p.maxSpeed *= T.speedMul; p.speed = p.maxSpeed;
    const h = T.handling[name] || T.handling.Comet;
    const base = _H(h.top, h.coast);
    p.handling = Object.assign({}, p.handling || {}, base, {
      boostSpeedMult: T.boost.speedMult, boostAccelMult: T.boost.accelMult, boostTurnMult: 1.0,
    });
    p.accel = p.maxSpeed * p.handling.accelFrac;
    p.dodgeBase = 0; p.dodgeBoosted = 0;      // dodge is no longer a passive: the dash gives the i-frames
  }

  // ── Camera ─────────────────────────────────────────────────
  const zBase = () => GAME_H / T.viewH;
  function viewW() { return GAME_W / S.cam.zt; }
  function viewH() { return GAME_H / S.cam.zt; }
  function toWorldX(sx) { return S.cam.x + (sx - GAME_W / 2) / S.cam.zt; }
  function toWorldY(sy) { return S.cam.y + (sy - GAME_H / 2) / S.cam.zt; }
  function camUpdate(snap) {
    const p = player, pcx = p.x + p.w / 2, pcy = p.y + p.h / 2;
    const hw = GAME_W / 2, hh = GAME_H / 2;
    const sx = aimCursor.sx === undefined ? hw : aimCursor.sx, sy = aimCursor.sy === undefined ? hh : aimCursor.sy;
    const nx = clamp((sx - hw) / hw, -1, 1), ny = clamp((sy - hh) / hh, -1, 1);
    const mag = Math.min(1, Math.hypot(nx, ny));
    const c = S.cam;
    const zTarget = zBase() * (1 - T.zoomOutMax * mag * mag);
    c.zt += (zTarget - c.zt) * (snap ? 1 : T.zoomSmooth);
    c.zoomOut = 1 - c.zt / zBase();
    const tx = pcx + (sx - hw) / c.zt * T.lead, ty = pcy + (sy - hh) / c.zt * T.lead;
    c.x += (tx - c.x) * (snap ? 1 : T.camSmooth); c.y += (ty - c.y) * (snap ? 1 : T.camSmooth);
    const vw = GAME_W / c.zt, vh = GAME_H / c.zt;
    const mx = vw * T.edgeMargin, my = vh * T.edgeMargin;
    c.x = clamp(c.x, vw / 2 - mx, window.quadW - vw / 2 + mx);
    c.y = clamp(c.y, vh / 2 - my, window.quadH - vh / 2 + my);
    window.camX = c.x - vw / 2; window.camY = c.y - vh / 2;     // top-left of what is visible, as the rest of the game expects
    window.viewW = vw; window.viewH = vh;
  }
  function camTransform(c2, shx, shy) {
    const c = S.cam;
    c2.translate(GAME_W / 2 + shx, GAME_H / 2 + shy); c2.scale(c.zt, c.zt); c2.translate(-c.x, -c.y);
  }

  // ── Aim ────────────────────────────────────────────────────
  // The crosshair is the only aim control. Mouse: the pointer. Pad: the right stick pushes it from the
  // centre. Touch: the trackpad moves it. Its screen offset from the centre drives the camera lead.
  function aimInput() {
    const hw = GAME_W / 2, hh = GAME_H / 2;
    if (!isTouch()) {
      const info = Input.info();
      if (info.aim === "pad") {
        const v = Input.padAim();
        if (Math.hypot(v.x, v.y) > 0.05) { aimCursor.sx = hw + v.x * hw * 0.95; aimCursor.sy = hh + v.y * hh * 0.95; }
      } else if (S.m.x || S.m.y) { aimCursor.sx = S.m.x; aimCursor.sy = S.m.y; }
    }
    aimCursor.sx = clamp(aimCursor.sx === undefined ? hw * 1.4 : aimCursor.sx, 16, GAME_W - 16);
    aimCursor.sy = clamp(aimCursor.sy === undefined ? hh : aimCursor.sy, 16, GAME_H - 16);
    aimCursor.initialised = true;
  }

  // ── Movement ───────────────────────────────────────────────
  function boostStep(p) {
    const B = T.boost;
    if (S.boostOn) {
      S.fuel -= B.drain; S.fuelDelay = B.regenDelay;
      if (S.fuel <= 0) { S.fuel = 0; S.boostOn = false; S.fuelLock = true; buzz(25, "boostEmpty"); }
    } else {
      if (S.fuelDelay > 0) S.fuelDelay--; else S.fuel = Math.min(S.maxFuel, S.fuel + B.regen);
      if (S.fuelLock && S.fuel >= S.maxFuel * B.relock) S.fuelLock = false;
    }
    p.boosting = S.boostOn;
  }
  function boostToggle() {
    if (!active() || !player || GN.S.mend) return;
    if (S.boostOn) { S.boostOn = false; buzz(8, "boostOff"); return; }
    if (S.fuelLock || S.fuel < 20) { buzz(15, "boostDenied"); return; }
    S.boostOn = true; buzz(10, "boostOn"); if (typeof FX !== "undefined" && FX.boostStart) FX.boostStart();
  }
  function dashReady() { return S.charges >= 1 && S.dashT <= 0 && player && !player.dead && !GN.S.mend; }
  function dash() {
    if (!active() || !dashReady()) return false;
    const p = player, mv = Input.move();
    let dx = mv.x, dy = mv.y;
    if (Math.hypot(dx, dy) < 0.2) { const sp = Math.hypot(p.vx, p.vy); if (sp > 0.5) { dx = p.vx; dy = p.vy; } else { dx = Math.cos(p.rotation); dy = Math.sin(p.rotation); } }
    const l = Math.hypot(dx, dy) || 1; S.dashX = dx / l; S.dashY = dy / l;
    S.charges--; S.dashT = T.dash.frames;
    p.dodgeIFrames = T.dash.iframes;
    if (S.refill <= 0) S.refill = T.dash.refill;
    addMomentum(T.mom.dash);
    if (typeof FX !== "undefined" && FX.dodge) FX.dodge(p.x, p.y, p.x + S.dashX * 60, p.y + S.dashY * 60);
    buzz(14, "dash");
    return true;
  }
  // Called from updatePlayer in place of the normal velocity update while a dash is running.
  function dashVelocity(p) {
    if (S.dashT <= 0) return false;
    const sp = p.maxSpeed * T.dash.speedMult;
    p.vx = S.dashX * sp; p.vy = S.dashY * sp;
    S.dashT--;
    if (S.dashT === 0) { const k = p.maxSpeed * T.dash.carry; p.vx = S.dashX * k; p.vy = S.dashY * k; }
    // ghost trail
    if (typeof _thrusterParticles !== "undefined" && _thrusterParticles.length < MAX_THRUSTER_PARTICLES)
      _thrusterParticles.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, vx: 0, vy: 0, life: 14, maxLife: 14, color: "#cfefff", shape: "classic", size: Math.max(3, p.w * 0.12) });
    return true;
  }
  function addMomentum(n) { S.mom = clamp(S.mom + (n > 0 ? n * STY.mul("mom") : n), 0, T.mom.max); }
  function momTier() { let t = 0; for (const lim of T.mom.tiers) if (S.mom >= lim * 0.999) t++; return Math.min(t, T.mom.colors.length - 1); }
  function tick() {   // once per logic step, after movement
    const p = player; if (!p) return;
    if (S.touch && !isTouch()) { S.touch = false; showTouch(false); }   // a real mouse showed up: drop the phone buttons
    refreshSwap();
    // dash charges refill one at a time
    if (S.charges < S.maxCharges) { if ((S.refill -= STY.mul("dash")) <= 0) { S.charges++; S.refill = S.charges < S.maxCharges ? T.dash.refill : 0; buzz(6, "charge"); } }
    // momentum
    const M = T.mom, spd = Math.hypot(p.vx, p.vy), f = spd / Math.max(0.01, p.maxSpeed);
    if (f >= M.fastFrac) addMomentum(M.build * clamp(f, 0, 1.6)); else if (f < M.stallFrac) addMomentum(-M.stall); else addMomentum(-M.idle);
    S.tier = momTier();
    p._flameColor = M.colors[S.tier] || "";
    p._momentum = S.mom;
  }
  function onHit(target, bullet, h0, s0) {   // the player took damage
    if (target !== player) return;
    const lost = (h0 - target.hp) + (s0 - (target.shields || 0));
    if (lost <= 0) return;
    S.mom *= T.mom.onDamage; STY.onHit(lost);
    buzz(clamp(12 + lost * 0.15, 12, 60), "hit");
  }
  function onLanded(target, h0, s0, bullet) {         // the player's shot hurt something
    if (!player || target === player || target.isAlly) return;
    const lost = (h0 - target.hp) + (s0 - (target.shields || 0));
    if (lost <= 0) return;
    GN.onLanded(bullet);
    const f = Math.hypot(player.vx, player.vy) / Math.max(0.01, player.maxSpeed);
    if (f >= T.mom.hitFrac) addMomentum(T.mom.hit);
  }

  function onKill(e) { if (!active() || !e || e.isAlly) return; STY.onKill(e); LV.onKill(e); }

  // ── Haptics ────────────────────────────────────────────────
  // navigator.vibrate works on Android Chrome. iOS Safari has no vibration API, so it is simply silent there.
  function buzz(ms, tag) {
    S.vibes++; S.lastVibe = tag || "";
    if (typeof gameSettings !== "undefined" && gameSettings && gameSettings.vibration === false) return;
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
    try {   // gamepad rumble where the browser offers it
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const g of pads) if (g && g.vibrationActuator && g.vibrationActuator.playEffect)
        g.vibrationActuator.playEffect("dual-rumble", { duration: ms, strongMagnitude: clamp(ms / 60, 0.1, 1), weakMagnitude: clamp(ms / 40, 0.1, 1) }).catch(() => {});
    } catch (e) {}
  }

  // ── Playground ─────────────────────────────────────────────
  function spawnAt(type, x, y) {
    const e = createEnemyObject(type, x, y);
    if (e) { enemies.push(e); }
    return e;
  }
  function spawnNext() {
    if (!active() || !player) return null;
    const type = T.spawnList[S.spawnIdx++ % T.spawnList.length];
    const a = player.rotation + (Math.random() - 0.5) * 0.8, d = Math.max(500, sizeFor(type) * 1.1 + 260);
    const x = clamp(player.x + Math.cos(a) * d, 40, window.quadW - 40), y = clamp(player.y + Math.sin(a) * d, 40, window.quadH - 40);
    return spawnAt(type, x - sizeFor(type) / 2, y - sizeFor(type) * T.aspect / 2);
  }
  function seedPlayground() {
    const cx = window.quadW / 2, cy = window.quadH / 2;
    const ring = [["Raptor", 520, -0.6], ["Raptor", 560, 0.4], ["Sprite", 480, 0.0], ["Rouge", 700, -0.2], ["Corsair", 900, 0.5], ["Dominion", 1250, -0.9]];   // the modular Dominion is out there from the start
    for (const [t, d, a] of ring) spawnAt(t, cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  }
  function death() {
    if (S.deadT > 0) return;
    S.deadT = T.deathFrames; player.dead = false; S.boostOn = false; buzz(120, "death");
  }
  function respawn() {
    const p = player;
    p.hp = p.maxHp; p.shields = p.maxShields; p.armor = p.maxArmor; if (p.shieldFaces) initShieldFaces(p);
    p.x = S.spawnPoint.x; p.y = S.spawnPoint.y; p.vx = p.vy = 0; p.dodgeIFrames = 90;
    enemyBullets.length = 0; S.mom = 0; STY.restore(STY.S.earned); S.charges = S.maxCharges; S.fuel = S.maxFuel; S.fuelLock = false;
    GN.reset(true);                                          // same gun mode, fresh heat, magazine and missiles
    const back = LV.rollback(); if (back) { p.x = back.x; p.y = back.y; S.spawnPoint = { x: back.x, y: back.y }; }   // a level sends you to the last checkpoint
    camUpdate(true);
  }

  // ── Start / stop ───────────────────────────────────────────
  // kind: "level" runs the R4 survival level; anything else is the free playground (spawn button, no grading)
  function start(hero, kind) {
    hero = T.size[hero] ? hero : "Comet";
    const wasOn = S.on;
    const lvKey = kind === "level" ? "level" : (LV.has(kind) ? kind : null);      // "level" = survival test, "l01" etc = handcrafted levels (levels/*.js)
    S.on = true; S.hero = hero; S.kind = lvKey ? "level" : "free"; S.lvKey = lvKey;
    window.gameMode = "story";
    const wd = lvKey && lvKey !== "level" ? LV.worldOf(lvKey) : null;
    window.quadW = wd ? wd.w : T.worldW; window.quadH = wd ? wd.h : T.worldH;
    if (!wasOn || !S.prevAimMode) S.prevAimMode = aimMode;   // starting twice in a row must not lose the player's own choice
    aimMode = "crosshair";                                  // not saved: Settings keeps the choice for Arena
    try { window.runCreditsEarned = 0; CB.newRun(); if (typeof resetRunState === "function") resetRunState(); } catch (e) {}
    infiniteMode = true; currentWave = 0;
    document.getElementById("topMenu").style.display = "none";
    document.getElementById("storyMenu").style.display = "none";
    enemies = []; playerBullets = []; enemyBullets = []; beamFlashes = []; nukeRings = []; hitEffects = []; deathEffects = []; debris = []; _debrisArea = 0; allies = []; CB.reset();
    if (!ownedShips || !ownedShips.length) ownedShips = ["Starlight"];
    if (ownedShips.indexOf(hero) < 0) ownedShips.push(hero);
    playerLoadout.ship = hero; setPlayerShip(hero);
    sizeHero(player, hero);
    S.maxCharges = T.dash.charges[hero] || 3; S.charges = S.maxCharges; S.refill = 0; S.dashT = 0;
    S.boostOn = false; S.fuel = S.maxFuel = T.boost.fuel; S.fuelDelay = 0; S.fuelLock = false;
    S.mom = 0; S.tier = 0; S.deadT = 0; S.spawnIdx = 0; S.vibes = 0;
    player.x = window.quadW / 2 - player.w / 2; player.y = window.quadH / 2 - player.h / 2;
    S.spawnPoint = { x: player.x, y: player.y };
    GN.reset();
    aimCursor.sx = GAME_W * 0.7; aimCursor.sy = GAME_H * 0.5; aimCursor.initialised = true; aimCursor.active = true;
    S.cam.zt = zBase(); S.cam.x = player.x + player.w / 2; S.cam.y = player.y + player.h / 2; camUpdate(true);
    STY.reset(); LV.close();
    if (S.kind === "level") { LV.begin(hero, lvKey); if (lvKey !== "level") { player.vx = player.vy = 0; S.spawnPoint = { x: player.x, y: player.y }; S.cam.x = player.x + player.w / 2; S.cam.y = player.y + player.h / 2; camUpdate(true); } } else seedPlayground();
    setState("playing");
    const hud = document.getElementById("hud"); if (hud) hud.style.display = "none";
    document.getElementById("inGameBack").style.display = "block";
    const old = document.getElementById("mobileUI"); if (old) old.style.display = "none";
    S.touch = isTouch(); buildTouch(); showTouch(S.touch);
    const sp = document.getElementById("stSpawn"); if (sp) sp.style.display = S.kind === "level" ? "none" : "";
  }
  function stop() {
    S.on = false; LV.close(); STY.reset(false);
    if (S.prevAimMode) { aimMode = S.prevAimMode; S.prevAimMode = null; }
    window.gameMode = "arena"; window.quadW = GAME_W; window.quadH = GAME_H; window.camX = 0; window.camY = 0;
    window.viewW = GAME_W; window.viewH = GAME_H;
    showTouch(false);
    try { Input.releaseAll(); } catch (e) {}
    if (player) { player.boosting = false; player._flameColor = ""; }
  }
  function leave() {
    enemies = []; playerBullets = []; enemyBullets = []; beamFlashes = []; nukeRings = []; hitEffects = []; deathEffects = []; debris = []; _debrisArea = 0; CB.reset();
    stop(); setState("menu");
    document.getElementById("hud").style.display = "none"; document.getElementById("inGameBack").style.display = "none";
    document.getElementById("topMenu").style.display = "block";
  }
  function frame() {   // one logic step (called from _gameFrame)
    if (LV.frozen()) return;                                 // the end screen is up
    observePlayer();
    updatePlayer(); GN.update(); updateEnemies(); updateBullets(); checkCollisions();
    if (player && !player.dead) spawnThrusterParticles(player, true, currentShipName);
    updateThrusterParticles(); FX.update();
    tick(); STY.tick(); LV.update();
    if (S.deadT > 0) { if (--S.deadT === 0) respawn(); }
    else if (player.hp <= 0) death();
  }

  // ── Backdrop and HUD (screen space) ────────────────────────
  const STAR_LAYERS = [
    { n: 70, par: 0.10, a: 0.35, s: 1 }, { n: 45, par: 0.22, a: 0.55, s: 1 }, { n: 22, par: 0.40, a: 0.85, s: 2 },
  ];
  let _stars = null;
  function _seedStars() {
    let r = 12345; const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
    _stars = STAR_LAYERS.map(L => { const a = []; for (let i = 0; i < L.n; i++) a.push([rnd(), rnd()]); return a; });
  }
  function drawBackdrop(c2) {
    if (!_stars) _seedStars();
    c2.fillStyle = "#03060d"; c2.fillRect(0, 0, GAME_W, GAME_H);
    const cx = S.cam.x, cy = S.cam.y;
    for (let li = 0; li < STAR_LAYERS.length; li++) {
      const L = STAR_LAYERS[li], P = _stars[li], W = GAME_W + 200, H = GAME_H + 200;
      c2.fillStyle = "rgba(190,215,255," + L.a + ")"; c2.beginPath();
      for (let i = 0; i < P.length; i++) {
        let x = (P[i][0] * W - cx * L.par * S.cam.zt) % W, y = (P[i][1] * H - cy * L.par * S.cam.zt) % H;
        if (x < 0) x += W; if (y < 0) y += H;
        c2.rect(x - 100, y - 100, L.s, L.s);
      }
      c2.fill();
    }
    LV.drawBackdrop(c2);                                    // nebulae and planets of a handcrafted level
  }
  // Faint grid and the world edge, drawn inside the camera transform so movement reads in empty space.
  function drawGrid(c2) {
    const c = S.cam, vw = GAME_W / c.zt, vh = GAME_H / c.zt, step = 400;
    const x0 = c.x - vw / 2, y0 = c.y - vh / 2;
    c2.save(); c2.lineWidth = 1 / c.zt; c2.strokeStyle = "rgba(90,140,200,0.10)"; c2.beginPath();
    for (let x = Math.ceil(x0 / step) * step; x < x0 + vw; x += step) { c2.moveTo(x, y0); c2.lineTo(x, y0 + vh); }
    for (let y = Math.ceil(y0 / step) * step; y < y0 + vh; y += step) { c2.moveTo(x0, y); c2.lineTo(x0 + vw, y); }
    c2.stroke();
    c2.strokeStyle = "rgba(255,90,90,0.35)"; c2.lineWidth = 3 / c.zt; c2.strokeRect(0, 0, window.quadW, window.quadH);
    c2.restore();
    LV.drawWorld(c2);                                       // rocks and the exit gate
  }
  function _bar(c2, x, y, w, h, f, col) { c2.fillStyle = "rgba(0,0,0,0.55)"; c2.fillRect(x, y, w, h); c2.fillStyle = col; c2.fillRect(x, y, Math.max(0, Math.min(1, f)) * w, h); }
  function drawHUD(c2) {
    const p = player; if (!p) return;
    c2.save(); c2.textAlign = "left";
    // top left: hull, shield, armor
    const bx = 10, by = 10, bw = 130;
    c2.font = "bold 10px monospace";
    _bar(c2, bx, by, bw, 8, p.hp / Math.max(1, p.maxHp), "#3fdc6a"); c2.fillStyle = "#9fb"; c2.fillText("HULL", bx + bw + 6, by + 8);
    _bar(c2, bx, by + 12, bw, 8, (p.shields || 0) / Math.max(1, p.maxShields), "#37b8ff"); c2.fillStyle = "#9cf"; c2.fillText("SHIELD", bx + bw + 6, by + 20);
    _bar(c2, bx, by + 24, bw, 8, p.armor / Math.max(1, p.maxArmor), "#e0a63a"); c2.fillStyle = "#eca"; c2.fillText("ARMOR", bx + bw + 6, by + 32);
    // top centre: momentum
    const col = T.mom.colors[S.tier] || "#9fb8d0";
    c2.textAlign = "center"; c2.fillStyle = "rgba(0,0,0,0.45)"; c2.fillRect(GAME_W / 2 - 54, 6, 108, 38);
    c2.fillStyle = col; c2.font = "bold 22px monospace"; c2.fillText(String(Math.round(S.mom)), GAME_W / 2, 30);
    c2.font = "9px monospace"; c2.fillStyle = "#8fa4b8"; c2.fillText("MOMENTUM", GAME_W / 2, 41);
    // bottom centre: dash pips and boost fuel
    const px = GAME_W / 2, py = GAME_H - 62;   // sits above the gun strip (guns.js, GAME_H - 37)
    for (let i = 0; i < S.maxCharges; i++) {
      const x = px - (S.maxCharges - 1) * 11 + i * 22, full = i < S.charges;
      c2.fillStyle = full ? "#cfefff" : "rgba(120,150,180,0.25)"; c2.fillRect(x - 8, py, 16, 6);
      if (!full && i === S.charges && S.refill > 0) { c2.fillStyle = "rgba(160,210,255,0.75)"; c2.fillRect(x - 8, py, 16 * (1 - S.refill / T.dash.refill), 6); }
    }
    _bar(c2, px - 60, py + 10, 120, 5, S.fuel / S.maxFuel, S.fuelLock ? "#ff5a5a" : S.boostOn ? "#ffd24a" : "#4aa8ff");
    c2.font = "9px monospace"; c2.fillStyle = "#8fa4b8"; c2.textAlign = "right"; c2.fillText(S.boostOn ? "BOOST ON" : S.fuelLock ? "BOOST EMPTY" : "BOOST", px - 66, py + 16); c2.textAlign = "center";
    STY.drawHUD(c2); LV.drawHUD(c2);
    GN.drawHUD(c2); GN.drawWheel(c2);
    // crosshair, in screen space so it never lags the camera
    const sx = aimCursor.sx, sy = aimCursor.sy;
    if (sx !== undefined) {
      c2.strokeStyle = player.gimbalLocked ? "#ff4444" : "#ffe08a"; c2.lineWidth = 2; c2.globalAlpha = 0.95;
      c2.beginPath(); c2.arc(sx, sy, 10, 0, 6.2832);
      c2.moveTo(sx - 18, sy); c2.lineTo(sx - 6, sy); c2.moveTo(sx + 6, sy); c2.lineTo(sx + 18, sy);
      c2.moveTo(sx, sy - 18); c2.lineTo(sx, sy - 6); c2.moveTo(sx, sy + 6); c2.lineTo(sx, sy + 18); c2.stroke();
    }
    if (S.deadT > 0) {
      c2.globalAlpha = 1; c2.fillStyle = "rgba(60,0,0,0.55)"; c2.fillRect(0, 0, GAME_W, GAME_H);
      c2.fillStyle = "#ff6a6a"; c2.font = "bold 34px monospace"; c2.textAlign = "center"; c2.fillText("DESTROYED", GAME_W / 2, GAME_H / 2);
    }
    c2.restore();
  }

  // ── Touch layout ───────────────────────────────────────────
  // Left thumb: movement stick, boost toggle. Right thumb: trackpad crosshair and dash. Right index: fire.
  let ui = null, swapEl = null, lay = null;
  const LAY_IDS = ["stStick", "stPad", "stDash", "stFire", "stParry", "stSwap", "stBall", "stMend", "stSurge"];
  const LAY_NAME = { stStick: "Move stick", stPad: "Aim pad", stDash: "Dash", stFire: "Fire", stParry: "Parry", stSwap: "Weapon wheel", stBall: "Ball", stMend: "Mend", stSurge: "Surge" };
  function refreshSwap(force) {   // the left-hand button shows the current gun; the BALL button only exists while Burst is out
    if (!swapEl) return;
    if (lay) { const showBall = S.editing || GN.S.mode === 1; if (lay.els.stBall.style.display !== (showBall ? "flex" : "none")) lay.els.stBall.style.display = showBall ? "flex" : "none"; }
    const m = GN.S.mode; if (!force && swapEl._m === m) return; swapEl._m = m;
    if (lay) lay.els.stFire.innerHTML = m === 0 ? 'FIRE<span style="font-size:9px;opacity:0.75">HOLD = CHARGE</span>' : m === 1 ? 'FIRE<span style="font-size:9px;opacity:0.75">BALL = BUTTON</span>' : m === 4 ? 'FIRE<span style="font-size:9px;opacity:0.75">2ND TAP = DEVICE</span>' : m === 5 ? 'FIRE<span style="font-size:9px;opacity:0.75">2ND TAP = BOOM</span>' : m >= 2 ? 'FIRE<span style="font-size:9px;opacity:0.75">TAP A TARGET</span>' : "FIRE";
    const cur = GN.MODES[m], nxt = GN.MODES[(m + 1) % GN.MODES.length];
    swapEl.style.borderColor = cur.color; swapEl.style.color = cur.color;
    swapEl.innerHTML = '<span style="font-size:13px">' + cur.short + '</span><span style="font-size:9px;opacity:.75">HOLD + DRAG</span>';
  }
  function layoutState() {
    const g = (typeof gameSettings !== "undefined" && gameSettings) || {};
    const L = g.touchLayout && typeof g.touchLayout === "object" ? g.touchLayout : (g.touchLayout = {});
    if (typeof L.mirror !== "boolean") L.mirror = false; if (typeof L.opacity !== "number" || !isFinite(L.opacity)) L.opacity = 1; if (!L.items || typeof L.items !== "object") L.items = {};
    return L;
  }
  function layoutApply() {
    if (!lay) return;
    const L = layoutState(), base = clamp(window.innerHeight / 390, 0.7, 1.15), mir = L.mirror;
    for (const id of LAY_IDS) {
      const el = lay.els[id], it = L.items[id] || { dx: 0, dy: 0, s: 1 }, o = lay.ORG[id];
      el.style.left = mir ? el._def.right : el._def.left; el.style.right = mir ? el._def.left : el._def.right;
      el.style.transformOrigin = (mir ? (o[0] === "0" ? "100%" : "0") : o[0]) + " " + o[1];
      el.style.transform = "translate(" + (mir ? -it.dx : it.dx) + "px," + it.dy + "px) scale(" + base * clamp(it.s || 1, 0.5, 2) + ")";
      el.style.opacity = clamp(L.opacity, 0.2, 1);
      el.style.outline = S.editing && lay.sel === id ? "3px solid #ffe14a" : S.editing ? "1px dashed rgba(255,255,255,0.5)" : "none";
    }
  }
  function layoutSelect(id) { if (lay) { lay.sel = id; layoutApply(); } if (typeof CTL !== "undefined" && CTL.onSelect) CTL.onSelect(id); }
  function layoutEdit(on) {
    S.editing = !!on; buildTouch(); if (!ui) return;
    if (on) { ui.style.display = "block"; ui.style.background = "rgba(0,0,0,0.45)"; ui.style.zIndex = 1200; }
    else { ui.style.background = "none"; ui.style.zIndex = 999; showTouch(S.on && S.touch); lay.sel = null; }
    refreshSwap(true); layoutApply();
  }
  function layoutSet(id, patch) { const L = layoutState(), it = L.items[id] || (L.items[id] = { dx: 0, dy: 0, s: 1 }); Object.assign(it, patch); layoutApply(); try { saveSettings(); } catch (e) {} }
  function layoutReset() { const L = layoutState(); L.items = {}; L.mirror = false; L.opacity = 1; layoutApply(); try { saveSettings(); } catch (e) {} }
  function buildTouch() {
    if (ui) return;
    ui = document.createElement("div"); ui.id = "storyUI";
    ui.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:999;touch-action:none;display:none;user-select:none;-webkit-user-select:none";
    const tapL = document.createElement("div"); tapL.id = "stTap"; tapL.style.cssText = "position:absolute;inset:0;pointer-events:auto;touch-action:none";   // under every button: a tap on the world is a tap on a target
    tapL.addEventListener("pointerdown", e => { if (S.editing) return; initAudio(); GN.tapAt(toWorldX(e.clientX * (GAME_W / window.innerWidth)), toWorldY(e.clientY * (GAME_H / window.innerHeight))); });
    ui.appendChild(tapL);
    const mk = (id, css, txt) => {
      const d = document.createElement("div"); d.id = id; d.setAttribute("data-ctl", "1");
      d.style.cssText = "position:absolute;pointer-events:auto;touch-action:none;box-sizing:border-box;font:bold 11px monospace;display:flex;align-items:center;justify-content:center;text-align:center;" + css;
      if (txt) d.textContent = txt; ui.appendChild(d); return d;
    };
    const stick = mk("stStick", "left:28px;bottom:24px;width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,0.05);border:2px solid rgba(255,255,255,0.22)");
    const knob = document.createElement("div"); knob.style.cssText = "position:absolute;width:58px;height:58px;border-radius:50%;background:rgba(255,255,255,0.22);border:2px solid rgba(255,255,255,0.55);left:44px;top:44px;pointer-events:none"; stick.appendChild(knob);
    const pad = mk("stPad", "right:112px;bottom:22px;width:200px;height:140px;border-radius:14px;background:rgba(255,180,80,0.10);border:2px dashed rgba(255,190,90,0.55);color:rgba(255,200,120,0.6)", "AIM");
    const dashB = mk("stDash", "right:22px;bottom:44px;width:78px;height:78px;border-radius:50%;background:rgba(160,220,255,0.16);border:2px solid rgba(160,220,255,0.75);color:#bfe6ff", "DASH");
    const fire = mk("stFire", "right:26px;top:78px;width:92px;height:92px;border-radius:50%;background:rgba(255,70,70,0.20);border:3px solid rgba(255,90,90,0.85);color:#ff8a8a;font-size:14px", "FIRE");
    fire.style.flexDirection = "column"; fire.style.lineHeight = "1.3"; fire.innerHTML = "FIRE<span style=\"font-size:9px;opacity:0.7\">2x HOLD = ALT</span>";
    const parryB = mk("stParry", "right:34px;top:176px;width:62px;height:62px;border-radius:50%;background:rgba(159,232,255,0.16);border:2px solid rgba(159,232,255,0.85);color:#9fe8ff", "PARRY");
    swapEl = mk("stSwap", "left:126px;bottom:196px;width:78px;height:62px;border-radius:12px;background:rgba(10,18,28,0.55);border:2px solid #7fe7ff;color:#7fe7ff;flex-direction:column;line-height:1.25", "");
    const ballB = mk("stBall", "left:126px;bottom:266px;width:78px;height:62px;border-radius:12px;background:rgba(255,184,74,0.16);border:2px solid #ffb84a;color:#ffb84a;flex-direction:column;line-height:1.25;display:none", "");
    ballB.innerHTML = 'BALL<span style="font-size:9px;opacity:.75">THROW</span>';
    ballB.addEventListener("pointerdown", e => { e.preventDefault(); Input.tap("ball"); initAudio(); ballB.style.background = "rgba(255,184,74,0.45)"; });
    const ballUp = () => { ballB.style.background = "rgba(255,184,74,0.16)"; };
    ballB.addEventListener("pointerup", ballUp); ballB.addEventListener("pointercancel", ballUp);
    const mendB = mk("stMend", "left:20px;bottom:196px;width:70px;height:62px;border-radius:12px;background:rgba(125,255,138,0.14);border:2px solid #7dff8a;color:#7dff8a;flex-direction:column;line-height:1.25", "");
    mendB.innerHTML = 'MEND<span style="font-size:9px;opacity:.75">HOLD</span>';
    mendB.addEventListener("pointerdown", e => { e.preventDefault(); Input.setVirtual("mend", true); initAudio(); mendB.style.background = "rgba(125,255,138,0.4)"; });
    const mendUp = () => { Input.setVirtual("mend", false); mendB.style.background = "rgba(125,255,138,0.14)"; };
    mendB.addEventListener("pointerup", mendUp); mendB.addEventListener("pointercancel", mendUp);
    const surgeB = mk("stSurge", "left:222px;bottom:196px;width:70px;height:62px;border-radius:12px;background:rgba(255,225,74,0.14);border:2px solid #ffe14a;color:#ffe14a;flex-direction:column;line-height:1.25", "");
    surgeB.innerHTML = 'SURGE<span style="font-size:9px;opacity:.75">TAP</span>';
    surgeB.addEventListener("pointerdown", e => { e.preventDefault(); Input.tap("surge"); initAudio(); surgeB.style.background = "rgba(255,225,74,0.4)"; });
    const surgeUp = () => { surgeB.style.background = "rgba(255,225,74,0.14)"; };
    surgeB.addEventListener("pointerup", surgeUp); surgeB.addEventListener("pointercancel", surgeUp);
    const spawn = mk("stSpawn", "left:50%;margin-left:-36px;top:54px;width:72px;height:28px;border-radius:8px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.3);color:#bcd;font-size:10px", "+ENEMY");
    let joyId = null, padId = null, lastX = 0, lastY = 0;
    const joyMove = e => {
      if (e.pointerId !== joyId) return;
      const r = stick.getBoundingClientRect(), maxR = r.width * 0.37;
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const d = Math.hypot(dx, dy);
      if (d > maxR) { dx *= maxR / d; dy *= maxR / d; }
      mobileJoy.dx = dx / maxR; mobileJoy.dy = dy / maxR; knob.style.left = (r.width / 2 - 29 + dx) + "px"; knob.style.top = (r.height / 2 - 29 + dy) + "px";
    };
    const joyEnd = e => { if (e.pointerId !== joyId) return; joyId = null; mobileJoy.active = false; mobileJoy.dx = mobileJoy.dy = 0; knob.style.left = "44px"; knob.style.top = "44px"; };
    stick.addEventListener("pointerdown", e => { e.preventDefault(); joyId = e.pointerId; stick.setPointerCapture(e.pointerId); mobileJoy.active = true; lastTouchTime = Date.now(); initAudio(); joyMove(e); });
    stick.addEventListener("pointermove", joyMove); stick.addEventListener("pointerup", joyEnd); stick.addEventListener("pointercancel", joyEnd);
    pad.addEventListener("pointerdown", e => { e.preventDefault(); padId = e.pointerId; pad.setPointerCapture(e.pointerId); lastX = e.clientX; lastY = e.clientY; initAudio(); });
    pad.addEventListener("pointermove", e => {
      if (e.pointerId !== padId) return;
      const k = T.trackSens * (GAME_W / window.innerWidth);
      aimCursor.sx = clamp((aimCursor.sx === undefined ? GAME_W * 0.7 : aimCursor.sx) + (e.clientX - lastX) * k, 16, GAME_W - 16);
      aimCursor.sy = clamp((aimCursor.sy === undefined ? GAME_H * 0.5 : aimCursor.sy) + (e.clientY - lastY) * k, 16, GAME_H - 16);
      lastX = e.clientX; lastY = e.clientY;
    });
    const padEnd = e => { if (e.pointerId === padId) padId = null; };
    pad.addEventListener("pointerup", padEnd); pad.addEventListener("pointercancel", padEnd);
    // DASH: a tap dashes at once; keep holding it (~0.3 s) and it also toggles boost
    let dashHold = 0;
    dashB.addEventListener("pointerdown", e => { e.preventDefault(); Input.tap("dash"); initAudio(); clearTimeout(dashHold); dashHold = setTimeout(() => { dashHold = 0; Input.tap("boostToggle"); buzz(15); }, 300); });
    const dashUp = () => { clearTimeout(dashHold); dashHold = 0; };
    dashB.addEventListener("pointerup", dashUp); dashB.addEventListener("pointercancel", dashUp);
    spawn.addEventListener("pointerdown", e => { e.preventDefault(); spawnNext(); });
    parryB.addEventListener("pointerdown", e => { e.preventDefault(); Input.tap("parry"); initAudio(); parryB.style.background = "rgba(159,232,255,0.45)"; });
    const parryUp = () => { parryB.style.background = "rgba(159,232,255,0.16)"; };
    parryB.addEventListener("pointerup", parryUp); parryB.addEventListener("pointercancel", parryUp);
    // SWAP: hold to open the weapon wheel, drag toward a slice, let go to switch
    const wheelAt = e => GN.wheelPtr(e.clientX * (GAME_W / window.innerWidth), e.clientY * (GAME_H / window.innerHeight));
    swapEl.addEventListener("pointerdown", e => { e.preventDefault(); swapEl.setPointerCapture && swapEl.setPointerCapture(e.pointerId); wheelAt(e); GN.wheel.seen = false; Input.setVirtual("swapMode", true); initAudio(); });
    swapEl.addEventListener("pointermove", e => { if (Input.held("swapMode")) wheelAt(e); });
    const swapUp = () => { if (!GN.wheel.seen) GN.swap(1); Input.setVirtual("swapMode", false); };   // a tap shorter than one frame never opened the wheel: it still cycles
    swapEl.addEventListener("pointerup", swapUp); swapEl.addEventListener("pointercancel", swapUp);
    // FIRE: press and hold = primary. Press twice quickly and hold the second press = alt (so a charge can be held)
    let fireUpAt = -1e9, fireAlt = false;
    const fireOn = e => { e.preventDefault(); fire.setPointerCapture && fire.setPointerCapture(e.pointerId); initAudio();
      fireAlt = Date.now() - fireUpAt < 280; Input.setVirtual(fireAlt ? "alt" : "fire", true); fire.style.background = fireAlt ? "rgba(255,190,80,0.45)" : "rgba(255,70,70,0.45)"; fire.style.borderColor = fireAlt ? "rgba(255,190,80,0.9)" : "rgba(255,90,90,0.85)"; };
    const fireOff = () => { Input.setVirtual("fire", false); Input.setVirtual("alt", false); if (!fireAlt) fireUpAt = Date.now(); else fireUpAt = -1e9; fireAlt = false; fire.style.background = "rgba(255,70,70,0.20)"; fire.style.borderColor = "rgba(255,90,90,0.85)"; };
    fire.addEventListener("pointerdown", fireOn); fire.addEventListener("pointerup", fireOff); fire.addEventListener("pointercancel", fireOff);
    document.body.appendChild(ui);
    // ── Layout: every button can be moved and resized, the whole set mirrored, and its opacity changed (controls.js is the editor) ──
    const els = { stStick: stick, stPad: pad, stDash: dashB, stFire: fire, stParry: parryB, stSwap: swapEl, stBall: ballB, stMend: mendB, stSurge: surgeB };
    const ORG = { stStick: ["0", "100%"], stSwap: ["0", "100%"], stBall: ["0", "100%"], stMend: ["0", "100%"], stSurge: ["0", "100%"], stFire: ["100%", "0"], stParry: ["100%", "0"], stDash: ["100%", "100%"], stPad: ["100%", "100%"] };
    for (const id of LAY_IDS) els[id]._def = { left: els[id].style.left, right: els[id].style.right };
    lay = { els, ORG, sel: null };
    refreshSwap(true);
    ui.addEventListener("pointerdown", e => {                                    // edit mode: buttons are dragged, not pressed
      if (!S.editing) return;
      e.stopPropagation(); e.preventDefault();
      const el = e.target.closest ? e.target.closest("[data-ctl]") : null, id = el && LAY_IDS.find(k => els[k] === el);
      layoutSelect(id || null); if (!id) return;
      const L = layoutState(), it = L.items[id] || (L.items[id] = { dx: 0, dy: 0, s: 1 }), sx = e.clientX, sy = e.clientY, dx0 = it.dx, dy0 = it.dy, sg = L.mirror ? -1 : 1;
      const mv = ev => { it.dx = dx0 + (ev.clientX - sx) * sg; it.dy = dy0 + (ev.clientY - sy); layoutApply(); const r = els[id].getBoundingClientRect();
        it.dx += (Math.max(0, -r.left) - Math.max(0, r.right - window.innerWidth)) * sg; it.dy += Math.max(0, -r.top) - Math.max(0, r.bottom - window.innerHeight); layoutApply(); };
      const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); try { saveSettings(); } catch (er) {} };
      window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    }, true);
    layoutApply(); window.addEventListener("resize", layoutApply);
  }
  function showTouch(on) { if (ui) ui.style.display = on ? "block" : "none"; }

  // ── Frame-level helpers used by game.js hooks ──────────────
  function updatePlayerTail() { /* reserved for R2 (parry) */ }
  function info() {
    return { on: S.on, hero: S.hero, cam: { x: S.cam.x, y: S.cam.y, zt: S.cam.zt, zoomOut: S.cam.zoomOut }, charges: S.charges, maxCharges: S.maxCharges,
      dashT: S.dashT, boostOn: S.boostOn, fuel: S.fuel, maxFuel: S.maxFuel, fuelLock: S.fuelLock, mom: S.mom, tier: S.tier, deadT: S.deadT, vibes: S.vibes, lastVibe: S.lastVibe };
  }
  function legacyVisible() { return /[?&]legacy=1/.test(location.search); }

  return { T, S, active, start, stop, leave, frame, sizeEnemy, sizeHero, sizeFor, camUpdate, camTransform, toWorldX, toWorldY, zBase, aimInput,
    boostStep, boostToggle, dash, dashReady, dashVelocity, addMomentum, onHit, onLanded, onKill, buzz, spawnNext, spawnAt, drawBackdrop, drawGrid, drawHUD,
    info, m: S.m, buildTouch, showTouch, layoutState, layoutApply, layoutEdit, layoutSelect, layoutSet, layoutReset, LAY_IDS, LAY_NAME, layoutSel: () => (lay ? lay.sel : null), legacyVisible, isTouch, tick, updatePlayerTail };
})();

// ── Menu entry points (called from index.html) ────────────────
function enterStoryMenu() {
  document.getElementById("topMenu").style.display = "none";
  document.getElementById("storyMenu").style.display = "block";
}
function startStory(hero, kind) { ST.start(hero, kind); }
// backToTopMenu lives in universe_menu.js and does not know about the Story menu.
(function () {
  const prev = window.backToTopMenu;
  window.backToTopMenu = function () { const m = document.getElementById("storyMenu"); if (m) m.style.display = "none"; if (prev) prev(); };
  // Arena, Universe and Base are hidden from the top menu; ?legacy=1 shows them (they are not maintained).
  window.addEventListener("DOMContentLoaded", () => {
    if (ST.legacyVisible()) document.querySelectorAll(".legacyBtn").forEach(b => { b.style.display = ""; });
  });
})();
