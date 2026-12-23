// levels/l20.js - THE SUN EATER, part three: THE LAST ONE OUT (V1.35.0), the end of Act 2. Everybody jumps. The true Dreadnaught closes the way out before you can.
// Not the one that chased you in Bone Throne: this one can be hurt, and it is all of dread.js.
//   jump: [[frame, name], ...] who leaves and when      gate: the way out, until it is not
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l20 = {
  id: "l20", outro: "last_out", act: 2, name: "THE LAST ONE OUT", kind: "linear", system: "Sable", heat: 1.5, bite: 1.35, order: 20, talk: true, first: "Vengeance", arena: true,
  eater: { x: 3700, y: 1700, par: 0.06, w: 1250, dying: true },
  brief: "It is burning. Everybody jump. Everybody.",
  world: { w: 7400, h: 4600 }, start: { x: 1100, y: 2300 }, exit: { x: 3700, y: 2300, r: 1 }, gate: [2600, 2300],
  allies: [["Bulwark", 900, 1500, { name: "MERCY", stay: [1000, 1500, 60] }], ["Tempest", 900, 3100, { name: "SECOND WIND", board: false, stay: [1000, 3100, 60] }], ["Raptor", 1300, 1900, { name: "HAMMER" }], ["Raptor", 1300, 2700, { name: "TONGS" }], ["Falcon", 1500, 2300, { name: "COMET THREE" }]],
  jump: [[330, "COMET THREE"], [420, "TONGS"], [500, "HAMMER"], [600, "SECOND WIND"], [690, "MERCY"]],
  env: { bg: "#0b0503", sky: { bg: "#0d0604", c1: "#b4481a", c2: "#3a1626", k: 0.65 }, rock: "bone", nebula: [{ x: 3700, y: 2100, r: 2600, c: "255,120,40", a: 0.16, par: 0.08 }], planets: [],
    fields: [{ x: 1600, y: 900, r: 420, n: 6, seed: 901, hot: 0.6 }, { x: 5800, y: 900, r: 420, n: 6, seed: 907, hot: 0.6 }, { x: 1700, y: 3800, r: 420, n: 6, seed: 911, hot: 0.6 }, { x: 5700, y: 3800, r: 420, n: 6, seed: 919, hot: 0.6 }, { x: 3700, y: 3900, r: 360, n: 4, seed: 929 }] },
  encounters: [
    { id: "alone", name: "", act: true, at: { x: 0, y: 0 }, r: 1 },
    { id: "boss", name: "THE DREADNAUGHT", boss: true, after: "alone", at: { x: 3700, y: 2300 }, r: 9000, checkpoint: false, spawns: [["Dreadnaught", 3950, 2300, { boss: true, name: "THE TRUE DREADNAUGHT", hp: 1.4 }]] },
  ],
  events: [{ id: "alone", when: { after: 760 }, steps: [{ bars: true }, { music: "travel" }, { move: "player", to: [2230, 2300], t: 60, go: true }, { cam: [2500, 2300], zoom: 1.0, t: 60 }, { say: "Vengeance, you're the last one. Go, go, go!", who: "COMMAND" }, { say: "Right behind you.", who: "GALIANT" }, { sound: "roar" }, { shake: 9 }, { cam: [2920, 2300], zoom: 0.42, t: 40 }, { act: "noway" }, { wait: 70 }, { say: "...Command?", who: "GALIANT" }, { wait: 30 }, { say: "They jumped. They all jumped.", who: "GALIANT" }, { say: "Okay. You and me, then. You owe me four haulers.", who: "GALIANT" }, { cam: "player", t: 40 }, { act: "fight" }, { bars: false }] }],
  time: { S: 15000, A: 20400, B: 28200, C: 37800 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 16000, A: 11000, B: 6500, C: 2800 },
};
