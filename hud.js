// hud.js - the Story Mode HUD (R8, V1.13.2). Module HUD. Drawn on the game canvas, in screen units.
//
// Two rules. What you need in the middle of a fight sits on the crosshair (the gun's heat or shells as an arc round it, hit marks, and what a hit
// would pop). Everything else stays at the edges: hull and style top left, the objective top centre, movement and guns bottom centre.
const HUD = (function () {
  "use strict";
  const S = { hm: 0, kill: 0, hp: 1, sh: 1, feed: [], pop: 0, bossS: 1 };
  const NAMES = { box: "RECORDER", together: "TOGETHER", cross: "CROSSFIRE", pass: "PASS", sling: "SLINGSHOT", swap: "SWAP", parry: "PARRY", part: "PART OFF", heart: "HEART", combo: "COMBO", overload: "DODGED BLAST", kill: "KILL", chain: "CHAIN", strip: "STRIPPED", shock: "SHIELD DOWN", mark: "MARK", detonate: "DETONATE", hook: "HOOK", crash: "CRASH", rx_arm: "ARM TORN OFF", rx_spin: "SPUN OUT", rx_rack: "BORROWED", rx_meds: "BAD MEDICINE", rx_snip: "CUT OFF", rx_steal: "STOLEN", rx_pod: "POD ROCKET", rx_rocket: "RETURN TO SENDER", rx_cut: "CUT LOOSE", rx_tug: "TUG OF WAR", rx_turn: "BENT BACK", rx_short: "SHORT CIRCUIT", rx_live: "LIVE WIRE", rx_bang: "LIVE BOMB", rx_snap: "CLAW SNAPPED", rx_blade: "BONE BLADE", rx_slip: "SLIPPED OUT", rx_eye: "EYE BURST", rx_club: "CLUBBED", rx_choke: "CHOKED", rx_heart: "HEART BURST", rx_caught: "CAUGHT", ram: "RAM", rig: "BACK ON", graze: "CLOSE ONE",
    rx_open: "ARMOR OPEN", rx_breach: "CORE BREACH", rx_arc: "ARC", rx_blast: "BLOWN UP", rx_bomb: "BOMB", rx_rip: "RIPPED OFF", rx_slam: "SLAM", volley: "VOLLEY", split: "SPLIT", slip: "SLIP", kick: "KICK", bank: "BANK", live: "LIVE BLADE", load: "LOADED", ride: "RIDER", swarm: "SWARM CRASH", tear: "TORN OFF", stop: "INTERRUPTED", ricochet: "RICOCHET" };
  const F = (n, b) => (b === false ? "" : "bold ") + n + "px ui-monospace, Menlo, Consolas, monospace";
  const touch = () => ST.S.touch, U = () => (touch() ? 1.08 : 1.2);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function hit(e, killed) { S.hm = 9; if (killed) S.kill = 16; }
  function event(kind, pts) { DARE.event(kind); const n = NAMES[kind] || kind.toUpperCase(), l = S.feed[0]; if (l && l.k === kind && l.t > 60) { l.n++; l.p += pts; l.t = 130; return; } S.feed.unshift({ k: kind, name: n, p: pts, n: 1, t: 130 }); if (S.feed.length > 5) S.feed.length = 5; }
  function slant(c, x, y, w, h, s) { c.beginPath(); c.moveTo(x + s, y); c.lineTo(x + w + s, y); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath(); }
  function text(c, t, x, y, col, size, al, a) { c.font = F(size); c.textAlign = al || "left"; c.globalAlpha = (a === undefined ? 1 : a) * 0.6; c.fillStyle = "#000"; c.fillText(t, x + 1, y + 1); c.globalAlpha = a === undefined ? 1 : a; c.fillStyle = col; c.fillText(t, x, y); }

  function vitals(c) {
    const p = player, u = U(), x = 12, y = 12, w = 168 * u, k = clamp(p.hp / Math.max(1, p.maxHp), 0, 1), sh = clamp((p.shields || 0) / Math.max(1, p.maxShields), 0, 1), ar = clamp(p.armor / Math.max(1, p.maxArmor), 0, 1);
    S.hp += (k - S.hp) * (k < S.hp ? 0.06 : 0.3); S.sh += (sh - S.sh) * 0.3;
    c.globalAlpha = 0.5; c.fillStyle = "#050a14"; slant(c, x - 5, y - 5, w + 12, 32 * u, 8); c.fill();
    c.globalAlpha = 0.25; c.fillStyle = "#4ab8ff"; slant(c, x, y, w, 5 * u, 2); c.fill(); c.globalAlpha = 1; slant(c, x, y, w * S.sh, 5 * u, 2); c.fill(); if (S.down > 0) { if (!SUB) S.down--; c.globalAlpha = (S.down >> 3) & 1 ? 0.95 : 0.25; c.strokeStyle = "#9fdcff"; c.lineWidth = 2; slant(c, x - 2, y - 2, w + 4, 5 * u + 4, 3); c.stroke(); }
    const hy = y + 7 * u, hh = 12 * u, low = k < 0.3; c.globalAlpha = 0.35; c.fillStyle = "#1c2a22"; slant(c, x, hy, w, hh, 4); c.fill(); c.globalAlpha = 0.8; c.fillStyle = "#ffffff"; slant(c, x, hy, w * S.hp, hh, 4); c.fill();
    c.globalAlpha = 1; c.fillStyle = low ? ((frameCount >> 3) & 1 ? "#ff5a4a" : "#ff2a3a") : k < 0.6 ? "#ffb04a" : "#46e08a"; slant(c, x, hy, w * k, hh, 4); c.fill();
    c.globalAlpha = 0.9; c.fillStyle = "#e6edf5"; slant(c, x, hy + hh + 2, w * ar, 2 * u, 1); c.fill();
    c.fillStyle = "#04120a"; c.globalAlpha = 0.85; c.font = F(10 * u); c.textAlign = "left"; c.fillText(Math.max(0, Math.ceil(p.hp)) + "", x + 7, hy + hh - 2.5 * u);
    const b = WING.S.boarded, hs = HX.status(); text(c, b ? "AT THE HELM: " + b._name : (player._skin || currentShipName).toUpperCase(), x, y + 34 * u, b ? "#7dffb0" : "#a9bdd4", 9 * u);
    RIG.hud(c, x + w + 16, y - 6, 52 * u);
    if (b) text(c, touch() ? "hold DASH = leave" : Input.label("keyboard", "boostToggle") + " = leave", x + w, y + 34 * u, "#7dffb0", 8 * u, "right"); else if (hs) { text(c, hs.t, x + w, y + 34 * u, hs.c, 9 * u, "right"); c.globalAlpha = 0.9; c.fillStyle = hs.c; c.fillRect(x + w - 60 * u, y + 37 * u, 60 * u * clamp(hs.k, 0, 1), 1.5); }
  }
  function style(c) {
    if (!STY.S.on) return; const u = U(), r = STY.RANKS[STY.S.rank], nx = STY.RANKS[STY.S.rank + 1], x = 12, y = 12 + 42 * u, m = STY.S.meter, f = nx ? (m - r.at) / (nx.at - r.at) : 1, pop = STY.S.popT > 0 ? STY.S.popT / 50 : 0;
    const sz = 30 * u * (1 + 0.45 * pop), wd = r.n.length;
    if (STY.S.rank >= 4) { c.globalAlpha = 0.25 + 0.1 * Math.sin(frameCount * 0.2); c.drawImage(LOOK.glow(r.c), x - 22, y - 18, 60 * u + wd * 16, 62 * u); }
    c.save(); c.translate(x, y + 25 * u); c.transform(1, 0, -0.16, 1, 0, 0); text(c, r.n, 3, 0, r.c, sz); c.restore();
    const bx = x + (22 + wd * 17) * u, bw = 86 * u; c.globalAlpha = 0.45; c.fillStyle = "#050a14"; slant(c, bx, y + 12 * u, bw, 6 * u, 2); c.fill(); c.globalAlpha = 1; const au = STY.S.aura / STY.T.aura.len; c.fillStyle = au > 0 ? "#bfe6ff" : r.c; slant(c, bx, y + 12 * u, bw * (au > 0 ? au : clamp(f, 0, 1)), 6 * u, 2); c.fill();
    if (STY.S.rank > 0) text(c, "DMG +" + Math.round((STY.mul("dmg") - 1) * 100) + "%  RLD +" + Math.round((STY.mul("rel") - 1) * 100) + "%", bx, y + 26 * u, STY.S.aura > 0 ? "#d8f0ff" : r.c, 7.5 * u, "left", 0.85);
    const n = touch() ? 2 : 5; for (let i = 0; i < Math.min(n, S.feed.length); i++) { const e = S.feed[i], a = Math.min(1, e.t / 30) * (1 - i * 0.14), yy = y + (39 + i * 12) * u; text(c, "+" + Math.round(e.p), x + 26 * u, yy, "#ffe9a8", 8.5 * u, "right", a); text(c, e.name + (e.n > 1 ? " x" + e.n : ""), x + 31 * u, yy, "#ffffff", 9.5 * u, "left", a); }
    DARE.hud(c, text, x + 4, y + (41 + Math.min(n, Math.max(1, S.feed.length)) * 12) * u, u);
    for (let i = S.feed.length - 1; i >= 0; i--) if (!SUB && --S.feed[i].t <= 0) S.feed.splice(i, 1);
  }
  function bossBar(c, boss, x, y) {
    const u = U();
    const st = DRD.status(boss) || EYE.status(boss) || DOM.status(boss) || (boss.type === "Echo" ? RIV.status(boss) : null), w = Math.min(420, GAME_W * 0.42), bx = x - w / 2, by = y + 9 * u, k = clamp(boss.hp / boss.maxHp, 0, 1), s = boss.maxShields > 0 ? clamp((boss.shields || 0) / boss.maxShields, 0, 1) : 0; S.lowF = frameCount; S.lowY = by + 50 * u; S.bossS += (k - S.bossS) * 0.06; c.globalAlpha = 0.5; c.fillStyle = "#050a14"; slant(c, bx - 10, by - 4 * u, w + 20, (st ? 50 : 30) * u, 8); c.fill(); c.globalAlpha = 1;
    text(c, boss._name || (LV.bossName ? LV.bossName(boss) : boss.type.toUpperCase()), x, by + 8 * u, "#ff6a7a", 10 * u, "center"); c.globalAlpha = 0.55; c.fillStyle = "#12060a"; slant(c, bx, by + 12 * u, w, 9 * u, 4); c.fill(); c.globalAlpha = 0.85; c.fillStyle = "#fff"; slant(c, bx, by + 12 * u, w * S.bossS, 9 * u, 4); c.fill(); c.globalAlpha = 1; c.fillStyle = "#ff3a52"; slant(c, bx, by + 12 * u, w * k, 9 * u, 4); c.fill(); c.fillStyle = "#4ab8ff"; slant(c, bx, by + 9.5 * u, w * s, 1.8 * u, 1); c.fill();
    const ph = boss.phases || (boss.type === "Dreadnaught" || boss.type === "Prometheus" || DOM.is(boss) ? [0.33, 0.66] : null); if (ph) for (const q of ph) { c.fillStyle = "#12060a"; c.fillRect(bx + w * q, by + 12 * u, 2, 9 * u); }
    if (st) { text(c, st[0], x, by + 35 * u, st[1], 10.5 * u, "center", 0.8 + 0.2 * Math.sin(frameCount * 0.25)); if (st[2] > 0) { c.globalAlpha = 0.6; c.fillStyle = "#12060a"; c.fillRect(x - 80 * u, by + 40 * u, 160 * u, 5 * u); c.globalAlpha = 1; c.fillStyle = st[1]; c.fillRect(x - 80 * u, by + 40 * u, 160 * u * clamp(st[2], 0, 1), 5 * u); } }
  }
  function objective(c) {
    if (!LV.on()) { if (SNF.S.boss && SNF.S.e) { SNF.bar(c, GAME_W / 2, 36 * U()); return; } const b = enemies.find(e => !e.dead && (e.w > 400 || e.type === "Echo") && e.maxHp); if (b) bossBar(c, b, GAME_W / 2, 36 * U()); return; } const L = LV.S, u = U(), x = GAME_W / 2, cam = ST.S.cam; let y = 16 * u;
    text(c, LV.fmt(L.clock), x - 8, y, "#ffffff", 13 * u, "right"); text(c, L.kills + "/" + L.total, x + 8, y, "#a9bdd4", 11 * u); if (L.deaths) text(c, "DEATHS " + L.deaths, x + 62 * u, y, "#ff8a6a", 8.5 * u);
    const t = LV.target(), boss = enemies.find(e => e._boss && !e.dead);
    if (SNF.S.boss && SNF.S.e) SNF.bar(c, x, y); else if (boss) bossBar(c, boss, x, y);                            // a boss gets the whole top
    else { S.bossS = 1; if (t) text(c, t.t, x, y + 14 * u, "#9fe8ff", 9.5 * u, "center"); }
    if (L.cpFlash > 0 && !(boss && EV.S.line)) text(c, "CHECKPOINT", x, y + (boss ? 72 : 28) * u + (boss ? 0 : JOB.low()), "#7dff8a", 12 * u, "center", Math.min(1, L.cpFlash / 30));
    if (!t || L.done) return; const sx = GAME_W / 2 + (t.x - cam.x) * cam.zt, sy = GAME_H / 2 + (t.y - cam.y) * cam.zt; if (sx > 30 && sx < GAME_W - 30 && sy > 40 && sy < GAME_H - 60) return;
    const a = Math.atan2(sy - GAME_H / 2, sx - GAME_W / 2), mx = GAME_W / 2 - (touch() ? 150 : 40), my = GAME_H / 2 - (touch() ? 62 : a > 0 ? 112 : EV.S.line ? 108 : 78), q = Math.min(mx / Math.abs(Math.cos(a) || 1e-6), my / Math.abs(Math.sin(a) || 1e-6)), ax = GAME_W / 2 + Math.cos(a) * q, ay = GAME_H / 2 + Math.sin(a) * q;
    c.globalAlpha = 0.75 + 0.25 * Math.sin(frameCount * 0.12); c.fillStyle = "#9fe8ff"; c.save(); c.translate(ax, ay); c.rotate(a); c.beginPath(); c.moveTo(13, 0); c.lineTo(-8, -9); c.lineTo(-3, 0); c.lineTo(-8, 9); c.closePath(); c.fill(); c.restore();
    text(c, Math.round(Math.hypot(t.x - player.x, t.y - player.y) / 10) + "m", ax - Math.cos(a) * 22, ay - Math.sin(a) * 18 + 3, "#9fe8ff", 9 * u, "center");
  }
  function threats(c) {                                          // where the ships you cannot see are
    const cam = ST.S.cam, o = []; for (const e of enemies) { if (e.dead || NOX.S.want > 0 && !(e._tgActive > 0)) continue; const x = GAME_W / 2 + (e.x + e.w / 2 - cam.x) * cam.zt, y = GAME_H / 2 + (e.y + e.h / 2 - cam.y) * cam.zt, r = e.w * 0.35 * cam.zt; if (x > -r && x < GAME_W + r && y > -r && y < GAME_H + r) continue; o.push({ x, y, d: Math.hypot(x - GAME_W / 2, y - GAME_H / 2), e }); }
    o.sort((p, q) => p.d - q.d); for (const t of o.slice(0, 5)) { if (t.d > 2400) continue; const a = Math.atan2(t.y - GAME_H / 2, t.x - GAME_W / 2), k = Math.min((GAME_W / 2 - 14) / Math.abs(Math.cos(a) || 1e-6), (GAME_H / 2 - 14) / Math.abs(Math.sin(a) || 1e-6)), hot = t.e._tgActive > 0; c.globalAlpha = hot ? 1 : clamp(1.1 - t.d / 2400, 0.25, 0.8); c.fillStyle = hot ? "#ffffff" : t.e._boss ? "#ff3a52" : "#ff8a4a"; c.save(); c.translate(GAME_W / 2 + Math.cos(a) * k, GAME_H / 2 + Math.sin(a) * k); c.rotate(a); const z = t.e.w > 150 ? 1.6 : 1; c.beginPath(); c.moveTo(7 * z, 0); c.lineTo(-4 * z, -6 * z); c.lineTo(-4 * z, 6 * z); c.closePath(); c.fill(); c.restore(); }
  }
  function motion(c) {                                           // momentum, dash charges and boost, one block above the guns
    const u = U(), s = ST.S, x = GAME_W / 2, y = GAME_H - (touch() ? 62 : 76) * u, w = 150 * u, col = ST.T.mom.colors[s.tier] || "#9fb8d0", k = s.mom / ST.T.mom.max;
    c.globalAlpha = 0.45; c.fillStyle = "#050a14"; slant(c, x - w / 2, y, w, 7 * u, 3); c.fill(); c.globalAlpha = 1; c.fillStyle = col; slant(c, x - w / 2, y, w * k, 7 * u, 3); c.fill();
    for (const q of [0.25, 0.5, 0.75]) { c.fillStyle = "#050a14"; c.fillRect(x - w / 2 + w * q, y, 1.4, 7 * u); }
    text(c, Math.round(s.mom) + "", x - w / 2 - 6, y + 8 * u, col, 13 * u, "right"); if (s.mom >= GN.T.surge.cost) text(c, "SURGE", x + w / 2 + 8, y + 7 * u, "#ffe14a", 8 * u, "left", GN.S.surgeCd > 0 ? 0.35 : 0.9);
    const n = s.maxCharges, pw = Math.min(30, (w - (n - 1) * 4) / n), py = y + 10 * u; for (let i = 0; i < n; i++) { const px = x - w / 2 + i * (pw + 4); c.globalAlpha = 0.4; c.fillStyle = "#1a2634"; slant(c, px, py, pw, 4 * u, 2); c.fill(); const f = i < s.charges ? 1 : i === s.charges && s.refill > 0 ? 1 - s.refill / ST.T.dash.refill : 0; if (f > 0) { c.globalAlpha = f === 1 ? 1 : 0.55; c.fillStyle = "#cfefff"; slant(c, px, py, pw * f, 4 * u, 2); c.fill(); } }
    if (s.fuel < s.maxFuel || s.boostOn) { c.globalAlpha = 0.9; c.fillStyle = s.fuelLock ? "#ff5a5a" : s.boostOn ? "#ffd24a" : "#4aa8ff"; c.fillRect(x - w / 2, y - 3.5 * u, w * s.fuel / s.maxFuel, 1.8 * u); }
  }
  function guns(c) {
    const u = U(), n = GN.lim(), cw = (touch() ? 38 : 46) * u, ch = (touch() ? 24 : 30) * u, gap = 4, tw = n * cw + (n - 1) * gap, x0 = GAME_W / 2 - tw / 2, y0 = GAME_H - ch - 11 * u, kb = !touch() && Input.info().aim !== "pad", G = GN.S;
    for (let i = 0; i < n; i++) {
      const m = GN.MODES[i], on = i === G.mode, x = x0 + i * (cw + gap), y = y0 - (on ? 4 : 0), sn = A3.helm(), f = clamp(sn ? SUN.frac(i) : GN.fracOf(i), 0, 1), dead = !sn && (m.res === "heat" && G.lock || f <= 0);
      c.globalAlpha = on ? 0.82 : 0.5; c.fillStyle = on ? "#0c1626" : "#050a14"; slant(c, x, y, cw, ch, 5); c.fill(); c.globalAlpha = on ? 1 : 0.5; c.strokeStyle = m.color; c.lineWidth = on ? 2 : 1; c.stroke();
      if (on) { c.globalAlpha = 0.18; c.fillStyle = m.color; c.fill(); }
      GN.icon(c, m.id, x + cw / 2 + 2, y + ch * 0.46, ch * 0.30, dead ? "#6a7482" : m.color, on ? 1 : 0.72);
      c.globalAlpha = 1; c.fillStyle = "rgba(0,0,0,0.55)"; slant(c, x + 1, y + ch - 4 * u, cw - 2, 3 * u, 1); c.fill(); c.fillStyle = dead ? "#ff4a3a" : m.color; slant(c, x + 1, y + ch - 4 * u, (cw - 2) * f, 3 * u, 1); c.fill();
      if (kb) { text(c, i + 1 + "", x + 7, y + 9 * u, on ? "#ffffff" : "#a9bdd4", 7.5 * u); const a = CAST[m.id], key = a && Input.label("keyboard", a).split(" / ")[0]; if (key) text(c, key, x + cw - 1, y + 9 * u, m.color, 7.5 * u, "right", 0.85); }
    }
    const m = GN.MODES[G.mode], y = GAME_H - 3 * u; let t = m.vname ? m.name + " / " + m.vname : m.name, col = m.color;
    if (A3.helm()) t = SUN.name(G.mode); else if (m.res === "heat") { if (G.overBoom > 0) { t = "OVERLOAD"; col = "#ff3a2a"; } else if (G.lock) { t = G.over > 0 ? "KEEP FIRING = BOOM" : "OVERHEAT"; col = "#ff6a4a"; } }
    else if (m.res === "mag") { if (G.reloadT > 0) { t = "RELOAD: TAP IN THE GREEN"; col = "#9fb4c8"; } else t += "  " + G.mag + "/" + G.magMax + (G.buff > 0 ? "  +20%" : ""); } else if (m.res === "missiles") t += "  " + G.miss + "/" + G.missMax; else if (m.res === "saws") t += "  " + SAW.count() + "/" + SAW.max();
    text(c, t, GAME_W / 2, y, col, 8.5 * u, "center");
    if (m.id === "beacon" && !A3.helm() && GN.devSlots() > 0) for (let i = 0; i < GN.T.bcn.max; i++) { c.globalAlpha = 0.9; c.fillStyle = i < GN.devSlots() ? m.color : "rgba(255,255,255,0.15)"; c.fillRect(x0 + tw + 8 + i * 6, y0 + ch - 9, 4, 8); }
  }
  const CAST = { burst: "ball", missile: "mark", utility: "hook", beacon: "device", saw: "recall", precision: "snap" };
  // the name of the mission, in the first seconds of it (V1.40)
  function mission(c) {
    const L = LV.on() && LV.cur(), T = 250, t = LV.S.clock; if (!L || !L.act && !L.secret || t > T || LV.S.deaths || EV.bars() || LV.S.done || !L.name) { S.mis = 0; return; } if (t < 4) S.mis = 1; if (!S.mis) return; if (t < 30 && !L.sim) { c.globalAlpha = Math.pow(1 - t / 30, 1.4); c.fillStyle = "#000"; c.fillRect(-60, -60, GAME_W + 120, GAME_H + 120); c.globalCompositeOperation = "lighter"; const X = GAME_W / 2 + (player.x + player.w / 2 - ST.S.cam.x) * ST.S.cam.zt, Y = GAME_H / 2 + (player.y + player.h / 2 - ST.S.cam.y) * ST.S.cam.zt, k = 1 - t / 30; LOOK.beam(c, X - GAME_W * k * 0.9, Y, X, Y, 16 * k + 3, "#8fd0ff", k); LOOK.light(c, X, Y, 90 * k, "#bfe6ff", k); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; }      // out of the dark, with the light of the jump behind you
    const M = (window.GH_MAPS || {})[L.act], p = M && M.places[LV.S.key], q = 1 - Math.pow(1 - clamp((t - 14) / 34, 0, 1), 3), o = Math.min(1, (T - t) / 46) * clamp((t - 14) / 16, 0, 1); if (!(o > 0)) return; const u = U(), y = GAME_H * (touch() ? (DARE.S.d && !DARE.S.had ? 0.655 : 0.715) : 0.70), x = GAME_W / 2, z = Math.min(1, GAME_W * (touch() ? 0.40 : 0.7) / (L.name.length * 27 * u)), fs = 34 * u * z; c.save();
    const g = c.createLinearGradient(x - 340 * u, 0, x + 340 * u, 0); g.addColorStop(0, "rgba(3,7,15,0)"); g.addColorStop(0.5, "rgba(3,7,15,0.62)"); g.addColorStop(1, "rgba(3,7,15,0)"); c.globalAlpha = o; c.fillStyle = g; c.fillRect(x - 340 * u, y - fs * 1.15, 680 * u, fs * 1.15 + 34 * u); c.restore();
    c.save(); c.globalAlpha = o; c.font = "italic " + F(fs, true); c.textAlign = "left"; const W = [...L.name].map(ch => c.measureText(ch).width + fs * 0.05), w = W.reduce((a, b) => a + b, 0); let X = x - w / 2; [...L.name].forEach((ch, i) => { const k = clamp((t - 14 - i * 1.6) / 16, 0, 1), e = 1 - Math.pow(1 - k, 3); c.globalAlpha = o * k; c.fillStyle = "#000"; c.fillText(ch, X + 2, y + 2 + (1 - e) * 12); c.fillStyle = "#ffffff"; c.fillText(ch, X, y + (1 - e) * 12); X += W[i]; });
    c.globalAlpha = o; const lw = Math.max(w, 160 * u) * q; c.fillStyle = "#4ab8ff"; c.fillRect(x - lw / 2, y + 9 * u, lw, 2 * u); const nr = M ? Object.keys(M.places).filter(k => GH_LEVELS[k] && !GH_LEVELS[k].secret).sort((a, b) => GH_LEVELS[a].order - GH_LEVELS[b].order).indexOf(LV.S.key) + 1 : 0; text(c, (nr ? "ACT " + L.act + "  \u00b7  " + nr : "") + (p ? (nr ? "  \u00b7  " : "") + p.place.toUpperCase() : ""), x, y + 26 * u, "#9fc4e8", 10 * u, "center", o); if (DARE.S.d && !DARE.S.had) DARE.wrap("Badger's list: " + DARE.S.d.s, touch() ? 46 : 96).forEach((l, i) => text(c, l, x, y + (41 + i * 12) * u, "#ffe14a", 9 * u, "center", o)); c.restore();
  }
  function wing(c) {
    if (!allies.length || touch()) return; const u = U(), x = GAME_W - 14; let y = 52; for (const a of allies.slice(0, 5)) { if (a.dead || a.wait || a.def.civ) continue; text(c, a._name + (a.state !== "ESCORT" ? "  " + a.state : ""), x, y, "#7dffb0", 8.5 * u, "right", 0.85); c.globalAlpha = 0.4; c.fillStyle = "#0a1a12"; c.fillRect(x - 70 * u, y + 4, 70 * u, 3); c.globalAlpha = 0.9; c.fillStyle = "#57e08a"; c.fillRect(x - 70 * u, y + 4, 70 * u * clamp(a.hp / a.maxHp, 0, 1), 3); y += 19 * u; }
  }
  function crosshair(c) {
    const x = aimCursor.sx, y = aimCursor.sy; if (x === undefined) return; const m = GN.MODES[GN.S.mode], G = GN.S, f = clamp(GN.fracOf(G.mode), 0, 1), rx = RX.hint(), pr = rx && rx[2], R = 13, hot = m.res === "heat" && G.lock;
    c.lineCap = "round"; if (S.hm > 0 && !SUB) S.hm--; if (S.kill > 0 && !SUB) S.kill--;
    c.globalAlpha = 0.5; c.strokeStyle = "#000"; c.lineWidth = 4; tick(c, x, y, 5 + S.hm * 0.4); c.globalAlpha = 1; c.strokeStyle = pr ? "#ffffff" : "#ffe9b0"; c.lineWidth = 2; tick(c, x, y, 5 + S.hm * 0.4); c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, 1.6, 0, 6.2832); c.fill();
    c.globalAlpha = 0.25; c.strokeStyle = m.color; c.lineWidth = 3; c.beginPath(); c.arc(x, y, R + 6, 0.6, 2.54); c.stroke(); c.globalAlpha = 0.95; c.strokeStyle = hot ? "#ff4a3a" : m.color;
    if (m.res === "mag" && G.reloadT > 0) {                      // the reload runs on the crosshair, with its green window
      const k = GN.reloadFrac(), A = (q) => 2.54 - 1.94 * q, Z = GN.T.reload; c.strokeStyle = "#5aff78"; c.globalAlpha = 0.8; c.beginPath(); c.arc(x, y, R + 6, A(Z.b), A(Z.a)); c.stroke(); const a = A(k); c.globalAlpha = 1; c.strokeStyle = G.reloadTried ? "#7a8a99" : "#fff"; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x + Math.cos(a) * (R + 1), y + Math.sin(a) * (R + 1)); c.lineTo(x + Math.cos(a) * (R + 11), y + Math.sin(a) * (R + 11)); c.stroke();
    } else if (f > 0.01) { c.beginPath(); c.arc(x, y, R + 6, 2.54 - 1.94 * f, 2.54); c.stroke(); }
    if (G.charge > 0 && m.id === "precision") { const k = G.charge / m.alt.frames; c.globalAlpha = 1; c.strokeStyle = G.chargeReady ? "#fff" : "#7fe7ff"; c.lineWidth = G.chargeReady ? 3.4 : 2.4; c.beginPath(); c.arc(x, y, R + 1, -1.5708, -1.5708 + 6.2832 * k); c.stroke(); }
    if (S.hm > 0) { const q = S.kill > 0 ? 11 : 8; c.globalAlpha = S.hm / 9; c.strokeStyle = S.kill > 0 ? "#ff4a4a" : "#fff"; c.lineWidth = 2.4; c.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(x + a * q * 0.55, y + b * q * 0.55); c.lineTo(x + a * q * 1.2, y + b * q * 1.2); } c.stroke(); }
    if (rx) text(c, rx[0], x, y - 24, rx[1], 10.5, "center", pr ? 0.75 + 0.25 * Math.sin(frameCount * 0.35) : 0.75);
  }
  function tick(c, x, y, g) { c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, -1]]) { c.moveTo(x + a * g, y + b * g); c.lineTo(x + a * (g + 8), y + b * (g + 8)); } c.stroke(); }
  function draw(c) {
    if (!player) return; if (CUT.draw(c)) return; TER.clouds(c, true); SIM.glass(c); c.save(); c.textBaseline = "alphabetic";
    if (!(typeof EV !== "undefined" && EV.bars && EV.bars())) { threats(c); { const l = SCR.notch(); if (l) { c.save(); c.translate(l, 0); } if (!A3.helm()) vitals(c); style(c); if (l) c.restore(); } objective(c); mission(c); LAB.draw(c); SIM.drawHUD(c); JOB.drawHUD(c); ACT.drawHUD(c); DUO.drawHUD(c); SNF.drawHUD(c); A2.drawHUD(c); EAT.drawHUD(c); A3.drawHUD(c); BOX.drawHUD(c); motion(c); guns(c); wing(c); AIM.draw(c); crosshair(c); GN.drawWheel(c); }
    EV.draw(c);
    if (ST.S.deadT > 0) { const k = 1 - ST.S.deadT / ST.T.deathFrames; c.globalAlpha = Math.min(0.75, k * 2); c.fillStyle = "#1a0206"; c.fillRect(0, 0, GAME_W, GAME_H); text(c, "DESTROYED", GAME_W / 2, GAME_H / 2, "#ff5a6a", 38, "center", Math.min(1, k * 3)); if (LV.on()) text(c, "back to the last checkpoint", GAME_W / 2, GAME_H / 2 + 24, "#c9d6e4", 12, "center", Math.min(1, k * 3)); }
    c.restore();
  }
  function reset() { S.feed.length = 0; S.hm = S.kill = 0; S.hp = S.sh = S.bossS = 1; }
  return { S, NAMES, draw, hit, event, reset, vitals, style, objective, guns, motion, crosshair, text, slant, F, U };
})();
