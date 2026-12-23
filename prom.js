// prom.js - the Prometheus, the STORM EYE of Low Sky (V1.23.0). Module EYE. Story Mode only. Like dread.js: its other attacks are in foes.js, its parts in kit.js.
//
//   1  THE FENCE   it sends out live drones that fly round it with lightning between them, and it is POWERED while they do. They are charged, all of them on one wire:
//                  one spark and the whole fence goes, and it takes the shock. Or hook one out of the ring and you have a live bomb
//   2  THE CLAWS   it comes for you. PARRY it and a claw snaps off: a bone blade that cuts through things and flies back onto your rope. Do not, and it holds you in front of its cannon
//   3  THE STORM   the eye opens and drinks lightning, and the lightning goes where YOU are. So be over the eye when it is aimed, and be gone when it lands. Three and the eye bursts.
//                  A device of the Beacon is a lightning rod. If nobody does anything the eye fires, all the way round
const EYE = (function () {
  "use strict";
  const T = {
    n: 4, R: 285, spin: 0.013, fenceHit: 0.07, powered: 0.4, shortStun: 110, shortHp: 0.05, shortCrack: 0.7,
    snapHp: 0.05, snapStun: 85, cuts: 6, bladeSpeed: 19, bladeCrack: 0.3, hold: 54, holdDmg: 0.2,
    eye: [0.4555, 0.5], need: 3, spark: 0.2, rod: 620, boltR: 100, boltT: 48, eyeHp: 0.14, eyeStun: 180, near: 120,
  };
  const S = { said: {}, held: null, zap: 0, shorts: 0, snaps: 0 }, mx = (e) => e.x + e.w / 2, my = (e) => e.y + e.h / 2, px = () => mx(player), py = () => my(player), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const say = (x, y, s, c, z, t) => FX.label(x, y, s, c, z || 14, t || 60), snd = (n, x, o) => SND.play(n, Object.assign({ x }, o)), at = (e, q) => KIT.pt(e, q[0], q[1]);
  const is = (e) => !!e && e.type === "Prometheus" && !!e.kit && !e.isAlly && !e._god, O = (e) => e._pr || (e._pr = { spin: 0, over: 0, open: 0, flash: 0 }), atks = () => FOE.B.Prometheus.atks;
  function reset() { S.said = {}; S.held = null; S.zap = 0; }
  function tell(k) { if (S.said[k]) return; const L = window.GH_BOSS && GH_BOSS[k]; if (L) { S.said[k] = 1; RX.speak(L[Math.random() * L.length | 0]); } }

  // ── 1. The fence ───────────────────────────────────────────
  const ring = (e) => enemies.filter(q => !q.dead && q._guard && q._guard.e === e).sort((a, b) => a._guard.i - b._guard.i), powered = (e) => is(e) && ring(e).length >= 2;
  function fence(e) { const n = T.n - (KIT.count(e, "bay") === 2 ? 0 : 1); for (let i = 0; i < n; i++) { const L = KIT.live(e, "bay"), w = L.length ? KIT.at(e, L[i % L.length].id) : { x: mx(e), y: my(e) }; FOE.drone(e, w.x, w.y, (e.rotation || 0) + i * 6.2832 / n); const q = enemies[enemies.length - 1]; q._guard = { e, i, n, t: 0 }; q._warp = 0; } tell("fence"); }
  // foes.js asks first: a drone in the ring does not think, it flies the ring. true = done
  function guard(q) {
    const g = q._guard, e = g.e; if (e.dead || !e.kit) { q._guard = null; return false; } const o = O(e), h = GN.S.hook; if (h && h.st === "on" && h.ref === q) { q._guard = null; q._hot = true; RX.note("live", 70); say(mx(q), my(q) - 18, "LIVE, ON YOUR ROPE", "#9cff8a", 13, 54); snd("arc", mx(q)); return false; }
    g.t++; const a = o.spin + g.i / g.n * 6.2832, k = Math.min(1, g.t / 45), R = T.R * k, x = mx(e) + Math.cos(a) * R, y = my(e) + Math.sin(a) * R; q.x += (x - mx(q)) * (0.08 + 0.3 * k); q.y += (y - my(q)) * (0.08 + 0.3 * k); q.vx = q.vy = 0; q.rotation = a + 1.5708; q.stunTimer = 0; if (q._fb) { q._fb.a = null; q._fb.cd = 60; } return true;
  }
  // the wires: neighbours only, and only the ones that are out there
  function wires(e) { const L = ring(e).filter(q => q._guard.t > 40), W = []; if (L.length < 2) return W; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; if (L.length === 2 && i) break; W.push([mx(a), my(a), mx(b), my(b)]); } return W; }
  // a spark touched one of them: it runs round the wire
  function short(e, first) {
    const L = ring(e); if (!L.length || O(e).going) return; O(e).going = true; const i0 = Math.max(0, L.indexOf(first)); S.shorts++; snd("arc", mx(first || e), { pitch: 0.7 });
    L.map((q, i) => L[(i0 + i) % L.length]).forEach((q, i, A) => RX.later(1 + i * 5, () => { const p = i ? A[i - 1] : null, x = mx(q), y = my(q); if (p) beamFlashes.push({ x1: mx(p), y1: my(p), x2: x, y2: y, life: 16, maxLife: 16, color: "#bff4ff", width: 9 }); beamFlashes.push({ x1: x, y1: y, x2: mx(e), y2: my(e), life: 16, maxLife: 16, color: "#7fe7ff", width: 6 }); LOOK.explode(x, y, 90, 0, 0); snd("boom", x, { pitch: 1.4, volume: 0.6 }); if (!q.dead) { q._guard = null; killEnemy(q, "bullet"); } }));
    RX.later(3 + L.length * 5, () => { O(e).going = false; if (e.dead) return; GN.shock(e, 1.4); e.stunTimer = Math.max(e.stunTimer || 0, T.shortStun); e._fb.a = null; e.hp = Math.max(1, e.hp - e.maxHp * T.shortHp); RX.crack(e, T.shortCrack, mx(e), my(e)); FX.ring("ring", mx(e), my(e), 20, 380, 22, "#7fe7ff", 1, 7); addShake(6); FX.hitStop(4); GN.K.buzz(60, "short"); RX.note("short", 200); say(mx(e), my(e) - 70, "SHORT CIRCUIT", "#7fe7ff", 22, 90); snd("arc", mx(e), { pitch: 0.5 }); });
  }
  // a live drone meets something: it goes up (guns.js crashCheck)
  function bang(q, e) { if (!q._hot) return false; q._hot = false; const x = mx(q), y = my(q); if (!q.dead) { q.hp = 0; killEnemy(q, "bullet"); } RX.blast(x, y, 165, 6, { col: "#7fe7ff" }); if (e && !e.dead) { GN.shock(e, 0.8); if (is(e) && ring(e).length) short(e, ring(e)[0]); } RX.note("bang", 90); say(x, y - 16, "LIVE BOMB", "#7fe7ff", 15, 50); return true; }

  // ── 2. The claws ───────────────────────────────────────────
  // it was parried: the claw on your side snaps
  function snap(e) {
    if (!is(e)) return false; const L = KIT.live(e, "claw"); if (!L.length) return false; const q = L.map(c => { const w = KIT.at(e, c.id); return [Math.hypot(w.x - px(), w.y - py()), c.id]; }).sort((a, b) => a[0] - b[0])[0][1]; RX.st(e).how = "pull"; const d = KIT.breakPart(e, q, true); S.held = null; S.snaps++;
    e._fb.a = null; e._fb.cd = 60; e.stunTimer = Math.max(e.stunTimer || 0, T.snapStun); e.hp = Math.max(1, e.hp - e.maxHp * T.snapHp); addShake(7); FX.hitStop(5); GN.K.buzz(70, "snap"); RX.note("snap", 200); snd("rip", mx(e)); snd("clang", mx(e), { pitch: 0.6 }); const p = GN.K.pc(), a = Math.atan2(p.y - my(e), p.x - mx(e)); say(p.x, p.y - 40, "CLAW SNAPPED OFF", "#9cff8a", 20, 80); ST.addMomentum(25); tell("snap");
    if (d) { _debrisArea -= d.w * d.h; d.w = d.h = 78; _debrisArea += d.w * d.h; d.x = p.x + Math.cos(a) * 60 - 39; d.y = p.y + Math.sin(a) * 60 - 39; d.vx = d.vy = 0; d.hp = d.maxHp = 2000; d.life = 1800; d._blade = T.cuts; d._own = 0; d._free = 0; catchIt(d); } return true;
  }
  function catchIt(d) { if (GN.S.hook || player.dead) return false; const p = GN.K.pc(); GN.S.hook = { st: "on", kind: "debris", ref: d, heavy: false, L: clamp(Math.hypot(mx(d) - p.x, my(d) - p.y), GN.T.hook.minL, 200), w: GN.T.hook.wLight, lx: d.x, ly: d.y, t: GN.T.hook.life, cd: 0, tearCd: 99, vx: 0, vy: 0, x: p.x, y: p.y, trav: 0 }; d._back = 0; d._thrown = 0; return true; }
  // react.js: a loose thing hit a ship. A blade goes on
  function cut(e, d, x, y) { if (!(d._blade > 0)) return false; d._blade--; RX.note("blade", 60); snd("saw", x, { pitch: 0.8 }); snd("clang", x, { pitch: 1.3, volume: 0.6 }); FX.burst(x, y, 12, 7, 18, 2.4, "#ffe6b0"); RX.crack(e, e.w > 400 ? T.bladeCrack * 1.45 : 1, x, y); if (!d._blade) { d.dead = true; _debrisArea -= d.w * d.h; say(x, y - 18, "WORN OUT", "#c9b48a", 12, 40); FX.burst(x, y, 20, 6, 24, 2.8, "#f0d8a8"); if (GN.S.hook && GN.S.hook.ref === d) { GN.S.hook = null; player._hookBoost = 0; } } return true; }
  function bladeStep(d) {
    const h = GN.S.hook; if (h && h.ref === d) { d._back = 0; d._out = 0; return; } d.rot += 0.42;
    if (d._thrown > 0) { d._out = (d._out || 0) + 1; if (d._out > 34) { d._thrown = 0; d._back = 1; } } else if (d._out) { d._back = 1; }
    if (!d._back) return; const dx = px() - mx(d), dy = py() - my(d), r = Math.hypot(dx, dy) || 1; d.vx = dx / r * T.bladeSpeed; d.vy = dy / r * T.bladeSpeed; d.ghost = true; if (r < 60) { d.vx = d.vy = 0; d._back = 0; d._out = 0; if (catchIt(d)) { snd("catch", mx(d)); } return; } if (!GN.S.flung.some(f => f.ref === d)) GN.S.flung.push({ ref: d, kind: "debris", t: 90 });
  }
  // the lunge ran into you
  function grab(e) {
    if (S.held || player.dead) return; if (GN.S.parryT > 0) { FOE.swat(null, "PARRIED"); snap(e); return; } if (player.dodgeIFrames > 0) { STY.feed("graze", 25); e._fb.t = Math.max(e._fb.t, 92); return; }
    S.held = { e, t: 0 }; e._fb.a = null; e._fb.cd = 70; if (GN.S.hook) GN.releaseHook(); snd("claw", px()); addShake(5); say(px(), player.y - 24, "GRABBED: DASH OUT", "#ff5a4a", 17, 60); tell("grab");
  }
  function holdStep() {
    const H = S.held; if (!H) return; const e = H.e; if (e.dead || player.dead || !(KIT.count(e, "claw") > 0) || e.stunTimer > 0) { S.held = null; return; }
    if (H.t > 3 && (ST.S.dashT > 0 || GN.S.parryT > 0)) { S.held = null; if (GN.S.parryT > 0) snap(e); else { say(px(), player.y - 20, "SLIPPED OUT", "#9cff8a", 14, 44); RX.note("slip", 60); player.dodgeIFrames = Math.max(player.dodgeIFrames || 0, 20); } return; }
    const w = KIT.pt(e, -0.07, 0.5); player.x += (w.x - px()) * 0.5; player.y += (w.y - py()) * 0.5; player.vx = player.vy = 0; e._fb.a = null; e._fb.cd = 50; e.vx *= 0.5; e.vy *= 0.5;
    if (++H.t >= T.hold) { S.held = null; const a = e.rotation || 0; if (KIT.has(e, "skull")) { const m = KIT.pt(e, 0, 0.5); LOOK.explode(m.x, m.y, 150, 0, 0); snd("foeShell", m.x); player.dodgeIFrames = 0; FOE.hurtPlayer(T.holdDmg); } player.vx = Math.cos(a) * 22; player.vy = Math.sin(a) * 22; player.dodgeIFrames = 30; addShake(7); }
  }

  // ── 3. The storm ───────────────────────────────────────────
  const drinking = (e) => is(e) && KIT.has(e, "eye") && e._fb && e._fb.a === "storm" && e._fb.t < atks().storm.wind && !(e.stunTimer > 0);
  // where the next one goes: a device if there is one near, or you
  function rod(e) { let b = null, bd = T.rod; for (const v of GN.S.dev) { if (v.dead) continue; const d = Math.hypot(GN.K.bcx(v) - mx(e), GN.K.bcy(v) - my(e)); if (d < bd) { bd = d; b = v; } } return b; }
  function call(e) { const v = rod(e), x = v ? GN.K.bcx(v) : px() + player.vx * 6, y = v ? GN.K.bcy(v) : py() + player.vy * 6; FOE.mark(e, mx(e), my(e), x, y, T.boltT, T.boltR, "bolt"); e._shotF = -99; }
  // foes.js: lightning came down (hers or the level's own)
  function bolt(m) { for (const e of enemies) { if (e.dead || !drinking(e)) continue; const q = at(e, T.eye); if (Math.hypot(q.x - m.x, q.y - m.y) > m.r + T.near) continue; for (let i = 0; i < 3; i++) beamFlashes.push({ x1: m.x, y1: m.y, x2: q.x + (Math.random() - 0.5) * 20, y2: q.y + (Math.random() - 0.5) * 20, life: 14, maxLife: 14, color: "#dff0ff", width: 7 }); over(e, 1); } }
  function over(e, n) { const o = O(e), q = at(e, T.eye); o.over = Math.min(T.need, o.over + n); o.flash = 10; if (n >= 1) { say(q.x, q.y - 50, "OVERLOAD " + Math.floor(o.over + 0.01) + "/" + T.need, "#7fe7ff", 17, 50); snd("arc", q.x, { pitch: 0.7 + o.over * 0.25 }); addShake(4); } if (o.over >= T.need - 0.001) burst(e); }
  function burst(e) { const o = O(e), q = at(e, T.eye), b = e._fb; o.over = 0; b.a = null; b.cd = 90; e.stunTimer = T.eyeStun; RX.st(e).how = "spark"; KIT.breakPart(e, "eye", true); RX.openAll(e); e.hp -= e.maxHp * T.eyeHp; for (let i = FOE.S.marks.length - 1; i >= 0; i--) if (FOE.S.marks[i].e === e) FOE.S.marks.splice(i, 1); LOOK.explode(q.x, q.y, 420, 0, 0); FX.ring("ring", q.x, q.y, 20, 700, 30, "#7fe7ff", 1, 9); addShake(10); FX.hitStop(6); GN.K.buzz(90, "eye"); snd("boom", q.x); snd("roar", q.x, { pitch: 1.6 }); GN.shock(e, 2); RX.note("eye", 260); say(q.x, q.y - 60, "THE EYE BURSTS", "#7fe7ff", 24, 100); tell("eye"); if (e.hp <= 0 && !e.dead) killEnemy(e, "bullet"); }
  // nobody stopped it: two beams, most of the way round
  function fire(e, D) { const a = Math.atan2(D.y - my(e), D.x - mx(e)), s = Math.random() < 0.5 ? 1 : -1; O(e).over = 0; for (const k of [0, Math.PI]) FOE.S.beams.push({ e, id: "eye", u: T.eye[0], v: T.eye[1], a0: a + k - s * 0.9, a1: a + k + s * 2.3, t: 0, wind: 26, T: 120, w: 11 }); snd("charge", mx(e)); }

  // ── Every step ─────────────────────────────────────────────
  function phase(e, p) { if (!is(e)) return; S.held = null; const r = RX.st(e); if (p === 2) { r.use = {}; } if (p === 3) { RX.openAll(e); r.use = {}; } }
  function tick() {
    if (S.zap > 0) S.zap--; holdStep(); for (const d of debris) if (!d.dead && d._blade > 0) bladeStep(d);
    for (const e of enemies) {
      if (e.dead || !is(e) || !e._fb) continue; const o = O(e), b = e._fb, f = e.hp / e.maxHp, lim = b.ph === 1 ? 0.66 : b.ph === 2 ? 0.33 : 0; o.spin += T.spin; if (o.flash > 0) o.flash--; o.open += ((b.a === "storm" && KIT.has(e, "eye") ? 1 : 0) - o.open) * 0.08;
      if (lim && f <= lim) { e.hp = Math.max(e.hp, e.maxHp * (lim - 0.05)); e.stunTimer = 0; FOE.phase(e, b); }
      if (drinking(e)) tell("storm"); else if (b.a !== "storm") o.over = 0;
      if (S.zap <= 0 && !player.dead) for (const w of wires(e)) if (GN.K.segDist(px(), py(), w[0], w[1], w[2], w[3]) < 12 + ST.hurtW() * 0.4 && !(player.dodgeIFrames > 0)) { S.zap = 45; FOE.hurtPlayer(T.fenceHit, "laser"); const a = Math.atan2(py() - my(e), px() - mx(e)), out = Math.hypot(px() - mx(e), py() - my(e)) < T.R * 0.8 ? -1 : 1; player.vx += Math.cos(a) * 9 * out; player.vy += Math.sin(a) * 9 * out; say(px(), player.y - 16, "ZAPPED", "#7fe7ff", 13, 34); snd("arc", px()); break; }
    }
  }
  // react.js, before the damage: how much of it gets through
  function shield(e) { if (!powered(e)) return 1; if (frameCount - (O(e).pwT || -99) > 40) { O(e).pwT = frameCount; say(mx(e), my(e) - 50, "POWERED: BREAK THE FENCE", "#7fe7ff", 12, 36); } return T.powered; }
  // react.js, after it: true = that was all
  function hit(e, b, k, x, y) { if (k !== "spark") return false; if (e._guard) { short(e._guard.e, e); return false; } if (!drinking(e)) return false; const q = at(e, T.eye); if (Math.hypot(q.x - x, q.y - y) > T.near) return false; over(e, b.charged ? 0.6 : b._arc ? 0.03 : T.spark); return e.stunTimer > 0; }
  // the hitscan line itself: a wire counts too
  function lineHit(x1, y1, x2, y2) { for (const e of enemies) { if (e.dead || !is(e)) continue; const L = ring(e); if (L.length < 2) continue; for (const q of L) if (GN.K.segDist(mx(q), my(q), x1, y1, x2, y2) < q.w * 0.5 + 12) { short(e, q); return; } } }
  function status(e) {
    if (!is(e) || !e._fb) return null; const o = O(e), b = e._fb; if (S.held && S.held.e === e) return ["IT HAS YOU: DASH OR PARRY", "#ff5a4a", S.held.t / T.hold]; if (powered(e)) return ["POWERED: ONE SPARK INTO THE FENCE", "#7fe7ff", 0]; if (b.a === "snatch" && b.t < 70 && !(e.stunTimer > 0)) return ["IT COMES FOR YOU: PARRY", "#ffe14a", 0]; if (drinking(e)) return [rod(e) ? "THE LIGHTNING GOES FOR YOUR DEVICE" : "THE LIGHTNING FOLLOWS YOU: LEAD IT OVER THE EYE", "#7fe7ff", o.over / T.need]; if (debris.some(d => !d.dead && d._blade > 0) && !(GN.S.hook && GN.S.hook.ref._blade)) return null; if (GN.S.hook && GN.S.hook.ref && GN.S.hook.ref._blade > 0) return ["ITS CLAW, " + GN.S.hook.ref._blade + " CUTS LEFT: LET GO TO THROW", "#9cff8a", 0]; return null;
  }

  // ── What you see ───────────────────────────────────────────
  // all the lightning of a frame is one line: collected first, stroked once (many wide strokes cost a millisecond or two)
  const Z = []; function wire(c, x1, y1, x2, y2) { Z.push(x1, y1, x2, y2); }
  function strike(c) {
    if (!Z.length) return; c.beginPath(); for (let k = 0; k < Z.length; k += 4) { const x1 = Z[k], y1 = Z[k + 1], dx = Z[k + 2] - x1, dy = Z[k + 3] - y1, L = Math.hypot(dx, dy) || 1, n = Math.max(2, Math.min(11, L / 34 | 0)), amp = Math.min(11, 3 + L * 0.03); c.moveTo(x1, y1); for (let i = 1; i < n; i++) { const r = (Math.random() - 0.5) * 2 * amp; c.lineTo(x1 + dx * i / n - dy / L * r, y1 + dy * i / n + dx / L * r); } c.lineTo(Z[k + 2], Z[k + 3]); }
    c.globalCompositeOperation = "source-over"; c.lineCap = "butt"; c.lineJoin = "bevel"; if (gameSettings.quality !== "low") { c.globalAlpha = 0.34; c.strokeStyle = "#5ab8ff"; c.lineWidth = 8; c.stroke(); } c.globalAlpha = 1; c.strokeStyle = "#e6f8ff"; c.lineWidth = 2.4; c.stroke(); Z.length = 0;
  }
  function draw(c) {
    const t = frameCount; c.save(); c.lineCap = "round"; c.lineJoin = "round";
    for (const e of enemies) {
      if (e.dead || !is(e) || !e._fb) continue; const o = O(e), b = e._fb, q = at(e, T.eye); c.globalCompositeOperation = "lighter";
      for (const w of wires(e)) wire(c, w[0], w[1], w[2], w[3]); for (const g of ring(e)) { LOOK.light(c, mx(g), my(g), 44, "#7fe7ff", 0.55 + 0.25 * Math.sin(t * 0.3 + g._guard.i)); if (powered(e) && (t + g._guard.i * 7) % 28 < 9) wire(c, mx(g), my(g), mx(e), my(e)); }
      if (o.open > 0.03 && KIT.has(e, "eye")) {                  // the eye drinks
        const A = atks().storm, k = drinking(e) ? b.t / A.wind : 1, R = e.w * 0.052, v = o.over / T.need; LOOK.light(c, q.x, q.y, R * (3 + 3.5 * k), o.flash > 0 ? "#ffffff" : "#5ad0ff", 0.75 * o.open); if (t % 3 === 0 || o.flash > 0) for (let i = 0; i < 2 + 3 * v; i++) { const a = Math.random() * 6.2832, r = R * (2 + 2.5 * Math.random()); wire(c, q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, q.x, q.y); }
        c.globalCompositeOperation = "source-over"; RX.orb(c, q.x, q.y, R * (0.55 + 0.5 * k) * o.open, o.flash > 0 ? "#ffffff" : "#7fe7ff", t); if (drinking(e)) { c.globalAlpha = 0.9; c.lineWidth = 5; c.strokeStyle = "rgba(0,0,0,0.6)"; c.beginPath(); c.arc(q.x, q.y, 62, 0, 6.2832); c.stroke(); c.strokeStyle = "#ff8a4a"; c.beginPath(); c.arc(q.x, q.y, 62, -1.57, -1.57 + 6.2832 * k); c.stroke(); c.setLineDash([8, 9]); c.lineDashOffset = -t; c.lineWidth = 2; c.strokeStyle = "#7fe7ff"; c.globalAlpha = 0.65; c.beginPath(); c.arc(q.x, q.y, T.near + 20, 0, 6.2832); c.stroke(); c.setLineDash([]); for (let i = 0; i < T.need; i++) { const a = -1.57 + (i - (T.need - 1) / 2) * 0.42; c.globalAlpha = 1; c.fillStyle = o.over >= i + 0.999 ? "#7fe7ff" : "#12202c"; c.strokeStyle = "#7fe7ff"; c.beginPath(); c.arc(q.x + Math.cos(a) * 82, q.y + Math.sin(a) * 82, 7, 0, 6.2832); c.fill(); c.stroke(); } }
      }
      c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
      if (b.a === "snatch" && b.t < A0() && b.la !== undefined && !(e.stunTimer > 0)) { const k = b.t / A0(), W = 120, L = 620, n = KIT.pt(e, 0, 0.5); c.save(); c.translate(n.x, n.y); c.rotate(b.la); c.globalAlpha = 0.05 + 0.09 * k; c.fillStyle = "#ffe14a"; c.fillRect(0, -W, L, W * 2); c.globalAlpha = 0.35 + 0.5 * k; c.strokeStyle = b.t > 28 ? "#ffffff" : "#ffe14a"; c.lineWidth = 3; for (let i = 0; i < 4; i++) { const X = ((i / 4 + t * 0.02) % 1) * L; c.beginPath(); c.moveTo(X - 26, -W * 0.6); c.lineTo(X + 18, 0); c.lineTo(X - 26, W * 0.6); c.stroke(); } c.restore(); }
      if (S.held && S.held.e === e) { c.globalAlpha = 0.9; c.strokeStyle = "#ff5a4a"; c.lineWidth = 5; c.beginPath(); c.arc(px(), py(), 44, -1.57, -1.57 + 6.2832 * S.held.t / T.hold); c.stroke(); }
    }
    for (const q of enemies) if (!q.dead && q._hot) { c.globalCompositeOperation = "lighter"; LOOK.light(c, mx(q), my(q), 54, "#7fe7ff", 0.8); for (let i = 0; i < 2; i++) { const a = Math.random() * 6.2832; wire(c, mx(q), my(q), mx(q) + Math.cos(a) * 38, my(q) + Math.sin(a) * 38); } c.globalCompositeOperation = "source-over"; }
    for (const d of debris) if (!d.dead && d._blade > 0) { c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 0.3); c.strokeStyle = "#ffe6b0"; c.lineWidth = 2.5; c.beginPath(); c.arc(mx(d), my(d), 52, 0, 6.2832); c.stroke(); if (d._out > 0) { c.globalAlpha = 0.5; c.lineWidth = 9; c.beginPath(); c.arc(mx(d), my(d), 44, t * 0.5, t * 0.5 + 2.2); c.stroke(); } }
    strike(c); c.restore();
  }
  const A0 = () => atks().snatch.wind;
  return { T, S, O, is, reset, ring, powered, fence, guard, wires, short, bang, snap, cut, grab, drinking, rod, call, bolt, over, burst, fire, phase, tick, shield, hit, lineHit, status, draw, tell };
})();
