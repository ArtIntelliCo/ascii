// Santa laughs and has a fizzy drink with you, in the spirit of old Christmas posters.
// He is modelled from soft balls, like clay; hair and fur are hundreds of separate locks.

import { Grid } from '../engine/grid';
import { hash2 } from '../engine/random';
import { clay, sculpt } from './clay';
import { TAU, clamp, mix, smooth, lit, blend, noise, TEXT, LOOK, placeGreeting, drawGreeting, plot, fine, paint } from './kit';

const RED = [0.98, 0.17, 0.13], WINE = [0.5, 0.02, 0.09], FUR = [1, 0.97, 0.9], SKIN = [1, 0.74, 0.56], TAN = [0.86, 0.4, 0.27], BLUSH = [1, 0.4, 0.32];
const BROW = [0.36, 0.24, 0.17], LINE = [0.78, 0.4, 0.29], LEATHER = [0.2, 0.13, 0.11], GOLD = [1, 0.76, 0.3], COLA = [0.33, 0.12, 0.07], GLASS = [0.62, 0.9, 0.78];
const HAIRY = { fur: 1, under: [0.66, 0.7, 0.78], soft: 0.45 }, COAT = { under: WINE, cloth: 1, soft: 0.3 }, BODY = { under: TAN, soft: 0.5 }, HAND = { under: [0.92, 0.5, 0.36], soft: 0.75 }, METAL = { under: [0.45, 0.22, 0.05], shine: 1 }, FLAT = { flat: 1 };

