// lab.js - the test lab (V1.21.0, now about V1.26). Module LAB. Story Mode, under Practice.
//
// Whatever is new in this version, set up so you can try it: ships that come back, a list of things to do that ticks itself off, and a few switches.
// EVERY UPDATE CHANGES `NOW`: the title, the list, the ships and the switches. Nothing else in here needs touching.
//   list    [id, what to do, done()]        ships   [type, how far, which way, how many]        switches   [id, label, values, set(value)]
const LAB = (function () {
  "use strict";
  const n = (k) => (RX.S.n[k] || 0) > 0;
  const hauler = () => allies.filter(a => a.type === "Hauler" && !a.dead), wanted = () => enemies.some(e => e._raid && !e.dead && e._mad > frameCount);
  const NOW = {
    ver: "1.26", title: "THE CIVILIANS", sub: "raiders go for the haulers until you hit them",
    list: [
      ["watch", "Leave the raiders alone: they only want the haulers", () => S.t > 420 && hauler().length < 2 || S.hurt],
      ["near", "Fly right next to one without shooting: it does not care", () => enemies.some(e => e._raid && !e.dead && !(e._mad > frameCount) && Math.hypot(e.x + e.w / 2 - player.x - player.w / 2, e.y + e.h / 2 - player.y - player.h / 2) < 90)],
      ["mad", "Hit one: it drops the hauler and comes for you", wanted],
      ["three", "Have three of them on you at once", () => enemies.filter(e => e._raid && !e.dead && e._mad > frameCount).length >= 3],
      ["save", "Kill six raiders and keep both haulers alive", () => S.kills >= 6 && S.lost === 0],
    ],
    ships: [["Raptor", 760, 0.2, 3], ["Sprite", 700, -0.7, 3], ["Rouge", 820, 2.6, 1]],
    born: (e) => { e._raid = true; },
    watch: () => { if (!hauler().length) { if (S.had) S.lost = 0; for (const k of [-1, 1]) WING.spawn("Hauler", window.quadW / 2 - 60, window.quadH / 2 + k * 150, { name: k < 0 ? "MARIGOLD" : "OLD TOMAS" }); S.had = true; S.kills = 0; } else if (hauler().length < 2) S.lost = 1; if (hauler().some(a => a.hp < a.maxHp * 0.8)) S.hurt = true; },
    switches: [
      ["learn", "THEY LEARN", [["OFF", 0], ["A LITTLE", 0.3], ["AS IN BONE THRONE", 0.66]], (v) => { LRN.S.force = v; if (!v) LRN.S.know = null; }],
      ["die", "YOU CAN DIE", [["NO", 0], ["YES", 1]], (v) => { S.safe = !v; }],
    ],
  };
  const S = { on: false, kills: 0, slots: [], val: {}, done: {}, quiet: false, safe: true, t: 0 };
  const on = () => S.on && window.gameMode === "story";
  function open() { S.on = true; S.kills = 0; S.lost = 0; S.had = S.hurt = false; S.t = 0; S.done = {}; S.quiet = false; S.slots = []; RX.reset(); for (const s of NOW.ships) for (let i = 0; i < s[3]; i++) S.slots.push({ s, i, e: null, t: 0 }); for (const w of NOW.switches) { S.val[w[0]] = 0; w[3](w[2][0][1]); } for (const q of S.slots) put(q); bar(); }
  function close() { S.on = false; LRN.S.force = null; const el = document.getElementById("labBar"); if (el) el.remove(); }
  function put(q) { const a = q.s[2] + (q.i - (q.s[3] - 1) / 2) * 0.22, x = window.quadW / 2 + Math.cos(a) * q.s[1], y = window.quadH / 2 + Math.sin(a) * q.s[1]; q.e = ST.spawnAt(q.s[0], x, y); if (q.e && NOW.born) NOW.born(q.e); if (q.e && S.t > 0) q.e._warp = 16; }
  function again() { for (const q of S.slots) { if (q.e && !q.e.dead) q.e.dead = true; q.e = null; q.t = 0; } enemies = enemies.filter(e => !e.dead); debris = []; _debrisArea = 0; enemyBullets = []; for (const q of S.slots) put(q); }
  function flip(id) { const w = NOW.switches.find(q => q[0] === id); if (!w) return; S.val[id] = (S.val[id] + 1) % w[2].length; w[3](w[2][S.val[id]][1]); SND.play("ui", { ui: true }); bar(); }
  function bar() {
    let el = document.getElementById("labBar"); if (!el) { el = document.createElement("div"); el.id = "labBar"; el.className = "gh-lab"; document.body.appendChild(el); }
    el.innerHTML = '<button data-l="again">NEW SHIPS</button>' + NOW.switches.map(w => '<button data-l="' + w[0] + '">' + w[1] + ": <b>" + w[2][S.val[w[0]]][0] + "</b></button>").join("");
    el.querySelectorAll("button").forEach(b => { b.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); }; b.onclick = (e) => { e.stopPropagation(); b.blur(); const k = b.getAttribute("data-l"); if (k === "again") { SND.play("ui", { ui: true }); again(); } else flip(k); }; });
  }
  function tick() {
    if (!on()) return; S.t++; if (NOW.watch) NOW.watch(); for (const q of S.slots) { if (q.e && !q.e.dead && enemies.includes(q.e)) { q.t = 0; if (S.quiet && q.e._fb && !(RX.CHARGE[q.e.type])) q.e._fb.cd = Math.max(q.e._fb.cd, 20); } else if (q.t++ === 0) S.kills++; else if (q.t > 200) { q.t = 0; put(q); } }
    if (S.quiet) enemyBullets.length = 0; if (S.safe && !player.dead) player.hp = Math.max(player.hp, player.maxHp * 0.4);
    if (S.t % 10 === 0) for (const l of NOW.list) if (!S.done[l[0]] && l[2]()) { S.done[l[0]] = S.t; SND.play("check", { ui: true }); }
  }
  function draw(c) {                                             // the list, bottom left
    if (!on()) return; const u = HUD.U(), h = 13 * u; let y = 92 * u; c.save(); if (ST.isTouch()) { const l = NOW.list.find(q => !S.done[q[0]]), k = NOW.list.length, m = Object.keys(S.done).length; HUD.text(c, l ? (m + 1) + "/" + k + "  " + l[1] : "ALL DONE. PLAY AROUND", GAME_W / 2, 94 * u, l ? "#ffe14a" : "#5aff78", 9 * u, "center", 1); c.restore(); return; }      // no room for the list between two thumbs: one thing at a time
    const L = NOW.list.filter(l => !(S.done[l[0]] && S.t - S.done[l[0]] > 240)); y = GAME_H - 22 * u - L.length * h; HUD.text(c, "TEST LAB " + NOW.ver + ": " + NOW.title, 14, y, "#ffe14a", 10.5 * u, "left", 1); y += h + 2;
    for (const l of L) { const d = S.done[l[0]], f = d ? Math.max(0, 1 - (S.t - d) / 40) : 0; HUD.text(c, (d ? "✓ " : "· ") + l[1], 14, y, f > 0 ? "#ffffff" : d ? "#5aff78" : "#cfe0ee", 8.5 * u, "left", d ? 0.6 + 0.4 * f : 0.85); y += h; } c.restore();
  }
  return { NOW, S, on, open, close, again, flip, tick, draw };
})();
