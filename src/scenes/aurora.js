// Northern lights over a lake.
// Three curtains of light hang from wavy lines; the lake is the same sky, upside down and rippled.

import { Grid } from '../engine/grid';
import { hash2 } from '../engine/random';
import { clamp, mix, smooth, COLORS, TEXT, LOOK, color, placeGreeting, drawGreeting } from './kit';

const RAMP = '.:!lriYftVXZB8@';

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
      grid = new Grid({ ...v, cell: Math.max(4.5, v.cell * 0.72) }, params.look ?? 'original');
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
        // lower edge, height, colour, strength
        const curtains = [[0.58, 0.42, c, 1.25], [0.46, 0.52, [c[0] * 0.5 + 0.12, c[1] * 0.5 + 0.4, 0.95], 0.95], [0.34, 0.42, [0.85, 0.28, 0.75], 0.8]];
        curtains.forEach(([edge, height, tint, strength], n) => {
          for (let x = 0; x < cols; x++) {
            const q = (x * grid.cellW) / 420, s = q * 3.1 + n * 2.3;
            const wave = Math.sin(s + t * 0.23) * 0.5 + Math.sin(s * 2.3 - t * 0.31 + n) * 0.25 + Math.sin(s * 5.1 + t * 0.5) * 0.07;
            const fold = Math.abs(Math.cos(s + t * 0.23) * 0.5 + Math.cos(s * 2.3 - t * 0.31 + n) * 0.55);
            const rays = 0.55 + 0.25 * Math.sin(q * 46 + wave * 16 + t * 0.9 + n) + 0.2 * Math.sin(q * 109 - wave * 21 - t * 1.3);
            const bottom = edge + wave * 0.19 - (x / cols - 0.5) * 0.18 * (n - 1), tall = height * (0.55 + 0.45 * rays);
            const power = strength * (0.4 + 0.6 * clamp(fold * 1.25)) * (0.5 + 0.5 * rays) * (0.8 + 0.2 * Math.sin(q * 2 + t * 0.4 + n * 2)) * fade;
            for (let y = 0; y < Math.min(shoreRow, (bottom + 0.04) * rows); y++) {
              const up = bottom - y / rows; // height above the edge: sharp below, a long soft tail above
              const light = (up > 0 ? Math.exp((-up / tall) * 3.1) + 0.55 * Math.exp(-up * 55) : Math.exp(up * 150)) * power;
              if (light < 0.012) continue;
              const violet = clamp((up / tall) * 1.3), i = (y * cols + x) * 3;
              sky[i] += light * mix(tint[0] * 0.75, 0.62, violet);
              sky[i + 1] += light * mix(tint[1], 0.2, violet);
              sky[i + 2] += light * mix(tint[2], 0.95, violet);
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
            const dim = 0.42 * (1 - deep * 0.7) * (0.7 + 0.6 * hash2((x + ripple) >> 2, y)) * (greeting.hides((x + 0.5) * grid.cellW, (y + 0.5) * grid.cellH) ? 0.45 : 1);
            put(x, y, sky[from] * dim + 0.012 * v0, sky[from + 1] * dim + 0.02 * v0, sky[from + 2] * dim + 0.03 * v0, 0.001);
          }
        }
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 3, span: 2.6, color: [0.93, 1, 1] });
      },
    };
  },
};
