// levels/act1_lines.js - everything anyone says in Act 1 (V1.14.0).
//
// DRAFT by Claude, from Franco's outline. Franco: change any line you like, nothing else in the game depends on the words.
//   GH_LINES.<level>.start         when the level begins              .<encounter id>  after that fight is won (e1, e2, e3...)
//   GH_LINES.<level>.boss          when the last fight wakes up       .end             after it is won
// Each line is ["WHO", "what they say"]. These play while you fly. The scenes of the last level are further down.
window.GH_LINES = {
  // the simulator (sim.js): after the lessons, after waves 1 and 3, and when you pass the record
  sim: {
    ready: [["GALIANT", "Lessons. Every time. Fine. Start the run."]],
    w1: [["GALIANT", "Badger always opens with the left one. That's where he loses half a second."]],
    w3: [["GALIANT", "In here I can see all of it before it happens. Why isn't it like that outside?"]],
    record: [["GALIANT", "Nineteen four hundred. That's his. That was his."]],
  },
  // a line called at_<id> plays when that fight or job starts, say_<something> is said by job.js
  l08: {
    start: [["INSTRUCTOR", "Comet, this is range control. Fly the rings. Slowly."], ["GALIANT", "It doesn't really do slowly."]],
    rings: [["GALIANT", "It turns before I finish thinking about it."], ["INSTRUCTOR", "Weapons check. I'm unlocking your missile rack."]],
    missile: [["INSTRUCTOR", "Good. Now the hook. The engineers are very proud of the hook."]],
    hook: [["GALIANT", "Who puts a grappling hook on a spaceship?"], ["INSTRUCTOR", "Nobody could stop them."]],
    at_race: [["BADGER", "Test pilot Galiant! How is the lab rat life?"], ["GALIANT", "...Badger?"], ["BADGER", "Last one through the rings buys lunch!"]],
    say_won: [["BADGER", "Okay. OKAY! Where was that guy at the exam?"], ["GALIANT", "You heard about the exam."], ["BADGER", "Everybody heard about the wall, G."]],
    say_beaten: [["BADGER", "Lunch! I like soup!"], ["GALIANT", "You're alive."], ["BADGER", "And hungry."]],
    at_e1: [["INSTRUCTOR", "Those aren't ours. Harvester scouts. Bring that prototype home."], ["BADGER", "They're between us and home."]],
    e1: [["GALIANT", "My hands won't stop shaking."], ["BADGER", "Mine didn't either, the first time. Shoot anyway."]],
    e2: [["GALIANT", "In the simulator you can tell it's fake."], ["BADGER", "And out here?"], ["GALIANT", "Out here I can hear you breathing."]],
    boss: [["GALIANT", "Its left pod is loose. Look at how it turns."], ["BADGER", "I missed this. I missed exactly this."]],
    end: [["BADGER", "Your first real one! How do you feel?"], ["GALIANT", "Like I want to sit down."]],
  },
  l09: {
    start: [["BADGER", "Patrol. We fly in a circle and nothing happens. It's beautiful."], ["GALIANT", "They fitted the last two guns this morning. I read the manual twice."], ["BADGER", "There's a manual?"]],
    say_scan1: [["GALIANT", "What did you do here, all that time?"], ["BADGER", "Flew things until they broke. Then I flew the next one."]],
    say_scan2: [["GALIANT", "And the others who came with you?"], ["BADGER", "Look, a buoy. Go look at the buoy, G."]],
    patrol: [["GALIANT", "Range is clear. Let me try the new ones."]],
    beacon: [["GALIANT", "Two devices, one beam. Anything between them gets cut."], ["BADGER", "Point it that way, please."]],
    e1: [["BADGER", "You didn't even wait for me."], ["GALIANT", "You're slow."], ["BADGER", "Who ARE you?"]],
    at_rescue: [["MARIGOLD", "The boats leave one at a time. Please, keep those things off them!"], ["GALIANT", "They want the boats until somebody hits them. So we hit them."]],
    say_lost1: [["MARIGOLD", "No. No, no..."], ["BADGER", "Eyes front, G. There are more."]],
    rescue: [["MARIGOLD", "That's everyone who can fly. The rest are in here with me. The Marigold is old, so don't laugh."]],
    boss: [["BADGER", "Big one! It wants the hauler!"], ["GALIANT", "Then it can want me instead."]],
    end: [["MARIGOLD", "We're clear. Thank you. Who are you two?"], ["BADGER", "Nobody. We're classified."]],
  },
  l01: {
    start: [["BADGER", "The belt. It was a trade road until last month. Now somebody put a toll gate on it."], ["GALIANT", "How much is the toll?"], ["BADGER", "Your ship."]],
    e1: [["GALIANT", "I missed four of those shots."], ["BADGER", "You hit nine. Nobody else counts the misses, G."]],
    e2: [["BADGER", "Remember the sim room? You used to sleep in there."], ["GALIANT", "I didn't sleep. I was beating your lap time."], ["BADGER", "At four in the morning. In pajamas."], ["GALIANT", "They were comfortable pajamas."]],
    e3: [["BADGER", "This one has numbers scratched on the hull. Lots of them. Going down."], ["GALIANT", "Rations. Every ship gets so much sunlight and no more."], ["BADGER", "And when it hits zero?"], ["GALIANT", "I don't think they stop flying."]],
    e4: [["BADGER", "Why build a gate? They could just shoot the traders."], ["GALIANT", "Shooting costs power. Waiting is free."]],
    boss: [["BADGER", "Big door with guns on it. You read the manual on these, right?"], ["GALIANT", "Twice. The front eats everything. We go around."]],
    at_run: [["BADGER", "That little one has a box. It's not shooting. Why isn't it shooting?"], ["GALIANT", "It has the trade codes. Every safe road in the belt."], ["BADGER", "And it's LEAVING!"]],
    say_caught: [["GALIANT", "Got it. Forty safe roads. They had all of them."], ["BADGER", "Had."]],
    say_fled: [["BADGER", "It's through. They know we're coming now."], ["GALIANT", "They know which way the traders go. That's worse."]],
    end: [["BADGER", "Around, he says. Like it's easy."], ["GALIANT", "It looked easy when you did it."]],
  },
  l02: {
    start: [["BADGER", "So many drones. Who builds this many drones?"], ["GALIANT", "Someone who ran out of pilots."], ["BADGER", "You're fun at parties."]],
    e1: [["GALIANT", "Those glowing rocks are full of fuel. One shot and the whole swarm goes."], ["BADGER", "I love it when you talk like that."]],
    e2: [["BADGER", "First week at the academy, you parked a trainer in the cafeteria."], ["GALIANT", "The brakes were rated for..."], ["BADGER", "IN the cafeteria, G."], ["GALIANT", "They still had soup after."]],
    e3: [["GALIANT", "They left the station's lights on. Drones don't need lights."], ["BADGER", "So who are they for?"], ["GALIANT", "I don't know. Something they're more scared of than us."]],
    boss: [["GALIANT", "That one is bigger than the others. Someone welded more armor on it."], ["BADGER", "Then someone is about to be sad."]],
    at_wake: [["GALIANT", "The station's guns are ours. They're not broken, they're asleep. Somebody has to sit next to the generators."], ["BADGER", "You sit. I'll be very loud over here."]],
    say_gun1: [["GALIANT", "One. It still knows whose side it's on."]],
    say_gun3: [["BADGER", "Oh, that is a BEAUTIFUL noise."]],
    wake: [["GALIANT", "Nine days in the dark, and they woke up on the first try."], ["BADGER", "Are you crying about a gun?"], ["GALIANT", "It's a good gun."]],
    end: [["BADGER", "Hey. The pilots who flew these before us. Nobody says what happened to them."], ["GALIANT", "Missing in action. Every one."], ["BADGER", "Yeah. That's the part nobody says."]],
  },
  l03: {
    start: [["BADGER", "Okay. This one is pretty."], ["GALIANT", "The crystals bend light. They'll bend our shots too."], ["BADGER", "See, that's why they put you with me. I'm just the looks."]],
    e1: [["BADGER", "Where does all this glass come from?"], ["GALIANT", "It was a moon. The Harvesters burned it for heat, forty years ago."], ["BADGER", "...Okay. Less pretty now."]],
    e3: [["BADGER", "That medic went back for the others. Did you see that?"], ["GALIANT", "I saw."], ["BADGER", "I wish I hadn't."]],
    e2: [["GALIANT", "I froze back there. When the wall turned."], ["BADGER", "For one second. I counted."], ["GALIANT", "One second is a lot."], ["BADGER", "It's one second, G."]],
    shade: [["GALIANT", "Did you see that?"], ["BADGER", "See what?"], ["GALIANT", "Something went under us. Something big."], ["BADGER", "Let's finish this and go home."]],
    at_fall: [["GALIANT", "The moon is still coming apart. Some of those are the size of a house."], ["BADGER", "When does it stop?"], ["GALIANT", "In about a thousand years."]],
    fall: [["BADGER", "Nobody tell my mother about that."], ["GALIANT", "They live next to it. The Harvesters. They have to fly through that every day."]],
    end: [["BADGER", "Drinks are on me."], ["GALIANT", "You still owe me from the last time drinks were on you."]],
  },
  l06: {
    start: [["BADGER", "Real clouds! Real ground! I could cry."], ["GALIANT", "Watch the circles. That's where the lightning lands."]],
    e1: [["BADGER", "People live down there. Look, lights."], ["GALIANT", "They turned them off when the shooting started. They're coming back on."], ["BADGER", "That's us. We did that."]],
    e2: [["BADGER", "What do they want with a farm planet?"], ["GALIANT", "Nothing. They want the sun over it. The farms are just in the way."]],
    e3: [["BADGER", "If they kicked you out tomorrow, what would you do?"], ["GALIANT", "Fix ships. Somewhere quiet."], ["BADGER", "I'd come break them, so you'd have work."]],
    boss: [["GALIANT", "That skull isn't armor. That was an animal."], ["BADGER", "An animal that size?"], ["GALIANT", "There aren't any left."]],
    at_bomb: [["BADGER", "Three bombers! They're not even looking at us!"], ["GALIANT", "They're looking at the town."]],
    say_hit1: [["GALIANT", "No..."], ["BADGER", "There's more of them, G! Look at me! There's more of them!"]],
    say_all: [["BADGER", "None. Not one got through."], ["GALIANT", "Somebody down there is waving a lamp."]],
    say_some: [["BADGER", "We got here. That's what they'll remember."], ["GALIANT", "It's not what I'll remember."]],
    end: [["BADGER", "All the lights are back on. Look."], ["GALIANT", "I'm looking."]],
  },
  l07: {
    start: [["BADGER", "I hate corridors."], ["GALIANT", "The doors will shut behind us. It's an old Harvester loading design."], ["BADGER", "You're enjoying this."], ["GALIANT", "A little."]],
    e1: [["GALIANT", "They put me on test duty after I failed the last exam."], ["BADGER", "I know. I read the report. You apologized to the wall."], ["GALIANT", "It's where they put people who don't matter if they die."], ["BADGER", "You matter to me, dummy. Next door."]],
    e2: [["BADGER", "Who builds a hall this big?"], ["GALIANT", "Somebody with a lot to carry home."]],
    at_e3: [["GALIANT", "Careful in there. The floor is glass."], ["BADGER", "How careful?"], ["GALIANT", "...You know what? Not careful at all."]],
    say_glass: [["BADGER", "The floor is OPEN! G! THE FLOOR IS OPEN!"], ["GALIANT", "It's fine. It's only open for them."]],
    e3: [["BADGER", "Nice shooting."], ["GALIANT", "That was you."], ["BADGER", "Half of it was me."]],
    end: [["BADGER", "I still hate corridors."]],
  },
  l04: {
    start: [["BADGER", "Command says there's a Dominion at the top of this."], ["GALIANT", "Command didn't say what happens if we lose."], ["BADGER", "They never do."]],
    e1: [["GALIANT", "It hangs lines on a sun and holds it still. No Dominion, no harvest."], ["BADGER", "So if we break this one..."], ["GALIANT", "Kestrel keeps its sun. For now."], ["BADGER", "I'll take 'for now'."]],
    at_lines: [["BADGER", "What are THOSE?"], ["GALIANT", "The lines. That's how it holds a sun still. The light goes out along them and doesn't come back."], ["BADGER", "So we cut them."], ["GALIANT", "Take the gun on one end. Or hook it and pull."]],
    say_line1: [["GALIANT", "One. It moved. I felt the sun move."]],
    say_line2: [["BADGER", "It's getting warmer in here. Is that good?"], ["GALIANT", "That's very good."]],
    lines: [["BADGER", "G. Look down. It's morning down there."], ["GALIANT", "It's been night on Kestrel for six days."], ["BADGER", "Then somebody's having a really good breakfast."]],
    e3: [["BADGER", "Say we win. What does the report say?"], ["GALIANT", "Depends who writes it."]],
    e2: [["BADGER", "When this is over I'm buying a boat."], ["GALIANT", "You get seasick."], ["BADGER", "A small boat."]],
    boss: [["BADGER", "Okay. That is a lot of ship."], ["GALIANT", "It comes apart. Everything comes apart if you know where to hit it."]],
    end: [["BADGER", "We killed a Dominion. G! WE killed a DOMINION!"], ["GALIANT", "You did most of..."], ["BADGER", "WE!"], ["GALIANT", "We killed a Dominion."]],
  },
  l05: {
    start: [["BADGER", "Last run of the week. Then the boat."], ["GALIANT", "Four haulers are waiting at Haven. We check on them and go home."]],
    e1: [["GALIANT", "Badger. Those ships weren't attacking us."], ["BADGER", "What were they doing?"], ["GALIANT", "Running."]],
  },
};
// ── The scenes of BONE THRONE ── {n} becomes how many haulers got away
window.GH_SCENES = {
  // LANTERN: the call. The first two lines are over the burning station
  call: [["MARIGOLD", "Any ship, any ship! This is Lantern Station! They came out of nowhere. We have families here!"], ["COMMAND", "Test pilots, the patrol fleet is forty minutes out."], ["BADGER", "We're four. G?"], ["GALIANT", "Already turning."]],
  arrive: [["GALIANT", "That's a Dreadnaught."], ["BADGER", "How do we kill it?"], ["GALIANT", "We don't. Fly!"]],
  haven: [["MARIGOLD", "Is that the Wardens? Thank the stars. Our drives need one more minute."], ["COMMAND", "Test pilots, leave the haulers. Those prototypes are worth more than they are. Come home. That is an order."], ["BADGER", "There are families on those ships."], ["BADGER", "G? What do we do?"]],
  ask: { title: "WHAT DO YOU DO?", opts: [["stay", "Hold the line", "Protect the haulers until their drives are ready.", "choice_stay.webp"], ["go", "Follow orders", "Leave them and run for the gate.", "choice_go.webp"]] },
  stay: [["GALIANT", "We stay. One minute."], ["BADGER", "One minute. We can do anything for a minute."]],
  hit: [["BADGER", "G, behind you!"], ["GALIANT", "Badger? Badger!"], ["BADGER", "I'm... I'm still here. Half of me is."]],
  jumped: [["MARIGOLD", "Drives are hot. We won't forget this, pilot."], ["GALIANT", "Badger, the gate. Go, go!"]],
  alone: [["GALIANT", "Nobody made it out. Badger, we have to go. Now!"]],
  go: [["GALIANT", "We have orders. We couldn't stop it anyway."], ["BADGER", "You didn't even do the math."], ["BADGER", "I'm going back."], ["GALIANT", "Badger, don't!"]],
  behind: [["MARIGOLD", "Is anyone still there? Wardens?"], ["COMMAND", "Good work, pilot. Keep moving."]],
  limp: [["BADGER", "I couldn't... there were too many of them."], ["GALIANT", "I see you. Stay behind me."]],
  end_stay: [["GALIANT", "You're venting air. Let me look at it."], ["BADGER", "You froze."], ["GALIANT", "I know."], ["BADGER", "You had the shot. You had it, and you froze, and I took the hit."], ["GALIANT", "They got out, Badger. {n}."], ["BADGER", "And I almost didn't!"], ["BADGER", "You know every ship ever built, and you can't fly one when it counts."], ["GALIANT", "I know."], ["BADGER", "Stop saying you know! I can't keep carrying you, G."], ["GALIANT", "Badger."], ["BADGER", "Don't call me."]],
  end_stay0: [["GALIANT", "You're venting air. Let me look at it."], ["BADGER", "You froze."], ["GALIANT", "I know."], ["BADGER", "I took the hit for you, and they still died. All of them."], ["GALIANT", "We tried."], ["BADGER", "I tried! You know every ship ever built, and you can't fly one when it counts."], ["GALIANT", "I know."], ["BADGER", "Stop saying you know! I can't keep carrying you, G."], ["BADGER", "Don't call me."]],
  end_go: [["BADGER", "Where were you?"], ["GALIANT", "They ordered us to..."], ["BADGER", "There were kids on those ships!"], ["GALIANT", "I thought you were behind me."], ["BADGER", "I went back. Alone. And I wasn't enough."], ["GALIANT", "I would have made it worse. You know how I fly."], ["BADGER", "That's the thing. You didn't even try. You'd rather be useless than be wrong."], ["GALIANT", "Badger."], ["BADGER", "Don't call me."]],
};
// short shouts from his ship while you fight
window.GH_BARKS = { s: ["SHOW-OFF!", "WHO TAUGHT YOU THAT?", "OKAY, G!"], low: ["PULL OUT, G!", "I'VE GOT YOU, MOVE!"], down: ["I'M HIT! KEEP GOING!", "NOT DEAD! VERY MAD!"], back: ["MISS ME?", "BACK IN IT."], fell: ["G? COME ON, G!"],
  cross: ["ON YOUR LEFT!", "NOW, G!", "THROUGH HIM!"], ride: ["MERRY-GO-ROUND, G!", "ROUND AND ROUND!"], after: ["AGAIN! AGAIN!", "DID YOU SEE THAT?"], toss: ["HEADS UP, G!"], save: ["NOT TODAY, G!"],
  teach: [["BADGER", "G! Remember the thing? The two of us, right through the middle!"], ["GALIANT", "We never got that to work."], ["BADGER", "We were eleven! Go!"]] };
