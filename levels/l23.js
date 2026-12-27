// levels/l23.js - BAD WEATHER (V1.44.0). The top of a gas giant, in a storm. No radio. hunter: true, somebody is in there with you (act3.js).
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l23 = {
  id: "l23", outro: "weather_out", act: 3, name: "BAD WEATHER", kind: "linear", system: "Vesper", heat: 1.4, bite: 1.45, order: 23, talk: true, first: "Vengeance", hunter: true, uses: ["Husk", "Leech", "Nest", "Weeper", "Grasper"],
  brief: "A storm the size of a continent. No radio in there. Nobody will hear you, and that is the good part.",
  world: { w: 13400, h: 3600 }, start: { x: 500, y: 1800 }, exit: { x: 12900, y: 1800, r: 150 },
  map: { storm: true, air: { dust: 1.1, wind: 15, bolt: 1, tint: "rgba(18,14,40,0.20)", dustC: "rgba(214,210,240,0.22)" },
    ground: { pic: "land_gas.webp", low: "#3a3450", mid: "#6a5a6a", high: "#b0a0a0", water: "#1a1c34", light: "#c0c8ff", city: false, dim: 0.5 },
    wind: [{ x: 1500, y: 1500, w: 1700, h: 600, dx: 0.34, dy: 0 }, { x: 4200, y: 2100, w: 1700, h: 480, dx: 0.36, dy: -0.05 }, { x: 6500, y: 1000, w: 1700, h: 480, dx: 0.36, dy: 0.06 }, { x: 9000, y: 1500, w: 1500, h: 600, dx: 0.34, dy: 0 }] },
  env: { bg: "#0a0914", sky: { bg: "#0a0914", c1: "#2a2648", c2: "#3a2c40", noStars: true }, rock: "iron", nebula: [], planets: [], fields: [] },
  encounters: [
    { id: "e1", name: "", at: { x: 2100, y: 1800 }, r: 700, checkpoint: true, waves: [
      [["Husk", 2900, 1500], ["Husk", 2900, 1800], ["Husk", 2900, 2100], ["Leech", 2700, 1650], ["Leech", 2700, 1950]], [["Weeper", 3300, 1500], ["Weeper", 3300, 2100], ["Husk", 3200, 1800]] ], rush: 1 },
    { id: "e2", name: "SOMETHING CAME THROUGH HERE", at: { x: 5000, y: 1800 }, r: 700, checkpoint: true, waves: [
      [["Nest", 6000, 1800], ["Husk", 5600, 1300], ["Husk", 5600, 1600], ["Husk", 5600, 2000], ["Husk", 5600, 2300], ["Leech", 5800, 1700], ["Leech", 5800, 1900]], [["Grasper", 6200, 1600], ["Husk", 6000, 2300], ["Husk", 6000, 1300]] ], rush: 1 },
    { id: "e3", name: "THE EYE OF IT", after: "e2", at: { x: 8000, y: 1800 }, r: 760, checkpoint: true, waves: [
      [["Weeper", 8900, 1400], ["Weeper", 8900, 2200], ["Husk", 8600, 1700], ["Husk", 8600, 1900], ["Leech", 8700, 1500], ["Leech", 8700, 2100]], [["Grasper", 9100, 1500], ["Grasper", 9100, 2100], ["Husk", 9000, 1800], ["Husk", 8900, 1300], ["Husk", 8900, 2300]] ], rush: 1 },
    { id: "boss", name: "", boss: true, after: "e3", at: { x: 11000, y: 1800 }, r: 700, checkpoint: false, spawns: [["Echo", 11700, 1800, { set: { rotation: 3.14 } }]] },
  ],
  events: [
    { id: "low1", when: { clear: "e1" }, steps: [{ wait: 170 }, { act: "low" }] },
    { id: "cut1", when: { near: [5400, 1800, 420] }, steps: [{ wait: 300 }, { act: "strafe" }] },
    { id: "low2", when: { clear: "e2" }, steps: [{ wait: 100 }, { act: "low" }, { wait: 260 }, { act: "strafe" }] },
    { id: "cut2", when: { wake: "e3" }, steps: [{ wait: 260 }, { act: "strafe" }, { wait: 520 }, { act: "strafe3" }] },
    { id: "cut3", when: { near: [10100, 1800, 700] }, steps: [{ act: "low" }, { wait: 60 }, { act: "strafe3" }] },
  ],
  time: { S: 14400, A: 19200, B: 25800, C: 34800 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 16500, A: 11500, B: 7000, C: 3000 },
};
