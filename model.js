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
  return { DEF, BIG, GUN, TUR, PART, S, small, load, has, broken, outline, draw, big, sheet, piece };
})();
