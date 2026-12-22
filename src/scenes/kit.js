// Small helpers shared by all scenes.

import { ADVANCE, layoutText } from '../engine/layout';
import { graphemes } from '../card/text';
import { LOOKS } from '../engine/types';

export const TAU = Math.PI * 2;
export const clamp = (x) => Math.min(1, Math.max(0, x));
export const mix = (a, b, k) => a + (b - a) * k;
/** Goes smoothly from 0 at a to 1 at b. */
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
/** A colour multiplied by light and lifted towards white by `white`. */
export const lit = (c, light, white = 0) => [
  clamp(mix(c[0], 1, white) * light), clamp(mix(c[1], 1, white) * light), clamp(mix(c[2], 1, white) * light)];
export const blend = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

export const COLORS = {
  pink: [1, 0.36, 0.6], red: [1, 0.24, 0.24], gold: [1, 0.74, 0.25],
  green: [0.3, 0.95, 0.55], blue: [0.32, 0.58, 1], violet: [0.7, 0.42, 1],
};
export const TEXT = { type: 'text', max: 120 };
export const LOOK = { type: 'choice', options: LOOKS, default: 'original' };
export const color = (byDefault) => ({ type: 'choice', options: Object.keys(COLORS), default: byDefault });

/**
 * Finds a place for the greeting on the picture.
 * A number says how far below the middle of the screen it goes, in parts of the shorter side.
 * 'below': along the bottom edge; `stage` is then what is left above it.
 */
export function placeGreeting(text, v, where = 0) {
  const short = Math.min(v.width, v.height), pad = short * 0.05;
  const t = layoutText(text, Math.min(v.width - pad * 2, 860), v.height * (where === 'below' ? 0.3 : 0.34) - pad, { min: 14, max: v.width > 700 ? 60 : 40 });
  const lowest = v.height - pad - t.height / 2;
  const cx = v.width / 2, cy = where === 'below' ? lowest : Math.min(lowest, v.height / 2 + where * short);
  const letters = t.lines.flatMap((line, row) => {
    const chars = graphemes(line);
    return chars.map((ch, i) => ({ ch, x: cx + (i - (chars.length - 1) / 2) * t.size * ADVANCE, y: cy + (row - (t.lines.length - 1) / 2) * t.lineHeight }));
  }).filter((l) => l.ch !== ' ');
  return {
    letters, size: t.size, cx, cy, width: t.width, height: t.height,
    stage: { w: v.width, h: where === 'below' && letters.length ? v.height - t.height - pad : v.height },
  };
}

/** Letters appear one by one from `start`, optionally flying in from `from(i)`, then stay still. */
export function drawGreeting(out, greeting, t, { start, span = 1.6, fly = 0.7, color: c = [1, 0.96, 0.82], from }) {
  const { letters, size, cx, cy, width, height } = greeting, dark = letters.length ? smooth(start, start + span * 0.6 + 0.3, t) : 0;
  // The picture goes dim behind the words, softly towards the edges, so that they are easy to read.
  const dim = (x, y) => {
    const ax = Math.max(0, Math.abs(x - cx) - width / 2 - size * 0.2), ay = Math.max(0, Math.abs(y - cy) - height / 2);
    if (ax > size * 1.6 || ay > size * 1.6) return 1;
    const away = Math.sqrt(ax * ax + ay * ay) / size;
    return away > 1.6 ? 1 : 1 - 0.76 * dark * (1 - smooth(0.1, 1.6, away));
  };
  const under = out.backdrop;
  if (dark > 0 && under) for (let i = 0; i < under.cols * under.rows; i++) {
    const keep = dim(((i % under.cols) + 0.5) * under.cellW, (Math.floor(i / under.cols) + 0.5) * under.cellH);
    if (keep < 1) for (let j = 0; j < 4; j++) under.data[i * 4 + j] *= keep;
  }
  if (dark > 0) for (let i = 0; i < out.count; i++) {
    const keep = dim(out.x[i], out.y[i]);
    if (keep === 1) continue;
    out.alpha[i] *= keep; out.glow[i] *= keep * keep;
  }
  letters.forEach((l, i) => {
    const k = smooth(0, fly, t - start - (i / letters.length) * span);
    if (k <= 0) return;
    const o = from ? from(i, letters.length) : l;
    out.push(l.ch, mix(o.x, l.x, k), mix(o.y, l.y, k), size * (from ? mix(0.4, 1, k) : 1), k < 1 ? [1, 1, 1] : c, clamp(k * 2), 1 + (1 - k));
  });
}

/** A camera that circles the scene. Returns a function: 3D point (y is up) → { x, y, z, k } on the screen. */
export function orbit({ angle, tilt, distance = 3.4, scale, x: cx, y: cy }) {
  const ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(tilt), st = Math.sin(tilt);
  const p = { x: 0, y: 0, z: 0, k: 0 };
  return (x, y, z) => {
    const rx = x * ca - z * sa, rz = x * sa + z * ca, depth = rz * ct + y * st, k = (distance / Math.max(0.05, distance - depth)) * scale;
    p.x = cx + rx * k; p.y = cy - (y * ct - rz * st) * k; p.z = depth; p.k = k;
    return p;
  };
}

/** A grid finer than the usual one: k is the size of its characters. */
export const fine = (v, k, least = 4.2) => ({ ...v, cell: Math.max(least, v.cell * k) });

/** Puts a character into the grid cell under a screen point. */
export const plot = (grid, x, y, z, ch, c, glow = 0) => grid.put(Math.floor(x / grid.cellW), Math.floor(y / grid.cellH), z, ch, c, glow);

/** Fills one cell with solid daylight colour: the brighter it is, the denser the character. */
export const paint = (grid, col, row, z, c, glow = 0) =>
  grid.put(col, row, z, '+oxX%&#@'[Math.min(7, Math.floor(clamp(c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15) * 8))], c, glow);

/** Paints one cell of the sky: every cell gets some colour, brighter ones a denser character. */
export const paintSky = (grid, col, row, z, c, light, glow = 0) =>
  grid.put(col, row, z, '.:-~=+*oxX%'[Math.min(10, Math.floor(clamp(light) * 11))], lit(c, 0.35 + light), glow);

/** Soft clouds 0..1: three layers of noise. */
export const clouds = (hash2, x, y) => noise(hash2, x, y) * 0.55 + noise(hash2, x * 2.1 + 7, y * 2.1 + 3) * 0.3 + noise(hash2, x * 4.3 + 1, y * 4.3 + 9) * 0.15;

/** Smooth noise 0..1. */
export function noise(hash2, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y), u = smooth(0, 1, x - x0), v = smooth(0, 1, y - y0);
  return mix(mix(hash2(x0, y0), hash2(x0 + 1, y0), u), mix(hash2(x0, y0 + 1), hash2(x0 + 1, y0 + 1), u), v);
}
