// lab.js - the test lab (V1.21.0, now about V1.27). Module LAB. Story Mode, under Practice.
//
// Whatever is new in this version, set up so you can try it: ships that come back, a list of things to do that ticks itself off, and a few switches.
// EVERY UPDATE CHANGES `NOW`: the title, the list, the ships and the switches. Nothing else in here needs touching.
//   list    [id, what to do, done()]        ships   [type, how far, which way, how many]        switches   [id, label, values, set(value)]
const LAB = (function () {
  "use strict";
  const n = (k) => (RX.S.n[k] || 0) > 0;
  const boats = () => allies.filter(a => a._job && !a.dead), KIND = [["CivShuttle", "GOOD DOG"], ["CivLiner", "PAPER MOON"], ["CivTender", "TWO SPOONS"]];
  const NOW = {
    ver: "1.27", title: "BOATS AND RACES", sub: "three civilian ships to look after, and Badger to race",
    list: [
      ["race", "Beat Badger to the far ring (he starts when you move)", () => S.race === 2],
      ["one", "See a boat jump away safely", () => S.away >= 1],
      ["three", "Three boats in a row without losing one", () => S.row >= 3],
      ["mad", "Hit a raider: it drops the boat and comes for you", () => enemies.some(e => e._raid && !e.dead && e._mad > frameCount)],
      ["save", "Kill eight raiders", () => S.kills >= 8],
    ],
    ships: [["Raptor", 760, 0.2, 2], ["Sprite", 700, -0.7, 2], ["Rouge", 820, 2.6, 1]],
    born: (e) => { e._raid = true; },
    watch: () => {
      const X = window.quadW / 2, Y = window.quadH / 2; if (S.t % 300 === 1 && boats().length < 3) { const [k, n] = KIND[S.sent++ % 3], a = WING.spawn(k, X - 900, Y + (S.sent % 3 - 1) * 170, { name: n }); a._job = true; a.way = [[X + 1000, Y + (S.sent % 3 - 1) * 170]]; S.fleet.push(a); }
      for (const a of S.fleet.slice()) if (a.dead) { S.fleet.splice(S.fleet.indexOf(a), 1); if (a.away) { S.away++; S.row++; } else S.row = 0; }
      const F = [X + 1500, Y - 500], b = S.bad || (S.bad = WING.spawn("Badger", X + 40, Y + 90, { name: "BADGER" })); b.scripted = S.race < 2; if (S.race === 0) { b.vx = b.vy = 0; if (Math.hypot(player.vx, player.vy) > 2) S.race = 1; } if (S.race !== 1) return; const dx = F[0] - b.x, dy = F[1] - b.y, d = Math.hypot(dx, dy); if (d > 12) { b.rotation = Math.atan2(dy, dx); b.vx = dx / d * player.maxSpeed * 0.96; b.vy = dy / d * player.maxSpeed * 0.96; b.x += b.vx; b.y += b.vy; } if (Math.hypot(player.x - F[0], player.y - F[1]) < 110) S.race = d > 40 ? 2 : 3; if (frameCount % 26 === 0) FX.ring("ring", F[0], F[1], 90, 120, 26, "#7fe0ff", 0.9, 5);
    },
    switches: [
      ["learn", "THEY LEARN", [["OFF", 0], ["A LITTLE", 0.3], ["AS IN BONE THRONE", 0.66]], (v) => { LRN.S.force = v; if (!v) LRN.S.know = null; }],
      ["again", "RACE", [["ONCE", 0], ["AGAIN", 1]], (v) => { if (v) { S.race = 0; if (S.bad) { S.bad.x = player.x; S.bad.y = player.y + 80; } } }],
      ["die", "YOU CAN DIE", [["NO", 0], ["YES", 1]], (v) => { S.safe = !v; }],
    ],
  };
  const S = { on: false, kills: 0, slots: [], val: {}, done: {}, quiet: false, safe: true, t: 0 };
  const on = () => S.on && window.gameMode === "story";
  function open() { S.on = true; S.kills = 0; S.sent = S.away = S.row = S.race = 0; S.bad = null; S.fleet = []; S.t = 0; S.done = {}; S.quiet = false; S.slots = []; RX.reset(); for (const s of NOW.ships) for (let i = 0; i < s[3]; i++) S.slots.push({ s, i, e: null, t: 0 }); for (const w of NOW.switches) { S.val[w[0]] = 0; w[3](w[2][0][1]); } for (const q of S.slots) put(q); bar(); }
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
