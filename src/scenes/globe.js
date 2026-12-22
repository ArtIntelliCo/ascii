// A snow globe. The camera flies through the glass: inside, a couple is dancing under a street lamp.

import { Grid } from '../engine/grid';
import { hash2, mulberry } from '../engine/random';
import { TAU, clamp, mix, smooth, lit, TEXT, LOOK, placeGreeting, drawGreeting, orbit, plot, fine } from './kit';

const WHITE = [0.92, 0.95, 1], WOOD = [0.62, 0.38, 0.2], GOLD = [1, 0.78, 0.35], GREEN = [0.25, 0.75, 0.4];
const COAT = [0.95, 0.62, 0.2], TROUSERS = [0.25, 0.36, 0.85], DRESS = [0.35, 0.68, 1], RED = [1, 0.28, 0.3], SKIN = [1, 0.78, 0.62], HAIR = [0.45, 0.28, 0.16];

/** Points of a round shape: radius along the height comes from `profile(0..1)`. */
function lathe(points, rnd, n, { x = 0, y = 0, z = 0, h, profile, color, chars }) {
  for (let i = 0; i < n; i++) {
    const up = rnd(), a = rnd() * TAU, r = profile(up);
    points.push({ x: x + Math.cos(a) * r, y: y + up * h, z: z + Math.sin(a) * r, nx: Math.cos(a), ny: 0.25, nz: Math.sin(a), color, ch: chars[Math.floor(rnd() * chars.length)], rnd: rnd() });
  }
}
const ball = (r) => (u) => r * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));

function build() {
  const rnd = mulberry(12), still = [], stand = [], pair = [];
  // The snowy ground is a gentle mound.
  for (let i = 0; i < 9000; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.86;
    still.push({ x: Math.cos(a) * r, y: -0.42 + 0.07 * Math.cos(r * 1.7), z: Math.sin(a) * r, nx: 0, ny: 1, nz: 0, color: WHITE, ch: '.-~=+*'[Math.floor(rnd() * 6)], rnd: rnd() });
  }
  lathe(still, rnd, 260, { x: -0.44, y: -0.37, z: -0.1, h: 0.78, profile: () => 0.014, color: [0.45, 0.5, 0.62], chars: '|#' });
  lathe(still, rnd, 420, { x: -0.44, y: 0.4, z: -0.1, h: 0.13, profile: (u) => 0.05 + 0.02 * u, color: GOLD, chars: '#@*' });
  for (const [x, z, s] of [[0.52, -0.3, 1], [0.3, -0.62, 0.8], [-0.24, -0.64, 0.95]])
    for (let k = 0; k < 3; k++) lathe(still, rnd, 900 * s, { x, y: -0.36 + k * 0.17 * s, z, h: 0.27 * s, profile: (u) => (0.2 - k * 0.045) * s * (1 - u), color: k === 2 ? [0.6, 0.9, 0.7] : GREEN, chars: '^*%&#' });

  // The dancers: he on the left, she on the right, hands joined.
  const he = -0.105, she = 0.115;
  for (const s of [-0.03, 0.03]) lathe(pair, rnd, 220, { x: he + s, y: 0, h: 0.2, profile: () => 0.024, color: TROUSERS, chars: '|#H' });
  lathe(pair, rnd, 1200, { x: he, y: 0.16, h: 0.3, profile: (u) => 0.095 - 0.03 * u, color: COAT, chars: '#%&@' });
  lathe(pair, rnd, 240, { x: he, y: 0.45, h: 0.04, profile: () => 0.055, color: TROUSERS, chars: '=~' });
  lathe(pair, rnd, 420, { x: he, y: 0.48, h: 0.12, profile: ball(0.058), color: SKIN, chars: 'o0' });
  lathe(pair, rnd, 340, { x: he, y: 0.555, h: 0.06, profile: (u) => 0.064 * (1 - u * u * 0.8), color: TROUSERS, chars: '@#' });
  lathe(pair, rnd, 1500, { x: she, y: 0.03, h: 0.36, profile: (u) => 0.17 * (1 - u) ** 0.8 + 0.045, color: DRESS, chars: '%#&*' });
  lathe(pair, rnd, 300, { x: she, y: 0.34, h: 0.08, profile: () => 0.05, color: RED, chars: '=#' });
  lathe(pair, rnd, 400, { x: she, y: 0.42, h: 0.115, profile: ball(0.055), color: SKIN, chars: 'o0' });
  lathe(pair, rnd, 320, { x: she + 0.03, y: 0.36, h: 0.14, profile: ball(0.055), color: HAIR, chars: '&%' });
  lathe(pair, rnd, 340, { x: she, y: 0.49, h: 0.1, profile: (u) => 0.062 * (1 - u), color: RED, chars: '@#' });
  for (let i = 0; i < 420; i++) {
    const u = rnd(), side = i % 2 ? 0.055 : -0.055;
    pair.push({ x: mix(he, she, u), y: 0.36 - 0.05 * Math.sin(u * Math.PI), z: side + (rnd() - 0.5) * 0.02, nx: 0, ny: 0.7, nz: side * 10, color: u < 0.55 ? COAT : DRESS, ch: '=', rnd: rnd() });
  }

  lathe(stand, rnd, 5200, { y: -0.98, h: 0.42, profile: (u) => 0.82 - 0.2 * u + 0.04 * Math.sin(u * 14), color: WOOD, chars: '#%=H&' });
  lathe(stand, rnd, 900, { y: -0.62, h: 0.05, profile: () => 0.68, color: GOLD, chars: '=*' });
  return { still, stand, pair };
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
            const light = clamp(0.32 + 0.55 * facing + 0.12 * p.rnd + 0.38 * lamp);
            plot(grid, q.x, q.y, q.z, p.ch, lit(p.color, p.color === GOLD ? 1 : light, 0), p.color === GOLD && dy === 0 && points === parts.still ? 0.9 : 0);
          }
        };
        paint(parts.still, 0, 0, 0, 0);
        paint(parts.pair, t * 1.1, Math.sin(t * 0.55) * 0.14, -0.36 + 0.012 * Math.abs(Math.sin(t * 3.4)), 0.12 + Math.cos(t * 0.55) * 0.1);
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
