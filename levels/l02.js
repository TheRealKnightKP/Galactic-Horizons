// levels/l02.js - Kestrel 2 (R9, V1.13.3). Lots of small ships and rocks full of fuel: one good shot clears a crowd. Ends with a brawler someone kept welding armor onto.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l02 = {
  id: "l02", intro: "tide_in", outro: "tide_out", act: 1, name: "RED TIDE", kind: "linear", system: "Kestrel", heat: 1.2, bite: 1.4, order: 5,
  brief: "Drones by the dozen, rocks full of fuel, and a dead station with three good guns.",
  world: { w: 13700, h: 3400 }, start: { x: 500, y: 1700 }, exit: { x: 13150, y: 1700, r: 150 },
  env: {
    bg: "#0a0405", sky: { bg: "#0c0507", c1: "#96281c", c2: "#783c14", k: 0.5 }, rock: "ember",
    nebula: [{ x: 2400, y: 1500, r: 1700, c: "210,60,30", a: 0.14, par: 0.08 }, { x: 7600, y: 1300, r: 1600, c: "230,120,40", a: 0.10, par: 0.1 }],
    planets: [{ x: 5200, y: 2300, r: 900, c1: "#ff8a3a", c2: "#2a0d08", kind: "lava", par: 0.14, seed: 4 }, { x: 1500, y: 700, r: 210, c1: "#b0765a", c2: "#3a1c14", kind: "rock", par: 0.22, seed: 9 }],
    fields: [{ x: 9400, y: 1100, r: 560, n: 10, seed: 71, hot: 0.4 }, { x: 1900, y: 1100, r: 520, n: 11, seed: 5, hot: 0.4 }, { x: 3500, y: 2200, r: 620, n: 14, seed: 8, hot: 0.45 }, { x: 5200, y: 1200, r: 640, n: 14, seed: 19, hot: 0.4 }, { x: 6900, y: 2100, r: 620, n: 14, seed: 27, hot: 0.45 }, { x: 8700, y: 1500, r: 640, n: 12, seed: 33, hot: 0.35 }],
  },
  stations: [{ img: "PicketStation.webp", x: 6720, y: 1700, w: 1300, lamps: [[0.5, 0.5, "#ff5a4a"], [0.3, 0.35], [0.7, 0.62]] }],
  allies: [["Marauder", 4400, 1700, { wait: true }]],
  encounters: [
    { id: "e1", name: "SWARM", at: { x: 1900, y: 1700 }, r: 900, checkpoint: true, waves: [
      [["Sprite", 2900, 1300], ["Sprite", 3000, 1500], ["Sprite", 3050, 1700], ["Sprite", 3000, 1900], ["Sprite", 2900, 2100]],
      [["Sprite", 3100, 1200], ["Sprite", 3200, 2200], ["Raptor", 3200, 1500], ["Raptor", 3200, 1900], ["Sprite", 1400, 1700]] ] },
    { id: "e2", name: "FURNACE", at: { x: 4100, y: 1700 }, r: 1000, checkpoint: true, waves: [
      [["Rouge", 5200, 1500], ["Rouge", 5200, 2000], ["Sprite", 4900, 1200], ["Sprite", 4900, 2300]],
      [["Raptor", 5400, 1100], ["Raptor", 5500, 1700], ["Raptor", 5400, 2300], ["Sprite", 3400, 1400], ["Sprite", 3400, 2100]] ] },
    // V1.38: three generators, three guns, and everything that is out there
    { id: "wake", job: "power", name: "TIDE STATION", after: "e2", at: { x: 6700, y: 1700 }, r: 900, checkpoint: true, pts: [[6330, 1330], [7130, 1400], [6720, 2180]], when: [40, 420, 900],
      waves: [[["Sprite", 7700, 1200], ["Sprite", 7800, 1500], ["Sprite", 7800, 1900], ["Sprite", 7700, 2200]], [["Raptor", 5700, 1300], ["Raptor", 5700, 2100], ["Sprite", 5600, 1500], ["Sprite", 5600, 1900]], [["Sprite", 6600, 700], ["Sprite", 6900, 700], ["Rouge", 7800, 1700]],
        [["Sprite", 7900, 900], ["Sprite", 8000, 1100], ["Sprite", 8050, 1300], ["Sprite", 8100, 1500], ["Sprite", 8100, 1700], ["Sprite", 8100, 1900], ["Sprite", 8050, 2100], ["Sprite", 8000, 2300], ["Sprite", 7900, 2500], ["Rouge", 8300, 1400], ["Rouge", 8300, 2000], ["Raptor", 8400, 1700]]] },
    { id: "e3", name: "TWO LANCES", at: { x: 8700, y: 1700 }, r: 1000, checkpoint: true, waves: [
      [["Corsair", 9800, 1350], ["Corsair", 9800, 2100]], [["Raptor", 10000, 1700], ["Raptor", 10000, 1200], ["Sprite", 7900, 1500], ["Sprite", 7900, 1900], ["Sprite", 7800, 1700]] ] },
    { id: "boss", name: "THE BUTCHER", boss: true, at: { x: 11000, y: 1700 }, r: 1000, checkpoint: false, waves: [
      [["Corsair", 12200, 1700, { boss: true, name: "THE BUTCHER", hp: 5, size: 1.4 }], ["Sprite", 11700, 1200], ["Sprite", 11700, 2200], ["Raptor", 11900, 1500]],
      [["Sprite", 12300, 1000], ["Sprite", 12400, 1400], ["Sprite", 12400, 2000], ["Sprite", 12300, 2400], ["Raptor", 12600, 1700], ["Rouge", 12600, 1200]] ], rush: 2 },
  ],
  time:  { S: 12000, A: 15600, B: 21000, C: 28200 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 10000, A: 7000, B: 4200, C: 1900 },
};
