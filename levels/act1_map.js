// levels/act1_map.js - the map between the missions of Act 1 (V1.26.0). map.js draws it.
//   at: [x, y] on the map, 0 to 1     art: what is drawn there     hold: who controls it before you have finished it, and after
//   news: [[what it says, "before" or "after" that mission]]       only the news nearest to where you are now shows
// Franco: names, places and news can be changed freely.
window.GH_MAP = {
  system: "Kestrel",
  sides: { W: ["WARDENS", "#4ab8ff"], H: ["HARVESTERS", "#ff7a2a"], X: ["CONTESTED", "#ffd24a"] },
  sun: [0.5, 1.5],
  secret: { at: [0.05, 0.22] },      // SIMULATOR 5, once it has seen enough (rival.js)
  places: {
    l00: { at: [0.07, 0.64], art: "yard", place: "Warden Academy", hold: ["W", "W"], news: [["Exam today, 8 AM", "before"]] },
    l08: { at: [0.155, 0.30], art: "range", place: "Test range", hold: ["W", "W"], news: [["New test pilot wanted", "before"], ["Harvester scouts this close to home?", "after"]] },
    l09: { at: [0.26, 0.68], art: "lantern", place: "Lantern Station", hold: ["W", "W"], news: [["Nothing to report", "before"], ["Lantern's people are moving to Haven", "after"]] },
    l01: { at: [0.36, 0.3], art: "belt", place: "The Broken Belt", hold: ["H", "W"], news: [["A toll gate has closed the belt", "before"], ["Traders are back in the belt", "after"]] },
    l02: { at: [0.465, 0.68], art: "drones", place: "Tide Station, abandoned", hold: ["H", "W"], news: [["Drones, too many to count", "before"], ["Four test pilots still missing", "after"]] },
    l03: { at: [0.56, 0.3], art: "crystal", place: "The Reef", hold: ["X", "W"], news: [["Something big on long range", "before"], ["It passed under the Reef", "after"]] },
    l06: { at: [0.66, 0.68], art: "planet", place: "Kestrel II", hold: ["H", "W"], news: [["The towns have gone dark", "before"], ["The lights are back on", "after"]] },
    l07: { at: [0.76, 0.3], art: "hall", place: "Old loading hall", hold: ["H", "W"], news: [["Doors are opening by themselves", "before"], ["The hall is quiet", "after"]] },
    l04: { at: [0.86, 0.68], art: "tower", place: "The Shadow", hold: ["H", "W"], news: [["A Dominion is docked at the top", "before"], ["First Dominion kill in nine years", "after"]] },
    l05: { at: [0.945, 0.32], art: "haven", place: "Haven", hold: ["X", "H"], news: [["Four haulers wait at Haven", "before"], ["Haven does not answer", "after"]] },
  },
};
window.GH_MAPS = Object.assign(window.GH_MAPS || {}, { 1: window.GH_MAP });      // one page for every act (act2_map.js adds the next)
