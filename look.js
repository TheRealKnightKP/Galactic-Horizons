// look.js - how Story Mode looks (V1.13). Module LOOK.
//
// Story Mode draws its own ships, shots, telegraphs and backdrop. The rules it follows:
//   - his ship art is the picture. Bars, frames and shield rings only show up when they say something new (it was just hit, you point at it)
//   - glow comes from small pictures made once (glow()), never from canvas shadows, which are the slowest thing a phone can draw
//   - speed has to be visible: engine flames follow the throttle and dust streaks past
const LOOK = (function () {
  "use strict";
  const T = { barHold: 150, hitF: 5, smoke: 0.45, dust: 46 };
  const _glow = {}, _spr = new Map(), _white = new Map();
  const zt = () => ST.S.cam.zt, low = () => typeof gameSettings !== "undefined" && gameSettings.quality === "low";
  const edgeOn = (x, y, pad) => { const c = ST.S.cam, w = GAME_W / c.zt / 2 + pad, h = GAME_H / c.zt / 2 + pad; return Math.abs(x - c.x) < w && Math.abs(y - c.y) < h; };

  // a soft round light, drawn once per colour
  function glow(col) {
    if (_glow[col]) return _glow[col];
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.18, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    if (Object.keys(_glow).length > 80) for (const k of Object.keys(_glow).slice(0, 40)) delete _glow[k];
    return (_glow[col] = cv);
  }
  function light(c, x, y, r, col, a) { c.globalAlpha = a; c.drawImage(glow(col), x - r, y - r, r * 2, r * 2); }

  // his sprite, resized once for the size it is drawn at (sharper and much cheaper than scaling 640x480 every frame)
  // (V1.37) The camera zooms all the time, and every new size of a ship used to be painted in the middle of a fight. Now there are few sizes, and one stays until it is clearly too small or far too big
  const SIZES = [24, 34, 48, 68, 96, 136, 192, 272, 384, 544, 768, 1024], _size = new Map();
  function sizeOf(id, want) { let i = _size.get(id); if (i !== undefined && want < SIZES[i] * 1.18 && (i === 0 || want > SIZES[i] * 0.45)) return SIZES[i]; i = SIZES.findIndex(v => v >= want); if (i < 0) i = SIZES.length - 1; _size.set(id, i); if (_size.size > 300) _size.clear(); return SIZES[i]; }
  const BLANK = document.createElement("canvas"); BLANK.width = BLANK.height = 2;
  function sprite(img, w, h, tint) {
    const id = img.src + "|" + Math.round(w), px = sizeOf(id, w * Math.max(zt(), ST.T.zoomMin || 0) * renderScale * 1.08), k = img.src + "|" + px + "|" + Math.round(w) + "|" + (tint || ""); let s = _spr.get(k); if (s) return s;
    const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height; if (!nw || !nh) return { cv: BLANK, dw: w, dh: h };      // not loaded yet: nothing to remember
    const sc = Math.min(w / nw, h / nh), dw = nw * sc, dh = nh * sc, q = Math.min(4, px / Math.max(1, w));
    const cv = document.createElement("canvas"); cv.width = Math.max(2, Math.ceil(dw * q)); cv.height = Math.max(2, Math.ceil(dh * q)); const c = cv.getContext("2d"); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    let src = img, sw = nw, sh = nh; while (sw > cv.width * 2.2) { const t = document.createElement("canvas"); t.width = sw >> 1; t.height = sh >> 1; const tc = t.getContext("2d"); tc.imageSmoothingQuality = "high"; tc.drawImage(src, 0, 0, t.width, t.height); src = t; sw = t.width; sh = t.height; }
    c.drawImage(src, 0, 0, cv.width, cv.height);
    s = { cv, dw, dh }; if (_spr.size > 160) _spr.clear(); _spr.set(k, s); return s;
  }
  function whiteOf(s) { let w = _white.get(s); if (w) return w; w = document.createElement("canvas"); w.width = s.cv.width; w.height = s.cv.height; const c = w.getContext("2d"); c.drawImage(s.cv, 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = "#fff"; c.fillRect(0, 0, w.width, w.height); if (_white.size > 80) _white.clear(); _white.set(s, w); return w; }

  // ── Ships ──────────────────────────────────────────────────
  const jetName = (o, isP) => isP && WING.S.boarded ? WING.S.boarded.type : isP ? o._skin || currentShipName : o._as ? o._as : o.type === "CometAlly" ? "Comet" : o.type === "VenganceAlly" ? "Vengeance" : o.type;
  function flame(c, o, isP) {                                    // engine fire behind the ship, as long as it is pushing
    const sp = Math.hypot(o.vx || 0, o.vy || 0), k = Math.min(1.5, sp / Math.max(0.6, o.maxSpeed || o.speed || 3)), boost = isP && (ST.S.boostOn || ST.S.dashT > 0); if (k < 0.08) return;
    const fl = 0.85 + 0.15 * Math.sin(frameCount * 1.3 + o.x), L = o.w * (0.18 + 0.5 * k) * (boost ? 1.8 : 1) * (o.w > 140 ? 0.55 : 1) * fl, col = isP ? (o._flameColor || (typeof getThrusterColor === "function" ? getThrusterColor(currentShipName) : "#8084ff")) : o.isAlly ? "#7fd0ff" : "#ffb04a", W = o.h * 0.15, x0 = -o.w * 0.43;
    if (SKIN.fire(c, o, isP, SKIN.JET[o.type] && !isP && FOE.ASC[o.type] ? "#ff9af0" : col, k, boost, jetName(o, isP))) return;
    c.globalCompositeOperation = "lighter"; light(c, x0 - L * 0.25, 0, W * 2.6 + L * 0.3, col, 0.4 * Math.min(1, k));
    SKIN.burn(c, col, x0 + W * 0.4, 0, L * 1.15, W * 3, o._uid || 0, 0.95); c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
  }
  function shield(c, o, cx, cy) {                                // lit where it was hit, a red break where a side is open
    const f = o._faceFlash, F = o.shieldFaces; if (!F) return; const r = Math.max(o.w, o.h) * 0.54 + 5, nose = Math.PI + (o.rotation || 0) + (o.spriteAngleOffset || 0), A = { front: nose, right: nose + Math.PI / 2, back: nose + Math.PI, left: nose - Math.PI / 2 };
    const P = o === player, watch = P || o._lookT > 0; c.lineCap = "round";
    for (const k in A) {
      const m = o.maxShieldFaces[k]; if (!(m > 0)) continue; const v = Math.max(0, F[k] / m), fl = f && f[k] > 0 ? f[k] / SHIELD_FACE_FLASH_FRAMES : 0;
      if (!fl && !watch) continue;
      if (v <= 0) { if (watch) { c.globalAlpha = 0.55; c.strokeStyle = "#ff4a4a"; c.lineWidth = 1.6; c.beginPath(); c.arc(cx, cy, r, A[k] - 0.5, A[k] + 0.5); c.stroke(); } continue; }
      if (fl) { c.globalAlpha = 0.2 * fl; c.strokeStyle = "#8fdcff"; c.lineWidth = 12; c.beginPath(); c.arc(cx, cy, r - 4, A[k] - 0.7, A[k] + 0.7); c.stroke(); }
      c.globalAlpha = Math.min(1, (P ? 0.35 : 0.22) + 0.3 * v + fl); c.strokeStyle = fl > 0.4 ? "#ffffff" : "#4ab8ff"; c.lineWidth = 1.5 + fl * 2.5; const h = 0.68 * v; c.beginPath(); c.arc(cx, cy, r, A[k] - h, A[k] + h); c.stroke();
    }
  }
  function bars(c, o, cx) {                                      // one slim block: shield, then hull, with armor as the hull's bright edge
    if (!(o._lookT > 0) || o === player) return; const a = Math.min(1, o._lookT / 25), w = Math.max(30, Math.min(150, o.w * 0.8)), x = cx - w / 2, y = o.y - (o.mod ? 20 : 13), hp = Math.max(0, o.hp / o.maxHp), sh = o.maxShields > 0 ? Math.max(0, (o.shields || 0) / o.maxShields) : 0;
    o._hpS = o._hpS === undefined ? hp : o._hpS + (hp - o._hpS) * (hp < o._hpS ? 0.07 : 1);
    c.globalAlpha = 0.6 * a; c.fillStyle = "#05080e"; c.fillRect(x - 1.5, y - 1.5, w + 3, 8.5);
    c.globalAlpha = a; if (sh > 0) { c.fillStyle = "#4ab8ff"; c.fillRect(x, y, w * sh, 2); }
    c.fillStyle = "#fff"; c.globalAlpha = 0.75 * a; c.fillRect(x, y + 3, w * o._hpS, 3); c.globalAlpha = a; c.fillStyle = o.isAlly ? "#57e08a" : hp > 0.5 ? "#ff8a4a" : hp > 0.25 ? "#ff5a3a" : "#ff2a3a"; c.fillRect(x, y + 3, w * hp, 3);
    if (o.maxArmor > 0 && o.armor > 0) { c.fillStyle = "#dfe6ee"; c.fillRect(x, y + 6.2, w * Math.max(0, o.armor / o.maxArmor), 0.9); }
    if (o._name) { c.font = "bold 9px monospace"; c.textAlign = "center"; c.fillStyle = "#ffe08a"; c.fillText(o._name, cx, y - 5); }
  }
  // the light of an S rank: the ship's own outline, stamped outwards in every direction, so it follows the hull and not the picture's box
  function auraOf(s) {
    if (s.au) return s.au; const k = s.cv.width / s.dw, P = 13, p = Math.ceil(P * k), t = document.createElement("canvas"), a = document.createElement("canvas"); t.width = s.cv.width; t.height = s.cv.height; a.width = t.width + p * 2; a.height = t.height + p * 2;
    let c = t.getContext("2d"); c.drawImage(s.cv, 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = "#a9dcff"; c.fillRect(0, 0, t.width, t.height); c = a.getContext("2d");
    for (const [r, al] of [[12, 0.022], [9.5, 0.03], [7, 0.045], [4.8, 0.07], [3, 0.12], [1.5, 0.3]]) { c.globalAlpha = al; for (let i = 0; i < 20; i++) { const g = i * Math.PI / 10; c.drawImage(t, p + Math.cos(g) * r * k, p + Math.sin(g) * r * k); } }
    return (s.au = { cv: a, dw: s.dw + p * 2 / k, dh: s.dh + p * 2 / k });
  }
  function aura(c, s) {
    const n = STY.S.aura, L = STY.T.aura.len; if (!(n > 0)) return; const a = auraOf(s), end = Math.min(1, n / 45), k = 1 + 0.35 * Math.max(0, (n - L + 14) / 14) + (gameSettings.reduceFlash ? 0 : 0.025 * Math.sin(frameCount * 0.22)), g = c.globalAlpha;
    c.globalAlpha = end * (0.85 + (gameSettings.reduceFlash ? 0 : 0.15 * Math.sin(frameCount * 0.31))); c.drawImage(a.cv, -a.dw * k / 2, -a.dh * k / 2, a.dw * k, a.dh * k); c.globalCompositeOperation = "lighter"; c.globalAlpha = end * 0.45; c.drawImage(a.cv, -a.dw / 2, -a.dh / 2, a.dw, a.dh); c.globalCompositeOperation = "source-over"; c.globalAlpha = g;
    if (!low() && frameCount % 4 === 0) FX.burst(player.x + player.w * (0.3 + 0.4 * Math.random()), player.y + player.h * (0.3 + 0.4 * Math.random()), 1, 1.6, 22, 1.6, "#cfeaff");
  }
  function ship(o) {
    if (o._nodraw || o === player && A3.helm()) return; const c = ctx, cx = o.x + o.w / 2, cy = o.y + o.h / 2; if (!edgeOn(cx, cy, Math.max(o.w, o.h))) return;
    const P = o === player; if (o._lookT > 0 && !SUB) o._lookT--; if (!P && !o.isAlly && (AIM.S.tgt === o || Math.hypot(cx - aimCursor.x, cy - aimCursor.y) < Math.max(o.w, o.h) * 0.6)) o._lookT = Math.max(o._lookT || 0, 26);
    if (o.isAlly) o._lookT = Math.max(o._lookT || 0, o.hp < o.maxHp ? 30 : 0);
    if (o.animFrames && o.animPattern) { o._animTick = (o._animTick || 0) + (SUB ? 0 : 1); o.img = getImage(o.animFrames[o.animPattern[Math.floor(o._animTick / (o.animSpeed || 20)) % o.animPattern.length]]); }
    const nm = jetName(o, P), m3 = !(o._inv > 0) && MDL.has(nm), bank = o.w > 700 ? 0 : SKIN.lean(o, m3), th = (o.rotation || 0) + (o.spriteAngleOffset || 0);
    c.save(); c.translate(cx, cy); IMP.pose(c, o); c.rotate(o.rotation || 0);
    if (!o._noFlame && !(o.stunTimer > 0)) flame(c, o, P);
    c.rotate(o.spriteAngleOffset || 0); if (!m3) c.scale(1, 1 - SKIN.T.bank * Math.abs(bank)); if (o._warp > 0) { if (!SUB) o._warp--; const k = 1 - o._warp / 16; c.scale(0.3 + 0.7 * k, 1.6 - 0.6 * k); }      // it arrives stretched
    const dodge = P && o.dodgeIFrames > 0; c.globalAlpha = dodge ? 0.55 : o._cloak ? o._cloak : 1;
    if (o.type === "Echo" && RIV.paint(c, o, th, nm)) { /* your ship, made of light */ }
    else if (m3) {                                                    // modelled in 3D (model.js)
      const rg = P && RIG.on() && MDL.broken() ? RIG.picture() : null, s = rg ? sprite(rg, o.w, o.h, "") : MDL.outline(nm, o.w); if (P) aura(c, s); MDL.draw(c, o, th, P, nm); if (o.hp < o.maxHp * 0.8) SKIN.wear(c, o.w, o.w * 0.75, o, SKIN.get(rg || o.img, o.w)); if (o._hitF > 0) { const g = c.globalAlpha; c.globalAlpha = Math.min(1, IMP.white(o)); c.drawImage(whiteOf(s), -s.dw / 2, -s.dh / 2, s.dw, s.dh); c.globalAlpha = g; }
    } else if (o.mod && SH.drawBody(o)) { /* drawn in parts */ }
    else if (o.kit && typeof KIT !== "undefined" && KIT.drawBody(c, o)) { RX.dress(c, o); GEAR.dress(c, o, th); /* a sliced ship draws the pieces it has left */ }
    else if (o.img && o.img.complete && o.img.naturalWidth > 0) {
      const s = sprite(P && RIG.on() ? RIG.picture() : o.img, o.w, o.h, ""); if (P) aura(c, s); SKIN.show(c, s, o, SKIN.get(P && RIG.on() ? RIG.picture() : o.img, o.w), th, jetName(o, P));
    } else light(c, 0, 0, o.w * 0.5, o.isAlly ? "#7dffb0" : "#ff8a4a", 0.6);      // the picture is still loading
    c.restore(); if (o._hitF > 0 && !FX.frozen() && !SUB) o._hitF--;
    c.save();
    if (o.stunTimer > 0 && !o._dummy) { c.globalAlpha = 0.75; c.strokeStyle = "#c58cff"; c.lineWidth = 1.5; for (let k = 0; k < 3; k++) { const a = frameCount * 0.12 + k * 2.09, r = Math.min(o.w, o.h) * 0.42; c.beginPath(); c.moveTo(cx + Math.cos(a) * r * 0.4, cy + Math.sin(a) * r * 0.4); c.lineTo(cx + Math.cos(a + 0.35) * r * 0.75, cy + Math.sin(a + 0.35) * r * 0.75); c.lineTo(cx + Math.cos(a + 0.1) * r, cy + Math.sin(a + 0.1) * r); c.stroke(); } }
    if (dodge) light(c, cx, cy, o.w * 0.9, "#9fe8ff", 0.35);
    shield(c, o, cx, cy); bars(c, o, cx); c.restore();
    if (!P && !o.isAlly && (o.zones || o.st || o.corrosionTimer > 0 || o._dr)) { o._hpFlash = 0; CB.drawStatus(o); }
    // hurt ships smoke and throw sparks
    if (!low() && !P && o.hp < o.maxHp * T.smoke && frameCount % 5 === 0 && typeof _thrusterParticles !== "undefined" && _thrusterParticles.length < MAX_THRUSTER_PARTICLES) _thrusterParticles.push({ x: cx + (Math.random() - 0.5) * o.w * 0.5, y: cy + (Math.random() - 0.5) * o.h * 0.5, vx: (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.5) * 0.6 - 0.2, life: 30, maxLife: 30, color: Math.random() < 0.3 ? "#ff9a3c" : "#5a5f6a", shape: "ghost", size: Math.max(4, o.w * 0.08) });
  }
  function hurt(e) { e._lookT = T.barHold; e._hitF = T.hitF; NOX.struck(e); }

  // the wind-up before enemy fire: light gathers at the nose and a thin ring closes in on the ship
  function telegraphs() {
    const c = ctx; c.save();
    for (const e of enemies) {
      if (e.dead || !(e._tgActive > 0)) continue; const len = e._tgLenCache || TELEGRAPH_FRAMES, k = 1 - e._tgActive / len, cx = e.x + e.w / 2, cy = e.y + e.h / 2; if (!edgeOn(cx, cy, e.w)) continue;
      const R = Math.max(e.w, e.h) * 0.5, a = e.rotation || 0, nx = cx + Math.cos(a) * e.w * 0.42, ny = cy + Math.sin(a) * e.w * 0.42;
      c.globalCompositeOperation = "lighter"; light(c, nx, ny, 10 + R * 0.55 * k, "#ff5a2a", 0.35 + 0.6 * k); c.globalCompositeOperation = "source-over";
      c.globalAlpha = 0.25 + 0.65 * k; c.strokeStyle = k > 0.75 ? "#ffffff" : "#ff7a4a"; c.lineWidth = 1.4 + 1.2 * k; const r = R * (1.7 - 0.75 * k) + 6; c.beginPath(); c.arc(cx, cy, r, a - 0.55, a + 0.55); c.stroke(); c.beginPath(); c.arc(cx, cy, r, a + Math.PI - 0.55, a + Math.PI + 0.55); c.stroke();
    }
    c.restore();
  }

  // ── Shots ──────────────────────────────────────────────────
  function bullets() {
    const c = ctx, Z = 60; c.save(); c.lineCap = "round";
    for (const list of [enemyBullets, playerBullets]) for (const b of list) {
      if (b._gn && b._gn !== "reflect" || b.dead) continue; if (b._gn) continue;
      const x = b.x + (b.w || 4) / 2, y = b.y + (b.h || 4) / 2; if (!edgeOn(x, y, Z)) continue;
      const foe = list === enemyBullets, a = Math.atan2(b.vy || 0, b.vx || 1), ca = Math.cos(a), sa = Math.sin(a), sz = Math.max(2.4, Math.min(11, Math.min(b.w || 4, b.h || 4) * 0.62 + (b.weaponSize || 1) * 0.3)), cat = b.category || "laser";
      if (b._mortar) { c.globalAlpha = 0.5; c.strokeStyle = b.color; c.lineWidth = 1; c.setLineDash([4, 5]); c.beginPath(); c.arc(x + b.vx * b._mortar, y + b.vy * b._mortar, b._maoe, 0, 6.2832); c.stroke(); c.setLineDash([]); }
      const col = b.vengeanceShot ? "#ff2a3a" : b._ally && !b._rig ? "#7dffb0" : foe && b._fc ? b._fc : foe ? (cat === "ballistic" ? "#ffa03a" : cat === "distortion" ? "#c070ff" : "#ff4a5a") : (b.color || "#9fe8ff");
      if (b.missile) { GEAR.missile(c, foe ? "foemissile" : "missile", x, y, a, foe ? 30 : 26, foe ? "" : col); continue; }
      c.globalCompositeOperation = "lighter"; light(c, x, y, sz * (foe ? 3.4 : 3.6), col, foe ? 0.5 : 0.45); c.globalCompositeOperation = "source-over";
      if (cat === "ballistic") {                                 // a shell: round head, short hot tail
        c.globalCompositeOperation = "lighter"; tracer(c, x, y, a, sz * 5.4, sz * 3.6, col, 1); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.fillStyle = "#fff6e0"; c.beginPath(); c.arc(x, y, sz * 0.52, 0, 6.2832); c.fill();
      } else {                                                   // a bolt: long and thin with a white core
        const L = sz * 4.6 + 6; c.globalCompositeOperation = "lighter"; tracer(c, x + ca * sz * 0.6, y + sa * sz * 0.6, a, L, sz * 2.9, col, 1); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.strokeStyle = "#ffffff"; c.lineWidth = sz * 0.36; c.beginPath(); c.moveTo(x - ca * L * 0.42, y - sa * L * 0.42); c.lineTo(x + ca * sz * 0.5, y + sa * sz * 0.5); c.stroke();
      }
    }
    c.restore();
  }

  // ── Backdrop ───────────────────────────────────────────────
  let _bg = null, _bgKey = "", _dust = null;
  function noise(seed) {                                         // smooth value noise, a few octaves, for clouds
    const P = new Float32Array(4096); let s = seed >>> 0 || 1; for (let i = 0; i < 4096; i++) { s = (s * 1664525 + 1013904223) >>> 0; P[i] = s / 4294967296; }
    const v = (x, y) => P[((x & 63) + (y & 63) * 64) & 4095], f = (t) => t * t * (3 - 2 * t);
    const n1 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = f(x - xi), w = f(y - yi); return (v(xi, yi) * (1 - u) + v(xi + 1, yi) * u) * (1 - w) + (v(xi, yi + 1) * (1 - u) + v(xi + 1, yi + 1) * u) * w; };
    return (x, y) => { let a = 0, k = 0.5, q = 1; for (let o = 0; o < 5; o++) { a += n1(x * q + o * 17.3, y * q + o * 9.1) * k; k *= 0.5; q *= 2.03; } return a; };
  }
  function build(key, pal) {
    const W = 360, H = 220, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d"), im = c.createImageData(W, H), d = im.data; let sd = 7; for (const ch of key) sd = (sd * 31 + ch.charCodeAt(0)) >>> 0; const n = noise(sd), n2 = noise(sd ^ 0x5bd1e995);
    const hx = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], B = hx(pal.bg), C1 = hx(pal.c1), C2 = hx(pal.c2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / 74, w = y / 74, wx = n2(u + 3, w) * 1.6, a = Math.max(0, n(u + wx, w + wx) - 0.44) * 2.3, b = Math.max(0, n2(u * 1.3 + 9, w * 1.3 - wx) - 0.5) * 2.2, dark = Math.max(0, n(u * 2 + 40, w * 2) - 0.5) * 1.1, i = (y * W + x) * 4, k = pal.k === undefined ? 0.5 : pal.k;
      for (let q = 0; q < 3; q++) d[i + q] = Math.min(255, (B[q] + C1[q] * a * k + C2[q] * b * k) * (1 - Math.min(0.55, dark))); d[i + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    // the far stars are painted into the cloud picture, which is stretched to the screen's own pixels once: after that it is one plain copy a frame
    const q = Math.min(1.5, renderScale), big = document.createElement("canvas"); big.width = Math.ceil((GAME_W + 140) * q); big.height = Math.ceil((GAME_H + 92) * q); const bc = big.getContext("2d", { alpha: false }); bc.imageSmoothingEnabled = true; bc.imageSmoothingQuality = "high"; bc.drawImage(cv, 0, 0, big.width, big.height); bc.scale(q, q);
    let s = sd ^ 0x1234567; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, COLS = ["#dfe9ff", "#ffd9b0", "#a9c8ff"], col = (t) => t < 0.7 ? 0 : t < 0.85 ? 1 : 2;
    if (!pal.noStars) for (let k = 0; k < 420; k++) { const z = 0.35 + r() * 0.75; bc.globalAlpha = 0.25 + 0.6 * r(); bc.fillStyle = COLS[col(r())]; bc.beginPath(); bc.arc(r() * (GAME_W + 140), r() * (GAME_H + 92), z, 0, 6.2832); bc.fill(); }
    const layers = []; for (const [N, z0, par] of [[80, 1.0, 0.10], [34, 1.7, 0.24]]) { const L = []; for (let k = 0; k < N; k++) L.push({ x: r(), y: r(), z: z0 * (0.7 + r() * 0.8), c: col(r()), a: 0.45 + 0.55 * r(), g: z0 > 1.5 && r() > 0.72 }); layers.push({ L, par }); }
    _bg = { cv: big, layers, COLS, W: GAME_W + 140, H: GAME_H + 92 };
  }
  const PAL0 = { bg: "#04070f", c1: "#3a2f8a", c2: "#14607a", k: 0.42 };
  const skyKey = (k, pal) => k + pal.bg + pal.c1 + pal.c2 + (pal.k || "") + GAME_W;
  function backdrop(c) {
    if (SIM.backdrop(c) || TER.backdrop(c)) return;
    const lv = LV.on() && LV.cur() && LV.cur().env, pal = (lv && lv.sky) || PAL0, key = skyKey((LV.S && LV.S.key) || "free", pal); if (key !== _bgKey) { _bgKey = key; build(key, pal); }
    const cam = ST.S.cam, W = GAME_W, H = GAME_H, qw = window.quadW || 6000, qh = window.quadH || 3600;
    c.globalAlpha = 1; c.drawImage(_bg.cv, Math.round(-70 - (cam.x / qw - 0.5) * 112), Math.round(-46 - (cam.y / qh - 0.5) * 74), _bg.W, _bg.H);      // it hangs far back: over a whole map it only drifts a little
    if (pal.noStars) return;
    for (const l of _bg.layers) { const PW = W + 40, PH = H + 40, ox = cam.x * l.par * cam.zt, oy = cam.y * l.par * cam.zt;
      for (const p of l.L) { const x = ((p.x * PW - ox) % PW + PW) % PW - 20, y = ((p.y * PH - oy) % PH + PH) % PH - 20; c.globalAlpha = p.a; if (p.g) c.drawImage(glow("#a9c8ff"), x - 8, y - 8, 16, 16); c.fillStyle = _bg.COLS[p.c]; c.fillRect(x - p.z / 2, y - p.z / 2, p.z, p.z); } }
    c.globalAlpha = 1;
  }
  function dust(c) {                                             // specks close to the camera, stretched by how fast it moves
    const cam = ST.S.cam, W = GAME_W, H = GAME_H; if (!_dust) { _dust = []; for (let i = 0; i < T.dust; i++) _dust.push({ x: Math.random(), y: Math.random(), z: 0.7 + Math.random() * 0.9 }); }
    const vx = (cam.x - (cam._lx === undefined ? cam.x : cam._lx)) * cam.zt, vy = (cam.y - (cam._ly === undefined ? cam.y : cam._ly)) * cam.zt; cam._lx = cam.x; cam._ly = cam.y; const sx = (cam._vx || 0) * cam.zt, sy = (cam._vy || 0) * cam.zt, sp = Math.hypot(sx, sy); if (Math.hypot(vx, vy) > 200) return;
    c.save(); c.lineCap = "round"; c.strokeStyle = "#cfe4ff"; const n = low() ? T.dust >> 1 : T.dust;
    for (let i = 0; i < n; i++) { const p = _dust[i]; p.x = ((p.x - vx * p.z / W) % 1 + 1) % 1; p.y = ((p.y - vy * p.z / H) % 1 + 1) % 1; const x = p.x * W, y = p.y * H, k = 1.6 * p.z; c.globalAlpha = Math.min(0.5, 0.10 + sp * 0.022) * (p.z - 0.4); c.lineWidth = p.z * 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + sx * k + 0.5, y + sy * k); c.stroke(); }
    c.restore();
  }
  // ── Explosions ── light first, then fire that cools into smoke, and sparks that outrun both
  const _ex = []; let _smoke = null;
  function smokeSprite() { if (_smoke) return _smoke; const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"); for (let i = 0; i < 7; i++) { const a = i * 2.4, x = 32 + Math.cos(a) * 11, y = 32 + Math.sin(a) * 11, g = c.createRadialGradient(x, y, 1, x, y, 20); g.addColorStop(0, "rgba(46,40,44,0.55)"); g.addColorStop(1, "rgba(30,26,32,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); } return (_smoke = cv); }
  function explode(x, y, w, vx, vy) {
    NOX.flash(x, y, 150 + w * 1.6, 34);
    const k = Math.min(1, w / 320), lo = low(), n = lo ? 3 : 4 + Math.round(k * 12), R = 10 + w * 0.5; if (_ex.length > 150) _ex.splice(0, _ex.length - 150);
    _ex.push({ k: "flash", a: 0.95 - k * 0.45, x, y, r: R * 2.6, t: 9 + k * 8, T: 9 + k * 8 }); FX.ring("ring", x, y, R * 0.3, R * 2.1, 15 + k * 14, "#ffd9a0", 0.9, 2 + k * 4); if (w > 180) FX.ring("ring", x, y, R * 0.2, R * 3.2, 34, "#ff8a4a", 0.6, 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = Math.random() * w * 0.34, s = 0.3 + Math.random() * 1.6, t = 20 + Math.random() * 18 + k * 22; _ex.push({ k: "fire", x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: (vx || 0) * 0.5 + Math.cos(a) * s, vy: (vy || 0) * 0.5 + Math.sin(a) * s, r: R * (0.35 + Math.random() * 0.5), t, T: t, d: Math.random() * k * 34 | 0 }); }
    const m = lo ? 5 : 9 + Math.round(k * 22); for (let i = 0; i < m; i++) { const a = Math.random() * 6.283, s = 3 + Math.random() * (5 + k * 5), t = 16 + Math.random() * 22; _ex.push({ k: "spark", x, y, vx: (vx || 0) * 0.5 + Math.cos(a) * s, vy: (vy || 0) * 0.5 + Math.sin(a) * s, r: 1 + Math.random() * 1.6, t, T: t }); }
  }
  function warp(e) { const x = e.x + e.w / 2, y = e.y + e.h / 2; e._warp = 16; if (!edgeOn(x, y, e.w)) return; _ex.push({ k: "flash", a: 0.7, x, y, r: e.w * 1.1, t: 12, T: 12 }); FX.ring("ring", x, y, e.w * 0.9, 6, 14, "#ff9a7a", 0.8, 2); }
  function explosions(c) {
    if (!_ex.length) return; c.save(); c.lineCap = "round";
    const fz = FX.frozen(); for (let i = _ex.length - 1; i >= 0; i--) {
      const p = _ex[i]; if (fz) { if (p.d > 0 || p.t === p.T) continue; } else if (SUB) { if (p.d > 0) continue; } else { if (p.d > 0) { p.d--; continue; } if (--p.t <= 0) { _ex.splice(i, 1); continue; } } if (p.vx !== undefined && !fz && !SUB) { p.x += p.vx; p.y += p.vy; const f = p.k === "spark" ? 0.93 : 0.95; p.vx *= f; p.vy *= f; } if (!edgeOn(p.x, p.y, p.r * 2 + 8)) continue; const q = p.t / p.T;
      if (p.k === "flash") { c.globalCompositeOperation = "lighter"; light(c, p.x, p.y, p.r * (1.2 - q * 0.4), "#ffd9a0", q * p.a); }
      else if (p.k === "fire") { const r = p.r * (1.5 - q * 0.8); if (q < 0.6) { c.globalCompositeOperation = "source-over"; c.globalAlpha = Math.min(1, q * 1.7); c.drawImage(smokeSprite(), p.x - r * 1.3, p.y - r * 1.3, r * 2.6, r * 2.6); } if (q > 0.3) { c.globalCompositeOperation = "lighter"; light(c, p.x, p.y, r * 1.25, q > 0.75 ? "#ffd070" : q > 0.5 ? "#ff8a3a" : "#c43a1a", (q - 0.3) * (1.35 - Math.min(0.5, p.r / 300))); } }
      else { c.globalCompositeOperation = "lighter"; c.globalAlpha = q; c.strokeStyle = q > 0.5 ? "#ffe9b8" : "#ff8a3a"; c.lineWidth = p.r; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2); c.stroke(); }
    }
    c.restore();
  }
  let _brushed = false; function brushes() { if (_brushed) return; _brushed = true; const z = page(2, 2).getContext("2d"); tracer(z, 0, 0, 0, 9, 3, "#ff4a5a", 1); beam(z, 0, 0, 5, 5, 9, "#ffffff", 1); lane(z, 0, 0, 0, 9, 9, 1, "#ff5a3a"); for (const q of ["#ffd9a0", "#ff8a4a", "#ffffff", "#ffe14a", "#ffb04a", "#7fd0ff", "#9fe8ff", "#ff9a7a"]) shock(z, 0, 0, 3, q, 1); zone(z, 0, 0, 3, 0.5, "#ff8a3a"); SKIN.burn(z, "#ffb45a", 0, 0, 3, 3, 0, 1); }
  // things a mission needs that can be made while you look at it on the map (V1.39)
  function early(k) { const L = GH_LEVELS[k]; if (window.gameMode === "story" && state === "playing") return; brushes(); if (!L || !L.env || L.map) return; const pal = L.env.sky || PAL0, key = skyKey(k, pal); if (key !== _bgKey) { _bgKey = key; build(key, pal); } }
  // before a level starts: every kind of ship in it is drawn once where nobody sees it, so its pictures, its scratch picture and its guns are there when it arrives (V1.37)
  function prewarm(list) {
    const cam = ST.S.cam; for (const [t, n] of list) { const d = ENEMIES[t] || FOE.EXTRA[t], w = ST.T.size[t] || 60; if (!d || t === "Dominion" || !d.image) continue; const os = []; for (let i = 0; i < Math.min(5, n); i++) { const o = { type: t, x: cam.x - w / 2, y: cam.y - w * 0.375, w, h: w * 0.75, img: getImage(d.image), rotation: 0, spriteAngleOffset: Math.PI, vx: 1, vy: 0, speed: 2, hp: 1, maxHp: 1, _hitF: 0 }; if (!o.img.complete || !o.img.naturalWidth) break; try { if (KIT.wants(o)) KIT.attach(o); ship(o); } catch (e) {} os.push(o); } for (const o of os) SKIN.free(o); }
    brushes();      // the brushes
    getImage("tiles_bone.webp"); for (const q of ["#ffe2a8", "#8fdcff", "#ffd9a0", "#ff7a2a", "#ff5a2a", "#ff4a5a", "#ffa03a", "#ffe9b8", "#ffb04a", "#7dffb0", "#7fd0ff", "#9fe8ff"]) glow(q);
  }
  // where you were a moment ago: the shape of your ship in light (V1.38)
  const _gh = new Map(); function ghost(c, x, y, a, w, col) { const nm = jetName(player, true), s = MDL.has(nm) ? MDL.outline(nm, player.w) : sprite(RIG.on() ? RIG.picture() : player.img, player.w, player.h, ""), k = nm + "|" + player.w + "|" + col + "|" + s.cv.width; let v = _gh.get(k); if (!v) { v = document.createElement("canvas"); v.width = s.cv.width; v.height = s.cv.height; const q = v.getContext("2d"); q.drawImage(s.cv, 0, 0); q.globalCompositeOperation = "source-atop"; q.globalAlpha = 0.72; q.fillStyle = col; q.fillRect(0, 0, v.width, v.height); if (_gh.size > 12) _gh.clear(); _gh.set(k, v); } const z = w / player.w; c.save(); c.translate(x, y); c.rotate(a + (player.spriteAngleOffset || 0)); c.drawImage(v, -s.dw / 2 * z, -s.dh / 2 * z, s.dw * z, s.dh * z); c.restore(); }
  // ── Brushes (V1.38) ── painted once a colour, then only stretched and turned: shots with a tail that fades, beams with soft sides, shock waves, danger zones
  // f gives how much there is and how white it is. Both are counted once a shape; a new colour is then only two strokes, so none of it is made pixel by pixel in a fight
  const _mask = {}, _br = new Map(), page = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  function maskOf(kind, w, h, f) { if (_mask[kind]) return _mask[kind]; const M = [page(w, h), page(w, h)], Q = M.map(m => m.getContext("2d")), I = Q.map(q => q.createImageData(w, h)), u = (v) => 255 * Math.max(0, Math.min(1, v)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [a, hot] = f(x + 0.5, y + 0.5), o = (y * w + x) * 4; for (let n = 0; n < 2; n++) { const D = I[n].data; D[o] = D[o + 1] = D[o + 2] = 255; D[o + 3] = u(n ? hot : a); } } Q.forEach((q, n) => q.putImageData(I[n], 0, 0)); return (_mask[kind] = M); }
  function dye(M, col) { const cv = page(M[0].width, M[0].height), q = cv.getContext("2d"); q.drawImage(M[0], 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = col; q.fillRect(0, 0, cv.width, cv.height); q.globalCompositeOperation = "source-atop"; q.drawImage(M[1], 0, 0); return cv; }
  function brush(kind, col, w, h, f) { const k = kind + col; let v = _br.get(k); if (v) return v; v = dye(maskOf(kind, w, h, f), col); if (_br.size > 160) _br.clear(); _br.set(k, v); return v; }
  // a shot: x, y is its head
  function tracer(c, x, y, a, L, w, col, al) { const s = brush("t", col, 112, 28, (u, v) => { const r = (v - 14) / 14; if (u > 94) { const d = Math.hypot((u - 94) / 15, r); return [Math.exp(-d * d * 3.2) * (1 - Math.max(0, (u - 104) / 8)), 1.5 - d * 2.6]; } const t = u / 94, W = 0.22 + 0.78 * Math.pow(t, 0.8), q = r / W, I = Math.exp(-q * q * 3.2) * Math.pow(t, 1.35); return [Math.pow(I, 0.8) * 1.1, (I - 0.5) * 2.6]; }); c.globalAlpha = al === undefined ? 1 : al; c.translate(x, y); c.rotate(a); c.drawImage(s, -L * 94 / 94, -w * 0.5, L * 112 / 94, w); c.rotate(-a); c.translate(-x, -y); }
  // a beam between two points
  // somebody is aiming: a band with arrows running along it, solid once it is locked. x, y, a: from where and which way. L: how far. w: how wide. k: how sure (0 to 1)
  function aim(c, x, y, a, L, col, lock, k, w) {
    if (LAB.on()) LAB.S.aims = (LAB.S.aims || 0) + 1; k = Math.max(0, Math.min(1, k)); c.save(); c.setLineDash([]); c.globalCompositeOperation = "lighter"; if (lock) beam(c, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, w * 2.4, col, 0.6); c.globalCompositeOperation = "source-over"; c.translate(x, y); c.rotate(a); c.lineCap = "butt"; c.strokeStyle = lock ? "#ffffff" : col; c.lineWidth = lock ? 1.8 : 1.1; c.globalAlpha = lock ? 0.9 : 0.25 + 0.5 * k;
    const h = w * 0.5 * (lock ? 1 : 1.6 - 0.6 * k); c.beginPath(); c.moveTo(0, -h); c.lineTo(L, -h); c.moveTo(0, h); c.lineTo(L, h); c.stroke(); { const g = c.globalAlpha; c.globalAlpha = lock ? 0.16 : 0.07 + 0.11 * k; c.fillStyle = col; c.fillRect(0, -h, L, h * 2); c.globalAlpha = g; } const g = Math.max(70, w * 1.7), s = Math.min(h * 0.72, 26), o = frameCount * (lock ? 9 : 3.4) % g; c.lineWidth = lock ? 2.6 : 1.8; c.beginPath(); for (let q = o; q < L; q += g) { c.moveTo(q - s, -s); c.lineTo(q, 0); c.lineTo(q - s, s); } c.globalAlpha *= 0.8; c.stroke(); c.restore();
  }
  function beam(c, x1, y1, x2, y2, w, col, al) { const s = brush("b", col, 4, 48, (u, v) => { const r = Math.abs(v - 24) / 24, g = Math.exp(-r * r * 9); return [g * 0.62 + Math.exp(-r * r * 60) * 0.6 - 0.004, (0.24 - r) * 7]; }), a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1); c.globalAlpha = al; c.translate(x1, y1); c.rotate(a); c.drawImage(s, 1, 0, 2, 48, 0, -w * 0.5, L, w); c.rotate(-a); c.translate(-x1, -y1); }
  // a wave: bright at the edge, thin behind it
  function shock(c, x, y, r, col, al) { const s = brush("s", col, 256, 256, (u, v) => { const d = Math.hypot(u - 128, v - 128) / 124, e = d > 1 ? 0 : Math.exp(-(1 - d) * 11) * Math.min(1, (1 - d) * 40); return [e, (e - 0.72) * 2.2]; }); c.globalAlpha = al; c.drawImage(s, x - r * 1.032, y - r * 1.032, r * 2.064, r * 2.064); }
  // something will land here: the edge glows, the middle fills up, white when it is time to be gone
  function zone(c, x, y, R, k, col) {
    const s = brush("z", col, 192, 192, (u, v) => { const d = Math.hypot(u - 96, v - 96) / 95; return [d > 1 ? 0 : (0.05 + 0.62 * Math.pow(d, 7)) * Math.min(1, (1 - d) * 60), 0]; }), hot = k > 0.75 && (frameCount >> 2 & 1); c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.55 + 0.45 * k; c.drawImage(s, x - R, y - R, R * 2, R * 2); c.globalAlpha = 0.5 + 0.4 * k; const q = R * Math.max(0.05, k); c.drawImage(s, x - q, y - q, q * 2, q * 2); c.globalCompositeOperation = "source-over";
    c.globalAlpha = 0.85; c.strokeStyle = hot ? "#ffffff" : col; c.lineWidth = hot ? 2.4 : 1.5; const t = frameCount * 0.012; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x, y, R, t + i * 1.5708, t + i * 1.5708 + 1.2); c.stroke(); } c.globalAlpha = 1;
  }
  // a lane something is about to rush down: arrows run along it and it fades out at the end
  function lane(c, x, y, a, L, w, k, col) { c.save(); c.translate(x, y); c.rotate(a); c.globalCompositeOperation = "lighter"; const s = brush("l", col, 128, 32, (u, v) => { const r = Math.abs(v - 16) / 16; return [(0.16 + 0.6 * Math.pow(r, 6)) * Math.min(1, (1 - r) * 14) * (1 - u / 128), 0]; }); c.globalAlpha = 0.35 + 0.65 * k; c.drawImage(s, 0, -w / 2, L, w); c.strokeStyle = col; c.lineWidth = 2; c.lineJoin = "miter"; for (let i = 0; i < 5; i++) { const f = ((frameCount * 0.03 + i / 5) % 1), px = f * L; c.globalAlpha = (1 - f) * (0.3 + 0.6 * k); c.beginPath(); c.moveTo(px - w * 0.14, -w * 0.24); c.lineTo(px + w * 0.06, 0); c.lineTo(px - w * 0.14, w * 0.24); c.stroke(); } c.restore(); }
  // sparks, engine glow and smoke of Story Mode (V1.38): sparks are streaks, the glow behind a ship is soft and grows as it cools, smoke is smoke. It used to be flat dots
  const _puff = new Map(); function puffOf(col) { let v = _puff.get(col); if (v) return v; const h = /^#[0-9a-f]{6}$/i.test(col) ? col : "#a9c8ff", n = parseInt(h.slice(1), 16), R = n >> 16, G = n >> 8 & 255, B = n & 255, cv = document.createElement("canvas"); cv.width = cv.height = 48; const q = cv.getContext("2d"), g = q.createRadialGradient(24, 24, 0, 24, 24, 24); for (const [s, a] of [[0, 1], [0.25, 0.72], [0.55, 0.26], [0.8, 0.06], [1, 0]]) g.addColorStop(s, "rgba(" + R + "," + G + "," + B + "," + a + ")"); q.fillStyle = g; q.fillRect(0, 0, 48, 48); v = { cv, dark: Math.max(R, G, B) < 140 }; if (_puff.size > 60) _puff.clear(); _puff.set(col, v); return v; }
  function puffs(c, L) {
    c.save(); c.lineCap = "round"; for (const p of L) { const v = puffOf(p.color); if (!v.dark || !edgeOn(p.x, p.y, 40)) continue; const t = p.life / p.maxLife, r = p.size * (1.2 + 2.6 * (1 - t)); c.globalAlpha = Math.min(1, t * 1.4) * 0.55; c.drawImage(v.cv, p.x - r, p.y - r, r * 2, r * 2); }
    c.globalCompositeOperation = "lighter"; for (const p of L) { const v = puffOf(p.color); if (v.dark || !edgeOn(p.x, p.y, 40)) continue; const t = Math.min(1, p.life / p.maxLife), s = Math.hypot(p.vx, p.vy); if (p.shape === "blade" || p.size < 3 && s > 0.35) { const k = p.shape === "blade" ? 2.6 : 2.2; c.globalAlpha = Math.min(1, t * 1.3); c.strokeStyle = p.color; c.lineWidth = Math.max(0.5, p.size * 0.75 * t); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * k, p.y - p.vy * k); c.stroke(); } else { const r = p.size * (1.5 + 1.5 * (1 - t)); c.globalAlpha = t * t * 0.62; c.drawImage(v.cv, p.x - r, p.y - r, r * 2, r * 2); } }
    c.restore();
  }
  // the small marks a hit leaves, and the old explosions of ships that still use them, with the same brushes (V1.39)
  function hits(c, L) {
    if (!L.length) return; c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round"; for (const e of L) {
      const t = 1 - e.life / e.maxLife, a = e.life / e.maxLife; if (!edgeOn(e.x, e.y, 60)) continue;
      if (e.type === "ballistic") shock(c, e.x, e.y, Math.max(1, e.maxR * (1 - (1 - t) * (1 - t))), "#ff9a3a", a); else if (e.type === "laser_pellet") { c.globalAlpha = a; c.strokeStyle = "#ff9a7a"; c.lineWidth = 1.5 * a + 0.4; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x - e.vx * 3, e.y - e.vy * 3); c.stroke(); }
      else if (e.type === "distortion_wave") { const q = e.life - (e.delay || 0); if (q > 0) shock(c, e.x, e.y, Math.max(1, e.maxR * (1 - q / e.maxLife)), "#bb66ff", q / e.maxLife * 0.8); } else if (e.type === "railgun_circle") light(c, e.x, e.y, Math.max(1, e.maxR * Math.min(1, t * 2.5) * 1.5), t < 0.4 ? "#fff0d0" : "#ff7a1a", a);
      else if (e.ring) { const r = (e.r || 0) + ((e.maxR || 20) - (e.r || 0)) * t; if (e.maxR > 14) shock(c, e.x, e.y, Math.max(1, r), e.color || "#ffffff", a * 0.8); else { c.globalAlpha = a * 0.7; c.strokeStyle = e.color || "#ffffff"; c.lineWidth = Math.max(0.6, 1.8 * (1 - t)); c.beginPath(); c.arc(e.x, e.y, Math.max(0.5, r), 0, 6.2832); c.stroke(); } }
      else if (e.arc) beam(c, e.x, e.y, e.tx, e.ty, 9, e.color || "#44ffff", a);
    } c.restore();
  }
  function deaths(c, L) { c.save(); c.globalCompositeOperation = "lighter"; for (const e of L) { if (e.delay > 0 || !edgeOn(e.x, e.y, 200)) continue; const t = 1 - e.life / e.maxLife, a = e.life / e.maxLife; if (e.type === "death_exp") { const r = e.radius * Math.min(1, t * 2.8); light(c, e.x, e.y, Math.max(1, r * 1.8), e.color, a); light(c, e.x, e.y, Math.max(1, r * 0.7), "#fff0d0", a * a); } else if (e.type === "death_shockwave") shock(c, e.x, e.y, Math.max(1, e.maxR * t), "#cfd8ff", (1 - t) * 0.8); } c.restore(); }
  const clear = () => { _ex.length = 0; _spr.clear(); _white.clear(); };
  return { aim, early, hits, deaths, maskOf, dye, tracer, beam, shock, zone, lane, puffs, ghost, prewarm, auraOf, T, whiteOf, explode, explosions, warp, ship, hurt, telegraphs, bullets, backdrop, dust, glow, light, sprite, edgeOn, clear, stats: () => ({ sprites: _spr.size, glows: Object.keys(_glow).length, bg: _bgKey }) };
})();
