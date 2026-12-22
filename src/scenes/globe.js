// A snow globe. The camera flies through the glass: inside, a couple is dancing under a street lamp.

import { Grid } from '../engine/grid';
import { hash2, mulberry } from '../engine/random';
import { clay, sculpt } from './clay';
import { TAU, clamp, mix, smooth, lit, TEXT, LOOK, placeGreeting, drawGreeting, orbit, plot, fine, blend, noise, paintSky } from './kit';

const WHITE = [0.92, 0.95, 1], WOOD = [0.62, 0.38, 0.2], GOLD = [1, 0.78, 0.35], GREEN = [0.25, 0.75, 0.4];
const COAT = [0.22, 0.42, 0.36], SCARF = [1, 0.72, 0.22], DARK = [0.2, 0.2, 0.28], DRESS = [0.86, 0.16, 0.26], FUR = [1, 0.97, 0.93], SKIN = [1, 0.76, 0.6], HAIR = [0.5, 0.27, 0.13];

/** Points of a round shape: radius along the height comes from `profile(0..1)`. */
function lathe(points, rnd, n, { x = 0, y = 0, z = 0, h, profile, color, chars }) {
  for (let i = 0; i < n; i++) {
    const up = rnd(), a = rnd() * TAU, r = profile(up);
    points.push({ x: x + Math.cos(a) * r, y: y + up * h, z: z + Math.sin(a) * r, nx: Math.cos(a), ny: 0.25, nz: Math.sin(a), color, ch: chars[Math.floor(rnd() * chars.length)], rnd: rnd() });
  }
}

/** The dancers, modelled in clay. `at` turns a point of the dance floor into a place on the screen. */
function dancers(t, at) {
  const { parts, ball: add } = clay(), step = Math.sin(t * 3.4), he = -0.085, she = 0.1;
  const ball = (x, y, z, rx, ry, color, extra) => { const q = at(x, y, z); add(q.x, q.y, q.z, rx * q.k, ry * q.k, color, 0, (rx > ry * 1.6 ? rx : Math.min(rx, ry)) * q.k, extra); };
  const limb = (a, b, ra, rb, color) => { for (let i = 0; i <= 14; i++) { const k = i / 14, r = mix(ra, rb, k); ball(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k), r, r, color); } };
  // He: boots, trousers, a long coat, a scarf and a hat.
  for (const s of [-1, 1]) {
    limb([he, 0.2, s * 0.03], [he, 0.03, s * 0.035], 0.034, 0.026, DARK);
    ball(he + 0.015, 0.018 + 0.012 * Math.max(0, s * step), s * 0.035, 0.04, 0.022, [0.42, 0.25, 0.15]);
  }
  for (let i = 0; i <= 22; i++) { const u = i / 22, r = 0.084 - 0.03 * Math.sin(u * 2.6) * (1 - u) - 0.014 * u; ball(he, mix(0.13, 0.42, u), 0, r, 0.035, COAT); }
  ball(he, 0.445, 0, 0.055, 0.026, SCARF);
  limb([he - 0.04, 0.43, 0.035], [he - 0.075, 0.28 + 0.01 * step, 0.05], 0.018, 0.014, SCARF);
  ball(he, 0.512, 0, 0.05, 0.057, SKIN);
  ball(he - 0.014, 0.53, 0, 0.052, 0.048, HAIR);
  ball(he + 0.005, 0.558, 0, 0.076, 0.012, DARK);
  for (let i = 0; i < 6; i++) ball(he, 0.565 + i * 0.01, 0, 0.05, 0.02, i < 2 ? SCARF : DARK);
  // She: a coat that flares as she turns, trimmed with white fur, and a beret.
  for (const s of [-1, 1]) limb([she, 0.12, s * 0.025], [she, 0.02 + 0.012 * Math.max(0, -s * step), s * 0.03], 0.02, 0.022, [0.42, 0.25, 0.15]);
  for (let i = 0; i <= 30; i++) { const u = i / 30, r = 0.05 + 0.115 * (1 - u) ** 1.7 + 0.018 * Math.sin(u * Math.PI) ** 4; ball(she + 0.02 * (1 - u) * Math.sin(t * 1.7), mix(0.075, 0.385, u), 0, r, 0.03, i < 2 ? FUR : DRESS); }
  ball(she, 0.4, 0, 0.056, 0.026, FUR);
  for (const s of [-1, 1]) ball(she + 0.022, 0.452, s * 0.026, 0.034, 0.042, HAIR);
  ball(she, 0.462, 0, 0.046, 0.052, SKIN);
  ball(she + 0.012, 0.485, 0, 0.048, 0.04, HAIR);
  ball(she + 0.012, 0.508, 0, 0.062, 0.026, DRESS);
  // One hand on her waist, the other two together at the side.
  limb([he, 0.39, 0.065], [0.0, 0.31, 0.085], 0.03, 0.022, COAT); limb([0.0, 0.31, 0.085], [she + 0.03, 0.27, 0.06], 0.022, 0.02, COAT);
  limb([he, 0.39, -0.065], [0.0, 0.37, -0.15], 0.03, 0.02, COAT); limb([she, 0.36, -0.05], [0.0, 0.37, -0.15], 0.026, 0.018, DRESS); limb([she, 0.36, 0.05], [he + 0.02, 0.4, 0.07], 0.026, 0.018, DRESS);
  ball(0.0, 0.37, -0.15, 0.024, 0.024, SKIN);
  return parts;
}

