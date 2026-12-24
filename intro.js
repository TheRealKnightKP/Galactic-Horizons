// intro.js - the opening (V1.13.7, filmed in 3D since V1.20.0). Module INTRO.
//
// A short film before the title, all of it from straight above like the game (V1.35.1): the cities of a quiet world, a shadow that puts them out, the Dreadnaught, the three heroes.
// It is a video (assets/Opening.mp4), filmed beforehand with the models (tools/model/film.html), so it looks the same and runs the same everywhere. The name of
// the game, the bars and the sounds are still made live on top. If a device cannot play it, the older film, drawn live from above, plays instead.
// No words except the name of the game: the story is Franco's and is not told here.
// It plays in full every time the game is opened, once everything has loaded, and Settings can show it again.
// Anything skips it: a key, a tap, a controller button. ?nointro=1 in the address turns it off.
const INTRO = (function () {
  "use strict";
  const KEY = "gh_intro_seen_3d", LIVE = { end: 11.4, logo: 8.3 }, SHOT = { end: 16.1, logo: 13.0, file: "assets/Opening.mp4" };      // seconds
  const S = { on: false, t: 0, at: 0, wait: 0, last: 0, plays: 0, skipped: false, film: false, stuck: 0 };
  let vid = null, LOGO = LIVE.logo, END = LIVE.end; const mode = (film) => { S.film = film; LOGO = film ? SHOT.logo : LIVE.logo; END = film ? SHOT.end : LIVE.end; };
  const drop = () => { if (vid) { try { if (vid.src.startsWith("blob:")) URL.revokeObjectURL(vid.src); vid.pause(); vid.removeAttribute("src"); vid.load(); } catch (e) {} vid = null; } };
  // the whole file is fetched first, so it can never stop halfway. It starts at once. It is muted and inline, or phones would not let it start by itself
  function reel() { drop(); try { const v = document.createElement("video"); if (!v.canPlayType || !v.canPlayType('video/mp4; codecs="avc1.640020"')) return; v.muted = v.defaultMuted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto"; v.onerror = () => { v._bad = true; }; vid = v; const go = (u) => { if (vid !== v) return; v.src = u; const p = v.play(); if (p && p.then) p.then(() => { if (vid === v && S.hold) v.pause(); }).catch(() => {}); };      // started and stopped at once: an iPhone loads nothing before that
    fetch(SHOT.file).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => go(URL.createObjectURL(b))).catch(() => go(SHOT.file)); } catch (e) { vid = null; } }
  const A = {}; let word = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), out = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3), seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const FILES = { com: "Comet.png", ven: "Galactic_Horizons_Vengeance.png", ret: "Retribution.png", drone: "Harvester_Drone.png" };
  const JET = { com: "Comet", ven: "Vengeance", ret: "Retribution", drone: "Sprite" };
  const pic = (k) => A[k] || (A[k] = getImage(FILES[k] || ENEMIES[k].image));
  const NEED = ["com", "ven", "ret", "drone", "Raptor", "Dreadnaught", "Bulwark"], ok = (i) => i.complete && i.naturalWidth > 0;
  const noFlash = () => gameSettings.reduceFlash === true;

  function play(full) {
    mode(true); reel(); if (!vid) mode(false); S.full = full; S.on = true; S.stuck = 0; S.t = full ? 0 : LOGO - 0.5; if (vid) { const v = vid, at = S.t; const go = () => { if (v !== vid) return; if (Math.abs(v.currentTime - at) > 0.02) try { v.currentTime = at; } catch (e) {} const p = v.play(); if (p && p.catch) p.catch(() => { v._bad = true; }); }; S.roll = go; } else S.roll = null; S.hold = true; S.since = 0; S.calm = 0; S.wait = 0; S.warm = 0; S.last = 0; S.plays++; S.skipped = false; S.boom = 0; document.body.classList.add("intro"); if (!vid) NEED.forEach(pic); if (!word) { word = new Image(); word.src = "assets/Wordmark.svg"; }
    addEventListener("keydown", skip, true); addEventListener("pointerdown", skip, true);
  }
  function boot() { if (/[?&]nointro=1/.test(location.search) || matchMedia("(prefers-reduced-motion: reduce)").matches) return; play(true); }
  function skip(e) { if (!S.on) return; if (e && e.type) { e.preventDefault(); e.stopPropagation(); } S.skipped = true; stop(e && e.type === "pointerdown"); }
  function stop(tap) {                                           // after a tap the menu waits a moment, or the same tap would press what is under the finger
    drop(); S.on = false; const show = () => { if (!S.on) document.body.classList.remove("intro"); }; if (tap) setTimeout(show, 380); else show(); try { localStorage.setItem(KEY, "1"); } catch (e) {} setTimeout(() => { removeEventListener("keydown", skip, true); removeEventListener("pointerdown", skip, true); }, 0);
    setTimeout(() => { const f = document.querySelector("#loginOverlay [data-gp-default]"); if (f && Input.info().on) f.focus(); }, 30);
  }
  const padDown = () => { try { for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p && p.buttons.some(b => b.pressed)) return true; } catch (e) {} return false; };

  // a ship: x, y in screen shares, w in screen heights, a = where its nose points
  function ship(c, k, x, y, w, a, o) {
    const im = pic(k); if (!ok(im)) return; o = o || {}; const W = GAME_W, H = GAME_H, px = w * H, X = x * W, Y = y * H; if (X < -px || X > W + px || Y < -px || Y > H + px) return;
    SKIN.doll(c, "film" + (o.id || k), im, JET[k] || k, X, Y, px, a, S.t, { fire: o.fire ? 0.5 + o.fire * 0.6 : 0, col: o.col, hot: o.hot, bank: o.bank, speed: o.speed, alpha: o.alpha });
  }
  function blast(c, t, t0, x, y, r) {                             // an explosion is only a function of time, so a slow phone sees the same film
    const k = (t - t0) / 1.1; if (k < 0 || k > 1) return; const X = x * GAME_W, Y = y * GAME_H, R = r * GAME_H; c.save(); c.globalCompositeOperation = "lighter";
    if (k < 0.5) { c.globalAlpha = (1 - k * 2) * 0.95; c.drawImage(LOOK.glow("#ffb04a"), X - R * 1.5, Y - R * 1.5, R * 3, R * 3); } c.globalAlpha = (1 - k) * 0.6; c.drawImage(LOOK.glow("#ff4a1a"), X - R * (1 + k), Y - R * (1 + k), R * 2 * (1 + k), R * 2 * (1 + k));
    c.globalAlpha = (1 - k) * 0.9; c.strokeStyle = "#ffe0b0"; c.lineWidth = 3 * (1 - k) + 0.5; c.beginPath(); c.arc(X, Y, R * 1.7 * out(k), 0, 6.2832); c.stroke(); c.globalCompositeOperation = "source-over";
    for (let i = 0; i < 12; i++) { const a = i * 2.4 + x * 31, d = R * (0.5 + (i * 37 % 10) / 6) * out(k) * 1.5, s = R * 0.09 * (1 - k); c.globalAlpha = 1 - k; c.fillStyle = i % 3 ? "#ef4a06" : "#ffe08a"; c.save(); c.translate(X + Math.cos(a) * d, Y + Math.sin(a) * d); c.rotate(a * 3 + t * 6); c.fillRect(-s, -s * 0.4, s * 2, s * 0.8); c.restore(); }
    c.restore();
  }
  function bolt(c, x1, y1, x2, y2, k, col, w) { if (k <= 0 || k >= 1) return; const W = GAME_W, H = GAME_H; c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round"; c.globalAlpha = (1 - k) * 0.6; c.strokeStyle = col; c.lineWidth = w * 3.4; c.beginPath(); c.moveTo(x1 * W, y1 * H); c.lineTo(x2 * W, y2 * H); c.stroke(); c.globalAlpha = 1 - k; c.strokeStyle = "#fff"; c.lineWidth = w; c.stroke(); c.restore(); }

  // the harvester line: [picture, x behind the leader, y, size, when it dies (0 = it does not), how it dies]
  const FLEET = [["Dreadnaught", 0.46, 0.33, 1.15, 0], ["Bulwark", 0.2, 0.62, 0.42, 7.62], ["Raptor", 0.02, 0.2, 0.17, 6.75], ["Raptor", -0.02, 0.5, 0.17, 6.95], ["Raptor", 0.14, 0.42, 0.17, 7.15], ["drone", -0.06, 0.34, 0.1, 6.6], ["drone", 0.08, 0.72, 0.1, 7.05], ["drone", 0.0, 0.8, 0.1, 7.3], ["drone", 0.22, 0.16, 0.1, 7.4]];
  const fx = (f, t) => 1.22 + f[1] - out(seg(t, 2.4, 7.4)) * 0.72 - seg(t, 7.4, 9) * 0.05, fy = (f, t) => f[2] + Math.sin(t * 1.3 + f[1] * 20) * 0.008;

  function film(c, t) {
    const W = GAME_W, H = GAME_H, cam = ST.S.cam; let sx = 0, sy = 0; const hit = Math.max(0, 1 - Math.abs(t - 7.62) * 2.6) + (t > 6.55 && t < 7.6 ? 0.35 : 0); if (gameSettings.shake !== 0) { sx = Math.sin(t * 91) * hit * H * 0.012 * (gameSettings.shake || 1); sy = Math.cos(t * 77) * hit * H * 0.012 * (gameSettings.shake || 1); }
    cam.zt = H / 480; cam.x = 1500 + t * 30 + (t > 5.4 ? (t - 5.4) * 160 : 0); cam.y = 1500; const qw = window.quadW, qh = window.quadH; window.quadW = 9000; window.quadH = 3000; c.save(); c.translate(sx, sy); LOOK.backdrop(c);
    const r = H * (0.92 + 0.1 * ease(t / 8)), px = W * (0.62 - 0.06 * ease(t / 9)), py = H * (1.62 - 0.36 * ease(seg(t, 0.2, 4.2)));
    ART.titlePlanet(c, px, py, r); LOOK.dust(c); window.quadW = qw; window.quadH = qh;
    // far lights first: something is coming
    for (let i = 0; i < 7; i++) { const k = seg(t, 1.5 + i * 0.13, 2.5 + i * 0.13), fade = 1 - seg(t, 2.9, 3.6); if (k > 0 && fade > 0) { c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = k * fade * 0.9; const q = H * 0.035 * (0.6 + (i % 3) * 0.4), X = W * (0.985 - (i * 7 % 5) * 0.012), Y = H * (0.16 + i * 0.085); c.drawImage(LOOK.glow("#ff7a2a"), X - q, Y - q, q * 2, q * 2); c.restore(); } }
    // the fleet comes in from the right, biggest at the back
    FLEET.forEach((f, n) => { if (f[4] && t > f[4]) return; const x = fx(f, t), hurt = !f[4] && t > 7.7; ship(c, f[0], x, fy(f, t), f[3], Math.PI + (hurt ? 0.05 : 0), { id: "f" + n, fire: 0.35, col: "#ffb04a", hot: seg(t, 4.6, 6.2), speed: 0.4 }); });
    // the heroes, from behind the camera
    const H3 = [["com", 5.35, 0.30, 0.155, 0.02], ["ven", 5.6, 0.62, 0.2, -0.02], ["ret", 5.85, 0.46, 0.3, 0]];
    for (const [k, t0, y, w, tilt] of H3) {
      const q = seg(t, t0, t0 + 0.75); if (q <= 0) continue; const go = ease(seg(t, 7.9, 8.8)), inx = -0.45 + out(q) * (k === "com" ? 0.78 : k === "ven" ? 0.68 : 0.64), dash = k === "com" ? ease(seg(t, 6.45, 6.7)) * 0.16 - ease(seg(t, 7.2, 7.8)) * 0.14 : 0, x = inx + dash + go * go * 1.5 + Math.sin(t * 2 + t0) * 0.004, big = w * (1 + 1.7 * (1 - out(q)));
      ship(c, k, x, y + (1 - out(q)) * 0.2 * (y > 0.4 ? 1 : -1) + Math.sin(t * 2.3 + t0 * 3) * 0.008, big, tilt + (k === "com" ? Math.sin(seg(t, 6.45, 7.2) * Math.PI) * -0.16 : 0), { fire: 0.42 + (1 - out(q)) * 1.1 + go * 1.4, speed: go > 0 || q < 1 ? 1 : 0.2, bank: k === "com" ? -Math.sin(seg(t, 6.45, 7.2) * Math.PI) : 0, col: k === "ven" ? "#ff5a6a" : k === "ret" ? "#ffc65a" : "#6fb4ff" });
    }
    const T = (i) => [fx(FLEET[i], t), fy(FLEET[i], t)], b = (t0, x, y, i, col, w) => { if (t < t0 || t > t0 + 0.3) return; const [u, v] = T(i); bolt(c, x, y, u, v, (t - t0) / 0.3, col, w); };
    b(6.5, 0.38, 0.3, 5, "#7fd8ff", 3); b(6.65, 0.49, 0.29, 2, "#7fd8ff", 3); b(6.85, 0.31, 0.62, 3, "#ff3a4a", 4); b(6.95, 0.31, 0.62, 6, "#ff3a4a", 3); b(7.05, 0.5, 0.29, 4, "#7fd8ff", 3); b(7.2, 0.31, 0.62, 7, "#ff3a4a", 3); b(7.3, 0.45, 0.29, 8, "#7fd8ff", 3); b(7.48, 0.33, 0.46, 1, "#ffc65a", 9); b(7.72, 0.33, 0.46, 0, "#ffc65a", 7);
    for (const f of FLEET) if (f[4]) blast(c, t, f[4], fx(f, f[4]), fy(f, f[4]), Math.max(0.09, f[3] * 0.62)); blast(c, t, 7.8, fx(FLEET[0], 7.8) - 0.12, 0.36, 0.2); blast(c, t, 7.95, fx(FLEET[0], 7.95) - 0.02, 0.24, 0.15);
    c.restore();
    { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(2,5,12,0.65)"); g.addColorStop(0.3, "rgba(2,5,12,0)"); g.addColorStop(0.75, "rgba(2,5,12,0)"); g.addColorStop(1, "rgba(2,5,12,0.6)"); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  }
  function logo(c, t) {
    const W = GAME_W, H = GAME_H, k = seg(t, LOGO, LOGO + 0.32); if (k <= 0) return; c.save(); c.globalAlpha = 0.72 * ease(seg(t, LOGO - 0.1, LOGO + 0.5)); c.fillStyle = "#040816"; c.fillRect(0, 0, W, H);
    if (word && ok(word)) { const w = Math.min(W * 0.62, H * 1.35), h = w * word.naturalHeight / word.naturalWidth, z = 1 + 1.5 * (1 - out(k)) + 0.03 * seg(t, LOGO, END); c.globalAlpha = k; c.translate(W / 2, H * 0.47); c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.35 * k; c.drawImage(LOOK.glow("#3f6cff"), -w * 0.75, -h * 1.4, w * 1.5, h * 2.8); c.restore(); c.scale(z, z); c.drawImage(word, -w / 2, -h / 2, w, h);
      const g = seg(t, LOGO + 0.5, LOGO + 1.2); if (g > 0 && g < 1) { c.globalCompositeOperation = "lighter"; c.globalAlpha = Math.sin(g * Math.PI) * 0.8; const X = -w / 2 + w * g; c.drawImage(LOOK.glow("#bfe0ff"), X - w * 0.16, -h * 0.55, w * 0.32, h * 0.2); c.drawImage(LOOK.glow("#bfe0ff"), X - w * 0.1, h * 0.3, w * 0.2, h * 0.16); } }
    c.restore(); if (!noFlash()) { const f = 1 - seg(t, LOGO + 0.12, LOGO + 0.55); if (t > LOGO + 0.1 && f > 0) { c.save(); c.globalAlpha = f * 0.55; c.fillStyle = "#cfe6ff"; c.fillRect(0, 0, W, H); c.restore(); } }
  }
  const CUE = [[1.6, "rumble"], [3.4, "rumble"], [7.15, "roar"], [8.3, "flyby"], [9.5, "dash"], [9.65, "dash"], [10.3, "flyby"], [10.44, "boom"], [10.75, "boom"], [11.12, "boom"], [11.4, "boom"], [11.75, "flyby"], [12.0, "boom"], [12.3, "boom"], [12.7, "boom"], [13.1, "perfect"]];
  function sounds(t) {                                           // only once the browser lets the page make noise (a replay from Settings, or an installed app)
    const cue = S.film ? CUE : [[5.4, "dash"], [6.6, "boom"], [6.95, "boom"], [7.62, "boom"], [7.8, "boom"], [LOGO + 0.1, "perfect"]]; while (S.boom < cue.length && t >= cue[S.boom][0]) { try { if (t - cue[S.boom][0] < 0.3) SND.play(cue[S.boom][1], { ui: true, volume: 0.6 }); } catch (e) {} S.boom++; }
  }
  // called by UI.scene in place of the menu scene. true = it drew the frame
  function draw(c, now) {
    if (!S.on) return false; now = now === undefined ? performance.now() : now; const raw = S.last ? (now - S.last) / 1000 : 0, dt = Math.min(0.1, raw); S.last = now;
    if (padDown() && S.t > 0.4) { skip(); return false; }
    if (S.hold) return holding(c, now, raw);
    if (S.film) return reelDraw(c, dt);
    if (S.wait < 3 && !(NEED.every(k => ok(pic(k))) && ok(word))) { S.wait += dt; c.save(); c.fillStyle = "#02040a"; c.fillRect(0, 0, GAME_W, GAME_H); c.restore(); return true; }      // the pictures first, but not for ever
    if (S.warm < NEED.length && S.wait < 4) { S.wait += dt; const k = NEED[S.warm++]; if (ok(pic(k))) SKIN.get(pic(k), { Dreadnaught: 500, Bulwark: 200 }[k] || 120); c.save(); c.fillStyle = "#02040a"; c.fillRect(0, 0, GAME_W, GAME_H); c.restore(); return true; }      // the light of every ship, one a frame, before the film rolls
    S.t += dt; at(c, S.t); sounds(S.t); if (S.t >= END) stop(); return true;
  }
  // nothing rolls until the page has loaded, the whole film is here and the game draws smoothly again. After ten seconds it goes on with what there is
  function holding(c, now, raw) {
    S.since = S.since || now; const v = vid, late = now - S.since > 10000, ready = document.readyState === "complete" && (!v || v._bad || v.readyState >= 3); S.calm = raw > 0 && raw < 0.06 ? S.calm + 1 : 0;
    c.save(); c.fillStyle = "#02040a"; c.fillRect(0, 0, GAME_W, GAME_H); if (now - S.since > 500) { c.textAlign = "center"; c.fillStyle = "#6f86a4"; c.font = Math.round(GAME_H * 0.022) + "px ui-monospace, Menlo, Consolas, monospace"; c.fillText("LOADING", GAME_W / 2, GAME_H * 0.52); c.globalAlpha = 0.8; c.fillStyle = "#4ab8ff"; const w = GAME_W * 0.1, x = (now * 0.0006 % 1) * w * 0.7; c.fillRect(GAME_W / 2 - w / 2 + x, GAME_H * 0.545, w * 0.3, 2); } c.restore();
    if (ready && S.calm >= 12 || late) { S.hold = false; NEED.forEach(pic); setTimeout(() => UI.early(), 400); if (v && !v._bad && v.readyState >= 2) S.roll();      // the ships of the older film are only asked for now: before, they shared a slow line with the film
      else if (v) { drop(); mode(false); S.t = S.full ? 0 : LOGO - 0.5; } } return true;
  }
  // the film itself: the video is the clock. If it cannot start or gets stuck, the live one takes over
  function reelDraw(c, dt) {
    const v = vid, ready = v && v.readyState >= 2, black = () => { c.save(); c.fillStyle = "#02040a"; c.fillRect(0, 0, GAME_W, GAME_H); c.restore(); return true; };
    if (!v || v._bad || !ready && (S.stuck += dt) > (S.t > 0.1 && S.full ? 2.5 : 5)) { const late = S.t > 1 && S.full; drop(); mode(false); S.t = S.full && !late ? 0 : LOGO - 0.5; S.boom = 0; return black(); }
    if (!ready || v.seeking) return black(); const t = v.currentTime; if (t > S.t + 0.001) { S.t = Math.max(S.t, t); S.stuck = 0; } else if (v.ended) S.t += dt; else if ((S.stuck += dt) > 3) { v._bad = true; }
    at(c, S.t); sounds(S.t); if (S.t >= END) stop(); return true;
  }
  function reelFrame(c) { const W = GAME_W, H = GAME_H, v = vid, k = Math.max(W / v.videoWidth, H / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k; c.fillStyle = "#02040a"; c.fillRect(0, 0, W, H); c.drawImage(v, (W - w) / 2, (H - h) / 2, w, h); if (noFlash()) { const d = 1 - Math.abs(S.t - LOGO) / 0.7; if (d > 0) { c.globalAlpha = Math.min(0.85, d * 1.6); c.fillStyle = "#02040a"; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } } }
  function at(c, t) {                                            // one frame of the film at time t
    const W = GAME_W, H = GAME_H; c.save(); if (S.on && S.film && vid && vid.videoWidth) reelFrame(c); else film(c, t); logo(c, t); const bar = H * 0.085 * (1 - ease(seg(t, END - 0.6, END))); c.globalAlpha = 1; c.fillStyle = "#000"; c.fillRect(0, 0, W, bar); c.fillRect(0, H - bar, W, bar);
    const dark = S.film ? 0 : 1 - ease(seg(t, 0, 1.3)); if (dark > 0 && S.plays) { c.globalAlpha = dark; c.fillRect(0, 0, W, H); }
    if (t > 1.2 && t < END - 0.8) { c.globalAlpha = 0.55 * seg(t, 1.2, 2); c.fillStyle = "#a9bdd4"; c.font = Math.round(H * 0.022) + "px ui-monospace, Menlo, Consolas, monospace"; c.textAlign = "right"; c.fillText((ST.isTouch() ? "tap" : "any key") + " to skip", W - H * 0.04, H - bar * 0.38); } c.restore();
  }
  return { S, get END() { return END; }, get LOGO() { return LOGO; }, SHOT, LIVE, video: () => vid, play, boot, skip, stop, draw, at };
})();
