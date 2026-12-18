// worker.js — Galactic Horizons Backend
// KV bindings: LEADERBOARD (for scores + accounts)
// Secrets:     ADMIN_KEY  (set with:  npx wrangler secret put ADMIN_KEY)
//              Never put the admin key in this file or anywhere in the repo.
// Endpoints:
//   POST /register     { username, passwordHash }
//   POST /login        { username, passwordHash }
//   POST /delete       { username, passwordHash }
//   POST /submit       { username, passwordHash, entries: { kills, money, accuracy, waves, wardenCost } }
//   POST /save         { username, passwordHash, saveData }
//   GET  /save?username=X&passwordHash=Y
//   GET  /top?cat=X&n=10
//   POST /admin/login  { username, password }            (checks ADMIN_KEY)
//   GET  /accounts            header X-Admin-Key
//   GET  /admin/orphans       header X-Admin-Key
//   POST /admin/delete        header X-Admin-Key, { username }

const CORS = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Admin-Key",
};
const VALID_CATS = ["kills", "money", "accuracy", "waves", "wardenCost"];
// Upper bounds so a forged request cannot post absurd scores.
const CAT_MAX = { kills: 1e7, money: 1e10, accuracy: 100, waves: 1e5, wardenCost: 1e12 };
const ADMIN_USER = "therealknightadmin";
const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/;
const HASH_RE = /^[0-9a-f]{1,16}$/;
const MAX_SAVE_BYTES = 1024 * 1024;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    // POST /register
    if (request.method === "POST" && url.pathname === "/register") {
      const body = await readJson(request); if (!body) return json({ error: "bad json" }, 400);
      const { username, passwordHash } = body;
      if (!isStr(username) || !isStr(passwordHash)) return json({ error: "missing fields" }, 400);
      if (!USERNAME_RE.test(username)) return json({ error: "Username must be 3-20 letters, numbers, _ or -" }, 400);
      if (!HASH_RE.test(passwordHash)) return json({ error: "bad credentials" }, 400);
      if (username.toLowerCase() === ADMIN_USER) return json({ error: "Username reserved" }, 400);
      const key = `acct:${username.toLowerCase()}`;
      const existing = await env.LEADERBOARD.get(key);
      if (existing) return json({ error: "Username already taken" }, 409);
      await env.LEADERBOARD.put(key, JSON.stringify({ username, passwordHash, createdAt: Date.now() }));
      return json({ ok: true, username });
    }

    // POST /login
    if (request.method === "POST" && url.pathname === "/login") {
      const body = await readJson(request); if (!body) return json({ error: "bad json" }, 400);
      const { username, passwordHash } = body;
      if (!isStr(username) || !isStr(passwordHash)) return json({ error: "missing fields" }, 400);
      const acct = await env.LEADERBOARD.get(`acct:${username.toLowerCase()}`, "json");
      if (!acct) return json({ error: "Account not found" }, 404);
      if (acct.passwordHash !== passwordHash) return json({ error: "Wrong password" }, 401);
      return json({ ok: true, username: acct.username });
    }

    // POST /delete
    if (request.method === "POST" && url.pathname === "/delete") {
      const body = await readJson(request); if (!body) return json({ error: "bad json" }, 400);
      const { username, passwordHash } = body;
      if (!isStr(username) || !isStr(passwordHash)) return json({ error: "missing fields" }, 400);
      if (username.toLowerCase() === ADMIN_USER) return json({ error: "Cannot delete admin" }, 403);
      const key = `acct:${username.toLowerCase()}`;
      const acct = await env.LEADERBOARD.get(key, "json");
      if (!acct) return json({ error: "Account not found" }, 404);
      if (acct.passwordHash !== passwordHash) return json({ error: "Wrong password" }, 401);
      await env.LEADERBOARD.delete(key);
      await env.LEADERBOARD.delete(`user:${username.toLowerCase()}`);
      await env.LEADERBOARD.delete(`save:${username.toLowerCase()}`);
      return json({ ok: true });
    }

    // POST /submit — always requires a valid account. The admin/cheat account
    // never appears on the leaderboard.
    if (request.method === "POST" && url.pathname === "/submit") {
      const body = await readJson(request); if (!body) return json({ error: "bad json" }, 400);
      const { username, passwordHash, entries } = body;
      if (!isStr(username) || !isStr(passwordHash) || !entries || typeof entries !== "object")
        return json({ error: "missing fields" }, 400);
      if (username.toLowerCase() === ADMIN_USER) return json({ error: "Admin cannot submit scores" }, 403);
      const acct = await env.LEADERBOARD.get(`acct:${username.toLowerCase()}`, "json");
      if (!acct || acct.passwordHash !== passwordHash) return json({ error: "Auth failed" }, 401);
      const userKey = `user:${username.toLowerCase()}`;
      const existing = await env.LEADERBOARD.get(userKey, "json") || {};
      let updated = false;
      for (const cat of VALID_CATS) {
        const val = Number(entries[cat]);
        if (!Number.isFinite(val) || val < 0 || val > CAT_MAX[cat]) continue;
        if (existing[cat] === undefined || val > existing[cat]) { existing[cat] = val; updated = true; }
      }
      if (updated) {
        existing.username = acct.username;
        await env.LEADERBOARD.put(userKey, JSON.stringify(existing));
      }
      return json({ ok: true });
    }

    // POST /save — store cloud save
    if (request.method === "POST" && url.pathname === "/save") {
      const raw = await request.text();
      if (raw.length > MAX_SAVE_BYTES) return json({ error: "save too large" }, 413);
      let body; try { body = JSON.parse(raw); } catch { return json({ error: "bad json" }, 400); }
      const { username, passwordHash, saveData } = body || {};
      if (!isStr(username) || !isStr(passwordHash) || !saveData || typeof saveData !== "object")
        return json({ error: "missing fields" }, 400);
      if (username.toLowerCase() === ADMIN_USER) return json({ error: "Admin save not allowed" }, 403);
      const acct = await env.LEADERBOARD.get(`acct:${username.toLowerCase()}`, "json");
      if (!acct || acct.passwordHash !== passwordHash) return json({ error: "Auth failed" }, 401);
      await env.LEADERBOARD.put(`save:${username.toLowerCase()}`, JSON.stringify({ ...saveData, savedAt: Date.now() }));
      return json({ ok: true });
    }

    // GET /save?username=X&passwordHash=Y
    if (request.method === "GET" && url.pathname === "/save") {
      const uname = url.searchParams.get("username");
      const ph    = url.searchParams.get("passwordHash");
      if (!uname || !ph) return json({ error: "missing fields" }, 400);
      const acct = await env.LEADERBOARD.get(`acct:${uname.toLowerCase()}`, "json");
      if (!acct || acct.passwordHash !== ph) return json({ error: "Auth failed" }, 401);
      const saveData = await env.LEADERBOARD.get(`save:${uname.toLowerCase()}`, "json");
      return json({ ok: true, saveData: saveData || null });
    }

    // POST /admin/login — the client's only way into the admin/cheat account.
    // The key lives in a Cloudflare secret, not in the repo.
    if (request.method === "POST" && url.pathname === "/admin/login") {
      const body = await readJson(request); if (!body) return json({ error: "bad json" }, 400);
      const { username, password } = body;
      if (!isStr(username) || !isStr(password)) return json({ error: "missing fields" }, 400);
      if (!env.ADMIN_KEY) return json({ error: "Admin disabled" }, 503);
      const okUser = username.toLowerCase() === ADMIN_USER;
      const okPass = await safeEqual(password, env.ADMIN_KEY);
      if (!okUser || !okPass) return json({ error: "Wrong password" }, 401);
      return json({ ok: true });
    }

    // Everything below needs the admin key, sent as a header (never in the URL).
    if (url.pathname === "/accounts" || url.pathname === "/admin/orphans" || url.pathname === "/admin/delete") {
      if (!env.ADMIN_KEY) return json({ error: "Admin disabled" }, 503);
      const given = request.headers.get("X-Admin-Key") || "";
      if (!(await safeEqual(given, env.ADMIN_KEY))) return json({ error: "Forbidden" }, 403);

      // GET /accounts — list all accounts
      if (request.method === "GET" && url.pathname === "/accounts") {
        const list = await env.LEADERBOARD.list({ prefix: "acct:" });
        const accounts = await Promise.all(
          list.keys.map(async k => {
            const d = await env.LEADERBOARD.get(k.name, "json");
            return { username: d?.username || k.name.replace("acct:",""), createdAt: d?.createdAt || null };
          })
        );
        return json({ ok: true, accounts });
      }

      // GET /admin/orphans — list user: entries with no matching acct:
      if (request.method === "GET" && url.pathname === "/admin/orphans") {
        const userList = await env.LEADERBOARD.list({ prefix: "user:" });
        const orphans = [];
        for (const k of userList.keys) {
          const uname = k.name.replace("user:", "");
          const acct = await env.LEADERBOARD.get(`acct:${uname}`);
          if (!acct) {
            const d = await env.LEADERBOARD.get(k.name, "json");
            orphans.push({ username: d?.username || uname });
          }
        }
        return json({ ok: true, orphans });
      }

      // POST /admin/delete — force-delete an account or orphaned entry
      if (request.method === "POST" && url.pathname === "/admin/delete") {
        const body = await readJson(request); if (!body) return json({ error: "bad json" }, 400);
        const { username } = body;
        if (!isStr(username) || !username) return json({ error: "missing username" }, 400);
        if (username.toLowerCase() === ADMIN_USER) return json({ error: "Cannot delete admin" }, 403);
        await env.LEADERBOARD.delete(`acct:${username.toLowerCase()}`);
        await env.LEADERBOARD.delete(`user:${username.toLowerCase()}`);
        await env.LEADERBOARD.delete(`save:${username.toLowerCase()}`);
        return json({ ok: true });
      }
    }

    // GET /top?cat=kills&n=10
    if (request.method === "GET" && url.pathname === "/top") {
      const cat = url.searchParams.get("cat");
      const n   = Math.max(1, Math.min(50, parseInt(url.searchParams.get("n") || "10") || 10));
      if (!VALID_CATS.includes(cat)) return json({ error: "invalid category" }, 400);
      const list = await env.LEADERBOARD.list({ prefix: "user:" });
      const entries = await Promise.all(
        list.keys.map(k => env.LEADERBOARD.get(k.name, "json"))
      );
      const valid = entries
        .filter(e => e && e[cat] !== undefined && e.username && e.username.toLowerCase() !== ADMIN_USER)
        .sort((a, b) => (b[cat] || 0) - (a[cat] || 0))
        .slice(0, n)
        .map((e, i) => ({ rank: i + 1, username: e.username, value: e[cat] }));
      return json(valid);
    }

    return json({ error: "not found" }, 404);
  }
};

function isStr(v) { return typeof v === "string" && v.length > 0 && v.length <= 200; }

async function readJson(request) {
  try { const b = await request.json(); return b && typeof b === "object" ? b : null; } catch { return null; }
}

// Constant-time string compare (hash both sides so lengths always match).
async function safeEqual(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(String(a))),
    crypto.subtle.digest("SHA-256", enc.encode(String(b))),
  ]);
  const A = new Uint8Array(ha), B = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < A.length; i++) diff |= A[i] ^ B[i];
  return diff === 0;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}
