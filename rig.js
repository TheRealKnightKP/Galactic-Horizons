// rig.js - the Retribution comes apart and goes back together (V1.13.7). Module RIG. Story Mode only.
//
// It is the one hero built out of parts. Four pairs, and each does something for you while it is on:
//   JAW       the armored prow: takes the edge off hits from the front, and is what makes the ram hurt
//   THRUSTER  one dash charge each
//   WING      a gun that picks its own targets
//   ENGINE    top speed and acceleration
// Hull damage lands on the closest part, which soaks some of it. When a part has had enough it is torn off and floats next to you:
//   hook it          it reels itself in, snaps back on and patches the hull
//   fly into it      same, with a smaller patch
//   leave it         it burns out, and the hangar slowly builds another one
// The picture is five layers of one sheet (assets/Retribution_Parts.png), put together again every time a part comes or goes.
const RIG = (function () {
  "use strict";
  const T = {
    f: 0.055, soak: 0.35,                          // a part takes this share of max hull to tear off, and soaks this share of what lands on it
    front: 0.1, dash: 1, speed: 0.07,            // what one jaw, thruster, engine is worth
    ram: [0.55, 0.8, 1],                         // the ram with 0, 1, 2 jaws
    gun: { cd: 36, k: 0.12, range: 640, v: 17 },
    life: 1500, reel: 15, reach: 0.62, hookHeal: 0.10, touchHeal: 0.04, touchAge: 45, regrow: 1800, regrowHp: 0.6,
  };
  // where each part sits on the sheet, and its box and middle on the 640x480 picture. The B twin is the same thing upside down
  const KIND = {
    wing: { n: "WING", s: [1, 0], b: [196, 0, 420, 176], c: [430, 92] }, eng: { n: "ENGINE", s: [2, 0], b: [418, 106, 214, 104], c: [522, 160] },
    thr: { n: "THRUSTER", s: [0, 1], b: [194, 70, 138, 96], c: [262, 116] }, jaw: { n: "JAW", s: [1, 1], b: [20, 130, 264, 80], c: [150, 172] },
  };
  const IDS = ["wing", "wingB", "eng", "engB", "thr", "thrB", "jaw", "jawB"], kind = (id) => id.replace("B", ""), W = 640, H = 480;
  const S = { p: {}, v: 0, torn: 0, back: 0, built: 0, shots: 0, base: null, cd: 0 };
  let sheet = null; const pics = new Map(), cuts = {};
  const on = () => window.gameMode === "story" && currentShipName === "Retribution" && !!player && !WING.S.boarded;
  const mid = (id) => { const c = KIND[kind(id)].c; return [c[0] / W, (id.endsWith("B") ? H - c[1] : c[1]) / H]; };
  const at = (id) => { const [u, v] = mid(id); return KIT.pt(player, u, v); };
  const has = (id) => !on() || !!S.p[id] && !S.p[id].gone;
  const count = (k) => (has(k) ? 1 : 0) + (has(k + "B") ? 1 : 0);
  const lost = () => IDS.filter(id => S.p[id] && S.p[id].gone);

  // ── The picture ────────────────────────────────────────────
  const art = () => { sheet = sheet || getImage("Retribution_Parts.png"); return sheet.complete && sheet.naturalWidth ? sheet : null; };
  function layer(c, im, sx, sy, flip) { c.save(); if (flip) { c.translate(0, H); c.scale(1, -1); } c.drawImage(im, sx * W, sy * H, W, H, 0, 0, W, H); c.restore(); }
  function picture() {                           // the ship as it is right now. Looks like an image to look.js
    const im = art(); if (!im) return player.img; let k = 0; IDS.forEach((id, i) => { if (S.p[id] && S.p[id].gone) k |= 1 << i; }); let cv = pics.get(k); if (cv) return cv;
    cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d"); layer(c, im, 0, 0);
    IDS.forEach((id, i) => { if (!(k & 1 << i)) layer(c, im, KIND[kind(id)].s[0], KIND[kind(id)].s[1], id.endsWith("B")); }); layer(c, im, 2, 1);
    cv.complete = true; cv.naturalWidth = W; cv.naturalHeight = H; cv.src = "rig:" + k; if (pics.size > 24) pics.clear(); pics.set(k, cv); return cv;
  }
  function cut(id) {                             // one part alone, for when it floats
    const m = MDL.piece(id); if (m) return m; if (cuts[id]) return cuts[id]; const im = art(); if (!im) return null; const K = KIND[kind(id)], [x, y, w, h] = K.b, cv = document.createElement("canvas"); cv.width = w >> 1; cv.height = h >> 1; const c = cv.getContext("2d"); c.imageSmoothingQuality = "high";
    if (id.endsWith("B")) { c.translate(0, h >> 1); c.scale(1, -1); } c.drawImage(im, K.s[0] * W + x, K.s[1] * H + y, w, h, 0, 0, w >> 1, h >> 1); return (cuts[id] = { cv, w, h });
  }

  // ── Coming apart ───────────────────────────────────────────
  function reset() { for (const id of IDS) { const o = S.p[id]; if (o && o.q) drop(o.q); S.p[id] = { hp: 1, gone: false, t: 0, q: null }; } for (const k of ["torn", "back", "built", "shots", "cd"]) S[k] = 0; if (player) S.base = { sp: player.maxSpeed, ac: player.accel }; fit(); }
  const drop = (q) => { if (!q.dead) { q.dead = true; if (debris.includes(q)) _debrisArea -= q.w * q.h; } };
  function fit() {                               // engines and thrusters change how it flies
    if (!on() || !S.base) return; const e = 1 - T.speed * (2 - count("eng")); player.maxSpeed = player.speed = S.base.sp * e; player.accel = S.base.ac * e;
    ST.S.maxCharges = ST.T.dash.charges.Retribution - T.dash * (2 - count("thr")); if (ST.S.charges > ST.S.maxCharges) ST.S.charges = ST.S.maxCharges;
  }
  // the player lost hull (story.js onHit): the closest part takes some of it back
  function hurt(b, L) {
    if (!on() || !(L > 0) || !b) return; const px = player.x + player.w / 2, py = player.y + player.h / 2; let x = (b.x || 0) + (b.w || 0) / 2, y = (b.y || 0) + (b.h || 0) / 2; const live = IDS.filter(id => has(id)); if (!live.length) return;
    let id = null, d = Math.hypot(x - px, y - py); if (d < 6 && (b.vx || b.vy)) { x = px - b.vx * 9; y = py - b.vy * 9; d = 20; }
    if (d < 6) id = live[Math.random() * live.length | 0]; else { let bd = 1e9; for (const q of live) { const p = at(q), z = Math.hypot(p.x - x, p.y - y); if (z < bd) { bd = z; id = q; } } }
    const o = S.p[id], cap = T.f * player.maxHp, front = d >= 6 && Math.abs(angleDelta(player.rotation || 0, Math.atan2(y - py, x - px))) < 1.1 ? T.front * count("jaw") : 0;
    player.hp = Math.min(player.maxHp, player.hp + L * front); L *= 1 - front; player.hp = Math.min(player.maxHp, player.hp + Math.min(L * T.soak, o.hp * cap)); o.hp -= L * T.soak / cap; o.fl = 8; if (o.hp <= 0) tear(id);
  }
  function tear(id) {
    const o = S.p[id]; if (!o || o.gone) return null; const w = at(id), px = player.x + player.w / 2, py = player.y + player.h / 2, a = Math.atan2(w.y - py, w.x - px), pic = cut(id), n = KIND[kind(id)].n; o.gone = true; o.hp = 0; o.t = 0; S.torn++; fit();
    const s = player.w / W * 1.2, bx = KIND[kind(id)].b, dw = Math.max(16, bx[2] * s), dh = Math.max(16, bx[3] * s);
    o.q = { _rig: id, x: w.x - dw / 2, y: w.y - dh / 2, w: dw, h: dh, hp: 1e9, maxHp: 1e9, life: T.life, age: 0, dead: false, ghost: true, color: "#ffc65a", rot: (player.rotation || 0) + Math.PI, vx: (player.vx || 0) * 0.4 + Math.cos(a) * 5, vy: (player.vy || 0) * 0.4 + Math.sin(a) * 5, vr: (Math.random() - 0.5) * 0.12, art: pic ? { cv: pic.cv, w: pic.w * s, h: pic.h * s, img: true } : null };
    debris.push(o.q); _debrisArea += dw * dh; FX.burst(w.x, w.y, 14, 4.5, 24, 2.4, "#ffc65a"); FX.ring("ring", w.x, w.y, 4, 44, 14, "#ffc65a", 0.95, 3); FX.label(w.x, w.y - 16, n + " TORN OFF", "#ffc65a", 13, 60); addShake(4); ST.buzz(50, "partLost"); SND.play("part"); return o.q;
  }
  function attach(id, how) {
    const o = S.p[id]; if (!o || !o.gone) return false; if (o.q) { if (GN.S.hook && GN.S.hook.ref === o.q) { GN.S.hook = null; player._hookBoost = 0; } drop(o.q); o.q = null; } o.gone = false; o.hp = how === "built" ? T.regrowHp : 1; o.t = 0; o.fl = 10; fit();
    const w = at(id), n = KIND[kind(id)].n; FX.ring("ring", w.x, w.y, 40, 6, 14, "#7dff8a", 1, 3); FX.burst(w.x, w.y, 10, 3, 18, 2, "#ffe6a8"); FX.label(w.x, w.y - 18, n + (how === "built" ? " REBUILT" : " BACK ON"), "#7dff8a", 13, 60);
    if (how === "built") { S.built++; SND.play("check", { volume: 0.5 }); return true; }
    S.back++; ST.buzz(35, "partBack"); SND.play("grab", { pitch: 1.4 }); GN.healHull(how === "hook" ? T.hookHeal : T.touchHeal, "part"); if (how === "hook") STY.feed("rig", 70); return true;
  }
  const restore = () => { for (const id of IDS) { const o = S.p[id]; if (!o) continue; if (o.q) { drop(o.q); o.q = null; } o.gone = false; o.hp = 1; o.t = 0; } fit(); };      // after a death it is whole again

  function tick() {
    if (!on() || player.dead || ST.S.deadT > 0) return; const px = player.x + player.w / 2, py = player.y + player.h / 2, h = GN.S.hook;
    for (const id of IDS) {
      const o = S.p[id]; if (o.fl > 0) o.fl--; if (!o.gone) { if (o.hp < 0.4 && frameCount % 9 === 0) { const w = at(id); FX.burst(w.x, w.y, 1, 1.4, 14, 1.8, "#ff9a3c"); } continue; }
      const q = o.q; if (!q) { if (++o.t >= T.regrow) attach(id, "built"); continue; }
      q.age++; q.ghost = true; if (!q.dead && q.life > 1 && !debris.includes(q)) { debris.push(q); _debrisArea += q.w * q.h; }                    // the wreck limit is for other ships' pieces
      if (q.dead) { o.q = null; o.t = 0; continue; }
      const dx = px - q.x - q.w / 2, dy = py - q.y - q.h / 2, d = Math.hypot(dx, dy) || 1, held = h && h.st === "on" && h.ref === q;
      if (held) { const v = Math.min(d, T.reel + Math.hypot(player.vx, player.vy)); q.x += dx / d * v; q.y += dy / d * v; q.vx = q.vy = 0; q.life = Math.max(q.life, 60); h.L = Math.max(10, d - v); if (d - v < player.w * T.reach) attach(id, "hook"); }
      else if (q.age > T.touchAge && d < player.w * 0.5 + 16) attach(id, "touch");
    }
    guns();
  }
  function guns() {                              // each wing shoots by itself at what you are on, or at the closest ship
    if (S.cd > 0) { S.cd--; return; } if (GN.S.mend) return; const g = T.gun, L = ["wing", "wingB"].filter(has); if (!L.length) return; const R = g.range * HX.range(); let t = null, bd = R; const px = player.x + player.w / 2, py = player.y + player.h / 2;
    for (const e of enemies) { if (e.dead || e.isAlly) continue; const d = Math.hypot(e.x + e.w / 2 - px, e.y + e.h / 2 - py) - Math.min(e.w, e.h) * 0.45 - (AIM.S.tgt === e ? 200 : 0); if (d < bd && TER.clear(px, py, e.x + e.w / 2, e.y + e.h / 2)) { bd = d; t = e; } } if (!t) return;
    S.cd = g.cd; const w = GN.K.ws(); for (const id of L) { const p = at(id), d = Math.hypot(t.x + t.w / 2 - p.x, t.y + t.h / 2 - p.y), k = d / g.v, a = Math.atan2(t.y + t.h / 2 + (t.vy || 0) * k - p.y, t.x + t.w / 2 + (t.vx || 0) * k - p.x); S.shots++; FX.burst(p.x, p.y, 2, 2, 7, 1.6, "#ffc65a");
      playerBullets.push({ x: p.x - 2.5, y: p.y - 2.5, w: 5, h: 5, vx: Math.cos(a) * g.v, vy: Math.sin(a) * g.v, damage: w.damage * g.k, category: "laser", weaponSize: 3, penetration: w.penetration * 0.5, color: "#ffc65a", maxRange: R + 120, distTraveled: 0, _ally: true, _rig: true }); }
  }
  // a ring round every piece you can still get, brighter when the hook would reach it
  function draw(c) {
    if (!on()) return; const px = player.x + player.w / 2, py = player.y + player.h / 2; c.save();
    for (const id of IDS) { const q = S.p[id] && S.p[id].q; if (!q || q.dead) continue; const x = q.x + q.w / 2, y = q.y + q.h / 2, near = Math.hypot(x - px, y - py) < GN.T.hook.range * HX.range(), r = Math.max(q.w, q.h) * 0.62 + 5 + Math.sin(frameCount * 0.12) * 2, left = Math.min(1, q.life / T.life);
      c.globalAlpha = near ? 0.9 : 0.4; c.strokeStyle = "#ffc65a"; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + 6.2832 * left); c.stroke(); c.globalAlpha *= 0.9; c.fillStyle = "#ffe6a8"; c.font = "bold 8px monospace"; c.textAlign = "center"; c.fillText(KIND[kind(id)].n, x, y - r - 4); }
    c.restore();
  }
  // the little ship under the bars: what is on, what is loose, what is gone (hud.js)
  function hud(c, x, y, w) {
    if (!on()) return false; const h = w * 0.75, s = LOOK.sprite(picture(), w, h, ""), k = w / W; c.save(); c.globalAlpha = 0.95; c.translate(x + w / 2, y + h / 2); c.scale(-1, 1); c.drawImage(s.cv, -s.dw / 2, -s.dh / 2, s.dw, s.dh); c.restore();
    for (const id of IDS) { const o = S.p[id], [u, v] = mid(id), X = x + w - u * W * k, Y = y + v * H * k; c.globalAlpha = 1; if (o.gone) { c.strokeStyle = o.q ? ((frameCount >> 3) & 1 ? "#ffc65a" : "#fff") : "#5a6472"; c.lineWidth = 1.4; c.beginPath(); c.arc(X, Y, 3.6, 0, 6.2832); c.stroke(); if (!o.q) { c.strokeStyle = "#7dff8a"; c.beginPath(); c.arc(X, Y, 3.6, -1.571, -1.571 + 6.2832 * o.t / T.regrow); c.stroke(); } }
      else if (o.hp < 0.99) { c.fillStyle = o.fl > 0 ? "#fff" : o.hp > 0.6 ? "#ffe14a" : o.hp > 0.3 ? "#ff9a2e" : "#ff2a3a"; c.beginPath(); c.arc(X, Y, 2.6, 0, 6.2832); c.fill(); } }
    c.globalAlpha = 1; return true;
  }
  const ram = () => on() ? T.ram[count("jaw")] : 1;
  return { T, S, IDS, KIND, on, has, count, lost, at, picture, cut, reset, restore, hurt, tear, attach, tick, draw, hud, ram, fit };
})();
