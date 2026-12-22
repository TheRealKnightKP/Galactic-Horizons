// assist.js - Story Mode aim help (V1.13). Module AIM.
//
// Why it exists: at full speed the world slides past at about 540 px a second on screen, so a small ship stays under a still crosshair for
// roughly an eighth of a second. Without help the only way to hit anything was to stop, which is the opposite of what the game wants.
//   - ray():  a hitscan bends onto a target (or something of yours worth shooting) that is close to the line. The faster you fly, the wider it is.
//   - shot(): a travelling shot aimed near a moving ship leads it for you.
//   - stick(): on a phone or a pad the crosshair holds on to a target while your thumb rests, and slows down over it while it moves.
// The mouse keeps full control of the crosshair: it only gets ray() and shot().
// Setting: gameSettings.aimAssist = "auto" (low for the mouse, high for touch and pad), "off", "low" or "high".
const AIM = (function () {
  "use strict";
  const T = {
    cone: [0, 0.075, 0.16],            // radians either side of the line, by level
    objCone: [0, 0.10, 0.19],          // balls, blades and marks are smaller and yours, so they pull a bit more
    speedBonus: 0.8,                   // at top speed the cone is this much wider (more when boosting)
    near: [0, 46, 90],                 // how close (world units) to the crosshair a thing counts as pointed at
    lead: [0, 60, 120],
    pad: [0, 40, 80],                  // extra reach of a hook or mark tap
    grab: 62, hold: 150,               // screen px: the crosshair takes a target inside `grab`, lets go outside `hold`
    pull: 0.16, friction: 0.5, rest: 5,
  };
  const S = { tgt: null, sx: 0, sy: 0, idle: 0, moved: 0, grabs: 0, bends: 0, leads: 0, lockT: 0 };
  const LV = { off: 0, low: 1, high: 2 };
  const byThumb = () => ST.isTouch() || (Input.info().on && Input.info().aim === "pad");
  function level() {
    const v = (typeof gameSettings !== "undefined" && gameSettings.aimAssist) || "auto";
    return v === "auto" || LV[v] === undefined ? (byThumb() ? 2 : 1) : LV[v];
  }
  const c0 = () => ({ x: player.x + player.w / 2, y: player.y + player.h / 2 });
  const spd = () => Math.hypot(player.vx || 0, player.vy || 0) / Math.max(0.01, player.maxSpeed || 1);
  const wide = () => 1 + T.speedBonus * Math.min(1.6, spd());
  const edge = (e) => Math.min(e.w, e.h) * 0.45;
  // the spot to aim for on a ship: an open weak point if it has one, else its middle
  function spot(e) {
    if (e.mod && typeof SH !== "undefined" && SH.heartAt) { const h = SH.heartAt(e); if (h) return h; }
    return { x: e.x + e.w / 2, y: e.y + e.h / 2 };
  }
  // your own things a shot bends round: balls (when something is there to bend to), blades, the marked ship
  function ownNodes() {
    const out = []; if (!enemies.length) return out;
    for (const b of GN.liveBalls()) out.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: b.r || 24 });
    if (typeof SAW !== "undefined") for (const w of SAW.list) if (!w.dead && w.st !== "held") out.push({ x: w.x + w.w / 2, y: w.y + w.h / 2, r: w.r + 10 });
    return out;
  }
  function ray(a, range) {
    const L = level(); if (!L || !player) return a;
    const c = c0(), k = wide(), cand = []; let best = null, bs = 1e9;
    const hits = GN.castRay(c.x, c.y, a, range || 1200);
    const consider = (x, y, r, cone, bias) => {
      const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy); if (d > (range || 1200) || d < 8) return;
      const ang = Math.atan2(dy, dx), da = Math.abs(angleDelta(a, ang)), in_ = Math.atan2(r, d), dc = Math.hypot(x - aimCursor.x, y - aimCursor.y);
      if (da > cone * k + in_ && dc > T.near[L] * k + r) return;
      const s = Math.max(0, da - in_) * 400 + Math.min(200, dc) * 0.25 + d * 0.03 + bias; if (s < bs) { bs = s; best = ang; }
    };
    for (const n of ownNodes()) consider(n.x, n.y, n.r, T.objCone[L], -14);
    if (hits.length && (best === null || bs > 0)) return a;                  // you are already on a ship: nothing to fix (one of your own things right on the line still wins)
    if (!hits.length) for (const e of enemies) { if (e.dead || e.isAlly || e._god) continue; const p = e.w > 300 ? { x: e.x + e.w / 2, y: e.y + e.h / 2 } : spot(e); consider(p.x, p.y, edge(e) * 0.5, T.cone[L], 0); }
    if (best === null) return a;
    S.bends++; return best;
  }
  function shot(a, speed) {
    const L = level(); if (!L || !player) return a;
    const c = c0(), k = wide(); let best = null, bd = T.lead[L] * k;
    for (const e of enemies) {
      if (e.dead || e.isAlly || e._god) continue;
      const x = e.x + e.w / 2, y = e.y + e.h / 2, dc = Math.hypot(x - aimCursor.x, y - aimCursor.y) - edge(e);
      if (dc < bd) { bd = dc; best = e; }
    }
    if (!best) return a;
    if (best.w > 300) return a;                                               // you cannot miss it: keep the exact spot you point at
    const x = best.x + best.w / 2, y = best.y + best.h / 2, d = Math.hypot(x - c.x, y - c.y), t = Math.min(50, d / Math.max(1, speed || 10));
    S.leads++; return Math.atan2(y + (best.vy || 0) * t - c.y, x + (best.vx || 0) * t - c.x);
  }
  function pick(x, y, list) {                                                  // the nearest ship to a tap, with the assist's reach
    const L = level(); let best = null, bd = T.pad[L] * wide();
    for (const e of list) { if (e.dead || e.isAlly || e._god) continue; const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) - Math.min(e.w, e.h) * 0.5; if (d < bd) { bd = d; best = e; } }
    return best;
  }
  function hookPick(x, y) { const e = pick(x, y, enemies); return e ? { kind: "enemy", ref: e } : null; }

  // ── The sticky crosshair (touch and pad) ───────────────────
  const toS = (x, y) => ({ x: GAME_W / 2 + (x - ST.S.cam.x) * ST.S.cam.zt, y: GAME_H / 2 + (y - ST.S.cam.y) * ST.S.cam.zt });
  function drag(dx, dy) {                                                      // the thumb moved this many screen units: returns what the crosshair should move
    S.idle = 0; S.moved = Math.hypot(dx, dy);
    const L = level(); if (!L || !S.tgt || S.tgt.dead) return [dx, dy];
    const p = toS(S.tgt.x + S.tgt.w / 2, S.tgt.y + S.tgt.h / 2), r = edge(S.tgt) * ST.S.cam.zt + 24;
    const k = Math.hypot(p.x - aimCursor.sx, p.y - aimCursor.sy) < r && S.moved < 26 ? 1 - (1 - T.friction) * (L / 2) : 1;
    return [dx * k, dy * k];
  }
  function lock(e) { S.tgt = e || null; if (e) { const p = toS(e.x + e.w / 2, e.y + e.h / 2); S.sx = p.x; S.sy = p.y; S.grabs++; S.lockT = 90; } }
  function stick(pad) {                                                        // once per logic step, before the crosshair is turned into a world point
    const L = level(); S.idle++;
    if (pad && S.idle <= 1 && L) {                                             // a pad stick sets the crosshair directly, so the help is a pull toward the ship it is near
      let b = null, bd = T.grab * 1.7 * L / 2; for (const e of enemies) { if (e.dead || e.isAlly || e._god) continue; const p = toS(e.x + e.w / 2, e.y + e.h / 2), d = Math.hypot(p.x - aimCursor.sx, p.y - aimCursor.sy) - edge(e) * ST.S.cam.zt; if (d < bd) { bd = d; b = p; } }
      if (b) { aimCursor.sx += (b.x - aimCursor.sx) * 0.55 * L / 2; aimCursor.sy += (b.y - aimCursor.sy) * 0.55 * L / 2; }
    } if (S.lockT > 0) S.lockT--;
    if (!L || !byThumb() || !player || player.dead) { S.tgt = null; return; }
    const cx = aimCursor.sx, cy = aimCursor.sy, k = L / 2;
    if (S.tgt && (S.tgt.dead || enemies.indexOf(S.tgt) < 0)) S.tgt = null;
    if (S.tgt) {
      const p = toS(S.tgt.x + S.tgt.w / 2, S.tgt.y + S.tgt.h / 2), off = Math.hypot(p.x - cx, p.y - cy) - edge(S.tgt) * ST.S.cam.zt;
      if (off > T.hold && S.lockT <= 0 || p.x < -80 || p.y < -80 || p.x > GAME_W + 80 || p.y > GAME_H + 80) S.tgt = null;
      else {
        aimCursor.sx += (p.x - S.sx) * k; aimCursor.sy += (p.y - S.sy) * k;      // ride along with it
        if (S.idle > T.rest && S.tgt.w < 300) { aimCursor.sx += (p.x - aimCursor.sx) * T.pull * k; aimCursor.sy += (p.y - aimCursor.sy) * T.pull * k; }
        S.sx = p.x; S.sy = p.y; return;
      }
    }
    let best = null, bd = T.grab * k * 1.2;
    for (const e of enemies) { if (e.dead || e.isAlly || e._god) continue; const p = toS(e.x + e.w / 2, e.y + e.h / 2), d = Math.hypot(p.x - cx, p.y - cy) - edge(e) * ST.S.cam.zt; if (d < bd) { bd = d; best = e; } }
    if (best) lock(best), S.lockT = 0;
  }
  // tap: jump to the ship under the finger, or to the one nearest the crosshair
  function tapLock(sx, sy) {
    let best = null, bd = 130;
    for (const e of enemies) { if (e.dead || e.isAlly || e._god) continue; const p = toS(e.x + e.w / 2, e.y + e.h / 2), d = Math.hypot(p.x - sx, p.y - sy) - edge(e) * ST.S.cam.zt; if (d < bd) { bd = d; best = e; } }
    if (!best) return false;
    const p = toS(best.x + best.w / 2, best.y + best.h / 2); aimCursor.sx = Math.max(16, Math.min(GAME_W - 16, p.x)); aimCursor.sy = Math.max(16, Math.min(GAME_H - 16, p.y)); lock(best);
    ST.buzz(12, "lock"); return true;
  }
  function draw(c2) {                                                          // corner brackets round what the crosshair is holding
    const e = S.tgt; if (!e || e.dead) return;
    const p = toS(e.x + e.w / 2, e.y + e.h / 2), r = Math.min(120, Math.max(e.w, e.h) * 0.5 * ST.S.cam.zt + 8), q = r * 0.35;
    c2.save(); c2.strokeStyle = "#ffe08a"; c2.globalAlpha = 0.75; c2.lineWidth = 2; c2.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c2.moveTo(p.x + sx * r, p.y + sy * (r - q)); c2.lineTo(p.x + sx * r, p.y + sy * r); c2.lineTo(p.x + sx * (r - q), p.y + sy * r); }
    c2.stroke(); c2.restore();
  }
  function reset() { S.tgt = null; S.idle = 0; S.bends = 0; S.leads = 0; S.grabs = 0; S.lockT = 0; }
  return { T, S, level, ray, shot, pick, hookPick, drag, stick, tapLock, lock, draw, reset, toS, wide };
})();
