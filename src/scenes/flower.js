// A flower whose petals are written with your words.
// Every letter lies on a petal: it knows its petal, how far along it is and how far to the side.
// Petals are solid: a letter behind another petal is hidden, as in a real flower.

import { Grid, lookChar } from '../engine/grid';
import { hash2 } from '../engine/random';
import { graphemes } from '../card/text';
import { TAU, clamp, mix, smooth, COLORS, TEXT, LOOK, color, placeGreeting, drawGreeting, fine } from './kit';

// petals in a layer, length, width, how far it opens (angle above the horizon)
const LAYERS = [[5, 0.42, 0.2, 1.32], [6, 0.6, 0.27, 1.05], [8, 0.8, 0.33, 0.72], [9, 0.98, 0.37, 0.4], [10, 1.12, 0.4, 0.08]];

function grow(words, density) {
  const row = 0.047 * density, step = 0.026 * density, petals = [];
  let k = 0;
  LAYERS.forEach(([count, length, width, open], layer) => {
    for (let i = 0; i < count; i++) {
      const petal = { angle: (TAU * (i + layer * 0.37 + 0.12 * hash2(layer, i))) / count, length: length * (0.93 + 0.14 * hash2(i, layer + 9)), open: open + 0.12 * (hash2(i, layer) - 0.5), layer, rows: [] };
      const rows = Math.round(petal.length / row);
      for (let r = 1; r <= rows; r++) {
        const along = r / rows, half = width * Math.pow(Math.sin(Math.PI * Math.pow(along * 0.93, 0.75)), 0.7), n = Math.floor(half / step);
        const letters = [];
        for (let q = n; q >= -n; q--) {
          const ch = words[k++ % words.length];
          if (ch !== ' ') letters.push({ ch, side: q * step, a: hash2(k, 1), b: hash2(k, 2), c: hash2(k, 3) });
        }
        petal.rows.push({ along, half: Math.max(half, 0.01), letters });
      }
      petals.push(petal);
    }
  });
  return petals;
}

