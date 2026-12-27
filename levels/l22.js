// levels/l22.js - BOTH OF THEM (V1.44.0). A burnt planet, and a war on it that has nothing to do with you. war: true, so they also go for each other (eld.js). What a Grasper holds long enough changes sides.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l22 = {
  id: "l22", outro: "both_out", act: 3, name: "BOTH OF THEM", kind: "linear", system: "Vesper", heat: 1.4, bite: 1.45, order: 22, talk: true, first: "Vengeance", war: true, takes: true, takeHp: 0.62, uses: ["Husk", "Leech", "Nest", "Weeper", "Grasper", "Carrier", "Choir"],
  brief: "The Harvesters got here first. Something else got here before them.",
  world: { w: 13600, h: 3600 }, start: { x: 500, y: 1800 }, exit: { x: 13100, y: 1800, r: 150 },
  map: { air: { ash: 1, ember: 1, tint: "rgba(40,14,6,0.14)" },
    ground: { pic: "land_ash.webp", low: "#2c2624", mid: "#4a3c34", high: "#7a6a5e", water: "#5a1c0c", light: "#ff8a3a", city: false, dim: 0.5 },
    wind: [{ x: 3400, y: 2000, w: 1500, h: 400, dx: 0.33, dy: 0 }, { x: 8200, y: 1100, w: 1500, h: 400, dx: 0.33, dy: 0.04 }] },
  env: { bg: "#0d0705", sky: { bg: "#0d0705", c1: "#3a1a10", c2: "#2a1a18", noStars: true }, rock: "ember", nebula: [], planets: [],
    fields: [{ x: 2900, y: 800, r: 440, n: 5, seed: 229, tall: true }, { x: 3100, y: 2900, r: 460, n: 6, seed: 233, tall: true }, { x: 6000, y: 900, r: 500, n: 6, seed: 239, tall: true }, { x: 6300, y: 2850, r: 480, n: 6, seed: 241, tall: true }, { x: 9300, y: 2700, r: 520, n: 6, seed: 251, tall: true }, { x: 9500, y: 850, r: 440, n: 5, seed: 257, tall: true }] },
  encounters: [
    { id: "e1", name: "", at: { x: 1900, y: 1800 }, r: 700, checkpoint: true, waves: [
      [["Raptor", 2700, 1500], ["Raptor", 2700, 1750], ["Raptor", 2700, 2050], ["Sprite", 2900, 1900], ["Husk", 3250, 1500], ["Husk", 3250, 1800], ["Husk", 3250, 2100]], [["Rouge", 3000, 1300], ["Weeper", 3500, 2200], ["Husk", 3400, 1700], ["Sprite", 3000, 2100], ["Sprite", 3000, 1500]] ], rush: 2 },
    { id: "e2", name: "WHAT IT HOLDS IS HOLDING", at: { x: 4900, y: 1800 }, r: 800, checkpoint: true, waves: [
      [["Grasper", 5900, 1800], ["Raptor", 5300, 1400], ["Raptor", 5300, 2200], ["Rouge", 5500, 1600], ["Rouge", 5500, 2050]], [["Grasper", 6100, 1400], ["Grasper", 6100, 2200], ["Corsair", 5600, 1800], ["Sprite", 5500, 1500], ["Sprite", 5500, 2100], ["Husk", 6200, 1800]] ], rush: 2 },
    { id: "e3", name: "THE LAST OF A COLUMN", after: "e2", at: { x: 8000, y: 1800 }, r: 860, checkpoint: true, waves: [
      [["Bulwark", 8700, 1800], ["Healer", 8450, 1550], ["Raptor", 8500, 2100], ["Raptor", 8500, 1400], ["Nest", 9300, 1800], ["Husk", 9100, 1400], ["Husk", 9100, 2200], ["Weeper", 9300, 1400]], [["Grasper", 9500, 1500], ["Grasper", 9500, 2100], ["Leech", 9200, 1700], ["Leech", 9200, 1900], ["Leech", 9200, 1500], ["Corsair", 8300, 1800]] ], rush: 2 },
    { id: "boss", name: "A CARRIER WITH NO ESCORT", boss: true, after: "e3", at: { x: 11300, y: 1800 }, r: 900, checkpoint: false, waves: [
      [["Prometheus", 12300, 1800, { boss: true, name: "HARROW", hp: 1.35, set: { _takeAt: 0.62 } }], ["Raptor", 11900, 1300], ["Raptor", 11900, 2300], ["Rouge", 12000, 1500], ["Rouge", 12000, 2100]], [["Husk", 12700, 1300], ["Husk", 12700, 2300], ["Leech", 12200, 1500], ["Leech", 12200, 2100]], [["Grasper", 12800, 1300], ["Husk", 12800, 2300], ["Husk", 12800, 2000], ["Weeper", 12800, 1600]] ], rush: 2 },
  ],
  time: { S: 16800, A: 22200, B: 29400, C: 39000 }, kills: { S: 0.90, A: 0.80, B: 0.65, C: 0.45 }, style: { S: 18000, A: 12500, B: 7500, C: 3200 },
};
