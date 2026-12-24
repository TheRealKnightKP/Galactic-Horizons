// foes.js - what every enemy ship does in Story Mode (R9, V1.13.3). Module FOE.
//
// Each type has one job and a few attacks you can learn. The rules they all follow:
//   - everything is announced: a wind-up, then the shot. Nothing is fired from off the screen, and only a few ships attack at the same time
//   - attacks live on parts (kit.js). Shoot the part off and the attack is gone
//   - orange shells, missiles and ramming drones can be parried
// A brain is { move(e, b, D), atks: { name: {...} } }. b = the ship's memory, D = where the target is. An attack counts frames in b.t:
//   wind   frames of warning. need(e) = it still has the part for it. go(e, b, D) runs every frame from the first; it ends at len
// Damage is a share of your whole pool (hull, shield and armor), so a hit means the same on every hero.
const FOE = (function () {
  "use strict";
  const T = {
    dmg: { bolt: 0.032, shell: 0.07, missile: 0.09, ram: 0.095, lance: 0.18, ring: 0.11, mortar: 0.10, claw: 0.15, sweep: 0.04 },
    sp: { bolt: 7.6, shell: 6.4, missile: 5.2 },
    tokens: { small: 4, mid: 2 }, view: 0.94,
    hp: { Ghost: [1500, 900], Spectre: [26000, 16000], Bulwark: [2600, 2200], Healer: [1700, 1300], Prometheus: [15000, 5000], Dreadnaught: [42000, 16000] },
  };
  const ASC = { Ghost: 1, Spectre: 1 }, tone = (e) => (ASC[e.type] ? "#00ffc0" : "#ff5a3a");      // the Ascendants fight in their own colour
  const S = { inv: 0, ate: 0, rings: [], marks: [], beams: [], links: [], shots: 0, atk: {}, swats: 0, drones: 0, phase: 0 };
  const ex = (e) => e.x + e.w / 2, ey = (e) => e.y + e.h / 2, px = () => player.x + player.w / 2, py = () => player.y + player.h / 2;
  const wrap = (a) => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };
  const pool = () => ((player.maxHp || 0) + (player.maxShields || 0) + (player.maxArmor || 0)) * ((LV.on() && LV.cur() && LV.cur().bite) || LAB.on() && LAB.NOW.bite || 1);      // bite: a level can make every hit cost more
  const heat = () => { const c = LV.on() && LV.cur(); return (c && c.heat) || LAB.on() && LAB.NOW.heat || 1; };       // a level can turn everything up or down
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const safe = () => player.dead || player.dodgeIFrames > 0;
  function seen(e) { const c = ST.S.cam, m = Math.min(e.w, e.h) * 0.3; return Math.abs(ex(e) - c.x) < GAME_W / c.zt / 2 * T.view + m && Math.abs(ey(e) - c.y) < GAME_H / c.zt / 2 * T.view + m; }
  const cls = (e) => (e.w < 110 ? "small" : e.w < 200 ? "mid" : "big");
  function busy(k) { let n = 0; for (const e of enemies) if (!e.dead && e._fb && e._fb.a && cls(e) === k && !(e._foe && !e._foe.dead)) n++; return n; }      // the ones busy with an ally do not hold back the ones that want you
  function may(e) { if (e._hunt) return !EV.on(); const k = cls(e); return seen(e) && !(e.stunTimer > 0) && TER.clear(ex(e), ey(e), px(), py()) && (k === "big" || busy(k) < T.tokens[k] + (heat() > 1.2 ? 1 : 0)); }

  // ── Shots ──────────────────────────────────────────────────
  function lead(x, y, sp, D, k) { const d = Math.hypot(D.x - x, D.y - y), t = Math.min(50, d / sp) * (k === undefined ? 0.8 : k); return Math.atan2(D.y + D.vy * t - y, D.x + D.vx * t - x); }
  function shot(e, x, y, a, kind, o) {
    e._shotF = frameCount;
    o = o || {}; const sp = (o.sp || T.sp[kind]) * (0.9 + 0.1 * heat()), sh = kind === "shell", w = o.w || (sh ? 11 : 6);
    enemyBullets.push(Object.assign({ x: x - w / 2, y: y - w / 2, w, h: w, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, damage: (o.dmg || T.dmg[kind]) * pool() * (e._dmgK || 1), category: sh ? "ballistic" : "laser", weaponSize: sh ? 6 : 3, penetration: sh ? 14 : 6, color: sh ? "#ffa03a" : "#ff4a5a", maxRange: o.range || 1100, distTraveled: 0, _foe: e.type }, o.ex || {}));
    if (ASC[e.type]) enemyBullets[enemyBullets.length - 1]._fc = sh ? "#7a5cff" : "#00ffc0";
    e._hasFired = true; S.shots++; return enemyBullets[enemyBullets.length - 1];
  }
  function missile(e, x, y, a, o) { const b = shot(e, x, y, a, "missile", Object.assign({ w: 13, range: 1500 }, o)); Object.assign(b, { missile: true, category: "missile", aoeRadius: 46, weaponSize: 4, _hm: (o && o.turn) || 0.036, _mhp: 1, _sp: T.sp.missile, color: "#ff7a4a" }); SND.play("foeMissile", { x }); return b; }
  const flash = (x, y, z, col) => { FX.burst(x, y, 4, 2.4, 9, 1.8, col || "#ffb05a"); };
  const pew = (e, k) => SND.play(k || "foe", { x: ex(e) });
  function hurtPlayer(share, cat, pen) { if (safe()) return false; applyDamage(player, { damage: share * pool(), category: cat || "ballistic", weaponSize: 5, penetration: pen || 10, x: px(), y: py(), vx: 0, vy: 0, w: 0, h: 0, color: "#ff6a4a" }); return true; }
  function shove(x, y, f) { const a = Math.atan2(py() - y, px() - x); player.vx += Math.cos(a) * f; player.vy += Math.sin(a) * f; }
  // how far a straight line gets before a rock or a wall stops it
  const reach = (x, y, a, R) => Math.max(10, LV.block(x, y, a, R));
  function lineHit(x, y, a, R, w, share, o) { const c = Math.cos(a), s = Math.sin(a); const on = (t) => { const dx = ex(t) - x, dy = ey(t) - y, p = dx * c + dy * s; return p > 0 && p < R + 6 && Math.abs(-dx * s + dy * c) < w + Math.min(t.w, t.h) * 0.36; }; let r = false; if (on(player)) r = hurtPlayer(share, "ballistic", 20); for (const q of allies) if (!q.dead && !q.wait && on(q)) applyDamage(q, { damage: q.maxHp * 0.2, category: "ballistic", weaponSize: 5, penetration: 20, x: ex(q), y: ey(q) }); return r; }

  // ── Moving ─────────────────────────────────────────────────
  function toward(e, x, y, k) { const dx = x - ex(e), dy = y - ey(e), d = Math.hypot(dx, dy) || 1, a = e._acc * (k || 1) * Math.min(1, d / 60); e.vx += dx / d * a; e.vy += dy / d * a; return d; }
  function face(e, a, k) { const d = wrap(a - (e.rotation || 0)), m = (e.turnSpeed || 0.05) * (k === undefined ? 1 : k); e.rotation = wrap((e.rotation || 0) + clamp(d, -m, m)); return Math.abs(d); }
  function keep(e, b, D, R, sp) {                                // hold a distance and drift round the target
    const dx = D.x - ex(e), dy = D.y - ey(e), d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d; if (--b.sw <= 0) { b.side = -b.side; b.sw = rnd(150, 320); }
    const out = clamp((d - R) / 90, -1, 1); e.vx += nx * e._acc * out * 1.3 - ny * b.side * e._acc * (sp || 0.7); e.vy += ny * e._acc * out * 1.3 + nx * b.side * e._acc * (sp || 0.7);
    if (d > R + 320) { e._fast = 1.5; } return d;
  }
  function apart(e) {
    for (const o of enemies) { if (o === e || o.dead) continue; const dx = ex(e) - ex(o), dy = ey(e) - ey(o), m = (e.w + o.w) * 0.42 + 14, d2 = dx * dx + dy * dy; if (d2 > m * m || o.w < e.w * 0.6) continue; const d = Math.sqrt(d2) || 1, f = e._acc * 1.5 * (1 - d / m); e.vx += dx / d * f * 2; e.vy += dy / d * f * 2; }
    for (const k of LV.rocks()) { const dx = ex(e) - k.x, dy = ey(e) - k.y, m = k.r + Math.min(e.w, e.h) * 0.45 + 22; if (Math.abs(dx) > m || Math.abs(dy) > m) continue; const d = Math.hypot(dx, dy) || 1; if (d < m) { const f = e._acc * 4 * (1 - d / m); e.vx += dx / d * f; e.vy += dy / d * f; } }
  }
  const mz = (e, u, v) => KIT.pt(e, u, v);
  const partAt = (e, id) => KIT.at(e, id);

  // ── The ships ──────────────────────────────────────────────
  const B = {
    // a gun on a tower. It cannot move, so it is always where you left it. Rip it off with the hook if you like
    Turret: { cd: [60, 120], move(e, b, D) { if (!(e.stunTimer > 0)) e.vx = e.vy = 0; face(e, D.a, 0.9); },
      atks: { burst: { wind: 30, len: 58, need: (e) => KIT.count(e, "gun") > 0, go(e, b, D) { e.vx = e.vy = 0; face(e, lead(ex(e), ey(e), T.sp.bolt, D), b.t < 30 ? 1 : 0.25); if (b.t >= 30 && (b.t - 30) % 6 === 0 && b.t <= 54) { const g = KIT.live(e, "gun"), q = g[((b.t - 30) / 6) % g.length], w = mz(e, 0.02, q.cy); shot(e, w.x, w.y, e.rotation, "bolt"); flash(w.x, w.y); pew(e); } } },
        flak: { wind: 30, len: 46, cd: 190, need: (e) => KIT.count(e, "gun") > 0, go(e, b, D) { e.vx = e.vy = 0; face(e, D.a); if (b.t === 30 || b.t === 40) { const w = mz(e, 0.02, 0.5); mark(e, w.x, w.y, D.x + D.vx * 40 + rnd(-40, 40), D.y + D.vy * 40 + rnd(-40, 40), 52, 80); pew(e, "foeShell"); } } } } },
    // a drone: one of many. It circles, blinks, then throws itself at you in a straight line. Parry it and it becomes your bullet
    Sprite: { cd: [130, 260], move(e, b, D) { b.o += 0.021 * b.side; toward(e, D.x + D.vx * 14 + Math.cos(b.o) * b.R, D.y + D.vy * 14 + Math.sin(b.o) * b.R * 0.8, 1.5); if (D.d > 460) e._fast = 1.5; face(e, D.a); }, R: [150, 215],
      atks: { ram: { wind: 26, len: 54, go(e, b, D) {
        if (b.t < 26) { e.vx *= 0.86; e.vy *= 0.86; if (b.t < 20) b.ang = lead(ex(e), ey(e), 13, D, 0.7); e.rotation = b.ang; if (b.t === 20) pew(e, "ram"); return; }
        if (b.t === 26) { b.hit = false; } if (b.t < 48) { const v = 11.5; e.vx = Math.cos(b.ang) * v; e.vy = Math.sin(b.ang) * v; e._free = true; e.rotation = b.ang; touch(e, b); } else { e.vx *= 0.9; e.vy *= 0.9; } } } } },
    // a fighter: passes. It lines up, sprays while it flies by, peels off and comes round again
    Raptor: { cd: [95, 200], R: [230, 330], move(e, b, D) {
        if (b.away > 0) { b.away--; const a = b.pa + b.side * 0.9; e.vx += Math.cos(a) * e._acc * 2; e.vy += Math.sin(a) * e._acc * 2; e._fast = 1.35; face(e, Math.atan2(e.vy, e.vx), 1.6); return; }
        b.o += 0.013 * b.side; const d = toward(e, D.x + D.vx * 20 + Math.cos(b.o) * b.R, D.y + D.vy * 20 + Math.sin(b.o) * b.R * 0.75, 1.6); if (D.d > 480) e._fast = 1.6; face(e, d > 120 && D.d > 260 ? Math.atan2(e.vy, e.vx) : D.a, 1.2); },
      atks: { pass: { wind: 26, len: 62, need: (e) => KIT.count(e, "gun") > 0, go(e, b, D) {
        if (b.t < 26) { e.vx *= 0.95; e.vy *= 0.95; face(e, lead(ex(e), ey(e), T.sp.bolt, D), 2); return; } if (b.t === 26) b.ang = e.rotation;
        e.vx += Math.cos(b.ang) * e._acc * 2.2; e.vy += Math.sin(b.ang) * e._acc * 2.2; e._fast = 1.5; b.ang += clamp(wrap(lead(ex(e), ey(e), T.sp.bolt, D, 0.6) - b.ang), -0.012, 0.012); e.rotation = b.ang;
        if ((b.t - 26) % 6 === 0 && b.t <= 56) { const g = KIT.live(e, "gun"), q = g[((b.t - 26) / 6 | 0) % g.length], w = q ? mz(e, 0.24, q.cy) : { x: ex(e), y: ey(e) }; shot(e, w.x, w.y, b.ang + rnd(-0.03, 0.03), "bolt"); if ((b.t - 26) % 12 === 0) pew(e); }
        if (b.t === 61) { b.away = 46; b.pa = b.ang; b.side = Math.random() < 0.5 ? 1 : -1; } } },
        ram: { wind: 30, len: 60, need: (e) => KIT.count(e, "gun") === 0, go(e, b, D) { B.Sprite.atks.ram.go(e, b, D); } } } },
    // a gunboat: shells you can parry, and a missile pod on each side
    Rouge: { cd: [90, 170], move(e, b, D) { keep(e, b, D, 330, 0.8); face(e, D.a); },
      atks: { shells: { wind: 30, len: 62, need: (e) => KIT.count(e, "gun") > 0, go(e, b, D) { e.vx *= 0.93; e.vy *= 0.93; face(e, D.a, 0.7); if (b.t >= 30 && (b.t - 30) % 12 === 0 && b.t <= 54) { const g = KIT.live(e, "gun"), q = g[((b.t - 30) / 12) % g.length], w = mz(e, 0.4, q ? q.cy : 0.5); shot(e, w.x, w.y, lead(w.x, w.y, T.sp.shell, D), "shell"); flash(w.x, w.y); pew(e, "foeShell"); } } },
        rack: { wind: 34, len: 64, cd: 300, need: (e) => KIT.count(e, "missile") > 0, go(e, b, D) { e.vx *= 0.94; e.vy *= 0.94; if (b.t === 34 || b.t === 48) for (const q of KIT.live(e, "missile")) { const w = partAt(e, q.id); missile(e, w.x, w.y, (e.rotation || 0) + (q.cy < 0.5 ? 1 : -1) * 0.7); } } } } },
    // a brawler: a wide fan from the top pod, and the lance in its nose. When the line stops moving, get off it
    Corsair: { cd: [80, 150], move(e, b, D) { keep(e, b, D, 300, 0.75); face(e, D.a); },
      atks: { fan: { wind: 32, len: 66, need: (e) => KIT.count(e, "gun") > 0, go(e, b, D) { e.vx *= 0.92; e.vy *= 0.92; face(e, D.a, 0.6); if (b.t === 32 || b.t === 50) { const w = partAt(e, "podT"), a = lead(w.x, w.y, T.sp.bolt, D, 0.5), k = b.t === 32 ? 0 : 0.5; for (let i = -3; i <= 3; i++) shot(e, w.x, w.y, a + (i + k) * 0.15, "bolt", { sp: 6.6 }); flash(w.x, w.y); pew(e, "foeFan"); } } },
        lance: { wind: 56, len: 78, cd: 210, need: (e) => KIT.count(e, "nose") > 0, go: lanceGo(0.02, 0, 7, 0.15) },
        rush: { wind: 34, len: 74, need: (e) => KIT.count(e, "gun") + KIT.count(e, "nose") === 0, go(e, b, D) { if (b.t < 34) { e.vx *= 0.9; e.vy *= 0.9; face(e, D.a, 2); b.ang = e.rotation; b.hit = false; return; } if (b.t < 62) { e.vx = Math.cos(b.ang) * 10; e.vy = Math.sin(b.ang) * 10; e._free = true; touch(e, b); } } } } },
    // a wall with an engine: its front eats everything. Get behind it, break the plates, or take the plates off with the hook
    Bulwark: { cd: [70, 130], move(e, b, D) { const g = guard(e, D); if (g) toward(e, g.x, g.y, 1.2); else keep(e, b, D, 260, 0.3); face(e, D.a); },
      atks: { ring: { wind: 50, len: 70, go(e, b) { e.vx *= 0.9; e.vy *= 0.9; if (b.t === 50) { ring(e, ex(e), ey(e), 470, 6.4); pew(e, "ring"); addShake(3); } } },
        lob: { wind: 26, len: 74, cd: 200, need: (e) => KIT.count(e, "gun") > 0, go(e, b, D) { if (b.t >= 26 && (b.t - 26) % 14 === 0 && b.t <= 26 + 14 * (KIT.count(e, "gun") + 1)) { const g = KIT.live(e, "gun"), q = g[(b.t / 14 | 0) % g.length], w = partAt(e, q.id); mark(e, w.x, w.y, D.x + D.vx * 34 + rnd(-60, 60), D.y + D.vy * 34 + rnd(-60, 60), 58, 74); pew(e, "foeShell"); } } } } },
    // a medic: tied to whoever is hurt most. The two arms do the work, cut them off
    Healer: { cd: [150, 260], move(e, b, D) { const m = b.mate && !b.mate.dead ? b.mate : null; if (m) { const a = Math.atan2(ey(m) - D.y, ex(m) - D.x), R = m.w * 0.5 + e.w * 0.55 + 40; toward(e, ex(m) + Math.cos(a) * R, ey(m) + Math.sin(a) * R, 1.3); } else keep(e, b, D, 430, 0.5); face(e, m ? Math.atan2(ey(m) - ey(e), ex(m) - ex(e)) : D.a); healStep(e, b); },
      atks: { spit: { wind: 30, len: 50, need: (e) => KIT.count(e, "gun") > 0, go(e, b, D) { if (b.t >= 30 && (b.t - 30) % 8 === 0 && b.t <= 46) for (const q of KIT.live(e, "gun")) { const w = partAt(e, q.id); shot(e, w.x, w.y, lead(w.x, w.y, 6, D, 0.6), "bolt", { sp: 6 }); } if (b.t === 30) pew(e); } } } },
    // a carrier: drones from the bays, a skull that spits fans of shells, and claws for anyone who comes too close
    Prometheus: { cd: [60, 110], move(e, b, D) { keep(e, b, D, 400, 0.35); face(e, D.a, b.a === "claws" ? 0.2 : 1);
        if (KIT.count(e, "gun") && seen(e) && b.a !== "skull" && ++b.gt % 34 === 0) for (const q of KIT.live(e, "gun")) { const w = partAt(e, q.id); shot(e, w.x, w.y, lead(w.x, w.y, 7, D, 0.5), "bolt", { sp: 7 }); } },
      atks: { launch: { wind: 44, len: 60, cd: 420, need: (e) => KIT.count(e, "bay") > 0 && brood(e) < 5, go(e, b) { if (b.t === 44) { for (const q of KIT.live(e, "bay")) for (let i = 0; i < 2; i++) { const w = partAt(e, q.id); drone(e, w.x + rnd(-20, 20), w.y + rnd(-20, 20), (e.rotation || 0) + (q.cy < 0.5 ? 1.57 : -1.57)); } pew(e, "launch"); } } },
        skull: { wind: 44, len: 108, need: (e) => KIT.count(e, "nose") > 0, go(e, b, D) { e.vx *= 0.9; e.vy *= 0.9; if (b.t < 44) { b.sa = lead(...pair(mz(e, 0.02, 0.5)), T.sp.shell, D, 0.5); return; } if ((b.t - 44) % 22 === 0 && b.t <= 88) { const w = mz(e, 0.02, 0.5), n = (b.t - 44) / 22, gap = [1, -1, 0][n]; for (let i = -3; i <= 3; i++) { if (i === gap) continue; shot(e, w.x, w.y, b.sa + i * 0.17, "shell", { sp: 6 }); } flash(w.x, w.y); pew(e, "foeShell"); addShake(1.2); b.sa = lead(w.x, w.y, T.sp.shell, D, 0.5); } } },
        claws: { wind: 34, len: 66, cd: 60, near: 285, need: (e) => KIT.count(e, "claw") > 0, go(e, b, D) { e.vx *= 0.9; e.vy *= 0.9; if (b.t < 34) return; if (b.t === 34) { pew(e, "claw"); addShake(2.5); const w = 0.95 * (KIT.count(e, "claw") === 2 ? 1 : 0.6), off = KIT.count(e, "claw") === 2 ? 0 : KIT.has(e, "claw") ? 0.5 : -0.5; if (D.d < 275 && Math.abs(wrap(D.a - e.rotation - off)) < w && D.me) { if (GN.S.parryT > 0) { swat(null, "PARRIED"); EYE.snap(e); } else if (hurtPlayer(T.dmg.claw)) shove(ex(e), ey(e), 13); } } } },
        // prom.js has the rest of these three
        fence: { wind: 40, len: 56, cd: 780, need: (e) => EYE.is(e) && e._fb.ph < 3 && !EYE.ring(e).length && (e._fb.a === "fence" || KIT.count(e, "bay") > 0), go(e, b) { if (b.t === 1) pew(e, "charge"); if (b.t === 40) { EYE.fence(e); pew(e, "launch"); b.t = 56; } } },
        snatch: { wind: 46, len: 104, cd: 210, near: 900, need: (e) => EYE.is(e) && e._fb.ph >= 2 && KIT.count(e, "claw") > 0 && !EYE.S.held, go(e, b, D) { e.vx *= 0.8; e.vy *= 0.8; if (b.t === 1) pew(e, "charge"); if (b.t < 30) { face(e, D.a, 2.4); b.la = e.rotation; return; } e.rotation = b.la; if (b.t === 30) pew(e, "lock"); if (b.t < 46) return; if (b.t === 46) { pew(e, "roar"); addShake(3); } if (b.t < 78) { const v = 17; if (TER.clear(ex(e), ey(e), ex(e) + Math.cos(b.la) * 200, ey(e) + Math.sin(b.la) * 200)) { e.x += Math.cos(b.la) * v; e.y += Math.sin(b.la) * v; } const n = mz(e, 0.12, 0.5); if (D.me && Math.hypot(px() - n.x, py() - n.y) < 105 + ST.hurtW() * 0.4) EYE.grab(e); } } },
        storm: { wind: 330, len: 480, cd: 300, need: (e) => EYE.is(e) && e._fb.ph >= 3 && KIT.has(e, "eye"), go(e, b, D) { e.vx *= 0.8; e.vy *= 0.8; if (b.t === 1) pew(e, "charge"); if (b.t === 40) { pew(e, "roar"); addShake(5); } if (b.t > 40 && b.t < 280 && b.t % 52 === 0) EYE.call(e); if (b.t === 330) EYE.fire(e, D); } } } },
    // the Dreadnaught, the boss of the Kestrel system. Three phases, everything it does is on a part
    Dreadnaught: { cd: [46, 80], move(e, b, D) { keep(e, b, D, 640, 0.25); face(e, D.a, b.a === "gaze" ? 0 : 1); phase(e, b); },
      atks: {
        slam: { wind: 46, len: 92, near: 1000, need: (e) => DRD.armsIn(e).length > 0 || e._fb.a === "slam" && KIT.count(e, "arm") > 0, go(e, b, D) { e.vx *= 0.9; e.vy *= 0.9; if (b.t === 1) { const g = DRD.armsIn(e); b.g = g[Math.random() * g.length | 0]; } if (b.t === 12 && b.g) { b.mx = D.x + D.vx * 30; b.my = D.y + D.vy * 30; const w = partAt(e, b.g.id); mark(e, w.x, w.y, b.mx, b.my, 46, 135, "claw"); if (DRD.is(e)) S.marks[S.marks.length - 1].arm = b.g.id; if (b.ph >= 2) { mark(e, w.x, w.y, b.mx + rnd(-260, 260), b.my + rnd(-200, 200), 58, 105, "claw"); mark(e, w.x, w.y, b.mx + rnd(-260, 260), b.my + rnd(-200, 200), 70, 105, "claw"); } } } },
        gaze: { wind: 64, len: 176, cd: 360, need: (e) => { const q = e._fb; return q.a === "gaze" && q.eyes ? q.eyes.some(i => KIT.has(e, i)) : KIT.count(e, "eye") > 0; }, go(e, b, D) { e.vx *= 0.88; e.vy *= 0.88; if (b.t === 1) { const w = mz(e, 0.2, 0.5), a = Math.atan2(D.y - w.y, D.x - w.x), L = KIT.live(e, "eye").map(q => q.id), s = Math.random() < 0.5 ? 1 : -1; b.eyes = b.ph >= 3 ? L : [L[Math.random() * L.length | 0]]; for (let i = 0; i < b.eyes.length; i++) S.beams.push({ e, id: b.eyes[i], u: 0.303, v: b.eyes[i] === "eye" ? 0.437 : 0.563, a0: a - (i ? -s : s) * 0.75, a1: a + (i ? -s : s) * 0.75, t: 0, wind: 64, T: 104, w: 9 }); pew(e, "charge"); } } },
        rain: { wind: 40, len: 96, need: (e) => KIT.count(e, "missile") > 0, go(e, b) { if (b.t >= 40 && (b.t - 40) % 9 === 0 && b.t <= 40 + 9 * (b.ph >= 2 ? 5 : 3)) for (const q of KIT.live(e, "missile")) { const w = partAt(e, q.id); missile(e, w.x, w.y, (e.rotation || 0) + (q.cy < 0.5 ? 1 : -1) * rnd(0.8, 1.5), { turn: 0.03 }); } } },
        launch: { wind: 40, len: 56, cd: 520, need: (e) => KIT.count(e, "bay") > 0 && brood(e) < 6, go(e, b) { if (b.t === 40) { for (const q of KIT.live(e, "bay")) for (let i = 0; i < 2; i++) { const w = partAt(e, q.id); drone(e, w.x, w.y, (e.rotation || 0) + Math.PI + rnd(-0.6, 0.6)); } pew(e, "launch"); } } },
        howl: { wind: 56, len: 118, cd: 300, go(e, b) { e.vx *= 0.9; e.vy *= 0.9; const n = b.ph; if (b.t >= 56 && (b.t - 56) % 24 === 0 && b.t < 56 + 24 * n) { ring(e, ex(e), ey(e), 1100, 8.5); pew(e, "ring"); addShake(5); } } },
        // dread.js has the rest of these two
        inhale: { wind: 54, len: 250, cd: 360, need: (e) => e._fb.ph >= 2 && DRD.is(e) && KIT.has(e, "skull"), go(e, b, D) { e.vx *= 0.85; e.vy *= 0.85; if (b.t === 1) pew(e, "charge"); if (b.t === 54) { pew(e, "roar"); addShake(5); } if (b.t === 249) DRD.spit(e); } },
        heart: { wind: 190, len: 230, cd: 340, need: (e) => e._fb.ph >= 3 && DRD.is(e), go(e, b, D) { e.vx *= 0.85; e.vy *= 0.85; if (b.t === 1) pew(e, "charge"); if (b.t % 46 === 30 && b.t < 180) mark(e, ex(e), ey(e), D.x + D.vx * 24, D.y + D.vy * 24, 44, 105, "claw"); if (b.t === 190) DRD.nova(e); } } } },
    // ── The Ascendants ── INVERSION: their colours turn over and they are out of phase. Nothing you fire counts until they come back
    // a Ghost flickers, inverts, and is suddenly behind you. The ring on the other side of you is where it will come out
    Ghost: { cd: [55, 110], move(e, b, D) { b.o += 0.03 * b.side; toward(e, D.x + D.vx * 16 + Math.cos(b.o) * 250, D.y + D.vy * 16 + Math.sin(b.o) * 205, 1.9); if (D.d > 420) e._fast = 1.7; face(e, D.a, 1.8); if (--b.sw <= 0) { b.side = -b.side; b.sw = rnd(70, 170); } },
      atks: { needles: { wind: 22, len: 52, need: (e) => KIT.count(e, "gun") > 0, go(e, b, D) { e.vx *= 0.95; e.vy *= 0.95; face(e, lead(ex(e), ey(e), 10.5, D), 2); if (b.t >= 22 && (b.t - 22) % 7 === 0 && b.t <= 43) { for (const q of KIT.live(e, "gun")) { const w = partAt(e, q.id); shot(e, w.x, w.y, lead(w.x, w.y, 10.5, D, 0.75) + rnd(-0.02, 0.02), "bolt", { sp: 10.5 }); } if (b.t % 14 === 8) pew(e, "ascend"); } } },
        blink: { wind: 26, len: 74, cd: 170, go(e, b, D) { e.vx *= 0.9; e.vy *= 0.9; if (b.t === 1) pew(e, "phase"); if (b.t < 26) { e._flick = 2; b.bx = clamp(D.x + D.vx * 22 - Math.cos(D.a + Math.PI) * 235, 60, window.quadW - 60); b.by = clamp(D.y + D.vy * 22 - Math.sin(D.a + Math.PI) * 235, 60, window.quadH - 60); return; }
            if (b.t === 26) { e._inv = 24; S.inv++; } if (b.t === 40) { FX.ring("ring", ex(e), ey(e), 40, 6, 12, "#00ffc0", 1, 4); if (TER.clear(D.x, D.y, b.bx, b.by)) { e.x = b.bx - e.w / 2; e.y = b.by - e.h / 2; } e.vx = e.vy = 0; e.rotation = Math.atan2(D.y - ey(e), D.x - ex(e)); FX.ring("ring", ex(e), ey(e), 6, 70, 14, "#00ffc0", 1, 4); }
            if (b.t > 40) face(e, D.a, 2); if (b.t === 60) { const n = KIT.count(e, "gun") ? 2 : 1; for (let i = -n; i <= n; i++) shot(e, ex(e), ey(e), lead(ex(e), ey(e), 8, D, 0.5) + i * 0.2, "shell", { sp: 8, w: 9, dmg: 0.05 }); pew(e, "ascend"); flash(ex(e), ey(e), 0, "#7a5cff"); } } } } },
    // a Spectre: as big as a Dominion. While it is inverted it EATS every shot and gives them all back. Stop firing, or break both phase pods and it can never invert again
    Spectre: { cd: [44, 84], move(e, b, D) { keep(e, b, D, 560, 0.4); face(e, D.a, 1); const f = e.hp / e.maxHp, p = f > 0.66 ? 1 : f > 0.33 ? 2 : 3; if (p > b.ph) { b.ph = p; b.a = null; b.cd = 60; e.stunTimer = 60; e._flick = 60; FX.ring("ring", ex(e), ey(e), 30, 560, 34, "#00ffc0", 1, 8); addShake(8); pew(e, "phase"); if (p === 3) FX.label(ex(e), ey(e) - e.h * 0.3, "IT WILL NOT STAY IN PHASE", "#00ffc0", 17, 100); } if (b.ph === 3 && frameCount % 50 < 10) e._flick = 2; },
      atks: {
        lattice: { wind: 38, len: 104, need: (e) => KIT.count(e, "gun") > 0, go(e, b, D) { if (b.t >= 38 && (b.t - 38) % 10 === 0 && b.t <= 98) { const n = (b.t - 38) / 10; for (const q of KIT.live(e, "gun")) { const w = partAt(e, q.id), s = q.cy < 0.5 ? 1 : -1; for (const k of [-1, 0, 1]) shot(e, w.x, w.y, (e.rotation || 0) + s * (0.55 - n * 0.17) + k * 0.11, "bolt", { sp: 7.4 }); } if (n % 2 === 0) pew(e, "ascend"); } } },
        spear: { wind: 56, len: 78, cd: 170, need: (e) => KIT.count(e, "core") > 0, go: lanceGo(0.4, 0, 13, 0.17) },
        invert: { wind: 52, len: 226, cd: 420, need: (e) => KIT.count(e, "phase") > 0, go(e, b, D) { e.vx *= 0.94; e.vy *= 0.94; if (b.t < 52) { if (b.t % 17 < 7) e._flick = 2; if (b.t === 1) { pew(e, "phase"); FX.label(ex(e), ey(e) - e.h * 0.34, "HOLD YOUR FIRE", "#00ffc0", 15, 60); } b.eat = 0; return; }
            if (b.t === 52) { S.inv++; addShake(4); pew(e, "phase"); } if (b.t < 190) { e._inv = 3; return; }
            if (b.t === 190) { const n = Math.min(44, 14 + Math.round((e._ate || 0) * 1.1)); for (let i = 0; i < n; i++) shot(e, ex(e), ey(e), i / n * 6.2832 + b.o, i % 3 ? "bolt" : "shell", { sp: i % 3 ? 6.2 : 4.8, dmg: 0.05 }); if (e._ate > 12) ring(e, ex(e), ey(e), 900, 8); FX.ring("ring", ex(e), ey(e), 30, 420, 24, "#00ffc0", 1, 7); addShake(6); pew(e, "ring"); e._ate = 0; } } },
        summon: { wind: 44, len: 60, cd: 900, need: (e) => e.hp < e.maxHp * 0.66 && brood(e) < 2, go(e, b) { if (b.t < 44) { e._flick = 2; return; } if (b.t === 44) { for (const s of [-1, 1]) { const w = mz(e, 0.55, 0.5 + s * 0.62); drone(e, w.x, w.y, (e.rotation || 0) + s * 1.3, "Ghost"); } pew(e, "launch"); } } } } },
  };
  // something hit a ship that is out of phase: it takes nothing, and a Spectre keeps count
  function absorb(e, b) { S.ate++; e._ate = (e._ate || 0) + (b._gn === "rapid" || b._sawCut || b._arc ? 0.25 : 1); if (frameCount - (e._abT || -99) > 26) { e._abT = frameCount; const x = (b.x || ex(e)), y = (b.y || ey(e)); FX.label(x, y - 8, e.type === "Spectre" ? "EATEN" : "OUT OF PHASE", "#00ffc0", 11, 30); } FX.burst(b.x || ex(e), b.y || ey(e), 2, 2, 12, 1.8, "#00ffc0"); return true; }
  const pair = (w) => [w.x, w.y];
  // a locked line, then an instant shot along it
  function lanceGo(u, off, w, share) {
    return function (e, b, D) { e.vx *= 0.9; e.vy *= 0.9; const o = mz(e, u, 0.5), LOCK = 40, FIRE = 56; if (b.t < LOCK) { face(e, lead(o.x, o.y, 40, D, 1), 1.6); b.la = e.rotation; } e.rotation = b.la; b.R = reach(o.x, o.y, b.la, 1300); b.line = { x: o.x, y: o.y, a: b.la, R: b.R, lock: b.t >= LOCK, k: b.t / FIRE }; if (b.t === LOCK) pew(e, "lock");
      if (b.t === FIRE) { beamFlashes.push({ x1: o.x, y1: o.y, x2: o.x + Math.cos(b.la) * b.R, y2: o.y + Math.sin(b.la) * b.R, life: 16, maxLife: 16, color: tone(e), width: w * 2 }); lineHit(o.x, o.y, b.la, b.R, w, share); pew(e, "lance"); addShake(3); flash(o.x, o.y); } if (b.t >= FIRE) b.line = null; };
  }
  function brood(e) { let n = 0; for (const q of enemies) if (!q.dead && q._mom === e) n++; return n; }
  function drone(e, x, y, a, type) { const q = createEnemyObject(type || "Sprite", x, y); if (!q) return; q.x = x - q.w / 2; q.y = y - q.h / 2; q.vx = Math.cos(a) * 9; q.vy = Math.sin(a) * 9; q._mom = e; q._free = true; if (q._fb) q._fb.cd = rnd(70, 150); if (e._lv) q._add = true; enemies.push(q); S.drones++; FX.ring("ring", x, y, 3, 34, 12, "#ff9a5a", 0.8, 2); }
  function guard(e, D) { let best = null, bd = 520; for (const o of enemies) { if (o === e || o.dead || o.type === "Bulwark" || o.w < 90) continue; const d = Math.hypot(ex(o) - ex(e), ey(o) - ey(e)); if (d < bd) { bd = d; best = o; } } if (!best) return null; const a = Math.atan2(D.y - ey(best), D.x - ex(best)), R = Math.min(best.w * 0.5 + e.w * 0.5 + 10, 230); return { x: ex(best) + Math.cos(a) * R, y: ey(best) + Math.sin(a) * R }; }
  function healStep(e, b) {
    const n = KIT.count(e, "emitter"); if (!n || e.stunTimer > 0 || SML.muted(e)) { b.mate = null; return; }
    if (b.t2 === undefined || --b.t2 <= 0) { b.t2 = 30; let best = null, bs = 0.995; for (const o of enemies) { if (o === e || o.dead || o.type === "Healer" || o.type === "Sprite") continue; const d = Math.hypot(ex(o) - ex(e), ey(o) - ey(e)); if (d > 520) continue; let h = (o.hp / o.maxHp + (o.maxShields > 0 ? (o.shields || 0) / o.maxShields : 1)) / 2; if (o.mod) for (const k in o.mod.parts) { const q = o.mod.parts[k]; if (!q.gone && SH.DEF[k] && SH.DEF[k].f) h = Math.min(h, q.plate); } if (h < bs) { bs = h; best = o; } } b.mate = best; }
    const m = b.mate; if (!m || m.dead) return; if (SML.heals(e, m)) { m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.00055 * n); regenShieldFaces(m, 0.03 * n); if (m.mod) SH.replate(m, 0.0006 * n); } S.links.push({ e, m, n });
  }
  function phase(e, b) { const f = e.hp / e.maxHp, p = f > 0.66 ? 1 : f > 0.33 ? 2 : 3; if (p > b.ph) { b.ph = p; b.a = null; b.cd = 70; e.stunTimer = Math.max(e.stunTimer || 0, 80); S.phase = p; if (e.type === "Dreadnaught") DRD.phase(e, p); EYE.phase(e, p); FX.ring("ring", ex(e), ey(e), 30, 620, 34, "#ff5a3a", 1, 8); FX.label(ex(e), ey(e) - e.h * 0.3, p === 2 ? "IT IS ANGRY" : "LAST PHASE", "#ff5a3a", 20, 90); addShake(9); pew(e, "roar"); } }

  // ── Things in the air ──
  function ring(e, x, y, R, sp) { S.rings.push({ e, x, y, r: 20, R, sp, hit: false }); }
  function mark(e, x0, y0, x, y, t, r, kind) { e._shotF = frameCount; S.marks.push({ e, x0, y0, x, y, t, T: t, r, kind: kind || "shell" }); }
  function swat(e, word) { S.swats++; STY.feed("parry", 60); ST.addMomentum(10); player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.03); FX.label(px(), player.y - 14, word, "#9fe8ff", 13, 40); FX.ring("ring", px(), py(), 8, 70, 12, "#9fe8ff", 1, 4); FX.shake("heavyFire", 2); SND.play("parry"); }
  function touch(e, b) {                                         // a ramming ship meets you
    if (b.hit || player.dead) return; const d = Math.hypot(px() - ex(e), py() - ey(e)), r = Math.min(e.w, e.h) * 0.45 + ST.hurtW() * 0.42;
    if (GN.S.parryT > 0 && d < r + 34) { b.hit = true; const a = GN.K.aimAngle(); swat(e, "SWATTED"); e.stunTimer = 90; e.vx = Math.cos(a) * 15; e.vy = Math.sin(a) * 15; GN.S.flung.push({ ref: e, kind: "enemy", t: 70 }); b.a = null; b.cd = 120; GN.S.parryHit++; return; }
    if (d > r || safe()) return; b.hit = true; hurtPlayer(T.dmg.ram * (e.w > 110 ? 1.6 : 1)); shove(ex(e), ey(e), e.w > 110 ? 14 : 8); e.vx *= -0.4; e.vy *= -0.4; FX.shake("heavyFire", 2.4);
  }
  function air() {
    S.links.length = 0;
    for (let i = S.rings.length - 1; i >= 0; i--) { const q = S.rings[i]; q.r += q.sp; if (q.r > q.R) { S.rings.splice(i, 1); continue; } const d = Math.hypot(px() - q.x, py() - q.y); if (!q.hit && Math.abs(d - q.r) < q.sp + 9) { if (GN.S.parryT > 0) { q.hit = true; swat(null, "PARRIED"); } else if (player.dodgeIFrames > 0) { q.hit = true; STY.feed("graze", 25); } else if (reach(q.x, q.y, Math.atan2(py() - q.y, px() - q.x), d) >= d - 20) { q.hit = true; if (hurtPlayer(T.dmg.ring, "laser")) shove(q.x, q.y, 9); } } }
    for (let i = S.marks.length - 1; i >= 0; i--) {
      const m = S.marks[i]; if (--m.t > 0) continue; S.marks.splice(i, 1); if (m.arm) DRD.land(m); if (m.kind === "bolt") EYE.bolt(m); const claw = m.kind === "claw", bolt = m.kind === "bolt", col = claw ? "#f0d8a8" : bolt ? "#cfe6ff" : "#ff9a3c"; if (claw && m.e.dead) continue;
      if (bolt) { let x = m.x + rnd(-120, 120), y = m.y - 620; for (let k = 0; k < 9; k++) { const nx = m.x + (x - m.x) * 0.7 + rnd(-50, 50) * (k < 8 ? 1 : 0), ny = k < 8 ? y + 620 / 9 : m.y; beamFlashes.push({ x1: x, y1: y, x2: nx, y2: ny, life: 14, maxLife: 14, color: "#dff0ff", width: 7 }); x = nx; y = ny; } for (const q of enemies.slice()) { const d = Math.hypot(ex(q) - m.x, ey(q) - m.y) - Math.min(q.w, q.h) * 0.4; if (!q.dead && d < m.r && !(m.e === q && !EYE.drinking(q))) { GN.shock(q, 0.6); GN.K.strike(q, ex(q), ey(q), 0, (player.weaponStats || {}).damage * 5 || 300, 30, "ballistic", 6, "#dff0ff", { _gn: "ray", _boom: true }); } } }      // lightning does not pick sides
      FX.ring("ring", m.x, m.y, 8, m.r, 14, col, 1, 4); FX.ring("disc", m.x, m.y, 6, m.r * 0.7, 9, "#fff0d0", 0.8); FX.burst(m.x, m.y, 14, 5, 20, 2.6, col); SND.play(claw ? "claw" : "boom", { x: m.x }); addShake(claw ? 4 : 1.6);
      const d = Math.hypot(px() - m.x, py() - m.y); if (d < m.r + ST.hurtW() * 0.3) { if (claw && GN.S.parryT > 0) swat(null, "PARRIED"); else if (hurtPlayer(claw ? T.dmg.claw : T.dmg.mortar)) shove(m.x, m.y, 8); } for (const q of allies) if (!q.dead && !q.wait && Math.hypot(ex(q) - m.x, ey(q) - m.y) < m.r + q.w * 0.3) applyDamage(q, { damage: q.maxHp * 0.12, category: "ballistic", weaponSize: 5, penetration: 10, x: ex(q), y: ey(q) });
    }
    for (let i = S.beams.length - 1; i >= 0; i--) { const q = S.beams[i]; q.t++; if (q.e.dead || q.e.stunTimer > 0 || (q.id ? !KIT.has(q.e, q.id) : KIT.count(q.e, "nose") === 0) || q.t > q.wind + q.T) { S.beams.splice(i, 1); continue; } const o = mz(q.e, q.u, q.v), k = clamp((q.t - q.wind) / q.T, 0, 1); q.a = q.a0 + (q.a1 - q.a0) * (k * k * (3 - 2 * k)); q.x = o.x; q.y = o.y; q.L = reach(o.x, o.y, q.a, 1900); if (q.t === q.wind) SND.play("lance", { x: o.x }); if (q.t >= q.wind && q.t % 8 === 0) { lineHit(o.x, o.y, q.a, q.L, q.w, T.dmg.sweep); FX.burst(o.x + Math.cos(q.a) * q.L, o.y + Math.sin(q.a) * q.L, 3, 3, 14, 2, "#ff7a4a"); addShake(0.8); } }
    // missiles: they turn after you, and any shot of yours knocks them out
    for (const b of enemyBullets) { if (!b._hm || b.dead) continue; const f = target(b), x = b.x + b.w / 2, y = b.y + b.h / 2, a = Math.atan2(b.vy, b.vx), d = wrap(Math.atan2(f.y - y, f.x - x) - a), n = a + clamp(d, -b._hm, b._hm), sp = Math.min(b._sp * 1.25, Math.hypot(b.vx, b.vy) + 0.05); b.vx = Math.cos(n) * sp; b.vy = Math.sin(n) * sp; b._hm *= 0.9975;
      for (const p of playerBullets) { if (p.dead || p._noHit || p._stuck || p._ball) continue; if (Math.hypot(p.x + p.w / 2 - x, p.y + p.h / 2 - y) < 17 + p.w * 0.4) { b.dead = true; if (!p.piercing) p.dead = !p.missile; FX.missileImpact(x, y, b); ST.addMomentum(1); break; } } }
  }
  function target(b) { const z = NOX.lure(b); if (z) return z; let t = { x: px(), y: py() }; if (allies.length) { let bd = Math.hypot(t.x - b.x, t.y - b.y); for (const a of allies) { if (a.dead || a.wait) continue; const d = Math.hypot(ex(a) - b.x, ey(a) - b.y) * 1.5; if (d < bd) { bd = d; t = { x: ex(a), y: ey(a) }; } } } return t; }
  // called when the player's instant shot passes near an enemy missile (guns.js)
  function snipe(x, y, a, R) { const c = Math.cos(a), s = Math.sin(a); let n = 0; for (const b of enemyBullets) { if (!b._hm || b.dead) continue; const dx = b.x + b.w / 2 - x, dy = b.y + b.h / 2 - y, p = dx * c + dy * s; if (p > 0 && p < R && Math.abs(-dx * s + dy * c) < 16) { b.dead = true; FX.missileImpact(b.x, b.y, b); n++; } } if (n) STY.feed("graze", 20 * n); return n; }

  // ── One ship, one frame ────────────────────────────────────
  function wants(e) { return window.gameMode === "story" && !!B[e.type] && !!KIT.DEF[e.type]; }
  function attach(e) {
    const d = B[e.type], h = T.hp[e.type]; if (!d) return; if (h) { e.hp = e.maxHp = h[0]; e.shields = e.maxShields = h[1]; initShieldFaces(e); }
    e._fb = { cd: rnd(d.cd[0] * 0.5, d.cd[1]), a: null, t: 0, o: Math.random() * 6.28, side: Math.random() < 0.5 ? 1 : -1, sw: rnd(120, 260), R: d.R ? rnd(d.R[0], d.R[1]) : 300, away: 0, cds: {}, ph: 1, gt: rnd(0, 30) | 0, last: "" };
    e._spd0 = e.speed; e._tgActive = 0; e.turrets = []; if (player) e.rotation = Math.atan2(py() - ey(e), px() - ex(e));      // no old guns, the parts shoot now. It arrives facing you
  }
  function tick(e, tx, ty, ally) {
    if (e._guard && EYE.guard(e)) return; const b = e._fb, d = B[e.type]; if (e.corrosionTimer > 0) { e.corrosionTimer--; e.hp -= (e.corrosionDPS || e.maxHp * 0.0001); } if (e.staggerTimer > 0) e.staggerTimer--;
    if (e.gravityPullTimer > 0) { e.gravityPullTimer--; const gx = (e.gravityPullX || 0) - ex(e), gy = (e.gravityPullY || 0) - ey(e), gd = Math.hypot(gx, gy) || 1; e.vx = (e.vx || 0) + gx / gd * 1.8; e.vy = (e.vy || 0) + gy / gd * 1.8; }
    regenShieldFaces(e, 0.012 * (e._shieldRegenMult || 1)); for (const k in b.cds) if (b.cds[k] > 0) b.cds[k]--;
    if (e._god) e.stunTimer = 0; if (e._inv > 0) e._inv--; if (e._flick > 0) e._flick--;
    if (e.stunTimer > 0) { e.stunTimer--; if (b.a && !(e.w > 400)) { b.a = null; b.cd = Math.max(b.cd, 40); } e._tgActive = 0; b.line = null; return; }
    const nx = NOX.sees(e, ally); if (nx) { tx = nx.x; ty = nx.y; if (nx.lost && !b.a) b.cd = Math.max(b.cd, 26); }      // in the dark they go for what shines (dark.js)
    e._acc = getEnemyAccel(e) * 2.1; e._fast = 1; const D = nx ? { x: tx, y: ty, vx: nx.vx, vy: nx.vy, me: false } : { x: tx, y: ty, vx: ally ? ally.vx || 0 : player.vx, vy: ally ? ally.vy || 0 : player.vy, me: !ally }; D.d = Math.hypot(tx - ex(e), ty - ey(e)); D.a = Math.atan2(ty - ey(e), tx - ex(e));
    if (b.a) {
      const A = d.atks[b.a]; b.t++; e._tgActive = b.t < A.wind ? A.wind - b.t : 0; e._tgLenCache = A.wind;
      if (A.need && !A.need(e)) { end(e, b, A); FX.label(ex(e), e.y - 10, "INTERRUPTED", "#9fe8ff", 11, 34); STY.feed("stop", 40); } else { A.go(e, b, D); if (b.a && b.t >= A.len) end(e, b, A); }
      if (e.w > 180 && b.a !== "ram") d.move(e, b, D);           // the big ones keep drifting while they fire
    } else { d.move(e, b, D); if (--b.cd <= 0) { const k = pick(e, b, d, D); if (k && may(e)) { b.a = k; b.t = 0; b.last = k; S.atk[k] = (S.atk[k] || 0) + 1; } else b.cd = 8; } }
    if (e._hunt) { ACT.drive(e); return; } if (A2.calm(e)) return;
    apart(e); if (!e._free) { const fr = 0.93, m = e.speed * 1.12 * e._fast, v = Math.hypot(e.vx, e.vy); e.vx *= fr; e.vy *= fr; if (v > m) { const k = 1 - (1 - m / v) * 0.25; e.vx *= k; e.vy *= k; } } else if (!b.a) { e.vx *= 0.96; e.vy *= 0.96; if (Math.hypot(e.vx, e.vy) < e.speed * 1.5) e._free = false; } else if (b.a && b.t >= 48) e._free = false;
    e.x += e.vx; e.y += e.vy; const W = window.quadW, H = window.quadH; e.x = clamp(e.x, 0, W - e.w); e.y = clamp(e.y, 0, H - e.h); TER.push(e);
  }
  function end(e, b, A) { b.cds[b.a] = A.cd || 0; b.a = null; b.line = null; e._tgActive = 0; const c = B[e.type].cd; b.cd = rnd(c[0], c[1]) / heat() * (e._boss ? 0.9 : 1) * (b.ph > 1 ? 1.1 - 0.15 * b.ph : 1); if (e.type === "Dreadnaught") b.eyes = null; }
  const SIG = { Dreadnaught: ["", "slam", "inhale", "heart"], Prometheus: ["", "fence", "snatch", "storm"] };
  function pick(e, b, d, D) { const o = Object.keys(d.atks).filter(k => { const A = d.atks[k]; return !(b.cds[k] > 0) && (!A.need || A.need(e)) && (!A.near || D.d < A.near); }); if (!o.length) return null; if (SIG[e.type]) { const sig = SIG[e.type][b.ph]; if (o.includes(sig) && (DRD.owes(e) || b.last !== sig && Math.random() < 0.65)) return sig; }      // the trick of the phase comes up often
    const near = o.filter(k => d.atks[k].near && d.atks[k].near < 400); if (near.length) return near[0]; const n = o.filter(k => k !== b.last), l = n.length ? n : o; return l[Math.random() * l.length | 0]; }
  function onPart(e, q) { const b = e._fb; if (!b) return; if (q.job === "none" || q.job === "gun" || q.job === "nose") { e.vx += rnd(-3, 3) * (120 / Math.max(60, e.w)); e.vy += rnd(-3, 3) * (120 / Math.max(60, e.w)); } }
  function sweep() { for (const k of ["rings", "marks", "beams", "links"]) S[k].length = 0; }
  function reset() { for (const k of ["rings", "marks", "beams", "links"]) S[k].length = 0; S.atk = {}; S.shots = S.swats = S.drones = 0; S.phase = 0; KIT.reset(); }

  // ── Warnings and effects, under and over the ships ─────────
  function draw(c) {
    c.save(); c.lineCap = "round"; const hot = "lighter", t = frameCount;
    for (const l of S.links) { const x1 = ex(l.e), y1 = ey(l.e), x2 = ex(l.m), y2 = ey(l.m), mx = (x1 + x2) / 2 + Math.sin(t * 0.07) * 24, my = (y1 + y2) / 2 + Math.cos(t * 0.09) * 24; c.globalCompositeOperation = hot; for (const [w, a, col] of [[12, 0.16, "#3aff9a"], [4, 0.5, "#5affb0"], [1.4, 0.95, "#eafff4"]]) { c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w * l.n * 0.6; c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(mx, my, x2, y2); c.stroke(); } c.globalCompositeOperation = "source-over"; }
    for (const e of enemies) {
      const b = e._fb; if (!b || e.dead) continue; if (e.type === "Prometheus" && b.gt % 34 > 18 && b.a !== "skull") { c.globalCompositeOperation = hot; for (const q of KIT.live(e, "gun")) { const w = partAt(e, q.id); LOOK.light(c, w.x, w.y, 6 + (b.gt % 34 - 18) * 1.6, "#ff5a4a", 0.8); } c.globalCompositeOperation = "source-over"; }
      if (!b.a) continue; const x = ex(e), y = ey(e);
      if (b.a === "ram" && b.t < 26 || b.a === "rush" && b.t < 34) { const k = b.t / 26, a = b.a === "rush" ? e.rotation : b.a === "ram" ? angOf(e, b) : 0; c.globalAlpha = 0.15 + 0.5 * k; c.strokeStyle = "#ff5a4a"; c.lineWidth = Math.min(e.w, e.h) * 0.5 * (1 - k * 0.6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 250, y + Math.sin(a) * 250); c.stroke(); }
      if (b.line) { const L = b.line, x2 = L.x + Math.cos(L.a) * L.R, y2 = L.y + Math.sin(L.a) * L.R; c.globalAlpha = L.lock ? 0.95 : 0.25 + 0.4 * L.k; c.strokeStyle = L.lock ? "#ffffff" : tone(e); c.lineWidth = L.lock ? 2.4 : 1.2; if (!L.lock) c.setLineDash([14, 10]); c.beginPath(); c.moveTo(L.x, L.y); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]); if (L.lock) { c.globalAlpha = 0.25; c.strokeStyle = tone(e); c.lineWidth = 16; c.stroke(); } }
      if (b.a === "blink" && b.t < 60 && b.bx) { const k = Math.min(1, b.t / 40); c.globalAlpha = 0.25 + 0.6 * k; c.strokeStyle = "#00ffc0"; c.lineWidth = 2; c.setLineDash([6, 7]); c.lineDashOffset = -t; c.beginPath(); c.arc(b.bx, b.by, 60 - 26 * k, 0, 6.2832); c.stroke(); c.setLineDash([]); }
      if ((b.a === "ring" || b.a === "howl") && b.t < 56) { const k = b.t / 56; c.globalAlpha = 0.2 + 0.5 * k; c.strokeStyle = "#ffe14a"; c.lineWidth = 2 + 3 * k; c.beginPath(); c.arc(x, y, e.w * (0.9 - 0.4 * k), 0, 6.2832); c.stroke(); }
      if (b.a === "claws" && b.t < 44) { const k = Math.min(1, b.t / 34), f = b.t >= 34, two = KIT.count(e, "claw") === 2, off = two ? 0 : KIT.has(e, "claw") ? 0.5 : -0.5, w = two ? 0.95 : 0.57; c.globalAlpha = f ? 0.5 : 0.1 + 0.16 * k; c.fillStyle = f ? "#fff0d0" : "#ff6a3a"; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 275, e.rotation + off - w, e.rotation + off + w); c.closePath(); c.fill(); c.globalAlpha = 0.7 * k; c.strokeStyle = "#ffd27a"; c.lineWidth = 2; c.stroke(); }
    }
    for (const q of S.rings) { const f = 1 - q.r / q.R; c.globalCompositeOperation = hot; for (const [w, a, col] of q.e && ASC[q.e.type] ? [[22, 0.22, "#00c49a"], [8, 0.55, "#00ffc0"], [2.4, 0.95, "#e0fff6"]] : [[22, 0.22, "#ff9a2e"], [8, 0.55, "#ffc24a"], [2.4, 0.95, "#fff6d8"]]) { c.globalAlpha = a * Math.min(1, f * 3 + 0.15); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.2832); c.stroke(); } c.globalCompositeOperation = "source-over"; }
    for (const m of S.marks) { const k = 1 - m.t / m.T, claw = m.kind === "claw", col = claw ? "#ffdf9a" : m.kind === "bolt" ? "#bfe0ff" : "#ff8a3a"; c.globalAlpha = 0.10 + 0.16 * k; c.fillStyle = col; c.beginPath(); c.arc(m.x, m.y, m.r * k, 0, 6.2832); c.fill(); c.globalAlpha = 0.85; c.strokeStyle = k > 0.75 ? "#fff" : col; c.lineWidth = 2; c.beginPath(); c.arc(m.x, m.y, m.r, 0, 6.2832); c.stroke();
      if (m.kind === "bolt" || m.arm) continue; const sx = m.x0 + (m.x - m.x0) * k, sy = m.y0 + (m.y - m.y0) * k - Math.sin(k * Math.PI) * 70; c.globalAlpha = 1; c.globalCompositeOperation = hot; LOOK.light(c, sx, sy, claw ? 34 : 18, col, 0.9); c.globalCompositeOperation = "source-over"; c.fillStyle = "#fff6e0"; c.beginPath(); c.arc(sx, sy, claw ? 10 : 5, 0, 6.2832); c.fill(); }
    for (const q of S.beams) { if (q.x === undefined) continue; const x2 = q.x + Math.cos(q.a) * q.L, y2 = q.y + Math.sin(q.a) * q.L, on = q.t >= q.wind; if (!on) { const k = q.t / q.wind; c.globalAlpha = 0.25 + 0.5 * k; c.strokeStyle = "#ff5a3a"; c.lineWidth = 1.5; c.setLineDash([16, 12]); for (const a of [q.a0, q.a1]) { c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + Math.cos(a) * 1300, q.y + Math.sin(a) * 1300); c.stroke(); } c.setLineDash([]); c.globalAlpha = 0.07 * k; c.fillStyle = "#ff5a3a"; c.beginPath(); c.moveTo(q.x, q.y); c.arc(q.x, q.y, 1300, Math.min(q.a0, q.a1), Math.max(q.a0, q.a1)); c.closePath(); c.fill(); c.globalCompositeOperation = hot; LOOK.light(c, q.x, q.y, 14 + 40 * k, "#ff5a2a", 0.9); c.globalCompositeOperation = "source-over"; }
      else { c.globalCompositeOperation = hot; const p = 1 + 0.15 * Math.sin(t * 0.9); for (const [w, a, col] of [[q.w * 5, 0.22, "#ff2a1a"], [q.w * 2.4, 0.6, "#ff6a3a"], [q.w * 0.9, 1, "#fff0e0"]]) { c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w * p; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(x2, y2); c.stroke(); } LOOK.light(c, x2, y2, 46, "#ff7a3a", 0.9); c.globalCompositeOperation = "source-over"; } }
    c.restore(); KIT.drawGibs(c);
  }
  const angOf = (e, b) => (typeof b.a2 === "number" ? b.a2 : e.rotation);
  // ships that only exist in Story Mode (createEnemyObject asks here). 
  const EXTRA = {
    Echo: { hp: 7800, shields: 2600, armor: 100, speed: 6, score: 0, fireRate: 60, weaponType: "laser_repeater", weaponSize: 3, armorType: "medium", size: 2, image: "Comet.png", color: "#ff4a62" },
    Ghost: { hp: 1500, shields: 900, armor: 100, speed: 3.1, score: 900, fireRate: 60, weaponType: "laser_repeater", weaponSize: 3, armorType: "medium", size: 2, image: "Ghost.png", color: "#00ffc0" },
    Spectre: { hp: 26000, shields: 16000, armor: 200, speed: 0.55, score: 12000, fireRate: 60, weaponType: "laser_repeater", weaponSize: 5, armorType: "supercapital", size: 10, image: "Spectre.png", color: "#00ffc0" },
    Turret: { hp: 520, shields: 0, armor: 120, speed: 0.6, score: 200, fireRate: 90, weaponType: "laser_repeater", weaponSize: 3, armorType: "medium", size: 2, image: "code:turret", color: "#ff8844" },
    // Act 2, the Sun Eater (eater.js)
    Tanker: { hp: 2600, shields: 0, armor: 120, speed: 3, score: 700, fireRate: 60, weaponType: "laser_repeater", weaponSize: 3, armorType: "medium", size: 5, image: "code:tanker", color: "#ffb04a" },
    Anchor: { hp: 11000, shields: 0, armor: 200, speed: 0.1, score: 5000, fireRate: 60, weaponType: "laser_repeater", weaponSize: 5, armorType: "capital", size: 8, image: "code:anchor", color: "#ffb04a" },
    Core: { hp: 9500, shields: 0, armor: 160, speed: 0.1, score: 5000, fireRate: 60, weaponType: "laser_repeater", weaponSize: 5, armorType: "capital", size: 8, image: "code:core", color: "#ffd27a" } };
  function paint() {
    imgCache["code:turret"] = imgCache["code:turret"] || getImage("Turret3D.webp"); for (const n of ["Tanker", "Anchor", "Core"]) imgCache["code:" + n.toLowerCase()] = imgCache["code:" + n.toLowerCase()] || getImage(n + "3D.webp");      // modelled with the rest (gear.js)
  }
  return { T, S, B, EXTRA, ASC, absorb, paint, wants, attach, tick, air, draw, onPart, snipe, reach, reset, sweep, seen, may, phase, swat, hurtPlayer, shot, missile, ring, mark, drone, end };
})();
