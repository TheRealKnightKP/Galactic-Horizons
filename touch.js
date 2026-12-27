// touch.js - the Story Mode phone controls (V1.13). Module TCH. ST.buildTouch and the ST.layout* names point here.
//
// Every finger keeps its one job and never has to leave it:
//   left thumb    moves. Touch anywhere on the left half and the stick appears under it. Two quick taps = dash.
//   right thumb   aims. Drag anywhere on the right half, no pad to look for. The crosshair holds on to ships (assist.js). Tap a ship to jump to it.
//   index finger  FIRE. Hold to shoot, SLIDE to change gun without letting go: the six guns sit in the same six directions as the wheel.
//   ALT           tap = this gun's alt. SLIDE = the alt of the gun in that direction, without swapping. Same six directions.
//   DASH, PARRY   under the right thumb. Hold DASH for boost.
//   POWER         tap = SURGE, hold = MEND (both spend momentum).
// controls.js is the editor: every button can be moved, resized, mirrored and faded.
const TCH = (function () {
  "use strict";
  const T = { slide: 38, show: 15, stickR: 56, sens: 3.0, accel: 0.9, tapMs: 190, stick: 0.62, tapPx: 12, dblMs: 280, altHold: 95, powHold: 210, dashHold: 300, wheelMs: 380 };
  const LAY_IDS = ["stStick", "stFire", "stAlt", "stParry", "stDash", "stPower", "stDuo", "stLamp"];
  const LAY_NAME = { stStick: "Move stick", stFire: "Fire (slide = swap)", stAlt: "Alt (slide = cast)", stParry: "Parry", stDash: "Dash", stPower: "Mend / Surge", stDuo: "With Badger", stLamp: "Headlight (in the dark)" };
  const ALT = { precision: "CHARGE", burst: "BALL", missile: "MARK", utility: "HOOK", beacon: "DEVICE", saw: "RECALL" };
  const GID = { precision: "snap", burst: "ball", missile: "mark", utility: "hook", beacon: "device", saw: "recall" };
  let ui = null, lay = null, editing = false; const S = { casts: 0, swaps: 0, dashes: 0, locks: 0, autoFire: false, hint: 0 };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const kx = () => GAME_W / window.innerWidth, ky = () => GAME_H / window.innerHeight;
  const scale = () => clamp(window.innerHeight / 390, 0.7, 1.15);
  const buzz = (n) => ST.buzz(n, "touch");
  const sens = () => (typeof gameSettings !== "undefined" && typeof gameSettings.touchSens === "number" ? gameSettings.touchSens : 1);

  // ── Layout ─────────────────────────────────────────────────
  function layoutState() {
    const g = (typeof gameSettings !== "undefined" && gameSettings) || {};
    const L = g.touchLayout && typeof g.touchLayout === "object" ? g.touchLayout : (g.touchLayout = {});
    if (typeof L.mirror !== "boolean") L.mirror = false; if (typeof L.opacity !== "number" || !isFinite(L.opacity)) L.opacity = 1; if (!L.items || typeof L.items !== "object" || L.v !== 2) { L.items = {}; L.v = 2; }   // v2: the old buttons are gone, so old positions are dropped
    return L;
  }
  function layoutApply() {
    if (!lay) return; const L = layoutState(), base = scale(), mir = L.mirror;
    for (const id of LAY_IDS) {
      const el = lay.els[id], it = L.items[id] || { dx: 0, dy: 0, s: 1 }, o = lay.ORG[id];
      el.style.left = mir ? el._def.right : el._def.left; el.style.right = mir ? el._def.left : el._def.right;
      el.style.transformOrigin = (mir ? (o[0] === "0" ? "100%" : "0") : o[0]) + " " + o[1];
      el.style.transform = "translate(" + (mir ? -it.dx : it.dx) + "px," + it.dy + "px) scale(" + base * clamp(it.s || 1, 0.5, 2) + ")";
      el.style.opacity = clamp(L.opacity, 0.2, 1);
      el.style.outline = editing && lay.sel === id ? "3px solid #ffe14a" : editing ? "1px dashed rgba(255,255,255,0.5)" : "none";
    }
    lay.zL.style.left = mir ? "50%" : "0"; lay.zR.style.left = mir ? "0" : "44%"; lay.zL.style.width = mir ? "50%" : "44%"; lay.zR.style.width = mir ? "50%" : "56%";
    // the buttons keep away from a notch or a camera hole (the layer they are in ends there), but the places for the thumbs still reach the edge of the glass
    const a = mir ? lay.zR : lay.zL, b = mir ? lay.zL : lay.zR, SL = "env(safe-area-inset-left, 0px)", SR = "env(safe-area-inset-right, 0px)"; a.style.marginLeft = "calc(-1 * " + SL + ")"; a.style.paddingLeft = SL; a.style.paddingRight = "0px"; b.style.marginLeft = b.style.paddingLeft = "0px"; b.style.paddingRight = SR;
  }
  function layoutSelect(id) { if (lay) { lay.sel = id; layoutApply(); } if (typeof CTL !== "undefined" && CTL.onSelect) CTL.onSelect(id); }
  function layoutEdit(on) {
    editing = !!on; ST.S.editing = editing; build(); if (!ui) return;
    if (on) { ui.style.display = "block"; ui.style.background = "rgba(0,0,0,0.45)"; ui.style.zIndex = 1200; }
    else { ui.style.background = "none"; ui.style.zIndex = 999; show(ST.S.on && ST.S.touch); lay.sel = null; }
    refresh(true); layoutApply();
  }
  function layoutSet(id, patch) { const L = layoutState(), it = L.items[id] || (L.items[id] = { dx: 0, dy: 0, s: 1 }); Object.assign(it, patch); layoutApply(); try { saveSettings(); } catch (e) {} }
  function layoutReset() { const L = layoutState(); L.items = {}; L.mirror = false; L.opacity = 1; layoutApply(); try { saveSettings(); } catch (e) {} }
  function show(on) { if (ui) { ui.style.display = on ? "block" : "none"; if (!on) releaseAll(); } }

  // ── Buttons ────────────────────────────────────────────────
  const sector = (dx, dy) => (((Math.round((Math.atan2(dy, dx) + Math.PI / 3) / (Math.PI / 3)) % 6) + 6) % 6);       // the same six directions as the weapon wheel
  // the slice you are on keeps you a little: a shaky thumb does not flicker between two guns
  const slice = (dx, dy, was) => { if (was >= 0) { const a = Math.atan2(dy, dx) - (was * Math.PI / 3 - Math.PI / 3), o = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (o < T.stick) return was; } return sector(dx, dy); };
  const held = { fire: null, alt: null, stick: null, aim: null, power: null, dash: null };
  function wheelShow(st, sel, cast, dx, dy) { const W = GN.wheel; if (!W.live) W.at = performance.now(); W.kx = (dx || 0) / (T.slide * scale()); W.ky = (dy || 0) / (T.slide * scale()); W.open = true; W.live = true; W.cast = !!cast; W.ax = st.x * kx(); W.ay = st.y * ky(); W.sel = sel; W.t = Math.max(W.t || 0, 5); }
  function wheelHide() { const W = GN.wheel; if (W.live) { W.open = false; W.live = false; W.cast = false; W.sel = -1; W.t = 0; } }
  function releaseAll() {
    for (const k in held) held[k] = null; clearTimeout(tm.alt); clearTimeout(tm.pow); clearTimeout(tm.dash); wheelHide();
    try { for (const a of ["fire", "alt", "mend"]) Input.setVirtual(a, false); mobileJoy.active = false; mobileJoy.dx = mobileJoy.dy = 0; } catch (e) {}
    if (lay) homeStick();
  }
  const tm = { alt: 0, pow: 0, dash: 0 };
  function homeStick() { const s = lay.els.stStick, k = lay.knob; s.style.marginLeft = s.style.marginRight = s.style.marginBottom = "0px"; k.style.left = k.style.top = "50%"; lay.base = null; s.style.filter = "none"; }

  function build() {
    if (ui) return;
    ui = document.createElement("div"); ui.id = "storyUI";
    ui.style.cssText = "position:fixed;top:0;bottom:0;left:env(safe-area-inset-left, 0px);right:env(safe-area-inset-right, 0px);pointer-events:none;z-index:999;touch-action:none;display:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none";
    const zone = (id) => { const d = document.createElement("div"); d.id = id; d.style.cssText = "position:absolute;top:0;bottom:0;pointer-events:auto;touch-action:none;box-sizing:content-box"; ui.appendChild(d); return d; };
    const zL = zone("stZone"), zR = zone("stPad");
    const mk = (id, css, sz, html) => {
      const d = document.createElement("div"); d.id = id; d.setAttribute("data-ctl", "1");
      d.style.cssText = "position:absolute;pointer-events:auto;touch-action:none;box-sizing:border-box;font:bold 12px monospace;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.25;border-radius:50%;width:" + sz + "px;height:" + sz + "px;" + css;
      d.innerHTML = html || ""; ui.appendChild(d); return d;
    };
    const glass = (rgb, a) => "background:radial-gradient(circle at 50% 38%, rgba(" + rgb + "," + (a + 0.1) + "), rgba(8,14,24,0.38) 72%);border:2px solid rgba(" + rgb + ",0.85);color:rgb(" + rgb + ");text-shadow:0 1px 3px #000;";
    const stick = mk("stStick", "left:34px;bottom:26px;pointer-events:none;background:radial-gradient(circle, rgba(255,255,255,0.03) 40%, rgba(160,210,255,0.10));border:2px solid rgba(190,220,255,0.35);", 140);
    const knob = document.createElement("div"); knob.style.cssText = "position:absolute;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;background:radial-gradient(circle at 50% 35%, rgba(220,240,255,0.55), rgba(120,170,220,0.25));border:2px solid rgba(220,240,255,0.75);left:50%;top:50%;pointer-events:none"; stick.appendChild(knob);
    const fire = mk("stFire", "right:18px;top:52px;font-size:15px;" + glass("255,110,110", 0.16) + "border-width:4px;", 106);
    const alt = mk("stAlt", "right:134px;top:44px;" + glass("255,184,74", 0.14) + "border-width:3px;", 80);
    const parry = mk("stParry", "right:14px;bottom:114px;" + glass("159,232,255", 0.14), 80, "PARRY");
    const dash = mk("stDash", "right:14px;bottom:16px;" + glass("170,220,255", 0.14), 90, "DASH<span style='font-size:9px;opacity:.7'>HOLD BOOST</span>");
    const pow = mk("stPower", "left:14px;top:116px;" + glass("125,255,138", 0.12), 68, "SURGE<span style='font-size:9px;opacity:.75'>HOLD MEND</span>");
    const duo = mk("stDuo", "left:92px;top:104px;" + glass("127,208,255", 0.12) + "border-width:0;", 62, "<canvas width=124 height=124 style='width:100%;height:100%;pointer-events:none'></canvas>");
    const lampB = mk("stLamp", "left:154px;top:88px;" + glass("255,225,150", 0.10) + "border-width:0;", 60, "<canvas width=120 height=120 style='width:100%;height:100%;pointer-events:none'></canvas>");
    const spawn = document.createElement("div"); spawn.id = "stSpawn"; spawn.style.cssText = "position:absolute;pointer-events:auto;touch-action:none;left:50%;margin-left:-36px;top:84px;width:72px;height:26px;border-radius:8px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.3);color:#bcd;font:bold 10px monospace;display:flex;align-items:center;justify-content:center"; spawn.textContent = "+ENEMY"; ui.appendChild(spawn);
    const on = (el, ev, f) => el.addEventListener(ev, f), cap = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch (er) {} };
    const lit = (el, v) => { el.style.boxShadow = v ? "0 0 22px 4px " + getComputedStyle(el).borderTopColor : "none"; };

    // left half: the stick comes to the thumb
    let lastUp = -1e9, downAt = 0, downX = 0, downY = 0;
    const joy = (e) => {
      const st = held.stick, R = T.stickR * scale(); let dx = e.clientX - st.x, dy = e.clientY - st.y; const d = Math.hypot(dx, dy);
      if (d > R * 1.35) { st.x += dx * (1 - R * 1.35 / d); st.y += dy * (1 - R * 1.35 / d); dx = e.clientX - st.x; dy = e.clientY - st.y; placeStick(st); }    // the base follows a thumb that wanders off
      const m = Math.hypot(dx, dy) || 1, k = Math.min(1, m / R), dz = k < 0.12 ? 0 : (k - 0.12) / 0.88;
      mobileJoy.dx = dx / m * dz; mobileJoy.dy = dy / m * dz; knob.style.left = 50 + dx / m * k * 40 + "%"; knob.style.top = 50 + dy / m * k * 40 + "%";
    };
    const placeStick = (st) => { const r = lay.home || (lay.home = stick.getBoundingClientRect()); const L = layoutState(), m = L.mirror ? -1 : 1, dx = st.x - (r.left + r.width / 2), dy = st.y - (r.top + r.height / 2); stick.style.marginLeft = L.mirror ? "0px" : dx + "px"; stick.style.marginRight = L.mirror ? -dx + "px" : "0px"; stick.style.marginBottom = -dy + "px"; };
    on(zL, "pointerdown", e => {
      if (editing || held.stick) return; e.preventDefault(); cap(zL, e); initAudio(); lastTouchTime = Date.now();
      if (!lay.home) { homeStick(); lay.home = stick.getBoundingClientRect(); }
      held.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; downAt = Date.now(); downX = e.clientX; downY = e.clientY; mobileJoy.active = true; placeStick(held.stick); joy(e);
      if (downAt - lastUp < T.dblMs) { Input.tap("dash"); S.dashes++; lastUp = -1e9; }
    });
    on(zL, "pointermove", e => { if (held.stick && e.pointerId === held.stick.id) joy(e); });
    const joyEnd = e => { if (!held.stick || e.pointerId !== held.stick.id) return; held.stick = null; mobileJoy.active = false; mobileJoy.dx = mobileJoy.dy = 0; stick.style.marginLeft = stick.style.marginRight = stick.style.marginBottom = "0px"; knob.style.left = knob.style.top = "50%"; if (Date.now() - downAt < T.tapMs && Math.hypot(e.clientX - downX, e.clientY - downY) < 22) lastUp = Date.now(); };
    on(zL, "pointerup", joyEnd); on(zL, "pointercancel", joyEnd); on(zL, "lostpointercapture", joyEnd);      // whatever takes the finger away, the stick lets go

    // right half: drag to aim, tap a ship to jump to it
    on(zR, "pointerdown", e => { if (editing || held.aim) return; e.preventDefault(); cap(zR, e); initAudio(); held.aim = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: Date.now(), far: 0 }; });
    on(zR, "pointermove", e => {
      const h = held.aim; if (!h || e.pointerId !== h.id) return; const dx = e.clientX - h.x, dy = e.clientY - h.y; h.x = e.clientX; h.y = e.clientY; h.far = Math.max(h.far, Math.hypot(e.clientX - h.x0, e.clientY - h.y0));
      const v = Math.hypot(dx, dy), k = T.sens * sens() * (0.75 + T.accel * Math.min(1, v / 22)), q = AIM.drag(dx * k * kx(), dy * k * ky());       // slow moves are finer than fast ones
      aimCursor.sx = clamp((aimCursor.sx === undefined ? GAME_W * 0.7 : aimCursor.sx) + q[0], 16, GAME_W - 16); aimCursor.sy = clamp((aimCursor.sy === undefined ? GAME_H * 0.5 : aimCursor.sy) + q[1], 16, GAME_H - 16);
    });
    const aimEnd = e => { const h = held.aim; if (!h || e.pointerId !== h.id) return; held.aim = null; if (e.type === "pointerup" && Date.now() - h.t < T.tapMs && h.far < T.tapPx && AIM.tapLock(e.clientX * kx(), e.clientY * ky())) S.locks++; };
    on(zR, "pointerup", aimEnd); on(zR, "pointercancel", aimEnd); on(zR, "lostpointercapture", aimEnd);

    // FIRE: hold to shoot, slide to change gun
    on(fire, "pointerdown", e => { if (editing) return; e.preventDefault(); cap(fire, e); initAudio(); held.fire = { id: e.pointerId, x: e.clientX, y: e.clientY, sel: -1, at: 0 }; Input.setVirtual("fire", true); lit(fire, true); });
    on(fire, "pointermove", e => {
      const h = held.fire; if (!h || e.pointerId !== h.id) return; const dx = e.clientX - h.x, dy = e.clientY - h.y, d = Math.hypot(dx, dy);
      if (d < T.show) { if (h.sel < 0) wheelHide(); return; }
      if (d < T.slide * scale()) { if (h.sel < 0) wheelShow(h, -1, false, dx, dy); return; }
      const i = slice(dx, dy, h.sel); if (i >= GN.lim()) return; if (i !== h.sel) { h.sel = i; h.at = performance.now(); if (i !== GN.S.mode) { GN.pick(i); S.swaps++; } buzz(10); }
      if (performance.now() - h.at < T.wheelMs) wheelShow(h, i, false, dx, dy);
    });
    const fireEnd = e => { const h = held.fire; if (h && e.pointerId !== h.id) return; held.fire = null; Input.setVirtual("fire", false); lit(fire, false); wheelHide(); };
    on(fire, "pointerup", fireEnd); on(fire, "pointercancel", fireEnd); on(fire, "lostpointercapture", fireEnd);

    // ALT: tap or hold = this gun's alt, slide = any gun's alt without swapping
    const altDown = () => { const h = held.alt; if (h && !h.down && h.sel < 0) { h.down = true; Input.setVirtual("alt", true); } };
    on(alt, "pointerdown", e => { if (editing) return; e.preventDefault(); cap(alt, e); initAudio(); held.alt = { id: e.pointerId, x: e.clientX, y: e.clientY, sel: -1, down: false, at: 0 }; lit(alt, true); clearTimeout(tm.alt); tm.alt = setTimeout(altDown, T.altHold); });
    on(alt, "pointermove", e => {
      const h = held.alt; if (!h || e.pointerId !== h.id || h.down) return; const dx = e.clientX - h.x, dy = e.clientY - h.y, d = Math.hypot(dx, dy);
      if (d < T.show) return; clearTimeout(tm.alt);
      if (d < T.slide * scale()) { wheelShow(h, h.sel, true, dx, dy); return; }
      const i = slice(dx, dy, h.sel); if (i >= GN.lim()) return; if (i !== h.sel) { h.sel = i; h.at = performance.now(); GN.quick(GID[GN.MODES[i].id]); S.casts++; buzz(14); }
      if (performance.now() - h.at < T.wheelMs) wheelShow(h, i, true, dx, dy); else wheelHide();
    });
    const altEnd = e => { const h = held.alt; if (h && e.pointerId !== h.id) return; clearTimeout(tm.alt); if (h && !h.down && h.sel < 0 && e.type === "pointerup") Input.tapAlt(); held.alt = null; Input.setVirtual("alt", false); lit(alt, false); wheelHide(); };
    on(alt, "pointerup", altEnd); on(alt, "pointercancel", altEnd); on(alt, "lostpointercapture", altEnd);

    on(parry, "pointerdown", e => { if (editing) return; e.preventDefault(); Input.tap("parry"); initAudio(); lit(parry, true); });
    for (const k of ["pointerup", "pointercancel"]) on(parry, k, () => lit(parry, false));
    on(dash, "pointerdown", e => { if (editing) return; e.preventDefault(); Input.tap("dash"); initAudio(); lit(dash, true); clearTimeout(tm.dash); tm.dash = setTimeout(() => { tm.dash = 0; Input.tap("boostToggle"); buzz(15); }, T.dashHold); });
    for (const k of ["pointerup", "pointercancel"]) on(dash, k, () => { clearTimeout(tm.dash); tm.dash = 0; lit(dash, false); });
    on(pow, "pointerdown", e => { if (editing) return; e.preventDefault(); initAudio(); lit(pow, true); held.power = { mend: false }; clearTimeout(tm.pow); tm.pow = setTimeout(() => { if (held.power) { held.power.mend = true; Input.setVirtual("mend", true); buzz(10); } }, T.powHold); });
    const powEnd = e => { clearTimeout(tm.pow); if (held.power && !held.power.mend && e.type === "pointerup") Input.tap("surge"); held.power = null; Input.setVirtual("mend", false); lit(pow, false); };
    on(pow, "pointerup", powEnd); on(pow, "pointercancel", powEnd);
    on(duo, "pointerdown", e => { if (editing) return; e.preventDefault(); initAudio(); Input.tap("duo"); });
    on(lampB, "pointerdown", e => { if (editing) return; e.preventDefault(); initAudio(); SNF.toggle(); });
    on(spawn, "pointerdown", e => { e.preventDefault(); ST.spawnNext(); });
    document.body.appendChild(ui);

    const els = { stStick: stick, stFire: fire, stAlt: alt, stParry: parry, stDash: dash, stPower: pow, stDuo: duo, stLamp: lampB };
    const ORG = { stStick: ["0", "100%"], stPower: ["0", "0"], stDuo: ["0", "0"], stLamp: ["0", "0"], stFire: ["100%", "0"], stAlt: ["100%", "0"], stParry: ["100%", "100%"], stDash: ["100%", "100%"] };
    for (const id of LAY_IDS) els[id]._def = { left: els[id].style.left, right: els[id].style.right };
    lay = { els, ORG, sel: null, knob, zL, zR, home: null };
    ui.addEventListener("pointerdown", e => {                                    // edit mode: buttons are dragged, not pressed
      if (!editing) return; e.stopPropagation(); e.preventDefault();
      let el = e.target.closest ? e.target.closest("[data-ctl]") : null;
      if (!el) { const r = stick.getBoundingClientRect(); if (Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < r.width / 2) el = stick; }
      const id = el && LAY_IDS.find(k => els[k] === el); layoutSelect(id || null); if (!id) return;
      const L = layoutState(), it = L.items[id] || (L.items[id] = { dx: 0, dy: 0, s: 1 }), sx = e.clientX, sy = e.clientY, dx0 = it.dx, dy0 = it.dy, sg = L.mirror ? -1 : 1;
      const mv = ev => { it.dx = dx0 + (ev.clientX - sx) * sg; it.dy = dy0 + (ev.clientY - sy); layoutApply(); const r = els[id].getBoundingClientRect();
        it.dx += (Math.max(0, -r.left) - Math.max(0, r.right - window.innerWidth)) * sg; it.dy += Math.max(0, -r.top) - Math.max(0, r.bottom - window.innerHeight); layoutApply(); };
      const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); lay.home = null; try { saveSettings(); } catch (er) {} };
      window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    }, true);
    layoutApply(); refresh(true); window.addEventListener("resize", () => { lay.home = null; layoutApply(); });
  }

  // ── Per step: labels, the ammo ring round FIRE, auto fire ──
  let _key = "";
  let _dk = "";
  let _lk = "";
  function lampBtn(force) { const v = NOX.S.want > 0 && !LAB.on(), k = v + "" + NOX.S.head + (SNF.S.off > 0) + NOX.S.dark + editing; if (!force && k === _lk) return; _lk = k; const el = lay.els.stLamp; el.style.display = v || editing ? "flex" : "none"; const c = el.firstChild.getContext("2d"); c.clearRect(0, 0, 120, 120); SNF.icon(c, 60, 60, 50, NOX.S.head, SNF.S.off > 0); }      // the headlight, only where it is dark
  function duoBtn(force) {                                       // the ring fills as you fight together. Grey when he is not there to answer
    const D = DUO.S, st = DUO.state(), on = st === "on", rdy = on && D.m >= DUO.T.half, full = on && D.m >= DUO.T.max, k = st + (D.m | 0) + (rdy ? frameCount >> 3 & 1 : 0) + editing; if (!force && k === _dk) return; _dk = k; const el = lay.els.stDuo; el.style.display = st || editing ? "flex" : "none"; const c = el.firstChild.getContext("2d"), B = full ? "#ffe14a" : rdy ? "#7fd0ff" : "#5a86b0"; c.clearRect(0, 0, 124, 124); c.lineCap = "butt"; c.lineWidth = 10; c.strokeStyle = "rgba(255,255,255,0.16)"; c.beginPath(); c.arc(62, 62, 55, 0, 6.2832); c.stroke();
    if (on && D.m > 0) { c.strokeStyle = B; c.beginPath(); c.arc(62, 62, 55, -1.5708, -1.5708 + 6.2832 * D.m / DUO.T.max); c.stroke(); } c.strokeStyle = "#0a1220"; c.lineWidth = 4; c.beginPath(); c.moveTo(62, 110); c.lineTo(62, 124); c.stroke(); c.globalAlpha = on ? (rdy ? 1 : 0.55) : 0.25; DUO.icon(c, 62, 60, 30, "#7fd0ff", on ? "#ffffff" : "#4a5566"); c.globalAlpha = 1; el.style.boxShadow = rdy ? "0 0 " + (frameCount >> 3 & 1 ? 20 : 12) + "px 3px " + B : "none";
  }
  function refresh(force) {
    if (!lay) return; duoBtn(force); lampBtn(force); const m = GN.S.mode, M = GN.MODES[m], f = GN.fracOf ? GN.fracOf(m) : 1, warn = GN.S.lock && M.res === "heat", rdy = ST.S.mom >= GN.T.surge.cost, key = m + "|" + Math.round(f * 24) + "|" + warn + "|" + rdy + "|" + ST.S.charges + "|" + ST.S.boostOn + "|" + (A3.helm() ? 1 + SUN.S.ph : ""), helm = A3.helm(), mash = helm && SUN.S.ph === "hold";
    if (!force && key === _key) return; _key = key;
    const F = lay.els.stFire, A = lay.els.stAlt, c = warn ? "#ff5a3a" : M.color;
    F.innerHTML = '<span style="font-size:' + (helm ? 13 : 17) + 'px">' + (mash ? "MASH" : helm ? ["LANCE", "SIDES", "NUKE", "HAIL", "BEACON", "BLADES"][m] : M.short) + '</span><span style="font-size:9px;opacity:.8">' + (mash ? "" : warn ? "HOT" : m === 0 ? "HOLD = CHARGE" : "SLIDE = SWAP") + '</span>'; F.style.color = c; F.style.borderColor = "transparent";
    F.style.background = "radial-gradient(circle, rgba(12,18,30,0.94) 0 62%, transparent 63%), conic-gradient(" + c + " " + Math.round(f * 360) + "deg, rgba(255,255,255,0.14) 0)"; F.style.backgroundOrigin = "border-box";
    A.innerHTML = '<span style="font-size:13px">' + (helm ? "CHAIN" : ALT[M.id]) + '</span><span style="font-size:8px;opacity:.75">' + (helm ? "PARTS, ROCKS" : "SLIDE = ANY") + '</span>'; A.style.color = A.style.borderColor = M.color;
    lay.els.stPower.style.opacity = clamp(layoutState().opacity * (rdy ? 1 : 0.55), 0.2, 1);
    lay.els.stDash.style.borderColor = ST.S.boostOn ? "#ffd24a" : ST.S.charges > 0 ? "rgba(170,220,255,0.9)" : "rgba(120,140,160,0.45)";
  }
  function tick() {
    if (!ST.S.touch || editing) return;
    const h = held.fire; if (h && h.sel >= 0 && performance.now() - h.at > T.wheelMs && GN.wheel.live && !GN.wheel.cast) wheelHide();
    const auto = !!(typeof gameSettings !== "undefined" && gameSettings.autoFire), t = AIM.S.tgt;
    if (auto && !h) { const go = !!(t && !t.dead && Math.hypot(t.x - player.x, t.y - player.y) < 900 && GN.MODES[GN.S.mode].id !== "missile"); if (go !== S.autoFire) { S.autoFire = go; Input.setVirtual("fire", go); } }
    else if (S.autoFire && !h) { S.autoFire = false; Input.setVirtual("fire", false); }
    if (frameCount % 5 === 0) refresh();
  }
  return { T, S, LAY_IDS, LAY_NAME, build, show, tick, refresh, layoutState, layoutApply, layoutEdit, layoutSelect, layoutSet, layoutReset, layoutSel: () => (lay ? lay.sel : null), releaseAll, sector, held, editing: () => editing };
})();
