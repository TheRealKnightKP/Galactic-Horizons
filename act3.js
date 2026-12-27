// act3.js - what the missions of Act 3 do that no other mission does (V1.44.0). Module A3. The levels say what they use, the words are in levels/act3_lines.js.
//
//   AIR      map: { air: { rain, ash, spore, ember, dust, bolt, tint } }   what is in the air. Numbers: how much of it
//   DAWN     dawn: { from, v, stop: { boss id: x } }   a line of daylight that comes after you. It burns everything it touches. Behind a tower there is shade
//   HIM      hunter: true   he is in the clouds. He comes through once, or three times, and then he stays for a while
//   TAKEN    set: { _takeAt: 0.6 }  a big Harvester that you will not get to finish
//   ROOT     the boss of l24: arms that come up out of the ground (ten.js), and one eye
// The Eldritch themselves are in eld.js, the last one of these five missions is in sun.js.
const A3 = (function () {
  "use strict";
  const T = { burn: 0.035, shade: 560, streak: 13, open: 660, pull: 46, need: [3, 4, 5], take: 230, him: 0.5 }, TAU = 6.2832;
  const S = { c: null, t: 0, d: null, st: null, low: null, him: 0, root: null, tk: null, fl: 0, fn: 300, passes: 0, hits: 0, par: 0, shaded: 0 };
  const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, mx = (o) => o.x + o.w / 2, my = (o) => o.y + o.h / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), enc = () => LV.S.enc || {}, cur = () => (LV.on() && LV.cur() && LV.cur().act === 3 ? LV.cur() : null);
  const say = (x, y, s, c, z, t) => FX.label(x, y, s, c, z || 15, t || 70), snd = (n, x, o) => SND.play(n, Object.assign({ x }, o)), tell = (k) => A2.tell(k), sun = () => typeof SUN !== "undefined" && SUN;
  FOE.EXTRA.Root = { hp: 15000, shields: 0, armor: 100, speed: 0.1, score: 9000, fireRate: 60, weaponType: "laser_repeater", weaponSize: 5, armorType: "capital", size: 10, image: "Root.png", color: "#9aff4a" }; Object.assign(ST.T.size, { Root: 470 });

  function begin() { ELD.begin(); TEN.clear(); Object.assign(S, { rph: 0, c: null, t: 0, d: null, st: null, low: null, him: 0, root: null, tk: null, fl: 0, fn: 300, passes: 0, hits: 0, par: 0, shaded: 0 }); const c = cur(); S.c = c; if (!c) return; DUO.S.was = true; if (c.dawn) S.d = { x: c.dawn.from, v: 0 }; if (c.hunter) getImage("Shadow3D.webp"); for (const n of c.uses || []) { const d = FOE.EXTRA[n] || ENEMIES[n]; if (d) getImage(d.image); } if (sun() && c.sun) SUN.begin(c); }
  function restore() { ELD.sweep(); TEN.clear(); const c = cur(); if (!c) return; S.st = S.low = S.tk = S.root = null; S.him = 0; if (S.d) { S.d.x = Math.min(S.d.x, px() - 1300); S.d.v = 0; } if (sun() && c.sun) SUN.restore(c); }
  function close() { TEN.clear(); ELD.sweep(); if (sun() && S.c && S.c.sun) SUN.close(); S.c = null; S.d = null; S.root = null; }

  // ── Daylight ───────────────────────────────────────────────
  const shade = (x, y) => { for (const k of LV.rocks()) if (k.tall && x > k.x && x < k.x + T.shade && Math.abs(y - k.y) < k.r * 0.95) return k; return null; };
  function daylight(c) {
    const D = S.d, q = c.dawn; let stop = 1e9; for (const id in q.stop || {}) if (enc()[id] !== 2) stop = Math.min(stop, q.stop[id] + (S.root ? (S.root.ph - 1) * 190 : 0)); const fight = LV.target && Object.values(enc()).includes(1), v = (S.over ? 9 : q.v * (fight ? 0.55 : 1)); D.v += (v - D.v) * 0.02; D.x = Math.min(stop, Math.max(D.x + D.v, S.over ? D.x : px() - 1750)); S.gap = px() - D.x;
    if (S.gap < 420 && S.gap > 0) tell("dawn"); if (S.gap < 0 && !player.dead) { if (shade(px(), py())) { S.shaded++; if (S.shaded === 30) { say(px(), player.y - 24, "SHADE", "#9fe8ff", 14, 60); } } else if (!(player.dodgeIFrames > 0) && S.t % 13 === 0) { FOE.hurtPlayer(T.burn * (S.gap < -500 ? 2.2 : 1), "laser", 30); FX.burst(px(), py(), 6, 3, 20, 2.4, "#ffd27a"); if (S.t % 39 === 0) { say(px(), player.y - 22, "DAYLIGHT", "#ffd27a", 14, 40); addShake(2); } player.vx += 0.6; } }
    if (S.t % 14 === 0) for (const e of enemies) if (!e.dead && mx(e) < D.x - 10 && e.w < 420 && e.type !== "Knot" && !shade(mx(e), my(e))) { ELD.hurt(e, 0.11); FX.burst(mx(e), my(e), 5, 3, 22, 2.4, "#ffb04a"); if (e.dead && !S.sunk) { S.sunk = 1; say(mx(e), e.y - 14, "THE SUN GOT IT", "#ffd27a", 15, 70); STY.feed("overload", 60); } }
    for (const t of TEN.S.L) if (t.e && /slam|sweep|down/.test(t.st)) { let n = 0; for (const p of t.P) if (p[0] < D.x) n++; if (n > TEN.T.n * 0.4) { t.e.hp -= t.max * 0.013; t.hurt = 1; if (S.t % 5 === 0) { const p = t.P[Math.random() * n | 0]; FX.burst(p[0], p[1], 3, 3, 26, 3, "#ffb04a"); } if (t.e.hp <= 0) TEN.nail(t, "THE SUN GOT IT"); } }
  }

  // ── Him ────────────────────────────────────────────────────
  // through the clouds, once, in a straight line. Whoever is in it is in it
  function strafe(n) { if (enemies.some(e => e.type === "Echo" && !e.dead) || player.dead) return; const a = rnd(-0.5, 0.5) + (Math.random() < 0.5 ? 0 : Math.PI), x = px() + player.vx * 22, y = py() + player.vy * 22; S.st = { t: 0, x, y, a, n: n || 1, hit: 0, D: 1150 }; snd("warn", x); if (!S.passes) snd("roar", x, { pitch: 1.3, volume: 0.5 }); }
  function pass() {
    const q = S.st; if (!q) return; q.t++; const A = 40, F = 20; if (q.t < A * 0.6) { q.x += clamp(px() + player.vx * 14 - q.x, -5, 5); q.y += clamp(py() + player.vy * 14 - q.y, -5, 5); } if (q.t === A) { snd("flyby", q.x); snd("snap", q.x, { pitch: 0.7 }); addShake(4); S.fl = 14; }
    if (q.t >= A && q.t < A + F) { const k = (q.t - A) / F, c = Math.cos(q.a), s = Math.sin(q.a), p = (k * 2 - 1) * q.D; q.px = q.x + c * p; q.py = q.y + s * p; const near = (o) => { const dx = mx(o) - q.x, dy = my(o) - q.y, u = dx * c + dy * s; return Math.abs(u - p) < q.D * 2 / F * 0.8 && Math.abs(-dx * s + dy * c) < 26 + o.w * 0.35; };
      if (!q.hit && !player.dead && near({ x: player.x, y: player.y, w: ST.hurtW(), h: ST.hurtW() })) { if (GN.S.parryT > 0) { q.hit = 1; S.par++; GN.S.parryHit++; say(px(), player.y - 22, "I KNOW THIS ONE", "#ffe14a", 18, 90); snd("parry", px()); FX.hitStop(6); FX.ring("ring", px(), py(), 10, 240, 20, "#ffe14a", 1, 6); STY.feed("parry", 170); tell("knew"); } else if (!(player.dodgeIFrames > 0)) { q.hit = 1; S.hits++; if (FOE.hurtPlayer(0.16, "ballistic", 20)) { player.vx += c * 16; player.vy += s * 16; addShake(7); } } }
      for (const o of enemies) if (!o.dead && o.w < 210 && !(o._cut === q) && near(o)) { o._cut = q; o._freed = 1; NOX.flash(mx(o), my(o), 300, 16); ELD.hurt(o, o.w > 150 ? 0.7 : 3); if (!S.cutS) { S.cutS = 1; tell("cut"); } } }
    if (q.t > A + F + 26) { S.passes++; if (--q.n > 0) { const n = q.n; strafe(n); } else S.st = null; }
  }
  // rival.js asks first. true = he does something else now
  function him(e, r) {
    if (S.him) { S.him++; r.act = null; r.line = r.bline = null; e._god = true; enemyBullets.length = 0; if (S.him < 200) { e.vx *= 0.93; e.vy *= 0.93; e.x += e.vx + rnd(-2, 2); e.y += e.vy + rnd(-2, 2); if (S.him % 5 === 0) FX.burst(mx(e), my(e), 3, 3, 26, 2, Math.random() < 0.4 ? "#ffffff" : "#5aff7a"); return true; } if (S.him === 200) { snd("dash", mx(e), { pitch: 0.7 }); snd("roar", mx(e), { pitch: 1.2 }); addShake(5); tell("riv_go"); S.ga = Math.atan2(my(e) - py(), mx(e) - px()) * 0.4 - 0.5; } const v = Math.min(26, (S.him - 200) * 1.2); e.rotation = S.ga; e.x += Math.cos(S.ga) * v; e.y += Math.sin(S.ga) * v; FX.burst(mx(e) - Math.cos(S.ga) * 30, my(e) - Math.sin(S.ga) * 30, 2, 1.4, 30, 2.4, "#ffffff"); if (S.him > 290) { S.him = 0; e._god = false; e.dead = true; enemies = enemies.filter(q => q !== e); LV.S.kills++; RIV.S.ghosts = []; RIV.S.wires = []; RIV.S.blades = []; RIV.S.hook = null; S.left = 1; MUS.force("auto"); } return true; }
    if (e.hp <= e.maxHp * T.him) { S.him = 1; e.shields = 0; FX.ring("ring", mx(e), my(e), 20, 700, 40, "#ffffff", 1, 7); addShake(8); FX.hitStop(6); S.fl = 20; snd("phase", mx(e)); RIV.S.ghosts = []; RIV.S.wires = []; RIV.S.blades = []; RIV.S.hook = null; tell("riv_crack"); return true; } return false;
  }

  // ── Somebody else's kill ───────────────────────────────────
  function takes() {
    if (!S.tk) { for (const e of enemies) if (e._takeAt && !e.dead && e.hp < e.maxHp * e._takeAt) { S.tk = { e, t: 0, a: [0, 1, 2, 3, 4, 5, 6].map(i => ({ a: i * 0.9 + rnd(-0.2, 0.2), s: Math.random() * 40 })) }; e._takeAt = 0; e._god = true; e.hp = Math.max(e.hp, e.maxHp * 0.3); enemyBullets.length = 0; addShake(7); snd("roar", mx(e), { pitch: 0.7 }); tell("take"); say(mx(e), my(e) - e.h * 0.4, "SOMETHING HAS IT", "#9aff4a", 20, 100); EYE.S.held = null; for (const q of enemies) if (q !== e && !q.dead && !ELD.is(q)) q._taken = 1; break; } return; }
    const q = S.tk, e = q.e; q.t++; e._god = true; e.stunTimer = 6; if (e._fb) { e._fb.a = null; e._fb.line = null; } e.vx = rnd(-1, 1) * 2; e.vy = rnd(-1, 1) * 2; e.x += e.vx; e.y += e.vy; if (q.t % 7 === 0) { FX.burst(mx(e) + rnd(-1, 1) * e.w * 0.4, my(e) + rnd(-1, 1) * e.h * 0.35, 5, 3, 30, 3, "#9aff4a"); addShake(1.4); } if (q.t % 50 === 0) snd("rip", mx(e), { pitch: 0.8 });
    if (q.t >= T.take) { ELD.INTO.Prometheus = "Carrier"; const n = e._name; e._god = false; const o = ELD.turn(e, null); S.tk = null; if (o) { o._name = n; o._boss = true; o.phases = [0.33, 0.66]; o.hp = o.maxHp = Math.round(o.maxHp * (cur().takeHp || 1)); EV.S.flash = { c: "#d8ffb0", t: 12 }; addShake(12); snd("phase", mx(o)); FX.ring("ring", mx(o), my(o), 40, 900, 44, "#9aff4a", 1, 10); LV.saveCheckpoint(); } }
  }

  // ── The Root ───────────────────────────────────────────────
  function rootThink(e) {
    let r = S.root; if (!r || r.e !== e) { r = S.root = { e, x: mx(e), y: my(e), t: 0, ph: S.rph || 1, open: 0, cd: 90, pull: 0, k: 0, ring: 260 }; e.hp = e.maxHp * (1 - (r.ph - 1) / 3); TEN.clear(); e._noFlame = true; e.rotation = 0; arms(r); tell("root"); snd("roar", r.x, { pitch: 0.6 }); addShake(9); }
    r.t++; e.stunTimer = 0; e.vx = e.vy = 0; e.x = r.x - e.w / 2 + (r.pull ? rnd(-1, 1) * r.pull * 0.12 : 0); e.y = r.y - e.h / 2; e.rotation = Math.sin(r.t * 0.013) * 0.05; const on = r.open > 0; e._god = !on; e.img = getImage(on ? "RootOpen.png" : "Root.png"); r.k += ((on ? 1 : 0) - r.k) * 0.1; if (player.dead || ST.S.deadT > 0) return; const need = T.need[r.ph - 1], fl = e.maxHp * (1 - r.ph / 3), d = Math.hypot(px() - r.x, py() - r.y);
    if (d < e.w * 0.36 && !(player.dodgeIFrames > 0) && !(r.tc > r.t)) { r.tc = r.t + 40; FOE.hurtPlayer(0.08, "ballistic", 20); const a = Math.atan2(py() - r.y, px() - r.x); player.vx = Math.cos(a) * 15; player.vy = Math.sin(a) * 15; }
    if (!on) {
      if (TEN.pinned() >= need) { r.open = T.open; r.pull = 0; r.ring = 120; e.hp = Math.max(e.hp, fl + 1); snd("rip", r.x, { pitch: 0.7 }); snd("phase", r.x); addShake(8); FX.hitStop(4); say(r.x, r.y - e.h * 0.45, "IT OPENED ITS EYE", "#ffe14a", 20, 110); tell("eye"); for (const t of TEN.S.L) if (t.st !== "pin") TEN.away(t); LV.saveCheckpoint && 0; return; }
      if (--r.cd <= 0) { const D = TEN.deep(), n = Math.min(D.length, r.ph > 1 && Math.random() < 0.45 ? 2 : 1); if (TEN.busy() >= (r.ph > 1 ? 3 : 2)) { r.cd = 20; } else { for (let i = 0; i < n; i++) strike(r, D[(Math.random() * D.length | 0)], i); r.cd = 150 - r.ph * 26 + (n > 1 ? 30 : 0); } } if (r.t % 430 === 200 && enemies.filter(q => q.type === "Leech" && !q.dead).length < 4) for (let i = 0; i < 2 + r.ph; i++) FOE.drone(e, r.x, r.y, i * 1.4 + r.t, "Leech");
    } else {
      r.open--; const h = GN.S.hook, held = h && h.st === "on" && h.ref === e; if (held && (player.boosting || ST.S.boostOn || ST.S.dashT > 0 || Math.hypot(px() - r.x, py() - r.y) > h.L - 16)) { r.pull++; if (r.pull % 9 === 0) { addShake(2 + r.pull * 0.08); snd("rip", r.x, { volume: 0.5, pitch: 0.8 + r.pull * 0.01 }); FX.burst(r.x, r.y, 6, 5, 26, 3, "#ff8a8a"); } } else r.pull = Math.max(0, r.pull - 0.5);
      if (--r.ring <= 0) { r.ring = 170 - r.ph * 20; FOE.ring(e, r.x, r.y, 900, 7.6); snd("roar", r.x, { pitch: 0.8 }); addShake(4); if (r.ph > 1) for (let i = 0; i < 3; i++) FOE.mark(e, r.x, r.y, px() + player.vx * 30 + rnd(-120, 120), py() + player.vy * 30 + rnd(-120, 120), 60, 70, "acid"); }
      if (r.pull >= T.pull) { GN.releaseHook(); say(r.x, r.y - 120, r.ph === 3 ? "RIPPED OUT" : "PULLED", "#ffe14a", 24, 110); STY.feed("part", 260); torn(e, r, true); } else if (e.hp <= fl + 2) torn(e, r, false); else if (r.open === 0) { say(r.x, r.y - e.h * 0.45, "IT CLOSED", "#ff6a5a", 16, 80); let n = 0; for (const t of TEN.S.L) if (t.st === "pin" && n++ < 2) TEN.away(t, true); arms(r); snd("clang", r.x, { pitch: 0.6 }); }
    }
  }
  const arms = (r) => { while (TEN.S.L.filter(t => t.st !== "gone").length < T.need[r.ph - 1] + 1) TEN.add({ x: r.x, y: r.y, a: rnd(-3, 3), L: 760, w: 40 + r.ph * 3, hp: 1250 + r.ph * 150, k0: 0.02, eyeW: 104 }); };
  // it comes up anywhere, usually from the side of the eye
  function strike(r, t, i) { if (!t) return; const a = Math.atan2(r.y - py(), r.x - px()) + rnd(-1.5, 1.5) + i * 1.6, R = rnd(330, 470), x = clamp(px() + Math.cos(a) * R, 90, window.quadW - 90), y = clamp(py() + Math.sin(a) * R, 90, window.quadH - 90), b = Math.atan2(py() - y, px() - x); t.x = x; t.y = y; t.a = t.c = b; t.k = 0.05; t.hole = 1; FX.burst(x, y, 20, 5, 34, 3, "#a8b0b8"); snd("rumble", x, { volume: 0.5 }); if (Math.random() < (r.ph === 1 ? 0.3 : 0.45)) { const s = Math.random() < 0.5 ? 1 : -1; TEN.sweep(t, b - s * 0.95, b + s * 0.95); } else TEN.slam(t, b); }
  function torn(e, r, hook) {
    addShake(13); FX.hitStop(7); EV.S.flash = { c: "#ffd8b0", t: 12 }; snd("boom", r.x); snd("rip", r.x); snd("roar", r.x, { pitch: 0.5 }); for (let i = 0; i < 6; i++) LOOK.explode(r.x + rnd(-120, 120), r.y + rnd(-90, 90), 170, 0, 0); FX.ring("ring", r.x, r.y, 30, 900, 40, "#ffb04a", 1, 9); enemyBullets.length = 0;
    if (r.ph >= 3) { e._god = false; r.open = 0; for (const t of TEN.S.L) TEN.away(t, true); S.over = 1; S.d && (S.d.v = 6); S.gone = { x: r.x, y: r.y, t: 0 }; e.hp = 0; killEnemy(e, "bullet"); tell("root_end"); return; } e.hp = Math.max(1, e.maxHp * (1 - r.ph / 3)); S.rph = ++r.ph; r.open = 0; r.pull = 0; r.cd = 120; for (const t of TEN.S.L) TEN.away(t, true); arms(r); say(px(), player.y - 50, hook ? "AGAIN" : "IT IS GROWING NEW ONES", "#ff8a5a", 18, 100); tell("root" + r.ph); LV.saveCheckpoint(); LV.S.enc.boss = 1;
  }

  // ── Every step ─────────────────────────────────────────────
  function step() {
    if (window.gameMode !== "story") return; ELD.step(); const c = cur(); if (!c) return; S.t++; if (S.d) daylight(c); if (S.st) pass(); if (S.low && ++S.low.t > 90) S.low = null; if (c.takes || S.tk) takes(); if (TEN.S.L.length && !c.sun) TEN.step({ bite: 0.13 }); if (c.sun && sun()) SUN.step(c); if (S.gone) S.gone.t++;
    if (c.map && c.map.air && c.map.air.bolt) { if (S.fl > 0) S.fl--; if (--S.fn <= 0) { S.fn = rnd(150, 460); S.fl = 12 + Math.random() * 10 | 0; snd("rumble", px() + rnd(-500, 500), { volume: 0.4 }); } }
  }
  function film() { if (cur()) { S.t++; if (S.low && ++S.low.t > 90) S.low = null; if (S.c.sun && sun()) SUN.film(); } }
  function act(n) {
    if (!cur()) return false; if (n === "low") { S.low = { t: 0, x: px(), y: py() }; snd("flyby", px(), { pitch: 0.7 }); S.fl = 16; return true; } if (n === "strafe") { strafe(1); return true; } if (n === "strafe3") { strafe(3); return true; } if (sun() && S.c.sun) return SUN.act(n); return false;
  }
  const think = (e) => TEN.think(e) || (e.type === "Root" ? (rootThink(e), true) : false) || ELD.think(e) || !!(sun() && S.c && S.c.sun && SUN.think(e));
  function died(e) { ELD.died(e); if (e._ten) TEN.died(e); if (sun() && S.c && S.c.sun) SUN.died(e); }
  const line = (x1, y1, x2, y2) => { if (sun() && S.c && S.c.sun) SUN.line(x1, y1, x2, y2); };
  function target() {
    const c = cur(); if (!c) return null; if (c.sun && sun()) return SUN.target(); const r = S.root; if (r && !r.e.dead) { const n = TEN.pinned(), k = T.need[r.ph - 1]; return r.open > 0 ? { x: r.x, y: r.y, t: "HOOK ITS EYE AND BOOST AWAY" } : { x: r.x, y: r.y, t: "SHOOT THE EYES ON ITS ARMS  " + Math.min(n, k) + " OF " + k }; } if (S.tk) return { x: mx(S.tk.e), y: my(S.tk.e), t: "WHAT IS THAT" }; return null;
  }
  const low = () => { const c = cur(); return !c ? 0 : c.sun && sun() ? SUN.low() : S.d && S.gap < 1200 && !S.over && !S.root ? 24 : 0; }, wide = () => (S.c && S.c.sun && sun() ? SUN.wide() : S.root && !S.root.e.dead ? 0.24 : S.tk ? 0.2 : 0);

  // ── Pictures ───────────────────────────────────────────────
  function sky(c, cam) { const L = cur(); if (L && L.sun && sun()) SUN.sky(c, cam); }
  const inScreen = (c, f) => { const m = ST.S.cam; c.save(); c.translate(m.x, m.y); c.scale(1 / m.zt, 1 / m.zt); c.translate(-GAME_W / 2, -GAME_H / 2); f(); c.restore(); };
  // the arms: in 3D when the machine can
  function tentacles(c, o) { if (!TEN.S.L.length) return; const cam = ST.S.cam; if (gameSettings.quality !== "low" && SOL.ok()) { const l = TEN.list(cam, 240); if (!l.length) return; SOL.begin(GAME_W, GAME_H, IS_MOBILE ? 0.5 : 0.75); SOL.tubes(l, Object.assign({ light: [-GAME_W * 0.4, GAME_H * 0.3, 300], t: S.t, fog: [0.05, 0.07, 0.09] }, o)); inScreen(c, () => SOL.end(c)); TEN.S.gl = 1; } else { TEN.S.gl = 0; TEN.flat(c); } }
  function under(c) {
    if (window.gameMode !== "story") return; const L = cur(); if (L && L.sun && sun()) { SUN.under(c); return; } if (L && S.d) dawnDraw(c); ELD.under(c); if (!L) return; if (S.low) lowDraw(c); if (S.root || TEN.S.L.length) { for (const t of TEN.S.L) if (t.hole && t.st !== "deep") hole(c, t); TEN.marks(c); tentacles(c); TEN.over(c); }
  }
  function hole(c, t) { const r = t.w * 2.1, k = Math.min(1, t.k * 4); c.save(); c.translate(t.x, t.y); const g = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r * k); g.addColorStop(0, "rgba(4,5,8,0.95)"); g.addColorStop(0.6, "rgba(8,10,14,0.8)"); g.addColorStop(1, "rgba(20,24,30,0)"); c.fillStyle = g; c.beginPath(); for (let i = 0; i <= 20; i++) { const a = i / 20 * TAU, q = r * k * (1.06 + 0.18 * Math.sin(a * 5 + t.seed) + 0.1 * Math.sin(a * 9 + t.seed * 2)); c[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } c.fill(); c.restore(); }
  // a ship far below you, in the lightning
  function lowDraw(c) { const q = S.low, k = q.t / 90, x = q.x + 900 - k * 1900, y = q.y - 260 + k * 420; c.save(); c.translate(x, y); c.rotate(2.93); c.globalAlpha = 0.42 * Math.sin(k * Math.PI); shadow(c, 52, 2.93); c.restore(); }
  let sh = null; function shadow(c, w, th) { if (!sh) sh = { x: 0, y: 0, vx: 0, vy: 0, maxSpeed: 6, _bank: 0, _hitF: 0 }; sh.w = w; sh.h = w * 0.75; A2.paint(c, sh, th); }
  function over(c) {
    if (window.gameMode !== "story") return; const L = cur(); if (L && L.sun && sun()) { SUN.over(c); return; } ELD.over(c); if (!L) return; if (S.st) passDraw(c); if (S.tk) takeDraw(c); if (S.root) rootDraw(c); if (S.d) dawnDraw(c, true);
  }
  function passDraw(c) {
    const q = S.st, A = 40, F = 20, k = Math.min(1, q.t / A), cs = Math.cos(q.a), s = Math.sin(q.a); if (q.t < A) { LOOK.lane(c, q.x - cs * q.D, q.y - s * q.D, q.a, q.D * 2, 58, k, q.t > A * 0.6 ? "#ff5a3a" : "#ffffff"); return; } const f = Math.min(1, (q.t - A) / F), e = 1 - Math.max(0, q.t - A - F) / 26, p = (f * 2 - 1) * q.D; c.save(); c.globalCompositeOperation = "lighter"; for (const [w, al, col, o] of [[26, 0.25, "#9affb0", 0], [5, 0.95, "#ffffff", -9], [5, 0.95, "#ffffff", 9]]) { c.globalAlpha = al * e; c.strokeStyle = col; c.lineWidth = w * e; c.beginPath(); c.moveTo(q.x - cs * q.D - s * o, q.y - s * q.D + cs * o); c.lineTo(q.x + cs * p - s * o, q.y + s * p + cs * o); c.stroke(); } c.restore(); if (f < 1) { c.save(); c.translate(q.x + cs * p, q.y + s * p); c.rotate(q.a + Math.PI); shadow(c, 62, q.a + Math.PI); c.restore(); }
  }
  function takeDraw(c) {
    const q = S.tk, e = q.e, k = clamp(q.t / 46, 0, 1), sq = clamp(q.t / T.take, 0, 1), n = 28, cam = ST.S.cam, L = []; for (const a of q.a) {
      const P = [], x1 = mx(e) + Math.cos(a.a) * e.w * 0.36, y1 = my(e) + Math.sin(a.a) * e.h * 0.42, x0 = mx(e) + Math.cos(a.a + 0.25) * 1050, y0 = my(e) + Math.sin(a.a + 0.25) * 1050, sd = a.s % 2 < 1 ? 1 : -1; for (let i = 0; i < n; i++) { const f = i / (n - 1) * (0.1 + 0.9 * k), r = 40 * Math.pow(1 - i / (n - 1), 0.7) + 5; if (f < 0.68) { const u = f / 0.68, w = Math.sin(u * 7 - q.t * 0.09 + a.s) * 70 * (1 - u) * u * 2; P.push([x0 + (x1 - x0) * u - Math.sin(a.a) * w, y0 + (y1 - y0) * u + Math.cos(a.a) * w, r, -0.5 + u * 0.75]); } else { const u = (f - 0.68) / 0.32, z = a.a + Math.PI + sd * (0.9 - u * (2.3 + 0.5 * sq)), p = P[P.length - 1], st = e.w * (0.052 - 0.008 * sq); P.push([p[0] + Math.cos(z) * st, p[1] + Math.sin(z) * st, r, 0.3 + 0.1 * Math.sin(u * 3)]); } } L.push({ P, s: a.s });
    }
    if (gameSettings.quality !== "low" && SOL.ok()) { const z = cam.zt; SOL.begin(GAME_W, GAME_H, IS_MOBILE ? 0.5 : 0.75); SOL.tubes(L.map(l => ({ p: l.P.map(p => [GAME_W / 2 + (p[0] - cam.x) * z, GAME_H / 2 + (p[1] - cam.y) * z, p[3] * 240, p[2] * z]), seed: l.s, len: 12, hot: 0.25 * sq })), { light: [GAME_W * 0.2, -GAME_H * 0.4, 420], t: q.t, fog: [0.06, 0.03, 0.02] }); inScreen(c, () => SOL.end(c)); } else for (const l of L) ELD.limb(c, l.P, 76, 10);
    c.save(); c.globalCompositeOperation = "lighter"; LOOK.light(c, mx(e), my(e), e.w * (0.4 + 0.3 * sq), "#9aff4a", 0.5 * sq); c.restore();
  }
  function rootDraw(c) { const r = S.root, e = r.e; if (e.dead) return; c.save(); c.globalCompositeOperation = "lighter"; if (r.k > 0.02) { LOOK.light(c, r.x, r.y, 210 + 20 * Math.sin(r.t * 0.1), "#ffb04a", 0.35 * r.k); const a = Math.atan2(py() - r.y, px() - r.x); LOOK.light(c, r.x + Math.cos(a) * 14, r.y + Math.sin(a) * 14, 40, "#ff5a2a", 0.7 * r.k); } c.restore(); if (r.pull > 0) { c.save(); c.lineWidth = 7; c.globalAlpha = 0.9; c.strokeStyle = "rgba(0,0,0,0.5)"; c.beginPath(); c.arc(r.x, r.y, 150, -Math.PI / 2, -Math.PI / 2 + TAU); c.stroke(); c.strokeStyle = "#ffe14a"; c.beginPath(); c.arc(r.x, r.y, 150, -Math.PI / 2, -Math.PI / 2 + TAU * r.pull / T.pull); c.stroke(); c.restore(); } }
  // the ground is what gets bright, so it is painted under the towers and the ships. Over them only a little of it
  function dawnDraw(c, top) {
    const D = S.d, m = ST.S.cam, W = GAME_W / m.zt / 2 + 40, H = GAME_H / m.zt / 2 + 40, x0 = m.x - W, y0 = m.y - H, y1 = m.y + H; if (D.x + 560 < x0) return; const lowq = gameSettings.quality === "low", w = D.x + 560 - x0; c.save();
    if (top) { c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(D.x - 300, 0, D.x + 560, 0); g.addColorStop(0, "rgba(255,150,110,0.16)"); g.addColorStop(0.35, "rgba(255,90,50,0.20)"); g.addColorStop(1, "rgba(200,30,30,0)"); c.fillStyle = g; c.fillRect(x0, y0, w, y1 - y0); const n = lowq ? 5 : 16; for (let i = 0; i < n; i++) { const f = (S.t * (0.006 + 0.004 * hh(i, 1)) + hh(i, 2)) % 1, y = y0 + hh(i, 3) * (y1 - y0); LOOK.light(c, D.x - 120 + f * 420, y + Math.sin(S.t * 0.04 + i) * 20, 4 + 5 * hh(i, 4), "#ffb080", (1 - f) * 0.9); } c.restore(); return; }
    c.beginPath(); c.rect(x0, y0, w, y1 - y0); for (const k of LV.rocks()) if (k.tall && k.x < D.x + 40 && k.x > x0 - T.shade - 60 && k.x < x0 + W * 2 + 60 && Math.abs(k.y - m.y) < H + k.r) { const r = k.r * 0.95, L = T.shade; c.moveTo(k.x, k.y - r); c.lineTo(k.x, k.y + r); c.quadraticCurveTo(k.x + L * 0.62, k.y + r * 0.95, k.x + L, k.y); c.quadraticCurveTo(k.x + L * 0.62, k.y - r * 0.95, k.x, k.y - r); c.closePath(); } c.clip("evenodd");
    const g = c.createLinearGradient(D.x - 440, 0, D.x + 560, 0); g.addColorStop(0, "rgba(255,226,196,0.74)"); g.addColorStop(0.3, "rgba(255,168,120,0.66)"); g.addColorStop(0.44, "rgba(255,84,44,0.52)"); g.addColorStop(0.62, "rgba(230,40,30,0.22)"); g.addColorStop(1, "rgba(200,30,30,0)"); c.fillStyle = g; c.fillRect(x0, y0, w, y1 - y0); c.globalCompositeOperation = "lighter"; const st = lowq ? 150 : 62; for (let y = Math.floor(y0 / st) * st; y < y1 + st; y += st) { const s = Math.sin(y * 0.021 + S.t * 0.045) * 34 + Math.sin(y * 0.013 - S.t * 0.027) * 46; LOOK.light(c, D.x + s, y, 150 + 30 * Math.sin(y + S.t * 0.09), "#ff4a2a", lowq ? 0.4 : 0.26); if (!lowq) LOOK.light(c, D.x + s - 90, y + 20, 110, "#ffb890", 0.2); } c.restore();
  }
  // what flies past you. On the screen, over everything (game.js)
  const hh = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
  function air(c) {
    const L = cur(); if (!L) return; if (L.sun && sun()) { SUN.air(c); return; } const A = L.map && L.map.air; if (!A) return; const W = GAME_W, H = GAME_H, m = ST.S.cam, z = m.zt, t = S.t, q = gameSettings.quality === "low" ? 0.35 : IS_MOBILE ? 0.6 : 1, u = H / 480; c.save(); c.lineCap = "round"; if (A.tint) { c.fillStyle = A.tint; c.fillRect(0, 0, W, H); }
    const at = (i, s, vx, vy, par, M) => { const w = W + M * 2, h = H + M * 2; return [((hh(i, s) * w + t * vx - m.x * z * par) % w + w) % w - M, ((hh(i, s + 1) * h + t * vy - m.y * z * par) % h + h) % h - M]; };
    if (A.rain) { c.strokeStyle = A.rainC || "rgba(190,220,210,0.34)"; c.lineWidth = 1.1 * u; c.beginPath(); const n = 90 * A.rain * q; for (let i = 0; i < n; i++) { const p = 0.9 + hh(i, 9) * 0.6, [x, y] = at(i, 1, -5 * u * p, 21 * u * p, p, 40), l = 17 * u * p; c.moveTo(x, y); c.lineTo(x - l * 0.24 - player.vx * 0.6, y + l - player.vy * 0.6); } c.stroke(); }
    if (A.ash) { c.fillStyle = "rgba(150,140,136,0.55)"; const n = 60 * A.ash * q; for (let i = 0; i < n; i++) { const p = 0.5 + hh(i, 9), [x, y] = at(i, 3, -1.1 * u + Math.sin(t * 0.02 + i) * 0.1, 1.5 * u * p, p, 20), r = (1 + 2.1 * hh(i, 7)) * u * p; c.fillRect(x, y, r * (0.5 + 0.5 * Math.abs(Math.sin(t * 0.05 + i))), r); } }
    if (A.ember) { c.globalCompositeOperation = "lighter"; const n = 34 * A.ember * q; for (let i = 0; i < n; i++) { const p = 0.6 + hh(i, 9), [x, y] = at(i, 5, (0.9 + Math.sin(t * 0.03 + i)) * u, -1.9 * u * p, p, 20); LOOK.light(c, x, y, (2.5 + 3 * hh(i, 6)) * u, hh(i, 4) < 0.5 ? "#ff8a3a" : "#ffc26a", 0.5 + 0.5 * Math.sin(t * 0.15 + i * 2)); } c.globalCompositeOperation = "source-over"; }
    if (A.spore) { c.globalCompositeOperation = "lighter"; const n = 30 * A.spore * q; for (let i = 0; i < n; i++) { const p = 0.6 + hh(i, 9) * 0.7, [x, y] = at(i, 7, Math.sin(t * 0.01 + i) * 0.4 * u, -0.35 * u, p, 30); LOOK.light(c, x, y, (3 + 4 * hh(i, 6)) * u, "#9aff5a", 0.28 + 0.2 * Math.sin(t * 0.05 + i * 2)); } c.globalCompositeOperation = "source-over"; }
    if (A.dust) { c.strokeStyle = A.dustC || "rgba(220,228,244,0.26)"; c.lineWidth = 1.4 * u; c.beginPath(); const n = 60 * A.dust * q; for (let i = 0; i < n; i++) { const p = 0.7 + hh(i, 9) * 0.9, [x, y] = at(i, 11, (A.wind || 13) * u * p, Math.sin(t * 0.02 + i) * 0.7 * u, p, 90), l = (A.wind || 13) * 3.4 * u * p; c.moveTo(x, y); c.lineTo(x - l, y - l * 0.04); } c.stroke(); }
    if (S.fl > 0) { c.globalCompositeOperation = "lighter"; const k = S.fl / 22 * (gameSettings.reduceFlash ? 0.25 : 1) * (0.6 + 0.4 * Math.sin(S.fl * 2.1)); c.fillStyle = "rgba(190,200,255," + (0.30 * k).toFixed(3) + ")"; c.fillRect(0, 0, W, H); } c.restore();
  }
  function drawHUD(c) {
    const L = cur(); if (!L || EV.bars()) return; if (L.sun && sun()) { SUN.drawHUD(c); return; } const u = HUD.U(); if (S.d && !S.over && S.gap < 1200 && !S.root) { const k = clamp(1 - S.gap / 1200, 0, 1), w = Math.min(190 * u, GAME_W * 0.2), x = GAME_W / 2 - w / 2, y = 44 * u, hot = S.gap < 380; HUD.text(c, S.gap < 0 ? "DAYLIGHT" : "DAYLIGHT  " + Math.round(S.gap) + " M", GAME_W / 2, y - 6 * u, hot ? "#ff8a4a" : "#ffd27a", 10 * u, "center"); c.globalAlpha = 0.75; c.fillStyle = "#0a101c"; HUD.slant(c, x, y, w, 6 * u, 3); c.fill(); c.globalAlpha = 1; c.fillStyle = hot ? "#ff5a2a" : "#ffb04a"; HUD.slant(c, x, y, w * k, 6 * u, 3); c.fill(); }
  }
  const helm = () => !!(S.c && S.c.sun && sun() && SUN.helm());
  return { helm, T, S, cur, begin, restore, close, step, film, act, think, died, line, target, low, wide, sky, under, over, air, drawHUD, him, strafe, shadow, tentacles, inScreen, tell, shade };
})();
