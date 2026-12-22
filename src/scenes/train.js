// A steam train on a winter night. The greeting comes out of its smoke.

import { Grid } from '../engine/grid';
import { hash2 } from '../engine/random';
import { clay, sculpt } from './clay';
import { TAU, clamp, smooth, lit, blend, noise, TEXT, LOOK, placeGreeting, drawGreeting, plot } from './kit';

const GREEN = [0.12, 0.52, 0.34], RED = [0.9, 0.18, 0.16], GOLD = [1, 0.76, 0.3], IRON = [0.32, 0.36, 0.44], LIT = [1, 0.84, 0.45], SNOW = [0.8, 0.88, 1];
const RAIL = -0.42, FUNNEL = { x: 0.52, y: 0.4 };

function build(t, arrive) {
  const { parts, ball, tube, pipe, box, place } = clay(), shake = 0.004 * Math.sin(t * 23);
  // Engine: it faces right.
  pipe(0.34, 0.02, 0.2, 0.36, 0.16, GREEN);
  for (const x of [0.06, 0.3, 0.56]) pipe(x, 0.02, 0.21, 0.014, 0.165, GOLD);
  ball(0.7, 0.02, 0.16, 0.06, 0.155, IRON, 0, 0.16);
  tube(FUNNEL.x, 0.25, 0.2, 0.05, 0.12, IRON); tube(FUNNEL.x, 0.37, 0.2, 0.075, 0.025, GOLD);
  ball(0.26, 0.19, 0.2, 0.075, 0.07, GOLD); tube(0.1, 0.21, 0.2, 0.03, 0.05, RED);
  box(-0.12, 0.09, 0.3, 0.13, 0.25, GREEN); box(-0.12, 0.36, 0.34, 0.17, 0.028, RED);
  parts.push({ kind: 'box', x: -0.11, y: 0.17, z: 0.4, rx: 0.075, ry: 0.085, rz: 0, color: LIT, tilt: 0, flat: 1, glow: 0.7 });
  box(0.28, -0.16, 0.24, 0.46, 0.025, RED);
  for (let i = 0; i < 4; i++) box(0.76 + i * 0.022, -0.22 - i * 0.045, 0.3, 0.03, 0.03, RED);
  ball(0.76, 0.1, 0.32, 0.045, 0.045, [1, 0.96, 0.75], 0, 0.04, { flat: 1, glow: 1 });
  // Tender and two carriages.
  box(-0.44, -0.02, 0.3, 0.15, 0.13, GREEN); for (let i = 0; i < 6; i++) ball(-0.55 + i * 0.045, 0.12 + 0.015 * (i % 2), 0.3, 0.04, 0.035, [0.2, 0.2, 0.24]);
  for (const cx of [-1.06, -1.98, -2.9]) {
    box(cx, 0.03, 0.3, 0.42, 0.2, RED); box(cx, 0.25, 0.34, 0.44, 0.03, SNOW); box(cx, -0.12, 0.36, 0.42, 0.014, GOLD);
    for (let i = 0; i < 5; i++) parts.push({ kind: 'box', x: cx - 0.32 + i * 0.16, y: 0.08, z: 0.4, rx: 0.052, ry: 0.072, rz: 0, color: LIT, tilt: 0, flat: 1, glow: 0.55 });
    for (const s of [-0.28, 0.28]) box(cx + s, -0.22, 0.2, 0.12, 0.02, IRON);
  }
  place(0, 0.12 - (1 - arrive) * 3.4, shake, 0, 1);
  return parts;
}
/** x, radius and number of spokes of every wheel. */
const WHEELS = [[-0.12, 0.13, 6], [0.17, 0.13, 6], [0.46, 0.13, 6], [0.68, 0.075, 4], [-0.52, 0.08, 4], [-0.36, 0.08, 4],
  ...[-1.06, -1.98, -2.9].flatMap((c) => [-0.34, -0.22, 0.22, 0.34].map((d) => [c + d, 0.065, 4]))];