export default {
  name: 'flower',
  params: { text: TEXT, color: color('pink'), look: LOOK },
  intro: 14.5,
  poster: 14.5,

  create(params, viewport) {
    const words = graphemes((String(params.text ?? '').replace(/\s+/g, ' ').trim() || '* + ❀').concat(' · '));
    const c = COLORS[params.color ?? 'pink'], look = params.look ?? 'original';
    let v, greeting, petals, step, grid;
    const resize = (next) => {
      v = next;
      greeting = placeGreeting(String(params.text ?? ''), v, 0.16);
      grid = new Grid(fine(v, 0.6), look);
      step = v.cell / 7;
      petals = grow(words, step);
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const opening = smooth(3.2, 8, t);
        const close = smooth(7.6, 9.8, t) - smooth(10.2, 12.4, t); // the camera flies in and back out
        const { w, h } = greeting.stage, turn = 0.3 + t * 0.22, tilt = mix(0.3, 0.62, smooth(3, 8, t)) + close * 0.35;
        const distance = mix(4.3, 1.55, close), scale = Math.min(w * 0.44, h * 0.4) * 3.9, cx = w / 2, cy = h * 0.44;
        const ct = Math.cos(turn), st = Math.sin(turn), cl = Math.cos(tilt), sl = Math.sin(tilt);
        let X = 0, Y = 0, Z = 0;
        const project = (x, y, z) => {
          const rx = x * ct - z * st, rz = x * st + z * ct;
          Z = distance - (rz * cl + y * sl);
          const f = scale / Math.max(Z, 0.05);
          X = cx + rx * f; Y = cy - (y * cl - rz * sl) * f;
        };

        // The stem.
        const stem = [];
        for (let i = 0; i < 520; i++) {
          const s = i / 520, a = i * 0.9;
          if (t < s * 1.6 || close > 0.98) continue;
          project(Math.cos(a) * 0.028 + Math.sin(s * 3) * 0.09, -0.05 - s * 1.35, Math.sin(a) * 0.028);
          if (Z < 0.2) continue;
          const green = [0.12 + 0.15 * hash2(i, 5), 0.62 + 0.3 * hash2(i, 5), 0.32], f = (0.04 * scale) / Z, ch = words[i % words.length];
          stem.push({ x: X, y: Y, ax: f, ay: 0, bx: 0, by: f, tint: green, ch: lookChar(look, ch === ' ' ? '|' : ch, green, i, 0), Z, alpha: 0.85 * (1 - close) });
          for (let q = -1; q <= 1; q++) if (close < 0.3) grid.put(Math.floor(X / grid.cellW) + q, Math.floor(Y / grid.cellH), -Z, '@', [green[0] * 0.5, green[1] * (0.45 - 0.12 * q), green[2] * 0.5]);
        }

        const sources = [], seen = stem;
        let id = 0;
        for (const p of petals) {
          const open = opening * (1 - 0.04 * p.layer) + 0.012 * Math.sin(t * 1.1 + p.angle * 2);
          const base = mix(1.42 - 0.02 * p.layer, p.open, open), curl = mix(0.32, -0.55 - 0.12 * p.layer, open) * (p.layer < 1 ? 0.5 : 1) || 0.01;
          const ca = Math.cos(p.angle), sa = Math.sin(p.angle), length = p.length * mix(0.8, 1, open), narrow = mix(0.62, 1, open);
          /** The petal seen from the side: distance from the centre and height. */
          const profile = (u) => [((Math.sin(base + curl * u) - Math.sin(base)) / curl) * length + 0.03, (-(Math.cos(base + curl * u) - Math.cos(base)) / curl) * length];
          for (const row of p.rows) {
            const [r0, y0] = profile(row.along), [r1, y1] = profile(row.along + 0.03);
            for (const l of row.letters) {
              id++;
              const born = 0.2 + l.a * 2.4 + row.along * 0.5;
              if (t < born) continue;
              const landed = smooth(born, born + 1.2, t), side = l.side * narrow, cup = (l.side / row.half) ** 2 * 0.09 * (1 - open * 0.5)
                + 0.05 * row.along ** 3 * Math.sin(l.side * 21 + p.angle * 5) - 0.03 * Math.exp(-((l.side / 0.03) ** 2)) * row.along; // a wavy edge and a fold in the middle
              // Three nearby points on the petal give the letter its tilt.
              project(r1 * ca - side * sa, y1 + cup, r1 * sa + side * ca); const ux = X, uy = Y;
              project(r0 * ca - (side + 0.013 * step) * sa, y0 + cup, r0 * sa + (side + 0.013 * step) * ca); const vx = X, vy = Y;
              project(r0 * ca - side * sa, y0 + cup, r0 * sa + side * ca);
              if (Z < 0.16) continue;
              const f = scale / Z, long = Math.hypot(X - ux, Y - uy) || 1, tall = Math.min(0.034 * f * step, long * 4 + 0.006 * f) / long;
              let ax = (X - vx) * 3.4, ay = (Y - vy) * 3.4, bx = (ux - X) * tall, by = (uy - Y) * tall, x = X, y = Y;
              if (landed < 1) { // still flying in
                const away = 1 - landed, size = 0.036 * f;
                x += (l.b - 0.5) * w * 2.2 * away; y += (l.c - 0.5) * h * 1.4 * away;
                ax = mix(size, ax, landed); ay *= landed; bx *= landed; by = mix(size, by, landed);
              }
              // Light comes from above: the rim of a petal shines, its depth is in the shade of the petals above it.
              const near = clamp((distance + 1.05 - Z) / 2.1), wave = 0.5 + 0.5 * Math.sin(l.side * 21 + p.angle * 5 + 1.2);
              const light = (0.16 + 0.8 * row.along ** 1.8 + 0.18 * near + 0.2 * (wave - 0.4) * row.along) * (0.9 + 0.2 * l.a) * (0.8 + 0.2 * Math.cos(p.angle - turn + 2.2));
              const pale = Math.max(0, row.along - 0.78) * 2.4 + (1 - landed) * 0.5;
              const tint = [clamp((c[0] + pale * 0.4) * light), clamp((c[1] * mix(0.4, 1.15, row.along) + pale * 0.4) * light), clamp((c[2] * mix(0.55, 1.05, row.along) + pale * 0.4) * light)];
              if (landed === 1 && Z > 0.7) { // the petal under the letter
                const rx = Math.min(5, Math.ceil((0.026 * step * f) / grid.cellW / 1.6)), ry = Math.min(4, Math.ceil((0.03 * step * f) / grid.cellH / 1.8));
                const col = Math.floor(x / grid.cellW), line = Math.floor(y / grid.cellH), body = [tint[0] * 0.78, tint[1] * 0.62, tint[2] * 0.68];
                for (let q = -ry; q <= ry; q++) for (let k = -rx; k <= rx; k++) if ((q / (ry + 0.5)) ** 2 + (k / (rx + 0.5)) ** 2 <= 1) grid.put(col + k, line + q, -Z - 0.012 * (Math.abs(q) + Math.abs(k)), '@', body);
              }
              seen.push({ x, y, ax, ay, bx, by, tint, ch: lookChar(look, l.ch, tint, id, 1), Z, alpha: Math.min(1, (Z - 0.16) * 3) });
              if (id % 53 === 0) sources.push({ x, y });
            }
          }
        }
        // Only the letters of the petals in front can be seen; the camera inside the flower sees them all.
        for (const l of seen) {
          const hidden = smooth(0.05, 0.12, grid.depth(Math.floor(l.x / grid.cellW), Math.floor(l.y / grid.cellH)) + l.Z);
          out.pushSkewed(l.ch, l.x, l.y, 1, [l.ax, l.ay, l.bx, l.by], [clamp(l.tint[0] * 1.25 + 0.1), clamp(l.tint[1] * 1.25 + 0.1), clamp(l.tint[2] * 1.25 + 0.1)], l.alpha * (1 - hidden), 0.1 * (1 - hidden));
        }
        grid.mend();
        grid.flush(out, false);
        drawGreeting(out, greeting, t, { start: 11.2, fly: 1.2, from: (i) => sources[(i * 7) % Math.max(1, sources.length)] ?? { x: cx, y: cy } });
      },
    };
  },
};
