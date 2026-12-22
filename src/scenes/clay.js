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
      const steps = Math.ceil(n * 2.5); // close together, so that it looks like one piece
      for (let i = 0; i <= steps; i++) { const k = i / steps, r = mix(ra, rb, k); ball(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k), r, r, color, 0, r, extra); }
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

// Working memory, shared by all frames: which shape is seen in each cell, and how deep it is.
let owner = new Int16Array(0), deep = new Float32Array(0), high = new Float32Array(0);

/** Warm light from the upper left, a reflection in the colour `rim` from the right. */
export function sculpt(grid, parts, cx, cy, size, t, rimColor = [0, 0.6, 0.4]) {
  const { cellW, cellH, cols, rows } = grid, n = cols * rows;
  if (owner.length < n) { owner = new Int16Array(n); deep = new Float32Array(n); high = new Float32Array(n); }
  owner.fill(-1, 0, n); deep.fill(-Infinity, 0, n);

  // First find the nearest shape in every cell: cheap, only depths.
  parts.forEach((p, id) => {
    const ball = p.kind === 'ball', reach = ball ? Math.max(p.rx, p.ry) : Math.hypot(p.rx, p.ry) * 1.02;
    const x0 = Math.max(0, Math.floor((cx + (p.x - reach) * size) / cellW)), x1 = Math.min(cols - 1, Math.ceil((cx + (p.x + reach) * size) / cellW));
    const y0 = Math.max(0, Math.floor((cy - (p.y + reach) * size) / cellH)), y1 = Math.min(rows - 1, Math.ceil((cy - (p.y - reach) * size) / cellH));
    const ct = Math.cos(p.tilt), st = Math.sin(p.tilt), { kind, z: pz, rz } = p, box = kind === 'box', tube = kind === 'tube', pipe = kind === 'pipe';
    const ax = ct / p.rx, ay = st / p.rx, bx = -st / p.ry, by = ct / p.ry, step = cellW / size, front = box ? pz : pz + rz, z0 = grid.z;
    for (let row = y0; row <= y1; row++) {
      const dy = (cy - (row + 0.5) * cellH) / size - p.y;
      let dx = ((x0 + 0.5) * cellW - cx) / size - p.x, i = row * cols + x0;
      for (let col = x0; col <= x1; col++, i++, dx += step) {
        if (front < deep[i]) continue; // something nearer is already here
        const a = dx * ax + dy * ay, b = dx * bx + dy * by, d = ball ? a * a + b * b : tube ? a * a : pipe ? b * b : 0;
        if (d > 1 || (!ball && (a > 1 || a < -1 || b > 1 || b < -1))) continue;
        const z = box ? pz : pz + rz * Math.sqrt(1 - d);
        if (z >= deep[i] && z >= z0[i]) { deep[i] = z; owner[i] = id; }
      }
    }
  });

  // Then light each visible cell once. Shadows: walk towards the light and see if something nearer is in the way;
  // look around: a cell surrounded by higher ones lies in a fold and is darker.
  const stepX = (0.034 * size) / cellW, stepY = (0.038 * size) / cellH, rx = Math.max(1, (0.04 * size) / cellW), ry = Math.max(1, (0.04 * size) / cellH);
  for (let i = 0; i < n; i++) high[i] = owner[i] < 0 || parts[owner[i]].flat ? -Infinity : deep[i]; // flat marks throw no shadows
  const toLight = Array.from({ length: 7 }, (_, k) => Math.round((k + 1) * stepY) * cols + Math.round((k + 1) * stepX));
  const mx = Math.ceil(rx), my = Math.ceil(ry), around = Array.from({ length: 8 }, (_, q) => Math.round(Math.sin(q * 0.785) * ry) * cols + Math.round(Math.cos(q * 0.785) * rx));
  for (let i = 0; i < n; i++) {
    if (owner[i] < 0) continue;
    const p = parts[owner[i]], col = i % cols, row = (i - col) / cols, here = deep[i], ct = Math.cos(p.tilt), st = Math.sin(p.tilt);
    const dx = ((col + 0.5) * cellW - cx) / size - p.x, dy = (cy - (row + 0.5) * cellH) / size - p.y;
    const a = (dx * ct + dy * st) / p.rx, b = (dy * ct - dx * st) / p.ry;
    let nx, ny, nz, paint = p.color;
    if (p.kind === 'ball') {
      const ux = a / p.rx, uy = b / p.ry, uz = Math.sqrt(Math.max(0, 1 - a * a - b * b)) / p.rz, k = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
      nx = (ux * ct - uy * st) / k; ny = (ux * st + uy * ct) / k; nz = uz / k;
    } else if (p.kind === 'box') {
      nx = -0.2 - a * 0.25; ny = 0.3 + b * 0.35; nz = 0.8;
      if (p.ribbon && (Math.abs(a) < 0.16 || Math.abs(b) < 0.13)) paint = p.ribbon;
    } else {
      const c = p.kind === 'tube' ? a : b;
      nx = p.kind === 'tube' ? a : 0; ny = p.kind === 'tube' ? 0.1 : b; nz = Math.sqrt(Math.max(0, 1 - c * c));
      if (p.fizz && hash2(col, row + Math.floor(t * 7)) > 0.93) paint = p.fizz;
    }

    let light = p.flat ? 0.95 : 0.26 + 0.78 * Math.max(0, -nx * 0.45 + ny * 0.5 + nz * 0.68), keep = 1;
    if (p.fur) light = light * 0.92 + 0.5 * (noise(hash2, (p.x + dx) * 26 + Math.sin((p.y + dy) * 17) * 2.2, (p.y + dy) * 9) - 0.52); // strands
    if (p.cloth) light += 0.15 * (noise(hash2, (p.x + dx) * 5 + (p.y + dy) * 3, (p.y + dy) * 8 - (p.x + dx) * 3) - 0.5); // soft folds
    if (p.shine) light += 0.2;
    const rim = p.flat ? 0 : Math.max(0, nx * 0.8 - nz * 0.35) * 0.35, k = clamp(light);
    if (p.sink) light *= 0.3 + 0.7 * smooth(p.sink[0], p.sink[1], p.y + dy); // the lower part goes into the shadow
    if (!p.flat) {
      let shadow = 0, fold = 0;
      for (let s = 1; s <= 7; s++) {
        if (col < s * stepX + 1 || row < s * stepY + 1) break;
        const over = high[i - toLight[s - 1]] - here - 0.03 - s * 0.034;
        if (over > 0) shadow = Math.max(shadow, Math.min(1, over * 14) * (1 - s / 11));
      }
      if (col >= mx && col < cols - mx && row >= my && row < rows - my) for (let q = 0; q < 8; q++) {
        const over = high[i + around[q]] - here - 0.02;
        if (over > 0) fold += Math.min(1, over * 9) / 8;
      }
      keep = (1 - 0.6 * shadow) * (1 - 0.5 * Math.min(1, fold * 1.6));
      if (p.soft) keep = mix(keep, 1, p.soft); // light passes through hair and fur
    }
    const c = lit(p.fur || p.under ? blend(p.under ?? [0.56, 0.49, 0.4], paint, clamp(light * 1.4)) : paint, 0.12 + light, Math.max(0, light - 0.92) * 0.9);
    const at = Math.min(10, Math.floor(k * 11));
    grid.put(col, row, here, RAMP[at && Math.max(1, Math.round(at * (0.35 + 0.65 * keep)))],
      [clamp(c[0] + rim * rimColor[0]) * keep, clamp(c[1] + rim * rimColor[1]) * keep, clamp(c[2] + rim * rimColor[2]) * Math.min(1, keep * 1.08)], p.glow ?? (p.fur ? 0.1 : k * 0.12));
  }
}
