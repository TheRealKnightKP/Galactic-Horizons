// levels/l05.js - Kestrel 7, the end of Act 1 (V1.14.0). You do not fight the Dreadnaught, you run from it. Halfway there are people who cannot run,
// and you have to choose. The scenes and the chase itself are in act1.js, the words in act1_lines.js.
//   hunt: where it comes in.   haven: where the haulers sit, line = how far its nose comes while you hold
//   encounters with  run: true  only get in the way: nobody counts them, and the Dreadnaught flattens what you leave behind.   on: "go" exists only if you followed orders
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l05 = {
  id: "l05", intro: "bone_in", outro: "act_end", act: 1, name: "BONE THRONE", kind: "linear", system: "Kestrel", heat: 1.35, bite: 1.3, order: 10,
  brief: "A quiet escort. Four haulers are waiting at Haven.",
  world: { w: 19000, h: 3600 }, start: { x: 500, y: 1800 }, exit: { x: 18300, y: 1800, r: 170 },
  hunt: { x: 900, y: 1800 }, haven: { x: 10300, y: 1800, line: 9720 },
  env: {
    bg: "#0a0406", sky: { bg: "#0b0508", c1: "#821828", c2: "#461e5a", k: 0.5 }, rock: "bone",
    nebula: [{ x: 4000, y: 1800, r: 2200, c: "200,30,50", a: 0.14, par: 0.08 }, { x: 14000, y: 1800, r: 2200, c: "230,90,60", a: 0.12, par: 0.08 }],
    planets: [{ x: 10800, y: 900, r: 760, c1: "#8fb4a8", c2: "#1f3a3f", c3: "#d8c79a", kind: "ocean", par: 0.14, seed: 18 }, { x: 3000, y: 2700, r: 420, c1: "#c86a5a", c2: "#3a0f16", c3: "#ffd8b0", kind: "gas", par: 0.12, seed: 40 }],
    fields: [{ x: 4300, y: 1200, r: 620, n: 13, seed: 3 }, { x: 5600, y: 2400, r: 620, n: 12, seed: 13, hot: 0.35 }, { x: 7000, y: 1300, r: 640, n: 13, seed: 23, hot: 0.25 }, { x: 8300, y: 2600, r: 460, n: 7, seed: 47 }, { x: 12900, y: 1100, r: 560, n: 10, seed: 53, hot: 0.3 }, { x: 14400, y: 2500, r: 640, n: 13, seed: 61 }, { x: 16200, y: 1300, r: 640, n: 12, seed: 67, hot: 0.35 }],
  },
  encounters: [
    { id: "e1", name: "NOTHING SERIOUS", at: { x: 1700, y: 1800 }, r: 800, checkpoint: false, waves: [
      [["Raptor", 2700, 1500], ["Raptor", 2700, 2100], ["Sprite", 2600, 1800]], [["Raptor", 1100, 1500], ["Raptor", 1100, 2100], ["Rouge", 900, 1800]] ] },
    { id: "c1", name: "IN THE WAY", run: true, at: { x: 4300, y: 1800 }, r: 700, spawns: [["Raptor", 5300, 1500], ["Raptor", 5300, 2100], ["Sprite", 5100, 1800], ["Sprite", 5500, 1200]] },
    { id: "c2", name: "IN THE WAY", run: true, at: { x: 6100, y: 1800 }, r: 700, spawns: [["Rouge", 7200, 1500], ["Rouge", 7200, 2200], ["Sprite", 6900, 1800], ["Sprite", 6900, 1300], ["Sprite", 6900, 2400]] },
    { id: "c3", name: "IN THE WAY", run: true, at: { x: 7900, y: 1800 }, r: 700, spawns: [["Raptor", 8800, 1300], ["Raptor", 8800, 2300], ["Raptor", 8900, 1800]] },
    { id: "haven", name: "HAVEN", act: true, at: { x: 10300, y: 1800 }, r: 600 },
    { id: "c4", name: "IN THE WAY", run: true, at: { x: 12500, y: 1800 }, r: 900, spawns: [["Raptor", 13600, 1400], ["Raptor", 13600, 2200], ["Rouge", 13800, 1800], ["Sprite", 13400, 1000], ["Sprite", 13400, 2600]] },
    { id: "cover", name: "COVER BADGER", on: "go", at: { x: 15000, y: 1800 }, r: 900, checkpoint: true, waves: [
      [["Raptor", 15900, 1300], ["Raptor", 15900, 2300], ["Rouge", 16100, 1800]], [["Corsair", 16300, 1500], ["Raptor", 14200, 1400], ["Raptor", 14200, 2200], ["Sprite", 14400, 1800]] ], rush: 2 },
    { id: "c5", name: "IN THE WAY", run: true, at: { x: 16300, y: 1800 }, r: 700, spawns: [["Raptor", 17200, 1500], ["Raptor", 17200, 2100], ["Sprite", 17000, 1200], ["Sprite", 17000, 2400]] },
  ],
  time:  { S: 11400, A: 14400, B: 19800, C: 27000 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 9000, A: 6000, B: 3600, C: 1500 },
};
