// A ginger cat on a windowsill brings you a heart.

import { Grid } from '../engine/grid';
import { hash2 } from '../engine/random';
import { clay, sculpt } from './clay';
import { TAU, clamp, mix, smooth, lit, blend, COLORS, TEXT, LOOK, color, placeGreeting, drawGreeting, plot } from './kit';

const GINGER = { fur: 1, under: [0.42, 0.17, 0.06] }, WHITE = { fur: 1 }, FLAT = { flat: 1 };
const COAT = [1, 0.6, 0.22], STRIPE = [0.74, 0.32, 0.1], CHEST = [1, 0.95, 0.86], PINK = [1, 0.55, 0.55], EYE = [0.55, 0.95, 0.4], BLACK = [0.05, 0.05, 0.06];

function pose(t, heart) {
  const { parts, ball, limb, place } = clay(), up = (1 - smooth(0.2, 1.8, t)) * -2, breath = 0.012 * Math.sin(t * 1.6);
  // Tail: a chain that sways, the tip more than the root.
  let x = 0.36, y = -0.86, a = 0.15;
  for (let i = 0; i < 20; i++) {
    ball(x, y + up, -0.05, 0.085 - i * 0.0016, 0.085 - i * 0.0016, i % 5 > 2 ? STRIPE : i > 17 ? CHEST : COAT, 0, 0.08, GINGER);
    a += 0.1 + 0.035 * Math.sin(t * 1.4 - i * 0.22); x += Math.cos(a) * 0.055; y += Math.sin(a) * 0.055;
  }
  ball(0, -0.6 + up, 0, 0.4 + breath, 0.46 + breath, COAT, 0, 0.3, GINGER);
  ball(0, -0.46 + up, 0.2, 0.2, 0.32, CHEST, 0, 0.16, WHITE);
  for (const s of [-1, 1]) {
    ball(s * 0.29, -0.82 + up, 0.12, 0.19, 0.22, COAT, 0, 0.2, GINGER);
    for (let i = 0; i < 3; i++) ball(s * (0.33 - i * 0.02), -0.42 - i * 0.13 + up, 0.22, 0.09, 0.02, STRIPE, s * -0.5, 0.05, GINGER);
    ball(s * 0.27, -1.0 + up, 0.34, 0.12, 0.07, CHEST, 0, 0.1, WHITE);
  }

  const head = parts.length;
  ball(0, 0, 0, 0.42, 0.34, COAT, 0, 0.32, GINGER);
  for (const s of [-1, 1]) {
    const twitch = s * (0.03 * Math.max(0, Math.sin(t * 0.9 + s)) ** 20);
    limb([s * 0.25, 0.2, 0], [s * 0.35 + twitch, 0.5, -0.02], 0.15, 0.025, 9, COAT, GINGER);
    limb([s * 0.26, 0.22, 0.12], [s * 0.335 + twitch, 0.42, 0.06], 0.085, 0.015, 6, PINK);
    const blink = Math.exp(-(((t % 4.3) - 3.4) ** 2) / 0.006), happy = smooth(5.6, 6, t) - smooth(7.4, 7.8, t), open = 1 - Math.max(blink, happy) * 0.9;
    ball(s * 0.17, 0.03, 0.27, 0.088, 0.092 * open, open > 0.4 ? EYE : BLACK, 0, 0.04, FLAT);
    if (open > 0.4) {
      ball(s * 0.17 + 0.01 * Math.sin(t * 0.7), 0.025, 0.31, 0.038, 0.074 * open, BLACK, 0, 0.02, FLAT);
      ball(s * 0.17 - 0.025, 0.06, 0.34, 0.018, 0.02, [1, 1, 1], 0, 0.01, FLAT);
    }
    ball(s * 0.075, -0.13, 0.27, 0.1, 0.075, CHEST, 0, 0.09, WHITE);
    ball(s * 0.1, 0.24, 0.23, 0.02, 0.075, STRIPE, s * 0.25, 0.05, GINGER);
    for (let i = 0; i < 2; i++) ball(s * 0.36, -0.03 - i * 0.09, 0.14, 0.07, 0.018, STRIPE, s * (0.2 - i * 0.3), 0.05, GINGER);
  }
  ball(0, 0.26, 0.23, 0.02, 0.085, STRIPE, 0, 0.05, GINGER);
  ball(0, -0.2, 0.22, 0.09, 0.06, CHEST, 0, 0.08, WHITE);
  ball(0, -0.075, 0.36, 0.04, 0.028, PINK, 0, 0.03, { shine: 1 });
  for (const s of [-1, 1]) ball(s * 0.035, -0.135, 0.365, 0.04, 0.011, [0.45, 0.16, 0.12], s * 0.35, 0.01, FLAT);
  place(head, 0.02 * Math.sin(t * 0.7), 0.16 + up, 0.35, 1.05, 0.12 * Math.sin(t * 0.7));

  // The heart appears between the paws.
  const grow = smooth(2.6, 3.8, t) * (1 + 0.07 * Math.sin(t * 5) ** 3), hy = -0.6 + 0.02 * Math.sin(t * 1.6);
  if (grow > 0.02) {
    const k = 0.24 * grow, g = { glow: 0.55 };
    for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) {
      const q = i / 8, r = mix(0.52, 0.1, q) * k;
      ball(s * 0.42 * k * (1 - q) ** 0.8, hy + mix(0.35, -0.95, q) * k, 0.62, r, r, heart, 0, r, g);
    }
    ball(-0.45 * k, hy + 0.5 * k, 0.76, 0.13 * k, 0.09 * k, [1, 1, 1], 0.5, 0.02, FLAT);
    for (const s of [-1, 1]) ball(s * 0.2, hy - 0.1, 0.66, 0.1, 0.075, CHEST, s * 0.4, 0.08, WHITE);
  }
  return { parts, hy };
}

