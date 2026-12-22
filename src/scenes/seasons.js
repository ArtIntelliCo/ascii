// One tree, four seasons: blossom, green leaves, golden leaves, snow — and round again.

import { Grid } from '../engine/grid';
import { hash2, mulberry } from '../engine/random';
import { TAU, clamp, mix, smooth, lit, blend, TEXT, LOOK, placeGreeting, drawGreeting, plot, fine, paint, noise, clouds } from './kit';

const SEASON = 5; // seconds
//            spring                summer                autumn                winter
const LEAF = [[[1, 0.66, 0.8], [1, 0.85, 0.92]], [[0.2, 0.72, 0.25], [0.5, 0.92, 0.35]], [[1, 0.5, 0.14], [1, 0.78, 0.22]], [[0.85, 0.92, 1], [1, 1, 1]]];
const SKY = [[0.4, 0.68, 1], [0.12, 0.5, 0.96], [0.5, 0.62, 0.86], [0.5, 0.6, 0.8]];
const HAZE = [[1, 0.88, 0.92], [0.72, 0.92, 1], [1, 0.8, 0.5], [0.84, 0.89, 0.97]];
const WOODS = [[0.42, 0.66, 0.5], [0.16, 0.46, 0.36], [0.72, 0.38, 0.2], [0.5, 0.57, 0.7]];
const GRASS = [[0.5, 0.82, 0.32], [0.36, 0.72, 0.18], [0.86, 0.6, 0.2], [0.82, 0.88, 1]];

function growTree() {
  const rnd = mulberry(8), wood = [], leaves = [];
  const branch = (x, y, z, a, length, thick, depth) => {
    const steps = Math.ceil(length / 0.01), dz = (rnd() - 0.5) * 0.8;
    for (let i = 0; i < steps; i++) {
      a += (rnd() - 0.5) * 0.08 + (Math.PI / 2 - a) * 0.016; x += Math.cos(a) * 0.01; y += Math.sin(a) * 0.01; z += dz * 0.01;
      const w = thick * (1 - (i / steps) * 0.4) + (depth === 5 ? 0.05 * Math.max(0, 1 - i / 14) ** 2 : 0);
      for (let q = -w; q <= w; q += 0.009) wood.push({ x: x + q, y, z: z + Math.sqrt(Math.max(0, w * w - q * q)), side: q / (w || 1), top: a < 0.9 || a > 2.2 ? 1 : 0, born: (5 - depth) * 0.3 + (i / steps) * 0.35, rnd: rnd() });
    }
    if (depth < 3) for (let k = 0; k < 60; k++) {
      const th = rnd() * TAU, up = 2 * rnd() - 1, s = Math.sqrt(1 - up * up), r = 0.2 * Math.cbrt(rnd());
      leaves.push({ x: x + Math.cos(th) * s * r, y: y + up * r * 0.8, z: z + Math.sin(th) * s * r, light: 0.42 + 0.42 * up - 0.24 * Math.cos(th) * s, rnd: rnd(), turn: rnd() });
    }
    if (depth) { const n = depth > 3 ? 3 : 2; for (let k = 0; k < n; k++) branch(x, y, z, a + (k - (n - 1) / 2) * (0.62 + 0.2 * rnd()), length * (0.68 + 0.14 * rnd()), thick * 0.56, depth - 1); }
  };
  branch(0, -0.72, 0, Math.PI / 2, 0.42, 0.075, 5);
  // Whatever grew, the crown stands above the middle.
  const mid = leaves.reduce((s, p) => s + p.x, 0) / leaves.length;
  for (const p of [...wood, ...leaves]) p.x -= mid * smooth(-0.72, 0.1, p.y);
  return { wood, leaves };
}