function build() {
  const rnd = mulberry(12), still = [], stand = [];
  // The snowy ground is a gentle mound.
  for (let i = 0; i < 15000; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.86;
    still.push({ x: Math.cos(a) * r, y: -0.42 + 0.07 * Math.cos(r * 1.7), z: Math.sin(a) * r, nx: 0, ny: 1, nz: 0, color: WHITE, ch: '%#&@'[Math.floor(rnd() * 4)], rnd: rnd() });
  }
  lathe(still, rnd, 1500, { x: -0.44, y: -0.37, z: -0.1, h: 0.78, profile: (u) => 0.012 + 0.03 * Math.exp(-u * 22), color: [0.3, 0.33, 0.42], chars: '|#' });
  lathe(still, rnd, 1100, { x: -0.44, y: 0.4, z: -0.1, h: 0.13, profile: (u) => 0.05 + 0.02 * u, color: GOLD, chars: '#@*' });
  for (const [x, z, s] of [[0.52, -0.3, 1], [0.3, -0.62, 0.8], [-0.24, -0.64, 0.95]])
    for (let k = 0; k < 3; k++) lathe(still, rnd, 2200 * s, { x, y: -0.36 + k * 0.17 * s, z, h: 0.27 * s, profile: (u) => (0.2 - k * 0.045) * s * (1 - u), color: k === 2 ? [0.6, 0.9, 0.7] : GREEN, chars: '^*%&#' });

  lathe(stand, rnd, 12000, { y: -0.98, h: 0.42, profile: (u) => 0.82 - 0.2 * u + 0.04 * Math.sin(u * 14), color: WOOD, chars: '#%=H&' });
  lathe(stand, rnd, 900, { y: -0.62, h: 0.05, profile: () => 0.68, color: GOLD, chars: '=*' });
  return { still, stand };
}

