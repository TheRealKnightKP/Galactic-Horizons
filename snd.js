// snd.js - sounds made in code (V1.13). Module SND.
//
// Every Story Mode action has its own short sound, rendered once into a buffer the first time the audio starts (a few milliseconds each), so
// nothing has to be downloaded. The old recorded files in assets/sounds stay for the cannon, hits and explosions.
//   SND.play(name, { volume, pitch })   one shot, a repeat inside `gap` ms is dropped so crowds do not turn to mush
//   SND.loop(name, on, { volume })      a looping voice that fades in and out (the arc beam)
const SND = (function () {
  "use strict";
  const buf = {}, last = {}, loops = {}; let made = false;
  const TAU = Math.PI * 2;
  // each recipe: length in seconds, gain, and a function of time returning -1..1. n() is noise, s.* is scratch state kept between samples
  const R = {
    saw:     { len: 0.30, vol: 0.40, f: (t, s, n) => { s.p = (s.p || 0) + (520 + 900 * Math.exp(-t * 12)) / s.sr; s.q = (s.q || 0) + 38 / s.sr; const m = 0.55 + 0.45 * Math.sin(TAU * s.q); return (Math.sin(TAU * s.p + 1.6 * Math.sin(TAU * s.p * 2.76)) * 0.6 + n() * 0.22) * m * env(t, 0.004, 0.30, 6); } },
    recall:  { len: 0.26, vol: 0.30, f: (t, s, n) => { s.p = (s.p || 0) + (300 + 1500 * t / 0.26) / s.sr; return (Math.sin(TAU * s.p) * 0.45 + n() * 0.12 * (t / 0.26)) * env(t, 0.05, 0.26, 3); } },
    volley:  { len: 0.42, vol: 0.55, f: (t, s, n) => { const d = Math.exp(-t * 7); return (Math.sin(TAU * 740 * t) * 0.35 + Math.sin(TAU * 1108 * t) * 0.25 + Math.sin(TAU * 1866 * t) * 0.18 * Math.exp(-t * 14) + n() * 0.5 * Math.exp(-t * 70)) * d * Math.min(1, t / 0.002); } },
    catch:   { len: 0.09, vol: 0.28, f: (t, s, n) => (Math.sin(TAU * 1250 * t) * 0.5 + n() * 0.3 * Math.exp(-t * 90)) * env(t, 0.001, 0.09, 5) },
    pop:     { len: 0.50, vol: 0.62, f: (t, s, n) => { s.p = (s.p || 0) + (70 + 260 * Math.exp(-t * 22)) / s.sr; s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.35; return (Math.sin(TAU * s.p) * 0.8 * Math.exp(-t * 8) + s.l * 0.7 * Math.exp(-t * 16) + Math.sin(TAU * 1320 * t) * 0.18 * Math.exp(-t * 9)) * Math.min(1, t / 0.002); } },
    ball:    { len: 0.24, vol: 0.45, f: (t, s, n) => { s.p = (s.p || 0) + (210 + 260 * Math.exp(-t * 18)) / s.sr; return (Math.sin(TAU * s.p) * 0.8 + Math.sin(TAU * s.p * 0.5) * 0.3 + n() * 0.2 * Math.exp(-t * 60)) * env(t, 0.003, 0.24, 5); } },
    missile: { len: 0.55, vol: 0.40, f: (t, s, n) => { const c = 0.05 + 0.32 * Math.exp(-t * 5); s.l = (s.l || 0) + (n() - (s.l || 0)) * c; return s.l * 1.6 * env(t, 0.012, 0.55, 3.2) + Math.sin(TAU * (90 + 40 * t) * t) * 0.25 * Math.exp(-t * 9); } },
    hook:    { len: 0.22, vol: 0.38, f: (t, s, n) => { s.p = (s.p || 0) + (1900 - 1100 * t / 0.22) / s.sr; const r = 0.5 + 0.5 * Math.sign(Math.sin(TAU * 62 * t)); return (Math.sin(TAU * s.p) * 0.35 * r + n() * 0.14 * r) * env(t, 0.002, 0.22, 3); } },
    grab:    { len: 0.18, vol: 0.50, f: (t, s, n) => (Math.sin(TAU * 420 * t) * 0.5 + Math.sin(TAU * 633 * t) * 0.35 + n() * 0.5 * Math.exp(-t * 80)) * env(t, 0.001, 0.18, 7) },
    device:  { len: 0.20, vol: 0.34, f: (t, s) => { const f = t < 0.07 ? 660 : 990; return (Math.sin(TAU * f * t) * 0.6 + Math.sin(TAU * f * 2 * t) * 0.15) * env(t % 0.07 + (t < 0.07 ? 0 : 0.0), 0.004, 0.13, 3) * (1 - t / 0.2); } },
    snap:    { len: 0.32, vol: 0.50, f: (t, s, n) => { s.p = (s.p || 0) + (240 + 3000 * Math.exp(-t * 26)) / s.sr; return (Math.sin(TAU * s.p) * 0.6 + n() * 0.45 * Math.exp(-t * 34)) * env(t, 0.001, 0.32, 6); } },
    dash:    { len: 0.24, vol: 0.34, f: (t, s, n) => { const c = 0.08 + 0.45 * Math.sin(Math.PI * Math.min(1, t / 0.24)); s.l = (s.l || 0) + (n() - (s.l || 0)) * c; return s.l * 1.1 * env(t, 0.02, 0.24, 2.6); } },
    parry:   { len: 0.50, vol: 0.62, f: (t, s, n) => (Math.sin(TAU * 1480 * t) * 0.35 + Math.sin(TAU * 2217 * t) * 0.24 + Math.sin(TAU * 3121 * t) * 0.14 * Math.exp(-t * 10) + n() * 0.6 * Math.exp(-t * 110)) * Math.exp(-t * 7.5) * Math.min(1, t / 0.001) },
    perfect: { len: 0.85, vol: 0.62, f: (t, s, n) => (Math.sin(TAU * 988 * t) * 0.28 + Math.sin(TAU * 1480 * t) * 0.26 + Math.sin(TAU * 1976 * t) * 0.2 + Math.sin(TAU * 2960 * t) * 0.1 + n() * 0.5 * Math.exp(-t * 90)) * Math.exp(-t * 4.6) * Math.min(1, t / 0.001) },
    swap:    { len: 0.06, vol: 0.22, f: (t, s, n) => (Math.sin(TAU * 880 * t) * 0.4 + n() * 0.35 * Math.exp(-t * 120)) * env(t, 0.001, 0.06, 4) },
    rank:    { len: 0.38, vol: 0.32, f: (t) => { const k = Math.floor(t / 0.07), f = [523, 659, 784, 1047][Math.min(3, k)]; return (Math.sin(TAU * f * t) * 0.5 + Math.sin(TAU * f * 2 * t) * 0.14) * Math.exp(-(t - Math.min(3, k) * 0.07) * 9); } },
    check:   { len: 0.62, vol: 0.40, f: (t) => { const k = t < 0.12 ? 0 : 1, f = [587, 880][k]; return (Math.sin(TAU * f * t) * 0.5 + Math.sin(TAU * f * 1.5 * t) * 0.16) * Math.exp(-(t - k * 0.12) * 5.5); } },
    // under every hit since V1.36, by how heavy it was (impact.js)
    tick:    { len: 0.045, vol: 0.20, f: (t, s, n) => (n() * 0.6 * Math.exp(-t * 160) + Math.sin(TAU * 2100 * t) * 0.35 * Math.exp(-t * 120)) },
    thump:   { len: 0.20, vol: 0.52, f: (t, s, n) => { s.p = (s.p || 0) + (62 + 210 * Math.exp(-t * 48)) / s.sr; s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.5; return Math.tanh((Math.sin(TAU * s.p) * 1.5 * Math.exp(-t * 17) + s.l * 1.2 * Math.exp(-t * 85) + n() * 0.5 * Math.exp(-t * 300)) * 1.3) * 0.8; } },
    slam:    { len: 0.62, vol: 0.66, f: (t, s, n) => { s.p = (s.p || 0) + (38 + 190 * Math.exp(-t * 30)) / s.sr; s.l = (s.l || 0) + (n() - (s.l || 0)) * (0.06 + 0.5 * Math.exp(-t * 26)); return Math.tanh((Math.sin(TAU * s.p) * 1.7 * Math.exp(-t * 6.5) + s.l * 1.9 * Math.exp(-t * 15) + n() * 0.7 * Math.exp(-t * 240)) * 1.4) * 0.8 * Math.min(1, (0.62 - t) / 0.03); } },
    hurt:    { len: 0.20, vol: 0.50, f: (t, s, n) => { s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.18; return (s.l * 1.6 + Math.sin(TAU * (130 - 260 * t) * t) * 0.6) * env(t, 0.002, 0.20, 5); } },
    charge:  { len: 0.22, vol: 0.28, f: (t) => (Math.sin(TAU * 1760 * t) * 0.4 + Math.sin(TAU * 2640 * t) * 0.2) * env(t, 0.004, 0.22, 5) },
    empty:   { len: 0.05, vol: 0.25, f: (t, s, n) => n() * 0.5 * env(t, 0.001, 0.05, 6) },
    ui:      { len: 0.05, vol: 0.20, f: (t) => Math.sin(TAU * 1100 * t) * 0.5 * env(t, 0.002, 0.05, 4) },
    warn:    { len: 0.50, vol: 0.40, f: (t) => { const g = (t % 0.25) < 0.13 ? 1 : 0; return (Math.sin(TAU * 440 * t) + Math.sin(TAU * 466 * t)) * 0.3 * g; } },
    // enemies (V1.13.3): lower and rougher than yours, so you can tell by ear whose shot that was
    foe:     { len: 0.15, vol: 0.26, f: (t, s, n) => { s.p = (s.p || 0) + (300 + 700 * Math.exp(-t * 26)) / s.sr; return (tri(s.p) * 0.6 + n() * 0.14 * Math.exp(-t * 60)) * env(t, 0.002, 0.15, 5); } },
    foeShell:{ len: 0.28, vol: 0.40, f: (t, s, n) => { s.p = (s.p || 0) + (75 + 190 * Math.exp(-t * 24)) / s.sr; s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.3; return (Math.sin(TAU * s.p) * 0.8 + s.l * 0.6 * Math.exp(-t * 28)) * env(t, 0.002, 0.28, 5.5); } },
    foeFan:  { len: 0.30, vol: 0.34, f: (t, s, n) => { s.p = (s.p || 0) + (220 + 520 * Math.exp(-t * 14)) / s.sr; return (tri(s.p) * 0.45 + tri(s.p * 1.5) * 0.3 + n() * 0.2 * Math.exp(-t * 40)) * env(t, 0.003, 0.3, 4); } },
    foeMissile: { len: 0.5, vol: 0.30, f: (t, s, n) => { const c = 0.03 + 0.2 * Math.exp(-t * 6); s.l = (s.l || 0) + (n() - (s.l || 0)) * c; return s.l * 1.9 * env(t, 0.02, 0.5, 3); } },
    ram:     { len: 0.34, vol: 0.30, f: (t, s, n) => { s.p = (s.p || 0) + (420 + 1500 * t / 0.34) / s.sr; return (tri(s.p) * 0.4 + tri(s.p * 1.01) * 0.3) * env(t, 0.02, 0.34, 1.6) * (0.6 + 0.4 * Math.sign(Math.sin(TAU * 34 * t))); } },
    // the Ascendants: glass and something breathing in backwards
    ascend:  { len: 0.32, vol: 0.30, f: (t, s, n) => { const w = TAU * t; return (Math.sin(w * 1870 + 2.4 * Math.sin(w * 2618) * Math.exp(-t * 9)) * 0.45 + Math.sin(w * 3021) * 0.16) * env(t, 0.002, 0.32, 5); } },
    srank:   { len: 1.1, vol: 0.46, f: (t, s, n) => { let v = 0; [0, 7, 12, 19, 24].forEach((q, i) => { const u = t - i * 0.045; if (u > 0) v += Math.sin(TAU * 293.66 * Math.pow(2, q / 12) * u + 1.4 * Math.sin(TAU * 587.3 * u) * Math.exp(-u * 8)) * Math.exp(-u * 3.6) * 0.24; }); s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.3; return v + Math.sin(TAU * (52 + 90 * Math.exp(-t * 18)) * t) * Math.exp(-t * 6) * 0.5 + s.l * 0.25 * Math.exp(-t * 7); } },
    phase:   { len: 0.75, vol: 0.44, f: (t, s, n) => { const k = t / 0.75; s.p = (s.p || 0) + (180 + 900 * k * k) / s.sr; s.l = (s.l || 0) + (n() - (s.l || 0)) * (0.02 + 0.4 * k); return (Math.sin(TAU * s.p) * 0.4 + Math.sin(TAU * s.p * 1.414) * 0.3 + s.l * 0.7) * k * k * Math.min(1, (0.75 - t) / 0.02); } },
    lock:    { len: 0.16, vol: 0.38, f: (t) => Math.sin(TAU * 1320 * t) * 0.5 * ((t % 0.08) < 0.045 ? 1 : 0) },
    lance:   { len: 0.55, vol: 0.55, f: (t, s, n) => { s.p = (s.p || 0) + (90 + 1700 * Math.exp(-t * 15)) / s.sr; s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.45; return (Math.sin(TAU * s.p + 1.3 * Math.sin(TAU * s.p * 0.5)) * 0.6 + s.l * 0.5 * Math.exp(-t * 10)) * env(t, 0.002, 0.55, 4.5); } },
    ring:    { len: 0.90, vol: 0.50, f: (t, s, n) => { s.p = (s.p || 0) + (52 + 120 * Math.exp(-t * 6)) / s.sr; return (Math.sin(TAU * s.p) * 0.8 + Math.sin(TAU * s.p * 3.01) * 0.2) * env(t, 0.004, 0.9, 3.6) + Math.sin(TAU * (300 + 500 * t) * t) * 0.12 * env(t, 0.2, 0.9, 2); } },
    launch:  { len: 0.45, vol: 0.32, f: (t, s, n) => { const c = 0.05 + 0.3 * Math.min(1, t / 0.3); s.l = (s.l || 0) + (n() - (s.l || 0)) * c; return s.l * 1.2 * env(t, 0.05, 0.45, 2.4) + Math.sin(TAU * 160 * t) * 0.2 * Math.exp(-t * 12); } },
    claw:    { len: 0.40, vol: 0.50, f: (t, s, n) => { s.l = (s.l || 0) + (n() - (s.l || 0)) * (0.7 - 0.5 * t / 0.4); return (s.l * 0.8 * (0.5 + 0.5 * Math.sin(TAU * 90 * t)) + Math.sin(TAU * (150 - 120 * t) * t) * 0.5) * env(t, 0.004, 0.4, 4.5); } },
    boom:    { len: 0.55, vol: 0.46, f: (t, s, n) => { s.p = (s.p || 0) + (42 + 120 * Math.exp(-t * 16)) / s.sr; s.l = (s.l || 0) + (n() - (s.l || 0)) * (0.04 + 0.3 * Math.exp(-t * 9)); return (Math.sin(TAU * s.p) * 0.6 + s.l * 1.3) * env(t, 0.002, 0.55, 4.5); } },
    clang:   { len: 0.55, vol: 0.42, f: (t, s, n) => (Math.sin(TAU * 412 * t) * 0.3 + Math.sin(TAU * 1097 * t) * 0.26 * Math.exp(-t * 5) + Math.sin(TAU * 1733 * t) * 0.2 * Math.exp(-t * 9) + Math.sin(TAU * 2891 * t) * 0.12 * Math.exp(-t * 16)) * Math.exp(-t * 8) + n() * 0.5 * Math.exp(-t * 130) },
    ping:    { len: 0.40, vol: 0.30, f: (t, s, n) => { const f = 2900 - 1500 * t / 0.4; s.p = (s.p || 0) + f / s.sr; return (Math.sin(TAU * s.p) * 0.42 + Math.sin(TAU * s.p * 1.51) * 0.18) * Math.exp(-t * 10) + n() * 0.5 * Math.exp(-t * 200); } },
    rip:     { len: 0.60, vol: 0.55, f: (t, s, n) => { s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.35; const g = Math.sin(TAU * (34 + 60 * t) * t) > 0 ? 1 : 0.3; return s.l * 1.5 * g * Math.exp(-t * 6) + (Math.sin(TAU * 233 * t) + Math.sin(TAU * 387 * t)) * 0.2 * Math.exp(-t * 7); } },
    part:    { len: 0.42, vol: 0.52, f: (t, s, n) => { s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.5; return (Math.sin(TAU * 311 * t) * 0.24 + Math.sin(TAU * 497 * t) * 0.2 + Math.sin(TAU * 823 * t) * 0.14) * Math.exp(-t * 11) + s.l * 0.9 * Math.exp(-t * 20) + Math.sin(TAU * (90 - 60 * t) * t) * 0.5 * Math.exp(-t * 9); } },
    door:    { len: 0.70, vol: 0.42, f: (t, s, n) => { s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.1; return (s.l * 1.2 + tri(46 * t) * 0.3) * env(t, 0.03, 0.62, 1.2) + (t > 0.5 ? Math.sin(TAU * 70 * t) * Math.exp(-(t - 0.5) * 30) : 0); } },
    wall:    { len: 0.22, vol: 0.40, f: (t, s, n) => (Math.sin(TAU * (150 - 200 * t) * t) * 0.6 + Math.sin(TAU * 517 * t) * 0.18 * Math.exp(-t * 26) + n() * 0.4 * Math.exp(-t * 50)) * env(t, 0.001, 0.22, 5) },
    rumble:  { len: 2.60, vol: 0.75, f: (t, s, n) => { s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.018; s.k = (s.k || 0) + (s.l - (s.k || 0)) * 0.05; return (s.k * 9 + Math.sin(TAU * 34 * t + 0.8 * Math.sin(TAU * 0.7 * t)) * 0.45 + Math.sin(TAU * 51 * t) * 0.18) * Math.pow(Math.sin(Math.PI * t / 2.6), 1.4); } },      // something very big goes by
    flyby:   { len: 0.95, vol: 0.55, f: (t, s, n) => { const k = t / 0.95, c = 0.03 + 0.22 * Math.exp(-Math.pow((k - 0.4) * 4.5, 2)); s.l = (s.l || 0) + (n() - (s.l || 0)) * c; s.p = (s.p || 0) + (210 - 110 * k) / s.sr; return (s.l * 2 + tri(s.p) * 0.16) * Math.exp(-Math.pow((k - 0.42) * 3.6, 2)); } },
    roar:    { len: 1.30, vol: 0.60, f: (t, s, n) => { s.p = (s.p || 0) + (58 + 34 * Math.sin(TAU * 1.1 * t) + 50 * Math.exp(-t * 5)) / s.sr; s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.12; return (tri(s.p) * 0.5 + tri(s.p * 1.505) * 0.3 + s.l * 0.7) * env(t, 0.08, 1.3, 2.4); } },
    // under the scenes between missions: a room, a hologram, rain
    room:    { len: 3.0, vol: 0.17, loop: true, f: (t, s, n) => { s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.014; s.m = (s.m || 0) + (n() - (s.m || 0)) * 0.10; return s.l * 3.2 + s.m * 0.09 + Math.sin(TAU * 60 * t) * 0.10 + Math.sin(TAU * 120 * t) * 0.035; } },
    holo:    { len: 2.0, vol: 0.15, loop: true, f: (t, s, n) => { s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.03; return (Math.sin(TAU * 110 * t) * 0.24 + Math.sin(TAU * 220 * t) * 0.09) * (0.8 + 0.2 * Math.sin(TAU * t)) + Math.sin(TAU * 1760 * t + 2 * Math.sin(TAU * 3 * t)) * 0.022 + s.l * 1.1; } },
    rain:    { len: 2.6, vol: 0.24, loop: true, f: (t, s, n) => { const w = n(); s.l = (s.l || 0) + (w - (s.l || 0)) * 0.3; if (n() > 0.9988) s.d = 1; s.d = (s.d || 0) * 0.994; return (w - s.l) * 0.20 + s.l * 0.22 + s.d * n() * 0.5; } },
    arc:     { len: 0.80, vol: 0.30, loop: true, f: (t, s, n) => { const w = TAU * t; s.l = (s.l || 0) + (n() - (s.l || 0)) * 0.5; return (tri(120 * t) * 0.35 + tri(240 * t + 0.1 * Math.sin(w * 5)) * 0.2 + s.l * 0.16 * (0.6 + 0.4 * Math.sin(w * 30))) * (0.85 + 0.15 * Math.sin(w * 12.5)); } },
  };
  const tri = (x) => 4 * Math.abs(x - Math.floor(x + 0.5)) - 1;
  function env(t, a, len, k) { return Math.min(1, t / a) * Math.exp(-k * t / len) * Math.min(1, Math.max(0, (len - t) / 0.012)); }
  // each buffer is made the first time it is needed; a slow trickle makes the rest while nothing is happening
  function build(k) {
    if (buf[k]) return buf[k]; const r = R[k]; if (!r) return null; const sr = Math.min(44100, audioCtx.sampleRate), N = Math.floor(r.len * sr), b = audioCtx.createBuffer(1, N, sr), d = b.getChannelData(0), s = { sr }; let z = 0x2545f491 ^ (k.length * 7919 + k.charCodeAt(0) * 104729);
    const n = () => { z ^= z << 13; z ^= z >>> 17; z ^= z << 5; return (z >>> 0) / 2147483648 - 1; };
    for (let i = 0; i < N; i++) d[i] = Math.max(-1, Math.min(1, r.f(i / sr, s, n)));
    if (r.loop) { const x = Math.floor(sr * 0.03); for (let i = 0; i < x; i++) { const u = i / x; d[N - x + i] = d[N - x + i] * (1 - u) + d[i] * u; } }     // blend the seam
    return (buf[k] = b);
  }
  function make() {
    if (made || typeof audioCtx === "undefined" || !audioCtx) return made; made = true;
    const left = Object.keys(R), go = () => { const k = left.shift(); if (!k) return; try { build(k); } catch (e) {} setTimeout(go, 45); }; setTimeout(go, 200); return true;
  }
  const quiet = () => typeof gameSettings === "undefined" || gameSettings.mute || gameSettings.volume <= 0;
  const out = () => (typeof MUS !== "undefined" && MUS.sfxOut && MUS.sfxOut()) || audioCtx.destination;
  function play(name, o) {
    o = o || {}; if (typeof audioCtx === "undefined" || !audioCtx || quiet() || (typeof gamePaused !== "undefined" && gamePaused && !o.ui)) return false;
    if (!make() || !R[name]) return false;
    const now = performance.now(); if (now - (last[name] || -1e9) < (o.gap || 28)) return false; last[name] = now;
    if (audioAsleep()) { audioWake(); return false; }
    try {
      let far = 1, pan = 0; if (o.x !== undefined && window.gameMode === "story") { const c = ST.S.cam, d = (o.x - c.x) / (GAME_W / c.zt / 2); pan = Math.max(-0.75, Math.min(0.75, d * 0.6)); far = Math.max(0, 1 - Math.max(0, Math.abs(d) - 1) * 0.8); if (far <= 0.02) return false; }      // where it is: left, right, or too far
      const src = audioCtx.createBufferSource(), g = audioCtx.createGain(); src.buffer = build(name); src.playbackRate.value = Math.max(0.2, (o.pitch || 1) * (o.exact ? 1 : 0.97 + Math.random() * 0.06));
      g.gain.value = R[name].vol * (o.volume === undefined ? 1 : o.volume) * gameSettings.volume * far; src.connect(g); if (pan && audioCtx.createStereoPanner) { const p = audioCtx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out()); } else g.connect(out()); src.start();
    } catch (e) { return false; }
    return true;
  }
  function loop(name, on, o) {
    if (typeof audioCtx === "undefined" || !audioCtx || !make()) return; const L = loops[name];
    try {
      if (on && !L && !quiet()) {
        const src = audioCtx.createBufferSource(), g = audioCtx.createGain(); src.buffer = build(name); src.loop = true; g.gain.value = 0; g.gain.linearRampToValueAtTime(R[name].vol * ((o && o.volume) || 1) * gameSettings.volume, audioCtx.currentTime + 0.05);
        src.connect(g); g.connect(out()); src.start(); loops[name] = { src, g };
      } else if (!on && L) { delete loops[name]; L.g.gain.cancelScheduledValues(audioCtx.currentTime); L.g.gain.setTargetAtTime(0, audioCtx.currentTime, 0.03); L.src.stop(audioCtx.currentTime + 0.2); }
    } catch (e) {}
  }
  const stopAll = () => { for (const k of Object.keys(loops)) loop(k, false); };
  // peak and loudness of every sound, for the tests (I cannot listen to them there)
  function stats() { const o = {}; for (const k in R) { const s = { sr: 22050 }; let z = 12345, p = 0, q = 0; const N = Math.floor(R[k].len * 22050), n = () => { z ^= z << 13; z ^= z >>> 17; z ^= z << 5; return (z >>> 0) / 2147483648 - 1; }; let bad = 0; for (let i = 0; i < N; i++) { const v = R[k].f(i / 22050, s, n); if (!isFinite(v)) bad++; p = Math.max(p, Math.abs(v)); q += v * v; } o[k] = { peak: p, rms: Math.sqrt(q / N), bad }; } return o; }
  return { play, loop, stopAll, make, stats, names: Object.keys(R), playing: () => Object.keys(loops) };
})();
