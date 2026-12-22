// saw.js - the Ripsaw, Story Mode's sixth gun (V1.13). Module SAW.
//
// You throw a blade. It flies out, grinds through whatever it meets (slower while it is inside a ship), then comes home by itself, cutting on
// the way back too. Catch it and throw again. It never needs setting up and never makes you stop: flying around is how you aim the way back.
// It is the second combo hub next to the ball, but one that moves:
//   hitscan through a blade   the shot splits off it at up to three ships, and the blade heats up
//   burst shell on a blade    kicked: it shoots off the way the shell was going and every cut explodes
//   utility bullets on it     it swallows them and sprays them sideways while it spins
//   missiles near it          they ride it (four at most) and go off one by one inside whatever it cuts
//   through a device beam     it is live: its cuts take shields down
//   the arc beam on it        it is tied to you: the beam between you cuts too (guns.js)
//   hook it                   it follows your crosshair on the rope, never stops cutting
//   parry it coming home      a volley: it shoots back out burning, twice the damage and twice as deep, hotter each time (four levels)
//   dash into it              same, without the timing, one level
//   it touches a ball         the ball is knocked flying as a launched ball
// It also eats small enemy shots it flies through.
const SAW = (function () {
  "use strict";
  const T = {
    r: { Comet: 13, Vengeance: 15, Retribution: 19 },
    speed: 15, back: 29, recall: 33, range: 430, turn: 9, turnDrag: 0.78, pull: 3.2, drag: 0.98, turnHome: 0.16, home: 0.035, homeR: 210,
    grind: 0.28, grindMax: 34, tick: 4, dull: 0.35, dullStep: 0.06, dmg: 0.36, pen: 0.5, backMul: 1, recallMul: 1.35, catchR: 16,
    hot: 0.4, hotSpeed: 0.1, hotMax: 4, hotLife: 420,
    kick: 150, kickSpeed: 1.5, kickAoe: 80, kickDmg: 0.7, load: 14, spit: 3, riders: 4, riderGap: 8, zap: 240, split: 2, splitDmg: 0.6, splitR: 620,
    fire: 110, fireSpeed: 31, fireDmg: 2, fireTick: 2, fireReach: 1.7,      // parried: straight back out, burning
    hover: 180, life: 900, eat: 8, steer: 17,
  };
  const list = [], S = { have: 2, max: 2, throws: 0, catches: 0, volleys: 0, slips: 0, kicks: 0, splits: 0, loads: 0, rides: 0, zaps: 0, ate: 0, banks: 0, cuts: 0, recalls: 0, ties: 0, best: 0 };
  const K = () => GN.K;
  const cx = (w) => w.x + w.w / 2, cy = (w) => w.y + w.h / 2;
  const radius = () => Math.round((T.r[currentShipName] || 14) * (T.rk || 1));
  const sty = (k, n) => { if (typeof STY !== "undefined") STY.feed(k, n); };
  const say = (w, txt, col, size) => FX.label(cx(w), cy(w) - w.r - 10, txt, col, size || 12, 38);
  function reset(n) { list.length = 0; for (const k in S) S[k] = 0; S.max = S.have = n || 2; }
  const ready = () => S.have > 0;
  const live = () => list.filter(w => !w.dead);

  function throwOne(a, from) {
    if (S.have <= 0) return false;
    const c = K().pc(), r = radius(), k = 0.45;
    S.have--; S.throws++; GN.S.last = "saw";
    const w = { _saw: true, w: r * 2, h: r * 2, r, x: 0, y: 0, vx: Math.cos(a) * T.speed + player.vx * k, vy: Math.sin(a) * T.speed + player.vy * k, st: "out", trav: 0, t: 0, spin: Math.random() * 6, hot: 0, hotT: 0, kick: 0, load: 0, riders: [], zap: 0,
      grind: 0, tk: new Map(), n: new Map(), node: null, dead: false, hov: 0, mul: 1, tied: 0, bank: 0 };
    w.x = c.x + Math.cos(a) * player.w * 0.5 - r; w.y = c.y + Math.sin(a) * player.w * 0.5 - r;
    list.push(w); if (typeof SND !== "undefined") SND.play("saw"); else playSound("shoot_railgun", { volume: 0.35, pitch: 1.7 });
    FX.muzzle(player, a, { size: 6, playerColor: "#ff5fa2", fireInterval: 14 }); K().buzz(12, "saw");
    return true;
  }
  function heat(w, n) { w.hot = Math.min(T.hotMax, w.hot + (n || 1)); w.hotT = T.hotLife; if (w.hot > S.best) S.best = w.hot; }
  const HOT = ["#ff5fa2", "#ff9a4a", "#ffd24a", "#fff2b0", "#ffffff"];
  const colOf = (w) => K().isVeng() && w.hot === 0 ? "#ff2a3a" : HOT[w.hot];

  function recall() {
    let n = 0; for (const w of list) { if (w.dead || w.st === "held") continue; w.st = "back"; w.slowT = 0; w.fast = true; w.hov = 0; n++; }
    if (n) { S.recalls++; K().buzz(12, "recall"); if (typeof SND !== "undefined") SND.play("recall"); }
    return n;
  }
  function hover(on) { for (const w of list) if (!w.dead && w.st !== "held") { if (on) { w.st = "hover"; w.hov = T.hover; } } }
  function unhook(w) { if (w.st === "held") { w.st = "back"; w.fast = false; } }
  function relaunch(w, a, n, word) {                             // knocked back out: a parry or a dash catch
    const sp = T.speed * (1 + T.hotSpeed * (w.hot + n)) * 1.15; heat(w, n);
    w.st = "out"; w.trav = 0; w.t = 0; w.fast = false; w.fire = 0; w.slowT = 0; w.grind = 0; w.tk.clear(); w.n.clear(); w.vx = Math.cos(a) * sp; w.vy = Math.sin(a) * sp; w.safe = 10;
    FX.ring("ring", cx(w), cy(w), 6, 46, 11, colOf(w), 0.95, 3); say(w, word + (w.hot > 1 ? " x" + w.hot : ""), colOf(w), 12 + w.hot);
  }
  function parry(a, R, arc, perfect) {                           // called while the parry is up: returns how many blades it knocked away
    const c = K().pc(); let n = 0;
    for (const w of list) {
      if (w.dead || w.st === "held" || (w.safe || 0) > 0 || (w.st === "out" && w.t < 14)) continue;
      const dx = cx(w) - c.x, dy = cy(w) - c.y;
      if (Math.hypot(dx, dy) > R + w.r + 16) continue;           // from any side: it is your blade
      const fa = AIM.shot(a, T.fireSpeed); relaunch(w, fa, perfect ? 2 : 1, "VOLLEY"); S.volleys++; n++;
      { const v = T.fireSpeed * (T.speed / 15) * (1 + T.hotSpeed * w.hot * 0.5); w.vx = Math.cos(fa) * v; w.vy = Math.sin(fa) * v; w.fire = T.fire; FX.burst(cx(w), cy(w), 14, 6, 20, 2.8, "#ff8a2a"); FX.shake("heavyFire", 2.4); } sty("volley", 60 + 30 * w.hot);
      if (typeof SND !== "undefined") SND.play("volley", { pitch: 0.9 + 0.15 * w.hot });
    }
    return n;
  }
  function struck(w, tgt, chain, charged) {                      // a hitscan bent on this blade: it splits, and the blade heats up
    const k = K(), W = k.ws(), x = cx(w), y = cy(w), o = [];
    for (const e of enemies) { if (e.dead || e.isAlly || e === tgt) continue; const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y); if (d <= T.splitR) o.push({ e, d }); }
    o.sort((p, q) => p.d - q.d);
    for (const { e } of o.slice(0, T.split)) {
      const a = Math.atan2(e.y + e.h / 2 - y, e.x + e.w / 2 - x), h = k.castRay(x, y, a, T.splitR + 200).find(q => q.e === e) || { x: e.x + e.w / 2, y: e.y + e.h / 2 };
      beamFlashes.push({ x1: x, y1: y, x2: h.x, y2: h.y, life: 10, maxLife: 10, color: "#ffd0e4", width: charged ? 6 : 3 });
      k.strike(e, h.x, h.y, a, W.damage * (charged ? 6 : 2) * T.splitDmg, W.penetration * 2, "ballistic", 5, "#ff9ac4", { _gn: "ray", _elecPost: true, _elecF: 0.3, armorStrip: charged ? 3 : 1 });
    }
    heat(w, charged ? 2 : 1); S.splits++; say(w, "SPLIT x" + (1 + Math.min(T.split, o.length)), "#ff9ac4"); sty("split", 60); k.buzz(18, "split");
    if (w.st === "back") w.st = "out", w.trav = T.range * 0.6;
  }
  function shells(bullets) {
    for (const w of list) {
      if (w.dead) continue; const x = cx(w), y = cy(w);
      for (const b of bullets) {
        if (b.dead || b._noHit) continue;
        if (b._gc) {
          const bx = b.x + b.w / 2, by = b.y + b.h / 2;
          if (K().segDist(x, y, bx - (b.vx || 0), by - (b.vy || 0), bx, by) > w.r + 12 + Math.max(b.w, b.h) * 0.5) continue;
          b.dead = true; const a = Math.atan2(b.vy, b.vx), sp = T.speed * T.kickSpeed;
          if (w.st !== "held") { w.st = "out"; w.trav = 0; w.vx = Math.cos(a) * sp; w.vy = Math.sin(a) * sp; w.fast = false; }
          w.kick = T.kick; heat(w, 1); S.kicks++; say(w, "KICKED", "#ffb84a", 13); FX.ring("ring", x, y, 6, 54, 12, "#ffb84a", 0.95, 3); FX.shake("heavyFire", 1.4); sty("kick", 65); K().buzz(25, "kick");
        } else if (b._gn === "rapid" && !b._orbit && !b._spat && w.load < T.load) {
          if (Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y) > w.r + 12) continue;
          b.dead = true; w.load++; S.loads++; if (w.load === 5) { say(w, "LOADED", "#9cff8a"); sty("load", 40); }
        } else if (K().isMsl(b) && !b._hooked && !b._nuke && w.riders.length < T.riders) {
          if (Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y) > w.r + 46) continue;
          b.dead = true; w.riders.push({ damage: b.damage, aoe: b.aoeRadius || 60, pen: b.penetration || 1 }); S.rides++; say(w, "RIDER x" + w.riders.length, "#ff7a5a"); if (w.riders.length === 1) sty("ride", 45);
        }
      }
    }
  }
  const tie = (w) => { w.tied = 14; w.zap = Math.max(w.zap, 14); S.ties++; };

  function cut(w, e) {
    const k = K(), W = k.ws(), x = cx(w), y = cy(w), a = Math.atan2(w.vy, w.vx), ex = e.x + e.w / 2, ey = e.y + e.h / 2;
    const da = Math.atan2(y - ey, x - ex), rr = Math.min(Math.hypot(x - ex, y - ey), Math.min(e.w, e.h) * 0.42), own = e.mod || e.kit && !KIT.small(e), px = own ? x : ex + Math.cos(da) * rr, py = own ? y : ey + Math.sin(da) * rr;
    const seen = w.n.get(e) || 0; w.n.set(e, seen + 1); const mul = (1 + T.hot * w.hot) * (w.fast ? T.recallMul : 1) * (w.fire > 0 ? T.fireDmg : Math.max(T.dull, 1 - seen * T.dullStep));      // each cut into the same ship bites less until you throw it again: a giant is not a free lunch
    if (w.zap > 0) { GN.shock(e, 0.6); S.zaps++; }
    k.vx({}); S.cuts++;
    const src = GN.S.src; GN.S.src = { mode: 5, alt: w.fast || w.st === "held" || w.hot > 0 };
    k.strike(e, px, py, a, W.damage * T.dmg * (currentShipName === "Comet" ? 0.82 : 1) * mul, W.penetration * T.pen, "laser", 3, colOf(w), { _gn: "ray", _sawCut: true });
    if (w.fire > 0 && !e.dead) { CB.addStatus(e, "burn", 70, { dps: W.damage * 0.12 }); if (frameCount % 2 === 0) FX.burst(x, y, 4, 5, 14, 2.4, "#ffb04a"); }
    if (!e.dead && w.kick > 0 && (w.kb || 0) <= frameCount) {
      w.kb = frameCount + 9; k.boom({ x: x - 1, y: y - 1, w: 2, h: 2, aoeRadius: T.kickAoe, damage: W.damage * T.kickDmg * mul, penetration: W.penetration, category: "ballistic", color: "#ffb84a" });
    }
    if (w.riders.length && (w.rt || 0) <= frameCount) {
      w.rt = frameCount + T.riderGap; const m = w.riders.pop();
      k.boom({ x: x - 1, y: y - 1, w: 2, h: 2, aoeRadius: m.aoe * 1.2, damage: m.damage * 1.3, penetration: m.pen, category: "missile", color: "#ff7a5a" });
    }
    GN.S.src = src;
    if (frameCount % 3 === 0) FX.burst(x, y, 3, 4, 10, 1.6, colOf(w));
  }
  function caught(w) {
    w.dead = true; S.have = Math.min(S.max, S.have + 1); S.catches++;
    ST.addMomentum(4); const c = K().pc(); FX.ring("ring", c.x, c.y, player.w * 0.4, player.w * 1.1, 8, colOf(w), 0.7, 2); K().buzz(8, "catch");
    if (typeof SND !== "undefined") SND.play("catch");
  }
  function tick() {
    if (!player) return; const c = K().pc(), hk = GN.S.hook && GN.S.hook.st === "on" ? GN.S.hook.ref : null;
    for (const w of list) {
      if (w.dead) continue;
      w.t++; if (w.hotT > 0 && --w.hotT === 0) w.hot = 0; if (w.kick > 0) w.kick--; if (w.zap > 0) w.zap--; if (w.tied > 0) w.tied--; if (w.safe > 0) w.safe--; if (w.fire > 0) w.fire--; if (w.bank > 0) w.bank--;
      const x0 = cx(w), y0 = cy(w);
      if (hk === w) w.st = "held"; else if (w.st === "held") w.st = "back";
      // what is it inside right now?
      let inside = null; for (const e of enemies) { if (e.dead || e.isAlly) continue; if (e.mod ? SH.probe(e, x0, y0, w.r * 0.7) : e.kit && !KIT.small(e) ? KIT.probe(e, x0, y0, w.r * 0.8) : Math.hypot(e.x + e.w / 2 - x0, e.y + e.h / 2 - y0) <= Math.min(e.w, e.h) * 0.45 + w.r * 0.8) { inside = inside || []; inside.push(e); } }
      if (inside) { w.grind++; for (const e of inside) { if ((w.tk.get(e) || 0) <= frameCount) { w.tk.set(e, frameCount + (w.fire > 0 ? T.fireTick : T.tick)); cut(w, e); } } } else w.grind = Math.max(0, w.grind - 2);
      const slow = inside && w.grind < T.grindMax ? T.grind : 1;
      if (w.st === "out") {
        // it leans toward a ship that is nearly in its way
        const a = Math.atan2(w.vy, w.vx); let best = null, bd = T.homeR; if (!inside) for (const e of enemies) { if (e.dead || e.isAlly) continue; const dx = e.x + e.w / 2 - x0, dy = e.y + e.h / 2 - y0, d = Math.hypot(dx, dy); if (d < bd && Math.abs(angleDelta(a, Math.atan2(dy, dx))) < 0.9) { bd = d; best = Math.atan2(dy, dx); } }
        let sp = Math.hypot(w.vx, w.vy) * (slow === 1 ? T.drag : 1), na = best === null ? a : a + Math.max(-T.home, Math.min(T.home, angleDelta(a, best)));
        w.vx = Math.cos(na) * sp; w.vy = Math.sin(na) * sp; w.x += w.vx * slow; w.y += w.vy * slow; w.trav += sp * slow;
        if (w.trav >= T.range * (1 + 0.12 * w.hot) * (w.fire > 0 ? T.fireReach : 1) || sp < 6.5) { w.st = "back"; w.slowT = T.turn; w.fire = 0; w.tk.clear(); w.n.clear(); }
      } else if (w.st === "hover") {
        w.vx *= 0.8; w.vy *= 0.8; w.x += w.vx; w.y += w.vy; if (--w.hov <= 0) { w.st = "back"; w.slowT = 0; w.tk.clear(); w.n.clear(); }
      } else if (w.st === "held") {                              // on the rope: it chases the crosshair
        const dx = aimCursor.x - x0, dy = aimCursor.y - y0, d = Math.hypot(dx, dy) || 1, sp = Math.min(T.steer, d * 0.3); w.vx += (dx / d * sp - w.vx) * 0.35; w.vy += (dy / d * sp - w.vy) * 0.35; w.x += w.vx * Math.max(0.6, slow); w.y += w.vy * Math.max(0.6, slow);
        const px = cx(w) - c.x, py = cy(w) - c.y, L = 420, m = Math.hypot(px, py); if (m > L) { w.x -= px / m * (m - L); w.y -= py / m * (m - L); }
        for (const h of K().castRay(c.x, c.y, Math.atan2(cy(w) - c.y, cx(w) - c.x), Math.min(L, m))) if ((w.tk.get(h.e) || 0) <= frameCount) { w.tk.set(h.e, frameCount + T.tick * 3); GN.S.src = { mode: 5, alt: true }; K().strike(h.e, h.x, h.y, 0, K().ws().damage * T.dmg * 0.5, K().ws().penetration * T.pen, "laser", 2, "#ff9ac4", { _gn: "ray", _rope: true }); GN.S.src = null; }
      } else if (w.slowT > 0) {                                  // the turn: it hangs at the end of its flight for a moment...
        w.slowT--; w.vx *= T.turnDrag; w.vy *= T.turnDrag; w.x += w.vx * slow; w.y += w.vy * slow; if (w.slowT <= 0) { const q = Math.atan2(c.y - y0, c.x - x0); w.vx = Math.cos(q) * 3; w.vy = Math.sin(q) * 3; }
      } else {                                                   // ...then snaps home, fast. It always finds you
        const dx = c.x - x0, dy = c.y - y0, d = Math.hypot(dx, dy) || 1, want = Math.atan2(dy, dx), top = (w.fast ? T.recall : T.back) + Math.hypot(player.vx || 0, player.vy || 0) * 0.6;
        const a = Math.atan2(w.vy, w.vx), sp0 = Math.hypot(w.vx, w.vy), na = a + Math.max(-T.turnHome * 3, Math.min(T.turnHome * 3, angleDelta(a, want))), sp = Math.min(top, sp0 + T.pull);
        w.vx = Math.cos(na) * sp; w.vy = Math.sin(na) * sp; if (d < 90) { w.vx = dx / d * sp; w.vy = dy / d * sp; }
        w.x += w.vx * slow; w.y += w.vy * slow;
        const d2 = Math.hypot(cx(w) - c.x, cy(w) - c.y);
        if (d2 < player.w * 0.5 + T.catchR || (d < 60 && d2 > d)) {
          if (ST.S.dashT > 0 && !player.dead) { relaunch(w, AIM.shot(K().aimAngle(), T.speed), 1, "SLIP"); S.slips++; sty("slip", 70); }
          else { caught(w); continue; }
        }
      }
      const x = cx(w), y = cy(w);
      for (const bm of GN.S.beams) if (K().segX(x0, y0, x, y, bm.x1, bm.y1, bm.x2, bm.y2)) { if (w.zap < 30) { say(w, "LIVE", "#c46bff"); sty("live", 45); } w.zap = T.zap; }
      if (w.load > 0 && w.t % T.spit === 0) {                    // sprays what it swallowed, off both edges
        const W = K().ws(), a = w.t * 0.9, s = GN.S.src; w.load--;
        playerBullets.push({ x: x + Math.cos(a) * w.r - 2, y: y + Math.sin(a) * w.r - 2, w: 4, h: 4, vx: Math.cos(a) * 13, vy: Math.sin(a) * 13, damage: W.damage * 0.25, category: "laser", weaponSize: 2, penetration: W.penetration * 0.4, color: "#9cff8a", maxRange: 330, distTraveled: 0,
          _isPlayerBullet: true, _gn: "rapid", _spat: true, vengeanceShot: K().isVeng() || undefined, _gm: 5, _ga: true }); GN.S.src = s;
      }
      for (const b of enemyBullets) if (!b.dead && !b.missile && !b.visualOnly && Math.hypot(b.x + (b.w || 0) / 2 - x, b.y + (b.h || 0) / 2 - y) < w.r + T.eat) { b.dead = true; S.ate++; FX.burst(x, y, 2, 3, 8, 1.4, "#cfe0ee"); }
      if (w.bank <= 0) for (const b of playerBullets) if (b._ball && !b.dead && !b._hooked && Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y) < w.r + 12) { GN.launchBall(b, Math.atan2(w.vy, w.vx), false); w.bank = 40; S.banks++; say(w, "BANK", "#ffe14a"); sty("bank", 60); }
      w.spin += 0.55 + 0.1 * w.hot;
      if (w.t > T.life && w.st !== "held") { w.st = "back"; w.fast = true; }
      const bw = window.quadW || GAME_W, bh = window.quadH || GAME_H; if (w.st === "out" && (x < 0 || y < 0 || x > bw || y > bh)) { w.st = "back"; w.slowT = T.turn; w.tk.clear(); w.n.clear(); }
    }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].dead) list.splice(i, 1);
    if (S.have + list.length < S.max) S.have = S.max - list.length;   // a blade can never be lost for good
  }
  // blades as bend points for a hitscan (guns.js trace)
  function nodes() {
    const o = []; for (const w of list) { if (w.dead || w.st === "held") continue; const n = w.node || (w.node = { w: 2, h: 2, _ball: true, _isSaw: true, saw: w }); n.x = cx(w) - 1; n.y = cy(w) - 1; n.r = w.r + 16; n.dead = false; o.push(n); }
    return o;
  }
  const at = (x, y, pad) => { for (const w of list) if (!w.dead && Math.hypot(cx(w) - x, cy(w) - y) <= pad + w.r * 0.5) return w; return null; };

  let _disc = {};
  function disc(r, col) {                                        // the toothed disc, drawn once per size and colour
    const key = r + col; if (_disc[key]) return _disc[key];
    const s = Math.ceil(r * 2 + 10) * 2, cv = document.createElement("canvas"); cv.width = cv.height = s; const c = cv.getContext("2d"); c.translate(s / 2, s / 2); c.scale(2, 2);
    const N = 14; c.beginPath(); for (let k = 0; k < N; k++) { const a = k / N * 6.2832, b = a + 6.2832 / N * 0.72; c.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); c.lineTo(Math.cos(b) * (r + 3), Math.sin(b) * (r + 3)); } c.closePath();
    const g = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r + 3); g.addColorStop(0, "#2b3038"); g.addColorStop(0.55, "#9fb0c0"); g.addColorStop(0.8, "#e8f0f8"); g.addColorStop(1, col); c.fillStyle = g; c.fill(); c.strokeStyle = col; c.lineWidth = 1.4; c.stroke();
    c.strokeStyle = "rgba(20,26,34,0.6)"; c.lineWidth = 1.2; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.2832; c.beginPath(); c.arc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.14, 0, 6.2832); c.stroke(); }
    c.fillStyle = col; c.beginPath(); c.arc(0, 0, r * 0.2, 0, 6.2832); c.fill();
    return (_disc[key] = cv);
  }
  function draw(c2) {
    if (!list.length) return; c2.save();
    for (const w of list) {
      if (w.dead) continue; const x = cx(w), y = cy(w), col = colOf(w), a = Math.atan2(w.vy, w.vx), sp = Math.hypot(w.vx, w.vy);
      c2.globalAlpha = 0.20 + 0.05 * w.hot; c2.strokeStyle = col; c2.lineCap = "round"; c2.lineWidth = w.r * 1.5; c2.beginPath(); c2.moveTo(x - Math.cos(a) * sp * 3.4, y - Math.sin(a) * sp * 3.4); c2.lineTo(x, y); c2.stroke();
      c2.globalAlpha = 0.5; c2.lineWidth = 2; c2.beginPath(); c2.moveTo(x - Math.cos(a) * sp * 5, y - Math.sin(a) * sp * 5); c2.lineTo(x, y); c2.stroke();
      if (w.fire > 0) {                                          // burning: a tail of flame behind it
        const f = Math.min(1, w.fire / 25), ca = Math.cos(a), sa = Math.sin(a); c2.globalCompositeOperation = "lighter";
        for (let k = 0; k < 9; k++) { const d = k * w.r * 0.95, j = Math.sin(w.t * 1.7 + k * 2.1) * w.r * 0.09 * k; LOOK.light(c2, x - ca * d - sa * j, y - sa * d + ca * j, w.r * (2.7 - k * 0.2), k < 2 ? "#ffe08a" : k < 5 ? "#ff8a2a" : "#e2361a", f * (0.8 - k * 0.075)); }
        c2.globalCompositeOperation = "source-over"; if (w.t % 2 === 0) FX.burst(x - ca * w.r, y - sa * w.r, 1, 2.2, 16, 2, "#ff9a3c");
      }
      if (w.kick > 0) { c2.globalAlpha = 0.32 + 0.12 * Math.sin(w.t * 0.5); c2.fillStyle = "#ff8a2a"; c2.beginPath(); c2.arc(x, y, w.r + 11, 0, 6.2832); c2.fill(); }
      if (w.zap > 0) { c2.globalAlpha = 0.8; c2.strokeStyle = "#d8b0ff"; c2.lineWidth = 1.6; c2.beginPath(); for (let k = 0; k <= 18; k++) { const an = k / 18 * 6.2832 + w.t * 0.2, q = w.r + 7 + (((k * 7 + w.t * 3) % 5) - 2) * 1.8; c2[k ? "lineTo" : "moveTo"](x + Math.cos(an) * q, y + Math.sin(an) * q); } c2.stroke(); }
      c2.globalAlpha = 1; const cv = disc(w.r, col), s = cv.width / 2; c2.save(); c2.translate(x, y); c2.rotate(w.spin); c2.drawImage(cv, -s / 2, -s / 2, s, s); c2.restore();
      for (let k = 0; k < w.riders.length; k++) { const an = w.spin * 0.4 + k * 1.5708; c2.save(); c2.translate(x + Math.cos(an) * (w.r + 5), y + Math.sin(an) * (w.r + 5)); c2.rotate(an); c2.fillStyle = "#ff7a5a"; c2.fillRect(-3, -2.5, 9, 5); c2.fillStyle = "#fff"; c2.fillRect(5, -1.5, 3, 3); c2.restore(); }
      if (w.load > 0) { c2.fillStyle = "#9cff8a"; for (let k = 0; k < Math.min(8, w.load); k++) { const an = -w.spin * 0.6 + k * 0.785; c2.fillRect(x + Math.cos(an) * (w.r + 4) - 1.5, y + Math.sin(an) * (w.r + 4) - 1.5, 3, 3); } }
    }
    c2.restore();
  }
  const info = () => ({ have: S.have, max: S.max, out: list.length, st: list.map(w => w.st), hot: list.map(w => w.hot) });
  return { T, S, list, reset, ready, throwOne, recall, hover, unhook, parry, struck, shells, tie, tick, nodes, at, draw, info, heat, live, count: () => S.have, max: () => S.max,
    frac: () => S.max ? S.have / S.max : 0 };
})();
