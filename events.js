// events.js - things that happen inside a level (R11, V1.13.5). Module EV.
//
// The framework. What people say in Act 1 is in levels/act1_lines.js, what happens there is in act1.js.
//
// A level lists events:  events: [{ id: "intro", when: {...}, if: "flag", unless: "flag", steps: [ ... ] }]
//   when     { start: true } | { near: [x, y, r] } | { wake: "e2" } an encounter starts | { clear: "e2" } it is over | { after: 600 } frames of level time
//            | { hull: ["boss", 0.5] } the boss is down to half. Each event happens once per run; one that you die before is played again
//   steps    run one after another, each finishes before the next starts, unless it has  go: true
//     { bars: true } / { bars: false }     cutscene on or off: black bars, no control, the clock stops, nothing can hurt you
//     { say: "text", who: "NAME", t: 200 } a line. In a cutscene it waits for a press; while you play it goes away after t frames
//     { cam: [x, y], zoom: 1, t: 60 }      move the camera there. { cam: "player" } goes back
//     { wait: 60 }   { until: {...} }      frames, or any of the conditions above
//     { spawn: [["Raptor", x, y, { tag: "bob" }]] }   { ally: [["Wasp", x, y]] }   { gone: "bob" }
//     { move: "bob", to: [x, y], t: 120, face: 1.57 }                 fly a tagged ship (or "player") somewhere
//     { flag: "met_bob" }                  remembered in the story save, for if / unless, also in later levels
//     { music: "boss" } menu, travel, fight, heavy, boss, last, or "auto" to let the fight decide again
//      { sound: "roar" }  { shake: 6 }  { flash: "#ffffff" }  { label: "TEXT", at: [x, y] }  { fx: "explode", at: [x, y], size: 200 }
//     { choice: { title, opts: [[id, name, text], ...] } }   two buttons. The answer is ACT.S.branch, and { branch: id } is a condition
//     { shade: { from, to, t, size } }     something huge passes far below     { save: true }  checkpoint     { act: "hold" }  see act1.js
//   talk: true   chatter: it waits its turn, and is not said twice in one run
// Hold fire (or a finger) to skip a cutscene: the pictures stop, but ships, flags and music still happen.
const EV = (function () {
  "use strict";
  const T = { wait: 720, bar: 0.115, type: 1.6, skip: 42, gap: 10 };
  const S = { wait: [], on: false, run: [], done: {}, bars: false, bk: 0, line: null, cam: null, hold: 0, tags: {}, log: [], flash: null, armed: false, plays: 0, skips: 0 };
  const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2;
  let _l = null, _lk = null;
  const list = () => { const c = LV.on() && LV.cur(); if (!c) return []; if (_lk === c && _l) return _l; _lk = c; return (_l = (c.events || []).concat(ACT.events(), c.haven ? ACT.big() : [])); };
  const flags = () => { const s = LV.loadSave(); return (s.flags = s.flags || {}); };
  function reset() { Object.assign(S, { wait: [], on: true, run: [], done: {}, bars: false, bk: 0, line: null, cam: null, hold: 0, tags: {}, flash: null, armed: false, said: {}, ask: null }); _l = null; const q = document.getElementById("evAsk"); if (q) q.remove(); }
  function check(w) {
    if (!w) return true; const E = LV.S.enc || {}; if (w.start) return true; if (w.near) return Math.hypot(px() - w.near[0], py() - w.near[1]) <= w.near[2]; if (w.wake) return E[w.wake] >= 1; if (w.clear) return E[w.clear] === 2; if (w.after !== undefined) return LV.S.clock >= w.after; if (w.branch) return ACT.S.branch === w.branch; if (w.shade) return !!ACT.S.shade && ACT.S.shade.t > 130;
    if (w.hull) { const e = w.hull[0] === "boss" ? enemies.find(q => q._boss && !q.dead) : S.tags[w.hull[0]]; return !!e && !e.dead && e.hp <= e.maxHp * w.hull[1]; } if (w.gone) return !S.tags[w.gone] || S.tags[w.gone].dead; return false;
  }
  // now: this one does not wait (a recorder you just found). wait: how long it may wait
  // two people never talk over each other (V1.38): a line waits for the one before it, and is dropped when it waited so long that it makes no sense any more
  function play(ev) { S.done[ev.id] = 1; if (ev.talk) S.said[ev.id] = 1; if (ev.now) { S.run = S.run.filter(r => !r.ev.talk); S.line = null; } else if (ev.talk && S.run.some(r => r.ev.talk)) { if (S.wait.length > 3) S.wait.shift(); S.wait.push({ ev, t: ev.wait || T.wait }); return; } begin(ev); }
  function begin(ev) { S.plays++; S.run.push({ ev, i: -1, t: 0, st: null, cut: ev.steps.some(s => s.bars === true) }); }
  const ship = (tag) => (tag === "player" ? player : S.tags[tag]);

  // start a step. Returns true when it is already over
  function start(r, s, fast) {
    r.t = 0; S.log.push(Object.keys(s)[0]); if (S.log.length > 60) S.log.shift();
    if (s.bars !== undefined) { S.bars = !!s.bars; if (S.bars) { enemyBullets.length = 0; player.vx = player.vy = 0; try { Input.releaseAll(); } catch (e) {} SND.loop("arc", false); S.hold = 0; S.armed = false; } else { S.cam = null; player.dodgeIFrames = Math.max(player.dodgeIFrames || 0, 40); } return true; }
    if (s.spawn) { for (const [t, x, y, o] of s.spawn) { const e = ST.spawnAt(t, x, y); if (!e) continue; e.x = x - e.w / 2; e.y = y - e.h / 2; if (o && o.tag) S.tags[o.tag] = e; if (o && o.name) e._name = o.name; if (o && o.lv) { e._lv = true; e._enc = o.lv; } LOOK.warp(e); } return true; }
    if (s.ally) { for (const [t, x, y, o] of s.ally) { const a = WING.spawn(t, x, y, o); if (a && o && o.tag) S.tags[o.tag] = a; if (a) LOOK.warp(a); } return true; }
    if (s.gone) { const e = ship(s.gone); if (e && e !== player) { LOOK.warp(e); e.dead = true; } return true; }
    if (s.flag) { flags()[s.flag] = 1; LV.writeSave(); return true; }
    if (s.act) { if (!SNF.act(s.act) && !A2.act(s.act) && !EAT.act(s.act) && !A3.act(s.act)) ACT.act(s.act); return true; } if (s.save) { LV.saveCheckpoint(); return true; } if (s.shade) { ACT.S.shade = Object.assign({ t: 0, T: s.shade.t }, s.shade, { T: s.shade.t, t: 0 }); SND.play("roar", { volume: 0.35, pitch: 0.6 }); return true; }
    if (s.choice) { ask(s.choice); return false; }
    if (s.music) { if (typeof MUS !== "undefined") MUS.force(s.music); return true; }
    if (s.sound) { SND.play(s.sound); return true; } if (s.shake) { addShake(s.shake); return true; } if (s.flash) { S.flash = { c: s.flash, t: 18 }; return true; }
    if (s.label) { FX.label(s.at ? s.at[0] : px(), s.at ? s.at[1] : player.y - 30, s.label, s.color || "#ffe9b0", 15, 80); return true; }
    if (s.fx === "explode") { LOOK.explode(s.at[0], s.at[1], s.size || 160, 0, 0); SND.play("boom", { x: s.at[0] }); addShake(4); return true; }
    if (s.cam) { const c = ST.S.cam, z = ST.zBase(), to = s.cam === "player"; S.cam = { x0: c.x, y0: c.y, z0: c.zt / z, x1: to ? null : s.cam[0], y1: to ? null : s.cam[1], z1: s.zoom || 1, t: 0, T: fast ? 1 : s.t || 60, back: to }; return !!s.go || fast; }
    if (s.move) { const e = ship(s.move); if (!e || !s.to) return true; if (fast) { e.x = s.to[0] - e.w / 2; e.y = s.to[1] - e.h / 2; return true; } r.st = { x: e.x, y: e.y, a: e.rotation || 0 }; if (s.go) { S.run.push({ ev: { id: "", steps: [Object.assign({}, s, { go: false })] }, i: -1, t: 0, st: null, sub: true }); return true; } return false; }
    if (s.say) { if (fast) return true; S.line = { who: s.who || "", text: s.say, n: 0, t: s.t || 60 + s.say.length * 4, cut: S.bars, w: 0 }; SND.play("ui", { ui: true }); return !!s.go; }
    if (s.wait !== undefined || s.until) return fast; return true;
  }
  function going(r, s) {                                         // true when this step is finished
    r.t++; if (s.wait !== undefined) return r.t >= s.wait; if (s.until) return check(s.until); if (s.cam) return !S.cam || S.cam.t >= S.cam.T; if (s.say) return !S.line; if (s.choice) return !S.ask;
    if (s.move) { const e = ship(s.move); if (!e || e.dead) return true; const k = Math.min(1, r.t / (s.t || 60)), q = k * k * (3 - 2 * k), nx = r.st.x + (s.to[0] - e.w / 2 - r.st.x) * q, ny = r.st.y + (s.to[1] - e.h / 2 - r.st.y) * q; e.rotation = s.face !== undefined && k > 0.7 ? s.face : Math.hypot(nx - e.x, ny - e.y) > 0.2 ? Math.atan2(ny - e.y, nx - e.x) : e.rotation; e.x = nx; e.y = ny; if (e !== player) e.stunTimer = Math.max(e.stunTimer || 0, 2); e.vx = e.vy = 0; return k >= 1; }
    return true;
  }
  // the question. Real buttons, so a mouse, a finger, the arrow keys and a controller all work
  function ask(q) {
    S.ask = q; S.line = null; let el = document.getElementById("evAsk"); if (el) el.remove(); el = document.createElement("div"); el.id = "evAsk"; el.className = "gh-endwrap gh-ask"; el.setAttribute("data-gp-layer", "1");
    el.innerHTML = '<div class="gh-askbox"><h2>' + q.title + "</h2><div>" + q.opts.map(([id, n, d, pic], i) => '<button data-id="' + id + '"' + (i ? "" : ' data-gp-default="1"') + (pic ? ' class="pic"' : "") + ">" + (pic ? '<i style="background-image:url(assets/' + pic + ')"></i>' : "") + "<b>" + n + "</b><span>" + d + "</span></button>").join("") + "</div></div>"; document.body.appendChild(el);
    const t0 = performance.now(); el.querySelectorAll("button").forEach(b => b.addEventListener("click", () => { if (performance.now() - t0 < 350) return; answer(b.getAttribute("data-id")); })); try { el.querySelector("button").focus({ preventScroll: true }); } catch (e) {}
  }
  function answer(id) { if (!S.ask) return; ACT.S.branch = id; S.ask = null; const el = document.getElementById("evAsk"); if (el) el.remove(); SND.play("check", { ui: true }); }
  function next() { const l = S.line; if (!l) return; if (l.n < l.text.length) l.n = l.text.length; else if (l.cut) { S.line = null; SND.play("ui", { ui: true }); } }
  function skip() { S.skips++; S.line = null; let wait = !!S.ask; if (!wait) for (const r of S.run.slice()) { if (!r.cut) continue; const st = r.ev.steps; let i = Math.max(0, r.i + 1); for (; i < st.length; i++) { start(r, st[i], !st[i].choice); if (st[i].choice) { wait = true; break; } } r.i = i; } S.run = S.run.filter(r => r.i < r.ev.steps.length); if (wait) return; S.bars = false; S.cam = null; player.dodgeIFrames = Math.max(player.dodgeIFrames || 0, 40); }

  // every logic step. true = a cutscene is on and the game itself stands still
  function tick() {
    if (!S.on || !LV.on() || ST.S.deadT > 0) return false; const f = LV.loadSave().flags || {};
    if (!LV.S.done) for (const ev of list()) { if (S.done[ev.id] || ev.if && !f[ev.if] || ev.unless && f[ev.unless] || ev.talk && S.said[ev.id]) continue; if (ev.talk && ev.when && ev.when.wake && ev.when.wake !== "boss" && (LV.S.enc || {})[ev.when.wake] === 2) { S.done[ev.id] = S.said[ev.id] = 1; continue; } if (ev.talk && (S.wait.length || S.run.some(r => r.ev.talk))) continue; if (S.run.some(r => r.cut)) break; if (check(ev.when)) play(ev); }
    if (S.wait.length) { for (const q of S.wait) q.t--; S.wait = S.wait.filter(q => q.t > 0); if (S.wait.length && !S.run.some(r => r.ev.talk || r.cut)) begin(S.wait.shift().ev); }
    for (const r of S.run.slice()) { let guard = 0; const st = r.ev.steps; if (r.i < 0) { r.i = 0; if (!st.length || !start(r, st[0])) continue; } else if (r.i < st.length && !going(r, st[r.i])) continue; do { r.i++; } while (r.i < st.length && start(r, st[r.i]) && guard++ < 40); }
    S.run = S.run.filter(r => r.i < r.ev.steps.length); if (S.bars && !S.run.some(r => r.cut)) { S.bars = false; S.cam = null; }      // nobody forgets to turn the lights back on
    S.bk += ((S.bars ? 1 : 0) - S.bk) * 0.14; if (S.bk < 0.01) S.bk = 0; if (S.flash && --S.flash.t <= 0) S.flash = null;
    const l = S.line; if (l) { if (l.n < l.text.length) { l.n = Math.min(l.text.length, l.n + 1 / T.type); if ((l.n | 0) % 3 === 0 && l._k !== (l.n | 0)) { l._k = l.n | 0; SND.play("empty", { volume: 0.35, pitch: 1.5, ui: true }); } } else if (!l.cut && (l.t -= S.wait.length ? 2.2 : 1) <= 0) S.line = null; else if (l.cut && ++l.w > 720) S.line = null; }      // twelve seconds without a press and it goes on by itself
    if (S.bars && !S.ask) { const h = Input.fire() || S.touch; if (h) { if (!S.armed) { S.armed = true; if (S.line) next(); } if (++S.hold >= T.skip) { S.hold = 0; skip(); } } else { S.hold = 0; S.armed = false; } }
    return S.bars;
  }
  // the camera belongs to the cutscene while there is one (called by ST.camUpdate)
  function camera(c) { const m = S.cam; if (!m) return false; if (m.t < m.T) m.t++; const k = m.t / m.T, q = k * k * (3 - 2 * k), x1 = m.back ? px() : m.x1, y1 = m.back ? py() : m.y1; c.x = m.x0 + (x1 - m.x0) * q; c.y = m.y0 + (y1 - m.y0) * q; c.zt = ST.zBase() * (m.z0 + (m.z1 - m.z0) * q); if (m.back && m.t >= m.T) S.cam = null; return true; }

  function wrap(c, text, w) { const out = []; let s = ""; for (const k of text.split(" ")) { const t = s ? s + " " + k : k; if (c.measureText(t).width > w && s) { out.push(s); s = k; } else s = t; } out.push(s); return out; }
  function draw(c) {                                             // over everything, screen units
    c.save(); if (S.flash) { c.globalAlpha = S.flash.t / 18 * (gameSettings.reduceFlash ? 0.25 : 0.85); c.fillStyle = S.flash.c; c.fillRect(0, 0, GAME_W, GAME_H); c.globalAlpha = 1; }
    if (S.bk > 0) { const h = GAME_H * T.bar * S.bk; c.globalAlpha = 1; c.fillStyle = "#000"; c.fillRect(0, 0, GAME_W, h); c.fillRect(0, GAME_H - h, GAME_W, h); if (S.bars) { HUD.text(c, S.hold > 4 ? "SKIPPING" : "hold to skip", GAME_W - 16, 20, "#8399b0", 10, "right", 0.8); if (S.hold > 4) { c.globalAlpha = 0.9; c.fillStyle = "#ffe14a"; c.fillRect(GAME_W - 86, 26, 70 * S.hold / T.skip, 2); } } }
    const l = S.line; if (l) {
      const cut = l.cut, w = Math.min(cut ? 560 : 400, GAME_W * (cut ? 0.72 : 0.46)), fs = cut ? 15 : 12.5; c.font = HUD.F(fs, false); const L = wrap(c, l.text, w - 28), h = 22 + L.length * (fs + 5) + (l.who ? 14 : 0), x = GAME_W / 2 - w / 2, y = cut ? GAME_H - GAME_H * T.bar - h - 14 : Math.max(60 + JOB.low(), frameCount - (HUD.S.lowF || -9) < 3 ? HUD.S.lowY : 0);      // under the boss bar: it says there what to do
      c.globalAlpha = 0.86; c.fillStyle = "#060c18"; HUD.slant(c, x, y, w, h, 8); c.fill(); c.globalAlpha = 0.9; c.fillStyle = "#4ab8ff"; HUD.slant(c, x, y, 4, h, 8); c.fill(); if (l.who) HUD.text(c, l.who, x + 20, y + 17, { BADGER: "#ffffff", GALIANT: "#7fd0ff", COMMAND: "#ff8a6a", "SIM 5": "#ff5a6a" }[l.who] || "#ffe14a", 11);
      let n = l.n | 0; c.font = HUD.F(fs, false); c.textAlign = "left"; c.fillStyle = "#e6eef8"; c.globalAlpha = 1; L.forEach((s, i) => { if (n <= 0) return; c.fillText(s.slice(0, n), x + 20, y + (l.who ? 34 : 21) + i * (fs + 5)); n -= s.length + 1; });
      if (cut && l.n >= l.text.length && (frameCount >> 4) & 1) HUD.text(c, "▼", x + w - 14, y + h - 8, "#4ab8ff", 11, "center");
    } c.restore();
  }
  // checkpoints: what has already happened
  const pack = () => { const d = Object.assign({}, S.done); for (const r of S.run) if (r.ev.steps.slice(Math.max(0, r.i)).some(s => s.choice)) delete d[r.ev.id]; return d; };      // a question still open is asked again
  function unpack(d) { S.wait = []; S.run = []; S.line = null; S.cam = null; S.bars = false; if (S.ask) { S.ask = null; const el = document.getElementById("evAsk"); if (el) el.remove(); } S.done = Object.assign({}, d || {}); }
  // a finger anywhere counts as a press during a cutscene
  if (typeof document !== "undefined") { const d = (v) => (e) => { if (S.bars && (e.pointerType === "touch" || !v)) S.touch = v; }; document.addEventListener("pointerdown", d(true), true); document.addEventListener("pointerup", d(false), true); document.addEventListener("pointercancel", d(false), true); }
  return { T, S, ask, answer, reset, tick, camera, draw, play, skip, next, check, pack, unpack, flags, bars: () => S.bars || S.bk > 0.5, on: () => S.bars };
})();
