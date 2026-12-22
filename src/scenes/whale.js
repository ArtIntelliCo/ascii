// A whale made of stars swims slowly through the deep.

import { Grid } from '../engine/grid';
import { hash2, mulberry } from '../engine/random';
import { TAU, clamp, mix, smooth, lit, blend, noise, COLORS, TEXT, LOOK, color, placeGreeting, drawGreeting, orbit, plot } from './kit';

/** Half-thickness of the body from the nose (s = 0) to the tail (s = 1). */
const back = (s) => 0.25 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.62)), 0.75) * (1 - 0.25 * s) + 0.022;
const belly = (s) => 0.24 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.5)), 0.8) + 0.02;

function build() {
  const rnd = mulberry(5), points = [];
  const add = (x, y, z, nx, ny, nz, kind) => points.push({ x, y, z, nx, ny, nz, kind, rnd: rnd(), born: 0.3 + rnd() * 2.4, a: rnd(), b: rnd(), c: rnd() });
  for (let i = 0; i < 15000; i++) {
    const s = rnd(), a = rnd() * TAU, up = Math.sin(a), side = Math.cos(a), r = up > 0 ? back(s) : belly(s), wide = (back(s) + belly(s)) * 0.5;
    const grooves = up < -0.15 && s < 0.52 && s > 0.03;
    add(0.95 - 1.75 * s, up * r - 0.05 * s, side * wide, 0, up, side, grooves ? 1 : 0);
  }
  for (const m of [-1, 1]) { // long flippers and tail flukes
    for (let i = 0; i < 1500; i++) {
      const u = rnd(), w = (rnd() - 0.5) * 0.17 * Math.sin(Math.PI * (0.18 + 0.8 * u));
      add(0.42 - 0.3 * u + w, -0.13 - 0.2 * u, m * (0.18 + 0.42 * u), 0, 0.8, m * 0.5, 2);
    }
    for (let i = 0; i < 1500; i++) {
      const u = rnd(), w = rnd() * 0.2 * (1 - u) ** 0.6;
      add(-0.8 - 0.2 * u ** 1.3 - w * 0.5 + 0.06, -0.05, m * u * 0.42, 0, 1, 0, 3);
    }
  }
  for (let i = 0; i < 240; i++) { const u = rnd(); add(-0.28 - 0.16 * rnd() * (1 - u) - 0.09 * u, back(0.74) - 0.06 + 0.09 * u, 0, 0, 0.6, 0.8, 0); }
  return points;
}

