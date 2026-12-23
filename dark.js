// dark.js - lights out (V1.32.0). Module NOX. AN EXPERIMENT: it is only in the test lab until Franco says yes (a mission under a sun that was used up).
//
// Everything is black except what makes light: your headlight and your engine, every shot, a ball (it hangs there like a lantern), beacon devices and the beam between them, explosions,
// a ship that is about to fire, and whatever was just hit. Of the rest you see two eyes.
// It is one small black picture with holes in it, stretched over the world once a frame. on(k) turns it on (0 to 1), head = the headlight.
const NOX = (function () {
  "use strict";
  const Q = 5, S = { want: 0, a: 0, head: true, fl: [], n: 0 }, mx = (o) => o.x + (o.w || 0) / 2, my = (o) => o.y + (o.h || 0) / 2; let cv = null, hole = null, cone = null, ray = null;
  const on = (k) => { S.want = k; if (!k) S.fl.length = 0; }, active = () => S.a > 0.02 || S.want > 0;
  function flash(x, y, r, t) { if (!active()) return; S.fl.push({ x, y, r, t, T: t }); if (S.fl.length > 24) S.fl.shift(); }
  function art() {                                               // a soft hole, and the headlight
    hole = document.createElement("canvas"); hole.width = hole.height = 64; let c = hole.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.35, "rgba(0,0,0,0.82)"); g.addColorStop(0.7, "rgba(0,0,0,0.28)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    const N = 160, H = 120; cone = document.createElement("canvas"); cone.width = N; cone.height = H; c = cone.getContext("2d"); const im = c.createImageData(N, H); for (let y = 0; y < H; y++) for (let x = 0; x < N; x++) { const u = x / N, v = (y - H / 2) / (H / 2), w = 0.10 + 0.80 * u, e = Math.max(0, 1 - Math.pow(Math.abs(v) / w, 2.2)), f = Math.pow(1 - u, 1.15) * Math.min(1, u * 14); im.data[(y * N + x) * 4 + 3] = 255 * Math.min(1, e * f * 1.25); } c.putImageData(im, 0, 0);
    ray = document.createElement("canvas"); ray.width = N; ray.height = H; c = ray.getContext("2d"); c.drawImage(cone, 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = "#a9c8ff"; c.fillRect(0, 0, N, H);   // the light itself, seen in the dust
  }
  const FAR = 60;
  function draw(c) {                                             // on the screen, over the world and under the instruments (game.js)
    S.a += (S.want - S.a) * 0.05; if (S.a < 0.02) return; if (!cv) { cv = document.createElement("canvas"); art(); } const w = Math.ceil(GAME_W / Q), h = Math.ceil(GAME_H / Q); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const cam = ST.S.cam, z = cam.zt / Q, q = cv.getContext("2d"), X = (x) => w / 2 + (x - cam.x) * z, Y = (y) => h / 2 + (y - cam.y) * z; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "copy"; q.globalAlpha = 1; q.fillStyle = "rgba(1,2,6," + S.a.toFixed(3) + ")"; q.fillRect(0, 0, w, h); q.globalCompositeOperation = "destination-out"; S.n = 0;
    const lit = (x, y, r, a) => { const sx = X(x), sy = Y(y), R = r * z; if (sx + R < 0 || sy + R < 0 || sx - R > w || sy - R > h || a <= 0) return; S.n++; q.globalAlpha = Math.min(1, a); q.drawImage(hole, sx - R, sy - R, R * 2, R * 2); };
    const beam = (x, y, a, L, k) => { q.save(); q.translate(X(x), Y(y)); q.rotate(a); q.globalAlpha = k; q.drawImage(cone, 0, -L * z * 0.375, L * z, L * z * 0.75); q.restore(); };
    const fl = 0.96 + 0.04 * Math.sin(frameCount * 0.7) * Math.sin(frameCount * 0.23); if (!player.dead) { lit(mx(player), my(player), 118 + (ST.S.boostOn || ST.S.dashT > 0 ? 90 : 0), 0.9 * fl); if (S.head) beam(mx(player), my(player), GN.K.aimAngle(), 620, 0.97 * fl); }
    for (const a of allies) if (!a.dead && !a.wait) { lit(mx(a), my(a), 70 + a.w * 0.6, a.down > 0 ? 0.3 + 0.3 * Math.random() : 0.8); if (S.head && !(a.down > 0) && a.w < 160) beam(mx(a), my(a), a.rotation || 0, 360, 0.7); }
    let n = 0; for (const b of playerBullets) { if (b.dead || ++n > FAR) continue; if (b._ball) lit(mx(b), my(b), 270 + 14 * Math.sin(frameCount * 0.13 + b.x), 0.98); else lit(mx(b), my(b), b.missile || b._gn === "missile" ? 105 : 58, 0.7); }
    n = 0; for (const b of enemyBullets) if (!b.dead && ++n <= FAR) lit(mx(b), my(b), b.missile ? 80 : 46, 0.62);
    const D = GN.S.dev.filter(d => !d.dead); for (const d of D) lit(mx(d), my(d), 210, 0.95); for (const s of SAW.list || []) if (!s.dead) lit(mx(s), my(s), 90, 0.75);
    q.lineCap = "round"; for (const b of beamFlashes) { const k = b.life / (b.maxLife || b.life || 1); q.globalAlpha = Math.min(1, k * 1.2); q.lineWidth = (40 + (b.width || 3) * 7) * z; q.beginPath(); q.moveTo(X(b.x1), Y(b.y1)); q.lineTo(X(b.x2), Y(b.y2)); q.stroke(); }
    const eyes = []; for (const e of enemies) { if (e.dead) continue; const x = mx(e), y = my(e); if (e._tgActive > 0) { const k = 1 - e._tgActive / (e._tgLenCache || 40); lit(x, y, e.w * (0.5 + 0.5 * k) + 50, 0.35 + 0.6 * k); } if (e._hitF > 0) lit(x, y, e.w * 0.7 + 70, 0.75); eyes.push(e); }
    for (let i = S.fl.length - 1; i >= 0; i--) { const f = S.fl[i], k = f.t / f.T; lit(f.x, f.y, f.r * (1.15 - 0.15 * k), k * 1.1); if (--f.t <= 0) S.fl.splice(i, 1); }
    if (LV.on() && LV.cur() && LV.cur().exit) lit(LV.cur().exit.x, LV.cur().exit.y, 330, 0.8);
    c.save(); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.imageSmoothingEnabled = true; c.drawImage(cv, 0, 0, w * Q, h * Q);
    c.globalCompositeOperation = "lighter"; const shine = (o, a, L, k) => { c.save(); c.translate(GAME_W / 2 + (mx(o) - cam.x) * cam.zt, GAME_H / 2 + (my(o) - cam.y) * cam.zt); c.rotate(a); c.globalAlpha = k * S.a; c.drawImage(ray, 0, -L * cam.zt * 0.375, L * cam.zt, L * cam.zt * 0.75); c.restore(); };
    if (S.head) { if (!player.dead) shine(player, GN.K.aimAngle(), 620, 0.20 * fl); for (const a of allies) if (!a.dead && !a.wait && !(a.down > 0) && a.w < 160) shine(a, a.rotation || 0, 360, 0.13); }
    // the eyes: they are always there. They blink, and they look at you
    for (const e of eyes) { const id = e._nx || (e._nx = 1 + Math.random() * 99); if ((frameCount + id * 40 | 0) % 260 < 7) continue; const a = e.rotation || 0, r = Math.min(e.w * 0.30, 60), g = Math.max(3.2, Math.min(11, e.w * 0.055)) * cam.zt, f = Math.max(3, Math.min(e.h * 0.10, 22)); for (const s of [-1, 1]) { const x = GAME_W / 2 + (mx(e) + Math.cos(a) * r - Math.sin(a) * f * s - cam.x) * cam.zt, y = GAME_H / 2 + (my(e) + Math.sin(a) * r + Math.cos(a) * f * s - cam.y) * cam.zt; if (x < -20 || y < -20 || x > GAME_W + 20 || y > GAME_H + 20) continue; c.globalAlpha = 0.85 * S.a; c.drawImage(LOOK.glow("#ff5a1a"), x - g * 2.4, y - g * 2.4, g * 4.8, g * 4.8); c.fillStyle = "#ffe0b0"; c.beginPath(); c.arc(x, y, g * 0.42, 0, 6.2832); c.fill(); } } c.restore();
  }
  return { S, on, active, flash, draw };
})();
