// Figures modelled from soft shapes, like clay. Each shape knows its place, size, tilt and colour;
// every grid cell it covers gets a character from its light and a colour from its paint.
// x goes right, y up, z towards you.

import { hash2 } from '../engine/random';
import { clamp, mix, smooth, lit, blend, noise } from './kit';

const RAMP = '.:-=+*oX%#@';

export function clay() {
  const parts = [];
  const add = (kind, x, y, z, rx, ry, rz, color, tilt, extra) => parts.push({ kind, x, y, z, rx, ry, rz, color, tilt, ...extra });
  const ball = (x, y, z, rx, ry, color, tilt = 0, rz = Math.min(rx, ry), extra = {}) => add('ball', x, y, z, rx, ry, rz, color, tilt, extra);
  return {
    parts, ball,
    /** An upright cylinder. */
    tube: (x, y, z, rx, ry, color, extra = {}) => add('tube', x, y, z, rx, ry, rx, color, 0, extra),
    /** A cylinder lying on its side. */
    pipe: (x, y, z, rx, ry, color, extra = {}) => add('pipe', x, y, z, rx, ry, ry, color, 0, extra),
    /** A flat front; `ribbon` is an optional second colour for a cross on it. */
    box: (x, y, z, rx, ry, color, ribbon, tilt = 0) => add('box', x, y, z, rx, ry, 0.05, color, tilt, { ribbon }),
    /** A sausage: balls strung from one point to another. */
    limb: (a, b, ra, rb, n, color, extra) => {
      for (let i = 0; i <= n; i++) { const k = i / n, r = mix(ra, rb, k); ball(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k), r, r, color, 0, r, extra); }
    },
    /** Moves and scales everything added since `from`. */
    place: (from, x, y, z, k, turn = 0) => {
      for (let i = from; i < parts.length; i++) {
        const p = parts[i];
        p.x = x + (p.x + turn * p.z) * k; p.y = y + p.y * k; p.z = z + p.z * k; p.rx *= k; p.ry *= k; p.rz *= k;
      }
    },
  };
}

/** Warm light from the upper left, a reflection in the colour `rim` from the right. */
export function sculpt(grid, parts, cx, cy, size, t, rimColor = [0, 0.6, 0.4]) {
  const { cellW, cellH } = grid;
  const shade = (p, col, row, z, nx, ny, nz, color, dx, dy) => {
    let light = p.flat ? 0.95 : 0.26 + 0.78 * Math.max(0, -nx * 0.45 + ny * 0.5 + nz * 0.68);
    if (p.fur) light = light * 0.92 + 0.5 * (noise(hash2, (p.x + dx) * 26 + Math.sin((p.y + dy) * 17) * 2.2, (p.y + dy) * 9) - 0.52); // strands
    if (p.shine) light += 0.2;
    const rim = p.flat ? 0 : Math.max(0, nx * 0.8 - nz * 0.35) * 0.35, k = clamp(light);
    if (p.sink) light *= 0.3 + 0.7 * smooth(p.sink[0], p.sink[1], p.y + dy); // the lower part goes into the shadow
    const c = lit(p.fur ? blend(p.under ?? [0.5, 0.56, 0.54], color, clamp(light * 1.4)) : color, 0.12 + light, Math.max(0, light - 0.92) * 0.9);
    grid.put(col, row, z, RAMP[Math.min(10, Math.floor(k * 11))], [clamp(c[0] + rim * rimColor[0]), clamp(c[1] + rim * rimColor[1]), clamp(c[2] + rim * rimColor[2])], p.glow ?? (p.fur ? 0.1 : k * 0.12));
  };
  for (const p of parts) {
    const reach = p.kind === 'ball' ? Math.max(p.rx, p.ry) : Math.hypot(p.rx, p.ry) * 1.02;
    const x0 = Math.max(0, Math.floor((cx + (p.x - reach) * size) / cellW)), x1 = Math.min(grid.cols - 1, Math.ceil((cx + (p.x + reach) * size) / cellW));
    const y0 = Math.max(0, Math.floor((cy - (p.y + reach) * size) / cellH)), y1 = Math.min(grid.rows - 1, Math.ceil((cy - (p.y - reach) * size) / cellH));
    const ct = Math.cos(p.tilt), st = Math.sin(p.tilt);
    for (let row = y0; row <= y1; row++) for (let col = x0; col <= x1; col++) {
      const dx = ((col + 0.5) * cellW - cx) / size - p.x, dy = (cy - (row + 0.5) * cellH) / size - p.y;
      const a = (dx * ct + dy * st) / p.rx, b = (dy * ct - dx * st) / p.ry;
      if (p.kind === 'ball') {
        const d = a * a + b * b;
        if (d > 1) continue;
        const h = Math.sqrt(1 - d), ux = a / p.rx, uy = b / p.ry, uz = h / p.rz, n = Math.hypot(ux, uy, uz) || 1;
        shade(p, col, row, p.z + p.rz * h, (ux * ct - uy * st) / n, (ux * st + uy * ct) / n, uz / n, p.color, dx, dy);
        continue;
      }
      if (Math.abs(a) > 1 || Math.abs(b) > 1) continue;
      if (p.kind === 'box') {
        const color = p.ribbon && (Math.abs(a) < 0.16 || Math.abs(b) < 0.13) ? p.ribbon : p.color;
        shade(p, col, row, p.z, -0.2 - a * 0.25, 0.3 + b * 0.35, 0.8, color, dx, dy);
      } else {
        const c = p.kind === 'tube' ? a : b, h = Math.sqrt(1 - c * c);
        const color = p.fizz && hash2(col, row + Math.floor(t * 7)) > 0.93 ? p.fizz : p.color;
        shade(p, col, row, p.z + p.rz * h, p.kind === 'tube' ? a : 0, p.kind === 'tube' ? 0.1 : b, h, color, dx, dy);
      }
    }
  }
}
