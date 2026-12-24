// The living part of a face: eyes, lids, brows and mouth, painted pixel by pixel on a 256 x 208 texture. Units are mm on the face: X from the middle, Z up from the chin.
// lx,ly rx,ry: how far each iris is moved. open: lids (0 shut, 1 normal, 1.25 wide). squint: lower lid. bi, bo: inner and outer end of the brow, up or down.
// mw, mo: mouth width and opening. smile: corners. round: lips pushed forward. teeth: 0..1
class Face {
  constructor(bare, fem, st) {
    this.s = Object.assign({ shade: [150, 86, 62], lash: [28, 20, 22], lip: fem ? [200, 112, 100] : [176, 108, 86] }, fem ? { iris: [[66, 50, 44], [116, 88, 70], [146, 112, 88]], brow: [48, 34, 30], thick: 1.5, hi: 13.5, lo: 10.5, lift: 0 } : { iris: [[66, 50, 44], [116, 88, 70], [146, 112, 88]], brow: [48, 34, 30], thick: 2.9, hi: 9.8, lo: 8.2, lift: 0 }, st);
    this.fem = fem; this.cv = document.createElement('canvas'); this.cv.width = 256; this.cv.height = 208; this.c = this.cv.getContext('2d', { willReadFrequently: true });
    this.c.drawImage(bare, 0, 0); this.boxes = [[-66, 66, 78, 142], [-32, 32, 12, 52]].map(([x0, x1, z0, z1]) => { const a = Math.floor((x0 + 140) / 280 * 256), b = Math.ceil((x1 + 140) / 280 * 256), t = Math.floor(208 - z1 / 224 * 208), u = Math.ceil(208 - z0 / 224 * 208); return { x: a, y: t, w: b - a, h: u - t, src: this.c.getImageData(a, t, b - a, u - t) }; }); this.last = '';
  }
  paint(p) {
    const key = [p.lx, p.ly, p.rx, p.ry, p.open * 6, p.squint * 5, p.bi, p.bo, p.mw * 8, p.mo, p.smile * 4, p.round * 5].map(v => Math.round(v * 1.6)).join(); if (key === this.last) return false; this.last = key;
    this.box(this.boxes[0], (X, Z, px) => this.eye(X, Z, px, p)); this.box(this.boxes[1], (X, Z, px) => this.mouth(X, Z, px, p)); return true;
  }
  box(b, f) {
    const o = this.c.createImageData(b.w, b.h), S = b.src.data, D = o.data, px = [0, 0, 0];
    for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { const k = (j * b.w + i) * 4, X = (b.x + i + .5) / 256 * 280 - 140, Z = (208 - b.y - j - .5) / 208 * 224; px[0] = S[k]; px[1] = S[k + 1]; px[2] = S[k + 2]; f(X, Z, px); D[k] = px[0]; D[k + 1] = px[1]; D[k + 2] = px[2]; D[k + 3] = 255; }
    this.c.putImageData(o, b.x, b.y);
  }
  eye(X, Z, px, p) {
    const F = this.fem, T = this.s, A = Math.abs(X), set = (r, g, b) => { px[0] = r; px[1] = g; px[2] = b; }, mix = (k, r, g, b) => { px[0] += (r - px[0]) * k; px[1] += (g - px[1]) * k; px[2] += (b - px[2]) * k; }, cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
    const x0 = F ? 20 : 21.5, x1 = F ? 55 : 54.5, e = (A - x0) / (x1 - x0), c = cl(e), on = e > 0 && e < 1, zc = F ? 100 : 99.5, gy = X < 0 ? p.ly : p.ry, gx = X < 0 ? p.lx : p.rx;
    const op = Math.max(0, p.open), sU = Math.pow(Math.sin(Math.PI * Math.pow(c, .8)) || 0, .62), sL = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(c, 1.15))), .7), lo = zc + 2.6 * c - T.lo * sL * (1 - .62 * p.squint) - Math.min(0, gy) * -.18, shut = zc + 1.2 * c - T.lo * .565 * sL * (1 - 1.5 * p.squint), full = zc + 3.2 * c + T.hi * sU + gy * .34, up = shut + (full - shut) * op;
    if (on && op > .16 && Z < up && Z > lo) {
      set(232, 230, 230); if (Z > up - 3.4) set(168, 164, 178); if (Z < lo + 1.2) set(206, 190, 192);
      const s = X < 0 ? -1 : 1, cx = s * (F ? 37 : 37.5) + gx, cz = 101.5 + gy, dx = X - cx, dz = Z - cz, r = Math.hypot(dx / (F ? 9.4 : 8.4), dz / (F ? 13 : 10.8));
      if (r < 1) { set(...T.iris[0]); if (dz < -2.5) set(...T.iris[1]); if (dz < -6) set(...T.iris[2]); if (r > .8) set(30, 24, 28); if (Math.hypot(dx / 4.2, dz / 5.6) < 1) set(14, 12, 16); if (Z > up - 3) mix(.45, 14, 12, 16); if (Math.abs(dx + 3.4) < 2.3 && Math.abs(dz - 5) < 2.6 && op > .4) set(255, 255, 255); }
    } else if (on && Z >= up && Z < full + 3) mix(.16, ...this.s.shade);
    const line = (F ? 3.6 : 2.8) * cl(.45 + c), a = op > .16 ? up : shut; if (e > -.05 && e < (F ? 1.10 : 1.05) && Z >= a - .7 && Z < a + line) set(...T.lash);
    if (F && e > .93 && e < 1.16 && Z > a - (op > .5 ? 1.5 : 3.5) && Z < a + 3.6) set(...T.lash);
    if (op > .16 && e > .38 && e < .97 && Z <= lo + .2 && Z > lo - 1.4) set(112, 66, 56);
    if (e > .08 && e < .95 && Math.abs(Z - (full + 5.6 - (1 - Math.min(1, op)) * 5)) < .7) mix(.45, 124, 68, 54);
    if (p.squint > .35 && e > .15 && e < .85 && Math.abs(Z - (lo - 4.6)) < .7) mix(.4 * p.squint, 150, 80, 64);
    const b = (A - (F ? 19 : 17)) / (F ? 38 : 42), q = cl(b), bz = (F ? 124.5 : 119.5) + T.lift + (F ? 7 : 9) * Math.pow(q, .8) - (F ? 9 : 6) * cl(q - .62) + p.bi * (1 - q) + p.bo * q + Math.max(0, gy) * .25; if (b > 0 && b < 1 && Math.abs(Z - bz) < T.thick * (1 - .62 * q) + .2) set(...T.brow);
    if (p.bi < -2.5 && A < 11 && A > 6 && Math.abs(Z - 119 - (A - 8) * .8) < 5) mix(.3, 140, 78, 58);
  }
  mouth(X, Z, px, p) {
    const F = this.fem, A = Math.abs(X), set = (r, g, b) => { px[0] = r; px[1] = g; px[2] = b; }, mix = (k, r, g, b) => { px[0] += (r - px[0]) * k; px[1] += (g - px[1]) * k; px[2] += (b - px[2]) * k; }, lip = this.s.lip;
    const w = (F ? 14 : 17) * p.mw * (1 - .42 * p.round), t = A / w, zc = 36.6 + p.smile * 4.2 * (t * t - .25) - p.mo * .15, in_ = t < 1, h = in_ ? Math.sqrt(1 - t * t) : 0, top = zc + p.mo * .30 * h, bot = zc - p.mo * .78 * h; mix(.24 * Math.exp(-((A / 12) ** 2)) * Math.exp(-(((Z - 26 + p.mo * .7) / 2.2) ** 2)), ...this.s.shade);
    if (in_ && Z <= bot && Z > bot - (F ? 5.2 : 4) * h) mix(.62, ...lip); if (in_ && Z > top && Z < top + (F ? 3.6 : 2.4) * (1 - Math.pow(t, 1.6)) + .3) mix(.72, lip[0] * .86, lip[1] * .86, lip[2] * .86);
    if (p.mo > 1.6 && in_ && Z < top && Z > bot) { set(58, 20, 24); if (Z > top - Math.min(3.4, p.mo * .34) && t < .86) set(226, 222, 218); else if (Z < bot + p.mo * .32) set(158, 74, 72); }
    if (t < 1.06 && Math.abs(Z - top) < .72) set(96, 46, 40); if (p.mo > 1.6 && in_ && Math.abs(Z - bot) < .6) set(110, 52, 46);
    if (Math.abs(p.smile) > .3 && Math.abs(t - 1.12) < .10 && Math.abs(Z - zc) < 1.9) mix(.45, 120, 62, 48);
  }
}
