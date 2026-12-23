// levels/l12.js - TWO FRONTS (V1.34.0), mission 2 of Act 2. One battle with two lines, far enough apart that you cannot be at both. A line holds as long as its big ship does (act2.js).
//   fronts: ship = [type, x, y, name], last = the final group on that side.   allies with  stay: [x, y, r]  keep to their own side. Badger is on the other one.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l12 = {
  id: "l12", intro: "two_in", outro: "two_out", act: 2, name: "TWO FRONTS", kind: "linear", system: "Sable", heat: 1.4, bite: 1.35, order: 12, talk: true,
  brief: "The biggest battle in years, and it has two sides. You can only be at one of them.",
  world: { w: 7600, h: 6200 }, start: { x: 900, y: 3100 }, exit: { x: 6900, y: 3100, r: 170 },
  fronts: [{ id: "n", name: "NORTH LINE", ship: ["Bulwark", 2700, 1300, "ANVIL"], last: "n3", hp: 1.5 }, { id: "s", name: "SOUTH LINE", ship: ["Bulwark", 2700, 4900, "OLD SONG"], last: "s3", hp: 1.5 }],
  allies: [["Badger", 3000, 4700, { name: "BADGER", stay: [3100, 4800, 900] }], ["Falcon", 2900, 5150, { name: "COMET THREE", stay: [3000, 5000, 800] }], ["Raptor", 2950, 1100, { name: "HAMMER", stay: [3100, 1250, 800] }], ["Raptor", 2950, 1500, { name: "TONGS", stay: [3100, 1350, 800] }]],
  env: { bg: "#05070f", sky: { bg: "#060812", c1: "#28467a", c2: "#7a3422", k: 0.55 },
    nebula: [{ x: 2600, y: 3100, r: 2200, c: "70,130,230", a: 0.12, par: 0.08 }, { x: 5600, y: 3100, r: 2200, c: "240,100,50", a: 0.14, par: 0.08 }],
    planets: [{ x: 4300, y: 3300, r: 900, c1: "#c8745a", c2: "#3c1a20", c3: "#ffd6b0", kind: "rock", par: 0.13, seed: 63 }],
    fields: [{ x: 3900, y: 3100, r: 700, n: 15, seed: 301 }, { x: 5200, y: 2300, r: 460, n: 8, seed: 307 }, { x: 5200, y: 3900, r: 460, n: 8, seed: 311, hot: 0.4 }] },
  encounters: [
    { id: "n1", name: "THEY ARE COMING, BOTH SIDES", at: { x: 1800, y: 3100 }, r: 900, checkpoint: false, spawns: [["Raptor", 4400, 900], ["Raptor", 4400, 1500], ["Rouge", 4700, 1200], ["Sprite", 4300, 1200], ["Sprite", 4500, 1700]] },
    { id: "s1", name: "", at: { x: 1800, y: 3100 }, r: 900, checkpoint: false, spawns: [["Raptor", 4400, 4600], ["Raptor", 4400, 5300], ["Rouge", 4700, 4900], ["Sprite", 4300, 4900], ["Sprite", 4500, 4400]] },
    { id: "n2", name: "NORTH: MORE OF THEM", after: "n1", at: { x: 3000, y: 3100 }, r: 9000, checkpoint: true, spawns: [["Corsair", 4900, 1200], ["Rouge", 4700, 800], ["Raptor", 4600, 1600], ["Raptor", 4600, 1000]] },
    { id: "s2", name: "SOUTH: MORE OF THEM", after: "s1", at: { x: 3000, y: 3100 }, r: 9000, checkpoint: true, spawns: [["Corsair", 4900, 5000], ["Rouge", 4700, 5400], ["Raptor", 4600, 4600], ["Raptor", 4600, 5200]] },
    { id: "n3", name: "NORTH: A BIG ONE", after: "n2", at: { x: 3000, y: 3100 }, r: 9000, checkpoint: true, spawns: [["Bulwark", 5000, 1300], ["Healer", 5300, 1000], ["Sprite", 4700, 900], ["Sprite", 4700, 1700], ["Sprite", 4900, 1300]] },
    { id: "s3", name: "SOUTH: A BIG ONE", after: "s2", at: { x: 3000, y: 3100 }, r: 9000, checkpoint: true, spawns: [["Bulwark", 5000, 4900], ["Healer", 5300, 5200], ["Sprite", 4700, 4500], ["Sprite", 4700, 5300], ["Sprite", 4900, 4900]] },
    { id: "boss", name: "THE WEDGE", boss: true, after: ["n3", "s3"], at: { x: 3000, y: 3100 }, r: 9000, checkpoint: false, waves: [
      [["Dominion", 5600, 3100, { boss: true, name: "THE WEDGE" }], ["Rouge", 5300, 2500], ["Rouge", 5300, 3700]], [["Corsair", 6000, 2300], ["Raptor", 5900, 3900], ["Raptor", 5700, 4100], ["Sprite", 5600, 2200], ["Sprite", 5800, 2100]] ], rush: 1 },
  ],
  time: { S: 15000, A: 19800, B: 26400, C: 34800 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 26000, A: 18000, B: 11000, C: 4500 },
};
