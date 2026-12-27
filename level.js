// level.js - Story Mode survival level, checkpoints and grading (rework step R4, V1.12.4). Module LV.
//
// R4's test level, until real handcrafted levels arrive in R5: six groups of ships arrive over three minutes
// of script time, then the Dominion. The level ends when the Dominion dies, and is graded on time, kills and style.
//   - The script clock only runs while the level is live; when the field is empty it skips ahead to just
//     before the next group, so a fast player really does finish sooner. That is what the time grade measures.
//   - A checkpoint is saved whenever a group has been cleared. Dying sends you back to the last one: the ships
//     since then are gone and come back on the script, kills and style roll back to what they were, the run
//     clock keeps running, the death is counted and P rank is lost. This version is harsh: the checkpoint is
//     used up (the next death goes one further back, down to the start), and the live style meter and
//     momentum are lost.
//   - Grades are D C B A S for time, kills and style. P rank is S in all three with no deaths.
// Every threshold below is a placeholder, tuned by feel later.
//
// R5 (V1.12.5) adds handcrafted LINEAR levels next to the survival test. A level is a plain data file in levels/
// (see levels/l01.js): world size, start, exit gate, environment (parallax nebulae and planets, asteroid fields),
// encounters placed in world coordinates and the rank thresholds. Encounters wake when you fly into their trigger
// radius, so ships that are far away do not exist (that is the culling); parallax layers, rocks and the gate
// are only drawn when on screen. A cleared encounter saves a checkpoint, and the gate opens when all are cleared.
// Story save version 3 (localStorage gh_story_v3) starts clean and holds each level's best rank and the P-style points.
const LV = (function () {
  "use strict";

  const L = {
    id: "survival-1", name: "SURVIVAL TEST",
    length: 10800,                       // script frames before the Dominion arrives (3 minutes)
    lull: 300,                           // when the field is empty, the script jumps to this many frames before the next event
    groups: [
      { t: 120,  list: [["Raptor", 3]] },
      { t: 1500, list: [["Raptor", 2], ["Sprite", 2]] },
      { t: 3000, list: [["Rouge", 1], ["Sprite", 3]] },
      { t: 5000, list: [["Rouge", 2], ["Raptor", 2]] },
      { t: 7000, list: [["Corsair", 1], ["Sprite", 2], ["Raptor", 2]] },
      { t: 9000, list: [["Healer", 1], ["Sprite", 3], ["Raptor", 1]] },
    ],
    boss: { t: 10800, type: "Dominion", escort: [["Healer", 1]] },   // the Healer re-plates the Dominion: kill it first, or strip the plates again
    // best grade first. time is in frames of run clock (lower is better), kills is a fraction, style is points earned.
    time:  { S: 12600, A: 16200, B: 19800, C: 25200 },
    kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 },
    style: { S: 6000, A: 4000, B: 2500, C: 1200 },
  };
  let CUR = L;                                          // the level being played: the survival test or a linear level from GH_LEVELS
  const defs = () => window.GH_LEVELS || {};
  const lin = () => CUR.kind === "linear";
  const ORDER = ["D", "C", "B", "A", "S"];
  const COL = { D: "#8a97a6", C: "#9fe8ff", B: "#7dff8a", A: "#ffe14a", S: "#ff9a2e", P: "#ff3df0" };

  const S = { on: false, hero: "Comet", clock: 0, scriptT: 0, next: 0, boss: false, kills: 0, total: 0, deaths: 0, cps: [], cpCount: 0, cpFlash: 0, done: false, endT: 0, shown: false, result: null, spawnedSinceCp: 0 };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const active = () => S.on && window.gameMode === "story";

  // which fights count right now: some belong to one side of a choice (on), some are only in the way (run), one is a scene (act)
  const encs = () => CUR.encounters.filter(en => !en.on || en.on === ACT.S.branch), real = () => encs().filter(en => !en.run && !en.act);
  function recount() { S.total = totalEnemies(); }
  function totalEnemies() { if (lin()) { let n = 0; for (const en of real()) for (const w of wavesOf(en)) n += w.length; return n; } let n = 1; for (const g of L.groups) for (const [, c] of g.list) n += c; for (const [, c] of L.boss.escort || []) n += c; return n; }
  function begin(hero, key) {
    close();
    CUR = key && defs()[key] ? defs()[key] : L; S.key = CUR === L ? "level" : key;
    Object.assign(S, { on: true, hero, clock: 0, scriptT: 0, next: 0, boss: false, kills: 0, total: totalEnemies(), deaths: 0, cps: [], cpCount: 0, cpFlash: 0, done: false, endT: 0, shown: false, result: null, spawnedSinceCp: 0, enc: {}, wave: {}, calm: 0, gate: false, saved: null });
    SNF.begin(); if (CUR.skin) { player.img = getImage(SHIPS[CUR.skin].image); player._skin = CUR.skin; } SIM.begin(CUR); JOB.begin(); MID.begin(); RIV.begin(); BOX.begin(CUR === L ? null : key); DARE.begin(CUR === L ? null : key);
    if (lin()) { player.x = CUR.start.x - player.w / 2; player.y = CUR.start.y - player.h / 2; TER.load(CUR); ART.forget(8); if (CUR.env && CUR.env.planets) ready(S.key); buildRocks(); S.rockHits = 0; ART.bakeAll(rocks.filter(k => !k.tall), CUR.start.x, CUR.start.y, S.key); TER.tops(rocks.filter(k => k.tall), CUR.start.x, CUR.start.y); if (TER.kind() === "atmo") TER.cloudArt(); for (const p of (CUR.env && CUR.env.planets) || []) { if (p.dim === undefined) p.dim = 0.5; ART.planet(p); } }      // paint everything now, not in the middle of a fight
    else { rocks = []; TER.load(null); }
    S.start = { x: player.x, y: player.y };
    for (const [t, x, y, o] of (lin() && CUR.allies) || []) WING.spawn(t, x, y, o); HX.escort(); if (lin()) ACT.begin(S.key); A2.begin(); EAT.begin(); A3.begin(); S.wing0 = WING.pack();
  }
  function close() {
    RIV.keep(); SNF.close(); A2.close(); EAT.close(); A3.close(); S.on = false; ACT.close(); SIM.close(); TER.load(null); if (S.key) CUR = L; S.done = false; S.shown = false;
    const el = document.getElementById("lvEnd"); if (el) el.remove();
    if (_key) { document.removeEventListener("keydown", _key, true); _key = null; }
  }

  // ── Grades ─────────────────────────────────────────────────
  function gradeOf(kind, v) {
    const t = CUR[kind];
    if (kind === "time") return v <= t.S ? "S" : v <= t.A ? "A" : v <= t.B ? "B" : v <= t.C ? "C" : "D";
    return v >= t.S ? "S" : v >= t.A ? "A" : v >= t.B ? "B" : v >= t.C ? "C" : "D";
  }
  function result() {
    const timeV = S.clock, killV = S.total ? S.kills / S.total : 0, styV = STY.S.earned;
    const g = { time: gradeOf("time", timeV), kills: gradeOf("kills", killV), style: gradeOf("style", styV) };
    const avg = Math.round((ORDER.indexOf(g.time) + ORDER.indexOf(g.kills) + ORDER.indexOf(g.style)) / 3);
    const allS = g.time === "S" && g.kills === "S" && g.style === "S";
    return { grades: g, overall: ORDER[avg], p: allS && S.deaths === 0 && !DUO.S.saves, deaths: S.deaths, saved: DUO.S.saves, time: timeV, kills: S.kills, total: S.total, killFrac: killV, style: styV };
  }

  // ── Spawning ───────────────────────────────────────────────
  function spawnShip(type, boss) {
    if (!player) return null;
    const a = rnd(0, 6.2832), d = rnd(760, 980);
    let x = player.x + player.w / 2 + Math.cos(a) * d, y = player.y + player.h / 2 + Math.sin(a) * d;
    const e = ST.spawnAt(type, x, y); if (!e) return null;
    e.x = Math.max(20, Math.min(window.quadW - e.w - 20, x - e.w / 2)); e.y = Math.max(20, Math.min(window.quadH - e.h - 20, y - e.h / 2));
    e._lv = true; if (boss) e._boss = true;
    return e;
  }
  const alive = () => { let n = 0; for (const e of enemies) if (e._lv && !e.dead) n++; return n; };
  function nextT() { return S.next < L.groups.length ? L.groups[S.next].t : S.boss ? Infinity : L.boss.t; }

  // ── Per logic step ─────────────────────────────────────────
  function update() {
    if (!active() || S.done) { if (S.done && S.endT > 0 && --S.endT === 0) showEnd(); return; }
    if (lin()) return updateLinear();
    if (S.cpFlash > 0) S.cpFlash--;
    if (player && player.dead) return;
    S.clock++;
    if (ST.S.deadT > 0) return;                       // the script waits while you are down; the clock does not
    S.scriptT++;
    const n = alive();
    if (n === 0 && !S.boss) {                         // empty field: a group has been cleared, or nothing has come yet
      if (S.spawnedSinceCp > 0) saveCheckpoint();
      const gap = nextT() - S.scriptT;
      if (gap > L.lull) S.scriptT += gap - L.lull;
    }
    if (!S.boss) {
      while (S.next < L.groups.length && S.scriptT >= L.groups[S.next].t) {
        for (const [type, c] of L.groups[S.next].list) for (let i = 0; i < c; i++) spawnShip(type, false);
        S.next++; S.spawnedSinceCp++;
        FX.label(player.x + player.w / 2, player.y - 30, "GROUP " + S.next, "#9fb4c8", 12, 50);
      }
      if (S.next >= L.groups.length && S.scriptT >= L.boss.t) {
        S.boss = true; spawnShip(L.boss.type, true); for (const [type, c] of L.boss.escort || []) for (let i = 0; i < c; i++) spawnShip(type, false); S.spawnedSinceCp++;
        FX.label(player.x + player.w / 2, player.y - 30, "DOMINION", "#ff4d6e", 16, 90); ST.buzz(80, "boss");
      }
    }
  }
  // ── Linear levels ──────────────────────────────────────────
  const live = (id) => { let n = 0; for (const e of enemies) if (e._lv && !e.dead && e._enc === id) n++; return n; };
  const pcx = () => player.x + player.w / 2, pcy = () => player.y + player.h / 2;
  const wavesOf = (en) => en.waves || (en.spawns ? [en.spawns] : []);              // an encounter is one group (spawns) or several that come one after another (waves)
  function wake(en, n) {
    const list = wavesOf(en)[n || 0]; S.enc[en.id] = en.run ? 2 : 1; S.wave[en.id] = n || 0; S.calm = 0;
    for (const [type, x, y, o] of list) {
      const e = ST.spawnAt(type, x, y); if (!e) continue;
      e.x = Math.max(20, Math.min(window.quadW - e.w - 20, x - e.w / 2)); e.y = Math.max(20, Math.min(window.quadH - e.h - 20, y - e.h / 2));
      if (en.run) e._opt = true; else e._lv = true; e._enc = en.id; if (en.raid) e._raid = true; if (o) { if (o.set) Object.assign(e, o.set); if (o.boss) e._boss = true; if (o.name) e._name = o.name; if (o.hp) { e.hp = e.maxHp = Math.round(e.maxHp * o.hp); } if (o.size) { e.w = Math.round(e.w * o.size); e.h = Math.round(e.h * o.size); e.x = x - e.w / 2; e.y = y - e.h / 2; } }
      LOOK.warp(e);
    }
    if (n && MID.is(en)) return; if (n) { FX.label(pcx(), player.y - 30, "WAVE " + (n + 1) + " OF " + wavesOf(en).length, "#ffb04a", 13, 60); return; }
    for (const [t, x, y, o] of en.allies || []) WING.spawn(t, x, y, o);
    FX.label(pcx(), player.y - 30, en.name, en.boss ? "#ff4d6e" : "#9fb4c8", en.boss ? 16 : 12, en.boss ? 90 : 60);
    if (en.boss) ST.buzz(80, "boss");
  }
  function updateLinear() {
    if (S.cpFlash > 0) S.cpFlash--;
    if (player && player.dead) return;
    if (!SIM.teaching()) S.clock++; if (S.clock === 1 && !SIM.teaching() && !CUR.sim) SND.play("phase", { volume: 0.45, pitch: 0.8 });                            // lessons are not on the clock
    if (ST.S.deadT > 0) return;
    rockStep(); SIM.tick(); JOB.tick(); MID.tick(); DARE.step(); SNF.step(); A2.step(); EAT.step(); A3.step();
    ACT.tick(); let allClear = true;
    for (const en of encs()) {
      const st = S.enc[en.id] || 0;
      if (en.act) { if (st !== 2) allClear = false; continue; }      // act1.js says when
      if (en.job) {                                              // something to do, job.js
        if (st === 2) continue; allClear = false; if (en.after && S.enc[en.after] !== 2) continue;
        if (st === 0) { if (Math.hypot(pcx() - en.at.x, pcy() - en.at.y) <= en.r) JOB.start(en); } else if (JOB.step(en)) { S.enc[en.id] = 2; if (en.checkpoint) saveCheckpoint(); } continue;
      }
      if (st === 0) {
        if (!en.run) allClear = false; if (en.after && [].concat(en.after).some(q => S.enc[q] !== 2)) continue;
        if (Math.hypot(pcx() - en.at.x, pcy() - en.at.y) <= en.r) wake(en);
      } else if (st === 1) {
        allClear = false;
        const l = live(en.id), w = S.wave[en.id] | 0; if (l <= (en.rush === undefined ? 1 : en.rush) && w + 1 < wavesOf(en).length) { if (++S.calm > 40) wake(en, w + 1); }
        else if (l === 0) { S.enc[en.id] = 2; if (en.checkpoint) saveCheckpoint(); }
      }
    }
    if (CUR.arena) { if (allClear && !S.done) finish(); return; }      // no gate: it is over when the last one is
    if (allClear && !S.gate) { S.gate = true; FX.label(CUR.exit.x, CUR.exit.y - CUR.exit.r - 30, "GATE OPEN", "#7dff8a", 16, 90); ST.buzz(40, "gate"); }
    if (S.gate && !S.done && Math.hypot(pcx() - CUR.exit.x, pcy() - CUR.exit.y) <= CUR.exit.r && !ACT.outro()) finish();
  }
  // asteroid fields: deterministic rocks from each field's seed, so a retry is the same level
  let rocks = [];
  // everything a mission shows is fetched while you look at it on the map: its worlds, its rocks, its walls and the rooms of its scenes
  // and its rocks, while you look at it on the map
  function early(k) { const L = GH_LEVELS[k]; if (!L || active() || !L.start) return; const l = rocksOf(L); MID.stones(l, L); ART.bakeAll(l.filter(q => !q.tall), L.start.x, L.start.y, k, true); }
  function ready(k) { const L = GH_LEVELS[k]; if (!L) return; getImage("rock_ground.webp"); (L.env && L.env.planets || []).forEach((p, i) => { p.pic = getImage("planet_" + k + "_" + i + ".webp"); if (p.pic.decode) p.pic.decode().catch(() => {}); }); if (L.map && L.map.ground && L.map.ground.pic) getImage(L.map.ground.pic); if (L.map && L.map.carve) getImage("tiles_" + (L.map.look || "steel") + ".webp"); for (const id of [L.intro, L.outro]) if (window.GH_CUTS && GH_CUTS[id]) STG.need(GH_CUTS[id]); }
  // the rocks of a mission are the same every time, so they can be made before it starts
  function rocksOf(L) {
    const rocks = [], CUR = L;
    for (const f of (CUR.env && CUR.env.fields) || []) {
      let r = f.seed >>> 0; const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
      for (let i = 0; i < f.n; i++) {
        const a = rnd() * 6.2832, d = Math.sqrt(rnd()) * f.r, rad = 28 + rnd() * 70, pts = [];
        const nv = 8 + Math.floor(rnd() * 4); for (let k = 0; k < nv; k++) pts.push((0.78 + rnd() * 0.3) * rad);
        const q = rnd(), hot = q < (f.hot || 0), cry = !hot && q < (f.hot || 0) + (f.crystal || 0); if (cry) for (let k = 0; k < pts.length; k++) pts[k] *= 0.62;
        rocks.push({ x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d, r: cry ? rad * 0.62 : rad, pts, rot: rnd() * 6.28, pal: hot ? "hot" : cry ? "crystal" : f.pal || (CUR.env && CUR.env.rock), hot, cry, hp: 60 + rad * 1.2, drift: f.drift, tall: f.tall, f, cd: 0 });
      }
    }
    return rocks;
  }
  function buildRocks() { rocks = rocksOf(CUR); rocks.forEach((k, i) => { k._n = i; }); MID.stones(rocks, CUR); }
  // ── Rocks that do something ──
  // hot: full of fuel. Any shot sets it off and everything near it pays, you too. crystal: bends a hitscan to the nearest ship like a ball does, then goes dark for a while
  function heatRock(k, dmg, mine) { if (k.dead) return; k.hp -= dmg; k.lit = 14; if (k.hp <= 0) blow(k, mine); }
  function blow(k, mine) {
    if (k.dead) return; k.dead = true; ELD.heat(k.x, k.y, 160); const R = 120 + k.r * 1.1; rocks = rocks.filter(q => q !== k); S.blown = (S.blown || 0) + 1; LOOK.explode(k.x, k.y, R * 1.5, 0, 0); SND.play("boom", { x: k.x }); addShake(4);
    const w = player.weaponStats || {}; for (const e of enemies.slice()) { if (e.dead) continue; const d = Math.hypot(e.x + e.w / 2 - k.x, e.y + e.h / 2 - k.y) - Math.min(e.w, e.h) * 0.4; if (d > R) continue; const a = Math.atan2(e.y + e.h / 2 - k.y, e.x + e.w / 2 - k.x); GN.K.strike(e, e.x + e.w / 2 - Math.cos(a) * e.w * 0.3, e.y + e.h / 2 - Math.sin(a) * e.w * 0.3, a, (w.damage || 40) * 5 * (1 - Math.max(0, d) / R * 0.5), 30, "ballistic", 7, "#ffb04a", { _gn: "ray", _boom: true }); e.vx = (e.vx || 0) + Math.cos(a) * 5; e.vy = (e.vy || 0) + Math.sin(a) * 5; if (mine) STY.feed("overload", 30); }
    const d = Math.hypot(pcx() - k.x, pcy() - k.y); if (d < R && !(player.dodgeIFrames > 0)) applyDamage(player, { damage: 0.12 * ((player.maxHp || 0) + (player.maxShields || 0) + (player.maxArmor || 0)), category: "ballistic", weaponSize: 5, penetration: 10, x: pcx(), y: pcy() });
    for (const q of rocks) if (q.hot && !q.dead && Math.hypot(q.x - k.x, q.y - k.y) < R + q.r) q.fuse = 7 + Math.random() * 6 | 0;
  }
  function toysStep() {
    for (const k of rocks.slice()) { if (k.fuse > 0 && --k.fuse === 0) { blow(k, true); continue; } if (k.lit > 0) k.lit--; if (k.cd > 0) k.cd--; if (k.spin) k.rot += k.spin;
      if (k.drift) { k.x += k.drift[0]; k.y += k.drift[1]; const f = k.f; if (k.y > f.y + f.r) k.y -= f.r * 2; else if (k.y < f.y - f.r) k.y += f.r * 2; if (k.x > f.x + f.r) k.x -= f.r * 2; else if (k.x < f.x - f.r) k.x += f.r * 2; } }
  }
  function crystals() { const o = []; if (!active() || !lin()) return o; const c = ST.S.cam; for (const k of rocks) if (k.cry && k.cd <= 0 && Math.abs(k.x - c.x) < 900 && Math.abs(k.y - c.y) < 600) { k.node = k.node || { _isCrys: true, k }; const n = k.node; n.x = k.x - k.r; n.y = k.y - k.r; n.w = n.h = k.r * 2; n.r = k.r * 0.95; o.push(n); } return o; }
  function struck(k) { k.cd = 150; k.lit = 14; S.bends = (S.bends || 0) + 1; FX.ring("ring", k.x, k.y, k.r * 0.5, k.r * 2.2, 14, "#9fe8ff", 1, 3); FX.label(k.x, k.y - k.r - 8, "CRYSTAL", "#9fe8ff", 11, 34); SND.play("catch", { x: k.x }); }
  // a hitscan line sets off the hot rocks it crosses
  function shootLine(x1, y1, x2, y2, dmg) { ELD.line(x1, y1, x2, y2); A3.line(x1, y1, x2, y2); if (!active() || !rocks.length) return; const L = Math.hypot(x2 - x1, y2 - y1) || 1, c = (x2 - x1) / L, s = (y2 - y1) / L; for (const k of rocks.slice()) { if (!k.hot) continue; const dx = k.x - x1, dy = k.y - y1, p = dx * c + dy * s; if (p > 0 && p < L + k.r && Math.abs(-dx * s + dy * c) < k.r) heatRock(k, dmg, true); } }
  // how far a straight line goes before a rock (not a crystal) or a wall stops it. soft = rocks do not stop it
  function block(x, y, a, R, soft) { if (!active() || !lin()) return R; const c = Math.cos(a), s = Math.sin(a); if (!soft) for (const k of rocks) { if (k.cry) continue; const dx = k.x - x, dy = k.y - y, p = dx * c + dy * s; if (p < 0 || p > R + k.r) continue; const q = Math.abs(-dx * s + dy * c), r = k.r * 0.86; if (q < r) { const h = p - Math.sqrt(r * r - q * q); if (h > 0) R = Math.min(R, h); } } return Math.min(R, TER.ray(x, y, a, R)); }
  // something solid for the hook to hold on to
  function anchorAt(x, y, pad) { if (!active() || !lin()) return null; let b = null, bd = pad; for (const k of rocks) { const d = Math.hypot(k.x - x, k.y - y) - k.r; if (d < bd) { bd = d; b = k; } } if (b) { b.ref = b.ref || { _anchor: true, k: b, dead: false }; const r = b.ref; r.dead = !!b.dead; r.x = b.x - b.r; r.y = b.y - b.r; r.w = r.h = b.r * 2; r.vx = r.vy = 0; return r; } return TER.anchorAt(x, y, pad); }
  function nearRocks(x, y, pad) { const out = []; for (const k of rocks) if (Math.abs(k.x - x) < k.r + pad && Math.abs(k.y - y) < k.r + pad) out.push(k); return out; }
  function rockStep() {
    TER.step();
    if (!rocks.length) return; toysStep();
    const px = pcx(), py = pcy(), pr = Math.min(player.w, player.h) * 0.5;
    for (const k of nearRocks(px, py, pr + 4)) {
      const dx = px - k.x, dy = py - k.y, d = Math.hypot(dx, dy) || 1, min = k.r * 0.9 + pr;
      if (d < min) {
        const nx = dx / d, ny = dy / d; player.x += nx * (min - d); player.y += ny * (min - d);
        const vn = player.vx * nx + player.vy * ny;
        if (vn < 0) { player.vx -= 1.6 * vn * nx; player.vy -= 1.6 * vn * ny; if (-vn > 2.5 && (S.rockCd | 0) <= 0) { S.rockCd = 20; S.rockHits++; ST.S.mom = Math.max(0, ST.S.mom - (-vn) * 3); FX.label(px, py - 20, "SCRAPE", "#c9b08a", 11, 30); ST.buzz(20, "scrape"); } }
      }
    }
    if (S.rockCd > 0) S.rockCd--;
    for (const e of enemies.concat(allies)) {
      if (e.dead || e.w > 400 || e._path) continue;                       // only small and mid ships are shoved; a capital ship ignores rocks
      const ex = e.x + e.w / 2, ey = e.y + e.h / 2, er = Math.min(e.w, e.h) * 0.45;
      for (const k of nearRocks(ex, ey, er + 4)) { const dx = ex - k.x, dy = ey - k.y, d = Math.hypot(dx, dy) || 1, min = k.r * 0.9 + er; if (d < min) { e.x += dx / d * (min - d); e.y += dy / d * (min - d); } }
    }
    for (const list of [playerBullets, enemyBullets]) for (const b of list) {
      if (b.dead || b._hitscan || b.hitscan) continue;
      const bx = b.x + (b.w || 0) / 2, by = b.y + (b.h || 0) / 2;
      for (const k of nearRocks(bx, by, 4)) if (Math.hypot(bx - k.x, by - k.y) < k.r * 0.85) { if (b._ball) { b.vx = b.vy = 0; } else { if (k.hot) heatRock(k, (b.damage || 0) + 5, list === playerBullets); b.dead = true; if (typeof FX.spark === "function") FX.spark(bx, by); } break; }
    }
  }
  function saveCheckpoint() {
    if (lin()) {
      HX.escort(); S.cps.push({ ev: EV.pack(), act: ACT.pack(), wing: WING.pack(), enc: Object.assign({}, S.enc), kills: S.kills, earned: STY.S.earned, x: player.x, y: player.y });
      S.cpCount++; S.cpFlash = 90;
      const c = { x: pcx(), y: pcy() };
      FX.ring("ring", c.x, c.y, player.w, player.w * 3, 22, "#7dff8a", 0.9, 3);
      ST.buzz(30, "checkpoint");
      return;
    }
    S.cps.push({ scriptT: S.scriptT, next: S.next, kills: S.kills, earned: STY.S.earned, x: player.x, y: player.y });
    S.cpCount++; S.cpFlash = 90; S.spawnedSinceCp = 0;
    const c = { x: player.x + player.w / 2, y: player.y + player.h / 2 };
    FX.ring("ring", c.x, c.y, player.w, player.w * 3, 22, "#7dff8a", 0.9, 3);
    ST.buzz(30, "checkpoint");
    player.hp = Math.min(player.maxHp, player.hp);                                // a checkpoint heals nothing: that stays a cost of dying
  }

  // ── Death and rollback ─────────────────────────────────────
  // Called from ST.respawn. Puts the level back to the last checkpoint and uses that checkpoint up.
  function rollback() {
    if (!active() || S.done) return null;
    S.deaths++; RIV.S.deaths++;
    if (lin()) {
      const cpl = S.cps.length ? S.cps.pop() : null;
      const stl = cpl || { enc: {}, kills: 0, earned: 0, x: S.start.x, y: S.start.y };
      S.enc = {}; for (const id of Object.keys(stl.enc)) if (stl.enc[id] === 2) S.enc[id] = 2;     // cleared ones stay cleared, the rest wake again when you come back
      S.kills = 0; for (const en of real()) if (S.enc[en.id] === 2) for (const w of wavesOf(en)) S.kills += w.length; S.wave = {}; S.calm = 0; S.gate = false;      // only what is really over counts: the rest you fight again
      STY.restore(stl.earned);
      EV.unpack(stl.ev); FOE.sweep(); enemies = [];                                                    // drones, summoned ships, rings and falling shells go too
      enemyBullets.length = 0; playerBullets.length = 0; debris.length = 0; _debrisArea = 0; WING.unpack(stl.wing || S.wing0); JOB.undo(); ACT.unpack(stl.act); recount(); player.x = stl.x; player.y = stl.y; SNF.restore(); A2.restore(); EAT.restore(); A3.restore();      // allies come back as they were at the checkpoint
      return { x: stl.x, y: stl.y };
    }
    const cp = S.cps.length ? S.cps.pop() : null;      // used up: the next death goes one further back
    const st = cp || { scriptT: 0, next: 0, kills: 0, earned: 0, x: S.start.x, y: S.start.y };
    S.scriptT = st.scriptT; S.next = st.next; S.kills = st.kills; S.boss = false; S.spawnedSinceCp = 0;
    STY.restore(st.earned);
    for (const e of enemies) if (e._lv) { e.dead = true; }
    enemies = enemies.filter(e => !e._lv);
    enemyBullets.length = 0; playerBullets.length = 0; debris.length = 0; _debrisArea = 0;
    return { x: st.x, y: st.y };
  }

  // ── Kills ──────────────────────────────────────────────────
  function onKill(e) {
    if (!active() || !e || !e._lv) return;
    S.kills++; if (e.type === "Echo") RIV.down(e);
    if (e._boss && !S.done && !lin()) finish();
  }
  function finish() {
    S.done = true; S.endT = 120; S.result = result();
    if (lin()) { if (!CUR.sim) LRN.keep(); JOB.keep(); RIV.keep(); DARE.finish(); S.saved = recordRun(CUR.id, S.result); }
    ST.buzz(120, "levelEnd");
  }
  const frozen = () => active() && S.done && S.shown;

  // ── End screen ─────────────────────────────────────────────
  let _key = null;
  const fmt = (f) => { const s = f / 60, m = Math.floor(s / 60); return m + ":" + (s - m * 60 < 9.995 ? "0" : "") + (s - m * 60).toFixed(2); };
  function showEnd() {
    if (S.shown) return; S.shown = true; TCH.releaseAll(); if (CUT.wants(CUR.outro)) { try { Input.releaseAll(); } catch (e) {} CUT.play(CUR.outro, card); } else card();      // the scene after it, the first time
  }
  function card() {
    const r = S.result || (S.result = result());
    try { Input.releaseAll(); } catch (e) {}
    let el = document.getElementById("lvEnd"); if (el) el.remove();
    el = document.createElement("div"); el.id = "lvEnd";
    el.className = "gh-endwrap"; el.setAttribute("data-gp-layer", "1");
    const nx = nextOf(S.key); el.innerHTML = UI.endCard(r, S.saved, CUR.name, nx);
    document.body.appendChild(el);
    const retry = () => { const h = S.hero, k = S.key || "level"; close(); ST.start(h, k); };
    const leave = () => { close(); ST.leave(); };
    document.getElementById("lvRetry").addEventListener("click", retry);
    document.getElementById("lvLeave").addEventListener("click", leave);
    const next = () => { close(); UI.fly(nx.id); }, nb = document.getElementById("lvNext"); if (nb) nb.addEventListener("click", next);
    try { (nb || document.getElementById("lvRetry")).focus({ preventScroll: true }); } catch (e) {}
    const t0 = performance.now(), go = nx ? next : retry;
    _key = (ev) => { if (ev.code === "Enter" || ev.code === "Space") { ev.preventDefault(); ev.stopPropagation(); if (ev.repeat || ev.code === "Space" && performance.now() - t0 < 700) return; const f = document.activeElement; if (f && f.id === "lvRetry") retry(); else if (f && f.id === "lvLeave") leave(); else go(); } else if (ev.code === "KeyR") { ev.preventDefault(); ev.stopPropagation(); retry(); } else if (ev.code === "Escape") { ev.preventDefault(); ev.stopPropagation(); leave(); } };
    document.addEventListener("keydown", _key, true);
  }

  // the level after this one, in the order they are played
  function nextOf(key) { const o = defs()[key]; if (!o || !o.order) return null; return Object.values(defs()).filter(l => (l.order || 0) > (o.order || 0)).sort((a, b) => a.order - b.order)[0] || null; }

  const drawHUD = (c2) => HUD.objective(c2);

  // objective line and an arrow to the next thing to do (screen space)
  function target() {
    if (LAB.S.mid && LAB.on()) return MID.target(LAB.S.mid);
    if (!lin()) { if (S.boss && !S.done) { const b = enemies.find(q => q._boss && !q.dead); return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2, t: "KILL THE " + b.type.toUpperCase() } : null; } return null; }
    const at = ACT.target() || SNF.target() || A2.target() || EAT.target() || A3.target(); if (at) return at;
    if (SIM.teaching()) return null; { const jt = JOB.target(); if (jt) return jt; } for (const en of encs()) if (!en.run && !en.act && (!S.enc[en.id] || S.enc[en.id] === 1)) { if (S.enc[en.id] === 1) { let e = null, n = 0, d = 1e9; for (const q of enemies) { if (!q._lv || q.dead || q._enc !== en.id) continue; n++; const v = q._boss ? -1 : Math.hypot(q.x - player.x, q.y - player.y); if (v < d) { d = v; e = q; } } return e ? { x: e.x + e.w / 2, y: e.y + e.h / 2, t: e._boss || en.id === "boss" ? (en.name ? "DEFEAT " + en.name : "DEFEAT IT") : (en.name ? en.name + "  \u00b7  " : "") + n + " LEFT" } : { x: en.at.x, y: en.at.y, t: en.name }; } return { x: en.at.x, y: en.at.y, t: en.job || en.name === "" ? "GO" : "ADVANCE" }; }
    if (CUR.arena) return null; return { x: CUR.exit.x, y: CUR.exit.y, t: S.gate ? "REACH THE GATE" : "CLEAR THE AREA" };
  }
  // ── Backdrop and world drawing (linear levels) ─────────────
  let _neb = null, _nebK = "", _nebN = 0;
  function drawBackdrop(c2) {                         // inside the screen transform, after the stars
    if (!active() || !lin() || !CUR.env) return;
    const cam = ST.S.cam, zt = cam.zt, e = CUR.env;
    // the coloured clouds are only a soft glow, so they are mixed on a small picture (a sixth of the size) and laid over the sky once, instead of painting the whole screen for each of them
    const Q = 6, w = Math.ceil(GAME_W / Q) + 1, h = Math.ceil(GAME_H / Q) + 1; let any = 0; if (e.nebula && e.nebula.length) {
      if (!_neb || _neb.width !== w || _neb.height !== h) { _neb = document.createElement("canvas"); _neb.width = w; _neb.height = h; _nebK = ""; } const key = S.key + (cam.x / 40 | 0) + "," + (cam.y / 40 | 0) + "," + zt.toFixed(2); if (key !== _nebK) { _nebK = key; const q = _neb.getContext("2d"); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, w, h); q.setTransform(1 / Q, 0, 0, 1 / Q, 0, 0); _nebN = 0;
        for (const n of e.nebula) {
          const sx = GAME_W / 2 + (n.x - cam.x) * n.par * zt, sy = GAME_H / 2 + (n.y - cam.y) * n.par * zt, r = n.r * zt * 0.6 + 60; if (sx + r < 0 || sx - r > GAME_W || sy + r < 0 || sy - r > GAME_H) continue; _nebN++;
          const g = q.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, "rgba(" + n.c + "," + n.a + ")"); g.addColorStop(1, "rgba(" + n.c + ",0)"); q.fillStyle = g; q.fillRect(sx - r, sy - r, r * 2, r * 2);
        } } any = _nebN;
    } if (any) { c2.imageSmoothingEnabled = true; c2.drawImage(_neb, 0, 0, w * Q, h * Q); }
    for (const p of e.planets || []) {
      const sx = GAME_W / 2 + (p.x - cam.x) * p.par * zt, sy = GAME_H / 2 + (p.y - cam.y) * p.par * zt, r = p.r * zt * 0.5;
      if (sx + r * 1.8 < 0 || sx - r * 1.8 > GAME_W || sy + r * 1.8 < 0 || sy - r * 1.8 > GAME_H) continue;
      if (p.dim === undefined) p.dim = 0.5;      // the ships in front have to stand out
      ART.drawPlanet(c2, p, sx, sy, r);
    }
    ACT.drawBack(c2); SNF.sun(c2, cam); EAT.sky(c2, cam); A3.sky(c2, cam);
  }
  function drawWorld(c2) {                            // inside the camera transform
    if (!active() || !lin()) return;
    const cam = ST.S.cam, vw = GAME_W / cam.zt / 2 + 150, vh = GAME_H / cam.zt / 2 + 150; S.drawn = 0; ART.step(); TER.paintSome(3); TER.draw(c2); JOB.drawWorld(c2); A2.under(c2); EAT.under(c2, cam); A3.under(c2);
    c2.save();
    const far = TER.on() && TER.kind() === "atmo" ? 1 / TER.T.ground : 1;      // a tower's foot can be in view while its top is not
    if (far > 1) rocks.sort((a, b) => Math.hypot(b.x - cam.x, b.y - cam.y) - Math.hypot(a.x - cam.x, a.y - cam.y));      // they lean away from you, so the near ones go on top
    for (const k of rocks) {
      if (Math.abs(k.x - cam.x) > vw * far + k.r || Math.abs(k.y - cam.y) > vh * far + k.r) continue;
      S.drawn++; if (k.tall) { TER.spire(c2, k); continue; }
      c2.save(); c2.translate(k.x, k.y); c2.rotate(k.rot); const cv = ART.rock(k);
      if (cv) { const al = k._at ? Math.min(1, (performance.now() - k._at) / 260) : 1; if (al < 1) c2.globalAlpha = al; else k._at = 0; c2.drawImage(cv, -k._q / 2, -k._q / 2, k._q, k._q); c2.globalAlpha = 1; }
      else if (!ART.busy()) { c2.beginPath(); for (let i = 0; i < k.pts.length; i++) { const a = i / k.pts.length * 6.2832; c2[i ? "lineTo" : "moveTo"](Math.cos(a) * k.pts[i], Math.sin(a) * k.pts[i]); } c2.closePath(); c2.fillStyle = "#4a4640"; c2.fill(); }
      c2.restore();
      if (k.hot || k.cry) { const on = k.lit > 0, p = 0.5 + 0.5 * Math.sin(frameCount * 0.07 + k.x); c2.globalCompositeOperation = "lighter"; LOOK.light(c2, k.x, k.y, k.r * (on ? 2 : 1.35), k.hot ? "#ff5a1a" : "#7fd8ff", k.hot ? 0.3 + 0.2 * p + (on ? 0.4 : 0) : k.cd > 0 ? 0.08 : 0.35 + 0.15 * p); c2.globalCompositeOperation = "source-over"; c2.globalAlpha = 1; }
    }
    SNF.draw(c2); const g = CUR.exit;
    if (!CUR.arena && Math.abs(g.x - cam.x) < vw + g.r && Math.abs(g.y - cam.y) < vh + g.r) {
      const pulse = 0.5 + 0.5 * Math.sin(frameCount * 0.08), col = S.gate ? "125,255,138" : "255,77,110";
      if (!GEAR.gate(c2, g.x, g.y, g.r, S.gate)) { c2.lineWidth = 8; c2.strokeStyle = "rgba(" + col + "," + (0.45 + pulse * 0.4) + ")"; c2.beginPath(); c2.arc(g.x, g.y, g.r, 0, 6.2832); c2.stroke(); }
      c2.fillStyle = "rgba(" + col + ",0.9)"; c2.font = "bold 22px monospace"; c2.textAlign = "center"; c2.fillText(S.gate ? "GATE" : "LOCKED", g.x, g.y + 8);
    }
    c2.restore();
  }

  // ── Story save, version 3 (starts clean) ───────────────────
  const SAVE_KEY = "gh_story_v3", SLOT_KEY = "gh_story_slot", SLOTS = 3;      // three stories. Slot 1 is the save everybody already had
  const slotKey = (n) => (n === 1 ? SAVE_KEY : SAVE_KEY + "_" + n);
  let _save = null, _slot = 1; try { _slot = Math.max(1, Math.min(SLOTS, +localStorage.getItem(SLOT_KEY) || 1)); } catch (e) {}
  function useSlot(n) { _slot = n; _save = null; try { localStorage.setItem(SLOT_KEY, n); } catch (e) {} return loadSave(); }
  function peek(n) { let d = null; if (n === _slot && _save) d = _save; else try { d = JSON.parse(localStorage.getItem(slotKey(n)) || "null"); } catch (e) {} return d && d.v === 3 && (d.begun || d.pts || Object.keys(d.levels || {}).length) ? d : null; }      // null = nothing in it yet
  function putSlot(n, d) { try { localStorage.setItem(slotKey(n), JSON.stringify(d)); } catch (e) { return false; } _save = null; useSlot(n); return true; }      // a story from another device (carry.js)
  function eraseSlot(n) { try { localStorage.removeItem(slotKey(n)); } catch (e) {} if (n === _slot) _save = null; }
  function loadSave() {
    if (_save) return _save;
    let d = null; try { d = JSON.parse(localStorage.getItem(slotKey(_slot)) || "null"); } catch (e) {}
    if (!d || d.v !== 3 || typeof d !== "object") d = { v: 3, pts: 0, levels: {} };
    d.levels = d.levels || {}; d.pts = +d.pts || 0; _save = d; return d;
  }
  function writeSave() { try { localStorage.setItem(slotKey(_slot), JSON.stringify(loadSave())); } catch (e) {} }
  const RANK_PTS = { D: 0, C: 1, B: 2, A: 4, S: 7, P: 12 };
  function recordRun(id, r) {
    const sv = loadSave(), rank = r.p ? "P" : r.overall, old = sv.levels[id], prev = old ? old.rank : null;
    const val = (k) => k ? (k === "P" ? 5 : ORDER.indexOf(k)) : -1;
    const gain = Math.max(0, (RANK_PTS[rank] || 0) - (prev ? RANK_PTS[prev] || 0 : 0));
    const best = old ? Object.assign({}, old) : { rank, time: r.time, kills: r.kills, style: Math.round(r.style) };
    const isBest = !old || val(rank) > val(prev);
    if (isBest) best.rank = rank;
    if (!old || r.time < best.time) best.time = r.time;
    if (!old || r.kills > best.kills) best.kills = r.kills;
    if (!old || r.style > best.style) best.style = Math.round(r.style);
    best.runs = ((old && old.runs) || 0) + 1;
    sv.levels[id] = best; sv.pts += gain; writeSave();
    refreshMenu();
    return { best, isBest: isBest && !!old, gain, pts: sv.pts };
  }
  // a story opens one mission at a time. Everything up to the one after the furthest you have beaten is open
  function isOpen(id) { const l = defs()[id]; if (!l) return true; if (l.secret) return l.after ? !!bestOf(l.after) : RIV.open(); if (bestOf(id)) return true; let far = 0; for (const q of Object.values(defs())) if (bestOf(q.id)) far = Math.max(far, q.order || 0); if ((l.order || 0) <= far && far <= 10) return true; if (l.order > 10) { const p = Object.values(defs()).find(q => q.order === l.order - 1); return !!p && !!bestOf(p.id) || id === "l14" && CUT.seen("sun_in"); } if (far > 10) return true; const nx = Object.values(defs()).filter(q => (q.order || 0) > far).sort((a, b) => a.order - b.order)[0]; return !!nx && nx.id === id; }
  function bestOf(id) { const o = loadSave().levels[id]; return o ? o.rank : null; }
  function wipeSave() { _save = { v: 3, pts: 0, levels: {} }; writeSave(); refreshMenu(); }
  function refreshMenu() { const m = document.getElementById("storyMenu"); if (typeof UI !== "undefined" && m && m.style.display !== "none") UI.hub(); }

  const has = (key) => !!(key && defs()[key]);
  const worldOf = (key) => has(key) ? defs()[key].world : null;

  function info() { return { on: S.on, clock: S.clock, scriptT: S.scriptT, next: S.next, boss: S.boss, kills: S.kills, total: S.total, deaths: S.deaths, cps: S.cps.length, cpCount: S.cpCount, done: S.done, shown: S.shown, alive: alive(), result: S.result, key: S.key, enc: S.enc, gate: S.gate, rocks: rocks.length, drawn: S.drawn, rockHits: S.rockHits }; }

  return { early, ready, live, wake, SLOTS, useSlot, peek, putSlot, eraseSlot, isOpen, slot: () => _slot, recount, L, S, ORDER, begin, close, update, rollback, onKill, finish, gradeOf, result, drawHUD, frozen, info, showEnd, on: active, saveCheckpoint, alive, fmt, has, worldOf, drawBackdrop, drawWorld, loadSave, writeSave, nextOf, wavesOf, block, anchorAt, crystals, struck, shootLine, blow, recordRun, bestOf, wipeSave, target, defs, cur: () => CUR, rocks: () => rocks, noRocks: () => { rocks = []; } };
})();
