// A flight through the stars to a planet whose ring is made of your words.

import { Grid, lookChar } from '../engine/grid';
import { hash2 } from '../engine/random';
import { graphemes } from '../card/text';
import { TAU, clamp, mix, smooth, lit, blend, noise, COLORS, TEXT, LOOK, color, placeGreeting, drawGreeting, orbit, plot } from './kit';

const RAMP = '.:-=+*oX%#@';

export default {
  name: 'space',
  params: { text: TEXT, color: color('violet'), look: LOOK },
  intro: 8.5,
  poster: 8.5,

  create(params, viewport) {
    const c = COLORS[params.color ?? 'violet'], look = params.look ?? 'original';
    const words = graphemes((String(params.text ?? '').replace(/\s+/g, ' ').trim() || '* · + ·').concat('  ✦  '));
    let v, grid, greeting;
    const resize = (next) => {
      v = next;
      grid = new Grid(v, look);
      greeting = placeGreeting(String(params.text ?? ''), v);
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const { w, h } = greeting.stage, cx = w / 2, cy = h * 0.5, arrive = smooth(0.5, 5, t);
        // Stars rush past, then the ship slows down.
        const travelled = t < 5 ? t * 0.55 - t * t * 0.045 : 1.625 + (t - 5) * 0.03, speed = 1 - arrive;
        for (let i = 0; i < 420; i++) {
          const z = 1 - ((hash2(i, 1) + travelled) % 1), a = hash2(i, 2) * TAU, r = 0.15 + hash2(i, 3) * 1.2, far = Math.max(v.width, v.height) * 0.35;
          for (let k = 0; k < 1 + speed * 7; k++) {
            const d = z + k * 0.012, x = cx + (Math.cos(a) * r * far) / d, y = cy + (Math.sin(a) * r * far) / d;
            if (d > 1 || greeting.hides(x, y)) continue;
            plot(grid, x, y, -10 - k, k ? '.' : z < 0.35 ? '*' : z < 0.65 ? '+' : '.', lit([0.8, 0.88, 1], (1.35 - z) * (1 - k / 11)), k ? 0 : (1 - z) * 0.35);
          }
        }

        // The planet: a lit ball with drifting bands of cloud.
        const radius = Math.min(w * 0.27, h * 0.27) * mix(0.02, 1, arrive ** 2), spin = t * 0.12;
        for (let y = -radius; y <= radius; y += grid.cellH) for (let x = -radius; x <= radius; x += grid.cellW) {
          const d = (x * x + y * y) / (radius * radius);
          if (d > 1) continue;
          const nx = x / radius, ny = y / radius, nz = Math.sqrt(1 - d), lon = Math.atan2(nx, nz) + spin, lat = Math.asin(clamp(ny * 0.5 + 0.5) * 2 - 1);
          const band = 0.5 + 0.5 * Math.sin(lat * 9 + noise(hash2, lon * 3, lat * 4) * 4), light = clamp(-nx * 0.6 - ny * 0.45 + nz * 0.62);
          const surface = blend(lit(c, 0.75), lit(c, 1, 0.55), band), rim = (1 - nz) ** 3 * 0.35;
          plot(grid, cx + x, cy + y, nz * 0.27, RAMP[Math.min(10, Math.floor((light * 0.85 + band * 0.15) * 11))], lit(surface, 0.1 + light + rim), light * 0.12);
        }
        grid.flush(out);

        // The ring: words that circle the planet, hidden while they pass behind it.
        const see = orbit({ angle: 0.35, tilt: 0.38, distance: 5, scale: radius, x: cx, y: cy }), appear = smooth(2.6, 5, t);
        for (let ring = 0; ring < 5; ring++) {
          const r = 1.4 + ring * 0.115, step = 0.075 / r, slots = Math.floor(TAU / step);
          for (let i = 0; i < slots; i++) {
            const ch = words[(i + ring * 7) % words.length];
            if (ch === ' ' || i / slots > appear) continue;
            const a = (i / slots) * TAU - t * (0.16 - ring * 0.012), x = Math.cos(a) * r, z = -Math.sin(a) * r;
            const p = see(x, 0, z), px = p.x, py = p.y, pz = p.z;
            if (pz < 0 && Math.hypot(px - cx, py - cy) < radius * 0.99) continue;
            const q = see(x - Math.sin(a) * 0.05, 0, z - Math.cos(a) * 0.05), ax = (q.x - px) / 0.05, ay = (q.y - py) / 0.05;
            const s = see(x * 0.95, 0, z * 0.95), bx = (px - s.x) / (0.05 * r), by = (py - s.y) / (0.05 * r);
            // Letters on the near side are upright for the viewer.
            const tone = lit(c, 0.45 + 0.6 * clamp(pz / r / 2 + 0.5), 0.45);
            out.pushSkewed(lookChar(look, ch, tone, i, ring), px, py, 1, [ax * 0.115, ay * 0.115, bx * 0.115, by * 0.115], tone, 1, 0.25);
          }
        }
        drawGreeting(out, greeting, t, { start: 5, fly: 1.2, color: lit(c, 1, 0.85), from: (i, n) => ({ x: cx + Math.cos((i / n) * TAU) * radius * 1.7, y: cy + Math.sin((i / n) * TAU) * radius * 0.6 }) });
      },
    };
  },
};
