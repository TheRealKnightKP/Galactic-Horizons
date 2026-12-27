// lab.js - the test lab (V1.21.0, now about V1.43). Module LAB. Story Mode, under Practice.
//
// Whatever is new in this version, set up so you can try it: ships that come back, a list of things to do that ticks itself off, and a few switches.
// EVERY UPDATE CHANGES `NOW`: the title, the list, the ships and the switches. Nothing else in here needs touching.
//   list    [id, what to do, done()]        ships   [type, how far, which way, how many]        switches   [id, label, values, set(value)]
const LAB = (function () {
  "use strict";
  const n = (k) => (RX.S.n[k] || 0) > 0;
  const him = () => allies.find(a => a.type === "Badger" && !a.dead);
  const FILMS = [["IT WAS OURS", "vesper_in"], ["ONE MINUTE", "both_out"], ["DON'T LOOK", "weather_out"], ["THE DRAWINGS", "nine_in"], ["FASTER WHEN FULL", "nine_out"], ["THE ROOF", "opening"], ["A REAL WALL", "sim_end"], ["CLASSIFIED", "test_out"], ["THREE WEEKS", "lantern_in"], ["THE BELT", "belt_in"], ["MUGS", "belt_out"], ["RED TIDE", "tide_in"], ["THE LOCKERS", "tide_out"], ["THE REEF", "reef_in"], ["ONE SECOND", "reef_out"], ["LAMP OUT", "sky_in"], ["TWO WAS ENOUGH", "sky_out"], ["THE CANS", "hall_in"], ["BONES", "hall_out"], ["NINE YEARS", "shadow_in"], ["ONE LINE", "shadow_out"], ["THE BOAT", "bone_in"], ["THE END OF THE ACT", "act_end"], ["THE BORDER", "quiet_in"], ["DON'T", "quiet_out"], ["A BIG ROOM", "two_in"], ["WHEN?", "call_in"], ["THE DARK SUN", "sun_in"], ["ELEVEN SECONDS", "sun_out"], ["THEY KNEW", "shadowb_out"], ["MADE OF TWO", "made_in"], ["THE END OF THE ROAD", "road_out"], ["ONE TARGET", "eat_in"], ["ONE SHIP FITS", "eat_gap"], ["IT STAYS ON", "last_out"]], SONGS = [["NONE", ""], ["RED TIDE", "l02"], ["GLASS REEF", "l03"], ["LOW SKY", "l06"], ["LONG HALL", "l07"], ["LANTERN", "l09"], ["LAST CALL", "l13"], ["DARK SUN", "l14"], ["MADE OF TWO", "l16"], ["BONE ROAD", "l17"], ["THE SUN EATER", "l18"], ["THE THROAT", "l19"], ["UNDER THE CLOUDS", "l21"], ["BOTH OF THEM", "l22"], ["AHEAD OF THE DAWN", "l24"], ["SUN EATER NINE", "l25"]];
  const film = () => { const f = FILMS[S.val.film || 0]; Input.releaseAll(); CUT.play(f[1], () => { S.saw["f" + S.val.film] = true; S.saw.n = (S.saw.n || 0) + 1; if (FOLK.S.flat) S.saw.shapes = true; flip("film", true); }); };
  const hide = () => { const a = Math.random() * 6.2832; BOX.begin("lab", Object.assign({}, GH_BOXES.l06, { at: [window.quadW / 2 + Math.cos(a) * 1500, Math.max(200, Math.min(window.quadH - 200, window.quadH / 2 + Math.sin(a) * 1500))] })); };
  const NOW = {
    quick: "eld",
    ver: "1.44", title: "THEY GET UP AGAIN", sub: "the Eldritch. All of them, one of each, and nobody else to worry about",
    list: [
      ["up", "Shoot a HUSK down and watch it GET UP AGAIN", () => ELD.S.rose > 0],
      ["stay", "Shoot one while it is down", () => ELD.S.stayed > 0],
      ["yolk", "The NEST: shoot it while it is OPEN. Or HOOK the yolk out", () => ELD.S.yolks > 0],
      ["leech", "Let a LEECH hold on, and DASH", () => ELD.S.shaken > 0],
      ["fire", "Light the WEEPER'S ACID with something that burns", () => ELD.S.fire > 0],
      ["flesh", "Rip the FLESH off somebody. The ship lets go", () => ELD.S.freed > 0],
      ["echo", "SEND ME a CHOIR, and PARRY its voice", () => ELD.S.echoed > 0],
    ],
    ships: [["Husk", 460, -0.4, 3], ["Leech", 560, 2.2, 3], ["Weeper", 700, 0.9, 1], ["Nest", 640, -1.6, 1], ["Grasper", 860, 2.9, 1]],
    born: (e) => { S.saw = S.saw || {}; if (S.saw.pp === undefined) { S.saw.pp = GN.S.perfects; IMP.S.n = {}; } if (!BOX.S.test) hide(); if (!him()) { DUO.reset(true); WING.spawn("Badger", player.x - 80, player.y + 70, { name: "BADGER" }); } },
    watch: () => { const b = him(); if (LOAD.on()) S.saw.tips = Math.max(S.saw.tips || 0, LOAD.S.read - (S.saw.read0 || 0)); DARE.step(); if (DARE.S.test && DARE.S.d && DARE.S.d.ev && DARE.ok()) (S.saw.dares = S.saw.dares || {})[DARE.S.d.ev] = 1; if (S.slots.some(q => q.e && q.e.type === "Bulwark" && q.e._rx && q.e._rx.open > 0)) S.saw.open = true; for (const q of S.slots) if (q.e && q.e.type === "Corsair" && q.e.dead) S.saw.corsair = true; if (BOX.S.str > 0.02) S.saw.heard = true; if (BOX.S.str > 0.72) S.saw.warm = true; if (b && b.down > 0 && b.down < 9999 && --b.down === 0) b.vanguardActive = false; },
    switches: [
      ["eld", "SEND ME", [["NOTHING", ""], ["A CHOIR", "Choir"], ["A CARRIER", "Carrier"], ["A NEST", "Nest"], ["A GRASPER", "Grasper"], ["HARVESTERS", "Rouge"]], (v) => { if (S.t > 0 && v) for (let i = 0; i < (v === "Rouge" ? 3 : 1); i++) { const e = ST.spawnAt(v, player.x + 620 + i * 90, player.y - 120 + i * 120); if (e) e._warp = 16; } }],
      ["film", "SCENE", FILMS, () => {}],
      ["play", "WATCH", [["▶", 0], ["▶", 1]], () => { if (S.t > 0) film(); }],
      ["tape", "RECORDING", [["TOVA", "l09"], ["TOVA AGAIN", "l06"], ["RIN", "l01"], ["RIN AGAIN", "l07"], ["MILO", "l02"], ["MILO AGAIN", "l04"], ["OSK", "l03"], ["OSK AGAIN", "l05"]], (v) => { if (S.t > 0) { Input.releaseAll(); GH_CUTS.tape_lab = [CUT.SETS.tapeOf(GH_BOXES[v])]; CUT.play("tape_lab", () => { S.saw.tape = true; }); } }],
      ["people", "PEOPLE", [["3D", 1], ["SHAPES", 0]], (v) => { FOLK.S.flat = !v; }],
      ["load", "LOADING", [["SHOW", 0], ["SHOW", 1]], () => { if (S.t > 0) { const t = performance.now(); S.saw.read0 = LOAD.S.read || 0; LOAD.until(() => Math.min(1, (performance.now() - t) / 9000), () => {}); } }],
      ["dread", "DREADNAUGHT", [["ASLEEP", 0], ["AWAKE", 1]], (v) => { if (S.t > 0) wake(v); }],
      ["sun", "SUN", [["UPPER LEFT", -2.24], ["UPPER RIGHT", -0.8], ["LOWER RIGHT", 0.8], ["LOWER LEFT", 2.35]], (v) => { SKIN.T.sun = v === -2.24 ? [-0.62, -0.78] : [Math.cos(v), Math.sin(v)]; if (S.t > 0) S.saw.sun = (S.saw.sun || 0) + 1; }],
      ["flat", "SHIPS", [["3D", 1], ["FLAT", 0]], (v) => { MDL.S.on = !!v; if (S.t > 0 && !v) S.saw.flat = true; }],
      ["dare", "DARE", [["NONE", ""], ["CRASHES", "crash"], ["PARRIES", "parry"], ["CLOSE ONES", "graze"], ["NO HOOK", "hook"]], (v) => { if (S.t > 0) DARE.demo(v, v === "hook" ? 0 : 3); }],
      ["paint", "PAINT", [["YOURS", 0], ["HIS", 1]], (v) => { DARE.S.force = !!v; }],
      ["mid", "MIDDLE", [["NONE", ""], ["LINES", "lines"], ["GLASS", "glass"], ["CATCH", "catch"], ["COURIER", "chase"], ["GUNS", "power"], ["BOMBERS", "bombers"]], (v) => middle(v)],
      ["song", "SONG", SONGS, (v) => { S.song = v; if (S.t > 0 && v) (S.saw.songs = S.saw.songs || new Set()).add(v); }],
      ["heat", "HOW LOUD IT GETS", [["AS YOU FIGHT", null], ["CALM", 1], ["FIGHT", 2], ["HEAVY", 3], ["BOSS", 4], ["LAST", 5]], (v) => MUS.force(v)],
      ["smooth", "SMOOTH MOTION", [["ON", 1], ["OFF", 0]], (v) => { if (S.t > 0) { gameSettings.smooth = !!v; S.saw.smooth = (S.saw.smooth || 0) + 1; } }],
      ["quiet", "THEY SHOOT", [["YES", 0], ["NO", 1]], (v) => { S.quiet = !!v; }],
      ["snf", "THE SNUFFER", [["ASLEEP", 0], ["AWAKE", 1]], (v) => { if (S.t > 0) SNF.lab(v); }],
      ["nox", "THE LIGHT", [["ON", 0], ["OUT", 0.965]], (v) => NOX.on(v)],
      ["head", "HEADLIGHT (L)", [["YES", 1], ["NO", 0]], (v) => { NOX.S.head = !!v; }],
      ["box", "RECORDER", [["HIDDEN", 0], ["HIDDEN AGAIN", 1]], () => { if (S.t > 0) hide(); }],
      ["die", "YOU CAN DIE", [["NO", 0], ["YES", 1]], (v) => { S.safe = !v; }],
    ],
  };
  const big = (t) => enemies.find((e) => e.type === t && !e.dead);
  function wake(v) { const e = big("Dreadnaught"); if (e) e.dead = true; if (!v) return; MDL.loadFoes("lab"); const d = ST.spawnAt("Dreadnaught", Math.max(700, Math.min(window.quadW - 700, player.x + 900)), Math.max(500, Math.min(window.quadH - 500, player.y))); if (d) d._warp = 16; }
  // one of the four middles, here in the arena (mid.js)
  function middle(v) { for (const e of enemies) if (e._enc === "mid") e.dead = true; MID.begin(); S.mid = v && S.t > 0 ? MID.demo(v, window.quadW / 2, window.quadH / 2) : null; if (!S.mid) return; LV.S.enc = LV.S.enc || {}; LV.S.wave = LV.S.wave || {}; for (const q of S.slots) { if (q.e) q.e.dead = true; q.e = null; q.t = 1; } const w = NOW.switches.find(s => s[0] === "mid"); FX.label(player.x + player.w / 2, player.y - 40, w[2][S.val.mid][0], "#ffd98a", 20, 110); }
  function middling() { if (!S.mid) { MID.tick(); return; } for (const q of S.slots) q.t = Math.min(q.t, 60); if (MID.step(S.mid)) { (S.saw.midDone = S.saw.midDone || {})[S.mid.job] = 1; S.mid = null; S.val.mid = 0; SND.play("perfect"); bar(); } MID.tick(); }
  const S = { mid: null, on: false, kills: 0, slots: [], val: {}, done: {}, quiet: false, safe: true, t: 0 };
  const on = () => S.on && window.gameMode === "story";
  function open() { S.on = true; S.open = false; Object.assign(NOX.S, { baits: 0, hid: 0, never: 0 }); S.kills = 0; S.saw = {}; S.aims = 0; RIV.begin(); EAT.begin(); MID.begin(); S.mid = null; S.t = 0; S.done = {}; S.quiet = false; S.slots = []; RX.reset(); for (const s of NOW.ships) for (let i = 0; i < s[3]; i++) S.slots.push({ s, i, e: null, t: 0 }); for (const w of NOW.switches) { S.val[w[0]] = 0; w[3](w[2][0][1]); } for (const q of S.slots) put(q); bar(); }
  function close() { SKIN.T.sun = [-0.62, -0.78]; MDL.S.on = true; DARE.S.force = false; if (DARE.S.test) DARE.begin(null); S.mid = null; MID.begin(); if (S.on && S.val.smooth === 1) gameSettings.smooth = true; S.on = false; S.song = ""; MUS.force(null); SNF.close(); EAT.lab(0); NOX.on(0); NOX.S.head = true;  LRN.S.force = null; const el = document.getElementById("labBar"); if (el) el.remove(); }
  function put(q) { const a = q.s[2] + (q.i - (q.s[3] - 1) / 2) * 0.22, x = window.quadW / 2 + Math.cos(a) * q.s[1], y = window.quadH / 2 + Math.sin(a) * q.s[1]; q.e = ST.spawnAt(q.s[0], x, y); if (q.e && NOW.born) NOW.born(q.e); if (q.e && S.t > 0) q.e._warp = 16; }
  function again() { for (const q of S.slots) { if (q.e && !q.e.dead) q.e.dead = true; q.e = null; q.t = 0; } enemies = enemies.filter(e => !e.dead); debris = []; _debrisArea = 0; enemyBullets = []; for (const q of S.slots) put(q); }
  function flip(id, still) { const w = NOW.switches.find(q => q[0] === id); if (!w) return; S.val[id] = (S.val[id] + 1) % w[2].length; w[3](w[2][S.val[id]][1]); if (!still) SND.play("ui", { ui: true }); bar(); }
  function bar() {
    let el = document.getElementById("labBar"); if (!el) { el = document.createElement("div"); el.id = "labBar"; el.className = "gh-lab"; document.body.appendChild(el); }
    // on a phone the row would cover the health bar and Pause, so it folds into one button, with the switch you need while flying (NOW.quick) next to it
    const one = (w) => '<button data-l="' + w[0] + '">' + w[1].replace(ST.isTouch() ? / \(.\)$/ : /$^/, "") + ": <b>" + w[2][S.val[w[0]]][0] + "</b></button>", ships = '<button data-l="again">NEW SHIPS</button>', fold = ST.isTouch(), q = NOW.switches.find(w => w[0] === NOW.quick); el.className = "gh-lab" + (fold ? " fold" + (S.open ? " open" : "") : "");
    el.innerHTML = !fold ? ships + NOW.switches.filter((w, i) => S.open || i < 8).map(one).join("") + '<button data-l="fold">' + (S.open ? "LESS ▴" : "MORE ▾") + "</button>" : '<div class="gh-lr"><button data-l="fold">SWITCHES ' + (S.open ? "▴" : "▾") + "</button>" + (q ? one(q) : "") + '</div><div class="gh-lp">' + ships + NOW.switches.filter(w => w !== q).map(one).join("") + "</div>";
    el.querySelectorAll("button").forEach(b => { b.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); }; b.onclick = (e) => { e.stopPropagation(); b.blur(); const k = b.getAttribute("data-l"); if (k === "fold") { S.open = !S.open; bar(); } else if (k === "again") { SND.play("ui", { ui: true }); again(); } else flip(k); }; });
  }
  function tick() {
    if (!on()) return; S.t++; middling(); SNF.step(); EAT.step(); if (NOW.watch) NOW.watch(); for (const q of S.slots) { if (q.e && !q.e.dead && enemies.includes(q.e)) { q.t = 0; if (S.quiet && q.e._fb && !(RX.CHARGE[q.e.type])) q.e._fb.cd = Math.max(q.e._fb.cd, 20); } else if (q.t++ === 0) S.kills++; else if (q.t > 200) { q.t = 0; put(q); } }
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
