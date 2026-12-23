// levels/l19.js - THE SUN EATER, part two: inside (V1.35.0). Three cores and a heart, and halls that fill with sunlight. Then the whole thing comes down and you have to get out the way you came.
//   map: see l07.js     pipes: [x, y, w, h (cells), start, period, how long it burns, "only from this encounter on"]     escape: { after, t: frames }
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l19 = {
  id: "l19", intro: "throat_in", outro: "throat_out", act: 2, name: "THE THROAT", kind: "linear", system: "Sable", heat: 1.5, bite: 1.45, order: 19, talk: true, first: "Vengeance", eater: {},
  brief: "Inside. The cages open and close, and the halls fill with sunlight. When the heart goes, do not look back.",
  world: { w: 13440, h: 6400 }, start: { x: 640, y: 3280 }, exit: { x: 720, y: 3280, r: 150 },
  map: { look: "bone", cell: 160, cols: 84, rows: 40,
    carve: [[2, 17, 9, 7], [11, 19, 7, 3], [18, 13, 14, 15], [32, 19, 8, 3], [40, 15, 12, 11], [44, 9, 4, 6], [38, 1, 16, 8], [44, 26, 4, 6], [38, 32, 16, 7], [52, 19, 8, 3], [60, 11, 20, 19]],
    solid: [[21, 16, 2, 2], [27, 16, 2, 2], [21, 23, 2, 2], [27, 23, 2, 2], [43, 18, 1, 1], [48, 18, 1, 1], [43, 22, 1, 1], [48, 22, 1, 1], [41, 4, 1, 2], [50, 4, 1, 2], [41, 35, 1, 2], [50, 35, 1, 2], [64, 15, 2, 2], [74, 15, 2, 2], [64, 24, 2, 2], [74, 24, 2, 2]],
    glass: [[23, 18, 4, 5], [44, 19, 4, 3], [67, 17, 6, 7]],
    doors: [{ at: [17, 19, 1, 3], lock: "c1" }, { at: [33, 19, 1, 3], open: "c1" }, { at: [44, 13, 4, 1], open: "hub" }, { at: [44, 9, 4, 1], lock: "c2" }, { at: [44, 27, 4, 1], open: "c2" }, { at: [44, 31, 4, 1], lock: "c3" }, { at: [53, 19, 1, 3], open: "c3" }, { at: [59, 19, 1, 3], lock: "boss" }] },
  pipes: [[13, 19, 2, 3, 0, 240, 80], [18, 14, 14, 1, 40, 320, 90, "c1"], [18, 26, 14, 1, 200, 320, 90, "c1"], [35, 19, 2, 3, 0, 220, 80], [37, 19, 2, 3, 110, 220, 80], [40, 16, 12, 1, 0, 360, 100], [40, 24, 12, 1, 180, 360, 100], [44, 10, 4, 2, 60, 240, 80], [39, 1, 1, 8, 0, 300, 90, "c2"], [52, 1, 1, 8, 150, 300, 90, "c2"], [44, 29, 4, 2, 0, 240, 80], [39, 32, 1, 7, 150, 300, 90, "c3"], [52, 32, 1, 7, 0, 300, 90, "c3"], [55, 19, 2, 3, 0, 210, 80], [60, 13, 20, 1, 0, 420, 110, "boss"], [60, 27, 20, 1, 210, 420, 110, "boss"], [62, 11, 1, 19, 105, 420, 110, "boss"], [77, 11, 1, 19, 315, 420, 110, "boss"]],
  escape: { after: "boss", t: 3900 },
  way: [[640, 3280], [2300, 3280], [3000, 3280], [3000, 2500], [4960, 3280], [6200, 3280], [7360, 3280], [7360, 2200], [7360, 1200], [7360, 2200], [7360, 3280], [7360, 4400], [7360, 5200], [7360, 4400], [7360, 3280], [8900, 3280], [10000, 3280]],
  env: { bg: "#0a0503", sky: { bg: "#120804", c1: "#c8641c", c2: "#6a2a10", k: 0.8 }, nebula: [], planets: [], fields: [] },
  encounters: [
    { id: "c1", name: "THE FIRST CORE", at: { x: 4000, y: 3280 }, r: 780, checkpoint: true, spawns: [["Core", 4000, 3280], ["Turret", 3040, 2240], ["Turret", 4960, 4320], ["Sprite", 3400, 2500], ["Sprite", 4850, 3900], ["Raptor", 4700, 2500]] },
    { id: "hub", name: "THE JUNCTION", after: "c1", at: { x: 7360, y: 3280 }, r: 800, checkpoint: true, waves: [[["Rouge", 8000, 2700], ["Rouge", 8000, 3860], ["Raptor", 7700, 3280], ["Sprite", 7000, 2600], ["Sprite", 7000, 3900]], [["Corsair", 7900, 3280], ["Healer", 8100, 2700]]], rush: 1 },
    { id: "c2", name: "THE SECOND CORE", after: "hub", at: { x: 7360, y: 900 }, r: 420, checkpoint: true, spawns: [["Core", 7360, 640, { set: { _f: 120 } }], ["Turret", 6400, 1300], ["Turret", 8300, 1300], ["Rouge", 6500, 500], ["Sprite", 8200, 500], ["Sprite", 8200, 800]] },
    { id: "c3", name: "THE THIRD CORE", after: "c2", at: { x: 7360, y: 5600 }, r: 420, checkpoint: true, spawns: [["Core", 7360, 5760, { set: { _f: 240 } }], ["Turret", 6400, 5300], ["Turret", 8300, 5300], ["Corsair", 6500, 5900], ["Raptor", 8200, 5900]] },
    { id: "boss", name: "THE HEART", boss: true, after: "c3", at: { x: 10300, y: 3280 }, r: 640, checkpoint: false, waves: [
      [["Core", 11200, 3280, { boss: true, name: "THE HEART", hp: 2.6, size: 1.55 }], ["Rouge", 10400, 2200], ["Rouge", 10400, 4400], ["Sprite", 12200, 2400], ["Sprite", 12200, 4200]], [["Corsair", 12300, 2300], ["Corsair", 12300, 4300], ["Raptor", 10300, 2300], ["Raptor", 10300, 4300]], [["Healer", 12400, 3280], ["Sprite", 10400, 2100], ["Sprite", 10400, 4500], ["Sprite", 12300, 2100], ["Sprite", 12300, 4500]] ], rush: 2 },
  ],
  time: { S: 17400, A: 22800, B: 30000, C: 39600 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 18000, A: 12500, B: 7500, C: 3200 },
};
