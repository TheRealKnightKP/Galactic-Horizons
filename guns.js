// guns.js - Story Mode gun system (rework step R2, V1.12.2). Module GN.
//
// One rotary gun with four modes. Every mode has a primary (fire) and an alt (right click / ALT button).
// The four modes below are PLACEHOLDERS: each one is a row of data in MODES, and its `kind` names a
// behaviour in FIRE / the charge code. To swap a gun, edit its row (or point it at another kind).
//   - heat modes (Precision, Utility) share one heat bar and lock out at 100
//   - Burst has a magazine that reloads on its own; tap fire in the green zone for a perfect reload
//   - Missile has a count that recharges
// Also here: the parry (a short tap that reflects shots back), and the weak-point reveal near the crosshair.
const GN = (function () {
  "use strict";

  // ── Data ───────────────────────────────────────────────────
  // dmg and pen are multiples of the hero's own weapon (weaponStats.damage / .penetration), so a bigger
  // hero hits harder with the same gun. Missiles scale off the hero's missile tier instead.
  const MODES = [
    { id: "precision", name: "PRECISION", short: "PRC", color: "#7fe7ff", res: "heat",
      prim: { kind: "hitscan", dmg: 2.0, pen: 2.0, cat: "ballistic", interval: 26, heat: 14, miss: 16, range: 1100 },
      alt:  { kind: "charge", frames: 40, dmg: 6.0, pen: 3.0, cat: "ballistic", heat: 40, range: 1400 } },
    { id: "burst", name: "BURST", short: "BST", color: "#ffb84a", res: "mag",
      prim: { kind: "spread", pellets: 7, dmg: 0.30, pen: 0.5, cat: "laser", interval: 34, spread: 0.32, range: 260, speed: 15, cost: 1 },
      alt:  { kind: "blast", dmg: 3.5, pen: 1.0, cat: "laser", interval: 50, aoe: 130, speed: 8, cost: 2, range: 520 } },
    { id: "missile", name: "MISSILE", short: "MSL", color: "#ff7a5a", res: "missiles",
      prim: { kind: "missile", dmgMul: 0.5, aoe: 60, interval: 40, speedMul: 1.6, turn: 0.06, cost: 1, lockR: 220 },
      alt:  { kind: "cluster", count: 5, dmgMul: 0.2, aoe: 36, interval: 70, speedMul: 1.7, turn: 0.07, cost: 3, lockR: 420 } },
    { id: "utility", name: "UTILITY", short: "UTL", color: "#9cff8a", res: "heat",
      prim: { kind: "rapid", dmg: 0.22, pen: 0.4, cat: "laser", interval: 5, heat: 2.4, spread: 0.03, speed: 14, range: 520 },
      alt:  { kind: "hook", off: true, note: "HOOK COMES IN R6" } },
  ];
  // Per hero: fire-rate multiplier, magazine, missile count, parry window (frames), reload length
  const HERO = {
    Comet:       { rof: 1.15, mag: 6, miss: 8,  parry: 14, reload: 78 },
    Vengeance:   { rof: 1.00, mag: 6, miss: 8,  parry: 14, reload: 78 },
    Retribution: { rof: 0.88, mag: 8, miss: 12, parry: 20, reload: 84 },
  };
  const T = {
    heat: { max: 100, cool: 0.85, delay: 18, lockMin: 70, resume: 60 },
    swapDelay: 8,                                    // frames before the gun fires after a swap
    reload: { a: 0.42, b: 0.64, missPenalty: 15 },   // the green zone, as a fraction of the reload
    missRegen: 150,                                  // frames per missile
    parry: { arc: 65 * Math.PI / 180, reach: 1.6, reachAdd: 22, dmgMul: 2, speedMul: 1.5, minSpeed: 9,
             momentum: 25, cool: 30, recoverHit: 4, recoverWhiff: 24, exposeMul: 1.5 },
    reveal: { margin: 70, fadeIn: 0.12, fadeOut: 0.08 },
  };
  const S = {
    mode: 0, swaps: 0, cds: [0, 0, 0, 0], swapCd: 0, fireHeld: false, altHeld: false,
    heat: 0, heatDelay: 0, lock: false, lockT: 0, shots: 0,
    charge: 0, chargeReady: false,
    mag: 6, magMax: 6, reloadT: 0, reloadLen: 78, reloadTried: false, buff: 0, perfects: 0, reloadMisses: 0,
    miss: 8, missMax: 8, missT: 0,
    parryT: 0, parryRec: 0, parryRecMax: 0, parryHit: 0, parried: 0, parries: 0, whiffs: 0, exposed: 0,
    flash: 0, hero: "Comet", last: "",
  };

  // ── Small helpers ──────────────────────────────────────────
  const hero = () => HERO[currentShipName] || HERO.Comet;
  const ws = () => (player && player.weaponStats) || { damage: 70, penetration: 60, size: 5 };
  const pc = () => ({ x: player.x + player.w / 2, y: player.y + player.h / 2 });
  const buzz = (ms, tag) => { if (typeof ST !== "undefined") ST.buzz(ms, tag); };
  const shotFx = (cat) => { try { playShootSound(cat, true); } catch (e) {} };
  function aimAngle() {
    const c = pc(), dx = aimCursor.x - c.x, dy = aimCursor.y - c.y;
    return Math.hypot(dx, dy) < 6 ? (player.rotation || 0) : Math.atan2(dy, dx);
  }
  function viewDiag() { return Math.hypot(window.viewW || GAME_W, window.viewH || GAME_H); }
  const mode = () => MODES[S.mode];

  // ── Lifecycle ──────────────────────────────────────────────
  function reset(keepMode) {
    const h = hero();
    S.hero = currentShipName;
    if (!keepMode) { S.mode = 0; S.swaps = 0; S.perfects = 0; S.reloadMisses = 0; S.parries = 0; S.whiffs = 0; S.parried = 0; S.exposed = 0; S.shots = 0; }
    S.cds = [0, 0, 0, 0]; S.swapCd = 0; S.fireHeld = false; S.altHeld = false;
    S.heat = 0; S.heatDelay = 0; S.lock = false; S.lockT = 0;
    S.charge = 0; S.chargeReady = false;
    S.magMax = S.mag = h.mag; S.reloadT = 0; S.reloadLen = h.reload; S.reloadTried = false; S.buff = 0;
    S.missMax = S.miss = h.miss; S.missT = 0;
    S.parryT = 0; S.parryRec = 0; S.parryRecMax = 0; S.parryHit = 0;
    S.flash = 0; S.last = "";
    if (typeof enemies !== "undefined") for (const e of enemies) e._revA = 0;
  }

  // ── Mode swap ──────────────────────────────────────────────
  function pick(i) {
    if (!player || player.dead || i < 0 || i >= MODES.length || i === S.mode) return false;
    S.mode = i; S.swaps++; S.last = "swap";
    cancelCharge(); S.swapCd = T.swapDelay; S.flash = 14;
    const c = pc(), m = MODES[i];
    FX.ring("ring", c.x, c.y, player.w * 0.5, player.w * 1.4, 12, m.color, 0.9, 2);
    FX.label(c.x, c.y - player.h - 8, m.name, m.color, 12, 40);
    buzz(8, "swap");
    return true;
  }
  function swap(dir) { return pick((S.mode + (dir || 1) + MODES.length) % MODES.length); }

  // ── Resources ──────────────────────────────────────────────
  function addHeat(n) {
    S.heat = Math.min(T.heat.max, S.heat + n); S.heatDelay = T.heat.delay;
    if (S.heat >= T.heat.max && !S.lock) {
      S.lock = true; S.lockT = T.heat.lockMin; cancelCharge();
      const c = pc(); FX.label(c.x, c.y - player.h - 8, "OVERHEAT", "#ff5a3a", 13, 50);
      try { FX.overheat(player); } catch (e) {} buzz(60, "overheat");
    }
  }
  function cool(n) { S.heat = Math.max(0, S.heat - n); }
  function tickResources() {
    for (let i = 0; i < S.cds.length; i++) if (S.cds[i] > 0) S.cds[i]--;   // every mode keeps its own cooldown, so a swap can follow a shot at once
    if (S.swapCd > 0) S.swapCd--;
    if (S.flash > 0) S.flash--;
    // heat
    if (S.heatDelay > 0) S.heatDelay--; else cool(T.heat.cool);
    if (S.lock) { if (S.lockT > 0) S.lockT--; if (S.lockT <= 0 && S.heat <= T.heat.resume) S.lock = false; }
    // magazine: reloads by itself the moment it is empty
    if (S.reloadT > 0) { if (--S.reloadT === 0) { S.mag = S.magMax; S.reloadTried = false; } }
    else if (S.mag <= 0) { S.reloadT = S.reloadLen; S.reloadTried = false; }
    // missiles recharge one at a time
    if (S.miss < S.missMax) { if (++S.missT >= T.missRegen) { S.miss++; S.missT = 0; } } else S.missT = 0;
  }
  function reloadFrac() { return S.reloadT > 0 ? 1 - S.reloadT / S.reloadLen : 0; }
  function reloadTap() {                              // fire pressed while the magazine reloads
    if (S.reloadT <= 0 || S.reloadTried) return;
    S.reloadTried = true;
    const f = reloadFrac(), c = pc();
    if (f >= T.reload.a && f <= T.reload.b) {         // perfect: done now, and the next magazine hits 20% harder
      S.reloadT = 0; S.mag = S.magMax; S.buff = S.magMax; S.perfects++; S.last = "perfect";
      FX.ring("ring", c.x, c.y, player.w * 0.4, player.w * 1.8, 14, "#7dff8a", 0.95, 2.5);
      FX.label(c.x, c.y - player.h - 8, "PERFECT", "#7dff8a", 13, 45); buzz(20, "reload");
    } else {
      S.reloadT += T.reload.missPenalty; S.reloadMisses++; S.last = "reloadMiss";
      FX.label(c.x, c.y - player.h - 8, "MISSED", "#ff8a6a", 11, 35); buzz(10, "reloadMiss");
    }
  }

  // ── Rays (Precision) ───────────────────────────────────────
  // Every enemy the ray crosses, nearest first. A ray that passes through a weak point strikes the weak
  // point itself, whatever is in front of it; otherwise it strikes where it enters the hull.
  function castRay(ox, oy, ang, range) {
    const cos = Math.cos(ang), sin = Math.sin(ang), hits = [];
    for (const e of enemies) {
      if (e.dead) continue;
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2, dx = cx - ox, dy = cy - oy;
      const proj = dx * cos + dy * sin, perp = Math.abs(-dx * sin + dy * cos);
      const r = Math.min(e.w, e.h) * 0.45 + 3;
      let tEnter = -1;
      if (perp <= r && proj > -r) tEnter = Math.max(0, proj - Math.sqrt(r * r - perp * perp));
      let zone = null, zt = 0;
      if (e.mod) {   // R3: a modular ship is hit on the exact outline of its parts
        const mh = SH.ray(e, ox, oy, ang, range); if (mh && mh.t <= range) hits.push({ e, t: mh.t, x: mh.x, y: mh.y, zone: mh.zone });
        continue;
      }
      if (e.zones) {
        CB.zoneAt(e, { x: cx, y: cy, w: 0, h: 0 });   // refreshes the zone positions for this frame
        for (const z of e.zones.list) {
          if (z.dead) continue;
          const zx = z.wx - ox, zy = z.wy - oy, zp = zx * cos + zy * sin, zd = Math.abs(-zx * sin + zy * cos);
          if (zp <= 0 || zd > z.wr) continue;
          if (!zone || (z.k === "weak" && zone.k !== "weak") || (z.k === zone.k && zp < zt)) { zone = z; zt = zp; }
        }
      }
      if (tEnter < 0 && !zone) continue;
      const order = tEnter >= 0 ? tEnter : zt;
      if (order > range) continue;
      const px = zone ? zone.wx : ox + cos * tEnter, py = zone ? zone.wy : oy + sin * tEnter;
      hits.push({ e, t: order, x: px, y: py, zone });
    }
    hits.sort((a, b) => a.t - b.t);
    return hits;
  }
  function strike(e, x, y, ang, dmg, pen, cat, size, color, extra) {
    const b = Object.assign({ x: x - 2, y: y - 2, w: 4, h: 4, vx: Math.cos(ang) * 14, vy: Math.sin(ang) * 14, damage: dmg, category: cat,
      weaponSize: size, penetration: pen, color: color, _isPlayerBullet: true, hitscan: true }, extra || {});
    spawnHitEffect(x, y, b); playHitSound(cat);
    applyDamage(e, b);
    if (window.recordShotHit) window.recordShotHit(cat, false);
    if (e.hp <= 0 && !e.dead) killEnemy(e, "bullet");
  }

  // ── Fire behaviours ────────────────────────────────────────
  // Each takes (def, aim angle) and returns { used: true, cd: extra cooldown } or null if it could not fire.
  const FIRE = {
    hitscan(d, a) {
      const w = ws(), c = pc(), range = Math.min(d.range, viewDiag());
      const hits = castRay(c.x, c.y, a, range), hit = hits[0], col = mode().color;
      let x2 = c.x + Math.cos(a) * range, y2 = c.y + Math.sin(a) * range;
      if (hit) { x2 = hit.x; y2 = hit.y; strike(hit.e, hit.x, hit.y, a, w.damage * d.dmg, w.penetration * d.pen, d.cat, w.size || 5, col, { _gn: "ray" }); }
      beamFlashes.push({ x1: c.x, y1: c.y, x2, y2, life: 9, maxLife: 9, color: col, width: 3 });
      FX.muzzle(player, a, { size: w.size || 5, playerColor: col, fireInterval: d.interval });
      shotFx(d.cat); addHeat(d.heat); S.last = hit ? (hit.zone ? "hit:" + hit.zone.k : "hit") : "miss"; buzz(10, "shot");
      return { cd: hit ? 0 : d.miss };
    },
    spread(d, a) {
      const w = ws(), c = pc(), dmg = w.damage * d.dmg * (S.buff > 0 ? RELOAD_PERFECT_BUFF : 1), col = mode().color;
      const sx = c.x + Math.cos(a) * player.w * 0.5, sy = c.y + Math.sin(a) * player.w * 0.5;
      for (let i = 0; i < d.pellets; i++) {
        const k = d.pellets === 1 ? 0 : i / (d.pellets - 1) * 2 - 1, pa = a + k * d.spread + (Math.random() - 0.5) * 0.05;
        playerBullets.push({ x: sx - 2.5, y: sy - 2.5, w: 5, h: 5, vx: Math.cos(pa) * d.speed, vy: Math.sin(pa) * d.speed, damage: dmg, category: d.cat,
          weaponSize: 2, penetration: w.penetration * d.pen, color: col, maxRange: d.range, distTraveled: 0, _isPlayerBullet: true, _gn: "pellet" });
      }
      if (S.buff > 0) S.buff--;
      S.mag -= d.cost;
      FX.muzzle(player, a, { size: 6, playerColor: col, fireInterval: d.interval }); FX.kick(a, 4); FX.shake("heavyFire", 1.3);
      shotFx("ballistic"); S.last = "spread"; buzz(25, "burst");
      return {};
    },
    blast(d, a) {
      const w = ws(), c = pc(), col = mode().color, dmg = w.damage * d.dmg * (S.buff > 0 ? RELOAD_PERFECT_BUFF : 1);
      const sx = c.x + Math.cos(a) * player.w * 0.5, sy = c.y + Math.sin(a) * player.w * 0.5;
      playerBullets.push({ x: sx - 8, y: sy - 8, w: 16, h: 16, vx: Math.cos(a) * d.speed, vy: Math.sin(a) * d.speed, damage: dmg, category: d.cat,
        weaponSize: w.size || 5, penetration: w.penetration * d.pen, color: col, aoeRadius: d.aoe, maxRange: d.range, distTraveled: 0, _isPlayerBullet: true, _gn: "blast" });
      if (S.buff > 0) S.buff = Math.max(0, S.buff - d.cost);
      S.mag -= d.cost;
      FX.muzzle(player, a, { size: 9, playerColor: col, fireInterval: 80 }); FX.kick(a, 7); FX.shake("heavyFire", 2);
      playSound("shoot_railgun", { volume: 0.55, pitch: 0.8 }); S.last = "blast"; buzz(35, "blast");
      return {};
    },
    missile(d, a) {
      const tgt = pickLock(aimCursor.x, aimCursor.y, d.lockR);
      launch(d, a, tgt, d.dmgMul, 0);
      FX.muzzle(player, a, { size: 5, playerColor: mode().color, fireInterval: d.interval }); FX.kick(a, 3);
      playSound("shoot_railgun", { volume: 0.4, pitch: 1.2 }); S.miss -= d.cost; S.last = tgt ? "lock" : "missile"; buzz(18, "missile");
      return {};
    },
    cluster(d, a) {
      const tg = lockList(aimCursor.x, aimCursor.y, d.lockR, d.count);
      for (let i = 0; i < d.count; i++) {
        const spreadA = (i - (d.count - 1) / 2) * 0.22;
        launch(d, a + spreadA, tg.length ? tg[i % tg.length] : null, d.dmgMul, i);
      }
      FX.muzzle(player, a, { size: 7, playerColor: mode().color, fireInterval: 70 }); FX.kick(a, 5); FX.shake("missile", 0.8);
      playSound("shoot_railgun", { volume: 0.5, pitch: 1.0 }); S.miss -= d.cost; S.last = "cluster"; buzz(28, "cluster");
      return {};
    },
    rapid(d, a) {
      const w = ws(), c = pc(), col = mode().color, pa = a + (Math.random() - 0.5) * d.spread * 2;
      const sx = c.x + Math.cos(a) * player.w * 0.5, sy = c.y + Math.sin(a) * player.w * 0.5;
      playerBullets.push({ x: sx - 2, y: sy - 2, w: 4, h: 4, vx: Math.cos(pa) * d.speed, vy: Math.sin(pa) * d.speed, damage: w.damage * d.dmg, category: d.cat,
        weaponSize: 2, penetration: w.penetration * d.pen, color: col, maxRange: d.range, distTraveled: 0, _isPlayerBullet: true, _gn: "rapid" });
      addHeat(d.heat); shotFx("laser"); S.last = "rapid";
      return {};
    },
    hook(d) {   // placeholder: the grappling hook is R6
      const c = pc(); FX.label(c.x, c.y - player.h - 8, d.note, "#9cff8a", 10, 45); buzz(10, "hookOff"); S.last = "hookOff";
      return { cd: 20 };
    },
  };

  // can this behaviour fire right now?
  function canUse(d, m) {
    if (m.res === "heat") return !S.lock;
    if (m.res === "mag") return S.reloadT <= 0 && S.mag >= d.cost;
    if (m.res === "missiles") return S.miss >= d.cost;
    return true;
  }

  // ── Missiles ───────────────────────────────────────────────
  function lockList(ax, ay, r, n) {
    const out = [];
    for (const e of enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x + e.w / 2 - ax, e.y + e.h / 2 - ay) - Math.min(e.w, e.h) * 0.45;
      if (d <= r) out.push({ e, d });
    }
    out.sort((p, q) => p.d - q.d);
    return out.slice(0, n).map(o => o.e);
  }
  function pickLock(ax, ay, r) { return lockList(ax, ay, r, 1)[0] || null; }
  function launch(d, a, tgt, dmgMul, idx) {
    const mt = MISSILE_TYPES[player.missileType || (SHIPS[currentShipName] && SHIPS[currentShipName].missileType) || 2] || MISSILE_TYPES[2];
    const c = pc(), sp = mt.speed * d.speedMul;
    playerBullets.push({ x: c.x - 7, y: c.y - 3, w: 14, h: 6, vx: Math.cos(a) * sp * 0.5, vy: Math.sin(a) * sp * 0.5, damage: mt.damage * dmgMul, color: mt.color,
      missile: true, category: "missile", weaponSize: 4, aoeRadius: d.aoe, _isPlayerBullet: true, _gn: "missile", _sp: sp, _turn: d.turn, _tgt: tgt, _age: -idx * 2, maxRange: 2200, distTraveled: 0 });
  }
  function homingTick() {
    for (const b of playerBullets) {
      if (b._gn !== "missile" || b.dead) continue;
      b._age++;
      if (b._age < 0) { continue; }
      const cur = Math.atan2(b.vy, b.vx), bx = b.x + b.w / 2, by = b.y + b.h / 2;
      if (!b._tgt || b._tgt.dead) {                     // lost it: take the nearest enemy ahead of the nose
        let best = null, bd = 380;
        for (const e of enemies) {
          if (e.dead) continue;
          const dx = e.x + e.w / 2 - bx, dy = e.y + e.h / 2 - by, dd = Math.hypot(dx, dy);
          if (dd < bd && Math.abs(angleDelta(cur, Math.atan2(dy, dx))) < 1.2) { bd = dd; best = e; }
        }
        b._tgt = best;
      }
      let ang = cur;
      if (b._tgt) { const want = Math.atan2(b._tgt.y + b._tgt.h / 2 - by, b._tgt.x + b._tgt.w / 2 - bx), dl = angleDelta(cur, want); ang = cur + Math.max(-b._turn, Math.min(b._turn, dl)); }
      const sp = Math.min(b._sp, Math.hypot(b.vx, b.vy) + b._sp * 0.06);   // spools up to speed
      b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;
    }
  }

  // ── Charge shot (Precision alt) ────────────────────────────
  function cancelCharge() { S.charge = 0; S.chargeReady = false; }
  function releaseCharge(d, a) {
    const w = ws(), c = pc(), col = mode().color, range = Math.min(d.range, viewDiag());
    const hits = castRay(c.x, c.y, a, range);
    let x2 = c.x + Math.cos(a) * range, y2 = c.y + Math.sin(a) * range;
    for (const h of hits) strike(h.e, h.x, h.y, a, w.damage * d.dmg, w.penetration * d.pen, d.cat, (w.size || 5) + 2, col, { _gn: "ray", charged: true });
    beamFlashes.push({ x1: c.x, y1: c.y, x2, y2, life: 18, maxLife: 18, color: "#d8f8ff", width: 8 });
    beamFlashes.push({ x1: c.x, y1: c.y, x2, y2, life: 14, maxLife: 14, color: col, width: 14 });
    FX.muzzle(player, a, { size: 10, playerColor: col, fireInterval: 90 }); FX.kick(a, 8); FX.shake("heavyFire", 2.6);
    playSound("shoot_railgun", { volume: 0.8 }); addHeat(d.heat); S.last = hits.length ? "charged:" + hits.length : "chargedMiss"; buzz(40, "charged");
    S.cds[S.mode] = Math.round(40 / hero().rof);
    cancelCharge();
  }

  // ── Parry ──────────────────────────────────────────────────
  function parryReady() { return !!player && !player.dead && S.parryT <= 0 && S.parryRec <= 0; }
  function parry() {
    if (!parryReady()) return false;
    S.parryT = hero().parry; S.parryHit = 0; S.last = "parry"; cancelCharge();
    const c = pc();
    FX.ring("ring", c.x, c.y, player.w * 0.6, player.w * 1.9, 10, "#9fe8ff", 0.8, 2);
    return true;
  }
  function reflect(b, bx, by) {
    const sp0 = Math.hypot(b.vx || 0, b.vy || 0) || 6, back = Math.atan2(-(b.vy || 0), -(b.vx || 0));
    let tgt = null, best = 0.9;                          // turn it on the enemy nearest the way it came, else send it straight back
    for (const e of enemies) {
      if (e.dead) continue;
      const da = Math.abs(angleDelta(back, Math.atan2(e.y + e.h / 2 - by, e.x + e.w / 2 - bx)));
      if (da < best) { best = da; tgt = e; }
    }
    const ang = tgt ? Math.atan2(tgt.y + tgt.h / 2 - by, tgt.x + tgt.w / 2 - bx) : back, sp = Math.max(T.parry.minSpeed, sp0 * T.parry.speedMul);
    const nb = Object.assign({}, b, { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, damage: (b.damage || 0) * T.parry.dmgMul, color: "#9fe8ff",
      _isPlayerBullet: true, _gn: "reflect", reflected: true, maxRange: 1800, distTraveled: 0, dead: false });
    delete nb._srcType; delete nb.hitSet;
    b.dead = true; playerBullets.push(nb);
    return nb;
  }
  function parryTick() {
    if (S.parryRec > 0) S.parryRec--;
    if (S.parryT <= 0) return;
    const c = pc(), a = aimAngle(), R = player.w * T.parry.reach + T.parry.reachAdd;
    let got = 0;
    for (const b of enemyBullets) {
      if (b.dead || b.visualOnly || b._gn) continue;
      const bx = b.x + (b.w || 0) / 2, by = b.y + (b.h || 0) / 2, d = Math.hypot(bx - c.x, by - c.y);
      if (d > R) continue;
      const inArc = Math.abs(angleDelta(a, Math.atan2(by - c.y, bx - c.x))) <= T.parry.arc;
      if (inArc) { reflect(b, bx, by); got++; }
      else if (!b._pxd) { b._pxd = true; b.damage = (b.damage || 0) * T.parry.exposeMul; S.exposed++; }   // caught from the side: it hurts more
    }
    if (got) {
      S.parryHit += got; S.parried += got;
      if (S.parryHit === got) {                          // first catch of this parry pays out
        S.parries++; ST.addMomentum(T.parry.momentum); cool(T.parry.cool);
        FX.ring("ring", c.x, c.y, player.w * 0.6, player.w * 3.2, 16, "#ffffff", 0.95, 3); FX.ring("disc", c.x, c.y, 4, player.w * 1.4, 8, "#9fe8ff", 0.7);
        FX.label(c.x, c.y - player.h - 8, "PARRY", "#9fe8ff", 14, 45); FX.shake("dodge", 2.5); FX.hitStop(3);
        playSound("hit_distortion", { volume: 0.7, pitch: 1.5 }); buzz(40, "parry");
      }
    }
    if (--S.parryT === 0) {
      if (S.parryHit > 0) S.parryRec = T.parry.recoverHit;
      else { S.parryRec = T.parry.recoverWhiff; S.whiffs++; buzz(8, "parryWhiff"); }
      S.parryRecMax = S.parryRec;
    }
  }

  // ── Weak-point reveal ──────────────────────────────────────
  function revealTick() {
    const ax = aimCursor.x, ay = aimCursor.y;
    for (const e of enemies) {
      if (!(e.zones || e.mod) || e.dead) { if (e._revA) e._revA = 0; continue; }
      const near = Math.hypot(e.x + e.w / 2 - ax, e.y + e.h / 2 - ay) < Math.max(e.w, e.h) * 0.5 + T.reveal.margin;
      e._revA = Math.max(0, Math.min(1, (e._revA || 0) + (near ? T.reveal.fadeIn : -T.reveal.fadeOut)));
    }
  }

  // ── Per-frame update (called from ST.frame, after updatePlayer) ──
  function update() {
    if (!player || player.dead || (typeof ST !== "undefined" && ST.S.deadT > 0)) { S.fireHeld = false; S.altHeld = false; cancelCharge(); return; }
    tickResources(); revealTick(); parryTick(); homingTick();
    const m = mode(), fire = Input.fire(), alt = Input.altHeld(), fireEdge = fire && !S.fireHeld, altEdge = alt && !S.altHeld;
    S.fireHeld = fire; S.altHeld = alt;
    if (fireEdge && S.reloadT > 0 && m.res === "mag") reloadTap();
    if (S.parryT > 0) { cancelCharge(); return; }                   // the gun is down while parrying
    const a = aimAngle(), hrof = hero().rof, cd = S.cds[S.mode], ready = cd <= 0 && S.swapCd <= 0;
    // Precision's alt is a charge: hold to build it, release to fire
    if (m.alt && m.alt.kind === "charge") {
      const d = m.alt;
      if (alt && !S.lock && (S.charge > 0 || ready)) {
        if (S.charge < d.frames) { S.charge++; if (S.charge >= d.frames) { S.chargeReady = true; buzz(15, "chargeFull"); const c = pc(); FX.ring("ring", c.x, c.y, player.w * 1.6, player.w * 0.5, 10, "#ffffff", 0.9, 2); } }
        return;
      }
      if (S.charge > 0) {
        if (S.chargeReady) { releaseCharge(d, a); return; }
        cancelCharge();
      }
    }
    if (alt && m.alt && m.alt.kind !== "charge") {
      if (!ready) return;
      if (m.alt.off) { if (altEdge) { const r = FIRE[m.alt.kind](m.alt, a); S.cds[S.mode] = r.cd || 0; } return; }
      if (!canUse(m.alt, m) || player.gimbalLocked) return;
      const r = FIRE[m.alt.kind](m.alt, a) || {};
      S.cds[S.mode] = Math.round(m.alt.interval / hrof) + (r.cd || 0); S.shots++;
      return;
    }
    if (fire && ready && !player.gimbalLocked && canUse(m.prim, m)) {
      const r = FIRE[m.prim.kind](m.prim, a) || {};
      S.cds[S.mode] = Math.max(1, Math.round(m.prim.interval / hrof)) + (r.cd || 0); S.shots++;
    }
  }

  // ── Drawing ────────────────────────────────────────────────
  function drawWorld(c2) {
    c2.save(); c2.lineCap = "round";
    for (const b of playerBullets) {
      const g = b._gn; if (!g || g === "ray") continue;
      const x = b.x + b.w / 2, y = b.y + b.h / 2, ang = Math.atan2(b.vy, b.vx), ca = Math.cos(ang), sa = Math.sin(ang);
      if (g === "pellet" || g === "rapid") {
        const L = g === "pellet" ? 11 : 8;
        c2.strokeStyle = b.color; c2.globalAlpha = 0.35; c2.lineWidth = g === "pellet" ? 5 : 4; c2.beginPath(); c2.moveTo(x - ca * L, y - sa * L); c2.lineTo(x + ca * 2, y + sa * 2); c2.stroke();
        c2.globalAlpha = 1; c2.strokeStyle = "#fff"; c2.lineWidth = g === "pellet" ? 2 : 1.5; c2.beginPath(); c2.moveTo(x - ca * L * 0.6, y - sa * L * 0.6); c2.lineTo(x + ca * 2, y + sa * 2); c2.stroke();
      } else if (g === "blast") {
        c2.fillStyle = b.color; c2.globalAlpha = 0.28; c2.beginPath(); c2.arc(x, y, 16, 0, 6.2832); c2.fill();
        c2.globalAlpha = 0.9; c2.beginPath(); c2.arc(x, y, 9, 0, 6.2832); c2.fill(); c2.fillStyle = "#fff"; c2.globalAlpha = 1; c2.beginPath(); c2.arc(x, y, 4, 0, 6.2832); c2.fill();
      } else if (g === "missile") {
        c2.strokeStyle = "#ffcf7a"; c2.globalAlpha = 0.45; c2.lineWidth = 5; c2.beginPath(); c2.moveTo(x - ca * 22, y - sa * 22); c2.lineTo(x - ca * 6, y - sa * 6); c2.stroke();
        c2.globalAlpha = 1; c2.strokeStyle = "#ff6a3a"; c2.lineWidth = 2.5; c2.beginPath(); c2.moveTo(x - ca * 14, y - sa * 14); c2.lineTo(x - ca * 6, y - sa * 6); c2.stroke();
        c2.strokeStyle = b.color || "#fa4"; c2.lineWidth = 5; c2.beginPath(); c2.moveTo(x - ca * 6, y - sa * 6); c2.lineTo(x + ca * 6, y + sa * 6); c2.stroke();
      } else if (g === "reflect") {
        c2.strokeStyle = "#9fe8ff"; c2.globalAlpha = 0.4; c2.lineWidth = 7; c2.beginPath(); c2.moveTo(x - ca * 20, y - sa * 20); c2.lineTo(x, y); c2.stroke();
        c2.globalAlpha = 1; c2.strokeStyle = "#fff"; c2.lineWidth = 3; c2.beginPath(); c2.moveTo(x - ca * 12, y - sa * 12); c2.lineTo(x + ca * 3, y + sa * 3); c2.stroke();
      }
    }
    // charge ring and parry arc around the ship
    if (player && !player.dead) {
      const c = pc();
      if (S.charge > 0) {
        const f = S.charge / MODES[0].alt.frames;
        c2.globalAlpha = 0.9; c2.strokeStyle = S.chargeReady ? "#ffffff" : MODES[0].color; c2.lineWidth = S.chargeReady ? 3 : 2;
        c2.beginPath(); c2.arc(c.x, c.y, player.w * (S.chargeReady ? 1.1 : 1.6 - 0.5 * f), 0, 6.2832 * f); c2.stroke();
      }
      if (S.parryT > 0) {
        const a = aimAngle(), R = player.w * T.parry.reach + T.parry.reachAdd, k = S.parryT / hero().parry;
        c2.globalAlpha = 0.18 + 0.3 * k; c2.fillStyle = "#9fe8ff"; c2.beginPath(); c2.moveTo(c.x, c.y); c2.arc(c.x, c.y, R, a - T.parry.arc, a + T.parry.arc); c2.closePath(); c2.fill();
        c2.globalAlpha = 0.95; c2.strokeStyle = "#e8fbff"; c2.lineWidth = 2.5; c2.beginPath(); c2.arc(c.x, c.y, R, a - T.parry.arc, a + T.parry.arc); c2.stroke();
      }
    }
    c2.restore();
  }

  function _fill(c2, x, y, w, h, f, col) {
    c2.fillStyle = "rgba(0,0,0,0.5)"; c2.fillRect(x, y, w, h);
    c2.fillStyle = col; c2.fillRect(x, y, Math.max(0, Math.min(1, f)) * w, h);
  }
  function drawHUD(c2) {
    if (!player) return;
    c2.save(); c2.textAlign = "center";
    // bottom centre, under the dash pips and boost bar: the mode strip, then the active mode's gauge
    const cx = GAME_W / 2, cw = 46, gap = 3, tw = MODES.length * cw + (MODES.length - 1) * gap, x0 = cx - tw / 2, y0 = GAME_H - 37;
    c2.font = "bold 9px monospace";
    for (let i = 0; i < MODES.length; i++) {
      const m = MODES[i], x = x0 + i * (cw + gap), on = i === S.mode;
      c2.fillStyle = on ? m.color : "rgba(10,18,28,0.65)"; c2.globalAlpha = on ? 0.92 : 1; c2.fillRect(x, y0, cw, 14);
      c2.globalAlpha = 1; c2.strokeStyle = on ? "#ffffff" : m.color; c2.lineWidth = on ? 1.5 : 1; c2.strokeRect(x + 0.5, y0 + 0.5, cw - 1, 13);
      c2.fillStyle = on ? "#06121c" : m.color; c2.fillText((i + 1) + " " + m.short, x + cw / 2, y0 + 10);
      // a thin bar under each mode shows what that mode has left, so a swap is an informed one
      const f = m.res === "heat" ? 1 - S.heat / T.heat.max : m.res === "mag" ? (S.reloadT > 0 ? reloadFrac() : S.mag / S.magMax) : S.miss / S.missMax;
      _fill(c2, x, y0 + 15, cw, 2, f, m.res === "heat" && S.lock ? "#ff5a3a" : m.color);
    }
    const m = mode(), gy = GAME_H - 15, gh = 8, gx = x0, gw = tw;
    let label = "", lcol = "#9fb4c8";
    if (m.res === "heat") {
      const f = S.heat / T.heat.max, col = S.lock ? ((frameCount >> 2) & 1 ? "#ff3a2a" : "#ff8a6a") : f > 0.7 ? "#ff8a3a" : m.color;
      _fill(c2, gx, gy, gw, gh, f, col); label = S.lock ? "OVERHEAT" : "HEAT"; lcol = S.lock ? "#ff6a4a" : "#9fb4c8";
    } else if (m.res === "mag") {
      if (S.reloadT > 0) {
        const f = reloadFrac(), inZone = f >= T.reload.a && f <= T.reload.b && !S.reloadTried;
        c2.fillStyle = "rgba(0,0,0,0.5)"; c2.fillRect(gx, gy, gw, gh);
        c2.fillStyle = inZone ? "rgba(90,255,120,0.95)" : "rgba(90,255,120,0.5)"; c2.fillRect(gx + T.reload.a * gw, gy, (T.reload.b - T.reload.a) * gw, gh);
        c2.fillStyle = "#06121c"; c2.font = "bold 7px monospace"; c2.fillText(S.reloadTried ? "" : "TAP", gx + (T.reload.a + T.reload.b) / 2 * gw, gy + 6.5);
        c2.fillStyle = S.reloadTried ? "#7a8a99" : "#ffffff"; c2.fillRect(gx + f * gw - 1, gy - 2, 3, gh + 4);
        label = "RELOAD"; lcol = inZone ? "#7dff8a" : "#9fb4c8";
      } else {
        const pw = Math.min(26, (gw - (S.magMax - 1) * 3) / S.magMax), tot = S.magMax * pw + (S.magMax - 1) * 3, px0 = cx - tot / 2;
        for (let i = 0; i < S.magMax; i++) { c2.fillStyle = i < S.mag ? (S.buff > 0 ? "#7dff8a" : m.color) : "rgba(255,255,255,0.12)"; c2.fillRect(px0 + i * (pw + 3), gy, pw, gh); }
        label = S.buff > 0 ? "SHELLS +20%" : "SHELLS"; lcol = S.buff > 0 ? "#7dff8a" : "#9fb4c8";
      }
    } else if (m.res === "missiles") {
      const pw = Math.min(16, (gw - (S.missMax - 1) * 3) / S.missMax), tot = S.missMax * pw + (S.missMax - 1) * 3, px0 = cx - tot / 2;
      for (let i = 0; i < S.missMax; i++) {
        const x = px0 + i * (pw + 3);
        c2.fillStyle = "rgba(255,255,255,0.12)"; c2.fillRect(x, gy, pw, gh);
        if (i < S.miss) { c2.fillStyle = m.color; c2.fillRect(x, gy, pw, gh); }
        else if (i === S.miss) { c2.fillStyle = "rgba(255,122,90,0.55)"; c2.fillRect(x, gy, pw * S.missT / T.missRegen, gh); }
      }
      label = "MISSILES";
    }
    if (label) { c2.textAlign = "right"; c2.font = "bold 8px monospace"; c2.fillStyle = lcol; c2.fillText(label, gx - 6, gy + 7); c2.textAlign = "center"; }
    // parry chip, left of the strip
    const px = x0 - 14, py = y0 + 7;
    c2.beginPath(); c2.arc(px, py, 8, 0, 6.2832); c2.fillStyle = "rgba(10,18,28,0.65)"; c2.fill();
    const ready = parryReady(), act = S.parryT > 0;
    c2.strokeStyle = act ? "#ffffff" : ready ? "#9fe8ff" : "#4a5a6a"; c2.lineWidth = 1.5; c2.stroke();
    if (!ready && !act && S.parryRecMax > 0) { c2.beginPath(); c2.moveTo(px, py); c2.arc(px, py, 8, -1.5708, -1.5708 + 6.2832 * (1 - S.parryRec / S.parryRecMax)); c2.closePath(); c2.fillStyle = "rgba(159,232,255,0.35)"; c2.fill(); }
    c2.fillStyle = act ? "#ffffff" : ready ? "#9fe8ff" : "#6a7a8a"; c2.font = "bold 9px monospace"; c2.fillText("P", px, py + 3);
    c2.restore();
  }

  function info() {
    return { mode: S.mode, modeId: mode().id, heat: S.heat, lock: S.lock, charge: S.charge, chargeReady: S.chargeReady, mag: S.mag, magMax: S.magMax, reloadT: S.reloadT,
      buff: S.buff, miss: S.miss, missMax: S.missMax, missT: S.missT, parryT: S.parryT, parryRec: S.parryRec, parries: S.parries, whiffs: S.whiffs, parried: S.parried,
      exposed: S.exposed, perfects: S.perfects, reloadMisses: S.reloadMisses, swaps: S.swaps, shots: S.shots, cd: S.cds[S.mode], swapCd: S.swapCd, last: S.last };
  }

  return { MODES, HERO, T, S, reset, update, pick, swap, parry, parryReady, drawWorld, drawHUD, info, castRay, reloadFrac };
})();
