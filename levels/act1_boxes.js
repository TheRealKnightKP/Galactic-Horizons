// levels/act1_boxes.js - the flight recorders of the four test pilots who came before (V1.31.0). box.js finds and plays them.
//
// DRAFT by Claude, from Franco's outline (the pilots are missing, and something took them). Franco: change any line you like, the words are only here.
//   at: where the wreck is.  who, n: whose recording, first or second.  says: the recording.  then: what the two of you say after it (only if Badger is there)
//   watch: after this one, something stands very far away for a moment
window.GH_BOXES = {
  l09: { at: [4300, 430], who: "TOVA", n: 1, says: [["TOVA", "Test log. Tova, Comet one, day four. Rin says hi. Rin, say hi."], ["RIN", "I'm not saying hi to a box."]], then: [["GALIANT", "Badger. That's a Comet."], ["BADGER", "That's Tova's. ...Turn it off, G. Please."]] },
  l01: { at: [5600, 2930], who: "RIN", n: 1, says: [["RIN", "Rin, Comet two. The belt is quiet. Tova would say too quiet, and I'd tell her she's seen too many films."], ["RIN", "There's a light behind the third rock. I blink mine, and it blinks back."]], then: [["GALIANT", "Which one is the third rock?"], ["BADGER", "We're not looking for it."]] },
  l02: { at: [3000, 320], who: "MILO", n: 1, says: [["MILO", "Milo, Comet three. I'm wearing Badger's jacket. Nobody tell Badger."], ["MILO", "That light is back. It isn't a light, though. It's an engine. It sounds just like mine."]], then: [["BADGER", "I KNEW he had it."], ["BADGER", "...I knew he had it."]] },
  l03: { at: [5500, 3310], who: "OSK", n: 1, says: [["OSK", "Osk, Comet four. Command says there are six Comets and two of them are in the hangar."], ["OSK", "I can count, Command. One, two, three, and me. So who is that?"]], then: [["GALIANT", "They only ever built six."], ["BADGER", "I know how many they built."]] },
  l06: { at: [8650, 330], who: "TOVA", n: 2, watch: 1, says: [["TOVA", "Tova. I went after the light. I know, Rin. I know."], ["TOVA", "It's a ship. It's a Comet. It has a scratch on the left wing, from when I hit the dock."], ["TOVA", "...I'm IN the one with the scratch."]], then: [["GALIANT", "What does that mean?"], ["BADGER", "It means we fly home."]] },
  l07: { at: [4860, 3840], who: "RIN", n: 2, watch: 1, says: [["RIN", "She came back. Tova came back! She's right next to me."], ["RIN", "Her engine is running and she isn't saying anything. And I know Tova. Tova never stops talking."]], then: [["GALIANT", "Did she? Come back?"], ["BADGER", "No."]] },
  l04: { at: [430, 6500], who: "MILO", n: 2, watch: 1, says: [["MILO", "There's three of them now. They fly in formation. We never flew that well."], ["MILO", "They're not shooting. They left a place open, on the left."], ["MILO", "I think it's for me."]], then: [["BADGER", "Milo, you idiot. You run."], ["GALIANT", "He can't hear you."], ["BADGER", "I know he can't hear me."]] },
  l05: { at: [2650, 3260], who: "OSK", n: 2, watch: 1, says: [["OSK", "If somebody finds this. They don't hunt you. They wait until you stop running."], ["OSK", "There's a place for me now. And there's one more after it. Badger, if this is you, don't come look"]], then: [["GALIANT", "One more place."], ["BADGER", "Turn it off."]] },
};
// all eight: the locker room, some other night (cut.js)
window.GH_CUTS.eight = [
  { music: "cold", set: "lockers", boxes: 1, t: 15.5, wait: 2.4, title: "TEST PILOT QUARTERS, AFTER", cam: [-6, 50, 1.04, 16, 50, 1.2],
    cast: [{ who: "GALIANT", x: 55, y: 90, h: 44, pose: "slump", face: -1, light: -1 }],
    lines: [["GALIANT", "Tova. Rin. Milo. Osk."], ["GALIANT", "Four places. And one more after it."], ["GALIANT", "Badger, it's me. Pick up."], ["GALIANT", "...Pick up."]] },
];
