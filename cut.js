// cut.js - the scenes between missions (V1.26.0). Module CUT.
//
// Rooms and people. folk.js draws the people, load.js waits for them, levels/moods.js says which face goes with which line. Scenes that set up a mission are ships in space.
// What happens and what they say is in levels/act1_scenes.js (GH_CUTS), so the words can be changed there and nothing else depends on them.
//   A scene is a list of shots:  { set: "roof", t: 3, cast: [...], lines: [["BADGER", "..."]], cam: [x0, y0, zoom0, x1, y1, zoom1], title: "TEXT", ... }
//     set    the room (SETS below). Anything else on the shot is for the room: board, red, stamp...
//     cast   who is there: { who, x, y (feet), h, pose, face (1 right, -1 left), kid }      units: the screen is 100 high, x = 0 is the middle
//     t      seconds, at least. With lines the shot lasts until they are said
// It plays by itself. A tap or a key goes on, holding (or Esc) skips all of it. Each scene plays once in a story. CUT.play(id, then) shows it again.
const CUT = (function () {
  "use strict";
  const T = { type: 38, gap: 0.75, perChar: 0.027, fade: 0.45, hold: 0.55, top: 0.085, bar: 0.155, title: 2.5 };
  const S = { on: false, id: "", list: [], i: 0, t: 0, li: -1, n: 0, w: 0, out: 0, last: 0, done: null, down: 0, plays: 0, skips: 0, cue: 0, pad: 0 };
  const COL = { RADIO: "#b9c6d6", DOCK: "#8fd0ff", GALIANT: "#7fd0ff", BADGER: "#ffffff", INSTRUCTOR: "#ffb86a", "SIM 5": "#ff5a6a", MARIGOLD: "#ffe14a", KID: "#a6f0c8", COMMAND: "#ff9a8a", GRAN: "#d8b8ff", TOVA: "#ffc46a", RIN: "#ffc46a", MILO: "#ffc46a", OSK: "#ffc46a" };
  const TAU = 6.2832, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const cuts = () => window.GH_CUTS || {}, flags = () => { const s = LV.loadSave(); return (s.flags = s.flags || {}); };

  // ── Life ───────────────────────────────────────────────────
  const seen = (id) => !!flags()["cut_" + id], wants = (id) => !!(id && cuts()[id] && !seen(id));
  function play(id, then) {
    const l = cuts()[id]; if (!l) { if (then) then(); return; } TCH.releaseAll(); if (!S.on) listen(true);
    Object.assign(S, { on: true, go: -1, got: 0, id, list: l.map(s => Object.assign({}, typeof s === "function" ? s() : s)).map(s => (s.cast ? Object.assign(s, { cast: s.cast.map(f => Object.assign({}, f)) }) : s)), i: 0, wait: 0, t: 0, li: -1, n: 0, w: 0, out: 0, last: 0, done: then || null, down: 0, cue: 0 }); S.plays++; S.pad = 9; STG.clear(); STG.need(S.list); document.body.classList.add("cut"); try { document.activeElement.blur(); } catch (e) {}
  }
  function stop(skipped) { if (!S.on) return; S.on = false; LOAD.hide(); S.after = state === "playing"; TCH.releaseAll(); if (skipped) S.skips++; flags()["cut_" + S.id] = 1; LV.writeSave(); listen(false); document.body.classList.remove("cut"); amb(); SND.play("ui", { ui: true }); const d = S.done; S.done = null; if (d) d(); }
  const shot = () => S.list[S.i];
  function next() {                                              // one press: finish the line, then the next one, then the next shot
    const l = shot().lines || []; if (S.out) return; if (S.li >= 0 && S.li < l.length && S.n < l[S.li][1].length) { S.n = 1e4; return; } S.w = 1e4;
  }
  function key(e) { if (!S.on) return; if (e.type === "keyup") { S.down = 0; return; } e.preventDefault(); e.stopPropagation(); if (e.repeat) return; if (e.code === "Escape") return stop(true); if (S.t < 0.15) return; S.down = 0.001; next(); }
  function ptr(e) { if (!S.on) return; e.stopPropagation(); if (e.type === "pointerdown") { S.down = 0.001; next(); } else S.down = 0; }
  function listen(on) { const f = on ? addEventListener : removeEventListener; f("keydown", key, true); f("keyup", key, true); f("pointerdown", ptr, true); f("pointerup", ptr, true); f("pointercancel", ptr, true); }
  function pad() { let d = 0; try { for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p) p.buttons.forEach((b, i) => { if (b.pressed) d = i === 1 || i === 9 ? 2 : Math.max(d, 1); }); } catch (e) {} if (d && !S.pad) { S.pad = d; if (d === 2) return stop(true); S.down = 0.001; next(); } else if (!d) { if (S.pad && S.pad < 9) S.down = 0; S.pad = 0; } }

  // is everything here? The room of this shot, and everybody in the whole scene, so nothing has to arrive in the middle of it. The loading screen (load.js) comes after a quarter of a second
  function waiting(s) {
    if (S.go === S.i) return false; if (window.GH_NOLOAD) { if (!STG.ready(s) && S.wait < 4) return true; S.go = S.i; return false; } const o = S.i === 0 || LOAD.on() ? STG.got(S.list) : STG.ready(s) ? 1 : 0; S.got = o; if (o < 1 && S.wait < 15 && !window.GH_FAST) return true; if (S.i === 0) STG.warm(S.list); if (!LOAD.done()) return true; S.go = S.i; return false;
  }
  function step(dt) {
    const s = shot(), l = s.lines || []; if (waiting(s)) { S.wait += dt; if (S.wait > 0.26) LOAD.show(S.got); if (S.down) { S.down += dt; if (S.down > T.hold) stop(true); } return; } S.t += dt; if (S.down) { S.down += dt; if (S.down > T.hold) { stop(true); return; } }
    if (S.out) { S.out += dt; if (S.out >= T.fade) { S.i++; if (S.i >= S.list.length) { stop(false); return; } S.t = 0; S.li = -1; S.n = 0; S.w = 0; S.out = 0; S.cue = 0; } return; }
    for (const q = s.sounds || []; S.cue < q.length && S.t >= q[S.cue][0]; S.cue++) SND.play(q[S.cue][1], { ui: true, volume: q[S.cue][2] || 0.6 });
    const from = Math.max(s.wait === undefined ? 0.55 : s.wait, s.title ? T.title : 0); if (S.t < from) { if (S.w > 1e3) S.t = from; S.w = 0; return; }
    if (S.li < 0) { S.li = 0; S.n = 0; S.w = 0; cue(s, l[0]); }
    if (S.li < l.length) { const x = l[S.li][1]; if (S.n < x.length) { const a = S.n | 0; S.n = Math.min(x.length, S.n + dt * T.type); if ((S.n | 0) !== a && (S.n | 0) % 3 === 0) SND.play("empty", { volume: 0.3, pitch: l[S.li][0] === "GALIANT" ? 1.35 : l[S.li][0] === "BADGER" ? 1.1 : 0.8, ui: true }); } else { S.w += dt; if (S.w > T.gap + x.length * T.perChar + (l[S.li][2] && l[S.li][2].hold || 0)) { S.li++; S.n = 0; S.w = 0; cue(s, l[S.li]); } } }
    else if (S.t >= (s.t || 0) || S.w > 1e3) S.out = 0.001;
  }

  // what changes with a line: somebody moves, turns, something is heard.  ["WHO", "text", { pose: { WHO: "chin" }, face: { WHO: -1 }, s: ["boom", 0.5], cam: [x, y, zoom], close: 1, hold: 1.5 }]   over: [near, far], side: 1   seen over somebody's shoulder, for this line
  function cue(s, q) { const d = q && q[2]; if (s._cast && !(d && d.over)) { s.cast = s._cast; s._cast = null; } if (!d) return; if (d.over) { s._cast = s._cast || s.cast; s.cast = STG.over(d.over, d.side, d); } for (const f of s.cast || []) { if (d.pose && d.pose[f.who]) f.pose = d.pose[f.who]; if (d.face && d.face[f.who]) f.face = d.face[f.who]; } if (d.s) SND.play(d.s[0], { ui: true, volume: d.s[1] || 0.6 }); if (d.set) Object.assign(s, d.set); }

  // ── People ─────────────────────────────────────────────────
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
      c.save(); STG.space(c, W, t, { world: [-W * 0.32, 104, 34], seed: 21, gas: 0.7 });
      const hit = 3.5, sx = t > hit && t < hit + 0.7 ? Math.sin(t * 90) * (hit + 0.7 - t) * 2.4 : 0; c.translate(sx * 0.6, sx);
      const D = W * 0.2, TL = getImage("tiles_steel.webp"), Q = TL.naturalWidth / 4, plate = (x, y, w, h, k) => { const z = 11; for (let i = 0; i < w / z; i++) for (let j = 0; j * z < h; j++) { const n = 8 + (h1(i * 3 + j * 7 + k) * 8 | 0), hh = Math.min(z, h - j * z); if (Q) c.drawImage(TL, n % 4 * Q + 1, (n >> 2) * Q + 1, Q - 2, (Q - 2) * hh / z, x + i * z, y + j * z, z + 0.1, hh + 0.1); else { c.fillStyle = "#33445f"; c.fillRect(x + i * z, y + j * z, z, hh); } } const g = c.createLinearGradient(x, 0, x + 60, 0); g.addColorStop(0, "rgba(4,8,18,0)"); g.addColorStop(1, "rgba(4,8,18,0.62)"); c.fillStyle = g; c.fillRect(x, y, w, h); c.fillStyle = "rgba(190,215,255,0.35)"; c.fillRect(x, y, 0.35, h); };
      plate(D, -12, W * 0.5, 46, 1); plate(D, 66, W * 0.5, 50, 5); X(c, [[0, "#060d18"], [0.5, "#142c48"], [1, "#060d18"]], D + 3, 34, W * 0.5, 32); for (let i = 0; i < 6; i++) { c.fillStyle = "rgba(150,200,255," + (0.30 - i * 0.045) + ")"; c.fillRect(D + 12 + i * 9, 34, 0.7, 32); c.fillRect(D + 8 + i * 9, 35.4, 6, 0.5); c.fillRect(D + 8 + i * 9, 64.1, 6, 0.5); } glow(c, D + 34, 50, 30, "#7fd0ff", 0.4);
      for (const y of [34, 66]) { c.fillStyle = "#e8b23a"; for (let i = 0; i < 9; i++) if (i % 2) c.fillRect(D + i * 3, y - (y < 50 ? 1.4 : 0), 3, 1.4); } for (let i = 0; i < 5; i++) { const on = ((t * 3 | 0) + i) % 5 === 0, col = t > hit ? "#ff3a2a" : "#7dff8a"; for (const y of [37, 63]) { glow(c, D - 6 - i * 11, y, on ? 4 : 2, col, on ? 0.9 : 0.35); } } c.fillStyle = "rgba(6,12,24,0.82)"; c.fillRect(D + 5, 22.4, 25, 6.6); txt(c, "DOCK 4", D + 17.5, 27.3, "#dfe9f8", 4.6);
      // he drifts wide, corrects, corrects too much
      const k = clamp(t / hit, 0, 1), q = Math.max(0, t - hit), x = -W * 0.55 + (D + 0.5 + W * 0.55) * (1 - Math.pow(1 - k, 1.5)) - Math.min(18, q * 9), y = 50 + Math.sin(k * 7.4) * 13 * k + Math.sin(k * 3.1) * 3 + (k >= 1 ? 6 * Math.min(1, q) : 0) + (k >= 1 ? 0 : 0), a = Math.cos(k * 7.4) * 0.5 * k + (q ? -Math.min(2.7, q * 1.5) : 0); jet(c, "exam", "Starlight", x, y, 21, a, t, { fire: q ? (Math.sin(t * 40) > 0.4 ? 0.3 : 0) : 0.8, bank: Math.sin(k * 7) });
      if (q > 0 && q < 0.9) { glow(c, D, 62, 26 * (1 - q), "#ffb04a", 0.95 - q); for (let i = 0; i < 16; i++) { const r = i * 0.7 + 2.2, d = q * (14 + h1(i) * 26); c.fillStyle = "#ffd890"; const g = c.globalAlpha; c.globalAlpha = g * (1 - q); c.fillRect(D + Math.cos(r) * d, 60 + Math.sin(r) * d, 0.9, 0.9); c.globalAlpha = g; } } if (q > 0.4) for (let i = 0; i < 5; i++) { const u = (q * 0.5 + i / 5) % 1; glow(c, x + 4 + u * 7, y - u * 12, 2 + u * 5, "#7a828e", 0.34 * (1 - u)); } c.restore();
      if (q > 1.0) { const z = 1 + 1.6 * Math.max(0, 1 - (q - 1) * 7); c.save(); c.translate(-W * 0.12, 40); c.rotate(-0.12); c.scale(z, z); c.globalAlpha *= clamp((q - 1) * 7, 0, 1); c.strokeStyle = "#ff3a3a"; c.lineWidth = 1.3; c.strokeRect(-31, -11, 62, 17); txt(c, "FAILED", 0, 2.6, "#ff3a3a", 15); c.restore(); }
    },
    // two Comets round a Warden post
    patrol(c, W, t, s, li) {
      X(c, [[0, "#04070f"], [1, "#0b1730"]], -W, -20, W * 2, 140); stars(c, W, 140, 110, t, 61); glow(c, W * 0.38, 12, 70, "#ffb45a", 0.3); ART.titlePlanet(c, W * 0.36, 118, 52); const im = getImage("PicketStation.webp"); if (im.complete && im.naturalWidth) { const w = 92, x = -W * 0.2 - t * 0.7, y = 44; c.save(); c.translate(x, y); c.rotate(-0.12 + t * 0.004); c.drawImage(im, -w / 2, -w * 0.375, w, w * 0.75); c.globalCompositeOperation = "source-over"; c.restore(); if (Math.sin(t * 3) > 0) glow(c, x, y, 4, "#7fd0ff", 0.9); }
      const x = -W * 0.62 + Math.min(1, t / 3.4) ** 0.6 * W * 0.62 + t * 0.9; for (const [n, dx, dy, w, k] of s.solo ? [[s.solo, 0, 0, 19, 2]] : [["Badger", -17, -10, 17, 1], ["Comet", 8, 7, 19, 2]]) jet(c, "pat" + n, n, x + dx, 57 + dy + Math.sin(t * 1.1 + k) * 1.2, w, -0.06 + Math.sin(t * 0.9 + k) * 0.03, t, { fire: 0.75, bank: Math.sin(t * 0.9 + k) * 0.5, speed: 0.6 });
    },
    // the instructor's office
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
  // too slow? Then the people are painted smaller and less often, before anything else. The time between two pictures tells, whatever makes it slow
  function pace(now) { if (S.tier === undefined) S.tier = IS_MOBILE ? 1 : gameSettings.quality === "low" ? 2 : 0; const d = now - (S.was || now); S.was = now; if (d <= 0 || d > 400) return; S.pt = (S.pt || 0) + d; S.pn = (S.pn || 0) + 1; if (S.pt < 1200) return; if (S.pt / S.pn > 23 && S.tier < 2) S.tier++; S.pt = S.pn = 0; }
  function draw(c, now) {
    amb(); if (!S.on) return false; now = now === undefined ? performance.now() : now; const dt = S.last ? Math.min(0.1, (now - S.last) / 1000) : 0; S.last = now; pad(); if (S.on) step(dt); if (!S.on) return false; if (window.GH_FAST && (S.few = (S.few | 0) + 1) % 8) return true;      // (the tests only look at one picture in eight)
    pace(now); S.frame = (S.frame | 0) + 1;
    const s = shot(), W = GAME_W, H = GAME_H, u = H / 100, t = S.t, l = s.lines || [], cur = S.li >= 0 && S.li < l.length ? l[S.li] : null, li = cur && S.n < cur[1].length ? cur[0] : null, wait = S.go !== S.i;
    c.save(); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.fillStyle = "#000"; c.fillRect(0, 0, W, H); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    let end = s.t || 0; for (const q of l) end += q[1].length / T.type + T.gap + q[1].length * T.perChar; const [cx, cy, z0] = STG.look(s, t, S.li < l.length ? S.li : l.length - 1, end, W / u), z = z0 * u; S.z = Math.round(z * (typeof renderScale === "number" ? Math.min(2, renderScale) : 1) * 4) / 4;
    if (!wait) {
      const my = (T.top + 1 - T.bar) / 2, inn = () => { c.save(); c.translate(W / 2, H * my); c.scale(z, z); c.translate(-cx, -cy); }, P = s.cast || [], main = P.filter((f) => !f.soft && f.who !== "FOLK"), soft = P.filter((f) => f.soft), D3 = P.length > 0 && FOLK.have(P), view = { W, H, z, cx, cy, my, dx0: W / 2, dy0: H * my, set: s.set, dark: s.dark, tier: S.tier | 0, zoom: z0, res: typeof renderScale === "number" ? Math.min(2, renderScale) : 1 }; S.d3 = D3; inn();
      try {
        SETS[s.set](c, W / u, t, s, li); if (s.prop) s.prop(c, W / u, t);
        if (D3) { STG.folks(c, s, t, dt); c.restore(); STG.crew(c, s, main, t, dt, view); inn(); } else for (const f of P) if (!f.soft) STG.person(c, f, t, li, dt);
        if (FRONT[s.set]) FRONT[s.set](c, W / u, t, s);
        if (D3 && soft.length) { c.restore(); const d = 0.22; STG.crew(c, s, soft, t, dt, Object.assign({}, view, { soft: 1, cx: cx + STG.cam.x * d, cy: cy + (STG.cam.y - 50) * d * 0.7 })); inn(); } else for (const f of soft) STG.deep(c, 1.22, () => STG.person(c, f, t, li, dt));
        if (s.front) s.front(c, W / u, t);
      } catch (e) { window.__ghErrors = (window.__ghErrors || 0) + 1; S.err = String(e && e.stack || e); } c.restore();
    }
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; const v = c.createRadialGradient(W / 2, H / 2, H * 0.40, W / 2, H / 2, W * 0.64); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.6)"); c.fillStyle = v; c.fillRect(0, 0, W, H); STG.grain(c, W, H, t);
    const b = H * T.bar, f = Math.max(1 - ease(t / T.fade), S.out ? ease(S.out / T.fade) : 0); if (f > 0) { c.globalAlpha = f; c.fillStyle = "#000"; c.fillRect(0, 0, W, H); } c.globalAlpha = 1; c.fillStyle = "#000"; c.fillRect(0, 0, W, H * T.top); c.fillRect(0, H - b, W, b);
    if (s.title && t < T.title + 0.6) title(c, s.title, t, W, H, b);
    if (cur) say(c, cur, W, H, b);
    HUD.text(c, S.down > 0.12 ? "SKIPPING" : "hold to skip", W - 16, H * T.top * 0.66, "#8399b0", 11, "right", 0.7); if (S.down > 0.12) { c.globalAlpha = 0.95; c.fillStyle = "#ffe14a"; c.fillRect(W - 96, H * T.top * 0.66 + 6, 80 * clamp(S.down / T.hold, 0, 1), 2.5); }
    c.restore(); return true;
  }
  // where and when: letters far apart, a line that grows under them
  function title(c, s, t, W, H, b) { const a = ease(t / 0.7) * (1 - ease((t - T.title + 0.35) / 0.6)), fs = Math.max(13, H * 0.031), x = W * 0.055, y = H - b - H * 0.055; if (a <= 0) return; c.save(); c.globalAlpha = a; const g = c.createLinearGradient(0, 0, W * 0.6, 0); g.addColorStop(0, "rgba(0,0,0,0.7)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, y - fs * 2.1, W * 0.6, fs * 3.4); c.font = HUD.F(fs, true); c.textAlign = "left"; c.fillStyle = "#eef4fc"; let X0 = x; for (const k of s) { c.fillText(k, X0, y); X0 += c.measureText(k).width + fs * 0.17; } c.fillStyle = "#ffe14a"; c.fillRect(x, y + fs * 0.55, (X0 - x) * ease(t / 1.2), Math.max(1.5, H * 0.0028)); c.restore(); }
  // what is said, under the picture and never on it
  function say(c, cur, W, H, b) {
    const fs = Math.max(14.5, H * 0.0315), w = Math.min(fs * 40, W * 0.84); c.font = HUD.F(fs, false); const L = wrap(c, cur[1], w), lh = fs * 1.32, col = COL[cur[0]] || "#ffe14a", top = H - b + (b - (fs * 0.9 + L.length * lh)) / 2 + fs * 0.72; HUD.text(c, cur[0], W / 2, top, col, fs * 0.66, "center", 0.95); let n = S.n | 0; c.font = HUD.F(fs, false); c.textAlign = "left"; c.fillStyle = "#f3f7fd"; c.globalAlpha = 1; L.forEach((q, i) => { if (n > 0) c.fillText(q.slice(0, n), W / 2 - c.measureText(q).width / 2, top + fs * 0.25 + (i + 1) * lh - fs * 0.12); n -= q.length + 1; }); c.textAlign = "left";
  }
  // the sound of it. A shot can say  music: "warm" (two strings), "cold" (one), "end" (the piece for the end of the act)   and  amb: "room", "holo", "rain" or ""
  // a shot that says nothing keeps what was playing. A scene that says nothing gets the lonely one. (Before V1.37 it got the song of the menu)
  const WARM = { opening: "warm", test_in: "warm", lantern_in: "warm" };
  const AMB = { mess: "room", lockers: "room", bay: "room", hall: "room", sim: "holo", brief: "holo", office: "room", cockpit: "room", shop: "room", bridge: "holo" }, mood = () => { if (!S.on || !shot()) return null; const m = shot().music; if (m === "end") return null; if (m) return m; for (let i = S.i - 1; i >= 0; i--) if (S.list[i].music && S.list[i].music !== "end") return S.list[i].music; return WARM[S.id] || "cold"; }, piece = () => (S.on && shot() && shot().music === "end" ? ["music_act_end", S.t] : [null, 0]);
  function amb() { const s = S.on && shot(), k = s ? (s.amb === undefined ? AMB[s.set] || "" : s.amb) : ""; if (k === S.amb) return; if (S.amb) SND.loop(S.amb, false); S.amb = k; if (k) SND.loop(k, true); }
  return { mood, piece, amb, T, S, SETS, FRONT, K: { X, glow, beam, poly, txt, stars, jet, h1, ease, clamp }, POSE, get person() { return STG.person; }, play, stop, next, seen, wants, draw, step, on: () => S.on };
})();
