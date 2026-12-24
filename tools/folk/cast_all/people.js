// A person: model, skeleton, and the head that turns after the eyes
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a);
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const tex = (s) => { const t = new THREE.Texture(s); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.needsUpdate = true; return t; };
// turns in degrees around the axes the models were posed with: x nods, y tilts, z turns
const turn = (x, y, z) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x * Math.PI / 180, y * Math.PI / 180, z * Math.PI / 180, 'ZYX')); return new THREE.Quaternion(q.x, q.z, -q.y, q.w); };
export const MOODS = {
  neutral: {}, happy: { open: .95, squint: .55, bi: 1, bo: 2, smile: 1.15, mw: 1.14 }, laughing: { open: 0, squint: .75, bi: 2.5, bo: 3, smile: 1.5, mw: 1.12, mo: 9 }, angry: { open: .84, squint: .35, bi: -5.5, bo: 2.5, smile: -.9, mw: .95 },
  sad: { open: .80, squint: .1, bi: 5, bo: -2.5, smile: -1.1, mw: .86 }, shocked: { open: 1.32, bi: 5.5, bo: 5, mw: .72, mo: 8, round: .3 }, suspicious: { open: .52, squint: .55, bi: -2.5, bo: 1, smile: -.25, mw: .9 }, tired: { open: .56, squint: 0, bi: 1.5, bo: -1.5, smile: -.3 } };
