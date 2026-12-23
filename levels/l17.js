// levels/l17.js - THE BONE ROAD (V1.35.0), mission 7 of Act 2. The convoys run for the end of their stretch and you have to catch them (eater.js).
//   set: { _run: x }  a tanker that gets there is gone, and it counts as one you did not kill
window.GH_LEVELS = window.GH_LEVELS || {};
(() => { const K = (run, v) => ({ set: { _run: run, _v: v } });
GH_LEVELS.l17 = {
  id: "l17", intro: "road_in", outro: "road_out", act: 2, name: "THE BONE ROAD", kind: "linear", system: "Sable", heat: 1.5, bite: 1.45, order: 17, talk: true, first: "Vengeance", eater: {},
  brief: "Convoys full of stolen sunlight, and they do not stop for anybody. One tanker goes up and takes the next one with it.",
  world: { w: 21000, h: 3600 }, start: { x: 600, y: 1800 }, exit: { x: 20300, y: 1800, r: 170 },
  env: { bg: "#0a0604", sky: { bg: "#0b0705", c1: "#9a5a1c", c2: "#4a1c30", k: 0.55 }, rock: "bone",
    nebula: [{ x: 5000, y: 1500, r: 2400, c: "255,160,60", a: 0.12, par: 0.08 }, { x: 15500, y: 2100, r: 2400, c: "230,80,60", a: 0.13, par: 0.08 }],
    planets: [{ x: 8200, y: 800, r: 420, c1: "#d8b48a", c2: "#4a2a1c", c3: "#fff0d0", kind: "rock", par: 0.15, seed: 71 }, { x: 16200, y: 2900, r: 760, c1: "#c8744a", c2: "#3c1614", c3: "#ffd8a0", kind: "gas", par: 0.12, seed: 73, ring: true, ringC: "#e8c890" }],
    fields: [{ x: 3400, y: 700, r: 460, n: 8, seed: 701 }, { x: 5600, y: 2900, r: 480, n: 8, seed: 709 }, { x: 9400, y: 800, r: 480, n: 8, seed: 719 }, { x: 12000, y: 2900, r: 500, n: 9, seed: 727 }, { x: 15000, y: 800, r: 480, n: 8, seed: 733 }] },
  encounters: [
    { id: "e1", name: "A CONVOY", at: { x: 1200, y: 1800 }, r: 900, checkpoint: true, spawns: [["Tanker", 2300, 1500, K(8600, 3.0)], ["Tanker", 2800, 2100, K(8600, 3.0)], ["Tanker", 3200, 1600, K(8600, 3.0)], ["Raptor", 2500, 1100], ["Raptor", 2500, 2500], ["Sprite", 2900, 1850], ["Sprite", 2600, 1850]] },
    { id: "e2", name: "A BIGGER ONE", after: "e1", at: { x: 7000, y: 1800 }, r: 1100, checkpoint: true, waves: [[["Tanker", 8300, 1300, K(14600, 3.2)], ["Tanker", 8800, 1450, K(14600, 3.2)], ["Tanker", 8400, 2300, K(14600, 3.2)], ["Tanker", 8900, 2150, K(14600, 3.2)], ["Rouge", 8300, 1800], ["Rouge", 8000, 1000], ["Raptor", 8000, 2600]], [["Corsair", 11600, 1800], ["Raptor", 11200, 1200], ["Raptor", 11200, 2400], ["Sprite", 11000, 1700]]], rush: 3 },
    { id: "e3", name: "THE LAST OF THEM", after: "e2", at: { x: 12200, y: 1800 }, r: 1200, checkpoint: true, spawns: [["Tanker", 13500, 1200, K(19400, 3.3)], ["Tanker", 13900, 1500, K(19400, 3.3)], ["Tanker", 14300, 1800, K(19400, 3.3)], ["Tanker", 13900, 2100, K(19400, 3.3)], ["Tanker", 13500, 2400, K(19400, 3.3)], ["Bulwark", 13100, 1800], ["Rouge", 13400, 900], ["Rouge", 13400, 2700]] },
    { id: "boss", name: "THE SHEPHERD", boss: true, after: "e3", at: { x: 17300, y: 1800 }, r: 1100, checkpoint: false, waves: [
      [["Prometheus", 18600, 1800, { boss: true, name: "THE SHEPHERD", hp: 1.05 }], ["Tanker", 18000, 1000, K(0, 0.25)], ["Tanker", 18000, 2600, K(0, 0.25)]], [["Raptor", 19000, 1200], ["Raptor", 19000, 2400], ["Tanker", 17600, 1300, K(0, 0.25)], ["Tanker", 17600, 2300, K(0, 0.25)]] ], rush: 1 },
  ],
  time: { S: 13800, A: 18000, B: 24000, C: 32400 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 20000, A: 14000, B: 8500, C: 3500 },
}; })();