let tree;
export default {
  name: 'seasons',
  params: { text: TEXT, look: LOOK },
  intro: 7,
  poster: 13,

  create(params, viewport) {
    tree ??= growTree();
    let v, grid, greeting;
    const resize = (next) => {
      v = next;
      grid = new Grid(fine(v, 0.6), params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 0.36);
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const { cols, rows, cellW, cellH } = grid, year = t / SEASON, now = Math.floor(year) % 4, part = year % 1, change = smooth(0.72, 1, part), next = (now + 1) % 4;
        const size = Math.min(v.width * 0.62, v.height * 0.5), cx = v.width / 2, cy = v.height * 0.5, ground = cy + size * 0.7, fade = smooth(-0.8, 1.4, t);
        /** How much of a season there is right now, 0..1. */
        const share = (s) => (s === now ? 1 - change : 0) + (s === next ? change : 0);
        const sky = blend(SKY[now], SKY[next], change), grass = blend(GRASS[now], GRASS[next], change), haze = blend(HAZE[now], HAZE[next], change), woods = blend(WOODS[now], WOODS[next], change);
        const sunny = 1 - share(3) * 0.75, sx = cx + size * (0.6 - 0.2 * ((year % 4) / 4)), sy = Math.max(size * 0.2, cy - size * (0.88 - 0.05 * Math.cos((year % 4) * (TAU / 4)))), sr = size * 0.13;

        for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
          const x = (col + 0.5) * cellW, y = (row + 0.5) * cellH, n = hash2(col, row), hill = ground - size * 0.09 * Math.cos((x - cx) / size / 1.1);
          if (y > hill) {
            // Sunlight falls through the leaves in patches; under the tree it is shady.
            const deep = (y - hill) / size, shadow = Math.exp(-(((x - cx - size * 0.12) / size / 0.62) ** 2) - ((deep - 0.13) / 0.13) ** 2) * (0.85 - 0.45 * share(3));
            const patch = smooth(0.35, 0.65, clouds(hash2, x / 60 + 0.06 * Math.sin(t * 0.7), y / 24)), dapple = smooth(0.55, 0.7, noise(hash2, x / 17 + 0.3 * Math.sin(t * 0.7), y / 10));
            const flower = n > 0.965 && share(0) + share(1) * 0.5 > hash2(row, col), fallen = n > 0.8 && share(2) * Math.exp(-(((x - cx) / size / 0.8) ** 2)) > hash2(row, col);
            const c = flower ? LEAF[0][1] : fallen ? LEAF[2][0] : grass;
            paint(grid, col, row, -5, lit(c, (0.55 + 0.4 * patch + 0.2 * share(3)) * (0.8 + 0.3 * n) * (1 - shadow * (1 - 0.6 * dapple)) * (1 - 0.22 * deep) * fade));
            continue;
          }
          const d = Math.hypot(x - sx, y - sy) / sr, cloud = smooth(0.48, 0.75, clouds(hash2, x / 110 + t * 0.06, y / 42)), glow = Math.exp(-Math.max(0, d - 1) * 0.7) * sunny;
          if (d < 1 && sunny > 0.4) { grid.put(col, row, -8, '@', lit([1, 0.95, 0.72], fade), 0.5 * sunny * fade); continue; }
          const up = clamp(y / ground), far = ground - size * (0.2 + 0.16 * noise(hash2, x / 60, 2) + 0.05 * noise(hash2, x / 11, 7));
          const air = blend(sky, haze, up ** 1.4), lightness = 1.15 - 0.2 * smooth(0.45, 0.75, clouds(hash2, x / 110 + t * 0.06, y / 42 + 0.2));
          const c = y > far ? blend(lit(woods, 0.75 + 0.5 * noise(hash2, x / 8, y / 6)), haze, 0.25 + 0.3 * smooth(far, ground, y)) : blend(blend(air, lit([1, 0.99, 0.97], lightness), cloud * 0.85), [1, 0.93, 0.68], glow * 0.6);
          paint(grid, col, row, -9, lit(c, fade), glow * 0.12 * fade);
        }

        const sway = (p) => (0.006 + 0.01 * share(2)) * Math.sin(t * 1.5 + p.x * 3) * (p.y + 0.72);
        const angle = 0.18 * Math.sin(t * 0.25), ca = Math.cos(angle), sa = Math.sin(angle);
        const at = (p, dx = 0) => [cx + (p.x * ca - p.z * sa + sway(p) + dx) * size, cy - p.y * size, p.z * ca + p.x * sa];
        for (const p of tree.wood) {
          if (t < p.born) continue;
          const [x, y, z] = at(p), snow = p.top && p.rnd < share(3) * 0.75;
          plot(grid, x, y, z, snow ? '*' : p.rnd > 0.6 ? '#' : p.rnd > 0.3 ? '%' : '|', snow ? [0.95, 0.98, 1] : lit([0.5, 0.33, 0.22], 0.75 - 0.45 * p.side + 0.2 * p.rnd));
        }
        const falling = [];
        tree.leaves.forEach((p, i) => {
          // Every leaf changes its season at its own moment; in winter only a dusting of snow is left.
          const turned = part > 0.72 + 0.26 * p.turn, s = turned ? next : now;
          if (t < 1.5 + p.rnd * 1.6 || (s === 3 && p.rnd > 0.16)) { if (s === 3 && now === 2 && i % 9 === 0) falling.push(p); return; }
          const [x, y, z] = at(p, 0.005 * Math.sin(t * 2.4 + i));
          plot(grid, x, y, z + 0.05, s === 3 ? '*' : s === 0 ? '&%*@'[i % 4] : '#%&@'[i % 4], lit(blend(LEAF[s][0], LEAF[s][1], p.rnd), clamp(p.light + 0.3 + 0.16 * z + 0.12 * p.rnd)), 0.05);
          if (s === 2 && i % 23 === 0) falling.push(p);
        });
        for (const p of falling) { // leaves drift down
          const k = (t * 0.22 + p.turn * 3) % 1, x = cx + (p.x + 0.35 * k + 0.05 * Math.sin(k * 14 + p.rnd * 9)) * size, y = mix(cy - p.y * size, ground + size * 0.05, k);
          plot(grid, x, y, 5, Math.sin(t * 5 + p.rnd * 9) > 0 ? '%' : '-', lit(blend(LEAF[2][0], LEAF[2][1], p.rnd), 0.95));
        }
        for (let i = 0; i < 170; i++) { // petals in spring, snow in winter
          const winter = i % 5 !== 0;
          if (hash2(i, 7) > share(winter ? 3 : 0)) continue;
          const y = ((hash2(i, 5) + t * (0.05 + 0.07 * hash2(i, 6))) % 1) * v.height, x = hash2(i, 4) * v.width + Math.sin(t + i) * 12;
          plot(grid, x, y, 6, winter ? '*.'[i % 2] : ',', winter ? [0.9, 0.95, 1] : LEAF[0][0]);
        }
        grid.mend();
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 3.6, span: 1.6, fly: 1.4, color: [1, 0.97, 0.88], from: (i, n) => ({ x: cx + (hash2(i, n) - 0.5) * size, y: cy - size * 0.6 * hash2(n, i) }) });
      },
    };
  },
};
