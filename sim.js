// sim.js - the simulator mission (V1.26.0). Module SIM. For levels with sim: true (levels/l00.js).
//
//   THE LOOK     the old game: flat black space, white dots, a box you cannot leave, scan lines
//   LESSONS      one at a time, each stays until you have done it. Nothing hurts you and the clock waits. Skipped once you have finished the mission
//   THE BOARD    Badger's record at the top right and your score climbing towards it. Every kill is a share of `prize`, plus your style, so finishing
//                always beats him: Galiant is good in here. That is the joke
const SIM = (function () {
  "use strict";
  const S = { on: false, L: null, i: -1, t: 0, taught: false, ok: 0, base: {}, dist: 0, beat: 0, dots: null, best: 0, dummies: [] };
  const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, live = () => S.on && LV.on();
  const lab = (a) => { if (ST.isTouch()) return null; const p = Input.info().on && Input.info().aim === "pad"; return Input.label(p ? "gamepad" : "keyboard", a).split(" / ")[0]; };
  const say = (k) => { const l = ((window.GH_LINES || {}).sim || {})[k]; if (l) EV.play(ACT.talk("sim_" + k, {}, l)); };
  // [title, how, done()]. The words for a phone, then for keys or a pad
  const LESSON = {
    move:  { n: "MOVE", how: () => lab("moveUp") ? (Input.info().on && Input.info().aim === "pad" ? "Left stick" : [lab("moveUp"), lab("moveLeft"), lab("moveDown"), lab("moveRight")].join(" ")) : "Left thumb, anywhere on the left half", prog: () => S.dist / 700 },
    fire:  { n: "AIM AND FIRE", how: () => lab("fire") ? (Input.info().aim === "pad" ? "Right stick to aim, " + lab("fire") + " to fire" : "Mouse to aim, left click to fire") : "Drag on the right to aim. Hold FIRE", go: () => dummy(3), prog: () => 1 - S.dummies.filter(e => !e.dead).length / 3 },
    dash:  { n: "DASH, TWICE", how: () => (lab("dash") || "Tap DASH") + ". Nothing can hit you while you dash", go: () => { S.base.dash = S.dashes; }, prog: () => (S.dashes - S.base.dash) / 2 },
    parry: { n: "PARRY A SHOT", how: () => (lab("parry") || "Tap PARRY") + ", just before it lands. Your shield throws it back", go: () => { S.base.parry = GN.S.parried; S.gun = 60; }, prog: () => GN.S.parried - S.base.parry, max: 1500 },
    swap:  { n: "SWAP TO BURST", how: () => lab("fire") ? (Input.info().aim === "pad" ? lab("swapMode") : "2, or " + lab("swapMode")) + ". It is slow and it cracks armor" : "Hold FIRE and slide. Burst is slow and it cracks armor", prog: () => (GN.MODES[GN.S.mode].id === "burst" ? 1 : 0) },
    alt:   { n: "THROW A BALL, THEN SHOOT IT", how: () => (lab("fire") ? (Input.info().aim === "pad" ? lab("alt") : "Right click") : "Tap ALT") + " throws it. A shot into it jumps to the nearest ship", go: () => { S.base.ball = 0; dummy(2); }, prog: () => (S.dummies.every(e => e.dead) ? 1 : S.balls ? 0.5 : 0), max: 1800 },
  };
  function dummy(n) { S.dummies = []; for (let i = 0; i < n; i++) { const a = -0.5 + i * (1 / Math.max(1, n - 1)) + (px() > window.quadW / 2 ? Math.PI : 0), e = ST.spawnAt("Raptor", 0, 0); if (!e) continue; e.x = Math.max(80, Math.min(window.quadW - 160, px() + Math.cos(a) * 340)) - e.w / 2; e.y = Math.max(80, Math.min(window.quadH - 120, py() + Math.sin(a) * 260)) - e.h / 2; e._opt = e._dummy = true; e.shields = e.maxShields = 0; e.shieldFaces = null; e.hp = e.maxHp = e.maxHp * 0.5; LOOK.warp(e); S.dummies.push(e); } }

  function begin(c) { S.on = !!c.sim; if (!S.on) return; Object.assign(S, { L: c.lessons || [], i: -1, t: 0, ok: 0, dist: 0, beat: 0, dashes: 0, balls: 0, gun: 0, was: null, dummies: [], shown: 0, over: false }); S.taught = !!LV.bestOf(c.id) || S.skipLessons === true || !S.L.length; S.lastC = 99; }
  function close() { S.on = false; S.dummies = []; }
  const teaching = () => live() && !S.taught, score = () => { const L = LV.S, c = LV.cur(); return Math.round((c.prize || 0) * (L.total ? L.kills / L.total : 0) + STY.S.earned); };
  function lesson(i) { S.i = i; S.t = 0; S.ok = 0; if (i >= S.L.length) { S.taught = true; for (const e of S.dummies) e.dead = true; say("ready"); return; } const l = LESSON[S.L[i]]; if (l.go) l.go(); }
  function tick() {                                              // once per step (level.js)
    if (!live()) return; const p = player;
    if (S.was) S.dist += Math.min(20, Math.hypot(p.x - S.was[0], p.y - S.was[1])); S.was = [p.x, p.y]; if (ST.S.charges < S.lastC) S.dashes++; S.lastC = ST.S.charges; if (GN.liveBalls && GN.liveBalls().length) S.balls = 1;
    for (const e of S.dummies) if (!e.dead) { e.vx = e.vy = 0; e.stunTimer = 2; }
    if (S.taught) { if (LV.S.enc.lesson !== 2) LV.S.enc.lesson = 2; } else if (!EV.on()) {
      if (S.i < 0) { if (++S.t > 40) lesson(0); return; } const l = LESSON[S.L[S.i]]; S.t++; p.hp = Math.max(p.hp, p.maxHp * 0.6);
      if (S.L[S.i] === "parry") { if (S.gun > 0) S.gun--; else if (!S.ok) { S.gun = 105; turret(); } }
      if (S.ok) { if (++S.ok > 46) lesson(S.i + 1); } else if (l.prog() >= 1 || l.max && S.t > l.max) { S.ok = 1; SND.play("check", { ui: true }); enemyBullets.length = 0; }
    }
    const c = LV.cur(); if (c.record && !S.beat && score() > c.record) { S.beat = frameCount; FX.label(px(), p.y - 40, "NEW RECORD", "#ffe14a", 20, 110); SND.play("perfect"); say("record"); }
    for (const k of ["w1", "w3"]) if (LV.S.enc[k] === 2 && !EV.S.said["talk_sim_" + k]) say(k);
  }
  // something slow and fair to parry: one round shot from the front, well announced
  function turret() { const a = Math.random() * 6.28, d = 330, x = Math.max(60, Math.min(window.quadW - 60, px() + Math.cos(a) * d)), y = Math.max(60, Math.min(window.quadH - 60, py() + Math.sin(a) * d)), t = Math.atan2(py() - y, px() - x); FX.ring("ring", x, y, 30, 4, 16, "#ff8a4a", 1, 3); enemyBullets.push({ x: x - 5, y: y - 5, w: 10, h: 10, vx: Math.cos(t) * 4.2, vy: Math.sin(t) * 4.2, damage: 6, color: "#ff8a4a", life: 200, maxLife: 200, category: "ballistic", weaponSize: 3, penetration: 1 }); }

  // ── The look ───────────────────────────────────────────────
  function backdrop(c) {
    if (!live()) return false; const cam = ST.S.cam, z = cam.zt, W = GAME_W, H = GAME_H, L = LV.cur(); c.globalAlpha = 1; c.fillStyle = L.space || "#00000c"; c.fillRect(0, 0, W, H);
    if (!S.dots) { S.dots = []; for (let i = 0; i < 170; i++) S.dots.push([Math.random() * 3000, Math.random() * 1800, 0.9 + Math.random() * 1.9]); } c.fillStyle = "#ffffff";
    for (const [x, y, s] of S.dots) { const X = ((x - cam.x * 0.5 * z * (s / 2)) % (W + 40) + W + 40) % (W + 40) - 20, Y = ((y - cam.y * 0.5 * z * (s / 2)) % (H + 40) + H + 40) % (H + 40) - 20; c.globalAlpha = 0.35 + s * 0.28; c.fillRect(X, Y, s, s); }
    // still the old arena, the way an expensive machine draws it (V1.41): a world of lines under it, a floor that lights up around you, and the name of the room written on it
    const sx = (x) => W / 2 + (x - cam.x) * z, sy = (y) => H / 2 + (y - cam.y) * z, col = L.grid || "#2f6fc0", hot = L.grid ? "#ff6a7a" : "#8fd0ff", t = frameCount, px = sx(player.x + player.w / 2), py = sy(player.y + player.h / 2), rgba = (h, a) => "rgba(" + parseInt(h.slice(1, 3), 16) + "," + parseInt(h.slice(3, 5), 16) + "," + parseInt(h.slice(5, 7), 16) + "," + a + ")";
    c.globalCompositeOperation = "lighter"; { const g = c.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, W * 0.62); g.addColorStop(0, rgba(col, 0.17)); g.addColorStop(1, rgba(col, 0)); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(0, 0, W, H); }
    { const X = W * 0.74 - (cam.x - window.quadW / 2) * 0.10 * z, Y = H * 0.40 - (cam.y - window.quadH / 2) * 0.10 * z, r = H * 0.36; c.strokeStyle = col; c.lineWidth = 1.2; c.globalAlpha = 0.34; c.save(); c.translate(X, Y); c.rotate(-0.32); c.beginPath(); c.arc(0, 0, r, 0, 6.2832); c.stroke(); for (let i = 1; i < 9; i++) { const v = Math.cos(i / 9 * Math.PI), q = Math.sqrt(1 - v * v); c.beginPath(); c.ellipse(0, v * r * 0.97, q * r, q * r * 0.20, 0, 0, Math.PI); c.stroke(); } for (let i = 0; i < 9; i++) { const a = ((i / 9 + t * 0.0004) % 1) * Math.PI, w = Math.cos(a); c.beginPath(); c.ellipse(0, 0, Math.abs(w) * r, r, 0, w > 0 ? -1.5708 : 1.5708, w > 0 ? 1.5708 : 4.7124); c.stroke(); } c.restore(); }
    c.globalCompositeOperation = "source-over"; c.save(); c.beginPath(); c.rect(sx(0), sy(0), window.quadW * z, window.quadH * z); c.clip(); c.textAlign = "center"; c.fillStyle = col; c.globalAlpha = 0.20; c.font = "italic bold " + 118 * z + "px ui-monospace, Menlo, Consolas, monospace"; c.fillText(L.name, sx(window.quadW / 2), sy(window.quadH / 2 + 190)); c.font = "bold " + 34 * z + "px ui-monospace, Menlo, Consolas, monospace"; c.fillText("WARDEN ACADEMY", sx(window.quadW / 2), sy(window.quadH / 2 + 80)); c.restore();
    const lines = (a, st, w) => { c.globalAlpha = a; c.strokeStyle = st; c.lineWidth = w; c.beginPath(); for (let x = 0; x <= window.quadW; x += 115) { const X = sx(x); if (X < -4 || X > W + 4) continue; c.moveTo(X, Math.max(0, sy(0))); c.lineTo(X, Math.min(H, sy(window.quadH))); } for (let y = 0; y <= window.quadH; y += 108.34) { const Y = sy(y); if (Y < -4 || Y > H + 4) continue; c.moveTo(Math.max(0, sx(0)), Y); c.lineTo(Math.min(W, sx(window.quadW)), Y); } c.stroke(); };
    lines(L.grid ? 0.42 : 0.30, col, 1); { const R = 300 * z, g = c.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, rgba(hot, 0.85)); g.addColorStop(0.5, rgba(hot, 0.28)); g.addColorStop(1, rgba(hot, 0)); c.globalCompositeOperation = "lighter"; lines(1, g, 1.6); const w = (t * 0.012) % 1, R2 = w * W * 0.8, g2 = c.createRadialGradient(W / 2, H / 2, Math.max(0, R2 - 90), W / 2, H / 2, R2 + 6); g2.addColorStop(0, rgba(hot, 0)); g2.addColorStop(0.9, rgba(hot, 0.34 * (1 - w))); g2.addColorStop(1, rgba(hot, 0)); lines(1, g2, 1.4); }      // around you, and a slow pulse from the middle
    c.fillStyle = hot; for (let x = 0; x <= window.quadW; x += 230) for (let y = 0; y <= window.quadH; y += 216.68) { const X = sx(x), Y = sy(y); if (X < -5 || Y < -5 || X > W + 5 || Y > H + 5) continue; c.globalAlpha = 0.45; c.fillRect(X - 4, Y - 0.6, 8, 1.2); c.fillRect(X - 0.6, Y - 4, 1.2, 8); }
    { const X = sx(0), Y = sy(0), w = window.quadW * z, h = window.quadH * z; for (const [a, l] of [[0.16, 14], [0.35, 6], [0.95, 2]]) { c.globalAlpha = a; c.strokeStyle = l > 2 ? col : hot; c.lineWidth = l; c.strokeRect(X, Y, w, h); } } c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; return true;
  }
  let scan = null;
  function drawHUD(c) {
    if (!live()) return; const u = HUD.U(), W = GAME_W, H = GAME_H, L = LV.cur(); c.save();
    if (!scan) { scan = document.createElement("canvas"); scan.width = 4; scan.height = 4; const q = scan.getContext("2d"); q.fillStyle = "rgba(0,0,0,0.2)"; q.fillRect(0, 0, 4, 1); } c.fillStyle = c.createPattern(scan, "repeat"); c.fillRect(0, 0, W, H);
    // the board
    if (L.record) { const me = score(), beat = me > L.record, r = [["BADGER", L.record, "#ffffff"], ["GALIANT", me, "#7fd0ff"]]; if (beat) r.reverse(); const ph = ST.S.touch, w = (ph ? 112 : 128) * u, x = ph ? W / 2 - 84 * u : W - 14; let y = (ph ? 13 : 46) * u; c.globalAlpha = 0.55; c.fillStyle = "#050a14"; c.fillRect(x - w - 8, y - 12 * u, w + 14, 45 * u); HUD.text(c, "TOP PILOTS", x, y, "#7fd8ff", 8 * u, "right"); r.forEach(([n, v, col], i) => { y += 13 * u; HUD.text(c, (i + 1) + " " + n, x - w, y, col, 9.5 * u, "left"); HUD.text(c, v.toLocaleString("en-US"), x, y, col, 9.5 * u, "right"); }); }
    // the lesson
    if (!S.taught && S.i >= 0 && S.i < S.L.length && !EV.on()) { const l = LESSON[S.L[S.i]]; box(c, { n: l.n, how: l.how(), k: l.prog(), ok: S.ok > 0, t: S.t, top: "LESSON " + (S.i + 1) + " / " + S.L.length }); }
    c.restore();
  }
  // what to try, and how far you are with it. Also for the jobs (job.js)
  function box(c, b) {
    const u = HUD.U(), W = GAME_W, H = GAME_H, k = Math.min(1, Math.max(0, b.k)), a = Math.min(1, b.t / 10), Y = H * 0.2 + (b.dy || 0); c.save(); c.font = HUD.F(12 * u, false); const bw = Math.min(W * 0.66, Math.max(230 * u, c.measureText(b.how).width + 40 * u)), X = W / 2 - bw / 2;
    c.globalAlpha = 0.86 * a; c.fillStyle = "#060c18"; HUD.slant(c, X, Y, bw, 48 * u, 8); c.fill(); c.globalAlpha = a; c.fillStyle = b.ok ? "#7dff8a" : "#4ab8ff"; HUD.slant(c, X, Y, 4, 48 * u, 6); c.fill();
    HUD.text(c, b.ok ? "GOOD" : b.n, W / 2, Y + 19 * u, b.ok ? "#7dff8a" : "#ffffff", 14 * u, "center", a); HUD.text(c, b.how, W / 2, Y + 36 * u, "#c9d9ec", 10.5 * u, "center", a * (b.ok ? 0.5 : 1)); c.globalAlpha = a; c.fillStyle = "rgba(255,255,255,0.14)"; c.fillRect(X + 12, Y + 44 * u, bw - 24, 2); c.fillStyle = b.ok ? "#7dff8a" : "#4ab8ff"; c.fillRect(X + 12, Y + 44 * u, (bw - 24) * (b.ok ? 1 : k), 2); HUD.text(c, b.top, W / 2, Y - 6 * u, "#8fa8c4", 8 * u, "center", a); c.restore();
  }
  // the glass of the machine, over the world and under the instruments: lines, darker corners, now and then a hiccup
  let _scan = null; function glass(c) {
    if (!live()) return; const W = GAME_W, H = GAME_H; if (!_scan) { _scan = document.createElement("canvas"); _scan.width = 4; _scan.height = 4; const q = _scan.getContext("2d"); q.fillStyle = "rgba(0,0,0,0.30)"; q.fillRect(0, 0, 4, 1.6); } c.save(); c.globalAlpha = 0.55; c.fillStyle = c.createPattern(_scan, "repeat"); c.fillRect(0, 0, W, H); const g = c.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.62); g.addColorStop(0, "rgba(0,0,4,0)"); g.addColorStop(1, "rgba(0,0,4,0.72)"); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(0, 0, W, H);
    const f = frameCount % 610; if (f < 7 && !gameSettings.reduceFlash) { const y = (Math.sin(frameCount * 7.7) * 0.5 + 0.5) * H, h = 16 + f * 5; c.globalAlpha = 0.5; c.drawImage(c.canvas, 0, y * c.canvas.height / H, c.canvas.width, h * c.canvas.height / H, 7 - f * 2, y, W, h); } c.restore();
  }
  return { glass, box, S, LESSON, begin, close, tick, teaching, score, lesson, backdrop, drawHUD };
})();
