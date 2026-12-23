// small.js - what the small ones do when you hit them right (V1.25.0). Module SML. Story Mode only. Same rules as react.js.
//
//   RAPTOR  killed by heat, a blade or something thrown, it does not fall apart: it keeps going, on fire, into whoever is ahead
//   ROUGE   its missile pods are charged while the rack winds up. A spark blows one, the hook takes it, and then the missiles in it are yours
//   HEALER  the green beam is a wire. A spark runs down it and burns the patient, a blade cuts it, and if you fly into it the medicine is for you
const SML = (function () {
  "use strict";
  const T = { life: 62, speed: 11, turn: 0.055, see: 620, R: 105, dmg: 3.2, missiles: 4, mute: 260, burn: 5, stun: 110, steal: 0.0016, near: 15 };
  const S = { fly: [], stole: 0 }, mx = (e) => e.x + e.w / 2, my = (e) => e.y + e.h / 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), say = (x, y, s, c, z, t) => FX.label(x, y, s, c, z || 13, t || 50), snd = (n, x, o) => SND.play(n, Object.assign({ x }, o));
  const reset = () => { S.fly.length = 0; S.stole = 0; };

  // ── Raptor ── kit.js asks before it takes a dead ship apart. true = this one is not done yet
  function wreck(e) {
    if (e.type !== "Raptor" || window.gameMode !== "story" || !e._rx || !["heat", "cut", "slam"].includes(e._rx.how) || S.fly.length > 9 || !e.img || !e.img.complete || !e.img.naturalWidth) return false;
    const p = KIT.body(e), v = Math.hypot(e.vx || 0, e.vy || 0), a = v > 1.5 ? Math.atan2(e.vy, e.vx) : e.rotation || 0; S.fly.push({ x: mx(e), y: my(e), a, v: Math.max(T.speed * 0.7, Math.min(T.speed, v * 1.6)), rot: (e.rotation || 0) + (e.spriteAngleOffset || 0), spin: (Math.random() < 0.5 ? -1 : 1) * 0.22, t: T.life, p, w: e.w, from: e }); say(mx(e), e.y - 8, "SPINNING OUT", "#ff9a3c", 11, 36); snd("flyby", mx(e), { volume: 0.6 }); return true;
  }
  function flyStep() {
    for (let i = S.fly.length - 1; i >= 0; i--) {
      const q = S.fly[i]; let t = null, bd = T.see; for (const e of enemies) { if (e.dead || e.isAlly || e._god) continue; const d = Math.hypot(mx(e) - q.x, my(e) - q.y) - e.w * 0.4; if (d < 12) { bd = -1; t = e; break; } if (d < bd && Math.abs(wrap(Math.atan2(my(e) - q.y, mx(e) - q.x) - q.a)) < 0.9) { bd = d; t = e; } }
      if (bd < 0 || --q.t <= 0 || !TER.clear(q.x, q.y, q.x + Math.cos(q.a) * q.v, q.y + Math.sin(q.a) * q.v)) { S.fly.splice(i, 1); if (bd < 0) { RX.note("spin", 70); say(q.x, q.y - 14, "RIGHT INTO THEM", "#ffb04a", 14); RX.blast(q.x, q.y, T.R, T.dmg); } else LOOK.explode(q.x, q.y, 70, 0, 0); continue; }
      if (t) q.a += Math.max(-T.turn, Math.min(T.turn, wrap(Math.atan2(my(t) - q.y, mx(t) - q.x) - q.a))); q.v = Math.min(T.speed, q.v + 0.25); q.x += Math.cos(q.a) * q.v; q.y += Math.sin(q.a) * q.v; q.rot += q.spin; if (frameCount % 2 === 0) FX.burst(q.x, q.y, 2, 1.6, 20, 3, frameCount % 4 ? "#ff7a2a" : "#ffd27a");
    }
  }

  // ── Rouge ── react.js: a pod came off while its rack was winding up
  function racked(e, d) { if (e.type === "Rouge" && d) { d._rack = T.missiles; _debrisArea -= d.w * d.h; d.w = Math.max(d.w, 40); d.h = Math.max(d.h, 40); _debrisArea += d.w * d.h; } }
  // and you let go of it: what is in it goes first
  function launch(d) {
    if (!(d._rack > 0)) return; const n = d._rack, x = mx(d), y = my(d), w = GN.K.ws(), a = Math.atan2(d.vy, d.vx); d._rack = 0; RX.note("rack", 100); say(x, y - 34, "ITS MISSILES, YOURS NOW", "#9cff8a", 14, 60); snd("foeMissile", x); FX.ring("ring", x, y, 6, 60, 12, "#ffb04a", 0.9, 3);
    for (let i = 0; i < n; i++) { const q = a + (i - (n - 1) / 2) * 0.42; playerBullets.push({ x: x - 7, y: y - 4, w: 14, h: 8, vx: Math.cos(q) * 7, vy: Math.sin(q) * 7, damage: w.damage * 1.4, category: "missile", weaponSize: 4, penetration: 8, missile: true, aoeRadius: 48, _msl: true, _small: true, _gn: "missile", _gm: 2, _ga: true, _tgt: d._at || null, _sp: 8, _turn: 0.1, color: "#ff7a5a", maxRange: 1500, distTraveled: 0, _isPlayerBullet: true }); }
  }

  // ── Healer ─────────────────────────────────────────────────
  const beam = (e) => { const m = e.type === "Healer" && !e.dead && !(e.stunTimer > 0) && e._fb && e._fb.mate; return m && !m.dead ? m : null; }, muted = (e) => { const b = e._fb; if (b.mute > 0) { b.mute--; b.mate = null; return true; } return false; };
  const off = (e, n) => { const b = e._fb; b.mute = T.mute; b.mate = null; e.stunTimer = Math.max(e.stunTimer || 0, n); };
  function backfire(e) { const m = beam(e); if (!m) return false; off(e, T.stun); for (const [w, c] of [[12, "#7fe7ff"], [4, "#ffffff"]]) beamFlashes.push({ x1: mx(e), y1: my(e), x2: mx(m), y2: my(m), life: 18, maxLife: 18, color: c, width: w }); GN.shock(e, 0.6); GN.shock(m, 0.8); const s = GN.S.src; GN.S.src = null; GN.K.strike(m, mx(m), my(m), 0, GN.K.ws().damage * T.burn, 40, "laser", 7, "#7fe7ff", { _gn: "ray", _rx: true }); GN.S.src = s; if (!m.dead && m.w < 400) m.stunTimer = Math.max(m.stunTimer || 0, 70); RX.note("meds", 110); say(mx(m), m.y - 14, "BAD MEDICINE", "#7fe7ff", 16, 64); snd("arc", mx(e)); addShake(3); return true; }
  function snip(e) { const m = beam(e); if (!m) return false; off(e, 60); RX.note("snip", 70); say((mx(e) + mx(m)) / 2, (my(e) + my(m)) / 2 - 10, "CUT OFF", "#9cff8a", 15); snd("clang", mx(e), { pitch: 1.3 }); return true; }
  // foes.js, before it heals: false = the patient gets nothing this step
  function heals(e, m) {
    if (player.dead || GN.K.segDist(mx(player), my(player), mx(e), my(e), mx(m), my(m)) > T.near + ST.hurtW() * 0.5) { e._fb.stolen = 0; return true; } const b = e._fb; b.stolen = (b.stolen || 0) + 1; player.hp = Math.min(player.maxHp, player.hp + player.maxHp * T.steal); S.stole++;
    if (b.stolen === 1) { RX.note("steal", 60); say(mx(player), player.y - 20, "STOLEN", "#7dff8a", 15); snd("catch", mx(player)); } if (frameCount % 5 === 0) FX.burst(mx(player), my(player), 2, 2, 14, 2, "#7dff8a"); return false;
  }
  // react.js: a spark hit the medic itself, or the line of a hitscan crossed the beam
  function hit(e, k) { if (k === "spark" && e.type === "Healer") backfire(e); }
  function lineHit(x1, y1, x2, y2) { for (const e of enemies) { const m = beam(e); if (!m) continue; const a = mx(e), b = my(e), c = mx(m) - a, d = my(m) - b, r = x2 - x1, s = y2 - y1, k = r * d - s * c; if (Math.abs(k) < 1e-6) continue; const t = ((a - x1) * d - (b - y1) * c) / k, u = ((a - x1) * s - (b - y1) * r) / k; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) backfire(e); } }
  function tick() { flyStep(); for (const w of SAW.list) { if (w.dead) continue; for (const e of enemies) { const m = beam(e); if (m && GN.K.segDist(GN.K.bcx(w), GN.K.bcy(w), mx(e), my(e), mx(m), my(m)) < w.r) snip(e); } } }
  function hint(e, k) { return beam(e) ? ["BEAM", "#7dff8a", k === "spark" || k === "cut"] : null; }

  function draw(c) { for (const q of S.fly) { c.save(); c.translate(q.x, q.y); c.globalCompositeOperation = "lighter"; LOOK.light(c, 0, 0, q.w * 0.8, "#ff7a2a", 0.7); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.rotate(q.rot); c.drawImage(q.p.cv, -q.p.dw / 2, -q.p.dh / 2, q.p.dw, q.p.dh); c.restore(); } }
  return { T, S, reset, wreck, racked, launch, beam, muted, backfire, snip, heals, hit, lineHit, tick, hint, draw };
})();
