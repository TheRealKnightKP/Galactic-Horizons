// levels/dares.js - Badger's list (V1.41.0). One dare for every mission, kept by dare.js. It opens after First Flight, when he is back.
//
// DRAFT by Claude. Franco: change any line you like, the words do nothing.
//   s   what he wrote        w  the short name the screen counts with
//   what it takes, one of these:
//     ev: "crash", n: 5      something the style meter knows (style.js), that many times. "sling" is letting go of a rock at full speed, "guns" is different guns used
//     no: "gun" | "hook" | "mend" | "die" | "alarm" | "front" | "hull"      something that must not happen. gun: which one, 0 to 5. k: how low the hull may go
//     nothing                finishing is enough
window.GH_DARES = {
  l00: { s: "All five waves in the simulator and don't die. I did it. Once.", w: "NO DEATHS", no: "die" },
  l08: { s: "Let go of the hook at full speed, six times. If you scream, it still counts.", w: "FAST RELEASES", ev: "sling", n: 6 },
  l09: { s: "Six boats leave Lantern. Six, G. Not five.", w: "BOATS AWAY", ev: "boats", n: 6 },
  l01: { s: "Crash five of them into something. Rocks are free.", w: "CRASHES", ev: "crash", n: 5 },
  l02: { s: "No missiles today. Do you know what one of those costs? I do. I got the letter.", w: "NO MISSILES", no: "gun", gun: 2 },
  l03: { s: "Make eight shots go around a corner. The crystals do the work, you take the credit.", w: "CHAINED SHOTS", ev: "chain", n: 8 },
  l06: { s: "Twenty-five close ones. If it didn't scratch the paint, it wasn't close.", w: "CLOSE ONES", ev: "graze", n: 25 },
  l07: { s: "Bounce a blade off the walls twenty times. Then duck.", w: "BLADE BOUNCES", ev: "ricochet", n: 20 },
  l04: { s: "Don't stop to repair. If you have time to repair, you have time to shoot.", w: "NO REPAIRS", no: "mend" },
  l05: { s: "Take ten parts home. I want a tooth.", w: "PARTS OFF", ev: "part", n: 10 },
  l11: { s: "Cross the border and wake nobody up. Not one alarm.", w: "NO ALARMS", no: "alarm" },
  l12: { s: "If there are ever two fronts, hold both. Somebody will tell you to pick one. Don't.", w: "BOTH FRONTS", no: "front" },
  l13: { s: "When you run, run. No hook. Nobody ever got away by holding on to something.", w: "NO HOOK", no: "hook" },
  l14: { s: "Go somewhere with no light at all, and come back in one piece.", w: "NO DEATHS", no: "die" },
  l15: { s: "If you ever have to fight me: parry me. Five times. I hate that.", w: "PARRIES", ev: "parry", n: 5 },
  l16: { s: "Fly something nobody finished building. Keep it over a third of its hull, it's all we have.", w: "HULL OVER A THIRD", no: "hull", k: 0.333 },
  l17: { s: "Swing something at them. Six crashes. The big ones make the best sound.", w: "CRASHES", ev: "crash", n: 6 },
  l18: { s: "Use all six guns in one fight. Nobody ever uses all six. It hurts my feelings.", w: "GUNS USED", ev: "guns", n: 6 },
  l19: { s: "Ten parries, somewhere too small to turn around.", w: "PARRIES", ev: "parry", n: 10 },
  l20: { s: "Come back. That's it. That's the whole dare.", w: "COME BACK" },
  l21: { s: "Eight crashes. If it keeps getting up, it doesn't mind.", w: "CRASHES", ev: "crash", n: 8 },
  l22: { s: "When two people are fighting, parry both of them. Eight times. Be fair about it.", w: "PARRIES", ev: "parry", n: 8 },
  l23: { s: "Thirty close ones, in the worst weather you can find.", w: "CLOSE ONES", ev: "graze", n: 30 },
  l24: { s: "Be home before the sun comes up. And don't burn anything: half your hull, at least.", w: "HULL OVER HALF", no: "hull", k: 0.5 },
  l25: { s: "One day they'll let you fly something really, really big. Don't die in it. I want to hear about it.", w: "NO DEATHS", no: "die" },
};
