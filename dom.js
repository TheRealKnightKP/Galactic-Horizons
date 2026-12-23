// dom.js - the Dominion, the boss of Long Shadow (V1.24.0). Module DOM. Story Mode only. The ship itself, its parts and its old attacks are in ships.js; only a boss has these.
//
//   1  THE BROADSIDE  its front pods swell up before they fire a wall. A swollen pod is charged: a spark or enough heat blows it up, the hook rips it off, and then it is your rocket
//   2  THE TOWLINE    it has a hook too. It reels you into its ram. A BLADE cuts the line and the end whips back. Or boost against it until its nose comes off
//   3  THE RAY        its heart fires one enormous line. A BALL bends light, like it always does: put one in the line and the ray goes back where it came from. Rocks are cover
const DOM = (function () {
  "use strict";
  const T = {
    cd: { broad: 420, tow: 480, ray: 330 }, podHeat: 3, podHp: 0.04, podHit: 0.06, podStun: 90, fuse: 540,
    speed: 21, reach: 900, reel: 2.3, ram: 0.22, tug: 100, cutHp: 0.06, cutStun: 130, noseHp: 0.07,
    width: 24, ball: 62, turnHp: 0.11, turnStun: 150, burn: 0.13, heart: 2.5,
  };
  const ATK = { broad: { wind: 120, freeze: 96, len: 168, gap: 60 }, tow: { wind: 46, freeze: 34, len: 520, gap: 60 }, ray: { wind: 175, freeze: 128, len: 232, gap: 80 } }, SIG = ["", "broad", "tow", "ray"];
  const S = { said: {}, tow: null, n: 0 }, mx = (e) => e.x + e.w / 2, my = (e) => e.y + e.h / 2, px = () => mx(player), py = () => my(player), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const say = (x, y, s, c, z, t) => FX.label(x, y, s, c, z || 14, t || 60), snd = (n, x, o) => SND.play(n, Object.assign({ x }, o));
  const is = (e) => !!e && !!e.mod && !e.isAlly && !!(e._boss || e._tricks) && window.gameMode === "story", O = (e) => e._dom || (e._dom = { b: { ph: 1, cd: 0 }, cds: { broad: 120, tow: 0, ray: 0 }, heat: {}, last: "" });
  const pod = (e, id) => { const P = SH.parts()[id]; return SH.toW(e, P.cx, P.cy); }, nose = (e) => SH.toW(e, 14, 240), heart = (e) => SH.toW(e, SH.HEART.x, SH.HEART.y), pods = (e) => ["podFT", "podFB"].filter(id => !e.mod.parts[id].gone);
  function reset() { S.said = {}; S.tow = null; }
  function tell(k) { if (S.said[k]) return; const L = window.GH_BOSS && GH_BOSS[k]; if (L) { S.said[k] = 1; RX.speak(L[Math.random() * L.length | 0]); } }
  const lose = (e, f, st) => { e.hp = Math.max(1, e.hp - e.maxHp * f); e.stunTimer = Math.max(e.stunTimer || 0, st || 0); }, strip = (e, n) => { for (const id in e.mod.parts) { const p = e.mod.parts[id]; if (!p.gone && p.plate > 0) p.plate = Math.max(0, p.plate - n); } }, boom = (n) => { addShake(n); FX.hitStop(4); GN.K.buzz(60, "boss"); };
  // ships.js asks what to do next
  function pick(e) { if (!is(e)) return null; const o = O(e), k = SIG[o.b.ph]; if (o.cds[k] > 0 || o.last === k && Math.random() < 0.5 || k === "broad" && !pods(e).length || k === "tow" && e.mod.parts.nose.gone) { o.last = ""; return null; } o.last = k; o.cds[k] = T.cd[k]; o.heat = {}; return k; }
  const doing = (e, k) => is(e) && e.mod.cur && e.mod.cur.kind === k && !(e.stunTimer > 0) ? e.mod.cur : null, swollen = (e) => { const c = doing(e, "broad"); return c && c.t > 14 && c.t < ATK.broad.wind ? c : null; }, ending = (e, gap) => { e.mod.cur = null; e.mod.gap = gap || 70; };

  // ── 1. The broadside ───────────────────────────────────────
  function near(e, x, y) { let b = null, bd = 150; for (const id of pods(e)) { const w = pod(e, id), d = Math.hypot(w.x - x, w.y - y); if (d < bd) { bd = d; b = id; } } return b; }
  function blow(e, id) { const w = pod(e, id), n = debris.length; SH.breakPart(e, id); if (debris.length > n) { const d = debris[debris.length - 1]; d.dead = true; _debrisArea -= d.w * d.h; } lose(e, T.podHp, T.podStun); strip(e, 0.25); RX.note("blast", 90); RX.blast(w.x, w.y, 190, 6, { skip: e }); boom(6); say(w.x, w.y - 30, "POD BLOWN", "#ffb04a", 18, 70); if (!pods(e).length) ending(e); }
  // the hook has the ship while a pod is swollen (react.js rip): the pod comes along
  function rip(h, e) {
    if (!is(e) || !swollen(e)) return false; const id = near(e, h.x, h.y) || pods(e).map(i => [Math.hypot(pod(e, i).x - px(), pod(e, i).y - py()), i]).sort((a, b) => a[0] - b[0]).map(q => q[1])[0]; if (!id) return false; const w = pod(e, id), n0 = debris.slice(); SH.breakPart(e, id); const d = debris.find(q => !n0.includes(q)); if (!d) return false;
    _debrisArea -= d.w * d.h; d.w = d.h = 92; _debrisArea += d.w * d.h; d.x = w.x - 46; d.y = w.y - 46; d.vx = d.vy = 0; d.hp = d.maxHp = 1800; d.life = 1500; d._from = e; d._own = frameCount + 30; d._free = 0; d._rocket = 1; d._fuse = T.fuse; d._live = "charged"; lose(e, T.podHp, T.podStun); const p = GN.K.pc();
    Object.assign(h, { kind: "debris", ref: d, heavy: false, L: clamp(Math.hypot(w.x - p.x, w.y - p.y), GN.T.hook.minL, 340), w: GN.T.hook.wLight, lx: d.x, ly: d.y, t: GN.T.hook.life }); boom(5); snd("rip", w.x); RX.note("rip", 100); RX.note("pod", 120); say(w.x, w.y - 30, "THE POD IS YOURS", "#9cff8a", 18, 70); tell("pod"); if (!pods(e).length) ending(e); return true;
  }
  // react.js: it came back
  function rocket(e, d, x, y) { if (!d._rocket || !is(e)) return false; d._rocket = 0; lose(e, T.podHit, 120); strip(e, 0.6); RX.note("rocket", 160); boom(8); say(x, y - 40, "RETURN TO SENDER", "#ffe14a", 20, 80); return false; }
  function wall(e, k) { for (const id of pods(e)) { const w = pod(e, id), a = Math.atan2(py() - w.y, px() - w.x), gap = [-2, 2, 0][k] + (id === "podFT" ? 1 : -1); for (let i = -6; i <= 6; i++) { if (Math.abs(i - gap) <= 1) continue; FOE.shot(e, w.x, w.y, a + i * 0.15, "shell", { sp: 5.6 + k * 0.5 }); } FX.ring("ring", w.x, w.y, 10, 90, 12, "#ffb04a", 0.9, 4); } snd("foeShell", mx(e)); addShake(3); }

  // ── 2. The towline ─────────────────────────────────────────
  function towStep() {
    const q = S.tow; if (!q) return; const e = q.e, n = nose(e); if (e.dead || player.dead || e.mod.parts.nose.gone || !doing(e, "tow")) { S.tow = null; return; }
    if (!q.on) {
      q.x += q.vx; q.y += q.vy; q.d += T.speed; if (Math.hypot(q.x - px(), q.y - py()) < 26 + ST.hurtW() * 0.5) { if (GN.S.parryT > 0) { FOE.swat(null, "PARRIED"); S.tow = null; ending(e); return; } if (!(player.dodgeIFrames > 0)) { q.on = true; q.L = Math.hypot(px() - n.x, py() - n.y); q.pull = 0; snd("grab", px()); addShake(4); say(px(), player.y - 26, "HOOKED! CUT IT", "#ff5a4a", 17, 60); tell("tow"); return; } } if (q.d > T.reach) { S.tow = null; ending(e); } return;
    }
    q.x = px(); q.y = py(); const dx = px() - n.x, dy = py() - n.y, d = Math.hypot(dx, dy) || 1, bo = player.boosting || ST.S.boostOn;
    if (bo && d >= q.L - 12) { q.pull += 1; if (frameCount % 6 === 0) { FX.burst(n.x, n.y, 3, 4, 14, 2, "#ffd27a"); addShake(1); } if (frameCount % 20 === 0) snd("rip", n.x, { volume: 0.5, pitch: 0.7 + q.pull / T.tug }); if (q.pull >= T.tug) return tearNose(e); } else { q.L -= T.reel; q.pull = Math.max(0, q.pull - 0.3); }
    if (d > q.L) { const k = q.L / d, vx = player.vx, vy = player.vy, out = (vx * dx + vy * dy) / d; player.x += (n.x + dx * k - px()); player.y += (n.y + dy * k - py()); if (out > 0) { player.vx -= dx / d * out; player.vy -= dy / d * out; } }
    for (const w of SAW.list) { if (w.dead) continue; const x = GN.K.bcx(w), y = GN.K.bcy(w); if (Math.hypot(x - px(), y - py()) > 58 && GN.K.segDist(x, y, n.x, n.y, px(), py()) < w.r + 16) return cut(e, x, y); }
    if (q.L < 96 || d < 90) { S.tow = null; ending(e, 90); player.dodgeIFrames = 0; FOE.hurtPlayer(T.ram); const a = Math.atan2(py() - n.y, px() - n.x); player.vx = Math.cos(a) * 20; player.vy = Math.sin(a) * 20; player.dodgeIFrames = 30; snd("claw", px()); boom(7); say(px(), player.y - 20, "RAMMED", "#ff5a4a", 17, 50); }
  }
  function cut(e, x, y) { S.tow = null; ending(e, 90); lose(e, T.cutHp, T.cutStun); strip(e, 0.5); const n = nose(e); for (let i = 0; i < 3; i++) beamFlashes.push({ x1: x, y1: y, x2: n.x + (Math.random() - 0.5) * 120, y2: n.y + (Math.random() - 0.5) * 120, life: 14, maxLife: 14, color: "#ffe6b0", width: 5 }); snd("clang", x, { pitch: 1.4 }); snd("rip", n.x); boom(7); RX.note("cut", 200); say(x, y - 24, "CUT LOOSE", "#9cff8a", 20, 80); say(n.x, n.y - 50, "IT WHIPS BACK", "#ffe14a", 16, 70); tell("cut"); }
  function tearNose(e) { const n = nose(e), n0 = debris.slice(); S.tow = null; SH.breakPart(e, "nose"); const d = debris.find(q => !n0.includes(q)); if (d) { d._from = e; d._own = frameCount + 40; d._free = 0; } ending(e, 90); lose(e, T.noseHp, T.cutStun); boom(9); snd("rip", n.x); snd("roar", n.x, { pitch: 1.3 }); RX.note("tug", 220); say(n.x, n.y - 40, "ITS NOSE COMES OFF", "#9cff8a", 22, 90); }

  // ── 3. The ray ─────────────────────────────────────────────
  // the ball that stands in the line, the closest one first
  function lens(e, a, R) { const h = heart(e), x2 = h.x + Math.cos(a) * R, y2 = h.y + Math.sin(a) * R; let b = null, bd = 1e9; for (const q of playerBullets) { if (q.dead || !q._ball) continue; const x = GN.K.bcx(q), y = GN.K.bcy(q), d = Math.hypot(x - h.x, y - h.y); if (d < 120 || d > R + T.ball) continue; if (GN.K.segDist(x, y, h.x, h.y, x2, y2) < T.ball + T.width && d < bd) { bd = d; b = q; } } return b; }
  function turn(e, q) {
    const h = heart(e), x = GN.K.bcx(q), y = GN.K.bcy(q); q.dead = true; for (const [w, c] of [[34, "#ff6a3a"], [12, "#ffffff"]]) { beamFlashes.push({ x1: h.x, y1: h.y, x2: x, y2: y, life: 26, maxLife: 26, color: c, width: w }); beamFlashes.push({ x1: x, y1: y, x2: h.x + 30, y2: h.y + 20, life: 26, maxLife: 26, color: c, width: w }); }
    ending(e, 80); LOOK.explode(h.x, h.y, 380, 0, 0); FX.ring("ring", x, y, 10, 120, 18, "#bff4ff", 1, 6); FX.ring("ring", h.x, h.y, 20, 640, 28, "#ff8a3a", 1, 9); snd("lance", x); snd("boom", h.x); snd("roar", h.x, { pitch: 1.5 }); boom(10); if (!e.mod.parts.ribs.gone) SH.breakPart(e, "ribs"); strip(e, 1); e.stunTimer = T.turnStun; e.mod.heart.flash = 12; e.hp -= e.maxHp * T.turnHp; RX.note("turn", 260); say(x, y - 40, "BENT BACK", "#7fe7ff", 24, 100); tell("turn"); if (e.hp <= 0 && !e.dead) killEnemy(e, "bullet");
  }
  // ships.js runs its attack through here when it is one of these
  function run(e, c) {
    const A = ATK[c.kind], o = O(e);
    if (c.kind === "broad") { if (c.t === 1) { snd("charge", mx(e)); tell("broad"); } if (!pods(e).length) { ending(e); return; } for (let k = 0; k < 3; k++) if (c.t === A.wind + k * 18) wall(e, k); }
    else if (c.kind === "tow") { if (c.t === 1) snd("charge", mx(e)); if (c.t === A.freeze) c.a = Math.atan2(py() + player.vy * 14 - nose(e).y, px() + player.vx * 14 - nose(e).x); if (c.t === A.wind) { const n = nose(e); S.tow = { e, x: n.x, y: n.y, vx: Math.cos(c.a) * T.speed, vy: Math.sin(c.a) * T.speed, d: 0, on: false }; snd("hook", n.x, { pitch: 0.6 }); } if (c.t > A.wind + 60 && !S.tow) ending(e); }
    else if (c.kind === "ray") {
      const h = heart(e); if (c.t === 1) { snd("charge", h.x); tell("ray"); } if (c.t < A.freeze) c.a = Math.atan2(py() - h.y, px() - h.x); if (c.t === A.freeze) snd("lock", h.x); c.R = FOE.reach(h.x, h.y, c.a, 1700); if (c.t < A.freeze) return; const b = lens(e, c.a, c.R); if (b && c.t >= A.wind) { turn(e, b); return; }
      if (c.t === A.wind) { snd("lance", h.x); snd("boom", h.x, { volume: 0.7 }); addShake(6); } if (c.t >= A.wind && c.t < A.wind + 46) { addShake(1.2); if (c.t % 9 === 0 && GN.K.segDist(px(), py(), h.x, h.y, h.x + Math.cos(c.a) * c.R, h.y + Math.sin(c.a) * c.R) < T.width + ST.hurtW() * 0.4) FOE.hurtPlayer(T.burn, "laser"); }
    }
    if (c.t >= A.len && e.mod.cur === c) { ending(e, A.gap); if (S.tow && S.tow.e === e) S.tow = null; }
  }
  function tick() {
    towStep(); for (const d of debris) if (!d.dead && d._rocket && frameCount % 2 === 0) FX.burst(mx(d) - Math.cos(d.rot) * 40, my(d) - Math.sin(d.rot) * 40, 2, 3, 12, 2.4, "#ff9a3c");
    for (const e of enemies) { if (e.dead || !is(e)) continue; const o = O(e), b = o.b, f = e.hp / e.maxHp, lim = b.ph === 1 ? 0.66 : b.ph === 2 ? 0.33 : 0; for (const k in o.cds) if (o.cds[k] > 0) o.cds[k]--; if (lim && f <= lim) { e.hp = Math.max(e.hp, e.maxHp * (lim - 0.05)); e.stunTimer = 0; e.mod.cur = null; e.mod.gap = 40; if (S.tow) S.tow = null; o.last = ""; FOE.phase(e, b); o.cds[SIG[b.ph]] = 0; } }
  }
  // react.js: a hit while a pod is swollen
  function hit(e, b, k, x, y) { if (!is(e) || !swollen(e) || k !== "spark" && k !== "heat") return false; const id = near(e, x, y); if (!id) return false; const o = O(e); o.heat[id] = (o.heat[id] || 0) + (k === "spark" ? b.charged ? 3 : b._arc ? 0.15 : 1.5 : b.missile || b._boom ? 1.5 : 1); FX.burst(x, y, 5, 4, 14, 2.2, "#ffb04a"); if (o.heat[id] >= T.podHeat) blow(e, id); return true; }
  // ships.js: how much of the heart's damage counts, and how low it may go
  const tough = (e) => (is(e) ? T.heart : 1), floor = (e) => (is(e) && O(e).b.ph < 3 ? 0.2 : 0);
  function status(e) {
    if (!is(e)) return null; const q = S.tow; let c; if (q && q.on && q.e === e) return [q.pull > 4 ? "PULL! ITS NOSE IS GOING" : "IT HAS YOU ON A LINE: BLADE, OR BOOST AWAY", q.pull > 4 ? "#9cff8a" : "#ff5a4a", q.pull > 4 ? q.pull / T.tug : clamp(1 - (q.L - 96) / 600, 0, 1)]; if (swollen(e)) return ["ITS PODS ARE CHARGED: HOOK ONE OFF", "#ffb84a", 0]; if (debris.some(d => !d.dead && d._rocket)) return ["YOU HAVE ITS POD: LET GO TO LAUNCH IT", "#9cff8a", 0]; if (doing(e, "tow")) return ["IT IS GOING TO HOOK YOU", "#ffe14a", 0]; if ((c = doing(e, "ray"))) return [c.t < ATK.ray.freeze ? "THE RAY: GET A BALL READY" : "BALL IN THE LINE, NOW", "#7fe7ff", Math.min(1, c.t / ATK.ray.wind)]; return null;
  }
  function hint(e) { if (swollen(e)) return ["CHARGED", "#ffb84a", true]; if (doing(e, "ray")) return ["BALL!", "#7fe7ff", GN.S.mode === 1]; return null; }

  // ── What you see ───────────────────────────────────────────
  function draw(c) {
    const t = frameCount; c.save(); c.lineCap = "round";
    for (const e of enemies) {
      if (e.dead || !is(e)) continue; let q = swollen(e), k;
      if (q) { k = q.t / ATK.broad.wind; for (const id of pods(e)) { const w = pod(e, id); c.globalCompositeOperation = "lighter"; LOOK.light(c, w.x, w.y, 90 + 90 * k, "#ff7a2a", 0.35 + 0.5 * k); c.globalCompositeOperation = "source-over"; RX.orb(c, w.x, w.y, 8 + 22 * k, "#ffb84a", t); c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 0.3); c.strokeStyle = "#fff"; c.lineWidth = 2.5; c.beginPath(); c.arc(w.x, w.y, 74, t * 0.09, t * 0.09 + 4.6); c.stroke(); } }
      if ((q = doing(e, "tow")) && q.t < ATK.tow.wind) { const n = nose(e), a = q.a === undefined ? Math.atan2(py() - n.y, px() - n.x) : q.a; k = q.t / ATK.tow.wind; c.globalAlpha = 0.3 + 0.6 * k; c.strokeStyle = q.a === undefined ? "#ffe14a" : "#ffffff"; c.lineWidth = 3; c.setLineDash([22, 14]); c.lineDashOffset = -t * 3; c.beginPath(); c.moveTo(n.x, n.y); c.lineTo(n.x + Math.cos(a) * T.reach, n.y + Math.sin(a) * T.reach); c.stroke(); c.setLineDash([]); RX.orb(c, n.x, n.y, 5 + 11 * k, "#ffe14a", t); }
      if ((q = doing(e, "ray")) && q.a !== undefined) {
        const h = heart(e), R = q.R || 1500, x2 = h.x + Math.cos(q.a) * R, y2 = h.y + Math.sin(q.a) * R, lk = q.t >= ATK.ray.freeze, on = q.t >= ATK.ray.wind && q.t < ATK.ray.wind + 46; k = Math.min(1, q.t / ATK.ray.wind);
        if (!on && q.t < ATK.ray.wind) { c.globalAlpha = lk ? 0.28 + 0.14 * Math.sin(t * 0.9) : 0.10 + 0.1 * k; c.strokeStyle = lk ? "#ffffff" : "#ff5a3a"; c.lineWidth = T.width * 2 * (lk ? 1 : 0.3 + 0.7 * k); c.beginPath(); c.moveTo(h.x, h.y); c.lineTo(x2, y2); c.stroke(); c.globalAlpha = 0.9; c.lineWidth = 2; c.setLineDash([18, 14]); c.lineDashOffset = -t * 4; c.beginPath(); c.moveTo(h.x, h.y); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]); }
        if (on) { const p = 1 + 0.12 * Math.sin(t * 1.3); for (const [w, a, col] of [[T.width * 3.6, 0.25, "#ff2a1a"], [T.width * 2, 0.75, "#ff7a3a"], [T.width * 0.9, 1, "#fff4e4"]]) { c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w * p; c.beginPath(); c.moveTo(h.x, h.y); c.lineTo(x2, y2); c.stroke(); } }
        c.globalAlpha = 1; RX.orb(c, h.x, h.y, 14 + 34 * k, on ? "#ffffff" : "#ff6a3a", t); const b = lk && lens(e, q.a, R); if (b) { const x = GN.K.bcx(b), y = GN.K.bcy(b); c.globalAlpha = 0.9; c.strokeStyle = "#7fe7ff"; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 34 + 5 * Math.sin(t * 0.5), 0, 6.2832); c.stroke(); c.beginPath(); c.moveTo(x, y); c.lineTo(h.x, h.y); c.stroke(); }
      }
    }
    const q = S.tow; if (q && !q.e.dead) {                       // the line, a chain of plates, and the claw at the end of it
      const n = nose(q.e), L = Math.hypot(q.x - n.x, q.y - n.y), a = Math.atan2(q.y - n.y, q.x - n.x), m = Math.max(1, L / 24 | 0); c.globalAlpha = 1; for (const [col, w] of [["#060203", 9], ["#ef4a06", 5], ["#fef451", 1.6]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(n.x, n.y); c.lineTo(q.x, q.y); c.stroke(); } c.fillStyle = "#edca9b"; c.strokeStyle = "#060203"; c.lineWidth = 2; for (let i = 1; i < m; i++) { c.save(); c.translate(n.x + (q.x - n.x) * i / m, n.y + (q.y - n.y) * i / m); c.rotate(a + (i % 2 ? 0.5 : -0.5)); c.fillRect(-7, -4, 14, 8); c.strokeRect(-7, -4, 14, 8); c.restore(); }
      c.save(); c.translate(q.x, q.y); c.rotate(a); c.strokeStyle = "#060203"; for (const [w, col] of [[9, "#060203"], [5, "#edca9b"]]) { c.lineWidth = w; c.strokeStyle = col; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-26, 0); c.quadraticCurveTo(-10, s * 30, 18, s * (q.on ? 16 : 24)); c.stroke(); } } c.restore();
    }
    c.restore();
  }
  return { T, ATK, S, O, is, reset, pick, run, swollen, doing, pods, pod, nose, heart, blow, rip, rocket, wall, cut, tearNose, lens, turn, tick, hit, tough, floor, status, hint, draw };
})();
