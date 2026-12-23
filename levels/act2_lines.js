// levels/act2_lines.js - Act 2: what is said, and the scenes (V1.33.0). Only THE DARK SUN so far.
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
  say_riv_hello: [["GALIANT", "White stripe. ...No."], ["GALIANT", "Badger, it's me. Badger?"], ["SHADOW", "It's me. It's me. It's me."]],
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
Object.assign(GH_CUTS, {
  shadowb_in: [
    { music: "cold", set: "brief", place: "A DEAD MOON", title: "WARDEN COMMAND", cam: [-4, 50, 1.02, 2, 52, 1.14],
      cast: [{ who: "GALIANT", x: -14, y: 90, h: 46, pose: "stand", face: 1 }, { who: "COMMAND", x: 18, y: 90, h: 49, pose: "stand", face: -1, light: -1 }],
      lines: [["COMMAND", "Three patrols lost at this moon. One ship did it. It flies like a Warden."], ["GALIANT", "Which Warden?"], ["COMMAND", "You're not going because we want you to go. You're going because you'd go anyway."]] },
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
