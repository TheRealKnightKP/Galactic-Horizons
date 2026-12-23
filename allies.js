// allies.js - friendly ships in Story Mode (R7, V1.13.1). Module WING.
//
// The old player ships fly with you. Nobody gives them orders: each one looks at the fight and picks what it should be doing, a few times a second.
//   ESCORT   nothing to shoot: loose formation behind you
//   ATTACK   its own way of fighting: fighters make passes, gunships circle, big ships hold range
//   FOCUS    you marked something, or there is a boss: everybody on that
//   COVER    your hull is low: it flies in between and draws their fire
//   RETREAT  its own hull is low: behind you until it is patched up
//   REPAIR   the Medic: finds whoever needs it most (you first) and stays on them
// Enemies shoot at them too (foeOf, used by updateEnemies in game.js).
// BOARDING: some big ships sit empty and can be flown. Stay inside the docking ring for a moment and you are at the helm: its hull, its size, its turrets,
// your guns turned up. When it dies you are thrown clear in your own ship. The boost control ejects by hand.
const WING = (function () {
  "use strict";
  const T = { mad: 480, think: 24, coverHull: 0.35, retreat: 0.28, back: 0.7, chase: 1500, sight: 1300, dock: 42, ejectI: 100, tauntCover: 0.45, focusAlly: 0.55 };
  // size on screen, hull, shield, speed, how it fights and its gun (k = share of your gun's damage per shot)
  const DEF = {
    // Act 1: he cannot die, he drops back (act1.js). And the people you may or may not save
    Badger:    { img: "Badger.png", w: 44, hp: 900, sh: 500, sp: 6.8, ai: "pass", gun: { k: 0.2, n: 2, gap: 7, cd: 50, v: 16, cat: "laser", size: 2 }, tough: true },
    Hauler:    { img: "Hauler.png", w: 210, hp: 5200, sh: 2800, sp: 0, ai: "hold", gun: null, civ: true },
    CivShuttle: { img: "CivShuttle.webp", w: 74, hp: 560, sh: 260, sp: 2.5, ai: "run", gun: null, civ: true },
    CivTender: { img: "CivTender.webp", w: 94, hp: 820, sh: 220, sp: 2.1, ai: "run", gun: null, civ: true },
    CivLiner:  { img: "CivLiner.webp", w: 106, hp: 680, sh: 400, sp: 2.3, ai: "run", gun: null, civ: true },
    Starlight: { img: "Starlight.png", w: 40, hp: 260, sh: 160, sp: 6.4, ai: "pass", gun: { k: 0.22, n: 2, gap: 7, cd: 52, v: 15, cat: "laser", size: 2 } },
    Falcon:    { img: "Galactic_Horizons_Falcon.png", w: 48, hp: 340, sh: 240, sp: 6.2, ai: "pass", gun: { k: 0.26, n: 3, gap: 6, cd: 58, v: 15, cat: "laser", size: 2 } },
    Raptor:    { img: "Galactic_Horizons_AllyRaptor.png", w: 56, hp: 380, sh: 260, sp: 6, ai: "pass", gun: { k: 0.24, n: 3, gap: 6, cd: 55, v: 14, cat: "laser", size: 2 } },
    Rouge:     { img: "Galactic_Horizons_Rougue.png", w: 84, hp: 800, sh: 620, sp: 4.6, ai: "orbit", gun: { k: 0.36, n: 3, gap: 8, cd: 62, v: 13, cat: "laser", size: 3 } },
    Wasp:      { img: "Galactic_Horizons_Wasp.png", w: 80, hp: 720, sh: 560, sp: 6, ai: "pass", gun: { k: 0.4, n: 4, gap: 5, cd: 64, v: 16, cat: "laser", size: 3 } },
    Marauder:  { img: "Galactic_Horizons_Marauder.png", w: 108, hp: 1500, sh: 700, sp: 4, ai: "orbit", gun: { k: 0.9, n: 1, gap: 0, cd: 46, v: 12, cat: "ballistic", size: 5 } },
    Supernova: { img: "Galactic_Horizons_Supernova.png", w: 112, hp: 1100, sh: 900, sp: 4, ai: "orbit", gun: { k: 1.1, n: 2, gap: 12, cd: 120, v: 9, cat: "missile", size: 4 } },
    Medic:     { img: "Medic.png", w: 118, hp: 1300, sh: 1300, sp: 4.6, ai: "medic", gun: null },
    Tempest:   { img: "Tempest.png", w: 190, hp: 3600, sh: 2600, sp: 3, ai: "line", gun: { k: 1.3, n: 2, gap: 9, cd: 70, v: 13, cat: "ballistic", size: 6 }, tur: 2, board: true, fly: { hp: 3200, sh: 2200, ar: 200, sp: 4.4, dmg: 1.7 } },
    Bulwark:   { img: "Bulwark.png", w: 200, hp: 4200, sh: 3600, sp: 2.6, ai: "line", gun: { k: 0.3, n: 6, gap: 4, cd: 48, v: 14, cat: "laser", size: 3 }, tur: 4, board: true, fly: { hp: 4200, sh: 3600, ar: 300, sp: 3.7, dmg: 1.5 } },
    Leviathan: { img: "Leviathan.png", w: 420, hp: 14000, sh: 9000, sp: 1.6, ai: "line", gun: { k: 0.8, n: 6, gap: 6, cd: 80, v: 12, cat: "laser", size: 5 }, tur: 6, board: true, fly: { hp: 9000, sh: 6000, ar: 400, sp: 3, dmg: 2.2 } },
  };
  const S = { boarded: null, hero: null, lost: 0, spawned: 0, boards: 0, ejects: 0, states: {}, healed: 0, shots: 0 };
  const mx = (o) => o.x + o.w / 2, my = (o) => o.y + o.h / 2, dist = (a, b) => Math.hypot(mx(a) - mx(b), my(a) - my(b)), edge = (e) => Math.min(e.w, e.h) * 0.45;
  const foes = () => enemies.filter(e => !e.dead && !e.isAlly);
  function reset() { allies.length = 0; if (S.boarded) restore(); S.boarded = null; S.hero = null; for (const k of ["lost", "spawned", "boards", "ejects", "healed", "shots"]) S[k] = 0; }
  function spawn(type, x, y, o) {
    const d = DEF[type]; if (!d) return null; o = o || {};
    const h = Math.round(d.w * ST.T.aspect), a = { type, shipName: type, _name: o.name || type.toUpperCase(), isAlly: true, x: x - d.w / 2, y: y - h / 2, w: d.w, h, hp: d.hp, maxHp: d.hp, shields: d.sh, maxShields: d.sh, armor: 100, maxArmor: 100, armorType: d.w > 150 ? "capital" : d.w > 70 ? "medium" : "light", img: getImage(d.img), color: "#7fd0ff",
      vx: 0, vy: 0, rotation: o.rot === undefined ? 0 : o.rot, spriteAngleOffset: Math.PI, maxSpeed: d.sp, speed: d.sp, dodge: 0, def: d, st: null, state: "ESCORT", th: Math.random() * T.think | 0, cd: 30 + Math.random() * 40, left: 0, foe: null, ph: Math.random() * 6.28, brk: 0, stay: o.stay, board: o.board !== undefined ? !!o.board : false, dk: 0, wait: !!o.wait, tc: [], slot: S.spawned, _lookT: 60 };
    for (let i = 0; i < (d.tur || 0); i++) a.tc.push(20 + i * 17);
    initShieldFaces(a); allies.push(a); S.spawned++; return a;
  }
  const provoke = (e) => { if (!(e._mad > frameCount)) FX.label(e.x + e.w / 2, e.y - 10, "NOW IT WANTS YOU", "#ffd24a", 10, 40); e._mad = frameCount + T.mad; };
  // who does this enemy shoot at? mostly you, sometimes a closer ally, and an ally that covers you pulls fire
  function foeOf(e) {
    if (!allies.length) return null; if (e._raid) { let h = null, hd = 1e9; for (const a of allies) if (a.def.civ && !a.dead && !a.docked) { const d = dist(a, e); if (d < hd) { hd = d; h = a; } } if (!h) return null; return e._mad > frameCount ? null : h; }      // they came for the civilians. Hit one and it comes for you, for a while
    if (e._foeT > frameCount && (!e._foe || !e._foe.dead)) return e._foe || null;
    e._foeT = frameCount + 80 + Math.random() * 60; let best = null, bd = Math.hypot(mx(player) - mx(e), my(player) - my(e)) * (ST.S.deadT > 0 ? 9 : 1);
    for (const a of allies) { if (a.dead || a.wait) continue; const d = dist(a, e) * (a.state === "COVER" ? T.tauntCover : 1 / T.focusAlly * (0.75 + Math.random() * 0.7)); if (d < bd) { bd = d; best = a; } }
    e._foe = best; return best;
  }
  function pickFoe(a, list) {
    const big = a.w > 95; let best = null, bs = 1e9; const mk = GN.S.mark && !GN.S.mark.dead ? GN.S.mark : null, boss = list.find(e => e._boss);
    if (mk && dist(a, mk) < T.chase) return { e: mk, focus: true };
    for (const e of list) {
      const d = dist(a, e); if (d > T.sight + e.w) continue; const small = e.w < 100; let s = d - e.w * 0.4 + (big === small ? 260 : 0) + (AIM.S.tgt === e ? -80 : 0);      // big guns look for big ships, fighters for fighters
      for (const o of allies) if (o !== a && o.foe === e && small) s += 170;            // spread out
      if (s < bs) { bs = s; best = e; }
    }
    if (boss && (!best || !best._escort) && dist(a, boss) < T.sight + boss.w && (big || Math.random() < 0.6)) return { e: boss, focus: true };
    return best ? { e: best, focus: false } : null;
  }
  function think(a) {
    if (a.down > 0) { a.state = "RETREAT"; a.foe = null; return; }
    const list = foes(), hf = a.hp / a.maxHp, pf = player.hp / Math.max(1, player.maxHp);
    if (a.def.ai === "medic") {
      let who = pf < 0.98 && !S.boarded || pf < 0.98 ? player : null, w = who ? pf * 0.8 : 1; for (const o of allies) { if (o === a || o.dead) continue; const f = o.hp / o.maxHp; if (f < w && f < 0.97) { w = f; who = o; } }
      a.pat = who; a.state = who ? "REPAIR" : "ESCORT"; a.foe = null; return;
    }
    if (a.state === "RETREAT" ? hf < T.back && list.length : hf < T.retreat && a.w < 260 && list.length) { a.state = "RETREAT"; a.foe = null; return; }
    if (!list.length) { a.state = "ESCORT"; a.foe = null; return; }
    if (pf < T.coverHull && !S.boarded && a.w > 60 && !(ST.S.deadT > 0)) { a.state = "COVER"; a.foe = list.reduce((b, e) => !b || dist(e, player) < dist(b, player) ? e : b, null); return; }
    const p = pickFoe(a, list); a.foe = p ? p.e : null; a.state = p ? (p.focus ? "FOCUS" : "ATTACK") : "ESCORT";
  }
  function goal(a) {                                             // where it wants to be, and how fast
    const px = mx(player), py = my(player), pr = player.rotation || 0, f = a.foe; if (a.leaving > 0) return [mx(a) - 900, my(a), 2.4];
    if (a.state === "REPAIR" && a.pat) { const q = a.pat, r = q.w * 0.5 + a.w * 0.5 + 46; a.ph += 0.008; return [mx(q) + Math.cos(a.ph) * r, my(q) + Math.sin(a.ph) * r, 1.15]; }
    if (a.state === "RETREAT") { let nx = 0, ny = 0; for (const e of foes()) { const d = Math.max(60, dist(a, e)); nx += (mx(a) - mx(e)) / d / d; ny += (my(a) - my(e)) / d / d; } const m = Math.hypot(nx, ny) || 1; return [px + nx / m * 260, py + ny / m * 260, 1.1]; }
    if (a.state === "COVER" && f) { const an = Math.atan2(my(f) - py, mx(f) - px) + (a.slot % 2 ? 0.45 : -0.45) * (allies.length > 1 ? 1 : 0); return [px + Math.cos(an) * (90 + a.w * 0.6), py + Math.sin(an) * (90 + a.w * 0.6), 1.4]; }
    if (f) {
      const fx = mx(f), fy = my(f), d = Math.hypot(fx - mx(a), fy - my(a)), ai = a.def.ai;
      if (ai === "pass") {                                       // straight in, off to the side, round again
        if (a.brk > 0) { a.brk--; return [mx(a) + Math.cos(a.bA) * 300, my(a) + Math.sin(a.bA) * 300, 1.25]; }
        if (d < edge(f) + 95) { a.brk = 34 + Math.random() * 26; a.bA = Math.atan2(a.vy, a.vx) + (Math.random() < 0.5 ? 0.7 : -0.7); }
        return [fx + (f.vx || 0) * 12, fy + (f.vy || 0) * 12, 1.1];
      }
      const R = ai === "orbit" ? edge(f) + 250 : edge(f) + 330 + a.w * 0.35; a.ph += (ai === "orbit" ? 0.013 : 0.004) * (a.slot % 2 ? 1 : -1); const base = Math.atan2(my(a) - fy, mx(a) - fx), want = base + (ai === "orbit" ? 0.5 : 0.22) * (a.slot % 2 ? 1 : -1); return [fx + Math.cos(want) * R, fy + Math.sin(want) * R, 1];
    }
    const row = (a.slot % 4), side = row % 2 ? 1 : -1, back = 100 + (row >> 1) * 90 + a.w * 0.4, off = 80 + (row >> 1) * 40 + a.w * 0.3; const mv = Math.hypot(player.vx, player.vy) > 1 ? Math.atan2(player.vy, player.vx) : pr;
    return [px - Math.cos(mv) * back - Math.sin(mv) * off * side, py - Math.sin(mv) * back + Math.cos(mv) * off * side, 1.2];
  }
  function shoot(a, ang, k, cat, v, size) {
    const w = GN.K.ws(); if (/^WINGMAN/.test(a._name)) k *= 0.6;      // they are always there, so they hit softer
    const x = mx(a) + Math.cos(ang) * a.w * 0.42, y = my(a) + Math.sin(ang) * a.w * 0.42; S.shots++;
    if (cat === "missile") { playerBullets.push({ x: x - 9, y: y - 4, w: 18, h: 8, vx: Math.cos(ang) * v * 0.6, vy: Math.sin(ang) * v * 0.6, damage: w.damage * k, category: "missile", missile: true, weaponSize: size, aoeRadius: 60, color: "#7dffb0", _gn: "missile", _allyShot: true, _ally: true, _bd: a.type === "Badger", _sp: v, _turn: 0.09, _tgt: a.foe, _age: 0, maxRange: 1600, distTraveled: 0 }); return; }
    const r = size > 4 ? 9 : 5; playerBullets.push({ x: x - r / 2, y: y - r / 2, w: r, h: r, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, damage: w.damage * k, category: cat, weaponSize: size, penetration: w.penetration * 0.7, color: "#7dffb0", maxRange: 900, distTraveled: 0, _ally: true, _bd: a.type === "Badger" });
  }
  function lead(a, f, v) { const d = dist(a, f), t = Math.min(40, d / v); return Math.atan2(my(f) + (f.vy || 0) * t - my(a), mx(f) + (f.vx || 0) * t - mx(a)); }
  function turrets(o, tc, n, k) {                                // small guns that pick their own target (capital ships, yours when you fly one)
    for (let i = 0; i < n; i++) { if (--tc[i] > 0) continue; let best = null, bd = 720; for (const e of enemies) { if (e.dead || e.isAlly) continue; const d = dist(o, e) - edge(e); if (d < bd) { bd = d; best = e; } } if (!best) { tc[i] = 20; continue; } tc[i] = 26 + Math.random() * 14; const an = lead(o, best, 15) + (Math.random() - 0.5) * 0.06, f = o.foe; o.foe = best; shoot(o, an, k, "laser", 15, 3); o.foe = f; }
  }
  function step(a) {
    if (a.scripted) return; if (a.run || a.def.ai === "run") { JOB.sail(a); return; }
    if (a.def.ai === "hold") { a.vx = a.vy = 0; if (a.hp <= 0 && !a.dead) lose(a); return; }
    if (a.wait) {                                                // parked until you come near (a level can leave ships waiting)
      if (a.board) { if (!S.boarded) dock(a); a.vx *= 0.95; a.vy *= 0.95; a.x += a.vx; a.y += a.vy; return; }      // an empty ship: it needs a pilot
      if (dist(a, player) < 420 + a.w * 0.5) { a.wait = false; FX.label(mx(a), a.y - 24, a._name + " JOINS", "#7dffb0", 14, 70); ST.buzz(20, "ally"); SND.play("check"); } else return;
    }
    if (--a.th <= 0) { a.th = T.think; const s0 = a.state; think(a); if (a.state !== s0) { a.stF = 60; S.states[a.state] = (S.states[a.state] || 0) + 1; } } if (a.stF > 0) a.stF--;
    if (a.foe && a.foe.dead) a.foe = null;
    const [gx, gy, k] = goal(a), dx = gx - mx(a), dy = gy - my(a), d = Math.hypot(dx, dy) || 1, top = a.maxSpeed * k * (d > 700 ? 1.6 : 1) * (a.dk > 0 ? 0.15 : 1), ease = Math.min(1, d / 120), acc = 0.075;
    a.vx += (dx / d * top * ease - a.vx) * acc; a.vy += (dy / d * top * ease - a.vy) * acc;
    for (const o of allies) if (o !== a && !o.dead) { const q = dist(a, o), m = (a.w + o.w) * 0.45; if (q < m) { a.vx += (mx(a) - mx(o)) / (q || 1) * 0.3; a.vy += (my(a) - my(o)) / (q || 1) * 0.3; } }
    a.x = Math.max(0, Math.min(window.quadW - a.w, a.x + a.vx)); a.y = Math.max(0, Math.min(window.quadH - a.h, a.y + a.vy));
    const g = a.def.gun, f = a.foe, sp = Math.hypot(a.vx, a.vy); let face = sp > 0.6 ? Math.atan2(a.vy, a.vx) : a.rotation;
    if (f && (a.def.ai !== "pass" || a.brk <= 0)) face = lead(a, f, g ? g.v : 12);
    a.rotation += Math.max(-1, Math.min(1, angleDelta(a.rotation, face))) * (a.w > 150 ? 0.045 : 0.13);
    if (g && !(a.dk > 0)) {
      if (a.left > 0) { if (--a.gt <= 0) { a.gt = g.gap; a.left--; if (f) shoot(a, lead(a, f, g.v) + (Math.random() - 0.5) * 0.07, g.k, g.cat, g.v, g.size); } }
      else if (--a.cd <= 0 && f && dist(a, f) - edge(f) < 820 && Math.abs(angleDelta(a.rotation, lead(a, f, g.v))) < 0.35) { a.left = g.n; a.gt = 0; a.cd = g.cd * (0.85 + Math.random() * 0.3); }
      if (a.def.tur) turrets(a, a.tc, a.def.tur, 0.13);
    }
    if (a.state === "REPAIR" && a.pat && dist(a, a.pat) < a.pat.w * 0.5 + a.w * 0.5 + 170) {
      const q = a.pat, n = q.maxHp * (q === player ? 0.0011 : 0.0014); if (q.hp < q.maxHp && !q.dead) { q.hp = Math.min(q.maxHp, q.hp + n); S.healed += n; a.beam = 4; } if (q !== player && q.shields < q.maxShields) q.shields = Math.min(q.maxShields, q.shields + q.maxShields * 0.001);
    }
    if (a.beam > 0) a.beam--; if (a._fix > 0) a._fix--;
    regenShieldFaces(a, 0.02); if (a.state === "RETREAT" || !foes().length) a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.0006);
    if (a.hp <= 0 && !a.dead) lose(a);
  }
  function lose(a) { if (a.def.tough) { a.hp = a.maxHp * 0.3; a.down = 540; a.vanguardActive = true; a.state = "RETREAT"; a.foe = null; ACT.bark("down"); FX.burst(mx(a), my(a), 14, 4, 24, 2.4, "#ff9a3c"); return; } a.dead = true; S.lost++; spawnDeathEffect({ x: a.x, y: a.y, w: a.w, h: a.h, type: a.w > 150 ? "Bulwark" : "Rouge" }); playExplosion(a.w > 150 ? 6 : 3); FX.label(mx(a), a.y - 14, a._name + " LOST", "#ff8a6a", 14, 70); ST.buzz(40, "allyLost"); }

  // ── Boarding ───────────────────────────────────────────────
  const KEEP = ["w", "h", "hp", "maxHp", "shields", "maxShields", "armor", "maxArmor", "armorType", "img", "maxSpeed", "speed", "accel", "handling", "weaponStats", "shieldFaces", "maxShieldFaces", "turnSpeed", "color"];
  function dock(a) {
    const near = dist(a, player) < a.w * 0.5 + 42 && !player.dead && !(ST.S.deadT > 0); if (!near) { a.dk = Math.max(0, a.dk - 2); return; }
    if (++a.dk >= T.dock) board(a);
  }
  function board(a) {
    if (S.boarded || !player || player.dead) return false; const f = a.def.fly; if (!f) return false; const cx = mx(a), cy = my(a), k = a.hp / a.maxHp;
    S.hero = {}; for (const p of KEEP) S.hero[p] = player[p]; S.boarded = a; S.boards++; S.tc = a.tc.slice(); a.dead = true; allies = allies.filter(o => o !== a); if (GN.S.hook) GN.releaseHook();
    player.w = a.w; player.h = a.h; player.maxHp = f.hp; player.hp = Math.max(f.hp * 0.35, f.hp * k); player.maxShields = f.sh; player.shields = f.sh * 0.9; player.maxArmor = player.armor = f.ar; player.armorType = "capital"; player.img = a.img;
    player.maxSpeed = player.speed = f.sp; const h = Object.assign({}, S.hero.handling, _H(0.9, 1.6)); player.handling = h; player.accel = player.maxSpeed * h.accelFrac; player.turnSpeed = 0.05; player.weaponStats = Object.assign({}, S.hero.weaponStats, { damage: S.hero.weaponStats.damage * f.dmg, penetration: S.hero.weaponStats.penetration * 1.6, size: 8 });
    initShieldFaces(player); player.x = cx - a.w / 2; player.y = cy - a.h / 2; player.rotation = a.rotation; player.vx = a.vx; player.vy = a.vy; player.dodgeIFrames = 40; ST.S.boostOn = false;
    FX.ring("ring", cx, cy, a.w * 0.4, a.w * 1.1, 22, "#7dffb0", 1, 4); FX.label(cx, a.y - 26, "YOU HAVE THE HELM", "#7dffb0", 17, 90); FX.shake("dodge", 3); ST.buzz(60, "board"); SND.play("perfect", { pitch: 0.7 });
    return true;
  }
  function restore() { if (!S.hero || !player) return; for (const p of KEEP) player[p] = S.hero[p]; S.hero = null; }
  function eject(blown) {
    const a = S.boarded; if (!a) return false; const cx = mx(player), cy = my(player), left = player.hp / player.maxHp, w0 = player.w, rot = player.rotation; restore(); S.boarded = null; S.ejects++;
    player.x = cx - player.w / 2; player.y = cy - player.h / 2; player.dodgeIFrames = T.ejectI; const an = GN.K.aimAngle() + Math.PI; player.vx = Math.cos(an) * player.maxSpeed * 1.6; player.vy = Math.sin(an) * player.maxSpeed * 1.6; if (player.hp <= 0) player.hp = player.maxHp * 0.5;
    if (blown) { spawnDeathEffect({ x: cx - w0 / 2, y: cy - w0 / 2, w: w0, h: w0, type: "Dominion" }); playExplosion(8); FX.shake("heavyFire", 8); FX.ring("ring", cx, cy, 20, 320, 26, "#ff9a4a", 1, 6);
      const w = GN.K.ws(); for (const e of enemies.slice()) if (!e.dead && Math.hypot(mx(e) - cx, my(e) - cy) - edge(e) < 320) GN.K.strike(e, mx(e), my(e), 0, w.damage * 9, w.penetration * 3, "ballistic", 8, "#ff9a4a", { _gn: "ray", _pop: true });
    } else { const b = spawn(a.type, cx, cy, { name: a._name, rot }); if (b) { b.hp = Math.max(1, b.maxHp * left); b.board = true; b.wait = true; b.dk = -150; } }
    FX.label(cx, cy - 40, blown ? "EJECTED" : "LEFT THE HELM", blown ? "#ff9a4a" : "#7dffb0", 17, 80); ST.buzz(80, "eject"); return true;
  }
  function update() {
    for (const a of allies.slice()) if (!a.dead) step(a);
    allies = allies.filter(a => !a.dead);
    if (S.boarded) turrets(player, S.tc, S.boarded.def.tur || 0, 0.12);
  }
  // for checkpoints: remember who was there, and bring them back
  const pack = () => allies.filter(a => !a.dead && !a._job).map(a => [a.type, mx(a), my(a), { name: a._name, board: a.board, wait: a.wait, stay: a.stay }, a.hp / a.maxHp]);
  function unpack(list) { allies.length = 0; for (const [t, x, y, o, h] of list || []) { const a = spawn(t, x, y, o); if (a) a.hp = Math.max(a.maxHp * 0.5, a.maxHp * h); } }

  function draw(c2) {
    c2.save();
    for (const a of allies) {
      if (a.dead) continue; const x = mx(a), y = my(a);
      if (a.state === "REPAIR" && a.beam > 0 && a.pat) { c2.strokeStyle = "#7dff8a"; c2.globalAlpha = 0.25 + 0.1 * Math.sin(frameCount * 0.4); c2.lineWidth = 7; c2.beginPath(); c2.moveTo(x, y); c2.lineTo(mx(a.pat), my(a.pat)); c2.stroke(); c2.globalAlpha = 0.8; c2.lineWidth = 1.6; c2.strokeStyle = "#eaffea"; c2.stroke(); }
      if (a._fix > 0) { c2.globalAlpha = 0.5; c2.strokeStyle = "#ff8a4a"; c2.lineWidth = 1.5; c2.setLineDash([3, 5]); c2.beginPath(); c2.moveTo(x, y); c2.lineTo(mx(player), my(player)); c2.stroke(); c2.setLineDash([]); }
      if (a.stF > 0 && a.state !== "ESCORT") { c2.globalAlpha = Math.min(1, a.stF / 20) * 0.9; c2.fillStyle = "#7dffb0"; c2.font = "bold 9px monospace"; c2.textAlign = "center"; c2.fillText(a.state, x, a.y - 30); }
      if (a.board && a.wait && !S.boarded) { const R = a.w * 0.5 + 42, k = Math.max(0, a.dk) / T.dock; c2.globalAlpha = 0.35 + 0.2 * Math.sin(frameCount * 0.1); c2.strokeStyle = "#7dffb0"; c2.lineWidth = 2; c2.setLineDash([14, 10]); c2.lineDashOffset = -frameCount * 0.6; c2.beginPath(); c2.arc(x, y, R, 0, 6.2832); c2.stroke(); c2.setLineDash([]); if (k > 0) { c2.globalAlpha = 0.95; c2.lineWidth = 5; c2.beginPath(); c2.arc(x, y, R, -1.5708, -1.5708 + 6.2832 * k); c2.stroke(); } c2.globalAlpha = 0.85; c2.fillStyle = "#7dffb0"; c2.font = "bold 11px monospace"; c2.textAlign = "center"; c2.fillText("FLY IN TO TAKE THE HELM", x, y + R + 16); }
    }
    c2.restore();
  }
  return { T, DEF, S, provoke, spawn, reset, update, foeOf, think, board, eject, pack, unpack, draw, step, lose };
})();
