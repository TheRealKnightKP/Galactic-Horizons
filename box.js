// box.js - the lost flight recorders (V1.31.0). Module BOX. The recordings are in levels/act1_boxes.js (GH_BOXES).
//
// One in each mission from Lantern on, next to what is left of a Comet, far away from the way through. Nothing points at it. What you get is a signal: bars, and a beep that
// comes faster the closer you are. Fly into the box and it is yours for good (save.box), whatever happens to the mission after that. The map plays them again.
const BOX = (function () {
  "use strict";
  const T = { hear: 2050, grab: 50, near: 190, watch: 210, far: 430 };
  const S = { key: null, d: null, str: 0, t: 0, beep: 0, dist: 1e9, watch: null, found: 0, rot: 0, seen: 0 };
  const mx = (o) => o.x + o.w / 2, my = (o) => o.y + o.h / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ALL = () => window.GH_BOXES || {}, kept = () => { const s = LV.loadSave(); return s.box || {}; };
  const has = (k) => (S.test && k === S.key ? S.got : !!kept()[k]), count = () => Object.keys(kept()).filter(k => ALL()[k]).length, total = () => Object.keys(ALL()).length, here = () => !!(S.d && (S.test ? LAB.on() : LV.on() && LV.S.key === S.key));
  function begin(key, test) {                                    // test: one that is not kept (the test lab)
    Object.assign(S, { key, d: test || ALL()[key] || null, test: !!test, got: false, str: 0, t: 0, beep: 0, dist: 1e9, watch: null, rot: 0.6 + (key || "x").charCodeAt(2) % 7 }); if (S.d) art(); }

  function tick() {                                              // once per step (story.js)
    S.t++; if (S.watch) watching(); if (!here() || ST.S.deadT > 0) { S.str = 0; return; } const [x, y] = S.d.at, d = S.dist = Math.hypot(x - mx(player), y - my(player)); if (d < T.near * 2) S.seen = 1; if (has(S.key)) { S.str = 0; return; }
    S.str = clamp(1 - (d - T.grab) / (T.hear - T.grab), 0, 1); if (S.str <= 0 || EV.on()) return;
    if (--S.beep <= 0) { S.beep = Math.round(14 + 96 * Math.pow(1 - S.str, 1.2)); S.lit = 7; SND.play("ping", { x, volume: 0.10 + 0.45 * S.str * S.str, pitch: 0.55 + 0.35 * S.str, gap: 60 }); if (S.str > 0.86) ST.buzz(8, "signal"); } if (S.lit > 0) S.lit--;
    if (d < T.grab + player.w * 0.3) take();
  }
  function take() {
    if (S.test) S.got = true; else { const s = LV.loadSave(); s.box = s.box || {}; s.box[S.key] = 1; LV.writeSave(); } S.found++; const [x, y] = S.d.at, him = !!ACT.badger(), n = S.test ? 1 : count();
    FX.ring("ring", x, y, 8, 150, 26, "#ffc46a", 1, 4); FX.label(x, y - 34, "RECORDER " + n + " OF " + total(), "#ffc46a", 17, 120); SND.play("check"); ST.buzz(40, "box"); STY.feed("box", 80); enemyBullets.length = 0; player.dodgeIFrames = Math.max(player.dodgeIFrames || 0, 60);
    EV.play(ACT.talk("box_" + S.key, {}, S.d.says.concat(him ? S.d.then : []), { now: true })); if (S.d.watch) S.watch = { t: -Math.round(60 * 3.2 * S.d.says.length) };
  }
  // very far away, for a moment, something the shape of your ship. It does nothing. It is gone when you go and look
  function watching() {
    const w = S.watch; if (ST.S.deadT > 0) { S.watch = null; return; } if (++w.t < 0) return; if (w.t === 0) { const a = Math.atan2(my(player) - window.quadH / 2, mx(player) - window.quadW / 2) + Math.PI + 0.5, r = Math.min(T.far, GAME_H / ST.S.cam.zt * 0.62); w.x = mx(player) + Math.cos(a) * r; w.y = my(player) + Math.sin(a) * r * 0.75; w.a = 0; SND.play("rumble", { volume: 0.35, pitch: 0.7 }); }
    if (w.t > 0) { if (Math.hypot(w.x - mx(player), w.y - my(player)) < 230 || w.t > T.watch) w.go = (w.go || 0) + 1; w.a = w.go ? 1 - w.go / 14 : Math.min(1, w.t / 50); if (w.go >= 14) S.watch = null; }
  }

  // ── What is left ───────────────────────────────────────────
  let W = null;
  function art() {                                               // a Comet, burned out and in two pieces. Made once
    if (W) return W; const im = getImage("Comet.png"); if (!im.complete || !im.naturalWidth) return null; const N = 300, H = Math.round(N * im.naturalHeight / im.naturalWidth), half = (s) => { const v = ART.canvas(N, H), c = v.getContext("2d"); c.save(); c.beginPath(); const P = [[0.5, 0], [0.56, 0.12], [0.47, 0.24], [0.55, 0.38], [0.46, 0.5], [0.57, 0.63], [0.48, 0.78], [0.54, 0.9], [0.5, 1]]; P.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x * N, y * H)); c.lineTo(s ? N : 0, H); c.lineTo(s ? N : 0, 0); c.closePath(); c.clip(); c.drawImage(im, 0, 0, N, H); c.restore();
      c.globalCompositeOperation = "source-atop"; c.fillStyle = "rgba(22,24,32,0.50)"; c.fillRect(0, 0, N, H); for (let i = 0; i < 26; i++) { const x = ART.h3(i, s, 1) * N, y = ART.h3(i, s, 2) * H, r = 8 + ART.h3(i, s, 3) * 26, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(0,0,0,0.62)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } c.globalCompositeOperation = "destination-out"; for (let i = 0; i < 9; i++) { const x = ART.h3(i, s, 5) * N, y = ART.h3(i, s, 6) * H; c.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.2832, r = (3 + ART.h3(i, k, 7) * 9); c[k ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fill(); }
      c.globalCompositeOperation = "destination-over"; c.globalCompositeOperation = "source-over"; c.strokeStyle = "rgba(255,128,56,0.55)"; c.lineWidth = 4; c.beginPath(); P.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x * N + (s ? 2 : -2), y * H)); c.save(); c.globalCompositeOperation = "source-atop"; c.stroke(); c.restore(); return v; };
    W = { l: half(0), r: half(1), k: H / N, sh: null }; { const v = ART.canvas(N, H), c = v.getContext("2d"); c.drawImage(im, 0, 0, N, H); c.globalCompositeOperation = "source-in"; c.fillStyle = "#020207"; c.fillRect(0, 0, N, H); W.sh = v; } return W;
  }
  function drawWorld(c) {
    if (S.watch && S.watch.t > 0 && art()) { const w = S.watch, s = (ST.T.size[ST.S.hero] || 44) * 1.15, a = Math.atan2(my(player) - w.y, mx(player) - w.x); c.save(); c.globalAlpha = w.a * 0.96; c.translate(w.x, w.y); c.rotate(a + Math.PI); c.drawImage(W.sh, -s / 2, -s * W.k / 2, s, s * W.k); c.globalCompositeOperation = "lighter"; c.globalAlpha = w.a * (0.45 + 0.2 * Math.sin(w.t * 0.13)); for (const k of [-1, 1]) c.drawImage(LOOK.glow("#b03aff"), s * 0.42 - s * 0.16, k * s * 0.10 - s * 0.16, s * 0.32, s * 0.32); c.restore(); }
    if (!here() || !art()) return; const [x, y] = S.d.at, cam = ST.S.cam; if (Math.abs(x - cam.x) > GAME_W / cam.zt / 2 + 160 || Math.abs(y - cam.y) > GAME_H / cam.zt / 2 + 160) return; const s = 74, t = S.t, got = has(S.key), r = S.rot + Math.sin(t * 0.004) * 0.06;
    c.save(); c.translate(x, y); c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.16; c.drawImage(LOOK.glow("#7fa0c8"), -90, -90, 180, 180); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.save(); c.rotate(r); c.save(); c.translate(-7 + Math.sin(t * 0.006) * 1.4, 3); c.rotate(-0.16); c.drawImage(W.l, -s / 2, -s * W.k / 2, s, s * W.k); c.restore(); c.save(); c.translate(9, -4 + Math.sin(t * 0.007 + 1) * 1.6); c.rotate(0.22); c.drawImage(W.r, -s / 2, -s * W.k / 2, s, s * W.k); c.restore(); for (let i = 0; i < 7; i++) { const a = i * 0.9 + t * 0.0012 * (i % 2 ? 1 : -1), d = 44 + i * 7; c.fillStyle = i % 3 ? "#23262e" : "#3a3f4b"; c.save(); c.translate(Math.cos(a) * d, Math.sin(a) * d); c.rotate(t * 0.01 * (i % 3 - 1) + i); c.fillRect(-2.5, -1.4, 5 + i % 3, 2.8); c.restore(); } c.restore();
    if (t % 97 < 5) { c.globalCompositeOperation = "lighter"; c.drawImage(LOOK.glow("#8fd0ff"), Math.cos(t) * 10 - 9, Math.sin(t * 3) * 8 - 9, 18, 18); c.globalCompositeOperation = "source-over"; }      // something in it still sparks
    if (!got) { const by = Math.sin(t * 0.03) * 2; c.translate(0, by); c.rotate(-0.12); c.fillStyle = "#14161c"; c.fillRect(-8.5, -6, 17, 12); c.fillStyle = "#ff8a2a"; c.fillRect(-7.5, -5, 15, 10); c.fillStyle = "#7a3a0c"; c.fillRect(-7.5, 1.6, 15, 3.4); c.fillStyle = "#fff1dc"; c.fillRect(-5.8, -3.4, 7.4, 1.3); c.fillRect(-5.8, -1.2, 5, 1.1); c.globalCompositeOperation = "lighter"; const on = S.lit > 0 ? 1 : 0.18; c.globalAlpha = on; c.drawImage(LOOK.glow("#ffb04a"), 4.6 - 26, -2.4 - 26, 52, 52); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.fillStyle = S.lit > 0 ? "#ffffff" : "#ffb04a"; c.beginPath(); c.arc(4.6, -2.4, 1.6, 0, 6.2832); c.fill(); }
    if (S.dist < 260) { c.setTransform(c.getTransform()); c.globalAlpha = clamp((260 - S.dist) / 90, 0, 0.85); c.rotate(got ? 0 : 0.12); c.font = "bold 9px 'Share Tech Mono', monospace"; c.textAlign = "center"; c.fillStyle = "#c9b8a0"; c.fillText(S.d.who, 0, 48); } c.restore();
  }
  function drawHUD(c) {                                          // the signal. No arrow: warmer or colder is all it knows
    if (!(S.str > 0) || !here() || DUO.hinting()) return; const u = HUD.U(), n = 1 + Math.floor(S.str * 6.99), y = (ST.S.touch ? 98 : 66) * u + (EV.S.line ? (ST.S.touch ? 44 : 34) * u : LAB.S.on && ST.S.touch ? 20 * u : 0), w = 4.4 * u, x0 = GAME_W / 2 - 7 * w * 0.8, on = S.lit > 0; c.save(); HUD.text(c, "SIGNAL", GAME_W / 2 - 36 * u, y, "#ffc46a", 8.5 * u, "right", 0.55 + 0.45 * S.str); for (let i = 0; i < 7; i++) { const h = (3 + i * 1.5) * u, a = i < n; c.globalAlpha = a ? (on ? 1 : 0.62) : 0.2; c.fillStyle = a ? (n > 5 ? "#fff0c8" : "#ffb04a") : "#8a97a6"; c.fillRect(GAME_W / 2 - 29 * u + i * (w + 3.4 * u), y - h, w, h); } c.restore();
  }

  // ── Between missions ───────────────────────────────────────
  // what the map says about a mission. Nothing before you have finished it, or found one
  function info(k) { const d = ALL()[k]; if (!d) return ""; if (has(k)) return d.who + ", RECORDING " + d.n + " OF 2"; return count() || LV.bestOf(k) ? "Something is still out there" : ""; }
  function play(k, then) { const d = ALL()[k]; if (!d || !has(k)) { if (then) then(); return; } GH_CUTS["tape_" + k] = [{ set: "tape", music: "cold", amb: "", tape: d.who, n: d.n, wait: 1.1, cam: [0, 50, 1, 0, 50, 1.06], lines: d.says }]; CUT.play("tape_" + k, then); }
  // all eight, and you have not seen what comes after: true once, on the map
  const ready = () => count() >= total() && total() > 0 && LV.bestOf("l05") && !CUT.seen("eight");
  return { T, S, ALL, begin, tick, take, has, count, total, info, play, ready, drawWorld, drawHUD };
})();
