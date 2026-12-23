// gear.js - the mechanical things (V1.19.0). Module GEAR.
//
// The ships of the Harvesters stay drawings, but what matters on them is 3D: guns, launchers, eyes. Those turn to you, kick when they fire, and are gone when
// the part they sit on is gone. Missiles, mines, beacons, the hook, pickups, the gun tower and the gate are from the same workshop.
// Like the heroes (model.js) nothing 3D runs here: one sheet of pictures (tools/model/gear.html), everything pointing right, lit from eight sides.
const GEAR = (function () {
  "use strict";
  const TAU = Math.PI * 2, F = "Gear3D.webp";
  // x, y, w, h on the sheet, units shown across, middle of the picture in units, frames, lights
  const AT = { eye: [0, 0, 256, 256, 1.16, 0, 1, 4], boneRack: [0, 256, 176, 126, 1.42, 0, 1, 8], heavy: [0, 382, 160, 104, 1.8, 0.3, 1, 8], mortar: [0, 486, 96, 96, 1.24, 0, 1, 8], flak: [0, 582, 112, 80, 1.5, 0.15, 1, 8], cache: [896, 582, 80, 80, 1.12, 0, 1, 1], nuke: [0, 662, 128, 72, 1.34, -0.05, 1, 8], beacon: [1024, 662, 64, 64, 1.1, 0, 6, 1], light: [0, 734, 96, 48, 2, 0, 1, 8], missile: [0, 782, 96, 48, 1.5, 0.03, 1, 8], foemissile: [0, 830, 96, 48, 1.5, 0.03, 1, 8], claw: [0, 878, 72, 48, 1.3, 0.12, 2, 8], mine: [0, 926, 48, 48, 1.24, 0, 8, 1], rack: [384, 926, 64, 46, 1.42, 0, 1, 8], gate: [0, 0, 896, 896, 2.4, 0, 1, 1, "Gate3D.webp"] };
  // where they go. u, v on the drawing (nose at 0), size next to the ship's width, the part they need (kit.js). fix: does not aim
  const ON = {
    Rouge: [{ g: "light", u: 0.418, v: 0.5, s: 0.115 }, { g: "light", u: 0.40, v: 0.185, s: 0.115, part: "wing" }, { g: "light", u: 0.40, v: 0.815, s: 0.115, part: "wingB" }, { g: "rack", u: 0.72, v: 0.205, s: 0.10, part: "pod", fix: 0.16 }, { g: "rack", u: 0.72, v: 0.795, s: 0.10, part: "podB", fix: -0.16 }],
    Corsair: [{ g: "heavy", u: 0.35, v: 0.5, s: 0.15 }, { g: "flak", u: 0.52, v: 0.24, s: 0.17, part: "podT" }],
    Bulwark: [{ g: "mortar", u: 0.755, v: 0.185, s: 0.155, part: "pod" }, { g: "mortar", u: 0.755, v: 0.815, s: 0.155, part: "podB" }],
    Healer: [{ g: "light", u: 0.72, v: 0.255, s: 0.125, part: "pod" }, { g: "light", u: 0.72, v: 0.745, s: 0.125, part: "podB" }],
    Prometheus: [{ g: "light", u: 0.143, v: 0.352, s: 0.085, part: "gun" }, { g: "light", u: 0.143, v: 0.648, s: 0.085, part: "gunB" }, { g: "eye", u: 0.4555, v: 0.5, s: 0.10, part: "eye" }],
    Dreadnaught: [{ g: "eye", u: 0.303, v: 0.437, s: 0.058, part: "eye" }, { g: "eye", u: 0.303, v: 0.563, s: 0.058, part: "eyeB" }, { g: "boneRack", u: 0.565, v: 0.225, s: 0.062, part: "rib", fix: 0.9 }, { g: "boneRack", u: 0.565, v: 0.775, s: 0.062, part: "ribB", fix: -0.9 }],
  };
  const TURN = { light: 0.14, flak: 0.09, heavy: 0.07, mortar: 0.05, eye: 0.16 }, KICK = { light: 0.10, heavy: 0.14, flak: 0.08, mortar: 0.05, rack: 0.05, boneRack: 0.05 };
  const S = { on: true, drawn: 0 }, small = {}, STEP = [0.25, 0.375, 0.5, 0.75, 1], mod = (v, n) => ((v % n) + n) % n;
  const ready = () => { const im = getImage(F); return S.on && im.complete && im.naturalWidth ? im : null; };
  // every thing gets its own strip, near the size it has on the screen
  function strip(n, need) {
    const q = AT[n], z = STEP.find((v) => v >= need * 1.05) || 1, k = n + z; if (small[k]) return small[k]; const im = q[8] ? getImage(q[8]) : ready(); if (!im || !im.complete || !im.naturalWidth) return null; const [x, y, w, h, , , f, l] = q, c = document.createElement("canvas"), W = Math.round(w * z), H = Math.round(h * z); c.width = W * f * l; c.height = H;
    const d = c.getContext("2d"); d.imageSmoothingQuality = "high"; for (let i = 0; i < f * l; i++) d.drawImage(im, x + i * w, y, w, h, i * W, 0, W, H); return (small[k] = { cv: c, W, H });
  }
  const px = () => (typeof renderScale === "number" ? renderScale : 1) * GAME_H / ST.T.viewH;
  // size: world units for one unit of the model. a: where it points in this drawing. world: where it points in the world, for the light. zoom: the scale the drawing already has
  function put(c, n, x, y, a, size, world, frame, zoom) {
    const q = AT[n], t = strip(n, q[4] * size * px() * (zoom || 1) / q[2]); if (!t) return false; const [, , w, h, span, mx, f, l] = q, sun = SKIN.T.sun, i = mod(frame | 0, f) * l + (l > 1 ? mod(Math.round((Math.atan2(sun[1], sun[0]) - (world === undefined ? a : world)) / TAU * l), l) : 0), W = span * size, H = W * h / w;
    c.save(); c.translate(x, y); if (a) c.rotate(a); c.drawImage(t.cv, i * t.W, 0, t.W, t.H, mx * size - W / 2, -H / 2, W, H); c.restore(); S.drawn++; return true;
  }
  // on a ship: called right after its drawing, already at its middle and turned, nose to the left. still: in a menu or a film, everything looks ahead
  function dress(c, o, th, still) {
    const L = ON[o.type]; if (!L || !ready()) return; const g = o._gear || (o._gear = { a: [], f: frameCount }), d = Math.max(0, Math.min(6, frameCount - g.f)), face = th + Math.PI; g.f = frameCount; const dead = o.stunTimer > 0;
    for (let i = 0; i < L.length; i++) {
      const m = L[i]; if (m.part && o.kit && o.kit.p[m.part] && o.kit.p[m.part].gone) continue; const X = (m.u - 0.5) * o.w, Y = (m.v - 0.5) * o.w * 0.75; let r = m.fix === undefined ? g.a[i] || 0 : m.fix;      // r: from straight ahead
      if (m.fix === undefined && !still && !dead && player && !player.dead) { const cs = Math.cos(th), sn = Math.sin(th), wx = o.x + o.w / 2 + X * cs - Y * sn, wy = o.y + o.h / 2 + X * sn + Y * cs, want = Math.atan2(player.y + player.h / 2 - wy, player.x + player.w / 2 - wx) - face, df = Math.atan2(Math.sin(want - r), Math.cos(want - r)); r += df * Math.min(1, TURN[m.g] * d); g.a[i] = r; }
      const age = frameCount - (o._shotF === undefined ? -99 : o._shotF), k = age < 9 ? (1 - age / 9) * (KICK[m.g] || 0) * m.s * o.w : 0, a = r + Math.PI; put(c, m.g, X - Math.cos(a) * k, Y - Math.sin(a) * k, a, m.s * o.w, face + r);
    }
  }
  // on a piece that broke off (kit.js): the canvas shows the whole drawing, w by h
  function stamp(c, type, part, w, h) { const im = ready(), L = ON[type]; if (!L || !im) return; for (const m of L) if (m.part === part) { const [x, y, W, H, span, mx] = AT[m.g], s = m.s * w; c.save(); c.translate(m.u * w, m.v * h); c.rotate(Math.PI + (m.fix || 0.4)); c.drawImage(im, x, y, W, H, (mx - span / 2) * s, -span * s * H / W / 2, span * s, span * s * H / W); c.restore(); } }
  // a missile with its fire. L: how long it is
  function missile(c, n, x, y, a, L, col) {
    const s = L / 1.38, b = L * 0.46, fl = (0.55 + 0.12 * (frameCount % 3) + 0.1 * Math.sin(frameCount * 0.9 + x)) * L, w = L * (n === "nuke" ? 0.15 : 0.1); c.save(); c.translate(x, y); c.rotate(a); c.globalCompositeOperation = "lighter"; LOOK.light(c, -b - L * 0.12, 0, L * 0.62, col || "#ff8a3a", 0.75);
    for (const [k, q, z] of [[1, col || "#ff6a2a", 0.75], [0.62, "#ffd27a", 0.9], [0.34, "#ffffff", 0.95]]) { c.globalAlpha = z; c.fillStyle = q; c.beginPath(); c.moveTo(-b, -w * (0.5 + k * 0.5)); c.quadraticCurveTo(-b - fl * k * 0.5, -w * k, -b - fl * k, 0); c.quadraticCurveTo(-b - fl * k * 0.5, w * k, -b, w * (0.5 + k * 0.5)); c.closePath(); c.fill(); }
    c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; if (!put(c, n, 0, 0, 0, s, a)) { c.fillStyle = "#d8dee6"; c.fillRect(-L * 0.45, -L * 0.1, L * 0.9, L * 0.2); } c.restore();
  }
  // the gate of a level: shut it has red bars of light, open it is a hole in space
  function gate(c, x, y, r, open) {
    const im = getImage(AT.gate[8]); if (!S.on || !im.complete || !im.naturalWidth) return false; const t = frameCount, p = 0.5 + 0.5 * Math.sin(t * 0.08); c.save(); c.translate(x, y); c.globalCompositeOperation = "lighter";
    if (open) { const g = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.9); g.addColorStop(0, "rgba(235,255,245,0.75)"); g.addColorStop(0.35, "rgba(110,255,190,0.42)"); g.addColorStop(1, "rgba(30,120,255,0.20)"); c.globalAlpha = 0.75 + 0.25 * p; c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 0.9, 0, TAU); c.fill(); c.lineCap = "round"; for (let i = 0; i < 9; i++) { const q = ((i / 9 + t * 0.006) % 1), R = r * 0.88 * (1 - q); c.globalAlpha = 0.6 * Math.sin(q * Math.PI); c.strokeStyle = i % 2 ? "#7dffc8" : "#9fd8ff"; c.lineWidth = 1 + 4 * (1 - q); c.beginPath(); c.arc(0, 0, Math.max(1, R), i * 2.4 + t * 0.03 + q * 3, i * 2.4 + t * 0.03 + q * 3 + 1.7); c.stroke(); } }
    else { c.lineCap = "butt"; for (let i = -3; i <= 3; i++) { const Y = i * r * 0.24, X = Math.sqrt(Math.max(0, r * r * 0.79 - Y * Y)); for (const [w, a] of [[9, 0.14], [2.4, 0.5 + 0.35 * p]]) { c.globalAlpha = a; c.strokeStyle = "#ff3a5a"; c.lineWidth = w; c.beginPath(); c.moveTo(-X, Y); c.lineTo(X, Y); c.stroke(); } } }
    c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; put(c, "gate", 0, 0, 0, r); c.globalCompositeOperation = "lighter"; for (let i = 0; i < 12; i++) if (i % 3) LOOK.light(c, Math.cos(i / 12 * TAU) * r * 1.06, Math.sin(i / 12 * TAU) * r * 1.06, r * 0.13, open ? "#7dff8a" : "#ff4d6e", 0.5 + 0.4 * Math.sin(t * 0.12 - i)); c.restore(); return true;
  }
  const load = () => { getImage(F); getImage("Turret3D.webp"); getImage("Gate3D.webp"); };
  return { AT, ON, S, small, put, dress, stamp, missile, gate, load, ready };
})();
