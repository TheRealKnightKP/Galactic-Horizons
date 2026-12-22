// prime.js - PRIME and POP (V1.13). Module PRM.
//
// The combo rule that needs nothing but two guns. Any gun that hurts a ship fills the ring round it. Once the ring is full, the first hit from
// a DIFFERENT gun pops it, and which gun pops it decides what happens:
//   Precision  ARC       the shot jumps on through up to three more ships
//   Burst      SHATTER   a blast that also takes a big bite out of the armor
//   Missile    SWARM     four small missiles burst out and hunt
//   Utility    SIPHON    momentum, heat and a bit of hull come back to you
//   Beacon     SHORT     shields off and a stun, for it and everything close
//   Ripsaw     REND      it is cut open: bleeds for two seconds and your blades run hot
// No placing, no lining up, no stopping: shoot, swap, shoot. The set-up tricks (balls, devices, blades, swarms) stay on top of it.
const PRM = (function () {
  "use strict";
  const T = {
    need: 0.12, needMin: 1.4, needMax: 9,       // to fill the ring: this share of the ship's hull and shield, kept between these multiples of your gun's damage
    hold: 420, fade: 0.01, cd: 50,              // frames a ring lasts without a hit, how fast it fades after, and the pause after a pop
    dmg: 2.4, arcs: 3, arcR: 460, shatterR: 135, shatterArmor: 0.45, swarm: 4, siphonMom: 22, siphonHeat: 40, siphonHeal: 0.04, shortR: 210, shortStun: 40, rend: 120, rendTick: 10, rendDmg: 0.3,
  };
  const NAMES = ["ARC", "SHATTER", "SWARM", "SIPHON", "SHORT", "REND"];
  const S = { pops: 0, by: [0, 0, 0, 0, 0, 0], full: 0, last: "" };
  const live = [];
  const K = () => GN.K, on = () => window.gameMode === "story";
  const mid = (e) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 });
  function reset() { S.pops = 0; S.by = [0, 0, 0, 0, 0, 0]; S.full = 0; S.last = ""; live.length = 0; if (typeof enemies !== "undefined") for (const e of enemies) e._pr = null; }
  function need(e) { const d = Math.max(1, K().ws().damage), p = ((e.maxHp || 0) + (e.maxShields || 0)) * T.need; return Math.max(d * T.needMin, Math.min(d * T.needMax, p)); }

  // called for every bit of damage you do (ST.onLanded): b is the shot, lost is what it took
  function hit(e, b, lost) {
    if (!on() || !e || e.isAlly || !(lost > 0) || !b || b._pop || b.reflected) return;
    const src = GN.S.src, g = b._gm !== undefined ? b._gm : src ? src.mode : undefined; if (g === undefined || g < 0 || g > 5) return;
    let p = e._pr; if (!p) { p = e._pr = { c: g, v: 0, t: 0, cd: 0, pop: 0 }; }
    if (live.indexOf(e) < 0) live.push(e);
    p.t = T.hold;
    if (p.cd > 0) return;
    if (p.v >= 1 && g !== p.c) { pop(e, g, b); return; }
    const was = p.v; p.v = Math.min(1, p.v + lost / need(e)); if (p.v < 1 || was < 1) p.c = g;
    if (was < 1 && p.v >= 1) { S.full++; const m = mid(e); FX.ring("ring", m.x, m.y, Math.max(e.w, e.h) * 0.7, Math.max(e.w, e.h) * 0.45, 10, GN.MODES[g].color, 0.9, 2); }
  }
  function zap(e, k, cat, col, extra) {
    const w = K().ws(), m = mid(e); if (e.dead) return;
    K().strike(e, m.x, m.y, 0, w.damage * T.dmg * k, w.penetration * 2, cat || "laser", 5, col, Object.assign({ _gn: "ray", _pop: true }, extra || {}));
  }
  const near = (x, y, R, n, skip) => { const o = []; for (const q of enemies) { if (q.dead || q.isAlly || q === skip) continue; const d = Math.hypot(q.x + q.w / 2 - x, q.y + q.h / 2 - y) - Math.min(q.w, q.h) * 0.45; if (d <= R) o.push({ q, d }); } o.sort((a, b) => a.d - b.d); return o.slice(0, n).map(z => z.q); };
  function pop(e, g, b) {
    const p = e._pr, w = K().ws(), col = GN.MODES[g].color, m = mid(e), was = GN.S.src; p.v = 0; p.cd = T.cd; p.pop = 18; p.c = g;
    S.pops++; S.by[g]++; S.last = NAMES[g]; GN.S.combos++;
    GN.S.src = { mode: g, alt: false };
    FX.ring("ring", m.x, m.y, 10, Math.max(e.w, e.h) * 0.6 + 34, 15, col, 1, 4); FX.ring("disc", m.x, m.y, 4, Math.min(60, e.w * 0.4 + 14), 8, "#ffffff", 0.7);
    FX.label(m.x, e.y - 16, NAMES[g] + "!", col, 16, 52); FX.hitStop(2); FX.shake("heavyFire", 1.8); K().buzz(30, "pop");
    if (typeof SND !== "undefined") SND.play("pop", { pitch: 0.85 + 0.09 * g }); if (typeof STY !== "undefined") STY.feed("pop" + g, 95);
    if (g === 0) {
      let px = m.x, py = m.y; zap(e, 1, "ballistic", col, { armorStrip: 2 }); const seen = new Set([e]);
      for (let i = 0; i < T.arcs; i++) { const n = near(px, py, T.arcR, 6, null).find(q => !seen.has(q)); if (!n) break; seen.add(n); const q = mid(n); beamFlashes.push({ x1: px, y1: py, x2: q.x, y2: q.y, life: 14, maxLife: 14, color: col, width: 6 }); px = q.x; py = q.y; zap(n, 0.9, "ballistic", col, { armorStrip: 2 }); }
    } else if (g === 1) {
      for (const q of [e, ...near(m.x, m.y, T.shatterR, 12, e)]) { if (!q.mod) q.armor = Math.max(0, (q.armor || 0) - (q.maxArmor || 0) * T.shatterArmor); zap(q, q === e ? 1.1 : 0.7, "ballistic", col, { armorStrip: 4 }); }
      FX.ring("ring", m.x, m.y, 12, T.shatterR, 16, col, 0.9, 6); FX.burst(m.x, m.y, 18, 6, 20, 2.6, col);
    } else if (g === 2) {
      zap(e, 0.7, "laser", col); const mt = MISSILE_TYPES[player.missileType || 2] || MISSILE_TYPES[2];
      for (let i = 0; i < T.swarm; i++) { const a = i / T.swarm * 6.2832 + 0.4, tg = near(m.x, m.y, 900, 4, null); playerBullets.push({ x: m.x + Math.cos(a) * (e.w * 0.5 + 18) - 8, y: m.y + Math.sin(a) * (e.h * 0.5 + 18) - 4, w: 16, h: 8, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, damage: mt.damage * 0.3, color: col, missile: true, category: "missile", weaponSize: 3, aoeRadius: 46,
        _isPlayerBullet: true, _gn: "missile", _pop: true, _sp: mt.speed * 1.1, _turn: 0.14, _tgt: tg[i % Math.max(1, tg.length)] || e, _age: -8, _gm: 2, _ga: true, maxRange: 1500, distTraveled: 0, _small: true }); }
    } else if (g === 3) {
      zap(e, 0.6, "laser", col); ST.addMomentum(T.siphonMom); K().cool(T.siphonHeat); K().healHull(T.siphonHeal, "siphon");
      const c = K().pc(); for (let i = 0; i < 9; i++) beamFlashes.push({ x1: m.x + (Math.random() - 0.5) * e.w * 0.6, y1: m.y + (Math.random() - 0.5) * e.h * 0.6, x2: c.x, y2: c.y, life: 8 + i, maxLife: 8 + i, color: col, width: 1.5 });
    } else if (g === 4) {
      for (const q of [e, ...near(m.x, m.y, T.shortR, 8, e)]) { GN.shock(q, 1); if (q.w < 300) q.stunTimer = Math.max(q.stunTimer || 0, T.shortStun); zap(q, q === e ? 0.8 : 0.4, "laser", col); if (q !== e) { const z = mid(q); beamFlashes.push({ x1: m.x, y1: m.y, x2: z.x, y2: z.y, life: 12, maxLife: 12, color: col, width: 4 }); } }
    } else {
      zap(e, 0.8, "laser", col, { armorStrip: 2 }); p.rend = T.rend; if (typeof SAW !== "undefined") for (const s of SAW.list) SAW.heat(s, 1);
    }
    GN.S.src = was;
  }
  function tick() {
    for (let i = live.length - 1; i >= 0; i--) {
      const e = live[i], p = e._pr; if (e.dead || !p || enemies.indexOf(e) < 0) { live.splice(i, 1); continue; }
      if (p.cd > 0) p.cd--; if (p.pop > 0) p.pop--;
      if (p.rend > 0 && --p.rend % T.rendTick === 0) { const w = K().ws(), m = mid(e), s = GN.S.src; GN.S.src = { mode: 5, alt: false }; K().strike(e, m.x + (Math.random() - 0.5) * e.w * 0.4, m.y + (Math.random() - 0.5) * e.h * 0.4, 0, w.damage * T.rendDmg, w.penetration, "laser", 2, "#ff5fa2", { _gn: "ray", _pop: true }); GN.S.src = s; if (e.dead) continue; }
      if (p.t > 0) p.t--; else { p.v -= T.fade; if (p.v <= 0 && !(p.rend > 0) && p.cd <= 0) { e._pr = null; live.splice(i, 1); } }
    }
  }
  function draw(c2) {
    if (!live.length) return; c2.save(); c2.lineCap = "round";
    for (const e of live) {
      const p = e._pr; if (!p || e.dead || (p.v <= 0.02 && !p.pop)) continue;
      const m = mid(e), R = Math.min(e.w, e.h) * 0.5 + (e.w > 300 ? 22 : 13), col = GN.MODES[p.c].color, full = p.v >= 1;
      c2.globalAlpha = 0.22; c2.strokeStyle = "#000"; c2.lineWidth = 5; c2.beginPath(); c2.arc(m.x, m.y, R, 0, 6.2832); c2.stroke();
      if (full) {                                                 // ready: a bright broken ring that spins, so it reads at a glance
        const t = frameCount * 0.09; c2.globalAlpha = 0.75 + 0.25 * Math.sin(frameCount * 0.3); c2.strokeStyle = "#ffffff"; c2.lineWidth = 3.5;
        for (let k = 0; k < 3; k++) { c2.beginPath(); c2.arc(m.x, m.y, R, t + k * 2.0944, t + k * 2.0944 + 1.45); c2.stroke(); }
        c2.strokeStyle = col; c2.lineWidth = 2; c2.beginPath(); c2.arc(m.x, m.y, R + 5 + 2 * Math.sin(frameCount * 0.2), 0, 6.2832); c2.stroke();
      } else { c2.globalAlpha = 0.85; c2.strokeStyle = col; c2.lineWidth = 3; c2.beginPath(); c2.arc(m.x, m.y, R, -1.5708, -1.5708 + 6.2832 * p.v); c2.stroke(); }
    }
    c2.restore();
  }
  const aimed = () => { for (const e of live) if (e._pr && e._pr.v >= 1 && e._pr.c !== GN.S.mode && !e.dead && Math.hypot(e.x + e.w / 2 - aimCursor.x, e.y + e.h / 2 - aimCursor.y) < Math.max(e.w, e.h) * 0.5 + 40) return e; return null; };
  const best = () => { let n = 0; for (const e of live) if (e._pr && e._pr.v >= 1) n++; return n; };      // how many ships are ready to pop
  return { T, S, NAMES, reset, hit, pop, tick, draw, need, live, best, aimed };
})();
