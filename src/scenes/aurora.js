// Northern lights over a lake.
// Three ribbons of light wind across the sky. From every point of a ribbon a ray goes up;
// where the ribbon folds, rays pile up and shine. The lake is the same sky, upside down and rippled.

import { Grid } from '../engine/grid';
import { hash2 } from '../engine/random';
import { clamp, mix, smooth, COLORS, TEXT, LOOK, color, placeGreeting, drawGreeting, fine, noise } from './kit';

const RAMP = '.:!lriYftVXZB8@';

// Where the ribbons run: points in parts of the screen. The first is the nearest and the brightest.
const PATHS = [
  [[1.3, 0.2], [1.02, 0.36], [0.82, 0.5], [0.62, 0.62], [0.42, 0.64], [0.27, 0.55], [0.25, 0.43], [0.4, 0.35], [0.56, 0.27], [0.6, 0.14], [0.5, -0.05]],
  [[-0.3, 0.2], [-0.05, 0.38], [0.1, 0.52], [0.2, 0.5], [0.24, 0.36], [0.36, 0.22], [0.62, 0.3], [0.86, 0.42], [1.05, 0.44], [1.3, 0.34]],
  [[-0.2, 0.62], [0.1, 0.645], [0.35, 0.6], [0.62, 0.66], [0.9, 0.63], [1.2, 0.66]],
];
/** A smooth line through the points, u = 0..1. */
const along = (path, u, axis) => {
  const n = path.length - 1, i = Math.min(n - 1, Math.floor(u * n)), k = u * n - i, at = (j) => path[Math.min(n, Math.max(0, j))][axis];
  const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
  return b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a)));
};

export default {
  name: 'aurora',
  params: { text: TEXT, color: color('green'), look: LOOK },
  intro: 7,
  poster: 14,

  create(params, viewport) {
    const c = COLORS[params.color ?? 'green'];
    let v, grid, greeting, sky, ridge;
    const resize = (next) => {
      v = next;
      grid = new Grid(fine(v, 0.72), params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 'below');
      sky = new Float32Array(grid.cols * grid.rows * 3);
      ridge = Array.from({ length: grid.cols }, (_, x) => {
        const q = (x * grid.cellW) / 420;
        return 0.7 - 0.05 * Math.abs(Math.sin(q * 2.1 + 0.6)) - 0.03 * Math.abs(Math.sin(q * 5.3 + 1)) - 0.012 * Math.abs(Math.sin(q * 13));
      });
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        const { cols, rows } = grid, shore = 0.71, shoreRow = Math.floor(shore * rows), fade = smooth(-1, 2.2, t);
        sky.fill(0);
        // colour at the edge, colour above, height, strength
        const ribbons = [[c, [c[0] * 0.3 + 0.05, c[1] * 0.5 + 0.35, 0.8], 0.42, 1], [[0.55, 0.5, 1], [1, 0.25, 0.65], 0.4, 0.85], [[0.75, 0.85, 0.3], [0.8, 0.4, 0.25], 0.06, 0.4]];
        ribbons.forEach(([edge, above, tall, strength], n) => {
          const path = PATHS[n], steps = Math.round((cols + rows) * 1.7);
          for (let i = 0; i <= steps; i++) {
            const u = i / steps, w = u * 9 + n * 4;
            const px = along(path, u, 0) + 0.035 * Math.sin(w - t * 0.33) + 0.012 * Math.sin(w * 2.7 + t * 0.5);
            const py = along(path, u, 1) + 0.022 * Math.sin(w * 1.3 + t * 0.27) + 0.006 * Math.sin(w * 6 - t * 0.7);
            const ray = noise(hash2, u * 90 + t * 0.35, n * 9), soft = noise(hash2, u * 13 - t * 0.22, n * 9 + 5);
            const long = tall * (0.35 + 0.5 * ray + 0.5 * soft) * rows, power = strength * (0.35 + 0.65 * soft) * (0.55 + 0.6 * ray) * fade * 0.62;
            const lean = (px - 0.5) * 0.5 * (cols / rows); // rays spread out overhead
            for (let k = -3; k < long * 2.2; k++) {
              const y = Math.round(py * rows - k);
              if (y < 0) break;
              if (y >= shoreRow) continue;
              const h = k / long, x = px * cols + lean * k + 0.03 * cols * h * Math.sin(h * 1.7 + w * 0.8 + t * 0.4), x0 = Math.floor(x);
              const light = (k < 0 ? Math.exp(k * 0.9) * 1.5 : Math.exp(-h * 2.4) * 0.8 + 0.9 * Math.exp(-k * 0.3)) * power, high = clamp(h * 1.1);
              for (let q = 0; q < 2; q++) {
                const part = light * (q ? x - x0 : 1 - x + x0), col = x0 + q;
                if (col < 0 || col >= cols) continue;
                const j = (y * cols + col) * 3;
                sky[j] += part * mix(edge[0], above[0], high); sky[j + 1] += part * mix(edge[1], above[1], high); sky[j + 2] += part * mix(edge[2], above[2], high);
              }
            }
          }
        });

        grid.clear();
        const put = (x, y, r, g, b, glow = 0) => {
          const light = clamp(r * 0.35 + g * 0.5 + b * 0.3);
          if (light < 0.022) return;
          const ch = RAMP[Math.min(14, Math.floor(Math.pow(light, 0.62) * 15 + hash2(x, y) * 1.2))];
          grid.put(x, y, 1, ch, [clamp(1 - Math.exp(-r * 2.3)), clamp(1 - Math.exp(-g * 2.3)), clamp(1 - Math.exp(-b * 2.3))], glow || light * 0.35);
        };
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          const v0 = hash2(x, y), i = (y * cols + x) * 3;
          if (y / rows < ridge[x]) {
            const star = v0 > 0.9955 ? (0.3 + 0.5 * hash2(y, x)) * (1 + 0.6 * Math.sin(t * (1 + 3 * hash2(x, y + 7)) + x)) : 0;
            put(x, y, sky[i] + star, sky[i + 1] + star, sky[i + 2] + star, star);
          } else if (y < shoreRow) {
            put(x, y, 0.02 + 0.03 * v0, 0.035 + 0.04 * v0, 0.06 + 0.05 * v0, 0.001);
          } else {
            const deep = (y - shoreRow) / (rows - shoreRow), ripple = Math.round(Math.sin(y * 1.9 + t * 1.7) * (1 + deep * 5) + Math.sin(y * 0.7 - t) * 2);
            const from = (Math.max(0, Math.floor(shoreRow - (y - shoreRow) * 2.1)) * cols + Math.min(cols - 1, Math.max(0, x + ripple))) * 3;
            const dim = 0.42 * (1 - deep * 0.7) * (0.7 + 0.6 * hash2((x + ripple) >> 2, y));
            put(x, y, sky[from] * dim + 0.012 * v0, sky[from + 1] * dim + 0.02 * v0, sky[from + 2] * dim + 0.03 * v0, 0.001);
          }
        }
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 3, span: 2.6, color: [0.93, 1, 1] });
      },
    };
  },
};
