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
};
