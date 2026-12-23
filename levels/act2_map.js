// levels/act2_map.js - the map of Act 2 (V1.34.0). Same fields as act1_map.js. Names, places and news can be changed freely.
window.GH_MAPS = window.GH_MAPS || {};
GH_MAPS[2] = {
  system: "Sable",
  sides: { W: ["WARDENS", "#4ab8ff"], H: ["HARVESTERS", "#ff7a2a"], X: ["CONTESTED", "#ffd24a"] },
  sun: [0.5, 1.5],
  places: {
    l11: { at: [0.07, 0.64], art: "posts", place: "The border", hold: ["H", "X"], news: [["One pilot wanted for a quiet patrol", "before"], ["The border is not listening anymore", "after"]] },
    l12: { at: [0.165, 0.30], art: "fronts", place: "Ferro's Gap", hold: ["X", "X"], news: [["Every ship to Ferro's Gap", "before"], ["Third Fleet has left", "after"]] },
    l13: { at: [0.265, 0.68], art: "trail", place: "Past the last beacon", hold: ["H", "H"], news: [["Comet Two is late", "before"], ["Search for Comet Two is over", "after"]] },
    l14: { at: [0.36, 0.3], art: "darksun", place: "Sable's second sun", hold: ["H", "X"], news: [["Sable went dark", "before"], ["It was on for eleven seconds", "after"]] },
    l15: { at: [0.465, 0.68], art: "shadow", place: "A dead moon", hold: ["H", "X"], news: [["Something out there flies like a Warden", "before"], ["Nobody asks Galiant about it", "after"]] },
    l16: { at: [0.56, 0.3], art: "dock", place: "Lantern dock", hold: ["W", "W"], news: [["Test pilot asks for scrap metal", "before"], ["What IS that ship?", "after"]] },
    l17: { at: [0.66, 0.68], art: "road", place: "The Bone Road", hold: ["H", "X"], news: [["Convoys, always the same way", "before"], ["We know where it is", "after"]] },
    l18: { at: [0.76, 0.3], art: "eater", place: "The Sun Eater", hold: ["H", "H"], news: [["All fleets, one target", "before"], ["The shield is down", "after"]] },
    l19: { at: [0.86, 0.68], art: "throat", place: "Inside", hold: ["H", "H"], news: [["One ship fits through the gap", "before"], ["It is burning from the inside", "after"]] },
    l20: { at: [0.945, 0.32], art: "dread", place: "Still the Sun Eater", hold: ["H", "W"], news: [["Everyone has jumped. Almost everyone", "before"], ["First Dreadnaught kill. Ever", "after"]] },
  },
};
