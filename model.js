// model.js - ships that were modelled in 3D (V1.17.0). Module MDL.
//
// No 3D runs in the game. The model was photographed from above beforehand (tools/model) at every lean, with the wings wide, half and tight, and with the light
// from six sides. A frame of the game picks the picture it needs and blends the two closest lights, so a ship costs two small drawings.
// The gun is a layer of its own under the hull: changing weapons pulls one in and pushes the next one out, and a shot kicks it back.
const MDL = (function () {
  "use strict";
  const TAU = Math.PI * 2, U = 4, BOX = [4.6, 3.9];              // the drawing is U units long; a picture shows BOX units
  const DEF = { Comet: { f: "Comet3D.webp", w: 160, h: 136, lean: 9, fold: 3 }, Badger: { f: "Badger3D.webp", w: 128, h: 109, lean: 7, fold: 2 } }, LIGHT = 6;
  const BIG = { f: "Comet3D_big.webp", w: 420, h: 356, lean: 9 }, GUN = { f: "Comet3D_guns.webp", w: 80, h: 30, x: -2.4, y: -0.3, bw: 1.6, bh: 0.6 };
  const KICK = [0.35, 1, 1.9, 0.12, 0.1, 0.7], S = { on: true, drawn: 0 }, lines = {};
  function sheet(f) { const im = getImage(f); return im.complete && im.naturalWidth ? im : null; }
  // one copy near the size it has on the screen: shrinking a big picture every frame costs more and looks grainy
  const STEP = [0.25, 0.375, 0.5, 0.75, 1], small = {};
  function sized(f, need) { const z = STEP.find((v) => v >= need * 1.35) || 1, m = small[f]; if (m && m.z === z) return m; const full = sheet(f); const c = document.createElement("canvas"); c.width = Math.round(full.width * z); c.height = Math.round(full.height * z); const q = c.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(full, 0, 0, c.width, c.height); return (small[f] = { cv: c, z }); }
  // unpacking and shrinking a sheet takes some 40 ms, so the menu does it, one at a time, before anybody is flying
  const needOf = (d, w) => BOX[0] * w / U * (typeof renderScale === "number" ? renderScale : 1) / d.w;
  async function load() { getImage(BIG.f); for (const [f, d, w] of [[DEF.Comet.f, DEF.Comet, 32], [GUN.f, DEF.Comet, 32], [DEF.Badger.f, DEF.Badger, 34]]) { try { await getImage(f).decode(); await new Promise((r) => setTimeout(r, 60)); sized(f, needOf(d, w)); } catch (e) { /* it is made when it is needed */ } } }
  const has = (n) => S.on && !!DEF[n] && !!sheet(DEF[n].f), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // the ship's outline, for the light of an S rank and the white flash of a hit
  function outline(n, w) { const k = n + "|" + w; if (lines[k]) return lines[k]; const D = DEF[n], sh = sheet(D.f), c = document.createElement("canvas"); c.width = D.w; c.height = D.h; c.getContext("2d").drawImage(sh, (D.lean >> 1) * D.w, 0, D.w, D.h, 0, 0, D.w, D.h); return (lines[k] = { cv: c, dw: w * BOX[0] / U, dh: w * BOX[1] / U }); }

  function gun(c, o, k, phi, need) {
    if (!sheet(GUN.f)) return; const m = sized(GUN.f, need), sh = m.cv, z = m.z; const g = o._gun || (o._gun = { m: GN.S.mode, t: 1, kick: 0, n: GN.S.shots, roll: 0, f: frameCount }), d = clamp(frameCount - g.f, 0, 6); g.f = frameCount;
    if (GN.S.shots !== g.n) { if (GN.S.shots > g.n) { g.kick = Math.min(2, g.kick + KICK[GN.S.mode]); g.hot = 14; } g.n = GN.S.shots; } if (g.hot > 0) { g.hot -= d; g.roll += d * 0.4; } g.kick *= Math.pow(0.84, d);
    if (g.m !== GN.S.mode) { g.t -= d * 0.17; if (g.t <= 0) { g.t = 0; g.m = GN.S.mode; } } else if (g.t < 1) g.t = Math.min(1, g.t + d * 0.13);      // in, and the next one out
    const row = g.m < 3 ? g.m : g.m === 3 ? 3 + (g.roll | 0) % 3 : g.m + 2, col = ((Math.round(phi / TAU * 4) % 4) + 4) % 4, e = g.t * g.t * (3 - 2 * g.t);
    c.drawImage(sh, col * GUN.w * z, row * GUN.h * z, GUN.w * z, GUN.h * z, (GUN.x + (1 - e) * 0.62 + g.kick * 0.2) * k, GUN.y * k, GUN.bw * k, GUN.bh * k);
  }
  // called by look.js, already turned: the nose points left
  function draw(c, o, th, isP, name) {
    const D = DEF[name], k = o.w / U, need = needOf(D, o.w), m = sized(D.f, need), sh = m.cv, z = m.z, ga = c.globalAlpha, sun = SKIN.T.sun, cs = Math.cos(-th), sn = Math.sin(-th), phi = Math.atan2(sun[0] * sn + sun[1] * cs, sun[0] * cs - sun[1] * sn);
    const fast = isP ? (ST.S.boostOn || ST.S.dashT > 0 ? 1 : 0) : Math.hypot(o.vx || 0, o.vy || 0) > (o.maxSpeed || o.speed || 3) * 0.95 ? 1 : 0; o._fold = (o._fold || 0) + (fast - (o._fold || 0)) * (isP ? 0.2 : 0.07);
    const f = Math.round(o._fold * (D.fold - 1)), l = Math.round((clamp(o._bank || 0, -1, 1) + 1) / 2 * (D.lean - 1)), a = ((phi / TAU * LIGHT) % LIGHT + LIGHT) % LIGHT, a0 = Math.floor(a) % LIGHT, t = a - Math.floor(a), W = BOX[0] * k, H = BOX[1] * k;
    if (isP) gun(c, o, k, phi, need); const pic = (i) => c.drawImage(sh, l * D.w * z, (f * LIGHT + i) * D.h * z, D.w * z, D.h * z, -W / 2, -H / 2, W, H); pic(a0); if (t > 0.04) { c.globalAlpha = ga * t; pic((a0 + 1) % LIGHT); c.globalAlpha = ga; } S.drawn++;
  }
  // the big one for the menus and the film. It flies to the right, the light comes from above on the left
  function big(c, w, bank, fold) {
    const sh = S.on && sheet(BIG.f); if (!sh) return false; c.imageSmoothingQuality = "high"; const k = w / U, W = BOX[0] * k, H = BOX[1] * k, l = (clamp(bank || 0, -1, 1) + 1) / 2 * (BIG.lean - 1), i = Math.floor(l), t = l - i, ga = c.globalAlpha, r = clamp(((fold || 0) - 0.72) / 0.16, 0, 1), pic = (n, row, v) => { if (v < 0.03) return; c.globalAlpha = ga * v; c.drawImage(sh, n * BIG.w, row * BIG.h, BIG.w, BIG.h, -W / 2, -H / 2, W, H); };
    const pair = (row, v) => { pic(i, row, v); if (i < BIG.lean - 1) pic(i + 1, row, v * t); }; if (r < 1) pair(0, 1); pair(1, r); c.globalAlpha = ga; c.imageSmoothingQuality = "low"; return true;      // the wings fold only when it is really fast
  }
  return { DEF, BIG, GUN, S, small, load, has, outline, draw, big, sheet };
})();
