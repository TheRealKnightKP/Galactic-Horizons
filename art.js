// art.js - code-made planets, asteroids, clouds and metal plates (R8, V1.13.2). Module ART.
//
// Everything is drawn once, pixel by pixel, into a small canvas and then only stamped, so it costs nothing while you play. One light for the whole
// game: it comes from the upper left.
//   planet({ c1, c2, c3, kind, seed })   kind: gas | rock | ice | ocean | lava. c1 lit colour, c2 dark colour, c3 a third one (optional)
//   rock(k)                              an asteroid of level.js (k.pts = radii, k.r); null until its turn comes
const ART = (function () {
  "use strict";
  const L = [-0.52, -0.56, 0.645], T = { planet: 520, planetLow: 280 };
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
    if (p.pic && !(p.pic.complete && !p.pic.naturalWidth)) return null;      // it is painted already, or its picture is on the way
    const dim = p.dim === undefined ? 1 : p.dim, key = [p.c1, p.c2, p.c3, p.kind, p.seed, p.x, dim].join(); let cv = cache.get(key); if (cv) return cv;
    const N = gameSettings.quality === "high" ? T.planet : T.planetLow, R = N / 2 / 1.09, C = N / 2; cv = canvas(N, N); const c = cv.getContext("2d"), im = c.createImageData(N, N), D = im.data;
    const A = rgb(p.c1), B = rgb(p.c2), X = p.c3 ? rgb(p.c3) : mix(A, [255, 255, 255], 0.5), kind = p.kind || "rock", sd = p.seed === undefined ? Math.round(p.x || 0) % 97 : p.seed, tl = 0.35, ct = Math.cos(tl), st = Math.sin(tl), atm = mix(A, [190, 220, 255], 0.55);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5 - C) / R, y = (j + 0.5 - C) / R, d2 = x * x + y * y, o = (j * N + i) * 4;
      if (d2 > 1.19) continue;
      const dd = Math.sqrt(d2), airL = sm(-0.35, 0.7, (x * L[0] + y * L[1]) / Math.max(0.01, dd)), airK = 1 - sm(1, 1.085, dd), air = 0.59 * airK * airK * airL; if (d2 >= 1) { D[o] = atm[0]; D[o + 1] = atm[1]; D[o + 2] = atm[2]; D[o + 3] = 255 * air; continue; }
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
      const e = Math.min(1, (1 - dd) * R / 1.4), al = e + (1 - e) * air, w = e / Math.max(0.004, al); D[o] = Math.min(255, r + atm[0] * rim) * w + atm[0] * (1 - w); D[o + 1] = Math.min(255, g + atm[1] * rim) * w + atm[1] * (1 - w); D[o + 2] = Math.min(255, b + atm[2] * rim) * w + atm[2] * (1 - w); D[o + 3] = 255 * al;      // the edge of the ground melts into the air around it
    }
    c.putImageData(im, 0, 0); cache.set(key, cv); if (cache.size > 14) cache.delete(cache.keys().next().value); return cv;
  }
  function drawPlanet(c, p, sx, sy, r) {
    const im = p.pic; if (im && im.complete && im.naturalWidth) { const hx = r * (p.ring ? 2.09 : 1.09), hy = r * (p.ring ? 1.11 : 1.09); c.drawImage(im, sx - hx, sy - hy, hx * 2, hy * 2); return; }      // painted in advance by tools/planets, rings and all
    const cv = planet(p), q = r * 1.09; if (!cv) return;
    if (p.ring) ring(c, p, sx, sy, r, true); c.drawImage(cv, sx - q, sy - q, q * 2, q * 2); if (p.ring) ring(c, p, sx, sy, r, false);
  }
  // the world behind the title and the opening: the same planet, baked once at full size into a picture
  let title = null; const TP = { c1: "#8fb4dc", c2: "#1d3f6e", c3: "#7d8a63", kind: "ocean", seed: 5, ring: false };
  function titlePlanet(c, sx, sy, r) { title = title || getImage("Title_Planet.webp"); const q = r * 1.09; if (title.complete && title.naturalWidth) c.drawImage(title, sx - q, sy - q, q * 2, q * 2); else drawPlanet(c, TP, sx, sy, r); }
  // ice and dust in hundreds of thin bands, with the shadow of the planet across them. Painted once, in two halves: one goes behind the planet, the other in front
  const RG = { r0: 1.28, r1: 2.16, flat: 0.25 };
  function bakeRing(p) {
    const key = "ring" + [p.ringC || p.c1, p.seed, p.dim].join(), had = cache.get(key); if (had) return had;
    const hi = gameSettings.quality === "high", W = hi ? 760 : 420, S1 = W / 2 / RG.r1, H = Math.ceil(W * RG.flat), A = mix(rgb(p.ringC || p.c1), [235, 240, 255], 0.35), B = mix(A, [70, 60, 60], 0.45), dim = p.dim === undefined ? 1 : Math.min(1, p.dim * 1.5), sd = (p.seed || 0) % 50, two = [canvas(W, H), canvas(W, H)], im = two.map(c => c.getContext("2d").createImageData(W, H));
    const N = 512, op = new Float32Array(N), tn = new Float32Array(N); for (let i = 0; i < N; i++) { const q = i / N; let a = 0.25 + 0.75 * sm(0.3, 0.7, noise(q * 13 + sd, 1, 0) * 0.6 + noise(q * 60 + sd, 2, 0) * 0.4); a *= sm(0, 0.05, q) * (1 - sm(0.93, 1, q)); a *= 1 - 0.92 * sm(0.022, 0.012, Math.abs(q - 0.62)); a *= 1 - 0.7 * sm(0.008, 0.004, Math.abs(q - 0.86)); if (q < 0.2) a *= 0.35 + q * 2; op[i] = a * (0.75 + 0.35 * noise(q * 190 + sd, 3, 0)); tn[i] = noise(q * 24 + sd, 4, 0); }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = (i + 0.5 - W / 2) / S1, y = (j + 0.5 - H / 2) / S1 / RG.flat, d = Math.hypot(x, y); if (d < RG.r0 || d > RG.r1) continue; const q = (d - RG.r0) / (RG.r1 - RG.r0) * (N - 1) | 0, o = (j * W + i) * 4;
      // the planet stands between the light (upper left, a little in front) and this piece of ring
      const along = x * 0.62 + y * 0.78, across = Math.abs(x * 0.78 - y * 0.62), dark = along > 0 ? 0.9 * sm(1.04, 0.93, across) : 0, l = (1 - dark) * dim * (0.82 + 0.22 * noise(x * 40, y * 40, sd)), t = tn[q], back = y < 0 ? 0 : 1, D = im[back].data; D[o] = (B[0] + (A[0] - B[0]) * t) * l; D[o + 1] = (B[1] + (A[1] - B[1]) * t) * l; D[o + 2] = (B[2] + (A[2] - B[2]) * t) * l; D[o + 3] = 235 * op[q]; }
    two.forEach((c, i) => c.getContext("2d").putImageData(im[i], 0, 0)); cache.set(key, two); return two;
  }
  function ring(c, p, sx, sy, r, back) { const cv = bakeRing(p)[back ? 0 : 1], w = r * RG.r1; c.save(); c.translate(sx, sy); c.rotate(-0.35); c.drawImage(cv, -w, -w * RG.flat, w * 2, w * 2 * RG.flat); c.restore(); }

  // ── Asteroids: a lumpy ball cut to the shape the game collides with ──
  const PAL = { rock: ["#8d8173", "#2b2722"], iron: ["#8a8f98", "#23262c"], ice: ["#b9d6ea", "#2c4a63"], rust: ["#a86a45", "#33190f"], ember: ["#7a5a55", "#1d1012"], hot: ["#d8622a", "#3a0f08"], crystal: ["#d6f6ff", "#2f7fae"], bone: ["#cbb894", "#3d2f24"] };
  // the ground of an asteroid: a painted tile of slopes and shade (tools/planets/rock.c) laid over a lumpy ball. The light is worked out for the way each rock is turned
  let _gnd = null, _gwait = false; function ground() { if (_gnd) return _gnd; const im = getImage("rock_ground.webp"); if (!im.complete) return (_gwait = true, null); _gwait = false; if (!im.naturalWidth) return null; try { const c = canvas(512, 512), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, 512, 512); _gnd = x.getImageData(0, 0, 512, 512).data; } catch (e) { _gnd = null; } return _gnd; }
  // every pixel of one rock. Nothing from outside is used in here: the same text also runs in a worker
  function stone(k, G) {
    const pad = 4, hi = k.hi, L = k.L, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, n = k.pts.length, M = Math.max(...k.pts) * 1.03, q = Math.max(0.55, Math.min(hi ? 1.9 : 1.3, (hi ? 210 : 150) / k.r)), N = Math.ceil(M * 2 * q) + pad * 2, C = N / 2, D = new Uint8ClampedArray(N * N * 4);
    const A = k.A, B = k.B, ca = Math.cos(k.rot || 0), sa = Math.sin(k.rot || 0), lx = L[0] * ca + L[1] * sa, ly = -L[0] * sa + L[1] * ca, ox = (Math.abs(k.x) * 0.37 | 0) % 512, oy = (Math.abs(k.y) * 0.53 | 0) % 512, cry = !!k.cry || k.pal === "crystal", hot = !!k.hot || k.pal === "hot", TS = 0.62 + 40 / k.r;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5 - C) / q, y = (j + 0.5 - C) / q, dd = Math.hypot(x, y) || 1e-6, a = (Math.atan2(y, x) / 6.28319 + 1) % 1 * n, i0 = a | 0, f = a - i0, r0 = k.pts[i0 % n], r1 = k.pts[(i0 + 1) % n], o = (j * N + i) * 4;
      if (cry) {      // cut like a gem: one flat face for every side and a table on top
        const m = Math.PI / n, R = r0 * r1 * Math.sin(2 * m) / (r0 * Math.sin(2 * m * (1 - f)) + r1 * Math.sin(2 * m * f)), d = dd / R; if (d >= 1.02) continue; const mid = (i0 + 0.5) / n * 6.28319, top = d < 0.46, tl = top ? 0 : d < 0.72 ? 0.5 : 0.86, nx = Math.cos(mid) * tl, ny = Math.sin(mid) * tl, nz = Math.sqrt(1 - tl * tl), nl = Math.max(0, nx * lx + ny * ly + nz * L[2]);
        const edge = Math.max(top ? 0 : 1 - Math.min(f, 1 - f) * dd * 2 * m / 1.1, 1 - Math.abs(d - 0.46) * R / 1.1, d > 0.4 ? 1 - Math.abs(d - 0.72) * R / 1.1 : 0), deep = 0.5 + 0.5 * Math.sin(x * 0.21 + y * 0.13 + i0 * 2.1), t = Math.min(1, 0.10 + nl * 0.95 + deep * 0.16), sp = Math.pow(nl, 9) * 0.9 + Math.max(0, edge) * 0.4; for (let z = 0; z < 3; z++) D[o + z] = Math.min(255, (B[z] * 0.7 + (A[z] - B[z] * 0.7) * t) + 255 * sp); D[o + 3] = 245 * sm(1.02, 1.02 - 1.6 / (R * q), d); continue;
      }
      let gx = 0, gy = 0, gs = 0.5, lx0 = 0, ly0 = 0, u = 0, v = 0, w = 0; if (G) { u = (x * TS + ox) & 511; v = (y * TS + oy) & 511; w = (v * 512 + u) * 4; gx = (G[w] - 128) / 75; gy = (G[w + 1] - 128) / 75; gs = G[w + 2] / 255; const w2 = (((y * TS * 0.27 + ox) & 511) * 512 + ((x * TS * 0.27 + oy) & 511)) * 4; lx0 = (G[w2] - 128) / 75; ly0 = (G[w2 + 1] - 128) / 75; }
      const e = f * f * (3 - 2 * f), R = (r0 + (r1 - r0) * (f * 0.45 + e * 0.55)) * (1 + (gs - 0.5) * 0.05), d = dd / R; if (d >= 1.01) continue; const s = 0.16 * d + 0.76 * Math.pow(d, 3.2), z = Math.sqrt(Math.max(0.02, 1 - s * s)), nx = x / dd * s - (gx * 0.75 + lx0 * 0.4) * z, ny = y / dd * s - (gy * 0.75 + ly0 * 0.4) * z, l = Math.hypot(nx, ny, z), nl = (nx * lx + ny * ly + z * L[2]) / l, lit = Math.max(0, nl) * 1.12, sh = 0.36 + gs * 1.02, back = Math.max(0, -(nx * lx + ny * ly) / l - 0.35) * 0.35, rim = 1 - 0.55 * sm(0.86, 1, d);
      for (let q2 = 0; q2 < 3; q2++) D[o + q2] = Math.min(255, (A[q2] * lit * sh + B[q2] * (0.34 + 0.3 * sh)) * rim + [70, 96, 150][q2] * back); if (hot && G) { const g = sm(0.47, 0.30, gs) * (0.5 + 0.5 * z); D[o] = Math.min(255, D[o] + 255 * g); D[o + 1] = Math.min(255, D[o + 1] + 105 * g * g); D[o + 2] = Math.min(255, D[o + 2] + 24 * g * g); } D[o + 3] = 255 * sm(1.01, 1.01 - 1.6 / (R * q), d);
    }
    return { D, N, w: N / q };
  }
  const brief = (k) => { const P = PAL[k.pal] || PAL.rock; return { x: k.x, y: k.y, r: k.r, pts: k.pts, rot: k.rot, pal: k.pal, cry: !!k.cry, hot: !!k.hot, hi: gameSettings.quality === "high", L, A: rgb(P[0]), B: rgb(P[1]) }; };
  function put(k, cv, w) { k._cv = cv; k._q = w; k._at = performance.now(); if (k._key) made.set(k._key, [cv, w]); }
  function bakeRock(k) { const o = stone(brief(k), ground()), cv = canvas(o.N, o.N); cv.getContext("2d").putImageData(new ImageData(o.D, o.N, o.N), 0, 0); put(k, cv, o.w); return cv; }
  // Rocks are made next to the game, in a worker (V1.39): a field of a hundred used to stop it for more than half a second and then make every frame of the first seconds late.
  // made: what is done already, by level, so trying again is instant. flying: what the worker has. If it does not answer, the old way still works
  const made = new Map(), flying = new Map(); let _wk = null, _id = 0, _quiet = 0;
  function worker() {
    if (_wk !== null) return _wk; _wk = false; if (window.GH_NOWORKER || typeof Worker === "undefined" || typeof createImageBitmap === "undefined") return false;
    try {
      const src = "const stone = " + stone.toString() + "; let G = null; onmessage = async (e) => { const m = e.data; if (m.G !== undefined) { G = m.G; return; } const o = stone(m.k, G); let b = null; try { b = await createImageBitmap(new ImageData(o.D, o.N, o.N)); } catch (x) {} if (b) postMessage({ id: m.id, b, w: o.w }, [b]); else postMessage({ id: m.id, D: o.D, N: o.N, w: o.w }, [o.D.buffer]); };";
      _wk = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" }))); _wk.onerror = () => { _wk = false; for (const k of flying.values()) queue.unshift(k); flying.clear(); };
      _wk.onmessage = (e) => { const m = e.data, k = flying.get(m.id); flying.delete(m.id); _quiet = 0; if (k && !k._cv) { let cv = m.b; if (!cv) { cv = canvas(m.N, m.N); cv.getContext("2d").putImageData(new ImageData(m.D, m.N, m.N), 0, 0); } put(k, cv, m.w); } send(); };
      _wk.postMessage({ G: ground() });
    } catch (e) { _wk = false; } return _wk;
  }
  function send() { if (!_wk) return; while (queue.length && flying.size < 4) { const k = queue.shift(); if (k._cv) continue; flying.set(++_id, k); _wk.postMessage({ id: _id, k: brief(k) }); } }
  // one mission's rocks, the nearest to x, y first. key: they are kept under it (three missions at most)
  function bakeAll(list, x, y, key, early) {
    queue.length = 0; if (key) { const q = key + gameSettings.quality + "|"; const L0 = [...new Set([...made.keys()].map(k => k.split("|")[0] + "|"))].filter(k => k !== q); while (L0.length > (IS_MOBILE ? 1 : 2)) { const d = L0.shift(); for (const k of [...made.keys()]) if (k.startsWith(d)) made.delete(k); } list.forEach((k) => { k._key = q + (k.x | 0) + "," + (k.y | 0) + "," + k.r.toFixed(1); const m = made.get(k._key); if (m) { k._cv = m[0]; k._q = m[1]; k._at = 0; } }); }
    for (const k of list.filter(k => !k._cv).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))) { k._wait = true; queue.push(k); } if (!_gnd && (ground(), _gwait)) { getImage("rock_ground.webp").addEventListener("load", () => step(), { once: true }); return; } if (worker()) { _quiet = 0; send(); return; } if (early) { queue.length = 0; return; } const t0 = performance.now(); for (let i = 0; i < 6 || queue.length && performance.now() - t0 < 600; i++) step();
  }
  function rock(k) { if (k._cv) return k._cv; if (!k._wait) { k._wait = true; queue.push(k); } return null; }
  function step() {                                              // once a frame
    if (!queue.length && !flying.size) return; if (!_gnd && (ground(), _gwait)) return;
    if (worker()) { send(); if (++_quiet < 90 || !flying.size) return; const [id, k] = flying.entries().next().value; flying.delete(id); if (!k._cv) bakeRock(k); return; } const k = queue.shift(); if (k && !k._cv) bakeRock(k);      // one a frame, so a big field never stops the game
  }
  return { T, ground, waiting: () => !_gnd && (ground(), _gwait), titlePlanet, L, planet, drawPlanet, rock, bakeAll, step, fbm, noise, h3, mix, rgb, sm, canvas, clear: () => { cache.clear(); queue.length = 0; }, forget: (n) => { for (const k of [...cache.keys()].slice(0, Math.max(0, cache.size - n))) cache.delete(k); }, left: () => queue.length + flying.size, busy: () => _wk !== false, made };
})();
