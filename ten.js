// ten.js - big arms (V1.44.0). Module TEN. The Root (act3.js) and the last mission of these five (sun.js) use them.
//
//   DEEP   they wait below you: dark and soft. Nothing can touch them and they cannot touch you
//   SLAM   a lane, then it comes up and lies there for a while with its eye on you
//   SWEEP  a slice of the sky, then it goes round
//   EYE    every arm has one. Shoot it out and the arm is nailed to where it lies. Missiles and a charged shot are the fastest way
// Parry one and it lies down at once. add(o) makes an arm, step(o) moves them all, draw(c) paints them (in 3D with sol.js, flat without).
const TEN = (function () {
  "use strict";
  const T = { n: 18, eye: 10, aim: 62, fall: 8, lie: 150, turn: 80, back: 40, share: 0.13 }, S = { L: [], pinned: 0, slams: 0, parried: 0, gl: 0 };
  const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), snd = (n, x, o) => SND.play(n, Object.assign({ x }, o)), ease = (k) => k * k * (3 - 2 * k);
  FOE.EXTRA.Knot = { hp: 1500, shields: 0, armor: 60, speed: 0.1, score: 300, fireRate: 60, weaponType: "laser_repeater", weaponSize: 3, armorType: "medium", size: 5, image: "Knot.png", color: "#9aff4a" };
  Object.assign(ST.T.size, { Knot: 130 });

  function clear() { for (const t of S.L) drop(t); S.L = []; }
  // x, y the root of it. a where it points at rest. L how long, w how thick. hp of its eye. size of its eye
  function add(o) { const t = Object.assign({ x: 0, y: 0, a: 0, L: 700, w: 60, hp: 1500, st: "deep", t: Math.random() * 60 | 0, z: -0.9, k: 0.05, amp: 1, seed: Math.random() * 50, e: null, P: [], clk: Math.random() * 500, hurt: 0, hot: 0, fog: 1, k0: 0.6 }, o); t.max = t.hp; t.c = t.a; S.L.push(t); shape(t); return t; }
  const deep = () => S.L.filter(t => t.st === "deep" && t.t > 30), busy = () => S.L.filter(t => /slam|sweep/.test(t.st) || t.st === "aim").length, pinned = () => S.L.filter(t => t.st === "pin").length;
  function shape(t) {
    const n = T.n, e = t.k * t.L / (n - 1); let a = t.c, x = t.x, y = t.y; for (let i = 0; i < n; i++) { const f = i / (n - 1), q = t.P[i] || (t.P[i] = [0, 0, 0, 0]); q[0] = x; q[1] = y; q[2] = t.w * (1 - 0.86 * Math.pow(f, 0.85)); q[3] = t.z * (0.5 + 0.5 * f); a += (Math.sin(t.clk * 0.03 + t.seed + i * 0.5) * 0.15 + Math.sin(t.clk * 0.017 + t.seed * 2 + i * 0.23) * 0.10) * t.amp * (0.5 + f); x += Math.cos(a) * e; y += Math.sin(a) * e; }
  }
  // the eye exists only while the arm is up where you are
  function eye(t, on) { if (on && !t.e) { const e = ST.spawnAt("Knot", t.x, t.y); if (!e) return; const s = t.eyeW || Math.max(76, t.w * 1.5); e.w = s; e.h = s * 0.75; e.hp = t.hp; e.maxHp = t.max; e._ten = t; e._noFlame = true; e._opt = true; t.e = e; t.k1 = 0; } else if (!on && t.e) { t.hp = Math.max(1, t.e.hp); drop(t); } }
  const drop = (t) => { if (t.e) { t.e.dead = true; const e = t.e; enemies = enemies.filter(q => q !== e); t.e = null; } };
  function think(e) { if (e.type !== "Knot") return false; const t = e._ten; if (!t || t.e !== e) { e.dead = true; return true; } const q = t.P[T.eye], r = t.P[T.eye + 1]; e.x = q[0] - e.w / 2; e.y = q[1] - e.h / 2; e.vx = e.vy = 0; e.stunTimer = 0; e.rotation = Math.atan2(r[1] - q[1], r[0] - q[0]); return true; }
  function died(e) { const t = e._ten; if (!t) return; t.e = null; nail(t); }
  function nail(t, why) { if (t.st === "pin") return; if (t.e) drop(t); t.st = "pin"; t.t = 0; t.hp = 0; S.pinned++; const q = t.P[T.eye]; for (let i = 3; i < T.n; i += 3) FX.burst(t.P[i][0], t.P[i][1], 12, 5, 34, 3, i % 2 ? "#9aff4a" : "#ffe9a0"); FX.ring("ring", q[0], q[1], 14, t.w * 4, 20, "#ffe14a", 1, 6); FX.label(q[0], q[1] - t.w, why || "NAILED DOWN", "#ffe14a", 18, 80); addShake(5); FX.hitStop(3); snd("clang", q[0], { pitch: 0.7 }); snd("rip", q[0]); STY.feed("part", 110); if (t.done) t.done(t); }
  function slam(t, a) { t.st = "aim"; t.next = "slam"; t.t = 0; t.a1 = a; snd("warn", px(), { volume: 0.5, pitch: 0.7 }); }
  function sweep(t, a0, a1) { t.st = "aim"; t.next = "sweep"; t.t = 0; t.a0 = a0; t.a1 = a1; snd("warn", px(), { volume: 0.5, pitch: 0.6 }); }
  function away(t, gone) { if (t.st === "gone") return; drop(t); t.st = gone ? "gone" : "back"; t.t = 0; }
  // o: { bite: share of damage, fast: 1 }
  function step(o) {
    o = o || {}; const fast = o.fast || 1; for (const t of S.L) {
      t.t += t.st === "aim" ? fast : 1; t.clk += t.st === "pin" ? 0.35 : 1; if (t.hurt > 0) t.hurt -= 0.05; const to = (k, v, s) => { t[k] += (v - t[k]) * s; };
      if (t.st === "deep") { to("z", -0.9, 0.05); to("k", t.k0, 0.04); to("amp", 1, 0.05); t.c += wrap(t.a - t.c) * 0.03; t.hot = 0; }
      else if (t.st === "aim") {
        const k = t.t / T.aim, a = t.next === "slam" ? t.a1 : t.a0; if (t.next === "slam" && k < 0.55) t.a1 += clamp(wrap(Math.atan2(py() + player.vy * 18 - t.y, px() + player.vx * 18 - t.x) - t.a1), -0.02, 0.02); t.c += wrap(a - t.c) * 0.09; to("z", -0.5 + 0.2 * k, 0.08); to("k", 0.42, 0.06); to("amp", 1.6, 0.05); t.hot = k; if (t.t >= T.aim) { t.st = t.next; t.t = 0; t.hit = 0; t.c = a; snd("claw", t.x, { pitch: 0.6 }); }
      } else if (t.st === "slam") {
        const k = Math.min(1, t.t / T.fall); t.k = 0.42 + (1 - 0.42) * k; t.z = -0.3 * (1 - k); t.amp = 1.6 * (1 - k) + 0.12 + 0.26 * clamp((t.t - 20) / 50, 0, 1); t.c = t.a1; t.hot = 0; if (t.t === T.fall) { S.slams++; addShake(7); snd("slam", t.P[9][0]); for (let i = 2; i < T.n; i += 2) { FX.burst(t.P[i][0], t.P[i][1], 7, 5, 26, 3, "#b8c8b0"); } FX.ring("ring", t.P[T.n - 1][0], t.P[T.n - 1][1], 10, t.w * 3.4, 18, "#eafff4", 0.8, 4); } if (t.t >= 4 && t.t <= T.fall + 5) touch(t, o); if (t.t === T.fall + 4) eye(t, true); if (t.t > T.fall + (t.lie || T.lie)) away(t);
      } else if (t.st === "sweep") {
        const k = clamp(t.t / T.turn, 0, 1); if (t.t < 10) { t.k += (1 - t.k) * 0.35; t.z *= 0.6; } else { t.k = 1; t.z = 0; } t.amp += (0.16 - t.amp) * 0.2; t.c = t.a0 + (t.a1 - t.a0) * ease(k); t.hot = 0; if (t.t === 8) { eye(t, true); addShake(3); } if (t.t > 8 && k < 1) { touch(t, o); if (t.t % 9 === 0) addShake(1); } if (t.t > T.turn + 70) away(t);
      } else if (t.st === "down") { t.k += (1 - t.k) * 0.3; t.z *= 0.7; t.amp += (0.3 - t.amp) * 0.2; if (!t.e) eye(t, true); if (t.t > T.lie * 1.3) away(t); }      // parried
      else if (t.st === "back") { to("z", -0.9, 0.08); to("k", t.k0, 0.06); to("amp", 1, 0.05); if (t.t > T.back) { t.st = "deep"; t.t = 0; } }
      else if (t.st === "pin") { to("z", -0.12, 0.1); to("amp", 0.12 + 0.1 * Math.sin(t.clk * 0.4), 0.2); }
      else if (t.st === "gone") { t.k *= 0.94; to("z", -1.2, 0.05); }
      shape(t); if (t.e && t.e.hp < t.e.maxHp && t.e._h0 !== t.e.hp) { if (t.e._h0 !== undefined) t.hurt = 1; t.e._h0 = t.e.hp; }
    }
    if (S.L.some(t => t.st === "gone" && t.t > 70)) S.L = S.L.filter(t => !(t.st === "gone" && t.t > 70));
  }
  // how far you are from it, minus how thick it is there
  function dist(t, x, y) { let b = 1e9; for (let i = 0; i < T.n - 1; i++) { const p = t.P[i], q = t.P[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], l = dx * dx + dy * dy || 1, k = clamp(((x - p[0]) * dx + (y - p[1]) * dy) / l, 0, 1), d = Math.hypot(p[0] + dx * k - x, p[1] + dy * k - y) - (p[2] + (q[2] - p[2]) * k); if (d < b) b = d; } return b; }
  function touch(t, o) {
    if (t.hit || player.dead) return; const d = dist(t, px(), py()); if (d > ST.hurtW() * 0.36) return; if (GN.S.parryT > 0) { t.hit = 1; S.parried++; GN.S.parryHit++; FOE.swat(null, "KNOCKED IT DOWN"); addShake(6); FX.hitStop(5); t.st = "down"; t.t = 0; t.hp = Math.max(1, (t.e ? t.e.hp : t.hp) - t.max * 0.3); if (t.e) t.e.hp = t.hp; t.hurt = 1; return; }
    if (player.dodgeIFrames > 0) { if (!t.gz) { t.gz = 1; STY.feed("graze", 30); } return; } t.hit = 1; if (FOE.hurtPlayer((o && o.bite) || T.share, "ballistic", 20)) { const q = t.P[8], a = Math.atan2(py() - q[1], px() - q[0]); player.vx += Math.cos(a) * 17; player.vy += Math.sin(a) * 17; addShake(6); }
  }

  // ── Pictures ───────────────────────────────────────────────
  // before the arm: where it is going to be. In the world, under the ships
  function marks(c) { for (const t of S.L) if (t.st === "aim") { const k = t.t / T.aim; if (t.next === "slam") LOOK.lane(c, t.x, t.y, t.a1, t.L * 0.98, t.w * 2.1, k, "#ff5a3a"); else { c.save(); c.globalAlpha = 0.07 + 0.13 * k; c.fillStyle = "#ff5a3a"; c.beginPath(); c.moveTo(t.x, t.y); c.arc(t.x, t.y, t.L, t.a0, t.a1, t.a1 < t.a0); c.closePath(); c.fill(); c.restore(); LOOK.aim(c, t.x, t.y, t.a0, t.L, "#ff5a3a", k > 0.6, k, 16); const s = Math.sign(t.a1 - t.a0), a = t.a0 + (t.a1 - t.a0) * ((frameCount * 0.02) % 1); c.save(); c.globalAlpha = 0.5 * k; c.strokeStyle = "#ffb09a"; c.lineWidth = 3; c.beginPath(); c.arc(t.x, t.y, t.L * 0.7, a - s * 0.12, a, s < 0); c.stroke(); c.restore(); } } }
  // the list for sol.js, in pixels of the screen. depth: how many pixels one step of height is
  function list(cam, depth, only, map) { const z = map ? 1 : cam.zt, W = GAME_W / 2, H = GAME_H / 2; return S.L.filter(t => (!only || only(t)) && t.k > 0.03).map(t => ({ p: t.P.map(map || (q => [W + (q[0] - cam.x) * z, H + (q[1] - cam.y) * z, q[3] * depth, q[2] * z])), pin: t.st === "pin" ? 1 : 0, hot: t.st === "aim" ? t.hot : 0, hurt: Math.max(0, t.hurt), fade: t.st === "gone" ? Math.min(1, t.t / 60) : t.fadeIn ? Math.max(0, 1 - t.clk0 / 40) : 0, fog: clamp(-t.z * 0.95, 0, 0.92) * t.fog, seed: t.seed, len: t.L / t.w / 2.2 })); }
  function flat(c, only) { for (const t of S.L.filter(only || (() => 1)).sort((a, b) => a.z - b.z)) { if (t.k < 0.03) continue; const d = clamp(-t.z, 0, 1), m = (a, b) => Math.round(a + (b - a) * d), P = t.P; c.save(); c.globalAlpha = t.st === "gone" ? Math.max(0, 1 - t.t / 60) : 1; ELD.limb(c, P, t.w * 2, t.w * 0.28, { col: t.st === "pin" ? "#4c5a52" : `rgb(${m(79, 22)},${m(154, 30)},${m(138, 34)})`, edge: "#0a1614", dark: `rgba(10,30,32,${0.45 - d * 0.2})`, hi: `rgba(190,250,228,${0.75 * (1 - d)})` }); c.restore(); } }
  // over the arm, in the world: what holds it down, and the light in its eye
  function over(c) { for (const t of S.L) { if (t.st === "pin") { for (const i of [5, 9, 13]) { const q = t.P[i], r = Math.max(10, q[2] * 1.15), a = t.c + 1.1; c.save(); c.translate(q[0], q[1]); c.rotate(a); c.fillStyle = "#10141c"; c.fillRect(-r * 1.25, -r * 0.16, r * 2.5, r * 0.32); c.fillStyle = "#8fa0b8"; c.fillRect(-r * 1.2, -r * 0.13, r * 2.4, r * 0.12); c.fillStyle = "#ffd27a"; c.fillRect(r * 0.95, -r * 0.24, r * 0.34, r * 0.48); c.fillRect(-r * 1.29, -r * 0.24, r * 0.34, r * 0.48); c.restore(); } } else if (t.e) { const q = t.P[T.eye]; c.save(); c.globalCompositeOperation = "lighter"; LOOK.light(c, q[0], q[1], t.w * 2, "#ffb04a", 0.25 + 0.15 * Math.sin(t.clk * 0.2)); c.restore(); } } }
  const bar = (c, x, y, w, t) => { };

  return { T, S, clear, add, deep, busy, pinned, slam, sweep, away, nail, step, think, died, dist, marks, list, flat, over };
})();
