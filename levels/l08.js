// levels/l08.js - the first real flight of the Comet (V1.27.0). A test range, two new guns, and somebody he has not seen for a year.
//   job, give, teach, race: see job.js      alone + meet: nobody flies with you until that encounter starts, then Badger does
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l08 = {
  id: "l08", act: 1, name: "FIRST FLIGHT", kind: "linear", system: "Kestrel", heat: 0.85, bite: 0.9, order: 2,
  guns: 2, alone: true, meet: "race", intro: "test_in", outro: "test_out",
  brief: "The prototype, a test range, and nothing that shoots back. That is the plan.",
  world: { w: 15200, h: 3000 }, start: { x: 500, y: 1500 }, exit: { x: 14600, y: 1500, r: 150 },
  env: {
    bg: "#040812", sky: { bg: "#050a16", c1: "#1c3f7a", c2: "#2c5a78", k: 0.55 },
    nebula: [{ x: 3000, y: 1200, r: 1700, c: "60,120,220", a: 0.14, par: 0.08 }, { x: 11000, y: 1800, r: 1700, c: "220,110,60", a: 0.10, par: 0.08 }],
    planets: [{ x: 2300, y: 2300, r: 640, c1: "#7fb4e0", c2: "#27486e", c3: "#8fae7a", kind: "ocean", par: 0.13, seed: 5 }, { x: 10600, y: 700, r: 360, c1: "#b9c0cc", c2: "#3c4350", c3: "#e2e6ee", kind: "rock", par: 0.18, seed: 22 }],
    fields: [{ x: 5650, y: 1500, r: 330, n: 7, seed: 71 }, { x: 10700, y: 2300, r: 560, n: 12, seed: 83 }, { x: 12200, y: 800, r: 520, n: 10, seed: 89, hot: 0.3 }],
  },
  allies: [],
  encounters: [
    { id: "rings", name: "TEST RANGE", job: "rings", at: { x: 700, y: 1500 }, r: 900, checkpoint: true, pts: [[1200, 1500], [1700, 1150], [2250, 1000], [2750, 1350], [3050, 1850], [3500, 2100], [3950, 1700]] },
    { id: "missile", name: "MISSILE RACK", job: "learn", teach: "missile", give: 3, after: "rings", at: { x: 4550, y: 1500 }, r: 420, checkpoint: false },
    { id: "hook", name: "THE HOOK", job: "learn", teach: "hook", give: 4, after: "missile", at: { x: 5600, y: 1500 }, r: 480, checkpoint: true },
    { id: "race", name: "SOMEBODY ELSE IS OUT HERE", job: "rings", race: true, after: "hook", at: { x: 6500, y: 1500 }, r: 420, checkpoint: true, pts: [[7250, 1350], [7800, 1000], [8350, 1250], [8600, 1800], [9050, 2150], [9550, 1850], [9850, 1350], [10300, 1200], [10750, 1500]] },
    { id: "e1", name: "NOT PART OF THE TEST", after: "race", at: { x: 11100, y: 1500 }, r: 700, checkpoint: true, spawns: [["Raptor", 12000, 1250], ["Raptor", 12000, 1750], ["Sprite", 11800, 1500], ["Sprite", 12100, 1000], ["Sprite", 12100, 2000]] },
    { id: "e2", name: "MORE OF THEM", after: "e1", at: { x: 12300, y: 1500 }, r: 800, checkpoint: true, spawns: [["Rouge", 13200, 1500], ["Raptor", 13000, 1100], ["Raptor", 13000, 1900], ["Sprite", 12800, 1400], ["Sprite", 12800, 1650]] },
    { id: "boss", name: "THE OUTRIDER", boss: true, after: "e2", at: { x: 13500, y: 1500 }, r: 900, checkpoint: false, waves: [
      [["Rouge", 14300, 1500, { boss: true, name: "OUTRIDER", hp: 2.6, size: 1.45 }], ["Raptor", 14100, 1150], ["Raptor", 14100, 1850]], [["Raptor", 12700, 1200], ["Raptor", 12700, 1800], ["Sprite", 12600, 1500]] ], rush: 1 },
  ],
  time:  { S: 9000, A: 12000, B: 16200, C: 23400 },
  kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 },
  style: { S: 7500, A: 5200, B: 3200, C: 1500 },
};
