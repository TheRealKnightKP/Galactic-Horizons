// pilot.js - the pilot's record (V1.41.0). Module PILOT. What used to be the Account page: what you have flown and how well, and the account under it.
//
// Everything here is read from the save (level.js), nothing is counted for this page alone. Badger's list (dare.js) has its page here too: UI.open("notes") shows it next to Galiant's notes.
const PILOT = (function () {
  "use strict";
  const COL = { D: "#8a97a6", C: "#9fe8ff", B: "#7dff8a", A: "#ffe14a", S: "#ff9a2e", P: "#ff3df0" }, S = { ask: false, msg: "" };
  const $ = (id) => document.getElementById(id), esc = (s) => DARE.esc(s).replace(/"/g, "&quot;"), missions = (act) => Object.values(GH_LEVELS).filter((l) => l.act === act && l.order && !l.secret).sort((a, b) => a.order - b.order);
  const TITLE = [["l25", "Pilot. Threw a planet once"], ["l23", "Pilot. Knows who it is"], ["l20", "Pilot. Still here"], ["l16", "Pilot of the Vengeance"], ["l11", "Pilot, across the border"], ["l05", "Comet pilot, alone"], ["l09", "Comet pilot"], ["l08", "Test pilot"], ["l00", "Cadet, top of the board"]];

  function stats() {
    const s = LV.loadSave(), l = Object.entries(s.levels).filter(([k]) => GH_LEVELS[k] && !GH_LEVELS[k].secret).map(([, v]) => v), n = (r) => l.filter((v) => v.rank === r).length, sum = (f) => l.reduce((a, v) => a + (v[f] || 0), 0), st = (s.story || {}).l09;
    return { missions: l.length, P: n("P"), S: n("S"), kills: sum("kills"), runs: sum("runs"), fast: l.reduce((a, v) => a + v.time, 0), box: BOX.count(), boxes: BOX.total(), list: DARE.count(), lists: DARE.total(), boats: st && st.saved ? st.saved.length : 0, wins: (s.me || {}).wins || 0 };
  }
  function tile(l) {
    const r = LV.loadSave().levels[l.id], o = LV.isOpen(l.id), d = DARE.open() && DARE.ALL()[l.id]; return '<div class="gh-rt' + (r ? "" : " no") + '"><b style="color:' + (r ? COL[r.rank] : "#3d5470") + '">' + (r ? r.rank : "·") + "</b><span>" + (o || r ? esc(l.name) : "...") + "</span><i>" + (r ? LV.fmt(r.time) : o ? "not flown" : "") + (d && r ? '<em class="' + (DARE.has(l.id) ? "on" : "") + '" title="Badger\'s list">' + (DARE.has(l.id) ? "✓" : "☐") + "</em>" : "") + "</i></div>";
  }
  function account() {
    const a = typeof currentAccount !== "undefined" ? currentAccount : null, guest = !a || a.username === "guest"; if (guest) return '<p>Playing as a guest. Your story is kept on this device, and you can carry it to another one from the Story page.</p><button onclick="showLoginFromMenu()">Log in or register</button>';
    if (S.ask) return '<p>Delete the account <b>' + esc(a.username) + '</b> for good? The stories on this device stay.</p><input id="pilotPass" type="password" autocomplete="current-password" placeholder="Your password"><p class="bad" role="status">' + esc(S.msg) + '</p><div class="gh-rb"><button onclick="PILOT.del(true)">Delete it</button><button data-gp-default="1" onclick="PILOT.del(false)">Keep it</button></div>';
    return "<p>Logged in as <b>" + esc(a.username) + "</b>. Your story is kept on this device.</p>" + (S.msg ? '<p class="bad" role="status">' + esc(S.msg) + "</p>" : "") + '<div class="gh-rb"><button onclick="PILOT.out()">Log out</button>' + (a.isAdmin ? '<button onclick="PILOT.admin()">Admin</button>' : '<button onclick="PILOT.ask()">Delete account</button>') + "</div>";
  }
  function render(el) {
    const q = stats(), t = (TITLE.find(([k]) => LV.bestOf(k)) || [0, "Cadet"])[1], row = (n, v) => "<tr><td>" + n + "</td><td>" + v + "</td></tr>";
    el.innerHTML = '<div class="gh-top"><button class="gh-ghost" data-gp-default="1" onclick="UI.close()">← Back</button><h2>Pilot record</h2><span class="gh-pts">' + VAR.points() + ' P</span></div><div class="gh-rec2"><div class="gh-id"><div class="gh-ph"><canvas data-ship="Comet" width="440" height="300"></canvas></div><h3>Galiant</h3><p class="gh-ti">' + esc(t) + "</p><table>"
      + row("Missions", q.missions + " of " + (missions(1).length + missions(2).length)) + row("P ranks", q.P) + row("S ranks", q.S) + row("Ships shot down", q.kills) + row("Times flown", q.runs) + (q.missions ? row("Best times, all together", LV.fmt(q.fast)) : "") + (q.box ? row("Recorders found", q.box + " of " + q.boxes) : "") + (DARE.open() ? row("Badger's list", q.list + " of " + q.lists) : "") + (q.wins ? row("Simulator 5 beaten", q.wins + (q.wins === 1 ? " time" : " times")) : "")
      + '</table><div class="gh-ac">' + account() + '</div></div><div class="gh-rl">' + [1, 2].filter((n) => n === 1 || LV.isOpen("l11") || LV.bestOf("l11")).map((n) => "<h4>" + ["", "Act 1: Lab Rat", "Act 2: No Answer"][n] + '</h4><div class="gh-rg">' + missions(n).map(tile).join("") + "</div>").join("") + "</div></div>"; UI.paint(el);
  }
  const again = () => { const el = $("pilotMenu"); if (el) render(el); };
  function open() { S.ask = false; S.msg = ""; UI.open("pilot"); }
  function out() { const r = logoutAccount(); if (!r.ok) { S.msg = r.error; again(); return; } UI.close(); buildLoginUI(); }
  function ask() { S.ask = true; S.msg = ""; again(); }
  async function del(yes) { if (!yes) { S.ask = false; S.msg = ""; again(); return; } const p = $("pilotPass"), r = await deleteAccount(currentAccount.username, p ? p.value : ""); if (r.ok) { S.ask = false; S.msg = ""; UI.close(); buildLoginUI(); } else { S.msg = r.error || "That did not work."; again(); } }
  function admin() { UI.close(); openAccountPanel(); }

  // ── Badger's list ──────────────────────────────────────────
  function list() {
    const n = DARE.count(), need = DARE.T.paint, st = DARE.streaks(), l = [...missions(1), ...missions(2)].filter((m) => DARE.ALL()[m.id]), side = (act) => l.filter((m) => m.act === act).map((m) => { const k = m.id, o = LV.isOpen(k) || LV.bestOf(k), g = DARE.has(k); return '<li class="' + (g ? "on" : o ? "" : "no") + '"><b>' + (g ? "✓" : "") + "</b><span>" + (o ? "<s>" + esc(DARE.ALL()[k].s) + "</s><i>" + esc(m.name) + "</i>" : "(he wrote something here)") + "</span></li>"; }).join("");
    return '<div class="gh-paper gh-list"><div class="gh-lh"><h3>' + (DARE.open() ? "Things G has to do before he can say he's a pilot" : "Nothing here yet") + "</h3><p>" + (DARE.open() ? "by me. No cheating. I'll know." : "Finish First Flight.") + "</p></div>" + (DARE.open() ? "<ol>" + side(1) + "</ol>" + (LV.isOpen("l11") ? '<p class="gh-lm">The other side of the page. He had already filled it in.</p><ol>' + side(2) + "</ol>" : "") : "")
      + (DARE.open() ? '<div class="gh-lf">' + (DARE.paint() ? "<p>Ten. His colours are yours.</p><button onclick=\"PILOT.wear()\">" + (st ? "Take his streaks off the Comet" : "Paint his streaks on the Comet") + "</button>" : "<p>Ten of these, and you may paint his white streaks on your Comet. " + n + " done. Each one pays " + DARE.T.pay + " P, once.</p>") + "</div>" : "") + "</div>";
  }
  function wear() { DARE.wear(!DARE.streaks()); SND.play("check", { ui: true }); UI.notes(); }
  return { S, stats, render, open, out, ask, del, admin, list, wear, missions };
})();
