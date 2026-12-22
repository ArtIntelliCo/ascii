// A birthday cake with as many candles as you like. Tap to blow them out: they will light up again.

import { Grid } from '../engine/grid';
import { hash2, mulberry } from '../engine/random';
import { TAU, clamp, smooth, lit, blend, COLORS, TEXT, LOOK, placeGreeting, drawGreeting, orbit, plot, fine } from './kit';

const CREAM = [1, 0.93, 0.82], CHOCOLATE = [0.72, 0.4, 0.22], BERRY = [1, 0.3, 0.42], PLATE = [0.6, 0.68, 0.82];
const PINK = [1, 0.5, 0.66], MINT = [0.45, 0.9, 0.78];
const PARTY = Object.values(COLORS), DARK_FOR = 5;
// radius, bottom, height, when it lands
const TIERS = [[0.72, 0, 0.42, 0.3], [0.5, 0.42, 0.36, 0.9], [0.29, 0.78, 0.3, 1.5]], TOP = 1.08;

function bake() {
  const rnd = mulberry(7), points = [];
  const add = (x, y, z, nx, ny, nz, color, chars, born) => points.push({ x, y, z, nx, ny, nz, color, ch: chars[Math.floor(rnd() * chars.length)], born, rnd: rnd() });
  TIERS.forEach(([r, y0, h, born], tier) => {
    const base = [CHOCOLATE, PINK, MINT][tier];
    for (let i = 0; i < 14000 * r; i++) {
      const a = rnd() * TAU, up = rnd(), drip = 0.7 + 0.14 * Math.sin(a * 9 + tier) + 0.08 * Math.sin(a * 23);
      add(Math.cos(a) * r, y0 + up * h, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), up > drip ? CREAM : base, up > drip ? '%#@&' : 'xo%#=', born);
    }
    for (let i = 0; i < 6500 * r * r; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * r, sprinkle = rnd() < 0.05;
      add(Math.cos(a) * d, y0 + h, Math.sin(a) * d, 0, 1, 0, sprinkle ? PARTY[Math.floor(rnd() * 6)] : CREAM, sprinkle ? '*' : '~=+%', born);
    }
    const berries = Math.round(r * 26);
    for (let k = 0; k < berries; k++) for (let q = 0; q < 26; q++) {
      const a = (k / berries) * TAU, ny = 1 - (2 * (q + 0.5)) / 26, s = Math.sqrt(1 - ny * ny), nx = Math.cos(q * 2.4) * s, nz = Math.sin(q * 2.4) * s;
      add(Math.cos(a) * r * 0.97 + nx * 0.034, y0 + 0.02 + ny * 0.034, Math.sin(a) * r * 0.97 + nz * 0.034, nx, ny, nz, tier === 1 ? CREAM : BERRY, 'o@0', born + 0.2);
    }
  });
  for (let i = 0; i < 3200; i++) {
    const a = rnd() * TAU, d = 0.74 + 0.24 * Math.sqrt(rnd());
    add(Math.cos(a) * d, -0.01, Math.sin(a) * d, 0, 1, 0, PLATE, '-=~', 0);
  }
  return points;
}

/** Candles stand on the edges of the tiers, the first ones on top. */
function placeCandles(count) {
  const spots = [[0.2, TOP, 14], [0.4, 0.78, 26], [0.61, 0.42, 60]], candles = [];
  let left = count;
  for (const [r, y, room] of spots) {
    const n = Math.min(left, room);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r, d = n === 1 ? 0 : r;
      candles.push({ x: Math.cos(a) * d, y, z: Math.sin(a) * d, color: PARTY[candles.length % 6] });
    }
    left -= n;
  }
  return candles;
}

