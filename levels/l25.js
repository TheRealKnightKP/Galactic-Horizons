// levels/l25.js - the end of the first half of Act 3 (V1.44.0). The name is a lie until you have seen it. Everything that happens here is in sun.js, the way out is in tunnel.js.
//   sun: { look: where you see it, ship: where the ship waits, at: the middle of the fight, nine: pieces of the Sun Eater [x, y, size, from, to (angles), turned] }
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l25 = {
  id: "l25", intro: "nine_in", outro: "nine_out", act: 3, get name() { return A2.story("sun") ? "THE SUN LOOKED BACK" : "SUN EATER NINE"; }, kind: "linear", system: "Vesper", heat: 1.45, bite: 1.45, order: 25, talk: true, first: "Vengeance", arena: true, uses: ["Husk", "Weeper", "Grasper", "Leech", "Knot"],
  brief: "The ninth machine, right next to the sun. Find it. Command sent something ahead of you, just in case.",
  world: { w: 12000, h: 3400 }, start: { x: 500, y: 1700 }, exit: { x: 11800, y: 1700, r: 10 },
  sun: { look: 4300, ship: [7300, 1700], at: [9300, 1700], nine: [[2900, 1100, 1500, -0.5, 1.1, 0.4], [4100, 2500, 1300, 1.3, 2.5, -0.6], [5200, 900, 1200, 2.7, 3.7, 0.9], [3300, 2900, 900, 4.0, 4.7, 0.2]] },
  env: { bg: "#0a0406", sky: { bg: "#0c0508", c1: "#5a1218", c2: "#3a0e2a", k: 0.8 }, nebula: [{ x: 5200, y: 1200, r: 1500, c: "150,24,20", a: 0.28, par: 0.2 }], planets: [], rock: "ember", fields: [{ x: 2300, y: 900, r: 420, n: 7, seed: 307 }, { x: 2600, y: 2700, r: 460, n: 7, seed: 311 }, { x: 5600, y: 2500, r: 480, n: 7, seed: 313 }] },
  encounters: [
    { id: "e1", name: "", at: { x: 2300, y: 1700 }, r: 760, checkpoint: true, waves: [
      [["Husk", 3100, 1400], ["Husk", 3100, 1700], ["Husk", 3100, 2000], ["Weeper", 3400, 1500], ["Weeper", 3400, 1950]], [["Grasper", 3600, 1500], ["Grasper", 3600, 1950], ["Leech", 3300, 1600], ["Leech", 3300, 1800], ["Husk", 3500, 1300], ["Husk", 3500, 2150]] ], rush: 1 },
    { id: "fly", act: true }, { id: "p1", act: true }, { id: "p2", act: true }, { id: "p3", act: true }, { id: "p4", act: true }, { id: "out", act: true },
  ],
  events: [
    { id: "look", when: { near: [4500, 1700, 420] }, steps: [{ bars: true }, { cam: [4700, 1700], zoom: 0.92, t: 60, go: true }, { say: "Command. I found Nine.", who: "GALIANT" }, { say: "Condition?", who: "COMMAND" }, { say: "Eaten.", who: "GALIANT" }, { act: "turn" }, { wait: 40 }, { say: "...Command, why is the sun moving?", who: "GALIANT", go: true, t: 100 }, { wait: 260 }, { bars: false }] },
  ],
  time: { S: 25200, A: 32400, B: 43200, C: 57600 }, kills: { S: 0.90, A: 0.80, B: 0.60, C: 0.40 }, style: { S: 16000, A: 11000, B: 6500, C: 2800 },
};
