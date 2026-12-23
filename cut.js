// cut.js - the scenes between missions (V1.26.0). Module CUT.
//
// Rooms and people. The people are black shapes with a lit edge until Franco draws them. Scenes that set up a mission are ships in space.
// What happens and what they say is in levels/act1_scenes.js (GH_CUTS), so the words can be changed there and nothing else depends on them.
//   A scene is a list of shots:  { set: "roof", t: 3, cast: [...], lines: [["BADGER", "..."]], cam: [x0, y0, zoom0, x1, y1, zoom1], title: "TEXT", ... }
//     set    the room (SETS below). Anything else on the shot is for the room: board, red, stamp...
//     cast   who is there: { who, x, y (feet), h, pose, face (1 right, -1 left), kid }      units: the screen is 100 high, x = 0 is the middle
//     t      seconds, at least. With lines the shot lasts until they are said
// It plays by itself. A tap or a key goes on, holding (or Esc) skips all of it. Each scene plays once in a story. CUT.play(id, then) shows it again.
const CUT = (function () {
  "use strict";
  const T = { type: 34, gap: 0.7, perChar: 0.027, fade: 0.38, hold: 0.55, bar: 0.1 };
  const S = { on: false, id: "", list: [], i: 0, t: 0, li: -1, n: 0, w: 0, out: 0, last: 0, done: null, down: 0, plays: 0, skips: 0, cue: 0, pad: 0 };
  const COL = { GALIANT: "#7fd0ff", BADGER: "#ffffff", INSTRUCTOR: "#ffb86a", "SIM 5": "#ff5a6a", MARIGOLD: "#ffe14a", KID: "#a6f0c8", COMMAND: "#ff9a8a", GRAN: "#d8b8ff", TOVA: "#ffc46a", RIN: "#ffc46a", MILO: "#ffc46a", OSK: "#ffc46a" };
  const RIM = { GALIANT: "#6fc4ff", BADGER: "#f2f6ff", INSTRUCTOR: "#ffb86a", MARIGOLD: "#ffd86a", KID: "#a6f0c8", COMMAND: "#ff9a8a", GRAN: "#c8b0e8" };
  const TAU = 6.2832, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const cuts = () => window.GH_CUTS || {}, flags = () => { const s = LV.loadSave(); return (s.flags = s.flags || {}); };

  // ── Life ───────────────────────────────────────────────────
  const seen = (id) => !!flags()["cut_" + id], wants = (id) => !!(id && cuts()[id] && !seen(id));
  function play(id, then) {
    const l = cuts()[id]; if (!l) { if (then) then(); return; } TCH.releaseAll(); if (!S.on) listen(true);
    Object.assign(S, { on: true, id, list: l.map(s => typeof s === "function" ? s() : s), i: 0, t: 0, li: -1, n: 0, w: 0, out: 0, last: 0, done: then || null, down: 0, cue: 0 }); S.plays++; S.pad = 9; document.body.classList.add("cut"); try { document.activeElement.blur(); } catch (e) {}
  }
  function stop(skipped) { if (!S.on) return; S.on = false; S.after = state === "playing"; TCH.releaseAll(); if (skipped) S.skips++; flags()["cut_" + S.id] = 1; LV.writeSave(); listen(false); document.body.classList.remove("cut"); amb(); SND.play("ui", { ui: true }); const d = S.done; S.done = null; if (d) d(); }
  const shot = () => S.list[S.i];
  function next() {                                              // one press: finish the line, then the next one, then the next shot
    const l = shot().lines || []; if (S.out) return; if (S.li >= 0 && S.li < l.length && S.n < l[S.li][1].length) { S.n = 1e4; return; } S.w = 1e4;
  }
  function key(e) { if (!S.on) return; if (e.type === "keyup") { S.down = 0; return; } e.preventDefault(); e.stopPropagation(); if (e.repeat) return; if (e.code === "Escape") return stop(true); if (S.t < 0.15) return; S.down = 0.001; next(); }
  function ptr(e) { if (!S.on) return; e.stopPropagation(); if (e.type === "pointerdown") { S.down = 0.001; next(); } else S.down = 0; }
  function listen(on) { const f = on ? addEventListener : removeEventListener; f("keydown", key, true); f("keyup", key, true); f("pointerdown", ptr, true); f("pointerup", ptr, true); f("pointercancel", ptr, true); }
  function pad() { let d = 0; try { for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p) p.buttons.forEach((b, i) => { if (b.pressed) d = i === 1 || i === 9 ? 2 : Math.max(d, 1); }); } catch (e) {} if (d && !S.pad) { S.pad = d; if (d === 2) return stop(true); S.down = 0.001; next(); } else if (!d) { if (S.pad && S.pad < 9) S.down = 0; S.pad = 0; } }

  function step(dt) {
    const s = shot(), l = s.lines || []; S.t += dt; if (S.down) { S.down += dt; if (S.down > T.hold) { stop(true); return; } }
    if (S.out) { S.out += dt; if (S.out >= T.fade) { S.i++; if (S.i >= S.list.length) { stop(false); return; } S.t = 0; S.li = -1; S.n = 0; S.w = 0; S.out = 0; S.cue = 0; } return; }
    for (const q = s.sounds || []; S.cue < q.length && S.t >= q[S.cue][0]; S.cue++) SND.play(q[S.cue][1], { ui: true, volume: q[S.cue][2] || 0.6 });
    const from = s.wait === undefined ? 0.55 : s.wait; if (S.t < from) { if (S.w > 1e3) S.t = from; S.w = 0; return; }
    if (S.li < 0) { S.li = 0; S.n = 0; S.w = 0; }
    if (S.li < l.length) { const x = l[S.li][1]; if (S.n < x.length) { const a = S.n | 0; S.n = Math.min(x.length, S.n + dt * T.type); if ((S.n | 0) !== a && (S.n | 0) % 3 === 0) SND.play("empty", { volume: 0.3, pitch: l[S.li][0] === "GALIANT" ? 1.35 : l[S.li][0] === "BADGER" ? 1.1 : 0.8, ui: true }); } else { S.w += dt; if (S.w > T.gap + x.length * T.perChar) { S.li++; S.n = 0; S.w = 0; } } }
    else if (S.t >= (s.t || 0) || S.w > 1e3) S.out = 0.001;
  }

  // ── People ─────────────────────────────────────────────────
  // a limb: two circles and what is between them
  function limb(c, x1, y1, r1, x2, y2, r2) { const a = Math.atan2(y2 - y1, x2 - x1), nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2); c.beginPath(); c.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2); c.lineTo(x2 - nx * r2, y2 - ny * r2); c.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2); c.closePath(); c.fill(); }
  // angles in degrees from straight down, positive = forward (the way they face). arms and legs: [upper, lower]
  const POSE = {
    stand:  { lean: 2, legs: [[7, 2], [-8, -10]], arms: [[10, 26], [-12, 4]], head: 0 },
    hips:   { lean: -3, legs: [[13, 8], [-12, -8]], arms: [[-46, 58], [-30, 52]], head: 0 },
    back:   { lean: -2, legs: [[5, 3], [-6, -6]], arms: [[-24, 14], [-30, 26]], head: 2 },                 // hands behind the back
    point:  { lean: 7, legs: [[14, 6], [-15, -16]], arms: [[96, 92], [-18, 10]], head: -6 },
    slump:  { lean: 13, legs: [[8, 2], [-6, -8]], arms: [[-4, 6], [-14, -4]], head: 26 },
    talk:   { lean: 4, legs: [[10, 4], [-9, -10]], arms: [[34, 98], [-14, 12]], head: -3 },
    ledge:  { lean: 6, sit: 1, legs: [[84, 6], [76, -8]], arms: [[-34, -12], [-22, -8]], head: -6 },         // on an edge, feet hanging
    ledge2: { lean: -8, sit: 1, legs: [[82, 14], [86, -2]], arms: [[132, 156], [-38, -16]], head: -16 },      // the same, one arm up at the sky
    pod:    { lean: -24, sit: 1, legs: [[80, 40], [86, 34]], arms: [[42, 88], [34, 84]], head: 14 },         // lying in a simulator, hands on the sticks
    podup:  { lean: -26, sit: 1, legs: [[80, 40], [86, 34]], arms: [[150, 176], [34, 84]], head: 4 },
    lounge: { lean: -13, sit: 1, legs: [[84, 8], [76, -6]], arms: [[-40, -22], [-46, -26]], head: 6 },        // leaning back on the hands
    slump2: { lean: 30, sit: 1, legs: [[86, 2], [80, -4]], arms: [[26, 52], [20, 48]], head: 34 },           // elbows on the knees, looking at the floor
    sit:    { lean: 12, sit: 1, legs: [[84, 4], [80, -4]], arms: [[38, 58], [26, 52]], head: 16 },
  };
  function body(c, f, col, t) {
    const P = POSE[f.pose] || POSE.stand, H = f.h || 44, kid = f.kid, hd = H * (kid ? 0.17 : 0.128), big = f.who === "BADGER" ? 1.14 : 1, br = Math.sin(t * 1.5 + (f.x || 0)) * 0.5, D = Math.PI / 180;
    const L1 = H * (kid ? 0.21 : 0.245), L2 = H * (kid ? 0.2 : 0.235), A1 = H * 0.165, A2 = H * 0.15, TR = H * (kid ? 0.29 : 0.3), w = H * 0.052 * big;
    c.fillStyle = col; const hx = 0, hy = P.sit ? 0 : -(L1 + L2) * 0.985, ln = (P.lean + br * 0.4) * D, sx = hx + Math.sin(ln) * TR, sy = hy - Math.cos(ln) * TR - br * H * 0.0015, up = f.act ? Math.sin(t * 7) * 2.4 : 0;
    const dir = (x, y, a, l) => [x + Math.sin(a * D) * l, y + Math.cos(a * D) * l];
    const arm = (q, far) => { const s0 = [sx + (far ? 0.4 : -0.4) * w, sy + w * 0.9], e = dir(s0[0], s0[1], q[0] + br + (far ? 0 : up), A1), n = dir(e[0], e[1], q[1] + br + (far ? 0 : up * 2), A2); limb(c, s0[0], s0[1], w * 0.95, e[0], e[1], w * 0.68); limb(c, e[0], e[1], w * 0.68, n[0], n[1], w * 0.5); c.beginPath(); c.arc(n[0], n[1], w * 0.62, 0, TAU); c.fill(); };
    const leg = (q) => { const k = dir(hx, hy, q[0], L1), a = dir(k[0], k[1], q[1], L2); limb(c, hx, hy, w * 1.35, k[0], k[1], w * 0.98); limb(c, k[0], k[1], w * 0.98, a[0], a[1], w * 0.72); limb(c, a[0] - w * 0.2, a[1] + w * 0.2, w * 0.8, a[0] + w * 1.9, a[1] + w * 0.62, w * 0.42); };
    arm(P.arms[1], true); leg(P.legs[1]); leg(P.legs[0]);
    // the trunk: shoulders, waist, hips
    const px = Math.cos(ln), py = Math.sin(ln), S0 = w * 1.95 * (f.coat ? 1.12 : 1), Hp = w * (f.coat ? 2 : 1.5); c.beginPath(); c.moveTo(sx - px * S0, sy - py * S0 + w * 0.5); c.quadraticCurveTo(sx - px * S0 * 0.7, sy - py * S0 - w * 0.75, sx, sy - w * 1.0); c.quadraticCurveTo(sx + px * S0 * 0.7, sy + py * S0 - w * 0.75, sx + px * S0, sy + py * S0 + w * 0.5); c.quadraticCurveTo(hx + w * 1.7, (hy + sy) / 2, hx + Hp, hy + w * 0.6); c.lineTo(hx - Hp, hy + w * 0.6); c.quadraticCurveTo(hx - w * 1.7, (hy + sy) / 2, sx - px * S0, sy - py * S0 + w * 0.5); c.fill();
    if (f.coat && !P.sit) { c.beginPath(); c.moveTo(hx - w * 1.9, hy - H * 0.06); c.lineTo(hx + w * 1.9, hy - H * 0.06); c.lineTo(hx + w * 2.1, hy + L1 * 0.82); c.lineTo(hx - w * 2.7, hy + L1 * 0.88); c.closePath(); c.fill(); }
    arm(P.arms[0], false);
    // neck and head
    const ha = (P.head + (f.act ? Math.sin(t * 5.2) * 2.6 : 0) + br) * D, nx = sx + Math.sin(ln * 0.6) * H * 0.02 + w * 0.15, ny = sy - w * 0.5; const X = nx + Math.sin(ha + ln * 0.4) * hd * 0.95, Y = ny - Math.cos(ha + ln * 0.4) * hd * 0.98; limb(c, nx, ny + w * 0.4, w * 0.75, X - hd * 0.06, Y + hd * 0.1, w * 0.66);
    c.save(); c.translate(X, Y); c.rotate(ha); c.scale(hd / 10, hd / 10);
    c.beginPath(); c.moveTo(-6.2, -1); c.bezierCurveTo(-6.6, -7.6, 5.4, -8.8, 5.9, -2.2); c.lineTo(6.2, -0.4); c.lineTo(7.5, 1.7); c.lineTo(6.2, 2.4); c.lineTo(6.1, 4.2); c.bezierCurveTo(5.9, 6.6, 3.6, 7.6, 1.6, 7.0); c.bezierCurveTo(-1.8, 6.4, -3, 5.6, -4.2, 4.4); c.closePath(); c.fill();
    if (f.who === "BADGER") { c.beginPath(); c.moveTo(-6, 4.6); for (const [x, y] of [[-9.8, 3.8], [-7.2, 1.2], [-11, -1.4], [-7.4, -2.8], [-10, -7], [-5.6, -6.2], [-6.2, -11], [-2, -8], [-0.6, -12.4], [2.2, -8.4], [5.8, -10.8], [5.4, -6.4], [8.6, -6], [6, -2.6]]) c.lineTo(x, y); c.closePath(); c.fill(); }      // a mess
    else if (f.who === "INSTRUCTOR" || f.who === "COMMAND") { c.beginPath(); c.moveTo(-7.4, -4.6); c.lineTo(-8, -9.4); c.quadraticCurveTo(0, -13.6, 7.6, -9.6); c.lineTo(6.8, -5.2); c.lineTo(11.6, -3.4); c.lineTo(6, -3.6); c.closePath(); c.fill(); }      // a cap
    else if (f.who === "MARIGOLD" || f.who === "GRAN") { c.beginPath(); c.moveTo(-5, 6); c.bezierCurveTo(-9.4, 2, -8.6, -9, -0.6, -9.6); c.bezierCurveTo(5, -9.8, 7, -6, 6.6, -3); c.lineTo(3, -5); c.lineTo(-2, 0); c.closePath(); c.fill(); c.beginPath(); c.arc(-7.2, -7.6, 4.3, 0, TAU); c.fill(); }      // hair up in a knot
    else if (f.hat === 1) { c.beginPath(); c.ellipse(0, -5.6, 8, 4.4, 0, 0, TAU); c.fill(); } else if (f.hat === 2) { c.beginPath(); c.moveTo(-6, 7); c.bezierCurveTo(-13, 6, -11, -11, 0, -11); c.bezierCurveTo(8, -11, 9, -4, 7, -2); c.lineTo(0, 0); c.closePath(); c.fill(); } else if (f.hat === 3) { }      // everybody else: a wool cap, long hair, none
    else { c.beginPath(); c.moveTo(-5.4, 5); c.bezierCurveTo(-9.6, 2, -9, -8.6, -1, -9.6); c.bezierCurveTo(4.6, -10.4, 8, -6.8, 7.2, -2.6); c.lineTo(5.2, -4.6); c.lineTo(4.6, -1.8); c.lineTo(2.6, -4.4); c.lineTo(-1.4, -1.6); c.closePath(); c.fill(); }      // combed, with a fringe
    c.restore();
  }
  function person(c, f, t, li) {
    const face = f.face || 1, light = f.light === undefined ? 1 : f.light, r = f.rim || RIM[f.who] || "#8fb4d8", g = c.globalAlpha; c.save(); c.translate(f.x, f.y); c.scale(face, 1);
    f = Object.assign({}, f, { act: li === f.who }); c.globalAlpha = g * 0.95; c.save(); c.translate(light * face * 0.42, -0.34); body(c, f, r, t); c.restore(); c.globalAlpha = g; body(c, f, "#04060b", t); c.restore();
  }

  // ── Pieces of a room ───────────────────────────────────────
  const X = (c, a, x, y, w, h) => { const g = c.createLinearGradient(x, y, x, y + h); a.forEach(([k, v]) => g.addColorStop(k, v)); c.fillStyle = g; c.fillRect(x, y, w, h); };
  const pc = (v) => Math.round(v * 100);
  const glow = (c, x, y, r, col, a) => { const g = c.globalAlpha, m = c.globalCompositeOperation; c.globalCompositeOperation = "lighter"; c.globalAlpha = g * a; c.drawImage(LOOK.glow(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = g; c.globalCompositeOperation = m; };
  const beam = (c, pts, col, a) => { const g = c.globalAlpha, m = c.globalCompositeOperation; c.globalCompositeOperation = "lighter"; c.globalAlpha = g * a; c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => c[i ? "lineTo" : "moveTo"](p[0], p[1])); c.closePath(); c.fill(); c.globalAlpha = g; c.globalCompositeOperation = m; };
  const poly = (c, pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => c[i ? "lineTo" : "moveTo"](p[0], p[1])); c.closePath(); c.fill(); };
  const txt = (c, s, x, y, col, z, al, a) => { const g = c.globalAlpha; c.globalAlpha = g * (a === undefined ? 1 : a); c.font = "bold " + z * 10 + "px 'Share Tech Mono', monospace"; c.textAlign = al || "center"; c.fillStyle = col; c.save(); c.translate(x, y); c.scale(0.1, 0.1); c.fillText(s, 0, 0); c.restore(); c.globalAlpha = g; };      // written large and drawn small: Safari squeezes letters of two or three pixels
  function stars(c, W, n, y1, t, seed) { for (let i = 0; i < n; i++) { const g = c.globalAlpha; c.globalAlpha = g * (0.35 + 0.6 * h1(i + seed) * (0.75 + 0.25 * Math.sin(t * 2 + i))); c.fillStyle = i % 7 ? "#dbe8ff" : "#ffd9a8"; const s = 0.16 + 0.3 * h1(i * 3.3 + seed); c.fillRect((h1(i * 1.7 + seed) - 0.5) * W * 1.2, h1(i * 2.9 + seed) * y1, s, s); c.globalAlpha = g; } }
  function jet(c, id, name, x, y, w, a, t, o) { const im = getImage(name === "Badger" ? "Badger.png" : SHIPS[name].image); if (!im.complete || !im.naturalWidth) return; const z = S.z || 1; c.save(); c.translate(x, y); c.scale(1 / z, 1 / z); SKIN.doll(c, "cut" + id, im, name, 0, 0, w * z, a, t, Object.assign({ fire: 0.6, col: "#6fb4ff", speed: 0.5 }, o)); c.restore(); }      // drawn at its real size, so it is sharp

  // ── The rooms ──────────────────────────────────────────────  (c, W = width in units, t, s = the shot, li = who is talking)
  const SETS = {
    // a rooftop at night, a long time ago
    roof(c, W, t, s, li) {
      X(c, [[0, "#070b1c"], [0.55, "#152446"], [0.8, "#33456e"]], -W, -20, W * 2, 130); stars(c, W, 90, 62, t, 3); glow(c, W * 0.2, 45, 40, "#8fb8ff", 0.4);
      c.save(); ART.titlePlanet(c, W * 0.2, 45, 10); c.restore();
      for (let k = 0; k < 2; k++) { c.fillStyle = k ? "#0a1022" : "#121b36"; for (let i = 0; i < 30; i++) { const w = 5 + h1(i + k * 40) * 8, h = 9 + h1(i * 2.1 + k * 9) * (k ? 20 : 27), x = -W * 0.62 + i * W * 1.24 / 30 + h1(i + 5) * 2; c.fillRect(x, 84 - h, w, h + 4); if (h1(i * 7 + k) > 0.8) c.fillRect(x + w / 2, 84 - h - 5, 0.4, 5); } if (k) for (let i = 0; i < 130; i++) { const b = i % 30, w = 5 + h1(b + 40) * 8, h = 9 + h1(b * 2.1 + 9) * 20, x = -W * 0.62 + b * W * 1.24 / 30 + h1(b + 5) * 2; if (h1(i * 5.1) > 0.45) { c.fillStyle = h1(i) > 0.3 ? "#ffd28a" : "#9fd0ff"; const g = c.globalAlpha; c.globalAlpha = g * 0.75; c.fillRect(x + 1 + h1(i * 3) * (w - 2.4), 86 - h + h1(i * 9) * (h - 4), 0.75, 0.95); c.globalAlpha = g; } } }
      // the patrol goes over, right to left, and they follow it with their heads
      const p = clamp((t - (s.ships || 0.4)) / 5.2, 0, 1); if (s.ships !== undefined && p > 0 && p < 1) [[0, 0, 11], [7, -7, 8], [9, 6, 8]].forEach(([dx, dy, w], i) => { const x = W * 0.75 - p * W * 1.6 + dx, y = 49 + dy * 0.7 - Math.sin(p * 3.1) * 7; const g = c.createLinearGradient(x, y, x + 34, y); g.addColorStop(0, "rgba(140,200,255,0.55)"); g.addColorStop(1, "rgba(140,200,255,0)"); c.fillStyle = g; c.fillRect(x, y - 0.4, 34, 0.8); jet(c, "roof" + i, "Starlight", x, y, w, Math.PI + 0.04, t, { fire: 0.9 }); });
      X(c, [[0, "#0a0f1c"], [1, "#04060c"]], -W, 78, W * 2, 60); c.fillStyle = "#6f93c4"; c.globalAlpha *= 0.5; c.fillRect(-W, 78, W * 2, 0.35); c.globalAlpha /= 0.5; poly(c, [[-W * 0.42, 78], [-W * 0.42, 60], [-W * 0.40, 57], [-W * 0.28, 57], [-W * 0.26, 60], [-W * 0.26, 78]], "#060a14"); c.fillStyle = "#060a14"; c.fillRect(-W * 0.345, 45, 0.5, 13); c.fillRect(-W * 0.345 - 4, 47, 8.5, 0.4); c.fillRect(-W * 0.345 - 2.6, 50, 5.7, 0.4); if (Math.sin(t * 3) > 0) glow(c, -W * 0.345 + 0.2, 45, 2.4, "#ff4a3a", 0.9);
    },
    // the academy: a long hall with a window over the hangar
    hall(c, W, t, s, li) {
      X(c, [[0, "#0b1322"], [0.7, "#16233a"], [1, "#0c1424"]], -W, -20, W * 2, 140); const wx = -W * 0.36, ww = W * 0.72;
      c.save(); c.beginPath(); c.moveTo(wx + 7, 14); c.lineTo(wx + ww - 7, 14); c.lineTo(wx + ww, 21); c.lineTo(wx + ww, 62); c.lineTo(wx, 62); c.lineTo(wx, 21); c.closePath(); c.clip(); X(c, [[0, "#0a1630"], [1, "#27487c"]], wx, 10, ww, 56); stars(c, W, 70, 50, t, 9); glow(c, W * 0.1, 66, 52, "#5aa0ff", 0.45);
      const p = (t * 0.045 + 0.2) % 1; jet(c, "hallA", "Starlight", W * (0.6 - p * 1.2), 27, 9, Math.PI, t, {}); if (s.comet) jet(c, "hallB", "Comet", W * 0.17, 47, 25, Math.PI + 0.05 + Math.sin(t * 0.7) * 0.01, t, { fire: 0.12, speed: 0.1 }); c.restore();
      c.strokeStyle = "#31486c"; c.lineWidth = 1.4; c.strokeRect(wx, 21, ww, 41); for (let i = 1; i < 5; i++) { c.fillStyle = "#101b30"; c.fillRect(wx + ww * i / 5 - 0.8, 14, 1.6, 49); }
      X(c, [[0, "#1b2a44"], [1, "#0d1626"]], -W, 62, W * 2, 14); c.fillStyle = "#4ab8ff"; c.globalAlpha *= 0.7; c.fillRect(-W, 66.4, W * 2, 0.5); c.fillRect(-W, 6, W * 2, 0.7); c.globalAlpha /= 0.7; glow(c, 0, 6, 46, "#4ab8ff", 0.16);
      for (const k of [-1, 1]) { const x = k * W * 0.43; poly(c, [[x - 5, 11], [x + 5, 11], [x + 5, 44], [x, 50], [x - 5, 44]], "#14386a"); c.strokeStyle = "#7fc4ff"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(x, 17); c.lineTo(x + 3, 22); c.lineTo(x, 33); c.lineTo(x - 3, 22); c.closePath(); c.stroke(); txt(c, "WARDENS", x, 40, "#9fd4ff", 2); }
      X(c, [[0, "#13203a"], [1, "#05080f"]], -W, 76, W * 2, 50); beam(c, [[wx + 6, 76], [wx + ww - 6, 76], [wx + ww + 16, 104], [wx - 16, 104]], "#5aa0ff", 0.13);
    },
    // the simulator room, four in the morning
    sim(c, W, t, s, li) {
      X(c, [[0, "#050811"], [0.75, "#0b1526"], [1, "#04070d"]], -W, -20, W * 2, 140); const fl = 0.9 + 0.1 * Math.sin(t * 13) * Math.sin(t * 3.1);
      // the big board on the back wall
      const bx = -W * 0.02, bw = Math.min(74, W * 0.5), by = 11, bh = 41; c.fillStyle = "#1a2740"; c.fillRect(bx - 1.6, by - 1.6, bw + 3.2, bh + 3.2); X(c, [[0, "#06182c"], [1, "#0a2743"]], bx, by, bw, bh); glow(c, bx + bw / 2, by + bh / 2, 58, "#2f8fff", 0.32 * fl);
      const G = s.board === "galiant", sw = G ? ease((t - 1.0) / 0.9) : 0, rows = [["BADGER", "19,400", "#ffffff"], ["GALIANT", G ? "24,180" : "19,120", "#7fd0ff"], ["TOVA", "11,050", "#6f8cae"], ["RIN", "9,730", "#6f8cae"]], five = s.board === "five"; if (five) rows.forEach((r, i) => { r[0] = "GALIANT"; r[1] = Math.sin(t * 9 + i * 2) > 0.7 ? "??,???" : (31 - i * 2) + ",0" + i + "5"; r[2] = i ? "#ff8a9a" : "#ff4a62"; }); txt(c, five ? "SIMULATOR 5   TOP PILOTS" : "SIMULATOR 4   TOP PILOTS", bx + bw / 2, by + 5.4, "#7fd8ff", 2.9);
      rows.forEach((r, i) => { let y = i; if (i === 0) y = sw; if (i === 1) y = 1 - sw; const Y = by + 13.4 + y * 7.6; if (i === 1) { c.fillStyle = "rgba(74,184,255," + (0.12 + 0.1 * Math.sin(t * 5)) + ")"; c.fillRect(bx + 2, Y - 4.4, bw - 4, 6.2); } txt(c, (Math.round(y) + 1) + "", bx + 5, Y, r[2], 4.2, "left"); txt(c, r[0], bx + 11, Y, r[2], 4.2, "left"); txt(c, five || G || i !== 1 ? r[1] : "19,120", bx + bw - 4, Y, r[2], 4.2, "right"); }); if (G && t > 2 && Math.sin(t * 7) > -0.3) txt(c, "NEW RECORD", bx + bw / 2, by + bh + 7.4, "#ffe14a", 4);
      // pods along the wall, all empty but one
      for (let i = 0; i < 5; i++) { const x = -W * 0.5 + i * 15 + 2, y = 64; if (x > -8) break; c.fillStyle = "#0a1220"; c.beginPath(); c.ellipse(x, y, 6.4, 8, 0, 0, TAU); c.fill(); c.strokeStyle = "#20344f"; c.lineWidth = 0.5; c.stroke(); c.fillStyle = "#132741"; c.beginPath(); c.ellipse(x + 1, y - 2, 4, 4, 0, 0, TAU); c.fill(); }
      X(c, [[0, "#0a1322"], [1, "#030509"]], -W, 72, W * 2, 60); beam(c, [[bx, 72], [bx + bw, 72], [bx + bw + 14, 104], [bx - 26, 104]], "#2f8fff", 0.1 * fl);
      // his pod: a shell cut open so you see him in it, and the picture he is looking at
      const p = s.pod; if (p) { const x = p[0], y = p[1]; c.save(); c.translate(x, y); glow(c, 21, -13, 25, "#4ab8ff", 0.5 * fl); poly(c, [[-15, 13], [22, 13], [27, 19], [-20, 19]], "#0a111d"); c.fillStyle = "#0e1828"; c.beginPath(); c.moveTo(-15, 13); c.bezierCurveTo(-29, 0, -26, -31, -2, -34); c.bezierCurveTo(0, -34, 2, -32, 0, -31); c.bezierCurveTo(-16, -27, -18, -4, -6, 5); c.lineTo(20, 6.5); c.lineTo(22, 13); c.closePath(); c.fill(); c.strokeStyle = "#3d6da3"; c.lineWidth = 0.4; c.stroke(); c.fillStyle = "#0b1626"; c.fillRect(24, -22, 1.6, 36); poly(c, [[21, -24], [23, -25], [25.4, -1], [23.6, 0]], "#bfe6ff"); beam(c, [[21, -24], [23.6, 0], [3, 1], [-4, -21]], "#6fc4ff", 0.16 * fl); c.restore(); }
    },
    // what it counted. All of it is true: rival.js, profile()
    report(c, W, t) {
      const p = RIV.profile(), me = LV.loadSave().me || {}, k = (a) => ease((t - a) / 1.1); X(c, [[0, "#0a0206"], [1, "#1a0610"]], -W, -20, W * 2, 140); c.strokeStyle = "#c02a44"; c.lineWidth = 0.12; c.globalAlpha *= 0.35; for (let i = -14; i < 15; i++) { c.beginPath(); c.moveTo(i * 8, -10); c.lineTo(i * 8, 110); c.moveTo(-W, 50 + i * 8); c.lineTo(W, 50 + i * 8); c.stroke(); } c.globalAlpha /= 0.35;
      const w = Math.min(W * 0.92, 170), x0 = -w / 2; txt(c, "FLIGHT REPORT   GALIANT", x0, 20, "#ffb0ba", 4, "left"); txt(c, "VERSION " + Math.max(1, RIV.version() - 1) + " BEATEN", -x0, 20, "#7dff8a", 3, "right", k(0.4));
      GN.MODES.forEach((m, i) => { const y = 29 + i * 6.4, v = p.g[i]; c.save(); c.translate(x0 + 3, y); c.scale(0.11, 0.11); GN.icon(c, m.id, 0, 0, 20, m.color); c.restore(); c.fillStyle = "rgba(255,255,255,0.09)"; c.fillRect(x0 + 8, y - 1.3, w * 0.24, 2.6); c.fillStyle = m.color; c.fillRect(x0 + 8, y - 1.3, w * 0.24 * v * k(0.3 + i * 0.12), 2.6); txt(c, pc(v) + "%", x0 + 10 + w * 0.24, y + 1, "#dfe9f5", 2.7, "left", k(0.6 + i * 0.12)); });
      { const cx = w * 0.03, cy = 45, m = Math.max(0.01, ...p.dash); p.dash.forEach((v, i) => { const a = [-Math.PI / 2, Math.PI, 0, Math.PI / 2][i], r = (4 + 13 * v / m) * k(0.8 + i * 0.1); c.fillStyle = v === m ? "rgba(255,74,98,0.6)" : "rgba(255,120,140,0.24)"; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r, a - 0.62, a + 0.62); c.closePath(); c.fill(); if (v > 0.02) txt(c, pc(v) + "%", cx + Math.cos(a) * (r + 3.6), cy + Math.sin(a) * (r + 3) + 1, "#ffd0d8", 2.4, "center", k(1.4)); }); jet(c, "rep", "Comet", cx, cy, 9, -Math.PI / 2, t, { fire: 0.3 }); txt(c, "WHERE YOU DASH", cx, 69, "#b07a84", 2.4); }
      { const L = me.path || [], bx = w * 0.23, bw = w * 0.27, by = 27, bh = bw * 1300 / 2300, n = Math.floor(L.length * clamp((t - 1) / 4, 0, 1)); c.strokeStyle = "#6a2434"; c.lineWidth = 0.3; c.strokeRect(bx, by, bw, bh); for (const [i, col] of [[0, "#7fd0ff"], [2, "#ff4a62"]]) { c.strokeStyle = col; c.lineWidth = 0.45; c.beginPath(); for (let j = 0; j < n; j++) c[j ? "lineTo" : "moveTo"](bx + L[j][i] / 2300 * bw, by + L[j][i + 1] / 1300 * bh); c.stroke(); if (n) glow(c, bx + L[n - 1][i] / 2300 * bw, by + L[n - 1][i + 1] / 1300 * bh, 2, col, 0.9); } txt(c, "THE LAST THIRTY SECONDS", bx + bw / 2, by + bh + 4.6, "#b07a84", 2.4); }
      [["WATCHED FOR", p.min + " MIN"], ["YOU KEEP", Math.round(p.dist / 10) + " M AWAY"], ["PARRIES", p.ptry ? pc(p.par) + "%" : "NONE YET"], ["YOU CIRCLE", Math.abs(p.side) < 0.15 ? "BOTH WAYS" : p.side > 0 ? "CLOCKWISE" : "COUNTER"]].forEach(([a, b], i) => { const X0 = x0 + w * (0.125 + i * 0.25); txt(c, a, X0, 78, "#b07a84", 2.2, "center", k(1.6 + i * 0.2)); txt(c, b, X0, 83.4, "#ffffff", 3.8, "center", k(1.6 + i * 0.2)); });
    },
    // outside: a dock, a trainer and a pilot who only knows simulators
    exam(c, W, t, s, li) {
      c.save(); X(c, [[0, "#03060d"], [1, "#0a1428"]], -W, -20, W * 2, 140); stars(c, W, 120, 100, t, 21); glow(c, -W * 0.3, 90, 60, "#3f6cff", 0.25); ART.titlePlanet(c, -W * 0.32, 104, 34);
      const hit = 3.5, sx = t > hit && t < hit + 0.7 ? Math.sin(t * 90) * (hit + 0.7 - t) * 2.4 : 0; c.translate(sx * 0.6, sx);
      const D = W * 0.2, plate = (x, y, w, h, k) => { X(c, [[0, "#4c5f7e"], [0.5, "#33445f"], [1, "#1d293d"]], x, y, w, h); c.strokeStyle = "#0d1522"; c.lineWidth = 0.4; for (let i = 0; i < w / 8; i++) for (let j = 0; j < h / 8; j++) { c.strokeRect(x + i * 8, y + j * 8, 8, 8); if (h1(i * 3 + j * 7 + k) > 0.72) { c.fillStyle = h1(i + j * 5 + k) > 0.5 ? "#ffd890" : "#8fd0ff"; c.fillRect(x + i * 8 + 2.4, y + j * 8 + 3, 3, 1.3); } } };
      plate(D, -12, W * 0.5, 46, 1); plate(D, 66, W * 0.5, 50, 5); X(c, [[0, "#0d1a2c"], [0.5, "#1c3a5c"], [1, "#0d1a2c"]], D + 6, 34, W * 0.5, 32); glow(c, D + 34, 50, 30, "#7fd0ff", 0.4);
      for (const y of [34, 66]) { c.fillStyle = "#e8b23a"; for (let i = 0; i < 9; i++) if (i % 2) c.fillRect(D + i * 3, y - (y < 50 ? 1.4 : 0), 3, 1.4); } for (let i = 0; i < 5; i++) { const on = ((t * 3 | 0) + i) % 5 === 0, col = t > hit ? "#ff3a2a" : "#7dff8a"; for (const y of [37, 63]) { glow(c, D - 6 - i * 11, y, on ? 4 : 2, col, on ? 0.9 : 0.35); } } txt(c, "DOCK 4", D + 17, 27, "#dfe9f8", 4.4);
      // he drifts wide, corrects, corrects too much
      const k = clamp(t / hit, 0, 1), q = Math.max(0, t - hit), x = -W * 0.55 + (D + 0.5 + W * 0.55) * (1 - Math.pow(1 - k, 1.5)) - Math.min(18, q * 9), y = 50 + Math.sin(k * 7.4) * 13 * k + Math.sin(k * 3.1) * 3 + (k >= 1 ? 6 * Math.min(1, q) : 0) + (k >= 1 ? 0 : 0), a = Math.cos(k * 7.4) * 0.5 * k + (q ? -Math.min(2.7, q * 1.5) : 0); jet(c, "exam", "Starlight", x, y, 21, a, t, { fire: q ? (Math.sin(t * 40) > 0.4 ? 0.3 : 0) : 0.8, bank: Math.sin(k * 7) });
      if (q > 0 && q < 0.9) { glow(c, D, 62, 26 * (1 - q), "#ffb04a", 0.95 - q); for (let i = 0; i < 16; i++) { const r = i * 0.7 + 2.2, d = q * (14 + h1(i) * 26); c.fillStyle = "#ffd890"; const g = c.globalAlpha; c.globalAlpha = g * (1 - q); c.fillRect(D + Math.cos(r) * d, 60 + Math.sin(r) * d, 0.9, 0.9); c.globalAlpha = g; } } if (q > 0.4) for (let i = 0; i < 5; i++) { const u = (q * 0.5 + i / 5) % 1; glow(c, x + 4 + u * 7, y - u * 12, 2 + u * 5, "#7a828e", 0.34 * (1 - u)); } c.restore();
      if (q > 1.0) { const z = 1 + 1.6 * Math.max(0, 1 - (q - 1) * 7); c.save(); c.translate(-W * 0.12, 40); c.rotate(-0.12); c.scale(z, z); c.globalAlpha *= clamp((q - 1) * 7, 0, 1); c.strokeStyle = "#ff3a3a"; c.lineWidth = 1.3; c.strokeRect(-31, -11, 62, 17); txt(c, "FAILED", 0, 2.6, "#ff3a3a", 15); c.restore(); }
    },
    // a hangar. The ships stand on their tails. ships: [[name, x, length], ...]   folk: it is full of people
    bay(c, W, t, s, li) {
      X(c, [[0, "#070c16"], [0.6, "#101c30"], [1, "#0b1220"]], -W, -20, W * 2, 140); c.save(); c.beginPath(); c.moveTo(-W * 0.3, 74); c.lineTo(-W * 0.3, 20); c.lineTo(-W * 0.24, 9); c.lineTo(W * 0.24, 9); c.lineTo(W * 0.3, 20); c.lineTo(W * 0.3, 74); c.closePath(); c.clip(); X(c, [[0, "#050b1c"], [1, "#1c3c6c"]], -W * 0.3, 5, W * 0.6, 72); stars(c, W, 80, 66, t, 44); ART.titlePlanet(c, W * 0.2, 88, 34); const g0 = c.globalAlpha; c.globalAlpha = g0 * (0.1 + 0.03 * Math.sin(t * 3)); c.fillStyle = "#5ab8ff"; c.fillRect(-W, 0, W * 2, 90); c.globalAlpha = g0; c.restore();
      c.strokeStyle = "#2c4264"; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-W * 0.3, 76); c.lineTo(-W * 0.3, 20); c.lineTo(-W * 0.24, 9); c.lineTo(W * 0.24, 9); c.lineTo(W * 0.3, 20); c.lineTo(W * 0.3, 76); c.stroke(); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const x = k * (W * 0.345 + i * 9); poly(c, [[x - 1.6, -10], [x + 1.6, -10], [x + 1.6, 76], [x - 1.6, 76]], "#0a1322"); c.fillStyle = "#3a6a9c"; c.globalAlpha *= 0.5; c.fillRect(x - (k > 0 ? 1.7 : -1.4), -10, 0.35, 86); c.globalAlpha /= 0.5; for (let j = 0; j < 4; j++) if (h1(i * 7 + j * 3 + k) > 0.35) glow(c, x + 4.4, 18 + j * 15, 2.2, h1(i + j) > 0.4 ? "#ffd890" : "#7fd0ff", 0.55); }
      X(c, [[0, "#18263f"], [1, "#05080f"]], -W, 76, W * 2, 60); beam(c, [[-W * 0.28, 76], [W * 0.28, 76], [W * 0.4, 110], [-W * 0.4, 110]], "#5aa0ff", 0.14); for (let i = -7; i < 8; i++) { c.fillStyle = "#e8b23a"; c.globalAlpha *= 0.35; c.fillRect(i * 11, 78.6, 6, 0.7); c.globalAlpha /= 0.35; }
      for (const [n, x, L] of s.ships || []) { const y = 77 - L * 0.5; beam(c, [[x - 7, -10], [x + 7, -10], [x + 24, 78], [x - 24, 78]], "#cfe6ff", 0.07); glow(c, x, 78, 26, "#6fb4ff", 0.28); c.fillStyle = "#0b1424"; for (const k of [-1, 1]) { c.fillRect(x + k * L * 0.44 - 1.3, y - L * 0.28, 2.6, L * 0.78); c.fillRect(Math.min(x + k * L * 0.44, x + k * L * 0.24), y - L * 0.06, L * 0.2, 1.6); c.fillRect(Math.min(x + k * L * 0.44, x + k * L * 0.27), y + L * 0.3, L * 0.17, 1.6); if (Math.sin(t * 3 + x + k) > 0) glow(c, x + k * L * 0.44, y - L * 0.29, 2.4, "#ff5a4a", 0.9); } jet(c, "bay" + n + x, n, x, y, L, -Math.PI / 2, t, { fire: 0, speed: 0 }); for (let i = 0; i < 4; i++) { const u = (t * 0.16 + i / 4) % 1; glow(c, x - 9 + i * 6 + Math.sin(u * 9 + i) * 2, 77 - u * 9, 3 + u * 6, "#8fa6c4", 0.13 * (1 - u)); } }
    },
    // two Comets round a Warden post
    patrol(c, W, t, s, li) {
      X(c, [[0, "#04070f"], [1, "#0b1730"]], -W, -20, W * 2, 140); stars(c, W, 140, 110, t, 61); glow(c, W * 0.38, 12, 70, "#ffb45a", 0.3); ART.titlePlanet(c, W * 0.36, 118, 52); const im = getImage("PicketStation.webp"); if (im.complete && im.naturalWidth) { const w = 92, x = -W * 0.2 - t * 0.7, y = 44; c.save(); c.translate(x, y); c.rotate(-0.12 + t * 0.004); c.drawImage(im, -w / 2, -w * 0.375, w, w * 0.75); c.globalCompositeOperation = "source-over"; c.restore(); if (Math.sin(t * 3) > 0) glow(c, x, y, 4, "#7fd0ff", 0.9); }
      const x = -W * 0.62 + Math.min(1, t / 3.4) ** 0.6 * W * 0.62 + t * 0.9; for (const [n, dx, dy, w, k] of s.solo ? [[s.solo, 0, 0, 19, 2]] : [["Badger", -17, -10, 17, 1], ["Comet", 8, 7, 19, 2]]) jet(c, "pat" + n, n, x + dx, 57 + dy + Math.sin(t * 1.1 + k) * 1.2, w, -0.06 + Math.sin(t * 0.9 + k) * 0.03, t, { fire: 0.75, bank: Math.sin(t * 0.9 + k) * 0.5, speed: 0.6 });
    },
    // the instructor's office
    office(c, W, t, s, li) {
      X(c, [[0, "#150f12"], [0.7, "#2a1d1c"], [1, "#120c0e"]], -W, -20, W * 2, 140); const wx = -W * 0.08, ww = W * 0.46;
      X(c, [[0, "#ffb060"], [0.6, "#e0703a"], [1, "#8a3a30"]], wx, 12, ww, 46); glow(c, wx + ww * 0.62, 38, 34, "#ffd890", 0.8); for (let i = 0; i < 16; i++) { c.fillStyle = "#1a1113"; c.fillRect(wx, 12 + i * 3 + Math.sin(i) * 0.1, ww, 1.25); } c.fillStyle = "#120c0e"; c.fillRect(wx + ww / 2 - 0.8, 12, 1.6, 46); c.strokeStyle = "#3c2a28"; c.lineWidth = 1.6; c.strokeRect(wx, 12, ww, 46);
      // his exam, on the wall
      const sx = -W * 0.43, sw = W * 0.27; c.fillStyle = "#0b1420"; c.fillRect(sx, 17, sw, 33); c.strokeStyle = "#4ab8ff"; c.lineWidth = 0.5; c.strokeRect(sx, 17, sw, 33); txt(c, "FLIGHT EXAM", sx + sw / 2, 22.6, "#7fd8ff", 3); c.strokeStyle = "#3d7fb0"; c.beginPath(); c.moveTo(sx + sw * 0.7, 25); c.lineTo(sx + sw * 0.7, 31); c.moveTo(sx + sw * 0.7, 38); c.lineTo(sx + sw * 0.7, 44); c.stroke(); c.strokeStyle = "#ff8a6a"; c.lineWidth = 0.7; c.beginPath(); for (let i = 0; i <= 24; i++) { const k = i / 24; c[i ? "lineTo" : "moveTo"](sx + 3 + k * (sw * 0.7 - 3), 34.5 + Math.sin(k * 7.4) * 5.2 * k); } c.stroke(); txt(c, "FAILED", sx + sw / 2, 48.4, "#ff4a3a", 3.4, "center", Math.sin(t * 4) > -0.5 ? 1 : 0.35);
      X(c, [[0, "#241819"], [1, "#0a0708"]], -W, 78, W * 2, 60); beam(c, [[wx, 78], [wx + ww, 78], [wx + ww - 14, 104], [wx - 46, 104]], "#ff9a50", 0.16); beam(c, [[wx, 12], [wx + ww, 12], [wx + ww - 30, 96], [wx - 40, 96]], "#ff9a50", 0.05);
      if (s.desk !== false) { const x = W * 0.12; poly(c, [[x - 4, 66], [x + 44, 66], [x + 44, 69], [x + 41, 69], [x + 41, 90], [x, 90], [x, 69], [x - 4, 69]], "#0c0809"); c.fillStyle = "#ffb86a"; c.globalAlpha *= 0.7; c.fillRect(x - 4, 65.7, 48, 0.4); c.globalAlpha /= 0.7; for (let i = 0; i < 4; i++) { c.fillStyle = "#1c1214"; c.fillRect(x + 27, 64.4 - i * 1.5, 12, 1.2); } }
      for (let i = 0; i < 26; i++) { const g = c.globalAlpha; c.globalAlpha = g * 0.35; c.fillStyle = "#ffd8a0"; c.fillRect(wx - 30 + ((h1(i) * 80 + t * (0.6 + h1(i * 3))) % 80), 20 + (h1(i * 7) * 60 + Math.sin(t * 0.6 + i) * 3) % 60, 0.32, 0.32); c.globalAlpha = g; }      // dust in the light
    },
    // a sun being eaten. Something enormous in front of it (its drawing stops at the edge of the picture, so the claws are finished here)
    sun(c, W, t, s, li) {
      c.fillStyle = "#020308"; c.fillRect(-W, -20, W * 2, 140); stars(c, W, 150, 100, t, 33); const k = ease(t / (s.t || 8)), r = 25 - 4 * k, cx = W * 0.1, cy = 47, A = 1 - k * 0.72;
      glow(c, cx, cy, r * 4.6, "#ff9a3a", 0.75 * A); glow(c, cx, cy, r * 2.6, "#ffe0a0", 0.9 * A); const g = c.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, r); const m = (a, b) => "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * k)) + ")"; g.addColorStop(0, m([255, 250, 225], [214, 74, 34])); g.addColorStop(0.6, m([255, 206, 110], [128, 26, 16])); g.addColorStop(1, m([240, 120, 30], [40, 6, 8])); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
      const im = getImage("Dreadnaught1.png"); if (im.complete && im.naturalWidth) { if (!S.shade) { const v = document.createElement("canvas"); v.width = 700; v.height = 480; const q = v.getContext("2d"); q.drawImage(im, 60, 0, 640, 480); const D = q.getImageData(61, 0, 1, 480).data; q.fillStyle = "#fff"; for (let y = 0, a = -1; y <= 480; y++) { const o = y < 480 && D[y * 4 + 3] > 20; if (o && a < 0) a = y; if (!o && a >= 0) { for (let j = a; j < y; j += 11) { q.beginPath(); q.moveTo(62, j - 1); q.lineTo(30 + (j * 7 % 11), j + 5 + (y - j) * 0.1); q.lineTo(62, Math.min(y + 1, j + 11)); q.fill(); } a = -1; } } q.globalCompositeOperation = "source-in"; q.fillStyle = "#04050a"; q.fillRect(0, 0, 700, 480); S.shade = v; } const w = 92, x = cx + 74 - k * 66; for (let i = 0; i < 7; i++) { const u = (t * 0.35 + i / 7) % 1, yy = cy - 16 + i * 5; c.globalAlpha *= 0.55; c.strokeStyle = "#ffb060"; c.lineWidth = 0.35; c.beginPath(); c.moveTo(cx + Math.sqrt(Math.max(0, r * r - (yy - cy) ** 2)) * 0.6, yy); c.quadraticCurveTo(cx + 26, yy - 4 + 8 * h1(i), x - 16, cy); c.stroke(); c.globalAlpha /= 0.55; const px = cx + 8 + (x - 18 - cx - 8) * u; glow(c, px, yy + (cy - yy) * u, 1.5, "#ffd080", 0.9); } c.drawImage(S.shade, x - w * 0.514, cy - w * 0.375, w * 1.094, w * 0.75); glow(c, x - 20, cy, 5, "#ff5a2a", 0.7 + 0.3 * Math.sin(t * 6)); }
    },
  };

  const FRONT = {};                                              // what stands in front of the people, by room (rooms.js)

  // ── Draw ───────────────────────────────────────────────────
  function wrap(c, text, w) { const out = []; let s = ""; for (const k of text.split(" ")) { const t = s ? s + " " + k : k; if (c.measureText(t).width > w && s) { out.push(s); s = k; } else s = t; } out.push(s); return out; }
  // true = it drew the whole screen (the menu and the game both ask)
  function draw(c, now) {
    amb(); if (!S.on) return false; now = now === undefined ? performance.now() : now; const dt = S.last ? Math.min(0.1, (now - S.last) / 1000) : 0; S.last = now; pad(); if (S.on) step(dt); if (!S.on) return false;
    const s = shot(), W = GAME_W, H = GAME_H, u = H / 100, t = S.t, l = s.lines || [], cur = S.li >= 0 && S.li < l.length ? l[S.li] : null, li = cur && S.n < cur[1].length ? cur[0] : null;
    c.save(); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
    let end = s.t || 0; for (const q of l) end += q[1].length / T.type + T.gap + q[1].length * T.perChar; const m = s.cam || [0, 50, 1, 0, 50, 1.05], k = ease(t / Math.max(2, end)), cx = m[0] + (m[3] - m[0]) * k, cy = m[1] + (m[4] - m[1]) * k, z = (m[2] + (m[5] - m[2]) * k) * u; S.z = Math.round(z * 4) / 4;
    c.save(); c.translate(W / 2, H * 0.47); c.scale(z, z); c.translate(-cx, -cy); try { SETS[s.set](c, W / u, t, s, li); if (s.prop) s.prop(c, W / u, t); for (const f of s.cast || []) person(c, f, t, li); if (FRONT[s.set]) FRONT[s.set](c, W / u, t, s); if (s.front) s.front(c, W / u, t); } catch (e) { window.__ghErrors = (window.__ghErrors || 0) + 1; S.err = String(e); } c.restore();
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; const v = c.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.66); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.62)"); c.fillStyle = v; c.fillRect(0, 0, W, H);
    const b = H * T.bar; c.fillStyle = "#000"; c.fillRect(0, 0, W, b); c.fillRect(0, H - b, W, b);
    if (s.title) { const a = ease(t / 0.6) * (1 - ease((t - 3.2) / 0.8)), g = c.createLinearGradient(0, 0, W * 0.5, 0); g.addColorStop(0, "rgba(0,0,0,0.75)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.globalAlpha = a; c.fillStyle = g; c.fillRect(0, b + H * 0.045, W * 0.5, H * 0.06); HUD.text(c, s.title, W * 0.06, b + H * 0.085, "#dfeaf8", 15 * Math.max(1, H / 600), "left", a); }
    if (cur) { const fs = Math.max(15, H * 0.029), w = Math.min(fs * 40, W * 0.76); c.font = HUD.F(fs, false); const L = wrap(c, cur[1], w - 36), h = 34 + L.length * (fs + 6), x = W / 2 - w / 2, y = H - b - h - 8, col = COL[cur[0]] || "#ffe14a"; c.globalAlpha = 0.84; c.fillStyle = "#050a14"; HUD.slant(c, x, y, w, h, 8); c.fill(); c.globalAlpha = 0.95; c.fillStyle = col; HUD.slant(c, x, y, 4, h, 8); c.fill(); HUD.text(c, cur[0], x + 20, y + 19, col, fs * 0.76); let n = S.n | 0; c.font = HUD.F(fs, false); c.textAlign = "left"; c.fillStyle = "#e9f0fa"; c.globalAlpha = 1; L.forEach((q, i) => { if (n > 0) c.fillText(q.slice(0, n), x + 20, y + 23 + fs + i * (fs + 6)); n -= q.length + 1; }); }
    HUD.text(c, S.down > 0.12 ? "SKIPPING" : "hold to skip", W - 16, b * 0.62, "#8399b0", 11, "right", 0.85); if (S.down > 0.12) { c.globalAlpha = 0.95; c.fillStyle = "#ffe14a"; c.fillRect(W - 96, b * 0.62 + 6, 80 * clamp(S.down / T.hold, 0, 1), 2.5); }
    const f = Math.max(1 - ease(t / T.fade), S.out ? ease(S.out / T.fade) : 0); if (f > 0) { c.globalAlpha = f; c.fillStyle = "#000"; c.fillRect(0, 0, W, H); } c.restore(); return true;
  }
  // the sound of it. A shot can say  music: "warm" (two strings), "cold" (one), "end" (the piece for the end of the act)   and  amb: "room", "holo", "rain" or ""
  const AMB = { mess: "room", lockers: "room", bay: "room", hall: "room", sim: "holo", brief: "holo", office: "room" }, mood = () => { const m = S.on && shot() && shot().music; return m && m !== "end" ? m : null; }, piece = () => (S.on && shot() && shot().music === "end" ? ["music_act_end", S.t] : [null, 0]);
  function amb() { const s = S.on && shot(), k = s ? (s.amb === undefined ? AMB[s.set] || "" : s.amb) : ""; if (k === S.amb) return; if (S.amb) SND.loop(S.amb, false); S.amb = k; if (k) SND.loop(k, true); }
  return { mood, piece, amb, T, S, SETS, FRONT, K: { X, glow, beam, poly, txt, stars, jet, h1, ease, clamp }, POSE, person, play, stop, next, seen, wants, draw, step, on: () => S.on };
})();
