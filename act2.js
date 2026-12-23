// act2.js - what the missions of Act 2 do that no other mission does (V1.34.0). Module A2. The levels say what they use, the words are in levels/act2_lines.js.
//
//   POSTS    a ship with  set: { _post: { a, sw, R } }  looks around in a cone (angle, how far it swings, how far it sees). Stay in it and it calls for help: the encounter's  alarm: [...]
//            Ships with  set: { _nap: true }  sleep until somebody is hurt or the alarm goes. Rocks hide you. Do it quietly and you get style for it
//   FRONTS   fronts: [{ id, name, ship: [type, x, y, name] }]   lines that hold as long as their big ship does. A friend with  stay: [x, y, r]  keeps to his own side
//   HIM      Shadow Badger. He flies like you (rival.js), with a Crossfire of his own, and once he does not take the shot. At the end the grey button lights up
//   TRAIL    trail: { from, to: [x, y] }   a signal that gets weaker the closer you come
const A2 = (function () {
  "use strict";
  const T = { see: 105, forget: 0.5, keep: 700 }, TAU = 6.2832, S = { c: null, al: {}, look: {}, quiet: {}, fr: {}, sig: 1, taken: 0, said: {}, t: 0, last: 0, tog: 0, x: null, hes: 0, hesD: 0 };
  const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, mx = (o) => o.x + o.w / 2, my = (o) => o.y + o.h / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), enc = () => LV.S.enc || {}, cur = () => (LV.on() && LV.cur() && LV.cur().act === 2 ? LV.cur() : null);
  const say = (x, y, s, c, z, t) => FX.label(x, y, s, c, z || 15, t || 70), snd = (n, x, o) => SND.play(n, Object.assign({ x }, o)), E = (id) => cur().encounters.find(e => e.id === id);
  function tell(k) { if (S.said[k]) return; const l = ((window.GH_LINES || {})[LV.S.key] || {})["say_" + k]; if (!l) return; S.said[k] = 1; EV.play(ACT.talk("a2_" + k, {}, l)); }
  function story(k, v) { const s = LV.loadSave(); s.story = s.story || {}; if (v !== undefined) { s.story[k] = v; LV.writeSave(); } return s.story[k]; }
  function begin() { Object.assign(S, { c: null, al: {}, look: {}, quiet: {}, fr: {}, sig: 1, taken: 0, said: {}, t: 0, last: 0, tog: 0, x: null, hes: 0, hesD: 0, e: null }); S.c = cur(); if (!S.c) return; for (const f of S.c.fronts || []) line(f); if (S.c.hull) player.hp = Math.round(player.maxHp * S.c.hull); DUO.S.was = true; if (S.c.trail || S.c.id === "l15") for (const n of [1, 2, 3]) getImage("EldritchComet" + n + ".png"); S.back = 0; }
  const line = (f) => { const [t, x, y, n] = f.ship; if (!allies.some(a => a._name === n)) { const a = WING.spawn(t, x, y, { name: n, rot: f.rot || 0 }); if (a) { a.stay = [x, y, 60]; a.hp = a.maxHp = a.maxHp * (f.hp || 1); } } };
  const low = () => { const c = cur(); return !c ? 0 : c.trail && S.sig > 0.02 ? 22 : c.fronts && !(enc().boss) ? 14 : 0; };      // what people say makes room for the meters
  function restore() { if (!cur()) return; S.al = {}; S.look = {}; S.taken = 0; S.last = S.tog = S.hes = 0; S.x = null; S.e = null; for (const f of cur().fronts || []) S.fr[f.id] = S.fr[f.id] === 2 && enc()[f.last] === 2 ? 2 : 0; if (cur().trail && enc()[cur().trail.done] === 2) S.sig = 0; }
  function close() { S.c = null; }

  // ── Listening posts ────────────────────────────────────────
  const loud = (id) => { for (const e of enemies) if (e._enc === id && (e._nap || e._post)) e._loud = true; };
  // foes.js asks before a ship thinks: true = it does nothing yet
  function calm(e) {
    if (!(e._nap || e._post) || e._loud || !cur()) return false; if (e._hitF > 0 || e.stunTimer > 0 || e.hp < e.maxHp * 0.98) { if (e._nap) { loud(e._enc); return false; } } if (e._post) { e.vx = e.vy = 0; e.rotation = ang(e); return true; }
    if (!e._home) e._home = [e.x, e.y, Math.random() * 6]; const a = frameCount * 0.006 + e._home[2], R = 46; e.x += (e._home[0] + Math.cos(a) * R - e.x) * 0.03; e.y += (e._home[1] + Math.sin(a) * R * 0.6 - e.y) * 0.03; e.rotation = wrap(a + Math.PI / 2); e.vx = e.vy = 0; return true;
  }
  const ang = (e) => e._post.a + Math.sin(frameCount * (e._post.sp || 0.011) + (e._post.f || 0)) * e._post.sw, R = (e) => e._post.R || 620;
  function posts() {
    const seen = {}; for (const e of enemies) { if (e.dead || !e._post || e._loud) continue; const d = Math.hypot(px() - mx(e), py() - my(e)), a = Math.atan2(py() - my(e), px() - mx(e)); e._see = d < R(e) && Math.abs(wrap(a - ang(e))) < 0.36 && !player.dead && LV.block(mx(e), my(e), a, d) >= d - 30; if (e._see) seen[e._enc] = 1; S.look[e._enc] = S.look[e._enc] || 0; }
    for (const id in S.look) {
      if (S.al[id]) continue; const w = S.look[id], v = S.look[id] = clamp(w + (seen[id] ? 1 : -T.forget), 0, T.see); if (w === 0 && v > 0) { snd("warn", px(), { volume: 0.7 }); say(px(), player.y - 34, "IT IS LOOKING AT YOU", "#ffb04a", 14, 50); tell("seen"); } if (v >= T.see) alarm(id);
    }
    for (const en of cur().encounters) if (en.alarm && enc()[en.id] === 2 && !S.al[en.id] && !S.quiet[en.id]) { S.quiet[en.id] = 1; if (S.t > 5) { STY.feed("stop", 260); say(px(), player.y - 50, "NOBODY HEARD", "#9fe8ff", 18, 90); snd("perfect", px(), { volume: 0.6 }); } }
  }
  function alarm(id) {
    S.al[id] = 1; loud(id); snd("roar", px(), { pitch: 1.3 }); snd("warn", px()); addShake(4); say(px(), player.y - 44, "ALARM", "#ff5a4a", 24, 90); ST.buzz(60, "boss"); tell("alarm");
    for (const [t, x, y] of E(id).alarm || []) { const e = ST.spawnAt(t, x, y); if (!e) continue; e.x = clamp(x - e.w / 2, 20, window.quadW - e.w - 20); e.y = clamp(y - e.h / 2, 20, window.quadH - e.h - 20); e._opt = true; e._enc = id; LOOK.warp(e); }
  }

  // ── Two fronts ─────────────────────────────────────────────
  function fronts(c) {
    for (const f of c.fronts) { if (S.fr[f.id]) continue; const a = allies.find(q => q._name === f.ship[3]); if (a && !a.dead) { if (a.hp < a.maxHp * 0.45) tell("low_" + f.id); continue; } if (S.t < 10) continue; S.fr[f.id] = 1; say(px(), player.y - 60, f.name + " HAS FALLEN", "#ff5a4a", 20, 140); snd("boom", px(), { pitch: 0.6 }); addShake(8); tell("fall_" + f.id); story("front_" + f.id, "lost"); }
    if (LV.S.done && !S.kept) { S.kept = 1; for (const f of c.fronts) if (!S.fr[f.id]) story("front_" + f.id, "held"); }
  }
  // friends who keep to their own place
  function stays() {
    for (const a of allies) {
      if (a.down > 0 && a.down < 9999 && --a.down === 0) a.vanguardActive = false; if (!a.stay || a.dead) continue; const [x, y, r] = a.stay, d = Math.hypot(mx(a) - x, my(a) - y), idle = a.state === "ESCORT" || a.state === "RETREAT";
      if (r < 100) { a.x += (x - mx(a)) * 0.04; a.y += (y - my(a)) * 0.04; a.vx *= 0.8; a.vy *= 0.8; } else if (idle ? d > 160 : d > r) { const q = Math.atan2(y - my(a), x - mx(a)); a.vx += (Math.cos(q) * a.maxSpeed - a.vx) * 0.12; a.vy += (Math.sin(q) * a.maxSpeed - a.vy) * 0.12; }
    }
  }

  // ── The signal ─────────────────────────────────────────────
  function trail(c) { const t = c.trail; if (enc()[t.done] === 2 || S.taken) { S.sig += (0 - S.sig) * 0.1; return; } const d = Math.hypot(px() - t.to[0], py() - t.to[1]), D = t.to[0] - t.from, want = clamp(0.06 + 0.94 * d / D, 0, 1); if (want < S.sig) S.sig += (want - S.sig) * 0.03; for (const [k, v] of [["sig1", 0.72], ["sig2", 0.45], ["sig3", 0.2]]) if (S.sig < v) tell(k); }

  // whoever got away at Haven remembers it
  function friends(c) { const f = c.friends; if (S.back || enc()[f.after] !== 2) return; S.back = 1; const n = story("rescued") || []; if (!n.length) { tell("nobody"); return; } n.forEach((q, i) => { const a = WING.spawn("Hauler", f.at[0] - 500 + (i % 2) * 260, f.at[1] - 420 + i * 250, { name: q, rot: 0 }); if (a) { LOOK.warp(a); a.stay = [a.x + a.w / 2, a.y + a.h / 2, 60]; } }); for (let i = 0; i < n.length; i++) WING.spawn(i % 2 ? "Falcon" : "Starlight", f.at[0] + 100, f.at[1] - 200 + i * 130, { name: "WITH LOVE, " + n[i] }); player.hp = player.maxHp; player.shields = player.maxShields; say(px(), player.y - 50, n.length + (n.length > 1 ? " HAULERS CAME BACK" : " HAULER CAME BACK"), "#7dff8a", 20, 140); snd("perfect", px()); tell("friends"); }
  function step() { const c = cur(); if (!c) return; S.t++; if (c.friends) friends(c); posts(); stays(); if (c.fronts) fronts(c); if (c.trail) trail(c); }
  function act(n) {
    if (!cur()) return false; if (n === "taken") { S.taken = 1; S.sig = 0; return true; } if (n === "cross") { S.go = 1; return true; } if (n === "drag") { S.drag = 1; return true; } if (n === "over") { const e = S.e; S.tog = S.go = S.drag = 0; S.last = 2; if (e) { e._god = false; e.x = -4000; e.y = -4000; e.hp = 0; killEnemy(e, "bullet"); } story("badger", "gone"); return true; } if (n === "gone") { S.taken = 0; return true; } if (n === "arrived") { enc()[cur().trail.done] = 2; S.sig = 0; LV.saveCheckpoint(); MUS.force("auto"); return true; } return false;
  }
  function film() { if (!cur()) return; if (S.taken) S.taken++; if (S.tog) togStep(); }

  // ── Him ────────────────────────────────────────────────────
  // the button with the crossed ships: grey for the whole act, except once
  const duo = () => (!cur() ? null : S.last === 1 && !S.tog && !EV.bars() ? "on" : "gone");
  function him(e, r) {                                           // rival.js asks first. true = he does something else now
    S.e = e; if (S.x && r.act !== "cross") S.x = null; if (S.tog) return true; if (S.last) { r.act = null; r.line = r.bline = null; e.vx *= 0.95; e.vy *= 0.95; e.x += e.vx; e.y += e.vy; e.rotation = wrap((e.rotation || 0) + clamp(wrap(Math.atan2(py() - my(e), px() - mx(e)) - (e.rotation || 0)), -0.03, 0.03)); if (Math.random() < 0.2) FX.burst(mx(e), my(e), 2, 2, 22, 2, Math.random() < 0.5 ? "#5aff7a" : "#ffffff"); DUO.S.m = DUO.T.max; if (++S.last2 === 420) tell("riv_nag"); return true; }
    if (e.hp <= e.maxHp * 0.125) { S.last = 1; S.last2 = 0; S.x = null; r.act = null; r.line = r.bline = null; e._god = true; e.shields = 0; enemyBullets.length = 0; RIV.S.ghosts = []; RIV.S.wires = []; RIV.S.blades = []; RIV.S.hook = null; e.vx *= 0.3; e.vy *= 0.3; FX.ring("ring", mx(e), my(e), 20, 700, 40, "#ffffff", 1, 7); addShake(8); FX.hitStop(6); MUS.force("scene"); snd("phase", mx(e)); tell("riv_last"); return true; }
    if (S.hes > 0) { S.hes--; r.act = null; r.line = r.bline = null; e.vx *= 0.9; e.vy *= 0.9; e.x += e.vx + (Math.random() - 0.5) * 3; e.y += e.vy + (Math.random() - 0.5) * 3; if (S.hes === 0) { snd("roar", mx(e), { pitch: 1.2 }); r.cd = 40; } return true; }
    if (r.ph === 3 && !S.hesD && player.hp < player.maxHp * 0.3 && !player.dead) { S.hesD = 1; S.hes = 210; enemyBullets.length = 0; tell("riv_hes"); say(mx(e), e.y - 24, "HE STOPPED", "#ffffff", 16, 120); return true; } return false;
  }
  // his Crossfire: somebody comes with him, and where the two lines meet is you
  function cross(e, r) {
    if (r.t === 1) { const x = clamp(px() + player.vx * 16, 200, window.quadW - 200), y = clamp(py() + player.vy * 16, 200, window.quadH - 200), a = Math.atan2(y - my(e), x - mx(e)); S.x = { x, y, a: [a, a + 1.25 * (Math.random() < 0.5 ? 1 : -1)], t: 0, D: 430, hit: 0 }; snd("warn", x); snd("dash", mx(e), { pitch: 0.7 }); if (Math.random() < 0.5) tell("riv_cross"); }
    const q = S.x; if (!q) return; q.t = r.t; const at = (i, k) => [q.x + Math.cos(q.a[i]) * (k * 2 - 1) * q.D, q.y + Math.sin(q.a[i]) * (k * 2 - 1) * q.D]; r.inv = 2;
    if (r.t < 54) { const [hx, hy] = at(0, 0); e.x += (hx - mx(e)) * 0.14; e.y += (hy - my(e)) * 0.14; e.vx = e.vy = 0; e.rotation = q.a[0]; if (r.t === 53) { snd("dash", q.x); snd("dash", q.x, { pitch: 1.3 }); } return; }
    const k = Math.min(1, (r.t - 53) / 16); for (const i of [0, 1]) { const [x, y] = at(i, k); if (!i) { e.x = x - e.w / 2; e.y = y - e.h / 2; e.vx = Math.cos(q.a[0]) * 2; e.vy = Math.sin(q.a[0]) * 2; } if (k < 1 && !q.hit && Math.hypot(px() - x, py() - y) < 46 && !(player.dodgeIFrames > 0)) { if (GN.S.parryT > 0) { q.hit = 1; r.act = null; S.x = null; e.stunTimer = 90; GN.S.parryHit++; say(px(), player.y - 20, "YOU KNOW THIS ONE", "#ffe14a", 18, 80); snd("parry", px()); FX.hitStop(5); FX.ring("ring", px(), py(), 10, 200, 18, "#ffe14a", 1, 5); STY.feed("parry", 160); return; } if (FOE.hurtPlayer(0.15, "ballistic", 20)) { q.hit = 1; const a = q.a[i]; player.vx = Math.cos(a) * 15; player.vy = Math.sin(a) * 15; addShake(7); FX.hitStop(3); say(px(), player.y - 20, "CROSSFIRE", "#ff5a7a", 17, 60); snd("claw", px()); } } } if (k >= 1 && r.t > 74) S.x = null;
  }
  // you press it
  function together() {
    if (S.last !== 1 || S.tog) return; const e = S.e; S.tog = 1; const X = (px() + mx(e)) / 2, Y = (py() + my(e)) / 2, a = Math.atan2(my(e) - py(), mx(e) - px()); Object.assign(S, { cx: clamp(X, 500, window.quadW - 500), cy: clamp(Y, 320, window.quadH - 320), ta: Math.cos(a) >= 0 ? 0.28 : Math.PI - 0.28, p0: [px(), py()], e0: [mx(e), my(e)] }); const L = GH_LINES.l15, f = (l) => l.map(([w, s]) => ({ say: s, who: w }));
    EV.play({ id: "together", steps: [{ bars: true }, { cam: [S.cx, S.cy], zoom: 1.25, t: 40 }].concat(f(L.tog1), [{ act: "cross" }, { wait: 74 }], f(L.tog2), [{ act: "drag" }, { sound: "roar" }, { wait: 130 }], f(L.tog3), [{ act: "over" }, { cam: "player", t: 40 }, { bars: false }]) });
  }
  function togStep() {
    const e = S.e, D = 300; if (!e) return; const u = (o, x, y) => { o.x = x - o.w / 2; o.y = y - o.h / 2; }, A = [S.ta, Math.PI - S.ta], pt = (i, k) => [S.cx - Math.cos(A[i]) * D * (1 - 2 * k), S.cy - Math.sin(A[i]) * D * (1 - 2 * k)]; S.tog++;
    if (!S.go) { const k = Math.min(1, S.tog / 60), q = k * k * (3 - 2 * k), a = pt(0, 0), b = pt(1, 0); u(player, S.p0[0] + (a[0] - S.p0[0]) * q, S.p0[1] + (a[1] - S.p0[1]) * q); u(e, S.e0[0] + (b[0] - S.e0[0]) * q, S.e0[1] + (b[1] - S.e0[1]) * q); player.rotation = A[0]; e.rotation = A[1]; return; }
    const t = ++S.go; if (t <= 24) { const k = t / 24; u(player, ...pt(0, k)); u(e, ...pt(1, k)); if (t === 12) { EV.S.flash = { c: "#ffffff", t: 18 }; addShake(10); snd("boom", S.cx); snd("parry", S.cx); FX.ring("ring", S.cx, S.cy, 10, 620, 40, "#ffffff", 1, 9); LOOK.explode(S.cx, S.cy, 90, 0, 0); } if (t === 1) { snd("dash", S.cx); snd("dash", S.cx, { pitch: 0.85 }); } return; }
    if (S.drag) { const d = ++S.drag; e.x += Math.min(26, d * d * 0.0035) * (Math.cos(A[1]) > 0 ? 1 : -1); e.y -= d * 0.02; e.rotation += 0.004; } else { e.x += Math.cos(A[1]) * 0.7; e.y += Math.sin(A[1]) * 0.7; e.rotation += 0.006; if (t % 5 === 0) FX.burst(mx(e), my(e), 3, 2, 30, 2.4, t % 2 ? "#ff9a3c" : "#5aff7a"); }
  }
  // his ship: the drawing's flesh on the 3D hull, in the colours of the drawing
  let hv = null; function paint(c, o, th) {
    const want = getImage("EldritchComet" + (o.r ? o.r.ph : 1) + ".png"), im = want.complete && want.naturalWidth ? want : getImage("EldritchComet1.png"), g = c.globalAlpha; if (!im.complete || !im.naturalWidth) return false; c.globalCompositeOperation = "lighter"; LOOK.light(c, 0, 0, o.w * 1.1, "#5aff7a", 0.10 + 0.05 * Math.sin(frameCount * 0.1)); c.globalCompositeOperation = "source-over"; c.globalAlpha = g; const w = o.w, h = o.w * 0.75, a = o.r && o.r.inv > 0 ? 0.6 : 1; c.globalAlpha = g * a; c.imageSmoothingQuality = "high"; c.drawImage(im, -w / 2, -h / 2, w, h);
    if (MDL.has("Badger")) { if (!hv) hv = document.createElement("canvas"); const N = Math.ceil(w * 2 * ST.S.cam.zt * (typeof renderScale === "number" ? renderScale : 1)); if (hv.width < N) hv.width = hv.height = N; const q = hv.getContext("2d"), s = N / (w * 2); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, hv.width, hv.height); q.setTransform(s, 0, 0, s, N / 2, N / 2); const p = o._pz || (o._pz = {}); for (const n of ["x", "y", "w", "h", "vx", "vy", "maxSpeed", "_bank"]) p[n] = o[n]; MDL.draw(q, p, th, false, "Badger"); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "saturation"; q.fillStyle = "#808080"; q.fillRect(0, 0, N, N); q.setTransform(s, 0, 0, s, N / 2, N / 2); q.globalCompositeOperation = "destination-in"; q.drawImage(im, -w / 2, -h / 2, w, h); c.globalCompositeOperation = "overlay"; c.globalAlpha = g * a * 0.75; c.drawImage(hv, 0, 0, N, N, -w, -w, w * 2, w * 2); c.globalCompositeOperation = "source-over"; }
    c.globalAlpha = g * a; const k = frameCount * 0.09; c.strokeStyle = "#5aa88a"; c.lineCap = "round"; for (let i = 0; i < 4; i++) { const x = -w * (0.34 - i * 0.055), L = h * (0.26 + 0.05 * (i % 2)); c.lineWidth = w * 0.024; c.beginPath(); c.moveTo(x, h * 0.3); c.quadraticCurveTo(x + Math.sin(k + i) * w * 0.05, h * 0.3 + L * 0.6, x + w * 0.05 + Math.sin(k - 0.8 + i) * w * 0.09, h * 0.3 + L); c.stroke(); }
    c.globalCompositeOperation = "lighter"; LOOK.light(c, -w * 0.42, h * 0.14, w * 0.11, "#ff4a2a", 0.55 + 0.3 * Math.sin(frameCount * 0.17)); c.globalCompositeOperation = "source-over"; if (o._hitF > 0) { c.globalAlpha = g * Math.min(0.6, 0.12 * o._hitF); c.globalCompositeOperation = "lighter"; c.drawImage(im, -w / 2, -h / 2, w, h); c.globalCompositeOperation = "source-over"; } c.globalAlpha = g; return true;
  }
  function crossDraw(c) {
    const q = S.x; if (!q) return; const w = q.t < 54, k = Math.min(1, q.t / 54); for (const i of [0, 1]) { const dx = Math.cos(q.a[i]) * q.D, dy = Math.sin(q.a[i]) * q.D; c.save(); c.globalAlpha = w ? 0.25 + 0.55 * k : 0.9; c.strokeStyle = i ? "#ff5a7a" : "#ffffff"; c.lineWidth = w ? 2 + 2 * k : 10; if (w) { c.setLineDash([16, 12]); c.lineDashOffset = -frameCount * 1.4; } c.beginPath(); c.moveTo(q.x - dx, q.y - dy); const K = w ? 1 : Math.min(1, (q.t - 53) / 16); c.lineTo(q.x - dx + dx * 2 * K, q.y - dy + dy * 2 * K); c.stroke(); c.restore(); if (i) { const im = getImage("EldritchComet1.png"), K2 = w ? 0 : K, W = 58; if (im.complete) { c.save(); c.globalAlpha = w ? 0.3 + 0.7 * k : 1; c.translate(q.x - dx + dx * 2 * K2, q.y - dy + dy * 2 * K2); c.rotate(q.a[1] + Math.PI); c.drawImage(im, -W / 2, -W * 0.375, W, W * 0.75); c.restore(); } } }
    if (w) { c.save(); c.globalAlpha = 0.5 + 0.4 * Math.sin(frameCount * 0.5); c.strokeStyle = "#ff5a7a"; c.lineWidth = 3; c.beginPath(); c.arc(q.x, q.y, 60 - 26 * k, 0, TAU); c.stroke(); c.restore(); }
  }
  function target() { const c = cur(); if (!c || !c.fronts || LV.S.enc.boss) return null; let b = null, d = 1e9; for (const e of enemies) if (e._lv && !e.dead) { const q = Math.hypot(mx(e) - px(), my(e) - py()); if (q < d) { d = q; b = e; } } return b ? { x: mx(b), y: my(b), t: "HOLD BOTH LINES" } : null; }

  // ── Pictures ───────────────────────────────────────────────
  function under(c) {                                            // the cones, under the ships
    if (!cur()) return; for (const e of enemies) if (e._post && !e.dead && !e._loud) { const a = ang(e), r = R(e), k = (S.look[e._enc] || 0) / T.see, col = e._see ? "255,74,42" : "255,176,74"; c.save(); c.translate(mx(e), my(e)); c.rotate(a); const g = c.createRadialGradient(0, 0, 20, 0, 0, r); g.addColorStop(0, "rgba(" + col + "," + (0.34 + 0.2 * k) + ")"); g.addColorStop(0.75, "rgba(" + col + "," + (0.13 + 0.12 * k) + ")"); g.addColorStop(1, "rgba(" + col + ",0)"); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, -0.36, 0.36); c.fill(); c.strokeStyle = "rgba(" + col + ",0.5)"; c.lineWidth = 1.5; c.setLineDash([10, 14]); c.lineDashOffset = -frameCount; c.beginPath(); c.arc(0, 0, r * ((frameCount * 0.012) % 1), -0.36, 0.36); c.stroke(); c.setLineDash([]); c.restore(); }
    if (S.taken) taken(c); crossDraw(c);
  }
  function taken(c) {                                            // they take him. He is still fighting it
    const t = cur().trail.to, q = S.taken, im = getImage(q > 120 ? "EldritchComet2.png" : q > 60 ? "EldritchComet1.png" : "Badger.png"), go = Math.max(0, q - 190), x = t[0] + 160 + go * go * 0.06, y = t[1] - 60 - go * 0.6, w = 120; c.save(); c.translate(x + (q < 190 ? Math.sin(q * 1.3) * 3 : 0), y); c.globalCompositeOperation = "lighter"; LOOK.light(c, 0, 0, 170, "#7a2aff", 0.32); LOOK.light(c, 0, 0, 80, "#2aff9a", 0.12); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
    c.strokeStyle = "#0a0410"; c.lineCap = "round"; for (let i = 0; i < 11; i++) { const a = i * 0.571 + 0.3, L = 70 + 60 * Math.min(1, q / 60) + 14 * Math.sin(q * 0.09 + i * 2); c.lineWidth = 9 - i % 3 * 2; c.beginPath(); c.moveTo(Math.cos(a) * 20, Math.sin(a) * 16); c.quadraticCurveTo(Math.cos(a + 0.5) * L * 0.7, Math.sin(a + 0.5) * L * 0.6, Math.cos(a + 0.2 * Math.sin(q * 0.05 + i)) * L, Math.sin(a + 0.2 * Math.sin(q * 0.05 + i)) * L * 0.8); c.stroke(); }
    c.rotate(0.2 * Math.sin(q * 0.11) * (q < 150 ? 1 : 0.1) + Math.PI); if (im.complete && im.naturalWidth) c.drawImage(im, -w / 2, -w * 0.375, w, w * 0.75); c.restore();
  }
  // one of the parts of his ship (job.js, a scan with  look: "part")
  const CUTS = [[0.05, 0.3, 0.32, 0.4], [0.35, 0.05, 0.3, 0.34], [0.38, 0.6, 0.32, 0.34], [0.66, 0.3, 0.3, 0.4]];
  function part(c, i) { const im = getImage("Badger.png"), q = CUTS[i % 4]; if (!im.complete || !im.naturalWidth) return; const W = im.naturalWidth, H = im.naturalHeight, w = q[2] * 130, h = q[3] * 98; c.save(); c.rotate(frameCount * 0.004 * (i % 2 ? 1 : -1) + i); c.beginPath(); c.moveTo(-w / 2, -h * 0.3); c.lineTo(-w * 0.1, -h / 2); c.lineTo(w * 0.42, -h * 0.4); c.lineTo(w / 2, h * 0.1); c.lineTo(w * 0.2, h / 2); c.lineTo(-w * 0.4, h * 0.36); c.closePath(); c.save(); c.clip(); c.drawImage(im, q[0] * W, q[1] * H, q[2] * W, q[3] * H, -w / 2, -h / 2, w, h); c.restore(); c.strokeStyle = "rgba(255,240,214,0.5)"; c.lineWidth = 1; c.stroke(); c.restore(); }
  function drawHUD(c) {
    const L = cur(); if (!L || EV.bars()) return; const u = HUD.U(); if (duo() === "on" && frameCount % 40 < 30) { const k = DUO.key(); DUO.icon(c, GAME_W / 2, GAME_H * 0.68, 26 * u, "#7fd0ff", "#ffffff"); HUD.text(c, k ? "PRESS " + k : "TAP THE CROSSED SHIPS", GAME_W / 2, GAME_H * 0.68 + 46 * u, "#ffffff", 15 * u, "center"); }
    for (const id in S.look) if (!S.al[id] && S.look[id] > 1 && enc()[id] === 1) { const k = S.look[id] / T.see, w = 150 * u, x = GAME_W / 2 - w / 2, y = GAME_H * 0.27; HUD.text(c, "SEEN", GAME_W / 2, y - 6 * u, "#ff8a5a", 11 * u, "center"); c.globalAlpha = 0.7; c.fillStyle = "#0a101c"; HUD.slant(c, x, y, w, 7 * u, 3); c.fill(); c.globalAlpha = 1; c.fillStyle = k > 0.7 ? "#ff3a2a" : "#ffb04a"; HUD.slant(c, x, y, w * k, 7 * u, 3); c.fill(); }
    if (L.fronts && !LV.S.enc.boss) L.fronts.forEach((f, i) => { const a = allies.find(q => q._name === f.ship[3]), k = a && !a.dead ? a.hp / a.maxHp : 0, w = Math.min(150 * u, GAME_W * 0.17), x = GAME_W / 2 + (i ? 10 * u : -w - 10 * u), y = 46 * u; c.globalAlpha = 0.75; c.fillStyle = "#0a101c"; HUD.slant(c, x, y, w, 7 * u, 3); c.fill(); c.globalAlpha = 1; if (k > 0) { c.fillStyle = k > 0.5 ? "#7fd0ff" : k > 0.25 ? "#ffb04a" : "#ff4a3a"; HUD.slant(c, x, y, w * k, 7 * u, 3); c.fill(); } HUD.text(c, k > 0 ? f.name : f.name + " FELL", x + w / 2, y + 17 * u, k > 0 ? "#cfe0f4" : "#ff6a5a", 8.5 * u, "center"); });
    if (L.trail && !(enc()[L.trail.done] === 2)) { const n = 14, w = 5.5 * u, x0 = GAME_W / 2 - n * w * 0.72, y = 56 * u; HUD.text(c, "COMET TWO, BADGER", GAME_W / 2, y - 14 * u, S.sig > 0.25 ? "#ffffff" : "#ff9a8a", 9 * u, "center", 0.9); for (let i = 0; i < n; i++) { const on = i / n < S.sig - 0.04 + 0.05 * Math.sin(frameCount * 0.3 + i), h = (3 + 12 * Math.abs(Math.sin(frameCount * 0.13 + i * 1.7)) * (on ? 1 : 0.1)) * u; c.globalAlpha = on ? 0.95 : 0.3; c.fillStyle = S.sig > 0.5 ? "#ffffff" : S.sig > 0.25 ? "#ffd24a" : "#ff6a4a"; c.fillRect(x0 + i * w * 1.44, y - h / 2, w * 0.6, h); } c.globalAlpha = 1; }
  }
  return { him, cross, paint, duo, together, low, T, S, begin, restore, close, step, calm, alarm, act, film, target, under, part, drawHUD, story, tell, cur };
})();
