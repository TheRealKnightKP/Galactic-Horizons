// levels/l15.js - SHADOW BADGER (V1.34.0), mission 5, the middle of Act 2. One fight. He flies with rival.js (what you do, he does), what is his own is in act2.js:
// his Crossfire, the moment he does not shoot, and the end: the grey button lights up once, and you have to press it.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l15 = {
  id: "l15", intro: "shadowb_in", outro: "shadowb_out", act: 2, name: "SHADOW BADGER", kind: "linear", system: "Sable", heat: 1, bite: 1.15, order: 15, talk: true, arena: true, alone: true,
  brief: "Something out there flies like a Warden. It has a white stripe.",
  world: { w: 3400, h: 2300 }, start: { x: 700, y: 1150 }, exit: { x: 1700, y: 1150, r: 1 },
  env: { bg: "#06040a", sky: { bg: "#07050c", c1: "#2a1450", c2: "#123c2c", k: 0.5 }, nebula: [{ x: 1700, y: 1100, r: 1700, c: "110,50,190", a: 0.16, par: 0.1 }, { x: 2700, y: 1700, r: 900, c: "60,200,120", a: 0.06, par: 0.14 }],
    planets: [{ x: 2100, y: 1500, r: 720, dim: 0.42, c1: "#8a8494", c2: "#221c2e", c3: "#cfc8da", kind: "rock", par: 0.16, seed: 29 }],
    fields: [{ x: 1700, y: 380, r: 300, n: 4, seed: 501 }, { x: 2700, y: 1850, r: 300, n: 4, seed: 509 }, { x: 900, y: 1950, r: 260, n: 3, seed: 521 }] },
  encounters: [{ id: "boss", name: "", boss: true, at: { x: 1700, y: 1150 }, r: 9000, spawns: [["Echo", 2600, 1150, { boss: true }]] }],
  time: { S: 10200, A: 14400, B: 20400, C: 28800 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 5200, A: 3700, B: 2300, C: 1100 },
};
