// lab.js - the test lab (V1.21.0, now about V1.22). Module LAB. Story Mode, under Practice.
//
// Whatever is new in this version, set up so you can try it: ships that come back, a list of things to do that ticks itself off, and a few switches.
// EVERY UPDATE CHANGES `NOW`: the title, the list, the ships and the switches. Nothing else in here needs touching.
//   list    [id, what to do, done()]        ships   [type, how far, which way, how many]        switches   [id, label, values, set(value)]
const LAB = (function () {
  "use strict";
  const n = (k) => (RX.S.n[k] || 0) > 0;
  const NOW = {
    ver: "1.22", title: "THE DREADNAUGHT", sub: "the boss of Act 1, one trick per phase",
    list: [
      ["arm", "Phase 1: hook its stuck hand and fly away", () => n("arm")],
      ["club", "Hit it with its own arm", () => n("club")],
      ["eye", "Precision on an eye while it charges, or hook it out", () => n("blast") || n("rip")],
      ["choke", "Phase 2: it breathes in. Feed it balls, missiles, wreckage", () => n("choke")],
      ["breach", "Shoot into the open plates until its core blows", () => n("breach")],
      ["caught", "Phase 3: its bones come home. Hook one on the way", () => n("caught")],
      ["heart", "Precision into the heart before it finishes", () => n("heart")],
      ["kill", "Kill it", () => S.kills > 0],
    ],
    heat: 1.4, bite: 1.35,                                       // as hard as the end of an act
    ships: [["Dreadnaught", 900, 0, 1]],
    born: (e) => { if (NOW.from && NOW.from < 0.5 && e._fb) e._fb.ph = 2; e.hp = e.maxHp * (NOW.from || 1); if (NOW.from) e.shields = 0, e.shieldFaces && initShieldFaces(e); },
    switches: [
      ["from", "START AT", [["PHASE 1", 0], ["PHASE 2", 0.655], ["PHASE 3", 0.325]], (v) => { NOW.from = v; if (S.t > 0) again(); }],
      ["die", "YOU CAN DIE", [["NO", 0], ["YES", 1]], (v) => { S.safe = !v; }],
    ],
  };
  const S = { on: false, kills: 0, slots: [], val: {}, done: {}, quiet: false, safe: true, t: 0 };
  const on = () => S.on && window.gameMode === "story";
  function open() { S.on = true; S.kills = 0; S.t = 0; S.done = {}; S.quiet = false; S.slots = []; RX.reset(); for (const s of NOW.ships) for (let i = 0; i < s[3]; i++) S.slots.push({ s, i, e: null, t: 0 }); for (const w of NOW.switches) { S.val[w[0]] = 0; w[3](w[2][0][1]); } for (const q of S.slots) put(q); bar(); }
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
    if (!on()) return; S.t++; for (const q of S.slots) { if (q.e && !q.e.dead && enemies.includes(q.e)) { q.t = 0; if (S.quiet && q.e._fb && !(RX.CHARGE[q.e.type])) q.e._fb.cd = Math.max(q.e._fb.cd, 20); } else if (q.t++ === 0) S.kills++; else if (q.t > 200) { q.t = 0; put(q); } }
    if (S.quiet) enemyBullets.length = 0; if (S.safe && !player.dead) player.hp = Math.max(player.hp, player.maxHp * 0.4);
    if (S.t % 10 === 0) for (const l of NOW.list) if (!S.done[l[0]] && l[2]()) { S.done[l[0]] = S.t; SND.play("check", { ui: true }); }
  }
  function draw(c) {                                             // the list, on the right
    if (!on()) return; const u = HUD.U(), x = GAME_W - 14, h = 14 * u; let y = 92 * u; c.save(); if (ST.isTouch()) { const l = NOW.list.find(q => !S.done[q[0]]), k = NOW.list.length, m = Object.keys(S.done).length; HUD.text(c, l ? (m + 1) + "/" + k + "  " + l[1] : "ALL DONE. PLAY AROUND", GAME_W / 2, 94 * u, l ? "#ffe14a" : "#5aff78", 9 * u, "center", 1); c.restore(); return; }      // no room for the list between two thumbs: one thing at a time
    c.globalAlpha = 0.55; c.fillStyle = "#050a14"; c.fillRect(x - 440 * u * (GAME_W > 1100 ? 1 : 0.95), y - 14 * u, 450 * u, (NOW.list.filter(l => !(S.done[l[0]] && S.t - S.done[l[0]] > 240)).length + 1) * h + 12); c.globalAlpha = 1; HUD.text(c, "TEST LAB " + NOW.ver + ": " + NOW.title, x, y, "#ffe14a", 11 * u, "right", 1); y += h + 2; for (const l of NOW.list) { const d = S.done[l[0]]; if (d && S.t - d > 240) continue; const f = d ? Math.max(0, 1 - (S.t - d) / 40) : 0; HUD.text(c, l[1] + (d ? " ✓" : " ·"), x, y, f > 0 ? "#ffffff" : d ? "#5aff78" : "#cfe0ee", 9 * u, "right", d ? 0.6 + 0.4 * f : 0.9); y += h; } c.restore();
  }
  return { NOW, S, on, open, close, again, flip, tick, draw };
})();
