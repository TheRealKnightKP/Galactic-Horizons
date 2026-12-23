// levels/l14.js - THE DARK SUN (V1.33.0). Mission 4 of Act 2, built before the others. Galiant is alone, and the first sun that was put out is still warm.
// snuffer.js is the thing that did it. dark.js is the dark. Here: where the lamps are, where it shows itself the first time (meet) and where it ends (last).
//   secret + after: it is not one of the ten of Act 1, it opens when `after` is finished.   snuffer: true turns all of it on.   talk: the lines in act2_lines.js play while you fly
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l14 = {
  id: "l14", intro: "sun_in", outro: "sun_out", act: 2, name: "THE DARK SUN", kind: "linear", system: "Sable", heat: 1.15, bite: 1.3, secret: true, after: "l05", snuffer: true, talk: true,
  brief: "Something put this sun out, and it is still here. It only sees light. So does everything else.",
  world: { w: 10600, h: 4000 }, start: { x: 620, y: 2000 }, exit: { x: 9900, y: 2000, r: 130 },
  sun: { x: 6900, y: 2300, r: 560, par: 0.3 },
  lamps: [["lampA", 4500, 950], ["lampB", 5700, 3100], ["lampC", 7000, 1050]],
  meet: { after: "e1", at: [2750, 2000], r: 520, lamp: [3350, 1950] },
  last: { at: [8750, 2000], r: 620 },
  way: [[620, 2000], [1700, 2000], [2900, 2000], [4500, 950], [5700, 3100], [7000, 1050], [8750, 2000], [9900, 2000]],
  env: { bg: "#04050a", nebula: [{ x: 5600, y: 1700, r: 1300, c: "150,60,30", a: 0.16, par: 0.3 }, { x: 1800, y: 2500, r: 900, c: "60,80,150", a: 0.12, par: 0.4 }], planets: [],
    fields: [{ x: 1850, y: 1000, r: 520, n: 9, seed: 9 }, { x: 2100, y: 3050, r: 560, n: 10, seed: 17 }, { x: 4000, y: 2300, r: 560, n: 11, seed: 29 }, { x: 5300, y: 1700, r: 520, n: 9, seed: 35 }, { x: 6700, y: 2500, r: 560, n: 11, seed: 41 }, { x: 8000, y: 3300, r: 420, n: 6, seed: 57 }, { x: 8300, y: 700, r: 420, n: 6, seed: 63 }] },
  encounters: [
    { id: "e1", name: "MOTHS", at: { x: 1700, y: 2000 }, r: 560, checkpoint: true, waves: [
      [["Sprite", 2300, 1800], ["Sprite", 2400, 2050], ["Sprite", 2300, 2300], ["Raptor", 2650, 1700]], [["Sprite", 2500, 1600], ["Sprite", 2550, 2450], ["Raptor", 2700, 2200], ["Raptor", 1300, 1500]] ] },
    { id: "meet", name: "", act: true, at: { x: 2750, y: 2000 }, r: 1 },
    { id: "lampA", name: "", act: true, at: { x: 4500, y: 950 }, r: 1 }, { id: "lampB", name: "", act: true, at: { x: 5700, y: 3100 }, r: 1 }, { id: "lampC", name: "", act: true, at: { x: 7000, y: 1050 }, r: 1 }, { id: "lamps", name: "", act: true, at: { x: 0, y: 0 }, r: 1 },
    { id: "e2", name: "SCAVENGERS", at: { x: 5700, y: 3100 }, r: 700, rush: 0, waves: [[["Raptor", 6150, 2800], ["Raptor", 6100, 3400], ["Sprite", 5400, 3450], ["Sprite", 6250, 3100]]] },
    { id: "e3", name: "SCAVENGERS", at: { x: 7000, y: 1050 }, r: 700, rush: 0, waves: [[["Corsair", 7500, 900], ["Raptor", 7350, 1450], ["Sprite", 6650, 750], ["Sprite", 7450, 1250]]] },
    { id: "boss", name: "", act: true, at: { x: 8750, y: 2000 }, r: 1 },
  ],
  time:  { S: 12600, A: 17400, B: 24000, C: 34000 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 11000, A: 7500, B: 4500, C: 2000 },
};
