// snuffer.js - the machine that puts suns out (V1.33.0). Module SNF. It lives in THE DARK SUN (levels/l14.js).
//
//   IT SEES LIGHT   and nothing else. A burning lamp first, then a ball, a beacon device, and you if you shine (dark.js decides that). Go dark and it only knows where you were.
//   IT EATS LIGHT   it comes at it with the mouth open. You: a wind-up you can see, then a charge in a straight line.
//   IT CHOKES       nothing gets through from outside. A ball it swallows sits in its throat for a moment: shoot it there. In the hunt that only stuns it, in the last fight it is the only way to hurt it.
//   LAMPS           three old lamps power the gate. Stay next to one and it burns, and then the Snuffer comes to eat it, so do not be there.
//   At the end everything it ever swallowed comes out again, and the sun is on for a while.
// The pictures are baked in 3D (tools/model/snuffer.html): the head with its jaws in five steps, the light inside it, and the bones of the tail, which follow it one by one.
const SNF = (function () {
  "use strict";
  const T = { U: 74, hp: 6, feel: 300, whip: 0.1, roam: 2.7, hunt: 4.3, rush: 9, turn: 0.024, see: 1150, ball: 1500, wind: 50, charge: 32, dash: 19, brake: 74, gulp: 200, stun: 230, hurtStun: 130, bite: 0.7, bump: 0.12, stay: [70, 110, 150], near: 150, lampR: 620, tail: 8, link: 60 };
  const TAU = 6.2832, S = { on: false, e: null, lamps: [], dawn: 0, hp: 0, said: {}, off: 0, boss: 0, fed: 0, bites: 0, blasts: 0 };
  const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, cx = (b) => b.x + (b.w || 0) / 2, cy = (b) => b.y + (b.h || 0) / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), enc = () => (S.lab ? S.lab.enc : LV.S.enc || {}), save = () => { if (!S.lab) LV.saveCheckpoint(); };
  const lev = () => (LAB.on() ? S.lab : LV.on() && LV.cur() && LV.cur().snuffer ? LV.cur() : null), say = (x, y, s, c, z, t) => FX.label(x, y, s, c, z || 15, t || 70), snd = (n, x, o) => SND.play(n, Object.assign({ x }, o));
  const pic = (n) => getImage(n + ".webp"), ok = (i) => i.complete && i.naturalWidth > 0;

  function begin() {                                             // level.js, when a level starts
    Object.assign(S, { on: false, e: null, lamps: [], dawn: 0, hp: 0, said: {}, off: 0, boss: 0, fed: 0, bites: 0, blasts: 0, dead: null, show: null, film: 0, lab: null }); const c = lev(); if (!c) return; S.on = true; NOX.on(0.965); NOX.S.a = 0.965; NOX.S.head = true;
    for (const f of ["Snuffer3D", "Snuffer3D_glow", "SnufferTail3D", "Lamp3D", "DeadSun", "LiveSun"]) pic(f); S.lamps = c.lamps.map((l, i) => ({ id: l[0], x: l[1], y: l[2], stay: 0, burn: 0, dead: false, i }));
  }
  function restore() { if (!S.on) return; const E = enc(); NOX.on(0.965); S.e = null; S.boss = 0; S.dawn = 0; S.dead = null; S.film = 0; S.off = 0; NOX.S.head = true; for (const l of S.lamps) { l.stay = 0; l.dead = E[l.id] === 2; l.burn = 0; } if (E.meet === 2) spawn(px() + 1500, py() - 900); }      // back at a checkpoint
  function close() { S.on = false; S.e = null; S.lab = null; S.boss = 0; S.dawn = 0; }
  // the test lab: only the last fight, as often as you like
  function lab(v) { close(); if (!v) { MUS.force("auto"); NOX.on(LAB.S.val.nox ? 0 : 0.965); NOX.S.head = !LAB.S.val.head; return; } begin(); S.lab = { snuffer: true, lamps: [], meet: {}, last: { at: [px(), py()], r: 0 }, enc: { e1: 2, meet: 2, lamps: 2 }, n: 0 }; S.on = true; spawn(px() + 900, py() - 500); S.lab.enc.boss = 1; NOX.on(0.965); }
  function spawn(x, y) { const a = Math.atan2(py() - y, px() - x), e = { x, y, w: 0, h: 0, a, rotation: a, v: 0, open: 0, mode: "roam", t: 0, cd: 120, see: 0, ang: Math.random() * 6, tail: [], glow: 0.25, last: 0, bumpT: 0, rage: 0 }; for (let i = 0; i < T.tail; i++) e.tail.push({ x: x - Math.cos(a) * (150 + i * T.link), y: y - Math.sin(a) * (150 + i * T.link), a }); S.e = e; return e; }
  const lip = (e, d) => [e.x + Math.cos(e.a) * d, e.y + Math.sin(e.a) * d];
  function tell(k) { if (S.said[k]) return; const l = ((window.GH_LINES || {})[LV.S.key] || {})["say_" + k]; if (!l || EV.S.line) return; S.said[k] = 1; EV.play({ id: "snf_" + k, steps: [].concat(...l.map(([w, s]) => [{ say: s, who: w, t: 60 + s.length * 3 }, { wait: 8 }])) }); }

  // ── What shines, and how much it wants it ──
  function best(e) {
    let b = null, bs = 0; const look = (o, x, y, B, R, kind) => { const d = Math.hypot(x - e.x, y - e.y); if (d > R) return; const s = B / (d + 350); if (s > bs) { bs = s; b = { o, x, y, d, kind }; } };
    for (const l of S.lamps) if (l.burn > 0) look(l, l.x, l.y, 9, 9999, "lamp"); for (const q of playerBullets) if (q._ball && !q.dead) look(q, cx(q), cy(q), 4.2, T.ball, "ball"); for (const d of GN.S.dev) if (!d.dead) look(d, cx(d), cy(d), 2.2, T.ball, "dev");
    if (!player.dead && !NOX.S.dark && !(ST.S.deadT > 0)) look(player, px(), py(), NOX.S.head ? 2 : 1.5, NOX.S.head ? T.see : T.see * 0.7, "you"); else if (!player.dead && NOX.S.dark && !(ST.S.deadT > 0)) look(player, px(), py(), 1.4, T.feel, "you"); return b;      // dark, but close enough to feel your engine
  }
  const mode = (e, m) => { e.mode = m; e.t = 0; };
  function steer(e, x, y, k) { const d = wrap(Math.atan2(y - e.y, x - e.x) - e.a), m = T.turn * (k || 1); e.a += clamp(d, -m, m); return Math.abs(d); }

  // ── Every step ─────────────────────────────────────────────
  function step() {
    if (!S.on || !lev()) return; if (S.dawn) { S.dawn++; for (const q of enemies) if (!q.dead && !q._lv) { q.dead = true; LOOK.explode(cx(q), cy(q), q.w, 0, 0); } dead(); if (S.lab && S.dawn > 420) { LAB.S.saw.snf = 1; LAB.flip("snf", true); } return; }
    if (S.off > 0 && --S.off === 0) { NOX.S.head = true; snd("ui", px()); say(px(), player.y - 26, "HEADLIGHT BACK", "#b9d4ff", 12, 50); } meet(); lamps(); const e = S.e; if (!e) return; if (enc().boss === 1 && !S.boss) start(e);
    const p2 = S.boss && S.hp <= 4, p3 = S.boss && S.hp <= 2, k = (S.boss ? 1.12 : 1) + (p2 ? 0.12 : 0) + (p3 ? 0.12 : 0); e.t++; if (e.cd > 0) e.cd--; if (e.bumpT > 0) e.bumpT--; if (S.boss) boss(e, p2, p3); let v = 0, op = 0, gl = 0.22 + (S.boss ? (T.hp - S.hp) * 0.1 : 0); const b = e.mode === "roam" || e.mode === "hunt" ? best(e) : null; e.see = b && b.kind === "you" ? 1 : b ? 2 : 0;
    if ((e.mode === "roam" || e.mode === "hunt") && e.rage > 0) {      // after every ball it is angry first: it comes for you, light or no light, and it is not hungry
      const w = NOX.S.dark && NOX.S.last ? NOX.S.last : { x: px(), y: py() }, d = Math.hypot(w.x - e.x, w.y - e.y), off = steer(e, w.x, w.y, 2.4); v = d > 520 ? T.rush : 2.4; if (d < 620 && off < 0.4) { e.rage--; mode(e, "wind"); e.see = 1; }
    } else if (e.mode === "roam" || e.mode === "hunt") {
      if (b) {
        if (e.mode === "roam") { mode(e, "hunt"); if (b.kind === "you" && frameCount - e.last > 260) { snd("roar", e.x, { volume: 0.55, pitch: 0.7 }); say(px(), player.y - 34, NOX.S.dark ? "TOO CLOSE" : "IT SEES YOU", "#ff8a4a", 15, 60); tell("sees"); } } if (b.kind === "you") e.last = frameCount;
        const off = steer(e, b.x, b.y, k * (b.d > 900 ? 1.7 : 1)); e.lx = b.x; e.ly = b.y; v = (b.d > 900 ? T.rush : T.hunt * k) * (off > 1 ? 0.55 : 1);
        if (b.kind === "you") { if (b.d < 470 && off < 0.4 && e.cd <= 0) mode(e, "wind"); } else if (b.d < 420) { op = clamp((420 - b.d) / 230, 0, 1); gl = 0.7; pull(e, 0.16); v = Math.max(3, Math.min(v, b.d * 0.022 + 2)); if (b.d < 66 + (b.kind === "lamp" ? 40 : 0)) swallow(e, b); }
      } else if (e.lx !== undefined && Math.hypot(e.lx - e.x, e.ly - e.y) > 120 && e.t < 420) { if (e.mode === "hunt") { mode(e, "roam"); } if (NOX.S.last && NOX.S.dark) { e.lx = NOX.S.last.x; e.ly = NOX.S.last.y; } steer(e, e.lx, e.ly, k); v = T.roam * 1.15; }
      else { if (e.mode === "hunt") { mode(e, "roam"); } e.lx = undefined; e.ang += 0.0042; const R = S.boss ? 520 : 760, h = S.boss ? lev().last.at : [px(), py()]; steer(e, h[0] + Math.cos(e.ang) * R, h[1] + Math.sin(e.ang) * R * 0.7, 1); v = T.roam * (Math.hypot(h[0] - e.x, h[1] - e.y) > 1700 ? 2.6 : 1); }
    } else if (e.mode === "wind") {
      op = clamp(e.t / 26, 0, 1); gl = 0.4 + 0.6 * op; v = -0.8; pull(e, 0.3); if (e.t === 1) { snd("warn", e.x, { volume: 0.7 }); snd("roar", e.x, { volume: 0.7, pitch: 0.9 }); } if (e.t < T.wind * 0.8 / k) { const w = NOX.S.dark && NOX.S.last ? NOX.S.last : { x: px(), y: py() }; steer(e, w.x, w.y, 1.5); } if (e.t >= T.wind / k) { mode(e, "charge"); snd("dash", e.x, { pitch: 0.5 }); addShake(4); }
    } else if (e.mode === "charge") {
      op = 1; gl = 1; v = T.dash * k; e.v = v; const L = lip(e, 40); if (Math.hypot(px() - L[0], py() - L[1]) < 145) bite(e); const q = playerBullets.find(o => o._ball && !o.dead && Math.hypot(cx(o) - L[0], cy(o) - L[1]) < 105); if (q) swallow(e, { kind: "ball", o: q }); else if (e.t >= T.charge) mode(e, "brake");
    } else if (e.mode === "brake") { op = clamp(1 - e.t / 30, 0, 1); v = 0; if (e.t >= (e.rage > 0 ? 34 : T.brake)) { e.cd = S.boss ? (p3 ? 60 : 100) : 150; mode(e, "roam"); e.lx = undefined; } }
    else if (e.mode === "eat") { op = e.t < 26 ? 1 : clamp(1 - (e.t - 26) / 20, 0, 1); gl = 1; v = 0.6; if (e.t >= 90) mode(e, "roam"); }
    else if (e.mode === "gulp") { op = 0.62 + 0.1 * Math.sin(e.t * 0.25); gl = 0.75 + 0.25 * Math.sin(e.t * 0.4); v = 0.9; gulp(e); }
    else if (e.mode === "stun") { op = 0.45 + 0.2 * Math.sin(e.t * 0.3); gl = 0.15 + 0.5 * Math.random(); v = 0; if (e.t >= e.T) { e.cd = 60; mode(e, "roam"); e.lx = undefined; } }
    else if (e.mode === "beam") { gl = 1; op = 1; v = 0; beam(e); }
    e.v += (v - e.v) * (e.mode === "brake" ? 0.045 : 0.07); e.x += Math.cos(e.a) * e.v; e.y += Math.sin(e.a) * e.v; e.open += (op - e.open) * 0.16; e.glow += (gl - e.glow) * 0.12; e.rotation = e.a;
    follow(e); body(e); if (Math.hypot(px() - e.x, py() - e.y) < 700 && frameCount % 24 === 0 && e.v > 2) addShake(0.8);
  }
  function follow(e) { let x = e.x - Math.cos(e.a) * 128, y = e.y - Math.sin(e.a) * 128, a = e.a; e.tail.forEach((q, i) => { const L = i ? T.link * (1 - i * 0.045) : 34; const w = Math.atan2(y - q.y, x - q.x), d = clamp(wrap(w - a), -0.62, 0.62); q.a = a + d + Math.sin(frameCount * 0.05 - i * 0.7) * 0.045; q.x = x - Math.cos(q.a) * L; q.y = y - Math.sin(q.a) * L; x = q.x; y = q.y; a = q.a; }); }
  // it is solid: you bounce off, and nothing you fire gets in
  function body(e) {
    const bx = e.x - Math.cos(e.a) * 62, by = e.y - Math.sin(e.a) * 62, d = Math.hypot(px() - bx, py() - by) || 1, R = 118; if (d < R && !player.dead) { const nx = (px() - bx) / d, ny = (py() - by) / d; player.x += nx * (R - d); player.y += ny * (R - d); player.vx = nx * 7; player.vy = ny * 7; if (!e.bumpT) { e.bumpT = 50; FOE.hurtPlayer(T.bump); addShake(4); snd("clang", px()); } }
    if (e.v > 7 && !e.bumpT && !player.dead && !(player.dodgeIFrames > 0)) for (const q of e.tail) { const x = px() - q.x, y = py() - q.y, m = Math.hypot(x, y) || 1; if (m < 62) { e.bumpT = 50; FOE.hurtPlayer(T.whip); player.vx = x / m * 12; player.vy = y / m * 12; say(px(), player.y - 20, "TAIL", "#ff8a6a", 13, 40); snd("clang", px()); addShake(4); break; } }
    if (e.mode === "gulp" || e.mode === "stun") return; for (const b of playerBullets) { if (b.dead || b._ball || b._hitscan || b.hitscan) continue; const q = Math.hypot(cx(b) - bx, cy(b) - by), f = e.open < 0.4 ? Math.hypot(cx(b) - e.x - Math.cos(e.a) * 70, cy(b) - e.y - Math.sin(e.a) * 70) : 999; if (q < 92 || f < 78) { b.dead = true; FX.burst(cx(b), cy(b), 4, 3, 10, 1.8, "#ffe0b0"); if (frameCount - (e.noT || 0) > 50) { e.noT = frameCount; say(cx(b), cy(b) - 14, "NOTHING GETS IN", "#9fb4c8", 12, 44); if (S.boss) tell("hint"); } } }
  }
  function pull(e, k) { const L = lip(e, 30), dx = L[0] - px(), dy = L[1] - py(), d = Math.hypot(dx, dy) || 1; if (d < 620 && Math.abs(wrap(Math.atan2(-dy, -dx) - e.a)) < 0.9 && !player.dead) { player.vx += dx / d * k; player.vy += dy / d * k; } for (const b of playerBullets) if (b._ball && !b.dead) { const q = Math.hypot(L[0] - cx(b), L[1] - cy(b)) || 1; if (q < 520) { b.x += (L[0] - cx(b)) / q * 3.4; b.y += (L[1] - cy(b)) / q * 3.4; } } }
  function bite(e) { if (e.bit === e.mode + e.tN || player.dodgeIFrames > 0 || player.dead) return; if (FOE.hurtPlayer(T.bite)) { S.bites++; const a = e.a + (Math.random() - 0.5); player.vx = Math.cos(a) * 18; player.vy = Math.sin(a) * 18; player.dodgeIFrames = Math.max(player.dodgeIFrames || 0, 45); say(px(), player.y - 20, "BITTEN", "#ff5a4a", 18, 60); snd("claw", px()); addShake(9); FX.hitStop(3); mode(e, "brake"); } }

  // ── Eating ─────────────────────────────────────────────────
  function swallow(e, b) {
    if (b.kind === "lamp") { b.o.burn = 0; b.o.dead = true; mode(e, "eat"); NOX.flash(b.x, b.y, 700, 30); FX.ring("ring", b.x, b.y, 200, 10, 20, "#ffd98a", 1, 8); snd("roar", e.x, { pitch: 0.6 }); addShake(7); say(b.x, b.y - 60, "GONE", "#8fa0b8", 16, 60); return; }
    if (b.kind === "dev") { b.o.dead = true; mode(e, "eat"); snd("claw", e.x); return; }
    S.fed++; e.ball = b.o; mode(e, "gulp"); Object.assign(b.o, { _stuck: true, _hooked: false, vx: 0, vy: 0, _life: 9999, _snf: 1 }); if (GN.S.hook && GN.S.hook.ref === b.o) GN.S.hook = null; e.shots = GN.S.shots; snd("claw", e.x, { pitch: 0.7 }); addShake(3); say(px(), player.y - 40, "SHOOT ITS THROAT", "#ffe14a", 17, 80); tell("throat");
  }
  // anything you fire roughly at its mouth sets the ball off: this is not a test of aim
  function gulp(e) {
    const b = e.ball, L = lip(e, 4); if (!b || b.dead || !playerBullets.includes(b)) { e.ball = null; blast(e); return; } b.x = L[0] - b.w / 2; b.y = L[1] - b.h / 2; b.vx = b.vy = 0; const d = Math.hypot(L[0] - px(), L[1] - py());
    if (GN.S.shots !== e.shots) { e.shots = GN.S.shots; if (d < 1000 && Math.abs(wrap(GN.K.aimAngle() - Math.atan2(L[1] - py(), L[0] - px()))) < Math.max(0.1, Math.atan2(80, d))) e.fuse = frameCount + clamp(d / 60, 2, 12); } if (playerBullets.some(q => q !== b && !q.dead && !q._ball && Math.hypot(cx(q) - L[0], cy(q) - L[1]) < 74)) e.fuse = Math.min(e.fuse || 1e9, frameCount);
    if (e.fuse && frameCount >= e.fuse) { e.fuse = 0; b.dead = true; e.ball = null; blast(e); return; }
    if (e.t >= T.gulp) { b.dead = true; e.ball = null; e.fuse = 0; say(e.x, e.y - 80, "SWALLOWED", "#8fa0b8", 14, 60); snd("claw", e.x, { pitch: 0.5 }); e.cd = 40; mode(e, "roam"); }
  }
  function blast(e) {
    S.blasts++; e.fuse = 0; const L = lip(e, 10); LOOK.explode(L[0], L[1], 280, 0, 0); NOX.flash(L[0], L[1], 900, 50); FX.ring("ring", L[0], L[1], 20, 520, 26, "#ffb04a", 1, 8); addShake(11); FX.hitStop(5); snd("boom", e.x); snd("roar", e.x, { pitch: 1.4, volume: 0.9 }); GN.K.buzz(80, "choke"); STY.feed("stop", 220); e.T = S.boss ? T.hurtStun : T.stun; mode(e, "stun"); if (!S.boss) { say(px(), player.y - 40, "IT CHOKES", "#ffb04a", 20, 100); tell("choke"); return; }
    S.hp--; if (S.hp <= 0) { finish(e); return; } e.rage = S.hp > 3 ? 1 : S.hp > 1 ? 2 : 3; if (S.hp <= 4) e.bt = Math.min(e.bt, 420); say(px(), player.y - 40, S.hp === 1 ? "ONE MORE" : "IT CHOKES", "#ffb04a", 20, 100); if (S.hp === 4) tell("half"); if (S.hp === 1) { tell("last"); MUS.force("last"); }
  }

  // ── The last fight ─────────────────────────────────────────
  function start(e) { S.boss = 1; S.hp = T.hp; const A = lev().last.at; e.x = A[0] + 900; e.y = A[1] - 500; e.tail.forEach((q, i) => { q.x = e.x + 150 + i * 50; q.y = e.y; }); e.a = Math.atan2(py() - e.y, px() - e.x); mode(e, "roam"); e.cd = 160; e.snuff = 700; e.add = 420; e.bt = 420; snd("roar", e.x, { volume: 1, pitch: 0.55 }); addShake(10); ST.buzz(80, "boss"); MUS.force("boss"); say(px(), player.y - 44, "THE SNUFFER", "#ff4d6e", 20, 110); }
  function boss(e, p2, p3) {
    const free = e.mode === "roam" || e.mode === "hunt" || e.mode === "brake";     if (--e.add <= 0) { e.add = p2 ? 760 : 980; if (enemies.filter(q => !q.dead).length < 3) for (let i = 0; i < 2 + (p2 ? 1 : 0); i++) { const a = e.a + Math.PI + (i - 1) * 0.6, q = ST.spawnAt("Sprite", e.x + Math.cos(a) * 260, e.y + Math.sin(a) * 260); if (q) { q._opt = true; LOOK.warp(q); } } }
    if (p2 && --e.snuff <= 0 && free) { e.snuff = 760; FX.ring("ring", e.x, e.y, 60, 1000, 34, "#5a6a9a", 0.9, 12); snd("roar", e.x, { pitch: 0.45, volume: 0.9 }); addShake(5); if (Math.hypot(px() - e.x, py() - e.y) < 1000) { NOX.S.head = false; S.off = 250; say(px(), player.y - 40, "IT PUT YOUR LIGHT OUT", "#8fb0ff", 16, 90); tell("off"); } }
    if (p2 && --e.bt <= 0 && free && Math.hypot(px() - e.x, py() - e.y) < 950) { e.bt = p3 ? 430 : 620; mode(e, "beam"); e.side = Math.random() < 0.5 ? -1 : 1; snd("warn", e.x); }
  }
  // it is so full of light that it leaks: one slow sweep
  function beam(e) {
    const w = 70, L = 1500; if (e.t < w) { steer(e, px() + Math.cos(e.a + 1.57 * e.side) * -260, py() + Math.sin(e.a + 1.57 * e.side) * -260, 1.6); return; } if (e.t === w) { snd("lance", e.x); addShake(6); } if (e.t > w + 85) { e.cd = 40; mode(e, "brake"); return; } e.a += e.side * 0.0125; const dx = px() - e.x, dy = py() - e.y, u = dx * Math.cos(e.a) + dy * Math.sin(e.a), n = Math.abs(-dx * Math.sin(e.a) + dy * Math.cos(e.a)); if (u > 0 && u < L && n < 34 && !(e.burnT > frameCount)) { if (FOE.hurtPlayer(0.13, "laser")) { e.burnT = frameCount + 30; say(px(), player.y - 18, "BURNED", "#ffd27a", 14, 40); } } if (e.t % 5 === 0) addShake(1.2);
  }
  function finish(e) {                                           // everything it ate
    S.dawn = 1; S.lit = [e.x, e.y]; MUS.force("scene"); S.dead = { x: e.x, y: e.y, a: e.a, tail: e.tail.map(q => Object.assign({}, q)), t: 0 }; NOX.on(0); NOX.S.head = false; S.off = 0; enc().boss = 2; S.e = null; for (let i = 0; i < 3; i++) FX.ring("ring", e.x, e.y, 30, 1400 + i * 500, 50 + i * 16, ["#ffffff", "#ffe9a0", "#ffb04a"][i], 1, 14); EV.S.flash = { c: "#fff3d0", t: 18 }; addShake(20); snd("boom", e.x); snd("rumble", e.x, { volume: 0.9 }); FX.shake("heavyFire", 10); STY.feed("stop", 500); ST.buzz(200, "boss"); save();
  }
  function dead() { const d = S.dead; if (!d || d.t > 260) return; d.t++; if (d.t % 9 === 1 && d.t < 130) { const i = d.t / 9 | 0, q = i ? d.tail[i - 1] : d; if (q && !q.off) { LOOK.explode(q.x, q.y, i ? 120 : 420, 0, 0); q.off = 1; if (i % 2 === 0) snd("boom", q.x, { volume: 0.5 }); addShake(3); } } }

  // ── The first time, and the lamps ──────────────────────────
  function meet() {
    const c = lev(), M = c.meet; if (enc().meet || S.said.meet || EV.on() || Math.hypot(px() - M.at[0], py() - M.at[1]) > M.r || enc()[M.after] !== 2) return; S.said.meet = 1; enc().meet = 1; const l = S.show = { x: M.lamp[0], y: M.lamp[1], burn: 1, dead: false }, e = spawn(M.lamp[0] + 1500, M.lamp[1] - 1050); EV.S.tags.snuffer = e; const L = ((window.GH_LINES || {})[LV.S.key] || {}).meet || [];
    EV.play({ id: "meet", steps: [{ bars: true }, { cam: [l.x - 60, l.y], zoom: 1, t: 60 }].concat(L.slice(0, 1).map(([w, s]) => ({ say: s, who: w, go: true })), [{ wait: 100 }, { sound: "roar" }, { wait: 30 }, { act: "snuff" }, { wait: 210 }], L.slice(1).map(([w, s]) => ({ say: s, who: w })), [{ cam: "player", t: 40 }, { act: "snuffed" }, { bars: false }]) });
  }
  // the scene moves it by hand, because everything else stands still (act1.js hands these over)
  function act(n) { if (!S.on) return false; if (n === "snuff") { S.film = 1; return true; } if (n === "snuffed") { S.film = 0; if (S.show) { S.show.burn = 0; S.show.dead = true; } const e = S.e || spawn(px() + 1500, py() - 900); e.x = px() + 1500; e.y = py() - 1000; e.lx = undefined; mode(e, "roam"); e.cd = 200; follow(e); enc().meet = 2; NOX.S.head = false; NOX.S.lit = 200; say(px(), player.y - 62, "HEADLIGHT OFF", "#b9d4ff", 14, 90); save(); return true; } return false; }
  function film() {                                              // once per step while the bars are on (story.js)
    if (!S.on || !S.film || !S.e || !S.show) return; const e = S.e, l = S.show, t = S.film++, d = Math.hypot(l.x - e.x, l.y - e.y); if (l.burn) { e.a = Math.atan2(l.y - e.y, l.x - e.x); const v = Math.min(20, 3 + d * 0.028); e.x += Math.cos(e.a) * v; e.y += Math.sin(e.a) * v; e.open += (clamp((620 - d) / 330, 0, 1) - e.open) * 0.2; e.glow = 0.3 + 0.6 * e.open; if (d < 60 || t > 200) { l.burn = 0; l.dead = true; NOX.flash(l.x, l.y, 520, 26); FX.ring("ring", l.x, l.y, 220, 10, 20, "#ffd98a", 1, 8); addShake(9); snd("claw", l.x); snd("boom", l.x, { volume: 0.6, pitch: 0.6 }); } } else { e.open += (0 - e.open) * 0.12; e.glow += (0.2 - e.glow) * 0.05; e.x += Math.cos(e.a) * 3.2; e.y += Math.sin(e.a) * 3.2; e.a += 0.013; } follow(e);
  }
  function lamps() {
    if (enc().meet !== 2) return; for (const l of S.lamps) {
      if (l.burn > 0) l.burn++; if (l.burn > 1500) { l.burn = 0; l.dead = true; } if (l.burn || l.dead || enc()[l.id] === 2) continue; const d = Math.hypot(px() - l.x, py() - l.y); if (d > T.near || player.dead) { l.stay = Math.max(0, l.stay - 2); continue; } const need = T.stay[Math.min(2, S.lamps.filter(q => enc()[q.id] === 2).length)]; l.need = need; if (l.stay === need >> 1 && S.e) { S.e.lx = l.x; S.e.ly = l.y; S.e.t = 0; say(l.x, l.y - 104, "IT NOTICED", "#ff8a4a", 14, 60); snd("roar", S.e.x, { volume: 0.4, pitch: 0.6 }); }      // half lit is lit enough
      if (++l.stay % 14 === 0) snd("empty", l.x, { pitch: 0.8 + l.stay / need, volume: 0.6 });
      if (l.stay < need) continue; l.burn = 1; enc()[l.id] = 2; const n = S.lamps.filter(q => enc()[q.id] === 2).length; NOX.flash(l.x, l.y, 900, 40); FX.ring("ring", l.x, l.y, 30, 620, 30, "#ffe9a0", 1, 8); snd("check", l.x); snd("rumble", l.x, { volume: 0.5 }); ST.buzz(40, "lamp"); say(l.x, l.y - 70, "LAMP " + n + " OF " + S.lamps.length, "#ffe9a0", 19, 100); say(px(), player.y - 62, "IT SAW THAT. GO", "#ff8a4a", 17, 90); tell("lamp"); save(); if (S.e && Math.hypot(S.e.x - l.x, S.e.y - l.y) > 1900) { const a = Math.atan2(S.e.y - l.y, S.e.x - l.x); S.e.x = l.x + Math.cos(a) * 1900; S.e.y = l.y + Math.sin(a) * 1900; S.e.tail.forEach((q, i) => { q.x = S.e.x + Math.cos(a) * (150 + i * 50); q.y = S.e.y + Math.sin(a) * (150 + i * 50); }); }
      if (n === S.lamps.length) tell("power");
    }
    if (enc().lamps !== 2 && S.lamps.every(l => enc()[l.id] === 2)) enc().lamps = 2;
    const A = lev().last.at; if (enc().lamps === 2 && !enc().boss && Math.hypot(px() - A[0], py() - A[1]) < lev().last.r) { save(); enc().boss = 1; }
  }
  // where to go next (level.js)
  function target() {
    if (!S.on) return null; const E = enc(), c = lev(); if (!c) return null; if (E[c.meet.after] !== 2) return null; if (E.meet !== 2) return { x: c.meet.lamp[0], y: c.meet.lamp[1], t: "A LIGHT" };
    if (E.lamps !== 2) { let b = null, bd = 1e9; for (const l of S.lamps) if (E[l.id] !== 2) { const d = Math.hypot(l.x - px(), l.y - py()); if (d < bd) { bd = d; b = l; } } return b && { x: b.x, y: b.y, t: "LIGHT THE LAMPS" }; } if (!E.boss) return { x: c.last.at[0], y: c.last.at[1], t: "THE GATE" }; if (E.boss === 1 && S.e) return { x: S.e.x, y: S.e.y, t: S.e.mode === "gulp" ? "SHOOT ITS THROAT" : "FEED IT A BALL" }; return null;
  }

  // ── Pictures ───────────────────────────────────────────────
  function lampDraw(c, l) { const im = pic("Lamp3D"); c.save(); c.translate(l.x, l.y); c.rotate((l.i || 0) * 0.7 + frameCount * 0.0007); if (ok(im)) c.drawImage(im, -130, -130, 260, 260); c.restore(); if (l.burn > 0) { c.globalCompositeOperation = "lighter"; const p = 1 + 0.06 * Math.sin(frameCount * 0.21); LOOK.light(c, l.x, l.y, 170 * p, "#ffd27a", 0.75); LOOK.light(c, l.x, l.y, 60 * p, "#fff6dc", 1); c.globalCompositeOperation = "source-over"; } else if (l.stay > 0 && !l.dead) { c.globalAlpha = 0.9; c.strokeStyle = "#ffe9a0"; c.lineWidth = 5; c.beginPath(); c.arc(l.x, l.y, 86, -1.57, -1.57 + TAU * l.stay / (l.need || 70)); c.stroke(); c.globalAlpha = 1; } }
  function draw(c) {                                             // in the world, under the ships (level.js)
    if (!S.on || !lev()) return; c.save(); if (S.show) lampDraw(c, S.show); for (const l of S.lamps) lampDraw(c, l); const e = S.e || (S.dead && S.dead.t < 130 ? S.dead : null); if (e) { const D = !S.e, u = T.U, tl = pic("SnufferTail3D"), hd = pic("Snuffer3D");
      if (ok(tl)) for (let i = e.tail.length - 1; i >= 0; i--) { const q = e.tail[i]; if (q.off) continue; const k = 0.98 - i * 0.075, f = i === e.tail.length - 1; c.save(); c.translate(q.x, q.y); c.rotate(q.a + Math.PI); if (f) c.drawImage(tl, 400, 50, 400, 300, -1.8 * u * k, -1.35 * u * k, 3.6 * u * k, 2.7 * u * k); else c.drawImage(tl, 0, 0, 400, 400, -2 * u * k, -2 * u * k, 4 * u * k, 4 * u * k); c.restore(); }
      if (ok(hd) && !(D && e.off)) { const s = 7.4 * u, n = Math.round(clamp(e.open || 0, 0, 1) * 4), sh = !D && e.mode === "stun" ? Math.sin(frameCount * 1.7) * 3 : 0; c.save(); c.translate(e.x + sh, e.y); c.rotate(e.a + Math.PI); c.drawImage(hd, n * 900, 0, 900, 900, -s / 2, -s / 2, s, s); c.restore(); }
      if (!D && e.mode === "beam" && e.t < 70) { c.globalAlpha = 0.3 + 0.4 * e.t / 70; c.strokeStyle = "#ffd27a"; c.lineWidth = 2; c.setLineDash([16, 12]); c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + Math.cos(e.a) * 1500, e.y + Math.sin(e.a) * 1500); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; } } c.restore();
  }
  // dark.js asks what else makes light: lit(x, y, r, strength), beam(x, y, angle, length, strength)
  function lights(lit, beam_) {
    if (!S.on || !lev()) return; for (const l of S.lamps.concat(S.show || [])) if (l.burn > 0) lit(l.x, l.y, T.lampR * (0.97 + 0.03 * Math.sin(frameCount * 0.17)), 1); else if (l.stay > 0 && !l.dead) lit(l.x, l.y, 60 + 200 * l.stay / (l.need || 70), 0.8); else if (!l.dead) lit(l.x, l.y, 90, 0.35 + 0.15 * Math.sin(frameCount * 0.05)); const e = S.e; if (!e) return; const L = lip(e, 6); if (e.glow > 0.3) lit(L[0], L[1], 130 + 330 * e.glow * (0.3 + 0.7 * e.open), clamp(e.glow, 0, 0.95)); if (e.mode === "wind" || e.mode === "charge" || e.mode === "gulp") beam_(e.x, e.y, e.a, 640, 0.8 * e.open); if (e.mode === "beam" && e.t >= 70) for (let i = 0; i < 9; i++) lit(e.x + Math.cos(e.a) * (90 + i * 160), e.y + Math.sin(e.a) * (90 + i * 160), 230, 0.95);
  }
  // over the dark, in screen space: the light inside it, its eyes, the beam
  function over(c, cam, a) {
    const e = S.e; if (!S.on || !e || !lev()) return; const z = cam.zt, X = GAME_W / 2 + (e.x - cam.x) * z, Y = GAME_H / 2 + (e.y - cam.y) * z; const g = pic("Snuffer3D_glow"), tl = pic("SnufferTail3D"), u = T.U; c.save(); c.globalCompositeOperation = "lighter"; c.save(); c.translate(GAME_W / 2, GAME_H / 2); c.scale(z, z); c.translate(-cam.x, -cam.y);
    if (ok(tl)) e.tail.forEach((q, i) => { if (i === e.tail.length - 1) return; const k = 0.98 - i * 0.075; c.save(); c.translate(q.x, q.y); c.rotate(q.a + Math.PI); c.globalAlpha = a * clamp(e.glow * (0.8 + 0.4 * Math.sin(frameCount * 0.08 - i)), 0, 1); c.drawImage(tl, 800, 0, 200, 200, -2 * u * k, -2 * u * k, 4 * u * k, 4 * u * k); c.restore(); });
    if (ok(g)) { const s = 7.4 * u, n = Math.round(clamp(e.open, 0, 1) * 4); c.save(); c.translate(e.x, e.y); c.rotate(e.a + Math.PI); c.globalAlpha = a * clamp(e.glow * (0.9 + 0.1 * Math.sin(frameCount * 0.3)), 0, 1); c.drawImage(g, n * 450, 0, 450, 450, -s / 2, -s / 2, s, s); c.restore(); }
    if (e.mode === "beam" && e.t >= 70) { const p = 1 + 0.12 * Math.sin(frameCount * 0.9), x2 = e.x + Math.cos(e.a) * 1500, y2 = e.y + Math.sin(e.a) * 1500; for (const [w, al, col] of [[90, 0.25, "#ff8a2a"], [46, 0.55, "#ffc24a"], [18, 1, "#fff6dc"]]) { c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = w * p; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(x2, y2); c.stroke(); } }
    // four eyes: orange, it has you. pale, it is looking. green for nothing
    const col = e.see === 1 || e.mode === "wind" || e.mode === "charge" ? "#ff4a12" : "#6a8ac8", hot = col === "#ff4a12" ? "#ffe0b0" : "#d0def4"; if (!((frameCount + 40) % 300 < 8) && !(e.mode === "stun" && frameCount % 9 < 5)) for (const s of [1, -1]) for (const [ex, ez, r] of [[-0.02, 0.74, 1], [0.3, 0.98, 0.72]]) { const fx = -(ex + 0.35) * u, fy = -ez * u * s, x = e.x + Math.cos(e.a) * fx - Math.sin(e.a) * fy, y = e.y + Math.sin(e.a) * fx + Math.cos(e.a) * fy; c.globalAlpha = 0.95 * a; LOOK.light(c, x, y, 46 * r, col, 0.95); c.globalAlpha = a; c.fillStyle = hot; c.beginPath(); c.arc(x, y, 5.5 * r, 0, TAU); c.fill(); } c.restore();
    // off the screen: which way it is, and whether it has you
    if ((X < 0 || Y < 0 || X > GAME_W || Y > GAME_H) && e.see) { const q = Math.atan2(Y - GAME_H / 2, X - GAME_W / 2), rx = GAME_W / 2 - 46, ry = GAME_H / 2 - 70, k = Math.min(rx / Math.abs(Math.cos(q) || 1e-6), ry / Math.abs(Math.sin(q) || 1e-6)), x = GAME_W / 2 + Math.cos(q) * k, y = GAME_H / 2 + Math.sin(q) * k, p = 0.6 + 0.4 * Math.sin(frameCount * 0.25); c.globalAlpha = p * a; LOOK.light(c, x, y, 34, "#ff5a1a", 0.9); c.fillStyle = "#ffd9b0"; for (const s of [-1, 1]) { c.beginPath(); c.arc(x - Math.sin(q) * 7 * s, y + Math.cos(q) * 7 * s, 3.2, 0, TAU); c.fill(); } } c.restore();
  }
  // the sun behind everything. You can just see it, and ships in front of it are black
  function sun(c, cam) { const s = lev() && lev().sun; if (!S.on || !s) return; const x = GAME_W / 2 + (s.x - cam.x) * s.par * cam.zt, y = GAME_H / 2 + (s.y - cam.y) * s.par * cam.zt, r = s.r * cam.zt, k = clamp(S.dawn / 70, 0, 1), d = pic("DeadSun"), l = pic("LiveSun"), R = r / 0.44 / 2; if (x + r * 2 < 0 || y + r * 2 < 0 || x - r * 2 > GAME_W || y - r * 2 > GAME_H) return; c.save(); if (k > 0) { c.globalCompositeOperation = "lighter"; LOOK.light(c, x, y, r * (1.9 + 0.05 * Math.sin(frameCount * 0.07)), "#ffb04a", 0.75 * k); c.globalCompositeOperation = "source-over"; } if (ok(d) && k < 1) c.drawImage(d, x - R, y - R, R * 2, R * 2); if (ok(l) && k > 0) { c.globalAlpha = k; c.drawImage(l, x - R, y - R, R * 2, R * 2); } c.restore(); }
  function sunAt(cam) { const s = lev() && lev().sun; return S.on && s ? [cam.x + (s.x - cam.x) * s.par, cam.y + (s.y - cam.y) * s.par, s.r] : null; }
  function drawHUD(c) {
    if (!S.on || !lev()) return; const u = HUD.U(); if (S.dawn || ST.S.touch || LAB.on() || !(NOX.S.want > 0)) return; const r = 21 * u, x = GAME_W / 2 - 212 * u, y = GAME_H - 21 * u - r, on = NOX.S.head; c.save(); c.globalAlpha = 0.72; c.fillStyle = "#060c18"; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); icon(c, x, y, r, on, S.off > 0); HUD.text(c, S.off > 0 ? "PUT OUT" : on ? "LIGHT ON" : NOX.S.dark ? "HIDDEN" : "LIGHT OFF", x, y + r + 13 * u, on ? "#ffe9a0" : "#8fb0dc", 8 * u, "center", 1); HUD.text(c, key(), x - r - 7 * u, y + 4 * u, "#ffffff", 11 * u, "right", 0.9); c.restore();
  }
  // hud.js draws this where every boss has its bar. Five pieces, one for every ball
  function bar(c, x, y) { const u = HUD.U(), w = Math.min(420, GAME_W * 0.42), bx = x - w / 2, by = y + 9 * u, n = T.hp, g = 5 * u, q = (w - g * (n - 1)) / n; c.globalAlpha = 0.5; c.fillStyle = "#050a14"; HUD.slant(c, bx - 10 * u, by - 4 * u, w + 20 * u, 30 * u, 6); c.fill(); c.globalAlpha = 1; HUD.text(c, "THE SNUFFER", x, by + 8 * u, "#ff8a6a", 10 * u, "center"); HUD.text(c, S.e.mode === "gulp" ? "SHOOT ITS THROAT" : "FEED IT A BALL", x + w / 2, by + 8 * u, S.e.mode === "gulp" && frameCount % 16 < 10 ? "#ffe14a" : "#9fe8ff", 8 * u, "right", 0.95); for (let i = 0; i < n; i++) { c.globalAlpha = 1; c.fillStyle = i >= S.hp ? "#1c1014" : S.hp === 1 ? "#ffe14a" : "#ff7a2a"; HUD.slant(c, bx + i * (q + g), by + 12 * u, q, 9 * u, 3); c.fill(); } }
  const key = () => (ST.isTouch() ? "" : Input.info().on && Input.info().aim === "pad" ? Input.label("gamepad", "lamp") : Input.label("keyboard", "lamp")).split(" / ")[0];
  function icon(c, x, y, r, on, out) { c.save(); c.translate(x, y); c.globalAlpha = out ? 0.35 : 1; c.strokeStyle = on ? "#ffe9a0" : "#5a76a0"; c.lineWidth = r * 0.1; c.beginPath(); c.arc(0, 0, r * 0.94, 0, TAU); c.stroke(); c.fillStyle = on ? "#ffe9a0" : "#5a76a0"; c.beginPath(); c.moveTo(-r * 0.52, -r * 0.16); c.lineTo(-r * 0.1, -r * 0.16); c.lineTo(r * 0.12, -r * 0.36); c.lineTo(r * 0.12, r * 0.36); c.lineTo(-r * 0.1, r * 0.16); c.lineTo(-r * 0.52, r * 0.16); c.fill(); if (on) for (const a of [-0.45, 0, 0.45]) { c.beginPath(); c.moveTo(r * 0.24, Math.sin(a) * r * 0.5); c.lineTo(r * 0.62, Math.sin(a) * r * 1.1); c.stroke(); } c.restore(); }
  function toggle() {                                            // the headlight, by key, pad or finger
    if (!(NOX.S.want > 0) || state !== "playing" || player.dead) return; if (LAB.on()) { LAB.flip("head"); return; } if (S.off > 0) { snd("empty", px()); return; } NOX.S.head = !NOX.S.head; SND.play("ui", { ui: true, pitch: NOX.S.head ? 1.2 : 0.8 }); ST.buzz(8, "lamp");
  }
  return { T, S, begin, restore, close, spawn, step, film, act, target, draw, lights, over, sun, sunAt, drawHUD, bar, lab, icon, key, toggle, best, start, blast, on: () => S.on };
})();
