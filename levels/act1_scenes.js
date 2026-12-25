// levels/act1_scenes.js - the scenes between the missions of Act 1 (V1.26.0, told again in V1.37.0). cut.js plays them, stage.js has the rooms, the people and the camera.
//
// DRAFT by Claude, from Franco's outline. Franco: change any line you like. The words are only here.
//   A line is ["WHO", "what they say", { what else happens }]. The last part is optional:
//     pose: { WHO: "chin" }   face: { WHO: -1 }   s: ["boom", 0.5]   close: 1 (or a zoom)   cam: [x, y, zoom]   hold: 1.5 (seconds more)
//   Without close or cam the camera chooses by itself: everybody first, then whoever is talking.
//     over: ["BADGER", "GALIANT"], side: 1   seen over Badger's shoulder, Galiant on the right (-1: on the left). For this line only
//     set: { set: "front", cast: [GH_SEAT("BADGER")] }   from this line on: another room, other people. GH_SEAT is somebody in a cockpit, seen from in front
//   GH_SIDE is the same cockpit seen from the side
window.GH_SEAT = (who, o) => Object.assign({ who: who || "GALIANT", x: 0, y: 89, h: 112, view: "front", pose: "fly", arms: "sticks", under: "#4ab8ff" }, o || {});
window.GH_SIDE = (who, o) => Object.assign({ who: who || "GALIANT", x: -22.8, y: 89, h: 112, pose: "fly", face: 1 }, o || {});
window.GH_CUTS = {
  // a new story starts here, and goes straight into the simulator
  opening: [
    { music: "cold", set: "sun", t: 8, wait: 2.8, title: "THE NEMESIAN GALAXY", sounds: [[0.2, "rumble", 0.5], [4.6, "roar", 0.35]], cam: [4, 50, 1.04, 10, 48, 1.16],
      lines: [["RADIO", "...the sun of Calder went out at dawn. That is the eleventh. The Harvesters were gone before the first Warden ship arrived."], ["BADGER", "My dad says they eat suns."], ["GALIANT", "They don't eat them. They turn them off."]] },
    { music: "warm", set: "roof", ships: 6.4, title: "KESTREL, TWELVE YEARS AGO", sounds: [[7.0, "flyby", 0.5]], cam: [-10, 54, 1.12, -2, 58, 1.34],
      cast: [{ who: "GALIANT", kid: 1, x: -9, y: 80.6, h: 32, pose: "ledge", face: 1 }, { who: "BADGER", kid: 1, x: 8, y: 80.6, h: 33, pose: "ledge", face: -1, light: -1 }],
      lines: [["BADGER", "Could they turn ours off?"], ["GALIANT", "That's what the Wardens are for."], ["BADGER", "Whoa. Which one is that?", { pose: { BADGER: "ledge2" }, cam: [2, 54, 1.24] }], ["GALIANT", "Starlight, mark two. The left engine is loud. Somebody should look at it."], ["BADGER", "I'm going to fly one of those."], ["GALIANT", "I'm going to fix the engine.", { hold: 0.8 }]] },
    { music: "warm", set: "hall", comet: 1, title: "WARDEN ACADEMY, LAST YEAR", cam: [6, 52, 1.04, 0, 56, 1.16],
      cast: [{ who: "GALIANT", x: -14, y: 91, h: 47, pose: "arms", face: 1 }, { who: "BADGER", x: 15, y: 91, h: 49, pose: "open", face: -1, light: -1, walk: [96, 15, 0.5, 3.2] }],
      lines: [["BADGER", "They picked me, G! Test pilot! Prototypes!"], ["GALIANT", "Which ones? What engine? Is it a twin core?", { pose: { GALIANT: "talk" } }], ["BADGER", "It's classified. I can't even tell you it's classified.", { pose: { BADGER: "hips" } }], ["GALIANT", "What happened to the test pilots before you?", { over: ["BADGER", "GALIANT"], side: -1, close: 2.2, pose: { GALIANT: "stand" } }], ["BADGER", "...Also classified.", { over: ["GALIANT", "BADGER"], side: 1, them: { arms: "chin" }, pose: { BADGER: "rub" }, close: 1 }], ["BADGER", "I'll call you, okay?", { cam: [0, 60, 1.4] }]] },
    { music: "cold", set: "sim", title: "TODAY, 4 AM", pod: [-24, 66], cam: [18, 40, 1.05, -6, 54, 1.2],
      cast: [{ who: "GALIANT", x: -30, y: 66, h: 45, pose: "pod", face: 1 }],
      lines: [["GALIANT", "He never called.", { cam: [-20, 52, 1.7] }], ["GALIANT", "Okay. One more run.", { hold: 0.5 }]] },
  ],
  // after the simulator
  sim_end: [
    { music: "warm", set: "sim", board: "galiant", t: 3.4, wait: 2.2, pod: [-24, 66], sounds: [[1.0, "perfect", 0.5]], cam: [34, 30, 1.3, 26, 34, 1.16],
      cast: [{ who: "GALIANT", x: -30, y: 66, h: 45, pose: "podup", face: 1 }],
      lines: [["GALIANT", "Sorry, Badger.", { cam: [-18, 50, 1.8] }], ["GALIANT", "Best score this room has ever seen. And the exam is in four hours.", { pose: { GALIANT: "pod" }, cam: [2, 48, 1.12] }]] },
    { music: "cold", set: "exam", t: 6.4, title: "FOUR HOURS LATER, A REAL SHIP", sounds: [[3.5, "boom", 0.6], [4.5, "ui", 0.9]], cam: [0, 50, 1.04, 4, 50, 1.1] },
    { music: "cold", set: "office", title: "THE INSTRUCTOR'S OFFICE", cam: [0, 52, 1.04, 4, 54, 1.14],
      cast: [{ who: "INSTRUCTOR", x: 25, y: 91, h: 50, pose: "back", face: -1, coat: 1, light: 1, back: "#5a2c14" }, { who: "GALIANT", x: -12, y: 91, h: 46, pose: "slump", face: 1, light: 1, rim: "#ffa662", back: "#4a2412" }],
      lines: [["INSTRUCTOR", "The best simulator score in the history of this academy. And you flew a real ship into a real wall."], ["GALIANT", "In the simulator the wall is four meters further back.", { pose: { GALIANT: "stand" } }], ["INSTRUCTOR", "The war takes every pilot we have. It does not take pilots who hit walls."],
        ["INSTRUCTOR", "There is one job left that doesn't ask for a passed exam. The last pilots didn't come back to complain about it.", { over: ["GALIANT", "INSTRUCTOR"], side: 1, them: { arms: "back", back: "#5a2c14" }, me: { rim: "#ffa662", back: "#4a2412" }, cam: [8, 58, 1.42] }], ["GALIANT", "Test pilot.", { close: 2.2 }], ["GALIANT", "One of those pilots. Was his name Badger?", { over: ["INSTRUCTOR", "GALIANT"], side: -1, them: { rim: "#ffa662", back: "#4a2412" }, me: { back: "#5a2c14" }, close: 2.3 }], ["INSTRUCTOR", "Sign here, please.", { pose: { INSTRUCTOR: "reach" }, cam: [8, 56, 1.3], hold: 1 }]] },
  ],

  // FIRST FLIGHT: before and after
  test_in: [
    { music: "warm", set: "bay", ships: ["comet"], see: [1.0, 2.0, -1.4], title: "WARDEN TEST HANGAR", cam: [12, 50, 1.1, -3, 52, 1.06],
      cast: [{ who: "GALIANT", x: -20, y: 90, h: 45, pose: "look", face: 1, walk: [-118, -20, 0.3, 3.8] }, { who: "INSTRUCTOR", x: -44, y: 92, h: 48, pose: "back", face: 1, coat: 1, walk: [-138, -44, 0.3, 3.7] }],
      lines: [["INSTRUCTOR", "The Comet. We built six. Four are missing."], ["INSTRUCTOR", "It has no manual. Nobody has brought one back in one piece to write about."], ["GALIANT", "Twin core. Folding wings. Is that a rotary gun? Can I touch it?", { pose: { GALIANT: "point" }, close: 1 }], ["INSTRUCTOR", "You are supposed to fly it."], ["GALIANT", "Oh. Right.", { pose: { GALIANT: "rub" }, close: 2.2 }]] },
  ],
  test_out: [
    { music: "warm", set: "bay", ships: ["left", "right"], title: "THAT NIGHT", cam: [-10, 52, 1.06, 0, 62, 1.26],
      cast: [{ who: "BADGER", x: -13, y: 79, h: 43, pose: "lounge", face: 1 }, { who: "GALIANT", x: 14, y: 79, h: 41, pose: "sit", face: -1, light: -1 }],
      prop: (c) => STG.crates(c),
      lines: [["GALIANT", "You said you'd call."], ["BADGER", "It's classified."], ["GALIANT", "You could have called and said it's classified."], ["BADGER", "...That's actually really smart."], ["BADGER", "There were six of us, G. Tova, Rin, Milo, Osk. They write \"missing in action\" and close the file.", { pose: { BADGER: "slump2" }, close: 1 }], ["GALIANT", "Missing where?"], ["BADGER", "Nobody says. I didn't want you to come looking."], ["GALIANT", "I didn't come looking. I hit a wall."], ["BADGER", "Best news I've had all year.", { pose: { BADGER: "lounge" }, cam: [0, 62, 1.35], hold: 0.8 }]] },
  ],

  // SIMULATOR 5 (not one of the ten): before, and after. The report is what it really counted about you
  echo_in: [
    { music: "cold", set: "sim", board: "five", title: "WARDEN ACADEMY, 4 AM", pod: [-24, 66], sounds: [[0.4, "warn", 0.4]], cam: [30, 34, 1.12, -4, 52, 1.16],
      cast: [{ who: "GALIANT", x: -30, y: 66, h: 45, pose: "pod", face: 1 }],
      lines: [["GALIANT", "I built this one when I was fifteen. Nobody wanted to fly against me at four in the morning."], ["GALIANT", "So I made somebody. It watches how I fly, and then it flies like that."], ["GALIANT", "...I never turned it off.", { cam: [-20, 50, 1.9] }]] },
  ],
  echo_out: [
    { music: "cold", set: "report", t: 8.5, sounds: [[0.3, "check", 0.5]], cam: [0, 52, 1.0, 0, 52, 1.03] },
    { music: "cold", set: "sim", board: "five", pod: [-24, 66], cam: [4, 46, 1.04, -8, 52, 1.2],
      cast: [{ who: "GALIANT", x: -30, y: 66, h: 45, pose: "podup", face: 1 }],
      lines: [["GALIANT", "So that's what I look like from the outside."], ["SIM 5", "New version ready.", { cam: [36, 24, 1.6] }], ["GALIANT", "Of course it is.", { pose: { GALIANT: "pod" }, cam: [-18, 50, 1.7] }]] },
  ],

  // LANTERN: before and after. After depends on who got away
  lantern_in: [
    { music: "warm", set: "patrol", t: 5, wait: 1.4, title: "PICKET STATION, THREE WEEKS LATER", sounds: [[0.6, "flyby", 0.5]], cam: [-4, 50, 1.04, 4, 51, 1.12],
      lines: [["BADGER", "Three weeks and you haven't hit a single wall."], ["GALIANT", "There aren't any walls out here."], ["BADGER", "See? You found the right job."]] },
    { music: "warm", set: "cockpit", out: "planet", cam: [4, 50, 1.02, -6, 48, 1.16],
      cast: [GH_SIDE()],
      lines: [["GALIANT", "What are we even guarding?"], ["BADGER", "Lantern Station. Six boats, one kitchen, and four hundred people who didn't want to live near the war.", { set: { set: "front", world: 1, cast: [GH_SEAT("BADGER")] }, cam: [0, 47, 1.14, 0, 45, 1.24] }], ["GALIANT", "And where's the war?", { set: { set: "cockpit", cast: [GH_SIDE("GALIANT", { pose: "fly3" })] }, pose: { GALIANT: "fly3" }, close: 1.9 }], ["BADGER", "Other side of that planet. Probably.", { set: { set: "front", cast: [GH_SEAT("BADGER", { turn: 14 })] }, cam: [0, 44, 1.5, 0, 43, 1.58] }]] },
  ],
  lantern_out: [
    () => {
      const st = ((LV.loadSave().story || {}).l09) || { saved: [], lost: [] }, n = st.saved.length, W = ["Nobody", "One boat", "Two boats", "Three boats", "Four boats", "Five boats", "All six"][n], folk = [];
      for (let i = 0; i < n * 3; i++) { const a = i / Math.max(1, n * 3 - 1), k = i % 4 === 2; folk.push({ who: "FOLK", hat: 1 + i % 3, kid: k ? 1 : 0, coat: i % 5 === 0 ? 1 : 0, x: (i % 2 ? 1 : -1) * (31 + a * 46), y: 87 + (i % 3) * 1.5, h: k ? 23 : 35 + (i * 7 % 5), pose: ["stand", "hips", "arms", "chin", "back"][i % 5], face: i % 2 ? -1 : 1, rim: "#5f84ad", light: i % 2 ? -1 : 1 }); }
      return { music: "warm", set: "bay", title: "PICKET STATION, THAT EVENING", cam: [6, 48, 1.04, 0, 58, 1.24],
        cast: folk.concat([{ who: "BADGER", x: -22, y: 92, h: 45, pose: "hips", face: 1 }, { who: "GALIANT", x: -9, y: 92, h: 43, pose: n ? "stand" : "slump", face: 1 }, { who: "MARIGOLD", x: 13, y: 92, h: 43, pose: "talk", face: -1, coat: 1, light: -1 }], n ? [{ who: "KID", hat: 3, kid: 1, x: 3, y: 93, h: 25, pose: "look", face: -1, light: -1 }] : []),
        lines: (n === 6 ? [["MARIGOLD", "All six boats. I counted twice, because I didn't believe it."]] : n ? [["MARIGOLD", W + " made it. " + st.lost.slice(0, 2).join(" and ") + (st.lost.length > 2 ? " and the others" : "") + " didn't. I want you to know the names."], ["GALIANT", "I'll remember them."]] : [["MARIGOLD", "None of the boats made it. The people in my hold are all that's left of Lantern."], ["GALIANT", "I'm sorry."], ["MARIGOLD", "You came. Nobody else did."]])
          .concat(n ? [["KID", "Are you heroes?", { close: 1 }], ["GALIANT", "No. We're test pilots.", { pose: { GALIANT: "rub" } }], ["BADGER", "He's shy."]] : [], [["MARIGOLD", "I called the Wardens nine times. You know who answered? Two boys who weren't supposed to be here.", { over: ["GALIANT", "MARIGOLD"], side: 1, them: { arms: "hips" }, pose: { MARIGOLD: "hips" } }], ["MARIGOLD", "We're moving to Haven. If you ever pass by, the soup is on me.", { cam: [0, 58, 1.3], hold: 0.6 }]]) };
    },
  ],
  // THE BROKEN BELT: why it matters, and what it was for
  belt_in: [
    { music: "warm", set: "mess", menu: ["-SOUP", "-BREAD", "WATER"], food: "empty", title: "PICKET STATION, MESS DECK", cam: [-26, 42, 1.12, -2, 52, 1.14],
      cast: [{ who: "BADGER", x: -13, y: 76.8, h: 48, pose: "sit", face: 1 }, { who: "GALIANT", x: 14, y: 76.8, h: 45, pose: "sit", face: -1, light: -1 }],
      lines: [["BADGER", "No soup. No bread. No anything.", { cam: [-2, 56, 1.4] }], ["GALIANT", "Every trader on this side of Kestrel comes through the belt. And somebody closed the belt."], ["GALIANT", "That's how the Harvesters do it. First the road, then the lights, then the sun."], ["BADGER", "So somebody closed lunch."], ["GALIANT", "Somebody closed a trade road, Badger."], ["BADGER", "That's what I said.", { hold: 0.6 }]] },
  ],
  belt_out: [
    { music: "warm", set: "mess", menu: ["SOUP", "BREAD", "-WATER"], food: "bowl", title: "THREE TRADERS LATER", cam: [8, 48, 1.1, 0, 54, 1.2],
      cast: [{ who: "BADGER", x: -13, y: 76.8, h: 48, pose: "eat", face: 1 }, { who: "GALIANT", x: 14, y: 76.8, h: 45, pose: "sit", face: -1, light: -1 }],
      front: (c) => { c.fillStyle = "#e8c890"; for (const [x, w] of [[-0.6, 1.3], [1.4, 0.9]]) c.fillRect(x, 71.7, w, 0.7); for (let i = 0; i < 9; i++) c.fillRect(9.8 + (i * 7 % 5) * 0.9, 71.8 - (i % 3) * 0.35, 0.8, 0.6); },
      lines: [["BADGER", "Soup. SOUP, G."], ["GALIANT", "Look. This piece of bread is Kestrel. This one is the belt.", { pose: { GALIANT: "eat" }, close: 1 }], ["GALIANT", "And all of this is them.", { cam: [6, 63, 2.3] }], ["BADGER", "That's a lot of bread."], ["GALIANT", "There used to be thirty suns between us and their border. Now there are nine."], ["BADGER", "...Eat your map, G.", { cam: [0, 58, 1.42], hold: 0.8 }]] },
  ],
  // RED TIDE: the order, and the lockers
  tide_in: [
    { music: "brief", set: "brief", holo: "drones", title: "BRIEFING ROOM", sounds: [[0.3, "ui", 0.6]], cam: [0, 46, 1.04, 2, 52, 1.16],
      cast: [{ who: "COMMAND", x: -44, y: 92, h: 49, pose: "back", face: 1, coat: 1 }, { who: "GALIANT", x: 38, y: 92, h: 44, pose: "chin", face: -1, light: -1 }, { who: "BADGER", x: 57, y: 92, h: 46, pose: "hips", face: -1, light: -1 }],
      lines: [["COMMAND", "Tide Station. We left it nine days ago. The drones moved in the same night."], ["GALIANT", "How many?"], ["COMMAND", "We stopped counting at four thousand. They don't waste pilots on a wreck.", { over: ["GALIANT", "COMMAND"], side: -1 }], ["COMMAND", "Your prototypes need a live test.", { cam: [-34, 58, 1.7] }], ["BADGER", "Are we the test, or are the ships the test?", { pose: { BADGER: "talk" } }], ["COMMAND", "Yes.", { close: 2.2, hold: 0.7 }]] },
  ],
  tide_out: [
    { music: "cold", set: "lockers", title: "TEST PILOT QUARTERS", cam: [-18, 40, 1.14, 0, 47, 1.14],
      cast: [{ who: "GALIANT", x: -30, y: 91, h: 44, pose: "look", face: 1 }, { who: "BADGER", x: 34, y: 91, h: 46, pose: "back", face: -1, light: -1 }],
      lines: [["GALIANT", "Tova and Rin. They're on the board in the sim room. Third and fourth.", { cam: [-22, 46, 1.6] }], ["BADGER", "Tova snored. Rin cheated at cards. Milo still has my jacket."], ["GALIANT", "Who empties the lockers?"], ["BADGER", "Nobody. I keep them shut.", { pose: { BADGER: "slump" } }], ["GALIANT", "...Then nobody touches yours either.", { cam: [0, 49, 1.16], hold: 1 }]] },
  ],
  // GLASS REEF: the paint, and the window
  reef_in: [
    { music: "warm", set: "bay", ships: ["badger"], see: [0.75, 1.55, -0.7], title: "WARDEN TEST HANGAR, LATE", cam: [18, 42, 1.22, 2, 54, 1.16],
      cast: [{ who: "GALIANT", x: -4, y: 88.6, h: 45, pose: "work", face: 1 }, { who: "BADGER", x: 40, y: 91, h: 48, pose: "reach", face: -1, light: -1 }],
      lines: [["GALIANT", "Hold the light still."], ["BADGER", "I am holding it still."], ["GALIANT", "You're dancing. And you painted it. White streaks?", { pose: { GALIANT: "point" } }], ["BADGER", "So you can find me out there.", { pose: { BADGER: "hips" } }], ["GALIANT", "You're always in front of me, shouting. I can find you."], ["BADGER", "And if I stop shouting?", { close: 2.2 }], ["GALIANT", "...Hold the light still.", { pose: { GALIANT: "work", BADGER: "reach" }, cam: [8, 56, 1.3], hold: 0.8 }]] },
  ],
  reef_out: [
    { music: "warm", set: "mess", menu: ["SOUP", "BREAD", "MORE SOUP"], food: "mug", shade: 7.4, t: 14.5, title: "PICKET STATION, THAT NIGHT", sounds: [[8.6, "rumble", 0.5]], cam: [0, 56, 1.4, 26, 44, 1.14],
      cast: [{ who: "BADGER", x: -13, y: 76.8, h: 48, pose: "sit", face: 1 }, { who: "GALIANT", x: 14, y: 76.8, h: 45, pose: "sit", face: -1, light: -1 }],
      lines: [["BADGER", "To one second.", { pose: { BADGER: "cheer" } }], ["GALIANT", "You're drinking to the second I froze?"], ["BADGER", "You came back from it. That's what I'm drinking to.", { cam: [18, 46, 1.18, 30, 42, 1.24] }], ["GALIANT", "Did the lights just...?", { pose: { GALIANT: "sit", BADGER: "sit" }, face: { GALIANT: 1 }, cam: [20, 46, 1.2, 28, 43, 1.24] }], ["BADGER", "Old station. Drink.", { face: { GALIANT: -1 }, cam: [0, 58, 1.42], hold: 0.8 }]] },
  ],
  // LOW SKY: the people under it
  sky_in: [
    { music: "cold", amb: "rain", set: "town", dark: 1, title: "KESTREL II, ELEVEN DAYS WITHOUT LIGHTS", sounds: [[1.4, "rumble", 0.5], [6.5, "rumble", 0.4]], cam: [12, 52, 1.1, 4, 64, 1.34],
      cast: [{ who: "KID", hat: 3, kid: 1, x: -8, y: 87.2, h: 29, pose: "ledge", face: 1, rim: "#aebfde" }, { who: "GRAN", x: 17, y: 83.6, h: 40, pose: "slump", face: -1, coat: 1, light: -1, rim: "#aebfde", walk: [92, 17, 0.4, 4.0] }],
      lines: [["GRAN", "Lamp out, little one. They look for the lights."], ["KID", "What do they want?"], ["GRAN", "The sun. The same as they wanted over Calder. We're just what's under it."], ["KID", "Then how do the good ones find us?", { close: 1 }], ["GRAN", "...Come inside.", { cam: [4, 66, 1.35], hold: 0.8 }]] },
  ],
  sky_out: [
    { music: "warm", set: "town", t: 10, title: "THAT EVENING", sounds: [[1.5, "flyby", 0.5]], cam: [-10, 52, 1.14, 3, 61, 1.32],
      cast: [{ who: "KID", hat: 3, kid: 1, x: -8, y: 87.2, h: 29, pose: "ledge2", face: 1, rim: "#ffc890", back: "#7a4a34" }, { who: "GRAN", x: 12, y: 87.2, h: 40, pose: "sit", face: -1, light: -1, rim: "#ffc890", back: "#7a4a34" }],
      lines: [["KID", "There's only two of them."], ["GRAN", "Two was enough.", { cam: [3, 67, 1.6] }], ["KID", "I'm going to fly one of those.", { close: 1 }], ["GRAN", "Soup first.", { set: { cast: [{ who: "KID", hat: 3, kid: 1, x: -6, y: 83.6, h: 28, view: "back", rim: "#ffc890", back: "#7a4a34" }, { who: "GRAN", x: 9, y: 83.6, h: 40, view: "back", coat: 1, rim: "#ffc890", back: "#7a4a34", light: -1 }] }, cam: [0, 58, 1.3], hold: 1 }]] },
  ],
  // THE LONG HALL: he has a plan, and what was in there
  hall_in: [
    { music: "warm", set: "mess", night: 1, cans: 1, menu: ["SOUP", "SOUP", "-PEAS"], title: "MESS DECK, 4 AM", cam: [-14, 50, 1.1, 4, 60, 1.36],
      cast: [{ who: "GALIANT", x: 0, y: 76.8, h: 45, pose: "sit", face: 1 }, { who: "BADGER", x: 30, y: 87, h: 48, pose: "rub", face: -1, light: -1, walk: [128, 30, 0.2, 3.4] }],
      lines: [["BADGER", "It's four in the morning. Are those my cans?"], ["GALIANT", "It's the loading hall. The cans are doors. They shut behind you, one after the other.", { cam: [2, 62, 1.9] }], ["BADGER", "And the peas?"], ["GALIANT", "Us.", { cam: [-10, 67, 2.9] }], ["BADGER", "Why am I the small one?", { pose: { BADGER: "arms" }, close: 1 }], ["GALIANT", "You're the fast one."], ["BADGER", "...I like this plan.", { pose: { BADGER: "hips" }, cam: [14, 60, 1.4], hold: 0.6 }]] },
  ],
  hall_out: [
    { music: "cold", set: "bay", ships: [], title: "WHAT WAS BEHIND THE LAST DOOR", cam: [10, 34, 1.3, 0, 50, 1.1], sounds: [[0.5, "rumble", 0.3]],
      see: [0.8, 2.3, -2], parts: (c, W, t) => STG.bone(c, 14, 38, 66, t),
      cast: [{ who: "GALIANT", x: -28, y: 91, h: 45, pose: "chin", face: 1 }, { who: "BADGER", x: -48, y: 91.6, h: 48, pose: "look", face: 1 }],
      lines: [["BADGER", "So that's what they were loading. Bones."], ["GALIANT", "It's not decoration. It's the hull. They hunt something the size of a station and build a ship inside it.", { pose: { GALIANT: "point" } }], ["BADGER", "Hunt what?"], ["GALIANT", "Nobody has seen one alive in a hundred years."],
        ["GALIANT", "I read their loading list. It's the same word on every line. I think it means \"cold\".", { pose: { GALIANT: "stand" }, face: { GALIANT: -1 }, close: 1 }], ["BADGER", "Cold?"], ["GALIANT", "Their own suns are dying, Badger. They're not angry at us. They're freezing.", { over: ["BADGER", "GALIANT"], side: 1, close: 2.2 }], ["BADGER", "...Great. Now I feel bad AND I hate corridors.", { pose: { BADGER: "slump" }, cam: [-22, 58, 1.4], hold: 0.8 }]] },
  ],
  // LONG SHADOW: nobody has done it in nine years
  shadow_in: [
    { music: "brief", set: "brief", holo: "tower", title: "BRIEFING ROOM", sounds: [[0.3, "ui", 0.6]], cam: [0, 42, 1.08, 0, 50, 1.16],
      cast: [{ who: "COMMAND", x: -46, y: 92, h: 49, pose: "point", face: 1, coat: 1 }, { who: "GALIANT", x: 40, y: 92, h: 44, pose: "stand", face: -1, light: -1 }, { who: "BADGER", x: 59, y: 92, h: 46, pose: "arms", face: -1, light: -1 }],
      lines: [["COMMAND", "A Dominion. It comes before the harvest. It holds the sun still, so the rest can feed."], ["COMMAND", "If it finishes docking, Kestrel has about a month.", { cam: [0, 40, 1.4] }], ["COMMAND", "Nobody has brought one down in nine years.", { over: ["BADGER", "COMMAND"], side: -1, pose: { COMMAND: "back" }, close: 1 }], ["BADGER", "Who tried?", { pose: { COMMAND: "back" } }], ["COMMAND", "People with more ships than you."], ["GALIANT", "If it goes wrong up there, who comes to get us?", { over: ["COMMAND", "GALIANT"], side: 1, close: 1 }], ["COMMAND", "That will be all, pilots."], ["BADGER", "That's a no, G.", { face: { BADGER: -1 }, close: 1, hold: 0.6 }]] },
  ],
  shadow_out: [
    () => {
      const folk = []; for (let i = 0; i < 16; i++) { const a = i / 15, k = i % 5; folk.push({ who: "FOLK", hat: 1 + i % 3, x: (i % 2 ? 1 : -1) * (39 + a * 44), y: 87 + (i % 3) * 1.5, h: 37 + (i * 7 % 5), pose: ["talk", "hips", "salute", "open", "back"][k], face: i % 2 ? -1 : 1, rim: "#5f84ad", light: i % 2 ? -1 : 1 }); }
      return { music: "warm", set: "bay", ships: ["left", "right"], title: "THE FIRST DOMINION IN NINE YEARS", sounds: [[0.4, "perfect", 0.5]], cam: [0, 44, 1.04, 0, 56, 1.26],
        cast: folk.concat([{ who: "COMMAND", x: -21, y: 92, h: 48, pose: "back", face: 1, coat: 1 }, { who: "BADGER", x: 7, y: 92, h: 46, pose: "hips", face: -1, light: -1 }, { who: "GALIANT", x: 27, y: 92, h: 43, pose: "slump", face: -1, light: -1 }]),
        lines: [["COMMAND", "The Wardens thank you, Badger.", { over: ["BADGER", "COMMAND"], side: -1 }], ["BADGER", "Badger and Galiant.", { pose: { BADGER: "open" }, face: { BADGER: 1 }, cam: [10, 58, 1.7] }], ["COMMAND", "The report has one line for a name."], ["BADGER", "Then write small.", { pose: { BADGER: "arms" }, face: { BADGER: -1 }, close: 1 }], ["GALIANT", "It's fine, Badger."], ["BADGER", "It's not fine. One day a whole fleet is going to shout your name, G. And I'll say I knew you when you hit a wall.", { pose: { BADGER: "open" }, face: { BADGER: 1 }, cam: [12, 58, 1.7, 13, 57, 1.9], hold: 1 }]] };
    },
  ],
  // BONE THRONE: the boat
  bone_in: [
    { music: "warm", set: "bay", ships: ["left", "right"], title: "LAST RUN OF THE WEEK", cam: [-10, 50, 1.08, 0, 62, 1.34],
      cast: [{ who: "BADGER", x: -13, y: 79, h: 43, pose: "ledge2", face: 1 }, { who: "GALIANT", x: 14, y: 79, h: 41, pose: "sit", face: -1, light: -1 }],
      prop: (c) => STG.crates(c),
      front: (c) => STG.boat(c, -7.4, 56.2, 1, -0.08),
      lines: [["BADGER", "Look at her. One sail, two cabins. The engine's dead, so she's cheap.", { cam: [-4, 58, 2.0] }], ["GALIANT", "I can fix an engine."], ["BADGER", "I know you can. Why do you think I picked the one with two cabins?", { cam: [-1, 60, 1.5] }], ["GALIANT", "...What's she called?", { close: 2.2 }], ["BADGER", "Nothing yet. We'll think of a name when we get back.", { cam: [0, 60, 1.36], hold: 1.2 }]] },
  ],
  // the end of the act. The first part depends on what happened at Haven
  act_end: [
    () => {
      const st = LV.loadSave().story || {}, n = st.rescued || [], go = st.haven === "go", M = n.includes("MARIGOLD"), who = n[0] || "";
      const lines = go ? [["COMMAND", "Both prototypes recovered. The board is very pleased. You're moving up a rank, pilot."], ["GALIANT", "And Haven?", { close: 2 }], ["COMMAND", "What about Haven?", { cam: [4, 56, 1.3], hold: 1.2 }]]
        : !n.length ? [["COMMAND", "You disobeyed an order and nothing came of it. We'll keep this out of the report."], ["GALIANT", "Marigold. Old Tomas. Second Wind. Little Sister.", { close: 2 }], ["COMMAND", "What is that?"], ["GALIANT", "Your report.", { close: 2.3, hold: 1.2 }]]
          : M ? [["MARIGOLD", "Pilot? It's Marigold. We're far away and everybody is loud. I put out two bowls."], ["GALIANT", "...Just one.", { close: 2.2 }], ["MARIGOLD", "Then the other one waits.", { cam: [2, 58, 1.3], hold: 1.2 }]]
            : [[who, "Pilot? We got out. We're a long way off now. Marigold didn't make it."], ["GALIANT", "I know. I saw.", { close: 2.2 }], [who, "She told everyone your name. I thought you should know that.", { cam: [2, 58, 1.3], hold: 1.2 }]];
      return { music: "cold", set: "bay", ships: ["right"], title: "WARDEN TEST HANGAR", wait: 2.6, cam: [-20, 48, 1.12, 2, 60, 1.3],
        cast: [{ who: "GALIANT", x: 14, y: 79, h: 41, pose: "slump2", face: -1, light: -1 }],
        prop: (c) => { STG.crates(c); c.save(); c.translate(-13, 79.6); c.scale(0.8, 0.22); STG.boat(c, 0, 0, 1, 0.3); c.restore(); },
        lines };
    },
    { music: "end", set: "galaxy", t: 18.5, sounds: [[0.2, "rumble", 0.45], [10.4, "boom", 0.3], [12.4, "perfect", 0.5], [15.2, "ui", 0.7], [15.75, "ui", 0.7]], cam: [0, 50, 1, 0, 50, 1.0], still: 1 },
  ],
};
