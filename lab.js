// lab.js - the test lab (V1.21.0, now about V1.34). Module LAB. Story Mode, under Practice.
//
// Whatever is new in this version, set up so you can try it: ships that come back, a list of things to do that ticks itself off, and a few switches.
// EVERY UPDATE CHANGES `NOW`: the title, the list, the ships and the switches. Nothing else in here needs touching.
//   list    [id, what to do, done()]        ships   [type, how far, which way, how many]        switches   [id, label, values, set(value)]
const LAB = (function () {
  "use strict";
  const n = (k) => (RX.S.n[k] || 0) > 0;
  const him = () => allies.find(a => a.type === "Badger" && !a.dead);
  const FILMS = [["THE BELT", "belt_in"], ["RED TIDE", "tide_in"], ["THE LOCKERS", "tide_out"], ["THE REEF", "reef_in"], ["ONE SECOND", "reef_out"], ["LAMP OUT", "sky_in"], ["TWO WAS ENOUGH", "sky_out"], ["THE CANS", "hall_in"], ["NINE YEARS", "shadow_in"], ["ONE LINE", "shadow_out"], ["THE BOAT", "bone_in"], ["THE END OF THE ACT", "act_end"], ["THE DARK SUN", "sun_in"], ["ELEVEN SECONDS", "sun_out"], ["A BIG ROOM", "two_in"], ["WHEN?", "call_in"], ["MADE OF TWO", "made_in"]];
  const film = () => { const f = FILMS[S.val.film || 0]; Input.releaseAll(); CUT.play(f[1], () => { S.saw["f" + S.val.film] = true; S.saw.n = (S.saw.n || 0) + 1; flip("film", true); }); };
  const hide = () => { const a = Math.random() * 6.2832; BOX.begin("lab", Object.assign({}, GH_BOXES.l06, { at: [window.quadW / 2 + Math.cos(a) * 1500, Math.max(200, Math.min(window.quadH - 200, window.quadH / 2 + Math.sin(a) * 1500))] })); };
  const NOW = {
    quick: "head",
    ver: "1.34", title: "THREE SHIPS", sub: "every new ship hits harder than the last one. And the Snuffer is still here",
    list: [
      ["down", "Shoot three down. Then try another ship", () => S.kills >= 3],
      ["wake", "Wake the Snuffer (up there)", () => SNF.S.boss > 0],
      ["feed", "Feed it a ball, then shoot its throat", () => SNF.S.blasts >= 1],
      ["kill", "Six times", () => !!S.saw.snf || SNF.S.dawn > 0],
      ["hide", "Headlight off, no shots: they lose you", () => NOX.S.hid >= 1],
      ["never", "Shoot one with pale eyes", () => NOX.S.never >= 1],
    ],
    ships: [["Sprite", 640, 1.6, 4], ["Raptor", 620, -0.5, 2], ["Rouge", 700, 0.6, 1], ["Corsair", 820, 2.6, 1]],
    born: () => { S.saw = S.saw || {}; if (!BOX.S.test) hide(); if (!him()) { DUO.reset(true); WING.spawn("Badger", player.x - 80, player.y + 70, { name: "BADGER" }); } },
    watch: () => { const b = him(); if (BOX.S.str > 0.02) S.saw.heard = true; if (BOX.S.str > 0.72) S.saw.warm = true; if (b && b.down > 0 && b.down < 9999 && --b.down === 0) b.vanguardActive = false; },
    switches: [
      ["snf", "THE SNUFFER", [["ASLEEP", 0], ["AWAKE", 1]], (v) => { if (S.t > 0) SNF.lab(v); }],
      ["nox", "THE LIGHT", [["OUT", 0.965], ["ON", 0]], (v) => NOX.on(v)],
      ["head", "HEADLIGHT (L)", [["YES", 1], ["NO", 0]], (v) => { NOX.S.head = !!v; }],
      ["film", "SCENE", FILMS, () => {}],
      ["play", "WATCH", [["▶", 0], ["▶", 1]], () => { if (S.t > 0) film(); }],
      ["box", "RECORDER", [["HIDDEN", 0], ["HIDDEN AGAIN", 1]], () => { if (S.t > 0) hide(); }],
      ["die", "YOU CAN DIE", [["NO", 0], ["YES", 1]], (v) => { S.safe = !v; }],
    ],
  };
  const S = { on: false, kills: 0, slots: [], val: {}, done: {}, quiet: false, safe: true, t: 0 };
  const on = () => S.on && window.gameMode === "story";
  function open() { S.on = true; S.open = false; Object.assign(NOX.S, { baits: 0, hid: 0, never: 0 }); S.kills = 0; S.saw = {}; RIV.begin(); S.t = 0; S.done = {}; S.quiet = false; S.slots = []; RX.reset(); for (const s of NOW.ships) for (let i = 0; i < s[3]; i++) S.slots.push({ s, i, e: null, t: 0 }); for (const w of NOW.switches) { S.val[w[0]] = 0; w[3](w[2][0][1]); } for (const q of S.slots) put(q); bar(); }
  function close() { S.on = false; SNF.close(); NOX.on(0); NOX.S.head = true;  LRN.S.force = null; const el = document.getElementById("labBar"); if (el) el.remove(); }
  function put(q) { const a = q.s[2] + (q.i - (q.s[3] - 1) / 2) * 0.22, x = window.quadW / 2 + Math.cos(a) * q.s[1], y = window.quadH / 2 + Math.sin(a) * q.s[1]; q.e = ST.spawnAt(q.s[0], x, y); if (q.e && NOW.born) NOW.born(q.e); if (q.e && S.t > 0) q.e._warp = 16; }
  function again() { for (const q of S.slots) { if (q.e && !q.e.dead) q.e.dead = true; q.e = null; q.t = 0; } enemies = enemies.filter(e => !e.dead); debris = []; _debrisArea = 0; enemyBullets = []; for (const q of S.slots) put(q); }
  function flip(id, still) { const w = NOW.switches.find(q => q[0] === id); if (!w) return; S.val[id] = (S.val[id] + 1) % w[2].length; w[3](w[2][S.val[id]][1]); if (!still) SND.play("ui", { ui: true }); bar(); }
  function bar() {
    let el = document.getElementById("labBar"); if (!el) { el = document.createElement("div"); el.id = "labBar"; el.className = "gh-lab"; document.body.appendChild(el); }
    // on a phone the row would cover the health bar and Pause, so it folds into one button, with the switch you need while flying (NOW.quick) next to it
    const one = (w) => '<button data-l="' + w[0] + '">' + w[1].replace(ST.isTouch() ? / \(.\)$/ : /$^/, "") + ": <b>" + w[2][S.val[w[0]]][0] + "</b></button>", ships = '<button data-l="again">NEW SHIPS</button>', fold = ST.isTouch(), q = NOW.switches.find(w => w[0] === NOW.quick); el.className = "gh-lab" + (fold ? " fold" + (S.open ? " open" : "") : "");
    el.innerHTML = !fold ? ships + NOW.switches.map(one).join("") : '<div class="gh-lr"><button data-l="fold">SWITCHES ' + (S.open ? "▴" : "▾") + "</button>" + (q ? one(q) : "") + '</div><div class="gh-lp">' + ships + NOW.switches.filter(w => w !== q).map(one).join("") + "</div>";
    el.querySelectorAll("button").forEach(b => { b.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); }; b.onclick = (e) => { e.stopPropagation(); b.blur(); const k = b.getAttribute("data-l"); if (k === "fold") { S.open = !S.open; bar(); } else if (k === "again") { SND.play("ui", { ui: true }); again(); } else flip(k); }; });
  }
  function tick() {
    if (!on()) return; S.t++; SNF.step(); if (NOW.watch) NOW.watch(); for (const q of S.slots) { if (q.e && !q.e.dead && enemies.includes(q.e)) { q.t = 0; if (S.quiet && q.e._fb && !(RX.CHARGE[q.e.type])) q.e._fb.cd = Math.max(q.e._fb.cd, 20); } else if (q.t++ === 0) S.kills++; else if (q.t > 200) { q.t = 0; put(q); } }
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
