// levels/l07.js - Kestrel 5 (R10, V1.13.4). Inside a megastructure. The blueprint is in cells of 160: carve = rooms and corridors [x, y, w, h], solid = pillars put back,
// glass = floor you can see space through, doors: open = the fight that unlocks it, lock = the fight that shuts it behind you.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l07 = {
  id: "l07", intro: "hall_in", outro: "hall_out", act: 1, name: "THE LONG HALL", kind: "linear", system: "Kestrel", heat: 1.35, bite: 1.5, order: 8,
  brief: "Close quarters. Doors shut behind you. Blades bounce off the walls and come back hotter.",
  world: { w: 11520, h: 4640 }, start: { x: 640, y: 2240 }, exit: { x: 10000, y: 1100, r: 130 },
  map: { cell: 160, cols: 72, rows: 29,
    carve: [[2, 11, 8, 6], [10, 13, 5, 2], [15, 8, 13, 12], [28, 13, 5, 2], [33, 4, 12, 11], [40, 15, 3, 5], [34, 20, 15, 7], [49, 22, 5, 3], [54, 10, 16, 17], [61, 5, 3, 5], [28, 22, 6, 4]],      // the last one is on no map: a recorder is in it (act1_boxes.js)
    solid: [[19, 11, 2, 2], [23, 15, 2, 2], [38, 8, 2, 3], [58, 14, 2, 2], [64, 14, 2, 2], [58, 21, 2, 2], [64, 21, 2, 2]],
    glass: [[4, 13, 3, 2], [37, 22, 9, 3], [60, 17, 4, 4]],
    doors: [{ at: [13, 13, 1, 2], lock: "e1" }, { at: [29, 13, 1, 2], open: "e1" }, { at: [31, 13, 1, 2], lock: "e2" }, { at: [40, 16, 3, 1], open: "e2" }, { at: [40, 18, 3, 1], lock: "e3" }, { at: [50, 22, 1, 3], open: "e3" }, { at: [52, 22, 1, 3], lock: "boss" }, { at: [61, 8, 3, 1], open: "boss" }] },
  panes: [[6160, 3760, 160, 160], [6640, 3760, 160, 160], [7120, 3760, 160, 160]],      // glass you can shoot out (mid.js)
  way: [[960, 2240], [2000, 2240], [2700, 2240], [4240, 2240], [4800, 2240], [5600, 2240], [6640, 2240], [6640, 2800], [6640, 3400], [7600, 3760], [8320, 3760], [9040, 3760], [9040, 3000], [10000, 3000], [10000, 2000], [10000, 1100]],
  env: { bg: "#05080e", sky: { bg: "#050a14", c1: "#3a5a96", c2: "#28506e", k: 0.6 }, nebula: [], planets: [{ x: 6600, y: 3600, r: 620, c1: "#8fb4dc", c2: "#1d3f6e", c3: "#7d8a63", kind: "ocean", par: 0.5, seed: 15 }], fields: [] },
  allies: [["Wasp", 1200, 2000, { wait: true }]],
  encounters: [
    { id: "e1", name: "LOADING BAY", at: { x: 3000, y: 2240 }, r: 560, checkpoint: true, waves: [
      [["Turret", 4300, 1440], ["Turret", 4300, 3040], ["Sprite", 3700, 1600], ["Sprite", 3700, 2900], ["Sprite", 3300, 1500]], [["Rouge", 4200, 2240], ["Raptor", 3600, 1500], ["Raptor", 3600, 2950]] ] },
    { id: "e2", name: "SECURITY", at: { x: 5700, y: 2100 }, r: 480, checkpoint: true, waves: [
      [["Turret", 5450, 800], ["Turret", 6960, 800], ["Turret", 6960, 2200], ["Raptor", 6300, 1000]], [["Corsair", 6700, 1100], ["Sprite", 5600, 900], ["Sprite", 5600, 1200], ["Sprite", 6800, 1700]] ] },
    { id: "e3", name: "OBSERVATION DECK", at: { x: 6640, y: 3500 }, r: 420, checkpoint: true, waves: [
      [["Bulwark", 7400, 3760], ["Healer", 5800, 3800]], [["Rouge", 5700, 3500], ["Rouge", 7500, 4050], ["Raptor", 7500, 3400], ["Sprite", 5700, 4100]] ] },
    { id: "boss", name: "THE JAILER", boss: true, at: { x: 9040, y: 3760 }, r: 460, checkpoint: false, waves: [
      [["Bulwark", 10000, 2960, { boss: true, name: "THE JAILER", hp: 3.2, size: 1.45 }], ["Turret", 8860, 1780], ["Turret", 11000, 1780]], [["Sprite", 9000, 2000], ["Sprite", 10900, 2000], ["Sprite", 10900, 4000], ["Corsair", 10000, 1850]], [["Rouge", 9000, 2600], ["Rouge", 10900, 2600], ["Healer", 10000, 1800]] ], rush: 2 },
  ],
  time:  { S: 12000, A: 16200, B: 22200, C: 30000 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 17000, A: 11500, B: 7000, C: 3000 },
};
