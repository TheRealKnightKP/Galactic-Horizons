// ui.js - Story Mode screens (R8, V1.13.2). Module UI.
//
// Play (story or practice), the three saves, the map between missions, the Armory (weapon variants for P-points), How to play, the level end card, and the moving scene behind the
// menus. Everything is plain buttons in .menu panels, so mouse, touch, pad and the arrow keys (Input.menuKey) all work on every screen.
// Looks live in style.css under .gh-*.
const UI = (function () {
  "use strict";
  const $ = (id) => document.getElementById(id), esc = (s) => String(s).replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
  const HEROES = [
    { id: "Comet", role: "Fast and light", pas: "SLIPSTREAM", d: "After a dash your guns hit harder and fire faster. Near misses feed momentum.", s: [10, 6, 6] },
    { id: "Vengeance", role: "Hits harder when hurt", pas: "RAGE", d: "Low hull means more damage. Red rounds and kills heal you.", s: [7, 7, 6] },
    { id: "Retribution", role: "Modular flagship", pas: "FLAGSHIP", d: "Longer reach, a wider view, two wingmen and a dash that rams. Parts tear off: hook them back on to repair.", s: [5, 9, 6] },
  ];
  const S = { hero: "Comet", lv: "l01", gun: 0, from: "hub", t: 0, tab: "play", view: "play", ask: 0 };
  const COL = { D: "#8a97a6", C: "#9fe8ff", B: "#7dff8a", A: "#ffe14a", S: "#ff9a2e", P: "#ff3df0" };
  const kindOf = (l) => !l.map ? "OPEN SPACE" : l.map.carve ? "MEGASTRUCTURE" : "ATMOSPHERE";
  const levels = () => Object.values(window.GH_LEVELS || {}).filter(l => !l.secret).sort((a, b) => (a.order || 99) - (b.order || 99));
  const click = () => { if (typeof SND !== "undefined") SND.play("ui", { ui: true }); };
  const badge = (r) => '<span class="gh-rank" style="color:' + (COL[r] || "#3a4a5e") + '">' + (r || "-") + "</span>";
  const bar = (v) => '<i class="gh-bar"><b style="width:' + v * 10 + '%"></b></i>';
  function load() { const s = LV.loadSave(); if (HEROES.some(h => h.id === s.hero)) S.hero = s.hero; if (s.last && (GH_LEVELS[s.last] || s.last === "level")) S.lv = s.last; }
  function keep() { const s = LV.loadSave(); s.hero = S.hero; s.last = S.lv; LV.writeSave(); }

  // while the opening film plays the line has nothing to do: what the first mission needs comes then (only the files, no work that could make the film stutter)
  function early() { for (const f of ["Starlight.png", "Comet3D.webp", "Comet3D_big.webp", "Comet3D_guns.webp", "Badger3D.webp", "Badger.png", ...["Raptor", "Sprite", "Rouge", "Corsair"].map(k => ENEMIES[k].image), "Gear3D.webp", "Gate3D.webp", "LanternStation.webp", ENEMIES.Dominion.image, ENEMIES.Prometheus.image]) getImage(f); }
  function preload() { if (S.pre) return; S.pre = true; GEAR.load(); MDL.load(heroFor(S.lv, S.hero)); FOE.paint(); for (const f of ["Retribution_Parts.png", "Ghost.png", "Spectre.png", "Badger.png", "Hauler.png", "CivShuttle.webp", "CivTender.webp", "CivLiner.webp", "LanternStation.webp", "PicketStation.webp"]) getImage(f);
    // so nothing appears as a blank shape. The ships of the story first, the forty of the arcade modes when those are here: on a slow line they all came at the same time
    const all = (t, w) => { for (const k in t) if (t[k] && t[k].image && !/Eldritch/.test(t[k].image) && (!w || w.includes(k))) { getImage(t[k].image); for (const f of t[k].animFrames || []) getImage(f); } }; all(ENEMIES, ["Raptor", "Sprite", "Rouge", "Corsair", "Healer", "Bulwark", "Prometheus", "Dominion", "Dreadnaught"]); all(SHIPS, ["Starlight", "Comet", "Vengeance", "Retribution"]);
    const mine = Object.keys(imgCache), t0 = Date.now(), id = setInterval(() => { if (Date.now() - t0 < 60000 && !mine.every(k => imgCache[k].complete)) return; clearInterval(id); for (const t of [ENEMIES, SHIPS, ALLY_SHIP_DEFS]) all(t); }, 400); }
  // ── Play ── the first choice, the three stories, the map between missions, and practice. S.view says which one the screen shows
  function enter(view) { preload(); if (view) S.view = view; { const n = $("gameNotif"); if (n) n.style.opacity = "0"; } for (const id of ["topMenu", "armoryMenu", "helpMenu"]) { const e = $(id); if (e) e.style.display = "none"; } $("storyMenu").style.display = "flex"; hub(); eight(); }
  function eight() { if (S.view === "map" && BOX.ready()) CUT.play("eight", () => hub()); }      // the last recorder has something after it
  function view(v) { click(); S.view = v; S.ask = 0; if (v === "practice" && GH_LEVELS[S.lv]) S.lv = "free"; if (v === "map" && !GH_LEVELS[S.lv]) S.lv = MAP.front() || "l00"; hub(); refocus("#storyMenu [data-gp-default]"); }
  const PRACTICE = [["level", "Survival test", () => "3 minutes, then the Dominion"], ["free", "Playground", () => "spawn what you want, no grading"], ["lab", "Test lab", () => "new in " + LAB.NOW.ver + ": " + LAB.NOW.title.toLowerCase()]];
  const top = (back, title, more) => '<div class="gh-top"><button class="gh-ghost" onclick="' + back + '">← Back</button><h2>' + title + "</h2>" + (more ? '<span class="gh-pts" title="P-points">' + VAR.points() + ' P</span><button class="gh-ghost" onclick="UI.open(\'armory\')">Armory</button><button class="gh-ghost" onclick="UI.open(\'help\')">How to play</button>' : "") + "</div>";
  const foot = (body) => '<div class="gh-foot">' + body + '<button class="gh-go" data-gp-default="1" onclick="UI.launch()">Launch</button></div>';
  function hub() {
    const el = $("storyMenu"); if (!el) return; if (!S.loaded) { S.loaded = true; load(); } if (!SCREEN[S.view]) S.view = "play"; el.className = "menu gh-screen gh-v-" + S.view; el.innerHTML = SCREEN[S.view](); MAP.S.on = S.view === "map"; if (S.view === "map") place(); paint(el);
  }
  const SCREEN = {
    play: () => top("backToTopMenu()", "Play") + '<div class="gh-two"><button class="gh-big" data-gp-default="1" onclick="UI.view(\'slots\')"><b>Story</b><span>Galiant, Badger and the war for Kestrel. Three saves.</span></button><button class="gh-big" onclick="UI.view(\'practice\')"><b>Practice</b><span>The survival test, the playground and the test lab.</span></button></div>',
    slots: () => top("UI.view('play')", "Story") + '<div class="gh-slots">' + Array.from({ length: LV.SLOTS }, (_, i) => slotCard(i + 1)).join("") + '</div><div class="gh-carry"><button class="gh-ghost" onclick="UI.view(\'bring\')">Bring a story from another device</button></div>',
    send: () => top("UI.view('slots')", "To another device") + CARRY.send(S.from || LV.slot()),
    bring: () => top("UI.view('slots')", "From another device") + CARRY.bring(),
    practice: () => top("UI.view('play')", "Practice", true) + '<div class="gh-hub">' + heroes() + '<div class="gh-sys">Where</div><div class="gh-levels">' + PRACTICE.map(([k, n, d]) => '<button class="gh-lv sm' + (S.lv === k ? " on" : "") + '" onclick="UI.pickLevel(\'' + k + '\')"><span class="gh-lt">' + n + '</span><span class="gh-lk">' + d() + "</span></button>").join("") + "</div></div>" + foot('<p id="lvBest">' + bestLine() + "</p>"),
    map: () => top("UI.view('slots')", esc(GH_MAP.system) + " system", true) + '<div class="gh-map" id="mapArea">' + mapNodes() + "</div>" + foot('<div class="gh-info"><div class="gh-it"><b>' + esc(GH_LEVELS[S.lv].name) + "</b> " + badge(LV.bestOf(S.lv)) + (seenOf(S.lv).length ? '<button class="gh-ghost gh-re" onclick="UI.watch()">▶ Scene</button>' : "") + boxLine() + '</div><p id="lvBest">' + bestLine() + "</p></div>" + ships()),
  };
  // the scenes of a mission that you have already seen
  const seenOf = (id) => [GH_LEVELS[id].intro, GH_LEVELS[id].outro].filter(k => k && (CUT.seen(k) || LV.bestOf(id)));
  const boxLine = () => { const t = BOX.info(S.lv); return !t ? "" : BOX.has(S.lv) ? '<button class="gh-ghost gh-re gh-box" onclick="UI.tape()">▶ ' + esc(BOX.ALL()[S.lv].who + " " + BOX.ALL()[S.lv].n + " of 2") + "</button>" : '<span class="gh-lost">' + esc(t) + "</span>"; };
  function tape() { click(); BOX.play(S.lv, () => hub()); }
  function watch() { click(); const l = seenOf(S.lv), go = () => { const k = l.shift(); if (k) CUT.play(k, go); else hub(); }; go(); }
  const heroes = () => '<div class="gh-heroes">' + HEROES.map(h => '<button class="gh-hero' + (h.id === S.hero ? " on" : "") + '" onclick="UI.pickHero(\'' + h.id + '\')"><canvas data-ship="' + h.id + '" width="220" height="150"></canvas><span class="gh-hn">' + h.id + '</span><span class="gh-hr">' + h.role + '</span><span class="gh-hs">' + ["SPEED", "HULL", "REACH"].map((n, i) => "<em>" + n + "</em>" + bar(h.s[i])).join("") + "</span></button>").join("") + '</div><div class="gh-pass"><b>' + HEROES.find(h => h.id === S.hero).pas + "</b> " + HEROES.find(h => h.id === S.hero).d + "</div>";
  // the ship you take. A mission is flown first in the ship the story gives you
  const ships = () => { const c = GH_LEVELS[S.lv], own = (LV.bestOf(S.lv) || c.secret) && !c.skin; return own ? '<div class="gh-ships">' + HEROES.map(h => '<button class="gh-ship' + (h.id === S.hero ? " on" : "") + '" title="' + h.id + '" onclick="UI.pickHero(\'' + h.id + '\')"><canvas data-ship="' + h.id + '" width="150" height="102"></canvas><span>' + h.id + "</span></button>").join("") + "</div>" : ""; };
  function mapNodes() {
    const nw = MAP.news(), sd = GH_MAP.sides; return MAP.ids().map((k, i) => { const l = GH_LEVELS[k], o = LV.isOpen(k), n = nw.find(q => q[0] === k), r = LV.bestOf(k); return '<button class="gh-node' + (k === S.lv ? " on" : "") + (o ? "" : " shut") + (GH_MAP.places[k].at[1] > 0.5 ? " low" : "") + '" data-id="' + k + '" onclick="UI.pickLevel(\'' + k + '\')" aria-label="' + esc(l.name) + '">' + (n ? '<i class="gh-news">' + esc(n[1]) + "</i>" : "") + '<span class="gh-nn">' + (r ? '<b style="color:' + COL[r] + '">' + r + "</b> " : "") + (i + 1) + ". " + esc(l.name) + '</span><span class="gh-np">' + esc(GH_MAP.places[k].place) + "</span></button>"; }).join("")
      + (RIV.open() ? '<button class="gh-node gh-sig' + (S.lv === "echo" ? " on" : "") + '" data-id="echo" onclick="UI.pickLevel(\'echo\')" aria-label="Simulator 5"><span class="gh-nn">' + (LV.bestOf("echo") ? '<b style="color:' + COL[LV.bestOf("echo")] + '">' + LV.bestOf("echo") + "</b> SIMULATOR 5" : "SIMULATOR 5") + '</span><span class="gh-np">' + (LV.bestOf("echo") ? "version " + RIV.version() + " is ready" : "not on the list") + "</span></button>" : "")
      + '<div class="gh-key">' + Object.values(sd).map(([n, c]) => '<span style="--c:' + c + '">' + n + "</span>").join("") + "</div>";
  }
  function place() { const a = $("mapArea"); if (!a) return; MAP.measure(a); const A = a.getBoundingClientRect(), r = Math.min(A.height * 0.135, A.width * 0.038); a.style.setProperty("--r", r + "px"); a.querySelectorAll(".gh-node").forEach(b => { const p = MAP.pos(b.getAttribute("data-id")); b.style.left = p[0] * 100 + "%"; b.style.top = p[1] * 100 + "%"; }); MAP.S.sel = S.lv; }
  addEventListener("resize", () => { if (MAP.S.on) setTimeout(place, 60); });
  function slotCard(n) {
    const d = LV.peek(n); if (!d) return '<div class="gh-slot"><div class="gh-sn">' + n + '</div><div class="gh-st">New story</div><p>From the beginning.</p><button class="gh-go"' + (n === LV.slot() ? ' data-gp-default="1"' : "") + ' onclick="UI.begin(' + n + ')">Start</button></div>';
    const l = levels(), v = l.filter(q => d.levels[q.id]), p = v.filter(q => d.levels[q.id].rank === "P").length, nx = l.find(q => !d.levels[q.id] && (q.order || 0) > Math.max(0, ...v.map(z => z.order || 0))) || l.find(q => !d.levels[q.id]);
    return '<div class="gh-slot' + (n === LV.slot() ? " on" : "") + '"><div class="gh-sn">' + n + '</div><div class="gh-st">Act 1: Lab Rat</div><p>' + v.length + " of " + l.length + " missions<br>" + p + " P rank" + (p === 1 ? "" : "s") + ", " + (d.pts || 0) + " P<br>" + (nx ? "Next: " + esc(nx.name) : "Act 1 finished") + '</p><button class="gh-go"' + (n === LV.slot() ? ' data-gp-default="1"' : "") + ' onclick="UI.resume(' + n + ')">Continue</button><div class="gh-ers"><button class="gh-era" onclick="UI.erase(' + n + ')">' + (S.ask === n ? "Erase it?" : "Erase") + '</button><button class="gh-era" onclick="UI.S.from=' + n + ';UI.view(\'send\')">To another device</button></div></div>';
  }
  function resume(n) { click(); SCR.go(); CARRY.hold(); LV.useSlot(n); S.lv = "l01"; load(); if (!GH_LEVELS[S.lv] || !LV.isOpen(S.lv)) S.lv = MAP.front() || "l00"; const f = MAP.front(); if (f && LV.bestOf(S.lv)) S.lv = f; S.view = "map"; hub(); refocus("#storyMenu [data-gp-default]"); eight(); }
  function begin(n) { click(); SCR.go(); CARRY.hold(); initAudio(); LV.eraseSlot(n); const s = LV.useSlot(n); s.begun = 1; S.hero = "Comet"; S.lv = "l00"; keep(); S.view = "map"; hub(); CUT.play("opening", () => fly("l00")); }
  function erase(n) { click(); if (S.ask !== n) { S.ask = n; hub(); return; } S.ask = 0; LV.eraseSlot(n); hub(); }
  function bestLine() { const c = GH_LEVELS[S.lv]; if (c && !LV.isOpen(S.lv)) return "Finish " + esc(GH_LEVELS[MAP.front()].name) + " first."; if (!c) return S.lv === "level" ? "Graded, but it pays no P-points." : S.lv === "lab" ? "Try what is new: " + LAB.NOW.sub + ". You cannot die in here." : "Try the guns, the allies and the empty Tempest."; const o = LV.loadSave().levels[S.lv]; if (c.secret && LV.bestOf(S.lv)) return "Version " + RIV.version() + ". It has watched you for " + RIV.profile().min + " minutes, and it keeps what it learns.<br>Best: " + o.rank + "   " + LV.fmt(o.time) + "   ·   S time " + LV.fmt(c.time.S); return (c.brief ? esc(c.brief) + "<br>" : "") + (c.skin ? '<b style="color:#ffe14a">Flown in the ' + c.skin + ".</b> " : heroFor(S.lv, S.hero) !== S.hero ? '<b style="color:#ffe14a">First flight is in the Comet.</b> ' : "") + (o ? "Best: " + o.rank + "   " + LV.fmt(o.time) + "   style " + o.style : "Not played yet") + "   ·   S time " + LV.fmt(c.time.S); }
  function paint(root) {                                         // his ship art on the hero buttons
    root.querySelectorAll("canvas[data-ship]").forEach(cv => {
      const n = cv.getAttribute("data-ship"), img = getImage(SHIPS[n].image), go = () => { const c = cv.getContext("2d"); c.clearRect(0, 0, cv.width, cv.height); { c.save(); c.translate(cv.width / 2 - 4, cv.height / 2); c.rotate(Math.PI); const ok = MDL.big(n, c, cv.width * 0.84, 0, 0); c.restore(); if (ok) return; const im = getImage(MDL.DEF[n].big); if (!im.complete) im.addEventListener("load", go, { once: true }); } const k = LOOK.sprite(img, 190, 142, ""), s = Math.min(cv.width * 0.92 / k.dw, cv.height * 0.92 / k.dh); c.save(); c.translate(cv.width / 2, cv.height / 2); c.scale(-1, 1); c.drawImage(k.cv, -k.dw * s / 2, -k.dh * s / 2, k.dw * s, k.dh * s); SKIN.over(c, { dw: k.dw * s, dh: k.dh * s }, { _mir: true, w: 190, h: 142 }, SKIN.get(img, 40), 0); c.restore(); };
      if (img.complete && img.naturalWidth) go(); else img.addEventListener("load", go, { once: true });
    });
  }
  const refocus = (sel) => { const e = document.querySelector(sel); if (e) { try { e.focus({ preventScroll: true }); } catch (er) {} } };
  const warm = () => { if (typeof SKIN !== "undefined") SKIN.warm(S.lv, heroFor(S.lv, S.hero)); };
  const redo = (f) => { const q = () => $("storyMenu").querySelector(".gh-hub"), y = q() ? q().scrollTop : 0; hub(); if (q()) q().scrollTop = y; refocus(f); };
  function pickHero(h) { click(); S.hero = h; keep(); warm(); MDL.load(heroFor(S.lv, h)); redo(S.view === "map" ? ".gh-ship.on" : ".gh-hero.on"); }
  function pickLevel(l) { if (S.lv === l && LV.isOpen(l)) { click(); launch(); return; } if (LV.isOpen(l)) click(); else SND.play("empty", { ui: true }); S.lv = l; if (LV.isOpen(l)) { keep(); warm(); MDL.load(heroFor(l, S.hero)); } redo(S.view === "map" ? ".gh-node.on" : ".gh-lv.on"); }
  // an act is flown for the first time in the ship it gives you. After that, any ship
  const FIRST = { 1: "Comet" };
  const heroFor = (lv, h) => { const c = GH_LEVELS[lv]; if (!HEROES.some(q => q.id === h)) h = S.hero; return c && c.skin ? "Comet" : c && FIRST[c.act] && !LV.loadSave().levels[lv] ? FIRST[c.act] : h; };
  function launch() { initAudio(); if (!LV.isOpen(S.lv)) { SND.play("empty", { ui: true }); return; } SCR.go(); keep(); if (GH_LEVELS[S.lv]) fly(S.lv); else startStory(heroFor(S.lv, S.hero), S.lv === "free" ? undefined : S.lv); }
  // to a mission, through its scene if you have not seen it. A retry never comes this way
  function fly(id) { S.lv = id; S.view = "map"; const c = GH_LEVELS[id]; if (c.secret && !CUT.seen(c.intro)) initAudio(); const go = () => startStory(heroFor(id, S.hero), id); if (CUT.wants(c.intro)) CUT.play(c.intro, go); else go(); }

  // ── Armory ─────────────────────────────────────────────────
  function ensure(id) { let el = $(id); if (!el) { el = document.createElement("div"); el.id = id; el.className = "menu gh-screen"; el.style.display = "none"; document.body.appendChild(el); } return el; }
  function open(what, from) {
    click(); S.from = from || "hub"; for (const id of ["storyMenu", "pauseMenu", "topMenu", "settingsMenu"]) { const e = $(id); if (e && e.style.display !== "none") { e.style.display = "none"; if (!from) S.from = id; } }
    const el = ensure(what + "Menu"); el.style.display = "flex"; if (what === "armory") armory(); else help();
  }
  function close() { click(); for (const id of ["armoryMenu", "helpMenu"]) { const e = $(id); if (e) e.style.display = "none"; } const b = $(S.from) || $("storyMenu"); if (b.id === "storyMenu") { b.style.display = "flex"; hub(); } else b.style.display = "block"; }
  function armory() {
    const el = ensure("armoryMenu"), m = GN.MODES[S.gun], L = VAR.LIST[m.id], pts = VAR.points();
    el.innerHTML = '<div class="gh-top"><button class="gh-ghost" onclick="UI.close()">← Back</button><h2>Armory</h2><span class="gh-pts">' + pts + ' P</span></div><div class="gh-guns">' + GN.MODES.map((q, i) => '<button class="gh-gun' + (i === S.gun ? " on" : "") + '" style="--c:' + q.color + '" onclick="UI.gun(' + i + ')"><canvas data-gun="' + q.id + '" width="64" height="64"></canvas><span>' + q.name + "</span></button>").join("") + '</div><div class="gh-vars">'
      + L.map((v, i) => { const own = VAR.owns(m.id, i), on = VAR.fitted(m.id) === i, can = pts >= VAR.COST[i]; return '<div class="gh-var' + (on ? " on" : "") + '" style="--c:' + m.color + '"><h3>' + v.n + "</h3><p>" + v.d + "</p>" + VAR.STAT.map((s, q) => "<em>" + s + "</em>" + bar(v.s[q])).join("") + '<button ' + (on || !own && !can ? "disabled" : "") + ' onclick="UI.' + (own ? "fit" : "buy") + "(" + i + ')">' + (on ? "Fitted" : own ? "Fit" : can ? "Buy for " + VAR.COST[i] + " P" : VAR.COST[i] + " P (you have " + pts + ")") + "</button></div>"; }).join("") + '</div><p class="gh-note">Ranks pay P-points: C 1, B 2, A 4, S 7, P 12, once per level for each better rank. A bought variant stays yours on every hero.</p>';
    el.querySelectorAll("canvas[data-gun]").forEach(cv => { const c = cv.getContext("2d"), q = GN.MODES.find(z => z.id === cv.getAttribute("data-gun")); GN.icon(c, q.id, 32, 34, 21, q.color); });
  }
  function gun(i) { click(); S.gun = i; armory(); refocus(".gh-gun.on"); }
  function buy(i) { if (VAR.buy(GN.MODES[S.gun].id, i)) SND.play("check", { ui: true }); armory(); refocus(".gh-gun.on"); }
  function fit(i) { click(); VAR.fit(GN.MODES[S.gun].id, i); armory(); refocus(".gh-gun.on"); }

  // ── How to play ────────────────────────────────────────────
  function help() {
    const el = ensure("helpMenu"), k = (a) => "<kbd>" + (Input.label("keyboard", a) || "none") + "</kbd>", p = (a) => "<kbd>" + (Input.label("gamepad", a) || "none") + "</kbd>", touch = ST.isTouch(), pad = Input.info().on && !touch;
    const row = (a, b) => "<tr><td>" + a + "</td><td>" + b + "</td></tr>", g = (i, t) => '<b style="color:' + GN.MODES[i].color + '">' + t + "</b>";
    const keys = touch ? [["Move", "left thumb, anywhere on the left half. Two quick taps dash"], ["Aim", "drag anywhere on the right half. Tap a ship to jump to it, the crosshair holds on"], ["FIRE", "hold to shoot. Slide while holding to change gun"], ["ALT", "tap for this gun's alt. Slide to use any other gun's alt without swapping"], ["DASH", "tap to dash, hold for boost"], ["PARRY", "just before a shot lands"], ["The crossed ships", "with Badger: Crossfire when the ring is half full"], ["POWER", "tap is Surge (reload, cool, one dash back), hold is Mend (momentum into hull)"]]
      : pad ? [["Aim, fire, alt", "right stick, " + p("fire") + ", " + p("alt")], ["Wheel", p("swapMode") + " tap for the last gun, hold for the wheel"], ["Dash, parry", p("dash") + " " + p("parry")], ["Ball, hook, device, mark, blade", p("ball") + " " + p("hook") + " " + p("device") + " " + p("mark") + " " + p("recall")], ["Mend, Surge, boost", p("mend") + " " + p("surge") + " " + p("boostToggle")], ["With Badger", p("duo") + " Crossfire, when the ring is half full"]]
      : [["Move, aim", k("moveUp") + " " + k("moveLeft") + " " + k("moveDown") + " " + k("moveRight") + ", mouse"], ["Fire, alt", "left click, right click"], ["Guns", "<kbd>1</kbd> to <kbd>6</kbd>, or " + k("swapMode") + ": tap for the last gun, hold for the wheel (time slows)"], ["Any gun's alt, any time", "ball " + k("ball") + ", hook " + k("hook") + " or middle click, device " + k("device") + ", mark " + k("mark") + ", blade " + k("recall") + ", snap shot " + k("snap")], ["Dash, parry, boost", k("dash") + " " + k("parry") + " " + k("boostToggle")], ["Mend (hold), Surge", k("mend") + " " + k("surge")], ["With Badger", k("duo") + " Crossfire, when the ring is half full"]];
    el.innerHTML = '<div class="gh-top"><button class="gh-ghost" data-gp-default="1" onclick="UI.close()">← Back</button><h2>How to play</h2></div><div class="gh-help"><h3>Controls</h3><table>' + keys.map(r => row(r[0], r[1])).join("") + "</table>"
      + "<h3>What things are made of</h3><p>The same rules everywhere, like the fuel rocks and the crystals:</p><table>" + [["<b>armor</b>", g(1, "Burst") + ", " + g(2, "missiles") + " and " + g(5, "blades") + " crack it. Bullets bounce off"], ["<b>insides</b>", "what is under it. " + g(3, "Utility") + ", " + g(0, "Precision") + " and the " + g(4, "Beacon") + " do the work now, and once enough went in the core blows"], ["<b>charged</b>", "a turret that is winding up, it looks like your ball. " + g(0, "Precision") + " blows it up, the hook rips it off and it stays charged"], ["<b>explosive</b>", "missile pods and mortars. " + g(1, "Burst") + " and " + g(2, "missiles") + " set them off, cut or torn off they are bombs"], ["<b>small ones</b>", "a Raptor killed by heat or a blade flies on into its friends. A Rouge's pod, hooked while it charges, shoots for you. A Healer's beam burns its patient if you put a spark in it, and heals you if you fly into it"], ["<b>loose</b>", "anything that came off. Hook it, swing it, let go: it flies where you aim"]].map(r => row(r[0], r[1])).join("") + "</table><p>The wrong gun still does 75%. The same gun over and over fades on a big ship until you use another. And from the second level on they learn what you lean on.</p>"
      + "<h3>With Badger</h3><table>" + [["the ring", "shoot what he shoots, finish what he started"], ["half full", "Crossfire: you both cut through the target"], ["full, on something big", "you circle it together, guns out"], ["a ball near him", "he passes it on, harder, to the closest enemy"], ["hook him", "he swings you round. Let go and you are the stone"]].map(r => row(r[0], r[1])).join("") + "</table>"
      + "<h3>Signals</h3><p>Some missions have something hidden far away from the path. If you hear a beep and see bars, it is close: more bars, closer. Fly into it and you keep it, even if you lose the mission after.</p>"
      + "<h3>The blade</h3><table>" + [["shoot it", "the shot splits to three ships"], ["burst shell on it", "it flies off and every cut explodes"], ["utility bullets or missiles on it", "it carries them and lets them go inside what it cuts"], ["parry it coming home, or dash into it", "straight back out, hotter each time"], ["the Beacon's beam on it", "a cutting beam between you and the blade"], ["hook it", "it follows your crosshair"]].map(r => row(r[0], r[1])).join("") + "</table>"
      + "<h3>The ball and the devices</h3><table>" + [["shoot a ball", "the shot bends to the next ball or the nearest ship, harder each time"], ["utility bullets round a ball, then hook it", "a wrecking ball"], ["parry a ball", "it flies off and blows up where it lands"], ["the Beacon's beam on a ball", "a tesla coil"], ["two devices", "a beam between them. Shots through it come out stronger, a missile through three is a nuke"], ["mark a ship", "missiles and balls go for it. Mark again to set everything off"]].map(r => row(r[0], r[1])).join("") + "</table>"
      + "<h3>Taking ships apart</h3><table>" + [["shoot a wing, a pod, an arm", "it breaks off, and what it did stops. No pods, no missiles"], ["hook it and boost away", "rips off the closest loose part. A shield wall comes off once it is worn down"], ["parry a ramming drone", "it flies off as your bullet"], ["shoot a missile", "it is gone"], ["the Bulwark", "its front eats everything. Go round it, or slam something into it"]].map(r => row(r[0], r[1])).join("") + "</table>"
      + "<h3>In the levels</h3><table>" + [["glowing rocks", "full of fuel, one shot sets them off. You feel it too"], ["crystals", "bend a precision shot to the nearest ship, like a ball"], ["any rock or wall", "stops shots, and the hook holds on to it: swing round it"], ["walls", "you bounce, and a blade that bounces comes out hotter"], ["jet streams", "carry you and build momentum"], ["lightning circles", "hit everyone in them"], ["parked ships", "fly up to one and it joins you. A big empty one you can take over"]].map(r => row(r[0], r[1])).join("") + "</table>"
      + "<h3>The Retribution's parts</h3><table>" + [["jaws", "take the edge off hits from the front and make the ram hurt"], ["thrusters", "one dash charge each"], ["wings", "a gun each, they pick their own targets"], ["engines", "top speed"], ["a part that was torn off", "hook it: it snaps back on and patches the hull. Flying into it works too, for less. Leave it and the hangar builds a new one, slowly"]].map(r => row(r[0], r[1])).join("") + "</table>"
      + "<h3>Staying alive</h3><p>Keep moving: speed, near misses and parries build momentum. Parries heal, perfect ones heal more. Hook a small ship and crash it into another. Standing still makes the style meter drop twice as fast.</p></div>";
  }

  // ── Level end ──────────────────────────────────────────────
  const recNote = () => { const k = LV.S.key, b = BOX.ALL()[k]; return !b ? "" : '<div class="gh-rec' + (BOX.has(k) ? ' got">RECORDER FOUND: ' + b.who + ", " + b.n + " OF 2" : '">There was a signal in this mission. You did not find where it came from') + "</div>"; };
  function endCard(r, saved, name, next) {
    const row = (k, v, g) => '<div class="gh-er"><span>' + k + "</span><b>" + v + '</b><i style="color:' + COL[g] + '">' + g + "</i></div>", big = r.p ? "P" : r.overall;
    return '<div class="gh-end' + (r.p ? " p" : "") + '"><div class="gh-en">' + esc(name) + ' COMPLETE</div><div class="gh-eh"><div id="lvOverall" style="color:' + COL[big] + '">' + big + '</div><div>' + (r.p ? "PERFECT<br>S in everything, no deaths" : "OVERALL RANK") + (r.deaths ? '<br><span class="bad">DEATHS ' + r.deaths + " (P rank lost)</span>" : r.saved ? '<br><span class="bad">BADGER TOOK ONE FOR YOU (P rank lost)</span>' : '<br><span class="ok">DEATHS 0</span>') + "</div></div>"
      + row("TIME", LV.fmt(r.time), r.grades.time) + row("KILLS", r.kills + " / " + r.total, r.grades.kills) + row("STYLE", Math.round(r.style) + " pts", r.grades.style) + recNote()
      + (saved ? '<div class="gh-es">BEST ' + saved.best.rank + (saved.isBest ? " (NEW BEST)" : "") + (saved.gain ? " &nbsp; +" + saved.gain + " P-POINTS" : "") + " &nbsp; TOTAL " + saved.pts + "</div>" : "")
      + '<div class="gh-eb">' + (next ? '<button id="lvNext" class="gh-go">Next: ' + esc(next.name) + "</button>" : "") + '<button id="lvRetry"' + (next ? "" : ' class="gh-go"') + '>Retry</button><button id="lvLeave">Leave</button></div><div class="gh-note">Enter = ' + (next ? "next" : "retry") + ", R = retry, Esc = leave</div></div>";
  }

  // ── The scene behind the menus ─────────────────────────────
  const scn = { x: 0, sh: null, n: 0 };
  function scene(c) {                                            // a slow flight past a planet, drawn with the same pieces as the game
    if (INTRO.draw(c) || CUT.draw(c)) return; if (MAP.S.on && $("storyMenu").style.display !== "none" && S.view === "map" && MAP.draw(c)) return;
    S.t++; const W = GAME_W, H = GAME_H, t = S.t, cam = ST.S.cam; cam.zt = GAME_H / 480; cam.x = 1500 + t * 0.6; cam.y = 1500 + Math.sin(t * 0.002) * 60; const qw = window.quadW, qh = window.quadH; window.quadW = 9000; window.quadH = 3000; LOOK.backdrop(c); window.quadW = qw; window.quadH = qh;
    const px = W * 0.8 - (t * 0.02) % (W * 0.4), py = H * 0.42, r = H * 0.42; c.save(); ART.titlePlanet(c, px, py, r);
    HEROES.forEach((h, i) => { const img = getImage(SHIPS[h.id].image); if (!img.complete || !img.naturalWidth) return; const w = [92, 112, 134][i], x = W * (0.62 + i * 0.1) + Math.sin(t * 0.008 + i * 2) * 14, y = H * (0.36 + i * 0.17) + Math.cos(t * 0.011 + i) * 9, a = -0.12 + Math.sin(t * 0.01 + i) * 0.03; SKIN.doll(c, "home" + i, img, h.id, x, y, w, a, t / 60, { fire: 0.75, col: ["#6fb4ff", "#ff5a6a", "#ffc65a"][i], bank: Math.cos(t * 0.01 + i) * 0.6, speed: 0.35 + 0.35 * Math.sin(t * 0.006 + i * 2) }); });
    LOOK.dust(c); c.globalAlpha = 1; const g = c.createLinearGradient(0, 0, W * 0.6, 0); g.addColorStop(0, "rgba(2,6,14,0.8)"); g.addColorStop(1, "rgba(2,6,14,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
  }
  // ── Settings ───────────────────────────────────────────────
  const TABS = [["play", "Play"], ["controls", "Controls"], ["screen", "Screen"], ["sound", "Sound"]];
  function settings(el) {                                        // called by renderSettings (game.js). All tabs are in the page, one shows
    const g = gameSettings, tch = IS_MOBILE || ST.isTouch(), pi = Input.info(), cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const seg = (cur, list, fn) => '<div class="gh-seg">' + list.map(([k, l]) => '<button class="' + (cur === k ? "on" : "") + '" onclick="' + fn + "('" + k + "')\">" + l + "</button>").join("") + "</div>";
    const row = (t, body, d) => '<div class="gh-set"><label>' + t + "</label>" + body + (d ? "<small>" + d + "</small>" : "") + "</div>";
    const rng = (id, v, a, b, fn, extra) => '<div class="gh-rng"><input type="range" min="' + a + '" max="' + b + '" value="' + v + '" oninput="' + fn + '(this.value/100)"' + (extra || "") + '><span id="' + id + '">' + v + "%</span></div>";
    const sw = (on, fn) => '<div class="gh-seg"><button class="' + (on ? "on" : "") + '" onclick="' + fn + '(true)">On</button><button class="' + (on ? "" : "on") + '" onclick="' + fn + '(false)">Off</button></div>', P = (v) => Math.round(v * 100);
    const qd = { low: "No glow, fastest.", medium: "Glow on you and on effects.", high: "Glow on everything, sharpest picture." };
    const body = {
      play: row("Aim assist", seg(g.aimAssist, ["auto", "off", "low", "high"].map(k => [k, cap(k)]), "setAimAssist"), "Shots bend a little onto what you point near, more the faster you fly. Auto is low for the mouse and high for touch and controller, where the crosshair also holds on to ships.")
        + (tch ? row("Aim speed", rng("sensLabel", P(g.touchSens), 40, 250, "setTouchSens")) + row("Auto fire on a held target", sw(g.autoFire, "setAutoFire")) : "")
        + (tch && ST.legacyVisible() ? row("Aim mode (Arena)", '<div class="gh-seg">' + [["stick", "Stick"], ["touch", "Touch"], ["crosshair", "Crosshair"], ["target", "Target"]].map(([k, l]) => '<button class="' + (aimMode === k ? "on" : "") + '" onclick="setAimMode(\'' + k + "\',true);renderSettings()\">" + l + "</button>").join("") + "</div>") : "")
        + row("Vibration", sw(g.vibration, "setVibration"), "Phone buzz and controller rumble. Android and controllers only.")
        + (state === "menu" ? '<button class="gh-wide" onclick="INTRO.play(true)">Watch the opening</button>' : ""),
      controls: '<button class="gh-wide" onclick="CTL.open()">Controls and button layout</button><button class="gh-wide" onclick="UI.open(\'help\')">How to play</button>'
        + '<div class="gh-set"><label>Controller: <span style="color:' + (pi.on ? "#4f9" : "#7a8a9a") + '">' + (pi.on ? "connected" : "not detected, press any button") + "</span></label></div>" + row("Stick deadzone", rng("dzLabel", P(g.padDeadzone), 5, 50, "setPadDeadzone")),
      screen: (SCR.can() ? row("Full screen", sw(g.full, "SCR.set"), "Hides the browser when a mission starts.") : "") + row("Quality", seg(g.quality, QUALITY_LEVELS.map(l => [l, cap(l)]), "setQuality"), qd[g.quality]) + row("Damage numbers", seg(g.dmgNumbers, [["off", "Off"], ["big", "Big hits"], ["all", "All hits"]], "setDmgNumbers"))
        + row("Screen shake", rng("shakeLabel", P(g.shake), 0, 100, "setShake")) + row("Reduce flashes", sw(g.reduceFlash, "setReduceFlash"), "No bright bursts, no hit flash at the screen edge, a steady low hull warning."),
      sound: row("Volume", rng("volLabel", P(g.volume), 0, 100, "setVolume", " onchange=\"playSound('hit_balistic',{volume:0.5,ui:true})\"")) + row("Music", rng("musLabel", P(typeof g.music === "number" ? g.music : 0.7), 0, 100, "setMusicVolume")) + row("Music style", seg(g.musicStyle, [["metal", "Metal"], ["arcade", "Arcade"]], "setMusicStyle"), "Metal: the recorded tracks where a level has one, and Galiant's theme while your style is S or better. Arcade: the synth music everywhere.") + row("Sound", '<div class="gh-seg"><button class="' + (g.mute ? "" : "on") + '" onclick="setMute(false)">On</button><button class="' + (g.mute ? "on" : "") + '" onclick="setMute(true)">Muted</button></div>'),
    };
    const FQ = "button,input", at = [...el.querySelectorAll(FQ)].indexOf(document.activeElement);
    el.innerHTML = '<div class="gh-tabs">' + TABS.map(([k, l]) => '<button class="' + (S.tab === k ? "on" : "") + '" onclick="UI.tab(\'' + k + "\')\">" + l + "</button>").join("") + "</div>" + TABS.map(([k]) => '<section style="display:' + (S.tab === k ? "block" : "none") + '">' + body[k] + "</section>").join("");
    if (at >= 0) { const f = el.querySelectorAll(FQ)[at]; if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }      // a redraw keeps your place
  }
  function tab(k) { click(); S.tab = k; renderSettings(); refocus(".gh-tabs .on"); }

  // ── Pause ──────────────────────────────────────────────────
  function restart() { const h = ST.S.hero, k = LV.on() ? LV.S.key || "level" : undefined; resumeGame(); startStory(h, k); }
  function pauseInfo() {                                         // the line under "Paused", and which buttons make sense
    const story = window.gameMode === "story", i = $("pauseInfo"), r = $("pauseRestart"), h = $("pauseHelp"); if (r) r.style.display = story ? "" : "none"; if (h) h.style.display = story ? "" : "none"; if (!i) return;
    i.textContent = !story ? "" : LV.on() ? LV.cur().name + "   " + LV.fmt(LV.S.clock) + "   " + LV.S.kills + "/" + LV.S.total + "   deaths " + LV.S.deaths : LAB.on() ? "Test lab " + LAB.NOW.ver : "Playground";
  }

  return { early, tape, watch, view, begin, resume, erase, fly, S, heroFor, HEROES, settings, tab, restart, pauseInfo, enter, hub, pickHero, pickLevel, launch, open, close, armory, gun, buy, fit, help, endCard, scene, levels };
})();
