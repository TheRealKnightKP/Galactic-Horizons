// music.js - music that follows the fight (R12, V1.13.6). Module MUS.
//
// THE TUNES ARE PLACEHOLDERS made in code, so nothing is downloaded and every level can have its own. The engine is the real part:
//   - a clock of 16 steps to the bar. Everything that sounds is planned a moment ahead, so it never drifts from the beat
//   - layers (pad, bass, drums, arp, riff, lead) come in and out with how hot the fight is: 0 menu, 1 travel, 2 fight, 3 heavy, 4 boss, 5 last phase
//   - it steps UP on the next beat and DOWN only at the start of a bar, after two calm bars, so it always changes in time
// RECORDINGS (V1.13.8): REC holds real tracks. A level that has one plays it instead of the recipes, in loops that all run at once and are faded by
// RMIX with the same heat, so they never leave the beat. GALIANT'S THEME is a recording too: it takes over in any level while your style is S or better.
// V1.14.1: with the metal setting the arcade music never plays, not in the menu, not in another level, not while a file loads. Until a level has its own
// track it flies the Broken Belt's, retuned by KEY (semitones, tempo goes with it). Galiant's theme comes in on the chord the level is on and is faded across.
// Settings can put the arcade music back (gameSettings.musicStyle).
// The tracks are rendered by tools/music. Each file has half a second of the loop before and after it, because mp3 blurs the ends.
const MUS = (function () {
  "use strict";
  const TAU = Math.PI * 2, T = { ahead: 0.14, calm: 32, duck: 0.45 };
  const SONG = {                                                 // root in semitones from A, mode, chords as scale steps (one a bar), feel
    menu:  { bpm: 84,  root: -7, mode: "minor", ch: [0, 5, 2, 6], seed: 3, swing: 0 },
    l00:   { bpm: 126, root: -12, mode: "minor", ch: [0, 5, 3, 4], seed: 7 },
    l08:   { bpm: 142, root: -9, mode: "dorian", ch: [0, 3, 0, 4], seed: 83 },
    l09:   { bpm: 134, root: -6, mode: "minor", ch: [0, 5, 6, 4], seed: 97 },
    echo:  { bpm: 172, root: -7, mode: "minor", ch: [0, 5, 2, 6], seed: 111 },
    l01:   { bpm: 148, root: -7, mode: "minor", ch: [0, 5, 2, 6], seed: 11 },
    l02:   { bpm: 160, root: -5, mode: "phryg", ch: [0, 1, 0, 6], seed: 23 },
    l03:   { bpm: 138, root: -3, mode: "dorian", ch: [0, 3, 5, 4], seed: 31 },
    l06:   { bpm: 144, root: -10, mode: "minor", ch: [0, 2, 6, 5], seed: 47 },
    l07:   { bpm: 152, root: -8, mode: "phryg", ch: [0, 0, 1, 6], seed: 53 },
    l04:   { bpm: 156, root: -4, mode: "minor", ch: [0, 6, 5, 4], seed: 61 },
    l05:   { bpm: 170, root: -9, mode: "phryg", ch: [0, 1, 5, 1], seed: 71 },
    l11:   { bpm: 120, root: -5, mode: "phryg", ch: [0, 0, 1, 4], seed: 131 },
    l12:   { bpm: 158, root: -2, mode: "minor", ch: [0, 5, 6, 4], seed: 137 },
    l13:   { bpm: 146, root: -10, mode: "minor", ch: [0, 6, 5, 5], seed: 139 },
    l15:   { bpm: 153, root: -9, mode: "phryg", ch: [0, 5, 2, 6], seed: 149 },
    l16:   { bpm: 164, root: -4, mode: "minor", ch: [0, 5, 2, 6], seed: 151 },
    l17:   { bpm: 160, root: -8, mode: "phryg", ch: [0, 5, 0, 6], seed: 157 },
    l18:   { bpm: 150, root: -4, mode: "minor", ch: [0, 6, 5, 4], seed: 163 },
    l19:   { bpm: 140, root: -11, mode: "phryg", ch: [0, 1, 0, 6], seed: 167 },
    l20:   { bpm: 170, root: -9, mode: "phryg", ch: [0, 1, 5, 1], seed: 173 },
    l21:   { bpm: 126, root: -11, mode: "phryg", ch: [0, 1, 0, 3], seed: 211 },
    l22:   { bpm: 144, root: -10, mode: "phryg", ch: [0, 5, 0, 1], seed: 223 },
    l23:   { bpm: 153, root: -9, mode: "phryg", ch: [0, 5, 2, 6], seed: 233 },
    l24:   { bpm: 172, root: -6, mode: "minor", ch: [0, 5, 2, 6], seed: 227 },
    l25:   { bpm: 176, root: -4, mode: "phryg", ch: [0, 1, 5, 1], seed: 229 },
    l14:   { bpm: 118, root: -11, mode: "phryg", ch: [0, 1, 0, 5], seed: 113 },
    film:  { bpm: 104, root: -7, mode: "dorian", ch: [0, 5, 3, 4], seed: 29 },
  };
  const MODE = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 3, 5, 7, 8, 10] };
  const NAMES = ["menu", "travel", "fight", "heavy", "boss", "last", "scene", "brief", "grief"], MOODS = { warm: 1, cold: 6, brief: 7, grief: 8 };
  // how loud each layer is at each heat
  const MIX = {
    pad:   [0.55, 0.46, 0.28, 0.22, 0.20, 0.20], arp:  [0.34, 0.32, 0.24, 0.32, 0.24, 0.34], bass: [0, 0.26, 0.36, 0.36, 0.34, 0.34],
    drums: [0, 0.16, 0.56, 0.60, 0.62, 0.62],     riff: [0, 0, 0, 0.30, 0.36, 0.36],          lead: [0, 0, 0, 0.17, 0.24, 0.28],
  };
  const PAT = {                                                  // x hit, o quiet, . nothing
    kick:  ["", "x.......x.......", "x.....x...x.....", "x.x.......xx....", "x..x..x.x..x..x.", "x.xxx.x.x.xxx.x."],
    snare: ["", "", "....x.......x...", "....x..o.o..x..o", "....x.......x..o", "....x..x....x.xx"],
    hat:   ["", "..o...o...o...o.", "o.x.o.x.o.x.o.x.", "xoxoxoxoxoxoxoxo", "x.x.x.x.x.x.x.x.", "xoxoxoxoxoxoxoxo"],
    bass:  ["", "x.......x.....x.", "x..x..x.x..x..x.", "x.xxx.xxx.xxx.xx", "x.xxx.xxx.xxx.xx", "xxxxxxxxxxxxxxxx"],
    riff:  ["", "", "", "x..x..x...x.x...", "x.xx..x.x.xx..xx", "x.xxx.x.x.xxx.xx"],
  };
  const REC = {
    l01:  { bpm: 172, bars: 16, stems: { calm: "music_belt_calm", fight: "music_belt_fight", heavy: "music_belt_heavy", boss: "music_belt_boss", last: "music_belt_last" } },
    l05:  { bpm: 172 * Math.pow(2, 2 / 12), bars: 16, stems: { calm: "music_throne_calm", fight: "music_throne_fight", heavy: "music_throne_heavy", boss: "music_throne_boss", last: "music_throne_last", scene: "music_throne_scene" } },
    l04:  { bpm: 172 * Math.pow(2, -4 / 12), bars: 16, stems: { calm: "music_shadow_calm", fight: "music_shadow_fight", heavy: "music_shadow_heavy", boss: "music_shadow_boss", last: "music_shadow_last" } },
    // V1.37: a song of its own for every mission that is not just open space (tools/music/songs.py)
    l02:  { bpm: 172 * Math.pow(2, -1 / 12), bars: 16, stems: { calm: "music_tide_calm", fight: "music_tide_fight", heavy: "music_tide_heavy", boss: "music_tide_boss", last: "music_tide_last" } },      // Red Tide: a factory
    l03:  { bpm: 172 * Math.pow(2, 1 / 12), bars: 16, stems: { calm: "music_reef_calm", fight: "music_reef_fight", heavy: "music_reef_heavy", boss: "music_reef_boss", last: "music_reef_last" } },      // Glass Reef: bells
    l06:  { bpm: 172 * Math.pow(2, -2 / 12), bars: 16, stems: { calm: "music_sky_calm", fight: "music_sky_fight", heavy: "music_sky_heavy", boss: "music_sky_boss", last: "music_sky_last" } },      // Low Sky: everything in three
    l07:  { bpm: 172 * Math.pow(2, -3 / 12), bars: 16, stems: { calm: "music_hall_calm", fight: "music_hall_fight", heavy: "music_hall_heavy", boss: "music_hall_boss", last: "music_hall_last" } },      // the Long Hall: a clock and a door
    l09:  { bpm: 172 * Math.pow(2, -2 / 12), bars: 16, stems: { calm: "music_lantern_calm", fight: "music_lantern_fight", heavy: "music_lantern_heavy", boss: "music_lantern_boss", last: "music_lantern_last" } },      // Lantern: strings that run
    l13:  { bpm: 172 * Math.pow(2, -5 / 12), bars: 16, stems: { calm: "music_call_calm", fight: "music_call_fight", heavy: "music_call_heavy", boss: "music_call_boss", last: "music_call_last" } },      // Last Call: his beacon keeps the time
    l14:  { bpm: 172 * Math.pow(2, -6 / 12), bars: 16, stems: { calm: "music_dark_calm", fight: "music_dark_fight", heavy: "music_dark_heavy", boss: "music_dark_boss", last: "music_dark_last" } },      // the Dark Sun: a heart
    l16:  { bpm: 172 * Math.pow(2, 3 / 12), bars: 16, stems: { calm: "music_venge_calm", fight: "music_venge_fight", heavy: "music_venge_heavy", boss: "music_venge_boss", last: "music_venge_last" } },      // Made of Two: both halves of the tune at once
    l17:  { bpm: 172 * Math.pow(2, -4 / 12), bars: 16, stems: { calm: "music_road_calm", fight: "music_road_fight", heavy: "music_road_heavy", boss: "music_road_boss", last: "music_road_last" } },      // the Bone Road: a caravan
    l18:  { bpm: 172 * Math.pow(2, -1 / 12), bars: 16, stems: { calm: "music_fleet_calm", fight: "music_fleet_fight", heavy: "music_fleet_heavy", boss: "music_fleet_boss", last: "music_fleet_last" } },      // the Sun Eater: everybody
    l19:  { bpm: 172 * Math.pow(2, -5 / 12), bars: 16, stems: { calm: "music_throat_calm", fight: "music_throat_fight", heavy: "music_throat_heavy", boss: "music_throat_boss", last: "music_throat_last" } },      // the Throat: an organ
    // V1.44: the Eldritch have guitars
    l21:  { bpm: 172 * Math.pow(2, -5 / 12), bars: 16, stems: { calm: "music_rain_calm", fight: "music_rain_fight", heavy: "music_rain_heavy", boss: "music_rain_boss", last: "music_rain_last" } },      // Under the Clouds: low and slow, and somebody sings
    l22:  { bpm: 172 * Math.pow(2, -3 / 12), bars: 16, stems: { calm: "music_both_calm", fight: "music_both_fight", heavy: "music_both_heavy", boss: "music_both_boss", last: "music_both_last" } },      // Both of Them: two bars of machine, two bars of monster
    l24:  { bpm: 172 * Math.pow(2, 1 / 12), bars: 16, stems: { calm: "music_dawn_calm", fight: "music_dawn_fight", heavy: "music_dawn_heavy", boss: "music_dawn_boss", last: "music_dawn_last" } },      // Ahead of the Dawn: a sprint
    l25:  { bpm: 172 * Math.pow(2, 3 / 12), bars: 16, stems: { calm: "music_sun_calm", fight: "music_sun_fight", heavy: "music_sun_heavy", boss: "music_sun_boss", last: "music_sun_last", scene: "music_sun_escape" } },      // the sun. sun.js says which loop: fight (it looked at you), heavy (arms), boss (a solo on top), last (the planet), scene (the way out)
    film: { bpm: 172 * Math.pow(2, 2 / 12), bars: 16, stems: { calm: "music_throne_calm", scene: "music_throne_scene", brief: "music_film_brief", grief: "music_film_grief" } },      // the scenes between missions. warm: two strings that answer each other. cold: only one. brief: orders. grief: the other half, alone
    l15:  { bpm: 172 * Math.pow(2, -2 / 12), bars: 16, stems: { calm: "music_badger_calm", fight: "music_badger_fight", heavy: "music_badger_heavy", boss: "music_badger_boss", last: "music_badger_last", scene: "music_badger_calm" } },      // his half of the tune
    hero: { bpm: 172, bars: 48, stems: { hero: "music_galiant" } },
  };
  REC.l20 = REC.l05;      // the throne comes back: it is the same enemy
  REC.l23 = REC.l15;      // it is him
  const RMIX = {                                                 // how loud each loop is at each heat. boss goes on top of heavy
    calm: [1.5, 1.5, 0, 0, 0, 0, 0, 0, 0], fight: [0, 0, 1.25, 0, 0, 0, 0, 0, 0], heavy: [0, 0, 0, 1.15, 1.05, 0, 0, 0, 0], boss: [0, 0, 0, 0, 1.15, 0, 0, 0, 0], last: [0, 0, 0, 0, 0, 1.2, 0, 0, 0], hero: [1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2], scene: [0, 0, 0, 0, 0, 0, 1.5, 0, 0], brief: [0, 0, 0, 0, 0, 0, 0, 1.5, 0], grief: [0, 0, 0, 0, 0, 0, 0, 0, 1.5],      // scene: only when a level asks for it. brief, grief: only between missions
  };
  // THE RIFF (the distorted guitars of the heavy loop) is not only for crowds: in an ordinary fight the loop opens with four bars of drums and bass and
  // then the guitars take over for twelve
  const RIFF = { from: 4, vol: 1.1 };
  const mix = (k) => S.hero ? 0 : S.level === 2 && S.riff && (k === "fight" || k === "heavy") ? (k === "heavy" ? RIFF.vol : 0) : RMIX[k][S.level];
  const BASE = "l01", KEY = { menu: -3, film: 2, l00: -5, l08: 0, l09: -2, echo: 0, l01: 0, l02: -1, l03: 1, l06: -2, l07: -3, l04: -4, l05: 2, l14: -6, l11: -5, l12: 1, l13: -5, l15: -2, l16: 3, l17: -4, l18: -1, l19: -5, l20: 2, l21: -5, l22: -3, l23: -2, l24: 1, l25: 3 }, rate = () => Math.pow(2, (KEY[S.song] || 0) / 12);
  const own = (k) => k !== "hero" && k !== BASE && !!REC[k], base = () => own(S.song) ? S.song : BASE;      // the levels that matter have their own song, recorded in their own key
  const PRE = 0.5, BLEND = { hero: 0.8, back: 1.0, song: 0.5, up: 0.1 },      // seconds, as time constants: a blend is over after about three of them
    HERO = { rank: 4, keep: 64, cycle: 8, quiet: 24, up: 32 }, bank = {}, live = { base: null, hero: null };      // bank: loaded files. live: what is running
  const S = { riff: false, rec: false, hero: false, heroLow: 0, heroes: 0, on: false, song: "menu", step: 0, next: 0, level: 0, want: 0, low: 0, force: null, changes: [], notes: 0, muffle: 1, bar: 0, crash: 0 };
  let ctx = null, bus = null, filt = null, comp = null, hitG = null, gains = {}, bufs = {}, motif = [], sfxIn = null;
  const rngOf = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

  // ── Instruments ── one short buffer each, pitched by playback speed. Base note A
  const R = {
    kick:  [0.34, 0, (t, s, n) => { s.p = (s.p || 0) + (54 + 240 * Math.exp(-t * 34)) / s.sr; return Math.tanh((Math.sin(TAU * s.p) * 1.4 + n() * 0.7 * Math.exp(-t * 170)) * 1.3) * Math.exp(-t * 15) * 0.8; }],
    snare: [0.26, 0, (t, s, n) => { const w = n(); s.h = w - (s.l || 0); s.l = (s.l || 0) + s.h * 0.45; return Math.tanh((s.h * 0.95 * Math.exp(-t * 15) + Math.sin(TAU * 196 * t) * 0.6 * Math.exp(-t * 26)) * 1.7) * 0.8; }],
    hat:   [0.07, 0, (t, s, n) => { const w = n(); const h = w - (s.l || 0); s.l = w; return h * 0.68 * Math.exp(-t * 48); }],
    crash: [1.7, 0, (t, s, n) => { const w = n(), h = w - (s.l || 0) * 0.9; s.l = w; return h * 0.4 * Math.exp(-t * 2.7); }],
    bass:  [0.42, 110, (t, s, n, f) => { const a = saw(f * t) + saw(f * 1.006 * t) + Math.sin(TAU * f * 0.5 * t) * 0.35, c = 0.17 + 0.45 * Math.exp(-t * 13); s.l = (s.l || 0) + (Math.tanh(a * 1.2) - (s.l || 0)) * c; s.m = (s.m || 0) + (s.l - (s.m || 0)) * c * 1.6; return Math.tanh(s.m * 1.9) * 0.62 * Math.min(1, t / 0.003) * Math.min(1, (0.42 - t) / 0.05) * Math.exp(-t * 2.2); }],
    pad:   [3.0, 220, (t, s, n, f) => { let a = 0; for (const d of [-0.007, -0.003, 0.002, 0.006]) a += saw(f * (1 + d) * t + d * 90); s.l = (s.l || 0) + (a * 0.25 - (s.l || 0)) * (0.09 + 0.03 * Math.sin(t * 2)); return s.l * Math.min(1, t / 0.35) * Math.min(1, Math.max(0, (3.0 - t) / 0.9)); }],
    arp:   [0.34, 440, (t, s, n, f) => (Math.sin(TAU * f * t + 1.8 * Math.sin(TAU * f * 2 * t) * Math.exp(-t * 16)) * 0.7 + Math.sin(TAU * f * 3 * t) * 0.14 * Math.exp(-t * 24)) * Math.exp(-t * 9) * Math.min(1, t / 0.002)],
    riff:  [0.30, 220, (t, s, n, f) => { const a = saw(f * t) + saw(f * 1.498 * t) + saw(f * 2.004 * t) * 0.6; s.l = (s.l || 0) + (Math.tanh(a * 3.2) - (s.l || 0)) * 0.52; return s.l * 0.55 * Math.min(1, t / 0.002) * Math.exp(-t * 8) * Math.min(1, (0.30 - t) / 0.03); }],
    lead:  [0.62, 440, (t, s, n, f) => { s.p = (s.p || 0) + f * (1 + 0.006 * Math.sin(TAU * 5.6 * t) * Math.min(1, t * 5)) / s.sr; s.l = (s.l || 0) + ((Math.sin(TAU * s.p) > 0.1 ? 1 : -1) - (s.l || 0)) * 0.26; return s.l * 0.5 * Math.min(1, t / 0.008) * Math.exp(-t * 3.2) * Math.min(1, (0.62 - t) / 0.06); }],
  };
  const saw = (x) => 2 * (x - Math.floor(x + 0.5));
  function build(k) {
    if (bufs[k]) return bufs[k]; const [len, f, fn] = R[k], sr = k === "hat" || k === "crash" || k === "snare" ? 32000 : 22050, N = Math.floor(len * sr), b = ctx.createBuffer(1, N, sr), d = b.getChannelData(0), s = { sr }; let z = 0x1234567 ^ (k.length * 7919 + k.charCodeAt(0) * 104729);
    const n = () => { z ^= z << 13; z ^= z >>> 17; z ^= z << 5; return (z >>> 0) / 2147483648 - 1; }; for (let i = 0; i < N; i++) d[i] = Math.max(-1, Math.min(1, fn(i / sr, s, n, f))); return (bufs[k] = b);
  }
  function setup() {
    if (ctx || typeof audioCtx === "undefined" || !audioCtx) return !!ctx; ctx = audioCtx;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16; comp.connect(ctx.destination); sfxIn = ctx.createGain(); sfxIn.connect(comp);
    filt = ctx.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 18000; filt.Q.value = 0.6; bus = ctx.createGain(); bus.gain.value = 0; const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 42; bus.connect(hp); hp.connect(filt); filt.connect(comp); for (const k in MIX) { const g = ctx.createGain(); g.gain.value = MIX[k][0]; g.connect(bus); gains[k] = g; } hitG = ctx.createGain(); hitG.gain.value = 0.55; hitG.connect(bus);
    const left = Object.keys(R), go = () => { const k = left.shift(); if (!k) { S.ready = true; return; } try { build(k); } catch (e) {} setTimeout(go, 30); }; go(); volume(); return true;      // one instrument at a time, so nothing stutters
  }
  const vol = () => (gameSettings.mute ? 0 : gameSettings.volume * (typeof gameSettings.music === "number" ? gameSettings.music : 0.7) * 0.62);
  function volume() { if (bus) bus.gain.setTargetAtTime(vol(), ctx.currentTime, 0.08); }

  // ── The tune ───────────────────────────────────────────────
  const song = () => SONG[S.song] || SONG.l01;
  const deg = (g, n) => { const M = MODE[g.mode], o = Math.floor(n / 7); return M[((n % 7) + 7) % 7] + 12 * o; };      // a step of the scale in semitones
  function compose() { const g = song(), r = rngOf(g.seed * 977 + 5); motif = []; let n = 4; for (let i = 0; i < 32; i++) { const on = i % 8 === 0 || r() < 0.34; if (on) { n = Math.max(0, Math.min(9, n + Math.round((r() - 0.5) * 5))); motif.push(n); } else motif.push(null); } g.up = [0, 2, 4, 7, 4, 2, 7, 9].map(v => v); if (r() < 0.5) g.up.reverse(); }
  // what sounds on this step: [instrument, layer, semitones from its base note, loudness]
  function plan(step, level) {
    const g = song(), q = step % 16, bar = Math.floor(step / 16), c = g.ch[bar % g.ch.length], out = [], at = (k) => (PAT[k][level] || "")[q], root = g.root + deg(g, c), v = (x) => (x === "x" ? 1 : x === "o" ? 0.45 : 0), low = (s) => { while (s > 3) s -= 12; while (s < -9) s += 12; return s; };
    if (q === 0) for (const k of [0, 2, 4]) out.push(["pad", "pad", low(g.root + deg(g, c + k)), 0.7]); if (level >= 1 && v(at("kick"))) out.push(["kick", "drums", 0, v(at("kick"))]); if (v(at("snare"))) out.push(["snare", "drums", 0, 0.8 * v(at("snare"))]); if (v(at("hat"))) out.push(["hat", "drums", 0, 0.58 * v(at("hat"))]);
    if (level >= 2 && bar % 8 === 7 && q >= 12) out.push(["snare", "drums", 0, 0.35 + 0.12 * (q - 12)]);                       // a fill at the end of every eight bars
    if (v(at("bass"))) out.push(["bass", "bass", low(root) + (q === 14 && bar % 2 ? 12 : 0), 0.95]); if (v(at("riff"))) out.push(["riff", "riff", low(bar % 4 === 3 && q > 9 ? g.root + deg(g, c + 1) : root), 0.9]);
    const every = level === 0 ? 4 : level < 3 ? 2 : 1; if (q % every === 0 && (level > 0 || q % 8 === 0 || (bar + q) % 3 === 0)) out.push(["arp", "arp", low(g.root + deg(g, c + g.up[(q / every) % g.up.length] % 7)) + (g.up[(q / every) % g.up.length] > 6 ? 12 : 0), 0.55 + 0.25 * (q % 4 === 0)]);
    if (level >= 3) { const m = motif[(step >> 0) % 32]; if (m !== null && m !== undefined) out.push(["lead", "lead", low(g.root + deg(g, m)) + (m > 6 ? 12 : 0), 0.8]); } if (S.crash > 0 && q % 4 === 0) { out.push(["crash", "drums", 0, 0.75]); S.crash = 0; } return out;
  }
  function voice(k, layer, semi, loud, when) { S.notes++; if (!ctx || !S.ready) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = build(k); s.playbackRate.value = Math.pow(2, semi / 12) * (k === "hat" ? 1 : 1); g.gain.value = loud; s.connect(g); g.connect(layer === "hit" ? hitG : gains[layer]); s.start(when); }

  // ── Recordings ─────────────────────────────────────────────
  const metal = () => gameSettings.musicStyle !== "arcade";
  function load(name) {                                          // fetch and decode a set once
    const r = REC[name]; if (!r || !ctx) return; if (bank[name] && bank[name].bad && performance.now() - bank[name].at > 8000) delete bank[name]; if (bank[name]) return; const b = bank[name] = { buf: {}, ok: false, bad: false, at: performance.now() }, ks = Object.keys(r.stems);
    Promise.all(ks.map(k => fetch("assets/sounds/" + r.stems[k] + ".mp3").then(q => { if (!q.ok) throw 0; return q.arrayBuffer(); }).then(a => new Promise((y, n) => { const p = ctx.decodeAudioData(a, y, n); if (p && p.catch) p.catch(n); })).then(d => { b.buf[k] = d; }))).then(() => { b.ok = true; }).catch(() => { b.bad = true; });
  }
  const has = (name) => !!(REC[name] && bank[name] && bank[name].ok);
  const waiting = () => metal() && !S.rec;      // on its way: silence is better than the wrong song
  function start(name, when, step, from) {                       // from: the bar of the recording it comes in on
    const r = REC[name], k0 = own(name) ? 1 : rate(), q = 60 / r.bpm / 4, p = { name, t0: when, s0: step, from: from || 0, d: q / k0, g: {}, src: [] }, L = r.bars * 16 * q;
    for (const k in r.stems) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bank[name].buf[k]; s.loop = true; s.playbackRate.value = k0; s.loopStart = PRE; s.loopEnd = PRE + L; g.gain.value = 0; s.connect(g); g.connect(bus); s.start(when, PRE + p.from * 16 * q); p.g[k] = g; p.src.push(s); } return p;
  }
  function end(slot, when, fade) { const p = live[slot]; live[slot] = null; if (!p) return; for (const k in p.g) p.g[k].gain.setTargetAtTime(0, when, fade || 0.12); for (const s of p.src) try { s.stop(when + (fade || 0.12) * 8); } catch (e) {} }
  function silence(tau) { if (ctx) { end("base", ctx.currentTime, tau || 0.1); end("hero", ctx.currentTime, tau || 0.1); } S.rec = S.hero = false; S.heroLow = 0; }
  const bpm = () => S.hero || S.rec || metal() ? REC[BASE].bpm * rate() : song().bpm;
  function fade(when, tau) {                                     // put every layer where the heat says
    if (!ctx) return; const rec = S.rec || S.hero || waiting(); for (const k in gains) gains[k].gain.setTargetAtTime(rec ? 0 : MIX[k][S.level], when, tau);
    if (live.base) for (const k in live.base.g) live.base.g[k].gain.setTargetAtTime(mix(k), when, tau); if (live.hero) live.hero.g.hero.gain.setTargetAtTime(S.hero ? RMIX.hero[S.level] : 0, when, tau);
  }
  // your style is S or better, in a fight that is still going
  function flying() { if (typeof state === "undefined" || state !== "playing" || window.gameMode !== "story" || !metal() || S.force !== null || ST.S.deadT > 0 || EV.on() || CUT.on() || !STY.S.on || STY.S.rank < HERO.rank && !(LV.S.key === "echo" && RIV.on())) return false;      // against yourself, it is your own theme from the first bar
    return !LV.frozen() || S.hero; }
  // (never in the quiet part or the part that is a tone higher: those only come if you hold S long enough)
  // Galiant's theme picks up where it stopped, on the bar that has the same chord as the level's music right now
  function heroBar(step) { const n = REC.hero.bars, c = HERO.cycle; let b = S.heroAt || 0; if (b >= HERO.quiet - c) b = 0; const want = Math.floor(step / 16) % c; b += ((want - b % c) + c) % c; return b % n; }
  function tracks(step, when) {                                  // which recordings should be running. Only ever changes on a bar line
    const fly = flying(); if (step % 4 === 0 && S.hero) S.heroLow = fly ? 0 : S.heroLow + (EV.on() ? 16 : 4); if (step % 16) return; let ch = 0, tau = 0.2;
    if (ctx) { if (!S.rec && metal() && has(base())) { live.base = start(base(), when, step); S.rec = true; ch = 1; tau = BLEND.song; } else if (S.rec && !metal()) { end("base", when); S.rec = false; ch = 1; } }
    if (!S.hero && fly && (has("hero") || !ctx)) { S.hero = true; S.heroLow = 0; S.heroes++; S.heroS0 = step; S.heroB0 = heroBar(step); if (ctx) live.hero = start("hero", when, step, S.heroB0); ch = 1; tau = BLEND.hero; }
    else if (S.hero && (S.heroLow >= HERO.keep || S.force !== null || !metal())) { S.hero = false; S.heroAt = (S.heroB0 + (step - S.heroS0) / 16) % REC.hero.bars; ch = 2; tau = S.heroAt >= HERO.up ? BLEND.back * 0.4 : BLEND.back; if (ctx) end("hero", when, tau); }
    const m = S.rec && Math.floor((step - (live.base ? live.base.s0 : 0)) / 16) % REC[base()].bars >= RIFF.from; if (m !== S.riff) { S.riff = m; if (!ch) { ch = 1; tau = 0.03; } }
    if (ch) fade(when, tau);
  }

  // ── How hot is it? ─────────────────────────────────────────
  const quiet = () => CUT.on() || CUT.S.after && LV.frozen();      // a scene between missions, and the card after it
  function feel() {
    if (quiet()) { const m = CUT.mood(); return m ? (metal() ? MOODS[m] || 6 : m === "warm" ? 1 : 0) : 0; }
    if (typeof state === "undefined" || state !== "playing" || window.gameMode !== "story") return 0; if (S.force !== null) return S.force === 6 && !(metal() && REC[base()].stems.scene) ? 0 : S.force; if (LV.frozen() || ST.S.deadT > 0) return 1; if (EV.on()) return 1;
    let w = 0, boss = 0; const x = player.x + player.w / 2, y = player.y + player.h / 2; for (const e of enemies) { if (e.dead) continue; const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y); if (d > 1200 + e.w * 0.5) continue; if (e._boss) boss = Math.max(boss, e.hp < e.maxHp * 0.34 ? 5 : 4); w += e.w < 110 ? 1 : e.w < 200 ? 2 : 4; }
    if (boss) return boss; if (w <= 0) return 1; return w >= 8 || STY.S.rank >= 4 ? 3 : 2;
  }
  // once per step, in time. Up on a beat, down on a bar after a while
  function onStep(step, when) {
    tracks(step, when || 0);
    if (step % 4 === 0) {
      S.want = feel(); if (S.want < S.level) S.low += 4; else S.low = 0; const up = S.want > S.level, down = S.want < S.level && (step % 16 === 0 || EV.on() || CUT.on()) && (EV.on() || CUT.on() || S.low >= T.calm || S.want === 0 || S.level >= 4 && S.low >= 16);
      if (up || down) { S.level = S.want; S.low = 0; if (up && S.level >= 2 && S.level < 6) S.crash = 1;      // (not in a scene: until V1.37 every sad one began with a cymbal)
        S.changes.push([step, S.level]); if (S.changes.length > 40) S.changes.shift(); fade(when || 0, S.hero ? 0.5 : S.level >= 6 || CUT.on() ? 0.7 : up ? BLEND.up : 0.4); }
    }
    if (S.rec || S.hero || waiting()) { if (S.crash > 0 && step % 4 === 0 && !waiting()) { voice("crash", "hit", 0, 0.8, when); S.crash = 0; } return; }
    for (const [k, l, s, v] of plan(step, S.level)) if (MIX[l][S.level] > 0) voice(k, l, s, v, when);
  }
  // the end of the act has a piece that is played once, in time with the picture
  const once = { buf: {}, src: null, g: null };
  function pre(name) { if (!ctx || once.buf[name]) return; once.buf[name] = "wait"; fetch("assets/sounds/" + name + ".mp3").then(q => { if (!q.ok) throw 0; return q.arrayBuffer(); }).then(a => new Promise((y, n) => { const p = ctx.decodeAudioData(a, y, n); if (p && p.catch) p.catch(n); })).then(d => { once.buf[name] = d; }).catch(() => { delete once.buf[name]; }); }
  function film() {                                              // true = it has the speakers for itself
    const [name, at] = CUT.piece(); if (once.src && !name) { once.g.gain.setTargetAtTime(0, ctx.currentTime, 0.25); try { once.src.stop(ctx.currentTime + 2); } catch (e) {} once.src = null; } if (!name) return false;
    if (S.rec || S.hero || S.song !== "piece") { silence(0.35); for (const k in gains) gains[k].gain.setTargetAtTime(0, ctx.currentTime, 0.2); S.song = "piece"; } S.next = 0; pre(name); const b = once.buf[name]; if (!once.src && b && b !== "wait" && at < b.duration - 0.5) { once.src = ctx.createBufferSource(); once.g = ctx.createGain(); once.g.gain.value = 1.5; once.src.buffer = b; once.src.connect(once.g); once.g.connect(bus); once.src.start(0, Math.max(0, at)); } return true;
  }
  function pickSong() { const k = CUT.mood() ? "film" : LAB.on() && LAB.S.song && !quiet() ? LAB.S.song : typeof state !== "undefined" && !quiet() && state === "playing" && window.gameMode === "story" ? (LV.on() && SONG[LV.S.key] ? LV.S.key : "l01") : "menu"; if (k === S.song) return; silence(BLEND.song);
    S.song = k; S.step = 0; S.level = 0; S.low = 0; S.force = null; S.heroAt = 0; compose(); if (k !== "menu") for (const q in bank) if (q !== "hero" && q !== base() && !(q === "film" && !IS_MOBILE)) delete bank[q]; if (metal()) load(base()); fade(ctx ? ctx.currentTime : 0, 0.05); }
  // in the menu only the song of the level you are looking at is kept in memory
  function poll() {                                              // every drawn frame
    const legacy = typeof state !== "undefined" && state !== "menu" && window.gameMode !== "story"; if (!setup()) return; if (legacy) { if (S.on) { S.on = false; silence(); bus.gain.setTargetAtTime(0, ctx.currentTime, 0.2); } return; } if (!S.on) { S.on = true; volume(); S.next = 0; }
    if (ctx.state !== "running" || !S.ready || vol() <= 0) { S.next = 0; return; } if (CUT.on() && CUT.S.id === "act_end") pre("music_act_end"); if (film()) return; pickSong(); if (metal()) { load("hero"); load(base()); if (S.song === "film" && !IS_MOBILE && CUT.S.after && typeof UI !== "undefined" && own(UI.S.lv)) load(UI.S.lv); if (S.song === "menu" && typeof UI !== "undefined") { if (own(UI.S.lv)) load(UI.S.lv); if (!IS_MOBILE) load("film"); for (const q in bank) if (own(q) && q !== UI.S.lv && q !== "film") delete bank[q]; } } const now = ctx.currentTime;
    if (S.next < now - 0.3 || S.next > now + 2) { const p = live.hero || live.base; if (p) { const n = Math.ceil((now + 0.06 - p.t0) / p.d); S.step = p.s0 + n; S.next = p.t0 + n * p.d; } else S.next = now + 0.06; }      // after a stall it finds its place in the recording again
    let g = 0; while (S.next < now + T.ahead && g++ < 12) { onStep(S.step, S.next); S.step++; S.next += 60 / bpm() / 4; }
    // under water while paused, dead, or choosing a gun
    const m = typeof gamePaused !== "undefined" && gamePaused ? 0.028 : CUT.on() ? 1 : window.gameMode === "story" && state === "playing" ? (ST.S.deadT > 0 ? 0.03 : A2.hush() ? A2.hush() : LV.frozen() ? 0.07 : ST.timeK && ST.timeK() < 0.9 ? 0.09 : 1) : 1; if (Math.abs(m - S.muffle) > 0.001) { S.muffle = m; filt.frequency.setTargetAtTime(18000 * m, now, m < 1 ? 0.05 : 0.12); }
  }
  function force(name) { const i = typeof name === "number" ? name : NAMES.indexOf(name); S.force = i >= 0 ? i : null; }
  // for the tests: run steps without sound
  function sim(n, dt) { const o = []; for (let i = 0; i < n; i++) { const c0 = S.changes.length ? S.changes[S.changes.length - 1][0] : -1; onStep(S.step, dt ? i * dt : 0); const c1 = S.changes.length ? S.changes[S.changes.length - 1][0] : -1; if (c1 !== c0) o.push([S.step, S.level]); S.step++; } return o; }
  function levels() { const o = {}; for (const k in R) { const [len, f, fn] = R[k], sr = 22050, s = { sr }; let z = 99, p = 0, q = 0; const N = Math.floor(len * sr), n = () => { z ^= z << 13; z ^= z >>> 17; z ^= z << 5; return (z >>> 0) / 2147483648 - 1; }; let bad = 0; for (let i = 0; i < N; i++) { const v = fn(i / sr, s, n, f); if (!isFinite(v)) bad++; p = Math.max(p, Math.abs(v)); q += v * v; } o[k] = { peak: p, rms: Math.sqrt(q / N), bad }; } return o; }
  compose();
  return { MOODS, own, base, RIFF, mix, KEY, BLEND, rate, heroBar, REC, RMIX, HERO, bank, live, flying, bpm, waiting, T, S, SONG, MIX, PAT, NAMES, poll, force, volume, plan, feel, sim, levels, compose, pickSong, sfxOut: () => sfxIn, info: () => ({ song: S.song, level: S.level, step: S.step, notes: S.notes, rec: S.rec, hero: S.hero, on: S.on, ready: !!S.ready, state: ctx && ctx.state }) };
})();
