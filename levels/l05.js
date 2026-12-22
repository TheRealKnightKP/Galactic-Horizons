// levels/l05.js - Kestrel 7, the end of the first system (R9, V1.13.3). Two short fights and then the Dreadnaught in an open arena.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l05 = {
  id: "l05", name: "BONE THRONE", kind: "linear", system: "Kestrel", heat: 1.35, order: 7,
  brief: "The Dreadnaught. Take it apart: arms, ribs, pods, skull. What is gone cannot hit you.",
  world: { w: 9000, h: 4800 }, start: { x: 500, y: 2400 }, exit: { x: 8450, y: 2400, r: 150 },
  env: {
    bg: "#0a0406", sky: { bg: "#0b0508", c1: "#821828", c2: "#461e5a", k: 0.5 }, rock: "bone",
    nebula: [{ x: 5600, y: 2400, r: 2200, c: "200,30,50", a: 0.16, par: 0.08 }],
    planets: [{ x: 5900, y: 1700, r: 700, c1: "#c86a5a", c2: "#3a0f16", c3: "#ffd8b0", kind: "gas", par: 0.12, seed: 40 }],
    fields: [{ x: 1700, y: 1700, r: 520, n: 10, seed: 3 }, { x: 2900, y: 3100, r: 560, n: 11, seed: 13, hot: 0.3 }, { x: 5000, y: 900, r: 420, n: 5, seed: 23, hot: 0.4 }, { x: 5000, y: 3900, r: 420, n: 5, seed: 47, hot: 0.4 }, { x: 7300, y: 1000, r: 420, n: 5, seed: 53, crystal: 0.6 }, { x: 7300, y: 3800, r: 420, n: 5, seed: 61, crystal: 0.6 }],
  },
  allies: [["Supernova", 3700, 2050, { wait: true }], ["Medic", 3700, 2750, { wait: true }]],
  encounters: [
    { id: "e1", name: "HONOR GUARD", at: { x: 1600, y: 2400 }, r: 900, checkpoint: true, waves: [
      [["Rouge", 2600, 2100], ["Rouge", 2600, 2700], ["Raptor", 2500, 2400]], [["Corsair", 2800, 2400], ["Raptor", 2700, 1900], ["Raptor", 2700, 2900], ["Sprite", 1000, 2400]] ] },
    { id: "boss", name: "THE DREADNAUGHT", boss: true, at: { x: 4600, y: 2400 }, r: 900, checkpoint: false, waves: [
      [["Dreadnaught", 6300, 2400, { boss: true, name: "DREADNAUGHT" }]] ] },
  ],
  // PLACEHOLDER event: it shows what events.js can do. Franco writes the words and decides what really happens here.
  events: [
    { id: "boss_intro", when: { wake: "boss" }, unless: "seen_dread", steps: [
      { bars: true }, { cam: [6300, 2400], zoom: 0.62, t: 80 }, { sound: "roar" }, { shake: 7 }, { say: "[ placeholder line. Franco writes this one. ]", who: "[ NAME ]" }, { cam: "player", t: 50 }, { bars: false }, { flag: "seen_dread" }] },
    { id: "last_phase", when: { hull: ["boss", 0.33] }, steps: [{ ally: [["Falcon", 5200, 1500], ["Falcon", 5200, 3300]] }, { say: "[ placeholder: two friends arrive ]", who: "[ NAME ]", t: 170 }] },
  ],
  time:  { S: 11400, A: 15600, B: 21600, C: 30000 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 12000, A: 8000, B: 5000, C: 2200 },
};
