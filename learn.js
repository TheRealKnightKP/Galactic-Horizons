// learn.js - they watch how you fight (V1.21.0). Module LRN. Story Mode only.
//
// Every level has a fixed strength (none in the first, more in each one after it). WHAT they learn is up to you: the gun or trick you lean on most.
// What you do is remembered from level to level, so the act gets to know you. You are told what they know, and it changes when you do.
//   Burst, missiles, blades   they step out of the way (or drop flares)      Precision, Beacon, Utility   they jink when you hold your aim on them
//   the hook                  they saw through the rope: let go, or throw them, before it snaps
// It never stops what a thing is made of from working, and never touches the big ones: those have their own tricks.
const LRN = (function () {
  "use strict";
  const T = { from: 4, per: 0.11, max: 0.66, min: 0.34, need: 1.6, look: 240, stare: 22, cd: 110, cut: 48, keep: 0.5 };
  const WORD = { g0: "PRECISION", g1: "BURST", g2: "MISSILES", g3: "UTILITY", g4: "THE BEACON", g5: "THE BLADES", hook: "THE HOOK" };
  const S = { use: {}, know: null, t: 0, force: null, dodges: 0, cuts: 0, flares: 0, said: "", stare: 0 }, R = [];
  const mx = (e) => e.x + e.w / 2, my = (e) => e.y + e.h / 2;
  // how strong it is here: fixed for the level
  function power() { if (S.force !== null) return S.force; const c = LV.on() && LV.cur(); if (!c || !c.order && c.learn === undefined) return 0; return c.learn !== undefined ? c.learn : Math.min(T.max, T.per * Math.max(0, c.order - T.from)); }
  const share = (k) => { let n = 0; for (const q in S.use) n += S.use[q]; return n > 0 ? (S.use[k] || 0) / n : 0; };
  // the chance that one of them is ready for it: the level's strength, bent by how much you lean on it
  const odds = () => (S.know ? Math.min(0.8, power() * (0.6 + share(S.know))) : 0);
  function reset() { S.use = {}; S.know = null; S.t = 0; S.dodges = S.cuts = S.flares = 0; S.said = ""; S.stare = 0; R.length = 0; try { const k = S.force === null && LV.loadSave().know; if (k && power() > 0) for (const q in k) S.use[q] = k[q]; } catch (e) {} }
  function used(k, n) { S.use[k] = (S.use[k] || 0) + n; }
  function keep() { try { const s = LV.loadSave(), o = {}; for (const q in S.use) o[q] = +(S.use[q] * T.keep).toFixed(3); s.know = o; LV.writeSave(); } catch (e) {} }      // at the end of a level
  function decide() { let n = 0, b = null; for (const q in S.use) { n += S.use[q]; if (!b || S.use[q] > S.use[b]) b = q; } const k = n >= T.need && share(b) >= T.min && power() > 0 ? b : null; if (k === S.know) return; S.know = k; if (k && k !== S.said) { S.said = k; const c = GN.K.pc(); FX.label(c.x, c.y - player.h - 34, "THEY HAVE LEARNED " + WORD[k], "#ff9a5a", 14, 130); SND.play("warn"); } }
  function hop(e, a, word) { const s = Math.random() < 0.5 ? 1 : -1; R.push({ e, x: -Math.sin(a) * s * 8, y: Math.cos(a) * s * 8, t: 10 }); S.dodges++; FX.burst(mx(e), my(e), 5, 3, 12, 1.8, "#ffd2a0"); FX.label(mx(e), e.y - 8, word || "DODGED", "#c9d4e0", 10, 30); SND.play("foe", { x: mx(e), pitch: 1.5, volume: 0.4 }); }
  const can = (e) => !e.dead && !e.isAlly && !e._guard && e._fb && e.w < 200 && e.type !== "Turret" && !(e.stunTimer > 0) && !e._hunt && !(RX.charging(e));
  function tick() {
    if (!player || player.dead) return; for (let i = R.length - 1; i >= 0; i--) { const r = R[i]; if (r.e.dead || --r.t < 0) { R.splice(i, 1); continue; } const x = r.e.x + r.x, y = r.e.y + r.y; if (TER.clear(mx(r.e), my(r.e), x + r.e.w / 2, y + r.e.h / 2)) { r.e.x = x; r.e.y = y; } }
    if (++S.t % T.look === 0 || S.t === 150) decide(); const k = S.know, p = odds(); if (!(p > 0)) return;
    const ready = (e) => { if ((e._lrT || 0) > frameCount) return false; e._lrT = frameCount + T.cd; return Math.random() < p; };
    if (k === "g1" || k === "g2" || k === "g5") {
      const L = k === "g5" ? SAW.list.filter(w => !w.dead && w.st === "out") : playerBullets.filter(b => !b.dead && !b._ball && (k === "g2" ? b._gn === "missile" && !b._hooked : b._gc && b._gm === 1)); if (!L.length) return;
      for (const e of enemies) { if (!can(e)) continue; for (const b of L) { const dx = mx(e) - mx(b), dy = my(e) - my(b), d = Math.hypot(dx, dy); if (d > 190 || dx * b.vx + dy * b.vy < 0) continue; if (!ready(e)) break; if (k === "g2") { b.dead = true; S.flares++; for (let i = 0; i < 6; i++) FX.burst(mx(b), my(b), 2, 4, 26, 2.6, i % 2 ? "#ffe08a" : "#ff8a3a"); FX.label(mx(e), e.y - 8, "FLARES", "#ffe08a", 10, 30); } else hop(e, Math.atan2(b.vy, b.vx)); break; } }
    } else if (k !== "hook") {
      const c = GN.K.pc(), a = GN.K.aimAngle(); let q = null, bd = 1e9; for (const e of enemies) { if (!can(e)) continue; const dx = mx(e) - c.x, dy = my(e) - c.y, d = dx * Math.cos(a) + dy * Math.sin(a), o = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)); if (d > 0 && d < 900 && o < e.w * 0.5 && d < bd) { bd = d; q = e; } }
      S.stare = q && q === S.q ? S.stare + 1 : 0; S.q = q; if (q && S.stare > T.stare && ready(q)) { S.stare = 0; hop(q, a); }
    }
  }
  // the hook has hold of e (guns.js, every step it holds a ship). true = the rope is gone
  function rope(h, e) {
    if (h._lr === undefined) { used("hook", 0.35); h._lr = S.know === "hook" && e.w < 200 && Math.random() < odds() ? T.cut : 0; if (h._lr) FX.label(mx(e), e.y - 24, "CUTTING THE ROPE", "#ff9a5a", 12, T.cut); }
    if (h._lr > 0) { const c = GN.K.pc(); FX.burst(mx(e) + (c.x - mx(e)) * 0.12, my(e) + (c.y - my(e)) * 0.12, 2, 3, 9, 1.6, "#ffe08a"); if (--h._lr === 0) { S.cuts++; FX.label(mx(e), e.y - 24, "ROPE CUT", "#ff5a4a", 13, 44); SND.play("clang", { x: mx(e), pitch: 1.4 }); return true; } } return false;
  }
  return { T, S, WORD, power, share, odds, reset, used, keep, decide, tick, rope };
})();
