// levels/l15.js - mission 5, the middle of Act 2 (V1.34.0, told again in V1.36.1). Three patrols went quiet at a dead moon. You go and look, and you work out who did it before you see him.
// Until you have beaten him the game calls it THREE PATROLS, everywhere. After that it has its real name.
//   moon: true   the dark, the wrecks, the voice, the one light that is still on (act2.js, "The moon")
//   The fight: he flies with rival.js (what you do, he does), what is his own is in act2.js: his Crossfire, the moment he does not shoot, and the end, when the grey button lights up once.
//   The clock starts with the fight. Whoever has been there once starts at the light: the walk is only told once.
window.GH_LEVELS = window.GH_LEVELS || {};
GH_LEVELS.l15 = {
  id: "l15", intro: "shadowb_in", outro: "shadowb_out", act: 2, get name() { return A2.story("badger") === "gone" ? "SHADOW BADGER" : "THREE PATROLS"; }, kind: "linear", system: "Sable", heat: 1, bite: 1.15, order: 15, talk: true, arena: true, alone: true,
  brief: "Three patrols went to a dead moon and stopped answering. Find out what happened to them.",
  moon: { him: [8000, 1150], edge: 6300, from: [7050, 1150],
    wrecks: [["Galactic_Horizons_Falcon.png", 1950, 880, 0.4, 62], ["Starlight.png", 2250, 1420, 2.5, 58], ["Galactic_Horizons_Falcon.png", 2480, 1010, -0.9, 62], ["Galactic_Horizons_Raptor_Enemy.png", 4080, 760, 1.2, 66, 1], ["Galactic_Horizons_Rougue_Enemy.png", 4420, 1260, -0.5, 100, 1], ["Galactic_Horizons_Wasp.png", 4060, 1580, 2.9, 64], ["Starlight.png", 5250, 640, 1.9, 58], ["Galactic_Horizons_Falcon.png", 5500, 1700, -2.2, 62], ["Galactic_Horizons_Wasp.png", 6700, 880, 0.7, 64], ["Starlight.png", 6900, 1560, -1.4, 58]] },
  world: { w: 9400, h: 2300 }, start: { x: 600, y: 1150 }, exit: { x: 8000, y: 1150, r: 1 },
  env: { bg: "#06040a", sky: { bg: "#07050c", c1: "#2a1450", c2: "#123c2c", k: 0.5 }, nebula: [{ x: 2500, y: 1100, r: 1700, c: "70,70,150", a: 0.12, par: 0.1 }, { x: 7700, y: 1100, r: 1700, c: "110,50,190", a: 0.16, par: 0.1 }, { x: 8700, y: 1700, r: 900, c: "60,200,120", a: 0.06, par: 0.14 }],
    planets: [{ x: 8100, y: 1500, r: 720, dim: 0.42, c1: "#8a8494", c2: "#221c2e", c3: "#cfc8da", kind: "rock", par: 0.16, seed: 29 }],
    fields: [{ x: 1300, y: 500, r: 380, n: 6, seed: 503 }, { x: 1400, y: 1850, r: 380, n: 6, seed: 505 }, { x: 3200, y: 1700, r: 420, n: 7, seed: 507 }, { x: 3300, y: 480, r: 380, n: 6, seed: 511 }, { x: 5000, y: 1150, r: 300, n: 4, seed: 513 }, { x: 7700, y: 330, r: 280, n: 4, seed: 501 }, { x: 8800, y: 1900, r: 280, n: 4, seed: 509 }, { x: 7000, y: 2000, r: 240, n: 3, seed: 521 }] },
  way: [[600, 1150], [1950, 880], [2250, 1420], [3100, 1150], [4080, 760], [4420, 1260], [4060, 1580], [5600, 1150], [6500, 1150], [7600, 1150]],
  encounters: [
    { id: "w1", name: "", job: "scan", look: "dead", what: "PATROL ONE", at: { x: 2200, y: 1150 }, r: 760, checkpoint: true, pts: [[1950, 880], [2250, 1420]] },
    { id: "w2", name: "", job: "scan", look: "dead", what: "WHAT HAPPENED HERE", after: "w1", at: { x: 4200, y: 1180 }, r: 760, checkpoint: true, pts: [[4080, 760], [4420, 1260], [4060, 1580]] },
    { id: "found", name: "", act: true, at: { x: 0, y: 0 }, r: 1 },
    { id: "boss", name: "", boss: true, after: "found", at: { x: 8000, y: 1150 }, r: 9000, checkpoint: false, spawns: [["Echo", 8000, 1150, { boss: true }]] },
  ],
  events: [
    { id: "pass", when: { near: [3150, 1150, 700] }, steps: [{ act: "moon_pass" }, { wait: 70 }, { say: "Hello?", who: "GALIANT", t: 110 }, { wait: 60 }, { say: "...Something just went past me.", who: "GALIANT", t: 170 }] },
    { id: "echo", when: { near: [5000, 1150, 620] }, steps: [{ act: "moon_sig" }, { wait: 40 }, { say: "Badger, I have your signal. Stay where you are.", who: "???", t: 210 }, { wait: 50 }, { say: "That's my voice.", who: "GALIANT", t: 130 }, { say: "That's what I said to HIM.", who: "GALIANT", t: 170 }] },
    { id: "flee", when: { near: [6050, 1150, 560] }, steps: [{ bars: true }, { cam: [6650, 1150], zoom: 0.95, t: 50, go: true }, { act: "moon_flee" }, { wait: 50 }, { say: "Harvesters. They're running. What are they running fr", who: "GALIANT", go: true }, { wait: 62 }, { act: "moon_kill" }, { wait: 165 }, { say: "Nice one.", who: "???" }, { wait: 40 }, { cam: "player", t: 40 }, { bars: false }] },
    { id: "him", when: { near: [8000, 1150, 640] }, steps: [{ bars: true }, { move: "player", to: [7690, 1150], face: 0, t: 110, go: true }, { cam: [7880, 1150], zoom: 1.75, t: 110 }, { say: "White stripe.", who: "GALIANT" }, { say: "Badger? Badger! You got out! I knew it, I KNEW you'd...", who: "GALIANT" }, { wait: 80 }, { say: "...Say something. Say something stupid.", who: "GALIANT" }, { wait: 60 }, { act: "moon_turn" }, { wait: 95 }, { say: "Something stupid.", who: "???" }, { wait: 20 }, { act: "moon_name" }, { cam: [7850, 1150], zoom: 1.15, t: 60 }, { wait: 90 }, { act: "moon_go" }, { cam: "player", t: 30 }, { bars: false }] },
  ],
  time: { S: 10200, A: 14400, B: 20400, C: 28800 }, kills: { S: 0.95, A: 0.85, B: 0.70, C: 0.50 }, style: { S: 5200, A: 3700, B: 2300, C: 1100 },
};
