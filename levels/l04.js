// levels/l04.js - Kestrel 6 (R9, V1.13.3). You climb instead of crossing: the ring's rocks stream past from the side. A Tempest is parked on the way.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l04 = {
  id: "l04", intro: "shadow_in", outro: "shadow_out", act: 1, name: "LONG SHADOW", kind: "linear", system: "Kestrel", heat: 1.45, bite: 1.5, order: 9,
  brief: "Straight up through the ring. The rocks move. There is an empty Tempest on the way, take it.",
  world: { w: 4400, h: 11500 }, start: { x: 2200, y: 11000 }, exit: { x: 2200, y: 520, r: 150 },
  env: {
    bg: "#07060c", sky: { bg: "#08070f", c1: "#785a32", c2: "#463282", k: 0.5 }, rock: "rust",
    nebula: [{ x: 1500, y: 8600, r: 1700, c: "220,170,90", a: 0.10, par: 0.08 }, { x: 2900, y: 3400, r: 1700, c: "120,90,220", a: 0.12, par: 0.09 }],
    planets: [{ x: 2700, y: 5400, r: 1000, c1: "#e2c48a", c2: "#6a4a2a", c3: "#fff0cc", kind: "gas", par: 0.13, ring: true, ringC: "#f0dcb0", seed: 21 }],
    fields: [{ x: 2200, y: 9300, r: 900, n: 13, seed: 7, drift: [1.6, 0.2] }, { x: 2200, y: 7200, r: 900, n: 14, seed: 16, drift: [-2.0, 0.1], hot: 0.2 }, { x: 2200, y: 5000, r: 900, n: 14, seed: 29, drift: [2.3, -0.1] }, { x: 2200, y: 2900, r: 900, n: 12, seed: 35, drift: [-1.6, 0.2], hot: 0.25 }],
  },
  allies: [["Tempest", 2700, 4100, { wait: true, board: true }]],
  encounters: [
    { id: "e1", name: "OUTRIDERS", at: { x: 2200, y: 9700 }, r: 950, checkpoint: true, waves: [
      [["Raptor", 1700, 8700], ["Raptor", 2200, 8600], ["Raptor", 2700, 8700]], [["Raptor", 1500, 8500], ["Raptor", 2900, 8500], ["Rouge", 2200, 8400]] ] },
    { id: "e2", name: "CROSSFIRE", at: { x: 2200, y: 7600 }, r: 1000, checkpoint: true, waves: [
      [["Corsair", 1500, 6600], ["Sprite", 2300, 6700], ["Sprite", 2600, 6700], ["Sprite", 2000, 6700]], [["Corsair", 2900, 6500], ["Raptor", 1600, 6400], ["Raptor", 2200, 6400]] ] },
    { id: "e3", name: "RING GUARD", at: { x: 2200, y: 5400 }, r: 1000, checkpoint: true, waves: [
      [["Rouge", 1600, 4400], ["Rouge", 2800, 4400], ["Bulwark", 2200, 4300]], [["Healer", 2200, 3900], ["Corsair", 1600, 4100], ["Raptor", 2900, 4100]] ] },
    { id: "boss", name: "THE DOMINION", boss: true, at: { x: 2200, y: 2700 }, r: 1050, checkpoint: false, waves: [
      [["Dominion", 2200, 1500, { boss: true, name: "DOMINION" }], ["Raptor", 1500, 1700], ["Raptor", 2900, 1700]], [["Healer", 2200, 900], ["Rouge", 1500, 1100], ["Rouge", 2900, 1100]] ], rush: 1 },
  ],
  time:  { S: 13200, A: 17400, B: 23400, C: 31200 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 20000, A: 14000, B: 8500, C: 3500 },
};
