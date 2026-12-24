// fx.js - Step 4 (V1.11.4): game feel.
// One global, FX. It only DRAWS and nudges the camera and the clock. It never changes hp, damage,
// movement or AI, so with every switch off the game plays exactly as before.
//
// What lives here: shake presets and camera kick, hit-stop, boss slow motion, a pooled particle
// system (fixed typed arrays, nothing allocated per frame), muzzle flashes, shield rippling and
// shield-down bursts, damage numbers, thruster trails that grow with speed, a unique effect for each
// ship special, dodge effects, the low-hull warning, the chromatic hit flash and the off-screen
// threat arrows for Descent.
//
// Every number you may want to tune is in the tables right below.

const FX_SHAKE = {          // amounts go through addShake, so the Settings slider scales all of them
  heavyFire: 2.2, shieldDown: 6, shieldDownEnemy: 2.4, overheat: 6.5, gunBroken: 4,
  boost: 3.2, missile: 3.2, missileAoe: 0.03, special: 5, bossKill: 16, dodge: 1.6,
};
const FX_HITSTOP = { big: 3, huge: 6, bigSize: 6, hugeSize: 8, cooldown: 16 };   // frames at 60Hz; size is ENEMIES[type].size
const FX_SLOWMO  = { scale: 0.4, ms: 1000, inMs: 70, outMs: 280 };                // boss kills; real time, not game time
const FX_HULL    = { warnAt: 0.25 };                                              // fraction of max hull
const FX_THREAT  = { range: 1600, max: 6 };                                       // Descent off-screen enemy arrows
// What each quality level keeps. 0 is off. burst scales particle counts, pool is the particle cap.
const FX_QUALITY = {
  low:    { pool: 96,  burst: 0.45, muzzle: 0, numbers: 0, chroma: 0, trails: 0, aura: 0, ghosts: 0, ripple: 0 },
  medium: { pool: 180, burst: 0.75, muzzle: 1, numbers: 1, chroma: 1, trails: 1, aura: 1, ghosts: 1, ripple: 1 },
  high:   { pool: 360, burst: 1.0,  muzzle: 1, numbers: 1, chroma: 1, trails: 1, aura: 1, ghosts: 1, ripple: 1 },
};
// One look per ship special. style picks the shape, c and c2 are the two colours.
const FX_SPECIALS = {
  Starlight:   { c: "#66e0ff", c2: "#ffffff", style: "afterimage" },   // speed ghosts
  Falcon:      { c: "#d9c8ff", c2: "#ffffff", style: "phase" },        // flickering phase shell
  Rouge:       { c: "#ff7a33", c2: "#ffd24a", style: "vents" },        // venting heat, fast pulses
  Marauder:    { c: "#ffb347", c2: "#fff1c2", style: "hex" },          // armour plating
  Wasp:        { c: "#ffe14a", c2: "#ffffff", style: "orbit" },        // wingman orbit
  Supernova:   { c: "#ffd76a", c2: "#ffffff", style: "star" },         // resupply starburst
  Bulwark:     { c: "#5aa8ff", c2: "#d6ecff", style: "radar" },        // PDC radar sweep
  Tempest:     { c: "#5dff9a", c2: "#c8ffe0", style: "heal" },         // healing pulses
  Nemesis:     { c: "#ff4d4d", c2: "#ffb0a0", style: "arcs" },         // overclock lightning
  Prometheus:  { c: "#ff9a3c", c2: "#ffe0b0", style: "reticle" },      // torpedo reticle
  Leviathan:   { c: "#ffd24a", c2: "#fff6d0", style: "brackets" },     // fleet brackets
  Dominion:    { c: "#7fd0ff", c2: "#ffffff", style: "implode" },      // charge-up, release on fire
  Comet:       { c: "#35f0d0", c2: "#e8fffa", style: "glitch" },       // ghost-mode glitch
  Retribution: { c: "#ff3c5a", c2: "#35f0d0", style: "vortex" },       // twin vortex
  Vengeance:   { c: "#ff2244", c2: "#ff9aa8", style: "heartbeat" },    // pulsing red heartbeat
};

