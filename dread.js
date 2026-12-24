// dread.js - the Dreadnaught, a boss made of rules (V1.22.0). Module DRD. Story Mode only. Its other attacks are in foes.js, its parts in kit.js.
//
//   1  THE HANDS   a slam sends a hand out on a chain of bone, and it gets STUCK where it lands. Hook it and pull: the arm comes off and you have a club
//   2  THE MOUTH   it breathes in: you, wreckage, its own drones. FEED it something that explodes and it chokes, wide open. Feed it yourself and it chews
//   3  THE HEART   its bones come home (catch them on the way, or shoot them), and the heart winds up. Sparks burst it. Let it finish and it goes through everything
// The eyes are guns that charge, like any other: a spark blows one up, the hook pulls it out still charged. In the chase of Bone Throne none of this happens: nothing hurts it there.
const DRD = (function () {
  "use strict";
  const T = {
    stuck: 190, back: 22, pull: 80, boost: 3, armHp: 0.045, club: 0.55, clubHp: 0.03,
    lips: [0.07, 0.5], mouth: [0.17, 0.5], reach: 1050, cone: 1.05, suck: 1.2, R: 130, chew: 0.2, chokeT: 230, chokeHp: 0.06,
    food: { bomb: 1, piece: 0.5, ball: 0.5, missile: 0.25, ship: 0.35, shell: 0.08 },
    heart: [0.6, 0.5], beats: 5, near: 240, heartHp: 0.09, heartT: 180, home: 170,
  };
  const HAND = { arm: [[0, 0.15], [0.085, 0.155], [0.135, 0.225], [0.152, 0.28], [0.15, 0.374], [0, 0.393]], club: [[0, 0.04], [0.25, 0.04], [0.25, 0.165], [0.135, 0.37], [0, 0.385]] };
  const S = { hands: [], said: {}, t: 0 }, mx = (e) => e.x + e.w / 2, my = (e) => e.y + e.h / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), px = () => mx(player), py = () => my(player);
  const side = (id) => (/B$/.test(id) ? 1 : 0), flip = (P, m) => (m ? P.map(([x, y]) => [x, 1 - y]) : P), say = (x, y, s, c, z, t) => FX.label(x, y, s, c, z || 14, t || 60), snd = (n, x, o) => SND.play(n, Object.assign({ x }, o));
  const is = (e) => e && e.type === "Dreadnaught" && !e._hunt && !e._god && !!e.kit, boss = () => enemies.find(e => !e.dead && is(e));
  const D = (e) => e._dr || (e._dr = { belly: 0, beats: 0, heart: 0, jaw: 0, hold: 0, homing: 0 });
  const at = (e, q) => KIT.pt(e, q[0], q[1]);
  function reset() { S.hands.length = 0; S.said = {}; }
  // Galiant sees it the first time (levels/act1_lines.js, GH_BOSS)
  function tell(k) { if (S.said[k]) return; const L = window.GH_BOSS && GH_BOSS[k]; if (L) { S.said[k] = 1; RX.speak(L[Math.random() * L.length | 0]); } }
  // what it fights with stays on until the last phase: a hand only comes off by its own trick, and without the skull there is no mouth
  const keeps = (e, id) => is(e) && !!e._fb && e._fb.ph < 3 && /^(arm|skull)/.test(id);
  // a boss does not leave a phase before it has shown the trick of that phase once (ten seconds at the most)
  const owes = (e) => { const b = e._fb, o = D(e); if (!e._boss || !b || !LV.on()) return false; if (o.ph !== b.ph) { o.ph = b.ph; o.did = false; o.owe = 0; } if (b.a === SIG[b.ph]) o.did = true; return !o.did && o.owe < 600; }, SIG = ["", "slam", "inhale", "heart"];
  // which arms are at home
  const armsIn = (e) => KIT.live(e, "arm").filter(q => !S.hands.some(h => h.e === e && h.arm === q.id) && !FOE.S.marks.some(m => m.e === e && m.arm === q.id));
  const wrist = (e, id) => KIT.pt(e, 0.115, side(id) ? 0.775 : 0.225);

  // ── 1. The hands ───────────────────────────────────────────
  function land(m) {                                             // foes.js: a claw came down
    const e = m.e; if (!m.arm || !is(e) || !KIT.has(e, m.arm)) return; const r = { _anchor: true, _hand: true, dead: false, w: 130, h: 130, vx: 0, vy: 0, x0: m.x - 65, y0: m.y - 65, x: m.x - 65, y: m.y - 65 };
    S.hands.push({ e, arm: m.arm, x: m.x, y: m.y, a: Math.atan2(m.y - m.y0, m.x - m.x0), t: T.stuck, pull: 0, ref: r }); tell("hand");
  }
  // the hook asks what is here (guns.js)
  function handAt(x, y, pad) { let b = null, bd = 90 + (pad || 0); for (const h of S.hands) { if (h.t <= 0) continue; const d = Math.hypot(h.x - x, h.y - y); if (d < bd) { bd = d; b = h; } } return b && b.ref; }
  function handStep(h) {
    const e = h.e, H = GN.S.hook, held = H && H.st === "on" && H.ref === h.ref; if (e.dead || !KIT.has(e, h.arm)) { h.ref.dead = true; return false; }
    if (h.t > 0 && held) {
      const taut = Math.hypot(h.x - px(), h.y - py()) >= H.L - 10; h.pull = clamp(h.pull + (taut ? (player.boosting || ST.S.boostOn ? T.boost : 1) : -0.3), 0, T.pull); if (taut && frameCount % 6 === 0) { FX.burst(h.x, h.y, 3, 4, 16, 2.2, "#f0d8a8"); if (frameCount % 18 === 0) { snd("rip", h.x, { volume: 0.5, pitch: 0.8 + h.pull / T.pull * 0.6 }); addShake(1); } }
      if (h.pull >= T.pull) { tearArm(h, H); return false; } return true;
    }
    h.pull = Math.max(0, h.pull - 0.4); h.t--; if (h.t <= 0) h.ref.dead = true; return h.t > -T.back;
  }
  function tearArm(h, H) {
    const e = h.e; h.ref.dead = true; RX.st(e).how = "pull"; const d0 = KIT.breakPart(e, h.arm, true); if (d0) { d0.dead = true; _debrisArea -= d0.w * d0.h; }
    const c = club(e, h); e.hp = Math.max(1, e.hp - e.maxHp * T.armHp); e.stunTimer = Math.max(e.stunTimer || 0, 80); FX.shake("heavyFire", 5); addShake(7); FX.hitStop(4); snd("rip", h.x); snd("roar", mx(e), { volume: 0.7, pitch: 1.2 }); GN.K.buzz(70, "arm"); RX.note("arm", 180); say(h.x, h.y - 30, "ARM TORN OFF", "#9cff8a", 20, 80);
    if (c && H) { const p = GN.K.pc(); Object.assign(H, { kind: "debris", ref: c, heavy: false, L: clamp(Math.hypot(h.x - p.x, h.y - p.y), GN.T.hook.minL, 320), w: GN.T.hook.wLight, lx: c.x, ly: c.y, t: GN.T.hook.life }); player._hookBoost = 0; }
  }
  function club(e, h) {                                          // the forearm and the hand, in one piece
    const m = side(h.arm), P = flip(HAND.club, m), X = P.map(q => q[0]), Y = P.map(q => q[1]), box = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], d = KIT.slab(e, { id: "club" + m, n: "Arm", poly: P, box, cx: (box[0] + box[2]) / 2, cy: (box[1] + box[3]) / 2, area: 0.05 }, "home"); if (!d) return null;
    _debrisArea -= d.w * d.h; d.w = d.h = 110; _debrisArea += d.w * d.h; d.x = h.x - 55; d.y = h.y - 55; d.vx = d.vy = 0; d.hp = d.maxHp = 1400; d.life = 1500; d._from = e; d._own = 0; d._free = 0; d._club = 5; return d;
  }
  // react.js: a loose thing hit something. A club is the best armor breaker there is
  function clubbed(e, d, x, y) { if (!(d._club > 0)) return false; d._club--; RX.note("club", 90); say(x, y - 22, "CLUBBED", "#ffe14a", 16, 50); addShake(5); FX.hitStop(3); RX.crack(e, is(e) ? T.club * 2 : 1, x, y); if (is(e)) { e.hp = Math.max(1, e.hp - e.maxHp * T.clubHp); e.stunTimer = Math.max(e.stunTimer || 0, 70); } if (!d._club) { d.dead = true; _debrisArea -= d.w * d.h; FX.burst(x, y, 24, 6, 26, 3, "#f0d8a8"); } return true; }

  // ── 2. The mouth ───────────────────────────────────────────
  const sucking = (e) => e._fb && e._fb.a === "inhale" && e._fb.t >= FOE.B.Dreadnaught.atks.inhale.wind && !(e.stunTimer > 0);
  // how hard it pulls at a place, and which way: [x, y] or null
  function pull(e, x, y) { const L = at(e, T.lips), dx = L.x - x, dy = L.y - y, d = Math.hypot(dx, dy) || 1; if (d > T.reach) return null; const a = Math.atan2(-dy, -dx) - (e.rotation || 0); if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > T.cone && d > 200) return null; const k = T.suck * (0.35 + 0.65 * (1 - d / T.reach)); return [dx / d * k, dy / d * k, d]; }
  function eat(e, k, x, y) {
    const o = D(e); o.belly = Math.min(1, o.belly + T.food[k]); FX.burst(x, y, 8, 4, 18, 2.4, "#ff7a3a"); if (frameCount - (o.eatT || -99) > 14) { o.eatT = frameCount; say(x, y - 16, "SWALLOWED", "#ffb04a", 13, 40); snd("claw", x, { pitch: 1.4, volume: 0.6 }); } if (o.belly >= 0.999) choke(e);
  }
  function choke(e) {
    const o = D(e), b = e._fb, m = at(e, T.mouth); o.belly = 0; o.hold = T.chokeT; b.a = null; b.cds.inhale = 420; b.cd = 60; e.stunTimer = T.chokeT; RX.openAll(e); e.hp = Math.max(1, e.hp - e.maxHp * T.chokeHp); LOOK.explode(m.x, m.y, 320, 0, 0); FX.ring("ring", m.x, m.y, 20, 520, 26, "#ff8a3a", 1, 8); addShake(9); FX.hitStop(5); snd("boom", m.x); snd("roar", m.x, { pitch: 1.5, volume: 0.8 }); GN.K.buzz(80, "choke"); RX.note("choke", 220); say(m.x, m.y - 60, "IT CHOKES", "#ffb04a", 24, 100); tell("choke");
  }
  function inhale(e) {
    const L = at(e, T.lips), o = D(e), f = (q) => pull(e, mx(q), my(q)); tell("mouth"); const v = f(player);
    if (v && !player.dead) { const g = (player.maxSpeed || 6) / 6; player.vx += v[0] * g; player.vy += v[1] * g; if (v[2] < T.R * 0.75 && !(player.dodgeIFrames > 0)) { FOE.hurtPlayer(T.chew); const a = (e.rotation || 0) + (Math.random() - 0.5) * 0.7; player.vx = Math.cos(a) * 20; player.vy = Math.sin(a) * 20; player.dodgeIFrames = Math.max(player.dodgeIFrames || 0, 40); say(px(), player.y - 20, "CHEWED", "#ff5a4a", 16, 60); snd("claw", px()); addShake(7); e._fb.t = Math.max(e._fb.t, FOE.B.Dreadnaught.atks.inhale.len - 12); } }
    for (const d of debris) { if (d.dead || d._rig) continue; const q = f(d); if (!q) continue; if (q[2] < T.R) { const h = GN.S.hook; if (h && h.ref === d) { GN.S.hook = null; player._hookBoost = 0; } d.dead = true; _debrisArea -= d.w * d.h; eat(e, d._live || d._club ? "bomb" : "piece", mx(d), my(d)); if (e.stunTimer > 0) return; } else if (!(GN.S.hook && GN.S.hook.ref === d)) { d.vx = (d.vx || 0) + q[0]; d.vy = (d.vy || 0) + q[1]; } }
    for (const b of playerBullets) { if (b.dead) continue; const k = b._ball ? "ball" : b._gn === "missile" ? "missile" : b._gc && b._gm === 1 ? "shell" : ""; if (!k) continue; const q = f(b); if (!q) continue; if (q[2] < T.R) { b.dead = true; eat(e, k, mx(b), my(b)); if (e.stunTimer > 0) return; } else if (k !== "shell") { b.x += q[0] * 6; b.y += q[1] * 6; } }
    for (const q of enemies) { if (q.dead || q === e || q.w > 110 || q._boss) continue; const w = f(q); if (!w) continue; if (w[2] < T.R) { q.dead = true; LOOK.explode(mx(q), my(q), q.w, 0, 0); eat(e, "ship", mx(q), my(q)); if (e.stunTimer > 0) return; } else { q.x += w[0] * 5; q.y += w[1] * 5; } }
    if (frameCount % 3 === 0) { const a = (e.rotation || 0) + (Math.random() - 0.5) * T.cone * 1.7, r = 260 + Math.random() * 620, x = L.x + Math.cos(a) * r, y = L.y + Math.sin(a) * r; o.dust = o.dust || []; if (o.dust.length < 46) o.dust.push({ x, y }); } if (frameCount % 9 === 0) addShake(1);
  }
  // nobody fed it: it all comes back out
  function spit(e) { const L = at(e, T.lips), o = D(e), n = 9; for (let i = 0; i < n; i++) FOE.shot(e, L.x, L.y, (e.rotation || 0) + (i - (n - 1) / 2) * 0.17, "shell", { sp: 6.5 }); snd("foeShell", L.x); addShake(3); o.belly *= 0.5; }

  // ── 3. The heart ───────────────────────────────────────────
  const winding = (e) => e._fb && e._fb.a === "heart" && e._fb.t < FOE.B.Dreadnaught.atks.heart.wind && !(e.stunTimer > 0);
  function spark(e, n) { const o = D(e), h = at(e, T.heart); o.beats += n; o.flash = 8; FX.burst(h.x, h.y, 8, 6, 16, 2.6, "#7fe7ff"); snd("arc", h.x, { pitch: 0.8 + o.beats * 0.12 }); if (o.beats >= T.beats - 0.001) burstHeart(e); }
  function burstHeart(e) { const o = D(e), b = e._fb, h = at(e, T.heart); o.beats = 0; b.a = null; b.cds.heart = 260; b.cd = 50; e.stunTimer = T.heartT; e.hp -= e.maxHp * T.heartHp; LOOK.explode(h.x, h.y, 460, 0, 0); FX.ring("ring", h.x, h.y, 20, 760, 30, "#ff5a3a", 1, 9); addShake(10); FX.hitStop(6); snd("boom", h.x); snd("roar", h.x, { pitch: 1.6 }); GN.K.buzz(90, "heart"); RX.note("heart", 260); say(h.x, h.y - 60, "HEART BURST", "#ff6a4a", 24, 100); if (e.hp <= 0 && !e.dead) killEnemy(e, "bullet"); }
  function nova(e) { const h = at(e, T.heart); D(e).beats = 0; for (let i = 0; i < 3; i++) RX.later(1 + i * 15, () => { if (!e.dead) { FOE.ring(e, h.x, h.y, 1700, 12); addShake(6); snd("ring", h.x); } }); for (let i = 0; i < 20; i++) FOE.shot(e, h.x, h.y, i / 20 * 6.2832, "shell", { sp: 5.5, range: 1500 }); FX.ring("disc", h.x, h.y, 20, 500, 14, "#ff6a3a", 0.7); say(h.x, h.y - 60, "HEARTBEAT", "#ff5a4a", 20, 60); }
  // its bones come home. Hook one, or shoot it to pieces, and it stays off
  function bones(e) {
    const L = KIT.DEF.Dreadnaught.all.filter(q => q.id !== "engine" && !KIT.has(e, q.id) && q.job !== "none"); if (!L.length) return; let i = 0; for (const q of L) {
      const d = KIT.slab(e, q, "home"); if (!d) { KIT.restore(e, q.id); continue; } const a = (e.rotation || 0) + 1 + i++ * 1.35, R = 760; _debrisArea -= d.w * d.h; d.w = Math.min(d.w, 120); d.h = Math.min(d.h, 120); _debrisArea += d.w * d.h; d.x = mx(e) + Math.cos(a) * R - d.w / 2; d.y = my(e) + Math.sin(a) * R - d.h / 2; d.vx = d.vy = 0; d.hp = d.maxHp = 800; d.life = 900; d._from = e; d._own = 0; d._home = q.id; d._homeT = T.home + i * 22; d.ghost = false;
    }
    tell("bones"); say(mx(e), my(e) - 130, "ITS BONES COME HOME", "#f0d8a8", 20, 110);
  }
  function homeStep(d) { const e = d._from; if (!e || e.dead || !e.kit) { d._home = null; return; } if (GN.S.hook && GN.S.hook.ref === d || d._thrown > 0) { d._home = null; RX.note("caught", 60); say(mx(d), my(d) - 20, "CAUGHT", "#9cff8a", 14, 44); return; } const w = KIT.at(e, d._home), dx = w.x - mx(d), dy = w.y - my(d), n = Math.max(1, --d._homeT); d.x += dx / n; d.y += dy / n; d.rot += 0.03; d.vx = d.vy = 0; if (n <= 1) { d.dead = true; _debrisArea -= d.w * d.h; KIT.restore(e, d._home); FX.burst(w.x, w.y, 14, 4, 20, 2.4, "#f0d8a8"); snd("part", w.x, { pitch: 0.7 }); } }

  // ── Every step ─────────────────────────────────────────────
  // foes.js: a new phase has begun
  function phase(e, p) {
    if (!is(e)) return; const r = RX.st(e); D(e).belly = 0; for (const h of S.hands) if (h.e === e) { h.t = Math.min(h.t, 0); h.ref.dead = true; }
    if (p === 2) { for (const id of ["arm", "armB", "skull"]) KIT.restore(e, id); Object.assign(r, { a: 1, open: 0, fuel: 0, melt: false, use: {} }); say(mx(e), my(e) + 40, "THE BONE GROWS BACK", "#f0d8a8", 16, 100); }
    if (p === 3) { for (const id of ["arm", "armB", "skull"]) if (KIT.has(e, id)) e.kit.p[id].hp = 1; RX.openAll(e); r.melt = true; r.use = {}; bones(e); }
  }
  function tick() {
    for (let i = S.hands.length - 1; i >= 0; i--) if (!handStep(S.hands[i])) S.hands.splice(i, 1); for (const d of debris) if (!d.dead && d._home) homeStep(d);
    for (const e of enemies) {
      if (e.dead || !is(e) || !e._fb) continue; const o = D(e), b = e._fb, f = e.hp / e.maxHp, lim = b.ph === 1 ? 0.66 : b.ph === 2 ? 0.33 : 0; if (o.flash > 0) o.flash--; if (o.hold > 0) o.hold--; if (owes(e)) { o.owe++; e.hp = Math.max(e.hp, e.maxHp * (lim + 0.02)); }
      if (lim && f <= lim) { e.hp = Math.max(e.hp, e.maxHp * (lim - 0.05)); e.stunTimer = 0; FOE.phase(e, b); }                          // no phase is ever skipped, however hard you hit
      const suck = sucking(e), wind = b.a === "inhale" && !(e.stunTimer > 0); o.jaw += ((wind || o.hold > 0 ? 1 : 0) - o.jaw) * 0.1; if (suck) inhale(e); else if (o.dust) o.dust.length = 0; if (b.a !== "heart") o.beats = Math.max(0, o.beats - 0.05); if (winding(e)) tell("heart");
      if (o.dust) { const L = at(e, T.lips); for (let i = o.dust.length - 1; i >= 0; i--) { const q = o.dust[i], dx = L.x - q.x, dy = L.y - q.y, d = Math.hypot(dx, dy) || 1; q.px = q.x; q.py = q.y; q.x += dx / d * (8 + 5200 / (d + 120)); q.y += dy / d * (8 + 5200 / (d + 120)); if (d < 70) o.dust.splice(i, 1); } }
    }
  }
  // react.js: something hit it. true = that was all there is to it
  function hit(e, b, k, x, y) { if (!is(e) || !winding(e) || k !== "spark") return false; const h = at(e, T.heart); if (Math.hypot(h.x - x, h.y - y) > T.near) return false; spark(e, b._arc ? 0.2 : b.charged ? 3 : 1); return e.stunTimer > 0; }
  // what is going on, for the bar at the top of the screen: words, colour, how far
  function status(e) {
    if (!is(e) || !e._fb) return null; const o = D(e), h = S.hands.find(q => q.e === e && q.t > 0); if (o.hold > 0) return ["CHOKING: EVERYTHING INTO IT", "#ffb04a", o.hold / T.chokeT]; if (h) return [h.pull > 0 ? "PULL!" : "ITS HAND IS STUCK: HOOK IT AND PULL", "#9cff8a", h.pull / T.pull];
    if (winding(e)) return ["THE HEART: SPARKS, FAST", "#7fe7ff", o.beats / T.beats]; if (e._fb.a === "inhale" && !(e.stunTimer > 0)) return ["IT BREATHES IN: FEED IT SOMETHING THAT EXPLODES", "#ffb04a", o.belly]; if (debris.some(d => !d.dead && d._home)) return ["ITS BONES COME HOME: CATCH THEM", "#f0d8a8", 0]; if (RX.charging(e)) return ["ITS EYE IS CHARGED: PRECISION, OR THE HOOK", "#ffb84a", 0]; return null;
  }

  // ── What you see ───────────────────────────────────────────
  const pics = {};
  function handPic(e, m) { if (!e.img || !e.img.complete || !e.img.naturalWidth) return null; const s = LOOK.sprite(e.img, e.w, e.h, ""), k = m + "|" + s.cv.width; if (pics[k]) return pics[k]; const P = flip(HAND.arm, m), W = s.cv.width, H = s.cv.height, X = P.map(q => q[0]), Y = P.map(q => q[1]), x = Math.min(...X), y = Math.min(...Y), w = Math.max(...X) - x, h = Math.max(...Y) - y, cv = document.createElement("canvas"); cv.width = Math.ceil(w * W); cv.height = Math.ceil(h * H); const c = cv.getContext("2d"); c.beginPath(); P.forEach(([u, v], i) => c[i ? "lineTo" : "moveTo"]((u - x) * W, (v - y) * H)); c.clip(); c.drawImage(s.cv, -x * W, -y * H); return (pics[k] = { cv, w: w * s.dw, h: h * s.dh }); }
  function chain(c, x1, y1, x2, y2, t) {                         // vertebrae on a sinew
    const L = Math.hypot(x2 - x1, y2 - y1), n = Math.min(26, L / 26 | 0), a = Math.atan2(y2 - y1, x2 - x1), sag = Math.min(40, 6000 / (L + 60)) * Math.sin(t * 0.08), X = (k) => x1 + (x2 - x1) * k - Math.sin(a) * Math.sin(k * Math.PI) * sag, Y = (k) => y1 + (y2 - y1) * k + Math.cos(a) * Math.sin(k * Math.PI) * sag; c.lineCap = "round";
    for (const [col, w] of [["#060203", 11], ["#8a1408", 6]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); for (let i = 1; i <= 8; i++) c.lineTo(X(i / 8), Y(i / 8)); c.stroke(); }
    c.lineWidth = 2; c.strokeStyle = "#060203"; c.fillStyle = "#efcfa0"; for (let i = 1; i < n; i++) { const x = X(i / n), y = Y(i / n); c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.rect(-6, -12, 12, 24); c.fill(); c.stroke(); c.beginPath(); c.rect(-9, -5, 18, 10); c.fill(); c.stroke(); c.restore(); }
  }
  function hand(c, e, m, x, y, a, k) { const p = handPic(e, m); if (!p) return; c.save(); c.translate(x, y); c.rotate(a + Math.PI); c.scale(k, k); c.drawImage(p.cv, -p.w * 0.5, -p.h * 0.5, p.w, p.h); c.restore(); }
  function draw(c) {
    const t = frameCount; c.save();
    for (const m of FOE.S.marks) { if (!m.arm || !is(m.e) || m.e.dead) continue; const k = 1 - m.t / m.T, s = k * k * (3 - 2 * k), w = wrist(m.e, m.arm), x = w.x + (m.x - w.x) * s, y = w.y + (m.y - w.y) * s - Math.sin(k * Math.PI) * 60; chain(c, w.x, w.y, x, y, t); hand(c, m.e, side(m.arm), x, y, Math.atan2(m.y - w.y, m.x - w.x), 1 + 0.35 * Math.sin(k * Math.PI)); }
    for (const h of S.hands) {
      const w = wrist(h.e, h.arm), g = h.t > 0 ? 0 : clamp(-h.t / T.back, 0, 1), sh = h.pull > 0 ? (Math.random() - 0.5) * 8 * h.pull / T.pull : 0, x = h.x + (w.x - h.x) * g + sh, y = h.y + (w.y - h.y) * g + sh; if (h.t > 0) { c.globalAlpha = 0.5; c.fillStyle = "#120406"; c.beginPath(); c.ellipse(x, y, 96, 78, h.a, 0, 6.2832); c.fill(); c.globalAlpha = 1; } chain(c, w.x, w.y, x, y, t); hand(c, h.e, side(h.arm), x, y, h.a, 0.92);
      if (h.t > 0) { const p = 0.5 + 0.5 * Math.sin(t * 0.16); c.strokeStyle = "#9cff8a"; c.lineWidth = 3; c.globalAlpha = 0.4 + 0.5 * p; c.beginPath(); c.arc(x, y, 92 + 8 * p, 0, 6.2832 * Math.max(0.05, h.t / T.stuck)); c.stroke(); if (h.pull > 0) { c.globalAlpha = 1; c.lineWidth = 7; c.strokeStyle = "#ffe14a"; c.beginPath(); c.arc(x, y, 76, -1.57, -1.57 + 6.2832 * h.pull / T.pull); c.stroke(); } c.globalAlpha = 1; }
    }
    for (const e of enemies) {
      if (e.dead || !is(e) || !e._fb) continue; const o = D(e), b = e._fb, A = FOE.B.Dreadnaught.atks;
      if ((b.a === "inhale" && !(e.stunTimer > 0) || o.hold > 0) && o.jaw > 0.05) { const m = at(e, T.mouth), L = at(e, T.lips); c.globalCompositeOperation = "lighter"; LOOK.light(c, m.x, m.y, 150 + 130 * o.belly, "#ff5a1a", (0.5 + 0.4 * o.belly) * o.jaw); if (b.a === "inhale") { const k = Math.min(1, b.t / A.inhale.wind), on = b.t >= A.inhale.wind, r = e.rotation || 0; c.globalAlpha = (on ? 0.10 : 0.05 + 0.05 * k) * o.jaw; c.fillStyle = "#ff8a4a"; c.beginPath(); c.moveTo(L.x, L.y); c.arc(L.x, L.y, T.reach * 0.9 * k, r - T.cone, r + T.cone); c.closePath(); c.fill(); for (let i = 0; i < 4; i++) { const q = 1 - ((t * 0.018 + i / 4) % 1); c.globalAlpha = 0.35 * (1 - q) * k; c.strokeStyle = "#ffd2a0"; c.lineWidth = 3; c.beginPath(); c.arc(L.x, L.y, 60 + 800 * q, r - T.cone * 0.9, r + T.cone * 0.9); c.stroke(); } } c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; }
      if (o.dust) { c.strokeStyle = "#ffe2c0"; c.lineWidth = 1.6; c.globalAlpha = 0.7; c.beginPath(); for (const q of o.dust) if (q.px !== undefined) { c.moveTo(q.px * 2 - q.x, q.py * 2 - q.y); c.lineTo(q.x, q.y); } c.stroke(); c.globalAlpha = 1; }
      if (b.ph >= 3) {                                           // the heart, seen through the ribs from now on
        const h = at(e, T.heart), wi = winding(e), k = wi ? b.t / A.heart.wind : 0, bt = Math.pow(Math.max(0, Math.sin(t * (0.07 + 0.16 * k))), 6), R = 26 + 10 * bt + 46 * k; c.globalCompositeOperation = "lighter"; LOOK.light(c, h.x, h.y, R * 3.4, o.flash > 0 ? "#7fe7ff" : "#ff3a1a", 0.75); c.globalCompositeOperation = "source-over"; RX.orb(c, h.x, h.y, R, o.flash > 0 ? "#bff4ff" : wi ? "#ffb84a" : "#e0301a", t);
        if (wi) { c.globalAlpha = 0.9; c.lineWidth = 6; c.strokeStyle = "rgba(0,0,0,0.6)"; c.beginPath(); c.arc(h.x, h.y, 118, 0, 6.2832); c.stroke(); c.strokeStyle = "#ff5a3a"; c.beginPath(); c.arc(h.x, h.y, 118, -1.57, -1.57 + 6.2832 * k); c.stroke(); for (let i = 0; i < T.beats; i++) { const a = -1.57 + (i - (T.beats - 1) / 2) * 0.36, on = o.beats > i + 0.5; c.fillStyle = on ? "#7fe7ff" : "#1a2230"; c.strokeStyle = "#7fe7ff"; c.lineWidth = 2; c.beginPath(); c.arc(h.x + Math.cos(a) * 146, h.y + Math.sin(a) * 146, 9, 0, 6.2832); c.fill(); c.stroke(); } c.globalAlpha = 1; }
      }
    }
    for (const d of debris) if (!d.dead && d._home) { c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 0.2); c.strokeStyle = "#9cff8a"; c.lineWidth = 2.5; c.beginPath(); c.arc(mx(d), my(d), Math.max(d.w, d.h) * 0.6 + 8, 0, 6.2832); c.stroke(); }
    c.restore();
  }
  // skin.js: how far a joint is turned on top of its own movement (degrees), and which hands are not there
  const jaw = (o, j) => (o._dr && j.h === 7 ? 11 * o._dr.jaw : 0), handOut = (o, j) => { if (!o._dr && !S.hands.length) return false; const id = j.m ? "armB" : "arm"; return S.hands.some(h => h.e === o && h.arm === id) || is(o) && FOE.S.marks.some(m => m.e === o && m.arm === id); };
  return { T, S, is, boss, D, reset, land, handAt, armsIn, clubbed, eat, choke, sucking, pull, spit, winding, spark, nova, bones, phase, tick, hit, status, draw, jaw, handOut, tell, keeps, owes };
})();
