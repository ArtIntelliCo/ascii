// Santa raises a bottle to you, in the spirit of old Christmas posters.
// Everybody here is modelled from soft balls, like clay: each knows its place, size, tilt and colour.

import { Grid } from '../engine/grid';
import { hash2 } from '../engine/random';
import { TAU, clamp, mix, smooth, lit, blend, noise, TEXT, LOOK, placeGreeting, drawGreeting, plot } from './kit';

const RED = [0.95, 0.14, 0.17], FUR = [1, 0.96, 0.88], SKIN = [1, 0.7, 0.52], BLUSH = [1, 0.42, 0.36], DARK = [0.16, 0.08, 0.07];
const GREEN = [0.12, 0.62, 0.36], GOLD = [1, 0.76, 0.28], CREAM = [0.98, 0.84, 0.58], BLUE = [0.36, 0.62, 1];
const PINK = [1, 0.48, 0.52], HAIR = [0.95, 0.7, 0.32], COLA = [0.42, 0.2, 0.12], GLASS = [0.45, 0.8, 0.62];
const RAMP = '.:-=+*oX%#@';

/** Everything in the picture at the moment t. x goes right, y up, z towards you; the picture is about 2 units tall. */
function pose(t) {
  const parts = [];
  const ball = (x, y, z, rx, ry, color, tilt = 0, rz = Math.min(rx, ry), extra = {}) => parts.push({ kind: 'ball', x, y, z, rx, ry, rz, color, tilt, ...extra });
  const tube = (x, y, z, rx, ry, color, extra = {}) => parts.push({ kind: 'tube', x, y, z, rx, ry, rz: rx, color, tilt: 0, ...extra });
  const box = (x, y, z, rx, ry, color, ribbon) => parts.push({ kind: 'box', x, y, z, rx, ry, rz: 0.05, color, tilt: 0, ribbon });
  /** A sausage: balls strung from one point to another. */
  const limb = (a, b, ra, rb, n, color, extra) => {
    for (let i = 0; i <= n; i++) { const k = i / n, r = mix(ra, rb, k); ball(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k), r, r, color, 0, r, extra); }
  };
  /** Moves and scales everything added since `from`. */
  const place = (from, x, y, z, k, turn = 0) => {
    for (let i = from; i < parts.length; i++) {
      const p = parts[i];
      p.x = x + (p.x + turn * p.z) * k; p.y = y + p.y * k; p.z = z + p.z * k; p.rx *= k; p.ry *= k; p.rz *= k;
    }
  };

  const chuckle = Math.max(0, Math.sin(t * 0.8 - 1)) ** 6, down = (1 - smooth(0.3, 2.4, t)) * -2.2 + chuckle * 0.014 * Math.sin(t * 17);
  const toast = smooth(2.4, 3.8, t), breath = 0.012 * Math.sin(t * 1.7);

  // Coat: broad shoulders, one arm folded in front.
  ball(0.34, -0.5 + down, -0.1, 0.78 + breath, 0.5 + breath, RED, -0.12, 0.4);
  ball(0.82, -0.32 + down, 0, 0.3, 0.34, RED, 0.5, 0.3);
  limb([0.95, -0.5 + down, 0.2], [0.1, -0.62 + down, 0.42], 0.24, 0.17, 12, RED);

  // The raised arm, the hand and a plain bottle of fizzy drink.
  const hx = -0.64, hy = mix(-0.25, 0.32, toast) + down + 0.02 * Math.sin(t * 1.3) * toast;
  limb([-0.2, -0.45 + down, 0.05], [-0.66, -0.5 + down, 0.2], 0.24, 0.2, 6, RED);
  limb([-0.66, -0.5 + down, 0.2], [hx, hy - 0.36, 0.34], 0.2, 0.15, 6, RED);
  limb([hx - 0.1, hy - 0.27, 0.42], [hx + 0.1, hy - 0.27, 0.42], 0.11, 0.11, 4, FUR, { fur: 1 });
  limb([hx, hy - 0.2, 0.4], [hx - 0.02, hy - 0.05, 0.42], 0.085, 0.11, 3, SKIN);
  const bx = hx + 0.03;
  tube(bx, hy + 0.04, 0.5, 0.088, 0.17, COLA, { fizz: 1 });
  ball(bx, hy + 0.21, 0.5, 0.088, 0.1, COLA, 0, 0.088);
  tube(bx, hy + 0.33, 0.5, 0.036, 0.1, GLASS);
  tube(bx, hy + 0.435, 0.5, 0.044, 0.02, GOLD);
  ball(bx - 0.045, hy + 0.13, 0.6, 0.012, 0.09, [0.85, 1, 0.95], 0, 0.01, { flat: 1 }); // a gleam on the glass
  for (let i = 0; i < 4; i++) ball(bx + 0.005 + 0.012 * i, hy - 0.1 + i * 0.062, 0.6, 0.095 - i * 0.004, 0.03, SKIN, -0.12, 0.05);
  ball(bx - 0.105, hy + 0.06, 0.56, 0.036, 0.11, SKIN, -0.15);

  // The head, turned towards the bottle, eyes on you.
  const head = parts.length;
  ball(0.05, 0.1, -0.12, 0.33, 0.32, FUR, -0.4, 0.22, { fur: 1 });
  ball(0, 0, 0, 0.27, 0.32, SKIN, 0, 0.27);
  ball(0.29, -0.01, 0.0, 0.045, 0.075, SKIN, -0.2, 0.04);
  for (let i = 0; i < 9; i++) { // waves of hair, swept to the right
    const a = 2.45 - i * 0.3, big = 1 + 0.35 * Math.sin(i * 1.9);
    ball(Math.cos(a) * 0.27 + 0.05, 0.13 + Math.sin(a) * 0.25, 0.06 - 0.012 * i, 0.13 * big, 0.07 * big, FUR, a - 2.2, 0.08, { fur: 1 });
  }
  for (let i = 0; i < 5; i++) ball(0.32 + 0.04 * Math.sin(i * 2.4), 0.06 - i * 0.085, -0.03, 0.1, 0.065, FUR, 0.6 - i * 0.2, 0.07, { fur: 1 });
  const wink = smooth(5.2, 5.35, t % 9) - smooth(5.9, 6.05, t % 9), blink = Math.exp(-(((t % 3.7) - 3) ** 2) / 0.004);
  for (const s of [-1, 1]) {
    const shut = Math.max(blink, s === 1 ? wink : 0), open = 0.03 * (1 - shut) + 0.007;
    ball(s * 0.115, 0.062, 0.235, 0.066, 0.05, [0.86, 0.48, 0.36], 0, 0.02); // the hollow of the eye
    ball(s * 0.115, 0.06, 0.255, 0.05, open, shut > 0.6 ? DARK : [1, 1, 1], 0, 0.01, { flat: 1 });
    if (shut < 0.6) ball(s * 0.115 - 0.004, 0.06, 0.27, 0.023, Math.min(0.028, open), [0.1, 0.16, 0.26], 0, 0.01, { flat: 1 });
    ball(s * 0.12, 0.135 + s * 0.012, 0.26, 0.085, 0.026, FUR, s * -0.22, 0.03, { shine: 1 });
    ball(s * 0.165, -0.05, 0.19, 0.085, 0.066, BLUSH, s * 0.2, 0.06);
    ball(s * 0.1, -0.135, 0.3, 0.135, 0.05, FUR, s * -0.4, 0.05, { shine: 1 });
    ball(s * 0.215, -0.16, 0.27, 0.07, 0.036, FUR, s * 0.45, 0.04, { shine: 1 });
  }
  ball(0, 0.01, 0.27, 0.036, 0.07, SKIN, 0, 0.05);
  ball(0, -0.042, 0.31, 0.062, 0.05, [1, 0.42, 0.35], 0, 0.055);
  ball(0, -0.2, 0.31, 0.085, 0.036 + 0.02 * chuckle, [0.45, 0.04, 0.06], 0, 0.02, { flat: 1 });
  ball(0, -0.243, 0.32, 0.065, 0.017, [0.95, 0.4, 0.36], 0, 0.02);
  ball(0.02, -0.36, 0.06, 0.3, 0.25, FUR, 0, 0.22, { fur: 1 });
  for (let i = 0; i < 12; i++) { // curls along the edge of the beard
    const a = Math.PI * (0.98 + 1.02 * (i / 11));
    ball(0.02 + Math.cos(a) * 0.3, -0.33 + Math.sin(a) * (0.25 + 0.008 * Math.sin(t * 1.5 + i)), 0.1, 0.1, 0.07, FUR, a + 0.9, 0.08, { fur: 1 });
  }
  place(head, 0.29, 0.42 + down + 0.01 * Math.sin(t * 0.9), 0.55, 1.36, -0.3 + 0.12 * Math.sin(t * 0.55));

  // Children by the presents.
  const up = (delay) => (1 - smooth(delay, delay + 0.9, t)) * -1.2;
  const girl = parts.length, look = 0.01 * Math.sin(t * 2);
  for (const s of [-1, 1]) limb([s * 0.045, -0.36, 0], [s * 0.04, -0.14, 0], 0.045, 0.055, 4, PINK);
  limb([0, -0.14, 0], [0, 0.04, 0], 0.1, 0.075, 4, PINK);
  ball(0, 0.17, 0, 0.085, 0.095, SKIN, 0, 0.08);
  ball(-0.03, 0.2, -0.03, 0.105, 0.1, HAIR); ball(-0.09, 0.11, -0.02, 0.045, 0.07, HAIR); ball(0.0, 0.255, 0.05, 0.08, 0.035, HAIR);
  for (const x of [0.015, 0.06]) ball(x, 0.18 + look, 0.085, 0.011, 0.014, DARK, 0, 0.01, { flat: 1 });
  ball(0.04, 0.125 + look, 0.085, 0.022, 0.01, RED, 0, 0.01, { flat: 1 });
  ball(0.0, -0.06, 0.13, 0.075, 0.06, BLUE); ball(0.0, 0.025, 0.14, 0.04, 0.042, SKIN); ball(0.0, 0.05, 0.12, 0.05, 0.035, [0.6, 0.8, 1]); // her doll
  limb([-0.09, 0, 0.05], [0.03, -0.03, 0.19], 0.035, 0.028, 4, PINK); limb([0.09, 0, 0.05], [0.0, -0.05, 0.19], 0.035, 0.028, 4, PINK);
  place(girl, -0.6, -0.72 + up(1.8), 0.9, 1);

  const boy = parts.length, reach = 0.012 * Math.sin(t * 2.3);
  limb([-0.13, -0.33, 0], [-0.15, -0.13, 0], 0.05, 0.075, 4, CREAM); limb([0.02, -0.34, 0.04], [-0.1, -0.15, 0.04], 0.045, 0.075, 4, CREAM);
  limb([-0.13, -0.11, 0], [0.05, 0.03, 0], 0.1, 0.08, 5, CREAM);
  ball(0.13, 0.12, 0.03, 0.08, 0.085, SKIN, 0, 0.075);
  ball(0.1, 0.155, 0.0, 0.095, 0.085, HAIR); ball(0.14, 0.195, 0.06, 0.07, 0.03, HAIR, -0.2);
  ball(0.175, 0.115, 0.1, 0.01, 0.014, DARK, 0, 0.01, { flat: 1 });
  limb([0.05, 0.02, 0.08], [0.24, -0.09 + reach, 0.13], 0.04, 0.03, 6, CREAM); ball(0.27, -0.1 + reach, 0.14, 0.03, 0.026, SKIN);
  place(boy, -0.12, -0.74 + up(2.1), 0.95, 1);

  const gifts = [[-0.9, -0.99, 0.13, 0.11, GREEN, FUR], [-0.36, -1.0, 0.1, 0.09, FUR, RED], [0.27, -0.99, 0.16, 0.11, FUR, RED], [0.25, -0.815, 0.1, 0.06, PINK, BLUE], [0.53, -1.02, 0.11, 0.08, GOLD, FUR]];
  gifts.forEach(([x, y, rx, ry, color, ribbon], i) => {
    const under = up(1.5 + i * 0.15), z = i === 1 ? 0.85 : 1.02;
    box(x, y + under, z, rx, ry, color, ribbon);
    for (const s of [-1, 1]) ball(x + s * 0.035, y + under + ry + 0.018, z + 0.03, 0.04, 0.022, ribbon, s * 0.5, 0.02);
  });
  // A toy train rolls out from the right.
  const tx = mix(1.5, 0.84, smooth(3, 5.5, t)) + 0.05 * Math.sin(t * 0.5), ty = -1.02;
  box(tx + 0.06, ty + 0.045, 1.1, 0.06, 0.08, RED, RED); tube(tx - 0.06, ty + 0.01, 1.1, 0.08, 0.045, BLUE); tube(tx - 0.1, ty + 0.08, 1.1, 0.018, 0.035, GOLD);
  for (const x of [-0.1, -0.02, 0.07]) ball(tx + x, ty - 0.055, 1.2, 0.032, 0.032, GOLD);
  return { parts, mouth: { x: bx, y: hy + 0.47 } };
}

