// heroes.js - what makes each hero play differently (R7, V1.13.1). Module HX.
//
//   Comet         SLIPSTREAM  for a moment after a dash your guns hit harder and fire faster, and every shot that just misses you feeds momentum
//   Vengeance     RAGE        the lower the hull, the harder it hits, its red rounds heal more, and a kill gives a bite of hull back
//   Retribution   FLAGSHIP    its dash is a ram, it reaches further with every gun, sees further, two wingmen always fly with it, its hangar repairs
//                             allies close to it, and it is made of parts that tear off and go back on (rig.js)
// Comet wants you dashing, Vengeance wants you hurt, Retribution wants you inside them. Each one also hits harder than the one before (ST.T.force, V1.34.0).
const HX = (function () {
  "use strict";
  const T = {
    slip: { frames: 55, dmg: 0.35, rof: 0.35, graze: 30, grazeMom: 2.5, grazeCap: 6 },
    rage: { from: 0.6, dmg: 0.45, heal: 1.2, kill: 0.05 },
    ram: { dmg: 4.5, pen: 2, knock: 13, stun: 34, pad: 16, aura: 380, repair: 0.0009, shield: 0.0012 },
    flag: { range: 1.25, wide: 0.15, wing: ["Raptor", "Falcon"] },
  };
  const S = { slip: 0, wasDash: false, grazes: 0, grazeF: 0, rams: 0, hit: new Set(), repaired: 0, rageK: 0 };
  const is = (n) => currentShipName === n && !(typeof WING !== "undefined" && WING.S.boarded);
  const range = () => currentShipName === "Retribution" ? T.flag.range : 1;
  const wide = () => is("Retribution") ? T.flag.wide : 0;
  // two wingmen, always: topped up when a level starts, at every checkpoint and when you come back from the dead
  function escort() {
    if (currentShipName !== "Retribution" || !player) return 0; const L = T.flag.wing, a = player.rotation || 0, cx = player.x + player.w / 2, cy = player.y + player.h / 2; let n = 0;
    L.forEach((t, i) => { const nm = "WINGMAN " + (i + 1); if (allies.some(q => !q.dead && q._name === nm)) return; const s = i ? 1 : -1, q = WING.spawn(t, cx - Math.cos(a) * 90 - Math.sin(a) * 70 * s, cy - Math.sin(a) * 90 + Math.cos(a) * 70 * s, { name: nm, rot: a }); if (q) { q._warp = 16; n++; } });
    return n;
  }
  function reset() { S.slip = 0; S.wasDash = false; S.grazes = 0; S.grazeF = 0; S.rams = 0; S.hit.clear(); S.repaired = 0; S.rageK = 0; }
  // folded into every gun's damage (guns.js ws) and into its fire rate
  function dmg() { return is("Comet") && S.slip > 0 ? 1 + T.slip.dmg : is("Vengeance") ? 1 + T.rage.dmg * S.rageK : 1; }
  function rof() { return is("Comet") && S.slip > 0 ? 1 + T.slip.rof : 1; }
  function heal() { return is("Vengeance") ? 1 + T.rage.heal * S.rageK : 1; }      // lifesteal multiplier (game.js)
  function onKill() { if (is("Vengeance") && player && !player.dead) GN.healHull(T.rage.kill * (0.5 + S.rageK), "rage kill"); }
  function tick() {
    if (!player || player.dead) return; const cx = player.x + player.w / 2, cy = player.y + player.h / 2, dashing = ST.S.dashT > 0;
    if (is("Comet")) {
      if (S.wasDash && !dashing) { S.slip = T.slip.frames; FX.ring("ring", cx, cy, 10, 34, 10, "#9fe8ff", 0.7, 2); } else if (S.slip > 0) S.slip--;
      if (S.grazeF > 0) S.grazeF -= 0.1;
      const sp = Math.hypot(player.vx, player.vy); if (sp > player.maxSpeed * 0.4) for (const b of enemyBullets) {
        if (b.dead || b._gz) continue; const d = Math.hypot(b.x + (b.w || 0) / 2 - cx, b.y + (b.h || 0) / 2 - cy); if (d > T.slip.graze + (b.w || 4) * 0.5) continue;
        b._gz = 1; if (S.grazeF >= T.slip.grazeCap) continue; S.grazeF++; S.grazes++; ST.addMomentum(T.slip.grazeMom); if (typeof STY !== "undefined") STY.feed("graze", 8); FX.burst(cx, cy, 3, 3, 9, 1.4, "#9fe8ff");
      }
    }
    if (is("Vengeance")) { const f = player.hp / Math.max(1, player.maxHp); S.rageK = f < T.rage.from ? Math.min(1, (T.rage.from - f) / (T.rage.from - 0.1)) : 0; }
    if (is("Retribution")) {
      if (dashing) { if (!S.wasDash) S.hit.clear();
        for (const e of enemies) {
          if (e.dead || e.isAlly || S.hit.has(e)) continue; const ex = e.x + e.w / 2, ey = e.y + e.h / 2;
          if (e.mod ? !SH.probe(e, cx, cy, player.w * 0.5 + T.ram.pad) : Math.hypot(ex - cx, ey - cy) > (Math.min(e.w, e.h) + player.w) * 0.45 + T.ram.pad) continue;
          S.hit.add(e); S.rams++; const k = GN.K, w = k.ws(), a = Math.atan2(ey - cy, ex - cx), s = GN.S.src; GN.S.src = null;
          k.strike(e, e.mod ? cx : (cx + ex) / 2, e.mod ? cy : (cy + ey) / 2, a, w.damage * T.ram.dmg * RIG.ram(), w.penetration * T.ram.pen, "ballistic", 8, "#ff8a4a", { _gn: "ray", _ram: true, armorStrip: 2 }); GN.S.src = s;
          if (!e.dead && e.w < 200) { e.vx = Math.cos(a) * T.ram.knock; e.vy = Math.sin(a) * T.ram.knock; e.stunTimer = Math.max(e.stunTimer || 0, T.ram.stun); GN.S.flung.push({ ref: e, kind: "enemy", t: T.ram.stun }); }
          FX.label(ex, e.y - 12, "RAM", "#ff8a4a", 14, 36); FX.shake("heavyFire", 2.4); FX.hitStop(2); ST.buzz(40, "ram"); if (typeof STY !== "undefined") STY.feed("ram", 55); if (typeof SND !== "undefined") SND.play("grab", { pitch: 0.6, volume: 1.2 });
        } }
      if (typeof allies !== "undefined") for (const a of allies) {        // the hangar: allies near you are patched up
        if (a.dead || Math.hypot(a.x + a.w / 2 - cx, a.y + a.h / 2 - cy) > T.ram.aura) continue;
        if (a.hp < a.maxHp) { a.hp = Math.min(a.maxHp, a.hp + a.maxHp * T.ram.repair); S.repaired++; a._fix = 6; } if ((a.shields || 0) < a.maxShields) a.shields = Math.min(a.maxShields, (a.shields || 0) + a.maxShields * T.ram.shield);
      }
    }
    S.wasDash = dashing;
  }
  // HUD line under the hull bars: what the passive is doing right now
  function status() {
    if (is("Comet")) return S.slip > 0 ? { t: "SLIPSTREAM", k: S.slip / T.slip.frames, c: "#9fe8ff" } : null;
    if (is("Vengeance")) return S.rageK > 0 ? { t: "RAGE +" + Math.round(T.rage.dmg * S.rageK * 100) + "%", k: S.rageK, c: "#ff2a3a" } : null;
    if (is("Retribution")) { const n = RIG.lost().length; return n ? { t: n + (n > 1 ? " PARTS OFF" : " PART OFF"), k: 1 - n / 8, c: "#ffc65a" } : ST.S.charges > 0 ? { t: "RAM READY", k: 1, c: "#ff8a4a" } : null; }
    return null;
  }
  return { T, S, range, wide, escort, reset, tick, dmg, rof, heal, onKill, status };
})();
