// A Christmas tree made of characters.
// It is a cloud of ~40,000 points in 3D. Every frame the cloud is turned a little,
// projected onto a grid, and the nearest point in each cell decides which character you see.

import { Grid } from '../engine/grid';
import { layoutText, ADVANCE } from '../engine/layout';
import { hash2, mulberry } from '../engine/random';
import { graphemes } from '../card/text';
import { LOOKS } from '../engine/types';

/** @typedef {import('../engine/types').RGB} RGB */
/** @typedef {import('../engine/types').Viewport} Viewport */
/** @typedef {{ x: number, y: number, z: number, nx: number, ny: number, nz: number, born: number,
 *   kind: number, color: RGB[], rnd: number, phase: number, speed: number }} Point */

const TAU = Math.PI * 2;
const clamp = (/** @type {number} */ x) => Math.min(1, Math.max(0, x));

// ---------------------------------------------------------------- timeline, seconds
const GROW = [0.25, 3.4], TINSEL = [3.1, 5], BAUBLES = [4, 5.9], LIGHTS = [4.6, 6.2];
const STAR = 6.4, GIFTS = [6.9, 7.9], GREETING = 8.1, INTRO = 11;

// ---------------------------------------------------------------- colours: 8 steps from shadow to light
const STEPS = 8;
/** @param {number[]} dark @param {number[]} light @returns {RGB[]} */
const shades = (dark, light) => Array.from({ length: STEPS }, (_, s) => {
  const at = (/** @type {number} */ i) => (dark[i] + ((light[i] - dark[i]) * s) / (STEPS - 1)) / 255;
  return /** @type {RGB} */ ([at(0), at(1), at(2)]);
});
const INNER = shades([9, 34, 16], [22, 70, 32]);
const GREEN = shades([16, 74, 30], [128, 238, 116]);
const SNOW = shades([120, 130, 148], [255, 255, 255]);
const GOLD = shades([130, 84, 14], [255, 228, 125]);
const RED = shades([96, 14, 16], [255, 98, 88]);
const BLUE = shades([22, 40, 128], [125, 165, 255]);
const BROWN = shades([56, 32, 16], [142, 94, 54]);
const PURPLE = shades([64, 26, 104], [205, 140, 255]);
const GROUND = shades([24, 29, 40], [58, 66, 86]);
const WARM = shades([120, 92, 40], [255, 246, 205]);
const BULBS = [shades([130, 28, 28], [255, 124, 112]), shades([28, 108, 40], [160, 255, 150]),
  shades([40, 60, 150], [145, 185, 255]), shades([128, 38, 100], [255, 145, 222])];
const STARLIGHT = shades([190, 138, 18], [255, 250, 196]);
const shade = (/** @type {RGB[]} */ color, /** @type {number} */ light) => color[Math.round(clamp(light) * (STEPS - 1))];

// ---------------------------------------------------------------- the point cloud
const BOTTOM = 0.13, TOP = 1, RADIUS = 0.44;
const CORE = 0, NEEDLE = 1, FROST = 2, TINSEL_BIT = 3, BAUBLE = 4, LIGHT = 5, TRUNK = 6, BOX = 7, RIBBON = 8;
/** Decorations sit slightly in front of the branches, the dark core slightly behind them. */
const LIFT = [-0.03, 0, 0.005, 0.012, 0.02, 0.03, 0, 0, 0.004];

/** Radius of the crown at height y. */
const crown = (/** @type {number} */ y) => {
  const t = (y - BOTTOM) / (TOP - BOTTOM);
  return t <= 0 ? RADIUS : t >= 1 ? 0 : RADIUS * Math.pow(1 - t, 1.02);
};
const growAt = (/** @type {number} */ y) => GROW[0] + (GROW[1] - GROW[0]) * clamp(y);

