// Cherry blossom by a lake on a bright spring day. A little train runs along the far shore; then the sun goes down.

import { Grid } from '../engine/grid';
import { hash2, mulberry } from '../engine/random';
import { TAU, mix, clamp, smooth, noise, lit, blend, TEXT, LOOK, placeGreeting, drawGreeting, plot, fine, clouds, paint } from './kit';

const NOON = [0.13, 0.47, 0.93], HAZE = [0.6, 0.87, 1], WATER = [0.08, 0.42, 0.74], GRASS = [0.42, 0.74, 0.24], CLOUD = [1, 0.98, 0.97];
const DUSK = [0.36, 0.24, 0.72], ROSE = [0.95, 0.4, 0.5], AMBER = [1, 0.7, 0.4], BARK = [0.42, 0.26, 0.24], PINKS = [[1, 0.62, 0.76], [1, 0.76, 0.85], [0.95, 0.45, 0.63], [1, 0.9, 0.94]];
const CYCLE = 14, DAY = 30;

/** A tree that leans in from the left: branches first, then clusters of blossom along them. Units: 1 = the shorter side. */
function growTree() {
  const rnd = mulberry(33), wood = [], bloom = [];
  const branch = (x, y, a, length, thick, depth) => {
    const steps = Math.ceil(length / 0.008);
    for (let i = 0; i < steps; i++) {
      a += (rnd() - 0.5) * 0.09; x += Math.cos(a) * 0.008; y += Math.sin(a) * 0.008;
      const w = thick * (1 - (i / steps) * 0.55);
      for (let q = -w; q <= w; q += 0.007) wood.push({ x: x - Math.sin(a) * q, y: y + Math.cos(a) * q, side: q / (w || 1), born: 0.2 + (4 - depth) * 0.35 + (i / steps) * 0.4, rnd: rnd() });
      if (depth < 3 && i % 5 === 0) for (let k = 0; k < 34; k++) {
        const r = 0.082 * Math.sqrt(rnd()), th = rnd() * TAU;
        bloom.push({ x: x + Math.cos(th) * r * 1.2, y: y + Math.sin(th) * r, up: Math.sin(th) * r / 0.075, born: 1.3 + rnd() * 1.8, rnd: rnd(), tone: PINKS[Math.floor(rnd() * 4)] });
      }
    }
    if (depth) for (const turn of depth === 4 ? [-0.95, -0.35, 0.3] : [-0.55, 0.5]) branch(x, y, a + turn + (rnd() - 0.5) * 0.3, length * (0.6 + 0.18 * rnd()), thick * 0.52, depth - 1);
  };
  branch(-0.42, -0.62, 1.3, 0.5, 0.036, 4);
  return { wood, bloom };
}

