// levels/act1_scenes.js - the scenes between the missions of Act 1 (V1.26.0). cut.js plays them and explains every field.
//
// DRAFT by Claude, from Franco's outline. Franco: change any line you like. The words are only here.
window.GH_CUTS = {
  // a new story starts here, and goes straight into the simulator
  opening: [
    { set: "sun", t: 7.5, wait: 1.6, sounds: [[0.2, "rumble", 0.5], [3.6, "roar", 0.35]], cam: [4, 50, 1.02, 10, 48, 1.12], lines: [["BADGER", "My dad says they eat suns."], ["GALIANT", "They don't eat them. They turn them off."]] },
    { music: "warm", set: "roof", ships: 0.9, title: "KESTREL, TWELVE YEARS AGO", sounds: [[1.6, "flyby", 0.5]], cam: [-4, 62, 1.42, 1, 60, 1.56],
      cast: [{ who: "GALIANT", kid: 1, x: -9, y: 78, h: 24, pose: "ledge", face: 1 }, { who: "BADGER", kid: 1, x: 6, y: 78, h: 25.5, pose: "ledge2", face: -1, light: -1 }],
      lines: [["BADGER", "Which one is that?"], ["GALIANT", "Starlight, mark two. The left engine is loud. Somebody should look at it."], ["BADGER", "I'm going to fly one of those."], ["GALIANT", "I'm going to fix the engine."]] },
    { music: "warm", set: "hall", comet: 1, title: "WARDEN ACADEMY, LAST YEAR", cam: [2, 59, 1.02, -2, 58, 1.12],
      cast: [{ who: "GALIANT", x: -13, y: 88, h: 47, pose: "stand", face: 1 }, { who: "BADGER", x: 11, y: 88, h: 49, pose: "talk", face: -1, light: -1 }],
      lines: [["BADGER", "They picked me, G! Test pilot! Prototypes!"], ["GALIANT", "Which ones? What engine? Is it a twin core?"], ["BADGER", "It's classified. I can't even tell you it's classified."], ["BADGER", "I'll call you, okay?"]] },
    { music: "cold", set: "sim", title: "TODAY, 4 AM", pod: [-24, 66], cam: [6, 48, 1.0, -8, 55, 1.2],
      cast: [{ who: "GALIANT", x: -30, y: 66, h: 45, pose: "pod", face: 1 }],
      lines: [["GALIANT", "He never called."], ["GALIANT", "Okay. One more run."]] },
  ],
  // after the simulator
  sim_end: [
    { set: "sim", board: "galiant", t: 3.4, wait: 2.2, pod: [-24, 66], sounds: [[1.0, "perfect", 0.5]], cam: [14, 41, 1.12, -4, 53, 1.04],
      cast: [{ who: "GALIANT", x: -30, y: 66, h: 45, pose: "podup", face: 1 }],
      lines: [["GALIANT", "Sorry, Badger."], ["GALIANT", "Best score this room has ever seen. And the exam is in four hours."]] },
    { set: "exam", t: 6.4, title: "FOUR HOURS LATER, A REAL SHIP", sounds: [[3.5, "boom", 0.6], [4.5, "ui", 0.9]], cam: [0, 50, 1.0, 4, 50, 1.06] },
    { set: "office", cam: [-4, 59, 1.02, 2, 59, 1.12],
      cast: [{ who: "INSTRUCTOR", x: 25, y: 91, h: 50, pose: "back", face: -1, coat: 1, light: 1 }, { who: "GALIANT", x: -12, y: 91, h: 46, pose: "slump", face: 1, light: 1, rim: "#ff9a5a" }],
      lines: [["INSTRUCTOR", "The best simulator score in the history of this academy. And you flew a real ship into a real wall."], ["GALIANT", "In the simulator the wall is four meters further back."], ["INSTRUCTOR", "There is one job left that doesn't ask for a passed exam. The last pilots didn't come back to complain about it."], ["GALIANT", "Test pilot."]] },
  ],

  // FIRST FLIGHT: before and after
  test_in: [
    { set: "bay", ships: [["Comet", 12, 60]], title: "WARDEN TEST HANGAR", cam: [16, 50, 1.16, 4, 60, 1.0],
      cast: [{ who: "GALIANT", x: -22, y: 90, h: 38, pose: "stand", face: 1 }, { who: "INSTRUCTOR", x: -38, y: 91, h: 41, pose: "back", face: 1, coat: 1 }],
      lines: [["INSTRUCTOR", "The Comet. It has no manual. Nobody has brought one back in one piece to write about."], ["GALIANT", "Twin core. Folding wings. Is that a rotary gun? Can I touch it?"], ["INSTRUCTOR", "You are supposed to fly it."], ["GALIANT", "Oh. Right."]] },
  ],
  test_out: [
    { music: "warm", set: "bay", ships: [["Badger", -30, 50], ["Comet", 34, 50]], title: "THAT NIGHT", cam: [-8, 56, 1.04, 0, 65, 1.22],
      cast: [{ who: "BADGER", x: -13, y: 79, h: 43, pose: "lounge", face: 1 }, { who: "GALIANT", x: 14, y: 79, h: 41, pose: "sit", face: -1, light: -1 }],
      prop: (c) => { c.fillStyle = "#0c1626"; c.fillRect(-22, 80, 18, 14); c.fillRect(5, 80, 18, 14); c.fillStyle = "#31486c"; c.fillRect(-22, 80, 18, 0.5); c.fillRect(5, 80, 18, 0.5); },
      lines: [["GALIANT", "You said you'd call."], ["BADGER", "It's classified."], ["GALIANT", "You could have called and said it's classified."], ["BADGER", "...That's actually really smart."], ["BADGER", "Everyone who came here with me is gone, G. I didn't want you to come looking."], ["GALIANT", "I didn't come looking. I hit a wall."], ["BADGER", "Best news I've had all year."]] },
  ],

  // SIMULATOR 5 (not one of the ten): before, and after. The report is what it really counted about you
  echo_in: [
    { set: "sim", board: "five", title: "WARDEN ACADEMY, 4 AM", pod: [-24, 66], sounds: [[0.4, "warn", 0.4]], cam: [14, 44, 1.05, -6, 54, 1.18],
      cast: [{ who: "GALIANT", x: -30, y: 66, h: 45, pose: "pod", face: 1 }],
      lines: [["GALIANT", "I built this one when I was fifteen. Nobody wanted to fly against me at four in the morning."], ["GALIANT", "So I made somebody. It watches how I fly, and then it flies like that."], ["GALIANT", "...I never turned it off."]] },
  ],
  echo_out: [
    { set: "report", t: 8.5, sounds: [[0.3, "check", 0.5]], cam: [0, 52, 1.0, 0, 52, 1.03] },
    { set: "sim", board: "five", pod: [-24, 66], cam: [4, 50, 1.02, -8, 55, 1.2],
      cast: [{ who: "GALIANT", x: -30, y: 66, h: 45, pose: "podup", face: 1 }],
      lines: [["GALIANT", "So that's what I look like from the outside."], ["SIM 5", "New version ready."], ["GALIANT", "Of course it is."]] },
  ],

  // LANTERN: before and after. After depends on who got away
  lantern_in: [
    { set: "patrol", t: 5, wait: 1.4, title: "PICKET STATION, THREE WEEKS LATER", sounds: [[0.6, "flyby", 0.5]], cam: [-4, 50, 1.0, 4, 51, 1.08],
      lines: [["BADGER", "Three weeks and you haven't hit a single wall."], ["GALIANT", "There aren't any walls out here."], ["BADGER", "See? You found the right job."]] },
  ],
  lantern_out: [
    () => {
      const st = ((LV.loadSave().story || {}).l09) || { saved: [], lost: [] }, n = st.saved.length, W = ["Nobody", "One boat", "Two boats", "Three boats", "Four boats", "Five boats", "All six"][n], folk = [];
      for (let i = 0; i < n * 3; i++) { const a = i / Math.max(1, n * 3 - 1), k = i % 4 === 2; folk.push({ who: "FOLK", hat: 1 + i % 3, kid: k ? 1 : 0, coat: i % 5 === 0 ? 1 : 0, x: (i % 2 ? 1 : -1) * (31 + a * 46), y: 86 + (i % 3) * 1.5, h: k ? 23 : 35 + (i * 7 % 5), pose: ["stand", "hips", "talk", "back"][i % 4], face: i % 2 ? -1 : 1, rim: "#5f84ad", light: i % 2 ? -1 : 1 }); }
      return { music: "warm", set: "bay", title: "PICKET STATION, THAT EVENING", cam: [6, 52, 1.0, 0, 60, 1.2],
        cast: folk.concat([{ who: "BADGER", x: -22, y: 91, h: 45, pose: "hips", face: 1 }, { who: "GALIANT", x: -9, y: 91, h: 43, pose: n ? "stand" : "slump", face: 1 }, { who: "MARIGOLD", x: 13, y: 91, h: 43, pose: "talk", face: -1, coat: 1, light: -1 }], n ? [{ who: "KID", hat: 3, kid: 1, x: 3, y: 92, h: 25, pose: "stand", face: -1, light: -1 }] : []),
        lines: (n === 6 ? [["MARIGOLD", "All six boats. I counted twice, because I didn't believe it."]] : n ? [["MARIGOLD", W + " made it. " + st.lost.slice(0, 2).join(" and ") + (st.lost.length > 2 ? " and the others" : "") + " didn't. I want you to know the names."], ["GALIANT", "I'll remember them."]] : [["MARIGOLD", "None of the boats made it. The people in my hold are all that's left of Lantern."], ["GALIANT", "I'm sorry."], ["MARIGOLD", "You came. Nobody else did."]])
          .concat(n ? [["KID", "Are you heroes?"], ["GALIANT", "No. We're test pilots."], ["BADGER", "He's shy."]] : [], [["MARIGOLD", "We're moving to Haven. If you ever pass by, the soup is on me."]]) };
    },
  ],
  // THE BROKEN BELT: why it matters
  belt_in: [
    { music: "warm", set: "mess", menu: ["-SOUP", "-BREAD", "WATER"], food: "empty", title: "PICKET STATION, MESS DECK", cam: [6, 50, 1.02, -6, 52, 1.12],
      cast: [{ who: "BADGER", x: -13, y: 86, h: 47, pose: "sit", face: 1 }, { who: "GALIANT", x: 14, y: 86, h: 44, pose: "sit", face: -1, light: -1 }],
      lines: [["BADGER", "No soup. No bread. No anything."], ["GALIANT", "Every trader on this side of Kestrel comes through the belt. And somebody closed the belt."], ["BADGER", "So somebody closed lunch."], ["GALIANT", "Somebody closed a trade road, Badger."], ["BADGER", "That's what I said."]] },
  ],
  // RED TIDE: the order, and the lockers
  tide_in: [
    { set: "brief", holo: "drones", title: "BRIEFING ROOM", wait: 1.2, sounds: [[0.3, "ui", 0.6]], cam: [0, 54, 1.0, 2, 57, 1.14],
      cast: [{ who: "COMMAND", x: -44, y: 92, h: 49, pose: "back", face: 1, coat: 1 }, { who: "GALIANT", x: 40, y: 92, h: 44, pose: "stand", face: -1, light: -1 }, { who: "BADGER", x: 53, y: 92, h: 46, pose: "hips", face: -1, light: -1 }],
      lines: [["COMMAND", "Tide Station. We left it nine days ago. The drones moved in the same night."], ["GALIANT", "How many?"], ["COMMAND", "We stopped counting at four thousand. The prototypes need a live test."], ["BADGER", "Are we the test, or are the ships the test?"], ["COMMAND", "Yes."]] },
  ],
  tide_out: [
    { music: "cold", set: "lockers", title: "TEST PILOT QUARTERS", cam: [-14, 47, 1.08, 0, 52, 1.14],
      cast: [{ who: "GALIANT", x: -30, y: 90, h: 44, pose: "stand", face: 1 }, { who: "BADGER", x: 34, y: 90, h: 46, pose: "back", face: -1, light: -1 }],
      lines: [["GALIANT", "Tova and Rin. They're on the board in the sim room. Third and fourth."], ["BADGER", "Tova snored. Rin cheated at cards. Milo still has my jacket."], ["GALIANT", "Who empties the lockers?"], ["BADGER", "Nobody. I keep them shut."], ["GALIANT", "...Then nobody touches yours either."]] },
  ],
  // GLASS REEF: the paint, and the window
  reef_in: [
    { music: "warm", set: "bay", ships: [["Badger", 8, 58]], title: "WARDEN TEST HANGAR, LATE", cam: [14, 48, 1.1, 0, 60, 1.16],
      cast: [{ who: "GALIANT", x: -11, y: 90, h: 41, pose: "point", face: 1 }, { who: "BADGER", x: 32, y: 91, h: 44, pose: "talk", face: -1, light: -1 }],
      lines: [["GALIANT", "Hold the light still."], ["BADGER", "I am holding it still."], ["GALIANT", "You're dancing. And you painted it. White streaks?"], ["BADGER", "So you can find me out there."], ["GALIANT", "You're always in front of me, shouting. I can find you."], ["BADGER", "And if I stop shouting?"], ["GALIANT", "...Hold the light still."]] },
  ],
  reef_out: [
    { music: "warm", set: "mess", menu: ["SOUP", "BREAD", "MORE SOUP"], food: "mug", shade: 4.2, t: 11.5, title: "PICKET STATION, THAT NIGHT", sounds: [[5.4, "rumble", 0.5]], cam: [0, 53, 1.13, 10, 46, 1.02],
      cast: [{ who: "BADGER", x: -13, y: 86, h: 47, pose: "sit", face: 1 }, { who: "GALIANT", x: 14, y: 86, h: 44, pose: "sit", face: -1, light: -1 }],
      lines: [["BADGER", "To one second."], ["GALIANT", "You're drinking to the second I froze?"], ["BADGER", "You came back from it. That's what I'm drinking to."], ["GALIANT", "Did the lights just...?"], ["BADGER", "Old station. Drink."]] },
  ],
  // LOW SKY: the people under it
  sky_in: [
    { music: "cold", amb: "rain", set: "town", dark: 1, title: "KESTREL II, ELEVEN DAYS WITHOUT LIGHTS", sounds: [[1.4, "rumble", 0.5], [6.5, "rumble", 0.4]], cam: [6, 48, 1.02, 0, 58, 1.24],
      cast: [{ who: "KID", hat: 3, kid: 1, x: -8, y: 84, h: 24, pose: "ledge", face: 1, rim: "#9fb0d0" }, { who: "GRAN", x: 14, y: 92, h: 37, pose: "slump", face: -1, coat: 1, light: -1, rim: "#9fb0d0" }],
      lines: [["GRAN", "Lamp out, little one. They look for the lights."], ["KID", "Then how do the good ones find us?"], ["GRAN", "...Come inside."]] },
  ],
  sky_out: [
    { music: "warm", set: "town", t: 9, wait: 2.2, title: "THAT EVENING", sounds: [[1.5, "flyby", 0.5]], cam: [-4, 52, 1.08, 3, 54, 1.2],
      cast: [{ who: "KID", hat: 3, kid: 1, x: -8, y: 84, h: 24, pose: "ledge2", face: 1, rim: "#ffc890" }, { who: "GRAN", x: 12, y: 84, h: 36, pose: "sit", face: -1, light: -1, rim: "#ffc890" }],
      lines: [["KID", "There's only two of them."], ["GRAN", "Two was enough."], ["KID", "I'm going to fly one of those."], ["GRAN", "Soup first."]] },
  ],
  // THE LONG HALL: he has a plan
  hall_in: [
    { music: "warm", set: "mess", night: 1, cans: 1, menu: ["SOUP", "SOUP", "-PEAS"], title: "MESS DECK, 4 AM", cam: [-10, 50, 1.02, 4, 60, 1.32],
      cast: [{ who: "GALIANT", x: 0, y: 86, h: 44, pose: "sit", face: 1 }, { who: "BADGER", x: 37, y: 91, h: 47, pose: "hips", face: -1, light: -1 }],
      lines: [["BADGER", "It's four in the morning. Are those my cans?"], ["GALIANT", "It's the loading hall. The cans are doors. They shut behind you, one after the other."], ["BADGER", "And the peas?"], ["GALIANT", "Us."], ["BADGER", "Why am I the small one?"], ["GALIANT", "You're the fast one."], ["BADGER", "...I like this plan."]] },
  ],
  // LONG SHADOW: nobody has done it in nine years
  shadow_in: [
    { set: "brief", holo: "tower", title: "BRIEFING ROOM", wait: 1.2, sounds: [[0.3, "ui", 0.6]], cam: [0, 50, 1.0, 0, 55, 1.14],
      cast: [{ who: "COMMAND", x: -44, y: 92, h: 49, pose: "back", face: 1, coat: 1 }, { who: "GALIANT", x: 42, y: 92, h: 44, pose: "stand", face: -1, light: -1 }, { who: "BADGER", x: 55, y: 92, h: 46, pose: "hips", face: -1, light: -1 }],
      lines: [["COMMAND", "Nobody has brought down a Dominion in nine years."], ["BADGER", "Who tried?"], ["COMMAND", "People with more ships than you."], ["GALIANT", "If it goes wrong up there, who comes to get us?"], ["COMMAND", "That will be all, pilots."], ["BADGER", "That's a no, G."]] },
  ],
  shadow_out: [
    () => {
      const folk = []; for (let i = 0; i < 16; i++) { const a = i / 15, k = i % 5; folk.push({ who: "FOLK", hat: 1 + i % 3, x: (i % 2 ? 1 : -1) * (39 + a * 44), y: 86 + (i % 3) * 1.5, h: 37 + (i * 7 % 5), pose: ["talk", "hips", "stand", "point", "back"][k], face: i % 2 ? -1 : 1, rim: "#5f84ad", light: i % 2 ? -1 : 1 }); }
      return { music: "warm", set: "bay", ships: [["Badger", -23, 40], ["Comet", 25, 40]], title: "THE FIRST DOMINION IN NINE YEARS", sounds: [[0.4, "perfect", 0.5]], cam: [0, 50, 1.0, 0, 61, 1.28],
        cast: folk.concat([{ who: "COMMAND", x: -17, y: 91, h: 48, pose: "back", face: 1, coat: 1 }, { who: "BADGER", x: 6, y: 91, h: 46, pose: "hips", face: -1, light: -1 }, { who: "GALIANT", x: 20, y: 91, h: 43, pose: "slump", face: -1, light: -1 }]),
        lines: [["COMMAND", "The Wardens thank you, Badger."], ["BADGER", "Badger and Galiant."], ["COMMAND", "The report has one line for a name."], ["BADGER", "Then write small."], ["GALIANT", "It's fine, Badger."], ["BADGER", "It's not fine. One day a whole fleet is going to shout your name, G. And I'll say I knew you when you hit a wall."]] };
    },
  ],
  // BONE THRONE: the boat
  bone_in: [
    { music: "warm", set: "bay", ships: [["Badger", -32, 50], ["Comet", 36, 50]], title: "LAST RUN OF THE WEEK", cam: [-8, 55, 1.06, 0, 65, 1.3],
      cast: [{ who: "BADGER", x: -13, y: 79, h: 43, pose: "ledge2", face: 1 }, { who: "GALIANT", x: 14, y: 79, h: 41, pose: "sit", face: -1, light: -1 }],
      prop: (c) => { c.fillStyle = "#0c1626"; c.fillRect(-22, 80, 18, 14); c.fillRect(5, 80, 18, 14); c.fillStyle = "#31486c"; c.fillRect(-22, 80, 18, 0.5); c.fillRect(5, 80, 18, 0.5); },
      front: (c) => { c.save(); c.translate(-5.6, 52.6); c.rotate(-0.08); c.fillStyle = "#efe8d8"; c.fillRect(-4.6, -3.6, 9.2, 7.2); c.fillStyle = "#8fc4e8"; c.fillRect(-4, -3, 8, 6); c.fillStyle = "#2f6f9c"; c.fillRect(-4, 0.9, 8, 2.1); c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(0, -2.5); c.lineTo(0, 0.5); c.lineTo(2.4, 0.5); c.closePath(); c.fill(); c.fillStyle = "#c8483a"; c.beginPath(); c.moveTo(-2.4, 0.8); c.lineTo(2.8, 0.8); c.lineTo(1.9, 1.9); c.lineTo(-1.7, 1.9); c.closePath(); c.fill(); c.restore(); },
      lines: [["BADGER", "Look at her. One sail, two cabins. The engine's dead, so she's cheap."], ["GALIANT", "I can fix an engine."], ["BADGER", "I know you can. Why do you think I picked the one with two cabins?"], ["GALIANT", "...What's she called?"], ["BADGER", "Nothing yet. We'll think of a name when we get back."]] },
  ],
  // the end of the act. The first part depends on what happened at Haven
  act_end: [
    () => {
      const st = LV.loadSave().story || {}, n = st.rescued || [], go = st.haven === "go", M = n.includes("MARIGOLD"), who = n[0] || "";
      const lines = go ? [["COMMAND", "Both prototypes recovered. The board is very pleased. You're moving up a rank, pilot."], ["GALIANT", "And Haven?"], ["COMMAND", "What about Haven?"]]
        : !n.length ? [["COMMAND", "You disobeyed an order and nothing came of it. We'll keep this out of the report."], ["GALIANT", "Marigold. Old Tomas. Second Wind. Little Sister."], ["COMMAND", "What is that?"], ["GALIANT", "Your report."]]
          : M ? [["MARIGOLD", "Pilot? It's Marigold. We're far away and everybody is loud. I put out two bowls."], ["GALIANT", "...Just one."], ["MARIGOLD", "Then the other one waits."]]
            : [[who, "Pilot? We got out. We're a long way off now. Marigold didn't make it."], ["GALIANT", "I know. I saw."], [who, "She told everyone your name. I thought you should know that."]];
      return { music: "cold", set: "bay", ships: [["Comet", 34, 50]], title: "WARDEN TEST HANGAR", wait: 2.6, cam: [-10, 54, 1.04, 4, 64, 1.26],
        cast: [{ who: "GALIANT", x: 14, y: 79, h: 41, pose: "slump2", face: -1, light: -1 }],
        prop: (c) => { c.fillStyle = "#0b1424"; for (const k of [-1, 1]) { c.fillRect(-30 + k * 22 - 1.3, 38, 2.6, 39); c.fillRect(Math.min(-30 + k * 22, -30 + k * 13), 49, 9, 1.6); } c.fillStyle = "#0c1626"; c.fillRect(-22, 80, 18, 14); c.fillRect(5, 80, 18, 14); c.fillStyle = "#31486c"; c.fillRect(-22, 80, 18, 0.5); c.fillRect(5, 80, 18, 0.5); c.save(); c.translate(-13, 79.2); c.scale(0.8, 0.22); c.rotate(0.3); c.fillStyle = "#efe8d8"; c.fillRect(-4.6, -3.6, 9.2, 7.2); c.fillStyle = "#6fa8d0"; c.fillRect(-4, -3, 8, 6); c.restore(); },
        lines };
    },
    { music: "end", set: "galaxy", t: 18.5, sounds: [[0.2, "rumble", 0.45], [10.4, "boom", 0.3], [12.4, "perfect", 0.5], [15.2, "ui", 0.7], [15.75, "ui", 0.7]], cam: [0, 50, 1, 0, 50, 1.0] },
  ],
};
