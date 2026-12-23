// style.js - Story Mode style meter (rework step R4, V1.12.4). Module STY.
//
// A live meter with ranks D, C, B, A, S, SS, SSS and G. Skilful play feeds it, repeating yourself, standing
// still and getting hit drain it, and it decays all the time (faster the higher the rank), so it has to be fed.
// Holding a rank gives temporary boosts: damage, reload and cooling speed, momentum gain, dash recharge.
// Every number here is a placeholder to be tuned by feel.
//
// What feeds it: mode swaps (more for a mode you have not used lately), clean parries, parts shot off,
// kills (more for big ships), a hit from a different mode soon after an alt landed (a combo), a dodged
// overload blast, and momentum (a trickle while the flame is coloured).
// The level grade for style uses `earned`: every point ever fed, weighted a little by the rank it was fed at.
const STY = (function () {
  "use strict";

  const RANKS = [
    { n: "D",   at: 0,    c: "#8a97a6" },
    { n: "C",   at: 120,  c: "#9fe8ff" },
    { n: "B",   at: 300,  c: "#7dff8a" },
    { n: "A",   at: 560,  c: "#ffe14a" },
    { n: "S",   at: 900,  c: "#ff9a2e" },
    { n: "SS",  at: 1350, c: "#ff4d6e" },
    { n: "SSS", at: 1900, c: "#ff3df0" },
    { n: "G",   at: 2600, c: "#ffffff" },
  ];
  const T = {
    cap: 3000,
    decay: 4, decayPer: 6,            // points per second lost: decay + decayPer * rank
    stallFrac: 0.2, stallFrames: 60, stallMul: 2,   // below this fraction of top speed for this long, decay doubles
    hitFrac: 0.18, hitFlat: 30,       // taking damage: lose this fraction of the meter, plus this many points
    repWin: 360, repMin: 0.25,        // the same kind of action inside this many frames pays less each time
    rep: { swap: 0.30, parry: 0.20, part: 0.10, combo: 0.25, overload: 0.30, kill: 0.04, heart: 0.20, chain: 0.20, strip: 0.15, shock: 0.15, mark: 0.10, detonate: 0.20, hook: 0.15, crash: 0.25, ram: 0.18, graze: 0.12, rx_open: 0.12, rx_breach: 0.12, rx_arc: 0.3, rx_blast: 0.15, rx_bomb: 0.15, rx_rip: 0.15, rx_slam: 0.2, rx_arm: 0.05, rx_spin: 0.18, rx_rack: 0.15, rx_meds: 0.15, rx_snip: 0.2, rx_steal: 0.4, rx_pod: 0.12, rx_rocket: 0.08, rx_cut: 0.05, rx_tug: 0.05, rx_turn: 0.05, rx_short: 0.05, rx_live: 0.15, rx_bang: 0.15, rx_snap: 0.05, rx_blade: 0.15, rx_slip: 0.2, rx_eye: 0.05, rx_club: 0.12, rx_choke: 0.05, rx_heart: 0.05, rx_caught: 0.12, volley: 0.12, split: 0.2, slip: 0.25, kick: 0.25, bank: 0.25, live: 0.3, load: 0.3, ride: 0.3 },
    mom: 5,                           // points per second per momentum tier
    earnRank: 0.10,                   // earned points are worth this much more per rank held
    boost: { dmg: 0.04, rel: 0.06, mom: 0.08, dash: 0.07 },   // per rank above D, as a fraction
  };
  // THE S MOMENT (V1.14.1): reaching S lights the ship up for five seconds. Everything is stronger, and nothing can take the rank away until it is over.
  // It leaves you with some meter to spare, so one hit right after it does not cost you the rank either.
  T.aura = { len: 300, spare: 420, dmg: 1.25, rel: 1.3, mom: 1.3, dash: 1.6, spd: 1.12 };
  const SR = 4;
  const S = { aura: 0, auras: 0, on: false, meter: 0, rank: 0, peak: 0, earned: 0, f: 0, h: {}, last: "", lastPts: 0, pop: 0, popT: 0, stall: 0, feeds: 0, drains: 0 };

  const rankOf = (m) => { let r = 0; for (let i = 0; i < RANKS.length; i++) if (m >= RANKS[i].at) r = i; return r; };
  function reset(on) {
    S.on = on !== false; S.meter = 0; S.rank = 0; S.peak = 0; S.earned = 0; S.f = 0; S.h = {}; S.last = ""; S.lastPts = 0; S.pop = 0; S.popT = 0; S.stall = 0; S.feeds = 0; S.drains = 0; S.aura = 0; S.auras = 0;
  }
  function light() {
    S.aura = T.aura.len; S.auras++; if (typeof player === "undefined" || !player || window.gameMode !== "story") return; const x = player.x + player.w / 2, y = player.y + player.h / 2;
    FX.ring("ring", x, y, 8, 190, 26, "#bfe6ff", 0.95, 4); FX.ring("ring", x, y, 4, 110, 18, "#ffffff", 0.8, 2); FX.burst(x, y, 26, 6, 30, 2.4, "#bfe6ff"); FX.hitStop(4); addShake(4); SND.play("srank"); ST.buzz(60, "srank");
  }
  function setRank() {
    if (S.aura > 0) S.meter = Math.max(S.meter, RANKS[SR].at);
    const r = rankOf(S.meter);
    if (r !== S.rank) {
      const up = r > S.rank; if (up && S.rank < SR && r >= SR && !(S.aura > 0)) light(); S.rank = r; if (r > S.peak) S.peak = r;
      S.pop = r; S.popT = 50;
      if (up && typeof player !== "undefined" && player && typeof FX !== "undefined") { try { FX.label(player.x + player.w / 2, player.y - 14, RANKS[r].n, RANKS[r].c, 18, 50); } catch (e) {} }
      if (up && typeof ST !== "undefined") ST.buzz(14 + r * 4, "rank");
    }
  }
  function add(pts) {
    S.meter = Math.max(0, Math.min(T.cap, S.meter + pts));
    if (pts > 0) S.earned += pts * (1 + T.earnRank * S.rank);
    setRank();
  }
  // Feed one kind of action. Returns the points actually paid, after the repeat penalty.
  function feed(kind, base) {
    if (!S.on) return 0;
    const hist = (S.h[kind] || []).filter(t => S.f - t < T.repWin), n = hist.length;
    const k = Math.max(T.repMin, 1 - (T.rep[kind] === undefined ? 0.2 : T.rep[kind]) * n);
    hist.push(S.f); S.h[kind] = hist;
    const pts = base * k; if (typeof HUD !== "undefined") HUD.event(kind, pts); S.last = kind; S.lastPts = pts; S.feeds++;
    add(pts); return pts;
  }
  function onHit(lost) {   // the player took damage
    if (!S.on || !(lost > 0)) return;
    S.meter = Math.max(0, S.meter * (1 - T.hitFrac) - T.hitFlat); S.drains++; setRank();
  }
  function onKill(e) {
    if (!S.on) return;
    const sz = (typeof ENEMIES !== "undefined" && ENEMIES[e.type] && ENEMIES[e.type].size) || 1;
    feed("kill", Math.min(250, 18 + 14 * sz));
  }
  // Called once per logic step.
  function tick() {
    if (!S.on || typeof player === "undefined" || !player) return;
    S.f++; if (S.popT > 0) S.popT--;
    const f = Math.hypot(player.vx || 0, player.vy || 0) / Math.max(0.01, player.maxSpeed || 1);
    S.stall = f < T.stallFrac ? S.stall + 1 : 0;
    const stalling = S.stall > T.stallFrames;
    const per = (T.decay + T.decayPer * S.rank) / 60 * (stalling ? T.stallMul : 1);
    const tier = (typeof ST !== "undefined" && ST.S) ? ST.S.tier : 0;
    if (tier > 0) add(tier * T.mom / 60);
    if (S.aura > 0) { if (--S.aura === 0) S.meter = Math.max(S.meter, RANKS[SR].at + T.aura.spare); } else S.meter = Math.max(0, S.meter - per);
    setRank();
  }
  // Boost multipliers from the rank held right now. k is "dmg", "rel", "mom" or "dash".
  function mul(k) { return S.on ? (1 + (T.boost[k] || 0) * S.rank) * (S.aura > 0 ? T.aura[k] : 1) : 1; }

  const drawHUD = (c2) => HUD.style(c2);

  function info() { return { meter: S.meter, rank: S.rank, rankName: RANKS[S.rank].n, peak: S.peak, earned: S.earned, last: S.last, lastPts: S.lastPts, feeds: S.feeds, drains: S.drains, f: S.f, on: S.on }; }
  // The level checkpoint puts the earned score back, but the live meter is not kept (a death costs it).
  function restore(earned) { S.earned = earned; S.meter = 0; S.rank = 0; S.h = {}; S.stall = 0; S.popT = 0; S.aura = 0; }

  return { RANKS, T, S, reset, feed, add, onHit, onKill, tick, mul, drawHUD, info, restore, rankOf };
})();
