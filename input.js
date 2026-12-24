// input.js - one action map for keyboard, touch and gamepad (Step 3).
//
// Loaded BEFORE game.js. Nothing here touches game.js globals while loading;
// they are only used at call time (keys, mouse, state, player, gameSettings...).
// Actions and default bindings are data in data.js (INPUT_ACTIONS, DEFAULT_BINDINGS).
//
// Flow per frame:
//   gameLoop -> Input.poll(now)   every rAF: read the pad, walk menus, handle pause
//   updatePlayer -> Input.step()  once per 60Hz logic step: run queued presses, buffering
//   updatePlayer reads Input.move(), Input.held("fire"), Input.boostWanted()
const Input = (function () {
  let eff = null;                       // effective bindings: defaults + the player's changes
  const virt = {};                      // actions held by touch buttons
  const queue = [];                     // press edges waiting for the next logic step
  const until = {};                     // action -> last frame a buffered press still counts
  let aimDevice = "mouse";              // who aims: "mouse" or "pad"
  const pad = { on: false, id: "", mapping: "", b: [], pb: [], sup: [], menu: false, pressed: false, mx: 0, my: 0, ax: 0, ay: 0, angle: 0, lx: 0, ly: 0, lastUse: -1e9 };
  const nav = { dir: null, next: 0, el: null, layer: null };
  const mv = { x: 0, y: 0 };

  const gs = () => (typeof gameSettings !== "undefined" && gameSettings) || {};
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const tun = k => INPUT_TUNING[k];

  // ── Bindings ───────────────────────────────────────────────
  function rebuild() {
    eff = JSON.parse(JSON.stringify(DEFAULT_BINDINGS));
    const ov = gs().bindings;
    if (ov && typeof ov === "object") {
      for (const dev of Object.keys(eff)) {
        const src = ov[dev];
        if (!src || typeof src !== "object") continue;
        for (const a of Object.keys(src)) {
          if (!INPUT_ACTIONS[a] || !Array.isArray(src[a])) continue;
          const list = src[a].filter(c => typeof c === "string" && _validCode(dev, c)).slice(0, 4);
          if (list.length) eff[dev][a] = list;
        }
      }
    }
  }
  function _validCode(dev, c) {
    if (dev === "gamepad") return GAMEPAD_BUTTONS.includes(c);
    return !RESERVED_KEYS.includes(c);
  }
  function getBinding(dev, action) { return ((eff && eff[dev] && eff[dev][action]) || []).slice(); }
  // Actions on this device that already use the code (for the rebinding screen to warn about). Old Arena actions do nothing in Story Mode, so they do not count.
  function conflicts(dev, code, exceptAction) {
    const out = [];
    for (const a of Object.keys(INPUT_ACTIONS)) if (a !== exceptAction && !STORY_OFF[a] && a !== "boost" && a !== "missile" && ((eff[dev] || {})[a] || []).includes(code)) out.push(a);
    return out;
  }
  // Replace an action's codes. Returns false if the change is not allowed.
  function setBinding(dev, action, codes) {
    if (!INPUT_ACTIONS[action] || !eff[dev] || !Array.isArray(codes) || !codes.length) return false;
    if (!codes.every(c => typeof c === "string" && _validCode(dev, c))) return false;
    const g = gs(); if (!g.bindings || typeof g.bindings !== "object") g.bindings = {};
    if (!g.bindings[dev]) g.bindings[dev] = {};
    g.bindings[dev][action] = codes.slice(0, 4);
    rebuild(); _save(); return true;
  }
  function resetBindings(dev) {
    const g = gs();
    if (!g.bindings) g.bindings = {};
    if (dev) delete g.bindings[dev]; else g.bindings = {};
    rebuild(); _save();
  }
  function _save() { try { if (typeof saveSettings === "function") saveSettings(); } catch (e) {} }
  // "Space / Mouse" style text for UI, from the effective bindings.
  function label(dev, action) {
    const nice = c => dev === "gamepad" ? c : c.replace(/^Key/, "").replace(/^Arrow/, "").replace(/^(Shift|Control|Alt)(Left|Right)$/, "$1");
    return Array.from(new Set(getBinding(dev, action).map(nice))).join(" / ");
  }
  function _actionsFor(dev, code) {
    const out = [];
    for (const a of Object.keys(INPUT_ACTIONS)) if (((eff[dev] || {})[a] || []).includes(code)) out.push(a);
    return out;
  }

  // ── Reading actions ────────────────────────────────────────
  function _kbdHeld(a) {
    const l = eff.keyboard[a]; if (!l) return false;
    for (let i = 0; i < l.length; i++) if (keys[l[i]]) return true;
    return false;
  }
  function _padHeld(a) {
    if (!pad.on || pad.menu) return false;
    const l = eff.gamepad[a]; if (!l) return false;
    for (let i = 0; i < l.length; i++) { const idx = GAMEPAD_BUTTONS.indexOf(l[i]); if (idx >= 0 && pad.b[idx] && !pad.sup[idx]) return true; }
    return false;
  }
  function held(a) { return _kbdHeld(a) || _padHeld(a) || !!virt[a]; }
  const _mob = () => typeof IS_MOBILE !== "undefined" && IS_MOBILE && !window.__realMouse;
  function fire() {
    // Phones fire while the aim stick or field is touched, desktops with the key or any mouse button.
    const base = _mob() ? mobileAim.shooting : (_kbdHeld("fire") || mouse.down);
    return !!(base || _padHeld("fire") || virt.fire);
  }
  // Movement in -1..1 on both axes. Keys and d-pad are digital, the phone stick and the pad stick are analog.
  function move() {
    const st = window.gameMode === "story", hm = st ? (a) => _kbdHeld(a) || !!virt[a] : held;      // in Story Mode the pad's d-pad casts, the left stick moves
    let x = (hm("moveRight") ? 1 : 0) - (hm("moveLeft") ? 1 : 0);
    let y = (hm("moveDown") ? 1 : 0) - (hm("moveUp") ? 1 : 0);
    if ((_mob() || window.gameMode === "story") && mobileJoy.active) { x += mobileJoy.dx; y += mobileJoy.dy; }
    if (!pad.menu) { x += pad.mx; y += pad.my; }
    mv.x = clamp(x, -1, 1); mv.y = clamp(y, -1, 1);
    return mv;
  }
  function altHeld() { return held("alt") || !!mouse.altDown || altTap === 1; }      // Story Mode alt fire: right mouse button, key, pad trigger or touch button
  let altTap = 0;
  function tapAlt() { altTap = 2; }                                     // a quick touch on ALT: one step down, one step up
  function setVirtual(a, on) { if (on) virt[a] = true; else delete virt[a]; }
  // The mouse wins until the aim stick actually moves away from where it rested when the mouse last moved,
  // so a joystick, HOTAS or virtual pad whose stick rests off-centre cannot lock the mouse out.
  let rawAx = 0, rawAy = 0, baseAx = 0, baseAy = 0;
  function noteMouse() { aimDevice = "mouse"; baseAx = rawAx; baseAy = rawAy; }
  function releaseAll() {                // pause, resume, leaving a run
    for (const k in virt) delete virt[k];
    queue.length = 0; altTap = 0; for (const k in until) delete until[k];
  }

  // ── Presses, buffering ─────────────────────────────────────
  // A press is queued and runs at the start of the next logic step, so presses
  // follow game time (frozen while paused) and are never lost between steps.
  function press(a) {
    const def = INPUT_ACTIONS[a]; if (!def) return;
    if (a === "pause") { _pause(); return; }
    if (queue.length < 16) queue.push(a);
  }
  function tap(a) { press(a); }          // touch buttons
  // Keyboard events come from game.js. Hold actions only need an edge when they buffer.
  function onKeyDown(e) {
    if (e.repeat || !eff) return;
    const acts = _actionsFor("keyboard", e.code);
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i], def = INPUT_ACTIONS[a];
      if (a === "pause") { if (typeof _pauseKey === "function") _pauseKey(e); }
      else if (def.kind === "press" || def.buffer) press(a);
    }
  }
  function _gameplay() { return typeof state !== "undefined" && state === "playing" && !gamePaused && window.gameMode !== "universe"; }
  const HANDLERS = {
    reload()       { if (player.reloadTimer > 0) tapReload(player); else if (usesReload(player) && player.mag < player.magMax) startReload(player); },
    special()      { activateSpecial(); },
    ping()         { activatePing(); },
    formation()    { cycleFormation(); },
    cycleMissile() { cycleMissileKind(); },
    deploy()       { if (isDeployed) recallToCapital(); else if (isCurrentShipCapital() && deployedShipAvail) deployFromCapital(); },
    dash()         { if (window.gameMode === "story") ST.dash(); },
    boostToggle()  { if (window.gameMode === "story") ST.boostToggle(); },
    parry()        { if (window.gameMode === "story") GN.parry(); },
    swapMode()     { if (window.gameMode === "story") GN.swap(1); },
    ball()         { if (window.gameMode === "story") GN.quick("ball"); },
    hook()         { if (window.gameMode === "story") GN.quick("hook"); },
    device()       { if (window.gameMode === "story") GN.quick("device"); },
    mark()         { if (window.gameMode === "story") GN.quick("mark"); },
    recall()       { if (window.gameMode === "story") GN.quick("recall"); },
    snap()         { if (window.gameMode === "story") GN.quick("snap"); },
    lastGun()      { if (window.gameMode === "story") GN.swapLast(); },
    surge()        { if (window.gameMode === "story") GN.surge(); },
    duo()          { if (window.gameMode === "story") { if (NOX.S.want > 0 && LV.on() && Input.info().aim === "pad") return; DUO.press(); } },
    lamp()         { if (window.gameMode === "story") SNF.toggle(); },
    mode1()        { if (window.gameMode === "story") GN.pick(0); },
    mode2()        { if (window.gameMode === "story") GN.pick(1); },
    mode3()        { if (window.gameMode === "story") GN.pick(2); },
    mode4()        { if (window.gameMode === "story") GN.pick(3); },
    mode5()        { if (window.gameMode === "story") GN.pick(4); },
    mode6()        { if (window.gameMode === "story") GN.pick(5); },
  };
  // Is the action able to fire right now? Only needed for buffered ones.
  const READY = {
    special: () => specialReady(),
    dash: () => window.gameMode !== "story" || ST.dashReady(),
    parry: () => window.gameMode !== "story" || GN.parryReady(),
  };
  // Story Mode drops these (ping, missile button, ship special, formation, deploy, reload): they come back as gun modes and the like in later steps.
  const STORY_OFF = { reload: 1, special: 1, ping: 1, formation: 1, cycleMissile: 1, deploy: 1 };
  function _run(a) { if (window.gameMode === "story" && STORY_OFF[a]) return; if (_gameplay() && HANDLERS[a]) HANDLERS[a](); }
  // Called once per logic step at the start of updatePlayer.
  function step() {
    const f = frameCount; if (altTap > 0) altTap--;
    while (queue.length) {
      const a = queue.shift(), def = INPUT_ACTIONS[a];
      if (def.buffer) until[a] = f + def.buffer;        // remember it; fires when ready
      else _run(a);
    }
    for (const a in until) {
      if (f > until[a]) { delete until[a]; continue; }
      if (a === "boost") continue;                      // updatePlayer consumes boost itself
      if (!READY[a] || READY[a]()) { delete until[a]; _run(a); }
    }
    applyAim();
  }
  function boostWanted() { return held("boost") || (until.boost !== undefined && frameCount <= until.boost); }
  function boostConsumed() { delete until.boost; }
  function buffered(a) { return until[a] !== undefined && frameCount <= until[a]; }

  // ── Pad aim ────────────────────────────────────────────────
  // Same trick as the phone aim stick: point the mouse at a spot far along the stick direction.
  function applyAim() {
    if (aimDevice !== "pad" || !pad.on || typeof player === "undefined" || !player) return;
    const open = typeof usesOpenMap === "function" && usesOpenMap();
    const ox = open ? (window.camX || 0) : 0, oy = open ? (window.camY || 0) : 0;
    const d = tun("padAimDistance");
    mouse.x = (player.x + player.w / 2) - ox + Math.cos(pad.angle) * d;
    mouse.y = (player.y + player.h / 2) - oy + Math.sin(pad.angle) * d;
  }

  // ── Gamepad ────────────────────────────────────────────────
  function _dz(x, y, dz) {
    const m = Math.hypot(x, y);
    if (m <= dz) return [0, 0];
    const s = Math.min(1, (m - dz) / (1 - dz)) / m;
    return [x * s, y * s];
  }
  function _pick() {
    const list = (typeof navigator !== "undefined" && navigator.getGamepads) ? navigator.getGamepads() : null;
    if (!list || /[?&]nopad=1/.test(location.search)) return null;
    for (let i = 0; i < list.length; i++) { const g = list[i]; if (g && g.connected && g.buttons && g.buttons.length >= 10 && g.axes && g.axes.length >= 4) return g; }
    return null;
  }
  function _readPad(t) {
    const g = _pick();
    if (!g) {
      if (pad.on) { pad.on = false; pad.mx = pad.my = pad.ax = pad.ay = 0; pad.b.length = 0; pad.sup.length = 0; if (aimDevice === "pad") aimDevice = "mouse"; if (typeof canPause === "function" && canPause()) pauseGame(); }
      return;
    }
    if (!pad.on) { pad.on = true; if (typeof showSpecialToast === "function") showSpecialToast("Controller connected"); }
    pad.id = g.id; pad.mapping = g.mapping;
    const dz = clamp(typeof gs().padDeadzone === "number" ? gs().padDeadzone : tun("padDeadzone"), 0.05, 0.5);
    pad.lx = g.axes[0] || 0; pad.ly = g.axes[1] || 0;
    [pad.mx, pad.my] = _dz(pad.lx, pad.ly, dz);
    const [ax, ay] = _dz(g.axes[2] || 0, g.axes[3] || 0, dz);
    pad.ax = ax; pad.ay = ay;
    rawAx = g.axes[2] || 0; rawAy = g.axes[3] || 0;
    if (Math.hypot(ax, ay) > tun("padAimThreshold") && (aimDevice === "pad" || Math.hypot(rawAx - baseAx, rawAy - baseAy) > 0.25)) { pad.angle = Math.atan2(ay, ax); aimDevice = "pad"; }
    let any = Math.hypot(pad.lx, pad.ly) > 0.5 || Math.hypot(ax, ay) > 0.5;
    for (let i = 0; i < GAMEPAD_BUTTONS.length; i++) {
      const bt = g.buttons[i], down = !!bt && (bt.pressed || bt.value > 0.5);
      pad.pb[i] = !!pad.b[i]; pad.b[i] = down;
      if (!down) pad.sup[i] = false;                    // released: counts as a game input again
      if (down && !pad.pb[i]) {
        any = true; pad.lastUse = t; pad.pressed = true;
        if (pad.menu) pad.sup[i] = true;                // pressed in a menu: not a game input until released
        _padPressed(i, t);
      }
    }
    if (any) pad.lastUse = t;
  }
  function _padPressed(idx, t) {
    if (typeof initAudio === "function") { try { initAudio(); } catch (e) {} }
    const name = GAMEPAD_BUTTONS[idx];
    if (pad.menu) return;                               // menus read the buttons themselves (see _menus)
    const acts = _actionsFor("gamepad", name);
    for (let i = 0; i < acts.length; i++) { const a = acts[i], def = INPUT_ACTIONS[a]; if (a === "pause" || def.kind === "press" || def.buffer) press(a); }
  }
  function _pause() {
    const s = document.getElementById("settingsMenu");
    if (s && s.style.display === "block") { if (typeof closeSettings === "function") closeSettings(); return; }
    if (typeof togglePause === "function") togglePause();
  }

  // ── Menu navigation with the pad ───────────────────────────
  // Works on any visible layer: the .menu panels and overlays tagged data-gp-layer.
  // D-pad or left stick moves the focus, A presses, B goes back.
  function _visible(el) {
    if (!el || !el.getClientRects || el.getClientRects().length === 0) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none";
  }
  function _layer() {
    let best = null, bz = -1e9;
    const list = document.querySelectorAll(".menu, [data-gp-layer]");
    for (let i = 0; i < list.length; i++) {
      const el = list[i]; if (!_visible(el)) continue;
      const z = parseInt(getComputedStyle(el).zIndex, 10); const zi = isNaN(z) ? 0 : z;
      if (zi >= bz) { best = el; bz = zi; }
    }
    return best;
  }
  const FOCUSABLE = "button,input,select,textarea,a[href],[onclick],[tabindex],[data-card],[data-gp]";
  function _cands(root) {
    const out = [], list = root.querySelectorAll(FOCUSABLE);
    for (let i = 0; i < list.length; i++) {
      const el = list[i];
      if (el.disabled || el.getAttribute("tabindex") === "-1" || el.type === "hidden") continue;
      if (!_visible(el)) continue;
      const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
      out.push(el);
    }
    return out;
  }
  function _center(el) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function _focus(el) {
    if (nav.el && nav.el !== el) nav.el.classList.remove("gpfocus");
    nav.el = el;
    if (!el) return;
    el.classList.add("gpfocus");
    try { el.focus({ preventScroll: true }); } catch (e) {}
    try { el.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {}
  }
  function _first(list) {
    let best = null, by = 1e9, bx = 1e9;
    for (const el of list) { const [x, y] = _center(el); if (y < by - 4 || (Math.abs(y - by) <= 4 && x < bx)) { best = el; by = y; bx = x; } }
    return best;
  }
  // Where focus starts in a menu: the element marked data-gp-default, else the top left one.
  function _start(root, list) { const def = root.querySelector("[data-gp-default]"); return def && list.includes(def) ? def : _first(list); }
  function _move(dir, root) {
    const list = _cands(root);
    if (!list.length) return;
    if (!list.includes(nav.el) && list.includes(document.activeElement)) nav.el = document.activeElement;      // the screen was redrawn under the focus
    if (!nav.el || !list.includes(nav.el)) { _focus(_start(root, list)); return; }
    // A focused slider uses left and right for its value.
    if (nav.el.type === "range" && (dir === "left" || dir === "right")) { _slide(nav.el, dir === "right" ? 1 : -1); return; }
    const [cx, cy] = _center(nav.el), R0 = nav.el.getBoundingClientRect(); let best = null, bs = 1e12;
    for (const el of list) {
      if (el === nav.el) continue;
      const [x, y] = _center(el), dx = x - cx, dy = y - cy;
      let main, cross;
      if (dir === "down") { main = dy; cross = Math.abs(dx); } else if (dir === "up") { main = -dy; cross = Math.abs(dx); }
      else if (dir === "right") { main = dx; cross = Math.abs(dy); } else { main = -dx; cross = Math.abs(dy); }
      if (main <= 2) continue;
      const R1 = el.getBoundingClientRect(), half = dir === "up" || dir === "down" ? (R0.width + R1.width) / 2 : (R0.height + R1.height) / 2, s = main + Math.max(0, cross - half) * 2.5 + cross * 0.12;   // a wide slider is right below you even if its middle is not
      if (s < bs) { bs = s; best = el; }
    }
    if (best) _focus(best);
  }
  function _slide(el, sign) {
    const step = parseFloat(el.step) || 1, lo = parseFloat(el.min) || 0, hi = el.max === "" ? 100 : parseFloat(el.max);
    const stepMul = Math.max(1, Math.round((hi - lo) / 20 / step));      // about 5% per press
    el.value = clamp((parseFloat(el.value) || 0) + sign * step * stepMul, lo, hi);
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function _back(root) {
    const s = document.getElementById("settingsMenu");
    if (s && _visible(s) && typeof closeSettings === "function") { closeSettings(); return; }
    if (root.id === "armoryMenu" || root.id === "helpMenu" || root.id === "notesMenu") { UI.close(); return; }
    if (root.id === "controlsMenu") { CTL.close(); return; }
    if (typeof gamePaused !== "undefined" && gamePaused && typeof resumeGame === "function") { resumeGame(); return; }
    const list = _cands(root);
    const re = /^\s*(←|✕|×|back\b|close\b|cancel\b|return\b|no\b)/i;
    for (const el of list) if (re.test((el.textContent || "").trim())) { el.click(); return; }
  }
  function _navDir() {
    if (pad.b[12]) return "up"; if (pad.b[13]) return "down"; if (pad.b[14]) return "left"; if (pad.b[15]) return "right";
    const x = pad.lx, y = pad.ly;
    if (Math.hypot(x, y) > tun("navStickThreshold")) return Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : (y > 0 ? "down" : "up");
    return null;
  }
  function _menus(t, root, menuAtStart) {
    pad.menu = !!root;
    if (!root) { if (nav.el) { nav.el.classList.remove("gpfocus"); nav.el = null; } nav.layer = null; nav.dir = null; return; }
    if (root !== nav.layer) {                           // a new menu opened
      nav.layer = root; nav.dir = null;
      if (nav.el) { nav.el.classList.remove("gpfocus"); nav.el = null; }
      if (t - pad.lastUse < tun("navFocusWindowMs")) _focus(_start(root, _cands(root)));
    }
    if (nav.el && !root.contains(nav.el)) { nav.el = null; if (root.contains(document.activeElement)) _focus(document.activeElement); }
    const dir = _navDir();
    if (dir) {
      if (dir !== nav.dir) { nav.dir = dir; nav.next = t + tun("navFirstRepeatMs"); _move(dir, root); }
      else if (t >= nav.next) { nav.next = t + tun("navRepeatMs"); _move(dir, root); }
    } else nav.dir = null;
    if (!menuAtStart) return;                           // a menu that opened this very frame ignores this frame's presses
    if (pad.b[0] && !pad.pb[0]) {                       // A
      if (nav.el && _visible(nav.el) && root.contains(nav.el)) { if (nav.el.type !== "range") nav.el.click(); }
      else _move("down", root);
    }
    if (pad.b[1] && !pad.pb[1]) _back(root);            // B
    if (pad.b[9] && !pad.pb[9] && typeof gamePaused !== "undefined" && gamePaused) _pause();   // Start resumes
  }

  // Arrow keys (and WASD) walk any open menu, Esc goes back. Enter and Space press the focused button by themselves.
  const MENU_DIR = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
  function menuKey(e) {
    const dir = MENU_DIR[e.code], act = e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Space"; if (!dir && !act && e.code !== "Tab" && e.code !== "Escape") return false;
    const t = e.target; if (t && (t.tagName === "INPUT" && t.type !== "range" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return false;
    if (typeof state !== "undefined" && state === "playing" && !gamePaused) return false;
    const root = _layer(); if (!root) return false;
    if (e.code === "Tab") return true;                    // the browser moves the focus itself
    if (act) {                                            // the browser presses the focused button; with nothing focused it is the main one
      const a = document.activeElement; if (a && root.contains(a) && a !== root) return true; const d = root.querySelector("[data-gp-default]"); if (d && !e.repeat) { e.preventDefault(); d.click(); return true; } return false;
    }
    if (!dir) { if (typeof gamePaused !== "undefined" && gamePaused && root.id !== "armoryMenu" && root.id !== "helpMenu" && root.id !== "notesMenu" && root.id !== "controlsMenu") return false; _back(root); e.preventDefault(); return true; }   // the pause key closes the pause menu itself
    const a = document.activeElement; if (a && root.contains(a) && a !== document.body) nav.el = a;
    nav.layer = root; _move(dir, root); e.preventDefault(); return true;
  }

  // Called every animation frame.
  function poll(t) {
    if (!eff) rebuild();
    t = typeof t === "number" ? t : now();
    pad.menu = false; pad.pressed = false;
    if (pad.on || _pick()) {
      // Is a menu open? Decided before reading buttons so a press made in a menu is not also a game action.
      const root = _layer(), menuAtStart = !!root;
      pad.menu = menuAtStart;
      _readPad(t);
      if (pad.on) _menus(t, pad.pressed ? _layer() : root, menuAtStart);   // a press may have opened or closed a menu
    }
    if (typeof state !== "undefined" && (state !== "playing" || gamePaused)) { queue.length = 0; for (const k in until) delete until[k]; }
  }

  function init() {
    rebuild();
    window.addEventListener("gamepadconnected", () => { pad.lastUse = now(); });
  }
  // For the debug overlay, Settings and tests.
  function padAim() { return { x: pad.ax, y: pad.ay }; }   // right stick after the deadzone, -1..1 (Story Mode moves the crosshair with it)
  function info() { return { on: pad.on, id: pad.id, mapping: pad.mapping, aim: aimDevice, menu: !!pad.menu, move: [mv.x, mv.y] }; }
  function padState() { return pad; }
  function setAimDevice(d) { aimDevice = d; }

  return { init, rebuild, poll, step, press, tap, onKeyDown, menuKey, held, fire, altHeld, tapAlt, move, setVirtual, noteMouse, releaseAll,
           boostWanted, boostConsumed, padAim, buffered, getBinding, setBinding, resetBindings, conflicts, label,
           info, padState, setAimDevice, applyAim };
})();
