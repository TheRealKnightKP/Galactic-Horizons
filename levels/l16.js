// levels/l16.js - MADE OF TWO (V1.34.0), mission 6 of Act 2. The Vengeance flies before it is finished, because somebody has to.
//   first: the ship the story gives you.   hull: how much of it is there when you start (low hull is what the Vengeance is good at)
//   friends: if you held the line at Haven, the haulers that got away come back (act2.js)
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l16 = {
  id: "l16", intro: "made_in", outro: "made_out", act: 2, name: "MADE OF TWO", kind: "linear", system: "Sable", heat: 1.5, bite: 1.45, order: 16, talk: true, first: "Vengeance", hull: 0.42, friends: { after: "e2", at: [1500, 1900] },
  brief: "It has no paint, half a hull, and two pilots' worth of engine. The dock is under attack. It will do.",
  world: { w: 14800, h: 3800 }, start: { x: 1750, y: 1900 }, exit: { x: 14200, y: 1900, r: 160 },
  stations: [{ img: "LanternStation.webp", x: 1500, y: 1900, w: 1420, lamps: [[0.075, 0.532], [0.925, 0.532], [0.34, 0.082, "#7dff9a"], [0.66, 0.082, "#7dff9a"], [0.34, 0.918, "#7dff9a"], [0.66, 0.918, "#7dff9a"]], fires: [[0.62, 0.70], [0.3, 0.3]] }], calm: "e2",
  env: { bg: "#0a0508", sky: { bg: "#0a060b", c1: "#7a2222", c2: "#1f3a6a", k: 0.55 },
    nebula: [{ x: 2400, y: 1700, r: 1900, c: "80,130,230", a: 0.12, par: 0.08 }, { x: 11200, y: 2000, r: 2200, c: "240,60,50", a: 0.15, par: 0.08 }],
    planets: [{ x: 4600, y: 2900, r: 640, c1: "#c9a06a", c2: "#4a3020", c3: "#f0dcb0", kind: "gas", par: 0.13, seed: 77, ring: true }],
    fields: [{ x: 4300, y: 1100, r: 560, n: 11, seed: 601 }, { x: 8300, y: 2600, r: 620, n: 13, seed: 607, hot: 0.35 }, { x: 10500, y: 1200, r: 620, n: 12, seed: 613 }, { x: 12100, y: 2700, r: 560, n: 10, seed: 617, hot: 0.3 }] },
  encounters: [
    { id: "e1", name: "THEY FOLLOWED YOU HOME", at: { x: 1750, y: 1900 }, r: 1400, checkpoint: true, waves: [[["Raptor", 3000, 1300], ["Raptor", 3000, 2500], ["Sprite", 2800, 1700], ["Sprite", 2800, 2100], ["Sprite", 3100, 1900]], [["Rouge", 3200, 1500], ["Rouge", 3200, 2300], ["Raptor", 700, 900], ["Raptor", 700, 2900]]], rush: 1 },
    { id: "e2", name: "THE BIG ONES", after: "e1", at: { x: 1750, y: 1900 }, r: 2600, checkpoint: true, waves: [[["Corsair", 3400, 1400], ["Corsair", 3400, 2400], ["Sprite", 3000, 1900], ["Sprite", 3100, 1100]], [["Bulwark", 3600, 1900], ["Raptor", 3200, 1200], ["Raptor", 3200, 2600]]], rush: 1 },
    { id: "parts", job: "catch", name: "THE REST OF YOUR SHIP", after: "e2", at: { x: 4500, y: 1900 }, r: 900, checkpoint: true, parts: ["LEFT WING", "TAIL FIN", "ARMOR, SORT OF", "THE GOOD ENGINE"], waves: [
      [["Sprite", 6000, 1500], ["Sprite", 6000, 2300], ["Sprite", 6200, 1900]], [["Raptor", 6500, 1300], ["Raptor", 6500, 2500]], [["Rouge", 6900, 1600], ["Sprite", 6700, 2200], ["Sprite", 6800, 2400]], [["Corsair", 7300, 1900]] ] },
    { id: "e3", name: "NOW IT IS OUR TURN", after: "parts", at: { x: 7600, y: 1900 }, r: 900, checkpoint: true, waves: [[["Rouge", 8800, 1300], ["Rouge", 8800, 2500], ["Rouge", 9100, 1900], ["Raptor", 8600, 1700], ["Raptor", 8600, 2100]], [["Corsair", 9300, 1900], ["Healer", 9500, 1500], ["Sprite", 7200, 1500], ["Sprite", 7200, 2300]]], rush: 1 },
    { id: "boss", name: "THE TWINS", boss: true, after: "e3", at: { x: 11200, y: 1900 }, r: 900, checkpoint: false, waves: [
      [["Corsair", 12500, 1400, { boss: true, name: "ONE OF THE TWINS", hp: 2.5, size: 1.4 }], ["Corsair", 12500, 2400, { boss: true, name: "THE OTHER TWIN", hp: 2.5, size: 1.4 }]], [["Raptor", 12800, 1000], ["Raptor", 12800, 2800], ["Sprite", 10200, 1500], ["Sprite", 10200, 2300], ["Rouge", 13100, 1900]] ], rush: 1 },
  ],
  time: { S: 17400, A: 22200, B: 28800, C: 37200 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 18500, A: 12500, B: 7800, C: 3300 },
};
