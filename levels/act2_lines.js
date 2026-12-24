// levels/act2_lines.js - Act 2: what is said, and the scenes (V1.33.0). 
//
// DRAFT by Claude, from Franco's outline. Franco: change any line you like. Badger is not here anymore, so Galiant talks to nobody.
//   start, e1, end ... play while you fly, like in act1_lines.js.  meet: the first is said before it comes, the rest after it.  say_<something>: snuffer.js says when
GH_LINES.l11 = {
  start: [["COMMAND", "Comet One, you are across the border. Radio silence from here."], ["GALIANT", "Copy. Badger, you hear that? They want us to..."], ["GALIANT", "Right."]],
  say_seen: [["GALIANT", "That thing just stopped on me. Out of the light. Out of the light."]],
  say_alarm: [["GALIANT", "It's calling everybody. Okay. Then everybody."]],
  e1: [["GALIANT", "It doesn't shoot. It just listens. Who listens to an empty border?"]],
  e2: [["GALIANT", "He'd have flown straight at them. Yelling."]],
  e3: [["GALIANT", "Three posts on one road. They're not watching for us. They're watching something of their own."]],
  boss: [["GALIANT", "There you are. You're the one they all talk to."]],
  end: [["GALIANT", "Command, Comet One. The border is quiet."], ["COMMAND", "Good work. Any contact with Comet Two?"], ["GALIANT", "No. Was I supposed to?"]],
};
GH_LINES.l12 = {
  start: [["COMMAND", "All ships, two lines. Comet One, go where you are needed."], ["GALIANT", "Who has the south?"], ["COMMAND", "Comet Two."]],
  n1: [["GALIANT", "North is clear for now."]],
  s1: [["BADGER", "South clear."], ["GALIANT", "Badger. Hey. I..."], ["BADGER", "I said it's clear, Comet One."]],
  say_low_n: [["ANVIL", "North line! We are taking everything over here!"]],
  say_low_s: [["OLD SONG", "South line is bending! Anyone!"], ["BADGER", "We're fine."]],
  say_fall_n: [["COMMAND", "Anvil is gone. The north line is gone."]],
  say_fall_s: [["BADGER", "Old Song is gone. You were busy, I guess."]],
  n3: [["ANVIL", "That's the last of them up here!"]],
  s3: [["BADGER", "Done here."], ["GALIANT", "Good flying."], ["BADGER", "Yeah."]],
  boss: [["COMMAND", "Dominion in the middle! It's going between the lines!"], ["GALIANT", "I've done one of these."]],
  end: [["COMMAND", "It's over. The gap is ours."], ["GALIANT", "Badger, wait. Can we just..."], ["COMMAND", "Comet Two has already jumped."]],
};
GH_LINES.l13 = {
  start: [["COMMAND", "Comet Two missed three check-ins. The signal is weak but it's moving."], ["GALIANT", "Three? You waited for THREE?"]],
  say_sig1: [["GALIANT", "Badger, I have your signal. Stay where you are."]],
  e1: [["GALIANT", "I don't have time for you!"]],
  say_sig2: [["GALIANT", "This is wrong. I'm getting closer. It should get stronger."]],
  e2: [["GALIANT", "Come on, say something. Say something stupid."]],
  say_sig3: [["BADGER", "...G? You're loud. Why is it so loud in here..."], ["GALIANT", "Badger! I see you! Two minutes!"]],
  say_scan1: [["GALIANT", "His wing. They didn't take this one. It's clean."]],
  say_scan2: [["GALIANT", "He painted these himself. You can see where he ran out of white."]],
  say_scan3: [["GALIANT", "That's the engine I told him to fix. He fixed it."]],
  parts: [["GALIANT", "Four pieces. That's what there is."]],
  boss: [["GALIANT", "No. You don't get these. You don't get ANY of these."]],
  end: [["GALIANT", "Command. I'm coming back."], ["COMMAND", "Both of you?"], ["GALIANT", "I have something in the hold. Don't ask me."]],
};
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
GH_LINES.l15 = {
  start: [["GALIANT", "Command, I'm at the moon. No lights. Nobody."], ["COMMAND", "...ant, say ag... breaking u..."], ["GALIANT", "Command?"]],
  at_w1: [["GALIANT", "That's patrol one. That's what's left of patrol one."]],
  w1: [["GALIANT", "One cut each. Straight through. Harvesters don't cut. Harvesters chew."], ["GALIANT", "They never even turned around."]],
  at_w2: [["GALIANT", "Wait. Those aren't ours. Those are THEIRS."]],
  w2: [["GALIANT", "Somebody out here is killing everybody."], ["GALIANT", "Two hits. Same second. From two sides."], ["GALIANT", "One ship can't do that. You need two ships that know each other. You need..."], ["GALIANT", "No."]],
  say_riv_hello: [["GALIANT", "Badger, it's ME!"], ["SHADOW", "It's me. It's me. It's me."]],
  say_riv_again1: [["SHADOW", "Again. Like the simulator."]],
  say_riv_again2: [["SHADOW", "He always gets up. We like that about him."]],
  say_riv_cross: [["SHADOW", "Crossfire!"], ["GALIANT", "That's OURS."]],
  say_riv_rally: [["SHADOW", "Your turn. My turn. Your turn."]],
  say_riv_trick: [["SHADOW", "You always do that one twice."]],
  say_riv_new: [["SHADOW", "That's new. When did you learn that? Who were you flying with?"]],
  say_riv_ph2: [["SHADOW", "You left. No. I left. Somebody left."], ["GALIANT", "I should have called you. That same night."]],
  say_riv_ph3: [["GALIANT", "I know you're in there. You pull left before you shoot. You ALWAYS pull left."]],
  say_riv_hes: [["SHADOW", "Shoot him. Shoot him."], ["BADGER", "...No."]],
  say_riv_last: [["GALIANT", "The button. It's..."], ["BADGER", "Hey, G. You still have that button?"]],
  say_riv_nag: [["BADGER", "Any time now. I can't hold them forever."]],
  tog1: [["GALIANT", "Crossfire?"], ["BADGER", "Crossfire."]],
  tog2: [["BADGER", "Nice one, G."], ["GALIANT", "Eject. Badger, EJECT!"], ["BADGER", "It's quiet. It's so quiet, for a second."]],
  tog3: [["GALIANT", "BADGER!"]],
};
GH_LINES.l16 = {
  start: [["DOCK", "That thing isn't rated! It isn't even PAINTED!"], ["GALIANT", "The left engine is loud. It's fine. It was always loud."]],
  e1: [["GALIANT", "It hits harder when it's hurt."], ["GALIANT", "Yeah. Me too."]],
  e2: [["DOCK", "What IS that ship?"], ["GALIANT", "Half of it is his."]],
  say_friends: [["MARIGOLD", "We heard Lantern was in trouble. We owe a boy a favor. Two boys."], ["GALIANT", "...One of them would have made a joke now."]],
  say_nobody: [["DOCK", "Nobody else is coming."], ["GALIANT", "I know."]],
  e3: [["GALIANT", "They're falling back. Good. I'm not done."]],
  boss: [["GALIANT", "Two of you. That's how it should be."]],
  end: [["DOCK", "Dock to... what do we call you?"], ["GALIANT", "Vengeance."]],
};
GH_LINES.l17 = {
  start: [["COMMAND", "Those are not warships. They carry light. A whole sun, one tank at a time."], ["GALIANT", "Where to?"], ["COMMAND", "That is what we want you to find out."]],
  say_away: [["GALIANT", "One got through. That's somebody's summer in there."]],
  e1: [["GALIANT", "They pop. They pop and the next one pops. Badger would have loved this."]],
  e2: [["GALIANT", "All of them going the same way. Nobody sends this much to nowhere."]],
  e3: [["COMMAND", "Vengeance, we have their heading. Something big is at the end of that road."], ["GALIANT", "How big?"], ["COMMAND", "We thought it was a planet."]],
  boss: [["GALIANT", "And you're the one who counts them."]],
  end: [["GALIANT", "Command, I see it. I see where they go."], ["GALIANT", "It's eating a sun. Right now. It's just... eating it."]],
};
GH_LINES.l18 = {
  start: [["COMMAND", "All ships. Three anchors hold up its shield. Break them and it's only a machine."], ["MERCY", "Only a machine, he says."]],
  e1: [["HAMMER", "Line is open! Go, Vengeance, go!"]],
  say_lance: [["MERCY", "It's lighting up! Everybody off that line!"], ["GALIANT", "It doesn't care what's in the way. So let's put something in the way."]],
  say_anchor1: [["COMMAND", "One down. The shield is flickering."]],
  say_anchor2: [["COMMAND", "Two! One more!"], ["GALIANT", "It's shooting faster. I think it noticed."]],
  say_anchor3: [["COMMAND", "Shield is down! The shield is DOWN!"]],
  boss: [["GALIANT", "Of course there's a big one in front of the door."]],
  end: [["COMMAND", "There's a gap between two of the jaws. It's narrow."], ["GALIANT", "How narrow?"], ["COMMAND", "One ship."]],
};
GH_LINES.l19 = {
  start: [["GALIANT", "It's warm in here. Why is it warm in here?"], ["GALIANT", "Right. The sun."]],
  c1: [["GALIANT", "One. It felt that. The walls moved."]],
  hub: [["GALIANT", "Left or right. Badger, left or... Left. We always went left."]],
  c2: [["GALIANT", "Two. It's getting louder."]],
  c3: [["GALIANT", "Three. Something just opened up ahead. I don't like that it opened."]],
  boss: [["GALIANT", "So that's what you did with all of them. You're keeping them."]],
  say_open: [["GALIANT", "It opens to breathe. When it opens, hit it."]],
  say_escape: [["COMMAND", "Vengeance, it's coming apart! Get out of there!"], ["GALIANT", "Getting out! Getting out!"]],
  end: [["GALIANT", "I'm out. I'm OUT!"]],
};
GH_LINES.l20 = {
  start: [["COMMAND", "That's it. It's burning from the inside. All ships, jump home!"], ["HAMMER", "See you at dinner, Vengeance!"], ["MERCY", "Mercy is away. Come on, boy, don't stay to watch."]],
  end: [["GALIANT", "Four haulers."], ["GALIANT", "That was for four haulers."]],
};
Object.assign(GH_CUTS, {
  road_in: [
    { music: "cold", set: "brief", place: "THE BONE ROAD", title: "WARDEN COMMAND", cam: [4, 50, 1.02, -2, 52, 1.12],
      cast: [{ who: "GALIANT", x: -14, y: 90, h: 46, pose: "stand", face: 1 }, { who: "COMMAND", x: 18, y: 90, h: 49, pose: "stand", face: -1, light: -1 }],
      lines: [["COMMAND", "You built a ship out of a wreck without asking anyone."], ["GALIANT", "Yes."], ["COMMAND", "Good. Take it there."]] },
  ],
  road_out: [
    { music: "cold", set: "eater", t: 9, wait: 1.6, title: "THE END OF THE ROAD", sounds: [[0.4, "rumble", 0.6]], cam: [-6, 50, 1.0, 6, 50, 1.14],
      lines: [["GALIANT", "That's the thing that does it. That's all of it, right there."], ["GALIANT", "Command? You're going to need everybody."]] },
  ],
  eat_in: [
    { music: "cold", set: "brief", place: "THE SUN EATER", title: "EVERYBODY WHO IS LEFT", cam: [-4, 50, 1.02, 2, 52, 1.14],
      cast: [{ who: "COMMAND", x: 18, y: 90, h: 49, pose: "stand", face: -1, light: -1 }, { who: "GALIANT", x: -14, y: 90, h: 46, pose: "stand", face: 1 }],
      lines: [["COMMAND", "It has eaten four suns. The next one on its road has nine billion people around it."], ["COMMAND", "So we are not going there to look at it."]] },
    { music: "warm", set: "eater", fleet: true, t: 7, wait: 0.8, sounds: [[0.6, "dash", 0.5], [1.4, "dash", 0.5], [2.0, "dash", 0.4]], cam: [4, 50, 1.12, -4, 50, 1.0],
      lines: [["COMMAND", "All fleets. One target."]] },
  ],
  eat_gap: [
    { music: "cold", set: "eater", near: true, solo: true, t: 9, wait: 1.0, sounds: [[0.3, "rumble", 0.6]], cam: [-3, 50, 1.0, 8, 50, 1.3],
      lines: [["COMMAND", "Only one ship fits in there. We can draw for it."], ["GALIANT", "I'm already inside, Command."]] },
  ],
  throat_in: [
    { music: "cold", set: "eater", near: true, solo: true, t: 6, wait: 1.0, sounds: [[0.2, "rumble", 0.6]], cam: [8, 50, 1.3, 10, 50, 1.5],
      lines: [["GALIANT", "Three cores and a heart. Kill the cores, then the heart, then leave."], ["GALIANT", "It's a list. I'm good with lists."]] },
  ],
  throat_out: [
    { music: "warm", set: "eater", near: true, burn: true, solo: true, out: true, t: 7, wait: 1.0, sounds: [[0.2, "boom", 0.6], [1.3, "boom", 0.5], [2.6, "boom", 0.6]], cam: [8, 50, 1.25, 0, 50, 1.0],
      lines: [["COMMAND", "He's out! The Vengeance is out!"], ["COMMAND", "All ships, all ships. Go home."]] },
  ],
  last_out: [
    { music: "warm", set: "eater", burn: true, free: 1.6, solo: true, t: 12, wait: 2.4, title: "SABLE", sounds: [[1.6, "boom", 0.7], [2.2, "rumble", 0.6]], cam: [0, 50, 1.16, 4, 50, 1.0],
      lines: [["GALIANT", "It's on. It's staying on."], ["GALIANT", "Badger, look at that."], ["GALIANT", "...I'll show you when I find you."]] },
    { music: "cold", set: "brief", place: "NINE MORE", title: "THREE DAYS LATER", cam: [-4, 50, 1.02, 2, 52, 1.16],
      cast: [{ who: "GALIANT", x: -14, y: 90, h: 46, pose: "stand", face: 1 }, { who: "COMMAND", x: 18, y: 90, h: 49, pose: "back", face: -1, light: -1 }],
      lines: [["COMMAND", "Nobody has ever killed a Dreadnaught. Nobody. I want you to hear that before I tell you the rest."], ["GALIANT", "What's the rest?"], ["COMMAND", "It had a map in it. There are nine more of those machines."], ["COMMAND", "And the way to them goes straight through the Eldritch."], ["GALIANT", "Good."], ["GALIANT", "That's where he is."]] },
  ],
  shadowb_in: [
    { music: "cold", set: "brief", place: "A DEAD MOON", title: "WARDEN COMMAND", cam: [-4, 50, 1.02, 2, 52, 1.14],
      cast: [{ who: "GALIANT", x: -14, y: 90, h: 46, pose: "stand", face: 1 }, { who: "COMMAND", x: 18, y: 90, h: 49, pose: "stand", face: -1, light: -1 }],
      lines: [["COMMAND", "Three patrols went to this moon. Nobody came back."], ["GALIANT", "Harvesters?"], ["COMMAND", "We don't know. The last one left its radio on. Eleven seconds of nothing, and then somebody says two words."], ["GALIANT", "What words?"], ["COMMAND", "\"Nice one.\""], ["GALIANT", "...I'll go."]] },
  ],
  shadowb_out: [
    { music: "cold", set: "patrol", solo: "Comet", cam: [0, 50, 1.0, 5, 50, 1.1], sounds: [[1.4, "boom", 0.3]], lines: [["GALIANT", "He's alive. They took him back, so he's alive."], ["GALIANT", "I'm not going to get him in this ship."]] },
  ],
  made_in: [
    { music: "cold", set: "lockers", title: "LANTERN DOCK, NINE DAYS WITHOUT SLEEP", cam: [12, 47, 1.1, 10, 48, 1.2],
      cast: [{ who: "GALIANT", x: 14, y: 90, h: 44, pose: "stand", face: -1 }],
      lines: [["GALIANT", "Your wing fits. I had to move the whole engine forward."], ["GALIANT", "I used the parts they never touched. Only those."]] },
    { music: "warm", set: "bay", ships: [["Vengeance", 0, 44]], cam: [0, 60, 1.25, 0, 52, 1.02], sounds: [[2.0, "boom", 0.4], [2.6, "warn", 0.5]],
      lines: [["GALIANT", "I fixed everything you always said was wrong with it."], ["DOCK", "All pilots! Harvesters at the dock! ALL pilots!"], ["GALIANT", "Okay. Let's see."]] },
  ],
  made_out: [
    { music: "warm", set: "patrol", solo: "Vengeance", cam: [0, 50, 1.0, 5, 50, 1.1], lines: [["GALIANT", "It pulls left before it shoots."], ["GALIANT", "I'm leaving that in."]] },
  ],
  quiet_in: [
    { music: "cold", set: "brief", place: "THE BORDER", title: "THREE WEEKS LATER", cam: [4, 50, 1.02, 0, 52, 1.12],
      cast: [{ who: "GALIANT", x: -14, y: 90, h: 46, pose: "stand", face: 1 }, { who: "COMMAND", x: 18, y: 90, h: 49, pose: "back", face: -1, light: -1 }],
      lines: [["COMMAND", "One ship, one lap along the border. Nothing should happen."], ["GALIANT", "Who's my wing?"], ["COMMAND", "Comet Two asked for the Third Fleet."], ["GALIANT", "He asked."]] },
  ],
  two_in: [
    { music: "cold", set: "mess", title: "THE NIGHT BEFORE FERRO'S GAP", cam: [-6, 52, 1.04, 6, 52, 1.14],
      cast: [{ who: "GALIANT", x: -16, y: 88, h: 44, pose: "sit", face: 1 }, { who: "BADGER", x: 22, y: 88, h: 46, pose: "sit", face: 1, light: -1 }],
      lines: [["GALIANT", "Is somebody sitting here?"], ["BADGER", "It's a big room."], ["GALIANT", "I kept your soup."], ["BADGER", "They need me at the south line. See you out there."]] },
  ],
  two_out: [
    { music: "cold", set: "patrol", cam: [0, 50, 1.0, 5, 50, 1.08], solo: "Comet", lines: [["GALIANT", "I had something to say. I practiced it."], ["GALIANT", "It was going to be good."]] },
  ],
  call_in: [
    { music: "cold", set: "lockers", title: "SIX DAYS LATER", cam: [14, 47, 1.1, 8, 50, 1.2],
      cast: [{ who: "GALIANT", x: 12, y: 90, h: 44, pose: "stand", face: 1 }],
      lines: [["COMMAND", "Comet One. Comet Two hasn't come back."], ["GALIANT", "When?"], ["COMMAND", "You're not cleared to..."], ["GALIANT", "WHEN?"]] },
  ],
  call_out: [
    { music: "cold", set: "lockers", title: "TEST PILOT QUARTERS", cam: [8, 47, 1.06, 10, 47, 1.2],
      cast: [{ who: "GALIANT", x: 18, y: 90, h: 44, pose: "slump", face: -1 }],
      lines: [["GALIANT", "They came to put the tape on your locker."], ["GALIANT", "I told them to come back tomorrow. I'm going to say that every day."]] },
  ],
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
