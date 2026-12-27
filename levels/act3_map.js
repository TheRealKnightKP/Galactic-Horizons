// levels/act3_map.js - the map of Act 3, the first half (V1.44.0). Same fields as act1_map.js. Names, places and news can be changed freely.
//   eaters   the other eight Sun Eaters, on their way to Kestrel. days: how far they still are, one number for every mission you have finished
window.GH_MAPS = window.GH_MAPS || {};
GH_MAPS[3] = {
  system: "Vesper",
  sides: { W: ["WARDENS", "#4ab8ff"], H: ["HARVESTERS", "#ff7a2a"], X: ["CONTESTED", "#ffd24a"], E: ["ELDRITCH", "#7dff5a"] },
  sun: [0.5, 1.5], neb: [83, "#8a1f2c", "#2f6a3a"], glow: "#ff3a22",
  eaters: { from: "SABLE", to: "KESTREL", days: [21, 19, 16, 12, 14, 0] },
  places: {
    l21: { at: [0.115, 0.62], art: "moss", place: "Vesper Bay", hold: ["E", "X"], news: [["Vesper has not answered in two years", "before"], ["Something in the rain was singing", "after"]] },
    l22: { at: [0.30, 0.34], art: "ash", place: "The burnt one", hold: ["E", "E"], news: [["Harvester fleet asks nobody for help", "before"], ["They were running from it too", "after"]] },
    l23: { at: [0.50, 0.68], art: "gas", place: "The big storm", hold: ["E", "E"], news: [["No radio past this point", "before"], ["Eleven hours without a word", "after"]] },
    l24: { at: [0.70, 0.34], art: "dawn", place: "Where the day is slow", hold: ["E", "X"], news: [["Nine hundred degrees by noon", "before"], ["Every root points the same way", "after"]] },
    l25: { at: [0.90, 0.60], art: "redsun", place: "Next to the sun", hold: ["E", "X"], news: [["The ninth one has not moved", "before"], ["Vesper has no sun", "after"]] },
  },
};
