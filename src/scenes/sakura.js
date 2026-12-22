// Cherry blossom by a lake at sunset. A little train runs along the far shore.

import { Grid } from '../engine/grid';
import { hash2, mulberry } from '../engine/random';
import { TAU, clamp, mix, smooth, lit, blend, TEXT, LOOK, placeGreeting, drawGreeting, plot, fine, clouds } from './kit';

const DUSK = [0.36, 0.24, 0.72], ROSE = [0.95, 0.4, 0.5], AMBER = [1, 0.7, 0.4], BARK = [0.42, 0.26, 0.24], PINKS = [[1, 0.62, 0.76], [1, 0.76, 0.85], [0.95, 0.45, 0.63], [1, 0.9, 0.94]];
const CYCLE = 14;

/** A tree that leans in from the left: branches first, then clusters of blossom along them. Units: 1 = the shorter side. */
function growTree() {
  const rnd = mulberry(33), wood = [], bloom = [];
  const branch = (x, y, a, length, thick, depth) => {
    const steps = Math.ceil(length / 0.008);
    for (let i = 0; i < steps; i++) {
      a += (rnd() - 0.5) * 0.09; x += Math.cos(a) * 0.008; y += Math.sin(a) * 0.008;
      const w = thick * (1 - (i / steps) * 0.55);
      for (let q = -w; q <= w; q += 0.007) wood.push({ x: x - Math.sin(a) * q, y: y + Math.cos(a) * q, side: q / (w || 1), born: 0.2 + (4 - depth) * 0.35 + (i / steps) * 0.4, rnd: rnd() });
      if (depth < 3 && i % 5 === 0) for (let k = 0; k < 22; k++) {
        const r = 0.075 * Math.sqrt(rnd()), th = rnd() * TAU;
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
        const sun = { x: v.width * 0.74, y: v.height * 0.52, r: short * 0.11 };
        /** The far view at a point: sky, sun, a snowy mountain. The lake repeats it. */
        const far = (x, y, col, row) => {
          const up = y / (shore * cellH), n = hash2(col, row), d = Math.hypot(x - sun.x, y - sun.y) / sun.r;
          const slope = Math.abs(x - v.width * 0.42) / short, peak = 0.6 + slope * 0.8;
          if (up > peak + 0.02 * n && up > 0.42) {
            const snow = up < peak + 0.13 + 0.05 * Math.sin(x * 0.15) && slope < 0.3;
            return [snow ? '%' : ':', snow ? lit([1, 0.82, 0.88], 0.8 - 0.25 * n) : lit([0.36, 0.26, 0.55], 0.75 - 0.2 * n), 0];
          }
          if (d < 1) return ['@', lit([1, 0.72, 0.42], 1, (1 - d) * 0.5), 0.5];
          const cloud = smooth(0.46, 0.74, clouds(hash2, x / 120 + t * 0.03, y / 30));
          const c = blend(blend(DUSK, ROSE, clamp(up * 1.3)), AMBER, Math.max(cloud * 0.5, Math.exp(-(d - 1) * 0.9) * 0.8));
          return [cloud > 0.6 ? '+' : cloud > 0.25 ? '=' : '~', lit(c, 0.7 + 0.35 * cloud + 0.35 * Math.exp(-(d - 1))), 0];
        };
        // The train: three carriages with lit windows.
        const length = short * 1.05, pass = (t + 1) % CYCLE, front = mix(-0.05, 1.05, (pass - 2) / 7) * (v.width + length), deck = 5;
        const train = (x, above) => {
          const s = front - x;
          if (s < 0 || s > length || above < 0 || above >= deck) return null;
          const q = (s / length) * 3 % 1;
          if (q < 0.025 || q > 0.975) return above === 1 ? ['-', [0.3, 0.3, 0.4], 0] : null;
          if (above === deck - 1) return ['=', [0.75, 0.72, 0.78], 0];
          if (above === 0) return [(s / cellW) % 5 < 2 ? 'o' : '-', [0.45, 0.42, 0.5], 0];
          if (above >= 2 && above <= 3 && (q * 9) % 1 > 0.28) return ['#', [1, 0.88, 0.5], 0.5];
          return above === 1 ? ['=', [0.95, 0.35, 0.35], 0] : ['H', [0.92, 0.88, 0.82], 0];
        };
        for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
          const x = (col + 0.5) * cellW, y = (row + 0.5) * cellH;
          let hit;
          if (row < shore) {
            const above = shore - 2 - row;
            hit = train(x, above) ?? (row === shore - 1 ? ['T', [0.4, 0.28, 0.36], 0] : far(x, y, col, row));
          } else { // the lake
            const deep = row - shore, wave = Math.round(Math.sin(row * 1.7 + t * 1.6) * (0.6 + deep * 0.12)), from = shore - 1 - Math.round(deep * 1.5);
            const seen = train(x + wave * cellW, deep - 1) ?? (from >= 0 ? far(x + wave * cellW, from * cellH, col + wave, from) : null);
            const dim = 0.8 - 0.3 * (deep / (rows - shore));
            hit = seen ? [deep % 2 ? '~' : '-', lit(seen[1], dim * (0.75 + 0.35 * hash2((col + wave) >> 1, row))), seen[2] * 0.4] : ['~', lit(DUSK, 0.6), 0];
          }
          grid.put(col, row, 0, hit[0], lit(hit[1], fade), hit[2] * fade);
        }

        // The tree sways a little: the higher, the more.
        const ox = v.width / 2, oy = v.height * 0.5, k = short * 0.98, sway = (y) => 0.012 * Math.sin(t * 0.8) * (y + 0.6) ** 2;
        const left = Math.min(0, short / 2 - v.width / 2) * 0.55;
        for (const p of tree.wood) if (t > p.born) plot(grid, ox + left + (p.x + sway(p.y)) * k, oy - p.y * k, 20, p.side < -0.3 ? '#' : p.rnd > 0.5 ? '%' : '|', lit(BARK, 0.55 + 0.5 * Math.max(0, p.side) + 0.15 * p.rnd));
        for (const p of tree.bloom) {
          if (t < p.born) continue;
          const fresh = 1 - smooth(p.born, p.born + 0.5, t), light = 0.8 + 0.3 * p.up + 0.2 * p.rnd + fresh * 0.4;
          plot(grid, ox + left + (p.x + sway(p.y) + 0.003 * Math.sin(t * 2 + p.rnd * 20)) * k, oy - p.y * k, 21 + p.rnd, p.rnd > 0.75 ? '@' : p.rnd > 0.45 ? '&' : p.rnd > 0.2 ? '%' : '*', lit(p.tone, light, fresh * 0.5), 0.12);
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