/** Everything in the picture at the moment t. x goes right, y up, z towards you. */
function pose(t) {
  const { parts, ball, tube, limb, place } = clay();
  const laugh = Math.max(0, Math.sin(t * 0.8 - 1)) ** 4, shake = laugh * 0.012 * Math.sin(t * 17), breath = 0.012 * Math.sin(t * 1.7);
  const down = (1 - smooth(0.2, 2.2, t)) * -2.6;
  /** A lock of hair: starts at x, y, goes along the angle a and bends by `bend`; thick in the middle, thin at the tip. */
  const lock = (x, y, z, a, length, thick, bend, color = FUR, extra = HAIRY) => {
    const n = Math.max(4, Math.ceil(length / thick / 0.6));
    for (let i = 0; i <= n; i++) {
      const k = i / n, r = thick * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, k * 0.8 + 0.22)));
      ball(x, y, z + 0.03 * Math.sin(k * Math.PI), r * 1.25, r * 0.8, color, a, r, extra);
      a += bend / n; x += (Math.cos(a) * length) / n; y += (Math.sin(a) * length) / n;
    }
  };
  const some = (i, q) => hash2(i, q + 40) - 0.5; // a little disorder, the same in every frame

  // ---------- the coat: shoulders, a round belly, skirts below the belt
  const by = -1.0 + down + shake;
  ball(0.12, by, -0.12, 0.98 + breath, 0.86 + breath, RED, 0, 0.62, COAT);
  ball(-0.5, -0.5 + down, -0.1, 0.42, 0.36, RED, 0.5, 0.34, COAT); ball(0.74, -0.5 + down, -0.12, 0.44, 0.4, RED, -0.5, 0.34, COAT);
  limb([0.98, -0.55 + down, -0.05], [1.2, -1.25 + down, 0.1], 0.3, 0.26, 9, RED, COAT);
  tube(0.12, by - 1.3, -0.12, 0.99, 1.05, RED, { ...COAT, rz: 0.6 });
  const front = (x, y) => -0.12 + 0.62 * Math.sqrt(Math.max(0, 1 - ((x - 0.12) / 0.98) ** 2 - ((y - by) / 0.86) ** 2)); // the surface of the belly
  const seam = (y) => 0.3 + 0.1 * Math.sin((y - by) * 2.4);
  for (let i = 0; i < 40; i++) { const y = by + 0.42 - i * 0.012; ball(seam(y), y, front(seam(y), y) - 0.004, 0.012, 0.016, WINE, 0, 0.012); }
  for (const y of [by + 0.33, by + 0.1]) {
    ball(seam(y) + 0.075, y, front(seam(y), y) + 0.015, 0.05, 0.046, GOLD, 0, 0.03, METAL);
    ball(seam(y) + 0.075, y, front(seam(y), y) + 0.03, 0.03, 0.027, [0.8, 0.52, 0.16], 0, 0.026, METAL);
    for (const s of [-1, 1]) ball(seam(y) + 0.075 + s * 0.012, y, front(seam(y), y) + 0.075, 0.005, 0.006, LEATHER, 0, 0.01, FLAT);
  }
  // The belt goes round the belly, with a big buckle and a loop.
  const belt = (x) => by - 0.13 - 0.1 * Math.sqrt(Math.max(0, 1 - ((x - 0.12) / 1.02) ** 2));
  for (let i = 0; i <= 90; i++) { const x = mix(-0.86, 1.1, i / 90), y = belt(x); ball(x, y, front(x, y) + 0.0, 0.032, 0.098, LEATHER, 0, 0.05, { under: [0.05, 0.03, 0.04], shine: i % 30 < 3 ? 1 : 0 }); }
  for (const x of [-0.2, 0.86]) for (let i = 0; i < 9; i++) { const y = belt(x) + 0.12 - i * 0.03; ball(x, y, front(x, y) + 0.05, 0.05, 0.03, RED, 0, 0.03, COAT); }
  const bx = seam(by - 0.2) + 0.05, buckle = (u, w) => { const x = bx + u * 0.17, y = belt(bx) + w * 0.13; return [x, y, front(x, belt(bx)) + 0.075]; };
  for (const [a, b] of [[[-1, -1], [-1, 1]], [[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]]]) limb(buckle(...a), buckle(...b), 0.03, 0.03, 9, GOLD, METAL);
  limb(buckle(-1, 0), buckle(0.7, 0), 0.016, 0.014, 7, GOLD, METAL);
  // White fur at the hem.
  for (let i = 0; i < 34; i++) lock(-0.95 + i * 0.065, by - 1.42 + some(i, 1) * 0.05, 0.42 - 0.3 * Math.abs(i / 17 - 1) ** 2, -1.5 + some(i, 2), 0.17, 0.055, some(i, 3));

  // ---------- the arm, the bottle and the hand around it
  const lift = 0.05 * Math.sin(t * 1.1) * smooth(2.4, 3.4, t) + smooth(2.2, 3.4, t) * 0.08 + down, hx = -0.4, hy = -0.72 + lift;
  limb([-0.62, -0.5 + down, 0.1], [-0.96, -1.08 + down, 0.3], 0.3, 0.24, 9, RED, COAT);
  limb([-0.96, -1.08 + down, 0.3], [-0.68, -1.04 + lift, 0.66], 0.24, 0.17, 7, RED, COAT);
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 13; i++) { // the cuff
    const a = (i / 13) * TAU + ring * 0.4, x = -0.67 + ring * 0.045 + Math.cos(a) * 0.075, y = -1.06 + lift + ring * 0.035 + Math.sin(a) * 0.165;
    lock(x, y, 0.8 + 0.07 * Math.cos(a), a + 0.7 + some(i, ring), 0.12, 0.05, some(i, ring + 5) * 2);
  }
  // A plain bottle, leaning a little: u goes from the bottom to the top.
  const lean = -0.13, front2 = 1.02, at = (u, side = 0) => [hx + 0.1 + (u - 0.35) * 0.14 + side, hy + 0.02 + (u - 0.35) * 1.06];
  const wide = (u) => 0.118 - 0.07 * smooth(0.55, 0.82, u) + (u > 0.95 ? 0.012 : 0), level = 0.76;
  for (let i = 0; i <= 64; i++) {
    const u = i / 64, [x, y] = at(u), r = wide(u), full = u < level;
    ball(x, y, front2, r, 0.021, u < 0.03 || !full ? GLASS : COLA, lean, r, { under: full ? [0.12, 0.03, 0.03] : [0.3, 0.55, 0.46], soft: 0.6 });
  }
  for (const [side, from, to, w, c] of [[-0.62, 0.44, 0.62, 0.012, [1, 0.86, 0.76]], [-0.42, 0.66, 0.92, 0.008, [1, 1, 0.97]], [0.76, 0.08, 0.6, 0.007, [0.8, 0.34, 0.2]], [0.5, 0.7, 0.92, 0.005, [0.88, 1, 0.94]]])
    for (let i = 0; i <= 16; i++) { const u = mix(from, to, i / 16), [x, y] = at(u, side * wide(u)); ball(x, y, front2 + 0.12, w, 0.02, c, lean, 0.01, FLAT); } // gleams
  for (let i = 0; i < 12; i++) { const k = (hash2(i, 1) + t * 0.22) % 1, u = mix(0.1, level - 0.02, k), [x, y] = at(u, (hash2(i, 2) - 0.5) * 1.3 * wide(u)); ball(x, y, front2 + 0.12, 0.006, 0.006, [1, 0.72, 0.5], 0, 0.01, FLAT); } // bubbles
  { const [x, y] = at(1); ball(x, y, front2 + 0.02, 0.062, 0.02, GLASS, lean, 0.05, { shine: 1 }); }
  // The hand: a broad back, four fingers with nails, the thumb behind.
  const hz = front2 - 0.1;
  ball(hx - 0.12, hy - 0.13, hz, 0.13, 0.2, SKIN, -0.25, 0.12, HAND); ball(hx - 0.18, hy - 0.27, hz - 0.05, 0.12, 0.13, SKIN, 0, 0.1, HAND);
  limb([hx + 0.12, hy - 0.2, hz - 0.02], [hx + 0.265, hy + 0.05, hz + 0.02], 0.056, 0.04, 6, SKIN, HAND);
  for (let i = 0; i < 4; i++) {
    const y = hy + 0.045 - i * 0.094, r = 0.05 - (i === 3 ? 0.008 : 0), tip = hx + 0.15 - i * 0.016 - (i === 3 ? 0.03 : 0);
    limb([hx - 0.17 + i * 0.008, y - 0.02, hz + 0.06], [hx - 0.035, y + 0.024, hz + 0.2], r * 1.08, r, 5, SKIN, HAND); limb([hx - 0.035, y + 0.024, hz + 0.2], [tip, y - 0.02, hz + 0.18], r, r * 0.84, 6, SKIN, HAND);
    ball(hx - 0.04, y + 0.026, hz + 0.244, 0.004, 0.028, LINE, -0.1, 0.01); ball(hx - 0.02, y + 0.022, hz + 0.244, 0.003, 0.022, LINE, -0.1, 0.01); // creases on the joint
    ball(tip + 0.012, y - 0.014, hz + 0.216, 0.026, 0.022, [1, 0.86, 0.77], -0.1, 0.012, { under: TAN, shine: 1 });
  }

  // ---------- the head
  const head = parts.length;
  ball(0, 0, 0, 0.27, 0.31, SKIN, 0, 0.26, BODY);
  // The hat: folded over to the left, with a bobble.
  ball(-0.05, 0.28, -0.06, 0.3, 0.19, RED, 0.35, 0.24, COAT);
  limb([-0.16, 0.36, -0.06], [-0.42, 0.24, -0.02], 0.17, 0.13, 7, RED, COAT); limb([-0.42, 0.24, -0.02], [-0.5, -0.06, 0.02], 0.13, 0.075, 7, RED, COAT);
  const sway = 0.02 * Math.sin(t * 1.3);
  for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.075 * Math.sqrt(i / 22); lock(-0.51 + sway + Math.cos(a) * r, -0.14 + Math.sin(a) * r, 0.1 - r * 0.5, a, 0.06, 0.036, 1.2); }
  // The brim: thick fur across the forehead.
  for (let row = 0; row < 4; row++) for (let i = 0; i < 19; i++) {
    const k = i / 18, a = mix(3.02, 0.62, k), x = Math.cos(a) * 0.31 - 0.01, y = 0.075 + Math.sin(a) * 0.2 + row * 0.042;
    lock(x, y, 0.2 - 0.12 * Math.abs(k - 0.5) - row * 0.03, a - 0.9 + some(i, row) * 2.2, 0.075, 0.05, some(i, row + 7) * 3);
  }
  for (let i = 0; i < 7; i++) lock(0.13 + i * 0.016, 0.215, 0.27, 0.4 - i * 0.22, 0.12, 0.022, -2.2); // a curl escapes from under the hat
  // Hair at the temples and an ear.
  ball(-0.262, -0.03, 0.05, 0.042, 0.07, SKIN, 0.15, 0.04, BODY); ball(-0.262, -0.03, 0.085, 0.02, 0.042, LINE, 0.15, 0.015);
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) lock(s * (0.255 + 0.02 * some(i, 11)), 0.1 - i * 0.026, 0.05 - i * 0.004, -1.57 + s * (0.15 + 0.6 * some(i, 12)), 0.15, 0.04, s * -0.9);

  const wink = smooth(5.2, 5.35, t % 9) - smooth(5.9, 6.05, t % 9), blink = Math.exp(-(((t % 3.7) - 3) ** 2) / 0.004), glance = 0.007 * Math.sin(t * 0.6);
  for (const s of [-1, 1]) {
    const shut = Math.max(blink, s === 1 ? wink : 0), open = 0.02 * (1 - shut) + 0.003, ex = s * 0.108, ey = 0.036;
    ball(ex, ey + 0.004, 0.222, 0.066, 0.046, [0.9, 0.5, 0.38], 0, 0.025, BODY);
    ball(ex, ey, 0.246, 0.042, open, shut > 0.6 ? BROW : [0.98, 0.97, 0.94], s * 0.1, 0.012, FLAT);
    if (shut < 0.6) {
      ball(ex + glance, ey, 0.262, 0.0215, Math.min(0.0225, open), [0.24, 0.5, 0.68], 0, 0.01, FLAT); ball(ex + glance, ey, 0.275, 0.0105, Math.min(0.0115, open), [0.03, 0.04, 0.07], 0, 0.01, FLAT);
      ball(ex + glance - 0.008, ey + 0.009, 0.29, 0.0055, 0.0055, [1, 1, 1], 0, 0.01, FLAT);
    }
    for (let i = 0; i <= 8; i++) { const q = i / 4 - 1; ball(ex + q * 0.046, ey + (open + 0.004) * (1 - q * q) - 0.002, 0.268, 0.007, 0.0045, BROW, 0, 0.01, FLAT); } // lashes
    limb([ex - 0.045, ey + 0.03 - s * 0.003, 0.24], [ex + 0.045, ey + 0.03 + s * 0.003, 0.24], 0.016, 0.016, 5, SKIN, BODY); // lids
    limb([ex - 0.045, ey - 0.029, 0.244], [ex + 0.045, ey - 0.029, 0.244], 0.017, 0.017, 5, [1, 0.66, 0.5], BODY);
    for (let i = 0; i < 3; i++) limb([s * 0.176, ey + 0.016 - i * 0.016, 0.205], [s * 0.226, ey + 0.045 - i * 0.034, 0.16], 0.0055, 0.003, 4, LINE); // laughter lines
    for (let i = 0; i < 15; i++) { const q = i / 14; lock(s * mix(0.045, 0.168, q), 0.122 + 0.034 * Math.sin(q * 3) - 0.028 * q + some(i, 20) * 0.01, 0.262 - q * 0.05, s > 0 ? 0.5 - q * 1.1 : 2.64 + q * 1.1, 0.05, 0.0125, s * -0.5, i % 4 ? BROW : [0.6, 0.46, 0.36], { fur: 1, under: [0.12, 0.07, 0.05] }); }
    ball(s * 0.148, -0.05, 0.184, 0.104, 0.08 + 0.006 * laugh, BLUSH, s * 0.3, 0.075, BODY); ball(s * 0.15, -0.032, 0.205, 0.05, 0.03, [1, 0.62, 0.5], s * 0.3, 0.05, BODY); // round red cheeks
    ball(s * 0.04, -0.058, 0.275, 0.031, 0.026, [1, 0.5, 0.4], 0, 0.035, BODY); ball(s * 0.026, -0.082, 0.302, 0.011, 0.006, [0.45, 0.1, 0.08], s * 0.3, 0.01, FLAT); // nostrils
  }
  for (let i = 0; i < 2; i++) for (let q = -1; q <= 1; q += 0.05) { // raised brows wrinkle the forehead
    const x = q * (0.12 - i * 0.02), y = 0.178 + i * 0.03 + 0.008 * Math.cos(q * 5);
    ball(x, y, 0.262 * Math.sqrt(1 - (x / 0.27) ** 2 - (y / 0.31) ** 2) + 0.008, 0.012, 0.004, [0.93, 0.6, 0.44], 0, 0.004, FLAT);
  }
  ball(0, 0.02, 0.262, 0.03, 0.075, SKIN, 0, 0.045, BODY); ball(0, -0.048, 0.3, 0.05, 0.044, [1, 0.47, 0.37], 0, 0.05, BODY); ball(-0.014, -0.032, 0.343, 0.013, 0.009, [1, 0.93, 0.87], 0.3, 0.01, FLAT);

  // The mouth: a hearty laugh.
  const jaw = 0.085 + 0.03 * laugh, corner = (q) => 0.042 * q * q; // the corners of the mouth go up
  for (let i = -14; i <= 14; i++) {
    const q = i / 14, x = q * 0.118, top = -0.132 + corner(q), deep = jaw * Math.sqrt(1 - q * q) + 0.004;
    ball(x, top - deep / 2, 0.3 - 0.05 * q * q, 0.0085, deep / 2, [0.3, 0.02, 0.05], 0, 0.01, FLAT);
    if (Math.abs(q) < 0.75) ball(x, top - 0.011, 0.313 - 0.05 * q * q, 0.0085, 0.013, [1, 0.97, 0.9], 0, 0.01, FLAT); // teeth
    if (Math.abs(q) < 0.55) ball(x, top - deep + 0.012, 0.311, 0.01, 0.02 * Math.sqrt(1 - q * q), [0.88, 0.34, 0.34], 0, 0.01, FLAT); // tongue
    ball(x, top - deep - 0.006, 0.3 - 0.05 * q * q, 0.017, 0.015, [0.98, 0.44, 0.38], 0, 0.02, { shine: 1, soft: 0.7 }); // the lower lip
  }
  // The moustache sweeps out to both sides and curls up.
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) {
    const q = i / 25, a = -0.42 + q * 0.5 + some(i, 30) * 0.2;
    lock(s * (0.012 + 0.045 * q), -0.098 - 0.012 * (1 - q) + some(i, 31) * 0.01, 0.318 - 0.015 * q, s > 0 ? a : Math.PI - a, 0.21 + 0.07 * hash2(i, 32), 0.027, s * (0.75 + 0.4 * hash2(i, 33)));
  }
  // The beard: from the ears down over the chest, layer upon layer, the upper locks over the lower ones.
  const wind = 0.05 * Math.sin(t * 1.1);
  ball(0.02, -0.4, 0.0, 0.34, 0.3, FUR, 0, 0.2, HAIRY);
  for (let row = 0; row < 8; row++) {
    const n = 15 + (row < 5 ? 4 : 0);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5 * (row % 2) + 0.4 * some(i, row + 50)) / (n - 0.5) * 2 - 1, spread = 0.25 + 0.075 * Math.sin((7 - row) * 0.42);
      const y = -0.62 + row * 0.058 + 0.13 * k * k * (row > 3 ? 1.4 : 0.9), inside = Math.abs(k) < 0.45 && y > -0.31;
      if (inside) continue;
      lock(k * spread * 1.2, y + 0.06, 0.13 + row * 0.022 - 0.1 * k * k, -1.57 + k * 0.75 + some(i, row + 60) * 0.7 + wind, 0.17 + 0.05 * hash2(i, row + 61), 0.04, (k > 0 ? 1 : -1) * (0.5 + 1.1 * hash2(i, row + 62)), hash2(i, row + 63) > 0.8 ? [1, 0.93, 0.8] : FUR);
    }
  }
  place(head, 0.12, 0.34 + down + shake * 1.4, 0.45, 1.34, 0.16 + 0.05 * Math.sin(t * 0.55) - 0.05 * laugh);
  return { parts, mouth: at(1) };
}

