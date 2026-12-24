// mid.js - what happens in the middle of a mission (V1.38.0). Module MID.
//
// Four jobs that are not "clear the group": they start and end like the ones in job.js (an encounter with job: "...").
//   chase    a courier runs with something. path: the way it takes. It is a little faster than you when you are close and waits when you are far, every hole in it
//            makes it slower, the hook holds it. If it gets to the end of the path it is gone, and has told somebody (late: who comes because of it)
//   power    pts: three generators to sit next to. Each one wakes a gun of the station, and the guns stay. waves come at `when` (frames) and one more when all three are on
//   fall     a moon that is coming apart: big rocks fly through from the right until you are past `to`. They hit whoever is in the way
//   bombers  the ships of waves[0] fly to `town` and drop what they carry. Stop them before they get there
// say_... lines: caught, fled, gun1, gun2, gun3, hit1, hit2, hit3, all, some
const MID = (function () {
  "use strict";
  const T = { near: 240, far: 1000, fast: 1.10, slow: 0.66, stay: 80, reach: 160, gun: 24, gunR: 860, gunDmg: 58, stones: 27, stoneHit: 0.10, bomb: 1.45, town: 190 };
  const S = { en: null, t: 0, w: 0, on: [], hold: [], guns: [], out: 0, hits: 0, stopped: 0, seen: 0, flash: 0, runner: null, stones: [], end: "" }, KINDS = { chase: 1, power: 1, fall: 1, bombers: 1 }, TAU = 6.2832;
  const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, mx = (e) => e.x + e.w / 2, my = (e) => e.y + e.h / 2, is = (en) => !!(en && KINDS[en.job]), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const say = (x, y, s, c, z, t) => FX.label(x, y, s, c, z || 15, t || 80), snd = (n, x, o) => SND.play(n, Object.assign({ x }, o)), mine = () => enemies.filter(e => !e.dead && e._enc === S.en.id), h1 = (n) => { const s = Math.sin(n * 91.7 + 4.1) * 43758.5453; return s - Math.floor(s); };

  function begin() { Object.assign(S, { en: null, t: 0, w: 0, on: [], hold: [], guns: [], out: 0, hits: 0, stopped: 0, seen: 0, flash: 0, runner: null, stones: [], end: "" }); }
  // the rocks of the fall are made with the others (level.js), somewhere nobody is, so their pictures are ready
  function stones(list, L) {
    const run = L.encounters && L.encounters.find(e => e.job === "chase"); if (run) { const P = [[run.waves[0][0][1], run.waves[0][0][2]]].concat(run.path); for (let i = list.length - 1; i >= 0; i--) { const k = list[i]; for (let n = 1; n < P.length; n++) { const [ax, ay] = P[n - 1], [bx, by] = P[n], lx = bx - ax, ly = by - ay, u = clamp(((k.x - ax) * lx + (k.y - ay) * ly) / (lx * lx + ly * ly), 0, 1); if (Math.hypot(ax + lx * u - k.x, ay + ly * u - k.y) < k.r + 78) { list.splice(i, 1); break; } } } }      // there is a way through, and the courier knows it
    const en = L.encounters && L.encounters.find(e => e.job === "fall"); S.stones = []; if (!en) return; for (let i = 0; i < T.stones; i++) { const r = 34 + 92 * Math.pow(h1(i * 3.1), 1.6), n = 9 + (i % 4), pts = []; for (let k = 0; k < n; k++) pts.push(r * (0.80 + 0.28 * h1(i * 17 + k))); const k = { x: en.at.x + i * 40, y: -3000 - i * 260, r, pts, rot: h1(i) * TAU, pal: L.env.rock || "ice", hp: 1e9, fly: [0, 0], f: { x: 0, y: 0, r: 1 }, cd: 0, spin: (h1(i * 7) - 0.5) * 0.02 }; S.stones.push(k); list.push(k); }
  }

  function start(en) {
    Object.assign(S, { en, t: 0, w: 0, on: [], hold: [], out: 0, hits: 0, stopped: 0, seen: 0, runner: null, end: "" });
    if (en.job === "chase" || en.job === "bombers") LV.wake(en, 0); if (en.job === "chase") { S.runner = mine()[0] || null; if (S.runner) S.runner._path = en.path; }
    if (en.job === "bombers") mine().forEach((e, i) => { if (e.type !== "Corsair") return; e._path = [[en.town[0], en.town[1] + (i - 1) * 90]]; e._pv = T.bomb; e._bomb = true; e._d0 = Math.hypot(mx(e) - en.town[0], my(e) - en.town[1]); });
    if (en.job === "power") { S.guns = en.pts.map((p, i) => ({ x: p[0], y: p[1], on: 0, a: -1.57, cd: i * 8 })); }
  }
  // true when it is over
  function step(en) { if (S.en !== en) { start(en); return false; } S.t++; if (S.flash > 0) S.flash--; const over = en.job === "chase" ? chase(en) : en.job === "power" ? power(en) : en.job === "fall" ? fall(en) : bombers(en); if (over) { park(); S.en = null; } return over; }
  function tick() { for (const g of S.guns) if (g.on) shoot(g); }      // the guns you woke keep shooting for the rest of the mission

  // ── They fly where they have to, not where you are ─────────  (foes.js asks)
  function fly(e, b, D) {
    const P = e._path; e._pi = e._pi | 0; if (GN.S.hook && GN.S.hook.ref === e && GN.S.hook.st === "on") { e.vx *= 0.9; e.vy *= 0.9; b.cd = 60; return; }
    const p = P[Math.min(P.length - 1, e._pi)]; const dx = p[0] - mx(e), dy = p[1] - my(e), d = Math.hypot(dx, dy) || 1; if (d < 110 && e._pi < P.length) e._pi++;
    const hurt = 0.60 + 0.40 * e.hp / e.maxHp, v = (e._pv || player.maxSpeed * clamp(T.fast - (D.d - T.near) / (T.far - T.near) * (T.fast - T.slow), T.slow, T.fast)) * hurt, k = e._pv ? 0.05 : 0.10; e._qx = (e._qx === undefined ? 0 : e._qx) + (dx / d * v - (e._qx || 0)) * k; e._qy = (e._qy || 0) + (dy / d * v - (e._qy || 0)) * k; e.vx = e._qx / 0.93; e.vy = e._qy / 0.93; e._fast = 9;
    e.rotation += Math.atan2(Math.sin(Math.atan2(e._qy, e._qx) - e.rotation), Math.cos(Math.atan2(e._qy, e._qx) - e.rotation)) * 0.16; if (!e._pv) b.cd = 60;
  }

  // ── The courier ────────────────────────────────────────────
  function chase(en) {
    const e = S.runner; if (!e) return true; if (e.dead) { if (!S.end) { S.end = "caught"; say(mx(e), e.y - 20, "GOT IT", "#7dff8a", 20, 100); SND.play("perfect", { pitch: 0.8 }); STY.feed("part", 220); ST.addMomentum(25); JOB.talk("caught"); } return true; }
    if (S.t % 46 === 0 && S.t > 40 && Math.hypot(mx(e) - px(), my(e) - py()) < 900 && typeof CB !== "undefined") CB.layMine(mx(e) - Math.cos(e.rotation) * 40, my(e) - Math.sin(e.rotation) * 40, { owner: e, arm: 34 });
    if (e._pi >= en.path.length) { e.dead = true; e._gone = true; LOOK.warp(e); const x = mx(e), y = my(e); beamFlashes.push({ x1: x, y1: y, x2: x + 2400, y2: y, life: 20, maxLife: 20, color: "#ff8a4a", width: 16 }); snd("dash", x, { pitch: 0.6 }); say(px(), player.y - 46, "IT GOT AWAY", "#ff8a6a", 18, 110); S.end = "fled"; JOB.talk("fled"); for (const [t, X, Y] of en.late || []) { const q = ST.spawnAt(t, X, Y); if (q) { q._opt = true; q.x = X - q.w / 2; q.y = Y - q.h / 2; LOOK.warp(q); } } return true; }
    return false;
  }

  // ── The station's guns ─────────────────────────────────────
  function power(en) {
    while (S.w < en.waves.length - 1 && S.t >= en.when[S.w]) LV.wake(en, S.w++);
    en.pts.forEach((p, i) => { const g = S.guns[i]; if (g.on) return; const s = S.hold[i] || 0; if (Math.hypot(px() - p[0], py() - p[1]) < T.reach) { S.hold[i] = s + 1; if (s % 14 === 0) snd("ui", p[0], { volume: 0.4, pitch: 0.7 + s / T.stay }); if (s + 1 >= T.stay) { g.on = 1; const n = S.guns.filter(q => q.on).length; say(p[0], p[1] - 50, "GUN " + n + " OF 3 IS AWAKE", "#7fd0ff", 16, 100); FX.ring("ring", p[0], p[1], 20, 420, 26, "#7fd0ff", 1, 6); snd("phase", p[0], { pitch: 1.3 }); ST.buzz(50, "gun"); addShake(3); JOB.talk("gun" + n); } } else if (s > 0) S.hold[i] = s - 0.5; });
    if (!S.guns.every(g => g.on)) return false; if (S.w < en.waves.length) { while (S.w < en.waves.length - 1) LV.wake(en, S.w++); if (++S.out > 70) { LV.wake(en, S.w++); } return false; } return !LV.live(en.id);
  }
  function shoot(g) {
    g.on = Math.min(60, g.on + 1); let b = null, d = T.gunR; for (const e of enemies) { if (e.dead || e._inv > 0) continue; const q = Math.hypot(mx(e) - g.x, my(e) - g.y); if (q < d) { d = q; b = e; } } if (!b) return; const a = Math.atan2(my(b) - g.y, mx(b) - g.x); g.a += Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a)) * 0.16; if (g.f > 0) g.f--; if (g.on < 60 || --g.cd > 0 || Math.abs(Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a))) > 0.2) return;
    g.cd = T.gun; g.f = 7; const x = g.x + Math.cos(g.a) * 52, y = g.y + Math.sin(g.a) * 52, x2 = mx(b), y2 = my(b); beamFlashes.push({ x1: x, y1: y, x2, y2, life: 9, maxLife: 9, color: "#7fd0ff", width: 5 }); FX.burst(x2, y2, 4, 3, 12, 2, "#bfe6ff"); if (LOOK.edgeOn(g.x, g.y, 500)) snd("shot", g.x, { volume: 0.35, pitch: 0.8 }); GN.K.strike(b, x2, y2, g.a, T.gunDmg, 40, "laser", 5, "#7fd0ff", { _gn: "station" });
  }

  // ── The fall ───────────────────────────────────────────────
  function park() { for (const k of S.stones) { k.fly = [0, 0]; k.y = -3000 - Math.random() * 6000; k.live = false; } }
  function fall(en) {
    const cam = ST.S.cam, vw = GAME_W / cam.zt / 2, k0 = clamp((px() - en.at.x) / (en.to - en.at.x), 0, 1), want = Math.round(T.stones * (0.45 + 0.55 * Math.sin(Math.min(1, k0 * 1.15) * Math.PI))), end = px() >= en.to; let live = 0;
    for (const k of S.stones) {
      if (!k.live) { if (end || live >= want || S.t % 5 !== 0 || Math.random() > 0.35) continue; const sp = 3.6 + Math.random() * 3.4 * (60 / Math.max(50, k.r)); k.live = true; k.hitT = 0; k.x = cam.x + vw + 260 + Math.random() * 700; k.y = clamp(py() + (Math.random() - 0.5) * 1100, 60, window.quadH - 60); k.fly = [-sp, (Math.random() - 0.5) * 1.7]; live++; continue; }
      live++; k.x += k.fly[0]; k.y += k.fly[1]; k.rot += k.spin; if (k.x < cam.x - vw - 420 || k.y < -300 || k.y > window.quadH + 300) { k.live = false; k.y = -3000 - Math.random() * 6000; continue; }
      if (k.hitT > 0) k.hitT--; const dx = px() - k.x, dy = py() - k.y, d = Math.hypot(dx, dy); if (d < k.r + 26 && !(player.dodgeIFrames > 0) && !k.hitT && !player.dead) { k.hitT = 40; const n = d || 1; FOE.hurtPlayer(T.stoneHit * (0.5 + k.r / 126)); player.vx = k.fly[0] * 1.6 + dx / n * 3; player.vy += dy / n * 4; addShake(6); snd("wall", k.x); S.hits++; FX.burst(px(), py(), 12, 5, 20, 2.4, "#cfeaff"); }
      for (const e of enemies) { if (e.dead || e.w > 300 || e._stoneT > frameCount) continue; if (Math.hypot(mx(e) - k.x, my(e) - k.y) < k.r + e.w * 0.3) { e._stoneT = frameCount + 40; e.vx += k.fly[0] * 1.8; GN.K.strike(e, mx(e), my(e), Math.PI, (e.maxHp + (e.maxShields || 0)) * 0.55, 90, "ballistic", 8, "#cfeaff", { _gn: "stone" }); FX.burst(mx(e), my(e), 10, 5, 18, 2.4, "#cfeaff"); snd("wall", k.x); } }
    }
    while (S.w < (en.waves || []).length && k0 >= en.when[S.w]) LV.wake(en, S.w++);
    if (!end) return false; return !S.stones.some(k => k.live && k.x > px() - 300) || S.out++ > 150;
  }

  // ── The bombers ────────────────────────────────────────────
  function bombers(en) {
    const [tx, ty] = en.town; for (const e of mine()) { if (!e._bomb) continue; if (Math.hypot(mx(e) - tx, my(e) - ty) < T.town) { e.dead = true; e._gone = true; S.hits++; S.burn = 140; S.flash = 40; LOOK.warp(e); addShake(8); snd("boom", tx); NOX.flash(tx, ty, 900, 34); say(tx, ty - 60, "THE TOWN IS HIT", "#ff6a4a", 20, 130); JOB.talk("hit" + S.hits); } }
    if (S.burn > 0 && --S.burn % 9 === 0) { const a = Math.random() * TAU, r = Math.random() * T.town; LOOK.explode(tx + Math.cos(a) * r, ty + Math.sin(a) * r, 40 + Math.random() * 50, 0, 0); }
    if (S.w === 0) S.w = 1; if (S.w < en.waves.length && S.t > (en.when || [600])[0]) LV.wake(en, S.w++);
    if (mine().some(e => e._bomb) || LV.live(en.id)) return false; const n = en.waves[0].filter(q => q[0] === "Corsair").length; S.stopped = n - S.hits; say(px(), player.y - 46, S.stopped + " OF " + n + " STOPPED", S.hits ? "#ffb04a" : "#7dff8a", 18, 140); if (!S.hits) { SND.play("perfect", { pitch: 0.8 }); STY.feed("part", 240); } JOB.talk(S.hits ? "some" : "all"); return true;
  }

  // ── What the top of the screen says ────────────────────────
  function target(en) {
    if (en.job === "chase") { const e = S.runner; return e && !e.dead ? { x: mx(e), y: my(e), t: "CATCH IT" } : null; }
    if (en.job === "power") { let b = null, d = 1e9; en.pts.forEach((p, i) => { if (S.guns[i] && S.guns[i].on) return; const q = Math.hypot(px() - p[0], py() - p[1]); if (q < d) { d = q; b = p; } }); if (b) return { x: b[0], y: b[1], t: "WAKE THE GUNS  " + S.guns.filter(g => g.on).length + "/3" }; const e = enemies.find(q => q._lv && !q.dead && q._enc === en.id); return e ? { x: mx(e), y: my(e), t: "LET THEM HAVE IT" } : { x: en.at.x, y: en.at.y, t: "GET READY" }; }
    if (en.job === "fall") return { x: en.to + 200, y: en.at.y, t: px() >= en.to ? "LET IT PASS" : "GET THROUGH" };
    const b = mine().filter(e => e._bomb).sort((a, c) => Math.hypot(mx(a) - en.town[0], my(a) - en.town[1]) - Math.hypot(mx(c) - en.town[0], my(c) - en.town[1]))[0], e = b || mine()[0]; return e ? { x: mx(e), y: my(e), t: b ? "STOP THE BOMBERS" : "CLEAR THE ESCORT" } : null;
  }
  const low = () => (S.en && (S.en.job === "bombers" || S.en.job === "chase") ? 30 : 0);
  function bar(c, x, y, w, k, col, name) { const u = HUD.U(); c.globalAlpha = 0.6; c.fillStyle = "#050a14"; HUD.slant(c, x, y, w, 6 * u, 2); c.fill(); c.globalAlpha = 1; c.fillStyle = col; HUD.slant(c, x, y, w * clamp(k, 0, 1), 6 * u, 2); c.fill(); HUD.text(c, name, x + w / 2, y + 16 * u, "#cfe0f0", 8 * u, "center"); }
  function drawHUD(c) {
    const en = S.en; if (!en || EV.bars() || LV.S.done) return; const u = HUD.U(), y = (LAB.on() && !ST.isTouch() ? 92 : 42) * u;
    if (en.job === "chase" && S.runner && !S.runner.dead) { const P = en.path, n = P.length, i = Math.min(n - 1, S.runner._pi | 0), a = i ? P[i - 1] : [en.waves[0][0][1], en.waves[0][0][2]], b = P[i], q = clamp(1 - Math.hypot(mx(S.runner) - b[0], my(S.runner) - b[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1), 0, 1), k = (i + q) / n, w = 260 * u; bar(c, GAME_W / 2 - w / 2, y, w, k, k > 0.7 ? "#ff5a4a" : "#ffb04a", Math.round(Math.hypot(mx(S.runner) - px(), my(S.runner) - py()) / 10) + "m AHEAD"); }
    if (en.job === "bombers") { const l = enemies.filter(e => e._bomb && e._enc === en.id), n = en.waves[0].filter(q => q[0] === "Corsair").length, w = 92 * u, g = 8 * u, x0 = GAME_W / 2 - (n * w + (n - 1) * g) / 2; for (let i = 0; i < n; i++) { const e = l.find(q => q._name === "BOMBER " + (i + 1)), k = e && !e.dead ? 1 - (Math.hypot(mx(e) - en.town[0], my(e) - en.town[1]) - T.town) / (e._d0 - T.town) : 0; bar(c, x0 + i * (w + g), y, w, k, k > 0.7 ? "#ff5a4a" : "#ffb04a", e && !e.dead ? "BOMBER " + (i + 1) : "BOMBER " + (i + 1) + " GONE"); } }
    if (en.job === "fall") { const cam = ST.S.cam, z = cam.zt; for (const k of S.stones) { if (!k.live) continue; const x = GAME_W / 2 + (k.x - k.r - cam.x) * z, Y = GAME_H / 2 + (k.y - cam.y) * z; if (x < GAME_W || x > GAME_W + 620 * z || Y < 20 || Y > GAME_H - 20) continue; const f = 1 - (x - GAME_W) / (620 * z), h = k.r * z * 0.8; c.globalAlpha = 0.25 + 0.6 * f; c.fillStyle = f > 0.6 ? "#ff8a4a" : "#bfe6ff"; c.fillRect(GAME_W - 3 - 5 * f, Y - h / 2, 3 + 5 * f, h); } c.globalAlpha = 1; }      // from where, and how big
  }

  // ── In the world, under the ships ──────────────────────────
  let _gun = null; function gunPic() { if (_gun) return _gun; const im = getImage("Turret3D.webp"); if (!im.complete || !im.naturalWidth) return null; const v = document.createElement("canvas"); v.width = im.naturalWidth; v.height = im.naturalHeight; const q = v.getContext("2d"); q.drawImage(im, 0, 0); q.globalCompositeOperation = "color"; q.fillStyle = "#4f86c8"; q.fillRect(0, 0, v.width, v.height); q.globalCompositeOperation = "destination-in"; q.drawImage(im, 0, 0); return (_gun = v); }
  function drawWorld(c) {
    const en = S.en; for (let i = 0; i < S.guns.length; i++) {
      const g = S.guns[i], k = g.on ? 1 : (S.hold[i] || 0) / T.stay, v = gunPic(); if (!LOOK.edgeOn(g.x, g.y, 260)) continue; c.save(); c.translate(g.x, g.y); if (!g.on) { c.globalAlpha = 0.75; c.strokeStyle = "#7fd0ff"; c.lineWidth = 2; c.setLineDash([14, 12]); c.lineDashOffset = -frameCount * 0.5; c.beginPath(); c.arc(0, 0, T.reach, 0, TAU); c.stroke(); c.setLineDash([]); if (k > 0) { c.globalCompositeOperation = "lighter"; LOOK.shock(c, 0, 0, T.reach, "#4aa8ff", 0.25 + 0.55 * k); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.lineWidth = 3.4; c.strokeStyle = "#d8f2ff"; c.beginPath(); c.arc(0, 0, T.reach, -1.5708, -1.5708 + k * TAU); c.stroke(); } }
      c.globalCompositeOperation = "lighter"; LOOK.light(c, 0, 0, g.on ? 110 : 60, "#4ab0ff", g.on ? 0.55 : 0.18 + 0.3 * k); c.globalCompositeOperation = "source-over"; c.globalAlpha = g.on ? 1 : 0.55 + 0.45 * k; if (v) { c.rotate(g.a + Math.PI); const w = 124; c.drawImage(v, -w / 2 + (g.f || 0) * 1.2, -w * v.height / v.width / 2, w, w * v.height / v.width); } c.restore();
    }
    if (en && en.job === "bombers") { const [x, y] = en.town, r = T.town, hot = S.hits > 0; c.save(); c.translate(x, y); c.globalAlpha = 0.75; c.strokeStyle = hot ? "#ff7a4a" : "#ffd98a"; c.lineWidth = 3; c.setLineDash([26, 18]); c.lineDashOffset = frameCount * 0.3; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.setLineDash([]); c.globalCompositeOperation = "lighter"; LOOK.light(c, 0, 0, r * 1.5, hot ? "#ff5a2a" : "#ffc46a", 0.22 + 0.05 * Math.sin(frameCount * 0.07)); c.globalCompositeOperation = "source-over"; c.globalAlpha = 0.95; c.fillStyle = hot ? "#ffb09a" : "#ffe6b0"; c.font = "bold 14px monospace"; c.textAlign = "center"; c.fillText("THE TOWN", 0, r + 22); c.restore(); }
  }
  // back to a checkpoint. What was finished stays finished: the guns are still awake
  function undo() { const L = LV.cur(), en = L && L.encounters && L.encounters.find(e => e.job === "power"), done = en && LV.S.enc[en.id] === 2; park(); S.en = null; S.t = 0; S.runner = null; S.guns = done ? en.pts.map((p, i) => ({ x: p[0], y: p[1], on: 60, a: 0, cd: i * 8 })) : []; }
  // the test lab: one of them, around the middle of the arena
  function demo(kind, x, y) {
    const C = (n) => ({ boss: false, name: "BOMBER " + n }); return { chase: { id: "mid", job: "chase", name: "THE COURIER", at: { x, y }, path: [[x + 900, y - 600], [x + 200, y - 1100], [x - 900, y - 500], [x - 700, y + 600], [x + 300, y + 900], [x + 1100, y + 200], [x + 200, y - 900]], waves: [[["Raptor", x + 420, y, { name: "THE COURIER", hp: 6, size: 1.25 }]]] },
      power: { id: "mid", job: "power", name: "WAKE THE GUNS", at: { x, y }, pts: [[x - 420, y - 260], [x + 460, y - 120], [x, y + 420]], when: [60, 420], waves: [[["Sprite", x + 900, y - 300], ["Sprite", x + 900, y], ["Sprite", x + 900, y + 300]], [["Raptor", x - 900, y - 200], ["Sprite", x - 900, y], ["Sprite", x - 900, y + 200]], [["Rouge", x + 1000, y - 300], ["Rouge", x + 1000, y + 300], ["Sprite", x + 900, y - 100], ["Sprite", x + 900, y + 100], ["Sprite", x - 900, y - 300], ["Sprite", x - 900, y + 300]]] },
      bombers: { id: "mid", job: "bombers", name: "BOMBERS", at: { x, y }, town: [x - 900, y], when: [700], waves: [[["Corsair", x + 900, y - 420, C(1)], ["Corsair", x + 1250, y, C(2)], ["Corsair", x + 900, y + 420, C(3)]]] } }[kind];
  }
  return { T, S, KINDS, is, begin, stones, start, step, tick, fly, target, low, drawHUD, drawWorld, undo, demo, park };
})();
