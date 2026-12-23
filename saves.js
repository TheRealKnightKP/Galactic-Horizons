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

  // Looks are in style.css (.gh-login). The moving menu scene shows through behind it.
  const overlay = document.createElement("div");
  overlay.id = "loginOverlay"; overlay.className = "menu gh-login"; overlay.setAttribute("data-gp-layer", "1");
  overlay.innerHTML = `
    <div class="gh-lhero">
      <img src="assets/Wordmark.svg" alt="Galactic Horizons">
      <button type="button" class="gh-go" data-gp-default="1" onclick="loginGuest()">Play as guest</button>
      <p class="gh-note">No account needed. Your Story progress is kept on this device.</p>
    </div>
    <form class="gh-lcard" novalidate onsubmit="loginSubmit(); return false">
      <div class="gh-tabs"><button type="button" id="btnModeLogin" class="on" onclick="loginSetMode('login')">Log in</button><button type="button" id="btnModeReg" onclick="loginSetMode('register')">New account</button></div>
      <label for="loginUser">Username</label>
      <input id="loginUser" type="text" maxlength="20" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next">
      <label for="loginPass">Password</label>
      <div class="gh-lpass"><input id="loginPass" type="password" autocomplete="current-password" enterkeyhint="go"><button type="button" id="loginEye" aria-label="Show password" onclick="loginPeek()">Show</button></div>
      <div id="loginError" role="alert"></div>
      <button type="submit" class="login-submit-btn">Log in</button>
      <p class="gh-note" id="loginHint">For leaderboards and the old Arena save.</p>
    </form>`;
  document.body.appendChild(overlay);
  loginSetMode("login");
}

const LOGIN_TXT = { login: ["Log in", "For leaderboards and the old Arena save."], register: ["Create account", "Pick a name others can see. Do not reuse a password from somewhere else."] };
let _loginMode = "login";
function loginSetMode(mode) {
  _loginMode = mode;
  const $ = (id) => document.getElementById(id), btn = document.querySelector("#loginOverlay .login-submit-btn"), err = $("loginError");
  $("btnModeLogin")?.classList.toggle("on", mode === "login"); $("btnModeReg")?.classList.toggle("on", mode === "register");
  $("loginPass")?.setAttribute("autocomplete", mode === "login" ? "current-password" : "new-password");
  if (btn) btn.textContent = LOGIN_TXT[mode][0]; if ($("loginHint")) $("loginHint").textContent = LOGIN_TXT[mode][1]; if (err) err.textContent = "";
}
function loginPeek() {
  const p = document.getElementById("loginPass"), b = document.getElementById("loginEye"); if (!p || !b) return;
  const show = p.type === "password"; p.type = show ? "text" : "password"; b.textContent = show ? "Hide" : "Show"; b.setAttribute("aria-label", show ? "Hide password" : "Show password");
}

async function loginSubmit() {
  const user  = (document.getElementById("loginUser")?.value || "").trim();
  const pass  = (document.getElementById("loginPass")?.value || "");
  const errEl = document.getElementById("loginError");
  const submitBtn = document.querySelector("#loginOverlay button.login-submit-btn");

  if (errEl) errEl.textContent = "";
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "One moment..."; }

  const result = await (_loginMode === "login" ? loginAccount(user, pass) : registerAccount(user, pass));

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = LOGIN_TXT[_loginMode][0];
  }

  if (result.ok) {
    document.getElementById("loginOverlay")?.remove();
    document.getElementById("topMenu").style.display = "block";
    showNotification?.(`Welcome, ${currentAccount.username}${result.isAdmin?" (ADMIN)":""}${result.offline?" (offline)":""}!`, "#0af");
    submitLeaderboard(); CARRY.greet();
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
  showNotification?.("Playing as guest. Story progress is saved on this device.", "#888", true);
  CARRY.greet();   // a link with a story in it brought them here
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
