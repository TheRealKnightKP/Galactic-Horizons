// act1.js - what makes Act 1 a story (V1.14.0). Module ACT.
//
//   BADGER   flies his own Comet next to you in every level of the act. He cannot die here: when his hull is gone he drops back and patches up
//   TALK     turns levels/act1_lines.js into events (events.js) and plays them while you fly
//   HUNT     a Dreadnaught that cannot be hurt chases you through the last level and flattens whatever is in its way, its own ships included
//   CHOICE   hold the line for the haulers, or follow orders. Kept in the story save: which one, and the name of every hauler that got away
// The level says where things are (levels/l05.js, `hunt` and `haven`). This file says what happens.
const ACT = (function () {
  "use strict";
  const T = { base: 4.6, gap: 230, pull: 0.012, slow: 2.4, fast: 12, hold: 3600, bump: 0.3, names: ["MARIGOLD", "OLD TOMAS", "SECOND WIND", "LITTLE SISTER"], bark: 1500 };
  const S = { key: null, branch: null, hunt: null, mode: "", t: 0, waves: 0, ships: [], lost: [], saved: [], hurt: false, outro: 0, barkT: 0, shade: null, bumps: 0, eaten: 0, clank: 0 };
  const px = () => player.x + player.w / 2, py = () => player.y + player.h / 2, cur = () => (LV.on() ? LV.cur() : null), L = () => (window.GH_LINES || {})[S.key] || {}, SC = () => window.GH_SCENES;
  const mine = () => !!(cur() && cur().act === 1), badger = () => allies.find(a => a.type === "Badger" && !a.dead);
  const clear = () => Object.assign(S, { branch: null, hunt: null, mode: "", t: 0, waves: 0, ships: [], lost: [], saved: [], hurt: false, outro: 0, shade: null });

  // ── Talking ── lines become an ordinary event that waits its turn
  const talk = (id, when, ls, o) => Object.assign({ id: "talk_" + id, when, talk: true, steps: [{ wait: 36 }].concat(...ls.map(([w, s]) => [{ say: s, who: w, t: 50 + s.length * 2.3 }, { wait: 8 }])) }, o);
  const scene = (ls) => ls.map(([w, s]) => ({ say: s.replace("{n}", tally()), who: w }));
  const tally = () => (S.saved.length === 1 ? "One of them" : ["None", "One", "Two", "Three", "All four"][S.saved.length] + " of them");
  function events() {                                            // asked by EV every step, so it is built once per level
    if (S.ev && S.evKey === S.key) return S.ev; const l = L(), o = []; S.evKey = S.key; S.ev = o; if (!mine() && !(cur() && cur().talk)) return o;
    for (const k in l) if (!k.startsWith("say_")) o.push(talk(k, k === "start" ? { start: true } : k === "boss" ? { wake: "boss" } : k === "end" ? { clear: "boss" } : k === "shade" ? { shade: true } : k.startsWith("at_") ? { wake: k.slice(3) } : { clear: k }, l[k])); return o;
  }
  function bark(k) { const b = badger(), l = (window.GH_BARKS || {})[k]; if (!b || !l || S.barkT > 0 && k !== "down" || EV.S.line) return; S.barkT = T.bark; FX.label(b.x + b.w / 2, b.y - 26, l[Math.random() * l.length | 0], "#f4f4ec", 12, 100); }

  // ── Level life ─────────────────────────────────────────────
  function begin(key) { S.key = key; S.ev = null; S.barkT = 400; clear(); if (mine()) join(); }
  function join(x, y) { if (!mine() || badger() || S.gone || cur().alone && !(cur().meet && LV.S.enc[cur().meet] >= 1)) return; const a = player.rotation || 0, b = WING.spawn("Badger", x === undefined ? px() - Math.cos(a) * 70 + Math.sin(a) * 60 : x, y === undefined ? py() - Math.sin(a) * 70 + Math.cos(a) * 60 : y, { name: "BADGER", rot: a }); if (b) b._warp = 16; return b; }
  function close() { clear(); S.key = null; S.gone = false; S.ev = null; }
  const pack = () => ({ branch: S.branch, mode: S.mode, hurt: S.hurt, gone: !!S.gone, saved: S.saved.slice(), at: S.hunt ? S.hunt.x + S.hunt.w / 2 : null });
  // the chase has its own music, whatever the fight around you is doing: hunted, holding the line, running for the gate
  function tune() { if (mine() && cur() && cur().haven) MUS.force(S.mode === "hold" ? "boss" : S.mode === "hunt" ? (S.branch ? "last" : "heavy") : "auto"); }
  function unpack(p) { const g = p || {}; clear(); S.branch = g.branch || null; S.hurt = !!g.hurt; S.gone = !!g.gone; S.saved = (g.saved || []).slice(); S.mode = ""; if (!S.gone && mine()) join(); if (g.mode === "hunt") hunt(px() - 1500); else if (g.mode === "hold") hold(); tune(); }
  // the save remembers the names
  function remember() { const s = LV.loadSave(); s.story = s.story || {}; s.story.haven = S.branch; s.story.rescued = S.branch === "stay" ? S.saved.slice() : []; s.story.act1 = 1; LV.writeSave(); }

  // ── The Dreadnaught ────────────────────────────────────────
  function hunt(cx) {
    if (S.hunt && !S.hunt.dead) { S.mode = "hunt"; return S.hunt; } const e = ST.spawnAt("Dreadnaught", cx, py()); if (!e) return null; e.x = cx - e.w / 2; e.y = py() - e.h / 2; e.rotation = 0; e.vx = e.vy = 0; e._god = true; e._hunt = true; e._name = "DREADNAUGHT"; S.hunt = e; S.mode = "hunt"; return e;
  }
  function drive(e) {                                            // called by its brain in place of its own flying (foes.js)
    const nose = e.x + e.w * 0.93, gap = px() - nose; let v = 0;
    if (S.mode === "hunt") v = Math.max(T.slow, Math.min(T.fast, T.base + (gap - T.gap) * T.pull)); else if (S.mode === "hold") v = Math.max(0, Math.min(3.2, ((cur().haven.line - e.w * 0.93) - e.x) * 0.02));
    if (S.rest > 0) { S.rest--; v *= 0.1; } e._v = (e._v || 0) + (v - (e._v || 0)) * 0.06; e.x += e._v; e.y += Math.max(-1.7, Math.min(1.7, (py() - e.y - e.h / 2) * 0.012)); e.rotation = Math.max(-0.12, Math.min(0.12, (py() - e.y - e.h / 2) * 0.0004)); e.vx = e._v; e.vy = 0;
    const cy = e.y + e.h / 2, inY = Math.abs(py() - cy) < e.h * 0.36;
    if (gap < 0 && gap > -e.w && inY && !(S.clank > frameCount) && !(ST.S.deadT > 0)) { S.clank = frameCount + 55; S.bumps++; player.dodgeIFrames = 0; const P = player.maxHp + player.maxShields + player.maxArmor; applyDamage(player, { damage: P * T.bump, category: "ballistic", weaponSize: 9, penetration: 60, x: px(), y: py(), vx: 0, vy: 0, w: 0, h: 0 }); player.vx = 17; player.vy = Math.sign(py() - cy) * 4; addShake(9); FX.hitStop(3); SND.play("claw"); }
    if (frameCount % 4 === 0) {                                  // it does not go round things
      for (const o of enemies) if (o !== e && !o.dead && o._opt && (o.x + o.w / 2 < nose - 60 || o.x < px() - 1700)) { o.dead = true; if (o.x + o.w / 2 < nose - 60 && o.x > e.x) { S.eaten++; LOOK.explode(o.x + o.w / 2, o.y + o.h / 2, o.w, 0, 0); SND.play("boom", { x: o.x }); } }
      for (const k of LV.rocks()) if (k.x + k.r < nose && k.x > e.x && Math.abs(k.y - cy) < e.h * 0.42) { LV.blow(k, false); addShake(2); break; }
    }
    if (frameCount % 210 === 0) SND.play("roar", { x: nose, volume: 0.5 }); if (e._v > 1 && frameCount % 26 === 0 && gap < 900) addShake(1.6);
  }
  function deaf(e, b) { if (frameCount - (e._dfT || -99) < 40) return; e._dfT = frameCount; FX.label(b.x || e.x, (b.y || e.y) - 8, "NO EFFECT", "#9fb4c8", 11, 34); }

  // ── Haven ──────────────────────────────────────────────────
  function park() { if (S.ships.some(a => !a.dead)) return; const h = cur().haven; S.ships = T.names.map((n, i) => { const a = WING.spawn("Hauler", h.x + (i % 2) * 300, h.y + (i - 1.5) * 205, { name: n, rot: 0 }); a.hx = a.x; a.hy = a.y; return a; }); }
  function hold() { S.branch = "stay"; S.mode = "hold"; S.t = 0; S.waves = 0; S.lost = []; S.saved = []; S.ships = []; for (let i = allies.length - 1; i >= 0; i--) if (allies[i].type === "Hauler") allies.splice(i, 1); park(); if (!S.hunt || S.hunt.dead) { hunt(cur().haven.line - 1500); S.mode = "hold"; } LV.S.enc.haven = 1; LV.recount(); }
  function raid(n) {                                             // small ships that go for the haulers
    const h = cur().haven, w = [["Raptor", "Raptor", "Sprite", "Sprite"], ["Raptor", "Rouge", "Sprite", "Sprite", "Sprite"], ["Rouge", "Corsair", "Raptor", "Raptor"], ["Raptor", "Raptor", "Rouge", "Sprite", "Sprite", "Sprite"]][n]; w.forEach((t, i) => { const y = h.y + (i % 2 ? 1 : -1) * (820 + i * 60), x = h.x + 200 - i * 150, e = ST.spawnAt(t, x, y); if (!e) return; e.x = x - e.w / 2; e.y = Math.max(20, Math.min(window.quadH - e.h - 20, y)); e._opt = true; e._raid = true; LOOK.warp(e); }); FX.label(px(), player.y - 34, "THEY WANT THE HAULERS. DRAW THEM OFF", "#ffb04a", 13, 70);
  }
  function holdStep() {
    S.t++; const n = [200, 1150, 2050, 2850]; if (S.waves < 4 && S.t >= n[S.waves]) raid(S.waves++);
    for (const a of S.ships) if (a.dead && !S.lost.includes(a._name)) { S.lost.push(a._name); FX.label(a.x + a.w / 2, a.y, a._name + " IS GONE", "#ff6a5a", 16, 120); addShake(5); }
    if (S.t === Math.round(T.hold * 0.62)) wound(); if (S.t >= T.hold || S.lost.length === S.ships.length) release();
  }
  function wound() {                                             // the hit that starts the argument. The camera goes there, so nobody misses it
    const b = badger(); S.hurt = true; if (!b || !S.hunt) return EV.play(talk("hit", {}, SC().hit));
    const tx = Math.max(S.hunt.x + S.hunt.w + 240, Math.min(px() - 60, b.x)); b.x = tx; b.y = Math.max(200, Math.min(window.quadH - 200, py() + (py() > cur().haven.y ? -150 : 150))); b.vx = b.vy = 0;
    EV.play({ id: "hit", steps: [{ bars: true }, { cam: [b.x - 90, b.y], zoom: 1.15, t: 26 }].concat(scene(SC().hit.slice(0, 1)), [{ act: "strike" }, { shake: 9 }, { wait: 46 }], scene(SC().hit.slice(1)), [{ cam: "player", t: 24 }, { bars: false }]) });
  }
  function strike() {
    const b = badger(), e = S.hunt; if (!b || !e) return; const x = b.x + b.w / 2, y = b.y + b.h / 2; beamFlashes.push({ x1: e.x + e.w * 0.93, y1: e.y + e.h / 2, x2: x, y2: y, life: 34, maxLife: 34, color: "#ff5a3a", width: 26 }); LOOK.explode(x, y, 130, 0, 0); SND.play("lance"); SND.play("boom", { x }); b.hp = b.maxHp * 0.12; b.shields = 0; b.down = 99999; b.vanguardActive = true; b.state = "RETREAT";
  }
  function release() {
    S.saved = S.ships.filter(a => !a.dead).map(a => a._name); for (const a of S.ships) if (!a.dead) { FX.ring("ring", a.x + a.w / 2, a.y + a.h / 2, 20, 260, 22, "#7fb0ff", 1, 6); beamFlashes.push({ x1: a.x, y1: a.y + a.h / 2, x2: a.x + 2600, y2: a.y + a.h / 2, life: 22, maxLife: 22, color: "#7fb0ff", width: 22 }); a.dead = true; a.away = true; }
    if (S.saved.length) { SND.play("perfect", { pitch: 0.7 }); FX.label(px(), player.y - 40, S.saved.length + " OF " + S.ships.length + " GOT AWAY", "#7dff8a", 18, 140); } for (let i = allies.length - 1; i >= 0; i--) if (allies[i].type === "Hauler") allies.splice(i, 1);
    S.ships = []; S.mode = "hunt"; S.rest = 150; tune(); LV.S.enc.haven = 2; LV.saveCheckpoint(); EV.play(talk("jumped", {}, S.saved.length ? SC().jumped : SC().alone));
  }
  function leave() {                                             // follow orders: he does not
    S.branch = "go"; S.mode = "hunt"; S.rest = 420; LV.S.enc.haven = 2; LV.recount(); const b = badger(); S.gone = true; if (b) { b.leaving = 240; } S.behind = 300; S.boom = [420, 520, 610, 760];
  }
  function limp() { S.gone = false; const x = Math.min(px() - 250, window.quadW - 400), b = join(x, py() + 90); if (!b) return; b.hp = b.maxHp * 0.12; b.shields = 0; b.down = 99999; b.vanguardActive = true; b.state = "RETREAT"; S.hurt = true; }

  // the scenes, as events (EV). They belong to the level that has a `haven`
  function big() {
    const c = cur(), h = c.haven, l = c.hunt, s = SC(), two = (x, y) => [{ move: "player", to: [x, y], t: 50, go: true }];
    return [
      { id: "arrive", when: { clear: "e1" }, steps: [{ wait: 260 }, { bars: true }, { music: "travel" }, { cam: [l.x + 200, l.y], zoom: 0.5, t: 70 }, { act: "arrive" }, { sound: "roar" }, { shake: 9 }, { wait: 50 }].concat(scene(s.arrive), [{ cam: "player", t: 34 }, { music: "heavy" }, { bars: false }, { save: true }]) },
      { id: "haven", when: { near: [h.x - 350, h.y, 620] }, steps: [{ act: "haven" }, { save: true }, { bars: true }, { music: "travel" }].concat(two(h.x - 420, h.y), [{ cam: [h.x, h.y], zoom: 0.56, t: 70 }], scene(s.haven), [{ choice: s.ask }]) },
      { id: "chose_stay", when: { branch: "stay" }, steps: [{ bars: true }].concat(scene(s.stay), [{ act: "hold" }, { cam: "player", t: 30 }, { music: "boss" }, { bars: false }]) },
      { id: "chose_go", when: { branch: "go" }, steps: [{ bars: true }].concat(scene(s.go), [{ act: "leave" }, { cam: "player", t: 30 }, { music: "last" }, { bars: false }]) },
      { id: "limp", when: { wake: "cover" }, steps: [{ act: "limp" }].concat(talk("x", {}, s.limp).steps) },
    ];
  }
  const doing = { arrive: () => { const l = cur().hunt; hunt(l.x - 500); if (S.hunt) { S.hunt.y = l.y - S.hunt.h / 2; LOOK.warp(S.hunt); } }, haven: park, hold, leave, limp, strike };
  function outro() {                                             // the gate is open and you are in it. true = wait, there is one more scene
    if (!mine() || !cur().haven) return false; if (S.outro === 2) return false; if (S.outro === 1) return true; S.outro = 1; remember(); const x = cur().exit.x, y = cur().exit.y; if (S.hunt) { S.hunt.dead = true; S.hunt = null; } S.mode = ""; enemies.length = 0; enemyBullets.length = 0; beamFlashes.length = 0; FOE.S.marks.length = 0; let b = badger(); if (!b) { S.gone = false; b = join(x - 260, y); } if (b) EV.S.tags.badger = b;
    const s = SC(), ls = S.branch === "go" ? s.end_go : S.saved.length ? s.end_stay : s.end_stay0;
    EV.play({ id: "outro", steps: [{ bars: true }, { flash: "#eaf6ff", t: 26 }, { sound: "perfect" }, { music: "scene" }, { move: "player", to: [x - 60, y + 40], t: 50, go: true }, { move: "badger", to: [x + 70, y - 40], t: 70, face: 2.6, go: true }, { cam: [x, y], zoom: 1.5, t: 80 }].concat(scene(ls), [{ move: "badger", to: [x + 1500, y - 420], t: 90, go: true }, { sound: "dash" }, { wait: 95 }, { gone: "badger" }, { wait: 60 }, { flag: "act1_done" }, { music: "auto" }, { bars: false }, { act: "over" }]) }); return true;
  }
  doing.over = () => { S.outro = 2; S.gone = true; };
  const act = (k) => { if (doing[k]) doing[k](); };

  function tick() {                                              // once per step while a level of the act runs (level.js)
    if (!mine()) return; if (S.barkT > 0) S.barkT--; const b = badger(); if (S.shade && ++S.shade.t > S.shade.T) S.shade = null;
    if (STY.S.rank >= 4 && S.lastR < 4) bark("s"); S.lastR = STY.S.rank; if (player.hp < player.maxHp * 0.28 && frameCount % 60 === 0) bark("low");
    if (b && b.down > 0 && b.down < 9999 && --b.down === 0) { b.vanguardActive = false; bark("back"); }
    if (b && b.leaving > 0 && --b.leaving === 0) { b.dead = true; } if (b && S.hurt && frameCount % 5 === 0 && typeof _thrusterParticles !== "undefined") _thrusterParticles.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vx: (Math.random() - 0.5), vy: -0.6, life: 34, maxLife: 34, color: Math.random() < 0.4 ? "#ff9a3c" : "#6a7078", shape: "classic", size: 4 });
    if (S.mode === "hold" && !EV.on()) holdStep();
    if (S.behind > 0 && --S.behind === 0) EV.play(talk("behind", {}, SC().behind)); if (S.boom && S.boom.length && S.branch === "go") { S.boomT = (S.boomT || 0) + 1; if (S.boomT >= S.boom[0]) { S.boom.shift(); const a = S.ships.find(q => !q.dead); if (a) { LOOK.explode(a.x + a.w / 2, a.y + a.h / 2, 220, 0, 0); SND.play("boom", { x: a.x }); addShake(3); a.dead = true; } } }
  }
  function fell() { bark("fell"); }
  function target() {                                            // the objective line
    if (!S.mode || !cur() || !cur().haven) return null; const h = cur().haven; if (S.mode === "hold") return { x: h.x + 160, y: h.y, t: "PROTECT THE HAULERS  " + Math.max(0, Math.ceil((T.hold - S.t) / 60)) };
    if (!S.branch) return { x: h.x - 200, y: h.y, t: "RUN" }; const c = cur().encounters.find(e => e.id === "cover"); if (S.branch === "go" && LV.S.enc.cover !== 2) return LV.S.enc.cover === 1 ? null : { x: c.at.x, y: c.at.y, t: "RUN" }; return { x: cur().exit.x, y: cur().exit.y, t: "RUN FOR THE GATE" };
  }
  // a huge shadow far below (step { shade: ... } in a level)
  function drawBack(c) { const s = S.shade; if (!s) return; const im = getImage("Dreadnaught1.png"); if (!im.complete || !im.naturalWidth) return; const k = s.t / s.T, cam = ST.S.cam, z = cam.zt, x = GAME_W / 2 + (s.from[0] + (s.to[0] - s.from[0]) * k - cam.x) * 0.55 * z, y = GAME_H / 2 + (s.from[1] + (s.to[1] - s.from[1]) * k - cam.y) * 0.55 * z, w = (s.size || 1500) * z * 0.6, a = Math.min(1, k * 5, (1 - k) * 5); if (!s.cv) { const cv = document.createElement("canvas"); cv.width = 320; cv.height = 240; const q = cv.getContext("2d"); q.drawImage(im, 0, 0, 320, 240); q.globalCompositeOperation = "source-in"; q.fillStyle = "#05070d"; q.fillRect(0, 0, 320, 240); s.cv = cv; } c.save(); c.globalAlpha = 0.78 * a; c.translate(x, y); c.rotate(Math.atan2(s.to[1] - s.from[1], s.to[0] - s.from[0]) + Math.PI); c.drawImage(s.cv, -w / 2, -w * 0.375, w, w * 0.75); c.restore(); }
  function drawHUD(c) {
    if (!S.hunt || S.hunt.dead || EV.on()) return; const e = S.hunt, gap = px() - (e.x + e.w * 0.93), u = GAME_H / 480; if (S.mode === "hunt" && gap < 900) { const k = Math.max(0, 1 - gap / 900) * (0.75 + 0.25 * Math.sin(frameCount * 0.2)); c.save(); const g = c.createLinearGradient(0, 0, GAME_W * 0.34, 0); g.addColorStop(0, "rgba(255,40,20," + 0.55 * k + ")"); g.addColorStop(1, "rgba(255,40,20,0)"); c.fillStyle = g; c.fillRect(0, 0, GAME_W * 0.34, GAME_H); c.restore(); }
    if (S.mode === "hunt") HUD.text(c, "DREADNAUGHT  " + Math.max(0, Math.round(gap / 10)) + "m", GAME_W / 2, 44 * u, gap < 350 ? "#ff5a4a" : "#ffb04a", 11 * u, "center");
    if (S.mode === "hold") S.ships.forEach((a, i) => { const w = 86 * u, x = GAME_W / 2 + (i - 1.5) * (w + 8 * u) - w / 2, y = 44 * u, k = a.dead ? 0 : a.hp / a.maxHp; c.globalAlpha = 0.6; c.fillStyle = "#050a14"; c.fillRect(x, y, w, 5 * u); c.globalAlpha = 1; c.fillStyle = k > 0.5 ? "#7dff8a" : k > 0.25 ? "#ffb04a" : "#ff4a3a"; c.fillRect(x, y, w * k, 5 * u); HUD.text(c, a._name, x + w / 2, y + 14 * u, a.dead ? "#ff6a5a" : "#cfe0f0", 7.5 * u, "center"); });
  }
  return { tune, T, S, begin, close, join, pack, unpack, events, big, act, tick, hunt, drive, deaf, hold, leave, outro, target, drawBack, drawHUD, fell, bark, badger, mine, talk, release };
})();