// GALIANT, when one gun stops getting through on something big (V1.21). By gun: Precision, Burst, missiles, Utility, Beacon, blades
window.GH_FADE = {
  0: ["Precision isn't getting through anymore."], 1: ["Burst isn't getting through anymore.", "It's soaking up the Burst. Something else."], 2: ["It's shrugging off the missiles. Change it up."],
  3: ["These bullets aren't doing it anymore."], 4: ["The Beacon's not biting anymore."], 5: ["The blades are dulling. Try something else."],
};
// GALIANT, the first time each of the Dreadnaught's tricks shows up in a fight (V1.22, dread.js)
window.GH_BOSS = {
  hand: ["Its hand is stuck! Hook it and pull!"], mouth: ["It's breathing in. So feed it something."], choke: ["It's choking! Everything into the open plates, now!"],
  // the Dominion of Long Shadow (dom.js)
  broad: ["Its pods are charging. I can take one of those."], pod: ["Mine now. Let's give it back."], tow: ["It's got a hook too?! I need a blade on that line!"], cut: ["I'm loose!"], ray: ["That's a lot of light. I could bend it."], turn: ["Return to sender."],
  // the Storm Eye of Low Sky (prom.js)
  fence: ["Those drones are on one wire. One spark and they all go."], grab: ["It's got me! Dash!"], snap: ["I've got its claw now."], storm: ["The lightning follows me. So I'll take it to the eye."], eye: ["It drank too much."],
  bones: ["It's calling its bones back. Don't let them get there."], heart: ["That's its heart. Precision, before it finishes!"],
};
