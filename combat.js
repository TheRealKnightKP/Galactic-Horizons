// combat.js - Step 5 (V1.11.5) combat depth.
// Status effects, hit zones on the real sprites (weak points, engines, guns, special systems), mines,
// shrapnel, risk/reward caches, skill rewards, one behaviour per enemy and the time-to-kill tool.
// Loaded before game.js and only touches game globals at run time, never while loading.
// Zone coordinates are pixels of the 640x480 enemy sprites, read off the actual art (see tests/zones).
const CB = (function () {
  "use strict";
  const TAU = Math.PI * 2;
  const T = {
    weakMult: 1.6,        // damage on an exposed weak point
    subShield: 0.4,       // share of a hit that reaches a subsystem while the shield face is up
    markMult: 1.2,        // damage taken by a pinged (marked) enemy
    engineKeep: 0.65,     // speed kept per destroyed engine
    mineR: 62, mineTrig: 46, mineFuse: 24, mineArm: 70, mineLife: 1800, mineCap: 28, mineHp: 20,
    shrapCap: 48,
    cacheFirst: 600, cacheLife: 1500,
    maxStacks: 5, stackDmg: 0.04, stackFrames: 360,
    ordnanceWarn: 80,
  };
  const COL = { weak: "#ffe14a", engine: "#ff9a3c", mount: "#ff5a5a", special: "#4fe0ff" };

  // ── Hit zones ────────────────────────────────────────────────────────────
  // weak: reactor/core, x1.6 damage while the shield face over it is down.  engines: each one lost slows the ship.
  // mounts: the real gun positions, a destroyed mount silences the turrets assigned to it.  special: one big system.
  const ZONE_DEFS = {
    Prometheus: {
      weak: [{ n: "Reactor", x: 291, y: 240, r: 30 }],
      engines: [{ n: "Main engine", x: 598, y: 240, r: 26 }, { n: "Pod engine", x: 620, y: 97, r: 18 }, { n: "Pod engine", x: 620, y: 383, r: 18 }],
      mounts: [{ n: "Nose gun", x: 24, y: 205, r: 14 }, { n: "Nose gun", x: 24, y: 274, r: 14 }, { n: "Fore pod gun", x: 62, y: 172, r: 14 },
               { n: "Fore pod gun", x: 62, y: 308, r: 14 }, { n: "Wing gun", x: 396, y: 98, r: 16 }, { n: "Wing gun", x: 396, y: 382, r: 16 }],
      heavy: [0, 1],
      special: [{ id: "siege", n: "Siege lens", x: 50, y: 240, r: 22 }],
    },
    Bulwark: {
      weak: [{ n: "Spine core", x: 330, y: 240, r: 22 }],
      engines: [{ n: "Main engine", x: 556, y: 240, r: 24 }],
      mounts: [{ n: "Pod gun", x: 344, y: 66, r: 16 }, { n: "Pod gun", x: 344, y: 412, r: 16 }, { n: "Hull gun", x: 495, y: 148, r: 14 }, { n: "Hull gun", x: 495, y: 330, r: 14 }],
      heavy: [],
      special: [{ id: "projector", n: "Bastion projector", x: 192, y: 240, r: 22 }],
    },
    Healer: {
      weak: [{ n: "Core", x: 265, y: 240, r: 26 }],
      engines: [{ n: "Main engine", x: 545, y: 240, r: 26 }, { n: "Pod engine", x: 551, y: 127, r: 16 }, { n: "Pod engine", x: 551, y: 352, r: 16 }],
      mounts: [{ n: "Arm gun", x: 44, y: 165, r: 16 }, { n: "Arm gun", x: 44, y: 312, r: 16 }, { n: "Pod gun", x: 368, y: 122, r: 14 }, { n: "Pod gun", x: 368, y: 356, r: 14 }],
      heavy: [],
      special: [{ id: "emitter", n: "Heal emitter", x: 188, y: 240, r: 22 }],
    },
    Dominion: {
      weak: [{ n: "Heart", x: 285, y: 240, r: 30 }],
      engines: [{ n: "Main engine", x: 606, y: 240, r: 30 }, { n: "Pod engine", x: 622, y: 118, r: 14 }, { n: "Pod engine", x: 622, y: 362, r: 14 }],
      mounts: [{ n: "Nose gun", x: 12, y: 240, r: 12 }, { n: "Front pod gun", x: 138, y: 108, r: 18 }, { n: "Front pod gun", x: 138, y: 372, r: 18 },
               { n: "Rear pod gun", x: 432, y: 95, r: 16 }, { n: "Rear pod gun", x: 432, y: 385, r: 16 }],
      heavy: [0, 1, 2],
      special: [{ id: "beam", n: "Beam emitter", x: 468, y: 240, r: 26 }],
    },
    Dreadnaught: {
      weak: [{ n: "Spine nexus", x: 370, y: 240, r: 26 }],
      engines: [{ n: "Main engine", x: 585, y: 240, r: 22 }, { n: "Pod engine", x: 590, y: 108, r: 18 }, { n: "Pod engine", x: 590, y: 372, r: 18 }],
      mounts: [{ n: "Eye cannon", x: 190, y: 205, r: 20 }, { n: "Eye cannon", x: 190, y: 275, r: 20 }, { n: "Claw cannon", x: 40, y: 118, r: 24 },
               { n: "Claw cannon", x: 40, y: 362, r: 24 }, { n: "Rib cannon", x: 350, y: 150, r: 20 }, { n: "Rib cannon", x: 350, y: 330, r: 20 }],
      heavy: [],
      special: [{ id: "beam", n: "Beam array", x: 162, y: 240, r: 20 }],
    },
  };
  // share of the ship's max hull each system has, and how long a special system stays down
  const HP_FRAC = { engine: 0.06, mount: 0.04, special: 0.10 };
  const RESPAWN = { siege: 900, projector: 900, emitter: 900, beam: 1200 };
  const SPR_W = 640, SPR_H = 480, MIN_R = 4.5;

  let id = 0;
  const mines = [], shrap = [], caches = [], notes = [];
  const SK = { stacks: 0, until: 0, run: 0, over: 0, overUntil: 0, wave: 0, cacheAt: 0, seenWave: -1 };
  let scenario = null;
  try { scenario = new URLSearchParams(location.search).get("scenario"); } catch (e) {}

  function fc() { return typeof frameCount === "number" ? frameCount : 0; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pool(t) { return (t.maxHp || 0) + (t.maxShields || 0); }
  function inArena() {
    return typeof state !== "undefined" && state === "playing" && !(typeof descentActive !== "undefined" && descentActive) &&
      !(typeof usesOpenMap === "function" && usesOpenMap());
  }
  function addMoney(v) {
    v = Math.round(v); if (!(v > 0)) return;
    money += v; window.waveCreditsEarned = (window.waveCreditsEarned || 0) + v; window.runCreditsEarned = (window.runCreditsEarned || 0) + v;
    window.recordCreditsEarned?.(v);
  }
  function say(x, y, txt, col, size) { if (typeof FX !== "undefined") FX.label(x, y, txt, col, size || 12, 52); }

  // ── Zones: build, place on the real sprite, find the zone under a bullet ──
  function attach(e) {
    const def = ZONE_DEFS[e.type]; if (!def) return;
    const list = [], mountList = [], byId = {};
    const mk = (k, d, extra) => {
      const z = Object.assign({ k, n: d.n, px: d.x, py: d.y, r: d.r, dead: false, flash: 0, wx: 0, wy: 0, wr: MIN_R, hp: 0, maxHp: 0, rt: 0, deadAt: 0 }, extra || {});
      if (k !== "weak") { z.maxHp = z.hp = Math.max(40, Math.round(e.maxHp * HP_FRAC[k === "mount" ? "mount" : k])); }
      list.push(z); return z;
    };
    (def.weak || []).forEach(d => mk("weak", d));
    (def.engines || []).forEach(d => mk("engine", d));
    (def.mounts || []).forEach((d, i) => { const z = mk("mount", d, { i }); mountList.push(z); });
    (def.special || []).forEach(d => { const z = mk("special", d, { id: d.id, rt: RESPAWN[d.id] || 900 }); byId[d.id] = z; });
    e.zones = { list, mounts: mountList, byId, heavy: def.heavy || [] };
    e._engOut = 0;
    // hand every turret a mount: ballistic guns to the heavy mounts, the rest round robin over the others
    const heavy = def.heavy || [], light = mountList.map((_, i) => i).filter(i => heavy.indexOf(i) < 0);
    let hi = 0, li = 0;
    (e.turrets || []).forEach(t => {
      const bal = t.weaponStats && /ballistic/.test(t.weaponStats.category || "");
      if (bal && heavy.length) t.mount = heavy[hi++ % heavy.length];
      else if (light.length) t.mount = light[li++ % light.length];
      else if (mountList.length) t.mount = li++ % mountList.length;
    });
  }
  function spriteScale(e) { return Math.min(e.w / SPR_W, e.h / SPR_H); }
  function place(e, z, s, cx, cy, c, sn) {
    const u = (z.px - SPR_W / 2) * s, v = (z.py - SPR_H / 2) * s;
    z.wx = cx + u * c - v * sn; z.wy = cy + u * sn + v * c; z.wr = Math.max(z.r * s, MIN_R);
  }
  function refresh(e) {
    const Z = e.zones; if (!Z) return;
    const th = (e.rotation || 0) + (e.spriteAngleOffset || 0), c = Math.cos(th), sn = Math.sin(th), s = spriteScale(e);
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    for (let i = 0; i < Z.list.length; i++) place(e, Z.list[i], s, cx, cy, c, sn);
    e._zf = fc();
  }
  function fresh(e) { if (e._zf !== fc()) refresh(e); }
  function zoneAt(e, b) {
    const Z = e.zones; if (!Z) return null; fresh(e);
    const bx = b.x + (b.w || 0) / 2, by = b.y + (b.h || 0) / 2;
    let best = null, bd = 1e9;
    for (let i = 0; i < Z.list.length; i++) {
      const z = Z.list[i], d = Math.hypot(bx - z.wx, by - z.wy);
      if (d < z.wr + 2 && d < bd) { bd = d; best = z; }
    }
    return best;
  }
  // collision reach: a shot that touches any zone counts as touching the ship, so the engine at the far end can be hit
  function near(e, b) {
    const Z = e.zones; if (!Z) return false; fresh(e);
    const bx = b.x + (b.w || 0) / 2, by = b.y + (b.h || 0) / 2;
    for (let i = 0; i < Z.list.length; i++) { const z = Z.list[i]; if (Math.hypot(bx - z.wx, by - z.wy) < z.wr + 3) return true; }
    return false;
  }
  function sysOk(e, sid) { const z = e.zones && e.zones.byId[sid]; return !z || !z.dead; }
  function mountPos(e, t) {
    const Z = e.zones; if (!Z || t.mount === undefined) return null;
    const z = Z.mounts[t.mount]; if (!z || z.dead) return null;
    fresh(e); return z;
  }
  function exposed(t, b) { return t.shieldFaces ? isFaceDown(t, b) : (t.shields || 0) <= 0; }

  // ── Damage modifiers and what a hit leaves behind ────────────────────────
  let _open = false;   // was the shield face over the zone down when the hit started (set by mult, read by after)
  function mult(t, b, z) {
    _open = false;
    if (t === player || t.isAlly) return 1;
    let m = 1;
    const st = t.st; if (st && st.mark) m *= st.mark.mult;
    if (t._dr && fc() <= t._drT) m *= 1 - t._dr;
    if (z) { _open = exposed(t, b); if (_open && z.k === "weak") m *= T.weakMult; }
    return m;
  }
  function after(t, b, z, h0, s0, m) {
    const hull = h0 - t.hp, bx = b.x + (b.w || 0) / 2, by = b.y + (b.h || 0) / 2;
    if (hull > 0) {
      t._hpFlash = 4;
      const af = (t.armor || 0) / (t.maxArmor || 1);
      if (af > 0.5 && fc() - (t._fbT || -9) >= 3) { t._fbT = fc(); FX.burst(bx, by, 2, 2.4, 8, 1.6, "#cfd6e0"); }   // plating: grey flecks
      if ((t.armor || 0) <= 0 && !t._armorOpen && (t.maxArmor || 0) > 0) { t._armorOpen = true; say(t.x + t.w / 2, t.y - 10, "ARMOR STRIPPED", "#cfd6e0", 11); FX.ring("ring", bx, by, 3, 18, 12, "#cfd6e0", 0.8, 2); }
    }
    if (!z) return;
    z.flash = 8;
    const open = _open;
    if (z.k === "weak") {
      if (open) {
        skill("weak", t, bx, by);
        if (fc() - (t._wkT || -99) > 20) { t._wkT = fc(); say(z.wx, z.wy - 8, "WEAK POINT", COL.weak, 12); FX.ring("ring", z.wx, z.wy, 2, z.wr + 9, 10, COL.weak, 0.9, 2); }
      }
      return;
    }
    if (z.dead) return;
    z.hp -= (b.damage || 0) * (m || 1) * (open ? 1 : T.subShield);
    if (z.hp <= 0) breakZone(t, z);
  }
  function breakZone(e, z) {
    z.hp = 0; z.dead = true; z.deadAt = fc(); z.flash = 14;
    FX.burst(z.wx, z.wy, 14, 4, 20, 2.4, COL[z.k]); FX.ring("ring", z.wx, z.wy, 3, 34, 16, COL[z.k], 0.95, 3); FX.ring("disc", z.wx, z.wy, 3, 18, 6, "#ffffff", 0.7);
    say(z.wx, z.wy - 10, z.n.toUpperCase() + " DOWN", COL[z.k], 12);
    if (typeof addShake === "function") addShake(2.5);
    shrapnel(z.wx, z.wy, 4, 3.2, 0.014);
    if (typeof STY !== "undefined" && window.gameMode === "story") STY.feed("part", 70);
    if (z.k === "engine") e._engOut = (e._engOut || 0) + 1;
    if (z.k === "mount") (e.turrets || []).forEach(t => { if (t.mount === z.i) t.off = true; });
    if (z.k === "special") say(e.x + e.w / 2, e.y - 22, z.id === "beam" ? "BEAM OFFLINE" : "SYSTEM OFFLINE", COL.special, 11);
    addStatus(e, "burn", 150, { dps: Math.max(3, e.maxHp * 0.0015) });
    skill("sub", e, z.wx, z.wy);
  }
  function zoneTick(e) {
    const Z = e.zones, f = fc();
    for (let i = 0; i < Z.list.length; i++) {
      const z = Z.list[i];
      if (z.flash > 0) z.flash--;
      if (z.dead && z.k === "special" && f - z.deadAt >= z.rt) {
        z.dead = false; z.hp = z.maxHp * 0.5; say(z.wx, z.wy - 10, z.n.toUpperCase() + " BACK ONLINE", COL.special, 10);
      }
    }
  }

  // ── Status effects (burn, slow, disable, mark) ───────────────────────────
  // disable is the existing stun (it already stops moving and firing and boosts ballistics), the rest live in e.st.
  function addStatus(e, k, t, o) {
    if (!e || e.dead || e === player || e.isAlly) return;
    o = o || {}; const st = e.st || (e.st = {}), s = st[k];
    if (k === "burn") { if (s) { s.t = Math.max(s.t, t); s.dps = Math.max(s.dps, o.dps || 0); } else st.burn = { t, dps: o.dps || 3 }; }
    else if (k === "slow") { if (s) { s.t = Math.max(s.t, t); s.mul = Math.min(s.mul, o.mul || 0.6); } else st.slow = { t, mul: o.mul || 0.6 }; }
    else if (k === "mark") { if (s) s.t = Math.max(s.t, t); else { st.mark = { t, mult: o.mult || T.markMult }; } }
    else if (k === "disable") { e.stunTimer = Math.max(e.stunTimer || 0, t); }
  }
  function has(e, k) {
    if (k === "disable") return (e.stunTimer || 0) > 0;
    if (k === "corrode") return (e.corrosionTimer || 0) > 0;
    return !!(e.st && e.st[k]);
  }
  function speedF(e) {
    let f = 1;
    if (e._engOut) f *= Math.max(0.25, Math.pow(T.engineKeep, e._engOut));
    const s = e.st && e.st.slow; if (s) f *= s.mul;
    if (e._bhMul) f *= e._bhMul;
    return f;
  }
  function tick(e) {
    e._ox = e.x; e._oy = e.y;
    if (e.zones) zoneTick(e);
    if (e._hpFlash > 0) e._hpFlash--;
    if (typeof pingTarget !== "undefined" && pingTarget === e) addStatus(e, "mark", 45, { mult: T.markMult });
    const st = e.st;
    if (st) {
      if (st.burn) {
        const b = st.burn;
        if (fc() % 6 === 0) { e.hp -= b.dps / 10; if (e.hp <= 0 && !e.dead) { killEnemy(e, "burn"); return true; } }
        if (fc() % 9 === 0) FX.burst(e.x + Math.random() * e.w, e.y + Math.random() * e.h, 1, 1.2, 14, 1.8, "#ff8a2a");
        if (--b.t <= 0) delete st.burn;
      }
      if (st.slow && --st.slow.t <= 0) delete st.slow;
      if (st.mark && --st.mark.t <= 0) delete st.mark;
    }
    if (e.type === "Dreadnaught") dreadTick(e);
    return false;
  }
  // slowing is done on the finished move, so it works with every movement branch without touching them
  function postMove() {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i]; if (e.dead || e._ox === undefined) continue;
      const f = speedF(e); e._bhMul = 0;
      if (f < 0.999) { if (e.type !== "Dreadnaught") e.x = e._ox + (e.x - e._ox) * f; e.y = e._oy + (e.y - e._oy) * f; }
      e._ox = undefined;
    }
  }

  // ── Skill rewards: damage, money, score ──────────────────────────────────
  const RULE = {
    weak:    { score: 5,  stack: true },
    sub:     { score: 40, money: 0.10, stack: true },
    mineKill:{ score: 25, money: 0.25 },
  };
  function skill(kind, e, x, y) {
    const r = RULE[kind]; if (!r) return;
    SK.run += r.score; window.runSkillScore = SK.run;
    if (r.money && e) addMoney((e.score || 0) * r.money);
    if (r.stack) { SK.stacks = Math.min(T.maxStacks, SK.stacks + 1); SK.until = fc() + T.stackFrames; }
  }
  function buffMult() {
    let m = 1;
    if (fc() < SK.until) m += T.stackDmg * SK.stacks; else SK.stacks = 0;
    if (fc() < SK.overUntil) m += SK.over;
    return m;
  }
  function newRun() { SK.run = 0; SK.stacks = 0; SK.until = 0; SK.over = 0; SK.overUntil = 0; SK.seenWave = -1; window.runSkillScore = 0; reset(); }
  function waveText() { return SK.run > 0 ? "  |  Skill score " + SK.run : ""; }

  // ── Mines and shrapnel ───────────────────────────────────────────────────
  function layMine(x, y, o) {
    if (mines.length >= T.mineCap) return null;
    o = o || {};
    const m = { x, y, vx: o.vx || 0, vy: o.vy || 0, r: 6, hp: T.mineHp, arm: o.arm !== undefined ? o.arm : T.mineArm, fuse: 0, life: T.mineLife, owner: o.owner || null, dead: false, id: ++id };
    mines.push(m); return m;
  }
  function playerPool() { return (player.maxHp || 100) + (player.maxShields || 0); }
  function mineBullet(x, y, dmg, src) {
    return { x, y, w: 2, h: 2, vx: 0, vy: 0, damage: dmg, category: "laser", weaponSize: 4, penetration: 0, missile: true, color: "#ff8a2a", _srcType: src || "Mine" };   // explosive: shields first, then straight to hull (armor does not stop a blast)
  }
  function shrapnel(x, y, n, spd, frac) {
    for (let i = 0; i < n && shrap.length < T.shrapCap; i++) {
      const a = Math.random() * TAU, s = spd * rnd(0.6, 1.2);
      shrap.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 46, dmg: Math.max(6, playerPool() * (frac || 0.012)), dead: false });
    }
  }
  function boom(m) {
    if (m.dead) return; m.dead = true;
    const R = T.mineR;
    FX.ring("ring", m.x, m.y, 4, R, 16, "#ff8a2a", 1, 3); FX.ring("disc", m.x, m.y, 4, R * 0.7, 7, "#ffffff", 0.7);
    FX.burst(m.x, m.y, 16, 5, 22, 2.6, "#ffb347");
    if (typeof addShake === "function") addShake(4);
    const near2 = (x, y, w, h) => Math.hypot(x + w / 2 - m.x, y + h / 2 - m.y);
    const pd = near2(player.x, player.y, player.w, player.h);
    if (pd < R + (window.gameMode === "story" ? ST.hurtW() : player.w) * 0.3 && !player.dead) applyDamage(player, mineBullet(m.x, m.y, Math.max(40, playerPool() * 0.12) * (1 - 0.5 * Math.min(1, pd / R)), "Mine"));
    for (const a of allies) { if (a.dead) continue; const d = near2(a.x, a.y, a.w, a.h); if (d < R + a.w * 0.3) applyDamage(a, mineBullet(m.x, m.y, Math.max(30, pool(a) * 0.12) * (1 - 0.5 * Math.min(1, d / R)), "Mine")); }
    for (const e of enemies) {
      if (e.dead) continue; const d = near2(e.x, e.y, e.w, e.h);
      if (d < R + Math.min(e.w, e.h) * 0.4) {
        applyDamage(e, mineBullet(m.x, m.y, Math.max(25, pool(e) * 0.05) * (1 - 0.4 * Math.min(1, d / R)), "Mine"));
        addStatus(e, "burn", 180, { dps: Math.max(4, e.maxHp * 0.004) }); addStatus(e, "slow", 120, { mul: 0.55 });
        if (e.hp <= 0 && !e.dead) { killEnemy(e, "mine"); skill("mineKill", e, e.x, e.y); }
      }
    }
    if (typeof debris !== "undefined") for (const d of debris) if (!d.dead && Math.hypot(d.x + d.w / 2 - m.x, d.y + d.h / 2 - m.y) < R) d.hp -= 60;
    for (const o of mines) if (!o.dead && o !== m && Math.hypot(o.x - m.x, o.y - m.y) < R * 0.9) o.fuse = Math.max(1, Math.min(o.fuse || 99, 6));
    shrapnel(m.x, m.y, 5, 3.6, 0.012);
  }
  function stepMines() {
    const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
    for (let i = mines.length - 1; i >= 0; i--) {
      const m = mines[i];
      if (m.dead || --m.life <= 0) { mines.splice(i, 1); continue; }
      m.x += m.vx; m.y += m.vy; m.vx *= 0.96; m.vy *= 0.96;
      for (let k = 0; k < playerBullets.length; k++) {                     // shootable: lure enemies into them
        const b = playerBullets[k]; if (b.dead || b.visualOnly || b.hitscan) continue;
        if (Math.hypot(b.x + (b.w || 0) / 2 - m.x, b.y + (b.h || 0) / 2 - m.y) < m.r + 4) { m.hp -= Math.max(10, b.damage || 10); if (!b.piercing) b.dead = true; if (m.hp <= 0) { m.fuse = 1; break; } }
      }
      if (m.arm > 0) { m.arm--; }
      else if (m.fuse === 0) {
        if (!player.dead && Math.hypot(pcx - m.x, pcy - m.y) < T.mineTrig) m.fuse = T.mineFuse;
        else for (const a of allies) if (!a.dead && Math.hypot(a.x + a.w / 2 - m.x, a.y + a.h / 2 - m.y) < T.mineTrig) { m.fuse = T.mineFuse; break; }
      }
      if (m.fuse > 0 && --m.fuse === 0) { boom(m); mines.splice(i, 1); }
    }
  }
  function stepShrap() {
    for (let i = shrap.length - 1; i >= 0; i--) {
      const s = shrap[i]; s.x += s.vx; s.y += s.vy;
      if (--s.life <= 0) { shrap[i] = shrap[shrap.length - 1]; shrap.pop(); continue; }
      let hit = false;
      if (!player.dead && Math.hypot(player.x + player.w / 2 - s.x, player.y + player.h / 2 - s.y) < Math.min(player.w, player.h) * 0.45 + 2) { applyDamage(player, mineBullet(s.x, s.y, s.dmg, "Debris")); hit = true; }
      else for (const a of allies) if (!a.dead && Math.hypot(a.x + a.w / 2 - s.x, a.y + a.h / 2 - s.y) < Math.min(a.w, a.h) * 0.45 + 2) { applyDamage(a, mineBullet(s.x, s.y, s.dmg, "Debris")); hit = true; break; }
      if (hit) { FX.burst(s.x, s.y, 2, 2, 8, 1.6, "#ffb347"); shrap[i] = shrap[shrap.length - 1]; shrap.pop(); }
    }
  }

  // ── Risk / reward cache ──────────────────────────────────────────────────
  function spawnCache(x, y, risk) {
    risk = Math.max(1, Math.min(3, risk | 0 || 1));
    const c = { x, y, risk, life: T.cacheLife, dead: false, R: 46 + risk * 8, n: 2 + risk * 2 };
    for (let i = 0; i < c.n; i++) { const a = TAU * i / c.n + Math.random() * 0.3; layMine(x + Math.cos(a) * c.R, y + Math.sin(a) * c.R, { arm: 30 }); }
    caches.push(c); return c;
  }
  function stepCaches() {
    const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
    for (let i = caches.length - 1; i >= 0; i--) {
      const c = caches[i];
      if (c.dead || --c.life <= 0) { caches.splice(i, 1); continue; }
      if (!player.dead && Math.hypot(pcx - c.x, pcy - c.y) < 18) {
        c.dead = true; const r = c.risk, wv = (typeof currentWave === "number" ? currentWave : 1);
        const cr = Math.round((600 + 120 * wv) * r); addMoney(cr);
        SK.run += 60 * r; window.runSkillScore = SK.run;
        SK.over = 0.08 + 0.07 * r; SK.overUntil = fc() + 420 + 120 * r;
        say(c.x, c.y - 12, "CACHE +" + cr, COL.weak, 14); say(c.x, c.y + 6, "OVERCHARGE +" + Math.round(SK.over * 100) + "% DMG", "#8fe0ff", 11);
        FX.ring("ring", c.x, c.y, 4, 60, 18, COL.weak, 1, 3); FX.burst(c.x, c.y, 18, 4, 26, 2.2, COL.weak);
        caches.splice(i, 1);
      }
    }
  }
  function maybeSpawnCache() {
    if (!inArena()) return;
    const w = typeof currentWave === "number" ? currentWave : 0;
    if (w !== SK.seenWave) { SK.seenWave = w; SK.cacheAt = fc() + T.cacheFirst; }
    if (SK.cacheAt && fc() >= SK.cacheAt) {
      SK.cacheAt = 0;
      if (w >= 2 && enemies.length > 0 && caches.length === 0) {
        const risk = Math.min(3, (w < 7 ? 1 : w < 16 ? 2 : 3) + (Math.random() < 0.25 ? 1 : 0));
        const W = GAME_W, H = GAME_H, pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
        for (let tries = 0; tries < 20; tries++) {
          const x = rnd(110, W - 110), y = rnd(110, H - 110);
          if (Math.hypot(x - pcx, y - pcy) > 240) { spawnCache(x, y, risk); break; }
        }
      }
    }
  }

  // ── One behaviour per enemy ──────────────────────────────────────────────
  function B(e) { return e._b || (e._b = { T: 120 + (Math.random() * 120 | 0), ph: 0, a: 0, cool: 0, ret: 0 }); }
  function hostilesMines(e) { let n = 0; for (const m of mines) if (m.owner === e && !m.dead) n++; return n; }
  // Called from the movement branch, before friction, with the numbers it already worked out.
  function behave(e, pcx, pcy, ecx, ecy, dist, ndx, ndy, accel) {
    const b = B(e), type = e.type, f = fc();
    if (type === "Raptor") {                       // orbit, wind up, strafing run, break away
      if (--b.T <= 0) {
        if (b.ph === 0) { b.ph = 1; b.T = 18; b.side = Math.random() < 0.5 ? 1 : -1; FX.ring("ring", ecx, ecy, 4, 22, 14, "#ff8855", 0.9, 2); }
        else if (b.ph === 1) { b.ph = 2; b.T = 50; }
        else if (b.ph === 2) { b.ph = 3; b.T = 70; }
        else { b.ph = 0; b.T = 200 + (Math.random() * 160 | 0); }
      }
      if (b.ph === 1) { e.vx *= 0.8; e.vy *= 0.8; }
      else if (b.ph === 2) { e.vx += (-ndy * b.side) * accel * 2.4 + ndx * accel * 0.5; e.vy += (ndx * b.side) * accel * 2.4 + ndy * accel * 0.5; }
      else if (b.ph === 3) { e.vx -= ndx * accel * 1.2; e.vy -= ndy * accel * 1.2; e._bhMul = 0.8; }
    } else if (type === "Sprite") {                // weave, and the whole pack lunges together on a telegraph
      e.vx += (-ndy) * Math.sin(f * 0.12 + e.surroundAngle * 3) * accel * 0.8; e.vy += ndx * Math.sin(f * 0.12 + e.surroundAngle * 3) * accel * 0.8;
      const ph = f % 420;
      if (ph === 396) { FX.ring("ring", ecx, ecy, 3, 18, 22, "#88ff88", 0.9, 2); }
      if (ph >= 420 - 24 && ph < 420) { e.vx *= 0.85; e.vy *= 0.85; }
      if (ph < 36) { e.vx += ndx * accel * 3; e.vy += ndy * accel * 3; }
    } else if (type === "Rouge") {                 // shield down (front face, or the whole pool on hulls without faces): back off and let it come back
      if (b.cool > 0) b.cool--;
      if ((e.shieldFaces ? e.shieldFaces.front <= 0 : e.maxShields > 0 && e.shields <= 0) && b.cool <= 0 && b.ret <= 0) { b.ret = 90; b.cool = 420; say(ecx, e.y - 10, "FALLING BACK", "#9ad0ff", 10); }
      if (b.ret > 0) { b.ret--; e.vx -= ndx * accel * 2.4; e.vy -= ndy * accel * 2.4; e._bhMul = 1; }
    } else if (type === "Corsair") {               // mine layer
      b.m = (b.m === undefined) ? 240 + (Math.random() * 120 | 0) : b.m - 1;
      if (b.m === 28) FX.ring("ring", ecx, ecy, 4, 26, 28, "#ff8a2a", 0.9, 2);
      if (b.m <= 0) { b.m = 420 + (Math.random() * 120 | 0); if (hostilesMines(e) < 3) { const sp = Math.hypot(e.vx, e.vy) || 1; layMine(ecx - e.vx / sp * 30, ecy - e.vy / sp * 30, { owner: e }); } }
    } else if (type === "Bulwark") {               // bastion: wind up, then everything near it takes less damage
      if (!sysOk(e, "projector")) { b.a = 0; b.ph = 0; return; }
      if (--b.T <= 0) {
        if (b.ph === 0) { b.ph = 1; b.T = 60; say(ecx, e.y - 12, "BASTION", "#6ab0ff", 12); }
        else if (b.ph === 1) { b.ph = 2; b.T = 240; }
        else { b.ph = 0; b.T = 600; }
      }
      if (b.ph === 2) for (const o of enemies) if (!o.dead && Math.hypot(o.x + o.w / 2 - ecx, o.y + o.h / 2 - ecy) < 240) { o._dr = 0.4; o._drT = f + 3; }
    } else if (type === "Healer") {                // triage pulse on the most hurt ally
      if (!sysOk(e, "emitter")) { b.tri = null; return; }
      if (--b.T <= 0) {
        if (!b.tri) {
          let best = null, bf = 0.85;
          for (const o of enemies) if (o !== e && !o.dead && Math.hypot(o.x - e.x, o.y - e.y) < 320) { const hf = o.hp / o.maxHp; if (hf < bf) { bf = hf; best = o; } }
          if (best) { b.tri = best; b.T = 36; } else b.T = 120;
        } else {
          const o = b.tri; b.tri = null; b.T = 480;
          if (!o.dead) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.08); if (o.shieldFaces) regenShieldFaces(o, 60); say(o.x + o.w / 2, o.y - 12, "TRIAGE", "#44ffaa", 11); FX.ring("ring", o.x + o.w / 2, o.y + o.h / 2, 4, 36, 16, "#44ffaa", 0.9, 2); }
        }
      }
    } else if (type === "Prometheus") {            // siege shot: laser sight, locks, fires one heavy shell
      if (!sysOk(e, "siege")) { b.sW = 0; return; }
      b.sT = (b.sT === undefined) ? 420 : b.sT - 1;
      const z = e.zones.byId.siege;
      if (b.sT === 80) { b.sW = 80; }
      if (b.sW > 0) {
        b.sW--; fresh(e);
        if (b.sW > 20 || b.sAng === undefined) b.sAng = Math.atan2(pcy - z.wy + (player.vy || 0) * 18, pcx - z.wx + (player.vx || 0) * 18);
        b.sx = z.wx; b.sy = z.wy;
        if (b.sW === 0) {
          const ws = getWeaponStats("ballistic_cannon", 7);
          const shells = fireBullets({ x: z.wx - 1, y: z.wy - 1, w: 2, h: 2 }, ws, b.sAng, false);
          const dmg = Math.min(700, Math.max(90, playerPool() * 0.25));
          for (const s of shells) { s.damage = dmg; s.w = 20; s.h = 7; s._srcType = "Prometheus siege shell"; enemyBullets.push(s); }
          e._hasFired = true; b.sT = 600 + (Math.random() * 120 | 0);
          FX.ring("ring", z.wx, z.wy, 3, 30, 14, "#ffcc66", 1, 3);
        }
      }
    }
  }
  // Dominion beam: warns 54 frames ahead with a line, the aim freezes 12 frames before it fires and the beam goes down that line.
  const DOM_WARN = 54, DOM_LOCK = 12;
  function beamReady(e) { return sysOk(e, "beam"); }
  function beamWarn(e, pcx, pcy) {
    if (!beamReady(e)) { e._bw = 0; return; }
    const t = e.beamTimer;
    if (t <= DOM_WARN) {
      const ecx = e.x + e.w / 2, ecy = e.y + e.h / 2;
      if (t > DOM_LOCK || e._bwAng === undefined) e._bwAng = Math.atan2(pcy + (player.vy || 0) * 18 - ecy, pcx + (player.vx || 0) * 18 - ecx);
      e._bw = t;
    }
  }
  function beamClear(e) { e._bw = 0; e._bwAng = undefined; }
  function dreadTick(e) {
    const b = B(e);
    if (e.hp > e.maxHp * 0.5) { b.o = undefined; return; }
    b.o = (b.o === undefined) ? 300 : b.o - 1;
    if (b.o === T.ordnanceWarn) { b.ow = T.ordnanceWarn; say(e.x + e.w / 2, e.y - 14, "ORDNANCE RELEASE", "#ff8a2a", 13); }
    if (b.ow > 0) b.ow--;
    if (b.o <= 0) {
      b.o = (typeof dreadnaughtEnraged !== "undefined" && dreadnaughtEnraged) ? 600 : 900;
      const n = (typeof dreadnaughtEnraged !== "undefined" && dreadnaughtEnraged) ? 12 : 8, cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      for (let i = 0; i < n; i++) { const a = TAU * i / n; layMine(cx + Math.cos(a) * (e.w * 0.55), cy + Math.sin(a) * (e.w * 0.55), { vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 1.4, owner: e }); }
    }
  }

  // ── Drawing ──────────────────────────────────────────────────────────────
  // One halo stroke and one coloured stroke per kind for the whole ship (not two strokes per zone): wave 40 has ~60 zones on screen.
  const _gz = [[], [], []], KINDS = ["weak", "engine", "mount", "special"], HEX = [];
  for (let k = 0; k < 6; k++) HEX.push([Math.cos(TAU * k / 6), Math.sin(TAU * k / 6)]);
  function zonePath(z, r) {
    const x = z.wx, y = z.wy;
    if (z.k === "weak") { ctx.moveTo(x, y - r - 1); ctx.lineTo(x + r + 1, y); ctx.lineTo(x, y + r + 1); ctx.lineTo(x - r - 1, y); ctx.closePath(); }
    else if (z.k === "mount") ctx.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
    else if (z.k === "special") { for (let k = 0; k < 6; k++) ctx[k ? "lineTo" : "moveTo"](x + HEX[k][0] * (r + 1), y + HEX[k][1] * (r + 1)); ctx.closePath(); }
    else { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
  }
  // Canvas cost is per stroke call, not per shape, so: a quiet ship gets ONE faint stroke for all its zones; the full coloured
  // outlines with halos are for the pinged ship and for zones that were just hit. Ships off screen or far from the player skip it.
  function onScreen(e, pad) { return e.x + e.w > camOx() - pad && e.x < camOx() + (window.viewW || GAME_W) + pad && e.y + e.h > camOy() - pad && e.y < camOy() + (window.viewH || GAME_H) + pad; }
  const ZB_MAX = 3, _zn = [];   // quiet ships: only the nearest few show their faint outlines
  function nearestFirst(a, b) { return a._zd - b._zd; }
  function drawZones(e) {
    const Z = e.zones; if (!Z || !onScreen(e, 40)) return;
    const pinged = typeof pingTarget !== "undefined" && pingTarget === e, rv = e._revA || 0, marked = pinged || rv > 0.02, list = Z.list;   // rv: Story Mode fades the markers in near the crosshair (guns.js)
    let flash = false;
    if (!marked && !e._zb) { for (let i = 0; i < list.length; i++) if (list[i].flash > 0 && !list[i].dead) { flash = true; break; } if (!flash) return; }
    fresh(e);
    let dead = false, hurt = false;
    for (let i = 0; i < list.length; i++) { const z = list[i]; if (z.dead) dead = true; else if (z.k !== "weak" && z.hp < z.maxHp) hurt = true; }
    const base = pinged ? 0.95 : marked ? 0.95 * rv : 0.3;
    ctx.save();
    if ((marked || e._zb) && dead) {
      ctx.globalAlpha = 0.4; ctx.strokeStyle = "#777"; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let i = 0; i < list.length; i++) { const z = list[i]; if (!z.dead) continue; const r = z.wr + 1.5; ctx.moveTo(z.wx - r, z.wy - r); ctx.lineTo(z.wx + r, z.wy + r); ctx.moveTo(z.wx + r, z.wy - r); ctx.lineTo(z.wx - r, z.wy + r); }
      ctx.stroke();
    }
    const open = !!(e.shieldFaces ? (e.shieldFaces.front <= 0 || e.shieldFaces.left <= 0 || e.shieldFaces.right <= 0 || e.shieldFaces.back <= 0) : e.shields <= 0);
    if (marked) {            // pinged: every zone in its own colour, with a dark halo so it reads on any hull
      _gz[0].length = _gz[1].length = 0;
      for (let i = 0; i < list.length; i++) { const z = list[i]; if (!z.dead) _gz[(z.k === "weak" && open) ? 1 : 0].push(z); }
      for (let g = 0; g < 2; g++) {
        const gl = _gz[g]; if (!gl.length) continue;
        ctx.globalAlpha = g ? (pinged ? 1 : rv) : base;
        ctx.beginPath(); for (let i = 0; i < gl.length; i++) zonePath(gl[i], gl[i].wr + 1.5);
        ctx.strokeStyle = "rgba(0,0,0,0.8)"; ctx.lineWidth = 3.4; ctx.stroke();
        ctx.lineWidth = 1.4;
        for (let q = 0; q < 4; q++) {
          let any = false; ctx.beginPath();
          for (let i = 0; i < gl.length; i++) if (gl[i].k === KINDS[q]) { zonePath(gl[i], gl[i].wr + 1.5); any = true; }
          if (any) { ctx.strokeStyle = COL[KINDS[q]]; ctx.stroke(); }
        }
      }
    } else if (e._zb) {      // one of the nearest few: a single faint stroke for all its zones, the weak point brighter once a shield face is down
      ctx.globalAlpha = 0.3; ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 1.2; ctx.beginPath();
      let wk = null;
      for (let i = 0; i < list.length; i++) { const z = list[i]; if (z.dead) continue; zonePath(z, z.wr + 1.5); if (z.k === "weak") wk = z; }
      ctx.stroke();
      if (open && wk) { ctx.globalAlpha = 0.75; ctx.strokeStyle = COL.weak; ctx.lineWidth = 1.6; ctx.beginPath(); zonePath(wk, wk.wr + 1.5); ctx.stroke(); }
    }
    if (flash || e._zb || marked) {     // zones that were just hit flash white, on any ship (one stroke)
      let any = false; ctx.beginPath();
      for (let i = 0; i < list.length; i++) { const z = list[i]; if (z.flash > 0) { zonePath(z, z.wr + 2.5); any = true; } }
      if (any) { ctx.globalAlpha = 1; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.2; ctx.stroke(); }
    }
    if (hurt && (marked || e._zb)) {
      ctx.globalAlpha = Math.min(1, base + 0.4); ctx.lineWidth = 2;
      for (let i = 0; i < list.length; i++) { const z = list[i]; if (z.dead || z.k === "weak" || z.hp >= z.maxHp) continue; ctx.strokeStyle = COL[z.k]; ctx.beginPath(); ctx.arc(z.wx, z.wy, z.wr + 4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, z.hp) / z.maxHp); ctx.stroke(); }
    }
    ctx.restore();
  }
  function drawStatus(e) {
    if (e._hpFlash > 0) { ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(e.x, e.y - 7, e.w * Math.max(0, e.hp / e.maxHp), 4); }
    if (e.zones) drawZones(e);
    const st = e.st;
    const dr = e._dr && fc() <= e._drT;
    if (!st && !(e.stunTimer > 0) && !(e.corrosionTimer > 0) && !dr) return;
    const items = [];
    if (st && st.burn) items.push(["B", "#ff8a2a"]);
    if (st && st.slow) items.push(["S", "#58c8ff"]);
    if (st && st.mark) items.push(["M", "#ffe14a"]);
    if (e.stunTimer > 0) items.push(["D", "#c58cff"]);
    if (e.corrosionTimer > 0) items.push(["C", "#8aff4a"]);
    if (dr) items.push(["A", "#6ab0ff"]);
    if (!items.length) return;
    ctx.save(); ctx.font = "bold 8px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let i = 0; i < items.length; i++) {
      const x = e.x + 5 + i * 11, y = e.y - 24;
      ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(x - 5, y - 5, 10, 10); ctx.strokeStyle = items[i][1]; ctx.lineWidth = 1; ctx.strokeRect(x - 5, y - 5, 10, 10);
      ctx.fillStyle = items[i][1]; ctx.fillText(items[i][0], x, y + 0.5);
    }
    if (st && st.mark) {
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2, r = Math.max(e.w, e.h) * 0.62 + 4, a = fc() * 0.04;
      ctx.strokeStyle = "#ffe14a"; ctx.globalAlpha = 0.85; ctx.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) { const s = a + k * Math.PI / 2; ctx.beginPath(); ctx.arc(cx, cy, r, s, s + 0.45); ctx.stroke(); }
    }
    ctx.restore();
  }
  // under the ships: mines, shrapnel, caches
  function draw() {
    if (!mines.length && !shrap.length && !caches.length) return;
    ctx.save();
    for (const c of caches) {
      const p = 0.6 + 0.4 * Math.sin(fc() * 0.1), fade = c.life < 60 ? c.life / 60 : 1;
      ctx.globalAlpha = 0.35 * fade; ctx.strokeStyle = COL.weak; ctx.setLineDash([5, 6]); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(c.x, c.y, c.R + 14, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = fade; ctx.fillStyle = "rgba(255,225,74," + (0.25 + 0.2 * p) + ")"; ctx.beginPath(); ctx.arc(c.x, c.y, 13 + 3 * p, 0, TAU); ctx.fill();
      if (window.gameMode === "story" && GEAR.put(ctx, "cache", c.x, c.y + Math.sin(fc() * 0.06) * 2, 0, 30, 0)) continue;
      ctx.strokeStyle = COL.weak; ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = TAU * k / 8 + fc() * 0.02; ctx[k ? "lineTo" : "moveTo"](c.x + Math.cos(a) * 11, c.y + Math.sin(a) * 11); } ctx.closePath(); ctx.stroke();
      ctx.fillStyle = COL.weak; ctx.fillRect(c.x - 2, c.y - 2, 4, 4);
    }
    for (const m of mines) {
      const armed = m.arm <= 0, primed = m.fuse > 0, blink = primed ? (fc() % 4 < 2) : armed ? (fc() % 30 < 6) : (fc() % 12 < 6);
      if (primed) { ctx.globalAlpha = 0.55; ctx.strokeStyle = "#ff3b2e"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(m.x, m.y, T.mineR * (1 - m.fuse / (T.mineFuse * 1.6)), 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(m.x, m.y, T.mineR, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
      ctx.globalAlpha = 1; if (window.gameMode !== "story" || !GEAR.put(ctx, "mine", m.x, m.y, 0, m.r / 0.36, 0, (fc() * 0.12 + m.id * 3) | 0)) {
        ctx.fillStyle = "#2c3038"; ctx.strokeStyle = "#8b93a1"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill(); ctx.stroke();
        for (let k = 0; k < 6; k++) { const a = TAU * k / 6 + m.id; ctx.beginPath(); ctx.moveTo(m.x + Math.cos(a) * m.r, m.y + Math.sin(a) * m.r); ctx.lineTo(m.x + Math.cos(a) * (m.r + 3), m.y + Math.sin(a) * (m.r + 3)); ctx.stroke(); }
      }
      ctx.fillStyle = blink ? (armed ? "#ff3b2e" : "#ffb347") : "#3a1410"; ctx.beginPath(); ctx.arc(m.x, m.y, 2.4, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = "#ffb347";
    for (const s of shrap) { ctx.globalAlpha = Math.min(1, s.life / 14); ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3); }
    ctx.restore();
  }
  // over the ships: telegraph lines and auras
  // ── Muzzle charge cue ───────────────────────────────────────────────────
  // On slow-firing ships only gun 0 used to flash, so every other gun shot with no warning, and the Dreadnaught's guns never
  // warned at all. Now each gun shows a square closing in on its own muzzle for the wind-up length before it fires.
  // Burst firers (first gun fires faster than every 40 frames) already wind up as one volley in game.js, so they are skipped.
  // Nothing here touches timing: it only reads the gun timers, so wave balance is identical.
  const CUE_CAP = 16; let _cueN = 0, cuesTotal = 0;
  function muzzleKind(e) { const ts = e.turrets; return !!(ts && ts.length) && (e.type === "Dreadnaught" || (ts[0].fireRate || e.fireRate || 60) >= 40); }
  function muzzleCharge(e) {
    if (!muzzleKind(e)) return 0;
    let n = 0; const ts = e.turrets;
    for (let i = 0; i < ts.length; i++) { const t = ts[i]; if (t.off || !t.weaponStats) continue; if (t.shootTimer > 0 && t.shootTimer <= telegraphFramesFor(t.weaponStats)) n++; }
    return n;
  }
  function drawMuzzles(e) {
    if (_cueN >= CUE_CAP || !onScreen(e, 20)) return;
    const ts = e.turrets; let c = 0, kmax = 0;
    ctx.beginPath();
    for (let i = 0; i < ts.length && _cueN + c < CUE_CAP; i++) {
      const t = ts[i]; if (t.off || !t.weaponStats) continue;
      const len = telegraphFramesFor(t.weaponStats); if (!(t.shootTimer > 0 && t.shootTimer <= len)) continue;
      const mp = mountPos(e, t), x = mp ? mp.wx : e.x + t.rx, y = mp ? mp.wy : e.y + t.ry, k = 1 - t.shootTimer / len, r = 8 - 5.5 * k;
      ctx.rect(x - r, y - r, r * 2, r * 2); c++; if (k > kmax) kmax = k;      // a square closing in (straight edges are far cheaper to draw than arcs)
    }
    if (!c) return;
    _cueN += c; cuesTotal += c;
    ctx.save(); ctx.strokeStyle = e.color || "#ff5555"; ctx.globalAlpha = 0.35 + 0.55 * kmax; ctx.lineWidth = 1.5 + kmax; ctx.stroke(); ctx.restore();
  }

  // where a big gun is about to fire (V1.41): a band with arrows running along it, and when it is locked it goes solid
  function aimLine(x, y, a, L, locked, hot, warm, w, k) {
    ctx.save(); ctx.globalCompositeOperation = "lighter"; const x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L; LOOK.beam(ctx, x, y, x2, y2, w * (locked ? 1.5 : 1), locked ? hot : warm, (locked ? 0.55 : 0.20) * k); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = locked ? "#ffd0c0" : warm; ctx.lineWidth = locked ? 2 : 1.2; ctx.globalAlpha = 0.8 * k; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, s * w * 0.5); ctx.lineTo(L, s * w * 0.5); ctx.stroke(); } const n = 15, sp = locked ? 0.05 : 0.018; for (let i = 0; i < n; i++) { const f = (fc() * sp + i / n) % 1, px = f * L; ctx.globalAlpha = (1 - f) * 0.9 * k; ctx.beginPath(); ctx.moveTo(px - w * 0.3, -w * 0.34); ctx.lineTo(px, 0); ctx.lineTo(px - w * 0.3, w * 0.34); ctx.stroke(); } ctx.restore();
  }
  function drawOver() {
    _cueN = 0;
    for (const e of enemies) {
      if (e.dead) continue;
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2, b = e._b;
      if (muzzleKind(e)) drawMuzzles(e);
      if (e.type === "Dominion" && e._bw > 0 && e._bwAng !== undefined) {
        const locked = e.beamTimer <= DOM_LOCK, p = locked ? 1 : 0.4 + 0.5 * Math.abs(Math.sin(fc() * 0.4));
        if (window.gameMode === "story") aimLine(cx, cy, e._bwAng, 1400, locked, "#ff2a1a", "#ff8a2a", e.w * 0.09, p); else { ctx.save(); ctx.globalAlpha = p; ctx.strokeStyle = locked ? "#ff2a2a" : "#ff8a2a"; ctx.lineWidth = locked ? 5 : 2; if (!locked) ctx.setLineDash([14, 10]);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(e._bwAng) * 1400, cy + Math.sin(e._bwAng) * 1400); ctx.stroke(); ctx.restore(); }
      }
      if (!b) continue;
      if (e.type === "Prometheus" && b.sW > 0) {
        const locked = b.sW <= 20;
        if (window.gameMode === "story") aimLine(b.sx, b.sy, b.sAng, 1400, locked, "#ff3b2e", "#ffcc66", 26, locked ? 1 : 0.6 + 0.3 * Math.sin(fc() * 0.5)); else { ctx.save(); ctx.globalAlpha = locked ? 1 : 0.5 + 0.3 * Math.sin(fc() * 0.5); ctx.strokeStyle = locked ? "#ff3b2e" : "#ffcc66"; ctx.lineWidth = locked ? 3 : 1.5; if (!locked) ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.moveTo(b.sx, b.sy); ctx.lineTo(b.sx + Math.cos(b.sAng) * 1400, b.sy + Math.sin(b.sAng) * 1400); ctx.stroke(); ctx.restore(); }
      }
      if (e.type === "Bulwark" && b.ph >= 1) {
        const r = Math.max(e.w, e.h) * 0.6 + (b.ph === 1 ? 40 * (b.T / 60) : 0), R = b.ph === 2 ? 240 : r;
        ctx.save(); ctx.globalAlpha = b.ph === 2 ? 0.22 + 0.08 * Math.sin(fc() * 0.15) : 0.6; ctx.strokeStyle = "#6ab0ff"; ctx.lineWidth = b.ph === 2 ? 2 : 1.5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
        ctx.restore();   // ring only: a 480 px translucent fill costs more than the whole rest of the overlay pass
      }
      if (e.type === "Healer" && b.tri && !b.tri.dead) {
        ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(fc() * 0.4); ctx.strokeStyle = "#44ffaa"; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(b.tri.x + b.tri.w / 2, b.tri.y + b.tri.h / 2); ctx.stroke(); ctx.restore();
      }
      if (e.type === "Dreadnaught" && b.ow > 0) {
        const k = 1 - b.ow / T.ordnanceWarn;
        ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(fc() * 0.5); ctx.strokeStyle = "#ff8a2a"; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.arc(cx, cy, e.w * 0.55 + 10 * (1 - k), 0, TAU); ctx.stroke(); ctx.restore();
      }
      if (e.type === "Corsair" && b.m > 0 && b.m < 28) {
        ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(fc() * 0.7); ctx.strokeStyle = "#ff8a2a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, Math.max(e.w, e.h) * 0.6, 0, TAU); ctx.stroke(); ctx.restore();
      }
    }
  }

  // ── Step, reset ──────────────────────────────────────────────────────────
  function step() {
    if (scenario && typeof state !== "undefined" && state === "playing") { const s = scenario; scenario = null; try { debug(s); } catch (e) { console.warn("scenario", s, e); } }
    if (fc() >= SK.until && SK.stacks) SK.stacks = 0;
    _zn.length = 0;
    for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; e._zb = false; if (e.zones && !e.dead) { const dx = e.x + e.w / 2 - player.x, dy = e.y + e.h / 2 - player.y; e._zd = dx * dx + dy * dy; _zn.push(e); } }
    if (_zn.length > ZB_MAX) _zn.sort(nearestFirst);
    for (let i = 0; i < _zn.length && i < ZB_MAX; i++) _zn[i]._zb = true;
    maybeSpawnCache();
    if (mines.length) stepMines();
    if (shrap.length) stepShrap();
    if (caches.length) stepCaches();
  }
  function reset() { mines.length = 0; shrap.length = 0; caches.length = 0; SK.cacheAt = 0; SK.seenWave = -1; }
  function stats() { return { cues: cuesTotal, mines: mines.length, shrap: shrap.length, caches: caches.length, stacks: SK.stacks, run: SK.run, buff: buffMult() }; }

  // ── Time to kill ─────────────────────────────────────────────────────────
  // Uses the real damage code on a fresh enemy, so the table cannot drift from the game.
  // front: shots land on one shield face (what a player circling nothing sees). pool: the whole shield pool.
  const TTK_WEAPONS = [["laser_repeater", 3], ["laser_cannon", 4], ["ballistic_cannon", 5], ["laser_cannon", 7], ["ballistic_cannon", 8], ["ballistic_railgun", 9]];
  // Targets: seconds to kill with 4 guns of the reference weapon, shots on the front face. Ships far outclassed by a gun (armor
  // class) take no hull damage at all from it, those cells read null (immune).
  const TTK_TARGETS = {
    Raptor: ["laser_repeater", 3, 2], Sprite: ["laser_repeater", 3, 1], Rouge: ["laser_repeater", 3, 6], Corsair: ["laser_cannon", 4, 5],
    Bulwark: ["laser_cannon", 4, 20], Healer: ["laser_cannon", 4, 20], Prometheus: ["ballistic_cannon", 5, 40],
    Dominion: ["ballistic_cannon", 5, 90], Dreadnaught: ["ballistic_cannon", 8, 120],
  };
  const TTK_GUNS = 4, TTK_TOL = 0.25;
  function ttk(type, wkey, wsize, mode) {
    const ws = getWeaponStats(wkey, wsize); if (!ws || !ENEMIES[type]) return null;
    const e = createEnemyObject(type, 600, 300); if (!e) return null;
    e.rotation = 0;                                  // nose along +x, so a shot from the right is a front hit
    if (mode === "pool") { e.shieldFaces = null; e.maxShieldFaces = null; }
    const tp = (typeof _thrusterParticles !== "undefined") ? _thrusterParticles.length : 0;
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    const bullet = { x: cx + 12, y: cy, w: 2, h: 2, vx: -1, vy: 0, damage: ws.damage, category: ws.category, weaponSize: ws.size, penetration: ws.penetration };
    let hits = 0;
    try { while (e.hp > 0 && hits < 400000) { _applyDamageCore(e, bullet); hits++; } }
    finally { if (typeof _thrusterParticles !== "undefined") _thrusterParticles.length = tp; }
    if (e.hp > 0) return { hits, seconds: Infinity, immune: true };
    return { hits, seconds: hits * ws.fireInterval / 60 };
  }
  function ttkTable(types, mode) {
    const out = {};
    for (const t of (types || Object.keys(ENEMIES).filter(k => !/^Shadow/.test(k)))) {
      out[t] = {}; for (const [w, s] of TTK_WEAPONS) { const r = ttk(t, w, s, mode); out[t][w + " " + s] = r && !r.immune ? +r.seconds.toFixed(2) : null; }
    }
    return out;
  }
  function ttkCheck() {
    return Object.keys(TTK_TARGETS).map(t => {
      const [w, s, sec] = TTK_TARGETS[t], r = ttk(t, w, s, "front"), got = r && !r.immune ? r.seconds / TTK_GUNS : null;
      return { type: t, weapon: w + " " + s, guns: TTK_GUNS, target: sec, ttk: got === null ? null : +got.toFixed(2), ratio: got === null ? null : +(got / sec).toFixed(2), ok: got !== null && Math.abs(got / sec - 1) <= TTK_TOL };
    });
  }

  // ── Debug scenarios: each mechanic can be spawned on its own ──────────────
  function clearField() { enemies.length = 0; enemyBullets.length = 0; playerBullets.length = 0; reset(); }
  function debug(name) {
    const W = GAME_W, H = GAME_H, put = (t, x, y) => spawnSingleEnemy(t, x, y);
    switch (name) {
      case "zones": clearField(); return [put("Prometheus", W * 0.62, H * 0.45), put("Dominion", W * 0.62, H * 0.18)];
      case "status": { clearField(); const a = put("Rouge", W * 0.55, H * 0.2), b = put("Rouge", W * 0.55, H * 0.4), c = put("Rouge", W * 0.55, H * 0.6), d = put("Rouge", W * 0.55, H * 0.8);
        addStatus(a, "burn", 600, { dps: 12 }); addStatus(b, "slow", 600, { mul: 0.5 }); addStatus(c, "disable", 300); addStatus(d, "mark", 600, {}); return [a, b, c, d]; }
      case "mines": { clearField(); const px = player.x + player.w / 2, py = player.y + player.h / 2, o = []; for (let i = 0; i < 6; i++) o.push(layMine(px + 120 + (i % 3) * 70, py - 70 + Math.floor(i / 3) * 140, { arm: 20 })); return o; }
      case "cache": clearField(); return [spawnCache(W * 0.6, H * 0.5, 2)];
      case "shrapnel": clearField(); shrapnel(player.x + 160, player.y + player.h / 2, 24, 3.4, 0.01); return shrap;
      case "behaviors": { clearField(); const t = ["Raptor", "Sprite", "Rouge", "Corsair", "Bulwark", "Healer", "Prometheus", "Dominion"]; return t.map((k, i) => put(k, W * 0.5 + (i % 2) * 150, 60 + i * (H - 120) / 8)); }
      case "dreadnaught": { clearField(); const d = put("Dreadnaught", W - 100, H * 0.5); d.hp = d.maxHp * 0.49; return [d]; }
      case "telegraph": { clearField(); const d = put("Dominion", W * 0.7, H * 0.5); d.beamTimer = 70; return [d]; }
      case "ttk": console.table(ttkTable()); return ttkTable();
    }
    return null;
  }

  return { T, ZONE_DEFS, attach, refresh, zoneAt, near, mountPos, sysOk, mult, after, addStatus, has, tick, postMove, speedF, skill, buffMult, newRun, waveText,
           layMine, shrapnel, spawnCache, step, reset, stats, behave, beamReady, beamWarn, beamClear, draw, drawOver, drawStatus, drawZones,
           ttk, ttkTable, ttkCheck, TTK_WEAPONS, TTK_TARGETS, debug, mines, shrap, caches, SK, breakZone, muzzleCharge };
})();