const FX = (function () {
  "use strict";
  const MAXP = 360, MAXR = 72, MAXT = 28, TL = 14;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  let th = 0, tn = 0, trailRatio = 0;   // trail history: write head, filled length, speed ratio

  function gs() { return (typeof gameSettings !== "undefined" && gameSettings) || {}; }
  function Q() { return FX_QUALITY[gs().quality] || FX_QUALITY.high; }
  function rf() { return !!gs().reduceFlash; }
  // Is this effect switched on at the current quality? Names not in the table are always on.
  function on(name) {
    const q = Q();
    if (name === "chroma" && rf()) return false;
    return name in q ? !!q[name] : true;
  }
  function inPlay() { return typeof state !== "undefined" && state === "playing"; }

  // ── Particles: fixed typed arrays, swap-remove, no per-frame allocation ─────
  const px = new Float32Array(MAXP), py = new Float32Array(MAXP), pvx = new Float32Array(MAXP), pvy = new Float32Array(MAXP);
  const plife = new Float32Array(MAXP), pmax = new Float32Array(MAXP), psize = new Float32Array(MAXP), pdrag = new Float32Array(MAXP);
  const pcol = new Uint16Array(MAXP), pkind = new Uint8Array(MAXP);   // kind 0 dot, 1 streak
  let pn = 0;
  const pal = [], palIdx = {};
  function colId(c) { let i = palIdx[c]; if (i === undefined) { if (pal.length > 220) return 0; i = pal.length; pal.push(c); palIdx[c] = i; } return i; }
  colId("#ffffff");
  function addP(x, y, vx, vy, life, size, col, kind, drag) {
    if (pn >= MAXP || pn >= Q().pool) return false;
    const i = pn++;
    px[i] = x; py[i] = y; pvx[i] = vx; pvy[i] = vy; plife[i] = life; pmax[i] = life; psize[i] = size;
    pcol[i] = colId(col); pkind[i] = kind; pdrag[i] = drag === undefined ? 0.9 : drag;
    return true;
  }
  // n particles around angle a0 (spread is the full width in radians; TAU is a full circle).
  function sparks(x, y, n, spd, life, size, col, kind, a0, spread, drag) {
    n = Math.max(1, Math.round(n * Q().burst));
    for (let i = 0; i < n; i++) {
      const a = a0 + (Math.random() - 0.5) * spread, s = spd * (0.45 + Math.random() * 0.7);
      if (!addP(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.7 + Math.random() * 0.6), size, col, kind, drag)) break;
    }
  }
  function burstScale() { return Q().burst; }

  // ── Rings, flashes, ghosts, lines: a fixed pool of reusable objects ─────────
  const R = []; for (let i = 0; i < MAXR; i++) R.push({ on: false, kind: "ring", x: 0, y: 0, x2: 0, y2: 0, r0: 0, r1: 0, life: 0, max: 1, col: "#fff", a: 1, lw: 2, ang: 0, w: 0, h: 0 });
  let rc = 0;
  function ring(kind, x, y, r0, r1, life, col, a, lw) {
    for (let k = 0; k < MAXR; k++) {
      const r = R[(rc + k) % MAXR];
      if (r.on) continue;
      rc = (rc + k + 1) % MAXR;
      r.on = true; r.kind = kind; r.x = x; r.y = y; r.r0 = r0; r.r1 = r1; r.life = life; r.max = life; r.col = col;
      r.a = a === undefined ? 1 : a; r.lw = lw || 2; r.ang = 0; r.w = 0; r.h = 0; r.x2 = x; r.y2 = y;
      return r;
    }
    return null;
  }

  // ── Floating damage numbers ─────────────────────────────────────────────────
  const T = []; for (let i = 0; i < MAXT; i++) T.push({ on: false, x: 0, y: 0, vy: 0, life: 0, max: 1, txt: "", col: "#fff", size: 12, val: 0 });
  function textSlot() { for (let i = 0; i < MAXT; i++) if (!T[i].on) return T[i]; return null; }

  // ── Camera kick (directional push, on top of the random shake) ──────────────
  let kx = 0, ky = 0;
  function userShake() { const v = gs().shake; return typeof v === "number" && isFinite(v) ? clamp(v, 0, 1) : 1; }
  function kick(ang, px_) { const u = userShake(); if (u <= 0) return; kx = clamp(kx - Math.cos(ang) * px_ * u, -10, 10); ky = clamp(ky - Math.sin(ang) * px_ * u, -10, 10); }
  function kicking() { return Math.abs(kx) > 0.05 || Math.abs(ky) > 0.05; }
  function kdecay() { kx *= 0.72; ky *= 0.72; if (!kicking()) { kx = 0; ky = 0; } }
  function shake(name, mult) { const b = FX_SHAKE[name]; if (b && typeof addShake === "function") addShake(b * (mult || 1)); }

  // ── Hit-stop and slow motion ────────────────────────────────────────────────
  let holdN = 0, cool = 0;
  let fz = false; const frozen = () => fz, setHold = (n) => { holdN = n; };      // V1.36: Story Mode has its own idea of how long (impact.js)
  function hitStop(frames) { if (window.gameMode === "story" && !window.GH_NOFREEZE) { IMP.freeze(frames * 1.7, true); return; } if (cool > 0 || frames <= 0) return; holdN = Math.max(holdN, frames); cool = frames + FX_HITSTOP.cooldown; }
  // Called once per logic tick from the loop: true means "skip this tick, the game is frozen".
  function hold() {
    fz = false; if (holdN <= 0) return false;
    if (!inPlay()) { holdN = 0; return false; }
    fz = true; holdN--; if (cool > 0) cool--;
    return true;
  }
  let smT = 0, smDur = 0, smScale = 1;
  function slowmo(scale, ms) { smDur = ms || FX_SLOWMO.ms; smScale = scale || FX_SLOWMO.scale; smT = 0; }
  function tickReal(dt) { if (smDur > 0) { smT += dt; if (smT >= smDur) { smDur = 0; smT = 0; } } }
  function slowK() {
    if (smDur <= 0) return 0;
    if (smT < FX_SLOWMO.inMs) return smT / FX_SLOWMO.inMs;
    if (smT > smDur - FX_SLOWMO.outMs) return Math.max(0, (smDur - smT) / FX_SLOWMO.outMs);
    return 1;
  }
  function timeScale() { return smDur <= 0 ? 1 : 1 - (1 - smScale) * slowK(); }

  // ── Colours and small helpers ───────────────────────────────────────────────
  function shieldCol(t) { return t === player ? "#66e0ff" : (t && t.isAlly ? "#66ffaa" : "#9ab4ff"); }
  function thrCol() { return (typeof getThrusterColor === "function" && typeof currentShipName !== "undefined") ? getThrusterColor(currentShipName) : "#66ccff"; }
  function isBoss(e) { return !!(e && (e.isShadowComet || e.isShadowVengance || e.isShadowVengeance || e.isBoss || e.type === "Dreadnaught")); }
  function sizeOf(e) { return (typeof ENEMIES !== "undefined" && ENEMIES[e.type] && ENEMIES[e.type].size) || 1; }
  // The ship drawn as a small arrow, used for ghosts and afterimages.
  function shipPath(c, cx, cy, ang, w, h) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const pt = (u, v) => [cx + u * ca - v * sa, cy + u * sa + v * ca];
    const p = [pt(w * 0.5, 0), pt(-w * 0.5, -h * 0.5), pt(-w * 0.28, 0), pt(-w * 0.5, h * 0.5)];
    c.beginPath(); c.moveTo(p[0][0], p[0][1]); c.lineTo(p[1][0], p[1][1]); c.lineTo(p[2][0], p[2][1]); c.lineTo(p[3][0], p[3][1]); c.closePath();
  }

  // ── Events called from game.js ──────────────────────────────────────────────
  let _crit = false;
  function noteCrit() { _crit = true; }

  let rippleBudget = 0;
  function shieldHit(t, b) {
    if (!on("ripple") || rippleBudget <= 0 || !b || typeof spawnShieldRipple !== "function") return;
    if (t._fxSh && frameCount - t._fxSh < 4) return;
    t._fxSh = frameCount; rippleBudget--;
    spawnShieldRipple(t, b.x, b.y, shieldCol(t));
  }
  let shieldToastAt = -999;
  function shieldDown(t, b) {
    if (t._fxDown && frameCount - t._fxDown < 24) return;
    t._fxDown = frameCount;
    const cx = t.x + t.w / 2, cy = t.y + t.h / 2, Rr = Math.max(t.w, t.h) * 0.65, col = shieldCol(t);
    ring("ring", cx, cy, Rr * 0.6, Rr * 1.9, 16, col, 0.95, 3);
    ring("ring", cx, cy, Rr * 0.4, Rr * 1.3, 12, "#ffffff", 0.7, 1.5);
    if (!rf()) ring("disc", cx, cy, Rr * 0.8, Rr * 1.25, 5, col, 0.3);
    sparks(cx, cy, 14, 3.6, 22, 2, col, 1, 0, TAU);
    if (typeof spawnShieldRipple === "function") spawnShieldRipple(t, b && b.x !== undefined ? b.x : cx, b && b.y !== undefined ? b.y : cy, col);
    if (t === player) {
      shake("shieldDown");
      if (frameCount - shieldToastAt > 120 && typeof HUD !== "undefined") { shieldToastAt = frameCount; label(cx, t.y - 10, "SHIELDS DOWN", "#7fd0ff", 13, 60); HUD.S.down = 90; }
    } else if (sizeOf(t) >= 4 && (!t._fxShk || frameCount - t._fxShk > 30)) { t._fxShk = frameCount; shake("shieldDownEnemy"); }
  }

  let chromaT = 0, chromaSev = 0, chromaAt = -99;
  function playerHit(t, dealt, s0, sh1) {
    const pool = (t.maxHp || 0) + (t.maxShields || 0);
    if (s0 > 0 && sh1 <= 0) shieldDown(t, null);
    if (on("chroma") && dealt >= 12 && dealt >= 0.12 * pool && frameCount - chromaAt > 18) {
      chromaAt = frameCount; chromaT = 10; chromaSev = clamp(dealt / (0.4 * pool), 0.35, 1);
    }
  }
  function onDamage(t, b, h0, s0) {
    const crit = _crit; _crit = false;
    if (!t) return;
    const sh1 = t.shields || 0, dealt = Math.max(0, h0 - t.hp) + Math.max(0, s0 - sh1);
    if (dealt <= 0) return;
    if (t === player) { playerHit(t, dealt, s0, sh1); return; }
    if (t.isAlly) return;
    if (s0 > 0) { if (sh1 <= 0) shieldDown(t, b); else shieldHit(t, b); }
    const mode = gs().dmgNumbers || "big";
    if (mode === "off" || !on("numbers")) return;
    const pool = (t.maxHp || 0) + (t.maxShields || 0);
    const big = crit || dealt >= 60 || dealt >= 0.12 * pool;
    if (mode === "big" && !big) return;
    number(t, dealt, crit, t.hp < h0);
  }
  function number(t, dealt, crit, hull) {
    const n = t._fxN;
    if (n && n.on && n.life > n.max - 10 && n.crit === crit) { n.val += dealt; n.txt = String(Math.round(n.val)); n.life = n.max; return; }   // merge fast hits
    const s = textSlot(); if (!s) return;
    s.on = true; s.x = t.x + t.w / 2 + (Math.random() - 0.5) * 14; s.y = t.y - 2; s.vy = -0.7; s.max = crit ? 56 : 42; s.life = s.max;
    s.val = dealt; s.txt = String(Math.round(dealt)); s.crit = crit; s.size = crit ? 19 : 13;
    s.col = crit ? "#ffee33" : (hull ? "#ffe3b0" : "#7fd6ff");
    t._fxN = s;
  }

  function onKill(e) {
    const boss = isBoss(e), size = sizeOf(e), cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    if (size >= FX_HITSTOP.bigSize || boss) {
      const Rr = Math.max(e.w, e.h);
      ring("ring", cx, cy, Rr * 0.3, Rr * (boss ? 2.4 : 1.6), boss ? 30 : 20, "#ffffff", 0.8, 3);
      if (!rf()) ring("disc", cx, cy, Rr * 0.4, Rr * (boss ? 1.4 : 0.9), 6, "#ffffff", 0.5);
    }
    if (boss) { hitStop(FX_HITSTOP.huge); slowmo(); shake("bossKill"); }
    else if (size >= FX_HITSTOP.hugeSize) hitStop(FX_HITSTOP.huge);
    else if (size >= FX_HITSTOP.bigSize) hitStop(FX_HITSTOP.big);
  }

  function muzzle(o, ang, w) {
    if (o === player && window.gameMode === "story" && w) IMP.shot(ang, w.size || 1); if (!on("muzzle") || !o || !w) return;
    const cap = (typeof capitalShipObj !== "undefined") ? capitalShipObj : null;
    if (o !== player && o !== cap) return;
    const size = w.size || 1, cx = o.x + o.w / 2, cy = o.y + o.h / 2, d = o.w * 0.5;
    const x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d, col = w.playerColor || "#ffffff", soft = rf();
    const c = ring("cone", x, y, 0, 10 + size * 4, 3, col, soft ? 0.35 : 0.9); if (c) { c.ang = ang; c.lw = 3 + size; }
    if (!soft) ring("disc", x, y, 2, 4 + size * 1.6, 3, "#ffffff", 0.8);
    sparks(x, y, 1 + Math.floor(size * 0.5), 4 + size, 7, 1.4, col, 1, ang, 0.5, 0.88);
    if (o === player && ((w.fireInterval || 0) >= 60 || size >= 4)) { kick(ang, Math.min(8, 2.5 + size * 0.6)); shake("heavyFire", 1 + size * 0.15); }
  }

  function boostStart() {
    if (!player) return;
    const sp = Math.hypot(player.vx || 0, player.vy || 0), ang = sp > 0.5 ? Math.atan2(player.vy, player.vx) : (player.rotation || 0);
    const cx = player.x + player.w / 2, cy = player.y + player.h / 2, bx = cx - Math.cos(ang) * player.w * 0.5, by = cy - Math.sin(ang) * player.w * 0.5, col = thrCol();
    ring("ring", bx, by, 3, 30, 12, col, 0.8, 2);
    sparks(bx, by, 12, 4.8, 16, 2.2, col, 1, ang + Math.PI, 0.8);
    shake("boost"); kick(ang, 3.4);
  }

  function missileImpact(x, y, b) {
    const Rr = (b && b.aoeRadius) || 26, col = (b && b.color) || "#ffaa44"; if (window.gameMode === "story") IMP.blast(x, y, Rr);
    ring("ring", x, y, Rr * 0.1, Rr * 0.9, 18, col, 0.9, 3);
    if (!rf()) ring("disc", x, y, Rr * 0.12, Rr * 0.55, 6, "#ffffff", 0.5);
    sparks(x, y, 8 + Rr / 12, 5, 24, 2.2, col, 1, 0, TAU);
    addShake(FX_SHAKE.missile + Math.min(10, Rr * FX_SHAKE.missileAoe));
  }

  function overheat(o) {
    if (o !== player) return;
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
    shake("overheat");
    ring("ring", cx, cy, Math.max(o.w, o.h) * 0.5, Math.max(o.w, o.h) * 1.7, 18, "#ff5522", 0.9, 3);
    sparks(cx, cy, 10, 1.2, 34, 3.4, "#d7b6a6", 0, -Math.PI / 2, 1.5, 0.96);   // steam
  }
  function gunBroken(o) {
    if (o !== player) return;
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
    shake("gunBroken");
    sparks(cx, cy, 16, 4, 22, 2, "#ffb347", 1, 0, TAU);
    ring("ring", cx, cy, 6, Math.max(o.w, o.h) * 1.4, 14, "#ffb347", 0.8, 2);
  }

  // ── Dodge and block ─────────────────────────────────────────────────────────
  function dodge(ox, oy, nx, ny) {
    if (!player) return;
    const w = player.w, h = player.h, boosted = !!player.boosting, col = boosted ? "#7fffd4" : "#ffffff";
    const ax = ox + w / 2, ay = oy + h / 2, bx = nx + w / 2, by = ny + h / 2;
    if (on("ghosts")) {
      let g = ring("ghost", ax, ay, 0, 0, 16, boosted ? "#7fffd4" : "#aee6ff", 0.55); if (g) { g.ang = player.rotation || 0; g.w = w; g.h = h; }
      if (boosted) { g = ring("ghost", (ax + bx) / 2, (ay + by) / 2, 0, 0, 12, "#7fffd4", 0.4); if (g) { g.ang = player.rotation || 0; g.w = w; g.h = h; } }
    }
    const l = ring("line", ax, ay, 0, 0, 10, col, window.gameMode === "story" ? 0.28 : 0.7, Math.max(3, h * 0.45)); if (l) { l.x2 = bx; l.y2 = by; }
    ring("ring", bx, by, 5, boosted ? 48 : 34, 12, col, 0.85, 2);
    sparks(bx, by, boosted ? 12 : 7, 3, 14, 1.6, col, 1, 0, TAU);
    shake("dodge");
  }
  function ghost(x, y, a, w, h, col, life, al) { if (!on("ghosts")) return; const g = ring("ghost", x, y, 0, 0, life, col, al); if (g) { g.ang = a; g.w = w; g.h = h; } }
  function miniDodge(t) {
    if (!t || (t._fxMd && frameCount - t._fxMd < 8)) return;
    t._fxMd = frameCount;
    const cx = t.x + t.w / 2, cy = t.y + t.h / 2, Rr = Math.max(t.w, t.h);
    ring("ring", cx, cy, Rr * 0.4, Rr * 0.95, 9, "#cfe8ff", 0.65, 1.5);
    sparks(cx, cy, 4, 2.4, 10, 1.4, "#cfe8ff", 1, 0, TAU);
  }
  function block(t, b) {
    if (!t || (t._fxBl && frameCount - t._fxBl < 5)) return;
    t._fxBl = frameCount;
    const S = FX_SPECIALS[typeof currentShipName !== "undefined" ? currentShipName : ""] || { c: "#ffffff" };
    const x = b && b.x !== undefined ? b.x : t.x + t.w / 2, y = b && b.y !== undefined ? b.y : t.y + t.h / 2;
    ring("ring", x, y, 2, 16, 9, S.c, 0.9, 2);
    sparks(x, y, 4, 3, 10, 1.5, S.c, 1, 0, TAU);
  }

  // ── Specials ────────────────────────────────────────────────────────────────
  let specWas = false, specT = 0, specShip = "", arcs = null, aEvery = 0;
  function specialOn() {
    if (!player || player.dead || typeof currentShipName === "undefined") return false;
    const n = currentShipName;
    if (n === "Vengeance") return !!player.revengeActive;
    if (n === "Dominion") return !!player.dominionOvercharged;
    return !!player.specialActive;
  }
  function pc() { return [player.x + player.w / 2, player.y + player.h / 2, Math.max(player.w, player.h) * 0.5]; }
  function specStart() {
    const S = FX_SPECIALS[specShip]; if (!S || !on("aura")) return;
    const [cx, cy, r] = pc();
    if (S.style === "implode") return;                    // Dominion is a charge: the burst is on release
    ring("ring", cx, cy, r, r * 4.5, 22, S.c, 0.9, 3);
    ring("ring", cx, cy, r, r * 3, 16, S.c2, 0.7, 2);
    if (S.style === "vortex") ring("ring", cx, cy, r, r * 5.5, 28, S.c2, 0.7, 2);
    if (!rf()) ring("disc", cx, cy, r * 1.4, r * 2.6, 5, S.c2, S.style === "heartbeat" ? 0.45 : 0.3);
    if (S.style === "afterimage") { const a = Math.atan2(player.vy || 0, player.vx || 1) + Math.PI; sparks(cx, cy, 12, 6, 18, 1.8, S.c, 1, a, 0.6, 0.9); }
    sparks(cx, cy, 16, 4.5, 24, 2, S.c, 1, 0, TAU);
    sparks(cx, cy, 8, 3, 20, 2, S.c2, 0, 0, TAU);
    shake("special");
  }
  function specEnd() {
    const S = FX_SPECIALS[specShip]; if (!S || !on("aura") || !player) return;
    const [cx, cy, r] = pc();
    if (S.style === "implode") {                          // release
      ring("ring", cx, cy, r, r * 6, 22, S.c, 0.95, 4);
      ring("ring", cx, cy, r, r * 3.4, 14, S.c2, 0.8, 2);
      if (!rf()) ring("disc", cx, cy, r * 1.5, r * 3.2, 6, "#ffffff", 0.5);
      sparks(cx, cy, 22, 6, 24, 2.2, S.c, 1, 0, TAU);
      shake("special", 1.5);
      return;
    }
    ring("ring", cx, cy, r * 2.4, r * 0.8, 14, S.c, 0.6, 2);
    sparks(cx, cy, 8, 2.2, 16, 1.6, S.c2, 0, 0, TAU);
  }
  function makeArcs() {
    if (!arcs) { arcs = []; for (let i = 0; i < 3; i++) arcs.push(new Float32Array(12)); }
    const [cx, cy, r] = pc();
    for (let i = 0; i < 3; i++) {
      const a0 = Math.random() * TAU, A = arcs[i];
      for (let k = 0; k < 6; k++) {
        const rr = r * (1.0 + k * 0.3), aa = a0 + (Math.random() - 0.5) * 0.5 * k;
        A[k * 2] = cx + Math.cos(aa) * rr; A[k * 2 + 1] = cy + Math.sin(aa) * rr;
      }
    }
  }
  function specTick() {
    const S = FX_SPECIALS[specShip]; if (!S || !on("aura")) return;
    const [cx, cy, r] = pc(), t = specT;
    switch (S.style) {
      case "vents":
        if (t % 12 === 0) ring("ring", cx, cy, r * 0.8, r * 1.8, 12, S.c, 0.6, 2);
        if (t % 2 === 0) { const a = Math.random() * TAU; addP(cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a) * 3, Math.sin(a) * 3, 10, 1.5, S.c2, 1, 0.9); }
        break;
      case "radar": if (t % 24 === 0) ring("ring", cx, cy, r * 0.8, r * 2.8, 22, S.c, 0.5, 2); break;
      case "heal":
        if (t % 30 === 0) ring("ring", cx, cy, r, 140, 28, S.c, 0.5, 2);
        if (t % 4 === 0) addP(cx + (Math.random() - 0.5) * r * 3, cy + (Math.random() - 0.5) * r * 2, 0, -1.1, 26, 2.4, S.c2, 0, 1);
        break;
      case "implode":
        if (t % 2 === 0) {
          const a = Math.random() * TAU, d = r * 3.4;
          addP(cx + Math.cos(a) * d, cy + Math.sin(a) * d, -Math.cos(a) * d / 16, -Math.sin(a) * d / 16, 16, 2, t % 4 === 0 ? S.c2 : S.c, 0, 1);
        }
        break;
      case "heartbeat":
        if (t % 36 === 4) ring("ring", cx, cy, r, r * 2.6, 14, S.c, 0.7, 3);
        else if (t % 36 === 11) ring("ring", cx, cy, r, r * 2, 12, S.c, 0.5, 2);
        if (t % 3 === 0) addP(cx + (Math.random() - 0.5) * r * 2, cy + (Math.random() - 0.5) * r, 0, -0.9, 24, 2, S.c2, 0, 1);
        break;
      case "arcs": if (!arcs || t % (rf() ? 8 : 2) === 0) makeArcs(); break;
    }
  }
  function drawAura() {
    if (!specWas || !on("aura") || !player || player.dead) return;
    const S = FX_SPECIALS[specShip]; if (!S) return;
    const [cx, cy, r] = pc(), t = specT, steady = rf();
    ctx.save();
    ctx.globalCompositeOperation = "lighter"; ctx.lineWidth = 2; ctx.strokeStyle = S.c; ctx.fillStyle = S.c;
    switch (S.style) {
      case "afterimage":
        for (let i = 2; i < tn; i += 2) { const k = trailAt(i); ctx.globalAlpha = 0.3 * (1 - i / tn); shipPath(ctx, k[0], k[1], k[2], player.w, player.h); ctx.fill(); }
        break;
      case "phase": {
        const a = steady ? 0.5 : 0.35 + 0.35 * ((t >> 1) & 1), j = steady ? 0 : (t % 4 < 2 ? 2 : -2);
        ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(cx, cy, r * 1.5, 0, TAU); ctx.stroke();
        ctx.globalAlpha = a * 0.6; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(cx, cy, r * 1.25, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = 0.25; shipPath(ctx, cx + j, cy, player.rotation || 0, player.w, player.h); ctx.fill();
        break; }
      case "vents":
        ctx.strokeStyle = S.c2; ctx.globalAlpha = 0.8;
        for (let k = 0; k < 3; k++) { const a = t * 0.35 + k * 2.094; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 1.0, cy + Math.sin(a) * r * 1.0); ctx.lineTo(cx + Math.cos(a) * r * 1.5, cy + Math.sin(a) * r * 1.5); ctx.stroke(); }
        break;
      case "hex":
        ctx.globalAlpha = 0.8; ctx.beginPath();
        for (let k = 0; k < 6; k++) { const a = t * 0.02 + k * TAU / 6; ctx[k ? "lineTo" : "moveTo"](cx + Math.cos(a) * r * 1.35, cy + Math.sin(a) * r * 1.35); }
        ctx.closePath(); ctx.stroke(); ctx.globalAlpha = 0.08; ctx.fill();
        break;
      case "orbit":
        ctx.fillStyle = S.c2;
        for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { const a = t * 0.12 + k * 2.094 - j * 0.18; ctx.globalAlpha = 0.9 - j * 0.3; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * 1.4, cy + Math.sin(a) * r * 1.4, 3 - j * 0.7, 0, TAU); ctx.fill(); }
        break;
      case "star": {
        const L = r * (1.5 + 0.3 * Math.sin(t * 0.2)); ctx.globalAlpha = 0.7;
        for (let k = 0; k < 8; k++) { const a = t * 0.02 + k * TAU / 8; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 1.1, cy + Math.sin(a) * r * 1.1); ctx.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); ctx.stroke(); }
        ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(cx, cy, r * 1.1, 0, TAU); ctx.stroke();
        break; }
      case "radar": {
        const a = t * 0.15; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(cx, cy, r * 2.4, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.65; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 2.4, cy + Math.sin(a) * r * 2.4); ctx.stroke();
        ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - 0.3) * r * 2.4, cy + Math.sin(a - 0.3) * r * 2.4); ctx.stroke();
        break; }
      case "heal":
        ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(cx, cy, r * 1.4, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.9; ctx.strokeStyle = S.c2; ctx.beginPath(); ctx.moveTo(cx - 5, cy - r * 1.4 - 9); ctx.lineTo(cx + 5, cy - r * 1.4 - 9); ctx.moveTo(cx, cy - r * 1.4 - 14); ctx.lineTo(cx, cy - r * 1.4 - 4); ctx.stroke();
        break;
      case "arcs":
        if (arcs) { ctx.globalAlpha = steady ? 0.5 : 0.85; ctx.lineWidth = 1.8; ctx.strokeStyle = "#ff8a66"; for (const A of arcs) { ctx.beginPath(); ctx.moveTo(A[0], A[1]); for (let k = 1; k < 6; k++) ctx.lineTo(A[k * 2], A[k * 2 + 1]); ctx.stroke(); } }
        ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(cx, cy, r * 1.2, 0, TAU); ctx.stroke();
        break;
      case "reticle":
        ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(cx, cy, r * 1.5, 0, TAU); ctx.stroke(); ctx.globalAlpha = 0.9;
        for (let k = 0; k < 4; k++) { const a = t * 0.03 + k * Math.PI / 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 1.35, cy + Math.sin(a) * r * 1.35); ctx.lineTo(cx + Math.cos(a) * (r * 1.35 + 9), cy + Math.sin(a) * (r * 1.35 + 9)); ctx.stroke(); }
        break;
      case "brackets": {
        const br = (x, y, hs, arm) => { ctx.beginPath(); for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(x + sx * hs, y + sy * (hs - arm)); ctx.lineTo(x + sx * hs, y + sy * hs); ctx.lineTo(x + sx * (hs - arm), y + sy * hs); } ctx.stroke(); };
        ctx.lineWidth = 3; ctx.globalAlpha = steady ? 0.9 : 0.75 + 0.25 * Math.sin(t * 0.15); br(cx, cy, r * 1.45, 11);
        if (typeof allies !== "undefined") { let n = 0; for (const a of allies) { if (a.dead) continue; if (++n > 6) break; br(a.x + a.w / 2, a.y + a.h / 2, Math.max(a.w, a.h) * 0.62, 6); } }
        break; }
      case "implode": {
        const ph = (t % 30) / 30, rr = r * 3.4 * (1 - ph);
        ctx.globalAlpha = 0.25 + 0.55 * ph; ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, rr), 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.12 + 0.18 * Math.sin(t * 0.3) ** 2; ctx.fillStyle = S.c2; ctx.beginPath(); ctx.arc(cx, cy, r * 0.45, 0, TAU); ctx.fill();
        break; }
      case "glitch":
        ctx.globalAlpha = steady ? 0.3 : 0.45;
        for (let k = 0; k < 3; k++) { const sy = cy - r + ((t * 3 + k * 17) % Math.max(4, r * 2)), ox = steady ? 0 : Math.sin(t * 1.7 + k * 2) * 8; ctx.fillRect(cx - r * 1.2 + ox, sy, r * 2.4, 2); }
        ctx.globalAlpha = 0.4; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(cx, cy, r * 1.3, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        break;
      case "vortex":
        ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(cx, cy, r * 1.5, t * 0.08, t * 0.08 + Math.PI * 1.2); ctx.stroke();
        ctx.strokeStyle = S.c2; ctx.beginPath(); ctx.arc(cx, cy, r * 1.9, -t * 0.06, -t * 0.06 + Math.PI * 1.2); ctx.stroke();
        break;
      case "heartbeat": {
        const ph = (t % 36) / 36, bt = (c) => Math.max(0, 1 - Math.abs(ph - c) / 0.07), pulse = bt(0.1) + 0.6 * bt(0.3);
        ctx.globalAlpha = 0.35 + 0.5 * Math.min(1, pulse); ctx.beginPath(); ctx.arc(cx, cy, r * (1.15 + 0.4 * pulse), 0, TAU); ctx.stroke();
        break; }
    }
    ctx.restore();
  }

  // ── Trail history (player) ──────────────────────────────────────────────────
  const tX = new Float32Array(TL), tY = new Float32Array(TL), tA = new Float32Array(TL), _tk = [0, 0, 0];
  function trailAt(i) { const j = (th - 1 - i + TL * 2) % TL; _tk[0] = tX[j]; _tk[1] = tY[j]; _tk[2] = tA[j]; return _tk; }
  function trailPush() {
    tX[th] = player.x + player.w / 2; tY[th] = player.y + player.h / 2; tA[th] = player.rotation || 0; th = (th + 1) % TL; if (tn < TL) tn++;
    const sp = Math.hypot(player.vx || 0, player.vy || 0); trailRatio = Math.min(1.6, sp / Math.max(0.5, player.maxSpeed || 3));
  }
  // Used by spawnThrusterParticles: 0 when trails are off, else how fast the ship is against its top speed.
  function trailK(obj, spd) { return on("trails") ? Math.min(1.6, spd / Math.max(0.5, obj.maxSpeed || 3)) : 0; }
  // one soft ribbon of light that thins out behind the ship (V1.38); pieces with round ends showed as a row of discs
  function ribbon(w, a0) {
    const P = []; for (let i = 0; i < tn; i++) { const k = trailAt(i), q = P[P.length - 1]; if (q && Math.hypot(k[0] - q[0], k[1] - q[1]) < 1.5) continue; if (q && Math.hypot(k[0] - q[0], k[1] - q[1]) > 260) break; P.push([k[0], k[1]]); } const n = P.length; if (n < 3) return;
    const e = P[n - 1], s = P[0], g = ctx.createLinearGradient(s[0], s[1], e[0], e[1]), c = thrCol(); g.addColorStop(0, c); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = g;
    for (const [q, a] of [[1, 0.40], [0.62, 0.55], [0.28, 0.85]]) { ctx.globalAlpha = Math.min(1, a0 * a * 1.5); ctx.beginPath(); for (let d = 1; d >= -1; d -= 2) for (let j = 0; j < n; j++) { const i = d > 0 ? j : n - 1 - j, A = P[Math.max(0, i - 1)], B = P[Math.min(n - 1, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, h = w * 0.5 * q * (1 - i / (n - 1)) * d, x = P[i][0] - (B[1] - A[1]) / l * h, y = P[i][1] + (B[0] - A[0]) / l * h; if (d > 0 && !j) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function drawTrail() {
    if (!on("trails") || !player || player.dead || trailRatio < 0.6 || tn < 3) return;
    const w = player.h * 0.55 * Math.min(1, trailRatio), a0 = 0.3 * Math.min(1, trailRatio - 0.5);
    if (window.gameMode === "story") { ribbon(w, a0); return; }
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = thrCol(); ctx.lineCap = "round";
    let k = trailAt(0), x0 = k[0], y0 = k[1];
    for (let i = 1; i < tn; i++) {
      k = trailAt(i); ctx.globalAlpha = a0 * (1 - i / tn); ctx.lineWidth = Math.max(0.5, w * (1 - i / tn));
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(k[0], k[1]); ctx.stroke(); x0 = k[0]; y0 = k[1];
    }
    ctx.restore();
  }

  // ── Hull warning, beep ──────────────────────────────────────────────────────
  let hullT = 0, vig = null, vigW = 0, vigH = 0;
  function beep(sev) {
    try {
      if (typeof audioCtx === "undefined" || !audioCtx || audioCtx.state !== "running") return;
      if (gs().mute || !(gs().volume > 0) || (typeof gamePaused !== "undefined" && gamePaused)) return;
      const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t0 = audioCtx.currentTime;
      o.type = "sine"; o.frequency.value = 640 + 180 * sev;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.07 * gs().volume, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
      o.connect(g); g.connect(audioCtx.destination); o.start(t0); o.stop(t0 + 0.1);
    } catch (e) {}
  }
  function hullSev() {
    if (!player || player.dead || !(player.maxHp > 0)) return 0;
    const f = player.hp / player.maxHp;
    return f >= FX_HULL.warnAt ? 0 : clamp(1 - f / FX_HULL.warnAt, 0, 1);
  }
  function vignette() {
    if (!vig || vigW !== GAME_W || vigH !== GAME_H) {
      vig = document.createElement("canvas"); vigW = vig.width = GAME_W; vigH = vig.height = GAME_H;
      const c = vig.getContext("2d"), g = c.createRadialGradient(GAME_W / 2, GAME_H / 2, GAME_H * 0.35, GAME_W / 2, GAME_H / 2, GAME_W * 0.65);
      g.addColorStop(0, "rgba(255,0,20,0)"); g.addColorStop(1, "rgba(255,0,20,1)"); c.fillStyle = g; c.fillRect(0, 0, GAME_W, GAME_H);
    }
    return vig;
  }

  // ── Per-step update ─────────────────────────────────────────────────────────
  function removeP(i) {
    pn--;
    if (i < pn) { px[i] = px[pn]; py[i] = py[pn]; pvx[i] = pvx[pn]; pvy[i] = pvy[pn]; plife[i] = plife[pn]; pmax[i] = pmax[pn]; psize[i] = psize[pn]; pdrag[i] = pdrag[pn]; pcol[i] = pcol[pn]; pkind[i] = pkind[pn]; }
  }
  function update() {
    if (cool > 0) cool--;
    rippleBudget = 6;
    for (let i = 0; i < pn; i++) {
      if (--plife[i] <= 0) { removeP(i); i--; continue; }
      px[i] += pvx[i]; py[i] += pvy[i]; pvx[i] *= pdrag[i]; pvy[i] *= pdrag[i];
    }
    for (let i = 0; i < MAXR; i++) { const r = R[i]; if (r.on && --r.life <= 0) r.on = false; }
    for (let i = 0; i < MAXT; i++) { const s = T[i]; if (s.on) { s.y += s.vy; s.vy *= 0.96; if (--s.life <= 0) s.on = false; } }
    if (chromaT > 0) chromaT--;
    if (!player || typeof currentShipName === "undefined") return;
    if (player.dead) { specWas = false; return; }
    if (on("trails") || specShip && FX_SPECIALS[specShip] && FX_SPECIALS[specShip].style === "afterimage") trailPush();
    // special start and end are detected from the flags, so every activation path gets its effect
    if (currentShipName !== specShip) { specShip = currentShipName; specWas = false; specT = 0; }
    const now = specialOn();
    if (now && !specWas) { specT = 0; specStart(); } else if (!now && specWas) specEnd();
    specWas = now;
    if (now) { specT++; specTick(); }
    // summoned allies warp in
    if (on("aura") && typeof allies !== "undefined") for (let i = 0; i < allies.length; i++) {
      const a = allies[i]; if (a._fxSeen) continue; a._fxSeen = true;
      if (a.tempAlly || a.retributionAlly) {
        const cx = a.x + a.w / 2, cy = a.y + a.h / 2, S = FX_SPECIALS[currentShipName] || { c: "#ffe14a", c2: "#ffffff" };
        ring("ring", cx, cy, 2, Math.max(a.w, a.h) * 1.3, 16, S.c, 0.9, 2);
        if (!rf()) ring("disc", cx, cy, 4, Math.max(a.w, a.h) * 0.8, 5, S.c2, 0.45);
        sparks(cx, cy, 10, 3, 16, 1.8, S.c2, 1, 0, TAU);
      }
    }
    // low hull beep
    const sev = hullSev();
    if (sev > 0) { hullT++; const period = Math.round(72 - 34 * sev); if (hullT % period === 1) beep(sev); } else hullT = 0;
  }

  // ── Drawing ─────────────────────────────────────────────────────────────────
  function drawRings() {
    for (let i = 0; i < MAXR; i++) {
      const r = R[i]; if (!r.on || fz && r.life === r.max && r.kind !== "cone") continue;
      const k = 1 - r.life / r.max, al = r.a * (r.life / r.max);
      ctx.save(); ctx.globalAlpha = al;
      switch (r.kind) {
        case "ring": if (window.gameMode === "story" && r.r1 > 26 && r.r1 > r.r0) { ctx.globalCompositeOperation = "lighter"; LOOK.shock(ctx, r.x, r.y, Math.max(1, r.r0 + (r.r1 - r.r0) * (1 - (1 - k) * (1 - k))), r.col, Math.min(1, al * (0.55 + 0.16 * r.lw))); break; } ctx.strokeStyle = r.col; ctx.lineWidth = Math.max(0.8, r.lw * (1 - k * 0.6)); ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(0.5, r.r0 + (r.r1 - r.r0) * k), 0, TAU); ctx.stroke(); break;
        case "disc": ctx.globalCompositeOperation = "lighter"; if (window.gameMode === "story") { LOOK.light(ctx, r.x, r.y, Math.max(1, (r.r0 + (r.r1 - r.r0) * k) * 1.5), r.col, Math.min(1, al * 1.3)); break; } ctx.fillStyle = r.col; ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(0.5, r.r0 + (r.r1 - r.r0) * k), 0, TAU); ctx.fill(); break;
        case "cone": {
          ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = r.col; const L = r.r1 * (1 - k * 0.4), wd = r.lw;
          ctx.translate(r.x, r.y); ctx.rotate(r.ang); ctx.beginPath(); ctx.moveTo(0, -wd * 0.5); ctx.lineTo(L, 0); ctx.lineTo(0, wd * 0.5); ctx.closePath(); ctx.fill(); break; }
        case "ghost": ctx.globalCompositeOperation = "lighter"; if (window.gameMode === "story") LOOK.ghost(ctx, r.x, r.y, r.ang, r.w, r.col); else { ctx.fillStyle = r.col; shipPath(ctx, r.x, r.y, r.ang, r.w, r.h); ctx.fill(); } break;
        case "line": ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = r.col; ctx.lineCap = "round"; ctx.lineWidth = Math.max(0.8, r.lw * (1 - k)); ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x2, r.y2); ctx.stroke(); break;
      }
      ctx.restore();
    }
  }
  // One draw call per particle, on purpose: batching them into shared paths was measured and is slower
  // here, because the particles are scattered and one big path makes the rasteriser cover its whole box.
  function drawParticles() {
    if (pn === 0) return;
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    let last = -1;
    for (let i = 0; i < pn; i++) {
      const f = plife[i] / pmax[i];
      if (pcol[i] !== last) { last = pcol[i]; ctx.fillStyle = ctx.strokeStyle = pal[last]; }
      ctx.globalAlpha = f;
      if (pkind[i] === 1) { ctx.lineWidth = Math.max(0.6, psize[i] * f); ctx.beginPath(); ctx.moveTo(px[i], py[i]); ctx.lineTo(px[i] - pvx[i] * 2.2, py[i] - pvy[i] * 2.2); ctx.stroke(); }
      else { const s = Math.max(0.8, psize[i] * (0.4 + 0.6 * f)); ctx.fillRect(px[i] - s / 2, py[i] - s / 2, s, s); }
    }
    ctx.restore();
  }
  function drawTexts() {
    let any = false; for (let i = 0; i < MAXT; i++) if (T[i].on) { any = true; break; }
    if (!any) return;
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    for (let i = 0; i < MAXT; i++) {
      const s = T[i]; if (!s.on) continue;
      const f = s.life / s.max, pop = s.max - s.life < 5 ? 1 + 0.25 * (1 - (s.max - s.life) / 5) : 1;
      ctx.globalAlpha = Math.min(1, f * 2.2);
      ctx.font = "bold " + Math.round(s.size * pop) + "px monospace";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.75)"; ctx.strokeText(s.txt, s.x, s.y);
      ctx.fillStyle = s.col; ctx.fillText(s.txt, s.x, s.y);
    }
    ctx.restore();
  }
  // World space, inside the shake transform.
  function draw() {
    if (typeof ctx === "undefined") return;
    drawTrail(); drawRings(); drawParticles(); drawAura(); drawTexts();
  }

  // Descent: arrows at the screen edge for enemies you cannot see yet.
  const _thr = [];
  function drawThreats() {
    _thr.length = 0;
    if (window.gameMode !== "descent" || typeof descentActive === "undefined" || !descentActive || !inPlay() || !player) return;
    const cx0 = window.camX || 0, cy0 = window.camY || 0, pcx = player.x + player.w / 2, pcy = player.y + player.h / 2, pad = 28;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i]; if (e.dead || e.isHunter) continue;
      const sx = e.x + e.w / 2 - cx0, sy = e.y + e.h / 2 - cy0;
      if (sx > 0 && sx < GAME_W && sy > 0 && sy < GAME_H) continue;     // already on screen
      const d = Math.hypot(e.x + e.w / 2 - pcx, e.y + e.h / 2 - pcy);
      if (d > FX_THREAT.range) continue;
      _thr.push({ sx, sy, d });
    }
    if (!_thr.length) return;
    _thr.sort((a, b) => a.d - b.d);
    ctx.save();
    for (let i = 0; i < _thr.length && i < FX_THREAT.max; i++) {
      const th_ = _thr[i], dx = th_.sx - GAME_W / 2, dy = th_.sy - GAME_H / 2;
      const k = Math.min((GAME_W / 2 - pad) / Math.max(1, Math.abs(dx)), (GAME_H / 2 - pad) / Math.max(1, Math.abs(dy)));
      const x = GAME_W / 2 + dx * k, y = GAME_H / 2 + dy * k, ang = Math.atan2(dy, dx), near = 1 - clamp(th_.d / FX_THREAT.range, 0, 1);
      const sz = 6 + near * 6;
      ctx.translate(x, y); ctx.rotate(ang);
      ctx.globalAlpha = 0.3 + 0.65 * near; ctx.fillStyle = "#ff4455";
      ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.7, -sz * 0.75); ctx.lineTo(-sz * 0.35, 0); ctx.lineTo(-sz * 0.7, sz * 0.75); ctx.closePath(); ctx.fill();
      ctx.rotate(-ang); ctx.translate(-x, -y);
    }
    ctx.restore();
  }
  // Screen space, after the camera transform is undone.
  function drawScreen() {
    if (typeof ctx === "undefined") return;
    const sev = hullSev();
    if (sev > 0) {
      const a = rf() ? 0.2 + 0.25 * sev : (0.18 + 0.4 * sev) * (0.55 + 0.45 * Math.sin(hullT * (0.09 + 0.07 * sev)));
      ctx.save(); ctx.globalAlpha = clamp(a, 0, 0.7); ctx.drawImage(vignette(), 0, 0); ctx.restore();
    }
    if (chromaT > 0 && on("chroma")) {
      const f = chromaT / 10, wd = 70 + chromaSev * 90, a = 0.55 * f * chromaSev;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      let g = ctx.createLinearGradient(0, 0, wd, 0); g.addColorStop(0, "rgba(255,40,70," + a.toFixed(3) + ")"); g.addColorStop(1, "rgba(255,40,70,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, wd, GAME_H);
      g = ctx.createLinearGradient(GAME_W, 0, GAME_W - wd, 0); g.addColorStop(0, "rgba(40,220,255," + a.toFixed(3) + ")"); g.addColorStop(1, "rgba(40,220,255,0)"); ctx.fillStyle = g; ctx.fillRect(GAME_W - wd, 0, wd, GAME_H);
      ctx.restore();
    }
    const sk = slowK();
    if (sk > 0 && !rf()) {
      const g = ctx.createRadialGradient(GAME_W / 2, GAME_H / 2, GAME_H * 0.3, GAME_W / 2, GAME_H / 2, GAME_W * 0.7);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0," + (0.45 * sk).toFixed(3) + ")");
      ctx.save(); ctx.fillStyle = g; ctx.fillRect(0, 0, GAME_W, GAME_H); ctx.restore();
    }
    drawThreats();
  }

  function clear() {
    pn = 0; for (let i = 0; i < MAXR; i++) R[i].on = false; for (let i = 0; i < MAXT; i++) T[i].on = false;
    holdN = 0; cool = 0; smDur = 0; smT = 0; kx = ky = 0; chromaT = 0; specWas = false; specT = 0; tn = 0; th = 0; hullT = 0; trailRatio = 0;
  }
  function stats() {
    let r = 0, t = 0; for (let i = 0; i < MAXR; i++) if (R[i].on) r++; for (let i = 0; i < MAXT; i++) if (T[i].on) t++;
    return { particles: pn, rings: r, texts: t, hold: holdN, slow: timeScale(), special: specWas ? specShip : "", kick: kicking(), threats: Math.min(_thr.length, FX_THREAT.max) };
  }

  // Step 5: small public emitters so combat.js reuses the pools instead of making its own.
  function label(x, y, txt, col, size, life) {
    if (!on("numbers")) return; size = size || 12; const lw = txt.length * size * 0.3;
    // words never lie on top of each other: the same one again just lives longer, a new one goes on top of the pile
    for (let q = 0; q < MAXT; q++) { const o = T[q]; if (o.on && o.txt === txt && !o.val && Math.abs(o.x - x) < 90 && Math.abs(o.y - y) < 70) { o.max = life || 50; o.life = o.max; return; } }
    for (let n = 0; n < 5; n++) { let hit = false; for (let q = 0; q < MAXT; q++) { const o = T[q]; if (o.on && o.txt && !o.val && o.life > 8 && Math.abs(o.x - x) < lw + o.txt.length * o.size * 0.3 && Math.abs(o.y - y) < (size + o.size) * 0.56) { y = o.y - (size + o.size) * 0.6; hit = true; break; } } if (!hit) break; }
    const s = textSlot(); if (!s) return;
    s.on = true; s.x = x; s.y = y; s.vy = -0.55; s.max = life || 50; s.life = s.max; s.val = 0; s.txt = txt; s.crit = false; s.size = size || 12; s.col = col || "#ffffff";
  }
  function burst(x, y, n, spd, life, size, col) { sparks(x, y, n, spd, life, size, col, 1, 0, TAU); }
  return { update, draw, drawScreen, clear, stats, on, hold, frozen, setHold, hitStop, slowmo, tickReal, timeScale, ring, label, burst,
           kick, kicking, kx: () => kx, ky: () => ky, kdecay, shake, burstScale,
           noteCrit, onDamage, onKill, muzzle, boostStart, missileImpact, overheat, gunBroken,
           ghost, dodge, miniDodge, block, trailK };
})();
