// variants.js - other versions of the six guns (R8, V1.13.2). Module VAR.
//
// Every gun has its standard version and two more that you buy with P-points (ranks pay them out, level.js) in the Armory. A variant is a patch:
//   prim / alt   replace fields of the gun's row in GN.MODES
//   T            replaces fields of a table in GN.T (the arc beam) or SAW.T (the blade)
// so a new one is a few lines here. Each keeps the gun's job and its place in the combos, and trades something for something: none is just better.
// What you own and what is fitted live in the story save (LV.loadSave): own = { gun: [0, 1] }, fit = { gun: 1 }.
const VAR = (function () {
  "use strict";
  const COST = [0, 5, 8];
  const LIST = {
    precision: [
      { n: "STANDARD", d: "One hard shot. Hold fire to charge a shot that goes through everything.", s: [6, 5, 5] },
      { n: "TWIN RAIL", d: "Two lighter shots per press, one right after the other. Both can bend off a ball or a blade, so every chain happens twice.", s: [6, 7, 5], prim: { dmg: 1.15, twin: 6, heat: 15, miss: 8 } },
      { n: "LONGBOW", d: "Charges in half the time. Weaker taps, a slightly weaker charge, less heat for it.", s: [5, 7, 8], prim: { dmg: 1.4 }, alt: { frames: 20, dmg: 4.8, heat: 28 } },
    ],
    burst: [
      { n: "STANDARD", d: "The hero's own cannon.", s: [6, 5, 5] },
      { n: "SCATTER", d: "Seven pellets in a wide cone. Brutal up close, useless far away, and it pushes you back a little.", s: [9, 5, 2], prim: { kind: "scatter", n: 7, spread: 0.42, dmg: 0.72, range: 330, speed: 19, interval: 32, kick: 2.2 } },
      { n: "MORTAR", d: "A slow shell that blows up where your crosshair was. It hurts everything around, and sets off missiles and balls the same way.", s: [7, 3, 7], prim: { kind: "mortar", dmg: 1.7, aoe: 100, speed: 11.5, interval: 40 } },
    ],
    missile: [
      { n: "STANDARD", d: "One homing missile. Not fired at a lock, it circles the nearest ship.", s: [5, 5, 8] },
      { n: "HORNETS", d: "Three small quick ones at a time. More to circle, more to pop, less each.", s: [5, 6, 7], prim: { n: 3, dmgMul: 0.155, aoe: 40, interval: 46, turn: 0.13, speedMul: 1.2, small: true } },
      { n: "TORPEDO", d: "One slow, heavy, wide blast. Costs three missiles.", s: [10, 2, 7], prim: { dmgMul: 1.6, aoe: 135, interval: 70, turn: 0.032, speedMul: 0.62, cost: 3, big: true } },
    ],
    utility: [
      { n: "STANDARD", d: "Light rapid fire. Melts shields and bare parts, feeds balls, missiles and blades.", s: [4, 9, 5] },
      { n: "NEEDLER", d: "Bullets lean toward ships by themselves. A bit less damage each.", s: [3, 9, 6], prim: { seek: 0.075, dmg: 0.118, spread: 0.1, range: 600 } },
      { n: "SCORCH", d: "Short burning streams that go through ships and set them on fire. Runs hot.", s: [7, 8, 1], prim: { dmg: 0.2, range: 250, speed: 12, spread: 0.16, heat: 5, scorch: true } },
    ],
    beacon: [
      { n: "STANDARD", d: "The beam grabs what you point near, ramps up, and jumps to a second ship once hot.", s: [5, 7, 5] },
      { n: "LANCE", d: "Half again the reach and a harder ramp. You have to point it better and it never jumps.", s: [7, 5, 9], T: { arc: { range: 700, keep: 880, cone: 0.17, near: 50, rampMax: 3, jumpAt: 99 } } },
      { n: "STORM", d: "Short, and it jumps to three ships from the start. Weak on a lone target.", s: [6, 8, 3], T: { arc: { range: 360, keep: 480, jumpAt: 0.9, jumps: 3, jump: 0.7, dmg: 0.125, jumpR: 260 } } },
    ],
    saw: [
      { n: "STANDARD", d: "Blades that cut out and back. Two, or three on the Comet.", s: [6, 6, 6] },
      { n: "BUZZSAW", d: "One huge slow blade that stays inside what it hits and grinds.", s: [10, 3, 4], saw: { max: 1, rk: 1.9, speed: 11.5, dmg: 0.27, grind: 0.15, grindMax: 85, range: 360 } },
      { n: "SHURIKENS", d: "Three more blades, small and fast. Each one weaker, easier to keep a volley going.", s: [4, 9, 5], saw: { max: 3, add: true, rk: 0.62, speed: 20, back: 32, dmg: 0.27, grind: 0.6, range: 390 } },
    ],
  };
  const STAT = ["POWER", "SPEED", "REACH"];
  const IDS = Object.keys(LIST);
  let base = null; const S = { applied: {} };
  function save() { const s = LV.loadSave(); s.own = s.own && typeof s.own === "object" ? s.own : {}; s.fit = s.fit && typeof s.fit === "object" ? s.fit : {}; return s; }
  const owns = (id, i) => i === 0 || (save().own[id] || []).indexOf(i) >= 0;
  const fitted = (id) => { const i = save().fit[id] | 0; return i > 0 && i < 3 && owns(id, i) ? i : 0; };
  const points = () => save().pts || 0;
  function buy(id, i) { const s = save(); if (!LIST[id] || !LIST[id][i] || owns(id, i) || s.pts < COST[i]) return false; s.pts -= COST[i]; s.own[id] = (s.own[id] || []).concat(i); s.fit[id] = i; LV.writeSave(); apply(); return true; }
  function fit(id, i) { if (!LIST[id] || !owns(id, i)) return false; save().fit[id] = i; LV.writeSave(); apply(); return true; }
  // put the fitted versions into the live tables (called when a run starts and when you change something)
  function apply(force) {
    if (!base) base = { modes: GN.MODES.map(m => ({ prim: Object.assign({}, m.prim), alt: Object.assign({}, m.alt), name: m.name })), arc: Object.assign({}, GN.T.arc), saw: Object.assign({}, SAW.T), hook: GN.T.hook.range };
    for (const k in GN.T.arc) delete GN.T.arc[k]; Object.assign(GN.T.arc, base.arc); for (const k in SAW.T) delete SAW.T[k]; Object.assign(SAW.T, base.saw);
    GN.MODES.forEach((m, g) => {
      const i = force ? force[m.id] | 0 : fitted(m.id), v = LIST[m.id][i], b = base.modes[g]; S.applied[m.id] = i;
      m.prim = Object.assign({}, b.prim, v.prim || {}); m.alt = Object.assign({}, b.alt, v.alt || {}); m.vname = i ? v.n : ""; if (v.T && v.T.arc) Object.assign(GN.T.arc, v.T.arc); if (v.saw) Object.assign(SAW.T, v.saw);
    });
    const R = HX.range();                                        // the Retribution reaches further with everything
    if (R !== 1) { GN.MODES.forEach(m => { for (const d of [m.prim, m.alt]) for (const k of ["range", "lockR"]) if (d[k]) d[k] *= R; }); GN.T.arc.range *= R; GN.T.arc.keep *= R; SAW.T.range *= R; } GN.T.hook.range = base.hook * R;
  }
  const sawMax = (n) => SAW.T.max ? (SAW.T.add ? n + SAW.T.max : SAW.T.max) : n;
  return { LIST, COST, STAT, IDS, S, owns, fitted, points, buy, fit, apply, sawMax, save };
})();
