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
  const ORDER = ["D", "C", "B", "A", "S"];
  const COL = { D: "#8a97a6", C: "#9fe8ff", B: "#7dff8a", A: "#ffe14a", S: "#ff9a2e", P: "#ff3df0" };

  const S = { on: false, hero: "Comet", clock: 0, scriptT: 0, next: 0, boss: false, kills: 0, total: 0, deaths: 0, cps: [], cpCount: 0, cpFlash: 0, done: false, endT: 0, shown: false, result: null, spawnedSinceCp: 0 };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const active = () => S.on && window.gameMode === "story";

  function totalEnemies() { let n = 1; for (const g of L.groups) for (const [, c] of g.list) n += c; for (const [, c] of L.boss.escort || []) n += c; return n; }
  function begin(hero) {
    close();
    Object.assign(S, { on: true, hero, clock: 0, scriptT: 0, next: 0, boss: false, kills: 0, total: totalEnemies(), deaths: 0, cps: [], cpCount: 0, cpFlash: 0, done: false, endT: 0, shown: false, result: null, spawnedSinceCp: 0 });
    S.start = { x: player.x, y: player.y };
  }
  function close() {
    S.on = false; S.done = false; S.shown = false;
    const el = document.getElementById("lvEnd"); if (el) el.remove();
    if (_key) { document.removeEventListener("keydown", _key, true); _key = null; }
  }

  // ── Grades ─────────────────────────────────────────────────
  function gradeOf(kind, v) {
    const t = L[kind];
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
  function saveCheckpoint() {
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
    if (e._boss && !S.done) finish();
  }
  function finish() {
    S.done = true; S.endT = 120; S.result = result();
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
      '<div style="font-size:12px;color:#8fa4b8;letter-spacing:2px">' + L.name + ' COMPLETE</div>' +
      '<div style="display:flex;align-items:center;gap:14px;margin:6px 0 10px"><div id="lvOverall" style="font-size:64px;font-weight:bold;line-height:1;color:' + COL[r.p ? "P" : r.overall] + '">' + (r.p ? "P" : r.overall) + '</div><div style="font-size:12px;color:#8fa4b8">' + (r.p ? "PERFECT: S in everything, no deaths" : "OVERALL RANK") + '</div></div>' +
      row("TIME", fmt(r.time), r.grades.time) + row("KILLS", r.kills + " / " + r.total, r.grades.kills) + row("STYLE", Math.round(r.style) + " pts", r.grades.style) +
      '<div style="padding:8px 0;color:' + (r.deaths ? "#ff8a6a" : "#7dff8a") + '">DEATHS ' + r.deaths + (r.deaths ? "  (P rank lost)" : "") + '</div>' +
      '<div style="display:flex;gap:10px;margin-top:6px"><button id="lvRetry" style="flex:1;padding:12px;font:bold 15px monospace;background:#12304a;color:#9fe8ff;border:2px solid #2a6a9a;border-radius:8px">RETRY</button><button id="lvLeave" style="flex:1;padding:12px;font:bold 15px monospace;background:#1a1a22;color:#cfd8e3;border:2px solid #44505e;border-radius:8px">LEAVE</button></div>' +
      '<div style="margin-top:8px;font-size:10px;color:#6a7a8a">Enter = retry, Esc = leave</div></div>';
    document.body.appendChild(el);
    const retry = () => { const h = S.hero; close(); ST.start(h, "level"); };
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
    if (S.boss && !S.done) { c2.fillStyle = "#ff4d6e"; c2.font = "bold 10px monospace"; c2.fillText("KILL THE DOMINION", x, y + 36); }
    else if (S.cpFlash > 0) { c2.globalAlpha = Math.min(1, S.cpFlash / 30); c2.fillStyle = "#7dff8a"; c2.font = "bold 10px monospace"; c2.fillText("CHECKPOINT " + S.cpCount, x, y + 36); }
    c2.restore();
  }

  function info() { return { on: S.on, clock: S.clock, scriptT: S.scriptT, next: S.next, boss: S.boss, kills: S.kills, total: S.total, deaths: S.deaths, cps: S.cps.length, cpCount: S.cpCount, done: S.done, shown: S.shown, alive: alive(), result: S.result }; }

  return { L, S, ORDER, begin, close, update, rollback, onKill, finish, gradeOf, result, drawHUD, frozen, info, showEnd, on: active, saveCheckpoint, alive, fmt };
})();