let tree;
export default {
  name: 'sakura',
  params: { text: TEXT, look: LOOK },
  intro: 8,
  poster: 5.4,

  create(params, viewport) {
    tree ??= growTree();
    let v, grid, greeting, shore;
    const resize = (next) => {
      v = next;
      grid = new Grid(fine(v, 0.62), params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 'below');
      shore = Math.round((v.height * 0.62) / grid.cellH);
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const { cols, rows, cellW, cellH } = grid, short = Math.min(v.width, v.height * 0.85), fade = smooth(-0.8, 1.6, t);
        const evening = smooth(8, 13, t % DAY) - smooth(24, 29.5, t % DAY); // 0 — noon, 1 — sunset
        const tone = (c) => blend(c, [c[0] * 0.86 + 0.08, c[1] * 0.56 + 0.03, c[2] * 0.6 + 0.08], evening);
        const bank = (x) => v.height * 0.83 - 0.035 * short * Math.sin((x / v.width) * 3.4 + 0.5) - 0.006 * short * hash2(Math.floor(x / cellW), 3);
        const sun = { x: v.width * 0.74, y: v.height * 0.52, r: short * 0.11 };
        /** The far view at a point: sky, sun, a snowy mountain. The lake repeats it. */
        const far = (x, y, col, row) => {
          const up = y / (shore * cellH), n = hash2(col, row), d = Math.hypot(x - sun.x, y - sun.y) / sun.r;
          const slope = Math.abs(x - v.width * 0.42) / short, peak = 0.52 + slope * 0.72 + 0.02 * noise(hash2, x / 14, 1);
          const hill = 0.9 - 0.07 * noise(hash2, x / 46, 4) - 0.03 * noise(hash2, x / 12, 9);
          if (up > hill) return [tone(lit([0.2, 0.5, 0.33], 0.7 + 0.5 * noise(hash2, x / 9, y / 7))), 0];
          if (up > peak) {
            const ridge = noise(hash2, x / 16 + y / 30, y / 60), sunny = x > v.width * 0.42 + (ridge - 0.5) * 60 ? 1 : 0.74;
            const snow = smooth(0.02, -0.03, up - peak - 0.13 - 0.1 * ridge);
            return [blend(tone(lit(blend([0.35, 0.47, 0.72], [1, 0.97, 1], snow), sunny * (0.9 + 0.1 * n))), blend(HAZE, ROSE, evening), smooth(peak, 1.05, up) * 0.55), 0];
          }
          const glow = Math.exp(-Math.max(0, d - 1) * 0.55) * evening;
          if (d < 1 && evening > 0.15) return [lit([1, 0.86, 0.5], evening, (1 - d) * 0.5), 0.5 * evening];
          const cloud = smooth(0.42, 0.66, clouds(hash2, x / 90 + t * 0.03, y / 44) + 0.14 * (up - 0.4)), under = clouds(hash2, x / 90 + t * 0.03, y / 44 + 0.25);
          const air = blend(blend(NOON, HAZE, clamp(up * 1.25)), up < 0.5 ? blend(DUSK, ROSE, up * 2) : blend(ROSE, AMBER, up * 2 - 1), evening);
          const puff = blend(lit(CLOUD, 1.22 - 0.3 * smooth(0.4, 0.7, under)), blend(ROSE, AMBER, 0.5 + 0.4 * glow), evening * 0.8);
          return [blend(blend(air, puff, cloud * 0.9), [1, 0.86, 0.5], glow * 0.7), glow * 0.12];
        };
        // The train: three carriages with lit windows.
        const length = short * 1.05, pass = (t + 1) % CYCLE, front = mix(-0.05, 1.05, (pass - 2) / 7) * (v.width + length), deck = Math.max(6, Math.round((short * 0.1) / cellH));
        const train = (x, above) => {
          const s = front - x;
          if (s < 0 || s > length || above < 0 || above >= deck) return null;
          const q = (s / length) * 3 % 1;
          const h = above / (deck - 1), wall = (c, k = 1) => [tone(lit(c, k)), 0];
          if (q < 0.02 || q > 0.98) return above === 1 ? wall([0.25, 0.25, 0.3]) : null;
          if (above === 0) return wall([0.2, 0.2, 0.24], (s / short) % 0.09 < 0.045 ? 1.6 : 1);
          if (h > 0.9) return wall([0.8, 0.82, 0.86]);
          if (h > 0.42 && h < 0.8 && (q * 8) % 1 > 0.24) return [blend([0.45, 0.72, 0.9], [1, 0.86, 0.45], evening), 0.6 * evening];
          return h < 0.32 ? wall([0.86, 0.2, 0.22]) : h < 0.4 ? wall([1, 0.85, 0.5]) : wall([0.97, 0.93, 0.84]);
        };
        for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
          const x = (col + 0.5) * cellW, y = (row + 0.5) * cellH;
          let hit;
          const edge = bank(x);
          if (y > edge) { // our own bank: grass in patches of sun
            const deep = (y - edge) / short, patch = smooth(0.35, 0.62, clouds(hash2, x / 70 + 0.05 * Math.sin(t * 0.6), y / 26)), blade = hash2(col, row);
            const petal = blade > 0.93 && t > 3;
            hit = [petal ? tone(PINKS[row % 4]) : tone(lit(blend(GRASS, [0.85, 0.9, 0.35], patch * 0.5), (0.34 + 0.75 * patch) * (0.75 + 0.4 * blade) * (1 - deep * 0.5))), 0];
          } else if (row < shore) {
            const above = shore - 2 - row;
            hit = train(x, above) ?? (row === shore - 1 ? [tone([0.55, 0.5, 0.46]), 0] : far(x, y, col, row));
          } else { // the lake: what stands behind it, upside down, and sparks of the sun
            const deep = row - shore, wave = Math.round(Math.sin(row * 1.7 + t * 1.6) * (0.6 + deep * 0.12)), from = shore - 1 - Math.round(deep * 1.5);
            const seen = train(x + wave * cellW, deep - 1) ?? (from >= 0 ? far(x + wave * cellW, from * cellH, col + wave, from) : [HAZE, 0]);
            const line = noise(hash2, x / 34 + t * 0.4, row * 0.9), spark = hash2(col + Math.floor(t * 4) * 7, row) > 0.985 - 0.05 * Math.exp(-(((x - sun.x) / sun.r) ** 2)) ? 0.8 : 0;
            hit = [lit(blend(blend(seen[0], blend(WATER, [0.42, 0.24, 0.5], evening), 0.42), [1, 0.95, 0.85], spark), 0.72 + 0.4 * line), seen[1] * 0.4 + spark * 0.3];
          }
          paint(grid, col, row, 0, lit(hit[0], fade), hit[1] * fade);
        }

        // The tree sways a little: the higher, the more.
        const ox = v.width / 2, oy = v.height * 0.5, k = short * 0.98, sway = (y) => 0.012 * Math.sin(t * 0.8) * (y + 0.6) ** 2;
        const left = Math.min(0, short / 2 - v.width / 2) * 0.55;
        for (const p of tree.wood) if (t > p.born) plot(grid, ox + left + (p.x + sway(p.y)) * k, oy - p.y * k, 20, p.side < -0.3 ? '#' : p.rnd > 0.5 ? '%' : '|', tone(lit(BARK, 0.6 + 0.6 * Math.max(0, p.side) + 0.2 * p.rnd)));
        for (const p of tree.bloom) {
          if (t < p.born) continue;
          const fresh = 1 - smooth(p.born, p.born + 0.5, t), light = 0.84 + 0.34 * p.up + 0.2 * p.rnd + fresh * 0.4;
          plot(grid, ox + left + (p.x + sway(p.y) + 0.003 * Math.sin(t * 2 + p.rnd * 20)) * k, oy - p.y * k, 21 + p.rnd, p.rnd > 0.75 ? '@' : p.rnd > 0.45 ? '&' : p.rnd > 0.2 ? '%' : '*', tone(lit(p.tone, light, fresh * 0.5)), 0.05);
        }
        // Petals on the wind, a gust behind the train.
        const gust = Math.exp(-((pass - 6) ** 2) / 6);
        for (let i = 0; i < 110; i++) {
          const speed = 0.05 + 0.05 * hash2(i, 1), q = (t * speed + hash2(i, 2)) % 1;
          const x = ((hash2(i, 3) + q * 0.5 + 0.1 * gust * q) % 1) * v.width + Math.sin(t * 1.4 + i) * 9, y = (q * 1.1 - 0.05) * v.height;
          if (t > 2 + hash2(i, 4) * 2) plot(grid, x, y, 40, Math.sin(t * 3 + i) > 0 ? ',' : '*', lit(PINKS[i % 4], 0.95));
        }
        grid.mend();
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 4.6, span: 1.8, fly: 1.5, color: [1, 0.92, 0.94], from: (i, n) => ({ x: ox + left + (hash2(i, n) - 0.5) * k * 0.8, y: v.height * (0.15 + 0.25 * hash2(n, i)) }) });
      },
    };
  },
};