let cake;
export default {
  name: 'cake',
  params: { text: TEXT, candles: { type: 'int', min: 1, max: 100, default: 7 }, look: LOOK },
  intro: 10,
  poster: 10,

  create(params, viewport) {
    cake ??= bake();
    const candles = placeCandles(Number(params.candles ?? 7));
    let v, grid, greeting, blown = -Infinity;
    const resize = (next) => {
      v = next;
      grid = new Grid(fine(v, 0.62), params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 0.16);
    };
    resize(viewport);

    const confetti = (since, x0, y0, reach) => {
      if (since < 0 || since > 5) return;
      for (let i = 0; i < 150; i++) {
        const a = -Math.PI / 2 + (hash2(i, 1) - 0.5) * 2.6, d = reach * (0.4 + hash2(i, 2)) * (1 - Math.exp(-since * 2.4));
        const x = x0 + Math.cos(a) * d + Math.sin(since * 3 + i) * 6, y = y0 + Math.sin(a) * d + 46 * since * since;
        plot(grid, x, y, 50, '*+~"o'[(i + Math.floor(since * 8)) % 5], lit(PARTY[i % 6], 1 - since / 6), 0.25 * (1 - since / 5));
      }
    };

    return {
      resize,
      tap(_x, _y, t) { if (t > 4.5 && t - blown > DARK_FOR) blown = t; },
      draw(t, out) {
        grid.clear();
        const { w, h } = greeting.stage, scale = Math.min(w * 0.45, h * 0.44), y0 = h * 0.5 + scale * 0.62;
        const see = orbit({ angle: t * 0.35, tilt: 0.2, distance: 4, scale, x: w / 2, y: y0 });
        const ct = Math.cos(t * 0.35), st = Math.sin(t * 0.35);
        const out0 = t - blown, off = out0 >= 0 && out0 < DARK_FOR, relit = off ? 0 : smooth(DARK_FOR, DARK_FOR + 1, out0);

        let burning = 0;
        candles.forEach((c, i) => {
          const born = 2.3 + (i / candles.length) * 1.4, flame = born + 1.4;
          if (t < born) return;
          const drop = (1 - smooth(born, born + 0.4, t)) * 0.5;
          for (let k = 0; k < 26; k++) {
            const p = see(c.x + 0.012 * Math.cos(k), c.y + drop + (k / 26) * 0.17, c.z + 0.012 * Math.sin(k));
            plot(grid, p.x, p.y, p.z + 0.02, k % 6 < 3 ? '|' : '/', k % 6 < 3 ? c.color : CREAM);
          }
          if (t < flame) return;
          const wick = see(c.x, c.y + 0.2, c.z), x = wick.x, y = wick.y, z = wick.z;
          if (off) { // a thread of smoke
            for (let k = 0; k < 6; k++) if (out0 < 2.5) plot(grid, x + Math.sin(k + t * 3 + i) * 4, y - k * grid.cellH * 0.8 - out0 * 14, z + 0.03, k % 2 ? ')' : '(', lit([0.6, 0.63, 0.7], 0.7 - out0 * 0.27));
            return;
          }
          const alive = Math.min(smooth(flame, flame + 0.3, t), relit), flicker = 0.75 + 0.25 * Math.sin(t * 11 + i * 2.1) * Math.sin(t * 7.3 + i);
          if (alive <= 0.02) return;
          burning += alive / candles.length;
          plot(grid, x, y, z + 0.06, '*', lit([1, 0.8, 0.35], alive), alive * flicker);
          plot(grid, x + Math.sin(t * 6 + i) * 1.5, y - grid.cellH, z + 0.06, flicker > 0.75 ? '^' : "'", lit([1, 0.95, 0.65], alive), alive * flicker * 1.3);
        });

        // Candlelight makes the cake warmer.
        for (const p of cake) {
          if (t < p.born) continue;
          const fall = (1 - smooth(p.born, p.born + 0.55, t)) * 1.3, s = see(p.x, p.y + fall, p.z);
          const facing = (p.nx * ct - p.nz * st) * -0.5 + p.ny * 0.55 + (p.nx * st + p.nz * ct) * 0.66;
          const light = clamp(0.42 + 0.62 * Math.max(0, facing) + 0.14 * (p.rnd - 0.5) + burning * (0.1 + 0.2 * clamp(p.y)));
          plot(grid, s.x, s.y, s.z, p.ch, lit(blend(p.color, [1, 0.7, 0.35], burning * 0.14), light));
        }
        for (let i = 0; i < 60; i++) plot(grid, hash2(i, 70) * v.width, hash2(i, 71) * h, -100, '.', lit([0.7, 0.75, 1], 0.2 + 0.2 * Math.sin(t + i)));

        confetti(t - 5.6, w / 2, h * 0.42, Math.min(w, h) * 0.75);
        confetti(out0, w / 2, h * 0.3, Math.min(w, h) * 0.75);
        grid.mend();
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 5.8, fly: 1.5, from: (i, n) => ({ x: w * (0.1 + 0.8 * hash2(i, n)), y: h * 0.15 * hash2(n, i) }) });
      },
    };
  },
};