const BASE = { open: 1, squint: 0, bi: 0, bo: 0, mw: 1, mo: 0, smile: 0, round: 0 };
const SOUND = { a: [8, 1, 0], e: [5, 1.12, 0], i: [4, 1.16, 0], o: [7.5, .95, .7], u: [4.5, .85, 1], w: [3.5, .8, 1], m: [0, .95, 0], b: [0, .95, 0], p: [0, .95, 0], f: [1.8, 1, 0], v: [1.8, 1, 0], ' ': [.6, 1, 0], '.': [0, 1, 0], ',': [0, 1, 0], '?': [0, 1, 0] };
const IM = {}, MT = {};
export class Person {
  static async load(scene, k, at, yaw, pose, opt) {
    const p = new Person(); p.k = k; p.fem = !!opt.fem; p.look3 = null; p.base = opt.base || {}; p.size = opt.size || 1; const raw = Uint8Array.from(atob(DATA.glb[k]), c => c.charCodeAt(0)).buffer, g = await new Promise((ok, no) => new GLTFLoader().parse(raw, '', ok, no)); p.root = new THREE.Group(); p.root.add(g.scene); p.b = {}; p.rest = {};
    p.root.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isBone) { const n = o.name.replace('.', ''); p.b[n] = o; p.rest[n] = { l: o.quaternion.clone(), w: o.getWorldQuaternion(new THREE.Quaternion()) }; } });
    const T = {}; { const need = new Set(['bare_' + k]); g.scene.traverse(o => { if (o.isMesh && !o.material.name.startsWith('face')) need.add(o.material.name); }); for (const n of need) T[n] = IM[n] || (IM[n] = await img(DATA.tex[n])); } p.face = new Face(T['bare_' + k], p.fem, opt.style); p.ft = tex(p.face.cv);
    g.scene.traverse(o => { if (!o.isMesh) return; const n = o.material.name; o.material = n.startsWith('face') ? new THREE.MeshLambertMaterial({ map: p.ft }) : MT[n] || (MT[n] = new (/^(lampglow|screen)$/.test(n) ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial)({ map: tex(T[n]), side: /^(hair|streak|skin|collar|jacket|coat|dress|shawl|hood|tied|bowl|scarf|strap|arm)/.test(n) ? THREE.DoubleSide : THREE.FrontSide })); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; });
    for (const n in pose) p.set(n, turn(...pose[n])); p.pose = pose; p.root.position.set(...at); p.root.rotation.y = yaw; p.root.scale.setScalar(p.size); p.root.updateMatrixWorld(true); scene.add(p.root);
    const s = p.fem ? 1.05 * .955 : 1.05, hy = p.fem ? 1.372 : 1.482; const hk = opt.head || 1, big = (e) => e.sub(p.h0).multiplyScalar(hk).add(p.h0); p.h0 = V(0, hy + .015, -.012); p.eyes = [-1, 1].map(q => big(V(q * .037 * s, hy + .1015 * s, .012 + .070 * s))); p.eyeY = big(V(0, hy + .1015 * s, 0)).y; p.top = big(V(0, hy + .25 * s, 0)).y;
    Object.assign(p, { yaw: 0, pit: 0, roll: 0, look: V(0, 1.5, 3), jit: V(0, 0, 0), jt: 0, blink: -1, nb: rnd(1, 3), cur: Object.assign({}, BASE, { lx: 0, ly: 0, rx: 0, ry: 0 }), mood: 'neutral', say: '', st: 0, t: rnd(0, 9), last: V(0, 0, 1), pt: 0 }); return p;
  }
  set(n, q) { const r = this.rest[n]; if (r) this.b[n].quaternion.copy(r.l).multiply(r.w.clone().invert().multiply(q).multiply(r.w)); }
  speak(s) { this.say = s.toLowerCase(); this.st = 0; }
  get talking() { return this.st * 15 < this.say.length; }
  update(dt, target) {
    this.t += dt; const root = this.root, m = MOODS[this.mood], c = this.cur, k = (r) => 1 - Math.exp(-dt * r);
    // where the eyes want to be. They never hold perfectly still
    this.jt -= dt; if (this.jt < 0) { this.jt = rnd(.35, 1.5); this.jit.set(rnd(-.022, .022), rnd(-.014, .014), 0); } const g = target.clone().add(this.jit); if (g.distanceTo(this.look) > .35 && this.blink < 0 && Math.random() < .5) this.blink = 0; this.look.copy(g);
    // the head: later than the eyes, and not all the way
    const l = root.worldToLocal(g.clone()).sub(V(0, this.eyeY, .08)), yaw = Math.atan2(l.x, Math.max(.05, l.z)), pit = Math.atan2(l.y, Math.hypot(l.x, l.z)), soft = (v, d) => Math.sign(v) * Math.max(0, Math.abs(v) - d), nod = this.talking ? Math.sin(this.t * 7.3) * .022 + Math.sin(this.t * 3.1) * .03 : 0;
    this.yaw += (clamp(soft(yaw, .10) * .80, -1.05, 1.05) - this.yaw) * k(5.5); this.pit += (clamp(soft(pit, .06) * .66, -.5, .45) + nod * 1.2 + (this.mood === 'sad' || this.mood === 'tired' ? -.10 : 0) - this.pit) * k(6); this.roll += ((this.mood === 'suspicious' ? .09 : this.mood === 'happy' ? -.05 : 0) + Math.sin(this.t * .6) * .012 - this.roll) * k(4);
    const rot = (f) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.pit * f, this.yaw * f, this.roll * f, 'YXZ')), br = Math.sin(this.t * 1.7); this.set('neck', rot(.38)); this.set('head', rot(.62)); const C = this.pose.chest || [0, 0, 0]; this.set('chest', turn(C[0] - br * .7, C[1], C[2] + this.yaw * 9)); for (const s of ['L', 'R']) { const a = this.pose['uarm' + s]; this.set('uarm' + s, turn(a[0], a[1] + (s === 'L' ? -1 : 1) * br * .8, a[2])); } root.updateMatrixWorld(true);
    // each eye aims from where it is now, so while the head turns under them they stay on the target
    const hb = this.b.head, hq = hb.getWorldQuaternion(new THREE.Quaternion()).multiply(this.rest.head.w.clone().invert()), hp = hb.getWorldPosition(V()), inv = hq.clone().invert(); const off = this.eyes.map(e => { const w = e.clone().sub(this.h0).multiplyScalar(this.size).applyQuaternion(hq).add(hp), d = g.clone().sub(w).applyQuaternion(inv); return [clamp(Math.atan2(d.x, Math.max(.02, d.z)) * 15, -7.6, 7.6), clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)) * 15, -5.5, 5)]; });
    const f = k(38); c.lx += (off[0][0] - c.lx) * f; c.ly += (off[0][1] - c.ly) * f; c.rx += (off[1][0] - c.rx) * f; c.ry += (off[1][1] - c.ry) * f;
    // the face
    const w = Object.assign({}, BASE, m); for (const n in this.base) w[n] += this.base[n]; if (this.talking) { this.st += dt; const v = SOUND[this.say[Math.floor(this.st * 15 / 1.25) * 1.25 | 0]] || [2.6, 1, 0]; w.mo = v[0] * (this.mood === 'tired' ? .6 : 1); w.mw *= v[1]; w.round = v[2]; w.smile *= .7; w.bi += Math.sin(this.t * 2.3) * .8; w.bo += Math.sin(this.t * 2.3) * 1.2; } else if (this.mood === 'laughing') w.mo = 7 + Math.sin(this.t * 17) * 2.5;
    for (const n in BASE) c[n] += (w[n] - c[n]) * k(n === 'mo' || n === 'mw' || n === 'round' ? 26 : 11);
    this.nb -= dt; if (this.nb < 0) { this.blink = 0; this.nb = Math.random() < .18 ? .28 : rnd(1.8, 5.2); } let lid = 1; if (this.blink >= 0) { this.blink += dt; const b = this.blink; lid = b < .06 ? 1 - b / .06 : b < .10 ? 0 : b < .22 ? (b - .10) / .12 : 1; if (b > .22) this.blink = -1; }
    this.pt += dt; if (this.pt > .03) { this.pt = 0; if (this.face.paint(Object.assign({}, c, { open: c.open * lid }))) this.ft.needsUpdate = true; }
  }
}
