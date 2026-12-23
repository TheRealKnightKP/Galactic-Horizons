// screen.js - the phone around the game (V1.32.5). Module SCR.
//
//   AWAKE        the screen stays on while you fly or watch a scene (with a controller nobody touches it, and it went dark after half a minute)
//   NOTCH        the health bar and the rank keep away from a notch or a camera hole on the left (touch.js and style.css do the same for the buttons)
//   FULL SCREEN  in a browser on a phone the address bar takes a piece of an already small screen. Starting a mission hides it and holds the phone sideways.
//                Settings has a switch. Whoever leaves full screen by hand is left alone until the game is opened again. By itself only on Android: an iPhone does not allow it (the icon on the home screen does the same), and an iPad
//                puts an X over the health bar and leaves again with every swipe down.
const SCR = (function () {
  "use strict";
  const S = { lock: null, asked: false, left: false, mine: false, since: 0, notch: 0 }, D = document, R = D.documentElement;
  const app = () => { try { return matchMedia("(display-mode: fullscreen)").matches && !D.fullscreenElement || matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch (e) { return false; } };
  const can = () => !!(D.fullscreenEnabled && R.requestFullscreen) && !app(), busy = () => !D.hidden && (state === "playing" && !gamePaused || CUT.S.on);
  async function wake() {                                        // asked again and again: the browser takes it back whenever you leave the page
    if (!navigator.wakeLock || !navigator.wakeLock.request) return; const want = busy(); if (want && !S.lock && !S.asked) { S.asked = true; try { const l = await navigator.wakeLock.request("screen"); S.lock = l; l.addEventListener("release", () => { if (S.lock === l) S.lock = null; }); } catch (e) {} S.asked = false; } else if (!want && S.lock) { const l = S.lock; S.lock = null; try { l.release(); } catch (e) {} }
  }
  function enter() {                                             // only from a tap or a key: browsers refuse it otherwise
    if (!can() || D.fullscreenElement) return; S.since = Date.now(); const p = R.requestFullscreen({ navigationUI: "hide" }); if (p && p.then) p.then(() => { S.mine = true; if (Math.min(screen.width, screen.height) < 600 && screen.orientation && screen.orientation.lock) { const q = screen.orientation.lock("landscape"); if (q && q.catch) q.catch(() => {}); } }).catch(() => {});
  }
  const go = () => { if (gameSettings.full && !S.left) try { enter(); } catch (e) {} };      // a mission starts
  function set(b) { gameSettings.full = !!b; saveSettings(); S.left = false; if (b) try { enter(); } catch (e) {} else if (D.fullscreenElement) { S.mine = false; D.exitFullscreen().catch(() => {}); } renderSettings(); }
  D.addEventListener("fullscreenchange", () => { if (!D.fullscreenElement && S.mine) { S.mine = false; S.left = true; if (canPause()) pauseGame(); } });      // Esc or a swipe took the player out of it in the middle of a fight
  const turning = () => Date.now() - S.since < 1500;             // some phones say "you left" for a moment while they switch: that is no reason to pause (game.js)
  let probe = null; function measure() { if (!D.body) return; if (!probe) { probe = D.createElement("div"); probe.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-left:env(safe-area-inset-left, 0px)"; D.body.appendChild(probe); } S.notch = parseFloat(getComputedStyle(probe).paddingLeft) || 0; }
  const notch = () => S.notch * GAME_W / innerWidth;             // in game units
  addEventListener("resize", () => setTimeout(measure, 120)); addEventListener("load", measure); measure();
  setInterval(() => { wake(); measure(); }, 3000); return { S, turning, notch, measure, can, go, set, wake, enter };
})();