export default {
  name: 'santa',
  params: { text: TEXT, look: LOOK },
  intro: 7,
  poster: 7,

  create(params, viewport) {
    let v, grid, greeting;
    const resize = (next) => {
      v = next;
      grid = new Grid({ ...v, cell: Math.max(4.5, v.cell * 0.72) }, params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v);
    };
    resize(viewport);

    const paint = (p, cx, cy, size, bubbles) => {
      const reach = p.kind === 'ball' ? Math.max(p.rx, p.ry) : Math.max(p.rx, p.ry) * 1.02, { cellW, cellH } = grid;
      const x0 = Math.max(0, Math.floor((cx + (p.x - reach) * size) / cellW)), x1 = Math.min(grid.cols - 1, Math.ceil((cx + (p.x + reach) * size) / cellW));
      const y0 = Math.max(0, Math.floor((cy - (p.y + reach) * size) / cellH)), y1 = Math.min(grid.rows - 1, Math.ceil((cy - (p.y - reach) * size) / cellH));
      const ct = Math.cos(p.tilt), st = Math.sin(p.tilt);
      for (let row = y0; row <= y1; row++) for (let col = x0; col <= x1; col++) {
        const sx = (col + 0.5) * cellW, sy = (row + 0.5) * cellH;
        if (greeting.hides(sx, sy)) continue;
        const dx = (sx - cx) / size - p.x, dy = (cy - sy) / size - p.y;
        const a = (dx * ct + dy * st) / p.rx, b = (dy * ct - dx * st) / p.ry;
        let nx, ny, nz, color = p.color;
        if (p.kind === 'ball') {
          const d = a * a + b * b;
          if (d > 1) continue;
          nz = Math.sqrt(1 - d);
          const ux = a / p.rx, uy = b / p.ry, uz = nz / p.rz, n = Math.hypot(ux, uy, uz) || 1;
          nx = (ux * ct - uy * st) / n; ny = (ux * st + uy * ct) / n;
          const z = p.z + p.rz * nz;
          nz = uz / n;
          shade(p, col, row, z, nx, ny, nz, color, dx, dy);
          continue;
        }
        if (Math.abs(a) > 1 || Math.abs(b) > 1) continue;
        if (p.kind === 'tube') {
          nx = a; ny = 0.1; nz = Math.sqrt(1 - a * a);
          if (p.fizz && hash2(col, row + Math.floor(bubbles)) > 0.93) color = CREAM;
          shade(p, col, row, p.z + p.rz * nz, nx, ny, nz, color, dx, dy);
        } else {
          if (Math.abs(a) < 0.16 || Math.abs(b) < 0.13) color = p.ribbon;
          shade(p, col, row, p.z, -0.2 - a * 0.25, 0.3 + b * 0.35, 0.8, color, dx, dy);
        }
      }
    };
    /** Warm light from the upper left, a cool green reflection from the right. */
    const shade = (p, col, row, z, nx, ny, nz, color, dx, dy) => {
      let light = p.flat ? 0.95 : 0.26 + 0.78 * Math.max(0, -nx * 0.45 + ny * 0.5 + nz * 0.68);
      if (p.fur) light = light * 0.92 + 0.5 * (noise(hash2, (p.x + dx) * 26 + Math.sin((p.y + dy) * 17) * 2.2, (p.y + dy) * 9) - 0.52); // strands
      if (p.shine) light += 0.2;
      const rim = p.flat ? 0 : Math.max(0, nx * 0.8 - nz * 0.35) * 0.35, k = clamp(light);
      if (p.z < 0.5 && p.color === RED) light *= 0.3 + 0.7 * smooth(-1.05, -0.45, p.y + dy); // the coat sinks into the shadow
      const c = lit(p.fur ? blend([0.5, 0.56, 0.54], color, clamp(light * 1.4)) : color, 0.12 + light, Math.max(0, light - 0.92) * 0.9);
      grid.put(col, row, z, RAMP[Math.min(10, Math.floor(k * 11))], [c[0], clamp(c[1] + rim * 0.6), clamp(c[2] + rim * 0.4)], p.fur ? 0.1 : k * 0.12);
    };

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const { w, h } = greeting.stage, size = Math.min(w * 0.48, h * 0.455), cx = w / 2 - size * 0.02, cy = h * 0.48;
        // An old poster: a green glow behind him.
        const glow = smooth(-0.5, 2, t);
        for (let row = 0; row < grid.rows; row++) for (let col = 0; col < grid.cols; col++) {
          const x = (col + 0.5) * grid.cellW, y = (row + 0.5) * grid.cellH;
          const d = Math.hypot((x - cx) / size, (y - cy + size * 0.3) / size) / 1.5, light = Math.exp(-d * d * 1.6) * glow * (0.62 + 0.5 * noise(hash2, x / 38, y / 26 + t * 0.05));
          if (light < 0.08 || greeting.hides(x, y)) continue;
          grid.put(col, row, -50, light > 0.62 ? '+' : light > 0.4 ? '-' : light > 0.2 ? ':' : '.', [0.05 * light, 0.62 * light, 0.42 * light], 0);
        }
        const { parts, mouth } = pose(t);
        for (const p of parts) paint(p, cx, cy, size, t * 7);

        const top = { x: cx + mouth.x * size, y: cy - mouth.y * size };
        if (t > 3.4) for (let i = 0; i < 26; i++) { // fizz
          const k = (hash2(i, 1) + t * 0.45) % 1;
          plot(grid, top.x + ((hash2(i, 2) - 0.5) * 0.3 * k) * size, top.y - k * 0.3 * size, 1.2, i % 3 ? '.' : 'o', lit(CREAM, 0.95 * (1 - k)));
        }
        for (let i = 0; i < 150; i++) { // snow, near and far
          const near = hash2(i, 3), x = ((hash2(i, 4) + 0.02 * Math.sin(t * 0.7 + i)) * v.width) % v.width, y = ((hash2(i, 5) + t * (0.03 + 0.07 * near)) % 1) * v.height;
          if (!greeting.hides(x, y)) plot(grid, x, y, near > 0.9 ? 3 : -20, near > 0.6 ? '*' : '.', lit(FUR, 0.4 + 0.6 * near), near > 0.9 ? 0.3 : 0);
        }
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 4, fly: 1.3, color: [1, 0.92, 0.6], from: (i) => ({ x: top.x + Math.sin(i * TAU * 0.3) * 12, y: top.y - 10 }) });
      },
    };
  },
};
