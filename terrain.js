// terrain.js - the two other kinds of map (R10, V1.13.4). Module TER.
//
// mega   the inside of a megastructure. The level gives a blueprint in cells (level.map): everything is solid until a rectangle is carved out of it.
//        Walls stop ships, shots and light, and stand up from the floor. Doors shut behind you when a room wakes up and open when it is done.
// atmo   low over a planet. The ground slides by underneath, ships throw shadows on it, clouds pass over and under you, jet streams push you along,
//        storms strike. Its rock spires are ordinary level rocks drawn tall (field: tall).
// The rest of the game only asks: TER.ray (how far does a line go), TER.push (keep this ship out of the walls), TER.anchorAt (what can the hook hold).
const TER = (function () {
  "use strict";
  const T = { rise: 0.11, bounce: 0.45, scrape: 3.2, door: 14, ground: 0.72, storm: [150, 260] };
  const S = { on: false, kind: "", bounces: 0, kicks: 0, doors: [], grid: null, C: 160, W: 0, H: 0, ground: null, clouds: [], wind: [], bolt: 200, bolts: 0, lift: 0 };
  const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2;
  const def = () => (LV.on() ? LV.cur() : null);
  const FLOOR = 0, WALL = 1, GLASS = 2;

  // ── Setup ──────────────────────────────────────────────────
  function load(L) {                                             // called by LV.begin
    S.on = false; S.kind = L && L.map ? (L.map.carve ? "mega" : "atmo") : ""; S.doors = []; S.grid = null; S.wind = []; S.clouds = []; if (!S.kind) return; S.on = true;
    if (S.kind === "mega") {
      const m = L.map; S.C = m.cell; S.W = m.cols; S.H = m.rows; const g = new Uint8Array(S.W * S.H).fill(WALL), box = ([x, y, w, h], v) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i > 0 && j > 0 && i < S.W - 1 && j < S.H - 1) g[j * S.W + i] = v; };
      for (const r of m.carve) box(r, FLOOR); for (const r of m.solid || []) box(r, WALL); for (const r of m.glass || []) box(r, GLASS); S.grid = g;
      S.doors = (m.doors || []).map(d => ({ x: d.at[0] * S.C, y: d.at[1] * S.C, w: d.at[2] * S.C, h: d.at[3] * S.C, open: d.open, lock: d.lock, k: d.open ? 1 : 0, shut: !!d.open })); tiles();
    } else {
      const m = L.map; S.wind = m.wind || []; ground(m); let s = 77; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; for (let i = 0; i < (gameSettings.quality === "low" ? 8 : 22); i++) S.clouds.push({ x: r(), y: r(), z: i % 3 === 0 ? 1.28 : 0.86, r: 180 + r() * 220, a: 0.16 + r() * 0.2, k: r() * 3 | 0, v: 0.2 + r() * 0.5 }); S.bolt = 200;
    }
  }
  const at = (i, j) => (i < 0 || j < 0 || i >= S.W || j >= S.H ? WALL : S.grid[j * S.W + i]);
  const solid = (i, j) => at(i, j) === WALL;
  const shut = (d) => d.k > 0.5;
  function wallAt(x, y) { if (!S.grid) return false; if (solid(x / S.C | 0, y / S.C | 0) || x < 0 || y < 0) return true; for (const d of S.doors) if (shut(d) && x > d.x && x < d.x + d.w && y > d.y && y < d.y + d.h) return true; return false; }

  // ── What the others ask ────────────────────────────────────
  // a straight line through the cells: distance to the first wall (or shut door), at most R
  function ray(x, y, a, R) {
    if (!S.on || !S.grid) return R; const c = Math.cos(a), s = Math.sin(a), C = S.C; let i = Math.floor(x / C), j = Math.floor(y / C); if (solid(i, j)) return 0;
    const si = c > 0 ? 1 : -1, sj = s > 0 ? 1 : -1, dx = Math.abs(C / (c || 1e-9)), dy = Math.abs(C / (s || 1e-9)); let tx = c > 0 ? ((i + 1) * C - x) / (c || 1e-9) : (x - i * C) / -(c || -1e-9), ty = s > 0 ? ((j + 1) * C - y) / (s || 1e-9) : (y - j * C) / -(s || -1e-9), t = 0;
    for (let n = 0; n < 80; n++) { if (tx < ty) { t = tx; tx += dx; i += si; } else { t = ty; ty += dy; j += sj; } if (t >= R) { t = R; break; } if (solid(i, j)) break; }
    for (const d of S.doors) { if (!shut(d)) continue; const h = box(x, y, c, s, d); if (h >= 0 && h < t) t = h; } return Math.min(R, t);
  }
  function box(x, y, c, s, d) { const ax = (d.x - x) / (c || 1e-9), bx = (d.x + d.w - x) / (c || 1e-9), ay = (d.y - y) / (s || 1e-9), by = (d.y + d.h - y) / (s || 1e-9), t0 = Math.max(Math.min(ax, bx), Math.min(ay, by)), t1 = Math.min(Math.max(ax, bx), Math.max(ay, by)); return t1 >= Math.max(0, t0) ? Math.max(0, t0) : -1; }
  const clear = (x1, y1, x2, y2) => { if (!S.on || !S.grid) return true; const d = Math.hypot(x2 - x1, y2 - y1); return ray(x1, y1, Math.atan2(y2 - y1, x2 - x1), d) >= d - 2; };
  // keep a round thing out of the walls. Returns how hard it hit (0 = it did not)
  function shove(o, r, bounce) {
    let hit = 0; for (let pass = 0; pass < 2; pass++) {
      const x = o.x + o.w / 2, y = o.y + o.h / 2, C = S.C; let bx = 0, by = 0, bd = 1e9; const test = (X, Y, W, H) => { const qx = Math.max(X, Math.min(x, X + W)), qy = Math.max(Y, Math.min(y, Y + H)); let dx = x - qx, dy = y - qy, d = Math.hypot(dx, dy); if (d >= r) return; if (d < 1e-6) { const l = x - X, q = X + W - x, u = y - Y, v = Y + H - y, m = Math.min(l, q, u, v); if (m === l) { dx = -1; dy = 0; } else if (m === q) { dx = 1; dy = 0; } else if (m === u) { dx = 0; dy = -1; } else { dx = 0; dy = 1; } d = -m; } else { dx /= d; dy /= d; } if (d < bd) { bd = d; bx = dx; by = dy; } };
      for (let j = Math.floor((y - r) / C); j <= Math.floor((y + r) / C); j++) for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) if (solid(i, j)) test(i * C, j * C, C, C);
      for (const d of S.doors) if (shut(d)) test(d.x, d.y, d.w, d.h); if (bd > 1e8) break;
      o.x += bx * (r - bd); o.y += by * (r - bd); const vn = (o.vx || 0) * bx + (o.vy || 0) * by; if (vn < 0) { hit = Math.max(hit, -vn); o.vx -= (1 + bounce) * vn * bx; o.vy -= (1 + bounce) * vn * by; }
    } return hit;
  }
  function push(e) { if (S.on && S.grid) shove(e, Math.min(e.w, e.h) * (e.w > 300 ? 0.42 : 0.5), 0.3); }
  function anchorAt(x, y, pad) { if (!S.on || !S.grid) return null; for (const k of [0, pad]) for (let i = 0; i < (k ? 8 : 1); i++) { const X = x + Math.cos(i * 0.785) * k, Y = y + Math.sin(i * 0.785) * k; if (wallAt(X, Y)) return { _anchor: true, dead: false, x: X - 8, y: Y - 8, x0: X - 8, y0: Y - 8, w: 16, h: 16, vx: 0, vy: 0 }; } return null; }

  // ── One frame ──────────────────────────────────────────────
  function step() {
    if (!S.on) return; if (S.kind === "atmo") { sky(); return; }
    for (const d of S.doors) { const E = LV.S.enc, want = d.open && E[d.open] !== 2 || d.lock && E[d.lock] === 1; if (want !== d.shut) { d.shut = want; if (LOOK.edgeOn(d.x + d.w / 2, d.y + d.h / 2, 300)) SND.play("door", { x: d.x }); if (want) gather(); } d.k += ((want ? 1 : 0) - d.k) * 0.2; }
    if (!player.dead) { const hit = shove(player, Math.min(player.w, player.h) * 0.5, T.bounce); if (hit > T.scrape && (S.cd | 0) <= 0) { S.cd = 16; S.bounces++; const x = px(), y = py(); if (ST.S.dashT > 0 || GN.S.swapCd < 0) S.kicks++; FX.burst(x, y, 6, 3, 12, 2, "#ffd9a0"); ST.buzz(14, "wall"); SND.play("wall", { volume: Math.min(1, hit / 14) }); } if (S.cd > 0) S.cd--; }
    for (const a of allies) if (!a.dead && a.w < 300) shove(a, Math.min(a.w, a.h) * 0.45, 0.2);
    for (const e of enemies) if (!e.dead && !e._fb) push(e);
    for (const list of [playerBullets, enemyBullets]) for (const b of list) {
      if (b.dead || b.hitscan || b._orbit || b._mortar || b._stuck) continue; const x = b.x + b.w / 2, y = b.y + b.h / 2; if (!wallAt(x, y)) continue;
      if (b._ball) { b.x -= b.vx || 0; b.y -= b.vy || 0; b.vx = b.vy = 0; continue; }
      if (list === playerBullets && GN.K.isMsl(b)) { GN.K.boomMissile(b, 0, 1); b.dead = true; continue; } b.dead = true; if (b.missile) FX.missileImpact(x, y, b); else FX.burst(x - (b.vx || 0), y - (b.vy || 0), 3, 2.4, 9, 1.6, b.color || "#ffd9a0");
    }
    for (const w of SAW.list) { if (w.dead || w.st === "held") continue; const x = w.x + w.w / 2, y = w.y + w.h / 2; if (!wallAt(x + Math.sign(w.vx) * w.r * 0.7, y) && !wallAt(x, y + Math.sign(w.vy) * w.r * 0.7)) continue; if (wallAt(x + Math.sign(w.vx) * w.r * 0.7, y)) w.vx *= -1; else w.vy *= -1; w.x += w.vx; w.y += w.vy; if ((w.ric || 0) < frameCount) { w.ric = frameCount + 8; if (w.st === "out") { w.trav = Math.max(0, w.trav - 90); w.hot = Math.min(4, w.hot + 1); w.hotT = SAW.T.hotLife; } FX.burst(x, y, 7, 4, 12, 2, "#ffd0e4"); SND.play("catch", { x, pitch: 1.3 }); STY.feed("ricochet", 30); } }      // a blade bounces off the walls and comes out hotter
    for (const d of debris) if (!d.dead && (d.vx || d.vy) && wallAt(d.x + d.w / 2 + d.vx * 2, d.y + d.h / 2 + d.vy * 2)) { d.vx *= -0.5; d.vy *= -0.5; }
    for (const d of GN.S.dev) if (!d.dead && d.vx !== undefined && (d.vx || d.vy) && wallAt(d.x + 6 + d.vx, d.y + 6 + d.vy)) d.vx = d.vy = 0;
  }
  function gather() { for (const a of allies) if (!a.dead && !a.wait && !clear(a.x + a.w / 2, a.y + a.h / 2, px(), py())) { a.x = px() - a.w / 2 - 60; a.y = py() - a.h / 2; a.vx = a.vy = 0; LOOK.warp(a); } }
  function sky() {
    S.lift = 0; for (const w of S.wind) { const i = (o) => { const x = o.x + o.w / 2, y = o.y + o.h / 2; return x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h; }; if (i(player) && !player.dead) { player.vx += w.dx; player.vy += w.dy; S.lift = 1; if (frameCount % 6 === 0) ST.addMomentum(1); } for (const e of enemies) if (!e.dead && e.w < 200 && e.type !== "Turret" && i(e)) { e.vx = (e.vx || 0) + w.dx * 0.5; e.vy = (e.vy || 0) + w.dy * 0.5; } for (const l of [playerBullets, enemyBullets]) for (const b of l) if ((b._ball && !b._stuck || b.missile) && i(b)) { b.vx += w.dx * 0.6; b.vy += w.dy * 0.6; } }
    const m = def().map; if (m.storm && !player.dead && enemies.some(e => !e.dead) && --S.bolt <= 0) { S.bolt = T.storm[0] + Math.random() * (T.storm[1] - T.storm[0]); S.bolts++; const n = 2 + (Math.random() * 2 | 0); for (let i = 0; i < n; i++) FOE.mark({ dead: false }, px(), py() - 700, px() + player.vx * 40 + (Math.random() - 0.5) * 460 * (i ? 1 : 0.2), py() + player.vy * 40 + (Math.random() - 0.5) * 340 * (i ? 1 : 0.2), 64 + i * 9, 88, "bolt"); }
  }

  // ── Pictures ───────────────────────────────────────────────
  // the floors and walls are built, lit and photographed from above in Blender (tools/scenes/tiles.py): 16 tiles a look, 8 floors and 8 wall tops
  // map.look "bone": the inside of a Harvester thing (V1.35.0). Bone, brass and dark meat instead of steel
  const WALLS = { steel: ["#2b3a52", "#1c2738", "#33455f", "#18212f", "rgba(80,170,255,0.75)", "rgba(170,200,235,0.45)", "#141b25", "#2a3444", "#1a2230", "#1f2939", "#3b4658", "rgba(130,190,240,0.35)", "rgba(90,150,210,0.10)", "#4ab0ff"],
    bone: ["#6b5038", "#3d2a1c", "#7a5c40", "#33231a", "rgba(255,110,36,0.85)", "rgba(255,226,176,0.5)", "#1c120b", "#5a4028", "#38261a", "#4a3422", "#7a6044", "rgba(255,190,110,0.35)", "rgba(255,140,50,0.08)", "#ff7a2a"] }, look = () => (def() && def().map.look) || "steel", W_ = () => WALLS[look()];
  const TS = {}, pics = (n) => TS[n] || (TS[n] = { im: getImage("tiles_" + n + ".webp"), cv: null });
  function tset() { const t = pics(look()); if (t.cv) return t.cv; if (!t.im.complete || !t.im.naturalWidth) return null; const q = t.im.naturalWidth / 4; t.cv = []; for (let i = 0; i < 16; i++) { const cv = ART.canvas(q, q); const c = cv.getContext("2d"); c.drawImage(t.im, i % 4 * q, (i >> 2) * q, q, q, 0, 0, q, q); if (i > 7) { c.fillStyle = look() === "bone" ? "rgba(18,8,4,0.42)" : "rgba(4,8,16,0.22)"; c.fillRect(0, 0, q, q); } t.cv.push(cv); } return t.cv; }
  const tiles = () => { pics(look()); tset(); };
  const pickT = (i, j, top) => { const h = ART.h3(i, j, top ? 5 : 3); let s = 0; const W = top ? [0.10, 0.12, 0.17, 0.12, 0.16, 0.08, 0.13, 0.12] : [0.22, 0.17, 0.12, 0.10, 0.10, 0.08, 0.10, 0.11]; for (let k = 0; k < 8; k++) if (h < (s += W[k])) return k > (top ? 0 : 2) && (i + j) % 2 ? (top ? 8 : (i * 7 + j * 3) % 3) : k + (top ? 8 : 0); return top ? 8 : 0; };      // two special ones are never neighbours
  // the dark in the corner between floor and wall: long where the wall takes the light (it comes from the upper left), short on the other sides
  let _ao = null; function ao() { if (_ao) return _ao; _ao = [0, 1, 2, 3].map(k => { const h = k & 1, cv = h ? ART.canvas(48, 4) : ART.canvas(4, 48), c = cv.getContext("2d"), a = k > 1 ? 48 : 0, g = h ? c.createLinearGradient(a, 0, 48 - a, 0) : c.createLinearGradient(0, a, 0, 48 - a); g.addColorStop(0, "rgba(0,0,0,0.72)"); g.addColorStop(0.35, "rgba(0,0,0,0.34)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 48, 48); return cv; }); return _ao; }
  const shades = {}; function shade(col) { if (shades[col]) return shades[col]; const m = ART.rgb(col), f = (k) => "rgb(" + m.map(v => Math.min(255, v * k) | 0).join() + ")"; return (shades[col] = [[0, 0.16, f(0.34)], [0.16, 0.44, f(0.72)], [0.44, 0.52, f(0.30)], [0.52, 0.86, f(0.95)], [0.86, 0.90, f(0.45)], [0.90, 1, f(1.35)]]); }
  // under the ships: the floor, or the ground
  function draw(c) { if (!S.on) return; if (S.kind === "mega") { floorDraw(c); wallDraw(c); } else windDraw(c); }
  function view() { const m = ST.S.cam, vw = GAME_W / m.zt / 2, vh = GAME_H / m.zt / 2; return { x: m.x, y: m.y, x0: m.x - vw, x1: m.x + vw, y0: m.y - vh, y1: m.y + vh }; }
  function floorDraw(c) {
    const v = view(), C = S.C, P = W_(), t = tset(), A = ao(), i0 = Math.floor(v.x0 / C), i1 = Math.floor(v.x1 / C), j0 = Math.floor(v.y0 / C), j1 = Math.floor(v.y1 / C);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = at(i, j); if (k === WALL) continue; if (k === GLASS) { c.strokeStyle = P[11]; c.lineWidth = 3; c.strokeRect(i * C + 1, j * C + 1, C - 2, C - 2); c.fillStyle = P[12]; c.fillRect(i * C, j * C, C, C); continue; } if (t) c.drawImage(t[pickT(i, j)], i * C, j * C, C + 0.6, C + 0.6); else { c.fillStyle = P[6]; c.fillRect(i * C, j * C, C + 0.6, C + 0.6); } }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (at(i, j) === WALL) continue; const x = i * C, y = j * C; if (solid(i, j - 1)) c.drawImage(A[0], x, y, C + 0.6, 74); if (solid(i - 1, j)) c.drawImage(A[1], x, y, 74, C + 0.6); if (solid(i, j + 1)) c.drawImage(A[2], x, y + C - 26, C + 0.6, 26.6); if (solid(i + 1, j)) c.drawImage(A[3], x + C - 26, y, 26.6, C + 0.6); }
    // the lamps in the walls light the floor in front of them
    c.globalCompositeOperation = "lighter"; for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) { if (!solid(i, j)) continue; const x = i * C, y = j * C, h = ART.h3(i, j, 8), col = h < 0.3 ? "#ffa040" : P[13]; if (h > 0.62) continue; if (!solid(i + 1, j)) LOOK.light(c, x + C + 14, y + C / 2, 105, col, 0.17); if (!solid(i - 1, j)) LOOK.light(c, x - 14, y + C / 2, 105, col, 0.17); if (!solid(i, j + 1)) LOOK.light(c, x + C / 2, y + C + 14, 105, col, 0.17); if (!solid(i, j - 1)) LOOK.light(c, x + C / 2, y - 14, 105, col, 0.17); } c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
  }
  function wallDraw(c) {                                         // each wall stands up: its top is pushed away from the middle of the screen and the sides show
    const v = view(), C = S.C, k = 1 + T.rise, X = (x) => v.x + (x - v.x) * k, Y = (y) => v.y + (y - v.y) * k, P = W_(), t = tset(), i0 = Math.floor(v.x0 / C), i1 = Math.floor(v.x1 / C), j0 = Math.floor(v.y0 / C), j1 = Math.floor(v.y1 / C), cx = v.x / C, cy = v.y / C;
    const quad = (x1, y1, x2, y2, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(X(x2), Y(y2)); c.lineTo(X(x1), Y(y1)); c.closePath(); c.fill(); };
    const lx = (x, a) => v.x + (x - v.x) * (1 + T.rise * a), ly = (y, a) => v.y + (y - v.y) * (1 + T.rise * a);
    // a wall seen from the side: a foot, two plates with a gap, posts, a lip on top
    const side = (x1, y1, x2, y2, col) => { for (const [a, b, f] of shade(col)) { c.fillStyle = f; c.beginPath(); c.moveTo(lx(x1, a), ly(y1, a)); c.lineTo(lx(x2, a), ly(y2, a)); c.lineTo(lx(x2, b), ly(y2, b)); c.lineTo(lx(x1, b), ly(y1, b)); c.closePath(); c.fill(); } c.strokeStyle = "rgba(0,0,0,0.5)"; c.lineWidth = 5; c.beginPath(); for (const q of [0.03, 0.5, 0.97]) { const x = x1 + (x2 - x1) * q, y = y1 + (y2 - y1) * q; c.moveTo(lx(x, 0.05), ly(y, 0.05)); c.lineTo(lx(x, 0.9), ly(y, 0.9)); } c.stroke(); };
    const strip = (x1, y1, x2, y2, col) => { c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.moveTo(lx(x1, 0.48), ly(y1, 0.48)); c.lineTo(lx(x2, 0.48), ly(y2, 0.48)); c.stroke(); };
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (!solid(i, j)) continue; const x = i * C, y = j * C, h = ART.h3(i, j, 8), lit = h < 0.3 ? "rgba(255,180,90,0.95)" : h > 0.62 ? "rgba(0,0,0,0.6)" : P[4];
      if (i + 1 <= cx && !solid(i + 1, j)) { side(x + C, y, x + C, y + C, P[0]); strip(x + C, y + 14, x + C, y + C - 14, lit); } if (i >= cx && !solid(i - 1, j)) { side(x, y, x, y + C, P[1]); strip(x, y + 14, x, y + C - 14, lit); }
      if (j + 1 <= cy && !solid(i, j + 1)) { side(x, y + C, x + C, y + C, P[2]); strip(x + 14, y + C, x + C - 14, y + C, lit); } if (j >= cy && !solid(i, j - 1)) { side(x, y, x + C, y, P[3]); strip(x + 14, y, x + C - 14, y, lit); } }
    for (const d of S.doors) { if (d.k < 0.03 || d.x > v.x1 || d.x + d.w < v.x0 || d.y > v.y1 || d.y + d.h < v.y0) continue; const tall = d.h > d.w, L = (tall ? d.h : d.w) / 2 * d.k, hot = d.lock && LV.S.enc[d.lock] === 1; for (const s of [0, 1]) { const x = tall ? d.x + d.w * 0.2 : s ? d.x + d.w - L : d.x, y = tall ? (s ? d.y + d.h - L : d.y) : d.y + d.h * 0.2, w = tall ? d.w * 0.6 : L, h = tall ? L : d.h * 0.6; quad(x, y, x + w, y, P[6]); quad(x, y + h, x + w, y + h, P[7]); quad(x, y, x, y + h, P[8]); quad(x + w, y, x + w, y + h, P[9]); c.fillStyle = P[10]; c.fillRect(X(x), Y(y), w * k, h * k); { const X0 = X(x), Y0 = Y(y), W = w * k, H = h * k; c.save(); c.beginPath(); c.rect(X0, Y0, W, H); c.clip(); c.strokeStyle = hot ? "rgba(255,90,74,0.30)" : "rgba(255,176,74,0.26)"; c.lineWidth = 13; c.beginPath(); for (let q = -H; q < W + H; q += 38) { c.moveTo(X0 + q, Y0 + H); c.lineTo(X0 + q + H, Y0); } c.stroke(); c.restore(); c.strokeStyle = hot ? "#ff5a4a" : "#ffb04a"; c.lineWidth = 3; c.strokeRect(X0 + 5, Y0 + 5, W - 10, H - 10); } } }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (solid(i, j)) { if (t) c.drawImage(t[pickT(i, j, true)], X(i * C), Y(j * C), C * k + 0.8, C * k + 0.8); else { c.fillStyle = P[10]; c.fillRect(X(i * C), Y(j * C), C * k + 0.8, C * k + 0.8); } }
    c.strokeStyle = P[5]; c.lineWidth = 1.6; c.beginPath(); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (!solid(i, j)) continue; const x = i * C, y = j * C, l = (a, b, e, f) => { c.moveTo(X(a), Y(b)); c.lineTo(X(e), Y(f)); }; if (!solid(i + 1, j)) l(x + C, y, x + C, y + C); if (!solid(i - 1, j)) l(x, y, x, y + C); if (!solid(i, j + 1)) l(x, y + C, x + C, y + C); if (!solid(i, j - 1)) l(x, y, x + C, y); } c.stroke();
  }

  // the ground: a picture that repeats without a seam, with hills lit from the upper left, rivers and lights
  function pn(x, y, P, z) { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const h = (i, j) => ART.h3(((i % P) + P) % P, ((j % P) + P) % P, z), a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1), p = a + (b - a) * u, q = c + (d - c) * u; return p + (q - p) * v; }
  const pf = (x, y, P, z, o) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * pn(x * f, y * f, P * f, z + i * 7); a *= 0.5; f *= 2; } return s / (1 - a * 2); };
  const G = new Map();      // the ground of a mission can also be a painted picture (ground.pic, made by tools/planets/land.c)
  function ground(m) {
    S.pic = null; if (m.ground.pic) { S.pic = getImage(m.ground.pic); if (!(S.pic.complete && !S.pic.naturalWidth)) { S.ground = S.pic.complete ? S.pic : flat(m.ground.water); return; } S.pic = null; }
    const key = JSON.stringify(m.ground); if (G.has(key)) { S.ground = G.get(key); return; } const lowq = gameSettings.quality === "low", N = lowq ? 256 : 384, M = lowq ? 384 : IS_MOBILE ? 768 : 1152, cv = ART.canvas(M, M), c = cv.getContext("2d"), im = c.createImageData(M, M), D = im.data, g = m.ground, P = 5, H = new Float32Array(N * N), lo = ART.rgb(g.low), mi = ART.rgb(g.mid), hi = ART.rgb(g.high), wa = ART.rgb(g.water), li = ART.rgb(g.light || "#ffc070");
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N * P, y = j / N * P, h = pf(x, y, P, 11, 5), r = Math.abs(pf(x, y, P, 40, 3) - 0.5); let v = h; const mesa = ART.sm(0.52, 0.56, h) * 0.12 + ART.sm(0.62, 0.66, h) * 0.14; v = h * 0.7 + mesa; if (r < 0.052) { const w = Math.min(v, 0.26 + r * 2), k = ART.sm(0.02, 0.052, r); v = w + (v - w) * k; } H[j * N + i] = v; }
    // the heights are worked out small and the colours big, in between: coasts and slopes are smooth, and it costs almost nothing. The towns are lamps, drawn on top
    const at = (i, j) => H[((j % N) + N) % N * N + ((i % N) + N) % N], q = N / M, Hh = new Float32Array(M * M), d = g.dim || 0.62; for (let j = 0; j < M; j++) { const y = j * q, J = Math.floor(y), v = y - J; for (let i = 0; i < M; i++) { const x = i * q, I = Math.floor(x), u = x - I, a = at(I, J), b = at(I + 1, J), e = at(I, J + 1), f = at(I + 1, J + 1); Hh[j * M + i] = (a + (b - a) * u) * (1 - v) + (e + (f - e) * u) * v; } }
    const w1 = Math.max(1, Math.round(1 / q)); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const o = (j * M + i) * 4, h = Hh[j * M + i], e = Hh[j * M + (i + w1) % M], s = Hh[((j + w1) % M) * M + i], l = Math.max(0.35, Math.min(1.5, 1 + (e - h) * 11 + (s - h) * 12)); const col = h < 0.33 ? ART.mix(wa, lo, ART.sm(0.29, 0.33, h)) : ART.mix(ART.mix(lo, mi, ART.sm(0.33, 0.46, h)), hi, ART.sm(0.5, 0.68, h)); const w = h < 0.3 ? 1 : l, z = 0.93 + 0.14 * ART.h3(i, j, 2), foam = Math.max(0, 1 - Math.abs(h - 0.318) / 0.007) * 0.13; D[o] = (col[0] * w * z + 255 * foam) * d; D[o + 1] = (col[1] * w * z + 255 * foam) * d; D[o + 2] = (col[2] * w * z + 255 * foam) * d; D[o + 3] = 255; }
    c.putImageData(im, 0, 0); if (g.city) { c.globalCompositeOperation = "lighter"; const n = 256; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const h = at(i * N / n | 0, j * N / n | 0); if (!(h > 0.34 && h < 0.45) || pn(i / n * P * 2, j / n * P * 2, P * 2, 90) <= 0.62 || ART.h3(i, j, 77) <= 0.86) continue; const x = (i + 0.2 + 0.6 * ART.h3(i, j, 5)) * M / n, y = (j + 0.2 + 0.6 * ART.h3(i, j, 6)) * M / n, k = 0.55 + 0.45 * ART.h3(i, j, 9); c.fillStyle = `rgba(${li[0]},${li[1]},${li[2]},${0.10 * k})`; c.beginPath(); c.arc(x, y, M / 170, 0, 6.2832); c.fill(); c.fillStyle = `rgba(${li[0]},${li[1]},${li[2]},${0.8 * k})`; c.beginPath(); c.arc(x, y, M / 900, 0, 6.2832); c.fill(); } c.globalCompositeOperation = "source-over"; }
    if (G.size > 2) G.clear(); G.set(key, cv); S.ground = cv;
  }
  function flat(col) { const cv = ART.canvas(4, 4), c = cv.getContext("2d"); c.fillStyle = "rgb(" + ART.rgb(col).map(v => v * 0.4 | 0).join() + ")"; c.fillRect(0, 0, 4, 4); return cv; }
  let _cl = null;
  function cloudArt() { if (_cl) return _cl; _cl = [0, 1, 2].map(k => { const N = 160, cv = ART.canvas(N, N), c = cv.getContext("2d"), im = c.createImageData(N, N), D = im.data; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N * 2 - 1, y = j / N * 2 - 1, d = Math.hypot(x, y * 1.35), n = ART.fbm(i / 34 + k * 30, j / 34, k * 9, 4), a = Math.max(0, Math.min(1, (n - 0.3 - d * 0.42) * 3.4)), o = (j * N + i) * 4, w = 205 + 50 * n - 40 * Math.max(0, y); D[o] = w; D[o + 1] = w + 4; D[o + 2] = w + 14; D[o + 3] = 255 * a * (1 - ART.sm(0.75, 1, d)); } c.putImageData(im, 0, 0); return cv; }); return _cl; }
  function backdrop(c) {                                         // instead of the stars. Screen units
    if (S.pic && S.pic.complete && S.pic.naturalWidth) S.ground = S.pic; if (!S.on || S.kind !== "atmo" || !S.ground) return false; const m = ST.S.cam, z = m.zt * T.ground, Q = 1500 * z, ox = ((-m.x * z + GAME_W / 2) % Q + Q) % Q - Q, oy = ((-m.y * z + GAME_H / 2) % Q + Q) % Q - Q; c.globalAlpha = 1; c.imageSmoothingEnabled = true;
    for (let y = oy; y < GAME_H; y += Q) for (let x = ox; x < GAME_W; x += Q) if (x + Q > 0 && y + Q > 0) c.drawImage(S.ground, x, y, Q + 1, Q + 1);
    // shadows of everything that flies, on the ground below
    c.globalAlpha = 0.34; for (const o of [player, ...enemies, ...allies]) { if (o.dead || o.type === "Turret" || !o.img || !o.img.complete || !o.img.naturalWidth) continue; const x = GAME_W / 2 + (o.x + o.w / 2 - m.x + 70) * m.zt, y = GAME_H / 2 + (o.y + o.h / 2 - m.y + 95) * m.zt; if (x < -200 || y < -200 || x > GAME_W + 200 || y > GAME_H + 200) continue; const s = black(o); c.save(); c.translate(x, y); c.rotate((o.rotation || 0) + (o.spriteAngleOffset || 0)); const w = s.dw * m.zt * 0.8, h = s.dh * m.zt * 0.8; c.drawImage(s.b, -w / 2, -h / 2, w, h); c.restore(); } c.globalAlpha = 1;
    clouds(c, false); return true;
  }
  const _bk = new WeakMap();
  function black(o) { const s = o.kit ? KIT.body(o) : LOOK.sprite(o.img, o.w, o.h, ""); let b = _bk.get(s.cv); if (!b) { const k = 0.35; b = ART.canvas(Math.max(2, s.cv.width * k | 0), Math.max(2, s.cv.height * k | 0)); const c = b.getContext("2d"); c.drawImage(s.cv, 0, 0, b.width, b.height); c.globalCompositeOperation = "source-in"; c.fillStyle = "#02040a"; c.fillRect(0, 0, b.width, b.height); _bk.set(s.cv, b); } return { b, dw: s.dw, dh: s.dh }; }
  const _cs = [null, null], CQ = 5;                              // clouds are soft, so each layer is mixed on a small picture (a fifth) and laid over the screen once, instead of a dozen huge stretched pictures
  function clouds(c, over) {                                     // over = the few that pass above the ships
    if (S.kind !== "atmo" || !S.on || !S.clouds.length) return; const A = cloudArt(), m = ST.S.cam, w = Math.ceil(GAME_W / CQ) + 1, h = Math.ceil(GAME_H / CQ) + 1, I = over ? 1 : 0, s = _cs[I] || (_cs[I] = ART.canvas(w, h)); if (s.width !== w || s.height !== h) { s.width = w; s.height = h; } const b = s.getContext("2d"); b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.clearRect(0, 0, w, h); b.setTransform(1 / CQ, 0, 0, 1 / CQ, 0, 0); let any = 0; for (const q of S.clouds) { if ((q.z > 1) !== over) continue; const z = m.zt * q.z, W = GAME_W + q.r * 5, H = GAME_H + q.r * 4, x = (((q.x * 4000 + frameCount * q.v - m.x) * z) % W + W) % W - q.r * 2, y = (((q.y * 3000 - m.y) * z) % H + H) % H - q.r * 1.6; if (x + q.r * 1.6 < 0 || y + q.r * 1.2 < 0 || x - q.r > GAME_W || y - q.r * 0.7 > GAME_H) continue; any++; b.globalAlpha = Math.min(1, q.a * (over ? 0.75 : 1.5)); b.drawImage(A[q.k], x - q.r, y - q.r * 0.7, q.r * 2.6, q.r * 1.9); } if (!any) return; c.save(); c.globalAlpha = 1; c.imageSmoothingEnabled = true; c.drawImage(s, 0, 0, w * CQ, h * CQ); c.restore();
  }
  let _st = null; function stream() { if (_st) return _st; _st = ART.canvas(64, 64); const c = _st.getContext("2d"), im = c.createImageData(64, 64); for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const o = (j * 64 + i) * 4; im.data[o] = 207; im.data[o + 1] = 239; im.data[o + 2] = 255; im.data[o + 3] = 255 * Math.pow(Math.sin((j + 0.5) / 64 * Math.PI), 1.4) * ART.sm(0, 9, i) * (1 - ART.sm(54, 63, i)); } c.putImageData(im, 0, 0); return _st; }      // it has no edges
  function windDraw(c) { const v = view(); c.save(); c.lineCap = "round"; for (const w of S.wind) { if (w.x > v.x1 || w.x + w.w < v.x0 || w.y > v.y1 || w.y + w.h < v.y0) continue; const sp = Math.hypot(w.dx, w.dy) || 1, ux = w.dx / sp, uy = w.dy / sp; c.globalAlpha = 0.15; c.drawImage(stream(), w.x, w.y, w.w, w.h); c.globalAlpha = 1; c.strokeStyle = "#e6f8ff"; const n = Math.min(60, w.w * w.h / 26000); for (let i = 0; i < n; i++) { const a = ART.h3(i, w.x | 0, 1), b = ART.h3(i, w.x | 0, 2), s = 9 + 10 * ART.h3(i, 5, 3), x = w.x + ((a * w.w + ux * frameCount * s) % w.w + w.w) % w.w, y = w.y + ((b * w.h + uy * frameCount * s) % w.h + w.h) % w.h; if (x < v.x0 - 90 || x > v.x1 + 90 || y < v.y0 - 90 || y > v.y1 + 90) continue; c.globalAlpha = 0.16 + 0.24 * a; c.lineWidth = 1 + b * 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x - ux * s * 6, y - uy * s * 6); c.stroke(); } } c.restore(); }
  // a rock tower. Its foot is fixed to the ground (which is further away, so it moves slower) and its flat top is where you fly: the top is what you hit
  const _tw = new WeakMap();
  function edgeR(k, a) {                                         // how far the outline is from the middle in this direction
    const n = k.pts.length, w = 6.2832 / n; a = ((a % 6.2832) + 6.2832) % 6.2832; const i = Math.floor(a / w) % n, r1 = k.pts[i], r2 = k.pts[(i + 1) % n], f = a - i * w; return r1 * r2 * Math.sin(w) / Math.max(1e-6, r1 * Math.sin(f) + r2 * Math.sin(w - f));
  }
  // grass and bare rock, lit from the upper left like everything else. Painted once, a few rows a frame, the closest tower first (it used to stop the game for a moment when a new one came into view)
  let _jobs = []; function tops(list, x, y) { _jobs = list.slice().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)); let n = 0; while (_jobs.length && n++ < 3 && !ART.waiting()) while (!paint(_jobs[0], 1e9)); }
  function paintSome(ms) { const end = performance.now() + ms; while (_jobs.length && performance.now() < end) if (!paint(_jobs[0], end)) return; }
  function plateau(k) { const j = _tw.get(k); if (j && j.done) return j.cv; const i = _jobs.indexOf(k); if (i > 0) { _jobs.splice(i, 1); _jobs.unshift(k); } else if (i < 0) _jobs.unshift(k); return null; }
  function paint(k, end) {                                       // true = this one is ready
    if (ART.waiting()) return false;
    let J = _tw.get(k); if (J && J.done) { if (_jobs[0] === k) _jobs.shift(); return true; } if (!J) { const M = Math.max(...k.pts), q = Math.min(1.5, 170 / M), N = Math.ceil(M * 2 * q) + 4, cv = ART.canvas(N, N), c = cv.getContext("2d"); J = { cv, c, im: c.createImageData(N, N), q, N, j: 0 }; _tw.set(k, J); }
    const g = def().map.ground, lo = ART.rgb(g.low), mi = ART.rgb(g.mid), hi = ART.rgb(g.high), q = J.q, N = J.N, C = N / 2, D = J.im.data;
    const GR = ART.ground(), ox = Math.abs(k.x) * 0.31 | 0, oy = Math.abs(k.y) * 0.47 | 0;      // the top of a tower: the same painted rock as the asteroids, with grass where it is flat
    for (; J.j < N; J.j++) { const j = J.j; if ((j & 3) === 0 && performance.now() > end) return false; for (let i = 0; i < N; i++) {
      const x = (i + 0.5 - C) / q, y = (j + 0.5 - C) / q, d = Math.hypot(x, y), a = Math.atan2(y, x) - k.rot; let gx = 0, gy = 0, gs = 0.5, g2 = 0.5, lx = 0, ly = 0; if (GR) { const w = (((y * 1.1 + oy) & 511) * 512 + ((x * 1.1 + ox) & 511)) * 4, w2 = (((y * 0.42 + ox) & 511) * 512 + ((x * 0.42 + oy) & 511)) * 4; gx = (GR[w] - 128) / 75; gy = (GR[w + 1] - 128) / 75; gs = GR[w + 2] / 255; lx = (GR[w2] - 128) / 75; ly = (GR[w2 + 1] - 128) / 75; g2 = GR[w2 + 2] / 255; }
      const e = edgeR(k, a) + (gs - 0.5) * 7 - d; if (e < 0) continue;
      const rim = 1 - Math.min(1, e / 9), side = (x * ART.L[0] + y * ART.L[1]) / (d || 1), green = ART.sm(0.44, 0.58, g2) * ART.sm(6, 20, e), nx = -(gx * 0.6 + lx * 0.5) + x / (d || 1) * rim * 0.9, ny = -(gy * 0.6 + ly * 0.5) + y / (d || 1) * rim * 0.9, l = Math.hypot(nx, ny, 1), nl = Math.max(0, (nx * ART.L[0] + ny * ART.L[1] + ART.L[2]) / l), tree = green > 0.5 && ART.h3(Math.floor(x / 5), Math.floor(y / 5), 5) < 0.34 ? Math.max(0, 1 - Math.hypot((x / 5 % 1 + 1) % 1 - 0.5, (y / 5 % 1 + 1) % 1 - 0.5) * 2.1) : 0;
      let col = ART.mix(ART.mix(mi, hi, gs), lo, green * 0.75); if (tree > 0) col = ART.mix(col, [34, 62, 36], Math.min(1, tree * 3)); const v = (0.24 + nl * (0.72 + tree * 0.5)) * (0.62 + gs * 0.72) * (1 + rim * side * 0.2), o = (j * N + i) * 4; D[o] = Math.min(255, col[0] * v * 1.02); D[o + 1] = Math.min(255, col[1] * v * 0.92); D[o + 2] = Math.min(255, col[2] * v * 0.86); D[o + 3] = 255 * Math.min(1, e * q * 0.7);
    } }
    J.c.putImageData(J.im, 0, 0); J.im = null; J.cv._q = N / q; J.done = true; if (_jobs[0] === k) _jobs.shift(); return true;
  }
  function spire(c, k) {
    const m = ST.S.cam, g = T.ground, n = k.pts.length, bx = m.x + (k.x - m.x) * g, by = m.y + (k.y - m.y) * g, A = ART.rgb(def().map.ground.mid), B = ART.rgb(def().map.ground.low);
    const at = (i, t) => { const a = i / n * 6.2832 + k.rot, w = (1 - t) * (1.42 - 0.3 * t) * g + t, r = k.pts[i] * w; return [bx + (k.x - bx) * t + Math.cos(a) * r, by + (k.y - by) * t + Math.sin(a) * r]; };      // t = 0 the foot, 1 the top
    c.save(); c.lineCap = "round"; c.globalAlpha = 0.3; c.strokeStyle = "#02040a"; c.lineWidth = k.r * 2 * g; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + 95 * g, by + 125 * g); c.stroke(); c.globalAlpha = 1; c.lineJoin = "round";
    // the cliffs: layers of rock on top of each other, each a little different, lit from the upper left
    const LN = GAME_W < 700 || gameSettings.quality === "low" ? 9 : 16; for (let z = 0; z < LN; z++) {
      const t = z / LN, h = ART.h3(z, k.x | 0, 7), w = (1 - t) * (1.42 - 0.3 * t) * g + t, x0 = bx + (k.x - bx) * t, y0 = by + (k.y - by) * t, bulge = 1 + (h - 0.5) * 0.09 + (z % 4 === 0 ? 0.05 : 0), R = k.r * w * 1.05, gr = c.createLinearGradient(x0 - R * 0.75, y0 - R * 0.8, x0 + R * 0.75, y0 + R * 0.8), base = ART.mix(B, A, 0.25 + 0.6 * t + (h - 0.5) * 0.3), f = (q) => "rgb(" + base.map((u, n) => Math.min(255, u * q * [1.02, 0.9, 0.84][n]) | 0).join() + ")", k1 = (0.42 + 0.55 * t) * (z % 4 === 0 ? 1.14 : 0.9); gr.addColorStop(0, f(k1 * 1.15)); gr.addColorStop(0.42, f(k1 * 0.72)); gr.addColorStop(1, f(k1 * 0.26)); c.fillStyle = gr;
      c.beginPath(); const n2 = n * 3; for (let i = 0; i < n2; i++) { const a = i / n2 * 6.2832, r = edgeR(k, a) * w * bulge * (1 + (ART.h3(i, z >> 1, k.y | 0) - 0.5) * 0.10), X = x0 + Math.cos(a + k.rot) * r, Y = y0 + Math.sin(a + k.rot) * r; c[i ? "lineTo" : "moveTo"](X, Y); } c.closePath(); c.fill();
    }
    const cv = plateau(k); if (cv) { const s = cv._q; c.drawImage(cv, k.x - s / 2, k.y - s / 2, s, s); } else { c.fillStyle = "rgb(" + ART.mix(B, A, 0.7).map(u => u * 0.8 | 0).join() + ")"; c.beginPath(); for (let i = 0; i < n; i++) { const p = at(i, 1); c[i ? "lineTo" : "moveTo"](p[0], p[1]); } c.closePath(); c.fill(); } c.restore();
  }
  // a simple way out for the test bot: straight if it can, else the next door or corridor (LV gives the waypoints)
  function path(x, y, gx, gy) { const L = def(); if (!L || !L.way || !S.grid || clear(x, y, gx, gy)) return null; let best = null, bi = -1; const W = L.way; for (let i = 0; i < W.length; i++) if (clear(gx, gy, W[i][0], W[i][1])) { bi = i; break; } if (bi < 0) bi = W.length - 1; for (let i = bi; i >= 0; i--) if (clear(x, y, W[i][0], W[i][1])) { best = W[i]; break; } return best ? { x: best[0], y: best[1] } : null; }
  const lift = () => S.lift;
  return { T, S, load, step, ray, push, clear, wallAt, anchorAt, draw, backdrop, clouds, spire, tops, paintSome, cloudArt, path, lift, on: () => S.on, kind: () => S.kind };
})();
