// Fireworks over a city by the river. The last big one writes your greeting.

import { Grid } from '../engine/grid';
import { hash2 } from '../engine/random';
import { TAU, clamp, smooth, lit, COLORS, TEXT, LOOK, placeGreeting, drawGreeting, plot } from './kit';

const PALETTE = Object.values(COLORS), EVERY = 0.62, RISE = 0.9, LIFE = 2.9, GREETING = 6.2;

export default {
  name: 'fireworks',
  params: { text: TEXT, look: LOOK },
  intro: 10,
  poster: 11.4,

  create(params, viewport) {
    let v, grid, greeting, shore;
    const resize = (next) => {
      v = next;
      grid = new Grid(v, params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 'below');
      shore = Math.floor(Math.min(v.height * 0.84, greeting.stage.h) / grid.cellH);
    };
    resize(viewport);

    /** Rocket number n: it rises, bursts, and its sparks slow down, sink and fade. */
    const rocket = (n, t) => {
      const age = t - n * EVERY - 0.2, r = (k) => hash2(n, k), size = Math.min(v.width, v.height * 0.8);
      const x = v.width * (0.12 + 0.76 * r(1)), top = v.height * (0.1 + 0.3 * r(2)), ground = shore * grid.cellH;
      const color = PALETTE[Math.floor(r(3) * PALETTE.length)], second = PALETTE[Math.floor(r(4) * PALETTE.length)];
      if (age < 0) return;
      if (age < RISE) {
        for (let i = 0; i < 7; i++) {
          const k = clamp(age / RISE - i * 0.025), y = ground + (top - ground) * (1 - (1 - k) ** 2);
          plot(grid, x + Math.sin(k * 9 + n) * 3, y, 2, i ? '|' : '^', lit([1, 0.85, 0.55], 1 - i / 8), i ? 0 : 1);
        }
        return;
      }
      const a = age - RISE, fade = 1 - a / (LIFE - RISE), kind = Math.floor(r(5) * 4), reach = size * (0.24 + 0.14 * r(6));
      if (fade <= 0) return;
      if (a < 0.12) for (let dx = -5; dx <= 5; dx++) for (let dy = -3; dy <= 3; dy++) if (Math.abs(dx) / 5 + Math.abs(dy) / 3 <= 1.05) plot(grid, x + dx * grid.cellW, top + dy * grid.cellH, 5, '@', [1, 1, 1], 1);
      const sparks = 170;
      for (let i = 0; i < sparks; i++) {
        // Directions: a sphere, a ring, a willow (slow and heavy) or a double sphere.
        const up = 1 - (2 * (i + 0.5)) / sparks, th = i * 2.39996 + n, flat = Math.sqrt(1 - up * up);
        const dx = kind === 1 ? Math.cos((i / sparks) * TAU) : Math.cos(th) * flat, dy = kind === 1 ? Math.sin((i / sparks) * TAU) * 0.45 : up;
        const inner = kind === 3 && i % 2 ? 0.5 : 1, tail = kind === 2 ? 16 : 11, speed = kind === 1 ? 1 : 0.62 + 0.38 * hash2(i, n);
        for (let k = 0; k < tail; k++) {
          const s = a - k * (0.03 + 0.05 * a);
          if (s < 0) break;
          const d = reach * inner * speed * (1 - Math.exp(-s * 2.6)), sink = (kind === 2 ? 62 : 26) * s * s;
          const light = Math.sqrt(fade) * (1 - k / tail) * (0.85 + 0.5 * hash2(i, Math.floor(t * 12)));
          if (light < 0.08) continue;
          plot(grid, x + dx * d, top + dy * d + sink, 3 + light, k === 0 ? '@' : k < 3 ? '*' : k < 7 ? '+' : ':', lit(inner < 1 ? second : color, 0.35 + light, a < 0.35 ? 0.6 : k < 2 ? 0.35 : 0), k ? light * 0.45 : light);
        }
      }
    };

    const city = (t, flash) => {
      for (let col = 0; col < grid.cols; col++) {
        const block = Math.floor(col / 7), tall = Math.floor((0.05 + 0.13 * hash2(block, 1)) * (v.height / grid.cellH)), gap = col % 7 === 6;
        for (let y = shore - (gap ? 1 : tall); y < shore; y++) {
          const window = !gap && y % 2 === 0 && hash2(col, y) > 0.55, on = hash2(col + 99, y + Math.floor(t / 7 + hash2(col, y) * 7)) > 0.45;
          grid.put(col, y, 10, window && on ? '#' : ':', window && on ? [0.95, 0.75, 0.35] : lit([0.3, 0.34, 0.5], 0.45 + flash * 0.6), 0);
        }
        // The river repeats the lights above it.
        for (let y = shore; y < grid.rows; y++) {
          if (hash2(col, y) > 0.42 || greeting.hides((col + 0.5) * grid.cellW, (y + 0.5) * grid.cellH)) continue;
          const shimmer = 0.5 + 0.5 * Math.sin(t * 2 + y * 1.7 + col * 0.35);
          grid.put(col, y, 1, shimmer > 0.6 ? '~' : '-', lit([0.35, 0.42, 0.7], 0.3 + 0.5 * shimmer + flash * 0.5), 0);
        }
      }
    };

    return {
      resize,
      draw(t, out) {
        grid.clear();
        for (let i = 0; i < 140; i++) {
          const x = hash2(i, 50) * v.width, y = hash2(i, 51) * shore * grid.cellH;
          plot(grid, x, y, 0, i % 5 ? '.' : '+', lit([0.8, 0.85, 1], 0.25 + 0.25 * Math.sin(t * 1.5 + i)));
        }
        const newest = Math.floor((t - 0.2) / EVERY);
        for (let n = Math.max(0, newest - 6); n <= newest; n++) rocket(n, t);
        const sinceBurst = ((t - 0.2 - RISE) % EVERY + EVERY) % EVERY;
        city(t, t > 1.1 ? 1 - smooth(0, EVERY, sinceBurst) : 0);
        grid.flush(out);
        const burst = { x: v.width / 2, y: v.height * 0.3 };
        drawGreeting(out, greeting, t, { start: GREETING, span: 0.5, fly: 1.5, color: [1, 0.93, 0.7], from: () => burst });
      },
    };
  },
};
