// levels/l13.js - LAST CALL (V1.34.0), mission 3 of Act 2. Badger's signal gets weaker the closer you come (act2.js, trail). You are too late, whatever you do.
//   Then the four parts of his ship that they did not take. They are in the Vengeance later.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l13 = {
  id: "l13", intro: "call_in", outro: "call_out", act: 2, name: "LAST CALL", kind: "linear", system: "Sable", heat: 1.4, bite: 1.35, order: 13, talk: true,
  brief: "Comet Two is late, and its signal is still out there. Do not stop for anything.",
  world: { w: 17000, h: 3400 }, start: { x: 500, y: 1700 }, exit: { x: 16400, y: 1700, r: 160 },
  trail: { from: 500, to: [13300, 1700], done: "arrive" },
  env: { bg: "#040309", sky: { bg: "#05040b", c1: "#1d2c56", c2: "#3a1252", k: 0.5 },
    nebula: [{ x: 4000, y: 1500, r: 2100, c: "70,110,220", a: 0.10, par: 0.08 }, { x: 13000, y: 1800, r: 2300, c: "120,40,190", a: 0.17, par: 0.08 }],
    planets: [{ x: 9200, y: 800, r: 520, dim: 0.35, c1: "#7a86a0", c2: "#1c2232", c3: "#c3cce0", kind: "ice", par: 0.14, seed: 12 }],
    fields: [{ x: 3300, y: 1200, r: 620, n: 13, seed: 401 }, { x: 5400, y: 2300, r: 620, n: 13, seed: 407, hot: 0.3 }, { x: 7600, y: 1300, r: 640, n: 14, seed: 409 }, { x: 9800, y: 2300, r: 620, n: 12, seed: 419, hot: 0.3 }, { x: 11800, y: 1200, r: 560, n: 10, seed: 421 }, { x: 14900, y: 2500, r: 480, n: 8, seed: 431 }] },
  encounters: [
    { id: "c1", name: "IN THE WAY", run: true, at: { x: 2400, y: 1700 }, r: 800, spawns: [["Raptor", 3500, 1400], ["Raptor", 3500, 2000], ["Sprite", 3300, 1700]] },
    { id: "e1", name: "THEY ARE BLOCKING THE WAY", at: { x: 4400, y: 1700 }, r: 800, checkpoint: true, spawns: [["Corsair", 5600, 1700], ["Raptor", 5400, 1200], ["Raptor", 5400, 2200], ["Sprite", 5200, 1500], ["Sprite", 5200, 1900]] },
    { id: "c2", name: "IN THE WAY", run: true, at: { x: 7000, y: 1700 }, r: 800, spawns: [["Rouge", 8200, 1500], ["Rouge", 8200, 2100], ["Sprite", 8000, 1200], ["Sprite", 8000, 2400]] },
    { id: "e2", name: "NOT NOW", after: "e1", at: { x: 9000, y: 1700 }, r: 800, checkpoint: true, waves: [[["Rouge", 10100, 1300], ["Rouge", 10100, 2100], ["Raptor", 10300, 1700], ["Sprite", 9900, 1000]], [["Corsair", 10600, 1700], ["Raptor", 8000, 1300], ["Raptor", 8000, 2100]]], rush: 1 },
    { id: "arrive", name: "", act: true, at: { x: 13300, y: 1700 }, r: 1 },
    { id: "parts", name: "WHAT IS LEFT", job: "scan", look: "part", what: "WHAT IS LEFT OF HIS SHIP", after: "arrive", at: { x: 13300, y: 1700 }, r: 3000, checkpoint: true, pts: [[13050, 1250], [13900, 1350], [13750, 2250], [12950, 2150]] },
    { id: "boss", name: "THE CARRION", boss: true, after: "parts", at: { x: 13300, y: 1700 }, r: 4000, checkpoint: false, waves: [
      [["Rouge", 14600, 1700, { boss: true, name: "THE CARRION", hp: 3.4, size: 1.5 }], ["Raptor", 14500, 1200], ["Raptor", 14500, 2200]], [["Corsair", 14900, 1300], ["Sprite", 12200, 1400], ["Sprite", 12200, 2000], ["Raptor", 14800, 2300]] ], rush: 1 },
  ],
  events: [{ id: "arrive", when: { near: [13300, 1700, 560] }, steps: [{ bars: true }, { music: "scene" }, { cam: [13420, 1660], zoom: 1.35, t: 70 }, { act: "taken" }, { wait: 60 }, { say: "G? Is that... don't come closer.", who: "BADGER" }, { say: "I'm here! I'm right here!", who: "GALIANT" }, { sound: "roar" }, { say: "It's not so bad. It's like a lot of people talking at the same ti", who: "BADGER" }, { wait: 90 }, { say: "...Badger?", who: "GALIANT" }, { cam: "player", t: 50 }, { act: "gone" }, { act: "arrived" }, { bars: false }] }],
  time: { S: 11400, A: 15000, B: 20400, C: 27600 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 13000, A: 9000, B: 5400, C: 2300 },
};
