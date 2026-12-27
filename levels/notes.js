// levels/notes.js - Galiant's notebook (V1.38.0). One page for every mission, open once you have finished it. ui.js shows it (UI.open("notes")).
//
// DRAFT by Claude, from Franco's outline. Franco: change any line you like, nothing in the game depends on the words.
//   t the title of the page     pic a picture from assets/     s sentences, one paragraph each. A line that starts with "-" is crossed out: what he wrote first
window.GH_NOTES = {
  l00: { t: "The wall", pic: "note_l00.webp", s: [
    "The Wardens have one exam. You fly a trainer through a door that is eleven meters wide. The trainer is nine.",
    "In the simulator I have done it four hundred and six times.",
    "-The wall was in the wrong place.",
    "I was in the wrong place. They gave me the job nobody passes an exam for. Test pilot, prototypes. The last four test pilots are missing. One of them is Badger." ] },
  l08: { t: "The Comet", pic: "note_l08.webp", s: [
    "Two engines, six guns, one hook. No manual. The engineers say it is the ship that ends the war. They also say please don't scratch it.",
    "It turns before I ask it to. I think I like it.",
    "Badger is alive. He was here the whole time, forty meters from my bunk, and nobody was allowed to tell me. He owes me one phone call. I owe him a lunch." ] },
  l09: { t: "What a Harvester wants", pic: "note_l09.webp", s: [
    "Everybody says Harvesters attack people. I watched them tonight. They fly past people. They only shoot at whatever is between them and the power.",
    "Lantern had a small reactor and four hundred people around it.",
    "-That is worse.",
    "I don't know if that is worse. Marigold says thank you with soup. It was very good soup." ] },
  l01: { t: "The belt", pic: "note_l01.webp", s: [
    "When we were eleven there were nineteen living suns between Kestrel and their border. Now there are nine. That's not a war, that's a clock.",
    "A Harvester ship has numbers scratched on the inside of the hull. They count down. It is how much sunlight that ship gets before it is empty. The crews know the number.",
    "I missed four shots. Badger says nobody counts the misses. I count the misses." ] },
  l02: { t: "Tide Station", pic: "note_l02.webp", s: [
    "The Wardens leave a station and call it a retreat. The Harvesters send drones to a station and call it work. We were the test. I asked.",
    "Tova. Rin. Milo. Osk. Their lockers are still shut. Badger keeps them shut, so nobody can empty them.",
    "The station's guns woke up on the first try. Somebody built those to last. Somebody else signed the paper to leave them." ] },
  l03: { t: "The moon that was here", pic: "note_l03.webp", s: [
    "The reef used to be a moon. They burned it for heat, forty years ago, when they still had enough to waste. It has been falling apart since.",
    "A Harvester medic flew back into the fire for two broken gunships. Nobody ordered it to. I checked the radio.",
    "I froze for one second. The next time it will be half of one.",
    "Something went under us at the end. It was bigger than the station." ] },
  l06: { t: "The farm", pic: "note_l06.webp", s: [
    "Kestrel II grows most of what we eat. The Harvesters don't want the farms. They want the sun over them, and the farms are in the way of the ships that hold it still.",
    "That is how they do it: one Dominion hangs its lines on the sun, and it can't turn anymore. Then something else comes and drinks it. Nobody has seen the something else and come back.",
    "The skull on that ship was real. It was an animal once. It had a mother, probably, the size of a city." ] },
  l07: { t: "Whose hall it was", pic: "note_l07.webp", s: [
    "Hall nine is a loading hall. Four doors, one after the other, so the cold stays out. You only build that if you come from somewhere very cold.",
    "They were loading bones. They hunt an animal as big as a station and build the ship inside it. There are none left alive. I wonder what they will build the next ones in.",
    "Their own suns are dying. I think that is all this is. I think they are freezing, and we are warm." ] },
  l04: { t: "Nine years", pic: "note_l04.webp", s: [
    "The last time anybody killed a Dominion I was in school. It took six ships, and one came home.",
    "It comes apart in a very good order. Pods, plates, spine. I could draw it.",
    "Command read one line about us at dinner. Badger and Galiant. He clapped so loud they stopped reading." ] },
  l05: { t: "Haven", pic: "note_l05.webp", s: [
    "-We were too",
    "-If I had",
    "They call it a Dreadnaught. Nobody has ever killed one. It isn't fast. It doesn't need to be.",
    "He told me not to call him. So I'm writing it here. I'm sorry I froze." ] },
  l11: { t: "The border", pic: "note_l11.webp", s: [
    "Every listening post on their border points the wrong way. Not at us. Out, behind them, where there isn't anything.",
    "You don't build thirty dishes to listen to nothing.",
    "Command told me not to write that down." ] },
  l12: { t: "Ferro's Gap", pic: "note_l12.webp", s: [
    "Two lines, twelve ships. He flew the south one. We said nineteen words to each other in the whole battle, and four of them were numbers.",
    "I kept his soup. It was a stupid thing to say. It got cold, and then I ate it." ] },
  l13: { t: "Four pieces", pic: "note_l13.webp", s: [
    "They waited for three check-ins. That's nine hours. I was forty minutes away.",
    "Whatever did this wasn't a gun. The metal is soft at the edges, like something chewed it and changed its mind.",
    "The white paint is his. One engine, one wing, half a cockpit and the stripe. I put them in my hold. I told them it was scrap." ] },
  l14: { t: "The dark sun", pic: "note_l14.webp", s: [
    "This is what they leave. It isn't gone, it's only turned down, like a lamp. A red one that doesn't warm anything. There were two planets here with cities on them.",
    "Something lives in the dark there now. It eats light. The Harvesters lit one candle too many.",
    "For eleven seconds the sun was on. I counted. I wanted to show somebody." ] },
  l15: { t: "Badger", pic: "note_l15.webp", s: [
    "They're called Eldritch. The Wardens knew. They don't kill you. They keep you, and they fly you, and they learn from everybody they have ever kept.",
    "It knew our crossfire. We made that up when we were eleven.",
    "He held them back for me. He was in there the whole time, and he held them back.",
    "I am going to get him. I need a better ship." ] },
  l16: { t: "The Vengeance", pic: "note_l16.webp", s: [
    "Half of my Comet, half of his. Only the parts they never touched. I checked every one with my hands.",
    "The left engine is loud. That was always the plan: he told me the left engine is how you know a ship is alive.",
    "It hits harder when it's hurt. I didn't build that in. I looked for it for two days, and I can't find where it comes from." ] },
  l17: { t: "The road", pic: "note_l17.webp", s: [
    "One tanker holds about four minutes of a sun. I did the math and then I did it again. They have been driving this road for thirty years.",
    "The road is made of what fell off the road before it. That's why they call it that. Nobody stops to pick anything up. Not even each other." ] },
  l18: { t: "All fleets", pic: "note_l18.webp", s: [
    "I thought it would look evil. It looks like a machine that somebody worked on very hard.",
    "Forty ships jumped in behind me. Forty. I used to be the one who flew into the wall.",
    "Badger would have hated the speech. He'd have loved the part after the speech." ] },
  l19: { t: "Inside", pic: "note_l19.webp", s: [
    "Four suns, in a bottle, humming. Calder is one of them. I know because it was the first one I ever saw go out, and I know its color.",
    "I let it go. I think it was the best thing I have ever done, and it nearly killed me, and it took eight minutes." ] },
  l20: { t: "Four haulers", pic: "note_l20.webp", s: [
    "Nobody has ever killed one of these. It was in my way.",
    "When it broke open, boats came out of it. Little ones. I had them in my sights for a long time.",
    "Everybody has gone home. The sun is on. I'm going to sit here for a minute.",
    "I'll show you when I find you." ] },
  // act three
  l21: { t: "Vesper Bay", pic: "note_l21.webp", s: [
    "They listen. That's how they find you. So you fly where it rains, and you hope the rain is louder than you are.",
    "The ones I shot down got up again. There was a thing on a rock that told them to. When I broke it, they finally stayed down.",
    "-I counted the numbers on the wings.",
    "I gave Command the numbers from the wings. Twenty-six ships. She read every one of them out loud." ] },
  l22: { t: "Both of them", pic: "note_l22.webp", s: [
    "I always thought the Harvesters were the ones you run away from.",
    "They have been running for thirty years. That's what the road was for, and the machines, and Calder. They're not greedy. They're scared, and they're very good engineers.",
    "-I feel sorry for them.",
    "I feel sorry for them, and I'm going to stop them. I didn't know you could do both." ] },
  l23: { t: "His wing", pic: "note_l23.webp", s: [
    "He comes in from the left. He always came in from the left. I built his wing onto my left side so I'd stop looking for him there.",
    "For one second it was really him, and he used it to tell me not to do something. He could have said hi.",
    "It pulls left when he's close. I checked the wing twice. There's nothing wrong with it." ] },
  l24: { t: "Nine hundred degrees", pic: "note_l24.webp", s: [
    "A day here is four hundred hours long. If you fly at the right speed, it never starts.",
    "The big root had an eye in it. It only opened when it hurt, and then it looked straight up. Not at me. At the sun.",
    "I think it was asking for help." ] },
  l25: { t: "The sun looked back", pic: "note_l25.webp", s: [
    "I read the drawings. I want that written down somewhere. Everybody says I guessed. Page forty: the barrel is also the way out.",
    "One gun, with a ship around it. It fired more in ten minutes than in the nine years before that. I think it liked it.",
    "-I'm sorry about the planet.",
    "Nobody lived there anymore. I looked first. I had about a second, but I looked.",
    "He told me not to go. If I had listened, it would still be up there, wearing a sun like a coat. So I don't know who told me that." ] },
};
