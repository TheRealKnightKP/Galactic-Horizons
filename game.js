// game.js
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Logical height is fixed — width adapts to screen aspect ratio within bounds.
// This keeps asset sizes consistent while allowing modest map width variation.
const LOGICAL_H        = 720;
const LOGICAL_H_MOBILE = 420; // landscape mobile — ships stay big, map stays readable
const LOGICAL_W_MIN_PC     = 1024;
const LOGICAL_W_MAX_PC     = 1600;
const LOGICAL_W_MIN_MOBILE = 560;
const LOGICAL_W_MAX_MOBILE = 900;

let GAME_W = 1280;
let GAME_H = 720;
const SIZE_SCALE = 0.5;
let displayScale = 1;

// Universe mode globals (used by universe.js for camera system)
window.gameMode = "arena"; // "arena" | "universe" | "descent" | "story" (story.js)
window.camX = 0;
window.camY = 0;
window.quadW = 1280;
window.quadH = 720;
window.viewW = 1280;   // visible world size; Story Mode changes these with its zoom (story.js)
window.viewH = 720;

// ── Open-map modes ────────────────────────────────────────────
// Universe and Descent both use a world larger than the screen with a
// following camera. One helper instead of 13 scattered string compares.
// ── Camera shake ──────────────────────────────────────────────
// Applied to the camera translate, so it works in every mode.
let _shakeAmt = 0, _shakeX = 0, _shakeY = 0, _shakeOn = false;
// Every shake goes through here, so the Settings slider (0 to 100%) scales all of them, Descent's too.
function addShake(n){
  const u = (typeof gameSettings.shake === "number") ? gameSettings.shake : 1;
  n *= u; if(!(n > 0)) return;
  _shakeAmt = Math.min(26, _shakeAmt + n);
}
// Random jitter that decays, plus fx.js's directional camera kick (recoil, boost).
function updateShake(){
  const kicked = FX.kicking();
  if(_shakeAmt <= 0.05 && !kicked){ _shakeAmt = 0; _shakeX = 0; _shakeY = 0; _shakeOn = false; return; }
  _shakeOn = true; if (SUB) return;
  const a = _shakeAmt > 0.05 ? _shakeAmt : 0;
  _shakeX = (Math.random()-0.5) * 2 * a + FX.kx();
  _shakeY = (Math.random()-0.5) * 2 * a + FX.ky();
  _shakeAmt = a > 0 ? a * 0.86 : 0;
  FX.kdecay();
}

// ── Geometry-style burst: radial shards on death ──────────────
// Impact spark: directional shards along the bullet vector + a bright core.
// Ring effects were being pushed but drawHitEffects had no branch for them, so
// they never showed. Capped so heavy waves cannot flood the list.
function _pushRing(o){ if(hitEffects.length < MAX_HIT_EFFECTS*2) hitEffects.push(o); }
function spawnImpactSpark(x, y, color, vx, vy, power){
  if(_thrusterParticles.length > MAX_THRUSTER_PARTICLES*2){ _pushRing({ x, y, life:7, maxLife:7, color:"#ffffff", r:2, maxR:9+(power||1)*3, ring:true }); return; }
  const a0 = Math.atan2(vy||0, vx||1) + Math.PI;
  const n = Math.max(2, Math.round((4 + Math.floor((power||1)*2)) * FX.burstScale()));
  for(let i=0;i<n;i++){
    const a = a0 + (Math.random()-0.5)*1.5;
    const sp = 1.5 + Math.random()*3.5;
    _thrusterParticles.push({ x, y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp,
      life:8+Math.random()*8, maxLife:16, color, shape:"classic", size:1.4+Math.random()*1.4 });
  }
  _pushRing({ x, y, life:7, maxLife:7, color:"#ffffff", r:2, maxR:9+(power||1)*3, ring:true });
}
// Shield impact: an arc ripple on the struck face rather than a generic spark.
function spawnShieldRipple(target, x, y, color){
  _pushRing({ x, y, life:11, maxLife:11, color: color||"#66ccff",
                    r:3, maxR:22, ring:true });
  if(_thrusterParticles.length > MAX_THRUSTER_PARTICLES*2) return;
  for(let i=0;i<5;i++){
    const a = Math.random()*Math.PI*2, sp = 0.8+Math.random()*1.8;
    _thrusterParticles.push({ x, y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp,
      life:10, maxLife:10, color: color||"#66ccff", shape:"classic", size:1.6 });
  }
}
function spawnGeoBurst(x, y, color, power){
  const n = Math.max(4, Math.round((10 + Math.floor(power * 3)) * FX.burstScale()));
  for(let i=0;i<n;i++){
    const a = (i/n)*Math.PI*2 + Math.random()*0.4;
    const sp = 2.5 + Math.random()*4.5 + power*0.5;
    _thrusterParticles.push({ x, y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp,
      life:22+Math.random()*16, maxLife:34, color, shape:"blade", size:2.2+Math.random()*1.8 });
  }
  for(let i=0;i<3;i++)
    _pushRing({ x, y, life:12+i*4, maxLife:12+i*4, color,
      r:4+i*6, maxR:26+i*18+power*4, ring:true });
}

function usesOpenMap(){ return window.gameMode === "universe" || window.gameMode === "descent" || window.gameMode === "story"; }
// World extents / camera origin. On the fixed arena these are the screen; on open maps (Descent, Universe) they are the map.
function worldBoundW(){ return usesOpenMap() ? (window.quadW || GAME_W) : GAME_W; }
function worldBoundH(){ return usesOpenMap() ? (window.quadH || GAME_H) : GAME_H; }
function camOx(){ return usesOpenMap() ? (window.camX || 0) : 0; }
function camOy(){ return usesOpenMap() ? (window.camY || 0) : 0; }

// Phones and tablets only. A touchscreen laptop (or anything with a mouse or trackpad plugged in) counts as a PC, ?pc=1 forces PC.
const IS_MOBILE = !/[?&]pc=1/.test(location.search) && (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && !!window.matchMedia && window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(any-pointer: fine)").matches));
// A real mouse moving or clicking anywhere switches a touch-detected device over to mouse and keyboard.
window.__realMouse = false;
["pointermove", "pointerdown"].forEach(t => window.addEventListener(t, e => { if (e.pointerType === "mouse") window.__realMouse = true; }, true));

let _starCanvas = null; // declared early — resizeCanvas nulls it on resize

// Set page background to match space so any bars are invisible
document.documentElement.style.background = "#000811";
document.body.style.background = "#000811";
document.body.style.margin = "0";
document.body.style.overflow = "hidden";

var renderScale = 1, renderCap = 2;   // var: applyQuality below may run before or after the first resize
function resizeCanvas() {
  const screenW = window.innerWidth;
  const screenH = window.innerHeight;
  const aspect  = screenW / screenH;

  if (IS_MOBILE) {
    GAME_H = LOGICAL_H_MOBILE;
    GAME_W = Math.round(Math.max(LOGICAL_W_MIN_MOBILE, Math.min(LOGICAL_W_MAX_MOBILE, GAME_H * aspect)));
  } else {
    GAME_H = LOGICAL_H;
    GAME_W = Math.round(Math.max(LOGICAL_W_MIN_PC, Math.min(LOGICAL_W_MAX_PC, GAME_H * aspect)));
  }

  // Everything is drawn in GAME_W x GAME_H units; the picture itself has as many pixels as the screen can show (renderScale, 1 to 2),
  // so lines and text are sharp on phones and big monitors. Graphics quality and slow frames bring it down (see perfWatch).
  renderScale = Math.max(1, Math.min(renderCap, screenH * (window.devicePixelRatio || 1) / GAME_H));
  canvas.width  = Math.round(GAME_W * renderScale);
  canvas.height = Math.round(GAME_H * renderScale);
  ctx.setTransform(canvas.width / GAME_W, 0, 0, canvas.height / GAME_H, 0, 0);

  canvas.style.position = "fixed";
  canvas.style.left     = "0px";
  canvas.style.top      = "0px";
  canvas.style.width    = screenW + "px";
  canvas.style.height   = screenH + "px";

  displayScale = screenW / GAME_W;

  const container = document.getElementById("gameContainer");
  if (container) {
    container.style.width    = screenW + "px";
    container.style.height   = screenH + "px";
    container.style.left     = "0px";
    container.style.top      = "0px";
    container.style.position = "fixed";
  }

  _starCanvas = null;
}

window.addEventListener("resize", () => { setTimeout(resizeCanvas, 50); });
window.addEventListener("orientationchange", () => { setTimeout(resizeCanvas, 350); });
resizeCanvas();

const mouse = { x: GAME_W / 2, y: GAME_H / 2, down: false, altDown: false };
const keys  = {};
// ── Aim modes (Settings) ──────────────────────────────────────
// "stick"     : right stick sets a DIRECTION (original behaviour)
// "touch"     : tap/drag anywhere on the field; ship aims at that point and fires
// "crosshair" : right stick moves a free cursor; ship aims at it, fires while held
let aimMode = "stick";
let aimCursor = { x: 0, y: 0, sx: 0, sy: 0, active: false, initialised: false };
let aimTarget = null;          // locked enemy in "target" mode
let _aimErr = 0;               // current aim error in radians
function setAimMode(m, quiet){
  if(!["stick","touch","crosshair","target"].includes(m)) return;
  aimMode = m;
  aimCursor.active = false; aimCursor.initialised = false;
  // seed the screen anchor so the crosshair starts somewhere sensible
  aimCursor.sx = GAME_W * 0.65; aimCursor.sy = GAME_H * 0.5;
  try { localStorage.setItem("gh_aimMode", m); } catch(e) {}
  if (!quiet && typeof openAccountPanel === "function") openAccountPanel();
  if (typeof _applyAimModeUI === "function") _applyAimModeUI();
}
try { const _am = localStorage.getItem("gh_aimMode"); if(_am) aimMode = _am; } catch(e) {}

// PDC tuning. 10 PDC => 10*0.45 = 4.5 attempts/sec * 0.55 hit = ~2.5 kills/sec.
// ── Arena V2 §1: telegraphs ───────────────────────────────────
// Window = 18f reaction (300ms) + 25f worst-case evasion + 2f margin = 45f.
// Bullet flight supplies part of it, so the flash absorbs the shortfall.
const TELEGRAPH_FRAMES = 33;          // 550ms default
const TELEGRAPH_RAMP   = 6;           // ramp up
const TELEGRAPH_CUT    = 6;           // sharp cut - this is what the eye locks onto
const BURST_FIRERATE_THRESHOLD = 40;  // fireRate below this => telegraph the BURST
const BURST_COOLDOWN_MIN = 90, BURST_COOLDOWN_MAX = 150;
function telegraphFramesFor(wStats){
  if(!wStats) return TELEGRAPH_FRAMES;
  if(wStats.hitscan) return 36;                       // zero flight: flash is the ONLY warning
  const flight = 120 / (wStats.speed || 10);
  return Math.max(12, Math.min(36, Math.round(45 - flight)));
}
const REVENGE_FIRERATE_MULT = 1.5;
// Vengeance Cannon lifesteal: small, so it sustains rather than trivialises.
const VENGEANCE_LIFESTEAL = 0.04;   // 4% of damage dealt
const VENGEANCE_LIFESTEAL_REVENGE = 0.07;  // 7% while Revenge is burning 5hp/s
const CROSSHAIR_SPEED = 9;   // (legacy, stick mode)
const CROSSHAIR_SENS  = 2.2; // trackpad: world px per screen px of finger travel   // px per frame at full stick deflection
const PDC_RANGE = 200;
const PDC_HIT_CHANCE = 0.55;
const PDC_SHOTS_PER_SEC = 0.45;
function spawnPdcSpark(x,y){
  if(typeof _thrusterParticles==="undefined") return;
  for(let i=0;i<3;i++) _thrusterParticles.push({
    x, y, vx:(Math.random()-0.5)*2.5, vy:(Math.random()-0.5)*2.5,
    life:10, maxLife:10, color:"#ffdd88", shape:"classic", size:2 });
}
let mobileJoy = { active: false, touchId: null, startX: 0, startY: 0, dx: 0, dy: 0 };
let mobileAim = { active: false, touchId: null, startX: 0, startY: 0, dx: 0, dy: 0, shooting: false };

{
  const _touchOnly = () => IS_MOBILE && !window.__realMouse;   // taps on a phone also fire mouse events: ignore those
  canvas.addEventListener("mousemove", e => {
    if (_touchOnly()) return;
    mouse.x = e.clientX * (GAME_W / window.innerWidth);
    mouse.y = e.clientY * (GAME_H / window.innerHeight);
    ST.m.x = mouse.x; ST.m.y = mouse.y;   // raw screen position: Story Mode aims with it
    Input.noteMouse();
  });
  // Story Mode: left button fires, right button is alt fire (and gets no context menu), the wheel cycles gun modes. Elsewhere any button fires, as before.
  canvas.addEventListener("mousedown", e => { if (_touchOnly()) return; if (window.gameMode === "story" && e.button === 2) mouse.altDown = true; else if (window.gameMode === "story" && e.button === 1) { e.preventDefault(); Input.tap("hook"); } else mouse.down = true; Input.noteMouse(); initAudio(); });
  canvas.addEventListener("mouseup",   e => { if (e.button === 2) mouse.altDown = false; else mouse.down = false; });
  canvas.addEventListener("contextmenu", e => { if (window.gameMode === "story") e.preventDefault(); });
  let _wheelT = 0;
  canvas.addEventListener("wheel", e => {
    if (_touchOnly() || window.gameMode !== "story" || state !== "playing" || gamePaused) return;
    e.preventDefault(); const now = performance.now(); if (now - _wheelT < 140 || !e.deltaY) return; _wheelT = now;
    GN.swap(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  // Release anywhere (HUD, menus, outside the window) or on focus loss, otherwise fire/keys stick.
  window.addEventListener("mouseup", e => { if (e.button === 2) mouse.altDown = false; else mouse.down = false; });
  window.addEventListener("blur", () => { mouse.down = false; mouse.altDown = false; for (const k in keys) keys[k] = false; });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { mouse.down = false; mouse.altDown = false; for (const k in keys) keys[k] = false; } });
  document.addEventListener("keydown", e => {
    keys[e.code] = true;
    // Action map (input.js): reload, special, ping, formation, missile type, deploy, pause, and buffered boost.
    if (Input.menuKey(e)) return;      // arrows and Esc on any menu
    Input.onKeyDown(e);
    if(e.code==="F3"){ e.preventDefault(); toggleDebugOverlay(); }
    const tag = document.activeElement?.tagName;
    if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT" && !e.ctrlKey && !e.metaKey && !e.altKey && !/^F\d+$/.test(e.code)) e.preventDefault();
  });
  document.addEventListener("keyup",   e => { keys[e.code] = false; });
}
if (IS_MOBILE) {
  // Mobile — also track touch position for universe map hover
  canvas.addEventListener("touchstart", e => {
    if (e.touches.length > 0) {
      mouse.x = e.touches[0].clientX * (GAME_W / window.innerWidth);
      mouse.y = e.touches[0].clientY * (GAME_H / window.innerHeight);
      mouse.down = true;
    }
    initAudio();
  }, { passive: true });
  canvas.addEventListener("touchmove", e => {
    if (e.touches.length > 0) {
      mouse.x = e.touches[0].clientX * (GAME_W / window.innerWidth);
      mouse.y = e.touches[0].clientY * (GAME_H / window.innerHeight);
    }
  }, { passive: true });
  canvas.addEventListener("touchend", () => { mouse.down = false; }, { passive: true });
  window.addEventListener("load", buildMobileControls);
}

// Mobile controls are authored for ~560px of height; shrink them on shorter phones in landscape.
let _uiScale = 1;
function buildMobileControls() {
  const ui = document.createElement("div");
  ui.id = "mobileUI";
  // Tag every control so the touch-aim pad knows to ignore taps landing on them.
  const _tagCtl = (el) => { if(el && el.setAttribute) el.setAttribute("data-ctl","1"); ui.appendChild(el); return el; };
  ui.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:999;touch-action:none;display:none";

  const leftPanel = document.createElement("div");
  leftPanel.style.cssText = "position:absolute;left:0;bottom:0;width:220px;height:280px;pointer-events:none";

  const missileBtn = document.createElement("div");
  missileBtn.textContent = "MISSILE";
  missileBtn.style.cssText = "position:absolute;left:65px;bottom:185px;width:70px;height:70px;background:rgba(255,120,0,0.18);border:2px solid rgba(255,120,0,0.7);border-radius:50%;color:#f80;font:bold 12px monospace;display:flex;align-items:center;justify-content:center;pointer-events:all;touch-action:none;user-select:none;-webkit-user-select:none";
  missileBtn.addEventListener("touchstart", e => { e.preventDefault(); Input.setVirtual("missile", true);  initAudio(); }, { passive: false });
  missileBtn.addEventListener("touchend",   e => { e.preventDefault(); Input.setVirtual("missile", false); }, { passive: false });
  const cycleMissileBtn = document.createElement("div");
  cycleMissileBtn.textContent = "⇄";
  cycleMissileBtn.title = "Cycle missile type";
  cycleMissileBtn.style.cssText = "position:absolute;left:80px;bottom:262px;width:40px;height:40px;background:rgba(255,180,0,0.15);border:2px solid rgba(255,180,0,0.6);border-radius:50%;color:#fb0;font:bold 18px monospace;display:flex;align-items:center;justify-content:center;pointer-events:all;touch-action:none;user-select:none;-webkit-user-select:none";
  cycleMissileBtn.addEventListener("touchstart", e => { e.preventDefault(); Input.tap("cycleMissile"); initAudio(); }, { passive: false });

  const leftBase = document.createElement("div");
  leftBase.setAttribute("data-ctl","1");
  leftBase.style.cssText = "position:absolute;left:10px;bottom:20px;width:160px;height:160px;background:rgba(255,255,255,0.05);border:2px solid rgba(255,255,255,0.2);border-radius:50%;pointer-events:all;touch-action:none";
  const leftKnob = document.createElement("div");
  leftKnob.setAttribute("data-ctl","1");
  leftKnob.style.cssText = "position:absolute;width:60px;height:60px;background:rgba(255,255,255,0.22);border:2px solid rgba(255,255,255,0.55);border-radius:50%;left:50px;top:50px";
  leftBase.appendChild(leftKnob);

  leftBase.addEventListener("touchstart", e => {
    e.preventDefault(); lastTouchTime=Date.now();
    const t = e.changedTouches[0];
    const r = leftBase.getBoundingClientRect();
    mobileJoy.active  = true;
    mobileJoy.touchId = t.identifier;
    mobileJoy.startX  = r.left + r.width  / 2;
    mobileJoy.startY  = r.top  + r.height / 2;
    initAudio();
  }, { passive: false });
  leftBase.addEventListener("touchmove", e => {
    e.preventDefault();
    if (!mobileJoy.active) return;
    let t = null;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === mobileJoy.touchId) { t = e.touches[i]; break; }
    }
    if (!t) return;
    const maxR = 56 * _uiScale;
    let dx = t.clientX - mobileJoy.startX;
    let dy = t.clientY - mobileJoy.startY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx *= maxR / dist; dy *= maxR / dist; }
    mobileJoy.dx = dx / maxR; mobileJoy.dy = dy / maxR;
    leftKnob.style.left = (50 + dx / _uiScale) + "px";
    leftKnob.style.top  = (50 + dy / _uiScale) + "px";
  }, { passive: false });
  leftBase.addEventListener("touchend", e => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === mobileJoy.touchId) {
        mobileJoy.active = false; mobileJoy.touchId = null;
        mobileJoy.dx = 0; mobileJoy.dy = 0;
        leftKnob.style.left = "50px"; leftKnob.style.top = "50px";
      }
    }
  });

  leftPanel.appendChild(missileBtn);
  leftPanel.appendChild(cycleMissileBtn);
  leftPanel.appendChild(leftBase);

  const rightPanel = document.createElement("div");
  rightPanel.style.cssText = "position:absolute;right:0;bottom:0;width:220px;height:280px;pointer-events:none";

  const boostBtn = document.createElement("div");
  boostBtn.textContent = "BOOST";
  boostBtn.style.cssText = "position:absolute;right:65px;bottom:185px;width:70px;height:70px;background:rgba(0,180,255,0.18);border:2px solid rgba(0,180,255,0.7);border-radius:50%;color:#0af;font:bold 13px monospace;display:flex;align-items:center;justify-content:center;pointer-events:all;touch-action:none;user-select:none;-webkit-user-select:none";
  boostBtn.addEventListener("touchstart", e => { e.preventDefault(); Input.setVirtual("boost", true); Input.tap("boost"); initAudio(); }, { passive: false });
  boostBtn.addEventListener("touchend",   e => { e.preventDefault(); Input.setVirtual("boost", false); }, { passive: false });

  const rightBase = document.createElement("div");
  rightBase.setAttribute("data-ctl","1");
  rightBase.style.cssText = "position:absolute;right:10px;bottom:20px;width:160px;height:160px;background:rgba(255,80,80,0.05);border:2px solid rgba(255,80,80,0.25);border-radius:50%;pointer-events:all;touch-action:none";
  const rightKnob = document.createElement("div");
  rightKnob.setAttribute("data-ctl","1");
  rightKnob.style.cssText = "position:absolute;width:60px;height:60px;background:rgba(255,80,80,0.28);border:2px solid rgba(255,120,80,0.7);border-radius:50%;left:50px;top:50px";
  rightBase.appendChild(rightKnob);

  // ── Touch Aim: an invisible full-field surface. Tap/drag anywhere and the ship
  // aims at that exact point and fires, reproducing mouse-cursor accuracy.
  const touchAimPad = document.createElement("div");
  touchAimPad.id = "touchAimPad";
  // z-index 0 and inserted FIRST so every control in mobileUI sits above it.
  // Controls call stopPropagation, and the pad also ignores taps that land on
  // any element with data-ctl, so the joystick / buttons / Leave all still work.
  touchAimPad.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:0;touch-action:none";
  ui.insertBefore(touchAimPad, ui.firstChild);
  function _fieldToWorld(clientX, clientY){
    const c = document.getElementById("gameCanvas");
    const r = c.getBoundingClientRect();
    const sx = GAME_W / r.width, sy = GAME_H / r.height;
    // On open maps the world is offset by the camera, so a raw screen
    // coordinate points at the wrong place entirely.
    const ox = (typeof usesOpenMap === "function" && usesOpenMap()) ? (window.camX||0) : 0;
    const oy = (typeof usesOpenMap === "function" && usesOpenMap()) ? (window.camY||0) : 0;
    return { x:(clientX - r.left)*sx + ox, y:(clientY - r.top)*sy + oy };
  }
  function _pickTargetAt(t){
    const p=_fieldToWorld(t.clientX,t.clientY);
    if(_hitReloadBtn(p.x,p.y)) return true;
    return pickAimTarget(p.x,p.y);
  }
  function _touchAimSet(t){
    const p=_fieldToWorld(t.clientX,t.clientY);
    mouse.x=p.x; mouse.y=p.y;
    aimCursor.x=p.x; aimCursor.y=p.y; aimCursor.active=true;
  }
  function _overControl(t){
    // The pad covers the whole field with pointer-events:auto, so
    // elementFromPoint would always return the pad itself and every button
    // underneath it (Leave, HUD, joystick) would be unreachable. Blind the pad
    // for the duration of the hit test.
    const prev = touchAimPad.style.pointerEvents;
    touchAimPad.style.pointerEvents = "none";
    const el = document.elementFromPoint(t.clientX, t.clientY);
    touchAimPad.style.pointerEvents = prev;
    if(!el) return false;
    if(el === touchAimPad) return false;
    return !!(el.closest("button, .menu, #hud, #inGameBack, [data-ctl], #reloadBtn"));
  }
  touchAimPad.addEventListener("touchstart", e => {
    if(aimMode==="target"){
      if(_overControl(e.changedTouches[0])) return;
      e.preventDefault(); _pickTargetAt(e.changedTouches[0]); return;
    }
    if(aimMode!=="touch") return;
    if(_overControl(e.changedTouches[0])) return;   // let the control have it
    { const _p=_fieldToWorld(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      if(_hitReloadBtn(_p.x,_p.y)){ e.preventDefault(); return; } }
    e.preventDefault(); lastTouchTime=Date.now();
    const t=e.changedTouches[0];
    mobileAim.touchId=t.identifier; mobileAim.active=true; mobileAim.shooting=true;
    mouse.down=true; _touchAimSet(t); initAudio();
  }, { passive:false });
  touchAimPad.addEventListener("touchmove", e => {
    if(aimMode!=="touch"||!mobileAim.active) return;
    e.preventDefault();
    for(let i=0;i<e.touches.length;i++)
      if(e.touches[i].identifier===mobileAim.touchId){ _touchAimSet(e.touches[i]); break; }
  }, { passive:false });
  const _touchAimEnd = e => {
    if(aimMode!=="touch") return;
    for(let i=0;i<e.changedTouches.length;i++)
      if(e.changedTouches[i].identifier===mobileAim.touchId){
        mobileAim.active=false; mobileAim.shooting=false; mobileAim.touchId=null;
        mouse.down=false; aimCursor.active=false;
      }
  };
  touchAimPad.addEventListener("touchend", _touchAimEnd);
  touchAimPad.addEventListener("touchcancel", _touchAimEnd);

  // Show the right stick only in the modes that use it; enable the field pad in touch mode.
  const reloadBtn = document.createElement("div");
  reloadBtn.id = "reloadBtn";
  reloadBtn.setAttribute("data-ctl","1");
  reloadBtn.textContent = "RELOAD";
  reloadBtn.style.cssText = "position:absolute;left:50%;transform:translateX(-50%);bottom:210px;" +
    "width:150px;padding:14px 0;text-align:center;font:bold 14px monospace;border-radius:10px;" +
    "pointer-events:auto;touch-action:none;display:none;z-index:5;" +
    "background:rgba(255,190,60,0.20);border:2px solid #ffbe3c;color:#ffdd55";
  ui.appendChild(reloadBtn);
  window._reloadBtnEl = reloadBtn;
  const _tapRl = (ev) => { ev.preventDefault(); ev.stopPropagation();
    Input.tap("reload"); };
  reloadBtn.addEventListener("touchstart", _tapRl, { passive:false });
  reloadBtn.addEventListener("mousedown", _tapRl);

  // Sticks and trackpad sit in the middle of the free space between the screen edge and the centre
  // buttons (reload, deploy, ping, formation), not jammed in the corner. Sizes are in panel pixels;
  // the panels are scaled by _uiScale from their corner, so screen px are divided by it.
  const _MID_HALF = 125, _TRACK_MARGIN = 12;   // half-width of the centre button cluster; trackpad side margin (screen px)
  let _trackW = 170, _trackH = 120;
  function _layoutSticks(){
    const s = _uiScale || 1, gap = Math.max(120, window.innerWidth / 2 - _MID_HALF);   // screen px, per side
    const cx = gap / 2 / s;                                                              // panel px from the screen edge
    // Trackpad: as wide as the gap between the screen edge and the centre buttons, minus an even margin on
    // both sides; a bit taller than the old 170x120. It is raised until its top is just under BOOST, which
    // stays where it always was (bottom:185).
    _trackW = Math.round((gap - 2 * _TRACK_MARGIN) / s);
    _trackH = 140;
    const crosshair = (aimMode === "crosshair"), rw = crosshair ? _trackW : 140, rh = crosshair ? _trackH : 140;
    const lw = 160;
    leftBase.style.left = Math.round(cx - lw / 2) + "px";
    rightBase.style.right = Math.round(cx - rw / 2) + "px";
    if(crosshair){ rightBase.style.width = _trackW + "px"; rightBase.style.height = _trackH + "px"; }
    rightBase.style.bottom = crosshair ? (185 - 8 - _trackH) + "px" : "20px";
    // MISSILE and its swap button sit out toward the left edge, BOOST toward the right edge (the sticks moved
    // inward, so the corners are free). 40 panel px keeps them clear of the edge and of any notch.
    missileBtn.style.left = "40px";
    cycleMissileBtn.style.left = "55px";
    boostBtn.style.right = "40px";
  }
  window._applyAimModeUI = function(){
    if(!rightBase || !touchAimPad) return;
    rightBase.style.display = (aimMode==="touch") ? "none" : "block";
    touchAimPad.style.pointerEvents = (aimMode==="touch"||aimMode==="target") ? "auto" : "none";
    rightBase.style.display = (aimMode==="touch"||aimMode==="target") ? "none" : "block";
    if(aimMode==="crosshair"){
      // trackpad: a rectangle, visually distinct from the round stick
      rightBase.style.borderRadius = "14px";
      rightBase.style.width  = _trackW + "px";
      rightBase.style.height = _trackH + "px";
      rightBase.style.background = "rgba(255,180,80,0.10)";
      rightBase.style.border = "2px dashed rgba(255,190,90,0.55)";
      if(rightKnob) rightKnob.style.display = "none";
    } else {
      rightBase.style.borderRadius = "50%";
      rightBase.style.width  = "140px";
      rightBase.style.height = "140px";
      rightBase.style.background = "rgba(255,80,80,0.10)";
      rightBase.style.border = "2px solid rgba(255,120,80,0.45)";
      if(rightKnob) rightKnob.style.display = "block";
    }
    _layoutSticks();
  };
  _applyAimModeUI();
  _layoutSticks();

  rightBase.addEventListener("touchstart", e => {
    e.preventDefault();
    const t = e.changedTouches[0];
    const r = rightBase.getBoundingClientRect();
    lastTouchTime=Date.now();
    mobileAim.active   = true;
    mobileAim.shooting = true;
    mobileAim.touchId  = t.identifier;
    mobileAim.startX   = r.left + r.width  / 2;
    mobileAim.startY   = r.top  + r.height / 2;
    mobileAim._lastX = t.clientX; mobileAim._lastY = t.clientY;
    mouse.down = true;
    initAudio();
  }, { passive: false });
  rightBase.addEventListener("touchmove", e => {
    e.preventDefault();
    if (!mobileAim.active) return;
    let t = null;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === mobileAim.touchId) { t = e.touches[i]; break; }
    }
    if (!t) return;
    const maxR = 56 * _uiScale;
    let dx = t.clientX - mobileAim.startX;
    let dy = t.clientY - mobileAim.startY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx *= maxR / dist; dy *= maxR / dist; }
    mobileAim.dx = dx / maxR; mobileAim.dy = dy / maxR;
    rightKnob.style.left = (50 + dx / _uiScale) + "px";
    rightKnob.style.top  = (50 + dy / _uiScale) + "px";
    if (aimMode === "crosshair") {
      // TRACKPAD, not a stick. Cursor moves by the FINGER DELTA since the last
      // frame, like a laptop touchpad. A stick pushing a cursor at a constant
      // rate was the thing that felt uncontrollable.
      if(!aimCursor.initialised){
        aimCursor.sx = GAME_W*0.65; aimCursor.sy = GAME_H*0.5;
        aimCursor.initialised = true;
      }
      if(mobileAim._lastX !== undefined){
        aimCursor.sx = (aimCursor.sx===undefined?GAME_W*0.65:aimCursor.sx) + (t.clientX - mobileAim._lastX) * CROSSHAIR_SENS;
        aimCursor.sy = (aimCursor.sy===undefined?GAME_H*0.5 :aimCursor.sy) + (t.clientY - mobileAim._lastY) * CROSSHAIR_SENS;
      }
      mobileAim._lastX = t.clientX; mobileAim._lastY = t.clientY;
      // Screen-anchored: keep the cursor's SCREEN offset and rebuild the world
      // position each frame, so it stays put under your thumb as the map scrolls.
      aimCursor.sx = Math.max(16, Math.min(GAME_W-16, aimCursor.sx));
      aimCursor.sy = Math.max(16, Math.min(GAME_H-16, aimCursor.sy));
      aimCursor.active = true;
      // trackpad has no "knob"; keep it centred
      rightKnob.style.left = "50px"; rightKnob.style.top = "50px";
      return;
    } else if (dist > 6) {
      const camOfsX = usesOpenMap() ? (window.camX || 0) : 0;
      const camOfsY = usesOpenMap() ? (window.camY || 0) : 0;
      mouse.x = (player.x + player.w / 2) - camOfsX + (dx / maxR) * 800;
      mouse.y = (player.y + player.h / 2) - camOfsY + (dy / maxR) * 800;
    }
  }, { passive: false });
  rightBase.addEventListener("touchend", e => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === mobileAim.touchId) {
        mobileAim.active   = false;
        mobileAim.shooting = false;
        mobileAim.touchId  = null;
        mobileAim.dx = 0; mobileAim.dy = 0;
        mobileAim._lastX = undefined; mobileAim._lastY = undefined;
        mouse.down = false;
        // crosshair mode: cursor persists, so keep aiming at it after release
        if(aimMode==="crosshair" && aimCursor.initialised){ mouse.x=aimCursor.x; mouse.y=aimCursor.y; }
        rightKnob.style.left = "50px"; rightKnob.style.top = "50px";
      }
    }
  });

  rightPanel.appendChild(boostBtn);
  rightPanel.appendChild(rightBase);

  const formationBtn = document.createElement("div");
  formationBtn.id = "formationBtn";
  formationBtn.textContent = "< BEHIND";
  formationBtn.setAttribute("data-ctl","1");
  formationBtn.style.cssText = "position:absolute;bottom:28px;left:50%;transform:translateX(-50%);padding:8px 20px;background:rgba(0,170,255,0.18);border:2px solid rgba(0,170,255,0.7);border-radius:16px;color:#0af;font:bold 15px monospace;pointer-events:all;touch-action:none;user-select:none;-webkit-user-select:none;white-space:nowrap;z-index:10";
  formationBtn.addEventListener("touchstart", e => { e.preventDefault(); Input.tap("formation"); }, { passive: false });
  _tagCtl(formationBtn);

  const deployBtn = document.createElement("div");
  deployBtn.id = "deployBtn";
  deployBtn.textContent = "DEPLOY";
  deployBtn.setAttribute("data-ctl","1");
  deployBtn.style.cssText = "position:absolute;bottom:112px;left:50%;transform:translateX(-50%);padding:7px 18px;background:rgba(255,170,0,0.18);border:2px solid rgba(255,170,0,0.7);border-radius:14px;color:#ffaa00;font:bold 14px monospace;pointer-events:all;touch-action:none;user-select:none;-webkit-user-select:none;white-space:nowrap;z-index:10;display:none";
  deployBtn.addEventListener("touchstart", e => { e.preventDefault(); Input.tap("deploy"); }, { passive: false });
  _tagCtl(deployBtn);

  const specialMobileBtn = document.createElement("div");
  specialMobileBtn.id = "mobileSpecialBtn";
  specialMobileBtn.textContent = "SPECIAL";
  specialMobileBtn.style.cssText = "position:absolute;bottom:68px;left:calc(50% + 20px);padding:8px 16px;background:rgba(255,130,0,0.18);border:2px solid rgba(255,130,0,0.7);border-radius:14px;color:#f80;font:bold 15px monospace;pointer-events:all;touch-action:none;user-select:none;-webkit-user-select:none;white-space:nowrap;z-index:10";
  specialMobileBtn.addEventListener("touchstart", e=>{e.preventDefault();Input.tap("special");},{passive:false});
  _tagCtl(specialMobileBtn);

  const pingMobileBtn = document.createElement("div");
  pingMobileBtn.id = "mobilePingBtn";
  pingMobileBtn.textContent = "PING";
  pingMobileBtn.style.cssText = "position:absolute;bottom:68px;left:calc(50% - 92px);padding:8px 16px;background:rgba(255,220,0,0.18);border:2px solid rgba(255,220,0,0.7);border-radius:14px;color:#fc0;font:bold 15px monospace;pointer-events:all;touch-action:none;user-select:none;-webkit-user-select:none;white-space:nowrap;z-index:10";
  pingMobileBtn.addEventListener("touchstart", e=>{e.preventDefault();Input.tap("ping");},{passive:false});
  _tagCtl(pingMobileBtn);

  _tagCtl(leftPanel);
  _tagCtl(rightPanel);
  document.body.appendChild(ui);
  function _applyUIScale() {
    _uiScale = Math.max(0.6, Math.min(1, window.innerHeight / 560));
    leftPanel.style.transformOrigin = "0 100%";
    rightPanel.style.transformOrigin = "100% 100%";
    leftPanel.style.transform = rightPanel.style.transform = "scale(" + _uiScale + ")";
    reloadBtn.style.bottom = Math.round(210 * _uiScale) + "px";
    _layoutSticks();
  }
  _applyUIScale();
  // A system gesture / incoming call cancels touches without touchend; without this the stick or fire stays stuck on.
  leftBase.addEventListener("touchcancel", () => { mobileJoy.active = false; mobileJoy.touchId = null; mobileJoy.dx = mobileJoy.dy = 0; leftKnob.style.left = "50px"; leftKnob.style.top = "50px"; });
  rightBase.addEventListener("touchcancel", () => { mobileAim.active = false; mobileAim.shooting = false; mobileAim.touchId = null; mobileAim.dx = mobileAim.dy = 0; mouse.down = false; rightKnob.style.left = "50px"; rightKnob.style.top = "50px"; });
  missileBtn.addEventListener("touchcancel", () => { Input.setVirtual("missile", false); });
  boostBtn.addEventListener("touchcancel", () => { Input.setVirtual("boost", false); });
  window.addEventListener("resize", _applyUIScale);
  window.addEventListener("orientationchange", _applyUIScale);
}

// ============================================================
// AUDIO
// ============================================================
let audioCtx = null;
const audioBuffers = {};
let audioReady = false;

const SOUND_FILES = {
  shoot_pulse:     "assets/sounds/shoot_pulse.wav",
  shoot_balistic: "assets/sounds/shoot_balistic.wav",
  shoot_railgun:   "assets/sounds/shoot_railgun.wav",
  hit_balistic:   "assets/sounds/hit_balistic.wav",
  hit_laser:       "assets/sounds/hit_laser.wav",
  hit_distortion:  "assets/sounds/hit_distortion.wav",
  explode:         "assets/sounds/explode.wav",
};

function initAudio() {
  if (audioCtx) { if (audioAsleep()) audioCtx.resume(); return; }
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  let loaded = 0;
  const total = Object.keys(SOUND_FILES).length;
  for (const [key, path] of Object.entries(SOUND_FILES)) {
    fetch(path)
      .then(r => { if (!r.ok) throw new Error("missing"); return r.arrayBuffer(); })
      .then(buf => audioCtx.decodeAudioData(buf))
      .then(decoded => { audioBuffers[key] = decoded; loaded++; if (loaded===total) audioReady=true; })
      .catch(() => { loaded++; if (loaded===total) audioReady=true; });
  }
}

function playSound(key, { volume = 1.0, pitch = 1.0, ui = false } = {}) {
  if (!audioCtx || !audioBuffers[key]) return;
  if (gameSettings.mute || gameSettings.volume <= 0) return;
  if (gamePaused && !ui) return;
  if (audioAsleep()) { audioCtx.resume(); return; }
  try {
    const src  = audioCtx.createBufferSource();
    const gain = audioCtx.createGain();
    src.buffer = audioBuffers[key];
    src.playbackRate.value = Math.max(0.1, pitch);
    gain.gain.value = Math.min(2.0, volume) * gameSettings.volume;
    src.connect(gain); gain.connect(audioCtx.destination);
    src.start();
  } catch(e) {}
}

function playExplosion(size) {
  playSound("explode", { pitch: Math.max(0.25, 1.5-size*0.09), volume: Math.min(1.8, 0.4+size*0.1) });
}
function playShootSound(category, isPlayer) {
  if (!isPlayer) return;
  const p = 0.9 + Math.random()*0.2;
  if (category==="ballistic") playSound("shoot_balistic", { volume:0.35, pitch:p });
  else if (category==="laser"||category==="distortion") playSound("shoot_pulse", { volume:0.5, pitch:p });
}
function playHitSound(category) {
  const p = 0.85 + Math.random()*0.3;
  if (category==="ballistic")       playSound("hit_balistic",  { volume:0.5,  pitch:p });
  else if (category==="distortion") playSound("hit_distortion", { volume:0.45, pitch:p });
  else                              playSound("hit_laser",       { volume:0.4,  pitch:p });
}

// ============================================================
// HIT EFFECTS
// ============================================================
let hitEffects = [];

function spawnHitEffect(x, y, bullet) {
  if(hitEffects.length >= MAX_HIT_EFFECTS) return;
  const cat=bullet.category||"laser", size=bullet.weaponSize||1, bw=bullet.w||4, LIFE=12;
  if (cat==="ballistic") {
    hitEffects.push({ type:"ballistic", x, y, maxR:bw>=15?size*9:size*5, life:LIFE, maxLife:LIFE });
  } else if (cat==="laser") {
    const count=Math.min(3, 2+Math.floor(size*0.4));
    for (let i=0;i<count;i++) {
      const a=Math.random()*Math.PI*2, spd=1.5+Math.random()*2.5;
      hitEffects.push({ type:"laser_pellet", x, y, vx:Math.cos(a)*spd, vy:Math.sin(a)*spd, len:4+size*1.5, life:LIFE, maxLife:LIFE });
    }
  } else if (cat==="distortion") {
    for (let i=0;i<2;i++) hitEffects.push({ type:"distortion_wave", x, y, maxR:18+size*6, delay:i*3, life:LIFE, maxLife:LIFE });
  }
}

function spawnRailgunEffect(x, y, size) {
  const LIFE=16, count=Math.min(5, 3+Math.floor(size*0.4));
  for (let i=0;i<count;i++) {
    const ox=(Math.random()-0.5)*size*14, oy=(Math.random()-0.5)*size*14;
    hitEffects.push({ type:"railgun_circle", x:x+ox, y:y+oy, maxR:4+Math.random()*size*5, life:LIFE, maxLife:LIFE });
  }
}

function updateHitEffects() {
  hitEffects.forEach(e => { e.life--; if(e.type==="laser_pellet"){e.x+=e.vx;e.y+=e.vy;} });
  hitEffects = hitEffects.filter(e=>e.life>0);
}

function drawHitEffects() {
  if (window.gameMode === "story") { LOOK.hits(ctx, hitEffects); return; }
  hitEffects.forEach(e => {
    const t=1-e.life/e.maxLife, alpha=e.life/e.maxLife;
    if (e.type==="ballistic") {
      const r=e.maxR*t;
      ctx.save(); ctx.globalAlpha=alpha*0.85; ctx.strokeStyle="#ff8800"; ctx.lineWidth=2+(1-t)*3; ctx.shadowColor="#ff4400"; ctx.shadowBlur=10;
      ctx.beginPath(); ctx.arc(e.x,e.y,Math.max(0.5,r),0,Math.PI*2); ctx.stroke(); ctx.restore();
    } else if (e.type==="laser_pellet") {
      ctx.save(); ctx.globalAlpha=alpha; ctx.strokeStyle="#ff8866"; ctx.lineWidth=1.5; ctx.shadowColor="#ff4422"; ctx.shadowBlur=4;
      ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(e.x-e.vx*3,e.y-e.vy*3); ctx.stroke(); ctx.restore();
    } else if (e.type==="distortion_wave") {
      const adjLife=e.life-(e.delay||0); if(adjLife<=0)return;
      const r=e.maxR*(1-adjLife/e.maxLife);
      ctx.save(); ctx.globalAlpha=(adjLife/e.maxLife)*0.7; ctx.strokeStyle="#bb66ff"; ctx.lineWidth=1.5; ctx.setLineDash([5,5]); ctx.shadowColor="#8844ff"; ctx.shadowBlur=8;
      ctx.beginPath(); ctx.arc(e.x,e.y,Math.max(0.5,r),0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    } else if (e.type==="railgun_circle") {
      const r=e.maxR*Math.min(1,t*2.5);
      ctx.save(); ctx.globalAlpha=alpha*0.9; ctx.fillStyle=t<0.4?"#ffffff":"#ff7700"; ctx.shadowColor="#ffaa00"; ctx.shadowBlur=12;
      ctx.beginPath(); ctx.arc(e.x,e.y,Math.max(0.5,r),0,Math.PI*2); ctx.fill(); ctx.restore();
    } else if (e.ring) {
      const rr=(e.r||0)+((e.maxR||20)-(e.r||0))*t;
      ctx.save(); ctx.globalAlpha=alpha*0.9; ctx.strokeStyle=e.color||"#ffffff"; ctx.lineWidth=Math.max(1,2.5*(1-t));
      ctx.beginPath(); ctx.arc(e.x,e.y,Math.max(0.5,rr),0,Math.PI*2); ctx.stroke(); ctx.restore();
    } else if (e.arc) {
      ctx.save(); ctx.globalAlpha = e.life/e.maxLife; ctx.strokeStyle = e.color||"#44ffff";
      ctx.lineWidth = 2; ctx.shadowColor = e.color||"#44ffff"; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.tx, e.ty); ctx.stroke(); ctx.restore();
    }
  });
}
// ============================================================
let MAX_THRUSTER_PARTICLES = typeof IS_MOBILE !== "undefined" && IS_MOBILE ? 80 : 200;   // set by applyQuality

function _buildStarBg() {
  _starCanvas = document.createElement("canvas");
  _starCanvas.width = GAME_W; _starCanvas.height = GAME_H;
  const sc = _starCanvas.getContext("2d");
  const grad = sc.createRadialGradient(GAME_W*0.5, GAME_H*0.45, 0, GAME_W*0.5, GAME_H*0.5, GAME_W*0.75);
  grad.addColorStop(0,   "#05091a");
  grad.addColorStop(0.5, "#020611");
  grad.addColorStop(1,   "#000408");
  sc.fillStyle = grad;
  sc.fillRect(0, 0, GAME_W, GAME_H);
  const nebulae = [
    { x: GAME_W*0.22, y: GAME_H*0.35, r: GAME_W*0.28, c1: "rgba(20,8,60,0.18)",  c2: "rgba(0,0,0,0)" },
    { x: GAME_W*0.75, y: GAME_H*0.60, r: GAME_W*0.22, c1: "rgba(0,20,50,0.15)",  c2: "rgba(0,0,0,0)" },
    { x: GAME_W*0.55, y: GAME_H*0.20, r: GAME_W*0.18, c1: "rgba(30,5,40,0.12)",  c2: "rgba(0,0,0,0)" },
  ];
  nebulae.forEach(n => {
    const ng = sc.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    ng.addColorStop(0, n.c1); ng.addColorStop(1, n.c2);
    sc.fillStyle = ng; sc.fillRect(0, 0, GAME_W, GAME_H);
  });
  sc.fillStyle = "rgba(180,190,220,0.45)";
  for (let i = 0; i < 320; i++) { const x = (i * 367 + 11) % GAME_W; const y = (i * 211 + 53) % GAME_H; sc.fillRect(x, y, 1, 1); }
  for (let i = 0; i < 90; i++) {
    const x = (i * 491 + 137) % GAME_W; const y = (i * 313 + 79)  % GAME_H;
    const alpha = 0.45 + (i % 5) * 0.09;
    sc.fillStyle = "rgba(210,220,255," + alpha.toFixed(2) + ")";
    const sz = i % 3 === 0 ? 1.5 : 1; sc.fillRect(x, y, sz, sz);
  }
  for (let i = 0; i < 20; i++) {
    const x = (i * 719 + 233) % GAME_W; const y = (i * 503 + 171) % GAME_H;
    const glow = sc.createRadialGradient(x, y, 0, x, y, 3);
    glow.addColorStop(0, "rgba(255,255,255,0.9)"); glow.addColorStop(1, "rgba(255,255,255,0)");
    sc.fillStyle = glow; sc.beginPath(); sc.arc(x, y, 3, 0, Math.PI*2); sc.fill();
    sc.fillStyle = "#ffffff"; sc.fillRect(x, y, 1, 1);
  }
  const vig = sc.createRadialGradient(GAME_W/2, GAME_H/2, GAME_H*0.3, GAME_W/2, GAME_H/2, GAME_W*0.75);
  vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(0,0,0,0.35)");
  sc.fillStyle = vig; sc.fillRect(0, 0, GAME_W, GAME_H);
}

let _shadowsEnabled = !(typeof IS_MOBILE !== "undefined" && IS_MOBILE);
let _shadowsForceCrowd = false;   // quality "medium": glow on the player only
// Glow (shadowBlur) is the most expensive thing on the canvas. With a crowd on
// screen, only the player keeps it; recomputed each frame in render().
let _shadowsCrowd = false;
function _glowFor(obj){ return _shadowsEnabled && (obj === player || !(_shadowsCrowd || _shadowsForceCrowd)); }

// ── Settings (saved on this device; moves into the profile in Step 7) ──
const QUALITY_LEVELS = ["low", "medium", "high"];
let gameSettings = { volume: 1, mute: false, quality: IS_MOBILE ? "medium" : "high", padDeadzone: INPUT_TUNING.padDeadzone, bindings: {}, shake: 1, impact: 1, reduceFlash: false, dmgNumbers: "big", vibration: true, aimAssist: "auto", autoFire: false, touchSens: 1, music: 0.7, musicStyle: "metal", full: IS_MOBILE && /Android/i.test(navigator.userAgent) };
try {
  const _gs = JSON.parse(localStorage.getItem("gh_settings") || "null");
  if (_gs) {
    if (typeof _gs.volume === "number" && isFinite(_gs.volume)) gameSettings.volume = Math.max(0, Math.min(1, _gs.volume));
    if (typeof _gs.mute === "boolean") gameSettings.mute = _gs.mute;
    if (typeof _gs.full === "boolean") gameSettings.full = _gs.full;
    if (_gs.musicStyle === "arcade") gameSettings.musicStyle = "arcade";
    if (QUALITY_LEVELS.includes(_gs.quality)) gameSettings.quality = _gs.quality;
    if (typeof _gs.padDeadzone === "number" && isFinite(_gs.padDeadzone)) gameSettings.padDeadzone = Math.max(0.05, Math.min(0.5, _gs.padDeadzone));
    if (typeof _gs.shake === "number" && isFinite(_gs.shake)) gameSettings.shake = Math.max(0, Math.min(1, _gs.shake));
    if (typeof _gs.impact === "number" && isFinite(_gs.impact)) gameSettings.impact = Math.max(0, Math.min(1, _gs.impact));
    if (typeof _gs.reduceFlash === "boolean") gameSettings.reduceFlash = _gs.reduceFlash;
    if (typeof _gs.vibration === "boolean") gameSettings.vibration = _gs.vibration;
    if (["auto", "off", "low", "high"].includes(_gs.aimAssist)) gameSettings.aimAssist = _gs.aimAssist;
    if (typeof _gs.autoFire === "boolean") gameSettings.autoFire = _gs.autoFire;
    if (typeof _gs.music === "number" && isFinite(_gs.music)) gameSettings.music = Math.max(0, Math.min(1, _gs.music));
    if (typeof _gs.touchSens === "number" && isFinite(_gs.touchSens)) gameSettings.touchSens = Math.max(0.4, Math.min(2.5, _gs.touchSens));
    if (["off", "big", "all"].includes(_gs.dmgNumbers)) gameSettings.dmgNumbers = _gs.dmgNumbers;
    if (_gs.touchLayout && typeof _gs.touchLayout === "object") gameSettings.touchLayout = _gs.touchLayout;   // checked again by ST.layoutState
    if (_gs.bindings && typeof _gs.bindings === "object") gameSettings.bindings = _gs.bindings;   // checked again by Input.rebuild
  }
} catch (e) {}
function saveSettings() { try { localStorage.setItem("gh_settings", JSON.stringify(gameSettings)); } catch (e) {} }
Input.init();   // input.js: builds the key and button bindings from the defaults plus gameSettings.bindings
function setPadDeadzone(v) { gameSettings.padDeadzone = Math.max(0.05, Math.min(0.5, +v || 0)); saveSettings(); const l = document.getElementById("dzLabel"); if (l) l.textContent = Math.round(gameSettings.padDeadzone * 100) + "%"; }
function applyQuality() {
  const q = gameSettings.quality;
  _shadowsEnabled = q !== "low";
  _shadowsForceCrowd = q === "medium";
  MAX_THRUSTER_PARTICLES = q === "low" ? 80 : q === "medium" ? 130 : 200;
  let cap = q === "low" ? 1 : q === "medium" ? 1.5 : 2; if (!applyQuality.fresh) try { const m = JSON.parse(localStorage.getItem("gh_pace") || "null"); if (m && m[0] === q) { cap = Math.min(cap, Math.max(1, +m[1] || cap)); if (typeof SKIN !== "undefined") SKIN.S.slow = m[2] | 0; else setTimeout(() => { SKIN.S.slow = m[2] | 0; }, 0); } } catch (e) {} if (cap !== renderCap) { renderCap = cap; _perf.t = 0; resizeCanvas(); }
}
// Canvas shadows are by far the slowest thing drawn. Story Mode makes its own light (look.js), so there they are only kept for High on a computer.
{ const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "shadowBlur");
  if (d && d.set) Object.defineProperty(ctx, "shadowBlur", { configurable: true, get() { return d.get.call(ctx); }, set(v) { d.set.call(ctx, window.gameMode === "story" && (IS_MOBILE || gameSettings.quality !== "high") ? 0 : v); } }); }
// Watches real frame times in a run: if it cannot keep up for three seconds, draw fewer pixels (never below 1x). Slow frames never slow the game itself down.
// If none of the steps made it any faster, the picture was not the reason: a phone that saves battery only shows 30 frames, whatever you draw. Then everything goes back to sharp.
const _perf = { t: 0, n: 0, slow: 0, drops: 0, was: null, lock: 0, bad: 0 };
function _perfKeep() { try { localStorage.setItem("gh_pace", JSON.stringify([gameSettings.quality, +renderCap.toFixed(2), SKIN.S.slow])); } catch (e) {} }
function perfWatch(dt) {
  if (window.gameMode !== "story" || state !== "playing" || gamePaused || dt > 250 || document.hidden) return;
  _perf.t += dt; _perf.n++; if (_perf.t < 3000) return;
  const avg = _perf.t / _perf.n; _perf.t = 0; _perf.n = 0; _perf.avg = avg;
  if (_perf.lock) { if (avg > 22 && avg < _perf.lock * 1.25) return; _perf.lock = 0; _perf.was = null; }
  if (avg > 22 && ++_perf.bad < 2) return; if (avg <= 22) _perf.bad = 0;
  if (avg > 22 && !_perf.was) _perf.was = { avg, cap: renderCap, slow: SKIN.S.slow }; else if (avg <= 22) _perf.was = null;
  if (avg > 22 && renderScale > 1.01) { renderCap = Math.max(1, renderScale - 0.35); _perf.drops++; resizeCanvas(); _perfKeep(); }
  else if (avg > 22 && SKIN.S.slow < 2) { SKIN.S.slow++; _perf.drops++; _perfKeep(); }      // still slow: the ships paint their light less often, then only the light and no moving parts
  else if (avg > 22 && avg > _perf.was.avg * 0.93 && avg < 40) { renderCap = _perf.was.cap; SKIN.S.slow = _perf.was.slow; _perf.lock = avg; _perf.was = null; resizeCanvas(); _perfKeep(); }
}
applyQuality();
function setVolume(v) {
  gameSettings.volume = Math.max(0, Math.min(1, v)); saveSettings();
  MUS.volume();
  const l = document.getElementById("volLabel"); if (l) l.textContent = Math.round(gameSettings.volume * 100) + "%";
}
function setMute(b) { gameSettings.mute = !!b; saveSettings(); MUS.volume(); renderSettings(); }
function setShake(v) { gameSettings.shake = Math.max(0, Math.min(1, +v || 0)); saveSettings(); const l = document.getElementById("shakeLabel"); if (l) l.textContent = Math.round(gameSettings.shake * 100) + "%"; }
function setVibration(b) { gameSettings.vibration = !!b; saveSettings(); renderSettings(); if (b && navigator.vibrate) { try { navigator.vibrate(30); } catch (e) {} } }
function setAimAssist(m) { if (!["auto", "off", "low", "high"].includes(m)) return; gameSettings.aimAssist = m; saveSettings(); renderSettings(); }
function setMusicVolume(v) { gameSettings.music = Math.max(0, Math.min(1, +v || 0)); saveSettings(); const l = document.getElementById("musLabel"); if (l) l.textContent = Math.round(gameSettings.music * 100) + "%"; if (typeof MUS !== "undefined") MUS.volume(); }
function setMusicStyle(s) { gameSettings.musicStyle = s === "arcade" ? "arcade" : "metal"; saveSettings(); renderSettings(); }
function setAutoFire(b) { gameSettings.autoFire = !!b; saveSettings(); renderSettings(); }
function setTouchSens(v) { gameSettings.touchSens = Math.max(0.4, Math.min(2.5, +v || 1)); saveSettings(); const l = document.getElementById("sensLabel"); if (l) l.textContent = Math.round(gameSettings.touchSens * 100) + "%"; }
function setImpact(v) { gameSettings.impact = Math.max(0, Math.min(1, +v || 0)); saveSettings(); const l = document.getElementById("impactLabel"); if (l) l.textContent = Math.round(gameSettings.impact * 100) + "%"; }
function setSmooth(b) { gameSettings.smooth = !!b; saveSettings(); renderSettings(); }
function setReduceFlash(b) { gameSettings.reduceFlash = !!b; saveSettings(); renderSettings(); }
function setDmgNumbers(m) { if (!["off", "big", "all"].includes(m)) return; gameSettings.dmgNumbers = m; saveSettings(); renderSettings(); }
function setQuality(q) { if (!QUALITY_LEVELS.includes(q)) return; gameSettings.quality = q; try { localStorage.removeItem("gh_pace"); } catch (e) {} SKIN.S.slow = 0; applyQuality(); saveSettings(); renderSettings(); }
let _hudFrame = 0;

function spawnThrusterParticles(obj, isPlayer, shipName) {
  if (_thrusterParticles.length >= MAX_THRUSTER_PARTICLES) return;
  const shape = isPlayer ? (typeof getThrusterShape==="function"?getThrusterShape(shipName):"classic") : "classic";
  const color = isPlayer ? ((obj._flameColor) || (typeof getThrusterColor==="function"?getThrusterColor(shipName):THRUSTER_DEFAULT_COLOR)) : "#8084ff";   // _flameColor: Story Mode momentum tier
  const cx = obj.x + obj.w/2, cy = obj.y + obj.h/2;
  const angle = obj.rotation || 0;
  const backX = cx - Math.cos(angle) * (obj.w * 0.5);
  const backY = cy - Math.sin(angle) * (obj.w * 0.5);
  const spd = Math.hypot(obj.vx||0, obj.vy||0);
  if (spd < 0.5 && !obj.boosting) return;
  const _tk = FX.trailK(obj, spd);   // 0 when thruster trails are off (quality low)
  const count = (obj.boosting ? 4 : 2) + (_tk > 0.75 ? 1 : 0);
  for (let i = 0; i < count; i++) {
    if (_thrusterParticles.length >= MAX_THRUSTER_PARTICLES) break;
    let px=backX, py=backY, pvx, pvy, life, size;
    const base = spd * 0.3;
    switch(shape) {
      case "cone": pvx=-Math.cos(angle)*base+(Math.random()-0.5)*2.5; pvy=-Math.sin(angle)*base+(Math.random()-0.5)*2.5; life=14; size=4+Math.random()*3; break;
      case "ring": { const ra=Math.random()*Math.PI*2; px=backX+Math.cos(ra)*4; py=backY+Math.sin(ra)*4; pvx=-Math.cos(angle)*base*0.3; pvy=-Math.sin(angle)*base*0.3; life=12; size=3; break; }
      case "twin": { const side=(i%2===0?1:-1); px=backX+Math.cos(angle+Math.PI/2)*side*(obj.h*0.28); py=backY+Math.sin(angle+Math.PI/2)*side*(obj.h*0.28); pvx=-Math.cos(angle)*base*1.2; pvy=-Math.sin(angle)*base*1.2; life=13; size=3; break; }
      case "spiral": { const sa=angle+Math.PI+(frameCount*0.3+i*Math.PI); pvx=Math.cos(sa)*base; pvy=Math.sin(sa)*base; life=16; size=2.5; break; }
      case "burst": { const ba=Math.random()*Math.PI*2; pvx=Math.cos(ba)*(base*0.8+Math.random()*1.5); pvy=Math.sin(ba)*(base*0.8+Math.random()*1.5); life=10; size=2; break; }
      case "blade": pvx=-Math.cos(angle)*base*1.5+(Math.random()-0.5)*0.5; pvy=-Math.sin(angle)*base*1.5+(Math.random()-0.5)*0.5; life=8; size=1.5+Math.random()*4; break;
      case "ghost": pvx=-Math.cos(angle)*base*0.4+(Math.random()-0.5)*1; pvy=-Math.sin(angle)*base*0.4+(Math.random()-0.5)*1; life=22; size=5+Math.random()*4; break;
      default: pvx=-Math.cos(angle)*base+(Math.random()-0.5)*1.2; pvy=-Math.sin(angle)*base+(Math.random()-0.5)*1.2; life=12; size=3+Math.random()*2;
    }
    if (obj.boosting) { life=Math.round(life*1.5); size*=1.3; }
    if (_tk > 0) { life = Math.round(life*(0.85+0.5*_tk)); size *= (0.85+0.45*_tk); }
    _thrusterParticles.push({ x:px, y:py, vx:pvx, vy:pvy, life, maxLife:life, color, shape, size });
  }
}

function updateThrusterParticles() {
  _thrusterParticles.forEach(p => { p.x+=p.vx; p.y+=p.vy; p.vx*=0.88; p.vy*=0.88; p.life--; });
  _thrusterParticles = _thrusterParticles.filter(p => p.life > 0);
}

function drawThrusterParticles() {
  if (_thrusterParticles.length === 0) return; if (window.gameMode === "story") { LOOK.puffs(ctx, _thrusterParticles); return; }
  const byColor = {};
  for (const p of _thrusterParticles) { (byColor[p.color] = byColor[p.color] || []).push(p); }
  for (const [color, particles] of Object.entries(byColor)) {
    ctx.save(); ctx.fillStyle=color; ctx.strokeStyle=color;
    if (_shadowsEnabled) { ctx.shadowColor=color; }
    for (const p of particles) {
      const t = p.life / p.maxLife;
      ctx.globalAlpha = t * (p.shape === "ghost" ? 0.35 : 0.75);
      if (_shadowsEnabled) ctx.shadowBlur = p.shape === "blade" ? 14 : p.shape === "ghost" ? 22 : 8;
      if (p.shape === "blade") { const len=p.size*t; ctx.lineWidth=2*t; ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(p.x+p.vx*len,p.y+p.vy*len); ctx.stroke(); }
      else if (p.shape === "ring") { ctx.lineWidth=1.5; ctx.beginPath(); ctx.arc(p.x,p.y,p.size*(2-t),0,Math.PI*2); ctx.stroke(); }
      else { const r=Math.max(0.5,p.size*t); ctx.beginPath(); ctx.arc(p.x,p.y,r,0,Math.PI*2); ctx.fill(); }
    }
    ctx.restore();
  }
}
let deathEffects = [];

function spawnDeathEffect(enemy) {
  const cx=enemy.x+enemy.w/2, cy=enemy.y+enemy.h/2;
  const size=ENEMIES[enemy.type]?.size||2;
  const colors=["#ff2200","#ff5500","#ff9900","#ffcc00","#4488ff","#ffffff"];
  const count=Math.min(8, 2+Math.floor(size*1.5));
  for (let i=0;i<count;i++) {
    if(deathEffects.length>=MAX_DEATH_EFFECTS) break;
    const delay=Math.floor(Math.random()*Math.max(1,size*3));
    const radius=6+Math.random()*size*9;
    const life=18+Math.floor(Math.random()*22);
    const color=colors[Math.floor(Math.random()*colors.length)];
    const ox=(Math.random()-0.5)*enemy.w*0.55, oy=(Math.random()-0.5)*enemy.w*0.55;
    deathEffects.push({ type:"death_exp", x:cx+ox, y:cy+oy, radius, life, maxLife:life, delay, color });
  }
  if (size>=5) deathEffects.push({ type:"death_shockwave", x:cx, y:cy, maxR:enemy.w*1.3, life:22, maxLife:22 });
}

function updateDeathEffects() {
  deathEffects.forEach(e=>{ if(e.delay>0)e.delay--; else e.life--; });
  deathEffects=deathEffects.filter(e=>e.life>0||e.delay>0);
}

function drawDeathEffects() {
  if (window.gameMode === "story") { if (deathEffects.length) LOOK.deaths(ctx, deathEffects); return; }
  deathEffects.forEach(e=>{
    if(e.delay>0)return;
    const t=1-e.life/e.maxLife, alpha=e.life/e.maxLife;
    if (e.type==="death_exp") {
      const r=e.radius*Math.min(1,t*2.8);
      ctx.save(); ctx.globalAlpha=alpha; ctx.fillStyle=e.color; ctx.shadowColor=e.color; ctx.shadowBlur=18;
      ctx.beginPath(); ctx.arc(e.x,e.y,Math.max(0.5,r),0,Math.PI*2); ctx.fill();
      ctx.globalAlpha=alpha*0.55; ctx.fillStyle="#ffffff";
      ctx.beginPath(); ctx.arc(e.x,e.y,Math.max(0.5,r*0.35),0,Math.PI*2); ctx.fill(); ctx.restore();
    } else if (e.type==="death_shockwave") {
      const r=e.maxR*t;
      ctx.save(); ctx.globalAlpha=(1-t)*0.6; ctx.strokeStyle="#ffffff"; ctx.lineWidth=4*(1-t); ctx.shadowColor="#aaaaff"; ctx.shadowBlur=22;
      ctx.beginPath(); ctx.arc(e.x,e.y,Math.max(0.5,r),0,Math.PI*2); ctx.stroke(); ctx.restore();
    }
  });
}

// ============================================================
// GAME STATE
// ============================================================
let state="menu", gamePaused=false, money=5000, currentWave=0, infiniteMode=false, currentShipName="Starlight";
let player={}, allies=[], enemies=[], playerBullets=[], enemyBullets=[];
let missileTimer=0, ownedShips=[], shopOpenedFromMenu=false;
let waveTransitionTimer=0, waveTransitionText="", beamFlashes=[], nukeRings=[];
let frameCount = 0;
let playerDodgeHistory = [];
let _prevPlayerVx = 0, _prevPlayerVy = 0;
let allyFormation = "behind";
let isDeployed        = false;
let capitalShipObj    = null;
let deployedShipKey   = null;
let deployedShipAvail = true;
let capitalNoRespawn  = 0;
let capitalDestroyed  = false;
let playerTookDamageThisWave = false;
let _waveMissileFired = false;
let _thrusterParticles = [];
let _enemyCapFormation = "default";
let _enemyCapTimer     = 0;
let _enemyCapRegen     = 1.0;
let _playerYHistory    = [];
const MAX_HIT_EFFECTS = 80;
const MAX_DEATH_EFFECTS = 40;
let pingTarget = null;
let waveReinforceTimer = 0;
let waveReinforceDone = false;
let lastTouchTime = 0;

let shadowCometKills = 0;
let shadowCometNoHitWave = false;
let shadowCometActive = false;
let shadowCometCutsceneState = "none";
let shadowCometCutsceneTimer = 0;
let pdcDisabledThisWave = false;
let shadowCometTurretLimit = false;

let shadowVenganceActive = false;
let shadowVenganceCutsceneState = "none";
let shadowVenganceCutsceneTimer = 0;
let shadowVenganceNoHitWave = false;

let dreadnaughtReinforceTriggered = false;
let dreadnaughtEnraged = false;

const imgCache={};
function getImage(fn) {
  if (!imgCache[fn]) { const i=new Image(); i.src="assets/"+fn; imgCache[fn]=i; }
  return imgCache[fn];
}
function resolveWType(wk,fallback) {
  if (!wk||wk==="builtin") return fallback;
  return wk.replace(/_s\d+$/,"");
}

const SMALL_ENEMY_TYPES=new Set(["Raptor","Rouge","Corsair","Sprite"]);
function isSmallEnemy(type){return SMALL_ENEMY_TYPES.has(type);}
function getEnemyAccel(e) {
  const s=ENEMIES[e.type]?.size||2;
  return e.speed*Math.max(0.06,0.55/Math.sqrt(s));
}
// ============================================================
// ADAPTIVE ENEMY AI — Shot feedback + dodge habit learning
// ============================================================

function updatePlayerDodgeTracking() {
  if(!player) return;
  const vx = player.vx||0, vy = player.vy||0;
  const dvx = vx - _prevPlayerVx, dvy = vy - _prevPlayerVy;
  const deltaMag = Math.hypot(dvx, dvy);
  if(deltaMag > 1.8) {
    playerDodgeHistory.push({preVx:_prevPlayerVx, preVy:_prevPlayerVy, postVx:vx, postVy:vy});
    if(playerDodgeHistory.length > 8) playerDodgeHistory.shift();
  }
  _prevPlayerVx = vx; _prevPlayerVy = vy;
}

function getLearningStrength() {
  const dodge = player ? (player.dodgeBase || 0) : 0;
  return Math.max(0.08, 1.0 - dodge * 0.85);
}

function getWaveLearningScale() {
  return Math.min(1.0, Math.max(0, currentWave - 5) / 15);
}

function resolveEnemyShotFeedback(e) {
  if(!e.shotFeedback || !e.shotFeedback.length || !player) return;
  const wavScale = getWaveLearningScale();
  const learnStr = getLearningStrength();
  e.shotFeedback = e.shotFeedback.filter(fb => {
    if(frameCount - fb.frame < 25) return true;
    const actualX = player.x + player.w/2, actualY = player.y + player.h/2;
    const errX = actualX - fb.predictedX, errY = actualY - fb.predictedY;
    const dodge = player.dodgeBase || 0;
    const noiseX = (Math.random()-0.5) * dodge * 40, noiseY = (Math.random()-0.5) * dodge * 40;
    const weight = 0.22 * learnStr * wavScale;
    e.leadCorrection = e.leadCorrection || {x:0, y:0};
    e.leadCorrection.x += (errX + noiseX) * weight;
    e.leadCorrection.y += (errY + noiseY) * weight;
    const maxCorr = 80 * wavScale;
    e.leadCorrection.x = Math.max(-maxCorr, Math.min(maxCorr, e.leadCorrection.x));
    e.leadCorrection.y = Math.max(-maxCorr, Math.min(maxCorr, e.leadCorrection.y));
    return false;
  });
  if(e.leadCorrection) {
    const decay = 0.998 - learnStr * 0.001;
    e.leadCorrection.x *= decay; e.leadCorrection.y *= decay;
  }
}

function getAdaptiveAimPos(e, rawPredX, rawPredY) {
  const wavScale = getWaveLearningScale();
  if(wavScale <= 0) return {x: rawPredX, y: rawPredY};
  e.leadCorrection = e.leadCorrection || {x:0, y:0};
  let ax = rawPredX + e.leadCorrection.x, ay = rawPredY + e.leadCorrection.y;
  if(playerDodgeHistory.length >= 3) {
    const dvx = (player.vx||0) - _prevPlayerVx, dvy = (player.vy||0) - _prevPlayerVy;
    const isMidDodge = Math.hypot(dvx, dvy) > 1.2;
    if(isMidDodge) {
      const recentCount = Math.min(4, playerDodgeHistory.length);
      let avgPostVx = 0, avgPostVy = 0;
      for(let i = playerDodgeHistory.length - recentCount; i < playerDodgeHistory.length; i++) {
        avgPostVx += playerDodgeHistory[i].postVx; avgPostVy += playerDodgeHistory[i].postVy;
      }
      avgPostVx /= recentCount; avgPostVy /= recentCount;
      const dodge = player ? (player.dodgeBase || 0) : 0;
      const dodgeHistoryWeight = (1.0 - dodge * 0.7) * wavScale * 0.4;
      ax += avgPostVx * 18 * dodgeHistoryWeight; ay += avgPostVy * 18 * dodgeHistoryWeight;
    }
  }
  return {x: ax, y: ay};
}

function adaptivePredictAndRecord(e, targetX, targetY, tvx, tvy, fromX, fromY, speed) {
  const raw = predictPos(targetX, targetY, tvx, tvy, fromX, fromY, speed);
  const adj = getAdaptiveAimPos(e, raw.x, raw.y);
  e.shotFeedback = e.shotFeedback || [];
  if(e.shotFeedback.length < 20) e.shotFeedback.push({frame: frameCount, predictedX: adj.x, predictedY: adj.y});
  return adj;
}

function getEnemyInaccuracySpread() {
  const acc=Math.min(0.75,0.15+(Math.max(0,currentWave-1)/19)*0.60);
  return 1.2*(1-acc/0.75);
}

// ── SHIELD FACES ──────────────────────────────────────────────
function shipHasShieldFaces(name) {
  return typeof NO_SHIELD_FACES !== "undefined" ? !NO_SHIELD_FACES.has(name) : true;
}

function initShieldFaces(obj) {
  const name = obj.type || obj.shipName || (obj === player ? currentShipName : null);
  const useFaces = name ? shipHasShieldFaces(name) : true;
  if (!useFaces) { obj.shieldFaces = null; obj.maxShieldFaces = null; return; }
  // Arena V2 §4.2: same total shields, asymmetric distribution per hull.
  const p = (typeof getShieldProfile === "function") ? getShieldProfile(name)
          : { front:0.25, back:0.25, left:0.25, right:0.25 };
  const F = obj.maxShields * p.front, B = obj.maxShields * p.back;
  const L = obj.maxShields * p.left,  R = obj.maxShields * p.right;
  obj.shieldFaces    = { front: F, back: B, left: L, right: R };
  obj.maxShieldFaces = { front: F, back: B, left: L, right: R };
  obj._faceRegenLock = { front:0, back:0, left:0, right:0 };
}

function getHitFace(bullet, target) {
  const tcx = target.x + target.w/2, tcy = target.y + target.h/2;
  const impactAngle = Math.atan2((bullet.y + (bullet.h||0)/2) - tcy, (bullet.x + (bullet.w||0)/2) - tcx);
  const facingAngle = Math.PI + (target.rotation||0) + (target.spriteAngleOffset||0);
  let rel = impactAngle - facingAngle;
  while(rel >  Math.PI) rel -= Math.PI*2;
  while(rel < -Math.PI) rel += Math.PI*2;
  if(Math.abs(rel) < Math.PI*0.25) return "front";
  if(Math.abs(rel) > Math.PI*0.75) return "back";
  return rel > 0 ? "right" : "left";
}

function getDirectionalArmorMult(bullet, target) {
  const name = target.type || target.shipName || (target === player ? currentShipName : null);
  if (name && !shipHasShieldFaces(name)) return 1.0;
  if(!target.rotation && target.rotation!==0) return 1.0;
  const face = getHitFace(bullet, target);
  if(face==="front"||face==="back") return 0.7;
  return 1.1;
}

function applyShieldFaceHit(target, bullet, shieldDmg) {
  if (target._elec > 0) return;   // R4b: electric has the shield dark, it soaks nothing
  if(!target.shieldFaces) { target.shields = Math.max(0, target.shields - shieldDmg); return; }
  const face = getHitFace(bullet, target);
  // Arena V2 §4.1: make the face system visible. 8-frame flash on the struck arc.
  if(!target._faceFlash) target._faceFlash = { front:0, back:0, left:0, right:0 };
  target._faceFlash[face] = SHIELD_FACE_FLASH_FRAMES;
  // §4.3: that face stops regenerating for 90f, so backing off and rotating
  // becomes a real tactic instead of a formality.
  if(!target._faceRegenLock) target._faceRegenLock = { front:0, back:0, left:0, right:0 };
  target._faceRegenLock[face] = FACE_REGEN_LOCK_FRAMES;
  const faceHp = target.shieldFaces[face];
  if (faceHp <= 0) return;
  const absorbed = Math.min(faceHp, shieldDmg);
  target.shieldFaces[face] = Math.max(0, faceHp - absorbed);
  target.shields = Object.values(target.shieldFaces).reduce((s,v)=>s+v,0);
}

function isFaceDown(target, bullet) {
  if (target._elec > 0) return true;   // R4b
  if (!target.shieldFaces) return target.shields <= 0;
  const face = getHitFace(bullet, target);
  if(target.shieldFaces[face] <= 0){
    if(!target._faceFlash) target._faceFlash = { front:0, back:0, left:0, right:0 };
    target._faceFlash[face] = SHIELD_FACE_FLASH_FRAMES;
  }
  return target.shieldFaces[face] <= 0;
}

const SHIELD_FACE_FLASH_FRAMES = 8;
const FACE_REGEN_LOCK_FRAMES = 90;   // §4.3
function tickFaceFlashes(obj){
  if(!obj || !obj._faceFlash) return;
  const f=obj._faceFlash;
  if(f.front>0)f.front--; if(f.back>0)f.back--; if(f.left>0)f.left--; if(f.right>0)f.right--;
}

function regenShieldFaces(obj, regenRate) {
  if(!obj.shieldFaces) { if(obj.shields<obj.maxShields) obj.shields = Math.min(obj.maxShields, obj.shields+regenRate); return; }
  for(const f of ["front","back","left","right"]) {
    if(obj._faceRegenLock && obj._faceRegenLock[f] > 0) { obj._faceRegenLock[f]--; continue; }
    if(obj.shieldFaces[f] < obj.maxShieldFaces[f]) obj.shieldFaces[f] = Math.min(obj.maxShieldFaces[f], obj.shieldFaces[f] + regenRate/4);
  }
  obj.shields = Object.values(obj.shieldFaces).reduce((s,v)=>s+v,0);
}

function drawShieldFaces(obj) {
  if (!obj.shieldFaces) return;
  const cx = obj.x + obj.w/2, cy = obj.y + obj.h/2;
  const r = Math.max(obj.w, obj.h) * 0.55 + 4;
  const rotation = obj.rotation || 0;
  const visualNose = Math.PI + rotation + (obj.spriteAngleOffset||0);
  const faceAngles = { front: visualNose, right: visualNose + Math.PI/2, back: visualNose + Math.PI, left: visualNose - Math.PI/2 };
  const arcHalf = Math.PI * 0.3;
  ctx.save(); ctx.lineWidth = 3; ctx.lineCap = "round";
  const flash = obj._faceFlash;
  for (const [face, centerAngle] of Object.entries(faceAngles)) {
    const hp = obj.shieldFaces[face], maxHp = obj.maxShieldFaces[face];
    if (maxHp <= 0) continue;
    // Arena V2 §4.1: a downed face renders as a persistent dashed red arc,
    // so the player can see WHICH side is open, not just that shields are low.
    if (hp <= 0) {
      const f = flash ? flash[face] : 0;
      ctx.save();
      ctx.setLineDash([5,4]); ctx.lineWidth = 2;
      ctx.strokeStyle = f>0 ? "rgba(255,255,255,0.95)" : "rgba(255,60,60,0.75)";
      if (_glowFor(obj)) { ctx.shadowColor = "rgba(255,60,60,0.7)"; ctx.shadowBlur = 6; }
      ctx.beginPath(); ctx.arc(cx, cy, r, centerAngle - arcHalf, centerAngle + arcHalf); ctx.stroke();
      ctx.restore();
      continue;
    }
    const frac = hp / maxHp;
    const arcSpan = arcHalf * 2 * frac;
    if (arcSpan < 0.01) continue;
    const startAngle = centerAngle - arcSpan / 2, endAngle = centerAngle + arcSpan / 2;
    const f = flash ? flash[face] : 0;
    const fb = f>0 ? f/SHIELD_FACE_FLASH_FRAMES : 0;          // 1 -> 0 over the flash
    const alpha = Math.min(1, 0.4 + 0.6 * frac + fb*0.5);
    let glowR = Math.round(0 + (1-frac)*80), glowG = Math.round(160 + (1-frac)*95), glowB = 255;
    if (fb>0) { glowR = Math.round(glowR + (255-glowR)*fb); glowG = Math.round(glowG + (255-glowG)*fb); }
    ctx.lineWidth = 3 + fb*2.5;
    ctx.strokeStyle = "rgba("+glowR+","+glowG+","+glowB+","+alpha+")";
    if (_glowFor(obj)) { ctx.shadowColor = "rgba(0,180,255,"+(alpha*0.8)+")"; ctx.shadowBlur = 8 + 6*frac + fb*10; }
    ctx.beginPath(); ctx.arc(cx, cy, r, startAngle, endAngle); ctx.stroke();
    ctx.lineWidth = 3;
  }
  ctx.restore();
}

function buildAlly(i,totalSlots) {
  const slot=playerLoadout.allies[i];
  if(!slot||!slot.ship||slot._occupied) return null;
  const sName=slot.ship;
  const aDef=ALLY_SHIP_DEFS[sName]||ALLY_SHIP_DEFS.Sprite;
  const shieldMult=SHIELD_TIERS[slot.shieldTier||1].mult;
  const wType = aDef.bespoke ? aDef.weaponType : resolveWType(slot.weapon, "laser_repeater");
  const _AB=typeof ALLY_BEHAVIORS!=="undefined"?ALLY_BEHAVIORS:{0:{name:"Balanced",speedMult:1,dmgMult:1,dodgeMult:1,shieldMult:1,rpmMult:1}};
  const beh=_AB[slot.behavior||0]||_AB[0];
  const armorMult2=ARMOR_UPGRADE_TIERS[slot.armorTier||1].mult;
  const engTier2=ENGINE_UPGRADE_TIERS[slot.engineTier||1];
  const wqMult2=(typeof WEAPON_QUALITY_TIERS!=="undefined"&&WEAPON_QUALITY_TIERS[slot.weaponQualityTier||1]?.damageMult)||1.0;
  const shieldsFinal=Math.round(aDef.shields*shieldMult*beh.shieldMult);
  const wStatBase=getWeaponStats(wType,aDef.weaponSize);
  let wStats=null;
  if(wStatBase){
    wStats={...wStatBase, damage:Math.round(wStatBase.damage*beh.dmgMult*wqMult2), fireInterval:Math.round(wStatBase.fireInterval/beh.rpmMult)};
  }
  const dodge=Math.min(0.95, Math.max(0, 0.25*beh.dodgeMult*engTier2.dodgeBonus+0.25));
  const allyHp=Math.round(aDef.hp*armorMult2);
  const allyArmor=Math.round(100*armorMult2);
  const allySpeed=(aDef.w>0?2.5:2.0)*engTier2.speedMult;
  const a = {
    type:sName, shipName:sName, name:slot.name||sName,
    x:player.x-80-i*50, y:player.y+(i-(totalSlots-1)/2)*70,
    w:Math.round(aDef.w*SIZE_SCALE), h:Math.round(aDef.h*SIZE_SCALE), hp:allyHp, maxHp:allyHp,
    shields:shieldsFinal, maxShields:shieldsFinal,
    armor:allyArmor, maxArmor:allyArmor, armorType:aDef.armorType,
    img:getImage(aDef.image), color:aDef.color,
    shootTimer:Math.floor(Math.random()*30), vx:0, vy:0, rotation:0, spriteAngleOffset:Math.PI,
    weaponType:wType, weaponSize:aDef.weaponSize, weaponStats:wStats, isAlly:true,
    isHealer:aDef.isHealer||false, doubleShot:aDef.doubleShot||false,
    dodge, speedMult:beh.speedMult,
  };
  initShieldFaces(a);
  return a;
}

function setPlayerShip(name) {
  if (typeof isDeployed !== "undefined" && isDeployed && typeof capitalShipObj !== "undefined" && capitalShipObj) {
    capitalShipObj._isCapitalAutopilot = false; capitalShipObj = null; isDeployed = false;
  }
  currentShipName=name; playerLoadout.ship=name;
  const d=SHIPS[name];
  let wType;
  if (d.bespoke||d.weaponType==="none") {
    if (d.bespokeAlt && playerLoadout.useBespokeAlt) wType = d.bespokeAlt;
    else wType = d.weaponType;
  }
  else wType=resolveWType(playerLoadout.mainWeapon,d.weaponType);
  const _wStatsRaw=(wType&&wType!=="none")?getWeaponStats(wType,d.weaponSize):null;
  const _wqMult=(typeof WEAPON_QUALITY_TIERS!=="undefined"&&WEAPON_QUALITY_TIERS[playerLoadout.weaponQualityTier||1]?.damageMult)||1.0;
  const wStats=_wStatsRaw?{..._wStatsRaw,damage:Math.round(_wStatsRaw.damage*_wqMult)}:null;
  const shieldMult=SHIELD_TIERS[playerLoadout.shieldTier||1].mult;
  const baseShields=Math.round(d.shields*shieldMult);
  const armorMult=ARMOR_UPGRADE_TIERS[playerLoadout.armorTier||1].mult;
  const baseArmor=Math.round(d.armor*armorMult);
  const baseHp=Math.round(d.hp*armorMult);
  const engTier=ENGINE_UPGRADE_TIERS[playerLoadout.engineTier||1];
  const spriteOffset=Math.PI;
  const baseSpeed=d.speed*engTier.speedMult;
  const isComet=name==="Comet"||name==="Vengeance"||name==="Retribution";
  const boostDuration=Math.round((isComet?120:60)*engTier.boostDurMult);
  const boostCooldownMax=Math.round((isComet?120:180)*engTier.boostCDMult);
  const sizeNum=d.size||1;
  const baseDodgeBySize = sizeNum<=1?0.12 : sizeNum<=2?0.09 : sizeNum<=3?0.07 : sizeNum<=4?0.05 : sizeNum<=6?0.03 : 0.02;
  const specialDodge=name==="Comet"||name==="Vengeance"?0.35:name==="Retribution"?0.15:0;
  const dodgeBase=Math.min(0.90, specialDodge + baseDodgeBySize + engTier.dodgeBonus);
  const dodgeBoosted=Math.min(0.95, specialDodge + baseDodgeBySize*2 + engTier.dodgeBonus);
  const _mb = (typeof getMasteryBonus === "function") ? getMasteryBonus(name) : null;
  const _mbHp=_mb?.maxHpMult||1.0, _mbShield=_mb?.maxShieldsMult||1.0, _mbSpeed=_mb?.speedMult||1.0;
  const _mbDodge=_mb?.dodgeBonus||0, _mbDmg=_mb?.weaponDamageMult||1.0, _mbFR=_mb?.fireRateMult||1.0;
  const _mastHp=Math.round(baseHp*_mbHp), _mastSh=Math.round(baseShields*_mbShield), _mastSpd=baseSpeed*_mbSpeed;
  const _mastDodge=Math.min(0.90, dodgeBase+_mbDodge), _mastDodgeB=Math.min(0.95, dodgeBoosted+_mbDodge);
  const _mastWStats=wStats?{...wStats, damage:Math.round(wStats.damage*_mbDmg), fireInterval:Math.max(1, Math.round(wStats.fireInterval/_mbFR))}:null;

  const _hnd=getHandling(name);   // per-ship acceleration, friction and boost (data.js)
  player={
    x:80, y:GAME_H/2-20, w:Math.round((40+(d.size||1)*16)*SIZE_SCALE), h:Math.round((24+(d.size||1)*8)*SIZE_SCALE),
    hp:_mastHp, maxHp:_mastHp, shields:_mastSh, maxShields:_mastSh,
    armor:baseArmor, maxArmor:baseArmor, armorType:d.armorType||"light",
    missiles:(playerLoadout.missileRack||[]).length, maxMissiles:(playerLoadout.missileRack||[]).length,
    speed:_mastSpd, maxSpeed:_mastSpd, accel:_mastSpd*_hnd.accelFrac, handling:_hnd,
    weaponType:wType, weaponSize:d.weaponSize, weaponStats:_mastWStats,
    bespoke:d.bespoke, doubleShot:d.doubleShot||false, pdcCount:d.pdc, missileType:d.missileType||2,
    missileRack:[...(playerLoadout.missileRack||[])], missileActiveKind:(playerLoadout.missileRack||[])[0]?.kind||null,
    img:getImage(d.image), color:d.color, rotation:0, spriteAngleOffset:spriteOffset,
    // Arena V2 §10 — hull turn rate + weapon gimbal
    turnSpeed:(typeof getFlightProfile==="function"?getFlightProfile(name).turnSpeed:Math.PI/27),
    gimbalCone:(typeof getFlightProfile==="function"?getFlightProfile(name).gimbalCone:0.785),
    targetRotation:0, gimbalAngle:0, gimbalLocked:false,
    heat:0, _heatCoolDelay:0, heatLockout:0, gunBroken:0, _redlineSecs:0, _redlineAcc:0, dodgeIFrames:0,
    mag:0, magMax:0, reloadTimer:0, reloadBar:0, reloadBuff:0, _reloadTapped:false,
    vx:0, vy:0, shootTimer:0,
    boosting:false, boostTimer:0, boostCooldown:0,
    boostDuration, boostCooldownMax, dodgeBase:_mastDodge, dodgeBoosted:_mastDodgeB,
    railgunCharge:0, railgunCharging:false,
    specialCooldown:0, specialActive:false, specialTimer:0,
    specialMissilesUsed:0, specialSalvoTimer:0, specialSalvoCount:0, specialSalvoTotal:0,
    dominionOvercharged:false,
    revengeActive:false, revengeCooldown:0,
    shipName: name,
  };
  initShieldFaces(player);
  player.turrets=[];
  const pdcSizes=d.pdcSizes||null;
  const _isNerfedCapital = (name==="Leviathan"||name==="Dominion");
  if (_isNerfedCapital) { player.boostDuration = 0; player.boostCooldownMax = 99999; }
  for (let ti=0;ti<(d.pdc||0);ti++) {
    const tSize=pdcSizes?pdcSizes[ti]:(d.pdcSize||1);
    const pdcWk=playerLoadout.pdcWeapons&&playerLoadout.pdcWeapons[ti];
    const pdcType=resolveWType(pdcWk,"laser_repeater");
    const pdcStats=getWeaponStats(pdcType,tSize);
    const ry=(ti-(d.pdc-1)/2)*12;
    const _tuMult=(typeof TURRET_UPGRADE_TIERS!=="undefined"&&TURRET_UPGRADE_TIERS[playerLoadout.turretTier||1]?.rpmMult)||1.0;
    const _tuFireRate=Math.round((pdcStats?pdcStats.fireInterval*2:40)/_tuMult);
    player.turrets.push({rx:0,ry,fireRate:_tuFireRate,shootTimer:Math.floor(Math.random()*40),weaponStats:pdcStats});
  }
  const totalSlots=(d.allySlots||[]).length||4;
  while(playerLoadout.allies.length<totalSlots) playerLoadout.allies.push(null);
  allies=[];
  for(let i=0;i<totalSlots;i++){
    const a=buildAlly(i,totalSlots);
    if(a) allies.push(a);
  }
}

function respawnDeadAllies() {
  if (capitalNoRespawn > 0) return;
  const d=SHIPS[currentShipName];
  const totalSlots=(d.allySlots||[]).length||4;
  allies=[];
  for(let i=0;i<totalSlots;i++){
    const a=buildAlly(i,totalSlots);
    if(a) allies.push(a);
  }
}

// ── SHADOW COMET WAVE ─────────────────────────────────────────
function spawnShadowCometWave() {
  enemies=[]; playerBullets=[]; enemyBullets=[]; beamFlashes=[]; nukeRings=[]; hitEffects=[]; deathEffects=[]; debris=[]; _debrisArea=0; CB.reset();
  allies=[];
  const _scShip = playerLoadout.ship || currentShipName;
  if (_scShip === "Bulwark" || _scShip === "Leviathan") {
    pdcDisabledThisWave = false;
    shadowCometTurretLimit = true;
  } else {
    pdcDisabledThisWave = true;
  }
  shadowCometActive = true;
  shadowCometNoHitWave = true;
  shadowCometCutsceneState = "intercepted";
  shadowCometCutsceneTimer = 180;
  const scaled = getShadowCometStats(shadowCometKills);
  const d = ENEMIES.ShadowComet;
  const sizeNum = d.size || 1;
  const ew = Math.round((40 + sizeNum * 16) * SIZE_SCALE);
  const eh = Math.round((24 + sizeNum * 8)  * SIZE_SCALE);
  const sc = {
    type: "ShadowComet",
    x: GAME_W * 0.7, y: GAME_H / 2 - eh / 2, w: ew, h: eh,
    hp: scaled.hp, maxHp: scaled.hp,
    shields: scaled.shields, maxShields: scaled.shields,
    armor: d.armor, maxArmor: d.armor, armorType: d.armorType,
    speed: scaled.speed,
    fireRate: d.fireRate, shootTimer: 30,
    img: getImage(d.image), color: d.color, score: 0,
    spriteAngleOffset: Math.PI,
    stunTimer: 0, vx: 0, vy: 0,
    isShadowComet: true,
    animFrames: d.animFrames || null,
    animPattern: d.animPattern || null,
    animSpeed: d.animSpeed || 20,
    damageMult: scaled.damage || 1,
    dodgeTimer: 0, repositionTimer: 0, repositionTarget: null,
    rotation: Math.PI, turnSpeed: 0.12, turrets: [],
  };
  initShieldFaces(sc);
  window._pendingShadowComet = sc;
  player.x = GAME_W * 0.25; player.y = GAME_H / 2 - player.h / 2;
  player.vx = 0; player.vy = 0;
  const _scx = GAME_W * 0.7 + 20, _scy = GAME_H / 2;
  player.rotation = Math.atan2(_scy - (player.y + player.h/2), _scx - (player.x + player.w/2));
}

function updateShadowCometCutscene() {
  shadowCometCutsceneTimer--;
  if (shadowCometCutsceneState === "intercepted" && shadowCometCutsceneTimer <= 0) {
    shadowCometCutsceneState = "dialogue"; shadowCometCutsceneTimer = 150;
  } else if (shadowCometCutsceneState === "dialogue" && shadowCometCutsceneTimer <= 0) {
    shadowCometCutsceneState = "fighting";
    if (window._pendingShadowComet) { enemies.push(window._pendingShadowComet); window._pendingShadowComet = null; }
    setState("playing");
  }
}

function drawShadowCometCutscene() {
  ctx.fillStyle = "#000011"; ctx.fillRect(0,0,GAME_W,GAME_H);
  if (_starCanvas) ctx.drawImage(_starCanvas, 0, 0);
  drawEntity(player);
  if (window._pendingShadowComet) drawEntity(window._pendingShadowComet);
  ctx.textAlign = "center";
  if (shadowCometCutsceneState === "intercepted") {
    showSpecialToast("Allies were intercepted. Turrets disabled.");
    if (window._pendingShadowComet) {
      const sc = window._pendingShadowComet;
      ctx.save(); ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(sc.x + sc.w/2 - 80, sc.y - 34, 160, 22);
      ctx.fillStyle = "#ff4444"; ctx.font = "bold 13px monospace"; ctx.fillText("Shadow Comet", sc.x + sc.w/2, sc.y - 18); ctx.restore();
    }
  } else if (shadowCometCutsceneState === "dialogue") {
    showSpecialToast("Allies were intercepted. Turrets disabled.");
    ctx.save(); ctx.fillStyle = "rgba(0,0,0,0.82)"; ctx.fillRect(GAME_W/2 - 260, GAME_H/2 - 44, 520, 64);
    ctx.strokeStyle = "#ff4444"; ctx.lineWidth = 1.5; ctx.strokeRect(GAME_W/2 - 260, GAME_H/2 - 44, 520, 64);
    ctx.fillStyle = "#ff4444"; ctx.font = "bold 12px monospace"; ctx.fillText("Shadow Comet", GAME_W/2, GAME_H/2 - 28);
    ctx.fillStyle = "#eee"; ctx.font = "15px monospace"; ctx.fillText("\"It's just you and me!\"", GAME_W/2, GAME_H/2 - 4); ctx.restore();
    if (window._pendingShadowComet) {
      const sc = window._pendingShadowComet;
      ctx.save(); ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(sc.x + sc.w/2 - 80, sc.y - 34, 160, 22);
      ctx.fillStyle = "#ff4444"; ctx.font = "bold 13px monospace"; ctx.fillText("Shadow Comet", sc.x + sc.w/2, sc.y - 18); ctx.restore();
    }
  }
  ctx.textAlign = "left";
}

function updateShadowCometAI(e) {
  const pcx = player.x + player.w/2, pcy = player.y + player.h/2;
  const ecx = e.x + e.w/2, ecy = e.y + e.h/2;
  const targetRot = Math.atan2(pcy - ecy, pcx - ecx);
  let rotDiff = targetRot - (e.rotation||0);
  while(rotDiff > Math.PI) rotDiff -= Math.PI*2; while(rotDiff < -Math.PI) rotDiff += Math.PI*2;
  e.rotation = (e.rotation||0) + Math.sign(rotDiff) * Math.min(Math.abs(rotDiff), e.turnSpeed||0.12);
  e.repositionTimer = (e.repositionTimer||0) - 1;
  if (e.repositionTimer <= 0) {
    // +60f dwell: it should visibly STOP between moves, not slide continuously.
    e.repositionTimer = 100 + Math.floor(Math.random() * 60);
    e.repositionTarget = { x: camOx() + GAME_W * (0.55 + Math.random() * 0.35), y: camOy() + 60 + Math.random() * (GAME_H - 120) };
  }
  if (e.repositionTarget) {
    const tdx = e.repositionTarget.x - e.x, tdy = e.repositionTarget.y - e.y, dist = Math.hypot(tdx, tdy) || 1;
    const arrivalEase = Math.min(1, dist / 50);   // stop dead on arrival instead of jittering
    e.vx += (tdx/dist) * e.speed * 0.35 * arrivalEase; e.vy += (tdy/dist) * e.speed * 0.35 * arrivalEase;
  }
  e.dodgeTimer = (e.dodgeTimer||0) - 1;
  if (e.dodgeTimer <= 0) {
    e.dodgeTimer = 18 + Math.floor(Math.random() * 30);
    const perpAngle = e.rotation + (Math.random() > 0.5 ? Math.PI/2 : -Math.PI/2);
    e.vx += Math.cos(perpAngle) * e.speed * 1.2; e.vy += Math.sin(perpAngle) * e.speed * 1.2;
  }
  e.vx *= 0.88; e.vy *= 0.88;
  const spd = Math.hypot(e.vx, e.vy);
  if (spd > e.speed * 2) { e.vx *= (e.speed*2)/spd; e.vy *= (e.speed*2)/spd; }
  e.x += e.vx; e.y += e.vy;
  e.x = Math.max(10, Math.min(worldBoundW() - e.w - 10, e.x)); e.y = Math.max(10, Math.min(worldBoundH() - e.h - 10, e.y));
  e.shootTimer--;
  if (e.shootTimer <= 0) {
    const wStats = getWeaponStats("ballistic_cannon", 5);
    if (wStats) {
      const slowStats = { ...wStats, speed: 3.5, damage: Math.round(wStats.damage * (e.damageMult||1)) };
      const pred = predictPos(pcx, pcy, player.vx||0, player.vy||0, ecx, ecy, slowStats.speed);
      const angle = Math.atan2(pred.y - ecy, pred.x - ecx);
      const inaccuracy = (Math.random() - 0.5) * 0.15;
      const bullets = fireBullets({x:ecx-e.w/2, y:ecy-e.h/2, w:e.w, h:e.h}, slowStats, angle+inaccuracy, false);
      bullets.forEach(b => { b.color = "#ff2200"; b.shadowCometBullet = true; });
      enemyBullets.push(...bullets);
    }
    e.shootTimer = e.fireRate;
  }
}

function checkShadowCometDefeat() {
  const reward = infiniteMode ? generateInfiniteWave(currentWave).reward : (WAVES[currentWave-1]?.reward || 35000);
  money += reward; shadowCometKills++; shadowCometActive = false; pdcDisabledThisWave = false;
  let unlockMsg = "";
  if (!ownedShips.includes("Comet")) { ownedShips.push("Comet"); cometUnlocked = true; unlockMsg = "COMET UNLOCKED"; }
  else if (!isCometFullyUpgraded()) { fullUpgradeComet(); unlockMsg = "COMET FULLY UPGRADED"; }
  else if (shadowCometNoHitWave && !ownedShips.includes("Vengeance")) { ownedShips.push("Vengeance"); vengeanaceUnlocked = true; unlockMsg = "VENGEANCE UNLOCKED — Perfect run!"; }
  if (unlockMsg) {
    const el = document.createElement("div"); el.textContent = unlockMsg;
    el.style.cssText = "position:fixed;top:28%;left:50%;transform:translateX(-50%);background:#0a0a0a;color:#ff4400;font:bold 24px monospace;padding:20px 36px;border:2px solid #ff4400;z-index:9999;border-radius:8px;pointer-events:none;text-align:center";
    document.body.appendChild(el); setTimeout(() => el.remove(), 4000);
  }
  waveTransitionText = "Wave "+currentWave+" Cleared!  +"+reward+" credits"+CB.waveText();
  try { for(const _e of enemies) if(_e && _e.affix === undefined) applyAffix(_e, currentWave); } catch(err) {}
  window.waveCreditsEarned = 0;
  try { if(typeof resetConditionProgress==="function") resetConditionProgress(); } catch(e){}
  waveTransitionTimer = (typeof isCardWave==="function" && isCardWave(currentWave)) ? 300 : (typeof WAVE_TRANSITION_FAST!=="undefined"?WAVE_TRANSITION_FAST:120);
  try { if(typeof isCardWave==="function" && isCardWave(currentWave)) showCardScreen(currentWave); } catch(e){}
  setState("waveTransition"); updateHUD();
}

function isCometFullyUpgraded() {
  const ups = shipUpgrades["Comet"]; if (!ups) return false;
  return ups.shieldTier >= 3 && ups.armorTier >= 3 && ups.engineTier >= 3;
}

function fullUpgradeComet() {
  const ups = shipUpgrades["Comet"] || {};
  ups.shieldTier = 3; ups.ownedShieldTiers = [1,2,3];
  ups.armorTier  = 3; ups.ownedArmorTiers  = [1,2,3];
  ups.engineTier = 3; ups.ownedEngineTiers = [1,2,3];
  shipUpgrades["Comet"] = ups;
  if (currentShipName === "Comet") { loadShipUpgrades("Comet"); setPlayerShip("Comet"); }
}

// ============================================================
// SHADOW VENGEANCE WAVE (Wave 22)
// ============================================================
function spawnShadowVenganceWave() {
  enemies=[]; playerBullets=[]; enemyBullets=[]; beamFlashes=[]; nukeRings=[]; hitEffects=[]; deathEffects=[]; debris=[]; _debrisArea=0; CB.reset();
  allies=[]; pdcDisabledThisWave = true;
  shadowVenganceActive = true; shadowVenganceNoHitWave = true;
  shadowVenganceCutsceneState = "intercepted"; shadowVenganceCutsceneTimer = 180;
  const d = ENEMIES.ShadowVengeance;
  const sizeNum = d.size || 2;
  const ew = Math.round((40 + sizeNum * 16) * SIZE_SCALE);
  const eh = Math.round((24 + sizeNum * 8)  * SIZE_SCALE);
  const sv = {
    type: "ShadowVengeance",
    x: GAME_W * 0.68, y: GAME_H / 2 - eh / 2, w: ew, h: eh,
    hp: d.hp, maxHp: d.hp, shields: d.shields, maxShields: d.shields,
    armor: d.armor, maxArmor: d.armor, armorType: d.armorType,
    speed: d.speed, fireRate: d.fireRate, shootTimer: 30,
    img: getImage(typeof SHADOW_VENGEANCE_ANIM !== "undefined" ? SHADOW_VENGEANCE_ANIM.image : d.image), color: d.color, score: 0,
    spriteAngleOffset: Math.PI,
    stunTimer: 0, vx: 0, vy: 0,
    isShadowVengance: true,
    animFrames: typeof SHADOW_VENGEANCE_ANIM !== "undefined" ? SHADOW_VENGEANCE_ANIM.animFrames : null,
    animPattern: typeof SHADOW_VENGEANCE_ANIM !== "undefined" ? SHADOW_VENGEANCE_ANIM.animPattern : null,
    animSpeed: typeof SHADOW_VENGEANCE_ANIM !== "undefined" ? SHADOW_VENGEANCE_ANIM.animSpeed : 20,
    dodgeTimer: 0, repositionTimer: 0, repositionTarget: null,
    rotation: Math.PI, turnSpeed: 0.14, turrets: [],
    revengeActive: false, revengeTimer: 0,
    burstState: 0, burstTimer: 0,
  };
  window._pendingShadowVengance = sv;
  player.x = GAME_W * 0.25; player.y = GAME_H / 2 - player.h / 2;
  player.vx = 0; player.vy = 0;
  const _svx = GAME_W * 0.68 + 20, _svy = GAME_H / 2;
  player.rotation = Math.atan2(_svy - (player.y + player.h/2), _svx - (player.x + player.w/2));
}

function updateShadowVenganceCutscene() {
  shadowVenganceCutsceneTimer--;
  if (shadowVenganceCutsceneState === "intercepted" && shadowVenganceCutsceneTimer <= 0) {
    shadowVenganceCutsceneState = "dialogue"; shadowVenganceCutsceneTimer = 200;
  } else if (shadowVenganceCutsceneState === "dialogue" && shadowVenganceCutsceneTimer <= 0) {
    shadowVenganceCutsceneState = "fighting";
    if (window._pendingShadowVengance) { enemies.push(window._pendingShadowVengance); window._pendingShadowVengance = null; }
    setState("playing");
  }
}

function drawShadowVenganceCutscene() {
  ctx.fillStyle = "#110008"; ctx.fillRect(0,0,GAME_W,GAME_H);
  if (_starCanvas) ctx.drawImage(_starCanvas, 0, 0);
  ctx.fillStyle="rgba(80,0,0,0.25)"; ctx.fillRect(0,0,GAME_W,GAME_H);
  for(let i=0;i<150;i++) {ctx.fillStyle="rgba(200,0,50,0.6)";ctx.fillRect((i*137)%GAME_W,(i*97)%GAME_H,1,1);}
  drawEntity(player);
  if (window._pendingShadowVengance) drawEntity(window._pendingShadowVengance);
  ctx.textAlign = "center";
  if (shadowVenganceCutsceneState === "intercepted") {
    showSpecialToast("Allies were intercepted. Turrets disabled.");
    if (window._pendingShadowVengance) {
      const sv = window._pendingShadowVengance;
      ctx.save(); ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(sv.x + sv.w/2 - 90, sv.y - 34, 180, 22);
      ctx.fillStyle = "#cc0033"; ctx.font = "bold 13px monospace"; ctx.fillText("Shadow Vengeance", sv.x + sv.w/2, sv.y - 18); ctx.restore();
    }
  } else if (shadowVenganceCutsceneState === "dialogue") {
    showSpecialToast("Allies were intercepted. Turrets disabled.");
    ctx.save(); ctx.fillStyle = "rgba(0,0,0,0.85)"; ctx.fillRect(GAME_W/2 - 300, GAME_H/2 - 50, 600, 76);
    ctx.strokeStyle = "#cc0033"; ctx.lineWidth = 1.5; ctx.strokeRect(GAME_W/2 - 300, GAME_H/2 - 50, 600, 76);
    ctx.fillStyle = "#cc0033"; ctx.font = "bold 12px monospace"; ctx.fillText("Shadow Vengeance", GAME_W/2, GAME_H/2 - 32);
    ctx.fillStyle = "#eee"; ctx.font = "15px monospace"; ctx.fillText("You thought this was over?! Im not done until I kill you!", GAME_W/2, GAME_H/2 - 8); ctx.restore();
    if (window._pendingShadowVengance) {
      const sv = window._pendingShadowVengance;
      ctx.save(); ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(sv.x + sv.w/2 - 90, sv.y - 34, 180, 22);
      ctx.fillStyle = "#cc0033"; ctx.font = "bold 13px monospace"; ctx.fillText("Shadow Vengeance", sv.x + sv.w/2, sv.y - 18); ctx.restore();
    }
  }
  ctx.textAlign = "left";
}

function updateShadowVenganceAI(e) {
  const pcx = player.x + player.w/2, pcy = player.y + player.h/2;
  const ecx = e.x + e.w/2, ecy = e.y + e.h/2;
  const targetRot = Math.atan2(pcy - ecy, pcx - ecx);
  let rotDiff = targetRot - (e.rotation||0);
  while(rotDiff > Math.PI) rotDiff -= Math.PI*2; while(rotDiff < -Math.PI) rotDiff += Math.PI*2;
  e.rotation = (e.rotation||0) + Math.sign(rotDiff) * Math.min(Math.abs(rotDiff), e.turnSpeed||0.14);
  e.repositionTimer = (e.repositionTimer||0) - 1;
  if (e.repositionTimer <= 0) {
    e.repositionTimer = 30 + Math.floor(Math.random() * 50);
    e.repositionTarget = { x: camOx() + GAME_W * (0.50 + Math.random() * 0.40), y: camOy() + 50 + Math.random() * (GAME_H - 100) };
  }
  if (e.repositionTarget) {
    const tdx = e.repositionTarget.x - e.x, tdy = e.repositionTarget.y - e.y, dist = Math.hypot(tdx, tdy) || 1;
    e.vx += (tdx/dist) * e.speed * 0.4; e.vy += (tdy/dist) * e.speed * 0.4;
  }
  e.dodgeTimer = (e.dodgeTimer||0) - 1;
  if (e.dodgeTimer <= 0) {
    e.dodgeTimer = 14 + Math.floor(Math.random() * 24);
    const perpAngle = e.rotation + (Math.random() > 0.5 ? Math.PI/2 : -Math.PI/2);
    e.vx += Math.cos(perpAngle) * e.speed * 1.4; e.vy += Math.sin(perpAngle) * e.speed * 1.4;
  }
  if (!e.revengeActive && e.hp < e.maxHp * 0.5) { e.revengeActive = true; e.speed *= 1.4; e.dodgeChance = 0.62; }
  e.vx *= 0.87; e.vy *= 0.87;
  const spd = Math.hypot(e.vx, e.vy);
  if (spd > e.speed * 2.2) { e.vx *= (e.speed*2.2)/spd; e.vy *= (e.speed*2.2)/spd; }
  e.x += e.vx; e.y += e.vy;
  e.x = Math.max(10, Math.min(worldBoundW() - e.w - 10, e.x)); e.y = Math.max(10, Math.min(worldBoundH() - e.h - 10, e.y));
  if (!e.burstState) e.burstState = 0;
  if (!e.burstTimer) e.burstTimer = 0;
  e.burstTimer--;
  if (e.burstTimer <= 0) {
    if (e.burstState === 0) { _svFire(e, ecx, ecy, pcx, pcy); e.burstState = 1; e.burstTimer = 8; }
    else if (e.burstState === 1) { _svFire(e, ecx, ecy, pcx, pcy); e.burstState = 2; e.burstTimer = e.fireRate - 8; }
    else { e.burstState = 0; e.burstTimer = 0; }
  }
}

function _svFire(e, ecx, ecy, pcx, pcy) {
  const wStats = getWeaponStats("vengeance_cannon", 8);
  if (!wStats) return;
  const slowStats = { ...wStats, speed: wStats.speed * 0.65, damage: Math.round(wStats.damage * 0.8) };
  const pred = predictPos(pcx, pcy, player.vx||0, player.vy||0, ecx, ecy, slowStats.speed);
  const angle = Math.atan2(pred.y - ecy, pred.x - ecx);
  const inaccuracy = (Math.random() - 0.5) * 0.18;
  const bullets = fireBullets({x:ecx-e.w/2, y:ecy-e.h/2, w:e.w, h:e.h}, slowStats, angle+inaccuracy, false);
  bullets.forEach(b => { b.color = "#cc0033"; b.shadowVenganceBullet = true; });
  enemyBullets.push(...bullets);
}

function checkShadowVenganceDefeat() {
  const reward = infiniteMode ? generateInfiniteWave(currentWave).reward : (WAVES[currentWave-1]?.reward || 800000);
  money += reward; shadowVenganceActive = false; pdcDisabledThisWave = false;
  let unlockMsg = "";
  if (!ownedShips.includes("Vengeance")) { ownedShips.push("Vengeance"); vengeanaceUnlocked = true; unlockMsg = "VENGEANCE UNLOCKED"; }
  else {
    const _vengUpgrades = countVenganceUpgrades();
    const _over50pct = _vengUpgrades.total / Math.max(1, _vengUpgrades.max) > 0.5;
    fullUpgradeVengance();
    if (_over50pct && shadowVenganceNoHitWave) {
      if (!ownedShips.includes("Retribution")) { ownedShips.push("Retribution"); retributionUnlocked = true; unlockMsg = "RETRIBUTION UNLOCKED — Vengeance mastered + Perfect run!"; }
      else unlockMsg = "RETRIBUTION already owned. Vengeance fully upgraded!";
    } else if (_over50pct) unlockMsg = "VENGEANCE FULLY UPGRADED — Beat it hitless for RETRIBUTION!";
    else unlockMsg = "VENGEANCE FULLY UPGRADED";
  }
  if (unlockMsg) {
    const el = document.createElement("div"); el.textContent = unlockMsg;
    el.style.cssText = "position:fixed;top:28%;left:50%;transform:translateX(-50%);background:#0a0a0a;color:#cc0033;font:bold 24px monospace;padding:20px 36px;border:2px solid #cc0033;z-index:9999;border-radius:8px;pointer-events:none;text-align:center";
    document.body.appendChild(el); setTimeout(() => el.remove(), 4000);
  }
  waveTransitionText = "Wave "+currentWave+" Cleared!  +"+reward+" credits"+CB.waveText();
  try { for(const _e of enemies) if(_e && _e.affix === undefined) applyAffix(_e, currentWave); } catch(err) {}
  window.waveCreditsEarned = 0;
  try { if(typeof resetConditionProgress==="function") resetConditionProgress(); } catch(e){}
  waveTransitionTimer = (typeof isCardWave==="function" && isCardWave(currentWave)) ? 300 : (typeof WAVE_TRANSITION_FAST!=="undefined"?WAVE_TRANSITION_FAST:120);
  try { if(typeof isCardWave==="function" && isCardWave(currentWave)) showCardScreen(currentWave); } catch(e){}
  setState("waveTransition"); updateHUD();
}


function countVenganceUpgrades() {
  const ups = shipUpgrades["Vengeance"] || {};
  const cats = ["shieldTier","armorTier","engineTier","missileTier","turretTier"];
  let total = 0, max = 0;
  cats.forEach(k => { const v=(ups[k]||1); total += (v-1); max += 2; });
  return { total, max };
}

function fullUpgradeVengance() {
  const ups = shipUpgrades["Vengeance"] || {};
  ups.shieldTier = 3; ups.ownedShieldTiers = [1,2,3];
  ups.armorTier  = 3; ups.ownedArmorTiers  = [1,2,3];
  ups.engineTier = 3; ups.ownedEngineTiers = [1,2,3];
  ups.missileTier= 3; ups.ownedMissileTiers= [1,2,3];
  ups.turretTier = 3; ups.ownedTurretTiers = [1,2,3];
  shipUpgrades["Vengeance"] = ups;
  if (currentShipName === "Vengeance") { loadShipUpgrades("Vengeance"); setPlayerShip("Vengeance"); }
}

function createEnemyObject(name, spawnX, spawnY) {
  // Look up in ENEMIES first, then fall back to UNIVERSE_SHIP_STATS for universe-exclusive ships
  let d = ENEMIES[name];
  if (!d && typeof UNIVERSE_SHIP_STATS !== "undefined" && UNIVERSE_SHIP_STATS[name]?.hp) {
    const u = UNIVERSE_SHIP_STATS[name];
    d = {
      hp: u.hp, shields: u.shields || 0, armor: u.armor || 100,
      speed: u.speed || 1.0, fireRate: 60,
      weaponType: u.weaponType || "laser_repeater", weaponSize: u.weaponSize || 2,
      armorType: u.armorType || "medium", size: u.size || 3,
      image: u.image || "Galactic_Horizons_Rougue_Enemy.png", color: "#aaaaaa", score: 0,
      turrets: [],
    };
  }
  if (!d && window.gameMode === "story") { d = FOE.EXTRA[name]; if (d) FOE.paint(); }
  if (!d) return null;
  const sizeNum = d.size || 2;
  const ew = Math.round((32 + sizeNum*18)*SIZE_SCALE);
  const eh = Math.round((20 + sizeNum*10)*SIZE_SCALE);
  const x = spawnX !== undefined ? spawnX : Math.floor(camOx() + GAME_W*0.5 + Math.random()*GAME_W*0.45);
  const y = spawnY !== undefined ? spawnY : Math.floor(camOy() + 40 + Math.random()*(GAME_H-80));
  const e = {
    type: name, x, y, w: ew, h: eh,
    hp: d.hp, maxHp: d.hp, shields: d.shields, maxShields: d.shields,
    armor: d.armor||200, maxArmor: d.armor||200, armorType: d.armorType||"light",
    speed: d.speed, fireRate: d.fireRate,
    shootTimer: Math.floor(Math.random()*d.fireRate),
    img: getImage(d.image), color: d.color, score: d.score,
    spriteAngleOffset: Math.PI, stunTimer: 0, vx: 0, vy: 0,
    surroundAngle: Math.random()*Math.PI*2,
  };
  const sizeFactor = sizeNum;
  e.turnSpeed = sizeFactor<=2 ? 0.08 : sizeFactor<=4 ? 0.05 : sizeFactor<=6 ? 0.03 : 0.015;
  e.turrets = [];
  if (d.turrets) {
    const sf = 1 + (sizeNum-1)*0.35;
    d.turrets.forEach(t => e.turrets.push({
      rx: t.rx||0, ry: t.ry||0,
      fireRate: Math.max(6, Math.floor((t.fireRate||d.fireRate||60)*sf)),
      shootTimer: Math.floor(Math.random()*60),
      weaponStats: getWeaponStats(t.weaponType||"laser_repeater", t.weaponSize||2),
    }));
  }
  if (window.gameMode === "story") ST.sizeEnemy(e, name);   // Story Mode size ladder (story.js)
  if (name==="Dominion")   e.beamTimer = ENEMIES.Dominion.beamCooldownFrames || 600;
  if (name==="Dreadnaught") { e.beamTimer = ENEMIES.Dreadnaught.beamCooldownFrames; e.beamWarningAngle = null; }
  if (typeof ARCHETYPE_POOL!=="undefined" && ARCHETYPE_POOL[name]) {
    const pool = ARCHETYPE_POOL[name];
    e.archetype = pool[Math.floor(Math.random()*pool.length)];
    e.archetypeTimer = 0;
  }
  // Copy animation data if defined
  if (d.animFrames) {
    e.animFrames = d.animFrames;
    e.animPattern = d.animPattern;
    e.animSpeed = d.animSpeed || 20;
  }
  initShieldFaces(e);
  if (typeof SH !== "undefined" && SH.wants(e)) SH.attach(e); else CB.attach(e);   // R3: modular Dominion in Story Mode
  if (window.gameMode === "story" && KIT.wants(e)) { KIT.attach(e); FOE.attach(e); }   // R9: every other ship comes apart too, and has its own brain
  return e;
}

// Chunk 4: campaign waves were a fixed table, so wave 7 was the same wave 7
// every run. Perturb count and swap a sibling: identity kept, determinism gone.
function perturbWave(list){
  if(!Array.isArray(list) || !list.length) return list;
  const out = list.slice();
  const jitter = WAVE_COUNT_JITTER[0] + Math.floor(Math.random()*(WAVE_COUNT_JITTER[1]-WAVE_COUNT_JITTER[0]+1));
  if(jitter > 0){ for(let i=0;i<jitter;i++) out.push(out[Math.floor(Math.random()*out.length)]); }
  else if(jitter < 0 && out.length > 1){ out.splice(Math.floor(Math.random()*out.length), Math.min(-jitter, out.length-1)); }
  if(Math.random() < WAVE_SUB_CHANCE && out.length){
    const idx = Math.floor(Math.random()*out.length);
    const cur = ENEMIES[out[idx]];
    if(cur){
      const sibs = Object.keys(ENEMIES).filter(k => ENEMIES[k].size === cur.size && k !== out[idx]
                    && !ENEMIES[k].isBoss && !k.startsWith("Shadow"));
      if(sibs.length) out[idx] = sibs[Math.floor(Math.random()*sibs.length)];
    }
  }
  return out;
}

function spawnSingleEnemy(type, x, y){
  if(typeof createEnemyObject !== 'function') return null;
  const W = (typeof usesOpenMap==="function" && usesOpenMap()) ? window.quadW : GAME_W;
  const H = (typeof usesOpenMap==="function" && usesOpenMap()) ? window.quadH : GAME_H;
  const ex = (x===undefined) ? W - 60 : x;
  const ey = (y===undefined) ? 60 + Math.random()*(H-120) : y;
  const e = createEnemyObject(type, ex, ey);
  if(e){ enemies.push(e); if(typeof eldritchify==="function") eldritchify(e); }
  return e;
}

function spawnWave() {
  enemies=[]; playerBullets=[]; enemyBullets=[]; beamFlashes=[]; nukeRings=[]; hitEffects=[]; deathEffects=[]; debris=[]; _debrisArea=0; CB.reset();
  waveReinforceTimer=0; waveReinforceDone=false;
  _enemyCapFormation="default"; _enemyCapTimer=0; _enemyCapRegen=1.0; _playerYHistory=[];
  _waveMissileFired = false; shadowCometActive = false; shadowVenganceActive = false;
  pdcDisabledThisWave = false; dreadnaughtReinforceTriggered = false; dreadnaughtEnraged = false;
  let waveData=infiniteMode?generateInfiniteWave(currentWave):WAVES[currentWave-1];
  // Chunk 4: perturb the fixed campaign table so no two runs are identical.
  if(!infiniteMode && waveData && Array.isArray(waveData.enemies) && !waveData.shadowCometWave && !waveData.shadowVenganceWave){
    try { waveData = { ...waveData, enemies: perturbWave(waveData.enemies) }; } catch(e){}
  }
  if (waveData && waveData.shadowCometWave) {
    spawnShadowCometWave(); setState("shadowCometCutscene");
    document.getElementById("hud").style.display = "block"; document.getElementById("inGameBack").style.display = "block";
    if(IS_MOBILE){const ui=document.getElementById("mobileUI");if(ui)ui.style.display="block";} return;
  }
  if (waveData && waveData.shadowVenganceWave) {
    spawnShadowVenganceWave(); setState("shadowVenganceCutscene");
    document.getElementById("hud").style.display = "block"; document.getElementById("inGameBack").style.display = "block";
    if(IS_MOBILE){const ui=document.getElementById("mobileUI");if(ui)ui.style.display="block";} return;
  }
  const wrd=waveData.reinforceDelay||0; if(wrd>0) waveReinforceTimer=wrd;
  waveData.enemies.forEach(name=>{
    const d=ENEMIES[name];if(!d)return;
    const sizeNum=d.size||2; const ew=Math.round((32+sizeNum*18)*SIZE_SCALE);
    const spawnX=name==="Dreadnaught"?camOx()+GAME_W-Math.round(ew*0.75):undefined;
    const spawnY=name==="Dreadnaught"?camOy()+GAME_H/2:undefined;
    const e=createEnemyObject(name,spawnX,spawnY); if(e) enemies.push(e);
  });

  try { for(const _e of enemies) if(_e && _e.affix === undefined) applyAffix(_e, currentWave); } catch(err) {}
}

function nextWave() {
  currentWave++;
  if(!infiniteMode&&currentWave>WAVES.length){endGame(true);return;}
  pdcDisabledThisWave = false; shadowCometActive = false; shadowVenganceActive = false; shadowCometTurretLimit = false;
  if (isDeployed && capitalShipObj) recallToCapital();
  isDeployed = false; capitalShipObj = null; deployedShipAvail = true; capitalDestroyed = false;
  if (capitalNoRespawn > 0) capitalNoRespawn--;
  respawnDeadAllies(); spawnWave();
  if (typeof conditionProgress !== "undefined") conditionProgress.waveStartFrame = frameCount;   // game clock, not wall clock
  if (state !== "shadowCometCutscene" && state !== "shadowVenganceCutscene") {
    setState("playing"); document.getElementById("hud").style.display="block"; document.getElementById("inGameBack").style.display="block";
    if(IS_MOBILE){const ui=document.getElementById("mobileUI");if(ui)ui.style.display="block";}
  }
}

function startGame(infinite) {
  window.runCreditsEarned = 0; window.waveCreditsEarned = 0; CB.newRun();
  try { if(typeof resetRunState==="function") resetRunState(); if(typeof pickNextCondition==="function") pickNextCondition(); if(typeof resetConditionProgress==="function") resetConditionProgress(); } catch(e){}
  infiniteMode=infinite; currentWave=0;
  document.getElementById("arenaMenu").style.display="none";
  if(!ownedShips||ownedShips.length===0) ownedShips=["Starlight"];
  setPlayerShip(playerLoadout.ship||"Starlight");
  if(IS_MOBILE){const ui=document.getElementById("mobileUI");if(ui)ui.style.display="none";}
  showWavesConfirm(infinite);
}

function showWavesConfirm(infinite) {
  document.getElementById("arenaMenu").style.display="none";
  let el=document.getElementById("wavesConfirm");
  if(!el){
    el=document.createElement("div"); el.id="wavesConfirm"; el.setAttribute("data-gp-layer","1");
    el.style.cssText="position:fixed;inset:0;background:rgba(0,0,20,0.92);display:flex;align-items:center;justify-content:center;z-index:9000";
    const box=document.createElement("div");
    box.style.cssText="background:#090914;border:2px solid #0af;border-radius:12px;padding:32px 40px;text-align:center;font-family:monospace;max-width:420px";
    box.innerHTML='<div style="color:#0af;font:bold 22px monospace;margin-bottom:10px">Enter Waves Mode?</div><div style="color:#aaa;font:14px monospace;margin-bottom:18px;line-height:1.6">Once you enter, your credits carry over<br>between waves but there\'s no turning back.<br>Configure your ship in <b style="color:#fff">Loadout</b> before entering.</div><div style="display:flex;gap:12px;justify-content:center"><button id="wc_yes" style="padding:10px 28px;font:bold 15px monospace;background:rgba(0,170,255,0.18);border:2px solid #0af;color:#0af;border-radius:8px;cursor:pointer">Let\'s go!</button><button id="wc_no" style="padding:10px 28px;font:bold 15px monospace;background:rgba(255,60,60,0.12);border:2px solid #f44;color:#f44;border-radius:8px;cursor:pointer">Go Back</button></div>';
    el.appendChild(box); document.body.appendChild(el);
    el._boxHTML = box.innerHTML;
  } else if (el._boxHTML && !(typeof descentActive !== "undefined" && descentActive)) {
    // Descent rewrites this dialog's text; put the arena wording back for normal runs.
    el.firstChild.innerHTML = el._boxHTML;
  }
  el.style.display="flex";
  el.querySelector("#wc_yes").onclick=()=>{ el.style.display="none"; nextWave(); };
  el.querySelector("#wc_no").onclick=()=>{ el.style.display="none"; document.getElementById("arenaMenu").style.display="block"; setState("menu"); };
}

function returnToMenuPreserveMoney() {
  document.getElementById("gameOverMenu").style.display="none"; document.getElementById("arenaMenu").style.display="block"; setState("menu");
}

function endGame(won) {
  if (typeof descentActive !== "undefined" && descentActive && typeof endDescent === "function") endDescent();   // otherwise the next Arena run starts in Descent mode
  if(window._reloadBtnEl) window._reloadBtnEl.style.display = "none";
  let reportShown=false;
  if(!won){ try { showDeathReport({ killer: window._lastKiller || "unknown" }); reportShown=true; } catch(e){} }
  setState("gameover"); if (!won) window.recordPlayerDeath?.(); window.recordSessionEnd?.(); window.saveGame?.(); window.submitLeaderboard?.();
  document.getElementById("gameOverText").textContent=(won?"Victory!":"Game Over")+CB.waveText().replace("  |  ","  -  ");
  document.getElementById("finalMoney").textContent=money;
  // The death report sits on top; the Game Over menu appears when it is dismissed so the two never overlap.
  document.getElementById("gameOverMenu").style.display=reportShown?"none":"block"; document.getElementById("hud").style.display="none"; document.getElementById("inGameBack").style.display="none";
  if(IS_MOBILE){const ui=document.getElementById("mobileUI");if(ui)ui.style.display="none";}
}

// ============================================================
// DAMAGE
// ============================================================
// FX reads what a hit changed (damage numbers, shield breaks, the chromatic hit flash) and never alters it.
function applyDamage(target,bullet) {
  if (target._god) { ACT.deaf(target, bullet); return; }
  if (target.type === "Echo" && RIV.dodge(target, bullet)) return;
  if (target._inv > 0 && window.gameMode === "story") { FOE.absorb(target, bullet); return; }      // V1.14: an Ascendant out of phase
  if (window.gameMode === "story") bullet = RX.before(target, bullet);      // V1.21: what the ship is made of has a say
  if (bullet._elec && window.gameMode === "story" && target !== player && !target.isAlly) GN.shock(target, bullet._elecF);   // R4b: electric drops the shield first, so this very hit gets through
  const _h0 = target.hp, _s0 = target.shields || 0;
  // Step 5: zones (weak point, subsystems), marks and the bastion aura change the damage; combat.js decides, the core stays untouched
  let _z = null, _m = 1;
  if (target.zones || target.mod || target.st || target._dr) {
    _z = target.mod ? SH.zoneFor(target,bullet) : target.zones ? CB.zoneAt(target,bullet) : null; _m = CB.mult(target,bullet,_z);
    if (_m !== 1) bullet = {...bullet, damage:(bullet.damage||0)*_m};
  }
  _applyDamageCore(target,bullet);
  FX.onDamage(target,bullet,_h0,_s0);
  if (window.gameMode === "story") { if (target === player) ST.onHit(target,bullet,_h0,_s0); else ST.onLanded(target,_h0,_s0,bullet); }
  if (target !== player && !target.isAlly) { CB.after(target,bullet,_z,_h0,_s0,_m); if (target.mod) SH.after(target,bullet,_h0); else if (target.kit) KIT.after(target,bullet,_h0); if (window.gameMode === "story") RX.after(target,bullet,_h0-target.hp+Math.max(0,_s0-(target.shields||0)),_h0); }
}
function _applyDamageCore(target,bullet) {
  if(bullet.visualOnly)return;
  if (target===player && bullet.shadowCometBullet) shadowCometNoHitWave = false;
  if (target===player && bullet.shadowVenganceBullet) shadowVenganceNoHitWave = false;
  if(target===player){
    if(player.specialActive&&(currentShipName==="Falcon"||currentShipName==="Comet")){FX.block(player,bullet);return;}
    if(player.specialActive&&currentShipName==="Starlight"&&Math.random()<0.5){FX.block(player,bullet);return;}
    if(currentShipName==="Vengeance"&&player.revengeActive&&Math.random()<0.90){FX.block(player,bullet);return;}
    if(currentShipName==="Retribution"&&player.retributionSpeedBuff&&Math.random()<0.95){FX.block(player,bullet);return;}
    if(player.dodgeIFrames > 0) return;                 // still invulnerable from the last dodge
    const dodge=player.boosting?player.dodgeBoosted:player.dodgeBase;
    if(dodge>0&&Math.random()<dodge){ doDodgeBlink(); return; }
    playerTookDamageThisWave=true;
    try{ if(typeof noteCoverDamage==="function"){ const _pcx=player.x+player.w/2,_pcy=player.y+player.h/2; if(debris.some(d=>!d.dead&&Math.hypot(d.x+d.w/2-_pcx,d.y+d.h/2-_pcy)<200)) noteCoverDamage(); } }catch(e){}
    addShake(Math.min(7, 1.5 + (bullet.damage||0)*0.02));
    try{ if(typeof alertAdd==="function"){ alertAdd(ALERT_ON_HIT); addCorruption((bullet.damage||0)*0.04); } }catch(e){}
    try{ const _im=modIncomingMult(); if(_im!==1) bullet={...bullet,damage:(bullet.damage||0)*_im}; }catch(e){}
    window._lastKiller = (bullet && (bullet._srcType || bullet.ownerType)) || window._lastKiller || "enemy fire";
    if(player.specialActive&&currentShipName==="Marauder") bullet={...bullet,damage:(bullet.damage||0)*0.5};
    if(player.specialActive&&currentShipName==="Nemesis")  bullet={...bullet,damage:(bullet.damage||0)*0.5};
  }
  if(target.isAlly){
    if(target.vanguardActive)return;
    const allyDodge=target.dodge||0.25; if(Math.random()<allyDodge){FX.miniDodge(target);return;}
    let dmgMult=0.75;
    if(allyFormation==="surround"&&!pingTarget) dmgMult*=0.8;
    if(pingTarget&&!pingTarget.dead) dmgMult*=0.9;
    bullet={...bullet,damage:(bullet.damage||0)*dmgMult};
  }
  if(target.isShadowComet && Math.random() < (target.dodgeChance||0.55)){ FX.miniDodge(target); return; }
  if(bullet.missile){
    if(target.shields>0 && !(target._elec>0)){target.shields-=bullet.damage;if(target.shields<0){target.hp+=target.shields;target.shields=0;}}
    else target.hp-=bullet.damage; return;
  }
  const cat=bullet.category||"laser", wSize=bullet.weaponSize||1, rawDmg=bullet.damage||0, pen=bullet.penetration||0;
  const armorMult=armorDamageMultiplier(wSize,target.armorType||"light");
  const dirMult=getDirectionalArmorMult(bullet,target);
  const stunSynergy=(cat==="ballistic"&&target.stunTimer>0)?1.5:1.0;
  const laserShieldMult=(cat==="laser"&&target.distortionWeakened)?1.5:1.0;
  let critBoost = 1.0;
  if (bullet.critChance && Math.random() < bullet.critChance) {
    critBoost = bullet.critMult || 3.0; FX.noteCrit();
    if (target !== player && !target.isAlly) spawnHitEffect(target.x+target.w/2, target.y+target.h/2, {...bullet, category:"railgun", size: wSize+2});
    if (typeof recordCareerStat === "function") recordCareerStat("railgunCrits");
  }
  let shieldDmg, hullDmg;
  if (cat==="ballistic") { shieldDmg = rawDmg * 0.25; hullDmg = rawDmg * 0.5 * stunSynergy * dirMult * critBoost; }
  else if (cat==="lc_ballistic") { const shieldsUp = (target.shields||0) > 0; shieldDmg = rawDmg * (shieldsUp ? 0.50 : 0); hullDmg = rawDmg * (shieldsUp ? 0.50 : 0.90) * dirMult * critBoost; }
  else if (cat==="distortion") { shieldDmg = rawDmg * 0.15; hullDmg = rawDmg * 0.10; }
  else if (cat==="phase") { shieldDmg = 0; hullDmg = rawDmg * 0.5 * dirMult * critBoost; }
  else if (cat==="corrosion") { shieldDmg = rawDmg * 0.5; hullDmg = rawDmg * 0.3 * dirMult;
    if (!target.corrosionTimer) { target.corrosionTimer = 180; target.corrosionDPS = (bullet.corrosionDPS || 0.18) * rawDmg; }
    else target.corrosionTimer = Math.max(target.corrosionTimer, 180);
  } else if (cat==="void") { shieldDmg = rawDmg * laserShieldMult; hullDmg = rawDmg * dirMult * critBoost; }
  else { shieldDmg = rawDmg * laserShieldMult; hullDmg = rawDmg * dirMult * critBoost; }
  if (target!==player && currentShipName==="Vengeance" && player.revengeActive) { shieldDmg*=2; hullDmg*=2; }
  if (typeof isDistorted === "function" && isDistorted(target)) {
    let dm = 1.25; if (typeof ml === "function" && ml("prybar")) dm += 0.25*ml("prybar");
    shieldDmg *= dm; hullDmg *= dm;
  }
  const _afx = (typeof affixDamageMult === "function") ? affixDamageMult(target, bullet) : 1;
  if (_afx !== 1) { shieldDmg *= _afx; hullDmg *= _afx; }
  if (bullet._shieldMul) shieldDmg *= bullet._shieldMul;   // V1.12.8: an overcharged Beacon bolt hits shields hard
  const faceWasDown = isFaceDown(target, bullet);
  // R4b: rapid fire only hurts a hull whose armor is open (its shield damage is untouched); the Charge shot strips armor faster
  const _blk = !!bullet._open && target !== player && window.gameMode === "story" && (target.mod ? SH.plated(target) : (target.armor || 0) > 0);
  if (_blk) { hullDmg = 0; if (frameCount - (target._blkT || -99) > 45) { target._blkT = frameCount; FX.label(target.x + target.w/2, target.y - 8, "ARMORED", "#9fb4c8", 9, 28); } }
  applyShieldFaceHit(target, bullet, shieldDmg);
  const faceIsDownNow = isFaceDown(target, bullet);
  if (target===player && faceIsDownNow && typeof noteFaceZero==="function") noteFaceZero();
  const hullExposed = cat==="phase" || cat==="lc_ballistic" || faceWasDown || faceIsDownNow || cat==="ballistic" || cat==="distortion";
  if (hullExposed) {
    target.armor = Math.max(0, target.armor - (_blk ? 0 : pen * armorMult * (bullet.armorStrip || 1)));
    const hullFactor = (cat==="corrosion") ? 1.0 : 1 - (target.armor/(target.maxArmor||100));
    const _hpBefore = target.hp;
    try{ spawnImpactSpark(bullet.x, bullet.y, bullet.color||"#ffaa66", bullet.vx, bullet.vy, bullet.weaponSize||1); }catch(e){}
    target.hp -= hullDmg * hullFactor;
    if (typeof affixOnDamage === "function") affixOnDamage(target, bullet, hullDmg * hullFactor);
    // ── Vengeance Cannon lifesteal ──────────────────────────────
    // Only on hull damage, only from the player's own vengeance rounds,
    // never off allies. Capped at the HP the target actually had, so
    // overkill on a 1hp enemy doesn't pay full. Higher during Revenge,
    // which burns 5hp/s, so the mode can sustain itself.
    if(bullet.vengeanceShot && target !== player && !target.isAlly){
      const rate = (player.specialActive && currentShipName==="Vengeance")
        ? VENGEANCE_LIFESTEAL_REVENGE : VENGEANCE_LIFESTEAL;
      const dealt = Math.min(hullDmg * hullFactor, Math.max(0, _hpBefore));
      const healed = (isFinite(dealt) ? dealt : 0) * rate * (window.gameMode === "story" ? HX.heal() : 1);
      if(healed > 0 && player.hp < player.maxHp){
        player.hp = Math.min(player.maxHp, player.hp + healed);
        if(typeof spawnHitEffect==="function" && Math.random()<0.25)
          _thrusterParticles.push({ x:player.x+player.w/2, y:player.y+player.h/2,
            vx:(Math.random()-0.5)*1.5, vy:-0.8, life:14, maxLife:14,
            color:"#ff2244", shape:"classic", size:2 });
      }
    }
  }
  if (bullet.staggerOnHit && !target.staggerTimer) {
    target.staggerTimer = bullet.staggerDur || 45;
    if (typeof personalRecords !== "undefined") personalRecords.staggerKills = (personalRecords.staggerKills||0) + 0.01;
  }
  if (cat==="distortion") {
    const hitFaceDown = isFaceDown(target, bullet);
    if (hitFaceDown && !target.stunTimer) { target.stunTimer = getStunDuration(wSize); target.distortionWeakened = false; }
    else if (!hitFaceDown) target.distortionWeakened = true;
    try { distortCharge(target, bullet); } catch(e){}
    // §6: distortion STRIPS an affix. This is the job that makes a weapon which
    // disables rather than kills worth a slot.
    if (target.affix && !(target.affixStripped > 0)) {
      let dur = AFFIX_STRIP_FRAMES;
      if (typeof weaponUsesHeat === "function" && player.heat >= HEAT_REDLINE_START) {
        const b = HEAT_REDLINE_BONUS["distortion"]; if (b && b.disable) dur = Math.round(dur * b.disable);
      }
      target.affixStripped = dur;
      if (typeof showSpecialToast === "function") showSpecialToast("AFFIX SUPPRESSED");
    }
    if (bullet.shieldBypassChance && Math.random() < bullet.shieldBypassChance) {
      target.hp -= rawDmg * 0.5;
      if (typeof personalRecords !== "undefined") {
        personalRecords.distortionBypasses = (personalRecords.distortionBypasses||0) + 1;
        window.checkChallengeCondition?.("sessionStat", { stat:"distortionBypasses", value: personalRecords.distortionBypasses });
      }
    }
  }
  if (bullet.gravityPull && !target.gravityPullTimer) {
    target.gravityPullTimer = bullet.gravityPullDur || 90;
    target.gravityPullX = bullet.x + (bullet.vx||0)*2; target.gravityPullY = bullet.y + (bullet.vy||0)*2;
  }
}

function predictPos(tx,ty,tvx,tvy,sx,sy,spd) {
  if(spd<=0)return{x:tx,y:ty};
  let px=tx,py=ty;
  for(let i=0;i<4;i++){const dist=Math.hypot(px-sx,py-sy);if(dist<1)break;const t=dist/spd;px=tx+tvx*t;py=ty+tvy*t;}
  return{x:px,y:py};
}

function rayHitsRect(ox,oy,cos,sin,obj) {
  const ex=obj.x+obj.w/2,ey=obj.y+obj.h/2,dx=ex-ox,dy=ey-oy,t=dx*cos+dy*sin;
  if(t<0)return false;
  return(ex-(ox+cos*t))**2+(ey-(oy+sin*t))**2<=(Math.max(obj.w,obj.h)*0.5)**2;
}

function rayEndpoint(ox,oy,cos,sin) {
  let tMax=99999;
  const _bw=worldBoundW(),_bh=worldBoundH();
  if(cos>0)tMax=Math.min(tMax,(_bw-ox)/cos);if(cos<0)tMax=Math.min(tMax,-ox/cos);
  if(sin>0)tMax=Math.min(tMax,(_bh-oy)/sin);if(sin<0)tMax=Math.min(tMax,-oy/sin);
  return{x:ox+cos*tMax,y:oy+sin*tMax};
}

// ============================================================
// FIRE BULLETS
// ============================================================
const RAILGUN_CHARGE_FRAMES = 30;

function fireRailgun(origin,wStats,angle,isPlayer) {
  if(!wStats)return;
  const bx=origin.x+origin.w/2, by=origin.y+origin.h/2;
  const col=isPlayer?wStats.playerColor:wStats.enemyColor;
  const base={category:wStats.category,weaponSize:wStats.size,penetration:wStats.penetration,_wKey:wStats._key||wStats.key,color:col};
  const cos=Math.cos(angle),sin=Math.sin(angle);
  const ep=rayEndpoint(bx,by,cos,sin);
  if(isPlayer){
    enemies.forEach(e=>{
      if(!rayHitsRect(bx,by,cos,sin,e))return;
      spawnRailgunEffect(e.x+e.w/2,e.y+e.h/2,wStats.size);
      applyDamage(e,{...base,damage:wStats.damage});
      playHitSound("ballistic");
      if(e.hp<=0){
        killEnemy(e,"missile");
        if(e.isShadowComet) checkShadowCometDefeat();
        if(e.isShadowVengance) checkShadowVenganceDefeat();
      }
    });
    enemies=enemies.filter(e=>!e.dead);
    playSound("shoot_railgun",{volume:0.8});
  }
  beamFlashes.push({x1:bx,y1:by,x2:ep.x,y2:ep.y,life:12,maxLife:12,color:isPlayer?"#88ddff":"#ffff88"});
}

function fireBullets(origin,wStats,angle,isPlayer) {
  if(!wStats)return[];
  const bx=origin.x+origin.w/2, by=origin.y+origin.h/2;
  const col=isPlayer?wStats.playerColor:wStats.enemyColor;
  const base={category:wStats.category,weaponSize:wStats.size,penetration:wStats.penetration,_wKey:wStats._key||wStats.key,
              color:col, critChance:wStats.critChance, critMult:wStats.critMult,
              staggerOnHit:wStats.staggerOnHit, staggerDur:wStats.staggerDur,
              chainHops:wStats.chainHops, chainRange:wStats.chainRange, chainDmgMult:wStats.chainDmgMult,
              shadowPhaseChance:wStats.shadowPhaseChance, shadowTrail:wStats.shadowTrail,
              gravityPull:wStats.gravityPull, gravityPullDur:wStats.gravityPullDur,
              vortexPull:wStats.vortexPull, vortexPullDur:wStats.vortexPullDur,
              shieldBypassChance:wStats.shieldBypassChance, corrosionDPS:wStats.corrosionDPS };
  const ssm=isPlayer?Math.max(0.65,1-(wStats.size-1)*0.035):Math.max(0.28,1-(wStats.size-1)*0.08);
  const scaledSpeed=wStats.speed*ssm;
  const dmgScale=(!isPlayer&&(wStats.category==="ballistic"||wStats.category==="lc_ballistic"))?0.5:1.0;
  const inaccuracy=isPlayer?0:getEnemyInaccuracySpread();
  if (isPlayer && typeof recordShotFired === "function") recordShotFired(wStats.category);
  if(wStats.hitscan){
    if(!isPlayer){ const cos=Math.cos(angle),sin=Math.sin(angle); const ep=rayEndpoint(bx,by,cos,sin); beamFlashes.push({x1:bx,y1:by,x2:ep.x,y2:ep.y,life:12,maxLife:12,color:col||"#ffff88"}); }
    return[];
  }
  if(isPlayer){ playShootSound(wStats.category,true); FX.muzzle(origin, angle, wStats); }
  if (wStats.novaFan) {
    const shots = wStats.fanShots || 3;
    return Array.from({length:shots}, (_,i) => {
      const spread = wStats.spread || 0.07;
      const a = angle + (i - Math.floor(shots/2)) * spread + (Math.random()-0.5)*0.02;
      return {...base, x:bx, y:by, vx:Math.cos(a)*scaledSpeed, vy:Math.sin(a)*scaledSpeed, w:wStats.w, h:wStats.h, damage:wStats.damage*dmgScale, maxRange:GAME_W*0.9, distTraveled:0};
    });
  }
  if (wStats.voidSelfDmg && isPlayer) {
    if (player.shields > 0) player.shields = 0;
    if (capitalShipObj && !capitalDestroyed) capitalShipObj.shields = Math.max(0, (capitalShipObj.shields||0) - wStats.damage*0.5);
  }
  if(wStats.scattergun){
    const maxRange=GAME_W*(wStats.rangeFraction||0.22);
    return Array.from({length:wStats.pellets||5},()=>{
      const a=angle+(Math.random()-0.5)*(wStats.spread+inaccuracy);
      return{...base,x:bx,y:by,vx:Math.cos(a)*scaledSpeed,vy:Math.sin(a)*scaledSpeed,w:wStats.w,h:wStats.h,damage:wStats.damage*dmgScale,maxRange,distTraveled:0,piercing:true};
    });
  }
  const a=angle+(Math.random()-0.5)*((wStats.spread||0)+inaccuracy);
  const bullet = {...base,x:bx,y:by,vx:Math.cos(a)*scaledSpeed,vy:Math.sin(a)*scaledSpeed,w:wStats.w,h:wStats.h,damage:wStats.damage*dmgScale};
  if (wStats.aoeRadius) { bullet.aoeRadius = wStats.aoeRadius; bullet.voidSelfDmg = wStats.voidSelfDmg; }
  return [bullet];
}

function fireDoubleShot(origin,wStats,angle,isPlayer) {
  if(!wStats)return[];
  const cx=origin.x+origin.w/2,cy=origin.y+origin.h/2;
  const px=Math.cos(angle+Math.PI/2),py=Math.sin(angle+Math.PI/2);
  const results=[];
  for(const s of[-1,1])results.push(...fireBullets({x:cx+px*12*s-origin.w/2,y:cy+py*12*s-origin.h/2,w:origin.w,h:origin.h},wStats,angle,isPlayer));
  return results;
}

// ============================================================
// AIM ARROW + RAILGUN CHARGE VISUALS
// ============================================================
// ── Single source of truth for enemy death (Arena V2 prerequisite) ──
// Death was duplicated in 5 places; two of them (splash kill, missile kill) never
// called recordKill, which is why Shadow Comet / Shadow Vengeance achievements
// never fired -- those bosses are usually finished by splash or a missile.
// ── Arena V2 §3: debris ───────────────────────────────────────
// Destructible cover made from what you killed. Capped by AREA (not count) so a
// few Dominion kills can't bury a 420px-tall phone screen.
const DEBRIS_AREA_FRAC   = 0.08;   // 8% of the field
const DEBRIS_MIN_GAP     = 60;     // keep lanes open
const DEBRIS_PLAYER_CLR  = 80;     // never box the player in
const DEBRIS_LIFETIME    = 1800;   // 30s, then fades
let debris = [];
let _debrisArea = 0;

function debrisDropChance(size){
  if(size >= 7) return 1.00;
  if(size >= 4) return 0.45;
  if(size >= 2) return 0.25;
  return 0.12;
}

function spawnDebris(e){
  const size = (ENEMIES[e.type]?.size) || e.size || 1;
  if(Math.random() >= debrisDropChance(size)) return;
  const parentW = (40 + size*16) * (typeof SIZE_SCALE!=="undefined"?SIZE_SCALE:1);
  const w = Math.round(parentW * (0.35 + Math.random()*0.35));
  const h = Math.round(w * (0.70 + Math.random()*0.30));
  if(w < 6 || h < 6) return;
  const cx = e.x + e.w/2, cy = e.y + e.h/2;
  const x = Math.max(0, Math.min(worldBoundW() - w, cx - w/2));
  const y = Math.max(0, Math.min(worldBoundH() - h, cy - h/2));
  // spacing rules
  const pcx = player.x + player.w/2, pcy = player.y + player.h/2;
  if(Math.hypot(x + w/2 - pcx, y + h/2 - pcy) < DEBRIS_PLAYER_CLR) return;
  for(const d of debris){
    if(d.dead) continue;
    if(Math.hypot(x + w/2 - (d.x + d.w/2), y + h/2 - (d.y + d.h/2)) < DEBRIS_MIN_GAP) return;
  }
  const area = w*h;
  const cap = DEBRIS_AREA_FRAC * GAME_W * GAME_H;
  while(_debrisArea + area > cap && debris.length){
    const old = debris.shift();
    if(old && !old.dead){ _debrisArea -= old.w*old.h; }
  }
  if(_debrisArea + area > cap) return;
  // HP scales with area so bigger wrecks are genuinely tougher, +/-25% so the bet is real
  const hp = Math.round(area * 0.9 * (0.75 + Math.random()*0.5));
  debris.push({ x, y, w, h, hp, maxHp: hp, life: DEBRIS_LIFETIME, dead:false,
                color: e.color || "#889", rot:(Math.random()-0.5)*0.6 });
  _debrisArea += area;
}

function updateDebris(){
  for(const d of debris){
    if(d.dead) continue;
    if(d.vx||d.vy) SH.step(d);
    d.life--;
    if(d.life <= 0 || d.hp <= 0){ d.dead = true; _debrisArea -= d.w*d.h; }
  }
  if(debris.some(d=>d.dead)) debris = debris.filter(d=>!d.dead);
  if(_debrisArea < 0) _debrisArea = 0;
}

// Hitscan, beams and nukes punch through: heavies need counterplay to turtling.
function debrisBlocks(b){
  if(!b) return false;
  if(b.hitscan || b.missile || b.aoeRadius) return false;
  return true;
}

function debrisCollide(list){
  for(const b of list){
    if(b.dead || b.visualOnly || b._noHit || !debrisBlocks(b)) continue;
    for(const d of debris){
      if(d.dead || d.ghost) continue;   // a wreck still flying off a modular ship is no cover yet
      if(b.x < d.x + d.w && b.x + (b.w||2) > d.x && b.y < d.y + d.h && b.y + (b.h||2) > d.y){
        d.hp -= (b.damage || 10);
        spawnHitEffect(b.x + (b.w||2)/2, b.y + (b.h||2)/2, b);
        b.dead = true;
        if(d.hp <= 0){ d.dead = true; _debrisArea -= d.w*d.h;
          const sf = ml("scrapfeed");
          if(sf){ let heal = player.maxHp*0.04*sf;
            if(ml("vulture") && player.hp < player.maxHp*0.5) heal *= 3;
            player.hp = Math.min(player.maxHp, player.hp + heal); } }
        break;
      }
    }
  }
}

// Ships collide with wrecks - this is what makes cover positional.
function debrisPush(obj){
  if(!obj || obj.dead) return;
  for(const d of debris){
    if(d.dead || d.ghost) continue;
    if(obj.x < d.x + d.w && obj.x + obj.w > d.x && obj.y < d.y + d.h && obj.y + obj.h > d.y){
      const ox = (obj.x + obj.w/2) - (d.x + d.w/2);
      const oy = (obj.y + obj.h/2) - (d.y + d.h/2);
      const px = (obj.w + d.w)/2 - Math.abs(ox);
      const py = (obj.h + d.h)/2 - Math.abs(oy);
      if(window.gameMode === "story" && obj !== player && obj.w * obj.h > d.w * d.h * 3){ const k = 0.12; d.x -= Math.sign(ox || 1) * px * k; d.y -= Math.sign(oy || 1) * py * k; continue; }   // a big ship shoves scrap out of the way, scrap does not stop it
      if(px < py){ obj.x += Math.sign(ox)*px; obj.vx = (obj.vx||0)*-0.25; }
      else       { obj.y += Math.sign(oy)*py; obj.vy = (obj.vy||0)*-0.25; }
    }
  }
}

// the same picture, all black: a burnt wreck gets darker, not the box around it
const _dark = new WeakMap();
function _darkOf(cv) { let d = _dark.get(cv); if (d) return d; d = document.createElement("canvas"); d.width = Math.max(1, cv.width >> 1); d.height = Math.max(1, cv.height >> 1); const c = d.getContext("2d"); c.drawImage(cv, 0, 0, d.width, d.height); c.globalCompositeOperation = "source-in"; c.fillStyle = "#000"; c.fillRect(0, 0, d.width, d.height); _dark.set(cv, d); return d; }
function drawDebris(){
  for(const d of debris){
    if(d.dead) continue;
    const fade = d.life < 20 ? d.life/20 : 1;
    const hpF  = Math.max(0, d.hp / d.maxHp);
    ctx.save();
    ctx.globalAlpha = 0.85 * fade;
    ctx.translate(d.x + d.w/2, d.y + d.h/2); ctx.rotate(d.rot);
    if(d.art){ ctx.globalAlpha = fade; ctx.drawImage(d.art.cv, -d.art.w/2, -d.art.h/2, d.art.w, d.art.h); if (hpF < 0.95) { ctx.globalAlpha = 0.45 * (1 - hpF) * fade; ctx.drawImage(_darkOf(d.art.cv), -d.art.w/2, -d.art.h/2, d.art.w, d.art.h); } ctx.restore(); continue; }
    ctx.fillStyle = "rgba(46,50,60," + (0.75 + 0.2*hpF) + ")";
    ctx.fillRect(-d.w/2, -d.h/2, d.w, d.h);
    ctx.strokeStyle = d.color; ctx.globalAlpha = (0.25 + 0.5*hpF) * fade; ctx.lineWidth = 2;
    ctx.strokeRect(-d.w/2, -d.h/2, d.w, d.h);
    // cracks as it takes damage
    if(hpF < 0.66){
      ctx.globalAlpha = 0.35*fade; ctx.lineWidth = 1; ctx.strokeStyle = "#000";
      ctx.beginPath(); ctx.moveTo(-d.w/2, -d.h/4); ctx.lineTo(d.w/4, d.h/2); ctx.stroke();
      if(hpF < 0.33){ ctx.beginPath(); ctx.moveTo(d.w/2, -d.h/3); ctx.lineTo(-d.w/4, d.h/2); ctx.stroke(); }
    }
    ctx.restore();
  }
}

function killEnemy(e, source){
  if(!e || e.dead) return false;
  e.dead = true;
  if(window.gameMode==="story") ST.onKill(e);
  if(window.gameMode==="story") LOOK.explode(e.x+e.w/2,e.y+e.h/2,e.w,e.vx,e.vy); else spawnDeathEffect(e);
  addShake(2 + Math.min(9, ((ENEMIES[e.type]?.size)||1) * 1.2));
  FX.onKill(e);
  if(window.gameMode!=="story") spawnGeoBurst(e.x+e.w/2, e.y+e.h/2, e.color || "#ff66aa", (ENEMIES[e.type]?.size)||1);
  playExplosion(ENEMIES[e.type]?.size || 2);
  money += (e.score || 0);
  window.waveCreditsEarned = (window.waveCreditsEarned||0) + (e.score||0);
  window.runCreditsEarned  = (window.runCreditsEarned ||0) + (e.score||0);
  window.recordCreditsEarned?.(e.score || 0);
  window.recordKill?.(e);
  try { affixOnDeath(e); } catch(err) {}
  try { if(ml("martyr") && player.hp < player.maxHp*0.40) player.hp = Math.min(player.maxHp, player.hp + player.maxHp*0.06*ml("martyr")); } catch(err) {}
  try { if(e.affix && typeof noteAffixKill==="function") noteAffixKill(); } catch(err) {}
  try { if(!(e.kit && KIT.shatter(e))) spawnDebris(e); } catch(err) {}
  try {
    if(typeof descentActive!=="undefined" && descentActive){
      if(!e._hasFired) alertAdd(ALERT_SILENT_KILL);
      const sz=(ENEMIES[e.type]?.size)||1;
      const cxs=e.x+e.w/2, cys=e.y+e.h/2;
      if(sz>=6 || e.isHunter) spawnSalvage(cxs,cys,"core");
      if(sz>=4) spawnSalvage(cxs,cys,"hulk");
      else for(let i=0;i<1+Math.floor(Math.random()*2);i++)
        spawnSalvage(cxs+(Math.random()-0.5)*40, cys+(Math.random()-0.5)*40, "scrapfield");
      if(e.isHunter) hunterLevelsAlive=0;
    }
  } catch(err) {}
  return true;
}

// ── Arena V2 §2: heat / overheat ──────────────────────────────
// Heat is something you STEER TOWARD, not away from. 70-99 grants a category
// bonus; 100 locks the gun out and risks breaking it.
function initHeat(obj){
  obj.heat = 0; obj._heatCoolDelay = 0; obj.heatLockout = 0;
  obj.gunBroken = 0; obj._redlineSecs = 0; obj._redlineAcc = 0;
}
function heatState(obj){
  if(obj.gunBroken > 0) return "broken";
  if(obj.heatLockout > 0) return "lockout";
  if(obj.heat >= HEAT_REDLINE_START) return "redline";
  return "cold";
}
function canFireHeat(obj){
  return !(obj.heatLockout > 0 || obj.gunBroken > 0);
}
function addHeat(obj, wStats){
  if(!weaponUsesHeat(wStats)) return;
  const bonus = HEAT_REDLINE_BONUS[wStats.category] || {};
  const mult = (obj.heat >= HEAT_REDLINE_START && bonus.heat) ? bonus.heat : 1;
  const _tl = (typeof ml==="function") ? 1 + 0.40*ml("thermal_lance") : 1;
  obj.heat = Math.min(100, obj.heat + heatPerShot(wStats) * mult * _tl);
  obj._heatCoolDelay = HEAT_COOL_DELAY;
  if(obj.heat >= 100 && obj.heatLockout <= 0){
    obj.heatLockout = HEAT_LOCKOUT_FRAMES;
    if(typeof showSpecialToast === "function") showSpecialToast("WEAPON OVERHEATED");
    FX.overheat(obj);
  }
}
function updateHeat(obj){
  if(obj.heat === undefined) initHeat(obj);
  if(obj.gunBroken > 0){
    obj.gunBroken--;
    if(obj.gunBroken === 0 && typeof showSpecialToast === "function") showSpecialToast("WEAPON REPAIRED");
  }
  if(obj.heatLockout > 0){
    obj.heatLockout--;
    // Break roll is PER SECOND, not per frame: a per-frame roll would make
    // break rate depend on the device refresh rate (60/90/120Hz).
    obj._redlineAcc = (obj._redlineAcc || 0) + 1;
    if(obj._redlineAcc >= 60){
      obj._redlineAcc = 0; obj._redlineSecs = (obj._redlineSecs || 0) + 1;
      const chance = Math.min(0.40, 0.15 + 0.05 * obj._redlineSecs);
      if(Math.random() < chance && obj.gunBroken <= 0){
        obj.gunBroken = HEAT_REPAIR_FRAMES;
        if(typeof showSpecialToast === "function") showSpecialToast("WEAPON DAMAGED - REPAIRING");
        FX.gunBroken(obj);
      }
    }
    if(obj.heatLockout === 0){ obj.heat = 0; obj._redlineSecs = 0; obj._redlineAcc = 0; }
    return;
  }
  if(obj._heatCoolDelay > 0){ obj._heatCoolDelay--; return; }
  if(obj.heat > 0) obj.heat = Math.max(0, obj.heat - HEAT_COOL_PER_FRAME);
}
// Apply the redline bonus and the broken-gun penalty to an outgoing volley.
function applyHeatModifiers(obj, bullets, wStats){
  if(!bullets || !bullets.length) return bullets;
  if(obj.gunBroken > 0) bullets.forEach(b => { b.damage = (b.damage||0) * HEAT_BROKEN_DMG; });
  if(!weaponUsesHeat(wStats)) return bullets;
  if(obj.heat >= HEAT_REDLINE_START){
    const bonus = HEAT_REDLINE_BONUS[wStats.category] || {};
    bullets.forEach(b => {
      if(bonus.dmg) b.damage = (b.damage||0) * bonus.dmg;
      if(bonus.pen) b.penetration = (b.penetration||0) + bonus.pen;
      if(bonus.dot) b.corrosionDPS = (b.corrosionDPS||0.18) * bonus.dot;
      b._redline = true;
    });
  }
  return bullets;
}
function drawHeatBar(){
  if(player.heat === undefined) return;
  if(!weaponUsesHeat(player.weaponStats) && player.gunBroken <= 0) return;
  const w = 150, h = 8, x = GAME_W/2 - w/2, y = GAME_H - 26;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(x-1, y-1, w+2, h+2);
  const f = Math.max(0, Math.min(1, player.heat/100));
  const st = heatState(player);
  let col = "#3399ff";
  if(st === "redline") col = "#ffaa22";
  if(st === "lockout") col = "#ff3322";
  if(st === "broken")  col = "#883333";
  ctx.fillStyle = col; ctx.fillRect(x, y, w*f, h);
  // redline threshold marker
  ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x + w*HEAT_REDLINE_START/100, y-2);
  ctx.lineTo(x + w*HEAT_REDLINE_START/100, y+h+2); ctx.stroke();
  ctx.font = "bold 9px monospace"; ctx.textAlign = "center";
  if(st === "broken"){ ctx.fillStyle = "#ff6666"; ctx.fillText("WEAPON DAMAGED " + Math.ceil(player.gunBroken/60) + "s", GAME_W/2, y-4); }
  else if(st === "lockout"){ ctx.fillStyle = "#ff5544"; ctx.fillText("OVERHEATED", GAME_W/2, y-4); }
  else if(st === "redline"){ ctx.fillStyle = "#ffcc55"; ctx.fillText("REDLINE", GAME_W/2, y-4); }
  ctx.textAlign = "left";
  ctx.restore();
}

// ── Arena V2 §6: enemy affixes ────────────────────────────────
// Aura is a STEADY outline; the telegraph (§1) is a pulse. Never confuse them.
// Affixes must be visible BEFORE the player commits, so they are applied at
// spawn and rendered from the first frame - never revealed on approach.
function affixChanceForWave(wave){
  if(wave < AFFIX_START_WAVE) return 0;
  return Math.min(AFFIX_MAX_CHANCE, AFFIX_BASE_CHANCE + AFFIX_PER_WAVE * (wave - AFFIX_START_WAVE));
}
function applyAffix(e, wave){
  if(!e || e.isShadowComet || e.isShadowVengeance || e.isBoss) return;
  if(Math.random() >= affixChanceForWave(wave)) return;
  const key = AFFIX_ORDER[Math.floor(Math.random()*AFFIX_ORDER.length)];
  e.affix = key; e.affixStripped = 0;
  if(key === "shielded"){
    e.maxShields *= 2; e.shields = e.maxShields;
    if(typeof initShieldFaces === "function") initShieldFaces(e);
    e._shieldRegenMult = 0.5;
  } else if(key === "swift"){
    e.speed = (e.speed||1) * 1.5; e.maxSpeed = (e.maxSpeed||e.speed) * 1.5;
    e.maxHp = Math.max(1, Math.round(e.maxHp * 0.7)); e.hp = e.maxHp;
  }
  // volatile / warded / linked act at damage or death time
}
function affixActive(e){ return e.affix && !(e.affixStripped > 0); }

function affixDamageMult(target, bullet){
  if(!affixActive(target)) return 1;
  if(target.affix === "warded"){
    // 60% reduction from the FRONT face only, so flanking is the counter.
    if(typeof getHitFace === "function" && getHitFace(bullet, target) === "front") return 0.4;
  }
  return 1;
}
function affixOnDamage(target, bullet, dealt){
  if(!affixActive(target)) return;
  if(target.affix === "linked" && dealt > 0 && !bullet._linkedSpread){
    for(const o of enemies){
      if(o === target || o.dead || o.affix !== "linked" || o.affixStripped > 0) continue;
      o.hp -= dealt * 0.35;
      if(o.hp <= 0) killEnemy(o, "linked");
    }
  }
}
function affixOnDeath(e){
  if(!e.affix) return;
  const mult = (e.affix === "volatile") ? 2.0 : (e.affix === "linked" ? 1.5 : 1.0);
  if(mult > 1){ const extra = Math.round((e.score||0) * (mult-1)); money += extra; window.recordCreditsEarned?.(extra); }
  if(e.affix === "volatile" && !(e.affixStripped > 0)){
    const cx = e.x + e.w/2, cy = e.y + e.h/2;
    const dmg = (e.maxHp || 100) * VOLATILE_HP_FRAC;
    nukeRings.push({ x:cx, y:cy, r:8, maxR:VOLATILE_RADIUS, life:26, maxLife:26, color:"#ff5522" });
    const hit = (o)=>{ if(!o||o.dead) return;
      const d = Math.hypot(o.x+o.w/2-cx, o.y+o.h/2-cy);
      if(d < VOLATILE_RADIUS) applyDamage(o, { damage: dmg*(1-d/VOLATILE_RADIUS), category:"ballistic",
        weaponSize:4, penetration:2, x:cx, y:cy, w:2, h:2, _affixBlast:true });
    };
    hit(player); allies.forEach(hit);
  }
  if(e.affix === "swift" && typeof spawnDebris === "function") { try { spawnDebris(e); } catch(err) {} }
}
function drawAffixAuras(){
  for(const e of enemies){
    if(e.dead || !e.affix) continue;
    const def = AFFIXES[e.affix]; if(!def) continue;
    const stripped = e.affixStripped > 0;
    const cx = e.x + e.w/2, cy = e.y + e.h/2, r = Math.max(e.w,e.h)*0.62 + 3;
    ctx.save();
    ctx.globalAlpha = stripped ? 0.20 : 0.75;
    ctx.strokeStyle = def.color; ctx.lineWidth = 3;
    if(stripped) ctx.setLineDash([3,5]);
    if(_shadowsEnabled){ ctx.shadowColor = def.color; ctx.shadowBlur = stripped ? 2 : 7; }
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.stroke();
    ctx.restore();
  }
}
function tickAffixes(){
  for(const e of enemies){ if(e.affixStripped > 0) e.affixStripped--; }
}

// ── Arena V2 §5: active reload (ballistic only) ───────────────
// Timing, never gesture: both thumbs are committed (mobileJoy left, mobileAim
// right which also fires). One tap, 60f bar, 8f perfect window at 55%.
function initReload(obj, wStats){
  obj.magMax = (typeof magSizeFor === "function" && wStats && wStats.category === "ballistic")
    ? magSizeFor(wStats) : 0;
  obj.mag = obj.magMax; obj.reloadTimer = 0; obj.reloadBar = 0;
  obj.reloadBuff = 0; obj._reloadTapped = false;
}
function usesReload(obj){ return obj.magMax > 0; }
function startReload(obj){
  if(obj.reloadTimer > 0) return;
  obj.reloadTimer = RELOAD_FULL_FRAMES; obj.reloadBar = 0; obj._reloadTapped = false;
  obj._reloadGrace = RELOAD_GRACE_FRAMES;   // 1s to see the prompt before taps count
  obj._reloadDir = 1;
  if(typeof showSpecialToast === "function") showSpecialToast("AMMO EMPTY - RELOAD!");
}
function _hitReloadBtn(){ return false; }   // superseded by the DOM button
function reloadTappable(obj){
  return obj.reloadTimer > 0 && (obj._reloadGrace || 0) <= 0 && !obj._reloadTapped;
}
function tapReload(obj){
  if(!reloadTappable(obj)) return;
  obj._reloadTapped = true;
  const p = obj.reloadBar;
  if(p >= RELOAD_PERFECT_START && p <= RELOAD_PERFECT_END){
    obj.reloadTimer = 0; obj.mag = obj.magMax; obj.reloadBuff = RELOAD_BUFF_FRAMES;
    if(typeof showSpecialToast === "function") showSpecialToast("PERFECT RELOAD");
  } else if(p >= RELOAD_GOOD_START && p <= RELOAD_GOOD_END){
    obj.reloadTimer = RELOAD_GOOD_FRAMES;
  }
}
function updateReload(obj){
  if(obj.reloadBuff > 0) obj.reloadBuff--;
  if(obj.reloadTimer <= 0) return;
  if(obj._reloadGrace > 0) obj._reloadGrace--;
  // Bar BOUNCES back and forth instead of sweeping once, so a mistimed tap
  // costs you the window rather than being unavoidable.
  if(obj._reloadDir === undefined) obj._reloadDir = 1;
  obj.reloadBar += obj._reloadDir;
  if(obj.reloadBar >= RELOAD_BAR_FRAMES){ obj.reloadBar = RELOAD_BAR_FRAMES; obj._reloadDir = -1; }
  if(obj.reloadBar <= 0){ obj.reloadBar = 0; obj._reloadDir = 1; }
  obj.reloadTimer--;
  if(obj.reloadTimer <= 0){
    obj.mag = obj.magMax; obj.reloadBar = 0; obj._reloadTapped = false; obj._reloadDir = 1;
    obj._reloadGrace = 0;
    if(typeof showSpecialToast === "function") showSpecialToast("RELOADED");
  }
}
// Drawn above the aim controls so it never overlaps the fire area.
function syncReloadButton(){
  const b = window._reloadBtnEl; if(!b) return;
  const on = usesReload(player) && player.reloadTimer > 0;
  b.style.display = on ? "block" : "none";
  if(!on) return;
  const grace = (player._reloadGrace || 0) > 0 || player._reloadTapped;
  b.style.opacity = grace ? "0.35" : "1";
  b.style.borderColor = grace ? "#666" : "#ffbe3c";
  b.style.color = grace ? "#888" : "#ffdd55";
  b.textContent = grace ? (player._reloadTapped ? "RELOADING" : "WAIT...") : "RELOAD";
}
function drawReloadBar(){
  syncReloadButton();
  if(!usesReload(player) || player.reloadTimer <= 0) return;
  const w = 190, h = 12;
  const x = GAME_W/2 - w/2;
  const y = IS_MOBILE ? (GAME_H - 210) : (GAME_H - 120);
  const grace = (player._reloadGrace || 0) > 0;
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = "rgba(0,0,0,0.62)";
  ctx.fillRect(x-6, y-22, w+12, h+52);
  ctx.strokeStyle = grace ? "rgba(140,140,150,0.7)" : "rgba(255,200,70,0.85)";
  ctx.lineWidth = 2; ctx.strokeRect(x-6, y-22, w+12, h+52);
  ctx.font = "bold 11px monospace"; ctx.textAlign = "center";
  ctx.fillStyle = grace ? "#999" : "#ffdd55";
  ctx.fillText(grace ? "GET READY..." : (IS_MOBILE ? "TAP TO RELOAD" : "PRESS V TO RELOAD"), GAME_W/2, y-8);
  // zones
  ctx.fillStyle = "rgba(20,24,30,0.9)"; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "rgba(90,190,90,0.40)";
  ctx.fillRect(x + w*RELOAD_GOOD_START/RELOAD_BAR_FRAMES, y,
               w*(RELOAD_GOOD_END-RELOAD_GOOD_START)/RELOAD_BAR_FRAMES, h);
  ctx.fillStyle = "rgba(255,220,60,0.9)";
  ctx.fillRect(x + w*RELOAD_PERFECT_START/RELOAD_BAR_FRAMES, y,
               w*(RELOAD_PERFECT_END-RELOAD_PERFECT_START)/RELOAD_BAR_FRAMES, h);
  // bouncing marker
  const p = Math.max(0, Math.min(1, player.reloadBar/RELOAD_BAR_FRAMES));
  ctx.fillStyle = "#fff"; ctx.fillRect(x + w*p - 1.5, y-4, 3, h+8);
  // the button
  const bw = 96, bh = 24, bx = GAME_W/2 - bw/2, by = y + h + 6;
  player._reloadBtnRect = null;   // hit-testing is on the DOM button now
  ctx.globalAlpha = grace ? 0.35 : 0.95;
  ctx.fillStyle = grace ? "rgba(70,70,80,0.8)" : "rgba(255,190,60,0.22)";
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = grace ? "#666" : "#ffbe3c"; ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, bw, bh);
  ctx.fillStyle = grace ? "#888" : "#ffdd55"; ctx.font = "bold 12px monospace";
  ctx.fillText(IS_MOBILE ? "RELOAD" : "[V] RELOAD", GAME_W/2, by + 16);
  ctx.textAlign = "left";
  ctx.restore();
}
// Ammo counter lives with the HUD text at the top, not over the play area.
function drawAmmoCounter(){
  if(!usesReload(player)) return;
  ctx.save();
  ctx.font = "bold 13px monospace"; ctx.textAlign = "left";
  const low = player.mag <= Math.max(1, Math.round(player.magMax*0.25));
  ctx.fillStyle = player.reloadBuff > 0 ? "#ffdd55" : (low ? "#ff6655" : "#8fa6c0");
  ctx.globalAlpha = 0.95;
  ctx.fillText("AMMO " + player.mag + "/" + player.magMax + (player.reloadBuff > 0 ? "  +20%" : ""), 14, 74);
  ctx.restore();
}

// ── Arena V2: Target Aim ──────────────────────────────────────
// Tap an enemy to lock on; the ship tracks it automatically. Error only appears
// when the player is moving fast or changing direction sharply, and stays small.
const TARGET_PICK_RADIUS = 90;
const TARGET_ERR_MAX     = 0.055;   // ~3.1 deg, ceiling
const TARGET_ERR_SPEED   = 0.020;   // from raw speed
const TARGET_ERR_JERK    = 0.075;   // from direction change (oscillating)
function pickAimTarget(wx, wy){
  let best = null, bestD = TARGET_PICK_RADIUS * TARGET_PICK_RADIUS;
  for(const e of enemies){
    if(e.dead) continue;
    const dx = (e.x + e.w/2) - wx, dy = (e.y + e.h/2) - wy, d2 = dx*dx + dy*dy;
    if(d2 < bestD){ bestD = d2; best = e; }
  }
  if(best) aimTarget = best;
  return !!best;
}
function updateTargetAim(){
  if(aimTarget && (aimTarget.dead || enemies.indexOf(aimTarget) === -1)) aimTarget = null;
  if(!aimTarget){
    // fall back to nearest so the ship is never aimless
    let best=null,bestD=Infinity;
    const pcx=player.x+player.w/2, pcy=player.y+player.h/2;
    for(const e of enemies){ if(e.dead) continue;
      const d=Math.hypot(e.x+e.w/2-pcx, e.y+e.h/2-pcy); if(d<bestD){bestD=d;best=e;} }
    aimTarget = best;
  }
  if(!aimTarget) return false;
  const pcx = player.x + player.w/2, pcy = player.y + player.h/2;
  const tx = aimTarget.x + aimTarget.w/2, ty = aimTarget.y + aimTarget.h/2;
  // lead the shot using the weapon's projectile speed
  const spd = (player.weaponStats && player.weaponStats.speed) || 10;
  const pred = (typeof predictPos === "function")
    ? predictPos(tx, ty, aimTarget.vx||0, aimTarget.vy||0, pcx, pcy, spd)
    : { x: tx, y: ty };
  // error: speed contributes a little, direction-change a lot, both tiny
  const sp = Math.hypot(player.vx||0, player.vy||0);
  const spN = Math.min(1, sp / Math.max(0.001, player.maxSpeed || 3));
  const jerk = Math.min(1, Math.hypot((player.vx||0)-(player._pvx||0), (player.vy||0)-(player._pvy||0)) / 1.2);
  player._pvx = player.vx || 0; player._pvy = player.vy || 0;
  const errTarget = Math.min(TARGET_ERR_MAX, spN*TARGET_ERR_SPEED + jerk*TARGET_ERR_JERK);
  _aimErr += ((Math.random()-0.5)*2*errTarget - _aimErr) * 0.12;   // smoothed, no jitter
  const ang = Math.atan2(pred.y - pcy, pred.x - pcx) + _aimErr;
  mouse.x = pcx + Math.cos(ang) * 600;
  mouse.y = pcy + Math.sin(ang) * 600;
  return true;
}
function drawTargetLock(){
  if(aimMode !== "target" || !aimTarget || aimTarget.dead) return;
  const cx = aimTarget.x + aimTarget.w/2, cy = aimTarget.y + aimTarget.h/2;
  const r = Math.max(aimTarget.w, aimTarget.h) * 0.75 + 6;
  ctx.save();
  ctx.strokeStyle = player.gimbalLocked ? "#ff4444" : "#44ff99";
  ctx.lineWidth = 2; ctx.globalAlpha = 0.9;
  if(_shadowsEnabled){ ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 8; }
  for(let i=0;i<4;i++){
    const a = i*Math.PI/2 + Math.PI/4;
    const sx = cx + Math.cos(a)*r, sy = cy + Math.sin(a)*r;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.lineTo(sx - Math.cos(a)*9, sy - Math.sin(a)*9); ctx.stroke();
  }
  ctx.globalAlpha = 0.35;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.stroke();
  ctx.restore();
}

function vendettaMult(){
  const f = Math.max(0, Math.min(1, player.hp / (player.maxHp || 1)));
  if(f >= VENDETTA_FLOOR) return 1;
  const t = (VENDETTA_FLOOR - f) / VENDETTA_FLOOR;
  return 1 + VENDETTA_MAX_BONUS * t;
}
// ── Dodge blink ───────────────────────────────────────────────
// A successful dodge should READ as a dodge: brief invulnerability, a short
// hop out of the line of fire, and a white flash marking where you were.
function _blinkClear(nx, ny){
  if(nx < 0 || ny < 0 || nx + player.w > worldBoundW() || ny + player.h > worldBoundH()) return false;
  const hit = (o)=> o && !o.dead && nx < o.x + o.w && nx + player.w > o.x
                             && ny < o.y + o.h && ny + player.h > o.y;
  for(const e of enemies) if(hit(e)) return false;
  for(const a of allies)  if(hit(a)) return false;
  if(typeof debris !== "undefined") for(const dd of debris) if(hit(dd)) return false;
  return true;
}
function doDodgeBlink(){
  player.dodgeIFrames = DODGE_IFRAMES;
  const ox = player.x, oy = player.y;
  for(let i = 0; i < DODGE_BLINK_TRIES; i++){
    const a = Math.random() * Math.PI * 2;
    const r = DODGE_BLINK_MIN + Math.random() * (DODGE_BLINK_MAX - DODGE_BLINK_MIN);
    const nx = ox + Math.cos(a) * r, ny = oy + Math.sin(a) * r;
    if(_blinkClear(nx, ny)){ player.x = nx; player.y = ny; break; }
  }
  FX.dodge(ox, oy, player.x, player.y);
  // white trail between the two positions
  const steps = 7;
  for(let i = 0; i <= steps; i++){
    const t = i/steps;
    _thrusterParticles.push({
      x: ox + (player.x-ox)*t + player.w/2, y: oy + (player.y-oy)*t + player.h/2,
      vx: (Math.random()-0.5)*0.8, vy: (Math.random()-0.5)*0.8,
      life: 16, maxLife: 16, color: "#ffffff", shape: "classic", size: 3 });
  }
  hitEffects.push({ x: ox + player.w/2, y: oy + player.h/2, life: 14, maxLife: 14,
                    color: "#ffffff", r: 6, maxR: 34, ring: true });
  if(typeof showSpecialToast === "function" && Math.random() < 0.12) showSpecialToast("DODGED");
}
function drawDodgeAura(){
  if(!player.dodgeIFrames || player.dodgeIFrames <= 0) return;
  const f = player.dodgeIFrames / DODGE_IFRAMES;
  const cx = player.x + player.w/2, cy = player.y + player.h/2;
  ctx.save();
  ctx.globalAlpha = 0.30 + 0.45*f;
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
  if(_shadowsEnabled){ ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 12*f; }
  ctx.beginPath(); ctx.arc(cx, cy, Math.max(player.w, player.h)*0.7 + 4, 0, Math.PI*2);
  ctx.stroke(); ctx.restore();
}

// ── Chunk 4: card mods applied to live systems ────────────────
function ml(k){ return (typeof modLevel==="function") ? modLevel(k) : 0; }
function applyRunMods(){
  if(typeof runMods === "undefined" || !player) return;
  // REDLINE
  if(ml("vent_bypass") && player.heat < 50) player.heat = 50;
  if(ml("coolant") && player._heatCoolDelay > 0) player._heatCoolDelay -= 1;
  // VENDETTA
  if(ml("lastbreath") && player.hp < player.maxHp*0.25) player.dodgeBase = Math.min(0.95,(player.dodgeBase||0)+0.40*ml("lastbreath"));
  // WOLFPACK
  const scr = ml("screen");
  player._screenDR = scr ? Math.min(0.30, 0.06*scr*allies.filter(a=>!a.dead).length) : 0;
  // SALVAGE
  const ic = ml("ironcurtain");
  if(ic){
    let near=0; const pcx=player.x+player.w/2, pcy=player.y+player.h/2;
    for(const d of debris){ if(!d.dead && Math.hypot(d.x+d.w/2-pcx, d.y+d.h/2-pcy) < 200) near++; }
    player._coverDR = Math.min(0.45, 0.15*ic*near);
  } else player._coverDR = 0;
}
function modOutgoingMult(){
  let m = 1;
  m *= 1 + 0.15*ml("thermal_lance");
  m *= CB.buffMult();
  if(ml("spite")) m *= 1 + (1 - player.hp/(player.maxHp||1))*0.5*ml("spite");
  if(ml("pyre") && player.hp < player.maxHp*0.40 && player.heat >= HEAT_REDLINE_START) m *= 2;
  return m;
}
function modIncomingMult(){
  return Math.max(0.2, 1 - (player._screenDR||0) - (player._coverDR||0));
}

// ── Chunk 4: distortion meter ─────────────────────────────────
// Distortion was chip damage (dmgMult 0.25) with an occasional stun. Now it is
// a SETUP weapon: charge a meter, then cash it in for a real window.
function distortCharge(target, bullet){
  if(!target || target === player) return;
  const key = bullet && bullet._wKey;
  let amt = (key && DISTORT_CHARGE[key]) || 0;
  if(!amt && bullet && bullet.category === "distortion") amt = 6;
  if(!amt) return;
  if(bullet && bullet._fusionCharge) amt *= bullet._fusionCharge;
  if(typeof ml === "function"){
    amt *= 1 + 0.5*ml("distamp");
    if(player.heat >= HEAT_REDLINE_START) amt *= 1.5;   // redline bonus
  }
  if(target._distResist > 0) amt *= DISTORT_RESIST_MULT;
  target.distort = (target.distort || 0) + amt;
  const thresh = DISTORT_MAX - (typeof ml === "function" ? 30*Math.min(1, ml("distthresh")) : 0);
  if(target.distort >= thresh && !(target._distStun > 0)) triggerDistort(target);
}
function triggerDistort(t){
  const size = (ENEMIES[t.type]?.size) || t.size || 2;
  t._distStun = distortStunFor(size);
  t.stunTimer = Math.max(t.stunTimer || 0, t._distStun);
  t.distort = 0;
  t._distResist = DISTORT_RESIST_FRAMES;
  if(t.affix) t.affixStripped = Math.max(t.affixStripped || 0, t._distStun);
  if(typeof ml === "function" && ml("chainsupp")){
    const cx=t.x+t.w/2, cy=t.y+t.h/2;
    for(const o of enemies){
      if(o===t||o.dead) continue;
      if(Math.hypot(o.x+o.w/2-cx, o.y+o.h/2-cy) < 180) o.distort = (o.distort||0) + 40*ml("chainsupp");
    }
  }
  if(typeof showSpecialToast === "function") showSpecialToast("DISTORTED");
}
function tickDistort(){
  for(const e of enemies){
    if(e.dead) continue;
    if(e._distStun > 0) e._distStun--;
    if(e._distResist > 0) e._distResist--;
    if(e.distort > 0 && !(e._distStun > 0)) e.distort = Math.max(0, e.distort - DISTORT_DRAIN);
  }
}
function isDistorted(e){ return e && e._distStun > 0; }
function drawDistortMeters(){
  for(const e of enemies){
    if(e.dead) continue;
    const stunned = e._distStun > 0;
    if(!stunned && !(e.distort > 1)) continue;
    const w = Math.max(22, e.w), x = e.x + e.w/2 - w/2, y = e.y - 9;
    ctx.save();
    if(stunned){
      ctx.globalAlpha = 0.9; ctx.fillStyle = "#cc88ff";
      ctx.fillRect(x, y, w * (e._distStun / distortStunFor((ENEMIES[e.type]?.size)||2)), 3);
      ctx.globalAlpha = 0.5; ctx.strokeStyle="#cc88ff"; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.arc(e.x+e.w/2, e.y+e.h/2, Math.max(e.w,e.h)*0.65, 0, Math.PI*2); ctx.stroke();
    } else {
      ctx.globalAlpha = 0.55; ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(x, y, w, 3);
      ctx.globalAlpha = 0.9; ctx.fillStyle = e._distResist > 0 ? "#775588" : "#cc88ff";
      ctx.fillRect(x, y, w * Math.min(1, e.distort / DISTORT_MAX), 3);
    }
    ctx.restore();
  }
}

function drawTelegraphs() {
  for(const e of enemies){
    if(e.dead || !e._tgActive || e._tgActive<=0) continue;
    const len=e._tgLenCache||TELEGRAPH_FRAMES;
    const elapsed=len-e._tgActive;
    let a;
    if(elapsed<TELEGRAPH_RAMP)          a=elapsed/TELEGRAPH_RAMP;          // ramp
    else if(e._tgActive<=TELEGRAPH_CUT) a=e._tgActive/TELEGRAPH_CUT;       // sharp cut
    else                                a=1;
    const cx=e.x+e.w/2, cy=e.y+e.h/2, r=Math.max(e.w,e.h)*0.72+6;
    const col=e.color||"#ff5555";
    ctx.save();
    ctx.globalAlpha=0.85*a; ctx.strokeStyle=col; ctx.lineWidth=2.5;
    if(_shadowsEnabled){ ctx.shadowColor=col; ctx.shadowBlur=10*a; }
    ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.stroke();
    ctx.globalAlpha=0.28*a; ctx.beginPath(); ctx.arc(cx,cy,r*(0.55+0.45*a),0,Math.PI*2);
    ctx.fillStyle=col; ctx.fill();
    ctx.restore();
  }
}

function drawAimCursor() {
  if(state!=="playing") return;
  if(window.gameMode==="story") return;   // Story Mode draws the crosshair in screen space (ST.drawHUD)
  if(aimMode==="stick") return;
  if(!aimCursor.initialised && !aimCursor.active) return;
  // drawn inside the camera transform, so add the camera back to keep it
  // pinned to the screen position the player set.
  const x=aimCursor.x, y=aimCursor.y;
  const live = aimCursor.active;
  ctx.save();
  ctx.globalAlpha = live?0.9:0.4;
  ctx.strokeStyle = player.gimbalLocked ? "#ff4444" : "#ffcc44";
  ctx.lineWidth=2; ctx.shadowColor=ctx.strokeStyle; ctx.shadowBlur=6;
  ctx.beginPath(); ctx.arc(x,y,11,0,Math.PI*2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x-18,y); ctx.lineTo(x-6,y); ctx.moveTo(x+6,y); ctx.lineTo(x+18,y);
  ctx.moveTo(x,y-18); ctx.lineTo(x,y-6); ctx.moveTo(x,y+6); ctx.lineTo(x,y+18);
  ctx.stroke();
  ctx.globalAlpha=live?0.5:0.2; ctx.beginPath(); ctx.arc(x,y,2.5,0,Math.PI*2);
  ctx.fillStyle=ctx.strokeStyle; ctx.fill();
  ctx.restore();
}

function drawAimArrow() {
  if(state!=="playing")return;
  const cx=player.x+player.w/2, cy=player.y+player.h/2;
  const hull=player.rotation, aim=(player.targetRotation!==undefined?player.targetRotation:hull);
  const cone=player.gimbalCone||0;
  const off=(typeof angleDelta==="function")?angleDelta(hull,aim):0;
  const locked=!!player.gimbalLocked;
  const isRailgun=player.weaponStats&&player.weaponStats.hitscan;

  const base=Math.max(player.w,player.h)*0.75;
  const SHORT=30, LONG=52;          // aim arrow sits just beyond the hull arrow

  // hull arrow keeps the existing railgun-charge tint
  let hullColor="#ffffff", hullAlpha=0.55;
  if(isRailgun){
    if(player.railgunCharging){ const ct=player.railgunCharge/RAILGUN_CHARGE_FRAMES;
      hullColor="rgb("+Math.floor(100+155*ct)+","+Math.floor(200-150*ct)+",255)"; hullAlpha=0.45+0.5*ct; }
    else hullColor="#44aaff";
  }
  const aimColor = locked ? "#ff4444" : "#ffcc44";

  function arrow(angle,len,head,color,alpha,width){
    const tx=cx+Math.cos(angle)*base,        ty=cy+Math.sin(angle)*base;
    const hx=cx+Math.cos(angle)*(base+len),  hy=cy+Math.sin(angle)*(base+len);
    ctx.save(); ctx.globalAlpha=alpha; ctx.strokeStyle=color; ctx.fillStyle=color;
    ctx.lineWidth=width; ctx.shadowColor=color; ctx.shadowBlur=6;
    ctx.beginPath(); ctx.moveTo(tx,ty); ctx.lineTo(hx,hy); ctx.stroke();
    ctx.translate(hx,hy); ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(-head,-head*0.42); ctx.lineTo(-head,head*0.42);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  // gimbal arc: only while the guns are actually working off-axis
  if(cone>0.001 && Math.abs(off)>0.02){
    ctx.save(); ctx.globalAlpha=0.13; ctx.fillStyle=locked?"#ff4444":aimColor;
    ctx.beginPath(); ctx.moveTo(cx,cy);
    ctx.arc(cx,cy,base+LONG,hull-cone,hull+cone); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // long arrow = where you are AIMING (guns follow this inside the cone)
  // short arrow = where the HULL is actually pointing (this is your shield facing)
  if(Math.abs(off)>0.04) arrow(aim,LONG,11,aimColor,locked?0.85:0.6,2);
  arrow(hull,SHORT,14,hullColor,hullAlpha,2.5);

  // specials have no gimbal: mark the gun as welded to the hull
  if(cone<=0.001){
    ctx.save(); ctx.globalAlpha=0.30; ctx.strokeStyle=hullColor; ctx.lineWidth=1;
    ctx.beginPath();
    ctx.moveTo(cx+Math.cos(hull)*(base+SHORT), cy+Math.sin(hull)*(base+SHORT));
    ctx.lineTo(cx+Math.cos(hull)*(base+LONG),  cy+Math.sin(hull)*(base+LONG));
    ctx.stroke(); ctx.restore();
  }
}

function drawRailgunCharge() {
  if(!player.railgunCharging||player.railgunCharge<=0)return;
  if(!player.weaponStats||!player.weaponStats.hitscan)return;
  const chargeT=player.railgunCharge/RAILGUN_CHARGE_FRAMES;
  const cx=player.x+player.w/2, cy=player.y+player.h/2;
  const frontDist=Math.max(player.w,player.h)*0.6;
  const bx=cx+Math.cos(player.rotation)*frontDist, by=cy+Math.sin(player.rotation)*frontDist;
  const maxRadius=18+(player.weaponSize||1)*3, r=maxRadius*chargeT;
  const pulse=0.8+0.2*Math.sin(Date.now()/40);
  ctx.save();
  ctx.globalAlpha=chargeT*0.4*pulse;
  const grad=ctx.createRadialGradient(bx,by,0,bx,by,r*2.5);
  grad.addColorStop(0,"rgba(100,200,255,0.8)"); grad.addColorStop(1,"rgba(100,200,255,0)");
  ctx.fillStyle=grad; ctx.beginPath();ctx.arc(bx,by,r*2.5,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=chargeT*pulse;
  const coreGrad=ctx.createRadialGradient(bx,by,0,bx,by,Math.max(0.5,r));
  coreGrad.addColorStop(0,"#ffffff"); coreGrad.addColorStop(0.3,"#aaddff"); coreGrad.addColorStop(1,"#0066ff");
  ctx.fillStyle=coreGrad; ctx.shadowColor="#00aaff"; ctx.shadowBlur=20*chargeT;
  ctx.beginPath();ctx.arc(bx,by,Math.max(0.5,r),0,Math.PI*2);ctx.fill();
  if(chargeT>0.6){
    const sparkCount=Math.floor(chargeT*6);
    ctx.globalAlpha=chargeT*0.8; ctx.strokeStyle="#ffffff"; ctx.lineWidth=1.5;
    for(let i=0;i<sparkCount;i++){
      const sa=((Date.now()/80)+i*(Math.PI*2/sparkCount))%(Math.PI*2);
      const sr=r*1.2+Math.sin(Date.now()/60+i)*r*0.5;
      ctx.beginPath(); ctx.moveTo(bx+Math.cos(sa)*r,by+Math.sin(sa)*r); ctx.lineTo(bx+Math.cos(sa)*sr,by+Math.sin(sa)*sr); ctx.stroke();
    }
  }
  ctx.restore();
}

// ============================================================
// SHIP SPECIALS + COMMAND PING
// ============================================================
function showSpecialToast(msg) {
  let t=document.getElementById("specialToast");
  if(!t){ t=document.createElement("div");t.id="specialToast"; t.style.cssText="position:fixed;top:22%;left:50%;transform:translateX(-50%) skewX(-8deg);background:rgba(8,14,28,0.86);color:#ffd9a0;font:bold 13px monospace;letter-spacing:1px;padding:6px 18px;border:0;border-left:3px solid #ffb04a;z-index:9999;pointer-events:none;transition:opacity 0.4s"; document.body.appendChild(t); }
  t.textContent=msg;t.style.opacity="1"; clearTimeout(t._t);t._t=setTimeout(()=>t.style.opacity="0",1800);
}

function spawnWaspAlly() {
  let bestShip="Sprite",bestPrice=-1;
  for(const sn of ALLY_SHIP_ORDER){ const av=(typeof allyInventory!=="undefined"?allyInventory[sn]||0:0)-(playerLoadout.allies.filter(a=>a&&a.ship===sn).length); const pr=ALLY_SHIP_DEFS[sn]?.price||0; if(av>0&&pr>=bestPrice){bestPrice=pr;bestShip=sn;} }
  const aDef=ALLY_SHIP_DEFS[bestShip]||ALLY_SHIP_DEFS.Sprite;
  const wStats=getWeaponStats("laser_repeater",aDef.weaponSize);
  allies.push({ type:bestShip, name:"[TEMP] "+bestShip, x:player.x-60,y:player.y, w:Math.round(aDef.w*SIZE_SCALE),h:Math.round(aDef.h*SIZE_SCALE), hp:aDef.hp,maxHp:aDef.hp,shields:aDef.shields,maxShields:aDef.shields, armor:100,maxArmor:100,armorType:aDef.armorType, img:getImage(aDef.image),color:"#ffdd88", shootTimer:10,vx:0,vy:0,rotation:0,spriteAngleOffset:Math.PI, weaponType:"laser_repeater",weaponSize:aDef.weaponSize,weaponStats:wStats, isAlly:true,dodge:0.25,speedMult:1.0, tempAlly:true,tempTimer:600 });
}

function spawnRetributionAllies() {
  const cometDef = ALLY_SHIP_DEFS.CometAlly || ALLY_SHIP_DEFS.Sprite;
  const vengDef  = ALLY_SHIP_DEFS.VenganceAlly || ALLY_SHIP_DEFS.Sprite;
  const cWStats = getWeaponStats("ballistic_cannon", 5);
  const vWStats = getWeaponStats("vengeance_cannon", 8);
  allies.push({ type:"Comet", name:"[RETRIB] Comet", x:player.x-60, y:player.y-50, w:Math.round(cometDef.w*SIZE_SCALE), h:Math.round(cometDef.h*SIZE_SCALE), hp:cometDef.hp*3, maxHp:cometDef.hp*3, shields:cometDef.shields*3, maxShields:cometDef.shields*3, armor:100, maxArmor:100, armorType:"light", img:getImage(cometDef.image), color:"#ff2200", shootTimer:5, vx:0, vy:0, rotation:0, spriteAngleOffset:Math.PI, weaponType:"ballistic_cannon", weaponSize:5, weaponStats:cWStats, isAlly:true, dodge:0.55, speedMult:1.5, retributionAlly:true, tempTimer:600 });
  allies.push({ type:"Vengeance", name:"[RETRIB] Vengeance", x:player.x-60, y:player.y+50, w:Math.round(vengDef.w*SIZE_SCALE), h:Math.round(vengDef.h*SIZE_SCALE), hp:vengDef.hp*3, maxHp:vengDef.hp*3, shields:vengDef.shields*3, maxShields:vengDef.shields*3, armor:100, maxArmor:100, armorType:"medium", img:getImage(vengDef.image), color:"#ff0044", shootTimer:8, vx:0, vy:0, rotation:0, spriteAngleOffset:Math.PI, weaponType:"vengeance_cannon", weaponSize:8, weaponStats:vWStats, isAlly:true, dodge:0.45, speedMult:1.3, retributionAlly:true, tempTimer:600 });
  player.retributionSpeedBuff = true;
}

// Would activateSpecial() do anything right now? The input buffer uses this to hold an early press.
function specialReady() {
  if(!player||state!=="playing") return false;
  const sp=typeof SHIP_SPECIALS!=="undefined"?SHIP_SPECIALS[currentShipName]:null; if(!sp) return true;   // nothing to wait for
  if(currentShipName==="Vengeance") return !!player.revengeActive || player.revengeCooldown<=0;
  if(currentShipName==="Dominion") return player.specialCooldown<=0 && !player.dominionOvercharged;
  return player.specialCooldown<=0 && !player.specialActive;
}
function activateSpecial() {
  if(!player||state!=="playing")return;
  const sp=typeof SHIP_SPECIALS!=="undefined"?SHIP_SPECIALS[currentShipName]:null; if(!sp)return;
  if (currentShipName === "Vengeance") {
    if (player.revengeActive) { player.revengeActive = false; player.specialActive = false; player.revengeCooldown = 300; showSpecialToast("Revenge Deactivated"); }
    else { if (player.revengeCooldown > 0) return; player.revengeActive = true; player.specialActive = true; showSpecialToast("REVENGE MODE"); }
    return;
  }
  if(player.specialCooldown>0||(player.specialActive&&currentShipName!=="Dominion"))return;
  if(currentShipName==="Dominion"){ if(player.dominionOvercharged)return; player.dominionOvercharged=true; player.specialCooldown=sp.cooldown; player.shootTimer=Math.max(player.shootTimer, 25); showSpecialToast("OVERCHARGE READY — fire to release"); return; }
  player.specialActive=true; player.specialTimer=sp.duration;
  switch(currentShipName){
    case"Starlight":break; case"Comet":break;
    case"Supernova":player.specialMissilesUsed=0;break;
    case"Prometheus":{const n=Math.max(1,Math.floor((player.missileRack||[]).length/4));player.specialSalvoTotal=n;player.specialSalvoCount=0;player.specialSalvoTimer=0;break;}
    case"Wasp":spawnWaspAlly();break;
    case"Leviathan":allies.forEach(a=>{a.vanguardActive=true;a.vanguardRPM=true;});break;
    case"Retribution":spawnRetributionAllies();break;
  }
  showSpecialToast("> "+sp.name);
}

function updateSpecial() {
  if (currentShipName === "Vengeance") {
    if (player.revengeCooldown > 0) player.revengeCooldown--;
    if (player.revengeActive) { player.hp -= 5/60; if (player.hp <= 1) { player.revengeActive = false; player.specialActive = false; player.revengeCooldown = 300; showSpecialToast("Revenge auto-deactivated!"); } }
    return;
  }
  if(player.specialCooldown>0)player.specialCooldown--;
  if(!player.specialActive)return;
  const sp=typeof SHIP_SPECIALS!=="undefined"?SHIP_SPECIALS[currentShipName]:null; if(!sp)return;
  player.specialTimer--;
  switch(currentShipName){
    case"Tempest":{ const heal=player.maxHp*0.0015; player.hp=Math.min(player.maxHp,player.hp+heal); allies.forEach(a=>{if(!a.tempAlly)a.hp=Math.min(a.maxHp,a.hp+a.maxHp*0.0015);}); break;}
    case"Prometheus":{
      player.specialSalvoTimer--;
      if(player.specialSalvoTimer<=0&&player.specialSalvoCount<player.specialSalvoTotal){
        const _rackEntry=player.missileRack&&player.missileRack.length>0?player.missileRack[0]:{kind:"standard",tier:player.missileType||2};
        const mKind=_rackEntry.kind||"standard", mTier=_rackEntry.tier||player.missileType||2;
        const mkDef=(typeof MISSILE_KINDS!=="undefined"&&MISSILE_KINDS[mKind])||{aoe:0,lockOn:true,friendly:false,corrosion:false,damageMult:1};
        const mt=MISSILE_TYPES[mTier]||MISSILE_TYPES[2]; const baseDmg=mt.damage*(mkDef.damageMult||1.0);
        let lockTarget=null;
        if(mkDef.lockOn&&enemies.length>0){ const pcx2=player.x+player.w/2,pcy2=player.y+player.h/2; const cos2=Math.cos(player.rotation),sin2=Math.sin(player.rotation); let bestScore=1e9; enemies.forEach(en=>{ const ex=en.x+en.w/2,ey=en.y+en.h/2; const dt=(ex-pcx2)*cos2+(ey-pcy2)*sin2; if(dt<0)return; const perp=Math.abs((ey-pcy2)*cos2-(ex-pcx2)*sin2); if(perp<bestScore){bestScore=perp;lockTarget=en;} }); }
        const aim=lockTarget?Math.atan2(lockTarget.y+lockTarget.h/2-player.y-player.h/2,lockTarget.x+lockTarget.w/2-player.x-player.w/2):player.rotation;
        if(mKind==="cluster"){ for(let ci=0;ci<4;ci++){ const a=aim+(ci-1.5)*0.18; playerBullets.push({x:player.x+player.w/2,y:player.y+player.h/2,vx:Math.cos(a)*mt.speed*1.2,vy:Math.sin(a)*mt.speed*1.2,w:10,h:5,damage:baseDmg*0.3,color:"#ffaa00",missile:true,category:"missile",weaponSize:4,lockTarget:lockTarget||null}); } }
        else { const aoe=mkDef.aoe||0; const mColor=mKind==="emp"?"#44ffcc":mKind==="nuke"?"#ff2200":mKind==="micro"?"#ffcc44":mt.color; playerBullets.push({x:player.x+player.w/2,y:player.y+player.h/2,vx:Math.cos(aim)*mt.speed,vy:Math.sin(aim)*mt.speed,w:mKind==="nuke"?28:mKind==="micro"?10:18,h:mKind==="nuke"?16:mKind==="micro"?5:8,damage:baseDmg,color:mColor,missile:true,category:"missile",weaponSize:mKind==="nuke"?8:6,missileKind:mKind,aoeRadius:aoe,corrosion:mkDef.corrosion,friendlyFire:mkDef.friendly,lockTarget:lockTarget||null}); }
        player.specialSalvoCount++; player.specialSalvoTimer=Math.ceil(sp.duration/Math.max(1,player.specialSalvoTotal));
      }
      break;}
  }
  if(player.specialTimer<=0){
    if(currentShipName==="Supernova"&&player.specialMissilesUsed===0){
      const fullRack=playerLoadout.missileRack||[]; const refillCount=Math.max(1,Math.ceil(fullRack.length*0.15)); const currentLen=player.missileRack.length;
      if(fullRack.length>0&&currentLen<fullRack.length){ const toAdd=fullRack.slice(currentLen,currentLen+refillCount); player.missileRack.push(...toAdd); player.missiles=player.missileRack.length; }
    }
    if(currentShipName==="Leviathan") allies.forEach(a=>{a.vanguardActive=false;a.vanguardRPM=false;});
    if(currentShipName==="Retribution"){ allies=allies.filter(a=>!a.retributionAlly); player.retributionSpeedBuff = false; }
    player.specialActive=false; player.specialCooldown=sp.cooldown;
  }
}

function activatePing() {
  if(!player||state!=="playing"||enemies.length===0)return;
  const pcx=player.x+player.w/2,pcy=player.y+player.h/2;
  let closest=null,closestD=1e9;
  enemies.forEach(e=>{const d=Math.hypot(e.x+e.w/2-pcx,e.y+e.h/2-pcy);if(d<closestD){closestD=d;closest=e;}});
  if(closest){pingTarget=closest;showSpecialToast("PING: "+closest.type);}
}

function drawSpecialHUD() {
  if (currentShipName === "Vengeance") {
    const bx=8,by=GAME_H-82,bw=166,bh=26;
    if (player.revengeActive) { const pulse=0.7+0.3*Math.abs(Math.sin(Date.now()/150)); ctx.fillStyle="rgba(200,0,50,"+(0.25*pulse)+")";ctx.fillRect(bx,by,bw,bh); ctx.globalAlpha=pulse;ctx.fillStyle="#ff2244";ctx.font="bold 12px monospace"; ctx.fillText("REVENGE — TAP TO END",bx+5,by+17);ctx.globalAlpha=1; }
    else if (player.revengeCooldown > 0) { const frac = 1 - player.revengeCooldown/300; ctx.fillStyle="rgba(50,50,50,0.4)";ctx.fillRect(bx,by,bw,bh); ctx.fillStyle="rgba(90,90,90,0.7)";ctx.fillRect(bx,by,bw*frac,bh); ctx.fillStyle="#666";ctx.font="bold 12px monospace"; ctx.fillText("Revenge CD "+(player.revengeCooldown/60).toFixed(1)+"s",bx+5,by+17); }
    else { ctx.fillStyle="rgba(200,0,50,0.22)";ctx.fillRect(bx,by,bw,bh); ctx.fillStyle="#ff2244";ctx.font="bold 12px monospace"; ctx.fillText((IS_MOBILE?"TAP: ":"[Q] ")+"REVENGE",bx+5,by+17); }
    return;
  }
  const sp=typeof SHIP_SPECIALS!=="undefined"?SHIP_SPECIALS[currentShipName]:null; if(!sp)return;
  const bx=8,by=GAME_H-82,bw=166,bh=26;
  if(player.dominionOvercharged){ ctx.fillStyle="rgba(255,150,0,0.28)";ctx.fillRect(bx,by,bw,bh); const pulse=0.7+0.3*Math.abs(Math.sin(Date.now()/200)); ctx.globalAlpha=pulse;ctx.fillStyle="#ffaa00";ctx.font="bold 12px monospace"; ctx.fillText("OVERCHARGE READY",bx+5,by+18);ctx.globalAlpha=1; }
  else if(player.specialActive){ const frac=player.specialTimer/Math.max(1,sp.duration); ctx.fillStyle="rgba(255,100,0,0.18)";ctx.fillRect(bx,by,bw,bh); ctx.fillStyle="rgba(255,130,0,0.7)";ctx.fillRect(bx,by,bw*frac,bh); ctx.fillStyle="#ff8800";ctx.font="bold 12px monospace";ctx.fillText(sp.name,bx+5,by+17); }
  else if(player.specialCooldown>0){ const frac=1-player.specialCooldown/Math.max(1,sp.cooldown); ctx.fillStyle="rgba(50,50,50,0.4)";ctx.fillRect(bx,by,bw,bh); ctx.fillStyle="rgba(90,90,90,0.7)";ctx.fillRect(bx,by,bw*frac,bh); ctx.fillStyle="#666";ctx.font="bold 12px monospace"; ctx.fillText(sp.name+" "+(player.specialCooldown/60).toFixed(1)+"s",bx+5,by+17); }
  else { ctx.fillStyle="rgba(255,100,0,0.22)";ctx.fillRect(bx,by,bw,bh); ctx.fillStyle="#ff8800";ctx.font="bold 12px monospace"; ctx.fillText((IS_MOBILE?"TAP: ":"[Q] ")+sp.name,bx+5,by+17); }
  if(pingTarget&&!pingTarget.dead){ ctx.fillStyle="rgba(255,200,0,0.15)";ctx.fillRect(bx,by+bh+2,bw,20); ctx.fillStyle="#ffcc00";ctx.font="12px monospace"; ctx.fillText(""+pingTarget.type,bx+5,by+bh+16); }
}

// ============================================================
// CAPITAL SHIP GAMEPLAY
// ============================================================
function isCurrentShipCapital() { return typeof CAPITAL_SHIPS !== "undefined" && CAPITAL_SHIPS.has(currentShipName); }

function getDeployableShips() {
  if (!isCurrentShipCapital()) return [];
  const limits = typeof CAPITAL_DEPLOY_LIMITS !== "undefined" ? CAPITAL_DEPLOY_LIMITS[currentShipName] : null; if (!limits) return [];
  const maxSize = limits.maxSize || 1, onlyComet = limits.onlyComet || false;
  const result = [], allShips = typeof SHIPS !== "undefined" ? SHIPS : {};
  const effectiveOwned = [...ownedShips]; if (!effectiveOwned.includes("Starlight")) effectiveOwned.push("Starlight");
  for (const key of Object.keys(allShips)) {
    if (!effectiveOwned.includes(key)) continue; const sz = allShips[key].size || 1;
    if (onlyComet && key !== "Comet") continue; if (!onlyComet && sz > maxSize) continue;
    if (typeof CAPITAL_SHIPS !== "undefined" && CAPITAL_SHIPS.has(key)) continue; result.push(key);
  }
  return result;
}

function deployFromCapital() {
  if (!isCurrentShipCapital() || isDeployed || !deployedShipAvail) return;
  let deployKey = playerLoadout.deployShip;
  const validShips = getDeployableShips();
  if (!deployKey || (!ownedShips.includes(deployKey) && deployKey !== playerLoadout.ship)) { deployKey = validShips[0] || null; if (!deployKey) { const lim = typeof CAPITAL_DEPLOY_LIMITS !== "undefined" ? CAPITAL_DEPLOY_LIMITS[currentShipName] : null; if (lim) deployKey = "Starlight"; } }
  if (!deployKey) return;
  const deployDef = SHIPS[deployKey]; if (!deployDef) return;
  capitalShipObj = player; capitalShipObj._isCapitalAutopilot = true; capitalShipObj._capitalDriftDir = 1; capitalShipObj._capitalDriftTimer = 0; capitalShipObj._capitalTurretNerfMult = 1.25; capitalShipObj._deployGraceCleared = false;
  const spriteOffset = Math.PI, engTier = ENGINE_UPGRADE_TIERS[playerLoadout.engineTier||1], sn = deployKey, dDef = SHIPS[sn];
  const shieldMult = SHIELD_TIERS[playerLoadout.shieldTier||1].mult, armorMult = ARMOR_UPGRADE_TIERS[playerLoadout.armorTier||1].mult;
  const sizeNum = dDef.size||1, dw = Math.round((40+sizeNum*16)*SIZE_SCALE), dh = Math.round((24+sizeNum*8)*SIZE_SCALE);
  const deployedObj = {
    x: capitalShipObj.x + capitalShipObj.w/2 - dw/2, y: capitalShipObj.y + capitalShipObj.h/2 - dh/2, w: dw, h: dh,
    hp: Math.round(dDef.hp*armorMult), maxHp: Math.round(dDef.hp*armorMult),
    shields: Math.round(dDef.shields*shieldMult), maxShields: Math.round(dDef.shields*shieldMult),
    armor: Math.round(dDef.armor*armorMult), maxArmor: Math.round(dDef.armor*armorMult), armorType: dDef.armorType||"light",
    speed: dDef.speed*engTier.speedMult, maxSpeed: dDef.speed*engTier.speedMult, accel: dDef.speed*engTier.speedMult*getHandling(sn).accelFrac, handling: getHandling(sn),
    weaponType: dDef.weaponType, weaponSize: dDef.weaponSize,
    weaponStats: dDef.bespoke||dDef.weaponType==="none" ? (dDef.weaponType!=="none"?getWeaponStats(dDef.weaponType,dDef.weaponSize):null) : getWeaponStats(dDef.weaponType,dDef.weaponSize),
    bespoke: dDef.bespoke, doubleShot: dDef.doubleShot||false,
    missiles: capitalShipObj.missiles, maxMissiles: capitalShipObj.maxMissiles,
    missileRack: [...(capitalShipObj.missileRack||[])], missileActiveKind: capitalShipObj.missileActiveKind, missileType: dDef.missileType||2,
    img: getImage(dDef.image), color: dDef.color, rotation: 0, spriteAngleOffset: spriteOffset,
    vx: 0, vy: 0, shootTimer: 0, boosting: false, boostTimer: 0, boostCooldown: 0,
    boostDuration: Math.round((sn==="Comet"||sn==="Vengeance"||sn==="Retribution"?120:60)*engTier.boostDurMult),
    boostCooldownMax: Math.round((sn==="Comet"||sn==="Vengeance"||sn==="Retribution"?120:180)*engTier.boostCDMult),
    dodgeBase: 0.09, dodgeBoosted: 0.18, specialCooldown: 0, specialActive: false, specialTimer: 0,
    railgunCharge: 0, railgunCharging: false, turrets: [], shipName: sn, _isDeployedShip: true,
    // Turn rate and gimbal were missing here, so a deployed hull had NaN rotation and could never fire.
    turnSpeed: getFlightProfile(sn).turnSpeed, gimbalCone: getFlightProfile(sn).gimbalCone,
    targetRotation: 0, gimbalAngle: 0, gimbalLocked: false,
  };
  initShieldFaces(deployedObj);
  deployedShipKey = deployKey; isDeployed = true; player = deployedObj; currentShipName = deployKey;
  updateHUD(); showNotification("DEPLOYED — fly back to capital to re-enter", "#0af");
}

function recallToCapital() {
  if (!isDeployed || !capitalShipObj) return;
  capitalShipObj.missileRack = [...(player.missileRack||[])]; capitalShipObj.missiles = capitalShipObj.missileRack.length;
  player = capitalShipObj; capitalShipObj._isCapitalAutopilot = false; capitalShipObj = null;
  isDeployed = false; deployedShipAvail = true; currentShipName = playerLoadout.ship;
  updateHUD(); showNotification("RETURNED TO CAPITAL", "#0af");
}

function updateCapitalAutopilot() {
  if (!isDeployed || !capitalShipObj) return;
  const cap = capitalShipObj;
  cap._capitalDriftTimer = (cap._capitalDriftTimer||0) + 1;
  if (cap._capitalDriftTimer > 180) { cap._capitalDriftDir *= -1; cap._capitalDriftTimer = 0; }
  cap.vy = (cap.vy||0) * 0.92 + cap._capitalDriftDir * cap.speed * 0.3;
  // Arena: the capital drifts in the left third of the screen. Open map: it drifts where it was deployed.
  const _cmaxX = usesOpenMap() ? worldBoundW() - cap.w : GAME_W*0.35;
  cap.y = Math.max(20, Math.min(worldBoundH() - cap.h - 20, cap.y + cap.vy));
  cap.vx = (cap.vx||0) * 0.92; cap.x = Math.max(0, Math.min(_cmaxX, cap.x + cap.vx));
  if (enemies.length > 0) {
    const ccx=cap.x+cap.w/2, ccy=cap.y+cap.h/2; let closest=null, cd=1e9;
    enemies.forEach(e=>{const d=Math.hypot(e.x+e.w/2-ccx,e.y+e.h/2-ccy);if(d<cd){cd=d;closest=e;}});
    if (closest) { const targetRot = Math.atan2(closest.y+closest.h/2-ccy, closest.x+closest.w/2-ccx); let rd = targetRot - (cap.rotation||0); while(rd>Math.PI)rd-=Math.PI*2; while(rd<-Math.PI)rd+=Math.PI*2; cap.rotation = (cap.rotation||0) + Math.sign(rd)*Math.min(Math.abs(rd), cap.turnSpeed||0.015); }
  }
  cap.turrets && cap.turrets.forEach(t => {
    t.shootTimer--; if (t.shootTimer <= 0 && t.weaponStats) {
      const tx=cap.x+t.rx, ty=cap.y+t.ry;
      const nearestE = enemies.reduce((best,e)=>{ const d=Math.hypot(e.x+e.w/2-tx,e.y+e.h/2-ty); return (!best||d<best.d)?{e,d}:best; }, null);
      if (nearestE) { const pred = predictPos(nearestE.e.x+nearestE.e.w/2, nearestE.e.y+nearestE.e.h/2, nearestE.e.vx||0, nearestE.e.vy||0, tx, ty, t.weaponStats.speed||8); const angle = Math.atan2(pred.y-ty, pred.x-tx); playerBullets.push(...fireBullets({x:tx-1,y:ty-1,w:2,h:2}, t.weaponStats, angle, true)); }
      t.shootTimer = Math.round(t.fireRate * 1.25);
    }
  });
  if (cap.weaponStats && cap.weaponType && cap.weaponType !== "none") {
    cap.shootTimer = (cap.shootTimer||0) - 1;
    if (cap.shootTimer <= 0 && enemies.length > 0) {
      const ccx=cap.x+cap.w/2, ccy=cap.y+cap.h/2;
      const target = enemies.reduce((best,e)=>{const sz=ENEMIES[e.type]?.size||1;return(!best||sz>(ENEMIES[best.type]?.size||1))?e:best;}, null);
      if (target) { const pred = predictPos(target.x+target.w/2, target.y+target.h/2, target.vx||0, target.vy||0, ccx, ccy, cap.weaponStats.speed||8); const angle = Math.atan2(pred.y-ccy, pred.x-ccx);
        if (cap.weaponStats.hitscan) fireRailgun(cap, cap.weaponStats, angle, true);
        else if (cap.doubleShot) { const bullets = fireDoubleShot(cap, cap.weaponStats, angle, true); bullets.forEach(b=>{b.color="#88ddff";}); playerBullets.push(...bullets); }
        else { const bullets = fireBullets(cap, cap.weaponStats, angle, true); bullets.forEach(b=>{b.color="#88ddff";}); playerBullets.push(...bullets); }
        cap.shootTimer = Math.round((cap.weaponStats.fireInterval || 30) * 1.25);
      }
    }
  }
  regenShieldFaces(cap, 0.008);
  if (cap.hp <= 0) {
    capitalDestroyed = true; capitalNoRespawn = 2; capitalShipObj = null; isDeployed = false;
    spawnDeathEffect(cap); playExplosion(8); showSpecialToast("CAPITAL DESTROYED — Ejected! Allies won't respawn for 2 waves.");
  }
}

function handleDeployedShipDeath() {
  if (!capitalShipObj || capitalShipObj.hp <= 0) { endGame(false); return; }
  player = capitalShipObj; capitalShipObj._isCapitalAutopilot = false; capitalShipObj = null;
  isDeployed = false; deployedShipAvail = false; currentShipName = playerLoadout.ship;
  player.hp = Math.min(player.maxHp, player.hp); updateHUD();
  showSpecialToast("DEPLOYED SHIP LOST — Controlling capital. No re-deploy this wave.");
}

function drawCapitalStatusHUD() {
  if (!isDeployed || !capitalShipObj) return;
  const cap = capitalShipObj, panelW = 160, panelH = 56, px = GAME_W - panelW - 8, py = 8;
  ctx.fillStyle = "rgba(0,8,20,0.82)"; ctx.strokeStyle = capitalDestroyed ? "#f44" : "#0af"; ctx.lineWidth = 1.5;
  ctx.fillRect(px, py, panelW, panelH); ctx.strokeRect(px, py, panelW, panelH);
  ctx.fillStyle = capitalDestroyed ? "#f44" : "#0af"; ctx.font = "bold 10px monospace"; ctx.fillText("CAPITAL", px+6, py+13);
  if (capitalDestroyed) { ctx.fillStyle = "#f44"; ctx.font = "bold 11px monospace"; ctx.fillText("DESTROYED", px+6, py+30); return; }
  const hpFrac = Math.max(0, cap.hp/cap.maxHp);
  ctx.fillStyle = "#333"; ctx.fillRect(px+6, py+18, panelW-12, 7);
  ctx.fillStyle = hpFrac > 0.5 ? "#0f0" : hpFrac > 0.25 ? "#ff8800" : "#f44";
  ctx.fillRect(px+6, py+18, (panelW-12)*hpFrac, 7);
  ctx.fillStyle = "#aaa"; ctx.font = "9px monospace"; ctx.fillText("HP " + Math.ceil(cap.hp), px+6, py+35);
  const shFrac = Math.max(0, (cap.shields||0)/Math.max(1,cap.maxShields));
  ctx.fillStyle = "#333"; ctx.fillRect(px+6, py+38, panelW-12, 6); ctx.fillStyle = "#0af"; ctx.fillRect(px+6, py+38, (panelW-12)*shFrac, 6);
  ctx.fillStyle = "#aaa"; ctx.font = "9px monospace"; ctx.fillText("SH " + Math.ceil(cap.shields||0), px+6, py+52);
}

function drawEnemyCapFormationHUD() {
  const hasEnemyCap = enemies.some(e => !e.dead && (ENEMIES[e.type]?.size||0) >= 6 && e.type !== "Dreadnaught"); if (!hasEnemyCap) return;
  const LABELS = { vanguard:"VANGUARD", rearguard:"REARGUARD", surround:"SURROUND", hunt:"HUNT CAPITAL", intercept:"INTERCEPT", pincer:"PINCER", standalone:"1v1 SPLIT", siege:"SIEGE", wolfpack:"WOLF PACK" };
  const COLORS = { vanguard:"#ff4444", rearguard:"#4488ff", surround:"#ff8800", hunt:"#ff44ff", intercept:"#ff8800", pincer:"#ffff00", standalone:"#ffff44", siege:"#00aaff", wolfpack:"#ff2200" };
  const label = LABELS[_enemyCapFormation] || "> HOLDING", color = COLORS[_enemyCapFormation] || "#666";
  const panelW = 148, panelH = 28, px = GAME_W - panelW - 8, py = isDeployed ? 72 : 46;
  ctx.fillStyle = "rgba(0,0,0,0.72)"; ctx.strokeStyle = color; ctx.lineWidth = 1;
  ctx.fillRect(px, py, panelW, panelH); ctx.strokeRect(px, py, panelW, panelH);
  ctx.fillStyle = "#555"; ctx.font = "8px monospace"; ctx.fillText("ENEMY TACTIC", px+5, py+10);
  ctx.fillStyle = color; ctx.font = "bold 10px monospace"; ctx.fillText(label, px+5, py+22);
}

// ============================================================
// UPDATE PLAYER
// ============================================================
function updatePlayer() {
  if(player.specialCooldown>0)player.specialCooldown--;
  Input.step();   // queued presses (special, reload, ping, formation, missile type, deploy), buffering, pad aim
  if(state==="shadowCometCutscene"||state==="shadowVenganceCutscene") return;
  const H = player.handling || (player.handling = getHandling(player.shipName || currentShipName));
  const nemMult=(player.specialActive&&currentShipName==="Nemesis")?2.0:(player.specialActive&&currentShipName==="Starlight")?1.5:(currentShipName==="Vengeance"&&player.revengeActive)?2.0:(currentShipName==="Retribution"&&player.retributionSpeedBuff)?1.5:1.0;
  if(window.gameMode==="story") ST.boostStep(player);   // toggle boost with a fuel tank (story.js)
  else if(player.boosting){ player.boostTimer--; if(player.boostTimer<=0){player.boosting=false;player.boostCooldown=player.boostCooldownMax;} window.recordBoostFrame?.(); }
  else if(player.boostCooldown>0) player.boostCooldown--;
  else if(Input.boostWanted()){ player.boosting=true;player.boostTimer=player.boostDuration; Input.boostConsumed(); FX.boostStart(); }
  const curMaxSpd=(player.boosting?player.maxSpeed*H.boostSpeedMult:player.maxSpeed*nemMult)*(window.gameMode==="story"?STY.mul("spd"):1);      // an S rank flies faster
  const curAccel=player.boosting?player.accel*H.boostAccelMult:player.accel*nemMult;
  const FRICTION=H.friction;
  const _mv=Input.move();   // keys, d-pad, phone stick and pad stick, -1..1 per axis
  const _dashing = (window.gameMode==="story") && ST.dashVelocity(player);   // a running dash sets its own velocity
  if(!_dashing){ player.vx+=_mv.x*curAccel; player.vy+=_mv.y*curAccel;
  player.vx*=FRICTION;player.vy*=FRICTION; }
  const spd=Math.hypot(player.vx,player.vy); const _capSpd=curMaxSpd*(player._hookBoost||1); if(!_dashing && spd>_capSpd){player.vx*=_capSpd/spd;player.vy*=_capSpd/spd;}
  const _boundW = usesOpenMap() ? window.quadW : GAME_W;
  const _boundH = usesOpenMap() ? window.quadH : GAME_H;
  player.x=Math.max(0,Math.min(_boundW-player.w,player.x+player.vx)); player.y=Math.max(0,Math.min(_boundH-player.h,player.y+player.vy));
  if (usesOpenMap()) {
    // Open maps (Universe AND Descent): mouse is in screen space, player in world space.
    player.targetRotation=Math.atan2((mouse.y+(window.camY||0))-player.y-player.h/2,(mouse.x+(window.camX||0))-player.x-player.w/2);
  } else {
    player.targetRotation=Math.atan2(mouse.y-player.y-player.h/2,mouse.x-player.x-player.w/2);
  }
  // Crosshair is screen-anchored: rebuild its world position every frame or it
  // is left behind in the world as the camera scrolls.
  if(aimMode === "crosshair" && state === "playing"){
    if(aimCursor.sx === undefined) { aimCursor.sx = GAME_W*0.65; aimCursor.sy = GAME_H*0.5; }
    if(window.gameMode==="story") ST.aimInput();   // mouse, pad stick or trackpad feed the crosshair (story.js)
    aimCursor.sx = Math.max(16, Math.min(GAME_W-16, aimCursor.sx));
    aimCursor.sy = Math.max(16, Math.min(GAME_H-16, aimCursor.sy));
    if(window.gameMode==="story"){ aimCursor.x = ST.toWorldX(aimCursor.sx); aimCursor.y = ST.toWorldY(aimCursor.sy); }
    else { aimCursor.x = aimCursor.sx + (window.camX||0);
    aimCursor.y = aimCursor.sy + (window.camY||0); }
    aimCursor.active = true;
    mouse.x = aimCursor.x; mouse.y = aimCursor.y;
    player.targetRotation = Math.atan2(mouse.y - player.y - player.h/2, mouse.x - player.x - player.w/2);
  }
  if(aimMode === "target" && state === "playing"){ updateTargetAim();
    player.targetRotation = Math.atan2(mouse.y - player.y - player.h/2, mouse.x - player.x - player.w/2); }
  // ── Arena V2 §10: hull turns at a rate; weapons gimbal within a cone ──
  {
    const ts = player.boosting ? player.turnSpeed*H.boostTurnMult : player.turnSpeed;
    const diff = angleDelta(player.rotation, player.targetRotation);
    player.rotation += Math.sign(diff)*Math.min(Math.abs(diff), ts);
    const off = angleDelta(player.rotation, player.targetRotation);
    const cone = player.gimbalCone || 0;
    player.gimbalLocked = window.gameMode !== "story" && Math.abs(off) > cone;          // true => weapons hold fire. Story Mode guns are turrets: they never wait for the hull to turn
    player.gimbalAngle  = player.rotation + Math.max(-cone, Math.min(cone, off));
  }
  if(player.magMax === undefined || player._magFor !== player.weaponType){
    initReload(player, player.weaponStats); player._magFor = player.weaponType;
    if(window.gameMode==="story"){ player.magMax = 0; player.mag = 0; }   // no magazines in Story Mode until the rotary gun (R2)
  }
  updateReload(player);
  const shieldRegen=SHIELD_TIERS[playerLoadout.shieldTier||1].regenRate; regenShieldFaces(player, shieldRegen);
  let isShooting=Input.fire();
  if(aimMode === "target" && aimTarget && !aimTarget.dead) isShooting = true;
  if(player.gimbalLocked) isShooting=false;   // Arena V2 §10: out of arc, hold fire
  if(player.dodgeIFrames > 0) player.dodgeIFrames--;
  try{ applyRunMods(); }catch(e){}
  try{ if(typeof descentUpdate==="function") descentUpdate(); }catch(e){}
  updateHeat(player);
  if(!canFireHeat(player)) isShooting=false;   // §2: overheated or broken
  if(usesReload(player) && (player.reloadTimer > 0 || player.mag <= 0)){
    isShooting = false;
    if(player.mag <= 0 && player.reloadTimer <= 0) startReload(player);
  }
  // In universe mode, only shoot when in combat (not while exploring)
  if (window.gameMode === "universe" && typeof _uniInCombat !== "undefined" && !_uniInCombat) isShooting = false;
  if(window.gameMode==="story") isShooting=false;   // Story Mode fires through guns.js (GN.update), not through this block
  const isRailgun=player.weaponStats&&player.weaponStats.hitscan;
  if(isRailgun){
    if(player.dominionOvercharged&&isShooting&&player.shootTimer<=0){ const oc={...player.weaponStats,damage:player.weaponStats.damage*3}; fireRailgun(player,oc,player.gimbalAngle,true); player.dominionOvercharged=false; player.railgunCharge=0;player.railgunCharging=false; player.shootTimer=player.weaponStats.fireInterval; }
    else if(isShooting&&player.shootTimer<=0){ player.railgunCharging=true; player.railgunCharge=Math.min(RAILGUN_CHARGE_FRAMES,player.railgunCharge+1); if(player.railgunCharge>=RAILGUN_CHARGE_FRAMES){ fireRailgun(player,player.weaponStats,player.gimbalAngle,true); player.railgunCharge=0; player.railgunCharging=false; player.shootTimer=player.weaponStats.fireInterval; } }
    else { if(player.railgunCharging){player.railgunCharge=0;player.railgunCharging=false;} player.shootTimer--; }
  } else {
    player.shootTimer--;
    if(isShooting&&player.shootTimer<=0&&player.weaponType!=="none"&&player.weaponStats){
      if(player.specialActive&&currentShipName==="Comet"){ let cne=null,cnd=1e9; enemies.forEach(e=>{const d=Math.hypot(e.x+e.w/2-player.x-player.w/2,e.y+e.h/2-player.y-player.h/2);if(d<cnd){cnd=d;cne=e;}}); if(cne){const _ca=Math.atan2(cne.y+cne.h/2-player.y-player.h/2,cne.x+cne.w/2-player.x-player.w/2);const _co=player.gimbalCone||0,_cd=angleDelta(player.rotation,_ca);player.gimbalAngle=player.rotation+Math.max(-_co,Math.min(_co,_cd));if(_co===0)player.gimbalAngle=_ca;} }
      let finalBullets;
      if(SHIPS[currentShipName]?.burstFire) {
        const isSiegeBreaker = player.weaponType === "siege_breaker";
        // burstCount was ignored: every burst ship fired Retribution's hardcoded
        // 3-shot escalating pattern. Now the count drives the schedule.
        const bc = Math.max(2, SHIPS[currentShipName].burstCount || 3);
        finalBullets = fireBullets(player,player.weaponStats,player.gimbalAngle,true);
        finalBullets.forEach(b => { b._burstShot = 1; });
        const sched = [];
        for(let n = 2; n <= bc; n++){
          const last = (n === bc);
          sched.push({ delay: 8*(n-1), mult: 1 + 0.5*(n-1),
                       shot: n, stagger: isSiegeBreaker && last });
        }
        player._burstPending = sched;
      } else if(player.doubleShot) finalBullets=fireDoubleShot(player,player.weaponStats,player.gimbalAngle,true);
      else finalBullets=fireBullets(player,player.weaponStats,player.gimbalAngle,true);
      if(currentShipName==="Vengeance") finalBullets.forEach(b=>{ b.vengeanceShot=true; });
      if(currentShipName==="Retribution"){ const vm=vendettaMult(); finalBullets.forEach(b=>{ b.damage=(b.damage||0)*vm; b.vendettaShot=true; }); }
      try{ const _mm=modOutgoingMult(); if(_mm!==1) finalBullets.forEach(b=>{b.damage=(b.damage||0)*_mm;}); }catch(e){}
      if(typeof alertAdd==="function"){ alertAdd(ALERT_PER_SHOT); player._firedRecently=true; player._quietTimer=0; }
      applyHeatModifiers(player, finalBullets, player.weaponStats);
      addHeat(player, player.weaponStats);
      if(usesReload(player)){
        player.mag--;
        if(player.reloadBuff > 0) finalBullets.forEach(b=>{ b.damage=(b.damage||0)*RELOAD_PERFECT_BUFF; });
        if(player.mag <= 0) startReload(player);
      }
      playerBullets.push(...finalBullets.map(b=>({...b,_isPlayerBullet:true})));
      const rougeM=(player.specialActive&&currentShipName==="Rouge")?1/3:1.0;
      const cometM=(player.specialActive&&currentShipName==="Comet")?1/3:1.0;
      // Revenge mode: 1.5x fire rate => 1/1.5 of the interval
      const revM=(player.specialActive&&currentShipName==="Vengeance")?(1/REVENGE_FIRERATE_MULT):1.0;
      let _rofM = 1.0;
      if(weaponUsesHeat(player.weaponStats) && player.heat >= HEAT_REDLINE_START){
        const _b = HEAT_REDLINE_BONUS[player.weaponStats.category] || {};
        if(_b.rof) _rofM = 1/_b.rof;
      }
      player.shootTimer=Math.max(1,Math.round(player.weaponStats.fireInterval*rougeM*cometM*revM*_rofM));
    }
  }
  missileTimer--;
  if(window.gameMode!=="story"&&Input.held("missile")&&missileTimer<=0&&!(usesReload(player)&&player.reloadTimer>0)&&player.missileRack&&player.missileRack.length>0){
    const freeAmmo=player.specialActive&&currentShipName==="Supernova";
    const _activeKind = player.missileActiveKind; let _fireIdx = -1;
    if (_activeKind) _fireIdx = player.missileRack.findIndex(e=>e.kind===_activeKind);
    if (_fireIdx < 0) _fireIdx = 0;
    const entry = freeAmmo ? (player.missileRack[_fireIdx]||{kind:"standard",tier:player.missileType||2}) : (player.missileRack.splice(_fireIdx, 1)[0]||{kind:"standard",tier:player.missileType||2});
    if(freeAmmo) player.specialMissilesUsed++;
    player.missiles=player.missileRack.length;
    if (!freeAmmo && player.missileActiveKind) {
      const _stillHas = player.missileRack.some(e=>e.kind===player.missileActiveKind);
      if (!_stillHas) { const _kinds = getMissileKindsInRack(); player.missileActiveKind = _kinds[0] || null;
        if (player.missileActiveKind) { const _mk2 = (typeof MISSILE_KINDS!=="undefined"&&MISSILE_KINDS[player.missileActiveKind])||{}; const _kc2 = player.missileActiveKind==="nuke"?"#ff4400":player.missileActiveKind==="emp"?"#44ffcc":player.missileActiveKind==="micro"?"#ffcc44":player.missileActiveKind==="cluster"?"#ff88ff":"#aaddff"; showNotification("Switched to: " + (_mk2.name||player.missileActiveKind), _kc2); }
      }
    }
    const mKind=entry.kind||"standard", mTier=entry.tier||player.missileType||2;
    const mkDef=(typeof MISSILE_KINDS!=="undefined"&&MISSILE_KINDS[mKind])||{aoe:0,lockOn:true,friendly:false,corrosion:false,damageMult:1};
    const mt=MISSILE_TYPES[mTier]||MISSILE_TYPES[2]; const baseDmg=mt.damage*(mkDef.damageMult||1.0);
    let lockTarget=null;
    if(mkDef.lockOn&&enemies.length>0){ const pcx2=player.x+player.w/2,pcy2=player.y+player.h/2; const cos2=Math.cos(player.rotation),sin2=Math.sin(player.rotation); let bestScore=1e9; enemies.forEach(en=>{ const ex=en.x+en.w/2,ey=en.y+en.h/2; const dt=(ex-pcx2)*cos2+(ey-pcy2)*sin2; if(dt<0)return; const perp=Math.abs((ey-pcy2)*cos2-(ex-pcx2)*sin2); if(perp<bestScore){bestScore=perp;lockTarget=en;} }); }
    const aim=lockTarget?Math.atan2(lockTarget.y+lockTarget.h/2-player.y-player.h/2, lockTarget.x+lockTarget.w/2-player.x-player.w/2):player.rotation;
    if(mKind==="cluster"){ for(let ci=0;ci<4;ci++){ const a=aim+(ci-1.5)*0.18; playerBullets.push({x:player.x+player.w/2,y:player.y+player.h/2,vx:Math.cos(a)*mt.speed*1.2,vy:Math.sin(a)*mt.speed*1.2,w:10,h:5,damage:baseDmg*0.3,color:"#ffaa00",missile:true,category:"missile",weaponSize:4,lockTarget:lockTarget||null}); } }
    else { const aoe=mkDef.aoe||0; const mColor=mKind==="emp"?"#44ffcc":mKind==="nuke"?"#ff2200":mKind==="micro"?"#ffcc44":mt.color; playerBullets.push({x:player.x+player.w/2,y:player.y+player.h/2,vx:Math.cos(aim)*mt.speed, vy:Math.sin(aim)*mt.speed,w:mKind==="nuke"?28:mKind==="micro"?10:18,h:mKind==="nuke"?16:mKind==="micro"?5:8,damage:baseDmg, color:mColor,missile:true, category:"missile", weaponSize:mKind==="nuke"?8:6,missileKind:mKind, aoeRadius:aoe, corrosion:mkDef.corrosion,friendlyFire:mkDef.friendly, lockTarget:lockTarget||null}); }
    missileTimer=mKind==="micro"?20:mKind==="nuke"?70:40;
    _waveMissileFired = true; window.recordMissileFired?.();
  }
  if(player._burstPending) {
    if (typeof player._burstPending === "number") { player._burstPending = null; }
    else if (player._burstPending.length > 0) {
      player._burstPending = player._burstPending.map(p => ({...p, delay: p.delay - 1}));
      const ready = player._burstPending.filter(p => p.delay <= 0);
      player._burstPending = player._burstPending.filter(p => p.delay > 0);
      if (player._burstPending.length === 0) player._burstPending = null;
      ready.forEach(p => { if (player.weaponStats) {
        // was firing along player.rotation (ignoring the gimbal) and never tagged
        // vengeanceShot, so follow-up shots rendered as plain beams.
        const bs = fireBullets(player, player.weaponStats, player.gimbalAngle, true);
        bs.forEach(b => {
          b.damage = (b.damage||0) * p.mult; b._isPlayerBullet = true; b._burstShot = p.shot;
          if (currentShipName === "Vengeance") b.vengeanceShot = true;
          if (currentShipName === "Retribution"){ b.damage=(b.damage||0)*vendettaMult(); b.vendettaShot = true; }
          if (p.stagger) { b.staggerOnHit = true; b.staggerDur = 45; }
        });
        applyHeatModifiers(player, bs, player.weaponStats);
        addHeat(player, player.weaponStats);
        playerBullets.push(...bs); } });
    }
  }
  if (!pdcDisabledThisWave) {
    player.turrets&&player.turrets.forEach(t=>{
      t.shootTimer--; if(t.shootTimer<=0&&t.weaponStats){
        const tbx=player.x+player.w/2,tby=player.y+player.h/2+t.ry; let target=null,bestD=Infinity;
        enemies.forEach(e=>{const d=Math.hypot(e.x+e.w/2-tbx,e.y+e.h/2-tby);if(d<bestD){bestD=d;target=e;}});
        if(target){ const pred=predictPos(target.x+target.w/2,target.y+target.h/2,target.vx||0,target.vy||0,tbx,tby,t.weaponStats.speed||8); const pdcAngle=Math.atan2(pred.y-tby,pred.x-tbx); t.aim=pdcAngle; t.aimF=frameCount; const pdcOrigin={x:tbx-player.w/2,y:tby-player.h/2,w:player.w,h:player.h};
          if(t.weaponStats.hitscan) fireRailgun(pdcOrigin,t.weaponStats,pdcAngle,true);
          else playerBullets.push(...fireBullets(pdcOrigin,t.weaponStats,pdcAngle,true));
        }
        const bulwM=(player.specialActive&&currentShipName==="Bulwark")?0.5:1.0; t.shootTimer=Math.round(t.fireRate*bulwM);
      }
    });
  }
  // Camera follow in universe mode
  if (window.gameMode === "story") ST.camUpdate();   // lead toward the crosshair, slight zoom-out (story.js)
  else if (usesOpenMap()) {
    window.camX = Math.max(0, Math.min(window.quadW - GAME_W, player.x + player.w/2 - GAME_W/2));
    window.camY = Math.max(0, Math.min(window.quadH - GAME_H, player.y + player.h/2 - GAME_H/2));
  }
}

// ============================================================
// UPDATE ALLIES
// ============================================================
function updateAllies() {
  if(pingTarget&&pingTarget.dead) pingTarget=null;
  const shieldDown=player.shields<=0;
  const cos=Math.cos(player.rotation),sin=Math.sin(player.rotation);
  const pcx=player.x+player.w/2, pcy=player.y+player.h/2;
  allies.forEach((a,i)=>{
    if(a.tempAlly||a.retributionAlly){a.tempTimer=(a.tempTimer||0)-1;if(a.tempTimer<=0){a.hp=-1;return;}}
    a.vx=a.vx||0;a.vy=a.vy||0;
    let fx,fy;
    if(a.isHealer){
      const dist=60+i*40,perp=(i-(allies.length-1)/2)*50;
      const fx2=pcx-cos*dist-sin*perp-a.w/2, fy2=pcy-sin*dist+cos*perp-a.h/2;
      const dx2=fx2-a.x,dy2=fy2-a.y,dist2=Math.hypot(dx2,dy2)||1;
      const spd2=Math.min(22,dist2*0.4);
      a.vx+=(dx2/dist2)*2;a.vy+=(dy2/dist2)*2;
      const as=Math.hypot(a.vx,a.vy);if(as>spd2){a.vx*=spd2/as;a.vy*=spd2/as;}
      a.vx*=0.84;a.vy*=0.84;a.x+=a.vx;a.y+=a.vy; a.rotation=player.rotation; regenShieldFaces(a, 0.04);
      // Revenge mode pushes the hull past its limits: no external repair while active.
      const _inRevenge = player.specialActive && currentShipName==="Vengeance";
      const healAmt=0.12;
      if(!_inRevenge){ player.hp=Math.min(player.maxHp, player.hp+healAmt); regenShieldFaces(player, 0.08); }
      allies.forEach(other=>{ if(other===a)return; other.hp=Math.min(other.maxHp, other.hp+healAmt); regenShieldFaces(other, 0.06); });
      a.shootTimer=999; return;
    }
    const _capitalObj = isDeployed && capitalShipObj ? capitalShipObj : null;
    const _deployedObj = isDeployed ? player : null;
    if(allyFormation==="standalone") { fx = a.x; fy = a.y; }
    else if(allyFormation==="defend_capital" && _capitalObj) { const ccx=_capitalObj.x+_capitalObj.w/2, ccy=_capitalObj.y+_capitalObj.h/2; const n=Math.max(1,allies.length); const angle=(Math.PI*2*i/n)+frameCount*0.008; const r=Math.max(_capitalObj.w,_capitalObj.h)*0.7+40+n*8; fx=ccx+Math.cos(angle)*r-a.w/2; fy=ccy+Math.sin(angle)*r-a.h/2; }
    else if(allyFormation==="defend_deployed" && _deployedObj) { const dcx=_deployedObj.x+_deployedObj.w/2, dcy=_deployedObj.y+_deployedObj.h/2; const n=Math.max(1,allies.length); const angle=(Math.PI*2*i/n)+frameCount*0.01; const r=55+n*10; fx=dcx+Math.cos(angle)*r-a.w/2; fy=dcy+Math.sin(angle)*r-a.h/2; }
    else if(pingTarget&&!pingTarget.dead){ const ptcx=pingTarget.x+pingTarget.w/2,ptcy=pingTarget.y+pingTarget.h/2; const n=Math.max(1,allies.length); const angle=(Math.PI*2*i/n); fx=ptcx+Math.cos(angle)*(65+n*12)-a.w/2; fy=ptcy+Math.sin(angle)*(65+n*12)-a.h/2; }
    else if(shieldDown){ const dist=70+i*45,perp=(i-(allies.length-1)/2)*60; fx=pcx+cos*dist-sin*perp-a.w/2; fy=pcy+sin*dist+cos*perp-a.h/2; }
    else if(allyFormation==="front"){ const dist=80+i*50,perp=(i-(allies.length-1)/2)*65; fx=pcx+cos*dist-sin*perp-a.w/2; fy=pcy+sin*dist+cos*perp-a.h/2; }
    else if(allyFormation==="surround"){ const n=Math.max(1,allies.length); const angle=(Math.PI*2*i/n)+player.rotation; const r=52+n*12; fx=pcx+Math.cos(angle)*r-a.w/2; fy=pcy+Math.sin(angle)*r-a.h/2; }
    else { const dist=80+i*50,perp=(i-(allies.length-1)/2)*65; fx=pcx-cos*dist-sin*perp-a.w/2; fy=pcy-sin*dist+cos*perp-a.h/2; }
    const dx=fx-a.x,dy=fy-a.y,dist=Math.hypot(dx,dy)||1;
    const baseMaxSpd=22*(a.speedMult||1); const speedFrac=Math.max(0.0,Math.min(1.0,dist/160));
    // Arrival steering. The old code applied a CONSTANT accel of 2.0 no matter how
    // close it was, and speedFrac floored at 0.05 (=1.1px/f), so a parked ally
    // overshot by ~1px every frame and reversed forever. That was the vibration.
    // Desired speed now scales with distance and reaches 0 on arrival.
    const desiredSpd=Math.min(baseMaxSpd*speedFrac, dist*0.30);
    const desVx=(dx/dist)*desiredSpd, desVy=(dy/dist)*desiredSpd;
    a.vx+=(desVx-a.vx)*0.20; a.vy+=(desVy-a.vy)*0.20;
    if(dist<2.5){ a.vx*=0.5; a.vy*=0.5; }
    const spd=Math.hypot(a.vx,a.vy); const targetSpd=baseMaxSpd*speedFrac;
    if(spd>targetSpd){a.vx*=targetSpd/spd;a.vy*=targetSpd/spd;}
    a.vx*=0.84; a.vy*=0.84; a.x+=a.vx;a.y+=a.vy;
    const regenMult=(allyFormation==="behind"&&!pingTarget)?3.0:1.0; regenShieldFaces(a, 0.03*regenMult);
    let closest=null,closestD=1e9;
    if(pingTarget&&!pingTarget.dead) closest=pingTarget;
    else enemies.forEach(e=>{const d=Math.hypot(e.x+e.w/2-a.x-a.w/2,e.y+e.h/2-a.y-a.h/2);if(d<closestD){closestD=d;closest=e;}});
    const _acx=a.x+a.w/2,_acy=a.y+a.h/2;
    const _inStandalone = allyFormation === "standalone";
    if(_inStandalone && enemies.length > 0) {
      const liveEnemies = enemies.filter(e=>!e.dead); const targetIdx = Math.min(i, liveEnemies.length-1);
      const _standaloneTarget = liveEnemies[targetIdx] || liveEnemies[0];
      if(_standaloneTarget) {
        a._orbitAngle=(a._orbitAngle||0)+0.04; const orbitR=100+_standaloneTarget.w*0.3;
        const targetX=_standaloneTarget.x+_standaloneTarget.w/2+Math.cos(a._orbitAngle)*orbitR-a.w/2;
        const targetY=_standaloneTarget.y+_standaloneTarget.h/2+Math.sin(a._orbitAngle)*orbitR-a.h/2;
        const odx=targetX-a.x,ody=targetY-a.y,od=Math.hypot(odx,ody)||1;
        a.vx+=(odx/od)*2.5; a.vy+=(ody/od)*2.5; const _as=Math.hypot(a.vx,a.vy);if(_as>20){a.vx*=20/_as;a.vy*=20/_as;}
        a.vx*=0.84;a.vy*=0.84;a.x+=a.vx;a.y+=a.vy; closest = _standaloneTarget;
      }
    }
    const _engageTarget = !_inStandalone && closest && !closest.dead && closestD < 320 && !pingTarget && isSmallEnemy(closest.type) ? closest : null;
    if(_engageTarget) {
      a._orbitAngle = (a._orbitAngle||0) + 0.045; const orbitR = 110;
      const targetX = _engageTarget.x+_engageTarget.w/2 + Math.cos(a._orbitAngle)*orbitR - a.w/2;
      const targetY = _engageTarget.y+_engageTarget.h/2 + Math.sin(a._orbitAngle)*orbitR - a.h/2;
      const odx=targetX-a.x, ody=targetY-a.y, od=Math.hypot(odx,ody)||1;
      a.vx += (odx/od)*2.2; a.vy += (ody/od)*2.2; const _as=Math.hypot(a.vx,a.vy); if(_as>18){a.vx*=18/_as;a.vy*=18/_as;}
      a.vx*=0.84; a.vy*=0.84; a.x+=a.vx; a.y+=a.vy;
    }
    a.rotation=closest?Math.atan2(closest.y+closest.h/2-a.y-a.h/2,closest.x+closest.w/2-a.x-a.w/2):player.rotation;
    a.shootTimer--;
    if(a.shootTimer<=0&&closest&&a.weaponStats){
      const pred=predictPos(closest.x+closest.w/2,closest.y+closest.h/2,closest.vx||0,closest.vy||0,_acx,_acy,a.weaponStats.speed||8);
      const aimAngle=Math.atan2(pred.y-_acy,pred.x-_acx);
      const fmtMult=(_engageTarget?1.5:1.0)*((allyFormation==="front"&&!pingTarget)?1.3:1.0);
      const vgMult=a.vanguardActive?1.5:1.0;
      if(a.weaponStats.hitscan) fireRailgun(a,a.weaponStats,aimAngle,true);
      else if(a.doubleShot){ const bullets=fireDoubleShot(a,a.weaponStats,aimAngle,true); bullets.forEach(b=>{b.color="#aaffaa";b.damage=(b.damage||0)*fmtMult*vgMult;}); playerBullets.push(...bullets); }
      else { const bullets=fireBullets(a,a.weaponStats,aimAngle,true); bullets.forEach(b=>{b.color="#aaffaa";b.damage=(b.damage||0)*fmtMult*vgMult;}); playerBullets.push(...bullets); }
      const pingMult=(pingTarget&&!pingTarget.dead)?0.9:1.0; a.shootTimer=Math.round((a.weaponStats.fireInterval||28)*pingMult);
    }
  });
}

// ============================================================
// UPDATE ENEMIES
// ============================================================
function observePlayer() {
  if (!player) return;
  _playerYHistory.push(player.y + player.h/2);
  if (_playerYHistory.length > 120) _playerYHistory.shift();
}

function updateEnemyCapitalAI() {
  if (!player) return;
  const capEnemies = enemies.filter(e => !e.dead && (ENEMIES[e.type]?.size||0) >= 6 && e.type !== "Dreadnaught");
  if (capEnemies.length === 0) { _enemyCapRegen = 1.0; return; }
  const pcx = player.x + player.w/2, pcy = player.y + player.h/2;
  const spd = Math.hypot(player.vx||0, player.vy||0);
  const liveAllies = allies.filter(a => !a.dead);
  const smallEnemies = enemies.filter(e => !e.dead && isSmallEnemy(e.type));
  const capAssign = new Map();
  capEnemies.forEach(c => { capAssign.set(c, 0); c._assignedCount = 0; });
  smallEnemies.forEach(s => {
    let bestCap = null, bestDist = Infinity;
    capEnemies.forEach(c => { const d = Math.hypot(s.x+s.w/2 - c.x-c.w/2, s.y+s.h/2 - c.y-c.h/2); const tiebreak = capAssign.get(c) * 10; if (d + tiebreak < bestDist) { bestDist = d + tiebreak; bestCap = c; } });
    if (bestCap) { const n = capAssign.get(bestCap); capAssign.set(bestCap, n+1); bestCap._assignedCount = n+1; s._assignedCap = bestCap; s._ecSmallIdx = n; }
    else s._assignedCap = null;
  });
  _enemyCapTimer--;
  if (_enemyCapTimer <= 0) {
    _enemyCapTimer = 180;
    const capHpFrac = Math.min(...capEnemies.map(c => c.hp/c.maxHp));
    const hasPlayerCap = isDeployed && capitalShipObj && !capitalDestroyed;
    const weakestAlly = liveAllies.length > 0 ? liveAllies.reduce((w,a) => (!w || a.hp/a.maxHp < w.hp/w.maxHp) ? a : w, null) : null;
    const weakestHpFrac = weakestAlly ? weakestAlly.hp/weakestAlly.maxHp : 1.0;
    const ecx = capEnemies.reduce((s,c)=>s+c.x+c.w/2,0)/capEnemies.length;
    const ecy = capEnemies.reduce((s,c)=>s+c.y+c.h/2,0)/capEnemies.length;
    const toDist = Math.hypot(ecx-pcx, ecy-pcy)||1;
    const velDot = ((player.vx||0)*(ecx-pcx)/toDist + (player.vy||0)*(ecy-pcy)/toDist);
    const isRushing = velDot > 1.5 && spd > 2.0, isPassive = spd < 0.8;
    let isCamping = false;
    if (_playerYHistory.length >= 60) { const mean = _playerYHistory.reduce((s,y)=>s+y,0)/_playerYHistory.length; const variance = _playerYHistory.reduce((s,y)=>s+(y-mean)**2,0)/_playerYHistory.length; isCamping = variance < 900; }
    _enemyCapRegen = 1.0;
    if      (liveAllies.length>0 && weakestHpFrac<0.25) _enemyCapFormation="wolfpack";
    else if (capHpFrac<0.35)                             { _enemyCapFormation="siege"; _enemyCapRegen=2.5; }
    else if (hasPlayerCap)                               _enemyCapFormation="hunt";
    else if (liveAllies.length>=3)                       _enemyCapFormation="intercept";
    else if (isCamping)                                  _enemyCapFormation="pincer";
    else if (allyFormation==="standalone")               _enemyCapFormation="standalone";
    else if (isRushing)                                  _enemyCapFormation="rearguard";
    else if (isPassive)                                  _enemyCapFormation="vanguard";
    else                                                 _enemyCapFormation="surround";
  }
  const _wpTarget = liveAllies.length>0 ? liveAllies.reduce((w,a) => (!w || a.hp/a.maxHp < w.hp/w.maxHp) ? a : w, null) : null;
  smallEnemies.forEach(s => {
    if (!s._assignedCap || s._assignedCap.dead) { s._ecFormation=null; return; }
    const cap = s._assignedCap; const ccx = cap.x+cap.w/2, ccy = cap.y+cap.h/2;
    const toPCx = pcx-ccx, toPCy = pcy-ccy, toPCDist = Math.hypot(toPCx,toPCy)||1;
    const toPCNx = toPCx/toPCDist, toPCNy = toPCy/toPCDist;
    const gi = s._ecSmallIdx || 0, isTopGroup = gi%2===0;
    s._ecFormation = _enemyCapFormation; s._ecFireMult = 1.0;
    switch (_enemyCapFormation) {
      case "vanguard": s._ecTx=ccx+toPCNx*220; s._ecTy=ccy+toPCNy*220; s._ecOrbitR=75; s._ecFireMult=0.80; break;
      case "rearguard": s._ecTx=ccx-toPCNx*200; s._ecTy=ccy-toPCNy*200; s._ecOrbitR=90; break;
      case "surround": s._ecTx=ccx; s._ecTy=ccy; s._ecOrbitR=150+(cap._assignedCount||0)*6; break;
      case "hunt": s._ecTx=capitalShipObj?capitalShipObj.x+capitalShipObj.w/2:pcx; s._ecTy=capitalShipObj?capitalShipObj.y+capitalShipObj.h/2:pcy; s._ecOrbitR=90; s._ecFireMult=0.85; break;
      case "intercept": { const la=allies.filter(a=>!a.dead); const tgt=la.length>0?la[gi%la.length]:null; s._ecTx=tgt?tgt.x+tgt.w/2:pcx; s._ecTy=tgt?tgt.y+tgt.h/2:pcy; s._ecOrbitR=75; break; }
      case "pincer": s._ecTx=pcx; s._ecTy=isTopGroup?Math.max(55,pcy-280):Math.min(worldBoundH()-55,pcy+280); s._ecOrbitR=50; break;
      case "standalone": { const la=allies.filter(a=>!a.dead); const tgt=la.length>0?la[gi%la.length]:null; s._ecTx=tgt?tgt.x+tgt.w/2:pcx; s._ecTy=tgt?tgt.y+tgt.h/2:pcy; s._ecOrbitR=85; break; }
      case "siege": s._ecTx=pcx; s._ecTy=pcy; s._ecOrbitR=620; break;
      case "wolfpack": s._ecTx=_wpTarget?_wpTarget.x+_wpTarget.w/2:pcx; s._ecTy=_wpTarget?_wpTarget.y+_wpTarget.h/2:pcy; s._ecOrbitR=55; s._ecFireMult=0.75; break;
      default: s._ecTx=pcx; s._ecTy=pcy; s._ecOrbitR=360; break;
    }
  });
  capEnemies.forEach(cap => { if (_enemyCapRegen>1.0) regenShieldFaces(cap, 0.015*(_enemyCapRegen-1.0)); });
}
function updateEnemies() {
  const _PX=player.x+player.w/2,_PY=player.y+player.h/2, _wing=window.gameMode==="story"&&allies.length>0;
  const smallList=enemies.filter(e=>isSmallEnemy(e.type)&&!e.dead);
  const totalSmall=smallList.length;
  enemies.forEach(e=>{
    const _foe=_wing?WING.foeOf(e):null, pcx=_foe?_foe.x+_foe.w/2:_PX, pcy=_foe?_foe.y+_foe.h/2:_PY;   // Story Mode: an enemy may go for one of your allies instead
    if(CB.tick(e)) return;
    if(e.type==="Echo"){ RIV.think(e); return; } if(EAT.think(e)) return;   // V1.28: it flies like you (rival.js)
    if(e._fb){ FOE.tick(e,pcx,pcy,_foe); return; }   // R9: Story Mode ships think for themselves (foes.js)
    if(e.isShadowComet){ updateShadowCometAI(e); regenShieldFaces(e, 0.01); return; }
    if(e.isShadowVengance){ updateShadowVenganceAI(e); regenShieldFaces(e, 0.008); return; }
    if(e.type==="Dreadnaught"){
      const _dyo=camOy();
      e.x=camOx()+GAME_W-Math.round(e.w*0.75);e.y+=e.vy;
      if(e.y<=_dyo){e.y=_dyo;e.vy=Math.abs(e.vy);}if(e.y+e.h>=_dyo+GAME_H){e.y=_dyo+GAME_H-e.h;e.vy=-Math.abs(e.vy);}
      if(Math.abs(e.vy)<e.speed*0.8)e.vy=e.speed*(e.vy>=0?1:-1);
      const targetRot=Math.atan2(pcy-e.y-e.h/2,pcx-e.x-e.w/2); let rotDiff=targetRot-(e.rotation||0);
      while(rotDiff>Math.PI)rotDiff-=Math.PI*2;while(rotDiff<-Math.PI)rotDiff+=Math.PI*2;
      e.rotation=(e.rotation||0)+Math.sign(rotDiff)*Math.min(Math.abs(rotDiff),e.turnSpeed||0.015);
      regenShieldFaces(e, 0.015 * (e._shieldRegenMult || 1));
      if(e.corrosionTimer>0){e.corrosionTimer--;e.hp-=(e.corrosionDPS||e.maxHp*0.0001);}
      e.turrets&&e.turrets.forEach(t=>{
        if(t.off) return;
        t.shootTimer--;if(t.shootTimer<=0&&t.weaponStats){
          let tx=e.x+t.rx,ty=e.y+t.ry; const _mp=CB.mountPos(e,t); if(_mp){tx=_mp.wx;ty=_mp.wy;}
          const pred=adaptivePredictAndRecord(e,pcx,pcy,player.vx||0,player.vy||0,tx,ty,t.weaponStats.speed||8);
          const dAngle=Math.atan2(pred.y-ty,pred.x-tx);
          let dSide=dAngle-(e.rotation||0);while(dSide>Math.PI)dSide-=Math.PI*2;while(dSide<-Math.PI)dSide+=Math.PI*2;
          const dSideMult=(Math.abs(Math.abs(dSide)-Math.PI/2)<Math.PI/4)?2.0:1.0;
          enemyBullets.push(...fireBullets({x:tx-1,y:ty-1,w:2,h:2},t.weaponStats,dAngle,false));
          t.shootTimer=t.fireRate*dSideMult;
        }
      });
      e.beamTimer--;
      const vkDef=ENEMIES.Dreadnaught;
      if(e.beamTimer===vkDef.beamWarningFrames){ const baseAngle=Math.atan2(pcy-e.y-e.h/2,pcx-e.x-e.w/2); const count=vkDef.beamCount||1; const spread=vkDef.beamSpread||0; e.beamWarningAngles=[]; for(let b=0;b<count;b++) e.beamWarningAngles.push(baseAngle+(b-(count-1)/2)*spread); }
      if(e.beamTimer<=0){
        const ecx=e.x+e.w/2,ecy=e.y+e.h/2;
        (e.beamWarningAngles||[]).forEach(angle=>{ const cos=Math.cos(angle),sin=Math.sin(angle); const ep=rayEndpoint(ecx,ecy,cos,sin); if(rayHitsRect(ecx,ecy,cos,sin,player))player.hp=-1; allies.forEach(a=>{if(rayHitsRect(ecx,ecy,cos,sin,a))a.hp=-1;}); beamFlashes.push({x1:ecx,y1:ecy,x2:ep.x,y2:ep.y,life:45,maxLife:45,color:"#ff2200",width:14}); });
        e.beamTimer=vkDef.beamCooldownFrames;e.beamWarningAngles=null;
        if(dreadnaughtEnraged) e.hp -= e.maxHp * 0.025;
      }
      const _dwd = !infiniteMode ? WAVES[currentWave-1] : null;
      if(_dwd && _dwd.dreadnaughtFinalWave) {
        if(!dreadnaughtReinforceTriggered && e.hp <= e.maxHp * 0.5) {
          dreadnaughtReinforceTriggered = true;
          const rList = _dwd.reinforceEnemies || [];
          rList.forEach(name=>{ const spx = camOx()+GAME_W*0.5+Math.random()*GAME_W*0.4; const spy = camOy()+40+Math.random()*(GAME_H-80); const re = createEnemyObject(name, spx, spy); if(re) enemies.push(re); });
          showSpecialToast("DREADNAUGHT CALLS REINFORCEMENTS!");
        }
        if(!dreadnaughtEnraged && e.hp <= e.maxHp * 0.25) { dreadnaughtEnraged = true; e.beamTimer = Math.min(e.beamTimer, 90); showSpecialToast("DREADNAUGHT ENRAGED!"); }
        if(dreadnaughtEnraged) e._enragedBeamCD = 360;
      }
      return;
    }
    resolveEnemyShotFeedback(e);
    if (e.corrosionTimer>0) { e.corrosionTimer--; e.hp -= (e.corrosionDPS||e.maxHp*0.0001); }
    if (e.staggerTimer>0) e.staggerTimer--;
    if (e.gravityPullTimer>0) { e.gravityPullTimer--; const gx=(e.gravityPullX||0)-(e.x+e.w/2), gy=(e.gravityPullY||0)-(e.y+e.h/2); const gd=Math.hypot(gx,gy)||1; e.vx=(e.vx||0)+gx/gd*1.8; e.vy=(e.vy||0)+gy/gd*1.8; }
    if(e.stunTimer>0) e.stunTimer--;
    else{
      const ecx=e.x+e.w/2,ecy=e.y+e.h/2; const dx=pcx-ecx,dy=pcy-ecy,dist=Math.hypot(dx,dy)||1;
      const ndx=dx/dist,ndy=dy/dist; const accel=getEnemyAccel(e),friction=0.92;
      if(isSmallEnemy(e.type)){
        e.archetypeTimer=(e.archetypeTimer||0)-1;
        if(e.archetype==="adaptive"&&e.archetypeTimer<=0){ e.archetypeMode=e.archetypeMode==="bruiser"?"skirmisher":"bruiser"; e.archetypeTimer=120+Math.floor(Math.random()*180); }
        const mode=e.archetypeMode||e.archetype||"skirmisher";
        let orbitR = mode==="skirmisher"||mode==="suppressor"?(mode==="suppressor"?600:360):mode==="bruiser"||mode==="interceptor"?120:260;
        let tx=pcx,ty=pcy;
        if(mode==="interceptor"&&allies.length>0){ let closestA=allies[0],cad=1e9; allies.forEach(a=>{const d=Math.hypot(a.x+a.w/2-ecx,a.y+a.h/2-ecy);if(d<cad){cad=d;closestA=a;}}); tx=closestA.x+closestA.w/2; ty=closestA.y+closestA.h/2; }
        if (e._ecFormation && e._ecTx !== undefined) { tx=e._ecTx; ty=e._ecTy; orbitR=e._ecOrbitR; }
        const myIdx=smallList.indexOf(e);
        if(e._capitalBoost>0){e._capitalBoost--;e.shootTimer=Math.max(0,(e.shootTimer||0)-2);}
        e.surroundAngle+=mode==="flanker"?0.03:0.018;
        if(mode==="flanker"){
          if(e.archetypeTimer<=0){e.flankerPhase=e.flankerPhase==="flank"?"normal":"flank";e.archetypeTimer=90+Math.floor(Math.random()*120);}
          if(e.flankerPhase==="flank"){ const sideAngle=Math.atan2(ty-ecy,tx-ecx)+(Math.random()>0.5?Math.PI/2:-Math.PI/2); const sideX=ecx+Math.cos(sideAngle)*180-e.w/2; const sideY=ecy+Math.sin(sideAngle)*180-e.h/2; const sd=Math.hypot(sideX-e.x,sideY-e.y)||1; e.vx+=(sideX-e.x)/sd*accel*3;e.vy+=(sideY-e.y)/sd*accel*3; }
        }
        { const orbitAngle=e.surroundAngle+(Math.PI*2*myIdx/Math.max(totalSmall,1)); const targetX=tx+Math.cos(orbitAngle)*orbitR-e.w/2; const targetY=ty+Math.sin(orbitAngle)*orbitR-e.h/2; const tdx=targetX-e.x,tdy=targetY-e.y,tDist=Math.hypot(tdx,tdy)||1; const _ease=Math.min(1,tDist/45); e.vx+=(tdx/tDist)*accel*2.2*_ease;e.vy+=(tdy/tDist)*accel*2.2*_ease; }
        if(dist<80){e.vx-=ndx*accel*5;e.vy-=ndy*accel*5;}
        smallList.forEach(other=>{ if(other===e)return; const odx=e.x-other.x,ody=e.y-other.y,od=Math.hypot(odx,ody)||1; if(od<85){e.vx+=(odx/od)*accel*1.5;e.vy+=(ody/od)*accel*1.5;} });
      } else {
        const eSize=ENEMIES[e.type]?.size||2; const isCapital = eSize >= 6;
        const strafeSign=(enemies.indexOf(e)%2===0)?1:-1;
        if(isCapital) {
          const CAPITAL_RANGE = 380 + eSize*10, CAPITAL_FLEE = 200; const strafeMult = eSize>=8 ? 0.35 : 0.55;
          if(dist < CAPITAL_FLEE) { e.vx -= ndx*accel*3; e.vy -= ndy*accel*3; }
          else if(dist > CAPITAL_RANGE + 80) { e.vx += ndx*accel*1.2; e.vy += ndy*accel*1.2; }
          else { e.vx += (-ndy*strafeSign)*accel*strafeMult; e.vy += (ndx*strafeSign)*accel*strafeMult; const re=dist-CAPITAL_RANGE; e.vx += ndx*(re/CAPITAL_RANGE)*accel*0.5; e.vy += ndy*(re/CAPITAL_RANGE)*accel*0.5; }
          enemies.forEach(other=>{ if(other===e||isSmallEnemy(other.type)||other.type==="Dreadnaught")return; const odx=e.x-other.x,ody=e.y-other.y,od=Math.hypot(odx,ody)||1; if(od<220){e.vx+=(odx/od)*accel*1.2;e.vy+=(ody/od)*accel*1.2;} });
          enemies.forEach(other=>{ if(other===e||!isSmallEnemy(other.type)||other.dead)return; const cd=Math.hypot(other.x+other.w/2-ecx,other.y+other.h/2-ecy); if(cd<350) other._capitalBoost=8; });
        } else {
          const TARGET_RANGE=430,FLEE_RANGE=260; const strafeMult=eSize>=4?0.85:1.0;
          if(dist<FLEE_RANGE){e.vx-=ndx*accel*4;e.vy-=ndy*accel*4;}
          else if(dist>TARGET_RANGE+100){e.vx+=ndx*accel*1.5;e.vy+=ndy*accel*1.5;}
          else{ e.vx+=(-ndy*strafeSign)*accel*1.8*strafeMult;e.vy+=(ndx*strafeSign)*accel*1.8*strafeMult; const re=dist-TARGET_RANGE; e.vx+=ndx*(re/TARGET_RANGE)*accel*0.8;e.vy+=ndy*(re/TARGET_RANGE)*accel*0.8; }
          enemies.forEach(other=>{ if(other===e||isSmallEnemy(other.type)||other.type==="Dreadnaught")return; const odx=e.x-other.x,ody=e.y-other.y,od=Math.hypot(odx,ody)||1; if(od<200){e.vx+=(odx/od)*accel;e.vy+=(ody/od)*accel;} });
        }
      }
      CB.behave(e,pcx,pcy,ecx,ecy,dist,ndx,ndy,accel);
      e.vx*=friction;e.vy*=friction; const spd=Math.hypot(e.vx,e.vy); if(spd>e.speed){e.vx*=e.speed/spd;e.vy*=e.speed/spd;}
      if(!isSmallEnemy(e.type)){ const dToPlayer=Math.hypot(pcx-e.x-e.w/2,pcy-e.y-e.h/2); if(Math.abs(dToPlayer-430)<60){e.vx*=0.88;e.vy*=0.88;} }
      e.x+=e.vx;e.y+=e.vy; const m=25;
      const _eBndW = usesOpenMap() ? (window.quadW||GAME_W) : GAME_W;
      const _eBndH = usesOpenMap() ? (window.quadH||GAME_H) : GAME_H;
      if(e.x<m)e.vx+=accel*1.5;if(e.x>_eBndW-e.w-m)e.vx-=accel*1.5;if(e.y<m)e.vy+=accel*1.5;if(e.y>_eBndH-e.h-m)e.vy-=accel*1.5;
      e.x=Math.max(0,Math.min(_eBndW-e.w,e.x));e.y=Math.max(0,Math.min(_eBndH-e.h,e.y));
    }
    regenShieldFaces(e, 0.015 * (e._shieldRegenMult || 1));
    if(e.type==="Healer"&&!e.stunTimer&&CB.sysOk(e,"emitter")){ const ehr=ENEMIES.Healer.healRadius||280; const ehp=ENEMIES.Healer.healPerFrame||8; enemies.forEach(other=>{ if(other===e||other.dead)return; const hd=Math.hypot(other.x+other.w/2-e.x-e.w/2,other.y+other.h/2-e.y-e.h/2); if(hd<ehr){ other.hp=Math.min(other.maxHp,other.hp+ehp*0.016); regenShieldFaces(other,0.04); if(window.gameMode==="story"&&other.mod) SH.replate(other,0.0012); } }); }
    const targetRot=Math.atan2(pcy-e.y-e.h/2,pcx-e.x-e.w/2); let rotDiff=targetRot-(e.rotation||0);
    while(rotDiff>Math.PI)rotDiff-=Math.PI*2;while(rotDiff<-Math.PI)rotDiff+=Math.PI*2;
    e.rotation=(e.rotation||0)+Math.sign(rotDiff)*Math.min(Math.abs(rotDiff),(e.turnSpeed||0.04)*(e.mod?SH.turnMul(e):1));
    if(typeof descentCulled==="function" && descentCulled(e)){ if((_hudFrame||0)%4!==0) return; }
    if(e.mod){ SH.tick(e,pcx,pcy); return; }   // R3: a modular ship fires from its own part guns
    const frMult=e.stunTimer>0?2:1;
    // ── Arena V2 §1: telegraph / burst gate ──────────────────────
    // Telegraph lives on the ENEMY, not the turret: a 10-turret Dominion must
    // flash once, not ten times out of phase.
    if(e._tgTimer===undefined){ e._tgTimer=0; e._tgActive=0; e._burstLeft=0; }
    const _fr0 = (e.turrets&&e.turrets[0]&&e.turrets[0].fireRate) || e.fireRate || 60;
    const _isBurst = _fr0 < BURST_FIRERATE_THRESHOLD;
    const _tgLen = telegraphFramesFor(e.turrets&&e.turrets[0]&&e.turrets[0].weaponStats);
    let _mayFire = true;
    if(isDistorted(e)){ _mayFire=false; }
    else if(e._tgActive>0){ e._tgActive--; _mayFire=false; }        // winding up
    else if(_isBurst){
      if(e._burstLeft>0){ _mayFire=true; }                     // mid-burst, keep firing
      else {
        e._tgTimer--;
        if(e._tgTimer<=0){ e._tgActive=_tgLen; e._burstLeft=3+Math.floor(Math.random()*3);
          e._tgTimer=BURST_COOLDOWN_MIN+Math.floor(Math.random()*(BURST_COOLDOWN_MAX-BURST_COOLDOWN_MIN)); }
        _mayFire=false;
      }
    } else {
      // slow firers telegraph each shot: arm the flash just before the turret is ready
      const _t0=e.turrets&&e.turrets[0];
      if(_t0 && _t0.shootTimer===_tgLen){ e._tgActive=_tgLen; _mayFire=false; }
    }
    e._tgLenCache=_tgLen;
    e.turrets&&e.turrets.forEach(t=>{
      if(t.off) return;
      if(!_mayFire){ if(t.shootTimer>0) t.shootTimer--; return; }
      t.shootTimer--;if(t.shootTimer<=0&&t.weaponStats){
        let tx=e.x+t.rx,ty=e.y+t.ry; const _mp=CB.mountPos(e,t); if(_mp){tx=_mp.wx;ty=_mp.wy;}
        const pred=adaptivePredictAndRecord(e,pcx,pcy,player.vx||0,player.vy||0,tx,ty,t.weaponStats.speed||8);
        const aimAngle=Math.atan2(pred.y-ty,pred.x-tx);
        const shipAngle=e.rotation||0; let sideAngle=aimAngle-shipAngle; while(sideAngle>Math.PI)sideAngle-=Math.PI*2;while(sideAngle<-Math.PI)sideAngle+=Math.PI*2;
        const isSideShot=Math.abs(Math.abs(sideAngle)-Math.PI/2)<Math.PI/4; const sideMult=isSideShot?2.0:1.0;
        if(t.weaponStats.hitscan){ const cos=Math.cos(aimAngle),sin=Math.sin(aimAngle); const ep=rayEndpoint(tx,ty,cos,sin); beamFlashes.push({x1:tx,y1:ty,x2:ep.x,y2:ep.y,life:12,maxLife:12,color:"#ffff88"}); if(rayHitsRect(tx,ty,cos,sin,player)){spawnRailgunEffect(player.x+player.w/2,player.y+player.h/2,t.weaponStats.size||3);applyDamage(player,{...t.weaponStats,damage:t.weaponStats.damage,category:"ballistic"});} allies.forEach(a=>{if(rayHitsRect(tx,ty,cos,sin,a)){applyDamage(a,{...t.weaponStats,damage:t.weaponStats.damage,category:"ballistic"});}}); }
        else enemyBullets.push(...fireBullets({x:tx-1,y:ty-1,w:2,h:2},t.weaponStats,aimAngle,false));
        e._hasFired=true;
        t.shootTimer=Math.round(t.fireRate*frMult*sideMult*(e._ecFireMult||1.0));
      }
    });
    if(_isBurst && _mayFire && e._burstLeft>0){
      e._burstAcc=(e._burstAcc||0)+1;
      if(e._burstAcc>=_fr0){ e._burstAcc=0; e._burstLeft--; }
    }
    if(e.type==="Dominion"){ if(CB.beamReady(e)) e.beamTimer--; CB.beamWarn(e,pcx,pcy); if(e.beamTimer<=0){ const ecx=e.x+e.w/2,ecy=e.y+e.h/2; const pred=adaptivePredictAndRecord(e,pcx,pcy,player.vx||0,player.vy||0,ecx,ecy,16); const angle=(e._bwAng!==undefined)?e._bwAng:Math.atan2(pred.y-ecy,pred.x-ecx); CB.beamClear(e); enemyBullets.push({x:ecx,y:ecy,vx:Math.cos(angle)*16,vy:Math.sin(angle)*16,w:14,h:14,damage:ENEMIES.Dominion.beamDamage,color:"#00aaff",category:"laser",weaponSize:10,penetration:9999,missile:true}); e.beamTimer=ENEMIES.Dominion.beamCooldownFrames||600; } }
  });
  CB.postMove();
}

// ============================================================
// BULLETS + COLLISIONS
// ============================================================
function updateBullets() {
  updateDebris();
  CB.step();
  tickAffixes();
  tickDistort();
  tickFaceFlashes(player);
  for(const a of allies) tickFaceFlashes(a);
  for(const e of enemies) tickFaceFlashes(e);
  [...playerBullets,...enemyBullets].forEach(b=>{ b.x+=b.vx||0;b.y+=b.vy||0; if(b.maxRange!==undefined){ b.distTraveled=(b.distTraveled||0)+Math.hypot(b.vx,b.vy); if(b.distTraveled>=b.maxRange)b.dead=true; } });
  beamFlashes.forEach(f=>f.life--); nukeRings.forEach(r=>{r.life--;r.r=r.maxR*(1-(r.life/r.maxLife));});
  nukeRings=nukeRings.filter(r=>r.life>0); beamFlashes=beamFlashes.filter(f=>f.life>0);
  updateHitEffects(); updateDeathEffects(); updateThrusterParticles(); window.tickAutoSave?.();
  const _bndW = usesOpenMap() ? (window.quadW||GAME_W) : GAME_W;
  const _bndH = usesOpenMap() ? (window.quadH||GAME_H) : GAME_H;
  const inBounds=b=>!b.dead&&b.x>-60&&b.x<_bndW+60&&b.y>-60&&b.y<_bndH+60;
  playerBullets=playerBullets.filter(inBounds); enemyBullets=enemyBullets.filter(inBounds);
}

function overlaps(a,b){ const acx=a.x+a.w/2, acy=a.y+a.h/2, bcx=b.x+b.w/2, bcy=b.y+b.h/2; const r=(Math.min(a.w,a.h)*0.45)+(b===player&&window.gameMode==="story"?ST.hurtW()*ST.T.aspect:Math.min(b.w,b.h))*0.45; return Math.hypot(acx-bcx,acy-bcy)<r; }

function checkCollisions() {
  debrisCollide(playerBullets); debrisCollide(enemyBullets);
  debrisPush(player);
  for(const a of allies) if(!a.dead) debrisPush(a);
  for(const e of enemies) if(!e.dead && !e.mod) debrisPush(e);   // a modular ship is not shoved by its own wreckage
  playerBullets.forEach(b=>{
    if(b.visualOnly||b.dead||b._noHit)return;
    enemies.forEach(e=>{
      if(e.dead||(e.mod?!SH.hit(e,b):e.kit&&!KIT.small(e)?!KIT.hit(e,b):(!overlaps(b,e)&&!(e.zones&&CB.near(e,b)))))return;
      if(b.missile&&b.aoeRadius>0){
        b.dead=true; const bx=b.x+b.w/2,by=b.y+b.h/2; FX.missileImpact(bx,by,b);
        enemies.forEach(target=>{ if(target.dead)return; const dist=target===e?0:Math.max(0,Math.hypot(target.x+target.w/2-bx,target.y+target.h/2-by)-(window.gameMode==="story"?Math.min(target.w,target.h)*0.45:0)); if(dist>b.aoeRadius)return;   // Story: a blast reaches a ship's edge, not just its centre
          const falloff=1-(dist/b.aoeRadius)*0.5;
          if(b.missileKind==="emp"){ if(target.shieldFaces) for(const f of Object.keys(target.shieldFaces)) target.shieldFaces[f]=0; target.shields=0; target.stunTimer=Math.max(target.stunTimer||0,180); }
          else { applyDamage(target,{...b,damage:(b.damage||0)*falloff,aoeRadius:0}); if(b.corrosion) target.corrosionTimer=600; }
          if(target.hp<=0){killEnemy(target,"splash");}
        });
        if(b.friendlyFire){ const playerDist=Math.hypot(player.x+player.w/2-bx,player.y+player.h/2-by); if(playerDist<b.aoeRadius) applyDamage(player,{...b,damage:(b.damage||0)*(1-playerDist/b.aoeRadius)*0.5,aoeRadius:0}); allies.forEach(a=>{ const d=Math.hypot(a.x+a.w/2-bx,a.y+a.h/2-by); if(d<b.aoeRadius) applyDamage(a,{...b,damage:(b.damage||0)*(1-d/b.aoeRadius)*0.5,aoeRadius:0}); }); }
        if(b.missileKind==="nuke"){ nukeRings.push({x:bx,y:by,r:0,maxR:b.aoeRadius,life:40,maxLife:40,color:"#ff4400"}); nukeRings.push({x:bx,y:by,r:0,maxR:b.aoeRadius*0.7,life:30,maxLife:30,color:"#ff8800"}); nukeRings.push({x:bx,y:by,r:0,maxR:b.aoeRadius*0.4,life:20,maxLife:20,color:"#ffff00"}); spawnDeathEffect({x:bx-60,y:by-60,w:120,h:120,type:"Bulwark"}); }
        else spawnDeathEffect({x:bx-30,y:by-30,w:60,h:60,type:"Raptor"});
        return;
      }
      if(b.piercing){ if(!b.hitSet)b.hitSet=new Set(); if(b.hitSet.has(e))return; b.hitSet.add(e); if(!b.lastEffectFrame||b.lastEffectFrame<frameCount){ spawnHitEffect(b.x+b.w/2,b.y+b.h/2,b); playHitSound(b.category); b.lastEffectFrame=frameCount; } }
      else { spawnHitEffect(b.x+b.w/2,b.y+b.h/2,b); playHitSound(b.category); b.dead=true; }
      applyDamage(e,b);
      if (b.missile) FX.missileImpact(b.x+b.w/2,b.y+b.h/2,b);
      if (b._isPlayerBullet) window.recordShotHit?.(b.category, false);
      if (b.chainHops > 0) {
        let hopsLeft = b.chainHops, lastHit = e, dmg = (b.damage || 0) * (b.chainDmgMult || 0.55); const alreadyHit = new Set([e]);
        while (hopsLeft-- > 0) { let nearest = null, nearestDist = b.chainRange || 160; enemies.forEach(t => { if (t.dead || alreadyHit.has(t)) return; const d = Math.hypot(t.x+t.w/2 - (lastHit.x+lastHit.w/2), t.y+t.h/2 - (lastHit.y+lastHit.h/2)); if (d < nearestDist) { nearestDist = d; nearest = t; } }); if (!nearest) break; alreadyHit.add(nearest);
          hitEffects.push({ x: lastHit.x+lastHit.w/2, y: lastHit.y+lastHit.h/2, tx: nearest.x+nearest.w/2, ty: nearest.y+nearest.h/2, life: 8, maxLife: 8, arc: true, color: b.color || "#44ffff" });
          applyDamage(nearest, { ...b, damage: dmg, chainHops: 0 }); dmg *= (b.chainDmgMult || 0.55); lastHit = nearest;
          if (nearest.hp <= 0) { killEnemy(nearest,"chain"); }
        }
      }
      if (!b.missile && b.aoeRadius > 0) {
        const bx = b.x+b.w/2, by = b.y+b.h/2;
        enemies.forEach(t => { if (t.dead || t === e) return; const d = Math.max(0, Math.hypot(t.x+t.w/2-bx, t.y+t.h/2-by) - (window.gameMode==="story"?Math.min(t.w,t.h)*0.45:0)); if (d > b.aoeRadius) return; const falloff = 1 - (d / b.aoeRadius) * 0.5;
          if (b.vortexPull) { t.gravityPullTimer = b.vortexPullDur || 60; t.gravityPullX = bx; t.gravityPullY = by; }
          applyDamage(t, { ...b, damage: (b.damage||0) * falloff, aoeRadius: 0 });
          if (t.hp <= 0) { killEnemy(t,"turret"); }
        });
        if (b.voidSelfDmg) { const pd = Math.hypot(player.x+player.w/2-bx, player.y+player.h/2-by); if (pd < b.aoeRadius) applyDamage(player, { ...b, damage: (b.damage||0)*(1-pd/b.aoeRadius)*0.5, aoeRadius: 0 }); }
        nukeRings.push({ x:bx, y:by, r:0, maxR:b.aoeRadius, life:30, maxLife:30, color: b.color||"#8800ff" });
      }
      if(e.hp<=0){ killEnemy(e,"bullet");
        if(e.isShadowComet) checkShadowCometDefeat(); if(e.isShadowVengance) checkShadowVenganceDefeat();
      }
    });
  });
  if(isDeployed && capitalShipObj && !capitalDestroyed) {
    enemyBullets.forEach(b=>{ if(b.dead||b.visualOnly)return; if(overlaps(b,capitalShipObj)){ if(Math.random()<(capitalShipObj.dodgeBase||0)) return; applyDamage(capitalShipObj, b); b.dead=true;
      if(capitalShipObj.hp<=0) { capitalDestroyed=true; capitalNoRespawn=2; spawnDeathEffect(capitalShipObj); playExplosion(8); capitalShipObj=null; isDeployed=false; showSpecialToast("CAPITAL DESTROYED — Ejected! Allies won't respawn for 2 waves."); }
    } });
  }
  enemyBullets.forEach(b=>{ if(b.dead)return; if(overlaps(b,player)){b.dead=true;applyDamage(player,b);} allies.forEach(a=>{ if(!a.dead&&overlaps(b,a)){applyDamage(a,b);if(a.hp<=0){ if(window.gameMode==="story") WING.lose(a); else { spawnDeathEffect(a);a.dead=true;window.recordAllyDeath?.(a.shipName||a.type); } }} }); });
  // ── PDC interception (rewritten) ──────────────────────────────
  // OLD: rolled pdcCount*0.03 EVERY FRAME, PER BULLET, and only compared X.
  // A 10-PDC hull gave 0.7^30 = 0.002% survival -> effectively total immunity.
  // NOW: a real rate of fire. One attempt per cooldown, true 2D range, hit chance.
  if(player.pdcCount>0 && !pdcDisabledThisWave){
    if(player._pdcTimer===undefined) player._pdcTimer=0;
    player._pdcTimer--;
    if(player._pdcTimer<=0){
      const pcx=player.x+player.w/2, pcy=player.y+player.h/2;
      let best=null,bestD=PDC_RANGE*PDC_RANGE;
      for(const b of enemyBullets){
        if(b.dead) continue;
        const dx=(b.x+(b.w||0)/2)-pcx, dy=(b.y+(b.h||0)/2)-pcy, d2=dx*dx+dy*dy;
        if(d2<bestD){ bestD=d2; best=b; }
      }
      if(best){
        if(Math.random()<PDC_HIT_CHANCE){ best.dead=true; spawnPdcSpark(best.x,best.y); }
        // cooldown regardless of hit: the mount has fired
        player._pdcTimer=Math.max(3,Math.round(60/(player.pdcCount*PDC_SHOTS_PER_SEC)));
      }
    }
  }
  playerBullets=playerBullets.filter(b=>!b.dead); enemyBullets=enemyBullets.filter(b=>!b.dead); if (window.gameMode === "story") for (const e of enemies) if (e.dead) SKIN.free(e); enemies=enemies.filter(e=>!e.dead);
  if(pingTarget&&pingTarget.dead) pingTarget=null; allies=allies.filter(a=>!a.dead);
}

// ============================================================
// DRAW
// ============================================================
function drawEntity(obj) {
  // Animated sprite cycling
  if (obj.animFrames && obj.animPattern) {
    if (obj._animTick === undefined) obj._animTick = 0;
    obj._animTick++;
    const patIdx = Math.floor(obj._animTick / (obj.animSpeed || 20)) % obj.animPattern.length;
    obj.img = getImage(obj.animFrames[obj.animPattern[patIdx]]);
  }
  const hasImg=obj.img&&obj.img.complete&&obj.img.naturalWidth>0;
  const cx=obj.x+obj.w/2,cy=obj.y+obj.h/2;
  ctx.save();ctx.translate(cx,cy);ctx.rotate((obj.rotation||0)+(obj.spriteAngleOffset||0));
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  if(obj.mod&&SH.drawBody(obj)){}   // R3: a modular ship draws its parts
  else if(hasImg){
    const nw=obj.img.naturalWidth, nh=obj.img.naturalHeight;
    if(nw>0&&nh>0){ const scale=Math.min(obj.w/nw, obj.h/nh); const dw=nw*scale, dh=nh*scale; ctx.drawImage(obj.img,-dw/2,-dh/2,dw,dh); }
    else ctx.drawImage(obj.img,-obj.w/2,-obj.h/2,obj.w,obj.h);
  }
  else{ctx.fillStyle=obj.color||"#fff";ctx.fillRect(-obj.w/2,-obj.h/2,obj.w,obj.h);}
  const isPlayer=obj===player, isAlly=obj.isAlly, isShadow=obj.isShadowComet, isCapitalAuto=obj._isCapitalAutopilot;
  const frameColor=isCapitalAuto?"#ffaa00":isPlayer?"#4488ff":isAlly?"#44ff88":isShadow?"#ff2200":"#ff4444";
  const hw=obj.w/2, hh=obj.h/2, cs=Math.min(hw,hh)*0.35, lw=2.5;
  ctx.strokeStyle=frameColor; ctx.lineWidth=lw;
  if (_glowFor(obj)) { ctx.shadowColor=frameColor; ctx.shadowBlur=6; }
  ctx.beginPath();
  ctx.moveTo(-hw,-hh+cs);ctx.lineTo(-hw,-hh);ctx.lineTo(-hw+cs,-hh);
  ctx.moveTo(hw-cs,-hh);ctx.lineTo(hw,-hh);ctx.lineTo(hw,-hh+cs);
  ctx.moveTo(-hw,hh-cs);ctx.lineTo(-hw,hh);ctx.lineTo(-hw+cs,hh);
  ctx.moveTo(hw-cs,hh);ctx.lineTo(hw,hh);ctx.lineTo(hw,hh-cs);
  ctx.stroke();
  ctx.restore();
  if(obj.stunTimer>0){ctx.fillStyle="rgba(160,80,255,0.25)";ctx.fillRect(obj.x,obj.y,obj.w,obj.h);}
  if(obj===player&&currentShipName==="Vengeance"&&player.revengeActive){ ctx.save(); ctx.globalAlpha=0.18+0.10*Math.abs(Math.sin(Date.now()/120)); ctx.fillStyle="#ff0044";ctx.shadowColor="#ff0044";ctx.shadowBlur=30; ctx.fillRect(obj.x-4,obj.y-4,obj.w+8,obj.h+8); ctx.restore(); }
  const bx=obj.x,bw=obj.w;
  if(obj.shieldFaces) drawShieldFaces(obj);
  else if(obj.maxShields>0){ ctx.fillStyle="#222";ctx.fillRect(bx,obj.y-17,bw,4); ctx.fillStyle="#0af";ctx.fillRect(bx,obj.y-17,bw*Math.max(0,obj.shields/obj.maxShields),4); }
  if(obj.maxArmor>0){ctx.fillStyle="#333";ctx.fillRect(bx,obj.y-12,bw,4);ctx.fillStyle="#ccc";ctx.fillRect(bx,obj.y-12,bw*Math.max(0,obj.armor/obj.maxArmor),4);}
  ctx.fillStyle="#222";ctx.fillRect(bx,obj.y-7,bw,4);
  ctx.fillStyle=obj.isHealer?"#44ffee":obj.corrosionTimer>0?"#ff8800":"#0f0";
  ctx.fillRect(bx,obj.y-7,bw*Math.max(0,obj.hp/obj.maxHp),4);
  if(!isPlayer&&!isAlly&&(obj.zones||obj.st||obj._hpFlash>0||obj.stunTimer>0||obj.corrosionTimer>0||obj._dr)) CB.drawStatus(obj);
  if(obj.archetype&&typeof ARCHETYPE_LABEL!=="undefined"){ const lbl=ARCHETYPE_LABEL[obj.archetype]||""; const col=(typeof ARCHETYPE_COLOR!=="undefined"&&ARCHETYPE_COLOR[obj.archetype])||"#fff"; ctx.save();ctx.font="bold 8px monospace";ctx.fillStyle=col; ctx.fillText(lbl,bx+2,obj.y-19);ctx.restore(); }
}

function drawBullets() {
  [...playerBullets,...enemyBullets].forEach(b=>{
    if(b._gn) return;   // Story Mode shots are drawn by GN.drawWorld
    if(b.vengeanceShot){ ctx.save(); ctx.globalAlpha=0.85; ctx.shadowColor="#ff0000";ctx.shadowBlur=14; ctx.strokeStyle="#ff0000";ctx.lineWidth=2; ctx.beginPath();ctx.arc(b.x+b.w/2,b.y+b.h/2,Math.max(2,b.w*0.3),0,Math.PI*2);ctx.stroke(); ctx.restore(); return; }
    ctx.fillStyle=b.color||"#fff";ctx.fillRect(b.x,b.y,b.w,b.h); if(b.missile){ctx.fillStyle="#ff4400";ctx.fillRect(b.x-6,b.y+1,6,b.h-2);}
  });
}

function drawNukeRings() {
  if (window.gameMode === "story") { if (nukeRings.length) { ctx.save(); ctx.globalCompositeOperation = "lighter"; for (const r of nukeRings) { const k = r.life / r.maxLife; LOOK.shock(ctx, r.x, r.y, Math.max(1, r.r), r.color, Math.min(1, k * 1.2)); if (k > 0.5) LOOK.light(ctx, r.x, r.y, Math.max(1, r.r * 0.9), r.color, (k - 0.5) * 0.8); } ctx.restore(); } return; }
  nukeRings.forEach(r=>{ const alpha=r.life/r.maxLife; ctx.save(); ctx.globalAlpha=alpha*0.85; ctx.strokeStyle=r.color; ctx.lineWidth=Math.max(2, 8*alpha); ctx.shadowColor=r.color; ctx.shadowBlur=20*alpha; ctx.beginPath(); ctx.arc(r.x,r.y,Math.max(1,r.r),0,Math.PI*2); ctx.stroke();
    if(alpha>0.6){ ctx.globalAlpha=(alpha-0.6)*2*0.3; ctx.fillStyle=r.color; ctx.beginPath(); ctx.arc(r.x,r.y,Math.max(1,r.r*0.5),0,Math.PI*2); ctx.fill(); } ctx.restore(); });
}

function drawBeamFlashes() { if (window.gameMode === "story") { ctx.save(); ctx.globalCompositeOperation = "lighter"; for (const f of beamFlashes) { const k = f.life / f.maxLife, w = (f.width || 4) * (0.35 + k * 0.65); LOOK.beam(ctx, f.x1, f.y1, f.x2, f.y2, Math.max(7, w * 3.1), f.color || "#88ddff", Math.min(1, k * 1.25)); if (f.life === f.maxLife || k > 0.6) LOOK.light(ctx, f.x1, f.y1, Math.max(10, w * 2.4), f.color || "#88ddff", k); } ctx.restore(); return; } beamFlashes.forEach(f=>{ const alpha=f.life/f.maxLife; ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=f.color||"#88ddff"; ctx.lineWidth=(f.width||4)*(0.5+alpha*0.5);ctx.shadowColor=f.color||"#88ddff";ctx.shadowBlur=24*alpha; ctx.beginPath();ctx.moveTo(f.x1,f.y1);ctx.lineTo(f.x2,f.y2);ctx.stroke();ctx.restore(); }); }

function drawBeamWarnings() {
  enemies.forEach(e=>{ if(e.type!=="Dreadnaught"||!e.beamWarningAngles)return; const ecx=e.x+e.w/2,ecy=e.y+e.h/2; const secs=Math.ceil(e.beamTimer/60); const pulse=0.35+0.55*Math.abs(Math.sin(Date.now()/120));
    e.beamWarningAngles.forEach(angle=>{ const cos=Math.cos(angle),sin=Math.sin(angle); const ep=rayEndpoint(ecx,ecy,cos,sin); ctx.save();ctx.globalAlpha=pulse;ctx.strokeStyle="#ff2200";ctx.lineWidth=10; ctx.setLineDash([24,14]);ctx.shadowColor="#ff4400";ctx.shadowBlur=30; ctx.beginPath();ctx.moveTo(ecx,ecy);ctx.lineTo(ep.x,ep.y);ctx.stroke(); ctx.setLineDash([]);ctx.restore(); });
    ctx.save();ctx.globalAlpha=0.9;ctx.fillStyle="#ff2200";ctx.font="bold 26px monospace";ctx.textAlign="center"; ctx.fillText("DREADNAUGHT BEAM — MOVE! ("+secs+"s)",GAME_W/2,60); ctx.textAlign="left";ctx.restore();
  });
}

function drawBoostHUD() {
  const bx=GAME_W-180,by=GAME_H-48;
  if(player.boosting){ const frac=player.boostTimer/player.boostDuration; ctx.fillStyle="rgba(0,180,255,0.18)";ctx.fillRect(bx,by,160,28); ctx.fillStyle="rgba(0,200,255,"+(0.5+0.5*Math.abs(Math.sin(Date.now()/80)))+")";ctx.fillRect(bx,by,160*frac,28); ctx.fillStyle="#00eeff";ctx.font="bold 14px monospace";ctx.fillText("BOOST",bx+6,by+19); }
  else if(player.boostCooldown>0){ const frac=1-player.boostCooldown/player.boostCooldownMax; ctx.fillStyle="rgba(80,80,80,0.4)";ctx.fillRect(bx,by,160,28); ctx.fillStyle="rgba(120,120,120,0.7)";ctx.fillRect(bx,by,160*frac,28); ctx.fillStyle="#888";ctx.font="bold 14px monospace";ctx.fillText("BOOST CD "+(player.boostCooldown/60).toFixed(1)+"s",bx+6,by+19); }
  else { ctx.fillStyle="rgba(0,255,120,0.25)";ctx.fillRect(bx,by,160,28); ctx.fillStyle="#00ff88";ctx.font="bold 14px monospace"; ctx.fillText(IS_MOBILE?"BOOST READY":"BOOST READY [SHIFT]",bx+6,by+19); }
  { const dodgeNow=player.boosting?player.dodgeBoosted:player.dodgeBase; ctx.fillStyle="#ffcc00";ctx.font="12px monospace"; ctx.fillText("DODGE "+Math.round(dodgeNow*100)+"%",bx+6,by+44); }
}

function render() {
  // In universe mode, skip rendering if not playing — EXCEPT during quantum phases which need overlay
  if (window.gameMode === "universe" && state !== "playing") {
    const inQuantum = typeof uniState !== "undefined" && uniState === "quantum";
    const inTravel = typeof _uniQuantumPhase !== "undefined" && _uniQuantumPhase === "travel";
    if (!inQuantum) return;
    if (inTravel) return; // map loop handles travel cutscene entirely — don't interfere
    // Launch/arrive phases: draw star background + quantum overlay only
    if (!_starCanvas) _buildStarBg(); ctx.drawImage(_starCanvas, 0, 0);
    if (typeof _uniRenderQuantumOverlay === "function") {
      _uniRenderQuantumOverlay(ctx, GAME_W, typeof GAME_H !== "undefined" ? GAME_H : 720);
    }
    return;
  }

  if (state === "menu" && typeof UI !== "undefined") { UI.scene(ctx); return; }   // the moving scene behind the menus
  if (window.gameMode === "story" && state === "playing" && CUT.S.on && CUT.draw(ctx)) return;      // a scene covers everything: nothing behind it is drawn
  _shadowsCrowd = (enemies.length + allies.length) > 12;
  if (window.gameMode === "story") ST.drawBackdrop(ctx);
  else { if (!_starCanvas) _buildStarBg(); ctx.drawImage(_starCanvas, 0, 0); }
  if(state==="shadowCometCutscene"){ drawShadowCometCutscene(); return; }
  if(state==="shadowVenganceCutscene"){ drawShadowVenganceCutscene(); return; }
  if(state==="waveTransition"){
    allies.forEach(drawEntity);drawEntity(player);drawDeathEffects();FX.draw();
    const secs=Math.ceil(waveTransitionTimer/60);
    ctx.fillStyle="rgba(0,0,0,0.55)";ctx.fillRect(GAME_W/2-320,GAME_H/2-55,640,110);
    ctx.textAlign="center"; ctx.fillStyle="#0af";ctx.font="bold 30px monospace";ctx.fillText(waveTransitionText,GAME_W/2,GAME_H/2-8);
    ctx.fillStyle="#fff";ctx.font="20px monospace";ctx.fillText("Next wave in "+secs+"s  —  Shields & armor restored",GAME_W/2,GAME_H/2+28);
    ctx.textAlign="left";return;
  }
  if(state!=="playing")return;

  // Camera offset for universe mode
  const _isUni = usesOpenMap();
  updateShake();
  if (_isUni) { ctx.save(); if (window.gameMode === "story") { ST.camTransform(ctx, _shakeX, _shakeY); ST.drawGrid(ctx); } else ctx.translate(-window.camX + _shakeX, -window.camY + _shakeY); }
  else if (_shakeOn) { ctx.save(); ctx.translate(_shakeX, _shakeY); }

  if(!_isUni && currentShipName==="Vengeance"&&player.revengeActive){ ctx.save();ctx.globalAlpha=0.07;ctx.fillStyle="#ff0000";ctx.fillRect(0,0,GAME_W,GAME_H);ctx.restore(); }
  if(!_isUni && pdcDisabledThisWave){ ctx.save();ctx.globalAlpha=0.7;ctx.fillStyle="#ff2200";ctx.font="bold 13px monospace"; ctx.fillText("TURRETS DISABLED",10,GAME_H-30);ctx.restore(); }
  drawDebris(); CB.draw();
  const _story = window.gameMode === "story";
  drawThrusterParticles(); if (_story) { FOE.draw(ctx); enemies.forEach(LOOK.ship); allies.forEach(LOOK.ship); RIV.draw(ctx); } else { enemies.forEach(drawEntity); allies.forEach(drawEntity); }
  if(isDeployed && capitalShipObj && !capitalDestroyed) drawEntity(capitalShipObj);
  try{ if(typeof descentDrawWorld==="function") descentDrawWorld(); }catch(e){}
  if (_story) { WING.draw(ctx); RIG.draw(ctx); LOOK.ship(player); LOOK.telegraphs(); LOOK.bullets(); GN.drawWorld(ctx); }
  else { drawAffixAuras(); drawDistortMeters(); drawEntity(player); drawRailgunCharge(); drawTelegraphs(); drawDodgeAura(); drawTargetLock(); drawAimArrow(); drawAimCursor(); drawBullets(); }
  drawNukeRings(); drawBeamFlashes(); drawHitEffects(); drawDeathEffects(); drawBeamWarnings(); CB.drawOver(); SH.drawOver(); if (_story) { LOOK.explosions(ctx); IMP.draw(ctx); EAT.over(ctx); } FX.draw();

  // Restore camera offset before drawing HUD (HUD is screen-space)
  if (_isUni || _shakeOn) { ctx.restore(); }

  // Screen-space HUD. These MUST be outside the camera transform or they
  // render at world coordinates and scroll away with the map.
  if(window.gameMode!=="story"){ drawHeatBar(); drawReloadBar(); drawAmmoCounter(); }   // Story Mode has its own gun gauges (guns.js)
  try{ if(typeof descentDrawHUD==="function") descentDrawHUD(); }catch(e){}

  if (window.gameMode === "story") { LOOK.dust(ctx); NOX.draw(ctx); IMP.edge(ctx); A2.title(ctx); ST.drawHUD(ctx); }
  else if (_isUni) {
    // Universe overlay: asteroids, station, POIs, mining beam, universe HUD
    if (typeof uniRenderOverlay === "function") uniRenderOverlay();
    // Quantum overlay renders even when state is not playing (launch/arrive phases)
    if (typeof _uniRenderQuantumOverlay === "function" && typeof uniState !== "undefined" && uniState === "quantum") {
      _uniRenderQuantumOverlay(ctx, GAME_W, typeof GAME_H !== "undefined" ? GAME_H : 720);
    }
    // Boost bar works in universe too
    drawBoostHUD();
  } else {
    // Arena HUD
    drawBoostHUD(); drawSpecialHUD(); drawCapitalStatusHUD(); drawEnemyCapFormationHUD();
    ctx.fillStyle="rgba(255,255,255,0.4)";ctx.font="18px monospace";
    ctx.fillText(infiniteMode?"Wave "+currentWave+" (Infinite)":"Wave "+currentWave+" / "+WAVES.length,10,GAME_H-12);
  }
  FX.drawScreen();   // low-hull warning, chromatic hit flash, boss slow-mo vignette, Descent threat arrows
}

// ============================================================
// HUD + LOOP
// ============================================================
function getMissileKindsInRack() { const seen = [], rack = player?.missileRack || []; rack.forEach(e => { if (!seen.includes(e.kind)) seen.push(e.kind); }); return seen; }

function showNotification(text, color, atBottom) {
  let el = document.getElementById("gameNotif");
  if (!el) { el = document.createElement("div"); el.id = "gameNotif"; el.style.cssText = "position:fixed;top:18%;left:50%;transform:translateX(-50%);font:bold 18px monospace;padding:7px 22px;border-radius:8px;pointer-events:none;z-index:8000;transition:opacity 0.4s;max-width:90vw;text-align:center;box-sizing:border-box"; document.body.appendChild(el); }
  // Long informational toasts go to the bottom so they never cover a menu title or the play area.
  if (window.gameMode === "story" && state === "playing") atBottom = false;   // the gun strip lives down there
  el.style.top = atBottom ? "auto" : "18%"; el.style.bottom = atBottom ? "16px" : "auto"; el.style.fontSize = atBottom ? "13px" : "18px";
  el.textContent = text; el.style.color = color || "#fff"; el.style.background = "rgba(0,0,0,0.75)"; el.style.border = "1.5px solid " + (color || "#888"); el.style.opacity = "1";
  clearTimeout(el._t); el._t = setTimeout(() => { el.style.opacity = "0"; }, atBottom ? 3500 : 1600);
}

function cycleMissileKind() {
  if (!player || !player.missileRack) return; const kinds = getMissileKindsInRack(); if (kinds.length === 0) return;
  const cur = player.missileActiveKind, idx = kinds.indexOf(cur); player.missileActiveKind = kinds[(idx + 1) % kinds.length]; updateHUD();
  const mk = (typeof MISSILE_KINDS !== "undefined" && MISSILE_KINDS[player.missileActiveKind]) || {};
  const kc = player.missileActiveKind==="nuke"?"#ff4400":player.missileActiveKind==="emp"?"#44ffcc":player.missileActiveKind==="micro"?"#ffcc44":player.missileActiveKind==="cluster"?"#ff88ff":"#aaddff";
  const count = player.missileRack.filter(e=>e.kind===player.missileActiveKind).length;
  showNotification("> " + (mk.name || player.missileActiveKind) + " ×" + count, kc);
}

function updateHUD() {
  const inGame = state==="playing"||state==="waveTransition"||state==="shadowCometCutscene"||state==="shadowVenganceCutscene";
  const showArenaHUD = inGame && window.gameMode !== "universe";
  document.getElementById("hud").style.display = showArenaHUD ? "block" : "none";
  document.getElementById("inGameBack").style.display = showArenaHUD ? "block" : "none";
  if (!showArenaHUD) return;
  document.getElementById("health").textContent = Math.max(0,Math.floor(player.hp||0));
  document.getElementById("armorHUD").textContent = Math.max(0,Math.floor(player.armor||0));
  document.getElementById("shields").textContent = Math.max(0,Math.floor(player.shields||0));
  document.getElementById("money").textContent = money;
  document.getElementById("wave").textContent = currentWave;
  { const rack = player.missileRack || []; const mkDefs = typeof MISSILE_KINDS !== "undefined" ? MISSILE_KINDS : {};
    if (rack.length === 0) player.missileActiveKind = null;
    else if (!player.missileActiveKind || !rack.some(e=>e.kind===player.missileActiveKind)) player.missileActiveKind = rack[0]?.kind || null;
    const curKind = player.missileActiveKind; const curName = curKind ? (mkDefs[curKind]?.name || curKind) : "—";
    const counts = {}; rack.forEach(e => { counts[e.kind] = (counts[e.kind]||0)+1; });
    const countStr = Object.entries(counts).map(([k,n]) => { const nm = mkDefs[k]?.name || k; return (k === curKind ? "> " : "") + nm + ":" + n; }).join("  ");
    const el = document.getElementById("missiles"); if (el) el.textContent = rack.length > 0 ? ("Current: " + curName + "  |  " + countStr) : "0";
  }
  const dBtn = document.getElementById("deployBtn");
  if (dBtn) { const showDeploy = isCapitalShip() || isDeployed; dBtn.style.display = showDeploy ? "block" : "none"; dBtn.textContent = isDeployed ? "RECALL" : "DEPLOY"; dBtn.style.opacity = (!isDeployed && !deployedShipAvail) ? "0.4" : "1"; }
}

function setPlayerMissileKind(k) { if(player) player.missileKind=k; }
function isCapitalShip() { return typeof CAPITAL_SHIPS !== "undefined" && CAPITAL_SHIPS.has(currentShipName); }

function cycleFormation() {
  const base = ["behind","front","surround","standalone"];
  const capitalExtra = isCapitalShip() ? ["defend_capital"] : [];
  const deployedExtra = (isCapitalShip() && isDeployed) ? ["defend_deployed"] : [];
  const modes = [...base, ...capitalExtra, ...deployedExtra];
  const idx = modes.indexOf(allyFormation); allyFormation = modes[(idx+1) % modes.length];
  const labels = { behind:"< BEHIND", front:"> FRONT", surround:"SURROUND", standalone:"STANDALONE", defend_capital:"DEF. CAPITAL", defend_deployed:"DEF. DEPLOYED" };
  const btn = document.getElementById("formationBtn"); if(btn) btn.textContent = labels[allyFormation] || allyFormation;
  let toast = document.getElementById("formationToast");
  if(!toast){ toast = document.createElement("div"); toast.id = "formationToast"; toast.style.cssText = "position:fixed;top:50px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.85);color:#0af;font:bold 16px monospace;padding:6px 18px;border:1px solid #0af;border-radius:4px;z-index:9999;pointer-events:none;transition:opacity 0.4s"; document.body.appendChild(toast); }
  toast.textContent = labels[allyFormation] || allyFormation; toast.style.opacity = "1"; clearTimeout(toast._t); toast._t = setTimeout(() => toast.style.opacity = "0", 1500);
}


// Logic is tuned per-frame at 60Hz. On a 120/144Hz screen requestAnimationFrame
// fires 2-2.4x as often, which made everything run that much faster. Accumulate
// real time and only step once a 60Hz tick is due (render stays in the step).
const GAME_STEP_MS = 1000/60;
let _stepAcc = 0, _stepPrev = 0;
// PACE (V1.37): when a screen shows a new picture and when the game makes a step are not the same moments, and the eye sees the difference as a stutter.
//   - the real time between two pictures always shakes a little. It is measured (r) and snapped, so on a 60 or 120 Hz screen it is exactly one step per picture or per two
//   - on every other screen (75, 90, 144, 165 Hz), in slow motion and with the weapon wheel open, ships, shots and the camera are drawn between two steps
// SUB: this picture has no step of its own. Whatever counts down while it draws must not count then.
var SUB = false;
const PACE = { r: GAME_STEP_MS, buf: [], even: true, m: 1, cost: 0, sub: 0, a: 1 };
function _paceDt(dt) {
  const P = PACE; if (dt > 2 && dt < 60) { P.buf.push(dt); if (P.buf.length >= 50) {
    const b = P.buf.sort((x, y) => x - y), q = b.slice(12, 32).reduce((s, v) => s + v, 0) / 20; P.buf = []; const k = q / GAME_STEP_MS, up = Math.max(1, Math.round(k)), dn = Math.max(1, Math.round(1 / k));
    if (k > 0.96 && Math.abs(k - up) / k < 0.04) { P.r = GAME_STEP_MS * up; P.even = true; P.m = 1; } else if (k < 1 && Math.abs(1 / k - dn) * k < 0.04) { P.r = GAME_STEP_MS / dn; P.even = true; P.m = dn; } else { P.r = q; P.even = false; P.m = 1 / k; } } }
  const n = Math.round(dt / P.r); return n >= 1 && n < 8 && Math.abs(dt / P.r - n) < 0.3 ? n * P.r : dt;
}
// should this moment be drawn between steps?
function _between() { return state === "playing" && window.gameMode === "story" && gameSettings.smooth !== false && !gamePaused && PACE.cost < PACE.r * 0.5 && (!PACE.even || PACE.m > 1 && !IS_MOBILE || FX.timeScale() < 0.98 || ST.timeK() < 0.98); }
function _snapObjs(f) { if (player) f(player); for (const l of [enemies, allies, playerBullets, enemyBullets, debris]) for (let i = 0; i < l.length; i++) f(l[i]); }
function _snapWas() { _snapObjs(o => { o._ox = o.x; o._oy = o.y; o._or = o.rotation; }); const c = ST.S.cam; c._ox = c.x; c._oy = c.y; c._oz = c.zt; }
function renderAt(a) {                                         // a: how far from the last step to this one, 0 to 1
  if (a >= 0.999) { render(); return; } const c = ST.S.cam, L = (p, q) => p + (q - p) * a, far = (o) => o._ox === undefined || Math.abs(o.x - o._ox) + Math.abs(o.y - o._oy) > 160;
  _snapObjs(o => { o._cx = o.x; o._cy = o.y; o._cr = o.rotation; if (far(o)) return; o.x = L(o._ox, o.x); o.y = L(o._oy, o.y); if (o._or !== undefined && o.rotation !== undefined) { const d = Math.atan2(Math.sin(o.rotation - o._or), Math.cos(o.rotation - o._or)); if (Math.abs(d) < 1.2) o.rotation = o._or + d * a; } });
  const cx = c.x, cy = c.y, cz = c.zt, cut = c._ox === undefined || Math.abs(c.x - c._ox) + Math.abs(c.y - c._oy) > 300; if (!cut) { c.x = L(c._ox, cx); c.y = L(c._oy, cy); c.zt = L(c._oz, cz); }
  try { render(); } finally { c.x = cx; c.y = cy; c.zt = cz; _snapObjs(o => { if (o._cx === undefined) return; o.x = o._cx; o.y = o._cy; o.rotation = o._cr; o._cx = undefined; }); }
}
// ── Game states ───────────────────────────────────────────────
// Every state change goes through setState so there is one place to hook into.
const GAME_STATES = ["menu", "playing", "waveTransition", "gameover", "shop", "shadowCometCutscene", "shadowVenganceCutscene"];
function _pausableState(s) { return s === "playing" || s === "waveTransition" || s === "shadowCometCutscene" || s === "shadowVenganceCutscene"; }
function setState(s) {
  if (!GAME_STATES.includes(s)) console.warn("unknown game state:", s);
  state = s;
  if (s === "menu" || s === "gameover") { FX.clear(); IMP.clear(); }
  if (gamePaused && !_pausableState(s)) _closePause();   // leaving a run always ends the pause
}

// ── Pause ─────────────────────────────────────────────────────
// Pause is a flag, not a state: every state keeps its own meaning and gameLoop
// simply stops stepping (and so stops game time) while the flag is set.
function canPause() {
  return _pausableState(state) && window.gameMode !== "universe" && !(typeof cardPending !== "undefined" && cardPending);
}
let _uiHiddenByPause = false;
function _showPauseUI(on) {
  // Touch controls sit above ordinary menus (z-index 999); hide them while paused.
  const mui = document.getElementById("mobileUI");
  if (mui) {
    if (on && mui.style.display !== "none") { mui.style.display = "none"; _uiHiddenByPause = true; }
    else if (!on && _uiHiddenByPause) { _uiHiddenByPause = false; if (_pausableState(state)) mui.style.display = "block"; }
  }
  const m = document.getElementById("pauseMenu"); if (m) m.style.display = on ? "block" : "none"; document.body.classList.toggle("halt", !!on);
  if (!on) { const s = document.getElementById("settingsMenu"); if (s) s.style.display = "none"; }
  const b = document.getElementById("pauseBtn"); if (b) b.textContent = on ? "\u25B6 Resume" : "\u275A\u275A Pause";
}
function pauseGame() {
  if (gamePaused || !canPause()) return;
  gamePaused = true; mouse.down = false; for (const k in keys) keys[k] = false; Input.releaseAll();
  _showPauseUI(true);
  if (typeof UI !== "undefined") UI.pauseInfo();
}
function resumeGame() {
  if (!gamePaused) return;
  gamePaused = false; _stepPrev = 0; mouse.down = false; for (const k in keys) keys[k] = false; Input.releaseAll();
  _showPauseUI(false);
}
function _closePause() { gamePaused = false; _showPauseUI(false); }
function togglePause() { if (gamePaused) resumeGame(); else pauseGame(); }
function _pauseKey(e) {
  const s = document.getElementById("settingsMenu");
  if (s && s.style.display === "block") { if (e.code === "Escape") closeSettings(); return; }
  togglePause();
}
// Switching tab or window pauses a run by itself (works on phones too).
window.addEventListener("blur", () => { if (canPause() && !SCR.turning()) pauseGame(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && canPause()) pauseGame(); });
// Out of sight, out of earshot: the music stops when you leave the app and comes back with you. An iPhone calls it "interrupted" after a call or a locked screen, and only a touch wakes it
function audioAsleep() { return !!audioCtx && audioCtx.state !== "running" && audioCtx.state !== "closed"; }
function audioWake() { if (audioAsleep() && !document.hidden) { try { const p = audioCtx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } }
document.addEventListener("visibilitychange", () => { if (typeof audioCtx === "undefined" || !audioCtx) return; if (document.hidden) { try { const p = audioCtx.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } else audioWake(); });
for (const k of ["pointerdown", "touchend", "keydown"]) document.addEventListener(k, audioWake, { capture: true, passive: true });

// ── Settings screen ───────────────────────────────────────────
let _settingsFrom = "top";
function openSettings(from) {
  _settingsFrom = from || "top";
  for (const id of ["topMenu", "pauseMenu"]) { const el = document.getElementById(id); if (el) el.style.display = "none"; }
  const s = document.getElementById("settingsMenu"); if (s) s.style.display = "block";
  renderSettings();
}
function closeSettings() {
  const s = document.getElementById("settingsMenu"); if (s) s.style.display = "none";
  const back = document.getElementById(_settingsFrom === "pause" && gamePaused ? "pauseMenu" : "topMenu");
  if (back) back.style.display = "block";
}
function renderSettings() {
  const el = document.getElementById("settingsBody"); if (!el) return;
  UI.settings(el);      // ui.js
}

// One thrown error used to stop requestAnimationFrame for good (frozen game).
// Now the frame is guarded: the error is logged, counted, and the loop goes on.
let _errCount = 0, _errRun = 0, _errToastAt = 0;
function _frameError(err) {
  _errCount++; _errRun++;
  window.__ghErrors = { count: _errCount, last: (err && err.message) || String(err) };
  if (_errRun === 1 || _errRun % 120 === 0) console.error("frame error (game kept running):", err);
  const t = Date.now();
  if (t - _errToastAt > 5000) { _errToastAt = t; try { showNotification("Something broke. Error logged, game still running.", "#ff6644"); } catch (e) {} }
}
// F3 debug overlay (desktop): FPS, logic steps per second, state, counts, error counter.
let _dbgEl = null, _dbgOn = false, _dbgT = 0, _dbgRaf = 0, _dbgFrames = 0, _dbgFps = 0, _dbgSteps = 0;
function toggleDebugOverlay() {
  _dbgOn = !_dbgOn;
  if (!_dbgEl) {
    _dbgEl = document.createElement("div");
    _dbgEl.id = "debugOverlay";
    _dbgEl.style.cssText = "position:fixed;left:6px;bottom:6px;z-index:9999;background:rgba(0,0,0,0.7);color:#7fff9f;font:11px/1.35 monospace;padding:5px 8px;border-radius:4px;pointer-events:none;white-space:pre";
    document.body.appendChild(_dbgEl);
  }
  _dbgEl.style.display = _dbgOn ? "block" : "none";
}
function _updateDebugOverlay(now) {
  if (!_dbgOn) return;
  _dbgRaf++;
  if (now - _dbgT < 500) return;
  const dt = (now - _dbgT) / 1000; _dbgT = now;
  _dbgFps = Math.round(_dbgRaf / dt); _dbgRaf = 0;
  const steps = Math.round((frameCount - _dbgFrames) / dt); _dbgFrames = frameCount; _dbgSteps = steps;
  const n = a => (typeof a !== "undefined" && a ? a.length : 0);
  _dbgEl.textContent =
    "fps " + _dbgFps + "  logic/s " + _dbgSteps + "\n" +
    "state " + state + "  mode " + window.gameMode + "  wave " + (typeof currentWave !== "undefined" ? currentWave : "-") + "\n" +
    "enemies " + n(enemies) + "  allies " + n(allies) + "\n" +
    "bullets " + (n(playerBullets) + n(enemyBullets)) + "  fx " + (n(hitEffects) + n(deathEffects)) + "  debris " + n(debris) + "\n" +
    (() => { const s = FX.stats(); return "feel particles " + s.particles + "  rings " + s.rings + "  numbers " + s.texts + (s.hold ? "  HOLD " + s.hold : "") + (s.slow < 1 ? "  slow " + s.slow.toFixed(2) : "") + (s.special ? "  special " + s.special : "") + "\n"; })() +
    (() => { const i = Input.info(), h = player && player.handling ? describeHandling(player.handling) : null;
      return "input " + (i.on ? "pad (" + i.mapping + ")" : "keys+mouse") + "  aim " + i.aim + (i.menu ? "  menu" : "") + "\n" +
        "ship " + currentShipName + (h ? "  " + player.handling.role + "  top " + h.topSec.toFixed(2) + "s  coast " + h.coastSec.toFixed(2) + "s" : "") + "\n"; })() +
    "errors " + _errCount + (window.__ghErrors ? "  last: " + window.__ghErrors.last : "");
}
// Story Mode: as many steps as are due (never more than three: a slow phone that draws 20 pictures a second still plays at full speed), then one picture
function _storyFrame() {
  const E = GAME_STEP_MS - 0.6; let n = 0, held = false; for (; n < 3 && _stepAcc >= E && state === "playing" && !gamePaused; n++) { _stepAcc -= GAME_STEP_MS; if (FX.hold()) { held = true; continue; } _snapWas(); frameCount++; ST.frame(); const c = ST.S.cam; c._vx = c.x - c._ox; c._vy = c.y - c._oy; } if (_stepAcc > GAME_STEP_MS * 3 || _stepAcc < 0 && _stepAcc > -1) _stepAcc = 0;
  const mid = _between(), stop = FX.frozen(); if (!n && (!mid || stop)) return; if (state !== "playing") { render(); return; }
  SUB = !n; if (SUB) PACE.sub++; const t = performance.now(), a = mid && !stop && !held ? Math.max(0, Math.min(1, _stepAcc / GAME_STEP_MS)) : 1; PACE.a = a; try { renderAt(a); } finally { SUB = false; } PACE.cost += (performance.now() - t - PACE.cost) * 0.05;
  if (IS_MOBILE && n && frameCount % 15 === 0) { const ui = document.getElementById("mobileUI"); if (ui) { const idle = Date.now() - lastTouchTime > 4000; ui.style.opacity = idle ? "0.3" : "1.0"; ui.style.transition = "opacity 0.6s"; } }
}
function gameLoop(now) {
  try { _gameFrame(now); _errRun = 0; }
  catch (err) { _frameError(err); for (let i = 0; i < 30; i++) ctx.restore(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; requestAnimationFrame(gameLoop); return; }      // a frame that broke halfway must not leave its zoom behind for the next one
  _updateDebugOverlay(typeof now === "number" ? now : performance.now());
}
function _gameFrame(now) {
  MUS.poll();        // the music plans its next moment ahead, every drawn frame
  Input.poll(now);   // controller: read buttons, walk menus, pause. Runs every animation frame.
  if (window.gameMode === "story") ST.poll();   // the weapon wheel
  if (typeof now === "number") {
    if (_stepPrev === 0) { _stepPrev = now; _stepAcc = GAME_STEP_MS; }
    perfWatch(now - _stepPrev); const _dt = window.gameMode === "story" ? Math.min(100, _paceDt(now - _stepPrev)) : Math.min(100, now - _stepPrev); _stepPrev = now;
    if (!gamePaused) FX.tickReal(_dt);          // slow motion runs on real time
    _stepAcc += _dt * FX.timeScale() * (window.gameMode === "story" ? ST.timeK() : 1);
    if (window.gameMode === "story" && state === "playing" && !gamePaused) { _storyFrame(); requestAnimationFrame(gameLoop); return; }
    if (_stepAcc < GAME_STEP_MS - 2) { requestAnimationFrame(gameLoop); return; }
    _stepAcc -= GAME_STEP_MS; if (window.gameMode !== "story" ? _stepAcc > GAME_STEP_MS : _stepAcc > GAME_STEP_MS * 3) _stepAcc = 0;
  }
  if (gamePaused) { render(); requestAnimationFrame(gameLoop); return; }   // frozen: no logic step, so no game time passes
  if (FX.hold()) { render(); requestAnimationFrame(gameLoop); return; }      // hit-stop: a few frozen ticks on big kills, no game time passes either
  frameCount++;
  if(state==="shadowCometCutscene"){ updateShadowCometCutscene(); updateDeathEffects(); render(); updateHUD(); requestAnimationFrame(gameLoop); return; }
  if(state==="shadowVenganceCutscene"){ updateShadowVenganceCutscene(); updateDeathEffects(); render(); updateHUD(); requestAnimationFrame(gameLoop); return; }
  if(state==="playing"){
    if (window.gameMode === "story") {
      ST.frame();
      // a slow phone that draws 30 or 20 frames a second still plays at full speed: catch up with up to two more steps before drawing
      for (let k = 0; k < 2 && typeof now === "number" && _stepAcc >= GAME_STEP_MS - 2 && state === "playing" && !gamePaused && !FX.hold(); k++) { _stepAcc -= GAME_STEP_MS; frameCount++; ST.frame(); }
    }
    else if (window.gameMode === "universe") {
      // Universe mode — game.js handles movement, combat, particles
      // universe.js handles fuel, mining, stations, patrols, map
      updatePlayer();updateEnemies();updateBullets();checkCollisions();
      updateHitEffects();updateDeathEffects();updateThrusterParticles();FX.update();
      if (player && !player.dead) spawnThrusterParticles(player, true, currentShipName);
      if (typeof uniUpdate === "function") uniUpdate();
      if (typeof _uniCheckMapKey === "function") _uniCheckMapKey();
      if (typeof _uniUpdateButtons === "function") _uniUpdateButtons();
    } else {
      // Arena mode — full arena logic
      updatePlayerDodgeTracking(); observePlayer(); updateEnemyCapitalAI(); updateCapitalAutopilot();
      updatePlayer();updateAllies();updateEnemies();updateBullets();checkCollisions();updateSpecial();
      if (player && !player.dead) spawnThrusterParticles(player, true, currentShipName);
      allies.forEach(a => { if(!a.dead) spawnThrusterParticles(a, false, a.shipName||""); });
      if (isDeployed && capitalShipObj && !capitalDestroyed) spawnThrusterParticles(capitalShipObj, true, currentShipName);
      updateThrusterParticles(); FX.update();
      if(waveReinforceTimer>0){waveReinforceTimer--;if(waveReinforceTimer<=0&&!waveReinforceDone){
        waveReinforceDone=true; const wd=infiniteMode?generateInfiniteWave(currentWave):WAVES[currentWave-1];
        if(wd&&wd.reinforceEnemies){ wd.reinforceEnemies.forEach(name=>{ const re=createEnemyObject(name, GAME_W, 80+Math.random()*(GAME_H-160)); if(re) enemies.push(re); }); showSpecialToast("REINFORCEMENTS!"); }
      }}
      if(enemies.length===0&&!shadowCometActive&&!shadowVenganceActive){
        const reward=infiniteMode?generateInfiniteWave(currentWave).reward:(WAVES[currentWave-1]?.reward||0);
        money+=reward; player.shields=player.maxShields;player.armor=player.maxArmor; if(player.shieldFaces) initShieldFaces(player);
        if(isDeployed && capitalShipObj) { capitalShipObj.shields=capitalShipObj.maxShields; capitalShipObj.armor=capitalShipObj.maxArmor; if(capitalShipObj.shieldFaces) initShieldFaces(capitalShipObj); }
        allies.forEach(a=>{ a.shields=a.maxShields;a.armor=a.maxArmor; if(a.shieldFaces) initShieldFaces(a); });
        waveTransitionText="Wave "+currentWave+" Cleared!  +"+reward+" credits"+CB.waveText();
        // THE live wave-clear path. Two earlier hooks (1282/1453) are dead code.
        window.waveCreditsEarned = 0;
        const _isCard = (typeof isCardWave==="function") && isCardWave(currentWave);
        waveTransitionTimer = _isCard ? 300 : (typeof WAVE_TRANSITION_FAST!=="undefined"?WAVE_TRANSITION_FAST:120);
        if(_isCard){ try { showCardScreen(currentWave); } catch(err){ console.error("card screen:", err); } }
        try { if(typeof resetConditionProgress==="function") resetConditionProgress(); } catch(err){}
        setState("waveTransition");updateHUD();
        const _hitless = !playerTookDamageThisWave, _allAlliesAlive = allies.length > 0 && allies.every(a => !a.dead), _noMissiles = !_waveMissileFired;
        window.recordCreditsEarned?.(reward); window.recordWaveEnd?.(currentWave, _hitless, _allAlliesAlive, _noMissiles, _hitless); window.tickSessionWave?.();
        if (typeof infiniteMode !== "undefined" && infiniteMode) window.checkChallengeCondition?.("waveReach", { wave: currentWave, infinite: true });
      }
      if(player.hp<=0){ if(isDeployed) handleDeployedShipDeath(); else if(capitalShipObj) endGame(false); else endGame(false); }
      _hudFrame++; if (_hudFrame % 3 === 0) updateHUD();
    }
  }
  if(state==="waveTransition"){
    if(typeof cardPending!=="undefined" && cardPending){ render(); updateHUD(); requestAnimationFrame(gameLoop); return; }
    if(typeof descentActive!=="undefined" && descentActive){ setState("playing"); } updatePlayer();updateDeathEffects();FX.update();waveTransitionTimer--; if(waveTransitionTimer<=0)nextWave(); if (_hudFrame % 3 === 0) updateHUD(); }
  render();
  if(IS_MOBILE){ const ui=document.getElementById("mobileUI"); if(ui){ const idle=Date.now()-lastTouchTime>4000; ui.style.opacity=idle?"0.3":"1.0"; ui.style.transition="opacity 0.6s"; } }
  requestAnimationFrame(gameLoop);
}

// In-page yes/no box. A native confirm() freezes the page and a controller cannot answer it.
function askConfirm(message, onYes) {
  let el = document.getElementById("confirmBox");
  if (!el) {
    el = document.createElement("div"); el.id = "confirmBox"; el.setAttribute("data-gp-layer", "1");
    el.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:3000;display:none;align-items:center;justify-content:center";
    el.innerHTML = '<div style="background:#0a0a1a;border:2px solid #0af;border-radius:10px;padding:22px 28px;text-align:center;font-family:monospace;color:#cde;max-width:360px">' +
      '<div id="confirmMsg" style="margin-bottom:14px;line-height:1.5"></div>' +
      '<button id="confirmYes" style="display:inline-block;width:auto;min-width:90px;margin:4px 6px">Yes</button>' +
      '<button id="confirmNo" data-gp-default="1" style="display:inline-block;width:auto;min-width:90px;margin:4px 6px">No</button></div>';
    document.body.appendChild(el);
    document.addEventListener("keydown", e => {
      if (el.style.display === "none") return;
      if (e.code === "Escape" || e.code === "KeyN") { e.stopImmediatePropagation(); el.querySelector("#confirmNo").click(); }
      else if (e.code === "KeyY") { e.stopImmediatePropagation(); el.querySelector("#confirmYes").click(); }
    }, true);
  }
  el.querySelector("#confirmMsg").textContent = message;
  const close = () => { el.style.display = "none"; };
  el.querySelector("#confirmYes").onclick = () => { close(); onYes(); };
  el.querySelector("#confirmNo").onclick = close;
  el.style.display = "flex";
}
function confirmLeaveGame() {
  if (window.gameMode === "story") { if (!LV.on()) { _leaveGame(); return; } askConfirm("Leave this mission? Next time it starts from the beginning. Your story and your ranks are safe.", _leaveGame); return; }      // the lab and the playground have nothing to lose
  askConfirm("Are you sure you want to leave? All progress will be lost.", _leaveGame);
}
function _leaveGame() {
    if (window.gameMode === "story") { ST.leave(); return; }
    enemies=[]; playerBullets=[]; enemyBullets=[]; beamFlashes=[]; nukeRings=[]; hitEffects=[]; deathEffects=[]; debris=[]; _debrisArea=0; CB.reset();
    shadowCometActive=false; pdcDisabledThisWave=false; setState("menu");
    if (typeof descentActive !== "undefined" && descentActive && typeof endDescent === "function") endDescent();
    document.getElementById("arenaMenu").style.display="block"; document.getElementById("hud").style.display="none"; document.getElementById("inGameBack").style.display="none";
    if(IS_MOBILE){const ui=document.getElementById("mobileUI");if(ui)ui.style.display="none";}
}

// ── V1.6.0 Init ──
if (typeof initChallenges === "function") initChallenges();
if (typeof buildLoginUI  === "function") buildLoginUI();
INTRO.boot();
for (const ev of ["click", "keydown"]) document.addEventListener(ev, () => initAudio(), { once: true, capture: true });      // the first touch of anything: menus have music, and the tracks load before you launch

gameLoop();
