// levels/act2_lines.js - Act 2: what is said, and the scenes (V1.33.0). Only THE DARK SUN so far.
//
// DRAFT by Claude, from Franco's outline. Franco: change any line you like. Badger is not here anymore, so Galiant talks to nobody.
//   start, e1, end ... play while you fly, like in act1_lines.js.  meet: the first is said before it comes, the rest after it.  say_<something>: snuffer.js says when
GH_LINES.l14 = {
  start: [["GALIANT", "Wing check."], ["GALIANT", "...Right. There's no wing."]],
  e1: [["GALIANT", "They went for the light. Not for me. For the light."]],
  meet: [["GALIANT", "A lamp. Somebody's still here."], ["GALIANT", "Headlight off. Headlight off, headlight off."]],
  say_sees: [["GALIANT", "It's looking at me. How is it looking at me? Oh. The light."]],
  say_lamp: [["GALIANT", "One gate, three lamps. And every lamp is a dinner bell."]],
  say_power: [["GALIANT", "That's all three. The gate has power."], ["GALIANT", "And it's sitting in front of the gate. Of course it is."]],
  say_choke: [["GALIANT", "It didn't like that. The outside is armor. The inside isn't."]],
  say_throat: [["GALIANT", "It holds the light in its throat first. Now!"]],
  say_hint: [["GALIANT", "Nothing gets through. But it opens up for anything that glows."]],
  say_half: [["GALIANT", "It's full. It can't hold it all in."]],
  say_off: [["GALIANT", "It put my light out. It just... put it out."]],
  say_last: [["GALIANT", "One more. Come on. Eat."]],
  end: [["GALIANT", "It's on. The sun is on!"], ["GALIANT", "Badger, look at--"], ["GALIANT", "...Never mind."]],
};
Object.assign(GH_CUTS, {
  sun_in: [
    { music: "cold", set: "lockers", title: "TEST PILOT QUARTERS", cam: [14, 47, 1.1, 4, 52, 1.2],
      cast: [{ who: "GALIANT", x: 12, y: 90, h: 44, pose: "stand", face: -1 }],
      lines: [["GALIANT", "Command lost a whole system. One sun, went dark in an afternoon. They asked who wants to go and look."], ["GALIANT", "You would have said yes before they finished the sentence."], ["GALIANT", "So I said yes."]] },
    { music: "cold", set: "darksun", t: 9, wait: 1.8, title: "SABLE", sounds: [[0.4, "rumble", 0.5], [6.2, "roar", 0.3]], cam: [-4, 50, 1.0, 5, 50, 1.12],
      lines: [["GALIANT", "Your dad said they eat suns. And I said no, they just turn them off."], ["GALIANT", "I drew you a diagram."]] },
  ],
  sun_out: [
    { music: "cold", set: "darksun", live: 4.4, t: 12, wait: 1.2, sounds: [[4.4, "rumble", 0.6]], cam: [6, 50, 1.1, -2, 50, 1.0],
      lines: [["GALIANT", "See? Somebody only had to switch it back on."], ["GALIANT", "...No. No, it's going out again."], ["GALIANT", "There was only a little left. The rest is gone."], ["GALIANT", "You were right, Badger. They eat them."], ["GALIANT", "I owe you lunch."]] },
  ],
});
