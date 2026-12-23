// levels/l18.js - THE SUN EATER, part one: the way in (V1.35.0). Three anchors hold up its shield, and everything the Harvesters have is between you and them (eater.js).
//   eater: { x, y, par, w, grow } where it hangs in the sky     shield: until the anchors are gone     lance: it fires across the battle, from the encounter `from` on
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l18 = {
  id: "l18", intro: "eat_in", outro: "eat_gap", act: 2, name: "THE SUN EATER", kind: "linear", system: "Sable", heat: 1.55, bite: 1.45, order: 18, talk: true, first: "Vengeance",
  eater: { x: 18200, y: 2000, par: 0.028, w: 470, grow: 1.1, shield: true, lance: true, from: "a1", until: "boss" },
  brief: "Every ship the Wardens have, and it is not enough. Break the three anchors that hold up its shield.",
  world: { w: 17800, h: 4200 }, start: { x: 700, y: 2100 }, exit: { x: 17100, y: 2100, r: 190 },
  env: { bg: "#080507", sky: { bg: "#09060a", c1: "#8a3a14", c2: "#2a2048", k: 0.55 }, rock: "bone",
    nebula: [{ x: 4000, y: 1900, r: 2400, c: "90,120,230", a: 0.10, par: 0.08 }, { x: 13500, y: 2200, r: 2700, c: "255,130,50", a: 0.16, par: 0.07 }], planets: [],
    fields: [{ x: 3000, y: 1100, r: 520, n: 9, seed: 801 }, { x: 3200, y: 3200, r: 520, n: 9, seed: 803 }, { x: 6900, y: 2100, r: 620, n: 12, seed: 807 }, { x: 10800, y: 1200, r: 560, n: 10, seed: 811, hot: 0.3 }, { x: 11200, y: 3200, r: 560, n: 10, seed: 813, hot: 0.3 }, { x: 14800, y: 2100, r: 480, n: 7, seed: 817 }] },
  allies: [["Bulwark", 500, 1500, { name: "MERCY", stay: [900, 1500, 60] }], ["Tempest", 500, 2700, { name: "SECOND WIND", board: false, stay: [900, 2700, 60] }], ["Raptor", 800, 1900, { name: "HAMMER" }], ["Falcon", 800, 2300, { name: "COMET THREE" }]],
  encounters: [
    { id: "e1", name: "THE FIRST LINE", at: { x: 1500, y: 2100 }, r: 900, checkpoint: true, waves: [[["Raptor", 2700, 1500], ["Raptor", 2700, 2700], ["Rouge", 2900, 2100], ["Sprite", 2500, 1800], ["Sprite", 2500, 2400], ["Sprite", 2600, 2100]], [["Corsair", 3300, 1600], ["Corsair", 3300, 2600], ["Raptor", 3000, 2100]]], rush: 1 },
    { id: "a1", name: "THE FIRST ANCHOR", anchor: true, after: "e1", at: { x: 4600, y: 2100 }, r: 1000, checkpoint: true, spawns: [["Anchor", 5700, 1500], ["Bulwark", 5500, 2100], ["Rouge", 5400, 1100], ["Rouge", 5900, 2000], ["Sprite", 5200, 1700], ["Sprite", 5200, 1400]] },
    { id: "a2", name: "THE SECOND ANCHOR", anchor: true, after: "a1", at: { x: 8300, y: 2100 }, r: 1000, checkpoint: true, waves: [[["Anchor", 9500, 2800], ["Prometheus", 9400, 2100, { hp: 0.6, name: "PROMETHEUS" }], ["Raptor", 9100, 2600], ["Raptor", 9100, 3100]], [["Healer", 9900, 2300], ["Rouge", 9800, 1500], ["Sprite", 9000, 2000], ["Sprite", 9000, 2400]]], rush: 2 },
    { id: "boss", name: "THE LAST ANCHOR", boss: true, anchor: true, after: "a2", at: { x: 12400, y: 2100 }, r: 1100, checkpoint: false, waves: [
      [["Anchor", 13900, 2100, { size: 1.2, hp: 1.3 }], ["Dominion", 13500, 2100, { boss: true, name: "THE GATEKEEPER" }], ["Rouge", 13300, 1400], ["Rouge", 13300, 2800]], [["Corsair", 14200, 1400], ["Corsair", 14200, 2800], ["Healer", 14400, 2100], ["Sprite", 13000, 1700], ["Sprite", 13000, 2500]] ], rush: 2 },
  ],
  time: { S: 16800, A: 21600, B: 28800, C: 38400 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 24000, A: 16500, B: 10000, C: 4200 },
};