export default {
  name: 'cat',
  params: { text: TEXT, color: color('red'), look: LOOK },
  intro: 7,
  poster: 4.6,

  create(params, viewport) {
    const c = COLORS[params.color ?? 'red'];
    let v, grid, greeting;
    const resize = (next) => {
      v = next;
      grid = new Grid({ ...v, cell: Math.max(4.5, v.cell * 0.72) }, params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 0.58);
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const size = Math.min(v.width * 0.6, v.height * 0.46), cx = v.width / 2, cy = v.height * 0.5, { cellW, cellH } = grid;
        // The window: night sky, a moon, a frame and a sill.
        const w = size * 0.98, top = cy - size * 1.02, sill = cy + size * 0.98, mx = cx - size * 0.62, my = cy - size * 0.62, r = size * 0.2;
        const fade = smooth(-0.6, 1.2, t);
        for (let row = 0; row < grid.rows; row++) for (let col = 0; col < grid.cols; col++) {
          const x = (col + 0.5) * cellW, y = (row + 0.5) * cellH, dx = Math.abs(x - cx), n = hash2(col, row);
          if (y > sill) { if (y < sill + size * 0.1) grid.put(col, row, -5, '=', lit([0.55, 0.36, 0.24], (0.75 - 0.3 * n) * fade)); continue; }
          if (dx > w + cellW * 2 || y < top - cellH) continue;
          if (dx > w || y < top || Math.abs(dx) < cellW * 0.8 || Math.abs(y - (cy - size * 0.2)) < cellH * 0.6) { grid.put(col, row, -5, dx > w || dx < cellW ? '|' : '=', lit([0.55, 0.36, 0.24], (0.8 - 0.25 * n) * fade)); continue; }
          const d = Math.hypot(x - mx, y - my) / r;
          if (d < 1) { grid.put(col, row, -9, n > 0.8 ? 'o' : '@', lit([1, 0.95, 0.75], (0.95 - 0.25 * n * d) * fade), 0.5); continue; }
          const sky = (0.3 + 0.55 * Math.exp(-(d - 1) * 0.8)) * fade, star = n > 0.988 ? 0.5 + 0.5 * Math.sin(t * 2 + col) : 0;
          grid.put(col, row, -10, star ? '*' : n > 0.5 ? '.' : ':', blend(lit([0.25, 0.4, 0.95], sky), [1, 1, 1], star * 0.8), star * 0.3);
        }
        const { parts, hy } = pose(t, c);
        sculpt(grid, parts, cx, cy, size, t, [0.15, 0.25, 0.7]);
        // Whiskers are too thin for clay.
        const nose = cy - 0.05 * size, sway = Math.sin(t * 0.7) * size * 0.055;
        if (t > 1.8) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) for (let i = 0; i < 22; i++) {
          const q = i / 21;
          plot(grid, cx + sway + s * size * (0.17 + 0.42 * q), nose + size * (0.02 + (k - 1) * (0.03 + 0.08 * q) + 0.03 * q * q), 3, k === 1 ? '-' : (k === 0) === (s > 0) ? '/' : '\\', lit(CHEST, 0.95 - 0.4 * q));
        }
        // Little hearts float up.
        for (let i = 0; i < 16; i++) {
          const k = (t * 0.16 + hash2(i, 1)) % 1;
          if (t < 4 + k * 6) continue;
          plot(grid, cx + (hash2(i, 2) - 0.5) * size * 0.9 + Math.sin(k * 9 + i) * size * 0.05, cy - (hy + 0.2 + k * 1.5) * size, 4, '♥', lit(c, clamp(Math.sin(k * Math.PI) * 1.4), 0.25), 0.8 * Math.sin(k * Math.PI));
        }
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 4.3, fly: 1.1, color: lit(c, 1, 0.86), from: (i, n) => ({ x: cx + Math.cos((i / n) * TAU) * 20, y: cy - hy * size }) });
      },
    };
  },
};
