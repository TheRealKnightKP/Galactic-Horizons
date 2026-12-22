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

  function totalEnemies() { if (lin()) { let n = 0; for (const en of CUR.encounters) n += en.spawns.length; return n; } let n = 1; for (const g of L.groups) for (const [, c] of g.list) n += c; for (const [, c] of L.boss.escort || []) n += c; return n; }
  function begin(hero, key) {
    close();
    CUR = key && defs()[key] ? defs()[key] : L; S.key = CUR === L ? "level" : key;
    Object.assign(S, { on: true, hero, clock: 0, scriptT: 0, next: 0, boss: false, kills: 0, total: totalEnemies(), deaths: 0, cps: [], cpCount: 0, cpFlash: 0, done: false, endT: 0, shown: false, result: null, spawnedSinceCp: 0, enc: {}, gate: false, saved: null });
    if (lin()) { player.x = CUR.start.x - player.w / 2; player.y = CUR.start.y - player.h / 2; buildRocks(); S.rockHits = 0; }
    else rocks = [];
    S.start = { x: player.x, y: player.y };
    for (const [t, x, y, o] of (lin() && CUR.allies) || []) WING.spawn(t, x, y, o); S.wing0 = WING.pack();
  }
  function close() {
    S.on = false; if (S.key) CUR = L; S.done = false; S.shown = false;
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
    return { grades: g, overall: ORDER[avg], p: allS && S.deaths === 0, deaths: S.deaths, time: timeV, kills: S.kills, total: S.total, killFrac: killV, style: styV };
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
  function wake(en) {
    S.enc[en.id] = 1;
    for (const [type, x, y, o] of en.spawns) {
      const e = ST.spawnAt(type, x, y); if (!e) continue;
      e.x = Math.max(20, Math.min(window.quadW - e.w - 20, x - e.w / 2)); e.y = Math.max(20, Math.min(window.quadH - e.h - 20, y - e.h / 2));
      e._lv = true; e._enc = en.id; if (o && o.boss) e._boss = true;
    }
    for (const [t, x, y, o] of en.allies || []) WING.spawn(t, x, y, o);
    FX.label(pcx(), player.y - 30, en.name, en.boss ? "#ff4d6e" : "#9fb4c8", en.boss ? 16 : 12, en.boss ? 90 : 60);
    if (en.boss) ST.buzz(80, "boss");
  }
  function updateLinear() {
    if (S.cpFlash > 0) S.cpFlash--;
    if (player && player.dead) return;
    S.clock++;
    if (ST.S.deadT > 0) return;
    rockStep();
    let allClear = true;
    for (const en of CUR.encounters) {
      const st = S.enc[en.id] || 0;
      if (st === 0) {
        allClear = false;
        if (Math.hypot(pcx() - en.at.x, pcy() - en.at.y) <= en.r) wake(en);
      } else if (st === 1) {
        allClear = false;
        if (live(en.id) === 0) { S.enc[en.id] = 2; if (en.checkpoint) saveCheckpoint(); }
      }
    }
    if (allClear && !S.gate) { S.gate = true; FX.label(CUR.exit.x, CUR.exit.y - CUR.exit.r - 30, "GATE OPEN", "#7dff8a", 16, 90); ST.buzz(40, "gate"); }
    if (S.gate && !S.done && Math.hypot(pcx() - CUR.exit.x, pcy() - CUR.exit.y) <= CUR.exit.r) finish();
  }
  // asteroid fields: deterministic rocks from each field's seed, so a retry is the same level
  let rocks = [];
  function buildRocks() {
    rocks = [];
    for (const f of (CUR.env && CUR.env.fields) || []) {
      let r = f.seed >>> 0; const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
      for (let i = 0; i < f.n; i++) {
        const a = rnd() * 6.2832, d = Math.sqrt(rnd()) * f.r, rad = 28 + rnd() * 70, pts = [];
        const nv = 8 + Math.floor(rnd() * 4); for (let k = 0; k < nv; k++) pts.push((0.78 + rnd() * 0.3) * rad);
        rocks.push({ x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d, r: rad, pts, rot: rnd() * 6.28 });
      }
    }
  }
  function nearRocks(x, y, pad) { const out = []; for (const k of rocks) if (Math.abs(k.x - x) < k.r + pad && Math.abs(k.y - y) < k.r + pad) out.push(k); return out; }
  function rockStep() {
    if (!rocks.length) return;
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
      if (e.dead || e.w > 400) continue;                       // only small and mid ships are shoved; a capital ship ignores rocks
      const ex = e.x + e.w / 2, ey = e.y + e.h / 2, er = Math.min(e.w, e.h) * 0.45;
      for (const k of nearRocks(ex, ey, er + 4)) { const dx = ex - k.x, dy = ey - k.y, d = Math.hypot(dx, dy) || 1, min = k.r * 0.9 + er; if (d < min) { e.x += dx / d * (min - d); e.y += dy / d * (min - d); } }
    }
    for (const list of [playerBullets, enemyBullets]) for (const b of list) {
      if (b.dead || b._hitscan || b.hitscan) continue;
      const bx = b.x + (b.w || 0) / 2, by = b.y + (b.h || 0) / 2;
      for (const k of nearRocks(bx, by, 4)) if (Math.hypot(bx - k.x, by - k.y) < k.r * 0.85) { if (b._ball) { b.vx = b.vy = 0; } else { b.dead = true; if (typeof FX.spark === "function") FX.spark(bx, by); } break; }
    }
  }
  function saveCheckpoint() {
    if (lin()) {
      S.cps.push({ wing: WING.pack(), enc: Object.assign({}, S.enc), kills: S.kills, earned: STY.S.earned, x: player.x, y: player.y });
      S.cpCount++; S.cpFlash = 90;
      const c = { x: pcx(), y: pcy() };
      FX.ring("ring", c.x, c.y, player.w, player.w * 3, 22, "#7dff8a", 0.9, 3);
      FX.label(c.x, c.y - player.h - 12, "CHECKPOINT", "#7dff8a", 13, 70); ST.buzz(30, "checkpoint");
      return;
    }
    S.cps.push({ scriptT: S.scriptT, next: S.next, kills: S.kills, earned: STY.S.earned, x: player.x, y: player.y });
    S.cpCount++; S.cpFlash = 90; S.spawnedSinceCp = 0;
    const c = { x: player.x + player.w / 2, y: player.y + player.h / 2 };
    FX.ring("ring", c.x, c.y, player.w, player.w * 3, 22, "#7dff8a", 0.9, 3);
    FX.label(c.x, c.y - player.h - 12, "CHECKPOINT", "#7dff8a", 13, 70); ST.buzz(30, "checkpoint");
    player.hp = Math.min(player.maxHp, player.hp);                                // a checkpoint heals nothing: that stays a cost of dying
  }

  // ── Death and rollback ─────────────────────────────────────
  // Called from ST.respawn. Puts the level back to the last checkpoint and uses that checkpoint up.
  function rollback() {
    if (!active() || S.done) return null;
    S.deaths++;
    if (lin()) {
      const cpl = S.cps.length ? S.cps.pop() : null;
      const stl = cpl || { enc: {}, kills: 0, earned: 0, x: S.start.x, y: S.start.y };
      S.enc = {}; for (const id of Object.keys(stl.enc)) if (stl.enc[id] === 2) S.enc[id] = 2;     // cleared ones stay cleared, the rest wake again when you come back
      S.kills = stl.kills; S.gate = false;
      STY.restore(stl.earned);
      for (const e of enemies) if (e._lv) e.dead = true;
      enemies = enemies.filter(e => !e._lv);
      enemyBullets.length = 0; playerBullets.length = 0; debris.length = 0; _debrisArea = 0; WING.unpack(stl.wing || S.wing0);      // allies come back as they were at the checkpoint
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
    S.kills++;
    if (e._boss && !S.done && !lin()) finish();
  }
  function finish() {
    S.done = true; S.endT = 120; S.result = result();
    if (lin()) S.saved = recordRun(CUR.id, S.result);
    ST.buzz(120, "levelEnd");
  }
  const frozen = () => active() && S.done && S.shown;

  // ── End screen ─────────────────────────────────────────────
  let _key = null;
  const fmt = (f) => { const s = f / 60, m = Math.floor(s / 60); return m + ":" + (s - m * 60 < 9.995 ? "0" : "") + (s - m * 60).toFixed(2); };
  function showEnd() {
    if (S.shown) return;
    S.shown = true; const r = S.result || (S.result = result());
    try { Input.releaseAll(); } catch (e) {}
    let el = document.getElementById("lvEnd"); if (el) el.remove();
    el = document.createElement("div"); el.id = "lvEnd";
    el.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(2,6,14,0.78);font-family:monospace;color:#dfe9f5;touch-action:manipulation";
    const row = (k, v, g) => '<div style="display:flex;justify-content:space-between;align-items:center;gap:24px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.08)"><span style="color:#8fa4b8;width:70px">' + k + '</span><span style="flex:1;text-align:right">' + v + '</span><span style="font-size:30px;font-weight:bold;width:40px;text-align:right;color:' + COL[g] + '">' + g + '</span></div>';
    el.innerHTML = '<div style="min-width:min(88vw,420px);background:#0a1220;border:2px solid ' + (r.p ? COL.P : "#2a4a6a") + ';border-radius:12px;padding:18px 22px;box-shadow:0 0 40px ' + (r.p ? "rgba(255,61,240,0.4)" : "rgba(0,0,0,0.6)") + '">' +
      '<div style="font-size:12px;color:#8fa4b8;letter-spacing:2px">' + CUR.name + ' COMPLETE</div>' +
      '<div style="display:flex;align-items:center;gap:14px;margin:6px 0 10px"><div id="lvOverall" style="font-size:64px;font-weight:bold;line-height:1;color:' + COL[r.p ? "P" : r.overall] + '">' + (r.p ? "P" : r.overall) + '</div><div style="font-size:12px;color:#8fa4b8">' + (r.p ? "PERFECT: S in everything, no deaths" : "OVERALL RANK") + '</div></div>' +
      row("TIME", fmt(r.time), r.grades.time) + row("KILLS", r.kills + " / " + r.total, r.grades.kills) + row("STYLE", Math.round(r.style) + " pts", r.grades.style) +
      '<div style="padding:8px 0;color:' + (r.deaths ? "#ff8a6a" : "#7dff8a") + '">DEATHS ' + r.deaths + (r.deaths ? "  (P rank lost)" : "") + '</div>' +
      (S.saved ? '<div style="padding:0 0 8px;color:#ffe14a;font-size:12px">BEST ' + S.saved.best.rank + (S.saved.isBest ? '  (NEW BEST)' : '') + (S.saved.gain ? '   +' + S.saved.gain + ' P-POINTS' : '') + '   TOTAL ' + S.saved.pts + '</div>' : '') +
      '<div style="display:flex;gap:10px;margin-top:6px"><button id="lvRetry" style="flex:1;padding:12px;font:bold 15px monospace;background:#12304a;color:#9fe8ff;border:2px solid #2a6a9a;border-radius:8px">RETRY</button><button id="lvLeave" style="flex:1;padding:12px;font:bold 15px monospace;background:#1a1a22;color:#cfd8e3;border:2px solid #44505e;border-radius:8px">LEAVE</button></div>' +
      '<div style="margin-top:8px;font-size:10px;color:#6a7a8a">Enter = retry, Esc = leave</div></div>';
    document.body.appendChild(el);
    const retry = () => { const h = S.hero, k = S.key || "level"; close(); ST.start(h, k); };
    const leave = () => { close(); ST.leave(); };
    document.getElementById("lvRetry").addEventListener("click", retry);
    document.getElementById("lvLeave").addEventListener("click", leave);
    document.getElementById("lvRetry").focus();
    _key = (ev) => { if (ev.code === "Enter" || ev.code === "Space") { ev.preventDefault(); ev.stopPropagation(); retry(); } else if (ev.code === "Escape") { ev.preventDefault(); ev.stopPropagation(); leave(); } };
    document.addEventListener("keydown", _key, true);
  }

  // ── HUD ────────────────────────────────────────────────────
  function drawHUD(c2) {
    if (!active()) return;
    c2.save(); c2.textAlign = "center";
    const x = GAME_W / 2, y = 50;
    c2.fillStyle = "rgba(0,0,0,0.4)"; c2.fillRect(x - 120, y - 2, 240, 24);
    c2.font = "bold 12px monospace"; c2.fillStyle = "#dfe9f5"; c2.fillText(fmt(S.clock), x - 80, y + 11);
    c2.fillStyle = "#9fb4c8"; c2.font = "10px monospace"; c2.fillText("KILLS " + S.kills + "/" + S.total, x + 0, y + 10);
    c2.fillStyle = S.deaths ? "#ff8a6a" : "#7dff8a"; c2.fillText("DEATHS " + S.deaths, x + 82, y + 10);
    if (lin()) { linHUD(c2, x, y); c2.restore(); return; }
    if (S.boss && !S.done) { c2.fillStyle = "#ff4d6e"; c2.font = "bold 10px monospace"; c2.fillText("KILL THE DOMINION", x, y + 36); }
    else if (S.cpFlash > 0) { c2.globalAlpha = Math.min(1, S.cpFlash / 30); c2.fillStyle = "#7dff8a"; c2.font = "bold 10px monospace"; c2.fillText("CHECKPOINT " + S.cpCount, x, y + 36); }
    c2.restore();
  }

  // objective line and an arrow to the next thing to do (screen space)
  function target() {
    if (!lin()) return null;
    for (const en of CUR.encounters) if (!S.enc[en.id] || S.enc[en.id] === 1) { if (S.enc[en.id] === 1) { const e = enemies.find(q => q._lv && !q.dead && q._enc === en.id); return e ? { x: e.x + e.w / 2, y: e.y + e.h / 2, t: "CLEAR " + en.name } : { x: en.at.x, y: en.at.y, t: en.name }; } return { x: en.at.x, y: en.at.y, t: "ADVANCE" }; }
    return { x: CUR.exit.x, y: CUR.exit.y, t: S.gate ? "REACH THE GATE" : "CLEAR THE AREA" };
  }
  function linHUD(c2, x, y) {
    const t = target(); if (!t) return;
    c2.fillStyle = S.boss ? "#ff4d6e" : "#9fe8ff"; c2.font = "bold 10px monospace"; c2.fillText(t.t, x, y + 36);
    if (S.cpFlash > 0) { c2.globalAlpha = Math.min(1, S.cpFlash / 30); c2.fillStyle = "#7dff8a"; c2.fillText("CHECKPOINT " + S.cpCount, x, y + 48); c2.globalAlpha = 1; }
    const cam = ST.S.cam, sx = GAME_W / 2 + (t.x - cam.x) * cam.zt, sy = GAME_H / 2 + (t.y - cam.y) * cam.zt;
    if (sx > 30 && sx < GAME_W - 30 && sy > 70 && sy < GAME_H - 80) return;          // already on screen
    const a = Math.atan2(sy - GAME_H / 2, sx - GAME_W / 2), mx = GAME_W / 2 - 34, my = GAME_H / 2 - 90, k = Math.min(mx / Math.abs(Math.cos(a) || 1e-6), my / Math.abs(Math.sin(a) || 1e-6));
    const ax = GAME_W / 2 + Math.cos(a) * k, ay = GAME_H / 2 + Math.sin(a) * k;
    c2.save(); c2.translate(ax, ay); c2.rotate(a); c2.fillStyle = "rgba(159,232,255,0.85)"; c2.beginPath(); c2.moveTo(12, 0); c2.lineTo(-8, -9); c2.lineTo(-4, 0); c2.lineTo(-8, 9); c2.closePath(); c2.fill(); c2.restore();
    c2.fillStyle = "rgba(159,232,255,0.8)"; c2.font = "9px monospace"; c2.fillText(Math.round(Math.hypot(t.x - pcx(), t.y - pcy()) / 10) + "m", ax, ay + (ay > GAME_H / 2 ? -14 : 22));
  }

  // ── Backdrop and world drawing (linear levels) ─────────────
  function drawBackdrop(c2) {                         // inside the screen transform, after the stars
    if (!active() || !lin() || !CUR.env) return;
    const cam = ST.S.cam, zt = cam.zt, e = CUR.env;
    for (const n of e.nebula || []) {
      const sx = GAME_W / 2 + (n.x - cam.x) * n.par * zt, sy = GAME_H / 2 + (n.y - cam.y) * n.par * zt, r = n.r * zt * 0.6 + 60;
      if (sx + r < 0 || sx - r > GAME_W || sy + r < 0 || sy - r > GAME_H) continue;
      const g = c2.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, "rgba(" + n.c + "," + n.a + ")"); g.addColorStop(1, "rgba(" + n.c + ",0)");
      c2.fillStyle = g; c2.fillRect(sx - r, sy - r, r * 2, r * 2);
    }
    for (const p of e.planets || []) {
      const sx = GAME_W / 2 + (p.x - cam.x) * p.par * zt, sy = GAME_H / 2 + (p.y - cam.y) * p.par * zt, r = p.r * zt * 0.5;
      if (sx + r * 1.8 < 0 || sx - r * 1.8 > GAME_W || sy + r * 1.8 < 0 || sy - r * 1.8 > GAME_H) continue;
      if (p.ring) { c2.save(); c2.translate(sx, sy); c2.rotate(-0.35); c2.strokeStyle = "rgba(200,220,255,0.18)"; c2.lineWidth = r * 0.14; c2.beginPath(); c2.ellipse(0, 0, r * 1.7, r * 0.4, 0, Math.PI, 2 * Math.PI); c2.stroke(); c2.restore(); }
      const g = c2.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r); g.addColorStop(0, p.c1); g.addColorStop(1, p.c2);
      c2.fillStyle = g; c2.beginPath(); c2.arc(sx, sy, r, 0, 6.2832); c2.fill();
      if (p.ring) { c2.save(); c2.translate(sx, sy); c2.rotate(-0.35); c2.strokeStyle = "rgba(200,220,255,0.3)"; c2.lineWidth = r * 0.14; c2.beginPath(); c2.ellipse(0, 0, r * 1.7, r * 0.4, 0, 0, Math.PI); c2.stroke(); c2.restore(); }
    }
  }
  function drawWorld(c2) {                            // inside the camera transform
    if (!active() || !lin()) return;
    const cam = ST.S.cam, vw = GAME_W / cam.zt / 2 + 150, vh = GAME_H / cam.zt / 2 + 150; S.drawn = 0;
    c2.save();
    for (const k of rocks) {
      if (Math.abs(k.x - cam.x) > vw + k.r || Math.abs(k.y - cam.y) > vh + k.r) continue;
      S.drawn++;
      c2.save(); c2.translate(k.x, k.y); c2.rotate(k.rot); c2.beginPath();
      for (let i = 0; i < k.pts.length; i++) { const a = i / k.pts.length * 6.2832; c2[i ? "lineTo" : "moveTo"](Math.cos(a) * k.pts[i], Math.sin(a) * k.pts[i]); }
      c2.closePath(); c2.fillStyle = "#4a4640"; c2.fill(); c2.lineWidth = 2; c2.strokeStyle = "#7a7468"; c2.stroke();
      c2.fillStyle = "rgba(0,0,0,0.25)"; c2.beginPath(); c2.arc(k.r * 0.2, -k.r * 0.15, k.r * 0.25, 0, 6.2832); c2.fill(); c2.restore();
    }
    const g = CUR.exit;
    if (Math.abs(g.x - cam.x) < vw + g.r && Math.abs(g.y - cam.y) < vh + g.r) {
      const pulse = 0.5 + 0.5 * Math.sin(frameCount * 0.08), col = S.gate ? "125,255,138" : "255,77,110";
      c2.lineWidth = 8; c2.strokeStyle = "rgba(" + col + "," + (0.45 + pulse * 0.4) + ")"; c2.beginPath(); c2.arc(g.x, g.y, g.r, 0, 6.2832); c2.stroke();
      c2.lineWidth = 2; c2.strokeStyle = "rgba(" + col + ",0.5)"; c2.beginPath(); c2.arc(g.x, g.y, g.r * (S.gate ? 0.6 + pulse * 0.2 : 0.7), 0, 6.2832); c2.stroke();
      c2.fillStyle = "rgba(" + col + ",0.9)"; c2.font = "bold 22px monospace"; c2.textAlign = "center"; c2.fillText(S.gate ? "GATE" : "LOCKED", g.x, g.y + 8);
    }
    c2.restore();
  }

  // ── Story save, version 3 (starts clean) ───────────────────
  const SAVE_KEY = "gh_story_v3";
  let _save = null;
  function loadSave() {
    if (_save) return _save;
    let d = null; try { d = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch (e) {}
    if (!d || d.v !== 3 || typeof d !== "object") d = { v: 3, pts: 0, levels: {} };
    d.levels = d.levels || {}; d.pts = +d.pts || 0; _save = d; return d;
  }
  function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(loadSave())); } catch (e) {} }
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
  function bestOf(id) { const o = loadSave().levels[id]; return o ? o.rank : null; }
  function wipeSave() { _save = { v: 3, pts: 0, levels: {} }; writeSave(); refreshMenu(); }
  function refreshMenu() { const el = document.getElementById("lvBest"); if (el) { const b = bestOf("l01"); el.textContent = b ? "Best: " + b + "   P-points: " + loadSave().pts : "Not played yet"; } }
  setTimeout(refreshMenu, 0);

  const has = (key) => !!(key && defs()[key]);
  const worldOf = (key) => has(key) ? defs()[key].world : null;

  function info() { return { on: S.on, clock: S.clock, scriptT: S.scriptT, next: S.next, boss: S.boss, kills: S.kills, total: S.total, deaths: S.deaths, cps: S.cps.length, cpCount: S.cpCount, done: S.done, shown: S.shown, alive: alive(), result: S.result, key: S.key, enc: S.enc, gate: S.gate, rocks: rocks.length, drawn: S.drawn, rockHits: S.rockHits }; }

  return { L, S, ORDER, begin, close, update, rollback, onKill, finish, gradeOf, result, drawHUD, frozen, info, showEnd, on: active, saveCheckpoint, alive, fmt, has, worldOf, drawBackdrop, drawWorld, loadSave, recordRun, bestOf, wipeSave, target, defs, cur: () => CUR, rocks: () => rocks };
})();
