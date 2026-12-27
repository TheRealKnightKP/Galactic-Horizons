// levels/l24.js - AHEAD OF THE DAWN (V1.44.0). A planet that turns so slowly that you can outfly its morning, and a morning that burns. dawn: { from: x, v: how fast, stop: { encounter: x } } (act3.js)
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l24 = {
  id: "l24", act: 3, name: "AHEAD OF THE DAWN", kind: "linear", system: "Vesper", heat: 1.45, bite: 1.45, order: 24, talk: true, first: "Vengeance", uses: ["Husk", "Leech", "Nest", "Weeper", "Grasper", "Root", "Knot"],
  brief: "Day here is nine hundred degrees. Keep the night in front of you and the morning behind.",
  world: { w: 15000, h: 3400 }, start: { x: 1700, y: 1700 }, exit: { x: 14500, y: 1700, r: 150 },
  dawn: { from: 200, v: 2.1, stop: { boss: 11300 } },
  map: { air: { dust: 0.6, wind: 7, tint: "rgba(10,14,34,0.18)" },
    ground: { pic: "land_salt.webp", low: "#5a6274", mid: "#8a90a0", high: "#c0c6d4", water: "#1c3a5a", light: "#a0c8ff", city: false, dim: 0.5 }, wind: [{ x: 6000, y: 1400, w: 1500, h: 480, dx: 0.33, dy: 0 }] },
  env: { bg: "#070a14", sky: { bg: "#070a14", c1: "#24304e", c2: "#3a3a54", noStars: true }, rock: "ice", nebula: [], planets: [],
    fields: [{ x: 3300, y: 1000, r: 460, n: 6, seed: 263, tall: true }, { x: 3600, y: 2500, r: 460, n: 6, seed: 269, tall: true }, { x: 6000, y: 2500, r: 520, n: 6, seed: 271, tall: true }, { x: 6300, y: 800, r: 420, n: 5, seed: 277, tall: true }, { x: 8900, y: 900, r: 480, n: 6, seed: 281, tall: true }, { x: 9100, y: 2500, r: 480, n: 6, seed: 283, tall: true }] },
  encounters: [
    { id: "e1", name: "", at: { x: 3200, y: 1700 }, r: 700, checkpoint: true, waves: [
      [["Husk", 3900, 1400], ["Husk", 3900, 1700], ["Husk", 3900, 2000], ["Leech", 4100, 1600], ["Leech", 4100, 1800]], [["Weeper", 4500, 1500], ["Weeper", 4500, 1950], ["Husk", 4300, 1700]] ], rush: 2 },
    { id: "e2", name: "THE LONG WAY ROUND", at: { x: 5900, y: 1700 }, r: 800, checkpoint: true, waves: [
      [["Nest", 7100, 1700], ["Grasper", 6900, 1300], ["Husk", 6600, 1600], ["Husk", 6600, 1850], ["Husk", 6600, 2150]], [["Grasper", 7300, 2100], ["Leech", 7000, 1500], ["Leech", 7000, 1700], ["Leech", 7000, 1900], ["Husk", 7200, 1300]] ], rush: 2 },
    { id: "e3", name: "NO SHADE", after: "e2", at: { x: 8800, y: 1700 }, r: 800, checkpoint: true, waves: [
      [["Nest", 9900, 1200], ["Nest", 9900, 2200], ["Weeper", 9700, 1700], ["Husk", 9500, 1450], ["Husk", 9500, 1950], ["Husk", 9700, 2250]], [["Grasper", 10200, 1700], ["Weeper", 10200, 1300], ["Weeper", 10200, 2100], ["Leech", 9900, 1600], ["Leech", 9900, 1800]] ], rush: 2 },
    { id: "boss", name: "THE ROOT", boss: true, after: "e3", at: { x: 12200, y: 1700 }, r: 700, checkpoint: false, spawns: [["Root", 13000, 1700, { boss: true, name: "THE ROOT" }]] },
  ],
  time: { S: 19800, A: 26400, B: 34800, C: 45000 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 17500, A: 12000, B: 7200, C: 3000 },
};
