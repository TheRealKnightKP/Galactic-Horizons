// Controls and layout screen (V1.12.4.3): rebind keys and pad buttons, and edit the Story touch layout.
// Opened from Settings. Bindings go through Input.setBinding (input.js); the touch layout lives in gameSettings.touchLayout
// and is applied by story.js (ST.layout*).
const CTL = (() => {
  const STORY_ACTIONS = ["moveUp", "moveDown", "moveLeft", "moveRight", "alt", "parry", "dash", "boostToggle", "swapMode", "ball", "hook", "device", "mark", "recall", "snap", "lastGun", "mend", "surge", "duo", "lamp", "mode1", "mode2", "mode3", "mode4", "mode5", "mode6", "pause"];
  let menu = null, bar = null, cap = null;
  const $ = id => document.getElementById(id);
  const css = "font:12px monospace;color:#9cf;text-align:left";
  function ensureMenu() {
    if (menu) return menu;
    menu = document.createElement("div"); menu.id = "controlsMenu"; menu.className = "menu"; menu.style.cssText = "display:none;z-index:1100;min-width:340px;max-width:520px;max-height:92vh;overflow:auto";
    document.body.appendChild(menu); return menu;
  }
  function open() {
    for (const id of ["topMenu", "pauseMenu", "settingsMenu"]) { const el = $(id); if (el) el.style.display = "none"; }
    ensureMenu().style.display = "block"; render();
  }
  function close() {
    stopCapture(); if (menu) menu.style.display = "none";
    const s = $("settingsMenu"); if (s) { s.style.display = "block"; if (typeof renderSettings === "function") renderSettings(); }
  }
  function row(dev, a) {
    const def = INPUT_ACTIONS[a], isCap = cap && cap.dev === dev && cap.a === a;
    return '<div style="display:flex;gap:6px;align-items:center;margin:3px 0"><div style="flex:1;' + css + '">' + def.label.replace(/ \(Story\)/, "") + '</div>'
      + '<div style="width:110px;font:12px monospace;color:' + (isCap ? "#ffe14a" : "#fff") + ';text-align:right">' + (isCap ? "press…" : (Input.label(dev, a) || "none")) + '</div>'
      + '<button onclick="CTL.rebind(\'' + dev + '\',\'' + a + '\')" style="margin:0;padding:3px 8px;font-size:11px;width:auto;min-width:0;flex:none">Change</button>'
      + '<button onclick="CTL.dflt(\'' + dev + '\',\'' + a + '\')" style="margin:0;padding:3px 8px;font-size:11px;width:auto;min-width:0;flex:none">Default</button></div>';
  }
  function render() {
    if (!menu) return;
    const L = ST.layoutState(), conf = cap && cap.note ? '<div style="font:11px monospace;color:#ffb84a;margin:4px 0">' + cap.note + '</div>' : "";
    let h = '<h2>Controls</h2>'
      + '<div style="' + css + ';margin:6px 0 4px">Touch buttons</div>'
      + '<button onclick="CTL.editLayout()">Edit touch layout (drag and resize)</button>'
      + '<div style="' + css + ';margin:8px 0 2px">Button opacity: <span id="ctlOpL">' + Math.round(L.opacity * 100) + '%</span></div>'
      + '<input type="range" min="20" max="100" value="' + Math.round(L.opacity * 100) + '" style="width:100%" oninput="CTL.opacity(this.value/100)">'
      + '<button onclick="CTL.mirror()" style="margin-top:8px">Left-handed layout: ' + (L.mirror ? "ON" : "OFF") + '</button>'
      + '<button onclick="CTL.resetLayout()" style="margin-top:6px">Reset touch layout</button>'
      + '<div style="' + css + ';margin:14px 0 4px">Keyboard (Story Mode). Fire is Space or the left mouse button, alt is the right mouse button, the middle button is the hook. Hold the wheel key and press alt on a slice to use that gun\'s alt without swapping.</div>' + conf
      + STORY_ACTIONS.map(a => row("keyboard", a)).join("")
      + '<div style="' + css + ';margin:14px 0 4px">Controller (Story Mode)</div>'
      + STORY_ACTIONS.filter(a => !/^move/.test(a)).map(a => row("gamepad", a)).join("")
      + '<button onclick="CTL.resetKeys()" style="margin-top:10px">Reset all key and button bindings</button>'
      + '<button onclick="CTL.back()" style="margin-top:10px">← Back</button>';
    menu.innerHTML = h;
  }
  // ── Rebinding ──
  function stopCapture() {
    if (!cap) return;
    document.removeEventListener("keydown", cap.kd, true); clearInterval(cap.iv); cap = null;
  }
  function rebind(dev, a) {
    stopCapture();
    cap = { dev, a, note: "" };
    if (dev === "keyboard") {
      cap.kd = e => {
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.code === "Escape") { stopCapture(); render(); return; }
        apply(dev, a, e.code);
      };
      document.addEventListener("keydown", cap.kd, true);
    } else {
      const was = new Set(); const padOf = () => (navigator.getGamepads ? Array.from(navigator.getGamepads()).find(g => g) : null);
      const g0 = padOf(); if (g0) g0.buttons.forEach((b, i) => { if (b.pressed) was.add(i); });
      cap.iv = setInterval(() => {
        const g = padOf(); if (!g) return;
        g.buttons.forEach((b, i) => { if (b.pressed && !was.has(i) && GAMEPAD_BUTTONS[i]) apply(dev, a, GAMEPAD_BUTTONS[i]); else if (!b.pressed) was.delete(i); });
      }, 40);
      cap.note = "Press a controller button (the menu stays open).";
    }
    render();
  }
  function apply(dev, a, code) {
    const clash = Input.conflicts(dev, code, a);
    if (!Input.setBinding(dev, a, [code])) { cap.note = "That one can't be used."; render(); return; }
    stopCapture();
    if (clash.length) cap = { dev, a: "", note: code + " is also used by: " + clash.map(c => INPUT_ACTIONS[c].label.replace(/ \(Story\)/, "")).join(", ") + ". Both will fire." };
    render(); cap = null;
  }
  function dflt(dev, a) {
    stopCapture();
    const b = gameSettings.bindings; if (b && b[dev]) delete b[dev][a];
    Input.rebuild(); saveSettings(); render();
  }
  function resetKeys() { stopCapture(); Input.resetBindings(); render(); }
  // ── Touch layout ──
  function opacity(v) { ST.layoutState().opacity = Math.max(0.2, Math.min(1, +v || 1)); ST.layoutApply(); saveSettings(); const l = $("ctlOpL"); if (l) l.textContent = Math.round(ST.layoutState().opacity * 100) + "%"; syncBar(); }
  function mirror() { const L = ST.layoutState(); L.mirror = !L.mirror; ST.layoutApply(); saveSettings(); render(); syncBar(); }
  function resetLayout() { ST.layoutReset(); render(); syncBar(); }
  function editLayout() {
    stopCapture(); if (menu) menu.style.display = "none";
    ST.layoutEdit(true);
    if (!bar) {
      bar = document.createElement("div"); bar.id = "ctlBar";
      bar.style.cssText = "position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:1300;background:rgba(8,14,24,0.92);border:1px solid #0af;border-radius:10px;padding:6px 10px;font:12px monospace;color:#cfe0ee;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:96vw";
      document.body.appendChild(bar);
    }
    bar.style.display = "flex"; syncBar();
  }
  function syncBar() {
    if (!bar || bar.style.display === "none") return;
    const L = ST.layoutState(), sel = ST.layoutSel(), it = sel ? (L.items[sel] || { s: 1 }) : null;
    const b = "margin:0;padding:4px 10px;font-size:12px";
    bar.innerHTML = '<span>' + (sel ? "<b style='color:#ffe14a'>" + ST.LAY_NAME[sel] + "</b>" : "Tap a button, drag to move") + '</span>'
      + (sel ? '<label>Size <input type="range" min="50" max="200" value="' + Math.round((it.s || 1) * 100) + '" oninput="CTL.size(this.value/100)" style="width:110px;vertical-align:middle"></label>' : '')
      + '<label>Opacity <input type="range" min="20" max="100" value="' + Math.round(L.opacity * 100) + '" oninput="CTL.opacity(this.value/100)" style="width:80px;vertical-align:middle"></label>'
      + '<button style="' + b + '" onclick="CTL.mirror()">Left-handed: ' + (L.mirror ? "ON" : "OFF") + '</button>'
      + '<button style="' + b + '" onclick="CTL.resetLayout()">Reset</button><button style="' + b + ';border-color:#ffe14a;color:#ffe14a" onclick="CTL.done()">Done</button>';
  }
  function size(v) { const id = ST.layoutSel(); if (id) ST.layoutSet(id, { s: Math.max(0.5, Math.min(2, +v || 1)) }); }
  function done() { ST.layoutEdit(false); if (bar) bar.style.display = "none"; open(); }
  const info = () => ({ menuOpen: !!menu && menu.style.display !== "none", barOpen: !!bar && bar.style.display !== "none", capturing: !!cap });
  return { open, close, back: close, render, rebind, dflt, resetKeys, opacity, mirror, resetLayout, editLayout, size, done, onSelect: () => syncBar(), info };
})();
