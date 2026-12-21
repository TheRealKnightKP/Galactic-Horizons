// guns.js - Story Mode gun system (rework step R2, V1.12.2). Module GN.
//
// One rotary gun with four modes. Every mode has a primary (fire) and an alt (right click / ALT button).
// The four modes below are PLACEHOLDERS: each one is a row of data in MODES, and its `kind` names a
// behaviour in FIRE / the charge code. To swap a gun, edit its row (or point it at another kind).
//   - heat modes (Precision, Utility) share one heat bar and lock out at 100
//   - Burst has a magazine that reloads on its own; tap fire in the green zone for a perfect reload
//   - Missile has a count that recharges
// R4: Burst's primary is now each hero's own old cannon (Comet single, Vengeance and Retribution a delayed double),
// Utility's rapid fire overloads if you keep firing after an overheat, and Vengeance fires red rounds in every mode.
// Also here: the parry (a short tap that reflects shots back), and the weak-point reveal near the crosshair.
const GN = (function () {
  "use strict";

  // ── Data ───────────────────────────────────────────────────
  // dmg and pen are multiples of the hero's own weapon (weaponStats.damage / .penetration), so a bigger
  // hero hits harder with the same gun. Missiles scale off the hero's missile tier instead.
  const MODES = [
    { id: "precision", name: "PRECISION", short: "PRC", color: "#7fe7ff", res: "heat",
      prim: { kind: "hitscan", dmg: 2.0, pen: 2.0, cat: "ballistic", interval: 26, heat: 14, miss: 16, range: 1100 },
      alt:  { kind: "charge", frames: 40, dmg: 6.0, pen: 3.0, cat: "ballistic", heat: 40, range: 1400 } },
    { id: "burst", name: "BURST", short: "BST", color: "#ffb84a", res: "mag",
      prim: { kind: "cannon", interval: 30, cost: 1 },
      alt:  { kind: "blast", dmg: 3.5, pen: 1.0, cat: "laser", interval: 8, aoe: 130, speed: 8, cost: 0, range: 200 } },   // the ball: its own button, no cooldown to speak of, three at a time
    { id: "missile", name: "MISSILE", short: "MSL", color: "#ff7a5a", res: "missiles",
      prim: { kind: "missile", dmgMul: 0.5, aoe: 60, interval: 40, speedMul: 1.0, turn: 0.06, cost: 1, lockR: 220 },
      alt:  { kind: "mark", tap: true, interval: 10 } },                                     // tap an enemy to mark it, tap again to set everything off
    { id: "utility", name: "UTILITY", short: "UTL", color: "#9cff8a", res: "heat",
      prim: { kind: "rapid", dmg: 0.147, pen: 0.2, cat: "laser", interval: 5, heat: 4.0, spread: 0.03, speed: 14, range: 520 },
      alt:  { kind: "hook", tap: true, interval: 10 } },                                      // tap an enemy, part, debris or missile to hook it, tap again to let go
  ];
  // Per hero: fire-rate multiplier, magazine, missile count, parry window (frames), reload length
  const HERO = {
    Comet:       { rof: 1.15, mag: 6, miss: 8,  parry: 14, reload: 78 },
    Vengeance:   { rof: 1.00, mag: 6, miss: 8,  parry: 14, reload: 78 },
    Retribution: { rof: 0.88, mag: 8, miss: 12, parry: 20, reload: 84 },
  };
  // R4b combo rules. ball = how long a stuck Blast ball lasts (frames), elec = how long electric keeps a shield down,
  // bonus = extra damage per ball a hitscan passes through, aoe = blast size multiplier, heal = share of max hull per ball in a landed chain
  const COMBO = {
    Comet:       { ball: 480, elec: 300, bonus: 0.50, aoe: 1.0, heal: 0 },
    Vengeance:   { ball: 360, elec: 210, bonus: 0.50, aoe: 1.0, heal: 0.02 },
    Retribution: { ball: 300, elec: 210, bonus: 0.75, aoe: 1.3, heal: 0 },
  };
  const cb = () => COMBO[currentShipName] || COMBO.Comet;
  const T = {
    ball: { max: 3, r: 24, grab: 110, orbitMax: 4, orbitR: 36, orbitW: 0.11, chain: 520, reach: 1000, cd: 12, bullets: 10, bulletR: 28, bulletW: 0.24, bulletGrab: 46 },   // cd = frames between balls (0.2 s, not changed by hero or style)   // r = how close a ray must pass to count, grab = where missiles get caught
    strip: 5,                                         // the Charge shot strips armor this many times faster
    holdCharge: 12,                                   // Precision: hold fire this many frames and the shot becomes the charge
    elecTap: 0.3,                                     // an uncharged hitscan shocks for this share of the hero's electric time (the charge shot: all of it)
    mark: { life: 600, ballSpeed: 7, pad: 26 },       // the mark: how long it lasts, how fast balls fly to it, how forgiving a tap is
    hook: { heavyRatio: 4, speed: 40, swingDrag: 0.998, range: 900, minL: 70, maxL: 760, life: 1500, boostHeavy: 1.9, boostMissile: 2.6, gain: 1.035, crashMin: 3.5, crashDmg: 0.35, crashGap: 25, pad: 30,
            wHeavy: [1, 0], wMissile: [1, 0.12], wLight: [0.06, 1], wBall: [0, 1] },   // [you, it]: how much of the rope's work each side does
    heat: { max: 100, cool: 0.85, delay: 18, lockMin: 70, resume: 60 },
    swapDelay: 8,                                    // frames before the gun fires after a swap
    reload: { a: 0.42, b: 0.64, missPenalty: 15 },   // the green zone, as a fraction of the reload
    missRegen: 150,                                  // frames per missile
    parry: { arc: 65 * Math.PI / 180, reach: 1.6, reachAdd: 22, dmgMul: 2, speedMul: 1.5, minSpeed: 9,
             momentum: 25, cool: 30, recoverHit: 4, recoverWhiff: 24, exposeMul: 1.5,
             perfect: 5, perfSpeed: 1.5, perfDmg: 2, perfMom: 25 },     // perfect = the first 5 frames of the window: faster, 2x harder, more momentum
    heal: { crash: 0.10, parry: 0.03, perfect: 0.07 },          // share of max hull: a ship killed by a hook crash, a clean parry, a perfect parry
    mend: { drain: 0.8, rate: 0.004, slow: 0.3 },               // hold: burns this much momentum a frame, each point heals this share of max hull; you crawl at 30% speed and can do nothing else
    msl: { seek: 700, loiterGap: 55, loiterW: 0.06, loiterMax: 8, loiterLife: 900, ocDmg: 0.6, ocAoe: 0.25, ocMax: 3, ocGrab: 16, chainR: 110, chainMul: 0.6, shot: 14, crashBonus: 0.25, crashCap: 3 },
                                                                // a missile not fired at a lock circles the nearest enemy (8 per enemy); utility bullets overcharge it (up to 3x), a hitscan or a burst shell sets it off and its neighbours too, a hook crash sets the whole swarm off as one
    wreck: { min: 3, minSpeed: 3, dmg: 0.35, gap: 18 },         // a moving ball with this many utility bullets round it hurts what it touches
    steer: { speed: 9, ease: 0.22, turn: 0.12 },                // a hooked missile or ball follows the crosshair
    launch: { speed: 12, fly: 70, dmg: 0.5, aoe: 0.4 },         // a parried ball: how fast, how long, how much stronger
    surge: { cost: 40, cd: 90 },                                // tap: reload, vent all heat and get a dash charge back
    fling: { stun: 50, drag: 0.992, minSpeed: 3.5 },            // what you let go of keeps flying and stays a weapon for this long
    reveal: { margin: 70, fadeIn: 0.12, fadeOut: 0.08 },
    // Utility overload: keep the trigger down after an overheat and the ship flashes red three times, then goes off.
    over: { start: 24, flash: 16, flashes: 3, radius: 230, dmgDodged: 7, dmgHit: 3, selfFrac: 0.30, lock: 240, decay: 2, hugeR: 1.6, hugeDmg: 2.0 },
    combo: { window: 180 },                            // frames after an alt lands in which a different mode can cash it in
    fresh: 240,                                        // frames a mode must sit unused for a swap to it to count as fresh
  };
  const S = {
    mode: 0, swaps: 0, cds: [0, 0, 0, 0], swapCd: 0, fireHeld: false, altHeld: false,
    heat: 0, heatDelay: 0, lock: false, lockT: 0, shots: 0,
    charge: 0, chargeReady: false, fireHold: 0, ballReq: false, mend: false, surgeCd: 0, surges: 0, heals: 0, healed: 0, perfects: 0, flung: [], parryW: 0, mark: null, markNode: null, hook: null, pops: 0, swarms: 0, launches: 0, wrecks: 0, ocs: 0, crashes: 0, marks: 0, detonations: 0, hooks: 0, pops: 0, swarms: 0, launches: 0, wrecks: 0, ocs: 0,
    mag: 6, magMax: 6, reloadT: 0, reloadLen: 78, reloadTried: false, buff: 0, perfects: 0, reloadMisses: 0,
    miss: 8, missMax: 8, missT: 0,
    parryT: 0, parryRec: 0, parryRecMax: 0, parryHit: 0, parried: 0, parries: 0, whiffs: 0, exposed: 0,
    flash: 0, hero: "Comet", last: "",
    pend: [], over: 0, overBoom: 0, overDodged: false, usedAt: [-9999, -9999, -9999, -9999], src: null, altHit: null, combos: 0, overloads: 0, chains: 0, shocks: 0,
  };

  // ── Small helpers ──────────────────────────────────────────
  const hero = () => HERO[currentShipName] || HERO.Comet;
  // the hero's weapon, with the style-rank damage boost folded in
  const ws = () => {
    const w = (player && player.weaponStats) || { damage: 70, penetration: 60, size: 5 };
    const k = typeof STY !== "undefined" ? STY.mul("dmg") : 1;
    return k === 1 ? w : Object.assign({}, w, { damage: w.damage * k });
  };
  const isVeng = () => currentShipName === "Vengeance";
  const RED = "#ff2a3a";
  const shotCol = (c) => isVeng() ? RED : c;                      // Vengeance fires red in every mode
  const vx = (o) => isVeng() ? Object.assign(o || {}, { vengeanceShot: true }) : o;   // red rounds are the ones that heal it
  const pc = () => ({ x: player.x + player.w / 2, y: player.y + player.h / 2 });
  const buzz = (ms, tag) => { if (typeof ST !== "undefined") ST.buzz(ms, tag); };
  const shotFx = (cat) => { try { playShootSound(cat, true); } catch (e) {} };
  function aimAngle() {
    const c = pc(), dx = aimCursor.x - c.x, dy = aimCursor.y - c.y;
    return Math.hypot(dx, dy) < 6 ? (player.rotation || 0) : Math.atan2(dy, dx);
  }
  function viewDiag() { return Math.hypot(window.viewW || GAME_W, window.viewH || GAME_H); }
  const mode = () => MODES[S.mode];

  // ── Lifecycle ──────────────────────────────────────────────
  function reset(keepMode) {
    const h = hero();
    S.hero = currentShipName;
    if (!keepMode) { S.mode = 0; S.swaps = 0; S.perfects = 0; S.reloadMisses = 0; S.parries = 0; S.whiffs = 0; S.parried = 0; S.exposed = 0; S.shots = 0; }
    W.open = false; W.sel = -1; W.ptr = null;
    S.mend = false; S.pops = 0; S.swarms = 0; S.launches = 0; S.wrecks = 0; S.ocs = 0; S.surgeCd = 0; S.crashKills = 0; S.surges = 0; S.heals = 0; S.healed = 0; S.perfects = 0; S.flung = []; S.cds = [0, 0, 0, 0]; S.swapCd = 0; S.ballCd = 0; S.ballReq = false; S.mark = null; S.hook = null; S.fireHold = 0; S.fireHeld = false; S.altHeld = false;
    S.heat = 0; S.heatDelay = 0; S.lock = false; S.lockT = 0;
    S.charge = 0; S.chargeReady = false;
    S.magMax = S.mag = h.mag; S.reloadT = 0; S.reloadLen = h.reload; S.reloadTried = false; S.buff = 0;
    S.missMax = S.miss = h.miss; S.missT = 0;
    S.parryT = 0; S.parryRec = 0; S.parryRecMax = 0; S.parryHit = 0;
    S.flash = 0; S.last = ""; S.pend = []; S.over = 0; S.overBoom = 0; S.src = null; S.altHit = null;
    if (typeof enemies !== "undefined") for (const e of enemies) e._revA = 0;
  }

  // ── Mode swap ──────────────────────────────────────────────
  function pick(i) {
    if (!player || player.dead || i < 0 || i >= MODES.length || i === S.mode) return false;
    const idle = frameCount - S.usedAt[i];
    S.mode = i; S.swaps++; S.last = "swap";
    cancelCharge(); S.swapCd = T.swapDelay; S.flash = 14;
    if (typeof STY !== "undefined") STY.feed("swap", idle > T.fresh ? 55 : 30);
    const c = pc(), m = MODES[i];
    FX.ring("ring", c.x, c.y, player.w * 0.5, player.w * 1.4, 12, m.color, 0.9, 2);
    FX.label(c.x, c.y - player.h - 8, m.name, m.color, 12, 40);
    buzz(8, "swap");
    return true;
  }
  function swap(dir) { if (S.mend) return false; return pick((S.mode + (dir || 1) + MODES.length) % MODES.length); }

  // ── Weapon wheel ───────────────────────────────────────────
  // Hold the swap control (Q, pad Y, or the touch button) and a wheel opens where the pointer is. Drag toward a slice
  // (up, right, down, left = modes 1..4) and let go to switch. A quick tap with no drag still cycles to the next mode.
  const W = { open: false, ax: 0, ay: 0, sel: -1, t: 0, ptr: null, seen: false };
  const WHEEL = { rOut: 76, rIn: 24, dead: 22, tap: 14 };
  function wheelPtr(x, y) { W.ptr = x == null ? null : { x, y }; }              // touch feeds its finger position here
  function wheelPos() { return W.ptr || (typeof ST !== "undefined" && !(typeof IS_MOBILE !== "undefined" && IS_MOBILE) ? { x: ST.m.x, y: ST.m.y } : null); }
  function wheelTick() {
    const down = window.gameMode === "story" && !S.mend && Input.held("swapMode"), p = wheelPos();
    if (down && !W.open) { W.open = true; W.seen = true; W.t = 0; W.sel = -1; W.ax = p ? p.x : GAME_W / 2; W.ay = p ? p.y : GAME_H / 2;  }
    if (W.open && down) {
      W.t++;
      if (p) { const dx = p.x - W.ax, dy = p.y - W.ay; W.sel = Math.hypot(dx, dy) < WHEEL.dead ? -1 : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy < 0 ? 0 : 2); }
    } else if (W.open) {
      W.open = false;
      if (W.sel >= 0) pick(W.sel); else if (W.t <= WHEEL.tap) swap(1);
      W.sel = -1; W.ptr = null;
    }
  }
  function _icon(c, id, x, y, r, col) {
    c.save(); c.translate(x, y); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2; c.lineCap = "round"; c.lineJoin = "round";
    if (id === "precision") {                                                   // scope: ring, four ticks, centre dot
      c.beginPath(); c.arc(0, 0, r * 0.55, 0, 6.2832); c.stroke();
      c.beginPath(); for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { c.moveTo(a * r * 0.4, b * r * 0.4); c.lineTo(a * r * 1.05, b * r * 1.05); } c.stroke();
      c.beginPath(); c.arc(0, 0, 1.8, 0, 6.2832); c.fill();
    } else if (id === "burst") {                                                // cannon shell with a trail
      c.beginPath(); c.moveTo(0, -r); c.quadraticCurveTo(r * 0.55, -r * 0.45, r * 0.45, r * 0.2); c.lineTo(-r * 0.45, r * 0.2); c.quadraticCurveTo(-r * 0.55, -r * 0.45, 0, -r); c.closePath(); c.fill();
      c.globalAlpha = 0.6; c.beginPath(); c.moveTo(-r * 0.3, r * 0.5); c.lineTo(-r * 0.3, r * 0.9); c.moveTo(r * 0.3, r * 0.5); c.lineTo(r * 0.3, r * 0.9); c.stroke();
    } else if (id === "missile") {                                              // missile with fins and flame
      c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.3, -r * 0.45); c.lineTo(r * 0.3, r * 0.4); c.lineTo(-r * 0.3, r * 0.4); c.lineTo(-r * 0.3, -r * 0.45); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(r * 0.3, r * 0.1); c.lineTo(r * 0.65, r * 0.6); c.lineTo(r * 0.3, r * 0.4); c.moveTo(-r * 0.3, r * 0.1); c.lineTo(-r * 0.65, r * 0.6); c.lineTo(-r * 0.3, r * 0.4); c.stroke();
      c.globalAlpha = 0.7; c.beginPath(); c.moveTo(0, r * 0.55); c.lineTo(0, r * 1.0); c.stroke();
    } else {                                                                    // utility: rapid fire, three stacked chevrons
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-r * 0.6, r * 0.2 + i * r * 0.55); c.lineTo(0, -r * 0.3 + i * r * 0.55); c.lineTo(r * 0.6, r * 0.2 + i * r * 0.55); c.stroke(); }
    }
    c.restore();
  }
  function drawWheel(c2) {
    if (!W.open) return;
    const R = WHEEL.rOut, cx = Math.max(R + 14, Math.min(GAME_W - R - 14, W.ax)), cy = Math.max(R + 14, Math.min(GAME_H - R - 14, W.ay));
    const fade = Math.min(1, W.t / 5), h = W.sel >= 0 ? W.sel : S.mode;
    c2.save(); c2.globalAlpha = fade; c2.textAlign = "center";
    c2.fillStyle = "rgba(4,10,18,0.55)"; c2.beginPath(); c2.arc(cx, cy, R + 6, 0, 6.2832); c2.fill();
    const mid = [-Math.PI / 2, 0, Math.PI / 2, Math.PI], gap = 0.07;
    for (let i = 0; i < MODES.length; i++) {
      const m = MODES[i], on = i === W.sel, cur = i === S.mode, ro = R + (on ? 7 : 0), a0 = mid[i] - Math.PI / 4 + gap, a1 = mid[i] + Math.PI / 4 - gap;
      c2.beginPath(); c2.arc(cx, cy, ro, a0, a1); c2.arc(cx, cy, WHEEL.rIn, a1, a0, true); c2.closePath();
      c2.fillStyle = m.color; c2.globalAlpha = fade * (on ? 0.8 : 0.2); c2.fill();
      c2.globalAlpha = fade; c2.strokeStyle = cur ? "#ffffff" : m.color; c2.lineWidth = cur ? 2.5 : 1.2; c2.stroke();
      const ir = (ro + WHEEL.rIn) / 2 + 2; _icon(c2, m.id, cx + Math.cos(mid[i]) * ir, cy + Math.sin(mid[i]) * ir, on ? 15 : 12, on ? "#06121c" : m.color);
      c2.fillStyle = on ? "#06121c" : "#cfe0ee"; c2.font = "bold 8px monospace"; c2.fillText((i + 1) + "", cx + Math.cos(mid[i]) * (ro - 8), cy + Math.sin(mid[i]) * (ro - 8) + 3);
    }
    const hm = MODES[h];
    c2.fillStyle = hm.color; c2.font = "bold 10px monospace"; c2.fillText(hm.short, cx, cy + 1);
    c2.fillStyle = "#cfe0ee"; c2.font = "bold 11px monospace"; c2.fillText(hm.name, cx, cy + R + 22);
    c2.restore();
  }

  // ── Resources ──────────────────────────────────────────────
  function addHeat(n) {
    S.heat = Math.min(T.heat.max, S.heat + n); S.heatDelay = T.heat.delay;
    if (S.heat >= T.heat.max && !S.lock) {
      S.lock = true; S.lockT = T.heat.lockMin; cancelCharge();
      const c = pc(); FX.label(c.x, c.y - player.h - 8, "OVERHEAT", "#ff5a3a", 13, 50);
      try { FX.overheat(player); } catch (e) {} buzz(60, "overheat");
    }
  }
  function cool(n) { S.heat = Math.max(0, S.heat - n); }
  function tickResources() {
    for (let i = 0; i < S.cds.length; i++) if (S.cds[i] > 0) S.cds[i]--;   // every mode keeps its own cooldown, so a swap can follow a shot at once
    if (S.swapCd > 0) S.swapCd--;
    if (S.flash > 0) S.flash--;
    // heat
    const rk = typeof STY !== "undefined" ? STY.mul("rel") : 1;
    if (S.heatDelay > 0) S.heatDelay--; else cool(T.heat.cool * rk);
    if (S.lock) { if (S.lockT > 0) S.lockT--; if (S.lockT <= 0 && S.heat <= T.heat.resume) S.lock = false; }
    // magazine: reloads by itself the moment it is empty
    if (S.reloadT > 0) {
      S.rAcc = (S.rAcc || 0) + (rk - 1); const extra = S.rAcc >= 1 ? (S.rAcc -= 1, 1) : 0;   // a style rank reloads a little faster
      S.reloadT = Math.max(0, S.reloadT - 1 - extra); if (S.reloadT === 0) { S.mag = S.magMax; S.reloadTried = false; }
    }
    else if (S.mag <= 0) { S.reloadT = S.reloadLen; S.reloadTried = false; }
    // missiles recharge one at a time
    if (S.miss < S.missMax) { if (++S.missT >= T.missRegen) { S.miss++; S.missT = 0; } } else S.missT = 0;
  }
  function reloadFrac() { return S.reloadT > 0 ? 1 - S.reloadT / S.reloadLen : 0; }
  function reloadTap() {                              // fire pressed while the magazine reloads
    if (S.reloadT <= 0 || S.reloadTried) return;
    S.reloadTried = true;
    const f = reloadFrac(), c = pc();
    if (f >= T.reload.a && f <= T.reload.b) {         // perfect: done now, and the next magazine hits 20% harder
      S.reloadT = 0; S.mag = S.magMax; S.buff = S.magMax; S.perfects++; S.last = "perfect";
      FX.ring("ring", c.x, c.y, player.w * 0.4, player.w * 1.8, 14, "#7dff8a", 0.95, 2.5);
      FX.label(c.x, c.y - player.h - 8, "PERFECT", "#7dff8a", 13, 45); buzz(20, "reload");
    } else {
      S.reloadT += T.reload.missPenalty; S.reloadMisses++; S.last = "reloadMiss";
      FX.label(c.x, c.y - player.h - 8, "MISSED", "#ff8a6a", 11, 35); buzz(10, "reloadMiss");
    }
  }

  // ── Rays (Precision) ───────────────────────────────────────
  // Every enemy the ray crosses, nearest first. A ray that passes through a weak point strikes the weak
  // point itself, whatever is in front of it; otherwise it strikes where it enters the hull.
  function castRay(ox, oy, ang, range) {
    const cos = Math.cos(ang), sin = Math.sin(ang), hits = [];
    for (const e of enemies) {
      if (e.dead) continue;
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2, dx = cx - ox, dy = cy - oy;
      const proj = dx * cos + dy * sin, perp = Math.abs(-dx * sin + dy * cos);
      const r = Math.min(e.w, e.h) * 0.45 + 3;
      let tEnter = -1;
      if (perp <= r && proj > -r) tEnter = Math.max(0, proj - Math.sqrt(r * r - perp * perp));
      let zone = null, zt = 0;
      if (e.mod) {   // R3: a modular ship is hit on the exact outline of its parts
        const mh = SH.ray(e, ox, oy, ang, range); if (mh && mh.t <= range) hits.push({ e, t: mh.t, x: mh.x, y: mh.y, zone: mh.zone });
        continue;
      }
      if (e.zones) {
        CB.zoneAt(e, { x: cx, y: cy, w: 0, h: 0 });   // refreshes the zone positions for this frame
        for (const z of e.zones.list) {
          if (z.dead) continue;
          const zx = z.wx - ox, zy = z.wy - oy, zp = zx * cos + zy * sin, zd = Math.abs(-zx * sin + zy * cos);
          if (zp <= 0 || zd > z.wr) continue;
          if (!zone || (z.k === "weak" && zone.k !== "weak") || (z.k === zone.k && zp < zt)) { zone = z; zt = zp; }
        }
      }
      if (tEnter < 0 && !zone) continue;
      const order = tEnter >= 0 ? tEnter : zt;
      if (order > range) continue;
      const px = zone ? zone.wx : ox + cos * tEnter, py = zone ? zone.wy : oy + sin * tEnter;
      hits.push({ e, t: order, x: px, y: py, zone });
    }
    hits.sort((a, b) => a.t - b.t);
    return hits;
  }
  function strike(e, x, y, ang, dmg, pen, cat, size, color, extra) {
    const b = Object.assign({ x: x - 2, y: y - 2, w: 4, h: 4, vx: Math.cos(ang) * 14, vy: Math.sin(ang) * 14, damage: dmg, category: cat,
      weaponSize: size, penetration: pen, color: shotCol(color), _isPlayerBullet: true, hitscan: true }, vx(extra) || {});
    if (S.src) { b._gm = S.src.mode; b._ga = S.src.alt; }
    spawnHitEffect(x, y, b); playHitSound(cat);
    applyDamage(e, b);
    if (b._elecPost && !e.dead) shock(e, b._elecF);
    if (window.recordShotHit) window.recordShotHit(cat, false);
    if (e.hp <= 0 && !e.dead) killEnemy(e, "bullet");
  }

  // One cannon shell, built by the same code the old game used, so the weapon feels like it did. mult scales a follow-up shot.
  function cannonShot(a, mult) {
    const w = ws(), arr = fireBullets(player, w, a, true) || [];
    for (const b of arr) {
      b.damage = (b.damage || 0) * mult * (S.buff > 0 ? RELOAD_PERFECT_BUFF : 1); b._isPlayerBullet = true; b._gc = true; b._gm = S.mode; b._ga = false;
      if (isVeng()) { b.vengeanceShot = true; b.color = RED; }
      playerBullets.push(b);
    }
    if (S.buff > 0 && mult === 1) S.buff--;
    FX.kick(a, 5 + mult); FX.shake("heavyFire", 1.2 + 0.4 * mult); buzz(25, "cannon");
  }

  // ── Combos (R4b) ───────────────────────────────────────────
  // A stuck Blast ball is a coin: a hitscan that passes through it bends to the next ball or the nearest enemy and hits
  // harder for every ball it used. Electric (Cluster missiles) takes a shield down for a while, the Charge shot strips armor,
  // and missiles that come near a ball circle it until a chain pops them onto its target.
  const bcx = (b) => b.x + b.w / 2, bcy = (b) => b.y + b.h / 2;
  const liveBalls = () => playerBullets.filter(b => b._ball && !b.dead);
  // a marked enemy is a coin too: the shot hits it, then bends on
  function markNode() {
    const m = S.mark; if (!m || m.dead) return null;
    const n = S.markNode || (S.markNode = { w: 2, h: 2, _ball: true, _isMark: true });
    n.e = m; n.x = m.x + m.w / 2 - 1; n.y = m.y + m.h / 2 - 1; n.r = Math.min(m.w, m.h) * 0.5; n.dead = false; return n;
  }
  const nodes = () => { const out = liveBalls(), mn = markNode(); if (mn && !mn._used) out.push(mn); return out; };
  function shock(e, frac) {                                       // electric: the shield is dark for a while, then it comes back as it was
    if (!e || e.dead || e.isAlly) return;
    const was = e._elec > 0, up = (e.shields || 0) > 0;
    e._elec = Math.max(e._elec || 0, Math.round(cb().elec * (frac || 1)));
    if (!was && up) {
      S.shocks++; const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      FX.label(cx, e.y - 10, "SHIELD DOWN", "#7fe7ff", 10, 42); FX.ring("ring", cx, cy, 8, Math.max(e.w, e.h) * 0.6, 14, "#7fe7ff", 0.8, 2);
      if (typeof STY !== "undefined") STY.feed("shock", 40);
    }
  }
  function nextTarget(ball) {                               // where a coin throws the shot: another ball if one is near, else the nearest enemy
    const x = bcx(ball), y = bcy(ball); let best = null, bd = T.ball.chain;
    for (const o of nodes()) {
      if (o === ball || o._used) continue;
      const d = Math.hypot(bcx(o) - x, bcy(o) - y); if (d <= bd) { bd = d; best = { x: bcx(o), y: bcy(o), ball: o }; }
    }
    if (best) return best;
    bd = T.ball.reach;
    for (const e of enemies) {
      if (e.dead || e.isAlly || (ball._isMark && e === ball.e)) continue;
      const ex = e.x + e.w / 2, ey = e.y + e.h / 2, d = Math.hypot(ex - x, ey - y) - Math.min(e.w, e.h) * 0.45;
      if (d < bd) { bd = d; best = { x: ex, y: ey, e }; }
    }
    return best;
  }
  // The path of a hitscan: segments that bend at every ball they cross. A shot that stops at its first hit is taken by a ball
  // only if the ball is nearer than that hit; a piercing shot is taken by any ball on its way.
  function trace(ox, oy, ang, range, pierce) {
    const segs = [], used = []; let x = ox, y = oy, a = ang, n = 0, skipE = null; if (S.markNode) S.markNode._used = false;
    for (let g = 0; g < 7; g++) {
      const cos = Math.cos(a), sin = Math.sin(a), hits = castRay(x, y, a, range).filter(h => h.e !== skipE); skipE = null;
      let bt = Infinity, ball = null;
      for (const b of nodes()) {
        if (b._used) continue;
        const dx = bcx(b) - x, dy = bcy(b) - y, proj = dx * cos + dy * sin, perp = Math.abs(-dx * sin + dy * cos);
        if (proj > 6 && proj < range && perp <= (b.r || T.ball.r) && proj < bt) { bt = proj; ball = b; }
      }
      const first = hits[0], take = ball && (pierce || !first || bt < first.t || (ball._isMark && first.e === ball.e));
      let tgt = take ? nextTarget(ball) : null;
      if (take && !tgt && n > 0) tgt = { x: bcx(ball) + cos * 100, y: bcy(ball) + sin * 100 };      // the last ball of a chain is used up too and the shot carries straight on (it used to stay behind as a ghost)
      const seg = { x1: x, y1: y, a, mult: 1 + cb().bonus * n, hits: [] };
      if (take && tgt) {
        seg.x2 = bcx(ball); seg.y2 = bcy(ball); seg.hits = pierce ? hits.filter(h => h.t < bt || (ball._isMark && h.e === ball.e)) : (ball._isMark && first && first.e === ball.e ? [first] : []);
        segs.push(seg); ball._used = true; used.push(ball); n++; if (ball._isMark) skipE = ball.e;
        x = bcx(ball); y = bcy(ball); a = Math.atan2(tgt.y - y, tgt.x - x); continue;
      }
      seg.hits = pierce ? hits : (first ? [first] : []);
      const end = !pierce && first ? first.t : range;
      seg.x2 = x + cos * end; seg.y2 = y + sin * end; segs.push(seg); break;
    }
    return { segs, used, n };
  }
  // the balls a shot used are spent; missiles circling them go for the shot's last target at the chain's strength
  function spend(tr, finalE) {
    for (const ball of tr.used) {
      if (ball._isMark) { const me = ball.e; FX.ring("ring", bcx(ball), bcy(ball), 6, 50, 12, "#ff7a5a", 0.95, 2); clearMark(); continue; }
      ball.dead = true; ball._spent = true; const x = bcx(ball), y = bcy(ball);
      FX.ring("ring", x, y, 6, 46, 12, "#7fe7ff", 0.95, 2); FX.ring("disc", x, y, 3, 18, 8, "#ffffff", 0.8);
      for (const b of playerBullets) {
        if (b._orbit !== ball || b.dead) continue;
        if (b._gn === "rapid") { radial(b, 1 + cb().bonus * tr.n); continue; }
        b._orbit = null; b._tgt = finalE || null; b._age = 10; b.damage *= 1 + cb().bonus * tr.n; b._popped = true;
        const want = finalE ? Math.atan2(finalE.y + finalE.h / 2 - bcy(b), finalE.x + finalE.w / 2 - bcx(b)) : Math.atan2(b.vy, b.vx);
        b.vx = Math.cos(want) * b._sp; b.vy = Math.sin(want) * b._sp; b.maxRange = 2200; b.distTraveled = 0;
      }
    }
    if (!tr.n) return;
    S.chains++; S.combos++; const c = pc();
    FX.label(c.x, c.y - player.h - 8, tr.n > 1 ? "CHAIN x" + tr.n : "CHAIN", "#7fe7ff", 12, 44); buzz(30, "chain");
    if (typeof STY !== "undefined") STY.feed("chain", 70 * tr.n);
    if (finalE && cb().heal > 0) player.hp = Math.min(player.maxHp, player.hp + cb().heal * player.maxHp * tr.n);
  }
  // the stuck ball and what circles it
  function ballTick() {
    for (const b of playerBullets) {
      if (!b._ball || b.dead) continue;
      if (b._hooked) b._fly = 9999;
      else if (!b._stuck) { if (--b._fly <= 0) { b._stuck = true; b._launched = false; b.vx = 0; b.vy = 0; } }
      else if (--b._life <= 0) { b.dead = true; b._fizz = true; FX.ring("ring", bcx(b), bcy(b), 6, 30, 10, b.color, 0.6, 2); }   // fizzles
      b._noHit = !!b._stuck || (!!b._hooked && orbCount(b, "rapid") >= T.wreck.min);   // a stuck ball hurts nothing by itself; a wrecking ball hurts through wreckTick
    }
    for (const e of enemies) if (e._elec > 0) e._elec--;
  }


  // ── Swarms, overcharge and wrecking balls (V1.12.7) ────────
  // A missile that was not fired at a lock circles the nearest enemy. Utility bullets overcharge it, a hitscan or a burst shell sets it off
  // (and the ones next to it), a hook crash sets the whole swarm off as one. Utility bullets that pass a ball circle it tight; a ball that
  // carries them and is moving (hooked, steered by the crosshair) is a wrecking ball, a hitscan through it sends them out in every direction.
  const isMsl = (b) => b._gn === "missile" && !b.dead;
  function orbCount(ball, kind) { let k = 0; for (const q of playerBullets) if (q._orbit === ball && !q.dead && (!kind || q._gn === kind)) k++; return k; }
  function applyOC(b, n) {
    let did = 0;
    for (let k = 0; k < n && (b._oc || 0) < T.msl.ocMax; k++) { b._oc = (b._oc || 0) + 1; b.damage = (b.damage || 0) * (1 + T.msl.ocDmg); b.aoeRadius = (b.aoeRadius || 60) * (1 + T.msl.ocAoe); did++; }
    if (did) { b.color = "#ffd24a"; S.ocs += did; FX.ring("ring", bcx(b), bcy(b), 4, 26, 10, "#ffd24a", 0.9, 2); }
    return did;
  }
  function boomMissile(b, depth, mul) {
    if (b.dead) return;
    if (mul && mul !== 1) b.damage = (b.damage || 0) * mul;
    S.pops++; boom(b);
    if ((depth || 0) >= 3) return;
    const x = bcx(b), y = bcy(b);
    for (const o of playerBullets) if (isMsl(o) && !o._hooked && Math.hypot(bcx(o) - x, bcy(o) - y) <= T.msl.chainR) boomMissile(o, (depth || 0) + 1, T.msl.chainMul);
  }
  function segDist(px, py, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2)); return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)); }
  function popAlong(segs) {                                   // a hitscan that passes a missile sets it off
    for (const sg of segs) for (const m of playerBullets.slice()) {
      if (!isMsl(m) || m._hooked) continue;
      if (segDist(bcx(m), bcy(m), sg.x1, sg.y1, sg.x2, sg.y2) <= T.msl.shot) boomMissile(m, 0, 1);
    }
  }
  function shellTick() {                                      // a burst shell that passes a missile or a ball sets it off
    for (const sh of playerBullets) {
      if (!sh._gc || sh.dead) continue;
      const sx = bcx(sh), sy = bcy(sh), px = sx - (sh.vx || 0), py = sy - (sh.vy || 0), rr = Math.max(sh.w, sh.h) * 0.5;
      for (const o of playerBullets.slice()) {
        if (o === sh || o.dead || o._hooked) continue;
        if (isMsl(o)) { if (segDist(bcx(o), bcy(o), px, py, sx, sy) <= rr + T.msl.shot) boomMissile(o, 0, 1); }
        else if (o._ball && segDist(bcx(o), bcy(o), px, py, sx, sy) <= rr + 14) boom(o);
      }
    }
  }
  function ocTick() {                                         // utility bullets that touch a missile overcharge it and are used up
    for (const b of playerBullets) {
      if (b._gn !== "rapid" || b.dead || b._orbit) continue;
      const x = bcx(b), y = bcy(b);
      for (const m of playerBullets) {
        if (!isMsl(m) || (m._oc || 0) >= T.msl.ocMax || Math.hypot(bcx(m) - x, bcy(m) - y) > T.msl.ocGrab) continue;
        applyOC(m, 1); b.dead = true; break;
      }
    }
  }
  function radial(b, mult) {                                  // an orbiting bullet leaves the ball along the line from the ball's centre
    const ang = b._oa || 0; b._orbit = null; b._noHit = false; b.vx = Math.cos(ang) * 14; b.vy = Math.sin(ang) * 14;
    b.maxRange = 520; b.distTraveled = 0; b.damage = (b.damage || 0) * (mult || 1);
  }
  function orbitGone(b, ball) {                               // the ball it circled is gone: a fizzle lets go, anything else (a hit, a detonation) sets it off
    b._orbit = null; b._noHit = false;
    const pop = !(ball._fizz || ball._spent);
    if (b._gn === "missile") { if (pop) boomMissile(b, 1, 1); }
    else if (b._gn === "rapid") radial(b, pop ? 1.5 : 1);
  }
  function orbTick() {                                        // utility bullets that fly close to a ball circle it
    for (const b of playerBullets) {
      if (b._gn !== "rapid" || b.dead) continue;
      const bx = bcx(b), by = bcy(b);
      if (b._orbit) {
        const ball = b._orbit;
        if (!ball.dead) { b._oa = frameCount * T.ball.bulletW + (b._ok || 0) * 6.2832 / T.ball.bullets; b.vx = bcx(ball) + Math.cos(b._oa) * T.ball.bulletR - bx; b.vy = bcy(ball) + Math.sin(b._oa) * T.ball.bulletR - by; b.distTraveled = 0; b._noHit = true; }
        else orbitGone(b, ball);
        continue;
      }
      for (const o of playerBullets) {
        if (!o._ball || o.dead || Math.hypot(bcx(o) - bx, bcy(o) - by) > T.ball.bulletGrab || orbCount(o, "rapid") >= T.ball.bullets) continue;
        const used = new Set(); for (const q of playerBullets) if (q._orbit === o && q._gn === "rapid" && !q.dead) used.add(q._ok || 0);
        let slot = 0; while (used.has(slot)) slot++;
        b._orbit = o; b._ok = slot; b._oa = Math.atan2(by - bcy(o), bx - bcx(o)); b._noHit = true; break;      // each bullet has its own place round the ball
      }
    }
  }
  function wreckTick() {                                      // a moving ball with bullets round it is a weapon
    for (const ball of playerBullets) {
      if (!ball._ball || ball.dead || ball._stuck) continue;
      if (orbCount(ball, "rapid") < T.wreck.min) continue;
      const spd = Math.hypot(ball.vx || 0, ball.vy || 0); if (spd < T.wreck.minSpeed) continue;
      let sum = 0; for (const q of playerBullets) if (q._orbit === ball && !q.dead && q._gn === "rapid") sum += q.damage || 0;
      const x = bcx(ball), y = bcy(ball), R = T.ball.bulletR + 14;
      for (const e of enemies) {
        if (e.dead || e.isAlly || (e._wreckT || 0) > frameCount) continue;
        const ex = e.x + e.w / 2, ey = e.y + e.h / 2;
        if (Math.hypot(ex - x, ey - y) - Math.min(e.w, e.h) * 0.4 > R) continue;
        e._wreckT = frameCount + T.wreck.gap; S.wrecks++;
        S.src = { mode: S.mode, alt: true };
        strike(e, (ex + x) / 2, (ey + y) / 2, Math.atan2(ey - y, ex - x), ((ball.damage || 0) * T.wreck.dmg + sum) * Math.min(1.5, 0.6 + spd / 12), ws().penetration * 2, "ballistic", 6, ball.color || "#ffb84a", { _gn: "ray", _wreck: true });
        S.src = null;
        FX.ring("ring", x, y, 6, 40, 10, "#ffb84a", 0.8, 2); FX.shake("heavyFire", 1.2); buzz(20, "wreck");
      }
    }
  }
  function launchBall(b, a, perfect) {                        // a parry sends a ball (and what circles it) flying; it comes out overcharged
    b._stuck = false; b._launched = true; b._fly = T.launch.fly; b._noHit = false; b.vx = Math.cos(a) * T.launch.speed; b.vy = Math.sin(a) * T.launch.speed;
    if (!b._oc) { b._oc = 1; b.damage = (b.damage || 0) * (1 + T.launch.dmg) * (perfect ? 1.5 : 1); b.aoeRadius = (b.aoeRadius || 100) * (1 + T.launch.aoe); }
    b.color = "#ffe14a"; S.launches++;
    FX.ring("ring", bcx(b), bcy(b), 6, 44, 10, "#ffe14a", 0.9, 3); FX.label(bcx(b), bcy(b) - 20, "LAUNCH", "#ffe14a", 12, 36);
  }
  // missiles that circle an enemy
  function pickLoiter(b, bx, by) {
    let best = null, bd = T.msl.seek;
    for (const e of enemies) {
      if (e.dead || e.isAlly) continue;
      const d = Math.hypot(e.x + e.w / 2 - bx, e.y + e.h / 2 - by); if (d >= bd) continue;
      let k = 0; for (const q of playerBullets) if (q._loiter === e && !q.dead) k++;
      if (k >= T.msl.loiterMax) continue;
      bd = d; best = e;
    }
    if (best) {
      const used = new Set(); for (const q of playerBullets) if (q._loiter === best && !q.dead) used.add(q._lk || 0);
      let slot = 0; while (used.has(slot) && slot < T.msl.loiterMax) slot++;
      b._lk = slot; b._ll = T.msl.loiterLife;               // each missile has its own place on the ring
    }
    return best;
  }
  function loiterStep(b, bx, by) {
    const e = b._loiter, R = Math.max(e.w, e.h) * 0.5 + T.msl.loiterGap;
    b._la = frameCount * T.msl.loiterW + (b._lk || 0) * 6.2832 / T.msl.loiterMax; b.distTraveled = 0; b._noHit = true;
    const dx = e.x + e.w / 2 + Math.cos(b._la) * R - bx, dy = e.y + e.h / 2 + Math.sin(b._la) * R - by, d = Math.hypot(dx, dy), cap = b._sp * 1.4, k = d > cap ? cap / d : 1;
    b.vx = dx * k; b.vy = dy * k;
    if (--b._ll <= 0) boomMissile(b, 0, 1);
  }
  function swarmBlast(list, x, y) {                           // every missile circling the crashed ship goes off as one, bigger than the sum
    const n = list.length, mul = Math.min(T.msl.crashCap, 1 + T.msl.crashBonus * n); let dmg = 0, aoe = 0;
    for (const m of list) { dmg += m.damage || 0; aoe = Math.max(aoe, m.aoeRadius || 60); m.dead = true; }
    S.swarms++; S.pops += n;
    boom({ x: x - 2, y: y - 2, w: 4, h: 4, damage: dmg * mul, aoeRadius: aoe * (1 + 0.1 * Math.min(n, 8)), penetration: 2, category: "missile", color: "#ffd24a", dead: false });
    FX.label(x, y - 30, "SWARM x" + n, "#ffd24a", 14, 50); FX.shake("heavyFire", 3); FX.hitStop(3);
    if (typeof STY !== "undefined") STY.feed("swarm", 90 * n);
  }
  // a hooked missile or ball follows the crosshair
  function steer(h, r) {
    const rx = r.x + r.w / 2, ry = r.y + r.h / 2, ax = aimCursor.x, ay = aimCursor.y;
    if (h.kind === "missile") {
      const cur = Math.atan2(r.vy || 0, r.vx || 1), want = Math.atan2(ay - ry, ax - rx), sp = Math.max(6, Math.hypot(r.vx || 0, r.vy || 0));
      const ang = cur + Math.max(-T.steer.turn, Math.min(T.steer.turn, angleDelta(cur, want))); r.vx = Math.cos(ang) * sp; r.vy = Math.sin(ang) * sp;
    } else {                                                  // a ball glides to the crosshair, never farther from you than the rope
      const c = pc(), a = Math.atan2(ay - c.y, ax - c.x), want = Math.min(h.L, Math.hypot(ax - c.x, ay - c.y)), tx = c.x + Math.cos(a) * want, ty = c.y + Math.sin(a) * want;
      let vx = (tx - rx) * T.steer.ease, vy = (ty - ry) * T.steer.ease; const m = Math.hypot(vx, vy);
      if (m > T.steer.speed) { vx *= T.steer.speed / m; vy *= T.steer.speed / m; }
      r.vx = vx; r.vy = vy;
    }
  }


  // ── Mark, detonate and the hook (V1.12.4.3) ────────────────
  // Missile's alt and Utility's alt are taps on a target: right click on the thing under the crosshair, or a finger on the screen.
  function pickAt(x, y, pad) {
    let best = null, bd = pad;
    for (const e of enemies) {
      if (e.dead || e.isAlly) continue;
      const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) - Math.min(e.w, e.h) * 0.5;
      if (d <= bd) { bd = d; best = e; }
    }
    return best;
  }
  function tapAt(x, y) {
    if (!player || player.dead || window.gameMode !== "story") return false;
    const m = mode(); if (!m.alt || !m.alt.tap) return false;
    return m.alt.kind === "mark" ? tapMark(x, y) : tapHook(x, y);
  }
  // MARK: tap an enemy and every missile and ball goes for it, shots through it chain on like a coin. Tap again to set them all off.
  function setMark(e) {
    clearMark(); S.mark = e; e._mark = T.mark.life; S.marks++;
    FX.label(e.x + e.w / 2, e.y - 14, "MARKED", "#ff7a5a", 11, 46); FX.ring("ring", e.x + e.w / 2, e.y + e.h / 2, Math.max(e.w, e.h) * 0.9, Math.max(e.w, e.h) * 0.5, 14, "#ff7a5a", 0.9, 2);
    if (typeof STY !== "undefined") STY.feed("mark", 30);
  }
  function clearMark() {
    if (S.mark) S.mark._mark = 0; S.mark = null;
    for (const b of playerBullets) if (b._ball && !b.dead && !b._hooked && b._stuck === false && b._fly > 900) { b._stuck = true; b._fly = 0; b.vx = 0; b.vy = 0; }   // balls that were sent stay where they are
  }
  function tapMark(x, y) {
    const e = pickAt(x, y, T.mark.pad);
    if (S.mark) { if (e && e !== S.mark) { setMark(e); return true; } detonate(); return true; }
    if (e) { setMark(e); return true; }
    return false;
  }
  function markTick() {
    const m = S.mark; if (!m) return;
    if (m.dead || --m._mark <= 0) { clearMark(); return; }
    const mx = m.x + m.w / 2, my = m.y + m.h / 2;
    for (const b of playerBullets) {
      if (b.dead) continue;
      if (b._gn === "missile") { if (!b._hooked) { b._orbit = null; b._loiter = null; b._noHit = false; b._tgt = m; } }
      else if (b._ball && !b._hooked) {                                     // balls come off the wall and go for the mark
        b._stuck = false; b._fly = 9999; b._life--;
        const an = Math.atan2(my - bcy(b), mx - bcx(b)); b.vx = Math.cos(an) * T.mark.ballSpeed; b.vy = Math.sin(an) * T.mark.ballSpeed;
        if (b._life <= 0) b.dead = true;
      }
    }
  }
  function boom(b) {
    if (b.dead) return; b.dead = true;
    const x = bcx(b), y = bcy(b), R = b.aoeRadius || 60;
    FX.ring("ring", x, y, 6, R, 14, b.color || "#ffcf7a", 0.9, 3); FX.ring("disc", x, y, 4, R * 0.6, 10, "#ffffff", 0.8);
    try { FX.missileImpact(x, y, b); } catch (e) {}
    S.src = { mode: S.mode, alt: true };
    for (const e of enemies.slice()) {
      if (e.dead || e.isAlly) continue;
      const ex = e.x + e.w / 2, ey = e.y + e.h / 2, d = Math.hypot(ex - x, ey - y);
      if (d - Math.min(e.w, e.h) * 0.4 > R) continue;
      const ang = Math.atan2(ey - y, ex - x), k = Math.min(d, Math.min(e.w, e.h) * 0.4 + 10), f = 1 - Math.min(1, d / R) * 0.5;
      strike(e, x + Math.cos(ang) * k, y + Math.sin(ang) * k, ang, (b.damage || 0) * f, b.penetration || 1, b.category || "laser", 5, b.color || "#ffcf7a", { _gn: "ray", _boom: true });
    }
    S.src = null;
  }
  function detonate() {
    let n = 0; const m = S.mark;
    for (const b of playerBullets.slice()) if (!b.dead && (b._ball || (b._gn === "missile" && b.aoeRadius > 0))) { boom(b); n++; }
    clearMark(); S.detonations++;
    const c = pc(); FX.label(c.x, c.y - player.h - 8, n ? "DETONATE x" + n : "DETONATE", "#ff7a5a", 12, 44); FX.shake("heavyFire", 1.5 + n * 0.3); buzz(30, "detonate");
    if (typeof STY !== "undefined" && n) STY.feed("detonate", 50 * n);
    return n;
  }

  // HOOK: a fast claw along the line to where you tapped. It grabs the first enemy, debris or missile it touches; the rope is as long as
  // the grab was. Heavier enemies are fixed points that pull you (you swing round them, faster the longer you swing), lighter or equal
  // ones are the thing that swings (subdued, and a weapon: a crash at speed hurts whatever it hits). A missile keeps its heading and tows you.
  function grabAt(x, y) {
    for (const e of enemies) { if (e.dead || e.isAlly) continue; if (Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) <= Math.min(e.w, e.h) * 0.5 + 6) return { kind: "enemy", ref: e }; }
    if (typeof debris !== "undefined") for (const d of debris) { if (!d.dead && x > d.x - 8 && x < d.x + d.w + 8 && y > d.y - 8 && y < d.y + d.h + 8) return { kind: "debris", ref: d }; }
    for (const b of playerBullets) if (!b.dead && b._gn === "missile" && Math.hypot(bcx(b) - x, bcy(b) - y) <= 20) return { kind: "missile", ref: b };
    for (const b of playerBullets) if (!b.dead && b._ball && Math.hypot(bcx(b) - x, bcy(b) - y) <= 26) return { kind: "ball", ref: b };
    for (const b of enemyBullets) if (!b.dead && b.missile && Math.hypot(bcx(b) - x, bcy(b) - y) <= 20) return { kind: "missile", ref: b };
    return null;
  }
  function hookPick(x, y) {                                    // what a tap means: the nearest thing under the finger, forgiving, missiles most of all
    let best = null, bd = 1e9;
    const consider = (kind, ref, d) => { if (d < bd) { bd = d; best = { kind, ref }; } };
    for (const b of playerBullets) if (!b.dead && b._gn === "missile") { const d = Math.hypot(bcx(b) - x, bcy(b) - y); if (d <= 46) consider("missile", b, d - 30); }
    for (const b of playerBullets) if (!b.dead && b._ball) { const d = Math.hypot(bcx(b) - x, bcy(b) - y); if (d <= 46) consider("ball", b, d - 30); }
    for (const b of enemyBullets) if (!b.dead && b.missile) { const d = Math.hypot(bcx(b) - x, bcy(b) - y); if (d <= 46) consider("missile", b, d - 30); }
    for (const e of enemies) { if (e.dead || e.isAlly) continue; const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) - Math.min(e.w, e.h) * 0.5; if (d <= T.hook.pad) consider("enemy", e, d); }
    if (typeof debris !== "undefined") for (const d of debris) { if (d.dead) continue; const dd = Math.hypot(d.x + d.w / 2 - x, d.y + d.h / 2 - y) - Math.min(d.w, d.h) * 0.5; if (dd <= T.hook.pad) consider("debris", d, dd); }
    return best;
  }
  function tapHook(x, y) {
    if (S.hook) { releaseHook("tap"); return true; }
    const c = pc(), pk = hookPick(x, y), tx = pk ? pk.ref.x + pk.ref.w / 2 : x, ty = pk ? pk.ref.y + pk.ref.h / 2 : y, a = Math.atan2(ty - c.y, tx - c.x);
    S.hook = { st: "fly", x: c.x, y: c.y, vx: Math.cos(a) * T.hook.speed, vy: Math.sin(a) * T.hook.speed, trav: 0, lock: pk ? pk.ref : null }; S.hooks++;
    playSound("shoot_railgun", { volume: 0.4, pitch: 1.6 }); buzz(12, "hookShot");
    return true;
  }
  function releaseHook() {
    const h = S.hook; S.hook = null; player._hookBoost = 0; if (!h) return;
    if (h.st === "on" && h.kind === "missile") h.ref._hooked = false;
    if (h.st === "on" && h.kind === "ball") { const r = h.ref; r._hooked = false; if (Math.hypot(r.vx || 0, r.vy || 0) >= 3) { r._launched = true; r._fly = 45; } else { r._stuck = true; r._fly = 0; r.vx = 0; r.vy = 0; } }
    if (h.st === "on") {
      const r = h.ref; FX.label(r.x + r.w / 2, r.y - 10, "RELEASED", "#9cff8a", 10, 30);
      if (!h.heavy && (h.kind === "enemy" || h.kind === "debris") && !r.dead && Math.hypot(r.vx || 0, r.vy || 0) >= T.fling.minSpeed) {   // let go while it swings and it is thrown
        if (h.kind === "enemy") r.stunTimer = Math.max(r.stunTimer || 0, T.fling.stun);
        S.flung.push({ ref: r, kind: h.kind, t: T.fling.stun }); FX.label(r.x + r.w / 2, r.y - 26, "THROWN", "#ffe14a", 11, 36); buzz(15, "throw");
      }
    }
  }
  function flungTick() {
    for (let i = S.flung.length - 1; i >= 0; i--) {
      const f = S.flung[i], r = f.ref;
      if (r.dead || --f.t <= 0 || S.hook && S.hook.ref === r) { S.flung.splice(i, 1); continue; }
      if (f.kind === "enemy") { r.x += r.vx || 0; r.y += r.vy || 0; r.vx *= T.fling.drag; r.vy *= T.fling.drag; r.x = Math.max(0, Math.min(window.quadW - r.w, r.x)); r.y = Math.max(0, Math.min(window.quadH - r.h, r.y)); r.stunTimer = Math.max(r.stunTimer || 0, 2); }
      const spd = Math.hypot(r.vx || 0, r.vy || 0); if (spd >= T.hook.crashMin) crashCheck(null, r, spd); else S.flung.splice(i, 1);
    }
  }
  function hookTick() {
    const h = S.hook; if (!h) { if (player) player._hookBoost = 0; return; }
    if (!player || player.dead) { releaseHook(); return; }          // a dash does NOT let go: the rope just keeps its length while you shoot off
    const c = pc();
    if (h.st === "fly") {
      for (let k = 0; k < 2 && h.st === "fly"; k++) {
        if (h.lock && !h.lock.dead) { const a = Math.atan2(h.lock.y + h.lock.h / 2 - h.y, h.lock.x + h.lock.w / 2 - h.x); h.vx = Math.cos(a) * T.hook.speed; h.vy = Math.sin(a) * T.hook.speed; }   // the claw runs down what you tapped
        h.x += h.vx / 2; h.y += h.vy / 2; h.trav += T.hook.speed / 2;
        const lk = h.lock, g = lk && !lk.dead && (lk._ball || lk._gn === "missile") && Math.hypot(bcx(lk) - h.x, bcy(lk) - h.y) <= 26 ? { kind: lk._ball ? "ball" : "missile", ref: lk } : grabAt(h.x, h.y);   // what you tapped is what you get, even with a ship round it
        if (g) {
          const r = g.ref, tx = r.x + r.w / 2, ty = r.y + r.h / 2, heavy = g.kind === "enemy" && r.w * r.h > player.w * player.h * T.hook.heavyRatio;
          Object.assign(h, { st: "on", kind: g.kind, ref: r, heavy, L: Math.max(T.hook.minL, Math.min(T.hook.maxL, Math.hypot(tx - c.x, ty - c.y))), t: T.hook.life, lx: r.x, ly: r.y, w: heavy ? T.hook.wHeavy : g.kind === "missile" ? T.hook.wMissile : g.kind === "ball" ? T.hook.wBall : T.hook.wLight, cd: 0 });
          if (g.kind === "missile") { r._hooked = true; r._tgt = null; r._orbit = null; r._loiter = null; r._noHit = false; }
          if (g.kind === "ball") { r._hooked = true; r._stuck = false; r._fly = 9999; r._launched = false; r.vx = 0; r.vy = 0; }
          FX.label(tx, r.y - 14, heavy ? "HOOKED: HEAVY" : "HOOKED", "#9cff8a", 11, 44); FX.ring("ring", tx, ty, 8, 40, 12, "#9cff8a", 0.9, 2); buzz(25, "hookGrab");
          if (typeof STY !== "undefined") STY.feed("hook", 40);
        }
      }
      if (h.st === "fly" && h.trav > T.hook.range) S.hook = null;
      return;
    }
    const r = h.ref;
    if (r.dead || --h.t <= 0) { releaseHook(); return; }
    if (h.kind === "missile" || h.kind === "ball") steer(h, r);
    const swing = h.kind === "enemy" && !h.heavy, sx0 = r.x, sy0 = r.y;
    if (swing) { r.stunTimer = Math.max(r.stunTimer || 0, 3); r.vx = (r.vx || 0) * T.hook.swingDrag; r.vy = (r.vy || 0) * T.hook.swingDrag; r.x += r.vx; r.y += r.vy; }   // a stunned ship does not fly by itself, so the rope carries its momentum: it swings
    const tx = r.x + r.w / 2, ty = r.y + r.h / 2; let dx = tx - c.x, dy = ty - c.y; const d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, wP = h.w[0], wT = h.w[1], sum = (wP + wT) || 1;
    if (d > h.L) {
      const over = d - h.L;
      player.x += nx * over * wP / sum; player.y += ny * over * wP / sum; r.x -= nx * over * wT / sum; r.y -= ny * over * wT / sum;
      if (!swing) {
        const rv = ((r.vx || 0) - player.vx) * nx + ((r.vy || 0) - player.vy) * ny;
        if (rv > 0) { const j = rv / sum; player.vx += nx * j * wP; player.vy += ny * j * wP; r.vx = (r.vx || 0) - nx * j * wT; r.vy = (r.vy || 0) - ny * j * wT; }
      } else {
        const rv = ((r.vx || 0) - player.vx) * nx + ((r.vy || 0) - player.vy) * ny;          // its outward speed is cancelled, the sideways part is the swing
        if (rv > 0) { r.vx -= nx * rv * wT / sum; r.vy -= ny * rv * wT / sum; player.vx += nx * rv * wP / sum; player.vy += ny * rv * wP / sum; }
      }
    }
    const spd = swing ? Math.hypot(r.vx || 0, r.vy || 0) : Math.hypot(r.x - sx0, r.y - sy0); h.lx = r.x; h.ly = r.y; h.spd = spd;
    if ((h.heavy || h.kind === "missile") && d >= h.L - 4) {                                // the rope draws power from what it holds: you speed up round it
      const tx2 = -ny, ty2 = nx, vt = player.vx * tx2 + player.vy * ty2;
      if (Math.abs(vt) > 0.4) { player.vx += tx2 * vt * (T.hook.gain - 1); player.vy += ty2 * vt * (T.hook.gain - 1); }
      player._hookBoost = h.heavy ? T.hook.boostHeavy : T.hook.boostMissile;
    } else player._hookBoost = h.heavy || h.kind === "missile" ? player._hookBoost || 1 : 0;
    if (!h.heavy && h.kind !== "missile" && h.kind !== "ball" && spd >= T.hook.crashMin) crashCheck(h, r, spd);   // a swung thing is a weapon
    if (h.cd > 0) h.cd--;
  }
  function crashCheck(h, r, spd) {                           // h is the hook (null for something already thrown), r the swung or thrown thing
    const w = ws(), rc = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    for (const e of enemies) {
      if (e === r || e.dead || e.isAlly || (e._crashT || 0) > frameCount) continue;
      const ex = e.x + e.w / 2, ey = e.y + e.h / 2;
      if (Math.hypot(ex - rc.x, ey - rc.y) > (Math.min(r.w, r.h) + Math.min(e.w, e.h)) * 0.5) continue;
      e._crashT = frameCount + T.hook.crashGap; S.crashes++;
      S.src = { mode: S.mode, alt: true };
      strike(e, (ex + rc.x) / 2, (ey + rc.y) / 2, Math.atan2(ey - rc.y, ex - rc.x), w.damage * spd * T.hook.crashDmg, w.penetration * 2, "ballistic", 6, "#9cff8a", { _gn: "ray", _crash: true });
      const selfEnemy = enemies.indexOf(r) >= 0;
      if (selfEnemy && !r.dead) strike(r, rc.x, rc.y, Math.atan2(rc.y - ey, rc.x - ex), w.damage * spd * T.hook.crashDmg * 0.5, w.penetration * 2, "ballistic", 6, "#9cff8a", { _gn: "ray", _crash: true });
      S.src = null;
      FX.label(rc.x, rc.y - 16, "CRASH", "#ffe14a", 13, 40); FX.shake("heavyFire", 2); buzz(40, "crash"); if (typeof STY !== "undefined") STY.feed("crash", 80);
      const swarm = playerBullets.filter(b => isMsl(b) && (b._loiter === e || b._loiter === r));
      if (swarm.length) swarmBlast(swarm, (ex + rc.x) / 2, (ey + rc.y) / 2);
      if (e.dead || (selfEnemy && r.dead)) { S.crashKills = (S.crashKills || 0) + 1; healHull(T.heal.crash, "crash kill"); }
      r.vx = (r.vx || 0) * -0.35; r.vy = (r.vy || 0) * -0.35; break;
    }
  }

  // ── Healing: momentum, clean parries and hook-crash kills ──
  function healHull(frac, why) {
    if (!player || player.dead || !(frac > 0)) return 0;
    const g = Math.min(player.maxHp - player.hp, frac * player.maxHp); if (g <= 0) return 0;
    player.hp += g; S.healed += g; S.heals++; const c = pc();
    FX.label(c.x + 14, c.y - player.h - 4, "+" + Math.round(g), "#7dff8a", 12, 38); FX.ring("ring", c.x, c.y, player.w * 0.4, player.w * 1.6, 12, "#7dff8a", 0.7, 2);
    return g;
  }
  function mendTick() {                                         // hold: burn momentum into hull
    const want = window.gameMode === "story" && Input.held("mend") && player.hp < player.maxHp && ST.S.mom > 0;
    S.mend = !!want; if (!want) return;
    const cap = player.maxSpeed * T.mend.slow, sp = Math.hypot(player.vx, player.vy); if (sp > cap) { player.vx *= cap / sp; player.vy *= cap / sp; }   // you crawl, and nothing else works: no gun, parry, dash, boost, hook or surge
    if (ST.S.boostOn) ST.S.boostOn = false;
    const use = Math.min(ST.S.mom, T.mend.drain); ST.S.mom -= use;
    player.hp = Math.min(player.maxHp, player.hp + use * T.mend.rate * player.maxHp); S.healed += use * T.mend.rate * player.maxHp;
    if (frameCount % 14 === 0) { const c = pc(); FX.ring("ring", c.x, c.y, player.w * 0.5, player.w * 1.5, 14, "#7dff8a", 0.6, 2); }
    if (frameCount % 8 === 0) buzz(5, "mend");
  }
  function surge() {                                            // tap: spend momentum to reload, vent all heat and get a dash charge back
    if (!player || player.dead || window.gameMode !== "story" || S.surgeCd > 0 || S.mend) return false;
    const c = pc();
    if (ST.S.mom < T.surge.cost) { S.surgeCd = 20; FX.label(c.x, c.y - player.h - 8, "NEED " + T.surge.cost + " MOMENTUM", "#ff8a6a", 11, 40); buzz(8, "surgeNo"); return false; }
    ST.S.mom -= T.surge.cost; S.surgeCd = T.surge.cd; S.surges++;
    S.mag = S.magMax; S.reloadT = 0; S.reloadTried = false; S.heat = 0; S.heatDelay = 0; S.lock = false; S.lockT = 0;
    if (ST.S.charges < ST.S.maxCharges) ST.S.charges++;
    FX.ring("ring", c.x, c.y, player.w * 0.6, player.w * 3, 18, "#ffe14a", 0.9, 3); FX.label(c.x, c.y - player.h - 8, "SURGE", "#ffe14a", 14, 50); FX.shake("dodge", 2); buzz(35, "surge");
    playSound("hit_distortion", { volume: 0.6, pitch: 1.2 });
    return true;
  }

  // ── Fire behaviours ────────────────────────────────────────
  // Each takes (def, aim angle) and returns { used: true, cd: extra cooldown } or null if it could not fire.
  const FIRE = {
    hitscan(d, a) {
      const w = ws(), c = pc(), range = Math.min(d.range, viewDiag()), col = shotCol(mode().color);
      const tr = trace(c.x, c.y, a, range, false); let hit = null, fin = null;
      for (const sg of tr.segs) {
        const h = sg.hits[0];
        if (h) { if (!hit) hit = h; fin = h.e; strike(h.e, h.x, h.y, sg.a, w.damage * d.dmg * sg.mult, w.penetration * d.pen, d.cat, w.size || 5, col, { _gn: "ray", _chain: tr.n || undefined, _elecPost: true, _elecF: T.elecTap }); }
        beamFlashes.push({ x1: sg.x1, y1: sg.y1, x2: h ? h.x : sg.x2, y2: h ? h.y : sg.y2, life: 9, maxLife: 9, color: tr.n ? "#bff4ff" : col, width: 3 });
      }
      popAlong(tr.segs); spend(tr, fin);
      FX.muzzle(player, a, { size: w.size || 5, playerColor: col, fireInterval: d.interval });
      shotFx(d.cat); addHeat(d.heat); S.last = hit ? (hit.zone ? "hit:" + hit.zone.k : "hit") : "miss"; buzz(10, "shot");
      return { cd: hit ? 0 : d.miss };
    },
    cannon(d, a) {                                           // the hero's own old cannon: Comet one shell, the others a delayed double
      const sh = SHIPS[currentShipName], n = sh && sh.burstFire ? Math.max(2, sh.burstCount || 2) : 1;
      cannonShot(a, 1);
      for (let k = 2; k <= n; k++) S.pend.push({ t: 8 * (k - 1), mult: 1 + 0.5 * (k - 1) });
      S.mag -= d.cost; S.last = "cannon";
      return {};
    },
    blast(d, a) {
      const w = ws(), c = pc(), col = shotCol(mode().color), dmg = w.damage * d.dmg * (S.buff > 0 ? RELOAD_PERFECT_BUFF : 1);
      const sx = c.x + Math.cos(a) * player.w * 0.5, sy = c.y + Math.sin(a) * player.w * 0.5;
      playerBullets.push({ x: sx - 8, y: sy - 8, w: 16, h: 16, vx: Math.cos(a) * d.speed, vy: Math.sin(a) * d.speed, damage: dmg, category: d.cat,
        weaponSize: w.size || 5, penetration: w.penetration * d.pen, color: col, aoeRadius: d.aoe * cb().aoe, distTraveled: 0, _isPlayerBullet: true, _gn: "blast", vengeanceShot: isVeng() || undefined, _gm: S.mode, _ga: true,
        _ball: true, _fly: Math.ceil(d.range / d.speed), _life: cb().ball });
      const balls = liveBalls(); if (balls.length > T.ball.max) { balls[0].dead = true; balls[0]._fizz = true; }               // the oldest one goes
      if (S.buff > 0) S.buff = Math.max(0, S.buff - d.cost);
      S.mag -= d.cost;
      FX.muzzle(player, a, { size: 9, playerColor: col, fireInterval: 80 }); FX.kick(a, 7); FX.shake("heavyFire", 2);
      playSound("shoot_railgun", { volume: 0.55, pitch: 0.8 }); S.last = "blast"; buzz(35, "blast");
      return {};
    },
    missile(d, a) {
      const tgt = pickLock(aimCursor.x, aimCursor.y, d.lockR);
      launch(d, a, tgt, d.dmgMul, 0);
      FX.muzzle(player, a, { size: 5, playerColor: shotCol(mode().color), fireInterval: d.interval }); FX.kick(a, 3);
      playSound("shoot_railgun", { volume: 0.4, pitch: 1.2 }); S.miss -= d.cost; S.last = tgt ? "lock" : "missile"; buzz(18, "missile");
      return {};
    },
    rapid(d, a) {
      const w = ws(), c = pc(), col = shotCol(mode().color), pa = a + (Math.random() - 0.5) * d.spread * 2;
      const sx = c.x + Math.cos(a) * player.w * 0.5, sy = c.y + Math.sin(a) * player.w * 0.5;
      playerBullets.push({ x: sx - 2, y: sy - 2, w: 4, h: 4, vx: Math.cos(pa) * d.speed, vy: Math.sin(pa) * d.speed, damage: w.damage * d.dmg, category: d.cat,
        weaponSize: 2, penetration: w.penetration * d.pen, color: col, maxRange: d.range, distTraveled: 0, _isPlayerBullet: true, _gn: "rapid", _open: true, vengeanceShot: isVeng() || undefined, _gm: S.mode, _ga: false });
      addHeat(d.heat); shotFx("laser"); S.last = "rapid";
      return {};
    },
  };

  // can this behaviour fire right now?
  function canUse(d, m) {
    if (d.kind === "blast") return true;                       // the ball costs nothing and works mid-reload
    if (m.res === "heat") return !S.lock;
    if (m.res === "mag") return S.reloadT <= 0 && S.mag >= d.cost;
    if (m.res === "missiles") return S.miss >= d.cost;
    return true;
  }

  // ── Missiles ───────────────────────────────────────────────
  function lockList(ax, ay, r, n) {
    const out = [];
    for (const e of enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x + e.w / 2 - ax, e.y + e.h / 2 - ay) - Math.min(e.w, e.h) * 0.45;
      if (d <= r) out.push({ e, d });
    }
    out.sort((p, q) => p.d - q.d);
    return out.slice(0, n).map(o => o.e);
  }
  function pickLock(ax, ay, r) { return lockList(ax, ay, r, 1)[0] || null; }
  function launch(d, a, tgt, dmgMul, idx) {
    const mt = MISSILE_TYPES[player.missileType || (SHIPS[currentShipName] && SHIPS[currentShipName].missileType) || 2] || MISSILE_TYPES[2];
    const c = pc(), sp = mt.speed * d.speedMul;
    playerBullets.push({ x: c.x - 12, y: c.y - 5, w: 24, h: 10, vx: Math.cos(a) * sp * 0.5, vy: Math.sin(a) * sp * 0.5, damage: mt.damage * dmgMul * (typeof STY !== "undefined" ? STY.mul("dmg") : 1), color: shotCol(mt.color), vengeanceShot: isVeng() || undefined, _gm: S.mode, _ga: S.src ? S.src.alt : false,
      missile: true, category: "missile", weaponSize: 4, aoeRadius: d.aoe, _isPlayerBullet: true, _gn: "missile", _sp: sp, _turn: d.turn, _tgt: tgt, _age: -idx * 2, maxRange: 2200, distTraveled: 0 });
  }
  function homingTick() {
    for (const b of playerBullets) {
      if (b._gn !== "missile" || b.dead) continue;
      b._age++;
      if (b._age < 0) { continue; }
      if (b._hooked) continue;                                  // on a rope: it keeps its heading
      const cur = Math.atan2(b.vy, b.vx), bx = b.x + b.w / 2, by = b.y + b.h / 2;
      if (b._orbit) {                                    // circling a stuck ball: it stays until a chain pops it or the ball goes
        const ball = b._orbit;
        if (!ball.dead) {
          b._oa += T.ball.orbitW; b.vx = ball.x + ball.w / 2 + Math.cos(b._oa) * T.ball.orbitR - bx; b.vy = ball.y + ball.h / 2 + Math.sin(b._oa) * T.ball.orbitR - by; b.distTraveled = 0;
          continue;
        }
        orbitGone(b, ball); if (b.dead) continue;
        b._tgt = null; b.vx = Math.cos(cur) * b._sp * 0.5; b.vy = Math.sin(cur) * b._sp * 0.5;   // the ball is gone: back to hunting
      } else if (b._age >= 3 && !b._popped && !S.mark) {
        for (const o of playerBullets) {                 // caught by a ball?
          if (!o._ball || o.dead || Math.hypot(bcx(o) - bx, bcy(o) - by) > T.ball.grab) continue;
          let k = 0; for (const q of playerBullets) if (q._orbit === o) k++;
          if (k >= T.ball.orbitMax) continue;
          b._orbit = o; b._oa = Math.atan2(by - bcy(o), bx - bcx(o)); break;
        }
        if (b._orbit) continue;
      }
      if (b._tgt && !b._tgt.dead) b._loiter = null;
      else {
        if (b._loiter && b._loiter.dead) b._loiter = null;
        if (!b._loiter) b._loiter = pickLoiter(b, bx, by);
        if (b._loiter) { loiterStep(b, bx, by); continue; }
        b._noHit = false;
      }
      if (!b._tgt || b._tgt.dead) {                     // nothing to circle: take the nearest enemy ahead of the nose
        let best = null, bd = 380;
        for (const e of enemies) {
          if (e.dead) continue;
          const dx = e.x + e.w / 2 - bx, dy = e.y + e.h / 2 - by, dd = Math.hypot(dx, dy);
          if (dd < bd && Math.abs(angleDelta(cur, Math.atan2(dy, dx))) < 1.2) { bd = dd; best = e; }
        }
        b._tgt = best;
      }
      let ang = cur;
      if (b._tgt) { const want = Math.atan2(b._tgt.y + b._tgt.h / 2 - by, b._tgt.x + b._tgt.w / 2 - bx), dl = angleDelta(cur, want); ang = cur + Math.max(-b._turn, Math.min(b._turn, dl)); }
      const sp = Math.min(b._sp, Math.hypot(b.vx, b.vy) + b._sp * 0.06);   // spools up to speed
      b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;
    }
  }

  // ── Charge shot (Precision alt) ────────────────────────────
  function cancelCharge() { S.charge = 0; S.chargeReady = false; }
  function releaseCharge(d, a) {
    const w = ws(), c = pc(), col = shotCol(mode().color), range = Math.min(d.range, viewDiag());
    S.src = { mode: S.mode, alt: true };
    const tr = trace(c.x, c.y, a, range, true), hits = []; let fin = null;
    for (const sg of tr.segs) {
      for (const h of sg.hits) { hits.push(h); fin = h.e; strike(h.e, h.x, h.y, sg.a, w.damage * d.dmg * sg.mult, w.penetration * d.pen, d.cat, (w.size || 5) + 2, col, { _gn: "ray", charged: true, armorStrip: T.strip, _chain: tr.n || undefined, _elec: true, _elecF: 1 }); }
      beamFlashes.push({ x1: sg.x1, y1: sg.y1, x2: sg.x2, y2: sg.y2, life: 18, maxLife: 18, color: "#d8f8ff", width: 8 });
      beamFlashes.push({ x1: sg.x1, y1: sg.y1, x2: sg.x2, y2: sg.y2, life: 14, maxLife: 14, color: col, width: 14 });
    }
    popAlong(tr.segs); spend(tr, fin);
    FX.muzzle(player, a, { size: 10, playerColor: col, fireInterval: 90 }); FX.kick(a, 8); FX.shake("heavyFire", 2.6);
    playSound("shoot_railgun", { volume: 0.8 }); addHeat(d.heat); S.last = hits.length ? "charged:" + hits.length : "chargedMiss"; buzz(40, "charged");
    S.cds[S.mode] = Math.round(40 / hero().rof); S.usedAt[S.mode] = frameCount; S.src = null;
    cancelCharge();
  }

  // ── Parry ──────────────────────────────────────────────────
  function parryReady() { return !!player && !player.dead && !S.mend && S.parryT <= 0 && S.parryRec <= 0; }
  function parry() {
    if (!parryReady()) return false;
    S.parryT = S.parryW = hero().parry; S.parryHit = 0; S.parryPerfect = false; S.last = "parry"; cancelCharge();
    const c = pc();
    FX.ring("ring", c.x, c.y, player.w * 0.6, player.w * 1.9, 10, "#9fe8ff", 0.8, 2);
    return true;
  }
  function reflect(b, bx, by, perfect) {
    const sp0 = Math.hypot(b.vx || 0, b.vy || 0) || 6, back = Math.atan2(-(b.vy || 0), -(b.vx || 0));
    let tgt = null, best = 0.9;                          // turn it on the enemy nearest the way it came, else send it straight back
    for (const e of enemies) {
      if (e.dead) continue;
      const da = Math.abs(angleDelta(back, Math.atan2(e.y + e.h / 2 - by, e.x + e.w / 2 - bx)));
      if (da < best) { best = da; tgt = e; }
    }
    const ang = tgt ? Math.atan2(tgt.y + tgt.h / 2 - by, tgt.x + tgt.w / 2 - bx) : back, sp = Math.max(T.parry.minSpeed, sp0 * T.parry.speedMul * (perfect ? T.parry.perfSpeed : 1));
    const nb = Object.assign({}, b, { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, damage: (b.damage || 0) * T.parry.dmgMul * (perfect ? T.parry.perfDmg : 1), color: perfect ? "#ffe14a" : "#9fe8ff",
      _isPlayerBullet: true, _gn: "reflect", reflected: true, maxRange: 1800, distTraveled: 0, dead: false });
    delete nb._srcType; delete nb.hitSet;
    if (perfect && b.missile) { Object.assign(nb, { _gn: "missile", missile: true, _sp: sp, _turn: 0.07, _tgt: tgt, _age: 3, aoeRadius: b.aoeRadius || 60, maxRange: 2200, reflected: false, color: "#ffd24a" }); applyOC(nb, 2); }
    b.dead = true; playerBullets.push(nb);
    return nb;
  }
  function parryTick() {
    if (S.parryRec > 0) S.parryRec--;
    if (S.parryT <= 0) return;
    const c = pc(), a = aimAngle(), R = player.w * T.parry.reach + T.parry.reachAdd;
    let got = 0;
    for (const b of enemyBullets) {
      if (b.dead || b.visualOnly || b._gn) continue;
      const bx = b.x + (b.w || 0) / 2, by = b.y + (b.h || 0) / 2, d = Math.hypot(bx - c.x, by - c.y);
      if (d > R) continue;
      const inArc = Math.abs(angleDelta(a, Math.atan2(by - c.y, bx - c.x))) <= T.parry.arc;
      if (inArc) { const pf = S.parryW - S.parryT < T.parry.perfect; reflect(b, bx, by, pf); got++; if (pf) S.parryPerfect = true; }
      else if (!b._pxd) { b._pxd = true; b.damage = (b.damage || 0) * T.parry.exposeMul; S.exposed++; }   // caught from the side: it hurts more
    }
    const pfb = S.parryW - S.parryT < T.parry.perfect;
    for (const o of playerBullets) {                    // a ball close in front of you is knocked away
      if (!o._ball || o.dead || o._hooked || o._launched) continue;
      const bx = bcx(o), by = bcy(o);
      if (Math.hypot(bx - c.x, by - c.y) > R || Math.abs(angleDelta(a, Math.atan2(by - c.y, bx - c.x))) > T.parry.arc) continue;
      launchBall(o, a, pfb); got++; if (pfb) S.parryPerfect = true;
    }
    if (got) {
      S.parryHit += got; S.parried += got;
      if (S.parryHit === got) {                          // first catch of this parry pays out
        S.parries++; ST.addMomentum(T.parry.momentum + (S.parryPerfect ? T.parry.perfMom : 0)); cool(T.parry.cool); if (typeof STY !== "undefined") STY.feed("parry", S.parryPerfect ? 140 : 80);
        if (S.parryPerfect) { S.perfects++; FX.ring("ring", c.x, c.y, player.w * 0.6, player.w * 4.2, 18, "#ffe14a", 1, 4); FX.label(c.x, c.y - player.h - 24, "PERFECT", "#ffe14a", 16, 55); FX.hitStop(2); }
        healHull(S.parryPerfect ? T.heal.perfect : T.heal.parry, "parry");
        FX.ring("ring", c.x, c.y, player.w * 0.6, player.w * 3.2, 16, "#ffffff", 0.95, 3); FX.ring("disc", c.x, c.y, 4, player.w * 1.4, 8, "#9fe8ff", 0.7);
        FX.label(c.x, c.y - player.h - 8, "PARRY", "#9fe8ff", 14, 45); FX.shake("dodge", 2.5); FX.hitStop(3);
        playSound("hit_distortion", { volume: 0.7, pitch: 1.5 }); buzz(40, "parry");
      }
    }
    if (--S.parryT === 0) {
      if (S.parryHit > 0) S.parryRec = T.parry.recoverHit;
      else { S.parryRec = T.parry.recoverWhiff; S.whiffs++; buzz(8, "parryWhiff"); }
      S.parryRecMax = S.parryRec;
    }
  }

  // ── Weak-point reveal ──────────────────────────────────────
  function revealTick() {
    const ax = aimCursor.x, ay = aimCursor.y;
    for (const e of enemies) {
      if (!(e.zones || e.mod) || e.dead) { if (e._revA) e._revA = 0; continue; }
      const near = Math.hypot(e.x + e.w / 2 - ax, e.y + e.h / 2 - ay) < Math.max(e.w, e.h) * 0.5 + T.reveal.margin;
      e._revA = Math.max(0, Math.min(1, (e._revA || 0) + (near ? T.reveal.fadeIn : -T.reveal.fadeOut)));
    }
  }

  // ── Utility overload ───────────────────────────────────────
  // Keep the trigger down on rapid fire after it has overheated and the ship starts to flash red. Three flashes,
  // then it goes off: a big blast around the ship, then a long lockout. A dash timed to the blast (its i-frames
  // cover the ship) takes no damage from it and makes the blast hit the enemy much harder.
  function overloadTick(fire) {
    const O = T.over, m = mode();
    if (S.overBoom > 0) {                                           // flashing and counting down to the blast
      S.overBoom--; S.lock = true; S.heat = T.heat.max; S.heatDelay = T.heat.delay; S.lockT = Math.max(S.lockT, 2);   // the gun stays dead while it goes critical
      if (S.overBoom === 0) explode();
      return;
    }
    if (S.lock && fire && m.id === "utility") {
      if (++S.over >= O.start) { S.overBoom = O.flash * O.flashes; S.over = 0; buzz(30, "overloadArm"); const c = pc(); FX.label(c.x, c.y - player.h - 8, "OVERLOAD", "#ff3a2a", 14, 60); }
    } else if (S.over > 0) S.over = Math.max(0, S.over - O.decay);
  }
  function explode() {
    const O = T.over, c = pc(), w = ws(), dodged = player.dodgeIFrames > 0;
    // a missile near the ship when it goes off sets the whole thing off bigger (the missile is spent)
    let near = 0;
    for (const b of playerBullets) {
      if (b.dead || b._gn !== "missile" || Math.hypot(bcx(b) - c.x, bcy(b) - c.y) > O.radius * 1.4) continue;
      b.dead = true; near++; FX.ring("disc", bcx(b), bcy(b), 4, 38, 10, "#ffcf7a", 0.9);
    }
    const huge = near > 0, R = O.radius * (huge ? O.hugeR : 1), K = huge ? O.hugeDmg : 1; S.overHuge = huge;
    FX.ring("ring", c.x, c.y, 10, R, 18, "#ff5a3a", 0.95, 4); FX.ring("disc", c.x, c.y, 6, R * 0.7, 12, "#ffd0a0", 0.8);
    if (huge) { FX.ring("ring", c.x, c.y, 10, R * 0.75, 24, "#ffe08a", 0.9, 6); FX.label(c.x, c.y - player.h - 24, "MISSILE BLAST", "#ffcf7a", 14, 60); }
    FX.shake("heavyFire", huge ? 9 : 6); FX.hitStop(huge ? 6 : 4); playExplosion(huge ? 5 : 3); buzz(huge ? 130 : 90, "overload");
    for (const e of enemies.slice()) {
      if (e.dead || e.isAlly) continue;
      const ex = e.x + e.w / 2, ey = e.y + e.h / 2, d = Math.hypot(ex - c.x, ey - c.y);
      if (d - Math.min(e.w, e.h) * 0.45 > R) continue;
      const ang = Math.atan2(ey - c.y, ex - c.x), px = c.x + Math.cos(ang) * Math.min(d, Math.min(e.w, e.h) * 0.4 + 10), py = c.y + Math.sin(ang) * Math.min(d, Math.min(e.w, e.h) * 0.4 + 10);
      S.src = { mode: S.mode, alt: true };
      strike(e, px, py, ang, w.damage * (dodged ? O.dmgDodged : O.dmgHit) * K, w.penetration * 1.5, "ballistic", 6, "#ff8a4a", { _gn: "ray", _overload: true });
      S.src = null;
    }
    if (!dodged) {                                                  // the blast hurts the ship that made it
      const pool = player.maxHp + (player.maxShields || 0) + (player.maxArmor || 0);
      applyDamage(player, { x: c.x, y: c.y, w: 4, h: 4, vx: 0, vy: 0, damage: pool * O.selfFrac, category: "laser", weaponSize: 5, penetration: 999, color: "#ff5a3a", hitscan: true, _overload: true });
    } else { FX.label(c.x, c.y - player.h - 8, "DODGED", "#9fe8ff", 14, 60); if (typeof STY !== "undefined") STY.feed("overload", 150); S.overDodged = true; }
    S.overloads++; S.heat = T.heat.max; S.heatDelay = T.heat.delay; S.lock = true; S.lockT = O.lock; S.last = dodged ? "overloadDodged" : "overload";
  }

  // ── Combos ────────────────────────────────────────────────
  // An alt that lands marks a set-up. A hit from a different mode soon after cashes it in for style.
  // (R4b gives each set-up a real effect; R4 only pays out the style.)
  function onLanded(b) {
    if (!b) return;
    const m = b._gm !== undefined ? b._gm : (S.src ? S.src.mode : undefined), alt = b._gm !== undefined ? !!b._ga : (S.src ? S.src.alt : false);
    if (m === undefined) return;
    if (S.altHit && S.altHit.mode !== m && frameCount - S.altHit.f <= T.combo.window) {
      S.combos++; S.altHit = null; if (typeof STY !== "undefined") STY.feed("combo", 70);
      const c = pc(); FX.label(c.x, c.y - player.h - 8, "COMBO", "#ffe14a", 12, 40);
    }
    if (alt) S.altHit = { mode: m, f: frameCount };
  }

  // ── Per-frame update (called from ST.frame, after updatePlayer) ──
  function update() {
    if (!player || player.dead || (typeof ST !== "undefined" && ST.S.deadT > 0)) { S.fireHeld = false; S.altHeld = false; cancelCharge(); return; }
    wheelTick(); tickResources(); if (S.surgeCd > 0) S.surgeCd--; mendTick(); revealTick(); parryTick(); ballTick(); markTick(); hookTick(); flungTick(); orbTick(); ocTick(); shellTick(); homingTick(); wreckTick();
    for (let i = S.pend.length - 1; i >= 0; i--) {                    // the follow-up shells of a cannon burst
      const p = S.pend[i]; if (--p.t <= 0) { S.pend.splice(i, 1); if (!player.gimbalLocked) cannonShot(aimAngle(), p.mult); }
    }
    const m = mode(), fire = !S.mend && Input.fire(), alt = !S.mend && Input.altHeld(), fireEdge = fire && !S.fireHeld, altEdge = alt && !S.altHeld;
    S.fireHeld = fire; S.altHeld = alt; S.fireHold = fire ? S.fireHold + 1 : 0; if (S.ballCd > 0) S.ballCd--;
    if (fireEdge && S.reloadT > 0 && m.res === "mag") reloadTap();
    overloadTick(fire);
    if (S.parryT > 0) { cancelCharge(); return; }                   // the gun is down while parrying
    const a = aimAngle(), hrof = hero().rof, cd = S.cds[S.mode], ready = cd <= 0 && S.swapCd <= 0;
    // Precision's alt is a charge: hold to build it, release to fire
    if (m.alt && m.alt.kind === "charge") {
      const d = m.alt, chargeIn = alt || (fire && S.fireHold >= T.holdCharge);   // holding the fire button is the charge
      if (chargeIn && !S.lock && (S.charge > 0 || ready || (fire && S.fireHold >= T.holdCharge))) {
        if (S.charge < d.frames) { S.charge++; if (S.charge >= d.frames) { S.chargeReady = true; buzz(15, "chargeFull"); const c = pc(); FX.ring("ring", c.x, c.y, player.w * 1.6, player.w * 0.5, 10, "#ffffff", 0.9, 2); } }
        return;
      }
      if (S.charge > 0) {
        if (S.chargeReady) { releaseCharge(d, a); return; }
        cancelCharge();
      }
    }
    if (m.alt && m.alt.tap) { if (altEdge) tapAt(aimCursor.x, aimCursor.y); }                // Missile and Utility: a tap on a target
    else if (m.alt && m.alt.kind === "blast") {                                                // Burst: the ball, from the alt key or its own button
      const go = altEdge || S.ballReq;
      if (go && S.ballCd <= 0 && S.swapCd <= 0 && !player.gimbalLocked) {
        const n0 = playerBullets.length; S.src = { mode: S.mode, alt: true };
        FIRE.blast(m.alt, a); S.src = null; S.usedAt[S.mode] = frameCount; S.shots++; S.ballCd = T.ball.cd;
        for (let i = n0; i < playerBullets.length; i++) { playerBullets[i]._gm = S.mode; playerBullets[i]._ga = true; }
      }
    }
    S.ballReq = false;
    if (fire && ready && !player.gimbalLocked && canUse(m.prim, m) && !(m.alt && m.alt.kind === "charge" && S.fireHold >= T.holdCharge)) {
      const n0 = playerBullets.length; S.src = { mode: S.mode, alt: false };
      const r = FIRE[m.prim.kind](m.prim, a) || {};
      S.src = null; S.usedAt[S.mode] = frameCount; for (let i = n0; i < playerBullets.length; i++) { if (playerBullets[i]._gm === undefined) { playerBullets[i]._gm = S.mode; playerBullets[i]._ga = false; } }
      S.cds[S.mode] = Math.max(1, Math.round(m.prim.interval / hrof)) + (r.cd || 0); S.shots++;
    }
  }

  // ── Drawing ────────────────────────────────────────────────
  function drawWorld(c2) {
    c2.save(); c2.lineCap = "round";
    if (S.mend && player && !player.dead) {                       // mending: a green pulse on the ship
      const c = pc(), k = 0.5 + 0.5 * Math.sin(frameCount * 0.35);
      c2.strokeStyle = "rgba(125,255,138," + (0.35 + k * 0.4) + ")"; c2.lineWidth = 3; c2.beginPath(); c2.arc(c.x, c.y, player.w * (0.75 + k * 0.1), 0, 6.2832); c2.stroke();
      c2.fillStyle = "rgba(125,255,138,0.10)"; c2.fill();
    }
    for (const b of playerBullets) {
      const g = b._gn; if (!g || g === "ray") continue;
      const x = b.x + b.w / 2, y = b.y + b.h / 2, ang = Math.atan2(b.vy, b.vx), ca = Math.cos(ang), sa = Math.sin(ang);
      if (g === "rapid") {
        const L = b._orbit ? 5 : 8;
        c2.strokeStyle = b.color; c2.globalAlpha = 0.35; c2.lineWidth = 4; c2.beginPath(); c2.moveTo(x - ca * L, y - sa * L); c2.lineTo(x + ca * 2, y + sa * 2); c2.stroke();
        c2.globalAlpha = 1; c2.strokeStyle = "#fff"; c2.lineWidth = 1.5; c2.beginPath(); c2.moveTo(x - ca * L * 0.6, y - sa * L * 0.6); c2.lineTo(x + ca * 2, y + sa * 2); c2.stroke();
      } else if (g === "blast") {
        const pu = b._stuck ? 0.5 + 0.5 * Math.sin(frameCount * 0.18) : 0;
        c2.fillStyle = b.color; c2.globalAlpha = 0.28; c2.beginPath(); c2.arc(x, y, 16 + 3 * pu, 0, 6.2832); c2.fill();
        c2.globalAlpha = 0.9; c2.beginPath(); c2.arc(x, y, 9, 0, 6.2832); c2.fill(); c2.fillStyle = "#fff"; c2.globalAlpha = 1; c2.beginPath(); c2.arc(x, y, 4, 0, 6.2832); c2.fill();
        if (b._hooked || b._launched) { c2.strokeStyle = "#ffe14a"; c2.globalAlpha = 0.7; c2.lineWidth = 2; c2.beginPath(); c2.arc(x, y, 13, 0, 6.2832); c2.stroke(); c2.globalAlpha = 1; }
        if (b._stuck) {                                                       // a stuck ball: the ring runs down with its life, a thin ring shows what a shot must pass through
          const f = Math.max(0, b._life / cb().ball);
          c2.strokeStyle = "#ffffff"; c2.lineWidth = 2; c2.globalAlpha = 0.85; c2.beginPath(); c2.arc(x, y, 21, -1.5708, -1.5708 + 6.2832 * f); c2.stroke();
          if (S.mode === 2) { c2.strokeStyle = b.color; c2.globalAlpha = 0.25; c2.lineWidth = 1; c2.setLineDash([4, 5]); c2.beginPath(); c2.arc(x, y, T.ball.grab, 0, 6.2832); c2.stroke(); c2.setLineDash([]); }
        }
      } else if (g === "missile") {                                            // a proper missile: flame, fins, body with a colour band, red nose
        if (b._oc) { c2.fillStyle = "#ffd24a"; c2.globalAlpha = 0.22 + 0.06 * b._oc; c2.beginPath(); c2.arc(x, y, 12 + 3 * b._oc, 0, 6.2832); c2.fill(); c2.globalAlpha = 1; }
        c2.save(); c2.translate(x, y); c2.rotate(ang);
        const fl = 7 + (frameCount % 3) * 3;
        c2.globalAlpha = 0.85; c2.fillStyle = "#ff6a3a"; c2.beginPath(); c2.moveTo(-13, 0); c2.lineTo(-13 - fl, -3); c2.lineTo(-13 - fl * 1.5, 0); c2.lineTo(-13 - fl, 3); c2.closePath(); c2.fill();
        c2.fillStyle = "#ffe08a"; c2.beginPath(); c2.moveTo(-13, 0); c2.lineTo(-13 - fl * 0.6, -1.5); c2.lineTo(-13 - fl * 0.9, 0); c2.lineTo(-13 - fl * 0.6, 1.5); c2.closePath(); c2.fill();
        c2.globalAlpha = 1; c2.fillStyle = "#8a98a8";
        c2.beginPath(); c2.moveTo(-5, -4); c2.lineTo(-13, -10); c2.lineTo(-13, -3); c2.closePath(); c2.fill(); c2.beginPath(); c2.moveTo(-5, 4); c2.lineTo(-13, 10); c2.lineTo(-13, 3); c2.closePath(); c2.fill();
        c2.fillStyle = "#dfe5ec"; c2.fillRect(-13, -4, 18, 8);
        c2.fillStyle = b.color || "#fa4"; c2.fillRect(-8, -4, 3.5, 8);
        c2.fillStyle = "#ff4a3a"; c2.beginPath(); c2.moveTo(5, -4); c2.quadraticCurveTo(12, -3, 16, 0); c2.quadraticCurveTo(12, 3, 5, 4); c2.closePath(); c2.fill();
        c2.strokeStyle = "rgba(0,0,0,0.45)"; c2.lineWidth = 0.8; c2.strokeRect(-13, -4, 18, 8);
        c2.restore();
      } else if (g === "reflect") {
        c2.strokeStyle = "#9fe8ff"; c2.globalAlpha = 0.4; c2.lineWidth = 7; c2.beginPath(); c2.moveTo(x - ca * 20, y - sa * 20); c2.lineTo(x, y); c2.stroke();
        c2.globalAlpha = 1; c2.strokeStyle = "#fff"; c2.lineWidth = 3; c2.beginPath(); c2.moveTo(x - ca * 12, y - sa * 12); c2.lineTo(x + ca * 3, y + sa * 3); c2.stroke();
      }
    }
    for (const e of enemies) {                                                 // electric: the shield is down, lightning crawls over where it was
      if (!(e._elec > 0) || e.dead) continue;
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2, r = Math.max(e.w, e.h) * 0.55 + 4, fa = Math.min(1, e._elec / 30), t = frameCount;
      c2.strokeStyle = "#8fe8ff"; c2.lineWidth = 2; c2.globalAlpha = (0.55 + 0.35 * Math.sin(t * 0.7)) * fa; c2.beginPath();
      for (let k = 0; k <= 28; k++) { const an = k / 28 * 6.2832 + t * 0.05, rr = r + (((k * 7 + t * 3) % 5) - 2) * 2.4; const px = cx + Math.cos(an) * rr, py = cy + Math.sin(an) * rr; k ? c2.lineTo(px, py) : c2.moveTo(px, py); }
      c2.stroke(); c2.globalAlpha = 1;
    }
    if (S.mark && !S.mark.dead) {                                              // the mark: a turning reticle with its time running out
      const e = S.mark, cx = e.x + e.w / 2, cy = e.y + e.h / 2, r = Math.max(e.w, e.h) * 0.6 + 8, t = frameCount * 0.05, f = Math.max(0, e._mark / T.mark.life);
      c2.strokeStyle = "#ff7a5a"; c2.lineWidth = 2.5; c2.globalAlpha = 0.9;
      for (let k = 0; k < 4; k++) { const a0 = t + k * 1.5708; c2.beginPath(); c2.arc(cx, cy, r, a0, a0 + 0.7); c2.stroke(); }
      c2.globalAlpha = 0.5; c2.lineWidth = 1.5; c2.beginPath(); c2.arc(cx, cy, r + 7, -1.5708, -1.5708 + 6.2832 * f); c2.stroke(); c2.globalAlpha = 1;
    }
    if (S.hook && player && !player.dead) {                                     // the claw and its rope
      const h = S.hook, c = pc(); c2.lineCap = "round";
      let hx = h.x, hy = h.y;
      if (h.st === "on") { hx = h.ref.x + h.ref.w / 2; hy = h.ref.y + h.ref.h / 2; }
      const d = Math.hypot(hx - c.x, hy - c.y), taut = h.st === "fly" || d >= (h.L || 0) - 4;
      c2.strokeStyle = "#9cff8a"; c2.globalAlpha = 0.35; c2.lineWidth = 6; c2.beginPath(); c2.moveTo(c.x, c.y);
      if (taut) c2.lineTo(hx, hy); else { const sag = Math.min(40, (h.L - d) * 0.6), mx = (c.x + hx) / 2, my = (c.y + hy) / 2 + sag; c2.quadraticCurveTo(mx, my, hx, hy); }
      c2.stroke(); c2.globalAlpha = 1; c2.lineWidth = 2; c2.strokeStyle = taut ? "#eaffe0" : "#9cff8a"; c2.stroke();
      c2.fillStyle = "#eaffe0"; c2.beginPath(); c2.arc(hx, hy, 5, 0, 6.2832); c2.fill(); c2.strokeStyle = "#9cff8a"; c2.lineWidth = 2; c2.beginPath(); c2.arc(hx, hy, 9, 0, 6.2832); c2.stroke();
    }
    // charge ring and parry arc around the ship
    if (player && !player.dead) {
      const c = pc();
      if (S.charge > 0) {
        const f = S.charge / MODES[0].alt.frames;
        c2.globalAlpha = 0.9; c2.strokeStyle = S.chargeReady ? "#ffffff" : MODES[0].color; c2.lineWidth = S.chargeReady ? 3 : 2;
        c2.beginPath(); c2.arc(c.x, c.y, player.w * (S.chargeReady ? 1.1 : 1.6 - 0.5 * f), 0, 6.2832 * f); c2.stroke();
      }
      if (S.overBoom > 0 && S.overBoom % T.over.flash >= T.over.flash / 2) {    // the three red flashes
        c2.globalAlpha = 0.75; c2.fillStyle = "#ff2a1a"; c2.beginPath(); c2.arc(c.x, c.y, player.w * 0.95, 0, 6.2832); c2.fill();
        c2.globalAlpha = 1; c2.strokeStyle = "#ffd0c0"; c2.lineWidth = 2; c2.beginPath(); c2.arc(c.x, c.y, player.w * 1.2, 0, 6.2832); c2.stroke();
      } else if (S.over > 0) { c2.globalAlpha = 0.18 + 0.5 * S.over / T.over.start; c2.strokeStyle = "#ff5a3a"; c2.lineWidth = 2; c2.beginPath(); c2.arc(c.x, c.y, player.w * 0.9, 0, 6.2832); c2.stroke(); }
      if (S.parryT > 0) {
        const a = aimAngle(), R = player.w * T.parry.reach + T.parry.reachAdd, k = S.parryT / hero().parry;
        c2.globalAlpha = 0.18 + 0.3 * k; c2.fillStyle = "#9fe8ff"; c2.beginPath(); c2.moveTo(c.x, c.y); c2.arc(c.x, c.y, R, a - T.parry.arc, a + T.parry.arc); c2.closePath(); c2.fill();
        c2.globalAlpha = 0.95; c2.strokeStyle = "#e8fbff"; c2.lineWidth = 2.5; c2.beginPath(); c2.arc(c.x, c.y, R, a - T.parry.arc, a + T.parry.arc); c2.stroke();
      }
    }
    c2.restore();
  }

  function _fill(c2, x, y, w, h, f, col) {
    c2.fillStyle = "rgba(0,0,0,0.5)"; c2.fillRect(x, y, w, h);
    c2.fillStyle = col; c2.fillRect(x, y, Math.max(0, Math.min(1, f)) * w, h);
  }
  function drawHUD(c2) {
    if (!player) return;
    c2.save(); c2.textAlign = "center";
    // bottom centre, under the dash pips and boost bar: the mode strip, then the active mode's gauge
    const cx = GAME_W / 2, cw = 46, gap = 3, tw = MODES.length * cw + (MODES.length - 1) * gap, x0 = cx - tw / 2, y0 = GAME_H - 37;
    c2.font = "bold 9px monospace";
    for (let i = 0; i < MODES.length; i++) {
      const m = MODES[i], x = x0 + i * (cw + gap), on = i === S.mode;
      c2.fillStyle = on ? m.color : "rgba(10,18,28,0.65)"; c2.globalAlpha = on ? 0.92 : 1; c2.fillRect(x, y0, cw, 14);
      c2.globalAlpha = 1; c2.strokeStyle = on ? "#ffffff" : m.color; c2.lineWidth = on ? 1.5 : 1; c2.strokeRect(x + 0.5, y0 + 0.5, cw - 1, 13);
      c2.fillStyle = on ? "#06121c" : m.color; c2.fillText((i + 1) + " " + m.short, x + cw / 2, y0 + 10);
      // a thin bar under each mode shows what that mode has left, so a swap is an informed one
      const f = m.res === "heat" ? 1 - S.heat / T.heat.max : m.res === "mag" ? (S.reloadT > 0 ? reloadFrac() : S.mag / S.magMax) : S.miss / S.missMax;
      _fill(c2, x, y0 + 15, cw, 2, f, m.res === "heat" && S.lock ? "#ff5a3a" : m.color);
    }
    const m = mode(), gy = GAME_H - 15, gh = 8, gx = x0, gw = tw;
    let label = "", lcol = "#9fb4c8";
    if (m.res === "heat") {
      const f = S.heat / T.heat.max, col = S.lock ? ((frameCount >> 2) & 1 ? "#ff3a2a" : "#ff8a6a") : f > 0.7 ? "#ff8a3a" : m.color;
      _fill(c2, gx, gy, gw, gh, f, col); label = S.overBoom > 0 ? "OVERLOAD" : S.lock ? (S.over > 0 ? "KEEP FIRING = BOOM" : "OVERHEAT") : "HEAT"; lcol = S.lock ? "#ff6a4a" : "#9fb4c8";
    } else if (m.res === "mag") {
      if (S.reloadT > 0) {
        const f = reloadFrac(), inZone = f >= T.reload.a && f <= T.reload.b && !S.reloadTried;
        c2.fillStyle = "rgba(0,0,0,0.5)"; c2.fillRect(gx, gy, gw, gh);
        c2.fillStyle = inZone ? "rgba(90,255,120,0.95)" : "rgba(90,255,120,0.5)"; c2.fillRect(gx + T.reload.a * gw, gy, (T.reload.b - T.reload.a) * gw, gh);
        c2.fillStyle = "#06121c"; c2.font = "bold 7px monospace"; c2.fillText(S.reloadTried ? "" : "TAP", gx + (T.reload.a + T.reload.b) / 2 * gw, gy + 6.5);
        c2.fillStyle = S.reloadTried ? "#7a8a99" : "#ffffff"; c2.fillRect(gx + f * gw - 1, gy - 2, 3, gh + 4);
        label = "RELOAD"; lcol = inZone ? "#7dff8a" : "#9fb4c8";
      } else {
        const pw = Math.min(26, (gw - (S.magMax - 1) * 3) / S.magMax), tot = S.magMax * pw + (S.magMax - 1) * 3, px0 = cx - tot / 2;
        for (let i = 0; i < S.magMax; i++) { c2.fillStyle = i < S.mag ? (S.buff > 0 ? "#7dff8a" : m.color) : "rgba(255,255,255,0.12)"; c2.fillRect(px0 + i * (pw + 3), gy, pw, gh); }
        label = S.buff > 0 ? "SHELLS +20%" : "SHELLS"; lcol = S.buff > 0 ? "#7dff8a" : "#9fb4c8";
      }
    } else if (m.res === "missiles") {
      const pw = Math.min(16, (gw - (S.missMax - 1) * 3) / S.missMax), tot = S.missMax * pw + (S.missMax - 1) * 3, px0 = cx - tot / 2;
      for (let i = 0; i < S.missMax; i++) {
        const x = px0 + i * (pw + 3);
        c2.fillStyle = "rgba(255,255,255,0.12)"; c2.fillRect(x, gy, pw, gh);
        if (i < S.miss) { c2.fillStyle = m.color; c2.fillRect(x, gy, pw, gh); }
        else if (i === S.miss) { c2.fillStyle = "rgba(255,122,90,0.55)"; c2.fillRect(x, gy, pw * S.missT / T.missRegen, gh); }
      }
      label = "MISSILES";
    }
    if (label) { c2.textAlign = "right"; c2.font = "bold 8px monospace"; c2.fillStyle = lcol; c2.fillText(label, gx - 6, gy + 7); c2.textAlign = "center"; }
    // parry chip, left of the strip
    const px = x0 - 14, py = y0 + 7;
    c2.beginPath(); c2.arc(px, py, 8, 0, 6.2832); c2.fillStyle = "rgba(10,18,28,0.65)"; c2.fill();
    const ready = parryReady(), act = S.parryT > 0;
    c2.strokeStyle = act ? "#ffffff" : ready ? "#9fe8ff" : "#4a5a6a"; c2.lineWidth = 1.5; c2.stroke();
    if (!ready && !act && S.parryRecMax > 0) { c2.beginPath(); c2.moveTo(px, py); c2.arc(px, py, 8, -1.5708, -1.5708 + 6.2832 * (1 - S.parryRec / S.parryRecMax)); c2.closePath(); c2.fillStyle = "rgba(159,232,255,0.35)"; c2.fill(); }
    c2.fillStyle = act ? "#ffffff" : ready ? "#9fe8ff" : "#6a7a8a"; c2.font = "bold 9px monospace"; c2.fillText("P", px, py + 3);
    c2.restore();
  }

  function info() {
    return { mode: S.mode, modeId: mode().id, heat: S.heat, lock: S.lock, charge: S.charge, chargeReady: S.chargeReady, mag: S.mag, magMax: S.magMax, reloadT: S.reloadT,
      buff: S.buff, miss: S.miss, missMax: S.missMax, missT: S.missT, parryT: S.parryT, parryRec: S.parryRec, parries: S.parries, whiffs: S.whiffs, parried: S.parried,
      exposed: S.exposed, over: S.over, overBoom: S.overBoom, overloads: S.overloads, combos: S.combos, chains: S.chains, shocks: S.shocks, balls: liveBalls().length, overHuge: !!S.overHuge, perfects: S.perfects, reloadMisses: S.reloadMisses, swaps: S.swaps, shots: S.shots, cd: S.cds[S.mode], swapCd: S.swapCd, last: S.last };
  }

  return { MODES, HERO, COMBO, T, S, shock, trace, liveBalls, onLanded, explode, reset, update, pick, swap, tapAt, detonate, surge, healHull, mendTick, boomMissile, applyOC, launchBall, orbCount, ball: () => { S.ballReq = true; }, releaseHook, wheelPtr, drawWheel, wheel: W, parry, parryReady, drawWorld, drawHUD, info, castRay, reloadFrac };
})();