/** @returns {Point[]} */
function plantTree() {
  const rnd = mulberry(20261225); // the same tree for everyone
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd());
  /** @type {Point[]} */
  const points = [];
  const add = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {number[]} */ normal,
    /** @type {number} */ born, /** @type {number} */ kind, /** @type {RGB[]} */ color, phase = 0, speed = 0) => {
    const n = Math.hypot(...normal) || 1;
    points.push({ x, y, z, nx: normal[0] / n, ny: normal[1] / n, nz: normal[2] / n, born, kind, color, rnd: rnd(), phase, speed });
  };
  /** A random height, more often near the bottom, where the tree is wide. */
  const height = () => BOTTOM + (TOP - BOTTOM) * (1 - Math.sqrt(rnd()));

  // Dark core, so you cannot see through the branches.
  for (let i = 0; i < 2600; i++) {
    const y = height() * 0.97, a = rnd() * TAU, r = crown(y) * (0.62 + 0.1 * rnd());
    add(Math.cos(a) * r, y, Math.sin(a) * r, [Math.cos(a), 0.3, Math.sin(a)], growAt(y), CORE, INNER);
  }

  // Branches: tiers of drooping twigs, longer and denser at the bottom.
  const TIERS = 26;
  for (let tier = 0; tier < TIERS; tier++) {
    const base = BOTTOM + 0.02 + (TOP - BOTTOM - 0.08) * (tier / (TIERS - 1));
    const up = (base - BOTTOM) / (TOP - BOTTOM), twigs = Math.round(6 + 12 * (1 - up)), droop = 0.04 + 0.05 * (1 - up);
    for (let b = 0; b < twigs; b++) {
      const a = (TAU * (b + 0.5 * rnd())) / twigs + tier * 0.77;
      const length = (crown(base) + 0.035 * (1 - up)) * (0.85 + 0.23 * rnd());
      const needles = Math.max(8, Math.round(length * 190));
      for (let i = 0; i < needles; i++) {
        const s = (i + rnd()) / needles, spread = 0.01 + 0.028 * s, frosty = s > 0.55 && rnd() < 0.06 * s;
        const y = base + 0.018 * s - droop * s * s + gauss() * spread * 0.55;
        add(Math.cos(a) * length * s + gauss() * spread, y, Math.sin(a) * length * s + gauss() * spread,
          [Math.cos(a), 0.45 - 0.5 * s, Math.sin(a)], growAt(y), frosty ? FROST : NEEDLE, frosty ? SNOW : GREEN);
      }
    }
  }
  // Needles over the whole surface: one solid tree rather than separate twigs.
  for (let i = 0; i < 9000; i++) {
    const y = height() * 0.985, tier = Math.abs(((y - BOTTOM) / (TOP - BOTTOM)) * TIERS) % 1, a = rnd() * TAU;
    const r = crown(y) * (0.84 + 0.16 * tier) * (0.9 + 0.12 * rnd()), frosty = tier > 0.8 && rnd() < 0.05;
    add(Math.cos(a) * r, y, Math.sin(a) * r, [Math.cos(a), 0.45, Math.sin(a)], growAt(y), frosty ? FROST : NEEDLE, frosty ? SNOW : GREEN);
  }
  for (let i = 0; i < 70; i++) {
    const y = TOP - 0.07 + 0.08 * rnd(), a = rnd() * TAU, r = 0.012 * rnd();
    add(Math.cos(a) * r, y, Math.sin(a) * r, [Math.cos(a), 0.6, Math.sin(a)], growAt(y), NEEDLE, GREEN);
  }
  for (let i = 0; i < 260; i++) {
    const a = rnd() * TAU;
    add(Math.cos(a) * 0.045, 0.005 + (BOTTOM + 0.02) * rnd(), Math.sin(a) * 0.045, [Math.cos(a), 0, Math.sin(a)], 0.1 + 0.2 * rnd(), TRUNK, BROWN);
  }

  // Tinsel: a golden spiral that sags between the points where it is pinned.
  const HANG = TAU / 5.5;
  for (let i = 0; i < 2400; i++) {
    const s = i / 2400, turn = TAU * 4.6 * s, a = turn + gauss() * 0.01;
    const pinned = BOTTOM + 0.07 + Math.pow(s, 1.35) * (TOP - BOTTOM - 0.2), up = (pinned - BOTTOM) / (TOP - BOTTOM);
    const y = pinned - 0.04 * (1 - up * 0.6) * Math.sin(((turn % HANG) / HANG) * Math.PI), r = crown(y) * 1.02 + 0.006;
    add(Math.cos(a) * r, y + gauss() * 0.004, Math.sin(a) * r, [Math.cos(a), 0.2, Math.sin(a)],
      TINSEL[0] + (TINSEL[1] - TINSEL[0]) * s, TINSEL_BIT, GOLD, rnd() * TAU);
  }

  // Baubles: small spheres.
  for (let k = 0; k < 34; k++) {
    const up = 0.05 + 0.8 * (1 - Math.sqrt(rnd())), y = BOTTOM + (TOP - BOTTOM) * up, a = k * 2.39996 + rnd() * 0.4;
    const size = 0.026 + 0.018 * (1 - up), r = crown(y) * 0.98, born = BAUBLES[0] + (BAUBLES[1] - BAUBLES[0]) * rnd();
    for (let q = 0; q < 46; q++) {
      const ny = 1 - (2 * (q + 0.5)) / 46, ring = Math.sqrt(1 - ny * ny), th = q * 2.39996;
      const nx = Math.cos(th) * ring, nz = Math.sin(th) * ring;
      add(Math.cos(a) * r + nx * size, y + (ny - 0.6) * size, Math.sin(a) * r + nz * size, [nx, ny, nz], born, BAUBLE, k % 3 === 2 ? GOLD : RED);
    }
  }

  // Fairy lights: mostly warm, some coloured. Each twinkles at its own speed.
  for (let k = 0; k < 170; k++) {
    const y = BOTTOM + 0.02 + (TOP - BOTTOM - 0.06) * (1 - Math.sqrt(rnd())), a = rnd() * TAU, r = crown(y) * (0.96 + 0.08 * rnd());
    add(Math.cos(a) * r, y, Math.sin(a) * r, [Math.cos(a), 0.3, Math.sin(a)], LIGHTS[0] + (LIGHTS[1] - LIGHTS[0]) * rnd(), LIGHT,
      rnd() < 0.72 ? WARM : BULBS[Math.floor(rnd() * 4)], rnd() * TAU, 1.4 + 3.2 * rnd());
  }

  // Presents: x, z, width, height, depth, paper, ribbon.
  /** @type {[number, number, number, number, number, RGB[], RGB[]][]} */
  const boxes = [
    [-0.42, 0.2, 0.17, 0.14, 0.15, RED, GOLD], [0.4, 0.22, 0.13, 0.18, 0.13, BLUE, GOLD], [0.1, 0.44, 0.19, 0.11, 0.15, GOLD, RED],
    [-0.17, -0.42, 0.15, 0.16, 0.15, RED, SNOW], [0.45, -0.2, 0.12, 0.1, 0.12, PURPLE, GOLD], [-0.47, -0.17, 0.11, 0.12, 0.11, GOLD, RED],
  ];
  boxes.forEach(([bx, bz, w, h, d, paper, ribbon], i) => {
    const born = GIFTS[0] + ((GIFTS[1] - GIFTS[0]) * i) / (boxes.length - 1), x0 = bx - w / 2, z0 = bz - d / 2;
    /** One side of the box: corner o, edges u and v. */
    const side = (/** @type {number[]} */ o, /** @type {number[]} */ u, /** @type {number[]} */ v, /** @type {number[]} */ normal, lid = false) => {
      const lu = Math.hypot(...u), lv = Math.hypot(...v);
      for (let a = 0; a <= 1; a += 0.0115 / lu) for (let b = 0; b <= 1; b += 0.0115 / lv) {
        const tied = Math.abs(a - 0.5) < 0.1 || (lid && Math.abs(b - 0.5) < 0.1);
        add(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b, normal, born, tied ? RIBBON : BOX, tied ? ribbon : paper);
      }
    };
    side([x0, 0, z0 + d], [w, 0, 0], [0, h, 0], [0, 0, 1]);
    side([x0, 0, z0], [w, 0, 0], [0, h, 0], [0, 0, -1]);
    side([x0, 0, z0], [0, 0, d], [0, h, 0], [-1, 0, 0]);
    side([x0 + w, 0, z0], [0, 0, d], [0, h, 0], [1, 0, 0]);
    side([x0, h, z0], [w, 0, 0], [0, 0, d], [0, 1, 0], true);
    for (let q = 0; q < 40; q++) { // the bow
      const th = (q / 40) * TAU, dir = q < 20 ? -1 : 1;
      add(bx + dir * (0.022 + 0.02 * Math.cos(th)), h + 0.012 + 0.018 * Math.abs(Math.sin(th)), bz + 0.004 * Math.sin(th), [dir, 1, 0.3], born, RIBBON, ribbon);
    }
  });
  return points;
}

