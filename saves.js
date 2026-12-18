// Local save/load, account system, leaderboard (Cloudflare Workers)

const SAVE_VERSION    = "1.6.0";
const LEADERBOARD_URL = "https://galactic-horizons.francoandretbr.workers.dev";

// Helper: fetch API without credentials to avoid CORS issues with wildcard origin
function _apiFetch(path, opts = {}) {
  return fetch(`${LEADERBOARD_URL}${path}`, { credentials: "omit", ...opts });
}
const ADMIN_USER      = "TheRealKnightAdmin";
const ADMIN_SAVE = {
  username: ADMIN_USER,
  money: 50000000,
  ownedShips: ["Starlight","Falcon","Rouge","Marauder","Wasp","Supernova","Comet","Vengeance",
               "Retribution","Bulwark","Tempest","Nemesis","Prometheus","Leviathan","Dominion"],
  weaponInventory: (() => {
    const inv = {};
    Object.keys(typeof WEAPON_DEFS !== "undefined" ? WEAPON_DEFS : {}).forEach(k => {
      // Give 100 of each size 1-10
      for (let s = 1; s <= 10; s++) inv[`${k}_s${s}`] = 100;
    });
    return inv;
  })(),
  allyInventory: { Sprite:100, Raptor:100, Rouge:100, Wasp:100, Supernova:100, Medic:100,
                   AllyTempest:100, AllyBulwark:100, AllyNemesis:100, CometAlly:100, VenganceAlly:100 },
  isAdmin: true,
  unlockedChallengeIds: [], // populated at login
  unlockedThrusterShapes: Object.keys(typeof THRUSTER_SHAPES !== "undefined" ? THRUSTER_SHAPES : {}),
  unlockedThrusterColors: ["#8084ff","#ff2200","#ffcc00","#00ffcc","#ffffff","#8800ff","#44ff44","#ff44cc"],
  unlockedTitles: ["Veteran","Ace","Ghost","Dreadnought","Fleet Architect","Ghost Pilot","Warden Legend"],
  equippedTitle: "Warden Legend",
};

// ============================================================
// ACCOUNT STATE
// ============================================================
let currentAccount = null; // { username, isAdmin }

function getAccountKey(username) { return `ae_save_${username.toLowerCase()}`; }

function getAllAccounts() {
  try {
    return JSON.parse(localStorage.getItem("ae_accounts") || "[]");
  } catch { return []; }
}
function saveAccountList(list) {
  localStorage.setItem("ae_accounts", JSON.stringify(list));
}

// ============================================================
// SAVE / LOAD
// ============================================================
function buildSaveData() {
  // Collect everything from the running game
  const save = {
    version: SAVE_VERSION,
    username: currentAccount?.username || "guest",
    savedAt: Date.now(),
    money: typeof money !== "undefined" ? money : 0,
    ownedShips: typeof ownedShips !== "undefined" ? [...ownedShips] : ["Starlight"],
    weaponInventory: typeof weaponInventory !== "undefined" ? { ...weaponInventory } : {},
    allyInventory: typeof allyInventory !== "undefined" ? { ...allyInventory } : {},
    allyPurchaseCount: typeof allyPurchaseCount !== "undefined" ? { ...allyPurchaseCount } : {},
    shipUpgrades: typeof shipUpgrades !== "undefined" ? JSON.parse(JSON.stringify(shipUpgrades)) : {},
    playerLoadout: typeof playerLoadout !== "undefined" ? JSON.parse(JSON.stringify(playerLoadout)) : {},
    challengeProgress: typeof challengeProgress !== "undefined" ? JSON.parse(JSON.stringify(challengeProgress)) : {},
    masterData: typeof masterData !== "undefined" ? JSON.parse(JSON.stringify(masterData)) : {},
    personalRecords: typeof personalRecords !== "undefined" ? JSON.parse(JSON.stringify(personalRecords)) : {},
    unlockedChallengeIds: typeof unlockedChallengeIds !== "undefined" ? [...unlockedChallengeIds] : [],
    unlockedThrusterShapes: typeof unlockedThrusterShapes !== "undefined" ? [...unlockedThrusterShapes] : ["classic"],
    unlockedThrusterColors: typeof unlockedThrusterColors !== "undefined" ? [...unlockedThrusterColors] : [THRUSTER_DEFAULT_COLOR],
    unlockedTitles: typeof unlockedTitles !== "undefined" ? [...unlockedTitles] : [],
    equippedTitle: typeof equippedTitle !== "undefined" ? equippedTitle : "",
    thrusterSettings: typeof thrusterSettings !== "undefined" ? JSON.parse(JSON.stringify(thrusterSettings)) : {},
  };
  return save;
}

