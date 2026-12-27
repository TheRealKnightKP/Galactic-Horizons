// skin.js - the ships, lit and alive (V1.16.0). Module SKIN.
//
// Franco's drawings are never changed. Everything here is worked out from them once per ship and laid on top while it flies:
//   light    his black lines say where every panel is, so each panel gets a bevel and the whole hull a belly. The sun of the level is always in the same
//            place, so the light slides over a ship as it turns (four pictures: lit from the nose, the tail, above, below; two are blended at a time)
//   glow     his veins, strips, crystals and drives are the brightest colours of a drawing. They become lamps, and a pulse runs through them
//   bank     a ship leans into its turns
//   fire     every engine of a ship has its own flame (JET, measured on the drawings)
//   damage   scorches and cracks with embers in them, more of them the less hull is left
const SKIN = (function () {
  "use strict";
  const T = { max: 460, big: 640, phone: 0.68, frames: 10, light: 0.95, bank: 0.24, sun: [-0.62, -0.78] };
  const JET = {                                                  // where the engines are: along the ship, across it, how wide. Nose is 0
    Comet: [[0.97, 0.26, 0.10], [0.97, 0.74, 0.10], [0.95, 0.5, 0.05]], Badger: [[0.97, 0.26, 0.10], [0.97, 0.74, 0.10], [0.95, 0.5, 0.05]], Vengeance: [[0.98, 0.29, 0.10], [0.98, 0.71, 0.10], [0.92, 0.48, 0.05]], Retribution: [[0.96, 0.34, 0.09], [0.96, 0.66, 0.09], [0.96, 0.49, 0.05]], Starlight: [[0.79, 0.33, 0.07], [0.79, 0.67, 0.07], [0.77, 0.5, 0.05]],
    CivShuttle: [[0.83, 0.29, 0.06], [0.83, 0.71, 0.06]], CivTender: [[0.94, 0.31, 0.07], [0.94, 0.69, 0.07]], CivLiner: [[0.88, 0.21, 0.05], [0.88, 0.79, 0.05], [0.87, 0.5, 0.06]],
    Raptor: [[0.94, 0.5, 0.15]], Rouge: [[0.85, 0.27, 0.09], [0.85, 0.73, 0.09], [0.79, 0.5, 0.09]], Sprite: [[0.98, 0.39, 0.07], [0.98, 0.6, 0.07]], Corsair: [[0.93, 0.5, 0.16]], Bulwark: [[0.98, 0.2, 0.09], [0.98, 0.8, 0.09], [0.89, 0.5, 0.08]], Healer: [[0.87, 0.5, 0.09], [0.86, 0.24, 0.06], [0.86, 0.76, 0.06]],
    Prometheus: [[0.98, 0.21, 0.07], [0.98, 0.79, 0.07], [0.94, 0.5, 0.08]], Dreadnaught: [[0.905, 0.235, 0.062], [0.905, 0.765, 0.062], [0.875, 0.159, 0.034], [0.875, 0.841, 0.034], [0.925, 0.5, 0.058]], Dominion: [[0.985, 0.5, 0.11]], Ghost: [[0.97, 0.5, 0.07], [0.95, 0.2, 0.05], [0.95, 0.8, 0.05]], Spectre: [[0.98, 0.31, 0.05], [0.98, 0.69, 0.05], [0.97, 0.5, 0.05]],
    Husk: [[0.91, 0.27, 0.09], [0.90, 0.5, 0.09], [0.91, 0.72, 0.09]], Weeper: [[0.86, 0.25, 0.08], [0.80, 0.5, 0.09], [0.86, 0.74, 0.08]], Grasper: [[0.93, 0.5, 0.14]], Choir: [[0.88, 0.5, 0.08]], Carrier: [[0.98, 0.21, 0.06], [0.98, 0.79, 0.06], [0.95, 0.5, 0.07]],
  };
  // MOVING PARTS (V1.16.1). Every joint: the outline it cuts out of the drawing, the point it turns around, and what moves it, in degrees:
  //   a, f  breathing: how far and how fast     h  when it is about to attack     s  with speed or boost     b  with the turn     under  drawn below the hull
  // Only the top half is listed, the other side is the mirror of it. kid: a joint on a joint (a hand on an arm)
  const HALF = {
    Dreadnaught: [
      { p: [[0, 0.02], [0.37, 0.02], [0.43, 0.17], [0.44, 0.25], [0.40, 0.315], [0.33, 0.27], [0.25, 0.165], [0.158, 0.372], [0, 0.395]], c: [0.41, 0.245], a: 2.2, f: 0.017, h: -9, kid: { p: [[0, 0.15], [0.085, 0.155], [0.135, 0.225], [0.152, 0.28], [0.15, 0.374], [0, 0.393]], c: [0.112, 0.225], a: 5, f: 0.031, h: -16 } },
      { p: [[0.03, 0.36], [0.275, 0.345], [0.29, 0.5], [0.03, 0.5]], c: [0.285, 0.44], a: 0.9, f: 0.023, h: 7 } ],
    Prometheus: [{ p: [[0.20, 0.30], [0.235, 0.17], [0.40, 0.05], [0.51, 0.09], [0.51, 0.25], [0.42, 0.268], [0.36, 0.285], [0.29, 0.30]], c: [0.265, 0.315], a: 2.4, f: 0.026, h: -20 }],
    Raptor: [{ p: [[0.22, 0.04], [1, 0.04], [1, 0.31], [0.885, 0.345], [0.60, 0.30], [0.635, 0.17], [0.33, 0.128], [0.22, 0.125]], c: [0.78, 0.315], a: 2, f: 0.05, h: -5, s: 3, b: 3 }],
    Sprite: [{ p: [[0.17, 0.41], [0.27, 0.24], [0.46, 0.16], [0.37, 0.285], [0.37, 0.38]], c: [0.27, 0.395], a: 6, f: 0.11, h: 8, b: 6 }, { p: [[0.50, 0.32], [0.62, 0.13], [0.84, 0.03], [0.99, 0.05], [0.865, 0.165], [0.815, 0.29], [0.70, 0.305], [0.645, 0.345], [0.64, 0.39], [0.545, 0.39]], c: [0.61, 0.375], a: 7, f: 0.11, h: -8, s: -5, b: 5, late: 0.9 }],
    Rouge: [{ p: [[0.24, 0.29], [0.45, 0.01], [0.53, 0.27], [0.38, 0.26]], c: [0.40, 0.28], a: 1.6, f: 0.04, h: 6, b: 5, under: true }, { p: [[0.53, 0.115], [0.87, 0.21], [0.845, 0.335], [0.78, 0.325], [0.53, 0.25]], c: [0.71, 0.235], a: 0.8, f: 0.03, b: 9 }],
    Healer: [{ p: [[0.04, 0.24], [0.57, 0.23], [0.575, 0.335], [0.42, 0.325], [0.10, 0.385], [0.04, 0.41]], c: [0.555, 0.28], a: 2.2, f: 0.022, h: -5 }, { p: [[0.655, 0.18], [0.74, 0.10], [0.92, 0.015], [0.81, 0.11], [0.795, 0.185]], c: [0.735, 0.185], a: 5, f: 0.03, b: 8, under: true }],
    Comet: [{ p: [[0.30, 0.25], [0.985, -0.02], [0.93, 0.115], [0.865, 0.185], [0.83, 0.155], [0.67, 0.12], [0.615, 0.195], [0.56, 0.225]], c: [0.32, 0.262], a: 0.7, f: 0.035, h: 0, s: 8, b: 3, under: true }],
    Vengeance: [{ p: [[0.01, 0.335], [0.675, 0.045], [0.625, 0.205], [0.52, 0.235], [0.48, 0.31]], c: [0.575, 0.225], a: 0.8, f: 0.035, h: 0, s: 4, b: 3 }],
  };
  HALF.Badger = HALF.Comet;
  const flipV = (j) => Object.assign({}, j, { p: j.p.map(([u, v]) => [u, 1 - v]), c: [j.c[0], 1 - j.c[1]], m: -1, kid: j.kid && flipV(j.kid) }), JOINT = {}; for (const k in HALF) JOINT[k] = HALF[k].concat(HALF[k].map(flipV));
  const S = { slow: 0, paints: 0, baked: 0, ms: 0, on: true }, sets = new Map(), cuts = new Map();
  const low = () => gameSettings.quality === "low" || S.slow > 1, mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  // scratch pictures of ships that are gone, used again by the next ship of the same size (V1.37): a new wave does not cost new pictures
  const pool = new Map(); let pooled = 0;
  const get2 = (w, h) => { const l = pool.get(w * 4096 + h); if (l && l.length) { pooled--; return l.pop(); } return mk(w, h); }, give = (c) => { if (!c || pooled > 90) return; const k = c.width * 4096 + c.height; let l = pool.get(k); if (!l) pool.set(k, l = []); l.push(c); pooled++; };
  function free(o) { if (!o || !o._pad) return; give(o._pad); if (o._cut) for (const p of o._cut.values()) { give(p.cv); give(p.knob.cv); } o._pad = o._cut = o._cutJ = o._padS = null; }

  // how far every pixel is from the nearest one that is not `on`
  function dist(on, w, h) {
    const d = new Float32Array(w * h), D = 1.414; for (let i = 0; i < d.length; i++) d[i] = on[i] ? 1e4 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!d[i]) continue; let v = d[i]; if (x) v = Math.min(v, d[i - 1] + 1); else v = 1; if (y) { v = Math.min(v, d[i - w] + 1); if (x) v = Math.min(v, d[i - w - 1] + D); if (x < w - 1) v = Math.min(v, d[i - w + 1] + D); } else v = Math.min(v, 1); d[i] = v; }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (!d[i]) continue; let v = d[i]; if (x < w - 1) v = Math.min(v, d[i + 1] + 1); else v = Math.min(v, 1); if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + D); if (x) v = Math.min(v, d[i + w - 1] + D); } else v = Math.min(v, 1); d[i] = v; }
    return d;
  }
  function blur(a, w, h, n) { let b = new Float32Array(a.length); for (let k = 0; k < n; k++) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; b[i] = (a[i] * 2 + a[x ? i - 1 : i] + a[x < w - 1 ? i + 1 : i]) * 0.25; } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; a[i] = (b[i] * 2 + b[y ? i - w : i] + b[y < h - 1 ? i + w : i]) * 0.25; } } return a; }
  const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  function vn(x, y) { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(X, Y) * (1 - u) + hash(X + 1, Y) * u) * (1 - v) + (hash(X, Y + 1) * (1 - u) + hash(X + 1, Y + 1) * u) * v; }

  function bake(img, w) {
    const t0 = performance.now(), nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height, W = Math.round(Math.min((w > 300 ? T.big : T.max) * (IS_MOBILE ? T.phone : 1), nw, Math.max(IS_MOBILE ? 190 : 280, w * (typeof renderScale === "number" ? Math.max(1, renderScale) : 1) * 2.6))), H = Math.round(W * nh / nw), src = mk(W, H), g = src.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high"; let im = img, iw = nw, ih = nh; while (iw > W * 2.2) { const t = mk(iw >> 1, ih >> 1), q = t.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(im, 0, 0, t.width, t.height); im = t; iw = t.width; ih = t.height; } g.drawImage(im, 0, 0, W, H); let px; try { px = g.getImageData(0, 0, W, H).data; } catch (e) { return null; }
    const N = W * H, solid = new Uint8Array(N), panel = new Uint8Array(N), lum = new Float32Array(N), em = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const r = px[i * 4], G = px[i * 4 + 1], b = px[i * 4 + 2], a = px[i * 4 + 3], l = lum[i] = 0.3 * r + 0.59 * G + 0.11 * b, mx = Math.max(r, G, b), mn = Math.min(r, G, b), sat = mx ? (mx - mn) / mx : 0; solid[i] = a > 110 ? 1 : 0; panel[i] = a > 110 && l > 17 ? 1 : 0;
      if (a > 110) { let e = sat > 0.4 && l > 118 && !(r > 215 && G < 165) ? Math.min(1, (l - 118) / 50) * Math.min(1, (sat - 0.4) / 0.2) : 0; if (b > 170 && r > 75 && G < 80) e = Math.max(e, 0.9); if (b > 190 && b > r * 1.35 && l > 95) e = Math.max(e, 0.75); if (r > 190 && G < 60 && b < 60) e = Math.max(e, 0.5); em[i] = e; }
    }
    const d1 = dist(solid, W, H), d2 = dist(panel, W, H), R = Math.max(6, H * 0.21), B = Math.max(2.5, W * 0.02), ht = new Float32Array(N);
    for (let i = 0; i < N; i++) { if (!solid[i]) continue; const t = Math.min(1, d1[i] / R), u = Math.min(1, d2[i] / B); ht[i] = Math.sqrt(1 - (1 - t) * (1 - t)) * R * 0.66 + Math.sqrt(1 - (1 - u) * (1 - u)) * B * 0.85; } blur(ht, W, H, Math.max(2, Math.round(W / 130)));
    const L = [0, 1, 2, 3].map(() => { const c = mk(W, H); return { c, q: c.getContext("2d"), d: null }; }); for (const l of L) l.d = l.q.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!solid[i]) continue; const gx = -((x < W - 1 ? ht[i + 1] : 0) - (x ? ht[i - 1] : 0)) * 0.62, gy = -((y < H - 1 ? ht[i + W] : 0) - (y ? ht[i - W] : 0)) * 0.62, z = 1 / Math.sqrt(1 + gx * gx + gy * gy), a = px[i * 4 + 3] / 255, ink = panel[i] ? Math.min(1, 0.35 + d1[i] * 0.25) : 0.12;
      [gx * z, -gx * z, gy * z, -gy * z].forEach((v, k) => { const D = L[k].d.data, j = i * 4; if (v > 0) { const s = v * 0.30 + Math.pow(v, 6) * 0.62; D[j] = 255; D[j + 1] = 246; D[j + 2] = 226; D[j + 3] = Math.min(200, s * 255 * ink * a); } else { D[j] = 3; D[j + 1] = 6; D[j + 2] = 22; D[j + 3] = Math.min(205, -v * 0.86 * 255 * a); } });
    }
    for (const l of L) l.q.putImageData(l.d, 0, 0);
    // the lamps: a sharp picture of what shines, and a soft halo of it. Then the pulse, already drawn frame by frame
    const ec = mk(W, H), eq = ec.getContext("2d"), ed = eq.createImageData(W, H); let any = 0;
    for (let i = 0; i < N; i++) { if (!(em[i] > 0.04)) continue; any++; const j = i * 4; ed.data[j] = Math.min(255, px[j] * 1.12 + 18); ed.data[j + 1] = Math.min(255, px[j + 1] * 1.12 + 18); ed.data[j + 2] = Math.min(255, px[j + 2] * 1.12 + 18); ed.data[j + 3] = em[i] * 255; } eq.putImageData(ed, 0, 0);
    const pad = Math.round(W * 0.05), halo = mk((W + pad * 2) >> 2, (H + pad * 2) >> 2), hq = halo.getContext("2d"), sm = mk(halo.width, halo.height), sq = sm.getContext("2d"); sq.imageSmoothingQuality = "high"; sq.drawImage(ec, pad / 4, pad / 4, W / 4, H / 4);
    for (const [r, al] of [[1, 0.16], [2.2, 0.10], [3.6, 0.055]]) { hq.globalAlpha = al; for (let k = 0; k < 10; k++) { const v = k * 0.628; hq.drawImage(sm, Math.cos(v) * r * W / 400, Math.sin(v) * r * W / 400); } }
    const pulse = []; if (any > 20) for (let f = 0; f < T.frames; f++) { const c = mk(W >> 1, H >> 1), q = c.getContext("2d"), p = f / T.frames; q.drawImage(ec, 0, 0, c.width, c.height); q.globalCompositeOperation = "destination-in"; const gr = q.createLinearGradient(c.width, 0, 0, 0); for (let k = 0; k <= 12; k++) { const u = k / 12; let z = Math.abs(((u - p) % 1 + 1.5) % 1 - 0.5); gr.addColorStop(u, "rgba(0,0,0," + Math.exp(-z * z * 60).toFixed(3) + ")"); } q.fillStyle = gr; q.fillRect(0, 0, c.width, c.height); pulse.push(c); }
    // wear: scorches, and cracks with something burning in them
    const DW = W >> 1, DH = H >> 1, dc = mk(DW, DH), dq = dc.getContext("2d"), dd = dq.createImageData(DW, DH), bc = mk(DW, DH), bq = bc.getContext("2d"), bd = bq.createImageData(DW, DH), k1 = 9 / DH, k2 = 13 / DH;
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { if (!solid[y * 2 * W + x * 2]) continue; const j = (y * DW + x) * 4, a = vn(x * k1 * 0.7 + 3, y * k1 * 0.7) * 0.65 + vn(x * k1 * 2 + 9, y * k1 * 2) * 0.35, v = Math.abs(vn(x * k2 + 40, y * k2) * 0.7 + vn(x * k2 * 2.3, y * k2 * 2.3 + 17) * 0.3 - 0.5), s = Math.max(0, a - 0.42) * 4.2, cr = Math.max(0, 1 - v / 0.034) * (a > 0.4 ? 1 : 0); dd.data[j] = 8; dd.data[j + 1] = 5; dd.data[j + 2] = 8; dd.data[j + 3] = Math.min(225, Math.max(s, cr) * 235); if (cr > 0.25) { bd.data[j] = 255; bd.data[j + 1] = 120 + 90 * cr; bd.data[j + 2] = 40; bd.data[j + 3] = cr * 255; } }
    dq.putImageData(dd, 0, 0); bq.putImageData(bd, 0, 0); S.baked++; S.ms += performance.now() - t0;
    return { w: W, h: H, lx: [L[0].c, L[1].c], ly: [L[2].c, L[3].c], any, lamp: ec, halo, pad: pad / W, pulse, burn: dc, ember: bc };
  }
  const key = (img) => (img.src || "?").replace(/Dreadnaught[123]/, "Dreadnaught");
  function get(img, w) { if (img.complete === false) return null; const k = key(img); let b = sets.get(k); if (b === undefined) { b = bake(img, w); if (sets.size > 40) sets.clear(); sets.set(k, b); } return b; }
  // a ship that has lost parts: the same pictures, cut to what is left
  const spare = [];                                              // pictures of a state the ship has left behind, used again for the next one (only the Dominion's: nobody else looks at them)
  const val = (v) => typeof v === "function" ? v() : v;
  // (a few pictures a frame when it is told whose they are: the ship keeps the old ones for those frames, and the explosion covers it)
  function cut(img, w, body, id, lampBody, o) {
    const b = get(img, w); if (!b) return b; if (!id) return o ? (o._skB = b) : b; const k = key(img) + "|" + id; let a = cuts.get(k);
    if (!a) {
      const f = (c, p, m) => { const i = spare.findIndex(z => z.width === c.width && z.height === c.height), n = i < 0 ? mk(c.width, c.height) : spare.splice(i, 1)[0], q = n.getContext("2d"); q.globalCompositeOperation = "copy"; q.drawImage(c, 0, 0); q.globalCompositeOperation = "destination-in"; const e = p ? c.width * b.pad / (1 + 2 * b.pad) : 0; q.drawImage(m, e, e, c.width - e * 2, c.height - e * 2); return n; };
      a = { w: b.w, h: b.h, pad: b.pad, lx: [], ly: [], pulse: [], todo: [() => { body = val(body); }, () => { lampBody = val(lampBody) || body; }] }; const t = a.todo; for (const n of [0, 1]) { t.push(() => { a.lx[n] = f(b.lx[n], 0, body); }); t.push(() => { a.ly[n] = f(b.ly[n], 0, body); }); } t.push(() => { a.lamp = f(b.lamp, 0, lampBody); }, () => { a.halo = f(b.halo, 1, lampBody); }, () => { a.burn = f(b.burn, 0, body); a.ember = f(b.ember, 0, body); }); b.pulse.forEach((c, n) => t.push(() => { a.pulse[n] = f(c, 0, lampBody); }));
      if (cuts.size > 14) for (const [q, v] of cuts) if (!(frameCount - v.u < 600)) cuts.delete(q); if (cuts.size > 60) cuts.clear(); cuts.set(k, a); a.f = -1;      // a state no ship has been in for ten seconds is forgotten (they are a megabyte and more each)
    }
    a.u = frameCount;
    if (a.todo.length && (!o || a.f !== frameCount)) { a.f = frameCount; for (let n = 0; a.todo.length && (!o || n < 1); n++) a.todo.shift()(); if (!a.todo.length && o && o.mod && o._skB && o._skB !== b && o._skB !== a) { const z = o._skB; for (const [q, v] of cuts) if (v === z) cuts.delete(q); spare.push(...z.lx, ...z.ly, z.lamp, z.halo, z.burn, z.ember, ...z.pulse); if (spare.length > 40) spare.length = 40; } } return a.todo.length ? (o && o._skB) || b : o ? (o._skB = a) : a;
  }

  // everything a level will need, worked out before it starts: in the menu a little at a time, at the start whatever is missing
  let todo = [], timer = 0;
  function needs(lv, hero) { const o = new Map(), z = ST.T.size, put = (f, w) => { if (f && !(f.startsWith("code:") && !(imgCache[f] && imgCache[f].src))) o.set(f, Math.max(o.get(f) || 0, w)); }, L = GH_LEVELS[lv]; FOE.paint(); if (hero && SHIPS[hero]) put(SHIPS[hero].image, z[hero] || 40); if (hero === "Retribution") o.delete("Retribution.png"); if (L && L.act) { put("Badger.png", 44); if (L.haven) { put("Hauler.png", 210); put(ENEMIES.Dreadnaught.image, z.Dreadnaught || 900); } } for (const a of L && L.allies || []) { const d = WING.DEF[a[0]]; if (d) put(d.img, d.w); } for (const en of L && L.encounters || []) for (const b of en.boats || []) { const d = WING.DEF[b[1]]; if (d) put(d.img, d.w); put("Hauler.png", 210); } if (L && L.encounters) for (const en of L.encounters) for (const wv of LV.wavesOf(en) || []) for (const q of wv || []) { const d = ENEMIES[q[0]] || FOE.EXTRA[q[0]]; if (d && q[0] !== "Dominion") { put(d.image, z[q[0]] || 60); if (q[0] === "Dreadnaught") put(ENEMIES.Sprite.image, z.Sprite || 60); } } return o; }
  function one() { const [f, w] = todo.shift(), im = getImage(f); if (im.complete && im.naturalWidth) get(im, w); }
  function warm(lv, hero, now) { const keep = needs(lv, hero); if (now) { cuts.clear(); spare.length = 0; } if (now && sets.size > 5) for (const k of [...sets.keys()]) if (![...keep.keys()].some(f => k.endsWith(f.startsWith("code:") ? getImage(f).src : f) || k.includes("Dreadnaught") && f.includes("Dreadnaught"))) sets.delete(k); todo = [...keep].filter(([f]) => !sets.has(key(getImage(f)))); clearTimeout(timer); if (now) { while (todo.length) one(); return; } const step = () => { if (!todo.length) return; try { one(); } catch (e) {} timer = setTimeout(step, 140); }; timer = setTimeout(step, 500); }

  // ── While it flies ─────────────────────────────────────────
  const now = (o) => o._clk === undefined ? frameCount : o._clk;      // the menus and the film have their own clock
  function lean(o, hero) {                                          // how far it is rolled over, -1 to 1
    if (o._skF === frameCount) return o._bank || 0; o._skF = frameCount; const r = o.rotation || 0, d = o._skR === undefined ? 0 : Math.atan2(Math.sin(r - o._skR), Math.cos(r - o._skR)); o._skR = r;
    const v = (-(o.vx || 0) * Math.sin(r) + (o.vy || 0) * Math.cos(r)) / Math.max(1, o.maxSpeed || o.speed || 3), want = Math.max(-1, Math.min(1, hero ? v * 0.95 + d * 17 : v * 0.8 + d * (o.w > 200 ? 30 : 9))); return (o._bank = (o._bank || 0) + (want - (o._bank || 0)) * (hero ? 0.16 : 0.11));
  }
  // on top of the body, already turned: the drawing's nose points left
  function over(c, s, o, b, th, lite, lit) {
    if (!b) return; const w = s.dw, h = s.dh, x = -w / 2, y = -h / 2, ga = c.globalAlpha, sun = T.sun, cs = Math.cos(-th), sn = Math.sin(-th), bank = o._bank || 0; let lx = sun[0] * cs - sun[1] * sn, ly = sun[0] * sn + sun[1] * cs; if (o._mir) lx = -lx; ly += bank * 0.55; const wound = o.maxHp > 0 && !o._god ? Math.max(0, Math.min(1, (0.8 - o.hp / o.maxHp) / 0.62)) : 0;
    if (wound > 0) { c.globalAlpha = ga * wound * 0.9; c.drawImage(b.burn, x, y, w, h); }
    if (!lit) { c.globalAlpha = ga * Math.min(1, Math.abs(lx) * T.light); c.drawImage(b.lx[lx > 0 ? 0 : 1], x, y, w, h); c.globalAlpha = ga * Math.min(1, Math.abs(ly) * T.light); c.drawImage(b.ly[ly > 0 ? 0 : 1], x, y, w, h); } if (low() || lite) { c.globalAlpha = ga; return; } const own = lit && MDL.D3(o.img); if (own && own[4]) { if (wound > 0.25) { c.globalCompositeOperation = "lighter"; c.globalAlpha = ga * Math.min(1, (wound - 0.25) * 1.8) * 0.8; c.drawImage(b.ember, x, y, w, h); c.globalCompositeOperation = "source-over"; } c.globalAlpha = ga; return; }      // it brings its own lights (model.js)
    const id = o._skS || (o._skS = 1 + Math.random() * 97), wind = o._tgActive > 0 || o._fb && o._fb.a ? 1 : 0, sick = wound > 0.5 && ((now(o) * 0.31 + id) | 0) % 7 < 2 ? 0.35 : 1, hot = o._skH = (o._skH || 0) + ((wind || o === player && ST.S.boostOn ? 1 : 0) - (o._skH || 0)) * Math.min(1, 0.12 * (o._padK || 1)); o._skP = ((o._skP || id) + (0.006 + 0.02 * hot) * sick * (o._padK || 1)) % 1; const beat = gameSettings.reduceFlash ? 0.6 : 0.6 + 0.12 * Math.sin(now(o) * 0.05 + id);
    if (b.any === 0) { c.globalAlpha = ga; return; } const gk = lit ? 0.5 : 1; c.globalCompositeOperation = "lighter"; c.globalAlpha = ga * sick * (beat * 0.2 + hot * 0.4) * gk; c.drawImage(b.lamp, x, y, w, h); if (b.pulse.length) { const f = o._skP * T.frames, i = f | 0, k = f - i; c.globalAlpha = ga * sick * (0.75 + 0.25 * hot) * (1 - k) * (lit ? 0.75 : 1); c.drawImage(b.pulse[i % T.frames], x, y, w, h); c.globalAlpha = ga * sick * (0.75 + 0.25 * hot) * k * (lit ? 0.75 : 1); c.drawImage(b.pulse[(i + 1) % T.frames], x, y, w, h); }
    const p = b.pad; c.globalAlpha = ga * sick * (0.42 * beat + 0.5 * hot) * gk; c.drawImage(b.halo, x - p * w, y - p * w, w + 2 * p * w, h + 2 * p * w);
    if (wound > 0.25) { c.globalAlpha = ga * Math.min(1, (wound - 0.25) * 1.8) * (0.7 + 0.35 * Math.sin(now(o) * 0.17 + id)); c.drawImage(b.ember, x, y, w, h); } c.globalCompositeOperation = "source-over"; c.globalAlpha = ga;
  }
  // only the damage, for the ships that bring their own light (model.js)
  function wear(c, w, h, o, b) { if (!b || o._god) return; const wound = Math.max(0, Math.min(1, (0.8 - o.hp / o.maxHp) / 0.62)), ga = c.globalAlpha; if (!(wound > 0)) return; h *= 1 - 0.18 * Math.abs(o._bank || 0); c.globalAlpha = ga * wound * 0.9; c.drawImage(b.burn, -w / 2, -h / 2, w, h); if (wound > 0.25 && !low()) { c.globalCompositeOperation = "lighter"; c.globalAlpha = ga * Math.min(1, (wound - 0.25) * 1.8) * (0.7 + 0.35 * Math.sin(frameCount * 0.17)); c.drawImage(b.ember, -w / 2, -h / 2, w, h); c.globalCompositeOperation = "source-over"; } c.globalAlpha = ga; }
  // the ship: the drawing, its light, and its moving parts. Everything is put together on a scratch picture first, so a wing takes its light with it
  const turn = (j, o, th) => { const t = now(o), id = o._skS || 0, hot = o._skH || 0, sp = o === player ? (ST.S.boostOn || ST.S.dashT > 0 ? 1 : 0) : Math.min(1, Math.hypot(o.vx || 0, o.vy || 0) / Math.max(0.6, o.maxSpeed || o.speed || 3)); o._skV = (o._skV === undefined ? sp : o._skV) + (sp - (o._skV || 0)) * 0.02; const reach = o._hunt ? 0.5 + 0.5 * Math.sin(t * 0.035) : hot; return ((j.rest || 0) + j.a * Math.sin(t * j.f + id + (j.late || 0) + (j.m ? 0.5 : 0)) + (j.h || 0) * reach + (j.s || 0) * o._skV) * (j.m || 1) * Math.PI / 180 + (j.b || 0) * (o._bank || 0) * Math.PI / 180 + (o._dr ? DRD.jaw(o, j) * (j.m || 1) * Math.PI / 180 : 0); };
  function show(c, s, o, b, th, name, lite, erase, gone) {
    const J = !low() && o.w * (ST.S.cam.zt || 1) > 24 ? JOINT[name] : null; if (low()) { const lit = !lite && b && MDL.foe(c, o.img, o._bank, th, s.dw, s.dh); if (!lit) c.drawImage(s.cv, -s.dw / 2, -s.dh / 2, s.dw, s.dh); over(c, s, o, b, th, lite, lit); flash(c, o, () => c.drawImage(s.cv, -s.dw / 2, -s.dh / 2, s.dw, s.dh)); return; }
    // every ship keeps its lit picture and paints it again every fourth frame (you: every second, big ones: every sixth), not all on the same one. The parts still move on every frame
    const k = Math.min(s.cv.width / s.dw, (!lite && MDL.D3(o.img) ? (IS_MOBILE ? 800 : 1120) : 720) / s.dw), P = s.dw * 0.06, W = Math.ceil((s.dw + P * 2) * k), H = Math.ceil((s.dh + P * 2) * k), every = (o === player ? 2 : o.w > 700 ? 8 : o.w > 200 ? 6 : 4) * (S.slow ? 2 : 1); let pad = o._pad; o._padN = (o._padN === undefined ? 9 : o._padN) + (SUB ? 0 : 1);
    if (!pad || pad.width !== W || pad.height !== H) { free(o); pad = o._pad = get2(W, H); o._padN = 9; }
    if (o._padN >= every || o._padS !== s || o._padB !== b || o._padL !== lite || o._padJ !== J || o._padG !== gone) { o._padK = Math.min(6, o._padN); o._padN = o._padS ? 0 : (S.paints * 7) % every; o._padS = s; o._padB = b; o._padL = lite; o._padJ = J; o._padG = gone; S.paints++; const q = pad.getContext("2d"); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, W, H); q.setTransform(k, 0, 0, k, W / 2, H / 2); const lit = !lite && MDL.foe(q, o.img, o._bank, th, s.dw, s.dh); if (!lit) q.drawImage(s.cv, -s.dw / 2, -s.dh / 2, s.dw, s.dh); over(q, s, o, b, th, lite, lit); if (erase) erase(q, o, s, k, W, H); if (J) dissect(o, J, pad, s, k); }
    const all = () => c.drawImage(pad, 0, 0, W, H, -W / k / 2, -H / k / 2, W / k, H / k); if (!J) { all(); flash(c, o, all); return; }
    const part = (j) => { const p = o._cut.get(j), x = (j.c[0] - 0.5) * s.dw, y = (j.c[1] - 0.5) * s.dh; c.save(); c.translate(x, y); c.rotate(turn(j, o)); c.translate(-x, -y); c.drawImage(p.cv, p.x, p.y, p.w, p.h); if (j.kid) { knob(j.kid); if (!(name === "Dreadnaught" && DRD.handOut(o, j))) part(j.kid); } c.restore(); }, knob = (j) => { const p = o._cut.get(j).knob; c.drawImage(p.cv, p.x, p.y, p.w, p.h); };
    const ship = () => { for (const j of J) if (j.under) part(j); all(); for (const j of J) if (!j.under) { knob(j); part(j); } }; ship(); flash(c, o, ship);
  }
  // it was hit: the ship burns bright for a moment, its own picture added to itself. It used to turn into a white paper shape, and on a big one that was the whole screen
  function flash(c, o, again) { if (!(o._hitF > 0) || typeof IMP === "undefined") return; const a = Math.min(1, IMP.white(o)) * (o.w > 500 ? 0.4 : o.w > 180 ? 0.7 : 1); if (a < 0.02) return; const g = c.globalAlpha; c.globalCompositeOperation = "lighter"; c.globalAlpha = g * a; again(); if (a > 0.6) { c.globalAlpha = g * (a - 0.45); again(); } c.globalCompositeOperation = "source-over"; c.globalAlpha = g; }
  // (every piece is cut a hair too big, so no line shows where it was taken out)
  // takes the moving parts out of a freshly painted ship: one small picture for each, one for the joint itself (so it never shows a gap), and what is left is the hull
  function dissect(o, J, pad, s, k) {
    const W = pad.width, H = pad.height, X = (u) => (u - 0.5) * s.dw * k + W / 2, Y = (v) => (v - 0.5) * s.dh * k + H / 2, old = o._cut && o._cutJ === J ? o._cut : null, M = new Map(), trace = (q, p) => { p.forEach(([u, v], i) => q[i ? "lineTo" : "moveTo"](X(u), Y(v))); q.closePath(); };
    const piece = (b, was, shape) => { const x = Math.max(0, Math.floor(X(b[0]))), y = Math.max(0, Math.floor(Y(b[1]))), w = Math.max(1, Math.min(W, Math.ceil(X(b[2]))) - x), h = Math.max(1, Math.min(H, Math.ceil(Y(b[3]))) - y), cv = was && was.width === w && was.height === h ? was : get2(w, h), q = cv.getContext("2d"); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, w, h); q.setTransform(1, 0, 0, 1, -x, -y); q.beginPath(); shape(q); q.fill("evenodd"); q.lineWidth = 3.5; q.lineJoin = "round"; q.stroke(); q.globalCompositeOperation = "source-in"; q.drawImage(pad, 0, 0); return { cv, x: (x - W / 2) / k, y: (y - H / 2) / k, w: w / k, h: h / k }; };
    const take = (j) => { const u = j.p.map(q => q[0]), v = j.p.map(q => q[1]), was = old && old.get(j), r = 0.022; const p = piece([Math.min(...u), Math.min(...v), Math.max(...u), Math.max(...v)], was && was.cv, q => { trace(q, j.p); if (j.kid) trace(q, j.kid.p); }); p.knob = piece([j.c[0] - r, j.c[1] - r * s.dw / s.dh, j.c[0] + r, j.c[1] + r * s.dw / s.dh], was && was.knob.cv, q => q.arc(X(j.c[0]), Y(j.c[1]), r * s.dw * k, 0, 6.2832)); M.set(j, p); if (j.kid) take(j.kid); };
    J.forEach(take); const q = pad.getContext("2d"); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = "destination-out"; q.beginPath(); for (const j of J) trace(q, j.p); q.fill(); q.globalCompositeOperation = "source-over"; o._cut = M; o._cutJ = J;
  }
  // for the title and the film: a ship that is not in a fight. a: where its nose points, t: seconds
  const dolls = {}; function doll(c, id, img, name, x, y, w, a, t, f) {
    if (!img.complete || !img.naturalWidth) return false; const o = dolls[id] || (dolls[id] = { _skS: 1 + Object.keys(dolls).length * 2.3 }); o.w = w; o.h = w * 0.75; o._clk = t * 60; o._skP = (t * 0.4 + o._skS) % 1; o._bank = f.bank || 0; o._skV = f.speed === undefined ? 0.5 : f.speed; o._skH = f.hot || 0; o._tgActive = f.hot > 0 ? 1 : 0; o.maxSpeed = 1; o.vx = o._skV; const s = LOOK.sprite(img, w, w * 0.75, "");
    c.save(); c.globalAlpha = f.alpha === undefined ? 1 : f.alpha; c.translate(x, y); c.rotate(a); if (f.fire) { const g = c.globalAlpha; fire(c, o, false, f.col || "#6fb4ff", f.fire, f.fire > 1, name); c.globalAlpha = g; } c.rotate(Math.PI); if (MDL.big(name, c, w, o._bank, o._skV)) { c.restore(); return true; } c.scale(1, 1 - T.bank * Math.abs(o._bank)); show(c, s, o, get(img, Math.max(w, 60)), a + Math.PI, name); o.type = name; GEAR.dress(c, o, a + Math.PI, true); c.restore(); return true;
  }
  // one flame for every engine. Turned with the ship, nose to the right
  // engine fire (V1.38): three painted flames a colour, one after the other, instead of a flat leaf. The nozzle is on the right side of the picture
  const jets = new Map(); function jet3(col) {
    let a = jets.get(col); if (a) return a; const W = 112, H = 48; a = [0, 1, 2].map(v => LOOK.dye(LOOK.maskOf("jet" + v, W, H, (x, y) => { const u = 1 - x / W, r = (y - H / 2) / (H / 2), n = vn(u * 5 + v * 11, r * 2.2 + 5 + v) * 0.6 + vn(u * 11 + v * 7, r * 5 + 20) * 0.4, w = Math.pow(1 - u, 0.62) * (u < 0.09 ? 0.3 + 0.7 * Math.sqrt(1 - Math.pow(1 - u / 0.09, 2)) : 1) * (0.80 + 0.30 * n) * 0.92, q = r / Math.max(0.03, w), I = Math.exp(-q * q * 2.9) * Math.pow(1 - u, 0.42) * (0.70 + 0.55 * n), c0 = Math.max(0, Math.min(1, (I - 0.50) / 0.34)); return [I * 1.25 - 0.03, c0 * c0]; }), col));
    if (jets.size > 24) jets.clear(); jets.set(col, a); return a;
  }
  function burn(c, col, x, y, L, W, seed, al) { const P = jet3(col), f = frameCount + seed * 5; c.globalAlpha = al; c.drawImage(P[(f >> 2) % 3], x - L, y - W / 2, L, W); c.globalAlpha = al * 0.55; c.drawImage(P[((f >> 1) + 1) % 3], x - L * 0.66, y - W * 0.36, L * 0.66, W * 0.72); }
  function fire(c, o, isP, col, k, boost, name) {
    const J = JET[name]; if (!J) return false; const w = o.w, h = o.h * (1 - T.bank * Math.abs(o._bank || 0)), big = o.w > 140 ? 0.6 : 1; c.save(); c.globalCompositeOperation = "lighter";
    J.forEach(([u, v, z], i) => { if (o.kit && o._engOut && i === J.length - 1) return; const x = (0.5 - u) * w, y = (0.5 - v) * h * (o.w && o.h ? 1 : 1), W = z * w * 0.5, fl = 0.82 + 0.18 * Math.sin(now(o) * (1.1 + i * 0.23) + i * 2 + (o._skS || 0)), L = (W * 2.2 + w * 0.36 * k * z * 8) * big * fl * (boost ? 1.75 : 1);
      LOOK.light(c, x - L * 0.18, y, W * 2.4 + L * 0.22, col, 0.42 * Math.min(1, k)); burn(c, col, x + W * 0.35, y, L * 1.12, W * 3.0, i + Math.round((o._skS || 0) * 7), 0.95);
      if (boost && !low()) for (let d = 0; d < 4; d++) LOOK.light(c, x - L * (0.20 + d * 0.17), y, W * (1.05 - d * 0.18), "#ffffff", 0.75 - d * 0.13); });
    c.restore(); return true;
  }
  return { burn, free, wear, show, doll, JOINT, turn, warm, needs, T, S, JET, get, cut, bake, lean, over, fire, clear: () => { sets.clear(); cuts.clear(); pool.clear(); pooled = 0; }, held: () => cuts.size };
})();
