// ============================================================
// ships.js - Story Mode modular ships (rework step R3, V1.12.3)
// ============================================================
// The Dominion, rebuilt as parts. The art is traced from assets/EnemyDominion.png into vector data
// (ships_dominion.js) and each part is pre-rendered once, at load, to its own small canvas.
//   - hits test the exact outline of the part under the shot (top-down), not a circle
//   - the shield absorbs first (game.js does that); once it is down, hull damage lands on the part under the shot
//   - a part at 0 HP breaks off and becomes debris (the same debris as the arena: capped by area, blocks shots, shootable)
//   - the heart sits under the ribcage; destroying it kills the ship
//   - the guns live on the pods and the nose; a lost pod takes its guns with it
//   - R4b: every breakable part wears an armor plate over a stripped underlayer. The plate soaks hits (the Charge shot strips it
//     five times faster), shows the underlayer through the holes as it goes, and a Healer slowly re-plates it
// Story Mode only. The arena, Universe and Base keep the flat sprite and the circular zones in combat.js.
const SH = (function () {
  "use strict";
  const SPR_W = 640, SPR_H = 480, RS = 1.5;                 // sprite space, and the pre-render scale of each part canvas
  const COL = { black: "#060203", navy: "#25252a", maroon: "#1c0303", salmon: "#e7654a", orange: "#ef4a06", dkorange: "#a23a13",
    yellow: "#fef451", tan: "#edca9b", tanshade: "#b4996f", gray: "#46464f" };
  const ORDER = ["navy", "maroon", "salmon", "orange", "dkorange", "tan", "tanshade", "gray", "yellow", "black"];
  const Z = ["wingT", "wingB", "hull", "core", "ribs", "tail", "engine", "bracket", "podFT", "podFB", "podAT", "podAB", "podBT", "podBB", "nose"];
  // f = the part's share of the ship's max HP (0 = cannot break off). The hull and the core stay on the ship.
  const DEF = {
    hull: { n: "Hull", f: 0 }, core: { n: "Core", f: 0 },
    wingT: { n: "Wing", f: 0.06 }, wingB: { n: "Wing", f: 0.06 }, ribs: { n: "Ribcage", f: 0.09 }, tail: { n: "Tail block", f: 0.07 },
    engine: { n: "Engine", f: 0.05 }, bracket: { n: "Beam bracket", f: 0.07 },
    podFT: { n: "Front pod", f: 0.045 }, podFB: { n: "Front pod", f: 0.045 }, podAT: { n: "Rear pod", f: 0.035 }, podAB: { n: "Rear pod", f: 0.035 },
    podBT: { n: "Rear pod", f: 0.04 }, podBB: { n: "Rear pod", f: 0.04 }, nose: { n: "Nose", f: 0.05 },
  };
  const HEART = { x: 285, y: 240, r: 32, f: 0.10 };
  const PLATE_F = 1.5;     // a plate soaks this share of its part's own hull points before the part itself takes damage
  const HOLES = 14;        // steps between a whole plate and a bare part
  // guns: gi = index of the traced mount in the data; they sit on a part and go with it
  const GUNS = [
    { id: "cT", kind: "cannon", part: "podFT", gi: 4 }, { id: "cB", kind: "cannon", part: "podFB", gi: 7 },
    { id: "lT", kind: "laser", part: "podBT", gi: 3 }, { id: "lB", kind: "laser", part: "podBB", gi: 9 },
  ];
  const TURN_MUL = 0.35;   // fraction of the class turn rate (180 degrees in about 10 s instead of 3.6)
  const GUN_R = 11, GUN_F = 0.012;
  const NOSE = { x: 10, y: 240 }, EMIT = { x: 468, y: 240 };
  const NUB = [0, 2, 8, 11];            // small decor mounts that get a plain cap
  const THR = [1, 5, 6, 10];            // rear pod thruster nozzles
  // what a clean hit costs, as a share of the player's whole pool (hull + shield + armor): the numbers are placeholders to tune
  const DMG = { cannon: 0.045, laser: 0.014, rail: 0.22, beam: 0.4 };
  const pool = () => (player.maxHp || 0) + (player.maxShields || 0) + (player.maxArmor || 0);

  let ready = false, parts = {}, gunPts = [], byId = {};
  // V1.42: the same pieces photographed in 3D, with the light from 6 sides (SH_DOMINION_3D, tools/model). Every ship keeps its pieces as they look right now and
  // paints one again only when the light has moved on by a step or the plate has another hole. The vector parts stay for the outlines, the lights and as a stand-in
  const STEPS = 48, L3 = typeof SH_DOMINION_3D !== "undefined" ? SH_DOMINION_3D : null; let lit = null, tmp = null;
  const fc = () => (typeof frameCount === "number" ? frameCount : 0);

  // ── Build: rings -> polygons (sprite px), pre-render each part to its own canvas ─────────────
  function polys(rings, F, flip) {
    const out = [];
    for (const r of rings || []) {
      const n = r.length >> 1, a = new Float32Array(r.length);
      for (let i = 0; i < n; i++) { a[2 * i] = r[2 * i] / F; a[2 * i + 1] = flip ? SPR_H - r[2 * i + 1] / F : r[2 * i + 1] / F; }
      out.push(a);
    }
    return out;
  }
  function ringPath(c, r, flip, F) {
    const n = r.length / 2; if (n < 3) return; const P = [];
    for (let i = 0; i < n; i++) P.push([r[2 * i] / F, flip ? SPR_H - r[2 * i + 1] / F : r[2 * i + 1] / F]);
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const sharp = i => {
      const a = P[(i + n - 1) % n], b = P[i], d = P[(i + 1) % n], ux = b[0] - a[0], uy = b[1] - a[1], vx = d[0] - b[0], vy = d[1] - b[1];
      const l1 = Math.hypot(ux, uy), l2 = Math.hypot(vx, vy); if (l1 < 1e-6 || l2 < 1e-6) return false;
      return (ux * vx + uy * vy) / (l1 * l2) < 0.55 || Math.min(l1, l2) > 14;
    };
    const m0 = mid(P[n - 1], P[0]); c.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) {
      const p = P[i], m = mid(p, P[(i + 1) % n]);
      if (sharp(i)) { c.lineTo(p[0], p[1]); c.lineTo(m[0], m[1]); } else c.quadraticCurveTo(p[0], p[1], m[0], m[1]);
    }
    c.closePath();
  }
  function path(c, rs, flip, F) { c.beginPath(); for (const r of rs) ringPath(c, r, flip, F); }
  function drawArt(c, p, flip, F) {
    if (p.under && p.under.length) { path(c, p.under, flip, F); c.fillStyle = COL[p.base]; c.fill("evenodd"); }
    if (p.sil && p.sil.length) { path(c, p.sil, flip, F); c.fillStyle = COL.black; c.fill("evenodd"); }
    for (const k of ORDER) {
      const rs = p.layers[k]; if (!rs) continue;
      path(c, rs, flip, F); c.fillStyle = COL[k]; c.fill("evenodd");
      if (k !== "yellow") { c.strokeStyle = COL[k]; c.lineWidth = 0.6; c.lineJoin = "round"; c.stroke(); }
    }
  }
  function init() {
    if (ready || typeof SH_DOMINION_DATA === "undefined" || typeof document === "undefined") return ready;
    const D = SH_DOMINION_DATA, F = D.F; byId = {};
    for (const p of D.parts) byId[p.id] = p;
    for (const id of Z) {
      const raw = byId[id], flip = !!raw.mirror, src = flip ? byId[raw.mirror] : raw;
      let [x0, y0, x1, y1] = src.bbox; if (flip) { const t = y0; y0 = SPR_H - y1; y1 = SPR_H - t; }
      x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(SPR_W, x1 + 3); y1 = Math.min(SPR_H, y1 + 3);
      const bw = x1 - x0, bh = y1 - y0, cv = document.createElement("canvas");
      cv.width = Math.ceil(bw * RS); cv.height = Math.ceil(bh * RS);
      const c = cv.getContext("2d"); c.scale(RS, RS); c.translate(-x0, -y0); drawArt(c, src, flip, F);
      parts[id] = { id, cv, x0, y0, bw, bh, hit: polys(src.hit && src.hit.length ? src.hit : src.sil, F, flip), cx: x0 + bw / 2, cy: y0 + bh / 2, comp: {} };
      if (DEF[id].f) { parts[id].under = makeUnder(parts[id]); parts[id].holes = makeHoles(parts[id], id); }
    }
    gunPts = D.guns.map(g => ({ x: g.at[0], y: g.at[1], bbox: g.bbox }));
    ready = true; return true;
  }
  // the stripped model under a plate: the same outline as bare frame, ribs and a few live internals
  function seedOf(id) { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h; }
  function rng(seed) { let s = seed || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function makeUnder(P) {
    const cv = document.createElement("canvas"); cv.width = P.cv.width; cv.height = P.cv.height;
    const c = cv.getContext("2d"); c.scale(RS, RS); c.translate(-P.x0, -P.y0);
    const shape = () => { c.beginPath(); for (const r of P.hit) { const n = r.length >> 1; if (n < 3) continue; c.moveTo(r[0], r[1]); for (let i = 1; i < n; i++) c.lineTo(r[2 * i], r[2 * i + 1]); c.closePath(); } };
    shape(); c.fillStyle = "#15161c"; c.fill("evenodd");
    c.save(); shape(); c.clip("evenodd");
    c.strokeStyle = "#383b47"; c.lineWidth = 2.4; c.beginPath();
    for (let k = -P.bh; k < P.bw + P.bh; k += 15) { c.moveTo(P.x0 + k, P.y0 - 2); c.lineTo(P.x0 + k - P.bh * 0.75, P.y0 + P.bh + 2); }
    c.stroke();
    c.strokeStyle = "#23252e"; c.lineWidth = 1.4; c.beginPath();
    for (let k = -P.bh; k < P.bw + P.bh; k += 23) { c.moveTo(P.x0 + k, P.y0 + P.bh + 2); c.lineTo(P.x0 + k - P.bh * 0.75, P.y0 - 2); }
    c.stroke();
    shape(); c.strokeStyle = "#0a0a0e"; c.lineWidth = 7; c.lineJoin = "round"; c.stroke();            // dark inner edge, so it reads as recessed
    const R = rng(seedOf(P.id)); let n = 0;
    for (let t = 0; t < 60 && n < 4; t++) {                                                           // a few live internals
      const x = P.x0 + R() * P.bw, y = P.y0 + R() * P.bh; if (!pointIn(P.hit, x, y)) continue; n++;
      const g = c.createRadialGradient(x, y, 0, x, y, 6); g.addColorStop(0, "rgba(255,170,70,0.95)"); g.addColorStop(1, "rgba(255,90,20,0)");
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 6, 0, 6.2832); c.fill();
    }
    c.restore();
    shape(); c.strokeStyle = "#5d6273"; c.lineWidth = 1.5; c.lineJoin = "round"; c.stroke();
    return cv;
  }
  function makeHoles(P, id) {          // where the plate comes away, in the order it goes
    const R = rng(seedOf(id) ^ 0x9e3779b9), out = [], base = Math.min(P.bw, P.bh);
    for (let t = 0; t < 400 && out.length < HOLES - 1; t++) {
      const x = P.x0 + R() * P.bw, y = P.y0 + R() * P.bh; if (!pointIn(P.hit, x, y)) continue;
      out.push({ x, y, r: base * (0.2 + R() * 0.16) });
    }
    return out;
  }
  // the plate as it looks at this fraction: whole, bare, or the art with holes punched through it
  // the whole ship as one picture, for skin.js. State 0 is the ship as it was built; the others have holes where parts are gone (and no lights where the plates are)
  const SPACE = { dw: SPR_W, dh: SPR_H }; let whole = null, ships = 0;
  function picture(ok, old) { const cv = old || document.createElement("canvas"); if (!old) { cv.width = SPR_W; cv.height = SPR_H; } const c = cv.getContext("2d"); c.clearRect(0, 0, SPR_W, SPR_H); for (const id of Z) if (ok(id)) { const P = parts[id]; c.drawImage(P.cv, P.x0, P.y0, P.bw, P.bh); } return cv; }
  function skinOf(e) { if (!whole) { whole = picture(() => true); whole.src = "sh:dominion"; } const m = e.mod; let k = ""; for (const id of Z) k += m.parts[id].gone ? "x" : m.parts[id].plate < 0.5 ? "p" : "o"; return /[xp]/.test(k) ? SKIN.cut(whole, 620, k.includes("x") ? () => (e._skA = picture(id => !m.parts[id].gone, e._skA)) : whole, k + "#" + (e._skU || (e._skU = ++ships)), () => (e._skC = picture(id => !m.parts[id].gone && m.parts[id].plate >= 0.5, e._skC)), e) : (e._skB = SKIN.get(whole, 620)); }
  function layerOf(P, plate) {
    if (!P.under || plate >= 0.999) return P.cv;
    if (plate <= 0) return P.under;
    const n = Math.max(1, Math.min(HOLES - 1, Math.round((1 - plate) * HOLES)));
    if (P.comp[n]) return P.comp[n];
    const cv = document.createElement("canvas"); cv.width = P.cv.width; cv.height = P.cv.height;
    const c = cv.getContext("2d"); c.drawImage(P.under, 0, 0);
    const pl = document.createElement("canvas"); pl.width = cv.width; pl.height = cv.height;
    const q = pl.getContext("2d"); q.drawImage(P.cv, 0, 0); q.globalCompositeOperation = "destination-out";
    q.scale(RS, RS); q.translate(-P.x0, -P.y0);
    for (let i = 0; i < Math.min(n, P.holes.length); i++) { const h = P.holes[i]; q.beginPath(); q.arc(h.x, h.y, h.r, 0, 6.2832); q.fill(); }
    c.drawImage(pl, 0, 0);
    return (P.comp[n] = cv);
  }
  // the two sheets, unpacked before the mission (model.js asks). null: not here yet, or not needed
  async function unpack(want) { if (!want) { lit = null; return; } if (!L3 || lit) return; try { const o = {}; for (const n of ["top", "under"]) { await getImage(L3[n].f).decode(); await new Promise((r) => setTimeout(r, 50)); o[n] = MDL.sized(L3[n].f, (IS_MOBILE ? 0.7 : 1) * ST.T.size.Dominion / SPR_W * (typeof renderScale === "number" ? renderScale : 1) * GAME_H / ST.T.viewH / L3[n].k); } lit = o; } catch (e) { /* the vector parts do it */ } }
  const isLit = () => !!lit && MDL.S.on;
  function hole(q, h, i) { q.beginPath(); for (let a = 0; a < 11; a++) { const r = h.r * (0.8 + 0.34 * Math.abs(Math.sin(a * 2.3 + i * 1.7 + h.x))), t = a / 11 * 6.2832; q.lineTo(h.x + Math.cos(t) * r, h.y + Math.sin(t) * r); } q.closePath(); }
  function paint(c, set, id, step, flip) {                        // one piece under this light: the two closest pictures, one over the other
    const s = L3[set], src = id.replace(/B$/, "T"), d = s.p[src]; if (!d) return; const m = lit[set], z = m.z, k = s.k, mir = flip ? (STEPS - step) % STEPS : step, per = STEPS / 6, a = Math.floor(mir / per), t = (mir % per) / per, [x, y, w, h] = d.b, ga = c.globalAlpha;
    const pic = (n) => { const p = d.at[n % 6]; c.drawImage(m.cv, p[0] * z, p[1] * z, w * k * z, h * k * z, x, y, w, h); }; if (flip) { c.save(); c.translate(0, SPR_H); c.scale(1, -1); } pic(a); if (t > 0) { c.globalAlpha = ga * t; pic(a + 1); c.globalAlpha = ga; } if (flip) c.restore();
  }
  function litOf(e, id, st, th) {
    const sun = SKIN.T.sun, cs = Math.cos(-th), sn = Math.sin(-th), step = ((Math.round(Math.atan2(sun[0] * sn + sun[1] * cs, sun[0] * cs - sun[1] * sn) / 6.2832 * STEPS) % STEPS) + STEPS) % STEPS, P = parts[id], flip = !!byId[id].mirror;
    const n = !P.under || st.plate >= 0.999 ? 0 : st.plate <= 0 ? HOLES : Math.max(1, Math.min(HOLES - 1, Math.round((1 - st.plate) * HOLES))), key = n * STEPS + step, K = L3.top.k * lit.top.z; if (st._cv && st._key === key && st._k === K) return st._cv;
    const cv = st._cv || document.createElement("canvas"), W = Math.ceil(P.bw * K), H = Math.ceil(P.bh * K), c = cv.getContext("2d"), at = (q) => { q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "source-over"; q.globalAlpha = 1; q.clearRect(0, 0, W, H); q.setTransform(K, 0, 0, K, -P.x0 * K, -P.y0 * K); }; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } st._cv = cv; st._key = key; st._k = K; at(c); S3.paints++;
    if (n) paint(c, "under", id, step, flip); if (n === HOLES) return cv; if (!n) { paint(c, "top", id, step, flip); return cv; }
    if (!tmp) tmp = document.createElement("canvas"); if (tmp.width < W || tmp.height < H) { tmp.width = Math.max(tmp.width, W); tmp.height = Math.max(tmp.height, H); } const q = tmp.getContext("2d"); at(q); paint(q, "top", id, step, flip); const hs = P.holes.slice(0, n); q.lineJoin = "round";
    q.globalCompositeOperation = "source-atop"; hs.forEach((h, i) => { hole(q, h, i); q.strokeStyle = "rgba(8,4,4,0.6)"; q.lineWidth = 7; q.stroke(); q.strokeStyle = "rgba(255,150,70,0.75)"; q.lineWidth = 2; q.stroke(); }); q.globalCompositeOperation = "destination-out"; hs.forEach((h, i) => { hole(q, h, i); q.fill(); });
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(tmp, 0, 0, W, H, 0, 0, W, H); return cv;
  }
  const S3 = { paints: 0 };
  function pointIn(rings, x, y) {          // even-odd over all rings of one part
    let inside = false;
    for (let k = 0; k < rings.length; k++) {
      const r = rings[k], n = r.length >> 1;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
      }
    }
    return inside;
  }

  // ── Per-ship state ──────────────────────────────────────────
  function wants(e) { return !!e && e.type === "Dominion" && window.gameMode === "story" && typeof SH_DOMINION_DATA !== "undefined"; }
  function attach(e) {
    init();
    const pr = {};
    for (const id of Z) pr[id] = { hp: 1, gone: false, flash: 0, plate: DEF[id].f ? 1 : 0 };
    const gs = GUNS.map(g => { const pt = gunPts[g.gi] || { x: 0, y: 0 }; return { id: g.id, kind: g.kind, part: g.part, x: pt.x, y: pt.y, hp: 1, dead: false, flash: 0, aim: 0, charge: 0 }; });
    e.mod = { parts: pr, guns: gs, heart: { hp: 1, flash: 0 }, hz: { k: "weak", n: "Heart", wx: 0, wy: 0, wr: HEART.r, dead: false, flash: 0 },
      t: 0, cur: null, gap: 100, seq: 0, beamT: (ENEMIES.Dominion.beamCooldownFrames || 480), lines: [], broke: 0,
      ws: { cannon: getWeaponStats("ballistic_cannon", 6), laser: getWeaponStats("laser_repeater", 5), rail: getWeaponStats("ballistic_railgun", 5) } };
    e.zones = null; e.turrets = []; e._engOut = 0;
    e.armor = 0; e.maxArmor = 0;                           // R4b: the plates are the armor now, not a pool
  }
  function alive(e, id) { return !e.mod.parts[id].gone; }

  // ── Space: sprite <-> world ──────────────────────────────────
  function tf(e) {
    if (e._shf === fc() && e._sht) return e._sht;
    const th = (e.rotation || 0) + (e.spriteAngleOffset || 0), s = Math.min(e.w / SPR_W, e.h / SPR_H);
    return (e._sht = { cx: e.x + e.w / 2, cy: e.y + e.h / 2, c: Math.cos(th), sn: Math.sin(th), s, th }, e._shf = fc(), e._sht);
  }
  function toW(e, u, v) {
    const t = tf(e), a = (u - SPR_W / 2) * t.s, b = (v - SPR_H / 2) * t.s;
    return { x: t.cx + a * t.c - b * t.sn, y: t.cy + a * t.sn + b * t.c };
  }
  function toS(e, x, y) {
    const t = tf(e), dx = x - t.cx, dy = y - t.cy;
    return { u: (dx * t.c + dy * t.sn) / t.s + SPR_W / 2, v: (-dx * t.sn + dy * t.c) / t.s + SPR_H / 2 };
  }

  // ── What is under a point? gun, then parts top-down, and the heart through the core ─────────
  function probeS(e, u, v) {
    const m = e.mod;
    for (let i = m.guns.length - 1; i >= 0; i--) {
      const g = m.guns[i]; if (g.dead) continue;
      if (Math.hypot(u - g.x, v - g.y) <= GUN_R) return { kind: "gun", g };
    }
    for (let i = Z.length - 1; i >= 0; i--) {
      const id = Z[i], st = m.parts[id]; if (st.gone) continue;
      const P = parts[id];
      if (u < P.x0 || u > P.x0 + P.bw || v < P.y0 || v > P.y0 + P.bh) continue;
      if (!pointIn(P.hit, u, v)) continue;
      if (id === "core" && Math.hypot(u - HEART.x, v - HEART.y) <= HEART.r) return { kind: "heart" };
      return { kind: "part", id };
    }
    return null;
  }
  function probe(e, x, y, rr) {
    const a = toS(e, x, y), t = tf(e), r = (rr || 0) / t.s;
    let res = probeS(e, a.u, a.v);
    if (!res && r > 1.5) {
      const d = r * 0.7071;
      res = probeS(e, a.u + r, a.v) || probeS(e, a.u - r, a.v) || probeS(e, a.u, a.v + r) || probeS(e, a.u, a.v - r) ||
        probeS(e, a.u + d, a.v + d) || probeS(e, a.u - d, a.v - d);
    }
    return res;
  }
  function bulletPt(b) { return { x: b.x + (b.w || 0) / 2, y: b.y + (b.h || 0) / 2, r: Math.min(b.w || 0, b.h || 0) * 0.3 }; }
  function hit(e, b) { if (!e.mod || !ready) return false; const p = bulletPt(b); return !!probe(e, p.x, p.y, p.r); }
  // damage-side hooks (game.js applyDamage): zoneFor picks what was hit and hands the heart over as a weak point
  function zoneFor(e, b) {
    const m = e.mod; if (!m || !ready) return null;
    const p = bulletPt(b), r = probe(e, p.x, p.y, p.r); e._pk = r;
    if (r && r.kind === "heart") { const w = toW(e, HEART.x, HEART.y), z = m.hz; z.wx = w.x; z.wy = w.y; z.wr = HEART.r * tf(e).s; z.dead = false; return z; }
    return null;
  }
  function label(x, y, txt, col, size) { if (typeof FX !== "undefined" && FX.label) FX.label(x, y, txt, col, size || 12, 56); }
  function after(e, b, h0) {
    const m = e.mod, r = e._pk; e._pk = null; if (!m || !r) return;
    const L = h0 - e.hp; if (!(L > 0)) return;
    if (r.kind === "gun") { const g = r.g; g.hp -= L / (GUN_F * e.maxHp); g.flash = 6; if (g.hp <= 0) killGun(e, g, true); }
    else if (r.kind === "heart") {
      m.heart.hp = Math.max(DOM.floor(e), m.heart.hp - L / (HEART.f * DOM.tough(e) * e.maxHp)); m.heart.flash = 8;
      if (m.heart.hp <= 0 && !e.dead) { const w = toW(e, HEART.x, HEART.y); label(w.x, w.y - 12, "HEART DESTROYED", "#ff5a5a", 14); e.hp = Math.min(e.hp, 0); if (typeof STY !== "undefined") STY.feed("heart", 150); }
    } else if (r.kind === "part") {
      const f = DEF[r.id].f; if (!f) return;
      const st = m.parts[r.id]; let dmg = L; st.flash = 6;
      if (st.plate > 0) {                                  // the plate takes it first; the ship does not lose those points
        const cap = PLATE_F * f * e.maxHp, k = Math.max(1, b.armorStrip || 1), soak = Math.min(L, st.plate * cap / k);
        st.plate = Math.max(0, st.plate - soak * k / cap); e.hp = Math.min(e.maxHp, e.hp + soak); dmg = L - soak;
        if (st.plate < 1e-6) { st.plate = 0; stripped(e, r.id); }
      }
      if (dmg > 0) { st.hp -= dmg / (f * e.maxHp); if (st.hp <= 0) breakPart(e, r.id); }
    }
  }
  function stripped(e, id) {
    const m = e.mod, P = parts[id], w = toW(e, P.cx, P.cy); m.stripped = (m.stripped || 0) + 1;
    if (typeof FX !== "undefined") { FX.burst(w.x, w.y, 14, 4, 20, 2.4, "#cfd6e0"); FX.ring("ring", w.x, w.y, 4, 44, 14, "#cfd6e0", 0.9, 2); }
    label(w.x, w.y - 12, DEF[id].n.toUpperCase() + " ARMOR STRIPPED", "#cfd6e0", 11);
    if (typeof STY !== "undefined") STY.feed("strip", 60);
  }
  // is the part under the last shot still wearing its plate? (rapid fire only hurts a bare one)
  function plated(e) { const r = e._pk, m = e.mod; return !!(m && r && r.kind === "part" && m.parts[r.id] && m.parts[r.id].plate > 0); }
  // a Healer in range slowly puts the plates back on
  function replate(e, rate) {
    const m = e.mod; if (!m) return;
    for (const id of Z) { const st = m.parts[id]; if (!st.gone && DEF[id].f && st.plate < 1) st.plate = Math.min(1, st.plate + rate); }
  }
  function killGun(e, g, fx) {
    if (g.dead) return; g.dead = true; g.hp = 0;
    const w = toW(e, g.x, g.y);
    if (fx && typeof FX !== "undefined") { FX.burst(w.x, w.y, 10, 3.4, 18, 2.2, "#ff9a3c"); FX.ring("ring", w.x, w.y, 3, 26, 14, "#ff5a5a", 0.9, 2); label(w.x, w.y - 10, "GUN DOWN", "#ff5a5a", 11); }
    if (e.mod.cur && e.mod.cur.kind === g.kind) { /* the attack carries on with whatever guns are left */ }
  }
  function breakPart(e, id) {
    const m = e.mod, st = m.parts[id]; if (st.gone) return;
    st.gone = true; st.hp = 0; m.broke++;
    const P = parts[id], w = toW(e, P.cx, P.cy), t = tf(e);
    for (const g of m.guns) if (g.part === id) killGun(e, g, false);
    if (typeof FX !== "undefined") {
      FX.burst(w.x, w.y, 22, 5, 26, 2.8, "#ff9a3c"); FX.ring("ring", w.x, w.y, 4, 60, 18, "#ffd27a", 0.95, 3); FX.ring("disc", w.x, w.y, 4, 26, 8, "#ffffff", 0.7);
      label(w.x, w.y - 14, DEF[id].n.toUpperCase() + " DOWN", "#ffd27a", 13);
    }
    if (typeof addShake === "function") addShake(3.5);
    if (typeof STY !== "undefined") STY.feed("part", 70);
    if (id === "engine") e._engOut = (e._engOut || 0) + 1;
    if (id === "ribs") label(e.x + e.w / 2, e.y - 24, "HEART EXPOSED", "#ffe14a", 13);
    if (id === "bracket" && m.cur && m.cur.kind === "beam") m.cur = null;
    spawnPartDebris(e, id, w, t);
  }
  function spawnPartDebris(e, id, w, t) {
    if (typeof debris === "undefined") return;
    const P = parts[id], k = t.s * 0.5, c = Math.abs(t.c), s = Math.abs(t.sn);
    const dw = Math.max(10, (P.bw * c + P.bh * s) * k), dh = Math.max(10, (P.bw * s + P.bh * c) * k);
    const area = dw * dh, cap = DEBRIS_AREA_FRAC * GAME_W * GAME_H;
    while (_debrisArea + area > cap && debris.length) { const old = debris.shift(); if (old && !old.dead) _debrisArea -= old.w * old.h; }
    if (_debrisArea + area > cap) return;
    // flung clear of the ship, 140-220 px (decay 0.94 a frame: the travel is speed / 0.06); a part from the middle goes out the side
    let away = Math.atan2(w.y - t.cy, w.x - t.cx) + (Math.random() - 0.5) * 0.5;
    if (Math.hypot(w.x - t.cx, w.y - t.cy) < 90 * t.s) away = t.th + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
    const sp = (140 + Math.random() * 80) * 0.06;
    const x = Math.max(0, Math.min(worldBoundW() - dw, w.x - dw / 2)), y = Math.max(0, Math.min(worldBoundH() - dh, w.y - dh / 2));
    const hp = Math.round(area * 0.9 * (0.75 + Math.random() * 0.5));
    debris.push({ x, y, w: dw, h: dh, hp, maxHp: hp, life: DEBRIS_LIFETIME, dead: false, color: "#ef4a06", rot: t.th + (Math.random() - 0.5) * 0.4,
      vx: (e.vx || 0) * 0.5 + Math.cos(away) * sp, vy: (e.vy || 0) * 0.5 + Math.sin(away) * sp, vr: (Math.random() - 0.5) * 0.08,
      art: { cv: isLit() && e.mod.parts[id]._cv || layerOf(P, e.mod.parts[id].plate), w: P.bw * k, h: P.bh * k }, ghost: true });
    _debrisArea += area;
  }
  function step(d) {   // drift of a fresh wreck, called from updateDebris
    d.x += d.vx; d.y += d.vy; d.rot += d.vr; if (!(d._thrown > 0)) { d.vx *= 0.94; d.vy *= 0.94; d.vr *= 0.94; }      // a thrown piece keeps its speed
    d.ghost = Math.abs(d.vx) + Math.abs(d.vy) > 0.6;
    if (Math.abs(d.vx) + Math.abs(d.vy) < 0.05) { d.vx = d.vy = 0; d.vr = 0; d.ghost = false; }
    const bw = worldBoundW(), bh = worldBoundH();
    d.x = Math.max(0, Math.min(bw - d.w, d.x)); d.y = Math.max(0, Math.min(bh - d.h, d.y));
  }

  // ── A ray (Precision hitscan): first point along it that lands on a gun, part or the heart ─────
  function ray(e, ox, oy, ang, range) {
    if (!e.mod || !ready) return null;
    const cos = Math.cos(ang), sin = Math.sin(ang), t = tf(e), R = Math.max(e.w, e.h) * 0.62;
    const dx = t.cx - ox, dy = t.cy - oy, proj = dx * cos + dy * sin, perp = Math.abs(-dx * sin + dy * cos);
    if (perp > R || proj < -R) return null;
    const from = Math.max(0, proj - R), to = Math.min(range, proj + R);
    for (let d = from; d <= to; d += 4) {
      const x = ox + cos * d, y = oy + sin * d, r = probe(e, x, y, 2);
      if (r) { let zone = null; if (r.kind === "heart") { zone = zoneFor(e, { x, y, w: 0, h: 0 }); } e._pk = null; return { t: d, x, y, zone }; }
    }
    return null;
  }

  // ── Drawing ─────────────────────────────────────────────────
  // called by drawEntity with the context already at the ship's centre and rotated; this draws the parts in sprite space
  // the eye the beam comes out of: a steel ring with bolts and dark glass in it, lit from where the sun is
  let eye = null; function lens(c, x, y, r, th) {
    if (!eye) { eye = document.createElement("canvas"); eye.width = eye.height = 128; const q = eye.getContext("2d"); q.translate(64, 64); const ring = (R, a, b) => { const g = q.createLinearGradient(-R * 0.7, -R * 0.7, R * 0.7, R * 0.7); g.addColorStop(0, a); g.addColorStop(1, b); q.fillStyle = g; q.beginPath(); q.arc(0, 0, R, 0, 6.2832); q.fill(); };
      q.fillStyle = "#040506"; q.beginPath(); q.arc(0, 0, 62, 0, 6.2832); q.fill(); ring(59, "#b9bfd0", "#20232e"); ring(49, "#2b2f3c", "#8a90a4"); for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.39; q.fillStyle = "#0b0c10"; q.beginPath(); q.arc(Math.cos(a) * 54, Math.sin(a) * 54, 3.4, 0, 6.2832); q.fill(); }
      q.fillStyle = "#04060a"; q.beginPath(); q.arc(0, 0, 44, 0, 6.2832); q.fill(); const g = q.createRadialGradient(-6, -6, 2, 0, 0, 44); g.addColorStop(0, "#2f9fd8"); g.addColorStop(0.35, "#0d3d66"); g.addColorStop(1, "#02050c"); q.fillStyle = g; q.beginPath(); q.arc(0, 0, 42, 0, 6.2832); q.fill();
      q.strokeStyle = "rgba(120,190,230,0.28)"; q.lineWidth = 1.6; for (let i = 0; i < 6; i++) { const a = i * 1.0472; q.beginPath(); q.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); q.lineTo(Math.cos(a + 0.9) * 42, Math.sin(a + 0.9) * 42); q.stroke(); } q.fillStyle = "rgba(230,245,255,0.75)"; q.beginPath(); q.ellipse(-17, -20, 11, 5, -0.75, 0, 6.2832); q.fill(); }
    c.save(); c.translate(x, y); c.rotate(Math.atan2(SKIN.T.sun[1], SKIN.T.sun[0]) - th + 2.356); c.drawImage(eye, -r, -r, r * 2, r * 2); c.restore();
  }
  function drawBody(e) {
    if (!ready) return false;
    const m = e.mod, s = tf(e).s, th = tf(e).th, L = isLit();
    ctx.save(); ctx.scale(s, s); ctx.translate(-SPR_W / 2, -SPR_H / 2);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    const pulse = 0.5 + 0.5 * Math.sin(m.t * 0.09);
    // plain caps on the small decor mounts, then the thruster nozzles
    ctx.fillStyle = "#33333b"; ctx.strokeStyle = "#060203"; ctx.lineWidth = 1.6;
    if (!L) for (const gi of NUB) { const b = gunPts[gi].bbox; ctx.beginPath(); ctx.rect(b[0], b[1], b[2] - b[0], b[3] - b[1]); ctx.fill(); ctx.stroke(); }
    if (!L) for (const gi of THR) { const g = gunPts[gi]; ctx.beginPath(); ctx.arc(g.x, g.y, 6.5, 0, 6.2832); ctx.fill(); ctx.stroke(); }
    for (const id of Z) {
      const st = m.parts[id]; if (st.gone) continue;
      const P = parts[id], now = L ? litOf(e, id, st, th) : layerOf(P, st.plate); ctx.drawImage(now, P.x0, P.y0, P.bw, P.bh);
      if (st.flash > 0) { ctx.globalAlpha = Math.min(0.6, 0.1 * st.flash); ctx.drawImage(redOf(P, L ? P.cv : now), P.x0, P.y0, P.bw, P.bh); ctx.globalAlpha = 1; }
      else if (st.hp < 0.4 && DEF[id].f) { ctx.globalCompositeOperation = "multiply"; ctx.globalAlpha = 0.28 + 0.12 * Math.sin(m.t * 0.2 + P.x0); ctx.drawImage(now, P.x0, P.y0, P.bw, P.bh); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
      if (id === "core") {                                 // the heart, under the ribcage
        const hf = m.heart.flash > 0 ? 1 : 0;
        ctx.fillStyle = "rgba(255," + (hf ? 200 : 50) + "," + (hf ? 160 : 20) + "," + (0.28 + 0.3 * pulse) + ")";
        ctx.beginPath(); ctx.arc(HEART.x, HEART.y, 22 + 5 * pulse, 0, 6.2832); ctx.fill();
        ctx.fillStyle = "rgba(255,120,60," + (0.35 + 0.35 * pulse) + ")"; ctx.beginPath(); ctx.arc(HEART.x, HEART.y, 11, 0, 6.2832); ctx.fill();
      }
    }
    ctx.save(); ctx.translate(SPR_W / 2, SPR_H / 2); SKIN.over(ctx, SPACE, e, skinOf(e), (e.rotation || 0) + (e.spriteAngleOffset || 0), false, L); ctx.restore();
    // thruster glow, the nose gun, the beam lens and the four turrets
    ctx.globalCompositeOperation = "lighter";
    for (const gi of THR) { const g = gunPts[gi]; LOOK.light(ctx, g.x + (L ? 9 : 0), g.y, L ? 15 + 4 * pulse : 9, "#ff9a3c", 0.55 + 0.3 * pulse); } ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    const cur = m.cur;
    if (!m.parts.nose.gone) {
      const ch = cur && cur.kind === "rail" ? Math.min(1, cur.t / cur.fire) : 0;
      if (ch > 0) { ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "rgba(120,200,255," + (0.2 + 0.7 * ch) + ")"; ctx.beginPath(); ctx.arc(NOSE.x, NOSE.y, 6 + 14 * ch, 0, 6.2832); ctx.fill(); ctx.globalCompositeOperation = "source-over"; }
    }
    if (!m.parts.bracket.gone) {
      const ch = cur && cur.kind === "beam" ? Math.min(1, cur.t / cur.fire) : 0;
      lens(ctx, EMIT.x, EMIT.y, 13, th);
      ctx.globalCompositeOperation = "lighter"; LOOK.light(ctx, EMIT.x, EMIT.y, 9 + 22 * ch, "#3cbeff", 0.55 + 0.45 * ch); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }
    for (const g of m.guns) {
      if (g.dead) { continue; }
      const loc = g.aim - th, ch = g.charge, hv = g.kind === "cannon";
      if (!GEAR.put(ctx, hv ? "heavy" : "light", g.x, g.y, loc, hv ? 22.5 : 25, g.aim, 0, s)) { ctx.save(); ctx.translate(g.x, g.y);
      ctx.fillStyle = g.flash > 0 ? "#ff3322" : "#2c2c34"; ctx.strokeStyle = "#060203"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, GUN_R, 0, 6.2832); ctx.fill(); ctx.stroke();
      ctx.rotate(loc);
      ctx.fillStyle = g.kind === "cannon" ? "#55555f" : "#3d3d46"; ctx.beginPath(); ctx.rect(0, g.kind === "cannon" ? -4.5 : -2.5, g.kind === "cannon" ? 25 : 21, g.kind === "cannon" ? 9 : 5); ctx.fill(); ctx.stroke();
      ctx.restore(); } else if (g.flash > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5; ctx.fillStyle = "#ff3322"; ctx.beginPath(); ctx.arc(g.x, g.y, GUN_R, 0, 6.2832); ctx.fill(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
      if (ch > 0) { ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = g.kind === "cannon" ? "rgba(255,170,60," + (0.25 + 0.6 * ch) + ")" : "rgba(255,70,70," + (0.25 + 0.6 * ch) + ")";
        ctx.beginPath(); ctx.arc(g.x + Math.cos(loc) * 22, g.y + Math.sin(loc) * 22, 4 + 9 * ch, 0, 6.2832); ctx.fill(); ctx.globalCompositeOperation = "source-over"; }
    }
    if ((e._revA || 0) > 0.02 && !m.parts.hull.gone) {     // the weak point marker, near the crosshair
      ctx.globalAlpha = Math.min(1, e._revA); ctx.strokeStyle = "#ffe14a"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(HEART.x, HEART.y, HEART.r, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.restore();
    return true;
  }
  // locked aim lines and the beam warning, in world space (called with the other overlays)
  function drawOver() {
    if (!ready || typeof enemies === "undefined") return;
    for (const e of enemies) {
      const m = e.mod; if (!m || e.dead || !m.lines.length) continue;
      for (const L of m.lines) {
        if (window.gameMode === "story") { LOOK.aim(ctx, L.x1, L.y1, Math.atan2(L.y2 - L.y1, L.x2 - L.x1), Math.hypot(L.x2 - L.x1, L.y2 - L.y1), L.col, L.lock, L.a, Math.max(13, L.w * 3)); continue; }
        ctx.save(); ctx.lineCap = "round";
        const pulse = 0.5 + 0.5 * Math.abs(Math.sin(fc() * 0.4)), lk = L.lock;
        ctx.globalAlpha = lk ? 0.95 : (0.25 + 0.35 * pulse) * L.a; ctx.strokeStyle = L.col; ctx.lineWidth = lk ? L.w : Math.max(1.5, L.w * 0.5);
        if (!lk) ctx.setLineDash([16, 12]);
        ctx.beginPath(); ctx.moveTo(L.x1, L.y1); ctx.lineTo(L.x2, L.y2); ctx.stroke(); ctx.restore();
      }
    }
  }

  // ── Weapons: a director picks one attack at a time. Wind-up (the gun glows), a clear burst, then a gap. ──────
  const ATK = {
    cannon: { wind: 44, freeze: 30, volleys: [44, 70, 96], len: 112, gap: 64 },   // fans with one lane left open
    laser: { wind: 30, freeze: 20, shots: 8, every: 6, len: 96, gap: 56 },        // two sweeping streams, crossing
    rail: { wind: 74, freeze: 58, len: 96, gap: 70 },                             // one locked line, then a piercing lance
    beam: { wind: 54, freeze: 42, len: 74, gap: 80 },                             // the old beam: warning line, aim freeze, shot
  };
  function liveGuns(m, kind) { return m.guns.filter(g => !g.dead && g.kind === kind); }
  function can(e, kind) {
    const m = e.mod;
    if (kind === "cannon" || kind === "laser") return liveGuns(m, kind).length > 0;
    if (kind === "rail") return !m.parts.nose.gone;
    return !m.parts.bracket.gone;
  }
  function muzzle(e, kind, g) {
    if (kind === "rail") return toW(e, NOSE.x, NOSE.y);
    if (kind === "beam") return toW(e, EMIT.x, EMIT.y);
    const t = tf(e), len = (g.kind === "cannon" ? 25 : 21) * t.s;
    const w = toW(e, g.x, g.y); return { x: w.x + Math.cos(g.aim) * len, y: w.y + Math.sin(g.aim) * len };
  }
  function lead(e, o, pcx, pcy, speed) {
    const p = adaptivePredictAndRecord(e, pcx, pcy, player.vx || 0, player.vy || 0, o.x, o.y, speed || 10);
    return Math.atan2(p.y - o.y, p.x - o.x);
  }
  function shoot(e, kind, o, ang, dmgMul, extra) {
    const ws = e.mod.ws[kind === "rail" ? "rail" : kind]; if (!ws) return;
    if (ws.hitscan) {      // the railgun: one instant line, the same rule as the old hitscan turrets
      const cos = Math.cos(ang), sin = Math.sin(ang), ep = rayEndpoint(o.x, o.y, cos, sin), dmg = DMG.rail * pool() * (dmgMul || 1);
      beamFlashes.push({ x1: o.x, y1: o.y, x2: ep.x, y2: ep.y, life: 14, maxLife: 14, color: "#9fe8ff", width: 6 }); e._hasFired = true;
      if (rayHitsRect(o.x, o.y, cos, sin, player)) { spawnRailgunEffect(player.x + player.w / 2, player.y + player.h / 2, ws.size || 3); applyDamage(player, { ...ws, damage: dmg, category: "ballistic", _shKind: kind, _shAtk: e.mod.cur && e.mod.cur.id }); }
      for (const a of allies) if (!a.dead && rayHitsRect(o.x, o.y, cos, sin, a)) applyDamage(a, { ...ws, damage: dmg, category: "ballistic" });
      return;
    }
    const arr = fireBullets({ x: o.x - 1, y: o.y - 1, w: 2, h: 2 }, ws, ang, false);
    for (const b of arr) { const sp = Math.hypot(b.vx, b.vy); b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;   // the patterns are exact: no random inaccuracy on top of them
      b.damage = DMG[kind] * pool() * (dmgMul || 1); b._shKind = kind; b._shAtk = e.mod.cur && e.mod.cur.id; if (extra) Object.assign(b, extra); }
    enemyBullets.push(...arr); e._hasFired = true;
  }
  function pick(e) {
    const m = e.mod, order = ["cannon", "laser", "rail"], trick = DOM.pick(e); if (trick) return trick;      // the boss has a few of its own (dom.js)
    if (m.beamT <= 0 && can(e, "beam")) return "beam";
    for (let i = 0; i < 6; i++) { const k = order[(m.seq++) % 3]; if (can(e, k)) return k; }
    return null;
  }
  // a red copy of a part, made the first time it is hit (same shape, only its own pixels tinted)
  function redOf(P, layer) {
    const src = layer || P.cv; P.reds = P.reds || new Map();
    if (P.reds.has(src)) return P.reds.get(src);
    const c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
    const x = c.getContext("2d"); x.drawImage(src, 0, 0); x.globalCompositeOperation = "source-atop"; x.fillStyle = "#ff1a0a"; x.fillRect(0, 0, c.width, c.height);
    P.reds.set(src, c); if (src === P.cv) P.red = c; return c;
  }
  // how fast the ship may swing round: slow always, slower while an attack winds up, not at all once its aim is locked
  function turnMul(e) {
    const m = e.mod; if (!m || !m.cur) return TURN_MUL;
    return m.cur.t >= m.cur.freeze ? 0 : TURN_MUL * 0.5;
  }
  function tick(e, pcx, pcy) {
    const m = e.mod; if (!m || !ready) return;
    m.t++; m.lines.length = 0;
    for (const id in m.parts) { const st = m.parts[id]; if (st.flash > 0) st.flash--; }
    for (const g of m.guns) if (g.flash > 0) g.flash--;
    if (m.heart.flash > 0) m.heart.flash--;
    // smoke from a hurt part
    if (m.t % 9 === 0 && typeof FX !== "undefined" && typeof onScreen === "function") {
      for (const id of Z) { const st = m.parts[id]; if (!st.gone && DEF[id].f && st.hp < 0.4) { const w = toW(e, parts[id].cx, parts[id].cy); FX.burst(w.x, w.y, 1, 1.1, 16, 1.8, "#ff8a2a"); } }
    }
    // turrets follow the player, except while an attack has locked them
    const cur = m.cur, locked = cur && cur.t >= cur.freeze;
    for (const g of m.guns) {
      if (g.dead) continue;
      const w = toW(e, g.x, g.y);
      if (!(locked && cur.kind === g.kind)) {
        const want = Math.atan2(pcy - w.y, pcx - w.x); let d = want - g.aim; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832;
        g.aim += Math.max(-0.07, Math.min(0.07, d));
      }
      g.charge = cur && cur.kind === g.kind ? Math.min(1, cur.t / cur.fire) : 0;
    }
    if (e.stunTimer > 0 || (typeof isDistorted === "function" && isDistorted(e))) return;
    if (m.beamT > 0 && can(e, "beam")) m.beamT--;
    const sc = 0.6 + 0.4 * (m.guns.filter(g => !g.dead).length / m.guns.length);   // fewer guns left, faster pace
    if (!cur) {
      if (--m.gap > 0) return;
      const k = pick(e); if (!k) { m.gap = 60; return; }
      const A = ATK[k] || DOM.ATK[k]; m.n = (m.n || 0) + 1; m.cur = { id: m.n, kind: k, t: 0, freeze: A.freeze, fire: k === "cannon" ? A.volleys[0] : k === "laser" ? A.wind : A.wind, len: A.len, done: 0, ang: {} };
      return;
    }
    const A = ATK[cur.kind]; cur.t++; if (!A) { DOM.run(e, cur); return; }
    const kind = cur.kind;
    if (kind === "cannon" || kind === "laser") {
      const guns = liveGuns(m, kind);
      if (!guns.length) { m.cur = null; m.gap = 40; return; }
      if (cur.t === cur.freeze) for (const g of guns) { const o = muzzle(e, kind, g); cur.ang[g.id] = lead(e, o, pcx, pcy, m.ws[kind] && m.ws[kind].speed); }
      if (kind === "cannon") {
        const vi = A.volleys.indexOf(cur.t);
        if (vi >= 0) {
          const laneOff = [0.28, -0.28, 0.0][vi];
          for (const g of guns) {
            const o = muzzle(e, kind, g), base = cur.ang[g.id] !== undefined ? cur.ang[g.id] : g.aim;
            for (let k = -4; k <= 4; k++) { const off = k * 0.17; if (Math.abs(off - laneOff) < 0.13) continue; shoot(e, "cannon", o, base + off, 1, { _shGun: g.id }); }
          }
        }
      } else {
        const si = (cur.t - A.wind) / A.every;
        if (si >= 0 && si < A.shots && Number.isInteger(si)) {
          for (const g of guns) {
            const o = muzzle(e, kind, g), base = cur.ang[g.id] !== undefined ? cur.ang[g.id] : g.aim, dir = g.id === "lT" ? 1 : -1;
            shoot(e, "laser", o, base + dir * (-0.34 + 0.68 * si / (A.shots - 1)), 1, { _shGun: g.id });
          }
        }
      }
    } else if (kind === "rail" || kind === "beam") {
      const o = muzzle(e, kind), spd = kind === "rail" ? (m.ws.rail && m.ws.rail.speed) : 16;
      if (cur.t < A.freeze) cur.ang.v = lead(e, o, pcx, pcy, spd); else if (cur.ang.v === undefined) cur.ang.v = lead(e, o, pcx, pcy, spd);
      const a = cur.ang.v, lk = cur.t >= A.freeze, col = kind === "rail" ? "#9fe8ff" : "#ff2a1a";
      m.lines.push({ x1: o.x, y1: o.y, x2: o.x + Math.cos(a) * 1400, y2: o.y + Math.sin(a) * 1400, lock: lk, a: Math.min(1, cur.t / 20), col, w: kind === "rail" ? 4 : 8 });
      if (cur.t === A.wind) {
        if (kind === "rail") shoot(e, "rail", o, a, 1, { penetration: 9999 });
        else {
          enemyBullets.push({ x: o.x, y: o.y, vx: Math.cos(a) * 16, vy: Math.sin(a) * 16, w: 14, h: 14, damage: DMG.beam * pool(), color: "#00aaff",
            category: "laser", weaponSize: 10, penetration: 9999, missile: true, _shKind: "beam", _shAtk: cur.id });
          m.beamT = ENEMIES.Dominion.beamCooldownFrames || 480; e._hasFired = true;
        }
      }
    }
    if (cur.t >= A.len) { m.cur = null; m.gap = Math.round(A.gap * sc); }
  }

  if (typeof requestIdleCallback === "function") requestIdleCallback(() => init(), { timeout: 4000 });
  return { init, unpack, isLit, litOf, S3, wants, turnMul, redOf, layerOf, plated, replate, attach, hit, zoneFor, after, ray, drawBody, drawOver, tick, step, toW, toS, probe, breakPart, killGun, parts: () => parts, ready: () => ready,
    heartAt: (e) => e.mod && e.mod.parts && e.mod.parts.ribs && e.mod.parts.ribs.gone && HEART ? toW(e, HEART.x, HEART.y) : null,   // the aim help goes for the heart once the ribcage is off
    Z, DEF, HEART, GUNS, ATK, tf };
})();