let whale;
export default {
  name: 'whale',
  params: { text: TEXT, color: color('blue'), look: LOOK },
  intro: 7.5,
  poster: 7,

  create(params, viewport) {
    whale ??= build();
    const c = COLORS[params.color ?? 'blue'];
    let v, grid, greeting;
    const resize = (next) => {
      v = next;
      grid = new Grid({ ...v, cell: Math.max(4.8, v.cell * 0.78) }, params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 0.27);
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const { cols, rows, cellW, cellH } = grid, w = v.width, h = v.height, fade = smooth(-0.8, 2, t);
        // Shafts of light from the surface.
        for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
          const x = (col + 0.5) * cellW, y = (row + 0.5) * cellH, down = y / h, slant = (x - w * 0.35) / (0.35 + down) / Math.min(w, h);
          const ray = smooth(0.45, 0.9, noise(hash2, slant * 5 + t * 0.12, 3.3 + t * 0.05)) * (1 - down) ** 1.4;
          const light = (0.07 + 0.55 * ray + 0.16 * (1 - down) ** 2) * fade, n = hash2(col, row);
          if (light < 0.05 || n > 0.35 + light * 1.4) continue;
          grid.put(col, row, -20, light > 0.4 ? '+' : light > 0.2 ? ':' : '.', lit(blend([0.1, 0.4, 0.7], c, 0.45), light * 1.3));
        }
        const size = Math.min(w * 0.49, h * 0.62), cx = w / 2, cy = h * 0.45 - Math.sin(t * 0.5) * size * 0.05, spot = Math.floor(t * 3);
        const see = orbit({ angle: -0.42 + 0.22 * Math.sin(t * 0.24), tilt: 0.24 + 0.08 * Math.sin(t * 0.37), distance: 4, scale: size, x: cx, y: cy });
        for (const p of whale) {
          const k = smooth(p.born, p.born + 1.8, t);
          if (k <= 0) continue;
          // The wave runs from head to tail, the flippers beat slowly.
          const s = (0.95 - p.x) / 1.9, bend = 0.17 * s * s * Math.sin(t * 1.25 - s * 2.6), flap = p.kind === 2 ? 0.3 * (Math.abs(p.z) - 0.18) * Math.sin(t * 1.25 + 1) : 0;
          let x = p.x, y = p.y + bend + flap, z = p.z;
          if (k < 1) { x = mix((p.a - 0.5) * 3.4, x, k); y = mix((p.b - 0.5) * 2, y, k); z = mix((p.c - 0.5) * 2, z, k); }
          const q = see(x, y, z), top = Math.max(0, p.ny), wave = 0.5 + 0.5 * Math.sin(x * 16 + z * 11 + t * 2 + Math.sin(y * 20)); // light from the waves above
          const star = p.rnd > 0.965, groove = p.kind === 1 && Math.sin(Math.atan2(p.ny, p.nz) * 24) > 0.2;
          let light = 0.24 + 0.5 * top + 0.2 * top * wave + 0.12 * Math.max(0, p.nz) + (p.kind > 1 ? 0.12 : 0), tone = lit(c, 0.95, 0.08);
          if (p.kind === 1) { light = groove ? 0.5 : 0.8; tone = lit(c, 0.9, 0.62); }
          if (star) light = 0.7 + 0.5 * Math.sin(spot * 0 + t * 2.5 + p.rnd * 900);
          plot(grid, q.x, q.y, q.z + (star ? 0.02 : 0), star ? '*' : '.:-=+oX%#@'[Math.min(9, Math.floor(clamp(light) * 10))], star ? lit([1, 1, 1], light) : lit(tone, light + 0.12), star ? 0.7 * k : 0.06);
        }
        // The eye.
        if (t > 3.6) for (const [dx, dy, ch, tone] of [[0, 0, '@', [0.03, 0.04, 0.08]], [1, 0, '@', [0.03, 0.04, 0.08]], [0, -1, '-', [1, 1, 1]], [1, -1, '-', [1, 1, 1]], [2, 0, ')', [1, 1, 1]], [-1, 0, '(', [1, 1, 1]]]) {
          const q = see(0.6, -0.04 + 0.17 * 0.034 * Math.sin(t * 1.25 - 0.48), 0.24);
          plot(grid, q.x + dx * cellW, q.y + dy * cellH, 9, ch, tone);
        }
        for (let i = 0; i < 70; i++) { // bubbles
          const q = (hash2(i, 1) + t * (0.05 + 0.06 * hash2(i, 2))) % 1;
          plot(grid, hash2(i, 3) * w + Math.sin(t * 1.5 + i) * 7, (1 - q) * h, i % 4 ? -5 : 12, 'o.°'[i % 3], lit(blend(c, [1, 1, 1], 0.6), 0.65 * fade));
        }
        for (let i = 0; i < 26; i++) { // a school of small fish
          const lead = ((t * 0.05 + 0.3) % 1.5) * 1.4 - 0.4, x = (lead - (i % 7) * 0.028 - 0.02 * hash2(i, 9)) * w, y = h * (0.8 + 0.03 * (i % 5) + 0.012 * Math.sin(t * 2 + i));
          plot(grid, x, y, 10, '>', lit([1, 0.82, 0.45], 0.9)); plot(grid, x - cellW, y, 10, Math.sin(t * 9 + i) > 0 ? '=' : '-', lit([1, 0.7, 0.35], 0.75));
        }
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 4.2, fly: 1.5, color: lit(c, 1, 0.85), from: (i, n) => ({ x: greeting.letters[i].x + Math.sin(i * 2) * 20, y: h * (1.05 + 0.1 * hash2(i, n)) }) });
      },
    };
  },
};
