// A beating heart filled with your words.
// The shape is the curve (x² + y² − 1)³ = x²y³; how deep a cell is inside it gives the volume.

import { Grid } from '../engine/grid';
import { hash2 } from '../engine/random';
import { graphemes } from '../card/text';
import { clamp, mix, smooth, lit, COLORS, TEXT, LOOK, color, placeGreeting, drawGreeting, plot, fine } from './kit';

const inside = (x, y) => x * x * y * y * y - (x * x + y * y - 1) ** 3;
/** Two quick beats, then a pause. */
const beat = (t) => { const p = (t % 1.25) / 1.25; return Math.exp(-((p - 0.12) ** 2) / 0.004) + 0.6 * Math.exp(-((p - 0.34) ** 2) / 0.006); };

export default {
  name: 'heart',
  params: { text: TEXT, color: color('red'), look: LOOK },
  intro: 7.5,
  poster: 7.65,

  create(params, viewport) {
    const words = graphemes((String(params.text ?? '').replace(/\s+/g, ' ').trim() || 'love').concat(' ')).map((ch) => (ch === ' ' ? '·' : ch));
    const c = COLORS[params.color ?? 'red'];
    let v, grid, greeting;
    const resize = (next) => {
      v = next;
      grid = new Grid(fine(v, 0.8), params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 0.02);
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const { w, h } = greeting.stage, cx = w / 2, cy = h * 0.53, pulse = beat(Math.max(0, t - 3)) * smooth(3, 4, t);
        const size = Math.min(w * 0.36, h * 0.35) * (1 + 0.055 * pulse), sway = 0.45 * Math.sin(t * 0.6), squeeze = Math.cos(sway);

        for (let row = 0; row < grid.rows; row++) for (let col = 0; col < grid.cols; col++) {
          const px = (col + 0.5) * grid.cellW, py = (row + 0.5) * grid.cellH;
          const x = (px - cx) / size / squeeze, y = (cy - py) / size + 0.1, f = inside(x, y);
          if (f <= 0) continue;
          // The heart fills up from the bottom, with a ragged edge.
          if ((y + 1.1) / 2.4 > smooth(0, 3.2, t) * 1.15 - 0.12 * hash2(col, row)) continue;
          const depth = Math.min(1, Math.cbrt(f)), slope = 1 - depth;
          const light = clamp(0.22 + 0.72 * depth + 0.62 * slope * (-x * 0.7 + y * 0.6) + 0.22 * Math.sin(sway * 2 + x) + 0.16 * pulse);
          const shine = Math.exp(-((x + 0.48 - sway * 0.5) ** 2 + (y - 0.62) ** 2) / 0.045);
          // Words run along the rows and slowly drift.
          const ch = words[(((col + row * 5 + Math.floor(t * 2.5) * (row % 2 ? 1 : -1)) % words.length) + words.length) % words.length];
          grid.put(col, row, 5, ch, lit(c, 0.25 + light * 1.1, 0.12 + shine * 0.75), 0.3 + 0.35 * pulse + shine * 0.4);
        }

        // Sparks fly off with every beat, small hearts float up.
        for (let i = 0; i < 70; i++) {
          const life = 3 + 3 * hash2(i, 1), k = ((t + life * hash2(i, 2)) % life) / life, a = hash2(i, 3) * Math.PI * 2;
          const x = cx + Math.cos(a) * size * mix(0.7, 1.7, k), y = cy + Math.sin(a) * size * 0.8 - k * h * 0.28;
          if (t < 3) continue;
          plot(grid, x, y, 1, i % 4 ? '·' : '♥', lit(c, 0.9 * Math.sin(k * Math.PI), 0.25), i % 4 ? 0 : 0.5 * Math.sin(k * Math.PI));
        }
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 4.2, fly: 1.1, color: lit(c, 1, 0.82), from: () => ({ x: cx, y: cy }) });
      },
    };
  },
};