export default {
  name: 'train',
  params: { text: TEXT, look: LOOK },
  intro: 8,
  poster: 7,

  create(params, viewport) {
    let v, grid, greeting;
    const resize = (next) => {
      v = next;
      grid = new Grid({ ...v, cell: Math.max(4.5, v.cell * 0.74) }, params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 0.45);
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const { cols, rows, cellW, cellH } = grid, w = v.width, h = v.height, size = Math.min(w * 0.55, h * 0.62), cx = w * 0.5, cy = h * 0.52;
        const arrive = smooth(0, 4, t), road = t * 0.55, rail = cy - RAIL * size, fade = smooth(-0.8, 1.4, t), moon = { x: w * 0.2, y: h * 0.17, r: size * 0.12 };
        /** Height of a mountain range that slides past at its own speed. */
        const range = (x, speed, seed, wide) => noise(hash2, x / size / wide + road * speed + seed, seed) * 0.7 + noise(hash2, (x / size / wide) * 2.7 + road * speed * 2.7 + seed, seed + 3) * 0.3;
        for (let col = 0; col < cols; col++) {
          const x = (col + 0.5) * cellW, far = cy + size * (0.12 - 0.75 * range(x, 0.05, 11, 0.55)), near = cy + size * (0.32 - 0.42 * range(x, 0.16, 29, 0.4));
          for (let row = 0; row < rows; row++) {
            const y = (row + 0.5) * cellH, n = hash2(col, row);
            if (y > rail + cellH) { // snow, sliding past faster and faster towards you
              const deep = (y - rail) / size, drift = noise(hash2, x / size * 5 + road * (5 + deep * 9), row * 0.8);
              grid.put(col, row, -4, drift > 0.62 ? '=' : drift > 0.4 ? '-' : '.', lit(SNOW, (0.5 + 0.6 * drift) * (1 - deep * 0.55) * fade));
            } else if (y > near) grid.put(col, row, -6, n > 0.5 ? '^' : ':', lit([0.2, 0.36, 0.42], (0.75 - 0.3 * n) * fade));
            else if (y > far) { const cap = y < far + size * 0.13; grid.put(col, row, -8, cap ? '%' : ':', lit(cap ? SNOW : [0.32, 0.4, 0.75], (cap ? 0.72 - 0.3 * n : 0.7 - 0.25 * n) * fade)); }
            else {
              const d = Math.hypot(x - moon.x, y - moon.y) / moon.r, star = n > 0.985;
              if (d < 1) grid.put(col, row, -9, n > 0.75 ? 'o' : '@', lit([1, 0.96, 0.8], (1 - 0.25 * n * d) * fade), 0.5);
              else if (star || n < 0.35) grid.put(col, row, -10, star ? '*' : '.', star ? lit([1, 1, 1], 0.5 + 0.3 * Math.sin(t * 2 + col)) : lit([0.2, 0.3, 0.7], (0.4 + 0.7 * Math.exp(-(d - 1) * 0.7)) * fade));
            }
          }
        }
        for (let i = 0; i < 12; i++) { // fir trees rush past behind the track
          const x = w * 1.3 - ((hash2(i, 1) * 1.6 * w + road * size * 1.7) % (w * 1.6)), tall = size * (0.3 + 0.25 * hash2(i, 2));
          for (let y = 0; y < tall; y += cellH) { const half = (y / tall) * tall * 0.27 * (0.7 + 0.5 * ((y / tall) * 4 % 1)); for (let dx = -half; dx <= half; dx += cellW) plot(grid, x + dx, rail - tall + y, -3, dx < -half * 0.4 ? '*' : '^', dx < -half * 0.4 ? lit(SNOW, 0.75) : lit([0.14, 0.42, 0.3], 0.8)); }
        }
        for (let x = 0; x < w; x += cellW) { plot(grid, x, rail, 1, '=', lit(IRON, 1.3)); if ((((x / size + road * 3) * 9) % 1) < 0.35) plot(grid, x, rail + cellH, 1, '#', [0.42, 0.28, 0.18]); }

        const ox = cx + (0.12 - (1 - arrive) * 3.4) * size, speed = -(road * 3 + arrive * 3.4) * 2;
        // Light from the lamp.
        for (let i = 0; i < 260; i++) { const k = hash2(i, 1), x = ox + (0.8 + 1.1 * k) * size, y = cy - (0.1 + (hash2(i, 2) - 0.62) * 0.5 * k) * size; plot(grid, x, y, 0, '.', lit([1, 0.92, 0.6], (1 - k) * 0.8)); }
        // Smoke: puffs grow, drift back and fade.
        const fx = ox + FUNNEL.x * size, fy = cy - FUNNEL.y * size;
        for (let i = 0; i < 26; i++) {
          const age = ((t * 0.42 + i / 26) % 1), r = size * (0.035 + 0.17 * age), x = fx - size * 1.7 * age ** 1.25, y = fy - size * (0.42 * Math.sqrt(age) + 0.05 * Math.sin(i * 4)), glow = Math.exp(-age * 7);
          for (let dy = -r; dy <= r; dy += cellH) for (let dx = -r; dx <= r; dx += cellW) {
            const d = (dx * dx + dy * dy) / (r * r), n = hash2(Math.floor((x + dx) / cellW) + i * 31, Math.floor((y + dy) / cellH));
            if (d > 1 || n > (1 - age) * 1.6 * (1.25 - d)) continue;
            plot(grid, x + dx, y + dy, 6 - age, '.:oO@'[Math.floor(clamp((1 - d) * (1.2 - age)) * 4.99)], lit(blend([0.72, 0.78, 0.92], [1, 0.6, 0.3], glow), (1.35 - age * 0.6) * (0.85 - (dy / r) * 0.25)));
          }
        }
        sculpt(grid, build(t, arrive), cx, cy, size, t, [0.2, 0.35, 0.7]);
        for (const [x, r, spokes] of WHEELS) {
          const px = ox + x * size, py = rail - r * size, turn = (speed * 0.5) / (r * 4);
          for (let a = 0; a < TAU; a += cellW / (r * size) / 1.5) plot(grid, px + Math.cos(a) * r * size, py + Math.sin(a) * r * size, 7, 'o', lit(RED, 0.95));
          for (let s = 0; s < spokes; s++) for (let d = 0; d < r * size * 0.85; d += cellW) plot(grid, px + Math.cos(turn + (s / spokes) * TAU) * d, py - Math.sin(turn + (s / spokes) * TAU) * d, 6.9, '+', lit(GOLD, 0.85));
        }
        const rod = (speed * 0.5) / (0.13 * 4); // the rod that joins the big wheels
        for (let x = -0.12; x <= 0.46; x += cellW / size) plot(grid, ox + (x + Math.cos(rod) * 0.06) * size, rail - (0.13 + Math.sin(rod) * 0.06) * size, 8, '=', [0.85, 0.9, 1]);
        for (let i = 0; i < 130; i++) { // snowfall meets the train
          const q = (hash2(i, 5) + t * (0.08 + 0.08 * hash2(i, 6))) % 1, x = (((hash2(i, 4) - t * 0.13 - q * 0.3) % 1) + 1) % 1;
          plot(grid, x * w, q * h, i % 3 ? -2 : 12, i % 3 ? '.' : '*', lit(SNOW, i % 3 ? 0.6 : 1));
        }
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 5, span: 1.4, fly: 1.5, color: [1, 0.95, 0.8], from: () => ({ x: fx, y: fy - 10 }) });
      },
    };
  },
};
