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
    wheelSlow: 0.22, wheelSlowMs: 1600,   // the weapon wheel slows time to this, for this long at most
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
        AIM.S.idle = Math.hypot(v.x, v.y) > 0.05 ? 0 : AIM.S.idle; AIM.stick(true);
      } else if (GN.wheel.open && !GN.wheel.live) {                       // the mouse is choosing a gun: the crosshair stays where it was
        S.glide = 12; S.gx = (aimCursor.sx || 0) - S.m.x; S.gy = (aimCursor.sy || 0) - S.m.y;
      } else if (S.m.x || S.m.y) {
        const g = S.glide > 0 ? --S.glide / 12 : 0; aimCursor.sx = S.m.x + (S.gx || 0) * g; aimCursor.sy = S.m.y + (S.gy || 0) * g;    // and slides back under the pointer after
      }
    } else AIM.stick();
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
    if (WING.S.boarded) { WING.eject(false); return; }                 // at the helm of an ally this control gives the ship back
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
    buzz(14, "dash"); SND.play("dash");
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
    if (S.touch && !isTouch()) { S.touch = false; TCH.show(false); }   // a real mouse showed up: drop the phone buttons
    TCH.tick();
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
    buzz(clamp(12 + lost * 0.15, 12, 60), "hit"); SND.play("hurt", { volume: clamp(0.4 + lost / Math.max(1, player.maxHp) * 2, 0.4, 1), gap: 90 });
  }
  function onLanded(target, h0, s0, bullet) {         // the player's shot hurt something
    if (!player || target === player || target.isAlly) return;
    const lost = (h0 - target.hp) + (s0 - (target.shields || 0));
    if (lost <= 0) return;
    target._byAlly = !!(bullet && bullet._ally); if (target._byAlly) { LOOK.hurt(target); return; }      // an ally's hit is an ally's hit: no style, no momentum
    GN.onLanded(bullet); PRM.hit(target, bullet, lost); LOOK.hurt(target);
    const f = Math.hypot(player.vx, player.vy) / Math.max(0.01, player.maxSpeed);
    if (f >= T.mom.hitFrac) addMomentum(T.mom.hit);
  }

  // every animation frame, before the game steps (game.js): the weapon wheel answers at full speed even while time is slow
  function poll() { if (S.on && typeof player !== "undefined" && player && !gamePaused) GN.wheelTick(); }
  function timeK() { const W = GN.wheel; return S.on && W.open && !W.live && performance.now() - W.at < T.wheelSlowMs ? T.wheelSlow : 1; }

  function onKill(e) { if (!active() || !e || e.isAlly) return; if (!e._byAlly) { STY.onKill(e); HX.onKill(e); } LV.onKill(e); }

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
    WING.spawn("Wasp", cx - 160, cy - 110); WING.spawn("Medic", cx - 260, cy + 130); WING.spawn("Nemesis", cx - 520, cy, { board: true, wait: true });      // friends, and a big one to try the helm of
  }
  function death() {
    if (S.deadT > 0) return;
    S.deadT = T.deathFrames; player.dead = false; S.boostOn = false; buzz(120, "death");
  }
  function respawn() {
    const p = player; if (WING.S.boarded) WING.eject(false);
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
    WING.reset(); HX.reset(); GN.reset();
    aimCursor.sx = GAME_W * 0.7; aimCursor.sy = GAME_H * 0.5; aimCursor.initialised = true; aimCursor.active = true;
    S.cam.zt = zBase(); S.cam.x = player.x + player.w / 2; S.cam.y = player.y + player.h / 2; camUpdate(true);
    STY.reset(); LV.close();
    if (S.kind === "level") { LV.begin(hero, lvKey); if (lvKey !== "level") { player.vx = player.vy = 0; S.spawnPoint = { x: player.x, y: player.y }; S.cam.x = player.x + player.w / 2; S.cam.y = player.y + player.h / 2; camUpdate(true); } } else seedPlayground();
    setState("playing"); document.body.classList.add("story"); { const n = document.getElementById("gameNotif"); if (n) n.style.opacity = "0"; }
    const hud = document.getElementById("hud"); if (hud) hud.style.display = "none";
    document.getElementById("inGameBack").style.display = "block";
    const old = document.getElementById("mobileUI"); if (old) old.style.display = "none";
    S.touch = isTouch(); TCH.build(); TCH.show(S.touch);
    const sp = document.getElementById("stSpawn"); if (sp) sp.style.display = S.kind === "level" ? "none" : "";
  }
  function stop() {
    S.on = false; LV.close(); STY.reset(false); SND.stopAll();
    if (S.prevAimMode) { aimMode = S.prevAimMode; S.prevAimMode = null; }
    window.gameMode = "arena"; window.quadW = GAME_W; window.quadH = GAME_H; window.camX = 0; window.camY = 0;
    window.viewW = GAME_W; window.viewH = GAME_H;
    TCH.show(false);
    document.body.classList.remove("story");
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
    updatePlayer(); HX.tick(); GN.update(); WING.update(); updateEnemies(); updateBullets(); checkCollisions();
    if (player && !player.dead && frameCount % 2 === 0) spawnThrusterParticles(player, true, currentShipName);      // the flame itself is drawn by look.js, these are the sparks it leaves
    updateThrusterParticles(); FX.update();
    tick(); STY.tick(); LV.update();
    if (S.deadT > 0) { if (--S.deadT === 0) respawn(); }
    else if (player.hp <= 0) { if (WING.S.boarded) WING.eject(true); else death(); }      // a ship you boarded dies under you, not with you
  }

  // ── Backdrop and HUD (screen space) ────────────────────────
  function drawBackdrop(c2) { LOOK.backdrop(c2); LV.drawBackdrop(c2); }      // sky, then the planets of a handcrafted level
  // Faint grid and the world edge, drawn inside the camera transform so movement reads in empty space.
  function drawGrid(c2) {
    const c = S.cam, vw = GAME_W / c.zt, vh = GAME_H / c.zt, step = 400;
    const x0 = c.x - vw / 2, y0 = c.y - vh / 2;
    c2.save(); c2.lineWidth = 1 / c.zt; c2.strokeStyle = "rgba(90,140,200,0.055)"; c2.beginPath();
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
    { const hs = HX.status(); if (hs) { c2.fillStyle = hs.c; c2.fillText(hs.t, bx + bw + 60, by + 8); } if (WING.S.boarded) { c2.fillStyle = "#7dffb0"; c2.fillText("AT THE HELM: " + WING.S.boarded._name + "   (boost = leave)", bx + bw + 60, by + 20); } }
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
    AIM.draw(c2); GN.drawHUD(c2); GN.drawWheel(c2);
    // crosshair, in screen space so it never lags the camera
    const sx = aimCursor.sx, sy = aimCursor.sy;
    if (sx !== undefined) {
      c2.strokeStyle = PRM.aimed() ? "#ffffff" : "#ffe08a"; c2.lineWidth = 2; c2.globalAlpha = 0.95;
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

  // ── Frame-level helpers used by game.js hooks ──────────────
  function updatePlayerTail() { /* reserved for R2 (parry) */ }
  function info() {
    return { on: S.on, hero: S.hero, cam: { x: S.cam.x, y: S.cam.y, zt: S.cam.zt, zoomOut: S.cam.zoomOut }, charges: S.charges, maxCharges: S.maxCharges,
      dashT: S.dashT, boostOn: S.boostOn, fuel: S.fuel, maxFuel: S.maxFuel, fuelLock: S.fuelLock, mom: S.mom, tier: S.tier, deadT: S.deadT, vibes: S.vibes, lastVibe: S.lastVibe };
  }
  function legacyVisible() { return /[?&]legacy=1/.test(location.search); }

  return { T, S, active, start, stop, leave, frame, sizeEnemy, sizeHero, sizeFor, camUpdate, camTransform, toWorldX, toWorldY, zBase, aimInput,
    boostStep, boostToggle, dash, dashReady, dashVelocity, addMomentum, onHit, onLanded, onKill, buzz, spawnNext, spawnAt, drawBackdrop, drawGrid, drawHUD,
    info, m: S.m, buildTouch: () => TCH.build(), showTouch: (v) => TCH.show(v), layoutState: () => TCH.layoutState(), layoutApply: () => TCH.layoutApply(), layoutEdit: (v) => TCH.layoutEdit(v), layoutSelect: (id) => TCH.layoutSelect(id),
    layoutSet: (id, p) => TCH.layoutSet(id, p), layoutReset: () => TCH.layoutReset(), get LAY_IDS() { return TCH.LAY_IDS; }, get LAY_NAME() { return TCH.LAY_NAME; }, layoutSel: () => TCH.layoutSel(), legacyVisible, isTouch, tick, poll, timeK, updatePlayerTail };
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