function applySaveData(save) {
  if (!save || save.version !== SAVE_VERSION) {
    console.warn("Save version mismatch or no save — starting fresh.");
    return false;
  }
  if (typeof money            !== "undefined") money            = save.money ?? 5000;
  if (typeof ownedShips       !== "undefined") ownedShips       = save.ownedShips ?? ["Starlight"];
  if (typeof weaponInventory  !== "undefined") weaponInventory  = save.weaponInventory ?? {};
  if (typeof allyInventory    !== "undefined") allyInventory    = save.allyInventory ?? {};
  if (typeof allyPurchaseCount!== "undefined") allyPurchaseCount= save.allyPurchaseCount ?? {};
  if (typeof shipUpgrades     !== "undefined") shipUpgrades     = save.shipUpgrades ?? {};
  if (typeof playerLoadout    !== "undefined") Object.assign(playerLoadout, save.playerLoadout ?? {});
  if (typeof challengeProgress!== "undefined") challengeProgress= save.challengeProgress ?? {};
  if (typeof masterData       !== "undefined") masterData       = save.masterData ?? {};
  if (typeof personalRecords  !== "undefined") Object.assign(personalRecords, save.personalRecords ?? {});
  if (typeof unlockedChallengeIds !== "undefined") unlockedChallengeIds = save.unlockedChallengeIds ?? [];
  if (typeof unlockedThrusterShapes !== "undefined") unlockedThrusterShapes = save.unlockedThrusterShapes ?? ["classic"];
  if (typeof unlockedThrusterColors !== "undefined") unlockedThrusterColors = save.unlockedThrusterColors ?? [THRUSTER_DEFAULT_COLOR];
  if (typeof unlockedTitles   !== "undefined") unlockedTitles   = save.unlockedTitles ?? [];
  if (typeof equippedTitle    !== "undefined") equippedTitle    = save.equippedTitle ?? "";
  if (typeof thrusterSettings !== "undefined") thrusterSettings = save.thrusterSettings ?? {};
  return true;
}

function saveGame() {
  if (!currentAccount) return;
  const key = getAccountKey(currentAccount.username);
  const data = buildSaveData();
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn("Save failed:", e);
    showNotification?.("⚠ Save failed — storage full?", "#ff4400");
  }
  // Push to cloud silently if online and not admin
  if (navigator.onLine && currentAccount.passwordHash) {
    _pushSaveToCloud(data).catch(() => {});
  }
}

async function _pushSaveToCloud(data) {
  if (!currentAccount?.passwordHash) return;
  try {
    await _apiFetch("/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: currentAccount.username,
        passwordHash: currentAccount.passwordHash,
        saveData: data,
      }),
    });
  } catch { /* silent fail */ }
}

