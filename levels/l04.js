// levels/l04.js - Kestrel 6 (R9, V1.13.3). You climb instead of crossing: the ring's rocks stream past from the side. A Tempest is parked on the way.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l04 = {
  id: "l04", intro: "shadow_in", outro: "shadow_out", act: 1, name: "LONG SHADOW", kind: "linear", system: "Kestrel", heat: 1.45, bite: 1.5, order: 9,
  brief: "Straight up through the ring. Three lines hold the sun. Cut them, then break what made them. There is an empty Tempest on the way.",
  world: { w: 4400, h: 14100 }, start: { x: 2200, y: 13600 }, exit: { x: 2200, y: 520, r: 150 },
  env: {
    bg: "#07060c", sky: { bg: "#08070f", c1: "#785a32", c2: "#463282", k: 0.5 }, rock: "rust",
    nebula: [{ x: 1500, y: 9900, r: 1700, c: "220,170,90", a: 0.10, par: 0.08 }, { x: 2900, y: 4700, r: 1700, c: "120,90,220", a: 0.12, par: 0.09 }],
    planets: [{ x: 2700, y: 6700, r: 1000, c1: "#e2c48a", c2: "#6a4a2a", c3: "#fff0cc", kind: "gas", par: 0.13, ring: true, ringC: "#f0dcb0", seed: 21 }],
    fields: [{ x: 2200, y: 11900, r: 900, n: 13, seed: 7, drift: [1.6, 0.2] }, { x: 2200, y: 9800, r: 900, n: 14, seed: 16, drift: [-2.0, 0.1], hot: 0.2 }, { x: 2200, y: 7600, r: 900, n: 14, seed: 29, drift: [2.3, -0.1] }, { x: 2200, y: 2900, r: 900, n: 12, seed: 35, drift: [-1.6, 0.2], hot: 0.25 }],
  },
  allies: [["Tempest", 2700, 3850, { wait: true, board: true }]],
  encounters: [
    { id: "e1", name: "OUTRIDERS", at: { x: 2200, y: 12300 }, r: 950, checkpoint: true, waves: [
      [["Raptor", 1700, 11300], ["Raptor", 2200, 11200], ["Raptor", 2700, 11300]], [["Raptor", 1500, 11100], ["Raptor", 2900, 11100], ["Rouge", 2200, 11000]] ] },
    { id: "e2", name: "CROSSFIRE", at: { x: 2200, y: 10200 }, r: 1000, checkpoint: true, waves: [
      [["Corsair", 1500, 9200], ["Sprite", 2300, 9300], ["Sprite", 2600, 9300], ["Sprite", 2000, 9300]], [["Corsair", 2900, 9100], ["Raptor", 1600, 9000], ["Raptor", 2200, 9000]] ] },
    { id: "e3", name: "RING GUARD", at: { x: 2200, y: 8000 }, r: 1000, checkpoint: true, waves: [
      [["Rouge", 1600, 7000], ["Rouge", 2800, 7000], ["Bulwark", 2200, 6900]], [["Healer", 2200, 6500], ["Corsair", 1600, 6700], ["Raptor", 2900, 6700]] ] },
    { id: "lines", job: "lines", name: "THE LINES", after: "e3", at: { x: 2200, y: 6150 }, r: 820, checkpoint: true, waves: [
      [["Turret", 760, 5700, { hp: 2 }], ["Turret", 3640, 5700, { hp: 2 }], ["Turret", 900, 5080, { hp: 2.4 }], ["Turret", 3500, 5080, { hp: 2.4 }], ["Turret", 760, 4460, { hp: 2.8 }], ["Turret", 3640, 4460, { hp: 2.8 }]],
      [["Raptor", 1500, 4900], ["Raptor", 2900, 4900], ["Sprite", 2200, 4800], ["Sprite", 1900, 4800], ["Sprite", 2500, 4800]], [["Corsair", 2200, 3900], ["Sprite", 1500, 4100], ["Sprite", 2900, 4100]], [["Rouge", 1500, 3700], ["Rouge", 2900, 3700], ["Raptor", 2200, 3600]] ] },
    { id: "boss", name: "THE DOMINION", boss: true, at: { x: 2200, y: 2700 }, r: 1050, checkpoint: false, waves: [
      [["Dominion", 2200, 1500, { boss: true, name: "DOMINION" }], ["Raptor", 1500, 1700], ["Raptor", 2900, 1700]], [["Healer", 2200, 900], ["Rouge", 1500, 1100], ["Rouge", 2900, 1100]] ], rush: 1 },
  ],
  time:  { S: 16200, A: 20700, B: 27000, C: 35400 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 22500, A: 15500, B: 9500, C: 4000 },
};
