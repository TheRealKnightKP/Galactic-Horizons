// levels/l21.js - UNDER THE CLOUDS (V1.44.0). The first planet of Vesper. In space they see you, down here they only hear you. The dead get up as long as a nest tells them to (eld.js).
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l21 = {
  id: "l21", intro: "vesper_in", act: 3, name: "UNDER THE CLOUDS", kind: "linear", system: "Vesper", heat: 1.35, bite: 1.45, order: 21, talk: true, first: "Vengeance", uses: ["Husk", "Leech", "Nest", "Weeper", "Choir"],
  brief: "Out there they see you. Stay low, under the rain, and find out where the ninth one went.",
  world: { w: 13200, h: 3600 }, start: { x: 500, y: 1800 }, exit: { x: 12700, y: 1800, r: 150 },
  map: { air: { rain: 1, spore: 1, tint: "rgba(14,30,20,0.16)" },
    ground: { pic: "land_moss.webp", low: "#3d4a34", mid: "#5d6148", high: "#8a8078", water: "#1c3a30", light: "#9aff4a", city: true, dim: 0.5 },
    wind: [{ x: 3300, y: 1500, w: 1500, h: 420, dx: 0.32, dy: 0 }, { x: 7300, y: 2300, w: 1600, h: 420, dx: 0.32, dy: -0.04 }] },
  env: { bg: "#070d0a", sky: { bg: "#070d0a", c1: "#1c3a2a", c2: "#2c3a30", noStars: true }, rock: "rust", nebula: [], planets: [],
    fields: [{ x: 2500, y: 900, r: 420, n: 5, seed: 211, tall: true }, { x: 2700, y: 2850, r: 440, n: 6, seed: 213, tall: true }, { x: 5300, y: 2700, r: 520, n: 6, seed: 217, tall: true }, { x: 5600, y: 750, r: 460, n: 6, seed: 219, tall: true }, { x: 8400, y: 1050, r: 560, n: 7, seed: 223, tall: true }, { x: 8700, y: 2900, r: 480, n: 6, seed: 227, tall: true }] },
  encounters: [
    { id: "e1", name: "", at: { x: 1900, y: 1800 }, r: 620, checkpoint: true, waves: [
      [["Husk", 2600, 1560], ["Husk", 2720, 1800], ["Husk", 2600, 2040]], [["Husk", 3000, 1300], ["Husk", 3100, 1700], ["Husk", 3100, 2100], ["Husk", 2900, 2400]] ], rush: 0 },
    { id: "e2", name: "SOMETHING TELLS THEM TO", at: { x: 4300, y: 1800 }, r: 820, checkpoint: true, waves: [
      [["Nest", 5250, 1750], ["Husk", 4900, 1400], ["Husk", 5000, 1750], ["Husk", 4900, 2200]], [["Husk", 5500, 1300], ["Husk", 5600, 2200], ["Leech", 5400, 1500], ["Leech", 5400, 1900], ["Leech", 5500, 1700]] ], rush: 1 },
    { id: "e3", name: "RAIN THAT BURNS", after: "e2", at: { x: 7000, y: 1800 }, r: 860, checkpoint: true, waves: [
      [["Weeper", 7900, 1500], ["Weeper", 7900, 2100], ["Husk", 7600, 1200], ["Husk", 7600, 2400]], [["Nest", 8000, 1800], ["Leech", 7900, 1600], ["Leech", 7900, 2000], ["Leech", 8100, 1500], ["Leech", 8100, 2100], ["Husk", 8300, 1500], ["Husk", 8300, 2100]] ], rush: 1 },
    { id: "e4", name: "TWO NESTS", after: "e3", at: { x: 9500, y: 1800 }, r: 760, checkpoint: true, waves: [
      [["Nest", 10250, 1250], ["Nest", 10250, 2350], ["Husk", 9900, 1500], ["Husk", 9900, 1800], ["Husk", 9900, 2100], ["Husk", 10150, 1800]], [["Weeper", 10500, 1800], ["Husk", 10500, 1400], ["Husk", 10500, 2200], ["Leech", 10200, 1700], ["Leech", 10200, 1900]] ], rush: 2 },
    { id: "boss", name: "THE CHOIR", boss: true, after: "e4", at: { x: 11300, y: 1800 }, r: 800, checkpoint: false, waves: [
      [["Choir", 12100, 1800, { boss: true, name: "THE CHOIR", hp: 3.1, size: 1.3 }], ["Husk", 11700, 1300], ["Husk", 11700, 1650], ["Husk", 11700, 1950], ["Husk", 11700, 2300]], [["Husk", 12300, 1200], ["Husk", 12300, 2400], ["Weeper", 12500, 1500], ["Weeper", 12500, 2100]], [["Husk", 12300, 1200], ["Husk", 12300, 1500], ["Husk", 12300, 2100], ["Husk", 12300, 2400], ["Leech", 12000, 1500], ["Leech", 12000, 2100]] ], rush: 3 },
  ],
  time: { S: 15000, A: 19800, B: 26400, C: 35400 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 17000, A: 11500, B: 7000, C: 3000 },
};
