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
  let _t = null, _h = null;
  // map.look "bone": the inside of a Harvester thing (V1.35.0). Bone, brass and dark meat instead of steel
  const WALLS = { steel: ["#27313f", "#1a222d", "#2f3b4c", "#161d27", "rgba(80,170,255,0.55)", "rgba(150,185,225,0.55)", "#141b25", "#2a3444", "#1a2230", "#1f2939", "#3b4658", "rgba(130,190,240,0.35)", "rgba(90,150,210,0.10)"],
    bone: ["#4a3524", "#2e1f15", "#5c432c", "#25180f", "rgba(255,120,40,0.7)", "rgba(255,218,160,0.55)", "#1c120b", "#5a4028", "#38261a", "#4a3422", "#7a6044", "rgba(255,190,110,0.35)", "rgba(255,140,50,0.08)"] }, W_ = () => WALLS[(def() && def().map.look) || "steel"], tset = () => (def() && def().map.look === "bone" ? _h || (_h = bones()) : _t);
  function bones() {
    const q = 128, mk = (f) => { const cv = ART.canvas(q, q), c = cv.getContext("2d"); f(c); return cv; }; let s = 9; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, arc = (c, x, y, a, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, a, 0, 6.3); c.stroke(); };
    const skin = (c, n, a, l, d) => { for (let i = 0; i < n; i++) { c.globalAlpha = a * r(); c.fillStyle = r() < 0.5 ? d : l; const w = 1 + r() * 7; c.fillRect(r() * q, r() * q, w, 1); } c.globalAlpha = 1; };
    const floor = (v) => mk(c => { c.fillStyle = ["#1e1310", "#22150f", "#1b110f"][v % 3]; c.fillRect(0, 0, q, q); for (let i = 0; i < 4; i++) { const x = 16 + i * 32; c.fillStyle = "rgba(0,0,0,0.38)"; c.fillRect(x + 6, 0, 5, q); c.fillStyle = "rgba(196,150,104,0.11)"; c.fillRect(x - 4, 0, 9, q); c.fillStyle = "rgba(255,220,170,0.09)"; c.fillRect(x - 3, 0, 2, q); }
      if (v === 1) { c.fillStyle = "rgba(0,0,0,0.42)"; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(q / 2, 22 + i * 21, 44, 6, 0, 0, 6.3); c.fill(); } } if (v === 2) { c.fillStyle = "#6a4a22"; c.fillRect(0, q / 2 - 4, q, 8); c.fillStyle = "rgba(255,214,130,0.35)"; c.fillRect(0, q / 2 - 4, q, 2); } if (v === 3) { arc(c, q / 2, q / 2, 32, 9, "#5a3f24"); arc(c, q / 2, q / 2, 34, 2, "rgba(255,220,160,0.4)"); const g = c.createRadialGradient(q / 2, q / 2, 0, q / 2, q / 2, 28); g.addColorStop(0, "rgba(255,170,70,0.75)"); g.addColorStop(1, "rgba(160,50,10,0.25)"); c.fillStyle = g; c.beginPath(); c.arc(q / 2, q / 2, 27, 0, 6.3); c.fill(); } skin(c, 190, 0.22, "#a8794e", "#000"); });
    const top = (v) => mk(c => { const g = c.createLinearGradient(0, 0, q, q); g.addColorStop(0, "#8a7052"); g.addColorStop(1, "#4c3826"); c.fillStyle = g; c.fillRect(0, 0, q, q); c.strokeStyle = "rgba(20,10,4,0.7)"; c.lineWidth = 3; c.beginPath(); for (const y of [32, 64, 96]) { c.moveTo(0, y); c.bezierCurveTo(q * 0.3, y - 9, q * 0.7, y + 9, q, y); } c.stroke(); c.strokeStyle = "rgba(255,232,196,0.25)"; c.lineWidth = 1.5; c.beginPath(); for (const y of [35, 67, 99]) { c.moveTo(0, y); c.bezierCurveTo(q * 0.3, y - 9, q * 0.7, y + 9, q, y); } c.stroke();
      if (v === 1) { arc(c, q / 2, q / 2, 36, 12, "#a67a34"); arc(c, q / 2, q / 2, 40, 2, "#ffe0a0"); arc(c, q / 2, q / 2, 20, 6, "#2a1a10"); } if (v === 2) { for (const x of [34, 64, 94]) { c.fillStyle = "#d8c6a4"; c.beginPath(); c.moveTo(x - 9, 12); c.quadraticCurveTo(x + 14, 60, x - 2, 116); c.quadraticCurveTo(x + 3, 60, x - 9, 12); c.fill(); } } if (v === 3) { c.fillStyle = "#ffb45a"; c.beginPath(); c.ellipse(q / 2, q / 2, 20, 7, 0.4, 0, 6.3); c.fill(); c.fillStyle = "#fff0c8"; c.beginPath(); c.ellipse(q / 2, q / 2, 9, 3, 0.4, 0, 6.3); c.fill(); } skin(c, 260, 0.26, "#e8d2a8", "#1a0e06"); });
    return { f: [0, 1, 2, 3].map(floor), t: [0, 1, 2, 3].map(top) };
  }
  function tiles() {
    const q = 128; if (_t) return; const mk = (f) => { const cv = ART.canvas(q, q), c = cv.getContext("2d"); f(c); return cv; }; let s = 5; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const grit = (c, n, a) => { for (let i = 0; i < n; i++) { c.globalAlpha = a * r(); c.fillStyle = r() < 0.5 ? "#000" : "#9fb4cc"; c.fillRect(r() * q, r() * q, 1 + r() * 2, 1); } c.globalAlpha = 1; };
    const floor = (v) => mk(c => { c.fillStyle = ["#1b2432", "#1f2938", "#19212e"][v % 3]; c.fillRect(0, 0, q, q); c.strokeStyle = "rgba(0,0,0,0.55)"; c.lineWidth = 3; c.strokeRect(0, 0, q, q); c.strokeStyle = "rgba(140,175,215,0.07)"; c.lineWidth = 1; c.strokeRect(2.5, 2.5, q - 5, q - 5);
      if (v === 1) { c.fillStyle = "rgba(0,0,0,0.35)"; for (let i = 0; i < 7; i++) c.fillRect(20, 22 + i * 13, q - 40, 6); } if (v === 2) { c.strokeStyle = "rgba(255,170,60,0.34)"; c.lineWidth = 3; c.beginPath(); c.moveTo(0, q / 2); c.lineTo(q, q / 2); c.stroke(); } if (v === 3) { c.fillStyle = "rgba(120,190,255,0.10)"; c.beginPath(); c.arc(q / 2, q / 2, 30, 0, 6.3); c.fill(); c.strokeStyle = "rgba(120,190,255,0.22)"; c.lineWidth = 2; c.stroke(); }
      c.fillStyle = "rgba(150,180,215,0.16)"; for (const [x, y] of [[9, 9], [q - 9, 9], [9, q - 9], [q - 9, q - 9]]) { c.beginPath(); c.arc(x, y, 2, 0, 6.3); c.fill(); } grit(c, 160, 0.12); });
    const top = (v) => mk(c => { const g = c.createLinearGradient(0, 0, q, q); g.addColorStop(0, "#3a475a"); g.addColorStop(1, "#222b39"); c.fillStyle = g; c.fillRect(0, 0, q, q); c.strokeStyle = "rgba(0,0,0,0.5)"; c.lineWidth = 2; c.strokeRect(1, 1, q - 2, q - 2);
      if (v === 1) { c.fillStyle = "#1a222e"; c.fillRect(22, 22, q - 44, q - 44); c.strokeStyle = "#4c5d75"; c.strokeRect(22, 22, q - 44, q - 44); c.strokeStyle = "#0e141c"; c.lineWidth = 4; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(30, 34 + i * 15); c.lineTo(q - 30, 34 + i * 15); c.stroke(); } } if (v === 2) { c.strokeStyle = "#566a86"; c.lineWidth = 9; for (const y of [38, 64, 90]) { c.beginPath(); c.moveTo(0, y); c.lineTo(q, y); c.stroke(); } c.strokeStyle = "#1b2431"; c.lineWidth = 2; for (const y of [43, 69, 95]) { c.beginPath(); c.moveTo(0, y); c.lineTo(q, y); c.stroke(); } } if (v === 3) { c.fillStyle = "rgba(255,190,80,0.75)"; c.fillRect(q / 2 - 16, q / 2 - 4, 32, 8); }
      grit(c, 220, 0.16); });
    _t = { f: [0, 1, 2, 3].map(floor), t: [0, 1, 2, 3].map(top) };
  }
  const pickT = (i, j, m) => { const h = ART.h3(i, j, 3); return h < 0.62 ? 0 : h < 0.78 ? 1 : h < 0.92 ? 2 : 3; };
  // under the ships: the floor, or the ground
  function draw(c) { if (!S.on) return; if (S.kind === "mega") { floorDraw(c); wallDraw(c); } else windDraw(c); }
  function view() { const m = ST.S.cam, vw = GAME_W / m.zt / 2, vh = GAME_H / m.zt / 2; return { x: m.x, y: m.y, x0: m.x - vw, x1: m.x + vw, y0: m.y - vh, y1: m.y + vh }; }
  function floorDraw(c) {
    const v = view(), C = S.C, P = W_(), _t = tset(); for (let j = Math.floor(v.y0 / C); j <= Math.floor(v.y1 / C); j++) for (let i = Math.floor(v.x0 / C); i <= Math.floor(v.x1 / C); i++) { const k = at(i, j); if (k === WALL) continue; if (k === GLASS) { c.strokeStyle = P[11]; c.lineWidth = 3; c.strokeRect(i * C + 1, j * C + 1, C - 2, C - 2); c.fillStyle = P[12]; c.fillRect(i * C, j * C, C, C); continue; } c.drawImage(_t.f[pickT(i, j)], i * C, j * C, C + 0.6, C + 0.6); }
    // soft dark where the floor meets a wall
    c.fillStyle = "rgba(0,0,0,0.30)"; for (let j = Math.floor(v.y0 / C); j <= Math.floor(v.y1 / C); j++) for (let i = Math.floor(v.x0 / C); i <= Math.floor(v.x1 / C); i++) { if (at(i, j) === WALL) continue; if (solid(i, j - 1)) { c.fillRect(i * C, j * C, C, 26); c.fillRect(i * C, j * C, C, 12); } if (solid(i - 1, j)) { c.fillRect(i * C, j * C, 26, C); c.fillRect(i * C, j * C, 12, C); } }
  }
  function wallDraw(c) {                                         // each wall stands up: its top is pushed away from the middle of the screen and the sides show
    const v = view(), C = S.C, k = 1 + T.rise, X = (x) => v.x + (x - v.x) * k, Y = (y) => v.y + (y - v.y) * k, P = W_(), _t = tset(), i0 = Math.floor(v.x0 / C), i1 = Math.floor(v.x1 / C), j0 = Math.floor(v.y0 / C), j1 = Math.floor(v.y1 / C), cx = v.x / C, cy = v.y / C;
    const quad = (x1, y1, x2, y2, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(X(x2), Y(y2)); c.lineTo(X(x1), Y(y1)); c.closePath(); c.fill(); };
    const strip = (x1, y1, x2, y2, col) => { const q = 0.55, a = 1 + T.rise * q; c.strokeStyle = col; c.lineWidth = 2.4; c.beginPath(); c.moveTo(v.x + (x1 - v.x) * a, v.y + (y1 - v.y) * a); c.lineTo(v.x + (x2 - v.x) * a, v.y + (y2 - v.y) * a); c.stroke(); };
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (!solid(i, j)) continue; const x = i * C, y = j * C, lit = ART.h3(i, j, 8) < 0.3 ? "rgba(255,170,70,0.8)" : P[4];
      if (i + 1 <= cx && !solid(i + 1, j)) { quad(x + C, y, x + C, y + C, P[0]); strip(x + C, y + 12, x + C, y + C - 12, lit); } if (i >= cx && !solid(i - 1, j)) { quad(x, y, x, y + C, P[1]); strip(x, y + 12, x, y + C - 12, lit); }
      if (j + 1 <= cy && !solid(i, j + 1)) { quad(x, y + C, x + C, y + C, P[2]); strip(x + 12, y + C, x + C - 12, y + C, lit); } if (j >= cy && !solid(i, j - 1)) { quad(x, y, x + C, y, P[3]); strip(x + 12, y, x + C - 12, y, lit); } }
    for (const d of S.doors) { if (d.k < 0.03 || d.x > v.x1 || d.x + d.w < v.x0 || d.y > v.y1 || d.y + d.h < v.y0) continue; const tall = d.h > d.w, L = (tall ? d.h : d.w) / 2 * d.k, hot = d.lock && LV.S.enc[d.lock] === 1; for (const s of [0, 1]) { const x = tall ? d.x + d.w * 0.2 : s ? d.x + d.w - L : d.x, y = tall ? (s ? d.y + d.h - L : d.y) : d.y + d.h * 0.2, w = tall ? d.w * 0.6 : L, h = tall ? L : d.h * 0.6; quad(x, y, x + w, y, P[6]); quad(x, y + h, x + w, y + h, P[7]); quad(x, y, x, y + h, P[8]); quad(x + w, y, x + w, y + h, P[9]); c.fillStyle = P[10]; c.fillRect(X(x), Y(y), w * k, h * k); { const X0 = X(x), Y0 = Y(y), W = w * k, H = h * k; c.save(); c.beginPath(); c.rect(X0, Y0, W, H); c.clip(); c.strokeStyle = hot ? "rgba(255,90,74,0.30)" : "rgba(255,176,74,0.26)"; c.lineWidth = 13; c.beginPath(); for (let q = -H; q < W + H; q += 38) { c.moveTo(X0 + q, Y0 + H); c.lineTo(X0 + q + H, Y0); } c.stroke(); c.restore(); c.strokeStyle = hot ? "#ff5a4a" : "#ffb04a"; c.lineWidth = 3; c.strokeRect(X0 + 5, Y0 + 5, W - 10, H - 10); } } }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (solid(i, j)) c.drawImage(_t.t[pickT(i, j)], X(i * C), Y(j * C), C * k + 0.8, C * k + 0.8);
    c.strokeStyle = P[5]; c.lineWidth = 1.6; c.beginPath(); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (!solid(i, j)) continue; const x = i * C, y = j * C, l = (a, b, e, f) => { c.moveTo(X(a), Y(b)); c.lineTo(X(e), Y(f)); }; if (!solid(i + 1, j)) l(x + C, y, x + C, y + C); if (!solid(i - 1, j)) l(x, y, x, y + C); if (!solid(i, j + 1)) l(x, y + C, x + C, y + C); if (!solid(i, j - 1)) l(x, y, x + C, y); } c.stroke();
  }

  // the ground: a picture that repeats without a seam, with hills lit from the upper left, rivers and lights
  function pn(x, y, P, z) { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const h = (i, j) => ART.h3(((i % P) + P) % P, ((j % P) + P) % P, z), a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1), p = a + (b - a) * u, q = c + (d - c) * u; return p + (q - p) * v; }
  const pf = (x, y, P, z, o) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * pn(x * f, y * f, P * f, z + i * 7); a *= 0.5; f *= 2; } return s / (1 - a * 2); };
  const G = new Map();
  function ground(m) {
    const key = JSON.stringify(m.ground); if (G.has(key)) { S.ground = G.get(key); return; } const lowq = gameSettings.quality === "low", N = lowq ? 256 : 384, M = lowq ? 384 : IS_MOBILE ? 768 : 1152, cv = ART.canvas(M, M), c = cv.getContext("2d"), im = c.createImageData(M, M), D = im.data, g = m.ground, P = 5, H = new Float32Array(N * N), lo = ART.rgb(g.low), mi = ART.rgb(g.mid), hi = ART.rgb(g.high), wa = ART.rgb(g.water), li = ART.rgb(g.light || "#ffc070");
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N * P, y = j / N * P, h = pf(x, y, P, 11, 5), r = Math.abs(pf(x, y, P, 40, 3) - 0.5); let v = h; const mesa = ART.sm(0.52, 0.56, h) * 0.12 + ART.sm(0.62, 0.66, h) * 0.14; v = h * 0.7 + mesa; if (r < 0.052) { const w = Math.min(v, 0.26 + r * 2), k = ART.sm(0.02, 0.052, r); v = w + (v - w) * k; } H[j * N + i] = v; }
    // the heights are worked out small and the colours big, in between: coasts and slopes are smooth, and it costs almost nothing. The towns are lamps, drawn on top
    const at = (i, j) => H[((j % N) + N) % N * N + ((i % N) + N) % N], q = N / M, Hh = new Float32Array(M * M), d = g.dim || 0.62; for (let j = 0; j < M; j++) { const y = j * q, J = Math.floor(y), v = y - J; for (let i = 0; i < M; i++) { const x = i * q, I = Math.floor(x), u = x - I, a = at(I, J), b = at(I + 1, J), e = at(I, J + 1), f = at(I + 1, J + 1); Hh[j * M + i] = (a + (b - a) * u) * (1 - v) + (e + (f - e) * u) * v; } }
    const w1 = Math.max(1, Math.round(1 / q)); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const o = (j * M + i) * 4, h = Hh[j * M + i], e = Hh[j * M + (i + w1) % M], s = Hh[((j + w1) % M) * M + i], l = Math.max(0.35, Math.min(1.5, 1 + (e - h) * 11 + (s - h) * 12)); const col = h < 0.33 ? ART.mix(wa, lo, ART.sm(0.29, 0.33, h)) : ART.mix(ART.mix(lo, mi, ART.sm(0.33, 0.46, h)), hi, ART.sm(0.5, 0.68, h)); const w = h < 0.3 ? 1 : l, z = 0.93 + 0.14 * ART.h3(i, j, 2), foam = Math.max(0, 1 - Math.abs(h - 0.318) / 0.007) * 0.13; D[o] = (col[0] * w * z + 255 * foam) * d; D[o + 1] = (col[1] * w * z + 255 * foam) * d; D[o + 2] = (col[2] * w * z + 255 * foam) * d; D[o + 3] = 255; }
    c.putImageData(im, 0, 0); if (g.city) { c.globalCompositeOperation = "lighter"; const n = 256; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const h = at(i * N / n | 0, j * N / n | 0); if (!(h > 0.34 && h < 0.45) || pn(i / n * P * 2, j / n * P * 2, P * 2, 90) <= 0.62 || ART.h3(i, j, 77) <= 0.86) continue; const x = (i + 0.2 + 0.6 * ART.h3(i, j, 5)) * M / n, y = (j + 0.2 + 0.6 * ART.h3(i, j, 6)) * M / n, k = 0.55 + 0.45 * ART.h3(i, j, 9); c.fillStyle = `rgba(${li[0]},${li[1]},${li[2]},${0.10 * k})`; c.beginPath(); c.arc(x, y, M / 170, 0, 6.2832); c.fill(); c.fillStyle = `rgba(${li[0]},${li[1]},${li[2]},${0.8 * k})`; c.beginPath(); c.arc(x, y, M / 900, 0, 6.2832); c.fill(); } c.globalCompositeOperation = "source-over"; }
    if (G.size > 2) G.clear(); G.set(key, cv); S.ground = cv;
  }
  let _cl = null;
  function cloudArt() { if (_cl) return _cl; _cl = [0, 1, 2].map(k => { const N = 160, cv = ART.canvas(N, N), c = cv.getContext("2d"), im = c.createImageData(N, N), D = im.data; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N * 2 - 1, y = j / N * 2 - 1, d = Math.hypot(x, y * 1.35), n = ART.fbm(i / 34 + k * 30, j / 34, k * 9, 4), a = Math.max(0, Math.min(1, (n - 0.3 - d * 0.42) * 3.4)), o = (j * N + i) * 4, w = 205 + 50 * n - 40 * Math.max(0, y); D[o] = w; D[o + 1] = w + 4; D[o + 2] = w + 14; D[o + 3] = 255 * a * (1 - ART.sm(0.75, 1, d)); } c.putImageData(im, 0, 0); return cv; }); return _cl; }
  function backdrop(c) {                                         // instead of the stars. Screen units
    if (!S.on || S.kind !== "atmo" || !S.ground) return false; const m = ST.S.cam, z = m.zt * T.ground, Q = 1500 * z, ox = ((-m.x * z + GAME_W / 2) % Q + Q) % Q - Q, oy = ((-m.y * z + GAME_H / 2) % Q + Q) % Q - Q; c.globalAlpha = 1; c.imageSmoothingEnabled = true;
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
  function windDraw(c) { const v = view(); c.save(); c.lineCap = "round"; for (const w of S.wind) { if (w.x > v.x1 || w.x + w.w < v.x0 || w.y > v.y1 || w.y + w.h < v.y0) continue; const sp = Math.hypot(w.dx, w.dy) || 1, ux = w.dx / sp, uy = w.dy / sp; c.globalAlpha = 1; const g = c.createLinearGradient(0, w.y, 0, w.y + w.h); g.addColorStop(0, "rgba(207,239,255,0)"); g.addColorStop(0.5, "rgba(207,239,255,0.13)"); g.addColorStop(1, "rgba(207,239,255,0)"); c.fillStyle = g; c.fillRect(w.x, w.y, w.w, w.h); c.strokeStyle = "#e6f8ff"; const n = Math.min(60, w.w * w.h / 26000); for (let i = 0; i < n; i++) { const a = ART.h3(i, w.x | 0, 1), b = ART.h3(i, w.x | 0, 2), s = 9 + 10 * ART.h3(i, 5, 3), x = w.x + ((a * w.w + ux * frameCount * s) % w.w + w.w) % w.w, y = w.y + ((b * w.h + uy * frameCount * s) % w.h + w.h) % w.h; if (x < v.x0 - 90 || x > v.x1 + 90 || y < v.y0 - 90 || y > v.y1 + 90) continue; c.globalAlpha = 0.16 + 0.24 * a; c.lineWidth = 1 + b * 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x - ux * s * 6, y - uy * s * 6); c.stroke(); } } c.restore(); }
  // a rock tower. Its foot is fixed to the ground (which is further away, so it moves slower) and its flat top is where you fly: the top is what you hit
  const _tw = new WeakMap();
  function edgeR(k, a) {                                         // how far the outline is from the middle in this direction
    const n = k.pts.length, w = 6.2832 / n; a = ((a % 6.2832) + 6.2832) % 6.2832; const i = Math.floor(a / w) % n, r1 = k.pts[i], r2 = k.pts[(i + 1) % n], f = a - i * w; return r1 * r2 * Math.sin(w) / Math.max(1e-6, r1 * Math.sin(f) + r2 * Math.sin(w - f));
  }
  // grass and bare rock, lit from the upper left like everything else. Painted once, a few rows a frame, the closest tower first (it used to stop the game for a moment when a new one came into view)
  let _jobs = []; function tops(list, x, y) { _jobs = list.slice().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)); let n = 0; while (_jobs.length && n++ < 3) while (!paint(_jobs[0], 1e9)); }
  function paintSome(ms) { const end = performance.now() + ms; while (_jobs.length && performance.now() < end) if (!paint(_jobs[0], end)) return; }
  function plateau(k) { const j = _tw.get(k); if (j && j.done) return j.cv; const i = _jobs.indexOf(k); if (i > 0) { _jobs.splice(i, 1); _jobs.unshift(k); } else if (i < 0) _jobs.unshift(k); return null; }
  function paint(k, end) {                                       // true = this one is ready
    let J = _tw.get(k); if (J && J.done) { if (_jobs[0] === k) _jobs.shift(); return true; } if (!J) { const M = Math.max(...k.pts), q = Math.min(1.5, 170 / M), N = Math.ceil(M * 2 * q) + 4, cv = ART.canvas(N, N), c = cv.getContext("2d"); J = { cv, c, im: c.createImageData(N, N), q, N, j: 0 }; _tw.set(k, J); }
    const g = def().map.ground, lo = ART.rgb(g.low), mi = ART.rgb(g.mid), hi = ART.rgb(g.high), q = J.q, N = J.N, C = N / 2, D = J.im.data, sd = (k.x * 0.013 + k.y * 0.007) % 60, H = (x, y) => ART.fbm(x * 0.028 + sd, y * 0.028, sd, 4);
    for (; J.j < N; J.j++) { const j = J.j; if ((j & 3) === 0 && performance.now() > end) return false; for (let i = 0; i < N; i++) {
      const x = (i + 0.5 - C) / q, y = (j + 0.5 - C) / q, d = Math.hypot(x, y), a = Math.atan2(y, x) - k.rot, e = edgeR(k, a) - d; if (e < 0) continue;
      const h = H(x, y), l = 1 + (H(x + 4, y + 4) - h) * 3.2, rim = 1 - Math.min(1, e / 7), side = (x * ART.L[0] + y * ART.L[1]) / (d || 1), green = ART.sm(0.44, 0.56, ART.fbm(x * 0.05 + sd + 9, y * 0.05, 3, 3)) * ART.sm(5, 16, e), tree = green > 0.6 && ART.h3(Math.floor(x / 4), Math.floor(y / 4), 5) < 0.3 ? 0.74 : 1;
      let col = ART.mix(ART.mix(mi, hi, h * 0.75), lo, green * 0.8); const v = 0.86 * l * tree * (1 + rim * side * 0.75) * (0.92 + 0.16 * ART.h3(i, j, 2)), o = (j * N + i) * 4; D[o] = Math.min(255, col[0] * v); D[o + 1] = Math.min(255, col[1] * v); D[o + 2] = Math.min(255, col[2] * v); D[o + 3] = 255 * Math.min(1, e * q);
    } }
    J.c.putImageData(J.im, 0, 0); J.im = null; J.cv._q = N / q; J.done = true; if (_jobs[0] === k) _jobs.shift(); return true;
  }
  function spire(c, k) {
    const m = ST.S.cam, g = T.ground, n = k.pts.length, bx = m.x + (k.x - m.x) * g, by = m.y + (k.y - m.y) * g, A = ART.rgb(def().map.ground.mid), B = ART.rgb(def().map.ground.low);
    const at = (i, t) => { const a = i / n * 6.2832 + k.rot, w = (1 - t) * (1.42 - 0.3 * t) * g + t, r = k.pts[i] * w; return [bx + (k.x - bx) * t + Math.cos(a) * r, by + (k.y - by) * t + Math.sin(a) * r]; };      // t = 0 the foot, 1 the top
    c.save(); c.lineCap = "round"; c.globalAlpha = 0.3; c.strokeStyle = "#02040a"; c.lineWidth = k.r * 2 * g; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + 95 * g, by + 125 * g); c.stroke(); c.globalAlpha = 1; c.lineJoin = "round";
    const Z = [0, 0.16, 0.36, 0.52, 0.74, 0.9, 1];
    for (let z = 0; z < Z.length - 1; z++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, p = at(i, Z[z]), q = at(j, Z[z]), r = at(j, Z[z + 1]), s = at(i, Z[z + 1]), nx = q[1] - p[1], ny = p[0] - q[0]; if (nx * (m.x - k.x) + ny * (m.y - k.y) <= 0 && z > 0) continue;
      const L = Math.hypot(nx, ny) || 1, lit = 0.5 + 0.42 * Math.max(0, (nx * ART.L[0] + ny * ART.L[1]) / L), v = lit * (z % 2 ? 0.8 : 1) * (0.62 + 0.38 * Z[z + 1]), f = ART.mix(B, A, 0.35 + 0.65 * Z[z + 1]).map(u => u * v | 0), col = "rgb(" + f.join() + ")"; c.fillStyle = c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineTo(r[0], r[1]); c.lineTo(s[0], s[1]); c.closePath(); c.fill(); c.stroke();
    }
    const cv = plateau(k); if (cv) { const s = cv._q; c.drawImage(cv, k.x - s / 2, k.y - s / 2, s, s); } else { c.fillStyle = "rgb(" + ART.mix(B, A, 0.7).map(u => u * 0.8 | 0).join() + ")"; c.beginPath(); for (let i = 0; i < n; i++) { const p = at(i, 1); c[i ? "lineTo" : "moveTo"](p[0], p[1]); } c.closePath(); c.fill(); } c.restore();
  }
  // a simple way out for the test bot: straight if it can, else the next door or corridor (LV gives the waypoints)
  function path(x, y, gx, gy) { const L = def(); if (!L || !L.way || !S.grid || clear(x, y, gx, gy)) return null; let best = null, bi = -1; const W = L.way; for (let i = 0; i < W.length; i++) if (clear(gx, gy, W[i][0], W[i][1])) { bi = i; break; } if (bi < 0) bi = W.length - 1; for (let i = bi; i >= 0; i--) if (clear(x, y, W[i][0], W[i][1])) { best = W[i]; break; } return best ? { x: best[0], y: best[1] } : null; }
  const lift = () => S.lift;
  return { T, S, load, step, ray, push, clear, wallAt, anchorAt, draw, backdrop, clouds, spire, tops, paintSome, cloudArt, path, lift, on: () => S.on, kind: () => S.kind };
})();
