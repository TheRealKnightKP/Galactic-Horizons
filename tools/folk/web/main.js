import * as THREE from 'three'; import { Person, MOODS } from './people.js';
const $ = (i) => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z), stage = $('stage'); stage.style.backgroundImage = `linear-gradient(rgba(8,14,28,.25),rgba(8,14,28,.55)),url(${DATA.bg})`;
const R = new THREE.WebGLRenderer({ canvas: $('cv'), alpha: true, antialias: true }); R.setPixelRatio(Math.min(2, devicePixelRatio)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 30); scene.add(new THREE.HemisphereLight('#a9c4ec', '#3a4254', 1.9));
const key = new THREE.DirectionalLight('#ffe2c0', 2.3); key.position.set(-1.0, 2.7, 3.0); key.target.position.set(0, 1.3, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .5, far: 8 }); key.shadow.bias = -.0008; key.shadow.normalBias = .006; scene.add(key, key.target);
for (const [x, i] of [[2.4, 1.7], [-2.4, .9]]) { const l = new THREE.DirectionalLight('#6fb6ff', i); l.position.set(x, 1.8, -1.8); scene.add(l); }
const rest = (o) => Object.assign({ uarmL: [6, 73, 0], uarmR: [6, -73, 0], farmL: [0, 0, -20], farmR: [0, 0, 20], handL: [0, 8, -8], handR: [0, -8, 8], fingL: [0, 22, 0], fingR: [0, -22, 0], chest: [0, 0, 0] }, o);
const m = await Person.load(scene, 'm', [-.225, 0, 0], .26, rest({})), f = await Person.load(scene, 'f', [.225, 0, .03], -.26, rest({ farmL: [0, -25, -62], uarmL: [4, 64, -8] })); $('wait').remove();
const face = (p) => p.root.localToWorld(V(0, p.eyeY, .09)), P = { m, f };
let mode = 'follow', mood = 'neutral', finger = null, moved = 0, idle = [null, null], it = 0, shot = 'both';
const CAM = { both: [[0, 1.47, 1], [0, 1.36, 0], .86, .68, 1.80], m: [[.62, 1.56, 1.25], [-.215, 1.525, 0], .46, .46, 1.80], f: [[-.58, 1.47, 1.25], [.215, 1.42, 0], .46, .46, 1.68] };
function aim() { const w = stage.clientWidth, h = stage.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; const [a, b, wide, tall, top] = CAM[shot], A = V(...a), B = V(...b), t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(wide / 2 / (t * cam.aspect), tall / 2 / t), up = Math.max(0, top - d * t - B.y); A.y += up; B.y += up;  // never cut a head off
  cam.position.copy(B).add(shot === 'both' ? V(0, .03, 1).setLength(d) : A.sub(B).setLength(d)); cam.lookAt(B); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
const ro = new ResizeObserver(aim); ro.observe(stage);
const at = (e) => { const r = stage.getBoundingClientRect(), n = V((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, .5).unproject(cam).sub(cam.position).normalize(); finger = cam.position.clone().add(n.multiplyScalar((.62 - cam.position.z) / n.z)); moved = performance.now(); if (mode === 'follow') $('say').textContent = ''; };
for (const q of ['pointerdown', 'pointermove']) $('cv').addEventListener(q, at);
$('moods').innerHTML = Object.keys(MOODS).map(k => `<button data-m="${k}" aria-pressed="${k === mood}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('');
const feel = (k) => { mood = k; document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === k)); if (mode === 'follow') m.mood = f.mood = k; }; $('moods').onclick = (e) => { const k = e.target.dataset.m; if (k) { if (mode === 'talk') go('follow'); feel(k); } };
// who says what, and where everybody looks while they do: m, f, cam (you), down, away
const TALK = [
  { w: 'm', s: 'Hey. Are they still watching us?', look: ['f', 'm'], mood: ['suspicious', 'neutral'], cam: 'both' },
  { w: 'f', s: 'Who?', look: ['f', 'm'], mood: ['suspicious', 'neutral'], cam: 'f' },
  { w: 'm', s: 'Them.', look: ['cam', 'm'], mood: ['suspicious', 'neutral'], cam: 'm' },
  { w: 'f', s: '', look: ['cam', 'cam'], mood: ['neutral', 'shocked'], cam: 'both', hold: 1.7 },
  { w: 'f', s: 'Oh. Hi.', look: ['f', 'cam'], mood: ['neutral', 'happy'], cam: 'f' },
  { w: 'm', s: 'Do not say hi! We do not even have names yet.', look: ['f', 'm'], mood: ['angry', 'neutral'], cam: 'm' },
  { w: 'f', s: 'You got a new face ten minutes ago, and this is what you do with it?', look: ['f', 'm'], mood: ['angry', 'suspicious'], cam: 'f' },
  { w: 'm', s: '...It is a good face, though.', look: ['down', 'm'], mood: ['sad', 'neutral'], cam: 'm' },
  { w: 'f', s: 'It is a good face.', look: ['f', 'm'], mood: ['happy', 'happy'], cam: 'both', hold: 1.6 }];
let line = -1, lt = 0; const cut = (s) => { shot = s; aim(); };
function next() { line++; if (line >= TALK.length) { go('follow'); $('say').textContent = 'Move your finger over them'; return; } const L = TALK[line]; lt = L.s.length / 15 + (L.hold || .9); m.mood = L.mood[0]; f.mood = L.mood[1]; m.speak(''); f.speak(''); P[L.w].speak(L.s); $('say').textContent = L.s; cut(L.cam); }
function go(k) { mode = k; $('follow').setAttribute('aria-pressed', k === 'follow'); $('talk').setAttribute('aria-pressed', k === 'talk'); m.speak(''); f.speak(''); if (k === 'talk') { line = -1; next(); } else { cut('both'); feel(mood); $('say').textContent = ''; } }
$('follow').onclick = () => go('follow'); $('talk').onclick = () => go('talk');
const spot = (k, i) => k === 'm' ? face(m) : k === 'f' ? face(f) : k === 'cam' ? cam.position.clone() : k === 'down' ? face(i ? f : m).add(V(i ? -.3 : .3, -.55, .5)) : face(i ? f : m).add(V(i ? 1 : -1, .25, .8));
let last = 0; export function step(dt) {
  let a, b; if (mode === 'talk') { lt -= dt; if (lt < 0) next(); } if (mode === 'talk') { const L = TALK[line]; a = spot(L.look[0], 0); b = spot(L.look[1], 1); }
  else if (finger && performance.now() - moved < 5000) a = b = finger; else { it -= dt; if (it < 0) { it = 1.2 + Math.random() * 2.4; const o = ['cam', 'cam', 'away', 'down']; idle = [Math.random() < .4 ? 'f' : o[Math.random() * 4 | 0], Math.random() < .4 ? 'm' : o[Math.random() * 4 | 0]]; } a = spot(idle[0] || 'cam', 0); b = spot(idle[1] || 'cam', 1); }
  m.update(dt, a); f.update(dt, b); R.render(scene, cam);
}
const loop = (t) => { step(Math.min(.05, (t - last) / 1000)); last = t; requestAnimationFrame(loop); }; aim(); if (!/[?&]still/.test(location.search)) requestAnimationFrame(loop); window.T_ = { step, go, m, f, feel, look: (x, y, z) => { finger = V(x, y, z); moved = performance.now() + 1e7; }, cut, get line() { return line; } };