let parts;
export default {
  name: 'globe',
  params: { text: TEXT, look: LOOK },
  intro: 10.5,
  poster: 0.9,

  create(params, viewport) {
    parts ??= build();
    let v, grid, greeting;
    const resize = (next) => {
      v = next;
      grid = new Grid(fine(v, 0.62), params.look ?? 'original');
      greeting = placeGreeting(String(params.text ?? ''), v, 0.3);
    };
    resize(viewport);

    return {
      resize,
      draw(t, out) {
        grid.clear();
        const { w, h } = greeting.stage, inside = smooth(2, 6, t), size = Math.min(w * 0.44, h * 0.4);
        const scale = size * mix(1, 2.05, inside), cy = mix(h * 0.44, h * 0.5 + scale * 0.02, inside), cx = w / 2;
        const angle = t * 0.16, tilt = 0.2, see = orbit({ angle, tilt, distance: 4, scale, x: cx, y: cy });
        const paint = (points, turn, dx, dy, dz) => {
          const c = Math.cos(turn), s = Math.sin(turn), ca = Math.cos(angle), sa = Math.sin(angle);
          for (const p of points) {
            const x = p.x * c - p.z * s + dx, z = p.x * s + p.z * c + dz, nx = p.nx * c - p.nz * s, nz = p.nx * s + p.nz * c;
            const q = see(x, p.y + dy, z);
            if (q.x < 0 || q.x >= w + grid.cellW || q.y >= h) continue;
            const facing = Math.max(0, (nx * ca - nz * sa) * -0.5 + p.ny * 0.55 + (nx * sa + nz * ca) * 0.65);
            const lamp = Math.exp(-((x + 0.44) ** 2 + (p.y + dy - 0.45) ** 2 + (z + 0.1) ** 2) * 2.2);
            const snow = p.color === WHITE, near = snow ? 0.85 * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) * 42) : 0; // the dancers' shadow
            const light = clamp((0.3 + 0.42 * facing + 0.12 * p.rnd + 0.62 * lamp + (snow ? 0.16 * noise(hash2, x * 9, z * 9) : 0)) * (1 - near * 0.7));
            plot(grid, q.x, q.y, q.z, p.ch, p.color === GOLD ? GOLD : lit(blend(snow ? [0.62, 0.75, 1] : p.color, snow ? [1, 0.9, 0.7] : p.color, clamp(lamp * 1.3)), light), p.color === GOLD && dy === 0 && points === parts.still ? 0.7 : 0);
          }
        };
        const px = Math.sin(t * 0.55) * 0.12, pz = 0.16 + Math.cos(t * 0.55) * 0.08; // where the dancers are
        paint(parts.still, 0, 0, 0, 0);
        // Inside, the night sky and the snowy field have no end.
        if (inside > 0.5) {
          const back = see(-0.84 * Math.sin(angle), -0.4, -0.84 * Math.cos(angle)).y, lx = see(-0.44, 0.45, -0.1).x, ly = see(-0.44, 0.45, -0.1).y, k = smooth(0.5, 1, inside);
          for (let row = 0; row < grid.rows; row++) for (let col = 0; col < grid.cols; col++) {
            const x = (col + 0.5) * grid.cellW, y = (row + 0.5) * grid.cellH, halo = Math.exp(-Math.hypot(x - lx, y - ly) / scale / 0.24);
            if (y < back) paintSky(grid, col, row, -40, blend([0.16, 0.26, 0.6], [1, 0.72, 0.35], halo), (0.14 + 0.2 * (y / back) + 0.5 * halo + 0.07 * hash2(col, row)) * k);
            else paintSky(grid, col, row, -40, [0.62, 0.75, 1], (0.3 + 0.24 * noise(hash2, x / 40, y / 9)) * k);
          }
        }
        const spin = t * 1.1, cs = Math.cos(spin), ss = Math.sin(spin), hop = -0.36 + 0.012 * Math.abs(Math.sin(t * 3.4));
        sculpt(grid, dancers(t, (x, y, z) => {
          const q = see(x * 1.25 * cs - z * 1.25 * ss + px, y * 1.25 + hop, x * 1.25 * ss + z * 1.25 * cs + pz);
          return { x: (q.x - cx) / scale, y: (cy - q.y) / scale, z: q.z + 0.02, k: (q.k / scale) * 1.25 };
        }), cx, cy, scale, t, [0.5, 0.36, 0.12]);
        if (inside < 0.97) paint(parts.stand, 0, 0, 0, 0);

        // Snow swirls inside the globe.
        for (let i = 0; i < 420; i++) {
          const fall = 1 - ((hash2(i, 1) + t * (0.05 + 0.06 * hash2(i, 2))) % 1), a = hash2(i, 3) * TAU + t * 0.25, r = Math.sqrt(hash2(i, 4)) * 0.93, y = -0.4 + 1.3 * fall;
          if (r * r + y * y > 0.9) continue;
          const q = see(Math.cos(a) * r, y, Math.sin(a) * r);
          if (q.x < w && q.y < h) plot(grid, q.x, q.y, q.z, i % 3 ? '.' : '*', lit(WHITE, 0.55 + 0.45 * hash2(i, 5)));
        }
        // The glass: a rim and a highlight that slip past the camera.
        const glass = 1 - smooth(0.45, 0.95, inside);
        if (glass > 0) for (let i = 0; i < 520; i++) {
          const a = (i / 520) * TAU, bright = 0.35 + 0.5 * Math.max(0, Math.cos(a + 2.3)) ** 3;
          if (Math.sin(a) < 0.72) plot(grid, cx + Math.cos(a) * scale, cy + Math.sin(a) * scale, 9, '.:*'[i % 3], lit([0.75, 0.88, 1], bright * glass), 0.2 * glass);
          if (i < 60) plot(grid, cx + Math.cos(3.6 + i * 0.012) * scale * 0.86, cy + Math.sin(3.6 + i * 0.012) * scale * 0.86, 9, '/', lit(WHITE, 0.8 * glass), 0.3 * glass);
        }
        for (let i = 0; i < 90; i++) {
          const x = hash2(i, 60) * v.width, y = hash2(i, 61) * v.height;
          plot(grid, x, y, -50, '.', lit([0.7, 0.78, 1], 0.2 + 0.2 * Math.sin(t + i)));
        }
        grid.mend();
        grid.flush(out);
        drawGreeting(out, greeting, t, { start: 6.6, fly: 1.4, color: [0.93, 0.97, 1], from: (i, n) => ({ x: greeting.letters[i].x + (hash2(i, n) - 0.5) * 80, y: greeting.letters[i].y - h * (0.4 + 0.4 * hash2(n, i)) }) });
      },
    };
  },
};
