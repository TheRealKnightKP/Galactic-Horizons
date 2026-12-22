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
    Raptor: [[0.94, 0.5, 0.15]], Rouge: [[0.85, 0.27, 0.09], [0.85, 0.73, 0.09], [0.79, 0.5, 0.09]], Sprite: [[0.98, 0.39, 0.07], [0.98, 0.6, 0.07]], Corsair: [[0.93, 0.5, 0.16]], Bulwark: [[0.98, 0.2, 0.09], [0.98, 0.8, 0.09], [0.89, 0.5, 0.08]], Healer: [[0.87, 0.5, 0.09], [0.86, 0.24, 0.06], [0.86, 0.76, 0.06]],
    Prometheus: [[0.98, 0.21, 0.07], [0.98, 0.79, 0.07], [0.94, 0.5, 0.08]], Dreadnaught: [[0.94, 0.22, 0.08], [0.94, 0.78, 0.08], [0.94, 0.5, 0.06]], Dominion: [[0.985, 0.5, 0.11]], Ghost: [[0.97, 0.5, 0.07], [0.95, 0.2, 0.05], [0.95, 0.8, 0.05]], Spectre: [[0.98, 0.31, 0.05], [0.98, 0.69, 0.05], [0.97, 0.5, 0.05]],
  };
  const S = { baked: 0, ms: 0, on: true }, sets = new Map(), cuts = new Map();
  const low = () => gameSettings.quality === "low", mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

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
    const t0 = performance.now(), nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height, W = Math.round(Math.min((w > 300 ? T.big : T.max) * (IS_MOBILE ? T.phone : 1), nw, Math.max(150, w * (typeof renderScale === "number" ? Math.max(1, renderScale) : 1) * 2.6))), H = Math.round(W * nh / nw), src = mk(W, H), g = src.getContext("2d", { willReadFrequently: true });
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
    return { w: W, h: H, lx: [L[0].c, L[1].c], ly: [L[2].c, L[3].c], lamp: ec, halo, pad: pad / W, pulse, burn: dc, ember: bc };
  }
  const key = (img) => (img.src || "?").replace(/Dreadnaught[123]/, "Dreadnaught");
  function get(img, w) { const k = key(img); let b = sets.get(k); if (b === undefined) { b = bake(img, w); if (sets.size > 40) sets.clear(); sets.set(k, b); } return b; }
  // a ship that has lost parts: the same pictures, cut to what is left
  const val = (v) => typeof v === "function" ? v() : v;
  // (a few pictures a frame when it is told whose they are: the ship keeps the old ones for those frames, and the explosion covers it)
  function cut(img, w, body, id, lampBody, o) {
    const b = get(img, w); if (!b) return b; if (!id) return o ? (o._skB = b) : b; const k = key(img) + "|" + id; let a = cuts.get(k);
    if (!a) {
      const f = (c, p, m) => { const n = mk(c.width, c.height), q = n.getContext("2d"); q.drawImage(c, 0, 0); q.globalCompositeOperation = "destination-in"; const e = p ? c.width * b.pad / (1 + 2 * b.pad) : 0; q.drawImage(m, e, e, c.width - e * 2, c.height - e * 2); return n; };
      a = { w: b.w, h: b.h, pad: b.pad, lx: [], ly: [], pulse: [], todo: [() => { body = val(body); }, () => { lampBody = val(lampBody) || body; }] }; const t = a.todo; for (const n of [0, 1]) { t.push(() => { a.lx[n] = f(b.lx[n], 0, body); }); t.push(() => { a.ly[n] = f(b.ly[n], 0, body); }); } t.push(() => { a.lamp = f(b.lamp, 0, lampBody); }, () => { a.halo = f(b.halo, 1, lampBody); }, () => { a.burn = f(b.burn, 0, body); a.ember = f(b.ember, 0, body); }); b.pulse.forEach((c, n) => t.push(() => { a.pulse[n] = f(c, 0, lampBody); }));
      if (cuts.size > 60) cuts.clear(); cuts.set(k, a); a.f = -1;
    }
    if (a.todo.length && (!o || a.f !== frameCount)) { a.f = frameCount; for (let n = 0; a.todo.length && (!o || n < 2); n++) a.todo.shift()(); } return a.todo.length ? (o && o._skB) || b : o ? (o._skB = a) : a;
  }

  // everything a level will need, worked out before it starts: in the menu a little at a time, at the start whatever is missing
  let todo = [], timer = 0;
  function needs(lv, hero) { const o = new Map(), z = ST.T.size, put = (f, w) => { if (f && !f.startsWith("code:")) o.set(f, Math.max(o.get(f) || 0, w)); }, L = GH_LEVELS[lv]; if (hero && SHIPS[hero]) put(SHIPS[hero].image, z[hero] || 40); if (hero === "Retribution") o.delete("Retribution.png"); if (L && L.act) { put("Badger.png", 34); if (L.haven) put("Hauler.png", 210); } if (L && L.encounters) for (const en of L.encounters) for (const wv of LV.wavesOf(en) || []) for (const q of wv || []) { const d = ENEMIES[q[0]]; if (d && q[0] !== "Dominion") put(d.image, z[q[0]] || 60); } return o; }
  function one() { const [f, w] = todo.shift(), im = getImage(f); if (im.complete && im.naturalWidth) get(im, w); }
  function warm(lv, hero, now) { const keep = needs(lv, hero); if (now && sets.size > 12) for (const k of [...sets.keys()]) if (![...keep.keys()].some(f => k.endsWith(f) || k.includes("Dreadnaught") && f.includes("Dreadnaught"))) sets.delete(k); todo = [...keep].filter(([f]) => !sets.has(key(getImage(f)))); clearTimeout(timer); if (now) { while (todo.length) one(); return; } const step = () => { if (!todo.length) return; try { one(); } catch (e) {} timer = setTimeout(step, 140); }; timer = setTimeout(step, 500); }

  // ── While it flies ─────────────────────────────────────────
  function lean(o) {                                             // how far it is rolled over, -1 to 1
    if (o._skF === frameCount) return o._bank || 0; o._skF = frameCount; const r = o.rotation || 0, d = o._skR === undefined ? 0 : Math.atan2(Math.sin(r - o._skR), Math.cos(r - o._skR)); o._skR = r;
    const v = (-(o.vx || 0) * Math.sin(r) + (o.vy || 0) * Math.cos(r)) / Math.max(1, o.maxSpeed || o.speed || 3), want = Math.max(-1, Math.min(1, v * 0.8 + d * (o.w > 200 ? 30 : 9))); return (o._bank = (o._bank || 0) + (want - (o._bank || 0)) * 0.11);
  }
  // on top of the body, already turned: the drawing's nose points left
  function over(c, s, o, b, th, lite) {
    if (!b) return; const w = s.dw, h = s.dh, x = -w / 2, y = -h / 2, ga = c.globalAlpha, sun = T.sun, cs = Math.cos(-th), sn = Math.sin(-th), bank = o._bank || 0; let lx = sun[0] * cs - sun[1] * sn, ly = sun[0] * sn + sun[1] * cs; if (o._mir) lx = -lx; ly += bank * 0.55; const wound = o.maxHp > 0 && !o._god ? Math.max(0, Math.min(1, (0.8 - o.hp / o.maxHp) / 0.62)) : 0;
    if (wound > 0) { c.globalAlpha = ga * wound * 0.9; c.drawImage(b.burn, x, y, w, h); }
    c.globalAlpha = ga * Math.min(1, Math.abs(lx) * T.light); c.drawImage(b.lx[lx > 0 ? 0 : 1], x, y, w, h); c.globalAlpha = ga * Math.min(1, Math.abs(ly) * T.light); c.drawImage(b.ly[ly > 0 ? 0 : 1], x, y, w, h); if (low() || lite) { c.globalAlpha = ga; return; }
    const id = o._skS || (o._skS = 1 + Math.random() * 97), wind = o._tgActive > 0 || o._fb && o._fb.a ? 1 : 0, sick = wound > 0.5 && ((frameCount * 0.31 + id) | 0) % 7 < 2 ? 0.35 : 1, hot = o._skH = (o._skH || 0) + ((wind || o === player && ST.S.boostOn ? 1 : 0) - (o._skH || 0)) * 0.12; o._skP = ((o._skP || id) + (0.006 + 0.02 * hot) * sick) % 1; const beat = gameSettings.reduceFlash ? 0.6 : 0.6 + 0.12 * Math.sin(frameCount * 0.05 + id);
    c.globalCompositeOperation = "lighter"; c.globalAlpha = ga * sick * (beat * 0.2 + hot * 0.4); c.drawImage(b.lamp, x, y, w, h); if (b.pulse.length) { const f = o._skP * T.frames, i = f | 0, k = f - i; c.globalAlpha = ga * sick * (0.75 + 0.25 * hot) * (1 - k); c.drawImage(b.pulse[i % T.frames], x, y, w, h); c.globalAlpha = ga * sick * (0.75 + 0.25 * hot) * k; c.drawImage(b.pulse[(i + 1) % T.frames], x, y, w, h); }
    const p = b.pad; c.globalAlpha = ga * sick * (0.42 * beat + 0.5 * hot); c.drawImage(b.halo, x - p * w, y - p * w, w + 2 * p * w, h + 2 * p * w);
    if (wound > 0.25) { c.globalAlpha = ga * Math.min(1, (wound - 0.25) * 1.8) * (0.7 + 0.35 * Math.sin(frameCount * 0.17 + id)); c.drawImage(b.ember, x, y, w, h); } c.globalCompositeOperation = "source-over"; c.globalAlpha = ga;
  }
  // one flame for every engine. Turned with the ship, nose to the right
  function fire(c, o, isP, col, k, boost, name) {
    const J = JET[name]; if (!J) return false; const w = o.w, h = o.h * (1 - T.bank * Math.abs(o._bank || 0)), big = o.w > 140 ? 0.6 : 1; c.save(); c.globalCompositeOperation = "lighter";
    J.forEach(([u, v, z], i) => { if (o.kit && o._engOut && i === J.length - 1) return; const x = (0.5 - u) * w, y = (0.5 - v) * h * (o.w && o.h ? 1 : 1), W = z * w * 0.5, fl = 0.82 + 0.18 * Math.sin(frameCount * (1.1 + i * 0.23) + i * 2 + (o._skS || 0)), L = (W * 2.2 + w * 0.36 * k * z * 8) * big * fl * (boost ? 1.75 : 1);
      LOOK.light(c, x - L * 0.18, y, W * 2.4 + L * 0.22, col, 0.42 * Math.min(1, k)); c.globalAlpha = 0.7; c.fillStyle = col; c.beginPath(); c.moveTo(x + W * 0.4, y - W); c.quadraticCurveTo(x - L * 0.45, y - W * 0.85, x - L, y); c.quadraticCurveTo(x - L * 0.45, y + W * 0.85, x + W * 0.4, y + W); c.closePath(); c.fill();
      c.globalAlpha = 0.95; c.fillStyle = "#fff"; c.beginPath(); c.moveTo(x + W * 0.3, y - W * 0.5); c.quadraticCurveTo(x - L * 0.3, y - W * 0.4, x - L * 0.55, y); c.quadraticCurveTo(x - L * 0.3, y + W * 0.4, x + W * 0.3, y + W * 0.5); c.closePath(); c.fill();
      if (boost && !low()) { c.globalAlpha = 0.8; for (let d = 0; d < 3; d++) { const X = x - L * (0.28 + d * 0.2), q = W * (0.5 - d * 0.12); c.beginPath(); c.moveTo(X + q * 1.3, y); c.lineTo(X, y - q); c.lineTo(X - q * 1.3, y); c.lineTo(X, y + q); c.closePath(); c.fill(); } } });
    c.restore(); return true;
  }
  return { warm, needs, T, S, JET, get, cut, bake, lean, over, fire, clear: () => { sets.clear(); cuts.clear(); } };
})();