// ---------------------------------------------------------------- which character and colour a point gets
const RAMP = '.:-~=+*^vxo%&#@W';
const pick = (/** @type {number} */ rnd, /** @type {string} */ chars) => chars[Math.min(chars.length - 1, Math.floor(rnd * chars.length))];

/** @param {Point} p @param {number} t @param {number} lit how much the light falls on it, 0..1 @param {number} front -1..1
 *  @returns {[string, RGB, number]} character, colour, glow */
function look(p, t, lit, front) {
  const age = t - p.born, r = p.rnd;
  switch (p.kind) {
    case CORE: return [pick(r, '..:-'), shade(INNER, 0.2 + 0.5 * r), 0];
    case NEEDLE: {
      if (age < 0.25) return [pick(r, '*+'), shade(SNOW, 1 - age), 0]; // a new branch flashes white
      const b = 0.3 + 0.55 * lit + 0.18 * front + 0.25 * (r - 0.5);
      return [pick(clamp(b * 0.75 + r * 0.4), RAMP), shade(GREEN, b), 0];
    }
    case FROST: return [pick(r, '**+.'), shade(SNOW, 0.45 + 0.55 * lit), 0];
    case TINSEL_BIT:
      if (age < 0.16) return ['*', SNOW[7], 1];
      return [pick(r, '~~==-'), shade(GOLD, 0.3 + 0.6 * lit + 0.18 * Math.sin(t * 5 + p.phase)), 0];
    case BAUBLE: {
      if (age < 0.12) return ['@', SNOW[7], 1];
      if (lit > 0.94) return ['o', SNOW[7], 0];
      const b = 0.15 + 0.85 * lit;
      return [b > 0.75 ? '@' : b > 0.5 ? '0' : b > 0.32 ? '%' : 'o', shade(p.color, b), 0];
    }
    case LIGHT: {
      const on = 0.5 + 0.5 * Math.sin(t * p.speed + p.phase);
      return [on > 0.62 ? '*' : on > 0.3 ? 'o' : '+', shade(p.color, 0.3 + 0.7 * on), 0.3 + 0.7 * on];
    }
    case TRUNK: return [pick(r, '||#'), shade(BROWN, 0.25 + 0.7 * lit), 0];
    case BOX: return [pick(r, '##%%X&'), shade(p.color, 0.22 + 0.78 * lit), 0];
    default: return [pick(r, '++x='), shade(p.color, 0.35 + 0.65 * lit), 0];
  }
}

