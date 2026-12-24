// levels/l01.js - the first handcrafted level (rework step R5, V1.12.5). Plain data, loaded before level.js.
// One file per level: world size, where you start, the exit gate, the environment (parallax layers and asteroid
// fields), the encounters in order, and the rank thresholds. Everything below is tuned by feel later.
//   encounter: { id, name, at: {x,y}, r (trigger radius), checkpoint, spawns: [[type, x, y, opts?]] }
//   stepping inside `r` of `at` wakes the encounter, spawning every ship at its authored place.
//   An encounter that is cleared saves a checkpoint (if `checkpoint`). The gate opens when all are cleared.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l01 = {
  id: "l01", intro: "belt_in", outro: "belt_out", act: 1, name: "THE BROKEN BELT", kind: "linear", system: "Kestrel", heat: 1.1, bite: 1.25, order: 4,
  brief: "Fly the length of the belt, clear the patrols, break the wall at the end, reach the gate.",
  world: { w: 12000, h: 3200 },
  start: { x: 500, y: 1600 },
  exit: { x: 11400, y: 1600, r: 150 },
  env: {
    bg: "#03060d",
    nebula: [   // x, y in parallax space, r, colour, par (0 = fixed to the screen, 1 = fixed to the world)
      { x: 2600, y: 1200, r: 1400, c: "90,60,200", a: 0.16, par: 0.08 },
      { x: 7400, y: 2000, r: 1700, c: "40,150,190", a: 0.13, par: 0.1 },
      { x: 10800, y: 1000, r: 1300, c: "200,70,120", a: 0.12, par: 0.07 },
    ],
    planets: [
      { x: 3200, y: 700, r: 520, c1: "#d79a5c", c2: "#5a3420", c3: "#f0cf9c", kind: "gas", par: 0.2, ring: false },
      { x: 9300, y: 2500, r: 760, c1: "#7fb4e0", c2: "#27486e", c3: "#dcecfa", kind: "ice", par: 0.16, ring: true },
    ],
    // asteroid fields: they stop bullets (yours too) and scrape you; a rock is a place to hide
    fields: [
      { x: 2000, y: 1250, r: 520, n: 14, seed: 11 },
      { x: 3600, y: 2100, r: 480, n: 12, seed: 23 },
      { x: 5300, y: 1000, r: 650, n: 18, seed: 37 },
      { x: 6600, y: 2300, r: 520, n: 13, seed: 41 },
      { x: 9000, y: 1000, r: 620, n: 16, seed: 59 },
    ],
  },
  // friends: "wait" ships are parked until you fly up to them
  allies: [["Wasp", 6050, 1500, { wait: true }]],
  encounters: [
    { id: "e1", name: "PICKETS", at: { x: 2300, y: 1600 }, r: 1000, checkpoint: true, spawns: [
      ["Raptor", 3300, 1450], ["Raptor", 3300, 1750], ["Raptor", 3500, 1600], ["Sprite", 3000, 1900] ] },
    { id: "e2", name: "PATROL", at: { x: 4600, y: 1500 }, r: 1000, checkpoint: true, spawns: [
      ["Rouge", 5700, 1500], ["Raptor", 5500, 1250], ["Raptor", 5500, 1750], ["Sprite", 5200, 1100], ["Sprite", 5200, 1900] ] },
    { id: "e3", name: "GUNSHIPS", at: { x: 6900, y: 1650 }, r: 1100, checkpoint: true, spawns: [
      ["Corsair", 8000, 1450], ["Rouge", 7800, 1850], ["Raptor", 7700, 1200], ["Raptor", 7700, 2100], ["Sprite", 7400, 1650] ] },
    { id: "e4", name: "TWO LANCES", at: { x: 8800, y: 1600 }, r: 1100, checkpoint: true, spawns: [
      ["Corsair", 9800, 1450], ["Corsair", 9800, 1900], ["Rouge", 9600, 1200], ["Raptor", 9300, 1600], ["Raptor", 9300, 1100], ["Sprite", 9100, 1000] ] },
    { id: "boss", name: "THE TOLL GATE", boss: true, at: { x: 10300, y: 1600 }, r: 900, checkpoint: false, waves: [
      [["Bulwark", 11000, 1600, { boss: true, name: "TOLLKEEPER", hp: 1.7, size: 1.15 }], ["Raptor", 10900, 1200], ["Raptor", 10900, 2000]], [["Rouge", 11200, 1100], ["Rouge", 11200, 2100], ["Sprite", 10100, 1300], ["Sprite", 10100, 1900]] ], rush: 1 },
  ],
  // best grade first. time is frames of run clock (lower is better), kills is a fraction, style is points earned.
  time:  { S: 10200, A: 14400, B: 19800, C: 27000 },
  kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 },
  style: { S: 16000, A: 11000, B: 6500, C: 2800 },
};
