// Rain on a window at night. The city is out of focus; somebody has written on the misted glass.

import { Grid } from '../engine/grid';
import { hash2 } from '../engine/random';
import { clamp, smooth, lit, noise, TEXT, LOOK, placeGreeting, drawGreeting } from './kit';

const LAMPS = [[1, 0.62, 0.25], [1, 0.35, 0.3], [0.35, 0.6, 1], [1, 0.85, 0.5], [0.4, 0.9, 0.75], [0.85, 0.4, 0.8]];
const RAMP = ':-=+ox%#@';

export default {
  name: 'rain',
  params: { text: TEXT, look: LOOK },
  intro: 7,
  poster: 9,

  create(params, viewport) {
    let v, grid, greeting, lamps, drops;
    const resize = (next) => {
      v = next;
      grid = new Grid(v, params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 'middle');
      const size = Math.min(v.width, v.height);
      lamps = Array.from({ length: Math.round(16 + v.width / 50) }, (_, i) => ({
        x: hash2(i, 1) * v.width, y: v.height * (0.28 + 0.62 * hash2(i, 2)), r: size * (0.05 + 0.085 * hash2(i, 3)), color: LAMPS[i % LAMPS.length], phase: hash2(i, 4) * 6,
      }));
      drops = Array.from({ length: Math.round(v.width / 9) }, (_, i) => ({ col: Math.floor(hash2(i, 10) * grid.cols), speed: 0.12 + 0.3 * hash2(i, 11) ** 2, phase: hash2(i, 12), length: 0.12 + 0.35 * hash2(i, 13) }));
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const { cols, rows, cellW, cellH } = grid, fade = smooth(-1.5, 2, t);
        // Where drops have run, the glass is clear and the lamps are brighter.
        const wet = new Float32Array(cols * rows);
        for (const d of drops) {
          const travel = (d.phase + t * d.speed * 0.5) % 1.4, stop = 0.035 * Math.sin(travel * 40 + d.phase * 9), head = (travel + stop) * rows;
          const col = Math.max(0, Math.min(cols - 1, d.col + Math.round(Math.sin(travel * 9 + d.phase * 20) * 1.4)));
          for (let k = 0; k < d.length * rows; k++) {
            const row = Math.floor(head - k);
            if (row < 0 || row >= rows) continue;
            wet[row * cols + col] = Math.max(wet[row * cols + col], 1 - k / (d.length * rows));
          }
          const row = Math.floor(head);
          if (row >= 0 && row < rows && !greeting.hides((col + 0.5) * cellW, (row + 0.5) * cellH)) grid.put(col, row, 5, 'o', lit([0.8, 0.9, 1], fade), 0.4 * fade);
        }

        for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
          const x = (col + 0.5) * cellW, y = (row + 0.5) * cellH;
          let r = 0.07, g = 0.1, b = 0.18;
          for (const l of lamps) { // soft discs with a slightly brighter edge, as in a photo
            const d = Math.hypot(x - l.x, y - l.y) / l.r;
            if (d > 1.15) continue;
            const light = (d < 1 ? 0.62 + 0.5 * d ** 4 : (1.15 - d) * 7.4) * (0.8 + 0.2 * Math.sin(t * 0.7 + l.phase));
            r += l.color[0] * light; g += l.color[1] * light; b += l.color[2] * light;
          }
          const mist = 0.55 + 0.35 * noise(hash2, x / 40, y / 40 + t * 0.03), trail = wet[row * cols + col], bead = hash2(col, row) > 0.965;
          const light = fade * (mist + trail * 0.9 + (bead ? 0.5 : 0)) * (greeting.hides(x, y) ? 0.42 : 1), tone = [clamp(r * light), clamp(g * light), clamp(b * light)];
          const bright = Math.max(...tone);
          if (bright < 0.035) continue;
          grid.put(col, row, trail > 0.05 ? 2 : 1, bead ? "'" : trail > 0.05 ? (trail > 0.7 ? '|' : ':') : RAMP[Math.min(8, Math.floor(bright * 9 + hash2(row, col) * 1.5))], tone, trail > 0.8 ? 0.3 : bright * 0.25);
        }
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 2.4, span: 3, fly: 0.6, color: [0.9, 0.96, 1] });
      },
    };
  },
};