const bounce = (/** @type {number} */ x) => {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
};

/** Is the point inside a five-pointed star of radius 1? */
const inStar = (/** @type {number} */ x, /** @type {number} */ y) => {
  const wedge = TAU / 5, a = Math.abs((((Math.atan2(x, -y) % wedge) + wedge * 1.5) % wedge) - wedge / 2), r = Math.hypot(x, y);
  // the edge from the tip (1, 0) to the notch (0.44 at half a wedge)
  const nx = 0.44 * Math.cos(wedge / 2), ny = 0.44 * Math.sin(wedge / 2);
  return r * (Math.cos(a) * ny + Math.sin(a) * (1 - nx)) <= ny;
};

// ---------------------------------------------------------------- the scene
const TILT = 0.2, DISTANCE = 3.4, SUN = [-0.552, 0.552, 0.623];
/** @type {Point[] | undefined} */
let points;

/** @type {import('../engine/types').SceneDef} */
export default {
  name: 'tree',
  params: {
    text: { type: 'text', max: 120 },
    look: { type: 'choice', options: LOOKS, default: 'original' },
  },
  intro: INTRO,
  poster: INTRO,

  create(params, viewport) {
    const cloud = (points ??= plantTree());
    const text = String(params.text ?? '');
    const style = /** @type {import('../engine/types').Look} */ (params.look ?? 'original');
    /** @type {Grid} */ let grid;
    /** @type {{ ch: string, x: number, y: number }[]} */ let letters = [];
    let view = viewport, size = 0, scale = 1, centre = 0, floor = 0;
    let box = { left: 0, top: 0, right: 0, bottom: 0 }, groundEnd = 0;

    /** Give the greeting its place first, then fit the tree into what is left. */
    const resize = (/** @type {Viewport} */ v) => {
      view = v;
      grid = new Grid(v, style);
      const wide = v.width > v.height * 1.15, pad = Math.min(v.width, v.height) * 0.05;
      const room = wide ? { w: v.width * 0.46 - pad * 2, h: v.height - pad * 2 } : { w: v.width - pad * 2, h: v.height * 0.3 - pad };
      const t = layoutText(text, room.w, room.h, { min: 14, max: wide ? 48 : 40 });
      size = t.size;
      const used = t.lines.length ? (wide ? v.width * 0.46 : t.height + pad) : 0;
      const w = wide ? v.width - used : v.width, h = wide ? v.height : v.height - used;
      scale = Math.min((h * 0.94) / 1.36, (w * 0.94) / 1.34);
      centre = w / 2;
      floor = (h - 1.36 * scale) / 2 + 1.2 * scale;
      const cx = wide ? w + used / 2 - pad / 2 : v.width / 2, cy = wide ? v.height / 2 : v.height - pad - t.height / 2;
      letters = t.lines.flatMap((line, row) => {
        const chars = graphemes(line);
        return chars.map((ch, i) => ({ ch, x: cx + (i - (chars.length - 1) / 2) * size * ADVANCE, y: cy + (row - (t.lines.length - 1) / 2) * t.lineHeight }));
      }).filter((l) => l.ch !== ' ');
      box = { left: cx - t.width / 2 - size, right: cx + t.width / 2 + size, top: cy - t.height / 2 - size / 2, bottom: v.height };
      groundEnd = letters.length && !wide ? box.top : v.height;
    };
    const behindText = (/** @type {number} */ x, /** @type {number} */ y) =>
      letters.length > 0 && x > box.left && x < box.right && y > box.top && y < box.bottom;
    const cell = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {string} */ ch, /** @type {RGB} */ c, glow = 0) =>
      grid.put(Math.floor(x / grid.cellW), Math.floor(y / grid.cellH), z, ch, c, glow);

    const drawGround = () => {
      const horizon = Math.max(0, Math.floor((floor - 0.13 * scale) / grid.cellH));
      const rows = Math.min(grid.rows, Math.floor(groundEnd / grid.cellH));
      for (let row = horizon; row < rows; row++) for (let col = 0; col < grid.cols; col++) {
        const near = (row - horizon) / Math.max(1, grid.rows - horizon), v = hash2(col, row);
        if (v > 0.27 + 0.08 * near || behindText((col + 0.5) * grid.cellW, (row + 0.5) * grid.cellH)) continue;
        grid.put(col, row, -1e8, v < 0.2 + 0.08 * near ? '-' : '.', GROUND[Math.min(7, 2 + Math.round(near * 3))], 0);
      }
    };

    const drawSnow = (/** @type {number} */ t) => {
      const flakes = Math.min(600, Math.round((view.width * view.height) / 3200));
      for (let i = 0; i < flakes; i++) {
        const size = hash2(i, 1), layer = size < 0.55 ? 0 : size < 0.86 ? 1 : 2, speed = [9, 16, 27][layer] * (0.75 + 0.5 * hash2(i, 2));
        const y = (hash2(i, 3) * (view.height + 20) + t * speed) % (view.height + 20) - 10;
        const x = hash2(i, 4) * view.width + Math.sin(t * (0.3 + 0.7 * hash2(i, 5)) + i) * (4 + 12 * hash2(i, 6));
        if (!behindText(x, y)) cell(x, y, layer === 2 ? 1e5 : -1e7, '.+*'[layer], SNOW[[0, 2, 6][layer]]);
      }
    };

    const drawTree = (/** @type {number} */ t) => {
      const angle = 0.6 + t * 0.42, cos = Math.cos(angle), sin = Math.sin(angle), ct = Math.cos(TILT), st = Math.sin(TILT);
      for (const p of cloud) {
        if (p.born > t) continue;
        const age = t - p.born, y = p.kind >= BOX && age < 0.6 ? p.y + (1 - bounce(age / 0.6)) * 0.55 : p.y; // presents drop in
        const x = p.x * cos - p.z * sin, z = p.x * sin + p.z * cos;
        const depth = z * ct + y * st + LIFT[p.kind], zoom = (DISTANCE / (DISTANCE - depth)) * scale;
        const lit = Math.max(0, (p.nx * cos - p.nz * sin) * SUN[0] + p.ny * SUN[1] + (p.nx * sin + p.nz * cos) * SUN[2]);
        const [ch, color, glow] = look(p, t, lit, z / RADIUS);
        cell(centre + x * zoom, floor - (y * ct - z * st) * zoom, depth, ch, color, glow);
      }
    };

    const drawStar = (/** @type {number} */ t) => {
      if (t < STAR) return;
      const age = (t - STAR) / 0.95, tip = TOP + 0.05, cw = grid.cellW, ch = grid.cellH;
      const sy = floor - tip * Math.cos(TILT) * (DISTANCE / (DISTANCE - tip * Math.sin(TILT))) * scale;
      const r = Math.max(ch * 1.7, 0.072 * scale) * (1 + 0.05 * Math.sin(t * 3)) * (0.4 + 0.6 * clamp(age / 0.12));
      const color = age < 0.4 ? SNOW : STARLIGHT;
      // Rays: a burst when it lights up, then a quiet shimmer.
      for (let q = 0; q < 16; q++) {
        const a = (q / 16) * TAU, dx = Math.sin(a), dy = -Math.cos(a);
        const reach = age < 1 ? r * (1.1 + (q % 2 ? 3.2 : 6.5) * (1 - age) ** 2 * clamp(age / 0.1)) : q % 4 || dy > 0.5 ? 0 : r * (1.15 + 0.3 * Math.sin(t * 2.4 + q));
        const mark = Math.abs(dx) > 0.92 ? '-' : Math.abs(dy) > 0.92 ? '|' : dx * dy < 0 ? '/' : '\\';
        for (let d = r * 0.7; d < reach; d += cw * 0.8) cell(centre + dx * d, sy + dy * d, 1e6, mark, shade(color, 1 - d / reach), 1);
      }
      for (let y = -r; y <= r; y += ch / 2) for (let x = -r; x <= r; x += cw / 2) {
        const d = Math.hypot(x, y) / r;
        if (inStar(x / r, y / r)) cell(centre + x, sy + y, 1e6 + 1, d < 0.32 ? '@' : d < 0.62 ? '#' : '*', shade(color, 1 - d * 0.45), 1);
      }
    };

    resize(viewport);
    return {
      resize,
      draw(t, out) {
        grid.clear();
        drawGround();
        drawSnow(t);
        drawTree(t);
        drawStar(t);
        grid.flush(out);
        // The greeting lights up letter by letter and then stays still.
        const step = Math.min(0.085, 2.1 / Math.max(1, letters.length));
        letters.forEach((l, i) => {
          const on = clamp((t - GREETING - i * step) / 0.4);
          if (on > 0) out.push(l.ch, l.x, l.y, size, on < 1 ? SNOW[7] : WARM[7], on, 1 + 1.5 * (1 - on));
        });
      },
    };
  },
};
