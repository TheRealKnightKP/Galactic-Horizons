// levels/l09.js - a patrol, and then a station that needs help (V1.27.0). The boats leave one by one and can be lost. Who got away is in the story save
// (story.l09 = { saved, lost }), because it matters at the very end.
//   stations: drawn under everything. fires: where it burns (0 to 1 on the picture), calm: the encounter after which they go out
//   leaves / waits / jump on the last fight: Marigold's hauler comes out there, waits there, and jumps there when it is won
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l09 = {
  id: "l09", act: 1, name: "LANTERN", kind: "linear", system: "Kestrel", heat: 1.0, bite: 1.05, order: 3,
  guns: 4, intro: "lantern_in", outro: "lantern_out", calm: "boss",
  brief: "A patrol around a Warden post. Two new guns, three buoys, and a quiet morning.",
  world: { w: 14600, h: 3800 }, start: { x: 700, y: 1900 }, exit: { x: 13900, y: 1900, r: 160 },
  stations: [
    { img: "PicketStation.webp", x: 1750, y: 1900, w: 880, lamps: [[0.5, 0.12, "#7fd0ff"], [0.145, 0.79, "#7fd0ff"], [0.855, 0.79, "#7fd0ff"], [0.5, 0.5, "#7fd0ff"]] },
    { img: "LanternStation.webp", x: 9900, y: 1900, w: 1420, lamps: [[0.075, 0.532], [0.925, 0.532], [0.34, 0.082, "#7dff9a"], [0.66, 0.082, "#7dff9a"], [0.34, 0.918, "#7dff9a"], [0.66, 0.918, "#7dff9a"]], fires: [[0.36, 0.33], [0.78, 0.56], [0.24, 0.42], [0.62, 0.70], [0.5, 0.22]] },
  ],
  env: {
    bg: "#050810", sky: { bg: "#060a14", c1: "#5a3a1e", c2: "#1f3f66", k: 0.5 },
    nebula: [{ x: 2600, y: 1800, r: 1800, c: "70,130,210", a: 0.12, par: 0.08 }, { x: 10000, y: 1900, r: 2100, c: "240,150,70", a: 0.13, par: 0.08 }],
    planets: [{ x: 9200, y: 2900, r: 640, dim: 0.42, c1: "#c9a06a", c2: "#4a3020", c3: "#f0dcb0", kind: "gas", par: 0.13, seed: 77, ring: true }, { x: 2600, y: 700, r: 330, c1: "#8fa4bc", c2: "#2f3b4c", c3: "#dfe8f2", kind: "ice", par: 0.17, seed: 15 }],
    fields: [{ x: 5600, y: 1100, r: 560, n: 12, seed: 101 }, { x: 6700, y: 2700, r: 560, n: 12, seed: 103, hot: 0.25 }, { x: 12700, y: 1200, r: 480, n: 9, seed: 107 }],
  },
  allies: [],
  encounters: [
    { id: "patrol", name: "PATROL", job: "scan", at: { x: 800, y: 1900 }, r: 900, checkpoint: false, pts: [[1150, 1250], [2450, 1300], [2400, 2550]] },
    { id: "beacon", name: "THE BEACON", job: "learn", teach: "beacon", give: 5, after: "patrol", at: { x: 3200, y: 2000 }, r: 520, checkpoint: false },
    { id: "blade", name: "THE BLADES", job: "learn", teach: "blade", give: 6, after: "beacon", at: { x: 3900, y: 1900 }, r: 700, checkpoint: true },
    { id: "e1", name: "IN THE WAY", after: "blade", at: { x: 5400, y: 1900 }, r: 900, checkpoint: true, spawns: [["Raptor", 6400, 1600], ["Raptor", 6400, 2200], ["Rouge", 6600, 1900], ["Sprite", 6200, 1400], ["Sprite", 6200, 2400]] },
    { id: "rescue", name: "LANTERN STATION", job: "rescue", raid: true, after: "e1", at: { x: 9900, y: 1900 }, r: 1150, checkpoint: true, jump: [12000, 1900],
      boats: [["GOOD DOG", "CivShuttle", 9685, 1330], ["PAPER MOON", "CivLiner", 10115, 2470], ["TWO SPOONS", "CivTender", 9792, 1330], ["SUNDAY", "CivShuttle", 10008, 2470], ["LONG LUNCH", "CivTender", 9900, 1330], ["BIG ANA", "CivLiner", 9792, 2470]],
      when: [330, 1050, 1800, 2500], waves: [
        [["Raptor", 11000, 700], ["Raptor", 11200, 900], ["Sprite", 10900, 900], ["Sprite", 11100, 600]],
        [["Raptor", 11200, 3000], ["Raptor", 11000, 3200], ["Rouge", 11400, 2900], ["Sprite", 10900, 3000]],
        [["Rouge", 11600, 800], ["Raptor", 11300, 700], ["Raptor", 8700, 800], ["Sprite", 8600, 1000], ["Sprite", 11500, 1000]],
        [["Rouge", 11700, 2900], ["Rouge", 11500, 3100], ["Raptor", 11200, 3100], ["Sprite", 11000, 2900], ["Sprite", 11900, 2700]] ] },
    { id: "boss", name: "THE COLLECTOR", boss: true, raid: true, after: "rescue", at: { x: 9900, y: 1900 }, r: 3000, checkpoint: false, leaves: [10650, 1900], waits: [11900, 1900], jump: [13600, 1900], waves: [
      [["Corsair", 12600, 1900, { boss: true, name: "COLLECTOR", hp: 2.0, size: 1.25 }], ["Raptor", 12400, 1500], ["Raptor", 12400, 2300]], [["Rouge", 12800, 1400], ["Rouge", 12800, 2400], ["Sprite", 12600, 1200], ["Sprite", 12600, 2600]] ], rush: 1 },
  ],
  // the call. What they say is in act1_lines.js (GH_SCENES.call), the first line over a picture of the station
  events: [{ id: "call", when: { clear: "blade" }, steps: [{ wait: 80 }, { bars: true }, { sound: "roar" }, { cam: [9900, 1900], zoom: 0.52, t: 1 }].concat(GH_SCENES.call.slice(0, 2).map(([w, t]) => ({ say: t, who: w })), [{ cam: "player", t: 40 }], GH_SCENES.call.slice(2).map(([w, t]) => ({ say: t, who: w })), [{ bars: false }, { save: true }]) }],
  time:  { S: 10800, A: 13800, B: 18000, C: 25200 },
  kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 },
  style: { S: 11000, A: 7600, B: 4600, C: 2000 },
};
