// dare.js - Badger's list (V1.41.0). Module DARE. What is on it is in levels/dares.js (GH_DARES).
//
// One dare for every mission, on top of the mission. It changes how you fly it, never what you have to do: nothing is lost if you leave it alone.
// HUD.event() tells it everything the style meter hears, step() looks at the rest once a logic frame, finish() ticks it off (save.dares) and pays P-points once.
// Ten of them, and your Comet may fly in his colours (save.streaks, drawn by model.js).
const DARE = (function () {
  "use strict";
  const T = { pay: 3, paint: 10, show: 200, fast: 1.02 };
  const S = { key: null, d: null, n: 0, bad: false, had: false, won: false, t: 0, show: 0, used: {}, hooks: 0, held: false };
  const ALL = () => window.GH_DARES || {}, kept = () => { const s = LV.loadSave(); return (s.dares = s.dares || {}); }, has = (k) => !!kept()[k], count = () => Object.keys(kept()).filter((k) => ALL()[k]).length, total = () => Object.keys(ALL()).length;
  const open = () => !!LV.bestOf("l08"), on = () => !!S.d && (S.test ? LAB.on() : LV.on() && LV.S.key === S.key && !LV.S.done);
  function begin(key) { const d = key && open() && ALL()[key] || null; Object.assign(S, { test: false, key, d, n: 0, bad: false, had: !!d && has(key), won: false, t: 0, show: 0, used: {}, hooks: 0, held: false }); }
  const demo = (ev, n) => { const l = Object.values(ALL()).find((d) => d.ev === ev || d.no === ev); Object.assign(S, { test: !!l, key: "lab", d: l ? Object.assign({}, l, n ? { n } : {}) : null, n: 0, bad: false, had: false, won: false, t: 0, show: l ? T.show : 0, used: {}, hooks: 0, held: false }); };      // the test lab
  function up(n) { if (S.bad || S.d.n && S.n >= S.d.n) return; S.n = n; S.show = T.show; if (S.n >= S.d.n) { SND.play("perfect", { volume: 0.6, pitch: 1.2 }); ST.buzz(30, "dare"); } }
  function fail() { if (S.bad) return; S.bad = true; S.show = T.show; SND.play("empty", { ui: true }); }
  function event(kind) { if (on() && S.d.ev === kind) up(S.n + 1); }

  function step() {
    if (!on()) return; if (S.show > 0) S.show--; const d = S.d, first = S.t++ === 0, G = GN.S; if (!player || player.dead) { if (d.no === "die" || d.no === "hull") fail(); return; }
    const hk = G.hooks !== S.hooks && !first; S.hooks = G.hooks;
    if (d.no === "gun" && !first && G.usedAt[d.gun] >= S.from) fail();
    else if (d.no === "hook" && hk && G.hook) fail();
    else if (d.no === "mend" && G.mend) fail();
    else if (d.no === "die" && LV.S.deaths) fail();
    else if (d.no === "alarm" && Object.keys(A2.S.al || {}).length) fail();
    else if (d.no === "front" && Object.keys(A2.S.fr || {}).length) fail();
    else if (d.no === "hull" && player.hp < player.maxHp * d.k) fail();
    if (first) S.from = frameCount + 1;
    if (d.ev === "sling") { const h = G.hook, held = !!(h && h.st === "on" && h.heavy !== false && h.kind !== "missile"); if (S.held && !h && Math.hypot(player.vx, player.vy) > player.maxSpeed * T.fast) up(S.n + 1); S.held = held; }
    else if (d.ev === "guns" && !first) { for (let i = 0; i < 6; i++) if (G.usedAt[i] >= S.from && !S.used[i]) { S.used[i] = 1; up(S.n + 1); } }
    else if (d.ev === "boats" && JOB.S.saved.length > S.n) up(JOB.S.saved.length);
  }
  const ok = () => !!S.d && !S.bad && (!S.d.n || S.n >= S.d.n);
  function finish() {                                            // before the run is written down, so the points are in the total
    if (S.test || !S.d || LV.S.key !== S.key) return; if (S.d.ev === "boats") S.n = Math.max(S.n, JOB.S.saved.length); if (!ok() || S.had) return; kept()[S.key] = 1; LV.loadSave().pts += T.pay; S.won = true; LV.writeSave();
  }

  // ── What the screen says ───────────────────────────────────
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const prog = () => (!S.d ? "" : S.bad ? "not this time" : S.d.n ? Math.min(S.n, S.d.n) + " of " + S.d.n : ok() ? "so far, so good" : "");
  function card() { if (!S.d) return ""; const g = ok(); return '<div class="gh-rec' + (g || S.had ? " got" : "") + '">BADGER\'S LIST: ' + (g || S.had ? "✓ " : "") + esc(S.d.s) + (S.won ? " &nbsp;+" + T.pay + " P" + (count() === T.paint ? "<br>TEN DONE. HIS COLOURS ARE YOURS (NOTES, BADGER'S LIST)" : "") : g || S.had ? "" : S.d.n ? " (" + Math.min(S.n, S.d.n) + " of " + S.d.n + ")" : "") + "</div>"; }
  const line = (k) => (!open() || !ALL()[k] || !LV.isOpen(k) ? "" : '<span class="gh-dare' + (has(k) ? " got" : "") + '">' + (has(k) ? "✓" : "☐") + " " + esc(ALL()[k].s) + "</span>");
  const pause = () => (S.d && !S.had && LV.S.key === S.key ? "\nBadger's list: " + S.d.s + " (" + (prog() || "finish it") + ")" : "");
  function hud(c, text, x, y, u) {                               // only when something changed
    if (!on() || !(S.show > 0) || S.had) return 0; const k = Math.min(1, S.show / 24, (T.show - S.show) / 8 + 0.2), full = S.d.n && S.n >= S.d.n, col = S.bad ? "#8a97a6" : full ? "#7dff8a" : "#ffe14a"; c.globalAlpha = k; c.strokeStyle = col; c.lineWidth = 1.5; c.strokeRect(x, y - 8 * u, 8 * u, 8 * u);
    if (full) { c.beginPath(); c.moveTo(x + 1.5 * u, y - 4 * u); c.lineTo(x + 3.6 * u, y - 1.6 * u); c.lineTo(x + 9 * u, y - 10 * u); c.stroke(); } text(c, S.d.w + (S.bad ? ": NOT THIS TIME" : S.d.n ? "  " + S.n + "/" + S.d.n : ""), x + 13 * u, y, col, 9 * u, "left", k); return 1;
  }
  function wrap(t, n) { const o = [""]; for (const w of t.split(" ")) { if ((o[o.length - 1] + w).length > n && o[o.length - 1]) o.push(""); o[o.length - 1] += (o[o.length - 1] ? " " : "") + w; } return o; }
  const paint = () => count() >= T.paint, streaks = () => S.force || paint() && !!LV.loadSave().streaks;
  function wear(v) { LV.loadSave().streaks = v ? 1 : 0; LV.writeSave(); }
  return { T, S, ALL, begin, demo, event, step, finish, ok, has, count, total, open, card, line, pause, hud, wrap, prog, paint, streaks, wear, esc };
})();
