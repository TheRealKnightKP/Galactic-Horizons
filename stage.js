// stage.js - how the scenes between missions look (V1.37.0). Module STG. cut.js plays them, this file has the rooms, the people, the light and the camera.
//
// The rooms are real 3D sets, built and lit in Blender (tools/scenes) and saved as one picture each, with holes where the windows are. Behind the hole is space, and it moves.
// Between the room and you stand the people. They are still black shapes until Franco draws them, but now they are lit by the room they are in.
//   layers    far things move less than near things when the camera moves (deep())
//   camera    a scene can say where to look for every line. If it does not, coverage() does what a film does: everybody, then who is talking, then both
//   people    a pose is a set of angles. When a line changes it, they move there. walk: [from x, to x, from second, to second]
// Units: the screen is 100 high, x = 0 is the middle. at3(x, y, z) turns a place in the 3D set (metres) into those units.
const STG = (function () {
  "use strict";
  const { X, glow, beam, poly, txt, stars, jet, h1, ease, clamp } = CUT.K, TAU = 6.2832, R = CUT.SETS, F = CUT.FRONT, P = CUT.POSE;
  const al = (c, a, f) => { const g = c.globalAlpha; c.globalAlpha = g * a; f(); c.globalAlpha = g; };
  // where each picture belongs: x, y, width, height in units. Cut to what is on it (tools/scenes/pack.py)
  const PL = /*PLATES*/{bay: [-120.0, -7.5, 240.0, 115.0],
    cradle: [-36.43, 17.38, 72.86, 74.17],
    crates: [-23.21, 79.05, 47.5, 12.86],
    mess: [-120.0, -7.5, 240.0, 115.0],
    mess_front: [-71.55, 79.88, 143.1, 22.38],
    brief: [-120.0, -7.5, 240.0, 115.0],
    lockers: [-120.0, -7.5, 240.0, 115.0],
    cockpit: [-120.0, -7.5, 240.0, 115.0],
    cockpit_front: [-120.0, 51.43, 240.0, 56.07],
    hall: [-120.0, -7.5, 240.0, 115.0],
    office: [-120.0, -7.5, 240.0, 115.0],
    roof: [-120.0, 13.69, 240.0, 93.81],
    sim: [-120.0, -7.5, 240.0, 115.0],
    simpod: [-41.07, 41.19, 72.62, 49.29],
    town: [-120.0, 24.52, 240.0, 82.98],
    town_dark: [-120.0, 24.76, 240.0, 82.74],
    shop: [-120.0, -7.5, 240.0, 115.0],
    bridge: [-120.0, -7.5, 240.0, 115.0]}/*END*/;
  const file = (n) => "set_" + n + ".webp", img = (n) => getImage(file(n)), ok = (im) => im.complete && im.naturalWidth > 0, soft = {};
  const at3 = (x, y, z) => { const k = 9 / (9 + (y || 0)); return [x * 26 * k, 50 - (z - 1.5385) * 26 * k, k]; };
  const cam = { x: 0, y: 50, z: 1 };

  // ── Layers ─────────────────────────────────────────────────
  // d: 1 moves with the people, less is further away, more is closer to you
  function deep(c, d, f) { c.save(); c.translate(cam.x * (1 - d), (cam.y - 50) * (1 - d) * 0.7); f(); c.restore(); }
  // a room. In a close-up it is out of focus: a small copy of it, drawn large
  function plate(c, n, d, o) {
    const im = img(n), r = PL[n]; if (!r || !ok(im)) return false; const [x, y, w, h] = r, dx = o && o.x || 0, dy = o && o.y || 0, b = o && o.sharp ? 0 : clamp((cam.z - 1.4) / 0.45, 0, 1); deep(c, d === undefined ? 0.88 : d, () => { if (b < 1) c.drawImage(im, x + dx, y + dy, w, h); if (b > 0) { const s = blurred(n, im); al(c, b, () => c.drawImage(s, x + dx, y + dy, w, h));
      for (let i = 0; i < 5; i++) { const n0 = (o && o.near || 88) - 6 + i * 2, k = (n0 - y) / h, hh = i < 4 ? 2 / h : 1 - k; if (k <= 0 || k >= 1) continue; al(c, b * (0.2 + i * 0.2), () => c.drawImage(im, 0, im.naturalHeight * k, im.naturalWidth, Math.max(1, im.naturalHeight * hh), x + dx, y + dy + h * k, w, h * hh)); } } }); return true;      // the floor under their feet is as near as they are, so it stays sharp
  }
  function blurred(n, im) {
    if (soft[n]) return soft[n]; const w = im.naturalWidth, h = im.naturalHeight, mk = (k) => { const v = document.createElement("canvas"); v.width = Math.max(2, Math.round(w / k)); v.height = Math.max(2, Math.round(h / k)); const q = v.getContext("2d"); q.imageSmoothingQuality = "high"; return [v, q]; };
    const [a, qa] = mk(3); qa.drawImage(im, 0, 0, a.width, a.height); const [b, qb] = mk(9); qb.drawImage(a, 0, 0, b.width, b.height); const [d, qd] = mk(4); qd.drawImage(b, 0, 0, d.width, d.height); return (soft[n] = d);
  }
  // a cone of light without an edge
  function cone(c, x0, w0, y0, x1, w1, y1, col, a) { for (let i = 0; i < 6; i++) { const k = 0.25 + i * 0.17; beam(c, [[x0 - w0 * k, y0], [x0 + w0 * k, y0], [x1 + w1 * k, y1], [x1 - w1 * k, y1]], col, a / 6); } }
  // the light of a window, a lamp... over a room that is already painted
  const dark = (c, W, a) => { if (a > 0) al(c, a, () => { c.fillStyle = "#010207"; c.fillRect(-W, -20, W * 2, 140); }); };
  // what is outside: sky, stars, clouds of gas, and a world
  const gas = {};
  function nebula(seed, a, b) {
    const k = seed + a + b; if (gas[k]) return gas[k]; const v = document.createElement("canvas"); v.width = 256; v.height = 128; const q = v.getContext("2d"); q.globalCompositeOperation = "lighter"; for (let i = 0; i < 70; i++) { const x = h1(i + seed) * 256, y = 64 + (h1(i * 3 + seed) - 0.5) * 100 * (0.4 + 0.6 * Math.sin(x / 256 * 3.1)), r = 12 + h1(i * 7 + seed) * 38, g = q.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 3 ? a : b); g.addColorStop(1, "rgba(0,0,0,0)"); q.globalAlpha = 0.05 + 0.07 * h1(i * 9); q.fillStyle = g; q.fillRect(x - r, y - r, r * 2, r * 2); } return (gas[k] = v);
  }
  function sky(c, W, n, y1, t, seed) { for (let i = 0; i < n; i++) { const x = (h1(i * 1.7 + seed) - 0.5) * W * 1.2, y = h1(i * 2.9 + seed) * y1, b = h1(i * 3.3 + seed), a = 0.3 + 0.7 * h1(i + seed) * (0.75 + 0.25 * Math.sin(t * 2 + i)); if (b > 0.9) glow(c, x, y, 0.9 + b * 0.6, i % 3 ? "#cfe0ff" : "#ffd9a8", a * 0.8); al(c, a, () => { c.fillStyle = i % 7 ? "#dbe8ff" : "#ffd9a8"; c.beginPath(); c.arc(x, y, (0.06 + 0.12 * b), 0, TAU); c.fill(); }); } }
  function space(c, W, t, o) {
    o = o || {}; deep(c, 0.25, () => { X(c, [[0, o.top || "#03060f"], [1, o.low || "#0b1a36"]], -W, -30, W * 2, 170); al(c, o.gas === undefined ? 0.8 : o.gas, () => c.drawImage(nebula(o.seed || 7, o.a || "#3f6cff", o.b || "#a05ad0"), -W * 0.8 - t * 0.12, -20, W * 1.7, 130)); sky(c, W * 1.15, 170, 110, t, o.seed || 44); });
    if (o.world !== 0) deep(c, 0.4, () => { const [x, y, r] = o.world || [W * 0.2, 88, 34]; glow(c, x, y - r * 0.2, r * 1.9, "#6fb0ff", 0.35); ART.titlePlanet(c, x, y, r); });
  }

  // ── People ─────────────────────────────────────────────────
  const act = new Map(), TINT = { GALIANT: "#7fc8ff", BADGER: "#f4f7ff", INSTRUCTOR: "#ffc079", MARIGOLD: "#ffdd7a", KID: "#b4f2d0", COMMAND: "#ffa695", GRAN: "#d3bdf0" };
  P.walk = { lean: 5, legs: [[0, 0], [0, 0]], arms: [[0, 0], [0, 0]], head: 0 };
  Object.assign(P, {
    arms:   { lean: 0, legs: [[9, 3], [-9, -9]], arms: [[28, 112], [22, 118]], head: 0 },                       // folded
    chin:   { lean: 6, legs: [[9, 3], [-8, -9]], arms: [[36, 166], [4, 62]], head: 7 },                       // thinking, a hand on the chin
    rub:    { lean: 8, legs: [[7, 3], [-7, -9]], arms: [[62, 176], [-10, 6]], head: 22 },                       // a hand behind the head
    reach:  { lean: 14, legs: [[18, 8], [-18, -20]], arms: [[74, 80], [-16, 8]], head: 0 },                     // hand on something in front
    open:   { lean: -2, legs: [[11, 5], [-10, -9]], arms: [[44, 74], [-34, -58]], head: -4 },                   // both arms out
    look:   { lean: -5, legs: [[7, 3], [-8, -9]], arms: [[-6, 6], [-14, 0]], head: -20 },                       // looking up at it
    salute: { lean: -1, legs: [[3, 1], [-3, -3]], arms: [[66, 168], [-4, 2]], head: 0 },
    kneel:  { lean: 12, sit: 1, legs: [[72, -14], [8, -84]], arms: [[38, 72], [20, 40]], head: 18 },
    work:   { lean: 22, legs: [[16, 6], [-14, -18]], arms: [[58, 92], [40, 80]], head: 14 },
    fly:    { lean: -9, sit: 1, legs: [[82, 34], [86, 30]], arms: [[40, 78], [34, 74]], head: -2 },             // in the cockpit
    fly2:   { lean: 3, sit: 1, legs: [[82, 34], [86, 30]], arms: [[46, 70], [36, 72]], head: 12 },              // leaning in, looking down
    fly3:   { lean: -14, sit: 1, legs: [[82, 34], [86, 30]], arms: [[14, 52], [34, 74]], head: -14 },           // looking out
    head:   { lean: 26, sit: 1, legs: [[86, 2], [80, -4]], arms: [[56, 150], [48, 146]], head: 36 },            // head in the hands
    eat:    { lean: 16, sit: 1, legs: [[84, 4], [80, -4]], arms: [[44, 104], [30, 66]], head: 18 },
    cheer:  { lean: -8, sit: 1, legs: [[84, 6], [80, -2]], arms: [[128, 150], [36, 60]], head: -10 },
  });
  const flat = (p) => [p.lean, ...p.legs[0], ...p.legs[1], ...p.arms[0], ...p.arms[1], p.head], sitting = (p) => !!p.sit;
  // the angles right now: on the way from the last pose to this one
  function pose(f, id, dt, t) {
    let a = act.get(id); const want = flat(P[f.pose] || P.stand); if (!a) act.set(id, a = { v: want.slice(), face: f.face || 1, talk: 0 }); const k = 1 - Math.exp(-dt * 7); a.v = a.v.map((v, i) => v + (want[i] - v) * k); a.talk += ((f.act ? 1 : 0) - a.talk) * (1 - Math.exp(-dt * 6));
    const v = a.v.slice(), T = t + (f.x || 0) * 0.7; v[0] += Math.sin(T * 0.8) * 0.7; v[9] += Math.sin(T * 0.55 + 1) * 1.6;      // nobody stands completely still
    if (f.go) { const s = Math.sin(f.go * 6.4), s2 = Math.sin(f.go * 6.4 + Math.PI), kn = (q) => Math.max(0, -Math.cos(f.go * 6.4 + (q ? Math.PI : 0))) * 46; v[0] = 5; v[1] = s * 27; v[2] = s * 27 - kn(0); v[3] = s2 * 27; v[4] = s2 * 27 - kn(1); v[5] = s2 * 24; v[6] = s2 * 24 + 22; v[7] = s * 24; v[8] = s * 24 + 18; }
    const g = a.talk; if (g > 0.01) { v[9] += Math.sin(T * 4.6) * 2.6 * g + Math.sin(T * 7.3) * 1.2 * g; if (!sitting(P[f.pose] || P.stand) || f.pose === "lounge") { v[5] += (16 + Math.sin(T * 3.1) * 12) * g * (f.pose === "back" || f.pose === "arms" ? 0 : 1); v[6] += (34 + Math.sin(T * 3.7 + 1) * 22) * g * (f.pose === "back" || f.pose === "arms" ? 0 : 1); } else v[6] += Math.sin(T * 3.4) * 9 * g; } return { v, sit: (P[f.pose] || P.stand).sit };
  }
  const D = Math.PI / 180, limb = (c, x1, y1, r1, x2, y2, r2) => { const a = Math.atan2(y2 - y1, x2 - x1), nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2); c.beginPath(); c.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2); c.lineTo(x2 - nx * r2, y2 - ny * r2); c.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2); c.closePath(); c.fill(); }, dir = (x, y, a, l) => [x + Math.sin(a * D) * l, y + Math.cos(a * D) * l];
  // the shape of a person, all in one colour. line: draws the seams on it instead
  function shape(c, f, A, t, line, part) {
    const v = A.v, H = f.h || 44, kid = f.kid, hd = H * (kid ? 0.158 : 0.118), big = f.who === "BADGER" ? 1.12 : f.who === "MARIGOLD" ? 0.92 : 1, br = Math.sin(t * 1.5 + (f.x || 0)) * 0.5, L1 = H * (kid ? 0.21 : 0.25), L2 = H * (kid ? 0.2 : 0.24), A1 = H * 0.168, A2 = H * 0.15, TR = H * (kid ? 0.29 : 0.305), w = H * 0.050 * big;
    const hy = A.sit ? 0 : -(L1 * Math.max(Math.cos(v[1] * D), Math.cos(v[3] * D)) + L2 * Math.max(Math.cos(v[2] * D), Math.cos(v[4] * D))) * 0.99 - w * 0.5, ln = (v[0] + br * 0.4) * D, sx = Math.sin(ln) * TR, sy = hy - Math.cos(ln) * TR - br * H * 0.0015, px = Math.cos(ln), py = Math.sin(ln);
    const leg = (a, b, far) => { const k = dir(far ? w * 0.25 : -w * 0.1, hy, a, L1), n = dir(k[0], k[1], b, L2); if (line) return; limb(c, far ? w * 0.25 : -w * 0.1, hy, w * 1.36, k[0], k[1], w * 0.98); limb(c, k[0], k[1], w * 0.98, n[0], n[1], w * 0.74); { const m = 0.62; limb(c, k[0] + (n[0] - k[0]) * m, k[1] + (n[1] - k[1]) * m, w * 1.02, n[0], n[1], w * 0.92); } limb(c, n[0] - w * 0.25, n[1] + w * 0.3, w * 0.82, n[0] + w * 1.95, n[1] + w * 0.68, w * 0.44); };      // boots
    const arm = (a, b, far) => { const s0 = [sx + (far ? 0.5 : -0.5) * w, sy + w * 0.95], e = dir(s0[0], s0[1], a + br, A1), n = dir(e[0], e[1], b + br, A2 * 0.86); if (line) return;
      limb(c, s0[0], s0[1], w * 1.08, e[0], e[1], w * 0.74); limb(c, e[0], e[1], w * 0.80, n[0], n[1], w * 0.55); limb(c, e[0] + (n[0] - e[0]) * 0.80, e[1] + (n[1] - e[1]) * 0.80, w * 0.66, n[0], n[1], w * 0.68); hand(n[0], n[1], b + br, f.pose === "point" && !far ? 1 : 0); };
    // a hand: palm, fingers a little bent, a thumb. fist 1 = one finger out
    const hand = (x, y, a, point) => { c.save(); c.translate(x, y); c.rotate(-a * D); c.scale(w, w); c.beginPath(); c.moveTo(-0.44, -0.2); c.bezierCurveTo(-0.62, 0.5, -0.56, 0.95, -0.44, 1.2);
      if (point) { c.lineTo(-0.38, 2.25); c.quadraticCurveTo(-0.22, 2.5, -0.06, 2.25); c.lineTo(0.0, 1.3); c.bezierCurveTo(0.5, 1.5, 0.72, 1.1, 0.5, 0.7); } else { c.bezierCurveTo(-0.42, 1.7, -0.18, 2.1, 0.02, 2.12); c.quadraticCurveTo(0.12, 2.02, 0.08, 1.86); c.quadraticCurveTo(0.26, 1.98, 0.32, 1.78); c.quadraticCurveTo(0.34, 1.5, 0.40, 1.1); }
      c.bezierCurveTo(0.52, 0.6, 0.48, 0.2, 0.44, -0.2); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0.30, 0.15); c.bezierCurveTo(0.72, 0.4, 0.86, 0.85, 0.80, 1.22); c.quadraticCurveTo(0.68, 1.36, 0.56, 1.18); c.bezierCurveTo(0.52, 0.95, 0.42, 0.85, 0.2, 0.8); c.closePath(); c.fill(); c.restore(); };
    if (part) { arm(v[5], v[6]); return; }
    arm(v[7], v[8], true); leg(v[3], v[4], true); leg(v[1], v[2]);
    const S0 = w * 2.0 * (f.coat ? 1.1 : 1), Hp = w * (f.coat ? 1.95 : 1.62);
    if (line) { c.beginPath(); c.moveTo(-w * 1.5, hy - H * 0.018); c.quadraticCurveTo(0, hy - H * 0.004, w * 1.6, hy - H * 0.02); c.stroke(); }
    else {
      c.beginPath(); c.moveTo(sx - px * S0, sy - py * S0 + w * 0.7); c.quadraticCurveTo(sx - px * S0 * 0.8, sy - py * S0 - w * 0.7, sx - w * 0.3, sy - w * 1.05); c.quadraticCurveTo(sx + px * S0 * 0.7, sy + py * S0 - w * 0.75, sx + px * S0 * 0.92, sy + py * S0 + w * 0.6); c.quadraticCurveTo(sx * 0.5 + w * 1.95, (hy + sy) / 2, Hp, hy + w * 0.5); c.lineTo(-Hp, hy + w * 0.5); c.quadraticCurveTo(sx * 0.5 - w * 1.85, (hy + sy) / 2, sx - px * S0, sy - py * S0 + w * 0.7); c.fill();
      if (!A.sit) { c.beginPath(); c.moveTo(-w * 1.62, hy - H * 0.07); c.quadraticCurveTo(-w * 1.9, hy, -w * 1.72, hy + w * 0.62); c.lineTo(w * 1.72, hy + w * 0.5); c.quadraticCurveTo(w * 1.85, hy, w * 1.62, hy - H * 0.07); c.closePath(); c.fill(); }      // the edge of the jacket
      if (f.coat && !A.sit) { const sw = Math.sin(t * 1.1 + (f.x || 0)) * w * 0.15; c.beginPath(); c.moveTo(-w * 1.95, hy - H * 0.06); c.lineTo(w * 1.95, hy - H * 0.06); c.quadraticCurveTo(w * 2.3, hy + L1 * 0.4, w * 2.1 + sw, hy + L1 * 0.95); c.lineTo(-w * 2.8 + sw, hy + L1 * 1.02); c.quadraticCurveTo(-w * 2.5, hy + L1 * 0.4, -w * 1.95, hy - H * 0.06); c.fill(); }
      if (f.who === "GALIANT" || f.who === "BADGER") { c.beginPath(); c.moveTo(sx - w * 1.35, sy - w * 0.35); c.lineTo(sx - w * 0.95, sy - w * 1.75); c.lineTo(sx + w * 1.0, sy - w * 1.55); c.lineTo(sx + w * 1.15, sy - w * 0.2); c.closePath(); c.fill(); }      // a collar
    }
    arm(v[5], v[6]);
    const ha = (v[9] + br) * D, nx = sx + Math.sin(ln * 0.6) * H * 0.02 + w * 0.15, ny = sy - w * 0.5, hx = nx + Math.sin(ha + ln * 0.4) * hd * 1.0, hY = ny - Math.cos(ha + ln * 0.4) * hd * 1.06; if (!line) limb(c, nx, ny + w * 0.4, w * 0.78, hx - hd * 0.06, hY + hd * 0.1, w * 0.68);
    c.save(); c.translate(hx, hY); c.rotate(ha); c.scale(hd / 10, hd / 10);
    if (line) { c.lineWidth *= 10 / hd; c.beginPath(); c.moveTo(-3.6, 3.6); c.quadraticCurveTo(-1.6, 1.2, -2.6, -1.4); if (f.who === "INSTRUCTOR" || f.who === "COMMAND") { c.moveTo(-7.6, -6); c.lineTo(7, -6.4); } c.stroke(); c.restore(); return; }
    c.beginPath(); c.moveTo(-6.2, -1); c.bezierCurveTo(-6.6, -7.8, 5.4, -9, 5.8, -2.4); c.quadraticCurveTo(5.7, -1.3, 6.1, -0.5); c.lineTo(7.4, 1.6); c.quadraticCurveTo(7.3, 2.3, 6.2, 2.4); c.lineTo(6.4, 3.3); c.lineTo(6.0, 3.9); c.bezierCurveTo(6.2, 6.4, 3.8, 7.6, 1.8, 7.0); c.bezierCurveTo(-1.8, 6.4, -3, 5.6, -4.2, 4.4); c.closePath(); c.fill();
    if (f.who === "BADGER") { const q = Math.sin(t * 2.1) * 0.25; c.beginPath(); c.moveTo(-6, 4.6); for (const [x, y] of [[-9.6, 4.2], [-7.4, 1.4], [-11.4, -1.0], [-7.8, -2.8], [-10.8, -6.6], [-6.2, -6.4], [-7.4, -11.2], [-2.6, -8.4], [-1.6, -13], [1.8, -8.8], [5.2, -11.6], [5.2, -6.8], [9.2, -6.6], [6, -2.6]]) c.lineTo(x + q * (y < -5 ? 1 : 0), y); c.closePath(); c.fill(); }
    else if (f.who === "INSTRUCTOR" || f.who === "COMMAND") { c.beginPath(); c.moveTo(-7.4, -4.4); c.lineTo(-8.2, -9); c.quadraticCurveTo(0, -13.4, 7.4, -9.8); c.lineTo(6.9, -5.4); c.lineTo(11.8, -3.2); c.lineTo(6, -3.5); c.closePath(); c.fill(); }
    else if (f.who === "MARIGOLD" || f.who === "GRAN") { c.beginPath(); c.moveTo(-5, 6); c.bezierCurveTo(-9.4, 2, -8.6, -9, -0.6, -9.6); c.bezierCurveTo(5, -9.8, 7, -6, 6.6, -3); c.lineTo(3, -5); c.lineTo(-2, 0); c.closePath(); c.fill(); c.beginPath(); c.arc(-7.4, -7.4, 4.1, 0, TAU); c.fill(); }
    else if (f.hat === 1) { c.beginPath(); c.ellipse(0, -5.6, 8, 4.4, 0, 0, TAU); c.fill(); } else if (f.hat === 2) { c.beginPath(); c.moveTo(-6, 7); c.bezierCurveTo(-13, 6, -11, -11, 0, -11); c.bezierCurveTo(8, -11, 9, -4, 7, -2); c.lineTo(0, 0); c.closePath(); c.fill(); } else if (f.hat === 3) { }
    else { c.beginPath(); c.moveTo(-5.4, 5); c.bezierCurveTo(-9.8, 2.4, -9.2, -8.8, -1.4, -9.9); c.bezierCurveTo(4.4, -10.8, 8.6, -7.4, 7.6, -2.8); c.lineTo(5.6, -5); c.lineTo(4.8, -1.9); c.lineTo(2.6, -4.6); c.lineTo(-1.4, -1.8); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-2, -9); c.quadraticCurveTo(-6, -12, -8.6, -9.4); c.quadraticCurveTo(-7, -9, -6, -7); c.closePath(); c.fill(); }
    c.restore();
  }
  // one scratch picture for everybody: the shape, then the light on it
  const sc = [0, 1, 2].map(() => { const v = document.createElement("canvas"); v.width = v.height = 8; return { v, q: v.getContext("2d") }; }), sm = [0, 1].map(() => { const v = document.createElement("canvas"); v.width = v.height = 4; return { v, q: v.getContext("2d") }; });
  // each of them is painted 30 times a second at most, and the picture is moved and scaled in between: people move slowly, and it halves the work
  const held = new Map();
  function person(c, f, t, li, dt) {
    const id = f.who + (f.id || "") + (f.who === "FOLK" ? f.x : ""), face = f.face || 1; let x = f.x, go = 0; if (f.walk) { const [a, b, t0, t1] = f.walk, k = clamp((t - t0) / (t1 - t0), 0, 1); x = a + (b - a) * k; if (k > 0 && k < 1) go = (t - t0) * 0.78 + 0.01; }
    const g = Object.assign({}, f, { act: li === f.who, go }), A = pose(g, id, dt || 0.016, t), H = f.h || 44, had = held.get(id), lt = f.light === undefined ? 1 : f.light, col = f.rim || TINT[f.who] || "#8fb4d8", back = f.back || "#33538a", z = Math.min(CUT.S.z || 1, 26), pad = H * 0.42, w = H * 1.7, h = H * 1.42, up = A.sit ? H * 0.72 : H * 1.12, W = Math.ceil(w * z), Q = Math.ceil(h * z);
    const X0 = x - w * 0.5, Y0 = f.y - up, under = () => { if (A.sit) return; al(c, 0.55, () => { const gr = c.createRadialGradient(x, 0, 0, x, 0, H * 0.24); gr.addColorStop(0, "#000"); gr.addColorStop(1, "rgba(0,0,0,0)"); c.save(); c.translate(0, f.y + 0.3); c.scale(1, 0.16); c.fillStyle = gr; c.fillRect(x - H * 0.3, -H * 0.3, H * 0.6, H * 0.6); c.restore(); }); };
    if (W < 4 || W > 3000 || window.GH_FAST) return; if (had && had.k === CUT.S.id + CUT.S.i + (f.pose || "") + face + H + (f.rim || "") && t >= had.t && t - had.t < 0.032 && Math.abs(z / had.z - 1) < 0.12) { under(); shine(c, had.v, had.W, had.Q); c.drawImage(had.v, 0, 0, had.W, had.Q, X0, Y0, w, h); return; }
    function shine(c, v, W, Q) { if (!A.sit && f.shine !== 0) al(c, 0.16, () => { c.save(); c.translate(0, f.y * 2 + 1.2); c.scale(1, -1); c.drawImage(v, 0, 0, W, Q, X0, Y0, w, h); c.restore(); }); }
    for (const s of sc) { if (s.v.width < W || s.v.height < Q) { s.v.width = Math.max(s.v.width, W); s.v.height = Math.max(s.v.height, Q); } s.q.setTransform(1, 0, 0, 1, 0, 0); s.q.globalAlpha = 1; s.q.globalCompositeOperation = "source-over"; s.q.clearRect(0, 0, W + 2, Q + 2); }
    const [m, r, o] = sc, put = (q) => q.setTransform(z * face, 0, 0, z, w * 0.5 * z, up * z); put(m.q); m.q.fillStyle = "#000"; m.q.strokeStyle = "#000"; shape(m.q, g, A, t);
    // the light from in front (rim colour) and a colder one from behind, each fading into the body
    const small = (n, k) => { const s = sm[n], w1 = Math.max(2, Math.ceil(W / k)), h1_ = Math.max(2, Math.ceil(Q / k)); if (s.v.width < w1 || s.v.height < h1_) { s.v.width = Math.max(s.v.width, w1); s.v.height = Math.max(s.v.height, h1_); } s.q.globalCompositeOperation = "copy"; s.q.imageSmoothingQuality = "medium"; s.q.drawImage(m.v, 0, 0, W, Q, 0, 0, w1, h1_); return [s.v, w1, h1_]; }, soften = () => { B1 = small(0, Math.max(2, z * H * 0.012)); B2 = small(1, Math.max(3, z * H * 0.03)); }; let B1, B2; soften();
    const rim = (color, dx, dy, d1, d2, bright) => { const q = r.q; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "copy"; q.globalAlpha = 1; q.drawImage(m.v, 0, 0, W, Q, 0, 0, W, Q); q.globalCompositeOperation = "source-in"; const gr = q.createLinearGradient(0, 0, 0, Q); gr.addColorStop(0, color); gr.addColorStop(0.7, color); gr.addColorStop(1, "rgba(0,0,0,0)"); q.fillStyle = gr; q.fillRect(0, 0, W, Q); q.globalCompositeOperation = "destination-out"; for (const [b, k, a] of [[B1, d1, 0.82], [B2, d2, 0.9], [B2, d2 * 1.7, 0.8]]) { q.globalAlpha = a; q.drawImage(b[0], 0, 0, b[1], b[2], -dx * k * z, dy * k * z, W, Q); } o.q.globalCompositeOperation = "source-atop"; o.q.globalAlpha = bright; o.q.drawImage(r.v, 0, 0, W, Q, 0, 0, W, Q); };
    o.q.setTransform(1, 0, 0, 1, 0, 0); o.q.drawImage(m.v, 0, 0, W, Q, 0, 0, W, Q); o.q.globalCompositeOperation = "source-in"; { const gr = o.q.createLinearGradient(0, Q * 0.05, 0, Q * 0.86); gr.addColorStop(0, f.kid ? "#141b29" : "#121825"); gr.addColorStop(0.55, "#0a0e17"); gr.addColorStop(1, "#04060a"); o.q.fillStyle = gr; } o.q.fillRect(0, 0, W, Q);
    { o.q.globalCompositeOperation = "source-atop"; put(o.q); o.q.lineCap = "round"; o.q.lineWidth = H * 0.009; o.q.strokeStyle = col; o.q.globalAlpha = 0.10; shape(o.q, g, A, t, true); o.q.setTransform(1, 0, 0, 1, 0, 0); }
    rim(back, -lt, 0.2, H * 0.010, H * 0.022, 0.6); rim(col, lt, 0.45, H * 0.012, H * 0.030, f.dim || 1);
    if (z * H > 60) {      // the near arm again, on its own, so you can see it in front of the body
      m.q.setTransform(1, 0, 0, 1, 0, 0); m.q.clearRect(0, 0, W + 2, Q + 2); put(m.q); m.q.fillStyle = "#000"; shape(m.q, g, A, t, false, 1); const q = r.q; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "copy"; q.globalAlpha = 1; q.drawImage(m.v, 0, 0, W, Q, 0, 0, W, Q); q.globalCompositeOperation = "source-in"; q.fillStyle = "#0b101b"; q.fillRect(0, 0, W, Q); o.q.globalCompositeOperation = "source-atop"; o.q.globalAlpha = 0.9; o.q.drawImage(r.v, 0, 0, W, Q, 0, 0, W, Q); soften(); rim(back, -lt, 0.2, H * 0.008, H * 0.016, 0.35); rim(col, lt, 0.5, H * 0.009, H * 0.022, 0.62 * (f.dim || 1));
    }
    let q = had; if (!q) { if (held.size > 15) held.clear(); const v = document.createElement("canvas"); held.set(id, q = { v, q: v.getContext("2d") }); } if (q.v.width < W || q.v.height < Q) { q.v.width = Math.max(q.v.width, W); q.v.height = Math.max(q.v.height, Q); } q.q.globalCompositeOperation = "copy"; q.q.drawImage(o.v, 0, 0, W, Q, 0, 0, W, Q); Object.assign(q, { W, Q, z, t, k: CUT.S.id + CUT.S.i + (f.pose || "") + face + H + (f.rim || "") });
    under(); shine(c, q.v, W, Q); c.drawImage(q.v, 0, 0, W, Q, X0, Y0, w, h);
  }
  const headOf = (f, t) => { const x = f.walk ? f.walk[1] : f.x, p = P[f.pose] || P.stand; return [x + (f.face || 1) * (p.sit ? 3 : 1), f.y - (f.h || 44) * (p.sit ? 0.44 : 0.93)]; };

  // ── The camera ─────────────────────────────────────────────
  // what a film does when nobody says otherwise. Returns [x, y, zoom] for line i
  function coverage(s, i) {
    const l = s.lines || [], q = l[i], d = q && q[2]; if (d && d.cam) return d.cam; if (!q || s.still || (s.cast || []).length < 1) return null; const who = (s.cast || []).find(f => f.who === q[0]), n = (s.cast || []).filter(f => f.who !== "FOLK").length; if (i === 0 && !(d && d.close)) return null;
    if (!who) return null; const same = i > 0 && l[i - 1][0] === q[0], close = d && d.close || (n > 1 ? !same && i % 4 !== 3 || q[1].length > 74 : i % 2 === 1); if (!close) { const a = (s.cast || []).filter(f => f.who !== "FOLK").map(f => headOf(f)), x = a.reduce((v, p) => v + p[0], 0) / a.length, y = a.reduce((v, p) => v + p[1], 0) / a.length; return [x, y + 13, n > 1 ? 1.42 : 1.5]; }
    const [x, y] = headOf(who), z = who.kid ? 2.5 : d && d.close > 1 ? d.close : 2.05; return [x + (who.face || 1) * 9 / (z / 2), y + 8 / (z / 2), z];
  }
  const S = { li: -2, i: -1, id: "", a: [0, 50, 1], b: [0, 50, 1], t0: 0, dur: 6 };
  // where the camera is now. A new line with its own place is a cut, and then it creeps closer
  function look(s, t, li, end, W) {
    const cs = CUT.S; if (S.id !== cs.id + cs.i || cs.plays !== S.p) { S.id = cs.id + cs.i; S.p = cs.plays; S.li = -2; const m = s.cam || [0, 50, 1, 0, 50, 1.05]; S.a = m.slice(0, 3); S.b = m.slice(3, 6); S.t0 = 0; S.dur = Math.max(3, end); S.base = 1; }
    if (li !== S.li && li >= 0) { S.li = li; const c = coverage(s, li); if (c) { S.a = c.slice(0, 3); S.b = c.length > 3 ? c.slice(3, 6) : [c[0], c[1] - 0.6, c[2] * 1.055]; S.t0 = t; const q = (s.lines[li] || ["", ""])[1]; S.dur = 2.4 + q.length * 0.06; S.base = 0; } else if (!S.base) { const m = s.cam || [0, 50, 1, 0, 50, 1.05]; S.a = m.slice(0, 3); S.b = m.slice(3, 6); S.t0 = t; S.dur = 6; S.base = 1; } }
    const k = ease((t - S.t0) / S.dur), v = S.a.map((q, i) => q + (S.b[i] - q) * k), hand = 0.16 / v[2]; v[0] += Math.sin(t * 0.7) * hand + Math.sin(t * 1.9) * hand * 0.3; v[1] += Math.sin(t * 0.9 + 1) * hand * 0.8;
    v[2] = Math.max(v[2], 1.02, W / 236); const mx = Math.max(0, (120 - W / 2 / v[2]) / 0.9 - 0.5); v[0] = clamp(v[0], -mx, mx); v[1] = clamp(v[1], 47 / v[2] - 4, 105 - 53 / v[2]); cam.x = v[0]; cam.y = v[1]; cam.z = v[2]; return v;
  }

  // ── In the air ─────────────────────────────────────────────
  let grainTile = null; function grain(c, W, H, t) { if (!grainTile) { grainTile = document.createElement("canvas"); grainTile.width = grainTile.height = 160; const q = grainTile.getContext("2d"), d = q.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 20; } q.putImageData(d, 0, 0); } if (gameSettings.quality === "low") return; const n = (t * 14) | 0; if (!grainTile.p) { const b = document.createElement("canvas"); b.width = b.height = 640; const q = b.getContext("2d"); for (let y = 0; y < 640; y += 160) for (let x = 0; x < 640; x += 160) q.drawImage(grainTile, x, y); grainTile.p = b; } const ox = -(h1(n) * 160 | 0), oy = -(h1(n * 3) * 160 | 0); c.globalAlpha = 0.5; c.imageSmoothingEnabled = false; for (let y = oy; y < H; y += 640) for (let x = ox; x < W; x += 640) c.drawImage(grainTile.p, x, y); c.imageSmoothingEnabled = true; c.globalAlpha = 1; }
  function motes(c, W, t, col, n) { for (let i = 0; i < (n || 26); i++) { const x = ((h1(i) * W * 1.3 + t * (0.5 + h1(i * 5)) + Math.sin(t * 0.4 + i) * 3) % (W * 1.3)) - W * 0.65, y = 12 + ((h1(i * 3) * 80 - t * (0.25 + h1(i * 7) * 0.5)) % 80 + 80) % 80, d = 1.05 + h1(i * 11) * 0.5; deep(c, d, () => glow(c, x, y, 0.35 + h1(i * 9) * 0.5, col, 0.22 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.8 + i * 2)))); } }

  // ── The rooms ──────────────────────────────────────────────
  R.bay = (c, W, t, s) => {
    space(c, W, t, { world: [W * 0.16, 74, 25], seed: 44 }); deep(c, 0.8, () => al(c, 0.10 + 0.03 * Math.sin(t * 3), () => { c.fillStyle = "#5ab8ff"; c.fillRect(-W, -10, W * 2, 100); }));
    if (s.traffic !== 0) deep(c, 0.6, () => { const p = (t * 0.05 + (s.traffic || 0.2)) % 1; jet(c, "bayT", "Starlight", W * (0.5 - p), 26 + Math.sin(p * 5) * 3, 7, Math.PI, t, { fire: 0.8 }); });
    plate(c, "bay"); for (const k of [-1, 1]) if (Math.sin(t * 2.6 + k) > 0.3) deep(c, 0.88, () => glow(c, k * 71, 12, 3, "#ff4a3a", 0.9));
    for (const [n, x, L, o] of s.ships || []) ship(c, n, x, L, t, o || {}); if (s.parts) s.parts(c, W, t); motes(c, W, t, "#9fd0ff", 20);
  };
  const docks = {}; function dock(n) {
    if (docks[n]) return docks[n]; const im = getImage(n === "Badger" ? "Badger.png" : SHIPS[n].image); if (!ok(im)) return null; const m3 = MDL.has && MDL.has(n), N = 1100, v = document.createElement("canvas"); v.width = v.height = N; const q = v.getContext("2d"); q.translate(N / 2, N / 2); q.imageSmoothingQuality = "high"; if (!SKIN.doll(q, "dock" + n, im, n, 0, 0, N * 0.92, -Math.PI / 2, 1, { fire: 0, speed: 0 })) return null; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "source-atop";
    const g = q.createLinearGradient(0, 0, 0, N); g.addColorStop(0, "rgba(16,34,78,0.10)"); g.addColorStop(0.55, "rgba(10,22,52,0.34)"); g.addColorStop(1, "rgba(4,9,24,0.66)"); q.fillStyle = g; q.fillRect(0, 0, N, N); const h = q.createLinearGradient(0, 0, N, 0); h.addColorStop(0, "rgba(0,0,8,0.38)"); h.addColorStop(0.3, "rgba(0,0,0,0)"); h.addColorStop(0.7, "rgba(0,0,0,0)"); h.addColorStop(1, "rgba(0,0,8,0.38)"); q.fillStyle = h; q.fillRect(0, 0, N, N); const mk = (k) => { const w = document.createElement("canvas"); w.width = w.height = Math.round(N / k); return [w, w.getContext("2d")]; }, [a, qa] = mk(4), [b, qb] = mk(3); qa.imageSmoothingQuality = qb.imageSmoothingQuality = "high"; qa.drawImage(v, 0, 0, a.width, a.width); qb.drawImage(a, 0, 0, b.width, b.width); return (docks[n] = [v, b]);
  }
  // a ship on its cradle, nose up. L: how long. half: only up to there (it is being built)
  function ship(c, n, x, L, t, o) {
    const y = 78 - L * 0.52; deep(c, 0.94, () => { cone(c, x, 5, -12, x, 24, 80, "#cfe6ff", 0.10); al(c, 0.75, () => { const g = c.createRadialGradient(x, 0, 0, x, 0, L * 0.5); g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); c.save(); c.translate(0, 80); c.scale(1, 0.13); c.fillStyle = g; c.fillRect(x - L, -L, L * 2, L * 2); c.restore(); }); });
    const k = L / 60; { const im = img("cradle"), r = PL.cradle; if (r && ok(im)) deep(c, 0.94, () => { c.save(); c.translate(x, 80); c.scale(k * 1.03, k * 1.03); c.translate(0, -88); c.drawImage(im, r[0], r[1], r[2], r[3]); c.restore(); }); }
    deep(c, 0.95, () => { const D2 = dock(n), w = L / 0.92, b = clamp((cam.z - 1.35) / 0.5, 0, 0.85); if (D2) al(c, o.alpha === undefined ? 1 : o.alpha, () => { c.drawImage(D2[0], x - w / 2, y - w / 2, w, w); if (b > 0) al(c, b, () => c.drawImage(D2[1], x - w / 2, y - w / 2, w, w)); al(c, 0.12, () => { c.save(); c.translate(0, 161); c.scale(1, -1); c.drawImage(D2[1], x - w / 2, y - w / 2, w, w); c.restore(); }); }); if (!o.off) glow(c, x, 79, L * 0.42, "#5aa8ff", 0.2); });
  }
  const past = (t, s) => (s.shade ? clamp((t - s.shade) / 6.5, 0, 1) : 0), dim = (t, s) => { const k = past(t, s); return k > 0.3 && k < 0.75 ? (Math.sin(t * 41) * Math.sin(t * 23) > 0.1 ? 0.35 : 0.8) : 1; };
  R.mess = (c, W, t, s) => {
    space(c, W, t, { world: [44, 62, 17], seed: 71, gas: 0.6 }); const k = past(t, s); if (k > 0 && k < 1) { const v = shadeOf("Dreadnaught1.png"); if (v) deep(c, 0.45, () => { const w = 96, x = 100 - k * 190; c.drawImage(v, x - w / 2, 33 - w * 0.375, w, w * 0.75); glow(c, x - w * 0.3, 31, 8, "#ff4a20", 0.4 + 0.15 * Math.sin(t * 6)); }); }
    plate(c, "mess"); const L = (s.night ? 0.42 : 1) * dim(t, s); deep(c, 0.88, () => { const [x, y] = at3(-4.2, 4.8, 2.55); txt(c, "TODAY", x, y - 6.6, "#ffd9a0", 3.4, "center", L); (s.menu || ["SOUP"]).forEach((m, i) => { const Y = y - 0.6 + i * 5.2, no = m[0] === "-", v = no ? m.slice(1) : m; txt(c, v, x, Y, no ? "#8a7d6c" : "#f4efe4", 3.7, "center", L); if (no) { c.strokeStyle = "#ff6a55"; c.lineWidth = 0.45; const w = v.length * 1.15; c.beginPath(); c.moveTo(x - w, Y - 1.0); c.lineTo(x + w, Y - 1.5); c.stroke(); } }); });
    dark(c, W, (1 - L) * 0.72); if (s.night) deep(c, 0.95, () => { const [x, y] = at3(0, 0.2, 3.1); glow(c, x, y, 26, "#ffb860", 0.55); cone(c, x, 5, y, x, 36, 100, "#ffb860", 0.20); }); motes(c, W, t, "#ffd9a0", 18);
  };
  const shades = {}; function shadeOf(f, col) { const k = f + (col || ""); if (shades[k]) return shades[k]; const im = getImage(f); if (!ok(im)) return null; const v = document.createElement("canvas"); v.width = 512; v.height = Math.round(512 * im.naturalHeight / im.naturalWidth); const q = v.getContext("2d"); q.drawImage(im, 0, 0, v.width, v.height); q.globalCompositeOperation = "source-in"; q.fillStyle = col || "#03050d"; q.fillRect(0, 0, v.width, v.height); return (shades[k] = v); }
  const bowl = (c, x, y, t, col) => { { const g = c.createLinearGradient(x - 4, 0, x + 4, 0); g.addColorStop(0, "#9aa5b3"); g.addColorStop(0.35, "#5d6774"); g.addColorStop(1, "#1d222a"); c.fillStyle = g; } c.beginPath(); c.moveTo(x - 4.2, y - 3.2); c.quadraticCurveTo(x - 3.4, y, x - 1.6, y); c.lineTo(x + 1.6, y); c.quadraticCurveTo(x + 3.4, y, x + 4.2, y - 3.2); c.closePath(); c.fill(); c.fillStyle = col || "#e8953a"; c.beginPath(); c.ellipse(x, y - 3.2, 4.1, 0.6, 0, 0, TAU); c.fill(); if (t) for (let i = 0; i < 4; i++) { const u = (t * 0.2 + i / 4 + 1) % 1; glow(c, x - 1.4 + i + Math.sin(u * 7 + i) * 1.2, y - 4 - u * 12, 1.6 + u * 3, "#e0d0b8", 0.2 * (1 - u)); } };
  const mug = (c, x, y) => { { const g = c.createLinearGradient(x - 1.7, 0, x + 1.7, 0); g.addColorStop(0, "#d3dce6"); g.addColorStop(0.4, "#8592a2"); g.addColorStop(1, "#262d36"); c.fillStyle = g; } c.fillRect(x - 1.7, y - 4.4, 3.4, 4.4); c.strokeStyle = "#7d8a9a"; c.lineWidth = 0.7; c.beginPath(); c.arc(x + 2, y - 2.3, 1.3, -1.4, 1.4); c.stroke(); };
  F.mess = (c, W, t, s) => {
    const y = 80.4; deep(c, 1.0, () => {
      if (s.food === "empty") { bowl(c, -4.6, y, 0, "#20242b"); bowl(c, 5.4, y, 0, "#20242b"); } else if (s.food === "bowl") { bowl(c, -4.6, y, t); bowl(c, 5.4, y, t); } else if (s.food === "one") { bowl(c, -8, y, 0); bowl(c, 8, y, t); } else if (s.food === "mug") { mug(c, -3.6, y); mug(c, 3.4, y); }
      if (s.cans) { const can = (x, y0, h) => { X(c, [[0, "#c9d2dc"], [0.14, "#8b1f24"], [0.86, "#5a1115"], [1, "#a9b2bc"]], x - 1.9, y0 - h, 3.8, h); al(c, 0.3, () => { c.fillStyle = "#fff"; c.fillRect(x - 1.3, y0 - h, 0.5, h); c.fillStyle = "#000"; c.fillRect(x + 0.9, y0 - h, 1.0, h); }); }; for (let i = 0; i < 6; i++) { const x = -17 + i * 7; can(x, y, 5.4); if (i % 2) can(x, y - 5.4, 5.4); } for (const [i, col] of [[0, "#8dff70"], [1, "#e8ffe0"]]) { c.fillStyle = col; c.beginPath(); c.arc(-13.5 + (i ? 7 : 0) + Math.sin(t * 1.4 + i) * 0.5, y - 0.9, 0.95, 0, TAU); c.fill(); } }
    }); deep(c, 1.02, () => { X(c, [[0, "#15100e"], [0.25, "#0c0a0b"], [1, "#040406"]], -61, 83.5, 122, 40); c.fillStyle = "#000"; for (let i = 0; i < 9; i++) al(c, 0.5, () => c.fillRect(-61 + i * 15.2, 84, 0.4, 40)); }); plate(c, "mess_front", 1.02, { sharp: 1 }); if (s.night) deep(c, 1.02, () => al(c, 0.45, () => { c.fillStyle = "#010207"; c.fillRect(-W, 84, W * 2, 40); })); dark(c, W, (1 - dim(t, s)) * 0.5);
  };

  // ── Over the table ── a picture made of light. holo: what is on it
  const lights = {}; function light(f, col) { const k = f + col; if (lights[k]) return lights[k]; const im = getImage(f); if (!ok(im)) return null; const fr = f === "Snuffer3D.webp" ? [0, 0, 900, 900] : [0, 0, im.naturalWidth, im.naturalHeight], v = document.createElement("canvas"); v.width = 420; v.height = Math.round(420 * fr[3] / fr[2]); const q = v.getContext("2d"); q.drawImage(im, ...fr, 0, 0, v.width, v.height); q.globalCompositeOperation = "source-atop"; q.globalAlpha = 0.62; q.fillStyle = col; q.fillRect(0, 0, v.width, v.height); q.globalAlpha = 0.42; q.globalCompositeOperation = "destination-out"; for (let y = 0; y < v.height; y += 5) q.fillRect(0, y, v.width, 2); return (lights[k] = v); }
  R.brief = (c, W, t, s) => {
    c.fillStyle = "#050c18"; c.fillRect(-W, -20, W * 2, 140); plate(c, "brief"); const fl = 0.9 + 0.1 * Math.sin(t * 17) * Math.sin(t * 5.3), K = s.holo || "drones", hot = { tower: 1, eater: 1, dread: 1, nine: 1, tanker: 1 }[K], col = hot ? "#ff9a5a" : "#6fd8ff", on = ease((t - 0.3) / 0.9); if (hot) deep(c, 0.9, () => { glow(c, 0, 52, 70, "#ff7a2a", 0.25 * fl); });
    deep(c, 0.92, () => al(c, on, () => {
      cone(c, 0, 30, 63, 0, 42, 18, col, 0.12 * fl); const pic = (f, w, y, sq, rot) => { const v = light(f, col); if (!v) return; const h = w * v.height / v.width; c.save(); c.translate(0, y + Math.sin(t * 0.9) * 0.5); c.scale(1, sq || 1); if (rot) c.rotate(rot); al(c, 0.92 * fl, () => c.drawImage(v, -w / 2, -h / 2, w, h)); c.globalCompositeOperation = "lighter"; al(c, 0.35 * fl, () => c.drawImage(v, -w / 2, -h / 2, w, h)); c.globalCompositeOperation = "source-over"; c.restore(); };
      const say = (a, b) => { txt(c, a, 0, 57.4, "#ffffff", 3.0, "center", 0.95 * fl); if (b) txt(c, b, 0, 60.8, "#ffd0a8", 2.1, "center", fl); };
      const swarm = (n, x0, y0, rx, ry, hue) => { for (let i = 0; i < n; i++) { const a = h1(i) * TAU + t * (0.16 + 0.2 * h1(i * 5)), d = 0.35 + h1(i * 3) * 0.65; al(c, 0.55 + 0.45 * Math.sin(a), () => { c.fillStyle = i % 5 ? hue : "#ffe0b8"; c.beginPath(); c.arc(x0 + Math.cos(a) * d * rx, y0 + Math.sin(a) * d * ry - (h1(i * 9) - 0.5) * 8, 0.28, 0, TAU); c.fill(); }); } };
      if (K === "drones") { pic("PicketStation.webp", 30, 42, 0.55, t * 0.1); swarm(Math.min(240, 24 + t * 34) | 0, 0, 41, 34, 10, "#ff8a4a"); say(s.place || "TIDE STATION", "CONTACTS  " + Math.min(4000, 212 + t * 640 | 0) + (t > 5.9 ? "+" : "")); }
      else if (K === "tower") { c.strokeStyle = col; c.lineWidth = 0.35; al(c, 0.8 * fl, () => { for (let i = 0; i <= 8; i++) { const y = 62 - i * 2.6, w = 10 - i * 0.6; c.beginPath(); c.ellipse(0, y, w, w * 0.2, 0, 0, TAU); c.stroke(); } }); pic("EnemyDominion.png", 50, 34, 0.5, Math.sin(t * 0.25) * 0.18); say("DOMINION", "KILLS CONFIRMED, 9 YEARS:  0", 14); }
      else if (K === "eater") { pic("Eater3D.webp", 44, 40, 0.62, t * 0.08); glow(c, 0, 40, 9, "#ffd08a", 0.8 * fl); say("THE SUN EATER", "SUNS TAKEN:  4", 13); }
      else if (K === "tanker") { pic("Tanker3D.webp", 46, 42, 0.7); say(s.place || "THE BONE ROAD", "CARGO:  SUNLIGHT", 22); }
      else if (K === "nine") { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t * 0.12, x = Math.cos(a) * 32, y = 42 + Math.sin(a) * 10, u = ease((t - 0.8 - i * 0.28) * 3), v = light("Eater3D.webp", col); if (v && u > 0) al(c, u * (0.65 + 0.35 * Math.sin(a)), () => c.drawImage(v, x - 6, y - 4.4, 12, 8.8)); } say("NINE MORE", s.sub || "", 20); }
      else if (K === "moon") { const r = 14, g = c.createRadialGradient(-5, 34, 1, 0, 40, r); g.addColorStop(0, "#cfeeff"); g.addColorStop(0.6, "#4f9ac8"); g.addColorStop(1, "#0c2a44"); al(c, 0.7 * fl, () => { c.fillStyle = g; c.beginPath(); c.arc(0, 40, r, 0, TAU); c.fill(); }); c.strokeStyle = col; c.lineWidth = 0.25; al(c, 0.6, () => { for (let i = 1; i < 4; i++) { c.beginPath(); c.ellipse(0, 40, r, r * i * 0.28, 0, 0, TAU); c.stroke(); } }); for (let i = 0; i < 3; i++) { const k = clamp((t - 0.9 - i * 0.9) / 1.6, 0, 1), a = 2.5 + i * 0.5, x = Math.cos(a) * (40 - 24 * k), y = 40 + Math.sin(a) * (20 - 10 * k); c.strokeStyle = "#8dffb0"; c.beginPath(); c.moveTo(Math.cos(a) * 40, 40 + Math.sin(a) * 20); c.lineTo(x, y); c.stroke(); if (k < 1) glow(c, x, y, 2, "#8dffb0", 1); else { txt(c, "x", x, y + 1, "#ff5a4a", 3.4); } } say(s.place || "A DEAD MOON", t > 4 ? "PATROLS SENT:  3    PATROLS BACK:  0" : "", 20); }
      else if (K === "map") { const pts = s.pts || [[-26, 48, "KESTREL", 1], [-6, 42, "THE BORDER", 0], [18, 40, "SABLE", 2], [30, 50, "HARVESTERS", 3]]; c.strokeStyle = col; c.lineWidth = 0.3; c.setLineDash([1.4, 1.2]); c.beginPath(); pts.forEach((p, i) => c[i ? "lineTo" : "moveTo"](p[0], p[1])); c.stroke(); c.setLineDash([]); pts.forEach((p, i) => { const hue = ["#ffe14a", "#6fb4ff", "#ff8a4a", "#ff5a3a", "#5cff9a"][p[3]]; glow(c, p[0], p[1], 5, hue, 0.8 * fl); c.fillStyle = "#fff"; c.beginPath(); c.arc(p[0], p[1], 0.8, 0, TAU); c.fill(); txt(c, p[2], p[0], p[1] - 4, hue, 2.3); }); say(s.place || "KESTREL AND WHAT IS AROUND IT", "", 24); }
      else if (K === "fleet") { const v = light("Bulwark.png", col), w = light("Galactic_Horizons_AllyRaptor.png", col); for (let i = 0; i < 9; i++) { const x = -30 + (i % 3) * 13 + (i > 5 ? 5 : 0), y = 32 + (i / 3 | 0) * 9, q = i % 3 === 0 ? v : w, L = i % 3 === 0 ? 11 : 6; if (q) al(c, 0.85 * fl, () => { c.save(); c.translate(x + Math.sin(t + i) * 0.4, y); c.rotate(Math.PI); c.drawImage(q, -L / 2, -L * 0.375, L, L * 0.75); c.restore(); }); } const e = light("Eater3D.webp", "#ff9a5a"); if (e) al(c, fl, () => c.drawImage(e, 12, 28, 34, 25)); say(s.place || "", "", 20); }
      else if (K === "dread") { pic("Dreadnaught1.png", 56, 40, 0.55, Math.sin(t * 0.3) * 0.12); say("DREADNAUGHT", s.sub || "KILLS CONFIRMED, EVER:  0", 13); }
      for (let i = 0; i < 24; i++) { const u = (t * 0.12 + h1(i)) % 1; al(c, 0.5 * (1 - u), () => { c.fillStyle = col; c.fillRect((h1(i * 3) - 0.5) * 56, 62 - u * 40, 0.3, 0.3); }); }
    })); motes(c, W, t, col, 16);
  };

  // ── The lockers ────────────────────────────────────────────
  const boat = (c, x, y, k, a) => { c.save(); c.translate(x, y); c.rotate(a || 0); c.scale(k, k); c.fillStyle = "#efe8d8"; c.fillRect(-4.6, -3.6, 9.2, 7.2); c.fillStyle = "#8fc4e8"; c.fillRect(-4, -3, 8, 6); c.fillStyle = "#2f6f9c"; c.fillRect(-4, 0.9, 8, 2.1); c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(0, -2.5); c.lineTo(0, 0.5); c.lineTo(2.4, 0.5); c.closePath(); c.fill(); c.fillStyle = "#c8483a"; c.beginPath(); c.moveTo(-2.4, 0.8); c.lineTo(2.8, 0.8); c.lineTo(1.9, 1.9); c.lineTo(-1.7, 1.9); c.closePath(); c.fill(); c.restore(); };
  R.lockers = (c, W, t, s) => {
    c.fillStyle = "#070a10"; c.fillRect(-W, -20, W * 2, 140); plate(c, "lockers"); const N = ["TOVA", "RIN", "MILO", "OSK", "BADGER", "GALIANT"], taped = s.taped || [0, 1, 2, 3], fl = Math.sin(t * 31) * Math.sin(t * 7.3) > 0.93 ? 0.25 : 0; deep(c, 0.88, () => {
      for (let i = 0; i < 6; i++) { const [x, y] = at3((-2.5 + i) * 0.74, 2.0, 2.775), dead = taped.includes(i) || s.boxes && i === 4 && t > 11.6; txt(c, N[i], x, y + 0.95, dead ? "#76808e" : "#f2f6fc", 2.7);
        if (dead) { const [, y1] = at3(0, 2, 2.15), [, y2] = at3(0, 2, 1.95); c.strokeStyle = "#b8902a"; c.lineWidth = 1.7; c.beginPath(); c.moveTo(x - 7.6, y1 + 3); c.lineTo(x + 7.6, y2 - 3); c.stroke(); c.strokeStyle = "#14100a"; c.lineWidth = 1.7; c.setLineDash([1.2, 1.6]); c.beginPath(); c.moveTo(x - 7.6, y1 + 3); c.lineTo(x + 7.6, y2 - 3); c.stroke(); c.setLineDash([]); } else { const [hx, hy] = at3((-2.5 + i + 0.33) * 0.74, 2, 1.9); glow(c, hx, hy - 1, 2.2, "#7dff8a", s.boxes && i === 4 && t > 9.4 ? (Math.sin(t * 23) > 0.2 ? 0.9 : 0.1) : 0.9); }
        if (i === 4) boat(c, x - 0.6, at3(0, 2, 1.45)[1], 0.62, -0.09); if (s.boxes && i < 4) { const [, by] = at3(0, 1.7, 0.28); c.fillStyle = "#ff8a2a"; c.fillRect(x + 2, by - 1.6, 3.6, 2.8); c.fillStyle = "#7a3a0c"; c.fillRect(x + 2, by + 0.3, 3.6, 0.9); if (Math.sin(t * 3 + i * 1.6) > 0.2) glow(c, x + 4.6, by - 0.8, 2.2, "#ffb04a", 0.9); } }
    }); dark(c, W, fl); motes(c, W, t, "#cfe0ff", 14);
  };

  // ── The simulator room ─────────────────────────────────────
  R.sim = (c, W, t, s) => {
    c.fillStyle = "#04080f"; c.fillRect(-W, -20, W * 2, 140); plate(c, "sim"); const fl = 0.92 + 0.08 * Math.sin(t * 13) * Math.sin(t * 3.1), [bx, by, k] = at3(0.15, 4.5, 4.55), bw = 4.4 * 26 * k, bh = 2.4 * 26 * k;
    deep(c, 0.88, () => { X(c, [[0, "#06182c"], [1, "#0a2a4a"]], bx, by, bw, bh); glow(c, bx + bw / 2, by + bh / 2, 60, "#2f8fff", 0.28 * fl); al(c, 0.25, () => { c.fillStyle = "#000"; for (let y = by; y < by + bh; y += 0.8) c.fillRect(bx, y, bw, 0.25); });
      const G = s.board === "galiant", sw = G ? ease((t - 1.0) / 0.9) : 0, five = s.board === "five", rows = [["BADGER", "19,400", "#ffffff"], ["GALIANT", G ? "24,180" : "19,120", "#7fd0ff"], ["TOVA", "11,050", "#7f9cbe"], ["RIN", "9,730", "#7f9cbe"]]; if (five) rows.forEach((r, i) => { r[0] = "GALIANT"; r[1] = Math.sin(t * 9 + i * 2) > 0.7 ? "??,???" : (31 - i * 2) + ",0" + i + "5"; r[2] = i ? "#ff8a9a" : "#ff4a62"; });
      txt(c, five ? "SIMULATOR 5   TOP PILOTS" : "SIMULATOR 4   TOP PILOTS", bx + bw / 2, by + 5.6, "#7fd8ff", 3.0); rows.forEach((r, i) => { let y = i; if (i === 0) y = sw; if (i === 1) y = 1 - sw; const Y = by + 13.4 + y * 7.0; if (i === 1) { c.fillStyle = "rgba(74,184,255," + (0.12 + 0.1 * Math.sin(t * 5)) + ")"; c.fillRect(bx + 2, Y - 4.2, bw - 4, 5.9); } txt(c, (Math.round(y) + 1) + "", bx + 5, Y, r[2], 4.1, "left"); txt(c, r[0], bx + 11, Y, r[2], 4.1, "left"); txt(c, r[1], bx + bw - 4, Y, r[2], 4.1, "right"); }); if (G && t > 2 && Math.sin(t * 7) > -0.3) txt(c, "NEW RECORD", bx + bw / 2, by + bh + 5.4, "#ffe14a", 4); });
    if (s.pod) { const [px, py] = s.pod; { const im = img("simpod"), r = PL.simpod; if (r && ok(im)) { c.save(); c.translate(px + 24, py - 66); glow(c, 0, 58, 30, "#4ab8ff", 0.35 * fl); c.drawImage(im, r[0] - 5, r[1] + 1, r[2], r[3]); for (let i = 0; i < 5; i++) beam(c, [[17, 45 + i], [19, 65 - i], [-8 + i * 3, 62 - i], [-14 + i * 4, 44 + i]], "#6fc4ff", 0.035 * fl); c.restore(); } } } motes(c, W, t, "#7fc8ff", 16);
  };
  R.hall = (c, W, t, s) => {
    space(c, W, t, { world: [W * 0.22, 62, 14], seed: 9, low: "#1a3a6c" }); deep(c, 0.6, () => { const p = (t * 0.045 + 0.2) % 1; jet(c, "hallA", "Starlight", W * (0.6 - p * 1.2), 22, 8, Math.PI, t, {}); if (s.comet) jet(c, "hallB", "Comet", 14, 38, 24, Math.PI + 0.05 + Math.sin(t * 0.7) * 0.01, t, { fire: 0.12, speed: 0.1 }); }); plate(c, "hall"); motes(c, W, t, "#bfe0ff", 22);
  };
  R.office = (c, W, t, s) => {
    c.fillStyle = "#140a05"; c.fillRect(-W, -20, W * 2, 140); plate(c, "office"); const [x, y, k] = at3(-1.25, 4.2, 2.95), w = 1.62 * 26 * k, h = 1.12 * 26 * k; deep(c, 0.88, () => { c.fillStyle = "#05121c"; c.fillRect(x - w / 2, y - h / 2, w, h); c.strokeStyle = "#ff9a5a"; c.lineWidth = 0.45; c.beginPath(); const n = clamp(t / 2.4, 0, 1); for (let i = 0; i <= 40 * n; i++) { const u = i / 40, Y = y - 1 + Math.sin(u * 7.4) * 3.4 * u; c[i ? "lineTo" : "moveTo"](x - w / 2 + 2 + u * (w - 7), Y); } c.stroke(); c.strokeStyle = "#6fc4ff"; c.beginPath(); c.moveTo(x + w / 2 - 4.6, y - h / 2 + 2); c.lineTo(x + w / 2 - 4.6, y + h / 2 - 5); c.stroke(); if (n >= 1 && Math.sin(t * 5) > -0.5) txt(c, "FAILED", x, y + h / 2 - 1.8, "#ff4a3a", 3.4); }); cone(c, 34, 26, -10, -30, 40, 110, "#ffb060", 0.09); motes(c, W, t, "#ffcf90", 34);
  };
  R.roof = (c, W, t, s) => {
    space(c, W, t, { top: "#060a1a", low: "#22345e", world: [W * 0.2, 40, 11], seed: 3, gas: 0.45 }); const p = clamp((t - (s.ships || 0.4)) / 5.2, 0, 1); if (s.ships !== undefined && p > 0 && p < 1) deep(c, 0.5, () => [[0, 0, 11], [7, -7, 8], [9, 6, 8]].forEach(([dx, dy, w], i) => { const x = W * 0.75 - p * W * 1.6 + dx, y = 34 + dy * 0.7 - Math.sin(p * 3.1) * 7, g = c.createLinearGradient(x, y, x + 34, y); g.addColorStop(0, "rgba(140,200,255,0.55)"); g.addColorStop(1, "rgba(140,200,255,0)"); c.fillStyle = g; c.fillRect(x, y - 0.4, 34, 0.8); jet(c, "roof" + i, "Starlight", x, y, w, Math.PI + 0.04, t, { fire: 0.9 }); })); plate(c, "roof", 0.92, { near: 84 });
  };
  R.town = (c, W, t, s) => {
    const N = s.dark, fl = N ? Math.max(0, Math.sin(t * 2.1 + 1) * Math.sin(t * 7.7) * Math.sin(t * 0.9 + 0.4) - 0.42) * 2.2 : 0; deep(c, 0.3, () => { X(c, N ? [[0, "#0e1119"], [0.5, "#262b3a"], [0.82, "#4a4248"]] : [[0, "#0a1024"], [0.5, "#26365e"], [0.78, "#8a6468"], [1, "#c08a62"]], -W, -20, W * 2, 130); if (!N) { sky(c, W, 90, 44, t, 17); glow(c, -W * 0.18, 66, 74, "#ffb070", 0.5); }
      for (let i = 0; i < 24; i++) { const z = 0.5 + h1(i * 3), x = ((h1(i) * W * 1.7 + t * (N ? 2.4 : 1.1) * z) % (W * 1.7)) - W * 0.85, y = (N ? 6 : 2) + h1(i * 7) * (N ? 30 : 24), r = 16 + h1(i * 5) * 22; al(c, N ? 0.55 : 0.22, () => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, N ? "#12141c" : "#7a6a80"); g.addColorStop(1, "rgba(20,21,29,0)"); c.fillStyle = g; c.fillRect(x - r, y - r * 0.6, r * 2, r * 1.2); }); } if (fl > 0) { glow(c, W * 0.1, 14, 90, "#cfd8ff", fl * 0.8); c.strokeStyle = "#eef2ff"; c.lineWidth = 0.5; al(c, Math.min(1, fl * 1.6), () => { c.beginPath(); let x = W * 0.1, y = 6; c.moveTo(x, y); for (let i = 0; i < 9; i++) { x += (h1(i + (t * 2 | 0) * 9) - 0.5) * 9; y += 6.4; c.lineTo(x, y); } c.stroke(); }); } });
    if (!N) { const p = clamp((t - 1.4) / 5.5, 0, 1); if (p > 0 && p < 1) deep(c, 0.5, () => { for (const [dx, dy, w, n] of [[0, 0, 7.5, "Comet"], [9, -4, 7, "Badger"]]) { const x = -W * 0.62 + p * W * 1.3 + dx, y = 41 - Math.sin(p * 3) * 14 + dy, g = c.createLinearGradient(x, y, x - 40, y); g.addColorStop(0, "rgba(160,210,255,0.6)"); g.addColorStop(1, "rgba(160,210,255,0)"); c.fillStyle = g; c.fillRect(x - 40, y - 0.35, 40, 0.7); jet(c, "town" + n, n, x, y, w, -0.1, t, { fire: 0.9 }); } }); }
    if (N) plate(c, "town_dark", 0.92, { near: 84 }); else { const k = ease((t - 0.8) / 5); plate(c, "town_dark", 0.92, { near: 84 }); al(c, k, () => plate(c, "town", 0.92, { near: 84 })); } if (fl > 0) al(c, fl * 0.35, () => { c.fillStyle = "#cfd8ff"; c.globalCompositeOperation = "lighter"; c.fillRect(-W, -20, W * 2, 140); c.globalCompositeOperation = "source-over"; });
  };
  F.town = (c, W, t, s) => { if (!s.dark) { motes(c, W, t, "#ffd0a0", 14); return; } for (const [n, d, v, a] of [[110, 1.1, 95, 0.3], [40, 1.5, 150, 0.45]]) deep(c, d, () => al(c, a, () => { c.strokeStyle = "#9fb0d0"; c.lineWidth = 0.16 * d; c.beginPath(); for (let i = 0; i < n; i++) { const x = (h1(i + n) - 0.5) * W * 1.4, y = ((h1(i * 3 + n) * 120 + t * v * (0.8 + h1(i * 5) * 0.4)) % 120) - 10; c.moveTo(x, y); c.lineTo(x - 1.4 * d, y + 5.4 * d); } c.stroke(); })); };

  // ── In the cockpit ── out: what is outside ("station", "planet", "eater", "sun", "wreck")   shake: how rough it is
  R.cockpit = (c, W, t, s) => {
    const sh = s.shake ? s.shake * (Math.sin(t * 37) + Math.sin(t * 53)) * 0.3 : 0; c.translate(sh, sh * 0.6); c.fillStyle = "#02040a"; c.fillRect(-W, -20, W * 2, 140); space(c, W, t, { world: s.out === "planet" ? [W * 0.3, 66, 26] : 0, seed: s.seed || 21, a: s.gasA, b: s.gasB }); deep(c, 0.4, () => {
      const f = s.fast ? 1 : 0; if (f) { c.strokeStyle = "#cfe4ff"; for (let i = 0; i < 40; i++) { const u = (t * (0.8 + h1(i)) + h1(i * 3)) % 1, y = h1(i * 7) * 80 - 5; al(c, 0.35, () => { c.lineWidth = 0.25; c.beginPath(); c.moveTo(W * (0.6 - u * 1.3), y); c.lineTo(W * (0.6 - u * 1.3) + 9, y); c.stroke(); }); } }
      if (s.out === "station") { const im = getImage("PicketStation.webp"); if (ok(im)) { const k = 1 - 0.4 * ease(t / 12), w = 46 * k; c.drawImage(im, 26 - w / 2 + t * 0.4, 34 - w * 0.375, w, w * 0.75); } } else if (s.out === "sun" || s.out === "dead") { const im = getImage(s.out === "sun" ? "LiveSun.webp" : "DeadSun.webp"), r = 21; glow(c, 34, 36, r * 2.3, s.out === "sun" ? "#ffb04a" : "#ff4a12", s.out === "sun" ? 0.8 : 0.22); if (ok(im)) c.drawImage(im, 34 - r, 36 - r, r * 2, r * 2); } else if (s.out === "eater") { glow(c, 34, 36, 44, "#ff8a2a", 0.4); EAT.drawEater(c, 34, 36, 50, { t: t * 60, sun: 0.85, glow: 1 }); }
      if (s.out === "moon") { const x = 32, y = 38, r = 22, g = c.createRadialGradient(x - 10, y - 10, 2, x, y, r); g.addColorStop(0, "#5a606c"); g.addColorStop(0.6, "#2a2e38"); g.addColorStop(1, "#05060a"); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } if (s.outside) s.outside(c, W, t);
    }); plate(c, "cockpit", 0.96);
  };
  F.cockpit = (c, W, t, s) => { plate(c, "cockpit_front", 1.04, { sharp: 1 }); glow(c, 28, 57, 15, s.red ? "#ff4a3a" : "#5ab8ff", (s.red ? 0.35 + 0.3 * Math.sin(t * 6) : 0.38) + 0.05 * Math.sin(t * 11)); if (s.red) al(c, 0.10 + 0.08 * Math.sin(t * 6), () => { c.fillStyle = "#ff2a1a"; c.globalCompositeOperation = "lighter"; c.fillRect(-W, -20, W * 2, 140); c.globalCompositeOperation = "source-over"; }); };
  R.shop = (c, W, t, s) => {
    space(c, W, t, { world: [72, 46, 12], seed: 61, gas: 0.6, a: "#a05a3a", b: "#5a4ad0" }); plate(c, "shop"); if (s.ships) for (const [n, x, L, o] of s.ships) deep(c, 0.94, () => { jet(c, "shop" + n + x, n, x, 78 - L * 0.55, L, -Math.PI / 2, t, { fire: 0, speed: 0, alpha: o && o.alpha }); });
    if (s.weld) { const [x, y] = s.weld, on = Math.sin(t * 1.3) > -0.2 && Math.sin(t * 47) > -0.6; if (on) { glow(c, x, y, 16, "#bfe0ff", 0.85); glow(c, x, y, 5, "#ffffff", 1); for (let i = 0; i < 16; i++) { const u = (t * 1.9 + h1(i)) % 1, a = -0.4 - h1(i * 3) * 2.4, v = 10 + h1(i * 7) * 16; al(c, 1 - u, () => { c.fillStyle = i % 3 ? "#ffd27a" : "#ffffff"; c.fillRect(x + Math.cos(a) * v * u, y + Math.sin(a) * v * u + 26 * u * u, 0.5, 0.5); }); } } } motes(c, W, t, "#ffd0a0", 26);
  };
  // the command ship. out: like the cockpit. crowd: the whole crew is standing
  R.bridge = (c, W, t, s) => {
    space(c, W, t, { world: s.out === "eater" ? 0 : [W * 0.18, 66, 22], seed: 27, a: s.out === "eater" ? "#ff7a2a" : undefined, b: s.out === "eater" ? "#6a2a8a" : undefined }); deep(c, 0.45, () => { if (s.out === "eater") { glow(c, 6, 28, 40, "#ff8a2a", 0.45); EAT.drawEater(c, 6, 28, 34 + t * 0.3, { t: t * 60, sun: 0.85, glow: 1 }); } if (s.fleet) for (let i = 0; i < 12; i++) { const im = getImage(i % 4 === 0 ? "Bulwark.png" : i % 3 === 0 ? "Tempest.png" : "Galactic_Horizons_AllyRaptor.png"), L = i % 4 === 0 ? 11 : i % 3 === 0 ? 8 : 3.6, x = -W * 0.46 + h1(i * 3) * W * 0.9 + Math.sin(t * 0.3 + i) * 0.8, y = 10 + h1(i * 7) * 34; if (ok(im)) { glow(c, x, y + L * 0.44, L * 0.35, "#7fb8ff", 0.7); c.save(); c.translate(x, y); c.rotate(Math.PI / 2); c.drawImage(im, -L / 2, -L * 0.375, L, L * 0.75); c.restore(); } } if (s.sun) { const im = getImage("LiveSun.webp"), r = 15; glow(c, 4, 30, r * 3, "#ffb04a", 0.9); if (ok(im)) c.drawImage(im, 4 - r, 30 - r, r * 2, r * 2); } });
    plate(c, "bridge"); if (s.out === "eater" || s.sun) deep(c, 0.9, () => glow(c, 0, 76, 80, "#ff8a3a", 0.2)); motes(c, W, t, "#9fd0ff", 14);
  };
  // a skull on chains, from a Harvester ship (the scene after the Long Hall)
  function bone(c, x, y, w, t) {
    const im = getImage("EnemyPrometheus.png"); if (!ok(im)) return; if (!bone.v) { const v = document.createElement("canvas"); v.width = 760; v.height = 620; const q = v.getContext("2d"); q.imageSmoothingQuality = "high"; q.translate(380, 310); q.rotate(-Math.PI / 2); q.drawImage(im, 0, 60, 330, 360, -300, -330, 600, 655); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "source-atop"; const g = q.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, "rgba(14,26,58,0.25)"); g.addColorStop(1, "rgba(3,7,20,0.72)"); q.fillStyle = g; q.fillRect(0, 0, 760, 620); q.globalCompositeOperation = "destination-out"; const e = q.createLinearGradient(0, 470, 0, 600); e.addColorStop(0, "rgba(0,0,0,0)"); e.addColorStop(1, "#000"); q.fillStyle = e; q.fillRect(0, 470, 760, 150); bone.v = v; }
    const s = Math.sin(t * 0.6) * 0.012, h = w * 620 / 760; deep(c, 0.95, () => { cone(c, x, 6, -12, x, 36, 84, "#ffd8a8", 0.10); c.save(); c.translate(x, -20); c.rotate(s); c.translate(-x, 20); for (const k of [-0.27, 0.27]) { c.strokeStyle = "#0a0e16"; c.lineWidth = 0.9; c.setLineDash([1.5, 0.7]); c.beginPath(); c.moveTo(x + k * w * 1.5, -20); c.lineTo(x + k * w, y - h * 0.2); c.stroke(); c.setLineDash([]); } c.drawImage(bone.v, x - w / 2, y - h / 2, w, h); c.restore(); });
  }
  // the two of them with a ship each: what they sit on
  const crates = (c) => plate(c, "crates", 1, { sharp: 1 });

  // everything a scene needs, asked for before it starts
  function need(l) { const o = new Set(); for (const s of l) { const s0 = typeof s === "function" ? null : s; if (!s0) continue; const k = s0.set; for (const n of { mess: ["mess", "mess_front"], bay: ["bay", "cradle"], sim: ["sim", "simpod"], town: ["town", "town_dark"], cockpit: ["cockpit", "cockpit_front"] }[k] || (PL[k] ? [k] : [])) o.add(n); } for (const n of o) { const im = img(n); if (im.decode) im.decode().catch(() => {}); } return [...o]; }
  // a scene waits for its room, but not for long: black, and then it fades in
  const ready = (s) => { const k = s && s.set, n = { mess: ["mess"], bay: ["bay"], sim: ["sim"], town: ["town_dark"], cockpit: ["cockpit"] }[k] || (PL[k] ? [k] : []); return n.every(q => ok(img(q)) || img(q).complete); };
  function clear() { act.clear(); held.clear(); for (const k in soft) delete soft[k]; for (const k in docks) delete docks[k]; }
  return { nebula, bone, PL, at3, deep, plate, cam, look, person, coverage, grain, motes, need, ready, clear, crates, boat, space, light, headOf, S };
})();
