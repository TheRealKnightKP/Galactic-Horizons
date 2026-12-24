// levels/l06.js - Kestrel 4 (R10, V1.13.4). Atmosphere: low over a planet. Spires, turrets, jet streams that carry you, and a storm that does not care who it hits.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l06 = {
  id: "l06", intro: "sky_in", outro: "sky_out", act: 1, name: "LOW SKY", kind: "linear", system: "Kestrel", heat: 1.3, bite: 1.45, order: 7,
  brief: "Under the clouds. Ride the jet streams, watch the circles, and keep the bombers off the town.",
  world: { w: 12500, h: 3600 }, start: { x: 500, y: 1800 }, exit: { x: 11950, y: 1800, r: 150 },
  map: { storm: true,
    ground: { pic: "land_kestrel.webp", low: "#3f5a4a", mid: "#8a7a52", high: "#c9b08a", water: "#16414f", light: "#ffd08a", city: true, dim: 0.5 },
    wind: [{ x: 2600, y: 1450, w: 1500, h: 420, dx: 0.32, dy: 0 }, { x: 5000, y: 2200, w: 1700, h: 420, dx: 0.32, dy: -0.04 }, { x: 7600, y: 900, w: 1600, h: 420, dx: 0.32, dy: 0.05 }, { x: 9700, y: 1600, w: 1400, h: 420, dx: 0.34, dy: 0 }] },
  env: { bg: "#0a1418", sky: { bg: "#0a1418", c1: "#20505a", c2: "#405a50", noStars: true }, rock: "rust", nebula: [], planets: [],
    fields: [{ x: 1800, y: 900, r: 420, n: 5, seed: 71, tall: true }, { x: 1900, y: 2800, r: 460, n: 6, seed: 73, tall: true }, { x: 4300, y: 2500, r: 520, n: 7, seed: 79, tall: true }, { x: 4600, y: 700, r: 460, n: 6, seed: 83, tall: true }, { x: 7000, y: 1700, r: 620, n: 8, seed: 89, tall: true }, { x: 9200, y: 2800, r: 520, n: 7, seed: 97, tall: true }, { x: 9500, y: 800, r: 460, n: 5, seed: 101, tall: true }] },
  allies: [["Raptor", 1500, 1650, { wait: true }], ["Raptor", 1500, 1950, { wait: true }]],
  encounters: [
    { id: "e1", name: "GROUND FIRE", at: { x: 2100, y: 1800 }, r: 900, checkpoint: true, waves: [
      [["Turret", 2900, 1250], ["Turret", 2900, 2350], ["Raptor", 3300, 1600], ["Raptor", 3300, 2000]], [["Turret", 3500, 1800], ["Raptor", 3600, 1300], ["Raptor", 3600, 2300], ["Sprite", 3300, 1000], ["Sprite", 3300, 2600]] ] },
    { id: "e2", name: "CLOUD LINE", at: { x: 4700, y: 1700 }, r: 1000, checkpoint: true, waves: [
      [["Rouge", 5700, 1400], ["Rouge", 5700, 2100], ["Turret", 5500, 1750]], [["Corsair", 6100, 1800], ["Sprite", 5900, 1200], ["Sprite", 5900, 1500], ["Sprite", 5900, 2300], ["Sprite", 5900, 2600]] ] },
    // V1.38: three bombers, and they are not looking at you
    { id: "bomb", job: "bombers", name: "THREE BOMBERS", after: "e2", at: { x: 5300, y: 1800 }, r: 900, checkpoint: true, town: [5000, 1800], when: [760], waves: [[["Corsair", 7300, 1150, { name: "BOMBER 1" }], ["Corsair", 7750, 1800, { name: "BOMBER 2" }], ["Corsair", 7300, 2450, { name: "BOMBER 3" }]], [["Raptor", 7200, 1500], ["Raptor", 7200, 2100]]] },
    { id: "e3", name: "THE BATTERY", after: "bomb", at: { x: 7400, y: 1800 }, r: 1000, checkpoint: true, waves: [
      [["Turret", 8300, 1200], ["Turret", 8500, 1600], ["Turret", 8500, 2000], ["Turret", 8300, 2400], ["Healer", 8900, 1800]], [["Corsair", 8900, 1300], ["Raptor", 8900, 1700], ["Raptor", 8900, 2100], ["Raptor", 8900, 2400]] ] },
    { id: "boss", name: "STORM EYE", boss: true, at: { x: 10100, y: 1800 }, r: 1000, checkpoint: false, waves: [
      [["Prometheus", 11200, 1800, { boss: true, name: "STORM EYE", hp: 1.9 }], ["Turret", 10700, 1100], ["Turret", 10700, 2500]], [["Raptor", 11400, 1300], ["Raptor", 11400, 2300], ["Rouge", 11600, 1800]] ], rush: 2 },
  ],
  time:  { S: 14700, A: 18900, B: 24300, C: 32100 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 14000, A: 9500, B: 6000, C: 2500 },
};