async function _pullSaveFromCloud(username, passwordHash) {
  try {
    const res = await _apiFetch(`/save?username=${encodeURIComponent(username)}&passwordHash=${encodeURIComponent(passwordHash)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.saveData || null;
  } catch { return null; }
}

function loadGame(username) {
  const key = getAccountKey(username);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch { return null; }
}

// ============================================================
// ACCOUNT LOGIN / REGISTER — Cloudflare-backed, localStorage as save cache
// ============================================================

// Async wrappers — UI calls these and awaits
async function loginAccount(username, password) {
  // Admin/cheat account. The password is checked by the server against a
  // Cloudflare secret (ADMIN_KEY) — it is NOT stored anywhere in this repo.
  // The admin key is kept in memory only, for the Admin Panel.
  if (username.toLowerCase() === ADMIN_USER.toLowerCase()) {
    try {
      const res = await _apiFetch("/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: d.error || "Admin login failed" };
    } catch {
      return { ok: false, error: "Cannot reach server." };
    }
    currentAccount = { username: ADMIN_USER, isAdmin: true, adminKey: password };
    const adminSave = { ...ADMIN_SAVE, version: SAVE_VERSION };
    if (typeof FIXED_CHALLENGES !== "undefined")
      adminSave.unlockedChallengeIds = FIXED_CHALLENGES.map(c => c.id);
    adminSave.challengeProgress = {};
    adminSave.masterData = {};
    adminSave.personalRecords = {};
    applySaveData(adminSave);
    // Save locally only — never push admin state to cloud
    const key = getAccountKey(ADMIN_USER);
    localStorage.setItem(key, JSON.stringify({ ...adminSave }));
    return { ok: true, isAdmin: true };
  }

  const ph = hashPassword(password);
  try {
    const res = await _apiFetch("/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, passwordHash: ph }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Login failed" };
    currentAccount = { username: data.username, isAdmin: false, passwordHash: ph };

    // Reset globals to fresh defaults before applying save
    // prevents admin bleed-through if someone logged out without reloading
    if (typeof money !== "undefined") money = 5000;
    if (typeof ownedShips !== "undefined") ownedShips = ["Starlight"];

    // Try cloud save first, fall back to local
    const cloudSave = await _pullSaveFromCloud(data.username, ph);
    const localSave = loadGame(data.username);
    let saveToUse = null;
    if (cloudSave && localSave) {
      saveToUse = (cloudSave.savedAt || 0) >= (localSave.savedAt || 0) ? cloudSave : localSave;
    } else {
      saveToUse = cloudSave || localSave;
    }
    if (saveToUse) {
      applySaveData(saveToUse);
      localStorage.setItem(getAccountKey(data.username), JSON.stringify(saveToUse));
    }
    return { ok: true };
  } catch {
    // Offline fallback — try localStorage only
    const accounts = getAllAccounts();
    const acct = accounts.find(a => a.username.toLowerCase() === username.toLowerCase());
    if (!acct) return { ok: false, error: "Cannot reach server and no local account found" };
    if (acct.passwordHash !== ph) return { ok: false, error: "Wrong password" };
    currentAccount = { username: acct.username, isAdmin: false, passwordHash: ph };
    if (typeof money !== "undefined") money = 5000;
    if (typeof ownedShips !== "undefined") ownedShips = ["Starlight"];
    const save = loadGame(acct.username);
    if (save) applySaveData(save);
    return { ok: true, offline: true };
  }
}

async function registerAccount(username, password) {
  if (!username || username.length < 3 || username.length > 20)
    return { ok: false, error: "Username must be 3–20 characters" };
  if (!password || password.length < 6)
    return { ok: false, error: "Password must be at least 6 characters" };
  if (username.toLowerCase() === ADMIN_USER.toLowerCase())
    return { ok: false, error: "Username reserved" };
  // Block special chars
  if (!/^[a-zA-Z0-9_\-]+$/.test(username))
    return { ok: false, error: "Only letters, numbers, _ and - allowed" };

  const ph = hashPassword(password);
  try {
    const res = await _apiFetch("/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, passwordHash: ph }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Registration failed" };
    // Cache locally for offline fallback
    const accounts = getAllAccounts();
    if (!accounts.find(a => a.username.toLowerCase() === username.toLowerCase())) {
      accounts.push({ username, passwordHash: ph });
      saveAccountList(accounts);
    }
    return loginAccount(username, password);
  } catch {
    return { ok: false, error: "Cannot reach server. Check your connection." };
  }
}

// Returns { ok, error } — callers should check before proceeding
function logoutAccount() {
  if (!navigator.onLine) {
    return { ok: false, error: "You're offline. Connect to the internet before logging out." };
  }
  if (currentAccount) saveGame();
  currentAccount = null;
  return { ok: true };
}

async function deleteAccount(username, password) {
  if (!username) return { ok: false, error: "No account" };
  if (username === ADMIN_USER) return { ok: false, error: "Cannot delete admin account" };
  const ph = hashPassword(password);
  try {
    const res = await _apiFetch("/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, passwordHash: ph }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Delete failed" };
    localStorage.removeItem(getAccountKey(username));
    const accounts = getAllAccounts();
    saveAccountList(accounts.filter(a => a.username.toLowerCase() !== username.toLowerCase()));
    currentAccount = null;
    return { ok: true };
  } catch {
    return { ok: false, error: "Cannot reach server." };
  }
}

// Simple hash — not cryptographic, just obfuscates password in localStorage
function hashPassword(pw) {
  let h = 0x811c9dc5;
  for (let i = 0; i < pw.length; i++) {
    h ^= pw.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return h.toString(16);
}

// ============================================================
// AUTO-SAVE (call at end of each wave and on shop close)
// ============================================================
let _autoSaveTimer = 0;
function tickAutoSave() {
  _autoSaveTimer++;
  if (_autoSaveTimer >= 1800) { // every 30s at 60fps
    _autoSaveTimer = 0;
    if (currentAccount) saveGame();
  }
}

// ============================================================
// LEADERBOARD
// ============================================================
const LB_CATEGORIES = [
  { id: "kills",      label: "Most Kills",           stat: () => personalRecords.totalKills },
  { id: "money",      label: "Most Credits",         stat: () => typeof money !== "undefined" ? money : 0 },
  { id: "accuracy",   label: "Best Accuracy",        stat: () => parseFloat((personalRecords.accuracy||0).toFixed(1)) },
  { id: "waves",      label: "Most Waves Survived",  stat: () => personalRecords.maxWave },
  { id: "wardenCost", label: "Most $ Wasted on Wardens", stat: () => personalRecords.wardenCost },
];

async function submitLeaderboard() {
  if (!currentAccount || currentAccount.username === "guest" || currentAccount.isAdmin || !navigator.onLine) return;
  const entries = {};
  LB_CATEGORIES.forEach(c => { entries[c.id] = c.stat(); });
  try {
    await _apiFetch("/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: currentAccount.username,
        passwordHash: currentAccount.passwordHash || "",
        entries,
      }),
    });
  } catch { /* offline — silent fail */ }
}

async function fetchLeaderboard(category) {
  try {
    const res = await _apiFetch(`/top?cat=${category}&n=10`);
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

// ============================================================
// LOGIN UI
// ============================================================
function buildLoginUI() {
  const existing = document.getElementById("loginOverlay");
  if (existing) { existing.style.display = "flex"; return; }

  const overlay = document.createElement("div");
  overlay.id = "loginOverlay"; overlay.setAttribute("data-gp-layer", "1");
  overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.92);z-index:10000;display:flex;align-items:center;justify-content:center;font-family:monospace";

  overlay.innerHTML = `
    <div style="background:#0a0e1a;border:1px solid #0af;border-radius:12px;padding:32px;width:320px;color:#ccc">
      <div style="color:#0af;font:bold 18px monospace;margin-bottom:20px;text-align:center">✦ GALACTIC HORIZONS</div>
      <div id="loginError" style="color:#f44;font:11px monospace;min-height:16px;margin-bottom:8px;text-align:center"></div>
      <div id="loginMode" style="display:flex;gap:8px;margin-bottom:16px">
        <button onclick="loginSetMode('login')" id="btnModeLogin" style="flex:1;background:#0a0e1a;border:1px solid #0af;color:#0af;padding:6px;font:11px monospace;cursor:pointer">Login</button>
        <button onclick="loginSetMode('register')" id="btnModeReg" style="flex:1;background:#0a0e1a;border:1px solid #333;color:#666;padding:6px;font:11px monospace;cursor:pointer">Register</button>
      </div>
      <input id="loginUser" type="text" placeholder="Username" maxlength="20" autocomplete="username"
        style="width:100%;box-sizing:border-box;background:#111;border:1px solid #333;color:#eee;padding:8px;font:13px monospace;margin-bottom:10px;border-radius:4px">
      <input id="loginPass" type="password" placeholder="Password" autocomplete="current-password"
        style="width:100%;box-sizing:border-box;background:#111;border:1px solid #333;color:#eee;padding:8px;font:13px monospace;margin-bottom:16px;border-radius:4px">
      <button onclick="loginSubmit()" class="login-submit-btn" style="width:100%;padding:10px;background:#0af;color:#000;font:bold 13px monospace;border:none;cursor:pointer;border-radius:4px">LOGIN</button>
      <div style="text-align:center;margin-top:12px">
        <a onclick="loginGuest()" data-gp-default="1" style="color:#555;font:11px monospace;cursor:pointer;text-decoration:underline">Play as guest (no save)</a>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  // Enter key submits; focus username field immediately
  overlay.querySelectorAll("input").forEach(inp =>
    inp.addEventListener("keydown", e => { if (e.key === "Enter") loginSubmit(); }));
  // Slight delay so the browser registers the element before focusing
  setTimeout(() => document.getElementById("loginUser")?.focus(), 50);
}

let _loginMode = "login";
function loginSetMode(mode) {
  _loginMode = mode;
  const btnL = document.getElementById("btnModeLogin");
  const btnR = document.getElementById("btnModeReg");
  const btn  = document.querySelector("#loginOverlay button:last-of-type");
  if (btnL) { btnL.style.borderColor = mode==="login"?"#0af":"#333"; btnL.style.color = mode==="login"?"#0af":"#666"; }
  if (btnR) { btnR.style.borderColor = mode==="register"?"#0af":"#333"; btnR.style.color = mode==="register"?"#0af":"#666"; }
  if (btn)  btn.textContent = mode === "login" ? "LOGIN" : "CREATE ACCOUNT";
}

async function loginSubmit() {
  const user  = (document.getElementById("loginUser")?.value || "").trim();
  const pass  = (document.getElementById("loginPass")?.value || "");
  const errEl = document.getElementById("loginError");
  const submitBtn = document.querySelector("#loginOverlay button.login-submit-btn");

  if (errEl) errEl.textContent = "";
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "..."; }

  const result = await (_loginMode === "login" ? loginAccount(user, pass) : registerAccount(user, pass));

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = _loginMode === "login" ? "LOGIN" : "CREATE ACCOUNT";
  }

  if (result.ok) {
    document.getElementById("loginOverlay")?.remove();
    document.getElementById("topMenu").style.display = "block";
    showNotification?.(`Welcome, ${currentAccount.username}${result.isAdmin?" (ADMIN)":""}${result.offline?" (offline)":""}!`, "#0af");
    submitLeaderboard();
    // Refresh Command Center if it's open so account tab updates
    if (document.getElementById("cmdCenterMenu")?.style.display !== "none") {
      window.renderCommandCenter?.();
    }
  } else {
    if (errEl) errEl.textContent = result.error;
  }
}

