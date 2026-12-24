// levels/l03.js - Kestrel 3 (R9, V1.13.3). Ice and crystals. Walls and medics: learn to go round, over or through. A crystal bends a hitscan like a ball does.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l03 = {
  id: "l03", intro: "reef_in", outro: "reef_out", act: 1, name: "GLASS REEF", kind: "linear", system: "Kestrel", heat: 1.3, bite: 1.4, order: 6,
  brief: "Crystals bend your shots, medics mend their friends, and the moon this came from is still falling apart.",
  world: { w: 15700, h: 3600 }, start: { x: 500, y: 1800 }, exit: { x: 15150, y: 1800, r: 150 },
  env: {
    bg: "#030810", sky: { bg: "#040a14", c1: "#2878aa", c2: "#3c46aa", k: 0.5 }, rock: "ice",
    nebula: [{ x: 3000, y: 1700, r: 1700, c: "70,170,220", a: 0.13, par: 0.08 }, { x: 8800, y: 1500, r: 1700, c: "110,90,220", a: 0.12, par: 0.09 }],
    planets: [{ x: 8200, y: 2100, r: 820, c1: "#a8d8f0", c2: "#3a6a94", c3: "#f2fbff", kind: "ice", par: 0.15, ring: true, ringC: "#cfeaff", seed: 12 }, { x: 2300, y: 900, r: 260, c1: "#8fa0c8", c2: "#262f55", kind: "gas", par: 0.2, seed: 3 }],
    fields: [{ x: 1900, y: 1300, r: 560, n: 14, seed: 6, crystal: 0.4 }, { x: 3700, y: 2300, r: 600, n: 15, seed: 14, crystal: 0.35 }, { x: 5500, y: 1300, r: 680, n: 18, seed: 22, crystal: 0.4 }, { x: 11600, y: 2300, r: 640, n: 16, seed: 31, crystal: 0.35 }, { x: 13500, y: 1500, r: 640, n: 14, seed: 44, crystal: 0.45 }],
  },
  allies: [["Medic", 5000, 1800, { wait: true }]],
  encounters: [
    { id: "e1", name: "FIRST FROST", at: { x: 2100, y: 1800 }, r: 950, checkpoint: true, waves: [
      [["Raptor", 3100, 1500], ["Raptor", 3100, 2100], ["Rouge", 3300, 1800]], [["Sprite", 3300, 1300], ["Sprite", 3300, 2300], ["Sprite", 1500, 1500], ["Raptor", 3400, 1800]] ] },
    { id: "e2", name: "THE WALL", at: { x: 4400, y: 1800 }, r: 1000, checkpoint: true, waves: [
      [["Bulwark", 5400, 1800], ["Rouge", 5700, 1600], ["Rouge", 5700, 2000]], [["Sprite", 5600, 1200], ["Sprite", 5600, 2400], ["Sprite", 3700, 1500], ["Sprite", 3700, 2100]] ] },
    // V1.38: what is left of the moon
    { id: "fall", job: "fall", name: "THE FALLING MOON", after: "e2", at: { x: 6300, y: 1800 }, r: 700, checkpoint: true, to: 10100, when: [0.3, 0.62], waves: [[["Raptor", 8600, 1300], ["Raptor", 8600, 2300], ["Sprite", 8500, 1800]], [["Rouge", 9900, 1400], ["Rouge", 9900, 2200], ["Raptor", 9800, 1800]]] },
    { id: "e3", name: "FIELD MEDIC", at: { x: 10800, y: 1800 }, r: 1000, checkpoint: true, waves: [
      [["Healer", 12100, 1800], ["Corsair", 11800, 1400], ["Corsair", 11800, 2200]], [["Raptor", 12100, 1300], ["Raptor", 12100, 2300], ["Raptor", 10100, 1800]] ] },
    { id: "boss", name: "GATEKEEPERS", boss: true, at: { x: 13100, y: 1800 }, r: 1050, checkpoint: false, waves: [
      [["Bulwark", 14200, 1450, { boss: true, name: "GATEKEEPER", hp: 1.8 }], ["Bulwark", 14200, 2150, { boss: true, name: "GATEKEEPER", hp: 1.8 }], ["Healer", 14600, 1800]], [["Corsair", 14700, 1300], ["Rouge", 14700, 2300], ["Sprite", 13000, 1400], ["Sprite", 13000, 2200]] ], rush: 2 },
  ],
  // something passes under you. You will meet it
  events: [{ id: "under", when: { clear: "e3" }, steps: [{ wait: 70 }, { shade: { from: [9800, 3400], to: [14400, 500], t: 640, size: 1050 } }, { shake: 3 }] }],
  time:  { S: 13500, A: 17700, B: 23100, C: 30900 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 16000, A: 11000, B: 6500, C: 2800 },
};
