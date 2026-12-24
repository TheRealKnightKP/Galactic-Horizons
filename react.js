// react.js - what things are made of, and what happens when you touch them with something (V1.21.0). Module RX. Story Mode only.
//
// Your guns bring four things, enemies are made of five, and a rule is the same everywhere:
//   SPARK   Precision, Beacon      HEAT   Burst, missiles, explosions      CUT   the blades      PULL   the hook      (plain bullets: Utility)
//   ARMOR      heat, blades and anything you throw chip it away. The rest is worth 75%: some of it bounces off
//   INSIDES    under the armor. Bullets and sparks do the work now, heat and blades are worth 75%.
//              A spark jumps on to the next ship, bullets feed you, and once enough went in the fuel goes up: CORE BREACH
//   CHARGED    a gun that is winding up, it looks like your ball. A spark blows it up. The hook rips it off, and it is STILL charged
//   EXPLOSIVE  missile pods and mortars. Heat sets them off. Cut or rip one off and it is a bomb
//   LOOSE      whatever came off. It weighs nothing on the hook: swing it, or let go and it flies at what you aim at
// How a part breaks decides what you get. An explosion is heat for everything near it, so one thing leads to the next.
// The same gun over and over fades on a ship until you use another one.
const RX = (function () {
  "use strict";
  const T = {
    wrong: 0.75, inside: 1.25, bounce: 4,                     // a bullet in four bounces off armor: that is where the 75% comes from
    soak: 0.5, chip: 1.3, chipBad: 0.55, slam: 0.36,           // armor takes this share of what lands on it; how fast it wears; what one thrown thing takes off
    arcR: 330, arcs: 2, arcCd: 40, arcDmg: 0.9,
    blast: { dmg: 6, R: 135, chain: 7, self: 0.10, you: 0.05 }, core: { R: 170, dmg: 7, self: 0.22 },
    fuse: 420, fadeFrom: 0.16, fadeBy: 1.6, fadeMin: 0.7, fadeW: 90, back: 1.6,
    toss: 19, tossT: 80, minCharge: 0.12,
  };
  // armor: how much it takes, as a share of the hull; plates: the holes, on the drawing (nose at 0); fuel: what has to go in before it blows
  const DEF = {
    Bulwark: { armor: 0.55, fuel: 0.22, plates: [[[.40, .285], [.53, .27], [.575, .36], [.50, .445], [.385, .42]], [[.385, .58], [.50, .555], [.575, .64], [.53, .73], [.40, .715]], [[.60, .40], [.77, .43], [.77, .57], [.60, .60], [.56, .50]]] },
    Corsair: { armor: 0.28, fuel: 0.22, plates: [[[.47, .355], [.67, .345], [.70, .455], [.52, .47]], [[.60, .535], [.84, .55], [.84, .645], [.58, .65]]] },
    // tough: thrown things and explosions take less off it. self: what its own core takes when it blows
    Prometheus: { armor: 0.2, fuel: 0.15, tough: 0.7, self: 0.07, plates: [[[.235, .345], [.265, .305], [.33, .29], [.35, .325], [.325, .42], [.25, .44]], [[.545, .59], [.60, .635], [.74, .645], [.86, .615], [.885, .56], [.56, .56]], [[.235, .655], [.25, .56], [.325, .58], [.35, .675], [.33, .71], [.265, .695]], [[.545, .41], [.56, .44], [.885, .44], [.86, .385], [.74, .355], [.60, .365]]] },
    Dreadnaught: { armor: 0.13, fuel: 0.09, tough: 0.5, self: 0.05, plates: [[[.415, .345], [.47, .27], [.515, .255], [.52, .33], [.49, .46], [.42, .465]], [[.55, .555], [.66, .55], [.655, .69], [.54, .69]], [[.69, .32], [.81, .35], [.82, .455], [.70, .455]], [[.415, .655], [.42, .535], [.49, .54], [.52, .67], [.515, .745], [.47, .73]], [[.54, .31], [.655, .31], [.66, .45], [.55, .445]], [[.70, .545], [.82, .545], [.81, .65], [.69, .68]]] },
  };
  const CHARGE = { Corsair: { podT: "fan", nose: "lance" }, Dreadnaught: { eye: "gaze", eyeB: "gaze" }, Prometheus: { skull: "skull" }, Rouge: { pod: "rack", podB: "rack" } }, BOMB = { Rouge: ["pod", "podB"], Bulwark: ["pod", "podB"], Dreadnaught: ["rib", "ribB"], Prometheus: ["bay", "bayB"] };
  const S = { n: {}, q: [], last: null, lineT: 0, bounce: 0 };
  const on = () => window.gameMode === "story", mx = (e) => e.x + e.w / 2, my = (e) => e.y + e.h / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ws = () => GN.K.ws();
  const note = (k, pts, sty) => { S.n[k] = (S.n[k] || 0) + 1; S.last = k; if (pts && typeof STY !== "undefined") STY.feed(sty || "rx_" + k, pts); };
  const say = (x, y, s, c, z, t) => FX.label(x, y, s, c, z || 12, t || 44), snd = (n, x, o) => SND.play(n, Object.assign({ x }, o));
  function reset() { S.n = {}; S.q.length = 0; S.lineT = 0; S.bounce = 0; DRD.reset(); EYE.reset(); DOM.reset(); SML.reset(); }
  const st = (e) => e._rx || (DEF[e.type] && (e.armor = 0, e._armorOpen = true), e._rx = { a: DEF[e.type] ? 1 : 0, open: 0, fuel: 0, melt: false, use: {}, arc: 0, hits: 0, how: "", clang: 0, sip: 1 });
  const gunOf = (b) => (b._gm !== undefined ? b._gm : b._rx ? undefined : GN.S.src ? GN.S.src.mode : undefined);
  function kind(b) { const g = gunOf(b); return b._crash ? "slam" : b._sawCut || b._rope || g === 5 ? "cut" : b._boom || b.missile || g === 1 || g === 2 || b._rx && b.category === "ballistic" ? "heat" : g === 0 || g === 4 || b._elec ? "spark" : g === 3 ? "bullet" : ""; }
  const shielded = (e, b) => !(e._elec > 0) && (e.shieldFaces ? !isFaceDown(e, b) : (e.shields || 0) > 1);      // the side it was hit on

  // ── Things that are charged or full ────────────────────────
  function charge(e, id) { const C = CHARGE[e.type], b = e._fb; if (!C || !b || !b.a || C[id] !== b.a || !KIT.has(e, id) || b.eyes && !b.eyes.includes(id)) return 0; const A = FOE.B[e.type].atks[b.a]; return b.t < A.wind ? b.t / A.wind : 0; }
  function charging(e, x, y) { const C = CHARGE[e.type]; let b = null, bd = 1e9; if (C && !e.dead) for (const id in C) if (charge(e, id) > T.minCharge) { if (x === undefined) return id; const p = KIT.at(e, id), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; b = id; } } return b; }      // the one closest to x, y if you give it a place
  const bomb = (e, id) => !!(BOMB[e.type] && BOMB[e.type].includes(id)), tag = (e, id) => (charge(e, id) > T.minCharge ? "charged" : bomb(e, id) ? "bomb" : "");
  // a big hole in space where a thing used to be. Heat for everything around it
  function blast(x, y, R, dmg, o) {
    o = o || {}; LOOK.explode(x, y, R * 1.5, 0, 0); snd("boom", x); FX.ring("ring", x, y, 10, R, 16, o.col || "#ffb04a", 1, 5); addShake(Math.min(5, R / 40)); GN.K.buzz(35, "blast"); FX.hitStop(2); const w = ws(), src = GN.S.src; GN.S.src = null;
    for (const e of enemies.slice()) {
      if (e.dead || e.isAlly || e === o.skip) continue; const d = Math.hypot(mx(e) - x, my(e) - y) - Math.min(e.w, e.h) * 0.42; if (d > R) continue; const a = Math.atan2(my(e) - y, mx(e) - x), k = 1 - Math.max(0, d) / R * 0.5, r = Math.min(Math.hypot(mx(e) - x, my(e) - y), Math.min(e.w, e.h) * 0.4);
      GN.K.strike(e, mx(e) - Math.cos(a) * r, my(e) - Math.sin(a) * r, a, w.damage * dmg * k, 40, "ballistic", 7, "#ffb04a", { _gn: "ray", _rx: true }); if (e.dead) continue; crack(e, T.slam, x, y); if (e.w < 200) { e.vx = (e.vx || 0) + Math.cos(a) * 5 * k; e.vy = (e.vy || 0) + Math.sin(a) * 5 * k; }
      const c = charging(e); if (c) later(T.blast.chain, () => { if (!e.dead && charge(e, c)) pop(e, c); }); else for (const id of BOMB[e.type] || []) if (KIT.has(e, id)) { const p = KIT.at(e, id); if (Math.hypot(p.x - x, p.y - y) < R * 0.8) later(T.blast.chain + 3, () => { if (!e.dead && KIT.has(e, id)) pop(e, id); }); }
    }
    GN.S.src = src; for (const d of debris) if (!d.dead && d._live && Math.hypot(mx(d) - x, my(d) - y) < R + 30) later(T.blast.chain, () => { if (!d.dead) burst(d); }); for (const k of LV.rocks()) if (k.hot && !k.dead && !(k.fuse > 0) && Math.hypot(k.x - x, k.y - y) < R + k.r) k.fuse = T.blast.chain;
    if (player && !player.dead && Math.hypot(mx(player) - x, my(player) - y) < R * 0.55 && !(player.dodgeIFrames > 0)) applyDamage(player, { damage: T.blast.you * ((player.maxHp || 0) + (player.maxShields || 0) + (player.maxArmor || 0)), category: "ballistic", weaponSize: 5, penetration: 10, x: mx(player), y: my(player) });
  }
  let popping = false; const later = (t, f) => { if (S.q.length < 40) S.q.push({ t, f }); };
  // a part goes up where it sits, and takes a bite out of its owner
  function pop(e, id) {
    const p = KIT.at(e, id), was = tag(e, id); st(e).how = was === "charged" ? "spark" : "heat"; popping = true; KIT.breakPart(e, id, true); popping = false; went(e, p, was);
  }
  function went(e, p, was) {
    if (e.dead) return; e.hp -= e.maxHp * (e.w > 400 ? 0.025 : T.blast.self); if (e.w > 400) e.stunTimer = Math.max(e.stunTimer || 0, 45); if (e.hp <= 0) killEnemy(e, "bullet"); say(p.x, p.y - 14, was === "charged" ? (e.type === "Dreadnaught" ? "EYE BLOWN" : e.type === "Prometheus" ? "CANNON BLOWN" : "CHARGE BLOWN") : "POD BLOWN", "#ffb04a", 14, 54); note("blast", 90); crack(e, T.slam, p.x, p.y); blast(p.x, p.y, T.blast.R + e.w * 0.12, T.blast.dmg, { skip: e });
  }
  // a loose thing goes up
  function burst(d) { if (d.dead) return; const x = mx(d), y = my(d), c = d._live; d.dead = true; _debrisArea -= d.w * d.h; if (GN.S.hook && GN.S.hook.ref === d) { GN.S.hook = null; player._hookBoost = 0; } note("bomb", 80); say(x, y - 14, c === "charged" ? "CHARGE BLOWN" : "BOOM", "#ffb04a", 13); blast(x, y, T.blast.R + 25, T.blast.dmg * 1.25); }

  // ── Armor and insides ──────────────────────────────────────
  function crack(e, n, x, y) {                                   // take n off the armor, open what that opens
    const r = st(e), D = DEF[e.type]; if (!D) return; if (D.tough && n >= 0.2) n *= D.tough; if (e.type === "Bulwark") for (const id of ["shield", "shieldB"]) if (KIT.has(e, id) && n >= 0.2) { const p = KIT.at(e, id); if (Math.hypot(p.x - x, p.y - y) < e.w * 0.42) { const q = e.kit.p[id]; q.hp -= 0.55; q.fl = 8; if (q.hp <= 0) KIT.breakPart(e, id); } }
    if (!(r.a > 0)) return; r.a = Math.max(0, r.a - n); const N = D.plates.length; while (r.open < N && r.a <= 1 - (r.open + 1) / N + 1e-6) openUp(e);
  }
  function openAll(e) { const r = st(e), D = DEF[e.type]; if (!D) return; while (r.open < D.plates.length) openUp(e, true); r.a = 0; }
  function openUp(e, quiet) { const r = st(e), q = slab(e.type, r.open), w = KIT.pt(e, q.cx, q.cy); r.open++; const d = KIT.slab(e, q); if (d) loose(e, d); FX.burst(w.x, w.y, 16, 5, 26, 2.6, "#ffb05a"); FX.ring("ring", w.x, w.y, 4, e.w * 0.3, 14, "#ffe14a", 1, 3); snd("rip", w.x); if (!quiet) say(w.x, w.y - 14, r.open === 1 ? "ARMOR OPEN" : "WIDE OPEN", "#ffe14a", 14, 60); note("open", 60); }
  const slabs = {};
  function slab(type, i) { const k = type + i; if (slabs[k]) return slabs[k]; let s = i * 97 + 13; const rn = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, P = []; const p = DEF[type].plates[i]; for (let a = 0; a < p.length; a++) { const b = p[(a + 1) % p.length]; for (let j = 0; j < 4; j++) { const f = j / 4, z = j ? 0.011 : 0.004; P.push([p[a][0] + (b[0] - p[a][0]) * f + (rn() - 0.5) * 2 * z, p[a][1] + (b[1] - p[a][1]) * f + (rn() - 0.5) * 2 * z * 1.33]); } } const X = P.map(q => q[0]), Y = P.map(q => q[1]), box = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; return (slabs[k] = { id: "slab" + i, n: "Plate", poly: P, box, cx: (box[0] + box[2]) / 2, cy: (box[1] + box[3]) / 2, area: (box[2] - box[0]) * (box[3] - box[1]) * 0.8 }); }

  // how much a gun has worn out its welcome on this ship: 1 is fresh
  const fade = (e, g) => (e.w < T.fadeW || g === undefined || g < 0 ? 1 : clamp(1 - ((st(e).use[g] || 0) - T.fadeFrom) * T.fadeBy, T.fadeMin, 1));
  // is this the right thing for what is in front of it? 1 yes, 0 no, -1 there is nothing to say
  function fits(e, k) { if (!DEF[e.type] || !k || k === "slam") return -1; const r = st(e); return k === "bullet" || k === "spark" ? (r.open > 0 ? 1 : 0) : r.a > 0 ? 1 : 0; }
  // before a hit lands: game.js applyDamage gives the shot, and takes the one that comes back
  function before(e, b) {
    if (!on() || !e || e === player || e.isAlly || !e.kit && !e.mod || b._ally || !(b.damage > 0)) return b; const k = kind(b); if (b._rx) { st(e).how = k; return b; } const g = gunOf(b); if (!k) return b; const f = fits(e, k), r = st(e); r.how = k; let m = fade(e, g) * EYE.shield(e); if (m < 0.8) dull(e, b);
    if (f >= 0 && !shielded(e, b)) { if (f) m *= r.open && (k === "bullet" || k === "spark") ? T.inside : 1; else if (k === "bullet") { if (++r.hits % T.bounce === 0) { ricochet(e, b); m = 0; } } else { m *= T.wrong; if (r.a > 0 && !r.open) clang(e, b); } }
    return m === 1 ? b : Object.assign({}, b, { damage: b.damage * m });
  }
  function clang(e, b) { const r = st(e); if (frameCount - r.clang < 9) return; r.clang = frameCount; const x = b.x || mx(e), y = b.y || my(e); snd("clang", x); FX.burst(x, y, 5, 5, 12, 1.6, "#e8eef6"); }
  function ricochet(e, b) {
    const x = b.x + (b.w || 0) / 2, y = b.y + (b.h || 0) / 2, n = Math.atan2(y - my(e), x - mx(e)) + (Math.random() - 0.5) * 1.3, c = Math.cos(n), s = Math.sin(n); S.bounce++; note("ricochet"); if (frameCount - (S.pingT || -9) > 3) { S.pingT = frameCount; snd("ping", x, { pitch: 0.85 + Math.random() * 0.4 }); } FX.burst(x, y, 3, 4, 9, 1.4, "#fff2c0"); st(e).ping = 10;
    if (playerBullets.length < 160) playerBullets.push({ x: x + c * 12 - 2, y: y + s * 12 - 2, w: 4, h: 4, vx: c * 15, vy: s * 15, damage: (b.damage || 0) * 0.6, category: "laser", weaponSize: 2, penetration: (b.penetration || 1) * 0.5, color: "#fff2c0", maxRange: 300, distTraveled: 0, _isPlayerBullet: true, _gn: "rapid", _spat: true, _rx: true, _gm: 3, _ga: true, _skip: e });
  }
  function dull(e, b) { if (frameCount - (e._dullT || -99) < 50) return; e._dullT = frameCount; if (ST.isTouch()) say(b.x || mx(e), (b.y || my(e)) - 10, "FADING", "#8a97a6", 10, 34); note("fade"); if (e.w > 400) line(gunOf(b)); }
  // Galiant notices it on the big ones
  function line(g) { const L = window.GH_FADE && GH_FADE[g]; if (!L || S.lineT > 0 || EV.S.line) return; S.lineT = 1500; speak(L[Math.random() * L.length | 0]); }
  function speak(s) { if (!EV.S.on || !LV.on()) { const c = GN.K.pc(); say(c.x, c.y - player.h - 26, s, "#9fe8ff", 12, 130); return; } EV.play({ id: "say" + frameCount, talk: true, steps: [{ say: s, who: "GALIANT", t: 60 + s.length * 3 }] }); }

  // after a hit: lost is all it took, L what came off the hull
  function after(e, b, lost, h0) {
    if (!on() || !e.kit && !e.mod || b._rx || b._ally) return; const k = kind(b), g = gunOf(b), r = st(e); let L = h0 - e.hp; const x = b.x + (b.w || 0) / 2 || mx(e), y = b.y + (b.h || 0) / 2 || my(e); if (!k) return;
    if (g !== undefined && g >= 0) { const u = lost / Math.max(1, e.maxHp); r.use[g] = Math.min(0.5, (r.use[g] || 0) + u); for (const q in r.use) if (+q !== g) r.use[q] = Math.max(0, r.use[q] - u * T.back); if (typeof LRN !== "undefined") LRN.used("g" + g, u * (e.w > 200 ? 3 : 1)); }
    if (e._guard) EYE.hit(e, b, k, x, y);
    if (e.hp <= 0) return; SML.hit(e, k);
    if (e.type === "Dreadnaught" && DRD.hit(e, b, k, x, y)) return; if (e.mod && DOM.hit(e, b, k, x, y)) return; if (!e._guard && EYE.hit(e, b, k, x, y)) return;
    // a spark on something charged, heat on something full
    if (k === "spark") { const c = charging(e, x, y); if (c) { const p = KIT.at(e, c); if (Math.hypot(p.x - x, p.y - y) < Math.min(170, e.w * 0.4 + 26)) { pop(e, c); return; } } }
    if (k === "heat" || k === "slam") for (const id of BOMB[e.type] || []) { if (!KIT.has(e, id)) continue; const p = KIT.at(e, id); if (Math.hypot(p.x - x, p.y - y) > e.w * 0.2 + 16) continue; const q = e.kit.p[id], P = KIT.DEF[e.type].by[id]; q.hp -= Math.max(0.12, Math.max(0, L) * 2.2 / (P.f * e.maxHp)); q.fl = 6; if (q.hp <= 0) { pop(e, id); return; } break; }
    if (!DEF[e.type] || !(L > 0)) return; const good = fits(e, k) !== 0;
    if (r.a > 0 && !(r.open && (k === "bullet" || k === "spark"))) { const s = L * T.soak; e.hp = Math.min(e.maxHp, e.hp + s); crack(e, s * (good ? T.chip : T.chipBad) / (DEF[e.type].armor * e.maxHp), x, y); if (k === "slam") crack(e, T.slam, x, y); }
    if (!r.open || k !== "bullet" && k !== "spark") return;
    if (k === "spark" && r.arc <= frameCount) arc(e, x, y);
    if (k === "bullet") { ST.addMomentum(0.7); GN.K.cool(0.6); if (++r.sip % 14 === 0) GN.healHull(0.006, "siphon"); if (r.sip % 5 === 0) { const c = GN.K.pc(); beamFlashes.push({ x1: x, y1: y, x2: c.x, y2: c.y, life: 7, maxLife: 7, color: "#9cff8a", width: 1.4 }); } }
    if (!r.melt && (r.fuel += L / (DEF[e.type].fuel * e.maxHp)) >= 1) breach(e);
  }
  function arc(e, x, y) {                                        // out of the insides, into whatever is close
    const r = st(e); r.arc = frameCount + T.arcCd; const L = enemies.filter(q => q !== e && !q.dead && !q.isAlly && Math.hypot(mx(q) - x, my(q) - y) - q.w * 0.4 < T.arcR).sort((a, b) => Math.hypot(mx(a) - x, my(a) - y) - Math.hypot(mx(b) - x, my(b) - y)).slice(0, T.arcs); if (!L.length) return; note("arc", 45); snd("arc", x); const src = GN.S.src; GN.S.src = null;
    for (const q of L) { beamFlashes.push({ x1: x, y1: y, x2: mx(q), y2: my(q), life: 14, maxLife: 14, color: "#7fe7ff", width: 5 }); GN.K.strike(q, mx(q), my(q), 0, ws().damage * T.arcDmg, 20, "laser", 4, "#7fe7ff", { _gn: "ray", _rx: true }); if (!q.dead) { GN.shock(q, 0.4); const c = charging(q); if (c) later(5, () => { if (!q.dead && charge(q, c)) pop(q, c); }); } } GN.S.src = src;
  }
  function breach(e) { const r = st(e), x = mx(e), y = my(e); r.melt = true; r.fuel = 1; while (r.open < DEF[e.type].plates.length) openUp(e, true); r.a = 0; note("breach", 140); say(x, e.y - 16, "CORE BREACH", "#ff8a3a", 18, 70); e.stunTimer = Math.max(e.stunTimer || 0, 50); e.hp -= e.maxHp * (DEF[e.type].self || T.core.self); GN.S.src = null; blast(x, y, T.core.R + e.w * 0.25, T.core.dmg, { col: "#ff6a2a", skip: e }); if (e.hp <= 0 && !e.dead) killEnemy(e, "bullet"); }

  // ── Parts that come off ────────────────────────────────────
  // kit.js, when a part breaks: d is the piece, if it left one
  function broke(e, q, d, live, w) {
    if (!on() || !e.kit) return; const how = st(e).how, up = live && (how === "slam" || how === (live === "charged" ? "spark" : "heat")); if (d) loose(e, d);
    if (up) { if (d) { d.dead = true; _debrisArea -= d.w * d.h; } if (!popping) later(1, () => went(e, w, live)); } else if (live && d) { d._live = live; if (live === "charged") d._fuse = T.fuse; note("loose_" + live); }
  }
  const loose = (e, d) => { d._from = e; d._free = d._own = frameCount + 45; d.life = Math.max(d.life, 900); };
  const keeps = (e, id) => on() && !!tag(e, id);                 // too small to be a wreck otherwise
  // the hook is on a ship whose gun is winding up: it comes off, and the rope has it
  function rip(h, e) {
    if (e.mod) return DOM.rip(h, e);
    const c = charging(e, h.x, h.y); if (!c || e._god) return false; const eye = /^eye/.test(c); const n = debris.length; st(e).how = "pull"; KIT.breakPart(e, c, true); const d = debris[debris.length - 1]; if (debris.length <= n && !(d && d._from === e && d._free > frameCount + 40)) return false; const p = GN.K.pc(), x = mx(d), y = my(d); d.vx = d.vy = 0; SML.racked(e, d);
    Object.assign(h, { kind: "debris", ref: d, heavy: false, L: Math.max(GN.T.hook.minL, Math.min(GN.T.hook.maxL, Math.hypot(x - p.x, y - p.y))), w: GN.T.hook.wLight, lx: d.x, ly: d.y, t: GN.T.hook.life }); say(x, y - 16, eye ? "EYE OUT, STILL CHARGED" : "RIPPED OFF, STILL CHARGED", "#9cff8a", 13, 60); note("rip", 100); snd("rip", x); FX.shake("heavyFire", 2.4); GN.K.buzz(45, "rip"); return true;
  }
  function near(x, y, a, R, w) { let t = null, bd = 1e9; for (const e of enemies) { if (e.dead || e.isAlly) continue; const dx = mx(e) - x, dy = my(e) - y, d = Math.hypot(dx, dy); if (d > R) continue; const o = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - a), Math.cos(Math.atan2(dy, dx) - a))); if (o < w && d + o * 400 < bd) { bd = d + o * 400; t = e; } } return t; }
  function toss(d) {                                             // let go of a loose thing: it flies at what you are aiming at
    const c = GN.K.pc(), a = GN.K.aimAngle(), t = near(c.x, c.y, a, 1000, 0.8), q = t ? Math.atan2(my(t) + (t.vy || 0) * 8 - my(d), mx(t) + (t.vx || 0) * 8 - mx(d)) : a; d.vx = Math.cos(q) * T.toss; d.vy = Math.sin(q) * T.toss; d.vr = 0.3; d._thrown = T.tossT; d._at = t; d._free = 0; d._own = t === d._from ? 0 : frameCount + 60; GN.S.flung.push({ ref: d, kind: "debris", t: T.tossT }); SML.launch(d); say(mx(d), my(d) - 20, "THROWN", "#ffe14a", 12, 36); note("toss"); snd("hook", mx(d), { pitch: 0.7 });
  }
  function slam(e, d, x, y) {                                    // a loose thing hit a ship
    if (!d._from && !d.art) return; if (DRD.clubbed(e, d, x, y) || EYE.cut(e, d, x, y)) return; DOM.rocket(e, d, x, y); if (d._live === "charged" && DRD.winding(e)) DRD.spark(e, 3); note("slam", 55); snd("clang", x, { pitch: 0.7 }); if (d._live) { burst(d); return; } d._n = (d._n || 0) + 1; if (d._n >= 3 && !d.dead) { d.dead = true; _debrisArea -= d.w * d.h; FX.burst(x, y, 14, 5, 22, 2.6, "#ff9a3c"); if (GN.S.hook && GN.S.hook.ref === d) { GN.S.hook = null; player._hookBoost = 0; } }
  }
  function tick() {
    DRD.tick(); EYE.tick(); DOM.tick(); SML.tick(); if (S.lineT > 0) S.lineT--; for (let i = S.q.length - 1; i >= 0; i--) if (--S.q[i].t <= 0) { const f = S.q[i].f; S.q.splice(i, 1); f(); }
    for (const d of debris.slice()) { if (d.dead) continue; if (d._thrown > 0) { d._thrown--; const t = d._at; if (t && !t.dead) { const a = Math.atan2(my(t) - my(d), mx(t) - mx(d)), v = Math.hypot(d.vx, d.vy) || 1, b = Math.atan2(d.vy, d.vx), n = b + clamp(Math.atan2(Math.sin(a - b), Math.cos(a - b)), -0.09, 0.09); d.vx = Math.cos(n) * v; d.vy = Math.sin(n) * v; } } if (d._fuse > 0 && --d._fuse === 0) burst(d); }
    // your sparks and explosions set off what is lying around
    if (frameCount % 2 === 0) for (const d of debris) { if (d.dead || !d._live || d._free > frameCount && d._from) continue; for (const b of playerBullets) { if (b.dead || b._ball || b._rx) continue; const k = kind(b); if (!(d._live === "bomb" ? k === "heat" : k === "spark")) continue; if (Math.abs(b.x - mx(d)) < d.w * 0.5 + 12 && Math.abs(b.y - my(d)) < d.h * 0.5 + 12) { b.dead = true; burst(d); break; } } }
  }
  // a hitscan line crossed the field (guns.js trace)
  function lineHit(x1, y1, x2, y2) { EYE.lineHit(x1, y1, x2, y2); SML.lineHit(x1, y1, x2, y2); for (const d of debris.slice()) if (!d.dead && d._live === "charged" && GN.K.segDist(mx(d), my(d), x1, y1, x2, y2) < Math.max(d.w, d.h) * 0.5 + 10) burst(d); }

  // ── What you see ───────────────────────────────────────────
  const holes = new Map();
  function hole(type, i, w, h, src) {                            // the machinery under a plate, drawn once per size
    const k = type + i + "|" + w; let a = holes.get(k); if (a) return a; const q = slab(type, i), cv = document.createElement("canvas"), bx = q.box, m = 0.012, ox = Math.floor((bx[0] - m) * w), oy = Math.floor((bx[1] - m) * h); cv.width = Math.ceil((bx[2] - bx[0] + m * 2) * w); cv.height = Math.ceil((bx[3] - bx[1] + m * 2) * h); const c = cv.getContext("2d"); c.translate(-ox, -oy); let s = i * 31 + 5; const rn = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, z = w / 640; const path = () => { c.beginPath(); q.poly.forEach(([x, y], n) => c[n ? "lineTo" : "moveTo"](x * w, y * h)); c.closePath(); };
    const T_ = getImage("tiles_bone.webp"), Q = T_.complete && T_.naturalWidth ? T_.naturalWidth / 4 : 0; c.save(); path(); c.clip(); const X = q.box[0] * w, Y = q.box[1] * h, W = (q.box[2] - q.box[0]) * w, H = (q.box[3] - q.box[1]) * h; c.fillStyle = "#1a0a06"; c.fillRect(X, Y, W, H);
    // what is under it: ribs and pipes from the Throat, burning red, deep in the dark (V1.38)
    if (Q) { const z2 = Math.max(W, H) * 0.44; for (let y = Y - z2 * 0.1, r = 0; y < Y + H; y += z2, r++) for (let x = X - z2 * 0.15, k2 = 0; x < X + W; x += z2, k2++) { const n = [3, 0, 2, 3, 0][(r * 2 + k2 + i) % 5]; c.drawImage(T_, n % 4 * Q + 1, (n >> 2) * Q + 1, Q - 2, Q - 2, x, y, z2 + 0.5, z2 + 0.5); } c.globalCompositeOperation = "multiply"; c.fillStyle = "#c8574a"; c.fillRect(X, Y, W, H); c.globalCompositeOperation = "source-over"; }
    c.globalCompositeOperation = "lighter"; c.lineCap = "round"; for (let n = 0; n < 7; n++) { const y0 = Y + H * rn(), y1 = Y + H * rn(), a = [X - 4, y0, X + W * (0.2 + 0.2 * rn()), y0 + (rn() - 0.5) * H * 0.5, X + W * (0.6 + 0.2 * rn()), y1 + (rn() - 0.5) * H * 0.5, X + W + 4, y1]; for (const [lw, st] of [[9, "rgba(150,30,8,0.20)"], [4, "rgba(255,90,20,0.34)"], [1.3, "rgba(255,220,150,0.75)"]]) { c.strokeStyle = st; c.lineWidth = lw * z * (n % 3 ? 0.7 : 1.1); c.beginPath(); c.moveTo(a[0], a[1]); c.bezierCurveTo(a[2], a[3], a[4], a[5], a[6], a[7]); c.stroke(); } }
    const g = c.createRadialGradient(X + W / 2, Y + H / 2, 2, X + W / 2, Y + H / 2, Math.max(W, H) * 0.5); g.addColorStop(0, "rgba(255,110,30,0.42)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(X, Y, W, H); c.globalCompositeOperation = "source-over";
    c.lineJoin = "round"; for (const [lw, al] of [[64, 0.16], [46, 0.22], [30, 0.28], [17, 0.4], [8, 0.6]]) { path(); c.strokeStyle = "rgba(5,1,2," + al + ")"; c.lineWidth = lw * z; c.stroke(); } c.save(); c.translate(5 * z, 7 * z); path(); c.strokeStyle = "rgba(4,1,2,0.7)"; c.lineWidth = 11 * z; c.stroke(); c.restore();      // it lies deeper than the plate
    c.restore(); c.lineJoin = "round"; path(); c.strokeStyle = "rgba(14,5,4,0.55)"; c.lineWidth = 9 * z; c.stroke(); path(); c.strokeStyle = "rgba(8,2,2,0.95)"; c.lineWidth = 4.5 * z; c.stroke(); c.setLineDash([14 * z, 9 * z, 5 * z, 13 * z, 22 * z, 7 * z]); c.strokeStyle = "rgba(255,96,24,0.75)"; c.lineWidth = 2.4 * z; c.stroke(); c.strokeStyle = "rgba(255,216,150,0.8)"; c.lineWidth = 1 * z; c.stroke(); c.setLineDash([]); if (src) { c.globalCompositeOperation = "destination-in"; c.drawImage(src, 0, 0, w, h); } a = { cv, x: ox / w - 0.5, y: oy / h - 0.5, w: cv.width / w, h: cv.height / h }; if (holes.size > 40) holes.clear(); if (Q) holes.set(k, a); return a;
  }
  // on a ship, right after its drawing: same place, already turned (look.js)
  function dress(c, o) {
    const r = o._rx, D = DEF[o.type]; if (!r || !D || o._inv > 0) return; if (r.ping > 0 && !SUB) { r.ping--; } if (!r.open) return; const s = LOOK.sprite(o.img, o.w, o.h, ""); for (let i = 0; i < r.open; i++) { const q = hole(o.type, i, s.cv.width, s.cv.height, s.cv); c.drawImage(q.cv, q.x * s.dw, q.y * s.dh, q.w * s.dw, q.h * s.dh); }
    c.globalCompositeOperation = "lighter"; const f = 0.25 + 0.6 * r.fuel + 0.15 * Math.sin(frameCount * (0.12 + r.fuel * 0.4)); for (let i = 0; i < r.open; i++) { const q = slab(o.type, i); LOOK.light(c, (q.cx - 0.5) * s.dw, (q.cy - 0.5) * s.dh, o.w * 0.17, r.melt ? "#ff3a1a" : "#ff8a2a", f); } c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
  }
function orb(c, x, y, R, col, t) {       // a ball of plasma: soft outside, white hot inside, two rings of light that turn
    const R1 = Math.max(0.1, R), wob = 1 + 0.08 * Math.sin(t * 0.3); c.save(); c.globalCompositeOperation = "lighter"; LOOK.light(c, x, y, R1 * 3.1 * wob, col, 0.55); LOOK.light(c, x, y, R1 * 1.75, col, 0.95); LOOK.light(c, x, y, R1 * 1.05, "#ffffff", 0.9); c.strokeStyle = col; c.lineCap = "round"; for (const [q, s, lw] of [[1.18, 0.16, 0.16], [0.86, -0.23, 0.11]]) { c.globalAlpha = 0.75; c.lineWidth = Math.max(0.8, R1 * lw); const a = t * s; c.beginPath(); c.ellipse(x, y, R1 * q, R1 * q * 0.72, a, 0, 2.3); c.stroke(); c.beginPath(); c.ellipse(x, y, R1 * q, R1 * q * 0.72, a, 3.1, 5.3); c.stroke(); } c.restore(); c.globalAlpha = 1;
  }
  function draw(c) {                                             // over the ships, in the world
    DRD.draw(c); EYE.draw(c); DOM.draw(c); SML.draw(c); const t = frameCount; c.save();
    for (const e of enemies) { if (e.dead || !CHARGE[e.type]) continue; for (const id in CHARGE[e.type]) { const k = charge(e, id); if (!(k > T.minCharge)) continue; const p = id === "nose" ? KIT.pt(e, 0.02, 0.5) : KIT.at(e, id), R = 4 + 11 * k; orb(c, p.x, p.y, R, "#ffb84a", t); c.strokeStyle = "#ffffff"; c.lineWidth = 1.5; c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 0.4); c.beginPath(); c.arc(p.x, p.y, R * 2.3, t * 0.12, t * 0.12 + 4.4); c.stroke(); for (let i = 0; i < 3; i++) { const a = t * 0.17 + i * 2.1, d = R * (3.4 - 2 * ((t * 0.04 + i / 3) % 1)); c.globalAlpha = 0.7; c.fillStyle = "#ffe0a0"; c.fillRect(p.x + Math.cos(a) * d - 1, p.y + Math.sin(a) * d - 1, 2.4, 2.4); } } }
    for (const d of debris) { if (d.dead || !d._live) continue; const hot = d._fuse > 0 && d._fuse < 90, x = mx(d), y = my(d); if (d._live === "charged") orb(c, x, y, 9 + (hot && t % 10 < 5 ? 4 : 0), hot && t % 10 < 5 ? "#ff3a2a" : "#ffb84a", t); else { c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 0.25); c.strokeStyle = "#ff5a3a"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, Math.max(d.w, d.h) * 0.5 + 6, 0, 6.2832); c.stroke(); } }
    c.restore();
  }
  // what the crosshair says about the ship under it: [words, colour, good or bad for the gun in your hand]
  function hint() {
    let e = null, bd = 1e9; for (const q of enemies) { if (q.dead || q.isAlly || !q.kit && !q.mod) continue; const d = Math.hypot(mx(q) - aimCursor.x, my(q) - aimCursor.y) - q.w * 0.45; if (d < 30 && d < bd) { bd = d; e = q; } } if (!e) return null; const g = GN.S.mode, k = ["spark", "heat", "heat", "bullet", "spark", "cut"][g];
    if (e.type === "Dreadnaught") { if (DRD.winding(e)) return ["HEART", "#7fe7ff", k === "spark"]; if (DRD.sucking(e)) return ["FEED IT", "#ffb04a", g === 1 || g === 2]; }
    if (e.mod) { const q = DOM.hint(e); if (q) return q; }
    { const q = SML.hint(e, k); if (q) return q; }
    if (EYE.powered(e) || e._guard) return ["FENCE", "#7fe7ff", k === "spark"]; if (EYE.drinking(e)) return ["EYE", "#7fe7ff", k === "spark"];
    if (charging(e)) return ["CHARGED", "#ffb84a", k === "spark"]; if (fade(e, g) < 0.8) return ["FADING x" + fade(e, g).toFixed(1), "#8a97a6", false]; const f = fits(e, k); if (f < 0 || shielded(e, { x: mx(player), y: my(player), w: 0, h: 0 })) return null; const r = st(e); return [r.open ? "OPEN" : "ARMOR", f ? "#ffe14a" : "#8a97a6", !!f];
  }
  return { note, later, orb, openAll, speak, T, DEF, CHARGE, BOMB, S, reset, st, kind, before, after, charge, charging, tag, keeps, blast, pop, burst, crack, slab, broke, rip, toss, slam, tick, lineHit, dress, draw, hint, fade, fits, breach };
})();