function loginGuest() {
  currentAccount = { username: "guest", isAdmin: false };
  const overlay = document.getElementById("loginOverlay");
  if (overlay) overlay.remove();
  document.getElementById("topMenu").style.display = "block";
  showNotification?.("Playing as guest — progress won't be saved. Log in from the Shop to save.", "#888", true);
}

// Call this to show the login UI from the shop/menu
function showLoginFromMenu() {
  buildLoginUI();
}

// ============================================================
// AUTO-SAVE ON EXIT — covers all close/background scenarios
// ============================================================
function _exitSave() {
  if (!currentAccount || currentAccount.username === "guest" || currentAccount.isAdmin) return;
  saveGame(); // saves locally immediately (sync-safe)
  // Best-effort cloud push — use keepalive fetch instead of sendBeacon to avoid CORS credential issues
  if (navigator.onLine && currentAccount.passwordHash) {
    try {
      const data = buildSaveData();
      const payload = JSON.stringify({
        username: currentAccount.username,
        passwordHash: currentAccount.passwordHash,
        saveData: data,
      });
      _apiFetch("/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
        credentials: "omit",
      }).catch(() => {});
    } catch { /* silent */ }
  }
}

// beforeunload — desktop browsers, Android Chrome
window.addEventListener("beforeunload", _exitSave);
// pagehide — iOS Safari (beforeunload unreliable there)
window.addEventListener("pagehide", _exitSave);
// visibilitychange — app goes to background on mobile
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") _exitSave();
});
