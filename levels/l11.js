// levels/l11.js - QUIET PATROL (V1.34.0), mission 1 of Act 2. Across the border, alone. Listening posts look around in cones: be seen for too long and they call for help (act2.js).
//   set: { _post: { a: where it looks, sw: how far it swings, R: how far it sees, f: where in the swing it starts } }     _nap: asleep until the alarm or a shot     alarm: who comes then
window.GH_LEVELS = window.GH_LEVELS || {};
(() => { const P = (a, sw, R, f) => ({ set: { _post: { a, sw, R, f } } }), Z = { set: { _nap: true } };
GH_LEVELS.l11 = {
  id: "l11", intro: "quiet_in", outro: "quiet_out", act: 2, name: "QUIET PATROL", kind: "linear", system: "Sable", heat: 1.35, bite: 1.4, order: 11, talk: true,
  brief: "Across the border, alone. The posts out there listen. If one sees you for too long, it calls everybody.",
  world: { w: 15200, h: 3600 }, start: { x: 600, y: 1800 }, exit: { x: 14600, y: 1800, r: 150 },
  env: { bg: "#070509", sky: { bg: "#080610", c1: "#5a2c1c", c2: "#2a2250", k: 0.5 }, rock: "rust",
    nebula: [{ x: 3800, y: 1500, r: 2000, c: "230,110,50", a: 0.12, par: 0.08 }, { x: 11200, y: 2100, r: 2100, c: "120,70,200", a: 0.12, par: 0.08 }],
    planets: [{ x: 7600, y: 2900, r: 820, c1: "#b4795a", c2: "#3a1f1c", c3: "#ffcf9a", kind: "gas", par: 0.13, seed: 91, ring: true, ringC: "#d8b08a" }, { x: 2100, y: 700, r: 260, c1: "#9aa6b8", c2: "#343c4c", c3: "#dfe6f0", kind: "rock", par: 0.18, seed: 17 }],
    fields: [{ x: 2500, y: 1800, r: 620, n: 12, seed: 201 }, { x: 4600, y: 1150, r: 520, n: 9, seed: 207 }, { x: 5200, y: 2600, r: 600, n: 12, seed: 211 }, { x: 7600, y: 1500, r: 640, n: 13, seed: 219 }, { x: 9800, y: 2400, r: 640, n: 13, seed: 223 }, { x: 10800, y: 1000, r: 560, n: 10, seed: 229 }] },
  encounters: [
    { id: "e1", name: "THE FIRST POST", at: { x: 2100, y: 1800 }, r: 700, checkpoint: true, spawns: [["Turret", 3300, 1800, P(3.14, 0.9, 700, 0)], ["Raptor", 3500, 1350, Z], ["Raptor", 3550, 2250, Z], ["Sprite", 3700, 1800, Z]], alarm: [["Rouge", 4300, 1300], ["Raptor", 4300, 2300], ["Sprite", 4200, 1800], ["Sprite", 4400, 1800]] },
    { id: "e2", name: "TWO MORE", after: "e1", at: { x: 5200, y: 1800 }, r: 750, checkpoint: true, spawns: [["Turret", 6100, 1200, P(2.6, 0.8, 680, 1)], ["Turret", 6300, 2350, P(3.6, 0.8, 680, 3)], ["Rouge", 6700, 1800, Z], ["Raptor", 6500, 950, Z], ["Raptor", 6600, 2650, Z]], alarm: [["Corsair", 7600, 1800], ["Raptor", 7400, 1100], ["Raptor", 7400, 2500], ["Sprite", 4400, 1300], ["Sprite", 4400, 2300]] },
    { id: "e3", name: "THE ROAD", after: "e2", at: { x: 8400, y: 1900 }, r: 800, checkpoint: true, spawns: [["Turret", 9300, 1300, P(3.14, 1.1, 640, 0)], ["Turret", 9900, 1900, P(3.14, 1.3, 760, 2)], ["Turret", 9300, 2500, P(3.14, 1.1, 640, 4)], ["Corsair", 10300, 1500, Z], ["Healer", 10500, 2100, Z], ["Raptor", 10100, 2600, Z]], alarm: [["Rouge", 11200, 1200], ["Rouge", 11200, 2500], ["Raptor", 11000, 1800], ["Sprite", 7600, 1500], ["Sprite", 7600, 2300], ["Sprite", 7700, 1900]] },
    { id: "boss", name: "THE LONG EAR", boss: true, after: "e3", at: { x: 12400, y: 1800 }, r: 800, checkpoint: false, waves: [
      [["Bulwark", 13500, 1800, { boss: true, name: "THE LONG EAR", hp: 2.7, size: 1.35 }], ["Turret", 13100, 1050], ["Turret", 13100, 2550]], [["Rouge", 13900, 1300], ["Rouge", 13900, 2300], ["Sprite", 12000, 1500], ["Sprite", 12000, 2100]] ], rush: 1 },
  ],
  time: { S: 10800, A: 14400, B: 19800, C: 27000 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 14000, A: 9500, B: 5500, C: 2400 },
}; })();
