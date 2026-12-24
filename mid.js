// mid.js - what happens in the middle of a mission (V1.38.0). Module MID.
//
// Six jobs that are not "clear the group": they start and end like the ones in job.js (an encounter with job: "...").
//   chase    a courier runs with something. path: the way it takes. It is a little faster than you when you are close and waits when you are far, every hole in it
//            makes it slower, the hook holds it. If it gets to the end of the path it is gone, and has told somebody (late: who comes because of it)
//   power    pts: three generators to sit next to. Each one wakes a gun of the station, and the guns stay. waves come at `when` (frames) and one more when all three are on
//   fall     a moon that is coming apart: big rocks fly through from the right until you are past `to`. They hit whoever is in the way
//   bombers  the ships of waves[0] fly to `town` and drop what they carry. Stop them before they get there
//   lines    (V1.39) lines of sunlight across the way. waves[0]: two guns for every line, left and right. Lose one and the line goes. More ships come after each cut. Touching a line burns, a dash goes through
//   catch    (V1.40) somebody throws you what you are missing. parts: the names. They fly past from the left: be in the way or hook them. A part that gets away is thrown again
// say_... lines: part1, part2, part3, part4, miss, caught, fled, gun1, gun2, gun3, hit1, hit2, hit3, all, some, line1, line2, line3
//
// And one toy that needs no job: panes: [[x, y, w, h]] in a level is a floor of glass. Shoot it and everything near it goes out (V1.39)
const MID = (function () {
  "use strict";
  const T = { near: 240, far: 1000, fast: 1.10, slow: 0.66, stay: 80, reach: 160, gun: 24, gunR: 860, gunDmg: 58, burn: 0.07, whip: 100, glass: 26, suck: 330, pull: 780, stones: 27, stoneHit: 0.10, bomb: 1.45, town: 190 };
  const S = { en: null, t: 0, w: 0, on: [], hold: [], guns: [], out: 0, hits: 0, stopped: 0, seen: 0, flash: 0, runner: null, stones: [], end: "", lines: [], cuts: 0, sun: 0, panes: [], items: [], got: 0, missed: 0, next: 0, list: [] }, KINDS = { chase: 1, power: 1, fall: 1, bombers: 1, lines: 1, catch: 1 }, TAU = 6.2832;
  const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, mx = (e) => e.x + e.w / 2, my = (e) => e.y + e.h / 2, is = (en) => !!(en && KINDS[en.job]), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const say = (x, y, s, c, z, t) => FX.label(x, y, s, c, z || 15, t || 80), snd = (n, x, o) => SND.play(n, Object.assign({ x }, o)), mine = () => enemies.filter(e => !e.dead && e._enc === S.en.id), h1 = (n) => { const s = Math.sin(n * 91.7 + 4.1) * 43758.5453; return s - Math.floor(s); };

  function begin() { Object.assign(S, { en: null, t: 0, w: 0, on: [], hold: [], guns: [], out: 0, hits: 0, stopped: 0, seen: 0, flash: 0, runner: null, stones: [], end: "", lines: [], cuts: 0, sun: 0, items: [], got: 0, missed: 0, next: 0, list: [] }); glassUp(); }
  // the rocks of the fall are made with the others (level.js), somewhere nobody is, so their pictures are ready
  function stones(list, L) {
    const run = L.encounters && L.encounters.find(e => e.job === "chase"); if (run) { const P = [[run.waves[0][0][1], run.waves[0][0][2]]].concat(run.path); for (let i = list.length - 1; i >= 0; i--) { const k = list[i]; for (let n = 1; n < P.length; n++) { const [ax, ay] = P[n - 1], [bx, by] = P[n], lx = bx - ax, ly = by - ay, u = clamp(((k.x - ax) * lx + (k.y - ay) * ly) / (lx * lx + ly * ly), 0, 1); if (Math.hypot(ax + lx * u - k.x, ay + ly * u - k.y) < k.r + 78) { list.splice(i, 1); break; } } } }      // there is a way through, and the courier knows it
    const en = L.encounters && L.encounters.find(e => e.job === "fall"); S.stones = []; if (!en) return; for (let i = 0; i < T.stones; i++) { const r = 34 + 92 * Math.pow(h1(i * 3.1), 1.6), n = 9 + (i % 4), pts = []; for (let k = 0; k < n; k++) pts.push(r * (0.80 + 0.28 * h1(i * 17 + k))); const k = { x: en.at.x + i * 40, y: -3000 - i * 260, r, pts, rot: h1(i) * TAU, pal: L.env.rock || "ice", hp: 1e9, fly: [0, 0], f: { x: 0, y: 0, r: 1 }, cd: 0, spin: (h1(i * 7) - 0.5) * 0.02 }; S.stones.push(k); list.push(k); }
  }

  function start(en) {
    Object.assign(S, { en, t: 0, w: 0, on: [], hold: [], out: 0, hits: 0, stopped: 0, seen: 0, runner: null, end: "" });
    if (en.job === "chase" || en.job === "bombers") LV.wake(en, 0); if (en.job === "chase") { S.runner = mine()[0] || null; if (S.runner) S.runner._path = en.path; }
    if (en.job === "bombers") mine().forEach((e, i) => { if (e.type !== "Corsair") return; e._path = [[en.town[0], en.town[1] + (i - 1) * 90]]; e._pv = T.bomb; e._bomb = true; e._d0 = Math.hypot(mx(e) - en.town[0], my(e) - en.town[1]); });
    if (en.job === "catch") Object.assign(S, { items: [], got: 0, missed: 0, next: 50, list: en.parts.slice() });
    if (en.job === "lines") { LV.wake(en, 0); S.w = 1; S.cuts = 0; const g = mine(); S.lines = []; for (let i = 0; i + 1 < g.length; i += 2) S.lines.push({ a: g[i], b: g[i + 1], cut: 0, k: 1, w: 0, cd: 0, s: i * 1.7 }); }
    if (en.job === "power") { S.guns = en.pts.map((p, i) => ({ x: p[0], y: p[1], on: 0, a: -1.57, cd: i * 8 })); }
  }
  // true when it is over
  function step(en) { if (S.en !== en) { start(en); return false; } S.t++; if (S.flash > 0) S.flash--; const over = en.job === "chase" ? chase(en) : en.job === "power" ? power(en) : en.job === "fall" ? fall(en) : en.job === "lines" ? lines(en) : en.job === "catch" ? catching(en) : bombers(en); if (over) { park(); S.en = null; } return over; }
  function tick() { for (const g of S.guns) if (g.on) shoot(g); for (const p of S.panes) pane(p); }      // the guns you woke keep shooting for the rest of the mission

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

  // ── The lines ── how a Dominion holds a sun still. Two guns hold each one
  const seg = (x, y, a, b) => { const ax = mx(a), ay = my(a), lx = mx(b) - ax, ly = my(b) - ay, u = clamp(((x - ax) * lx + (y - ay) * ly) / (lx * lx + ly * ly || 1), 0, 1); return [Math.hypot(x - ax - lx * u, y - ay - ly * u), ax + lx * u, ay + ly * u]; };
  function lines(en) {
    for (const l of S.lines) {
      const A = l.a, B = l.b; if (l.cut) { if (l.k > 0) l.k = Math.max(0, l.k - 0.019); const o = A.dead ? B : A; if (!o.dead && ++l.w === 50) { o.hp = 0; killEnemy(o, "bullet"); } continue; }
      if (GN.S.hook && GN.S.hook.st === "on" && (GN.S.hook.ref === A || GN.S.hook.ref === B)) { const h = GN.S.hook.ref; h.hp -= h.maxHp * 0.011; if (S.t % 7 === 0) FX.burst(mx(h), my(h), 4, 4, 14, 2, "#ffd27a"); if (h.hp <= 0 && !h.dead) killEnemy(h, "bullet"); }      // it was never screwed on very well
      if (A.dead || B.dead) { snap(l); continue; }
      if (--l.cd < 0 && !player.dead && !(player.dodgeIFrames > 0) && !(ST.S.dashT > 0)) { const [d, x, y] = seg(px(), py(), A, B); if (d < 15 + player.h * 0.3) { l.cd = 36; const n = Math.hypot(px() - x, py() - y) || 1, k = 7 * (d < 1 ? -Math.sign(player.vy || 1) : 1); FOE.hurtPlayer(T.burn, "laser"); player.vx += (px() - x) / n * k; player.vy += d < 1 ? k : (py() - y) / n * k; addShake(4); snd("arc", x, { volume: 0.6 }); FX.burst(px(), py(), 10, 4, 18, 2.2, "#ffd27a"); } }
    }
    while (S.w < en.waves.length && S.cuts >= S.w) LV.wake(en, S.w++);
    return S.cuts === S.lines.length && S.w >= en.waves.length && !LV.live(en.id);
  }
  function snap(l) {
    l.cut = 1; l.k = 1; l.w = 0; S.cuts++; const A = l.a, B = l.b, n = S.cuts; for (let i = 0; i <= 8; i++) { const x = mx(A) + (mx(B) - mx(A)) * i / 8, y = my(A) + (my(B) - my(A)) * i / 8; FX.burst(x, y, 7, 5, 26, 2.4, "#ffe2a0"); if (i % 2 === 0) FX.ring("ring", x, y, 10, 130, 20, "#ffc46a", 0.8, 4); }
    for (const e of enemies) { if (e.dead || e === A || e === B || e.w > 300) continue; const [d, x, y] = seg(mx(e), my(e), A, B); if (d < T.whip) GN.K.strike(e, x, y, Math.atan2(my(e) - y, mx(e) - x), (e.maxHp + (e.maxShields || 0)) * 0.7, 90, "laser", 8, "#ffd27a", { _gn: "line" }); }
    const q = A.dead ? A : B; say(mx(q), my(q) - 60, "LINE " + n + " OF " + S.lines.length + " CUT", "#ffd98a", 20, 120); snd("rip", mx(q), { pitch: 0.7 }); snd("lance", mx(q), { pitch: 0.6, volume: 0.8 }); addShake(9); IMP.S && FX.hitStop(6); NOX.flash(cam0().x, cam0().y, 1100, 40); STY.feed("part", 160); ST.addMomentum(15); JOB.talk("line" + n);
  }
  const cam0 = () => ST.S.cam;

  // ── Catching ── the rest of your ship, thrown after you
  function catching(en) {
    const cam = cam0(), vw = GAME_W / cam.zt / 2; if (--S.next <= 0 && S.items.length < 2 && S.list.length) { const y0 = clamp(py() + (Math.random() - 0.5) * 620, 200, window.quadH - 200), ty = clamp(py() + (Math.random() < 0.5 ? -1 : 1) * (110 + Math.random() * 150), 220, window.quadH - 220), v = 4.3 + S.got * 0.35, x0 = cam.x - vw - 90; S.items.push({ n: S.list.shift(), x: x0, y: y0, vx: v, vy: (ty - y0) / (vw * 1.7 / v), rot: Math.random() * 6, spin: (Math.random() - 0.5) * 0.09, t: 0, pull: 0, tr: [] }); S.next = 170; snd("missile", x0, { pitch: 0.7, volume: 0.7 }); }
    const h = GN.S.hook; for (const k of S.items) {
      k.t++; k.rot += k.spin; k.tr.push([k.x, k.y]); if (k.tr.length > 26) k.tr.shift(); const dx = px() - k.x, dy = py() - k.y, d = Math.hypot(dx, dy) || 1; if (h && h.st === "fly" && Math.hypot(h.x - k.x, h.y - k.y) < 54 && !k.pull) { k.pull = 1; GN.releaseHook(); snd("grab", k.x); }
      if (k.pull) { k.pull = Math.min(17, k.pull + 1.1); k.x += dx / d * k.pull; k.y += dy / d * k.pull; } else { k.x += k.vx; k.y += k.vy; if (d < 130) { k.x += dx / d * 1.3; k.y += dy / d * 1.3; } }
      if (d < 38 + player.w * 0.4 && !player.dead) { k.done = 1; S.got++; say(px(), player.y - 44, k.n, "#ffd98a", 20, 130); snd("part", px(), { pitch: 1.2 }); snd("clang", px(), { volume: 0.7 }); FX.ring("ring", px(), py(), 14, 150, 22, "#ffd98a", 1, 5); FX.burst(px(), py(), 18, 5, 24, 2.4, "#ffe9b0"); player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.12); player.shields = Math.min(player.maxShields || 0, (player.shields || 0) + (player.maxShields || 0) * 0.5); ST.addMomentum(25); STY.feed("part", 150); addShake(4); ST.buzz(40, "part"); JOB.talk("part" + S.got); if (S.w < en.waves.length) LV.wake(en, S.w++); }
      else if (k.x > cam.x + vw + 420 || k.y < -200 || k.y > window.quadH + 200) { k.done = 1; S.missed++; S.list.push(k.n); S.next = Math.max(S.next, 60); if (S.missed === 1) JOB.talk("miss"); }
    }
    S.items = S.items.filter(k => !k.done); return S.got === en.parts.length && !LV.live(en.id);
  }
  function parts(c) {
    for (const k of S.items) { if (!LOOK.edgeOn(k.x, k.y, 260)) continue; const n = k.tr.length; c.save(); c.globalCompositeOperation = "lighter"; for (let i = 1; i < n; i++) LOOK.beam(c, k.tr[i - 1][0], k.tr[i - 1][1], k.tr[i][0], k.tr[i][1], 5 + 24 * i / n, "#ffb04a", 0.42 * i / n); LOOK.light(c, k.x, k.y, 74, "#ffcf7a", 0.55 + 0.15 * Math.sin(k.t * 0.2)); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.translate(k.x, k.y); c.rotate(k.rot); if (!GEAR.put(c, "cache", 0, 0, 0, 62, 0)) { c.fillStyle = "#c9a45a"; c.fillRect(-20, -20, 40, 40); } c.rotate(-k.rot); const p = 1 - k.t % 60 / 60; c.globalAlpha = p * 0.8; c.strokeStyle = "#ffe9b0"; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, 34 + 30 * (1 - p), 0, TAU); c.stroke(); c.globalAlpha = 0.95; c.font = "bold 11px monospace"; c.textAlign = "center"; c.fillStyle = "#0a0805"; c.fillText(k.n, 1, -39); c.fillStyle = "#ffe6b0"; c.fillText(k.n, 0, -40); c.restore(); }
  }

  // ── The glass ── a floor you can shoot out. For a few seconds everything near it is pulled through the hole, then the shutter closes
  function glassUp() { const L = LV.cur && LV.cur(); S.panes = ((L && L.panes) || []).map(([x, y, w, h]) => ({ x, y, w, h, hp: T.glass, st: 0, t: 0, out: 0, seed: x * 0.13 + y * 0.07 })); }
  const inP = (p, x, y, m) => Math.abs(x - p.x) < p.w / 2 + (m || 0) && Math.abs(y - p.y) < p.h / 2 + (m || 0);
  function pane(p) {
    if (p.st === 2) { if (p.t < 40) p.t++; return; }
    if (p.st === 0) {
      if (Math.hypot(px() - p.x, py() - p.y) > 900) return; let d = 0; for (const b of playerBullets) if (!b.dead && inP(p, b.x, b.y)) d += 0.45; if (Input.fire() && inP(p, aimCursor.x, aimCursor.y, 8) && !player.dead) d += 1; if (d) { p.hp -= Math.min(1.6, d); p.hot = 8; if (frameCount % 9 === 0) snd("ping", p.x, { volume: 0.5, pitch: 1.6 + Math.random() * 0.4 }); } else if (p.hot > 0) p.hot--;
      if (p.hp <= 0) { p.st = 1; p.t = 0; say(p.x, p.y - p.h * 0.7, "HOLD ON", "#bfe6ff", 22, 110); snd("boom", p.x, { pitch: 1.5 }); snd("roar", p.x, { pitch: 1.4, volume: 0.6 }); addShake(10); FX.hitStop(6); FX.ring("ring", p.x, p.y, 20, 460, 26, "#cfeaff", 1, 6); FX.burst(p.x, p.y, 34, 9, 40, 3, "#dff2ff"); JOB.talk("glass"); } return;
    }
    p.t++; const f = p.t < 20 ? p.t / 20 : p.t > T.suck - 50 ? Math.max(0, (T.suck - p.t) / 50) : 1; if (p.t % 26 === 0) { snd("dash", p.x, { pitch: 0.5, volume: 0.5 * f }); addShake(1.6); }
    for (const e of enemies) { if (e.dead || e.type === "Turret" || e._inv > 0) continue; const dx = p.x - mx(e), dy = p.y - my(e), d = Math.hypot(dx, dy) || 1; if (d > T.pull) continue; const big = e.w > 200, k = f * (1.25 - d / T.pull) * (big ? 0.34 : 1.35); e.stunTimer = Math.max(e.stunTimer || 0, 3); e.x += dx / d * k * 5; e.y += dy / d * k * 5; e.rotation += (big ? 0.004 : 0.05) * f * (e.x > p.x ? 1 : -1);
      if (d < p.w * 0.42 && (!big || e.hp < e.maxHp * 0.45) && !e._boss) { p.out++; S.out2 = (S.out2 || 0) + 1; e.hp = 0; say(p.x, p.y - 30, "OUT THE WINDOW", "#bfe6ff", 17, 80); STY.feed("part", 140); killEnemy(e, "bullet"); } }
    for (const q of debris) { const dx = p.x - (q.x + q.w / 2), dy = p.y - (q.y + q.h / 2), d = Math.hypot(dx, dy) || 1; if (d > T.pull || q.dead) continue; q.x += dx / d * 5 * f; q.y += dy / d * 5 * f; if (d < 40) q.dead = true; }
    if (!player.dead) { const dx = p.x - px(), dy = p.y - py(), d = Math.hypot(dx, dy) || 1; if (d < T.pull) { const k = f * 0.42 * (1.15 - d / T.pull); player.vx += dx / d * k; player.vy += dy / d * k; if (d < p.w * 0.36 && !(player.dodgeIFrames > 0) && !(ST.S.dashT > 0)) { FOE.hurtPlayer(0.16); player.vx = -dx / d * 13; player.vy = -dy / d * 13; player.dodgeIFrames = 30; p.t = Math.max(p.t, T.suck - 30); say(p.x, p.y, "TOO CLOSE", "#ff8a6a", 17, 80); addShake(7); } } }
    if (p.t >= T.suck) { p.st = 2; p.t = 0; snd("door", p.x); addShake(5); }
  }
  let _iris = null;
  function glassDraw(c, p) {
    if (!LOOK.edgeOn(p.x, p.y, 400)) return; const w = p.w, h = p.h, x = p.x - w / 2, y = p.y - h / 2; c.save();
    if (p.st === 0) {
      const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, "rgba(150,215,255,0.34)"); g.addColorStop(0.45, "rgba(120,190,255,0.10)"); g.addColorStop(0.5, "rgba(200,235,255,0.30)"); g.addColorStop(0.56, "rgba(120,190,255,0.08)"); g.addColorStop(1, "rgba(90,160,230,0.22)"); c.fillStyle = g; c.fillRect(x, y, w, h);
      const k = 1 - p.hp / T.glass; if (k > 0) { let r = (n) => { const s = Math.sin(p.seed + n * 12.9898) * 43758.5453; return s - Math.floor(s); }; c.strokeStyle = "#ffffff"; c.lineCap = "round"; c.beginPath(); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const n = 5 + (k * 9 | 0); for (let i = 0; i < n; i++) { let a = i / n * TAU + r(i) * 0.8, X = p.x + (r(i + 40) - 0.5) * 20, Y = p.y + (r(i + 60) - 0.5) * 20; c.globalAlpha = 0.45 + 0.4 * k; c.lineWidth = 1 + 1.4 * k; c.beginPath(); c.moveTo(X, Y); for (let j = 0; j < 5; j++) { a += (r(i * 7 + j) - 0.5) * 0.9; X += Math.cos(a) * w * 0.17 * k * (0.7 + r(i + j * 3)); Y += Math.sin(a) * w * 0.17 * k * (0.7 + r(i + j * 5)); c.lineTo(X, Y); } c.stroke(); } c.restore(); }
      c.globalAlpha = 1; c.lineWidth = 7; c.strokeStyle = "#1c2836"; c.strokeRect(x, y, w, h); c.lineWidth = 2.4; c.strokeStyle = p.hot > 0 ? "#ffffff" : "#8fd0ff"; c.globalAlpha = 0.7 + 0.25 * Math.sin(frameCount * 0.06 + p.x); c.strokeRect(x, y, w, h); c.globalAlpha = 1;
    } else {
      const f = p.st === 1 ? 1 : 1 - Math.min(1, p.t / 16); c.fillStyle = "#01030a"; c.fillRect(x, y, w, h); c.globalCompositeOperation = "lighter"; LOOK.light(c, p.x, p.y, w * 0.8, "#5aa8ff", 0.35 * f); if (p.st === 1) { c.strokeStyle = "#dff2ff"; c.lineCap = "round"; for (let i = 0; i < 46; i++) { const a = i * 2.39996 + p.seed, q = ((frameCount * 0.026 + i * 0.137) % 1), R = (1 - q) * (360 + (i % 7) * 60) + 8, R2 = R + 26 + 90 * (1 - q), t = a + (1 - q) * 0.7, t2 = t + 0.06; c.globalAlpha = 0.5 * Math.sin(q * Math.PI); c.lineWidth = 1 + (i % 3) * 0.6; c.beginPath(); c.moveTo(p.x + Math.cos(t) * R, p.y + Math.sin(t) * R); c.lineTo(p.x + Math.cos(t2) * R2, p.y + Math.sin(t2) * R2); c.stroke(); } } c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
      if (f < 1) { const im = getImage("tiles_steel.webp"), Q = im.complete && im.naturalWidth ? im.naturalWidth / 4 : 0, o = w / 2 * (1 - f); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); for (const s of [-1, 1]) { const X = s < 0 ? x - w / 2 + o : x + w - o; if (Q) c.drawImage(im, 1, 1, Q / 2, Q - 2, X, y, w / 2, h); else { c.fillStyle = "#2b3440"; c.fillRect(X, y, w / 2, h); } c.fillStyle = "rgba(0,0,0,0.35)"; c.fillRect(s < 0 ? X + w / 2 - 5 : X, y, 5, h); } c.restore(); }
      c.lineWidth = 7; c.strokeStyle = "#1c2836"; c.strokeRect(x, y, w, h); c.lineWidth = 2.4; c.strokeStyle = p.st === 1 ? ((frameCount >> 3) & 1 ? "#ff5a3a" : "#5a1a10") : "#55616f"; c.strokeRect(x, y, w, h);
    } c.restore();
  }

  // ── What the top of the screen says ────────────────────────
  function target(en) {
    if (en.job === "chase") { const e = S.runner; return e && !e.dead ? { x: mx(e), y: my(e), t: "CATCH IT" } : null; }
    if (en.job === "power") { let b = null, d = 1e9; en.pts.forEach((p, i) => { if (S.guns[i] && S.guns[i].on) return; const q = Math.hypot(px() - p[0], py() - p[1]); if (q < d) { d = q; b = p; } }); if (b) return { x: b[0], y: b[1], t: "WAKE THE GUNS  " + S.guns.filter(g => g.on).length + "/3" }; const e = enemies.find(q => q._lv && !q.dead && q._enc === en.id); return e ? { x: mx(e), y: my(e), t: "LET THEM HAVE IT" } : { x: en.at.x, y: en.at.y, t: "GET READY" }; }
    if (en.job === "catch") { const k = S.items.slice().sort((a, b) => b.x - a.x)[0], e = mine()[0]; return S.got < en.parts.length ? { x: k ? k.x : px(), y: k ? k.y : py(), t: "CATCH THE PARTS  " + S.got + "/" + en.parts.length } : e ? { x: mx(e), y: my(e), t: LV.live(en.id) + " LEFT" } : null; }
    if (en.job === "lines") { let b = null, d = 1e9; for (const l of S.lines) { if (l.cut) continue; for (const e of [l.a, l.b]) { const q = Math.hypot(mx(e) - px(), (my(e) - py()) * 2); if (q < d) { d = q; b = e; } } } if (b) return { x: mx(b), y: my(b), t: "CUT THE LINES  " + S.cuts + "/" + S.lines.length }; const e = mine()[0]; return e ? { x: mx(e), y: my(e), t: LV.live(en.id) + " LEFT" } : { x: en.at.x, y: en.at.y, t: "GET READY" }; }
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
    const en = S.en; for (const p of S.panes) glassDraw(c, p); if (S.items.length) parts(c);
    { const want = S.lines.length ? S.cuts / S.lines.length : 0; S.sun += (want - S.sun) * 0.012; if (S.sun > 0.01) { const m = cam0(), vh = GAME_H / m.zt; c.save(); c.globalCompositeOperation = "lighter"; LOOK.light(c, m.x, m.y - vh * 0.95, vh * 1.35, "#ffb45a", 0.36 * S.sun); c.restore(); } }      // every line you cut, more of the sun gets here
    if (S.lines.length) { c.save(); c.globalCompositeOperation = "lighter"; for (const l of S.lines) { const ax = mx(l.a), ay = my(l.a), bx = mx(l.b), by = my(l.b); if (!LOOK.edgeOn((ax + bx) / 2, (ay + by) / 2, Math.abs(bx - ax) / 2 + 200)) continue;
      if (!l.cut) { const p = 0.86 + 0.14 * Math.sin(frameCount * 0.21 + l.s); LOOK.beam(c, ax, ay, bx, by, 74 * p, "#ff9a2a", 0.55); LOOK.beam(c, ax, ay, bx, by, 26, "#ffd27a", 0.95); for (let i = 0; i < 9; i++) { const f = (frameCount * 0.009 + i / 9 + l.s) % 1; LOOK.light(c, ax + (bx - ax) * f, ay + (by - ay) * f, 26, "#ffe9b0", 0.75); } }
      else if (l.k > 0) { const s = l.a.dead, x0 = s ? bx : ax, y0 = s ? by : ay, dx = ((s ? ax : bx) - x0) * l.k, dy = ((s ? ay : by) - y0) * l.k; let X = x0, Y = y0; for (let i = 1; i <= 26; i++) { const f = i / 26, w = Math.sin(f * 15 - (1 - l.k) * 22) * 150 * (1 - l.k) * f, nx = x0 + dx * f, ny = y0 + dy * f + w; LOOK.beam(c, X, Y, nx, ny, 34 * l.k + 8, "#ffb84a", Math.min(1, l.k * 1.6)); X = nx; Y = ny; } LOOK.light(c, X, Y, 60 * l.k + 12, "#ffe2a0", 1); } } c.restore(); }
    for (let i = 0; i < S.guns.length; i++) {
      const g = S.guns[i], k = g.on ? 1 : (S.hold[i] || 0) / T.stay, v = gunPic(); if (!LOOK.edgeOn(g.x, g.y, 260)) continue; c.save(); c.translate(g.x, g.y); if (!g.on) { c.globalAlpha = 0.75; c.strokeStyle = "#7fd0ff"; c.lineWidth = 2; c.setLineDash([14, 12]); c.lineDashOffset = -frameCount * 0.5; c.beginPath(); c.arc(0, 0, T.reach, 0, TAU); c.stroke(); c.setLineDash([]); if (k > 0) { c.globalCompositeOperation = "lighter"; LOOK.shock(c, 0, 0, T.reach, "#4aa8ff", 0.25 + 0.55 * k); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.lineWidth = 3.4; c.strokeStyle = "#d8f2ff"; c.beginPath(); c.arc(0, 0, T.reach, -1.5708, -1.5708 + k * TAU); c.stroke(); } }
      c.globalCompositeOperation = "lighter"; LOOK.light(c, 0, 0, g.on ? 110 : 60, "#4ab0ff", g.on ? 0.55 : 0.18 + 0.3 * k); c.globalCompositeOperation = "source-over"; c.globalAlpha = g.on ? 1 : 0.55 + 0.45 * k; if (v) { c.rotate(g.a + Math.PI); const w = 124; c.drawImage(v, -w / 2 + (g.f || 0) * 1.2, -w * v.height / v.width / 2, w, w * v.height / v.width); } c.restore();
    }
    if (en && en.job === "bombers") { const [x, y] = en.town, r = T.town, hot = S.hits > 0; c.save(); c.translate(x, y); c.globalAlpha = 0.75; c.strokeStyle = hot ? "#ff7a4a" : "#ffd98a"; c.lineWidth = 3; c.setLineDash([26, 18]); c.lineDashOffset = frameCount * 0.3; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.setLineDash([]); c.globalCompositeOperation = "lighter"; LOOK.light(c, 0, 0, r * 1.5, hot ? "#ff5a2a" : "#ffc46a", 0.22 + 0.05 * Math.sin(frameCount * 0.07)); c.globalCompositeOperation = "source-over"; c.globalAlpha = 0.95; c.fillStyle = hot ? "#ffb09a" : "#ffe6b0"; c.font = "bold 14px monospace"; c.textAlign = "center"; c.fillText("THE TOWN", 0, r + 22); c.restore(); }
  }
  // back to a checkpoint. What was finished stays finished: the guns are still awake
  function undo() { glassUp(); S.items = []; S.got = 0; S.lines = []; S.cuts = 0; const L = LV.cur(), en = L && L.encounters && L.encounters.find(e => e.job === "power"), done = en && LV.S.enc[en.id] === 2; park(); S.en = null; S.t = 0; S.runner = null; S.guns = done ? en.pts.map((p, i) => ({ x: p[0], y: p[1], on: 60, a: 0, cd: i * 8 })) : []; const ln = L && L.encounters && L.encounters.find(e => e.job === "lines"); if (ln && LV.S.enc[ln.id] === 2) { S.lines = [{ cut: 1, k: 0, a: { x: 0, y: 0, w: 0, h: 0, dead: true }, b: { x: 0, y: 0, w: 0, h: 0, dead: true } }]; S.cuts = S.sun = 1; } }
  // the test lab: one of them, around the middle of the arena
  function demo(kind, x, y) {
    if (kind === "glass") { S.panes = [[x - 420, y, 170, 170], [x, y - 60, 170, 170], [x + 420, y, 170, 170]].map(([a, b, w, h]) => ({ x: a, y: b, w, h, hp: T.glass, st: 0, t: 0, out: 0, seed: a * 0.13 })); return null; }
    const C = (n) => ({ boss: false, name: "BOMBER " + n }), H = (n) => ({ hp: n }); return {
      catch: { id: "mid", job: "catch", name: "CATCH", at: { x, y }, parts: ["LEFT WING", "TAIL FIN", "SPARE ENGINE"], waves: [[["Sprite", x + 700, y - 200], ["Sprite", x + 700, y + 200]], [["Raptor", x + 800, y - 300], ["Raptor", x + 800, y + 300]], [["Rouge", x + 900, y]]] },
      lines: { id: "mid", job: "lines", name: "THE LINES", at: { x, y }, waves: [[["Turret", x - 700, y - 330, H(1.6)], ["Turret", x + 700, y - 330, H(1.6)], ["Turret", x - 700, y + 330, H(1.6)], ["Turret", x + 700, y + 330, H(1.6)]], [["Raptor", x - 500, y - 700], ["Raptor", x + 500, y - 700], ["Sprite", x, y - 750]], [["Corsair", x, y + 900], ["Sprite", x - 400, y + 800], ["Sprite", x + 400, y + 800]]] }, chase: { id: "mid", job: "chase", name: "THE COURIER", at: { x, y }, path: [[x + 900, y - 600], [x + 200, y - 1100], [x - 900, y - 500], [x - 700, y + 600], [x + 300, y + 900], [x + 1100, y + 200], [x + 200, y - 900]], waves: [[["Raptor", x + 420, y, { name: "THE COURIER", hp: 6, size: 1.25 }]]] },
      power: { id: "mid", job: "power", name: "WAKE THE GUNS", at: { x, y }, pts: [[x - 420, y - 260], [x + 460, y - 120], [x, y + 420]], when: [60, 420], waves: [[["Sprite", x + 900, y - 300], ["Sprite", x + 900, y], ["Sprite", x + 900, y + 300]], [["Raptor", x - 900, y - 200], ["Sprite", x - 900, y], ["Sprite", x - 900, y + 200]], [["Rouge", x + 1000, y - 300], ["Rouge", x + 1000, y + 300], ["Sprite", x + 900, y - 100], ["Sprite", x + 900, y + 100], ["Sprite", x - 900, y - 300], ["Sprite", x - 900, y + 300]]] },
      bombers: { id: "mid", job: "bombers", name: "BOMBERS", at: { x, y }, town: [x - 900, y], when: [700], waves: [[["Corsair", x + 900, y - 420, C(1)], ["Corsair", x + 1250, y, C(2)], ["Corsair", x + 900, y + 420, C(3)]]] } }[kind];
  }
  return { T, S, KINDS, is, begin, stones, start, step, tick, fly, target, low, drawHUD, drawWorld, undo, demo, park };
})();
