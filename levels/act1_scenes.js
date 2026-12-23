// levels/act1_scenes.js - the scenes between the missions of Act 1 (V1.26.0). cut.js plays them and explains every field.
//
// DRAFT by Claude, from Franco's outline. Franco: change any line you like. The words are only here.
window.GH_CUTS = {
  // a new story starts here, and goes straight into the simulator
  opening: [
    { set: "sun", t: 7.5, wait: 1.6, sounds: [[0.2, "rumble", 0.5], [3.6, "roar", 0.35]], cam: [4, 50, 1.02, 10, 48, 1.12], lines: [["BADGER", "My dad says they eat suns."], ["GALIANT", "They don't eat them. They turn them off."]] },
    { set: "roof", ships: 0.9, title: "KESTREL, TWELVE YEARS AGO", sounds: [[1.6, "flyby", 0.5]], cam: [-4, 62, 1.42, 1, 60, 1.56],
      cast: [{ who: "GALIANT", kid: 1, x: -9, y: 78, h: 24, pose: "ledge", face: 1 }, { who: "BADGER", kid: 1, x: 6, y: 78, h: 25.5, pose: "ledge2", face: -1, light: -1 }],
      lines: [["BADGER", "Which one is that?"], ["GALIANT", "Starlight, mark two. The left engine is loud. Somebody should look at it."], ["BADGER", "I'm going to fly one of those."], ["GALIANT", "I'm going to fix the engine."]] },
    { set: "hall", comet: 1, title: "WARDEN ACADEMY, LAST YEAR", cam: [2, 59, 1.02, -2, 58, 1.12],
      cast: [{ who: "GALIANT", x: -13, y: 88, h: 47, pose: "stand", face: 1 }, { who: "BADGER", x: 11, y: 88, h: 49, pose: "talk", face: -1, light: -1 }],
      lines: [["BADGER", "They picked me, G! Test pilot! Prototypes!"], ["GALIANT", "Which ones? What engine? Is it a twin core?"], ["BADGER", "It's classified. I can't even tell you it's classified."], ["BADGER", "I'll call you, okay?"]] },
    { set: "sim", title: "TODAY, 4 AM", pod: [-24, 66], cam: [6, 48, 1.0, -8, 55, 1.2],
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
    { set: "bay", ships: [["Badger", -30, 50], ["Comet", 34, 50]], title: "THAT NIGHT", cam: [-8, 56, 1.04, 0, 65, 1.22],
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
      return { set: "bay", title: "PICKET STATION, THAT EVENING", cam: [6, 52, 1.0, 0, 60, 1.2],
        cast: folk.concat([{ who: "BADGER", x: -22, y: 91, h: 45, pose: "hips", face: 1 }, { who: "GALIANT", x: -9, y: 91, h: 43, pose: n ? "stand" : "slump", face: 1 }, { who: "MARIGOLD", x: 13, y: 91, h: 43, pose: "talk", face: -1, coat: 1, light: -1 }], n ? [{ who: "KID", hat: 3, kid: 1, x: 3, y: 92, h: 25, pose: "stand", face: -1, light: -1 }] : []),
        lines: (n === 6 ? [["MARIGOLD", "All six boats. I counted twice, because I didn't believe it."]] : n ? [["MARIGOLD", W + " made it. " + st.lost.slice(0, 2).join(" and ") + (st.lost.length > 2 ? " and the others" : "") + " didn't. I want you to know the names."], ["GALIANT", "I'll remember them."]] : [["MARIGOLD", "None of the boats made it. The people in my hold are all that's left of Lantern."], ["GALIANT", "I'm sorry."], ["MARIGOLD", "You came. Nobody else did."]])
          .concat(n ? [["KID", "Are you heroes?"], ["GALIANT", "No. We're test pilots."], ["BADGER", "He's shy."]] : [], [["MARIGOLD", "We're moving to Haven. If you ever pass by, the soup is on me."]]) };
    },
  ],
};
