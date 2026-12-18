# Galactic Horizons

Static browser game (open `index.html` through any web server) plus an optional Cloudflare Worker for accounts and the leaderboard.

## Deploying the Worker

The admin key is **not** stored in the code. Set it as a secret, then deploy:

```
npx wrangler secret put ADMIN_KEY
npx wrangler deploy
```

Use a long random value. Until `ADMIN_KEY` is set, admin login and the Admin Panel are disabled (503).
Log in as `therealknightadmin` with that key as the password. The key is kept in memory only, and is sent in an `X-Admin-Key` header.

Any key that was ever committed to git history (the old admin password) must be treated as public. Rotate it.

## Controls

WASD/Arrows move, mouse aims, click/Space shoots, Shift boosts, F fires a missile, V reloads, T cycles missiles, Q special, E formation, R ping.
