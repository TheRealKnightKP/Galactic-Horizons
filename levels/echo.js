// levels/echo.js - SIMULATOR 5 (V1.28.0). Not part of the ten: it has no order, and it shows up on the map by itself once it has seen enough of you.
// The fight is rival.js. This only says where. secret: opens when RIV.open() says so
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.echo = {
  id: "echo", act: 0, name: "SIMULATOR 5", kind: "linear", system: "Kestrel", heat: 1, bite: 1, secret: true,
  sim: true, arena: true, alone: true, grid: "#c02a44", space: "#0a0004", intro: "echo_in", outro: "echo_out",
  brief: "It isn't on the list. Somebody left it running.",
  world: { w: 2300, h: 1300 }, start: { x: 700, y: 650 }, exit: { x: 1150, y: 650, r: 1 }, env: {},
  encounters: [{ id: "you", name: "", boss: true, at: { x: 1150, y: 650 }, r: 5000, spawns: [["Echo", 1550, 650, { boss: true }]] }],
  time:  { S: 5400, A: 7800, B: 10800, C: 15000 },
  kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 },
  style: { S: 4200, A: 3000, B: 1900, C: 900 },
};
