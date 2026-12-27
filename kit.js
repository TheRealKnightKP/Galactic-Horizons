// kit.js - sliced ships (R9, V1.13.3). Module KIT. Story Mode only.
//
// Franco's sprites cut into parts, so every ship comes apart: wings, pods, noses, engines. A part soaks up the hull damage that lands on it and
// breaks off once it has taken its share; what it did stops working (foes.js asks KIT.count). When a ship dies, whatever is left flies apart.
// The Dominion has its own, finer model (ships.js).
//   DEF[type].parts   polygons in sprite fractions (0..1 both ways, nose at x = 0). m: true makes the mirrored twin (id + "B")
//     f      share of the ship's hull it takes to break it off
//     job    gun | missile | engine | plate | emitter | bay | nose | none     plate = armor: what it soaks never reaches the ship
const KIT = (function () {
  "use strict";
  const W = 640, H = 480, MW = 128, MH = 96;
  const DEF = {
    Sprite: { parts: [
      { id: "wing", n: "Wing", m: true, f: 0.7, job: "none", p: [[.48, 0], [1, 0], [1, .30], [.82, .30], [.70, .31], [.64, .385], [.48, .37]] },
      { id: "nose", n: "Nose", f: 0.8, job: "nose", p: [[0, .3], [.15, .1], [.46, .1], [.44, .35], [.36, .42], [.36, .58], [.44, .65], [.46, .9], [.15, .9], [0, .7]] } ] },
    Raptor: { parts: [
      { id: "wing", n: "Wing", m: true, f: 0.45, job: "gun", p: [[0, 0], [1, 0], [1, .31], [.885, .345], [.66, .262], [.585, .31], [0, .30]] },
      { id: "nose", n: "Nose", f: 0.5, job: "nose", p: [[0, .3], [.52, .34], [.41, .5], [.52, .66], [0, .7]] },
      { id: "engine", n: "Engine", f: 0.4, job: "engine", p: [[.77, .5], [.885, .345], [1, .32], [1, .68], [.885, .655]] } ] },
    Rouge: { parts: [
      { id: "wing", n: "Wing", m: true, f: 0.22, job: "gun", p: [[.12, 0], [.53, 0], [.53, .262], [.36, .255], [.25, .315], [.12, .30]] },
      { id: "pod", n: "Missile pod", m: true, f: 0.2, job: "missile", p: [[.53, 0], [1, 0], [1, .335], [.80, .335], [.53, .262]] },
      { id: "nose", n: "Nose", f: 0.25, job: "nose", p: [[0, .36], [.20, .37], [.29, .42], [.29, .58], [.20, .63], [0, .64]] },
      { id: "engine", n: "Engine", f: 0.2, job: "engine", p: [[.70, .37], [.82, .345], [.82, .655], [.70, .63]] } ] },
    Corsair: { parts: [
      { id: "podT", n: "Fan pod", f: 0.18, job: "gun", p: [[.2, 0], [1, 0], [1, .30], [.78, .335], [.40, .355], [.2, .33]] },
      { id: "wingB", n: "Wing", f: 0.2, job: "none", p: [[.2, .60], [.40, .640], [.70, .655], [.88, .635], [1, .62], [1, 1], [.2, 1]] },
      { id: "nose", n: "Lance", f: 0.2, job: "nose", p: [[0, .4], [.22, .40], [.27, .5], [.22, .60], [0, .6]] },
      { id: "engine", n: "Engine", f: 0.15, job: "engine", p: [[.86, .34], [1, .33], [1, .66], [.86, .66]] } ] },
    Bulwark: { parts: [
      { id: "shield", n: "Shield wall", m: true, f: 0.55, job: "plate", p: [[0, .49], [0, .28], [.18, 0], [.50, 0], [.50, .11], [.405, .235], [.30, .495]] },
      { id: "pod", n: "Mortar pod", m: true, f: 0.12, job: "gun", p: [[.50, 0], [1, 0], [1, .31], [.80, .315], [.50, .24]] },
      { id: "engine", n: "Engine", f: 0.1, job: "engine", p: [[.80, .38], [.95, .34], [.95, .66], [.80, .62]] } ] },
    Healer: { parts: [
      { id: "arm", n: "Heal arm", m: true, f: 0.12, job: "emitter", p: [[0, .20], [.565, .20], [.565, .325], [.47, .335], [.34, .39], [0, .42]] },
      { id: "pod", n: "Pod", m: true, f: 0.1, job: "gun", p: [[.565, 0], [1, 0], [1, .355], [.70, .36], [.565, .335]] },
      { id: "nose", n: "Nose", f: 0.1, job: "nose", p: [[.2, .44], [.30, .44], [.345, .5], [.30, .56], [.2, .56]] },
      { id: "engine", n: "Engine", f: 0.1, job: "engine", p: [[.79, .36], [.95, .33], [.95, .67], [.79, .64]] } ] },
    Prometheus: { parts: [
      { id: "claw", n: "Bone claw", m: true, f: 0.07, job: "claw", p: [[.21, .05], [.52, .05], [.52, .24], [.345, .30], [.345, .46], [.255, .46], [.21, .38]] },
      { id: "bay", n: "Drone bay", m: true, f: 0.07, job: "bay", p: [[.58, 0], [1, 0], [1, .325], [.80, .33], [.58, .26]] },
      { id: "gun", n: "Fore gun", m: true, f: 0.05, job: "gun", p: [[.05, .29], [.215, .29], [.215, .375], [.16, .41], [.05, .41]] },
      { id: "eye", n: "The eye", f: 1, lock: true, job: "eye", p: [[.4555, .428], [.492, .45], [.507, .5], [.492, .55], [.4555, .572], [.419, .55], [.404, .5], [.419, .45]] },
      { id: "skull", n: "Skull cannon", f: 0.09, job: "nose", p: [[0, .41], [.16, .41], [.235, .45], [.235, .55], [.16, .59], [0, .59]] },
      { id: "engine", n: "Engine", f: 0.05, job: "engine", p: [[.885, .42], [.96, .40], [.96, .60], [.885, .58]] } ] },
    Turret: { parts: [
      { id: "gun", n: "Barrel", m: true, f: 0.4, job: "gun", p: [[0, .27], [.44, .25], [.44, .43], [0, .42]] } ] },
    // the Ascendants (V1.14). Franco's rules for their art: pale magenta crystals push, deep blue and purple ones shoot, the green is the cockpit
    Ghost: { parts: [
      { id: "gun", n: "Crystal gun", m: true, f: 0.3, job: "gun", p: [[.36, .13], [.52, .13], [.50, .19], [.52, .27], [.40, .31], [.36, .27]] },
      { id: "pod", n: "Pod", m: true, f: 0.35, job: "engine", p: [[.50, .14], [1, .12], [1, .24], [.82, .27], [.78, .33], [.62, .35], [.52, .28]] },
      { id: "nose", n: "Cockpit", f: 0.5, job: "nose", p: [[0, .34], [.15, .34], [.22, .42], [.245, .5], [.22, .58], [.15, .66], [0, .66]] } ] },
    Spectre: { parts: [
      { id: "wing", n: "Outer pod", m: true, f: 0.07, job: "engine", p: [[.50, .06], [1, .06], [1, .235], [.80, .23], [.66, .255], [.52, .28]] },
      { id: "pod", n: "Phase pod", m: true, f: 0.08, job: "phase", p: [[.58, .33], [.66, .265], [.80, .235], [1, .25], [1, .40], [.86, .43], [.70, .43], [.60, .39]] },
      { id: "gun", n: "Crystal battery", m: true, f: 0.05, job: "gun", p: [[.20, .20], [.34, .20], [.34, .245], [.25, .29], [.20, .27]] },
      { id: "core", n: "Spine crystal", f: 0.07, job: "core", p: [[.35, .42], [.52, .42], [.52, .58], [.35, .58]] },
      { id: "nose", n: "Cockpit", f: 0.10, job: "nose", p: [[0, .27], [.22, .27], [.29, .36], [.322, .5], [.29, .64], [.22, .73], [0, .73]] } ] },
    Dreadnaught: { parts: [
      { id: "arm", n: "Arm", m: true, f: 0.06, job: "arm", p: [[0, 0], [.44, 0], [.44, .12], [.40, .26], [.36, .33], [.30, .315], [.165, .33], [.155, .376], [0, .394]] },
      { id: "rib", n: "Rib battery", m: true, f: 0.05, job: "missile", p: [[.44, .05], [.675, .05], [.675, .295], [.52, .30], [.47, .24], [.44, .22]] },
      { id: "pod", n: "Drone pod", m: true, f: 0.05, job: "bay", p: [[.675, 0], [1, 0], [1, .285], [.675, .285]] },
      { id: "eye", n: "Eye", m: true, f: 0.035, job: "eye", p: [[.262, .435], [.29, .385], [.335, .38], [.35, .43], [.32, .472], [.285, .468]] },
      { id: "skull", n: "Skull", f: 0.10, job: "nose", p: [[0, .36], [.30, .34], [.36, .40], [.36, .60], [.30, .66], [0, .64]] },
      { id: "engine", n: "Engine", f: 0.05, job: "engine", p: [[.86, .42], [1, .42], [1, .58], [.86, .58]] } ] },
  };
  // the Eldritch (V1.44, eld.js). The flesh is the pilot: take it off and the ship lets go
  Object.assign(DEF, {
    Husk: { parts: [
      { id: "flesh", n: "Flesh", f: 0.34, job: "flesh", p: [[.32, .12], [.70, .12], [.74, .42], [.32, .43]] },
      { id: "wing", n: "Wing", m: true, f: 0.45, job: "gun", p: [[.04, .42], [.30, .16], [.62, 0], [.80, 0], [.72, .22], [.62, .34], [.30, .42]] },
      { id: "engine", n: "Engine", f: 0.4, job: "engine", p: [[.76, .34], [1, .34], [1, .66], [.76, .66]] },
      { id: "nose", n: "Nose", f: 0.5, job: "nose", p: [[.08, .43], [.50, .43], [.50, .60], [.08, .60]] } ] },
    Leech: { parts: [
      { id: "tail", n: "Tail", f: 0.6, job: "none", p: [[.70, 0], [1, 0], [1, 1], [.70, 1]] } ] },
    Weeper: { parts: [
      { id: "flesh", n: "Flesh", f: 0.26, job: "flesh", p: [[.24, .60], [.62, .54], [.64, .90], [.30, .96]] },
      { id: "pod", n: "Acid pod", m: true, f: 0.2, job: "missile", p: [[.62, 0], [1, 0], [1, .36], [.62, .36]] },
      { id: "wing", n: "Wing", m: true, f: 0.24, job: "gun", p: [[.16, 0], [.62, 0], [.62, .38], [.20, .40]] },
      { id: "nose", n: "Nose", f: 0.25, job: "nose", p: [[0, .40], [.20, .40], [.26, .50], [.20, .60], [0, .60]] },
      { id: "engine", n: "Engine", f: 0.2, job: "engine", p: [[.70, .40], [.84, .38], [.84, .62], [.70, .60]] } ] },
    Grasper: { parts: [
      { id: "arm", n: "Arms", f: 0.20, job: "arm", p: [[0, .16], [.12, .16], [.13, .34], [.13, .70], [.12, .90], [0, .90]] },
      { id: "flesh", n: "Flesh", f: 0.24, job: "flesh", p: [[.13, .30], [.42, .28], [.44, .70], [.13, .68]] },
      { id: "podT", n: "Pod", f: 0.18, job: "gun", p: [[.20, 0], [1, 0], [1, .33], [.44, .33], [.20, .28]] },
      { id: "wingB", n: "Wing", f: 0.2, job: "none", p: [[.38, .68], [.84, .66], [.88, .98], [.44, .98]] },
      { id: "engine", n: "Engine", f: 0.15, job: "engine", p: [[.84, .36], [1, .34], [1, .64], [.84, .64]] } ] },
    Choir: { parts: [
      { id: "flesh", n: "Its voice", f: 0.16, job: "flesh", p: [[.27, .28], [.50, .24], [.67, .32], [.67, .68], [.50, .76], [.27, .72]] },
      { id: "shield", n: "Shield wall", m: true, f: 0.45, job: "plate", p: [[0, .50], [0, .40], [.28, 0], [.48, .08], [.40, .27], [.27, .28], [.27, .50]] },
      { id: "pod", n: "Acid pod", m: true, f: 0.12, job: "gun", p: [[.50, 0], [1, 0], [1, .30], [.50, .30]] },
      { id: "engine", n: "Engine", f: 0.1, job: "engine", p: [[.80, .38], [.95, .36], [.95, .64], [.80, .62]] } ] },
    Carrier: { parts: [
      { id: "eye", n: "The hole", f: 1, lock: true, job: "eye", p: [[.44, .42], [.50, .50], [.44, .58], [.38, .50]] },
      { id: "flesh", n: "Flesh", f: 0.09, job: "flesh", p: [[.52, .18], [.92, .22], [.92, .36], [.52, .40]] },
      { id: "claw", n: "Bone claw", m: true, f: 0.07, job: "claw", p: [[.20, .05], [.50, .05], [.50, .24], [.36, .32], [.34, .44], [.24, .44], [.20, .36]] },
      { id: "bay", n: "Brood pouch", m: true, f: 0.07, job: "bay", p: [[.58, 0], [1, 0], [1, .22], [.58, .18]] },
      { id: "skull", n: "Skull", f: 0.09, job: "nose", p: [[0, .40], [.18, .38], [.20, .50], [.18, .62], [0, .60]] },
      { id: "engine", n: "Engine", f: 0.05, job: "engine", p: [[.86, .42], [.97, .40], [.97, .60], [.86, .58]] } ] } });
  const S = { broke: 0, gibs: [], torn: 0 };
  const rng = (seed) => { let s = seed || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
  // build: mirror the twins, roughen the cut edges, find centres
  for (const t in DEF) {
    const out = [];
    for (const q of DEF[t].parts) { out.push(q); if (q.m) out.push(Object.assign({}, q, { id: q.id + "B", p: q.p.map(([x, y]) => [x, 1 - y]).reverse() })); }
    out.forEach((q, i) => {
      const R = rng(i * 77 + t.length * 13 + 5), P = [], big = ENEMIES[t] && /apital/.test(ENEMIES[t].armorType) ? 0.008 : 0.014;
      for (let k = 0; k < q.p.length; k++) { const a = q.p[k], b = q.p[(k + 1) % q.p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.045)), out0 = (v) => v <= 0.001 || v >= 0.999; for (let j = 0; j < n; j++) { const f = j / n, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, e = out0(x) || out0(y) || j === 0 ? 0 : big; P.push([x + (R() - 0.5) * 2 * e, y + (R() - 0.5) * 2 * e]); } }
      q.poly = P; q.bit = 1 << i; let ar = 0, ax = 0, ay = 0; P.forEach((a, k) => { const b = P[(k + 1) % P.length], z = a[0] * b[1] - b[0] * a[1]; ar += z; ax += (a[0] + b[0]) * z; ay += (a[1] + b[1]) * z; }); q.cx = ax / (3 * ar); q.cy = ay / (3 * ar);      // rough centre until the picture is in
    });
    DEF[t].all = out; DEF[t].by = {}; for (const q of out) DEF[t].by[q.id] = q;
  }
  const inPoly = (P, x, y) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) k = !k; return k; };
  // which part is where: one small map per ship, 0 = nothing, 1 = body, 2.. = parts. Needs the picture, so it waits for it
  function mapOf(e) {
    const D = DEF[e.type]; if (!D) return null; if (D.map) return D.map; const im = e.img; if (!im || !im.complete || !im.naturalWidth) return null;
    const cv = document.createElement("canvas"); cv.width = MW; cv.height = MH; const c = cv.getContext("2d", { willReadFrequently: true }); c.drawImage(im, 0, 0, MW, MH); let d; try { d = c.getImageData(0, 0, MW, MH).data; } catch (er) { return null; }
    const m = new Uint8Array(MW * MH), sx = {}, n = {}; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { if (d[(y * MW + x) * 4 + 3] < 60) continue; let v = 1; const u = (x + 0.5) / MW, w = (y + 0.5) / MH; for (let k = 0; k < D.all.length; k++) if (inPoly(D.all[k].poly, u, w)) { v = k + 2; break; } m[y * MW + x] = v; if (v > 1) { sx[v] = sx[v] || [0, 0, 1, 1, 0, 0]; const q = sx[v]; q[0] += u; q[1] += w; q[2] = Math.min(q[2], u); q[3] = Math.min(q[3], w); q[4] = Math.max(q[4], u); q[5] = Math.max(q[5], w); n[v] = (n[v] || 0) + 1; } }
    D.all.forEach((q, k) => { const a = sx[k + 2]; if (a) { q.cx = a[0] / n[k + 2]; q.cy = a[1] / n[k + 2]; q.box = [a[2] - 0.02, a[3] - 0.02, a[4] + 0.02, a[5] + 0.02]; q.area = n[k + 2] / (MW * MH); } else q.box = [0, 0, 0.01, 0.01]; });
    return (D.map = m);
  }
  function attach(e) {
    const D = DEF[e.type]; if (!D) return; const p = {}; for (const q of D.all) p[q.id] = { hp: 1, gone: false, fl: 0 }; e.kit = { p, gone: 0, t: 0 }; mapOf(e);
    if (e.zones) { e.zones.list = e.zones.list.filter(z => z.k === "weak"); e.zones.mounts = []; e.zones.byId = {}; for (const t of e.turrets || []) delete t.mount; }      // the parts do that job now, only the weak point stays
  }
  // ── Space ──
  function tf(e) { const th = (e.rotation || 0) + (e.spriteAngleOffset || 0), s = Math.min(e.w / W, e.h / H); return { cx: e.x + e.w / 2, cy: e.y + e.h / 2, c: Math.cos(th), n: Math.sin(th), w: W * s, h: H * s, th }; }
  function pt(e, u, v) { const t = tf(e), a = (u - 0.5) * t.w, b = (v - 0.5) * t.h; return { x: t.cx + a * t.c - b * t.n, y: t.cy + a * t.n + b * t.c }; }
  function at(e, id) { const q = DEF[e.type].by[id]; return pt(e, q.cx, q.cy); }
  function cell(e, t, x, y) { const dx = x - t.cx, dy = y - t.cy, u = (dx * t.c + dy * t.n) / t.w + 0.5, v = (-dx * t.n + dy * t.c) / t.h + 0.5; if (u < 0 || v < 0 || u >= 1 || v >= 1) return 0; const k = DEF[e.type].map[(v * MH | 0) * MW + (u * MW | 0)]; return k > 1 && e.kit.p[DEF[e.type].all[k - 2].id].gone ? 0 : k; }
  // 0 = miss, 1 = body, 2.. = a part. r = how much slack to give
  function probe(e, x, y, r) {
    if (!mapOf(e)) return Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) < Math.min(e.w, e.h) * 0.45 + (r || 0) ? 1 : 0; const t = tf(e); if (Math.abs(x - t.cx) > e.w * 0.65 + r || Math.abs(y - t.cy) > e.w * 0.65 + r) return 0;
    let k = cell(e, t, x, y); if (k || !(r > 0.5)) return k; for (let i = 0; i < 8; i++) { k = cell(e, t, x + Math.cos(i * 0.7854) * r, y + Math.sin(i * 0.7854) * r); if (k) return k; } return 0;
  }
  const small = (e) => e.w < 150;                                // small ships stay easy to hit: the old round shape. Big ones go by their outline
  const slack = (e) => 4 + (small(e) ? 6 : 3);
  function hit(e, b) { return probe(e, b.x + (b.w || 0) / 2, b.y + (b.h || 0) / 2, Math.min(b.w || 0, b.h || 0) * 0.5 + slack(e)) > 0; }
  function ray(e, ox, oy, ang, range) {
    const c = Math.cos(ang), s = Math.sin(ang), dx = e.x + e.w / 2 - ox, dy = e.y + e.h / 2 - oy, R = e.w * 0.64, pr = dx * c + dy * s, pe = Math.abs(-dx * s + dy * c); if (pe > R || pr < -R) return null;
    for (let d = Math.max(0, pr - R), z = Math.min(range, pr + R); d <= z; d += 5) { const x = ox + c * d, y = oy + s * d; if (probe(e, x, y, 4)) return { t: d, x, y }; } return null;
  }
  function wall(e, ox, oy, ang, t0, t1) { const c = Math.cos(ang), s = Math.sin(ang); for (let d = t0; d < t1; d += 5) { const x = ox + c * d, y = oy + s * d; if (plated(e, x, y)) return { t: d, x, y }; } return null; }      // the first piece of shield wall on the way
  // ── Damage ── h0 = hull before the hit
  function after(e, b, h0) {
    const L = h0 - e.hp; if (!(L > 0) || e.hp <= 0 && !DEF[e.type]) return; const D = DEF[e.type], x = b.x + (b.w || 0) / 2, y = b.y + (b.h || 0) / 2; let k = probe(e, x, y, 2);
    if (k < 2) { if (small(e) && k === 0) { let bd = 1e9; D.all.forEach((q, i) => { if (e.kit.p[q.id].gone) return; const w = pt(e, q.cx, q.cy), d = Math.hypot(w.x - x, w.y - y); if (d < bd) { bd = d; k = i + 2; } }); if (bd > e.w * 0.4) return; } else return; }
    const q = D.all[k - 2], st = e.kit.p[q.id]; if (st.gone) return; st.fl = 6;
    if (q.job === "plate") { const cap = q.f * e.maxHp, sk = Math.min(L, st.hp * cap); e.hp = Math.min(e.maxHp, e.hp + sk); st.hp -= sk * Math.max(1, (b.armorStrip || 1) * 0.6) / cap; if (frameCount - (e._plT || -99) > 40) { e._plT = frameCount; FX.label(x, y - 8, "BLOCKED", "#ffe14a", 9, 26); } }
    else if (!q.lock) st.hp -= L / (q.f * e.maxHp);      // lock: only its own trick breaks it
    if (st.hp <= 0 && e.hp > 0) { if (DRD.keeps(e, q.id)) st.hp = 0.01; else breakPart(e, q.id); }
  }
  function plated(e, x, y) { const k = probe(e, x, y, 2); return k > 1 && DEF[e.type].all[k - 2].job === "plate"; }
  function breakPart(e, id, quiet) {
    const q = DEF[e.type].by[id], st = e.kit && e.kit.p[id]; if (!st || st.gone) return null; const w = pt(e, q.cx, q.cy), live = RX.keeps(e, id) ? RX.tag(e, id) : ""; st.gone = true; st.hp = 0; e.kit.gone |= q.bit; S.broke++;
    const z = Math.sqrt((q.area || 0.1)) * e.w; FX.burst(w.x, w.y, 8 + Math.min(20, z * 0.14), 4.5, 24, 2.6, "#ff9a3c"); FX.ring("ring", w.x, w.y, 3, 16 + z * 0.7, 15, "#ffd27a", 0.95, 3); FX.ring("disc", w.x, w.y, 3, 8 + z * 0.28, 7, "#ffffff", 0.7);
    if (!quiet) { FX.label(w.x, w.y - 12, q.n.toUpperCase() + (e.w > 80 ? " DOWN" : " OFF"), "#ffd27a", e.w > 150 ? 13 : 11, 48); STY.feed("part", e.w > 150 ? 70 : 35); if (window.gameMode === "story") IMP.part(e, w.x, w.y); if (e.w > 150) addShake(3); if (typeof SND !== "undefined") SND.play("part", { x: w.x }); }
    if (q.job === "engine") { e.speed *= 0.62; e.turnSpeed *= 0.7; e._engOut = 1; e._noFlame = true; } if (typeof FOE !== "undefined") FOE.onPart(e, q);
    const d = wreck(e, q, w, !!live); RX.broke(e, q, d, live, w); return d;
  }
  // a part that comes back
  function restore(e, id) { const q = DEF[e.type].by[id], st = e.kit && e.kit.p[id]; if (!st || !st.gone) return false; st.gone = false; st.hp = 1; st.fl = 6; e.kit.gone &= ~q.bit; return true; }
  // a slab of armor (react.js) comes off: a piece of the drawing with its own outline
  function slab(e, q, how) { return wreck(e, q, pt(e, q.cx, q.cy), how || true); }
  // the picture of one part alone (img + polygon), and of the ship without the parts it lost
  const art = new Map();
  function clipPath(c, P, w, h) { c.beginPath(); P.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x * w, y * h)); c.closePath(); }
  function piece(e, q) {
    const sp = LOOK.sprite(e.img, e.w, e.h, ""), k = e.type + "|" + q.id + "|" + sp.cv.width; let a = art.get(k); if (a) return a; const w = sp.cv.width, h = sp.cv.height, b = q.box, cv = document.createElement("canvas"); cv.width = Math.max(2, Math.ceil((b[2] - b[0]) * w)); cv.height = Math.max(2, Math.ceil((b[3] - b[1]) * h));
    const c = cv.getContext("2d"); c.translate(-b[0] * w, -b[1] * h); c.save(); clipPath(c, q.poly, w, h); c.clip(); c.drawImage(sp.cv, 0, 0); c.restore(); char(c, q.poly, w, h); GEAR.stamp(c, e.type, q.id, w, h);
    a = { cv, w: (b[2] - b[0]) * sp.dw, h: (b[3] - b[1]) * sp.dh }; art.set(k, a); return a;
  }
  function char(c, P, w, h) { c.globalCompositeOperation = "source-atop"; clipPath(c, P, w, h); c.lineJoin = "round"; const z = Math.max(1.1, Math.min(5, w / 110)); c.strokeStyle = "rgba(12,7,7,0.92)"; c.lineWidth = z * 3.4; c.stroke(); c.strokeStyle = "rgba(255,110,36,0.8)"; c.lineWidth = z * 0.8; c.stroke(); c.globalCompositeOperation = "source-over"; }
  // the same ship with every colour turned over (the Ascendants do it when they slip out of phase)
  const _inv = new WeakMap();
  function flip(s) { let a = _inv.get(s.cv); if (a) return a; const w = s.cv.width, h = s.cv.height, cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c = cv.getContext("2d"); c.drawImage(s.cv, 0, 0); c.globalCompositeOperation = "difference"; c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "destination-in"; c.drawImage(s.cv, 0, 0); a = { cv, dw: s.dw, dh: s.dh }; _inv.set(s.cv, a); return a; }
  function body(e) {
    const sp = LOOK.sprite(e.img, e.w, e.h, ""); if (!e.kit.gone) return sp; const k = e.img.src + "|" + e.kit.gone + "|" + sp.cv.width; let a = art.get(k); if (a) return a;
    const w = sp.cv.width, h = sp.cv.height, cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c = cv.getContext("2d"); c.drawImage(sp.cv, 0, 0); const G = DEF[e.type].all.filter(q => e.kit.gone & q.bit);
    c.globalCompositeOperation = "destination-out"; for (const q of G) { clipPath(c, q.poly, w, h); c.fill(); } for (const q of G) char(c, q.poly, w, h);
    if (art.size > 90) art.clear(); a = { cv, dw: sp.dw, dh: sp.dh }; art.set(k, a); return a;
  }
  // takes the lost parts out of a freshly painted ship (skin.js calls it on its scratch picture, so no new pictures are made when something comes off)
  function erase(q, o, s, k, W, H) {
    const P = DEF[o.type].all.filter(p => o.kit.gone & p.bit), path = (p) => { q.beginPath(); p.poly.forEach(([x, y], i) => q[i ? "lineTo" : "moveTo"]((x - 0.5) * s.dw, (y - 0.5) * s.dh)); q.closePath(); }; q.setTransform(k, 0, 0, k, W / 2, H / 2); q.globalAlpha = 1; q.globalCompositeOperation = "destination-out"; q.fillStyle = "#000"; for (const p of P) { path(p); q.fill(); }
    q.globalCompositeOperation = "source-atop"; q.lineJoin = "round"; const z = Math.max(1.1, Math.min(5, s.dw * k / 110)) / k; for (const p of P) { path(p); q.strokeStyle = "rgba(12,7,7,0.92)"; q.lineWidth = z * 3.4; q.stroke(); q.strokeStyle = "rgba(255,110,36,0.8)"; q.lineWidth = z * 0.8; q.stroke(); } q.globalCompositeOperation = "source-over";
  }
  function drawBody(c, o) {                                      // called by look.js, already at the ship's centre and turned
    if (!o.img || !o.img.complete || !o.img.naturalWidth) return false; const inv = o._inv > 0 || o._flick > 0 && (frameCount >> 2) % 2, g = o.kit.gone, s0 = low() && g ? body(o) : LOOK.sprite(o.img, o.w, o.h, ""), s = inv ? flip(s0) : s0; SKIN.show(c, s, o, low() && g ? null : SKIN.get(o.img, o.w), (o.rotation || 0) + (o.spriteAngleOffset || 0), o.type, !!inv, g ? erase : null, g);
    for (const q of DEF[o.type].all) { const st = o.kit.p[q.id]; if (st.gone || !(st.fl > 0)) continue; if (!SUB) st.fl--; if (!q.box || low()) continue; const a = piece(o, q); c.globalAlpha = 0.12 * st.fl; c.globalCompositeOperation = "lighter"; c.drawImage(a.cv, (q.box[0] - 0.5) * s.dw, (q.box[1] - 0.5) * s.dh, a.w, a.h); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; }
    return true;
  }
  const low = () => gameSettings.quality === "low";
  // ── What is left ── big pieces become real wrecks (cover, hookable, they stop shots); small ones just tumble off and burn out
  function wreck(e, q, w, keep) {
    if (!q.box) mapOf(e); if (!e.img || !e.img.complete || !e.img.naturalWidth || !q.box) return null; const a = piece(e, q), t = tf(e), away = Math.atan2(w.y - t.cy, w.x - t.cx) + (Math.random() - 0.5) * 0.6, sp = 3 + Math.random() * 4;
    const vx = (e.vx || 0) * 0.5 + Math.cos(away) * sp, vy = (e.vy || 0) * 0.5 + Math.sin(away) * sp;
    if (!keep && Math.min(a.w, a.h) < 34) { gib(a, w.x, w.y, vx * 0.8, vy * 0.8, t.th); return null; }
    const dw = Math.max(18, a.w * 0.72), dh = Math.max(18, a.h * 0.72), area = dw * dh, cap = DEBRIS_AREA_FRAC * GAME_W * GAME_H; while (keep !== "home" && _debrisArea + area > cap && debris.length) { const o = debris.shift(); if (o && !o.dead) _debrisArea -= o.w * o.h; } if (!keep && _debrisArea + area > cap * 1.6) { gib(a, w.x, w.y, vx, vy, t.th); return null; }
    const hp = Math.round(Math.min(1400, area * 0.35) * (0.8 + Math.random() * 0.4)), d = { x: w.x - dw / 2, y: w.y - dh / 2, w: dw, h: dh, hp, maxHp: hp, life: DEBRIS_LIFETIME, dead: false, color: "#ef4a06", rot: t.th, vx: vx * 1.5, vy: vy * 1.5, vr: (Math.random() - 0.5) * 0.09, art: { cv: a.cv, w: a.w, h: a.h, img: true }, ghost: true };
    debris.push(d); _debrisArea += area; return d;
  }
  function gib(a, x, y, vx, vy, rot) { if (S.gibs.length > 46) S.gibs.shift(); const t = 50 + Math.random() * 45; S.gibs.push({ a, x, y, vx, vy, rot, vr: (Math.random() - 0.5) * 0.24, t, T: t }); }
  function shatter(e) {                                          // a kill: every piece it still had
    if (!e.kit || !DEF[e.type].map) return false; if (SML.wreck(e)) return true; const t = tf(e); let big = 0;
    for (const q of DEF[e.type].all) { const st = e.kit.p[q.id]; if (st.gone || !q.box) continue; st.gone = true; const w = pt(e, q.cx, q.cy); if (e.w > 150 && big < 3) { big++; wreck(e, q, w); } else { const a = Math.atan2(w.y - t.cy, w.x - t.cx), s = 1.5 + Math.random() * 3.5; gib(piece(e, q), w.x, w.y, (e.vx || 0) * 0.6 + Math.cos(a) * s, (e.vy || 0) * 0.6 + Math.sin(a) * s, t.th); } e.kit.gone |= q.bit; }
    const s = body(e); gib({ cv: s.cv, w: s.dw, h: s.dh }, t.cx, t.cy, (e.vx || 0) * 0.5, (e.vy || 0) * 0.5, t.th); return true;
  }
  function tick() { for (let i = S.gibs.length - 1; i >= 0; i--) { const g = S.gibs[i]; if (--g.t <= 0) { S.gibs.splice(i, 1); continue; } g.x += g.vx; g.y += g.vy; g.vx *= 0.975; g.vy *= 0.975; g.rot += g.vr; } }
  function drawGibs(c) {
    for (const g of S.gibs) { if (!LOOK.edgeOn(g.x, g.y, g.a.w)) continue; const k = g.t / g.T; c.save(); c.translate(g.x, g.y); c.rotate(g.rot); c.globalAlpha = Math.min(1, k * 1.6); c.drawImage(g.a.cv, -g.a.w / 2, -g.a.h / 2, g.a.w, g.a.h); c.restore(); if (k > 0.55 && !low()) { c.globalCompositeOperation = "lighter"; LOOK.light(c, g.x, g.y, Math.min(60, g.a.w * 0.5), "#ff7a2a", (k - 0.55) * 0.9); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; } }
  }
  // the utility hook rips a part off: the closest loose one to where it holds
  function tear(e, x, y) { if (e._god || e._inv > 0) return undefined; let best = null, bd = 1e9; for (const q of DEF[e.type].all) { const st = e.kit.p[q.id]; if (st.gone || q.lock || DRD.keeps(e, q.id) || q.job === "plate" && st.hp > 0.35) continue; const w = pt(e, q.cx, q.cy), d = Math.hypot(w.x - x, w.y - y); if (d < bd) { bd = d; best = q.id; } } if (!best) return undefined; S.torn++; if (window.gameMode === "story") RX.st(e).how = "pull"; return breakPart(e, best, true); }
  const has = (e, id) => !!(e.kit && e.kit.p[id] && !e.kit.p[id].gone);
  const count = (e, job) => !e.kit ? 1 : DEF[e.type].all.filter(q => q.job === job && !e.kit.p[q.id].gone).length;
  const live = (e, job) => DEF[e.type].all.filter(q => q.job === job && !e.kit.p[q.id].gone);
  const wants = (e) => window.gameMode === "story" && !!DEF[e.type] && !e.isAlly;
  function reset() { S.gibs.length = 0; }
  return { DEF, S, wall, wants, attach, mapOf, pt, at, probe, hit, ray, after, plated, breakPart, slab, restore, tear, shatter, drawBody, drawGibs, tick, has, count, live, piece, body, flip, small, reset, tf };
})();
