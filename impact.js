// impact.js - what a hit does (V1.36.0). Module IMP. Story Mode only.
//
// Before this a Raptor could die, a charged shot could land and you could be hit without a single frame of the game noticing, and nothing you shot ever moved.
// Now everything that connects has WEIGHT, and the weight decides all of it at once:
//   FREEZE     the picture stops for a moment, longer the harder it was. What was hit turns white and shivers in it. No game time passes, so it costs nothing on the clock
//   FLINCH     the ship that was hit is thrown back on a spring, turned by where you hit it, and squashed. Small ones are really pushed
//   DEBRIS     sparks and pieces of plate leave the way the shot was going, blue ones if it was the shield
//   THUMP      a sound under the old hit sound, deeper the heavier it was
//   CAMERA     pushed the way of the shot, and a short punch in
// The same for your own gun (it kicks your ship back), a parry, a dash, the hook, and for you when you are the one who is hit.
// There is a budget, or a crowd would turn the game into a slideshow: small hits stop asking for freezes when there were many just now. Kills, parries and being hit still get theirs.
// All numbers are in T. Settings: Impact, 0 to 100%. At 0 there are no freezes and nothing jumps.
const IMP = (function () {
  "use strict";
  const T = {
    light: 0.3, heavy: 1.5,                                      // the weight of a hit: 1 is about one shot of the Precision gun
    fz: { hit: 0, heavy: 4, max: 7, killS: 4, killM: 7, killL: 13, boss: 20, parry: 7, perfect: 12, hurt: 4, hurtMax: 10, shield: 4, part: 5, blast: 0, hook: 3, dash: 0 },
    gap: 26,                                                     // a short one never comes closer than this to the last: two frames here and there do not read as a hit, they read as a stutter (V1.37)
    budget: 26, refill: 0.16, save: 12,                          // frames of freeze: how many there can be, what comes back per frame, what small hits may not touch
    push: 2.6, pushMax: 6, spring: 0.20, damp: 0.72, zoomK: 0.24, zoomD: 0.70,
  };
  const S = { bud: T.budget, z: 0, vz: 0, fz: 0, list: [], body: [], edge: null, shot: 0, n: {}, dash: 0, big: 0, thud: 0 }, TAU = 6.2832;
  const on = () => window.gameMode === "story" && state === "playing", k = () => { if (window.GH_NOFREEZE) return 0; const v = gameSettings.impact; return typeof v === "number" && isFinite(v) ? v : 1; }, soft = () => gameSettings.reduceFlash === true, low = () => gameSettings.quality === "low";
  const mx = (o) => o.x + o.w / 2, my = (o) => o.y + o.h / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), seen = (x, y) => LOOK.edgeOn(x, y, 120), of = (e) => e._imp || (e._imp = { x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, s: 0, vs: 0, a: 0 });
  const count = (n) => { S.n[n] = (S.n[n] || 0) + 1; }, base = () => Math.max(1, (GN.K.ws() || {}).damage || 1) * 2;

  // ── The freeze ─────────────────────────────────────────────  must: it always happens. Otherwise the budget has a say
  function freeze(n, must) {
    n = Math.round(n * k()); if (n <= 0 || !on() || EV.bars()) return 0; if (!must && S.bud - n < T.save) return 0; const had = FX.stats().hold; if (had >= n) return 0; if ((!must || n < 5) && !had && frameCount - (S.last === undefined ? -99 : S.last) < T.gap) return 0; S.last = frameCount; if (must) n = Math.max(had + 1, Math.min(n, Math.max(Math.ceil(n * 0.4), Math.round(S.bud)))); S.bud = Math.max(0, S.bud - (n - had)); S.fz += n - had; FX.setHold(n); return n;
  }
  function punch(v) { S.vz += v * k() * (typeof gameSettings.shake === "number" ? Math.min(1, gameSettings.shake * 1.4) : 1); }
  function thud(v, pitch) { if (frameCount === S.thud && S.thudV >= v) return; S.thud = frameCount; S.thudV = v; SND.play(v > 1.6 ? "slam" : v > 0.7 ? "thump" : "tick", { volume: clamp(0.35 + v * 0.3, 0.3, 1), pitch: (pitch || 1) * (0.94 + Math.random() * 0.12) }); }

  // ── Something is thrown back ───────────────────────────────  a: the way the force goes. p: how much. off: how far off the middle it was hit, -1 to 1
  function shove(e, a, p, off) {
    const m = of(e), big = Math.sqrt(Math.max(30, e.w) / 60), j = Math.min(17, 2.4 + 6.4 * p) / big * k(); m.vx = clamp(m.vx + Math.cos(a) * j, -18, 18); m.vy = clamp(m.vy + Math.sin(a) * j, -18, 18); m.vr = clamp(m.vr + (off || 0) * 0.055 * Math.min(2.2, 0.3 + p) / big * k(), -0.13, 0.13); m.vs = Math.min(0.12, m.vs + 0.05 * Math.min(1.6, p) / big * k()); m.a = a;
  }
  function spark(x, y, a, p, shield, col) {
    if (!seen(x, y)) return; const lo = low(), n = Math.round(clamp(2 + p * 4, 2, 13) * (lo ? 0.4 : 1)); if (S.list.length > (lo ? 40 : 130)) S.list.splice(0, S.list.length - (lo ? 40 : 130));
    S.list.push({ k: "star", x, y, a, r: clamp(9 + p * 11, 9, 46), t: p > T.heavy ? 8 : 5, T: p > T.heavy ? 8 : 5, c: shield ? "#8fdcff" : "#ffe2a8" });
    for (let i = 0; i < n; i++) { const back = i % 3 === 0, q = a + (back ? Math.PI : 0) + (Math.random() - 0.5) * (back ? 1.5 : 0.8), v = (back ? 3 : 5) * (0.5 + Math.random()) * (1 + Math.min(1.2, p * 0.4)), t = 9 + Math.random() * 12; S.list.push({ k: "line", x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, t, T: t, w: 1 + Math.random() * 1.2 + Math.min(1, p * 0.3), c: shield ? "#9fe4ff" : i % 2 ? "#ffd27a" : "#ffffff" }); }
    if (!shield && p >= T.light) for (let i = 0, N = Math.round(Math.min(6, 1 + p * 1.6) * (lo ? 0.4 : 1)); i < N; i++) { const q = a + (Math.random() - 0.5) * 1.3, v = 1.6 + Math.random() * 3.4, t = 24 + Math.random() * 22; S.list.push({ k: "chip", x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.7, s: 1.6 + Math.random() * 2.4 + Math.min(2, p * 0.5), t, T: t, c: i % 3 ? "#4a4038" : col || "#c46a2c" }); }
  }

  // ── Your shot landed ───────────────────────────────────────  (story.js onLanded)
  function landed(e, lost, b, h0, s0) {
    if (!on()) return; const p = lost / base(), sh = s0 > 0, down = sh && (e.shields || 0) <= 0, x = b && b.x !== undefined ? b.x + (b.w || 0) / 2 : mx(e), y = b && b.y !== undefined ? b.y + (b.h || 0) / 2 : my(e), a = b && (b.vx || b.vy) ? Math.atan2(b.vy, b.vx) : Math.atan2(my(e) - my(player), mx(e) - mx(player));
    const off = clamp(((x - mx(e)) * -Math.sin(a) + (y - my(e)) * Math.cos(a)) / (Math.min(e.w, e.h) * 0.4), -1, 1), P = Math.min(4, p) * (sh && !down ? 0.6 : 1); count(p >= T.heavy ? "heavy" : p >= T.light ? "hit" : "light");
    if (p < 0.02 && e._impF > frameCount - 8) return; e._impF = frameCount; shove(e, a, P, -off); spark(x, y, a, P, sh && !down, e.color);
    if (e.w < 135 && !e._boss && !e._free && e.speed > 0.2) { const v = Math.min(T.pushMax, T.push * P) * 60 / Math.max(50, e.w) * k(); if (Math.hypot(e.vx, e.vy) < 9) { e.vx += Math.cos(a) * v; e.vy += Math.sin(a) * v; } }
    if (e.hp <= 0) return;                                       // the kill does the rest
    if (down) { freeze(T.fz.shield, p >= T.light); thud(1.2, 1.3); punch(0.008); return; }
    if (p >= T.heavy) { freeze(Math.min(T.fz.max, T.fz.heavy + (p - T.heavy) * 0.8), true); thud(1 + p * 0.25); punch(0.010 + Math.min(0.016, p * 0.003)); FX.kick(a + Math.PI, 3 + Math.min(4, p)); } else if (p >= T.light) { freeze(T.fz.hit); thud(0.5 + p * 0.3); FX.kick(a + Math.PI, 1.2 + p); } else if (frameCount % 3 === 0) thud(0.1, 1 + Math.random() * 0.3);
  }
  // ── It is gone ─────────────────────────────────────────────  (story.js onKill) The freeze shows it white, then it blows up
  function killed(e, mine) {
    if (!on()) return; const x = mx(e), y = my(e), boss = !!e._boss || !!e.isBoss, w = e.w, L = boss ? 3 : w >= 230 ? 2 : w >= 90 ? 1 : 0, m = of(e), near = seen(x, y); if (!near && !boss) return; count("kill");
    if (e.img && e.img.complete && e.img.naturalWidth && w < 700) S.body.push({ e, x: x + m.x, y: y + m.y, a: (e.rotation || 0) + (e.spriteAngleOffset || 0) + m.r, w, h: e.h, t: 3 });
    if (mine) { const n = [T.fz.killS, T.fz.killM, T.fz.killL, T.fz.boss][L]; freeze(n, true); punch([0.014, 0.024, 0.045, 0.07][L]); thud([1.1, 1.7, 2.4, 3][L], [1.15, 0.95, 0.8, 0.65][L]); if (L === 2) FX.slowmo(0.4, 520); if (m.a !== undefined) FX.kick(m.a + Math.PI, [3, 5, 8, 10][L]); ST.buzz([22, 40, 80, 160][L], "kill"); } else thud(0.9);
    const N = Math.round([7, 11, 20, 30][L] * (low() ? 0.4 : 1)); for (let i = 0; i < N; i++) { const q = mine && i % 3 ? m.a + (Math.random() - 0.5) * 1.8 : Math.random() * TAU, v = 2 + Math.random() * (4 + L * 1.6), t = 34 + Math.random() * 34; S.list.push({ k: "chip", x: x + (Math.random() - 0.5) * w * 0.4, y: y + (Math.random() - 0.5) * w * 0.3, vx: Math.cos(q) * v + (e.vx || 0) * 0.5, vy: Math.sin(q) * v + (e.vy || 0) * 0.5, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.6, s: 2.5 + Math.random() * (3 + L * 2), t, T: t, c: i % 3 ? "#4a4038" : e.color || "#c46a2c", hot: 1 }); }
  }
  // ── You were hit ───────────────────────────────────────────
  function hurt(lost, b) {
    if (!on()) return; const pool = Math.max(1, player.maxHp + (player.maxShields || 0)), f = lost / pool; let a = b && (b.vx || b.vy) ? Math.atan2(b.vy, b.vx) : null; if (a === null) { let n = null, d = 1e9; for (const e of enemies) if (!e.dead) { const q = Math.hypot(mx(e) - mx(player), my(e) - my(player)); if (q < d) { d = q; n = e; } } a = n ? Math.atan2(my(player) - my(n), mx(player) - mx(n)) : 0; }
    count("hurt"); if (f < 0.012) { shove(player, a, 0.3, 0); return; } shove(player, a, 1 + Math.min(3, f * 14), Math.random() - 0.5); freeze(T.fz.hurt + Math.min(T.fz.hurtMax - T.fz.hurt, f * 34), true); punch(-0.012 - Math.min(0.03, f * 0.12)); FX.kick(a + Math.PI, 4 + Math.min(6, f * 30)); addShake(2 + Math.min(7, f * 30)); thud(1.2 + Math.min(1.6, f * 8), 0.8); spark(mx(player), my(player), a, 1.5 + f * 8, player.shields > 0, "#7f8fb0"); S.edge = { a: a + Math.PI, t: 26, k: clamp(0.35 + f * 4, 0.35, 1) };
  }
  // ── What you do ────────────────────────────────────────────
  function shot(a, w) { if (!on() || !player) return; const p = w >= 9 ? 2.6 : w >= 7 ? 1.9 : w >= 4 ? 1.05 : 0.28; count("shot"); shove(player, a + Math.PI, p, 0); of(player).vs *= 0.5; if (w >= 4) S.list.push({ k: "muz", a, r: 10 + w * 2.6, t: w >= 9 ? 6 : 4, T: w >= 9 ? 6 : 4 }); if (w >= 9) { thud(1.5, 0.9); punch(-0.008); } else if (w >= 4) thud(0.45, 0.85); }
  function parry(perfect) { if (!on()) return; count("parry"); freeze(perfect ? T.fz.perfect : T.fz.parry, true); punch(perfect ? 0.05 : 0.028); thud(perfect ? 2.2 : 1.5, 1.2); if (perfect) FX.slowmo(0.45, 460); const a = GN.K.aimAngle(); spark(mx(player) + Math.cos(a) * player.w * 0.6, my(player) + Math.sin(a) * player.w * 0.6, a, perfect ? 3.4 : 2, true); shove(player, a + Math.PI, perfect ? 2.4 : 1.5, 0); }
  function dash(a) { if (!on()) return; count("dash"); S.dash = 9; S.dashA = a; punch(-0.012); FX.kick(a, 4); for (let i = 0; i < (low() ? 3 : 8); i++) { const o = (i - 3.5) * player.h * 0.16, t = 10 + Math.random() * 8; S.list.push({ k: "line", x: mx(player) - Math.sin(a) * o, y: my(player) + Math.cos(a) * o, vx: -Math.cos(a) * (3 + Math.random() * 5), vy: -Math.sin(a) * (3 + Math.random() * 5), t, T: t, w: 1.6, c: "#cfefff" }); } }
  function grab(r) { if (!on() || !r) return; count("grab"); const a = Math.atan2(my(player) - my(r), mx(player) - mx(r)); shove(r, a, 1.4, 0.4); shove(player, a + Math.PI, 0.9, 0); freeze(T.fz.hook, true); thud(1.1, 0.9); punch(0.012); }
  function blast(x, y, R) { if (!on() || !seen(x, y)) return; count("blast"); if (R > 110) freeze(4); punch(0.008 + Math.min(0.02, R / 9000)); thud(1 + Math.min(1.2, R / 160), 0.85); const a = Math.atan2(my(player) - y, mx(player) - x), d = Math.hypot(mx(player) - x, my(player) - y); if (d < R * 2.4) shove(player, a, 1.6 * (1 - d / (R * 2.4)), 0); }
  function part(e, x, y) { if (!on()) return; count("part"); freeze(T.fz.part, true); thud(1.9, 0.9); punch(0.02); shove(e, Math.atan2(my(e) - y, mx(e) - x), 2.2, 0.8); }

  // ── Every frame ────────────────────────────────────────────  (story.js) Not in a freeze: everything waits then
  function spring(m) { m.vx = (m.vx - m.x * T.spring) * T.damp; m.vy = (m.vy - m.y * T.spring) * T.damp; m.vr = (m.vr - m.r * T.spring) * T.damp; m.vs = (m.vs - m.s * 0.3) * 0.66; m.x += m.vx; m.y += m.vy; m.r += m.vr; m.s += m.vs; if (Math.abs(m.x) + Math.abs(m.y) + Math.abs(m.vx) + Math.abs(m.vy) < 0.05 && Math.abs(m.r) + Math.abs(m.vr) < 0.001 && Math.abs(m.s) < 0.002) { m.x = m.y = m.vx = m.vy = m.r = m.vr = m.s = m.vs = 0; } }
  function tick() {
    S.bud = Math.min(T.budget, S.bud + T.refill); S.vz = (S.vz - S.z * T.zoomK) * T.zoomD; S.z = clamp(S.z + S.vz, -0.05, 0.09); if (Math.abs(S.z) + Math.abs(S.vz) < 0.0004) S.z = S.vz = 0; if (S.dash > 0) S.dash--; if (S.edge && --S.edge.t <= 0) S.edge = null;
    if (player && player._imp) spring(player._imp); for (const e of enemies) if (e._imp) spring(e._imp); for (const e of allies) if (e._imp) spring(e._imp);
    for (let i = S.body.length - 1; i >= 0; i--) if (--S.body[i].t <= 0) S.body.splice(i, 1);
    for (let i = S.list.length - 1; i >= 0; i--) { const p = S.list[i]; if (--p.t <= 0) { S.list.splice(i, 1); continue; } if (p.vx !== undefined) { p.x += p.vx; p.y += p.vy; const f = p.k === "chip" ? 0.965 : 0.88; p.vx *= f; p.vy *= f; if (p.vr) p.r += p.vr; } }
  }
  function clear() { S.last = -99; S.list.length = S.body.length = 0; S.z = S.vz = S.dash = 0; S.edge = null; S.bud = T.budget; if (player) player._imp = null; }
  const zoom = () => (on() ? 1 + S.z : 1);

  // ── Pictures ───────────────────────────────────────────────
  // where a ship is drawn, not where it is (look.js, before it turns the ship). In a freeze it shivers
  function pose(c, o) {
    const m = o._imp, fz = FX.frozen(); if (m && (m.x || m.y || m.r || m.s || fz)) { const q = fz && o._impF === frameCount ? Math.min(3.2, 1 + o.w * 0.012) * k() : 0; c.translate(m.x + (q ? (Math.random() - 0.5) * 2 * q : 0), m.y + (q ? (Math.random() - 0.5) * 2 * q : 0)); if (m.r) c.rotate(m.r); if (m.s) { c.rotate(m.a); c.scale(1 - m.s, 1 + m.s * 0.7); c.rotate(-m.a); } }
    if (o === player && S.dash > 0) { const q = S.dash / 9 * 0.34 * k(); c.rotate(S.dashA); c.scale(1 + q, 1 - q * 0.5); c.rotate(-S.dashA); }
  }
  // how white it is: all of it on the frame of a hard hit, then gone fast
  function white(o) { const f = FX.frozen() && o._impF === frameCount; return soft() ? 0.08 * o._hitF : f ? 0.85 : 0.17 * o._hitF; }
  function draw(c) {                                             // over the ships (game.js)
    if (!S.list.length && !S.body.length) return; const fz = FX.frozen(); c.save(); c.lineCap = "round";
    for (const b of S.body) { const s = LOOK.sprite(b.e.img, b.w, b.h, ""), j = fz ? Math.min(5, 1.5 + b.w * 0.014) * k() : 0; c.save(); c.translate(b.x + (Math.random() - 0.5) * 2 * j, b.y + (Math.random() - 0.5) * 2 * j); c.rotate(b.a); c.scale(1.07, 1.07); c.globalAlpha = soft() ? 0.35 : fz ? 0.95 : 0.5; c.drawImage(LOOK.whiteOf(s), -s.dw / 2, -s.dh / 2, s.dw, s.dh); c.restore(); }
    for (const p of S.list) { const q = p.t / p.T; if (p.k === "muz") { const x = mx(player) + Math.cos(p.a) * player.w * 0.52, y = my(player) + Math.sin(p.a) * player.w * 0.52; star(c, x, y, p.a, p.r, q, "#ffe9b8", 1.5); continue; } if (!LOOK.edgeOn(p.x, p.y, 40)) continue;
      if (p.k === "star") star(c, p.x, p.y, p.a, p.r, q, p.c, 1); else if (p.k === "line") { c.globalCompositeOperation = "lighter"; c.globalAlpha = Math.min(1, q * 1.6); c.strokeStyle = p.c; c.lineWidth = p.w; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 2.4, p.y - p.vy * 2.4); c.stroke(); }
      else { c.globalCompositeOperation = "source-over"; c.globalAlpha = Math.min(1, q * 2); c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.hot && q > 0.7 ? "#ffb45a" : p.c; c.beginPath(); c.moveTo(p.s, 0); c.lineTo(-p.s * 0.7, p.s * 0.6); c.lineTo(-p.s * 0.5, -p.s * 0.7); c.closePath(); c.fill(); c.restore(); } }
    c.restore();
  }
  function star(c, x, y, a, r, q, col, long) {                   // a hard bright cross, longest along the shot
    c.globalCompositeOperation = "lighter"; LOOK.light(c, x, y, r * 1.5 * (0.6 + 0.4 * q), col, q * (soft() ? 0.35 : 0.9)); c.globalAlpha = soft() ? q * 0.4 : Math.min(1, q * 1.5); c.fillStyle = "#ffffff"; c.save(); c.translate(x, y); c.rotate(a); const L = r * (0.7 + 0.6 * q) * long, w = r * 0.16 * q + 0.6; c.beginPath(); c.moveTo(L, 0); c.lineTo(w, w); c.lineTo(0, r * 0.62 * q); c.lineTo(-w, w); c.lineTo(-L * 0.55, 0); c.lineTo(-w, -w); c.lineTo(0, -r * 0.62 * q); c.lineTo(w, -w); c.closePath(); c.fill(); c.restore();
  }
  function edge(c) {                                             // red, on the side it came from (screen)
    const e = S.edge; if (!e || soft() || k() <= 0) return; const q = e.t / 26, W = GAME_W, H = GAME_H, x = W / 2 + Math.cos(e.a) * W * 0.62, y = H / 2 + Math.sin(e.a) * H * 0.72, g = c.createRadialGradient(x, y, 0, x, y, W * 0.46); g.addColorStop(0, "rgba(255,40,30,0.85)"); g.addColorStop(1, "rgba(255,30,20,0)"); c.save(); c.globalAlpha = q * q * e.k * k(); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
  }
  return { T, S, on, freeze, punch, landed, killed, hurt, shot, parry, dash, grab, blast, part, shove, tick, clear, zoom, pose, white, draw, edge };
})();
