// Balloons rise into a sunrise and lift your greeting up with them.

import { Grid } from '../engine/grid';
import { hash2 } from '../engine/random';
import { clamp, mix, smooth, lit, blend, noise, COLORS, TEXT, LOOK, placeGreeting, drawGreeting, plot } from './kit';

const PALETTE = [COLORS.red, COLORS.gold, COLORS.pink, COLORS.blue, COLORS.violet, COLORS.green, [1, 0.5, 0.25]];
const NIGHT = [0.07, 0.09, 0.26], ROSE = [0.62, 0.26, 0.42], PEACH = [1, 0.6, 0.32];

export default {
  name: 'balloons',
  params: { text: TEXT, look: LOOK },
  intro: 7,
  poster: 8,

  create(params, viewport) {
    let v, grid, greeting;
    const resize = (next) => {
      v = next;
      grid = new Grid(v, params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 'below');
    };
    resize(viewport);

    const sky = (t) => {
      const dawn = smooth(-2, 6, t), horizon = Math.min(0.8, greeting.stage.h / v.height);
      for (let row = 0; row < grid.rows; row++) for (let col = 0; col < grid.cols; col++) {
        const x = (col + 0.5) * grid.cellW, y = (row + 0.5) * grid.cellH, down = y / v.height / horizon;
        const hidden = greeting.hides(x, y);
        if (down > 1) { // hills in the shadow
          if (!hidden && hash2(col, row) < 0.4) grid.put(col, row, 0, '^', lit([0.2, 0.14, 0.26], 0.9), 0);
          continue;
        }
        const cloud = noise(hash2, x / 46 + t * 0.12, y / 15) * 0.6 + noise(hash2, x / 17 + t * 0.2, y / 7 + 9) * 0.4;
        const sun = Math.exp(-(((x / v.width - 0.5) * 1.6) ** 2 + ((down - 1) * 1.5) ** 2) * 5) * dawn;
        const base = down < 0.6 ? blend(NIGHT, ROSE, (down / 0.6) * dawn) : blend(blend(NIGHT, ROSE, dawn), PEACH, ((down - 0.6) / 0.4) * dawn);
        const puff = smooth(0.52, 0.75, cloud), light = 0.5 + 0.5 * puff + sun * 0.8;
        if (hash2(col, row) > 0.45 + puff * 0.5 + sun * 0.6) continue;
        grid.put(col, row, 0, puff > 0.5 ? '%' : puff > 0.15 ? '=' : sun > 0.5 ? '+' : '.', lit(blend(base, [1, 0.8, 0.7], puff * 0.35 * dawn), hidden ? light * 0.35 : light * 0.8), sun * 0.4);
      }
    };

    /** A shaded egg shape with a highlight, a knot and a waving string. */
    const balloon = (x, y, r, color, z, t, i) => {
      const { cellW, cellH } = grid;
      const paint = (px, py, pz, ch, c, glow = 0) => { // pale behind the greeting, so that it stays easy to read
        const hidden = greeting.hides(px, py);
        plot(grid, px, py, pz, ch, hidden ? lit(c, 0.28) : c, hidden ? 0 : glow);
      };
      for (let py = -r * 1.2; py <= r * 1.2; py += cellH * 0.9) for (let px = -r; px <= r; px += cellW * 0.9) {
        const wide = r * (1 - 0.18 * (py / r)), d = (px / wide) ** 2 + (py / (r * 1.2)) ** 2;
        if (d > 1) continue;
        const depth = Math.sqrt(1 - d), light = clamp(0.28 + 0.55 * depth - 0.28 * (px / r) - 0.25 * (py / r));
        const shine = Math.exp(-((px / r + 0.38) ** 2 + (py / r + 0.5) ** 2) / 0.035);
        paint(x + px, y + py, z + depth, light > 0.75 ? '@' : light > 0.5 ? '0' : light > 0.32 ? 'o' : ':', lit(color, 0.25 + light, shine * 0.85), shine * 0.6);
      }
      paint(x, y + r * 1.24, z, 'v', color);
      for (let k = 1; k < 16; k++) {
        const s = k / 16;
        paint(x + Math.sin(s * 5 + t * 1.6 + i) * r * 0.16 * s, y + r * (1.3 + s * 1.8), z - 0.5, '|', [0.75, 0.72, 0.8]);
      }
    };

    return {
      resize,
      draw(t, out) {
        grid.clear();
        sky(t);
        const size = Math.min(v.width, v.height * 0.75), count = Math.round(mix(11, 18, clamp((v.width - 400) / 800)));
        for (let i = 0; i < count; i++) {
          const near = hash2(i, 1), r = size * (0.045 + 0.075 * near), span = greeting.stage.h + r * 5, speed = v.height * (0.05 + 0.06 * near);
          // The first flight starts below the horizon, after that they keep coming.
          const y = greeting.stage.h + r * 1.5 - ((t + 0.8) * speed * (t < 3 ? 1.6 : 1) + (t < 3 ? 0 : 3.8 * speed * 0.6) + hash2(i, 2) * span * smooth(-3, 1.5, t)) % span;
          const x = v.width * ((i + 0.5) / count) + Math.sin(t * 0.5 + i * 2) * r * 0.5 + (hash2(i, 3) - 0.5) * v.width * 0.08;
          balloon(x, y, r, PALETTE[i % PALETTE.length], 5 + near * 20, t, i);
        }
        // Nothing covers the greeting.
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 3, span: 2, fly: 1.5, color: [1, 0.95, 0.86], from: (i) => ({ x: greeting.letters[i].x + Math.sin(i) * 14, y: v.height + 40 }) });
      },
    };
  },
};
