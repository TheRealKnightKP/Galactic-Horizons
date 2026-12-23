// levels/l02.js - Kestrel 2 (R9, V1.13.3). Lots of small ships and rocks full of fuel: one good shot clears a crowd. Ends with a brawler someone kept welding armor onto.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l02 = {
  id: "l02", intro: "tide_in", outro: "tide_out", act: 1, name: "RED TIDE", kind: "linear", system: "Kestrel", heat: 1.2, bite: 1.4, order: 5,
  brief: "Drones by the dozen. The glowing rocks are full of fuel, use them before they use you.",
  world: { w: 11000, h: 3400 }, start: { x: 500, y: 1700 }, exit: { x: 10450, y: 1700, r: 150 },
  env: {
    bg: "#0a0405", sky: { bg: "#0c0507", c1: "#96281c", c2: "#783c14", k: 0.5 }, rock: "ember",
    nebula: [{ x: 2400, y: 1500, r: 1700, c: "210,60,30", a: 0.14, par: 0.08 }, { x: 7600, y: 1300, r: 1600, c: "230,120,40", a: 0.10, par: 0.1 }],
    planets: [{ x: 5200, y: 2300, r: 900, c1: "#ff8a3a", c2: "#2a0d08", kind: "lava", par: 0.14, seed: 4 }, { x: 1500, y: 700, r: 210, c1: "#b0765a", c2: "#3a1c14", kind: "rock", par: 0.22, seed: 9 }],
    fields: [{ x: 1900, y: 1100, r: 520, n: 11, seed: 5, hot: 0.4 }, { x: 3500, y: 2200, r: 620, n: 14, seed: 8, hot: 0.45 }, { x: 5200, y: 1200, r: 640, n: 14, seed: 19, hot: 0.4 }, { x: 6900, y: 2100, r: 620, n: 14, seed: 27, hot: 0.45 }, { x: 8700, y: 1500, r: 640, n: 12, seed: 33, hot: 0.35 }],
  },
  allies: [["Marauder", 4400, 1700, { wait: true }]],
  encounters: [
    { id: "e1", name: "SWARM", at: { x: 1900, y: 1700 }, r: 900, checkpoint: true, waves: [
      [["Sprite", 2900, 1300], ["Sprite", 3000, 1500], ["Sprite", 3050, 1700], ["Sprite", 3000, 1900], ["Sprite", 2900, 2100]],
      [["Sprite", 3100, 1200], ["Sprite", 3200, 2200], ["Raptor", 3200, 1500], ["Raptor", 3200, 1900], ["Sprite", 1400, 1700]] ] },
    { id: "e2", name: "FURNACE", at: { x: 4100, y: 1700 }, r: 1000, checkpoint: true, waves: [
      [["Rouge", 5200, 1500], ["Rouge", 5200, 2000], ["Sprite", 4900, 1200], ["Sprite", 4900, 2300]],
      [["Raptor", 5400, 1100], ["Raptor", 5500, 1700], ["Raptor", 5400, 2300], ["Sprite", 3400, 1400], ["Sprite", 3400, 2100]] ] },
    { id: "e3", name: "TWO LANCES", at: { x: 6000, y: 1700 }, r: 1000, checkpoint: true, waves: [
      [["Corsair", 7100, 1350], ["Corsair", 7100, 2100]], [["Raptor", 7300, 1700], ["Raptor", 7300, 1200], ["Sprite", 5200, 1500], ["Sprite", 5200, 1900], ["Sprite", 5100, 1700]] ] },
    { id: "boss", name: "THE BUTCHER", boss: true, at: { x: 8300, y: 1700 }, r: 1000, checkpoint: false, waves: [
      [["Corsair", 9500, 1700, { boss: true, name: "THE BUTCHER", hp: 5, size: 1.4 }], ["Sprite", 9000, 1200], ["Sprite", 9000, 2200], ["Raptor", 9200, 1500]],
      [["Sprite", 9600, 1000], ["Sprite", 9700, 1400], ["Sprite", 9700, 2000], ["Sprite", 9600, 2400], ["Raptor", 9900, 1700], ["Rouge", 9900, 1200]] ], rush: 2 },
  ],
  time:  { S: 9600, A: 13200, B: 18600, C: 25800 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 10000, A: 7000, B: 4200, C: 1900 },
};
