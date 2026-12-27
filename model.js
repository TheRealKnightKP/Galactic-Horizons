// model.js - the hero ships, modelled in 3D (V1.17.0, all three since V1.18.0). Module MDL.
//
// No 3D runs in the game. The models were photographed from above beforehand (tools/model) at every lean, with the wings wide, half and tight, and with the
// light from six sides. A frame of the game picks the picture it needs and blends the two closest lights, so a ship costs two small drawings.
// Layers of their own:
//   the gun      under the hull, out of the muzzle. Changing weapons pulls one in and pushes the next one out, and a shot kicks it back
//   the turret   on the back of the Vengeance, turned to whatever it is shooting at
//   the parts    of the Retribution (rig.js). Whole, it is one picture. With something torn off, it is put together from the frame up
// Only the heroes (and the Badger, who flies a Comet) are done like this. Everything else is a drawing (skin.js).
const MDL = (function () {
  "use strict";
  const TAU = Math.PI * 2, U = 4, BOX = [4.6, 3.9], LIGHT = 6, LEAN = 0.92;      // the drawing is U units long; a picture shows BOX units; LEAN: how far it rolls, in radians
  // gun: where the muzzle is along the ship, and how big the weapon is next to the Comet's
  const DEF = {
    Comet: { f: "Comet3D.webp", w: 160, h: 136, lean: 9, fold: 3, big: "Comet3D_big.webp", gun: [-1.696, 1.22] },
    Vengeance: { f: "Vengeance3D.webp", w: 184, h: 156, lean: 9, fold: 3, big: "Vengeance3D_big.webp", gun: [-1.76, 1] },
    Retribution: { f: "Retribution3D.webp", w: 240, h: 203, lean: 7, fold: 3, big: "Retribution3D_big.webp", gun: [-1.93, 1.3] },
    Badger: { f: "Badger3D.webp", w: 152, h: 130, lean: 7, fold: 2 },
  };
  const STREAK = { f: "Badger3D.webp", w: 152, h: 130, lean: 7, fold: 2, gun: [-1.696, 1.22], key: "streaks" };      // the Comet in his colours (dare.js)
  const BIG = { w: 420, h: 356, lean: 5 }, GUN = { f: "Comet3D_guns.webp", w: 112, h: 42, x: -0.704, y: -0.3, bw: 1.6, bh: 0.6 };
  const TUR = { f: "Vengeance3D_gun.webp", w: 64, h: 32, x: 0.839, up: 0.47, bw: 0.8, bh: 0.4 };
  // the Retribution's sheet of parts: x, y, w, h on the ship's picture, and where the rows start. The lower one of a pair is the upper one mirrored
  const PART = { f: "Retribution3D_parts.webp", w: 240, h: 203, lean: 7, fold: 2, light: 4, box: { frame: [25, 56, 202, 91, 0], wing: [79, 14, 143, 80, 728], eng: [150, 55, 69, 52, 1368], thr: [76, 44, 48, 55, 1784], jaw: [20, 62, 90, 46, 2224], core: [12, 65, 176, 73, 2592] } };
  const KICK = [0.35, 1, 1.9, 0.12, 0.1, 0.7], S = { on: true, drawn: 0, layered: 0 }, lines = {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mod = (v, n) => ((v % n) + n) % n;
  function sheet(f) { const im = getImage(f); return im.complete && im.naturalWidth ? im : null; }
  // one copy near the size it has on the screen: shrinking a big picture every frame costs more and looks grainy
  const STEP = [0.25, 0.375, 0.5, 0.75, 1], small = {};
  function sized(f, need, key) { const z = STEP.find((v) => v >= need * 1.05) || 1, m = small[key || f]; if (m && m.z === z) return m; const full = sheet(f); const c = document.createElement("canvas"); c.width = Math.round(full.width * z); c.height = Math.round(full.height * z); const q = c.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(full, 0, 0, c.width, c.height); return (small[key || f] = { cv: c, z }); }
  // screen pixels per world unit, camera included
  const needOf = (d, w) => BOX[0] * w / U * (typeof renderScale === "number" ? renderScale : 1) * GAME_H / ST.T.viewH / d.w;
  // unpacking and shrinking a sheet takes some 40 ms, so the menu does it, one at a time, before anybody is flying. The sheets of the heroes you did not pick go away
  let run = 0;
  async function load(hero) {
    const me = ++run, z = ST.T.size, h = DEF[hero] && z[hero] ? hero : "Comet", d = DEF[h], list = [[d.f, needOf(d, z[h])], [GUN.f, needOf(d, z[h]) * d.gun[1]], [DEF.Badger.f, needOf(DEF.Badger, 44)]];
    if (h === "Comet" && DARE.streaks()) list.push([STREAK.f, needOf(STREAK, z[h]), STREAK.key]); else delete small[STREAK.key]; if (h === "Vengeance") list.push([TUR.f, 1]); if (h === "Retribution") list.push([PART.f, needOf(PART, z[h])]); for (const n in DEF) if (DEF[n].big) getImage(DEF[n].big);
    for (const [f, need, key] of list) { try { await getImage(f).decode(); await new Promise((r) => setTimeout(r, 60)); if (me !== run) return; sized(f, need, key); } catch (e) { /* it is made when it is needed */ } }
    for (const n in DEF) if (n !== h && n !== "Badger") delete small[DEF[n].f]; if (h !== "Retribution") delete small[PART.f];
  }
  const has = (n) => S.on && !!DEF[n] && !!sheet(DEF[n].f) && (n !== "Retribution" || !broken() || !!sheet(PART.f));
  const broken = () => RIG.on() && RIG.IDS.some((id) => !RIG.has(id));
  // the ship's outline, for the light of an S rank and the white flash of a hit
  function outline(n, w) { const k = n + "|" + w; if (lines[k]) return lines[k]; const D = DEF[n], sh = sheet(D.f), c = document.createElement("canvas"); c.width = D.w; c.height = D.h; c.getContext("2d").drawImage(sh, (D.lean >> 1) * D.w, 0, D.w, D.h, 0, 0, D.w, D.h); return (lines[k] = { cv: c, dw: w * BOX[0] / U, dh: w * BOX[1] / U }); }

  function gun(c, o, k, phi, need, D) {
    if (!sheet(GUN.f)) return; const mode = o._gunM === undefined ? GN.S.mode : o._gunM, shots = o._gunM === undefined ? GN.S.shots : o._gunN || 0,  [mx, gs] = D.gun, m = sized(GUN.f, need * gs), sh = m.cv, z = m.z, g = o._gun || (o._gun = { m: mode, t: 1, kick: 0, n: shots, roll: 0, f: frameCount }), d = clamp(frameCount - g.f, 0, 6); g.f = frameCount;
    if (shots !== g.n) { if (shots > g.n) { g.kick = Math.min(2, g.kick + KICK[mode]); g.hot = 14; } g.n = shots; } if (g.hot > 0) { g.hot -= d; g.roll += d * 0.4; } g.kick *= Math.pow(0.84, d);
    if (g.m !== mode) { g.t -= d * 0.17; if (g.t <= 0) { g.t = 0; g.m = mode; } } else if (g.t < 1) g.t = Math.min(1, g.t + d * 0.13);      // in, and the next one out
    const row = g.m < 3 ? g.m : g.m === 3 ? 3 + (g.roll | 0) % 3 : g.m + 2, col = mod(Math.round(phi / TAU * 4), 4), e = g.t * g.t * (3 - 2 * g.t), q = k * gs;
    c.drawImage(sh, col * GUN.w * z, row * GUN.h * z, GUN.w * z, GUN.h * z, mx * k + (GUN.x + (1 - e) * 0.62 + g.kick * 0.2) * q, GUN.y * q, GUN.bw * q, GUN.bh * q);
  }
  function turret(c, o, k, phi) {                                // game.js notes where it fired last (t.aim, t.aimF)
    const sh = sheet(TUR.f), t = o.turrets && o.turrets[0], g = o._tur || (o._tur = { a: 0, f: frameCount }), d = clamp(frameCount - g.f, 0, 6); g.f = frameCount; if (!sh) return;
    const age = t && t.aimF !== undefined ? frameCount - t.aimF : 1e9, want = age < 110 ? t.aim - (o.rotation || 0) : 0, df = Math.atan2(Math.sin(want - g.a), Math.cos(want - g.a)); g.a += df * Math.min(1, 0.16 * d);
    const kick = age < 9 ? (1 - age / 9) * 0.12 : 0, y = -TUR.up * Math.sin((o._bank || 0) * LEAN), col = mod(Math.round((phi - g.a) / TAU * 4), 4); c.save(); c.translate(TUR.x * k, y * k); c.rotate(g.a); c.drawImage(sh, col * TUR.w, 0, TUR.w, TUR.h, (kick - TUR.bw / 2) * k, -TUR.bh / 2 * k, TUR.bw * k, TUR.bh * k); c.restore();
  }
  // the Retribution with holes in it: the frame, then every part it still has, then the core
  function layers(c, o, k, phi) {
    const P = PART, m = sized(P.f, needOf(P, o.w)), sh = m.cv, z = m.z, ga = c.globalAlpha, u = BOX[0] * k / P.w, l0 = Math.round((clamp(o._bank || 0, -1, 1) + 1) / 2 * (P.lean - 1)), f = o._fold > 0.5 ? 1 : 0;
    const put = (n, flip) => { const [x, y, w, h, row] = P.box[n], l = flip ? P.lean - 1 - l0 : l0, a = mod((flip ? -phi : phi) / TAU * P.light, P.light), a0 = Math.floor(a) % P.light, t = a - Math.floor(a), pic = (i) => c.drawImage(sh, l * w * z, (row + (f * P.light + i) * h) * z, w * z, h * z, (x - P.w / 2) * u, (y - P.h / 2) * u, w * u, h * u); if (flip) c.scale(1, -1); pic(a0); if (t > 0.04) { c.globalAlpha = ga * t; pic((a0 + 1) % P.light); c.globalAlpha = ga; } if (flip) c.scale(1, -1); };
    put("frame"); for (const id of RIG.IDS) if (RIG.has(id)) put(id.replace("B", ""), id.endsWith("B")); put("core"); S.layered++;
  }
  // one part alone, for when it floats (rig.js). w, h: its size on the 640 wide drawing
  function piece(id) {
    const sh = S.on && sheet(PART.f); if (!sh) return null; const flip = id.endsWith("B"), [, , w, h, row] = PART.box[id.replace("B", "")], q = BOX[0] / PART.w * 640 / U, cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c = cv.getContext("2d"); if (flip) { c.translate(0, h); c.scale(1, -1); }
    c.drawImage(sh, (PART.lean >> 1) * w, row + 3 * h, w, h, 0, 0, w, h); return { cv, w: w * q, h: h * q };
  }
  // ── Everybody else (V1.42, tools/model/foes.py) ────────────
  // photographed the same way, a few leans and 6 sides for the light, but cut exactly like the drawing they come from (4 by 3). So everything the game does with
  // the drawing still fits on top: moving wings, parts that are gone, cracks, glowing lines. skin.js asks for them when it paints a ship.
  // by the name of the drawing: the picture, how wide one cell is, how wide the ship is in the world, how many leans
  const DN = ["Dreadnaught3D.webp", 1600, 1260, 1, "Dreadnaught3D_fx.webp"];      // with a fifth: a light of its own. Above: what lights up. Below: what glows around it
  const FOE3 = {
    "Harvester_Drone.png": ["Sprite3D.webp", 176, 60, 7], "Galactic_Horizons_Raptor_Enemy.png": ["Raptor3D.webp", 176, 60, 7], "Galactic_Horizons_Rougue_Enemy.png": ["Rouge3D.webp", 264, 96, 7], "Corsair.png": ["Corsair3D.webp", 360, 172, 5],
    "EnemyMedic.png": ["Healer3D.webp", 440, 240, 3], "EnemyBulwark.png": ["Bulwark3D.webp", 440, 240, 3], "EnemyPrometheus.png": ["Prometheus3D.webp", 900, 460, 1],
    "Starlight.png": ["Starlight3D.webp", 176, 56, 7], "Galactic_Horizons_Falcon.png": ["Falcon3D.webp", 176, 56, 7], "Galactic_Horizons_AllyRaptor.png": ["AllyRaptor3D.webp", 176, 56, 7], "Medic.png": ["Medic3D.webp", 300, 118, 5], "Bulwark.png": ["AllyBulwark3D.webp", 400, 200, 3], "Tempest.png": ["Tempest3D.webp", 400, 190, 3],
    "Galactic_Horizons_Rougue.png": ["AllyRouge3D.webp", 264, 84, 5], "Galactic_Horizons_Wasp.png": ["Wasp3D.webp", 300, 80, 5], "Galactic_Horizons_Marauder.png": ["Marauder3D.webp", 360, 108, 5], "Galactic_Horizons_Supernova.png": ["Supernova3D.webp", 360, 112, 5], "Hauler.png": ["Hauler3D.webp", 440, 210, 1],
    "Husk.png": ["Husk3D.webp", 176, 62, 7], "Leech.png": ["Leech3D.webp", 132, 40, 3], "Weeper.png": ["Weeper3D.webp", 264, 104, 5], "Grasper.png": ["Grasper3D.webp", 360, 188, 5], "Choir.png": ["Choir3D.webp", 400, 262, 3], "Carrier.png": ["Carrier3D.webp", 900, 500, 1], "Nest.png": ["Nest3D.webp", 420, 190, 1], "NestOpen.png": ["NestOpen3D.webp", 420, 190, 1], "EldritchComet1.png": ["Shadow3D.webp", 176, 60, 7],      // the Eldritch (eld.js)
    "Dreadnaught1.png": DN, "Dreadnaught2.png": DN, "Dreadnaught3.png": DN,
  };
  const fileOf = new Map(), D3 = (img) => { if (!img || !img.src || !S.on) return null; let q = fileOf.get(img); if (q === undefined) { q = FOE3[img.src.split("/").pop()] || null; fileOf.set(img, q); } return q; };
  const foeNeed = (q) => Math.min((IS_MOBILE ? 760 : 1120) / q[1], q[2] * (typeof renderScale === "number" ? renderScale : 1) * GAME_H / ST.T.viewH / q[1]);      // never more than skin.js paints of it: the Dreadnaught's sheet is 46 MB unpacked
  let blend = null; function foe(c, img, bank, th, dw, dh) {                       // the ship as it is lit right now, in place of the flat drawing. false: there is no such picture, or not yet
    const q = D3(img); if (!q || !sheet(q[0])) return false; const m = sized(q[0], foeNeed(q)), w = q[1] * m.z, h = w * 0.75, sun = SKIN.T.sun, cs = Math.cos(-th), sn = Math.sin(-th), a = mod(Math.atan2(sun[0] * sn + sun[1] * cs, sun[0] * cs - sun[1] * sn) / TAU * LIGHT, LIGHT), a0 = Math.floor(a) % LIGHT, t = a - Math.floor(a), l = Math.round((clamp(bank || 0, -1, 1) + 1) / 2 * (q[3] - 1)), ga = c.globalAlpha;
    const fx = q[4] && sheet(q[4]), beat = !fx ? 0 : gameSettings.reduceFlash ? 0.45 : Math.pow(0.5 + 0.5 * Math.sin((SKIN.S.clk || frameCount) * 0.055), 2), own = (row, v) => { c.globalAlpha = ga * v; c.drawImage(fx, 0, row * 600, 800, 600, -dw / 2, -dh / 2, dw, dh); c.globalAlpha = ga; };
    if (fx) {                                                   // a big one: both lights in one picture, made again when the light has moved on by a step
      const st = Math.round(a * 8) % 48, N = c.canvas.width, k = q[0] + "|" + st + "|" + N; if (!blend || blend.k !== k) { const cv = blend ? blend.cv : document.createElement("canvas"); if (cv.width !== N) { cv.width = N; cv.height = Math.round(N * 0.75); } const b = cv.getContext("2d"), i = st >> 3, u = (st % 8) / 8; b.clearRect(0, 0, N, cv.height); b.globalAlpha = 0.75; b.drawImage(fx, 0, 600, 800, 600, 0, 0, N, cv.height); b.globalAlpha = 1; b.drawImage(m.cv, 0, i * h, w, h, 0, 0, N, cv.height); if (u > 0) { b.globalAlpha = u; b.drawImage(m.cv, 0, ((i + 1) % LIGHT) * h, w, h, 0, 0, N, cv.height); } blend = { k, cv }; }
      c.drawImage(blend.cv, -dw / 2, -dh / 2, dw, dh); c.globalCompositeOperation = "lighter"; own(0, 0.12 + 0.88 * beat); c.globalCompositeOperation = "source-over"; return true;
    }
    c.drawImage(m.cv, l * w, a0 * h, w, h, -dw / 2, -dh / 2, dw, dh); if (t > 0.04) { c.globalAlpha = ga * t; c.drawImage(m.cv, l * w, ((a0 + 1) % LIGHT) * h, w, h, -dw / 2, -dh / 2, dw, dh); c.globalAlpha = ga; } return true;
  }
  // the ones a mission needs, the ones a script brings in too, unpacked before it starts, one at a time. The others go
  function filesOf(lv) {
    const L = GH_LEVELS[lv], s = new Set(), t = L ? JSON.stringify([L.encounters, L.allies, L.wrecks, L.uses]) : "", all = Object.assign({}, FOE.EXTRA, ENEMIES); for (const n in all) if (L ? t.includes('"' + n + '"') : ENEMIES[n]) s.add(all[n].image); if (s.has("Nest.png")) { s.add("NestOpen.png"); s.add("Leech.png"); } for (const n in WING.DEF) if (!L || t.includes('"' + n + '"')) s.add(WING.DEF[n].img); if (L && L.skin) s.add(SHIPS[L.skin].image); if (L && (L.haven || L.friends)) s.add("Hauler.png"); if (L) for (const f of SKIN.needs(lv).keys()) s.add(f); if (/"job":"(rings|learn)"/.test(t)) s.add(ENEMIES.Raptor.image); return Object.keys(FOE3).filter((f) => s.has(f));
  }
  let runF = 0; async function loadFoes(lv) {
    const me = ++runF, l = filesOf(lv), use = new Set(l.map((f) => FOE3[f][0])); for (const f in FOE3) if (!use.has(FOE3[f][0])) delete small[FOE3[f][0]];
    const L = GH_LEVELS[lv]; await SH.unpack(!L || JSON.stringify([L.encounters, L.allies, L.wrecks]).includes('"Dominion"')); if (me !== runF) return;
    for (const f of l) { const q = FOE3[f]; try { await getImage(q[0]).decode(); await new Promise((r) => setTimeout(r, 50)); if (me !== runF) return; sized(q[0], foeNeed(q)); if (q[4]) await getImage(q[4]).decode(); } catch (e) { /* the drawing is used instead */ } }
  }
  // called by look.js, already turned: the nose points left
  function draw(c, o, th, isP, name) {
    const D = isP && name === "Comet" && !o._skin && DARE.streaks() ? STREAK : DEF[name], k = o.w / U, need = needOf(D, o.w), ga = c.globalAlpha, sun = SKIN.T.sun, cs = Math.cos(-th), sn = Math.sin(-th), phi = Math.atan2(sun[0] * sn + sun[1] * cs, sun[0] * cs - sun[1] * sn);
    const fast = isP ? (ST.S.boostOn || ST.S.dashT > 0 ? 1 : 0) : Math.hypot(o.vx || 0, o.vy || 0) > (o.maxSpeed || o.speed || 3) * 0.95 ? 1 : 0; o._fold = (o._fold || 0) + (fast - (o._fold || 0)) * (isP ? 0.2 : 0.07); if (isP || o._gunM !== undefined) gun(c, o, k, phi, need, D); S.drawn++;
    if (isP && name === "Retribution" && broken()) { layers(c, o, k, phi); return; }
    const m = sized(D.f, need, D.key), sh = m.cv, z = m.z, f = Math.round(o._fold * (D.fold - 1)), l = Math.round((clamp(o._bank || 0, -1, 1) + 1) / 2 * (D.lean - 1)), a = mod(phi / TAU * LIGHT, LIGHT), a0 = Math.floor(a) % LIGHT, t = a - Math.floor(a), W = BOX[0] * k, H = BOX[1] * k;
    const pic = (i) => c.drawImage(sh, l * D.w * z, (f * LIGHT + i) * D.h * z, D.w * z, D.h * z, -W / 2, -H / 2, W, H); pic(a0); if (t > 0.04) { c.globalAlpha = ga * t; pic((a0 + 1) % LIGHT); c.globalAlpha = ga; } if (name === "Vengeance") turret(c, o, k, phi);
  }
  // the big one for the menus and the film. It flies to the right, the light comes from above on the left
  function big(name, c, w, bank, fold) {
    const sh = S.on && DEF[name] && DEF[name].big && sheet(DEF[name].big); if (!sh) return false; c.imageSmoothingQuality = "high"; const k = w / U, W = BOX[0] * k, H = BOX[1] * k, l = (clamp(bank || 0, -1, 1) + 1) / 2 * (BIG.lean - 1), i = Math.floor(l), t = l - i, ga = c.globalAlpha, r = clamp(((fold || 0) - 0.72) / 0.16, 0, 1), pic = (n, row, v) => { if (v < 0.03) return; c.globalAlpha = ga * v; c.drawImage(sh, n * BIG.w, row * BIG.h, BIG.w, BIG.h, -W / 2, -H / 2, W, H); };
    const pair = (row, v) => { pic(i, row, v); if (i < BIG.lean - 1) pic(i + 1, row, v * t); }; if (r < 1) pair(0, 1); pair(1, r); c.globalAlpha = ga; c.imageSmoothingQuality = "low"; return true;      // the wings fold only when it is really fast
  }
  return { FOE3, sized, foe, D3, filesOf, loadFoes, DEF, BIG, GUN, TUR, PART, S, small, load, has, broken, outline, draw, big, sheet, piece };
})();
