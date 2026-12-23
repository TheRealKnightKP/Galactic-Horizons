// art.js - code-made planets, asteroids, clouds and metal plates (R8, V1.13.2). Module ART.
//
// Everything is drawn once, pixel by pixel, into a small canvas and then only stamped, so it costs nothing while you play. One light for the whole
// game: it comes from the upper left.
//   planet({ c1, c2, c3, kind, seed })   kind: gas | rock | ice | ocean | lava. c1 lit colour, c2 dark colour, c3 a third one (optional)
//   rock(k)                              an asteroid of level.js (k.pts = radii, k.r); null until its turn comes
const ART = (function () {
  "use strict";
  const L = [-0.52, -0.56, 0.645], T = { planet: 420, planetLow: 260 };
  const cache = new Map(), queue = [];
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // value noise in 3D: no lookup table, the same numbers on every machine
  function h3(x, y, z) { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1103515245); return ((n ^ n >>> 16) >>> 0) / 4294967296; }
  function noise(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let u = x - xi, v = y - yi, w = z - zi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const a = h3(xi, yi, zi), b = h3(xi + 1, yi, zi), c = h3(xi, yi + 1, zi), d = h3(xi + 1, yi + 1, zi), e = h3(xi, yi, zi + 1), f = h3(xi + 1, yi, zi + 1), g = h3(xi, yi + 1, zi + 1), h = h3(xi + 1, yi + 1, zi + 1);
    const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v, n = r + (s - r) * v; return m + (n - m) * w;
  }
  const fbm = (x, y, z, o) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f, z * f); a *= 0.5; f *= 2.03; } return s / (1 - a * 2); };
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

  function planet(p) {
    const dim = p.dim === undefined ? 1 : p.dim, key = [p.c1, p.c2, p.c3, p.kind, p.seed, p.x, dim].join(); let cv = cache.get(key); if (cv) return cv;
    const N = gameSettings.quality === "high" ? T.planet : T.planetLow, R = N / 2 / 1.09, C = N / 2; cv = canvas(N, N); const c = cv.getContext("2d"), im = c.createImageData(N, N), D = im.data;
    const A = rgb(p.c1), B = rgb(p.c2), X = p.c3 ? rgb(p.c3) : mix(A, [255, 255, 255], 0.5), kind = p.kind || "rock", sd = p.seed === undefined ? Math.round(p.x || 0) % 97 : p.seed, tl = 0.35, ct = Math.cos(tl), st = Math.sin(tl), atm = mix(A, [190, 220, 255], 0.55);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5 - C) / R, y = (j + 0.5 - C) / R, d2 = x * x + y * y, o = (j * N + i) * 4;
      if (d2 > 1.19) continue;
      if (d2 >= 1) { const d = Math.sqrt(d2), lit = sm(-0.35, 0.7, (x * L[0] + y * L[1]) / d), k = 1 - sm(1, 1.085, d); D[o] = atm[0]; D[o + 1] = atm[1]; D[o + 2] = atm[2]; D[o + 3] = 150 * k * k * lit; continue; }
      const z = Math.sqrt(1 - d2), u = x * ct + y * st, v = -x * st + y * ct; let col, bump = 0, glow = null;
      if (kind === "gas") {
        const w = fbm(u * 2.2 + sd, v * 5.5, z * 2.2, 3), bnd = Math.sin((v * 7.5 + (w - 0.5) * 2.3) * 2.2 + sd) * 0.5 + 0.5, f = fbm(u * 7 + sd, v * 16 + w * 3, z * 7, 3); col = mix(mix(B, A, 0.35 + bnd * 0.65), X, sm(0.52, 0.85, f) * 0.5);
        const sx = u - 0.3, sy = (v - 0.27) * 2, sp = Math.hypot(sx, sy); if (sp < 0.24) col = mix(X, col, sm(0.06, 0.24, sp));
      } else if (kind === "ocean") {
        const h = fbm(u * 2.1 + sd, v * 2.1, z * 2.1, 5), land = sm(0.5, 0.545, h); col = mix(mix(B, A, 0.5 + h * 0.5), X, land); bump = land * h; const cl = sm(0.52, 0.72, fbm(u * 3.2 + sd + 40, v * 5.4, z * 3.2, 4)); col = mix(col, [235, 243, 252], cl * 0.85);
        if (!land && !cl) { const hx = L[0], hy = L[1], hz = L[2] + 1, hl = Math.hypot(hx, hy, hz), sp = Math.pow(Math.max(0, (x * hx + y * hy + z * hz) / hl), 60); col = mix(col, [255, 255, 255], sp * 0.7); }
      } else if (kind === "lava") {
        const h = fbm(u * 3 + sd, v * 3, z * 3, 5), cr = Math.abs(fbm(u * 4 + sd + 9, v * 4, z * 4, 4) - 0.5); col = mix(B, mix(B, A, 0.35), h); bump = h * 1.3; glow = 1 - sm(0, 0.035, cr);
      } else {
        const h = fbm(u * 2.6 + sd, v * 2.6, z * 2.6, 5), f = fbm(u * 9 + sd, v * 9, z * 9, 3); col = mix(B, A, sm(0.25, 0.7, h * 0.75 + f * 0.25)); col = mix(col, X, kind === "ice" ? sm(0.55, 0.62, h) * 0.8 : sm(0.6, 0.8, h) * 0.5); bump = h + f * 0.3; if (kind === "ice" || Math.abs(v) > 0.8) col = mix(col, [240, 248, 255], sm(0.78, 0.88, Math.abs(v) + (f - 0.5) * 0.2));
      }
      let nl = x * L[0] + y * L[1] + z * L[2]; if (bump) { const q = 0.04, b2 = fbm((u + q * L[0]) * 2.6 + sd, (v + q * L[1]) * 2.6, z * 2.6, 4), b1 = fbm(u * 2.6 + sd, v * 2.6, z * 2.6, 4); nl += (b1 - b2) * 3.2; }
      const lit = (sm(-0.12, 0.85, nl) * 1.08 + 0.035) * dim, rim = Math.pow(1 - z, 3) * sm(-0.1, 0.6, nl) * 0.75; let r = col[0] * lit, g = col[1] * lit, b = col[2] * lit; if (glow) { const q = glow * 0.9 * dim * dim; r += 255 * q; g += 90 * q; b += 24 * q; }
      const e = Math.min(1, (1 - Math.sqrt(d2)) * R / 1.2); D[o] = Math.min(255, r + atm[0] * rim); D[o + 1] = Math.min(255, g + atm[1] * rim); D[o + 2] = Math.min(255, b + atm[2] * rim); D[o + 3] = 255 * Math.max(e, 0.35);
    }
    c.putImageData(im, 0, 0); cache.set(key, cv); if (cache.size > 14) cache.delete(cache.keys().next().value); return cv;
  }
  function drawPlanet(c, p, sx, sy, r) {
    const cv = planet(p), q = r * 1.09;
    if (p.ring) ring(c, p, sx, sy, r, true); c.drawImage(cv, sx - q, sy - q, q * 2, q * 2); if (p.ring) ring(c, p, sx, sy, r, false);
  }
  // the world behind the title and the opening: the same planet, baked once at full size into a picture
  let title = null; const TP = { c1: "#8fb4dc", c2: "#1d3f6e", c3: "#7d8a63", kind: "ocean", seed: 5, ring: false };
  function titlePlanet(c, sx, sy, r) { title = title || getImage("Title_Planet.webp"); const q = r * 1.09; if (title.complete && title.naturalWidth) c.drawImage(title, sx - q, sy - q, q * 2, q * 2); else drawPlanet(c, TP, sx, sy, r); }
  function ring(c, p, sx, sy, r, back) {
    const A = rgb(p.ringC || p.c1); c.save(); c.translate(sx, sy); c.rotate(-0.35); c.lineWidth = 1;
    for (let i = 0; i < 9; i++) { const k = 1.38 + i * 0.085, a = [0.10, 0.22, 0.30, 0.06, 0.34, 0.26, 0.30, 0.12, 0.05][i]; c.strokeStyle = "rgba(" + mix(A, [235, 240, 255], 0.5).map(Math.round) + "," + a + ")"; c.lineWidth = r * 0.083; c.beginPath(); c.ellipse(0, 0, r * k, r * k * 0.235, 0, back ? Math.PI : 0, back ? 6.2832 : Math.PI); c.stroke(); }
    c.restore();
  }

  // ── Asteroids: a bumpy ball cut to the polygon the game collides with ──
  const PAL = { rock: ["#8d8173", "#2b2722"], iron: ["#8a8f98", "#23262c"], ice: ["#b9d6ea", "#2c4a63"], rust: ["#a86a45", "#33190f"], ember: ["#7a5a55", "#1d1012"], hot: ["#d8622a", "#3a0f08"], crystal: ["#d6f6ff", "#2f7fae"], bone: ["#cbb894", "#3d2f24"] };
  function bakeRock(k) {
    const pad = 3, q = Math.max(0.55, Math.min(1.35, 150 / k.r)), M = Math.max(...k.pts), N = Math.ceil(M * 2 * q) + pad * 2, C = N / 2, cv = canvas(N, N), c = cv.getContext("2d"), im = c.createImageData(N, N), D = im.data, n = k.pts.length, sd = (k.x * 0.013 + k.y * 0.007) % 60;
    const P = PAL[k.pal] || PAL.rock, A = rgb(P[0]), B = rgb(P[1]), H = new Float32Array(N * N), ca = Math.cos(k.rot || 0), sa = Math.sin(k.rot || 0), lx = L[0] * ca + L[1] * sa, ly = -L[0] * sa + L[1] * ca;
    const cr = []; for (let i = 0; i < 5; i++) { const a = h3(i, sd * 10 | 0, 7) * 6.28, d = h3(i, sd * 10 | 0, 3) * k.r * 0.62; cr.push([Math.cos(a) * d, Math.sin(a) * d, k.r * (0.09 + h3(i, sd * 10 | 0, 5) * 0.17)]); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i - C) / q, y = (j - C) / q, a = (Math.atan2(y, x) / 6.28319 + 1) % 1 * n, i0 = a | 0, R = k.pts[i0 % n] + (k.pts[(i0 + 1) % n] - k.pts[i0 % n]) * (a - i0), d = Math.min(1, Math.hypot(x, y) / R); let h = Math.sqrt(1 - d * d * 0.97) * k.r * 0.62 + (fbm(x * 0.035 + sd, y * 0.035, sd, 3) - 0.45) * k.r * 0.34;
      for (const z of cr) { const e = Math.hypot(x - z[0], y - z[1]) / z[2]; if (e < 1.25) h += (e < 1 ? -(1 - e * e) * z[2] * 0.62 : (1.25 - e) * z[2] * 0.5); } H[j * N + i] = h;
    }
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const o = j * N + i, nx = (H[o - 1] - H[o + 1]) * q * 0.5, ny = (H[o - N] - H[o + N]) * q * 0.5, l = Math.hypot(nx, ny, 1), nl = (nx * lx + ny * ly + L[2]) / l, t = Math.max(0.05, Math.min(1, nl * 0.95)), g = 0.86 + 0.28 * h3(i, j, 9), col = mix(B, A, t); D[o * 4] = col[0] * g; D[o * 4 + 1] = col[1] * g; D[o * 4 + 2] = col[2] * g; D[o * 4 + 3] = 255;
    }
    c.putImageData(im, 0, 0); c.globalCompositeOperation = "destination-in"; c.translate(C, C); c.scale(q, q); c.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * 6.28319; c[i ? "lineTo" : "moveTo"](Math.cos(a) * k.pts[i], Math.sin(a) * k.pts[i]); } c.closePath(); c.lineJoin = "round"; c.fill();
    c.globalCompositeOperation = "source-over"; c.strokeStyle = "rgba(0,0,0,0.45)"; c.lineWidth = 1.5 / q; c.stroke(); k._cv = cv; k._q = N / q; return cv;
  }
  function rock(k) { if (k._cv) return k._cv; if (!k._wait) { k._wait = true; queue.push(k); } return null; }
  function bakeAll(list, x, y) { queue.length = 0; const l = list.slice().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)); for (const k of l) { k._wait = true; queue.push(k); } for (let i = 0; i < 6; i++) step(); }
  function step() { const k = queue.shift(); if (k && !k._cv) bakeRock(k); }      // one a frame, so a big field never stops the game
  return { T, titlePlanet, L, planet, drawPlanet, rock, bakeAll, step, fbm, noise, h3, mix, rgb, sm, canvas, clear: () => { cache.clear(); queue.length = 0; }, forget: (n) => { for (const k of [...cache.keys()].slice(0, Math.max(0, cache.size - n))) cache.delete(k); }, left: () => queue.length };
})();
