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
    rep: { swap: 0.30, parry: 0.20, part: 0.10, combo: 0.25, overload: 0.30, kill: 0.04, heart: 0.20, chain: 0.20, strip: 0.15, shock: 0.15, mark: 0.10, detonate: 0.20, hook: 0.15, crash: 0.25, ram: 0.18, graze: 0.12, pop0: 0.3, pop1: 0.3, pop2: 0.3, pop3: 0.3, pop4: 0.3, pop5: 0.3, volley: 0.12, split: 0.2, slip: 0.25, kick: 0.25, bank: 0.25, live: 0.3, load: 0.3, ride: 0.3 },
    mom: 5,                           // points per second per momentum tier
    earnRank: 0.10,                   // earned points are worth this much more per rank held
    boost: { dmg: 0.04, rel: 0.06, mom: 0.08, dash: 0.07 },   // per rank above D, as a fraction
  };
  const S = { on: false, meter: 0, rank: 0, peak: 0, earned: 0, f: 0, h: {}, last: "", lastPts: 0, pop: 0, popT: 0, stall: 0, feeds: 0, drains: 0 };

  const rankOf = (m) => { let r = 0; for (let i = 0; i < RANKS.length; i++) if (m >= RANKS[i].at) r = i; return r; };
  function reset(on) {
    S.on = on !== false; S.meter = 0; S.rank = 0; S.peak = 0; S.earned = 0; S.f = 0; S.h = {}; S.last = ""; S.lastPts = 0; S.pop = 0; S.popT = 0; S.stall = 0; S.feeds = 0; S.drains = 0;
  }
  function setRank() {
    const r = rankOf(S.meter);
    if (r !== S.rank) {
      const up = r > S.rank; S.rank = r; if (r > S.peak) S.peak = r;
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
    const pts = base * k; S.last = kind; S.lastPts = pts; S.feeds++;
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
    S.meter = Math.max(0, S.meter - per); setRank();
  }
  // Boost multipliers from the rank held right now. k is "dmg", "rel", "mom" or "dash".
  function mul(k) { return S.on ? 1 + T.boost[k] * S.rank : 1; }

  // ── HUD ────────────────────────────────────────────────────
  function drawHUD(c2) {
    if (!S.on) return;
    const r = RANKS[S.rank], nx = RANKS[S.rank + 1], x = 10, y = 56;
    c2.save(); c2.textAlign = "left";
    c2.fillStyle = "rgba(0,0,0,0.45)"; c2.fillRect(x - 4, y - 4, 150, 54);
    const pop = S.popT > 0 ? 1 + 0.35 * (S.popT / 50) : 1;
    c2.font = "bold " + Math.round(30 * pop) + "px monospace"; c2.fillStyle = r.c; c2.fillText(r.n, x, y + 24);
    const bx = x + 62, bw = 78, f = nx ? (S.meter - r.at) / (nx.at - r.at) : 1;
    c2.fillStyle = "rgba(255,255,255,0.12)"; c2.fillRect(bx, y + 10, bw, 7); c2.fillStyle = r.c; c2.fillRect(bx, y + 10, bw * Math.max(0, Math.min(1, f)), 7);
    c2.font = "8px monospace"; c2.fillStyle = "#8fa4b8"; c2.fillText("STYLE", bx, y + 7);
    if (S.rank > 0) {
      c2.fillStyle = r.c; c2.font = "bold 8px monospace";
      c2.fillText("DMG +" + Math.round(T.boost.dmg * S.rank * 100) + "%", x, y + 36);
      c2.fillText("RLD +" + Math.round(T.boost.rel * S.rank * 100) + "%  DASH +" + Math.round(T.boost.dash * S.rank * 100) + "%", x, y + 46);
    } else { c2.fillStyle = "#6a7a8a"; c2.font = "8px monospace"; c2.fillText("keep it moving", x, y + 40); }
    c2.restore();
  }

  function info() { return { meter: S.meter, rank: S.rank, rankName: RANKS[S.rank].n, peak: S.peak, earned: S.earned, last: S.last, lastPts: S.lastPts, feeds: S.feeds, drains: S.drains, f: S.f, on: S.on }; }
  // The level checkpoint puts the earned score back, but the live meter is not kept (a death costs it).
  function restore(earned) { S.earned = earned; S.meter = 0; S.rank = 0; S.h = {}; S.stall = 0; S.popT = 0; }

  return { RANKS, T, S, reset, feed, add, onHit, onKill, tick, mul, drawHUD, info, restore, rankOf };
})();
