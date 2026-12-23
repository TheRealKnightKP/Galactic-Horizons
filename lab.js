// lab.js - the test lab (V1.21.0). Module LAB. Story Mode, under Practice.
//
// Whatever is new in this version, set up so you can try it: ships that come back, a list of things to do that ticks itself off, and a few switches.
// EVERY UPDATE CHANGES `NOW`: the title, the list, the ships and the switches. Nothing else in here needs touching.
//   list    [id, what to do, done()]        ships   [type, how far, which way, how many]        switches   [id, label, values, set(value)]
const LAB = (function () {
  "use strict";
  const n = (k) => (RX.S.n[k] || 0) > 0;
  const NOW = {
    ver: "1.21", title: "CHEMISTRY", sub: "what things are made of, and enemies that learn",
    list: [
      ["open", "Burst, missiles or blades: crack the Bulwark's armor open", () => n("open")],
      ["breach", "Utility or Precision into the hole, until its core goes", () => n("breach")],
      ["rip", "Hook the Corsair while its turret charges", () => n("rip") || n("loose_charged")],
      ["slam", "Let go: the turret flies at what you aim at", () => n("slam") || n("bomb")],
      ["blast", "Precision on a charging turret: it blows up", () => n("blast")],
      ["ricochet", "Utility on closed armor: it bounces off", () => n("ricochet")],
      ["arc", "Precision into an open hull: it jumps to the next ship", () => n("arc")],
      ["learn", "Use one gun until they have learned it", () => !!LRN.S.know && LRN.S.dodges + LRN.S.flares + LRN.S.cuts > 0],
    ],
    ships: [["Bulwark", 560, -0.35, 1], ["Corsair", 520, 0.45, 1], ["Raptor", 760, 0.05, 3], ["Rouge", 700, -1.1, 1]],
    switches: [
      ["learn", "THEY LEARN", [["AS IN LEVEL 7", 0.66], ["A LITTLE", 0.3], ["OFF", 0]], (v) => { LRN.S.force = v; if (!v) LRN.S.know = null; }],
      ["guns", "THEY SHOOT", [["ON", 1], ["OFF", 0]], (v) => { S.quiet = !v; }],
    ],
  };
  const S = { on: false, slots: [], val: {}, done: {}, quiet: false, safe: true, t: 0 };
  const on = () => S.on && window.gameMode === "story";
  function open() { S.on = true; S.t = 0; S.done = {}; S.quiet = false; S.slots = []; RX.reset(); for (const s of NOW.ships) for (let i = 0; i < s[3]; i++) S.slots.push({ s, i, e: null, t: 0 }); for (const w of NOW.switches) { S.val[w[0]] = 0; w[3](w[2][0][1]); } for (const q of S.slots) put(q); bar(); }
  function close() { S.on = false; LRN.S.force = null; const el = document.getElementById("labBar"); if (el) el.remove(); }
  function put(q) { const a = q.s[2] + (q.i - (q.s[3] - 1) / 2) * 0.22, x = window.quadW / 2 + Math.cos(a) * q.s[1], y = window.quadH / 2 + Math.sin(a) * q.s[1]; q.e = ST.spawnAt(q.s[0], x, y); if (q.e && S.t > 0) q.e._warp = 16; }
  function again() { for (const q of S.slots) { if (q.e && !q.e.dead) q.e.dead = true; q.e = null; } enemies = enemies.filter(e => !e.dead); debris = []; _debrisArea = 0; enemyBullets = []; for (const q of S.slots) put(q); }
  function flip(id) { const w = NOW.switches.find(q => q[0] === id); if (!w) return; S.val[id] = (S.val[id] + 1) % w[2].length; w[3](w[2][S.val[id]][1]); SND.play("ui", { ui: true }); bar(); }
  function bar() {
    let el = document.getElementById("labBar"); if (!el) { el = document.createElement("div"); el.id = "labBar"; el.className = "gh-lab"; document.body.appendChild(el); }
    el.innerHTML = '<button data-l="again">NEW SHIPS</button>' + NOW.switches.map(w => '<button data-l="' + w[0] + '">' + w[1] + ": <b>" + w[2][S.val[w[0]]][0] + "</b></button>").join("");
    el.querySelectorAll("button").forEach(b => { b.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); }; b.onclick = (e) => { e.stopPropagation(); b.blur(); const k = b.getAttribute("data-l"); if (k === "again") { SND.play("ui", { ui: true }); again(); } else flip(k); }; });
  }
  function tick() {
    if (!on()) return; S.t++; for (const q of S.slots) { if (q.e && !q.e.dead && enemies.includes(q.e)) { q.t = 0; if (S.quiet && q.e._fb && !(RX.CHARGE[q.e.type])) q.e._fb.cd = Math.max(q.e._fb.cd, 20); } else if (++q.t > 200) { q.t = 0; put(q); } }
    if (S.quiet) enemyBullets.length = 0; if (S.safe && !player.dead) player.hp = Math.max(player.hp, player.maxHp * 0.4);
    if (S.t % 10 === 0) for (const l of NOW.list) if (!S.done[l[0]] && l[2]()) { S.done[l[0]] = S.t; SND.play("check", { ui: true }); }
  }
  function draw(c) {                                             // the list, on the right
    if (!on()) return; const u = HUD.U(), x = GAME_W - 14, h = 14 * u; let y = 62 * u; c.save(); if (ST.isTouch()) { const l = NOW.list.find(q => !S.done[q[0]]), k = NOW.list.length, m = Object.keys(S.done).length; HUD.text(c, l ? (m + 1) + "/" + k + "  " + l[1] : "ALL DONE. PLAY AROUND", GAME_W / 2, 58 * u, l ? "#ffe14a" : "#5aff78", 10 * u, "center", 1); c.restore(); return; }      // no room for the list between two thumbs: one thing at a time
    HUD.text(c, "TEST LAB " + NOW.ver + ": " + NOW.title, x, y, "#ffe14a", 11 * u, "right", 1); y += h + 2; for (const l of NOW.list) { const d = S.done[l[0]], f = d ? Math.max(0, 1 - (S.t - d) / 40) : 0; HUD.text(c, l[1] + (d ? " ✓" : " ·"), x, y, f > 0 ? "#ffffff" : d ? "#5aff78" : "#cfe0ee", 9 * u, "right", d ? 0.6 + 0.4 * f : 0.9); y += h; } c.restore();
  }
  return { NOW, S, on, open, close, again, flip, tick, draw };
})();
