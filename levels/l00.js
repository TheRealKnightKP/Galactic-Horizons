// levels/l00.js - the simulator, the first mission (V1.26.0). It looks like the old game on purpose: an old ship in an old arena.
//   arena: no gate, it is over when the last wave is     skin: how your ship looks (it flies and shoots like the Comet)
//   guns: how many of the six you have                   alone: no wingman        after: a wave waits for this one
//   lessons: sim.js teaches these first, one at a time, unless you have already finished the mission
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l00 = {
  id: "l00", act: 1, name: "SIMULATOR 4", kind: "linear", system: "Kestrel", heat: 0.8, bite: 0.8, order: 1,
  sim: true, arena: true, alone: true, skin: "Starlight", guns: 2, intro: "opening", outro: "sim_end", record: 19400, prize: 20000,
  brief: "Four in the morning, an old Starlight, and Badger's name at the top of the board.",
  world: { w: 2300, h: 1300 },
  start: { x: 1150, y: 760 }, exit: { x: 1150, y: 650, r: 1 },
  env: {},
  lessons: ["move", "fire", "dash", "parry", "swap", "alt"],
  encounters: [
    { id: "w1", name: "WAVE 1 / 5", after: "lesson", at: { x: 1150, y: 650 }, r: 5000, checkpoint: true, spawns: [["Raptor", 500, 260], ["Raptor", 1800, 260], ["Sprite", 700, 1050], ["Sprite", 1600, 1050], ["Sprite", 1150, 160]] },
    { id: "w2", name: "WAVE 2 / 5", after: "w1", at: { x: 1150, y: 650 }, r: 5000, checkpoint: true, spawns: [["Raptor", 300, 350], ["Raptor", 300, 950], ["Raptor", 2000, 350], ["Raptor", 2000, 950], ["Sprite", 1150, 150], ["Sprite", 1150, 1150]] },
    { id: "w3", name: "WAVE 3 / 5", after: "w2", at: { x: 1150, y: 650 }, r: 5000, checkpoint: true, spawns: [["Rouge", 1950, 650], ["Sprite", 400, 300], ["Sprite", 400, 1000], ["Sprite", 1150, 150], ["Sprite", 1150, 1150], ["Raptor", 300, 650]] },
    { id: "w4", name: "WAVE 4 / 5", after: "w3", at: { x: 1150, y: 650 }, r: 5000, checkpoint: true, spawns: [["Rouge", 350, 400], ["Rouge", 1950, 900], ["Raptor", 350, 1000], ["Raptor", 1950, 300], ["Sprite", 1150, 150], ["Sprite", 1150, 1150]] },
    { id: "w5", name: "WAVE 5 / 5", boss: true, after: "w4", at: { x: 1150, y: 650 }, r: 5000, checkpoint: false, spawns: [["Corsair", 1950, 650, { boss: true, name: "BADGER'S LAST WAVE" }], ["Raptor", 350, 350], ["Raptor", 350, 950], ["Sprite", 1150, 150], ["Sprite", 1150, 1150]] },
  ],
  time:  { S: 5400, A: 7800, B: 11400, C: 16200 },
  kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 },
  style: { S: 5200, A: 3600, B: 2200, C: 1000 },
};
