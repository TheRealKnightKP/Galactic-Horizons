// job.js - missions that are more than fights (V1.27.0). Module JOB.
//
// An encounter with  job: "..."  is something to do. It starts when you come near it and, like any other, can wait for another one (after), save a checkpoint
// and hand out guns (give: how many of the six you have from then on).
//   rings    pts: [[x, y], ...] fly through them in order. race: true, and Badger flies them too
//   learn    teach: "missile" | "hook" | "beacon" | "blade"      a prompt that stays until you have done it. Targets at `at`
//   scan     pts: [[x, y], ...] buoys to check: stay in the circle for a second. In any order
//   rescue   the station at `at` lets its ships go one by one. boats: [[name, kind, dock x, dock y], ...], jump: [x, y] where they are safe.
//            waves come at `when` (frames), and they want the boats (allies.js: until you hit them). It is over when every boat is safe or gone and the raiders are dead
//   A level can also have  stations: [{ img, x, y, w, fires: [[u, v], ...] }]  drawn under everything
// What people say is in GH_LINES: a line called at_<id> plays when that job or fight starts, <id> when it is over.
const JOB = (function () {
  "use strict";
  const T = { ring: 105, scan: 150, stay: 70, sail: 2.6, gap: 400, first: 150, race: 1.0 };
  const S = { act: null, i: 0, t: 0, ok: 0, dummies: [], stay: {}, race: null, boats: [], n: 0, saved: [], lost: [], mari: null, base: 0, won: null, hold: 0 };
  const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, cur = () => (LV.on() ? LV.cur() : null), enc = () => LV.S.enc || {}, mx = (e) => e.x + e.w / 2, my = (e) => e.y + e.h / 2;
  const has = (c) => !!(c && c.encounters && c.encounters.some(e => e.job || e.give));
  function begin() { Object.assign(S, { act: null, i: 0, t: 0, ok: 0, dummies: [], stay: {}, race: null, boats: [], n: 0, saved: [], lost: [], mari: null, won: null, hold: 0 }); }
  // how many guns you have here. Once the mission is finished you keep them all from the start
  function guns(c) { let n = c.guns || 6; if (c.encounters.some(e => e.give) && LV.bestOf(c.id)) return 6; for (const e of c.encounters) if (e.give && enc()[e.id] >= 1) n = Math.max(n, e.give); return n; }
  const box = () => { const e = S.act; if (!e || e.job !== "learn") return null; const l = LEARN[e.teach]; return { n: l.n, how: l.how(), k: S.ok ? 1 : l.prog(), ok: S.ok > 0, t: S.t, top: "NEW GUN", dy: 30 }; };

  // ── Learning a gun ─────────────────────────────────────────
  const key = (a) => { if (ST.isTouch()) return null; const p = Input.info().on && Input.info().aim === "pad"; return Input.label(p ? "gamepad" : "keyboard", a).split(" / ")[0]; };
  const pickIt = (n) => (key("fire") ? (Input.info().aim === "pad" ? key("swapMode") : n + "") : "Hold FIRE and slide"), alt = () => (key("alt") ? (Input.info().aim === "pad" ? key("alt") : "Right click") : "ALT"), down = (n) => 1 - S.dummies.filter(e => !e.dead).length / n;
  const LEARN = {
    missile: { n: "MISSILES", how: () => pickIt(3) + ". Point at one, fire, they find it. " + alt() + " marks a target", go: () => dummies(4), prog: () => (GN.S.usedAt[2] > S.base ? 0.2 + 0.8 * down(4) : 0), again: 4 },
    hook:    { n: "THE HOOK", how: () => (key("hook") ? key("hook") : "Slide ALT to the hook") + " on a rock, fly around it. Again to let go", prog: () => S.hold / 55 },
    beacon:  { n: "THE BEACON", how: () => pickIt(5) + ". " + alt() + " drops a device. Two of them make a beam", go: () => dummies(2), prog: () => Math.min(2, GN.devSlots()) / 2 },
    blade:   { n: "THE BLADES", how: () => pickIt(6) + ". Fire throws one, it cuts and comes back. " + alt() + " calls it", go: () => { S.thrown = SAW.S.throws; dummies(3); }, prog: () => (SAW.S.throws > S.thrown ? 0.2 + 0.8 * down(3) : 0), again: 3 },
  };
  function dummies(n) { const a = S.act.at; for (const e of S.dummies) e.dead = true; S.dummies = []; for (let i = 0; i < n; i++) { const e = ST.spawnAt("Raptor", 0, 0); if (!e) continue; e.x = a.x + 260 + (i % 2) * 90 - e.w / 2; e.y = a.y + (i - (n - 1) / 2) * 95 - e.h / 2; e._opt = e._dummy = true; e.shields = e.maxShields = 0; e.shieldFaces = null; e.hp = e.maxHp = e.maxHp * 0.7; e.rotation = Math.PI; LOOK.warp(e); S.dummies.push(e); } }

  // ── Every step (level.js), for the encounters that are jobs ──  returns true when it is over
  function start(en) {
    if (MID.is(en)) { S.act = en; S.t = 0; enc()[en.id] = 1; FX.label(px(), player.y - 34, en.name, "#ffd98a", 16, 100); SND.play("check"); ST.buzz(30, "job"); MID.start(en); return; }
    S.act = en; S.i = 0; S.t = 0; S.ok = 0; S.hold = 0; S.stay = {}; S.base = frameCount; enc()[en.id] = 1; FX.label(px(), player.y - 34, en.name, "#9fe8ff", 14, 80); SND.play("check"); ST.buzz(20, "job"); if (en.give && GN.lim() === en.give) FX.label(px(), player.y - 56, "NEW GUN", "#ffe14a", 18, 110);
    if (en.job === "learn" && LEARN[en.teach].go) LEARN[en.teach].go(); if (en.job === "rescue") { S.n = 0; S.saved = []; S.lost = []; S.w = 0; dock(en); if (!en._saved) LV.saveCheckpoint(); }
    if (en.race) { const b = ACT.join(px() - 60, py() + 70) || ACT.badger(); if (b) b.scripted = true; S.race = { b, d: 0, done: 0, k: 0 }; }
  }
  function step(en) {
    if (S.act !== en) return false; S.t++; if (MID.is(en)) { if (!MID.step(en)) return false; S.act = null; return true; }
    if (en.job === "learn") { for (const e of S.dummies) if (!e.dead) { e.vx = e.vy = 0; e.stunTimer = 2; } const l = LEARN[en.teach], h = GN.S.hook; if (h && h.st !== "fly" && h.st !== "back") S.hold++; if (l.again && S.dummies.length && S.dummies.every(e => e.dead) && l.prog() < 0.5) dummies(l.again); if (S.ok) { if (++S.ok > 40) { end(); return true; } } else if (l.prog() >= 0.999 && S.t > 20) { S.ok = 1; SND.play("check", { ui: true }); } return false; }
    if (en.job === "rings") return rings(en); if (en.job === "scan") return scan(en); if (en.job === "rescue") return rescue(en); return true;
  }
  function end() { for (const e of S.dummies) if (!e.dead) { e.dead = true; } S.dummies = []; S.act = null; }

  // ── Rings, and the race ────────────────────────────────────
  function rings(en) {
    const p = en.pts[S.i]; if (p && Math.hypot(px() - p[0], py() - p[1]) < T.ring) { S.i++; ST.addMomentum(9); FX.ring("ring", p[0], p[1], T.ring * 0.7, T.ring * 1.7, 18, "#7fe0ff", 1, 5); SND.play("catch", { pitch: 0.8 + S.i * 0.07 }); ST.buzz(14, "ring"); if (S.i > 1) STY.feed("swap", 14); }
    const r = S.race; if (r) race(en, r); if (S.i < en.pts.length) return false; if (r) { S.won = !r.done; FX.label(px(), player.y - 40, S.won ? "YOU WON" : "BADGER WON", S.won ? "#7dff8a" : "#ffffff", 20, 120); if (r.b) r.b.scripted = false; S.race = null; talk(S.won ? "won" : "beaten"); } end(); return true;
  }
  // he flies the same rings on a smooth line. A little faster when you are ahead, a little slower when you are not: it should be close
  function race(en, r) {
    const b = r.b; if (!b || b.dead) return; const P = [[r.x0 || (r.x0 = mx(b)), r.y0 || (r.y0 = my(b))]].concat(en.pts), n = P.length - 1; if (S.t < 40) { b.vx = b.vy = 0; return; }
    const at = (u) => { const i = Math.min(n - 1, u | 0), t = Math.min(1, u - i), a = P[Math.max(0, i - 1)], q = P[i], z = P[i + 1], e = P[Math.min(n, i + 2)], f = (k) => 0.5 * (2 * q[k] + (z[k] - a[k]) * t + (2 * a[k] - 5 * q[k] + 4 * z[k] - e[k]) * t * t + (3 * q[k] - a[k] - 3 * z[k] + e[k]) * t * t * t); return [f(0), f(1)]; };
    const you = S.i + (S.i < en.pts.length ? 1 - Math.min(1, Math.hypot(px() - en.pts[S.i][0], py() - en.pts[S.i][1]) / 700) : 0), gap = r.k - you, v = player.maxSpeed * T.race * (gap > 0.5 ? 0.86 : gap < -0.5 ? 1.2 : 1.02), [x, y] = at(r.k); let k = r.k, x1 = x, y1 = y, g = 0; while (k < n && Math.hypot(x1 - x, y1 - y) < v && g++ < 60) { k += 0.004; [x1, y1] = at(k); }
    r.k = Math.min(n, k); if (k > r.k - 1e-6 && Math.hypot(x1 - x, y1 - y) > 0.01) b.rotation = Math.atan2(y1 - y, x1 - x); b.vx = x1 - x; b.vy = y1 - y; b.x = x1 - b.w / 2; b.y = y1 - b.h / 2; if (r.k >= n && !r.done) r.done = S.t;
  }

  // ── The patrol ─────────────────────────────────────────────
  function scan(en) { let all = true; en.pts.forEach((p, i) => { const s = S.stay[i] || 0; if (s >= T.stay) return; all = false; if (Math.hypot(px() - p[0], py() - p[1]) < T.scan) { S.stay[i] = s + 1; if (S.stay[i] === T.stay) { FX.label(p[0], p[1] - 40, en.look ? "GOT IT" : "CLEAR", "#7dff8a", 15, 60); SND.play("check"); talk("scan" + Object.values(S.stay).filter(v => v >= T.stay).length); } } else if (s > 0) S.stay[i] = s - 1; }); if (all) end(); return all; }

  // ── The rescue ─────────────────────────────────────────────
  function dock(en) { for (let i = allies.length - 1; i >= 0; i--) if (allies[i]._job) allies.splice(i, 1); S.boats = en.boats.map(([n, kind, x, y]) => { const a = WING.spawn(kind, x, y, { name: n, rot: y < en.at.y ? -Math.PI / 2 : Math.PI / 2 }); a._job = true; a.docked = true; a.way = [[x, y + (y < en.at.y ? -170 : 170)], en.jump]; return a; }); }
  function rescue(en) {
    if (S.n < S.boats.length && S.t >= T.first + S.n * T.gap) { const a = S.boats[S.n++]; a.docked = false; a._warpO = 0; FX.label(mx(a), a.y - 20, a._name + " IS LEAVING", "#9fe8ff", 13, 80); }
    while (S.w < en.waves.length && S.t >= en.when[S.w]) { LV.wake(en, S.w++); if (S.w === 1) FX.label(px(), player.y - 34, "THEY WANT THE BOATS. DRAW THEM OFF", "#ffb04a", 13, 90); }
    for (const a of S.boats) if (a.dead && !a.away && !S.lost.includes(a._name)) { S.lost.push(a._name); addShake(4); talk("lost" + S.lost.length); }
    if (S.n < S.boats.length || S.boats.some(a => !a.dead) || S.w < en.waves.length || LV.live(en.id)) return false; FX.label(px(), player.y - 44, S.saved.length + " OF " + S.boats.length + " GOT AWAY", S.saved.length ? "#7dff8a" : "#ff8a6a", 18, 150); if (S.saved.length) SND.play("perfect", { pitch: 0.7 }); LV.S.boats = { saved: S.saved.slice(), lost: S.lost.slice() }; S.boats = []; S.act = null; return true;
  }
  // a civilian ship: out of the dock, then straight to where it can jump (allies.js calls this)
  function sail(a) {
    if (a.hp <= 0 && !a.dead) { if (a.keep) a.hp = a.maxHp * 0.12; else { WING.lose(a); return; } } if (a.docked) { a.vx = a.vy = 0; return; }
    const w = a.way[0]; if (!w) { a.vx = a.vy = 0; return; } const dx = w[0] - mx(a), dy = w[1] - my(a), d = Math.hypot(dx, dy) || 1, v = a.maxSpeed; a.vx += (dx / d * v - a.vx) * 0.03; a.vy += (dy / d * v - a.vy) * 0.03; a.x += a.vx; a.y += a.vy; a.rotation += Math.max(-0.05, Math.min(0.05, angleDelta(a.rotation, Math.atan2(a.vy, a.vx)))); if (d < 50) { a.way.shift(); if (!a.way.length && !a.stay) jump(a); }
  }
  function jump(a) { const x = mx(a), y = my(a), t = a.rotation; FX.ring("ring", x, y, 16, 190, 20, "#7fb0ff", 1, 5); beamFlashes.push({ x1: x, y1: y, x2: x + Math.cos(t) * 1800, y2: y + Math.sin(t) * 1800, life: 18, maxLife: 18, color: "#7fb0ff", width: 14 }); SND.play("dash", { x }); a.dead = true; a.away = true; if (S.saved.indexOf(a._name) < 0) S.saved.push(a._name); FX.label(x, y - 30, a._name + " IS AWAY", "#7dff8a", 14, 90); }
  // Marigold leaves last, with everybody who is left. She can be hurt, not killed: she is in the rest of the story
  function last(en) { const [x, y] = en.leaves, a = WING.spawn("Hauler", x, y, { name: "MARIGOLD", rot: 0 }); a._job = a.keep = a.stay = true; a.run = true; a.maxSpeed = 1.1; a.way = [en.waits]; S.mari = a; }

  function talk(k) { const l = ((window.GH_LINES || {})[LV.S.key] || {})["say_" + k]; if (l) EV.play(ACT.talk("say_" + k, {}, l)); }
  function tick() {                                              // once per step, before the encounters
    const c = cur(); if (!has(c)) return; const m = c.encounters.find(e => e.leaves); if (m) { const s = enc()[m.id]; if (s === 1 && !S.mari) last(m); if (s === 2 && S.mari && !S.mari.dead && !S.mari.gone) { S.mari.gone = true; S.mari.stay = false; S.mari.way = [m.jump]; S.mari.maxSpeed = 5; } }
    for (const st of c.stations || []) if (st.fires) st.hot = Math.max(0, Math.min(1, (st.hot === undefined ? 1 : st.hot) + (enc()[c.calm] === 2 ? -0.0015 : 0.01)));
  }
  function undo() { MID.undo(); for (const e of S.dummies) e.dead = true; const b = ACT.badger(); if (b) b.scripted = false; begin(); }      // back to a checkpoint: whatever was going on starts again
  function keep() { const s = LV.loadSave(), b = LV.S.boats; if (!b) return; s.story = s.story || {}; const o = s.story[LV.S.key]; if (o && o.saved.length > b.saved.length) return; s.story[LV.S.key] = b; LV.writeSave(); }      // the names. The finale will ask for them

  function target() {                                            // the objective line and its arrow
    const c = cur(); if (!has(c)) return null; const m = S.mari, e = S.act; if (m && !m.dead && enc()[c.calm] !== 2) return null; if (!e) return null; if (MID.is(e)) return MID.target(e);
    if (e.job === "rings") { const p = e.pts[S.i]; return p ? { x: p[0], y: p[1], t: (e.race ? "RACE  " : "FLY THE RINGS  ") + S.i + "/" + e.pts.length } : null; }
    if (e.job === "scan") { let b = null, d = 1e9; e.pts.forEach((p, i) => { if ((S.stay[i] || 0) >= T.stay) return; const q = Math.hypot(px() - p[0], py() - p[1]); if (q < d) { d = q; b = p; } }); return b ? { x: b[0], y: b[1], t: (e.what || "CHECK THE BUOYS") + "  " + Object.values(S.stay).filter(v => v >= T.stay).length + "/" + e.pts.length } : null; }
    if (e.job === "learn") { const q = S.dummies.find(z => !z.dead); return q ? { x: mx(q), y: my(q), t: "TRY IT" } : { x: e.at.x, y: e.at.y, t: "TRY IT" }; }
    if (e.job === "rescue") { const out = S.boats.filter(a => !a.dead && !a.docked).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0], n = S.boats.length - S.saved.length - S.lost.length; if (out) return { x: mx(out), y: my(out), t: "PROTECT " + out._name }; const r = enemies.find(q => q._raid && !q.dead); return r ? { x: mx(r), y: my(r), t: n ? "KEEP THEM OFF THE STATION" : "CLEAR THE RAIDERS" } : { x: e.at.x, y: e.at.y, t: "STAY CLOSE" }; } return null;
  }

  // ── Drawing ────────────────────────────────────────────────
  const pics = {};
  function station(c, st) {
    const im = getImage(st.img); if (!im.complete || !im.naturalWidth) return; const h = st.w * im.naturalHeight / im.naturalWidth, cam = ST.S.cam, z = cam.zt, x = st.x - st.w / 2, y = st.y - h / 2; if (Math.abs(st.x - cam.x) > GAME_W / z / 2 + st.w / 2 || Math.abs(st.y - cam.y) > GAME_H / z / 2 + h / 2) return;
    let p = pics[st.img]; const want = Math.min(im.naturalWidth, Math.round(st.w * z * renderScale)); if (!p || p.width < want * 0.7) { p = pics[st.img] = document.createElement("canvas"); p.width = want; p.height = Math.round(want * h / st.w); const q = p.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(im, 0, 0, p.width, p.height); q.globalCompositeOperation = "source-atop"; q.fillStyle = "rgba(5,9,22,0.34)"; q.fillRect(0, 0, p.width, p.height); }      // it lies below you, so it is darker than the ships
    c.drawImage(p, x, y, st.w, h); const f = frameCount, U = (u) => x + u * st.w, V = (v) => y + v * h; c.save(); c.globalCompositeOperation = "lighter"; for (const [u, v, col] of st.lamps || []) { const on = 0.35 + 0.65 * Math.max(0, Math.sin(f * 0.05 + u * 40)); LOOK.light(c, U(u), V(v), 16, col || "#ff5a4a", on * 0.8); }
    if (st.hot > 0) (st.fires || []).forEach(([u, v], i) => { const k = 0.7 + 0.3 * Math.sin(f * 0.21 + i * 2.1) * Math.sin(f * 0.13 + i); LOOK.light(c, U(u), V(v), 74 * k * st.hot, "#ff6a1a", 0.8 * st.hot); LOOK.light(c, U(u), V(v), 28 * k, "#ffe0a0", 0.9 * st.hot); }); c.restore();
    if (st.hot > 0.1 && typeof _thrusterParticles !== "undefined" && f % 5 === 0 && _thrusterParticles.length < 260) { const q = st.fires[(f / 5 | 0) % st.fires.length]; _thrusterParticles.push({ x: U(q[0]) + (Math.random() - 0.5) * 20, y: V(q[1]), vx: 0.5 + Math.random() * 0.5, vy: -0.5 - Math.random() * 0.6, life: 70, maxLife: 70, color: Math.random() < 0.3 ? "#ff8a3a" : "#454a55", shape: "ghost", size: 9 + Math.random() * 9 }); }
  }
  function ring(c, p, i, n) {                                    // the one you are after is bright, the next one is faint
    const r = T.ring, on = i === n, z = on ? 1 : 0.4 - (i - n) * 0.09; if (i < n || z <= 0.05) return; const q = 0.5 + 0.5 * Math.sin(frameCount * 0.12), col = on ? "#7fe0ff" : "#5a86b0"; c.save(); c.translate(p[0], p[1]); c.globalAlpha = z; c.strokeStyle = "#0a1626"; c.lineWidth = 16; c.beginPath(); c.arc(0, 0, r, 0, 6.2832); c.stroke(); c.strokeStyle = "#8b9ab0"; c.lineWidth = 11; c.stroke(); c.strokeStyle = "#3b475c"; c.lineWidth = 5; c.stroke();
    c.rotate(frameCount * (on ? 0.012 : 0.004)); for (let k = 0; k < 8; k++) { c.rotate(0.7854); c.fillStyle = "#c8d2e0"; c.fillRect(r - 10, -9, 20, 18); c.fillStyle = col; c.fillRect(r - 6, -4, 12, 8); } if (on) { c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.35 + 0.3 * q; c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r - 13, 0, 6.2832); c.stroke(); for (let k = 0; k < 8; k++) { c.rotate(0.7854); LOOK.light(c, r, 0, 20, col, 0.6); } } c.restore();
  }
  function drawWorld(c) {
    MID.drawWorld(c); const l = cur(); if (!l) return; for (const s of l.stations || []) station(c, s); const e = S.act; if (!e) return; if (e.job === "rings") for (let i = Math.min(e.pts.length, S.i + 4) - 1; i >= S.i; i--) ring(c, e.pts[i], i, S.i);
    if (e.job === "scan") e.pts.forEach((p, i) => { const s = Math.min(1, (S.stay[i] || 0) / T.stay), d = s >= 1; c.save(); c.translate(p[0], p[1]); c.globalAlpha = d ? 0.25 : 0.7; c.strokeStyle = d ? "#7dff8a" : "#7fd0ff"; c.lineWidth = 2; c.setLineDash([14, 12]); c.lineDashOffset = -frameCount * 0.5; c.beginPath(); c.arc(0, 0, T.scan, 0, 6.2832); c.stroke(); c.setLineDash([]); if (s > 0 && !d) { c.globalAlpha = 1; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, T.scan, -1.5708, -1.5708 + s * 6.2832); c.stroke(); } c.globalAlpha = d && e.look ? 0 : 1; if (e.look === "dead") { c.restore(); return; } if (e.look === "part") { A2.part(c, i); c.restore(); return; } c.fillStyle = "#59677c"; c.rotate(frameCount * 0.008); c.fillRect(-22, -4, 44, 8); c.fillRect(-4, -22, 8, 44); c.fillStyle = "#b9c6d8"; c.beginPath(); c.arc(0, 0, 11, 0, 6.2832); c.fill(); c.globalCompositeOperation = "lighter"; LOOK.light(c, 0, 0, 34, d ? "#7dff8a" : "#7fd0ff", 0.5 + 0.4 * Math.sin(frameCount * 0.1)); c.restore(); });
    if (e.job === "rescue") { const p = e.jump; c.save(); c.translate(p[0], p[1]); c.globalAlpha = 0.5 + 0.2 * Math.sin(frameCount * 0.08); c.strokeStyle = "#7fb0ff"; c.lineWidth = 3; for (let k = 0; k < 3; k++) { const r = 120 - ((frameCount * 0.5 + k * 40) % 120); c.beginPath(); c.arc(0, 0, r, 0, 6.2832); c.stroke(); } c.globalAlpha = 0.9; c.fillStyle = "#bcd4ff"; c.font = "bold 13px monospace"; c.textAlign = "center"; c.fillText("SAFE TO JUMP", 0, 150); c.restore(); }
  }
  const low = () => MID.low() || (S.act && S.act.job === "rescue" ? 40 : S.mari && !S.mari.dead ? 62 : RIV.on() ? 38 : A2.low() || EAT.low() || A3.low());      // what people say moves down to leave room for the boats
  function drawHUD(c) {
    MID.drawHUD(c); if (!cur() || EV.on()) return; const b = box(), u = HUD.U(); if (b) SIM.box(c, b); const l = S.act && S.act.job === "rescue" ? S.boats : S.mari && !S.mari.dead ? [S.mari] : []; if (!l.length) return; const w = Math.min(86 * u, (GAME_W * 0.52) / l.length - 7 * u), y = (S.mari && !S.act ? 66 : 44) * u;
    l.forEach((a, i) => { const x = GAME_W / 2 + (i - l.length / 2) * (w + 7 * u) + 3 * u, k = a.away ? 1 : a.dead ? 0 : a.hp / a.maxHp, col = a.away ? "#7fb0ff" : k > 0.5 ? "#7dff8a" : k > 0.25 ? "#ffb04a" : "#ff4a3a"; c.globalAlpha = 0.6; c.fillStyle = "#050a14"; c.fillRect(x, y, w, 5 * u); c.globalAlpha = a.docked ? 0.35 : 1; c.fillStyle = col; c.fillRect(x, y, w * k, 5 * u); HUD.text(c, a.away ? "SAFE" : a._name, x + w / 2, y + 14 * u, a.away ? "#9fc4ff" : a.dead ? "#ff6a5a" : "#cfe0f0", (ST.S.touch ? 6.4 : 7) * u, "center", a.docked ? 0.6 : 1); });
  }
  return { talk, low, T, S, LEARN, begin, guns, start, step, tick, undo, keep, target, sail, drawWorld, drawHUD, has };
})();