export default {
  name: 'santa',
  params: { text: TEXT, look: LOOK },
  intro: 7,
  poster: 7,

  create(params, viewport) {
    let v, grid, greeting, wall, size, cx, cy;
    const resize = (next) => {
      v = next;
      grid = new Grid(fine(v, 0.44, 3.4), params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 0.38);
      const { width: w, height: h } = v;
      size = Math.min(w * 0.54, h * 0.47); cx = w / 2 - size * 0.06; cy = h * mix(0.5, 0.42, smooth(1, 1.6, h / w));
      // A bright winter day behind him, in broad brush strokes. It never moves, so it is painted once.
      wall = Array.from({ length: grid.cols * grid.rows }, (_, i) => {
        const x = ((i % grid.cols) + 0.5) * grid.cellW, y = (Math.floor(i / grid.cols) + 0.5) * grid.cellH, d = Math.hypot((x - cx) / size, (y - cy + size * 0.35) / size);
        const brush = noise(hash2, x / 60 + y / 90, y / 34) * 0.6 + noise(hash2, x / 17, y / 11) * 0.4;
        return blend([0.86, 0.95, 0.94], [0.28, 0.56, 0.66], clamp(d * 0.48 - 0.12 + (brush - 0.5) * 0.3));
      });
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const { width: w, height: h } = v, glow = smooth(-0.8, 1.2, t);
        for (let i = 0; i < wall.length; i++) paint(grid, i % grid.cols, Math.floor(i / grid.cols), -50, glow < 1 ? lit(wall[i], glow) : wall[i]);
        const { parts, mouth } = pose(t);
        sculpt(grid, parts, cx, cy, size, t, [0.5, 0.5, 0.45]);

        const top = { x: cx + mouth[0] * size, y: cy - mouth[1] * size };
        if (t > 3) for (let i = 0; i < 26; i++) { // fizz
          const k = (hash2(i, 1) + t * 0.45) % 1;
          plot(grid, top.x + ((hash2(i, 2) - 0.5) * 0.22 * k) * size, top.y - k * 0.2 * size, 1.4, i % 3 ? '.' : 'o', lit([1, 0.9, 0.7], 1 - 0.6 * k));
        }
        for (let i = 0; i < 170; i++) { // snow, near and far
          const near = hash2(i, 3), x = ((hash2(i, 4) + 0.02 * Math.sin(t * 0.7 + i)) * w) % w, y = ((hash2(i, 5) + t * (0.03 + 0.07 * near)) % 1) * h;
          plot(grid, x, y, near > 0.9 ? 3 : -20, near > 0.6 ? '@' : '*', [1, 1, 1], near > 0.9 ? 0.2 : 0);
        }
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 4, fly: 1.3, color: [1, 0.95, 0.78], from: (i) => ({ x: top.x + Math.sin(i * TAU * 0.3) * 12, y: top.y - 10 }) });
      },
    };
  },
};
